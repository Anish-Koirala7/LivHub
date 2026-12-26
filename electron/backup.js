// Full backups: one zip with every table, note file and thumbnail.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createZip, extractZip } = require('./archive');

const FOLDERS = ['notes', 'thumbnails'];
const KEEP = 5;
const INTERVALS = { daily: 1, weekly: 7 };

class BackupManager {
  constructor(db, dataDir) {
    this.db = db;
    this.dataDir = dataDir;
    this.running = null;
  }

  get folder() {
    return this.db.getSetting('backup_folder') || path.join(this.dataDir, 'backups');
  }

  get frequency() {
    return this.db.getSetting('backup_frequency') || 'weekly';
  }

  static fileName(prefix) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${prefix}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.zip`;
  }

  async create(destination) {
    const entries = [{ name: 'data.json', data: JSON.stringify(this.db.exportData()) }];
    for (const folder of FOLDERS) {
      const directory = path.join(this.dataDir, folder);
      if (!fs.existsSync(directory)) continue;
      for (const name of fs.readdirSync(directory)) entries.push({ name: `${folder}/${name}`, file: path.join(directory, name) });
    }
    await createZip(destination, entries);
    return destination;
  }

  /** Accepts current zip backups and the older .json format. */
  async restore(file) {
    if (/\.json$/i.test(file)) {
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      this.copyFiles(file.replace(/\.json$/i, '') + '-files', 'notes');
      return this.db.importData(data);
    }
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'resourcehub-restore-'));
    try {
      await extractZip(file, temp);
      const dataFile = path.join(temp, 'data.json');
      if (!fs.existsSync(dataFile)) throw new Error('This is not a ResourceHub backup');
      const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
      const added = this.db.importData(data);
      for (const folder of FOLDERS) this.copyFiles(path.join(temp, folder), folder);
      this.renameThumbnails();
      return added;
    } finally {
      fs.rmSync(temp, { recursive: true, force: true });
    }
  }

  copyFiles(source, folder) {
    if (!fs.existsSync(source)) return;
    const target = path.join(this.dataDir, folder);
    fs.mkdirSync(target, { recursive: true });
    for (const name of fs.readdirSync(source)) {
      const destination = path.join(target, name);
      if (/^[\w-]+\.\w+$/.test(name) && !fs.existsSync(destination)) fs.copyFileSync(path.join(source, name), destination);
    }
  }

  /** Thumbnail names carry the resource id, which can change during a restore. */
  renameThumbnails() {
    for (const { id, custom_thumbnail: current } of this.db.getAllResources()) {
      const match = /^thumbnails\/resource_(\d+)_thumb_(.+)$/.exec(current || '');
      if (!match || Number(match[1]) === id) continue;
      const renamed = `thumbnails/resource_${id}_thumb_${match[2]}`;
      const source = path.join(this.dataDir, current);
      if (!fs.existsSync(source)) continue;
      fs.copyFileSync(source, path.join(this.dataDir, renamed));
      this.db.updateResourceThumbnail(id, renamed);
    }
  }

  async runAutomatic() {
    const days = INTERVALS[this.frequency];
    const last = Number(this.db.getSetting('last_auto_backup')) || 0;
    if (!days || this.running || Date.now() - last < days * 86400000) return null;
    if (!this.db.getAllResourceIds().length && !this.db.getNotes().length) return null;
    return this.backupNow();
  }

  backupNow() {
    this.running ??= (async () => {
      fs.mkdirSync(this.folder, { recursive: true });
      const file = await this.create(path.join(this.folder, BackupManager.fileName('resourcehub-auto')));
      this.db.setSetting('last_auto_backup', String(Date.now()));
      const old = fs.readdirSync(this.folder).filter((n) => /^resourcehub-auto-[\d-]+\.zip$/.test(n)).sort().slice(0, -KEEP);
      for (const name of old) fs.rmSync(path.join(this.folder, name), { force: true });
      return file;
    })().finally(() => { this.running = null; });
    return this.running;
  }

  status() {
    return {
      folder: this.folder,
      frequency: this.frequency,
      last: Number(this.db.getSetting('last_auto_backup')) || null,
      keep: KEEP,
    };
  }
}

module.exports = BackupManager;
