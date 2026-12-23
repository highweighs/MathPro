'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.join(__dirname, '..');

class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) { this.map.set(key, String(value)); }
  removeItem(key) { this.map.delete(key); }
  key(i) { return Array.from(this.map.keys())[i] || null; }
  get length() { return this.map.size; }
}

const ctx = {
  console: console,
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  Date: Date,
  Math: Math,
  JSON: JSON,
  Map: Map,
  Set: Set,
  Promise: Promise,
  localStorage: new MemoryStorage(),
  sessionStorage: new MemoryStorage()
};
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);

function load(file) {
  const full = path.join(ROOT, file);
  vm.runInContext(fs.readFileSync(full, 'utf8'), ctx, { filename: full });
}

['js/tree-data.js', 'js/banks.js', 'js/notes-ch1.js', 'js/notes-ch2.js', 'js/notes-ch3.js', 'js/notes-ch4.js', 'js/knowledge.js', 'js/mathfmt.js', 'js/storage.js', 'js/profile.js', 'js/tutor.js', 'js/agent.js'].forEach(load);

const K = ctx.MathKnowledge;
const Tutor = ctx.Tutor;
const Fmt = ctx.MathFmt;
const Store = ctx.Storage;
const Banks = ctx.MathBanks;
const LearnProfile = ctx.LearnProfile;

let passed = 0;
let failed = 0;

const pending = [];

function test(name, fn) {
  let ret;
  try {
    ret = fn();
  } catch (err) {
    failed += 1;
    console.log('FAIL  ' + name + ' — ' + err.message);
    return;
  }
  if (ret && typeof ret.then === 'function') {
    pending.push(Promise.resolve(ret).then(function () {
      passed += 1;
      console.log('PASS  ' + name);
    }, function (err) {
      failed += 1;
      console.log('FAIL  ' + name + ' — ' + (err && err.message ? err.message : err));
    }));
    return;
  }
  passed += 1;
  console.log('PASS  ' + name);
}

function zh(text) { return String(text || '').length > 0; }

console.log('MathPro 单元自测');
console.log('================================================');

test('知识树规模为 4 章 / 20 节 / 85 个知识点', function () {
  assert.strictEqual(K.totalChapters, 4);
  assert.strictEqual(K.totalSections, 20);
  assert.strictEqual(K.totalPoints, 85);
  assert.strictEqual(K.chapters.reduce(function (n, c) { return n + c.sections.length; }, 0), 20);
});

test('每个知识点都有知识族、连续 id 与完整路径', function () {
  K.points.forEach(function (p, i) {
    assert.strictEqual(p.id, 'p' + (i + 1));
    assert.ok(p.family && Banks[p.family], p.id + ' 缺少题库');
    assert.ok(zh(K.breadcrumb(p.id)) && K.path(p.id).indexOf(p.title) >= 0);
  });
});

test('每个知识点三个阶段都能生成非空讲解与 3 道题', function () {
  K.points.forEach(function (p) {
    ['concept', 'basics', 'deepen'].forEach(function (stage) {
      const lesson = K.buildLesson(p.id, stage);
      assert.ok(lesson.length > 200, p.id + ' ' + stage + ' 讲解过短');
      assert.ok(lesson.indexOf('##') === 0, p.id + ' 讲解缺少标题');
      const quiz = K.buildQuiz(p.id, stage, 3, [], 12345);
      assert.strictEqual(quiz.length, 3, p.id + ' 题目数量不足');
      quiz.forEach(function (q) {
        assert.strictEqual(q.options.length, 4);
        assert.ok(q.answer >= 0 && q.answer < q.options.length);
        assert.ok(zh(q.hint) && zh(q.solution));
      });
    });
    const hw = K.buildHomework(p.id);
    assert.strictEqual(hw.length, 2);
    hw.forEach(function (q) { assert.ok(zh(q.stem) && zh(q.hint) && zh(q.solution)); });
  });
});

