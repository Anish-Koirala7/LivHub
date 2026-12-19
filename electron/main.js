const { app, BrowserWindow, ipcMain, shell, dialog, Notification, protocol } = require('electron');
const path = require('path');
const fs = require('fs');
const ResourceDatabase = require('./database');
const MetadataFetcher = require('./metadataFetcher');
const FileWatcher = require('./fileWatcher');
const ExtensionServer = require('./extensionServer');
const ThumbnailManager = require('./thumbnailManager');
const NotesManager = require('./notesManager');
const viewer = require('./viewer');

viewer.registerScheme();

let mainWindow;
let db;
let fileWatcher;
let extensionServer;
let thumbnailManager;
let notesManager;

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
      enableRemoteModule: false,
      webSecurity: true,
      // Enable file path access for drag-and-drop
      enableWebSQL: false,
      // In-app viewer: <webview> for websites, plugins for the PDF viewer
      webviewTag: true,
      plugins: true,
    },
    backgroundColor: '#F9FAFB',
    icon: path.join(__dirname, '../public/icon.png'),
    show: false, // Don't show until ready
    frame: true, // Ensure native frame is visible
    titleBarStyle: 'default', // Use default title bar
  });

  // Show window when ready to prevent flickering
  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize(); // Start maximized
    mainWindow.show();
  });

  viewer.guardMainWindow(mainWindow);

  // Load the app
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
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
    const deletedCount = await thumbnailManager.cleanupOrphans(() => db.getAllResourceIds());
    if (deletedCount > 0) {
      console.log(`Cleaned up ${deletedCount} orphaned thumbnails`);
    }
  }, 2000);
  
  // Register custom protocol for thumbnails
  protocol.registerFileProtocol('thumbnail', (request, callback) => {
    const url = request.url.replace('thumbnail://', '');
    const thumbnailPath = path.join(app.getPath('userData'), url);
    
    // Security check: ensure the path is within the thumbnails directory
    const thumbnailDir = path.join(app.getPath('userData'), 'thumbnails');
    if (!thumbnailPath.startsWith(thumbnailDir)) {
      console.error('Invalid thumbnail path:', thumbnailPath);
      callback({ error: -10 }); // ACCESS_DENIED
      return;
    }
    
    callback({ path: thumbnailPath });
  });
  
  // Notes vault and in-app viewer
  notesManager = new NotesManager(db, path.dirname(db.dbPath));
  viewer.setupFileProtocol(db, notesManager);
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
    extensionServer = new ExtensionServer(db, 3001);
    extensionServer.start();
  } catch (error) {
    console.error('Error starting extension server:', error);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    if (db) db.close();
    if (extensionServer) extensionServer.stop();
    if (fileWatcher) fileWatcher.stopWatching();
    app.quit();
  }
});

app.on('before-quit', () => {
  if (db) db.close();
  if (extensionServer) extensionServer.stop();
  if (fileWatcher) fileWatcher.stopWatching();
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

  // Export/Import
  ipcMain.handle('db:exportData', async () => {
    const data = db.exportData();
    const { filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Data',
      defaultPath: `resourcehub-backup-${Date.now()}.json`,
      filters: [{ name: 'JSON Files', extensions: ['json'] }]
    });

    if (filePath) {
      const fs = require('fs');
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
      notesManager.backupFiles(filePath);
      return { success: true, path: filePath };
    }
    return { success: false };
  });

  ipcMain.handle('db:importData', async () => {
    const { filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Data',
      filters: [{ name: 'JSON Files', extensions: ['json'] }],
      properties: ['openFile']
    });

    if (filePaths && filePaths.length > 0) {
      const fs = require('fs');
      const data = JSON.parse(fs.readFileSync(filePaths[0], 'utf8'));
      notesManager.restoreFiles(filePaths[0]);
      db.importData(data);
      return { success: true };
    }
    return { success: false };
  });

  // Notes
  ipcMain.handle('notes:list', (event, filters) => db.getNotes(filters));
  ipcMain.handle('notes:get', (event, id) => db.getNoteById(id));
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
        { name: 'Notes', extensions: ['md', 'markdown', 'txt', 'html', 'htm', 'pdf', ...imageExtensions] },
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

  // File operations
  ipcMain.handle('resource:openSource', (event, source) => viewer.openSource(source));

  ipcMain.handle('shell:openExternal', async (event, url) => {
    await shell.openExternal(url);
    return true;
  });

  ipcMain.handle('dialog:selectFile', async () => {
    const { filePaths } = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: [
        { name: 'All Files', extensions: ['*'] },
        { name: 'Videos', extensions: ['mp4', 'avi', 'mkv', 'mov'] },
        { name: 'Documents', extensions: ['pdf', 'doc', 'docx', 'txt'] },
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
    return await MetadataFetcher.fetchMetadata(url);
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
