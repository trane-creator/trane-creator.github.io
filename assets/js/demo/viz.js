// Sdílené prvky interaktivních ukázek: přepínače, KPI, grafy, tabulky a ukázky kódu.
// Vše je čisté SVG/HTML bez knihoven. Texty se vkládají jako text, nikdy jako HTML.

import { el, svgEl, clamp, reducedMotion } from '../util.js';
import { ui, num, getLang } from '../i18n.js';

let uid = 0;
export const nextId = (prefix = 'dv') => `${prefix}${++uid}`;

/* ---------- přepínače a záložky ---------- */

export function segmented({ items, value, onChange, label, fk }) {
  const wrap = el('div', { class: 'seg seg-sm dv-seg', role: 'group', 'aria-label': label });
  for (const item of items) {
    const button = el('button', { type: 'button', 'aria-pressed': String(item.id === value), 'data-fk': fk ? `${fk}-${item.id}` : null }, item.label);
    button.addEventListener('click', () => {
      if (item.id !== value) onChange(item.id);
    });
    wrap.append(button);
  }
  return wrap;
}

export function tabs({ items, value, onChange, label }) {
  const list = el('div', { class: 'dv-tabs', role: 'tablist', 'aria-label': label });
  const buttons = items.map((item) => {
    const selected = item.id === value;
    const button = el('button', { type: 'button', role: 'tab', 'aria-selected': String(selected), tabindex: selected ? '0' : '-1' }, item.label);
    button.addEventListener('click', () => onChange(item.id));
    return button;
  });
  list.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const index = buttons.indexOf(document.activeElement);
    if (index < 0) return;
    e.preventDefault();
    let next = index;
    if (e.key === 'ArrowLeft') next = (index - 1 + buttons.length) % buttons.length;
    if (e.key === 'ArrowRight') next = (index + 1) % buttons.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = buttons.length - 1;
    onChange(items[next].id, true);
  });
  list.append(...buttons);
  return list;
}

/** Obal pro jednu vizualizaci: nadpis, volitelný popisek a obsah. */
export function panel({ title, note, cls = '', actions }, ...children) {
  return el(
    'section',
    { class: `dv-panel ${cls}`.trim() },
    el('header', { class: 'dv-panel-head' }, el('h5', { class: 'dv-panel-title' }, title), note ? el('span', { class: 'dv-panel-note' }, note) : null, actions || null),
    ...children
  );
}

/* ---------- KPI ---------- */

/** dir: 'up' | 'down' | 'flat' (směr změny), tone: 'good' | 'bad' | 'neutral' (zda je změna dobrá). */
export function kpi({ label, value, unit, deltaText, dir = 'flat', tone = 'neutral', note, sub, code }) {
  const arrow = dir === 'up' ? '▲' : dir === 'down' ? '▼' : '■';
  return el(
    'div',
    { class: 'dv-kpi' },
    el('p', { class: 'dv-kpi-label' }, label),
    el('p', { class: 'dv-kpi-value' }, value, unit ? el('span', { class: 'dv-kpi-unit' }, unit) : null),
    deltaText
      ? el('p', { class: `dv-kpi-delta is-${tone}` }, el('span', { 'aria-hidden': 'true' }, arrow), deltaText, note ? el('small', {}, note) : null)
      : null,
    sub ? el('p', { class: 'dv-kpi-sub' }, sub) : null,
    code ? el('code', { class: 'dv-kpi-code' }, code) : null
  );
}

/* ---------- pruhy (HTML) ---------- */

/**
 * Vodorovné pruhy. items: [{ id, label, value, display, extra, tone }]
 * selected = id vybrané položky (ostatní se ztlumí), onSelect(id) = klik.
 * diverging = kladné doprava, záporné doleva od nuly.
 */
