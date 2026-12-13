// Panel „Jak je to postavené“: text, datový model, kód s živými hodnotami a rozhodnutí.
//
// Sekce reportu: about: [{ id, title, blocks: [ … ] }], typy bloků:
//   { h }                       mezititulek
//   { p }                       odstavec
//   { ul: [ … ] }               odrážky
//   { note }                    poznámka v rámečku
//   { kv: [[klíč, hodnota]] }   dvojice (např. zdroj → cíl)
//   { decisions: [{ q, a }] }   rozhodnutí a proč
//   { model: { tables, rels } } datový model (hvězda)
//   { code: { title, lang, code, live(engine) } }   kód; live vrací aktuální hodnotu podle filtrů
//   { custom(host, ctx) }       cokoli vlastního

import { el, svgEl } from '../util.js';
import { L, textWidth } from './core.js';

/* ---------- zvýraznění syntaxe ---------- */

const KEYWORDS = {
  dax: /^(VAR|RETURN|EVALUATE|DEFINE|MEASURE|ORDER|BY|ASC|DESC|TRUE|FALSE|IN|NOT|AND|OR|COLUMN|TABLE)$/,
  sql: /^(SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|OUTER|FULL|ON|GROUP|BY|ORDER|AS|CREATE|OR|ALTER|VIEW|WITH|CASE|WHEN|THEN|ELSE|END|AND|IS|NULL|NOT|INSERT|INTO|MERGE|USING|MATCHED|UPDATE|SET|VALUES|DATE|DECIMAL|INT|TABLE|OVER|PARTITION|DISTINCT|UNION|ALL|TOP|HAVING|IN|EXISTS|BETWEEN|DELETE|TARGET|SOURCE|DROP|IF|PRIMARY|KEY|BIGINT|VARCHAR|NVARCHAR|BIT|DATETIME2|ROWS|RANGE|PRECEDING|CURRENT|ROW|ASC|DESC|LIMIT)$/i,
  qlik: /^(LOAD|SQL|SELECT|FROM|WHERE|STORE|INTO|MAPPING|CONCATENATE|NOT|AS|LET|SET|RESIDENT|DROP|TABLE|TABLES|LEFT|JOIN|KEEP|AND|OR|QVD|IF|THEN|ELSE|END|SUB|CALL|EXISTS|NOCONCATENATE|INLINE|GROUP|BY|ORDER|DISTINCT|TRACE)$/i,
  m: /^(let|in|each|if|then|else|true|false|null|type|as|and|or|not|try|otherwise|error)$/,
  python: /^(def|return|import|from|as|for|in|if|elif|else|with|class|True|False|None|and|or|not|lambda|yield|try|except|raise|while|break|continue|pass|async|await)$/,
  json: /^(true|false|null)$/,
  kql: /^(where|project|summarize|by|extend|join|on|kind|let|order|asc|desc|take|top|count|and|or|not|in|between|ago|bin|render)$/,
};

