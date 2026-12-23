/* MathPro AI 接口：OpenAI 兼容 /chat/completions。
   仅使用用户在设置中填写的接口；未配置时全部能力由本地引擎完成。 */
(function (root) {
  'use strict';

  const TIMEOUT = 30000;
  let lastError = '';

  function normalizeBase(input) {
    let base = String(input || '').trim().replace(/\s+/g, '');
    if (!base) return '';
    base = base.replace(/\/+$/, '');
    if (/\/chat\/completions$/.test(base)) return base;
    if (/\/v1$/.test(base)) return base + '/chat/completions';
    return base + '/v1/chat/completions';
  }

  function userConfig() {
    const saved = root.Storage ? root.Storage.getApi() : { baseUrl: '', model: '', apiKey: '' };
    return {
      baseUrl: String(saved.baseUrl || '').trim(),
      model: String(saved.model || '').trim(),
      apiKey: String(saved.apiKey || '').trim()
    };
  }

  function complete(config) {
    return !!(config && config.baseUrl && config.model && config.apiKey);
  }

  function getConfig() {
    const user = userConfig();
    if (complete(user)) return { baseUrl: user.baseUrl, model: user.model, apiKey: user.apiKey, source: 'user' };
    return { baseUrl: '', model: '', apiKey: '', source: 'none' };
  }

  function getStatus() {
    const cfg = getConfig();
    return {
      source: cfg.source,
      ready: cfg.source === 'user',
      baseUrl: cfg.baseUrl,
      model: cfg.model,
      lastError: lastError
    };
  }

  function init() {
    return Promise.resolve(getStatus());
  }

  function resolveConfig() {
    const user = userConfig();
    if (complete(user)) return Promise.resolve({ baseUrl: user.baseUrl, model: user.model, apiKey: user.apiKey, source: 'user' });
    return Promise.resolve({ baseUrl: '', model: '', apiKey: '', source: 'none', error: '未配置 AI 接口' });
  }

  function saveConfig(config) {
    const next = {
      baseUrl: String((config && config.baseUrl) || '').trim(),
      model: String((config && config.model) || '').trim(),
      apiKey: String((config && config.apiKey) || '').trim()
    };
    if (root.Storage) root.Storage.saveApi(next);
    lastError = '';
    return next;
  }

  function clearConfig() {
    if (root.Storage) root.Storage.saveApi({ baseUrl: '', model: '', apiKey: '' });
    lastError = '';
  }

  function cleanDetail(text) {
    return String(text || '').replace(/sk-[A-Za-z0-9_-]{8,}/g, 'sk-***').replace(/\s+/g, ' ').slice(0, 220);
  }

  function readDetail(body) {
    try {
      const json = JSON.parse(body);
      if (json.error) return (json.error.message || json.error.code || '') + '';
      return (json.message || '') + '';
    } catch (err) {
      return String(body || '').slice(0, 220);
    }
  }

  function friendlyError(status, body) {
    const detail = readDetail(body);
    const low = (detail + ' ' + body).toLowerCase();
    if (/insufficient_user_quota|insufficient quota|额度不足|余额不足|quota/.test(low)) {
      return '接口额度不足：' + cleanDetail(detail);
    }
    if (status === 401 || status === 403) return '接口鉴权失败：' + cleanDetail(detail);
    if (status === 503 && /no available channel|model_not_found/.test(low)) return '模型暂无可用渠道：' + cleanDetail(detail);
    if (status === 429) return '请求频率受限：' + cleanDetail(detail);
    return '接口返回 ' + status + (detail ? '：' + cleanDetail(detail) : '');
  }

  function parseContent(json) {
    if (!json || !json.choices || !json.choices.length) return '';
    const choice = json.choices[0] || {};
    const message = choice.message || {};
    if (typeof message.content === 'string' && message.content.trim()) return message.content;
    if (Array.isArray(message.content)) {
      const parts = message.content.map(function (part) {
        return typeof part === 'string' ? part : (part && part.text) || '';
      }).join('');
      if (parts.trim()) return parts;
    }

    if (typeof choice.text === 'string') return choice.text;
    return '';
  }

  function chat(options) {
    return resolveConfig().then(function (cfg) {
      if (!cfg.apiKey) return { ok: false, error: cfg.error || '未配置 AI 接口', local: true, source: 'none' };

      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeout = options && Number(options.timeout) ? Number(options.timeout) : TIMEOUT;
      const timer = controller ? setTimeout(function () { controller.abort(); }, timeout) : null;
      const body = {
        model: cfg.model,
        messages: (options && options.messages) || [],
        temperature: options && typeof options.temperature === 'number' ? options.temperature : 0.4,
        stream: false
      };
      if (options && options.maxTokens) body.max_tokens = options.maxTokens;
      const endpoint = normalizeBase(cfg.baseUrl);

      return fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + cfg.apiKey
        },
        body: JSON.stringify(body),
        signal: controller ? controller.signal : undefined
      }).then(function (res) {
        return res.text().then(function (text) {
          if (!res.ok) throw new Error(friendlyError(res.status, text));
          let json;
          try { json = JSON.parse(text); } catch (err) { throw new Error('接口返回不是合法 JSON'); }
          const content = parseContent(json).trim();
          if (!content) throw new Error('接口没有返回文本内容');
          return { ok: true, text: content, model: json.model || cfg.model, source: 'user' };
        });
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return { ok: false, error: '接口请求超时（' + Math.round(timeout / 1000) + ' 秒）', source: 'user' };
        if (err && err.name === 'TypeError') return { ok: false, error: '无法连接接口：请检查服务地址与网络', source: 'user' };
        return { ok: false, error: cleanDetail(err && err.message ? err.message : err), source: 'user' };
      }).then(function (result) {
        if (timer) clearTimeout(timer);
        if (!result.ok) lastError = result.error;
        else lastError = '';
        result.source = 'user';
        return result;
      });
    });
  }

  function modelsEndpoint(input) {
    let base = String(input || '').trim().replace(/\/+$/, '');
    if (!base) return '';
    base = base.replace(/\/chat\/completions$/, '');
    if (/\/models$/.test(base)) return base;
    if (/\/v1$/.test(base)) return base + '/models';
    return base + '/v1/models';
  }

  function listModels(override) {
    const cfg = override && (override.baseUrl || override.apiKey) ? override : userConfig();
    const base = String(cfg.baseUrl || '').trim();
    const apiKey = String(cfg.apiKey || '').trim();
    if (!base) return Promise.resolve({ ok: false, error: '请先填写服务地址' });
    if (!apiKey) return Promise.resolve({ ok: false, error: '请先填写 API Key' });
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(function () { controller.abort(); }, 20000) : null;
    return fetch(modelsEndpoint(base), {
      headers: { Authorization: 'Bearer ' + apiKey }
    }).then(function (res) {
      return res.text().then(function (text) {
        if (!res.ok) throw new Error(friendlyError(res.status, text));
        let json;
        try { json = JSON.parse(text); } catch (err) { throw new Error('模型列表返回不是合法 JSON'); }
        const list = Array.isArray(json.data) ? json.data : [];
        const models = list.map(function (item) { return item && item.id; }).filter(Boolean).sort();
        if (!models.length) throw new Error('接口没有返回可用模型');
        return { ok: true, models: models };
      });
    }).catch(function (err) {
      if (err && err.name === 'AbortError') return { ok: false, error: '读取模型列表超时（20 秒）' };
      return { ok: false, error: cleanDetail(err && err.message ? err.message : err) };
    }).then(function (result) {
      if (timer) clearTimeout(timer);
      return result;
    });
  }

  function test() {
    return init().then(function () {
      if (!getStatus().ready) return { ok: false, error: '未配置可用接口' };
      return chat({
        messages: [
          { role: 'system', content: '你是一个连通性测试助手，只回答“ok”。' },
          { role: 'user', content: 'ping' }
        ],
        maxTokens: 16,
        temperature: 0
      });
    });
  }

  root.MathApi = {
    normalizeBase: normalizeBase,
    getConfig: getConfig,
    getUserConfig: userConfig,
    getStatus: getStatus,
    init: init,
    saveConfig: saveConfig,
    clearConfig: clearConfig,
    isReady: function () { return getConfig().source === 'user'; },
    chat: chat,
    listModels: listModels,
    test: test
  };
})(typeof window !== 'undefined' ? window : globalThis);