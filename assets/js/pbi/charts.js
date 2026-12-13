// Grafy ve stylu Power BI (SVG). Každý graf dostane:
//   host  – prvek vizuálu se známou velikostí,
//   o     – data a nastavení,
//   ctx   – { theme, tip, select(field, key), marks: [] } od prohlížeče.
// Klik / klepnutí na prvek grafu filtruje ostatní vizuály (křížový výběr).

import { svgEl } from '../util.js';
import { L, pct, niceDomain, monotonePath, textWidth, fitText, mix, inkOn, bestInk, axis as axisFmt } from './core.js';

// neutrální barvy grafů pro aktuální režim (světlý / tmavý); nastavuje je viewer
let UI = { ink: '#252423', ink2: '#605e5c', ink3: '#8a8886', label: '#3b3a39', grid: '#e8e8e8', zero: '#c8c6c4', ref: '#8a8886', track: '#edebe9', empty: '#f3f2f1', muted: '#a19f9d', surface: '#ffffff' };
export function setChartUi(ui) {
  UI = { ...UI, ...ui };
}

const FONT = 11;

let uid = 0;

/* ---------- společné ---------- */

function svgRoot(host, w, h, label) {
  const svg = svgEl('svg', { width: w, height: h, viewBox: `0 0 ${w} ${h}`, class: 'pc-svg', role: 'img', 'aria-label': label || '' });
  host.append(svg);
  return svg;
}

function text(parent, x, y, value, attrs = {}) {
  const t = svgEl('text', { x, y, ...attrs }, parent);
  t.textContent = value;
  return t;
}

/** Registruje prvek grafu pro klávesnici, tooltip a výběr. */
function mark(ctx, node, m) {
  const entry = { node, ...m };
  ctx.marks.push(entry);
  node.classList.add('pc-mark');
  if (m.key !== undefined && m.key !== null) node.setAttribute('data-key', String(m.key));
  if (m.field && m.key !== undefined) {
    node.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.select(m.field, m.key);
    });
  }
  if (m.tip) {
    node.addEventListener('pointerenter', (e) => ctx.tip.show(e, m.tip()));
    node.addEventListener('pointermove', (e) => ctx.tip.move(e));
    node.addEventListener('pointerleave', (e) => ctx.tip.hide(e));
  }
  return entry;
}

const dimmed = (sel, key) => sel !== null && sel !== undefined && sel !== key;

/** Legenda nahoře vlevo (jako v Power BI). Vrací výšku. */
function legendRow(svg, items, x, y, width) {
  let cx = x;
  let cy = y;
  const g = svgEl('g', { class: 'pc-legend' }, svg);
  for (const it of items) {
    const label = L(it.name);
    const w = textWidth(label, FONT) + 22;
    if (cx + w > x + width && cx > x) {
      cx = x;
      cy += 16;
    }
    if (it.dash) {
      svgEl('line', { x1: cx, x2: cx + 12, y1: cy + 6, y2: cy + 6, stroke: it.color, 'stroke-width': 2, 'stroke-dasharray': it.dash === 'dot' ? '1 3' : '4 3', 'stroke-linecap': 'round' }, g);
    } else svgEl('circle', { cx: cx + 5, cy: cy + 6, r: 4.5, fill: it.color }, g);
    text(g, cx + (it.dash ? 16 : 13), cy + 10, label, { class: 'pc-legend-t' });
    cx += w + 6;
  }
  return cy - y + 18;
}

function yAxis(svg, dom, x0, x1, yScale, format) {
  const g = svgEl('g', { class: 'pc-axis' }, svg);
  for (const t of dom.ticks) {
    const y = yScale(t);
    svgEl('line', { x1: x0, x2: x1, y1: y, y2: y, stroke: UI.grid, 'stroke-width': 1, 'shape-rendering': 'crispEdges' }, g);
    text(g, x0 - 8, y + 4, format(t, dom.step), { 'text-anchor': 'end', class: 'pc-tick' });
  }
}

function tickWidth(dom, format) {
  return Math.max(...dom.ticks.map((t) => textWidth(format(t, dom.step), FONT)));
}

function emptyState(host, ctx) {
  const p = document.createElement('p');
  p.className = 'pc-empty';
  p.textContent = ctx.t ? ctx.t.noData : '—';
  host.append(p);
}

/* =====================================================================
   KARTA (KPI)
   o: { value, label, delta: { text, dir: 'up'|'down'|'flat', good: true|false|null, note }, sub, spark: { values, color } }
   ===================================================================== */
export function card(host, o, ctx) {
  host.classList.add('pc-card');
  const wrap = document.createElement('div');
  wrap.className = 'pc-card-in';
  const v = document.createElement('p');
  v.className = 'pc-card-value';
  v.textContent = o.value;
  wrap.append(v);
  if (o.delta) {
    const d = document.createElement('p');
    const tone = o.delta.good === null || o.delta.good === undefined ? 'neutral' : o.delta.good ? 'good' : 'bad';
    d.className = `pc-card-delta is-${tone}`;
    const arrow = document.createElement('span');
    arrow.className = 'pc-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = o.delta.dir === 'up' ? '▲' : o.delta.dir === 'down' ? '▼' : '■';
    const strong = document.createElement('strong');
    strong.textContent = o.delta.text;
    d.append(arrow, strong);
    if (o.delta.note) d.append(` ${L(o.delta.note)}`);
    wrap.append(d);
  }
  if (o.sub) {
    const s = document.createElement('p');
    s.className = 'pc-card-sub';
    s.textContent = L(o.sub);
    wrap.append(s);
  }
  host.append(wrap);
  if (o.progress && Number.isFinite(o.progress.value)) {
    // ukazatel plnění: pruh s ryskou cíle (100 %)
    const max = Math.max(o.progress.max || 1.2, o.progress.value * 1.02);
    const bar = document.createElement('div');
    bar.className = 'pc-progress';
    bar.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('span');
    fill.className = 'pc-progress-fill';
    fill.style.width = `${Math.max(0, Math.min(100, (o.progress.value / max) * 100))}%`;
    fill.style.background = o.progress.value >= (o.progress.target ?? 1) ? ctx.theme.good : ctx.theme.bad;
    const tick = document.createElement('span');
    tick.className = 'pc-progress-target';
    tick.style.left = `${((o.progress.target ?? 1) / max) * 100}%`;
    bar.append(fill, tick);
    host.append(bar);
  }
  if (o.spark && o.spark.values && o.spark.values.length > 1 && host.clientHeight > 96) {
    const w = host.clientWidth;
    const h = Math.min(34, Math.max(22, host.clientHeight * 0.24));
    const svg = svgEl('svg', { class: 'pc-spark', width: w, height: h, viewBox: `0 0 ${w} ${h}`, 'aria-hidden': 'true' });
    const vals = o.spark.values.filter((x) => Number.isFinite(x));
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pts = o.spark.values.map((val, i) => ({
      x: 2 + (i / (o.spark.values.length - 1)) * (w - 4),
      y: Number.isFinite(val) ? h - 3 - ((val - min) / (max - min || 1)) * (h - 8) : null,
    }));
    const color = o.spark.color || ctx.theme.primary;
    const id = `pcsg${++uid}`;
    const grad = svgEl('linearGradient', { id, x1: 0, x2: 0, y1: 0, y2: 1 }, svgEl('defs', {}, svg));
    svgEl('stop', { offset: '0%', 'stop-color': color, 'stop-opacity': 0.22 }, grad);
    svgEl('stop', { offset: '100%', 'stop-color': color, 'stop-opacity': 0 }, grad);
    const line = monotonePath(pts);
    const valid = pts.filter((p) => p.y !== null);
    svgEl('path', { d: `${line}L${valid[valid.length - 1].x},${h}L${valid[0].x},${h}Z`, fill: `url(#${id})` }, svg);
    svgEl('path', { d: line, fill: 'none', stroke: color, 'stroke-width': 1.75, 'stroke-linejoin': 'round' }, svg);
    host.append(svg);
  }
}

