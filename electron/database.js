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
      // Run createTables to ensure all tables exist (CREATE IF NOT EXISTS)
      this.createTables();
      this.saveDatabase();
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

    // Insert default settings
    this.db.run("INSERT OR IGNORE INTO settings (key, value) VALUES ('theme', 'light')");
    this.db.run("INSERT OR IGNORE INTO settings (key, value) VALUES ('defaultView', 'all')");
  }

  saveDatabase() {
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
    
    // Track creation in history
    this.addResourceHistory(lastId, 'created', { title, category, status });
    
    this.saveDatabase();
    return lastId;
  }

  updateResource(id, updates) {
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
      fields.push("date_completed = datetime('now')");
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
    if (status !== undefined) eventData.status = status;
    if (progress !== undefined) eventData.progress = progress;
    if (rating !== undefined) eventData.rating = rating;
    if (notes !== undefined) eventData.notes_updated = true;
    
    const eventType = status === 'completed' ? 'completed' : 
                     (status === 'in_progress' ? 'started' : 
                     (progress !== undefined || notes !== undefined || rating !== undefined ? 'progress' : 'edited'));
    
    if (Object.keys(eventData).length > 0 || fields.length > 0) {
      this.addResourceHistory(id, eventType, eventData);
    }
    
    this.saveDatabase();
    return true;
  }

  deleteResource(id) {
    // Notes outlive their resource: they stay in the vault, unlinked
    this.db.run('UPDATE notes SET resource_id = NULL WHERE resource_id = ?', [id]);
    const stmt = this.db.prepare('DELETE FROM resources WHERE id = ?');
    stmt.run([id]);
    stmt.free();
    this.saveDatabase();
    return true;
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
    return this.queryAll(`
      SELECT n.id, n.resource_id, n.title, n.kind, n.date_created, n.date_modified,
             substr(n.plain_text, 1, 160) as snippet, r.title as resource_title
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

  createNote({ title, kind, content, plain_text, file_name, resource_id, date_created, date_modified }) {
    this.db.run(`
      INSERT INTO notes (title, kind, content, plain_text, file_name, resource_id, date_created, date_modified)
      VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP), COALESCE(?, CURRENT_TIMESTAMP))
    `, [title || 'Untitled', kind || 'note', content || '', plain_text || '', file_name || null,
      resource_id || null, date_created || null, date_modified || null]);
    const { id } = this.queryAll('SELECT last_insert_rowid() as id')[0];
    this.saveDatabase();
    return id;
  }

  updateNote(id, updates) {
    const fields = ['title', 'content', 'plain_text', 'resource_id'].filter((f) => updates[f] !== undefined);
    if (fields.length === 0) return;
    this.db.run(
      `UPDATE notes SET ${fields.map((f) => `${f} = ?`).join(', ')}, date_modified = CURRENT_TIMESTAMP WHERE id = ?`,
      [...fields.map((f) => updates[f]), id]
    );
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
      notes: this.queryAll('SELECT * FROM notes ORDER BY id'),
      exportDate: new Date().toISOString()
    };
  }

  importData(data) {
    const { resources, notes } = data;
    const newIds = new Map();
    
    // Import resources
    if (resources) {
      resources.forEach(resource => {
        const tagArray = resource.tags ? resource.tags.split(',') : [];
        const res = { ...resource, tags: tagArray };
        delete res.id;
        newIds.set(resource.id, this.createResource(res));
      });
    }

    // Import notes, pointing them at the newly created resources
    if (notes) {
      notes.forEach(note => {
        this.createNote({ ...note, resource_id: newIds.get(note.resource_id) });
      });
    }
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
        ORDER BY cr.date_added DESC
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
    const stmt = this.db.prepare('DELETE FROM collections WHERE id = ?');
    stmt.run([id]);
    stmt.free();
    this.saveDatabase();
  }

  addResourceToCollection(collectionId, resourceId) {
    const stmt = this.db.prepare(
      'INSERT OR IGNORE INTO collection_resources (collection_id, resource_id) VALUES (?, ?)'
    );
    stmt.run([collectionId, resourceId]);
    stmt.free();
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
      ORDER BY timestamp DESC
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

  getGoalProgress(goalId) {
    const goal = this.getGoalById(goalId);
    if (!goal) return null;

    const startDate = new Date(goal.start_date);
    const now = new Date();

    let count = 0;
    if (goal.type === 'add_resources') {
      const stmt = this.db.prepare(`
        SELECT COUNT(*) as count FROM resources 
        WHERE date_added >= ?
      `);
      stmt.bind([goal.start_date]);
      if (stmt.step()) {
        count = stmt.getAsObject().count;
      }
      stmt.free();
    } else if (goal.type === 'complete_resources') {
      const stmt = this.db.prepare(`
        SELECT COUNT(*) as count FROM resources 
        WHERE date_completed >= ?
      `);
      stmt.bind([goal.start_date]);
      if (stmt.step()) {
        count = stmt.getAsObject().count;
      }
      stmt.free();
    }

    return {
      ...goal,
      current: count,
      progress: goal.target > 0 ? Math.min(Math.round((count / goal.target) * 100), 100) : 0,
    };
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

module.exports = ResourceDatabase;