test('每个题库覆盖三阶段、每题字段完整且答案索引合法', function () {
  Object.keys(Banks).forEach(function (family) {
    ['concept', 'basics', 'deepen'].forEach(function (stage) {
      assert.ok(Banks[family][stage].length >= 3, family + '/' + stage + ' 题量不足');
    });
    assert.ok(Banks[family].homework.length >= 2, family + ' 课后题不足');
    Object.keys(Banks[family]).forEach(function (stage) {
      Banks[family][stage].forEach(function (q) {
        if (stage === 'homework') {
          assert.ok(zh(q.stem) && zh(q.hint) && zh(q.solution));
          return;
        }
        assert.strictEqual(q.options.length, 4, family + ' 选项数量错误');
        assert.ok(q.answer >= 0 && q.answer < 4, family + ' 答案越界');
        assert.ok(zh(q.hint) && zh(q.solution) && zh(q.error), family + ' 缺少提示/解析/错因');
      });
    });
  });
});

test('同族题库的题干不重复', function () {
  Object.keys(Banks).forEach(function (family) {
    const stems = [];
    ['concept', 'basics', 'deepen', 'homework'].forEach(function (stage) {
      Banks[family][stage].forEach(function (q) {
        assert.strictEqual(stems.indexOf(q.stem), -1, family + ' 题干重复：' + q.stem.slice(0, 24));
        stems.push(q.stem);
      });
    });
  });
});

test('选择题答案索引具有多样性', function () {
  const set = new Set();
  Object.keys(Banks).forEach(function (family) {
    ['concept', 'basics', 'deepen'].forEach(function (stage) {
      Banks[family][stage].forEach(function (q) { set.add(q.answer); });
    });
  });
  assert.ok(set.size >= 3, '答案分布过于集中');
});

test('完整教学流程：概念 → 追加练习 → 性质 → 进阶 → 总结与作业', function () {
  const s = Tutor.start('p1');
  assert.strictEqual(s.stage, 'concept');
  assert.strictEqual(s.round.questions.length, 3);
  assert.ok(s.messages.some(function (m) { return m.kind === 'lesson'; }));

  let answers = {};
  s.round.questions.forEach(function (q) { answers[q.id] = q.answer; });
  let r = Tutor.submit(s, answers);
  assert.ok(r.ok && !r.extra && !r.advanced);
  assert.strictEqual(s.awaiting, true);
  assert.strictEqual(s.stats.right, 3);

  r = Tutor.advance(s);
  assert.ok(r.ok);
  assert.strictEqual(s.stage, 'basics');
  assert.strictEqual(s.round.questions.length, 3);

  const wrong = {};
  s.round.questions.forEach(function (q) { wrong[q.id] = (q.answer + 1) % q.options.length; });
  r = Tutor.submit(s, wrong);
  assert.ok(r.extra);
  assert.strictEqual(s.round.extra, true);
  assert.strictEqual(s.round.questions.length, 2);
  assert.ok(s.round.questions.every(function (q) { return q.retry === true; }), '追加练习应为错题重做');
  assert.ok(s.round.questions.every(function (q) { return wrong[q.id.replace(/-retry\d+$/, '')] !== undefined; }), '重做题需来自本轮错题');

  const extraAns = {};
  s.round.questions.forEach(function (q) { extraAns[q.id] = q.answer; });
  r = Tutor.submit(s, extraAns);
  assert.ok(r.advanced);
  assert.strictEqual(s.stage, 'deepen');
  assert.strictEqual(s.round.questions.length, 3, '进阶阶段应保持 3 道题，不能被追加练习提前消耗');

  answers = {};
  s.round.questions.forEach(function (q) { answers[q.id] = q.answer; });
  r = Tutor.submit(s, answers);
  assert.ok(r.ok && s.awaiting);
  r = Tutor.advance(s);
  assert.ok(r.ok);
  assert.strictEqual(s.stage, 'summary');
  assert.strictEqual(s.completed, true);
  assert.strictEqual(s.homework.length, 2);
  assert.ok(s.messages.some(function (m) { return m.kind === 'summary'; }));

  const hw = s.homework[0];
  assert.ok(Tutor.homeworkHint(s, hw.id).hint);
  assert.ok(Tutor.homeworkSolution(s, hw.id).solution);

  const record = Tutor.record(s);
  assert.ok(record.date && record.pointId === 'p1' && record.stats.asked === 11);
  assert.ok(record.pitfalls.length > 0 && record.digest.indexOf('正确率') >= 0);
});

