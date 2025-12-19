const { app, BrowserWindow, ipcMain, shell, dialog, Notification } = require('electron');
const path = require('path');
const ResourceDatabase = require('./database');
const MetadataFetcher = require('./metadataFetcher');
const FileWatcher = require('./fileWatcher');
const ExtensionServer = require('./extensionServer');

let mainWindow;
let db;
let fileWatcher;
let extensionServer;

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
      db.importData(data);
      return { success: true };
    }
    return { success: false };
  });

  // File operations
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
}
