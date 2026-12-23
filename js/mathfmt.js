/* MathPro 公式与 Markdown 渲染：KaTeX 本地渲染，公式外文本严格转义。
   行内公式只在内容“看起来像数学”时渲染，避免把货币、路径误判为公式。 */
(function () {
  'use strict';

  function escapeHtml(src) {
    return String(src)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function looksLikeMath(expr) {
    const s = String(expr).trim();
    if (!s) return false;
    if (/\\/.test(s)) return true;
    if (/[\^_=<>|!]/.test(s)) return true;
    if (/[∫∑√∞≤≥≠→±×÷·πΔΓαβγθλμσφω]/.test(s)) return true;
    if (/^[+\-]?\d+(?:\.\d+)?$/.test(s)) return true;
    if (/^[A-Za-z0-9]{1,4}\s*[+\-*/=<>]\s*[A-Za-z0-9]/.test(s)) return true;
    if (/^\d+(?:\.\d+)?\s*\/\s*\d+/.test(s)) return true;
    if (/^\d+[A-Za-z]+$/.test(s)) return true;
    if (/^[A-Za-z]{1,3}$/.test(s)) return true;
    if (/^[+\-]?[A-Za-z0-9!]{1,4}(\s*[,，]\s*[+\-]?[A-Za-z0-9!]{1,4})+$/.test(s)) return true;
    if (/^[\(\[]/.test(s) && /[\)\]]$/.test(s) && /[,，]/.test(s)) return true;
    if (/[A-Za-z]\s*\([^)]*\)/.test(s)) return true;
    if (/'/.test(s) && /[A-Za-z()]/.test(s)) return true;
    if (/^\s*(Delta|alpha|beta|gamma|theta|lambda|mu|sigma|phi|omega)\s+[A-Za-z]\s*$/.test(s)) return true;
    return false;
  }

  function renderMath(expr, display) {
    const source = String(expr).trim();
    if (!source) return '';
    if (window.katex && typeof window.katex.renderToString === 'function') {
      try {
        return window.katex.renderToString(source, {
          displayMode: !!display,
          throwOnError: false,
          strict: 'ignore',
          trust: false,
          output: 'html'
        });
      } catch (err) {
        return '<code class="katex-error">' + escapeHtml(source) + '</code>';
      }
    }
    return '<code>' + escapeHtml(source) + '</code>';
  }

  const PH = '\u0001PH';
  const PH_END = '\u0001';

  function extract(text) {
    const store = [];
    function put(html) {
      const key = PH + store.length + PH_END;
      store.push(html);
      return key;
    }
    let out = String(text || '').replace(/\$\(\s*\)\$/g, '');
    out = out.replace(/\\\\\[/g, '\\[')
      .replace(/\\\\\]/g, '\\]')
      .replace(/\\\\\(/g, '\\(')
      .replace(/\\\\\)/g, '\\)');
    out = out.replace(/\\\[([\s\S]+?)\\\]/g, function (_m, expr) {
      return '$$' + expr + '$$';
    });
    out = out.replace(/\\\(([\s\S]+?)\\\)/g, function (_m, expr) {
      return '$' + expr + '$';
    });
    out = out.replace(/\$\$([\s\S]+?)\$\$/g, function (_m, expr) {
      return put(renderMath(expr, true));
    });
    out = out.replace(/\$([^$\n]{1,200}?)\$/g, function (m, expr) {
      if (!looksLikeMath(expr)) return m;
      return put(renderMath(expr, false));
    });
    return { text: out, store: store };
  }

  function inline(text) {
    return String(text)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  }

  function restore(html, store) {
    return html.replace(/\u0001PH(\d+)\u0001/g, function (_m, idx) {
      return store[Number(idx)] || '';
    });
  }

  function render(src) {
    const extracted = extract(src);
    const lines = extracted.text.split(/\r?\n/);
    const blocks = [];
    let para = [];
    let list = null;

    function flushPara() {
      if (!para.length) return;
      blocks.push('<p>' + inline(escapeHtml(para.join('\n')).replace(/\n/g, '<br>')) + '</p>');
      para = [];
    }

    function flushList() {
      if (!list) return;
      const tag = list.type === 'ol' ? 'ol' : 'ul';
      blocks.push('<' + tag + '>' + list.items.map(function (it) { return '<li>' + inline(escapeHtml(it)) + '</li>'; }).join('') + '</' + tag + '>');
      list = null;
    }

    lines.forEach(function (raw) {
      const line = raw.replace(/\s+$/, '');
      if (!line.trim()) {
        flushPara();
        flushList();
        return;
      }
      const heading = /^(#{2,4})\s+(.*)$/.exec(line);
      if (heading) {
        flushPara();
        flushList();
        const level = heading[1].length <= 2 ? 'h3' : 'h4';
        blocks.push('<' + level + '>' + inline(escapeHtml(heading[2])) + '</' + level + '>');
        return;
      }
      if (/^\s*---+\s*$/.test(line)) {
        flushPara();
        flushList();
        blocks.push('<hr>');
        return;
      }
      const quote = /^>\s?(.*)$/.exec(line);
      if (quote) {
        flushPara();
        flushList();
        blocks.push('<blockquote>' + inline(escapeHtml(quote[1])) + '</blockquote>');
        return;
      }
      const ul = /^\s*[-*]\s+(.*)$/.exec(line);
      if (ul) {
        flushPara();
        if (!list || list.type !== 'ul') {
          flushList();
          list = { type: 'ul', items: [] };
        }
        list.items.push(ul[1]);
        return;
      }
      const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
      if (ol) {
        flushPara();
        if (!list || list.type !== 'ol') {
          flushList();
          list = { type: 'ol', items: [] };
        }
        list.items.push(ol[1]);
        return;
      }
      flushList();
      para.push(line);
    });
    flushPara();
    flushList();
    return restore('<div class="md">' + blocks.join('') + '</div>', extracted.store);
  }

  function renderText(text) {
    const extracted = extract(text);
    return restore(inline(escapeHtml(extracted.text)), extracted.store);
  }

  function plain(src) {
    return String(src || '')
      .replace(/\$\$?/g, '')
      .replace(/[#>*_`]/g, '')
      .replace(/\\[a-zA-Z]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  window.MathFmt = {
    escapeHtml: escapeHtml,
    render: render,
    renderText: renderText,
    plain: plain,
    looksLikeMath: looksLikeMath
  };
})();