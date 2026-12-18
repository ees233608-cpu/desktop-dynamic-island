const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('videoPlayerAPI', {
  onInit: (cb) => ipcRenderer.on('video-player:init', (_, data) => cb(data)),
  winAction: (action) => ipcRenderer.send('video-player:win-action', action),
  saveProgress: (payload) => ipcRenderer.send('video-player:save-progress', payload)
});