/* =====================================================================
   SPOJNICOVÝ GRAF
   o: { x: [{ key, label, long }], series: [{ name, values, color, dash: 'dash'|'dot', area }],
        format(v), axis(v, step), field, min0 = true }
   ===================================================================== */
export function line(host, o, ctx) {
  const W = host.clientWidth;
  const H = host.clientHeight;
  if (W < 40 || H < 40) return;
  const svg = svgRoot(host, W, H, o.label);
  const fmt = o.axis || axisFmt;
  const legendH = o.series.length > 1 ? legendRow(svg, o.series, 4, 2, W - 8) + 2 : 4;
  const all = o.series.flatMap((s) => s.values).filter((v) => Number.isFinite(v));
  if (!all.length) return emptyState(host, ctx);
  let lo = o.min0 === false ? Math.min(...all) : Math.min(0, ...all);
  let hi = Math.max(...all);
  // minSpan: osa nesmí zveličit drobné výkyvy (např. marže kolísající o desetiny procentního bodu)
  if (o.minSpan && hi - lo < o.minSpan) {
    const mid = (hi + lo) / 2;
    lo = o.min0 === false ? mid - o.minSpan / 2 : Math.min(lo, mid - o.minSpan / 2);
    hi = mid + o.minSpan / 2;
  }
  const dom = niceDomain(lo, hi, H < 180 ? 3 : 4);
  const left = Math.ceil(tickWidth(dom, fmt)) + 14;
  const right = 10;
  const top = legendH + 6;
  const bottom = 22;
  const pw = W - left - right;
  const ph = H - top - bottom;
  if (pw < 30 || ph < 30) return;
  const n = o.x.length;
  const step = pw / n;
  const xAt = (i) => left + step * (i + 0.5);
  const yAt = (v) => top + ph - ((v - dom.lo) / (dom.hi - dom.lo)) * ph;
  yAxis(svg, dom, left, W - right, yAt, fmt);

  const sel = o.field ? ctx.selectedKey(o.field) : null;
  const selIndex = sel !== null ? o.x.findIndex((x) => x.key === sel) : -1;
  if (selIndex >= 0) {
    svgEl('rect', { x: left + step * selIndex, y: top, width: step, height: ph, fill: ctx.theme.primary, opacity: 0.08, rx: 3 }, svg);
  }

  // popisky osy X (vynechá každý druhý, když se nevejdou)
  const maxLabel = Math.max(...o.x.map((x) => textWidth(L(x.label), FONT)));
  const every = Math.max(1, Math.ceil((maxLabel + 8) / step));
  o.x.forEach((x, i) => {
    if (i % every !== 0 && i !== selIndex) return;
    text(svg, xAt(i), H - 6, L(x.label), { 'text-anchor': 'middle', class: `pc-tick${i === selIndex ? ' is-strong' : ''}` });
  });

  o.series.forEach((s, si) => {
    const pts = s.values.map((v, i) => ({ x: xAt(i), y: Number.isFinite(v) ? yAt(v) : null }));
    const d = monotonePath(pts);
    if (!d) return;
    if (s.area) {
      const id = `pcg${++uid}`;
      const grad = svgEl('linearGradient', { id, x1: 0, x2: 0, y1: 0, y2: 1 }, svgEl('defs', {}, svg));
      svgEl('stop', { offset: '0%', 'stop-color': s.color, 'stop-opacity': 0.2 }, grad);
      svgEl('stop', { offset: '100%', 'stop-color': s.color, 'stop-opacity': 0.01 }, grad);
      const valid = pts.filter((p) => p.y !== null);
      if (valid.length > 1) svgEl('path', { d: `${d}L${valid[valid.length - 1].x},${top + ph}L${valid[0].x},${top + ph}Z`, fill: `url(#${id})` }, svg);
    }
    svgEl(
      'path',
      {
        d,
        fill: 'none',
        stroke: s.color,
        'stroke-width': s.width || (si === 0 ? 2.25 : 1.75),
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round',
        'stroke-dasharray': s.dash === 'dot' ? '1.5 4' : s.dash === 'dash' ? '5 4' : null,
        class: 'pc-line',
      },
      svg
    );
    if (selIndex >= 0 && pts[selIndex] && pts[selIndex].y !== null) {
      svgEl('circle', { cx: pts[selIndex].x, cy: pts[selIndex].y, r: si === 0 ? 4.5 : 3.5, fill: s.color, stroke: UI.surface, 'stroke-width': 2 }, svg);
    }
  });

  // vrstva pro najetí myší / klepnutí: sloupec pro každý bod osy X
  const cross = svgEl('line', { y1: top, y2: top + ph, stroke: UI.ink2, 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0 }, svg);
  const dots = o.series.map((s) => svgEl('circle', { r: 4, fill: s.color, stroke: UI.surface, 'stroke-width': 2, opacity: 0 }, svg));
  const showAt = (i) => {
    cross.setAttribute('x1', xAt(i));
    cross.setAttribute('x2', xAt(i));
    cross.setAttribute('opacity', 1);
    o.series.forEach((s, si) => {
      const v = s.values[i];
      dots[si].setAttribute('opacity', Number.isFinite(v) ? 1 : 0);
      if (Number.isFinite(v)) {
        dots[si].setAttribute('cx', xAt(i));
        dots[si].setAttribute('cy', yAt(v));
      }
    });
  };
  const hideCross = () => {
    cross.setAttribute('opacity', 0);
    dots.forEach((d) => d.setAttribute('opacity', 0));
  };
  const tipFor = (i) => ({
    title: L(o.x[i].long || o.x[i].label),
    rows: o.series.map((s) => ({ color: s.color, dash: s.dash, label: L(s.name), value: Number.isFinite(s.values[i]) ? o.format(s.values[i]) : '—' })),
    foot: o.tipFoot ? o.tipFoot(i) : null,
  });
  o.x.forEach((x, i) => {
    const hit = svgEl('rect', { x: left + step * i, y: top, width: step, height: ph + bottom, fill: 'transparent' }, svg);
    const m = mark(ctx, hit, {
      key: x.key,
      field: o.field,
      label: L(x.long || x.label),
      tip: () => tipFor(i),
      center: () => ({ x: xAt(i), y: yAt(o.series[0].values[i] || 0) }),
    });
    m.onFocus = () => showAt(i);
    m.onBlur = hideCross;
    hit.addEventListener('pointerenter', () => showAt(i));
    hit.addEventListener('pointerleave', hideCross);
  });
}