export function barList({ items, selected = null, onSelect, ariaLabel, diverging = false, max, unitNote, fk }) {
  const list = el('div', { class: `dv-bars${diverging ? ' is-diverging' : ''}`, role: onSelect ? 'group' : 'list', 'aria-label': ariaLabel });
  const scale = max ?? Math.max(1e-9, ...items.map((item) => Math.abs(item.value)));
  for (const item of items) {
    const isSelected = selected !== null && selected === item.id;
    const isDim = selected !== null && !isSelected;
    const pctWidth = clamp((Math.abs(item.value) / scale) * (diverging ? 50 : 100), 0, diverging ? 50 : 100);
    const fill = el('span', { class: `dv-fill tone-${item.tone || 'main'}${item.value < 0 ? ' is-neg' : ''}` });
    fill.style.width = `${pctWidth}%`;
    const track = el('span', { class: 'dv-track', 'aria-hidden': 'true' }, fill);
    const valueNode = el('span', { class: 'dv-val' }, item.display ?? num(item.value, 1), item.extra ? el('small', { class: `dv-extra is-${item.extraTone || 'neutral'}` }, item.extra) : null);
    const cls = `dv-bar${isSelected ? ' is-selected' : ''}${isDim ? ' is-dim' : ''}`;
    let row;
    if (onSelect) {
      row = el('button', { type: 'button', class: cls, 'aria-pressed': String(isSelected), 'data-fk': fk ? `${fk}-${item.id}` : null }, el('span', { class: 'dv-lab' }, item.label), track, valueNode);
      row.addEventListener('click', () => onSelect(item.id));
    } else {
      row = el('div', { class: cls, role: 'listitem' }, el('span', { class: 'dv-lab' }, item.label), track, valueNode);
    }
    list.append(row);
  }
  if (unitNote) list.append(el('p', { class: 'dv-unit-note' }, unitNote));
  return list;
}

/* ---------- osy a pomocné výpočty ---------- */

function niceStep(range, count) {
  const raw = range / Math.max(1, count);
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  const unit = raw / power;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
  return nice * power;
}

export function niceDomain(min, max, count = 4) {
  if (min === max) max = min + 1;
  const step = niceStep(max - min, count);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return { lo, hi, ticks };
}

