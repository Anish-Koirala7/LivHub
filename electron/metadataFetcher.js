// Finds a title, picture and description for a link.
const { net } = require('electron');

const CATEGORIES = ['learning', 'movie', 'book', 'article', 'other'];
const MAX_HTML = 1024 * 1024;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
const decode = (text) => text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (match, code) => {
  if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? match;
  const value = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
  return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : match;
}).replace(/\s+/g, ' ').trim();

function youtubeId(url) {
  return /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(url)?.[1] || null;
}

function titleFromUrl(url) {
  try {
    const { pathname, hostname } = new URL(url);
    const last = pathname.split('/').filter(Boolean).pop();
    return (last ? decodeURIComponent(last).replace(/[-_]+/g, ' ').replace(/\.\w+$/, '').trim() : '') || hostname;
  } catch {
    return 'Untitled resource';
  }
}

async function fetchHtml(url) {
  const response = await net.fetch(url, { signal: AbortSignal.timeout(10000), credentials: 'omit' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const charset = /charset=["']?([\w-]+)/i.exec(response.headers.get('content-type') || '')?.[1] || 'utf-8';
  const reader = response.body.getReader();
  const decoder = new TextDecoder(charset);
  let html = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    html += decoder.decode(value, { stream: true });
    if (html.length > MAX_HTML || /<\/head>/i.test(html)) { reader.cancel().catch(() => {}); break; }
  }
  return html;
}

/** All <meta> values by name or property, whatever order their attributes are in. */
function readMeta(html) {
  const meta = {};
  for (const [tag] of html.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const attributes = {};
    for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) attributes[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4];
    const name = (attributes.property || attributes.name || '').toLowerCase();
    if (name && attributes.content && !meta[name]) meta[name] = decode(attributes.content);
  }
  return meta;
}

async function findMetadata(url) {
  const fallback = { title: titleFromUrl(url), thumbnail: '', description: '' };
  if (!/^https?:\/\//i.test(url || '')) return fallback;
  try {
    const video = youtubeId(url);
    if (video) {
      const response = await net.fetch(
        `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${video}`)}`,
        { signal: AbortSignal.timeout(10000), credentials: 'omit' });
      const thumbnail = `https://i.ytimg.com/vi/${video}/hqdefault.jpg`;
      if (!response.ok) return { title: 'YouTube video', thumbnail, description: '' };
      const data = await response.json();
      return { title: data.title, thumbnail, description: data.author_name ? `By ${data.author_name}` : '' };
    }
    const html = await fetchHtml(url);
    const meta = readMeta(html);
    const image = meta['og:image'] || meta['twitter:image'] || '';
    return {
      title: meta['og:title'] || meta['twitter:title'] || decode(/<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1] || '') || fallback.title,
      thumbnail: image ? new URL(image, url).href : '',
      description: meta['og:description'] || meta.description || '',
    };
  } catch (error) {
    console.error('Could not read page details:', error.message);
    return fallback;
  }
}

/** Pick a category from a link, unless a valid one was given. */
function guessCategory(url, given) {
  if (CATEGORIES.includes(given)) return given;
  const address = (url || '').toLowerCase();
  if (/udemy\.com|coursera\.org|edx\.org|linkedin\.com\/learning|pluralsight\.com|skillshare\.com|khanacademy\.org|freecodecamp\.org|youtube\.com|youtu\.be/.test(address)) return 'learning';
  if (/netflix\.com|imdb\.com|primevideo\.com|vimeo\.com|twitch\.tv/.test(address)) return 'movie';
  if (/goodreads\.com|\.(pdf|epub)([?#]|$)/.test(address)) return 'book';
  return 'article';
}

module.exports = { findMetadata, guessCategory, youtubeId, CATEGORIES };
