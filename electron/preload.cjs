const { contextBridge, ipcRenderer, webUtils } = require('electron');

function subscribe(channel, callback) {
  const handler = (_event, payload) => {
    callback(payload);
  };
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

contextBridge.exposeInMainWorld('csvApi', {
  openFile: () => ipcRenderer.invoke('dialog:open'),
  readFile: (filePath) => ipcRenderer.invoke('file:read', filePath),
  saveFileAs: (payload) => ipcRenderer.invoke('dialog:save', payload),
  writeFile: (payload) => ipcRenderer.invoke('file:write', payload),
  loadSettings: () => ipcRenderer.invoke('settings:load'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
  getStartupFile: () => ipcRenderer.invoke('app:startup-file'),
  getPathForFile: (file) => webUtils.getPathForFile(file),
  copyText: (payload) => ipcRenderer.invoke('clipboard:write', payload),
  setDirty: (dirty) => ipcRenderer.send('window:dirty', Boolean(dirty)),
  setTitle: (title) => ipcRenderer.send('window:title', title),
  closeConfirmed: () => ipcRenderer.send('window:close-confirmed'),
  onMenuAction: (callback) => subscribe('menu:action', callback),
  onSaveAndClose: (callback) => subscribe('app:save-and-close', callback),
  onOpenFile: (callback) => subscribe('app:open-file', callback),
});