/** Hladká křivka bez přestřelení (monotónní kubická interpolace). */
export function monotonePath(points) {
  const n = points.length;
  if (n < 2) return '';
  if (n === 2) return `M${points[0].x},${points[0].y}L${points[1].x},${points[1].y}`;
  const dx = [];
  const slope = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(points[i + 1].x - points[i].x);
    slope.push((points[i + 1].y - points[i].y) / dx[i]);
  }
  const t = [slope[0]];
  for (let i = 1; i < n - 1; i++) t.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
  t.push(slope[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / slope[i];
    const b = t[i + 1] / slope[i];
    const h = a * a + b * b;
    if (h > 9) {
      const k = 3 / Math.sqrt(h);
      t[i] = k * a * slope[i];
      t[i + 1] = k * b * slope[i];
    }
  }
  let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const h = dx[i] / 3;
    d += `C${(p0.x + h).toFixed(1)},${(p0.y + t[i] * h).toFixed(1)} ${(p1.x - h).toFixed(1)},${(p1.y - t[i + 1] * h).toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  }
  return d;
}

/** Sloupec se zaoblením 4 px na konci dat (u nuly zůstává rovný). */
function columnPath(x, w, y0, y1) {
  const h = Math.abs(y1 - y0);
  const r = Math.min(4, w / 2, h);
  if (h < 0.5) return `M${x},${y0}h${w}`;
  if (y1 < y0) {
    return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
  }
  return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
}

/* ---------- společný základ grafů: SVG + tooltip + změna velikosti ---------- */

function chartBase(host, ariaLabel) {
  host.classList.add('dv-chart');
  host.tabIndex = 0;
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', ariaLabel || '');
  const svg = svgEl('svg', { 'aria-hidden': 'true', focusable: 'false' }, host);
  const tip = el('div', { class: 'dv-tip', 'aria-hidden': 'true' });
  host.append(tip);
  return { svg, tip };
}

function placeTip(host, tip, x, y) {
  const w = host.clientWidth;
  const half = (tip.offsetWidth || 160) / 2;
  tip.style.left = `${clamp(x, half + 2, w - half - 2)}px`;
  tip.style.top = `${y}px`;
  tip.classList.toggle('is-below', y < 64);
}

function fillTip(tip, head, rows) {
  tip.replaceChildren(
    el('p', { class: 'tip-head' }, head),
    ...rows.map((r) => el('p', { class: 'tip-row' }, r.key ? el('span', { class: `key ${r.key}` }) : null, el('strong', {}, r.value), r.label))
  );
}

function observe(host, draw) {
  let lastWidth = 0;
  const ro = new ResizeObserver(() => {
    const width = host.clientWidth;
    if (Math.abs(width - lastWidth) < 1) return;
    lastWidth = width;
    draw();
  });
  ro.observe(host);
  return () => ro.disconnect();
}

/* ---------- spojnicový graf (měsíce) ---------- */

/**
 * opts: { labels, series: [{ id, name, values, kind: 'main'|'plan'|'prev' }], format(v), tick(v),
 *         domain: [min, max] | null, target: { value, label } | null, selected, onSelect(index), ariaLabel, longLabels }
 */
export function lineChart(host, opts) {
  const { svg, tip } = chartBase(host, opts.ariaLabel);
  let focus = null;
  let geom = null;

  function draw() {
    const w = host.clientWidth;
    const h = host.clientHeight || 220;
    if (!w) return;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.replaceChildren();
    const values = opts.series.flatMap((s) => s.values.filter((v) => v !== null && v !== undefined));
    if (opts.target) values.push(opts.target.value);
    const lo0 = opts.domain ? opts.domain[0] : 0;
    const hi0 = opts.domain ? opts.domain[1] : Math.max(...values) * 1.08;
    const { lo, hi, ticks } = niceDomain(Math.min(lo0, ...values), Math.max(hi0, ...values), h < 200 ? 3 : 4);
    const tickText = opts.tick || ((v) => num(v, 0));
    const left = 10 + Math.max(...ticks.map((t) => tickText(t).length)) * 6.6;
    const m = { t: 14, r: opts.target ? 14 : 10, b: 24, l: left };
    const iw = w - m.l - m.r;
    const ih = h - m.t - m.b;
    const n = opts.labels.length;
    const x = (i) => m.l + (n === 1 ? iw / 2 : (i * iw) / (n - 1));
    const y = (v) => m.t + ih - ((v - lo) / (hi - lo || 1)) * ih;
    geom = { x, y, m, iw, ih, n };

    for (const t of ticks) {
      svgEl('line', { x1: m.l, x2: m.l + iw, y1: y(t), y2: y(t), class: t === lo ? 'c-axis' : 'c-grid' }, svg);
      const label = svgEl('text', { x: m.l - 8, y: y(t) + 3.5, 'text-anchor': 'end', class: 'c-tick' }, svg);
      label.textContent = tickText(t);
    }
    const step = iw / Math.max(1, n - 1) < 30 ? 2 : 1;
    opts.labels.forEach((lab, i) => {
      if (i % step !== 0 && i !== n - 1) return;
      const t = svgEl('text', { x: x(i), y: h - 6, 'text-anchor': 'middle', class: 'c-tick' }, svg);
      t.textContent = lab;
    });

    if (opts.target) {
      const ty = y(opts.target.value);
      svgEl('line', { x1: m.l, x2: m.l + iw, y1: ty, y2: ty, class: 'c-ref' }, svg);
      const tl = svgEl('text', { x: m.l + iw, y: ty - 6, 'text-anchor': 'end', class: 'c-ref-label' }, svg);
      tl.textContent = opts.target.label;
    }

    if (opts.selected !== null && opts.selected !== undefined) {
      const bw = Math.max(14, iw / Math.max(1, n - 1) * 0.7);
      svgEl('rect', { x: x(opts.selected) - bw / 2, y: m.t, width: bw, height: ih, rx: 6, class: 'dv-sel-band' }, svg);
    }

    // pořadí: loni → plán → hlavní řada (nahoře)
    const order = { prev: 0, plan: 1, main: 2 };
    [...opts.series].sort((a, b) => order[a.kind] - order[b.kind]).forEach((s) => {
      const pts = s.values.map((v, i) => (v === null || v === undefined ? null : { x: x(i), y: y(v) })).filter(Boolean);
      if (!pts.length) return;
      if (s.kind === 'main') {
        const gid = nextId('ga');
        const defs = svgEl('defs', {}, svg);
        const grad = svgEl('linearGradient', { id: gid, x1: 0, x2: 0, y1: 0, y2: 1 }, defs);
        svgEl('stop', { offset: '0', class: 'c-stop-a' }, grad);
        svgEl('stop', { offset: '1', class: 'c-stop-b' }, grad);
        const line = monotonePath(pts);
        svgEl('path', { d: `${line}L${pts[pts.length - 1].x},${y(lo)}L${pts[0].x},${y(lo)}Z`, fill: `url(#${gid})` }, svg);
        svgEl('path', { d: line, class: 'c-line' }, svg);
      } else {
        svgEl('path', { d: monotonePath(pts), class: s.kind === 'plan' ? 'dv-line-plan' : 'dv-line-prev' }, svg);
      }
    });

    const main = opts.series.find((s) => s.kind === 'main');
    if (main && opts.selected !== null && opts.selected !== undefined && main.values[opts.selected] !== null) {
      svgEl('circle', { cx: x(opts.selected), cy: y(main.values[opts.selected]), r: 5, class: 'c-hl' }, svg);
    }
    if (main) {
      let lastIndex = main.values.length - 1;
      while (lastIndex >= 0 && (main.values[lastIndex] === null || main.values[lastIndex] === undefined)) lastIndex--;
      if (lastIndex >= 0) svgEl('circle', { cx: x(lastIndex), cy: y(main.values[lastIndex]), r: 4, class: 'c-end' }, svg);
    }

    geom.cross = svgEl('line', { x1: 0, x2: 0, y1: m.t, y2: m.t + ih, class: 'c-cross' }, svg);
    geom.dot = svgEl('circle', { cx: 0, cy: 0, r: 4.5, class: 'c-focus' }, svg);
    if (focus !== null) showAt(focus);
  }

  function showAt(i) {
    if (!geom) return;
    focus = clamp(i, 0, geom.n - 1);
    const main = opts.series.find((s) => s.kind === 'main') || opts.series[0];
    const cx = geom.x(focus);
    const v = main.values[focus];
    geom.cross.setAttribute('x1', cx);
    geom.cross.setAttribute('x2', cx);
    if (v !== null && v !== undefined) {
      geom.dot.setAttribute('cx', cx);
      geom.dot.setAttribute('cy', geom.y(v));
    }
    const keyFor = { main: '', plan: 'key-ref', prev: 'key-prev' };
    fillTip(
      tip,
      (opts.longLabels || opts.labels)[focus],
      opts.series
        .filter((s) => s.values[focus] !== null && s.values[focus] !== undefined)
        .map((s) => ({ key: keyFor[s.kind], value: opts.format(s.values[focus]), label: s.name }))
    );
    host.classList.add('is-active');
    placeTip(host, tip, cx, (v !== null && v !== undefined ? geom.y(v) : geom.m.t) - 4);
  }

  function hide() {
    host.classList.remove('is-active');
  }

  function indexFromEvent(e) {
    const rect = host.getBoundingClientRect();
    const px = e.clientX - rect.left;
    return Math.round(((px - geom.m.l) / geom.iw) * (geom.n - 1));
  }

  host.addEventListener('pointermove', (e) => {
    if (!geom) return;
    showAt(indexFromEvent(e));
  });
  host.addEventListener('pointerleave', hide);
  host.addEventListener('click', (e) => {
    if (!geom || !opts.onSelect) return;
    opts.onSelect(clamp(indexFromEvent(e), 0, geom.n - 1));
  });
  host.addEventListener('keydown', (e) => {
    if (!geom) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      showAt((focus ?? (e.key === 'ArrowRight' ? -1 : geom.n)) + (e.key === 'ArrowRight' ? 1 : -1));
    } else if ((e.key === 'Enter' || e.key === ' ') && opts.onSelect && focus !== null) {
      e.preventDefault();
      opts.onSelect(focus);
    } else if (e.key === 'Escape') {
      hide();
    }
  });
  host.addEventListener('blur', hide);

  const stop = observe(host, draw);
  draw();
  return {
    update(next) {
      Object.assign(opts, next);
      draw();
    },
    destroy: stop,
  };
}

