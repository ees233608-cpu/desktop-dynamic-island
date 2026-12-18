const {
  app,
  BrowserWindow,
  ipcMain,
  screen,
  Tray,
  dialog,
  net,
  nativeImage,
  nativeTheme,
  clipboard,
  shell,
  powerSaveBlocker,
  globalShortcut
} = require('electron');

// Use Electron's Chromium network stack (automatically honors Windows system proxy & TLS)
function safeFetch(url, options = {}) {
  if (net && typeof net.fetch === 'function') {
    return net.fetch(url, options);
  }
  return fetch(url, options);
}
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const psRunner = require('./src/core/ps');
const { runPsScript, spawnPsScript, runPsEncoded } = psRunner;
const { isDirWritable, ensureDir, getLocalDateKey, getIsoWeekKey, normalizeStr, mergeById, cleanMarkdownText, parseCsvLine } = require('./src/core/util');

const APP_DIR = __dirname;

function resolveUserRoot() {
  if (!app.isPackaged) {
    return { dir: __dirname, source: 'dev', installDir: __dirname, installWritable: true };
  }
  const exeDir = path.dirname(process.execPath);
  if (isDirWritable(exeDir)) {
    return { dir: exeDir, source: 'install', installDir: exeDir, installWritable: true };
  }
  const docDir = path.join(app.getPath('documents'), '桌面灵动岛');
  try { fs.mkdirSync(docDir, { recursive: true }); } catch { }
  if (isDirWritable(docDir)) {
    return { dir: docDir, source: 'documents', installDir: exeDir, installWritable: false };
  }
  return { dir: app.getPath('userData'), source: 'appdata', installDir: exeDir, installWritable: false };
}
const USER_ROOT_INFO = resolveUserRoot();
const USER_ROOT = USER_ROOT_INFO.dir;
const CONFIG_FILE = path.join(USER_ROOT, 'config.json');
const BRIDGE_SCRIPT = path.join(APP_DIR, 'helpers', 'windows-bridge.ps1');

// ============================================================================
// 外部脚本解包（关键）
// 打包后所有源码都在 resources/app.asar 里。Electron 的 fs 能读 asar 内部路径
// （fs.existsSync 返回 true），但外部进程（powershell.exe / python.exe）只认真实磁盘
// 路径，app.asar\helpers\xxx 对它们来说根本不存在，子进程会立刻退出。
// 于是 windows-bridge.ps1 在安装版/绿色版里从未真正跑起来——
// 截图检测、全屏检测、音量/亮度/媒体等全部 bridge 能力都是静默失效的。
// 所以凡是交给外部程序执行的脚本，一律先解包到真实目录再调用。
// ============================================================================
function resolveExternalScript(absPath) {
  try {
    if (!absPath || !fs.existsSync(absPath)) return null;
    if (!app.isPackaged) return absPath;
    const normalized = absPath.replace(/\//g, '\\');
    if (normalized.toLowerCase().indexOf('app.asar\\') === -1) return absPath;

    const buf = fs.readFileSync(absPath);
    const outDir = path.join(USER_ROOT, 'runtime', 'helpers');
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, path.basename(absPath));
    let same = false;
    try {
      const cur = fs.readFileSync(outPath);
      same = cur.length === buf.length && cur.equals(buf);
    } catch { /* 首次运行或被清理，下面的写入会重建 */ }
    if (!same) fs.writeFileSync(outPath, buf);
    return outPath;
  } catch (e) {
    console.error('[runtime] 解包外部脚本失败:', absPath, e && e.message ? e.message : e);
    return null;
  }
}

// 初始化 PowerShell 运行器：注入 APP_DIR 与解包函数。
// 脚本统一走 `-File`，JS 侧不再拼接脚本文本（彻底杜绝模板字符串吃反斜杠）。
psRunner.init({ appDir: APP_DIR, resolveExternalScript });

// 供渲染端展示的路径来源信息（设置页据此提示"安装目录不可写，已自动改用 XX"）
function getPathMeta() {
  return {
    source: USER_ROOT_INFO.source,
    installDir: USER_ROOT_INFO.installDir,
    installWritable: USER_ROOT_INFO.installWritable,
    autoAdopted: (typeof autoAdoptedInfo !== 'undefined' && autoAdoptedInfo)
      ? { dir: autoAdoptedInfo.dir, mtimeMs: autoAdoptedInfo.mtimeMs }
      : null
  };
}

function getLoginItemBase() {
  return app.isPackaged
    ? { path: process.execPath, args: [] }
    : { path: process.execPath, args: [APP_DIR] };
}

// Prevent transient network or system errors from ever showing an uncaught crash popup
process.on('uncaughtException', (err) => {
  console.error('[DynamicIsland uncaughtException]', err && err.message ? err.message : err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[DynamicIsland unhandledRejection]', reason && reason.message ? reason.message : reason);
});

const WIN_WIDTH = 700;
const WIN_HEIGHT = 640;
const TRAY_MENU_WIDTH = 236;
const TRAY_MENU_HEIGHT = 418;

// 默认路径一律是「软件目录下自动新建的文件夹」，与中转站 shelf 的做法一致：
//   数据 → <软件目录>\data      视频库 → <软件目录>\videos      中转站 → <软件目录>\shelf
// 不再引用任何外部目录（如 E:\个人平台\...），也不再自动沿用别处的旧数据目录。
function getDefaultDataDir() {
  return path.join(USER_ROOT, 'data');
}

function getDefaultVideoDir() {
  return path.join(USER_ROOT, 'videos');
}

function readPathConfig() {
  const defaults = {
    dataDir: getDefaultDataDir(),
    shelfDir: path.join(USER_ROOT, 'shelf'),
    videoDir: getDefaultVideoDir()
  };
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
      const dataDir = parsed.dataDir && typeof parsed.dataDir === 'string' ? parsed.dataDir : defaults.dataDir;
      return {
        dataDir,
        shelfDir: parsed.shelfDir && typeof parsed.shelfDir === 'string' ? parsed.shelfDir : defaults.shelfDir,
        videoDir: parsed.videoDir && typeof parsed.videoDir === 'string' ? parsed.videoDir : getDefaultVideoDir()
      };
    }
  } catch (err) {
    console.error('Failed to read config.json:', err);
  }
  return defaults;
}

function writePathConfig(cfg) {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to write config.json:', err);
  }
}

let pathConfig = readPathConfig();

// 启动即自动建好三个目录（数据 / 中转站 / 视频库），与「中转站保存路径」一致：
// 用户在设置里看到的路径永远真实存在，不需要手动创建。
try {
  ensureDir(pathConfig.dataDir || getDefaultDataDir());
  ensureDir(pathConfig.shelfDir || path.join(USER_ROOT, 'shelf'));
  ensureDir(pathConfig.videoDir || getDefaultVideoDir());
} catch (err) {
  console.error('Failed to prepare default dirs:', err);
}

function getDataFilePath() {
  return path.join(pathConfig.dataDir || getDefaultDataDir(), 'data.json');
}

// ---------------------------------------------------------------------------
// 历史数据找回：重装 / 换安装位置后，当前数据目录可能是空的，
// 而旧数据还留在别处（exe 同级目录、AppData、文档目录、旧 config.json 记录）。
// 这里扫描常见候选位置，交给界面提示"发现历史数据，一键迁回"，避免数据"凭空消失"。
// ---------------------------------------------------------------------------
function getLegacyCandidateDirs() {
  const set = new Set();
  const add = (d) => { if (d && typeof d === 'string') set.add(path.resolve(d)); };
  add(USER_ROOT_INFO.installDir);
  add(app.getPath('userData'));
  try { add(path.join(app.getPath('documents'), '桌面灵动岛')); } catch { }
  try { add(path.join(app.getPath('appData'), 'desktop-dynamic-island')); } catch { }
  // 旧版 config.json 里记录过的目录
  try {
    const legacyCfg = path.join(USER_ROOT_INFO.installDir, 'config.json');
    if (fs.existsSync(legacyCfg)) {
      const parsed = JSON.parse(fs.readFileSync(legacyCfg, 'utf-8'));
      add(parsed && parsed.dataDir);
    }
  } catch { }
  return [...set];
}

function describeDataFile(file) {
  try {
    const stat = fs.statSync(file);
    const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
    return {
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks.length : 0,
      shelf: Array.isArray(parsed.shelf) ? parsed.shelf.length : 0,
      notes: Array.isArray(parsed.notes) ? parsed.notes.length : 0,
      settings: parsed.settings && typeof parsed.settings === 'object' ? Object.keys(parsed.settings).length : 0,
      videos: parsed.study && Array.isArray(parsed.study.videos) ? parsed.study.videos.length : 0
    };
  } catch {
    return null;
  }
}

function scanLegacyData() {
  const currentFile = getDataFilePath();
  const currentDir = path.resolve(pathConfig.dataDir || getDefaultDataDir());
  const out = [];
  for (const dir of getLegacyCandidateDirs()) {
    if (dir.toLowerCase() === currentDir.toLowerCase()) continue;
    const file = path.join(dir, 'data.json');
    if (!fs.existsSync(file)) continue;
    const info = describeDataFile(file);
    if (!info) continue;
    out.push({ dir, file, ...info });
  }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return out;
}

// 把指定目录设为数据目录并加载其中数据（用于"迁回历史数据"）
function adoptDataDir(nextDir) {
  const resolved = path.resolve(nextDir);
  pathConfig.dataDir = resolved;
  ensureDir(resolved);
  writePathConfig(pathConfig);
  store = readStore();
  updateTrayIcon(store.settings.theme || 'dark');
  return store;
}

let mainWindow = null;
let trayMenuWindow = null;
let tray = null;
let bridgeProc = null;
let lastStoreWriteError = null;
let statsInterval = null;
let dragInterval = null;
let clipboardInterval = null;
let weatherInterval = null;
let topmostInterval = null;
let topmostGuardTick = 0;
let downloadInterval = null;
let notificationInterval = null;
let awakeBlockerId = null;
let prevCpuInfo = null;
const lyricsCache = new Map();
let lastFetchedTrackKey = '';
let userHiddenManually = false;
let hiddenByFullscreen = false;
let hiddenByScreenshot = false;
// 截图置顶挂起：检测到截图工具画框/标注时取消置顶（让截图选区/标注层盖在灵动岛之上），
// 截图结束后自动恢复置顶。窗口不隐藏，所以没有显隐动画，不会闪烁。
let screenshotTopmostSuspended = false;
let screenshotTopmostRestoreTimer = null;
const SCREENSHOT_TOPMOST_RESTORE_DELAY = 220;
let isNativeDialogOpen = false;
let latestWeather = null;
let lastClipText = '';
let lastClipImageHash = '';
let pendingScreenshotPng = null;

// 全新安装必须是「空数据」：任务 / 便签 / 倒数日 / 启动坞 / 学习库一律不带示例内容。
// settings 保留用户固化的默认基线，位置基线见下面的 expandDir / posX / posY。
const DEFAULT_DATA = {
  tasks: [
    {
      id: 'task-2',
      title: '整理本周项目进度文档',
      category: '工作',
      statusText: '进行中',
      note: '下午 18:00 前提交',
      done: false,
      createdAt: Date.now() - 3600000
    },
    {
      id: 'task-3',
      title: '预约牙科复查 & 取快递',
      category: '个人',
      statusText: '待进行',
      note: '下班顺路处理',
      done: false,
      createdAt: Date.now() - 7200000
    }
  ],
    settings: {
    expandMode: 'hover',
    theme: 'dark',
    autoThemeEnabled: false,
    autoThemeDayTime: '08:00',
    autoThemeNightTime: '19:00',
    autoThemeNightStyle: 'dark',
    topMargin: 12,
    pillWidth: 500,
    pillCompact: false,
    opacity: 96,
    scrollSpeed: 'normal',
    hideOnFullscreen: true,
    // 截图时自动隐身功能已移除（2026-12-18 按用户要求下线），保留字段仅兼容旧数据
    hideOnScreenshot: false,
    healthReminderMinutes: 45,
    hydrateRemindMin: 45,
    clipHistoryEnabled: true,
    screenshotCapture: true,
    screenshotMode: 'auto',
    weatherCity: '深圳宝安',
    weatherAlerts: true,
    heatAlertTemp: 34,
    weatherVoiceAlert: true,
    quietHoursEnabled: true,
    quietStart: '23:00',
    quietEnd: '07:00',
    offWorkEnabled: true,
    offWorkTime: '18:00',
    autoHolidays: true,
    warmth: 0,
    autoWarmth: false,
    pillMode: 'cycle',
    pillRightMode: 'fixed',
    pillRightFixed: 'time-weather',
    idleMotto: '',
    accentColor: 'blue',
    uiScale: 1.3,
    hourlyGlow: true,
    sceneAuto: false,
    shelfAutoCleanDays: 30,
    pillGlow: 'aurora',
    pillGlowColor: '#34d399',
    pillGlowWidth: 2,
    pulseColors: {
      message: '#34d399',
      remind: '#fb923c',
      gold: '#facc15',
      success: '#38bdf8',
      alert: '#f87171'
    },
    soundProfiles: {
      message: 'chime',
      weather: 'weather',
      device: 'device',
      remind: 'wechat',
      alert: 'radar'
    },
    alertSoundVolume: 100,
    uiSfxEnabled: true,
    uiSfxProfiles: {
      click: 'tap',
      toggle: 'pop',
      slide: 'tick',
      page: 'whoosh'
    },
    uiSfxVolume: 70,
    showCowMascot: true,
    cowScale: 120,
    cowOffsetX: 0,
    cowOffsetY: 12,
    cowDefaultPose: 'coffee',
    shortcuts: {},
    pillRightClick: 'privacy',
    privacyBlur: false,
    attendRemind: false,
    attendInTime: '08:55',
    attendOutTime: '18:00',
    briefingEnabled: false,
    briefingTime: '08:00',
    pageOrder: ['tasks', 'media', 'live', 'launcher', 'market', 'toolbox'],
    hiddenPages: ['study'],
    pinned: false,
    locked: false,
    hudToasts: true,
    pillPreferMedia: false,
    customSound: '',
    notifyMaster: true,
    notifySystem: true,
    notifyTray: false,
    notifyDisabled: {},
    autoStart: false,
    // 新装默认「底部居中（任务栏上方）」：展开方向向上，坐标为 null 时由 getInitialPosition 计算
    expandDir: 'up',
    posX: null,
    posY: null
  },
  shelf: [],
  clipHistory: [],
  quickApps: [],
  notes: [],
  countdowns: [],
  checkins: {}, // { 'YYYY-MM-DD': { checkedInAt: '17:50', records: [...] } }
  lastResetDate: ''
};

function applyDailyRepeatReset(data) {
  const today = getLocalDateKey();
  const curWeek = getIsoWeekKey();
  const curMonth = today.slice(0, 7);
  let changed = false;
  if (Array.isArray(data.tasks)) {
    for (const task of data.tasks) {
      const cycle = task.repeatCycle || (task.dailyRepeat ? 'daily' : 'none');
      if (cycle === 'none' || !task.done) continue;
      const lastDate = task.lastCompletedDate || data.lastResetDate || '';
      if (!lastDate) continue;
      let shouldReset = false;
      if (cycle === 'daily') {
        shouldReset = lastDate !== today;
      } else if (cycle === 'weekly') {
        const parts = lastDate.split('-').map(Number);
        const lastWeek = parts.length === 3 ? getIsoWeekKey(new Date(parts[0], parts[1] - 1, parts[2])) : '';
        shouldReset = lastWeek !== curWeek;
      } else if (cycle === 'monthly') {
        shouldReset = lastDate.slice(0, 7) !== curMonth;
      }
      if (shouldReset) {
        task.done = false;
        if (task.statusText === '已完成') task.statusText = '待进行';
        changed = true;
      }
    }
  }
  if (data.lastResetDate !== today) {
    data.lastResetDate = today;
    changed = true;
  }
  return changed;
}

// 中转站条目历史上存在两种结构：
//   新版 { id, type:'file', label, value, addedAt }
//   旧版语音备忘 { name, path, addedAt }（没有 id/type/label/value）
// 旧条目在渲染、导出打包、批量重命名、自动清理里都会失效，这里统一补齐成新版结构。
function normalizeShelfItems(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  list.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const diskPath = item.value || item.path || '';
    const isFile = item.type === 'file' || (item.type === undefined && !!diskPath);
    if (!isFile) { out.push(item); return; }
    const label = item.label || item.name || (diskPath ? path.basename(String(diskPath)) : '未命名文件');
    let addedAt = Number(item.addedAt) || 0;
    if (!addedAt && diskPath) {
      try { addedAt = fs.statSync(String(diskPath)).mtimeMs; } catch { addedAt = 0; }
    }
    if (!addedAt) addedAt = Date.now();
    out.push({
      ...item,
      id: item.id || `shelf-legacy-${idx}-${addedAt}`,
      type: 'file',
      label,
      value: diskPath,
      addedAt
    });
  });
  return out;
}

function readStore() {
  const dataFile = getDataFilePath();
  try {
    if (fs.existsSync(dataFile)) {
      const parsed = JSON.parse(fs.readFileSync(dataFile, 'utf-8'));
      const data = {
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : DEFAULT_DATA.tasks,
        settings: { ...DEFAULT_DATA.settings, ...(parsed.settings || {}) },
        shelf: normalizeShelfItems(parsed.shelf),
        clipHistory: Array.isArray(parsed.clipHistory) ? parsed.clipHistory : [],
        quickApps: Array.isArray(parsed.quickApps) ? parsed.quickApps : DEFAULT_DATA.quickApps,
        notes: Array.isArray(parsed.notes) ? parsed.notes : DEFAULT_DATA.notes,
        countdowns: Array.isArray(parsed.countdowns) ? parsed.countdowns : DEFAULT_DATA.countdowns,
        checkins: parsed.checkins && typeof parsed.checkins === 'object' ? parsed.checkins : {},
        markets: parsed.markets && typeof parsed.markets === 'object' ? parsed.markets : null,
        pinnedClips: Array.isArray(parsed.pinnedClips) ? parsed.pinnedClips : [],
        habits: parsed.habits && typeof parsed.habits === 'object' ? parsed.habits : {},
        snippets: Array.isArray(parsed.snippets) ? parsed.snippets : [],
        // study 必须原样保留：readStore 的返回值会整体覆盖 store，
        // 丢失后任何一次 writeStore 都会把学习库（单词/视频/AI 配置）从 data.json 抹掉。
        study: parsed.study && typeof parsed.study === 'object' ? parsed.study : undefined,
        lastResetDate: typeof parsed.lastResetDate === 'string' ? parsed.lastResetDate : ''
      };
      if (data.study === undefined) delete data.study;
      if (applyDailyRepeatReset(data)) {
        writeStore(data);
      }
      return data;
    }
  } catch (err) {
    console.error('Failed to read store:', err);
  }
  const initial = JSON.parse(JSON.stringify(DEFAULT_DATA));
  initial.lastResetDate = getLocalDateKey();
  writeStore(initial);
  return initial;
}

function createDailySnapshotIfNeeded(data) {
  try {
    const dataDir = pathConfig.dataDir || getDefaultDataDir();
    const snapDir = path.join(dataDir, 'snapshots');
    ensureDir(snapDir);
    const today = getLocalDateKey();
    const snapFile = path.join(snapDir, `snapshot_${today}.json`);
    let shouldWrite = !fs.existsSync(snapFile);
    if (!shouldWrite && data && data.study) {
      try {
        const cur = JSON.parse(fs.readFileSync(snapFile, 'utf-8'));
        const curStudy = cur && cur.study;
        const nextStudy = data.study;
        if (!curStudy || (nextStudy.words && nextStudy.words.length !== (curStudy.words || []).length)
          || (nextStudy.insights && nextStudy.insights.length !== (curStudy.insights || []).length)
          || (nextStudy.videos && nextStudy.videos.length !== (curStudy.videos || []).length)) {
          shouldWrite = true;
        }
      } catch {
        shouldWrite = true;
      }
    }
    if (shouldWrite) {
      fs.writeFileSync(snapFile, JSON.stringify(data, null, 2), 'utf-8');
      const all = fs.readdirSync(snapDir)
        .filter((n) => n.startsWith('snapshot_') && n.endsWith('.json'))
        .sort()
        .reverse();
      all.slice(7).forEach((old) => {
        try { fs.unlinkSync(path.join(snapDir, old)); } catch { }
      });
    }
  } catch { }
}

