/* 本地题目历史：记录 30 天内出过的题干，用字符二元组 Jaccard 相似度避免重复题型。 */
(function (root) {
  'use strict';

  const DAY = 24 * 60 * 60 * 1000;
  const KEEP_DAYS = 30;
  const DEFAULT_THRESHOLD = 0.3;

  function normalize(text) {
    return String(text || '')
      .replace(/\$\$?/g, '')
      .replace(/\\[a-zA-Z]+/g, '')
      .replace(/[0-9]+/g, '#')
      .replace(/[^\p{L}\p{N}]+/gu, '')
      .toLowerCase();
  }

  function grams(text) {
    if (!text) return new Set();
    if (text.length < 2) return new Set([text]);
    const set = new Set();
    for (let i = 0; i < text.length - 1; i += 1) set.add(text.slice(i, i + 2));
    return set;
  }

  function similarity(a, b) {
    const x = normalize(a);
    const y = normalize(b);
    if (!x || !y) return 0;
    if (x === y) return 1;
    const A = grams(x);
    const B = grams(y);
    let inter = 0;
    A.forEach(function (g) { if (B.has(g)) inter += 1; });
    return inter / (A.size + B.size - inter);
  }

  function load() {
    const cutoff = Date.now() - KEEP_DAYS * DAY;
    const all = root.Storage && root.Storage.getQuestionHistory ? root.Storage.getQuestionHistory() : [];
    const fresh = all.filter(function (item) { return item && item.stem && Number(item.at) > cutoff; });
    if (fresh.length !== all.length && root.Storage && root.Storage.saveQuestionHistory) {
      root.Storage.saveQuestionHistory(fresh);
    }
    return fresh;
  }

  function record(pointId, stage, questions) {
    if (!root.Storage || !Array.isArray(questions) || !questions.length) return;
    const items = load();
    const at = Date.now();
    questions.forEach(function (q) {
      if (q && q.stem) items.push({ pointId: pointId, stage: stage, stem: q.stem, at: at });
    });
    items.sort(function (a, b) { return b.at - a.at; });
    root.Storage.saveQuestionHistory(items.slice(0, 1200));
  }

  function isSimilarToHistory(stem, threshold) {
    const limit = typeof threshold === 'number' ? threshold : DEFAULT_THRESHOLD;
    return load().some(function (item) { return similarity(stem, item.stem) > limit; });
  }

  function isSimilarToTexts(stem, texts, threshold) {
    const limit = typeof threshold === 'number' ? threshold : DEFAULT_THRESHOLD;
    return (texts || []).some(function (text) { return similarity(stem, text) > limit; });
  }

  function reset() {
    if (root.Storage && root.Storage.clearQuestionHistory) root.Storage.clearQuestionHistory();
  }

  function summary() {
    const items = load();
    return {
      count: items.length,
      days: KEEP_DAYS,
      threshold: DEFAULT_THRESHOLD,
      oldest: items.length ? Math.min.apply(null, items.map(function (x) { return x.at; })) : 0
    };
  }

  root.QuestionHistory = {
    normalize: normalize,
    similarity: similarity,
    record: record,
    isSimilarToHistory: isSimilarToHistory,
    isSimilarToTexts: isSimilarToTexts,
    load: load,
    reset: reset,
    summary: summary
  };
})(typeof window !== 'undefined' ? window : globalThis);