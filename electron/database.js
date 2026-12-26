const initSqlJs = require('sql.js');
const path = require('path');
const { app } = require('electron');
const fs = require('fs');
const { randomUUID } = require('crypto');
const { escapeHtml, htmlToText } = require('./noteFormats');

// Raise this when migrate() gains a step
const SCHEMA_VERSION = 3;

class ResourceDatabase {
  constructor() {
    this.db = null;
    this.batchDepth = 0;
    this.dbPath = null;
    this.ready = false;
  }

  async init() {
    // Create data directory if it doesn't exist
    const userDataPath = app.getPath('userData');
    if (!fs.existsSync(userDataPath)) {
      fs.mkdirSync(userDataPath, { recursive: true });
    }
    
    this.dbPath = path.join(userDataPath, 'resources.db');
    console.log('Database path:', this.dbPath);

    // Initialize SQL.js
    const SQL = await initSqlJs();
    
    // Load existing database or create new one
    if (fs.existsSync(this.dbPath)) {
      const buffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(buffer);
      const version = this.queryAll('PRAGMA user_version')[0].user_version;
      if (version < SCHEMA_VERSION) {
        // Keep an untouched copy of the library from before the upgrade
        fs.copyFileSync(this.dbPath, path.join(userDataPath, `resources.before-upgrade-${SCHEMA_VERSION}.db`));
      }
      // Run createTables to ensure all tables exist (CREATE IF NOT EXISTS)
      this.createTables();
      this.migrate(version);
      this.saveDatabase();
    } else {
      this.db = new SQL.Database();
      this.createTables();
      this.migrate(0);
      this.saveDatabase();
    }

    this.ready = true;
  }

