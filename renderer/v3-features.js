// =========================================================================
// 桌面灵动岛 V3 Practical Features Module
// Covers: Privacy Sensor Dot, Attendance Reminder, Net Offline/Ping,
// System Inspector (Top 3 Procs + Top 5 Large Files), Power Plan Switcher,
// Entertainment Mute, Window Layout Snapshot, Timed Keep-Awake,
// 7-Day Time Machine, Shelf Batch Rename, Quick Snippets, Scheduled Launcher,
// Countdown Early Alert, Off-Work Batch Close Apps, Recurring Task Selector.
// =========================================================================

(function () {
  function bootV3() {
    const ctx = window.__islandCtx;
    if (!ctx) return;
    const { state, saveAll, renderAllTasks, renderCountdowns, renderShelf, showHudToast, playChime, getDateKey } = ctx;

    // ---------------------------------------------------------------------
    // 0. REUSABLE IN-CARD V3 MODAL
    // ---------------------------------------------------------------------
    const v3Modal = document.getElementById('v3Modal');
    const v3ModalTitle = document.getElementById('v3ModalTitle');
    const v3ModalBody = document.getElementById('v3ModalBody');
    const btnCloseV3Modal = document.getElementById('btnCloseV3Modal');

    function openV3Modal(title, builder) {
      if (!v3Modal || !v3ModalTitle || !v3ModalBody) return;
      v3ModalTitle.textContent = title;
      v3ModalBody.innerHTML = '';
      v3ModalBody.style.maxHeight = '';
      builder(v3ModalBody);
      v3Modal.classList.remove('hidden');
    }
    function closeV3Modal() {
      if (v3Modal) v3Modal.classList.add('hidden');
    }
    if (btnCloseV3Modal) btnCloseV3Modal.addEventListener('click', closeV3Modal);
    if (v3Modal) {
      v3Modal.addEventListener('click', (e) => {
        if (e.target === v3Modal) closeV3Modal();
      });
    }

    // ---------------------------------------------------------------------
    // 1. TASK REPEAT CYCLE PILL (单次 / 每天 / 每周 / 每月)
    // ---------------------------------------------------------------------
    const taskRepeatCycleSeg = document.getElementById('taskRepeatCycleSeg');
    const inputTaskRepeat = document.getElementById('inputTaskRepeat');
    if (taskRepeatCycleSeg) {
      taskRepeatCycleSeg.dataset.cycle = 'none';
      taskRepeatCycleSeg.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cyc = btn.dataset.rep || 'none';
          taskRepeatCycleSeg.dataset.cycle = cyc;
          taskRepeatCycleSeg.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
          if (inputTaskRepeat) inputTaskRepeat.checked = cyc !== 'none';
        });
      });
    }

    // ---------------------------------------------------------------------
    // 2. MIC / CAMERA PRIVACY INDICATOR DOT ON COLLAPSED PILL
    // ---------------------------------------------------------------------
    const pillPrivacyDot = document.getElementById('pillPrivacyDot');
    if (pillPrivacyDot && window.islandAPI && window.islandAPI.onSystemUpdate) {
      window.islandAPI.onSystemUpdate((data) => {
        if (!data) return;
        const cam = Boolean(data.camActive);
        const mic = Boolean(data.micActive);
        if (cam) {
          pillPrivacyDot.classList.remove('hidden');
          pillPrivacyDot.classList.add('is-cam');
          pillPrivacyDot.title = mic ? '摄像头与麦克风使用中' : '摄像头使用中';
        } else if (mic) {
          pillPrivacyDot.classList.remove('hidden', 'is-cam');
          pillPrivacyDot.title = '麦克风使用中';
        } else {
          pillPrivacyDot.classList.add('hidden');
          pillPrivacyDot.classList.remove('is-cam');
        }
      });
    }

    // ---------------------------------------------------------------------
    // 3. NETWORK DISCONNECT / RECONNECT INSTANT ALERT
    // ---------------------------------------------------------------------
    let lastOnlineState = navigator.onLine;
    window.addEventListener('offline', () => {
      if (lastOnlineState) {
        lastOnlineState = false;
        playChime();
        showHudToast({ icon: '🔴', title: '网络已断开，请检查网络连接', duration: 4200, force: true, pulseKind: 'alert' });
      }
    });
    window.addEventListener('online', () => {
      if (!lastOnlineState) {
        lastOnlineState = true;
        showHudToast({ icon: '🟢', title: '网络已恢复连接', duration: 2600, force: true, pulseKind: 'success' });
      }
    });

    // ---------------------------------------------------------------------
    // 4. PAGE 2 TELEMETRY STRIP -> SYSTEM INSPECTOR (TOP 3 PROCS / TOP 5 LARGE FILES / PING)
    // ---------------------------------------------------------------------
    const statsStrip = document.querySelector('#pageMedia .stats-strip.stats-unified');
    if (statsStrip) {
      statsStrip.title = '点击查看：CPU/内存 TOP 3 进程、C 盘大文件、网络延迟测速';
      statsStrip.addEventListener('click', (e) => {
        e.stopPropagation();
        openV3Modal('电脑状态速查', (body) => {
          body.innerHTML = `
            <div class="v3-tabs-bar">
              <button type="button" class="v3-tab-pill active" data-tab="procs">🔥 进程排行</button>
              <button type="button" class="v3-tab-pill" data-tab="files">📦 C盘大文件</button>
              <button type="button" class="v3-tab-pill" data-tab="net">📶 网络测速</button>
            </div>
            <div id="v3SysContent" style="display:flex;flex-direction:column;gap:6px;"></div>
          `;
          const contentEl = body.querySelector('#v3SysContent');
          const tabs = body.querySelectorAll('.v3-tab-pill');

          const loadProcs = async () => {
            contentEl.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:18px 0;">正在采样进程占用...</div>';
            const data = await window.islandAPI.getTopProcesses();
            contentEl.innerHTML = '';
            const addGroup = (label, arr, valFn) => {
              const hdr = document.createElement('div');
              hdr.className = 'mini-label';
              hdr.style.marginTop = '2px';
              hdr.textContent = label;
              contentEl.appendChild(hdr);
              if (!arr || !arr.length) {
                contentEl.innerHTML += '<div class="shelf-empty">暂无数据</div>';
                return;
              }
              arr.forEach((p) => {
                const row = document.createElement('div');
                row.className = 'v3-list-row';
                row.innerHTML = `<div class="v3-row-main"><span class="v3-row-title"></span></div><span class="v3-row-val"></span><button type="button" class="chip-subtle-btn danger-txt v3-kill-btn" title="强制结束该进程">结束</button>`;
                row.querySelector('.v3-row-title').textContent = p.name;
                row.querySelector('.v3-row-val').textContent = valFn(p);
                row.querySelector('.v3-kill-btn').addEventListener('click', async () => {
                  const res = await window.islandAPI.killProcess({ pid: p.pid, name: p.name });
                  if (res && res.ok) {
                    showHudToast({ icon: '⚡', title: `已结束进程：${p.name}`, duration: 2000, force: true, pulseKind: 'success' });
                    loadProcs();
                  } else if (res && res.reason === 'protected') {
                    showHudToast({ icon: '🛡️', title: `系统关键进程「${p.name}」受保护，不可直接结束`, duration: 2400, force: true, pulseKind: 'warn' });
                  } else {
                    showHudToast({ icon: '⚠️', title: `结束失败（可能需管理员权限或已关闭）`, duration: 2200, force: true, pulseKind: 'alert' });
                  }
                });
                contentEl.appendChild(row);
              });
            };
            addGroup('CPU 占用 TOP 3', data.cpu, (p) => `${p.cpu}% · ${p.memMb} MB`);
            addGroup('内存占用 TOP 3', data.ram, (p) => `${p.memMb} MB`);
            const procFoot = document.createElement('div');
            procFoot.style.cssText = 'display:flex;justify-content:flex-end;gap:6px;margin-top:4px;';
            procFoot.innerHTML = `<button type="button" class="chip-subtle-btn" id="btnTrimMem">🧹 释放闲置内存</button><button type="button" class="chip-subtle-btn" id="btnRefreshProcs">↻ 刷新</button>`;
            procFoot.querySelector('#btnRefreshProcs').addEventListener('click', loadProcs);
            procFoot.querySelector('#btnTrimMem').addEventListener('click', async (ev) => {
              const b = ev.currentTarget;
              b.textContent = '正在释放...';
              b.disabled = true;
              const r = await window.islandAPI.trimMemory();
              showHudToast({
                icon: '🧹',
                title: r && r.freedMb > 0 ? `已温和释放约 ${r.freedMb} MB 闲置内存` : '已完成闲置内存温和回收',
                duration: 2400,
                force: true,
                pulseKind: 'success'
              });
              loadProcs();
            });
            contentEl.appendChild(procFoot);
          };

          const loadLargeFiles = async () => {
            contentEl.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:18px 0;">正在扫描下载/桌面/文档大文件...</div>';
            const files = await window.islandAPI.getTopLargeFiles();
            contentEl.innerHTML = '';
            if (!files || !files.length) {
              contentEl.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:16px 0;">未发现超过 10MB 的用户大文件</div>';
              return;
            }
            files.forEach((f) => {
              const row = document.createElement('div');
              row.className = 'v3-list-row';
              row.innerHTML = `
                <div class="v3-row-main">
                  <span class="v3-row-title"></span>
                  <span class="v3-row-sub"></span>
                </div>
                <span class="v3-row-val"></span>
                <button type="button" class="chip-subtle-btn">定位</button>
              `;
              row.querySelector('.v3-row-title').textContent = f.name;
              row.querySelector('.v3-row-sub').textContent = f.path;
              row.querySelector('.v3-row-val').textContent = f.sizeText;
              row.querySelector('button').addEventListener('click', () => {
                window.islandAPI.revealInFolder(f.path);
              });
              contentEl.appendChild(row);
            });
          };

          const loadNet = async () => {
            contentEl.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:18px 0;">正在测试外网延迟与本机网络信息...</div>';
            const [ping, netInfo, extra] = await Promise.all([
              window.islandAPI.pingLatency(),
              window.islandAPI.getNetworkInfo(),
              window.islandAPI.getNetExtra ? window.islandAPI.getNetExtra() : Promise.resolve({})
            ]);
            contentEl.innerHTML = '';
            const pingLabel = ping && ping.ok
              ? `${ping.ms} ms (${ping.ms < 45 ? '极速' : ping.ms < 120 ? '良好' : '较慢'})`
              : '连接超时 / 已断网';
            const rows = [
              { k: '外网响应延迟', v: pingLabel },
              { k: '局域网 IP / 速率', v: `${(netInfo && netInfo.ip) || '未连接'}${extra && extra.linkSpeed ? ` · ${extra.linkSpeed}` : ''}` },
              { k: '路由器网关', v: (extra && extra.gateway) || '未检测到' },
              { k: 'C 盘可用空间', v: (netInfo && typeof netInfo.cFreeGb === 'number') ? `${netInfo.cFreeGb} GB` : '未知' }
            ];
            if (extra && extra.ssid) {
              rows.push({ k: `当前 Wi-Fi (${extra.ssid})`, v: extra.wifiPass ? '已读取密码' : '无密码/需权限' });
            }
            rows.forEach((r) => {
              const row = document.createElement('div');
              row.className = 'v3-list-row';
              row.innerHTML = `<span class="v3-row-sub">${r.k}</span><span class="v3-row-val"></span>`;
              row.querySelector('.v3-row-val').textContent = r.v;
              contentEl.appendChild(row);
            });
            const btnRow = document.createElement('div');
            btnRow.style.cssText = 'display:flex;justify-content:flex-end;flex-wrap:wrap;gap:6px;margin-top:2px;';
            btnRow.innerHTML = `
              ${extra && extra.gateway ? '<button type="button" class="chip-subtle-btn" id="btnOpenRouter">🌐 路由器后台</button>' : ''}
              ${extra && extra.wifiPass ? '<button type="button" class="chip-subtle-btn" id="btnCopyWifiPass">🔑 复制Wi-Fi密码</button>' : ''}
              <button type="button" class="chip-subtle-btn" id="btnCopyLanIp">📋 复制 IP</button>
              <button type="button" class="chip-subtle-btn" id="btnRePing">↻ 重测</button>
            `;
            const routerBtn = btnRow.querySelector('#btnOpenRouter');
            if (routerBtn) {
              routerBtn.addEventListener('click', () => {
                window.islandAPI.launchTarget({ type: 'url', target: `http://${extra.gateway}` });
                showHudToast({ icon: '🌐', title: `正在打开路由器后台：${extra.gateway}`, duration: 1800, force: true });
              });
            }
            const wifiBtn = btnRow.querySelector('#btnCopyWifiPass');
            if (wifiBtn) {
              wifiBtn.addEventListener('click', async () => {
                await window.islandAPI.copyText(extra.wifiPass);
                showHudToast({ icon: '🔑', title: `已复制 Wi-Fi「${extra.ssid}」密码`, duration: 2200, force: true, pulseKind: 'success' });
              });
            }
            btnRow.querySelector('#btnRePing').addEventListener('click', loadNet);
            btnRow.querySelector('#btnCopyLanIp').addEventListener('click', async () => {
              if (netInfo && netInfo.ip) {
                await window.islandAPI.copyText(netInfo.ip);
                showHudToast({ icon: '🌐', title: `已复制本机 IP：${netInfo.ip}`, duration: 1800, force: true });
              }
            });
            contentEl.appendChild(btnRow);
          };

          tabs.forEach((t) => {
            t.addEventListener('click', () => {
              tabs.forEach((x) => x.classList.toggle('active', x === t));
              if (t.dataset.tab === 'procs') loadProcs();
              else if (t.dataset.tab === 'files') loadLargeFiles();
              else loadNet();
            });
          });
          loadProcs();
        });
      });
    }

    // ---------------------------------------------------------------------
    // 5. PAGE 3: QUICK SNIPPETS TAB + SHELF BATCH RENAME
    // ---------------------------------------------------------------------
    const tabShelfSnippets = document.getElementById('tabShelfSnippets');
    const snippetList = document.getElementById('snippetList');
    const btnAddSnippet = document.getElementById('btnAddSnippet');
    const btnBatchRenameShelf = document.getElementById('btnBatchRenameShelf');

    if (!Array.isArray(state.snippets)) {
      state.snippets = [];
    }

    function renderSnippets() {
      if (!snippetList) return;
      snippetList.innerHTML = '';
      if (!state.snippets.length) {
        snippetList.innerHTML = '<div class="shelf-empty">点击「+ 模板」保存常用税号、收货地址、邮箱或回复话术</div>';
        return;
      }
      state.snippets.forEach((sn) => {
        const chip = document.createElement('div');
        chip.className = 'snippet-chip';
        chip.title = `点击复制：${sn.content}`;
        chip.innerHTML = `<span>📌</span><span class="sn-lbl"></span><span class="snippet-del" title="删除">×</span>`;
        chip.querySelector('.sn-lbl').textContent = sn.title;
        chip.addEventListener('click', async (e) => {
          if (e.target.closest('.snippet-del')) return;
          await window.islandAPI.copyText(sn.content);
          showHudToast({ icon: '📋', title: `已复制「${sn.title}」`, duration: 1800, force: true, pulseKind: 'success' });
        });
        chip.querySelector('.snippet-del').addEventListener('click', (e) => {
          e.stopPropagation();
          state.snippets = state.snippets.filter((x) => x.id !== sn.id);
          saveAll();
          renderSnippets();
        });
        snippetList.appendChild(chip);
      });
    }

    if (tabShelfSnippets) {
      tabShelfSnippets.addEventListener('click', () => {
        state.shelfTab = 'snippets';
        if (ctx.renderShelfTabs) ctx.renderShelfTabs();
        renderSnippets();
      });
    }

    if (btnAddSnippet) {
      btnAddSnippet.addEventListener('click', () => {
        openV3Modal('添加常用速填模板', (body) => {
          body.innerHTML = `
            <input id="snTitleInp" type="text" class="dark-input" placeholder="名称（如：公司税号、收货地址、常用邮箱）" maxlength="16" />
            <textarea id="snContentInp" class="dark-input" rows="3" placeholder="输入点击后一键复制的完整内容..." style="resize:none;"></textarea>
            <div style="display:flex;justify-content:flex-end;gap:6px;">
              <button id="btnSaveSnip" type="button" class="btn-save-task">保存模板</button>
            </div>
          `;
          const tInp = body.querySelector('#snTitleInp');
          const cInp = body.querySelector('#snContentInp');
          tInp.focus();
          body.querySelector('#btnSaveSnip').addEventListener('click', () => {
            const title = tInp.value.trim();
            const content = cInp.value.trim();
            if (!title || !content) return;
            state.snippets.unshift({ id: `sn-${Date.now()}`, title, content });
            saveAll();
            renderSnippets();
            closeV3Modal();
            showHudToast({ icon: '📌', title: `已添加常用模板：${title}`, duration: 1800, force: true, pulseKind: 'success' });
          });
        });
      });
    }

    if (btnBatchRenameShelf) {
      btnBatchRenameShelf.addEventListener('click', () => {
        if (!Array.isArray(state.shelf) || !state.shelf.length) {
          showHudToast({ icon: '📂', title: '中转站暂无文件可重命名', duration: 1800, force: true });
          return;
        }
        const today = getDateKey();
        openV3Modal('中转站文件批量规范重命名', (body) => {
          body.innerHTML = `
            <div class="v3-row-sub">将为当前 ${state.shelf.length} 个文件统一加上日期与序号：</div>
            <input id="renamePrefixInp" type="text" class="dark-input" value="文件" placeholder="输入前缀（如：项目图、合同）" maxlength="20" />
            <div id="renamePreview" class="v3-row-sub" style="color:#60a5fa;">预览：${today}_文件_01.ext</div>
            <div style="display:flex;justify-content:flex-end;gap:6px;">
              <button id="btnDoBatchRename" type="button" class="btn-save-task">立即重命名</button>
            </div>
          `;
          const inp = body.querySelector('#renamePrefixInp');
          const prev = body.querySelector('#renamePreview');
          inp.addEventListener('input', () => {
            const p = inp.value.trim() || '文件';
            prev.textContent = `预览：${today}_${p}_01.ext`;
          });
          inp.focus();
          inp.select();
          body.querySelector('#btnDoBatchRename').addEventListener('click', async () => {
            const prefix = inp.value.trim() || '文件';
            const res = await window.islandAPI.batchRenameShelf(prefix);
            if (res && res.ok) {
              state.shelf = res.shelf || state.shelf;
              renderShelf();
              closeV3Modal();
              showHudToast({ icon: '✏️', title: `已规范重命名 ${res.renamed} 个文件`, duration: 2200, force: true, pulseKind: 'success' });
            }
          });
        });
      });
    }

    // ---------------------------------------------------------------------
    // 6. PAGE 4: OFF-WORK BATCH CLOSE APPS + SCHEDULED LAUNCHER + COUNTDOWN EARLY ALERT
    // ---------------------------------------------------------------------
    const DEFAULT_CLOSE_APPS = ['Weixin', 'WeChat', 'DingTalk', 'Feishu', 'EXCEL', 'WINWORD', 'POWERPNT', 'wps'];
    if (!Array.isArray(state.settings.offWorkCloseApps)) {
      state.settings.offWorkCloseApps = DEFAULT_CLOSE_APPS.slice();
    }

    const btnOffWorkCloseApps = document.getElementById('btnOffWorkCloseApps');
    const CLOSE_APP_LABELS = {
      Weixin: '微信', WeChat: '微信', DingTalk: '钉钉', Feishu: '飞书',
      EXCEL: 'Excel 表格', WINWORD: 'Word 文档', POWERPNT: 'PPT 演示',
      wps: 'WPS Office', wemeetapp: '腾讯会议'
    };
    function closeAppLabel(proc) {
      const customMap = state.settings.offWorkCloseAppLabels || {};
      if (customMap[proc]) return customMap[proc];
      if (CLOSE_APP_LABELS[proc]) return CLOSE_APP_LABELS[proc];
      const lower = String(proc || '').toLowerCase();
      const hit = Object.keys(CLOSE_APP_LABELS).find((k) => k.toLowerCase() === lower);
      return hit ? CLOSE_APP_LABELS[hit] : proc;
    }

    function openCloseAppsConfig() {
      openV3Modal('自定义下班收工关闭清单', (body) => {
        if (v3ModalBody) v3ModalBody.style.maxHeight = '232px';
        let picked = (state.settings.offWorkCloseApps || []).slice();
        const labels = Object.assign({}, state.settings.offWorkCloseAppLabels || {});
        const icons = Object.assign({}, state.settings.offWorkCloseAppIcons || {});
        const quickApps = Array.isArray(state.quickApps) ? state.quickApps : [];

        // 复用启动坞的图标：优先用保存过的图标，其次从启动坞里同名程序借用，最后用首字回退
        const resolveIcon = (proc) => {
          const saved = icons[proc];
          if (typeof saved === 'string' && saved.startsWith('data:image/')) return saved;
          const lower = String(proc || '').toLowerCase();
          const hit = quickApps.find((a) => {
            if (!a || a.type === 'url' || !a.target) return false;
            const base = String(a.target).split(/[\\/]/).pop().replace(/\.[^.]+$/, '').toLowerCase();
            return base === lower;
          });
          return hit && typeof hit.icon === 'string' && hit.icon.startsWith('data:image/') ? hit.icon : '';
        };
        const fallbackChar = (proc, label) => {
          const src = String(label || proc || '').trim();
          const ch = Array.from(src)[0] || '?';
          return /[a-z]/i.test(ch) ? ch.toUpperCase() : ch;
        };

        const grid = document.createElement('div');
        grid.id = 'closeAppsGrid';
        grid.className = 'launcher-grid closeapps-grid';

        const foot = document.createElement('div');
        foot.className = 'closeapps-foot';
        foot.innerHTML = `<span id="closeAppsHint" class="v3-row-sub closeapps-hint"></span><button id="btnSaveCloseApps" type="button" class="btn-save-task v3-save-btn">完成</button>`;
        const hintEl = foot.querySelector('#closeAppsHint');

        const commit = () => {
          state.settings.offWorkCloseApps = picked.slice();
          state.settings.offWorkCloseAppLabels = labels;
          state.settings.offWorkCloseAppIcons = icons;
          saveAll();
        };

        const renderList = () => {
          grid.innerHTML = '';
          picked.forEach((proc) => {
            const name = closeAppLabel(proc);
            const tile = document.createElement('div');
            tile.className = 'launcher-tile closeapps-tile';
            tile.title = `${name}\n程序/进程：${proc}`;
            tile.innerHTML = `
              <button type="button" class="launcher-del-btn" title="从收工清单移除">×</button>
              <div class="launcher-tile-icon"></div>
              <div class="launcher-tile-name"></div>
            `;
            const iconEl = tile.querySelector('.launcher-tile-icon');
            const iconVal = resolveIcon(proc);
            if (iconVal) {
              const img = document.createElement('img');
              img.className = 'launcher-tile-img';
              img.src = iconVal;
              img.alt = name;
              img.draggable = false;
              iconEl.appendChild(img);
            } else {
              iconEl.classList.add('is-text-fallback');
              iconEl.textContent = fallbackChar(proc, name);
            }
            tile.querySelector('.launcher-tile-name').textContent = name;
            tile.querySelector('.launcher-del-btn').addEventListener('click', (e) => {
              e.stopPropagation();
              picked = picked.filter((x) => x !== proc);
              commit();
              renderList();
            });
            grid.appendChild(tile);
          });

          // 与启动坞一致的「＋ 添加」磁贴：选择任意程序加入收工清单
          const addTile = document.createElement('button');
          addTile.type = 'button';
          addTile.id = 'btnPickCloseApp';
          addTile.className = 'launcher-tile closeapps-add-tile';
          addTile.title = '选择任意程序添加到收工清单';
          addTile.innerHTML = `
            <div class="launcher-tile-icon is-text-fallback">＋</div>
            <div class="launcher-tile-name">添加应用</div>
          `;
          addTile.addEventListener('click', pickProgram);
          grid.appendChild(addTile);

          hintEl.textContent = picked.length
            ? '点右上角 × 可移除 · 修改即时生效'
            : '清单为空 · 点「＋ 添加应用」选择要关闭的程序';
        };

        const pickProgram = async () => {
          if (!window.islandAPI.pickLauncherFile) return;
          const pf = await window.islandAPI.pickLauncherFile();
          if (!pf || !pf.target) return;
          const base = String(pf.target).split(/[\\/]/).pop() || pf.name || '';
          const proc = base.replace(/\.[^.]+$/, '');
          if (!proc) return;
          if (picked.includes(proc)) {
            showHudToast({ icon: '📂', title: `「${labels[proc] || pf.name || proc}」已在收工清单中`, duration: 1600, force: true });
            return;
          }
          picked.push(proc);
          labels[proc] = pf.name || proc;
          if (pf.icon && String(pf.icon).startsWith('data:image/')) {
            icons[proc] = pf.icon;
          } else if (window.islandAPI.getLauncherIcon) {
            try {
              const ic = await window.islandAPI.getLauncherIcon(pf.target);
              if (ic) icons[proc] = ic;
            } catch (err) { /* 图标取不到就用首字回退 */ }
          }
          commit();
          renderList();
          showHudToast({ icon: '📂', title: `已添加：${labels[proc]}`, duration: 1600, force: true });
        };

        foot.querySelector('#btnSaveCloseApps').addEventListener('click', () => {
          commit();
          closeV3Modal();
          showHudToast({ icon: '🚪', title: `已保存 ${picked.length} 项下班收工软件`, duration: 1800, force: true, pulseKind: 'success' });
        });

        renderList();
        body.appendChild(grid);
        body.appendChild(foot);
      });
    }

    if (btnOffWorkCloseApps) {
      btnOffWorkCloseApps.addEventListener('click', async (e) => {
        e.stopPropagation();
        const list = state.settings.offWorkCloseApps || [];
        if (!list.length) {
          openCloseAppsConfig();
          return;
        }
        showHudToast({ icon: '🚪', title: `正在关闭 ${list.length} 项办公软件...`, duration: 1600, force: true });
        const res = await window.islandAPI.closeApps(list);
        if (res && res.closedCount > 0) {
          const names = (res.closedApps || []).map(closeAppLabel);
          const shown = names.length > 3 ? `${names.slice(0, 3).join('、')} 等 ${names.length} 个` : names.join('、');
          showHudToast({ icon: '🎉', title: `收工！已关闭：${shown}`, duration: 3200, force: true, pulseKind: 'success' });
        } else {
          showHudToast({ icon: '🚪', title: '当前没有正在运行的清单软件（右键可自定义清单）', duration: 2400, force: true });
        }
      });
      btnOffWorkCloseApps.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openCloseAppsConfig();
      });
    }

    // Scheduled Launcher + Attendance Reminder + Countdown Early Alert Engine
    const firedLauncherKeys = new Set();
    const firedAttendKeys = new Set();
    const firedCountdownKeys = new Set();

    const chkAttendRemind = document.getElementById('chkAttendRemind');
    const btnAttendIn = document.getElementById('btnAttendIn');
    const btnAttendOut = document.getElementById('btnAttendOut');
    const attendInText = document.getElementById('attendInText');
    const attendOutText = document.getElementById('attendOutText');

    if (typeof state.settings.attendRemind !== 'boolean') state.settings.attendRemind = false;
    if (!state.settings.attendInTime) state.settings.attendInTime = '08:55';
    if (!state.settings.attendOutTime) state.settings.attendOutTime = '18:00';

    if (chkAttendRemind) {
      chkAttendRemind.checked = Boolean(state.settings.attendRemind);
      chkAttendRemind.addEventListener('change', () => {
        state.settings.attendRemind = chkAttendRemind.checked;
        saveAll();
      });
    }
    if (attendInText) attendInText.textContent = state.settings.attendInTime;
    if (attendOutText) attendOutText.textContent = state.settings.attendOutTime;
    if (btnAttendIn && ctx.openCustomTimePicker) {
      btnAttendIn.addEventListener('click', () => {
        ctx.openCustomTimePicker({
          title: '设定上班打卡提醒时间',
          value: state.settings.attendInTime || '08:55',
          allowClear: false,
          onConfirm: (val) => {
            if (!val) return;
            state.settings.attendInTime = val;
            if (attendInText) attendInText.textContent = val;
            saveAll();
            showHudToast({ icon: '⏰', title: `上班考勤提醒已设为 ${val}`, duration: 1800, force: true, pulseKind: 'success' });
          }
        });
      });
    }
    if (btnAttendOut && ctx.openCustomTimePicker) {
      btnAttendOut.addEventListener('click', () => {
        ctx.openCustomTimePicker({
          title: '设定下班打卡提醒时间',
          value: state.settings.attendOutTime || '18:00',
          allowClear: false,
          onConfirm: (val) => {
            if (!val) return;
            state.settings.attendOutTime = val;
            if (attendOutText) attendOutText.textContent = val;
            saveAll();
            showHudToast({ icon: '⏰', title: `下班考勤提醒已设为 ${val}`, duration: 1800, force: true, pulseKind: 'success' });
          }
        });
      });
    }

    // Daily Morning Briefing settings (feature card in Settings → 提醒)
    const chkBriefing = document.getElementById('chkBriefing');
    const btnBriefingTime = document.getElementById('btnBriefingTime');
    const briefingTimeText = document.getElementById('briefingTimeText');
    const btnTestBriefing = document.getElementById('btnTestBriefing');
    if (typeof state.settings.briefingEnabled !== 'boolean') state.settings.briefingEnabled = false;
    if (!state.settings.briefingTime) state.settings.briefingTime = '08:00';
    if (chkBriefing) {
      chkBriefing.checked = Boolean(state.settings.briefingEnabled);
      chkBriefing.addEventListener('change', () => {
        state.settings.briefingEnabled = chkBriefing.checked;
        saveAll();
        showHudToast({
          icon: '🗣️',
          title: chkBriefing.checked ? `早安播报已开启（每天 ${state.settings.briefingTime}）` : '早安播报已关闭',
          duration: 1800,
          force: true
        });
      });
    }
    if (briefingTimeText) briefingTimeText.textContent = state.settings.briefingTime;
    if (btnBriefingTime && ctx.openCustomTimePicker) {
      btnBriefingTime.addEventListener('click', () => {
        ctx.openCustomTimePicker({
          title: '设定每日早安播报时间',
          value: state.settings.briefingTime || '08:00',
          allowClear: false,
          onConfirm: (val) => {
            if (!val) return;
            state.settings.briefingTime = val;
            if (briefingTimeText) briefingTimeText.textContent = val;
            saveAll();
            showHudToast({ icon: '⏰', title: `早安播报时间已设为 ${val}`, duration: 1800, force: true, pulseKind: 'success' });
          }
        });
      });
    }
    if (btnTestBriefing) {
      btnTestBriefing.addEventListener('click', () => {
        if (typeof window.__runMorningBriefing === 'function') window.__runMorningBriefing();
      });
    }

    function runPeriodicV3Schedules() {
      const now = new Date();
      const today = getDateKey(now);
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const curHM = `${hh}:${mm}`;
      const day = now.getDay();
      const isWorkday = day >= 1 && day <= 5;

      // 1. Scheduled Launcher Auto-Open
      if (Array.isArray(state.quickApps)) {
        state.quickApps.forEach((app) => {
          if (app.scheduleTime && app.scheduleTime === curHM) {
            const k = `${today}:${app.id}:${curHM}`;
            if (!firedLauncherKeys.has(k)) {
              firedLauncherKeys.add(k);
              window.islandAPI.launchTarget(app);
              playChime();
              showHudToast({ icon: app.icon || '🚀', title: `已定时打开：${app.name}`, duration: 3200, force: true, pulseKind: 'info' });
            }
          }
        });
      }

      // 2. Attendance Clock-In / Out Reminder (Workdays only)
      if (state.settings.attendRemind && isWorkday) {
        if (state.settings.attendInTime === curHM) {
          const k = `${today}:in:${curHM}`;
          if (!firedAttendKeys.has(k)) {
            firedAttendKeys.add(k);
            playChime();
            showHudToast({ icon: '🔔', title: '上班考勤时间到，别忘了打卡！', duration: 5000, force: true, pulseKind: 'warn' });
          }
        }
        if (state.settings.attendOutTime === curHM) {
          const k = `${today}:out:${curHM}`;
          if (!firedAttendKeys.has(k)) {
            firedAttendKeys.add(k);
            playChime();
            showHudToast({ icon: '🎉', title: '下班考勤时间到，记得打卡收工！', duration: 5000, force: true, pulseKind: 'success' });
          }
        }
      }

      // 3. Important Countdown Early Alert (1 day before & same-day at >= 09:00)
      if (now.getHours() >= 9 && Array.isArray(state.countdowns)) {
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        state.countdowns.forEach((cd) => {
          if (!cd || !cd.date || !cd.title) return;
          const parts = String(cd.date).split('-').map(Number);
          if (parts.length !== 3) return;
          const targetTs = new Date(parts[0], parts[1] - 1, parts[2]).getTime();
          const diffDays = Math.round((targetTs - startOfToday) / 86400000);
          if (diffDays === 1 || diffDays === 0) {
            const k = `${today}:${cd.id}:${diffDays}`;
            if (!firedCountdownKeys.has(k)) {
              firedCountdownKeys.add(k);
              showHudToast({
                icon: diffDays === 0 ? '🎉' : '📅',
                title: diffDays === 0 ? `今天是「${cd.title}」` : `明天是「${cd.title}」，记得提前准备`,
                duration: 4500,
                force: true,
                pulseKind: 'info'
              });
            }
          }
        });
      }
      // 3b. Daily Morning Briefing (Settings → 提醒, voice bound to the Chinese reading voice)
      if (state.settings.briefingEnabled && state.settings.briefingTime === curHM) {
        const bk = `${today}:briefing:${curHM}`;
        if (!firedCountdownKeys.has(bk)) {
          firedCountdownKeys.add(bk);
          if (typeof window.__runMorningBriefing === 'function') window.__runMorningBriefing();
        }
      }
      // 4. Weekday 15:02 A-Share / Fund Closing P&L Auto Summary (zero UI clutter, skips in privacy mode)
      if (isWorkday && curHM === '15:02' && state.markets && !state.markets.privacy && !state.settings.privacyBlur) {
        const closeKey = `${today}:mkt-close`;
        if (!firedCountdownKeys.has(closeKey)) {
          firedCountdownKeys.add(closeKey);
          const funds = Array.isArray(state.markets.funds) ? state.markets.funds : [];
          const stocks = Array.isArray(state.markets.stocks) ? state.markets.stocks : [];
          if (funds.length || stocks.length) {
            window.islandAPI.fetchMarkets({
              funds: funds.map((f) => f.code),
              stocks: stocks.map((s) => s.code)
            }).then((res) => {
              if (!res) return;
              let totalPnl = 0;
              let hasHoldings = false;
              (res.funds || []).forEach((f) => {
                const cfg = funds.find((x) => x.code === f.code);
                const amt = cfg ? Number(cfg.amount) || 0 : 0;
                if (amt > 0 && typeof f.pct === 'number') {
                  totalPnl += amt * (f.pct / 100);
                  hasHoldings = true;
                }
              });
              const sign = totalPnl >= 0 ? '+' : '-';
              const title = hasHoldings
                ? `今日收盘预估盈亏：${sign}¥${Math.abs(totalPnl).toFixed(1)}`
                : (res.gold && res.gold.au9999 ? `今日收盘 · 沪金 ${res.gold.au9999.price}` : '今日 A 股已收盘，行情已更新');
              playChime();
              showHudToast({ icon: '📊', title, duration: 5000, force: true, pulseKind: 'gold' });
            }).catch(() => {});
          }
        }
      }
    }
    setInterval(runPeriodicV3Schedules, 20000);
    setTimeout(runPeriodicV3Schedules, 4500);

    // ---------------------------------------------------------------------
    // 7. PAGE 6 NEW TILES: 布局归位 / 电源模式 / 静音娱乐 + 防息屏右键定时
    // ---------------------------------------------------------------------
    const btnToolAwake = document.getElementById('btnToolAwake');
    let awakeExpireTimer = null;
    let awakeCountdownTick = null;
    let awakeEndTs = 0;

    function clearAwakeTimer() {
      if (awakeExpireTimer) { clearTimeout(awakeExpireTimer); awakeExpireTimer = null; }
      if (awakeCountdownTick) { clearInterval(awakeCountdownTick); awakeCountdownTick = null; }
      awakeEndTs = 0;
    }

    if (btnToolAwake) {
      btnToolAwake.addEventListener('click', () => {
        // Left-click manually toggles keep-awake, so clear any running auto-off timer
        clearAwakeTimer();
      });
      btnToolAwake.addEventListener('contextmenu', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        let nextHours = 1;
        if (awakeEndTs > Date.now()) {
          const remMin = (awakeEndTs - Date.now()) / 60000;
          nextHours = remMin <= 65 ? 2 : 0;
        }
        clearAwakeTimer();
        if (nextHours === 0) {
          if (ctx.setKeepAwakeState) await ctx.setKeepAwakeState(false);
          showHudToast({ icon: '☕', title: '已关闭防息屏定时', duration: 1800, force: true });
          return;
        }
        awakeEndTs = Date.now() + nextHours * 3600000;
        const updateLbl = () => {
          const rem = Math.max(1, Math.ceil((awakeEndTs - Date.now()) / 60000));
          btnToolAwake.textContent = `☕ ${rem}m`;
          btnToolAwake.classList.add('active');
        };
        if (ctx.setKeepAwakeState) await ctx.setKeepAwakeState(true, `☕ ${nextHours * 60}m`);
        awakeCountdownTick = setInterval(updateLbl, 30000);
        awakeExpireTimer = setTimeout(async () => {
          clearAwakeTimer();
          if (ctx.setKeepAwakeState) await ctx.setKeepAwakeState(false);
          showHudToast({ icon: '🌙', title: '定时防息屏已到期，恢复自动息屏', duration: 2800, force: true });
        }, nextHours * 3600000);
        showHudToast({ icon: '☕', title: `已开启防息屏（${nextHours} 小时后自动关闭）`, duration: 2200, force: true, pulseKind: 'success' });
      });
    }

    // Tile: 布局归位 (win-layout)
    const layoutTile = document.querySelector('#toolboxGrid .tool-tile[data-tool="win-layout"]');
    if (layoutTile && ctx.openToolDrawer) {
      layoutTile.addEventListener('click', () => {
        if (!Array.isArray(state.settings.windowLayouts)) state.settings.windowLayouts = [];
        ctx.openToolDrawer('📐 桌面窗口布局一键归位', (body) => {
          const renderLayouts = () => {
            body.innerHTML = `
              <div class="v3-inline-action-row" style="margin-top:0;margin-bottom:6px;">
                <input id="layoutNameInp" type="text" class="dark-input v3-flex-input" placeholder="布局名（如：办公双开）" maxlength="12" />
                <button id="btnSaveLayout" type="button" class="btn-save-task v3-save-btn">💾 保存当前</button>
              </div>
              <div id="layoutListWrap" style="display:flex;flex-direction:column;gap:5px;"></div>
            `;
            const wrap = body.querySelector('#layoutListWrap');
            const list = state.settings.windowLayouts || [];
            if (!list.length) {
              wrap.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:18px 0;">把常用窗口排好位置后点「保存当前」，乱了一键归位</div>';
            } else {
              list.forEach((lay) => {
                const row = document.createElement('div');
                row.className = 'v3-list-row';
                row.innerHTML = `
                  <div class="v3-row-main">
                    <span class="v3-row-title"></span>
                    <span class="v3-row-sub">包含 ${lay.windows.length} 个软件窗口</span>
                  </div>
                  <button type="button" class="chip-subtle-btn lay-restore-btn">↩️ 归位</button>
                  <button type="button" class="chip-subtle-btn danger-txt lay-del-btn">删</button>
                `;
                row.querySelector('.v3-row-title').textContent = lay.name;
                row.querySelector('.lay-restore-btn').addEventListener('click', async () => {
                  const res = await window.islandAPI.restoreWindowLayout(lay.windows);
                  showHudToast({ icon: '📐', title: `已归位 ${res.restored || 0} 个软件窗口`, duration: 2000, force: true, pulseKind: 'success' });
                });
                row.querySelector('.lay-del-btn').addEventListener('click', () => {
                  state.settings.windowLayouts = state.settings.windowLayouts.filter((x) => x.id !== lay.id);
                  saveAll();
                  renderLayouts();
                });
                wrap.appendChild(row);
              });
            }
            body.querySelector('#btnSaveLayout').addEventListener('click', async () => {
              const name = body.querySelector('#layoutNameInp').value.trim() || `工作区 ${list.length + 1}`;
              const res = await window.islandAPI.saveWindowLayout();
              if (!res || !res.ok || !res.windows.length) {
                showHudToast({ icon: '📐', title: '未检测到可保存的普通桌面窗口', duration: 2000, force: true });
                return;
              }
              state.settings.windowLayouts.unshift({ id: `lay-${Date.now()}`, name, windows: res.windows });
              state.settings.windowLayouts = state.settings.windowLayouts.slice(0, 4);
              saveAll();
              renderLayouts();
              showHudToast({ icon: '📐', title: `已保存「${name}」（${res.windows.length} 个窗口）`, duration: 2000, force: true, pulseKind: 'success' });
            });
          };
          renderLayouts();
        });
      });
    }

    // Tile: 网络重置 (net-reset — VPN stale proxy cleaner + DNS flush + deep winsock reset)
    const netResetTile = document.querySelector('#toolboxGrid .tool-tile[data-tool="net-reset"]');
    if (netResetTile && ctx.openToolDrawer && window.islandAPI.netReset) {
      netResetTile.addEventListener('click', () => {
        ctx.openToolDrawer('🌐 网络重置（清理 VPN 残留代理）', (body) => {
          const renderNetReset = async () => {
            body.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:18px 0;">正在检测系统代理与网络状态...</div>';
            const [st, ping] = await Promise.all([
              window.islandAPI.netReset('status'),
              window.islandAPI.pingLatency()
            ]);
            const proxyDesc = st && st.proxyEnable
              ? `已开启（${st.proxyServer || '残留代理'}）`
              : (st && st.autoConfig ? `PAC 代理残留` : '已关闭（直连）');
            const proxyWarn = Boolean((st && st.proxyEnable) || (st && st.autoConfig));
            const pingDesc = ping && ping.ok ? `${ping.ms} ms · 正常` : '连接异常 / 无法上网';

            body.innerHTML = `
              <div class="v3-list-row">
                <span class="v3-row-sub">系统代理状态</span>
                <span class="v3-row-val" style="color:${proxyWarn ? '#f59e0b' : '#34d399'};">${proxyDesc}</span>
              </div>
              <div class="v3-list-row">
                <span class="v3-row-sub">当前外网连通</span>
                <span class="v3-row-val" style="color:${ping && ping.ok ? '#34d399' : '#f87171'};">${pingDesc}</span>
              </div>
              <div style="display:flex;gap:8px;margin-top:6px;">
                <button id="btnQuickNetReset" type="button" class="btn-save-task v3-save-btn" style="flex:1;">⚡ 一键清代理 + 刷 DNS</button>
                <button id="btnDeepNetReset" type="button" class="chip-subtle-btn" title="需管理员授权：重置 WinHTTP 代理与 Winsock 协议栈">🛠️ 深度重置</button>
              </div>
            `;

            body.querySelector('#btnQuickNetReset').addEventListener('click', async () => {
              const btn = body.querySelector('#btnQuickNetReset');
              btn.textContent = '正在修复网络...';
              btn.disabled = true;
              const r = await window.islandAPI.netReset('quick');
              const p2 = await window.islandAPI.pingLatency();
              const okMsg = p2 && p2.ok
                ? `网络已恢复（延迟 ${p2.ms}ms）`
                : '已清除系统代理并刷新 DNS，请刷新网页重试';
              showHudToast({
                icon: '🌐',
                title: r && r.clearedProxy ? `已清除 VPN 残留代理 · ${okMsg}` : okMsg,
                duration: 3200,
                force: true,
                pulseKind: p2 && p2.ok ? 'success' : 'info'
              });
              renderNetReset();
            });

            body.querySelector('#btnDeepNetReset').addEventListener('click', async () => {
              await window.islandAPI.netReset('deep');
              showHudToast({ icon: '🛠️', title: '已发起管理员深度网络重置（WinHTTP + Winsock）', duration: 3000, force: true, pulseKind: 'warn' });
            });
          };
          renderNetReset();
        });
      });
    }

    // Tile: 电源模式 (power-plan)
    const powerTile = document.querySelector('#toolboxGrid .tool-tile[data-tool="power-plan"]');
    if (powerTile && ctx.openToolDrawer) {
      powerTile.addEventListener('click', () => {
        ctx.openToolDrawer('⚡ Windows 电源模式切换', (body) => {
          body.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:20px 0;">正在读取当前电源计划...</div>';
          window.islandAPI.powerPlan({ action: 'get' }).then((res) => {
            const active = (res && res.active) || 'balanced';
            body.innerHTML = `
              <div class="v3-power-grid">
                <button type="button" class="v3-power-card ${active === 'saver' ? 'active' : ''}" data-pm="saver">
                  <span style="font-size:20px;">🍃</span>
                  <span style="font-size:12px;font-weight:600;">节能模式</span>
                  <span class="v3-row-sub">安静低功耗</span>
                </button>
                <button type="button" class="v3-power-card ${active === 'balanced' ? 'active' : ''}" data-pm="balanced">
                  <span style="font-size:20px;">⚖️</span>
                  <span style="font-size:12px;font-weight:600;">平衡模式</span>
                  <span class="v3-row-sub">日常办公推荐</span>
                </button>
                <button type="button" class="v3-power-card ${active === 'high' ? 'active' : ''}" data-pm="high">
                  <span style="font-size:20px;">🚀</span>
                  <span style="font-size:12px;font-weight:600;">高性能</span>
                  <span class="v3-row-sub">游戏/渲染满血</span>
                </button>
              </div>
            `;
            body.querySelectorAll('.v3-power-card').forEach((card) => {
              card.addEventListener('click', async () => {
                const mode = card.dataset.pm;
                await window.islandAPI.powerPlan({ action: 'set', mode });
                body.querySelectorAll('.v3-power-card').forEach((c) => c.classList.toggle('active', c === card));
                const map = { saver: '🍃 节能模式', balanced: '⚖️ 平衡模式', high: '🚀 高性能模式' };
                showHudToast({ icon: '⚡', title: `已切换至：${map[mode]}`, duration: 2000, force: true, pulseKind: 'success' });
              });
            });
          });
        });
      });
    }

    // Tile: 静音娱乐 (mute-ent)
    const muteEntTile = document.querySelector('#toolboxGrid .tool-tile[data-tool="mute-ent"]');
    if (muteEntTile) {
      muteEntTile.addEventListener('click', async () => {
        const res = await window.islandAPI.toggleEntertainmentMute();
        if (res && res.ok) {
          muteEntTile.classList.toggle('active-state', res.muted);
          const lbl = muteEntTile.querySelector('.tool-lbl');
          if (lbl) lbl.textContent = res.muted ? '已静音娱乐' : '静音娱乐';
          showHudToast({
            icon: res.muted ? '🔇' : '🔊',
            title: res.muted
              ? `已静音娱乐软件${res.count ? ` (${res.count}个)` : ''}，微信/通话正常`
              : '已恢复浏览器与音乐声音',
            duration: 2400,
            force: true,
            pulseKind: res.muted ? 'warn' : 'success'
          });
        }
      });
    }

    // ---------------------------------------------------------------------
    // 8. SETTINGS: 7-DAY DATA TIME MACHINE PICKER
    // ---------------------------------------------------------------------
    const btnRestoreSnapshot = document.getElementById('btnRestoreSnapshot');
    if (btnRestoreSnapshot && window.islandAPI.listSnapshots) {
      btnRestoreSnapshot.addEventListener('click', async () => {
        const snaps = await window.islandAPI.listSnapshots();
        if (!snaps || !snaps.length) {
          showHudToast({ icon: '🛡️', title: '暂无可恢复的历史快照', duration: 2000, force: true });
          return;
        }
        openV3Modal('⏳ 7 天数据时光机（选择日期还原）', (body) => {
          snaps.forEach((sn) => {
            const fileName = typeof sn === 'string' ? sn : sn.fileName;
            const date = typeof sn === 'string' ? sn.replace('snapshot_', '').replace('.json', '') : sn.date;
            const studyPart = (typeof sn === 'object' && (sn.wordCount || sn.insightCount || sn.videoCount))
              ? ` · 词${sn.wordCount || 0}/悟${sn.insightCount || 0}/视${sn.videoCount || 0}`
              : '';
            const meta = typeof sn === 'object' ? `待办 ${sn.taskCount} · 便签 ${sn.noteCount}${studyPart}` : '每日自动备份快照';
            const row = document.createElement('div');
            row.className = 'v3-list-row';
            row.innerHTML = `
              <div class="v3-row-main">
                <span class="v3-row-title">📅 ${date}</span>
                <span class="v3-row-sub">${meta}</span>
              </div>
              <button type="button" class="chip-subtle-btn">还原此日</button>
            `;
            row.querySelector('button').addEventListener('click', async () => {
              const res = await window.islandAPI.restoreSnapshot(fileName);
              if (res && res.ok && res.state) {
                state.tasks = res.state.tasks || [];
                state.notes = res.state.notes || [];
                state.countdowns = res.state.countdowns || [];
                state.checkins = res.state.checkins || {};
                if (res.state.markets) state.markets = res.state.markets;
                renderAllTasks();
                renderCountdowns();
                if (typeof window.__reloadStudyData === 'function') window.__reloadStudyData();
                closeV3Modal();
                showHudToast({ icon: '⏳', title: `已还原至 ${date}（含知识与视频库）`, duration: 2600, force: true, pulseKind: 'success' });
              }
            });
            body.appendChild(row);
          });
        });
      });
    }

    // ---------------------------------------------------------------------
    // 9. PAGE 2 VOLUME PILL RIGHT-CLICK: PER-APP INDEPENDENT VOLUME MIXER
    // ---------------------------------------------------------------------
    const volPillWrap = document.getElementById('volPillWrap');
    if (volPillWrap && window.islandAPI.listAudioSessions) {
      volPillWrap.title = '左键拖动调节总音量；右键打开单软件独立音量调节';
      volPillWrap.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openV3Modal('🎚️ 单软件独立音量调节', (body) => {
          const loadMixer = async () => {
            body.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:16px 0;">正在读取发声中的软件...</div>';
            const sessions = await window.islandAPI.listAudioSessions();
            body.innerHTML = '';
            if (!sessions || !sessions.length) {
              body.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:16px 0;">当前暂无正在发声的应用</div>';
            } else {
              sessions.forEach((s) => {
                const row = document.createElement('div');
                row.className = 'v3-mixer-row';
                row.innerHTML = `
                  <span class="v3-mixer-name" title="${s.name}">${s.name}</span>
                  <input type="range" min="0" max="100" value="${s.volume}" class="v3-mixer-range" />
                  <span class="v3-mixer-pct">${s.muted ? '静音' : s.volume + '%'}</span>
                  <button type="button" class="chip-subtle-btn" title="静音/取消静音">${s.muted ? '🔇' : '🔊'}</button>
                `;
                const rng = row.querySelector('.v3-mixer-range');
                const pct = row.querySelector('.v3-mixer-pct');
                const mBtn = row.querySelector('button');
                let curMuted = Boolean(s.muted);
                let sendTmr = null;
                rng.addEventListener('input', () => {
                  const v = Number(rng.value);
                  curMuted = false;
                  mBtn.textContent = '🔊';
                  pct.textContent = `${v}%`;
                  clearTimeout(sendTmr);
                  sendTmr = setTimeout(() => {
                    window.islandAPI.setAppVolume({ name: s.name, volume: v, muted: false });
                  }, 80);
                });
                mBtn.addEventListener('click', () => {
                  curMuted = !curMuted;
                  mBtn.textContent = curMuted ? '🔇' : '🔊';
                  pct.textContent = curMuted ? '静音' : `${rng.value}%`;
                  window.islandAPI.setAppVolume({ name: s.name, muted: curMuted });
                });
                body.appendChild(row);
              });
            }
            const foot = document.createElement('div');
            foot.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-top:4px;';
            foot.innerHTML = `<button type="button" class="chip-subtle-btn" id="btnMixerSysAudio">🔊 系统音频设置</button><button type="button" class="chip-subtle-btn" id="btnMixerRefresh">↻ 刷新列表</button>`;
            foot.querySelector('#btnMixerSysAudio').addEventListener('click', () => {
              window.islandAPI.systemAction('sound-settings');
            });
            foot.querySelector('#btnMixerRefresh').addEventListener('click', loadMixer);
            body.appendChild(foot);
          };
          loadMixer();
        });
      });
    }

    // ---------------------------------------------------------------------
    // 10. PAGE 4 NOTES: SINGLE-NOTE 4-DIGIT PIN ENCRYPTION LOCK
    // ---------------------------------------------------------------------
    if (!window.__unlockedNoteIds) window.__unlockedNoteIds = new Set();
    const lockNoteBtn = document.getElementById('lockNoteBtn');
    const noteUnlockPinInp = document.getElementById('noteUnlockPinInp');
    const btnUnlockNote = document.getElementById('btnUnlockNote');
    const copyNoteBtn = document.getElementById('copyNoteBtn');

    function getActiveNoteObj() {
      return Array.isArray(state.notes) ? state.notes.find((n) => n.id === state.activeNoteId) : null;
    }

    function tryUnlockActiveNote() {
      const cur = getActiveNoteObj();
      if (!cur || !cur.pin) return;
      const entered = noteUnlockPinInp ? noteUnlockPinInp.value.trim() : '';
      if (entered === cur.pin) {
        window.__unlockedNoteIds.add(cur.id);
        if (noteUnlockPinInp) noteUnlockPinInp.value = '';
        if (ctx.renderNotes) ctx.renderNotes();
        showHudToast({ icon: '🔓', title: '便签已解锁', duration: 1500, force: true, pulseKind: 'success' });
      } else {
        showHudToast({ icon: '🔒', title: 'PIN 码不正确，请重试', duration: 1800, force: true, pulseKind: 'alert' });
        if (noteUnlockPinInp) { noteUnlockPinInp.value = ''; noteUnlockPinInp.focus(); }
      }
    }

    if (btnUnlockNote) btnUnlockNote.addEventListener('click', tryUnlockActiveNote);
    if (noteUnlockPinInp) {
      noteUnlockPinInp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); tryUnlockActiveNote(); }
      });
    }
    if (copyNoteBtn) {
      copyNoteBtn.addEventListener('click', (e) => {
        const cur = getActiveNoteObj();
        if (cur && cur.pin && !window.__unlockedNoteIds.has(cur.id)) {
          e.stopImmediatePropagation();
          showHudToast({ icon: '🔒', title: '请先输入密码解锁后再复制', duration: 1800, force: true, pulseKind: 'warn' });
        }
      }, true);
    }

    if (lockNoteBtn) {
      lockNoteBtn.addEventListener('click', () => {
        const cur = getActiveNoteObj();
        if (!cur) return;
        const isLocked = Boolean(cur.pin) && !window.__unlockedNoteIds.has(cur.id);
        if (isLocked) {
          if (noteUnlockPinInp) noteUnlockPinInp.focus();
          return;
        }
        if (cur.pin) {
          openV3Modal('🔒 便签加密管理', (body) => {
            body.innerHTML = `
              <div class="v3-row-sub">当前便签已设置 4 位数字密码，可立即上锁或取消加密：</div>
              <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
                <button id="btnRemoveNotePin" type="button" class="chip-subtle-btn danger-txt">移除密码</button>
                <button id="btnRelockNote" type="button" class="btn-save-task v3-save-btn">立即上锁</button>
              </div>
            `;
            body.querySelector('#btnRelockNote').addEventListener('click', () => {
              window.__unlockedNoteIds.delete(cur.id);
              if (ctx.renderNotes) ctx.renderNotes();
              closeV3Modal();
              showHudToast({ icon: '🔒', title: '当前便签已上锁', duration: 1600, force: true });
            });
            body.querySelector('#btnRemoveNotePin').addEventListener('click', () => {
              delete cur.pin;
              window.__unlockedNoteIds.delete(cur.id);
              saveAll();
              if (ctx.renderNotes) ctx.renderNotes();
              closeV3Modal();
              showHudToast({ icon: '🔓', title: '已移除当前便签加密密码', duration: 1800, force: true });
            });
          });
        } else {
          openV3Modal('🔒 给当前便签设置 4 位数字锁', (body) => {
            body.innerHTML = `
              <div class="v3-row-sub">设置后，该便签将折叠隐藏正文，需输入 4 位数字密码才能查看与复制：</div>
              <div class="v3-inline-action-row">
                <input id="newNotePinInp" type="password" inputmode="numeric" maxlength="4" class="dark-input v3-flex-input" placeholder="输入 4 位数字密码（如 1234）" />
                <button id="btnConfirmNotePin" type="button" class="btn-save-task v3-save-btn">上锁</button>
              </div>
            `;
            const inp = body.querySelector('#newNotePinInp');
            inp.focus();
            const doLock = () => {
              const pin = inp.value.trim();
              if (!/^\d{4}$/.test(pin)) {
                showHudToast({ icon: '⚠️', title: '请输入 4 位纯数字密码', duration: 1800, force: true, pulseKind: 'warn' });
                return;
              }
              cur.pin = pin;
              window.__unlockedNoteIds.delete(cur.id);
              saveAll();
              if (ctx.renderNotes) ctx.renderNotes();
              closeV3Modal();
              showHudToast({ icon: '🔒', title: '便签已加密上锁', duration: 1800, force: true, pulseKind: 'success' });
            };
            body.querySelector('#btnConfirmNotePin').addEventListener('click', doLock);
            inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); doLock(); } });
          });
        }
      });
    }

    // ---------------------------------------------------------------------
    // 11. STARTUP ITEMS MANAGER MODAL (opened from Page 6 电脑性能 footer)
    // ---------------------------------------------------------------------
    window.__openV3StartupModal = () => {
      openV3Modal('🚀 开机自启项精简管理（当前用户）', (body) => {
        const loadStartup = async () => {
          body.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:16px 0;">正在读取开机自启项...</div>';
          const list = await window.islandAPI.listStartupItems();
          body.innerHTML = '';
          if (!list || !list.length) {
            body.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:16px 0;">当前用户开机自启项很干净，暂无多余项目</div>';
            return;
          }
          list.forEach((it) => {
            const isSelf = it.name.includes('桌面灵动岛');
            const row = document.createElement('div');
            row.className = 'v3-list-row';
            row.innerHTML = `
              <div class="v3-row-main">
                <span class="v3-row-title"></span>
                <span class="v3-row-sub"></span>
              </div>
              <button type="button" class="chip-subtle-btn ${isSelf ? '' : 'danger-txt'}" ${isSelf ? 'disabled' : ''}>${isSelf ? '本软件' : '禁用'}</button>
            `;
            row.querySelector('.v3-row-title').textContent = it.name;
            row.querySelector('.v3-row-sub').textContent = it.command;
            if (!isSelf) {
              row.querySelector('button').addEventListener('click', async () => {
                const res = await window.islandAPI.disableStartupItem(it.name);
                if (res && res.ok) {
                  showHudToast({ icon: '🚀', title: `已禁用开机自启：${it.name}`, duration: 2000, force: true, pulseKind: 'success' });
                  loadStartup();
                } else {
                  showHudToast({ icon: '⚠️', title: '禁用失败，请稍后重试', duration: 1800, force: true, pulseKind: 'alert' });
                }
              });
            }
            body.appendChild(row);
          });
        };
        loadStartup();
      });
    };

    // ---------------------------------------------------------------------
    // 12. COLLAPSED PILL RIGHT-SIDE IDLE MICRO-WIDGET (CYCLE / FIXED / OFF)
    // ---------------------------------------------------------------------
    const pillRightWidget = document.getElementById('pillRightWidget');
    const pillRightModeSeg = document.getElementById('pillRightModeSeg');
    const pillRightFixedRow = document.getElementById('pillRightFixedRow');
    const pillWaveEl = document.getElementById('pillWave');
    const pillTimerBadgeEl = document.getElementById('pillTimerBadge');

    if (!['cycle', 'fixed', 'off'].includes(state.settings.pillRightMode)) {
      state.settings.pillRightMode = 'cycle';
    }
    const VALID_RIGHT_WIDGETS = ['time-weather', 'cpu-ram', 'market-spark', 'task-ring', 'net-speed', 'offwork', 'clock-dial'];
    if (!VALID_RIGHT_WIDGETS.includes(state.settings.pillRightFixed)) {
      state.settings.pillRightFixed = 'time-weather';
    }

    function syncPillRightSettingsUi() {
      const mode = state.settings.pillRightMode || 'cycle';
      const fixed = state.settings.pillRightFixed || 'time-weather';
      if (pillRightModeSeg) {
        pillRightModeSeg.querySelectorAll('.seg-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.rmode === mode);
        });
      }
      if (pillRightFixedRow) {
        pillRightFixedRow.classList.toggle('hidden', mode !== 'fixed');
        pillRightFixedRow.querySelectorAll('[data-rfixed]').forEach((b) => {
          b.classList.toggle('active', b.dataset.rfixed === fixed);
        });
      }
    }
    syncPillRightSettingsUi();

    if (pillRightModeSeg) {
      pillRightModeSeg.querySelectorAll('.seg-btn').forEach((b) => {
        b.addEventListener('click', () => {
          state.settings.pillRightMode = b.dataset.rmode || 'cycle';
          syncPillRightSettingsUi();
          saveAll();
          renderPillRightWidget();
        });
      });
    }
    if (pillRightFixedRow) {
      pillRightFixedRow.querySelectorAll('[data-rfixed]').forEach((b) => {
        b.addEventListener('click', () => {
          state.settings.pillRightFixed = b.dataset.rfixed || 'time-weather';
          syncPillRightSettingsUi();
          saveAll();
          renderPillRightWidget();
        });
      });
    }

    let pillRightCycleIdx = 0;
    let lastPillCycleSwitchTs = Date.now();

    function buildMiniClockSvg(now) {
      const h = now.getHours() % 12;
      const m = now.getMinutes();
      const s = now.getSeconds();
      const hDeg = (h + m / 60) * 30;
      const mDeg = (m + s / 60) * 6;
      const sDeg = s * 6;
      return `
        <svg class="pill-mini-dial" viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="14" fill="rgba(255,255,255,0.06)" stroke="rgba(148,163,184,0.45)" stroke-width="1.3"/>
          <line x1="16" y1="16" x2="16" y2="8.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" transform="rotate(${hDeg.toFixed(1)} 16 16)"/>
          <line x1="16" y1="16" x2="16" y2="6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity="0.88" transform="rotate(${mDeg.toFixed(1)} 16 16)"/>
          <line x1="16" y1="16" x2="16" y2="5.5" stroke="#60a5fa" stroke-width="0.9" stroke-linecap="round" transform="rotate(${sDeg.toFixed(1)} 16 16)"/>
          <circle cx="16" cy="16" r="1.5" fill="#60a5fa"/>
        </svg>
      `;
    }

    function renderSingleRightSlot(kind, now, hh, mm) {
      if (kind === 'time-weather') {
        const wIco = (document.getElementById('weatherIcon') || {}).textContent || '';
        const wTmp = (document.getElementById('weatherTemp') || {}).textContent || '';
        const sub = wTmp ? `${wIco} ${wTmp}` : `${now.getMonth() + 1}/${now.getDate()}`;
        return `<div class="pill-rw-slot"><span class="pill-rw-top">${hh}:${mm}</span><span class="pill-rw-sub">${sub}</span></div>`;
      }
      if (kind === 'cpu-ram') {
        const cpu = (document.getElementById('statCpu') || {}).textContent || '0%';
        const ram = (document.getElementById('statRam') || {}).textContent || '0%';
        return `<div class="pill-rw-slot"><span class="pill-rw-sub"><i class="pill-rw-dot cpu"></i>CPU ${cpu}</span><span class="pill-rw-sub"><i class="pill-rw-dot ram"></i>MEM ${ram}</span></div>`;
      }
      if (kind === 'net-speed') {
        const dn = (document.getElementById('statNetDown') || {}).textContent || '0K';
        const up = (document.getElementById('statNetUp') || {}).textContent || '0K';
        return `<div class="pill-rw-slot"><span class="pill-rw-sub"><i class="pill-rw-dot dn"></i>↓ ${dn}</span><span class="pill-rw-sub"><i class="pill-rw-dot up"></i>↑ ${up}</span></div>`;
      }
      if (kind === 'clock-dial') {
        return `<div class="pill-rw-slot" style="min-width:30px;align-items:center;">${buildMiniClockSvg(now)}</div>`;
      }
      if (kind === 'offwork') {
        if (state.settings.offWorkEnabled === false) {
          return '<div class="pill-rw-slot"><span class="pill-rw-sub">⏱ 下班提醒已关闭</span></div>';
        }
        const targetStr = state.settings.offWorkTime || '18:00';
        const [th, tm] = targetStr.split(':').map(Number);
        const curMin = now.getHours() * 60 + now.getMinutes();
        const tgtMin = (th || 18) * 60 + (tm || 0);
        const isWeekend = now.getDay() === 0 || now.getDay() === 6;
        if (isWeekend) {
          return `<div class="pill-rw-slot"><span class="pill-rw-top" style="color:#34d399;">周末</span><span class="pill-rw-sub">☕ 休息中</span></div>`;
        }
        if (curMin >= tgtMin) {
          return `<div class="pill-rw-slot"><span class="pill-rw-top" style="color:#34d399;">已下班</span><span class="pill-rw-sub">🎉 放松</span></div>`;
        }
        const diff = tgtMin - curMin;
        const rh = Math.floor(diff / 60);
        const rm = String(diff % 60).padStart(2, '0');
        return `<div class="pill-rw-slot"><span class="pill-rw-top">${rh}h${rm}m</span><span class="pill-rw-sub">距下班</span></div>`;
      }
      if (kind === 'market-spark') {
        const sparkEl = document.getElementById('marketSparkLine');
        const pathD = (sparkEl && sparkEl.getAttribute('d')) || 'M0 22 Q 45 20, 85 14 T 140 8';
        const strokeCol = (sparkEl && sparkEl.getAttribute('stroke')) || '#f87171';
        const goldTxt = ((document.getElementById('marketGoldPill') || {}).textContent || '').trim();
        const subLabel = goldTxt && !goldTxt.includes('--') ? goldTxt.slice(0, 10) : '行情走势';
        return `
          <div class="pill-rw-slot">
            <svg width="44" height="15" viewBox="0 0 140 28" preserveAspectRatio="none" style="display:block;">
              <path d="${pathD}" fill="none" stroke="${strokeCol}" stroke-width="3.2" stroke-linecap="round"/>
            </svg>
            <span class="pill-rw-sub">${subLabel}</span>
          </div>
        `;
      }
      if (kind === 'task-ring') {
        const tasks = Array.isArray(state.tasks) ? state.tasks : [];
        const total = tasks.length;
        const done = tasks.filter((t) => t.done).length;
        const ratio = total > 0 ? done / total : 1;
        const r = 10;
        const circ = 2 * Math.PI * r;
        const offset = circ * (1 - ratio);
        const arcCol = ratio >= 1 ? '#34d399' : '#60a5fa';
        return `
          <div class="pill-rw-slot">
            <div style="display:flex;align-items:center;gap:5px;">
              <div style="display:flex;flex-direction:column;align-items:flex-end;">
                <span class="pill-rw-top">待办</span>
                <span class="pill-rw-sub">✓ ${done}/${total}</span>
              </div>
              <svg width="24" height="24" viewBox="0 0 26 26" style="flex-shrink:0;">
                <circle cx="13" cy="13" r="${r}" fill="none" stroke="rgba(148,163,184,0.25)" stroke-width="2.6"/>
                <circle cx="13" cy="13" r="${r}" fill="none" stroke="${arcCol}" stroke-width="2.6" stroke-linecap="round"
                  stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 13 13)"/>
              </svg>
            </div>
          </div>
        `;
      }
      return '';
    }

    function renderPillRightWidget() {
      if (!pillRightWidget) return;
      const mode = state.settings.pillRightMode || 'cycle';
      const timerVisible = pillTimerBadgeEl && !pillTimerBadgeEl.classList.contains('hidden');
      if (mode === 'off' || timerVisible) {
        pillRightWidget.classList.add('hidden');
        return;
      }

      const now = new Date();
      const pw = Number(state.settings.pillWidth) || 280;
      const slotCount = pw >= 430 ? 3 : (pw >= 340 ? 2 : 1);

      let kinds = [];
      if (mode === 'cycle') {
        if (Date.now() - lastPillCycleSwitchTs >= 6000) {
          pillRightCycleIdx = (pillRightCycleIdx + 1) % VALID_RIGHT_WIDGETS.length;
          lastPillCycleSwitchTs = Date.now();
        }
        for (let step = 0; kinds.length < slotCount && step < VALID_RIGHT_WIDGETS.length; step++) {
          const cand = VALID_RIGHT_WIDGETS[(pillRightCycleIdx + step) % VALID_RIGHT_WIDGETS.length];
          if ((cand === 'clock-dial' && kinds.includes('time-weather')) || (cand === 'time-weather' && kinds.includes('clock-dial'))) {
            continue;
          }
          kinds.push(cand);
        }
      } else {
        const primary = state.settings.pillRightFixed || 'time-weather';
        const extras = ['cpu-ram', 'net-speed', 'time-weather', 'market-spark'].filter((k) => k !== primary);
        if (slotCount === 1) kinds = [primary];
        else if (slotCount === 2) kinds = [extras[0], primary];
        else kinds = [extras[0], extras[1], primary];
      }

      pillRightWidget.classList.remove('hidden');
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      pillRightWidget.innerHTML = kinds.map((k) => renderSingleRightSlot(k, now, hh, mm)).join('');
    }

    const pillWidthSliderEl = document.getElementById('pillWidthSlider');
    if (pillWidthSliderEl) {
      pillWidthSliderEl.addEventListener('input', () => renderPillRightWidget());
    }

    renderPillRightWidget();
    setInterval(renderPillRightWidget, 1000);

    // ---------------------------------------------------------------------
    // 12b. SETTINGS TOP HORIZONTAL TAB BAR (No endless scrolling!)
    // ---------------------------------------------------------------------
    const settingsTabBar = document.getElementById('settingsTabBar');
    const settingsScrollEl = document.querySelector('#settingsOverlay .settings-scroll');
    if (settingsTabBar && settingsScrollEl) {
      settingsScrollEl.classList.add('is-tabbed');
      const groups = [];
      let curIdx = -1;
      Array.from(settingsScrollEl.children).forEach((child) => {
        if (child.classList.contains('settings-group-title')) {
          curIdx += 1;
          groups[curIdx] = [];
          return;
        }
        if (child.classList.contains('settings-footer') || child.classList.contains('settings-credit-footer')) return;
        if (curIdx >= 0) groups[curIdx].push(child);
      });

      const activateSettingsTab = (idx) => {
        const safe = Math.max(0, Math.min(idx, groups.length - 1));
        settingsTabBar.querySelectorAll('.settings-tab-btn').forEach((b) => {
          b.classList.toggle('active', Number(b.dataset.settab) === safe);
        });
        groups.forEach((els, gi) => {
          const hide = gi !== safe;
          els.forEach((el) => el.classList.toggle('settab-hidden', hide));
        });
        // 动态面板按「当前分页里是否包含挂载点」来挂载，而不是写死分页序号，
        // 这样以后再调整分组顺序或增删分页也不会漏挂。
        const visibleEls = groups[safe] || [];
        const hasInTab = (id) => visibleEls.some((el) => el.id === id || (el.querySelector && el.querySelector('#' + id)));
        if (hasInTab('settingsTtsPanelMount') && typeof window.__mountSettingsTtsPanel === 'function') {
          window.__mountSettingsTtsPanel();
        }
        if (hasInTab('settingsAiPanelMount') && typeof window.__mountSettingsAiPanel === 'function') {
          window.__mountSettingsAiPanel();
        }
        if (hasInTab('notifyAppList') && typeof window.__mountNotifyPanel === 'function') {
          window.__mountNotifyPanel();
        }
        settingsScrollEl.scrollTop = 0;
      };

      settingsTabBar.querySelectorAll('.settings-tab-btn').forEach((b) => {
        b.addEventListener('click', () => activateSettingsTab(Number(b.dataset.settab) || 0));
      });
      activateSettingsTab(0);
    }

    // ---------------------------------------------------------------------
    // 12c. GLOBAL SHORTCUTS RECORDER (All empty by default — zero conflict)
    // ---------------------------------------------------------------------
    const SHORTCUT_DEFS = [
      { id: 'toggleIsland', label: '呼出 / 收起灵动岛' },
      { id: 'quickTask',    label: '快速新建待办' },
      { id: 'bossKey',      label: '老板键（防窥 / 隐藏）' },
      { id: 'pinWindow',    label: '窗口置顶 / 取消' },
      { id: 'snapLeft',     label: '当前窗口左半屏' },
      { id: 'snapRight',    label: '当前窗口右半屏' },
      { id: 'snapCenter',   label: '当前窗口居中分屏' },
      { id: 'fileSearch',   label: '打开文件快搜' },
      { id: 'netReset',     label: '一键网络重置' },
      { id: 'muteEnt',      label: '一键静音娱乐' },
      { id: 'lockScreen',   label: '一键锁屏' }
    ];
    const shortcutListEl = document.getElementById('shortcutList');
    const btnClearAllShortcuts = document.getElementById('btnClearAllShortcuts');
    if (!state.settings.shortcuts || typeof state.settings.shortcuts !== 'object') {
      state.settings.shortcuts = {};
    }

    const syncShortcutsToMain = async () => {
      if (!window.islandAPI.syncShortcuts) return;
      const res = await window.islandAPI.syncShortcuts(state.settings.shortcuts || {});
      if (res && Array.isArray(res.failed) && res.failed.length) {
        const f = res.failed[0];
        showHudToast({ icon: '⚠️', title: `快捷键 ${f.key} 已被其他软件占用`, duration: 2600, force: true });
      }
    };

    const keyEventToAccelerator = (e) => {
      const k = e.key;
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(k)) return '';
      const parts = [];
      if (e.ctrlKey) parts.push('Ctrl');
      if (e.altKey) parts.push('Alt');
      if (e.shiftKey) parts.push('Shift');
      if (e.metaKey) parts.push('Super');
      let keyName = k;
      if (k === ' ') keyName = 'Space';
      else if (k.length === 1) keyName = k.toUpperCase();
      else if (/^Arrow(Up|Down|Left|Right)$/.test(k)) keyName = k.replace('Arrow', '');
      // Require at least one modifier unless it's a function key (F1-F12)
      if (!parts.length && !/^F([1-9]|1[0-2])$/.test(keyName)) return '';
      parts.push(keyName);
      return parts.join('+');
    };

    let recordingAction = '';
    const renderShortcutList = () => {
      if (!shortcutListEl) return;
      shortcutListEl.innerHTML = '';
      SHORTCUT_DEFS.forEach((def) => {
        const val = String((state.settings.shortcuts && state.settings.shortcuts[def.id]) || '').trim();
        const isRec = recordingAction === def.id;
        const row = document.createElement('div');
        row.className = 'shortcut-row';
        row.innerHTML = `
          <span class="shortcut-lbl">${def.label}</span>
          <div class="shortcut-ctrl">
            <button type="button" class="shortcut-key-btn${isRec ? ' is-recording' : (val ? '' : ' is-empty')}">${isRec ? '请按下快捷键...' : (val || '未设置')}</button>
            <button type="button" class="shortcut-clear-btn${val ? '' : ' hidden'}" title="清除此快捷键">✕</button>
          </div>
        `;
        const keyBtn = row.querySelector('.shortcut-key-btn');
        const clrBtn = row.querySelector('.shortcut-clear-btn');
        keyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          recordingAction = isRec ? '' : def.id;
          renderShortcutList();
          if (recordingAction) keyBtn.focus();
        });
        clrBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          delete state.settings.shortcuts[def.id];
          if (recordingAction === def.id) recordingAction = '';
          saveAll();
          renderShortcutList();
          syncShortcutsToMain();
        });
        shortcutListEl.appendChild(row);
      });
    };

    window.addEventListener('keydown', (e) => {
      if (!recordingAction) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        recordingAction = '';
        renderShortcutList();
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        delete state.settings.shortcuts[recordingAction];
        recordingAction = '';
        saveAll();
        renderShortcutList();
        syncShortcutsToMain();
        return;
      }
      const accel = keyEventToAccelerator(e);
      if (!accel) return;
      state.settings.shortcuts[recordingAction] = accel;
      recordingAction = '';
      saveAll();
      renderShortcutList();
      syncShortcutsToMain();
    }, true);

    if (btnClearAllShortcuts) {
      btnClearAllShortcuts.addEventListener('click', () => {
        state.settings.shortcuts = {};
        recordingAction = '';
        saveAll();
        renderShortcutList();
        syncShortcutsToMain();
        showHudToast({ icon: '✓', title: '已清空所有全局快捷键', duration: 1800, force: true });
      });
    }
    window.addEventListener('island:settings-reset', () => {
      recordingAction = '';
      renderShortcutList();
    });
    renderShortcutList();
    syncShortcutsToMain();

    if (window.islandAPI.onShortcutTrigger) {
      const toolMap = {
        pinWindow: 'pin-window',
        snapLeft: 'snap-left',
        snapRight: 'snap-right',
        snapCenter: 'snap-center',
        fileSearch: 'file-search',
        netReset: 'net-reset',
        muteEnt: 'mute-ent',
        lockScreen: 'lock'
      };
      window.islandAPI.onShortcutTrigger((action) => {
        if (action === 'toggleIsland') {
          if (state.expanded) ctx.collapseIsland();
          else ctx.expandIsland();
        } else if (action === 'quickTask') {
          ctx.expandIsland();
          const openBtn = document.getElementById('openTaskListBtn');
          if (openBtn) openBtn.click();
          const newBtn = document.getElementById('toggleNewTaskFormBtn');
          if (newBtn) setTimeout(() => newBtn.click(), 60);
        } else if (action === 'bossKey') {
          state.settings.privacyBlur = !state.settings.privacyBlur;
          const chk = document.getElementById('chkPrivacyBlur');
          if (chk) chk.checked = state.settings.privacyBlur;
          if (state.expanded) ctx.collapseIsland();
          if (ctx.renderPill) ctx.renderPill();
          saveAll();
        } else if (toolMap[action]) {
          const tile = document.querySelector(`.tool-tile[data-tool="${toolMap[action]}"]`);
          if (tile) tile.click();
        }
      });
    }

    // ---------------------------------------------------------------------
    // 13. TASK LIST: SMART DOCUMENT / SPREADSHEET BATCH IMPORTER + AI CLASSIFY
    // ---------------------------------------------------------------------
    const btnTaskModeSingle = document.getElementById('btnTaskModeSingle');
    const btnTaskModeBatch = document.getElementById('btnTaskModeBatch');
    const btnTaskModeDoc = document.getElementById('btnTaskModeDoc');
    const taskDocImportPanel = document.getElementById('taskDocImportPanel');
    const btnPickTaskDoc = document.getElementById('btnPickTaskDoc');
    const docImportFileName = document.getElementById('docImportFileName');
    const btnAiClassifyDoc = document.getElementById('btnAiClassifyDoc');
    const inputDocFilterTag = document.getElementById('inputDocFilterTag');
    const docDetectedTagsRow = document.getElementById('docDetectedTagsRow');
    const docImportPreviewList = document.getElementById('docImportPreviewList');
    const docImportSummary = document.getElementById('docImportSummary');
    const btnConfirmDocImport = document.getElementById('btnConfirmDocImport');

    if (btnTaskModeDoc && taskDocImportPanel) {
      const formEl = document.getElementById('newTaskForm');
      const singleInput = document.getElementById('inputTaskTitle');
      const batchInput = document.getElementById('inputBatchTasks');
      const batchHint = document.getElementById('taskBatchHint');
      const extraFormRows = formEl
        ? Array.from(formEl.querySelectorAll(':scope > .form-row-2, :scope > .form-bottom-row'))
        : [];

      let docItems = [];
      let docDetectedTags = [];
      let activeDocTag = '';
      const btnDownloadDocTemplate = document.getElementById('btnDownloadDocTemplate');

      const setDocMode = (on) => {
        btnTaskModeDoc.classList.toggle('active', on);
        if (btnDownloadDocTemplate) btnDownloadDocTemplate.classList.toggle('hidden', !on);
        if (on) {
          if (btnTaskModeSingle) btnTaskModeSingle.classList.remove('active');
          if (btnTaskModeBatch) btnTaskModeBatch.classList.remove('active');
          if (singleInput) singleInput.classList.add('hidden');
          if (batchInput) batchInput.classList.add('hidden');
          if (batchHint) batchHint.classList.add('hidden');
          extraFormRows.forEach((r) => r.classList.add('hidden'));
          taskDocImportPanel.classList.remove('hidden');
        } else {
          taskDocImportPanel.classList.add('hidden');
          extraFormRows.forEach((r) => r.classList.remove('hidden'));
        }
      };

      if (btnDownloadDocTemplate && window.islandAPI.saveTaskTemplate) {
        btnDownloadDocTemplate.addEventListener('click', async () => {
          const res = await window.islandAPI.saveTaskTemplate();
          if (res && res.ok) {
            showHudToast({ icon: '📄', title: '模板已保存到桌面/指定路径', duration: 2200, force: true, pulseKind: 'success' });
          } else if (res && res.error) {
            showHudToast({ icon: '⚠️', title: `保存失败：${res.error}`, duration: 2400, force: true });
          }
        });
      }

      btnTaskModeDoc.addEventListener('click', () => setDocMode(true));
      if (btnTaskModeSingle) btnTaskModeSingle.addEventListener('click', () => setDocMode(false));
      if (btnTaskModeBatch) btnTaskModeBatch.addEventListener('click', () => setDocMode(false));

      const getMatchedDocItems = () => {
        const kw = (inputDocFilterTag ? inputDocFilterTag.value : '').trim().toLowerCase();
        return docItems.filter((it) => {
          if (activeDocTag) {
            const hasTag = (Array.isArray(it.tags) && it.tags.includes(activeDocTag))
              || it.category === activeDocTag
              || String(it.raw || '').includes(activeDocTag);
            if (!hasTag) return false;
          }
          if (kw) {
            const hay = `${it.raw || ''} ${it.title || ''} ${it.category || ''} ${it.note || ''} ${(it.tags || []).join(' ')}`.toLowerCase();
            if (!hay.includes(kw)) return false;
          }
          return true;
        });
      };

      const renderDocTags = () => {
        if (!docDetectedTagsRow) return;
        if (!docDetectedTags.length) {
          docDetectedTagsRow.classList.add('hidden');
          return;
        }
        docDetectedTagsRow.classList.remove('hidden');
        docDetectedTagsRow.innerHTML = '';
        const makePill = (label, val) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `sound-preset-pill${activeDocTag === val ? ' active' : ''}`;
          b.textContent = label;
          b.addEventListener('click', () => {
            activeDocTag = activeDocTag === val ? '' : val;
            renderDocTags();
            renderDocPreview();
          });
          docDetectedTagsRow.appendChild(b);
        };
        makePill(`全部(${docItems.length})`, '');
        docDetectedTags.forEach((tg) => makePill(tg, tg));
      };

      const DOC_CATS = ['工作', '学习', '紧急', '个人'];
      const renderDocPreview = () => {
        if (!docImportPreviewList) return;
        const matched = getMatchedDocItems();
        docImportPreviewList.innerHTML = '';
        if (!matched.length) {
          docImportPreviewList.innerHTML = `<div class="doc-empty-hint">${docItems.length ? '当前筛选条件下无匹配条目' : '选择或直接拖拽表格 / 文档到此处，按标记筛选并批量导入'}</div>`;
        } else {
          matched.forEach((it) => {
            const row = document.createElement('label');
            row.className = 'doc-preview-row';
            const catCls = it.category === '紧急' ? 'cat-urgent' : (it.category === '学习' ? 'cat-study' : (it.category === '个人' ? 'cat-personal' : ''));
            const subParts = [];
            if (it.note) subParts.push(it.note);
            if (it.remindTime) subParts.push(`⏰ ${it.remindTime}`);
            if (it.tags && it.tags.length) subParts.push(it.tags.map((t) => `#${t}`).join(' '));
            row.innerHTML = `
              <input type="checkbox" ${it._checked !== false ? 'checked' : ''} />
              <div class="doc-preview-main">
                <span class="doc-preview-title"></span>
                ${subParts.length ? `<span class="doc-preview-sub"></span>` : ''}
              </div>
              <span class="doc-cat-pill ${catCls}" title="点击切换分类">${it.category || '工作'}</span>
            `;
            row.querySelector('.doc-preview-title').textContent = it.title;
            const subEl = row.querySelector('.doc-preview-sub');
            if (subEl) subEl.textContent = subParts.join(' · ');
            row.querySelector('input').addEventListener('change', (e) => {
              it._checked = e.target.checked;
              syncDocSummary();
            });
            row.querySelector('.doc-cat-pill').addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              const ci = DOC_CATS.indexOf(it.category || '工作');
              it.category = DOC_CATS[(ci + 1) % DOC_CATS.length];
              renderDocPreview();
            });
            docImportPreviewList.appendChild(row);
          });
        }
        syncDocSummary();
      };

      const btnDocToggleAll = document.getElementById('btnDocToggleAll');
      const btnDocClear = document.getElementById('btnDocClear');
      const inputDocBatchNote = document.getElementById('inputDocBatchNote');
      const btnDocBatchRemind = document.getElementById('btnDocBatchRemind');
      const docBatchRemindText = document.getElementById('docBatchRemindText');
      let docBatchRemindTime = '';

      if (btnDocBatchRemind && ctx.openCustomTimePicker) {
        btnDocBatchRemind.addEventListener('click', () => {
          ctx.openCustomTimePicker({
            title: '批量提醒时间',
            value: docBatchRemindTime || '18:00',
            allowClear: true,
            onConfirm: (val) => {
              docBatchRemindTime = val || '';
              if (docBatchRemindText) {
                docBatchRemindText.textContent = docBatchRemindTime ? `⏰ ${docBatchRemindTime}` : '⏰ 提醒';
              }
            }
          });
        });
      }

      const syncDocSummary = () => {
        const matched = getMatchedDocItems();
        const selected = matched.filter((it) => it._checked !== false);
        const isAllSelected = matched.length > 0 && selected.length === matched.length;
        if (docImportSummary) docImportSummary.textContent = `匹配 ${matched.length} · 已选 ${selected.length}`;
        if (btnDocToggleAll) {
          btnDocToggleAll.disabled = matched.length === 0;
          btnDocToggleAll.classList.toggle('is-all', isAllSelected);
        }
        if (btnDocClear) {
          btnDocClear.disabled = docItems.length === 0 && !(inputDocFilterTag && inputDocFilterTag.value.trim());
        }
        if (btnConfirmDocImport) {
          btnConfirmDocImport.disabled = selected.length === 0;
          btnConfirmDocImport.textContent = selected.length ? `确认导入 (${selected.length})` : '确认导入';
        }
        if (btnAiClassifyDoc) btnAiClassifyDoc.disabled = matched.length === 0;
      };

      if (btnDocToggleAll) {
        btnDocToggleAll.addEventListener('click', () => {
          const matched = getMatchedDocItems();
          if (!matched.length) return;
          const allChecked = matched.every((it) => it._checked !== false);
          matched.forEach((it) => { it._checked = !allChecked; });
          renderDocPreview();
        });
      }

      if (btnDocClear) {
        btnDocClear.addEventListener('click', () => {
          docItems = [];
          docDetectedTags = [];
          activeDocTag = '';
          docBatchRemindTime = '';
          if (inputDocFilterTag) inputDocFilterTag.value = '';
          if (inputDocBatchNote) inputDocBatchNote.value = '';
          if (docBatchRemindText) docBatchRemindText.textContent = '⏰ 提醒';
          if (docImportFileName) {
            docImportFileName.textContent = '支持 .xlsx / .csv / .txt / .md';
            docImportFileName.title = '';
          }
          renderDocTags();
          renderDocPreview();
        });
      }

      if (inputDocFilterTag) {
        inputDocFilterTag.addEventListener('input', renderDocPreview);
      }

      const applyParsedDocResult = (res) => {
        if (!res || res.canceled) return;
        if (!res.ok) {
          showHudToast({ icon: '⚠️', title: res.error || '文件解析失败', duration: 2400, force: true });
          return;
        }
        docItems = (res.items || []).map((x) => ({ ...x, _checked: true }));
        docDetectedTags = res.detectedTags || [];
        activeDocTag = '';
        if (inputDocFilterTag) inputDocFilterTag.value = '';
        if (docImportFileName) {
          docImportFileName.textContent = `${res.fileName}（${docItems.length}条）`;
          docImportFileName.title = res.fileName;
        }
        renderDocTags();
        renderDocPreview();
      };

      if (btnPickTaskDoc && window.islandAPI.pickTaskImportFile) {
        btnPickTaskDoc.addEventListener('click', async () => {
          const res = await window.islandAPI.pickTaskImportFile();
          applyParsedDocResult(res);
        });
      }

      // Direct Drag & Drop onto the preview box (stops global shelf overlay from intercepting)
      if (taskDocImportPanel && docImportPreviewList && window.islandAPI.parseTaskImportPath) {
        ['dragenter', 'dragover'].forEach((ev) => {
          taskDocImportPanel.addEventListener(ev, (e) => {
            e.preventDefault();
            e.stopPropagation();
            docImportPreviewList.classList.add('is-dragover');
          });
        });
        ['dragleave', 'dragend'].forEach((ev) => {
          taskDocImportPanel.addEventListener(ev, (e) => {
            if (!taskDocImportPanel.contains(e.relatedTarget)) {
              docImportPreviewList.classList.remove('is-dragover');
            }
          });
        });
        taskDocImportPanel.addEventListener('drop', async (e) => {
          e.preventDefault();
          e.stopPropagation();
          docImportPreviewList.classList.remove('is-dragover');
          const dropOv = document.getElementById('dropOverlay');
          if (dropOv) dropOv.classList.add('hidden');
          const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
          if (file && file.path) {
            const res = await window.islandAPI.parseTaskImportPath(file.path);
            applyParsedDocResult(res);
          }
        });
      }

      if (btnAiClassifyDoc && window.islandAPI.aiClassifyTasks) {
        btnAiClassifyDoc.addEventListener('click', async () => {
          const matched = getMatchedDocItems().filter((it) => it._checked !== false);
          if (!matched.length) return;
          const orig = btnAiClassifyDoc.textContent;
          btnAiClassifyDoc.disabled = true;
          btnAiClassifyDoc.textContent = 'AI 整理中...';
          try {
            const res = await window.islandAPI.aiClassifyTasks({ items: matched });
            if (res && res.ok && Array.isArray(res.items) && res.items.length) {
              res.items.forEach((aiIt, i) => {
                if (matched[i]) {
                  matched[i].title = aiIt.title || matched[i].title;
                  matched[i].category = aiIt.category || matched[i].category;
                  matched[i].note = aiIt.note || matched[i].note;
                  if (aiIt.remindTime) matched[i].remindTime = aiIt.remindTime;
                }
              });
              renderDocPreview();
              showHudToast({ icon: '✨', title: `AI 已智能分类 ${res.items.length} 条任务`, duration: 2200, force: true, pulseKind: 'success' });
            } else {
              showHudToast({ icon: '⚠️', title: (res && res.error) || 'AI 分类失败', duration: 2600, force: true });
            }
          } finally {
            btnAiClassifyDoc.disabled = false;
            btnAiClassifyDoc.textContent = orig;
          }
        });
      }

      if (btnConfirmDocImport) {
        btnConfirmDocImport.addEventListener('click', () => {
          const selected = getMatchedDocItems().filter((it) => it._checked !== false);
          if (!selected.length) return;
          const batchNote = (inputDocBatchNote ? inputDocBatchNote.value : '').trim();
          const existingSet = new Set(
            (state.tasks || []).filter((t) => !t.done).map((t) => String(t.title || '').trim().toLowerCase())
          );
          const now = Date.now();
          let added = 0;
          let skipped = 0;
          selected.forEach((it, idx) => {
            const norm = String(it.title || '').trim().toLowerCase();
            if (!norm || existingSet.has(norm)) {
              skipped += 1;
              return;
            }
            existingSet.add(norm);
            const finalNote = batchNote
              ? (it.note ? `${it.note} · ${batchNote}` : batchNote).slice(0, 40)
              : (it.note || '');
            const finalRemind = docBatchRemindTime || it.remindTime || '';
            state.tasks.unshift({
              id: `task-doc-${now}-${idx}`,
              title: it.title,
              category: it.category || '工作',
              statusText: '待进行',
              note: finalNote,
              remindTime: finalRemind,
              dailyRepeat: false,
              repeatCycle: 'none',
              done: false,
              createdAt: now - idx
            });
            added += 1;
          });
          if (added > 0) {
            saveAll();
            renderAllTasks();
            playChime('remind');
            if (window.__cowMascotReact) window.__cowMascotReact('salute', `已导入 ${added} 条！`, 'anim-pop', 3200);
          }
          const msg = skipped > 0
            ? `已导入 ${added} 条（自动跳过 ${skipped} 条重复）`
            : `成功批量导入 ${added} 条待办任务`;
          showHudToast({ icon: '📋', title: msg, duration: 2600, force: true, pulseKind: 'success' });
          if (formEl) formEl.classList.add('hidden');
          setDocMode(false);
        });
      }
    }
  }

  if (window.__islandCtx) bootV3();
  else window.addEventListener('island:ready', bootV3, { once: true });
})();