/* ---------- sloupcový graf (i se zápornými hodnotami) ---------- */

/** opts: { labels, longLabels, values, format, tick, selected, onSelect, tone(v,i) → 'main'|'good'|'bad'|'muted', ariaLabel } */
export function columnChart(host, opts) {
  const { svg, tip } = chartBase(host, opts.ariaLabel);
  let geom = null;
  let focus = null;

  function draw() {
    const w = host.clientWidth;
    const h = host.clientHeight || 200;
    if (!w) return;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.replaceChildren();
    const vals = opts.values;
    const { lo, hi, ticks } = niceDomain(Math.min(0, ...vals), Math.max(0, ...vals), 3);
    const tickText = opts.tick || ((v) => num(v, 1));
    const m = { t: 18, r: 8, b: 24, l: 10 + Math.max(...ticks.map((t) => tickText(t).length)) * 6.6 };
    const iw = w - m.l - m.r;
    const ih = h - m.t - m.b;
    const n = vals.length;
    const band = iw / n;
    const bw = Math.max(6, Math.min(34, band * 0.62));
    const y = (v) => m.t + ih - ((v - lo) / (hi - lo || 1)) * ih;
    const labelEvery = band > 26 ? 1 : band > 13 ? 2 : 3; // v úzkém grafu každý druhý/třetí popisek
    geom = { band, m, n, y, iw };
    for (const t of ticks) {
      svgEl('line', { x1: m.l, x2: m.l + iw, y1: y(t), y2: y(t), class: t === 0 ? 'c-axis' : 'c-grid' }, svg);
      const label = svgEl('text', { x: m.l - 8, y: y(t) + 3.5, 'text-anchor': 'end', class: 'c-tick' }, svg);
      label.textContent = tickText(t);
    }
    vals.forEach((v, i) => {
      const cx = m.l + band * i + band / 2;
      const tone = opts.tone ? opts.tone(v, i) : 'main';
      const dim = opts.selected !== null && opts.selected !== undefined && opts.selected !== i;
      svgEl('path', { d: columnPath(cx - bw / 2, bw, y(0), y(v)), class: `dv-col tone-${tone}${dim ? ' is-dim' : ''}` }, svg);
      if (n <= 14 && i % labelEvery === 0) {
        const t = svgEl('text', { x: cx, y: h - 6, 'text-anchor': 'middle', class: 'c-tick' }, svg);
        t.textContent = opts.labels[i];
      }
    });
    geom.hover = svgEl('rect', { x: 0, y: m.t, width: band, height: ih, rx: 6, class: 'dv-hover-band' }, svg);
    if (focus !== null) showAt(focus);
  }

  function showAt(i) {
    if (!geom) return;
    focus = clamp(i, 0, geom.n - 1);
    const cx = geom.m.l + geom.band * focus + geom.band / 2;
    geom.hover.setAttribute('x', geom.m.l + geom.band * focus);
    fillTip(tip, (opts.longLabels || opts.labels)[focus], [{ value: opts.format(opts.values[focus]), label: opts.seriesName || '' }]);
    host.classList.add('is-active');
    placeTip(host, tip, cx, Math.min(geom.y(opts.values[focus]), geom.y(0)) - 4);
  }
  const indexFromEvent = (e) => Math.floor((e.clientX - host.getBoundingClientRect().left - geom.m.l) / geom.band);
  host.addEventListener('pointermove', (e) => geom && showAt(indexFromEvent(e)));
  host.addEventListener('pointerleave', () => host.classList.remove('is-active'));
  host.addEventListener('blur', () => host.classList.remove('is-active'));
  host.addEventListener('click', (e) => {
    if (!geom || !opts.onSelect) return;
    const i = indexFromEvent(e);
    if (i >= 0 && i < geom.n) opts.onSelect(i);
  });
  host.addEventListener('keydown', (e) => {
    if (!geom) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      showAt((focus ?? (e.key === 'ArrowRight' ? -1 : geom.n)) + (e.key === 'ArrowRight' ? 1 : -1));
    } else if ((e.key === 'Enter' || e.key === ' ') && opts.onSelect && focus !== null) {
      e.preventDefault();
      opts.onSelect(focus);
    }
  });
  const stop = observe(host, draw);
  draw();
  return {
    update(next) {
      Object.assign(opts, next);
      draw();
    },
    destroy: stop,
  };
}