function writeStore(data) {
  try {
    ensureDir(pathConfig.dataDir || getDefaultDataDir());
    const target = getDataFilePath();
    const tmp = `${target}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmp, target);
    createDailySnapshotIfNeeded(data);
    lastStoreWriteError = null;
  } catch (err) {
    console.error('Failed to write store:', err);
    // 记录失败原因，供 state:save 回传给渲染端提示用户，避免数据静默丢失
    lastStoreWriteError = {
      at: Date.now(),
      message: String(err && err.message ? err.message : err).slice(0, 200)
    };
  }
}

// 不再自动沿用别处的旧数据目录：数据固定保存在软件目录下的 data 文件夹，
// 旧数据由用户自行清理（设置页也不再显示黄色提示与「历史数据找回」卡片）。
let autoAdoptedInfo = null;

let store = readStore();

// Load real themed PNG/ICO file for Windows system tray (matches oled / dark / light)
function createTrayIcon(theme = store.settings.theme || 'dark') {
  const valid = ['oled', 'dark', 'light'].includes(theme) ? theme : 'dark';
  const themedPng = path.join(APP_DIR, 'assets', `tray-${valid}.png`);
  const fallbackPng = path.join(APP_DIR, 'assets', 'tray.png');
  const icoPath = path.join(APP_DIR, 'assets', 'island.ico');
  const iconPath = fs.existsSync(themedPng)
    ? themedPng
    : (fs.existsSync(fallbackPng) ? fallbackPng : icoPath);
  const img = nativeImage.createFromPath(iconPath);
  return img;
}

function syncTrayMenuState() {
  if (!trayMenuWindow || trayMenuWindow.isDestroyed()) return;
  trayMenuWindow.webContents.send('tray-menu:state', {
    theme: store.settings.theme || 'dark',
    locked: Boolean(store.settings.locked),
    visible: Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible())
  });
}

function updateTrayIcon(theme) {
  nativeTheme.themeSource = theme === 'light' ? 'light' : 'dark';
  if (tray && !tray.isDestroyed()) {
    tray.setImage(createTrayIcon(theme));
  }
  syncTrayMenuState();
}

function createTrayMenuWindow() {
  trayMenuWindow = new BrowserWindow({
    width: TRAY_MENU_WIDTH,
    height: TRAY_MENU_HEIGHT,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    show: false,
    webPreferences: {
      preload: path.join(APP_DIR, 'preload-tray.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  trayMenuWindow.setAlwaysOnTop(true, 'pop-up-menu');
  trayMenuWindow.loadFile(path.join(APP_DIR, 'renderer', 'tray-menu.html'));
  trayMenuWindow.on('blur', () => {
    if (trayMenuWindow && !trayMenuWindow.isDestroyed()) {
      trayMenuWindow.hide();
    }
  });
}

function showTrayMenuAtCursor() {
  if (!trayMenuWindow || trayMenuWindow.isDestroyed()) {
    createTrayMenuWindow();
  }
  const pt = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(pt);
  const wa = display.workArea;

  let x = Math.round(pt.x - TRAY_MENU_WIDTH / 2);
  let y = Math.round(pt.y - TRAY_MENU_HEIGHT + 4);

  // Keep cleanly inside workArea bounds
  x = Math.max(wa.x + 4, Math.min(wa.x + wa.width - TRAY_MENU_WIDTH - 4, x));
  if (y < wa.y + 4) {
    y = Math.min(wa.y + wa.height - TRAY_MENU_HEIGHT - 4, pt.y + 6);
  }

  trayMenuWindow.setPosition(x, y, false);
  syncTrayMenuState();
  trayMenuWindow.show();
  trayMenuWindow.focus();
}

function applyLockState(locked, notifyRenderer = true) {
  const flag = Boolean(locked);
  store.settings.locked = flag;
  if (flag) {
    store.settings.pinned = false;
  }
  writeStore(store);

  if (mainWindow && !mainWindow.isDestroyed()) {
    if (flag) {
      // Complete OS-level mouse pass-through: hover, click, drag all go straight to apps beneath
      mainWindow.setIgnoreMouseEvents(true);
      mainWindow.setFocusable(false);
    } else {
      mainWindow.setFocusable(true);
      mainWindow.setIgnoreMouseEvents(true, { forward: true });
    }
    // 截图隐身期间不允许因锁定状态变化而恢复鼠标捕获
    if (ghostActive) {
      mainWindow.setIgnoreMouseEvents(true, { forward: true });
    }
    if (notifyRenderer) {
      mainWindow.webContents.send('tray:action', 'settings-updated');
    }
  }
  syncTrayMenuState();
}

function getAllDisplaysUnionBounds() {
  const displays = screen.getAllDisplays();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const d of displays) {
    minX = Math.min(minX, d.bounds.x);
    minY = Math.min(minY, d.bounds.y);
    maxX = Math.max(maxX, d.bounds.x + d.bounds.width);
    maxY = Math.max(maxY, d.bounds.y + d.bounds.height);
  }
  return { minX, minY, maxX, maxY };
}

const PILL_HEIGHT_NORMAL = 54;
const PILL_HEIGHT_COMPACT = 42;
const STAGE_TOP_PAD = 12;
const STAGE_BOTTOM_PAD = 18;

function getCurrentPillHeight() {
  return store.settings.pillCompact ? PILL_HEIGHT_COMPACT : PILL_HEIGHT_NORMAL;
}

function getVisualOffsetInWindow(dir = store.settings.expandDir || 'down', elemHeight = getCurrentPillHeight()) {
  if (dir === 'up') {
    return WIN_HEIGHT - STAGE_BOTTOM_PAD - elemHeight;
  }
  return STAGE_TOP_PAD;
}

// Gentle magnetic edge & center snap when dragging near screen borders or top/bottom center
function applyMagneticSnap(x, y, dir, elemHeight) {
  const visOffsetY = getVisualOffsetInWindow(dir, elemHeight);
  const centerX = Math.round(x + WIN_WIDTH / 2);
  const centerY = Math.round(y + visOffsetY + elemHeight / 2);
  const display = screen.getDisplayNearestPoint({ x: centerX, y: centerY });
  const b = display.bounds;
  const wa = display.workArea;
  const SNAP = 18;

  let sx = x;
  let sy = y;

  // Horizontal center snap
  const idealCenterX = Math.round(b.x + (b.width - WIN_WIDTH) / 2);
  if (Math.abs(sx - idealCenterX) <= SNAP) {
    sx = idealCenterX;
  }

  // Left & Right edge snap (based on expanded card / pill comfortable margin)
  const pillW = Number(store.settings.pillWidth) || 210;
  const pillLeftInWin = Math.round((WIN_WIDTH - pillW) / 2);
  const leftSnapX = b.x + 12 - pillLeftInWin;
  const rightSnapX = b.x + b.width - 12 - (pillLeftInWin + pillW);
  if (Math.abs(sx - leftSnapX) <= SNAP) sx = leftSnapX;
  else if (Math.abs(sx - rightSnapX) <= SNAP) sx = rightSnapX;

  // Top edge snap
  const topSnapY = b.y + 8 - visOffsetY;
  // Above taskbar bottom snap & screen bottom edge snap
  const aboveTaskbarY = wa.y + wa.height - elemHeight - 8 - visOffsetY;
  const screenBottomY = b.y + b.height - elemHeight - 6 - visOffsetY;

  if (Math.abs(sy - topSnapY) <= SNAP) sy = topSnapY;
  else if (Math.abs(sy - aboveTaskbarY) <= SNAP) sy = aboveTaskbarY;
  else if (Math.abs(sy - screenBottomY) <= SNAP) sy = screenBottomY;

  return { x: Math.round(sx), y: Math.round(sy) };
}

function clampPositionForDrag(x, y, dir = store.settings.expandDir || 'down', elemHeight = getCurrentPillHeight()) {
  const u = getAllDisplaysUnionBounds();
  const visOffsetY = getVisualOffsetInWindow(dir, elemHeight);
  const minX = u.minX - Math.round(WIN_WIDTH * 0.35);
  const maxX = u.maxX - Math.round(WIN_WIDTH * 0.65);
  const minY = u.minY - visOffsetY;
  const maxY = u.maxY - visOffsetY - elemHeight - 4;
  const clampedX = Math.max(minX, Math.min(maxX, Math.round(x)));
  const clampedY = Math.max(minY, Math.min(maxY, Math.round(y)));
  return applyMagneticSnap(clampedX, clampedY, dir, elemHeight);
}

// Reconcile expand direction ('up' vs 'down') for the collapsed pill based on screen position.
// Only shifts winY when the direction actually flips or the card would clip off-screen.
function reconcilePositionAndDirection(winX, winY, currentDir) {
  const pillH = getCurrentPillHeight();
  const curOffsetY = getVisualOffsetInWindow(currentDir, pillH);
  const pillTopY = winY + curOffsetY;
  const pillCenterX = Math.round(winX + WIN_WIDTH / 2);
  const pillCenterY = Math.round(pillTopY + pillH / 2);

  const display = screen.getDisplayNearestPoint({ x: pillCenterX, y: pillCenterY });
  const b = display.bounds;
  const nextDir = pillCenterY > b.y + b.height * 0.5 ? 'up' : 'down';
  const nextOffsetY = getVisualOffsetInWindow(nextDir, pillH);

  let nextWinY = nextDir === currentDir ? winY : (pillTopY - nextOffsetY);
  if (nextDir === 'up') {
    const minWinY = b.y;
    const maxWinY = b.y + b.height - WIN_HEIGHT + STAGE_BOTTOM_PAD + 4;
    nextWinY = Math.max(minWinY, Math.min(maxWinY, Math.round(nextWinY)));
  } else {
    const minWinY = b.y;
    const maxWinY = b.y + b.height - WIN_HEIGHT;
    nextWinY = Math.max(minWinY, Math.min(maxWinY, Math.round(nextWinY)));
  }

  const sidePad = Math.round((WIN_WIDTH - 418) / 2);
  const minWinX = b.x - sidePad + 6;
  const maxWinX = b.x + b.width - WIN_WIDTH + sidePad - 6;
  const nextWinX = Math.max(minWinX, Math.min(maxWinX, Math.round(winX)));

  return { x: nextWinX, y: nextWinY, expandDir: nextDir, changed: nextDir !== currentDir || nextWinX !== winX || nextWinY !== winY };
}

function getInitialPosition() {
  if (typeof store.settings.posX === 'number' && typeof store.settings.posY === 'number') {
    const curDir = store.settings.expandDir === 'up' ? 'up' : 'down';
    const reconciled = reconcilePositionAndDirection(store.settings.posX, store.settings.posY, curDir);
    if (
      reconciled.x !== store.settings.posX ||
      reconciled.y !== store.settings.posY ||
      reconciled.expandDir !== store.settings.expandDir
    ) {
      store.settings.posX = reconciled.x;
      store.settings.posY = reconciled.y;
      store.settings.expandDir = reconciled.expandDir;
      writeStore(store);
    }
    return { x: reconciled.x, y: reconciled.y };
  }
  // 新装 / 清除坐标后的默认位置：底部居中（任务栏上方），展开方向向上。
  // 与主界面托盘菜单里的「重置底部居中（任务栏上方）」完全一致。
  const display = screen.getPrimaryDisplay();
  const wa = display.workArea;
  const x = Math.round(wa.x + (wa.width - WIN_WIDTH) / 2);
  const y = Math.round(wa.y + wa.height - WIN_HEIGHT + STAGE_BOTTOM_PAD - 8);
  store.settings.expandDir = 'up';
  return { x, y };
}

// ---- 悬停转发保活 --------------------------------------------------------
// Win11 上透明窗口经 moveTop / setAlwaysOnTop 重建分层后，setIgnoreMouseEvents(true,
// {forward:true}) 的 mousemove 转发会静默失效：渲染端 forwarded mousemove 与
// mouseenter/mouseleave 整段停摆，胶囊悬停展开“时好时坏”，且因穿透态点击也直接
// 穿到桌面，表现为整颗胶囊无响应。对策两条：
//   1) 每次置顶维护/拖拽结束后按“渲染端最后请求的模式”重新下发一次穿透参数，
//      重新武装转发（reassertMouseMode）；
//   2) 主进程按 ~8fps 主动推送窗口相对光标坐标（startCursorPoller），渲染端据此
//      兜底命中检测，完全不依赖转发链路（坐标是 DIP，渲染端按 innerWidth/winW
//      换算成 CSS 像素后再比对，页面有 setZoomFactor(uiScale) 缩放）。
let mouseIgnoreRequested = true;

function reassertMouseMode() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    if (store.settings.locked) {
      mainWindow.setIgnoreMouseEvents(true);
    } else if (ghostActive) {
      mainWindow.setIgnoreMouseEvents(true, { forward: true });
    } else if (mouseIgnoreRequested) {
      // 仅在穿透态需要重新武装转发；捕获态（悬停中）无需动，避免每 2s 折腾输入链路
      mainWindow.setIgnoreMouseEvents(true, { forward: true });
    }
  } catch { }
}

let cursorPollInterval = null;
function startCursorPoller() {
  if (cursorPollInterval) return;
  cursorPollInterval = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible()) return;
    if (store.settings.locked || ghostActive) return;
    try {
      const cursor = screen.getCursorScreenPoint();
      const [winX, winY] = mainWindow.getPosition();
      const [winW, winH] = mainWindow.getSize();
      mainWindow.webContents.send('island:cursor-pos', {
        x: cursor.x - winX,
        y: cursor.y - winY,
        winW,
        winH
      });
    } catch { }
  }, 120);
}

// Keep Dynamic Island strictly above the Windows 11 taskbar (Shell_TrayWnd) without stealing focus
function ensureAboveTaskbar(forceMoveTop = false) {
  if (isNativeDialogOpen) return;
  if (hiddenByScreenshot) return;
  // 截图进行中：已主动取消置顶，不允许定时器 / 失焦回调把它抢回最上层
  if (screenshotTopmostSuspended) return;
  if (!mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible()) return;
  if (trayMenuWindow && !trayMenuWindow.isDestroyed() && trayMenuWindow.isVisible()) return;
  try {
    // 避免每次都重复申请置顶：Win11 上频繁 setAlwaysOnTop + moveTop 会让透明窗口反复重建分层，
    // 表现为悬停迟钝/无响应。仅在确实不是最顶层时才重新申请，moveTop 降到每 3 次一次。
    if (!mainWindow.isAlwaysOnTop()) {
      mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
      topmostGuardTick = 0;
    }
    topmostGuardTick += 1;
    if (forceMoveTop || topmostGuardTick >= 3) {
      topmostGuardTick = 0;
      mainWindow.moveTop();
    }
    // 置顶/重建分层后重新武装 mousemove 转发，避免悬停检测静默失效
    reassertMouseMode();
  } catch { }
}

function createWindow() {
  const { x, y } = getInitialPosition();
  const icoPath = path.join(APP_DIR, 'assets', 'island.ico');

  mainWindow = new BrowserWindow({
    width: WIN_WIDTH,
    height: WIN_HEIGHT,
    x,
    y,
    icon: fs.existsSync(icoPath) ? icoPath : undefined,
    transparent: true,
    frame: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    show: false,
    webPreferences: {
      preload: path.join(APP_DIR, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  // Highest floating layer so it stays above taskbar / apps like macOS/iOS Dynamic Island
  mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  // Re-assert topmost immediately whenever user clicks the taskbar or another window.
  // 失焦正是其它置顶窗口（如置顶的 WorkBuddy/聊天窗）压过来的时刻：isAlwaysOnTop()
  // 只看 WS_EX_TOPMOST 样式、不看实际层序，原来节流的 moveTop 最长 6s 才抢回，
  // 期间胶囊被盖住、悬停点到的是别的窗口——“时好时坏”。这里失焦立即强制 moveTop；
  // 分层重建的开销由光标轮询兜底覆盖（悬停检测不再依赖转发链路）。
  mainWindow.on('blur', () => {
    setTimeout(() => ensureAboveTaskbar(true), 60);
  });
  mainWindow.on('show', () => {
    // 手动/托盘/快捷键把窗口叫出来时，如果当前并不处于截图或全屏隐身态，确保透明度恢复正常
    if (ghostActive && !hiddenByScreenshot && !hiddenByFullscreen) {
      setIslandGhost(false);
    }
    ensureAboveTaskbar();
  });

  // Transparent regions pass mouse clicks directly to apps underneath
  if (store.settings.locked) {
    mainWindow.setIgnoreMouseEvents(true);
    mainWindow.setFocusable(false);
  } else {
    mainWindow.setIgnoreMouseEvents(true, { forward: true });
  }

  mainWindow.webContents.on('console-message', (_, level, message, line, sourceId) => {
    if (level >= 2) {
      console.error(`[Renderer L${level}] ${message} (${sourceId}:${line})`);
    }
  });

  mainWindow.loadFile(path.join(APP_DIR, 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.showInactive();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Keep valid position if monitor resolution changes
  screen.on('display-metrics-changed', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      const pos = getInitialPosition();
      mainWindow.setPosition(pos.x, pos.y);
    }
  });
}

function rebuildTrayMenu() {
  syncTrayMenuState();
}

function setThemeFromTray(theme) {
  store.settings.theme = theme;
  writeStore(store);
  updateTrayIcon(theme);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('tray:action', 'settings-updated');
  }
}

function createTray() {
  nativeTheme.themeSource = store.settings.theme === 'light' ? 'light' : 'dark';
  tray = new Tray(createTrayIcon(store.settings.theme));
  tray.setToolTip('桌面灵动岛 Dynamic Island');
  createTrayMenuWindow();

  tray.on('right-click', () => {
    showTrayMenuAtCursor();
  });

  tray.on('click', () => {
    if (trayMenuWindow && trayMenuWindow.isVisible()) {
      trayMenuWindow.hide();
    }
    if (!mainWindow) return;
    if (!mainWindow.isVisible()) mainWindow.showInactive();
    if (store.settings.locked) {
      applyLockState(false, true);
    }
    mainWindow.webContents.send('tray:action', 'toggle-expand');
  });
}

ipcMain.on('tray-menu:action', (_, { action, payload }) => {
  if (action === 'set-theme') {
    setThemeFromTray(payload);
    // Keep menu open briefly so user sees the tray menu itself morph color immediately!
    syncTrayMenuState();
    return;
  }

  if (trayMenuWindow && !trayMenuWindow.isDestroyed()) {
    trayMenuWindow.hide();
  }

  if (action === 'toggle-expand') {
    if (!mainWindow) return;
    if (!mainWindow.isVisible()) mainWindow.showInactive();
    if (store.settings.locked) applyLockState(false, true);
    mainWindow.webContents.send('tray:action', 'toggle-expand');
  } else if (action === 'toggle-lock') {
    applyLockState(!store.settings.locked, true);
  } else if (action === 'open-settings') {
    if (!mainWindow) return;
    if (!mainWindow.isVisible()) mainWindow.showInactive();
    if (store.settings.locked) applyLockState(false, false);
    mainWindow.webContents.send('tray:action', 'open-settings');
  } else if (action === 'toggle-visible') {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) {
      userHiddenManually = true;
      mainWindow.hide();
    } else {
      userHiddenManually = false;
      hiddenByFullscreen = false;
      mainWindow.showInactive();
    }
    syncTrayMenuState();
  } else if (action === 'reset-pos') {
    // 「重置顶部居中」必须真的回顶部：新版初始位置已改为底部居中，
    // 所以这里直接算出顶部坐标，不再依赖 posX/posY 为 null 的旧逻辑。
    const wa = screen.getPrimaryDisplay().workArea;
    const x = Math.round(wa.x + (wa.width - WIN_WIDTH) / 2);
    const y = Math.round(wa.y + 12);
    store.settings.posX = x;
    store.settings.posY = y;
    store.settings.expandDir = 'down';
    store.settings.topMargin = 12;
    writeStore(store);
    if (mainWindow) {
      mainWindow.setPosition(x, y);
      mainWindow.webContents.send('tray:action', 'settings-updated');
    }
  } else if (action === 'reset-pos-bottom') {
    const primary = screen.getPrimaryDisplay();
    const wa = primary.workArea;
    const x = Math.round(wa.x + (wa.width - WIN_WIDTH) / 2);
    const y = Math.round(wa.y + wa.height - WIN_HEIGHT + STAGE_BOTTOM_PAD - 8);
    store.settings.posX = x;
    store.settings.posY = y;
    store.settings.expandDir = 'up';
    writeStore(store);
    if (mainWindow) {
      mainWindow.setBounds({ x, y, width: WIN_WIDTH, height: WIN_HEIGHT }, false);
      ensureAboveTaskbar();
      mainWindow.webContents.send('tray:action', 'settings-updated');
    }
  } else if (action === 'reset-pos-taskbar') {
    const primary = screen.getPrimaryDisplay();
    const b = primary.bounds;
    const x = Math.round(b.x + (b.width - WIN_WIDTH) / 2);
    const y = Math.round(b.y + b.height - WIN_HEIGHT + STAGE_BOTTOM_PAD - 2);
    store.settings.posX = x;
    store.settings.posY = y;
    store.settings.expandDir = 'up';
    writeStore(store);
    if (mainWindow) {
      mainWindow.setBounds({ x, y, width: WIN_WIDTH, height: WIN_HEIGHT }, false);
      ensureAboveTaskbar();
      mainWindow.webContents.send('tray:action', 'settings-updated');
    }
  } else if (action === 'quit') {
    app.isQuitting = true;
    app.quit();
  }
});

// Compute live CPU & RAM percentage
function getCpuRamStats() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    for (const key in cpu.times) total += cpu.times[key];
    idle += cpu.times.idle;
  }

  let cpuPercent = 0;
  if (prevCpuInfo) {
    const idleDiff = idle - prevCpuInfo.idle;
    const totalDiff = total - prevCpuInfo.total;
    if (totalDiff > 0) {
      cpuPercent = Math.max(0, Math.min(100, Math.round((1 - idleDiff / totalDiff) * 100)));
    }
  }
  prevCpuInfo = { idle, total };

  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const ramPercent = Math.round(((totalMem - freeMem) / totalMem) * 100);
  return { cpu: cpuPercent, ram: ramPercent };
}

let latestSystemPayload = {
  media: {
    hasSession: false,
    title: '',
    artist: '',
    album: '',
    status: 'None',
    sourceApp: '',
    thumbnail: '',
    positionSec: 0,
    durationSec: 0,
    lastUpdatedMs: 0
  },
  audio: { volume: 50, muted: false, deviceName: '' },
  display: { brightness: -1 },
  net: { rxBps: 0, txBps: 0 },
  drives: [],
  fullscreen: false,
  battery: { hasBattery: false, percent: 100, charging: true },
  perf: { cpu: 0, ram: 0 }
};

function parseLrcText(rawLrc) {
  if (!rawLrc) return [];
  const lines = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
  for (const rawLine of rawLrc.split(/\r?\n/)) {
    const matches = [...rawLine.matchAll(regex)];
    const text = rawLine.replace(regex, '').trim();
    if (!text) continue;
    if (matches.length > 0) {
      for (const m of matches) {
        const min = Number(m[1]);
        const sec = Number(m[2]);
        const frac = m[3] ? Number(`0.${m[3]}`) : 0;
        lines.push({ time: min * 60 + sec + frac, text });
      }
    } else {
      lines.push({ time: -1, text });
    }
  }
  lines.sort((a, b) => a.time - b.time);

  // Filter out pure credit lines when real lyric lines exist
  const creditRe = /^(作词|作曲|编曲|制作人|混音|母带|吉他|贝斯|和声|录音|监制|出品|词|曲)\s*[:：]/;
  const sung = lines.filter((l) => !creditRe.test(l.text));
  return sung.length >= 3 ? sung : lines;
}

async function fetchNetEaseLyrics(title, artist) {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    Referer: 'https://music.163.com/'
  };
  const queries = artist ? [`${title} ${artist}`, title] : [title];
  const normTitle = normalizeStr(title);

  for (const q of queries) {
    try {
      const searchUrl = `https://music.163.com/api/search/get/web?s=${encodeURIComponent(q)}&type=1&limit=5`;
      const sr = await safeFetch(searchUrl, { headers, signal: AbortSignal.timeout(4500) });
      const sj = await sr.json();
      const songs = sj?.result?.songs || [];
      if (songs.length === 0) continue;

      // Prefer a song whose title actually matches
      let picked = songs.find((s) => {
        const nt = normalizeStr(s.name);
        return nt === normTitle || nt.includes(normTitle) || normTitle.includes(nt);
      });
      if (!picked && songs.length > 0 && q === title) {
        picked = songs[0];
      }
      if (!picked) continue;

      const lr = await safeFetch(`https://music.163.com/api/song/lyric?id=${picked.id}&lv=1`, {
        headers,
        signal: AbortSignal.timeout(4500)
      });
      const lj = await lr.json();
      const parsed = parseLrcText(lj?.lrc?.lyric || '');
      if (parsed.length > 0) return parsed;
    } catch {
      // Try next query
    }
  }
  return [];
}

// Backup Source 2: Kugou public lyrics API (great coverage for Chinese & Douyin/SodaMusic hits)
async function fetchKugouLyrics(title, artist) {
  const headers = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
  const kw = artist ? `${title} ${artist}` : title;
  try {
    const sUrl = `http://krcs.kugou.com/search?ver=1&man=yes&client=mobi&keyword=${encodeURIComponent(kw)}&duration=&hash=`;
    const sr = await safeFetch(sUrl, { headers, signal: AbortSignal.timeout(4500) });
    const sj = await sr.json();
    const cand = sj && Array.isArray(sj.candidates) && sj.candidates[0];
    if (!cand || !cand.id || !cand.accesskey) return [];

    const dUrl = `http://lyrics.kugou.com/download?ver=1&client=pc&id=${cand.id}&accesskey=${cand.accesskey}&fmt=lrc&charset=utf8`;
    const dr = await safeFetch(dUrl, { headers, signal: AbortSignal.timeout(4500) });
    const dj = await dr.json();
    if (!dj || !dj.content) return [];
    const decoded = Buffer.from(dj.content, 'base64').toString('utf8');
    return parseLrcText(decoded);
  } catch {
    return [];
  }
}

// Backup Source 3: QQ Music public lyrics search
async function fetchQQMusicLyrics(title, artist) {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    Referer: 'https://y.qq.com/'
  };
  const kw = artist ? `${title} ${artist}` : title;
  try {
    const sUrl = `https://c.y.qq.com/soso/fcgi-bin/client_search_cp?p=1&n=3&w=${encodeURIComponent(kw)}&format=json`;
    const sr = await safeFetch(sUrl, { headers, signal: AbortSignal.timeout(4500) });
    const sj = await sr.json();
    const song = sj?.data?.song?.list?.[0];
    if (!song || !song.songmid) return [];

    const lUrl = `https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid=${song.songmid}&format=json&nobase64=1`;
    const lr = await safeFetch(lUrl, { headers, signal: AbortSignal.timeout(4500) });
    const lj = await lr.json();
    if (!lj || !lj.lyric) return [];
    return parseLrcText(lj.lyric);
  } catch {
    return [];
  }
}

async function ensureLyricsForMedia(media) {
  if (!media || !media.hasSession || !media.title) {
    if (lastFetchedTrackKey !== '') {
      lastFetchedTrackKey = '';
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('lyrics:update', { trackKey: '', lines: [] });
      }
    }
    return;
  }

  const trackKey = `${media.title}|${media.artist || ''}`;
  if (trackKey === lastFetchedTrackKey) return;
  lastFetchedTrackKey = trackKey;

  if (lyricsCache.has(trackKey)) {
    const cached = lyricsCache.get(trackKey);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('lyrics:update', { trackKey, lines: cached });
    }
    return;
  }

  // Strip common suffixes like (Live) or - DJ版 for cleaner matching
  const cleanTitle = media.title.replace(/\s*[\(（\[【][^\)）\]】]*[\)）\]】]\s*/g, ' ').trim() || media.title;
  const artist = media.artist || '';

  // Multi-source fallback chain: NetEase -> Kugou -> QQ Music
  let lines = await fetchNetEaseLyrics(cleanTitle, artist);
  if (lines.length === 0) {
    lines = await fetchKugouLyrics(cleanTitle, artist);
  }
  if (lines.length === 0) {
    lines = await fetchQQMusicLyrics(cleanTitle, artist);
  }

  if (lyricsCache.size >= 80) {
    const oldestKey = lyricsCache.keys().next().value;
    if (oldestKey !== undefined) lyricsCache.delete(oldestKey);
  }
  lyricsCache.set(trackKey, lines);
  if (trackKey === lastFetchedTrackKey && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('lyrics:update', { trackKey, lines });
  }
}

let lastPushedThumbTrack = '';
function pushSystemUpdate() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    const m = latestSystemPayload.media || {};
    const tKey = m.hasSession ? `${m.title}|${m.artist}|${m.album}` : '';
    const sendThumb = tKey !== lastPushedThumbTrack;
    if (sendThumb) lastPushedThumbTrack = tKey;

    const leanPayload = {
      ...latestSystemPayload,
      media: {
        ...m,
        thumbnail: sendThumb ? (m.thumbnail || '') : '__KEEP__'
      }
    };
    mainWindow.webContents.send('system:update', leanPayload);
  }
  ensureLyricsForMedia(latestSystemPayload.media);
}

function startWindowsBridge() {
  // 必须用解包到真实磁盘的路径，app.asar 内部路径 powershell.exe 读不到
  const bridgeScript = resolveExternalScript(BRIDGE_SCRIPT);
  if (!bridgeScript) return;

  bridgeProc = spawn(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', bridgeScript],
    {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true
    }
  );
  // 托盘图标像素闪烁检测默认关闭：只有开关打开时才让 bridge 做 CopyFromScreen 轮询。
  // 这台检测在 Win11 上每 360ms 抓一次托盘位图，是低配/集显笔记本卡顿的主要来源。
  bridgeProc.on('spawn', () => {
    sendBridgeCommand('trayblink:' + (store.settings.notifyTray ? 1 : 0));
  });

  let buffer = '';
  bridgeProc.stdout.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let idx;
    while ((idx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      try {
        const parsed = JSON.parse(line);
        const incomingMedia = parsed.media || latestSystemPayload.media;
        if (incomingMedia && incomingMedia.thumbnail === '__KEEP__') {
          incomingMedia.thumbnail = latestSystemPayload.media.thumbnail || '';
        }
        latestSystemPayload = {
          ...latestSystemPayload,
          media: incomingMedia,
          audio: parsed.audio || latestSystemPayload.audio,
          display: parsed.display || latestSystemPayload.display,
          net: parsed.net || latestSystemPayload.net,
          drives: Array.isArray(parsed.drives) ? parsed.drives : latestSystemPayload.drives,
          fullscreen: Boolean(parsed.fullscreen),
          battery: parsed.battery || latestSystemPayload.battery,
          capsLock: typeof parsed.capsLock === 'boolean' ? parsed.capsLock : latestSystemPayload.capsLock,
          micActive: Boolean(parsed.micActive),
          camActive: Boolean(parsed.camActive),
          screenSharing: Boolean(parsed.screenSharing),
          screenshotTool: typeof parsed.screenshotTool === 'boolean' ? parsed.screenshotTool : Boolean(latestSystemPayload.screenshotTool),
          fgTitle: typeof parsed.fgTitle === 'string' ? parsed.fgTitle : (latestSystemPayload.fgTitle || ''),
          btLow: parsed.btLow || null,
          chatUnread: typeof parsed.chatUnread === 'number' ? parsed.chatUnread : 0,
          flashSeq: typeof parsed.flashSeq === 'number' ? parsed.flashSeq : (latestSystemPayload.flashSeq || 0),
          flashApp: typeof parsed.flashApp === 'string' ? parsed.flashApp : (latestSystemPayload.flashApp || ''),
          usbSeq: typeof parsed.usbSeq === 'number' ? parsed.usbSeq : (latestSystemPayload.usbSeq || 0),
          usbEvent: typeof parsed.usbEvent === 'string' ? parsed.usbEvent : (latestSystemPayload.usbEvent || '')
        };
        // 截图：先处理「取消置顶 / 恢复置顶」，截图期间同时屏蔽全屏误判，避免隐藏后再跳出来
        handleScreenshotTopmost(latestSystemPayload.screenshotTool);
        handleFullscreenAutoHide(
          (latestSystemPayload.fullscreen || latestSystemPayload.screenSharing) &&
          !latestSystemPayload.screenshotTool
        );
        pushSystemUpdate();
      } catch {
        // Ignore partial or non-JSON startup lines
      }
    }
  });

  bridgeProc.on('exit', () => {
    bridgeProc = null;
    if (!app.isQuitting) {
      // Auto-restart bridge after 5s if unexpectedly terminated
      setTimeout(() => {
        if (!app.isQuitting && !bridgeProc) startWindowsBridge();
      }, 5000);
    }
  });

  // Tell bridge to ignore our own Electron PID in fullscreen checks & restore saved eye-care warmth
  sendBridgeCommand(`ignorepid:${process.pid}`);
  if (Number(store.settings.warmth) > 0) {
    sendBridgeCommand(`warmth:${Math.round(store.settings.warmth)}`);
  }

  statsInterval = setInterval(() => {
    latestSystemPayload.perf = getCpuRamStats();
    pushSystemUpdate();
  }, 2000);
}

