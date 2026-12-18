const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('islandAPI', {
  // Click-through & Lock mode control
  setIgnoreMouse: (ignore) => ipcRenderer.send('island:set-ignore-mouse', ignore),
  setLocked: (locked) => ipcRenderer.invoke('island:set-locked', locked),
  hideWindow: () => ipcRenderer.send('island:hide-window'),

  // Window movement & display positioning
  startDrag: (info) => ipcRenderer.send('island:drag-start', info),
  endDrag: (info) => ipcRenderer.send('island:drag-end', info),
  syncExpandDir: () => ipcRenderer.invoke('island:sync-expand-dir'),
  resetPosition: () => ipcRenderer.invoke('island:reset-position'),

  // Persistent state (tasks, settings, shelf)
  loadState: () => ipcRenderer.invoke('state:load'),
  saveState: (partial) => ipcRenderer.invoke('state:save', partial),
  setAutoStart: (enabled) => ipcRenderer.invoke('app:set-autostart', enabled),
  quitApp: () => ipcRenderer.send('app:quit'),

  // Windows Media, Audio & Display controls
  mediaCommand: (cmd) => ipcRenderer.send('bridge:command', cmd),
  setVolume: (val) => ipcRenderer.send('bridge:command', `volume:${Math.round(val)}`),
  setBrightness: (val) => ipcRenderer.send('bridge:command', `brightness:${Math.round(val)}`),
  setWarmth: (val) => ipcRenderer.send('bridge:command', `warmth:${Math.round(val)}`),

  // Clipboard, Shelf Storage & Data Migration helpers
  copyText: (text) => ipcRenderer.invoke('clipboard:write', text),
  copyImage: (dataUrl) => ipcRenderer.invoke('clipboard:write-image', dataUrl),
  readClipboard: () => ipcRenderer.invoke('clipboard:read'),
  clearClipboard: () => ipcRenderer.invoke('clipboard:clear'),
  openPath: (filePath) => ipcRenderer.invoke('shell:open-path', filePath),
  revealInFolder: (filePath) => ipcRenderer.invoke('shell:reveal', filePath),
  storeShelfFile: (sourcePath) => ipcRenderer.invoke('shelf:store-file', sourcePath),
  startFileDrag: (filePath) => ipcRenderer.send('shelf:start-drag', filePath),
  chooseShelfDir: () => ipcRenderer.invoke('shelf:choose-dir'),
  openShelfDir: () => ipcRenderer.invoke('shelf:open-dir'),
  chooseDataDir: () => ipcRenderer.invoke('data:choose-dir'),
  openDataDir: () => ipcRenderer.invoke('data:open-dir'),
  scanLegacyData: () => ipcRenderer.invoke('data:scan-legacy'),
  adoptLegacyData: (dir) => ipcRenderer.invoke('data:adopt-legacy', dir),
  useInstallDir: () => ipcRenderer.invoke('data:use-install-dir'),
  chooseVideoDir: () => ipcRenderer.invoke('video:choose-dir'),
  openVideoDir: () => ipcRenderer.invoke('video:open-dir'),
  exportData: () => ipcRenderer.invoke('data:export'),
  importData: () => ipcRenderer.invoke('data:import'),
  exportReport: (opts) => ipcRenderer.invoke('data:export-report', opts),

  // Weather, Screenshot & Quick Launcher
  refreshWeather: (city) => ipcRenderer.invoke('weather:refresh', city),
  saveScreenshotToShelf: () => ipcRenderer.invoke('screenshot:save-to-shelf'),
  pickLauncherFile: () => ipcRenderer.invoke('launcher:pick-file'),
  pickLauncherFolder: () => ipcRenderer.invoke('launcher:pick-folder'),
  getLauncherIcon: (target) => ipcRenderer.invoke('launcher:get-icon', target),
  getLauncherIcons: (targets) => ipcRenderer.invoke('launcher:get-icons', targets),
  launchTarget: (item) => ipcRenderer.invoke('launcher:open', item),

  // Live Markets (Gold / Funds / Stocks)
  fetchMarkets: (req) => ipcRenderer.invoke('market:fetch', req),
  fetchMarketMinute: (code) => ipcRenderer.invoke('market:minute', code),

  // Toolbox & System Utilities
  toggleKeepAwake: (enable) => ipcRenderer.invoke('tools:toggle-awake', enable),
  searchFiles: (query) => ipcRenderer.invoke('tools:search-files', query),
  getNetworkInfo: () => ipcRenderer.invoke('tools:get-network-info'),
  getHardwareInfo: (force) => ipcRenderer.invoke('tools:get-hardware-info', Boolean(force)),
  saveAudioMemo: (payload) => ipcRenderer.invoke('tools:save-audio-memo', payload),
  getDisplays: () => ipcRenderer.invoke('tools:get-displays'),
  setUiScale: (sc) => ipcRenderer.invoke('tools:set-ui-scale', sc),
  moveToDisplay: (id) => ipcRenderer.invoke('tools:move-to-display', id),
  systemAction: (action) => ipcRenderer.invoke('tools:system-action', action),
  getImagePreview: (filePath) => ipcRenderer.invoke('tools:get-image-preview', filePath),
  listSnapshots: () => ipcRenderer.invoke('data:list-snapshots'),
  restoreSnapshot: (name) => ipcRenderer.invoke('data:restore-snapshot', name),
  pickSoundFile: () => ipcRenderer.invoke('tools:pick-sound'),
  speakText: (text) => ipcRenderer.invoke('tools:speak-text', text),
  saveDataUrlToShelf: (payload) => ipcRenderer.invoke('tools:save-dataurl-to-shelf', payload),
  listWindows: () => ipcRenderer.invoke('tools:list-windows'),
  toggleWindowPin: (hwnd) => ipcRenderer.invoke('tools:toggle-window-pin', hwnd),
  snapWindow: (mode) => ipcRenderer.invoke('tools:snap-window', mode),
  pingLatency: () => ipcRenderer.invoke('tools:ping-latency'),
  getTopProcesses: () => ipcRenderer.invoke('tools:top-processes'),
  killProcess: (payload) => ipcRenderer.invoke('tools:kill-process', payload),
  getTopLargeFiles: () => ipcRenderer.invoke('tools:top-large-files'),
  powerPlan: (payload) => ipcRenderer.invoke('tools:power-plan', payload),
  toggleEntertainmentMute: (forceMute) => ipcRenderer.invoke('tools:toggle-entertainment-mute', forceMute),
  getGpuTelemetry: () => ipcRenderer.invoke('tools:get-gpu-telemetry'),
  saveWindowLayout: () => ipcRenderer.invoke('tools:save-window-layout'),
  restoreWindowLayout: (windows) => ipcRenderer.invoke('tools:restore-window-layout', windows),
  closeApps: (procNames) => ipcRenderer.invoke('tools:close-apps', procNames),
  batchRenameShelf: (prefix) => ipcRenderer.invoke('shelf:batch-rename', prefix),
  listAudioSessions: () => ipcRenderer.invoke('tools:list-audio-sessions'),
  setAppVolume: (payload) => ipcRenderer.invoke('tools:set-app-volume', payload),
  setWindowOpacity: (payload) => ipcRenderer.invoke('tools:set-window-opacity', payload),
  netReset: (mode) => ipcRenderer.invoke('tools:net-reset', mode),
  trimMemory: () => ipcRenderer.invoke('tools:trim-memory'),
  getNetExtra: () => ipcRenderer.invoke('tools:net-extra'),
  listStartupItems: () => ipcRenderer.invoke('tools:list-startup'),
  disableStartupItem: (name) => ipcRenderer.invoke('tools:disable-startup', name),
  studySyncLoad: (overridePath) => ipcRenderer.invoke('study:sync-load', overridePath),
  studySyncSave: (payload) => ipcRenderer.invoke('study:sync-save', payload),
  studyChooseFile: () => ipcRenderer.invoke('study:choose-file'),
  studyAiFetchModels: (cfg) => ipcRenderer.invoke('study:ai-fetch-models', cfg),
  studyAiTest: (cfg) => ipcRenderer.invoke('study:ai-test', cfg),
  studyAiTranslate: (payload) => ipcRenderer.invoke('study:ai-translate', payload),
  studyAiRefine: (payload) => ipcRenderer.invoke('study:ai-refine', payload),
  pickTaskImportFile: () => ipcRenderer.invoke('tasks:pick-import-file'),
  parseTaskImportPath: (filePath) => ipcRenderer.invoke('tasks:parse-import-path', filePath),
  saveTaskTemplate: () => ipcRenderer.invoke('tasks:save-template'),
  aiClassifyTasks: (payload) => ipcRenderer.invoke('tasks:ai-classify', payload),
  syncShortcuts: (map) => ipcRenderer.invoke('shortcuts:sync', map),
  onShortcutTrigger: (cb) => {
    const handler = (_, action) => cb(action);
    ipcRenderer.on('shortcut:trigger', handler);
    return () => ipcRenderer.removeListener('shortcut:trigger', handler);
  },
  studyTtsSpeak: (payload) => ipcRenderer.invoke('study:tts-speak', payload),
  studyTtsPrefetch: (payload) => ipcRenderer.invoke('study:tts-prefetch', payload),
  studyPickVideo: (aiCfg) => ipcRenderer.invoke('study:pick-video', aiCfg),
  studyOpenVideoPlayer: (video) => ipcRenderer.invoke('study:open-video-player', video),

  getFilePath: (file) => {
    try {
      if (webUtils && typeof webUtils.getPathForFile === 'function') {
        return webUtils.getPathForFile(file);
      }
      return file.path || '';
    } catch {
      return file.path || '';
    }
  },

  // Event listeners from main process
  onSystemUpdate: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('system:update', handler);
    return () => ipcRenderer.removeListener('system:update', handler);
  },
  onLyricsUpdate: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('lyrics:update', handler);
    return () => ipcRenderer.removeListener('lyrics:update', handler);
  },
  onWeatherUpdate: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('weather:update', handler);
    return () => ipcRenderer.removeListener('weather:update', handler);
  },
  onClipHistoryUpdate: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('clipboard:update', handler);
    return () => ipcRenderer.removeListener('clipboard:update', handler);
  },
  onScreenshotCaptured: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('screenshot:captured', handler);
    return () => ipcRenderer.removeListener('screenshot:captured', handler);
  },
  onTrayAction: (cb) => {
    const handler = (_, action) => cb(action);
    ipcRenderer.on('tray:action', handler);
    return () => ipcRenderer.removeListener('tray:action', handler);
  },
  onCursorPos: (cb) => {
    const handler = (_, pos) => cb(pos);
    ipcRenderer.on('island:cursor-pos', handler);
    return () => ipcRenderer.removeListener('island:cursor-pos', handler);
  },
  onDownloadUpdate: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('download:update', handler);
    return () => ipcRenderer.removeListener('download:update', handler);
  },
  onNotificationReceived: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('notification:received', handler);
    return () => ipcRenderer.removeListener('notification:received', handler);
  },

  // Per-app notification switch: scan installed apps
  scanNotifyApps: () => ipcRenderer.invoke('notify:scan-apps')
});
