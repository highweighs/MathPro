'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const FILE_URL = 'file:///D:/project1/demo1/mathpro/index.html';
const OUT = path.join(__dirname, '..', '.tmp-shots');
const sleep = function (ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); };

class Cdp {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const item = this.pending.get(message.id);
        this.pending.delete(message.id);
        message.error ? item.reject(new Error(message.error.message)) : item.resolve(message.result);
      } else if (message.method) {
        this.events.push(message);
      }
    });
    await this.send('Runtime.enable');
    await this.send('Page.enable');
  }
  send(method, params) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve: resolve, reject: reject });
      this.ws.send(JSON.stringify({ id: id, method: method, params: params || {} }));
    });
  }
  async eval(expression) {
    const result = await this.send('Runtime.evaluate', { expression: expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result ? result.result.value : undefined;
  }
  async waitFor(expression, label, timeout) {
    const started = Date.now();
    while (Date.now() - started < (timeout || 15000)) {
      if (await this.eval(expression)) return true;
      await sleep(100);
    }
    throw new Error('等待超时：' + label);
  }
}

(async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const targets = await (await fetch('http://127.0.0.1:9222/json')).json();
  const target = targets.find(function (t) { return t.type === 'page' && t.url.indexOf('127.0.0.1:8765') !== -1; });
  assert.ok(target, '未找到 HTTP 页面，无法进行 file:// 验收');
  const cdp = new Cdp(target.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1360, height: 860, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: FILE_URL });
  await sleep(500);
  await cdp.waitFor('document.readyState==="complete" && !!window.MathKnowledge', 'file:// 页面加载', 20000);
  await sleep(1600);
  const boot = await cdp.eval('({protocol:location.protocol, title:document.title, points:MathKnowledge.totalPoints, chapters:document.querySelectorAll("#treeBody .tree-item").length, splash:document.querySelector("#splash").hidden, katex:typeof katex!=="undefined", storage:(function(){try{localStorage.setItem("__probe","1");localStorage.removeItem("__probe");return true}catch(e){return false}})()})');
  assert.strictEqual(boot.protocol, 'file:');
  assert.strictEqual(boot.points, 85);
  assert.ok(boot.chapters >= 4);
  assert.strictEqual(boot.splash, true);
  assert.strictEqual(boot.katex, true);
  assert.strictEqual(boot.storage, true);
  console.log('PASS  file:// 双击打开后知识树、KaTeX 与本地存储可用');

  assert.strictEqual(await cdp.eval('MathApi.isReady()'), false);
  console.log('PASS  file:// 默认使用本地引擎');

  await cdp.eval('document.querySelector(\'[data-type="chapter"][data-ci="0"]\').click()');
  await cdp.eval('document.querySelector(\'[data-type="section"][data-ci="0"][data-si="0"]\').click()');
  await cdp.eval('document.querySelector(\'[data-type="point"][data-id="p1"]\').click()');
  await cdp.waitFor('MathProApp.state.session && MathProApp.state.session.pointId==="p1"', 'file:// 开课');
  await cdp.waitFor('document.querySelectorAll("#quizBody .question-card").length===3', 'file:// 出题');
  const course = await cdp.eval('({stage:MathProApp.state.session.stage, math:document.querySelectorAll("#messages .katex").length, cards:document.querySelectorAll("#quizBody .question-card").length})');
  assert.strictEqual(course.stage, 'concept');
  assert.ok(course.math > 0);
  assert.strictEqual(course.cards, 3);

  await cdp.eval('(function(){var s=MathProApp.state.session;s.round.questions.forEach(function(q){var el=document.querySelector(\'input[name="q_\'+q.id+\'"][value="\'+q.answer+\'"]\');if(el)el.click();});document.querySelector("#submitBtn").click();})()');
  await cdp.waitFor('document.querySelectorAll("#quizBody .result-line").length===3', 'file:// 判卷');
  assert.strictEqual(await cdp.eval('MathProApp.state.session.stats.right'), 3);
  assert.ok(await cdp.eval('Storage.getSession("p1")!==null'));
  console.log('PASS  file:// 下完成讲解、出题、判卷与会话保存');

  const result = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  fs.writeFileSync(path.join(OUT, 'file-course.png'), Buffer.from(result.data, 'base64'));

  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8765/' });
  await sleep(600);
  console.log('================================================');
  console.log('file:// 验收：通过');
  process.exit(0);
})().catch(function (err) {
  console.error('FAIL  ' + err.message);
  process.exit(1);
});