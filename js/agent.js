/* MathPro 多智能体协同：教学内容 / 出题 / 评审与讲解 / 学情分析。
   四个角色各自独立调用，不共享对话历史；任一角色失败都回退到本地引擎。 */
(function (root) {
  'use strict';

  const FAMILY_LABEL = {
    foundation: '集合、映射与函数',
    seqlimit: '数列极限',
    funclimit: '函数极限',
    infinitesimal: '无穷小与无穷大',
    continuity: '连续函数',
    derivative: '导数与求导法则',
    differential: '微分',
    mvt: '中值定理与 L\'Hospital 法则',
    taylor: 'Taylor 定理与函数性态',
    integral: '定积分与积分法',
    integralApp: '定积分应用与反常积分',
    ode: '常微分方程'
  };

  const TEACHER = [
    '你是 MathPro 的「教学内容智能体」，面向大学数学分析初学者。',
    '你的任务是在给定本地讲解的基础上，补充一段更直观的解释，帮助学生建立直觉。',
    '要求：只输出讲解正文；使用 Markdown；公式用 $...$ 或 $$...$$；不要出题、不要评价学生、不要重复原文。',
    '不要改变定义、条件与公式的正确性；不确定的内容不要编造。长度 180-320 字。'
  ].join('\n');

  const REVIEWER = [
    '你是 MathPro 的「评审与讲解智能体」，负责分析学生错因。',
    '根据题目、学生选择、正确答案与标准解析，用 60-140 字指出最可能的错误原因与纠正建议。',
    '只输出分析文本；不要重复完整解题过程；公式用 $...$。'
  ].join('\n');

  const TUTOR = [
    '你是 MathPro 的「答疑智能体」，回答学生在数学分析课程中的疑问。',
    '只回答数学、物理、英语相关问题；使用简洁的 Markdown；公式用 $...$ 或 $$...$$；',
    '先指出问题涉及的知识点，再给出思路；不要直接替学生完成整份作业。'
  ].join('\n');

  const ANALYST = [
    '你是 MathPro 的「学情分析智能体」。只根据给定的答题事件与提问事件分析学生的知识与思维薄弱点，',
    '不要臆造未出现的知识点，也不要输出与 JSON 无关的文字。',
    '严格输出如下 JSON：{"summary":"一句话学情总结","weakPoints":[{"pointId":"p1","reason":"不超过 50 字的薄弱原因"}]}。',
    'pointId 必须来自输入中出现的知识点 id；最多给出 5 个薄弱点。'
  ].join('\n');

  function weakContext(profile) {
    if (!profile || !Array.isArray(profile.weakPoints) || !profile.weakPoints.length) return '暂无';
    return profile.weakPoints.slice(0, 5).map(function (w) {
      return w.title + '（薄弱分 ' + w.score + (w.reasons && w.reasons[0] ? '；' + w.reasons[0] : '') + '）';
    }).join('；');
  }

  function parseJson(text) {
    let source = String(text || '').trim();
    const fenced = source.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) source = fenced[1];
    const start = source.indexOf('{');
    const end = source.lastIndexOf('}');
    if (start >= 0 && end > start) source = source.slice(start, end + 1);
    try { return JSON.parse(source); } catch (err) { return null; }
  }

  const KEYWORDS = [
    { family: 'foundation', keys: ['集合', '映射', '函数', '反函数', '复合', '双曲', '确界', '幂集'] },
    { family: 'seqlimit', keys: ['数列', '收敛', '子列', '单调有界', '夹逼', 'ε-N', 'epsilon'] },
    { family: 'funclimit', keys: ['函数极限', '左右极限', '重要极限', '夹逼', '保号'] },
    { family: 'infinitesimal', keys: ['无穷小', '无穷大', '等价无穷小', '高阶', '同阶', '阶的比较'] },
    { family: 'continuity', keys: ['连续', '间断', '介值', '零点定理', '一致连续', '压缩映射'] },
    { family: 'derivative', keys: ['导数', '求导', '切线', '高阶导数', '隐函数', '参数方程', '变化率'] },
    { family: 'differential', keys: ['微分', '线性主部', '近似计算', '微分形式'] },
    { family: 'mvt', keys: ['中值定理', '罗尔', '拉格朗日', '洛必达', 'L\'Hospital', '极值', '单调'] },
    { family: 'taylor', keys: ['泰勒', 'Taylor', '麦克劳林', 'Maclaurin', '曲率', '凹凸', '拐点', '最值'] },
    { family: 'integral', keys: ['定积分', '不定积分', '原函数', '换元积分', '分部积分', '微积分基本'] },
    { family: 'integralApp', keys: ['面积', '体积', '旋转体', '弧长', '反常积分', '瑕积分', 'Gamma', 'Γ 函数'] },
    { family: 'ode', keys: ['微分方程', '通解', '特解', '特征方程', '方程组', '可分离变量'] }
  ];

  function isReady() {
    return !!(root.MathApi && root.MathApi.isReady());
  }

  function familyLabel(family) {
    return FAMILY_LABEL[family] || '数学分析';
  }

  function classify(question) {
    const text = String(question || '');
    if (!text.trim()) return null;
    if (!root.MathKnowledge) return null;
    let family = '';
    let best = 0;
    KEYWORDS.forEach(function (item) {
      let score = 0;
      item.keys.forEach(function (key) { if (text.indexOf(key) >= 0) score += 1; });
      if (score > best) { best = score; family = item.family; }
    });
    if (!family) return null;
    const pool = root.MathKnowledge.points.filter(function (p) { return p.family === family; });
    let point = pool[0] || null;
    let pointScore = 0;
    pool.forEach(function (p) {
      const parts = p.title.replace(/^[\d.]+/, '').split(/[、，,与和及（）()]/).filter(function (x) { return x.length >= 2; });
      let score = 0;
      parts.forEach(function (part) { if (text.indexOf(part) >= 0) score += part.length; });
      if (score > pointScore) { pointScore = score; point = p; }
    });
    return point ? { point: point, family: family } : null;
  }

  function localGuide(question) {
    const hit = classify(question);
    if (!hit) {
      return [
        '这个问题暂时没有匹配到知识树中的具体知识点。',
        '',
        '- 你可以直接在左侧按「章 → 节 → 知识点」选择相关内容；',
        '- 本应用优先回答数学、物理、英语相关问题；',
        '- 在设置里填写 AI 接口后，答疑智能体会给出更完整的分析。'
      ].join('\n');
    }
    const p = hit.point;
    const bank = root.MathBanks && root.MathBanks[p.family];
    const sample = bank && bank.concept && bank.concept[0];
    return [
      '你问的内容涉及 **' + p.title + '**。',
      '',
      '- 所属位置：' + p.chapter + ' / ' + p.section,
      '- 知识族：' + familyLabel(p.family),
      '- 建议：在左侧选择「' + p.title + '」开始系统学习，课程会自动讲解并出题。',
      sample ? '\n可以先从这里入手：' + sample.hint : ''
    ].filter(Boolean).join('\n');
  }

  function enrichLesson(point, stage, localText, profile) {
    if (!isReady()) return Promise.resolve({ text: localText, source: 'local' });
    const stageLabel = { concept: '概念与基础公式', basics: '性质与常用结论', deepen: '进阶定理与公式结论', summary: '总结' }[stage] || stage;
    return root.MathApi.chat({
      messages: [
        { role: 'system', content: TEACHER },
        {
          role: 'user',
          content: [
            '知识点：' + point.title,
            '位置：' + point.chapter + ' / ' + point.section,
            '阶段：' + stageLabel,
            '学情分析智能体反馈的学生薄弱点：' + weakContext(profile),
            '要求的侧重点：若存在薄弱点，请在补充讲解中针对这些薄弱点增加直观解释；不要暴露画像原文。',
            '本地讲解（供参考，不要重复）：',
            String(localText || '').slice(0, 1600)
          ].join('\n')
        }
      ],
      temperature: 0.35,
      maxTokens: 620
    }).then(function (res) {
      if (!res.ok || !res.text || res.text.length < 30) {
        return { text: localText, source: 'local', error: res.error || '' };
      }
      return { text: localText + '\n\n### 教学内容智能体补充\n\n' + res.text.trim(), source: 'ai' };
    });
  }

  function enrichReview(point, question, chosen, correct, fallback, profile) {
    if (!isReady()) return Promise.resolve({ text: fallback, source: 'local' });
    return root.MathApi.chat({
      messages: [
        { role: 'system', content: REVIEWER },
        {
          role: 'user',
          content: [
            '知识点：' + point.title,
            '题目：' + question.stem,
            '学生选择：' + (chosen == null ? '未作答' : chosen),
            '正确答案：' + correct,
            '标准解析：' + String(question.solution || '').slice(0, 800),
            '学情分析智能体反馈的薄弱点：' + weakContext(profile),
            '本地错因：' + fallback
          ].join('\n')
        }
      ],
      temperature: 0.3,
      maxTokens: 260
    }).then(function (res) {
      if (!res.ok || !res.text) return { text: fallback, source: 'local', error: res.error || '' };
      return { text: res.text.trim(), source: 'ai' };
    });
  }

  function ask(point, question, context) {
    if (!isReady()) return Promise.resolve({ text: localGuide(question), source: 'local' });
    const contextText = context ? ('课程上下文：\n' + String(context).slice(0, 9000) + '\n\n') : '';
    return root.MathApi.chat({
      messages: [
        { role: 'system', content: TUTOR },
        {
          role: 'user',
          content: '当前学习知识点：' + (point ? (point.title + '（' + point.chapter + ' / ' + point.section + '）') : '未选择') + '\n' +
            contextText +
            '学生提问：' + question +
            '\n请结合课程上下文直接回答；如果学生提到例题编号、题号或“刚才/上一条”，直接引用上下文中的对应内容，不要要求学生重复发送。'
        }
      ],
      temperature: 0.4,
      maxTokens: 900
    }).then(function (res) {
      if (!res.ok || !res.text) return { text: localGuide(question), source: 'local', error: res.error || '' };
      return { text: res.text.trim(), source: 'ai' };
    });
  }

  function analyzeLearning(profile) {
    const localSummary = root.LearnProfile ? root.LearnProfile.summaryText() : '暂无足够数据。';
    if (!isReady()) return Promise.resolve({ source: 'local', summary: localSummary, weakPoints: [] });
    const payload = {
      weakPoints: (profile && profile.weakPoints ? profile.weakPoints.slice(0, 8) : []).map(function (w) {
        return { pointId: w.id, title: w.title, score: w.score, wrong: w.wrong, hints: w.hints, asks: w.asks, reasons: w.reasons };
      }),
      events: profile && profile.events ? profile.events.slice(-20) : []
    };
    return root.MathApi.chat({
      messages: [
        { role: 'system', content: ANALYST },
        { role: 'user', content: '请分析以下学习事件并输出 JSON：\n' + JSON.stringify(payload) }
      ],
      temperature: 0.2,
      maxTokens: 420
    }).then(function (res) {
      if (!res.ok || !res.text) return { source: 'local', summary: localSummary, weakPoints: [], error: res.error || '' };
      const parsed = parseJson(res.text);
      if (!parsed || !parsed.summary) return { source: 'local', summary: localSummary, weakPoints: [], error: '学情分析返回格式不可用' };
      return {
        source: 'ai',
        summary: String(parsed.summary).slice(0, 600),
        weakPoints: Array.isArray(parsed.weakPoints) ? parsed.weakPoints : []
      };
    });
  }

  const COURSE_TEACHER = [
    '你是 MathPro 的「课程生成智能体」。',
    '你只能依据提供的本地模板生成最终讲解正文，不得自行扩展模板之外的知识点、例题或背景。',
    '不要输出思考过程、推理过程、计划、分析、开场白、结束语、元说明或任何无关内容。',
    '只输出当前阶段的 Markdown 正文。'
  ].join('\n');

  const COURSE_STAGES = [
    { key: 'concept', label: '概念', focus: '定义、几何或直观解释、基础公式、2 个典型例题与解答、易错提醒' },
    { key: 'basics', label: '性质', focus: '运算性质、常用结论、2 个深化例题与解答、易错提醒' },
    { key: 'deepen', label: '进阶定理', focus: '核心定理或公式结论、证明思路、2 个进阶例题与解答、适用条件' },
    { key: 'summary', label: '总结', focus: '知识脉络、与相邻知识点的联系、易错回顾、一句话记忆法' }
  ];

  async function generateCourse(point, profile) {
    if (!isReady()) return { source: 'local' };
    const lessons = {};
    for (const stage of COURSE_STAGES) {
      const template = stage.key === 'summary'
        ? root.MathKnowledge.buildSummary(point.id)
        : root.MathKnowledge.buildLesson(point.id, stage.key);
      const res = await root.MathApi.chat({
        messages: [
          { role: 'system', content: COURSE_TEACHER },
          {
            role: 'user',
            content: [
              '请只生成数学分析课程中「' + stage.label + '」阶段的讲解。',
              '知识点：' + point.title,
              '位置：' + point.chapter + ' / ' + point.section,
              '学生薄弱点：' + weakContext(profile),
              '内容侧重：' + stage.focus + '。',
              '下面本地讲解是唯一模板和唯一结构依据：',
              String(template || '').slice(0, 2400),
              '严格规则：',
              '1. 只输出最终讲解正文，不要输出思考过程、推理过程、计划、分析、开场白、结束语或任何解释性套话；',
              '2. 保留模板的知识点顺序、公式、例题、易错提醒与教学节奏，不得新增模板之外的例题、知识点或背景；',
              '3. 只在模板范围内改写和润色，进行必要的推导与解释，不得改变数学事实、不得原样照抄、不得省略核心公式与例题；',
              '4. 不要输出选择题、选项、答案或题目；',
              '5. 使用中文 Markdown，公式用 $...$ 或 $$...$$，篇幅 400–700 字。'
            ].join('\n')
          }
        ],
        temperature: 0.35,
        maxTokens: 900,
        timeout: 90000
      });
      if (!res.ok || !res.text) {
        return { source: 'local', error: '「' + stage.label + '」生成失败：' + (res.error || '模型没有返回内容') };
      }
      const text = res.text.trim()
        .replace(/^```(?:markdown|md)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .replace(/^(好的|当然|以下是|下面是)[，,。:\s]*/i, '')
        .trim();
      if (text.length < 80) {
        return { source: 'local', error: '「' + stage.label + '」返回内容过短' };
      }
      lessons[stage.key] = text;
    }
    return { source: 'ai', lessons: lessons };
  }

  const QUIZ_AGENT = [
    '你是 MathPro 的「出题智能体」，与教学内容、评审、答疑、学情分析角色相互独立。',
    '你只负责出题，不参与讲解，也不继承其他角色的对话记忆。',
    '不要输出思考过程、计划、开场白或无关内容；只输出严格 JSON。'
  ].join('\n');

  const QUIZ_STAGES = [
    { key: 'concept', label: '概念' },
    { key: 'basics', label: '性质' },
    { key: 'deepen', label: '进阶定理' }
  ];

  function parseQuizList(text) {
    const source = String(text || '').trim();
    const fenced = source.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const body = fenced ? fenced[1] : source;
    const candidates = [];
    const whole = parseJson(body);
    if (whole) candidates.push(whole);
    const objStart = body.indexOf('{');
    const objEnd = body.lastIndexOf('}');
    if (objStart >= 0 && objEnd > objStart) candidates.push(parseJson(body.slice(objStart, objEnd + 1)));
    const arrStart = body.indexOf('[');
    const arrEnd = body.lastIndexOf(']');
    if (arrStart >= 0 && arrEnd > arrStart) candidates.push(parseJson(body.slice(arrStart, arrEnd + 1)));
    for (const item of candidates) {
      if (Array.isArray(item)) return item;
      if (item && Array.isArray(item.questions)) return item.questions;
      if (item && Array.isArray(item.items)) return item.items;
    }
    return null;
  }

  function normalizeQuizQuestion(q) {
    if (!q || typeof q.stem !== 'string' || !Array.isArray(q.options)) return null;
    const options = q.options.map(function (x) { return String(x == null ? '' : x).trim(); });
    if (options.length !== 4 || options.some(function (x) { return !x; })) return null;
    const answer = Number(q.answer);
    if (!Number.isInteger(answer) || answer < 0 || answer > 3) return null;
    if (!q.hint || !q.solution) return null;
    return {
      stem: q.stem.trim(),
      options: options,
      answer: answer,
      hint: String(q.hint),
      solution: String(q.solution),
      error: String(q.error || '检查公式适用条件与计算步骤。')
    };
  }

  async function generateQuiz(point, profile) {
    if (!isReady()) return { source: 'local' };
    const history = root.QuestionHistory
      ? root.QuestionHistory.load().slice(-40).map(function (x) { return x.stem; })
      : [];
    const quizzes = {};
    const errors = [];
    for (const stage of QUIZ_STAGES) {
      const template = root.MathKnowledge.buildLesson(point.id, stage.key).slice(0, 1600);
      const res = await root.MathApi.chat({
        messages: [
          { role: 'system', content: QUIZ_AGENT },
          {
            role: 'user',
            content: [
              '为知识点「' + point.title + '」生成「' + stage.label + '」阶段的 3 道随堂选择题。',
              '位置：' + point.chapter + ' / ' + point.section,
              '学生薄弱点：' + weakContext(profile),
              '只输出一个 JSON 对象，不要输出其他文字：',
              '{"questions":[{"stem":"题干","options":["A","B","C","D"],"answer":0,"hint":"提示","solution":"解析","error":"可能错因"}]}',
              '要求：',
              '1. questions 恰好 3 题，每题 4 个选项，answer 为 0–3 的整数；',
              '2. 不得与历史题目相似度超过 30%，不得与本地例题相似度超过 20%；',
              '3. 不得重复或只改数字；题目必须可唯一判分，解析给出公式与步骤；',
              '4. 只出选择题，不要解答题或证明题。',
              '历史题目（禁止相似超过 30%）：',
              JSON.stringify(history),
              '本阶段本地模板（例题禁止出题，相似超过 20% 也禁止）：',
              template
            ].join('\n')
          }
        ],
        temperature: 0.25,
        maxTokens: 1200,
        timeout: 90000
      });
      if (!res.ok || !res.text) {
        errors.push(stage.label + '：' + (res.error || '模型没有返回内容'));
        continue;
      }
      const list = parseQuizList(res.text);
      if (!list) {
        errors.push(stage.label + '：返回格式不可用');
        continue;
      }
      const checked = [];
      for (const q of list) {
        const normalized = normalizeQuizQuestion(q);
        if (normalized) checked.push(normalized);
      }
      if (checked.length < 3) {
        errors.push(stage.label + '：有效题目不足 3 道');
        continue;
      }
      quizzes[stage.key] = checked.slice(0, 3);
    }
    const keys = Object.keys(quizzes);
    if (!keys.length) return { source: 'local', error: '出题失败：' + errors.join('；') };
    return { source: 'ai', quizzes: quizzes, partial: keys.length < QUIZ_STAGES.length, error: errors.join('；') };
  }

  root.MathAgents = {
    classify: classify,
    familyLabel: familyLabel,
    localGuide: localGuide,
    enrichLesson: enrichLesson,
    enrichReview: enrichReview,
    ask: ask,
    analyzeLearning: analyzeLearning,
    generateCourse: generateCourse,
    generateQuiz: generateQuiz,
    isReady: isReady
  };
})(typeof window !== 'undefined' ? window : globalThis);