  createTables() {
    // Create resources table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS resources (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        type TEXT NOT NULL,
        source_type TEXT,
        source_path TEXT,
        thumbnail_url TEXT,
        custom_thumbnail TEXT DEFAULT NULL,
        category TEXT,
        status TEXT DEFAULT 'want_to_start',
        progress INTEGER DEFAULT 0,
        notes TEXT,
        rating INTEGER,
        date_added TEXT DEFAULT CURRENT_TIMESTAMP,
        date_completed TEXT,
        date_modified TEXT DEFAULT CURRENT_TIMESTAMP,
        metadata TEXT
      )
    `);

    // Add custom_thumbnail column to existing databases (migration)
    try {
      this.db.run(`ALTER TABLE resources ADD COLUMN custom_thumbnail TEXT DEFAULT NULL`);
      console.log('Added custom_thumbnail column to existing database');
    } catch (error) {
      // Column already exists, ignore error
      if (!error.message.includes('duplicate column name')) {
        console.error('Error adding custom_thumbnail column:', error);
      }
    }

    // Create tags table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL
      )
    `);

    // Create resource_tags relationship table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS resource_tags (
        resource_id INTEGER,
        tag_id INTEGER,
        FOREIGN KEY (resource_id) REFERENCES resources(id) ON DELETE CASCADE,
        FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE,
        PRIMARY KEY (resource_id, tag_id)
      )
    `);

    // Create collections table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS collections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        color TEXT DEFAULT '#6366f1',
        date_created TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create collection_resources relationship table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS collection_resources (
        collection_id INTEGER,
        resource_id INTEGER,
        date_added TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE,
        FOREIGN KEY (resource_id) REFERENCES resources(id) ON DELETE CASCADE,
        PRIMARY KEY (collection_id, resource_id)
      )
    `);

    // Create settings table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
      )
    `);

    // Create resource_history table for timeline
    this.db.run(`
      CREATE TABLE IF NOT EXISTS resource_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        resource_id INTEGER,
        event_type TEXT NOT NULL,
        event_data TEXT,
        timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (resource_id) REFERENCES resources(id) ON DELETE CASCADE
      )
    `);

    // Create goals table for tracking learning goals
    this.db.run(`
      CREATE TABLE IF NOT EXISTS goals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        target INTEGER NOT NULL,
        period TEXT NOT NULL,
        start_date TEXT DEFAULT CURRENT_TIMESTAMP,
        end_date TEXT,
        completed INTEGER DEFAULT 0,
        active INTEGER DEFAULT 1
      )
    `);

    // Notes: rich text written in the app, or a PDF/image stored in the notes folder
    this.db.run(`
      CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        resource_id INTEGER,
        title TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'note',
        content TEXT DEFAULT '',
        plain_text TEXT DEFAULT '',
        file_name TEXT,
        date_created TEXT DEFAULT CURRENT_TIMESTAMP,
        date_modified TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (resource_id) REFERENCES resources(id) ON DELETE SET NULL
      )
    `);

    // Marked text in PDFs and books. uid stays the same in backups, so notes can refer to it.
    this.db.run(`
      CREATE TABLE IF NOT EXISTS highlights (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT NOT NULL UNIQUE,
        resource_id INTEGER NOT NULL,
        unit TEXT NOT NULL,
        value TEXT NOT NULL,
        rects TEXT,
        text TEXT NOT NULL,
        label TEXT DEFAULT '',
        color TEXT DEFAULT 'yellow',
        date_created TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (resource_id) REFERENCES resources(id) ON DELETE CASCADE
      )
    `);

    // Insert default settings
    this.db.run("INSERT OR IGNORE INTO settings (key, value) VALUES ('theme', 'light')");
    this.db.run("INSERT OR IGNORE INTO settings (key, value) VALUES ('defaultView', 'all')");
  }

  /** Bring a library from an older version up to date. Every step is safe to repeat. */
  migrate(version) {
    const addColumn = (table, column, definition) => {
      const exists = this.queryAll(`PRAGMA table_info(${table})`).some((c) => c.name === column);
      if (!exists) this.db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    };
    addColumn('resources', 'resume', 'TEXT'); // where the user left off, as JSON
    addColumn('collection_resources', 'position', 'INTEGER'); // playlist order
    addColumn('notes', 'indexed', 'INTEGER DEFAULT 0'); // text of PDFs and images extracted

    addColumn('notes', 'uid', 'TEXT'); // what links between notes point to; survives backups
    for (const { id } of this.queryAll('SELECT id FROM notes WHERE uid IS NULL')) {
      this.db.run('UPDATE notes SET uid = ? WHERE id = ?', [randomUUID(), id]);
    }

    if (version < 2) {
      // The file watcher used to save categories the filters do not know
      const categories = { Course: 'learning', Video: 'movie', Book: 'book', Project: 'other', Other: 'other' };
      for (const [from, to] of Object.entries(categories)) {
        this.db.run('UPDATE resources SET category = ? WHERE category = ?', [to, from]);
      }
      // Deleting used to leave links to resources that no longer exist
      for (const table of ['resource_tags', 'collection_resources', 'resource_history']) {
        this.db.run(`DELETE FROM ${table} WHERE resource_id NOT IN (SELECT id FROM resources)`);
      }
      this.db.run('DELETE FROM collection_resources WHERE collection_id NOT IN (SELECT id FROM collections)');
      this.db.run("UPDATE resources SET progress = 100 WHERE status = 'completed'");
      this.db.run("UPDATE resources SET date_completed = date_modified WHERE status = 'completed' AND date_completed IS NULL");
    }
    this.db.run(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  }

  /** Group many changes into a single write, undone together if one fails. */
  batch(work) {
    const outermost = this.batchDepth === 0;
    if (outermost) this.db.run('BEGIN');
    this.batchDepth++;
    let result;
    try {
      result = work();
    } catch (error) {
      this.batchDepth--;
      if (outermost) this.db.run('ROLLBACK');
      throw error;
    }
    this.batchDepth--;
    if (outermost) {
      this.db.run('COMMIT');
      this.saveDatabase();
    }
    return result;
  }

  saveDatabase() {
    if (!this.db || this.batchDepth > 0) return;
    const data = this.db.export();
    const buffer = Buffer.from(data);
    // Write beside the database and swap, so a crash mid-write cannot corrupt it
    const tempPath = `${this.dbPath}.tmp`;
    fs.writeFileSync(tempPath, buffer);
    try {
      fs.renameSync(tempPath, this.dbPath);
    } catch (error) {
      // Windows can briefly lock the target (antivirus, backup tools)
      fs.writeFileSync(this.dbPath, buffer);
      fs.rmSync(tempPath, { force: true });
    }
  }

  // Resource CRUD operations
  getAllResources() {
    const stmt = this.db.prepare(`
      SELECT r.*, GROUP_CONCAT(t.name) as tags
      FROM resources r
      LEFT JOIN resource_tags rt ON r.id = rt.resource_id
      LEFT JOIN tags t ON rt.tag_id = t.id
      GROUP BY r.id
      ORDER BY r.date_modified DESC
    `);
    
    const results = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
  }

  getResourceById(id) {
    const stmt = this.db.prepare(`
      SELECT r.*, GROUP_CONCAT(t.name) as tags
      FROM resources r
      LEFT JOIN resource_tags rt ON r.id = rt.resource_id
      LEFT JOIN tags t ON rt.tag_id = t.id
      WHERE r.id = ?
      GROUP BY r.id
    `);
    
    stmt.bind([id]);
    let result = null;
    if (stmt.step()) {
      result = stmt.getAsObject();
    }
    stmt.free();
    return result;
  }

  createResource(resource) {
    return this.batch(() => {
      const { title, type, source_type, source_path, thumbnail_url, category, status, notes, rating, metadata, tags } = resource;
      const completed = status === 'completed';
      this.db.run(`
        INSERT INTO resources (title, type, source_type, source_path, thumbnail_url, category, status, progress, notes, rating, metadata, date_completed)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${completed ? 'CURRENT_TIMESTAMP' : 'NULL'})
      `, [title, type || category || 'other', source_type || 'manual', source_path || '', thumbnail_url || '', category || 'other',
        status || 'want_to_start', completed ? 100 : Number(resource.progress) || 0, notes || '', Number(rating) || null, metadata || '']);
      const { id } = this.queryAll('SELECT last_insert_rowid() as id')[0];
      if (tags && tags.length > 0) this.addTagsToResource(id, tags);
      this.addResourceHistory(id, 'created', { title, category, status });
      return id;
    });
  }

  /** Find a saved resource with the same link or file, ignoring trivial differences. */
  findBySource(source) {
    const key = sourceKey(source);
    if (!key) return null;
    return this.queryAll("SELECT id, title, source_path FROM resources WHERE source_path != ''")
      .find((r) => sourceKey(r.source_path) === key) || null;
  }

  /** Remember where the user stopped, without counting it as an edit. */
  setResume(id, resume) {
    this.db.run('UPDATE resources SET resume = ? WHERE id = ?', [resume ? JSON.stringify(resume) : null, id]);
    this.saveDatabase();
  }

  updateResource(id, updates) {
    return this.batch(() => this.applyResourceUpdate(id, updates));
  }

  applyResourceUpdate(id, updates) {
    const current = this.getResourceById(id);
    if (!current) return false;
    // A completed resource is always at 100%
    if (updates.status === 'completed') updates = { ...updates, progress: 100 };
    else if (updates.status && current.status === 'completed' && updates.progress === undefined) {
      updates = { ...updates, progress: 0 };
    }
    const { title, type, source_type, source_path, thumbnail_url, category, status, progress, notes, rating, metadata, tags } = updates;
    
    // Build dynamic UPDATE query with only provided fields
    const fields = [];
    const values = [];
    
    if (title !== undefined) {
      fields.push('title = ?');
      values.push(title);
    }
    if (type !== undefined) {
      fields.push('type = ?');
      values.push(type);
    }
    if (source_type !== undefined) {
      fields.push('source_type = ?');
      values.push(source_type);
    }
    if (source_path !== undefined) {
      fields.push('source_path = ?');
      values.push(source_path);
    }
    if (thumbnail_url !== undefined) {
      fields.push('thumbnail_url = ?');
      values.push(thumbnail_url);
    }
    if (category !== undefined) {
      fields.push('category = ?');
      values.push(category);
    }
    if (status !== undefined) {
      fields.push('status = ?');
      values.push(status);
    }
    if (progress !== undefined) {
      fields.push('progress = ?');
      values.push(progress);
    }
    if (notes !== undefined) {
      fields.push('notes = ?');
      values.push(notes);
    }
    if (rating !== undefined) {
      fields.push('rating = ?');
      values.push(rating);
    }
    if (metadata !== undefined) {
      fields.push('metadata = ?');
      values.push(metadata);
    }
    
    // Always update date_modified
    fields.push("date_modified = datetime('now')");
    
    // Update completion date if status changed to completed
    if (status === 'completed') {
      if (current.status !== 'completed') fields.push("date_completed = datetime('now')");
    } else if (status !== undefined && status !== 'completed') {
      // Clear completion date if status changed from completed to something else
      fields.push('date_completed = NULL');
    }
    
    // Only execute if there are fields to update
    if (fields.length > 0) {
      values.push(id); // Add id at the end for WHERE clause
      const query = `UPDATE resources SET ${fields.join(', ')} WHERE id = ?`;
      const stmt = this.db.prepare(query);
      stmt.run(values);
      stmt.free();
    }
    
    // Update tags
    if (tags !== undefined) {
      // Remove existing tags
      const delStmt = this.db.prepare('DELETE FROM resource_tags WHERE resource_id = ?');
      delStmt.run([id]);
      delStmt.free();
      
      // Add new tags
      if (tags.length > 0) {
        this.addTagsToResource(id, tags);
      }
    }
    
    // Track update in history
    const eventData = {};
    if (status !== undefined && status !== current.status) eventData.status = status;
    if (progress !== undefined && Number(progress) !== current.progress) eventData.progress = Number(progress);
    if (rating !== undefined && (Number(rating) || 0) !== (current.rating || 0)) eventData.rating = Number(rating);
    if (notes !== undefined && notes !== (current.notes || '')) eventData.notes_updated = true;
    
    const eventType = eventData.status === 'completed' ? 'completed' :
                     (eventData.status === 'in_progress' ? 'started' :
                     (Object.keys(eventData).length > 0 ? 'progress' : 'edited'));
    
    if (Object.keys(eventData).length > 0 || fields.length > 0) {
      this.addResourceHistory(id, eventType, eventData);
    }
    
    this.saveDatabase();
    return true;
  }

  deleteResource(id) {
    return this.batch(() => {
      // Notes outlive their resource: they stay in the vault, unlinked
      this.db.run('UPDATE notes SET resource_id = NULL WHERE resource_id = ?', [id]);
      for (const table of ['resource_tags', 'collection_resources', 'resource_history', 'highlights']) {
        this.db.run(`DELETE FROM ${table} WHERE resource_id = ?`, [id]);
      }
      this.db.run('DELETE FROM resources WHERE id = ?', [id]);
      return true;
    });
  }

  /** Remove everything the user has added. Settings stay. */
  clearAll() {
    this.batch(() => {
      for (const table of ['resource_tags', 'collection_resources', 'resource_history', 'highlights', 'notes', 'goals', 'collections', 'tags', 'resources']) {
        this.db.run(`DELETE FROM ${table}`);
      }
    });
  }

  // Notes
  queryAll(sql, params = []) {
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
  }

  /** List notes without their full content. filters: { resourceId, query } */
  getNotes(filters = {}) {
    let where = 'WHERE 1=1';
    const params = [];
    if (filters.resourceId) {
      where += ' AND n.resource_id = ?';
      params.push(filters.resourceId);
    }
    if (filters.query) {
      const like = `%${filters.query.replace(/[\\%_]/g, '\\$&')}%`;
      where += " AND (n.title LIKE ? ESCAPE '\\' OR n.plain_text LIKE ? ESCAPE '\\' OR r.title LIKE ? ESCAPE '\\')";
      params.push(like, like, like);
    }
    // When searching, show the words around the match
    const snippet = filters.query
      ? 'substr(n.plain_text, max(1, instr(lower(n.plain_text), lower(?)) - 40), 160)'
      : 'substr(n.plain_text, 1, 160)';
    if (filters.query) params.unshift(filters.query);
    return this.queryAll(`
      SELECT n.id, n.uid, n.resource_id, n.title, n.kind, n.date_created, n.date_modified,
             ${snippet} as snippet, r.title as resource_title
      FROM notes n
      LEFT JOIN resources r ON n.resource_id = r.id
      ${where}
      ORDER BY n.date_modified DESC, n.id DESC
    `, params);
  }

  getNoteById(id) {
    return this.queryAll(`
      SELECT n.*, r.title as resource_title
      FROM notes n
      LEFT JOIN resources r ON n.resource_id = r.id
      WHERE n.id = ?
    `, [id])[0] || null;
  }

  getNoteByUid(uid) {
    const found = this.queryAll('SELECT id FROM notes WHERE uid = ?', [uid])[0];
    return found ? this.getNoteById(found.id) : null;
  }

  /** Notes that contain a link to this one. */
  getBacklinks(id) {
    return this.queryAll(`
      SELECT n.id, n.title, r.title as resource_title
      FROM notes n
      LEFT JOIN resources r ON n.resource_id = r.id
      JOIN notes target ON target.id = ?
      WHERE n.id != target.id AND instr(n.content, 'data-note="' || target.uid || '"') > 0
      ORDER BY n.title
    `, [id]);
  }

  /** Links show the title of their note, so they follow when it is renamed. */
  relabelLinks(uid, title) {
    const link = new RegExp(`(<span\\b[^>]*\\bdata-note="${uid}"[^>]*>)[^<]*(?=</span>)`, 'g');
    for (const note of this.queryAll('SELECT id, content FROM notes WHERE instr(content, ?) > 0', [`data-note="${uid}"`])) {
      const content = note.content.replace(link, (match, start) => start + escapeHtml(title));
      if (content !== note.content) {
        this.db.run('UPDATE notes SET content = ?, plain_text = ? WHERE id = ?', [content, htmlToText(content), note.id]);
      }
    }
  }

  createNote({ title, kind, content, plain_text, file_name, resource_id, date_created, date_modified, indexed }) {
    this.db.run(`
      INSERT INTO notes (uid, title, kind, content, plain_text, file_name, resource_id, date_created, date_modified, indexed)
      VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP), ?)
    `, [randomUUID(), title || 'Untitled', kind || 'note', content || '', plain_text || '', file_name || null,
      resource_id || null, date_created || null, date_modified || null, indexed ? 1 : 0]);
    const { id } = this.queryAll('SELECT last_insert_rowid() as id')[0];
    this.saveDatabase();
    return id;
  }

  updateNote(id, updates) {
    const fields = ['title', 'content', 'plain_text', 'resource_id'].filter((f) => updates[f] !== undefined);
    if (fields.length === 0) return;
    const before = this.queryAll('SELECT uid, title FROM notes WHERE id = ?', [id])[0];
    if (!before) return;
    this.batch(() => {
      this.db.run(
        `UPDATE notes SET ${fields.map((f) => `${f} = ?`).join(', ')}, date_modified = CURRENT_TIMESTAMP WHERE id = ?`,
        [...fields.map((f) => updates[f]), id]
      );
      if (updates.title !== undefined && updates.title !== before.title) this.relabelLinks(before.uid, updates.title);
    });
  }

  /** PDF and image notes whose text has not been extracted yet. */
  getUnindexedNotes() {
    return this.queryAll("SELECT id, kind FROM notes WHERE kind != 'note' AND COALESCE(indexed, 0) = 0 ORDER BY id DESC");
  }

  setNoteText(id, text) {
    this.db.run('UPDATE notes SET plain_text = ?, indexed = 1 WHERE id = ?', [text, id]);
    this.saveDatabase();
  }

  deleteNote(id) {
    this.db.run('DELETE FROM notes WHERE id = ?', [id]);
    this.saveDatabase();
  }

  isNoteFileUsed(fileName) {
    return this.queryAll(
      'SELECT 1 FROM notes WHERE file_name = ? OR instr(content, ?) > 0 LIMIT 1',
      [fileName, fileName]
    ).length > 0;
  }

  // Highlights
  getHighlights(resourceId) {
    return this.queryAll('SELECT * FROM highlights WHERE resource_id = ? ORDER BY id', [resourceId])
      .map((h) => ({ ...h, rects: JSON.parse(h.rects || '[]') }));
  }

  searchHighlights(query) {
    const like = `%${query.replace(/[\\%_]/g, '\\$&')}%`;
    return this.queryAll(`
      SELECT h.uid, h.resource_id, h.unit, h.value, h.text, h.label, r.title as resource_title
      FROM highlights h JOIN resources r ON r.id = h.resource_id
      WHERE h.text LIKE ? ESCAPE '\\' ORDER BY h.id DESC LIMIT 20
    `, [like]);
  }

  addHighlight({ resource_id, unit, value, rects, text, label, color }) {
    const uid = randomUUID();
    this.db.run(
      'INSERT INTO highlights (uid, resource_id, unit, value, rects, text, label, color) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [uid, resource_id, unit, String(value), JSON.stringify(rects || []), text, label || '', color || 'yellow']
    );
    this.saveDatabase();
    return this.getHighlights(resource_id).find((h) => h.uid === uid);
  }

  setHighlightColor(uid, color) {
    this.db.run('UPDATE highlights SET color = ? WHERE uid = ?', [color, uid]);
    this.saveDatabase();
  }

  deleteHighlight(uid) {
    this.db.run('DELETE FROM highlights WHERE uid = ?', [uid]);
    this.saveDatabase();
  }

  // Tag operations
  addTagsToResource(resourceId, tagNames) {
    for (const tagName of tagNames) {
      const cleanTag = tagName.replace(/,/g, ' ').trim().toLowerCase();
      if (!cleanTag) continue;
      
      // Insert tag if it doesn't exist
      const insertTag = this.db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)');
      insertTag.run([cleanTag]);
      insertTag.free();
      
      // Get tag ID
      const getTag = this.db.prepare('SELECT id FROM tags WHERE name = ?');
      getTag.bind([cleanTag]);
      let tagId = null;
      if (getTag.step()) {
        tagId = getTag.getAsObject().id;
      }
      getTag.free();
      
      if (tagId) {
        // Link tag to resource
        const linkTag = this.db.prepare('INSERT OR IGNORE INTO resource_tags (resource_id, tag_id) VALUES (?, ?)');
        linkTag.run([resourceId, tagId]);
        linkTag.free();
      }
    }
    this.saveDatabase();
  }

  getAllTags() {
    const stmt = this.db.prepare('SELECT * FROM tags ORDER BY name');
    const results = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
  }

  // Search and filter
  searchResources(query, filters = {}) {
    let sql = `
      SELECT r.*, GROUP_CONCAT(t.name) as tags
      FROM resources r
      LEFT JOIN resource_tags rt ON r.id = rt.resource_id
      LEFT JOIN tags t ON rt.tag_id = t.id
      WHERE 1=1
    `;
    const params = [];

    if (query) {
      sql += ` AND (r.title LIKE ? OR r.notes LIKE ?)`;
      params.push(`%${query}%`, `%${query}%`);
    }

    if (filters.category && filters.category !== 'all') {
      sql += ` AND r.category = ?`;
      params.push(filters.category);
    }

    if (filters.status) {
      sql += ` AND r.status = ?`;
      params.push(filters.status);
    }

    sql += ` GROUP BY r.id ORDER BY r.date_modified DESC`;

    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    
    const results = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
  }

  // Statistics
  getStatistics() {
    const totalStmt = this.db.prepare('SELECT COUNT(*) as count FROM resources');
    totalStmt.step();
    const total = totalStmt.getAsObject().count;
    totalStmt.free();

    const inProgressStmt = this.db.prepare("SELECT COUNT(*) as count FROM resources WHERE status = 'in_progress'");
    inProgressStmt.step();
    const inProgress = inProgressStmt.getAsObject().count;
    inProgressStmt.free();

    const completedStmt = this.db.prepare("SELECT COUNT(*) as count FROM resources WHERE status = 'completed'");
    completedStmt.step();
    const completed = completedStmt.getAsObject().count;
    completedStmt.free();

    const byCategoryStmt = this.db.prepare('SELECT category, COUNT(*) as count FROM resources GROUP BY category');
    const byCategory = [];
    while (byCategoryStmt.step()) {
      byCategory.push(byCategoryStmt.getAsObject());
    }
    byCategoryStmt.free();
    
    return {
      total,
      inProgress,
      completed,
      byCategory
    };
  }

  // Settings
  getSetting(key) {
    const stmt = this.db.prepare('SELECT value FROM settings WHERE key = ?');
    stmt.bind([key]);
    let result = null;
    if (stmt.step()) {
      result = stmt.getAsObject().value;
    }
    stmt.free();
    return result;
  }

  setSetting(key, value) {
    const stmt = this.db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
    stmt.run([key, value]);
    stmt.free();
    this.saveDatabase();
  }

  // Export/Import
  exportData() {
    const all = (table) => this.queryAll(`SELECT * FROM ${table}`);
    return {
      version: 2,
      exportDate: new Date().toISOString(),
      resources: this.getAllResources(),
      collections: all('collections'),
      collection_resources: all('collection_resources'),
      resource_history: all('resource_history'),
      goals: all('goals'),
      highlights: all('highlights'),
      notes: all('notes'),
      settings: all('settings'),
    };
  }

  /**
   * Add a backup to the library. Items that are already here are kept as they
   * are, so restoring the same backup twice does not create duplicates.
   * Returns how many resources and notes were added.
   */
  importData(data) {
    if (!data || !Array.isArray(data.resources)) throw new Error('This is not a ResourceHub backup');
    return this.batch(() => {
      const added = { resources: 0, notes: 0 };
      const insert = (table, row) => {
        const columns = this.queryAll(`PRAGMA table_info(${table})`).map((c) => c.name)
          .filter((name) => name !== 'id' && row[name] !== undefined);
        this.db.run(
          `INSERT OR IGNORE INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
          columns.map((name) => row[name])
        );
        return this.queryAll('SELECT last_insert_rowid() as id')[0].id;
      };

      const existing = new Map(this.getAllResources().map((r) => [`${r.title}\n${sourceKey(r.source_path)}`, r.id]));
      const resourceIds = new Map();
      const isNew = new Set();
      for (const resource of data.resources) {
        const key = `${resource.title}\n${sourceKey(resource.source_path)}`;
        let id = existing.get(key);
        if (!id) {
          id = insert('resources', resource);
          existing.set(key, id);
          isNew.add(id);
          added.resources++;
          if (resource.tags) this.addTagsToResource(id, resource.tags.split(','));
        }
        resourceIds.set(resource.id, id);
      }

      for (const event of data.resource_history || []) {
        const id = resourceIds.get(event.resource_id);
        if (isNew.has(id)) insert('resource_history', { ...event, resource_id: id });
      }

      const collections = new Map(this.getAllCollections().map((c) => [c.name, c.id]));
      const collectionIds = new Map();
      for (const collection of data.collections || []) {
        if (!collections.has(collection.name)) collections.set(collection.name, insert('collections', collection));
        collectionIds.set(collection.id, collections.get(collection.name));
      }
      for (const link of data.collection_resources || []) {
        const collection_id = collectionIds.get(link.collection_id);
        const resource_id = resourceIds.get(link.resource_id);
        if (collection_id && resource_id) insert('collection_resources', { ...link, collection_id, resource_id });
      }

      const goals = new Set(this.getAllGoals().map((g) => `${g.type}|${g.target}|${g.start_date}`));
      for (const goal of data.goals || []) {
        if (!goals.has(`${goal.type}|${goal.target}|${goal.start_date}`)) insert('goals', goal);
      }

      const noteKey = (n) => `${n.title}\n${n.file_name || ''}\n${n.content || ''}`;
      const notes = new Set(this.queryAll('SELECT title, file_name, content FROM notes').map(noteKey));
      const noteUids = new Set(this.queryAll('SELECT uid FROM notes').map((n) => n.uid));
      for (const note of data.notes || []) {
        if (notes.has(noteKey(note))) continue;
        // An edited copy of a note that is still here cannot share its identity
        const uid = note.uid && !noteUids.has(note.uid) ? note.uid : randomUUID();
        noteUids.add(uid);
        insert('notes', { ...note, uid, resource_id: resourceIds.get(note.resource_id) ?? null });
        added.notes++;
      }

      const highlights = new Set(this.queryAll('SELECT uid FROM highlights').map((h) => h.uid));
      for (const highlight of data.highlights || []) {
        const resource_id = resourceIds.get(highlight.resource_id);
        if (resource_id && highlight.uid && !highlights.has(highlight.uid)) insert('highlights', { ...highlight, resource_id });
      }
      return added;
    });
  }

  // Get recommendations based on resource ID
  getRecommendations(resourceId, limit = 5) {
    const resource = this.getResourceById(resourceId);
    if (!resource) return [];

    // Get tags for this resource
    const tags = resource.tags ? resource.tags.split(',').map(t => t.trim()) : [];
    
    if (tags.length === 0) {
      // No tags, return recent resources in same category
      const stmt = this.db.prepare(`
        SELECT r.*, GROUP_CONCAT(t.name) as tags
        FROM resources r
        LEFT JOIN resource_tags rt ON r.id = rt.resource_id
        LEFT JOIN tags t ON rt.tag_id = t.id
        WHERE r.id != ? AND r.category = ?
        GROUP BY r.id
        ORDER BY r.date_added DESC
        LIMIT ?
      `);
      stmt.bind([resourceId, resource.category, limit]);
      const recommendations = [];
      while (stmt.step()) {
        recommendations.push(stmt.getAsObject());
      }
      stmt.free();
      return recommendations;
    }

    // Get all resources with similar tags
    const placeholders = tags.map(() => '?').join(',');
    const query = `
      SELECT r.*, GROUP_CONCAT(DISTINCT t.name) as tags,
             COUNT(DISTINCT rt.tag_id) as tag_matches
      FROM resources r
      LEFT JOIN resource_tags rt ON r.id = rt.resource_id
      LEFT JOIN tags t ON rt.tag_id = t.id
      WHERE r.id != ? 
        AND rt.tag_id IN (
          SELECT id FROM tags WHERE name IN (${placeholders})
        )
      GROUP BY r.id
      ORDER BY tag_matches DESC, r.rating DESC, r.date_added DESC
      LIMIT ?
    `;
    
    const stmt = this.db.prepare(query);
    stmt.bind([resourceId, ...tags, limit]);
    const recommendations = [];
    while (stmt.step()) {
      recommendations.push(stmt.getAsObject());
    }
    stmt.free();
    
    return recommendations;
  }

  // Get "continue learning" suggestions (in-progress resources)
  getContinueLearning(limit = 5) {
    const stmt = this.db.prepare(`
      SELECT r.*, GROUP_CONCAT(t.name) as tags
      FROM resources r
      LEFT JOIN resource_tags rt ON r.id = rt.resource_id
      LEFT JOIN tags t ON rt.tag_id = t.id
      WHERE r.status = 'in_progress'
      GROUP BY r.id
      ORDER BY r.date_modified DESC
      LIMIT ?
    `);
    stmt.bind([limit]);
    const resources = [];
    while (stmt.step()) {
      resources.push(stmt.getAsObject());
    }
    stmt.free();
    return resources;
  }

  // Collection operations
  getAllCollections() {
    const stmt = this.db.prepare(`
      SELECT c.*, COUNT(cr.resource_id) as resource_count
      FROM collections c
      LEFT JOIN collection_resources cr ON c.id = cr.collection_id
      GROUP BY c.id
      ORDER BY c.date_created DESC
    `);
    const collections = [];
    while (stmt.step()) {
      collections.push(stmt.getAsObject());
    }
    stmt.free();
    return collections;
  }

  getCollectionById(id) {
    const stmt = this.db.prepare('SELECT * FROM collections WHERE id = ?');
    stmt.bind([id]);
    let collection = null;
    if (stmt.step()) {
      collection = stmt.getAsObject();
    }
    stmt.free();

    if (collection) {
      // Get resources in this collection
      const resStmt = this.db.prepare(`
        SELECT r.*, GROUP_CONCAT(t.name) as tags
        FROM resources r
        INNER JOIN collection_resources cr ON r.id = cr.resource_id
        LEFT JOIN resource_tags rt ON r.id = rt.resource_id
        LEFT JOIN tags t ON rt.tag_id = t.id
        WHERE cr.collection_id = ?
        GROUP BY r.id
        ORDER BY cr.position IS NULL, cr.position, cr.date_added DESC
      `);
      resStmt.bind([id]);
      const resources = [];
      while (resStmt.step()) {
        resources.push(resStmt.getAsObject());
      }
      resStmt.free();
      collection.resources = resources;
    }

    return collection;
  }

  createCollection(name, description, color = '#6366f1') {
    const stmt = this.db.prepare(
      'INSERT INTO collections (name, description, color) VALUES (?, ?, ?)'
    );
    stmt.run([name, description, color]);
    const id = this.db.exec('SELECT last_insert_rowid() as id')[0].values[0][0];
    stmt.free();
    this.saveDatabase();
    return this.getCollectionById(id);
  }

  updateCollection(id, updates) {
    const { name, description, color } = updates;
    const fields = [];
    const values = [];

    if (name !== undefined) {
      fields.push('name = ?');
      values.push(name);
    }
    if (description !== undefined) {
      fields.push('description = ?');
      values.push(description);
    }
    if (color !== undefined) {
      fields.push('color = ?');
      values.push(color);
    }

    if (fields.length > 0) {
      values.push(id);
      const stmt = this.db.prepare(
        `UPDATE collections SET ${fields.join(', ')} WHERE id = ?`
      );
      stmt.run(values);
      stmt.free();
      this.saveDatabase();
    }

    return this.getCollectionById(id);
  }

  deleteCollection(id) {
    this.batch(() => {
      this.db.run('DELETE FROM collection_resources WHERE collection_id = ?', [id]);
      this.db.run('DELETE FROM collections WHERE id = ?', [id]);
    });
  }

  addResourceToCollection(collectionId, resourceId, position = null) {
    this.db.run(
      'INSERT OR IGNORE INTO collection_resources (collection_id, resource_id, position) VALUES (?, ?, ?)',
      [collectionId, resourceId, position]
    );
    this.saveDatabase();
  }

  removeResourceFromCollection(collectionId, resourceId) {
    const stmt = this.db.prepare(
      'DELETE FROM collection_resources WHERE collection_id = ? AND resource_id = ?'
    );
    stmt.run([collectionId, resourceId]);
    stmt.free();
    this.saveDatabase();
  }

  getCollectionsForResource(resourceId) {
    const stmt = this.db.prepare(`
      SELECT c.*
      FROM collections c
      INNER JOIN collection_resources cr ON c.id = cr.collection_id
      WHERE cr.resource_id = ?
    `);
    stmt.bind([resourceId]);
    const collections = [];
    while (stmt.step()) {
      collections.push(stmt.getAsObject());
    }
    stmt.free();
    return collections;
  }

  // Resource History / Timeline Methods
  addResourceHistory(resourceId, eventType, eventData = null) {
    const stmt = this.db.prepare(
      'INSERT INTO resource_history (resource_id, event_type, event_data) VALUES (?, ?, ?)'
    );
    stmt.run([resourceId, eventType, eventData ? JSON.stringify(eventData) : null]);
    stmt.free();
    this.saveDatabase();
  }

  getResourceHistory(resourceId) {
    const stmt = this.db.prepare(`
      SELECT * FROM resource_history
      WHERE resource_id = ?
      ORDER BY timestamp DESC, id DESC
    `);
    stmt.bind([resourceId]);
    const history = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      if (row.event_data) {
        try {
          row.event_data = JSON.parse(row.event_data);
        } catch (e) {
          // Keep as string if parse fails
        }
      }
      history.push(row);
    }
    stmt.free();
    return history;
  }

  // Goals Methods
  createGoal(type, target, period) {
    const stmt = this.db.prepare(
      'INSERT INTO goals (type, target, period) VALUES (?, ?, ?)'
    );
    stmt.run([type, target, period]);
    const id = this.db.exec('SELECT last_insert_rowid() as id')[0].values[0][0];
    stmt.free();
    this.saveDatabase();
    return this.getGoalById(id);
  }

  getGoalById(id) {
    const stmt = this.db.prepare('SELECT * FROM goals WHERE id = ?');
    stmt.bind([id]);
    let goal = null;
    if (stmt.step()) {
      goal = stmt.getAsObject();
    }
    stmt.free();
    return goal;
  }

  getAllGoals() {
    const stmt = this.db.prepare('SELECT * FROM goals ORDER BY active DESC, start_date DESC');
    const goals = [];
    while (stmt.step()) {
      goals.push(stmt.getAsObject());
    }
    stmt.free();
    return goals;
  }

  updateGoal(id, updates) {
    const { completed, active, end_date } = updates;
    const fields = [];
    const values = [];

    if (completed !== undefined) {
      fields.push('completed = ?');
      values.push(completed);
    }
    if (active !== undefined) {
      fields.push('active = ?');
      values.push(active);
    }
    if (end_date !== undefined) {
      fields.push('end_date = ?');
      values.push(end_date);
    }

    if (fields.length > 0) {
      values.push(id);
      const stmt = this.db.prepare(`UPDATE goals SET ${fields.join(', ')} WHERE id = ?`);
      stmt.run(values);
      stmt.free();
      this.saveDatabase();
    }
    return this.getGoalById(id);
  }

  deleteGoal(id) {
    const stmt = this.db.prepare('DELETE FROM goals WHERE id = ?');
    stmt.run([id]);
    stmt.free();
    this.saveDatabase();
  }

  /** A goal counts what happened between its start and the end of its period. */
  getGoalProgress(goalId) {
    const goal = this.getGoalById(goalId);
    if (!goal) return null;
    const span = { week: '+7 days', month: '+1 month', quarter: '+3 months' }[goal.period] || '+7 days';
    const column = goal.type === 'add_resources' ? 'date_added' : 'date_completed';
    const row = this.queryAll(`
      SELECT datetime(?1, ?2) as deadline,
             datetime(?1, ?2) < datetime('now') as ended,
             (SELECT COUNT(*) FROM resources WHERE ${column} >= ?1 AND ${column} < datetime(?1, ?2)) as current
    `, [goal.start_date, span])[0];
    return {
      ...goal,
      ...row,
      progress: goal.target > 0 ? Math.min(Math.round((row.current / goal.target) * 100), 100) : 0,
    };
  }

  /** Number of things done per local day: resource activity and notes. */
  getActivity() {
    return this.queryAll(`
      SELECT day, COUNT(*) as count FROM (
        SELECT date(timestamp, 'localtime') as day FROM resource_history
        UNION ALL SELECT date(date_created, 'localtime') FROM notes
        UNION ALL SELECT date(date_created, 'localtime') FROM highlights
        UNION ALL SELECT date(date_modified, 'localtime') FROM notes WHERE date(date_modified) != date(date_created)
      ) WHERE day IS NOT NULL GROUP BY day ORDER BY day
    `);
  }

  // Thumbnail management methods
  updateResourceThumbnail(resourceId, thumbnailPath) {
    const stmt = this.db.prepare(`
      UPDATE resources 
      SET custom_thumbnail = ?, date_modified = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run([thumbnailPath, resourceId]);
    stmt.free();
    this.saveDatabase();
  }

  removeResourceThumbnail(resourceId) {
    const stmt = this.db.prepare(`
      UPDATE resources 
      SET custom_thumbnail = NULL, date_modified = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run([resourceId]);
    stmt.free();
    this.saveDatabase();
  }

  getAllResourceIds() {
    const stmt = this.db.prepare('SELECT id FROM resources');
    const ids = [];
    while (stmt.step()) {
      ids.push(stmt.getAsObject().id);
    }
    stmt.free();
    return ids;
  }

  close() {
    if (this.db) {
      this.saveDatabase();
      this.db.close();
      this.db = null;
    }
  }
}

/** Same page or file, ignoring things like a trailing slash, "www." or tracking codes. */
function sourceKey(source) {
  const text = (source || '').trim();
  if (!/^https?:/i.test(text)) return text.toLowerCase();
  try {
    const url = new URL(text);
    const host = url.hostname.replace(/^(www|m)\./, '');
    const id = host === 'youtu.be' ? url.pathname.slice(1) : host === 'youtube.com' && url.searchParams.get('v');
    if (id) return `youtube:${id}`;
    const query = [...url.searchParams].filter(([k]) => !/^(utm_\w+|fbclid|gclid|igsh|igshid)$/i.test(k)).map((p) => p.join('=')).sort().join('&');
    return `${host}${url.pathname.replace(/\/+$/, '')}${query && `?${query}`}${url.hash}`;
  } catch {
    return text.toLowerCase();
  }
}

ResourceDatabase.sourceKey = sourceKey;
module.exports = ResourceDatabase;
