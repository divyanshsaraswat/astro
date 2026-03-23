const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  processCommand: (command) => ipcRenderer.invoke('process-command', command),
  closeWindow: () => ipcRenderer.send('close-window'),
  onStatusUpdate: (callback) => ipcRenderer.on('status-update', (_event, value) => callback(value)),
});