/* ---------- vodopádový graf odchylek (osa začíná na nule = plán) ---------- */

/** opts: { steps: [{ id, label, value, total?: true }], format, tick, selected, onSelect(id), good(v) → bool, ariaLabel, totalLabel } */
export function waterfall(host, opts) {
  const { svg, tip } = chartBase(host, opts.ariaLabel);
  let geom = null;
  let focus = null;

  function draw() {
    const w = host.clientWidth;
    const h = host.clientHeight || 240;
    if (!w) return;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.replaceChildren();
    let run = 0;
    const bars = opts.steps.map((s) => {
      if (s.total) return { ...s, from: 0, to: s.value };
      const from = run;
      run += s.value;
      return { ...s, from, to: run };
    });
    const ext = bars.flatMap((b) => [b.from, b.to]);
    const { lo, hi, ticks } = niceDomain(Math.min(0, ...ext), Math.max(0, ...ext), 4);
    const tickText = opts.tick || ((v) => num(v, 1));
    const m = { t: 22, r: 8, b: 34, l: 10 + Math.max(...ticks.map((t) => tickText(t).length)) * 6.6 };
    const iw = w - m.l - m.r;
    const ih = h - m.t - m.b;
    const n = bars.length;
    const band = iw / n;
    const bw = Math.max(10, Math.min(56, band * 0.58));
    const y = (v) => m.t + ih - ((v - lo) / (hi - lo || 1)) * ih;
    geom = { bars, band, m, y, n };
    for (const t of ticks) {
      svgEl('line', { x1: m.l, x2: m.l + iw, y1: y(t), y2: y(t), class: t === 0 ? 'c-axis' : 'c-grid' }, svg);
      const label = svgEl('text', { x: m.l - 8, y: y(t) + 3.5, 'text-anchor': 'end', class: 'c-tick' }, svg);
      label.textContent = tickText(t);
    }
    bars.forEach((b, i) => {
      const x0 = m.l + band * i + (band - bw) / 2;
      const top = Math.min(y(b.from), y(b.to));
      const height = Math.max(1.5, Math.abs(y(b.to) - y(b.from)));
      const tone = b.total ? 'total' : opts.good(b.value) ? 'good' : 'bad';
      const dim = opts.selected !== null && opts.selected !== undefined && opts.selected !== b.id && !b.total;
      svgEl('rect', { x: x0, y: top, width: bw, height, rx: 3, class: `dv-wf tone-${tone}${dim ? ' is-dim' : ''}` }, svg);
      if (i < n - 1 && !bars[i + 1].total) {
        svgEl('line', { x1: x0 + bw, x2: x0 + band, y1: y(b.to), y2: y(b.to), class: 'dv-wf-link' }, svg);
      }
      const vl = svgEl('text', { x: x0 + bw / 2, y: b.value >= 0 ? top - 6 : top + height + 13, 'text-anchor': 'middle', class: 'dv-wf-val' }, svg);
      vl.textContent = (b.value > 0 ? '+' : '') + opts.format(b.value);
      const lab = svgEl('text', { x: x0 + bw / 2, y: h - 16, 'text-anchor': 'middle', class: `c-tick${b.total ? ' is-strong' : ''}` }, svg);
      lab.textContent = shorten(b.label, Math.max(6, Math.floor(band / 6.4)));
    });
    geom.hover = svgEl('rect', { x: 0, y: m.t, width: band, height: ih, rx: 8, class: 'dv-hover-band' }, svg);
    if (focus !== null) showAt(focus);
  }

  function showAt(i) {
    if (!geom) return;
    focus = clamp(i, 0, geom.n - 1);
    const b = geom.bars[focus];
    geom.hover.setAttribute('x', geom.m.l + geom.band * focus);
    fillTip(tip, b.label, [{ value: (b.value > 0 ? '+' : '') + opts.format(b.value), label: b.total ? opts.totalLabel || '' : opts.deltaLabel || '' }]);
    host.classList.add('is-active');
    placeTip(host, tip, geom.m.l + geom.band * focus + geom.band / 2, Math.min(geom.y(b.from), geom.y(b.to)) - 4);
  }
  const indexFromEvent = (e) => Math.floor((e.clientX - host.getBoundingClientRect().left - geom.m.l) / geom.band);
  host.addEventListener('pointermove', (e) => geom && showAt(indexFromEvent(e)));
  host.addEventListener('pointerleave', () => host.classList.remove('is-active'));
  host.addEventListener('blur', () => host.classList.remove('is-active'));
  host.addEventListener('click', (e) => {
    if (!geom || !opts.onSelect) return;
    const i = indexFromEvent(e);
    const b = geom.bars[i];
    if (b && !b.total) opts.onSelect(b.id);
  });
  host.addEventListener('keydown', (e) => {
    if (!geom) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      showAt((focus ?? (e.key === 'ArrowRight' ? -1 : geom.n)) + (e.key === 'ArrowRight' ? 1 : -1));
    } else if ((e.key === 'Enter' || e.key === ' ') && opts.onSelect && focus !== null && !geom.bars[focus].total) {
      e.preventDefault();
      opts.onSelect(geom.bars[focus].id);
    }
  });
  const stop = observe(host, draw);
  draw();
  return {
    update(next) {
      Object.assign(opts, next);
      draw();
    },
    destroy: stop,
  };
}

