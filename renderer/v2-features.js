(() => {
  function bootV2() {
    const ctx = window.__islandCtx;
    if (!ctx) return;
    const { state, island, saveAll, renderAllTasks, renderTaskList, renderCountdowns, renderShelf, renderPill, showHudToast, playChime } = ctx;

    // =========================================================
    // 1. SETTINGS ENHANCEMENTS: 5 ACCENT COLORS, SCALE, PRIVACY,
    //    HOURLY GLOW, IDLE MOTTO, MULTI-DISPLAY, SNAPSHOT RESTORE
    // =========================================================
    const accentRow = document.getElementById('accentColorRow');
    const uiScaleSeg = document.getElementById('uiScaleSeg');
    const pillGlowSeg = document.getElementById('pillGlowSeg');
    const pillGlowColors = document.getElementById('pillGlowColors');
    const btnGlowCustomColor = document.getElementById('btnGlowCustomColor');
    const pillGlowWidthSeg = document.getElementById('pillGlowWidthSeg');
    const chkPrivacyBlur = document.getElementById('chkPrivacyBlur');
    const chkHourlyGlow = document.getElementById('chkHourlyGlow');
    const inputIdleMotto = document.getElementById('inputIdleMotto');
    const btnSaveMotto = document.getElementById('btnSaveMotto');
    const multiDisplayRow = document.getElementById('multiDisplayRow');
    const displayBtnsWrap = document.getElementById('displayBtnsWrap');
    const btnRestoreSnapshot = document.getElementById('btnRestoreSnapshot');
    const snapshotInfoText = document.getElementById('snapshotInfoText');

    function applyAccent(color) {
      const valid = ['blue', 'green', 'orange', 'purple', 'rose'].includes(color) ? color : 'blue';
      state.settings.accentColor = valid;
      island.setAttribute('data-accent', valid);
      if (accentRow) {
        accentRow.querySelectorAll('.accent-dot').forEach((b) => {
          b.classList.toggle('active', b.dataset.accent === valid);
        });
      }
    }

    function applyUiScale(scaleVal) {
      const sc = [0.9, 1, 1.12, 1.3].includes(Number(scaleVal)) ? Number(scaleVal) : 1;
      state.settings.uiScale = sc;
      island.style.zoom = '';
      island.style.transform = '';
      island.style.transformOrigin = '';
      document.documentElement.style.removeProperty('--ui-scale');
      if (window.islandAPI.setUiScale) {
        window.islandAPI.setUiScale(sc);
      }
      if (uiScaleSeg) {
        uiScaleSeg.querySelectorAll('.seg-btn').forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.scale) === sc);
        });
      }
    }

    function hexToRgbTuple(hex) {
      const clean = String(hex || '').replace('#', '').trim();
      if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '96, 165, 250';
      return `${parseInt(clean.slice(0, 2), 16)}, ${parseInt(clean.slice(2, 4), 16)}, ${parseInt(clean.slice(4, 6), 16)}`;
    }

    function applyPillGlow(mode) {
      const normalized = mode === 'accent' ? 'custom' : mode;
      const valid = ['off', 'custom', 'aurora'].includes(normalized) ? normalized : 'aurora';
      state.settings.pillGlow = valid;
      island.setAttribute('data-pill-glow', valid);
      if (pillGlowSeg) {
        pillGlowSeg.querySelectorAll('.seg-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.glow === valid);
        });
      }
    }

    function applyPillGlowColor(hex) {
      const color = /^#[0-9a-fA-F]{6}$/.test(String(hex || '')) ? hex.toLowerCase() : '#60a5fa';
      state.settings.pillGlowColor = color;
      island.style.setProperty('--pill-glow-rgb', hexToRgbTuple(color));
      if (btnGlowCustomColor) {
        btnGlowCustomColor.style.borderColor = color;
      }
      if (pillGlowColors) {
        pillGlowColors.querySelectorAll('.glow-dot').forEach((d) => {
          d.classList.toggle('active', d.dataset.gcolor.toLowerCase() === color);
        });
      }
    }

    function applyPillGlowWidth(widthVal) {
      const num = Number(widthVal);
      const valid = [1.5, 2, 2.5].includes(num) ? num : 1.5;
      state.settings.pillGlowWidth = valid;
      island.style.setProperty('--pill-glow-width', `${valid}px`);
      if (pillGlowWidthSeg) {
        pillGlowWidthSeg.querySelectorAll('.seg-btn').forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.gwidth) === valid);
        });
      }
    }

    applyAccent(state.settings.accentColor || 'blue');
    applyUiScale(state.settings.uiScale || 1);
    applyPillGlow(state.settings.pillGlow || 'aurora');
    applyPillGlowColor(state.settings.pillGlowColor || '#60a5fa');
    applyPillGlowWidth(state.settings.pillGlowWidth || 1.5);

    if (pillGlowSeg) {
      pillGlowSeg.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          applyPillGlow(btn.dataset.glow);
          saveAll();
          if (btn.dataset.glow !== 'off') {
            showHudToast({ icon: '✨', title: btn.dataset.glow === 'aurora' ? '已切换为极光流彩描边' : '已切换为单色流光描边', duration: 1600, force: true });
          }
        });
      });
    }
    if (pillGlowColors) {
      pillGlowColors.querySelectorAll('.glow-dot').forEach((dot) => {
        dot.addEventListener('click', () => {
          applyPillGlowColor(dot.dataset.gcolor);
          applyPillGlow('custom');
          saveAll();
        });
      });
    }
    // Custom Theme-Matched In-Card Color Picker Modal (replaces native OS color dialog)
    function hsvToHex(h, s, v) {
      const c = v * s;
      const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      const m = v - c;
      let r = 0, g = 0, b = 0;
      if (h < 60) { r = c; g = x; }
      else if (h < 120) { r = x; g = c; }
      else if (h < 180) { g = c; b = x; }
      else if (h < 240) { g = x; b = c; }
      else if (h < 300) { r = x; b = c; }
      else { r = c; b = x; }
      const toHex = (n) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
      return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }

    function hexToHsv(hex) {
      const clean = String(hex || '#60a5fa').replace('#', '');
      const r = parseInt(clean.slice(0, 2), 16) / 255;
      const g = parseInt(clean.slice(2, 4), 16) / 255;
      const b = parseInt(clean.slice(4, 6), 16) / 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      let h = 0;
      if (d !== 0) {
        if (max === r) h = 60 * (((g - b) / d) % 6);
        else if (max === g) h = 60 * ((b - r) / d + 2);
        else h = 60 * ((r - g) / d + 4);
      }
      if (h < 0) h += 360;
      return { h, s: max === 0 ? 0 : d / max, v: max };
    }

    let cpModal = null;
    let cpCurrentTarget = { title: '自定义描边颜色', getHex: () => state.settings.pillGlowColor || '#60a5fa', onPick: null, onDone: null };

    function openCustomColorPicker(opts = {}) {
      cpCurrentTarget = {
        title: opts.title || '自定义描边颜色',
        getHex: opts.getHex || (() => state.settings.pillGlowColor || '#60a5fa'),
        onPick: opts.onPick || ((hex) => { applyPillGlowColor(hex); applyPillGlow('custom'); }),
        onDone: opts.onDone || (() => saveAll())
      };
      const host = document.querySelector('.expanded-view') || island;
      if (!cpModal) {
        cpModal = document.createElement('div');
        cpModal.id = 'customColorModal';
        cpModal.className = 'custom-color-modal hidden';
        cpModal.innerHTML = `
          <div class="custom-color-card">
            <div class="cp-head">
              <span id="cpTitleText" class="cp-title">自定义描边颜色</span>
              <button type="button" id="cpCloseBtn" class="chip-subtle-btn">完成</button>
            </div>
            <div class="cp-sv-wrap">
              <canvas id="cpSvCanvas" width="220" height="106"></canvas>
              <div id="cpSvThumb" class="cp-sv-thumb"></div>
            </div>
            <input id="cpHueSlider" type="range" min="0" max="359" value="210" class="cp-hue-slider" />
            <div class="cp-foot">
              <span id="cpSwatch" class="cp-swatch"></span>
              <input id="cpHexInput" type="text" class="dark-input cp-hex-input" maxlength="7" placeholder="#60A5FA" />
            </div>
          </div>
        `;
        host.appendChild(cpModal);

        const canvas = cpModal.querySelector('#cpSvCanvas');
        const ctx2d = canvas.getContext('2d');
        const thumb = cpModal.querySelector('#cpSvThumb');
        const hueSlider = cpModal.querySelector('#cpHueSlider');
        const swatch = cpModal.querySelector('#cpSwatch');
        const hexInput = cpModal.querySelector('#cpHexInput');
        const closeBtn = cpModal.querySelector('#cpCloseBtn');
        const titleEl = cpModal.querySelector('#cpTitleText');

        let curHsv = hexToHsv('#60a5fa');

        const drawSv = () => {
          const w = canvas.width, h = canvas.height;
          ctx2d.fillStyle = `hsl(${curHsv.h}, 100%, 50%)`;
          ctx2d.fillRect(0, 0, w, h);
          const gW = ctx2d.createLinearGradient(0, 0, w, 0);
          gW.addColorStop(0, '#ffffff');
          gW.addColorStop(1, 'rgba(255,255,255,0)');
          ctx2d.fillStyle = gW;
          ctx2d.fillRect(0, 0, w, h);
          const gB = ctx2d.createLinearGradient(0, 0, 0, h);
          gB.addColorStop(0, 'rgba(0,0,0,0)');
          gB.addColorStop(1, '#000000');
          ctx2d.fillStyle = gB;
          ctx2d.fillRect(0, 0, w, h);
          thumb.style.left = `${Math.round(curHsv.s * 100)}%`;
          thumb.style.top = `${Math.round((1 - curHsv.v) * 100)}%`;
        };

        const syncUiFromHsv = (emitPick = true, persist = false) => {
          const hex = hsvToHex(curHsv.h, curHsv.s, curHsv.v);
          swatch.style.background = hex;
          hexInput.value = hex.toUpperCase();
          hueSlider.value = String(Math.round(curHsv.h));
          drawSv();
          if (emitPick && cpCurrentTarget.onPick) cpCurrentTarget.onPick(hex);
          if (persist) saveAll();
        };

        let pickingSv = false;
        const updateSvFromPointer = (ev) => {
          const r = canvas.getBoundingClientRect();
          if (!r.width || !r.height) return;
          curHsv.s = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
          curHsv.v = Math.max(0, Math.min(1, 1 - (ev.clientY - r.top) / r.height));
          syncUiFromHsv(true, false);
        };
        canvas.addEventListener('pointerdown', (ev) => {
          pickingSv = true;
          canvas.setPointerCapture(ev.pointerId);
          updateSvFromPointer(ev);
        });
        canvas.addEventListener('pointermove', (ev) => {
          if (!pickingSv || !(ev.buttons & 1)) return;
          updateSvFromPointer(ev);
        });
        canvas.addEventListener('pointerup', () => {
          if (!pickingSv) return;
          pickingSv = false;
          saveAll();
        });

        hueSlider.addEventListener('input', () => {
          curHsv.h = Number(hueSlider.value) || 0;
          syncUiFromHsv(true, false);
        });
        hueSlider.addEventListener('change', () => saveAll());

        hexInput.addEventListener('change', () => {
          let v = hexInput.value.trim();
          if (!v.startsWith('#')) v = '#' + v;
          if (/^#[0-9a-fA-F]{6}$/.test(v)) {
            curHsv = hexToHsv(v);
            syncUiFromHsv(true, true);
          }
        });

        const finishModal = () => {
          cpModal.classList.add('hidden');
          if (cpCurrentTarget.onDone) cpCurrentTarget.onDone();
        };
        closeBtn.addEventListener('click', finishModal);
        cpModal.addEventListener('click', (ev) => {
          if (ev.target === cpModal) finishModal();
        });
        cpModal._refresh = () => {
          titleEl.textContent = cpCurrentTarget.title;
          curHsv = hexToHsv(cpCurrentTarget.getHex());
          syncUiFromHsv(false, false);
        };
      }
      if (cpModal._refresh) cpModal._refresh();
      cpModal.classList.remove('hidden');
    }

    if (btnGlowCustomColor) {
      btnGlowCustomColor.addEventListener('click', () => openCustomColorPicker());
    }

    // Customizable Semantic Notification Pulse Colors (message / remind / gold / success / alert)
    const DEFAULT_PULSE_COLORS = {
      message: '#34d399',
      remind: '#fb923c',
      gold: '#facc15',
      success: '#38bdf8',
      alert: '#f87171'
    };
    const PULSE_KIND_LABELS = {
      message: '消息通知',
      remind: '提醒专注',
      gold: '金价预警',
      success: '完成下载',
      alert: '系统异常'
    };
    const pulseColorRow = document.getElementById('pulseColorRow');
    const btnResetPulseColors = document.getElementById('btnResetPulseColors');

    function getPulseColors() {
      const saved = (state.settings && state.settings.pulseColors) || {};
      const out = {};
      Object.keys(DEFAULT_PULSE_COLORS).forEach((k) => {
        const v = String(saved[k] || '');
        out[k] = /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : DEFAULT_PULSE_COLORS[k];
      });
      return out;
    }

    function applyAllPulseColors() {
      const cols = getPulseColors();
      state.settings.pulseColors = cols;
      Object.keys(cols).forEach((k) => {
        island.style.setProperty(`--pulse-${k}-hex`, cols[k]);
        island.style.setProperty(`--pulse-${k}-rgb`, hexToRgbTuple(cols[k]));
        const chip = pulseColorRow && pulseColorRow.querySelector(`.pulse-color-chip[data-pkind="${k}"]`);
        const dot = chip && chip.querySelector('.pulse-chip-dot');
        if (dot) dot.style.background = cols[k];
      });
    }
    applyAllPulseColors();

    if (pulseColorRow) {
      pulseColorRow.querySelectorAll('.pulse-color-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          const kind = chip.dataset.pkind;
          if (!DEFAULT_PULSE_COLORS[kind]) return;
          openCustomColorPicker({
            title: `自定义「${PULSE_KIND_LABELS[kind]}」闪亮颜色`,
            getHex: () => getPulseColors()[kind],
            onPick: (hex) => {
              state.settings.pulseColors = { ...getPulseColors(), [kind]: hex.toLowerCase() };
              applyAllPulseColors();
            },
            onDone: () => {
              saveAll();
              showHudToast({ icon: '✨', title: `已更新「${PULSE_KIND_LABELS[kind]}」闪亮颜色`, duration: 1800, force: true, pulseKind: kind });
            }
          });
        });
      });
    }
    if (btnResetPulseColors) {
      btnResetPulseColors.addEventListener('click', () => {
        state.settings.pulseColors = { ...DEFAULT_PULSE_COLORS };
        applyAllPulseColors();
        saveAll();
        showHudToast({ icon: '✨', title: '已恢复 5 项默认通知呼吸闪色', duration: 1800, force: true, pulseKind: 'success' });
      });
    }

    // #1 One-Click Pulse Color Showcase ("▶ 试闪")
    const btnTestPulseColors = document.getElementById('btnTestPulseColors');
    let testPulseIdx = 0;
    if (btnTestPulseColors) {
      const kinds = ['message', 'remind', 'gold', 'success', 'alert'];
      btnTestPulseColors.addEventListener('click', () => {
        const k = kinds[testPulseIdx % kinds.length];
        testPulseIdx += 1;
        showHudToast({
          icon: '✨',
          title: `试闪预览：${PULSE_KIND_LABELS[k]}（再点切下一色）`,
          duration: 2000,
          force: true,
          pulseKind: k
        });
      });
    }

    // #4 Right-Click Collapsed Pill Quick Boss Key (privacy / hide / lock)
    const pillRightClickSeg = document.getElementById('pillRightClickSeg');
    function applyPillRightClickSetting(mode) {
      const valid = ['privacy', 'hide', 'desktop', 'lock'].includes(mode) ? mode : 'privacy';
      state.settings.pillRightClick = valid;
      if (pillRightClickSeg) {
        pillRightClickSeg.querySelectorAll('.seg-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.rc === valid);
        });
      }
    }
    applyPillRightClickSetting(state.settings.pillRightClick || 'privacy');
    if (pillRightClickSeg) {
      pillRightClickSeg.querySelectorAll('.seg-btn').forEach((b) => {
        b.addEventListener('click', () => {
          applyPillRightClickSetting(b.dataset.rc);
          saveAll();
        });
      });
    }
    island.addEventListener('contextmenu', async (e) => {
      // Allow native right-click menu inside text inputs/textareas, volume pill, media header btn, shelf items, file search rows, and custom right-click buttons
      if (e.target.closest('input, textarea, #volPillWrap, #headerMediaBtn, .shelf-item, .tool-hit-row, #btnToolAwake, #btnOffWorkCloseApps')) return;
      e.preventDefault();
      e.stopPropagation();
      if (ctx.pauseHoverOpen) ctx.pauseHoverOpen(1500);
      const mode = state.settings.pillRightClick || 'privacy';
      if (mode === 'hide' && window.islandAPI.hideWindow) {
        if (state.expanded && ctx.collapseIsland) ctx.collapseIsland();
        window.islandAPI.hideWindow();
      } else if (mode === 'desktop' && window.islandAPI.systemAction) {
        if (state.expanded && ctx.collapseIsland) ctx.collapseIsland();
        await window.islandAPI.systemAction('show-desktop');
        showHudToast({ icon: '🖥️', title: '已切换返回桌面', duration: 1500, force: true });
      } else if (mode === 'lock' && window.islandAPI.setLocked) {
        if (state.expanded && ctx.collapseIsland) ctx.collapseIsland();
        // 必须回写 main 返回的实际状态：main 侧 applyLockState(locked, false) 不会
        // 通知渲染端，若此处丢弃返回值，state.settings.locked 会一直停留在旧值 ——
        // 导致设置页开关显示错误、悬停展开判断失效，且再次右键时传入相同值而无法解锁。
        const want = !state.settings.locked;
        const applied = await window.islandAPI.setLocked(want);
        state.settings.locked = typeof applied === 'boolean' ? applied : want;
        if (state.settings.locked) {
          state.settings.pinned = false;
          state.isPointerInside = false;
        }
        saveAll();
        if (ctx.renderSettings) ctx.renderSettings();
        showHudToast({
          icon: state.settings.locked ? '🔒' : '🔓',
          title: state.settings.locked ? '胶囊已锁定 · 右键托盘图标可解锁' : '胶囊已解锁',
          duration: 2200,
          force: true
        });
      } else {
        state.settings.privacyBlur = !state.settings.privacyBlur;
        if (chkPrivacyBlur) chkPrivacyBlur.checked = state.settings.privacyBlur;
        saveAll();
        if (state.settings.privacyBlur && state.expanded && ctx.collapseIsland) {
          ctx.collapseIsland();
        }
        renderPill();
        showHudToast({
          icon: '🕶️',
          title: state.settings.privacyBlur ? '已开启隐私防窥模式' : '已关闭隐私防窥模式',
          duration: 1800,
          force: true
        });
      }
    });

    // Sync habit rings when unified health reminder triggers "喝水 +1"
    window.addEventListener('island:habits-updated', () => {
      if (typeof renderHabits === 'function') renderHabits();
    });

    // Real-Time Shenzhen-Ready Weather Alert Engine (Rain / Heatwave / Strong Wind) + In-Card 3h Forecast Popover
    const chkWeatherAlerts = document.getElementById('chkWeatherAlerts');
    const heatThresholdSeg = document.getElementById('heatThresholdSeg');
    const chkWeatherVoiceAlert = document.getElementById('chkWeatherVoiceAlert');
    const btnTestWeatherVoice = document.getElementById('btnTestWeatherVoice');
    const chkQuietHours = document.getElementById('chkQuietHours');
    const btnQuietStart = document.getElementById('btnQuietStart');
    const btnQuietEnd = document.getElementById('btnQuietEnd');
    const quietStartText = document.getElementById('quietStartText');
    const quietEndText = document.getElementById('quietEndText');
    if (typeof state.settings.weatherAlerts !== 'boolean') state.settings.weatherAlerts = true;
    if (typeof state.settings.weatherVoiceAlert !== 'boolean') state.settings.weatherVoiceAlert = true;
    if (typeof state.settings.quietHoursEnabled !== 'boolean') state.settings.quietHoursEnabled = true;
    if (!state.settings.quietStart) state.settings.quietStart = '23:00';
    if (!state.settings.quietEnd) state.settings.quietEnd = '07:00';
    if (![32, 34, 36].includes(Number(state.settings.heatAlertTemp))) state.settings.heatAlertTemp = 34;

    function isInQuietHoursNow() {
      if (!state.settings.quietHoursEnabled) return false;
      const parseHm = (s, def) => {
        const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/);
        if (!m) return def;
        return Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2]));
      };
      const startM = parseHm(state.settings.quietStart, 23 * 60);
      const endM = parseHm(state.settings.quietEnd, 7 * 60);
      const now = new Date();
      const curM = now.getHours() * 60 + now.getMinutes();
      if (startM === endM) return false;
      if (startM > endM) return curM >= startM || curM < endM; // overnight (e.g. 23:00 ~ 07:00)
      return curM >= startM && curM < endM; // same-day (e.g. 12:30 ~ 14:00)
    }

    let activeWeatherAudio = null;
    async function speakWeatherWarning(text, isTest = false) {
      if (!text) return;
      if (!isTest && isInQuietHoursNow()) return;
      // Always play weather alert chime BEFORE speaking weather details
      await playChime('weather');
      if (!isTest && !state.settings.weatherVoiceAlert) return;
      if (activeWeatherAudio) {
        try { activeWeatherAudio.pause(); } catch {}
        activeWeatherAudio = null;
      }
      try {
        let res = null;
        if (typeof window.__capsuleBroadcast === 'function') {
          // 胶囊天气语音播报统一绑定「设置 → 提醒 → 胶囊声音播报」的中文播报音色
          res = await window.__capsuleBroadcast(text, 'zh');
        } else if (window.islandAPI.studyTtsSpeak) {
          res = await window.islandAPI.studyTtsSpeak({ text, lang: 'zh' });
        }
        if (res && res.ok && res.audioDataUrl) {
          activeWeatherAudio = new Audio(res.audioDataUrl);
          await activeWeatherAudio.play();
          return;
        }
      } catch {}
      if (window.islandAPI.speakText) window.islandAPI.speakText(text);
    }

    if (chkWeatherVoiceAlert) {
      chkWeatherVoiceAlert.checked = Boolean(state.settings.weatherVoiceAlert);
      chkWeatherVoiceAlert.addEventListener('change', () => {
        state.settings.weatherVoiceAlert = chkWeatherVoiceAlert.checked;
        saveAll();
      });
    }
    if (chkQuietHours) {
      chkQuietHours.checked = Boolean(state.settings.quietHoursEnabled);
      chkQuietHours.addEventListener('change', () => {
        state.settings.quietHoursEnabled = chkQuietHours.checked;
        saveAll();
      });
    }
    if (quietStartText) quietStartText.textContent = state.settings.quietStart;
    if (quietEndText) quietEndText.textContent = state.settings.quietEnd;
    if (btnQuietStart && ctx.openCustomTimePicker) {
      btnQuietStart.addEventListener('click', () => {
        ctx.openCustomTimePicker({
          title: '设定静默开始时间',
          value: state.settings.quietStart || '23:00',
          allowClear: false,
          onConfirm: (val) => {
            if (!val) return;
            state.settings.quietStart = val;
            if (quietStartText) quietStartText.textContent = val;
            saveAll();
            showHudToast({ icon: '🌙', title: `静默时段：${state.settings.quietStart} ～ ${state.settings.quietEnd}`, duration: 1800, force: true, pulseKind: 'success' });
          }
        });
      });
    }
    if (btnQuietEnd && ctx.openCustomTimePicker) {
      btnQuietEnd.addEventListener('click', () => {
        ctx.openCustomTimePicker({
          title: '设定静默结束时间',
          value: state.settings.quietEnd || '07:00',
          allowClear: false,
          onConfirm: (val) => {
            if (!val) return;
            state.settings.quietEnd = val;
            if (quietEndText) quietEndText.textContent = val;
            saveAll();
            showHudToast({ icon: '🌙', title: `静默时段：${state.settings.quietStart} ～ ${state.settings.quietEnd}`, duration: 1800, force: true, pulseKind: 'success' });
          }
        });
      });
    }
    if (btnTestWeatherVoice) {
      btnTestWeatherVoice.addEventListener('click', () => {
        const city = (state.weather && state.weather.city) || '深圳';
        speakWeatherWarning(`天气提醒，${city}未来 1 小时降雨概率达到 75%，请提前收好室外衣物，出门记得携带雨具，路面湿滑请注意出行安全。`, true);
      });
    }

    if (chkWeatherAlerts) {
      chkWeatherAlerts.checked = Boolean(state.settings.weatherAlerts);
      chkWeatherAlerts.addEventListener('change', () => {
        state.settings.weatherAlerts = chkWeatherAlerts.checked;
        saveAll();
      });
    }
    if (heatThresholdSeg) {
      const syncHeatSeg = () => {
        const cur = Number(state.settings.heatAlertTemp) || 34;
        heatThresholdSeg.querySelectorAll('.seg-btn').forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.heat) === cur);
        });
      };
      syncHeatSeg();
      heatThresholdSeg.querySelectorAll('.seg-btn').forEach((b) => {
        b.addEventListener('click', () => {
          state.settings.heatAlertTemp = Number(b.dataset.heat) || 34;
          syncHeatSeg();
          saveAll();
          showHudToast({ icon: '🌡️', title: `高温预警阈值已设为 ${state.settings.heatAlertTemp}°C`, duration: 1800, force: true });
        });
      });
    }

    const lastWeatherAlertAt = { rain: 0, heat: 0, wind: 0 };
    const WEATHER_ALERT_COOLDOWN = 2 * 60 * 60 * 1000; // 2 hours per alert category
    function evaluateRealTimeWeatherAlerts(w) {
      if (!w || !state.settings.weatherAlerts) return;
      const now = Date.now();
      const city = w.city || '本地';
      const heatTh = Number(state.settings.heatAlertTemp) || 34;
      const feels = typeof w.feelsLike === 'number' ? w.feelsLike : w.temp;

      if (w.officialAlarm && now - lastWeatherAlertAt.rain > WEATHER_ALERT_COOLDOWN) {
        lastWeatherAlertAt.rain = now;
        showHudToast({
          icon: '⚠️',
          title: `${city}发布气象台${w.officialAlarm}，请注意防护`,
          duration: 6000,
          force: true,
          pulseKind: 'alert'
        });
        const alarmTxt = String(w.officialAlarm);
        let tip = '请提前做好安全防护，合理安排出行。';
        if (/台风/.test(alarmTxt)) tip = '请尽量留在室内，关紧门窗，远离低洼积水与广告牌，切勿贸然外出。';
        else if (/暴雨|雷电|雷雨/.test(alarmTxt)) tip = '请避开积水路段，注意防雷避雨，外出切记带伞并减速慢行。';
        else if (/高温/.test(alarmTxt)) tip = '请尽量避免烈日暴晒，做好防暑降温并及时补充水分。';
        else if (/大风|阵风/.test(alarmTxt)) tip = '请关好门窗，外出注意远离高空坠物与广告牌。';
        else if (/寒冷|寒潮|大雾/.test(alarmTxt)) tip = '请注意添衣保暖，驾车出行注意能见度与行车安全。';
        speakWeatherWarning(`气象预警提醒，${city}已发布${alarmTxt}，${tip}`);
        return;
      }
      if (w.isRainingNow && now - lastWeatherAlertAt.rain > WEATHER_ALERT_COOLDOWN) {
        lastWeatherAlertAt.rain = now;
        showHudToast({
          icon: '🌧️',
          title: `${city}当前正在${w.text || '下雨'}，出门记得带伞`,
          duration: 5500,
          force: true,
          pulseKind: 'remind'
        });
        speakWeatherWarning(`天气提醒，${city}当前正在${w.text || '下雨'}，出门请记得携带雨具，路面湿滑请注意出行安全。`);
        return;
      }
      if ((Number(w.next2hRainProb) || 0) >= 55 && now - lastWeatherAlertAt.rain > WEATHER_ALERT_COOLDOWN) {
        lastWeatherAlertAt.rain = now;
        showHudToast({
          icon: '☔',
          title: `${city}未来 ${w.next2hRainInHours || 1} 小时降雨概率 ${w.next2hRainProb}%，记得带伞/收衣`,
          duration: 5500,
          force: true,
          pulseKind: 'remind'
        });
        speakWeatherWarning(`降雨提醒，${city}未来 ${w.next2hRainInHours || 1} 小时降雨概率达到 ${w.next2hRainProb}%，请提前收好室外衣物，出门记得带伞。`);
        return;
      }
      if (Math.max(Number(w.temp) || 0, Number(feels) || 0) >= heatTh && now - lastWeatherAlertAt.heat > WEATHER_ALERT_COOLDOWN) {
        lastWeatherAlertAt.heat = now;
        showHudToast({
          icon: '🥵',
          title: `${city}高温 ${w.temp}°C（体感 ${feels}°C），注意防晒补水`,
          duration: 5500,
          force: true,
          pulseKind: 'alert'
        });
        speakWeatherWarning(`高温提醒，${city}当前气温 ${w.temp} 度，体感 ${feels} 度，户外炎热请尽量减少暴晒，注意防暑降温并多补充水分。`);
        return;
      }
      if ((Number(w.windKmh) || 0) >= 38 && now - lastWeatherAlertAt.wind > WEATHER_ALERT_COOLDOWN) {
        lastWeatherAlertAt.wind = now;
        showHudToast({
          icon: '🌬️',
          title: `${city}风力较大（${w.windKmh}km/h），注意关窗防风`,
          duration: 4800,
          force: true,
          pulseKind: 'alert'
        });
        speakWeatherWarning(`大风提醒，${city}当前风力较大，请关好家中门窗，外出注意远离高空坠物与广告牌。`);
      }
    }

    if (window.islandAPI.onWeatherUpdate) {
      window.islandAPI.onWeatherUpdate((w) => {
        if (w) {
          state.weather = w;
          evaluateRealTimeWeatherAlerts(w);
          if (weatherModal && !weatherModal.classList.contains('hidden') && weatherModal._render) {
            weatherModal._render(w);
          }
        }
      });
    }
    setTimeout(() => { if (state.weather) evaluateRealTimeWeatherAlerts(state.weather); }, 2600);

    // Click top-left weather pill to view 3-hour rain & heat forecast card
    let weatherModal = null;
    const weatherPillEl = document.getElementById('weatherPill');
    function openWeatherDetailModal() {
      const host = document.querySelector('.expanded-view') || island;
      if (!weatherModal) {
        weatherModal = document.createElement('div');
        weatherModal.id = 'weatherDetailModal';
        weatherModal.className = 'custom-color-modal hidden';
        weatherModal.innerHTML = `
          <div class="custom-color-card weather-detail-card">
            <div class="cp-head">
              <span id="wdCityTitle" class="cp-title">实时天气速览</span>
              <div style="display:flex;gap:6px;">
                <button type="button" id="wdRefreshBtn" class="chip-subtle-btn">↻ 刷新</button>
                <button type="button" id="wdCloseBtn" class="chip-subtle-btn">关闭</button>
              </div>
            </div>
            <div id="wdMainSummary" class="wd-main-row"></div>
            <div id="wdHoursGrid" class="wd-hours-grid"></div>
          </div>
        `;
        host.appendChild(weatherModal);
        weatherModal.querySelector('#wdCloseBtn').addEventListener('click', () => weatherModal.classList.add('hidden'));
        weatherModal.addEventListener('click', (ev) => {
          if (ev.target === weatherModal) weatherModal.classList.add('hidden');
        });
        weatherModal.querySelector('#wdRefreshBtn').addEventListener('click', async () => {
          const btn = weatherModal.querySelector('#wdRefreshBtn');
          btn.textContent = '刷新中...';
          const fresh = await window.islandAPI.refreshWeather(state.settings.weatherCity || '');
          btn.textContent = '↻ 刷新';
          if (fresh) {
            state.weather = fresh;
            weatherModal._render(fresh);
            evaluateRealTimeWeatherAlerts(fresh);
          }
        });
        weatherModal._render = (w) => {
          if (!w) return;
          const titleEl = weatherModal.querySelector('#wdCityTitle');
          const sumEl = weatherModal.querySelector('#wdMainSummary');
          const hrsEl = weatherModal.querySelector('#wdHoursGrid');
          titleEl.textContent = `${w.icon || '☀️'} ${w.city || '本地'} · ${w.text || ''}`;
          const feels = typeof w.feelsLike === 'number' ? w.feelsLike : w.temp;
          const windTxt = w.windText
            ? ` · ${w.windText}`
            : (typeof w.windKmh === 'number' && w.windKmh > 0 ? ` · 风速 ${w.windKmh}km/h` : '');
          const humTxt = typeof w.humidity === 'number' ? ` · 湿度 ${w.humidity}%` : '';
          sumEl.innerHTML = `
            <div class="wd-temp-big">${w.temp ?? '--'}°</div>
            <div class="wd-meta-col">
              <div>体感 <b>${feels ?? '--'}°C</b> · 今日 ${w.minT ?? '--'}° ~ ${w.maxT ?? '--'}°</div>
              <div>空气 <b>${w.aqiText || '良'}</b>${humTxt}${windTxt}</div>
            </div>
          `;
          const hours = Array.isArray(w.nextHours) ? w.nextHours : [];
          if (hours.length === 0) {
            hrsEl.innerHTML = '<div class="shelf-empty" style="grid-column:1/-1;text-align:center;">点击右上角「刷新」加载未来 3 小时逐小时预报</div>';
          } else {
            hrsEl.innerHTML = hours.map((h) => `
              <div class="wd-hour-cell">
                <span class="wd-h-time">${h.time}</span>
                <span class="wd-h-ico">${h.icon}</span>
                <span class="wd-h-temp">${h.temp}°</span>
                <span class="wd-h-rain${h.rainProb >= 50 ? ' high' : ''}">${h.text || (`💧${h.rainProb}%`)}</span>
              </div>
            `).join('');
          }
        };
      }
      if (state.weather) weatherModal._render(state.weather);
      weatherModal.classList.remove('hidden');
    }
    if (weatherPillEl) {
      weatherPillEl.addEventListener('click', (e) => {
        e.stopImmediatePropagation();
        openWeatherDetailModal();
      }, true);
    }

    // #6 One-Click Reset Appearance Defaults (Preserves All User Tasks/Checkins/Notes/Markets)
    const btnResetAppearance = document.getElementById('btnResetAppearance');
    if (btnResetAppearance) {
      btnResetAppearance.addEventListener('click', () => {
        state.settings.theme = 'dark';
        state.settings.accentColor = 'blue';
        state.settings.uiScale = 1;
        state.settings.pillGlow = 'aurora';
        state.settings.pillGlowColor = '#60a5fa';
        state.settings.pillGlowWidth = 1.5;
        state.settings.pillWidth = 220;
        state.settings.pulseColors = { ...DEFAULT_PULSE_COLORS };
        if (ctx.applyTheme) ctx.applyTheme('dark');
        if (ctx.applyPillWidth) ctx.applyPillWidth(280);
        applyAccent('blue');
        applyUiScale(1);
        applyPillGlow('aurora');
        applyPillGlowColor('#60a5fa');
        applyPillGlowWidth(1.5);
        applyAllPulseColors();
        saveAll();
        renderPill();
        showHudToast({ icon: '✨', title: '已恢复默认外观布局（所有数据已保留）', duration: 2200, force: true, pulseKind: 'success' });
      });
    }
    window.addEventListener('island:settings-reset', () => {
      const s = state.settings;
      const ac = s.accentColor || 'blue';
      const sc = Number(s.uiScale) || 1.3;
      const pw = Number(s.pillWidth) || 451;
      const gl = s.pillGlow || 'aurora';
      const gc = s.pillGlowColor || '#60a5fa';
      const gw = Number(s.pillGlowWidth) || 2;
      if (ctx.applyTheme) ctx.applyTheme(s.theme || 'dark');
      if (ctx.applyPillWidth) ctx.applyPillWidth(pw);
      applyAccent(ac);
      applyUiScale(sc);
      applyPillGlow(gl);
      applyPillGlowColor(gc);
      applyPillGlowWidth(gw);
      applyAllPulseColors();
      const sVol = document.getElementById('alertSoundVolSlider');
      const sVolVal = document.getElementById('alertSoundVolVal');
      const av = typeof s.alertSoundVolume === 'number' ? s.alertSoundVolume : 100;
      if (sVol) sVol.value = String(av);
      if (sVolVal) sVolVal.textContent = String(av);
      const uVol = document.getElementById('uiSfxVolSlider');
      const uVolVal = document.getElementById('uiSfxVolVal');
      const uv = typeof s.uiSfxVolume === 'number' ? s.uiSfxVolume : 70;
      if (uVol) uVol.value = String(uv);
      if (uVolVal) uVolVal.textContent = String(uv);
      const chkUi = document.getElementById('chkUiSfx');
      if (chkUi) chkUi.checked = s.uiSfxEnabled !== false;
      if (typeof window.__syncCowFromSettings === 'function') window.__syncCowFromSettings();
      const chkPriv = document.getElementById('chkPrivacyBlur');
      if (chkPriv) chkPriv.checked = false;
      const chkHg = document.getElementById('chkHourlyGlow');
      if (chkHg) chkHg.checked = true;
      const chkSa = document.getElementById('chkSceneAuto');
      if (chkSa) chkSa.checked = false;
      const chkAt = document.getElementById('chkAttendRemind');
      if (chkAt) chkAt.checked = false;
      const chkWv = document.getElementById('chkWeatherVoiceAlert');
      if (chkWv) chkWv.checked = true;
      const chkQh = document.getElementById('chkQuietHours');
      if (chkQh) chkQh.checked = true;
      const inpMotto = document.getElementById('inputIdleMotto');
      if (inpMotto) inpMotto.value = '';
      const qStart = document.getElementById('quietStartText');
      if (qStart) qStart.textContent = '23:00';
      const qEnd = document.getElementById('quietEndText');
      if (qEnd) qEnd.textContent = '07:00';
      const aIn = document.getElementById('attendInText');
      if (aIn) aIn.textContent = '08:55';
      const aOut = document.getElementById('attendOutText');
      if (aOut) aOut.textContent = '18:00';
      document.querySelectorAll('#pillRightClickSeg .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.rc === 'privacy'));
      document.querySelectorAll('#pillRightModeSeg .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.rmode === 'fixed'));
      const rfRow = document.getElementById('pillRightFixedRow');
      if (rfRow) {
        rfRow.classList.remove('hidden');
        rfRow.querySelectorAll('.v3-tab-pill').forEach((b) => b.classList.toggle('active', b.dataset.rfixed === 'time-weather'));
      }
      document.querySelectorAll('#heatThresholdSeg .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.heat === '34'));
      document.querySelectorAll('#shelfCleanSeg .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.days === '30'));
      saveAll();
      renderPill();
    });
    if (pillGlowWidthSeg) {
      pillGlowWidthSeg.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          applyPillGlowWidth(Number(btn.dataset.gwidth));
          saveAll();
        });
      });
    }

    if (accentRow) {
      accentRow.querySelectorAll('.accent-dot').forEach((btn) => {
        btn.addEventListener('click', () => {
          applyAccent(btn.dataset.accent);
          saveAll();
        });
      });
    }
    if (uiScaleSeg) {
      uiScaleSeg.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          applyUiScale(Number(btn.dataset.scale));
          saveAll();
        });
      });
    }
    if (chkPrivacyBlur) {
      chkPrivacyBlur.checked = Boolean(state.settings.privacyBlur);
      chkPrivacyBlur.addEventListener('change', () => {
        state.settings.privacyBlur = chkPrivacyBlur.checked;
        saveAll();
        renderPill();
      });
    }
    if (chkHourlyGlow) {
      chkHourlyGlow.checked = Boolean(state.settings.hourlyGlow);
      chkHourlyGlow.addEventListener('change', () => {
        state.settings.hourlyGlow = chkHourlyGlow.checked;
        saveAll();
      });
    }
    if (inputIdleMotto) {
      inputIdleMotto.value = state.settings.idleMotto || '';
      const commitMotto = () => {
        state.settings.idleMotto = inputIdleMotto.value.trim();
        saveAll();
        renderPill();
        showHudToast({ icon: '💬', title: '空闲座右铭已更新', duration: 1800 });
      };
      if (btnSaveMotto) btnSaveMotto.addEventListener('click', commitMotto);
    }

    // Multi-display selector
    if (window.islandAPI.getDisplays && multiDisplayRow && displayBtnsWrap) {
      window.islandAPI.getDisplays().then((displays) => {
        if (!Array.isArray(displays) || displays.length <= 1) return;
        multiDisplayRow.classList.remove('hidden');
        displayBtnsWrap.innerHTML = '';
        displays.forEach((d) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'chip-subtle-btn';
          b.textContent = d.label;
          b.addEventListener('click', async () => {
            await window.islandAPI.moveToDisplay(d.id);
            showHudToast({ icon: '🖥️', title: `已移至 ${d.label}`, duration: 2000 });
          });
          displayBtnsWrap.appendChild(b);
        });
      }).catch(() => {});
    }

    // Daily Snapshot info (7-Day Time Machine click handled in v3-features.js)
    if (btnRestoreSnapshot && window.islandAPI.listSnapshots) {
      window.islandAPI.listSnapshots().then((snaps) => {
        if (snaps && snaps.length > 0 && snapshotInfoText) {
          const first = snaps[0];
          const dt = typeof first === 'string' ? first.replace('snapshot_', '').replace('.json', '') : (first.date || '');
          snapshotInfoText.textContent = `已有 ${snaps.length} 天快照（最新：${dt}）`;
        }
      }).catch(() => {});
    }

    // =========================================================
    // 2. PAGE 5 (5B): LIVE MARKETS BENTO (GOLD / FUNDS / STOCKS)
    // =========================================================
    const defaultMarkets = {
      privacy: false,
      goldAlert: 0,
      funds: [{ code: '161725', amount: 10000 }],
      stocks: [{ code: 'sh000001' }]
    };
    if (!state.markets || typeof state.markets !== 'object') {
      state.markets = JSON.parse(JSON.stringify(defaultMarkets));
    }
    if (!Array.isArray(state.markets.funds)) state.markets.funds = defaultMarkets.funds;
    if (!Array.isArray(state.markets.stocks)) state.markets.stocks = defaultMarkets.stocks;

    let activeMarketTab = 'all';
    let activeAddType = 'fund';
    let marketCache = { gold: { au9999: null, xau: null }, funds: {}, stocks: {}, updatedAt: 0 };
    let goldAlertTriggeredKey = '';
    let selectedMarketItem = null; // Click any right-side row to inspect its real intraday minute chart on left card
    const minuteChartCache = new Map();

    const pageMarketEl = document.getElementById('pageMarket');
    const marketSummaryLabel = document.getElementById('marketSummaryLabel');
    const marketTabBtns = Array.from(document.querySelectorAll('#pageMarket .mini-tab[data-mkt]'));
    const btnMarketPrivacy = document.getElementById('btnMarketPrivacy');
    const btnMarketAddToggle = document.getElementById('btnMarketAddToggle');
    const marketAddForm = document.getElementById('marketAddForm');
    const inputMarketCode = document.getElementById('inputMarketCode');
    const inputMarketExtra = document.getElementById('inputMarketExtra');
    const btnMarketRefresh = document.getElementById('btnMarketRefresh');
    const marketTotalPnl = document.getElementById('marketTotalPnl');
    const marketGoldPill = document.getElementById('marketGoldPill');
    const marketSparkRef = document.getElementById('marketSparkRef');
    const marketSparkLine = document.getElementById('marketSparkLine');
    const marketSparkArea = document.getElementById('marketSparkArea');
    const marketWatchList = document.getElementById('marketWatchList');
    const mktPresetRow = document.getElementById('mktPresetRow');

    function formatPct(pct) {
      const n = Number(pct) || 0;
      return `${n > 0 ? '+' : ''}${n.toFixed(2)}%`;
    }
    function pctCls(pct) {
      const n = Number(pct) || 0;
      if (n > 0) return 'up';
      if (n < 0) return 'down';
      return 'flat';
    }

    // ---- 胶囊行情卡片：每次轮播在「黄金 / 基金 / 股票」三类中随机切换 ----
    let marketPillPick = { kind: '', id: '' };

    function buildMarketPillCandidates() {
      const groups = { gold: [], fund: [], stock: [] };
      const dirTxt = (pct) => {
        const n = Number(pct) || 0;
        return `${n >= 0 ? '涨' : '跌'} ${Math.abs(n).toFixed(2)}%`;
      };
      const dotOf = (pct) => ((Number(pct) || 0) >= 0 ? 'cat-dot cat-urgent' : 'cat-dot cat-personal');

      // 黄金
      const au = marketCache.gold && marketCache.gold.au9999;
      const xau = marketCache.gold && marketCache.gold.xau;
      if (au && au.price) {
        groups.gold.push({
          id: 'gold:au', kind: 'gold',
          title: `📈 沪金主力 ${Number(au.price).toFixed(2)} 元/克 (${formatPct(au.pct)})`,
          sub: `黄金实时行情 · ${dirTxt(au.pct)}`,
          dotClass: dotOf(au.pct)
        });
      }
      if (xau && xau.price) {
        groups.gold.push({
          id: 'gold:xau', kind: 'gold',
          title: `📈 国际现货金 $${Number(xau.price).toFixed(1)} (${formatPct(xau.pct)})`,
          sub: `黄金实时行情 · ${dirTxt(xau.pct)}`,
          dotClass: dotOf(xau.pct)
        });
      }

      // 基金（有持仓时额外给出今日预估盈亏卡片，再列出各只基金行情）
      let totalPnl = 0;
      let hasHoldings = false;
      (state.markets.funds || []).forEach((f) => {
        const q = marketCache.funds[f.code];
        const amt = Number(f.amount) || 0;
        if (q && amt > 0) {
          hasHoldings = true;
          totalPnl += amt * (Number(q.pct) || 0) / 100;
        }
      });
      if (hasHoldings) {
        groups.fund.push({
          id: 'fund:pnl', kind: 'fund',
          title: `📊 今日预估 ${totalPnl >= 0 ? '+' : '-'}¥${Math.abs(totalPnl).toFixed(1)}`,
          sub: '基金持仓 · 实时估算',
          dotClass: dotOf(totalPnl)
        });
      }
      (state.markets.funds || []).forEach((f) => {
        const q = marketCache.funds[f.code];
        if (!q) return;
        const pct = Number(q.pct) || 0;
        const priceTxt = Number(q.price) ? ` ${Number(q.price).toFixed(4)}` : '';
        groups.fund.push({
          id: `fund:${f.code}`, kind: 'fund',
          title: `📊 ${q.name || f.code}${priceTxt} (${formatPct(pct)})`,
          sub: `基金实时行情 · ${dirTxt(pct)}`,
          dotClass: dotOf(pct)
        });
      });

      // 股票 / 指数
      (state.markets.stocks || []).forEach((s) => {
        const raw = String(s.code || '');
        const key = Object.keys(marketCache.stocks).find((k) => k.toLowerCase().endsWith(raw.toLowerCase())) || raw;
        const q = marketCache.stocks[key] || marketCache.stocks[raw];
        if (!q || !Number(q.price)) return;
        const pct = Number(q.pct) || 0;
        groups.stock.push({
          id: `stock:${raw}`, kind: 'stock',
          title: `📈 ${q.name || raw} ${Number(q.price).toFixed(2)} (${formatPct(pct)})`,
          sub: `股票实时行情 · ${dirTxt(pct)}`,
          dotClass: dotOf(pct)
        });
      });

      return groups;
    }

    function refreshMarketPillSlide(rotate) {
      const hideAmt = Boolean(state.markets && state.markets.privacy);
      if (hideAmt) {
        window.__marketPillSlide = null;
        return null;
      }
      const groups = buildMarketPillCandidates();
      const kinds = Object.keys(groups).filter((k) => groups[k].length > 0);
      if (kinds.length === 0) {
        window.__marketPillSlide = null;
        marketPillPick = { kind: '', id: '' };
        return null;
      }
      let pick = null;
      // 非轮换刷新（行情数据更新）：沿用当前选中的类别与标的，只更新数值
      if (!rotate && marketPillPick.id) {
        for (const k of kinds) {
          const hit = groups[k].find((c) => c.id === marketPillPick.id);
          if (hit) { pick = hit; break; }
        }
      }
      if (!pick) {
        // 随机选类，尽量不与上一次同类；再在类内随机挑一只
        let pool = kinds;
        if (kinds.length > 1 && marketPillPick.kind) {
          const others = kinds.filter((k) => k !== marketPillPick.kind);
          if (others.length) pool = others;
        }
        const kind = pool[Math.floor(Math.random() * pool.length)];
        const arr = groups[kind];
        pick = arr[Math.floor(Math.random() * arr.length)];
      }
      marketPillPick = { kind: pick.kind, id: pick.id };
      window.__marketPillSlide = pick;
      return pick;
    }
    // 每次胶囊轮播切换时调用：随机换到黄金 / 基金 / 股票中的另一类
    window.__rotateMarketPillSlide = () => refreshMarketPillSlide(true);

    function drawRealMinuteSparkline(minuteData, isDown) {
      if (!marketSparkLine || !marketSparkArea) return;
      const strokeCol = isDown ? '#34d399' : '#f87171';
      marketSparkLine.setAttribute('stroke', strokeCol);
      marketSparkArea.setAttribute('fill', isDown ? 'url(#mktGradDown)' : 'url(#mktGradUp)');
      if (!minuteData || !Array.isArray(minuteData.prices) || minuteData.prices.length < 2) {
        if (marketSparkRef) { marketSparkRef.setAttribute('y1', '14'); marketSparkRef.setAttribute('y2', '14'); }
        marketSparkLine.setAttribute('d', isDown ? 'M0 7 Q 45 10, 85 17 T 140 24' : 'M0 24 Q 45 21, 85 14 T 140 6');
        marketSparkArea.setAttribute('d', isDown ? 'M0 7 Q 45 10, 85 17 T 140 24 L 140 28 L 0 28 Z' : 'M0 24 Q 45 21, 85 14 T 140 6 L 140 28 L 0 28 Z');
        return;
      }
      const prices = minuteData.prices;
      const prev = Number(minuteData.prevClose) || prices[0];
      let minP = prev, maxP = prev;
      for (let i = 0; i < prices.length; i++) {
        if (prices[i] < minP) minP = prices[i];
        if (prices[i] > maxP) maxP = prices[i];
      }
      const span = Math.max(maxP - minP, prev * 0.002, 0.01);
      const padTop = 3, padBot = 25, h = padBot - padTop;
      const mapY = (v) => +(padBot - ((v - minP) / span) * h).toFixed(1);
      const refY = mapY(prev);
      if (marketSparkRef) {
        marketSparkRef.setAttribute('y1', String(refY));
        marketSparkRef.setAttribute('y2', String(refY));
      }
      const step = prices.length > 70 ? Math.ceil(prices.length / 70) : 1;
      const pts = [];
      for (let i = 0; i < prices.length; i += step) {
        const x = +((i / (prices.length - 1)) * 140).toFixed(1);
        pts.push(`${x} ${mapY(prices[i])}`);
      }
      if ((prices.length - 1) % step !== 0) {
        pts.push(`140 ${mapY(prices[prices.length - 1])}`);
      }
      const lineD = `M ${pts[0]} ` + pts.slice(1).map((p) => `L ${p}`).join(' ');
      marketSparkLine.setAttribute('d', lineD);
      marketSparkArea.setAttribute('d', `${lineD} L 140 28 L 0 28 Z`);
    }

    async function loadAndDrawMinuteFor(code, isDown) {
      if (!window.islandAPI.fetchMarketMinute) return;
      const key = code || 'AU0';
      const cached = minuteChartCache.get(key);
      if (cached && Date.now() - cached.ts < 60000) {
        drawRealMinuteSparkline(cached.data, isDown);
        return;
      }
      const data = await window.islandAPI.fetchMarketMinute(key).catch(() => null);
      if (data) {
        minuteChartCache.set(key, { ts: Date.now(), data });
        drawRealMinuteSparkline(data, isDown);
      }
    }

    const DEFAULT_MKT_PRESETS = [
      { code: 'sz399001', name: '深证成指' },
      { code: 'sz399006', name: '创业板指' },
      { code: 'sh518880', name: '黄金ETF' },
      { code: 'hkHSTECH', name: '恒生科技' },
      { code: 'usIXIC', name: '纳斯达克' }
    ];
    const btnCustomizeMktPresets = document.getElementById('btnCustomizeMktPresets');
    const btnCloseMarketAdd = document.getElementById('btnCloseMarketAdd');
    if (btnCloseMarketAdd && marketAddForm) {
      btnCloseMarketAdd.addEventListener('click', () => marketAddForm.classList.add('hidden'));
    }
    function getMarketPresets() {
      if (!Array.isArray(state.markets.presets) || state.markets.presets.length === 0) {
        state.markets.presets = DEFAULT_MKT_PRESETS.map((p) => ({ ...p }));
      }
      return state.markets.presets;
    }

    function renderMarketPresets() {
      if (!mktPresetRow) return;
      const list = getMarketPresets();
      mktPresetRow.innerHTML = '';
      list.forEach((p) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mkt-preset-chip';
        btn.textContent = `+${p.name}`;
        btn.title = `一键添加 ${p.name} (${p.code})`;
        btn.addEventListener('click', () => {
          const isFund = /^\d{6}$/.test(p.code) && p.type === 'fund';
          if (isFund) {
            if (!state.markets.funds.some((f) => f.code === p.code)) {
              state.markets.funds.push({ code: p.code, amount: 0 });
              saveAll();
              refreshMarkets(false);
              showHudToast({ icon: '📊', title: `已添加基金：${p.name}`, duration: 1800, force: true });
            } else {
              showHudToast({ icon: '📊', title: `${p.name} 已在自选列表中`, duration: 1500, force: true });
            }
          } else {
            if (!state.markets.stocks.some((s) => s.code.toLowerCase() === p.code.toLowerCase())) {
              state.markets.stocks.push({ code: p.code });
              saveAll();
              refreshMarkets(false);
              showHudToast({ icon: '📈', title: `已添加自选：${p.name}`, duration: 1800, force: true });
            } else {
              showHudToast({ icon: '📈', title: `${p.name} 已在自选列表中`, duration: 1500, force: true });
            }
          }
        });
        mktPresetRow.appendChild(btn);
      });
    }
    if (mktPresetRow) {
      mktPresetRow.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          mktPresetRow.scrollLeft += e.deltaY;
        }
      }, { passive: false });
    }
    renderMarketPresets();

    let mktPresetModal = null;
    function openMarketPresetCustomizer() {
      const host = document.querySelector('.expanded-view') || island;
      if (!mktPresetModal) {
        mktPresetModal = document.createElement('div');
        mktPresetModal.id = 'mktPresetModal';
        mktPresetModal.className = 'custom-color-modal hidden';
        mktPresetModal.innerHTML = `
          <div class="custom-color-card mkt-preset-modal-card">
            <div class="cp-head">
              <span class="cp-title">自定义行情快捷选项</span>
              <button type="button" id="mpCloseBtn" class="chip-subtle-btn">完成</button>
            </div>
            <div class="mp-add-row">
              <button type="button" id="mpTypeToggle" class="chip-subtle-btn" data-mtype="stock" style="height:28px;padding:0 8px;flex-shrink:0;">股票</button>
              <input id="mpNameInput" type="text" class="dark-input" placeholder="简称如 茅台" maxlength="8" />
              <input id="mpCodeInput" type="text" class="dark-input" placeholder="代码如 600519" maxlength="16" />
              <button type="button" id="mpAddBtn" class="btn-save-task" style="height:28px;padding:0 10px;">添加</button>
            </div>
            <div id="mpListWrap" class="mp-list-wrap"></div>
          </div>
        `;
        host.appendChild(mktPresetModal);
        const closeBtn = mktPresetModal.querySelector('#mpCloseBtn');
        const typeToggle = mktPresetModal.querySelector('#mpTypeToggle');
        const nameInp = mktPresetModal.querySelector('#mpNameInput');
        const codeInp = mktPresetModal.querySelector('#mpCodeInput');
        const addBtn = mktPresetModal.querySelector('#mpAddBtn');
        const listWrap = mktPresetModal.querySelector('#mpListWrap');

        typeToggle.addEventListener('click', () => {
          const isFund = typeToggle.dataset.mtype === 'stock';
          typeToggle.dataset.mtype = isFund ? 'fund' : 'stock';
          typeToggle.textContent = isFund ? '基金' : '股票';
          codeInp.placeholder = isFund ? '6位基金代码如 161725' : '代码如 600519/hk00700';
        });

        const drawList = () => {
          const list = getMarketPresets();
          listWrap.innerHTML = '';
          list.forEach((p, idx) => {
            const chip = document.createElement('div');
            chip.className = 'mp-item-chip';
            chip.innerHTML = `<span></span><button type="button" title="删除">×</button>`;
            chip.querySelector('span').textContent = `${p.type === 'fund' ? '[基]' : ''}${p.name} (${p.code})`;
            chip.querySelector('button').addEventListener('click', () => {
              state.markets.presets.splice(idx, 1);
              saveAll();
              renderMarketPresets();
              drawList();
            });
            listWrap.appendChild(chip);
          });
        };

        addBtn.addEventListener('click', () => {
          const n = nameInp.value.trim();
          const c = codeInp.value.trim();
          if (!n || !c) return;
          getMarketPresets().push({ name: n, code: c, type: typeToggle.dataset.mtype || 'stock' });
          nameInp.value = '';
          codeInp.value = '';
          saveAll();
          renderMarketPresets();
          drawList();
        });
        closeBtn.addEventListener('click', () => mktPresetModal.classList.add('hidden'));
        mktPresetModal.addEventListener('click', (ev) => {
          if (ev.target === mktPresetModal) mktPresetModal.classList.add('hidden');
        });
        mktPresetModal._refresh = drawList;
      }
      if (mktPresetModal._refresh) mktPresetModal._refresh();
      mktPresetModal.classList.remove('hidden');
    }
    if (btnCustomizeMktPresets) {
      btnCustomizeMktPresets.addEventListener('click', () => openMarketPresetCustomizer());
    }

    window.__reloadMarkets = () => {
      try {
        renderMarkets();
        if (typeof refreshMarkets === 'function') refreshMarkets(true);
      } catch {}
    };

    function renderMarkets() {
      if (!marketWatchList) return;
      const hideAmt = Boolean(state.markets.privacy);
      if (btnMarketPrivacy) btnMarketPrivacy.classList.toggle('active', hideAmt);
      if (pageMarketEl) pageMarketEl.classList.toggle('mkt-stealth', hideAmt);

      // Compute Today Est P&L from user's fund holdings
      let totalPnl = 0;
      let hasHoldings = false;
      state.markets.funds.forEach((f) => {
        const q = marketCache.funds[f.code];
        const amt = Number(f.amount) || 0;
        if (q && amt > 0) {
          hasHoldings = true;
          totalPnl += amt * (Number(q.pct) || 0) / 100;
        }
      });

      const au = marketCache.gold && marketCache.gold.au9999;

      // 胶囊行情卡片：在黄金 / 基金 / 股票中随机切换（隐私模式下自动置空）
      refreshMarketPillSlide(false);

      if (marketGoldPill) {
        if (selectedMarketItem) {
          marketGoldPill.textContent = `${selectedMarketItem.code} ${formatPct(selectedMarketItem.pct)}`;
        } else if (au && au.price) {
          marketGoldPill.textContent = `沪金 ${au.price.toFixed(2)} ${formatPct(au.pct)}`;
        } else {
          marketGoldPill.textContent = '沪金 加载中...';
        }
      }

      if (marketTotalPnl) {
        let cls = 'flat';
        let chartCode = 'AU0';
        if (selectedMarketItem) {
          if (marketSummaryLabel) marketSummaryLabel.textContent = selectedMarketItem.name;
          cls = pctCls(selectedMarketItem.pct);
          marketTotalPnl.className = `market-pnl-val ${cls}`;
          marketTotalPnl.textContent = hideAmt ? '****' : (selectedMarketItem.displayPrice || formatPct(selectedMarketItem.pct));
          chartCode = selectedMarketItem.type === 'gold' ? 'AU0' : (selectedMarketItem.type === 'stock' ? selectedMarketItem.code : 'sh000001');
        } else {
          if (marketSummaryLabel) marketSummaryLabel.textContent = hasHoldings ? '今日预估盈亏' : '沪金实时参考';
          cls = hasHoldings ? pctCls(totalPnl) : (au ? pctCls(au.pct) : 'flat');
          marketTotalPnl.className = `market-pnl-val ${cls}`;
          if (hideAmt) {
            marketTotalPnl.textContent = '****';
          } else if (hasHoldings) {
            marketTotalPnl.textContent = `${totalPnl >= 0 ? '+' : '-'}¥${Math.abs(totalPnl).toFixed(1)}`;
          } else if (au && au.price) {
            marketTotalPnl.textContent = `¥${au.price.toFixed(2)}`;
          } else {
            marketTotalPnl.textContent = '--';
          }
          chartCode = au ? 'AU0' : 'sh000001';
        }
        const isDown = cls === 'down';
        const cachedMin = minuteChartCache.get(chartCode);
        drawRealMinuteSparkline(cachedMin ? cachedMin.data : null, isDown);
        loadAndDrawMinuteFor(chartCode, isDown);
      }

      // Build right watchlist rows according to activeMarketTab
      const hiddenGold = Array.isArray(state.markets.hiddenGold) ? state.markets.hiddenGold : [];
      const rows = [];
      if (activeMarketTab === 'all' || activeMarketTab === 'gold') {
        if (au && !hiddenGold.includes('AU9999')) {
          rows.push({ type: 'gold', code: 'AU9999', name: '沪金主力', sub: `${au.price.toFixed(2)} 元/克`, displayPrice: `¥${au.price.toFixed(2)}`, pct: au.pct, deletable: true });
        }
        const xau = marketCache.gold && marketCache.gold.xau;
        if (xau && !hiddenGold.includes('XAU')) {
          rows.push({ type: 'gold', code: 'XAU', name: '国际现货金', sub: `$${xau.price.toFixed(1)}`, displayPrice: `$${xau.price.toFixed(1)}`, pct: xau.pct, deletable: true });
        }
      }
      if (activeMarketTab === 'all' || activeMarketTab === 'fund') {
        state.markets.funds.forEach((f) => {
          const q = marketCache.funds[f.code];
          const amt = Number(f.amount) || 0;
          const fundPnl = (q && amt > 0) ? (amt * q.pct / 100) : 0;
          const pnlTxt = (!hideAmt && q && amt > 0)
            ? ` · ${fundPnl >= 0 ? '+' : '-'}¥${Math.abs(fundPnl).toFixed(1)}`
            : '';
          rows.push({
            type: 'fund',
            code: f.code,
            name: q ? q.name : `基金 ${f.code}`,
            sub: `${f.code}${pnlTxt}`,
            displayPrice: q && q.price ? q.price.toFixed(4) : formatPct(q ? q.pct : 0),
            pct: q ? q.pct : 0,
            deletable: true
          });
        });
      }
      if (activeMarketTab === 'all' || activeMarketTab === 'stock') {
        state.markets.stocks.forEach((s) => {
          const key = Object.keys(marketCache.stocks).find((k) => k.toLowerCase().endsWith(String(s.code).toLowerCase())) || s.code;
          const q = marketCache.stocks[key];
          rows.push({
            type: 'stock',
            code: s.code,
            name: q ? q.name : s.code,
            sub: q && q.price ? `${q.price.toFixed(2)}` : s.code,
            displayPrice: q && q.price ? q.price.toFixed(2) : '--',
            pct: q ? q.pct : 0,
            deletable: true
          });
        });
      }

      marketWatchList.innerHTML = '';
      if (rows.length === 0 && !(activeMarketTab === 'gold' && hiddenGold.length > 0)) {
        marketWatchList.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:18px 4px;">点右上角「+ 添加」自选基金或股票</div>';
        return;
      }

      rows.forEach((item) => {
        const el = document.createElement('div');
        const isSel = selectedMarketItem && selectedMarketItem.code === item.code && selectedMarketItem.type === item.type;
        el.className = `mkt-row${isSel ? ' selected' : ''}`;
        el.title = '点击在左侧查看实时分时走势';
        el.innerHTML = `
          <div class="mkt-row-left">
            <span class="mkt-row-name"></span>
            <span class="mkt-row-sub"></span>
          </div>
          <div class="mkt-row-right">
            <span class="mkt-pct-pill ${pctCls(item.pct)}"></span>
            ${item.deletable ? '<button type="button" class="mkt-del-btn" title="移除">✕</button>' : ''}
          </div>
        `;
        el.querySelector('.mkt-row-name').textContent = item.name;
        el.querySelector('.mkt-row-sub').textContent = item.sub;
        el.querySelector('.mkt-pct-pill').textContent = formatPct(item.pct);
        el.addEventListener('click', (e) => {
          if (e.target.closest('.mkt-del-btn')) return;
          if (selectedMarketItem && selectedMarketItem.code === item.code && selectedMarketItem.type === item.type) {
            selectedMarketItem = null;
          } else {
            selectedMarketItem = item;
          }
          renderMarkets();
        });
        const delBtn = el.querySelector('.mkt-del-btn');
        if (delBtn) {
          delBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (selectedMarketItem && selectedMarketItem.code === item.code) selectedMarketItem = null;
            if (item.type === 'fund') {
              state.markets.funds = state.markets.funds.filter((x) => x.code !== item.code);
            } else if (item.type === 'stock') {
              state.markets.stocks = state.markets.stocks.filter((x) => x.code !== item.code);
            } else if (item.type === 'gold') {
              if (!Array.isArray(state.markets.hiddenGold)) state.markets.hiddenGold = [];
              if (!state.markets.hiddenGold.includes(item.code)) state.markets.hiddenGold.push(item.code);
            }
            saveAll();
            renderMarkets();
          });
        }
        marketWatchList.appendChild(el);
      });
      if (activeMarketTab === 'gold' && hiddenGold.length > 0) {
        const restoreWrap = document.createElement('div');
        restoreWrap.style.cssText = 'display:flex;justify-content:center;padding:6px 0 2px;';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip-subtle-btn';
        btn.textContent = '↻ 恢复已移除的黄金行情';
        btn.addEventListener('click', () => {
          state.markets.hiddenGold = [];
          saveAll();
          renderMarkets();
        });
        restoreWrap.appendChild(btn);
        marketWatchList.appendChild(restoreWrap);
      }
    }

    async function refreshMarkets(silent = true) {
      if (!window.islandAPI.fetchMarkets) return;
      if (btnMarketRefresh) btnMarketRefresh.classList.add('spinning');
      try {
        const res = await window.islandAPI.fetchMarkets({
          funds: state.markets.funds.map((f) => f.code),
          stocks: state.markets.stocks.map((s) => s.code)
        });
        if (res) {
          marketCache = res;
          renderMarkets();
          // Gold & Stock/Fund Dual-Threshold Target Price Alerts
          const alertPrice = Number(state.markets.goldAlert) || 0;
          const auPrice = res.gold && res.gold.au9999 && res.gold.au9999.price;
          if (alertPrice > 0 && auPrice && auPrice <= alertPrice) {
            const k = `${new Date().toDateString()}-${alertPrice}`;
            if (goldAlertTriggeredKey !== k) {
              goldAlertTriggeredKey = k;
              playChime('alert');
              const auInfo = res.gold && res.gold.au9999;
              const auPct = auInfo && typeof auInfo.pct === 'number' ? auInfo.pct : null;
              showHudToast({
                icon: '💰',
                title: `沪金主力 ${Number(auPrice).toFixed(2)} 元/克${auPct !== null ? ` (${formatPct(auPct)})` : ''}`,
                value: `已触及预警价 ${alertPrice} 元/克`,
                duration: 4800,
                force: true,
                pulseKind: 'gold'
              });
            }
          }
          if (Array.isArray(state.markets.priceAlerts) && state.markets.priceAlerts.length) {
            if (!window.__mktAlertFired) window.__mktAlertFired = new Set();
            const todayKey = new Date().toDateString();
            state.markets.priceAlerts.forEach((al) => {
              let curPrice = 0;
              let label = al.code;
              if (al.code === 'AU' || al.code === '沪金') {
                curPrice = Number(auPrice) || 0;
                label = '沪金';
              } else {
                const st = (res.stocks || []).find((x) => String(x.code || '').toLowerCase() === String(al.code || '').toLowerCase());
                const fd = (res.funds || []).find((x) => String(x.code || '') === String(al.code || ''));
                if (st) { curPrice = Number(st.price) || 0; label = st.name || st.code; }
                else if (fd) { curPrice = Number(fd.estNav || fd.nav) || 0; label = fd.name || fd.code; }
              }
              if (!curPrice || !al.price) return;
              const hit = al.dir === 'up' ? curPrice >= al.price : curPrice <= al.price;
              const fKey = `${todayKey}:${al.code}:${al.dir}:${al.price}`;
              if (hit && !window.__mktAlertFired.has(fKey)) {
                window.__mktAlertFired.add(fKey);
                playChime('alert');
                showHudToast({
                  icon: al.dir === 'up' ? '🚀' : '🔔',
                  title: `${label}${al.dir === 'up' ? '涨破' : '跌破'} ${al.price}（现价 ${curPrice}）`,
                  duration: 5000,
                  force: true,
                  pulseKind: 'gold'
                });
              }
            });
          }
          if (!silent) showHudToast({ icon: '📈', title: '行情已刷新', duration: 1500 });
        }
      } catch {}
      if (btnMarketRefresh) btnMarketRefresh.classList.remove('spinning');
    }

    marketTabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeMarketTab = btn.dataset.mkt || 'all';
        marketTabBtns.forEach((b) => b.classList.toggle('active', b === btn));
        renderMarkets();
      });
    });

    if (btnMarketPrivacy) {
      btnMarketPrivacy.addEventListener('click', () => {
        state.markets.privacy = !state.markets.privacy;
        saveAll();
        renderMarkets();
      });
    }
    if (btnMarketRefresh) {
      btnMarketRefresh.addEventListener('click', () => refreshMarkets(false));
    }
    if (btnMarketAddToggle && marketAddForm) {
      btnMarketAddToggle.addEventListener('click', () => {
        marketAddForm.classList.toggle('hidden');
        if (!marketAddForm.classList.contains('hidden') && inputMarketCode) inputMarketCode.focus();
      });
      marketAddForm.querySelectorAll('[data-addtype]').forEach((b) => {
        b.addEventListener('click', () => {
          activeAddType = b.dataset.addtype;
          marketAddForm.querySelectorAll('[data-addtype]').forEach((x) => x.classList.toggle('active', x === b));
          if (activeAddType === 'fund') {
            inputMarketCode.placeholder = '6位基金代码如 161725';
            inputMarketExtra.classList.remove('hidden');
            inputMarketExtra.type = 'number';
            inputMarketExtra.placeholder = '持仓元(选填)';
          } else if (activeAddType === 'stock') {
            inputMarketCode.placeholder = '代码如 600519 / AAPL';
            inputMarketExtra.classList.add('hidden');
          } else {
            inputMarketCode.placeholder = '代码或"沪金"(空=沪金)';
            inputMarketExtra.classList.remove('hidden');
            inputMarketExtra.type = 'text';
            inputMarketExtra.placeholder = '+810涨破 / -780跌破';
          }
        });
      });
      marketAddForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const raw = (inputMarketCode.value || '').trim();
        if (activeAddType !== 'alert' && !raw) return;
        if (activeAddType === 'fund') {
          if (!state.markets.funds.some((x) => x.code === raw)) {
            state.markets.funds.push({ code: raw, amount: Number(inputMarketExtra.value) || 0 });
          } else {
            const f = state.markets.funds.find((x) => x.code === raw);
            if (f) f.amount = Number(inputMarketExtra.value) || 0;
          }
        } else if (activeAddType === 'stock') {
          if (!state.markets.stocks.some((x) => x.code.toLowerCase() === raw.toLowerCase())) {
            state.markets.stocks.push({ code: raw });
          }
        } else if (activeAddType === 'alert') {
          const targetCode = (!raw || raw === '沪金' || raw.toUpperCase() === 'AU') ? '沪金' : raw;
          const valRaw = String(inputMarketExtra.value || '').trim() || raw;
          const dir = valRaw.startsWith('+') ? 'up' : 'down';
          const price = parseFloat(valRaw.replace(/^[+-]/, ''));
          if (!price || Number.isNaN(price)) return;
          if (!Array.isArray(state.markets.priceAlerts)) state.markets.priceAlerts = [];
          state.markets.priceAlerts = state.markets.priceAlerts.filter((a) => !(a.code === targetCode && a.dir === dir));
          state.markets.priceAlerts.push({ code: targetCode, dir, price });
          showHudToast({ icon: '🔔', title: `已设 ${targetCode} ${dir === 'up' ? '涨破 ≥' : '跌破 ≤'} ${price} 预警`, duration: 2400, force: true, pulseKind: 'gold' });
        }
        inputMarketCode.value = '';
        inputMarketExtra.value = '';
        marketAddForm.classList.add('hidden');
        saveAll();
        refreshMarkets(true);
      });
    }

    renderMarkets();
    // #2 Smart Market Trading-Hours Status Badge & Power-Saving Refresh
    const marketStatusBadge = document.getElementById('marketStatusBadge');
    function getMarketTradingStatus() {
      const now = new Date();
      const day = now.getDay(); // 0=Sun, 6=Sat
      const hm = now.getHours() * 60 + now.getMinutes();
      const isWeekday = day >= 1 && day <= 5;
      const inAShare = isWeekday && ((hm >= 570 && hm <= 690) || (hm >= 780 && hm <= 900));
      const inGoldNight = (day >= 1 && day <= 5 && hm >= 1200) || (day >= 2 && day <= 6 && hm <= 150);
      if (inAShare) return { open: true, label: '盘中' };
      if (inGoldNight) return { open: true, label: '夜盘' };
      return { open: false, label: '休市' };
    }
    function updateMarketStatusBadge() {
      const st = getMarketTradingStatus();
      if (marketStatusBadge) {
        marketStatusBadge.textContent = st.label;
        marketStatusBadge.classList.toggle('live', st.open);
      }
      return st;
    }
    updateMarketStatusBadge();
    let lastMarketAutoFetchAt = Date.now();
    setTimeout(() => refreshMarkets(true), 1500);
    setInterval(() => {
      const st = updateMarketStatusBadge();
      const elapsed = Date.now() - lastMarketAutoFetchAt;
      const intervalMs = st.open ? 30000 : 600000; // 30s in trading hours, 10m power-save when closed
      if (elapsed >= intervalMs) {
        lastMarketAutoFetchAt = Date.now();
        refreshMarkets(true);
      }
    }, 15000);

    // =========================================================
    // 3. PAGE 6 (6B): 4x2 MINIMALIST QUICK TOOLBOX
    // =========================================================
    const btnToolAwake = document.getElementById('btnToolAwake');
    const btnToolHideDesktop = document.getElementById('btnToolHideDesktop');
    const toolSubDrawer = document.getElementById('toolSubDrawer');
    const btnCloseToolDrawer = document.getElementById('btnCloseToolDrawer');
    const toolDrawerTitle = document.getElementById('toolDrawerTitle');
    const toolDrawerBody = document.getElementById('toolDrawerBody');

    let keepAwakeOn = false;
    let desktopHidden = false;
    let sleepTimerId = null;
    let sleepRemainingSec = 0;
    let mediaRecorder = null;
    let recordedChunks = [];

    if (btnToolAwake) {
      btnToolAwake.addEventListener('click', async () => {
        keepAwakeOn = !keepAwakeOn;
        const res = await window.islandAPI.toggleKeepAwake(keepAwakeOn);
        keepAwakeOn = Boolean(res && res.active);
        btnToolAwake.classList.toggle('active', keepAwakeOn);
        btnToolAwake.textContent = keepAwakeOn ? '☕ 常亮中' : '☕ 防息屏';
        showHudToast({ icon: '☕', title: keepAwakeOn ? '防息屏已开启（保持常亮）' : '已恢复系统息屏设置', duration: 2000 });
      });
    }

    if (btnToolHideDesktop) {
      btnToolHideDesktop.addEventListener('click', () => {
        desktopHidden = !desktopHidden;
        btnToolHideDesktop.classList.toggle('active', desktopHidden);
        window.islandAPI.mediaCommand('toggle-desktop-icons');
        showHudToast({ icon: '🧼', title: desktopHidden ? '已隐藏桌面图标' : '已恢复桌面图标', duration: 1800 });
      });
    }

    function openToolDrawer(title, htmlBuilder) {
      if (!toolSubDrawer || !toolDrawerBody) return;
      if (window.__v3GpuPollTimer) { clearInterval(window.__v3GpuPollTimer); window.__v3GpuPollTimer = null; }
      toolDrawerTitle.textContent = title;
      toolDrawerBody.innerHTML = '';
      htmlBuilder(toolDrawerBody);
      toolSubDrawer.classList.remove('hidden');
    }
    ctx.openToolDrawer = openToolDrawer;
    ctx.setKeepAwakeState = async (enable, labelOverride = '') => {
      keepAwakeOn = Boolean(enable);
      await window.islandAPI.toggleKeepAwake(keepAwakeOn);
      if (btnToolAwake) {
        btnToolAwake.classList.toggle('active', keepAwakeOn);
        btnToolAwake.textContent = labelOverride || (keepAwakeOn ? '☕ 常亮中' : '☕ 防息屏');
      }
    };
    if (btnCloseToolDrawer) {
      btnCloseToolDrawer.addEventListener('click', () => {
        if (window.__v3GpuPollTimer) { clearInterval(window.__v3GpuPollTimer); window.__v3GpuPollTimer = null; }
        if (toolSubDrawer) toolSubDrawer.classList.add('hidden');
      });
    }

    document.querySelectorAll('#toolboxGrid .tool-tile').forEach((tile) => {
      tile.addEventListener('click', async () => {
        const tool = tile.dataset.tool;
        if (tool === 'pin-window') {
          openToolDrawer('窗口置顶管理（点击切换置顶状态）', (body) => {
            const renderWinList = async () => {
              body.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:18px;">正在读取已打开的软件窗口...</div>';
              const wins = await window.islandAPI.listWindows();
              body.innerHTML = '';
              if (!wins || wins.length === 0) {
                body.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:18px;">当前未检测到可置顶的软件窗口</div>';
                return;
              }
              const list = document.createElement('div');
              list.className = 'tool-search-results';
              list.style.maxHeight = '142px';
              wins.forEach((w) => {
                const row = document.createElement('div');
                row.className = 'tool-hit-row win-pin-row';
                const nameSpan = document.createElement('span');
                nameSpan.className = 'tool-hit-name';
                nameSpan.textContent = w.title;
                nameSpan.title = w.title;
                const alphaBtn = document.createElement('button');
                alphaBtn.type = 'button';
                alphaBtn.className = 'win-alpha-btn';
                alphaBtn.title = '点击循环调节窗口半透明度 (100% / 85% / 70% / 55%)';
                if (!window.__winAlphaMap) window.__winAlphaMap = {};
                let curPct = window.__winAlphaMap[w.hwnd] || 100;
                const syncAlphaBtn = () => {
                  alphaBtn.textContent = `${curPct}%`;
                  alphaBtn.classList.toggle('is-dim', curPct < 100);
                };
                syncAlphaBtn();
                alphaBtn.addEventListener('click', async () => {
                  const steps = [100, 85, 70, 55];
                  curPct = steps[(steps.indexOf(curPct) + 1) % steps.length];
                  window.__winAlphaMap[w.hwnd] = curPct;
                  syncAlphaBtn();
                  if (window.islandAPI.setWindowOpacity) {
                    await window.islandAPI.setWindowOpacity({ hwnd: w.hwnd, percent: curPct });
                  }
                  const shortName = w.title.length > 12 ? w.title.slice(0, 12) + '…' : w.title;
                  showHudToast({ icon: '🪟', title: `「${shortName}」透明度：${curPct}%`, duration: 1600, force: true });
                });
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `win-pin-btn${w.pinned ? ' pinned' : ''}`;
                btn.textContent = w.pinned ? '📌 已置顶' : '置顶';
                btn.addEventListener('click', async () => {
                  const res = await window.islandAPI.toggleWindowPin(w.hwnd);
                  if (res && res.ok) {
                    w.pinned = res.pinned;
                    btn.classList.toggle('pinned', w.pinned);
                    btn.textContent = w.pinned ? '📌 已置顶' : '置顶';
                    const shortName = w.title.length > 14 ? w.title.slice(0, 14) + '…' : w.title;
                    showHudToast({
                      icon: '📌',
                      title: w.pinned ? `已置顶「${shortName}」` : `已取消置顶「${shortName}」`,
                      duration: 2000,
                      force: true
                    });
                  }
                });
                row.appendChild(nameSpan);
                row.appendChild(alphaBtn);
                row.appendChild(btn);
                list.appendChild(row);
              });
              body.appendChild(list);
            };
            renderWinList();
          });
        } else if (tool === 'snap-left' || tool === 'snap-right' || tool === 'snap-center') {
          const mode = tool.replace('snap-', '');
          const labelMap = { left: '左半屏', right: '右半屏', center: '居中分屏' };
          const res = await window.islandAPI.snapWindow(mode);
          if (res && res.ok && res.title) {
            const shortName = res.title.length > 14 ? res.title.slice(0, 14) + '…' : res.title;
            showHudToast({ icon: '◧', title: `已将「${shortName}」调整为${labelMap[mode]}`, duration: 2200, force: true });
          } else {
            showHudToast({ icon: '◧', title: '当前没有可分屏的软件窗口', duration: 2000, force: true });
          }
        } else if (tool === 'gen-password') {
          const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
          const arr = new Uint32Array(16);
          crypto.getRandomValues(arr);
          const pwd = Array.from(arr, (n) => chars[n % chars.length]).join('');
          await window.islandAPI.copyText(pwd);
          showHudToast({ icon: '🔑', title: `已生成并复制 16 位强密码`, value: pwd.slice(0, 6) + '•••', duration: 2600, force: true });
        } else if (tool === 'briefing') {
          runMorningBriefing();
        } else if (tool === 'eye20') {
          startEyeRest20();
        } else if (tool === 'summary') {
          showDailySummaryToast();
        } else if (tool === 'sound') {
          window.islandAPI.systemAction('sound-settings');
          showHudToast({ icon: '🔊', title: '已打开系统音频设备设置', duration: 1800, force: true });
        } else if (tool === 'pc-specs') {
          openToolDrawer('💻 本机硬件配置与性能', (body) => {
            const loadSpecs = async (force = false) => {
              body.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:22px 0;">正在扫描本机硬件配置...</div>';
              const info = await window.islandAPI.getHardwareInfo(force);
              if (!info) {
                body.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:22px 0;">读取硬件信息失败，请稍后重试</div>';
                return;
              }
              const items = [
                { ico: '🪟', k: '系统', v: info.os },
                { ico: '💻', k: '机型', v: info.model },
                { ico: '🧠', k: '处理器', v: info.cpu },
                { ico: '🧬', k: '内存', v: info.ram },
                { ico: '🎮', k: '显卡', v: info.gpu },
                { ico: '🔌', k: '主板', v: info.board },
                { ico: '🖥️', k: '显示器', v: info.monitor },
                { ico: '🔋', k: '电池', v: info.battery },
                { ico: '💾', k: '主硬盘', v: info.disk },
                { ico: '🌐', k: '网卡', v: info.nic },
                { ico: '🔊', k: '声卡', v: info.sound }
              ].filter((x) => x.v);

              body.innerHTML = `
                <div id="v3GpuLiveStrip" class="v3-gpu-strip hidden"></div>
                <div class="pc-specs-list"></div>
                <div class="pc-specs-foot">
                  <button id="btnStartupMgr" type="button" class="chip-subtle-btn">🚀 启动项</button>
                  <button id="btnRescanSpecs" type="button" class="chip-subtle-btn">↻ 重新扫描</button>
                  <button id="btnCopySpecs" type="button" class="chip-subtle-btn">📋 复制配置</button>
                </div>
              `;
              const gpuStrip = body.querySelector('#v3GpuLiveStrip');
              const pollGpu = async () => {
                if (!window.islandAPI.getGpuTelemetry || !gpuStrip || !document.body.contains(gpuStrip)) return;
                const g = await window.islandAPI.getGpuTelemetry();
                if (g && g.ok) {
                  gpuStrip.classList.remove('hidden');
                  const usedG = (g.memUsedMb / 1024).toFixed(1);
                  const totG = (g.memTotalMb / 1024).toFixed(0);
                  const cls = g.temp >= 75 ? 'gpu-temp-hot' : 'gpu-temp-ok';
                  const fanTxt = g.fan !== null ? ` · 风扇 ${g.fan}%` : '';
                  gpuStrip.innerHTML = `<span>🎮 显卡实时</span><span><span class="${cls}">🌡️ ${g.temp}°C</span> · 显存 ${usedG}/${totG}G · 负载 ${g.util}%${fanTxt}</span>`;
                }
              };
              pollGpu();
              if (window.__v3GpuPollTimer) clearInterval(window.__v3GpuPollTimer);
              window.__v3GpuPollTimer = setInterval(pollGpu, 2500);
              const listEl = body.querySelector('.pc-specs-list');
              items.forEach((it) => {
                const row = document.createElement('div');
                row.className = 'pc-spec-row';
                row.title = it.v;
                const kEl = document.createElement('span');
                kEl.className = 'pc-spec-k';
                kEl.textContent = it.k;
                const vEl = document.createElement('span');
                vEl.className = 'pc-spec-v';
                vEl.textContent = it.v;
                row.appendChild(kEl);
                row.appendChild(vEl);
                listEl.appendChild(row);
              });
              const startupBtn = body.querySelector('#btnStartupMgr');
              if (startupBtn) startupBtn.addEventListener('click', () => {
                if (typeof window.__openV3StartupModal === 'function') window.__openV3StartupModal();
              });
              body.querySelector('#btnRescanSpecs').addEventListener('click', () => loadSpecs(true));
              body.querySelector('#btnCopySpecs').addEventListener('click', async () => {
                const text = items.map((x) => `${x.k}：${x.v}`).join('\n');
                await window.islandAPI.copyText(text);
                showHudToast({ icon: '💻', title: '本机硬件配置已复制到剪贴板', duration: 2000, force: true, pulseKind: 'success' });
              });
            };
            loadSpecs(false);
          });
        } else if (tool === 'lock') {
          window.islandAPI.mediaCommand('lock-screen');
        } else if (tool === 'file-search') {
          openToolDrawer('本地文件快搜（桌面/下载/文档/中转）', (body) => {
            body.innerHTML = `
              <input id="toolFileSearchInput" type="text" class="dark-input" placeholder="输入文件名关键字即时搜索..." />
              <div id="toolFileSearchList" class="tool-search-results"></div>
            `;
            const inp = body.querySelector('#toolFileSearchInput');
            const list = body.querySelector('#toolFileSearchList');
            let tmr = null;
            inp.addEventListener('input', () => {
              clearTimeout(tmr);
              tmr = setTimeout(async () => {
                const hits = await window.islandAPI.searchFiles(inp.value);
                list.innerHTML = '';
                if (!hits || hits.length === 0) {
                  list.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:12px;">未找到匹配文件</div>';
                  return;
                }
                hits.forEach((h) => {
                  const r = document.createElement('div');
                  r.className = 'tool-hit-row';
                  r.innerHTML = `<span class="tool-hit-name">${h.isDir ? '📁' : '📄'} </span><span style="font-size:10.5px;color:var(--text-muted);flex-shrink:0;">打开</span>`;
                  r.querySelector('.tool-hit-name').appendChild(document.createTextNode(h.name));
                  r.title = h.path;
                  r.addEventListener('click', () => window.islandAPI.openPath(h.path));
                  r.addEventListener('contextmenu', (e) => { e.preventDefault(); window.islandAPI.revealInFolder(h.path); });
                  list.appendChild(r);
                });
              }, 200);
            });
            setTimeout(() => inp.focus(), 50);
          });
        } else if (tool === 'voice-memo') {
          openToolDrawer('极速语音备忘（自动存中转站）', (body) => {
            body.innerHTML = `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 4px;">
                <span id="voiceStatusTxt" style="font-size:13px;color:var(--text-subtle);">点击开始录制语音备忘</span>
                <button id="btnVoiceRec" type="button" class="btn-save-task" style="padding:0 16px;">🎤 开始录音</button>
              </div>
            `;
            const btn = body.querySelector('#btnVoiceRec');
            const txt = body.querySelector('#voiceStatusTxt');
            btn.addEventListener('click', async () => {
              if (mediaRecorder && mediaRecorder.state === 'recording') {
                mediaRecorder.stop();
                btn.textContent = '🎤 开始录音';
                txt.textContent = '正在保存至中转站...';
                return;
              }
              try {
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                recordedChunks = [];
                mediaRecorder = new MediaRecorder(stream);
                mediaRecorder.ondataavailable = (ev) => { if (ev.data.size > 0) recordedChunks.push(ev.data); };
                mediaRecorder.onstop = async () => {
                  stream.getTracks().forEach((t) => t.stop());
                  const blob = new Blob(recordedChunks, { type: 'audio/webm' });
                  const reader = new FileReader();
                  reader.onloadend = async () => {
                    const b64 = String(reader.result || '').split(',')[1] || '';
                    const saved = await window.islandAPI.saveAudioMemo({ base64: b64 });
                    if (saved && saved.ok) {
                      // 必须与其它入架来源保持同一结构（id/type/label/value/addedAt），
                      // 否则渲染、导出打包、批量重命名、自动清理都会把这条记录当成无效条目。
                      state.shelf.unshift({
                        id: `memo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        type: 'file',
                        label: saved.name,
                        value: saved.path,
                        addedAt: Date.now()
                      });
                      state.shelf = state.shelf.slice(0, 12);
                      saveAll();
                      renderShelf();
                      txt.textContent = `已存中转站：${saved.name}`;
                      showHudToast({ icon: '🎤', title: '语音备忘已存入中转站', duration: 2400 });
                    }
                  };
                  reader.readAsDataURL(blob);
                };
                mediaRecorder.start();
                btn.textContent = '⏹ 停止保存';
                txt.textContent = '🔴 正在录音中...';
              } catch {
                txt.textContent = '无法访问麦克风，请检查系统权限';
              }
            });
          });
        } else if (tool === 'teleprompter') {
          openToolDrawer('面试 / 汇报隐形提词条', (body) => {
            body.innerHTML = `
              <textarea id="teleText" class="dark-textarea" rows="3" placeholder="输入提纲要点，开启后将在顶部胶囊缓慢滚动展示..."></textarea>
              <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
                <button id="btnStopTele" type="button" class="chip-subtle-btn">关闭提词</button>
                <button id="btnStartTele" type="button" class="btn-save-task" style="padding:0 14px;">启动胶囊提词</button>
              </div>
            `;
            const ta = body.querySelector('#teleText');
            ta.value = state.settings.idleMotto || '';
            body.querySelector('#btnStartTele').addEventListener('click', () => {
              state.settings.idleMotto = ta.value.replace(/\r?\n+/g, '  ·  ').trim();
              saveAll();
              renderPill();
              showHudToast({ icon: '🎬', title: '提词要点已上岛（收起可见滚动）', duration: 2400 });
            });
            body.querySelector('#btnStopTele').addEventListener('click', () => {
              state.settings.idleMotto = '';
              ta.value = '';
              saveAll();
              renderPill();
              showHudToast({ icon: '🎬', title: '已关闭提词条', duration: 1600 });
            });
          });
        } else if (tool === 'sleep-timer') {
          openToolDrawer('🌙 定时休眠 / 定时关闭单个软件', (body) => {
            if (!window.__sleepTargetMode) window.__sleepTargetMode = 'suspend';
            if (!window.__sleepTargetApp) window.__sleepTargetApp = '';
            const renderSleepUi = () => {
              if (sleepTimerId) {
                const m = Math.ceil(sleepRemainingSec / 60);
                const label = window.__sleepTargetMode === 'app' && window.__sleepTargetApp
                  ? `⏱️ 将在约 <b>${m}</b> 分钟后关闭「${window.__sleepTargetApp}」`
                  : `🌙 定时休眠倒计时：还剩约 <b>${m}</b> 分钟`;
                body.innerHTML = `
                  <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 4px;">
                    <span style="font-size:12.5px;color:var(--text-title);">${label}</span>
                    <button id="btnCancelSleep" type="button" class="btn-danger-subtle" style="height:30px;padding:0 12px;">取消定时</button>
                  </div>
                `;
                body.querySelector('#btnCancelSleep').addEventListener('click', () => {
                  clearInterval(sleepTimerId);
                  sleepTimerId = null;
                  sleepRemainingSec = 0;
                  renderSleepUi();
                  showHudToast({ icon: '🌙', title: '已取消定时任务', duration: 1800, force: true });
                });
              } else {
                const isApp = window.__sleepTargetMode === 'app';
                body.innerHTML = `
                  <div class="v3-tabs-bar" style="margin-bottom:6px;">
                    <button type="button" class="v3-tab-pill ${!isApp ? 'active' : ''}" data-smode="suspend">🌙 休眠电脑</button>
                    <button type="button" class="v3-tab-pill ${isApp ? 'active' : ''}" data-smode="app">🚪 仅关闭指定软件</button>
                  </div>
                  <div id="sleepAppRow" class="${isApp ? '' : 'hidden'}" style="margin-bottom:6px;">
                    <input id="sleepAppNameInp" type="text" class="dark-input" placeholder="输入进程名（如 cloudmusic / chrome / Weixin）" value="${window.__sleepTargetApp || ''}" />
                  </div>
                  <div class="tool-action-row">
                    <button type="button" class="tool-big-btn" data-sleep="15">15 分钟</button>
                    <button type="button" class="tool-big-btn" data-sleep="30">30 分钟</button>
                    <button type="button" class="tool-big-btn" data-sleep="60">60 分钟</button>
                  </div>
                `;
                body.querySelectorAll('[data-smode]').forEach((t) => {
                  t.addEventListener('click', () => {
                    window.__sleepTargetMode = t.dataset.smode;
                    renderSleepUi();
                  });
                });
                const appInp = body.querySelector('#sleepAppNameInp');
                if (appInp) {
                  appInp.addEventListener('input', () => { window.__sleepTargetApp = appInp.value.trim(); });
                }
                body.querySelectorAll('[data-sleep]').forEach((b) => {
                  b.addEventListener('click', () => {
                    const mins = Number(b.dataset.sleep);
                    const mode = window.__sleepTargetMode;
                    const appName = (appInp ? appInp.value.trim() : window.__sleepTargetApp || '').replace(/\.exe$/i, '');
                    if (mode === 'app' && !appName) {
                      showHudToast({ icon: '⚠️', title: '请先输入要定时关闭的软件进程名', duration: 2000, force: true, pulseKind: 'warn' });
                      if (appInp) appInp.focus();
                      return;
                    }
                    window.__sleepTargetApp = appName;
                    sleepRemainingSec = mins * 60;
                    sleepTimerId = setInterval(() => {
                      sleepRemainingSec -= 1;
                      if (sleepRemainingSec <= 0) {
                        clearInterval(sleepTimerId);
                        sleepTimerId = null;
                        if (window.__sleepTargetMode === 'app' && window.__sleepTargetApp && window.islandAPI.closeApps) {
                          window.islandAPI.closeApps([window.__sleepTargetApp]);
                          showHudToast({ icon: '🚪', title: `定时已到，已关闭：${window.__sleepTargetApp}`, duration: 3000, force: true, pulseKind: 'success' });
                        } else {
                          window.islandAPI.systemAction('suspend');
                        }
                      }
                    }, 1000);
                    renderSleepUi();
                    showHudToast({
                      icon: mode === 'app' ? '⏱️' : '🌙',
                      title: mode === 'app' ? `已设 ${mins} 分钟后关闭「${appName}」` : `已设 ${mins} 分钟后自动休眠`,
                      duration: 2400,
                      force: true
                    });
                  });
                });
              }
            };
            renderSleepUi();
          });
        }
      });
    });

    // =========================================================
    // 4. IN-PLACE UPGRADES TO PAGES 1-4
    // =========================================================

    // 4a. Page 1: Task List Filter (All / Pending / Done) + Clear Done + Drag Reorder
    let activeTaskFilter = 'all';
    const taskFilterBar = document.getElementById('taskFilterBar');
    const btnClearDoneTasks = document.getElementById('btnClearDoneTasks');
    const taskListItems = document.getElementById('taskListItems');

    function applyTaskFilterVisuals() {
      if (!taskListItems) return;
      Array.from(taskListItems.querySelectorAll('.task-item')).forEach((el) => {
        const isDone = el.classList.contains('done');
        const show = activeTaskFilter === 'all' || (activeTaskFilter === 'done' ? isDone : !isDone);
        el.style.display = show ? '' : 'none';
      });
    }

    if (taskFilterBar) {
      taskFilterBar.querySelectorAll('[data-tfilter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTaskFilter = btn.dataset.tfilter;
          taskFilterBar.querySelectorAll('[data-tfilter]').forEach((b) => b.classList.toggle('active', b === btn));
          applyTaskFilterVisuals();
        });
      });
    }
    if (btnClearDoneTasks) {
      btnClearDoneTasks.addEventListener('click', () => {
        const before = state.tasks.length;
        state.tasks = state.tasks.filter((t) => !t.done);
        if (state.tasks.length < before) {
          saveAll();
          renderAllTasks();
          showHudToast({ icon: '🧹', title: `已清理 ${before - state.tasks.length} 项已完成任务（打卡记录已保留）`, duration: 2400 });
        } else {
          showHudToast({ icon: '🧹', title: '当前没有已完成任务可清理', duration: 1600 });
        }
      });
    }
    if (taskListItems) {
      const obs = new MutationObserver(() => {
        applyTaskFilterVisuals();
        // Attach drag-to-reorder on each task item
        Array.from(taskListItems.querySelectorAll('.task-item')).forEach((el, idx) => {
          if (el.dataset.dragBound) return;
          el.dataset.dragBound = '1';
          el.draggable = true;
          el.addEventListener('dragstart', (e) => {
            el.classList.add('dragging-task');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(idx));
          });
          el.addEventListener('dragend', () => el.classList.remove('dragging-task'));
          el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drag-over-task'); });
          el.addEventListener('dragleave', () => el.classList.remove('drag-over-task'));
          el.addEventListener('drop', (e) => {
            e.preventDefault();
            el.classList.remove('drag-over-task');
            const fromIdx = Number(e.dataTransfer.getData('text/plain'));
            if (Number.isInteger(fromIdx) && fromIdx !== idx && state.tasks[fromIdx] && state.tasks[idx]) {
              const [moved] = state.tasks.splice(fromIdx, 1);
              state.tasks.splice(idx, 0, moved);
              saveAll();
              renderAllTasks();
            }
          });
        });
      });
      obs.observe(taskListItems, { childList: true });
    }

    // 4b. Page 2: Bottom telemetry strip & volume right-click mixer are handled in v3-features.js

    // 4c. Page 3: Shelf Image Hover Preview (floats cleanly ABOVE shelf bar inside expanded card)
    const shelfList = document.getElementById('shelfList');
    const shelfImgPreview = document.getElementById('shelfImgPreview');
    const shelfImgPreviewEl = document.getElementById('shelfImgPreviewEl');
    const previewCache = new Map();
    if (shelfList && shelfImgPreview && shelfImgPreviewEl) {
      const host = document.querySelector('.expanded-view');
      if (host && shelfImgPreview.parentElement !== host) {
        host.appendChild(shelfImgPreview);
      }
      let previewCaption = shelfImgPreview.querySelector('.shelf-preview-cap');
      if (!previewCaption) {
        previewCaption = document.createElement('div');
        previewCaption.className = 'shelf-preview-cap';
        shelfImgPreview.appendChild(previewCaption);
      }
      shelfList.addEventListener('mouseover', async (e) => {
        const chip = e.target.closest('.shelf-item');
        if (!chip) return;
        const idx = Array.from(shelfList.querySelectorAll('.shelf-item')).indexOf(chip);
        const item = state.shelf && state.shelf[idx];
        const filePath = item && (item.value || item.path);
        if (!filePath || !/\.(png|jpe?g|gif|webp|bmp)$/i.test(filePath)) {
          shelfImgPreview.classList.add('hidden');
          return;
        }
        let url = previewCache.get(filePath);
        if (!url) {
          url = await window.islandAPI.getImagePreview(filePath);
          if (url) previewCache.set(filePath, url);
        }
        if (url) {
          shelfImgPreviewEl.src = url;
          previewCaption.textContent = item.label || item.name || '';
          shelfImgPreview.classList.remove('hidden');
        }
      });
      shelfList.addEventListener('mouseleave', () => shelfImgPreview.classList.add('hidden'));
    }

    // 4d. Page 4: Quick Notes Live Word/Line Count + Instant Math Evaluation (e.g. 3580*0.85=)
    const noteTextarea = document.getElementById('noteTextarea');
    const noteWordCount = document.getElementById('noteWordCount');
    const noteMathResult = document.getElementById('noteMathResult');
    function updateNoteInsights() {
      if (!noteTextarea || !noteWordCount) return;
      const txt = noteTextarea.value || '';
      const chars = txt.replace(/\s/g, '').length;
      const lines = txt ? txt.split(/\r?\n/).length : 1;
      noteWordCount.textContent = `${chars} 字 · ${lines} 行`;
      if (noteMathResult) {
        const match = txt.match(/([0-9+\-*/().\s]{3,})\s*=\s*$/m);
        if (match && /^[0-9+\-*/().\s]+$/.test(match[1])) {
          try {
            const val = Function(`"use strict"; return (${match[1]});`)();
            if (typeof val === 'number' && Number.isFinite(val)) {
              const formatted = Number.isInteger(val) ? String(val) : String(+val.toFixed(4));
              noteMathResult.textContent = `= ${formatted}（点击复制）`;
              noteMathResult.dataset.val = formatted;
              noteMathResult.classList.remove('hidden');
              return;
            }
          } catch {}
        }
        noteMathResult.classList.add('hidden');
      }
    }
    if (noteTextarea) {
      noteTextarea.addEventListener('input', updateNoteInsights);
      setTimeout(updateNoteInsights, 300);
    }
    if (noteMathResult) {
      noteMathResult.addEventListener('click', async () => {
        if (noteMathResult.dataset.val) {
          await window.islandAPI.copyText(noteMathResult.dataset.val);
          showHudToast({ icon: '🧮', title: `已复制计算结果 ${noteMathResult.dataset.val}`, duration: 1800 });
        }
      });
    }

    // 4e. Page 4: Countdown Repeat Cycle Button (单次 / 每月 / 每年)
    const btnCdCycle = document.getElementById('btnCdCycle');
    if (btnCdCycle) {
      const cycles = [
        { k: 'none', lbl: '单次' },
        { k: 'monthly', lbl: '每月' },
        { k: 'yearly', lbl: '每年' }
      ];
      let cIdx = 0;
      btnCdCycle.addEventListener('click', () => {
        cIdx = (cIdx + 1) % cycles.length;
        btnCdCycle.dataset.cycle = cycles[cIdx].k;
        btnCdCycle.textContent = cycles[cIdx].lbl;
      });
    }

    // =========================================================
    // 5. EPHEMERAL CAPSULE SMART EVENTS (DOWNLOADS, BATTERY,
    //    CAPSLOCK, MIC DOT, NETWORK, HOURLY GLOW)
    // =========================================================
    const micPrivacyDot = document.getElementById('micPrivacyDot');
    let prevCapsLock = null;
    let prevCharging = null;
    let lowBatteryNotified = false;
    let fullBatteryNotified = false;
    let prevAudioDevice = null;
    let prevDrivesSet = null;
    let prevUsbSeq = null;
    let lastHourlyGlowHour = -1;

    window.islandAPI.onSystemUpdate((data) => {
      if (!data) return;
      // Mic privacy orange dot
      if (micPrivacyDot) {
        micPrivacyDot.classList.toggle('hidden', !data.micActive);
      }
      // #13 AirPods-style Audio Output Device Switch Toast
      if (data.audio && data.audio.deviceName) {
        if (prevAudioDevice !== null && prevAudioDevice !== data.audio.deviceName) {
          const vol = typeof data.audio.volume === 'number' ? `音量 ${data.audio.volume}%` : '';
          showHudToast({
            icon: '🎧',
            title: `已切换至：${data.audio.deviceName}`,
            value: vol,
            duration: 2800,
            force: true,
            pulseKind: 'success'
          });
        }
        prevAudioDevice = data.audio.deviceName;
      }
      // USB / HID Peripheral Plug & Unplug (Wireless Mouse / Keyboard / 2.4G Dongle)
      if (typeof data.usbSeq === 'number') {
        if (prevUsbSeq !== null && data.usbSeq > prevUsbSeq) {
          const isIn = data.usbEvent === 'in';
          playChime('device');
          showHudToast({
            icon: isIn ? '🖱️' : '🔌',
            title: isIn ? '外设已连接（键鼠 / USB 设备）' : '外设已断开连接',
            duration: 2800,
            force: true,
            pulseKind: isIn ? 'success' : 'remind'
          });
        }
        prevUsbSeq = data.usbSeq;
      }
      // #10 USB / Removable Drive Inserted Quick Open Toast
      if (Array.isArray(data.drives)) {
        const curSet = new Set(data.drives);
        if (prevDrivesSet !== null) {
          for (const drv of curSet) {
            if (!prevDrivesSet.has(drv)) {
              const letterMatch = String(drv).match(/^([A-Za-z]:)/);
              const openTarget = letterMatch ? `${letterMatch[1]}\\` : '';
              playChime('device');
              showHudToast({
                icon: '💾',
                title: `已插入移动磁盘 ${drv}`,
                actionText: openTarget ? '打开' : '',
                duration: 5500,
                force: true,
                pulseKind: 'success',
                onAction: openTarget ? () => window.islandAPI.openPath(openTarget) : null
              });
              break;
            }
          }
        }
        prevDrivesSet = curSet;
      }
      // CapsLock subtle HUD toast
      if (typeof data.capsLock === 'boolean') {
        if (prevCapsLock !== null && prevCapsLock !== data.capsLock) {
          showHudToast({
            icon: '🔤',
            title: data.capsLock ? '大写锁定已开启 (CAPS)' : '已切换为小写模式',
            duration: 1300
          });
        }
        prevCapsLock = data.capsLock;
      }
      // Battery plug/unplug, <=20% low battery & #9 100% full-charge guard (laptops only)
      if (data.battery && data.battery.hasBattery) {
        if (prevCharging !== null && prevCharging !== data.battery.charging) {
          showHudToast({
            icon: data.battery.charging ? '⚡' : '🔋',
            title: data.battery.charging ? `正在充电 · ${data.battery.percent}%` : `已拔出电源 · ${data.battery.percent}%`,
            duration: 2400
          });
        }
        prevCharging = data.battery.charging;
        if (!data.battery.charging && data.battery.percent <= 20 && !lowBatteryNotified) {
          lowBatteryNotified = true;
          showHudToast({ icon: '🔋', title: `低电量提醒 · 仅剩 ${data.battery.percent}%`, duration: 3500, force: true, pulseKind: 'alert' });
        } else if (data.battery.percent > 25 || data.battery.charging) {
          lowBatteryNotified = false;
        }
        if (data.battery.charging && data.battery.percent >= 100 && !fullBatteryNotified) {
          fullBatteryNotified = true;
          showHudToast({ icon: '🔋', title: '电量已充满 100%，可拔掉电源保护电池', duration: 4000, force: true, pulseKind: 'success' });
        } else if (!data.battery.charging || data.battery.percent < 96) {
          fullBatteryNotified = false;
        }
      }
    });

    // #7 Smart Clipboard Instant Action (URL -> Open Web, Math Expr -> Compute & Copy Result)
    let lastSmartClipText = '';
    if (window.islandAPI.onClipHistoryUpdate) {
      window.islandAPI.onClipHistoryUpdate((list) => {
        if (!Array.isArray(list) || list.length === 0) return;
        const latest = list.find((x) => !x.pinned && x.type !== 'image' && x.text) || list[0];
        if (!latest || !latest.text || latest.text === lastSmartClipText) return;
        lastSmartClipText = latest.text;
        const txt = String(latest.text).trim();
        if (/^https?:\/\/[^\s]{4,240}$/i.test(txt)) {
          const shortUrl = txt.replace(/^https?:\/\//i, '').slice(0, 26);
          showHudToast({
            icon: '🌐',
            title: `检测到链接：${shortUrl}`,
            actionText: '打开网页',
            duration: 4500,
            force: true,
            pulseKind: 'success',
            onAction: () => window.islandAPI.launchTarget({ type: 'url', target: txt })
          });
        } else if (/^[0-9+\-*/().\s]{3,40}$/.test(txt) && /[+\-*/]/.test(txt) && /\d/.test(txt)) {
          try {
            const val = Function(`"use strict"; return (${txt});`)();
            if (typeof val === 'number' && Number.isFinite(val)) {
              const ans = Number.isInteger(val) ? String(val) : String(+val.toFixed(4));
              showHudToast({
                icon: '🧮',
                title: `${txt} = ${ans}`,
                actionText: '复制结果',
                duration: 4500,
                force: true,
                pulseKind: 'success',
                onAction: async () => {
                  await window.islandAPI.copyText(ans);
                  showHudToast({ icon: '🧮', title: `已复制计算结果：${ans}`, duration: 1800, force: true });
                }
              });
            }
          } catch { }
        }
      });
    }

    // #3 Nighttime Auto Eye-Care Warmth (22:00 -> 35%, 08:00 -> 0%)
    const chkAutoWarmth = document.getElementById('chkAutoWarmth');
    let autoWarmthState = '';
    function checkNightAutoWarmth() {
      if (!state.settings.autoNightWarmth) return;
      const h = new Date().getHours();
      const isNight = h >= 22 || h < 8;
      const want = isNight ? 'night' : 'day';
      if (autoWarmthState === want) return;
      autoWarmthState = want;
      const targetVal = isNight ? 35 : 0;
      state.settings.warmth = targetVal;
      const slider = document.getElementById('settingsWarmthSlider');
      const valEl = document.getElementById('settingsWarmthVal');
      if (slider) slider.value = String(targetVal);
      if (valEl) valEl.textContent = String(targetVal);
      window.islandAPI.setWarmth(targetVal);
    }
    if (chkAutoWarmth) {
      chkAutoWarmth.checked = Boolean(state.settings.autoNightWarmth);
      chkAutoWarmth.addEventListener('change', () => {
        state.settings.autoNightWarmth = chkAutoWarmth.checked;
        autoWarmthState = '';
        saveAll();
        if (chkAutoWarmth.checked) checkNightAutoWarmth();
      });
    }
    checkNightAutoWarmth();
    setInterval(checkNightAutoWarmth, 60000);

    // Browser Downloads Live Progress & Completion Toast
    if (window.islandAPI.onDownloadUpdate) {
      let lastDlToastAt = 0;
      window.islandAPI.onDownloadUpdate((dl) => {
        if (!dl) return;
        if (dl.status === 'done') {
          playChime();
          showHudToast({
            icon: '⬇️',
            title: `下载完成：${dl.name}`,
            actionText: '打开',
            duration: 5000,
            force: true,
            onAction: () => window.islandAPI.openPath(dl.path)
          });
        } else if (dl.status === 'downloading' && Date.now() - lastDlToastAt > 4000) {
          lastDlToastAt = Date.now();
          const mb = (dl.size / 1048576).toFixed(1);
          showHudToast({ icon: '⬇️', title: `正在下载 ${dl.name}`, value: `${mb} MB`, duration: 2200 });
        }
      });
    }

    // Network Online / Offline HUD Toast
    window.addEventListener('offline', () => {
      showHudToast({ icon: '📡', title: '网络连接已断开', duration: 3200, force: true });
    });
    window.addEventListener('online', () => {
      showHudToast({ icon: '📡', title: '网络已恢复连接', duration: 2400 });
    });

    // Hourly Soft Edge Glow
    setInterval(() => {
      if (!state.settings.hourlyGlow) return;
      const now = new Date();
      if (now.getMinutes() === 0 && now.getSeconds() <= 2 && lastHourlyGlowHour !== now.getHours()) {
        lastHourlyGlowHour = now.getHours();
        island.classList.add('hourly-glow');
        setTimeout(() => island.classList.remove('hourly-glow'), 1800);
      }
    }, 1000);

    // =========================================================
    // 6. REMAINING 21 FEATURES COMPLETION PACK
    // =========================================================
    const sessionStartMs = Date.now();
    function showDailySummaryToast() {
      const mins = Math.max(1, Math.round((Date.now() - sessionStartMs) / 60000));
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      const todayKey = ctx.getDateKey();
      const dayObj = state.checkins && state.checkins[todayKey];
      const doneCount = dayObj && Array.isArray(dayObj.records) ? dayObj.records.length : 0;
      const pendingCount = (state.tasks || []).filter((t) => !t.done).length;
      const hab = getTodayHabits();
      const habDone = (hab.water >= 8 ? 1 : 0) + (hab.sport >= 1 ? 1 : 0) + (hab.read >= 1 ? 1 : 0);

      if (state.expanded && toolSubDrawer && toolDrawerBody) {
        openToolDrawer('🏆 今日收工小结', (body) => {
          body.innerHTML = `
            <div class="summary-grid">
              <div class="summary-stat-card">
                <span class="summary-stat-lbl">⏱ 今日在线</span>
                <span class="summary-stat-val">${h}小时${m}分</span>
              </div>
              <div class="summary-stat-card">
                <span class="summary-stat-lbl">✅ 今日打卡完成</span>
                <span class="summary-stat-val">${doneCount} 项</span>
              </div>
              <div class="summary-stat-card">
                <span class="summary-stat-lbl">📋 剩余待办</span>
                <span class="summary-stat-val">${pendingCount} 项</span>
              </div>
              <div class="summary-stat-card">
                <span class="summary-stat-lbl">💧 微习惯达标</span>
                <span class="summary-stat-val">${habDone} / 3</span>
              </div>
            </div>
            <div style="display:flex;justify-content:flex-end;margin-top:4px;">
              <button id="btnCopyDailyReport" type="button" class="chip-subtle-btn">📋 复制今日日报</button>
            </div>
          `;
          const copyBtn = body.querySelector('#btnCopyDailyReport');
          if (copyBtn) {
            copyBtn.addEventListener('click', async () => {
              const recs = dayObj && Array.isArray(dayObj.records) ? dayObj.records : [];
              const lines = [`【工作日报 ${todayKey}】`];
              if (recs.length > 0) {
                recs.forEach((r, idx) => lines.push(`${idx + 1}. ${r.title}${r.note ? `（${r.note}）` : ''}`));
              } else {
                lines.push('1. 今日暂无打卡记录');
              }
              if (pendingCount > 0) {
                lines.push(`明日待办：剩余 ${pendingCount} 项`);
              }
              await window.islandAPI.copyText(lines.join('\n'));
              showHudToast({ icon: '📋', title: '今日工作日报已复制到剪贴板', duration: 2200, force: true, pulseKind: 'success' });
            });
          }
        });
      } else {
        showHudToast({
          icon: '🏆',
          title: `今日收工小结 · 完成 ${doneCount} 项`,
          value: `在线 ${h}h${m}m`,
          duration: 4500,
          force: true
        });
      }
    }

    let briefingAudio = null;
    function playBriefingAudio(dataUrl) {
      return new Promise((resolve) => {
        try {
          const audio = new Audio(dataUrl);
          briefingAudio = audio;
          audio.onended = () => resolve(true);
          audio.onerror = () => resolve(false);
          audio.play().catch(() => resolve(false));
        } catch {
          resolve(false);
        }
      });
    }

    async function runMorningBriefing() {
      // 正在播报时再点一次 = 停止
      if (briefingAudio) {
        try { briefingAudio.pause(); } catch {}
        briefingAudio = null;
        showHudToast({ icon: '🔇', title: '已停止语音播报', duration: 1600, force: true });
        return;
      }
      const tasks = Array.isArray(state.tasks) ? state.tasks : [];
      const pendingTasks = tasks.filter((t) => t && !t.done);
      const pending = pendingTasks.length;
      const wTxt = (document.getElementById('weatherTemp')?.textContent || '').replace(/[^\d.-]/g, '');
      const tempPhrase = wTxt ? `当前气温${wTxt}摄氏度` : '';
      const aqiTxt = (document.getElementById('weatherAqi')?.textContent || '').trim();
      const aqiPhrase = aqiTxt && /^[\u4e00-\u9fa5]+$/.test(aqiTxt) ? `，空气质量${aqiTxt}` : '';
      const now = new Date();
      const hr = now.getHours();
      const greet = hr < 11 ? '早上好' : (hr < 14 ? '中午好' : (hr < 18 ? '下午好' : '晚上好'));
      const week = ['日', '一', '二', '三', '四', '五', '六'][now.getDay()];
      const datePart = `${now.getMonth() + 1}月${now.getDate()}日，星期${week}`;
      let todoPart;
      if (pending > 0) {
        const firstTitle = String(pendingTasks[0].title || pendingTasks[0].text || '').trim();
        const shortTitle = firstTitle.length > 14 ? `${firstTitle.slice(0, 14)}…` : firstTitle;
        todoPart = pending === 1 && shortTitle
          ? `今天有1项待办任务：${shortTitle}。`
          : `今天还有${pending}项待办任务${shortTitle ? `，第一项是${shortTitle}` : ''}。`;
      } else {
        todoPart = '今天暂无待办任务，轻松安排自己的一天吧。';
      }
      const fullMsg = `${greet}！今天是${datePart}。${tempPhrase}${aqiPhrase}。${todoPart}祝你工作顺利，心情愉快。`
        .replace(/[。.]{2,}/g, '。');

      // 使用「设置 → 提醒 → 胶囊声音播报」里的中文播报音色（Edge-TTS），与胶囊所有通知语音绑定
      let played = false;
      try {
        let ttsRes = null;
        if (typeof window.__capsuleBroadcast === 'function') {
          ttsRes = await window.__capsuleBroadcast(fullMsg, 'zh');
        } else if (window.islandAPI.studyTtsSpeak) {
          let tts = null;
          try {
            const st = await window.islandAPI.studySyncLoad();
            if (st && st.tts) tts = st.tts;
          } catch {}
          ttsRes = await window.islandAPI.studyTtsSpeak({ text: fullMsg, lang: 'zh', tts });
        }
        if (ttsRes && ttsRes.ok && ttsRes.audioDataUrl) {
          showHudToast({ icon: '🗣️', title: '正在播报今日早安简报（跟随中文播报音色）', duration: 3000, force: true });
          played = await playBriefingAudio(ttsRes.audioDataUrl);
          briefingAudio = null;
        }
      } catch {}
      if (played) return;

      // 兜底：Edge-TTS 不可用时退回系统离线语音
      const res = await window.islandAPI.speakText(fullMsg);
      if (res && res.stopped) {
        showHudToast({ icon: '🔇', title: '已停止语音播报', duration: 1600, force: true });
      } else {
        showHudToast({ icon: '🗣️', title: '正在播报今日简报（再次点击停止）', duration: 3000, force: true });
      }
    }
    window.__runMorningBriefing = runMorningBriefing;

    let eyeRestTimer = null;
    function startEyeRest20() {
      if (eyeRestTimer) clearInterval(eyeRestTimer);
      let left = 20;
      if (state.expanded && toolSubDrawer && toolDrawerBody) {
        openToolDrawer('👀 20-20-20 护眼远眺', (body) => {
          body.innerHTML = `
            <div class="eye-rest-box">
              <div class="eye-rest-top">
                <span id="eyeRestSec" class="eye-rest-num">20</span>
                <div class="eye-rest-info">
                  <div class="eye-rest-title">请远眺 6 米外景物</div>
                  <div class="eye-rest-sub">放松眼部睫状肌，结束后自动提示</div>
                </div>
                <button id="btnStopEyeRest" type="button" class="chip-subtle-btn">结束</button>
              </div>
              <div class="eye-rest-track"><div id="eyeRestFill" class="eye-rest-fill" style="width:100%"></div></div>
            </div>
          `;
          const secEl = body.querySelector('#eyeRestSec');
          const fillEl = body.querySelector('#eyeRestFill');
          body.querySelector('#btnStopEyeRest').addEventListener('click', () => {
            if (eyeRestTimer) { clearInterval(eyeRestTimer); eyeRestTimer = null; }
            if (toolSubDrawer) toolSubDrawer.classList.add('hidden');
          });
          eyeRestTimer = setInterval(() => {
            left -= 1;
            if (secEl) secEl.textContent = String(Math.max(0, left));
            if (fillEl) fillEl.style.width = `${Math.max(0, (left / 20) * 100)}%`;
            if (left <= 0) {
              clearInterval(eyeRestTimer);
              eyeRestTimer = null;
              playChime();
              if (toolSubDrawer) toolSubDrawer.classList.add('hidden');
              showHudToast({ icon: '✨', title: '20 秒远眺完成，欢迎回归工作', duration: 2800, force: true });
            }
          }, 1000);
        });
      } else {
        showHudToast({ icon: '👀', title: `护眼远眺倒计时 · 还有 ${left} 秒`, duration: 2200, force: true });
        eyeRestTimer = setInterval(() => {
          left -= 1;
          if (left <= 0) {
            clearInterval(eyeRestTimer);
            eyeRestTimer = null;
            playChime();
            showHudToast({ icon: '✨', title: '20 秒远眺完成，欢迎回归工作', duration: 2600, force: true });
          }
        }, 1000);
      }
    }

    // 6a. Daily Micro-Habit Rings (39)
    const habitTargets = { water: 8, sport: 1, read: 1 };
    function getTodayHabits() {
      const k = ctx.getDateKey();
      if (!state.habits || typeof state.habits !== 'object') state.habits = {};
      if (!state.habits[k]) state.habits[k] = { water: 0, sport: 0, read: 0 };
      return state.habits[k];
    }
    function renderHabits() {
      const h = getTodayHabits();
      ['water', 'sport', 'read'].forEach((key) => {
        const cap = key.charAt(0).toUpperCase() + key.slice(1);
        const valEl = document.getElementById(`habitVal${cap}`);
        const btn = document.querySelector(`.habit-ring-btn[data-habit="${key}"]`);
        const cur = Number(h[key]) || 0;
        const max = habitTargets[key];
        if (valEl) valEl.textContent = `${cur}/${max}`;
        if (btn) btn.classList.toggle('done', cur >= max);
      });
    }
    document.querySelectorAll('.habit-ring-btn[data-habit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.habit;
        const h = getTodayHabits();
        const max = habitTargets[key];
        h[key] = (Number(h[key]) || 0) >= max ? 0 : (Number(h[key]) || 0) + 1;
        saveAll();
        renderHabits();
      });
    });
    renderHabits();

    // 6b. Multi-City World Clock on Header Time Hover (50)
    const clockTimeEl = document.getElementById('clockTime');
    const worldClockPopover = document.getElementById('worldClockPopover');
    if (clockTimeEl && worldClockPopover) {
      const updateWorldClocks = () => {
        const now = new Date();
        const fmt = (tz) => new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz }).format(now);
        worldClockPopover.innerHTML = `<span>🇯🇵 东京 ${fmt('Asia/Tokyo')}</span><span>🇬🇧 伦敦 ${fmt('Europe/London')}</span><span>🇺🇸 纽约 ${fmt('America/New_York')}</span>`;
      };
      clockTimeEl.addEventListener('mouseenter', () => {
        updateWorldClocks();
        worldClockPopover.classList.remove('hidden');
      });
      clockTimeEl.addEventListener('mouseleave', () => worldClockPopover.classList.add('hidden'));
    }

    // 6c. Lunar / Statutory Rest & Makeup Workday Badges on Calendar (7)
    const STATUTORY_REST = new Set([
      '2026-12-25', '2027-01-01', '2027-01-02', '2027-01-03',
      '2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11',
      '2027-04-05', '2027-05-01', '2027-05-02', '2027-05-03', '2027-06-09', '2027-09-15', '2027-10-01', '2027-10-02', '2027-10-03'
    ]);
    const STATUTORY_WORK = new Set(['2027-02-14', '2027-04-25', '2027-05-08', '2027-09-26', '2027-10-09']);
    const dpDaysGrid = document.getElementById('dpDaysGrid');
    const dpMonthLabel = document.getElementById('dpMonthLabel');
    if (dpDaysGrid && dpMonthLabel) {
      const calObs = new MutationObserver(() => {
        const m = (dpMonthLabel.textContent || '').match(/(\d{4})年(\d{1,2})月/);
        if (!m) return;
        const y = m[1];
        const mo = String(m[2]).padStart(2, '0');
        dpDaysGrid.querySelectorAll('.dp-day').forEach((btn) => {
          if (btn.querySelector('.dp-badge-rest, .dp-badge-work')) return;
          const dNum = parseInt(btn.textContent, 10);
          if (!dNum) return;
          const key = `${y}-${mo}-${String(dNum).padStart(2, '0')}`;
          if (STATUTORY_REST.has(key)) {
            const s = document.createElement('span'); s.className = 'dp-badge-rest'; s.textContent = '休'; btn.appendChild(s);
          } else if (STATUTORY_WORK.has(key)) {
            const s = document.createElement('span'); s.className = 'dp-badge-work'; s.textContent = '班'; btn.appendChild(s);
          }
        });
      });
      calObs.observe(dpDaysGrid, { childList: true });
    }

    // 6d. Pomodoro Stopwatch Mode Toggle (26) + Custom Minutes on Display Click (25)
    const timerLabelEl = document.getElementById('btnTimerModeToggle') || document.querySelector('#pageLive .timer-col-left .mini-label');
    const timerDisplayEl = document.getElementById('timerDisplay');
    const timerToggleBtnEl = document.getElementById('timerToggleBtn');
    const timerResetBtnEl = document.getElementById('timerResetBtn');
    let isStopwatchMode = false;
    let swRunning = false;
    let swInterval = null;
    let swSec = 0;

    function formatSw(sec) {
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      return `${mm}:${ss}`;
    }

    function stopStopwatchInterval() {
      if (swInterval) {
        clearInterval(swInterval);
        swInterval = null;
      }
      swRunning = false;
    }

    function startStopwatchInterval() {
      stopStopwatchInterval();
      swRunning = true;
      if (timerToggleBtnEl) timerToggleBtnEl.textContent = '暂停';
      swInterval = setInterval(() => {
        swSec += 1;
        if (timerDisplayEl) timerDisplayEl.textContent = formatSw(swSec);
      }, 1000);
    }

    if (timerToggleBtnEl) {
      timerToggleBtnEl.addEventListener('click', (e) => {
        if (!isStopwatchMode) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        if (swRunning) {
          stopStopwatchInterval();
          timerToggleBtnEl.textContent = '继续';
        } else {
          startStopwatchInterval();
        }
      }, true);
    }
    if (timerResetBtnEl) {
      timerResetBtnEl.addEventListener('click', (e) => {
        if (!isStopwatchMode) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        stopStopwatchInterval();
        swSec = 0;
        if (timerDisplayEl) timerDisplayEl.textContent = '00:00';
        if (timerToggleBtnEl) timerToggleBtnEl.textContent = '开始';
      }, true);
    }

    if (timerLabelEl && timerDisplayEl) {
      timerLabelEl.addEventListener('click', (e) => {
        e.stopPropagation();
        isStopwatchMode = !isStopwatchMode;
        stopStopwatchInterval();
        swSec = 0;
        if (isStopwatchMode) {
          timerLabelEl.textContent = '⏱ 正计时秒表 ⇄';
          timerDisplayEl.textContent = '00:00';
          startStopwatchInterval();
          showHudToast({ icon: '⏱️', title: '已切换为正计时秒表', duration: 1800, force: true });
        } else {
          timerLabelEl.textContent = '番茄专注 ⇄';
          const mins = Math.max(1, Math.round((state.timerTotal || 1500) / 60));
          timerDisplayEl.textContent = `${String(mins).padStart(2, '0')}:00`;
          if (timerToggleBtnEl) timerToggleBtnEl.textContent = '开始';
          showHudToast({ icon: '🍅', title: '已切回番茄专注倒计时', duration: 1800, force: true });
        }
      });
    }

    // 6e. Settings: Work/Leisure Presets (45), Scene Auto (44), Custom Sound (47), Shelf Auto-Clean (55)
    const btnPresetWork = document.getElementById('btnPresetWork');
    const btnPresetLeisure = document.getElementById('btnPresetLeisure');
    const chkSceneAuto = document.getElementById('chkSceneAuto');
    const btnPickSound = document.getElementById('btnPickSound');
    const btnResetSound = document.getElementById('btnResetSound');
    const customSoundLabel = document.getElementById('customSoundLabel');
    const shelfCleanSeg = document.getElementById('shelfCleanSeg');

    if (btnPresetWork) {
      btnPresetWork.addEventListener('click', () => {
        state.settings.theme = 'dark';
        state.settings.pillMode = 'todo';
        if (ctx.applyTheme) ctx.applyTheme('dark');
        saveAll();
        renderPill();
        showHudToast({ icon: '💼', title: '已切换为「工作专注态」（保持当前胶囊长度）', duration: 2000, force: true });
      });
    }
    if (btnPresetLeisure) {
      btnPresetLeisure.addEventListener('click', () => {
        state.settings.theme = 'light';
        state.settings.pillMode = 'music';
        if (ctx.applyTheme) ctx.applyTheme('light');
        saveAll();
        renderPill();
        showHudToast({ icon: '🎵', title: '已切换为「休闲听歌态」（保持当前胶囊长度）', duration: 2000, force: true });
      });
    }
    if (chkSceneAuto) {
      chkSceneAuto.checked = Boolean(state.settings.sceneAuto);
      chkSceneAuto.addEventListener('change', () => {
        state.settings.sceneAuto = chkSceneAuto.checked;
        saveAll();
      });
    }
    const DEFAULT_SOUNDS = { message: 'wechat', weather: 'weather', device: 'device', remind: 'chime', alert: 'radar' };
    const SOUND_NAMES = {
      chime: '清脆和弦', wechat: '轻灵水滴', weather: '天气警报',
      device: '设备叮咚', bell: '禅意铃声', radar: '雷达提示', mute: '静音'
    };
    const SCENE_NAMES = {
      message: '消息通知', weather: '天气预警', device: '设备插拔', remind: '日程提醒', alert: '异常预警'
    };
    if (!state.settings.soundProfiles || typeof state.settings.soundProfiles !== 'object') {
      state.settings.soundProfiles = { ...DEFAULT_SOUNDS };
    }
    let activeSoundScene = 'message';
    const soundSceneRow = document.getElementById('soundSceneRow');
    const soundPresetRow = document.getElementById('soundPresetRow');
    const btnTestSound = document.getElementById('btnTestSound');

    const syncSoundUI = () => {
      const curVal = state.settings.soundProfiles[activeSoundScene] || DEFAULT_SOUNDS[activeSoundScene] || 'chime';
      if (soundSceneRow) {
        soundSceneRow.querySelectorAll('.v3-tab-pill').forEach((b) => {
          b.classList.toggle('active', b.dataset.sscene === activeSoundScene);
        });
      }
      if (soundPresetRow) {
        soundPresetRow.querySelectorAll('.sound-preset-pill').forEach((b) => {
          b.classList.toggle('active', b.dataset.spreset === curVal);
        });
      }
      if (customSoundLabel) {
        const scName = SCENE_NAMES[activeSoundScene] || activeSoundScene;
        if (String(curVal).startsWith('file:')) {
          const base = String(curVal).slice(5).split(/[\\/]/).pop();
          customSoundLabel.textContent = `${scName} · 本地音效：${base}`;
        } else {
          customSoundLabel.textContent = `${scName} · 当前：${SOUND_NAMES[curVal] || curVal}`;
        }
      }
    };
    syncSoundUI();

    if (soundSceneRow) {
      soundSceneRow.querySelectorAll('.v3-tab-pill').forEach((b) => {
        b.addEventListener('click', () => {
          activeSoundScene = b.dataset.sscene || 'message';
          syncSoundUI();
        });
      });
    }
    if (soundPresetRow) {
      soundPresetRow.querySelectorAll('.sound-preset-pill').forEach((b) => {
        b.addEventListener('click', () => {
          const preset = b.dataset.spreset || 'chime';
          state.settings.soundProfiles[activeSoundScene] = preset;
          saveAll();
          syncSoundUI();
          playChime(activeSoundScene);
        });
      });
    }
    if (btnTestSound) {
      btnTestSound.addEventListener('click', () => {
        playChime(activeSoundScene);
      });
    }
    if (btnPickSound) {
      btnPickSound.addEventListener('click', async () => {
        const p = await window.islandAPI.pickSoundFile();
        if (p) {
          state.settings.soundProfiles[activeSoundScene] = `file:${p}`;
          saveAll();
          syncSoundUI();
          playChime(activeSoundScene);
        }
      });
    }
    if (btnResetSound) {
      btnResetSound.addEventListener('click', () => {
        state.settings.soundProfiles = { ...DEFAULT_SOUNDS };
        state.settings.customSoundPath = '';
        state.settings.alertSoundVolume = 80;
        if (alertSoundVolSlider) alertSoundVolSlider.value = '80';
        if (alertSoundVolVal) alertSoundVolVal.textContent = '80';
        saveAll();
        syncSoundUI();
        playChime(activeSoundScene);
      });
    }
    const alertSoundVolSlider = document.getElementById('alertSoundVolSlider');
    const alertSoundVolVal = document.getElementById('alertSoundVolVal');
    if (typeof state.settings.alertSoundVolume !== 'number') state.settings.alertSoundVolume = 80;
    if (alertSoundVolSlider) {
      alertSoundVolSlider.value = String(state.settings.alertSoundVolume);
      if (alertSoundVolVal) alertSoundVolVal.textContent = String(state.settings.alertSoundVolume);
      alertSoundVolSlider.addEventListener('input', () => {
        const v = Math.max(0, Math.min(100, Number(alertSoundVolSlider.value) || 0));
        state.settings.alertSoundVolume = v;
        if (alertSoundVolVal) alertSoundVolVal.textContent = String(v);
      });
      alertSoundVolSlider.addEventListener('change', () => {
        saveAll();
        playChime(activeSoundScene);
      });
    }

    // UI Interaction Feedback Sounds (Click / Toggle / Slider / Page Swipe)
    const DEFAULT_UI_SOUNDS = { click: 'tap', toggle: 'pop', slide: 'tick', page: 'whoosh' };
    const UI_SOUND_NAMES = {
      tap: '轻脆微点', pop: '气泡轻弹', tick: '表冠刻度',
      whoosh: '轻风切页', mech: '机械键轴', drop: '清润水珠', mute: '静音'
    };
    const UI_SCENE_NAMES = {
      click: '点击按钮', toggle: '开关切换', slide: '滑条拖动', page: '切换页面'
    };
    if (typeof state.settings.uiSfxEnabled !== 'boolean') {
      state.settings.uiSfxEnabled = true;
    }
    if (!state.settings.uiSfxProfiles || typeof state.settings.uiSfxProfiles !== 'object') {
      state.settings.uiSfxProfiles = { ...DEFAULT_UI_SOUNDS };
    }
    let activeUiSfxScene = 'click';
    const chkUiSfx = document.getElementById('chkUiSfx');
    const uiSfxSceneRow = document.getElementById('uiSfxSceneRow');
    const uiSfxPresetRow = document.getElementById('uiSfxPresetRow');
    const uiSfxLabel = document.getElementById('uiSfxLabel');
    const btnTestUiSfx = document.getElementById('btnTestUiSfx');
    const btnPickUiSfx = document.getElementById('btnPickUiSfx');
    const btnResetUiSfx = document.getElementById('btnResetUiSfx');

    const syncUiSfxUI = () => {
      if (chkUiSfx) chkUiSfx.checked = state.settings.uiSfxEnabled !== false;
      const curVal = state.settings.uiSfxProfiles[activeUiSfxScene] || DEFAULT_UI_SOUNDS[activeUiSfxScene] || 'tap';
      if (uiSfxSceneRow) {
        uiSfxSceneRow.querySelectorAll('.v3-tab-pill').forEach((b) => {
          b.classList.toggle('active', b.dataset.uscene === activeUiSfxScene);
        });
      }
      if (uiSfxPresetRow) {
        uiSfxPresetRow.querySelectorAll('.sound-preset-pill').forEach((b) => {
          b.classList.toggle('active', b.dataset.upreset === curVal);
        });
      }
      if (uiSfxLabel) {
        const scName = UI_SCENE_NAMES[activeUiSfxScene] || activeUiSfxScene;
        if (String(curVal).startsWith('file:')) {
          const base = String(curVal).slice(5).split(/[\\/]/).pop();
          uiSfxLabel.textContent = `${scName} · 本地音效：${base}`;
        } else {
          uiSfxLabel.textContent = `${scName} · 当前：${UI_SOUND_NAMES[curVal] || curVal}`;
        }
      }
    };
    syncUiSfxUI();

    if (chkUiSfx) {
      chkUiSfx.addEventListener('change', () => {
        state.settings.uiSfxEnabled = chkUiSfx.checked;
        saveAll();
      });
    }
    if (uiSfxSceneRow) {
      uiSfxSceneRow.querySelectorAll('.v3-tab-pill').forEach((b) => {
        b.addEventListener('click', () => {
          activeUiSfxScene = b.dataset.uscene || 'click';
          syncUiSfxUI();
        });
      });
    }
    if (uiSfxPresetRow) {
      uiSfxPresetRow.querySelectorAll('.sound-preset-pill').forEach((b) => {
        b.addEventListener('click', () => {
          state.settings.uiSfxProfiles[activeUiSfxScene] = b.dataset.upreset || 'tap';
          saveAll();
          syncUiSfxUI();
          if (ctx.playUiSfx) ctx.playUiSfx(activeUiSfxScene, { preview: true });
        });
      });
    }
    if (btnTestUiSfx) {
      btnTestUiSfx.addEventListener('click', () => {
        if (ctx.playUiSfx) ctx.playUiSfx(activeUiSfxScene, { preview: true });
      });
    }
    if (btnPickUiSfx) {
      btnPickUiSfx.addEventListener('click', async () => {
        const p = await window.islandAPI.pickSoundFile();
        if (p) {
          state.settings.uiSfxProfiles[activeUiSfxScene] = `file:${p}`;
          saveAll();
          syncUiSfxUI();
          if (ctx.playUiSfx) ctx.playUiSfx(activeUiSfxScene, { preview: true });
        }
      });
    }
    if (btnResetUiSfx) {
      btnResetUiSfx.addEventListener('click', () => {
        state.settings.uiSfxEnabled = true;
        state.settings.uiSfxProfiles = { ...DEFAULT_UI_SOUNDS };
        state.settings.uiSfxVolume = 75;
        if (uiSfxVolSlider) uiSfxVolSlider.value = '75';
        if (uiSfxVolVal) uiSfxVolVal.textContent = '75';
        saveAll();
        syncUiSfxUI();
        if (ctx.playUiSfx) ctx.playUiSfx(activeUiSfxScene, { preview: true });
      });
    }
    const uiSfxVolSlider = document.getElementById('uiSfxVolSlider');
    const uiSfxVolVal = document.getElementById('uiSfxVolVal');
    if (typeof state.settings.uiSfxVolume !== 'number') state.settings.uiSfxVolume = 75;
    if (uiSfxVolSlider) {
      uiSfxVolSlider.value = String(state.settings.uiSfxVolume);
      if (uiSfxVolVal) uiSfxVolVal.textContent = String(state.settings.uiSfxVolume);
      uiSfxVolSlider.addEventListener('input', () => {
        const v = Math.max(0, Math.min(100, Number(uiSfxVolSlider.value) || 0));
        state.settings.uiSfxVolume = v;
        if (uiSfxVolVal) uiSfxVolVal.textContent = String(v);
      });
      uiSfxVolSlider.addEventListener('change', () => {
        saveAll();
        if (ctx.playUiSfx) ctx.playUiSfx(activeUiSfxScene, { preview: true });
      });
    }
    if (shelfCleanSeg) {
      const curDays = Number(state.settings.shelfAutoCleanDays) || 0;
      shelfCleanSeg.querySelectorAll('.seg-btn').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.days) === curDays);
        b.addEventListener('click', () => {
          state.settings.shelfAutoCleanDays = Number(b.dataset.days) || 0;
          shelfCleanSeg.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', x === b));
          saveAll();
        });
      });
    }

    // 6f. Smart Listeners: BT Low Battery (35), Chat Unread (56), Scene Auto (44), Anti-Distraction (27), Album Ambient Glow (23)
    let lastBtAlertKey = '';
    let prevChatUnread = 0;
    let prevFlashSeq = null;
    let lastFlashToastAt = 0;
    let lastDistractAt = 0;
    let autoMeetingPrivacyOn = false;
    const mediaArtImg = document.getElementById('mediaArtImg');
    let lastAmbientSrc = '';

    // ---- 通知来源应用名 / 图标映射（AUMID → 中文应用名）----
    const NOTIFY_APP_MAP = [
      [/wxwork|wecom|wework/i, '企业微信'],
      [/wechat|weixin/i, '微信'],
      [/dingtalk/i, '钉钉'],
      [/feishu|lark/i, '飞书'],
      [/telegram/i, 'Telegram'],
      [/slack/i, 'Slack'],
      [/tencent[.\-]?qq|qqnt|tencenttim|^qq[.!]/i, 'QQ'],
      [/workbuddy/i, 'WorkBuddy'],
      [/defender|securitycenter/i, 'Windows 安全中心'],
      [/screenclip|screensketch/i, '截图工具'],
      [/msedge|microsoftedge/i, 'Microsoft Edge'],
      [/storepurchase|windowsstore|microsoftstore/i, 'Microsoft Store'],
      [/outlook/i, 'Outlook'],
      [/microsoft\.todos/i, 'Microsoft To Do'],
      [/windows\.photos|microsoft\.photos/i, '照片'],
      [/windowscalculator/i, '计算器'],
      [/windowsalarms|clockapp/i, '时钟'],
      [/zunemusic|mediaplayer/i, '媒体播放器'],
      [/spotify/i, 'Spotify'],
      [/windows\.search/i, 'Windows 搜索'],
      [/immersivecontrolpanel|systemsettings/i, 'Windows 设置']
    ];
    function resolveNotifyApp(aumid) {
      const raw = String(aumid || '').trim();
      if (!raw) return '系统通知';
      for (const [re, name] of NOTIFY_APP_MAP) {
        if (re.test(raw)) return name;
      }
      let s = raw.split('!')[0].split('_')[0].replace(/\.exe$/i, '');
      const segs = s.split(/[.\\]/).filter(Boolean);
      const last = segs[segs.length - 1] || s;
      return last || '系统通知';
    }
    function notifyAppIcon(appName) {
      if (/企业微信|WXWork/i.test(appName)) return '🏢';
      if (/微信|Weixin|WeChat/i.test(appName)) return '💬';
      if (/QQ|TIM/i.test(appName)) return '🐧';
      if (/钉钉|DingTalk/i.test(appName)) return '💼';
      if (/飞书|Feishu|Lark/i.test(appName)) return '🐦';
      if (/WorkBuddy/i.test(appName)) return '🤖';
      if (/安全中心|Defender/i.test(appName)) return '🛡️';
      if (/Edge|Chrome|浏览器/i.test(appName)) return '🌐';
      if (/Store|商店/i.test(appName)) return '🧩';
      if (/Outlook|邮件/i.test(appName)) return '📧';
      if (/Telegram/i.test(appName)) return '✈️';
      return '🔔';
    }
    const normNotifyApp = (s) => String(s || '').toLowerCase().replace(/[\s._\-()（）]/g, '');
    const NOTIFY_APP_ALIAS = { weixin: '微信', wechat: '微信', wxwork: '企业微信', wecom: '企业微信', dingtalk: '钉钉', feishu: '飞书', lark: '飞书', qq: 'qq', tim: 'qq' };
    function notifyAppMatches(a, b) {
      const x = normNotifyApp(a);
      const y = normNotifyApp(b);
      if (!x || !y) return false;
      const ax = NOTIFY_APP_ALIAS[x] || x;
      const ay = NOTIFY_APP_ALIAS[y] || y;
      return ax === ay || ax.includes(ay) || ay.includes(ax);
    }
    // 最近一次带详情的通知（用于任务栏闪烁路径去重、以及补充内容）
    let lastNotifyDetail = { appName: '', title: '', text: '', line: '', at: 0 };

    // Multi-app chat notification aggregator (centered single / split-column when 2+ chat apps notify together)
    if (!window.__activeChatAlerts) window.__activeChatAlerts = new Map();
    const pushChatNotification = (rawAppName, customText = '', customBody = '') => {
      const nowTs = Date.now();
      const appName = String(rawAppName || '新消息').trim();
      // Per-app notification switch: skip apps the user turned off in Settings → 通知
      if (typeof window.__notifyGate === 'function' && !window.__notifyGate(appName)) return;
      const icon = notifyAppIcon(appName);
      for (const [k, v] of window.__activeChatAlerts.entries()) {
        if (v.expiresAt <= nowTs) window.__activeChatAlerts.delete(k);
      }
      window.__activeChatAlerts.set(appName, {
        icon,
        appName,
        text: customText || `${appName} 新消息`,
        body: customBody || '',
        expiresAt: nowTs + 6500
      });
      const activeList = Array.from(window.__activeChatAlerts.values());
      if (activeList.length >= 2) {
        showHudToast({
          icon: '💌',
          multiItems: activeList.slice(-3).map((a) => ({ icon: a.icon, text: a.body ? `${a.text} · ${a.body}` : a.text })),
          duration: 4600,
          force: true,
          pulseKind: 'message'
        });
      } else {
        const only = activeList[0];
        showHudToast({
          icon: only.icon,
          title: customText || `${only.appName} 收到新消息`,
          value: customBody || '',
          duration: 4400,
          force: true,
          pulseKind: 'message'
        });
      }
    };

    window.islandAPI.onSystemUpdate((data) => {
      if (!data) return;
      // BT Low Battery (35)
      if (data.btLow && data.btLow.name && data.btLow.percent <= 20) {
        const k = `${data.btLow.name}-${data.btLow.percent}`;
        if (lastBtAlertKey !== k) {
          lastBtAlertKey = k;
          showHudToast({ icon: '🎧', title: `${data.btLow.name} 电量低`, value: `${data.btLow.percent}%`, duration: 3500 });
        }
      }
      // Taskbar Orange Flash Detection (HSHELL_FLASH — catches WeChat 4.x / Weixin, QQ, Feishu, DingTalk!)
      if (typeof data.flashSeq === 'number') {
        if (prevFlashSeq !== null && data.flashSeq > prevFlashSeq && Date.now() - lastFlashToastAt > 1200) {
          lastFlashToastAt = Date.now();
          const appName = data.flashApp || '新消息';
          // 3.5 秒内已经弹过带内容详情的同一条通知，就不再重复弹「收到新消息」
          const dup = lastNotifyDetail.at && Date.now() - lastNotifyDetail.at < 3500 && notifyAppMatches(lastNotifyDetail.appName, appName);
          if (!dup) pushChatNotification(appName, lastNotifyDetail.at && Date.now() - lastNotifyDetail.at < 10000 && notifyAppMatches(lastNotifyDetail.appName, appName) ? `${appName} · ${lastNotifyDetail.title || '新消息'}` : '', lastNotifyDetail.at && Date.now() - lastNotifyDetail.at < 10000 && notifyAppMatches(lastNotifyDetail.appName, appName) ? lastNotifyDetail.text : '');
        }
        prevFlashSeq = data.flashSeq;
      }
      // Chat Unread Subtle Toast & Edge Pulse (56)
      if (typeof data.chatUnread === 'number') {
        if (data.chatUnread > prevChatUnread) {
          pushChatNotification('聊天软件', `新消息 (${data.chatUnread})`);
        }
        prevChatUnread = data.chatUnread;
      }
      // Scene Automation (44) & Pomodoro Anti-Distraction (27)
      const fg = String(data.fgTitle || '');
      if (state.settings.sceneAuto && fg) {
        const inMeeting = /腾讯会议|Zoom|Teams|飞书会议|钉钉会议/i.test(fg);
        if (inMeeting && !autoMeetingPrivacyOn && !state.settings.privacyBlur) {
          autoMeetingPrivacyOn = true;
          state.settings.privacyBlur = true;
          renderPill();
        } else if (!inMeeting && autoMeetingPrivacyOn) {
          autoMeetingPrivacyOn = false;
          state.settings.privacyBlur = false;
          renderPill();
        }
        if (state.timerRunning && /哔哩哔哩|bilibili|抖音|微博|虎牙|斗鱼/i.test(fg) && Date.now() - lastDistractAt > 90000) {
          lastDistractAt = Date.now();
          showHudToast({ icon: '🎯', title: '番茄专注中，回来继续冲~', duration: 2800 });
        }
      }
      // Album Cover Ambient Edge Glow (23)
      const isPlaying = data.media && data.media.status === 'Playing';
      if (isPlaying && mediaArtImg && mediaArtImg.src && mediaArtImg.src !== lastAmbientSrc) {
        lastAmbientSrc = mediaArtImg.src;
        try {
          const c = document.createElement('canvas');
          c.width = 4; c.height = 4;
          const g = c.getContext('2d');
          g.drawImage(mediaArtImg, 0, 0, 4, 4);
          const px = g.getImageData(2, 2, 1, 1).data;
          island.style.setProperty('--ambient-rgb', `${px[0]}, ${px[1]}, ${px[2]}`);
          island.style.boxShadow = `0 6px 22px rgba(${px[0]}, ${px[1]}, ${px[2]}, 0.24), var(--shadow-main)`;
        } catch {}
      } else if (!isPlaying && lastAmbientSrc) {
        lastAmbientSrc = '';
        island.style.boxShadow = '';
      }
    });

    // Windows Real-Time Notification Watcher（带来源应用 + 标题 + 正文的详细通知）
    if (window.islandAPI.onNotificationReceived) {
      window.islandAPI.onNotificationReceived((data) => {
        const info = data && typeof data === 'object' ? data : {};
        const aumid = String(info.aumid || info.app || '');
        const title = String(info.title || '').trim();
        const text = String(info.text || '').trim();
        // 兼容旧版主进程：没有详情时仍按系统通知开关处理
        if (!aumid && !title && !text) {
          if (typeof window.__notifySystemGate === 'function' && !window.__notifySystemGate()) return;
          playChime('message');
          if (window.__cowMascotReact) window.__cowMascotReact('shock', '来消息啦！', 'anim-shake', 3600);
          showHudToast({ icon: '💌', title: '收到新消息通知', duration: 2600, force: true, pulseKind: 'message' });
          return;
        }
        const appName = resolveNotifyApp(aumid);
        const isChat = /微信|企业微信|QQ|钉钉|飞书|Telegram|Slack/i.test(appName);
        const line = [title, text].filter(Boolean).join(' · ');
        if (isChat) {
          const head = title ? `${appName} · ${title}` : `${appName} 收到新消息`;
          lastNotifyDetail = { appName, title, text, line, at: Date.now() };
          playChime('message');
          if (window.__cowMascotReact) window.__cowMascotReact('shock', '来消息啦！', 'anim-shake', 3600);
          pushChatNotification(appName, head, text);
          return;
        }
        // 非聊天类（WorkBuddy / 安全中心 / 商店 / 截图工具等）：走系统通知开关 + 单应用开关
        if (typeof window.__notifySystemGate === 'function' && !window.__notifySystemGate()) return;
        if (typeof window.__notifyGate === 'function' && !window.__notifyGate(appName)) return;
        lastNotifyDetail = { appName, title, text, line, at: Date.now() };
        playChime('message');
        if (window.__cowMascotReact) window.__cowMascotReact('shock', `${appName} 新消息`, 'anim-shake', 3600);
        showHudToast({
          icon: notifyAppIcon(appName),
          title: title ? `${appName} · ${title}` : `${appName} 通知`,
          value: text,
          duration: 4600,
          force: true,
          pulseKind: 'message'
        });
      });
    }

    // =====================================================================
    // PAGE 1: FULL-BODY TRANSPARENT 草地牛 IP MASCOT CONTROLLER
    // =====================================================================
    const cowStage = document.getElementById('cowMascotStage');
    const cowSprite = document.getElementById('cowSprite');
    const cowBubble = document.getElementById('cowBubble');
    const taskHeroViewEl = document.getElementById('taskHeroView');
    const chkCowMascot = document.getElementById('chkCowMascot');

    if (cowStage && cowSprite) {
      const COW_POSES = [
        { key: 'cool',   file: 'assets/cow/cool.png',   anim: 'anim-idle',  bubble: '小意思~' },
        { key: 'yeah',   file: 'assets/cow/yeah.png',   anim: 'anim-jump',  bubble: '耶！冲呀' },
        { key: 'heart',  file: 'assets/cow/heart.png',  anim: 'anim-pop',   bubble: '比心~' },
        { key: 'laugh',  file: 'assets/cow/laugh.png',  anim: 'anim-jump',  bubble: '哈哈哈哈' },
        { key: 'strut',  file: 'assets/cow/strut.png',  anim: 'anim-idle',  bubble: '拽起来了' },
        { key: 'sing',   file: 'assets/cow/sing.png',   anim: 'anim-sing',  bubble: '哞哞哞♪' },
        { key: 'work',   file: 'assets/cow/work.png',   anim: 'anim-idle',  bubble: '努力搬砖' },
        { key: 'coffee', file: 'assets/cow/coffee.png', anim: 'anim-idle',  bubble: '喝口咖啡' },
        { key: 'salute', file: 'assets/cow/salute.png', anim: 'anim-pop',   bubble: '收到！' },
        { key: 'shock',  file: 'assets/cow/shock.png',  anim: 'anim-shake', bubble: '啥情况?!' },
        { key: 'sit',    file: 'assets/cow/sit.png',    anim: 'anim-idle',  bubble: '歇会儿~' },
        { key: 'sleep',  file: 'assets/cow/sleep.png',  anim: 'anim-idle',  bubble: '打个盹~' }
      ];
      let currentCowKey = 'cool';
      let cowPoseIdx = 0;
      let cowLockUntil = 0;
      let cowBubbleTimer = null;

      if (typeof state.settings.showCowMascot !== 'boolean') {
        state.settings.showCowMascot = true;
      }
      if (typeof state.settings.cowScale !== 'number') state.settings.cowScale = 120;
      if (typeof state.settings.cowOffsetX !== 'number') state.settings.cowOffsetX = 0;
      if (typeof state.settings.cowOffsetY !== 'number') state.settings.cowOffsetY = 12;
      if (!state.settings.cowDefaultPose) state.settings.cowDefaultPose = 'coffee';

      const cowScaleSlider = document.getElementById('cowScaleSlider');
      const cowScaleVal = document.getElementById('cowScaleVal');
      const cowOffsetVal = document.getElementById('cowOffsetVal');
      const btnCowLeft = document.getElementById('btnCowLeft');
      const btnCowRight = document.getElementById('btnCowRight');
      const btnCowUp = document.getElementById('btnCowUp');
      const btnCowDown = document.getElementById('btnCowDown');
      const btnCowPosReset = document.getElementById('btnCowPosReset');
      const cowDefaultPoseRow = document.getElementById('cowDefaultPoseRow');

      const applyCowTransform = () => {
        const sc = Math.max(60, Math.min(150, Number(state.settings.cowScale) || 100));
        const ox = Math.max(-45, Math.min(45, Number(state.settings.cowOffsetX) || 0));
        const oy = Math.max(-30, Math.min(30, Number(state.settings.cowOffsetY) || 0));
        cowStage.style.setProperty('--cow-scale', String(sc / 100));
        cowStage.style.setProperty('--cow-x', `${ox}px`);
        cowStage.style.setProperty('--cow-y', `${oy}px`);
        if (cowScaleSlider) cowScaleSlider.value = String(sc);
        if (cowScaleVal) cowScaleVal.textContent = String(sc);
        if (cowOffsetVal) cowOffsetVal.textContent = `X:${ox} Y:${oy}`;
      };

      const syncCowVisibility = () => {
        const show = state.settings.showCowMascot !== false;
        cowStage.classList.toggle('hidden', !show);
        if (taskHeroViewEl) taskHeroViewEl.classList.toggle('has-mascot', show);
        const taskEmptyViewEl = document.getElementById('taskEmptyView');
        if (taskEmptyViewEl) taskEmptyViewEl.classList.toggle('has-mascot', show);
        if (chkCowMascot) chkCowMascot.checked = show;
        applyCowTransform();
      };
      syncCowVisibility();

      if (chkCowMascot) {
        chkCowMascot.addEventListener('change', () => {
          state.settings.showCowMascot = chkCowMascot.checked;
          syncCowVisibility();
          saveAll();
        });
      }
      if (cowScaleSlider) {
        cowScaleSlider.addEventListener('input', () => {
          state.settings.cowScale = Number(cowScaleSlider.value) || 100;
          applyCowTransform();
        });
        cowScaleSlider.addEventListener('change', () => saveAll());
      }
      const nudgeCow = (dx, dy) => {
        state.settings.cowOffsetX = Math.max(-45, Math.min(45, (Number(state.settings.cowOffsetX) || 0) + dx));
        state.settings.cowOffsetY = Math.max(-30, Math.min(30, (Number(state.settings.cowOffsetY) || 0) + dy));
        applyCowTransform();
        saveAll();
      };
      if (btnCowLeft) btnCowLeft.addEventListener('click', () => nudgeCow(-3, 0));
      if (btnCowRight) btnCowRight.addEventListener('click', () => nudgeCow(3, 0));
      if (btnCowUp) btnCowUp.addEventListener('click', () => nudgeCow(0, -3));
      if (btnCowDown) btnCowDown.addEventListener('click', () => nudgeCow(0, 3));
      if (btnCowPosReset) {
        btnCowPosReset.addEventListener('click', () => {
          state.settings.cowOffsetX = 0;
          state.settings.cowOffsetY = 12;
          state.settings.cowScale = 120;
          applyCowTransform();
          saveAll();
        });
      }

      const showCowBubble = (text, ms = 2200) => {
        if (!cowBubble || !text) return;
        cowBubble.textContent = text;
        cowBubble.classList.remove('hidden');
        clearTimeout(cowBubbleTimer);
        cowBubbleTimer = setTimeout(() => cowBubble.classList.add('hidden'), ms);
      };

      const setCowPose = (key, bubbleText = '', forceAnim = '', lockMs = 0) => {
        const pose = COW_POSES.find((p) => p.key === key) || COW_POSES[0];
        currentCowKey = pose.key;
        cowSprite.src = pose.file;
        cowSprite.className = 'cow-sprite';
        void cowSprite.offsetWidth;
        cowSprite.classList.add(forceAnim || pose.anim || 'anim-idle');
        if (lockMs > 0) cowLockUntil = Date.now() + lockMs;
        if (bubbleText) showCowBubble(bubbleText, Math.max(1800, lockMs || 2200));
      };

      const syncCowDefaultPoseUI = () => {
        const cur = state.settings.cowDefaultPose || 'cool';
        if (cowDefaultPoseRow) {
          cowDefaultPoseRow.querySelectorAll('.sound-preset-pill').forEach((b) => {
            b.classList.toggle('active', b.dataset.cpose === cur);
          });
        }
      };
      syncCowDefaultPoseUI();
      setCowPose(state.settings.cowDefaultPose || 'cool', '', 'anim-idle', 0);

      if (cowDefaultPoseRow) {
        cowDefaultPoseRow.querySelectorAll('.sound-preset-pill').forEach((b) => {
          b.addEventListener('click', () => {
            const pk = b.dataset.cpose || 'cool';
            state.settings.cowDefaultPose = pk;
            syncCowDefaultPoseUI();
            setCowPose(pk, '', '', 0);
            saveAll();
          });
        });
      }

      window.__syncCowFromSettings = () => {
        syncCowVisibility();
        syncCowDefaultPoseUI();
        setCowPose(state.settings.cowDefaultPose || 'coffee', '', 'anim-idle', 0);
      };

      window.__cowMascotReact = (key, bubbleText, anim, lockMs = 3000) => {
        if (state.settings.showCowMascot === false) return;
        setCowPose(key, bubbleText, anim, lockMs);
      };

      // Stop window drag capture and cycle cleanly through all 12 full-body poses on click
      cowStage.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
      });
      cowStage.addEventListener('click', (e) => {
        e.stopPropagation();
        const curIdx = COW_POSES.findIndex((p) => p.key === currentCowKey);
        const nextIdx = (curIdx >= 0 ? curIdx + 1 : 0) % COW_POSES.length;
        const p = COW_POSES[nextIdx];
        setCowPose(p.key, p.bubble, p.anim, 5000);
        if (ctx.playUiSfx) ctx.playUiSfx('click');
      });

      // Celebrate when user clicks "✓ 标记完成"
      const completeBtn = document.getElementById('completeTaskBtn');
      if (completeBtn) {
        completeBtn.addEventListener('click', () => {
          if (state.settings.showCowMascot === false) return;
          setCowPose('yeah', '搞定 +1！耶~', 'anim-jump', 4200);
        });
      }

      // Auto-react to Pomodoro focus, music playback, quiet hours, all-tasks-done & default pose
      let lastAutoCowState = '';
      const refreshCowAutoState = () => {
        if (state.settings.showCowMascot === false) return;
        if (Date.now() < cowLockUntil) return;
        const isPlaying = Boolean(state.system && state.system.media && state.system.media.hasSession && state.system.media.status === 'Playing');
        const isFocus = Boolean(state.timerRunning);
        const isQuiet = typeof isInQuietHoursNow === 'function' ? isInQuietHoursNow() : false;
        const allTasks = Array.isArray(state.tasks) ? state.tasks : [];
        const allDone = allTasks.length > 0 && allTasks.every((t) => t.done);
        const defPose = state.settings.cowDefaultPose || 'coffee';

        let targetState = `idle:${defPose}`;
        let targetKey = defPose;
        let targetAnim = 'anim-idle';
        let bubble = '';

        if (isFocus) {
          targetState = 'focus';
          targetKey = 'work';
          targetAnim = 'anim-idle';
          bubble = lastAutoCowState !== 'focus' ? '专注中...' : '';
        } else if (isPlaying) {
          targetState = 'music';
          targetKey = 'sing';
          targetAnim = 'anim-sing';
          bubble = lastAutoCowState !== 'music' ? '听歌中♪' : '';
        } else if (isQuiet) {
          targetState = 'sleep';
          targetKey = 'sleep';
          targetAnim = 'anim-idle';
        } else if (allDone) {
          targetState = 'done';
          targetKey = 'heart';
          targetAnim = 'anim-idle';
        }

        if (targetState !== lastAutoCowState || currentCowKey !== targetKey) {
          lastAutoCowState = targetState;
          setCowPose(targetKey, bubble, targetAnim, 0);
        }
      };
      setInterval(refreshCowAutoState, 2000);
    }

    // 6g. Upcoming Task Reminder <=15m Capsule Alert (9)
    let remindedSoonKey = '';
    setInterval(() => {
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const pending = (state.tasks || []).filter((t) => !t.done && t.remindTime);
      for (const t of pending) {
        const [hh, mm] = String(t.remindTime).split(':').map(Number);
        if (Number.isNaN(hh) || Number.isNaN(mm)) continue;
        const diff = (hh * 60 + mm) - nowMin;
        if (diff > 0 && diff <= 15) {
          const k = `${t.id}-${diff}`;
          if (remindedSoonKey !== k && (diff === 15 || diff === 10 || diff === 5)) {
            remindedSoonKey = k;
            showHudToast({ icon: '⏰', title: `临近提醒：${t.title}`, value: `还有 ${diff} 分钟`, duration: 3500, force: true });
          }
          break;
        }
      }
    }, 30000);
  }

  if (window.__islandCtx) bootV2();
  else window.addEventListener('island:ready', bootV2, { once: true });
})();
