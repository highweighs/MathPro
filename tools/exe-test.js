'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { execSync } = require('child_process');

const PORT = 9333;
const OUT = path.join(__dirname, '..', '.tmp-shots');
const { Cdp, findPage, sleep } = require('./cdp');

(async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const target = await findPage(PORT, 'index.html');
  const cdp = new Cdp(target.webSocketDebuggerUrl, { outputDir: OUT });
  await cdp.connect();
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1360, height: 860, deviceScaleFactor: 1, mobile: false });
  await cdp.waitFor('document.readyState==="complete" && !!window.MathKnowledge', '桌面版页面加载', 30000);
  await sleep(1500);
  const boot = await cdp.eval('({url:location.href, protocol:location.protocol, electron:/Electron/.test(navigator.userAgent), points:MathKnowledge.totalPoints, chapters:document.querySelectorAll("#treeBody .tree-item").length, splash:document.querySelector("#splash").hidden, katex:typeof katex!=="undefined", desktop:!!window.mathproDesktop, storage:(function(){try{localStorage.setItem("__probe","1");localStorage.removeItem("__probe");return true}catch(e){return false}})()})');
  assert.strictEqual(boot.protocol, 'file:');
  assert.strictEqual(boot.electron, true);
  assert.strictEqual(boot.points, 85);
  assert.ok(boot.chapters >= 4);
  assert.strictEqual(boot.splash, true);
  assert.strictEqual(boot.katex, true);
  assert.strictEqual(boot.desktop, true, 'preload 未注入桌面信息');
  assert.strictEqual(boot.storage, true);
  console.log('PASS  便携 EXE 加载本地页面、preload 与 85 个知识点');
  const viewport = await cdp.eval('({outerW:window.outerWidth,outerH:window.outerHeight,availW:screen.availWidth,availH:screen.availHeight})');
  assert.ok(viewport.outerW <= viewport.availW + 1, '窗口宽度不应超出屏幕工作区');
  assert.ok(viewport.outerH <= viewport.availH + 1, '窗口高度不应超出屏幕工作区');
  assert.ok(viewport.outerW >= 800 && viewport.outerH >= 560, '窗口尺寸不应过小');
  console.log('PASS  桌面窗口按屏幕工作区自适应（' + viewport.outerW + '×' + viewport.outerH + '）');

  await cdp.eval('try{localStorage.clear();sessionStorage.clear();indexedDB.deleteDatabase("mathpro-db")}catch(e){}');
  await cdp.eval('location.reload()');
  await sleep(1400);
  await cdp.waitFor('document.readyState==="complete" && !!window.MathKnowledge && document.querySelector("#splash").hidden', 'EXE 重置后加载', 20000);

  assert.strictEqual(await cdp.eval('MathApi.isReady()'), false);
  console.log('PASS  EXE 默认使用本地引擎');

  await cdp.eval('document.querySelector(\'[data-type="chapter"][data-ci="0"]\').click()');
  await cdp.eval('document.querySelector(\'[data-type="section"][data-ci="0"][data-si="0"]\').click()');
  await cdp.eval('document.querySelector(\'[data-type="point"][data-id="p1"]\').click()');
  await cdp.waitFor('MathProApp.state.session && MathProApp.state.session.pointId==="p1"', 'EXE 开课');
  await cdp.waitFor('document.querySelectorAll("#quizBody .question-card").length===3', 'EXE 出题');
  assert.ok(await cdp.eval('document.querySelectorAll("#messages .katex").length>0'));
  await cdp.eval('(function(){var s=MathProApp.state.session;s.round.questions.forEach(function(q){var el=document.querySelector(\'input[name="q_\'+q.id+\'"][value="\'+q.answer+\'"]\');if(el)el.click();});document.querySelector("#submitBtn").click();})()');
  await cdp.waitFor('document.querySelectorAll("#quizBody .result-line").length===3', 'EXE 判卷');
  assert.strictEqual(await cdp.eval('MathProApp.state.session.stats.right'), 3);
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  fs.writeFileSync(path.join(OUT, 'exe-course.png'), Buffer.from(shot.data, 'base64'));
  console.log('PASS  便携 EXE 完成开课、公式渲染、答题与判卷');

  cdp.send('Browser.close').catch(function () {});
  await sleep(1200);
  try { execSync('taskkill /IM MathPro.exe /F', { stdio: 'ignore' }); } catch (err) { /* 已退出 */ }
  console.log('================================================');
  console.log('桌面 EXE 验收：通过');
  process.exit(0);
})().catch(function (err) {
  console.error('FAIL  ' + err.message);
  try { execSync('taskkill /IM MathPro.exe /F', { stdio: 'ignore' }); } catch (e) { /* ignore */ }
  process.exit(1);
});