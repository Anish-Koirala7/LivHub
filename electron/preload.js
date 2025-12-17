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
  
  // Settings
  getSetting: (key) => ipcRenderer.invoke('db:getSetting', key),
  setSetting: (key, value) => ipcRenderer.invoke('db:setSetting', key, value),
  
  // Export/Import
  exportData: () => ipcRenderer.invoke('db:exportData'),
  importData: (data) => ipcRenderer.invoke('db:importData', data),
  
  // File operations
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  selectFile: () => ipcRenderer.invoke('dialog:selectFile'),
  
  // App operations
  getAppVersion: () => ipcRenderer.invoke('app:getVersion'),
});
