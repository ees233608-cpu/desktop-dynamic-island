const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('trayMenuAPI', {
  sendAction: (action, payload) => ipcRenderer.send('tray-menu:action', { action, payload }),
  onState: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('tray-menu:state', handler);
    return () => ipcRenderer.removeListener('tray-menu:state', handler);
  }
});
