const { app, BrowserWindow, ipcMain, shell, dialog, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const ResourceDatabase = require('./database');
const { findMetadata } = require('./metadataFetcher');
const FileWatcher = require('./fileWatcher');
const ExtensionServer = require('./extensionServer');
const ThumbnailManager = require('./thumbnailManager');
const NotesManager = require('./notesManager');
const BackupManager = require('./backup');
const importers = require('./importers');
const ocr = require('./ocr');
const viewer = require('./viewer');

viewer.registerScheme();

let mainWindow;
let db;
let fileWatcher;
let extensionServer;
let thumbnailManager;
let notesManager;
let backupManager;

const isDevelopment = process.env.NODE_ENV === 'development';

/** Tell the open page that something changed outside of it. */
function notifyPage(channel, data) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, data);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 768,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      webviewTag: true, // the in-app browser
    },
    backgroundColor: '#F9FAFB',
    icon: path.join(__dirname, '../public/icon.png'),
    show: false, // Don't show until ready
    autoHideMenuBar: true, // Alt shows the menu
  });

  // Show window when ready to prevent flickering
  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize(); // Start maximized
    mainWindow.show();
  });

  viewer.guardMainWindow(mainWindow);

  // Load the app
  if (isDevelopment) {
    mainWindow.loadURL('http://localhost:5173'); // Ctrl+Shift+I opens the developer tools
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  // Initialize database
  db = new ResourceDatabase();
  await db.init();
  
  // Initialize thumbnail manager
  thumbnailManager = new ThumbnailManager(db.dbPath);
  
  // Clean up orphaned thumbnails on startup
  setTimeout(async () => {
    if (!db.db) return; // already closing
    const deletedCount = await thumbnailManager.cleanupOrphans(() => db.getAllResourceIds());
    if (deletedCount > 0) {
      console.log(`Cleaned up ${deletedCount} orphaned thumbnails`);
    }
  }, 2000);
  
  // Notes vault and in-app viewer
  notesManager = new NotesManager(db, path.dirname(db.dbPath));
  backupManager = new BackupManager(db, path.dirname(db.dbPath));
  viewer.setupFileProtocol(db, notesManager, thumbnailManager.thumbnailDir);
  viewer.setupEmbeddedBrowser();

  // Set up IPC handlers
  setupIPCHandlers();
  
  createWindow();
  
  // Initialize file watcher AFTER window is created
  setTimeout(async () => {
    try {
      fileWatcher = new FileWatcher(db, mainWindow);
      const watchEnabled = await db.getSetting('file_watching_enabled');
      if (watchEnabled === 'true' || watchEnabled === null) {
        await fileWatcher.startWatching();
      }
    } catch (error) {
      console.error('Error initializing file watcher:', error);
    }
  }, 1000);
  
  // Start extension server for browser extension
  try {
    extensionServer = new ExtensionServer(db, 3001, {
      onSaved: () => notifyPage('library-changed'),
      getWindow: () => mainWindow,
    });
    extensionServer.start();
  } catch (error) {
    console.error('Error starting extension server:', error);
  }

  // Automatic backups: shortly after start, then hourly in case the app stays open
  const backup = () => backupManager.runAutomatic().catch((error) => console.error('Automatic backup failed:', error));
  setTimeout(backup, 15000);
  setInterval(backup, 3600000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  fileWatcher?.stopWatching();
  extensionServer?.stop();
  ocr.stop().catch(() => {});
  db?.close();
});

