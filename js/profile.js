/* 学情分析智能体的本地学生画像：记录错题、提示与提问，形成薄弱点，
   并输出给教学内容、出题、评审三个智能体使用（记忆仍各自隔离）。 */
(function (root) {
  'use strict';

  const MAX_POINTS = 8;
  const MAX_EVENTS = 40;

  function blank() {
    return { updatedAt: 0, weakPoints: [], events: [], summary: '', source: 'local' };
  }

  function get() {
    const saved = root.Storage && root.Storage.getProfile ? root.Storage.getProfile() : null;
    if (!saved || typeof saved !== 'object') return blank();
    saved.weakPoints = Array.isArray(saved.weakPoints) ? saved.weakPoints : [];
    saved.events = Array.isArray(saved.events) ? saved.events : [];
    saved.summary = typeof saved.summary === 'string' ? saved.summary : '';
    saved.source = saved.source === 'ai' ? 'ai' : 'local';
    return saved;
  }

  function save(profile) {
    if (root.Storage && root.Storage.saveProfile) root.Storage.saveProfile(profile);
    return profile;
  }

  function info(pointId) {
    return root.MathKnowledge ? root.MathKnowledge.getPoint(pointId) : null;
  }

  function clamp(value) {
    return Math.max(0, Math.round(value * 10) / 10);
  }

  function ensure(profile, pointId, family) {
    let item = profile.weakPoints.filter(function (w) { return w.id === pointId; })[0];
    if (!item) {
      const p = info(pointId);
      item = {
        id: pointId,
        title: p ? p.title : pointId,
        family: family || (p ? p.family : ''),
        score: 0,
        wrong: 0,
        hints: 0,
        asks: 0,
        reasons: [],
        updatedAt: Date.now()
      };
      profile.weakPoints.push(item);
    }
    return item;
  }

  function pushEvent(profile, event) {
    profile.events.push(Object.assign({ at: Date.now() }, event));
    if (profile.events.length > MAX_EVENTS) profile.events = profile.events.slice(-MAX_EVENTS);
  }

  function normalize(profile) {
    profile.weakPoints = (profile.weakPoints || [])
      .filter(function (w) { return w && w.id && w.score > 0; })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, MAX_POINTS);
    profile.events = (profile.events || []).slice(-MAX_EVENTS);
    profile.updatedAt = Date.now();
    return profile;
  }

  function recordQuiz(session, results, round) {
    const profile = get();
    const item = ensure(profile, session.pointId, session.family);
    const wrong = results.filter(function (r) { return !r.correct; }).length;
    const hints = round && round.hints ? Object.keys(round.hints).length : 0;
    item.wrong += wrong;
    item.hints += hints;
    item.score = clamp(item.score + wrong * 2 + hints - (results.length - wrong) * 0.4);
    item.reasons = [];
    if (item.wrong) item.reasons.push('累计错题 ' + item.wrong + ' 道');
    if (item.hints) item.reasons.push('累计提示 ' + item.hints + ' 次');
    if (item.asks) item.reasons.push('提问 ' + item.asks + ' 次');
    const overview = root.MathKnowledge && root.MathKnowledge.overview ? root.MathKnowledge.overview(session.pointId) : null;
    if (overview && overview.pitfalls && overview.pitfalls.length) {
      item.reasons.push('易错点：' + String(overview.pitfalls[0]).replace(/\$/g, ''));
    }
    item.updatedAt = Date.now();
    pushEvent(profile, { type: 'quiz', pointId: session.pointId, wrong: wrong, total: results.length, hints: hints });
    return save(normalize(profile));
  }

  function recordQuestion(text, hit, currentPointId) {
    const target = hit && hit.point ? hit.point.id : currentPointId;
    if (!target) return get();
    const profile = get();
    const item = ensure(profile, target);
    item.asks += 1;
    item.score = clamp(item.score + 1);
    item.reasons = item.reasons.filter(function (r) { return r.indexOf('提问：') !== 0; });
    item.reasons.push('提问：' + String(text || '').slice(0, 36));
    item.updatedAt = Date.now();
    pushEvent(profile, { type: 'ask', pointId: target, text: String(text || '').slice(0, 80) });
    return save(normalize(profile));
  }

  function isWeak(pointId, family) {
    const profile = get();
    return profile.weakPoints.some(function (w) {
      return w.id === pointId || (family && w.family === family && w.score >= 2);
    });
  }

  function top(count) {
    return get().weakPoints.slice(0, count || 5);
  }

  function lessonNote(point) {
    if (!point) return '';
    const profile = get();
    const hit = profile.weakPoints.filter(function (w) { return w.id === point.id || (w.family === point.family && w.score >= 2); })[0];
    if (!hit) return '';
    return '### 学情分析\n\n学情分析智能体发现你在「' + hit.title + '」相关题目上错误或提示较多（薄弱分 ' + hit.score + '）。本轮讲解、出题与评审会适度提高这些薄弱点的权重。';
  }

  function roundNote(session, results, round) {
    const wrong = results.filter(function (r) { return !r.correct; }).length;
    const hints = round && round.hints ? Object.keys(round.hints).length : 0;
    const profile = get();
    const hit = profile.weakPoints.filter(function (w) { return w.id === session.pointId; })[0];
    if (!wrong && !hints) {
      return '### 学情分析\n\n本轮全部正确，已下调「' + session.title + '」的薄弱权重。';
    }
    return '### 学情分析\n\n本轮 ' + results.length + ' 题中错 ' + wrong + ' 题' + (hints ? '、使用提示 ' + hints + ' 次' : '') +
      '。已将「' + session.title + '」列为薄弱点（当前薄弱分 ' + (hit ? hit.score : 0) + '），后续讲解、出题与评审会适度加权。';
  }

  function summaryText() {
    const profile = get();
    if (!profile.weakPoints.length) return '目前没有明显薄弱点，继续完成课程后会自动积累画像。';
    return '当前薄弱点：' + profile.weakPoints.slice(0, 3).map(function (w) { return w.title + '（' + w.score + '）'; }).join('；') + '。';
  }

  function mergeAI(data) {
    if (!data) return get();
    const profile = get();
    if (data.summary) profile.summary = String(data.summary).slice(0, 600);
    if (Array.isArray(data.weakPoints)) {
      data.weakPoints.forEach(function (w) {
        if (!w || !w.pointId) return;
        const p = info(w.pointId);
        if (!p) return;
        const item = ensure(profile, w.pointId, p.family);
        if (w.reason) item.reasons = [String(w.reason).slice(0, 120)];
        item.updatedAt = Date.now();
      });
    }
    profile.source = 'ai';
    return save(normalize(profile));
  }

  function reset() {
    if (root.Storage && root.Storage.clearProfile) root.Storage.clearProfile();
  }

  root.LearnProfile = {
    get: get,
    save: save,
    recordQuiz: recordQuiz,
    recordQuestion: recordQuestion,
    isWeak: isWeak,
    top: top,
    lessonNote: lessonNote,
    roundNote: roundNote,
    summaryText: summaryText,
    mergeAI: mergeAI,
    reset: reset
  };
})(typeof window !== 'undefined' ? window : globalThis);