/* =====================================================================
   SLOUPCOVÝ GRAF (seskupený nebo skládaný)
   o: { x: [{ key, label }], series: [{ name, values, color }], stacked, format, axis, field, labels }
   ===================================================================== */
export function column(host, o, ctx) {
  const W = host.clientWidth;
  const H = host.clientHeight;
  if (W < 40 || H < 40) return;
  const svg = svgRoot(host, W, H, o.label);
  const fmt = o.axis || axisFmt;
  const legendH = o.series.length > 1 ? legendRow(svg, o.series, 4, 2, W - 8) + 2 : 4;
  const n = o.x.length;
  const totals = o.x.map((_, i) => (o.stacked ? o.series.reduce((s, se) => s + Math.max(0, se.values[i] || 0), 0) : Math.max(...o.series.map((se) => se.values[i] || 0))));
  const mins = o.x.map((_, i) => Math.min(0, ...o.series.map((se) => se.values[i] || 0)));
  const dom = niceDomain(Math.min(0, ...mins), Math.max(0, ...totals), H < 180 ? 3 : 4);
  const left = Math.ceil(tickWidth(dom, fmt)) + 14;
  const top = legendH + (o.labels ? 16 : 6);
  const bottom = 22;
  const pw = W - left - 8;
  const ph = H - top - bottom;
  if (pw < 30 || ph < 30) return;
  const step = pw / n;
  const yAt = (v) => top + ph - ((v - dom.lo) / (dom.hi - dom.lo)) * ph;
  yAxis(svg, dom, left, W - 8, yAt, fmt);
  const sel = o.field ? ctx.selectedKey(o.field) : null;
  const groupW = Math.min(step * 0.72, o.stacked ? 56 : 34 * o.series.length);
  const barW = o.stacked ? groupW : (groupW - (o.series.length - 1) * 2) / o.series.length;
  const maxLabel = Math.max(...o.x.map((x) => textWidth(L(x.label), FONT)));
  const every = Math.max(1, Math.ceil((maxLabel + 8) / step));
  const zero = yAt(0);

  o.x.forEach((x, i) => {
    const gx = left + step * i + (step - groupW) / 2;
    const g = svgEl('g', { class: 'pc-group', opacity: dimmed(sel, x.key) ? 0.35 : 1 }, svg);
    let acc = 0;
    o.series.forEach((s, si) => {
      const v = s.values[i] || 0;
      let y0;
      let y1;
      let bx;
      if (o.stacked) {
        y0 = yAt(acc);
        y1 = yAt(acc + v);
        acc += v;
        bx = gx;
      } else {
        y0 = zero;
        y1 = yAt(v);
        bx = gx + si * (barW + 2);
      }
      const top0 = Math.min(y0, y1);
      const hgt = Math.max(Math.abs(y1 - y0) - (o.stacked && si > 0 ? 1 : 0), v ? 1 : 0);
      const isTop = !o.stacked || si === o.series.length - 1;
      svgEl('path', { d: roundedBar(bx, top0, barW, hgt, isTop ? Math.min(3, barW / 2) : 0, v < 0), fill: s.color }, g);
      if (o.labels && !o.stacked && barW > 18 && Number.isFinite(v)) {
        text(g, bx + barW / 2, v >= 0 ? y1 - 5 : y1 + 12, o.labelFormat ? o.labelFormat(v) : fmt(v, dom.step), { 'text-anchor': 'middle', class: 'pc-dlabel' });
      }
    });
    if (o.labels && o.stacked) text(g, gx + groupW / 2, yAt(acc) - 5, o.labelFormat ? o.labelFormat(acc) : fmt(acc, dom.step), { 'text-anchor': 'middle', class: 'pc-dlabel' });
    if (i % every === 0 || x.key === sel) text(svg, left + step * (i + 0.5), H - 6, fitText(L(x.label), step * every - 4), { 'text-anchor': 'middle', class: `pc-tick${x.key === sel ? ' is-strong' : ''}` });
    const hit = svgEl('rect', { x: left + step * i, y: top - 10, width: step, height: ph + 10, fill: 'transparent' }, svg);
    mark(ctx, hit, {
      key: x.key,
      field: o.field,
      label: L(x.label),
      tip: () => ({
        title: L(x.long || x.label),
        rows: o.series.map((s) => ({ color: s.color, label: L(s.name), value: o.format(s.values[i] || 0) })),
        foot: o.tipFoot ? o.tipFoot(i) : null,
      }),
    });
  });
  if (dom.lo < 0) svgEl('line', { x1: left, x2: W - 8, y1: zero, y2: zero, stroke: UI.zero, 'stroke-width': 1 }, svg);
}

