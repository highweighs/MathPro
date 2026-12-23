'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const PORT = 9222;
const URL = 'http://127.0.0.1:8765/';
const OUT = path.join(__dirname, '..', '.tmp-shots');
const { Cdp, sleep } = require('./cdp');

function errors(cdp) {
  return cdp.events.filter(function (event) {
    return event.method === 'Runtime.exceptionThrown' ||
      (event.method === 'Log.entryAdded' && event.params.entry.level === 'error' && event.params.entry.source !== 'network');
  }).map(function (event) {
    if (event.method === 'Runtime.exceptionThrown') {
      const detail = event.params.exceptionDetails;
      return detail.exception ? detail.exception.description : detail.text;
    }
    return event.params.entry.text;
  });
}

function pass(name) { console.log('PASS  ' + name); }

(async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const targets = await (await fetch('http://127.0.0.1:' + PORT + '/json')).json();
  const target = targets.find(function (t) { return t.type === 'page' && t.url.indexOf('127.0.0.1:8765') !== -1; });
  assert.ok(target, '未找到应用页面，请先启动静态服务与 Edge 调试端口');
  const cdp = new Cdp(target.webSocketDebuggerUrl, { outputDir: OUT });
  await cdp.connect();
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp.eval('try{localStorage.clear();sessionStorage.clear();indexedDB.deleteDatabase("mathpro-db")}catch(e){}');
  await cdp.eval('try{sessionStorage.removeItem("mathpro.splashSeen")}catch(e){}');
  const started = Date.now();
  await cdp.send('Page.reload', { ignoreCache: true });
  await sleep(260);
  await cdp.screenshot('splash.png');
  const splashEarly = await cdp.eval('({hidden:document.querySelector("#splash").hidden, logo:document.querySelector("#splashLogo").currentSrc})');
  assert.strictEqual(splashEarly.hidden, false, '启动页应在前 1 秒可见');
  assert.ok(String(splashEarly.logo).indexOf('logo-full.png') >= 0);
  let splashHiddenAt = null;
  for (let i = 0; i < 60; i += 1) {
    if (await cdp.eval('document.querySelector("#splash").hidden')) { splashHiddenAt = Date.now() - started; break; }
    await sleep(50);
  }
  assert.ok(splashHiddenAt && splashHiddenAt < 2400, '启动页应在约 1 秒后隐藏（实测 ' + splashHiddenAt + 'ms）');
  pass('启动页展示品牌 Logo，并在约 1 秒后隐藏');

  await cdp.waitFor('document.readyState==="complete" && !!window.MathKnowledge', '应用脚本加载');
  const boot = await cdp.eval('({points:MathKnowledge.totalPoints, sections:MathKnowledge.totalSections, chapters:MathKnowledge.totalChapters, katex:typeof katex!=="undefined", cards:document.querySelectorAll("#treeBody .tree-item").length, theme:document.documentElement.dataset.theme, palette:document.documentElement.dataset.palette, empty:!!document.querySelector(".empty-state")})');
  assert.strictEqual(boot.points, 85);
  assert.strictEqual(boot.sections, 20);
  assert.strictEqual(boot.katex, true);
  assert.ok(boot.cards >= 4);
  assert.strictEqual(boot.empty, true);
  assert.strictEqual(boot.palette, 'graphite');
  assert.strictEqual(await cdp.eval('getComputedStyle(document.querySelector(".pane")).borderRadius'), '26px');
  assert.ok(await cdp.eval('!!document.querySelector("#profileWeakList")'));
  pass('知识树、KaTeX 与空白初始界面加载正常');

  assert.strictEqual(await cdp.eval('MathApi.isReady()'), false);
  assert.strictEqual(await cdp.eval('MathApi.getStatus().source'), 'none');
  await cdp.waitFor('document.querySelector("#engineLabel").textContent.indexOf("本地")>=0', '默认本地引擎');
  pass('未配置模型接口时默认使用本地引擎');

  const openP1 = async function () {
    await cdp.eval('document.querySelector(\'[data-nav="learn"]\').click()');
    await cdp.eval('(function(){for(var i=0;i<4;i++){var b=document.querySelector("#treeBack");if(b&&!b.disabled)b.click();}})()');
    await cdp.waitFor('!!document.querySelector(\'[data-type="chapter"][data-ci="0"]\')', '章列表');
    await cdp.eval('document.querySelector(\'[data-type="chapter"][data-ci="0"]\').click()');
    await cdp.waitFor('!!document.querySelector(\'[data-type="section"][data-ci="0"][data-si="0"]\')', '节列表');
    await cdp.eval('document.querySelector(\'[data-type="section"][data-ci="0"][data-si="0"]\').click()');
    await cdp.waitFor('!!document.querySelector(\'[data-type="point"][data-id="p1"]\')', '知识点列表');
    await cdp.eval('document.querySelector(\'[data-type="point"][data-id="p1"]\').click()');
    await cdp.waitFor('!!MathProApp.state.session && MathProApp.state.session.pointId==="p1"', '选择知识点');
  };

  await openP1();
  await cdp.waitFor('document.querySelectorAll("#quizBody .question-card").length===3', '概念阶段 3 道题');
  const course = await cdp.eval('({stage:MathProApp.state.session.stage, stageName:document.querySelector("#stageName").textContent, messages:document.querySelectorAll("#messages .message").length, math:document.querySelectorAll("#messages .katex").length, cards:document.querySelectorAll("#quizBody .question-card").length, title:MathProApp.state.session.title})');
  assert.strictEqual(course.stage, 'concept');
  assert.ok(course.messages >= 3);
  assert.ok(course.math > 0, '讲解中应渲染 KaTeX 公式');
  assert.strictEqual(course.cards, 3);
  const rawDollar = await cdp.eval('Array.from(document.querySelectorAll("#quizBody .question-card, #messages .bubble")).some(function(el){return el.innerText.indexOf("$")>=0;})');
  assert.strictEqual(rawDollar, false, '界面仍残留数学定界符，例如 $()$ 或 $f(x)$');
  await cdp.screenshot('course-concept.png');
  pass('选择最低级知识点后自动生成讲解与 3 道选择题');

  const answerAll = async function (correct) {
    return cdp.eval('(function(ok){var s=MathProApp.state.session;var r=s.round;r.questions.forEach(function(q){var v=ok?q.answer:(q.answer+1)%q.options.length;var el=document.querySelector(\'input[name="q_\'+q.id+\'"][value="\'+v+\'"]\');if(el)el.click();});document.querySelector("#submitBtn").click();return {stage:s.stage,extra:r.extra};})(' + !!correct + ')');
  };

  await answerAll(true);
  await cdp.waitFor('document.querySelectorAll("#quizBody .result-line").length===3', '概念判卷结果');
  const grade1 = await cdp.eval('({right:MathProApp.state.session.stats.right, asked:MathProApp.state.session.stats.asked, awaiting:MathProApp.state.session.awaiting, btn:document.querySelector("#submitBtn").textContent.trim(), solutions:document.querySelectorAll("#quizBody .solution-box").length, wrongRate:document.querySelector("#statWrong").textContent})');
  assert.strictEqual(grade1.right, 3);
  assert.strictEqual(grade1.solutions, 3);
  assert.strictEqual(grade1.awaiting, true);
  assert.ok(grade1.btn.indexOf('继续下一阶段') >= 0);
  pass('提交后逐题展示解析，并可继续下一阶段');

  await cdp.eval('document.querySelector("#submitBtn").click()');
  await cdp.waitFor('MathProApp.state.session.stage==="basics" && document.querySelectorAll("#quizBody .question-card").length===3', '进入性质阶段');
  pass('概念阶段结束后进入性质阶段');

  await answerAll(false);
  await cdp.waitFor('MathProApp.state.session.round.extra===true && document.querySelectorAll("#quizBody .question-card").length===2', '错题追加');
  assert.ok(await cdp.eval('document.querySelector("#quizBody .question-card.is-extra")!==null'));
  await cdp.screenshot('course-extra.png');
  pass('错题率超过 50% 时追加 2 道题');

  await answerAll(true);
  await cdp.waitFor('MathProApp.state.session.stage==="deepen" && document.querySelectorAll("#quizBody .question-card").length===3', '进入进阶阶段');
  pass('追加练习结束后自动进入进阶定理阶段');

  await answerAll(true);
  await cdp.waitFor('MathProApp.state.session.awaiting===true', '进阶判卷');
  await cdp.eval('document.querySelector("#submitBtn").click()');
  await cdp.waitFor('MathProApp.state.session.stage==="summary" && document.querySelectorAll(".homework-card").length===2', '总结与作业');
  const summary = await cdp.eval('({completed:MathProApp.state.session.completed, homework:document.querySelectorAll(".homework-card").length, record:!!Storage.getDay(Tutor.localDate(Date.now())).records.length, digest:document.querySelector("#stageName").textContent})');
  assert.strictEqual(summary.completed, true);
  assert.strictEqual(summary.homework, 2);
  assert.strictEqual(summary.record, true);
  await cdp.eval('document.querySelector("[data-hw-hint]").click()');
  await cdp.waitFor('!!document.querySelector(".homework-card .hint-box")', '作业提示');
  await cdp.eval('document.querySelector("[data-hw-solution]").click()');
  await cdp.waitFor('!!document.querySelector(".homework-card .solution-box")', '作业解析');
  await cdp.screenshot('course-summary.png');
  pass('总结阶段生成 2 道课后题，可请求提示与解析并写入学情');

  await cdp.eval('document.querySelector(\'[data-nav="progress"]\').click()');
  await cdp.waitFor('document.querySelectorAll("#dayRecords .record-card").length>=1', '学情记录');
  const progress = await cdp.eval('({records:document.querySelectorAll("#dayRecords .record-card").length, hasDot:document.querySelectorAll("#calendarGrid .has-record").length, title:document.querySelector("#dayTitle").textContent, weak:LearnProfile.top(5).length, weakItems:document.querySelectorAll("#profileWeakList .profile-weak-item").length, profileMeta:document.querySelector("#profileMeta").textContent})');
  assert.ok(progress.records >= 1);
  assert.ok(progress.hasDot >= 1);
  assert.ok(progress.weak >= 1);
  assert.ok(progress.weakItems >= 1);
  await cdp.screenshot('progress.png');
  pass('学情日历显示当天记录、知识点概况与易错点');

  await cdp.eval('try{sessionStorage.setItem("mathpro.splashSeen","1")}catch(e){}');
  await cdp.send('Page.reload', { ignoreCache: true });
  await sleep(350);
  await openP1();
  await cdp.waitFor('MathProApp.state.session && MathProApp.state.session.stage==="summary"', '刷新后恢复会话');
  const restored = await cdp.eval('({messages:document.querySelectorAll("#messages .message").length, homework:document.querySelectorAll(".homework-card").length, seeking:MathProApp.state.session.completed})');
  assert.ok(restored.messages >= 6);
  assert.strictEqual(restored.homework, 2);
  pass('刷新页面后选择同一知识点可恢复课程与会话内容');

  await cdp.eval('document.querySelector("#backBtn").click()');
  await cdp.waitFor('!!document.querySelector(".empty-state")', '返回空白界面');
  await openP1();
  await cdp.waitFor('MathProApp.state.session && MathProApp.state.session.pointId==="p1"', '再次打开恢复');
  pass('返回空白界面后再次选择可恢复上次会话');

  await cdp.eval('document.querySelector("#clearBtn").click()');
  await cdp.waitFor('document.querySelector("#modal").hidden===false', '删除确认弹窗');
  await cdp.eval('document.querySelector(\'[data-modal="yes"]\').click()');
  await cdp.waitFor('document.querySelector("#modal").hidden===true && !MathProApp.state.session', '删除当前会话');
  assert.strictEqual(await cdp.eval('Storage.getSession("p1")===null'), true);
  pass('清空按钮只删除当前会话并回到空白界面');

  await cdp.eval('document.querySelector(\'[data-nav="settings"]\').click()');
  await cdp.waitFor('!!document.querySelector("#settings") || !!document.querySelector(\'[data-view-panel="settings"].is-active\')', '设置视图');
  await cdp.eval('document.querySelector(\'[data-palette-set="midnight"]\').click()');
  await cdp.waitFor('getComputedStyle(document.body).backgroundColor==="rgb(8, 14, 28)"', '深色主题过渡完成', 4000);
  const darkState = await cdp.eval('({palette:document.documentElement.dataset.palette, theme:document.documentElement.dataset.theme, bg:getComputedStyle(document.body).backgroundColor})');
  assert.strictEqual(darkState.palette, 'midnight');
  assert.strictEqual(darkState.theme, 'dark');
  assert.strictEqual(darkState.bg, 'rgb(8, 14, 28)');
  await cdp.eval('document.querySelector(\'[data-palette-set="paper"]\').click();document.querySelector(\'[data-font-set="1.1"]\').click()');
  const themeAnim = await cdp.eval('({on:document.documentElement.classList.contains("theme-transition"), duration:getComputedStyle(document.body).transitionDuration, cardRadius:getComputedStyle(document.querySelector(".card")).borderRadius})');
  assert.strictEqual(themeAnim.on, true);
  assert.ok(themeAnim.duration.indexOf('0.55s') >= 0);
  assert.strictEqual(themeAnim.cardRadius, '24px');
  await cdp.waitFor('getComputedStyle(document.body).backgroundColor==="rgb(244, 242, 237)"', '浅色主题过渡完成', 4000);
  const themeState = await cdp.eval('({palette:document.documentElement.dataset.palette, theme:document.documentElement.dataset.theme, bg:getComputedStyle(document.body).backgroundColor, fs:getComputedStyle(document.documentElement).getPropertyValue("--fs").trim()})');
  assert.strictEqual(themeState.palette, 'paper');
  assert.strictEqual(themeState.theme, 'light');
  assert.strictEqual(themeState.bg, 'rgb(244, 242, 237)');
  assert.ok(Math.abs(Number(themeState.fs) - 1.1) < 0.01);
  await cdp.screenshot('settings-light.png');

  await cdp.eval('(function(){var svg=\'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#123456"/></svg>\';var file=new File([new Blob([svg],{type:"image/svg+xml"})],"bg-test.svg",{type:"image/svg+xml"});var dt=new DataTransfer();dt.items.add(file);var input=document.querySelector("#bgFile");input.files=dt.files;input.dispatchEvent(new Event("change",{bubbles:true}));})()');
  await cdp.waitFor('document.documentElement.classList.contains("has-bg")', '背景生效', 8000);
  await cdp.eval('document.querySelector("#bgClear").click()');
  await cdp.waitFor('!document.documentElement.classList.contains("has-bg")', '背景清除');
  pass('背景主题、字号与背景图片上传/清除即时生效');

  await cdp.eval('document.querySelector("#apiBase").value="https://api.example.com/v1";document.querySelector("#apiModel").value="demo-model";document.querySelector("#apiKey").value="sk-test-1234567890";document.querySelector("#saveApi").click()');
  assert.strictEqual(await cdp.eval('MathApi.isReady()'), true);
  assert.strictEqual(await cdp.eval('MathApi.getStatus().source'), 'user');
  await cdp.waitFor('document.querySelector("#engineLabel").textContent.indexOf("AI 接口")>=0', '用户接口生效');
  await cdp.eval('document.querySelector("#clearApi").click()');
  assert.strictEqual(await cdp.eval('MathApi.isReady()'), false);
  assert.strictEqual(await cdp.eval('MathApi.getStatus().source'), 'none');
  await cdp.waitFor('document.querySelector("#engineLabel").textContent.indexOf("本地")>=0', '回到本地引擎');
  pass('接口可保存与清除；清除后回到本地引擎');

  await cdp.eval('document.querySelector(\'[data-nav="learn"]\').click()');
  await sleep(220);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await sleep(320);
  const wide = await cdp.eval('({overflow:document.documentElement.scrollWidth>innerWidth+1, cols:getComputedStyle(document.querySelector(".view-learn")).gridTemplateColumns.split(" ").length, drawer:getComputedStyle(document.querySelector(".drawer-open")).display})');
  assert.strictEqual(wide.overflow, false, '1280px 不应出现横向溢出');
  assert.strictEqual(wide.cols, 3, '1280px 应保持三栏');
  assert.strictEqual(wide.drawer, 'none', '1280px 不应显示抽屉按钮');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 760, deviceScaleFactor: 1, mobile: false });
  await sleep(320);
  const compact = await cdp.eval('({overflow:document.documentElement.scrollWidth>innerWidth+1, cols:getComputedStyle(document.querySelector(".view-learn")).gridTemplateColumns.split(" ").length, drawer:getComputedStyle(document.querySelector(".drawer-open")).display, tabbar:getComputedStyle(document.querySelector(".tabbar")).height})');
  assert.strictEqual(compact.overflow, false, '1100px 不应出现横向溢出');
  assert.strictEqual(compact.cols, 1, '1100px 应自动收为单栏');
  assert.notStrictEqual(compact.drawer, 'none', '1100px 应显示抽屉按钮');
  assert.strictEqual(compact.tabbar, '54px', '矮窗口应收紧顶栏');
  await cdp.screenshot('responsive-1100.png');
  pass('1280px 保持三栏，1100px 自动转抽屉且无横向溢出');

  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 430, height: 860, deviceScaleFactor: 1, mobile: true });
  await sleep(400);
  await cdp.eval('document.querySelector(\'[data-nav="learn"]\').click()');
  await sleep(300);
  await cdp.eval('document.querySelector("#openTree").click()');
  await sleep(300);
  const narrow = await cdp.eval('({scroll:document.documentElement.scrollWidth, inner:innerWidth, drawer:document.querySelector("#treePane").classList.contains("is-open"), drawerRect:Math.round(document.querySelector("#treePane").getBoundingClientRect().left), plate:Math.round(document.querySelector(".brand-plate").getBoundingClientRect().width)})');
  assert.ok(narrow.scroll <= narrow.inner + 1);
  assert.strictEqual(narrow.drawer, true);
  assert.ok(narrow.drawerRect >= 0);
  await cdp.screenshot('mobile-430.png');
  pass('430px 窄屏无横向溢出，知识点抽屉可打开');

  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(300);
  await cdp.eval('document.querySelector(\'[data-nav="settings"]\').click()');
  await cdp.eval('document.querySelector("#factoryReset").click()');
  await cdp.waitFor('document.querySelector("#modal").hidden===false', '恢复出厂确认');
  await cdp.eval('document.querySelector(\'[data-modal="yes"]\').click()');
  await sleep(420);
  const splashReplay = await cdp.eval('({visible:!document.querySelector("#splash").hidden, theme:document.documentElement.dataset.theme, palette:document.documentElement.dataset.palette, keys:Object.keys(localStorage).filter(function(k){return k.indexOf("mathpro.")===0}).length, session:MathProApp.state.session})');
  assert.strictEqual(splashReplay.visible, true);
  assert.strictEqual(splashReplay.theme, 'dark');
  assert.strictEqual(splashReplay.palette, 'graphite');
  assert.strictEqual(splashReplay.keys, 0);
  assert.ok(!splashReplay.session);
  assert.strictEqual(await cdp.eval('LearnProfile.top(5).length'), 0);
  assert.strictEqual(await cdp.eval('document.querySelectorAll("#profileWeakList .profile-weak-item").length'), 0);
  await sleep(1300);
  assert.strictEqual(await cdp.eval('document.querySelector("#splash").hidden'), true);
  await cdp.screenshot('factory-reset.png');
  pass('恢复出厂清除本地数据、恢复默认主题并重播启动页');

  const runtimeErrors = errors(cdp);
  assert.strictEqual(runtimeErrors.length, 0, '页面运行错误：' + runtimeErrors.join('\n'));
  if (await cdp.eval('document.querySelectorAll(".katex-error").length')) {
    throw new Error('存在 KaTeX 渲染错误');
  }
  pass('页面无运行时异常，KaTeX 零错误');

  console.log('================================================');
  console.log('完整浏览器流程：全部通过');
  process.exit(0);
})().catch(function (err) {
  console.error('FAIL  ' + err.message);
  process.exit(1);
});