// =========================================================
// AUTO-HIDE ENGINES（截图 / 全屏 / 投屏）
// 第三方截图工具画框/标注时，灵动岛（screen-saver 层级）会浮到截图选区之上挡住标注；
// 前台全屏或共享屏幕时同理。
//
// 截图：用「隐身」而不是「隐藏」——窗口原地不动，只把整体透明度降到 0 并强制鼠标穿透。
//   · 完全透明的窗口抓屏抓不到：灵动岛不会出现在截图里，也不会挡住标注
//   · 不再 hide()/show()，没有窗口显隐动画，所以不会一闪一闪
//   · 结束时先确认截图真的结束（延迟恢复），避免检测抖动
// 全屏 / 投屏：仍然真隐藏（全屏时窗口要完全让出，渲染端也会暂停闪光）。
// =========================================================
const AUTO_HIDE_RESTORE_DELAY = 450;
const AUTO_HIDE_FLAP_WINDOW = 6000;
const AUTO_HIDE_FLAP_THRESHOLD = 3;
const AUTO_HIDE_FLAP_DELAY = 1800;

let autoHideRestoreTimer = null;
let autoHideHideTimes = [];
let lastShotActive = false;
let lastFullscreenActive = false;

// 截图隐身态：透明度 0 + 鼠标穿透
let ghostActive = false;
let ghostPrevOpacity = 1;

function cancelAutoHideRestore() {
  if (autoHideRestoreTimer) {
    clearTimeout(autoHideRestoreTimer);
    autoHideRestoreTimer = null;
  }
}

function setIslandGhost(on) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (on === ghostActive) return;
  try {
    if (on) {
      const cur = typeof mainWindow.getOpacity === 'function' ? mainWindow.getOpacity() : 1;
      ghostPrevOpacity = (typeof cur === 'number' && cur > 0) ? cur : 1;
      mainWindow.setOpacity(0);
      mainWindow.setIgnoreMouseEvents(true, { forward: true });
    } else {
      mainWindow.setOpacity(ghostPrevOpacity || 1);
      ghostPrevOpacity = 1;
      mainWindow.setIgnoreMouseEvents(true, { forward: true });
    }
    ghostActive = on;
  } catch (err) {
    // 透明度方案不可用时退回真隐藏，保证功能不失效
    ghostActive = false;
    try {
      if (on) {
        if (mainWindow.isVisible()) mainWindow.hide();
      } else if (!mainWindow.isVisible()) {
        mainWindow.showInactive();
      }
    } catch { }
  }
}

function applyAutoHideVisual() {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  // 用户手动隐藏时完全不介入
  if (userHiddenManually) {
    setIslandGhost(false);
    return;
  }

  if (hiddenByFullscreen) {
    if (mainWindow.isVisible()) mainWindow.hide();
    setIslandGhost(false);
  } else {
    // 先设透明度再显示：恢复显示时不会出现「先亮一下再隐身」的闪烁
    setIslandGhost(hiddenByScreenshot);
    if (!mainWindow.isVisible()) mainWindow.showInactive();
  }

  if ((hiddenByFullscreen || hiddenByScreenshot) &&
      trayMenuWindow && !trayMenuWindow.isDestroyed() && trayMenuWindow.isVisible()) {
    trayMenuWindow.hide();
  }

  syncTrayMenuState();
}

function hideIslandForAutoHide() {
  autoHideHideTimes.push(Date.now());
  if (autoHideHideTimes.length > 8) autoHideHideTimes.shift();
  applyAutoHideVisual();
}

function getAutoHideRestoreDelay() {
  const now = Date.now();
  autoHideHideTimes = autoHideHideTimes.filter((t) => now - t <= AUTO_HIDE_FLAP_WINDOW);
  return autoHideHideTimes.length >= AUTO_HIDE_FLAP_THRESHOLD ? AUTO_HIDE_FLAP_DELAY : AUTO_HIDE_RESTORE_DELAY;
}

function requestAutoHideRestore() {
  if (autoHideRestoreTimer) return;
  autoHideRestoreTimer = setTimeout(() => {
    autoHideRestoreTimer = null;
    if (!mainWindow || mainWindow.isDestroyed()) return;
    // 期间又检测到截图/全屏：保持当前状态，交给下一次「结束」信号再评估
    if (lastShotActive || lastFullscreenActive) return;
    if (!hiddenByScreenshot && !hiddenByFullscreen) return;
    hiddenByScreenshot = false;
    hiddenByFullscreen = false;
    applyAutoHideVisual();
  }, getAutoHideRestoreDelay());
}

function handleFullscreenAutoHide(isFullscreen) {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const enabled = Boolean(store.settings.hideOnFullscreen);
  lastFullscreenActive = enabled && Boolean(isFullscreen);

  if (!enabled) {
    if (hiddenByScreenshot || hiddenByFullscreen) requestAutoHideRestore();
    return;
  }

  if (isFullscreen) {
    cancelAutoHideRestore();
    if (!hiddenByFullscreen && mainWindow.isVisible()) {
      hiddenByFullscreen = true;
      hideIslandForAutoHide();
    }
  } else if (hiddenByScreenshot || hiddenByFullscreen) {
    requestAutoHideRestore();
  }
}

// 截图期间自动取消置顶 / 结束自动恢复置顶
// 截图工具（Snipaste / 微信 / QQ / 系统截图等）画框、标注时会盖一层全屏置顶选区窗口；
// 灵动岛本身是 screen-saver 级置顶，会一直压在选区层上面挡住标注。
// 检测到截图覆盖层就取消置顶（窗口原地保留、不隐藏，因此不会一闪一闪），
// 截图结束后延迟一小段自动恢复最上层。
function restoreScreenshotTopmost() {
  if (screenshotTopmostRestoreTimer) {
    clearTimeout(screenshotTopmostRestoreTimer);
    screenshotTopmostRestoreTimer = null;
  }
  if (lastShotActive) return;
  if (!screenshotTopmostSuspended) return;
  screenshotTopmostSuspended = false;
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (!isNativeDialogOpen) {
      try { mainWindow.setAlwaysOnTop(true, 'screen-saver', 1); } catch { }
    }
    ensureAboveTaskbar();
  }
  // 全屏隐藏期间若恰好在截图，恢复置顶时补一次「退出全屏」后的恢复
  if (!lastFullscreenActive && (hiddenByScreenshot || hiddenByFullscreen)) {
    requestAutoHideRestore();
  }
}

function handleScreenshotTopmost(active) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const on = Boolean(active);
  lastShotActive = on;

  if (on) {
    if (screenshotTopmostRestoreTimer) {
      clearTimeout(screenshotTopmostRestoreTimer);
      screenshotTopmostRestoreTimer = null;
    }
    if (screenshotTopmostSuspended) return;
    screenshotTopmostSuspended = true;
    try { mainWindow.setAlwaysOnTop(false); } catch { }
    return;
  }

  if (!screenshotTopmostSuspended) return;
  if (screenshotTopmostRestoreTimer) return;
  screenshotTopmostRestoreTimer = setTimeout(() => {
    screenshotTopmostRestoreTimer = null;
    restoreScreenshotTopmost();
  }, SCREENSHOT_TOPMOST_RESTORE_DELAY);
}

// =========================================================
// LIVE WEATHER & AQI ENGINE (Open-Meteo + PCOnline IP)
// =========================================================
function weatherCodeToMeta(code) {
  const c = Number(code);
  if (c === 0) return { icon: '☀️', text: '晴', rainAlert: false };
  if (c <= 2) return { icon: '⛅', text: '多云', rainAlert: false };
  if (c === 3) return { icon: '☁️', text: '阴', rainAlert: false };
  if (c === 45 || c === 48) return { icon: '🌫️', text: '雾', rainAlert: false };
  if (c >= 51 && c <= 67) return { icon: '🌧️', text: '雨', rainAlert: true };
  if (c >= 71 && c <= 77) return { icon: '❄️', text: '雪', rainAlert: true };
  if (c >= 80 && c <= 82) return { icon: '🌦️', text: '阵雨', rainAlert: true };
  if (c >= 95) return { icon: '⛈️', text: '雷阵雨', rainAlert: true };
  return { icon: '🌤️', text: '晴间多云', rainAlert: false };
}

function aqiToLabel(aqi) {
  if (aqi === null || aqi === undefined || Number.isNaN(Number(aqi))) return '';
  const v = Number(aqi);
  if (v <= 40) return '优';
  if (v <= 70) return '良';
  if (v <= 100) return '轻度';
  return '较差';
}

async function detectCityByIp() {
  try {
    const res = await safeFetch('https://whois.pconline.com.cn/ipJson.jsp?json=true', {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(4500)
    });
    const buf = await res.arrayBuffer();
    const decoded = new TextDecoder('gbk').decode(buf);
    const json = JSON.parse(decoded);
    const rawCity = (json.city || json.pro || '').replace(/(市|省|自治区|特别行政区)$/g, '').trim();
    return rawCity || '北京';
  } catch {
    return '北京';
  }
}

const CN_CITY_COORDS = {
  北京: [39.9042, 116.4074], 上海: [31.2304, 121.4737], 广州: [23.1291, 113.2644],
  深圳: [22.5431, 114.0579], 杭州: [30.2741, 120.1551], 成都: [30.5728, 104.0668],
  重庆: [29.5630, 106.5516], 武汉: [30.5928, 114.3055], 南京: [32.0603, 118.7969],
  苏州: [31.2989, 120.5853], 西安: [34.3416, 108.9398], 长沙: [28.2282, 112.9388],
  天津: [39.0842, 117.2009], 青岛: [36.0671, 120.3826], 大连: [38.9140, 121.6147],
  厦门: [24.4798, 118.0894], 福州: [26.0745, 119.2965], 郑州: [34.7466, 113.6253],
  合肥: [31.8206, 117.2272], 济南: [36.6512, 117.1201], 宁波: [29.8683, 121.5440],
  佛山: [23.0215, 113.1214], 东莞: [23.0207, 113.7518], 珠海: [22.2710, 113.5767],
  中山: [22.5176, 113.3928], 惠州: [23.1118, 114.4162], 无锡: [31.4912, 120.3119],
  昆明: [25.0389, 102.7183], 哈尔滨: [45.8038, 126.5350], 沈阳: [41.8057, 123.4315],
  长春: [43.8171, 125.3235], 石家庄: [38.0428, 114.5149], 太原: [37.8706, 112.5489],
  南昌: [28.6820, 115.8579], 南宁: [22.8170, 108.3665], 贵阳: [26.6470, 106.6302],
  海口: [20.0440, 110.1999], 兰州: [36.0611, 103.8343], 乌鲁木齐: [43.8256, 87.6168],
  呼和浩特: [40.8426, 111.7492], 拉萨: [29.6500, 91.1000], 银川: [38.4872, 106.2309],
  西宁: [36.6171, 101.7782], 温州: [27.9938, 120.6994], 香港: [22.3193, 114.1694],
  澳门: [22.1987, 113.5439], 台北: [25.0330, 121.5654]
};

function cnWeatherTextToIcon(txt) {
  const s = String(txt || '');
  if (/雷/.test(s)) return '⛈️';
  if (/雪|冰雹/.test(s)) return '❄️';
  if (/暴雨|大雨|中雨|小雨|阵雨|雨/.test(s)) return '🌧️';
  if (/雾|霾|沙|尘/.test(s)) return '🌫️';
  if (/阴/.test(s)) return '☁️';
  if (/多云/.test(s)) return '⛅';
  if (/晴/.test(s)) return '☀️';
  return '🌤️';
}

async function fetchTencentWeather(cleanCity) {
  try {
    const candidates = [cleanCity];
    if (cleanCity.length > 2) candidates.push(cleanCity.slice(0, 2));
    let prov = '';
    let city = '';
    let county = '';
    for (const q of candidates) {
      const r = await safeFetch(`https://wis.qq.com/city/like?source=pc&city=${encodeURIComponent(q)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://tianqi.qq.com/' },
        signal: AbortSignal.timeout(4000)
      });
      if (!r.ok) continue;
      const j = await r.json();
      const vals = Object.values((j && j.data) || {});
      if (vals.length > 0 && typeof vals[0] === 'string') {
        const parts = vals[0].split(',').map((x) => x.trim()).filter(Boolean);
        prov = parts[0] || '';
        city = parts[1] || parts[0] || '';
        county = parts[2] || '';
        if (prov && city) break;
      }
    }
    if (!prov || !city) return null;

    let url = `https://wis.qq.com/weather/common?source=pc&weather_type=observe|forecast_1h|forecast_24h|air|alarm&province=${encodeURIComponent(prov)}&city=${encodeURIComponent(city)}`;
    if (county) url += `&county=${encodeURIComponent(county)}`;
    const wr = await safeFetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://tianqi.qq.com/' },
      signal: AbortSignal.timeout(4500)
    });
    if (!wr.ok) return null;
    const j = await wr.json();
    const obs = j && j.data && j.data.observe;
    if (!obs || obs.degree === undefined || obs.degree === '') return null;

    const temp = Math.round(Number(obs.degree));
    const text = String(obs.weather || obs.weather_short || '多云');
    const icon = cnWeatherTextToIcon(text);
    const curPrecip = Number(obs.precipitation) || 0;
    const isRainingNow = /雨|雪|雷/.test(text) || curPrecip > 0.1;
    const humidity = Number(obs.humidity) || null;
    const windText = obs.wind_direction_name && obs.wind_power
      ? `${obs.wind_direction_name} ${obs.wind_power}级`
      : '';
    // Approximate apparent temperature for humid southern cities (e.g. Shenzhen summer heat)
    const feelsLike = (humidity !== null && temp >= 27)
      ? Math.round(temp + Math.max(0, (humidity - 55) * 0.12))
      : temp;

    const f24 = (j.data.forecast_24h && j.data.forecast_24h['1']) || {};
    const minT = f24.min_degree !== undefined ? Math.round(Number(f24.min_degree)) : temp;
    const maxT = f24.max_degree !== undefined ? Math.round(Number(f24.max_degree)) : temp;
    const aqiText = (j.data.air && j.data.air.aqi_name) || f24.aqi_name || '良';

    // Next 3 hours from forecast_1h
    const f1hObj = j.data.forecast_1h || {};
    const nowStamp = (() => {
      const d = new Date();
      return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}${String(d.getHours()).padStart(2, '0')}0000`;
    })();
    const futureHours = Object.values(f1hObj)
      .filter((it) => it && it.update_time && String(it.update_time) > nowStamp)
      .sort((a, b) => String(a.update_time).localeCompare(String(b.update_time)))
      .slice(0, 3);

    const nextHours = [];
    let next2hRainProb = 0;
    let next2hRainInHours = 0;
    futureHours.forEach((h, idx) => {
      const ht = String(h.update_time);
      const timeStr = `${ht.slice(8, 10)}:00`;
      const hTxt = String(h.weather || h.weather_short || '');
      const hRain = /暴雨|大雨|雷/.test(hTxt) ? 85 : (/中雨|阵雨/.test(hTxt) ? 70 : (/小雨|雨|雪/.test(hTxt) ? 60 : 0));
      nextHours.push({
        time: timeStr,
        temp: Math.round(Number(h.degree ?? temp)),
        rainProb: hRain,
        precip: 0,
        icon: cnWeatherTextToIcon(hTxt),
        text: hTxt
      });
      if (idx < 2 && hRain > next2hRainProb) {
        next2hRainProb = hRain;
        next2hRainInHours = idx + 1;
      }
    });

    const alarms = Object.values((j.data && j.data.alarm) || {}).filter((a) => a && a.type_name);
    const officialAlarm = alarms.length > 0
      ? `${alarms[0].type_name}${alarms[0].level_name || ''}预警`
      : '';

    const dayRain = /雨|雪|雷/.test(String(f24.day_weather || '') + String(f24.night_weather || ''));
    const rainProb = isRainingNow ? 90 : (next2hRainProb > 0 ? next2hRainProb : (dayRain ? 45 : 10));

    return {
      city: cleanCity,
      source: 'cma',
      temp,
      feelsLike,
      minT,
      maxT,
      humidity,
      windText,
      windKmh: 0,
      curPrecip,
      isRainingNow,
      next2hRainProb,
      next2hRainInHours,
      nextHours,
      officialAlarm,
      icon,
      text,
      aqiText,
      rainProb,
      rainAlert: isRainingNow || next2hRainProb >= 55,
      updatedAt: Date.now()
    };
  } catch {
    return null;
  }
}

async function fetchWeatherNow(customCity) {
  try {
    let cityName = String(customCity !== undefined ? customCity : (store.settings.weatherCity || '')).trim();
    if (!cityName) {
      cityName = await detectCityByIp();
    }
    const cleanCity = cityName.replace(/(市|省|区|县)$/g, '').trim() || cityName;

    // 1. Prefer China Meteorological Administration real-time data (Tencent Weather)
    const cmaWeather = await fetchTencentWeather(cleanCity);
    if (cmaWeather) {
      latestWeather = cmaWeather;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('weather:update', latestWeather);
      }
      return latestWeather;
    }

    let lat = null;
    let lon = null;
    let resolvedCity = cleanCity;

    // 1. Instant built-in lookup for Chinese major cities
    if (CN_CITY_COORDS[cleanCity]) {
      [lat, lon] = CN_CITY_COORDS[cleanCity];
    } else {
      // 2. Fallback to wttr.in for any other city worldwide
      try {
        const wttrRes = await safeFetch(`https://wttr.in/${encodeURIComponent(cityName)}?format=j1&lang=zh`, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: AbortSignal.timeout(5000)
        });
        const wttr = await wttrRes.json();
        const area = wttr && wttr.nearest_area && wttr.nearest_area[0];
        if (area && area.latitude && area.longitude) {
          lat = Number(area.latitude);
          lon = Number(area.longitude);
        }
      } catch { }
    }

    if (lat === null || lon === null) {
      lat = 39.9042;
      lon = 116.4074;
    }

    const wUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,precipitation,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=2`;
    const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm2_5,european_aqi`;

    const [wr, ar] = await Promise.all([
      safeFetch(wUrl, { signal: AbortSignal.timeout(5000) }).then((r) => r.json()).catch(() => null),
      safeFetch(aqiUrl, { signal: AbortSignal.timeout(5000) }).then((r) => r.json()).catch(() => null)
    ]);

    if (wr && wr.current) {
      const meta = weatherCodeToMeta(wr.current.weather_code);
      const temp = Math.round(Number(wr.current.temperature_2m));
      const feelsLike = wr.current.apparent_temperature !== undefined ? Math.round(Number(wr.current.apparent_temperature)) : temp;
      const curPrecip = Number(wr.current.precipitation) || 0;
      const windKmh = Math.round(Number(wr.current.wind_speed_10m) || 0);
      const maxT = wr.daily && wr.daily.temperature_2m_max ? Math.round(wr.daily.temperature_2m_max[0]) : temp;
      const minT = wr.daily && wr.daily.temperature_2m_min ? Math.round(wr.daily.temperature_2m_min[0]) : temp;
      const rainProb = wr.daily && wr.daily.precipitation_probability_max ? Number(wr.daily.precipitation_probability_max[0]) : 0;
      const aqiVal = ar && ar.current ? ar.current.european_aqi : null;
      const aqiText = aqiToLabel(aqiVal);

      // Extract next 3 hours forecast (for sudden Shenzhen rain / storm detection)
      const nextHours = [];
      let next2hRainProb = 0;
      let next2hRainInHours = 0;
      if (wr.hourly && Array.isArray(wr.hourly.time)) {
        const nowIso = String(wr.current.time || '').slice(0, 13); // "YYYY-MM-DDTHH"
        let startIdx = wr.hourly.time.findIndex((t) => String(t).slice(0, 13) === nowIso);
        if (startIdx < 0) startIdx = 0;
        for (let offset = 1; offset <= 3; offset++) {
          const idx = startIdx + offset;
          if (idx < wr.hourly.time.length) {
            const hTime = String(wr.hourly.time[idx]).slice(11, 16);
            const hTemp = Math.round(Number(wr.hourly.temperature_2m?.[idx] ?? temp));
            const hProb = Math.round(Number(wr.hourly.precipitation_probability?.[idx] ?? 0));
            const hMm = Number(wr.hourly.precipitation?.[idx] ?? 0);
            const hMeta = weatherCodeToMeta(wr.hourly.weather_code?.[idx] ?? 0);
            nextHours.push({ time: hTime, temp: hTemp, rainProb: hProb, precip: hMm, icon: hMeta.icon, text: hMeta.text });
            if (offset <= 2 && (hProb > next2hRainProb || hMm > 0.2)) {
              if (hProb > next2hRainProb) {
                next2hRainProb = hProb;
                next2hRainInHours = offset;
              }
            }
          }
        }
      }

      const isRainingNow = meta.rainAlert || curPrecip > 0.1;

      latestWeather = {
        city: resolvedCity,
        temp,
        feelsLike,
        minT,
        maxT,
        windKmh,
        curPrecip,
        isRainingNow,
        next2hRainProb,
        next2hRainInHours,
        nextHours,
        icon: meta.icon,
        text: meta.text,
        aqiText,
        rainProb,
        rainAlert: isRainingNow || next2hRainProb >= 55 || rainProb >= 65,
        updatedAt: Date.now()
      };
    } else {
      // Reliable fallback via wttr.in when Open-Meteo TLS is intermittently blocked/reset
      const wttrRes = await safeFetch(`https://wttr.in/${encodeURIComponent(resolvedCity)}?format=j1&lang=zh`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(6000)
      });
      const wttr = await wttrRes.json();
      const cc = wttr && wttr.current_condition && wttr.current_condition[0];
      const day0 = wttr && wttr.weather && wttr.weather[0];
      if (!cc) return latestWeather;

      const temp = Math.round(Number(cc.temp_C));
      const maxT = day0 ? Math.round(Number(day0.maxtempC)) : temp;
      const minT = day0 ? Math.round(Number(day0.mintempC)) : temp;
      const desc = (cc.lang_zh && cc.lang_zh[0] && cc.lang_zh[0].value)
        || (cc.weatherDesc && cc.weatherDesc[0] && cc.weatherDesc[0].value)
        || '晴';
      const rainProb = day0 && day0.hourly
        ? Math.max(...day0.hourly.map((h) => Number(h.chanceofrain) || 0))
        : 0;
      let icon = '🌤️';
      if (/雷/.test(desc)) icon = '⛈️';
      else if (/雨/.test(desc)) icon = '🌧️';
      else if (/雪/.test(desc)) icon = '❄️';
      else if (/雾|霾/.test(desc)) icon = '🌫️';
      else if (/阴/.test(desc)) icon = '☁️';
      else if (/多云/.test(desc)) icon = '⛅';
      else if (/晴|Clear/i.test(desc)) icon = '☀️';

      latestWeather = {
        city: resolvedCity,
        temp,
        minT,
        maxT,
        icon,
        text: desc.trim(),
        aqiText: ar && ar.current ? aqiToLabel(ar.current.european_aqi) : '良',
        rainProb,
        rainAlert: /雨|雪/.test(desc) || rainProb >= 60,
        updatedAt: Date.now()
      };
    }

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('weather:update', latestWeather);
    }
    return latestWeather;
  } catch (err) {
    console.error('Weather fetch failed:', err.message);
    return latestWeather;
  }
}