function roundedBar(x, y, w, h, r, down = false) {
  if (h <= 0) return '';
  r = Math.min(r, h, w / 2);
  if (!r) return `M${x},${y}h${w}v${h}h${-w}Z`;
  if (down) return `M${x},${y}h${w}v${h - r}q0,${r} ${-r},${r}h${-(w - 2 * r)}q${-r},0 ${-r},${-r}Z`;
  return `M${x},${y + h}v${-(h - r)}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}v${h - r}Z`;
}

function roundedBarH(x, y, w, h, r, left = false) {
  if (w <= 0) return '';
  r = Math.min(r, w, h / 2);
  if (!r) return `M${x},${y}h${w}v${h}h${-w}Z`;
  if (left) return `M${x + w},${y}v${h}h${-(w - r)}q${-r},0 ${-r},${-r}v${-(h - 2 * r)}q0,${-r} ${r},${-r}Z`;
  return `M${x},${y}h${w - r}q${r},0 ${r},${r}v${h - 2 * r}q0,${r} ${-r},${r}h${-(w - r)}Z`;
}

/* =====================================================================
   PRUHOVÝ GRAF (vodorovný)
   o: { items: [{ key, label, value, color, target, tip }], format, field, diverging, colors: { pos, neg },
        targetLabel, max }
   ===================================================================== */
