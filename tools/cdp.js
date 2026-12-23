'use strict';

const fs = require('fs');
const path = require('path');

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

class Cdp {
  constructor(wsUrl, options) {
    this.wsUrl = wsUrl;
    this.options = options || {};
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
      let message;
      try { message = JSON.parse(event.data); } catch (err) { return; }
      if (message.id && this.pending.has(message.id)) {
        const item = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) item.reject(new Error(message.error.message));
        else item.resolve(message.result);
      } else if (message.method) {
        this.events.push(message);
      }
    });
    await this.send('Runtime.enable');
    await this.send('Page.enable');
    await this.send('Log.enable');
  }

  send(method, params) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve: resolve, reject: reject });
      this.ws.send(JSON.stringify({ id: id, method: method, params: params || {} }));
    });
  }

  async eval(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression: expression,
      returnByValue: true,
      awaitPromise: true,
      userGesture: true
    });
    if (result.exceptionDetails) {
      const detail = result.exceptionDetails;
      throw new Error(detail.exception ? detail.exception.description : detail.text);
    }
    return result.result ? result.result.value : undefined;
  }

  async waitFor(expression, label, timeout) {
    const limit = timeout || 20000;
    const started = Date.now();
    while (Date.now() - started < limit) {
      if (await this.eval(expression)) return true;
      await sleep(80);
    }
    throw new Error('等待超时：' + label);
  }

  async screenshot(name) {
    const dir = this.options.outputDir || path.join(__dirname, '..', '.tmp-shots');
    fs.mkdirSync(dir, { recursive: true });
    const result = await this.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    fs.writeFileSync(path.join(dir, name), Buffer.from(result.data, 'base64'));
  }
}

async function findPage(port, urlPart, attempts, interval) {
  const tries = attempts || 120;
  for (let i = 0; i < tries; i += 1) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
      const page = list.find(function (t) { return t.type === 'page' && t.url.indexOf(urlPart) >= 0; });
      if (page) return page;
    } catch (err) { /* 页面尚未就绪 */ }
    await sleep(interval || 500);
  }
  throw new Error('未找到调试页面：' + urlPart);
}

module.exports = { Cdp: Cdp, findPage: findPage, sleep: sleep };