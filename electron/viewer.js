// Everything needed to show resources inside the app:
//  - rhfile:// serves local files to the renderer, looked up by database id so
//    the page can never ask for an arbitrary path
//  - the embedded browser (<webview>) runs in its own locked-down session
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const { fileURLToPath } = require('url');
const { app, protocol, session, shell } = require('electron');

const PDFJS_DIR = path.dirname(require.resolve('pdfjs-dist/package.json'));
const WEB_PARTITION = 'persist:viewer';
const isWebUrl = (url) => /^https?:\/\//i.test(url || '');

const MIME = {
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/mp4', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.ogv': 'video/ogg',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp',
  '.epub': 'application/epub+zip',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};

/** Must run before app is ready. */
function registerScheme() {
  protocol.registerSchemesAsPrivileged([
    { scheme: 'rhfile', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
  ]);
}

function toLocalPath(source) {
  const clean = (source || '').trim().replace(/^"(.*)"$/, '$1');
  return /^file:/i.test(clean) ? fileURLToPath(clean) : clean;
}

function serveFile(file, request, type = MIME[path.extname(file).toLowerCase()]) {
  const stat = type && fs.statSync(file, { throwIfNoEntry: false });
  if (!stat || !stat.isFile()) return new Response('Not found', { status: 404 });

  const headers = {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': 'Content-Range, Content-Length',
    'X-Content-Type-Options': 'nosniff',
  };
  let start = 0;
  let end = stat.size - 1;
  let status = 200;

  // Range support is what makes seeking in videos work
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(end, Number(range[2]));
    } else {
      start = Math.max(0, stat.size - Number(range[2]));
    }
    if (start > end) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${stat.size}` } });
    }
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
  }
  headers['Content-Length'] = String(stat.size ? end - start + 1 : 0);
  if (!stat.size) return new Response(null, { status, headers });
  return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })), { status, headers });
}

function setupFileProtocol(db, notesManager, thumbnailDir) {
  protocol.handle('rhfile', (request) => {
    try {
      const { host, pathname } = new URL(request.url);
      const key = decodeURIComponent(pathname.slice(1));
      let file = null;
      if (host === 'asset') file = notesManager.filePath(key);
      else if (host === 'note') file = notesManager.filePath(db.getNoteById(Number(key))?.file_name);
      else if (host === 'resource') file = toLocalPath(db.getResourceById(Number(key))?.source_path);
      else if (host === 'pdfjs' && /^(cmaps|standard_fonts|wasm|iccs)\/[\w.-]+$/.test(key)) {
        // Character maps and fonts the PDF viewer loads when a document needs them
        return serveFile(path.join(PDFJS_DIR, key), request, 'application/octet-stream');
      } else if (host === 'thumbnail' && /^[\w-]+\.\w+$/.test(key)) file = path.join(thumbnailDir, key);
      return file ? serveFile(file, request) : new Response('Not found', { status: 404 });
    } catch (error) {
      console.error('rhfile error:', error);
      return new Response('Error', { status: 500 });
    }
  });
}

function setupEmbeddedBrowser() {
  const webSession = session.fromPartition(WEB_PARTITION);
  // Some sites serve a broken page to user agents they do not recognise
  webSession.setUserAgent(webSession.getUserAgent().replace(/ (Electron|resourcehub)\/\S+/gi, ''));
  // Electron grants every permission by default; pages only need these
  const allowed = ['fullscreen', 'clipboard-sanitized-write', 'storage-access', 'top-level-storage-access'];
  webSession.setPermissionRequestHandler((contents, permission, callback) => callback(allowed.includes(permission)));

  app.on('web-contents-created', (event, contents) => {
    contents.on('will-attach-webview', (e, webPreferences, params) => {
      delete webPreferences.preload;
      webPreferences.nodeIntegration = false;
      webPreferences.contextIsolation = true;
      webPreferences.sandbox = true;
      if (params.partition !== WEB_PARTITION || !isWebUrl(params.src)) e.preventDefault();
    });

    if (contents.getType() !== 'webview') return;
    contents.on('will-navigate', (e) => {
      if (!isWebUrl(e.url)) e.preventDefault();
    });
    contents.setWindowOpenHandler(({ url, disposition }) => {
      // Real popups are mostly sign-in windows that must talk to their opener
      if (disposition === 'new-window' && (isWebUrl(url) || url === 'about:blank')) {
        return { action: 'allow', overrideBrowserWindowOptions: { width: 600, height: 720, autoHideMenuBar: true } };
      }
      // Links that ask for a new tab stay in the same viewer
      if (isWebUrl(url)) contents.loadURL(url).catch(() => {});
      return { action: 'deny' };
    });
  });
}

/** Keep the app window on the app: links and dropped files must not replace it. */
function guardMainWindow(window) {
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isWebUrl(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event) => {
    const here = new URL(window.webContents.getURL());
    const next = new URL(event.url);
    if (next.origin !== here.origin || next.pathname !== here.pathname) event.preventDefault();
  });
}

/** Open a resource with the system browser or the default application. */
async function openSource(source) {
  if (isWebUrl(source)) {
    await shell.openExternal(source);
    return { success: true };
  }
  const error = await shell.openPath(toLocalPath(source));
  return error ? { success: false, error } : { success: true };
}

module.exports = { WEB_PARTITION, isWebUrl, registerScheme, setupFileProtocol, setupEmbeddedBrowser, guardMainWindow, openSource };