export function bar(host, o, ctx) {
  const W = host.clientWidth;
  const H = host.clientHeight;
  if (W < 60 || H < 30) return;
  const items = o.items;
  if (!items.length) return emptyState(host, ctx);
  const rowH = Math.max(22, Math.min(36, (H - 6) / items.length));
  const totalH = Math.max(H, rowH * items.length + 6);
  const svg = svgRoot(host, W, totalH, o.label);
  if (totalH > H + 1) host.classList.add('is-scroll');
  const labelW = Math.min(W * 0.38, Math.max(...items.map((it) => textWidth(L(it.label), FONT))) + 10);
  const valueTexts = items.map((it) => o.format(it.value));
  // místo na popisky hodnot: kladné vpravo, záporné vlevo od nuly (nesmí zasahovat do názvů kategorií)
  const widthOf = (pred) => Math.max(0, ...valueTexts.filter((_, i) => pred(items[i])).map((t) => textWidth(t, FONT) + 10));
  const valueW = widthOf((it) => !(it.value < 0)) || 10;
  const negW = widthOf((it) => it.value < 0);
  const x0 = labelW + 4 + negW;
  const plotW = Math.max(30, W - x0 - valueW - 6);
  const sel = o.field ? ctx.selectedKey(o.field) : null;
  const vals = items.map((it) => it.value);
  const targets = items.map((it) => it.target).filter((v) => Number.isFinite(v));
  let lo = 0;
  let hi = o.max ?? Math.max(0, ...vals, ...targets);
  if (o.diverging) {
    const m = Math.max(...vals.map(Math.abs), 1e-9);
    lo = -m;
    hi = m;
  } else lo = Math.min(0, ...vals);
  const xAt = (v) => x0 + ((v - lo) / (hi - lo || 1)) * plotW;
  const zero = xAt(0);
  if (o.diverging || lo < 0) svgEl('line', { x1: zero, x2: zero, y1: 2, y2: rowH * items.length + 2, stroke: UI.zero, 'stroke-width': 1 }, svg);

  items.forEach((it, i) => {
    const y = 3 + i * rowH;
    const bh = Math.min(18, rowH * 0.62);
    const by = y + (rowH - bh) / 2;
    const g = svgEl('g', { opacity: dimmed(sel, it.key) ? 0.35 : 1 }, svg);
    text(g, labelW, by + bh / 2 + 4, fitText(L(it.label), labelW - 6), { 'text-anchor': 'end', class: `pc-cat${it.key === sel ? ' is-strong' : ''}` });
    const color = it.color || (o.diverging ? (it.value >= 0 ? o.colors?.pos || ctx.theme.good : o.colors?.neg || ctx.theme.bad) : ctx.theme.primary);
    const xa = Math.min(zero, xAt(it.value));
    const w = Math.abs(xAt(it.value) - zero);
    svgEl('path', { d: roundedBarH(xa, by, Math.max(w, it.value ? 1 : 0), bh, 3, it.value < 0), fill: color }, g);
    if (Number.isFinite(it.target)) {
      const tx = xAt(it.target);
      svgEl('line', { x1: tx, x2: tx, y1: by - 3, y2: by + bh + 3, stroke: UI.ink, 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
    }
    const vx = it.value >= 0 ? Math.max(xAt(it.value), Number.isFinite(it.target) ? xAt(it.target) : 0) + 6 : xAt(it.value) - 6;
    const anchor = it.value >= 0 ? 'start' : 'end';
    text(g, vx, by + bh / 2 + 4, valueTexts[i], { 'text-anchor': anchor, class: 'pc-dlabel' });
    const hit = svgEl('rect', { x: 0, y, width: W, height: rowH, fill: 'transparent' }, svg);
    mark(ctx, hit, {
      key: it.key,
      field: o.field,
      label: L(it.label),
      tip: () =>
        it.tip || {
          title: L(it.label),
          rows: [
            { color, label: L(o.valueLabel || ''), value: valueTexts[i] },
            ...(Number.isFinite(it.target) ? [{ color: UI.ink, label: L(o.targetLabel || ''), value: o.format(it.target), dash: 'solid' }] : []),
          ],
        },
    });
  });
}

/* =====================================================================
   PRSTENCOVÝ GRAF
   o: { items: [{ key, label, value, color }], format, field, center: { label, value } }
   ===================================================================== */
export function donut(host, o, ctx) {
  const W = host.clientWidth;
  const H = host.clientHeight;
  if (W < 60 || H < 60) return;
  const svg = svgRoot(host, W, H, o.label);
  const total = o.items.reduce((s, it) => s + Math.max(0, it.value), 0);
  if (!total) return emptyState(host, ctx);
  const side = W > H * 1.45;
  const legendW = side ? Math.min(W * 0.48, Math.max(...o.items.map((it) => textWidth(L(it.label), FONT))) + 74) : W;
  const legendH = side ? 0 : o.items.length * 18 + 6;
  const areaW = side ? W - legendW : W;
  const areaH = H - legendH;
  const R = Math.max(20, Math.min(areaW, areaH) / 2 - 6);
  const r = R * 0.62;
  const cx = side ? areaW / 2 + 2 : W / 2;
  const cy = areaH / 2 + 2;
  const sel = o.field ? ctx.selectedKey(o.field) : null;
  let a0 = -Math.PI / 2;
  o.items.forEach((it) => {
    const frac = Math.max(0, it.value) / total;
    const a1 = a0 + frac * Math.PI * 2;
    const path = svgEl('path', { d: arcPath(cx, cy, R, r, a0, a1), fill: it.color, stroke: UI.surface, 'stroke-width': 2, opacity: dimmed(sel, it.key) ? 0.35 : 1 }, svg);
    mark(ctx, path, {
      key: it.key,
      field: o.field,
      label: L(it.label),
      tip: () => ({ title: L(it.label), rows: [{ color: it.color, label: L(o.valueLabel || ''), value: o.format(it.value) }, { label: ctx.t.share, value: pctText(frac) }] }),
    });
    a0 = a1;
  });
  if (o.center) {
    text(svg, cx, cy - 2, o.center.value, { 'text-anchor': 'middle', class: 'pc-donut-v' });
    text(svg, cx, cy + 15, L(o.center.label), { 'text-anchor': 'middle', class: 'pc-tick' });
  }
  const lg = svgEl('g', { class: 'pc-legend' }, svg);
  o.items.forEach((it, i) => {
    const lx = side ? areaW + 6 : 8;
    const ly = side ? cy - (o.items.length * 20) / 2 + i * 20 + 6 : areaH + 6 + i * 18;
    const g = svgEl('g', { opacity: dimmed(sel, it.key) ? 0.45 : 1 }, lg);
    svgEl('circle', { cx: lx + 5, cy: ly + 5, r: 4.5, fill: it.color }, g);
    const lw = (side ? legendW : W) - 16;
    text(g, lx + 14, ly + 9, fitText(L(it.label), lw - 70), { class: 'pc-legend-t' });
    text(g, lx + lw, ly + 9, pctText(Math.max(0, it.value) / total), { 'text-anchor': 'end', class: 'pc-legend-v' });
  });
}

const pctText = (v) => pct(v, 1);

function arcPath(cx, cy, R, r, a0, a1) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  if (a1 - a0 >= Math.PI * 2 - 1e-6) a1 = a0 + Math.PI * 2 - 1e-4;
  const p = (rad, a) => `${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`;
  return `M${p(R, a0)}A${R},${R} 0 ${large} 1 ${p(R, a1)}L${p(r, a1)}A${r},${r} 0 ${large} 0 ${p(r, a0)}Z`;
}

/* =====================================================================
   KARTOGRAM KRAJŮ ČR (šestiúhelníky)
   o: { values: { PHA: number, … }, format, field, names: { PHA: 'Praha', … }, color, valueLabel,
        diverging: { mid, pos, neg } }
   ===================================================================== */
export const CZ_TILES = {
  KVK: [0.5, 0], ULK: [1.5, 0], LBK: [2.5, 0], HKK: [3.5, 0],
  PLK: [0, 1], STC: [1, 1], PHA: [2, 1], PAK: [3, 1], OLK: [4, 1], MSK: [5, 1],
  JHC: [1.5, 2], VYS: [2.5, 2], JHM: [3.5, 2], ZLK: [4.5, 2],
};

export function czMap(host, o, ctx) {
  const W = host.clientWidth;
  const H = host.clientHeight;
  if (W < 80 || H < 60) return;
  const svg = svgRoot(host, W, H, o.label);
  const legendH = 26;
  const s3 = Math.sqrt(3);
  const r = Math.min((W - 12) / (6 * s3), (H - legendH - 8) / 5);
  const hw = (s3 * r) / 2;
  const mapW = 6 * s3 * r;
  const ox = (W - mapW) / 2 + hw;
  const oy = Math.max(4, (H - legendH - 5 * r) / 2) + r;
  const vals = Object.values(o.values).filter((v) => Number.isFinite(v));
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const sel = o.field ? ctx.selectedKey(o.field) : null;
  const base = o.color || ctx.theme.primary;
  const colorFor = (v) => {
    if (!Number.isFinite(v)) return UI.empty;
    if (o.diverging) {
      const { mid = 0, pos = ctx.theme.good, neg = ctx.theme.bad } = o.diverging;
      const span = Math.max(Math.abs(max - mid), Math.abs(min - mid)) || 1;
      const t = (v - mid) / span;
      return t >= 0 ? mix(UI.empty, pos, 0.18 + 0.82 * t) : mix(UI.empty, neg, 0.18 + 0.82 * -t);
    }
    const t = (v - min) / (max - min || 1);
    return mix(UI.surface, base, 0.16 + 0.84 * t);
  };
  const hexPath = (cx, cy) => {
    let d = '';
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 3) * k - Math.PI / 2;
      d += `${k ? 'L' : 'M'}${(cx + (r - 1.5) * Math.cos(a)).toFixed(1)},${(cy + (r - 1.5) * Math.sin(a)).toFixed(1)}`;
    }
    return `${d}Z`;
  };
  for (const [id, [gx, gy]] of Object.entries(CZ_TILES)) {
    const cx = ox + gx * s3 * r;
    const cy = oy + gy * 1.5 * r;
    const v = o.values[id];
    const fill = colorFor(v);
    const g = svgEl('g', { opacity: dimmed(sel, id) ? 0.4 : 1 }, svg);
    const hex = svgEl('path', { d: hexPath(cx, cy), fill, stroke: id === sel ? UI.ink : UI.surface, 'stroke-width': id === sel ? 2.5 : 1.5 }, g);
    const ink = bestInk(fill);
    if (r > 15) {
      text(g, cx, cy + (r > 26 ? -2 : 4), id, { 'text-anchor': 'middle', class: 'pc-hex-id', fill: ink });
      if (r > 26 && Number.isFinite(v)) text(g, cx, cy + 12, o.short ? o.short(v) : o.format(v), { 'text-anchor': 'middle', class: 'pc-hex-v', fill: ink });
    }
    mark(ctx, hex, {
      key: id,
      field: o.field,
      label: L(o.names[id]),
      tip: () => ({ title: L(o.names[id]), rows: [{ color: fill, label: L(o.valueLabel || ''), value: Number.isFinite(v) ? o.format(v) : '—' }, ...(o.tipExtra ? o.tipExtra(id) : [])] }),
    });
  }
  // legenda: gradient min → max
  const lw = Math.min(160, W * 0.42);
  const lx = 8;
  const ly = H - 14;
  const id = `pcm${++uid}`;
  const grad = svgEl('linearGradient', { id, x1: 0, x2: 1, y1: 0, y2: 0 }, svgEl('defs', {}, svg));
  [0, 0.5, 1].forEach((t) => svgEl('stop', { offset: `${t * 100}%`, 'stop-color': colorFor(min + (max - min) * t) }, grad));
  svgEl('rect', { x: lx, y: ly - 4, width: lw, height: 8, rx: 4, fill: `url(#${id})` }, svg);
  text(svg, lx, ly - 8, o.short ? o.short(min) : o.format(min), { class: 'pc-tick' });
  text(svg, lx + lw, ly - 8, o.short ? o.short(max) : o.format(max), { 'text-anchor': 'end', class: 'pc-tick' });
}

