// Bulk imports: browser bookmarks and YouTube playlists.
const { net, session } = require('electron');
const { guessCategory } = require('./metadataFetcher');
const { WEB_PARTITION } = require('./viewer');

const decode = (text) => text.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/gi, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();

/** Read the bookmarks HTML file every major browser can export. */
function parseBookmarks(html) {
  const folders = [];
  let pending = null;
  const bookmarks = [];
  for (const m of html.matchAll(/<H3[^>]*>([\s\S]*?)<\/H3>|<A\s([^>]*)>([\s\S]*?)<\/A>|<(\/?)DL>/gi)) {
    if (m[1] !== undefined) pending = decode(m[1]);
    else if (m[2] !== undefined) {
      const url = decode(/HREF="([^"]*)"/i.exec(m[2])?.[1] || '');
      if (/^https?:\/\//i.test(url)) bookmarks.push({ url, title: decode(m[3]) || url, folder: folders.filter(Boolean).join(' / ') });
    } else if (m[4]) folders.pop();
    else { folders.push(pending); pending = null; }
  }
  return bookmarks;
}

function importBookmarks(db, bookmarks) {
  return db.batch(() => {
    const { sourceKey } = db.constructor;
    const known = new Set(db.getAllResources().map((r) => sourceKey(r.source_path)));
    let added = 0;
    for (const { url, title, folder } of bookmarks) {
      const key = sourceKey(url);
      if (known.has(key)) continue;
      known.add(key);
      const tag = folder.split(' / ').pop();
      db.createResource({
        title, source_path: url, source_type: 'url', category: guessCategory(url),
        tags: tag && !/^(bookmarks? ?(bar|menu|toolbar)?|favou?rites( bar)?|other bookmarks)$/i.test(tag) ? [tag] : [],
      });
      added++;
    }
    return { added, skipped: bookmarks.length - added };
  });
}

// ---- YouTube ----

function walk(node, visit) {
  if (Array.isArray(node)) node.forEach((child) => walk(child, visit));
  else if (node && typeof node === 'object') {
    visit(node);
    Object.values(node).forEach((child) => walk(child, visit));
  }
}

const textOf = (value) => value?.simpleText ?? value?.content ?? value?.runs?.map((r) => r.text).join('') ?? '';

/** Videos and the "load more" token from a YouTube response, old or new layout. */
function readPlaylistPage(data) {
  const videos = [];
  let continuation = null;
  walk(data, (node) => {
    const old = node.playlistVideoRenderer;
    if (old?.videoId) videos.push({ id: old.videoId, title: textOf(old.title) });
    const lockup = node.lockupViewModel;
    if (lockup?.contentId && /VIDEO/.test(lockup.contentType || '')) {
      videos.push({ id: lockup.contentId, title: textOf(lockup.metadata?.lockupMetadataViewModel?.title) });
    }
    const more = node.continuationItemRenderer || node.continuationItemViewModel;
    if (more) {
      walk(more, (n) => { continuation = n.continuationCommand?.token || continuation; });
    }
  });
  return { videos, continuation };
}

function extractJson(html, marker) {
  const at = html.indexOf(marker);
  if (at < 0) return null;
  const start = html.indexOf('{', at);
  let depth = 0;
  let inString = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return JSON.parse(html.slice(start, i + 1));
  }
  return null;
}

const playlistId = (url) => /[?&]list=([\w-]+)/.exec(url || '')?.[1] || null;

async function fetchPlaylist(url) {
  const id = playlistId(url);
  if (!id) throw new Error('That link is not a YouTube playlist. It should contain "list=".');
  // Uses the viewer's login, so private playlists work once signed in there
  const web = session.fromPartition(WEB_PARTITION);
  const request = (address, options) => web.fetch(address, { signal: AbortSignal.timeout(20000), ...options });
  const response = await request(`https://www.youtube.com/playlist?list=${id}&hl=en`);
  if (!response.ok) throw new Error(`YouTube answered with an error (${response.status})`);
  const html = await response.text();
  const data = extractJson(html, 'ytInitialData = ');
  if (!data) throw new Error('YouTube sent a page that could not be read. Open the playlist in the app once, then try again.');

  const title = textOf(data.metadata?.playlistMetadataRenderer?.title) || data.metadata?.playlistMetadataRenderer?.title || 'YouTube playlist';
  const found = new Map();
  let { videos, continuation } = readPlaylistPage(data.contents || data);
  const add = () => videos.forEach((v) => v.title && !found.has(v.id) && found.set(v.id, v));
  add();

  const key = /"INNERTUBE_API_KEY":"([^"]+)"/.exec(html)?.[1];
  const clientVersion = /"INNERTUBE_CLIENT_VERSION":"([^"]+)"/.exec(html)?.[1];
  let complete = !continuation;
  for (let page = 0; continuation && key && clientVersion && page < 50; page++) {
    const before = found.size;
    const more = await request(`https://www.youtube.com/youtubei/v1/browse?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion, hl: 'en' } }, continuation }),
    });
    if (!more.ok) break;
    ({ videos, continuation } = readPlaylistPage(await more.json()));
    add();
    if (!continuation) complete = true;
    if (found.size === before) break;
  }
  if (!found.size) throw new Error('No videos were found. The playlist may be private: open it in the app, sign in, and try again.');
  return { id, title, complete, videos: [...found.values()] };
}

/** Save a playlist as a collection, in playlist order. */
function importPlaylist(db, playlist) {
  return db.batch(() => {
    const source = `https://www.youtube.com/playlist?list=${playlist.id}`;
    const existing = db.getAllCollections().find((c) => (c.description || '').includes(source));
    const collectionId = existing ? existing.id : db.createCollection(playlist.title, source, '#dc2626').id;
    const { sourceKey } = db.constructor;
    const known = new Map(db.getAllResources().map((r) => [sourceKey(r.source_path), r.id]));
    let added = 0;
    playlist.videos.forEach((video, position) => {
      const url = `https://www.youtube.com/watch?v=${video.id}`;
      let id = known.get(sourceKey(url));
      if (!id) {
        id = db.createResource({
          title: video.title, source_path: url, source_type: 'url', category: 'learning',
          thumbnail_url: `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`, tags: [],
        });
        added++;
      }
      db.addResourceToCollection(collectionId, id, position);
    });
    return { collectionId, title: playlist.title, total: playlist.videos.length, added, complete: playlist.complete };
  });
}

module.exports = { parseBookmarks, importBookmarks, fetchPlaylist, importPlaylist, playlistId };
