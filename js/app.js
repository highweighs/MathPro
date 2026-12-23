/* MathPro 界面控制器：知识树、课程对话、答题区、学情日历与设置。 */
(function () {
  'use strict';

  const $ = function (sel, scope) { return (scope || document).querySelector(sel); };
  const $$ = function (sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); };
  const K = window.MathKnowledge;
  const STORE = window.Storage;

  const state = {
    view: 'learn',
    session: null,
    free: null,
    busy: false,
    tree: { level: 'chapter', chapterIndex: null, sectionIndex: null, query: '' },
    calendar: { year: new Date().getFullYear(), month: new Date().getMonth(), selected: '' },
    bgUrl: '',
    toastTimer: 0,
    themeTimer: 0,
    profileBusy: false,
    aiNoticeShown: false
  };

  const ICON_CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';
  const ICON_ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  function escape(src) { return window.MathFmt.escapeHtml(src); }

  function today() {
    return window.Tutor.localDate(Date.now());
  }

  function toast(message, isError, duration) {
    const el = $('#toast');
    el.textContent = message;
    el.classList.toggle('is-error', !!isError);
    el.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { el.hidden = true; }, duration || 2600);
  }

  /* ---------------------------------------------------------------- 弹窗 */
  function closeModal(result) {
    const modal = $('#modal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    if (state.modalResolve) {
      const resolve = state.modalResolve;
      state.modalResolve = null;
      resolve(result);
    }
  }

  function confirmDialog(title, body, yesLabel, danger) {
    return new Promise(function (resolve) {
      const modal = $('#modal');
      $('#modalTitle').textContent = title;
      $('#modalBody').innerHTML = body;
      const actions = $('#modalActions');
      actions.innerHTML = '<button class="ghost-btn" type="button" data-modal="no">取消</button>' +
        '<button class="' + (danger ? 'ghost-btn is-danger' : 'primary-btn') + '" type="button" data-modal="yes">' + escape(yesLabel) + '</button>';
      state.modalResolve = resolve;
      modal.hidden = false;
      actions.addEventListener('click', function (event) {
        const btn = event.target.closest('[data-modal]');
        if (!btn) return;
        closeModal(btn.getAttribute('data-modal') === 'yes');
      }, { once: true });
    });
  }

  /* ---------------------------------------------------------------- 设置 */
  const PALETTES = {
    graphite: { mode: 'dark', label: '石墨黑' },
    midnight: { mode: 'dark', label: '深海蓝' },
    umber: { mode: 'dark', label: '暖夜棕' },
    paper: { mode: 'light', label: '纸白' },
    mist: { mode: 'light', label: '雾灰' },
    rosewood: { mode: 'light', label: '樱木' }
  };

  function applySettings(animate) {
    const s = STORE.getSettings();
    const palette = PALETTES[s.palette] ? s.palette : 'graphite';
    const meta = PALETTES[palette];
    const root = document.documentElement;
    const changed = root.dataset.palette && root.dataset.palette !== palette;
    if (animate && changed) {
      root.classList.add('theme-transition');
      clearTimeout(state.themeTimer);
      state.themeTimer = setTimeout(function () { root.classList.remove('theme-transition'); }, 650);
    }
    root.dataset.palette = palette;
    root.dataset.theme = meta.mode;
    root.removeAttribute('data-accent');
    root.style.setProperty('--fs', String(s.fs));
    $$('[data-palette-set]').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-palette-set') === palette); });
    $$('[data-font-set]').forEach(function (b) { b.classList.toggle('is-active', Number(b.getAttribute('data-font-set')) === s.fs); });
  }

  function applyBackground() {
    const s = STORE.getSettings();
    const meta = s.background || { kind: 'none', blur: 6, overlay: 0.35 };
    const root = document.documentElement;
    root.style.setProperty('--bg-blur', (meta.blur || 0) + 'px');
    root.style.setProperty('--bg-veil', String(meta.overlay == null ? 0.35 : meta.overlay));
    root.style.setProperty('--bg-display', meta.kind === 'none' ? '0' : '1');
    root.classList.toggle('has-bg', meta.kind !== 'none');
    $('#bgBlur').value = String(meta.blur || 0);
    $('#bgOverlay').value = String(Math.round((meta.overlay == null ? 0.35 : meta.overlay) * 100));
    $('#bgBlurValue').textContent = (meta.blur || 0) + 'px';
    $('#bgOverlayValue').textContent = Math.round((meta.overlay == null ? 0.35 : meta.overlay) * 100) + '%';
    $('#bgStatus').textContent = meta.kind === 'none' ? '未设置自定义背景' : ('当前背景：' + (meta.name || '本地图片'));

    if (state.bgUrl) {
      try { URL.revokeObjectURL(state.bgUrl); } catch (err) { /* ignore */ }
      state.bgUrl = '';
    }
    STORE.loadBackgroundUrl().then(function (url) {
      const layer = $('#bgLayer');
      if (!url) { layer.style.backgroundImage = 'none'; return; }
      layer.style.backgroundImage = 'url("' + url.replace(/"/g, '%22') + '")';
      if (url.indexOf('blob:') === 0) state.bgUrl = url;
    });
  }

  function updateEngine() {
    const st = window.MathApi.getStatus();
    const dot = $('#engineDot');
    dot.className = 'status-dot' + (st.source === 'none' ? ' is-offline' : '');
    $('#engineLabel').textContent = st.source === 'user' ? 'AI 接口' : '本地引擎';
    $('#engineLabel').title = st.source === 'user'
      ? '使用你配置的接口：' + (st.model || '')
      : '未配置模型接口，当前使用本地引擎';
    $('#apiStateTag').textContent = st.source === 'user' ? '已配置' : '未配置';
    let message;
    if (st.source === 'user') {
      message = '已配置自己的接口：' + (st.model || '模型') + '。AI 负责补充讲解与答疑，题目判分由本地题库保证。';
    } else {
      message = '未配置模型接口，当前使用本地引擎；讲解、出题、判分与解析均可正常完成。';
    }
    if (st.lastError) message += ' 最近错误：' + st.lastError;
    $('#apiStatus').textContent = message;
  }

  function notifyAiFallback(res) {
    if (!res || res.source !== 'local' || !res.error) return;
    if (window.MathApi.getStatus().source !== 'user') return;
    if (state.aiNoticeShown) return;
    state.aiNoticeShown = true;
    toast(res.error + '。已改用本地引擎。', true, 6200);
    updateEngine();
  }

  function renderProfile() {
    const list = $('#profileWeakList');
    const meta = $('#profileMeta');
    const summary = $('#profileSummary');
    if (!list || !meta) return;
    const profile = window.LearnProfile ? window.LearnProfile.get() : { weakPoints: [] };
    const items = (profile.weakPoints || []).slice(0, 5);
    if (profile.updatedAt) {
      const d = new Date(profile.updatedAt);
      const pad = function (n) { return String(n).padStart(2, '0'); };
      meta.textContent = '更新 ' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + (profile.source === 'ai' ? ' · AI' : ' · 本地');
    } else {
      meta.textContent = '暂无足够数据';
    }
    if (!items.length) {
      list.innerHTML = '<div class="profile-empty">完成一轮课程后，学情分析智能体会在这里列出薄弱点。</div>';
    } else {
      list.innerHTML = items.map(function (w) {
        return '<div class="profile-weak-item"><span class="weak-badge">' + escape(String(w.score || 0)) + '</span>' +
          '<span><b>' + escape(w.title || '') + '</b>' + (w.reasons && w.reasons[0] ? ' · ' + escape(String(w.reasons[0]).slice(0, 48)) : '') + '</span></div>';
      }).join('');
    }
    if (summary) summary.textContent = profile.summary || (window.LearnProfile ? window.LearnProfile.summaryText() : '');
  }

  function scheduleProfileAnalysis() {
    if (!window.MathAgents || !window.MathAgents.analyzeLearning) return;
    clearTimeout(state.profileTimer);
    state.profileTimer = setTimeout(function () {
      if (state.profileBusy) return;
      state.profileBusy = true;
      window.MathAgents.analyzeLearning(window.LearnProfile.get()).then(function (res) {
        state.profileBusy = false;
        if (res && res.source === 'ai') {
          window.LearnProfile.mergeAI(res);
          renderProfile();
        }
      }).catch(function () { state.profileBusy = false; });
    }, 1200);
  }

