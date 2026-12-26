const { contextBridge, ipcRenderer, webUtils } = require('electron');

/** Listen to a message from the main process. Returns a function that stops listening. */
const listen = (channel) => (callback) => {
  const handler = (event, data) => callback(data);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Resource operations
  getAllResources: () => ipcRenderer.invoke('db:getAllResources'),
  getResourceById: (id) => ipcRenderer.invoke('db:getResourceById', id),
  createResource: (resource) => ipcRenderer.invoke('db:createResource', resource),
  updateResource: (id, updates) => ipcRenderer.invoke('db:updateResource', id, updates),
  deleteResource: (id) => ipcRenderer.invoke('db:deleteResource', id),
  searchResources: (query, filters) => ipcRenderer.invoke('db:searchResources', query, filters),
  
  // Tag operations
  getAllTags: () => ipcRenderer.invoke('db:getAllTags'),
  
  // Statistics
  getStatistics: () => ipcRenderer.invoke('db:getStatistics'),
  
  // Recommendations
  getRecommendations: (resourceId, limit) => ipcRenderer.invoke('db:getRecommendations', resourceId, limit),
  getContinueLearning: (limit) => ipcRenderer.invoke('db:getContinueLearning', limit),
  
  // Collections
  getAllCollections: () => ipcRenderer.invoke('db:getAllCollections'),
  getCollectionById: (id) => ipcRenderer.invoke('db:getCollectionById', id),
  createCollection: (name, description, color) => ipcRenderer.invoke('db:createCollection', name, description, color),
  updateCollection: (id, updates) => ipcRenderer.invoke('db:updateCollection', id, updates),
  deleteCollection: (id) => ipcRenderer.invoke('db:deleteCollection', id),
  addResourceToCollection: (collectionId, resourceId) => ipcRenderer.invoke('db:addResourceToCollection', collectionId, resourceId),
  removeResourceFromCollection: (collectionId, resourceId) => ipcRenderer.invoke('db:removeResourceFromCollection', collectionId, resourceId),
  getCollectionsForResource: (resourceId) => ipcRenderer.invoke('db:getCollectionsForResource', resourceId),
  
  // Resource History
  getResourceHistory: (resourceId) => ipcRenderer.invoke('db:getResourceHistory', resourceId),
  
  // Goals
  createGoal: (type, target, period) => ipcRenderer.invoke('db:createGoal', type, target, period),
  getAllGoals: () => ipcRenderer.invoke('db:getAllGoals'),
  getGoalProgress: (goalId) => ipcRenderer.invoke('db:getGoalProgress', goalId),
  updateGoal: (id, updates) => ipcRenderer.invoke('db:updateGoal', id, updates),
  deleteGoal: (id) => ipcRenderer.invoke('db:deleteGoal', id),
  
  // Notifications
  showNotification: (title, body) => ipcRenderer.invoke('notification:show', title, body),
  
  // File Watcher
  startFileWatcher: () => ipcRenderer.invoke('fileWatcher:start'),
  stopFileWatcher: () => ipcRenderer.invoke('fileWatcher:stop'),
  setWatchedFolders: (folders) => ipcRenderer.invoke('fileWatcher:setFolders', folders),
  setAutoImportTypes: (types) => ipcRenderer.invoke('fileWatcher:setTypes', types),
  onFileDetected: listen('file-detected'),
  onLibraryChanged: listen('library-changed'),
  getPathForFile: (file) => webUtils.getPathForFile(file),
  
  // Notes
  getNotes: (filters) => ipcRenderer.invoke('notes:list', filters),
  getNote: (id) => ipcRenderer.invoke('notes:get', id),
  getNoteByUid: (uid) => ipcRenderer.invoke('notes:getByUid', uid),
  getBacklinks: (id) => ipcRenderer.invoke('notes:backlinks', id),
  createNote: (note) => ipcRenderer.invoke('notes:create', note),
  updateNote: (id, updates) => ipcRenderer.invoke('notes:update', id, updates),
  updateNoteSync: (id, updates) => ipcRenderer.sendSync('notes:updateSync', id, updates),
  deleteNote: (id) => ipcRenderer.invoke('notes:delete', id),
  saveNoteImage: (data, extension) => ipcRenderer.invoke('notes:saveImage', data, extension),
  importNotes: (resourceId) => ipcRenderer.invoke('notes:import', resourceId),
  importNotePaths: (paths, resourceId) => ipcRenderer.invoke('notes:importPaths', paths, resourceId),
  photosToPdf: (resourceId) => ipcRenderer.invoke('notes:photosToPdf', resourceId),
  exportNote: (id) => ipcRenderer.invoke('notes:export', id),
  exportAllNotes: (resourceId) => ipcRenderer.invoke('notes:exportAll', resourceId),
  
  // Highlights in PDFs and books
  getHighlights: (resourceId) => ipcRenderer.invoke('highlights:list', resourceId),
  searchHighlights: (query) => ipcRenderer.invoke('highlights:search', query),
  addHighlight: (highlight) => ipcRenderer.invoke('highlights:add', highlight),
  setHighlightColor: (uid, color) => ipcRenderer.invoke('highlights:setColor', uid, color),
  deleteHighlight: (uid) => ipcRenderer.invoke('highlights:delete', uid),

  // Text inside PDFs and photos
  getUnindexedNotes: () => ipcRenderer.invoke('notes:unindexed'),
  setNoteText: (id, text) => ipcRenderer.invoke('notes:setText', id, text),
  readImageNote: (id) => ipcRenderer.invoke('notes:readImage', id),
  recognizeText: (imageData) => ipcRenderer.invoke('ocr:recognize', imageData),
  
  // Resume, duplicates and activity
  setResume: (id, resume) => ipcRenderer.invoke('resource:setResume', id, resume),
  findBySource: (source) => ipcRenderer.invoke('resource:findBySource', source),
  getActivity: () => ipcRenderer.invoke('db:getActivity'),
  
  // Bulk imports
  readBookmarks: () => ipcRenderer.invoke('bookmarks:read'),
  importBookmarks: (bookmarks) => ipcRenderer.invoke('bookmarks:import', bookmarks),
  importPlaylist: (url) => ipcRenderer.invoke('playlist:import', url),
  
  // Backups
  getBackupStatus: () => ipcRenderer.invoke('backup:status'),
  backupNow: () => ipcRenderer.invoke('backup:now'),
  setBackupFrequency: (frequency) => ipcRenderer.invoke('backup:setFrequency', frequency),
  chooseBackupFolder: () => ipcRenderer.invoke('backup:chooseFolder'),
  openBackupFolder: () => ipcRenderer.invoke('backup:openFolder'),
  clearAllData: () => ipcRenderer.invoke('db:clearAll'),
  
  // Settings
  getSetting: (key) => ipcRenderer.invoke('db:getSetting', key),
  setSetting: (key, value) => ipcRenderer.invoke('db:setSetting', key, value),
  
  // Export/Import
  exportData: () => ipcRenderer.invoke('db:exportData'),
  importData: () => ipcRenderer.invoke('db:importData'),
  
  // File operations
  openSource: (source) => ipcRenderer.invoke('resource:openSource', source),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  selectFile: () => ipcRenderer.invoke('dialog:selectFile'),
  
  // Metadata operations
  fetchMetadata: (url) => ipcRenderer.invoke('metadata:fetch', url),
  
  // Thumbnail operations
  uploadThumbnail: (resourceId, sourcePath) => ipcRenderer.invoke('thumbnail:upload', resourceId, sourcePath),
  removeThumbnail: (resourceId) => ipcRenderer.invoke('thumbnail:remove', resourceId),
  verifyThumbnail: (thumbnailPath) => ipcRenderer.invoke('thumbnail:verify', thumbnailPath),
  getThumbnailAbsolutePath: (thumbnailPath) => ipcRenderer.invoke('thumbnail:getAbsolutePath', thumbnailPath),
  getThumbnailStorageInfo: () => ipcRenderer.invoke('thumbnail:getStorageInfo'),
  selectImage: () => ipcRenderer.invoke('dialog:selectImage'),
  
  // App operations
  getAppVersion: () => ipcRenderer.invoke('app:getVersion'),
});
