// Local server the browser extension talks to.
// Only approved browser extensions may save: a website cannot fake the Origin
// header, and the server is not reachable from other computers.
const http = require('http');
const { dialog } = require('electron');
const { findMetadata, guessCategory } = require('./metadataFetcher');

const MAX_BODY = 1024 * 1024;
const EXTENSION_ORIGIN = /^(chrome|moz)-extension:\/\/[\w-]+$/;

class ExtensionServer {
  constructor(db, port = 3001, { onSaved, getWindow } = {}) {
    this.db = db;
    this.port = port;
    this.server = null;
    this.onSaved = onSaved;
    this.getWindow = getWindow;
    this.pendingApproval = null;
  }

  start() {
    this.server = http.createServer((req, res) => {
      this.handle(req, res).catch((error) => {
        console.error('Extension server error:', error);
        this.reply(res, 500, { success: false, error: 'Failed to save resource' });
      });
    });
    this.server.on('error', (error) => console.error('Extension server error:', error.message));
    this.server.listen(this.port, '127.0.0.1');
  }

  stop() {
    this.server?.close();
    this.server = null;
  }

  reply(res, status, body) {
    if (res.headersSent) return;
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  }

  async handle(req, res) {
    const origin = req.headers.origin || '';
    if (EXTENSION_ORIGIN.test(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    // Refuses pages that point their own domain at this computer
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return this.reply(res, 403, { error: 'Forbidden' });
    if (req.method === 'OPTIONS') return this.reply(res, 200, {});

    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname === '/ping' && req.method === 'GET') return this.reply(res, 200, { status: 'ok', app: 'ResourceHub' });
    if (pathname !== '/api/add-resource' || req.method !== 'POST') return this.reply(res, 404, { error: 'Not found' });

    if (!EXTENSION_ORIGIN.test(origin)) return this.reply(res, 403, { error: 'Only the browser extension can save' });
    if (!(await this.isApproved(origin))) {
      return this.reply(res, 403, { success: false, error: 'This extension was not allowed in ResourceHub' });
    }

    let data;
    try {
      data = JSON.parse(await this.readBody(req));
    } catch {
      return this.reply(res, 400, { error: 'Invalid request' });
    }
    if (!/^https?:\/\//i.test(data.url || '')) return this.reply(res, 400, { error: 'Missing a web address' });
    return this.save(data, res);
  }

  readBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on('data', (chunk) => {
        size += chunk.length;
        if (size > MAX_BODY) { req.destroy(); reject(new Error('Request too large')); } else chunks.push(chunk);
      });
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on('error', reject);
    });
  }

  approved() {
    return JSON.parse(this.db.getSetting('approved_extensions') || '[]');
  }

  /** The first time an extension saves something, ask the user. */
  async isApproved(origin) {
    if (this.approved().includes(origin)) return true;
    if (this.pendingApproval) return false;
    this.pendingApproval = (async () => {
      const options = {
        type: 'question',
        title: 'Browser extension',
        message: 'Allow a browser extension to save to ResourceHub?',
        detail: `If you just used the ResourceHub extension, choose Allow. You will only be asked once.\n\n${origin}`,
        buttons: ['Allow', 'Block'],
        defaultId: 0,
        cancelId: 1,
      };
      const window = this.getWindow?.();
      if (window) { window.show(); window.focus(); }
      const { response } = await (window ? dialog.showMessageBox(window, options) : dialog.showMessageBox(options));
      if (response === 0) this.db.setSetting('approved_extensions', JSON.stringify([...this.approved(), origin]));
      return response === 0;
    })().finally(() => { this.pendingApproval = null; });
    return this.pendingApproval;
  }

  async save(data, res) {
    const existing = this.db.findBySource(data.url);
    if (existing) {
      return this.reply(res, 200, { success: true, duplicate: true, message: 'Already in your library', resourceId: existing.id });
    }
    // Saving a link from a page: the page's own title would be the wrong one
    const details = data.title ? {} : await findMetadata(data.url);
    const description = data.description || details.description;
    const id = this.db.createResource({
      title: String(data.title || details.title).slice(0, 500),
      type: 'url',
      source_type: 'extension',
      source_path: data.url,
      category: guessCategory(data.url, data.category),
      status: data.status,
      thumbnail_url: data.thumbnail_url || details.thumbnail || '',
      metadata: description ? JSON.stringify({ description }) : '',
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    });
    this.onSaved?.(id);
    return this.reply(res, 200, { success: true, message: 'Saved to your library', resourceId: id });
  }
}

module.exports = ExtensionServer;
