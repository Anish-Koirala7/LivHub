const chokidar = require('chokidar');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

class FileWatcher {
  constructor(db, mainWindow) {
    this.db = db;
    this.mainWindow = mainWindow;
    this.watcher = null;
    this.watchedFolders = [];
    this.isWatching = false;
  }

  async startWatching() {
    if (this.isWatching) return;

    try {
      // Get watched folders from settings
      const watchedFoldersStr = await this.db.getSetting('watched_folders');
      this.watchedFolders = watchedFoldersStr ? JSON.parse(watchedFoldersStr) : [];

      // Default to Downloads folder if none set
      if (this.watchedFolders.length === 0) {
        const downloadsPath = app.getPath('downloads');
        this.watchedFolders = [downloadsPath];
        await this.db.setSetting('watched_folders', JSON.stringify(this.watchedFolders));
      }

      // Start watching
      this.watcher = chokidar.watch(this.watchedFolders, {
        ignored: /(^|[\/\\])\../, // ignore dotfiles
        persistent: true,
        ignoreInitial: true, // Don't trigger for existing files on start
        awaitWriteFinish: {
          stabilityThreshold: 2000,
          pollInterval: 100
        }
      });

      this.watcher
        .on('add', (filePath) => this.handleNewFile(filePath))
        .on('error', (error) => console.error('File watcher error:', error));

      this.isWatching = true;
      console.log('File watcher started for:', this.watchedFolders);
    } catch (error) {
      console.error('Error starting file watcher:', error);
      this.isWatching = false;
    }
  }

  stopWatching() {
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
      this.isWatching = false;
      console.log('File watcher stopped');
    }
  }

  async handleNewFile(filePath) {
    try {
      const ext = path.extname(filePath).toLowerCase();
      const fileName = path.basename(filePath);

      // Check if file type should be auto-imported
      const autoImportTypes = await this.getAutoImportTypes();
      if (!autoImportTypes.includes(ext)) {
        return;
      }

      console.log('New file detected:', fileName);

      // Categorize by extension
      let category = 'Other';
      let type = 'file';

      if (['.pdf'].includes(ext)) {
        category = 'Course';
        type = 'pdf';
      } else if (['.mp4', '.mkv', '.avi', '.mov'].includes(ext)) {
        category = 'Video';
        type = 'video';
      } else if (['.epub', '.mobi'].includes(ext)) {
        category = 'Book';
        type = 'ebook';
      } else if (['.zip', '.rar', '.7z'].includes(ext)) {
        category = 'Project';
        type = 'archive';
      }

      // Check if resource already exists
      const existingResources = this.db.getAllResources();
      const exists = existingResources.some(r => 
        r.source_path === filePath || r.title === fileName
      );

      if (exists) {
        console.log('Resource already exists:', fileName);
        return;
      }

      // Send notification to renderer process
      if (this.mainWindow && !this.mainWindow.isDestroyed()) {
        this.mainWindow.webContents.send('file-detected', {
          fileName,
          filePath,
          category,
          type,
          size: this.getFileSize(filePath)
        });
      }
    } catch (error) {
      console.error('Error handling new file:', error);
    }
  }

  async getAutoImportTypes() {
    const typesStr = await this.db.getSetting('auto_import_types');
    return typesStr ? JSON.parse(typesStr) : ['.pdf', '.mp4', '.mkv', '.avi', '.mov', '.epub'];
  }

  getFileSize(filePath) {
    try {
      const stats = fs.statSync(filePath);
      const bytes = stats.size;
      if (bytes < 1024) return bytes + ' B';
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
      if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
      return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
    } catch (error) {
      return 'Unknown';
    }
  }

  async setWatchedFolders(folders) {
    this.watchedFolders = folders;
    await this.db.setSetting('watched_folders', JSON.stringify(folders));
    
    // Restart watcher with new folders
    this.stopWatching();
    this.startWatching();
  }

  async setAutoImportTypes(types) {
    await this.db.setSetting('auto_import_types', JSON.stringify(types));
  }
}

module.exports = FileWatcher;