/* =====================================================================
   VODOPÁD (most mezi dvěma součty)
   o: { steps: [{ key, label, value, total: true }], format, axis, field, colors: { up, down, total } }
   ===================================================================== */
export function waterfall(host, o, ctx) {
  const W = host.clientWidth;
  const H = host.clientHeight;
  if (W < 60 || H < 60) return;
  const svg = svgRoot(host, W, H, o.label);
  const fmt = o.axis || axisFmt;
  let run = 0;
  const bars = o.steps.map((s) => {
    if (s.total) {
      const b = { ...s, from: 0, to: s.value };
      run = s.value;
      return b;
    }
    const b = { ...s, from: run, to: run + s.value };
    run += s.value;
    return b;
  });
  // rozsah osy: konce součtových sloupců a oba konce změn (nula u součtů se nepočítá)
  const pts = bars.flatMap((b) => (b.total ? [b.to] : [b.from, b.to]));
  const lo = Math.min(...pts);
  const hi = Math.max(...pts);
  const span = hi - lo || Math.abs(hi) * 0.1 || 1;
  const base = o.zeroBased ? Math.min(0, lo) : lo >= 0 ? Math.max(0, lo - span * 0.8) : lo - span * 0.3;
  const dom = niceDomain(base, hi, H < 180 ? 3 : 4);
  const left = Math.ceil(tickWidth(dom, fmt)) + 14;
  const top = 18;
  const pw = W - left - 8;
  const step = pw / bars.length;
  // popisky kategorií: když se nevejdou vedle sebe, natočí se (jako v Power BI)
  const maxLabel = Math.max(...bars.map((b) => textWidth(L(b.label), FONT)));
  const rotate = maxLabel + 6 > step;
  const rotW = Math.min(maxLabel, 76);
  const bottom = rotate ? Math.round(18 + rotW * 0.64) : 24;
  const ph = H - top - bottom;
  if (ph < 30) return;
  const bw = Math.min(step * 0.68, 46);
  const yAt = (v) => top + ph - ((v - dom.lo) / (dom.hi - dom.lo)) * ph;
  yAxis(svg, dom, left, W - 8, yAt, fmt);
  const colors = { up: ctx.theme.good, down: ctx.theme.bad, total: ctx.theme.primary, ...(o.colors || {}) };
  const sel = o.field ? ctx.selectedKey(o.field) : null;
  const valueText = (b) => (b.total ? o.format(b.value) : o.deltaFormat ? o.deltaFormat(b.value) : o.format(b.value));
  // hodnoty: když se popisky změn nevejdou do šířky sloupce, ukážou se jen součty (zbytek v tooltipu a tabulce)
  const crowded = bars.some((b) => textWidth(valueText(b), FONT, 600) > step - 2);
  bars.forEach((b, i) => {
    const x = left + step * i + (step - bw) / 2;
    const yTop = yAt(Math.max(b.from, b.to));
    // součtové sloupce začínají u spodní hrany osy (osa nemusí začínat nulou – je to vidět na popiscích)
    const yBot = b.total ? yAt(dom.lo) : yAt(Math.min(b.from, b.to));
    const color = b.total ? colors.total : b.value >= 0 ? colors.up : colors.down;
    const g = svgEl('g', { opacity: !b.total && dimmed(sel, b.key) ? 0.35 : 1 }, svg);
    svgEl('rect', { x, y: yTop, width: bw, height: Math.max(1, yBot - yTop), rx: 2, fill: color }, g);
    if (i < bars.length - 1) {
      const yc = yAt(b.to);
      svgEl('line', { x1: x + bw, x2: x + step, y1: yc, y2: yc, stroke: UI.ref, 'stroke-width': 1, 'stroke-dasharray': '2 2' }, svg);
    }
    const label = valueText(b);
    if (b.total || !crowded) {
      const tw = textWidth(label, FONT, 600);
      const cx = Math.max(left + tw / 2, Math.min(W - 2 - tw / 2, x + bw / 2));
      text(g, cx, yTop - 5, label, { 'text-anchor': 'middle', class: 'pc-dlabel' });
    }
    const cls = `pc-tick${b.key === sel ? ' is-strong' : ''}`;
    if (rotate) {
      const ty = top + ph + 12;
      const t = text(svg, x + bw / 2 + 3, ty, fitText(L(b.label), rotW), { 'text-anchor': 'end', class: cls });
      t.setAttribute('transform', `rotate(-40 ${x + bw / 2 + 3} ${ty})`);
    } else text(svg, x + bw / 2, H - 8, fitText(L(b.label), step - 4), { 'text-anchor': 'middle', class: cls });
    const hit = svgEl('rect', { x: left + step * i, y: top, width: step, height: ph + bottom, fill: 'transparent' }, svg);
    mark(ctx, hit, {
      key: b.key,
      field: b.total ? null : o.field,
      label: L(b.label),
      tip: () => ({ title: L(b.label), rows: [{ color, label: b.total ? L(o.totalLabel || '') : L(o.deltaLabel || ''), value: label }] }),
    });
  });
}

/* =====================================================================
   BUDÍK (gauge)
   o: { value, min, max, target, format, label, color, targetLabel }
   ===================================================================== */