export function codeBlock(code, lang = 'dax') {
  const pre = el('pre', { class: `pa-code lang-${lang}`, tabindex: '0' });
  const out = el('code');
  const re = /(\/\/[^\n]*|--[^\n]*|#[^\n]*)|('(?:[^'\n])*'|"(?:[^"\n])*")|(\[[^\]\n]*\])|(\$\([^)\n]*\)|@\w+)|(\b\d+(?:[.,]\d+)?\b)|([A-Za-zÁ-ž_][\wÁ-ž.]*)(?=\s*\()|([A-Za-zÁ-ž_][\wÁ-ž]*)/g;
  let last = 0;
  let match;
  while ((match = re.exec(code))) {
    if (match.index > last) out.append(document.createTextNode(code.slice(last, match.index)));
    const [whole, comment, str, ref, variable, number, fn, word] = match;
    let cls = '';
    if (comment) {
      // „#“ je komentář jen v Pythonu
      if (comment.startsWith('#') && lang !== 'python') {
        out.append(document.createTextNode('#'));
        last = match.index + 1;
        re.lastIndex = last;
        continue;
      }
      if (comment.startsWith('--') && !['sql', 'dax'].includes(lang)) cls = '';
      else cls = 'com';
    } else if (str) cls = lang === 'dax' && str.startsWith("'") ? 'tbl' : 'str';
    else if (ref) cls = lang === 'json' ? '' : 'ref';
    else if (variable) cls = 'var';
    else if (number) cls = 'num';
    else if (fn) cls = KEYWORDS[lang] && KEYWORDS[lang].test(fn) ? 'kw' : 'fn';
    else if (word && KEYWORDS[lang] && KEYWORDS[lang].test(word)) cls = 'kw';
    out.append(cls ? el('span', { class: `tk-${cls}` }, whole) : document.createTextNode(whole));
    last = match.index + whole.length;
  }
  if (last < code.length) out.append(document.createTextNode(code.slice(last)));
  pre.append(out);
  return pre;
}

/* ---------- datový model ---------- */

/**
 * spec: {
 *   tables: [{ id, name, kind: 'fact'|'dim'|'calc'|'other', cols: [..], x, y }]   // x, y v procentech plochy
 *   rels:   [{ from: dimId, to: factId, card: '1:*', virtual: false, both: false, label }]
 * }
 */
export function modelDiagram(spec, t) {
  const W = spec.width || 720;
  const boxW = spec.boxW || 150;
  const rowH = 15;
  const heads = 24;
  const sizes = spec.tables.map((tb) => heads + Math.max(1, tb.cols.length) * rowH + 8);
  const H = spec.height || 420;
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'pa-model', role: 'img', 'aria-label': L(spec.label || t.model) });
  const boxes = {};
  spec.tables.forEach((tb, i) => {
    const x = (tb.x / 100) * (W - boxW);
    const y = (tb.y / 100) * (H - sizes[i]);
    boxes[tb.id] = { x, y, w: boxW, h: sizes[i] };
  });
  const edge = (b, tx, ty) => {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const dx = tx - cx;
    const dy = ty - cy;
    const sx = Math.abs(dx) > 0 ? b.w / 2 / Math.abs(dx) : Infinity;
    const sy = Math.abs(dy) > 0 ? b.h / 2 / Math.abs(dy) : Infinity;
    const s = Math.min(sx, sy);
    return { x: cx + dx * s, y: cy + dy * s };
  };
  const lines = svgEl('g', { class: 'pa-rels' }, svg);
  for (const r of spec.rels) {
    const a = boxes[r.from];
    const b = boxes[r.to];
    if (!a || !b) continue;
    const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
    const bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const p1 = edge(a, bc.x, bc.y);
    const p2 = edge(b, ac.x, ac.y);
    svgEl('line', { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, class: `pa-rel${r.virtual ? ' is-virtual' : ''}` }, lines);
    const [c1, c2] = (r.card || '1:*').split(':');
    const lab = (p, q, s) => {
      const k = 14 / Math.hypot(q.x - p.x, q.y - p.y);
      const tx = p.x + (q.x - p.x) * k;
      const ty = p.y + (q.y - p.y) * k;
      const tt = svgEl('text', { x: tx, y: ty + 4, 'text-anchor': 'middle', class: 'pa-card' }, lines);
      tt.textContent = s;
    };
    lab(p1, p2, c1);
    lab(p2, p1, c2);
    // šipka směru filtru uprostřed čáry
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const ang = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
    const arrow = svgEl('g', { transform: `translate(${mx} ${my}) rotate(${ang})` }, lines);
    svgEl('path', { d: 'M-5,-4L3,0L-5,4', class: 'pa-arrow' }, arrow);
    if (r.both) svgEl('path', { d: 'M5,-4L-3,0L5,4', class: 'pa-arrow', transform: 'translate(-6 0)' }, arrow);
    if (r.label) {
      const tt = svgEl('text', { x: mx, y: my - 8, 'text-anchor': 'middle', class: 'pa-rel-label' }, lines);
      tt.textContent = L(r.label);
    }
  }
  spec.tables.forEach((tb) => {
    const b = boxes[tb.id];
    const g = svgEl('g', { class: `pa-table is-${tb.kind || 'dim'}` }, svg);
    svgEl('rect', { x: b.x, y: b.y, width: b.w, height: b.h, rx: 6, class: 'pa-box' }, g);
    svgEl('path', { d: `M${b.x},${b.y + heads}V${b.y + 6}a6,6 0 0 1 6,-6H${b.x + b.w - 6}a6,6 0 0 1 6,6V${b.y + heads}Z`, class: 'pa-box-h' }, g);
    const name = svgEl('text', { x: b.x + 10, y: b.y + 16, class: 'pa-box-t' }, g);
    name.textContent = L(tb.name);
    tb.cols.forEach((c, i) => {
      const tt = svgEl('text', { x: b.x + 10, y: b.y + heads + 13 + i * rowH, class: 'pa-col' }, g);
      const label = L(c);
      tt.textContent = textWidth(label, 11) > b.w - 18 ? `${label.slice(0, 20)}…` : label;
    });
  });
  return el('div', { class: 'pa-model-wrap' }, svg);
}

