(() => {
  'use strict';

  // Artistic default circular album cover (evokes the classic ink-and-sunset disc in the screenshot)
  const DEFAULT_ART_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#c9bba8"/>
          <stop offset="52%" stop-color="#8b7d6b"/>
          <stop offset="100%" stop-color="#3b3532"/>
        </linearGradient>
        <radialGradient id="sun" cx="35%" cy="32%" r="45%">
          <stop offset="0%" stop-color="#f6e7cb" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="#d49a6a" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill="url(#sky)"/>
      <circle cx="42" cy="38" r="34" fill="url(#sun)"/>
      <path d="M0 84 Q30 56 62 76 T120 68 L120 120 L0 120 Z" fill="#2e3d35" opacity="0.88"/>
      <path d="M0 98 Q45 78 82 95 T120 88 L120 120 L0 120 Z" fill="#1d2524"/>
      <path d="M84 18 L92 18 L92 48 L84 48 Z" fill="#241c18" opacity="0.72"/>
      <path d="M77 25 L99 25 L96 31 L80 31 Z" fill="#241c18" opacity="0.78"/>
      <circle cx="24" cy="70" r="10" fill="#a8563a" opacity="0.75"/>
    </svg>
  `)}`;

  const CATEGORY_CLASS = {
    '工作': 'cat-work',
    '个人': 'cat-personal',
    '紧急': 'cat-urgent',
    '学习': 'cat-study'
  };

  // DOM Elements
  const stage = document.getElementById('stage');
  const island = document.getElementById('island');

  // Pill elements
  const pillMediaBtn = document.getElementById('pillMediaBtn');
  const pillCoverImg = document.getElementById('pillCoverImg');
  const pillPlayIcon = document.getElementById('pillPlayIcon');
  const pillPauseIcon = document.getElementById('pillPauseIcon');
  const pillTitleWrap = document.getElementById('pillTitleWrap');
  const pillTitleTrack = document.getElementById('pillTitleTrack');
  const pillTitle = document.getElementById('pillTitle');
  const pillDot = document.getElementById('pillDot');
  const pillSubText = document.getElementById('pillSubText');
  const pillTimerBadge = document.getElementById('pillTimerBadge');
  const pillTimerText = document.getElementById('pillTimerText');
  const pillWave = document.getElementById('pillWave');

  // HUD elements
  const hudView = document.getElementById('hudView');
  const hudIcon = document.getElementById('hudIcon');
  const hudTitle = document.getElementById('hudTitle');
  const hudBarWrap = document.getElementById('hudBarWrap');
  const hudBarFill = document.getElementById('hudBarFill');
  const hudValue = document.getElementById('hudValue');
  const hudActionBtn = document.getElementById('hudActionBtn');
  const hudCloseBtn = document.getElementById('hudCloseBtn');
  const dropOverlay = document.getElementById('dropOverlay');

  // Header elements
  const cardHeader = document.getElementById('cardHeader');
  const clockTime = document.getElementById('clockTime');
  const clockDate = document.getElementById('clockDate');
  const weatherPill = document.getElementById('weatherPill');
  const weatherIcon = document.getElementById('weatherIcon');
  const weatherTemp = document.getElementById('weatherTemp');
  const weatherAqi = document.getElementById('weatherAqi');
  const pageDotsWrap = document.querySelector('.page-dots');
  let pageDots = Array.from(document.querySelectorAll('.page-dot'));
  const headerMediaBtn = document.getElementById('headerMediaBtn');
  const headerCoverImg = document.getElementById('headerCoverImg');
  const headerPlayIcon = document.getElementById('headerPlayIcon');
  const headerPauseIcon = document.getElementById('headerPauseIcon');
  const pinBtn = document.getElementById('pinBtn');
  const settingsBtn = document.getElementById('settingsBtn');

  // Pages & Subviews (精简版：已移除第 6 页「知识与视频库 / study」)
  const pagesContainer = document.getElementById('pagesContainer');
  const DEFAULT_PAGE_ORDER = ['tasks', 'media', 'live', 'launcher', 'market', 'toolbox'];
  const PAGE_META = {
    tasks:    { el: document.getElementById('pageTasks'),    label: '待办任务',     desc: '今日任务卡片与打卡' },
    media:    { el: document.getElementById('pageMedia'),    label: '媒体与控制',   desc: '音乐播放、音量与系统监测' },
    live:     { el: document.getElementById('pageLive'),     label: '专注与中转站', desc: '番茄钟、文件中转与剪贴板' },
    launcher: { el: document.getElementById('pageLauncher'), label: '工具中心',     desc: '快捷启动、便签与下班倒数' },
    market:   { el: document.getElementById('pageMarket'),   label: '行情看板',     desc: '黄金、基金与自选股行情' },
    study:    { el: document.getElementById('pageStudy'),    label: '知识与视频库', desc: '单词、词语、视频库与朗读' },
    toolbox:  { el: document.getElementById('pageToolbox'),  label: '快捷工具箱',   desc: '分屏、网络重置与电脑性能' }
  };
  const pages = DEFAULT_PAGE_ORDER.map((id) => PAGE_META[id].el);
  let activePageIds = [...DEFAULT_PAGE_ORDER];
  const taskListOverlay = document.getElementById('taskListOverlay');
  const checkinOverlay = document.getElementById('checkinOverlay');
  const settingsOverlay = document.getElementById('settingsOverlay');

  // Task Hero elements
  const taskHeroView = document.getElementById('taskHeroView');
  const taskEmptyView = document.getElementById('taskEmptyView');
  const taskKicker = document.getElementById('taskKicker');
  const taskProgressSegs = document.getElementById('taskProgressSegs');
  const openCheckinHeroBtn = document.getElementById('openCheckinHeroBtn');
  const heroCheckinText = document.getElementById('heroCheckinText');
  const taskPager = document.getElementById('taskPager');
  const taskPagerCount = document.getElementById('taskPagerCount');
  const prevTaskBtn = document.getElementById('prevTaskBtn');
  const nextTaskBtn = document.getElementById('nextTaskBtn');
  const taskTitle = document.getElementById('taskTitle');
  const taskDot = document.getElementById('taskDot');
  const taskMetaText = document.getElementById('taskMetaText');
  const taskRepeatBadge = document.getElementById('taskRepeatBadge');
  const taskRemindBadge = document.getElementById('taskRemindBadge');
  const taskNote = document.getElementById('taskNote');
  const completeTaskBtn = document.getElementById('completeTaskBtn');
  const openTaskListBtn = document.getElementById('openTaskListBtn');
  const emptyCheckinBtn = document.getElementById('emptyCheckinBtn');
  const emptyOpenListBtn = document.getElementById('emptyOpenListBtn');

  // Task List Manager
  const backFromTasksBtn = document.getElementById('backFromTasksBtn');
  const openCheckinFromListBtn = document.getElementById('openCheckinFromListBtn');
  const toggleNewTaskFormBtn = document.getElementById('toggleNewTaskFormBtn');
  const newTaskForm = document.getElementById('newTaskForm');
  const taskFormModeRow = document.getElementById('taskFormModeRow');
  const btnTaskModeSingle = document.getElementById('btnTaskModeSingle');
  const btnTaskModeBatch = document.getElementById('btnTaskModeBatch');
  const taskBatchHint = document.getElementById('taskBatchHint');
  const inputTaskTitle = document.getElementById('inputTaskTitle');
  const inputBatchTasks = document.getElementById('inputBatchTasks');
  const inputTaskCategory = document.getElementById('inputTaskCategory');
  const taskCategoryDropdown = document.getElementById('taskCategoryDropdown');
  const taskCategoryTrigger = document.getElementById('taskCategoryTrigger');
  const taskCategoryDot = document.getElementById('taskCategoryDot');
  const taskCategoryLabel = document.getElementById('taskCategoryLabel');
  const taskCategoryMenu = document.getElementById('taskCategoryMenu');
  const taskCategoryOptions = Array.from(taskCategoryMenu.querySelectorAll('.cs-option'));
  const inputTaskStatus = document.getElementById('inputTaskStatus');
  const taskStatusDropdown = document.getElementById('taskStatusDropdown');
  const taskStatusTrigger = document.getElementById('taskStatusTrigger');
  const taskStatusDot = document.getElementById('taskStatusDot');
  const taskStatusLabel = document.getElementById('taskStatusLabel');
  const taskStatusMenu = document.getElementById('taskStatusMenu');
  const taskStatusOptions = Array.from(taskStatusMenu.querySelectorAll('.cs-option'));
  const inputTaskNote = document.getElementById('inputTaskNote');
  const btnTaskRemind = document.getElementById('btnTaskRemind');
  const taskRemindText = document.getElementById('taskRemindText');
  const inputTaskRepeat = document.getElementById('inputTaskRepeat');
  const cancelTaskEditBtn = document.getElementById('cancelTaskEditBtn');
  const submitTaskBtn = document.getElementById('submitTaskBtn');
  const taskListItems = document.getElementById('taskListItems');

  // Daily Check-in elements
  const backFromCheckinBtn = document.getElementById('backFromCheckinBtn');
  const btnViewWeek = document.getElementById('btnViewWeek');
  const btnViewMonth = document.getElementById('btnViewMonth');
  const copyReportBtn = document.getElementById('copyReportBtn');
  const exportMdBtn = document.getElementById('exportMdBtn');
  const exportCsvBtn = document.getElementById('exportCsvBtn');
  const selectedDateLabel = document.getElementById('selectedDateLabel');
  const checkinStreakVal = document.getElementById('checkinStreakVal');
  const checkinTodayVal = document.getElementById('checkinTodayVal');
  const checkinTotalVal = document.getElementById('checkinTotalVal');
  const checkinWeekStrip = document.getElementById('checkinWeekStrip');
  const checkinMonthBox = document.getElementById('checkinMonthBox');
  const prevMonthBtn = document.getElementById('prevMonthBtn');
  const nextMonthBtn = document.getElementById('nextMonthBtn');
  const monthLabel = document.getElementById('monthLabel');
  const monthHeatmapGrid = document.getElementById('monthHeatmapGrid');
  const manualCheckinForm = document.getElementById('manualCheckinForm');
  const inputCheckinNote = document.getElementById('inputCheckinNote');
  const checkinRecordsList = document.getElementById('checkinRecordsList');

  // Media Page elements
  const mediaArtImg = document.getElementById('mediaArtImg');
  const mediaStatusBadge = document.getElementById('mediaStatusBadge');
  const mediaEqualizer = document.getElementById('mediaEqualizer');
  const mediaTitle = document.getElementById('mediaTitle');
  const mediaArtist = document.getElementById('mediaArtist');
  const mediaPrevBtn = document.getElementById('mediaPrevBtn');
  const mediaPlayPauseBtn = document.getElementById('mediaPlayPauseBtn');
  const mediaBigPlay = document.getElementById('mediaBigPlay');
  const mediaBigPause = document.getElementById('mediaBigPause');
  const mediaNextBtn = document.getElementById('mediaNextBtn');
  const muteBtn = document.getElementById('muteBtn');
  const volIconOn = document.getElementById('volIconOn');
  const volIconMute = document.getElementById('volIconMute');
  const volPillWrap = document.getElementById('volPillWrap');
  const volumeSlider = document.getElementById('volumeSlider');
  const volumeVal = document.getElementById('volumeVal');
  const volFillBar = document.getElementById('volFillBar');
  const brightPillWrap = document.getElementById('brightPillWrap');
  const mediaBrightSlider = document.getElementById('mediaBrightSlider');
  const mediaBrightVal = document.getElementById('mediaBrightVal');
  const brightFillBar = document.getElementById('brightFillBar');

  // Live Page (Focus Timer + Telemetry + Shelf / Clip History)
  const presetChips = Array.from(document.querySelectorAll('.preset-chip'));
  const timerDisplay = document.getElementById('timerDisplay');
  const whiteNoiseBtn = document.getElementById('whiteNoiseBtn');
  const timerToggleBtn = document.getElementById('timerToggleBtn');
  const timerResetBtn = document.getElementById('timerResetBtn');
  const statCpu = document.getElementById('statCpu');
  const statRam = document.getElementById('statRam');
  const statNetDown = document.getElementById('statNetDown');
  const statNetUp = document.getElementById('statNetUp');
  const tabShelfFiles = document.getElementById('tabShelfFiles');
  const tabShelfClips = document.getElementById('tabShelfClips');
  const clipCountVal = document.getElementById('clipCountVal');
  const openShelfDirQuickBtn = document.getElementById('openShelfDirQuickBtn');
  const shelfList = document.getElementById('shelfList');
  const clipHistoryList = document.getElementById('clipHistoryList');

  // Page 3 Hub elements (Launcher / Notes / Countdowns)
  const tabHubApps = document.getElementById('tabHubApps');
  const tabHubNotes = document.getElementById('tabHubNotes');
  const tabHubCountdowns = document.getElementById('tabHubCountdowns');
  const hubPanelApps = document.getElementById('hubPanelApps');
  const hubPanelNotes = document.getElementById('hubPanelNotes');
  const hubPanelCountdowns = document.getElementById('hubPanelCountdowns');
  const toggleAddAppBtn = document.getElementById('toggleAddAppBtn');
  const addNoteBtn = document.getElementById('addNoteBtn');
  const cdHeaderBtns = document.getElementById('cdHeaderBtns');
  const toggleAutoHolidaysBtn = document.getElementById('toggleAutoHolidaysBtn');
  const toggleAddCdBtn = document.getElementById('toggleAddCdBtn');
  const addLauncherForm = document.getElementById('addLauncherForm');
  const inputAppName = document.getElementById('inputAppName');
  const inputAppIcon = document.getElementById('inputAppIcon');
  const inputAppTarget = document.getElementById('inputAppTarget');
  const pickAppFileBtn = document.getElementById('pickAppFileBtn');
  const pickAppFolderBtn = document.getElementById('pickAppFolderBtn');
  const launcherGrid = document.getElementById('launcherGrid');
  const notesTabsList = document.getElementById('notesTabsList');
  const pinNoteBtn = document.getElementById('pinNoteBtn');
  const copyNoteBtn = document.getElementById('copyNoteBtn');
  const delNoteBtn = document.getElementById('delNoteBtn');
  const noteTextarea = document.getElementById('noteTextarea');
  const offWorkCountdownText = document.getElementById('offWorkCountdownText');
  const offWorkProgressBar = document.getElementById('offWorkProgressBar');
  const btnOffWorkTime = document.getElementById('btnOffWorkTime');
  const offWorkTimeText = document.getElementById('offWorkTimeText');
  const addCountdownForm = document.getElementById('addCountdownForm');
  const inputCdTitle = document.getElementById('inputCdTitle');
  const btnCdDateTrigger = document.getElementById('btnCdDateTrigger');
  const cdDateText = document.getElementById('cdDateText');
  const countdownsList = document.getElementById('countdownsList');

  // Theme-matched In-Card Custom Date Picker elements
  const customDateModal = document.getElementById('customDateModal');
  const dpPrevMonth = document.getElementById('dpPrevMonth');
  const dpNextMonth = document.getElementById('dpNextMonth');
  const dpMonthLabel = document.getElementById('dpMonthLabel');
  const dpDaysGrid = document.getElementById('dpDaysGrid');
  const dpTodayBtn = document.getElementById('dpTodayBtn');
  const dpCloseBtn = document.getElementById('dpCloseBtn');

  // Theme-matched In-Card Custom Time Picker elements
  const customTimeModal = document.getElementById('customTimeModal');
  const tpModalTitle = document.getElementById('tpModalTitle');
  const tpPreviewVal = document.getElementById('tpPreviewVal');
  const tpHoursList = document.getElementById('tpHoursList');
  const tpMinsList = document.getElementById('tpMinsList');
  const tpClearBtn = document.getElementById('tpClearBtn');
  const tpCancelBtn = document.getElementById('tpCancelBtn');
  const tpConfirmBtn = document.getElementById('tpConfirmBtn');

  // Settings elements
  const backFromSettingsBtn = document.getElementById('backFromSettingsBtn');
  const segThemeOled = document.getElementById('segThemeOled');
  const segThemeDark = document.getElementById('segThemeDark');
  const segThemeLight = document.getElementById('segThemeLight');
  const chkAutoTheme = document.getElementById('chkAutoTheme');
  const autoThemeConfigRow = document.getElementById('autoThemeConfigRow');
  const btnAutoDayTime = document.getElementById('btnAutoDayTime');
  const autoDayTimeText = document.getElementById('autoDayTimeText');
  const btnAutoNightTime = document.getElementById('btnAutoNightTime');
  const autoNightTimeText = document.getElementById('autoNightTimeText');
  const btnNightDark = document.getElementById('btnNightDark');
  const btnNightOled = document.getElementById('btnNightOled');
  const segPillNormal = document.getElementById('segPillNormal');
  const segPillCompact = document.getElementById('segPillCompact');
  const opacitySlider = document.getElementById('opacitySlider');
  const opacityVal = document.getElementById('opacityVal');
  const settingsBrightSlider = document.getElementById('settingsBrightSlider');
  const settingsBrightVal = document.getElementById('settingsBrightVal');
  const settingsWarmthSlider = document.getElementById('settingsWarmthSlider');
  const settingsWarmthVal = document.getElementById('settingsWarmthVal');
  const segSpeedSlow = document.getElementById('segSpeedSlow');
  const segSpeedNormal = document.getElementById('segSpeedNormal');
  const segSpeedFast = document.getElementById('segSpeedFast');
  const dailyRepeatCount = document.getElementById('dailyRepeatCount');
  const resetDailyNowBtn = document.getElementById('resetDailyNowBtn');
  const chkLockCapsule = document.getElementById('chkLockCapsule');
  const chkHideFullscreen = document.getElementById('chkHideFullscreen');
  const healthBtns = Array.from(document.querySelectorAll('.health-btn'));
  const chkClipHistory = document.getElementById('chkClipHistory');
  const shotModeBtns = Array.from(document.querySelectorAll('.shot-mode-btn'));
  const inputWeatherCity = document.getElementById('inputWeatherCity');
  const refreshWeatherBtn = document.getElementById('refreshWeatherBtn');
  const segHover = document.getElementById('segHover');
  const segClick = document.getElementById('segClick');
  const segPillTask = document.getElementById('segPillTask');
  const segPillMedia = document.getElementById('segPillMedia');
  const segPillCycle = document.getElementById('segPillCycle');
  const pillWidthSlider = document.getElementById('pillWidthSlider');
  const pillWidthVal = document.getElementById('pillWidthVal');
  const chkHudToasts = document.getElementById('chkHudToasts');
  const chkAutoStart = document.getElementById('chkAutoStart');
  const chooseShelfDirBtn = document.getElementById('chooseShelfDirBtn');
  const openShelfDirBtn = document.getElementById('openShelfDirBtn');
  const shelfPathDisplay = document.getElementById('shelfPathDisplay');
  const chooseDataDirBtn = document.getElementById('chooseDataDirBtn');
  const openDataDirBtn = document.getElementById('openDataDirBtn');
  const dataPathDisplay = document.getElementById('dataPathDisplay');
  const chooseVideoDirBtn = document.getElementById('chooseVideoDirBtn');
  const openVideoDirBtn = document.getElementById('openVideoDirBtn');
  const videoPathDisplay = document.getElementById('videoPathDisplay');
  const exportDataBtn = document.getElementById('exportDataBtn');
  const importDataBtn = document.getElementById('importDataBtn');
  const migrationStatusText = document.getElementById('migrationStatusText');
  const quitAppBtn = document.getElementById('quitAppBtn');

  // Application State
  const state = {
    tasks: [],
    settings: {
      expandMode: 'hover',
      theme: 'dark',
      autoThemeEnabled: false,
      autoThemeDayTime: '08:00',
      autoThemeNightTime: '19:00',
      autoThemeNightStyle: 'dark',
      topMargin: 12,
      pillWidth: 210,
      pillCompact: false,
      opacity: 96,
      scrollSpeed: 'normal',
      hideOnFullscreen: true,
      healthReminderMinutes: 0,
      clipHistoryEnabled: true,
      screenshotCapture: true,
      screenshotMode: 'prompt',
      weatherCity: '',
      offWorkEnabled: true,
      offWorkTime: '18:00',
      autoHolidays: true,
      warmth: 0,
      pillMode: 'task',
      pinned: false,
      locked: false,
      hudToasts: true,
      pillPreferMedia: false,
      autoStart: false
    },
    shelf: [],
    clipHistory: [],
    quickApps: [],
    notes: [],
    countdowns: [],
    checkins: {},
    lastResetDate: '',
    paths: {
      dataDir: '',
      shelfDir: ''
    },
    weather: null,
    lyrics: {
      trackKey: '',
      lines: []
    },
    system: {
      media: {
        hasSession: false,
        title: '',
        artist: '',
        album: '',
        status: 'None',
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
    },
    expanded: false,
    activePage: 0, // 0 = Tasks, 1 = Media, 2 = Live, 3 = Hub
    hubTab: 'apps', // 'apps' | 'notes' | 'countdowns'
    activeNoteId: '',
    whiteNoiseMode: 'off', // 'off' | 'rain' | 'wind' | 'fire'
    subView: 'none', // 'none' | 'tasks' | 'checkin' | 'settings'
    shelfTab: 'files', // 'files' | 'clips'
    checkinViewMode: 'week', // 'week' | 'month'
    heatmapYear: new Date().getFullYear(),
    heatmapMonth: new Date().getMonth() + 1,
    selectedPendingIdx: 0,
    editingTaskId: null,
    selectedCheckinDate: '',
    isPointerInside: false,
    isDraggingWindow: false,
    // Timer
    timerTotalSec: 25 * 60,
    timerRemainSec: 25 * 60,
    timerRunning: false
  };

  let hoverOpenTimer = null;
  let hoverCloseTimer = null;
  let suppressHoverOpenUntil = 0;
  let hudTimeout = null;
  let hudActionHandler = null;
  let timerInterval = null;
  let healthInterval = null;
  let lastKnownVolume = null;
  let lastKnownCharging = null;
  let lastKnownTrack = '';
  let lastKnownAudioDevice = null;
  let lastKnownDrives = null;
  let rainAlertShownForDate = '';
  const remindedTaskKeys = new Set();
  let ignoreVolumeSliderSync = false;
  let ignoreBrightSliderSync = false;
  let brightSendTimer = null;

  function getDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getTimeHM(date = new Date()) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }

  state.selectedCheckinDate = getDateKey();

  // =========================================================
  // CLOCK (Live Time + Chinese Date)
  // =========================================================
  const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const LUNAR_DAYS = ['', '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十', '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十'];
  const LUNAR_MONTHS = ['', '正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '腊月'];
  const SOLAR_TERMS_MD = {
    '1-5': '小寒', '1-20': '大寒', '2-4': '立春', '2-19': '雨水', '3-5': '惊蛰', '3-20': '春分',
    '4-5': '清明', '4-20': '谷雨', '5-5': '立夏', '5-21': '小满', '6-5': '芒种', '6-21': '夏至',
    '7-7': '小暑', '7-22': '大暑', '8-7': '立秋', '8-23': '处暑', '9-7': '白露', '9-23': '秋分',
    '10-8': '寒露', '10-23': '霜降', '11-7': '立冬', '11-22': '小雪', '12-7': '大雪', '12-21': '冬至'
  };
  let cachedLunarKey = '';
  let cachedLunarLabel = '';
  function getLunarOrTermLabel(now) {
    const key = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    if (key === cachedLunarKey) return cachedLunarLabel;
    cachedLunarKey = key;
    const term = SOLAR_TERMS_MD[`${now.getMonth() + 1}-${now.getDate()}`];
    if (term) {
      cachedLunarLabel = term;
      return cachedLunarLabel;
    }
    try {
      const fmt = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', { month: 'numeric', day: 'numeric' });
      const parts = fmt.formatToParts(now);
      const mRaw = parts.find((p) => p.type === 'month')?.value || '';
      const dRaw = parseInt(parts.find((p) => p.type === 'day')?.value || '0', 10);
      const isLeap = mRaw.includes('闰');
      const mNum = parseInt(mRaw.replace(/[^\d]/g, ''), 10);
      const mTxt = (isLeap ? '闰' : '') + (LUNAR_MONTHS[mNum] || mRaw);
      const dTxt = LUNAR_DAYS[dRaw] || '';
      cachedLunarLabel = mTxt && dTxt ? `${mTxt}${dTxt}` : '';
    } catch {
      cachedLunarLabel = '';
    }
    return cachedLunarLabel;
  }

  function updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    clockTime.textContent = `${hh}:${mm}`;
    const lunar = getLunarOrTermLabel(now);
    clockDate.textContent = `${now.getMonth() + 1}月${now.getDate()}日 ${WEEKDAYS[now.getDay()]}${lunar ? ' · ' + lunar : ''}`;
  }
  updateClock();
  setInterval(updateClock, 1000);

  // =========================================================
  // CLICK-THROUGH MOUSE HIT DETECTION (Bulletproof on Windows)
  // =========================================================
  let lastIgnoreState = true;
  function setClickThrough(ignore, force = false) {
    if (!force && lastIgnoreState === ignore) return;
    lastIgnoreState = ignore;
    window.islandAPI.setIgnoreMouse(ignore);
  }

  function dismissHudToast() {
    clearTimeout(hudTimeout);
    hudView.classList.add('hidden');
    hudActionBtn.classList.add('hidden');
    hudCloseBtn.classList.add('hidden');
    hudActionHandler = null;
    if (!state.expanded) {
      island.classList.remove('state-hud', 'has-action');
      island.classList.add('state-pill');
    }
    // HUD 关掉后若指针仍停在胶囊上，补一次悬停展开布防（否则要离开再回来才能展开）
    armHoverOpenIfEligible();
  }

  function clearHoverOpenTimer() {
    if (hoverOpenTimer) {
      clearTimeout(hoverOpenTimer);
      hoverOpenTimer = null;
    }
  }

  // 悬停展开判定（可重入）。原实现在“已在内”时直接 return，留下两种粘滞死区：
  // ① 带按钮的 HUD（如截图“存中转站”）期间进入 → 永不布防，HUD 关掉后指针
  //   仍停在胶囊上就再也不展开；② pauseHoverOpen 抑制窗内进入 → 同样永不展开。
  // 表现为“时好时坏”（离开再回来就好了）。现在命中检测可反复补布防；
  // 未触发前不重置计时，抑制窗到期后自动补一次。
  function armHoverOpenIfEligible() {
    if (state.settings.locked) return;
    if (!state.isPointerInside) return;
    if (state.expanded) return;
    if (hudActionHandler !== null) return;
    if (state.settings.expandMode !== 'hover') return;
    if (hoverOpenTimer) return; // 已有待触发的判定，别重置计时
    if (Date.now() < suppressHoverOpenUntil) {
      hoverOpenTimer = setTimeout(() => {
        hoverOpenTimer = null;
        armHoverOpenIfEligible();
      }, suppressHoverOpenUntil - Date.now() + 20);
      return;
    }
    hoverOpenTimer = setTimeout(() => {
      hoverOpenTimer = null;
      if (state.isPointerInside && !state.expanded && hudActionHandler === null && Date.now() >= suppressHoverOpenUntil) {
        expandIsland();
      }
    }, 90);
  }

  function handlePointerEnterIsland() {
    if (state.settings.locked) return;
    if (state.isPointerInside) {
      // 已判定在内：允许补布防（HUD/抑制窗结束后指针未离开也能正常展开）
      armHoverOpenIfEligible();
      return;
    }
    state.isPointerInside = true;
    setClickThrough(false);
    clearTimeout(hoverCloseTimer);

    // When an interactive HUD (e.g. "存中转站") is active, pause its auto-hide timer
    // and DO NOT auto-expand on hover so the user can comfortably click the button!
    if (hudActionHandler !== null) {
      clearHoverOpenTimer();
      clearTimeout(hudTimeout);
      return;
    }
    armHoverOpenIfEligible();
  }

  function handlePointerLeaveIsland() {
    if (state.isDraggingWindow) return;
    if (!state.isPointerInside) return;
    state.isPointerInside = false;
    clearHoverOpenTimer();
    setClickThrough(true);

    // Resume gentle auto-dismiss after leaving an interactive HUD
    if (!state.expanded && hudActionHandler !== null) {
      clearTimeout(hudTimeout);
      hudTimeout = setTimeout(() => {
        if (!state.isPointerInside) dismissHudToast();
      }, 2200);
      return;
    }

  function isAnyModalOpen() {
    return !customDateModal.classList.contains('hidden') || !customTimeModal.classList.contains('hidden');
  }

    if (state.expanded && !state.settings.pinned && state.subView === 'none' && !isAnyModalOpen()) {
      clearTimeout(hoverCloseTimer);
      hoverCloseTimer = setTimeout(() => {
        if (!state.isPointerInside && !state.settings.pinned && state.subView === 'none' && !isAnyModalOpen()) {
          collapseIsland();
        }
      }, 360);
    }
  }

  // Hit-test via forwarded mousemove so fast cursor motion never misses the pill.
  // 点对点转发在 Win11 上频率很高，限流到 ~30fps，避免 getBoundingClientRect 频繁触发布局。
  let lastHitTestAt = 0;
  window.addEventListener('mousemove', (e) => {
    if (state.isDraggingWindow) return;
    const nowMs = performance.now();
    if (nowMs - lastHitTestAt < 32) return;
    lastHitTestAt = nowMs;
    const rect = island.getBoundingClientRect();
    const pad = 4;
    const inside =
      e.clientX >= rect.left - pad &&
      e.clientX <= rect.right + pad &&
      e.clientY >= rect.top - pad &&
      e.clientY <= rect.bottom + pad;

    if (inside) {
      handlePointerEnterIsland();
    } else {
      handlePointerLeaveIsland();
    }
  });

  island.addEventListener('mouseenter', handlePointerEnterIsland);
  island.addEventListener('mouseleave', handlePointerLeaveIsland);

  // 兜底命中检测：主进程以 ~8fps 推送窗口相对光标坐标。
  // Win11 上 {forward:true} 的 mousemove 转发在窗口重建分层（moveTop/置顶维护）后
  // 会静默失效，上面的 forwarded mousemove 与 mouseenter/leave 会整段停摆，悬停
  // 展开就“时好时坏”。此 IPC 通道不依赖转发，保证悬停检测始终有输入。
  // 注意：主进程坐标是窗口 DIP，而页面经 setZoomFactor(uiScale) 缩放（默认 1.3），
  // getBoundingClientRect 是 CSS 像素——必须按 innerWidth/winW 换算，否则两路
  // 命中检测在不同坐标系里互相打架，90ms 展开计时器被反复取消，依旧时好时坏。
  if (window.islandAPI.onCursorPos) {
    window.islandAPI.onCursorPos((pos) => {
      if (state.isDraggingWindow) return;
      const sx = pos.winW > 0 ? window.innerWidth / pos.winW : 1;
      const sy = pos.winH > 0 ? window.innerHeight / pos.winH : 1;
      const px = pos.x * sx;
      const py = pos.y * sy;
      const rect = island.getBoundingClientRect();
      const pad = 4;
      const inside =
        px >= rect.left - pad &&
        px <= rect.right + pad &&
        py >= rect.top - pad &&
        py <= rect.bottom + pad;
      if (inside) {
        handlePointerEnterIsland();
      } else {
        handlePointerLeaveIsland();
      }
    });
  }

  // Clicking collapsed pill expands immediately (except clicking play/pause or after dragging)
  let suppressNextPillClick = false;
  island.addEventListener('click', (e) => {
    if (suppressNextPillClick) {
      suppressNextPillClick = false;
      return;
    }
    if (state.expanded) return;
    if (hudActionHandler !== null) return;
    if (e.target.closest('#pillMediaBtn, #hudActionBtn, #hudCloseBtn')) return;
    expandIsland();
  });

  // Scroll wheel over expanded island switches pages ONLY when not on sliders, modals, drawers, or scrollable lists
  island.addEventListener('wheel', (e) => {
    if (!state.expanded || state.subView !== 'none') return;
    // Block page switch if any in-card modal or tool drawer is open
    const blockingOverlays = ['#v3Modal', '#customDateModal', '#customTimeModal', '#toolSubDrawer', '#studySubDrawer', '#weatherDetailModal', '#mktPresetModal', '#marketAddForm'];
    for (const sel of blockingOverlays) {
      const ov = document.querySelector(sel);
      if (ov && !ov.classList.contains('hidden')) return;
    }
    if (document.querySelector('.custom-color-modal:not(.hidden)')) return;
    // Block on all sliders & known scrollable containers
    if (e.target.closest(
      'input[type="range"], .glass-pill-slider, .v3-mixer-range, ' +
      '.launcher-grid, .shelf-list, .note-textarea, .countdowns-list, .tp-scroll-col, ' +
      '.market-watch-list, .mkt-preset-chips, .notes-tabs-list, .pc-specs-list, ' +
      '.tool-drawer-body, .tool-search-results, .v3-modal-body, .date-modal-card'
    )) {
      // Smoothly map vertical wheel to horizontal scroll on horizontal strips
      const hStrip = e.target.closest('.shelf-list, .mkt-preset-chips, .notes-tabs-list');
      if (hStrip && hStrip.scrollWidth > hStrip.clientWidth + 2 && Math.abs(e.deltaY) > 0) {
        e.preventDefault();
        hStrip.scrollLeft += e.deltaY;
      }
      return;
    }
    // Dynamic check: if any ancestor up to #island is scrollable, let it scroll instead of switching pages
    let node = e.target;
    while (node && node !== island) {
      const cs = window.getComputedStyle(node);
      const canY = (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 2;
      const canX = (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && node.scrollWidth > node.clientWidth + 2;
      if (canY) return;
      if (canX) {
        e.preventDefault();
        node.scrollLeft += e.deltaY;
        return;
      }
      node = node.parentElement;
    }
    if (Math.abs(e.deltaY) < 12) return;
    e.preventDefault();
    const dir = e.deltaY > 0 ? 1 : -1;
    const count = Math.max(1, activePageIds.length);
    const next = (state.activePage + dir + count) % count;
    switchPage(next);
  }, { passive: false });

  // =========================================================
  // EXPAND / COLLAPSE / SUB-VIEWS
  // =========================================================
  function expandIsland() {
    clearTimeout(hudTimeout);
    hudView.classList.add('hidden');
    hudActionBtn.classList.add('hidden');
    hudCloseBtn.classList.add('hidden');
    hudActionHandler = null;
    island.classList.remove('state-hud', 'has-action', 'state-pill');
    island.classList.add('state-expanded');
    state.expanded = true;
    updateTallClass();
  }

  function collapseIsland() {
    customDateModal.classList.add('hidden');
    customTimeModal.classList.add('hidden');
    const v3m = document.getElementById('v3Modal');
    if (v3m) v3m.classList.add('hidden');
    const stDrawer = document.getElementById('studySubDrawer');
    if (stDrawer) stDrawer.classList.add('hidden');
    if (window.__v3GpuPollTimer) { clearInterval(window.__v3GpuPollTimer); window.__v3GpuPollTimer = null; }
    document.querySelectorAll('.custom-color-modal').forEach((m) => m.classList.add('hidden'));
    state.subView = 'none';
    updateSubViews();
    island.classList.remove('state-expanded', 'mode-tall', 'mode-heatmap', 'state-hud', 'has-action');
    island.classList.add('state-pill');
    state.expanded = false;
    setTimeout(async () => {
      updatePillMarquee();
      if (!state.expanded && !state.isDraggingWindow) {
        const nextDir = await window.islandAPI.syncExpandDir();
        if (nextDir && nextDir !== state.settings.expandDir) {
          state.settings.expandDir = nextDir;
          const isUp = nextDir === 'up';
          stage.classList.toggle('expand-up', isUp);
          stage.style.paddingTop = isUp ? '0px' : '12px';
        }
      }
    }, 460);
  }

  island.addEventListener('transitionend', (e) => {
    if (e.propertyName === 'width' && !state.expanded) {
      updatePillMarquee();
    }
  });

  function updateTallClass() {
    const isTall = state.expanded && state.subView !== 'none';
    const isHeatmap = isTall && state.subView === 'checkin' && state.checkinViewMode === 'month';
    island.classList.toggle('mode-tall', isTall);
    island.classList.toggle('mode-heatmap', isHeatmap);
  }

  function normalizePageSettings() {
    const REMOVED = ['study']; // 精简版：永久移除「知识与视频库」
    const rawOrder = Array.isArray(state.settings.pageOrder) ? state.settings.pageOrder : DEFAULT_PAGE_ORDER;
    const order = [];
    rawOrder.forEach((id) => {
      if (REMOVED.includes(id)) return;
      if (PAGE_META[id] && !order.includes(id)) order.push(id);
    });
    DEFAULT_PAGE_ORDER.forEach((id) => {
      if (REMOVED.includes(id)) return;
      if (!order.includes(id)) order.push(id);
    });
    const rawHidden = Array.isArray(state.settings.hiddenPages) ? state.settings.hiddenPages : [];
    const hidden = rawHidden.filter((id, idx) => PAGE_META[id] && rawHidden.indexOf(id) === idx && !REMOVED.includes(id));
    if (!hidden.includes('study')) hidden.push('study');
    let visible = order.filter((id) => !hidden.includes(id));
    if (visible.length === 0) {
      hidden.splice(hidden.indexOf(order[0]), 1);
      visible = [order[0]];
    }
    state.settings.pageOrder = order;
    state.settings.hiddenPages = hidden;
    return { order, hidden, visible };
  }

  function applyPageLayout(keepPageId = null) {
    const { visible } = normalizePageSettings();
    const prevId = keepPageId || state.activePageId || activePageIds[state.activePage] || visible[0];
    activePageIds = visible;

    if (pageDotsWrap) {
      pageDotsWrap.innerHTML = '';
      visible.forEach((id, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'page-dot';
        btn.dataset.page = String(idx);
        btn.dataset.pageId = id;
        btn.title = PAGE_META[id].label;
        btn.addEventListener('click', () => switchPage(idx));
        pageDotsWrap.appendChild(btn);
      });
      pageDots = Array.from(pageDotsWrap.querySelectorAll('.page-dot'));
    }

    let nextIdx = visible.indexOf(prevId);
    if (nextIdx < 0) nextIdx = 0;
    state.activePage = nextIdx;
    state.activePageId = visible[nextIdx];

    DEFAULT_PAGE_ORDER.forEach((id) => {
      const el = PAGE_META[id] && PAGE_META[id].el;
      if (el) el.classList.toggle('active', id === state.activePageId);
    });
    pageDots.forEach((dot, i) => dot.classList.toggle('active', i === nextIdx));
  }

  function switchPage(idx) {
    const count = activePageIds.length;
    if (!count) return;
    const safeIdx = Math.max(0, Math.min(idx, count - 1));
    const changed = state.expanded && state.activePage !== safeIdx;
    state.activePage = safeIdx;
    state.activePageId = activePageIds[safeIdx];
    state.subView = 'none';
    updateSubViews();
    DEFAULT_PAGE_ORDER.forEach((id) => {
      const el = PAGE_META[id] && PAGE_META[id].el;
      if (el) el.classList.toggle('active', id === state.activePageId);
    });
    pageDots.forEach((dot, i) => dot.classList.toggle('active', i === safeIdx));
    if (changed) playUiSfx('page');
  }

  function switchToPageId(pageId) {
    const idx = activePageIds.indexOf(pageId);
    if (idx >= 0) {
      switchPage(idx);
    }
  }

  function renderPageManager() {
    const listEl = document.getElementById('pageManagerList');
    if (!listEl) return;
    const { order, hidden } = normalizePageSettings();
    listEl.innerHTML = '';

    order.forEach((id, idx) => {
      const meta = PAGE_META[id];
      const isHidden = hidden.includes(id);
      const row = document.createElement('div');
      row.className = `page-mgr-row${isHidden ? ' is-hidden' : ''}`;
      row.innerHTML = `
        <span class="page-mgr-idx">${idx + 1}</span>
        <div class="page-mgr-info">
          <span class="page-mgr-name">${meta.label}</span>
          <span class="page-mgr-desc">${meta.desc}</span>
        </div>
        <div class="page-mgr-actions">
          <button type="button" class="page-mgr-move" data-dir="-1" title="上移一页" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="page-mgr-move" data-dir="1" title="下移一页" ${idx === order.length - 1 ? 'disabled' : ''}>↓</button>
          <label class="switch page-mgr-switch" title="${isHidden ? '显示此页' : '隐藏此页'}">
            <input type="checkbox" ${isHidden ? '' : 'checked'} />
            <span class="slider"></span>
          </label>
        </div>
      `;

      row.querySelectorAll('.page-mgr-move').forEach((btn) => {
        btn.addEventListener('click', () => {
          const dir = Number(btn.dataset.dir);
          const targetIdx = idx + dir;
          if (targetIdx < 0 || targetIdx >= order.length) return;
          const nextOrder = [...order];
          const [moved] = nextOrder.splice(idx, 1);
          nextOrder.splice(targetIdx, 0, moved);
          state.settings.pageOrder = nextOrder;
          applyPageLayout(state.activePageId);
          renderPageManager();
          saveAll();
        });
      });

      const chk = row.querySelector('input[type="checkbox"]');
      chk.addEventListener('change', () => {
        const nextHidden = new Set(hidden);
        if (chk.checked) {
          nextHidden.delete(id);
        } else {
          const visibleCount = order.filter((pid) => !nextHidden.has(pid)).length;
          if (visibleCount <= 1) {
            chk.checked = true;
            showExpandedToast('⚠️', '至少需要保留 1 个显示页面', '', 1800);
            return;
          }
          nextHidden.add(id);
        }
        state.settings.hiddenPages = Array.from(nextHidden);
        applyPageLayout(state.activePageId);
        renderPageManager();
        saveAll();
      });

      listEl.appendChild(row);
    });
  }

  const btnResetPages = document.getElementById('btnResetPages');
  if (btnResetPages) {
    btnResetPages.addEventListener('click', () => {
      state.settings.pageOrder = [...DEFAULT_PAGE_ORDER];
      state.settings.hiddenPages = [];
      applyPageLayout(state.activePageId);
      renderPageManager();
      saveAll();
      showExpandedToast('✓', '页面顺序与显隐已恢复默认', '', 1800);
    });
  }

  function openSubView(name) {
    state.subView = name;
    if (!state.expanded) expandIsland();
    updateSubViews();
  }

  function updateSubViews() {
    const inTasks = state.subView === 'tasks';
    const inCheckin = state.subView === 'checkin';
    const inSettings = state.subView === 'settings';

    pagesContainer.classList.toggle('hidden', inTasks || inCheckin || inSettings);
    taskListOverlay.classList.toggle('hidden', !inTasks);
    checkinOverlay.classList.toggle('hidden', !inCheckin);
    settingsOverlay.classList.toggle('hidden', !inSettings);
    settingsBtn.classList.toggle('active', inSettings);
    if (inCheckin) {
      renderCheckinView();
    }
    updateTallClass();
  }

  // =========================================================
  // EPHEMERAL DYNAMIC ISLAND HUD TOAST (Supports Image Thumb + Action Button)
  // =========================================================
  let expandedToastTimer = null;
  function showExpandedToast(icon, title, value = '', duration = 2200) {
    let el = document.getElementById('expandedToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'expandedToast';
      el.className = 'expanded-toast';
      const host = document.querySelector('.expanded-view') || island;
      host.appendChild(el);
    }
    el.innerHTML = '';
    const ic = document.createElement('span');
    ic.className = 'exp-toast-ico';
    ic.textContent = icon || '✦';
    const tx = document.createElement('span');
    tx.className = 'exp-toast-txt';
    tx.textContent = value ? `${title} · ${value}` : title;
    el.appendChild(ic);
    el.appendChild(tx);
    el.classList.add('show');
    clearTimeout(expandedToastTimer);
    expandedToastTimer = setTimeout(() => {
      el.classList.remove('show');
    }, Math.max(1200, duration));
  }

  let edgePulseTimer = null;
  function inferEdgePulseKind(icon = '', title = '') {
    const s = `${icon} ${title}`;
    if (/💌|微信|QQ|飞书|钉钉|新消息|未读/.test(s)) return 'message';
    if (/💰|金价|黄金|预警|涨|跌/.test(s)) return 'gold';
    if (/📡|🔋|断网|低电量|失败|警告|高温|大风/.test(s)) return 'alert';
    if (/⏰|🍅|👀|🌙|提醒|专注|护眼|休眠|倒计时/.test(s)) return 'remind';
    if (/⬇️|📸|✅|🏆|下载|中转站|完成|打卡|已复制|已清空/.test(s)) return 'success';
    return '';
  }

  function triggerEdgePulse(kind, durationMs = 2400) {
    if (!kind) return;
    const clsList = ['edge-pulse-message', 'edge-pulse-remind', 'edge-pulse-gold', 'edge-pulse-success', 'edge-pulse-alert'];
    island.classList.remove(...clsList);
    // Force reflow so rapid consecutive pulses restart animation cleanly
    void island.offsetWidth;
    island.classList.add(`edge-pulse-${kind}`);
    clearTimeout(edgePulseTimer);
    edgePulseTimer = setTimeout(() => {
      island.classList.remove(...clsList);
    }, Math.max(1200, durationMs));
  }

  function showHudToast({ icon, thumbUrl = '', title = '', value = '', progress = null, actionText = '', onAction = null, duration = 2600, force = false, pulseKind = '', multiItems = null }) {
    if (!force && !state.settings.hudToasts) return;
    const isMulti = Array.isArray(multiItems) && multiItems.length >= 2;
    const effectiveTitle = isMulti ? multiItems.map((m) => `${m.icon || ''} ${m.text || ''}`).join('  |  ') : title;
    const pKind = pulseKind || inferEdgePulseKind(icon, effectiveTitle);
    if (pKind) triggerEdgePulse(pKind, Math.max(2200, duration));
    if (state.expanded) {
      showExpandedToast(icon || (isMulti ? '💌' : '✦'), effectiveTitle, value, duration);
      return;
    }
    // Don't let passive system HUDs clobber an active interactive button HUD
    if (hudActionHandler !== null && typeof onAction !== 'function' && !force) return;

    clearTimeout(hudTimeout);
    clearHoverOpenTimer();

    const hudMultiCols = document.getElementById('hudMultiCols');
    const hudBodyEl = hudTitle ? hudTitle.parentElement : null;

    if (isMulti && hudMultiCols) {
      hudMultiCols.innerHTML = '';
      multiItems.slice(0, 3).forEach((it) => {
        const col = document.createElement('div');
        col.className = 'hud-multi-col';
        col.innerHTML = `<span class="hud-multi-ico"></span><span class="hud-multi-txt"></span>`;
        col.querySelector('.hud-multi-ico').textContent = it.icon || '💌';
        col.querySelector('.hud-multi-txt').textContent = it.text || '';
        hudMultiCols.appendChild(col);
      });
      hudMultiCols.classList.remove('hidden');
      hudIcon.classList.add('hidden');
      if (hudBodyEl) hudBodyEl.classList.add('hidden');
      hudValue.classList.add('hidden');
      hudActionBtn.classList.add('hidden');
      hudCloseBtn.classList.add('hidden');
      hudActionHandler = null;
      hudView.classList.remove('hud-centered');
      island.classList.remove('has-action');
    } else {
      if (hudMultiCols) hudMultiCols.classList.add('hidden');
      hudIcon.classList.remove('hidden');
      if (hudBodyEl) hudBodyEl.classList.remove('hidden');

      if (thumbUrl) {
        hudIcon.innerHTML = `<img src="${thumbUrl}" alt="" />`;
      } else {
        hudIcon.textContent = icon || '✦';
      }
      hudTitle.textContent = title;
      hudValue.textContent = value;

      if (typeof progress === 'number') {
        hudBarWrap.classList.remove('hidden');
        hudBarFill.style.width = `${Math.max(0, Math.min(100, progress))}%`;
      } else {
        hudBarWrap.classList.add('hidden');
      }

      hudActionHandler = typeof onAction === 'function' ? onAction : null;
      if (actionText && hudActionHandler) {
        hudActionBtn.textContent = actionText;
        hudActionBtn.classList.remove('hidden');
        hudCloseBtn.classList.remove('hidden');
        hudValue.classList.add('hidden');
        island.classList.add('has-action');
      } else {
        hudActionBtn.classList.add('hidden');
        hudCloseBtn.classList.add('hidden');
        hudValue.classList.remove('hidden');
        island.classList.remove('has-action');
      }

      // Center simple text/notification HUDs cleanly inside the capsule
      const shouldCenter = typeof progress !== 'number' && !actionText && !value;
      hudView.classList.toggle('hud-centered', shouldCenter);
    }

    hudView.classList.remove('hidden');
    island.classList.remove('state-pill');
    island.classList.add('state-hud');

    // If pointer is already inside an interactive HUD, keep it open until user acts or leaves
    if (hudActionHandler && state.isPointerInside) return;

    hudTimeout = setTimeout(() => {
      dismissHudToast();
    }, duration);
  }

  hudActionBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    const fn = hudActionHandler;
    dismissHudToast();
    if (typeof fn === 'function') {
      await fn();
    }
  });

  hudCloseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    dismissHudToast();
  });

  const DEFAULT_SOUND_PROFILES = {
    message: 'wechat',
    weather: 'weather',
    device: 'device',
    remind: 'chime',
    alert: 'radar'
  };

  function getSoundSelection(kind = 'remind') {
    const profiles = (state.settings && state.settings.soundProfiles) || {};
    if (profiles[kind]) return profiles[kind];
    if (kind === 'remind' && state.settings && state.settings.customSoundPath) {
      return `file:${state.settings.customSoundPath}`;
    }
    return DEFAULT_SOUND_PROFILES[kind] || 'chime';
  }

  // Multi-preset Apple-style Web Audio synth + custom .mp3/.wav per-event player
  function playChime(kind = 'remind', opts = {}) {
    return new Promise((resolve) => {
      try {
        const sel = (opts && opts.forcePreset) ? opts.forcePreset : getSoundSelection(kind);
        if (!sel || sel === 'mute') return resolve();

        const volRaw = state.settings && typeof state.settings.alertSoundVolume === 'number'
          ? state.settings.alertSoundVolume : 80;
        const volRatio = Math.max(0, Math.min(1, volRaw / 100));
        if (volRatio <= 0.001) return resolve();

        if (String(sel).startsWith('file:')) {
          const fp = String(sel).slice(5);
          if (fp) {
            const audio = new Audio(`file:///${fp.replace(/\\/g, '/')}`);
            audio.volume = volRatio;
            const done = () => resolve();
            const guard = setTimeout(done, 2600);
            audio.onended = () => { clearTimeout(guard); done(); };
            audio.onerror = () => { clearTimeout(guard); done(); };
            audio.play().catch(() => { clearTimeout(guard); done(); });
            return;
          }
        }

        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return resolve();
        const actx = new AC();
        const now = actx.currentTime;
        const volBoost = volRatio * 3.1; // Clear, audible volume curve up to ~0.55 peak at 100%

        const playNotes = (list, type = 'sine', vol = 0.16) => {
          let maxEnd = 0;
          list.forEach(([freq, offset, dur, gainPeak]) => {
            const osc = actx.createOscillator();
            const g = actx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, now + offset);
            const t0 = now + offset;
            const pk = Math.min(0.62, (gainPeak || vol) * volBoost);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.exponentialRampToValueAtTime(Math.max(0.002, pk), t0 + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            osc.connect(g);
            g.connect(actx.destination);
            osc.start(t0);
            osc.stop(t0 + dur + 0.03);
            if (offset + dur > maxEnd) maxEnd = offset + dur;
          });
          setTimeout(() => {
            try { actx.close(); } catch {}
            resolve();
          }, Math.round((maxEnd + 0.08) * 1000));
        };

        if (sel === 'wechat') {
          // 轻灵水滴：清脆双水滴叮咚
          playNotes([[987.77, 0, 0.16, 0.15], [1318.51, 0.11, 0.24, 0.17]], 'sine');
        } else if (sel === 'weather') {
          // 天气警报：清亮广播三连提示音（播报前引导音）
          playNotes([[783.99, 0, 0.20, 0.16], [987.77, 0.16, 0.20, 0.16], [1174.66, 0.32, 0.34, 0.18]], 'triangle');
        } else if (sel === 'device') {
          // 设备叮咚：硬件插拔清脆上升音
          playNotes([[523.25, 0, 0.14, 0.16], [783.99, 0.10, 0.28, 0.18]], 'triangle');
        } else if (sel === 'bell') {
          // 禅意铃声：柔和余韵轻铃
          playNotes([[659.25, 0, 0.68, 0.15], [1318.51, 0, 0.45, 0.06]], 'sine');
        } else if (sel === 'radar') {
          // 雷达提示：科技感短促双脉冲
          playNotes([[880.0, 0, 0.13, 0.16], [880.0, 0.18, 0.18, 0.18]], 'sine');
        } else {
          // 默认清脆和弦 (chime)
          playNotes([[587.33, 0, 0.48, 0.15], [880.0, 0.13, 0.48, 0.15], [1174.66, 0.26, 0.50, 0.16]], 'sine');
        }
      } catch {
        resolve();
      }
    });
  }

  // Zero-latency persistent Web Audio tactile UI SFX engine (click / toggle / slide / page)
  const DEFAULT_UI_SFX = { click: 'tap', toggle: 'pop', slide: 'tick', page: 'whoosh' };
  let sharedUiAudioCtx = null;
  const lastUiSfxAt = { click: 0, toggle: 0, slide: 0, page: 0 };

  function getSharedUiAudioCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!sharedUiAudioCtx || sharedUiAudioCtx.state === 'closed') {
      sharedUiAudioCtx = new AC();
    }
    if (sharedUiAudioCtx.state === 'suspended') {
      sharedUiAudioCtx.resume().catch(() => {});
    }
    return sharedUiAudioCtx;
  }

  function playUiSfx(kind = 'click', opts = {}) {
    try {
      const forcePreview = Boolean(opts && opts.preview);
      if (!forcePreview && state.settings && state.settings.uiSfxEnabled === false) return;

      const nowMs = performance.now();
      const minGap = kind === 'slide' ? 55 : 32;
      if (!forcePreview && nowMs - (lastUiSfxAt[kind] || 0) < minGap) return;
      lastUiSfxAt[kind] = nowMs;

      const profiles = (state.settings && state.settings.uiSfxProfiles) || {};
      const sel = (opts && opts.forcePreset) || profiles[kind] || DEFAULT_UI_SFX[kind] || 'tap';
      if (!sel || sel === 'mute') return;

      const volRaw = state.settings && typeof state.settings.uiSfxVolume === 'number'
        ? state.settings.uiSfxVolume : 75;
      const volRatio = Math.max(0, Math.min(1, volRaw / 100));
      if (volRatio <= 0.001) return;

      if (String(sel).startsWith('file:')) {
        const fp = String(sel).slice(5);
        if (fp) {
          const audio = new Audio(`file:///${fp.replace(/\\/g, '/')}`);
          audio.volume = volRatio;
          audio.play().catch(() => {});
          return;
        }
      }

      const actx = getSharedUiAudioCtx();
      if (!actx) return;
      const t = actx.currentTime;
      const sc = (base) => Math.max(0.002, Math.min(0.45, base * volRatio * 3.4));

      if (sel === 'tap') {
        // 轻脆微点：极短玻璃轻敲
        const osc = actx.createOscillator();
        const g = actx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1180, t);
        osc.frequency.exponentialRampToValueAtTime(520, t + 0.032);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(sc(0.085), t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
        osc.connect(g); g.connect(actx.destination);
        osc.start(t); osc.stop(t + 0.042);
      } else if (sel === 'pop') {
        // 气泡轻弹：柔和上扬波普音
        const osc = actx.createOscillator();
        const g = actx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, t);
        osc.frequency.exponentialRampToValueAtTime(860, t + 0.055);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(sc(0.095), t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.068);
        osc.connect(g); g.connect(actx.destination);
        osc.start(t); osc.stop(t + 0.072);
      } else if (sel === 'tick') {
        // 表冠刻度：Apple Watch 数码表冠微机械刻度
        const osc = actx.createOscillator();
        const g = actx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1650, t);
        osc.frequency.exponentialRampToValueAtTime(700, t + 0.018);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(sc(0.068), t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
        osc.connect(g); g.connect(actx.destination);
        osc.start(t); osc.stop(t + 0.025);
      } else if (sel === 'whoosh') {
        // 轻风切页：柔和极短空气滑过音
        const len = Math.floor(actx.sampleRate * 0.085);
        const buf = actx.createBuffer(1, len, actx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = actx.createBufferSource();
        src.buffer = buf;
        const filt = actx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(900, t);
        filt.frequency.exponentialRampToValueAtTime(2400, t + 0.075);
        filt.Q.value = 1.6;
        const g = actx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(sc(0.075), t + 0.022);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.082);
        src.connect(filt); filt.connect(g); g.connect(actx.destination);
        src.start(t);
      } else if (sel === 'mech') {
        // 机械键轴：清脆微轴咔哒
        const osc = actx.createOscillator();
        const g = actx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(920, t);
        osc.frequency.exponentialRampToValueAtTime(280, t + 0.022);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(sc(0.045), t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
        osc.connect(g); g.connect(actx.destination);
        osc.start(t); osc.stop(t + 0.03);
      } else if (sel === 'drop') {
        // 清润水珠：晶莹微水滴
        const osc = actx.createOscillator();
        const g = actx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(680, t);
        osc.frequency.exponentialRampToValueAtTime(1420, t + 0.048);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(sc(0.08), t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.056);
        osc.connect(g); g.connect(actx.destination);
        osc.start(t); osc.stop(t + 0.06);
      }
    } catch {}
  }

  // Global delegated tactile sound hooks across the entire island
  island.addEventListener('pointerdown', (e) => {
    const t = e.target;
    if (!t || typeof t.closest !== 'function') return;
    if (t.closest('#soundPresetRow, #uiSfxPresetRow, #btnTestSound, #btnTestUiSfx, #btnTestWeatherVoice, #btnStudySpeak, .switch')) return;
    const hit = t.closest('button, .mini-tab, .seg-btn, .tool-tile, .v3-tab-pill, .page-dot, .icon-btn, .circle-nav-btn, .chip-subtle-btn, .shelf-action-btn, .accent-dot, .glow-dot');
    if (hit && !hit.disabled) {
      playUiSfx('click');
    }
  }, { passive: true });

  island.addEventListener('change', (e) => {
    const t = e.target;
    if (t && t.tagName === 'INPUT' && t.type === 'checkbox') {
      playUiSfx('toggle');
    }
  }, { passive: true });

  island.addEventListener('input', (e) => {
    const t = e.target;
    if (t && t.tagName === 'INPUT' && t.type === 'range') {
      playUiSfx('slide');
    }
  }, { passive: true });

  island.addEventListener('pointermove', (e) => {
    if (e.buttons === 1 && e.target && typeof e.target.closest === 'function' && e.target.closest('.glass-pill-slider')) {
      playUiSfx('slide');
    }
  }, { passive: true });

  island.addEventListener('wheel', (e) => {
    if (!state.expanded) return;
    let node = e.target;
    while (node && node !== island) {
      const cs = window.getComputedStyle(node);
      const canY = (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && node.scrollHeight > node.clientHeight + 2;
      const canX = (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && node.scrollWidth > node.clientWidth + 2;
      if (canY || canX) {
        if (Math.abs(e.deltaY) >= 14 || Math.abs(e.deltaX) >= 14) {
          playUiSfx('slide');
        }
        return;
      }
      node = node.parentElement;
    }
  }, { passive: true });

  // =========================================================
  // RENDERING: TASKS, PILL, MEDIA, LIVE, SETTINGS
  // =========================================================
  function getPendingTasks() {
    return state.tasks.filter((t) => !t.done);
  }

  function getCategoryClass(cat) {
    return CATEGORY_CLASS[cat] || 'cat-work';
  }

  // =========================================================
  // PILL LEFT-RIGHT SMOOTH SCROLL LOOP & LIVE LYRICS ENGINE
  // =========================================================
  let currentPillTitleText = '';
  let lastAppliedArtSrc = '';
  let lastAppliedSubText = '';
  let lastAppliedDotClass = '';
  let lastMarqueeKey = '';
  let lyricCycleIdx = 0;
  let lastLyricCycleAt = Date.now();
  let lastSeenMediaPos = -1;
  let timelineIsMoving = false;
  let lastLyricTrackKey = '';

  function setPillTitleText(text, isLyricLine = false) {
    const clean = String(text || '');
    const textChanged = clean !== currentPillTitleText;

    if (textChanged) {
      currentPillTitleText = clean;
      pillTitle.textContent = clean;

      if (isLyricLine) {
        pillTitleWrap.classList.remove('lyric-fade');
        requestAnimationFrame(() => {
          pillTitleWrap.classList.add('lyric-fade');
        });
      } else {
        pillTitleWrap.classList.remove('lyric-fade');
      }
    }

    updatePillMarquee(textChanged);
  }

  function updatePillMarquee(forceRestart = false) {
    if (!pillTitleWrap || !pillTitle) return;
    if (state.expanded) return;

    const textW = Math.ceil(pillTitle.scrollWidth);
    const wrapW = Math.floor(pillTitleWrap.clientWidth);
    if (wrapW <= 0) return;

    const speedMap = { slow: 10, normal: 16, fast: 26 };
    const pxPerSec = speedMap[state.settings.scrollSpeed] || 16;

    const key = `${currentPillTitleText}|${textW}|${wrapW}|${pxPerSec}`;
    if (!forceRestart && key === lastMarqueeKey) return;
    lastMarqueeKey = key;

    const overflow = textW - wrapW;
    if (overflow > 2) {
      const travel = overflow + 10;
      const singleWayGlideSec = Math.max(2.6, travel / pxPerSec);
      const durSec = Math.max(6.8, Math.min(34, singleWayGlideSec / 0.38));
      pillTitleTrack.style.setProperty('--scroll-dist', `-${travel}px`);
      pillTitleTrack.style.setProperty('--scroll-dur', `${durSec.toFixed(2)}s`);
      if (forceRestart && pillTitleWrap.classList.contains('is-marquee')) {
        pillTitleWrap.classList.remove('is-marquee');
        requestAnimationFrame(() => {
          pillTitleWrap.classList.add('is-marquee');
        });
      } else {
        pillTitleWrap.classList.add('is-marquee');
      }
    } else {
      pillTitleWrap.classList.remove('is-marquee');
    }
  }

  if (typeof ResizeObserver !== 'undefined' && pillTitleWrap) {
    new ResizeObserver(() => updatePillMarquee(false)).observe(pillTitleWrap);
  }

  function getActiveMusicLyricLine() {
    const media = state.system.media;
    if (!media || !media.hasSession || !media.title) return '';
    const trackKey = `${media.title}|${media.artist || ''}`;

    if (trackKey !== lastLyricTrackKey) {
      lastLyricTrackKey = trackKey;
      lyricCycleIdx = 0;
      lastLyricCycleAt = Date.now();
      lastSeenMediaPos = media.positionSec || 0;
      timelineIsMoving = false;
    } else if (typeof media.positionSec === 'number' && media.positionSec > 0 && media.positionSec !== lastSeenMediaPos) {
      timelineIsMoving = true;
      lastSeenMediaPos = media.positionSec;
    }

    const lines = (state.lyrics && state.lyrics.trackKey === trackKey && Array.isArray(state.lyrics.lines))
      ? state.lyrics.lines
      : [];

    const isPlaying = media.status === 'Playing';

    if (lines.length > 0) {
      const hasTimed = lines.some((l) => l.time >= 0);
      // Mode A: Exact timestamp sync when player reports live playback timeline
      if (hasTimed && timelineIsMoving && media.positionSec > 0) {
        const elapsed = (isPlaying && media.lastUpdatedMs > 0)
          ? Math.max(0, (Date.now() - media.lastUpdatedMs) / 1000)
          : 0;
        const curSec = media.positionSec + Math.min(elapsed, 4);
        let activeIdx = 0;
        for (let i = 0; i < lines.length; i += 1) {
          if (lines[i].time <= curSec + 0.35) activeIdx = i;
          else break;
        }
        return lines[activeIdx].text;
      }

      // Mode B: Calm sequential loop through song's real lyric lines (4.6s per line)
      const now = Date.now();
      if (isPlaying && now - lastLyricCycleAt >= 4600) {
        lyricCycleIdx = (lyricCycleIdx + 1) % lines.length;
        lastLyricCycleAt = now;
      }
      return lines[lyricCycleIdx % lines.length].text;
    }

    // Fallback when song has no online LRC (e.g. instrumental): cycle title / artist cleanly
    const fallbackLines = [media.title];
    if (media.artist) fallbackLines.push(`♪ ${media.artist} · ${media.title}`);
    if (media.album && media.album !== media.title) fallbackLines.push(`💿 ${media.album}`);
    const now = Date.now();
    if (isPlaying && fallbackLines.length > 1 && now - lastLyricCycleAt >= 4800) {
      lyricCycleIdx = (lyricCycleIdx + 1) % fallbackLines.length;
      lastLyricCycleAt = now;
    }
    return fallbackLines[lyricCycleIdx % fallbackLines.length];
  }

  let pillCycleSlot = 0;
  let lastRenderedPillSlideType = 'task';

  function getPillMode() {
    if (['task', 'media', 'cycle'].includes(state.settings.pillMode)) {
      return state.settings.pillMode;
    }
    return state.settings.pillPreferMedia ? 'media' : 'task';
  }

  function getCountdownPillSlide() {
    const now = new Date();
    const restInfo = isRestDayToday(now);
    if (restInfo.rest) {
      return { title: restInfo.label, sub: '好好休息，享受生活', dotClass: 'cat-dot cat-personal' };
    }
    // Prefer live off-work countdown if enabled and before off-work time today
    const timeStr = state.settings.offWorkTime || '18:00';
    const parts = timeStr.split(':');
    if (state.settings.offWorkEnabled !== false && parts.length === 2) {
      const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Number(parts[0]), Number(parts[1]), 0);
      const diffSec = Math.floor((target.getTime() - now.getTime()) / 1000);
      if (diffSec > 0) {
        const hh = Math.floor(diffSec / 3600);
        const mm = Math.floor((diffSec % 3600) / 60);
        const label = hh > 0 ? `距下班 ${hh}小时${mm}分` : `距下班 ${mm} 分钟`;
        return { title: label, sub: `下班时间 ${timeStr}`, dotClass: 'cat-dot cat-study' };
      }
    }
    // Otherwise roll recurring countdowns and show nearest upcoming countdown or holiday
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    let rolled = false;
    const rawList = Array.isArray(state.countdowns) ? state.countdowns : [];
    rawList.forEach((cd) => {
      if (cd && (cd.cycle === 'monthly' || cd.cycle === 'yearly') && cd.date) {
        const d = new Date(`${cd.date}T00:00:00`);
        if (!Number.isNaN(d.getTime())) {
          while (d.getTime() < todayStart.getTime()) {
            if (cd.cycle === 'monthly') d.setMonth(d.getMonth() + 1);
            else d.setFullYear(d.getFullYear() + 1);
            rolled = true;
          }
          const nextStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          if (nextStr !== cd.date) cd.date = nextStr;
        }
      }
    });
    if (rolled) saveAll();
    const todayKey = getDateKey(todayStart);
    const customList = rawList.filter((c) => c && c.date >= todayKey);
    const holidays = getUpcomingHolidays();
    const all = [...customList, ...holidays].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    if (all.length > 0) {
      const nearest = all[0];
      const days = Math.round((new Date(`${nearest.date}T00:00:00`).getTime() - todayStart.getTime()) / 86400000);
      return {
        title: nearest.title,
        sub: days === 0 ? '就在今天 🎉' : `倒数 · 还有 ${days} 天`,
        dotClass: 'cat-dot cat-study'
      };
    }
    return null;
  }

  let optimisticPlaying = null;
  let optimisticMediaLockUntil = 0;

  function renderPill() {
    const pending = getPendingTasks();
    const media = state.system.media;
    const isPlaying = media.hasSession && (
      optimisticPlaying !== null && Date.now() < optimisticMediaLockUntil
        ? (media.status === (optimisticPlaying ? 'Playing' : 'Paused')
            ? ((optimisticPlaying = null), media.status === 'Playing')
            : optimisticPlaying)
        : media.status === 'Playing'
    );
    if (optimisticPlaying !== null && Date.now() >= optimisticMediaLockUntil) {
      optimisticPlaying = null;
    }
    if (optimisticPlaying !== null && media.hasSession) {
      media.status = optimisticPlaying ? 'Playing' : 'Paused';
    }

    // CRITICAL PERFORMANCE: Only touch <img> .src when artwork actually changes!
    const artSrc = media.thumbnail || DEFAULT_ART_SVG;
    if (artSrc !== lastAppliedArtSrc) {
      lastAppliedArtSrc = artSrc;
      pillCoverImg.src = artSrc;
      headerCoverImg.src = artSrc;
      mediaArtImg.src = artSrc;
    }

    // Play/pause icons + subtle vinyl spin
    pillPlayIcon.classList.toggle('hidden', isPlaying);
    pillPauseIcon.classList.toggle('hidden', !isPlaying);
    headerPlayIcon.classList.toggle('hidden', isPlaying);
    headerPauseIcon.classList.toggle('hidden', !isPlaying);
    pillMediaBtn.classList.toggle('spinning', isPlaying);
    headerMediaBtn.classList.toggle('spinning', isPlaying);

    const mode = getPillMode();
    let activeSlideType = 'task';
    if (mode === 'media') {
      activeSlideType = (media.hasSession && media.title) ? 'media' : 'task';
    } else if (mode === 'cycle') {
      const available = [];
      if (pending.length > 0) available.push('task');
      if (media.hasSession && media.title) available.push('media');
      if (getCountdownPillSlide()) available.push('countdown');
      if (window.__marketPillSlide && !(state.markets && state.markets.privacy)) available.push('market');
      activeSlideType = available.length > 0 ? available[pillCycleSlot % available.length] : 'task';
    } else {
      activeSlideType = (pending.length === 0 && media.hasSession && media.title) ? 'media' : 'task';
    }

    lastRenderedPillSlideType = activeSlideType;
    let nextDotClass = 'cat-dot cat-work';
    let nextSubText = '';

    if (state.timerRunning && (state.timerCustomNote || pending.length > 0)) {
      if (state.timerCustomNote) {
        setPillTitleText(`⏰ ${state.timerCustomNote}`, false);
        nextDotClass = 'cat-dot cat-work';
        nextSubText = '自定义倒计时进行中';
      } else {
        const idx = Math.min(state.selectedPendingIdx, pending.length - 1);
        const task = pending[idx];
        if (state.settings.privacyBlur) {
          setPillTitleText(`🍅 番茄专注中 · 剩余 ${pending.length} 项`, false);
          nextDotClass = 'cat-dot cat-work';
          nextSubText = '隐私防窥 · 专注计时';
        } else {
          setPillTitleText(`🍅 ${task.title}`, false);
          nextDotClass = `cat-dot ${getCategoryClass(task.category)}`;
          nextSubText = '番茄专注进行中';
        }
      }
    } else if (activeSlideType === 'market' && window.__marketPillSlide) {
      setPillTitleText(window.__marketPillSlide.title, true);
      nextDotClass = window.__marketPillSlide.dotClass || 'cat-dot cat-work';
      nextSubText = window.__marketPillSlide.sub || '实时行情';
    } else if (activeSlideType === 'media') {
      const lyricText = getActiveMusicLyricLine() || media.title;
      setPillTitleText(lyricText, true);
      nextDotClass = 'cat-dot cat-personal';
      nextSubText = media.artist ? `${media.title} · ${media.artist}` : `${media.title} · ${isPlaying ? '播放中' : '已暂停'}`;
    } else if (activeSlideType === 'countdown') {
      const cdSlide = getCountdownPillSlide();
      if (cdSlide) {
        setPillTitleText(cdSlide.title, true);
        nextDotClass = cdSlide.dotClass;
        nextSubText = cdSlide.sub;
      }
    } else if (pending.length > 0) {
      const idx = Math.min(state.selectedPendingIdx, pending.length - 1);
      const task = pending[idx];
      if (state.settings.privacyBlur) {
        setPillTitleText(`🔒 专注中 · 剩余 ${pending.length} 项`, false);
        nextDotClass = 'cat-dot cat-work';
        nextSubText = '隐私保护已开启';
      } else {
        setPillTitleText(task.title, false);
        nextDotClass = `cat-dot ${getCategoryClass(task.category)}`;
        nextSubText = `${task.category} ${task.statusText || '待进行'}`;
      }
    } else {
      const motto = String(state.settings.idleMotto || '').trim();
      setPillTitleText(motto || '今日待办已清空', Boolean(motto));
      nextDotClass = 'cat-dot cat-personal';
      nextSubText = motto ? '专注当下 · 保持节奏' : '点击展开 · 新建任务';
    }

    if (nextDotClass !== lastAppliedDotClass) {
      lastAppliedDotClass = nextDotClass;
      pillDot.className = nextDotClass;
    }
    if (nextSubText !== lastAppliedSubText) {
      lastAppliedSubText = nextSubText;
      pillSubText.textContent = nextSubText;
    }

    // Right-side Live Activity badge (Timer takes priority, otherwise Music waveform)
    const showTimer = state.timerRunning;
    const showWave = !showTimer && isPlaying;
    pillTimerBadge.classList.toggle('hidden', !showTimer);
    pillWave.classList.toggle('hidden', !showWave);
    island.classList.toggle('has-live-badge', showTimer || showWave);
  }

  // Pill carousel rotation every 6 seconds when pillMode === 'cycle'
  setInterval(() => {
    if (!state.expanded && getPillMode() === 'cycle') {
      pillCycleSlot += 1;
      // 每次轮播在黄金 / 基金 / 股票行情中随机切换展示类别
      if (typeof window.__rotateMarketPillSlide === 'function') window.__rotateMarketPillSlide();
      renderPill();
    }
  }, 6000);

  // Lightweight lyric tick loop (ONLY updates lyric text when the active line actually changes — zero DOM churn!)
  setInterval(() => {
    if (state.expanded) return;
    const media = state.system.media;
    if (!media || !media.hasSession || media.status !== 'Playing') return;
    if (lastRenderedPillSlideType !== 'media') return;

    const lyricText = getActiveMusicLyricLine() || media.title;
    if (lyricText !== currentPillTitleText) {
      setPillTitleText(lyricText, true);
    }
  }, 500);

  function renderTaskHero() {
    const pending = getPendingTasks();
    if (pending.length === 0) {
      taskHeroView.classList.add('hidden');
      taskEmptyView.classList.remove('hidden');
      return;
    }

    taskHeroView.classList.remove('hidden');
    taskEmptyView.classList.add('hidden');

    if (state.selectedPendingIdx >= pending.length) state.selectedPendingIdx = 0;
    if (state.selectedPendingIdx < 0) state.selectedPendingIdx = pending.length - 1;

    const current = pending[state.selectedPendingIdx];
    const ordinals = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
    const ordText = ordinals[state.selectedPendingIdx] || `${state.selectedPendingIdx + 1}`;
    taskKicker.textContent = `第${ordText}项待完成任务`;

    taskPager.classList.toggle('hidden', pending.length <= 1);
    taskPagerCount.textContent = `${state.selectedPendingIdx + 1}/${pending.length}`;
    taskPagerCount.classList.toggle('hidden', pending.length <= 1);

    // Render 1D segmented progress indicator (max 8 crisp segments, clickable)
    if (taskProgressSegs) {
      taskProgressSegs.innerHTML = '';
      const segCount = Math.min(Math.max(pending.length, 1), 8);
      const activeSeg = pending.length <= 8
        ? state.selectedPendingIdx
        : Math.min(segCount - 1, Math.floor((state.selectedPendingIdx / pending.length) * segCount));
      for (let i = 0; i < segCount; i += 1) {
        const seg = document.createElement('button');
        seg.type = 'button';
        seg.className = `task-prog-seg${i === activeSeg ? ' active' : ''}`;
        seg.title = pending.length <= 8 ? `切换到第 ${i + 1} 项` : `任务进度`;
        seg.addEventListener('click', () => {
          state.selectedPendingIdx = pending.length <= 8
            ? i
            : Math.min(pending.length - 1, Math.floor((i / segCount) * pending.length));
          renderTaskHero();
        });
        taskProgressSegs.appendChild(seg);
      }
    }

    taskTitle.textContent = current.title;
    taskDot.className = `cat-dot ${getCategoryClass(current.category)}`;
    taskMetaText.textContent = `${current.category} ${current.statusText || '待进行'}`;
    const repCycle = current.repeatCycle || (current.dailyRepeat ? 'daily' : 'none');
    const repLabelMap = { daily: '🔁 每日循环', weekly: '🔁 每周循环', monthly: '🔁 每月循环' };
    taskRepeatBadge.textContent = repLabelMap[repCycle] || '🔁 每日循环';
    taskRepeatBadge.classList.toggle('hidden', repCycle === 'none');
    if (current.remindTime) {
      taskRemindBadge.textContent = `⏰ ${current.remindTime}`;
      taskRemindBadge.classList.remove('hidden');
    } else {
      taskRemindBadge.classList.add('hidden');
    }
    taskNote.textContent = current.note || '';

    const todayRecs = getDayRecords(getDateKey());
    heroCheckinText.textContent = `打卡 ${todayRecs.length}`;
  }

  let currentTaskRemindValue = '';

  function setTaskRemindValue(val) {
    currentTaskRemindValue = val || '';
    taskRemindText.textContent = currentTaskRemindValue ? `⏰ ${currentTaskRemindValue}` : '⏰ 提醒时间（选填）';
  }

  const CATEGORY_DOT_MAP = {
    '工作': 'cat-work',
    '个人': 'cat-personal',
    '紧急': 'cat-urgent',
    '学习': 'cat-study'
  };

  const STATUS_DOT_MAP = {
    '待进行': 'st-pending',
    '进行中': 'st-doing',
    '已完成': 'st-done',
    '未知': 'st-unknown'
  };

  function closeTaskCategoryMenu() {
    taskCategoryDropdown.classList.remove('is-open');
    taskCategoryMenu.classList.add('hidden');
    taskCategoryTrigger.setAttribute('aria-expanded', 'false');
  }

  function closeTaskStatusMenu() {
    taskStatusDropdown.classList.remove('is-open');
    taskStatusMenu.classList.add('hidden');
    taskStatusTrigger.setAttribute('aria-expanded', 'false');
  }

  function setTaskCategoryValue(val) {
    const safeVal = CATEGORY_DOT_MAP[val] ? val : '工作';
    inputTaskCategory.value = safeVal;
    taskCategoryLabel.textContent = safeVal;
    taskCategoryDot.className = `cs-dot ${CATEGORY_DOT_MAP[safeVal]}`;
    taskCategoryOptions.forEach((opt) => {
      opt.classList.toggle('active', opt.dataset.value === safeVal);
    });
  }

  function setTaskStatusValue(val) {
    const normalized = val === '待完成' ? '待进行' : val;
    const safeVal = STATUS_DOT_MAP[normalized] ? normalized : '待进行';
    inputTaskStatus.value = safeVal;
    taskStatusLabel.textContent = safeVal;
    taskStatusDot.className = `cs-dot ${STATUS_DOT_MAP[safeVal]}`;
    taskStatusOptions.forEach((opt) => {
      opt.classList.toggle('active', opt.dataset.value === safeVal);
    });
  }

  taskCategoryTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    closeTaskStatusMenu();
    const willOpen = taskCategoryMenu.classList.contains('hidden');
    if (willOpen) {
      taskCategoryDropdown.classList.add('is-open');
      taskCategoryMenu.classList.remove('hidden');
      taskCategoryTrigger.setAttribute('aria-expanded', 'true');
    } else {
      closeTaskCategoryMenu();
    }
  });

  taskCategoryOptions.forEach((opt) => {
    opt.addEventListener('click', (e) => {
      e.stopPropagation();
      setTaskCategoryValue(opt.dataset.value);
      closeTaskCategoryMenu();
    });
  });

  taskStatusTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    closeTaskCategoryMenu();
    const willOpen = taskStatusMenu.classList.contains('hidden');
    if (willOpen) {
      taskStatusDropdown.classList.add('is-open');
      taskStatusMenu.classList.remove('hidden');
      taskStatusTrigger.setAttribute('aria-expanded', 'true');
    } else {
      closeTaskStatusMenu();
    }
  });

  taskStatusOptions.forEach((opt) => {
    opt.addEventListener('click', (e) => {
      e.stopPropagation();
      setTaskStatusValue(opt.dataset.value);
      closeTaskStatusMenu();
    });
  });

  document.addEventListener('click', (e) => {
    if (!taskCategoryMenu.classList.contains('hidden') && !taskCategoryDropdown.contains(e.target)) {
      closeTaskCategoryMenu();
    }
    if (!taskStatusMenu.classList.contains('hidden') && !taskStatusDropdown.contains(e.target)) {
      closeTaskStatusMenu();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!taskCategoryMenu.classList.contains('hidden')) closeTaskCategoryMenu();
      if (!taskStatusMenu.classList.contains('hidden')) closeTaskStatusMenu();
    }
  });

  let isBatchTaskMode = false;

  function parseBatchTaskLines(rawText) {
    return String(rawText || '')
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*(?:[-*•·▪▫✅☐☑]|\[[ xX]?\]|\d+[.、)）])\s*/, '').trim())
      .filter(Boolean)
      .map((line) => {
        const sepIdx = line.search(/(?<!:)\/(?!\/)|[／|｜]/);
        if (sepIdx > 0) {
          const title = line.slice(0, sepIdx).trim().slice(0, 60);
          const inlineNote = line.slice(sepIdx + 1).trim().slice(0, 40);
          return { title, inlineNote };
        }
        return { title: line.slice(0, 60), inlineNote: '' };
      })
      .filter((item) => item.title.length > 0);
  }

  function updateBatchSubmitLabel() {
    if (state.editingTaskId) return;
    if (!isBatchTaskMode) {
      submitTaskBtn.textContent = '添加任务';
      return;
    }
    const count = parseBatchTaskLines(inputBatchTasks.value).length;
    submitTaskBtn.textContent = count > 0 ? `批量添加 (${count})` : '批量添加';
  }

  function setTaskFormMode(batchMode, focusInput = true) {
    isBatchTaskMode = Boolean(batchMode) && !state.editingTaskId;
    btnTaskModeSingle.classList.toggle('active', !isBatchTaskMode);
    btnTaskModeBatch.classList.toggle('active', isBatchTaskMode);
    taskBatchHint.classList.toggle('hidden', !isBatchTaskMode);
    inputTaskTitle.classList.toggle('hidden', isBatchTaskMode);
    inputBatchTasks.classList.toggle('hidden', !isBatchTaskMode);
    updateBatchSubmitLabel();
    if (focusInput) {
      (isBatchTaskMode ? inputBatchTasks : inputTaskTitle).focus();
    }
  }

  btnTaskModeSingle.addEventListener('click', () => setTaskFormMode(false, true));
  btnTaskModeBatch.addEventListener('click', () => setTaskFormMode(true, true));
  inputBatchTasks.addEventListener('input', updateBatchSubmitLabel);

  function openTaskEditForm(task) {
    state.editingTaskId = task.id;
    taskFormModeRow.classList.add('hidden');
    setTaskFormMode(false, false);
    inputTaskTitle.value = task.title || '';
    inputBatchTasks.value = '';
    setTaskCategoryValue(task.category || '工作');
    closeTaskCategoryMenu();
    setTaskStatusValue(task.done ? '已完成' : (task.statusText || '待进行'));
    closeTaskStatusMenu();
    inputTaskNote.value = task.note || '';
    setTaskRemindValue(task.remindTime || '');
    const initRep = task.repeatCycle || (task.dailyRepeat ? 'daily' : 'none');
    inputTaskRepeat.checked = initRep !== 'none';
    const repSeg = document.getElementById('taskRepeatCycleSeg');
    if (repSeg) {
      repSeg.dataset.cycle = initRep;
      repSeg.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.rep === initRep));
    }
    submitTaskBtn.textContent = '保存修改';
    cancelTaskEditBtn.classList.remove('hidden');
    newTaskForm.classList.remove('hidden');
    inputTaskTitle.focus();
    inputTaskTitle.select();
  }

  function resetTaskForm(hide = true) {
    state.editingTaskId = null;
    taskFormModeRow.classList.remove('hidden');
    inputTaskTitle.value = '';
    inputBatchTasks.value = '';
    setTaskFormMode(false, false);
    setTaskCategoryValue('工作');
    closeTaskCategoryMenu();
    setTaskStatusValue('待进行');
    closeTaskStatusMenu();
    inputTaskNote.value = '';
    setTaskRemindValue('');
    inputTaskRepeat.checked = false;
    const repSeg = document.getElementById('taskRepeatCycleSeg');
    if (repSeg) {
      repSeg.dataset.cycle = 'none';
      repSeg.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.rep === 'none'));
    }
    submitTaskBtn.textContent = '添加任务';
    cancelTaskEditBtn.classList.add('hidden');
    if (hide) newTaskForm.classList.add('hidden');
  }

  function recordTaskCompletionInCheckin(task, isDone) {
    const today = getDateKey();
    if (!state.checkins[today]) {
      state.checkins[today] = { checkedInAt: getTimeHM(), records: [] };
    }
    const bucket = state.checkins[today];
    if (!Array.isArray(bucket.records)) bucket.records = [];

    if (isDone) {
      task.lastCompletedDate = today;
      // Avoid duplicate entry for the same task on the same day
      const exists = bucket.records.find((r) => r.taskId === task.id);
      if (!exists) {
        bucket.records.unshift({
          id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          taskId: task.id,
          title: task.title,
          category: task.category || '工作',
          note: task.note || '',
          dailyRepeat: Boolean(task.dailyRepeat),
          time: getTimeHM()
        });
      }
      bucket.checkedInAt = getTimeHM();
    } else {
      bucket.records = bucket.records.filter((r) => r.taskId !== task.id);
      if (bucket.records.length === 0) {
        delete state.checkins[today];
      }
    }
  }

  function renderTaskList() {
    taskListItems.innerHTML = '';
    if (state.tasks.length === 0) {
      taskListItems.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:26px 0;">暂无任务，点击右上角「+ 新建」添加</div>';
      return;
    }

    const sorted = [
      ...state.tasks.filter((t) => !t.done),
      ...state.tasks.filter((t) => t.done)
    ];

    sorted.forEach((task) => {
      const row = document.createElement('div');
      row.className = `task-item${task.done ? ' done' : ''}`;

      row.innerHTML = `
        <button class="task-check-btn" title="${task.done ? '标为未完成' : '标记完成并打卡'}">${task.done ? '✓' : ''}</button>
        <div class="task-item-body editable" title="点击修改此任务">
          <div class="task-item-title"></div>
          <div class="task-item-meta">
            <span class="cat-dot ${getCategoryClass(task.category)}"></span>
            <span class="meta-label"></span>
            ${(task.repeatCycle && task.repeatCycle !== 'none') || task.dailyRepeat ? `<span class="repeat-badge icon-only-badge" title="${task.repeatCycle === 'weekly' ? '每周循环' : task.repeatCycle === 'monthly' ? '每月循环' : '每日循环'}">🔁</span>` : ''}
            ${task.remindTime ? `<span class="remind-badge icon-only-badge" title="定时提醒 ${task.remindTime}">⏰</span>` : ''}
          </div>
        </div>
        <div class="task-item-actions">
          <button class="row-icon-btn edit-task-btn" title="修改任务">✎</button>
          ${!task.done ? '<button class="row-icon-btn pin-top-btn" title="置顶为第一项">↑</button>' : ''}
          <button class="row-icon-btn danger del-task-btn" title="删除">✕</button>
        </div>
      `;

      row.querySelector('.task-item-title').textContent = task.title;
      const metaParts = [task.category, task.statusText || '待进行'];
      if (task.note) metaParts.push(`· ${task.note}`);
      row.querySelector('.meta-label').textContent = metaParts.join(' ');

      row.querySelector('.task-check-btn').addEventListener('click', () => {
        task.done = !task.done;
        if (task.done) {
          task.completedAt = Date.now();
          task.statusText = '已完成';
        } else if (task.statusText === '已完成') {
          task.statusText = '待进行';
        }
        recordTaskCompletionInCheckin(task, task.done);
        saveAll();
        renderAllTasks();
      });

      const triggerEdit = () => openTaskEditForm(task);
      row.querySelector('.edit-task-btn').addEventListener('click', triggerEdit);
      row.querySelector('.task-item-body').addEventListener('click', triggerEdit);

      const pinTop = row.querySelector('.pin-top-btn');
      if (pinTop) {
        pinTop.addEventListener('click', () => {
          state.tasks = [task, ...state.tasks.filter((t) => t.id !== task.id)];
          state.selectedPendingIdx = 0;
          saveAll();
          renderAllTasks();
        });
      }

      row.querySelector('.del-task-btn').addEventListener('click', () => {
        if (state.editingTaskId === task.id) resetTaskForm(true);
        state.tasks = state.tasks.filter((t) => t.id !== task.id);
        saveAll();
        renderAllTasks();
      });

      taskListItems.appendChild(row);
    });
  }

  function renderAllTasks() {
    renderTaskHero();
    renderTaskList();
    renderPill();
    updateDailyRepeatSummary();
    if (state.subView === 'checkin') {
      renderCheckinView();
    }
  }

  function updateDailyRepeatSummary() {
    const count = state.tasks.filter((t) => t.dailyRepeat).length;
    if (dailyRepeatCount) dailyRepeatCount.textContent = count;
  }

  // =========================================================
  // DAILY CHECK-IN LOG & STREAK CALCULATION
  // =========================================================
  function getDayRecords(dateKey) {
    const entry = state.checkins && state.checkins[dateKey];
    return entry && Array.isArray(entry.records) ? entry.records : [];
  }

  function computeCheckinStats() {
    const todayKey = getDateKey();
    const todayCount = getDayRecords(todayKey).length;

    let totalCount = 0;
    for (const k of Object.keys(state.checkins || {})) {
      totalCount += getDayRecords(k).length;
    }

    // Calculate consecutive streak ending today (or yesterday if not punched in yet today)
    let streak = 0;
    const cursor = new Date();
    if (getDayRecords(getDateKey(cursor)).length === 0) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (true) {
      const k = getDateKey(cursor);
      if (getDayRecords(k).length > 0) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    return { streak, todayCount, totalCount };
  }

  function renderCheckinView() {
    const todayKey = getDateKey();
    if (!state.selectedCheckinDate) state.selectedCheckinDate = todayKey;

    const { streak, todayCount, totalCount } = computeCheckinStats();
    checkinStreakVal.textContent = `${streak} 天`;
    checkinTodayVal.textContent = `${todayCount} 项`;
    checkinTotalVal.textContent = `${totalCount} 项`;
    selectedDateLabel.textContent = state.selectedCheckinDate;

    const isMonth = state.checkinViewMode === 'month';
    btnViewWeek.classList.toggle('active', !isMonth);
    btnViewMonth.classList.toggle('active', isMonth);
    checkinWeekStrip.classList.toggle('hidden', isMonth);
    checkinMonthBox.classList.toggle('hidden', !isMonth);

    if (!isMonth) {
      // Build 7-day calendar strip ending today
      checkinWeekStrip.innerHTML = '';
      const shortWk = ['日', '一', '二', '三', '四', '五', '六'];
      for (let i = 6; i >= 0; i -= 1) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = getDateKey(d);
        const hasLog = getDayRecords(key).length > 0;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `day-cell${hasLog ? ' checked' : ''}${key === state.selectedCheckinDate ? ' selected' : ''}`;
        btn.innerHTML = `
          <span class="day-wk">${i === 0 ? '今' : shortWk[d.getDay()]}</span>
          <span class="day-num">${String(d.getDate()).padStart(2, '0')}</span>
          <span class="day-mark"></span>
        `;
        btn.addEventListener('click', () => {
          state.selectedCheckinDate = key;
          renderCheckinView();
        });
        checkinWeekStrip.appendChild(btn);
      }
    } else {
      // Build GitHub-style Monthly Heatmap Grid
      const y = state.heatmapYear;
      const m = state.heatmapMonth;
      monthLabel.textContent = `${y}年${m}月`;
      monthHeatmapGrid.innerHTML = '';

      const firstDow = new Date(y, m - 1, 1).getDay(); // 0=Sun..6=Sat
      const padStart = firstDow === 0 ? 6 : firstDow - 1; // Monday first
      const daysInMonth = new Date(y, m, 0).getDate();

      for (let i = 0; i < padStart; i += 1) {
        const blank = document.createElement('div');
        blank.className = 'hm-cell empty';
        monthHeatmapGrid.appendChild(blank);
      }

      for (let day = 1; day <= daysInMonth; day += 1) {
        const key = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const count = getDayRecords(key).length;
        let lv = '';
        if (count >= 4) lv = 'lv-3';
        else if (count >= 2) lv = 'lv-2';
        else if (count >= 1) lv = 'lv-1';

        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = `hm-cell ${lv}${key === state.selectedCheckinDate ? ' selected' : ''}`;
        cell.textContent = String(day);
        cell.title = `${key}：完成 ${count} 项`;
        cell.addEventListener('click', () => {
          state.selectedCheckinDate = key;
          renderCheckinView();
        });
        monthHeatmapGrid.appendChild(cell);
      }
    }

    // Show manual punch-in form only when viewing today
    manualCheckinForm.classList.toggle('hidden', state.selectedCheckinDate !== todayKey);

    // Render selected day's records
    const recs = getDayRecords(state.selectedCheckinDate);
    checkinRecordsList.innerHTML = '';
    if (recs.length === 0) {
      checkinRecordsList.innerHTML = `<div class="shelf-empty" style="text-align:center;padding:20px 0;">${state.selectedCheckinDate === todayKey ? '今天还没有完成记录，标记任务完成或点击「今日打卡」即可记录' : `${state.selectedCheckinDate} 当日无打卡记录`}</div>`;
      return;
    }

    recs.forEach((rec) => {
      const item = document.createElement('div');
      item.className = 'checkin-record-item';
      item.innerHTML = `
        <span class="checkin-time-pill"></span>
        <div class="task-item-body">
          <div class="task-item-title"></div>
          <div class="task-item-meta">
            <span class="cat-dot ${getCategoryClass(rec.category)}"></span>
            <span class="meta-label"></span>
            ${rec.dailyRepeat ? '<span class="repeat-badge">🔁 每日</span>' : ''}
          </div>
        </div>
        <button class="row-icon-btn danger del-rec-btn" title="删除记录">✕</button>
      `;
      item.querySelector('.checkin-time-pill').textContent = rec.time || '--:--';
      item.querySelector('.task-item-title').textContent = rec.title;
      const meta = [rec.category || '工作'];
      if (rec.note) meta.push(`· ${rec.note}`);
      item.querySelector('.meta-label').textContent = meta.join(' ');

      item.querySelector('.del-rec-btn').addEventListener('click', () => {
        const bucket = state.checkins[state.selectedCheckinDate];
        if (bucket && Array.isArray(bucket.records)) {
          bucket.records = bucket.records.filter((r) => r.id !== rec.id);
          if (bucket.records.length === 0) delete state.checkins[state.selectedCheckinDate];
          saveAll();
          renderCheckinView();
          renderTaskHero();
        }
      });

      checkinRecordsList.appendChild(item);
    });
  }

  function getIsoWeekKeyLocal(date = new Date()) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }

  // Auto reset daily/weekly/monthly-repeat tasks at midnight while running
  function checkDailyRepeatReset(forceNow = false) {
    const today = getDateKey();
    const curWeek = getIsoWeekKeyLocal();
    const curMonth = today.slice(0, 7);
    let changed = false;
    state.tasks.forEach((t) => {
      const cycle = t.repeatCycle || (t.dailyRepeat ? 'daily' : 'none');
      if (cycle === 'none' || !t.done) return;
      let shouldReset = forceNow;
      if (!shouldReset && t.lastCompletedDate) {
        if (cycle === 'daily') shouldReset = t.lastCompletedDate !== today;
        else if (cycle === 'weekly') {
          const p = t.lastCompletedDate.split('-').map(Number);
          shouldReset = p.length === 3 && getIsoWeekKeyLocal(new Date(p[0], p[1] - 1, p[2])) !== curWeek;
        } else if (cycle === 'monthly') {
          shouldReset = t.lastCompletedDate.slice(0, 7) !== curMonth;
        }
      }
      if (shouldReset) {
        t.done = false;
        if (t.statusText === '已完成') t.statusText = '待进行';
        changed = true;
      }
    });
    if (state.lastResetDate !== today) {
      state.lastResetDate = today;
      remindedTaskKeys.clear();
      changed = true;
    }
    if (changed) {
      saveAll();
      renderAllTasks();
    }
    return changed;
  }
  setInterval(() => checkDailyRepeatReset(false), 60000);

  function formatNetSpeed(bps) {
    const n = Number(bps) || 0;
    if (n < 1024) return '0K';
    if (n < 1024 * 1024) return `${Math.round(n / 1024)}K`;
    return `${(n / (1024 * 1024)).toFixed(1)}M`;
  }

  function renderWeather() {
    const w = state.weather;
    if (!w) {
      weatherPill.classList.add('hidden');
      return;
    }
    weatherPill.classList.remove('hidden');
    weatherIcon.textContent = w.icon || '☀️';
    weatherTemp.textContent = `${w.temp}°`;
    if (w.aqiText) {
      weatherAqi.textContent = w.aqiText;
      weatherAqi.classList.remove('hidden');
    } else {
      weatherAqi.classList.add('hidden');
    }
    weatherPill.title = `${w.city} · ${w.text} ${w.minT}°~${w.maxT}° · 降雨概率 ${w.rainProb || 0}%（点击刷新）`;

    const today = getDateKey();
    if (w.rainAlert && rainAlertShownForDate !== today) {
      rainAlertShownForDate = today;
      setTimeout(() => {
        showHudToast({
          icon: w.icon || '🌧️',
          title: `${w.city}今日${w.text}，出门记得带伞`,
          value: `${w.temp}°C`,
          duration: 3400
        });
      }, 2500);
    }
  }

  function renderMediaAndSystem() {
    const { media, audio, net, perf } = state.system;
    const isPlaying = media.hasSession && (
      optimisticPlaying !== null && Date.now() < optimisticMediaLockUntil
        ? (media.status === (optimisticPlaying ? 'Playing' : 'Paused')
            ? ((optimisticPlaying = null), media.status === 'Playing')
            : optimisticPlaying)
        : media.status === 'Playing'
    );
    if (optimisticPlaying !== null && Date.now() >= optimisticMediaLockUntil) {
      optimisticPlaying = null;
    }
    if (optimisticPlaying !== null && media.hasSession) {
      media.status = optimisticPlaying ? 'Playing' : 'Paused';
    }

    mediaStatusBadge.textContent = isPlaying ? '正在播放' : (media.hasSession ? '已暂停' : '等待播放');
    mediaEqualizer.classList.toggle('paused', !isPlaying);
    mediaBigPlay.classList.toggle('hidden', isPlaying);
    mediaBigPause.classList.toggle('hidden', !isPlaying);

    if (media.hasSession && media.title) {
      mediaTitle.textContent = media.title;
      mediaArtist.textContent = media.artist || media.album || '系统媒体播放中';
    } else {
      mediaTitle.textContent = '未检测到正在播放的媒体';
      mediaArtist.textContent = '支持网易云 / QQ音乐 / Spotify / 浏览器音视频';
    }

    if (audio && audio.volume >= 0) {
      if (!ignoreVolumeSliderSync) {
        volumeSlider.value = audio.volume;
        if (volFillBar) {
          const volPct = audio.muted ? 0 : Math.max(0, Math.min(100, Number(audio.volume) || 0));
          volFillBar.style.width = `${volPct}%`;
        }
        volumeVal.textContent = audio.muted ? '静音' : `${audio.volume}%`;
        volIconOn.classList.toggle('hidden', audio.muted || audio.volume === 0);
        volIconMute.classList.toggle('hidden', !(audio.muted || audio.volume === 0));
      }
    }

    const display = state.system.display;
    if (display && typeof display.brightness === 'number' && display.brightness >= 0) {
      if (!ignoreBrightSliderSync) {
        settingsBrightSlider.value = display.brightness;
        mediaBrightSlider.value = display.brightness;
        if (brightFillBar) {
          brightFillBar.style.width = `${Math.max(0, Math.min(100, Number(display.brightness) || 0))}%`;
        }
        settingsBrightVal.textContent = display.brightness;
        mediaBrightVal.textContent = `${display.brightness}%`;
      }
    }

    if (perf) {
      statCpu.textContent = `${perf.cpu}%`;
      statRam.textContent = `${perf.ram}%`;
    }

    if (net) {
      statNetDown.textContent = formatNetSpeed(net.rxBps);
      statNetUp.textContent = formatNetSpeed(net.txBps);
    }

    renderPill();
  }

  function renderClipHistory() {
    const list = Array.isArray(state.clipHistory) ? state.clipHistory : [];
    clipCountVal.textContent = list.length;
    clipHistoryList.innerHTML = '';

    if (list.length === 0) {
      clipHistoryList.innerHTML = '<div class="shelf-empty">复制文本后将自动记录在此，单击快速回填</div>';
      return;
    }

    list.forEach((item) => {
      const chip = document.createElement('div');
      chip.className = 'shelf-item';
      const isImg = item.type === 'image' && item.thumb;
      chip.title = isImg ? `点击复制图片（${item.time || ''}）` : `点击复制（${item.time || ''}）：${item.text}`;
      const rawText = String(item.text || '').trim();
      const expressMatch = !isImg && rawText.match(/^(?:SF|YT|ZT|YD|JD|EMS|JT|STO|DB|YZ)\d{10,18}$|^\d{12,15}$/i);
      const trackUrlMatch = !isImg && /^https?:\/\/\S+/i.test(rawText) && (
        /[?&](?:spm_id_from|vd_source|utm_source|utm_medium|utm_campaign|xsec_token|share_source|tbpm|ali_trackid|fbclid|gclid|isappinstalled|from|share_from|apptime|share_id)=/i.test(rawText)
        || /(?:bilibili\.com|xiaohongshu\.com|taobao\.com|tmall\.com|zhihu\.com|douyin\.com)\S*\?/i.test(rawText)
      );
      let smartBtnHtml = '';
      if (expressMatch) {
        smartBtnHtml = '<button class="clip-smart-pill clip-express-btn" title="一键查询快递物流">📦查物流</button>';
      } else if (trackUrlMatch) {
        smartBtnHtml = '<button class="clip-smart-pill clip-cleanurl-btn" title="去除追踪尾巴参数并复制干净短链">✂️净链</button>';
      }
      chip.innerHTML = `<button class="clip-pin-btn${item.pinned ? ' pinned' : ''}" title="${item.pinned ? '取消星标置顶' : '星标置顶（重启不丢）'}">★</button>${isImg ? `<img class="clip-img-thumb" src="${item.thumb}" alt="" />` : '<span>📋</span>'}<span class="shelf-item-name"></span>${smartBtnHtml}<button class="shelf-del" title="移除">×</button>`;
      chip.querySelector('.shelf-item-name').textContent = String(item.text || '').replace(/\s+/g, ' ').slice(0, 20);

      const expBtn = chip.querySelector('.clip-express-btn');
      if (expBtn) {
        expBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          window.islandAPI.launchTarget({ type: 'url', target: `https://www.kuaidi100.com/chaxun?nu=${encodeURIComponent(rawText)}` });
          showHudToast({ icon: '📦', title: `正在查询物流：${rawText}`, duration: 1800, force: true });
        });
      }
      const cleanBtn = chip.querySelector('.clip-cleanurl-btn');
      if (cleanBtn) {
        cleanBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          let clean = rawText;
          try {
            const u = new URL(rawText);
            const dropKeys = ['spm_id_from','vd_source','utm_source','utm_medium','utm_campaign','utm_term','utm_content','xsec_token','xsec_source','share_source','share_from','share_id','tbpm','ali_trackid','fbclid','gclid','isappinstalled','from','apptime','source','share_medium','share_plat','share_session_id','share_tag','timestamp','unique_k','buvid','mid','p','spm'];
            dropKeys.forEach((k) => u.searchParams.delete(k));
            clean = u.origin + u.pathname + (u.searchParams.toString() ? `?${u.searchParams.toString()}` : '');
          } catch {
            clean = rawText.split('?')[0];
          }
          await window.islandAPI.copyText(clean);
          showHudToast({ icon: '✂️', title: '已净化追踪参数并复制短链', duration: 2000, force: true, pulseKind: 'success' });
        });
      }

      chip.querySelector('.clip-pin-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        item.pinned = !item.pinned;
        state.clipHistory.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
        saveAll();
        renderClipHistory();
      });

      chip.addEventListener('click', async (e) => {
        if (e.target.closest('.shelf-del') || e.target.closest('.clip-pin-btn') || e.target.closest('.clip-smart-pill')) return;
        if (isImg && window.islandAPI.copyImage) {
          await window.islandAPI.copyImage(item.thumb);
          showHudToast({ icon: '🖼️', title: '图片已复制到剪贴板', duration: 1600 });
          return;
        }
        await window.islandAPI.copyText(item.text);
        chip.style.borderColor = '#10b981';
        setTimeout(() => { chip.style.borderColor = ''; }, 650);
      });

      chip.querySelector('.shelf-del').addEventListener('click', (e) => {
        e.stopPropagation();
        state.clipHistory = state.clipHistory.filter((x) => x.id !== item.id);
        saveAll();
        renderClipHistory();
      });

      clipHistoryList.appendChild(chip);
    });
  }

  function renderShelfTabs() {
    const tab = state.shelfTab || 'files';
    const isFiles = tab === 'files';
    const isClips = tab === 'clips';
    const isSnippets = tab === 'snippets';
    tabShelfFiles.classList.toggle('active', isFiles);
    tabShelfClips.classList.toggle('active', isClips);
    const tabSnip = document.getElementById('tabShelfSnippets');
    if (tabSnip) tabSnip.classList.toggle('active', isSnippets);
    shelfList.classList.toggle('hidden', !isFiles);
    clipHistoryList.classList.toggle('hidden', !isClips);
    const snipList = document.getElementById('snippetList');
    if (snipList) snipList.classList.toggle('hidden', !isSnippets);
    const clearBtn = document.getElementById('clearClipHistoryBtn');
    if (clearBtn) clearBtn.classList.toggle('hidden', !isClips);
    const renameBtn = document.getElementById('btnBatchRenameShelf');
    if (renameBtn) renameBtn.classList.toggle('hidden', !isFiles);
    const addSnipBtn = document.getElementById('btnAddSnippet');
    if (addSnipBtn) addSnipBtn.classList.toggle('hidden', !isSnippets);
    const dirBtn = document.getElementById('openShelfDirQuickBtn');
    if (dirBtn) dirBtn.classList.toggle('hidden', isSnippets);
  }
  const clearClipHistoryBtn = document.getElementById('clearClipHistoryBtn');
  if (clearClipHistoryBtn) {
    clearClipHistoryBtn.addEventListener('click', async () => {
      const kept = (state.clipHistory || []).filter((item) => item.pinned);
      state.clipHistory = kept;
      if (window.islandAPI.clearClipboard) await window.islandAPI.clearClipboard();
      saveAll();
      renderClipHistory();
      showHudToast({ icon: '🧹', title: `已清空普通剪贴板（保留 ${kept.length} 条星标）`, duration: 2000, force: true, pulseKind: 'success' });
    });
  }

  const LAUNCHER_PLACEHOLDER_ICONS = new Set(['🚀', '📁', '🌐']);
  let launcherIconsResolving = false;

  function getLauncherFallbackChar(app) {
    const source = String((app && (app.name || app.target)) || '').trim();
    const ch = Array.from(source)[0] || '?';
    return /[a-z]/i.test(ch) ? ch.toUpperCase() : ch;
  }

  async function ensureLauncherIcons() {
    if (launcherIconsResolving) return;
    const apps = Array.isArray(state.quickApps) ? state.quickApps : [];
    const pending = apps.filter((a) => a && a.type !== 'url' && !a.iconChecked
      && !(typeof a.icon === 'string' && a.icon.startsWith('data:image/')));
    if (!pending.length) return;
    launcherIconsResolving = true;
    let changed = false;
    try {
      let iconMap = {};
      try {
        if (window.islandAPI.getLauncherIcons) {
          iconMap = await window.islandAPI.getLauncherIcons(pending.map((a) => a.target)) || {};
        } else if (window.islandAPI.getLauncherIcon) {
          for (const app of pending) {
            iconMap[app.target] = await window.islandAPI.getLauncherIcon(app.target) || '';
          }
        }
      } catch (err) {
        console.error('getLauncherIcons failed:', err);
      }
      for (const app of pending) {
        const dataUrl = iconMap[String(app.target || '').trim()] || '';
        if (dataUrl) {
          app.icon = dataUrl;
          changed = true;
        } else if (app.icon && LAUNCHER_PLACEHOLDER_ICONS.has(app.icon)) {
          app.icon = '';
          changed = true;
        }
        if (!app.iconChecked) {
          app.iconChecked = true;
          changed = true;
        }
      }
    } finally {
      launcherIconsResolving = false;
    }
    if (changed) {
      saveAll();
      renderLauncher();
    }
  }

  function renderLauncher() {
    launcherGrid.innerHTML = '';
    const apps = Array.isArray(state.quickApps) ? state.quickApps : [];
    if (apps.length === 0) {
      launcherGrid.innerHTML = '<div class="shelf-empty" style="grid-column:1/-1;text-align:center;padding:34px 0;">点击右上角「+ 添加」固定常用软件、网址或文件夹</div>';
      return;
    }

    apps.forEach((app) => {
      const tile = document.createElement('div');
      tile.className = 'launcher-tile';
      tile.title = `${app.name}\n${app.target}${app.scheduleTime ? `\n每日 ${app.scheduleTime} 自动打开` : ''}`;
      tile.innerHTML = `
        ${app.scheduleTime ? `<span class="launcher-sched-badge">⏰${app.scheduleTime}</span>` : ''}
        <button class="launcher-del-btn" title="移除">×</button>
        <div class="launcher-tile-icon"></div>
        <div class="launcher-tile-name"></div>
      `;
      const iconEl = tile.querySelector('.launcher-tile-icon');
      const iconVal = typeof app.icon === 'string' ? app.icon : '';
      if (iconVal.startsWith('data:image/')) {
        const img = document.createElement('img');
        img.className = 'launcher-tile-img';
        img.src = iconVal;
        img.alt = app.name || '';
        img.draggable = false;
        iconEl.appendChild(img);
      } else {
        const custom = iconVal && !LAUNCHER_PLACEHOLDER_ICONS.has(iconVal) ? iconVal : '';
        iconEl.classList.add('is-text-fallback');
        iconEl.textContent = custom || getLauncherFallbackChar(app);
      }
      tile.querySelector('.launcher-tile-name').textContent = app.name;

      tile.addEventListener('click', (e) => {
        if (e.target.closest('.launcher-del-btn')) return;
        window.islandAPI.launchTarget(app);
      });

      tile.querySelector('.launcher-del-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        state.quickApps = state.quickApps.filter((x) => x.id !== app.id);
        saveAll();
        renderLauncher();
      });

      launcherGrid.appendChild(tile);
    });

    ensureLauncherIcons();
  }

  // =========================================================
  // PAGE 3 HUB: QUICK NOTES & OFF-WORK / IMPORTANT COUNTDOWNS
  // =========================================================
  function renderHubTabs() {
    const t = state.hubTab || 'apps';
    tabHubApps.classList.toggle('active', t === 'apps');
    tabHubNotes.classList.toggle('active', t === 'notes');
    tabHubCountdowns.classList.toggle('active', t === 'countdowns');
    hubPanelApps.classList.toggle('hidden', t !== 'apps');
    hubPanelNotes.classList.toggle('hidden', t !== 'notes');
    hubPanelCountdowns.classList.toggle('hidden', t !== 'countdowns');
    toggleAddAppBtn.classList.toggle('hidden', t !== 'apps');
    addNoteBtn.classList.toggle('hidden', t !== 'notes');
    cdHeaderBtns.classList.toggle('hidden', t !== 'countdowns');
    if (t === 'notes') renderNotes();
    if (t === 'countdowns') {
      renderCountdowns();
      updateOffWorkCountdown();
    }
  }

  function renderNotes() {
    if (!Array.isArray(state.notes) || state.notes.length === 0) {
      state.notes = [{ id: `note-${Date.now()}`, text: '', pinned: false, updatedAt: Date.now() }];
    }
    // Keep pinned notes sorted at the very front
    state.notes.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

    if (!state.activeNoteId || !state.notes.some((n) => n.id === state.activeNoteId)) {
      state.activeNoteId = state.notes[0].id;
    }
    notesTabsList.innerHTML = '';
    state.notes.forEach((n, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `note-tab-chip${n.id === state.activeNoteId ? ' active' : ''}`;
      const isLockedNote = Boolean(n.pin) && !(window.__unlockedNoteIds && window.__unlockedNoteIds.has(n.id));
      const preview = isLockedNote ? '加密便签' : (n.text || '').trim().split(/\r?\n/)[0].slice(0, 7);
      btn.textContent = `${n.pinned ? '📌 ' : ''}${n.pin ? '🔒 ' : ''}${preview || `便签 ${idx + 1}`}`;
      btn.addEventListener('click', () => {
        state.activeNoteId = n.id;
        renderNotes();
      });
      notesTabsList.appendChild(btn);
    });

    const cur = state.notes.find((n) => n.id === state.activeNoteId);
    const lockOverlay = document.getElementById('noteLockOverlay');
    const lockBtn = document.getElementById('lockNoteBtn');
    const unlockInp = document.getElementById('noteUnlockPinInp');
    if (cur) {
      const isCurLocked = Boolean(cur.pin) && !(window.__unlockedNoteIds && window.__unlockedNoteIds.has(cur.id));
      if (lockOverlay) lockOverlay.classList.toggle('hidden', !isCurLocked);
      noteTextarea.classList.toggle('hidden', isCurLocked);
      if (isCurLocked) {
        if (unlockInp) unlockInp.value = '';
      } else if (document.activeElement !== noteTextarea) {
        noteTextarea.value = cur.text || '';
      }
      if (lockBtn) {
        lockBtn.textContent = cur.pin ? (isCurLocked ? '🔒' : '🔓') : '🔒';
        lockBtn.style.color = cur.pin ? '#f59e0b' : '';
      }
      pinNoteBtn.textContent = cur.pinned ? '已置顶' : '置顶';
      pinNoteBtn.style.color = cur.pinned ? '#3b82f6' : '';
    }
  }

  const STATUTORY_REST_DAYS = new Set([
    '2026-12-25', '2027-01-01', '2027-01-02', '2027-01-03',
    '2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11',
    '2027-04-05', '2027-05-01', '2027-05-02', '2027-05-03', '2027-06-09', '2027-09-15', '2027-10-01', '2027-10-02', '2027-10-03'
  ]);
  const STATUTORY_MAKEUP_DAYS = new Set(['2027-02-14', '2027-04-25', '2027-05-08', '2027-09-26', '2027-10-09']);
  function isRestDayToday(now = new Date()) {
    const key = getDateKey(now);
    if (STATUTORY_MAKEUP_DAYS.has(key)) return { rest: false, label: '' };
    if (STATUTORY_REST_DAYS.has(key)) return { rest: true, label: '🎉 假期愉快' };
    const dow = now.getDay();
    if (dow === 0 || dow === 6) return { rest: true, label: '🎉 周末愉快' };
    return { rest: false, label: '' };
  }

  let offWorkCelebratedDate = '';
  let offWorkPreRemindDate = '';
  function updateOffWorkCountdown() {
    if (state.settings.offWorkEnabled === false) {
      offWorkCountdownText.textContent = '已关闭';
      offWorkCountdownText.classList.add('done');
      if (offWorkProgressBar) offWorkProgressBar.style.width = '0%';
      return;
    }
    const now = new Date();
    const restInfo = isRestDayToday(now);
    if (restInfo.rest) {
      offWorkCountdownText.textContent = restInfo.label;
      offWorkCountdownText.classList.add('done');
      if (offWorkProgressBar) offWorkProgressBar.style.width = '100%';
      return;
    }

    const timeStr = state.settings.offWorkTime || '18:00';
    const parts = timeStr.split(':');
    if (parts.length !== 2) return;
    const targetH = Number(parts[0]);
    const targetM = Number(parts[1]);
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), targetH, targetM, 0);
    const diffSec = Math.floor((target.getTime() - now.getTime()) / 1000);

    if (offWorkProgressBar) {
      const startOfWork = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0, 0);
      const totalSpan = Math.max(3600, (target.getTime() - startOfWork.getTime()) / 1000);
      const elapsed = (now.getTime() - startOfWork.getTime()) / 1000;
      const pct = diffSec <= 0 ? 100 : Math.max(4, Math.min(99, Math.round((elapsed / totalSpan) * 100)));
      offWorkProgressBar.style.width = `${pct}%`;
    }

    const today = getDateKey(now);
    // #5: 10-minutes-before-off-work gentle ritual reminder
    if (diffSec > 0 && diffSec <= 600 && diffSec >= 540 && offWorkPreRemindDate !== today) {
      offWorkPreRemindDate = today;
      const dayObj = state.checkins && state.checkins[today];
      const doneN = dayObj && Array.isArray(dayObj.records) ? dayObj.records.length : 0;
      playChime();
      showHudToast({
        icon: '🌆',
        title: `还有 10 分钟下班 · 今日已完成 ${doneN} 项，记得保存收工~`,
        duration: 5500,
        force: true,
        pulseKind: 'remind'
      });
    }

    if (diffSec <= 0) {
      offWorkCountdownText.innerHTML = '🎉 已到<br>下班时间';
      offWorkCountdownText.classList.add('done');
      if (diffSec >= -10 && offWorkCelebratedDate !== today) {
        offWorkCelebratedDate = today;
        playChime();
        showHudToast({
          icon: '🎉',
          title: '到点下班啦！今天辛苦了',
          value: timeStr,
          duration: 4500,
          force: true,
          pulseKind: 'success'
        });
      }
    } else {
      const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
      const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
      const ss = String(diffSec % 60).padStart(2, '0');
      offWorkCountdownText.textContent = `${hh}:${mm}:${ss}`;
      offWorkCountdownText.classList.remove('done');
    }
  }
  setInterval(updateOffWorkCountdown, 1000);

  // Built-in Major Chinese & International Holidays (2026-2030)
  const MAJOR_HOLIDAYS = [
    // 2026
    { title: '🎄 圣诞节', date: '2026-12-25' },
    // 2027
    { title: '🎆 元旦', date: '2027-01-01' },
    { title: '🧧 除夕', date: '2027-02-05' },
    { title: '🏮 春节', date: '2027-02-06' },
    { title: '🍡 元宵节', date: '2027-02-20' },
    { title: '🌿 清明节', date: '2027-04-05' },
    { title: '🛠️ 劳动节', date: '2027-05-01' },
    { title: '🐉 端午节', date: '2027-06-09' },
    { title: '✨ 七夕节', date: '2027-08-08' },
    { title: '🥮 中秋节', date: '2027-09-15' },
    { title: '🇨🇳 国庆节', date: '2027-10-01' },
    { title: '🎄 圣诞节', date: '2027-12-25' },
    // 2028
    { title: '🎆 元旦', date: '2028-01-01' },
    { title: '🧧 除夕', date: '2028-01-25' },
    { title: '🏮 春节', date: '2028-01-26' },
    { title: '🍡 元宵节', date: '2028-02-09' },
    { title: '🌿 清明节', date: '2028-04-04' },
    { title: '🛠️ 劳动节', date: '2028-05-01' },
    { title: '🐉 端午节', date: '2028-05-28' },
    { title: '✨ 七夕节', date: '2028-08-26' },
    { title: '🇨🇳 国庆节', date: '2028-10-01' },
    { title: '🥮 中秋节', date: '2028-10-03' },
    { title: '🎄 圣诞节', date: '2028-12-25' },
    // 2029
    { title: '🎆 元旦', date: '2029-01-01' },
    { title: '🧧 除夕', date: '2029-02-12' },
    { title: '🏮 春节', date: '2029-02-13' },
    { title: '🌿 清明节', date: '2029-04-04' },
    { title: '🛠️ 劳动节', date: '2029-05-01' },
    { title: '🐉 端午节', date: '2029-06-16' },
    { title: '🥮 中秋节', date: '2029-09-22' },
    { title: '🇨🇳 国庆节', date: '2029-10-01' },
    { title: '🎄 圣诞节', date: '2029-12-25' },
    // 2030
    { title: '🎆 元旦', date: '2030-01-01' },
    { title: '🧧 除夕', date: '2030-02-02' },
    { title: '🏮 春节', date: '2030-02-03' },
    { title: '🌿 清明节', date: '2030-04-05' },
    { title: '🛠️ 劳动节', date: '2030-05-01' },
    { title: '🐉 端午节', date: '2030-06-05' },
    { title: '🥮 中秋节', date: '2030-09-12' },
    { title: '🇨🇳 国庆节', date: '2030-10-01' },
    { title: '🎄 圣诞节', date: '2030-12-25' }
  ];

  let selectedCdDateValue = getDateKey();
  let dpViewYear = new Date().getFullYear();
  let dpViewMonth = new Date().getMonth() + 1;

  function renderCustomDatePicker() {
    dpMonthLabel.textContent = `${dpViewYear}年${dpViewMonth}月`;
    dpDaysGrid.innerHTML = '';

    const todayKey = getDateKey();
    const firstDow = new Date(dpViewYear, dpViewMonth - 1, 1).getDay();
    const padStart = firstDow === 0 ? 6 : firstDow - 1;
    const daysInMonth = new Date(dpViewYear, dpViewMonth, 0).getDate();

    for (let i = 0; i < padStart; i += 1) {
      const blank = document.createElement('div');
      blank.className = 'dp-cell empty';
      dpDaysGrid.appendChild(blank);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const key = `${dpViewYear}-${String(dpViewMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `dp-cell${key === todayKey ? ' is-today' : ''}${key === selectedCdDateValue ? ' selected' : ''}`;
      btn.textContent = String(day);
      btn.addEventListener('click', () => {
        selectedCdDateValue = key;
        cdDateText.textContent = key;
        customDateModal.classList.add('hidden');
      });
      dpDaysGrid.appendChild(btn);
    }
  }

  // =========================================================
  // SHARED THEME-MATCHED IN-CARD CUSTOM TIME PICKER
  // =========================================================
  let tpHour = 18;
  let tpMin = 0;
  let tpOnConfirm = null;

  function renderTimePickerOptions() {
    tpPreviewVal.textContent = `${String(tpHour).padStart(2, '0')}:${String(tpMin).padStart(2, '0')}`;
    tpHoursList.innerHTML = '';
    for (let h = 0; h < 24; h += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tp-opt${h === tpHour ? ' selected' : ''}`;
      btn.textContent = String(h).padStart(2, '0');
      btn.addEventListener('click', () => {
        tpHour = h;
        renderTimePickerOptions();
      });
      tpHoursList.appendChild(btn);
    }

    tpMinsList.innerHTML = '';
    for (let m = 0; m < 60; m += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tp-opt${m === tpMin ? ' selected' : ''}`;
      btn.textContent = String(m).padStart(2, '0');
      btn.addEventListener('click', () => {
        tpMin = m;
        renderTimePickerOptions();
      });
      tpMinsList.appendChild(btn);
    }

    requestAnimationFrame(() => {
      const selH = tpHoursList.querySelector('.selected');
      const selM = tpMinsList.querySelector('.selected');
      if (selH) selH.scrollIntoView({ block: 'center' });
      if (selM) selM.scrollIntoView({ block: 'center' });
    });
  }

  function openCustomTimePicker({ title = '选择时间', value = '18:00', allowClear = false, onConfirm }) {
    const parts = String(value || '18:00').split(':');
    tpHour = Math.max(0, Math.min(23, Number(parts[0]) || 0));
    tpMin = Math.max(0, Math.min(59, Number(parts[1]) || 0));
    tpModalTitle.textContent = title;
    tpClearBtn.classList.toggle('hidden', !allowClear);
    tpOnConfirm = onConfirm;
    renderTimePickerOptions();
    customTimeModal.classList.remove('hidden');
  }

  tpConfirmBtn.addEventListener('click', () => {
    const val = `${String(tpHour).padStart(2, '0')}:${String(tpMin).padStart(2, '0')}`;
    customTimeModal.classList.add('hidden');
    if (typeof tpOnConfirm === 'function') tpOnConfirm(val);
    tpOnConfirm = null;
  });

  tpClearBtn.addEventListener('click', () => {
    customTimeModal.classList.add('hidden');
    if (typeof tpOnConfirm === 'function') tpOnConfirm('');
    tpOnConfirm = null;
  });

  tpCancelBtn.addEventListener('click', () => {
    customTimeModal.classList.add('hidden');
    tpOnConfirm = null;
  });

  customTimeModal.addEventListener('click', (e) => {
    if (e.target === customTimeModal) {
      customTimeModal.classList.add('hidden');
      tpOnConfirm = null;
    }
  });

  function openCustomDatePicker() {
    const base = selectedCdDateValue || getDateKey();
    const parts = base.split('-');
    if (parts.length === 3) {
      dpViewYear = Number(parts[0]) || new Date().getFullYear();
      dpViewMonth = Number(parts[1]) || (new Date().getMonth() + 1);
    }
    renderCustomDatePicker();
    customDateModal.classList.remove('hidden');
  }

  function getUpcomingHolidays() {
    if (state.settings.autoHolidays === false) return [];
    const todayKey = getDateKey();
    return MAJOR_HOLIDAYS
      .filter((h) => h.date >= todayKey)
      .slice(0, 8)
      .map((h) => ({ id: `hol-${h.date}`, title: h.title, date: h.date, isHoliday: true }));
  }

  function renderCountdowns() {
    const autoOn = state.settings.autoHolidays !== false;
    if (toggleAutoHolidaysBtn) {
      toggleAutoHolidaysBtn.innerHTML = `<span class="holiday-dot${autoOn ? ' on' : ''}"></span><span>${autoOn ? '节日: 开' : '节日: 关'}</span>`;
    }

    countdownsList.innerHTML = '';
    const customList = (Array.isArray(state.countdowns) ? state.countdowns : []).map((c) => ({ ...c, isHoliday: false }));
    const customDateSet = new Set(customList.map((c) => c.date));
    const holidays = getUpcomingHolidays().filter((h) => !customDateSet.has(h.date));

    const combined = [...customList, ...holidays].sort((a, b) => String(a.date).localeCompare(String(b.date)));

    if (combined.length === 0) {
      countdownsList.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:12px 0;">点击右上角「+ 倒数日」添加发薪日或开启自动节日</div>';
      return;
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // Auto-roll monthly / yearly recurring countdowns so payday & birthdays never expire
    let rolled = false;
    combined.forEach((cd) => {
      if (!cd.isHoliday && (cd.cycle === 'monthly' || cd.cycle === 'yearly')) {
        let d = new Date(`${cd.date}T00:00:00`);
        while (d.getTime() < todayStart.getTime()) {
          if (cd.cycle === 'monthly') d.setMonth(d.getMonth() + 1);
          else d.setFullYear(d.getFullYear() + 1);
          rolled = true;
        }
        const nextStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        if (nextStr !== cd.date) {
          cd.date = nextStr;
          const orig = state.countdowns.find((x) => x.id === cd.id);
          if (orig) orig.date = nextStr;
        }
      }
    });
    if (rolled) saveAll();
    combined.sort((a, b) => String(a.date).localeCompare(String(b.date)));

    combined.forEach((cd) => {
      const row = document.createElement('div');
      row.className = 'cd-row';
      const target = new Date(`${cd.date}T00:00:00`);
      const days = Math.round((target.getTime() - todayStart.getTime()) / 86400000);
      let badgeText = '';
      if (days > 0) badgeText = `${days} 天`;
      else if (days === 0) badgeText = '今天 🎉';
      else badgeText = `已过 ${Math.abs(days)} 天`;

      const rawTitle = String(cd.title || '').trim();
      const emojiMatch = rawTitle.match(/^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*/u);
      const iconChar = emojiMatch ? emojiMatch[1] : (cd.isHoliday ? '🎊' : '📅');
      const cleanTitle = emojiMatch ? rawTitle.slice(emojiMatch[0].length).trim() || rawTitle : rawTitle;

      row.innerHTML = `
        <div class="cd-left-wrap">
          <span class="cd-icon-badge"></span>
          <div>
            <div class="cd-title"><span class="cd-title-txt"></span>${cd.isHoliday ? '<span class="holiday-tag">节日</span>' : ''}</div>
            <div class="cd-date"></div>
          </div>
        </div>
        <div class="cd-right">
          <span class="cd-days-badge"></span>
          ${cd.isHoliday ? '' : '<button class="row-icon-btn danger del-cd-btn" title="删除">✕</button>'}
        </div>
      `;
      row.querySelector('.cd-icon-badge').textContent = iconChar;
      row.querySelector('.cd-title-txt').textContent = cleanTitle;
      row.querySelector('.cd-date').textContent = cd.date;
      row.querySelector('.cd-days-badge').textContent = badgeText;
      const delBtn = row.querySelector('.del-cd-btn');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          state.countdowns = state.countdowns.filter((x) => x.id !== cd.id);
          saveAll();
          renderCountdowns();
        });
      }
      countdownsList.appendChild(row);
    });
  }

  // =========================================================
  // BUILT-IN WEB AUDIO WHITE NOISE SYNTHESIZER (Zero Network)
  // =========================================================
  let noiseCtx = null;
  let noiseGain = null;
  let noiseSource = null;

  const NOISE_LABELS = {
    off: '🔇 静音',
    rain: '🌧️ 雨声',
    wind: '🍃 微风',
    fire: '🔥 炉火'
  };

  function stopWhiteNoise() {
    if (noiseGain && noiseCtx) {
      try {
        noiseGain.gain.exponentialRampToValueAtTime(0.0001, noiseCtx.currentTime + 0.25);
      } catch { }
    }
    const oldSrc = noiseSource;
    const oldCtx = noiseCtx;
    noiseSource = null;
    noiseGain = null;
    noiseCtx = null;
    if (oldSrc || oldCtx) {
      setTimeout(() => {
        try { if (oldSrc) oldSrc.stop(); } catch { }
        try { if (oldCtx) oldCtx.close(); } catch { }
      }, 280);
    }
  }

  function startWhiteNoise(mode) {
    stopWhiteNoise();
    if (mode === 'off') return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      // Generate warm pink/brown noise
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i += 1) {
        const white = Math.random() * 2 - 1;
        if (mode === 'fire') {
          lastOut = (lastOut + 0.02 * white) / 1.02;
          const crackle = Math.random() > 0.9994 ? (Math.random() * 0.45) : 0;
          data[i] = lastOut * 3.2 + crackle;
        } else if (mode === 'wind') {
          lastOut = (lastOut + 0.04 * white) / 1.04;
          data[i] = lastOut * 2.4;
        } else {
          // Gentle steady rain
          lastOut = (lastOut + 0.06 * white) / 1.06;
          data[i] = lastOut * 2.0 + white * 0.12;
        }
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      if (mode === 'rain') {
        filter.type = 'lowpass';
        filter.frequency.value = 1150;
      } else if (mode === 'wind') {
        filter.type = 'bandpass';
        filter.frequency.value = 420;
        filter.Q.value = 1.4;
      } else {
        filter.type = 'lowpass';
        filter.frequency.value = 340;
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 0.6);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      noiseCtx = ctx;
      noiseGain = gain;
      noiseSource = src;
    } catch { }
  }

  function renderWhiteNoiseBtn() {
    whiteNoiseBtn.textContent = NOISE_LABELS[state.whiteNoiseMode] || NOISE_LABELS.off;
    whiteNoiseBtn.classList.toggle('active', state.whiteNoiseMode !== 'off');
  }

  function renderShelf() {
    shelfList.innerHTML = '';
    if (!state.shelf || state.shelf.length === 0) {
      shelfList.innerHTML = '<div class="shelf-empty">将文件拖到灵动岛上即可快速暂存</div>';
      return;
    }

    state.shelf.forEach((item) => {
      const chip = document.createElement('div');
      chip.className = 'shelf-item';

      const icon = item.type === 'file' ? '📄' : '📋';
      chip.innerHTML = `<span>${icon}</span><span class="shelf-item-name"></span><button class="shelf-del" title="移除">×</button>`;
      chip.querySelector('.shelf-item-name').textContent = item.label;

      if (item.type === 'file') {
        chip.draggable = true;
        chip.addEventListener('dragstart', (e) => {
          e.preventDefault();
          e.stopPropagation();
          isDraggingOutFile = true;
          clearTimeout(dragOutResetTimer);
          dragOutResetTimer = setTimeout(() => { isDraggingOutFile = false; }, 1600);
          window.islandAPI.startFileDrag(item.value);
        });
        chip.addEventListener('dragend', () => {
          clearTimeout(dragOutResetTimer);
          dragOutResetTimer = setTimeout(() => { isDraggingOutFile = false; }, 250);
        });
        chip.title = `${item.label}\n左键：打开 / 拖出发送\n右键：复制完整文件路径`;
        chip.addEventListener('contextmenu', async (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (item.value) {
            await window.islandAPI.copyText(item.value);
            showHudToast({ icon: '📋', title: `已复制路径：${item.label}`, duration: 1800, force: true, pulseKind: 'success' });
          }
        });
      }

      chip.addEventListener('click', async (e) => {
        if (e.target.closest('.shelf-del')) return;
        if (item.type === 'file') {
          const ok = await window.islandAPI.openPath(item.value);
          if (!ok) {
            chip.style.borderColor = '#ef4444';
            chip.title = `文件已被移动或删除：${item.value}`;
            setTimeout(() => { chip.style.borderColor = ''; }, 900);
          }
        } else {
          await window.islandAPI.copyText(item.value);
          chip.style.borderColor = '#34d399';
          setTimeout(() => { chip.style.borderColor = ''; }, 600);
        }
      });

      chip.querySelector('.shelf-del').addEventListener('click', (e) => {
        e.stopPropagation();
        state.shelf = state.shelf.filter((x) => x.id !== item.id);
        saveAll();
        renderShelf();
      });

      shelfList.appendChild(chip);
    });
  }

  function applyTheme(theme) {
    const valid = ['oled', 'dark', 'light'].includes(theme) ? theme : 'dark';
    state.settings.theme = valid;
    island.classList.remove('theme-oled', 'theme-dark', 'theme-light');
    island.classList.add(`theme-${valid}`);
    segThemeOled.classList.toggle('active', valid === 'oled');
    segThemeDark.classList.toggle('active', valid === 'dark');
    segThemeLight.classList.toggle('active', valid === 'light');
  }

  function applyPillWidth(width) {
    const w = Math.max(250, Math.min(500, Number(width) || 280));
    state.settings.pillWidth = w;
    island.style.setProperty('--pill-width', `${w}px`);
    pillWidthSlider.value = w;
    pillWidthVal.textContent = w;
    requestAnimationFrame(updatePillMarquee);
  }

  function renderPaths() {
    if (shelfPathDisplay) {
      shelfPathDisplay.textContent = state.paths.shelfDir || '--';
      shelfPathDisplay.title = state.paths.shelfDir || '';
    }
    if (dataPathDisplay) {
      dataPathDisplay.textContent = state.paths.dataDir || '--';
      dataPathDisplay.title = state.paths.dataDir || '';
    }
    if (videoPathDisplay) {
      videoPathDisplay.textContent = state.paths.videoDir || '--';
      videoPathDisplay.title = state.paths.videoDir || '';
    }
  }

  function applyOpacity(val) {
    const pct = Math.max(45, Math.min(100, Number(val) || 96));
    state.settings.opacity = pct;
    const alphaStr = (pct / 100).toFixed(2);
    document.documentElement.style.setProperty('--island-alpha', alphaStr);
    island.style.setProperty('--island-alpha', alphaStr);
    opacitySlider.value = pct;
    opacityVal.textContent = pct;
  }

  function applyScrollSpeed(speed) {
    const valid = ['slow', 'normal', 'fast'].includes(speed) ? speed : 'normal';
    state.settings.scrollSpeed = valid;
    segSpeedSlow.classList.toggle('active', valid === 'slow');
    segSpeedNormal.classList.toggle('active', valid === 'normal');
    segSpeedFast.classList.toggle('active', valid === 'fast');
    updatePillMarquee(true);
  }

  function scheduleHealthReminder() {
    if (healthInterval) {
      clearInterval(healthInterval);
      healthInterval = null;
    }
    const mins = Number(state.settings.healthReminderMinutes) || 0;
    if (mins > 0) {
      healthInterval = setInterval(() => {
        playChime();
        showHudToast({
          icon: '💧',
          title: `已工作 ${mins} 分钟，喝口水远眺 20 秒吧`,
          actionText: '喝水 +1',
          duration: 7000,
          force: true,
          pulseKind: 'remind',
          onAction: () => {
            const k = getDateKey();
            if (!state.habits || typeof state.habits !== 'object') state.habits = {};
            if (!state.habits[k]) state.habits[k] = { water: 0, sport: 0, read: 0 };
            state.habits[k].water = Math.min(8, (Number(state.habits[k].water) || 0) + 1);
            saveAll();
            window.dispatchEvent(new Event('island:habits-updated'));
            showHudToast({ icon: '💧', title: `喝水打卡成功（今日 ${state.habits[k].water}/8）`, duration: 2000, force: true, pulseKind: 'success' });
          }
        });
      }, mins * 60 * 1000);
    }
  }

  function checkScheduledTaskReminders() {
    const now = new Date();
    const today = getDateKey(now);
    const nowTotalMin = now.getHours() * 60 + now.getMinutes();

    for (const task of state.tasks) {
      if (task.done || !task.remindTime) continue;
      const parts = String(task.remindTime).split(':');
      if (parts.length !== 2) continue;
      const targetMin = Number(parts[0]) * 60 + Number(parts[1]);
      if (Number.isNaN(targetMin)) continue;

      const diff = targetMin - nowTotalMin;
      const key = `${today}|${task.id}|${task.remindTime}`;
      if (diff >= 0 && diff <= 5 && !remindedTaskKeys.has(key)) {
        remindedTaskKeys.add(key);
        playChime();
        showHudToast({
          icon: '⏰',
          title: `${diff === 0 ? '日程已到点' : `${diff}分钟后`} · ${task.title}`,
          actionText: '延后 10m',
          duration: 7000,
          force: true,
          pulseKind: 'remind',
          onAction: () => {
            showHudToast({ icon: '⏰', title: `已延后 10 分钟提醒：${task.title}`, duration: 2000, force: true });
            setTimeout(() => {
              playChime();
              showHudToast({ icon: '⏰', title: `贪睡提醒到点 · ${task.title}`, duration: 6000, force: true, pulseKind: 'remind' });
            }, 10 * 60 * 1000);
          }
        });
      }
    }
  }
  setInterval(checkScheduledTaskReminders, 15000);

  function getScreenshotMode() {
    if (['off', 'prompt', 'auto'].includes(state.settings.screenshotMode)) {
      return state.settings.screenshotMode;
    }
    return state.settings.screenshotCapture === false ? 'off' : 'prompt';
  }

  function applyPillCompact(compact) {
    const flag = Boolean(compact);
    state.settings.pillCompact = flag;
    island.classList.toggle('pill-compact', flag);
    segPillNormal.classList.toggle('active', !flag);
    segPillCompact.classList.toggle('active', flag);
  }

  function parseHMToMin(str, fallback) {
    const parts = String(str || '').split(':');
    if (parts.length !== 2) return fallback;
    const m = Number(parts[0]) * 60 + Number(parts[1]);
    return Number.isNaN(m) ? fallback : m;
  }

  function checkAutoThemeSchedule() {
    if (!state.settings.autoThemeEnabled) return;
    const now = new Date();
    const curMin = now.getHours() * 60 + now.getMinutes();
    const dayMin = parseHMToMin(state.settings.autoThemeDayTime, 8 * 60);
    const nightMin = parseHMToMin(state.settings.autoThemeNightTime, 19 * 60);
    const isDay = dayMin < nightMin
      ? (curMin >= dayMin && curMin < nightMin)
      : (curMin >= dayMin || curMin < nightMin);

    const desired = isDay ? 'light' : (state.settings.autoThemeNightStyle === 'oled' ? 'oled' : 'dark');
    if (state.settings.theme !== desired) {
      applyTheme(desired);
      saveAll();
    }
  }
  setInterval(checkAutoThemeSchedule, 30000);

  function renderSettings() {
    applyTheme(state.settings.theme || 'dark');
    applyOpacity(state.settings.opacity !== undefined ? state.settings.opacity : 96);
    applyPillWidth(state.settings.pillWidth || 210);
    applyPillCompact(Boolean(state.settings.pillCompact));
    applyScrollSpeed(state.settings.scrollSpeed || 'normal');
    renderPaths();
    const isUp = state.settings.expandDir === 'up';
    stage.classList.toggle('expand-up', isUp);
    stage.style.paddingTop = isUp ? '0px' : '12px';
    pinBtn.classList.toggle('active', state.settings.pinned);
    chkAutoTheme.checked = Boolean(state.settings.autoThemeEnabled);
    autoThemeConfigRow.classList.toggle('hidden', !state.settings.autoThemeEnabled);
    autoDayTimeText.textContent = state.settings.autoThemeDayTime || '08:00';
    autoNightTimeText.textContent = state.settings.autoThemeNightTime || '19:00';
    const isNightOled = state.settings.autoThemeNightStyle === 'oled';
    btnNightDark.classList.toggle('active', !isNightOled);
    btnNightOled.classList.toggle('active', isNightOled);
    offWorkTimeText.textContent = state.settings.offWorkTime || '18:00';
    const chkOffWorkCountdown = document.getElementById('chkOffWorkCountdown');
    const offWorkCountdownTimeText = document.getElementById('offWorkCountdownTimeText');
    if (chkOffWorkCountdown) chkOffWorkCountdown.checked = state.settings.offWorkEnabled !== false;
    if (offWorkCountdownTimeText) offWorkCountdownTimeText.textContent = state.settings.offWorkTime || '18:00';
    chkLockCapsule.checked = Boolean(state.settings.locked);
    chkHideFullscreen.checked = state.settings.hideOnFullscreen !== false;
    chkClipHistory.checked = state.settings.clipHistoryEnabled !== false;
    const shotMode = getScreenshotMode();
    shotModeBtns.forEach((b) => b.classList.toggle('active', b.dataset.mode === shotMode));
    inputWeatherCity.value = state.settings.weatherCity || '';
    const hm = Number(state.settings.healthReminderMinutes) || 0;
    healthBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.min) === hm));
    segHover.classList.toggle('active', state.settings.expandMode === 'hover');
    segClick.classList.toggle('active', state.settings.expandMode === 'click');
    const pMode = getPillMode();
    segPillTask.classList.toggle('active', pMode === 'task');
    segPillMedia.classList.toggle('active', pMode === 'media');
    segPillCycle.classList.toggle('active', pMode === 'cycle');
    const warmth = Math.max(0, Math.min(100, Number(state.settings.warmth) || 0));
    settingsWarmthSlider.value = warmth;
    settingsWarmthVal.textContent = warmth;
    chkHudToasts.checked = Boolean(state.settings.hudToasts);
    chkAutoStart.checked = Boolean(state.settings.autoStart);
    applyPageLayout(state.activePageId);
    renderPageManager();
    if (state.settings.locked && state.expanded) {
      collapseIsland();
    }
  }

  let lastSaveErrorShownAt = 0;
  function saveAll() {
    window.islandAPI.saveState({
      tasks: state.tasks,
      settings: state.settings,
      shelf: state.shelf,
      clipHistory: state.clipHistory,
      quickApps: state.quickApps,
      notes: state.notes,
      countdowns: state.countdowns,
      checkins: state.checkins,
      markets: state.markets,
      pinnedClips: state.pinnedClips,
      habits: state.habits,
      snippets: state.snippets || [],
      lastResetDate: state.lastResetDate || getDateKey()
    }).then((res) => {
      // 主进程写盘失败时必须让用户知道，否则数据会静默丢失
      const err = res && (res.writeError || (res.ok === false ? { message: res.error } : null));
      if (err && Date.now() - lastSaveErrorShownAt > 60000) {
        lastSaveErrorShownAt = Date.now();
        try {
          showHudToast({
            icon: '⚠️',
            title: '数据保存失败，请检查磁盘空间或权限',
            value: String(err.message || '').slice(0, 40),
            duration: 5000,
            force: true,
            pulseKind: 'warn'
          });
        } catch {}
      }
    }).catch((e) => {
      console.error('saveState failed:', e);
    });
  }

  // =========================================================
  // FOCUS TIMER (LIVE ACTIVITY)
  // =========================================================
  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function renderTimer() {
    const str = formatTime(state.timerRemainSec);
    timerDisplay.textContent = str;
    pillTimerText.textContent = str;
    timerDisplay.classList.toggle('running', state.timerRunning);
    timerToggleBtn.classList.toggle('running', state.timerRunning);
    timerToggleBtn.textContent = state.timerRunning ? '暂停' : '开始';
    renderPill();
  }

  function toggleTimer() {
    if (state.timerRunning) {
      clearInterval(timerInterval);
      state.timerRunning = false;
    } else {
      if (state.timerRemainSec <= 0) state.timerRemainSec = state.timerTotalSec;
      state.timerRunning = true;
      timerInterval = setInterval(() => {
        state.timerRemainSec -= 1;
        if (state.timerRemainSec <= 0) {
          state.timerRemainSec = 0;
          state.timerRunning = false;
          clearInterval(timerInterval);
          const customLabel = state.timerCustomNote || '';
          state.timerCustomNote = '';
          const minsDone = Math.max(1, Math.round(state.timerTotalSec / 60));
          const pendingNow = getPendingTasks();
          const focusedTask = !customLabel && pendingNow.length > 0 ? pendingNow[Math.min(state.selectedPendingIdx, pendingNow.length - 1)] : null;
          const today = getDateKey();
          if (!state.checkins[today]) {
            state.checkins[today] = { checkedInAt: getTimeHM(), records: [] };
          }
          state.checkins[today].records.unshift({
            id: `pomo-${Date.now()}`,
            taskId: focusedTask ? focusedTask.id : null,
            title: customLabel ? `倒计时完成 · ${customLabel}` : (focusedTask ? `番茄专注 ${minsDone}m · ${focusedTask.title}` : `完成 ${minsDone} 分钟番茄专注`),
            category: focusedTask ? focusedTask.category : '工作',
            note: customLabel ? `${minsDone}分钟自定义提醒` : '番茄钟自动打卡',
            dailyRepeat: false,
            time: getTimeHM()
          });
          state.checkins[today].checkedInAt = getTimeHM();
          saveAll();
          renderTaskHero();
          if (state.subView === 'checkin') renderCheckinView();

          renderTimer();
          playChime();
          showHudToast({
            icon: customLabel ? '⏰' : '🍅',
            title: customLabel ? `时间到：${customLabel}` : (focusedTask ? `专注完成：${focusedTask.title}` : `已完成 ${minsDone} 分钟专注（已自动打卡）`),
            actionText: '休息 5m',
            duration: 6500,
            force: true,
            pulseKind: 'remind',
            onAction: () => {
              state.timerTotalSec = 5 * 60;
              state.timerRemainSec = 5 * 60;
              presetChips.forEach((c) => c.classList.toggle('active', Number(c.dataset.min) === 5));
              toggleTimer();
            }
          });
          return;
        }
        renderTimer();
      }, 1000);
    }
    renderTimer();
  }

  presetChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const mins = Number(chip.dataset.min) || 25;
      clearInterval(timerInterval);
      state.timerRunning = false;
      state.timerTotalSec = mins * 60;
      state.timerRemainSec = mins * 60;
      presetChips.forEach((c) => c.classList.toggle('active', c === chip));
      renderTimer();
    });
  });

  timerToggleBtn.addEventListener('click', toggleTimer);
  timerDisplay.style.cursor = 'pointer';
  timerDisplay.title = '点击自定义分钟数，可附备注（如：10 取快递）';
  timerDisplay.addEventListener('click', () => {
    if (state.timerRunning) return;
    if (timerDisplay.querySelector('input')) return;
    const curMin = Math.max(1, Math.round(state.timerTotalSec / 60));
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.value = state.timerCustomNote ? `${curMin} ${state.timerCustomNote}` : String(curMin);
    inp.placeholder = '如 10 取快递';
    inp.className = 'timer-inline-input';
    inp.style.width = '106px';
    inp.style.fontSize = '14px';
    timerDisplay.textContent = '';
    timerDisplay.appendChild(inp);
    inp.focus();
    inp.select();
    let done = false;
    const commit = (apply) => {
      if (done) return;
      done = true;
      if (apply) {
        const raw = String(inp.value || '').trim();
        const m = raw.match(/^(\d+)(?:\s+(.+))?$/);
        const mins = Math.max(1, Math.min(180, m ? parseInt(m[1], 10) : curMin));
        state.timerCustomNote = m && m[2] ? m[2].trim().slice(0, 14) : '';
        state.timerTotalSec = mins * 60;
        state.timerRemainSec = mins * 60;
        presetChips.forEach((c) => c.classList.toggle('active', Number(c.dataset.min) === mins));
        if (state.timerCustomNote) {
          showHudToast({ icon: '⏰', title: `已设 ${mins} 分钟提醒：${state.timerCustomNote}`, duration: 2000, force: true });
        }
      }
      renderTimer();
    };
    inp.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); commit(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); commit(false); }
    });
    inp.addEventListener('blur', () => commit(true));
  });
  timerResetBtn.addEventListener('click', () => {
    clearInterval(timerInterval);
    state.timerRunning = false;
    state.timerRemainSec = state.timerTotalSec;
    renderTimer();
  });

  whiteNoiseBtn.addEventListener('click', () => {
    const order = ['off', 'rain', 'wind', 'fire'];
    const nextIdx = (order.indexOf(state.whiteNoiseMode) + 1) % order.length;
    state.whiteNoiseMode = order[nextIdx];
    renderWhiteNoiseBtn();
    startWhiteNoise(state.whiteNoiseMode);
  });

  // =========================================================
  // EVENT HANDLERS
  // =========================================================
  // Header page dots (initialized dynamically via applyPageLayout)
  applyPageLayout('tasks');

  // Media circular buttons (Pill + Header)
  function triggerPlayPauseOptimistic() {
    window.islandAPI.mediaCommand('playpause');
    const m = state.system && state.system.media;
    if (m && m.hasSession) {
      const curPlaying = optimisticPlaying !== null && Date.now() < optimisticMediaLockUntil
        ? optimisticPlaying
        : m.status === 'Playing';
      const nextPlaying = !curPlaying;
      optimisticPlaying = nextPlaying;
      optimisticMediaLockUntil = Date.now() + 1100;
      m.status = nextPlaying ? 'Playing' : 'Paused';
      mediaBigPlay.classList.toggle('hidden', nextPlaying);
      mediaBigPause.classList.toggle('hidden', !nextPlaying);
      mediaEqualizer.classList.toggle('paused', !nextPlaying);
      mediaStatusBadge.textContent = nextPlaying ? '正在播放' : '已暂停';
      renderPill();
    }
  }

  pillMediaBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerPlayPauseOptimistic();
  });

  headerMediaBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerPlayPauseOptimistic();
  });

  headerMediaBtn.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    switchToPageId('media');
  });

  // Pin & Settings buttons
  pinBtn.addEventListener('click', () => {
    state.settings.pinned = !state.settings.pinned;
    renderSettings();
    saveAll();
  });

  settingsBtn.addEventListener('click', () => {
    if (state.subView === 'settings') {
      state.subView = 'none';
      updateSubViews();
    } else {
      openSubView('settings');
    }
  });

  // Right-click settings gear for 1-click quick toggle between 亮白 & 极黑
  settingsBtn.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const nextTheme = state.settings.theme === 'light' ? 'oled' : 'light';
    applyTheme(nextTheme);
    saveAll();
  });

  // Task Hero actions
  prevTaskBtn.addEventListener('click', () => {
    state.selectedPendingIdx -= 1;
    renderTaskHero();
    renderPill();
  });

  nextTaskBtn.addEventListener('click', () => {
    state.selectedPendingIdx += 1;
    renderTaskHero();
    renderPill();
  });

  completeTaskBtn.addEventListener('click', () => {
    const pending = getPendingTasks();
    if (pending.length === 0) return;
    const idx = Math.min(state.selectedPendingIdx, pending.length - 1);
    const target = pending[idx];
    target.done = true;
    target.statusText = '已完成';
    target.completedAt = Date.now();
    recordTaskCompletionInCheckin(target, true);
    playChime('remind');
    saveAll();
    renderAllTasks();

    // Subtle celebration feedback
    completeTaskBtn.style.transform = 'scale(0.93)';
    setTimeout(() => { completeTaskBtn.style.transform = ''; }, 160);
  });

  openTaskListBtn.addEventListener('click', () => openSubView('tasks'));
  emptyOpenListBtn.addEventListener('click', () => openSubView('tasks'));
  openCheckinHeroBtn.addEventListener('click', () => {
    state.selectedCheckinDate = getDateKey();
    openSubView('checkin');
  });
  emptyCheckinBtn.addEventListener('click', () => {
    state.selectedCheckinDate = getDateKey();
    openSubView('checkin');
  });
  openCheckinFromListBtn.addEventListener('click', () => {
    state.selectedCheckinDate = getDateKey();
    openSubView('checkin');
  });

  backFromTasksBtn.addEventListener('click', () => {
    resetTaskForm(true);
    state.subView = 'none';
    updateSubViews();
  });

  backFromCheckinBtn.addEventListener('click', () => {
    state.subView = 'none';
    updateSubViews();
  });

  toggleNewTaskFormBtn.addEventListener('click', () => {
    if (state.editingTaskId) {
      resetTaskForm(false);
      inputTaskTitle.focus();
      return;
    }
    const willOpen = newTaskForm.classList.contains('hidden');
    if (willOpen) {
      resetTaskForm(false);
      newTaskForm.classList.remove('hidden');
      inputTaskTitle.focus();
    } else {
      resetTaskForm(true);
    }
  });

  cancelTaskEditBtn.addEventListener('click', () => {
    resetTaskForm(true);
  });

  newTaskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const nextCategory = inputTaskCategory.value || '工作';
    const nextStatus = inputTaskStatus.value.trim() || '待进行';
    const nextDone = nextStatus === '已完成';
    const sharedNote = inputTaskNote.value.trim();
    const sharedRemind = currentTaskRemindValue || '';
    const repSeg = document.getElementById('taskRepeatCycleSeg');
    const sharedCycle = (repSeg && repSeg.dataset.cycle) || (inputTaskRepeat.checked ? 'daily' : 'none');
    const sharedRepeat = sharedCycle !== 'none';

    if (state.editingTaskId) {
      const title = inputTaskTitle.value.trim();
      if (!title) {
        inputTaskTitle.focus();
        return;
      }
      const target = state.tasks.find((t) => t.id === state.editingTaskId);
      if (target) {
        const prevDone = Boolean(target.done);
        target.title = title;
        target.category = nextCategory;
        target.statusText = nextStatus;
        target.note = sharedNote;
        target.remindTime = sharedRemind;
        target.dailyRepeat = sharedRepeat;
        target.repeatCycle = sharedCycle;
        target.done = nextDone;
        if (prevDone !== nextDone) {
          recordTaskCompletionInCheckin(target, nextDone);
        }
      }
    } else if (isBatchTaskMode) {
      const items = parseBatchTaskLines(inputBatchTasks.value);
      if (!items.length) {
        inputBatchTasks.focus();
        return;
      }
      const baseTs = Date.now();
      const created = items.map((item, idx) => ({
        id: `task-${baseTs}-${idx}`,
        title: item.title,
        category: nextCategory,
        statusText: nextStatus,
        note: item.inlineNote || sharedNote,
        remindTime: sharedRemind,
        dailyRepeat: sharedRepeat,
        repeatCycle: sharedCycle,
        done: nextDone,
        createdAt: baseTs - idx
      }));
      // Insert in exact user line order at the top of the list
      state.tasks.unshift(...created);
      if (nextDone) {
        created.forEach((t) => recordTaskCompletionInCheckin(t, true));
      }
      state.selectedPendingIdx = 0;
    } else {
      const title = inputTaskTitle.value.trim();
      if (!title) {
        inputTaskTitle.focus();
        return;
      }
      const newTask = {
        id: `task-${Date.now()}`,
        title,
        category: nextCategory,
        statusText: nextStatus,
        note: sharedNote,
        remindTime: sharedRemind,
        dailyRepeat: sharedRepeat,
        repeatCycle: sharedCycle,
        done: nextDone,
        createdAt: Date.now()
      };
      state.tasks.unshift(newTask);
      if (nextDone) recordTaskCompletionInCheckin(newTask, true);
      state.selectedPendingIdx = 0;
    }

    resetTaskForm(true);
    saveAll();
    renderAllTasks();
  });

  // Manual check-in & copy daily report
  manualCheckinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const today = getDateKey();
    const text = inputCheckinNote.value.trim() || '每日工作已打卡完成';
    if (!state.checkins[today]) {
      state.checkins[today] = { checkedInAt: getTimeHM(), records: [] };
    }
    state.checkins[today].records.unshift({
      id: `manual-${Date.now()}`,
      taskId: null,
      title: text,
      category: '工作',
      note: '手动打卡',
      dailyRepeat: false,
      time: getTimeHM()
    });
    state.checkins[today].checkedInAt = getTimeHM();
    inputCheckinNote.value = '';
    saveAll();
    renderCheckinView();
    renderTaskHero();
  });

  copyReportBtn.addEventListener('click', async () => {
    const dateKey = state.selectedCheckinDate || getDateKey();
    const recs = getDayRecords(dateKey);
    const lines = [`【${dateKey} 工作打卡记录】`];
    if (recs.length === 0) {
      lines.push('暂无记录');
    } else {
      recs.forEach((r, idx) => {
        const noteStr = r.note ? `（${r.note}）` : '';
        lines.push(`${idx + 1}. [${r.category || '工作'}] ${r.title}${noteStr} · ${r.time || ''}`);
      });
    }
    await window.islandAPI.copyText(lines.join('\n'));
    const orig = copyReportBtn.textContent;
    copyReportBtn.textContent = '已复制 ✓';
    setTimeout(() => { copyReportBtn.textContent = orig; }, 1200);
  });

  // Check-in 7-day / Monthly Heatmap switcher & MD/CSV export
  btnViewWeek.addEventListener('click', () => {
    state.checkinViewMode = 'week';
    updateTallClass();
    renderCheckinView();
  });

  btnViewMonth.addEventListener('click', () => {
    state.checkinViewMode = 'month';
    updateTallClass();
    renderCheckinView();
  });

  prevMonthBtn.addEventListener('click', () => {
    state.heatmapMonth -= 1;
    if (state.heatmapMonth < 1) {
      state.heatmapMonth = 12;
      state.heatmapYear -= 1;
    }
    renderCheckinView();
  });

  nextMonthBtn.addEventListener('click', () => {
    state.heatmapMonth += 1;
    if (state.heatmapMonth > 12) {
      state.heatmapMonth = 1;
      state.heatmapYear += 1;
    }
    renderCheckinView();
  });

  async function triggerExportReport(format, btnEl) {
    const res = await window.islandAPI.exportReport({
      format,
      range: state.checkinViewMode,
      year: state.heatmapYear,
      month: state.heatmapMonth
    });
    if (res && res.ok) {
      const orig = btnEl.textContent;
      btnEl.textContent = '已导出 ✓';
      setTimeout(() => { btnEl.textContent = orig; }, 1400);
    }
  }

  exportMdBtn.addEventListener('click', () => triggerExportReport('md', exportMdBtn));
  exportCsvBtn.addEventListener('click', () => triggerExportReport('csv', exportCsvBtn));

  // Weather click refresh
  weatherPill.addEventListener('click', async () => {
    weatherTemp.textContent = '...';
    const w = await window.islandAPI.refreshWeather(state.settings.weatherCity);
    if (w) {
      state.weather = w;
      renderWeather();
    }
  });

  // Shelf tabs (Files vs Auto Clipboard History)
  tabShelfFiles.addEventListener('click', () => {
    state.shelfTab = 'files';
    renderShelfTabs();
  });
  tabShelfClips.addEventListener('click', () => {
    state.shelfTab = 'clips';
    renderShelfTabs();
  });

  // Page 3 Hub tab switches (Launcher / Notes / Countdowns)
  tabHubApps.addEventListener('click', () => { state.hubTab = 'apps'; renderHubTabs(); });
  tabHubNotes.addEventListener('click', () => { state.hubTab = 'notes'; renderHubTabs(); });
  tabHubCountdowns.addEventListener('click', () => { state.hubTab = 'countdowns'; renderHubTabs(); });

  // Quick Notes events
  let noteSaveTimer = null;
  noteTextarea.addEventListener('input', () => {
    const cur = state.notes.find((n) => n.id === state.activeNoteId);
    if (!cur) return;
    cur.text = noteTextarea.value;
    cur.updatedAt = Date.now();
    clearTimeout(noteSaveTimer);
    noteSaveTimer = setTimeout(() => {
      saveAll();
      renderNotes();
    }, 300);
  });

  addNoteBtn.addEventListener('click', () => {
    const item = { id: `note-${Date.now()}`, text: '', updatedAt: Date.now() };
    state.notes.unshift(item);
    state.activeNoteId = item.id;
    saveAll();
    renderNotes();
    noteTextarea.value = '';
    noteTextarea.focus();
  });

  pinNoteBtn.addEventListener('click', () => {
    const cur = state.notes.find((n) => n.id === state.activeNoteId);
    if (!cur) return;
    cur.pinned = !cur.pinned;
    saveAll();
    renderNotes();
  });

  copyNoteBtn.addEventListener('click', async () => {
    const txt = noteTextarea.value.trim();
    if (!txt) return;
    await window.islandAPI.copyText(txt);
    const orig = copyNoteBtn.textContent;
    copyNoteBtn.textContent = '已复制 ✓';
    setTimeout(() => { copyNoteBtn.textContent = orig; }, 1100);
  });

  delNoteBtn.addEventListener('click', () => {
    if (state.notes.length <= 1) {
      state.notes[0].text = '';
      noteTextarea.value = '';
    } else {
      state.notes = state.notes.filter((n) => n.id !== state.activeNoteId);
      state.activeNoteId = state.notes[0].id;
    }
    saveAll();
    renderNotes();
  });

  // Task reminder time picker
  btnTaskRemind.addEventListener('click', () => {
    openCustomTimePicker({
      title: '设定任务提醒时间',
      value: currentTaskRemindValue || '09:00',
      allowClear: true,
      onConfirm: (val) => setTaskRemindValue(val)
    });
  });

  // Off-work & Countdowns events
  btnOffWorkTime.addEventListener('click', () => {
    openCustomTimePicker({
      title: '设定每日下班时间',
      value: state.settings.offWorkTime || '18:00',
      allowClear: false,
      onConfirm: (val) => {
        state.settings.offWorkTime = val || '18:00';
        offWorkTimeText.textContent = state.settings.offWorkTime;
        offWorkCelebratedDate = '';
        saveAll();
        updateOffWorkCountdown();
      }
    });
  });

  // Off-work countdown switch + time setting (设置 → 提醒，位于考勤提醒上方)
  (function bindOffWorkCountdownSetting() {
    const chk = document.getElementById('chkOffWorkCountdown');
    const timeBtn = document.getElementById('btnOffWorkCountdownTime');
    const timeText = document.getElementById('offWorkCountdownTimeText');
    if (typeof state.settings.offWorkEnabled !== 'boolean') state.settings.offWorkEnabled = true;
    if (timeText) timeText.textContent = state.settings.offWorkTime || '18:00';
    if (chk) {
      chk.checked = state.settings.offWorkEnabled !== false;
      chk.addEventListener('change', () => {
        state.settings.offWorkEnabled = chk.checked;
        saveAll();
        updateOffWorkCountdown();
      });
    }
    if (timeBtn) {
      timeBtn.addEventListener('click', () => {
        openCustomTimePicker({
          title: '设定下班时间',
          value: state.settings.offWorkTime || '18:00',
          allowClear: false,
          onConfirm: (val) => {
            if (!val) return;
            state.settings.offWorkTime = val;
            if (timeText) timeText.textContent = val;
            offWorkTimeText.textContent = val;
            offWorkCelebratedDate = '';
            saveAll();
            updateOffWorkCountdown();
          }
        });
      });
    }
  })();

  toggleAutoHolidaysBtn.addEventListener('click', () => {
    state.settings.autoHolidays = state.settings.autoHolidays === false;
    saveAll();
    renderCountdowns();
  });

  toggleAddCdBtn.addEventListener('click', () => {
    addCountdownForm.classList.toggle('hidden');
    if (!addCountdownForm.classList.contains('hidden')) {
      selectedCdDateValue = getDateKey();
      cdDateText.textContent = selectedCdDateValue;
      inputCdTitle.focus();
    } else {
      customDateModal.classList.add('hidden');
    }
  });

  btnCdDateTrigger.addEventListener('click', openCustomDatePicker);
  dpPrevMonth.addEventListener('click', () => {
    dpViewMonth -= 1;
    if (dpViewMonth < 1) { dpViewMonth = 12; dpViewYear -= 1; }
    renderCustomDatePicker();
  });
  dpNextMonth.addEventListener('click', () => {
    dpViewMonth += 1;
    if (dpViewMonth > 12) { dpViewMonth = 1; dpViewYear += 1; }
    renderCustomDatePicker();
  });
  dpTodayBtn.addEventListener('click', () => {
    selectedCdDateValue = getDateKey();
    cdDateText.textContent = selectedCdDateValue;
    customDateModal.classList.add('hidden');
  });
  dpCloseBtn.addEventListener('click', () => {
    customDateModal.classList.add('hidden');
  });
  customDateModal.addEventListener('click', (e) => {
    if (e.target === customDateModal) customDateModal.classList.add('hidden');
  });

  addCountdownForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = inputCdTitle.value.trim();
    const date = selectedCdDateValue || getDateKey();
    const cycleBtn = document.getElementById('btnCdCycle');
    const cycle = cycleBtn ? (cycleBtn.dataset.cycle || 'none') : 'none';
    if (!title || !date) return;
    state.countdowns.push({ id: `cd-${Date.now()}`, title, date, cycle });
    inputCdTitle.value = '';
    customDateModal.classList.add('hidden');
    addCountdownForm.classList.add('hidden');
    saveAll();
    renderCountdowns();
  });

  // Quick Launcher Dock events (Page 3)
  toggleAddAppBtn.addEventListener('click', () => {
    addLauncherForm.classList.toggle('hidden');
    if (!addLauncherForm.classList.contains('hidden')) {
      inputAppName.focus();
    }
  });

  pickAppFileBtn.addEventListener('click', async () => {
    const picked = await window.islandAPI.pickLauncherFile();
    if (picked) {
      if (!inputAppName.value.trim()) inputAppName.value = picked.name;
      inputAppTarget.value = picked.target;
    }
  });

  pickAppFolderBtn.addEventListener('click', async () => {
    const picked = await window.islandAPI.pickLauncherFolder();
    if (picked) {
      if (!inputAppName.value.trim()) inputAppName.value = picked.name;
      inputAppTarget.value = picked.target;
    }
  });

  const inputAppSchedule = document.getElementById('inputAppSchedule');
  if (inputAppSchedule) {
    inputAppSchedule.addEventListener('click', () => {
      const cur = /^\d{2}:\d{2}$/.test(inputAppSchedule.value) ? inputAppSchedule.value : '09:00';
      openCustomTimePicker({
        title: '设定每日自动打开时间',
        value: cur,
        allowClear: true,
        onConfirm: (val) => {
          inputAppSchedule.value = val || '';
        }
      });
    });
    inputAppSchedule.addEventListener('keydown', (e) => {
      e.preventDefault();
      inputAppSchedule.click();
    });
  }

  addLauncherForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = inputAppName.value.trim();
    const target = inputAppTarget.value.trim();
    if (!name || !target) return;
    const isUrl = /^https?:\/\//i.test(target) || (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(target) && !target.includes('\\'));
    const normalizedTarget = isUrl && !/^https?:\/\//i.test(target) ? `https://${target}` : target;

    const manualIcon = inputAppIcon.value.trim();
    let icon = manualIcon && !LAUNCHER_PLACEHOLDER_ICONS.has(manualIcon) ? manualIcon : '';
    if (!icon && !isUrl && window.islandAPI.getLauncherIcon) {
      try {
        icon = await window.islandAPI.getLauncherIcon(normalizedTarget) || '';
      } catch (err) {
        console.error('getLauncherIcon failed:', err);
      }
    }

    const rawSched = inputAppSchedule ? inputAppSchedule.value.trim() : '';
    const scheduleTime = /^\d{2}:\d{2}$/.test(rawSched) ? rawSched : '';

    state.quickApps.push({
      id: `app-${Date.now()}`,
      name,
      type: isUrl ? 'url' : 'path',
      target: normalizedTarget,
      icon,
      iconChecked: true,
      scheduleTime
    });
    inputAppName.value = '';
    inputAppIcon.value = '';
    inputAppTarget.value = '';
    if (inputAppSchedule) inputAppSchedule.value = '';
    addLauncherForm.classList.add('hidden');
    saveAll();
    renderLauncher();
  });

  // Screen Brightness slider handler (shared by Settings & Media panel)
  function handleBrightnessInput(rawVal) {
    const val = Math.max(0, Math.min(100, Number(rawVal)));
    ignoreBrightSliderSync = true;
    settingsBrightSlider.value = val;
    mediaBrightSlider.value = val;
    if (brightFillBar) brightFillBar.style.width = `${val}%`;
    settingsBrightVal.textContent = val;
    mediaBrightVal.textContent = `${val}%`;
    clearTimeout(brightSendTimer);
    brightSendTimer = setTimeout(() => {
      window.islandAPI.setBrightness(val);
    }, 90);
  }

  function handleBrightnessRelease(rawVal) {
    const val = Math.max(0, Math.min(100, Number(rawVal)));
    clearTimeout(brightSendTimer);
    window.islandAPI.setBrightness(val);
    setTimeout(() => { ignoreBrightSliderSync = false; }, 600);
  }

  settingsBrightSlider.addEventListener('input', () => handleBrightnessInput(settingsBrightSlider.value));
  settingsBrightSlider.addEventListener('change', () => handleBrightnessRelease(settingsBrightSlider.value));
  mediaBrightSlider.addEventListener('input', () => handleBrightnessInput(mediaBrightSlider.value));
  mediaBrightSlider.addEventListener('change', () => handleBrightnessRelease(mediaBrightSlider.value));

  resetDailyNowBtn.addEventListener('click', () => {
    const count = state.tasks.filter((t) => t.dailyRepeat).length;
    if (count === 0) {
      const orig = resetDailyNowBtn.textContent;
      resetDailyNowBtn.textContent = '请先勾选循环任务';
      setTimeout(() => { resetDailyNowBtn.textContent = orig; }, 1400);
      return;
    }
    checkDailyRepeatReset(true);
    const orig = resetDailyNowBtn.textContent;
    resetDailyNowBtn.textContent = '已重置 ✓';
    setTimeout(() => { resetDailyNowBtn.textContent = orig; }, 1200);
  });

  // Media Page controls
  mediaPrevBtn.addEventListener('click', () => window.islandAPI.mediaCommand('prev'));
  mediaPlayPauseBtn.addEventListener('click', () => triggerPlayPauseOptimistic());
  mediaNextBtn.addEventListener('click', () => window.islandAPI.mediaCommand('next'));
  muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const audio = state.system && state.system.audio;
    const nextMuted = !(audio && audio.muted);
    if (audio) audio.muted = nextMuted;
    const curVol = Number(volumeSlider.value) || 0;
    if (volFillBar) volFillBar.style.width = nextMuted ? '0%' : `${curVol}%`;
    volumeVal.textContent = nextMuted ? '静音' : `${curVol}%`;
    volIconOn.classList.toggle('hidden', nextMuted || curVol === 0);
    volIconMute.classList.toggle('hidden', !(nextMuted || curVol === 0));
    window.islandAPI.mediaCommand('mute');
  });

  let volSendTimer = null;
  let lastSentVol = -1;
  function handleVolumeDrag(val) {
    ignoreVolumeSliderSync = true;
    volumeSlider.value = val;
    if (volFillBar) volFillBar.style.width = `${val}%`;
    volumeVal.textContent = `${val}%`;
    volIconOn.classList.toggle('hidden', val === 0);
    volIconMute.classList.toggle('hidden', val !== 0);
    if (val !== lastSentVol) {
      lastSentVol = val;
      clearTimeout(volSendTimer);
      volSendTimer = setTimeout(() => {
        window.islandAPI.setVolume(val);
      }, 35);
    }
  }
  function handleVolumeRelease(val) {
    clearTimeout(volSendTimer);
    lastSentVol = val;
    window.islandAPI.setVolume(val);
    setTimeout(() => { ignoreVolumeSliderSync = false; }, 450);
  }

  function bindSmoothPillSlider(wrapEl, onMove, onEnd, skipSelector) {
    if (!wrapEl) return;
    let activePointerId = null;
    let isDragging = false;
    const calcPct = (clientX) => {
      const rect = wrapEl.getBoundingClientRect();
      if (!rect.width) return 0;
      return Math.round(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
    };
    const cancelDrag = () => {
      if (activePointerId !== null) {
        try { wrapEl.releasePointerCapture(activePointerId); } catch {}
      }
      activePointerId = null;
      isDragging = false;
      wrapEl.classList.remove('is-dragging');
    };
    wrapEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (skipSelector && e.target.closest(skipSelector)) return;
      e.preventDefault();
      e.stopPropagation();
      activePointerId = e.pointerId;
      isDragging = true;
      wrapEl.setPointerCapture(e.pointerId);
      wrapEl.classList.add('is-dragging');
      onMove(calcPct(e.clientX));
    });
    wrapEl.addEventListener('pointermove', (e) => {
      if (!isDragging || activePointerId !== e.pointerId) return;
      // Strict guard: left mouse button MUST still be physically held down
      if ((e.buttons & 1) !== 1) {
        cancelDrag();
        return;
      }
      onMove(calcPct(e.clientX));
    });
    const finishDrag = (e) => {
      if (!isDragging || activePointerId !== e.pointerId) return;
      const finalVal = calcPct(e.clientX);
      cancelDrag();
      onEnd(finalVal);
    };
    wrapEl.addEventListener('pointerup', finishDrag);
    wrapEl.addEventListener('pointercancel', cancelDrag);
    wrapEl.addEventListener('lostpointercapture', cancelDrag);
    window.addEventListener('blur', cancelDrag);
  }

  bindSmoothPillSlider(volPillWrap, handleVolumeDrag, handleVolumeRelease, '#muteBtn');
  bindSmoothPillSlider(brightPillWrap, handleBrightnessInput, handleBrightnessRelease, null);

  volumeSlider.addEventListener('input', () => handleVolumeDrag(Number(volumeSlider.value)));
  volumeSlider.addEventListener('change', () => handleVolumeRelease(Number(volumeSlider.value)));

  // Shelf folder button
  openShelfDirQuickBtn.addEventListener('click', () => {
    window.islandAPI.openShelfDir();
  });

  // Settings controls
  backFromSettingsBtn.addEventListener('click', () => {
    state.subView = 'none';
    updateSubViews();
  });

  segThemeOled.addEventListener('click', () => {
    applyTheme('oled');
    saveAll();
  });

  segThemeDark.addEventListener('click', () => {
    applyTheme('dark');
    saveAll();
  });

  segThemeLight.addEventListener('click', () => {
    applyTheme('light');
    saveAll();
  });

  chkAutoTheme.addEventListener('change', () => {
    state.settings.autoThemeEnabled = chkAutoTheme.checked;
    autoThemeConfigRow.classList.toggle('hidden', !state.settings.autoThemeEnabled);
    saveAll();
    checkAutoThemeSchedule();
  });
  btnAutoDayTime.addEventListener('click', () => {
    openCustomTimePicker({
      title: '设定白天亮白切换时间',
      value: state.settings.autoThemeDayTime || '08:00',
      allowClear: false,
      onConfirm: (val) => {
        state.settings.autoThemeDayTime = val || '08:00';
        autoDayTimeText.textContent = state.settings.autoThemeDayTime;
        saveAll();
        checkAutoThemeSchedule();
      }
    });
  });
  btnAutoNightTime.addEventListener('click', () => {
    openCustomTimePicker({
      title: '设定夜间深色切换时间',
      value: state.settings.autoThemeNightTime || '19:00',
      allowClear: false,
      onConfirm: (val) => {
        state.settings.autoThemeNightTime = val || '19:00';
        autoNightTimeText.textContent = state.settings.autoThemeNightTime;
        saveAll();
        checkAutoThemeSchedule();
      }
    });
  });
  btnNightDark.addEventListener('click', () => {
    state.settings.autoThemeNightStyle = 'dark';
    btnNightDark.classList.add('active');
    btnNightOled.classList.remove('active');
    saveAll();
    checkAutoThemeSchedule();
  });
  btnNightOled.addEventListener('click', () => {
    state.settings.autoThemeNightStyle = 'oled';
    btnNightDark.classList.remove('active');
    btnNightOled.classList.add('active');
    saveAll();
    checkAutoThemeSchedule();
  });

  segPillNormal.addEventListener('click', () => {
    applyPillCompact(false);
    saveAll();
    if (!state.expanded) window.islandAPI.syncExpandDir();
  });
  segPillCompact.addEventListener('click', () => {
    applyPillCompact(true);
    saveAll();
    if (!state.expanded) window.islandAPI.syncExpandDir();
  });

  opacitySlider.addEventListener('input', () => {
    applyOpacity(opacitySlider.value);
  });
  opacitySlider.addEventListener('change', () => {
    saveAll();
  });

  segSpeedSlow.addEventListener('click', () => {
    applyScrollSpeed('slow');
    saveAll();
  });
  segSpeedNormal.addEventListener('click', () => {
    applyScrollSpeed('normal');
    saveAll();
  });
  segSpeedFast.addEventListener('click', () => {
    applyScrollSpeed('fast');
    saveAll();
  });

  chkHideFullscreen.addEventListener('change', () => {
    state.settings.hideOnFullscreen = chkHideFullscreen.checked;
    saveAll();
  });

  healthBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.healthReminderMinutes = Number(btn.dataset.min) || 0;
      healthBtns.forEach((b) => b.classList.toggle('active', b === btn));
      scheduleHealthReminder();
      saveAll();
    });
  });

  chkClipHistory.addEventListener('change', () => {
    state.settings.clipHistoryEnabled = chkClipHistory.checked;
    saveAll();
  });

  shotModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode || 'prompt';
      state.settings.screenshotMode = mode;
      state.settings.screenshotCapture = mode !== 'off';
      shotModeBtns.forEach((b) => b.classList.toggle('active', b === btn));
      saveAll();
    });
  });

  async function applyWeatherCity() {
    state.settings.weatherCity = inputWeatherCity.value.trim();
    saveAll();
    const orig = refreshWeatherBtn.textContent;
    refreshWeatherBtn.textContent = '...';
    const w = await window.islandAPI.refreshWeather(state.settings.weatherCity);
    refreshWeatherBtn.textContent = orig;
    if (w) {
      state.weather = w;
      renderWeather();
    }
  }
  refreshWeatherBtn.addEventListener('click', applyWeatherCity);
  inputWeatherCity.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyWeatherCity();
    }
  });

  chkLockCapsule.addEventListener('change', async () => {
    const locked = chkLockCapsule.checked;
    state.settings.locked = await window.islandAPI.setLocked(locked);
    if (state.settings.locked) {
      state.settings.pinned = false;
      state.isPointerInside = false;
      collapseIsland();
    }
    renderSettings();
  });

  segHover.addEventListener('click', () => {
    state.settings.expandMode = 'hover';
    renderSettings();
    saveAll();
  });

  segClick.addEventListener('click', () => {
    state.settings.expandMode = 'click';
    renderSettings();
    saveAll();
  });

  segPillTask.addEventListener('click', () => {
    state.settings.pillMode = 'task';
    state.settings.pillPreferMedia = false;
    renderSettings();
    renderPill();
    saveAll();
  });

  segPillMedia.addEventListener('click', () => {
    state.settings.pillMode = 'media';
    state.settings.pillPreferMedia = true;
    renderSettings();
    renderPill();
    saveAll();
  });

  segPillCycle.addEventListener('click', () => {
    state.settings.pillMode = 'cycle';
    state.settings.pillPreferMedia = false;
    pillCycleSlot = 0;
    renderSettings();
    renderPill();
    saveAll();
  });

  // Eye-care warm color temperature slider
  let warmthTimer = null;
  settingsWarmthSlider.addEventListener('input', () => {
    const val = Math.max(0, Math.min(100, Number(settingsWarmthSlider.value) || 0));
    state.settings.warmth = val;
    settingsWarmthVal.textContent = val;
    clearTimeout(warmthTimer);
    warmthTimer = setTimeout(() => {
      window.islandAPI.setWarmth(val);
    }, 50);
  });
  settingsWarmthSlider.addEventListener('change', () => {
    const val = Math.max(0, Math.min(100, Number(settingsWarmthSlider.value) || 0));
    clearTimeout(warmthTimer);
    window.islandAPI.setWarmth(val);
    saveAll();
  });

  pillWidthSlider.addEventListener('input', () => {
    applyPillWidth(pillWidthSlider.value);
  });
  pillWidthSlider.addEventListener('change', () => {
    saveAll();
  });

  chkHudToasts.addEventListener('change', () => {
    state.settings.hudToasts = chkHudToasts.checked;
    saveAll();
  });

  chkAutoStart.addEventListener('change', async () => {
    state.settings.autoStart = await window.islandAPI.setAutoStart(chkAutoStart.checked);
    renderSettings();
  });

  // Storage Path & Data Migration handlers
  chooseShelfDirBtn.addEventListener('click', async () => {
    const res = await window.islandAPI.chooseShelfDir();
    if (res && !res.canceled && res.paths) {
      state.paths = res.paths;
      renderPaths();
    }
  });

  openShelfDirBtn.addEventListener('click', () => {
    window.islandAPI.openShelfDir();
  });

  function hydrateImportedStore(imported) {
    if (!imported) return;
    state.tasks = imported.tasks || [];
    // 原地合并而非整体替换：其它模块（如通知管理）可能缓存了 state.settings 的引用，
    // 整体替换会让它们脱钩，导致用户修改不生效也无法持久化。
    Object.assign(state.settings, imported.settings || {});
    state.shelf = imported.shelf || [];
    state.clipHistory = imported.clipHistory || [];
    state.quickApps = imported.quickApps || [];
    state.notes = imported.notes || [];
    state.countdowns = imported.countdowns || [];
    state.checkins = imported.checkins || {};
    if (imported.markets && typeof imported.markets === 'object') state.markets = imported.markets;
    if (imported.habits && typeof imported.habits === 'object') state.habits = imported.habits;
    if (Array.isArray(imported.pinnedClips)) state.pinnedClips = imported.pinnedClips;
    if (Array.isArray(imported.snippets)) state.snippets = imported.snippets;
    state.lastResetDate = imported.lastResetDate || getDateKey();
    renderSettings();
    renderAllTasks();
    renderShelf();
    renderClipHistory();
    renderLauncher();
    renderNotes();
    renderCountdowns();
    if (typeof window.__reloadMarkets === 'function') window.__reloadMarkets();
    if (typeof window.__reloadStudyData === 'function') window.__reloadStudyData();
    updateOffWorkCountdown();
    scheduleHealthReminder();
    window.islandAPI.setWarmth(Number(state.settings.warmth) || 0);
  }

  chooseDataDirBtn.addEventListener('click', async () => {
    const res = await window.islandAPI.chooseDataDir();
    if (res && !res.canceled) {
      if (res.paths) state.paths = res.paths;
      if (res.store) hydrateImportedStore(res.store);
      else renderPaths();
      const orig = chooseDataDirBtn.textContent;
      chooseDataDirBtn.textContent = res.mode === 'load' ? '已加载 ✓' : '已迁移 ✓';
      setTimeout(() => { chooseDataDirBtn.textContent = orig; }, 1600);
    }
  });

  openDataDirBtn.addEventListener('click', () => {
    window.islandAPI.openDataDir();
  });

  if (chooseVideoDirBtn) {
    chooseVideoDirBtn.addEventListener('click', async () => {
      const res = await window.islandAPI.chooseVideoDir();
      if (res && !res.canceled) {
        if (res.paths) state.paths = res.paths;
        renderPaths();
        const orig = chooseVideoDirBtn.textContent;
        chooseVideoDirBtn.textContent = '已更新 ✓';
        setTimeout(() => { chooseVideoDirBtn.textContent = orig; }, 1600);
      }
    });
  }

  if (openVideoDirBtn) {
    openVideoDirBtn.addEventListener('click', () => {
      window.islandAPI.openVideoDir();
    });
  }

  exportDataBtn.addEventListener('click', async () => {
    const orig = exportDataBtn.textContent;
    exportDataBtn.disabled = true;
    exportDataBtn.textContent = '打包中...';
    migrationStatusText.textContent = '正在打包所有数据与视频原文件，请稍候...';
    try {
      const res = await window.islandAPI.exportData();
      if (res && res.ok) {
        exportDataBtn.textContent = '已导出 ✓';
        const extra = res.isZip
          ? `（含 ${res.videoFilesCount || 0} 个视频原文件、${res.shelfFilesCount || 0} 个中转站文件）`
          : '（轻量 JSON，不含视频与中转站原文件）';
        migrationStatusText.textContent = `已打包备份${extra}：${res.filePath}`;
        setTimeout(() => { exportDataBtn.textContent = orig; }, 1800);
      } else if (res && res.canceled) {
        exportDataBtn.textContent = orig;
        migrationStatusText.textContent = '一键打包导出/导入任务、便签、投资、单词/词语及视频原文件 (.zip)';
      } else if (res && res.error) {
        exportDataBtn.textContent = orig;
        migrationStatusText.textContent = `导出失败：${res.error}`;
      }
    } finally {
      exportDataBtn.disabled = false;
    }
  });

  importDataBtn.addEventListener('click', async () => {
    const orig = importDataBtn.textContent;
    importDataBtn.disabled = true;
    importDataBtn.textContent = '导入中...';
    migrationStatusText.textContent = '正在解压恢复全部数据与视频原文件，请稍候...';
    try {
      const res = await window.islandAPI.importData();
      if (res && res.ok && res.store) {
        hydrateImportedStore(res.store);
        importDataBtn.textContent = '已导入 ✓';
        const vNote = res.isZip
          ? `与 ${res.restoredVideos || 0} 个视频原文件、${res.restoredShelf || 0} 个中转站文件`
          : '';
        migrationStatusText.textContent = `一键迁移导入成功：任务、便签、投资、知识库${vNote}已全部还原`;
        setTimeout(() => { importDataBtn.textContent = orig; }, 2000);
      } else if (res && res.canceled) {
        importDataBtn.textContent = orig;
        migrationStatusText.textContent = '一键打包导出/导入任务、便签、投资、单词/词语及视频原文件 (.zip)';
      } else if (res && res.error) {
        importDataBtn.textContent = orig;
        migrationStatusText.textContent = `导入失败：${res.error}`;
      }
    } finally {
      importDataBtn.disabled = false;
    }
  });

  const btnSaveUserDefault = document.getElementById('btnSaveUserDefault');
  if (btnSaveUserDefault) {
    btnSaveUserDefault.addEventListener('click', () => {
      const snap = JSON.parse(JSON.stringify(state.settings || {}));
      delete snap.userDefaultSettings;
      delete snap.posX;
      delete snap.posY;
      delete snap.windowLayouts;
      state.settings.userDefaultSettings = snap;
      saveAll();
      showExpandedToast('✓', '已将当前设置存为你的专属默认', '', 2200);
    });
  }

  const btnResetAllSettings = document.getElementById('btnResetAllSettings');
  if (btnResetAllSettings) {
    let resetConfirmTimer = null;
    btnResetAllSettings.addEventListener('click', () => {
      if (!btnResetAllSettings.classList.contains('is-confirming')) {
        btnResetAllSettings.classList.add('is-confirming');
        btnResetAllSettings.textContent = '再次点击确认重置';
        clearTimeout(resetConfirmTimer);
        resetConfirmTimer = setTimeout(() => {
          btnResetAllSettings.classList.remove('is-confirming');
          btnResetAllSettings.textContent = '重置默认设置';
        }, 4000);
        return;
      }
      clearTimeout(resetConfirmTimer);
      btnResetAllSettings.classList.remove('is-confirming');
      btnResetAllSettings.textContent = '重置默认设置';

      const keepAutoStart = Boolean(state.settings.autoStart);
      const keepExpandDir = state.settings.expandDir || 'down';
      const keepPosX = state.settings.posX;
      const keepPosY = state.settings.posY;
      const keepLayouts = Array.isArray(state.settings.windowLayouts) ? state.settings.windowLayouts : [];
      const keepOffApps = Array.isArray(state.settings.offWorkCloseApps) ? state.settings.offWorkCloseApps : undefined;
      const keepUserDefault = state.settings.userDefaultSettings && typeof state.settings.userDefaultSettings === 'object'
        ? JSON.parse(JSON.stringify(state.settings.userDefaultSettings))
        : null;

      const factoryDefaults = {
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
      autoStart: keepAutoStart,
      expandDir: keepExpandDir,
      posX: keepPosX,
      posY: keepPosY,
      windowLayouts: keepLayouts,
      ...(keepOffApps ? { offWorkCloseApps: keepOffApps } : {})
      };

      state.settings = keepUserDefault
        ? {
            ...factoryDefaults,
            ...keepUserDefault,
            autoStart: keepAutoStart,
            expandDir: keepExpandDir,
            posX: keepPosX,
            posY: keepPosY,
            windowLayouts: keepLayouts,
            userDefaultSettings: keepUserDefault
          }
        : factoryDefaults;

      saveAll();
      renderSettings();
      applyPageLayout('tasks');
      renderPill();
      updateOffWorkCountdown();
      scheduleHealthReminder();
      if (window.islandAPI.setWarmth) window.islandAPI.setWarmth(Number(state.settings.warmth) || 0);
      if (window.islandAPI.syncShortcuts) window.islandAPI.syncShortcuts(state.settings.shortcuts || {});
      window.dispatchEvent(new CustomEvent('island:settings-reset'));
      showExpandedToast('✓', keepUserDefault ? '已还原为你保存的专属默认设置' : '已重置为默认设置（数据已保留）', '', 2400);
    });
  }

  quitAppBtn.addEventListener('click', () => {
    window.islandAPI.quitApp();
  });

  // =========================================================
  // FREE DESKTOP DRAGGING (Works on BOTH Pill & Expanded Card)
  // =========================================================
  let dragCandidate = false;
  let dragStartClientX = 0;
  let dragStartClientY = 0;
  let activePointerId = null;

  function isInteractiveTarget(target) {
    return Boolean(
      target.closest(
        'button, input, select, textarea, label, canvas, a, [role="button"], ' +
        '.shelf-item, .task-item, .launcher-tile, .switch, .page-dot, .hm-cell, .day-cell, ' +
        '.timer-display, .timer-mode-btn, .stats-unified, .tool-hit-row, .tool-sub-drawer, ' +
        '.custom-color-modal, .custom-color-card, .note-math-pill, .mkt-row, .glass-slider-wrap, ' +
        '.snippet-chip, .v3-modal-card, #v3Modal, .clip-smart-pill, .v3-tab-pill, .v3-power-card, .study-hero-card, #studySubDrawer, .cow-mascot-stage'
      )
    );
  }

  island.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (isInteractiveTarget(e.target)) return;

    dragCandidate = true;
    state.isDraggingWindow = false;
    dragStartClientX = e.clientX;
    dragStartClientY = e.clientY;
    activePointerId = e.pointerId;
    try {
      island.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
  });

  island.addEventListener('pointermove', (e) => {
    if (!dragCandidate || state.isDraggingWindow) return;
    const dist = Math.hypot(e.clientX - dragStartClientX, e.clientY - dragStartClientY);
    if (dist >= 4) {
      state.isDraggingWindow = true;
      suppressNextPillClick = true;
      clearHoverOpenTimer();
      clearTimeout(hoverCloseTimer);
      setClickThrough(false);
      window.islandAPI.startDrag({ expanded: state.expanded, height: island.offsetHeight });
    }
  });

  function finishDrag() {
    if (state.isDraggingWindow) {
      window.islandAPI.endDrag({ expanded: state.expanded, height: island.offsetHeight });
      state.isDraggingWindow = false;
      setTimeout(() => { suppressNextPillClick = false; }, 120);
    }
    dragCandidate = false;
    if (activePointerId !== null) {
      try {
        island.releasePointerCapture(activePointerId);
      } catch {
        // Ignore
      }
      activePointerId = null;
    }
  }

  island.addEventListener('pointerup', finishDrag);
  island.addEventListener('pointercancel', finishDrag);
  window.addEventListener('blur', finishDrag);

  // =========================================================
  // DRAG-AND-DROP FILES ONTO DYNAMIC ISLAND (Notch Shelf)
  // =========================================================
  let dragCounter = 0;
  let isDraggingOutFile = false;
  let dragOutResetTimer = null;

  island.addEventListener('dragenter', (e) => {
    if (isDraggingOutFile) return;
    e.preventDefault();
    dragCounter += 1;
    island.classList.add('drag-active');
    dropOverlay.classList.remove('hidden');
  });

  island.addEventListener('dragover', (e) => {
    if (isDraggingOutFile) return;
    e.preventDefault();
  });

  island.addEventListener('dragleave', (e) => {
    if (isDraggingOutFile) return;
    e.preventDefault();
    dragCounter = Math.max(0, dragCounter - 1);
    if (dragCounter === 0) {
      island.classList.remove('drag-active');
      dropOverlay.classList.add('hidden');
    }
  });

  island.addEventListener('drop', async (e) => {
    if (isDraggingOutFile) return;
    e.preventDefault();
    dragCounter = 0;
    island.classList.remove('drag-active');
    dropOverlay.classList.add('hidden');

    const files = Array.from(e.dataTransfer.files || []);
    if (files.length === 0) return;

    let addedCount = 0;
    for (const file of files) {
      const filePath = window.islandAPI.getFilePath(file);
      if (!filePath) continue;
      const stored = await window.islandAPI.storeShelfFile(filePath);
      const savedPath = stored && stored.value ? stored.value : filePath;
      const label = stored && stored.label ? stored.label : file.name;
      state.shelf.unshift({
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'file',
        label,
        value: savedPath,
        addedAt: Date.now()
      });
      addedCount += 1;
    }

    if (addedCount === 0) return;
    state.shelf = state.shelf.slice(0, 12);
    saveAll();
    renderShelf();

    if (state.expanded) {
      switchToPageId('live');
    } else {
      showHudToast({
        icon: '📁',
        title: `已转存至灵动中转站 (${addedCount}项)`,
        value: '查看',
        duration: 2400
      });
    }
  });

  // =========================================================
  // SYSTEM UPDATES & DYNAMIC ISLAND EVENT HUD TRIGGERS
  // =========================================================
  function handleSystemUpdate(payload) {
    const prev = state.system;
    if (payload.media && payload.media.thumbnail === '__KEEP__') {
      payload.media.thumbnail = (prev.media && prev.media.thumbnail) ? prev.media.thumbnail : '';
    }
    state.system = payload;

    // 1. Volume change HUD (triggered when adjusted externally e.g. keyboard keys)
    if (payload.audio && payload.audio.volume >= 0) {
      if (lastKnownVolume !== null && payload.audio.volume !== lastKnownVolume && !ignoreVolumeSliderSync) {
        showHudToast({
          icon: payload.audio.muted || payload.audio.volume === 0 ? '🔇' : '🔊',
          title: payload.audio.muted ? '已静音' : '系统音量',
          value: `${payload.audio.volume}%`,
          progress: payload.audio.volume,
          duration: 1900
        });
      }
      lastKnownVolume = payload.audio.volume;
    }

    // 2. Charging status change HUD (classic iPhone Dynamic Island animation!)
    if (payload.battery && payload.battery.hasBattery) {
      if (lastKnownCharging !== null && payload.battery.charging !== lastKnownCharging) {
        showHudToast({
          icon: payload.battery.charging ? '⚡' : '🔋',
          title: payload.battery.charging ? '正在充电' : '已断开电源',
          value: `${payload.battery.percent}%`,
          progress: payload.battery.percent,
          duration: 2600
        });
      }
      lastKnownCharging = payload.battery.charging;
    }

    // 3. Track change HUD
    const trackKey = payload.media && payload.media.hasSession ? `${payload.media.title}|${payload.media.artist}` : '';
    if (trackKey && trackKey !== lastKnownTrack && lastKnownTrack !== '' && payload.media.status === 'Playing') {
      showHudToast({
        icon: '🎵',
        title: payload.media.title,
        value: payload.media.artist ? payload.media.artist.slice(0, 10) : '播放中',
        duration: 2600
      });
    }
    if (payload.media && payload.media.hasSession) {
      lastKnownTrack = trackKey;
    } else if (prev.media && !prev.media.hasSession) {
      lastKnownTrack = '';
    }

    // 4. Audio output device change HUD (e.g. Bluetooth headphones / AirPods connected!)
    if (payload.audio && payload.audio.deviceName) {
      if (lastKnownAudioDevice !== null && payload.audio.deviceName !== lastKnownAudioDevice) {
        const shortDev = payload.audio.deviceName.replace(/\s*\(.*?\)\s*$/, '').trim() || payload.audio.deviceName;
        playChime('device');
        showHudToast({
          icon: '🎧',
          title: `音频设备 · ${shortDev}`,
          value: '已连接',
          duration: 3000
        });
      }
      lastKnownAudioDevice = payload.audio.deviceName;
    }

    // 5. USB removable drive plug-in / safe removal HUD
    if (Array.isArray(payload.drives)) {
      if (lastKnownDrives !== null) {
        const added = payload.drives.filter((d) => !lastKnownDrives.includes(d));
        const removed = lastKnownDrives.filter((d) => !payload.drives.includes(d));
        if (added.length > 0) {
          playChime('device');
          showHudToast({
            icon: '💾',
            title: `已插入存储设备 · ${added[0]}`,
            value: '就绪',
            duration: 3200
          });
        } else if (removed.length > 0) {
          playChime('device');
          showHudToast({
            icon: '⏏️',
            title: `设备已安全移除 · ${removed[0]}`,
            value: '已弹出',
            duration: 2800
          });
        }
      }
      lastKnownDrives = [...payload.drives];
    }

    renderMediaAndSystem();
  }

  // =========================================================
  // BOOTSTRAP
  // =========================================================
  async function init() {
    const loaded = await window.islandAPI.loadState();
    state.tasks = loaded.tasks || [];
    // 原地合并，保持 state.settings 对象引用稳定（见 hydrateImportedStore 说明）
    Object.assign(state.settings, loaded.settings || {});
    state.shelf = loaded.shelf || [];
    state.clipHistory = loaded.clipHistory || [];
    state.quickApps = loaded.quickApps || [];
    state.notes = loaded.notes || [];
    state.countdowns = loaded.countdowns || [];
    state.checkins = loaded.checkins || {};
    state.markets = loaded.markets || null;
    state.pinnedClips = loaded.pinnedClips || [];
    state.habits = loaded.habits || null;
    state.snippets = Array.isArray(loaded.snippets) ? loaded.snippets : [];
    state.lastResetDate = loaded.lastResetDate || getDateKey();
    state.selectedCheckinDate = getDateKey();
    if (loaded.paths) {
      state.paths = loaded.paths;
    }
    if (loaded.weather) {
      state.weather = loaded.weather;
    }
    if (loaded.lyrics) {
      state.lyrics = loaded.lyrics;
    }
    if (loaded.system) {
      state.system = loaded.system;
      if (loaded.system.audio && loaded.system.audio.volume >= 0) {
        lastKnownVolume = loaded.system.audio.volume;
      }
      if (loaded.system.audio && loaded.system.audio.deviceName) {
        lastKnownAudioDevice = loaded.system.audio.deviceName;
      }
      if (Array.isArray(loaded.system.drives)) {
        lastKnownDrives = [...loaded.system.drives];
      }
      if (loaded.system.battery && loaded.system.battery.hasBattery) {
        lastKnownCharging = loaded.system.battery.charging;
      }
      if (loaded.system.media && loaded.system.media.hasSession) {
        lastKnownTrack = `${loaded.system.media.title}|${loaded.system.media.artist}`;
      }
    }

    checkDailyRepeatReset(false);
    renderSettings();
    checkAutoThemeSchedule();
    scheduleHealthReminder();
    renderWeather();
    renderAllTasks();
    renderMediaAndSystem();
    renderShelf();
    renderClipHistory();
    renderShelfTabs();
    renderLauncher();
    renderHubTabs();
    renderWhiteNoiseBtn();
    updateOffWorkCountdown();
    renderTimer();

    window.islandAPI.onSystemUpdate(handleSystemUpdate);
    window.islandAPI.onLyricsUpdate((data) => {
      state.lyrics = data || { trackKey: '', lines: [] };
      lyricCycleIdx = 0;
      lastLyricCycleAt = Date.now();
      renderPill();
    });
    window.islandAPI.onWeatherUpdate((w) => {
      state.weather = w;
      renderWeather();
    });
    window.islandAPI.onClipHistoryUpdate((list) => {
      state.clipHistory = Array.isArray(list) ? list : [];
      renderClipHistory();
    });
    async function saveCapturedShotToShelf(silentToastTitle) {
      const saved = await window.islandAPI.saveScreenshotToShelf();
      if (saved && saved.ok) {
        state.shelf.unshift({
          id: `shot-${Date.now()}`,
          type: 'file',
          label: saved.label,
          value: saved.value,
          addedAt: Date.now()
        });
        state.shelf = state.shelf.slice(0, 12);
        saveAll();
        renderShelf();
        state.shelfTab = 'files';
        renderShelfTabs();
        showHudToast({
          icon: '✓',
          title: silentToastTitle || '截图已保存至灵动中转站',
          value: '已存',
          duration: 1800,
          force: true
        });
      }
    }

    window.islandAPI.onScreenshotCaptured(async (shot) => {
      if (!shot) return;
      const mode = getScreenshotMode();
      if (mode === 'off') return;
      if (mode === 'auto') {
        await saveCapturedShotToShelf('截图已自动存入中转站');
        return;
      }
      showHudToast({
        thumbUrl: shot.thumb,
        title: `已捕获截图 (${shot.width}×${shot.height})`,
        actionText: '存中转站',
        duration: 5000,
        force: true,
        onAction: () => saveCapturedShotToShelf('截图已保存至灵动中转站')
      });
    });
    window.islandAPI.onTrayAction(async (action) => {
      if (action === 'toggle-expand') {
        if (state.expanded) collapseIsland();
        else expandIsland();
      } else if (action === 'force-expand') {
        expandIsland();
      } else       if (action === 'open-settings') {
        const refreshed = await window.islandAPI.loadState();
        Object.assign(state.settings, refreshed.settings || {});
        // 与主进程真实穿透态重新对齐：不能再伪造 lastIgnoreState 并丢弃
        // isPointerInside（会让 leave 处理器提前 return，穿透态卡死、悬停失灵）
        setClickThrough(!state.isPointerInside, true);
        renderSettings();
        openSubView('settings');
      } else if (action === 'settings-updated') {
        const refreshed = await window.islandAPI.loadState();
        Object.assign(state.settings, refreshed.settings || {});
        setClickThrough(!state.isPointerInside, true);
        renderSettings();
      }
    });
    window.__islandCtx = {
      state,
      island,
      saveAll,
      renderAllTasks,
      renderTaskList,
      renderCountdowns,
      renderShelf,
      renderShelfTabs,
      renderNotes,
      openCustomTimePicker,
      renderClipHistory,
      renderSettings,
      renderPill,
      showHudToast,
      playChime,
      playUiSfx,
      getDateKey,
      switchPage,
      expandIsland,
      collapseIsland,
      pauseHoverOpen: (ms = 1400) => {
        clearHoverOpenTimer();
        suppressHoverOpenUntil = Date.now() + ms;
        // 抑制窗到期后自动补布防：指针未离开也能展开（原先要离开再回来）
        armHoverOpenIfEligible();
      },
      applyTheme,
      applyPillWidth
    };
    window.dispatchEvent(new CustomEvent('island:ready'));
  }

  init();
})();