// =========================================================
// CLIPBOARD HISTORY & SCREENSHOT AUTO-CAPTURE WATCHER
// =========================================================
function startClipboardWatcher() {
  // Seed initial clipboard state so startup doesn't trigger false alerts
  try {
    lastClipText = (clipboard.readText() || '').trim();
    const img = clipboard.readImage();
    if (img && !img.isEmpty()) {
      const sz = img.getSize();
      const buf = img.toPNG();
      lastClipImageHash = `${sz.width}x${sz.height}:${crypto.createHash('md5').update(buf.subarray(0, 4096)).digest('hex')}:${buf.length}`;
    }
  } catch { }

  clipboardInterval = setInterval(() => {
    if (app.isQuitting) return;

    // 1. Text clipboard history
    if (store.settings.clipHistoryEnabled) {
      try {
        const txt = (clipboard.readText() || '').trim();
        if (txt && txt !== lastClipText && txt.length <= 2000) {
          lastClipText = txt;
          const now = new Date();
          const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
          const existing = Array.isArray(store.clipHistory) ? store.clipHistory : [];
          const pinned = existing.filter((item) => item && item.pinned);
          const unpinned = existing.filter((item) => item && !item.pinned && item.text !== txt);
          if (!pinned.some((p) => p.text === txt)) {
            unpinned.unshift({
              id: `ch-${Date.now()}`,
              type: 'text',
              text: txt,
              time: hm
            });
          }
          store.clipHistory = [...pinned, ...unpinned.slice(0, 10)];
          writeStore(store);
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('clipboard:update', store.clipHistory);
          }
        }
      } catch { }
    }

    // 2. Screenshot / Clipboard image auto-capture
    const shotMode = store.settings.screenshotMode || (store.settings.screenshotCapture === false ? 'off' : 'prompt');
    if (shotMode !== 'off') {
      try {
        const img = clipboard.readImage();
        if (img && !img.isEmpty()) {
          const sz = img.getSize();
          if (sz.width >= 32 && sz.height >= 32) {
            const png = img.toPNG();
            const hash = `${sz.width}x${sz.height}:${crypto.createHash('md5').update(png.subarray(0, 4096)).digest('hex')}:${png.length}`;
            if (hash !== lastClipImageHash) {
              lastClipImageHash = hash;
              pendingScreenshotPng = png;
              const thumb = img.resize({ width: 96, quality: 'good' }).toDataURL();
              // Also push image thumbnail into clipboard history when enabled
              if (store.settings.clipHistoryEnabled) {
                const now = new Date();
                const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                const existing = Array.isArray(store.clipHistory) ? store.clipHistory : [];
                const pinned = existing.filter((item) => item && item.pinned);
                const unpinned = existing.filter((item) => item && !item.pinned && item.hash !== hash);
                unpinned.unshift({
                  id: `chi-${Date.now()}`,
                  type: 'image',
                  hash,
                  thumb,
                  text: `图片 ${sz.width}×${sz.height}`,
                  time: hm
                });
                store.clipHistory = [...pinned, ...unpinned.slice(0, 10)];
                writeStore(store);
                if (mainWindow && !mainWindow.isDestroyed()) {
                  mainWindow.webContents.send('clipboard:update', store.clipHistory);
                }
              }
              if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('screenshot:captured', {
                  width: sz.width,
                  height: sz.height,
                  thumb
                });
              }
            }
          }
        }
      } catch { }
    }
  }, 1200);
}

function sendBridgeCommand(cmd) {
  if (bridgeProc && bridgeProc.stdin && !bridgeProc.stdin.destroyed) {
    try {
      bridgeProc.stdin.write(`${cmd}\n`);
    } catch {
      // Ignore pipe error
    }
  }
}

// IPC Handlers
ipcMain.on('island:set-ignore-mouse', (_, ignore) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mouseIgnoreRequested = Boolean(ignore);
  // Strictly enforce full pass-through whenever capsule lock is active
  if (store.settings.locked) {
    mainWindow.setIgnoreMouseEvents(true);
    return;
  }
  // 截图隐身期间一律保持穿透：渲染端因 hover 取消穿透会让隐形窗口拦截截图工具的框选
  if (ghostActive) {
    mainWindow.setIgnoreMouseEvents(true, { forward: true });
    return;
  }
  mainWindow.setIgnoreMouseEvents(Boolean(ignore), { forward: true });
});

ipcMain.handle('island:set-locked', (_, locked) => {
  applyLockState(locked, false);
  return store.settings.locked;
});

// Native cursor-tracked window drag (zero jitter, zero bounce for both pill & expanded panel)
ipcMain.on('island:drag-start', (_, info) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (ghostActive) return;
  if (dragInterval) clearInterval(dragInterval);

  const startCursor = screen.getCursorScreenPoint();
  const [startWinX, startWinY] = mainWindow.getPosition();
  const dragDir = store.settings.expandDir === 'up' ? 'up' : 'down';
  const dragHeight = info && Number(info.height) > 0 ? Number(info.height) : getCurrentPillHeight();

  dragInterval = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      clearInterval(dragInterval);
      dragInterval = null;
      return;
    }
    const cur = screen.getCursorScreenPoint();
    const rawX = startWinX + (cur.x - startCursor.x);
    const rawY = startWinY + (cur.y - startCursor.y);
    const next = clampPositionForDrag(rawX, rawY, dragDir, dragHeight);
    mainWindow.setPosition(next.x, next.y, false);
  }, 12);
});

ipcMain.on('island:drag-end', (_, info) => {
  if (dragInterval) {
    clearInterval(dragInterval);
    dragInterval = null;
  }
  if (!mainWindow || mainWindow.isDestroyed()) return;
  // 拖拽移动窗口同样会重建分层，结束后重新武装转发
  reassertMouseMode();
  const [finalX, finalY] = mainWindow.getPosition();
  const isExpanded = Boolean(info && info.expanded);

  // CRITICAL: When dragging an expanded panel, NEVER flip expandDir or shift winY on release!
  // Keeping [finalX, finalY] verbatim eliminates all bounce/jumping; direction reconciles cleanly on collapse.
  if (isExpanded) {
    store.settings.posX = finalX;
    store.settings.posY = finalY;
    writeStore(store);
    return;
  }

  const curDir = store.settings.expandDir === 'up' ? 'up' : 'down';
  const reconciled = reconcilePositionAndDirection(finalX, finalY, curDir);

  store.settings.posX = reconciled.x;
  store.settings.posY = reconciled.y;
  store.settings.expandDir = reconciled.expandDir;
  writeStore(store);

  if (reconciled.changed) {
    mainWindow.setPosition(reconciled.x, reconciled.y, false);
    mainWindow.webContents.send('tray:action', 'settings-updated');
  }
});

// Reconcile expand direction cleanly after an expanded panel collapses back to pill
ipcMain.handle('island:sync-expand-dir', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return store.settings.expandDir || 'down';
  const [curX, curY] = mainWindow.getPosition();
  const curDir = store.settings.expandDir === 'up' ? 'up' : 'down';
  const reconciled = reconcilePositionAndDirection(curX, curY, curDir);
  if (reconciled.changed) {
    store.settings.posX = reconciled.x;
    store.settings.posY = reconciled.y;
    store.settings.expandDir = reconciled.expandDir;
    writeStore(store);
    mainWindow.setPosition(reconciled.x, reconciled.y, false);
  }
  return reconciled.expandDir;
});

ipcMain.handle('island:reset-position', () => {
  store.settings.posX = null;
  store.settings.posY = null;
  store.settings.expandDir = 'down';
  store.settings.topMargin = 12;
  writeStore(store);
  if (mainWindow && !mainWindow.isDestroyed()) {
    const pos = getInitialPosition();
    mainWindow.setPosition(pos.x, pos.y);
  }
  return store.settings;
});

ipcMain.handle('state:load', () => {
  store = readStore();
  // Sync actual Windows startup status (must pass same path & args used in setLoginItemSettings)
  try {
    const login = app.getLoginItemSettings(getLoginItemBase());
    store.settings.autoStart = Boolean(login.openAtLogin);
  } catch {
    // Ignore
  }
  return {
    ...store,
    paths: { ...pathConfig, ...getPathMeta() },
    weather: latestWeather,
    system: latestSystemPayload,
    lyrics: {
      trackKey: lastFetchedTrackKey,
      lines: lyricsCache.get(lastFetchedTrackKey) || []
    }
  };
});

ipcMain.handle('state:save', (_, partial) => {
  try {
    const prevTheme = store.settings.theme;
    const prevCity = store.settings.weatherCity;
    const prevNotifyTray = store.settings.notifyTray;
    if (partial.tasks) store.tasks = partial.tasks;
    if (partial.settings) store.settings = { ...store.settings, ...partial.settings };
    if (partial.shelf) store.shelf = normalizeShelfItems(partial.shelf);
    if (partial.clipHistory) store.clipHistory = partial.clipHistory;
    if (partial.quickApps) store.quickApps = partial.quickApps;
    if (partial.notes) store.notes = partial.notes;
    if (partial.countdowns) store.countdowns = partial.countdowns;
    if (partial.snippets) store.snippets = partial.snippets;
    if (partial.checkins) store.checkins = partial.checkins;
    if (partial.markets) store.markets = partial.markets;
    if (partial.pinnedClips) store.pinnedClips = partial.pinnedClips;
    if (partial.habits) store.habits = partial.habits;
    if (typeof partial.lastResetDate === 'string') store.lastResetDate = partial.lastResetDate;
    writeStore(store);
    if (store.settings.theme !== prevTheme) {
      updateTrayIcon(store.settings.theme);
      rebuildTrayMenu();
    }
    if (!store.settings.hideOnFullscreen && hiddenByFullscreen) {
      handleFullscreenAutoHide(false);
    }
    if (store.settings.weatherCity !== prevCity) {
      fetchWeatherNow(store.settings.weatherCity);
    }
    if (store.settings.notifyTray !== prevNotifyTray) {
      sendBridgeCommand('trayblink:' + (store.settings.notifyTray ? 1 : 0));
    }
    return { ok: true, store, writeError: lastStoreWriteError };
  } catch (err) {
    console.error('[state:save] failed:', err);
    return { ok: false, error: String(err && err.message ? err.message : err).slice(0, 200) };
  }
});

ipcMain.handle('app:set-autostart', (_, enabled) => {
  const flag = Boolean(enabled);
  store.settings.autoStart = flag;
  writeStore(store);
  try {
    app.setLoginItemSettings({
      openAtLogin: flag,
      ...getLoginItemBase()
    });
  } catch (err) {
    console.error('Failed to set autostart:', err);
  }
  return flag;
});

ipcMain.on('app:quit', () => {
  app.isQuitting = true;
  app.quit();
});

ipcMain.on('bridge:command', (_, cmd) => {
  sendBridgeCommand(cmd);
});

// 程序自己写剪贴板后必须同步轮询基线，否则 1.2s 后的 clipboard watcher 会把这次
// “内部复制”当成用户新复制的内容：图片会再次触发 screenshot:captured 被存一份到
// 中转站（截图_xxx.png），文本/图片也会在剪贴板历史里多出一条重复项。
function syncClipboardBaseline() {
  try {
    lastClipText = (clipboard.readText() || '').trim();
    const img = clipboard.readImage();
    if (img && !img.isEmpty()) {
      const sz = img.getSize();
      const buf = img.toPNG();
      lastClipImageHash = `${sz.width}x${sz.height}:${crypto.createHash('md5').update(buf.subarray(0, 4096)).digest('hex')}:${buf.length}`;
    } else {
      lastClipImageHash = '';
    }
  } catch { }
}

ipcMain.handle('clipboard:write', (_, text) => {
  clipboard.writeText(String(text || ''));
  syncClipboardBaseline();
  return true;
});

ipcMain.handle('clipboard:read', () => {
  return clipboard.readText() || '';
});

ipcMain.handle('shell:open-path', async (_, targetPath) => {
  if (!targetPath) return false;
  const err = await shell.openPath(targetPath);
  return !err;
});

ipcMain.handle('shell:reveal', (_, targetPath) => {
  if (!targetPath) return false;
  shell.showItemInFolder(targetPath);
  return true;
});

// Helper so native Windows dialogs always appear above the top-floating Dynamic Island
async function withDialogOnTop(fn) {
  const hasWin = mainWindow && !mainWindow.isDestroyed();
  isNativeDialogOpen = true;
  if (hasWin) mainWindow.setAlwaysOnTop(false);
  try {
    return await fn();
  } finally {
    isNativeDialogOpen = false;
    if (hasWin && !mainWindow.isDestroyed() && !screenshotTopmostSuspended) {
      mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    }
  }
}

// Copy dropped file safely into configured Shelf directory (preserves files even if originals move)
ipcMain.handle('shelf:store-file', (_, sourcePath) => {
  try {
    if (!sourcePath || !fs.existsSync(sourcePath)) return null;
    const stat = fs.statSync(sourcePath);
    const baseName = path.basename(sourcePath);
    if (stat.isDirectory()) {
      return { label: baseName, value: sourcePath, copied: false };
    }
    const targetDir = pathConfig.shelfDir || path.join(USER_ROOT, 'shelf');
    ensureDir(targetDir);

    // Avoid re-copying if already inside shelfDir
    if (path.resolve(path.dirname(sourcePath)).toLowerCase() === path.resolve(targetDir).toLowerCase()) {
      return { label: baseName, value: sourcePath, copied: false };
    }

    const ext = path.extname(baseName);
    const stem = path.basename(baseName, ext);
    let destPath = path.join(targetDir, baseName);
    let idx = 1;
    while (fs.existsSync(destPath)) {
      destPath = path.join(targetDir, `${stem} (${idx})${ext}`);
      idx += 1;
    }
    fs.copyFileSync(sourcePath, destPath);
    return { label: path.basename(destPath), value: destPath, copied: true };
  } catch (err) {
    console.error('Failed to copy file to shelfDir:', err);
    return { label: path.basename(sourcePath || ''), value: sourcePath, copied: false };
  }
});

ipcMain.handle('shelf:choose-dir', async () => {
  const res = await withDialogOnTop(() =>
    dialog.showOpenDialog({
      title: '选择灵动中转站文件保存路径',
      defaultPath: pathConfig.shelfDir,
      properties: ['openDirectory', 'createDirectory']
    })
  );
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
    return { canceled: true, paths: { ...pathConfig, ...getPathMeta() } };
  }
  pathConfig.shelfDir = res.filePaths[0];
  ensureDir(pathConfig.shelfDir);
  writePathConfig(pathConfig);
  return { canceled: false, paths: { ...pathConfig, ...getPathMeta() } };
});

ipcMain.handle('shelf:open-dir', async () => {
  const dir = pathConfig.shelfDir || path.join(USER_ROOT, 'shelf');
  ensureDir(dir);
  await shell.openPath(dir);
  return true;
});

// Native OS file drag-out from Shelf directly into WeChat, Desktop, Browser, or PPT
ipcMain.on('shelf:start-drag', async (event, filePath) => {
  try {
    if (!filePath || !fs.existsSync(filePath)) return;
    let dragIcon = null;
    const ext = path.extname(filePath).toLowerCase();
    if (['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif'].includes(ext)) {
      const img = nativeImage.createFromPath(filePath);
      if (!img.isEmpty()) {
        dragIcon = img.resize({ width: 48, height: 48, quality: 'good' });
      }
    }
    if (!dragIcon || dragIcon.isEmpty()) {
      try {
        dragIcon = await app.getFileIcon(filePath, { size: 'normal' });
      } catch { }
    }
    if (!dragIcon || dragIcon.isEmpty()) {
      dragIcon = createTrayIcon(store.settings.theme || 'dark');
    }
    event.sender.startDrag({
      file: filePath,
      icon: dragIcon
    });
  } catch (err) {
    console.error('Failed to start native file drag:', err);
  }
});

ipcMain.handle('data:choose-dir', async () => {
  const res = await withDialogOnTop(() =>
    dialog.showOpenDialog({
      title: '选择灵动岛数据保存路径（自动迁移 data.json）',
      defaultPath: pathConfig.dataDir,
      properties: ['openDirectory', 'createDirectory']
    })
  );
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
    return { canceled: true, paths: { ...pathConfig, ...getPathMeta() } };
  }

  const nextDir = res.filePaths[0];
  if (path.resolve(nextDir).toLowerCase() === path.resolve(pathConfig.dataDir).toLowerCase()) {
    return { canceled: true, paths: { ...pathConfig, ...getPathMeta() } };
  }

  const targetDataFile = path.join(nextDir, 'data.json');
  let mode = 'migrate'; // 'migrate' = write current store to new dir, 'load' = use existing file in new dir

  if (fs.existsSync(targetDataFile)) {
    const choice = await withDialogOnTop(() =>
      dialog.showMessageBox({
        type: 'question',
        title: '发现已有数据文件',
        message: '目标文件夹中已存在 data.json 数据文件',
        detail: '请选择要加载目标文件夹中的已有数据，还是用当前数据覆盖迁移到该路径：',
        buttons: ['加载已有数据', '用当前数据覆盖迁移', '取消'],
        defaultId: 0,
        cancelId: 2
      })
    );
    if (choice.response === 2) {
      return { canceled: true, paths: { ...pathConfig, ...getPathMeta() } };
    }
    mode = choice.response === 0 ? 'load' : 'migrate';
  }

  pathConfig.dataDir = nextDir;
  ensureDir(nextDir);
  writePathConfig(pathConfig);

  if (mode === 'load') {
    store = readStore();
    updateTrayIcon(store.settings.theme || 'dark');
  } else {
    writeStore(store);
  }

  return {
    canceled: false,
    mode,
    paths: { ...pathConfig, ...getPathMeta() },
    store
  };
});

// 扫描其它位置是否留有历史数据（重装 / 换安装位置后用于"一键迁回"）
ipcMain.handle('data:scan-legacy', () => {
  return { ok: true, candidates: scanLegacyData(), paths: { ...pathConfig, ...getPathMeta() } };
});

