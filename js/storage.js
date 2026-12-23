/* MathPro 本地存储：设置、API 配置、按知识点会话、按天学习记录、IndexedDB 背景图。 */
(function (root) {
  'use strict';

  const PREFIX = 'mathpro.';
  const SESSION_INDEX = PREFIX + 'sessions';
  const DAYS_KEY = PREFIX + 'days';
  const PROFILE_KEY = PREFIX + 'profile';
  const QUESTION_HISTORY_KEY = PREFIX + 'questionHistory';
  const SETTINGS_KEY = PREFIX + 'settings';
  const API_KEY = PREFIX + 'api';
  const DB_NAME = 'mathpro-db';
  const DB_STORE = 'media';

  const DEFAULT_SETTINGS = {
    palette: 'graphite',
    fs: 1,
    background: { kind: 'none', name: '', blur: 6, overlay: 0.35, updatedAt: 0 }
  };

  const PALETTES = ['graphite', 'midnight', 'umber', 'paper', 'mist', 'rosewood'];

  function migratePalette(saved) {
    if (saved && PALETTES.indexOf(saved.palette) >= 0) return saved.palette;
    if (saved && saved.theme === 'light') {
      if (saved.accent === 'rose') return 'rosewood';
      if (saved.accent === 'violet') return 'mist';
      return 'paper';
    }
    if (saved && saved.accent === 'indigo') return 'midnight';
    if (saved && saved.accent === 'amber') return 'umber';
    return 'graphite';
  }

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function remove(key) {
    try { localStorage.removeItem(key); } catch (err) { /* ignore */ }
  }

  function available() {
    try {
      const probe = PREFIX + '__probe';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return true;
    } catch (err) {
      return false;
    }
  }

  function getSettings() {
    const saved = read(SETTINGS_KEY, null) || {};
    const background = saved.background && typeof saved.background === 'object'
      ? Object.assign({}, DEFAULT_SETTINGS.background, saved.background)
      : Object.assign({}, DEFAULT_SETTINGS.background);
    return {
      palette: migratePalette(saved),
      fs: [1, 1.1, 1.22].indexOf(Number(saved.fs)) >= 0 ? Number(saved.fs) : 1,
      background: background
    };
  }

  function saveSettings(patch) {
    const next = Object.assign(getSettings(), patch || {});
    write(SETTINGS_KEY, next);
    return next;
  }

  function getApi() {
    const saved = read(API_KEY, null) || {};
    return {
      baseUrl: typeof saved.baseUrl === 'string' ? saved.baseUrl.trim() : '',
      model: typeof saved.model === 'string' ? saved.model.trim() : '',
      apiKey: typeof saved.apiKey === 'string' ? saved.apiKey.trim() : ''
    };
  }

  function saveApi(config) {
    const next = {
      baseUrl: String((config && config.baseUrl) || '').trim(),
      model: String((config && config.model) || '').trim(),
      apiKey: String((config && config.apiKey) || '').trim()
    };
    write(API_KEY, next);
    return next;
  }

  function readIndex() {
    const list = read(SESSION_INDEX, []);
    return Array.isArray(list) ? list.filter(function (x) { return x && x.pointId; }) : [];
  }

  function listSessions() {
    return readIndex().slice().sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
  }

  function getSession(pointId) {
    if (!pointId) return null;
    return read(PREFIX + 'session.' + pointId, null);
  }

  function saveSession(session) {
    if (!session || !session.pointId) return false;
    const ser = Object.assign({}, session);
    ser.updatedAt = Date.now();
    const ok = write(PREFIX + 'session.' + ser.pointId, ser);
    if (!ok) return false;
    const index = readIndex().filter(function (x) { return x.pointId !== ser.pointId; });
    index.push({
      pointId: ser.pointId,
      title: ser.title,
      chapter: ser.chapter,
      section: ser.section,
      stage: ser.stage,
      completed: !!ser.completed,
      updatedAt: ser.updatedAt
    });
    write(SESSION_INDEX, index);
    return true;
  }

  function deleteSession(pointId) {
    if (!pointId) return;
    remove(PREFIX + 'session.' + pointId);
    const index = readIndex().filter(function (x) { return x.pointId !== pointId; });
    write(SESSION_INDEX, index);
  }

  function clearSessions() {
    readIndex().forEach(function (item) { remove(PREFIX + 'session.' + item.pointId); });
    remove(SESSION_INDEX);
  }

  function getDayMap() {
    const map = read(DAYS_KEY, {});
    return map && typeof map === 'object' ? map : {};
  }

  function getDay(date) {
    const map = getDayMap();
    return map[date] || { date: date, records: [] };
  }

  function saveDayRecord(record) {
    if (!record || !record.date || !record.pointId) return null;
    const map = getDayMap();
    const day = map[record.date] || { date: record.date, records: [] };
    const records = day.records.filter(function (x) { return x.pointId !== record.pointId; });
    records.push(record);
    records.sort(function (a, b) { return (b.finishedAt || 0) - (a.finishedAt || 0); });
    day.records = records;
    map[record.date] = day;
    write(DAYS_KEY, map);
    return day;
  }

  function clearDays() {
    remove(DAYS_KEY);
  }

  function getProfile() {
    return read(PROFILE_KEY, null) || { updatedAt: 0, weakPoints: [], events: [], summary: '', source: 'local' };
  }

  function saveProfile(profile) {
    write(PROFILE_KEY, profile);
    return profile;
  }

  function clearProfile() {
    remove(PROFILE_KEY);
  }

  function getQuestionHistory() {
    const list = read(QUESTION_HISTORY_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function saveQuestionHistory(list) {
    write(QUESTION_HISTORY_KEY, Array.isArray(list) ? list.slice(-1200) : []);
  }

  function clearQuestionHistory() {
    remove(QUESTION_HISTORY_KEY);
  }

  function countData() {
    const days = getDayMap();
    const dates = Object.keys(days);
    let records = 0;
    dates.forEach(function (d) { records += (days[d].records || []).length; });
    return {
      sessions: readIndex().length,
      days: dates.length,
      records: records,
      keys: (function () {
        try {
          return Object.keys(localStorage).filter(function (k) { return k.indexOf(PREFIX) === 0; }).length;
        } catch (err) { return 0; }
      })()
    };
  }

  /* IndexedDB 背景图 */
  function openDB() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB 不可用')); return; }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('打开本地图片库失败')); };
    });
  }

  function idbPut(value) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(value, 'background');
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); reject(tx.error || new Error('写入图片失败')); };
      });
    });
  }

  function idbGet() {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(DB_STORE, 'readonly');
        const req = tx.objectStore(DB_STORE).get('background');
        req.onsuccess = function () { db.close(); resolve(req.result || null); };
        req.onerror = function () { db.close(); reject(req.error || new Error('读取图片失败')); };
      });
    });
  }

  function idbClear() {
    return openDB().then(function (db) {
      return new Promise(function (resolve) {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete('background');
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); resolve(false); };
      });
    }).catch(function () { return false; });
  }

  function readAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(new Error('读取图片失败')); };
      reader.readAsDataURL(file);
    });
  }

  function saveBackground(file) {
    const settings = getSettings();
    const meta = {
      kind: 'custom',
      name: file && file.name ? file.name : '本地图片',
      blur: settings.background.blur,
      overlay: settings.background.overlay,
      updatedAt: Date.now()
    };
    return idbPut({ blob: file, name: meta.name, type: file.type }).then(function () {
      saveSettings({ background: meta });
      return { meta: meta, url: URL.createObjectURL(file) };
    }).catch(function () {
      if (!file || file.size > 2 * 1024 * 1024) throw new Error('图片较大，本地图片库不可用，请更换较小图片');
      return readAsDataUrl(file).then(function (dataUrl) {
        meta.kind = 'custom-inline';
        meta.dataUrl = dataUrl;
        saveSettings({ background: meta });
        return { meta: meta, url: dataUrl };
      });
    });
  }

  function loadBackgroundUrl() {
    const meta = getSettings().background;
    if (!meta || meta.kind === 'none') return Promise.resolve('');
    if (meta.kind === 'custom-inline' && meta.dataUrl) return Promise.resolve(meta.dataUrl);
    return idbGet().then(function (value) {
      if (value && value.blob) return URL.createObjectURL(value.blob);
      if (meta.dataUrl) return meta.dataUrl;
      return '';
    }).catch(function () { return meta.dataUrl || ''; });
  }

  function clearBackground() {
    return idbClear().then(function () {
      const meta = Object.assign({}, getSettings().background, { kind: 'none', name: '', dataUrl: '', updatedAt: Date.now() });
      saveSettings({ background: meta });
      return true;
    });
  }

  function download(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function exportDay(date) {
    const day = getDay(date);
    download('MathPro-学情-' + date + '.json', {
      app: 'MathPro',
      exportedAt: new Date().toISOString(),
      date: date,
      records: day.records
    });
  }

  function exportAll() {
    const sessions = {};
    readIndex().forEach(function (item) {
      const s = getSession(item.pointId);
      if (s) sessions[item.pointId] = s;
    });
    download('MathPro-全部数据-' + new Date().toISOString().slice(0, 10) + '.json', {
      app: 'MathPro',
      exportedAt: new Date().toISOString(),
      settings: getSettings(),
      sessions: sessions,
      days: getDayMap(),
      profile: getProfile()
    });
  }

  function resetAll() {
    try {
      Object.keys(localStorage).filter(function (k) { return k.indexOf(PREFIX) === 0; }).forEach(function (k) {
        localStorage.removeItem(k);
      });
      sessionStorage.removeItem('mathpro.splashSeen');
    } catch (err) { /* ignore */ }
    return idbClear().then(function () {
      try {
        if (typeof indexedDB !== 'undefined') indexedDB.deleteDatabase(DB_NAME);
      } catch (err) { /* ignore */ }
      return true;
    });
  }

  root.Storage = {
    PREFIX: PREFIX,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    available: available,
    read: read,
    write: write,
    remove: remove,
    getSettings: getSettings,
    saveSettings: saveSettings,
    getApi: getApi,
    saveApi: saveApi,
    listSessions: listSessions,
    getSession: getSession,
    saveSession: saveSession,
    deleteSession: deleteSession,
    clearSessions: clearSessions,
    getDayMap: getDayMap,
    getDay: getDay,
    saveDayRecord: saveDayRecord,
    clearDays: clearDays,
    getProfile: getProfile,
    saveProfile: saveProfile,
    clearProfile: clearProfile,
    getQuestionHistory: getQuestionHistory,
    saveQuestionHistory: saveQuestionHistory,
    clearQuestionHistory: clearQuestionHistory,
    countData: countData,
    saveBackground: saveBackground,
    loadBackgroundUrl: loadBackgroundUrl,
    clearBackground: clearBackground,
    exportDay: exportDay,
    exportAll: exportAll,
    resetAll: resetAll
  };
})(typeof window !== 'undefined' ? window : globalThis);