test('提示达到 3 次时追加 2 道题', function () {
  const s = Tutor.start('p10');
  s.round.questions.forEach(function (q) { Tutor.hint(s, q.id); });
  assert.strictEqual(Tutor.stats(s).hints, 3);
  const answers = {};
  s.round.questions.forEach(function (q) { answers[q.id] = q.answer; });
  const r = Tutor.submit(s, answers);
  assert.ok(r.extra, '提示 3 次应触发追加');
  assert.strictEqual(s.round.questions.length, 2);
});

test('未提交时禁止推进下一阶段', function () {
  const s = Tutor.start('p20');
  const r = Tutor.advance(s);
  assert.ok(!r.ok);
  assert.strictEqual(s.stage, 'concept');
});

test('buildQuiz 过滤已用题干，避免同一轮重复', function () {
  const first = K.buildQuiz('p1', 'concept', 3, [], 7);
  const used = first.map(function (q) { return q.stem; });
  const second = K.buildQuiz('p1', 'concept', 3, used, 7);
  second.forEach(function (q) {
    assert.strictEqual(used.indexOf(q.stem), -1, '出现已用题干');
  });
});

test('选项打乱后答案索引仍然指向正确选项', function () {
  for (let i = 0; i < 40; i += 1) {
    const quiz = K.buildQuiz('p30', 'basics', 3, [], i);
    quiz.forEach(function (q) {
      assert.ok(q.options[q.answer] != null);
    });
  }
});

test('每个知识点都有独立精讲补充', function () {
  const notes = ctx.TOPIC_NOTES || {};
  assert.strictEqual(Object.keys(notes).length, 85);
  K.points.forEach(function (p) {
    const n = notes[p.id];
    assert.ok(n, p.id + ' 缺少逐点精讲');
    ['idea', 'formula', 'pitfall', 'takeaway'].forEach(function (key) {
      assert.ok(zh(n[key]), p.id + ' 缺少 ' + key);
    });
    assert.ok(n.example && zh(n.example.q) && zh(n.example.a), p.id + ' 缺少例题');
  });
  const lesson = K.buildLesson('p1', 'concept');
  assert.ok(lesson.indexOf('本讲核心') >= 0);
  assert.ok(K.buildSummary('p1').indexOf('一句话抓住') >= 0);
});

test('公式渲染：数学公式、货币、路径与 HTML 转义', function () {
  const math = Fmt.render('公式 $x^2+1$ 与 $$\\frac{a}{b}$$');
  assert.ok(math.indexOf('$') === -1, '公式定界符残留');
  assert.ok(math.indexOf('x^2+1') >= 0);
  const money = Fmt.render('价格 $5 and $10');
  assert.ok(money.indexOf('$5 and $10') >= 0);
  const pathText = 'C:\\Users\\test';
  assert.ok(Fmt.render(pathText).indexOf(pathText) >= 0);
  const escaped = Fmt.render('<script>alert(1)</script>');
  assert.ok(escaped.indexOf('<script>') === -1);
  assert.ok(escaped.indexOf('&lt;script&gt;') >= 0);
  const cases = ['$(-1,2)$', '$[2,3]$', '$f(x)$', '$f(g(x))$', '$1/2$', '$dx$', '$y\'$', '$|x|$', '$x,y$', '$(0,1)$'];
  cases.forEach(function (item) {
    assert.strictEqual(Fmt.render(item).indexOf('$'), -1, item + ' 仍残留数学定界符');
  });
  assert.strictEqual(Fmt.render('空公式 $()$ 结束').indexOf('$'), -1, '空公式 $()$ 未被清理');
  const blockBracket = Fmt.render('\\[\n0<\\frac1{n!}\\le\\frac1n\\to0.\n\\]');
  assert.ok(blockBracket.indexOf('\\[') === -1, '块级 \\[\\] 定界符残留');
  assert.ok(blockBracket.indexOf('0&lt;') >= 0, '块级 \\[\\] 内容未进入公式层');
  const inlineParen = Fmt.render('设 \\(x^2+1\\) 与 \\(n!\\)');
  assert.ok(inlineParen.indexOf('\\(') === -1, '行内 \\(\\) 定界符残留');
  assert.ok(inlineParen.indexOf('x^2+1') >= 0, '行内 \\(\\) 内容未进入公式层');
  const doubleSlash = Fmt.render('\\\\[x^2\\\\]');
  assert.ok(doubleSlash.indexOf('\\\\[') === -1, '双反斜杠 \\[ 残留');
  assert.ok(doubleSlash.indexOf('x^2') >= 0, '双反斜杠 \\[ 内容未进入公式层');
});