export function gauge(host, o, ctx) {
  const W = host.clientWidth;
  const H = host.clientHeight;
  if (W < 60 || H < 50) return;
  const svg = svgRoot(host, W, H, o.label);
  const R = Math.min(W / 2 - 14, H - 34);
  const r = R * 0.7;
  const cx = W / 2;
  const cy = R + 8;
  const t = (v) => Math.max(0, Math.min(1, (v - o.min) / (o.max - o.min)));
  const ang = (v) => Math.PI + t(v) * Math.PI;
  svgEl('path', { d: arcPath(cx, cy, R, r, Math.PI, Math.PI * 2), fill: UI.track }, svg);
  svgEl('path', { d: arcPath(cx, cy, R, r, Math.PI, ang(o.value)), fill: o.color || ctx.theme.primary }, svg);
  if (Number.isFinite(o.target)) {
    const a = ang(o.target);
    svgEl('line', { x1: cx + (r - 6) * Math.cos(a), y1: cy + (r - 6) * Math.sin(a), x2: cx + (R + 6) * Math.cos(a), y2: cy + (R + 6) * Math.sin(a), stroke: UI.ink, 'stroke-width': 2.5, 'stroke-linecap': 'round' }, svg);
  }
  text(svg, cx, cy - 6, o.format(o.value), { 'text-anchor': 'middle', class: 'pc-gauge-v' });
  text(svg, cx - (R + r) / 2, cy + 16, o.format(o.min), { 'text-anchor': 'middle', class: 'pc-tick' });
  text(svg, cx + (R + r) / 2, cy + 16, o.format(o.max), { 'text-anchor': 'middle', class: 'pc-tick' });
  const hit = svgEl('rect', { x: cx - R, y: 0, width: R * 2, height: cy, fill: 'transparent' }, svg);
  mark(ctx, hit, {
    label: L(o.label),
    tip: () => ({ title: L(o.label), rows: [{ color: o.color || ctx.theme.primary, label: L(o.valueLabel || ''), value: o.format(o.value) }, ...(Number.isFinite(o.target) ? [{ color: UI.ink, label: L(o.targetLabel || ''), value: o.format(o.target) }] : [])] }),
  });
}

/* =====================================================================
   TRYCHTÝŘ
   o: { items: [{ key, label, value }], format, color, field }
   ===================================================================== */
export function funnel(host, o, ctx) {
  const W = host.clientWidth;
  const H = host.clientHeight;
  if (W < 80 || H < 40) return;
  const svg = svgRoot(host, W, H, o.label);
  const n = o.items.length;
  const rowH = Math.min(40, (H - 4) / n);
  const max = Math.max(...o.items.map((i) => i.value));
  const labelW = Math.min(W * 0.32, Math.max(...o.items.map((it) => textWidth(L(it.label), FONT))) + 10);
  const plotW = W - labelW - 70;
  const sel = o.field ? ctx.selectedKey(o.field) : null;
  o.items.forEach((it, i) => {
    const y = 2 + i * rowH;
    const w = Math.max(2, (it.value / max) * plotW);
    const x = labelW + (plotW - w) / 2;
    const g = svgEl('g', { opacity: dimmed(sel, it.key) ? 0.35 : 1 }, svg);
    const color = it.color || o.color || ctx.theme.primary;
    svgEl('rect', { x, y: y + 2, width: w, height: rowH - 4, rx: 3, fill: color }, g);
    text(g, labelW - 6, y + rowH / 2 + 4, fitText(L(it.label), labelW - 8), { 'text-anchor': 'end', class: 'pc-cat' });
    if (w > 60) text(g, x + w / 2, y + rowH / 2 + 4, o.format(it.value), { 'text-anchor': 'middle', class: 'pc-dlabel', style: `fill:${bestInk(color)}` });
    const conv = i === 0 ? '' : pctText(it.value / o.items[0].value);
    text(g, W - 4, y + rowH / 2 + 4, conv, { 'text-anchor': 'end', class: 'pc-legend-v' });
    const hit = svgEl('rect', { x: 0, y, width: W, height: rowH, fill: 'transparent' }, svg);
    mark(ctx, hit, {
      key: it.key,
      field: o.field,
      label: L(it.label),
      tip: () => ({
        title: L(it.label),
        rows: [
          { color, label: L(o.valueLabel || ''), value: o.format(it.value) },
          ...(i > 0 ? [{ label: ctx.t.ofFirst, value: pctText(it.value / o.items[0].value) }, { label: ctx.t.ofPrev, value: pctText(it.value / o.items[i - 1].value) }] : []),
        ],
      }),
    });
  });
}

/* =====================================================================
   BODOVÝ GRAF
   o: { points: [{ key, label, x, y, size, color }], xFormat, yFormat, xAxis, yAxis, xLabel, yLabel,
        field, refX, refY, sizeLabel }
   ===================================================================== */