// 迁回历史数据：把指定目录设为数据目录并加载其中的 data.json
ipcMain.handle('data:adopt-legacy', async (_, dir) => {
  if (!dir || typeof dir !== 'string') return { ok: false, error: '未指定目录' };
  const file = path.join(dir, 'data.json');
  if (!fs.existsSync(file)) return { ok: false, error: '该目录没有 data.json' };
  try {
    const next = adoptDataDir(dir);
    return { ok: true, store: next, paths: { ...pathConfig, ...getPathMeta() } };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// 一键改回"软件安装目录"（仅当该目录可写时允许，避免又静默回退）
ipcMain.handle('data:use-install-dir', async () => {
  const installDir = USER_ROOT_INFO.installDir;
  if (!installDir) return { ok: false, error: '未识别到安装目录' };
  if (!isDirWritable(installDir)) {
    return {
      ok: false,
      error: '安装目录没有写入权限（通常是装在 C:\\Program Files 下），请改用「更换路径」选一个可写文件夹'
    };
  }
  const target = path.join(installDir, 'data', 'data.json');
  try {
    if (fs.existsSync(target)) {
      const choice = await withDialogOnTop(() =>
        dialog.showMessageBox({
          type: 'question',
          title: '安装目录已有数据文件',
          message: '安装目录中已存在 data.json',
          detail: '请选择加载安装目录中的已有数据，还是把当前数据迁移过去覆盖：',
          buttons: ['加载已有数据', '用当前数据覆盖迁移', '取消'],
          defaultId: 0,
          cancelId: 2
        })
      );
      if (choice.response === 2) return { ok: false, canceled: true };
      pathConfig.dataDir = path.join(installDir, 'data');
      pathConfig.shelfDir = path.join(installDir, 'shelf');
      ensureDir(pathConfig.shelfDir);
      writePathConfig(pathConfig);
      if (choice.response === 0) {
        store = readStore();
        updateTrayIcon(store.settings.theme || 'dark');
      } else {
        writeStore(store);
      }
      return { ok: true, mode: choice.response === 0 ? 'load' : 'migrate', store, paths: { ...pathConfig, ...getPathMeta() } };
    }
    pathConfig.dataDir = path.join(installDir, 'data');
    pathConfig.shelfDir = path.join(installDir, 'shelf');
    ensureDir(pathConfig.shelfDir);
    writePathConfig(pathConfig);
    writeStore(store);
    return { ok: true, mode: 'migrate', store, paths: { ...pathConfig, ...getPathMeta() } };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('data:open-dir', async () => {
  const dir = pathConfig.dataDir || getDefaultDataDir();
  ensureDir(dir);
  await shell.openPath(dir);
  return true;
});

ipcMain.handle('video:choose-dir', async () => {
  const res = await withDialogOnTop(() =>
    dialog.showOpenDialog({
      title: '选择视频库存放路径（导入的视频将自动归类复制到此目录）',
      defaultPath: pathConfig.videoDir || getDefaultVideoDir(),
      properties: ['openDirectory', 'createDirectory']
    })
  );
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
    return { canceled: true, paths: { ...pathConfig, ...getPathMeta() } };
  }
  pathConfig.videoDir = res.filePaths[0];
  ensureDir(pathConfig.videoDir);
  writePathConfig(pathConfig);
  return { canceled: false, paths: { ...pathConfig, ...getPathMeta() } };
});

ipcMain.handle('video:open-dir', async () => {
  const dir = pathConfig.videoDir || getDefaultVideoDir();
  ensureDir(dir);
  await shell.openPath(dir);
  return true;
});

function resolveVideoSourceOnDisk(v) {
  let srcPath = String((v && v.source) || '');
  if (srcPath && fs.existsSync(srcPath)) return srcPath;
  const vidRoot = pathConfig.videoDir || getDefaultVideoDir();
  const fname = (v && v.fileName) || (srcPath ? path.basename(srcPath) : '');
  if (fname && fs.existsSync(vidRoot)) {
    const direct = path.join(vidRoot, fname);
    if (fs.existsSync(direct)) return direct;
    try {
      for (const entry of fs.readdirSync(vidRoot, { withFileTypes: true })) {
        if (entry.isDirectory() && !entry.name.startsWith('.')) {
          const cand = path.join(vidRoot, entry.name, fname);
          if (fs.existsSync(cand)) return cand;
        }
      }
    } catch {}
  }
  return '';
}

function runZipManifestScript(mode, payloadObj, timeoutMs = 180000) {
  return new Promise((resolve) => {
    const tmpDir = os.tmpdir();
    const token = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const manifestPath = path.join(tmpDir, `island_zip_${token}.json`);
    try {
      fs.writeFileSync(manifestPath, JSON.stringify(payloadObj), 'utf8');
    } catch (err) {
      return resolve({ ok: false, error: err.message });
    }
    const ps = mode === 'create'
      ? `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$m = Get-Content -LiteralPath '${manifestPath.replace(/'/g, "''")}' -Raw -Encoding UTF8 | ConvertFrom-Json
if (Test-Path -LiteralPath $m.zipPath) { Remove-Item -LiteralPath $m.zipPath -Force }
$zip = [System.IO.Compression.ZipFile]::Open($m.zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
try {
  $mediaExts = @('.mp4','.mkv','.mov','.webm','.avi','.m4v','.jpg','.jpeg','.png','.webp','.mp3','.wav')
  foreach ($f in $m.files) {
    if (-not (Test-Path -LiteralPath $f.src)) { continue }
    $ext = [System.IO.Path]::GetExtension($f.src).ToLowerInvariant()
    $lvl = if ($mediaExts -contains $ext) { [System.IO.Compression.CompressionLevel]::NoCompression } else { [System.IO.Compression.CompressionLevel]::Optimal }
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.src, $f.entry, $lvl) | Out-Null
  }
} finally {
  $zip.Dispose()
}
Write-Output 'OK'
`
      : `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$m = Get-Content -LiteralPath '${manifestPath.replace(/'/g, "''")}' -Raw -Encoding UTF8 | ConvertFrom-Json
$zip = [System.IO.Compression.ZipFile]::OpenRead($m.zipPath)
$vidCount = 0
$shelfCount = 0
$hasBackup = $false
try {
  foreach ($entry in $zip.Entries) {
    $norm = ($entry.FullName -replace '\\\\','/').TrimStart('/')
    if (-not $norm -or $norm.EndsWith('/')) { continue }
    if ($norm -eq 'backup.json') {
      [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $m.backupOut, $true)
      $hasBackup = $true
    } elseif ($norm.StartsWith('videos/')) {
      $rel = $norm.Substring(7)
      if (($rel -split '/') -contains '..') { continue }
      $dest = Join-Path $m.videoDir ($rel -replace '/','\\')
      $parent = Split-Path -Parent $dest
      if ($parent -and -not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
      [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $dest, $true)
      if (-not $rel.StartsWith('.thumbs/')) { $vidCount++ }
    } elseif ($norm.StartsWith('shelf/')) {
      $rel = $norm.Substring(6)
      if (($rel -split '/') -contains '..') { continue }
      if (-not $m.shelfDir) { continue }
      $dest = Join-Path $m.shelfDir ($rel -replace '/','\\')
      $parent = Split-Path -Parent $dest
      if ($parent -and -not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
      [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $dest, $true)
      $shelfCount++
    }
  }
} finally {
  $zip.Dispose()
}
if (-not $hasBackup) { throw '压缩包内未找到 backup.json 数据文件' }
Write-Output ("OK:" + $vidCount + ":" + $shelfCount)
`;
    const encoded = Buffer.from(ps, 'utf16le').toString('base64');
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      { windowsHide: true, timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout, stderr) => {
        try { fs.unlinkSync(manifestPath); } catch {}
        if (err) {
          return resolve({ ok: false, error: (stderr || err.message || 'ZIP 操作失败').trim() });
        }
        resolve({ ok: true, stdout: String(stdout || '').trim() });
      }
    );
  });
}

ipcMain.handle('data:export', async () => {
  const today = getLocalDateKey();
  const res = await withDialogOnTop(() =>
    dialog.showSaveDialog({
      title: '导出灵动岛完整迁移压缩包（含视频原文件、便签、投资与所有数据）',
      defaultPath: path.join(pathConfig.dataDir || getDefaultDataDir(), `灵动岛完整备份_${today}.zip`),
      filters: [
        { name: '灵动岛完整迁移包 (*.zip)', extensions: ['zip'] },
        { name: '轻量数据备份 (*.json)', extensions: ['json'] }
      ]
    })
  );
  if (res.canceled || !res.filePath) {
    return { ok: false, canceled: true };
  }

  try {
    const studyCopy = JSON.parse(JSON.stringify(store.study || getLocalStudyDefaults()));
    const isZip = res.filePath.toLowerCase().endsWith('.zip');
    const vidRoot = pathConfig.videoDir || getDefaultVideoDir();
    const filesToZip = [];
    const seenEntries = new Set();

    if (isZip && Array.isArray(studyCopy.videos)) {
      const extSyncPath = getStudySyncFilePath();
      const extThumbDir = extSyncPath ? path.join(path.dirname(path.dirname(extSyncPath)), 'videos', '.thumbs') : '';
      const customThumbDir = path.join(vidRoot, '.thumbs');

      studyCopy.videos = studyCopy.videos.map((v) => {
        const cleanV = { ...v };
        delete cleanV.thumbUrl;
        const diskPath = resolveVideoSourceOnDisk(cleanV);
        if (diskPath) {
          let rel = '';
          const normRoot = path.resolve(vidRoot).toLowerCase();
          const normDisk = path.resolve(diskPath).toLowerCase();
          if (normDisk.startsWith(normRoot + path.sep)) {
            rel = path.relative(vidRoot, diskPath).replace(/\\/g, '/');
          } else {
            const safeTag = String((Array.isArray(cleanV.tags) && cleanV.tags[0]) || '学习视频').replace(/[<>:"/\\|?*]/g, '_').trim() || '学习视频';
            rel = `${safeTag}/${path.basename(diskPath)}`;
          }
          const entryName = `videos/${rel}`;
          if (!seenEntries.has(entryName.toLowerCase())) {
            seenEntries.add(entryName.toLowerCase());
            filesToZip.push({ src: diskPath, entry: entryName });
          }
          cleanV._zipRelPath = rel;
        }
        if (cleanV.id) {
          const tp1 = path.join(customThumbDir, `${cleanV.id}.jpg`);
          const tp2 = extThumbDir ? path.join(extThumbDir, `${cleanV.id}.jpg`) : '';
          const thHit = fs.existsSync(tp1) ? tp1 : (tp2 && fs.existsSync(tp2) ? tp2 : '');
          if (thHit) {
            const tEntry = `videos/.thumbs/${cleanV.id}.jpg`;
            if (!seenEntries.has(tEntry.toLowerCase())) {
              seenEntries.add(tEntry.toLowerCase());
              filesToZip.push({ src: thHit, entry: tEntry });
            }
          }
        }
        return cleanV;
      });
    }

    // 中转站里的本地文件也要一起打包，否则迁移后只剩一条指向旧路径的死链接
    let shelfCopy = Array.isArray(store.shelf) ? JSON.parse(JSON.stringify(store.shelf)) : [];
    let shelfFilesCount = 0;
    if (isZip) {
      const usedNames = new Set();
      shelfCopy = shelfCopy.map((item) => {
        // 兼容早期语音备忘条目（只有 name/path、没有 type/value）
        const isFileEntry = item && (item.type === 'file' || (item.type === undefined && item.path));
        const rawPath = item && (item.value || item.path);
        if (!isFileEntry || !rawPath) return item;
        const diskPath = String(rawPath);
        if (!fs.existsSync(diskPath)) return item;
        let base = path.basename(diskPath);
        let rel = base;
        let n = 1;
        while (usedNames.has(rel.toLowerCase())) {
          const ext = path.extname(base);
          const stem = base.slice(0, base.length - ext.length);
          rel = `${stem}_${n}${ext}`;
          n += 1;
        }
        usedNames.add(rel.toLowerCase());
        const entryName = `shelf/${rel}`;
        if (!seenEntries.has(entryName.toLowerCase())) {
          seenEntries.add(entryName.toLowerCase());
          filesToZip.push({ src: diskPath, entry: entryName });
          shelfFilesCount += 1;
        }
        return { ...item, _zipRelPath: rel };
      });
    }

    const bundle = {
      app: 'desktop-dynamic-island',
      version: '2.0',
      exportedAt: new Date().toISOString(),
      tasks: store.tasks,
      settings: store.settings,
      shelf: shelfCopy,
      clipHistory: store.clipHistory,
      quickApps: store.quickApps,
      notes: store.notes,
      countdowns: store.countdowns,
      checkins: store.checkins,
      markets: store.markets,
      habits: store.habits,
      pinnedClips: store.pinnedClips,
      snippets: store.snippets || [],
      study: studyCopy,
      lastResetDate: store.lastResetDate || today
    };

    if (!isZip) {
      fs.writeFileSync(res.filePath, JSON.stringify(bundle, null, 2), 'utf-8');
      return { ok: true, filePath: res.filePath, isZip: false, videoFilesCount: 0, shelfFilesCount: 0 };
    }

    const tmpJson = path.join(os.tmpdir(), `island_backup_${Date.now()}.json`);
    fs.writeFileSync(tmpJson, JSON.stringify(bundle, null, 2), 'utf-8');
    filesToZip.unshift({ src: tmpJson, entry: 'backup.json' });

    const zipRes = await runZipManifestScript('create', { zipPath: res.filePath, files: filesToZip });
    try { fs.unlinkSync(tmpJson); } catch {}
    if (!zipRes.ok) {
      return { ok: false, error: zipRes.error || '压缩包打包失败' };
    }
    const videoFilesCount = filesToZip.filter((f) => f.entry.startsWith('videos/') && !f.entry.startsWith('videos/.thumbs/')).length;
    return { ok: true, filePath: res.filePath, isZip: true, videoFilesCount, shelfFilesCount };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('data:import', async () => {
  const res = await withDialogOnTop(() =>
    dialog.showOpenDialog({
      title: '选择要导入迁移的灵动岛备份包（支持 .zip 完整包或 .json）',
      defaultPath: pathConfig.dataDir || getDefaultDataDir(),
      filters: [
        { name: '灵动岛备份包 (*.zip, *.json)', extensions: ['zip', 'json'] },
        { name: '完整迁移压缩包 (*.zip)', extensions: ['zip'] },
        { name: 'JSON 备份文件 (*.json)', extensions: ['json'] }
      ],
      properties: ['openFile']
    })
  );
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) {
    return { ok: false, canceled: true };
  }

  const pickedPath = res.filePaths[0];
  const isZip = pickedPath.toLowerCase().endsWith('.zip');
  let tmpBackupJson = '';

  try {
    let raw = '';
    let restoredVideos = 0;
    let restoredShelf = 0;
    const vidRoot = pathConfig.videoDir || getDefaultVideoDir();
    const shelfRoot = pathConfig.shelfDir || path.join(pathConfig.dataDir || getDefaultDataDir(), 'shelf');

    if (isZip) {
      ensureDir(vidRoot);
      ensureDir(shelfRoot);
      tmpBackupJson = path.join(os.tmpdir(), `island_restore_${Date.now()}.json`);
      const ex = await runZipManifestScript('extract', {
        zipPath: pickedPath,
        backupOut: tmpBackupJson,
        videoDir: vidRoot,
        shelfDir: shelfRoot
      });
      if (!ex.ok) {
        return { ok: false, error: ex.error || '压缩包解压失败' };
      }
      const m = /^OK:(\d+)(?::(\d+))?/.exec(ex.stdout || '');
      if (m) {
        restoredVideos = Number(m[1]) || 0;
        restoredShelf = Number(m[2]) || 0;
      }
      raw = fs.readFileSync(tmpBackupJson, 'utf-8');
    } else {
      raw = fs.readFileSync(pickedPath, 'utf-8');
    }

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || (!Array.isArray(parsed.tasks) && !parsed.settings && !parsed.checkins && !parsed.study)) {
      return { ok: false, error: '无效的灵动岛数据备份文件' };
    }

    let nextStudy = parsed.study && typeof parsed.study === 'object' ? parsed.study : store.study;
    if (isZip && nextStudy && Array.isArray(nextStudy.videos)) {
      nextStudy = {
        ...nextStudy,
        videos: nextStudy.videos.map((v) => {
          const copy = { ...v };
          if (copy._zipRelPath) {
            const relWin = String(copy._zipRelPath).replace(/\//g, path.sep);
            const targetFile = path.join(vidRoot, relWin);
            if (fs.existsSync(targetFile)) {
              copy.source = targetFile;
              copy.fileName = path.basename(targetFile);
            }
            delete copy._zipRelPath;
          }
          return copy;
        })
      };
    }

    // 中转站条目：把打包时记录的相对路径改写成本机中转站目录里的真实路径
    let nextShelf = Array.isArray(parsed.shelf) ? parsed.shelf : store.shelf;
    if (isZip && Array.isArray(nextShelf)) {
      nextShelf = nextShelf.map((item) => {
        if (!item || !item._zipRelPath) return item;
        const copy = { ...item };
        const relWin = String(copy._zipRelPath).replace(/\//g, path.sep);
        const targetFile = path.join(shelfRoot, relWin);
        if (fs.existsSync(targetFile)) copy.value = targetFile;
        delete copy._zipRelPath;
        return copy;
      });
    }
    nextShelf = normalizeShelfItems(nextShelf);

    store = {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : store.tasks,
      settings: { ...DEFAULT_DATA.settings, ...(parsed.settings || {}) },
      shelf: nextShelf,
      clipHistory: Array.isArray(parsed.clipHistory) ? parsed.clipHistory : store.clipHistory,
      quickApps: Array.isArray(parsed.quickApps) ? parsed.quickApps : store.quickApps,
      notes: Array.isArray(parsed.notes) ? parsed.notes : store.notes,
      countdowns: Array.isArray(parsed.countdowns) ? parsed.countdowns : store.countdowns,
      checkins: parsed.checkins && typeof parsed.checkins === 'object' ? parsed.checkins : store.checkins,
      markets: parsed.markets && typeof parsed.markets === 'object' ? parsed.markets : store.markets,
      habits: parsed.habits && typeof parsed.habits === 'object' ? parsed.habits : store.habits,
      pinnedClips: Array.isArray(parsed.pinnedClips) ? parsed.pinnedClips : store.pinnedClips,
      snippets: Array.isArray(parsed.snippets) ? parsed.snippets : (store.snippets || []),
      study: nextStudy,
      lastResetDate: typeof parsed.lastResetDate === 'string' ? parsed.lastResetDate : getLocalDateKey()
    };
    applyDailyRepeatReset(store);
    writeStore(store);
    if (parsed.study && typeof parsed.study === 'object') {
      syncStudyToExternal(store.study);
    }
    updateTrayIcon(store.settings.theme || 'dark');
    return { ok: true, store, isZip, restoredVideos, restoredShelf };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    if (tmpBackupJson) {
      try { fs.unlinkSync(tmpBackupJson); } catch {}
    }
  }
});

// Export Weekly / Monthly Work Check-in Report as Markdown or Excel-ready UTF-8 BOM CSV
ipcMain.handle('data:export-report', async (_, { format = 'md', range = 'month', year, month }) => {
  const now = new Date();
  const y = Number(year) || now.getFullYear();
  const m = Number(month) || (now.getMonth() + 1);
  const ymStr = `${y}-${String(m).padStart(2, '0')}`;
  const isCsv = format === 'csv';
  const rangeLabel = range === 'week' ? '近7天周报' : `${ymStr}月报`;

  const res = await withDialogOnTop(() =>
    dialog.showSaveDialog({
      title: `导出工作打卡${rangeLabel}`,
      defaultPath: path.join(pathConfig.dataDir || getDefaultDataDir(), `灵动岛工作${rangeLabel}.${isCsv ? 'csv' : 'md'}`),
      filters: isCsv
        ? [{ name: 'Excel 表格 (CSV)', extensions: ['csv'] }]
        : [{ name: 'Markdown 文档', extensions: ['md'] }]
    })
  );
  if (res.canceled || !res.filePath) return { ok: false, canceled: true };

  try {
    const targetKeys = [];
    if (range === 'week') {
      for (let i = 6; i >= 0; i -= 1) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        targetKeys.push(getLocalDateKey(d));
      }
    } else {
      const daysInMonth = new Date(y, m, 0).getDate();
      for (let day = 1; day <= daysInMonth; day += 1) {
        targetKeys.push(`${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
      }
    }

    const rows = [];
    for (const k of targetKeys) {
      const entry = store.checkins && store.checkins[k];
      if (entry && Array.isArray(entry.records)) {
        for (const r of entry.records) {
          rows.push({ date: k, ...r });
        }
      }
    }

    if (isCsv) {
      const esc = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
      const lines = ['日期,完成时间,分类,任务内容,备注,是否每日循环'];
      rows.forEach((r) => {
        lines.push([
          esc(r.date),
          esc(r.time || ''),
          esc(r.category || '工作'),
          esc(r.title || ''),
          esc(r.note || ''),
          esc(r.dailyRepeat ? '是' : '否')
        ].join(','));
      });
      // Prepend UTF-8 BOM so Microsoft Excel opens Chinese cleanly without garbled text!
      fs.writeFileSync(res.filePath, '\uFEFF' + lines.join('\r\n'), 'utf-8');
    } else {
      const lines = [`# 灵动岛工作打卡${rangeLabel}`, '', `> 共完成 **${rows.length}** 项工作记录`, ''];
      const grouped = new Map();
      rows.forEach((r) => {
        if (!grouped.has(r.date)) grouped.set(r.date, []);
        grouped.get(r.date).push(r);
      });
      if (grouped.size === 0) {
        lines.push('暂无打卡记录。');
      } else {
        for (const [dateKey, list] of grouped.entries()) {
          lines.push(`## ${dateKey}（${list.length}项）`);
          list.forEach((r, i) => {
            const noteStr = r.note ? ` — ${r.note}` : '';
            const repStr = r.dailyRepeat ? ' `每日循环`' : '';
            lines.push(`${i + 1}. **[${r.category || '工作'}]** ${r.title}${noteStr}${repStr} \`${r.time || ''}\``);
          });
          lines.push('');
        }
      }
      fs.writeFileSync(res.filePath, lines.join('\n'), 'utf-8');
    }
    return { ok: true, filePath: res.filePath, count: rows.length };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Weather refresh IPC
ipcMain.handle('weather:refresh', async (_, city) => {
  return await fetchWeatherNow(city);
});

// Save captured screenshot PNG straight into Shelf directory
ipcMain.handle('screenshot:save-to-shelf', () => {
  try {
    if (!pendingScreenshotPng) {
      const img = clipboard.readImage();
      if (!img || img.isEmpty()) return { ok: false };
      pendingScreenshotPng = img.toPNG();
    }
    const targetDir = path.join(pathConfig.shelfDir || path.join(USER_ROOT, 'shelf'), 'screenshots');
    ensureDir(targetDir);
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`;
    const filename = `截图_${stamp}.png`;
    const filePath = path.join(targetDir, filename);
    fs.writeFileSync(filePath, pendingScreenshotPng);
    return { ok: true, label: filename, value: filePath };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Quick Launcher IPCs
const launcherIconCache = new Map();
async function resolveLauncherIcons(targets) {
  const list = Array.isArray(targets) ? targets : [targets];
  const keys = [...new Set(list.map((t) => String(t || '').trim()).filter((t) => t && !/^https?:\/\//i.test(t)))];
  const result = {};
  const missing = [];
  for (const key of keys) {
    if (launcherIconCache.has(key)) {
      result[key] = launcherIconCache.get(key);
    } else if (fs.existsSync(key)) {
      result[key] = '';
      missing.push(key);
    } else {
      launcherIconCache.set(key, '');
      result[key] = '';
    }
  }
  if (missing.length) {
    // Electron 的 app.getFileIcon 在部分 Windows 环境只返回通用空白图标，
    // 改用 .NET System.Drawing 的 ExtractAssociatedIcon 取真实程序图标。
    const res = await runPsScript('launcher-get-icon', { paths: missing }, 15000, 8 * 1024 * 1024);
    let parsed = [];
    if (res.ok && res.stdout) {
      try {
        const j = JSON.parse(res.stdout);
        parsed = Array.isArray(j) ? j : (j ? [j] : []);
      } catch (err) {
        console.error('launcher icon parse failed:', err && err.message);
      }
    }
    for (const item of parsed) {
      if (item && typeof item.path === 'string') {
        const url = typeof item.dataUrl === 'string' ? item.dataUrl : '';
        launcherIconCache.set(item.path, url);
        if (Object.prototype.hasOwnProperty.call(result, item.path)) result[item.path] = url;
      }
    }
  }
  return result;
}

ipcMain.handle('launcher:get-icon', async (_, target) => {
  const map = await resolveLauncherIcons([target]);
  return map[String(target || '').trim()] || '';
});

ipcMain.handle('launcher:get-icons', async (_, targets) => resolveLauncherIcons(targets));

ipcMain.handle('launcher:pick-file', async () => {
  const res = await withDialogOnTop(() =>
    dialog.showOpenDialog({
      title: '选择要添加到快捷启动坞的程序或文件',
      properties: ['openFile']
    })
  );
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) return null;
  const p = res.filePaths[0];
  const iconMap = await resolveLauncherIcons([p]);
  return { name: path.basename(p, path.extname(p)), target: p, type: 'path', icon: iconMap[p] || '' };
});

ipcMain.handle('launcher:pick-folder', async () => {
  const res = await withDialogOnTop(() =>
    dialog.showOpenDialog({
      title: '选择要添加到快捷启动坞的文件夹',
      properties: ['openDirectory']
    })
  );
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) return null;
  const p = res.filePaths[0];
  return { name: path.basename(p) || p, target: p, type: 'path', icon: '' };
});

ipcMain.handle('launcher:open', async (_, item) => {
  if (!item || !item.target) return false;
  try {
    const targets = String(item.target)
      .split(/[;\r\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const t of targets) {
      if (/^https?:\/\//i.test(t)) {
        await shell.openExternal(t);
      } else {
        await shell.openPath(t);
      }
    }
    return targets.length > 0;
  } catch {
    return false;
  }
});

// =========================================================
// LIVE MARKETS (GOLD / FUNDS / STOCKS) — FREE ZERO-KEY APIs
// =========================================================
function normalizeStockCode(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^(sh|sz|bj)\d{6}$/i.test(s)) return s.toLowerCase();
  if (/^(hk|us)[\w.]+$/i.test(s)) return s.slice(0, 2).toLowerCase() + s.slice(2).toUpperCase();
  if (/^\d{6}$/.test(s)) {
    if (s.startsWith('5') || s.startsWith('6') || s.startsWith('9')) return `sh${s}`;
    if (s.startsWith('4') || s.startsWith('8')) return `bj${s}`;
    return `sz${s}`;
  }
  if (/^\d{5}$/.test(s)) return `hk${s}`;
  if (/^[A-Za-z.]{1,8}$/.test(s)) return `us${s.toUpperCase()}`;
  return s;
}

ipcMain.handle('market:minute', async (_, rawCode) => {
  const code = String(rawCode || '').trim();
  try {
    if (!code || code === 'AU0' || code === 'AU9999' || code === 'gold') {
      const r = await safeFetch(
        'https://stock2.finance.sina.com.cn/futures/api/json.php/InnerFuturesNewService.getFewMinLine?symbol=AU0&type=1',
        { headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://finance.sina.com.cn' }, signal: AbortSignal.timeout(4500) }
      );
      if (!r.ok) return null;
      const arr = await r.json();
      if (!Array.isArray(arr) || arr.length === 0) return null;
      const lastDay = String(arr[arr.length - 1].d || '').slice(0, 10);
      const today = arr.filter((it) => String(it.d || '').startsWith(lastDay));
      const prices = today.map((it) => parseFloat(it.c)).filter(Number.isFinite);
      const prev = parseFloat(today[0]?.o);
      return prices.length >= 2 ? { prices, prevClose: Number.isFinite(prev) ? prev : prices[0] } : null;
    }
    const norm = normalizeStockCode(code);
    if (!/^(sh|sz|bj)\d{6}$/.test(norm)) return null;
    const r = await safeFetch(
      `https://web.ifzq.gtimg.cn/appstock/app/minute/query?code=${encodeURIComponent(norm)}`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(4500) }
    );
    if (!r.ok) return null;
    const json = await r.json();
    const dObj = json && json.data && json.data[norm];
    const rows = dObj && dObj.data && dObj.data.data;
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const prices = rows.map((line) => parseFloat(String(line).split(' ')[1])).filter(Number.isFinite);
    const qt = dObj.qt && dObj.qt[norm];
    const prevClose = qt ? parseFloat(qt[4]) : prices[0];
    return prices.length >= 2 ? { prices, prevClose: Number.isFinite(prevClose) ? prevClose : prices[0] } : null;
  } catch {
    return null;
  }
});

ipcMain.handle('market:fetch', async (_, req) => {
  const result = {
    gold: { au9999: null, xau: null },
    funds: {},
    stocks: {},
    updatedAt: Date.now()
  };

  // 1. Gold — Multi-source race (Sina Futures nf_AU0/hf_XAU + Eastmoney dual-host push2/push2delay)
  try {
    const fetchSinaGold = async () => {
      const r = await safeFetch('https://hq.sinajs.cn/list=nf_AU0,hf_XAU', {
        headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://finance.sina.com.cn' },
        signal: AbortSignal.timeout(4000)
      });
      if (!r.ok) return { au: null, xau: null };
      const buf = Buffer.from(await r.arrayBuffer());
      const text = new TextDecoder('gbk').decode(buf);
      let au = null;
      let xau = null;
      for (const line of text.split('\n')) {
        const m = line.match(/hq_str_(\w+)="([^"]*)"/);
        if (!m || !m[2]) continue;
        const f = m[2].split(',');
        if (m[1] === 'nf_AU0') {
          const price = parseFloat(f[8]);
          const prev = parseFloat(f[10]);
          if (Number.isFinite(price) && price > 0) {
            const pct = Number.isFinite(prev) && prev > 0 ? +(((price - prev) / prev) * 100).toFixed(2) : 0;
            au = { code: 'AU0', name: '沪金主力', price: +price.toFixed(2), pct };
          }
        } else if (m[1] === 'hf_XAU') {
          const price = parseFloat(f[0]);
          const prev = parseFloat(f[7]);
          if (Number.isFinite(price) && price > 0) {
            const pct = Number.isFinite(prev) && prev > 0 ? +(((price - prev) / prev) * 100).toFixed(2) : 0;
            xau = { code: 'XAU', name: '国际现货金', price: +price.toFixed(2), pct };
          }
        }
      }
      return { au, xau };
    };

    const fetchEmSingle = async (secid, div) => {
      const hosts = ['https://push2.eastmoney.com', 'https://push2delay.eastmoney.com'];
      const tasks = hosts.map(async (h) => {
        const r = await safeFetch(
          `${h}/api/qt/stock/get?secid=${encodeURIComponent(secid)}&fields=f43,f57,f58,f60,f170`,
          { headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://quote.eastmoney.com/' }, signal: AbortSignal.timeout(3500) }
        );
        if (!r.ok) throw new Error('bad');
        const j = await r.json();
        const d = j && j.data;
        if (!d || typeof d.f43 !== 'number' || d.f43 <= 0) throw new Error('empty');
        return {
          code: d.f57 || secid,
          name: d.f58 || secid,
          price: +(d.f43 / div).toFixed(2),
          pct: typeof d.f170 === 'number' ? +(d.f170 / 100).toFixed(2) : 0
        };
      });
      return await Promise.any(tasks).catch(() => null);
    };

    const [sinaG, emAu, emXau] = await Promise.all([
      fetchSinaGold().catch(() => ({ au: null, xau: null })),
      fetchEmSingle('118.AU9999', 100),
      fetchEmSingle('122.XAU', 100)
    ]);
    result.gold.au9999 = emAu || sinaG.au;
    result.gold.xau = emXau || sinaG.xau;
  } catch { }

  // 2. Funds (Tencent Finance batch Fund API — verified live & zero-key)
  const fundCodes = Array.isArray(req && req.funds)
    ? req.funds.map((c) => String(c || '').trim()).filter((c) => /^\d{6}$/.test(c)).slice(0, 16)
    : [];
  if (fundCodes.length > 0) {
    try {
      const fq = fundCodes.map((c) => `jj${c}`).join(',');
      const r = await safeFetch(`https://qt.gtimg.cn/q=${fq}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });
      if (r.ok) {
        const buf = Buffer.from(await r.arrayBuffer());
        const text = new TextDecoder('gbk').decode(buf);
        text.split(';').forEach((line) => {
          const m = line.match(/v_jj(\d{6})="([^"]+)"/);
          if (!m) return;
          const code = m[1];
          const parts = m[2].split('~');
          if (parts.length < 8) return;
          result.funds[code] = {
            code,
            name: parts[1] || code,
            price: Number(parts[5]) || 0,
            pct: +(Number(parts[7]) || 0).toFixed(2),
            gztime: parts[8] || ''
          };
        });
      }
    } catch { }
  }

  // 3. Stocks & Indices (Tencent Finance GBK batch quote)
  const stockCodes = Array.isArray(req && req.stocks) ? req.stocks.slice(0, 20) : [];
  if (stockCodes.length > 0) {
    try {
      const qList = stockCodes.map(normalizeStockCode).filter(Boolean);
      if (qList.length > 0) {
        const r = await safeFetch(`https://qt.gtimg.cn/q=${qList.join(',')}`, {
          headers: { 'User-Agent': 'Mozilla/5.0' }
        });
        if (r.ok) {
          const buf = Buffer.from(await r.arrayBuffer());
          const text = new TextDecoder('gbk').decode(buf);
          const lines = text.split(';');
          lines.forEach((line) => {
            const m = line.match(/v_([^=]+)="([^"]+)"/);
            if (!m) return;
            const key = m[1].trim();
            const parts = m[2].split('~');
            if (parts.length < 33) return;
            const name = parts[1] || key;
            const price = Number(parts[3]) || 0;
            const pct = Number(parts[32]) || 0;
            result.stocks[key] = { code: key, name, price, pct };
          });
        }
      }
    } catch { }
  }

  return result;
});

// =========================================================
// TOOLBOX & SYSTEM UTILITIES IPCs
// =========================================================
ipcMain.handle('tools:toggle-awake', (_, enable) => {
  try {
    if (enable) {
      if (awakeBlockerId === null || !powerSaveBlocker.isStarted(awakeBlockerId)) {
        awakeBlockerId = powerSaveBlocker.start('prevent-display-sleep');
      }
      return { active: true };
    }
    if (awakeBlockerId !== null && powerSaveBlocker.isStarted(awakeBlockerId)) {
      powerSaveBlocker.stop(awakeBlockerId);
    }
    awakeBlockerId = null;
    return { active: false };
  } catch {
    return { active: false };
  }
});

ipcMain.handle('tools:search-files', async (_, rawQuery) => {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return [];
  const roots = [
    app.getPath('desktop'),
    app.getPath('downloads'),
    app.getPath('documents'),
    pathConfig.shelfDir || path.join(USER_ROOT, 'shelf')
  ].filter((p, idx, arr) => p && arr.indexOf(p) === idx && fs.existsSync(p));

  const hits = [];
  const scanDir = (dir, depth) => {
    if (hits.length >= 16 || depth > 2) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const ent of entries) {
      if (hits.length >= 16) break;
      if (ent.name.startsWith('.') || ent.name === 'node_modules') continue;
      const full = path.join(dir, ent.name);
      if (ent.name.toLowerCase().includes(q)) {
        hits.push({ name: ent.name, path: full, isDir: ent.isDirectory() });
      }
      if (ent.isDirectory() && depth < 1) {
        scanDir(full, depth + 1);
      }
    }
  };
  roots.forEach((r) => scanDir(r, 0));
  return hits;
});

ipcMain.handle('tools:get-network-info', () => {
  const ifaces = os.networkInterfaces();
  const ips = [];
  Object.keys(ifaces).forEach((name) => {
    (ifaces[name] || []).forEach((info) => {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push({ name, address: info.address });
      }
    });
  });
  const upSec = Math.floor(os.uptime());
  const h = Math.floor(upSec / 3600);
  const m = Math.floor((upSec % 3600) / 60);
  let cFreeGb = null;
  try {
    if (typeof fs.statfsSync === 'function') {
      const st = fs.statfsSync('C:\\');
      cFreeGb = +((st.bavail * st.bsize) / (1024 ** 3)).toFixed(1);
    }
  } catch { }
  return {
    ip: ips[0] ? ips[0].address : '未连接',
    iface: ips[0] ? ips[0].name : '',
    allIps: ips,
    hostname: os.hostname(),
    uptime: `${h}h ${m}m`,
    cFreeGb
  };
});

ipcMain.handle('clipboard:clear', () => {
  try {
    clipboard.clear();
    lastClipText = '';
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('tools:save-audio-memo', async (_, payload) => {
  try {
    if (!payload || !payload.base64) return { ok: false };
    const shelfDir = pathConfig.shelfDir || path.join(USER_ROOT, 'shelf');
    ensureDir(shelfDir);
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    const fileName = `语音备忘_${stamp}.webm`;
    const destPath = path.join(shelfDir, fileName);
    fs.writeFileSync(destPath, Buffer.from(payload.base64, 'base64'));
    return { ok: true, name: fileName, path: destPath };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('tools:set-ui-scale', (_, scaleVal) => {
  const sc = [0.9, 1, 1.12, 1.3].includes(Number(scaleVal)) ? Number(scaleVal) : 1;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.setZoomFactor(sc);
  }
  return sc;
});

ipcMain.on('island:hide-window', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    userHiddenManually = true;
    mainWindow.hide();
    syncTrayMenuState();
  }
});

let cachedHardwareInfo = null;
ipcMain.handle('tools:get-hardware-info', async (_, forceRefresh = false) => {
  if (cachedHardwareInfo && !forceRefresh) return cachedHardwareInfo;
  const primary = screen.getPrimaryDisplay();
  const resStr = primary && primary.size ? `${primary.size.width}×${primary.size.height}` : '';
  const res = await runPsScript('tools-get-hardware-info', {}, 10000);
  try {
    const parsed = JSON.parse(res.stdout || '{}');
    if (resStr) {
      parsed.monitor = parsed.monitor ? `${parsed.monitor} (${resStr})` : resStr;
    }
    cachedHardwareInfo = parsed;
    return parsed;
  } catch {
    return null;
  }
});

ipcMain.handle('tools:get-displays', () => {
  const primary = screen.getPrimaryDisplay();
  return screen.getAllDisplays().map((d, idx) => ({
    id: d.id,
    label: d.id === primary.id ? `主屏 (${d.size.width}×${d.size.height})` : `副屏 ${idx + 1} (${d.size.width}×${d.size.height})`,
    isPrimary: d.id === primary.id
  }));
});

ipcMain.handle('tools:move-to-display', (_, displayId) => {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  const target = screen.getAllDisplays().find((d) => String(d.id) === String(displayId)) || screen.getPrimaryDisplay();
  const wa = target.workArea;
  const [w] = mainWindow.getSize();
  const x = Math.round(wa.x + (wa.width - w) / 2);
  const y = wa.y + 8;
  mainWindow.setPosition(x, y, false);
  store.settings.posX = x;
  store.settings.posY = y;
  store.settings.expandDir = 'down';
  store.settings.displayId = target.id;
  writeStore(store);
  return { x, y, expandDir: 'down' };
});


let activeTtsProc = null;

ipcMain.handle('tools:system-action', async (_, action) => {
  try {
    if (action === 'suspend') {
      spawn('rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0'], { detached: true, stdio: 'ignore' }).unref();
      return { ok: true };
    }
    if (action === 'shutdown') {
      spawn('shutdown.exe', ['/s', '/t', '0'], { detached: true, stdio: 'ignore' }).unref();
      return { ok: true };
    }
    if (action === 'sound-settings') {
      shell.openExternal('ms-settings:sound');
      return { ok: true };
    }
    if (action === 'show-desktop') {
      const ps = `(New-Object -ComObject Shell.Application).ToggleDesktop()`;
      await runPsEncoded(ps, 3000);
      return { ok: true };
    }
    if (action === 'empty-recycle') {
      const res = await runPsScript('tools-system-action-2', {}, 10000);
      const hr = parseInt(res.stdout, 10);
      // 0 = emptied successfully, -2147418113 (0x8000FFFF) = already empty
      return { ok: true, wasEmpty: !Number.isNaN(hr) && hr !== 0 };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
});

ipcMain.handle('tools:list-windows', async () => {
  const myPid = process.pid;
  const res = await runPsScript('tools-list-windows', { myPid }, 6000);
  try {
    const parsed = JSON.parse(res.stdout || '[]');
    return Array.isArray(parsed) ? parsed : (parsed ? [parsed] : []);
  } catch {
    return [];
  }
});

ipcMain.handle('tools:toggle-window-pin', async (_, rawHwnd) => {
  const hwndNum = Number(rawHwnd);
  if (!Number.isFinite(hwndNum) || hwndNum <= 0) return { ok: false };
  const res = await runPsScript('tools-toggle-window-pin', { hwndNum }, 5000);
  if (!res.ok || !res.stdout || res.stdout === 'ERR') return { ok: false };
  const parts = res.stdout.split('|');
  return { ok: true, pinned: parts[0] === '1', title: parts.slice(1).join('|') };
});

ipcMain.handle('tools:snap-window', async (_, mode) => {
  const safeMode = ['left', 'right', 'center'].includes(mode) ? mode : 'left';
  const myPid = process.pid;
  const res = await runPsScript('tools-snap-window', { myPid, safeMode }, 6000);
  const title = (res.stdout || '').trim();
  return { ok: Boolean(title), title };
});

ipcMain.handle('tools:get-image-preview', (_, filePath) => {
  try {
    if (!filePath || !fs.existsSync(filePath)) return '';
    if (!/\.(png|jpe?g|gif|webp|bmp)$/i.test(filePath)) return '';
    const img = nativeImage.createFromPath(filePath);
    if (img.isEmpty()) return '';
    const resized = img.resize({ width: 220, quality: 'good' });
    return resized.toDataURL();
  } catch {
    return '';
  }
});

ipcMain.handle('tools:pick-sound', async () => {
  const res = await withDialogOnTop(() => dialog.showOpenDialog(mainWindow, {
    title: '选择自定义提示音 (.mp3 / .wav / .ogg)',
    properties: ['openFile'],
    filters: [{ name: '音频文件', extensions: ['mp3', 'wav', 'ogg', 'm4a'] }]
  }));
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) return null;
  return res.filePaths[0];
});

ipcMain.handle('tools:speak-text', (_, rawText) => {
  try {
    if (activeTtsProc) {
      try { activeTtsProc.kill(); } catch { }
      activeTtsProc = null;
      return { ok: true, stopped: true };
    }
    const safe = String(rawText || '').replace(/[\r\n"'`$]/g, ' ').trim().slice(0, 260);
    if (!safe) return { ok: false };
    const __r = spawnPsScript('tools-speak-text', { text: safe });
    if (!__r.ok || !__r.proc) return { ok: false };
    const proc = __r.proc;
    activeTtsProc = proc;
    proc.on('exit', () => {
      if (activeTtsProc === proc) activeTtsProc = null;
    });
    return { ok: true, stopped: false };
  } catch {
    return { ok: false };
  }
});

ipcMain.handle('tools:save-dataurl-to-shelf', (_, payload) => {
  try {
    if (!payload || !payload.dataUrl) return { ok: false };
    const shelfDir = pathConfig.shelfDir || path.join(USER_ROOT, 'shelf');
    ensureDir(shelfDir);
    const b64 = String(payload.dataUrl).split(',')[1] || '';
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    const prefix = String(payload.prefix || '涂鸦').replace(/[\\/:*?"<>|]/g, '');
    const fileName = `${prefix}_${stamp}.png`;
    const dest = path.join(shelfDir, fileName);
    fs.writeFileSync(dest, Buffer.from(b64, 'base64'));
    return { ok: true, name: fileName, path: dest };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

function runShelfAutoCleanIfEnabled() {
  try {
    const days = Number(store.settings.shelfAutoCleanDays) || 0;
    if (days <= 0) return;
    const cutoff = Date.now() - days * 86400000;
    const before = Array.isArray(store.shelf) ? store.shelf.length : 0;
    if (before === 0) return;
    const shelfRoot = path.resolve(pathConfig.shelfDir || path.join(USER_ROOT, 'shelf'));
    const kept = [];
    store.shelf.forEach((item) => {
      if (!item || typeof item !== 'object') { kept.push(item); return; }
      // 条目结构历史上不统一：文件路径可能是 value（新版）或 path（语音备忘旧版）
      const diskPath = item.type === 'file' ? String(item.value || item.path || '') : '';
      let stamp = Number(item.addedAt) || 0;
      if (!stamp && diskPath) {
        // 老条目没有 addedAt，退回用文件修改时间判断，避免「自动清理」形同虚设
        try { stamp = fs.statSync(diskPath).mtimeMs; } catch { stamp = 0; }
      }
      if (!stamp || stamp >= cutoff) { kept.push(item); return; }
      // 只删灵动岛自己复制进中转站目录的副本；指向外部原文件的条目仅移除记录，绝不删用户原件
      let insideShelf = false;
      if (diskPath) {
        try {
          const resolved = path.resolve(diskPath);
          insideShelf = resolved.toLowerCase().startsWith(shelfRoot.toLowerCase() + path.sep);
        } catch { insideShelf = false; }
      }
      if (insideShelf) {
        try {
          const st = fs.statSync(diskPath);
          if (st.isFile()) fs.unlinkSync(diskPath);
        } catch { }
      } else if (diskPath) {
        // 外部原文件：保留条目，避免误删用户自己的文件
        kept.push(item);
      }
    });
    if (kept.length !== before) {
      store.shelf = kept;
      writeStore(store);
    }
  } catch { }
}

ipcMain.handle('clipboard:write-image', (_, dataUrl) => {
  try {
    if (!dataUrl) return false;
    const img = nativeImage.createFromDataURL(dataUrl);
    if (img.isEmpty()) return false;
    clipboard.writeImage(img);
    // 同步基线，避免 watcher 把这次“点击历史项复制”又当成新截图存入中转站
    syncClipboardBaseline();
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('data:list-snapshots', () => {
  try {
    const snapDir = path.join(pathConfig.dataDir || getDefaultDataDir(), 'snapshots');
    if (!fs.existsSync(snapDir)) return [];
    return fs.readdirSync(snapDir)
      .filter((n) => n.startsWith('snapshot_') && n.endsWith('.json'))
      .sort()
      .reverse()
      .slice(0, 7)
      .map((fileName) => {
        const date = fileName.replace('snapshot_', '').replace('.json', '');
        let taskCount = 0;
        let noteCount = 0;
        let wordCount = 0;
        let insightCount = 0;
        let videoCount = 0;
        try {
          const parsed = JSON.parse(fs.readFileSync(path.join(snapDir, fileName), 'utf8'));
          taskCount = Array.isArray(parsed.tasks) ? parsed.tasks.length : 0;
          noteCount = Array.isArray(parsed.notes) ? parsed.notes.length : 0;
          if (parsed.study && typeof parsed.study === 'object') {
            wordCount = Array.isArray(parsed.study.words) ? parsed.study.words.length : 0;
            insightCount = Array.isArray(parsed.study.insights) ? parsed.study.insights.length : 0;
            videoCount = Array.isArray(parsed.study.videos) ? parsed.study.videos.length : 0;
          }
        } catch { }
        return { fileName, date, taskCount, noteCount, wordCount, insightCount, videoCount };
      });
  } catch {
    return [];
  }
});

// ===== V3 NEW SYSTEM & TOOLBOX IPC HANDLERS =====

// 1. Network Latency Ping (TCP Connect timing to 223.5.5.5:443 / 119.29.29.29:443)
ipcMain.handle('tools:ping-latency', async () => {
  const netMod = require('net');
  const tryConnect = (host, port, timeoutMs = 2500) => new Promise((resolve) => {
    const t0 = Date.now();
    const sock = new netMod.Socket();
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      try { sock.destroy(); } catch { }
      resolve({ ok, ms: Date.now() - t0, host });
    };
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => finish(true));
    sock.once('error', () => finish(false));
    sock.once('timeout', () => finish(false));
    try { sock.connect(port, host); } catch { finish(false); }
  });
  let r = await tryConnect('223.5.5.5', 443, 2200);
  if (!r.ok) r = await tryConnect('119.29.29.29', 443, 2200);
  if (!r.ok) r = await tryConnect('www.baidu.com', 443, 2500);
  return r;
});

// 2. Top 3 CPU & Top 3 RAM Processes
// 2a-0. Scan Installed Apps (for per-app notification switch panel)
ipcMain.handle('notify:scan-apps', async () => {
  const res = await runPsScript('notify-scan-apps', {}, 15000);
  try {
    const raw = JSON.parse(res.stdout || '[]');
    const list = Array.isArray(raw) ? raw : (raw ? [raw] : []);
    return {
      ok: true,
      apps: list
        .filter((a) => a && a.name)
        .map((a) => ({
          name: String(a.name).trim(),
          version: String(a.version || '').trim(),
          publisher: String(a.publisher || '').trim()
        }))
    };
  } catch {
    return { ok: false, apps: [] };
  }
});

ipcMain.handle('tools:top-processes', async () => {
  const res = await runPsScript('tools-top-processes', {}, 6000);
  try {
    return JSON.parse(res.stdout || '{"cpu":[],"ram":[]}');
  } catch {
    return { cpu: [], ram: [] };
  }
});

// 2b. Safely Terminate a Lagging Process by PID (guards critical Windows system processes)
ipcMain.handle('tools:kill-process', async (_, payload = {}) => {
  const pid = parseInt(payload.pid, 10);
  const name = String(payload.name || '').trim();
  const protectedProcs = new Set(['system', 'idle', 'smss', 'csrss', 'wininit', 'services', 'lsass', 'winlogon', 'svchost', 'dwm', 'explorer', '桌面灵动岛']);
  if (!pid || pid <= 4 || pid === process.pid || protectedProcs.has(name.toLowerCase())) {
    return { ok: false, reason: 'protected' };
  }
  const res = await runPsScript('tools-kill-process', { pid }, 4000);
  const ok = String(res.stdout || '').trim() === 'OK';
  return { ok, error: ok ? '' : String(res.stdout || '权限不足或进程已退出') };
});

// 3. Top 5 Large User Files (Downloads, Desktop, Documents, Videos)
ipcMain.handle('tools:top-large-files', async () => {
  const home = os.homedir();
  const dirs = [
    path.join(home, 'Downloads'),
    path.join(home, 'Desktop'),
    path.join(home, 'Documents'),
    path.join(home, 'Videos')
  ].filter((d) => fs.existsSync(d));
  const files = [];
  const walk = (dir, depth) => {
    if (depth > 3 || files.length > 6000) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const ent of entries) {
      if (ent.name.startsWith('.') || ent.name === 'node_modules') continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full, depth + 1);
      } else if (ent.isFile()) {
        try {
          const st = fs.statSync(full);
          if (st.size >= 10 * 1024 * 1024) {
            files.push({ name: ent.name, path: full, sizeBytes: st.size });
          }
        } catch { }
      }
    }
  };
  for (const d of dirs) walk(d, 0);
  files.sort((a, b) => b.sizeBytes - a.sizeBytes);
  const fmtSize = (b) => b >= 1073741824 ? `${(b / 1073741824).toFixed(2)} GB` : `${Math.round(b / 1048576)} MB`;
  return files.slice(0, 5).map((f) => ({ ...f, sizeText: fmtSize(f.sizeBytes) }));
});

// 4. Windows Power Plan (get / set: saver | balanced | high)
ipcMain.handle('tools:power-plan', async (_, payload = {}) => {
  const mode = payload.mode || '';
  const GUIDS = {
    saver: 'a1841308-3541-4fab-bc81-f71556f20b4a',
    balanced: '381b4222-f694-41f0-9685-ff5bb260df2e',
    high: '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c'
  };
  if (payload.action === 'set' && GUIDS[mode]) {
    const r = await runPsScript('tools-power-plan', { guid: GUIDS[mode] }, 4000);
    return { ok: true, active: mode, raw: r.stdout };
  }
  const r = await runPsEncoded('powercfg /getactivescheme', 3000);
  const out = String(r.stdout || '').toLowerCase();
  let active = 'balanced';
  if (out.includes(GUIDS.saver) || out.includes('节能') || out.includes('saver')) active = 'saver';
  else if (out.includes(GUIDS.high) || out.includes('高性能') || out.includes('high') || out.includes('卓越')) active = 'high';
  return { ok: true, active };
});

// 5. One-Click Mute Entertainment Apps (CoreAudio ISimpleAudioVolume; keeps WeChat/Meeting/Calls untouched)
let entertainmentMutedState = false;
ipcMain.handle('tools:toggle-entertainment-mute', async (_, forceMute) => {
  const targetMute = typeof forceMute === 'boolean' ? forceMute : !entertainmentMutedState;
  const res = await runPsScript('tools-toggle-entertainment-mute', { targetMute }, 5000);
  entertainmentMutedState = targetMute;
  if (targetMute && latestSystemPayload.media && latestSystemPayload.media.status === 'Playing') {
    sendBridgeCommand('media:pause');
  }
  const apps = res.stdout ? res.stdout.split(',').filter(Boolean) : [];
  return { ok: true, muted: entertainmentMutedState, count: apps.length, apps };
});

// 6. RTX GPU Live Telemetry (nvidia-smi)
ipcMain.handle('tools:get-gpu-telemetry', async () => {
  return new Promise((resolve) => {
    execFile(
      'nvidia-smi',
      ['--query-gpu=name,temperature.gpu,memory.used,memory.total,utilization.gpu,fan.speed', '--format=csv,noheader,nounits'],
      { timeout: 2500, windowsHide: true },
      (err, stdout) => {
        if (err || !stdout) return resolve({ ok: false });
        const line = String(stdout).trim().split(/\r?\n/)[0] || '';
        const parts = line.split(',').map((s) => s.trim());
        if (parts.length < 5) return resolve({ ok: false });
        resolve({
          ok: true,
          name: parts[0],
          temp: parseInt(parts[1], 10) || 0,
          memUsedMb: parseInt(parts[2], 10) || 0,
          memTotalMb: parseInt(parts[3], 10) || 0,
          util: parseInt(parts[4], 10) || 0,
          fan: parts[5] && parts[5] !== '[N/A]' ? parseInt(parts[5], 10) : null
        });
      }
    );
  });
});

// 7. Save & Restore Desktop Window Layout Snapshot
ipcMain.handle('tools:save-window-layout', async () => {
  const myPid = process.pid;
  const res = await runPsScript('tools-save-window-layout', { myPid }, 5000);
  try {
    const parsed = JSON.parse(res.stdout || '[]');
    const items = Array.isArray(parsed) ? parsed : (parsed && parsed.proc ? [parsed] : []);
    return { ok: true, windows: items };
  } catch {
    return { ok: false, windows: [] };
  }
});

ipcMain.handle('tools:restore-window-layout', async (_, windows) => {
  if (!Array.isArray(windows) || !windows.length) return { ok: false, restored: 0 };
  const jsonB64 = Buffer.from(JSON.stringify(windows), 'utf8').toString('base64');
  const myPid = process.pid;
  const res = await runPsScript('tools-restore-window-layout', { jsonB64, myPid }, 5000);
  const restored = parseInt(res.stdout, 10) || 0;
  return { ok: true, restored };
});

// 8. Graceful Batch Close Work Apps (Off-Work One-Click Finish)
ipcMain.handle('tools:close-apps', async (_, procNames) => {
  if (!Array.isArray(procNames) || !procNames.length) return { ok: false, closedCount: 0 };
  const safeList = procNames
    .map((s) => String(s || '').trim().replace(/[^a-zA-Z0-9._\-\u4e00-\u9fa5]/g, ''))
    .filter(Boolean);
  if (!safeList.length) return { ok: false, closedCount: 0 };
  const joined = safeList.map((s) => `'${s}'`).join(',');
  const res = await runPsScript('tools-close-apps', { targets: safeList }, 15000);
  const closedApps = res.stdout ? res.stdout.split(',').filter(Boolean) : [];
  return { ok: true, closedCount: closedApps.length, closedApps };
});

// 9. Batch Rename Shelf Files (YYYY-MM-DD_Prefix_01.ext)
ipcMain.handle('shelf:batch-rename', async (_, prefixRaw) => {
  const prefix = String(prefixRaw || '文件').trim().replace(/[\\/:*?"<>|]/g, '') || '文件';
  const today = getLocalDateKey();
  const shelf = Array.isArray(store.shelf) ? store.shelf : [];
  let renamed = 0;
  const updated = [];
  for (let i = 0; i < shelf.length; i++) {
    const item = shelf[i];
    const origPath = item && (item.value || item.path);
    // 兼容早期语音备忘条目（只有 name/path、没有 type）
    const isFileEntry = item && (item.type === 'file' || (item.type === undefined && item.path));
    if (!isFileEntry || !origPath || !fs.existsSync(origPath)) {
      updated.push(item);
      continue;
    }
    const dir = path.dirname(origPath);
    const ext = path.extname(origPath);
    const num = String(i + 1).padStart(2, '0');
    let newName = `${today}_${prefix}_${num}${ext}`;
    let newPath = path.join(dir, newName);
    if (newPath !== origPath) {
      if (fs.existsSync(newPath)) {
        newName = `${today}_${prefix}_${num}_${Date.now().toString().slice(-3)}${ext}`;
        newPath = path.join(dir, newName);
      }
      try {
        fs.renameSync(origPath, newPath);
        updated.push({ ...item, label: newName, value: newPath, name: newName, path: newPath });
        renamed++;
      } catch {
        updated.push(item);
      }
    } else {
      updated.push(item);
    }
  }
  store.shelf = updated;
  writeStore(store);
  return { ok: true, renamed, shelf: updated };
});

// 10. Per-App Independent Volume Mixer (CoreAudio IAudioSessionManager2)
ipcMain.handle('tools:list-audio-sessions', async () => {
  const res = await runPsScript('tools-list-audio-sessions', {}, 5000);
  try {
    const parsed = JSON.parse(res.stdout || '[]');
    return Array.isArray(parsed) ? parsed : (parsed && parsed.name ? [parsed] : []);
  } catch {
    return [];
  }
});

ipcMain.handle('tools:set-app-volume', async (_, payload = {}) => {
  const procName = String(payload.name || '').replace(/[^a-zA-Z0-9._\-\u4e00-\u9fa5]/g, '');
  if (!procName) return { ok: false };
  const hasVol = typeof payload.volume === 'number';
  const volFloat = hasVol ? Math.max(0, Math.min(100, payload.volume)) / 100.0 : -1;
  const hasMute = typeof payload.muted === 'boolean';
  const muteFlag = hasMute ? (payload.muted ? 1 : 0) : -1;
  await runPsScript('tools-set-app-volume', { procName, volFloat, muteFlag }, 4000);
  return { ok: true };
});

// =========================================================================
// PAGE 7: STUDY KNOWLEDGE & AI MODULE (WORDS / INSIGHTS / AI / EDGE-TTS)
// 可选：手动选择外部知识库文件做双向同步。
// 全新安装不再默认指向任何外部路径（例如旧的 E:\个人平台\...），
// 否则即使清空了软件目录，学习库也会被外部文件重新填满。
// =========================================================================
const DEFAULT_STUDY_SYNC_PATH = '';

// 每个显示名对应真正不同的 Edge-TTS 基础音色（此前温柔/豆包/小说都映射到 Xiaoxiao 仅差几 Hz，听感完全相同）
const EDGE_ZH_VOICES = {
  '温柔女声': { voice: 'zh-CN-XiaoxiaoNeural', pitch: '+0Hz' },
  '豆包女声': { voice: 'zh-CN-XiaoyiNeural', pitch: '-2Hz' },
  '小说女声': { voice: 'zh-TW-HsiaoChenNeural', pitch: '+0Hz' },
  '甜美少女': { voice: 'zh-CN-XiaoyiNeural', pitch: '+5Hz' },
  '活泼女声': { voice: 'zh-CN-XiaoyiNeural', pitch: '+10Hz' },
  '沉稳男声': { voice: 'zh-CN-YunjianNeural', pitch: '-6Hz' },
  '说书男声': { voice: 'zh-CN-YunjianNeural', pitch: '-12Hz' },
  '热血解说': { voice: 'zh-CN-YunjianNeural', pitch: '+10Hz' },
  '年轻男声': { voice: 'zh-CN-YunxiNeural', pitch: '+0Hz' },
  '阳光男声': { voice: 'zh-CN-YunxiNeural', pitch: '+8Hz' },
  '少年男声': { voice: 'zh-CN-YunxiaNeural', pitch: '+0Hz' },
  '俏皮童声': { voice: 'zh-CN-YunxiaNeural', pitch: '+12Hz' },
  '播音男声': { voice: 'zh-CN-YunyangNeural', pitch: '+0Hz' },
  '新闻主播': { voice: 'zh-CN-YunyangNeural', pitch: '-6Hz' },
  '东北小北': { voice: 'zh-CN-liaoning-XiaobeiNeural', pitch: '+0Hz' },
  '陕西小妮': { voice: 'zh-CN-shaanxi-XiaoniNeural', pitch: '+0Hz' }
};

const EDGE_EN_VOICES = {
  'Jenny': 'en-US-JennyNeural',
  'Guy': 'en-US-GuyNeural',
  'Aria': 'en-US-AriaNeural',
  'Davis': 'en-US-DavisNeural',
  'Amber': 'en-US-AmberNeural',
  'Emma': 'en-US-EmmaNeural',
  'Brian': 'en-US-BrianNeural'
};

function getStudySyncFilePath() {
  const configured = store && store.settings && store.settings.studySyncPath;
  // 只认用户在设置里手动选过的路径；没有就是「不关联外部文件」
  return typeof configured === 'string' && configured.trim() ? configured.trim() : DEFAULT_STUDY_SYNC_PATH;
}

function getLocalStudyDefaults() {
  const cur = (store && store.study) || {};
  const rawTts = cur.tts || {};
  return {
    words: Array.isArray(cur.words) ? cur.words : [],
    insights: Array.isArray(cur.insights) ? cur.insights : [],
    videos: Array.isArray(cur.videos) ? cur.videos : [],
    ai: cur.ai || { url: 'https://api.deepseek.com/v1/chat/completions', apiKey: '', model: 'deepseek-chat' },
    aiUpdatedAt: Number(cur.aiUpdatedAt) || 0,
    models: Array.isArray(cur.models) ? cur.models : [],
    tts: {
      zhVoice: rawTts.zhVoice === '甜美少女' ? '豆包女声' : (rawTts.zhVoice || '温柔女声'),
      enVoice: rawTts.enVoice || 'Jenny',
      zhRate: Number(rawTts.zhRate || rawTts.rate) || 100,
      enRate: Number(rawTts.enRate || rawTts.rate) || 100,
      readMode: rawTts.readMode === 'title' ? 'title' : 'both'
    }
  };
}

function attachVideoThumbs(videos, syncFilePath) {
  const baseDir = syncFilePath ? path.resolve(path.dirname(syncFilePath), '..') : (pathConfig.videoDir || getDefaultVideoDir());
  const thumbDir = path.join(baseDir, 'videos', '.thumbs');
  const customThumbDir = path.join(pathConfig.videoDir || getDefaultVideoDir(), '.thumbs');
  return (Array.isArray(videos) ? videos : []).map((v) => {
    let thumbUrl = '';
    if (v && v.id) {
      const tp1 = path.join(customThumbDir, `${v.id}.jpg`);
      const tp2 = path.join(thumbDir, `${v.id}.jpg`);
      const hit = fs.existsSync(tp1) ? tp1 : (fs.existsSync(tp2) ? tp2 : '');
      if (hit) {
        thumbUrl = `file:///${hit.replace(/\\/g, '/')}`;
      }
    }
    return { ...v, thumbUrl };
  });
}

ipcMain.handle('study:sync-load', (_, overridePath) => {
  const filePath = overridePath || getStudySyncFilePath();
  const local = getLocalStudyDefaults();
  let linked = false;
  let words = local.words;
  let insights = local.insights;
  let videos = local.videos;
  let ai = local.ai;
  let models = local.models;
  try {
    if (filePath && fs.existsSync(filePath)) {
      const ext = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const lib = ext['checkin.library.v1'] || {};
      const extWords = Array.isArray(lib.words) ? lib.words : [];
      const extInsights = Array.isArray(lib.insights) ? lib.insights : [];
      const extVideos = Array.isArray(lib.videos) ? lib.videos : [];
      words = mergeById(extWords, local.words);
      insights = mergeById(extInsights, local.insights);
      videos = mergeById(extVideos, local.videos);
      const extAi = ext['checkin.ai.v1'];
      let aiUpdatedAt = Number(local.aiUpdatedAt) || 0;
      if (extAi && (extAi.url || extAi.apiKey || extAi.model)) {
        const extAt = Number(extAi.at) || 0;
        const localAt = Number(local.aiUpdatedAt) || 0;
        // 外部配置不比本地新时不让它覆盖：外部文件写入失败（如路径只读）会让
        // 用户在「设置 → AI」里的修改在下次启动时被旧值回滚。
        if (extAt >= localAt) {
          ai = {
            url: extAi.url || ai.url || 'https://api.deepseek.com/v1/chat/completions',
            apiKey: extAi.apiKey || ai.apiKey || '',
            model: extAi.model || ai.model || 'deepseek-chat'
          };
          // 采用了外部配置就把时间戳一起推进，否则下次启动会退化成 0 而失去保护
          aiUpdatedAt = Math.max(aiUpdatedAt, extAt);
        }
      }
      const extModels = ext['checkin.models.v1'] && ext['checkin.models.v1'].ai && ext['checkin.models.v1'].ai.models;
      if (Array.isArray(extModels) && extModels.length) {
        models = extModels;
      }
      linked = true;
      store.study = { words, insights, videos, ai, aiUpdatedAt, models, tts: local.tts };
      writeStore(store);
    }
  } catch (err) {
    console.error('[Study sync-load error]', err && err.message);
  }
  return { ok: true, linked, filePath, words, insights, videos: attachVideoThumbs(videos, filePath), ai, models, tts: local.tts };
});

function syncStudyToExternal(studyObj) {
  const filePath = getStudySyncFilePath();
  if (!studyObj || !filePath || !fs.existsSync(filePath)) return false;
  try {
    const ext = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!ext['checkin.library.v1'] || typeof ext['checkin.library.v1'] !== 'object') {
      ext['checkin.library.v1'] = { words: [], videos: [], insights: [] };
    }
    if (Array.isArray(studyObj.words)) ext['checkin.library.v1'].words = studyObj.words;
    if (Array.isArray(studyObj.insights)) ext['checkin.library.v1'].insights = studyObj.insights;
    if (Array.isArray(studyObj.videos)) {
      ext['checkin.library.v1'].videos = studyObj.videos.map(({ thumbUrl, ...rest }) => rest);
    }
    if (studyObj.ai && (studyObj.ai.url || studyObj.ai.apiKey || studyObj.ai.model)) {
      ext['checkin.ai.v1'] = {
        ...(ext['checkin.ai.v1'] || {}),
        url: studyObj.ai.url,
        apiKey: studyObj.ai.apiKey,
        model: studyObj.ai.model,
        at: Number(studyObj.aiUpdatedAt) || Date.now()
      };
    }
    if (Array.isArray(studyObj.models) && studyObj.models.length) {
      ext['checkin.models.v1'] = {
        ...(ext['checkin.models.v1'] || {}),
        ai: {
          base: String((studyObj.ai && studyObj.ai.url) || '').replace(/\/chat\/completions$/i, ''),
          apiKey: (studyObj.ai && studyObj.ai.apiKey) || '',
          at: Date.now(),
          models: studyObj.models
        }
      };
    }
    const tmp = `${filePath}.island.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(ext, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
    return true;
  } catch (err) {
    console.error('[Study sync-save external error]', err && err.message);
    return false;
  }
}

ipcMain.handle('study:sync-save', (_, payload = {}) => {
  const local = getLocalStudyDefaults();
  const cleanVideos = Array.isArray(payload.videos)
    ? payload.videos.map(({ thumbUrl, ...rest }) => rest)
    : local.videos;
  const nextStudy = {
    words: Array.isArray(payload.words) ? payload.words : local.words,
    insights: Array.isArray(payload.insights) ? payload.insights : local.insights,
    videos: cleanVideos,
    ai: payload.ai ? { ...local.ai, ...payload.ai } : local.ai,
    // 记录 AI 配置的本地修改时间：外部同步文件写入失败时，靠它避免旧配置回滚用户的新设置
    aiUpdatedAt: payload.ai ? Date.now() : (local.aiUpdatedAt || 0),
    models: Array.isArray(payload.models) ? payload.models : local.models,
    tts: payload.tts ? { ...local.tts, ...payload.tts } : local.tts
  };
  store.study = nextStudy;
  writeStore(store);

  const filePath = getStudySyncFilePath();
  const syncedExternal = payload.writeExternal !== false ? syncStudyToExternal(nextStudy) : false;
  return { ok: true, syncedExternal, filePath };
});

ipcMain.handle('study:choose-file', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: '选择个人平台数据文件 (checkin-desktop.json)',
    filters: [{ name: 'JSON 数据文件', extensions: ['json'] }],
    properties: ['openFile']
  });
  if (res.canceled || !res.filePaths || !res.filePaths[0]) return { ok: false };
  const chosen = res.filePaths[0];
  store.settings.studySyncPath = chosen;
  writeStore(store);
  return { ok: true, filePath: chosen };
});

function deriveModelsUrl(chatUrl) {
  const u = String(chatUrl || '').trim().replace(/\/+$/, '');
  if (!u) return '';
  if (/\/chat\/completions$/i.test(u)) return u.replace(/\/chat\/completions$/i, '/models');
  if (/\/v1$/i.test(u)) return `${u}/models`;
  return `${u}/models`;
}

async function callStudyAiChat({ url, apiKey, model, systemPrompt, userPrompt, timeoutMs = 22000 }) {
  if (!url || !apiKey || !model) return { ok: false, error: '请先在「设置 → AI」中配置接口地址、API Key 与模型' };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await safeFetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      }),
      signal: ctrl.signal
    });
    const text = await resp.text();
    if (!resp.ok) return { ok: false, error: `HTTP ${resp.status}: ${text.slice(0, 120)}` };
    const json = JSON.parse(text);
    const content = json && json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content;
    return { ok: true, content: String(content || '').trim() };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : '请求失败' };
  } finally {
    clearTimeout(timer);
  }
}

function parseJsonFromAi(raw) {
  const s = String(raw || '').trim();
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : s;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start >= 0 && end > start) {
    return JSON.parse(candidate.slice(start, end + 1));
  }
  return JSON.parse(candidate);
}

function classifyModelMeta(id) {
  const s = String(id || '').toLowerCase();
  let kind = '文本';
  if (/vision|vl|4o|gemini|claude-3|gpt-4-turbo/.test(s)) kind = '多模态';
  else if (/whisper|tts|audio|speech/.test(s)) kind = '语音';
  else if (/embed/.test(s)) kind = '向量';
  let tier = '通用';
  if (/flash|mini|lite|nano|haiku|turbo|fast/.test(s)) tier = '极速';
  else if (/reasoner|r1|o1|o3|pro|max|opus|ultra/.test(s)) tier = '旗舰';
  return { id: String(id), kind, tier };
}

ipcMain.handle('study:ai-fetch-models', async (_, { url, apiKey } = {}) => {
  const mUrl = deriveModelsUrl(url);
  if (!mUrl || !apiKey) return { ok: false, error: '缺少接口地址或 API Key', models: [] };
  try {
    const resp = await safeFetch(mUrl, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    if (!resp.ok) return { ok: false, error: `HTTP ${resp.status}`, models: [] };
    const json = await resp.json();
    const arr = Array.isArray(json.data) ? json.data : (Array.isArray(json.models) ? json.models : []);
    const models = arr
      .map((m) => (typeof m === 'string' ? m : (m.id || m.name)))
      .filter(Boolean)
      .map(classifyModelMeta);
    return { ok: true, models };
  } catch (err) {
    return { ok: false, error: err.message || '拉取失败', models: [] };
  }
});

ipcMain.handle('study:ai-test', async (_, { url, apiKey, model } = {}) => {
  const t0 = Date.now();
  const r = await callStudyAiChat({
    url, apiKey, model,
    systemPrompt: '你是连接测试助手，只需简短回复 OK。',
    userPrompt: 'ping',
    timeoutMs: 12000
  });
  return { ...r, ms: Date.now() - t0 };
});

ipcMain.handle('study:ai-translate', async (_, { text, ai } = {}) => {
  const q = String(text || '').trim();
  if (!q) return { ok: false, error: '内容为空' };
  const cfg = ai || getLocalStudyDefaults().ai;
  const r = await callStudyAiChat({
    url: cfg.url, apiKey: cfg.apiKey, model: cfg.model,
    systemPrompt: '你是专业英汉词典助手。用户输入英文或中文词句时，只返回严格 JSON（不要多余文字）：{"word":"标准英文单词或短语","trans":"简明中文词性与释义","note":"一句地道简短英文例句","tags":["1到2个分类标签"]}。',
    userPrompt: q
  });
  if (!r.ok) return r;
  try {
    const parsed = parseJsonFromAi(r.content);
    return {
      ok: true,
      data: {
        word: String(parsed.word || q).trim(),
        trans: String(parsed.trans || '').trim(),
        note: String(parsed.note || '').trim(),
        tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 3).map(String) : []
      }
    };
  } catch {
    return { ok: true, data: { word: q, trans: r.content.slice(0, 120), note: '', tags: [] } };
  }
});

// Parse Excel (.xlsx, ALL sheets!) / CSV / TXT / MD for Smart Batch Task Import
function parseXlsxViaPs(filePath) {
  return runPsScript('fn-parseXlsxViaPs', { filePath }, 18000, 8 * 1024 * 1024)
    .then((res) => {
      if (!res.ok) return [];
      try {
        const parsed = JSON.parse(String(res.stdout || '[]').trim());
        return Array.isArray(parsed) ? parsed : (parsed && parsed.rows ? [parsed] : []);
      } catch {
        return [];
      }
    })
    .catch(() => []);
}

async function parseTaskImportFile(fp) {
  if (!fp || !fs.existsSync(fp)) return { ok: false, error: '文件不存在' };
  const ext = path.extname(fp).toLowerCase();
  if (!['.xlsx', '.csv', '.txt', '.md'].includes(ext)) {
    return { ok: false, error: '仅支持 .xlsx / .csv / .txt / .md 文件' };
  }
  const fileName = path.basename(fp);
  const items = [];
  const tagSet = new Set();

  const extractInlineTags = (str) => {
    const tags = [];
    const re = /(?:\[([^\[\]]{1,12})\]|【([^【】]{1,12})】|#([\u4e00-\u9fa5A-Za-z0-9_]{1,12}))/g;
    let m;
    while ((m = re.exec(str)) !== null) {
      const t = (m[1] || m[2] || m[3] || '').trim();
      if (t && t !== 'x' && t !== 'X') { tags.push(t); tagSet.add(t); }
    }
    const clean = cleanMarkdownText(str.replace(re, ''));
    return { clean, tags };
  };

  try {
    if (ext === '.xlsx' || ext === '.csv') {
      let sheets = [];
      if (ext === '.xlsx') {
        sheets = await parseXlsxViaPs(fp);
      } else {
        const buf = fs.readFileSync(fp);
        let text = buf.toString('utf8');
        if (text.includes('\uFFFD')) {
          try { text = new TextDecoder('gbk').decode(buf); } catch {}
        }
        text = text.replace(/^\uFEFF/, '');
        const rows = text.split(/\r?\n/).filter((l) => l.trim()).map(parseCsvLine);
        if (rows.length) sheets = [{ name: '', rows }];
      }
      const multiSheet = sheets.length > 1;
      for (const sh of sheets) {
        const matrix = Array.isArray(sh.rows) ? sh.rows : [];
        if (!matrix.length) continue;
        const sheetTag = multiSheet && sh.name ? String(sh.name).trim().slice(0, 12) : '';
        if (sheetTag) tagSet.add(sheetTag);

        let startIdx = 0;
        let colTitle = 0, colCat = -1, colNote = -1, colTag = -1, colTime = -1;
        const header = (Array.isArray(matrix[0]) ? matrix[0] : []).map((s) => String(s || '').trim());
        const looksHeader = header.some((h) => /^(任务|标题|内容|事项|名称|待办|分类|类别|标签|标记|备注|说明|时间|提醒|title|task|category|tag|note)$/i.test(h));
        if (looksHeader) {
          startIdx = 1;
          header.forEach((h, i) => {
            if (/任务|标题|内容|事项|名称|待办|title|task/i.test(h)) colTitle = i;
            else if (/分类|类别|category/i.test(h)) colCat = i;
            else if (/标签|标记|筛选|状态|tag|mark/i.test(h)) colTag = i;
            else if (/备注|说明|对接|详情|note/i.test(h)) colNote = i;
            else if (/时间|提醒|截止|time/i.test(h)) colTime = i;
          });
        }
        for (let r = startIdx; r < matrix.length; r++) {
          const row = Array.isArray(matrix[r]) ? matrix[r] : [String(matrix[r] || '')];
          const rawTitle = String(row[colTitle] || '').trim();
          if (!rawTitle) continue;
          const { clean, tags } = extractInlineTags(rawTitle);
          if (sheetTag && !tags.includes(sheetTag)) tags.push(sheetTag);
          const extraTag = colTag >= 0 ? String(row[colTag] || '').trim() : '';
          const extraCat = colCat >= 0 ? String(row[colCat] || '').trim() : '';
          const extraNote = colNote >= 0 ? String(row[colNote] || '').trim() : (colNote < 0 && row.length > 1 && !looksHeader ? row.slice(1).filter(Boolean).join(' / ') : '');
          const extraTime = colTime >= 0 ? String(row[colTime] || '').trim() : '';
          if (extraTag) { tags.push(extraTag); tagSet.add(extraTag); }
          if (extraCat) { tagSet.add(extraCat); }
          let cat = '工作';
          const catSrc = `${extraCat} ${tags.join(' ')} ${rawTitle}`;
          if (/紧急|加急|立刻|马上|DDL/i.test(catSrc)) cat = '紧急';
          else if (/学习|背词|阅读|课程|复盘|技能/.test(catSrc)) cat = '学习';
          else if (/个人|生活|买|快递|牙科|医院|锻炼|运动/.test(catSrc)) cat = '个人';
          const tmMatch = extraTime.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
          items.push({
            raw: row.filter(Boolean).join(' | '),
            title: (clean || rawTitle).slice(0, 60),
            category: cat,
            note: extraNote.slice(0, 40),
            remindTime: tmMatch ? `${tmMatch[1].padStart(2, '0')}:${tmMatch[2]}` : '',
            tags
          });
        }
      }
    } else {
      const buf = fs.readFileSync(fp);
      let text = buf.toString('utf8');
      if (text.includes('\uFFFD')) {
        try { text = new TextDecoder('gbk').decode(buf); } catch {}
      }
      text = text.replace(/^\uFEFF/, '');
      const lines = text.split(/\r?\n/);
      let currentSectionTag = '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        // Skip pure Markdown horizontal rules / table alignment lines / code fences
        if (/^(?:[-*_]{3,}|```|\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?)$/.test(trimmed)) continue;
        const hMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
        if (hMatch) {
          currentSectionTag = cleanMarkdownText(hMatch[1]).slice(0, 12);
          if (currentSectionTag) tagSet.add(currentSectionTag);
          continue;
        }
        const { clean, tags } = extractInlineTags(trimmed);
        if (currentSectionTag && !tags.includes(currentSectionTag)) tags.push(currentSectionTag);
        if (!clean || clean.length < 2) continue;
        const slashIdx = clean.indexOf(' / ');
        const title = (slashIdx > 0 ? clean.slice(0, slashIdx) : clean).trim().slice(0, 60);
        const note = (slashIdx > 0 ? clean.slice(slashIdx + 3) : '').trim().slice(0, 40);
        let cat = '工作';
        const catSrc = `${tags.join(' ')} ${trimmed}`;
        if (/紧急|加急|立刻|DDL/i.test(catSrc)) cat = '紧急';
        else if (/学习|背词|阅读|课程|复盘|技能/.test(catSrc)) cat = '学习';
        else if (/个人|生活|买|快递|锻炼|运动/.test(catSrc)) cat = '个人';
        const tmMatch = trimmed.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
        items.push({
          raw: trimmed,
          title,
          category: cat,
          note,
          remindTime: tmMatch ? `${tmMatch[1].padStart(2, '0')}:${tmMatch[2]}` : '',
          tags
        });
      }
    }
    return { ok: true, fileName, items: items.slice(0, 150), detectedTags: Array.from(tagSet).slice(0, 24) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

ipcMain.handle('tasks:pick-import-file', async () => {
  const res = await withDialogOnTop(() =>
    dialog.showOpenDialog({
      title: '选择要导入任务的表格或文档（支持 Excel / CSV / TXT / Markdown）',
      filters: [
        { name: '表格与文档 (*.xlsx, *.csv, *.txt, *.md)', extensions: ['xlsx', 'csv', 'txt', 'md'] }
      ],
      properties: ['openFile']
    })
  );
  if (res.canceled || !res.filePaths || !res.filePaths[0]) {
    return { ok: false, canceled: true };
  }
  return parseTaskImportFile(res.filePaths[0]);
});

ipcMain.handle('tasks:parse-import-path', async (_, filePath) => {
  return parseTaskImportFile(String(filePath || ''));
});

ipcMain.handle('tasks:save-template', async () => {
  const res = await withDialogOnTop(() =>
    dialog.showSaveDialog({
      title: '保存待办批量导入标准模板',
      defaultPath: path.join(os.homedir(), 'Desktop', '灵动岛_任务导入模板.csv'),
      filters: [{ name: 'CSV 表格模板 (*.csv)', extensions: ['csv'] }]
    })
  );
  if (res.canceled || !res.filePath) return { ok: false, canceled: true };
  try {
    const csv = '\uFEFF' + [
      '任务,分类,标签,备注,提醒时间',
      '任务示例 A,工作,必做,在这里写备注,17:30',
      '任务示例 B,学习,每日,在这里写备注,21:00',
      '任务示例 C,个人,周末,'
    ].join('\r\n');
    fs.writeFileSync(res.filePath, csv, 'utf8');
    return { ok: true, filePath: res.filePath };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Register user-configured global shortcuts (ALL empty by default — zero conflict!)
function applyGlobalShortcuts(map = {}) {
  const failed = [];
  try {
    globalShortcut.unregisterAll();
    if (!map || typeof map !== 'object') return { ok: true, failed };
    Object.entries(map).forEach(([action, accel]) => {
      const key = String(accel || '').trim();
      if (!key) return;
      try {
        const ok = globalShortcut.register(key, () => {
          if (!mainWindow || mainWindow.isDestroyed()) return;
          if (!mainWindow.isVisible()) {
            userHiddenManually = false;
            mainWindow.show();
          }
          mainWindow.webContents.send('shortcut:trigger', action);
        });
        if (!ok) failed.push({ action, key });
      } catch {
        failed.push({ action, key });
      }
    });
  } catch (err) {
    return { ok: false, error: err.message, failed };
  }
  return { ok: true, failed };
}

ipcMain.handle('shortcuts:sync', (_, map = {}) => {
  store.settings.shortcuts = (map && typeof map === 'object') ? { ...map } : {};
  return applyGlobalShortcuts(store.settings.shortcuts);
});

app.on('will-quit', () => {
  try { globalShortcut.unregisterAll(); } catch {}
});

ipcMain.handle('tasks:ai-classify', async (_, { items } = {}) => {
  const list = Array.isArray(items) ? items.slice(0, 35) : [];
  if (!list.length) return { ok: false, error: '没有可分类的条目' };
  const cfg = getLocalStudyDefaults().ai;
  if (!cfg || !cfg.url || !cfg.apiKey || !cfg.model) {
    return { ok: false, error: '请先在「设置 → AI」中配置 AI 服务密钥' };
  }
  const numbered = list.map((it, i) => `${i + 1}. ${it.raw || it.title}`).join('\n');
  const r = await callStudyAiChat({
    url: cfg.url, apiKey: cfg.apiKey, model: cfg.model,
    systemPrompt: '你是高效的待办整理助手。把用户提供的多条记录整理成清晰待办清单，每条输出严格 JSON 数组元素：{"title":"精炼任务标题(<=30字)","category":"工作|个人|紧急|学习","note":"简短备注或空","remindTime":"HH:MM或空"}。只返回 JSON 数组，不要多余文字。',
    userPrompt: numbered,
    timeoutMs: 25000
  });
  if (!r.ok) return r;
  try {
    const rawStr = String(r.content || '').replace(/```json|```/gi, '').trim();
    const s = rawStr.indexOf('[');
    const e = rawStr.lastIndexOf(']');
    const arr = JSON.parse(s >= 0 && e > s ? rawStr.slice(s, e + 1) : rawStr);
    if (!Array.isArray(arr)) throw new Error('返回格式不是数组');
    const validCats = ['工作', '个人', '紧急', '学习'];
    const cleaned = arr.map((x, idx) => ({
      raw: (list[idx] && list[idx].raw) || '',
      tags: (list[idx] && list[idx].tags) || [],
      title: String((x && x.title) || (list[idx] && list[idx].title) || '').trim().slice(0, 60),
      category: validCats.includes(x && x.category) ? x.category : '工作',
      note: String((x && x.note) || '').trim().slice(0, 40),
      remindTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(String((x && x.remindTime) || '')) ? String(x.remindTime) : ''
    })).filter((x) => x.title);
    return { ok: true, items: cleaned };
  } catch (err) {
    return { ok: false, error: `AI 解析失败：${err.message}` };
  }
});

ipcMain.handle('study:ai-refine', async (_, { text, ai } = {}) => {
  const q = String(text || '').trim();
  if (!q) return { ok: false, error: '内容为空' };
  const cfg = ai || getLocalStudyDefaults().ai;
  const r = await callStudyAiChat({
    url: cfg.url, apiKey: cfg.apiKey, model: cfg.model,
    systemPrompt: '你是深度思考提炼助手。将用户的随手感悟提炼为一句精准有力的总结，并提取 2~3 个简短中文标签。只返回严格 JSON：{"summary":"一句话提炼总结","tags":["标签1","标签2"]}。',
    userPrompt: q
  });
  if (!r.ok) return r;
  try {
    const parsed = parseJsonFromAi(r.content);
    return {
      ok: true,
      data: {
        summary: String(parsed.summary || '').trim(),
        tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 4).map(String) : []
      }
    };
  } catch {
    return { ok: true, data: { summary: r.content.slice(0, 120), tags: ['感悟'] } };
  }
});

// Persistent Warm Edge-TTS Worker + LRU Cache (0ms cached playback, ~250ms uncached)
const ttsAudioCache = new Map();
let ttsWorkerProc = null;
let ttsWorkerBuf = '';
let ttsWorkerFailedAt = 0;
const ttsPendingMap = new Map();
let ttsReqSeq = 0;

function ensureTtsWorker() {
  if (ttsWorkerProc && !ttsWorkerProc.killed) return ttsWorkerProc;
  // 启动失败后冷却 30 秒再重试，避免每次朗读都重新拉起 python
  if (ttsWorkerFailedAt && Date.now() - ttsWorkerFailedAt < 30000) return null;
  const workerPath = resolveExternalScript(path.join(__dirname, 'helpers', 'edge-tts-worker.py'));
  if (!workerPath) return null;
  try {
    ttsWorkerProc = spawn('python', ['-u', workerPath], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' }
    });
    // 必须监听 error：python 不存在 / 启动失败时 spawn 会抛未捕获异常
    ttsWorkerProc.on('error', (err) => {
      console.error('[tts] worker 启动失败:', err && err.message ? err.message : err);
      ttsWorkerFailedAt = Date.now();
      ttsWorkerProc = null;
      for (const [, { resolve, timer }] of ttsPendingMap.entries()) {
        clearTimeout(timer);
        resolve({ ok: false });
      }
      ttsPendingMap.clear();
    });
    // 管道断开（worker 提前退出）会产生异步 EPIPE，必须吞掉否则冒泡为未捕获异常
    if (ttsWorkerProc.stdin) ttsWorkerProc.stdin.on('error', () => {});
    ttsWorkerBuf = '';
    ttsWorkerProc.stdout.on('error', () => {});
    ttsWorkerProc.stdout.on('data', (chunk) => {
      ttsWorkerBuf += chunk.toString('utf8');
      const lines = ttsWorkerBuf.split(/\r?\n/);
      ttsWorkerBuf = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const msg = JSON.parse(line);
          if (msg.id && ttsPendingMap.has(msg.id)) {
            const { resolve, timer } = ttsPendingMap.get(msg.id);
            clearTimeout(timer);
            ttsPendingMap.delete(msg.id);
            resolve(msg);
          }
        } catch {}
      }
    });
    ttsWorkerProc.on('exit', () => {
      ttsWorkerProc = null;
      for (const [, { resolve, timer }] of ttsPendingMap.entries()) {
        clearTimeout(timer);
        resolve({ ok: false });
      }
      ttsPendingMap.clear();
    });
    return ttsWorkerProc;
  } catch {
    ttsWorkerProc = null;
    ttsWorkerFailedAt = Date.now();
    return null;
  }
}

async function synthesizeEdgeTtsCached(payload = {}) {
  const text = String(payload.text || '').trim().slice(0, 500);
  if (!text) return { ok: false };
  const ttsCfg = payload.tts || getLocalStudyDefaults().tts;
  const lang = payload.lang || (/^[\x00-\x7F\s\p{P}]+$/u.test(text) ? 'en' : 'zh');
  const rawRate = lang === 'en'
    ? (Number(ttsCfg.enRate || ttsCfg.rate) || 100)
    : (Number(ttsCfg.zhRate || ttsCfg.rate) || 100);
  const ratePct = Math.max(60, Math.min(160, rawRate)) - 100;
  const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;

  let voice = 'zh-CN-XiaoxiaoNeural';
  let pitch = '+0Hz';
  if (lang === 'en') {
    voice = EDGE_EN_VOICES[ttsCfg.enVoice] || 'en-US-JennyNeural';
  } else {
    const zh = EDGE_ZH_VOICES[ttsCfg.zhVoice] || EDGE_ZH_VOICES['温柔女声'];
    voice = zh.voice;
    pitch = zh.pitch;
  }

  const cacheKey = `${voice}|${pitch}|${rateStr}|${text}`;
  if (ttsAudioCache.has(cacheKey)) {
    return { ok: true, audioDataUrl: ttsAudioCache.get(cacheKey), cached: true };
  }

  const worker = ensureTtsWorker();
  if (worker && worker.stdin && !worker.stdin.destroyed) {
    const res = await new Promise((resolve) => {
      const id = `tts_${++ttsReqSeq}`;
      const timer = setTimeout(() => {
        ttsPendingMap.delete(id);
        resolve({ ok: false });
      }, 12000);
      ttsPendingMap.set(id, { resolve, timer });
      try {
        // write 的错误是异步回调，try/catch 捕获不到 EPIPE，必须用回调处理
        worker.stdin.write(JSON.stringify({ id, text, voice, rate: rateStr, pitch }) + '\n', (err) => {
          if (err && ttsPendingMap.has(id)) {
            clearTimeout(timer);
            ttsPendingMap.delete(id);
            resolve({ ok: false });
          }
        });
      } catch {
        clearTimeout(timer);
        ttsPendingMap.delete(id);
        resolve({ ok: false });
      }
    });
    if (res && res.ok && res.b64) {
      const dataUrl = `data:audio/mpeg;base64,${res.b64}`;
      if (ttsAudioCache.size > 120) {
        const firstKey = ttsAudioCache.keys().next().value;
        ttsAudioCache.delete(firstKey);
      }
      ttsAudioCache.set(cacheKey, dataUrl);
      return { ok: true, audioDataUrl: dataUrl };
    }
  }
  return { ok: false, fallback: true };
}

ipcMain.handle('study:tts-speak', async (_, payload = {}) => {
  return synthesizeEdgeTtsCached(payload);
});

ipcMain.handle('study:tts-prefetch', async (_, payload = {}) => {
  const r = await synthesizeEdgeTtsCached(payload);
  return { ok: Boolean(r && r.ok) };
});

// Pick & Import Local Video + AI Metadata Summarization
ipcMain.handle('study:pick-video', async (_, aiCfg) => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: '选择本地视频导入视频库',
    filters: [{ name: '视频文件', extensions: ['mp4', 'mkv', 'mov', 'webm', 'avi', 'm4v'] }],
    properties: ['openFile']
  });
  if (res.canceled || !res.filePaths || !res.filePaths[0]) return { ok: false };
  const source = res.filePaths[0];
  const fileName = path.basename(source);
  const baseTitle = fileName.replace(/\.[^.]+$/, '');
  let size = 0;
  try { size = fs.statSync(source).size; } catch {}

  let title = baseTitle;
  let summary = `本地学习视频：${baseTitle}`;
  let tags = ['学习视频'];

  const cfg = aiCfg || getLocalStudyDefaults().ai;
  if (cfg && cfg.url && cfg.apiKey && cfg.model) {
    const r = await callStudyAiChat({
      url: cfg.url, apiKey: cfg.apiKey, model: cfg.model,
      systemPrompt: '你是学习视频整理助手。根据视频文件名提炼一个简洁中文标题、一句 30~60 字的内容简介和 2~3 个分类标签。只返回严格 JSON：{"title":"简洁标题","summary":"简明内容介绍","tags":["标签1","标签2"]}。',
      userPrompt: `文件名：${fileName}`,
      timeoutMs: 14000
    });
    if (r && r.ok) {
      try {
        const p = parseJsonFromAi(r.content);
        if (p.title) title = String(p.title).trim();
        if (p.summary) summary = String(p.summary).trim();
        if (Array.isArray(p.tags) && p.tags.length) tags = p.tags.slice(0, 4).map(String);
      } catch {}
    }
  }

  // Copy imported video into managed Video Library folder (organized by first tag, original untouched)
  let managedSource = source;
  try {
    const vidRoot = pathConfig.videoDir || getDefaultVideoDir();
    const safeTag = String((tags && tags[0]) || '学习视频').replace(/[<>:"/\\|?*]/g, '_').trim() || '学习视频';
    const destDir = path.join(vidRoot, safeTag);
    ensureDir(destDir);
    if (!path.resolve(source).toLowerCase().startsWith(path.resolve(vidRoot).toLowerCase())) {
      let destPath = path.join(destDir, fileName);
      if (fs.existsSync(destPath)) {
        const ext = path.extname(fileName);
        const stem = fileName.slice(0, fileName.length - ext.length);
        destPath = path.join(destDir, `${stem}_${Date.now().toString(36).slice(-4)}${ext}`);
      }
      fs.copyFileSync(source, destPath);
      managedSource = destPath;
    }
  } catch (err) {
    console.error('[Video copy to videoDir error]', err && err.message);
  }

  const nowIso = new Date().toISOString();
  const id = `lb${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return {
    ok: true,
    video: {
      id,
      createdAt: nowIso,
      updatedAt: nowIso,
      title,
      summary,
      tags,
      source: managedSource,
      fileName: path.basename(managedSource),
      size,
      origin: fileName,
      hasNote: false,
      analyzed: 'filename',
      progress: 0
    }
  };
});

// Standalone Dark Cinema Video Player Window
let videoPlayerWin = null;
ipcMain.handle('study:open-video-player', (_, videoPayload = {}) => {
  let srcPath = String(videoPayload.source || '');
  if (!srcPath || !fs.existsSync(srcPath)) {
    // Fallback search inside configured videoDir & its tag subfolders
    const vidRoot = pathConfig.videoDir || getDefaultVideoDir();
    const fname = videoPayload.fileName || (srcPath ? path.basename(srcPath) : '');
    if (fname && fs.existsSync(vidRoot)) {
      const direct = path.join(vidRoot, fname);
      if (fs.existsSync(direct)) {
        srcPath = direct;
      } else {
        try {
          for (const entry of fs.readdirSync(vidRoot, { withFileTypes: true })) {
            if (entry.isDirectory() && !entry.name.startsWith('.')) {
              const cand = path.join(vidRoot, entry.name, fname);
              if (fs.existsSync(cand)) { srcPath = cand; break; }
            }
          }
        } catch {}
      }
    }
  }
  if (!srcPath || !fs.existsSync(srcPath)) {
    return { ok: false, error: '视频文件不存在或已被移动' };
  }
  const initData = {
    id: videoPayload.id || '',
    title: videoPayload.title || path.basename(srcPath),
    fileUrl: `file:///${srcPath.replace(/\\/g, '/')}`,
    progress: Number(videoPayload.progress) || 0
  };
  if (videoPlayerWin && !videoPlayerWin.isDestroyed()) {
    videoPlayerWin.show();
    videoPlayerWin.focus();
    videoPlayerWin.webContents.send('video-player:init', initData);
    return { ok: true };
  }
  videoPlayerWin = new BrowserWindow({
    width: 920,
    height: 580,
    minWidth: 520,
    minHeight: 360,
    frame: false,
    backgroundColor: '#000000',
    icon: path.join(__dirname, 'assets', 'island.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload-video.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false
    }
  });
  videoPlayerWin.loadFile(path.join(__dirname, 'renderer', 'video-player.html'));
  videoPlayerWin.webContents.once('did-finish-load', () => {
    if (videoPlayerWin && !videoPlayerWin.isDestroyed()) {
      videoPlayerWin.webContents.send('video-player:init', initData);
    }
  });
  videoPlayerWin.on('closed', () => {
    videoPlayerWin = null;
  });
  return { ok: true };
});

ipcMain.on('video-player:win-action', (_, action) => {
  if (!videoPlayerWin || videoPlayerWin.isDestroyed()) return;
  if (action === 'minimize') videoPlayerWin.minimize();
  else if (action === 'maximize') {
    if (videoPlayerWin.isMaximized()) videoPlayerWin.unmaximize();
    else videoPlayerWin.maximize();
  } else if (action === 'close') {
    videoPlayerWin.close();
  } else if (action === 'toggle-pin') {
    const next = !videoPlayerWin.isAlwaysOnTop();
    videoPlayerWin.setAlwaysOnTop(next);
  }
});

ipcMain.on('video-player:save-progress', (_, { id, progress } = {}) => {
  if (!id || typeof progress !== 'number') return;
  const local = getLocalStudyDefaults();
  const idx = local.videos.findIndex((v) => v.id === id);
  if (idx >= 0) {
    local.videos[idx].progress = Math.max(0, Math.min(1, progress));
    local.videos[idx].updatedAt = new Date().toISOString();
    store.study = { ...local, videos: local.videos };
    writeStore(store);
    const filePath = getStudySyncFilePath();
    if (filePath && fs.existsSync(filePath)) {
      try {
        const ext = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        if (ext['checkin.library.v1'] && Array.isArray(ext['checkin.library.v1'].videos)) {
          const ev = ext['checkin.library.v1'].videos.find((x) => x.id === id);
          if (ev) {
            ev.progress = local.videos[idx].progress;
            ev.updatedAt = local.videos[idx].updatedAt;
            const tmp = `${filePath}.island.tmp`;
            fs.writeFileSync(tmp, JSON.stringify(ext, null, 2), 'utf8');
            fs.renameSync(tmp, filePath);
          }
        }
      } catch {}
    }
  }
});

// 13. Gentle Idle Memory Trim (Windows EmptyWorkingSet)
ipcMain.handle('tools:trim-memory', async () => {
  const beforeFree = os.freemem();
  const r = await runPsScript('tools-trim-memory', {}, 6000);
  const afterFree = os.freemem();
  const freedMb = Math.max(0, Math.round((afterFree - beforeFree) / 1048576));
  return { ok: r.ok, trimmedCount: parseInt(r.stdout, 10) || 0, freedMb };
});

// 14. Router Gateway + Link Speed + Current Wi-Fi Password
ipcMain.handle('tools:net-extra', async () => {
  const r = await runPsScript('tools-net-extra', {}, 5000);
  try { return { ok: true, ...JSON.parse(r.stdout || '{}') }; }
  catch { return { ok: false, gateway: '', linkSpeed: '', ssid: '', wifiPass: '' }; }
});

// 15. Startup Items Management (HKCU Run — safe user-level startup entries)
ipcMain.handle('tools:list-startup', async () => {
  const r = await runPsScript('tools-list-startup', {}, 4000);
  try {
    const parsed = JSON.parse(r.stdout || '[]');
    return Array.isArray(parsed) ? parsed : (parsed && parsed.name ? [parsed] : []);
  } catch {
    return [];
  }
});

ipcMain.handle('tools:disable-startup', async (_, itemName) => {
  const safeName = String(itemName || '').trim();
  if (!safeName || safeName.includes('桌面灵动岛')) return { ok: false, reason: 'protected' };
  const nameB64 = Buffer.from(safeName, 'utf8').toString('base64');
  const r = await runPsScript('tools-disable-startup', { nameB64 }, 4000);
  return { ok: String(r.stdout || '').trim() === 'OK' };
});

// 12. Network Reset & VPN Stale Proxy Cleaner (status / quick / deep)
ipcMain.handle('tools:net-reset', async (_, mode = 'quick') => {
  if (mode === 'status') {
    const r = await runPsScript('tools-net-reset', {}, 3500);
    try { return { ok: true, ...JSON.parse(r.stdout || '{}') }; }
    catch { return { ok: true, proxyEnable: false, proxyServer: '', autoConfig: '' }; }
  }

  if (mode === 'deep') {
    const r = await runPsScript('tools-net-reset-2', {}, 6000);
    return { ok: r.ok, mode: 'deep' };
  }

  // Quick non-admin instant fix: disable stale proxy + clear AutoConfigURL + broadcast WinINet refresh + flushdns
  const r = await runPsScript('tools-net-reset-3', {}, 6000);
  try {
    return JSON.parse(r.stdout || '{"ok":true,"clearedProxy":false}');
  } catch {
    return { ok: r.ok, clearedProxy: false };
  }
});

// 11. Set Window Opacity (55% / 70% / 85% / 100%)
ipcMain.handle('tools:set-window-opacity', async (_, payload = {}) => {
  const hwnd = String(payload.hwnd || '').replace(/[^0-9]/g, '');
  const pct = Math.max(30, Math.min(100, parseInt(payload.percent, 10) || 100));
  if (!hwnd) return { ok: false };
  const alpha = Math.round((pct / 100) * 255);
  const r = await runPsScript('tools-set-window-opacity', { hwnd: Number(hwnd), alpha }, 3500);
  return { ok: r.ok, percent: pct };
});

ipcMain.handle('data:restore-snapshot', (_, fileName) => {
  try {
    const snapDir = path.join(pathConfig.dataDir || getDefaultDataDir(), 'snapshots');
    const target = path.join(snapDir, path.basename(String(fileName || '')));
    if (!fs.existsSync(target)) return { ok: false };
    const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
    store = Object.assign({}, JSON.parse(JSON.stringify(DEFAULT_DATA)), parsed);
    writeStore(store);
    if (store.study && typeof store.study === 'object') {
      syncStudyToExternal(store.study);
    }
    return { ok: true, state: store };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Lightweight Downloads Folder Watcher (Active .crdownload / .part / .download)
const activeDownloadsMap = new Map();
function startDownloadWatcher() {
  const dlDir = app.getPath('downloads');
  if (!dlDir || !fs.existsSync(dlDir)) return;
  downloadInterval = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    try {
      const files = fs.readdirSync(dlDir);
      const currentActive = new Set();
      for (const f of files) {
        if (!/\.(crdownload|part|download)$/i.test(f)) continue;
        const full = path.join(dlDir, f);
        let st;
        try { st = fs.statSync(full); } catch { continue; }
        const cleanName = f.replace(/\.(crdownload|part|download)$/i, '');
        currentActive.add(cleanName);
        const prev = activeDownloadsMap.get(cleanName);
        const speedBps = prev ? Math.max(0, Math.round((st.size - prev.size) / 2)) : 0;
        activeDownloadsMap.set(cleanName, { size: st.size, full });
        mainWindow.webContents.send('download:update', {
          status: 'downloading',
          name: cleanName,
          size: st.size,
          speedBps
        });
      }
      for (const [cleanName] of Array.from(activeDownloadsMap.entries())) {
        if (!currentActive.has(cleanName)) {
          activeDownloadsMap.delete(cleanName);
          const finalPath = path.join(dlDir, cleanName);
          if (fs.existsSync(finalPath)) {
            mainWindow.webContents.send('download:update', {
              status: 'done',
              name: cleanName,
              path: finalPath
            });
          }
        }
      }
    } catch { }
  }, 2000);
}

// Windows Notification Platform Watcher
// 旧版只监听 wpndatabase.db 文件变化，触发后只知道「有新通知」，没有应用名和内容，
// 胶囊只能弹「收到新消息通知」；而且磁贴(tile)/搜索建议更新也会改这个库，导致莫名弹通知。
// 现在改为：数据库变化后用 winsqlite3 读取最新一条 Type='toast' 的负载，
// 解析出 来源应用(AUMID) + 标题 + 正文，再推给胶囊显示「应用 · 标题 + 正文」。
const NOTIFY_LATEST_SCRIPT = path.join(APP_DIR, 'helpers', 'notify-latest.ps1');
let notifyLastToastId = 0;
let notifyQueryRunning = false;
let notifyScriptPath = null;
let notifyLastQueryAt = 0;

function decodeXmlEntities(s) {
  return String(s || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&');
}

function parseToastPayload(payload) {
  const xml = String(payload || '');
  const texts = [];
  const re = /<text[^>]*>([\s\S]*?)<\/text>/g;
  let m;
  while ((m = re.exec(xml)) !== null) {
    const raw = m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (raw) texts.push(decodeXmlEntities(raw).replace(/\s+/g, ' ').trim());
  }
  return { title: texts[0] || '', text: texts.slice(1).join(' · ') || '' };
}

function queryLatestWindowsToast(afterId, cb) {
  if (notifyQueryRunning) return;
  if (!notifyScriptPath) notifyScriptPath = resolveExternalScript(NOTIFY_LATEST_SCRIPT);
  if (!notifyScriptPath) { cb(null); return; }
  notifyQueryRunning = true;
  let done = false;
  const finish = (result) => {
    if (done) return;
    done = true;
    notifyQueryRunning = false;
    cb(result);
  };
  let out = '';
  let proc;
  try {
    proc = spawn(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', notifyScriptPath, '-AfterId', String(afterId || 0)],
      { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }
    );
  } catch {
    finish(null);
    return;
  }
  const timer = setTimeout(() => {
    try { proc.kill(); } catch { }
    finish(null);
  }, 9000);
  proc.stdout.on('data', (d) => { out += d.toString('utf8'); });
  proc.on('error', () => { clearTimeout(timer); finish(null); });
  proc.on('close', () => {
    clearTimeout(timer);
    try {
      const line = out.trim().split(/\r?\n/).filter(Boolean).pop() || '';
      const j = JSON.parse(line);
      if (!j || j.ok === false) return finish(null);
      finish(j);
    } catch {
      finish(null);
    }
  });
}

function startNotificationWatcher() {
  const localAppData = process.env.LOCALAPPDATA || '';
  if (!localAppData) return;
  const wpnDir = path.join(localAppData, 'Microsoft', 'Windows', 'Notifications');
  const wpnWal = path.join(wpnDir, 'wpndatabase.db-wal');
  const wpnDb = path.join(wpnDir, 'wpndatabase.db');
  const getStamp = () => {
    let s = '';
    for (const f of [wpnWal, wpnDb]) {
      try {
        const st = fs.statSync(f);
        s += `${st.mtimeMs}:${st.size}|`;
      } catch { }
    }
    return s;
  };
  // 启动时记录当前最大通知 ID 作为基线，避免把历史通知重放一遍
  queryLatestWindowsToast(0, (j) => {
    if (j && j.id && Number(j.id) > notifyLastToastId) notifyLastToastId = Number(j.id);
  });
  let lastStamp = getStamp();
  notificationInterval = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const cur = getStamp();
    if (cur && lastStamp && cur !== lastStamp) {
      lastStamp = cur;
      const now = Date.now();
      if (now - notifyLastQueryAt < 800) return;
      notifyLastQueryAt = now;
      queryLatestWindowsToast(notifyLastToastId, (j) => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        if (!j || !j.id) return;
        const newestId = Number(j.id) || 0;
        if (newestId <= notifyLastToastId) return;
        notifyLastToastId = newestId;
        const toast = parseToastPayload(j.payload);
        if (!toast.title && !toast.text) return;
        mainWindow.webContents.send('notification:received', {
          source: 'windows',
          at: now,
          id: newestId,
          aumid: j.aumid || '',
          app: j.aumid || '',
          title: toast.title,
          text: toast.text
        });
      });
    } else if (cur && !lastStamp) {
      lastStamp = cur;
    }
  }, 1200);
}

// Single instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (!mainWindow.isVisible()) mainWindow.showInactive();
      if (store.settings.locked) applyLockState(false, true);
      mainWindow.webContents.send('tray:action', 'force-expand');
    }
  });

  app.whenReady().then(() => {
    createWindow();
    createTray();
    startWindowsBridge();
    startClipboardWatcher();
    startDownloadWatcher();
    startNotificationWatcher();
    runShelfAutoCleanIfEnabled();
    fetchWeatherNow();
    weatherInterval = setInterval(() => fetchWeatherNow(), 10 * 60 * 1000);
    // Periodic Z-order guard keeps capsule above Windows taskbar even after clicking taskbar/Start
    topmostInterval = setInterval(ensureAboveTaskbar, 2000);
    // Fallback hover hit-test input (independent of flaky {forward:true} forwarding)
    startCursorPoller();
  });
}

app.on('before-quit', () => {
  app.isQuitting = true;
  if (statsInterval) clearInterval(statsInterval);
  if (dragInterval) clearInterval(dragInterval);
  if (cursorPollInterval) clearInterval(cursorPollInterval);
  if (clipboardInterval) clearInterval(clipboardInterval);
  if (weatherInterval) clearInterval(weatherInterval);
  if (topmostInterval) clearInterval(topmostInterval);
  if (downloadInterval) clearInterval(downloadInterval);
  if (notificationInterval) clearInterval(notificationInterval);
  if (awakeBlockerId !== null && powerSaveBlocker.isStarted(awakeBlockerId)) {
    try { powerSaveBlocker.stop(awakeBlockerId); } catch { }
  }
  if (trayMenuWindow && !trayMenuWindow.isDestroyed()) {
    trayMenuWindow.destroy();
  }
  if (bridgeProc) {
    try {
      // Gracefully send warmth:0 & close stdin so bridge runs its finally block to reset screen color
      if (bridgeProc.stdin && !bridgeProc.stdin.destroyed) {
        if (Number(store.settings.warmth) > 0) {
          bridgeProc.stdin.write('warmth:0\n');
        }
        bridgeProc.stdin.end();
      }
      const procRef = bridgeProc;
      setTimeout(() => {
        try { procRef.kill(); } catch { }
      }, 220);
    } catch {
      try { bridgeProc.kill(); } catch { }
    }
  }
});

app.on('window-all-closed', () => {
  app.quit();
});
