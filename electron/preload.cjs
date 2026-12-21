const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('encore', {
  isElectron: true,
  saveWrite: (slot, data, meta) => ipcRenderer.invoke('encore:save-write', { slot, data, meta }),
  saveRead: (slot) => ipcRenderer.invoke('encore:save-read', { slot }),
  saveMeta: () => ipcRenderer.invoke('encore:save-meta'),
  saveDelete: (slot) => ipcRenderer.invoke('encore:save-delete', { slot }),
  exportSave: (defaultName, data) => ipcRenderer.invoke('encore:export-save', { defaultName, data }),
  importSave: () => ipcRenderer.invoke('encore:import-save'),
  openSavesFolder: () => ipcRenderer.invoke('encore:open-saves-folder'),
  appInfo: () => ipcRenderer.invoke('encore:app-info'),
});