/* ---------- sestavení panelu ---------- */

export function renderBlocks(host, blocks, ctx) {
  for (const b of blocks) {
    if (b.h) host.append(el('h4', { class: 'pa-h' }, L(b.h)));
    if (b.p) host.append(el('p', { class: 'pa-p' }, L(b.p)));
    if (b.ul) host.append(el('ul', { class: 'pa-ul' }, ...b.ul.map((x) => el('li', {}, L(x)))));
    if (b.note) host.append(el('p', { class: 'pa-note' }, L(b.note)));
    if (b.kv) host.append(el('dl', { class: 'pa-kv' }, ...b.kv.flatMap(([k, v]) => [el('dt', {}, L(k)), el('dd', {}, L(v))])));
    if (b.decisions) {
      host.append(
        el(
          'div',
          { class: 'pa-decisions' },
          ...b.decisions.map((d) => el('div', { class: 'pa-dec' }, el('p', { class: 'pa-dec-q' }, L(d.q)), el('p', { class: 'pa-dec-a' }, L(d.a))))
        )
      );
    }
    if (b.model) {
      host.append(modelDiagram(b.model, ctx.t));
      if (b.model.legend !== false) {
        host.append(
          el(
            'p',
            { class: 'pa-legend' },
            el('span', { class: 'pa-key is-fact' }), ctx.t.fact, '  ',
            el('span', { class: 'pa-key is-dim' }), ctx.t.dim, '  ',
            el('span', { class: 'pa-key is-virtual' }), ctx.t.virtual
          )
        );
      }
    }
    if (b.code) {
      const c = b.code;
      const headRow = el('div', { class: 'pa-code-head' }, el('span', { class: 'pa-code-t' }, L(c.title || '')));
      if (typeof c.live === 'function') {
        let value = '';
        try {
          value = c.live(ctx.engine);
        } catch (e) {
          value = '—';
        }
        headRow.append(el('span', { class: 'pa-live', title: ctx.t.liveHint }, el('span', { class: 'pa-live-dot', 'aria-hidden': 'true' }), `= ${value}`));
      }
      host.append(el('div', { class: 'pa-code-wrap' }, headRow, codeBlock(c.code.trim(), c.lang || 'dax')));
      if (c.note) host.append(el('p', { class: 'pa-code-note' }, L(c.note)));
    }
    if (typeof b.custom === 'function') {
      const box = el('div', { class: 'pa-custom' });
      host.append(box);
      b.custom(box, ctx);
    }
  }
}