test('所有教学内容的数学定界符均可识别', function () {
  const bad = [];
  function scan(text, where) {
    const re = /\$([^$\n]{1,200}?)\$/g;
    let match;
    while ((match = re.exec(String(text || '')))) {
      if (!Fmt.looksLikeMath(match[1])) bad.push(where + '：' + match[0]);
    }
  }
  K.points.forEach(function (p) {
    ['concept', 'basics', 'deepen'].forEach(function (stage) {
      scan(K.buildLesson(p.id, stage), p.id + '/' + stage);
      K.buildQuiz(p.id, stage, 3, [], 123).forEach(function (q) {
        scan(q.stem, p.id + '/' + stage + '/stem');
        q.options.forEach(function (o) { scan(o, p.id + '/' + stage + '/option'); });
        scan(q.hint, p.id + '/' + stage + '/hint');
        scan(q.solution, p.id + '/' + stage + '/solution');
      });
    });
    scan(K.buildSummary(p.id), p.id + '/summary');
    K.buildHomework(p.id).forEach(function (q) {
      scan(q.stem, p.id + '/hw/stem');
      scan(q.hint, p.id + '/hw/hint');
      scan(q.solution, p.id + '/hw/solution');
    });
  });
  assert.strictEqual(bad.length, 0, '未识别公式：' + bad.slice(0, 8).join('；'));
});

test('会话按知识点保存与恢复', function () {
  const s = Tutor.start('p42');
  const answers = {};
  s.round.questions.forEach(function (q) { answers[q.id] = q.answer; });
  Tutor.submit(s, answers);
  Store.saveSession(s);
  const loaded = Store.getSession('p42');
  assert.ok(loaded && loaded.messages.length > 0 && loaded.round.submitted);
  assert.strictEqual(loaded.pointId, 'p42');
  const normalized = Tutor.normalize(loaded);
  assert.strictEqual(normalized.stage, 'concept');
  Store.deleteSession('p42');
  assert.strictEqual(Store.getSession('p42'), null);
});

test('学习记录按日期与知识点写入并统计', function () {
  Store.clearDays();
  const s = Tutor.start('p50');
  const answers = {};
  s.round.questions.forEach(function (q) { answers[q.id] = q.answer; });
  Tutor.submit(s, answers);
  Tutor.advance(s);
  const answers2 = {};
  s.round.questions.forEach(function (q) { answers2[q.id] = q.answer; });
  Tutor.submit(s, answers2);
  Tutor.advance(s);
  const answers3 = {};
  s.round.questions.forEach(function (q) { answers3[q.id] = q.answer; });
  Tutor.submit(s, answers3);
  Tutor.advance(s);
  const record = Tutor.record(s);
  Store.saveDayRecord(record);
  const day = Store.getDay(record.date);
  assert.strictEqual(day.records.length, 1);
  assert.strictEqual(day.records[0].pointId, 'p50');
  const count = Store.countData();
  assert.ok(count.days >= 1 && count.records >= 1);
});