function shorten(text, max) {
  return text.length > max ? `${text.slice(0, Math.max(1, max - 1))}…` : text;
}

/* ---------- legenda ---------- */

export function legend(items) {
  return el(
    'ul',
    { class: 'legend dv-legend' },
    ...items.map((item) => el('li', {}, el('span', { class: `key ${item.key || ''}`, 'aria-hidden': 'true' }), item.label))
  );
}

/* ---------- ukázka kódu se zvýrazněním syntaxe ---------- */

const KEYWORDS = {
  dax: /^(VAR|RETURN|EVALUATE|DEFINE|MEASURE|ORDER|BY|ASC|DESC|TRUE|FALSE|IN|NOT|AND|OR)$/,
  sql: /^(SELECT|FROM|WHERE|JOIN|LEFT|INNER|ON|GROUP|BY|ORDER|AS|CREATE|OR|ALTER|VIEW|WITH|CASE|WHEN|THEN|ELSE|END|AND|IS|NULL|NOT|INSERT|INTO|MERGE|USING|MATCHED|UPDATE|SET|VALUES|DATE|DECIMAL|INT)$/i,
  qlik: /^(LOAD|SQL|SELECT|FROM|WHERE|STORE|INTO|MAPPING|CONCATENATE|NOT|AS|LET|SET|RESIDENT|DROP|TABLE|LEFT|JOIN|KEEP|AND|OR|QVD)$/i,
};

