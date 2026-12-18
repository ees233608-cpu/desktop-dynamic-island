// =========================================================================
// PAGE 7: STUDY KNOWLEDGE & AI MODULE (PLAN C — HERO FLASHCARD)
// Features: 单词本 + 感悟库 + AI 服务 + Edge-TTS 朗读语音(中英独立语速) + 个人平台双向互通
// =========================================================================
(function () {
  const ZH_VOICES = [
    '温柔女声', '豆包女声', '小说女声', '活泼女声', '沉稳男声',
    '说书男声', '热血解说', '年轻男声', '阳光男声', '少年男声',
    '俏皮童声', '播音男声', '新闻主播', '东北小北', '陕西小妮'
  ];
  const EN_VOICES = ['Jenny', 'Guy', 'Aria', 'Davis', 'Amber', 'Emma', 'Brian'];

  function mountCustomDropdown(container, { value, options, onChange }) {
    container.innerHTML = '';
    container.className = 'study-cselect';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'study-cselect-trigger';
    const lbl = document.createElement('span');
    lbl.className = 'study-cselect-label';
    const arrow = document.createElement('span');
    arrow.className = 'study-cselect-arrow';
    arrow.textContent = '▾';
    trigger.appendChild(lbl);
    trigger.appendChild(arrow);

    const menu = document.createElement('div');
    menu.className = 'study-cselect-menu hidden';

    let curVal = value;
    const renderOptions = (opts) => {
      menu.innerHTML = '';
      opts.forEach((opt) => {
        const val = typeof opt === 'string' ? opt : opt.value;
        const text = typeof opt === 'string' ? opt : (opt.label || opt.value);
        const badge = typeof opt === 'object' ? (opt.badge || '') : '';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `study-cselect-opt${val === curVal ? ' active' : ''}`;
        btn.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></span>${badge ? `<span class="ai-tier-badge${badge === '通用' ? ' general' : ''}">${badge}</span>` : ''}`;
        btn.querySelector('span').textContent = text;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          curVal = val;
          lbl.textContent = text;
          menu.classList.add('hidden');
          renderOptions(opts);
          if (onChange) onChange(val);
        });
        menu.appendChild(btn);
      });
      const matched = opts.find((o) => (typeof o === 'string' ? o : o.value) === curVal);
      lbl.textContent = matched ? (typeof matched === 'string' ? matched : (matched.label || matched.value)) : (curVal || '请选择');
    };

    renderOptions(options);
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const wasHidden = menu.classList.contains('hidden');
      document.querySelectorAll('.study-cselect-menu').forEach((m) => m.classList.add('hidden'));
      if (wasHidden) menu.classList.remove('hidden');
    });

    container.appendChild(trigger);
    container.appendChild(menu);

    return {
      getValue: () => curVal,
      setValue: (v) => { curVal = v; renderOptions(options); },
      setOptions: (newOpts, newVal) => {
        options = newOpts;
        if (newVal !== undefined) curVal = newVal;
        renderOptions(options);
      }
    };
  }

  document.addEventListener('click', () => {
    document.querySelectorAll('.study-cselect-menu').forEach((m) => m.classList.add('hidden'));
  });

  function bootStudyPage() {
    const ctx = window.__islandCtx;
    if (!ctx || !window.islandAPI || !window.islandAPI.studySyncLoad) return;
    const { showHudToast } = ctx;

    const tabStudyWords = document.getElementById('tabStudyWords');
    const tabStudyInsights = document.getElementById('tabStudyInsights');
    const tabStudyVideos = document.getElementById('tabStudyVideos');
    const btnStudyTagFilter = document.getElementById('btnStudyTagFilter');
    const studyTagFilterMenu = document.getElementById('studyTagFilterMenu');
    const btnStudyAllList = document.getElementById('btnStudyAllList');
    const studyTotalCount = document.getElementById('studyTotalCount');
    const studyTextHero = document.getElementById('studyTextHero');
    const studyVideoHero = document.getElementById('studyVideoHero');
    const btnStudyVideoPlay = document.getElementById('btnStudyVideoPlay');
    const studyVidThumbImg = document.getElementById('studyVidThumbImg');
    const studyVidProgFill = document.getElementById('studyVidProgFill');
    const studyVidTitle = document.getElementById('studyVidTitle');
    const studyVidCounter = document.getElementById('studyVidCounter');
    const studyVidSummary = document.getElementById('studyVidSummary');
    const studyVidTags = document.getElementById('studyVidTags');
    const btnStudyImportVideo = document.getElementById('btnStudyImportVideo');
    const studyHeroTitle = document.getElementById('studyHeroTitle');
    const studyHeroBody = document.getElementById('studyHeroBody');
    const studyHeroFooter = document.getElementById('studyHeroFooter');
    const studyHeroCounter = document.getElementById('studyHeroCounter');
    const btnStudySpeak = document.getElementById('btnStudySpeak');
    const inputStudyQuick = document.getElementById('inputStudyQuick');
    const btnStudyRandom = document.getElementById('btnStudyRandom');
    const btnStudyPrev = document.getElementById('btnStudyPrev');
    const btnStudyNext = document.getElementById('btnStudyNext');
    const studySubDrawer = document.getElementById('studySubDrawer');
    const btnCloseStudyDrawer = document.getElementById('btnCloseStudyDrawer');
    const studyDrawerTitle = document.getElementById('studyDrawerTitle');
    const studyDrawerBody = document.getElementById('studyDrawerBody');

    if (!tabStudyWords || !studyHeroTitle) return;

    const studyState = {
      tab: 'words', // 'words' | 'insights' | 'videos'
      activeTag: '',
      wordIdx: 0,
      insightIdx: 0,
      videoIdx: 0,
      words: [],
      insights: [],
      videos: [],
      ai: { url: 'https://api.deepseek.com/v1/chat/completions', apiKey: '', model: 'deepseek-chat' },
      tts: { zhVoice: '温柔女声', enVoice: 'Jenny', zhRate: 100, enRate: 100, readMode: 'both' },
      linked: false,
      filePath: '',
      discoveredModels: [],
      aiStatus: 'idle', // 'idle' | 'ok' | 'err'
      aiStatusText: '',
      busy: false
    };

    let activeAudio = null;
    let speakSeqToken = 0;
    let prefetchTimer = null;

    function buildSpeakSegmentsForItem(isWords, item) {
      if (!item) return [];
      const readBoth = (studyState.tts.readMode || 'both') === 'both';
      if (isWords) {
        const segs = [];
        if (item.word) segs.push({ text: item.word, lang: 'en' });
        if (readBoth && item.trans) {
          const cleanTrans = String(item.trans)
            .replace(/\b(?:n|v|vt|vi|adj|adv|prep|conj|pron|int|art)\.\s*/gi, '')
            .replace(/\s*\/\s*/g, '，')
            .trim();
          if (cleanTrans) segs.push({ text: cleanTrans, lang: 'zh' });
        }
        return segs;
      }
      const rawTxt = String(item.raw || '').trim();
      const sumTxt = String(item.summary || '').trim();
      if (!rawTxt && !sumTxt) return [];
      if (readBoth && rawTxt && sumTxt && sumTxt !== rawTxt) {
        const sep = /[。！？.!?]$/.test(rawTxt) ? '' : '。';
        return [{ text: `${rawTxt}${sep}${sumTxt}`, lang: 'zh' }];
      }
      return [{ text: rawTxt || sumTxt, lang: 'zh' }];
    }

    function getItemTags(tab, item) {
      if (!item) return [];
      const set = new Set();
      if (Array.isArray(item.tags)) {
        item.tags.forEach((tg) => {
          const clean = String(tg || '').trim();
          if (clean) set.add(clean);
        });
      }
      if (tab === 'words') {
        const trans = String(item.trans || '');
        const word = String(item.word || '').trim();
        const posRules = [
          [/\b(?:vt|vi|v)\.|动词/i, '动词'],
          [/\bn\.|名词/i, '名词'],
          [/\badj\.|形容词/i, '形容词'],
          [/\badv\.|副词/i, '副词'],
          [/\bprep\.|介词/i, '介词'],
          [/\bconj\.|连词/i, '连词'],
          [/\bpron\.|代词/i, '代词'],
          [/\bint\.|感叹词/i, '感叹词'],
          [/\bart\.|冠词/i, '冠词'],
          [/\bnum\.|数词/i, '数词'],
          [/\baux\.|助动词/i, '助动词']
        ];
        posRules.forEach(([re, label]) => {
          if (re.test(trans)) set.add(label);
        });
        if (/\s+/.test(word)) set.add('短语');
        if (set.size === 0) set.add('通用词汇');
      }
      return Array.from(set);
    }

    function getFilteredList(tab = studyState.tab) {
      const src = tab === 'words' ? studyState.words : (tab === 'videos' ? studyState.videos : studyState.insights);
      if (!studyState.activeTag) return src;
      return src.filter((it) => getItemTags(tab, it).includes(studyState.activeTag));
    }

    function syncTagFilterBtn() {
      if (!btnStudyTagFilter) return;
      const lbl = document.getElementById('studyTagFilterText');
      if (studyState.activeTag) {
        const shortTag = studyState.activeTag.length > 3 ? `${studyState.activeTag.slice(0, 3)}…` : studyState.activeTag;
        if (lbl) lbl.textContent = shortTag;
        btnStudyTagFilter.title = `当前标签筛选：${studyState.activeTag}（点击切换或清除）`;
        btnStudyTagFilter.classList.add('active');
      } else {
        if (lbl) lbl.textContent = '标签';
        btnStudyTagFilter.title = '按标签分类筛选';
        btnStudyTagFilter.classList.remove('active');
      }
    }

    if (btnStudyTagFilter) {
      btnStudyTagFilter.addEventListener('click', () => {
        const tab = studyState.tab;
        const src = tab === 'words' ? studyState.words : (tab === 'videos' ? studyState.videos : studyState.insights);
        const tabLabel = tab === 'words' ? '单词' : (tab === 'videos' ? '视频' : '词语');
        const counts = new Map();
        src.forEach((it) => {
          getItemTags(tab, it).forEach((tg) => {
            counts.set(tg, (counts.get(tg) || 0) + 1);
          });
        });
        const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);

        openStudyDrawer(`${tabLabel}标签分类 (${sorted.length})`, (body) => {
          body.innerHTML = `
            <input id="studyTagSearchInp" type="text" class="dark-input" placeholder="搜索标签名称..." style="height:34px;flex-shrink:0;" />
            <div id="studyTagDrawerCard" class="study-tag-drawer-card"></div>
          `;
          const inp = body.querySelector('#studyTagSearchInp');
          const card = body.querySelector('#studyTagDrawerCard');

          const renderTags = () => {
            const q = (inp.value || '').trim().toLowerCase();
            card.innerHTML = '';

            if (!q) {
              const allBtn = document.createElement('button');
              allBtn.type = 'button';
              allBtn.className = `study-tag-opt${!studyState.activeTag ? ' active' : ''}`;
              allBtn.innerHTML = `<span>全部</span><span class="tag-cnt">${src.length}</span>`;
              allBtn.addEventListener('click', () => {
                studyState.activeTag = '';
                studyState.wordIdx = 0;
                studyState.insightIdx = 0;
                studyState.videoIdx = 0;
                closeStudyDrawer();
                renderHero();
              });
              card.appendChild(allBtn);
            }

            const matched = sorted.filter(([tg]) => !q || tg.toLowerCase().includes(q));
            if (!matched.length) {
              const empty = document.createElement('div');
              empty.className = 'shelf-empty';
              empty.style.cssText = 'width:100%;text-align:center;padding:18px 0;';
              empty.textContent = q ? '未找到匹配标签' : '当前分类暂无标签';
              card.appendChild(empty);
              return;
            }

            matched.forEach(([tg, cnt]) => {
              const b = document.createElement('button');
              b.type = 'button';
              b.className = `study-tag-opt${studyState.activeTag === tg ? ' active' : ''}`;
              b.innerHTML = `<span></span><span class="tag-cnt">${cnt}</span>`;
              b.querySelector('span').textContent = tg;
              b.addEventListener('click', () => {
                studyState.activeTag = studyState.activeTag === tg ? '' : tg;
                studyState.wordIdx = 0;
                studyState.insightIdx = 0;
                studyState.videoIdx = 0;
                closeStudyDrawer();
                renderHero();
              });
              card.appendChild(b);
            });
          };

          inp.addEventListener('input', renderTags);
          renderTags();
        });
      });
    }

    function getCurrentSpeakSegments() {
      const isWords = studyState.tab === 'words';
      const list = getFilteredList();
      const idx = isWords ? studyState.wordIdx : studyState.insightIdx;
      const item = list[idx];
      return buildSpeakSegmentsForItem(isWords, item);
    }

    function schedulePrefetchCurrent() {
      if (!window.islandAPI.studyTtsPrefetch) return;
      clearTimeout(prefetchTimer);
      prefetchTimer = setTimeout(() => {
        const segs = getCurrentSpeakSegments();
        segs.forEach((seg) => {
          window.islandAPI.studyTtsPrefetch({ text: seg.text, lang: seg.lang, tts: studyState.tts }).catch(() => {});
        });
      }, 220);
    }

    function playAudioUrlOnce(url, token) {
      return new Promise((resolve) => {
        if (token !== speakSeqToken) return resolve(false);
        const audio = new Audio(url);
        activeAudio = audio;
        audio.onended = () => resolve(true);
        audio.onerror = () => resolve(false);
        audio.play().catch(() => resolve(false));
      });
    }

    async function speakSegments(segs) {
      if (!Array.isArray(segs) || !segs.length) return;
      const myToken = ++speakSeqToken;
      if (activeAudio) {
        try { activeAudio.pause(); } catch {}
        activeAudio = null;
      }
      if (btnStudySpeak) btnStudySpeak.classList.add('speaking');
      try {
        // Fire all segment TTS requests in parallel so segment 2 is ready before segment 1 ends
        const reqPromises = segs.map((seg) => {
          const clean = String(seg.text || '').trim();
          if (!clean) return Promise.resolve({ clean: '', res: null });
          const lang = seg.lang || (/^[\x00-\x7F\s\p{P}]+$/u.test(clean) ? 'en' : 'zh');
          return window.islandAPI.studyTtsSpeak({ text: clean, lang, tts: studyState.tts })
            .then((res) => ({ clean, res }))
            .catch(() => ({ clean, res: null }));
        });
        for (const p of reqPromises) {
          if (myToken !== speakSeqToken) break;
          const { clean, res } = await p;
          if (!clean || myToken !== speakSeqToken) break;
          if (res && res.ok && res.audioDataUrl) {
            await playAudioUrlOnce(res.audioDataUrl, myToken);
          } else if (window.islandAPI.speakText) {
            window.islandAPI.speakText(clean);
          }
        }
      } finally {
        if (myToken === speakSeqToken && btnStudySpeak) {
          btnStudySpeak.classList.remove('speaking');
        }
      }
    }

    async function speakWithEdgeTts(text, lang = 'auto') {
      const clean = String(text || '').trim();
      if (!clean) return;
      const effLang = lang === 'auto' ? (/^[\x00-\x7F\s\p{P}]+$/u.test(clean) ? 'en' : 'zh') : lang;
      await speakSegments([{ text: clean, lang: effLang }]);
    }

    async function persistStudy(writeExternal = true) {
      const res = await window.islandAPI.studySyncSave({
        words: studyState.words,
        insights: studyState.insights,
        videos: studyState.videos,
        ai: studyState.ai,
        models: studyState.discoveredModels,
        tts: studyState.tts,
        writeExternal
      });
      if (res && res.filePath) studyState.filePath = res.filePath;
      if (res && typeof res.syncedExternal === 'boolean') studyState.linked = res.syncedExternal || studyState.linked;
      return res;
    }

    async function loadStudyData(overridePath = '', silent = true) {
      const res = await window.islandAPI.studySyncLoad(overridePath || undefined);
      if (res && res.ok) {
        studyState.words = Array.isArray(res.words) ? res.words : [];
        studyState.insights = Array.isArray(res.insights) ? res.insights : [];
        studyState.videos = Array.isArray(res.videos) ? res.videos : [];
        if (res.ai) studyState.ai = { ...studyState.ai, ...res.ai };
        if (Array.isArray(res.models) && res.models.length) {
          studyState.discoveredModels = res.models.map((m) => typeof m === 'string'
            ? { id: m, kind: '文本', tier: '通用' }
            : { id: m.id, kind: m.kind === 'chat' ? '文本' : (m.kind || '文本'), tier: m.tier === 'fast' ? '极速' : (m.tier === 'general' ? '通用' : (m.tier || '通用')) }
          );
        }
        if (res.tts) {
          studyState.tts = {
            zhVoice: res.tts.zhVoice === '甜美少女' ? '豆包女声' : (res.tts.zhVoice || '温柔女声'),
            enVoice: res.tts.enVoice || 'Jenny',
            zhRate: Number(res.tts.zhRate || res.tts.rate) || 100,
            enRate: Number(res.tts.enRate || res.tts.rate) || 100,
            readMode: res.tts.readMode === 'title' ? 'title' : 'both'
          };
        }
        studyState.linked = Boolean(res.linked);
        studyState.filePath = res.filePath || '';
        if (studyState.ai.url && studyState.ai.apiKey && studyState.ai.model) {
          studyState.aiStatus = 'ok';
          studyState.aiStatusText = '已连接';
        }
        // 数据回来后把 AI 配置回填到已挂载的设置面板（修复重启后 API Key 显示为空的问题）
        if (typeof syncAiPanelFromStudy === 'function') syncAiPanelFromStudy();
        // 数据晚到：若「朗读语音」面板已挂载，按最新音色重新回填
        const ttsMountEl = document.getElementById('settingsTtsPanelMount');
        if (ttsMountEl && ttsMountEl.dataset.mounted === '1' && typeof window.__mountSettingsTtsPanel === 'function') {
          window.__mountSettingsTtsPanel();
        }
        renderHero();
        if (!silent) {
          showHudToast({
            icon: '⇄',
            title: `已同步：${studyState.words.length} 个单词 · ${studyState.insights.length} 条感悟`,
            duration: 2200,
            force: true,
            pulseKind: 'success'
          });
        }
      }
    }

    function renderHero() {
      const isWords = studyState.tab === 'words';
      const isInsights = studyState.tab === 'insights';
      const isVideos = studyState.tab === 'videos';
      tabStudyWords.classList.toggle('active', isWords);
      tabStudyInsights.classList.toggle('active', isInsights);
      if (tabStudyVideos) tabStudyVideos.classList.toggle('active', isVideos);

      if (studyTextHero) studyTextHero.classList.toggle('hidden', isVideos);
      if (studyVideoHero) studyVideoHero.classList.toggle('hidden', !isVideos);
      if (inputStudyQuick) inputStudyQuick.classList.toggle('hidden', isVideos);
      if (btnStudyImportVideo) btnStudyImportVideo.classList.toggle('hidden', !isVideos);
      syncTagFilterBtn();

      if (isVideos) {
        const list = getFilteredList('videos');
        if (studyTotalCount) studyTotalCount.textContent = list.length;
        if (!list.length) {
          if (studyVidThumbImg) studyVidThumbImg.src = '';
          if (studyVidProgFill) studyVidProgFill.style.width = '0%';
          if (studyVidTitle) studyVidTitle.textContent = '暂无视频记录';
          if (studyVidSummary) studyVidSummary.textContent = '点击下方「导入本地视频」添加学习视频';
          if (studyVidTags) studyVidTags.innerHTML = '';
          if (studyVidCounter) studyVidCounter.textContent = '0 / 0';
          return;
        }
        if (studyState.videoIdx >= list.length) studyState.videoIdx = 0;
        if (studyState.videoIdx < 0) studyState.videoIdx = list.length - 1;
        const v = list[studyState.videoIdx];
        if (studyVidThumbImg) studyVidThumbImg.src = v.thumbUrl || '';
        if (studyVidProgFill) studyVidProgFill.style.width = `${Math.round((Number(v.progress) || 0) * 100)}%`;
        if (studyVidTitle) { studyVidTitle.textContent = v.title || v.fileName || '未命名视频'; studyVidTitle.title = v.title || ''; }
        if (studyVidSummary) { studyVidSummary.textContent = v.summary || v.fileName || ''; studyVidSummary.title = v.summary || ''; }
        if (studyVidCounter) studyVidCounter.textContent = `${studyState.videoIdx + 1} / ${list.length}`;
        if (studyVidTags) {
          studyVidTags.innerHTML = '';
          (Array.isArray(v.tags) ? v.tags.slice(0, 3) : []).forEach((tg) => {
            const sp = document.createElement('span');
            sp.className = 'study-tag-pill';
            sp.textContent = tg;
            studyVidTags.appendChild(sp);
          });
        }
        return;
      }

      if (inputStudyQuick) {
        inputStudyQuick.placeholder = isWords
          ? '输入中/英文回车翻译入库...'
          : '写下此刻感悟，回车 AI 提炼入库...';
      }

      const list = getFilteredList();
      if (studyTotalCount) studyTotalCount.textContent = list.length;

      if (!list.length) {
        studyHeroTitle.classList.toggle('is-insight', !isWords);
        studyHeroTitle.textContent = isWords ? '暂无单词记录' : '暂无感悟记录';
        studyHeroBody.textContent = isWords
          ? '在下方输入英文或中文回车，自动调用 AI 翻译并生成例句入库'
          : '在下方写下此刻灵感回车，AI 自动提炼总结并打标签';
        studyHeroFooter.className = 'study-hero-footer';
        studyHeroFooter.textContent = '';
        studyHeroCounter.textContent = '0 / 0';
        return;
      }

      if (isWords) {
        if (studyState.wordIdx >= list.length) studyState.wordIdx = 0;
        if (studyState.wordIdx < 0) studyState.wordIdx = list.length - 1;
        const item = list[studyState.wordIdx];
        studyHeroTitle.classList.remove('is-insight');
        studyHeroTitle.textContent = item.word || '';
        studyHeroTitle.title = item.word || '';
        studyHeroBody.textContent = item.trans || '暂无中文释义';
        studyHeroBody.title = item.trans || '';
        studyHeroFooter.className = 'study-hero-footer';
        studyHeroFooter.textContent = item.note || (Array.isArray(item.tags) && item.tags.length ? item.tags.join(' · ') : '');
        studyHeroFooter.title = item.note || '';
        studyHeroCounter.textContent = `${studyState.wordIdx + 1} / ${list.length}`;
      } else {
        if (studyState.insightIdx >= list.length) studyState.insightIdx = 0;
        if (studyState.insightIdx < 0) studyState.insightIdx = list.length - 1;
        const item = list[studyState.insightIdx];
        studyHeroTitle.classList.add('is-insight');
        studyHeroTitle.textContent = item.raw || '';
        studyHeroTitle.title = item.raw || '';
        studyHeroBody.textContent = item.summary || '（待 AI 提炼总结）';
        studyHeroBody.title = item.summary || '';
        studyHeroFooter.className = 'study-hero-footer is-tags';
        studyHeroFooter.innerHTML = '';
        const tags = Array.isArray(item.tags) ? item.tags.slice(0, 4) : [];
        tags.forEach((tg) => {
          const sp = document.createElement('span');
          sp.className = 'study-tag-pill';
          sp.textContent = tg;
          studyHeroFooter.appendChild(sp);
        });
        studyHeroCounter.textContent = `${studyState.insightIdx + 1} / ${list.length}`;
      }
      schedulePrefetchCurrent();
    }

    function openStudyDrawer(title, builder) {
      if (!studySubDrawer || !studyDrawerBody) return;
      studyDrawerTitle.textContent = title;
      studyDrawerBody.innerHTML = '';
      builder(studyDrawerBody);
      studySubDrawer.classList.remove('hidden');
      if (ctx.island) ctx.island.classList.add('mode-tall');
    }
    function closeStudyDrawer() {
      if (studySubDrawer) studySubDrawer.classList.add('hidden');
      if (ctx.island && ctx.state && ctx.state.subView === 'none') {
        ctx.island.classList.remove('mode-tall');
      }
    }
    if (btnCloseStudyDrawer) {
      btnCloseStudyDrawer.addEventListener('click', closeStudyDrawer);
    }

    tabStudyWords.addEventListener('click', () => {
      studyState.tab = 'words';
      studyState.activeTag = '';
      renderHero();
    });
    tabStudyInsights.addEventListener('click', () => {
      studyState.tab = 'insights';
      studyState.activeTag = '';
      renderHero();
    });
    if (tabStudyVideos) {
      tabStudyVideos.addEventListener('click', () => {
        studyState.tab = 'videos';
        studyState.activeTag = '';
        renderHero();
      });
    }

    async function openVideoPlayerFor(v) {
      if (!v || !window.islandAPI.studyOpenVideoPlayer) return;
      const r = await window.islandAPI.studyOpenVideoPlayer(v);
      if (!r || !r.ok) {
        showHudToast({ icon: '⚠️', title: (r && r.error) || '找不到视频文件', duration: 2200, force: true, pulseKind: 'alert' });
      }
    }
    if (btnStudyVideoPlay) {
      btnStudyVideoPlay.addEventListener('click', () => {
        const v = getFilteredList('videos')[studyState.videoIdx];
        if (v) openVideoPlayerFor(v);
      });
    }
    if (studyVidTitle) {
      studyVidTitle.addEventListener('click', () => {
        const v = getFilteredList('videos')[studyState.videoIdx];
        if (v) openVideoPlayerFor(v);
      });
    }
    if (btnStudyImportVideo && window.islandAPI.studyPickVideo) {
      btnStudyImportVideo.addEventListener('click', async () => {
        btnStudyImportVideo.disabled = true;
        btnStudyImportVideo.textContent = '正在导入并 AI 生成简介...';
        try {
          const r = await window.islandAPI.studyPickVideo(studyState.ai);
          if (r && r.ok && r.video) {
            studyState.videos.unshift(r.video);
            studyState.videoIdx = 0;
            await persistStudy(true);
            renderHero();
            showHudToast({ icon: '🎬', title: `已导入视频：${r.video.title}`, duration: 2200, force: true, pulseKind: 'success' });
          }
        } finally {
          btnStudyImportVideo.disabled = false;
          btnStudyImportVideo.textContent = '📥 导入本地视频';
        }
      });
    }

    if (btnStudyRandom) {
      btnStudyRandom.addEventListener('click', () => {
        const list = getFilteredList();
        if (list.length <= 1) return;
        const cur = studyState.tab === 'words' ? studyState.wordIdx : (studyState.tab === 'videos' ? studyState.videoIdx : studyState.insightIdx);
        let next = cur;
        for (let tries = 0; tries < 8 && next === cur; tries++) {
          next = Math.floor(Math.random() * list.length);
        }
        if (next === cur) next = (cur + 1) % list.length;
        if (studyState.tab === 'words') studyState.wordIdx = next;
        else if (studyState.tab === 'videos') studyState.videoIdx = next;
        else studyState.insightIdx = next;
        renderHero();
      });
    }
    if (btnStudyPrev) {
      btnStudyPrev.addEventListener('click', () => {
        if (studyState.tab === 'words') studyState.wordIdx -= 1;
        else if (studyState.tab === 'videos') studyState.videoIdx -= 1;
        else studyState.insightIdx -= 1;
        renderHero();
      });
    }
    if (btnStudyNext) {
      btnStudyNext.addEventListener('click', () => {
        if (studyState.tab === 'words') studyState.wordIdx += 1;
        else if (studyState.tab === 'videos') studyState.videoIdx += 1;
        else studyState.insightIdx += 1;
        renderHero();
      });
    }

    if (btnStudySpeak) {
      btnStudySpeak.addEventListener('click', () => {
        const segs = getCurrentSpeakSegments();
        if (segs.length) speakSegments(segs);
      });
    }

    // Enter to AI Translate Word or AI Refine Insight + Bidirectional Sync
    if (inputStudyQuick) {
      inputStudyQuick.addEventListener('keydown', async (e) => {
        if (e.key !== 'Enter' || studyState.busy) return;
        e.preventDefault();
        const text = inputStudyQuick.value.trim();
        if (!text) return;
        studyState.busy = true;
        const oldPh = inputStudyQuick.placeholder;
        inputStudyQuick.disabled = true;
        inputStudyQuick.value = '';
        inputStudyQuick.placeholder = studyState.tab === 'words' ? 'AI 正在翻译生成例句...' : 'AI 正在提炼总结与标签...';
        const nowIso = new Date().toISOString();
        const newId = `lb${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

        try {
          if (studyState.tab === 'words') {
            const res = await window.islandAPI.studyAiTranslate({ text, ai: studyState.ai });
            const item = (res && res.ok && res.data)
              ? { id: newId, createdAt: nowIso, updatedAt: nowIso, word: res.data.word, trans: res.data.trans, note: res.data.note, tags: res.data.tags || [] }
              : { id: newId, createdAt: nowIso, updatedAt: nowIso, word: text, trans: res && res.error ? '（本地保存）' : '', note: '', tags: [] };
            studyState.words.unshift(item);
            studyState.wordIdx = 0;
            await persistStudy(true);
            renderHero();
            showHudToast({ icon: '📖', title: `已入库并同步单词：${item.word}`, duration: 2200, force: true, pulseKind: 'success' });
          } else {
            const res = await window.islandAPI.studyAiRefine({ text, ai: studyState.ai });
            const item = (res && res.ok && res.data)
              ? { id: newId, createdAt: nowIso, updatedAt: nowIso, raw: text, summary: res.data.summary, tags: res.data.tags || [] }
              : { id: newId, createdAt: nowIso, updatedAt: nowIso, raw: text, summary: '', tags: [] };
            studyState.insights.unshift(item);
            studyState.insightIdx = 0;
            await persistStudy(true);
            renderHero();
            showHudToast({ icon: '💡', title: '感悟已 AI 提炼入库并同步', duration: 2200, force: true, pulseKind: 'success' });
          }
        } finally {
          studyState.busy = false;
          inputStudyQuick.disabled = false;
          inputStudyQuick.placeholder = oldPh;
          inputStudyQuick.focus();
        }
      });
    }

    // Full List Drawer (Words / Insights / Videos)
    if (btnStudyAllList) {
      btnStudyAllList.addEventListener('click', () => {
        const tab = studyState.tab;
        const isWords = tab === 'words';
        const isVideos = tab === 'videos';
        const drawerTitle = isWords
          ? `📖 全部单词 (${studyState.words.length})`
          : (isVideos ? `🎬 全部视频 (${studyState.videos.length})` : `💡 全部感悟 (${studyState.insights.length})`);
        openStudyDrawer(drawerTitle, (body) => {
          body.innerHTML = `
            <input id="studySearchInp" type="text" class="dark-input" placeholder="${isWords ? '搜索单词、释义或例句...' : (isVideos ? '搜索视频标题、简介或标签...' : '搜索原文、AI提炼或标签...')}" style="height:34px;flex-shrink:0;" />
            <div id="studyAllListWrap" class="study-list-scroll"></div>
          `;
          const inp = body.querySelector('#studySearchInp');
          const wrap = body.querySelector('#studyAllListWrap');

          const renderList = () => {
            const q = (inp.value || '').trim().toLowerCase();
            const src = getFilteredList(tab);
            const filtered = src.map((it, idx) => ({ it, idx })).filter(({ it }) => {
              if (!q) return true;
              const hay = isWords
                ? `${it.word || ''} ${it.trans || ''} ${it.note || ''} ${(it.tags || []).join(' ')}`.toLowerCase()
                : (isVideos
                  ? `${it.title || ''} ${it.summary || ''} ${it.fileName || ''} ${(it.tags || []).join(' ')}`.toLowerCase()
                  : `${it.raw || ''} ${it.summary || ''} ${(it.tags || []).join(' ')}`.toLowerCase());
              return hay.includes(q);
            });
            wrap.innerHTML = '';
            if (!filtered.length) {
              wrap.innerHTML = '<div class="shelf-empty" style="text-align:center;padding:16px 0;">未找到匹配记录</div>';
              return;
            }
            filtered.slice(0, 80).forEach(({ it, idx }) => {
              const row = document.createElement('div');
              row.className = 'v3-list-row';
              row.style.cursor = 'pointer';
              row.innerHTML = `
                ${isVideos && it.thumbUrl ? `<img class="study-vid-mini-thumb" src="${it.thumbUrl}" alt="" />` : ''}
                <div class="v3-row-main">
                  <span class="v3-row-title"></span>
                  <span class="v3-row-sub"></span>
                </div>
                <button type="button" class="chip-subtle-btn study-row-spk" title="${isVideos ? '弹出播放窗口' : '朗读'}">${isVideos ? '▶' : '🔊'}</button>
                <button type="button" class="chip-subtle-btn danger-txt study-row-del" title="删除">✕</button>
              `;
              row.querySelector('.v3-row-title').textContent = isWords ? (it.word || '') : (isVideos ? (it.title || it.fileName || '') : (it.raw || ''));
              row.querySelector('.v3-row-sub').textContent = isWords ? (it.trans || '') : (it.summary || (it.tags || []).join(' · '));
              row.addEventListener('click', (ev) => {
                if (ev.target.closest('button')) return;
                if (isWords) studyState.wordIdx = idx;
                else if (isVideos) studyState.videoIdx = idx;
                else studyState.insightIdx = idx;
                renderHero();
                closeStudyDrawer();
              });
              row.querySelector('.study-row-spk').addEventListener('click', (ev) => {
                ev.stopPropagation();
                if (isVideos) openVideoPlayerFor(it);
                else speakSegments(buildSpeakSegmentsForItem(isWords, it));
              });
              row.querySelector('.study-row-del').addEventListener('click', async (ev) => {
                ev.stopPropagation();
                if (isWords) studyState.words = studyState.words.filter((x) => x.id !== it.id);
                else if (isVideos) studyState.videos = studyState.videos.filter((x) => x.id !== it.id);
                else studyState.insights = studyState.insights.filter((x) => x.id !== it.id);
                await persistStudy(true);
                renderHero();
                renderList();
              });
              wrap.appendChild(row);
            });
          };

          inp.addEventListener('input', renderList);
          renderList();
        });
      });
    }

    // Settings Drawer: AI Service (matched to 个人平台.exe) + Edge-TTS Split ZH/EN + Bidirectional Sync
    // 注意：面板只在首次挂载，切 tab 时不重建，避免用户未保存的输入（API Key 等）丢失
    let aiPanelMounted = false;
    let syncAiPanelFromStudy = null;
    const mountSettingsAiPanel = () => {
      const host = document.getElementById('settingsAiPanelMount');
      if (!host) return;
      if (aiPanelMounted && host.querySelector('#stAiUrl')) return;
      aiPanelMounted = true;
      host.innerHTML = `
        <div class="setting-card-top" style="margin-bottom:4px;">
          <div>
            <div class="setting-name">🤖 AI 服务配置</div>
            <div class="setting-desc">用于单词翻译、词语提炼、视频总结与文档任务智能分类</div>
          </div>
          <span id="aiStatusPill" class="ai-status-pill ${studyState.aiStatus === 'ok' ? 'ok' : (studyState.aiStatus === 'err' ? 'err' : '')}">${studyState.aiStatusText || '未测试'}</span>
        </div>
        <div class="study-drawer-form">
          <div class="study-field-group">
            <span class="study-field-label">接口地址</span>
            <input id="stAiUrl" type="text" class="dark-input" style="height:32px;" placeholder="https://api.deepseek.com/v1/chat/completions" />
          </div>
          <div class="study-field-group">
            <span class="study-field-label">API Key</span>
            <div class="study-form-row">
              <input id="stAiKey" type="password" class="dark-input v3-flex-input" placeholder="输入密钥" />
              <button id="btnToggleAiKey" type="button" class="chip-subtle-btn" style="height:32px;padding:0 10px;" title="显示/隐藏密钥">👁</button>
            </div>
          </div>
          <div class="study-field-group">
            <span class="study-field-label">模型选择（已拉取 <b id="stModelCount">${studyState.discoveredModels.length}</b> 个可用模型，点击下拉切换）</span>
            <div class="study-form-row">
              <div id="stModelDropdownWrap" style="flex:1;min-width:0;"></div>
              <button id="btnFetchModels" type="button" class="chip-subtle-btn" style="height:32px;flex-shrink:0;">拉取模型</button>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px;">
            <button id="btnTestAi" type="button" class="chip-subtle-btn" style="height:32px;padding:0 14px;">测试</button>
            <button id="btnSaveAi" type="button" class="btn-save-task v3-save-btn">保存</button>
          </div>
        </div>
      `;
      const statusPill = host.querySelector('#aiStatusPill');
      const setStatusPill = (cls, text) => {
        studyState.aiStatus = cls;
        studyState.aiStatusText = text;
        if (statusPill) {
          statusPill.className = `ai-status-pill ${cls}`;
          statusPill.textContent = text;
        }
      };
      const urlInp = host.querySelector('#stAiUrl');
      const keyInp = host.querySelector('#stAiKey');
      const ddWrap = host.querySelector('#stModelDropdownWrap');
      const mCount = host.querySelector('#stModelCount');
      // 标记用户是否已手动改动输入框：未改动时，异步加载回来的 AI 配置会自动回填
      urlInp.addEventListener('input', () => { urlInp.dataset.dirty = '1'; });
      keyInp.addEventListener('input', () => { keyInp.dataset.dirty = '1'; });

      const buildModelOpts = () => {
        const list = studyState.discoveredModels.map((m) => ({
          value: m.id,
          label: m.id,
          badge: m.tier || '通用'
        }));
        if (studyState.ai.model && !list.some((x) => x.value === studyState.ai.model)) {
          list.unshift({ value: studyState.ai.model, label: studyState.ai.model, badge: '自定义' });
        }
        if (!list.length) list.push({ value: 'deepseek-chat', label: 'deepseek-chat', badge: '默认' });
        return list;
      };

      let selectedModel = studyState.ai.model || (studyState.discoveredModels[0] && studyState.discoveredModels[0].id) || 'deepseek-chat';
      let modelTouched = false;
      const modelDD = mountCustomDropdown(ddWrap, {
        value: selectedModel,
        options: buildModelOpts(),
        onChange: (val) => { selectedModel = val; modelTouched = true; }
      });

      const applyAiStateToFields = (force) => {
        if (force || !urlInp.dataset.dirty) urlInp.value = studyState.ai.url || '';
        if (force || !keyInp.dataset.dirty) keyInp.value = studyState.ai.apiKey || '';
        if (force || !modelTouched) {
          if (studyState.ai.model) selectedModel = studyState.ai.model;
          modelDD.setOptions(buildModelOpts(), selectedModel);
        }
        if (statusPill) {
          statusPill.className = `ai-status-pill ${studyState.aiStatus === 'ok' ? 'ok' : (studyState.aiStatus === 'err' ? 'err' : '')}`;
          statusPill.textContent = studyState.aiStatusText || '未测试';
        }
      };
      // 面板首次挂载时 study 数据可能还没从主进程读回来（异步），
      // 先渲染默认空值；loadStudyData 完成后通过 syncAiPanelFromStudy 回填。
      applyAiStateToFields(true);
      syncAiPanelFromStudy = () => applyAiStateToFields(false);

      host.querySelector('#btnToggleAiKey').addEventListener('click', () => {
        keyInp.type = keyInp.type === 'password' ? 'text' : 'password';
      });
      host.querySelector('#btnFetchModels').addEventListener('click', async (ev) => {
        const b = ev.currentTarget;
        b.textContent = '拉取中...';
        b.disabled = true;
        const r = await window.islandAPI.studyAiFetchModels({ url: urlInp.value.trim(), apiKey: keyInp.value.trim() });
        b.textContent = '拉取模型';
        b.disabled = false;
        if (r && r.ok && r.models.length) {
          studyState.discoveredModels = r.models;
          if (mCount) mCount.textContent = r.models.length;
          if (!r.models.some((x) => x.id === selectedModel)) selectedModel = r.models[0].id;
          modelDD.setOptions(buildModelOpts(), selectedModel);
          await persistStudy(true);
          const trig = ddWrap.querySelector('.study-cselect-trigger');
          if (trig) setTimeout(() => trig.click(), 60);
          showHudToast({ icon: '🤖', title: `已拉取 ${r.models.length} 个模型，请在下拉菜单选择`, duration: 2200, force: true, pulseKind: 'success' });
        } else {
          showHudToast({ icon: '⚠️', title: (r && r.error) || '拉取模型失败', duration: 2200, force: true, pulseKind: 'alert' });
        }
      });
      host.querySelector('#btnTestAi').addEventListener('click', async (ev) => {
        const b = ev.currentTarget;
        b.textContent = '测试中...';
        b.disabled = true;
        const r = await window.islandAPI.studyAiTest({ url: urlInp.value.trim(), apiKey: keyInp.value.trim(), model: selectedModel });
        b.textContent = '测试';
        b.disabled = false;
        if (r && r.ok) {
          setStatusPill('ok', `已连接 ${r.ms}ms`);
          showHudToast({ icon: '✅', title: `测试通过：${selectedModel} (${r.ms}ms)`, duration: 2200, force: true, pulseKind: 'success' });
        } else {
          setStatusPill('err', '连接失败');
          showHudToast({ icon: '⚠️', title: (r && r.error) || '测试失败', duration: 2600, force: true, pulseKind: 'alert' });
        }
      });
      host.querySelector('#btnSaveAi').addEventListener('click', async () => {
        studyState.ai = { url: urlInp.value.trim(), apiKey: keyInp.value.trim(), model: selectedModel };
        urlInp.dataset.dirty = '';
        keyInp.dataset.dirty = '';
        modelTouched = false;
        await persistStudy(true);
        setStatusPill('ok', '已保存');
        showHudToast({ icon: '🤖', title: `AI 配置已保存并同步 (${selectedModel})`, duration: 2000, force: true, pulseKind: 'success' });
      });
    };
    window.__mountSettingsAiPanel = mountSettingsAiPanel;
    mountSettingsAiPanel();

    // 朗读语音设置面板（已从单词页移入：设置 → 提醒）
    let settingsTtsSaveTimer = null;
    function mountSettingsTtsPanel() {
      const host = document.getElementById('settingsTtsPanelMount');
      if (!host) return;
      clearTimeout(settingsTtsSaveTimer);
      settingsTtsSaveTimer = null;
      host.innerHTML = `
        <div class="setting-card-top">
          <div>
            <div class="setting-name">胶囊声音播报</div>
            <div class="setting-desc offwork-desc-single" title="单词/词语朗读与胶囊所有语音通知共用的 Edge-TTS 音色">中英播报音色 · 胶囊通知统一使用中文音色</div>
          </div>
        </div>
        <div id="settingsTtsBody" class="study-drawer-form" style="margin-top:6px;"></div>
      `;
      host.dataset.mounted = '1';
      const content = host.querySelector('#settingsTtsBody');
      if (!content) return;
      const curZhRate = Number(studyState.tts.zhRate) || 100;
      const curEnRate = Number(studyState.tts.enRate) || 100;

      content.innerHTML = `
        <div class="tts-lang-card">
          <span class="study-field-label">中文播报（15 种 Edge-TTS 音色）</span>
          <div class="study-form-row">
            <div id="stZhDropdownWrap" style="flex:1;min-width:0;"></div>
            <button id="btnTestZhTts" type="button" class="chip-subtle-btn" style="height:32px;flex-shrink:0;">试听中文</button>
          </div>
          <div class="tts-rate-row">
            <span class="tts-rate-lbl">中文语速 <b id="stZhRateLbl">${curZhRate}%</b></span>
            <input id="stZhRateRng" type="range" min="60" max="150" value="${curZhRate}" class="v3-mixer-range" />
          </div>
        </div>

        <div class="tts-lang-card">
          <span class="study-field-label">英文播报（7 种 en-US 原生音色）</span>
          <div class="study-form-row">
            <div id="stEnDropdownWrap" style="flex:1;min-width:0;"></div>
            <button id="btnTestEnTts" type="button" class="chip-subtle-btn" style="height:32px;flex-shrink:0;">试听英文</button>
          </div>
          <div class="tts-rate-row">
            <span class="tts-rate-lbl">英文语速 <b id="stEnRateLbl">${curEnRate}%</b></span>
            <input id="stEnRateRng" type="range" min="60" max="150" value="${curEnRate}" class="v3-mixer-range" />
          </div>
        </div>

        <div class="settings-tts-foot">
          <span class="study-field-label" style="padding:0;">朗读范围</span>
          <div id="stReadModeSeg" class="seg-control seg-mini">
            <button type="button" class="seg-btn ${studyState.tts.readMode === 'title' ? 'active' : ''}" data-rm="title">仅标题</button>
            <button type="button" class="seg-btn ${studyState.tts.readMode !== 'title' ? 'active' : ''}" data-rm="both">标题+内容</button>
          </div>
        </div>
      `;
      let draftZh = studyState.tts.zhVoice || '温柔女声';
      let draftEn = studyState.tts.enVoice || 'Jenny';
      let draftReadMode = studyState.tts.readMode === 'title' ? 'title' : 'both';
      const zhRng = content.querySelector('#stZhRateRng');
      const zhLbl = content.querySelector('#stZhRateLbl');
      const enRng = content.querySelector('#stEnRateRng');
      const enLbl = content.querySelector('#stEnRateLbl');
      const rmSeg = content.querySelector('#stReadModeSeg');
      const readDraft = () => ({
        zhVoice: draftZh,
        enVoice: draftEn,
        zhRate: Number(zhRng.value) || 100,
        enRate: Number(enRng.value) || 100,
        readMode: draftReadMode
      });
      // 与其他设置项一致：改动即时自动保存（滑块连续拖动时防抖合并）
      const commitTtsChange = (immediate = false) => {
        studyState.tts = readDraft();
        clearTimeout(settingsTtsSaveTimer);
        const doSave = () => {
          settingsTtsSaveTimer = null;
          persistStudy(false).then(() => schedulePrefetchCurrent()).catch(() => {});
        };
        if (immediate) doSave();
        else settingsTtsSaveTimer = setTimeout(doSave, 300);
      };
      if (rmSeg) {
        rmSeg.querySelectorAll('.seg-btn').forEach((b) => {
          b.addEventListener('click', () => {
            draftReadMode = b.dataset.rm === 'title' ? 'title' : 'both';
            rmSeg.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', x === b));
            commitTtsChange(true);
          });
        });
      }

      mountCustomDropdown(content.querySelector('#stZhDropdownWrap'), {
        value: draftZh,
        options: ZH_VOICES,
        onChange: (v) => { draftZh = v; commitTtsChange(true); }
      });
      mountCustomDropdown(content.querySelector('#stEnDropdownWrap'), {
        value: draftEn,
        options: EN_VOICES,
        onChange: (v) => { draftEn = v; commitTtsChange(true); }
      });

      zhRng.addEventListener('input', () => {
        zhLbl.textContent = `${zhRng.value}%`;
        commitTtsChange(false);
      });
      zhRng.addEventListener('change', () => commitTtsChange(true));
      enRng.addEventListener('input', () => {
        enLbl.textContent = `${enRng.value}%`;
        commitTtsChange(false);
      });
      enRng.addEventListener('change', () => commitTtsChange(true));

      content.querySelector('#btnTestZhTts').addEventListener('click', () => {
        studyState.tts = readDraft();
        speakWithEdgeTts('你好，这是桌面灵动岛的中文语音试听效果。', 'zh');
      });
      content.querySelector('#btnTestEnTts').addEventListener('click', () => {
        studyState.tts = readDraft();
        speakWithEdgeTts('Hello, this is the English voice preview.', 'en');
      });
    }
    window.__mountSettingsTtsPanel = mountSettingsTtsPanel;

    // 胶囊所有通知语音（早安播报 / 天气播报等）统一绑定「中文播报」所选音色
    window.__capsuleBroadcast = async (text, lang = 'zh') => {
      const clean = String(text || '').trim();
      if (!clean) return { ok: false };
      try {
        if (window.islandAPI.studyTtsSpeak) {
          const res = await window.islandAPI.studyTtsSpeak({ text: clean, lang, tts: { ...studyState.tts } });
          if (res && res.ok && res.audioDataUrl) return { ok: true, audioDataUrl: res.audioDataUrl };
        }
      } catch {}
      return { ok: false };
    };

    // Expose live reload hook for Data Migration Import & 7-Day Time Machine Restore
    window.__reloadStudyData = () => loadStudyData('', true);

    // Initial auto-sync from E:\个人平台\study-checkin-desktop\data\checkin-desktop.json
    loadStudyData('', true);
  }

  if (window.__islandCtx) bootStudyPage();
  else window.addEventListener('island:ready', bootStudyPage, { once: true });
})();
