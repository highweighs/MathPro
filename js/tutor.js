/* MathPro 教学状态机：概念 → 性质 → 进阶定理 → 总结与作业。
   纯逻辑模块，不直接操作 DOM，便于单元测试。 */
(function (root) {
  'use strict';

  const STAGES = ['concept', 'basics', 'deepen', 'summary'];
  const STAGE_LABEL = { concept: '概念', basics: '性质', deepen: '进阶定理', summary: '总结与作业' };
  const STAGE_HINT = {
    concept: '先读定义与公式，再看三道例题',
    basics: '把性质与常用结论串起来',
    deepen: '进入定理与公式结论，难度提高',
    summary: '课程总结与两道课后题'
  };
  const STAGE_PROGRESS = { concept: 12, basics: 37, deepen: 63, summary: 90 };
  const LETTER = ['A', 'B', 'C', 'D', 'E'];
  const now = function () { return Date.now(); };

  function localDate(ts) {
    const d = new Date(ts || now());
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function makeId() {
    return 's_' + now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function push(session, role, text, kind) {
    const msg = {
      id: 'm' + (session.messages.length + 1),
      role: role,
      text: String(text || ''),
      kind: kind || 'note',
      at: now()
    };
    session.messages.push(msg);
    return msg;
  }

  function intro(session) {
    return [
      '## 开始学习',
      '**' + session.chapter + ' / ' + session.section + ' / ' + session.title + '**',
      '本讲按「概念 → 性质 → 进阶定理 → 总结与作业」四轮推进。每轮讲解后，右侧会生成 3 道选择题；提交后逐题给出答案、解析与错因分析。',
      '等待阶段输入文字会作为“继续下一阶段”的信号；课程中也可以随时在对话里提问。'
    ].join('\n\n');
  }

  function stageNote(session) {
    const idx = session.stageIndex;
    return '### 第 ' + (idx + 1) + '/4 轮 · ' + STAGE_LABEL[session.stage] + '\n\n右侧已生成 3 道选择题。' + (idx === 0 ? '先读讲解，再作答。' : '可以随时提问，提交后会逐题解析。');
  }

  function enterStage(session, index, opts) {
    const p = root.MathKnowledge.getPoint(session.pointId);
    if (!p) throw new Error('知识点不存在');
    opts = opts || {};
    const idx = Math.max(0, Math.min(index, STAGES.length - 1));
    session.stageIndex = idx;
    session.stage = STAGES[idx];
    session.round = null;
    session.homework = null;
    session.awaiting = false;
    session.focus = !!opts.weak;

    if (idx <= 2) {
      if (opts.analysisNote) push(session, 'assistant', opts.analysisNote, 'analysis');
      const aiLesson = session.aiLessons && session.aiLessons[session.stage];
      push(session, 'assistant', aiLesson || root.MathKnowledge.buildLesson(session.pointId, session.stage), 'lesson');
      const aiQuestions = session.aiQuizzes && session.aiQuizzes[session.stage];
      const questions = aiQuestions && aiQuestions.length >= 3
        ? aiQuestions.slice(0, 3).map(function (q, i) {
          return Object.assign({}, q, { id: session.pointId + '-' + session.stage + '-ai-' + i, type: 'choice', focus: !!session.focus });
        })
        : root.MathKnowledge.buildQuiz(
          session.pointId,
          session.stage,
          3,
          session.used,
          (Math.floor(session.startedAt / 97) + idx * 31) % 100000,
          { focus: session.focus, stages: STAGES.slice(0, idx + 1) }
        );
      questions.forEach(function (q) { session.used.push(q.stem); });
      if (root.QuestionHistory) root.QuestionHistory.record(session.pointId, session.stage, questions);
      session.round = {
        id: 'r' + (session.stats.rounds + 1),
        stage: session.stage,
        extra: false,
        questions: questions,
        answers: {},
        results: null,
        hints: {},
        submitted: false,
        openedAt: now()
      };
      session.stats.rounds += 1;
      push(session, 'assistant', stageNote(session), 'note');
    } else {
      const aiSummary = session.aiLessons && session.aiLessons.summary;
      push(session, 'assistant', aiSummary || root.MathKnowledge.buildSummary(session.pointId), 'summary');
      session.homework = root.MathKnowledge.buildHomework(session.pointId).map(function (q) {
        return Object.assign({}, q, { hintShown: false, solutionShown: false });
      });
      push(session, 'assistant', [
        '## 课后思考题',
        '下面 2 道题不计入随堂统计。每道题都可以单独请求**提示**或**解析**；完成后本知识点的学习记录会写入学情日历。'
      ].join('\n\n'), 'homework');
      session.completed = true;
      session.completedAt = now();
    }
    session.updatedAt = now();
    return session;
  }

  function create(pointId) {
    const p = root.MathKnowledge.getPoint(pointId);
    if (!p) throw new Error('未知知识点');
    return {
      v: 2,
      id: makeId(),
      pointId: pointId,
      title: p.title,
      chapter: p.chapter,
      section: p.section,
      family: p.family,
      stage: 'concept',
      stageIndex: 0,
      messages: [],
      round: null,
      homework: null,
      stats: { asked: 0, right: 0, wrong: 0, hints: 0, rounds: 0 },
      used: [],
      completed: false,
      recorded: false,
      awaiting: false,
      startedAt: now(),
      updatedAt: now()
    };
  }

  function start(pointId, opts, aiLessons, aiQuizzes) {
    const session = create(pointId);
    session.aiLessons = aiLessons || null;
    session.aiQuizzes = aiQuizzes || null;
    push(session, 'assistant', intro(session), 'intro');
    enterStage(session, 0, opts);
    return session;
  }

  function normalize(session) {
    if (!session || !session.pointId) return null;
    const p = root.MathKnowledge.getPoint(session.pointId);
    if (!p) return null;
    const s = Object.assign({}, session);
    s.v = 2;
    s.title = s.title || p.title;
    s.chapter = s.chapter || p.chapter;
    s.section = s.section || p.section;
    s.family = p.family;
    s.messages = Array.isArray(s.messages) ? s.messages : [];
    s.stats = Object.assign({ asked: 0, right: 0, wrong: 0, hints: 0, rounds: 0 }, s.stats || {});
    s.used = Array.isArray(s.used) ? s.used : [];
    s.aiLessons = s.aiLessons && typeof s.aiLessons === 'object' ? s.aiLessons : null;
    s.aiQuizzes = s.aiQuizzes && typeof s.aiQuizzes === 'object' ? s.aiQuizzes : null;
    s.stageIndex = Math.max(0, Math.min(Number(s.stageIndex) || 0, STAGES.length - 1));
    s.stage = STAGES[s.stageIndex];
    if (s.round) {
      s.round.answers = s.round.answers || {};
      s.round.hints = s.round.hints || {};
    }
    if (s.homework && Array.isArray(s.homework)) {
      s.homework = s.homework.map(function (q) {
        return Object.assign({ hintShown: false, solutionShown: false }, q);
      });
    }
    return s;
  }

  function stageMeta(session) {
    return {
      stage: session.stage,
      label: STAGE_LABEL[session.stage],
      index: session.stageIndex,
      total: STAGES.length,
      progress: STAGE_PROGRESS[session.stage],
      hint: STAGE_HINT[session.stage],
      completed: !!session.completed
    };
  }

  function answerLetter(index) {
    return index == null ? '未作答' : (LETTER[index] || String(index + 1));
  }

  function formulaLine(session) {
    const list = root.MathKnowledge.keyFormulas ? root.MathKnowledge.keyFormulas(session.pointId) : [];
    return list.slice(0, 2).join('；');
  }

  function formatResult(session, question, result, index, weak) {
    const lines = [];
    lines.push('**第 ' + (index + 1) + ' 题 · ' + (result.correct ? '正确' : '错误') + '**');
    lines.push('');
    lines.push('- 涉及知识点：' + session.title);
    if (weak) lines.push('- 学情反馈：该知识点近期错误或提示较多，本轮已提高权重。');
    const formulas = formulaLine(session);
    if (formulas) lines.push('- 关键公式：' + formulas);
    lines.push('- 你的选择：' + answerLetter(result.chosen) + (result.chosen != null && question.options[result.chosen] ? '（' + root.MathFmt.plain(question.options[result.chosen]) + '）' : ''));
    lines.push('- 正确答案：' + answerLetter(question.answer) + (question.options[question.answer] ? '（' + root.MathFmt.plain(question.options[question.answer]) + '）' : ''));
    lines.push('');
    lines.push('**解题步骤**');
    lines.push('');
    lines.push(question.solution || '请对照定义与公式逐步检查。');
    if (!result.correct) {
      lines.push('');
      lines.push('**可能错因**');
      lines.push('');
      lines.push(question.error || '检查定义域、公式适用条件与计算符号。');
    }
    return lines.join('\n');
  }

  function extraNotice(hasMissed) {
    return [
      '### 追加练习',
      hasMissed
        ? '本轮出现错题，系统安排 2 道错题重做，先看解析再独立完成一遍。'
        : '本轮请求提示达到 3 次，系统安排 2 道题重做巩固。',
      '完成这一轮后，无论正确率如何都会进入下一阶段。'
    ].join('\n\n');
  }

  function submit(session, answers, options) {
    const round = session.round;
    options = options || {};
    if (!round) return { ok: false, message: '当前没有待提交的题目。' };
    if (round.submitted) return { ok: false, message: '本轮已经提交过，请继续下一阶段。' };
    round.answers = Object.assign({}, answers || {});
    const results = round.questions.map(function (q) {
      const chosen = round.answers[q.id];
      const answered = chosen !== undefined && chosen !== null;
      return { qid: q.id, chosen: answered ? Number(chosen) : null, correct: answered && Number(chosen) === q.answer };
    });
    round.results = results;
    round.submitted = true;
    round.submittedAt = now();

    const right = results.filter(function (r) { return r.correct; }).length;
    const wrong = results.length - right;
    session.stats.asked += results.length;
    session.stats.right += right;
    session.stats.wrong += wrong;

    results.forEach(function (result, i) {
      push(session, 'assistant', formatResult(session, round.questions[i], result, i, options.isWeak), 'result');
    });
    if (typeof options.analyst === 'function') {
      const note = options.analyst(session, results, round);
      if (note) push(session, 'assistant', note, 'analysis');
    }

    const rate = results.length ? wrong / results.length : 0;
    const hintCount = Object.keys(round.hints || {}).length;

    if (!round.extra && (rate > 0.5 || hintCount >= 3)) {
      const missed = round.questions.filter(function (q, i) {
        return results[i] && !results[i].correct;
      });
      const picks = (missed.length ? missed : round.questions).slice(0, 2);
      const extra = picks.map(function (q, i) {
        return Object.assign({}, q, { id: q.id + '-retry' + i, retry: true, focus: !!session.focus });
      });
      session.stats.rounds += 1;
      session.round = {
        id: 'r' + (session.stats.rounds + 1),
        stage: round.stage,
        extra: true,
        questions: extra,
        answers: {},
        results: null,
        hints: {},
        submitted: false,
        openedAt: now()
      };
      push(session, 'assistant', extraNotice(missed.length > 0), 'note');
      session.awaiting = false;
      session.updatedAt = now();
      return { ok: true, extra: true, advanced: false, results: results };
    }

    if (round.extra) {
      session.awaiting = false;
      push(session, 'assistant', '### 追加练习完成\n\n本轮结束，进入下一阶段。', 'note');
      enterStage(session, session.stageIndex + 1, { weak: session.focus });
      return { ok: true, extra: false, advanced: true, results: results };
    }

    session.awaiting = true;
    session.updatedAt = now();
    return { ok: true, extra: false, advanced: false, results: results };
  }

  function advance(session, opts) {
    if (!session || session.stage === 'summary') return { ok: false, message: '课程已进入总结与作业阶段。' };
    if (session.round && !session.round.submitted) return { ok: false, message: '请先提交本轮答案。' };
    if (session.round && session.round.extra && !session.round.submitted) return { ok: false, message: '请先完成追加练习。' };
    enterStage(session, session.stageIndex + 1, opts);
    return { ok: true, session: session };
  }

  function hint(session, qid) {
    const round = session.round;
    if (!round || round.submitted) return null;
    const q = round.questions.filter(function (x) { return x.id === qid; })[0];
    if (!q) return null;
    const first = !round.hints[qid];
    if (first) {
      round.hints[qid] = true;
      session.stats.hints += 1;
      session.updatedAt = now();
    }
    return { qid: qid, hint: q.hint, first: first };
  }

  function hintNext(session) {
    const round = session.round;
    if (!round || round.submitted) return null;
    const target = round.questions.filter(function (q) { return !round.hints[q.id]; })[0] || round.questions[0];
    return hint(session, target.id);
  }

  function homeworkHint(session, id) {
    const q = (session.homework || []).filter(function (x) { return x.id === id; })[0];
    if (!q) return null;
    q.hintShown = true;
    session.updatedAt = now();
    return { id: id, hint: q.hint };
  }

  function homeworkSolution(session, id) {
    const q = (session.homework || []).filter(function (x) { return x.id === id; })[0];
    if (!q) return null;
    q.solutionShown = true;
    session.updatedAt = now();
    return { id: id, solution: q.solution };
  }

  function stats(session) {
    const asked = Number(session.stats.asked) || 0;
    const wrong = Number(session.stats.wrong) || 0;
    return {
      rounds: Number(session.stats.rounds) || 0,
      asked: asked,
      right: Number(session.stats.right) || 0,
      wrong: wrong,
      hints: Number(session.stats.hints) || 0,
      wrongRate: asked ? Math.round((wrong / asked) * 100) : 0
    };
  }

  function record(session) {
    const p = root.MathKnowledge.getPoint(session.pointId);
    const st = stats(session);
    const overview = root.MathKnowledge.overview ? root.MathKnowledge.overview(session.pointId) : { pitfalls: [] };
    return {
      date: localDate(session.completedAt || now()),
      pointId: session.pointId,
      title: session.title,
      chapter: session.chapter,
      section: session.section,
      digest: '完成「' + session.title + '」的概念、性质、进阶定理与作业，共作答 ' + st.asked + ' 题，正确率 ' + (st.asked ? Math.round((st.right / st.asked) * 100) : 0) + '%。',
      pitfalls: (overview.pitfalls || []).slice(0, 3),
      stats: st,
      startedAt: session.startedAt,
      finishedAt: session.completedAt || now()
    };
  }

  root.Tutor = {
    STAGES: STAGES,
    STAGE_LABEL: STAGE_LABEL,
    STAGE_HINT: STAGE_HINT,
    STAGE_PROGRESS: STAGE_PROGRESS,
    create: create,
    start: start,
    normalize: normalize,
    enterStage: enterStage,
    submit: submit,
    advance: advance,
    hint: hint,
    hintNext: hintNext,
    homeworkHint: homeworkHint,
    homeworkSolution: homeworkSolution,
    stageMeta: stageMeta,
    stats: stats,
    record: record,
    push: push,
    localDate: localDate
  };
})(typeof window !== 'undefined' ? window : globalThis);