export function codeBlock(code, lang = 'dax') {
  const pre = el('pre', { class: `dv-code lang-${lang}`, tabindex: '0' });
  const out = el('code');
  const re = /(\/\/[^\n]*|--[^\n]*)|('(?:[^'\n])*'|"(?:[^"\n])*")|(\[[^\]\n]*\])|(\$\([^)\n]*\))|(\b\d+(?:[.,]\d+)?\b)|([A-Za-zÁ-ž_][\wÁ-ž.]*)(?=\s*\()|([A-Za-zÁ-ž_][\wÁ-ž]*)/g;
  let last = 0;
  let match;
  while ((match = re.exec(code))) {
    if (match.index > last) out.append(document.createTextNode(code.slice(last, match.index)));
    const [text, comment, str, ref, variable, number, fn, word] = match;
    let cls = '';
    if (comment) cls = 'com';
    else if (str) cls = lang === 'dax' && str.startsWith("'") ? 'tbl' : 'str';
    else if (ref) cls = 'ref';
    else if (variable) cls = 'var';
    else if (number) cls = 'num';
    else if (fn) cls = KEYWORDS[lang] && KEYWORDS[lang].test(fn) ? 'kw' : 'fn';
    else if (word && KEYWORDS[lang] && KEYWORDS[lang].test(word)) cls = 'kw';
    out.append(cls ? el('span', { class: `tk-${cls}` }, text) : document.createTextNode(text));
    last = match.index + text.length;
  }
  if (last < code.length) out.append(document.createTextNode(code.slice(last)));
  pre.append(out);
  return pre;
}

