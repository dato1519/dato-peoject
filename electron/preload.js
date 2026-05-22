const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('clipboardAPI', {
  getAll: (search) => ipcRenderer.invoke('db:getAll', search),
  togglePin: (id) => ipcRenderer.invoke('db:togglePin', id),
  deleteItem: (id) => ipcRenderer.invoke('db:delete', id),
  copyToClipboard: (id) => ipcRenderer.invoke('db:copyToClipboard', id),
  getSettings: () => ipcRenderer.invoke('db:getSettings'),
  saveSettings: (settings) => ipcRenderer.invoke('db:saveSettings', settings),
  onNewItem: (callback) => {
    ipcRenderer.on('clipboard:newItem', (_event, item) => callback(item));
  }
});
