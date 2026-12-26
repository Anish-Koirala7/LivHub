// Note vault: files on disk (PDFs, scans, images inside notes), import and export.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { fileURLToPath, pathToFileURL } = require('url');
const { BrowserWindow } = require('electron');
const mammoth = require('mammoth');
const formats = require('./noteFormats');
const { extractZip } = require('./archive');

const IMAGE_EXTS = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'];
const DOCUMENT_EXTS = ['.md', '.markdown', '.txt', '.html', '.htm', '.docx', '.pdf'];
const ASSET_URL = /rhfile:\/\/asset\/([\w.-]+)/g;
const isSafeName = (name) => typeof name === 'string' && /^[\w-]+\.\w+$/.test(name);

const PRINT_CSS = `
  body { font: 14px/1.6 "Segoe UI", system-ui, sans-serif; color: #111; }
  h1, h2, h3 { line-height: 1.25; } img { max-width: 100%; }
  pre { background: #f3f4f6; padding: 12px; border-radius: 6px; white-space: pre-wrap; }
  code { font-family: Consolas, monospace; }
  blockquote { border-left: 3px solid #d1d5db; margin-left: 0; padding-left: 14px; color: #4b5563; }
  table { border-collapse: collapse; width: 100%; } th, td { border: 1px solid #d1d5db; padding: 6px 10px; text-align: left; }
  th p, td p { margin: 0; } [data-note] { text-decoration: underline; }
  ul[data-type=taskList] { list-style: none; padding-left: 0; } ul[data-type=taskList] label { display: none; }
  li[data-type=taskItem]::before { content: "\\2610\\00a0"; } li[data-type=taskItem][data-checked=true]::before { content: "\\2611\\00a0"; }
  li[data-type=taskItem] > div, li[data-type=taskItem] > div > p:first-child { display: inline; }`;

class NotesManager {
  constructor(db, dataDir) {
    this.db = db;
    this.dir = path.join(dataDir, 'notes');
    fs.mkdirSync(this.dir, { recursive: true });
  }

  filePath(name) {
    return isSafeName(name) ? path.join(this.dir, name) : null;
  }

  storeFile(sourcePath) {
    const name = `${crypto.randomUUID()}${path.extname(sourcePath).toLowerCase()}`;
    fs.copyFileSync(sourcePath, path.join(this.dir, name));
    return name;
  }

  storeImage(data, extension) {
    const ext = `.${String(extension).toLowerCase()}`;
    if (!IMAGE_EXTS.includes(ext)) throw new Error('Unsupported image type');
    const name = `${crypto.randomUUID()}${ext}`;
    fs.writeFileSync(path.join(this.dir, name), Buffer.from(data));
    return `rhfile://asset/${name}`;
  }

  deleteNote(id) {
    const note = this.db.getNoteById(id);
    if (!note) return;
    this.db.deleteNote(id);
    const files = [...(note.content || '').matchAll(ASSET_URL)].map((m) => m[1]);
    if (note.file_name) files.push(note.file_name);
    for (const name of new Set(files)) {
      const target = this.filePath(name);
      if (target && !this.db.isNoteFileUsed(name)) fs.rmSync(target, { force: true });
    }
  }

  removeAllFiles() {
    for (const name of fs.readdirSync(this.dir)) fs.rmSync(path.join(this.dir, name), { force: true });
  }

  // ---- Import ----

