const { contextBridge, ipcRenderer } = require('electron');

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
  onFileDetected: (callback) => ipcRenderer.on('file-detected', (event, data) => callback(data)),
  
  // Notes
  getNotes: (filters) => ipcRenderer.invoke('notes:list', filters),
  getNote: (id) => ipcRenderer.invoke('notes:get', id),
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
  
  // Settings
  getSetting: (key) => ipcRenderer.invoke('db:getSetting', key),
  setSetting: (key, value) => ipcRenderer.invoke('db:setSetting', key, value),
  
  // Export/Import
  exportData: () => ipcRenderer.invoke('db:exportData'),
  importData: (data) => ipcRenderer.invoke('db:importData', data),
  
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