/* ---------- formát peněz ---------- */

const MONEY_UNITS = { cs: { m: 'mil. Kč', k: 'tis. Kč' }, en: { m: 'CZK M', k: 'CZK k' } };

/** Částka v mil. Kč → { value, unit } (pod 1 mil. přepne na tisíce). */
export function moneyParts(v, decimals) {
  const u = MONEY_UNITS[getLang()];
  const a = Math.abs(v);
  if (a >= 1 || a === 0) return { value: num(v, decimals ?? 1), unit: u.m };
  return { value: num(v * 1000, 0), unit: u.k };
}
export function money(v, decimals) {
  const p = moneyParts(v, decimals);
  return `${p.value} ${p.unit}`;
}

/** Zachová fokus klávesnice po překreslení (prvky mají atribut data-fk). */
export function keepFocus(root, render) {
  const active = document.activeElement;
  const key = active && root.contains(active) ? active.getAttribute('data-fk') : null;
  render();
  if (key) {
    const next = root.querySelector(`[data-fk="${CSS.escape(key)}"]`);
    if (next) next.focus({ preventScroll: true });
  }
}

/* ---------- drobnosti ---------- */

export const monthsShort = () => ui().months;
export const monthsLong = () => ui().monthsLong;

/** Plynulé „psaní“ textu (pro odpovědi agenta). Respektuje omezení pohybu. */
export function typeText(node, text, { speed = 14, onDone } = {}) {
  if (reducedMotion()) {
    node.textContent = text;
    if (onDone) onDone();
    return () => {};
  }
  let i = 0;
  let stopped = false;
  const step = () => {
    if (stopped) return;
    i = Math.min(text.length, i + Math.max(1, Math.round(text.length / 60)));
    node.textContent = text.slice(0, i);
    if (i < text.length) setTimeout(step, speed);
    else if (onDone) onDone();
  };
  step();
  return () => {
    stopped = true;
  };
}