  /** Copy images that sit next to an imported document into the vault. */
  adoptLocalImages(html, baseDir) {
    return html.replace(/(<img\b[^>]*?\bsrc=")([^"]+)(")/gi, (match, before, src, after) => {
      if (/^(https?|rhfile):/i.test(src)) return match;
      try {
        // Pictures inside Word files arrive as data; keep them out of the database
        const embedded = /^data:image\/(\w+);base64,(.+)$/.exec(src);
        if (embedded) return `${before}${this.storeImage(Buffer.from(embedded[2], 'base64'), embedded[1])}${after}`;
        if (/^data:/i.test(src)) return match;
        const file = /^file:/i.test(src) ? fileURLToPath(src) : path.resolve(baseDir, decodeURIComponent(src));
        if (!IMAGE_EXTS.includes(path.extname(file).toLowerCase()) || !fs.existsSync(file)) return match;
        return `${before}rhfile://asset/${this.storeFile(file)}${after}`;
      } catch {
        return match;
      }
    });
  }

  async importFile(file, resourceId) {
    const ext = path.extname(file).toLowerCase();
    // Notion appends a 32 character id to every exported file name
    const name = path.basename(file, path.extname(file)).replace(/\s+[0-9a-f]{32}$/i, '') || 'Untitled';

    if (ext === '.pdf' || IMAGE_EXTS.includes(ext)) {
      return this.db.createNote({
        title: name,
        kind: ext === '.pdf' ? 'pdf' : 'image',
        file_name: this.storeFile(file),
        resource_id: resourceId,
      });
    }

    let html;
    const source = () => fs.readFileSync(file, 'utf8');
    if (['.md', '.markdown'].includes(ext)) html = formats.markdownToHtml(source());
    else if (ext === '.txt') html = formats.textToHtml(source());
    else if (['.html', '.htm'].includes(ext)) {
      const raw = source();
      html = (raw.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? raw)
        .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '');
    } else if (ext === '.docx') {
      html = (await mammoth.convertToHtml({ path: file })).value;
    } else {
      throw new Error(`${ext || 'This file type'} is not supported`);
    }

    const { title, html: body } = formats.splitTitle(html, name);
    const content = this.adoptLocalImages(body, path.dirname(file));
    return this.db.createNote({
      title,
      kind: 'note',
      content,
      plain_text: formats.htmlToText(content),
      resource_id: resourceId,
    });
  }

  /** A Notion export, or any zip of notes. */
  async importZip(file, resourceId) {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'resourcehub-import-'));
    try {
      await extractZip(file, temp);
      const list = () => fs.readdirSync(temp, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile()).map((entry) => path.join(entry.parentPath ?? entry.path, entry.name));
      // Notion puts large exports in zips inside the zip
      for (const inner of list().filter((f) => /\.zip$/i.test(f))) await extractZip(inner, path.dirname(inner));
      const files = list().filter((f) => !f.includes('__MACOSX'));
      const documents = files.filter((f) => DOCUMENT_EXTS.includes(path.extname(f).toLowerCase()));
      // Pictures next to documents belong to them; a zip of only pictures is a set of notes
      const items = documents.length ? documents : files.filter((f) => IMAGE_EXTS.includes(path.extname(f).toLowerCase()));
      if (!items.length) throw new Error('no notes were found inside');
      return await this.importFiles(items, resourceId);
    } finally {
      fs.rmSync(temp, { recursive: true, force: true });
    }
  }

  async importFiles(files, resourceId) {
    const imported = [];
    const failed = [];
    for (const file of files) {
      try {
        if (/\.zip$/i.test(file)) {
          const result = await this.importZip(file, resourceId);
          imported.push(...result.imported);
          failed.push(...result.failed);
        } else imported.push(await this.importFile(file, resourceId));
      } catch (error) {
        failed.push(`${path.basename(file)}: ${error.message}`);
      }
    }
    return { imported, failed };
  }

  /** Combine photos of handwritten pages into one PDF note, one photo per page. */
  async photosToPdf(photos, resourceId) {
    const pages = [...photos]
      .sort((a, b) => path.basename(a).localeCompare(path.basename(b), undefined, { numeric: true }))
      .map((photo) => `<div><img src="${pathToFileURL(photo).href}"></div>`)
      .join('');
    const pdf = await this.renderPdf(
      `<style>@page{margin:0}body{margin:0}div{height:100vh;display:flex;align-items:center;justify-content:center;break-after:page;overflow:hidden}
       div:last-child{break-after:auto}img{max-width:100%;max-height:100%}</style>${pages}`,
      { margins: { top: 0, bottom: 0, left: 0, right: 0 } }
    );
    const name = `${crypto.randomUUID()}.pdf`;
    fs.writeFileSync(path.join(this.dir, name), pdf);
    return this.db.createNote({
      title: `Handwritten notes ${new Date().toLocaleDateString('en-CA')}`,
      kind: 'pdf',
      file_name: name,
      resource_id: resourceId,
    });
  }

  // ---- Export ----

  async renderPdf(body, options = {}) {
    const tempFile = path.join(os.tmpdir(), `resourcehub-${crypto.randomUUID()}.html`);
    // Imported notes may contain arbitrary markup, so scripts stay off here
    const win = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true } });
    try {
      fs.writeFileSync(tempFile, `<!DOCTYPE html><meta charset="utf-8">${body}`);
      await win.loadFile(tempFile);
      return await win.webContents.printToPDF({ pageSize: 'A4', printBackground: true, ...options });
    } finally {
      win.destroy();
      fs.rmSync(tempFile, { force: true });
    }
  }

  async exportNote(note, destination) {
    if (note.kind !== 'note') {
      fs.copyFileSync(this.filePath(note.file_name), destination);
      return;
    }
    if (path.extname(destination).toLowerCase() === '.pdf') {
      const content = (note.content || '').replace(ASSET_URL, (url, name) =>
        pathToFileURL(path.join(this.dir, name)).href);
      fs.writeFileSync(destination, await this.renderPdf(
        `<style>${PRINT_CSS}</style><h1>${formats.escapeHtml(note.title)}</h1>${content}`));
      return;
    }
    const folder = `${path.basename(destination, path.extname(destination))}_files`;
    const body = formats.htmlToMarkdown(note.content).replace(ASSET_URL, (url, name) => {
      const source = path.join(this.dir, name);
      if (!fs.existsSync(source)) return url;
      const target = path.join(path.dirname(destination), folder);
      fs.mkdirSync(target, { recursive: true });
      fs.copyFileSync(source, path.join(target, name));
      return `${encodeURIComponent(folder).replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29'))}/${name}`;
    });
    fs.writeFileSync(destination, `# ${note.title}\n\n${body}`);
  }

  defaultFileName(note) {
    return safeFileName(note.title) + (note.kind === 'note' ? '.md' : path.extname(note.file_name));
  }

  /** Export notes into parentDir, one sub-folder per resource. */
  async exportAll(notes, parentDir) {
    const root = uniquePath(path.join(parentDir, 'ResourceHub Notes'));
    const folders = new Map();
    let count = 0;
    const failed = [];
    for (const { id } of notes) {
      const note = this.db.getNoteById(id);
      const key = note.resource_id ?? 'unlinked';
      if (!folders.has(key)) {
        const folder = uniquePath(path.join(root, safeFileName(note.resource_title || 'Unlinked notes')));
        fs.mkdirSync(folder, { recursive: true });
        folders.set(key, folder);
      }
      try {
        await this.exportNote(note, uniquePath(path.join(folders.get(key), this.defaultFileName(note))));
        count++;
      } catch (error) {
        failed.push(`${note.title}: ${error.message}`);
      }
    }
    return { path: root, count, failed };
  }

}

function safeFileName(name) {
  const clean = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').slice(0, 100).replace(/[. ]+$/, '').trim();
  return !clean || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(clean) ? `Note ${clean}`.trim() : clean;
}

function uniquePath(target) {
  const { dir, name, ext } = path.parse(target);
  let candidate = target;
  for (let i = 2; fs.existsSync(candidate); i++) candidate = path.join(dir, `${name} (${i})${ext}`);
  return candidate;
}

NotesManager.IMAGE_EXTS = IMAGE_EXTS;
NotesManager.DOCUMENT_EXTS = DOCUMENT_EXTS;
module.exports = NotesManager;