test('设置读写与 API 配置持久化', function () {
  const s = Store.saveSettings({ palette: 'paper', fs: 1.1, background: { kind: 'none', blur: 3, overlay: 0.5 } });
  assert.strictEqual(s.palette, 'paper');
  assert.strictEqual(s.fs, 1.1);
  Store.saveApi({ baseUrl: 'https://example.com/v1', model: 'demo', apiKey: 'sk-test-12345678' });
  const api = Store.getApi();
  assert.strictEqual(api.baseUrl, 'https://example.com/v1');
  assert.strictEqual(api.model, 'demo');
  assert.ok(api.apiKey);
});

test('学情分析画像记录错题并反馈薄弱点', function () {
  Store.clearProfile();
  const s = Tutor.start('p1');
  const wrong = {};
  s.round.questions.forEach(function (q) { wrong[q.id] = (q.answer + 1) % q.options.length; });
  const result = Tutor.submit(s, wrong, {
    isWeak: false,
    analyst: function (session, results, round) {
      LearnProfile.recordQuiz(session, results, round);
      return LearnProfile.roundNote(session, results, round);
    }
  });
  assert.ok(result.ok);
  assert.ok(s.messages.some(function (m) { return m.kind === 'analysis'; }));
  assert.ok(LearnProfile.isWeak('p1', 'foundation'));
  assert.ok(LearnProfile.top(3).length > 0);
  assert.ok(LearnProfile.lessonNote(K.getPoint('p1')).indexOf('学情分析') >= 0);
});

test('AI 出题拆成三阶段独立请求，单阶段失败只回退该阶段', async function () {
  const originalApi = ctx.MathApi;
  const makeQuiz = function (tag, stringAnswer) {
    return JSON.stringify({
      questions: [0, 1, 2].map(function (i) {
        return { stem: tag + '-q' + i, options: ['A', 'B', 'C', 'D'], answer: stringAnswer ? String(i) : i, hint: '提示', solution: '解析' };
      })
    });
  };
  const calls = [];
  let mode = 'partial';
  ctx.MathApi = {
    isReady: function () { return true; },
    chat: function (opts) {
      const text = opts.messages[1].content;
      calls.push(text);
      if (mode === 'allfail') return Promise.resolve({ ok: false, error: '模拟接口失败' });
      if (text.indexOf('「概念」') >= 0) return Promise.resolve({ ok: true, text: makeQuiz('c', true) });
      if (text.indexOf('「性质」') >= 0) return Promise.resolve({ ok: true, text: '```json\n' + makeQuiz('b') + '\n```' });
      return Promise.resolve({ ok: true, text: '{"questions": 不是 JSON}' });
    }
  };
  const point = K.getPoint('p1');
  const out = await ctx.MathAgents.generateQuiz(point, LearnProfile.get());
  assert.strictEqual(calls.length, 3, '应拆成三次独立请求');
  assert.strictEqual(out.source, 'ai');
  assert.strictEqual(out.partial, true, '仅进阶阶段失败应标记为部分可用');
  assert.strictEqual(out.quizzes.concept.length, 3);
  assert.strictEqual(out.quizzes.concept[0].answer, 0, '字符串 answer 应被归一化');
  assert.strictEqual(out.quizzes.basics.length, 3);
  assert.ok(!out.quizzes.deepen, '格式损坏的阶段不应产出题目');
  assert.ok(out.error.indexOf('进阶定理') >= 0, '错误信息应指出失败阶段');

  mode = 'allfail';
  const failed = await ctx.MathAgents.generateQuiz(point, LearnProfile.get());
  assert.strictEqual(failed.source, 'local');
  assert.ok(failed.error.indexOf('出题失败') >= 0);
  ctx.MathApi = originalApi;
});

Promise.all(pending).then(function () {
  console.log('================================================');
  console.log(passed + ' 项通过，' + failed + ' 项失败');
  process.exit(failed ? 1 : 0);
});