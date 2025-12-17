const initSqlJs = require('sql.js');
const path = require('path');
const { app } = require('electron');
const fs = require('fs');

class ResourceDatabase {
  constructor() {
    this.db = null;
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
    } else {
      this.db = new SQL.Database();
      this.createTables();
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

    // Create settings table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
      )
    `);

    // Insert default settings
    this.db.run("INSERT OR IGNORE INTO settings (key, value) VALUES ('theme', 'light')");
    this.db.run("INSERT OR IGNORE INTO settings (key, value) VALUES ('defaultView', 'all')");
  }

  saveDatabase() {
    const data = this.db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(this.dbPath, buffer);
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
    const { title, type, source_type, source_path, thumbnail_url, category, status, progress, notes, rating, metadata, tags } = resource;
    
    const stmt = this.db.prepare(`
      INSERT INTO resources (title, type, source_type, source_path, thumbnail_url, category, status, progress, notes, rating, metadata, date_added, date_modified)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `);
    
    stmt.run([title, type, source_type || 'manual', source_path || '', thumbnail_url || '', category, status || 'want_to_start', progress || 0, notes || '', rating || null, metadata || '']);
    stmt.free();
    
    // Get the last inserted ID
    const idStmt = this.db.prepare("SELECT last_insert_rowid() as id");
    idStmt.step();
    const lastId = idStmt.getAsObject().id;
    idStmt.free();
    
    // Add tags if provided
    if (tags && tags.length > 0) {
      this.addTagsToResource(lastId, tags);
    }
    
    this.saveDatabase();
    return lastId;
  }

  updateResource(id, updates) {
    const { title, type, source_type, source_path, thumbnail_url, category, status, progress, notes, rating, metadata, tags } = updates;
    
    const stmt = this.db.prepare(`
      UPDATE resources 
      SET title = ?, type = ?, source_type = ?, source_path = ?, thumbnail_url = ?, 
          category = ?, status = ?, progress = ?, notes = ?, rating = ?, metadata = ?,
          date_modified = datetime('now')
      WHERE id = ?
    `);
    
    stmt.run([title, type, source_type, source_path, thumbnail_url, category, status, progress, notes, rating, metadata, id]);
    stmt.free();
    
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
    
    // Update completion date if status changed to completed
    if (status === 'completed') {
      const compStmt = this.db.prepare("UPDATE resources SET date_completed = datetime('now') WHERE id = ?");
      compStmt.run([id]);
      compStmt.free();
    }
    
    this.saveDatabase();
    return true;
  }

  deleteResource(id) {
    const stmt = this.db.prepare('DELETE FROM resources WHERE id = ?');
    stmt.run([id]);
    stmt.free();
    this.saveDatabase();
    return true;
  }

  // Tag operations
  addTagsToResource(resourceId, tagNames) {
    for (const tagName of tagNames) {
      const cleanTag = tagName.trim().toLowerCase();
      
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
    const resources = this.getAllResources();
    const tags = this.getAllTags();
    const settingsStmt = this.db.prepare('SELECT * FROM settings');
    const settings = [];
    while (settingsStmt.step()) {
      settings.push(settingsStmt.getAsObject());
    }
    settingsStmt.free();
    
    return {
      resources,
      tags,
      settings,
      exportDate: new Date().toISOString()
    };
  }

  importData(data) {
    const { resources } = data;
    
    // Import resources
    if (resources) {
      resources.forEach(resource => {
        const tagArray = resource.tags ? resource.tags.split(',') : [];
        const res = { ...resource, tags: tagArray };
        delete res.id;
        this.createResource(res);
      });
    }
  }

  close() {
    if (this.db) {
      this.saveDatabase();
      this.db.close();
    }
  }
}

module.exports = ResourceDatabase;