export function scatter(host, o, ctx) {
  const W = host.clientWidth;
  const H = host.clientHeight;
  if (W < 80 || H < 60) return;
  const svg = svgRoot(host, W, H, o.label);
  const pts = o.points;
  if (!pts.length) return emptyState(host, ctx);
  const xs = pts.map((p) => p.x).concat(Number.isFinite(o.refX) ? [o.refX] : []);
  const ys = pts.map((p) => p.y).concat(Number.isFinite(o.refY) ? [o.refY] : []);
  const pad = (a, b) => (b - a) * 0.12 || Math.abs(a) * 0.1 || 0.01;
  const xmin = Math.min(...xs);
  const xmax = Math.max(...xs);
  const ymin = Math.min(...ys);
  const ymax = Math.max(...ys);
  const ydom = niceDomain(ymin - pad(ymin, ymax), ymax + pad(ymin, ymax), 4);
  const xdom = niceDomain(xmin - pad(xmin, xmax), xmax + pad(xmin, xmax), 4);
  const yfmt = o.yAxis || axisFmt;
  const xfmt = o.xAxis || axisFmt;
  const left = Math.ceil(tickWidth(ydom, yfmt)) + 14 + (o.yLabel ? 14 : 0);
  const top = 10;
  const bottom = 24 + (o.xLabel ? 14 : 0);
  const pw = W - left - 12;
  const ph = H - top - bottom;
  const xAt = (v) => left + ((v - xdom.lo) / (xdom.hi - xdom.lo)) * pw;
  const yAt = (v) => top + ph - ((v - ydom.lo) / (ydom.hi - ydom.lo)) * ph;
  yAxis(svg, ydom, left, W - 12, yAt, yfmt);
  xdom.ticks.forEach((t) => text(svg, xAt(t), top + ph + 15, xfmt(t, xdom.step), { 'text-anchor': 'middle', class: 'pc-tick' }));
  if (o.xLabel) text(svg, left + pw / 2, H - 4, L(o.xLabel), { 'text-anchor': 'middle', class: 'pc-axis-t' });
  if (o.yLabel) {
    const t = text(svg, 10, top + ph / 2, L(o.yLabel), { 'text-anchor': 'middle', class: 'pc-axis-t' });
    t.setAttribute('transform', `rotate(-90 10 ${top + ph / 2})`);
  }
  if (Number.isFinite(o.refX)) svgEl('line', { x1: xAt(o.refX), x2: xAt(o.refX), y1: top, y2: top + ph, stroke: UI.ref, 'stroke-dasharray': '4 3' }, svg);
  if (Number.isFinite(o.refY)) svgEl('line', { x1: left, x2: left + pw, y1: yAt(o.refY), y2: yAt(o.refY), stroke: UI.ref, 'stroke-dasharray': '4 3' }, svg);
  const sizes = pts.map((p) => p.size || 1);
  const smax = Math.max(...sizes);
  const sel = o.field ? ctx.selectedKey(o.field) : null;
  const order = pts.map((p, i) => i).sort((a, b) => sizes[b] - sizes[a]);
  const radOf = (i) => 5 + Math.sqrt(sizes[i] / smax) * Math.min(16, W / 40);
  // popisky: největší bubliny první; popisek, který by se překrýval s jiným, se vynechá (hodnota zůstává v tooltipu)
  const placed = [];
  const labels = [];
  if (o.labels !== false) {
    for (const i of order) {
      const p = pts[i];
      const name = p.short || L(p.label);
      const tw = textWidth(name, FONT, 600);
      const cx = xAt(p.x);
      const cy = yAt(p.y);
      const r = radOf(i);
      const spots = [
        [cx - tw / 2, cy - r - 14],
        [cx + r + 4, cy - 6],
        [cx - r - 4 - tw, cy - 6],
        [cx - tw / 2, cy + r + 2],
      ];
      for (const [bx, by] of spots) {
        const box = { x: bx - 1, y: by, w: tw + 2, h: 13 };
        const inside = box.x >= left && box.x + box.w <= left + pw + 10 && box.y >= 0 && box.y + box.h <= top + ph;
        const hits = placed.some((b) => box.x < b.x + b.w && box.x + box.w > b.x && box.y < b.y + b.h && box.y + box.h > b.y);
        if (inside && !hits) {
          placed.push(box);
          labels.push({ i, x: bx + tw / 2, y: by + 10, name });
          break;
        }
      }
    }
  }
  for (const i of order) {
    const p = pts[i];
    const rad = radOf(i);
    const color = p.color || ctx.theme.primary;
    const c = svgEl('circle', { cx: xAt(p.x), cy: yAt(p.y), r: rad, fill: color, 'fill-opacity': 0.78, stroke: UI.surface, 'stroke-width': 1.5, opacity: dimmed(sel, p.key) ? 0.3 : 1 }, svg);
    if (p.key === sel) c.setAttribute('stroke', UI.ink);
    mark(ctx, c, {
      key: p.key,
      field: o.field,
      label: L(p.label),
      tip: () => ({
        title: L(p.label),
        rows: [
          { label: L(o.xLabel || 'X'), value: o.xFormat(p.x) },
          { label: L(o.yLabel || 'Y'), value: o.yFormat(p.y) },
          ...(o.sizeFormat ? [{ label: L(o.sizeLabel || ''), value: o.sizeFormat(p.size) }] : []),
        ],
      }),
    });
  }
  for (const lb of labels) {
    const t = text(svg, lb.x, lb.y, lb.name, { 'text-anchor': 'middle', class: 'pc-tick is-strong pc-halo' });
    if (dimmed(sel, pts[lb.i].key)) t.setAttribute('opacity', 0.4);
  }
}

/* =====================================================================
   VLASTNÍ VIZUÁL – report si ho vykreslí sám
   o: { render(host, ctx) }
   ===================================================================== */
export function custom(host, o, ctx) {
  if (o && typeof o.render === 'function') o.render(host, ctx);
}

/** Tabulková podoba dat (pro „Zobrazit jako tabulku“). Vrací { columns, rows } nebo null. */
export function toTable(kind, o) {
  if (!o) return null;
  if (o.table) return o.table;
  switch (kind) {
    case 'line':
    case 'column':
      return { columns: ['', ...o.series.map((s) => L(s.name))], rows: o.x.map((x, i) => [L(x.long || x.label), ...o.series.map((s) => (Number.isFinite(s.values[i]) ? o.format(s.values[i]) : '—'))]) };
    case 'bar':
      return { columns: ['', L(o.valueLabel || ''), ...(o.items.some((i) => Number.isFinite(i.target)) ? [L(o.targetLabel || '')] : [])], rows: o.items.map((it) => [L(it.label), o.format(it.value), ...(Number.isFinite(it.target) ? [o.format(it.target)] : [])]) };
    case 'donut':
    case 'funnel':
      return { columns: ['', L(o.valueLabel || '')], rows: o.items.map((it) => [L(it.label), o.format(it.value)]) };
    case 'map':
      return { columns: ['', L(o.valueLabel || '')], rows: Object.keys(CZ_TILES).map((id) => [L(o.names[id]), Number.isFinite(o.values[id]) ? o.format(o.values[id]) : '—']) };
    case 'waterfall':
      return { columns: ['', L(o.deltaLabel || '')], rows: o.steps.map((s) => [L(s.label), s.total ? o.format(s.value) : (o.deltaFormat || o.format)(s.value)]) };
    case 'scatter':
      return { columns: ['', L(o.xLabel || 'X'), L(o.yLabel || 'Y')], rows: o.points.map((p) => [L(p.label), o.xFormat(p.x), o.yFormat(p.y)]) };
    case 'card':
      return { columns: ['', ''], rows: [[L(o.label || ''), o.value]] };
    case 'gauge':
      return { columns: ['', ''], rows: [[L(o.label || ''), o.format(o.value)], ...(Number.isFinite(o.target) ? [[L(o.targetLabel || ''), o.format(o.target)]] : [])] };
    default:
      return null;
  }
}

export const CHARTS = { card, line, column, bar, donut, map: czMap, waterfall, gauge, funnel, scatter, custom };
