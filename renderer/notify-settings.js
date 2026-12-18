// =========================================================================
// 通知管理模块：按应用控制灵动岛胶囊的消息提醒
// - 动态扫描本机已安装软件（卸载注册表），生成每项开关
// - 关闭的应用不再在胶囊上弹出提醒（软件本身正常收消息，不受影响）
// - 默认全部开启；开关状态持久化在 state.settings.notifyDisabled
// =========================================================================
(function () {
  function bootNotifySettings() {
    const ctx = window.__islandCtx;
    if (!ctx) return;
    const { state, saveAll, showHudToast } = ctx;

    const chkMaster = document.getElementById('chkNotifyMaster');
    const chkSystem = document.getElementById('chkNotifySystem');
    const chkTray = document.getElementById('chkNotifyTray');
    const scanStatus = document.getElementById('notifyScanStatus');
    const appListEl = document.getElementById('notifyAppList');
    const searchInp = document.getElementById('notifyAppSearch');
    const btnRescan = document.getElementById('btnRescanApps');
    const btnAllOn = document.getElementById('btnNotifyAllOn');
    const btnAllOff = document.getElementById('btnNotifyAllOff');

    if (!appListEl) return;

    // ---- 持久化结构 ----
    if (typeof state.settings.notifyMaster !== 'boolean') state.settings.notifyMaster = true;
    if (typeof state.settings.notifySystem !== 'boolean') state.settings.notifySystem = true;
    if (typeof state.settings.notifyTray !== 'boolean') state.settings.notifyTray = true;
    if (!state.settings.notifyDisabled || typeof state.settings.notifyDisabled !== 'object') {
      state.settings.notifyDisabled = {};
    }
    // 注意：不能缓存 notifyDisabled 的引用。state.settings 及其子对象可能在
    // 「数据导入 / 托盘打开设置 / 设置已更新」等流程中被重新赋值，缓存会导致
    // 用户在面板上的修改既不生效也无法持久化。必须每次动态读取。
    const getMap = () => {
      if (!state.settings.notifyDisabled || typeof state.settings.notifyDisabled !== 'object') {
        state.settings.notifyDisabled = {};
      }
      return state.settings.notifyDisabled;
    };

    // 通用来源（不带具体软件名）的保留字，需走各自的独立开关
    const GENERIC_SOURCES = {
      '系统托盘消息': 'notifyTray'
    };

    let scannedApps = [];

    // ---- 应用名匹配：flashApp 可能是进程名/窗口标题/中文名 ----
    const norm = (s) => String(s || '').toLowerCase().replace(/[\s._\-()（）]/g, '');
    const ALIAS = {
      weixin: '微信', wechat: '微信', wxwork: '企业微信', dingtalk: '钉钉',
      feishu: '飞书', lark: '飞书', qq: 'qq', tim: 'qq', telegram: 'telegram'
    };

    function isAppDisabled(appName) {
      const raw = String(appName || '').trim();
      if (!raw) return false;
      const n = norm(raw);
      const alias = ALIAS[n] ? norm(ALIAS[n]) : '';
      const disabledMap = getMap();
      // 精确匹配优先；避免「微信」误伤「企业微信」这类包含关系
      for (const key of Object.keys(disabledMap)) {
        if (!disabledMap[key]) continue;
        const k = norm(key);
        if (!k) continue;
        if (k === n || (alias && k === alias)) return true;
      }
      // 仅当一方是另一方的完整词边界匹配时才做包含判断
      for (const key of Object.keys(disabledMap)) {
        if (!disabledMap[key]) continue;
        const k = norm(key);
        if (!k || k.length < 2 || n.length < 2) continue;
        if (n.startsWith(k) || k.startsWith(n)) {
          // 「企业微信」vs「微信」：要求剩余部分不是常见后缀词
          const longer = n.length > k.length ? n : k;
          const shorter = n.length > k.length ? k : n;
          const rest = longer.slice(shorter.length);
          if (!/^(企业|个人|电脑|网页|版|客户端)$/.test(rest)) return true;
        }
      }
      return false;
    }

    // 暴露给 v2-features.js 的通知聚合器做过滤
    window.__notifyGate = (appName) => {
      if (!state.settings.notifyMaster) return false;
      const raw = String(appName || '').trim();
      // 通用来源走各自的独立开关（系统托盘图标闪烁 / 未读计数汇总）
      const genericKey = GENERIC_SOURCES[raw];
      if (genericKey) return state.settings[genericKey] !== false;
      return !isAppDisabled(appName);
    };
    window.__notifySystemGate = () => !!(state.settings.notifyMaster && state.settings.notifySystem);

    // ---- 渲染列表 ----
    function renderList() {
      const q = norm(searchInp ? searchInp.value : '');
      const list = q
        ? scannedApps.filter((a) => norm(a.name).includes(q))
        : scannedApps;
      appListEl.innerHTML = '';
      if (!list.length) {
        const empty = document.createElement('div');
        empty.className = 'notify-app-empty';
        empty.textContent = scannedApps.length ? '没有匹配的软件' : '未扫描到已安装软件';
        appListEl.appendChild(empty);
        return;
      }
      list.forEach((app) => {
        const row = document.createElement('div');
        row.className = 'notify-app-row';
        const info = document.createElement('div');
        info.className = 'notify-app-info';
        const nameEl = document.createElement('div');
        nameEl.className = 'notify-app-name';
        nameEl.textContent = app.name;
        const subEl = document.createElement('div');
        subEl.className = 'notify-app-sub';
        subEl.textContent = [app.publisher, app.version].filter(Boolean).join(' · ') || '—';
        info.appendChild(nameEl);
        info.appendChild(subEl);

        const label = document.createElement('label');
        label.className = 'switch';
        const inp = document.createElement('input');
        inp.type = 'checkbox';
        inp.checked = !getMap()[app.name];
        inp.addEventListener('change', () => {
          const map = getMap();
          if (inp.checked) delete map[app.name];
          else map[app.name] = true;
          saveAll();
        });
        const slider = document.createElement('span');
        slider.className = 'slider';
        label.appendChild(inp);
        label.appendChild(slider);

        row.appendChild(info);
        row.appendChild(label);
        appListEl.appendChild(row);
      });
    }

    // ---- 扫描 ----
    async function scanApps(manual) {
      if (scanStatus) scanStatus.textContent = '正在扫描本机已安装软件…';
      try {
        const res = await window.islandAPI.scanNotifyApps();
        if (res && res.ok && Array.isArray(res.apps)) {
          scannedApps = res.apps;
          if (scanStatus) {
            scanStatus.textContent = `已扫描到 ${scannedApps.length} 款已安装软件 · 关闭开关后该软件的新消息不再在胶囊提醒`;
          }
          renderList();
          if (manual) {
            showHudToast({ icon: '🔔', title: `已重新扫描：${scannedApps.length} 款软件`, duration: 2000, force: true });
          }
        } else {
          if (scanStatus) scanStatus.textContent = '扫描失败，请点击「重新扫描」重试';
        }
      } catch {
        if (scanStatus) scanStatus.textContent = '扫描失败，请点击「重新扫描」重试';
      }
    }

    // ---- 事件绑定 ----
    if (chkMaster) {
      chkMaster.checked = state.settings.notifyMaster;
      chkMaster.addEventListener('change', () => {
        state.settings.notifyMaster = chkMaster.checked;
        saveAll();
      });
    }
    if (chkSystem) {
      chkSystem.checked = state.settings.notifySystem;
      chkSystem.addEventListener('change', () => {
        state.settings.notifySystem = chkSystem.checked;
        saveAll();
      });
    }
    if (chkTray) {
      chkTray.checked = state.settings.notifyTray;
      chkTray.addEventListener('change', () => {
        state.settings.notifyTray = chkTray.checked;
        saveAll();
      });
    }
    if (searchInp) searchInp.addEventListener('input', renderList);
    if (btnRescan) btnRescan.addEventListener('click', () => scanApps(true));
    // 同步通用来源开关的勾选状态
    const syncGenericChecks = () => {
      if (chkTray) chkTray.checked = state.settings.notifyTray;
    };
    if (btnAllOn) {
      btnAllOn.addEventListener('click', () => {
        const map = getMap();
        Object.keys(map).forEach((k) => delete map[k]);
        state.settings.notifyTray = true;
        saveAll();
        renderList();
        syncGenericChecks();
        showHudToast({ icon: '🔔', title: '已开启全部软件通知', duration: 1800, force: true });
      });
    }
    if (btnAllOff) {
      btnAllOff.addEventListener('click', () => {
        const map = getMap();
        scannedApps.forEach((a) => { map[a.name] = true; });
        state.settings.notifyTray = false;
        saveAll();
        renderList();
        syncGenericChecks();
        showHudToast({ icon: '🔕', title: '已关闭全部软件通知', duration: 1800, force: true });
      });
    }

    window.__mountNotifyPanel = () => { if (!scannedApps.length) scanApps(false); };
    scanApps(false);
  }

  if (window.__islandCtx) bootNotifySettings();
  else window.addEventListener('island:ready', bootNotifySettings, { once: true });
})();