function setupIPCHandlers() {
  // Resource operations
  ipcMain.handle('db:getAllResources', () => {
    return db.getAllResources();
  });

  ipcMain.handle('db:getResourceById', (event, id) => {
    return db.getResourceById(id);
  });

  ipcMain.handle('db:createResource', (event, resource) => {
    return db.createResource(resource);
  });

  ipcMain.handle('db:updateResource', (event, id, updates) => {
    return db.updateResource(id, updates);
  });

  ipcMain.handle('db:deleteResource', (event, id) => {
    return db.deleteResource(id);
  });

  ipcMain.handle('db:searchResources', (event, query, filters) => {
    return db.searchResources(query, filters);
  });

  // Tag operations
  ipcMain.handle('db:getAllTags', () => {
    return db.getAllTags();
  });

  // Statistics
  ipcMain.handle('db:getStatistics', () => {
    return db.getStatistics();
  });

  // Recommendations
  ipcMain.handle('db:getRecommendations', (event, resourceId, limit) => {
    return db.getRecommendations(resourceId, limit);
  });

  ipcMain.handle('db:getContinueLearning', (event, limit) => {
    return db.getContinueLearning(limit);
  });

  // Collections
  ipcMain.handle('db:getAllCollections', () => {
    return db.getAllCollections();
  });

  ipcMain.handle('db:getCollectionById', (event, id) => {
    return db.getCollectionById(id);
  });

  ipcMain.handle('db:createCollection', (event, name, description, color) => {
    return db.createCollection(name, description, color);
  });

  ipcMain.handle('db:updateCollection', (event, id, updates) => {
    return db.updateCollection(id, updates);
  });

  ipcMain.handle('db:deleteCollection', (event, id) => {
    return db.deleteCollection(id);
  });

  ipcMain.handle('db:addResourceToCollection', (event, collectionId, resourceId) => {
    return db.addResourceToCollection(collectionId, resourceId);
  });

  ipcMain.handle('db:removeResourceFromCollection', (event, collectionId, resourceId) => {
    return db.removeResourceFromCollection(collectionId, resourceId);
  });

  ipcMain.handle('db:getCollectionsForResource', (event, resourceId) => {
    return db.getCollectionsForResource(resourceId);
  });

  // Resource History
  ipcMain.handle('db:getResourceHistory', (event, resourceId) => {
    return db.getResourceHistory(resourceId);
  });

  // Goals
  ipcMain.handle('db:createGoal', (event, type, target, period) => {
    return db.createGoal(type, target, period);
  });

  ipcMain.handle('db:getAllGoals', () => {
    return db.getAllGoals();
  });

  ipcMain.handle('db:getGoalProgress', (event, goalId) => {
    return db.getGoalProgress(goalId);
  });

  ipcMain.handle('db:updateGoal', (event, id, updates) => {
    return db.updateGoal(id, updates);
  });

  ipcMain.handle('db:deleteGoal', (event, id) => {
    return db.deleteGoal(id);
  });

  // Notifications
  ipcMain.handle('notification:show', (event, title, body) => {
    if (Notification.isSupported()) {
      new Notification({ title, body }).show();
    }
    return true;
  });

  // File Watcher
  ipcMain.handle('fileWatcher:start', () => {
    if (fileWatcher) {
      fileWatcher.startWatching();
      return true;
    }
    return false;
  });

  ipcMain.handle('fileWatcher:stop', () => {
    if (fileWatcher) {
      fileWatcher.stopWatching();
      return true;
    }
    return false;
  });

  ipcMain.handle('fileWatcher:setFolders', (event, folders) => {
    if (fileWatcher) {
      return fileWatcher.setWatchedFolders(folders);
    }
    return false;
  });

  ipcMain.handle('fileWatcher:setTypes', (event, types) => {
    if (fileWatcher) {
      return fileWatcher.setAutoImportTypes(types);
    }
    return false;
  });

  // Settings
  ipcMain.handle('db:getSetting', (event, key) => {
    return db.getSetting(key);
  });

  ipcMain.handle('db:setSetting', (event, key, value) => {
    return db.setSetting(key, value);
  });

  // Backups
  ipcMain.handle('db:exportData', async () => {
    const { filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Save backup',
      defaultPath: BackupManager.fileName('resourcehub-backup'),
      filters: [{ name: 'ResourceHub backup', extensions: ['zip'] }],
    });
    if (!filePath) return { success: false };
    await backupManager.create(filePath);
    return { success: true, path: filePath };
  });

  ipcMain.handle('db:importData', async () => {
    const { filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Restore backup',
      defaultPath: backupManager.folder,
      filters: [{ name: 'ResourceHub backup', extensions: ['zip', 'json'] }],
      properties: ['openFile'],
    });
    if (!filePaths || !filePaths.length) return { success: false };
    return { success: true, ...(await backupManager.restore(filePaths[0])) };
  });

  ipcMain.handle('backup:status', () => backupManager.status());
  ipcMain.handle('backup:now', () => backupManager.backupNow());
  ipcMain.handle('backup:setFrequency', (event, frequency) => db.setSetting('backup_frequency', frequency));
  ipcMain.handle('backup:chooseFolder', async () => {
    const { filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose a folder for automatic backups',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (filePaths.length) db.setSetting('backup_folder', filePaths[0]);
    return backupManager.status();
  });
  ipcMain.handle('backup:openFolder', () => {
    fs.mkdirSync(backupManager.folder, { recursive: true });
    return shell.openPath(backupManager.folder);
  });

  // A backup is made first, so clearing can be undone by restoring it
  ipcMain.handle('db:clearAll', async () => {
    const folder = path.join(path.dirname(db.dbPath), 'backups');
    fs.mkdirSync(folder, { recursive: true });
    const file = await backupManager.create(path.join(folder, BackupManager.fileName('before-clearing')));
    db.clearAll();
    notesManager.removeAllFiles();
    await thumbnailManager.cleanupOrphans(() => []);
    return file;
  });

  // Notes
  ipcMain.handle('notes:list', (event, filters) => db.getNotes(filters));
  ipcMain.handle('notes:get', (event, id) => db.getNoteById(id));
  ipcMain.handle('notes:getByUid', (event, uid) => db.getNoteByUid(uid));
  ipcMain.handle('notes:backlinks', (event, id) => db.getBacklinks(id));
  ipcMain.handle('highlights:list', (event, resourceId) => db.getHighlights(resourceId));
  ipcMain.handle('highlights:search', (event, query) => db.searchHighlights(query));
  ipcMain.handle('highlights:add', (event, highlight) => db.addHighlight(highlight));
  ipcMain.handle('highlights:setColor', (event, uid, color) => db.setHighlightColor(uid, color));
  ipcMain.handle('highlights:delete', (event, uid) => db.deleteHighlight(uid));
  ipcMain.handle('notes:create', (event, note) => db.createNote(note));
  ipcMain.handle('notes:update', (event, id, updates) => db.updateNote(id, updates));
  ipcMain.handle('notes:delete', (event, id) => notesManager.deleteNote(id));
  ipcMain.handle('notes:saveImage', (event, data, extension) => notesManager.storeImage(data, extension));
  ipcMain.handle('notes:importPaths', (event, paths, resourceId) => notesManager.importFiles(paths, resourceId));

  // Synchronous so the last edit is stored before the window closes
  ipcMain.on('notes:updateSync', (event, id, updates) => {
    db.updateNote(id, updates);
    event.returnValue = true;
  });

  const imageExtensions = NotesManager.IMAGE_EXTS.map((ext) => ext.slice(1));

  ipcMain.handle('notes:import', async (event, resourceId) => {
    const { filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Notes',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Notes', extensions: ['zip', ...NotesManager.DOCUMENT_EXTS.map((ext) => ext.slice(1)), ...imageExtensions] },
      ],
    });
    return notesManager.importFiles(filePaths, resourceId);
  });

  ipcMain.handle('notes:photosToPdf', async (event, resourceId) => {
    const { filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose photos of your handwritten pages',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Photos', extensions: imageExtensions }],
    });
    return filePaths.length ? notesManager.photosToPdf(filePaths, resourceId) : null;
  });

  ipcMain.handle('notes:export', async (event, id) => {
    const note = db.getNoteById(id);
    const defaultPath = notesManager.defaultFileName(note);
    const { filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Note',
      defaultPath,
      filters: note.kind === 'note'
        ? [{ name: 'Markdown', extensions: ['md'] }, { name: 'PDF', extensions: ['pdf'] }]
        : [{ name: 'File', extensions: [path.extname(defaultPath).slice(1)] }],
    });
    if (!filePath) return { success: false };
    await notesManager.exportNote(note, filePath);
    return { success: true, path: filePath };
  });

  ipcMain.handle('notes:exportAll', async (event, resourceId) => {
    const { filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose where to export notes',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (!filePaths.length) return { success: false };
    return { success: true, ...(await notesManager.exportAll(db.getNotes({ resourceId }), filePaths[0])) };
  });

  // Text inside PDFs and photos, so the vault can search it
  ipcMain.handle('notes:unindexed', () => db.getUnindexedNotes());
  ipcMain.handle('notes:setText', (event, id, text) => db.setNoteText(id, text));
  ipcMain.handle('notes:readImage', (event, id) => ocr.recognize(notesManager.filePath(db.getNoteById(id).file_name)));
  ipcMain.handle('ocr:recognize', (event, data) => ocr.recognize(Buffer.from(data)));

  // Where the user left off
  ipcMain.handle('resource:setResume', (event, id, resume) => db.setResume(id, resume));
  ipcMain.handle('resource:findBySource', (event, source) => db.findBySource(source));
  ipcMain.handle('db:getActivity', () => db.getActivity());

  // Bulk imports
  ipcMain.handle('bookmarks:read', async () => {
    const { filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Choose the bookmarks file exported from your browser',
      properties: ['openFile'],
      filters: [{ name: 'Bookmarks', extensions: ['html', 'htm'] }],
    });
    return filePaths.length ? importers.parseBookmarks(fs.readFileSync(filePaths[0], 'utf8')) : null;
  });
  ipcMain.handle('bookmarks:import', (event, bookmarks) => importers.importBookmarks(db, bookmarks));
  ipcMain.handle('playlist:import', async (event, url) => {
    try {
      return { success: true, ...importers.importPlaylist(db, await importers.fetchPlaylist(url)) };
    } catch (error) {
      console.error('Playlist import failed:', error);
      return { success: false, error: error.message };
    }
  });

  // File operations
  ipcMain.handle('resource:openSource', (event, source) => viewer.openSource(source));

  ipcMain.handle('shell:openExternal', async (event, url) => {
    if (!viewer.isWebUrl(url)) return false;
    await shell.openExternal(url);
    return true;
  });

  ipcMain.handle('dialog:selectFile', async () => {
    const { filePaths } = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: [
        { name: 'All Files', extensions: ['*'] },
        { name: 'Videos', extensions: ['mp4', 'avi', 'mkv', 'mov', 'webm'] },
        { name: 'Documents', extensions: ['pdf', 'epub', 'doc', 'docx', 'txt', 'md'] },
      ]
    });
    return filePaths && filePaths.length > 0 ? filePaths[0] : null;
  });

  // App operations
  ipcMain.handle('app:getVersion', () => {
    return app.getVersion();
  });

  // Metadata fetching
  ipcMain.handle('metadata:fetch', async (event, url) => {
    return findMetadata(url);
  });

  // Thumbnail operations
  ipcMain.handle('thumbnail:upload', async (event, resourceId, sourcePath) => {
    try {
      const relativePath = await thumbnailManager.uploadThumbnail(resourceId, sourcePath);
      db.updateResourceThumbnail(resourceId, relativePath);
      return { success: true, path: relativePath };
    } catch (error) {
      console.error('Thumbnail upload error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('thumbnail:remove', async (event, resourceId) => {
    try {
      await thumbnailManager.removeThumbnail(resourceId);
      db.removeResourceThumbnail(resourceId);
      return { success: true };
    } catch (error) {
      console.error('Thumbnail remove error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('thumbnail:verify', (event, thumbnailPath) => {
    return thumbnailManager.verifyThumbnailExists(thumbnailPath);
  });

  ipcMain.handle('thumbnail:getAbsolutePath', (event, thumbnailPath) => {
    return thumbnailManager.getAbsolutePath(thumbnailPath);
  });

  ipcMain.handle('thumbnail:getStorageInfo', () => {
    return thumbnailManager.getStorageInfo();
  });

  ipcMain.handle('dialog:selectImage', async () => {
    const { filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Thumbnail Image',
      properties: ['openFile'],
      filters: [
        { name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif'] }
      ]
    });
    return filePaths && filePaths.length > 0 ? filePaths[0] : null;
  });
}