function updateDataSummary() {
    const c = STORE.countData();
    $('#dataSummary').textContent = '会话 ' + c.sessions + ' 段 · 学习记录 ' + c.records + ' 条（' + c.days + ' 天） · 本地键 ' + c.keys + ' 个';
    $('#dataTag').textContent = STORE.available() ? 'localStorage' : '不可用';
  }

  /* ---------------------------------------------------------------- 启动页 */
  function showSplash(duration) {
    const splash = $('#splash');
    if (!splash) return;
    splash.hidden = false;
    splash.classList.remove('is-hidden', 'is-instant');
    void splash.offsetWidth;
    setTimeout(function () { splash.classList.add('is-hidden'); }, duration || 1000);
    setTimeout(function () { splash.hidden = true; }, (duration || 1000) + 260);
  }

  function setupSplash() {
    const splash = $('#splash');
    if (!splash) return;
    let seen = false;
    try { seen = sessionStorage.getItem('mathpro.splashSeen') === '1'; } catch (err) { seen = false; }
    if (seen) {
      splash.classList.add('is-instant', 'is-hidden');
      setTimeout(function () { splash.hidden = true; }, 30);
      return;
    }
    try { sessionStorage.setItem('mathpro.splashSeen', '1'); } catch (err) { /* ignore */ }
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      splash.classList.add('is-instant');
      setTimeout(function () {
        splash.classList.add('is-hidden');
        setTimeout(function () { splash.hidden = true; }, 220);
      }, 700);
      return;
    }
    setTimeout(function () { splash.classList.add('is-hidden'); }, 1000);
    setTimeout(function () { splash.hidden = true; }, 1260);
  }

  /* ---------------------------------------------------------------- 知识树 */
  function sessionFlags() {
    const map = {};
    STORE.listSessions().forEach(function (item) { map[item.pointId] = item; });
    if (state.session && !state.session.free) {
      map[state.session.pointId] = { pointId: state.session.pointId, completed: state.session.completed, stage: state.session.stage };
    }
    return map;
  }

  function treeItemPoint(p, extraClass) {
    const flags = sessionFlags()[p.id];
    return '<button type="button" class="tree-item is-point ' + (extraClass || '') + '" data-type="point" data-id="' + p.id + '">' +
      '<span class="tree-index">' + p.no + '</span>' +
      '<span class="tree-body"><span class="tree-title">' + escape(p.title) + '</span>' +
      (flags ? '<span class="tree-note">' + (flags.completed ? '已完成' : '进行中 · ' + (window.Tutor.STAGE_LABEL[flags.stage] || '')) + '</span>' : '') +
      '</span>' +
      (flags && flags.completed ? '<i class="tree-done" title="已完成"></i>' : '') +
      '</button>';
  }

  function renderTree() {
    const body = $('#treeBody');
    const back = $('#treeBack');
    const crumb = $('#treeBreadcrumb');
    const scroll = body.scrollTop;
    const query = state.tree.query.trim();

    if (query) {
      const term = query.toLowerCase();
      const chapterHits = [];
      const sectionHits = [];
      const pointHits = [];
      K.chapters.forEach(function (ch, ci) {
        if (ch.title.toLowerCase().indexOf(term) >= 0) chapterHits.push({ ch: ch, ci: ci });
        ch.sections.forEach(function (sec, si) {
          if (sec.title.toLowerCase().indexOf(term) >= 0) sectionHits.push({ sec: sec, ci: ci, si: si });
          sec.points.forEach(function (id) {
            const p = K.getPoint(id);
            if (p.title.toLowerCase().indexOf(term) >= 0) pointHits.push(p);
          });
        });
      });
      let html = '';
      chapterHits.slice(0, 6).forEach(function (hit) {
        html += '<button type="button" class="tree-item is-chapter" data-type="chapter" data-ci="' + hit.ci + '">' +
          '<span class="tree-index">章</span><span class="tree-body"><span class="tree-title">' + escape(hit.ch.title) + '</span></span></button>';
      });
      sectionHits.slice(0, 6).forEach(function (hit) {
        html += '<button type="button" class="tree-item" data-type="section" data-ci="' + hit.ci + '" data-si="' + hit.si + '">' +
          '<span class="tree-index">节</span><span class="tree-body"><span class="tree-title">' + escape(hit.sec.title) + '</span>' +
          '<span class="tree-note">' + escape(K.chapters[hit.ci].title) + '</span></span></button>';
      });
      pointHits.slice(0, 40).forEach(function (p) {
        html += treeItemPoint(p, p.id === (state.session && state.session.pointId) ? 'is-selected' : '') + '';
      });
      if (!html) html = '<div class="tree-empty">没有匹配的章节或知识点。</div>';
      body.innerHTML = html;
      crumb.textContent = '搜索：' + query + '（' + (chapterHits.length + sectionHits.length + pointHits.length) + ' 个结果）';
      back.disabled = false;
      back.lastChild.textContent = '清空搜索';
      body.scrollTop = 0;
      return;
    }

    let html = '';
    if (state.tree.level === 'chapter') {
      K.chapters.forEach(function (ch, ci) {
        const count = ch.sections.reduce(function (n, s) { return n + s.points.length; }, 0);
        html += '<button type="button" class="tree-item is-chapter" data-type="chapter" data-ci="' + ci + '">' +
          '<span class="tree-index">' + (ci + 1) + '</span>' +
          '<span class="tree-body"><span class="tree-title">' + escape(ch.title) + '</span>' +
          '<span class="tree-note">' + ch.sections.length + ' 节 · ' + count + ' 个知识点</span></span>' +
          '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>';
      });
      crumb.textContent = '全部章节';
      back.disabled = true;
      back.lastChild.textContent = '返回上级';
    } else if (state.tree.level === 'section') {
      const ch = K.chapters[state.tree.chapterIndex];
      ch.sections.forEach(function (sec, si) {
        html += '<button type="button" class="tree-item" data-type="section" data-ci="' + state.tree.chapterIndex + '" data-si="' + si + '">' +
          '<span class="tree-index">' + (si + 1) + '</span>' +
          '<span class="tree-body"><span class="tree-title">' + escape(sec.title) + '</span>' +
          '<span class="tree-note">' + sec.points.length + ' 个知识点</span></span>' +
          '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>';
      });
      crumb.textContent = ch.title;
      back.disabled = false;
      back.lastChild.textContent = '返回上级';
    } else {
      const ch = K.chapters[state.tree.chapterIndex];
      const sec = ch.sections[state.tree.sectionIndex];
      sec.points.forEach(function (id) {
        const p = K.getPoint(id);
        html += treeItemPoint(p, p.id === (state.session && state.session.pointId) ? 'is-selected' : '');
      });
      crumb.textContent = ch.title + ' / ' + sec.title;
      back.disabled = false;
      back.lastChild.textContent = '返回上级';
    }
    body.innerHTML = html;
    body.scrollTop = scroll;
  }

  function focusTreePoint(pointId) {
    const p = K.getPoint(pointId);
    if (!p) return;
    state.tree.level = 'point';
    state.tree.chapterIndex = p.chapterIndex;
    state.tree.sectionIndex = p.sectionIndex;
    state.tree.query = '';
    $('#treeSearch').value = '';
    renderTree();
  }

  /* ---------------------------------------------------------------- 会话 */
  function persist() {
    if (!state.session || state.session.free) return;
    STORE.saveSession(state.session);
    if (state.session.completed && !state.session.recorded) {
      STORE.saveDayRecord(window.Tutor.record(state.session));
      state.session.recorded = true;
      STORE.saveSession(state.session);
      const d = new Date();
      state.calendar.year = d.getFullYear();
      state.calendar.month = d.getMonth();
      state.calendar.selected = today();
      renderCalendar();
      toast('已写入学情：' + state.session.title);
    }
  }

  function renderHeader() {
    const s = state.session;
    const free = !!(s && s.free);
    if (free) {
      $('#chatHeading').textContent = '自由提问';
      $('#stageName').textContent = '未选择知识点';
      $('#stageHint').textContent = '回答会指出涉及的知识点与推荐学习位置';
      $('#stageProgress').style.width = '0%';
    } else if (!s) {
      $('#chatHeading').textContent = '数学分析智能体';
      $('#stageName').textContent = '未选择知识点';
      $('#stageHint').textContent = '从左侧选择最低级知识点，或直接提问';
      $('#stageProgress').style.width = '0%';
    } else {
      const meta = window.Tutor.stageMeta(s);
      $('#chatHeading').textContent = s.title;
      $('#stageName').textContent = meta.label + ' · 第 ' + (meta.index + 1) + '/4 轮';
      $('#stageHint').textContent = s.chapter + ' / ' + s.section;
      $('#stageProgress').style.width = meta.progress + '%';
    }
    updateEngine();
  }

  function emptyChatHtml() {
    return '<div class="empty-state">' +
      '<div class="empty-mark"><img src="assets/logo-mark.png" alt="" width="46" height="46"></div>' +
      '<h3>从左侧选择一个最低级知识点</h3>' +
      '<p>系统会按「概念 → 性质 → 进阶定理 → 总结与作业」推进，并在右侧出题。没有配置 AI 接口时，本地引擎也能完成全部讲解、判卷与解析。</p>' +
      '<div class="empty-actions">' +
      '<button class="ghost-btn" type="button" data-jump="progress">查看学情</button>' +
      '<button class="ghost-btn" type="button" data-jump="settings">配置接口</button>' +
      '</div></div>';
  }

  function typingHtml() {
    return '<div class="message" id="typingMsg"><div class="message-avatar">M</div><div class="bubble"><span class="typing"><i></i><i></i><i></i></span></div></div>';
  }

  function messageHtml(msg) {
    const role = msg.role === 'user' ? 'user' : 'assistant';
    const tag = role === 'assistant' && msg.kind && msg.kind !== 'note'
      ? '<span class="message-tag">' + ({ lesson: '讲解', result: '判卷', summary: '总结', answer: '答疑', intro: '课程', analysis: '学情分析' }[msg.kind] || '') + '</span>'
      : '';
    const content = role === 'user' ? window.MathFmt.renderText(msg.text) : window.MathFmt.render(msg.text);
    const extra = msg.kind === 'lesson' ? ' is-result' : (msg.kind === 'analysis' ? ' is-analysis' : '');
    return '<div class="message is-' + role + '">' +
      '<div class="message-avatar">' + (role === 'user' ? '你' : 'M') + '</div>' +
      '<div class="bubble' + extra + '">' + tag + content + '</div></div>';
  }

  function renderMessages() {
    const box = $('#messages');
    const s = state.session || state.free;
    if (!s || !s.messages || !s.messages.length) {
      box.innerHTML = emptyChatHtml();
      return;
    }
    box.innerHTML = s.messages.map(messageHtml).join('');
    box.scrollTop = box.scrollHeight;
  }

  function renderQuizEmpty(text) {
    $('#quizBody').innerHTML = '<div class="quiz-empty"><h3>还没有题目</h3><p>' + escape(text || '选择知识点后，讲解结束会自动出题。') + '</p></div>';
    $('#quizLock').textContent = '选择知识点后，讲解结束会自动出题。';
    $('#hintBtn').disabled = true;
    $('#submitBtn').disabled = true;
    setPrimaryLabel('提交答案');
    ['statRound', 'statAsked', 'statRight', 'statWrong', 'statHints'].forEach(function (id, i) {
      $(('#' + id)).textContent = i === 3 ? '0%' : (i === 0 ? '—' : '0');
    });
    $('#quizSubtitle').textContent = '选择知识点后开始';
  }

  function setPrimaryLabel(text) {
    $('#submitBtn').innerHTML = ICON_CHECK + escape(text);
  }

  function optionLetter(i) { return ['A', 'B', 'C', 'D', 'E'][i] || String(i + 1); }

  function questionCard(q, index, round) {
    const submitted = !!round.submitted;
    const chosen = round.answers[q.id];
    const result = round.results ? round.results[index] : null;
    const hintShown = !!round.hints[q.id];
    const opts = q.options.map(function (text, i) {
      let cls = 'option';
      if (chosen != null && Number(chosen) === i && !submitted) cls += ' is-checked';
      if (submitted) {
        cls += ' is-locked';
        if (i === q.answer) cls += ' is-correct';
        if (result && !result.correct && result.chosen === i) cls += ' is-wrong';
        if (result && result.correct && result.chosen === i) cls += ' is-correct';
      }
      return '<label class="' + cls + '">' +
        '<input type="radio" name="q_' + q.id + '" value="' + i + '"' + (chosen != null && Number(chosen) === i ? ' checked' : '') + (submitted ? ' disabled' : '') + '>' +
        '<span class="marker">' + optionLetter(i) + '</span><span>' + window.MathFmt.renderText(text) + '</span></label>';
    }).join('');

    let resultHtml = '';
    if (submitted && result) {
      resultHtml = '<div class="result-line"><span class="result-badge ' + (result.correct ? 'is-right' : 'is-wrong') + '">' + (result.correct ? '正确' : '错误') + '</span>' +
        '<span>正确答案：' + optionLetter(q.answer) + '</span></div>' +
        '<div class="solution-box"><span class="label">解析</span>' + window.MathFmt.render(q.solution) + '</div>' +
        (result.correct ? '' : '<div class="hint-box"><span class="label">可能错因</span>' + window.MathFmt.renderText(q.error || '检查公式适用条件与计算符号。') + '</div>');
    }

    return '<div class="question-card' + (round.extra ? ' is-extra' : '') + '">' +
      '<div class="question-head"><span class="question-index">第 ' + (index + 1) + ' 题</span><span class="question-type">选择题' + (round.extra ? ' · 追加' : '') + (q.focus ? ' · 薄弱强化' : '') + '</span></div>' +
      '<div class="question-stem">' + window.MathFmt.renderText(q.stem) + '</div>' +
      '<div class="options">' + opts + '</div>' +
      '<div class="question-tool"><button class="small-btn" type="button" data-hint="' + q.id + '"' + (submitted ? ' disabled' : '') + '>' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3Z"/></svg>提示' +
      (hintShown ? '（已用）' : '') + '</button><span class="question-type">' + (submitted ? '已提交' : '可请求提示') + '</span></div>' +
      (hintShown ? '<div class="hint-box"><span class="label">提示</span>' + window.MathFmt.renderText(q.hint || '回看本轮讲解中的定义与公式。') + '</div>' : '') +
      resultHtml + '</div>';
  }

  function homeworkCard(q, index) {
    return '<div class="homework-card">' +
      '<h4>课后思考题 ' + (index + 1) + '</h4>' +
      '<div class="question-stem">' + window.MathFmt.render(q.stem) + '</div>' +
      '<div class="question-tool">' +
      '<button class="small-btn" type="button" data-hw-hint="' + q.id + '">' + (q.hintShown ? '提示已展开' : '给我提示') + '</button>' +
      '<button class="small-btn" type="button" data-hw-solution="' + q.id + '">' + (q.solutionShown ? '解析已展开' : '查看解析') + '</button>' +
      '</div>' +
      (q.hintShown ? '<div class="hint-box"><span class="label">提示</span>' + window.MathFmt.render(q.hint) + '</div>' : '') +
      (q.solutionShown ? '<div class="solution-box"><span class="label">解答</span>' + window.MathFmt.render(q.solution) + '</div>' : '') +
      '</div>';
  }

  function renderStats() {
    const s = state.session;
    const st = s && !s.free ? window.Tutor.stats(s) : { rounds: 0, asked: 0, right: 0, wrongRate: 0, hints: 0 };
    $('#statRound').textContent = s && !s.free ? (s.stage === 'summary' ? '完成' : String(st.rounds)) : '—';
    $('#statAsked').textContent = String(st.asked);
    $('#statRight').textContent = String(st.right);
    $('#statWrong').textContent = st.wrongRate + '%';
    $('#statHints').textContent = String(st.hints);
  }

  function renderQuiz() {
    const s = state.session;
    const body = $('#quizBody');
    if (!s || s.free) { renderQuizEmpty(); return; }
    $('#quizSubtitle').textContent = s.title + ' · ' + (window.Tutor.STAGE_LABEL[s.stage] || '');

    if (s.stage === 'summary') {
      renderStats();
      body.innerHTML = (s.homework || []).map(homeworkCard).join('');
      $('#quizLock').textContent = '课程已完成。课后题可请求提示或解析；仍可在对话中继续提问。';
      $('#hintBtn').disabled = true;
      $('#submitBtn').disabled = true;
      setPrimaryLabel('课程已完成');
      return;
    }

    const round = s.round;
    if (!round) { renderQuizEmpty('正在准备本轮题目…'); return; }
    renderStats();
    body.innerHTML = round.questions.map(function (q, i) { return questionCard(q, i, round); }).join('');
    $('#hintBtn').disabled = !!round.submitted;
    if (round.submitted) {
      $('#quizLock').textContent = '本轮已提交。输入文字或点击“继续下一阶段”。';
      setPrimaryLabel('继续下一阶段');
      $('#submitBtn').disabled = false;
    } else {
      const left = round.questions.filter(function (q) { return round.answers[q.id] == null; }).length;
      $('#quizLock').textContent = left > 0 ? ('还有 ' + left + ' 题未作答；可请求提示。') : '已全部作答，提交后逐题解析。';
      setPrimaryLabel(round.extra ? '提交追加题' : '提交答案');
      $('#submitBtn').disabled = false;
    }
  }

  function renderAll() {
    renderHeader();
    renderMessages();
    renderQuiz();
  }

  async function enhanceLesson(session) {
    if (!window.MathAgents.isReady()) return;
    const target = session.messages.filter(function (m) { return m.kind === 'lesson'; }).slice(-1)[0];
    if (!target || target.aiEnhanced) return;
    const point = K.getPoint(session.pointId);
    const original = target.text;
    const res = await window.MathAgents.enrichLesson(point, session.stage, original, window.LearnProfile.get());
    if (res.source !== 'ai') { notifyAiFallback(res); return; }
    if (state.session !== session) return;
    const current = session.messages.filter(function (m) { return m.id === target.id; })[0];
    if (!current || current.text !== original) return;
    current.text = res.text;
    current.aiEnhanced = true;
    persist();
    renderMessages();
  }

  async function enhanceReview(session, submittedRound, results) {
    if (!window.MathAgents.isReady()) return;
    const index = results.findIndex(function (r) { return !r.correct; });
    if (index < 0) return;
    const q = submittedRound.questions[index];
    const chosen = results[index].chosen == null ? '未作答' : window.MathFmt.plain(q.options[results[index].chosen]);
    const point = K.getPoint(session.pointId);
    const res = await window.MathAgents.enrichReview(point, q, chosen, window.MathFmt.plain(q.options[q.answer]), q.error || '检查公式适用条件。', window.LearnProfile.get());
    if (res.source !== 'ai') { notifyAiFallback(res); return; }
    if (state.session !== session) return;
    window.Tutor.push(session, 'assistant', '### 评审智能体补充\n\n' + res.text, 'result');
    persist();
    renderMessages();
  }

  function applyResult(session, submittedRound, result) {
    persist();
    renderAll();
    renderTree();
    if (result && result.ok) enhanceReview(session, submittedRound, result.results);
  }

  function showGenerating(point) {
    $('#chatHeading').textContent = point ? point.title : '正在生成';
    $('#stageName').textContent = '正在生成';
    $('#stageHint').textContent = '已接入模型，正在等待 LLM 生成专属讲解';
    $('#stageProgress').style.width = '12%';
    $('#messages').innerHTML = '<div class="empty-state">' +
      '<div class="empty-mark"><img src="assets/logo-mark.png" alt="" width="46" height="46"></div>' +
      '<h3>正在生成专属讲解</h3>' +
      '<p>已接入模型，正在等待 LLM 返回内容；生成完成后会自动显示，不会先展示默认内容。</p>' +
      '<div class="typing"><i></i><i></i><i></i></div>' +
      '</div>';
    $('#quizBody').innerHTML = '<div class="quiz-empty"><h3>正在生成</h3><p>等待模型返回内容后自动生成题目。</p></div>';
    $('#quizLock').textContent = '正在等待模型生成内容…';
    $('#hintBtn').disabled = true;
    $('#submitBtn').disabled = true;
  }

  function purgeDefaultSessions() {
    if (!window.MathApi.isReady()) return 0;
    let removed = 0;
    STORE.listSessions().forEach(function (item) {
      const session = STORE.getSession(item.pointId);
      if (session && !session.aiLessons) {
        STORE.deleteSession(item.pointId);
        removed += 1;
      }
    });
    if (state.session && !state.session.free && !state.session.aiLessons) {
      state.session = null;
      state.free = null;
      renderAll();
    }
    if (removed) {
      renderTree();
      toast('已清除 ' + removed + ' 个默认内容会话，进入课程后将由模型重新生成。');
    }
    return removed;
  }

  async function selectPoint(pointId) {
    if (state.busy) return;
    if (state.session && !state.session.free && state.session.pointId === pointId) {
      closeDrawers();
      return;
    }
    if (state.session && !state.session.free) STORE.saveSession(state.session);
    state.free = null;
    const saved = STORE.getSession(pointId);
    let restored = false;
    let session = null;
    if (saved) {
      session = window.Tutor.normalize(saved);
    }
    if (!session) {
      const point = K.getPoint(pointId);
      let aiLessons = null;
      let aiQuizzes = null;
      if (window.MathApi.isReady()) {
        showGenerating(point);
        setBusy(true);
        try {
          const generated = await window.MathAgents.generateCourse(point, window.LearnProfile.get());
          if (generated && generated.source === 'ai') {
            aiLessons = generated.lessons;
            const quiz = await window.MathAgents.generateQuiz(point, window.LearnProfile.get());
            if (quiz && quiz.source === 'ai') {
              aiQuizzes = quiz.quizzes;
              if (quiz.partial) toast('部分阶段出题失败：' + quiz.error + '；该阶段使用本地题目。', true);
            } else if (quiz && quiz.error) {
              toast('AI 出题失败：' + quiz.error + '；已使用本地题目。', true);
            }
          } else {
            const reason = generated && generated.error ? generated.error : '返回内容不可用';
            toast('模型生成失败：' + reason + '；已使用本地内容。', true);
          }
        } catch (err) {
          toast('模型生成失败：' + (err && err.message ? err.message : '未知错误') + '；已使用本地内容。', true);
        } finally {
          setBusy(false);
        }
      }
      session = window.Tutor.start(pointId, {
        weak: window.LearnProfile.isWeak(pointId, point ? point.family : ''),
        analysisNote: window.LearnProfile.lessonNote(point)
      }, aiLessons, aiQuizzes);
      restored = false;
    } else {
      restored = true;
      if (session.stage === 'summary' && session.completed && !session.recorded) {
        STORE.saveDayRecord(window.Tutor.record(session));
        session.recorded = true;
      }
    }
    state.session = session;
    persist();
    focusTreePoint(pointId);
    renderAll();
    closeDrawers();
  }

  function advanceStage() {
    const s = state.session;
    if (!s || s.free) return;
    const point = K.getPoint(s.pointId);
    const res = window.Tutor.advance(s, {
      weak: window.LearnProfile.isWeak(s.pointId, point ? point.family : ''),
      analysisNote: window.LearnProfile.lessonNote(point)
    });
    if (!res.ok) { toast(res.message); return; }
    persist();
    renderAll();
    renderTree();
    renderProfile();
    if (window.MathAgents.isReady()) enhanceLesson(s);
  }

  function submitRound() {
    const s = state.session;
    const round = s.round;
    if (!round || round.submitted) { advanceStage(); return; }
    const missing = round.questions.filter(function (q) { return round.answers[q.id] == null; });
    if (missing.length) { toast('还有 ' + missing.length + ' 题未作答。'); return; }
    const submittedRound = round;
    const point = K.getPoint(s.pointId);
    const result = window.Tutor.submit(s, round.answers, {
      isWeak: window.LearnProfile.isWeak(s.pointId, point ? point.family : ''),
      analyst: function (session, results, submitted) {
        window.LearnProfile.recordQuiz(session, results, submitted);
        return window.LearnProfile.roundNote(session, results, submitted);
      }
    });
    if (!result.ok) { toast(result.message); return; }
    applyResult(s, submittedRound, result);
    renderProfile();
    scheduleProfileAnalysis();
  }

  function primaryAction() {
    const s = state.session;
    if (!s || s.free || s.stage === 'summary') return;
    if (s.awaiting || (s.round && s.round.submitted)) { advanceStage(); return; }
    submitRound();
  }

  async function freeAsk(text) {
    if (!state.free) state.free = { free: true, title: '自由提问', messages: [] };
    state.free.messages.push({ id: 'f' + state.free.messages.length, role: 'user', text: text, kind: 'user' });
    renderAll();
    setBusy(true);
    $('#messages').insertAdjacentHTML('beforeend', typingHtml());
    const res = await window.MathAgents.ask(null, text);
    setBusy(false);
    notifyAiFallback(res);
    const typing = $('#typingMsg');
    if (typing) typing.remove();
    let body = res.text;
    const hit = window.MathAgents.classify(text);
    if (res.source === 'ai') {
      if (hit) body = '涉及知识点：**' + hit.point.title + '**（' + hit.point.chapter + ' / ' + hit.point.section + '）\n\n' + body;
    }
    state.free.messages.push({ id: 'f' + state.free.messages.length, role: 'assistant', text: body, kind: 'answer' });
    window.LearnProfile.recordQuestion(text, hit, null);
    renderProfile();
    scheduleProfileAnalysis();
    renderAll();
  }

  function buildChatContext(session) {
    if (!session || session.free) return '';
    const messages = session.messages || [];
    const lesson = messages.slice().reverse().filter(function (m) { return m.kind === 'lesson' || m.kind === 'summary'; })[0];
    const recent = messages.slice(-8).map(function (m) {
      return (m.role === 'user' ? '学生' : '助手') + ': ' + String(m.text || '').slice(0, 1200);
    }).join('\n');
    const quiz = session.round ? session.round.questions.map(function (q, i) {
      return '第 ' + (i + 1) + ' 题：' + q.stem;
    }).join('\n') : '';
    return [
      '当前阶段：' + (window.Tutor.STAGE_LABEL[session.stage] || ''),
      lesson ? '当前讲解：\n' + String(lesson.text || '').slice(0, 7000) : '',
      quiz ? '当前题目：\n' + quiz.slice(0, 2600) : '',
      recent ? '最近对话：\n' + recent : ''
    ].filter(Boolean).join('\n\n');
  }

  async function handleSend() {
    const input = $('#input');
    const text = input.value.trim();
    if (!text || state.busy) return;
    input.value = '';
    resizeInput();

    const s = state.session;
    if (!s || s.free) { await freeAsk(text); return; }

    if (s.awaiting && s.stage !== 'summary') {
      window.Tutor.push(s, 'user', text, 'user');
      advanceStage();
      return;
    }

    window.Tutor.push(s, 'user', text, 'user');
    persist();
    renderMessages();
    setBusy(true);
    $('#messages').insertAdjacentHTML('beforeend', typingHtml());
    const res = await window.MathAgents.ask(K.getPoint(s.pointId), text, buildChatContext(s));
    setBusy(false);
    notifyAiFallback(res);
    const typing = $('#typingMsg');
    if (typing) typing.remove();
    let body = res.text;
    const hit = window.MathAgents.classify(text);
    if (res.source === 'ai') {
      if (hit && hit.point.id !== s.pointId) {
        body = '涉及知识点：**' + hit.point.title + '**（' + hit.point.chapter + ' / ' + hit.point.section + '）\n\n' + body;
      }
    }
    window.Tutor.push(s, 'assistant', body, 'answer');
    window.LearnProfile.recordQuestion(text, hit, s.pointId);
    renderProfile();
    scheduleProfileAnalysis();
    persist();
    renderMessages();
  }

  function setBusy(busy) {
    state.busy = busy;
    $('#sendBtn').disabled = busy;
    $('#input').disabled = busy;
  }

  function resizeInput() {
    const input = $('#input');
    if (!input) return;
    input.style.height = 'auto';
    const fs = Number(getComputedStyle(document.documentElement).getPropertyValue('--fs')) || 1;
    input.style.height = Math.min(input.scrollHeight, 150 * fs) + 'px';
  }

  function backToEmpty() {
    if (state.session && !state.session.free) STORE.saveSession(state.session);
    state.session = null;
    state.free = null;
    renderAll();
    renderTree();
  }

  async function clearCurrent() {
    const s = state.session;
    if (!s && !state.free) { toast('当前没有可删除的会话。'); return; }
    const name = s && !s.free ? ('「' + s.title + '」') : '自由提问';
    const yes = await confirmDialog('删除当前会话', '<p>确定删除' + escape(name) + '的对话记录吗？</p><p>只影响当前会话，其它知识点与学情记录不会删除。</p>', '删除', true);
    if (!yes) return;
    if (s && !s.free) STORE.deleteSession(s.pointId);
    state.session = null;
    state.free = null;
    renderAll();
    renderTree();
    updateDataSummary();
    toast('当前会话已删除。');
  }

  /* ---------------------------------------------------------------- 学情 */
  function ymd(d) {
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function renderCalendar() {
    const cal = state.calendar;
    const year = cal.year;
    const month = cal.month;
    const first = new Date(year, month, 1);
    const start = first.getDay();
    const days = new Date(year, month + 1, 0).getDate();
    const prevDays = new Date(year, month, 0).getDate();
    const map = STORE.getDayMap();
    const monthPrefix = year + '-' + String(month + 1).padStart(2, '0') + '-';
    const learnedDays = Object.keys(map).filter(function (k) {
      return k.indexOf(monthPrefix) === 0 && (map[k].records || []).length;
    }).length;
    $('#calendarTitle').textContent = year + ' 年 ' + (month + 1) + ' 月';
    $('#calendarSummary').textContent = '本月有学习记录 ' + learnedDays + ' 天';

    const selected = cal.selected || today();
    let html = '';
    for (let i = 0; i < 42; i += 1) {
      const offset = i - start + 1;
      let d;
      let outside = false;
      if (offset < 1) { d = new Date(year, month - 1, prevDays + offset); outside = true; }
      else if (offset > days) { d = new Date(year, month + 1, offset - days); outside = true; }
      else { d = new Date(year, month, offset); }
      const key = ymd(d);
      const has = map[key] && (map[key].records || []).length;
      const cls = ['calendar-day'];
      if (outside) cls.push('is-outside');
      if (key === today()) cls.push('is-today');
      if (key === selected) cls.push('is-selected');
      if (has) cls.push('has-record');
      html += '<button type="button" class="' + cls.join(' ') + '" data-day="' + key + '">' + d.getDate() + '</button>';
    }
    $('#calendarGrid').innerHTML = html;
    renderDay();
  }

  function renderDay() {
    const date = state.calendar.selected || today();
    const day = STORE.getDay(date);
    const records = (day.records || []).slice();
    $('#dayTitle').textContent = date;
    $('#dayMeta').textContent = records.length ? ('当天完成 ' + records.length + ' 个知识点') : '查看当天的学习记录';
    if (!records.length) {
      $('#dayRecords').innerHTML = '<div class="empty-block"><h4>暂无学习记录</h4><p>完成一个知识点的作业阶段后，会自动写入当天学习数据。</p></div>';
      return;
    }
    $('#dayRecords').innerHTML = records.map(function (r) {
      const st = r.stats || {};
      const pitfalls = (r.pitfalls || []).map(function (p) {
        return '<li><i>!</i><span>' + window.MathFmt.renderText(p) + '</span></li>';
      }).join('');
      return '<div class="record-card"><h4>' + escape(r.title) + '</h4>' +
        '<p class="record-meta">' + escape(r.chapter || '') + ' / ' + escape(r.section || '') + '</p>' +
        '<p class="record-summary">' + escape(r.digest || '') + '</p>' +
        '<div class="record-stat"><span>题数 ' + (st.asked || 0) + '</span><span>正确 ' + (st.right || 0) + '</span><span>错题率 ' + (st.wrongRate || 0) + '%</span><span>提示 ' + (st.hints || 0) + '</span></div>' +
        (pitfalls ? '<ul class="hint-list">' + pitfalls + '</ul>' : '') +
        '</div>';
    }).join('');
  }

  function shiftMonth(delta) {
    const cal = state.calendar;
    const d = new Date(cal.year, cal.month + delta, 1);
    cal.year = d.getFullYear();
    cal.month = d.getMonth();
    const selected = new Date(cal.selected || today());
    const day = Math.min(selected.getDate(), new Date(cal.year, cal.month + 1, 0).getDate());
    cal.selected = ymd(new Date(cal.year, cal.month, day));
    renderCalendar();
  }

  /* ---------------------------------------------------------------- 视图 */
  function navigate(view) {
    state.view = view;
    $$('[data-view-panel]').forEach(function (panel) {
      panel.classList.toggle('is-active', panel.getAttribute('data-view-panel') === view);
    });
    $$('.tab').forEach(function (tab) {
      tab.classList.toggle('is-active', tab.getAttribute('data-nav') === view);
    });
    if (view === 'progress') { renderCalendar(); renderProfile(); }
    if (view === 'settings') { loadSettingsUI(); updateDataSummary(); updateEngine(); }
    if (view === 'learn') { renderAll(); }
  }

  function closeDrawers() {
    $('#treePane').classList.remove('is-open');
    $('#quizPane').classList.remove('is-open');
  }

  /* ---------------------------------------------------------------- 设置 UI */
  function loadSettingsUI() {
    const s = STORE.getSettings();
    applySettings();
    $('#bgBlur').value = String(s.background.blur || 0);
    $('#bgOverlay').value = String(Math.round((s.background.overlay == null ? 0.35 : s.background.overlay) * 100));
    $('#bgBlurValue').textContent = (s.background.blur || 0) + 'px';
    $('#bgOverlayValue').textContent = Math.round((s.background.overlay == null ? 0.35 : s.background.overlay) * 100) + '%';
    $('#bgStatus').textContent = s.background.kind === 'none' ? '未设置自定义背景' : ('当前背景：' + (s.background.name || '本地图片'));
    const api = window.MathApi.getUserConfig();
    $('#apiBase').value = api.baseUrl || '';
    $('#apiModel').value = api.model || '';
    $('#apiKey').value = api.apiKey || '';
    const modelSelect = $('#apiModelSelect');
    if (modelSelect) {
      modelSelect.hidden = true;
      modelSelect.innerHTML = '';
    }
    if ($('#modelsStatus')) $('#modelsStatus').textContent = '填写服务地址与 API Key 后可读取模型列表。';
    updateEngine();
  }

  function bindSettings() {
    $$('[data-palette-set]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        STORE.saveSettings({ palette: btn.getAttribute('data-palette-set') });
        applySettings(true);
      });
    });
    $$('[data-font-set]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        STORE.saveSettings({ fs: Number(btn.getAttribute('data-font-set')) });
        applySettings();
        resizeInput();
      });
    });

    $('#bgPick').addEventListener('click', function () { $('#bgFile').click(); });
    $('#bgFile').addEventListener('change', function () {
      const file = this.files && this.files[0];
      this.value = '';
      if (!file) return;
      if (file.type.indexOf('image/') !== 0) { toast('请选择图片文件。', true); return; }
      if (file.size > 10 * 1024 * 1024) { toast('图片请控制在 10MB 以内。', true); return; }
      STORE.saveBackground(file).then(function () {
        applyBackground();
        toast('背景已更新。');
      }).catch(function (err) {
        toast(err.message || '背景保存失败。', true);
      });
    });
    $('#bgClear').addEventListener('click', function () {
      STORE.clearBackground().then(function () {
        applyBackground();
        toast('已移除自定义背景。');
      });
    });
    $('#bgBlur').addEventListener('input', function () {
      const value = Number(this.value);
      $('#bgBlurValue').textContent = value + 'px';
      document.documentElement.style.setProperty('--bg-blur', value + 'px');
    });
    $('#bgBlur').addEventListener('change', function () {
      const s = STORE.getSettings();
      STORE.saveSettings({ background: Object.assign({}, s.background, { blur: Number(this.value) }) });
    });
    $('#bgOverlay').addEventListener('input', function () {
      const value = Number(this.value) / 100;
      $('#bgOverlayValue').textContent = Math.round(value * 100) + '%';
      document.documentElement.style.setProperty('--bg-veil', String(value));
    });
    $('#bgOverlay').addEventListener('change', function () {
      const s = STORE.getSettings();
      STORE.saveSettings({ background: Object.assign({}, s.background, { overlay: Number(this.value) / 100 }) });
    });

    $('#loadModels').addEventListener('click', function () {
      const btn = this;
      const base = $('#apiBase').value.trim();
      const key = $('#apiKey').value.trim();
      const status = $('#modelsStatus');
      const select = $('#apiModelSelect');
      if (!base || !key) {
        status.textContent = '请先填写服务地址与 API Key。';
        status.className = 'field-status is-error';
        return;
      }
      btn.disabled = true;
      status.textContent = '正在读取可用模型…';
      status.className = 'field-status';
      window.MathApi.listModels({ baseUrl: base, apiKey: key }).then(function (res) {
        btn.disabled = false;
        if (!res.ok) {
          select.hidden = true;
          status.textContent = '读取失败：' + (res.error || '未知错误');
          status.className = 'field-status is-error';
          return;
        }
        select.innerHTML = res.models.map(function (id) {
          return '<option value="' + window.MathFmt.escapeHtml(id) + '">' + window.MathFmt.escapeHtml(id) + '</option>';
        }).join('');
        select.hidden = false;
        const current = $('#apiModel').value.trim();
        if (res.models.indexOf(current) >= 0) select.value = current;
        else if (res.models[0]) $('#apiModel').value = res.models[0];
        select.value = $('#apiModel').value;
        status.textContent = '已读取 ' + res.models.length + ' 个模型，请在下拉框选择。';
        status.className = 'field-status is-ok';
      });
    });
    $('#apiModelSelect').addEventListener('change', function () {
      if (this.value) $('#apiModel').value = this.value;
    });
    $('#saveApi').addEventListener('click', function () {
      const base = $('#apiBase').value.trim();
      const model = $('#apiModel').value.trim();
      const key = $('#apiKey').value.trim();
      window.MathApi.saveConfig({ baseUrl: base, model: model, apiKey: key });
      state.aiNoticeShown = false;
      updateEngine();
      updateDataSummary();
      if (base && model && key) {
        purgeDefaultSessions();
        toast('自己的接口已保存。');
      } else {
        toast('接口信息不完整，当前使用本地引擎。');
      }
    });
    $('#testApi').addEventListener('click', function () {
      const btn = this;
      btn.disabled = true;
      const status = $('#apiStatus');
      const base = $('#apiBase').value.trim();
      const model = $('#apiModel').value.trim();
      const key = $('#apiKey').value.trim();
      if (base && model && key) {
        window.MathApi.saveConfig({ baseUrl: base, model: model, apiKey: key });
        updateEngine();
      }
      status.textContent = '正在测试连接…';
      status.className = 'field-status';
      window.MathApi.test().then(function (res) {
        btn.disabled = false;
        if (res.ok) {
          purgeDefaultSessions();
          status.textContent = '短请求连接成功；进入课程后将分阶段生成完整内容。';
          status.className = 'field-status is-ok';
        } else {
          status.textContent = '连接失败：' + (res.error || '未知错误');
          status.className = 'field-status is-error';
        }
      });
    });
    $('#clearApi').addEventListener('click', function () {
      window.MathApi.clearConfig();
      state.aiNoticeShown = false;
      $('#apiBase').value = '';
      $('#apiModel').value = '';
      $('#apiKey').value = '';
      $('#apiModelSelect').hidden = true;
      $('#apiModelSelect').innerHTML = '';
      $('#modelsStatus').textContent = '填写服务地址与 API Key 后可读取模型列表。';
      updateEngine();
      toast('已清除接口配置，切换为本地引擎。');
    });

    $('#exportAll').addEventListener('click', function () {
      STORE.exportAll();
      toast('已导出全部数据（不包含 API Key）。');
    });
    $('#clearStudy').addEventListener('click', async function () {
      const yes = await confirmDialog('清空学习记录', '<p>将删除所有会话与学情记录，但保留主题、背景与接口设置。</p><p>此操作不可撤销。</p>', '清空', true);
      if (!yes) return;
      STORE.clearSessions();
      STORE.clearDays();
      STORE.clearProfile();
      STORE.clearQuestionHistory();
      state.session = null;
      state.free = null;
      renderAll();
      renderTree();
      renderProfile();
      updateDataSummary();
      renderCalendar();
      toast('学习记录已清空。');
    });
    $('#factoryReset').addEventListener('click', async function () {
      const yes = await confirmDialog('恢复出厂设置', '<p>将删除本机的接口配置、主题、背景、会话与学情记录，并重播启动页。</p><p>此操作不可撤销。</p>', '恢复出厂', true);
      if (!yes) return;
      await STORE.resetAll();
      state.session = null;
      state.free = null;
      state.bgUrl = '';
      state.tree = { level: 'chapter', chapterIndex: null, sectionIndex: null, query: '' };
      $('#treeSearch').value = '';
      applySettings();
      applyBackground();
      renderAll();
      renderTree();
      loadSettingsUI();
      updateDataSummary();
      renderCalendar();
      renderProfile();
      showSplash(1000);
      toast('已恢复出厂设置。');
    });
  }

  /* ---------------------------------------------------------------- 事件绑定 */
  function bindBasics() {
    $$('.tab').forEach(function (tab) {
      tab.addEventListener('click', function () { navigate(tab.getAttribute('data-nav')); });
    });
    $('#openTree').addEventListener('click', function () { $('#treePane').classList.add('is-open'); });
    $('#closeTree').addEventListener('click', closeDrawers);
    $('#openQuiz').addEventListener('click', function () { $('#quizPane').classList.add('is-open'); });
    $('#closeQuiz').addEventListener('click', closeDrawers);
    $('#backBtn').addEventListener('click', backToEmpty);
    $('#clearBtn').addEventListener('click', clearCurrent);
    window.addEventListener('resize', function () { if (window.innerWidth > 1180) closeDrawers(); });

    $('#treeBack').addEventListener('click', function () {
      if (state.tree.query) {
        state.tree.query = '';
        $('#treeSearch').value = '';
        renderTree();
        return;
      }
      if (state.tree.level === 'point') { state.tree.level = 'section'; state.tree.sectionIndex = null; }
      else if (state.tree.level === 'section') { state.tree.level = 'chapter'; state.tree.chapterIndex = null; }
      renderTree();
    });

    let searchTimer = 0;
    $('#treeSearch').addEventListener('input', function () {
      const value = this.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.tree.query = value.trim();
        renderTree();
      }, 140);
    });

    $('#treeBody').addEventListener('click', function (event) {
      const btn = event.target.closest('.tree-item');
      if (!btn) return;
      const type = btn.getAttribute('data-type');
      if (type === 'chapter') {
        state.tree.level = 'section';
        state.tree.chapterIndex = Number(btn.getAttribute('data-ci'));
        state.tree.sectionIndex = null;
        state.tree.query = '';
        $('#treeSearch').value = '';
        renderTree();
      } else if (type === 'section') {
        state.tree.level = 'point';
        state.tree.chapterIndex = Number(btn.getAttribute('data-ci'));
        state.tree.sectionIndex = Number(btn.getAttribute('data-si'));
        state.tree.query = '';
        $('#treeSearch').value = '';
        renderTree();
      } else if (type === 'point') {
        selectPoint(btn.getAttribute('data-id'));
      }
    });

    $('#messages').addEventListener('click', function (event) {
      const btn = event.target.closest('[data-jump]');
      if (btn) navigate(btn.getAttribute('data-jump'));
    });

    $('#quizBody').addEventListener('change', function (event) {
      const input = event.target.closest('input[type="radio"]');
      if (!input || !state.session || !state.session.round) return;
      const qid = input.name.replace(/^q_/, '');
      state.session.round.answers[qid] = Number(input.value);
      persist();
      const pane = $('#quizPane');
      const body = $('#quizBody');
      const keepScroll = body ? body.scrollTop : 0;
      if (pane) pane.scrollTop = 0;
      requestAnimationFrame(function () {
        if (pane) pane.scrollTop = 0;
        if (body) body.scrollTop = keepScroll;
      });
      const lock = $('#quizLock');
      const left = state.session.round.questions.filter(function (q) { return state.session.round.answers[q.id] == null; }).length;
      if (lock) lock.textContent = left > 0 ? ('还有 ' + left + ' 题未作答；可请求提示。') : '已全部作答，提交后逐题解析。';
      $$('.option', input.closest('.question-card')).forEach(function (card) {
        card.classList.toggle('is-checked', card === input.closest('.option'));
      });
    });

    $('#quizBody').addEventListener('click', function (event) {
      const hintBtn = event.target.closest('[data-hint]');
      if (hintBtn) {
        const res = window.Tutor.hint(state.session, hintBtn.getAttribute('data-hint'));
        if (res) { persist(); renderQuiz(); toast(res.first ? '提示已记录（本阶段提示次数 ' + window.Tutor.stats(state.session).hints + '）' : '这是本题已展开的提示。'); }
        return;
      }
      const hwHint = event.target.closest('[data-hw-hint]');
      if (hwHint) {
        window.Tutor.homeworkHint(state.session, hwHint.getAttribute('data-hw-hint'));
        persist(); renderQuiz();
        return;
      }
      const hwSol = event.target.closest('[data-hw-solution]');
      if (hwSol) {
        window.Tutor.homeworkSolution(state.session, hwSol.getAttribute('data-hw-solution'));
        persist(); renderQuiz();
      }
    });

    $('#hintBtn').addEventListener('click', function () {
      const s = state.session;
      if (!s || s.free || !s.round || s.round.submitted) { toast('当前没有可提示的题目。'); return; }
      const res = window.Tutor.hintNext(s);
      if (!res) { toast('当前没有可提示的题目。'); return; }
      persist(); renderQuiz();
      toast('已展示一道题的提示。');
    });

    $('#submitBtn').addEventListener('click', primaryAction);
    $('#sendBtn').addEventListener('click', handleSend);
    $('#input').addEventListener('keydown', function (event) {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        handleSend();
      }
    });
    $('#input').addEventListener('input', resizeInput);

    $('#monthPrev').addEventListener('click', function () { shiftMonth(-1); });
    $('#monthNext').addEventListener('click', function () { shiftMonth(1); });
    $('#todayBtn').addEventListener('click', function () {
      const d = new Date();
      state.calendar.year = d.getFullYear();
      state.calendar.month = d.getMonth();
      state.calendar.selected = today();
      renderCalendar();
    });
    $('#calendarGrid').addEventListener('click', function (event) {
      const btn = event.target.closest('[data-day]');
      if (!btn) return;
      const date = btn.getAttribute('data-day');
      const parts = date.split('-').map(Number);
      state.calendar.year = parts[0];
      state.calendar.month = parts[1] - 1;
      state.calendar.selected = date;
      renderCalendar();
    });
    $('#exportDay').addEventListener('click', function () {
      const day = STORE.getDay(state.calendar.selected || today());
      if (!day.records || !day.records.length) { toast('当天没有学习记录。'); return; }
      STORE.exportDay(state.calendar.selected);
      toast('已导出当天数据。');
    });

    $('#modalClose').addEventListener('click', function () { closeModal(false); });
    $('#modal').addEventListener('click', function (event) {
      if (event.target === this) closeModal(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        if (!$('#modal').hidden) closeModal(false);
        closeDrawers();
      }
    });
  }

  /* ---------------------------------------------------------------- 启动 */
  function init() {
    state.calendar.selected = today();
    applySettings();
    applyBackground();
    bindBasics();
    bindSettings();
    setupSplash();
    if (state.session) { renderAll(); } else { renderHeader(); renderMessages(); renderQuizEmpty(); }
    renderTree();
    renderCalendar();
    renderProfile();
    loadSettingsUI();
    updateDataSummary();
    updateEngine();
    window.MathApi.init().then(function () {
      updateEngine();
      if (window.MathApi.isReady()) purgeDefaultSessions();
      if (state.view === 'settings') loadSettingsUI();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  window.MathProApp = {
    state: state,
    selectPoint: selectPoint,
    navigate: navigate,
    submitRound: submitRound,
    advanceStage: advanceStage,
    renderAll: renderAll
  };
})();