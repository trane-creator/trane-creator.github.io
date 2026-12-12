// Ukázkový dashboard v úvodu stránky.
// Data jsou ILUSTRAČNÍ (na stránce je to tak i označeno) – slouží jen jako ukázka práce s vizualizací.

import { qs, qsa, clamp, lerp, tween, easeInOutCubic, easeOutCubic, svgEl, el, reducedMotion } from './util.js';
import { ui, num, signed, pct } from './i18n.js';

const sum = (a) => a.reduce((s, v) => s + v, 0);
const avg = (a) => sum(a) / a.length;
const last = (a) => a[a.length - 1];

const DATA = {
  2025: {
    revenue: [8.2, 7.9, 8.8, 9.1, 9.6, 9.3, 8.7, 9.0, 10.2, 10.8, 11.4, 12.6], // mil. Kč / měsíc
    target: 9.5,
    margin: [29.1, 29.4, 29.0, 29.6, 29.9, 30.1, 29.5, 29.7, 30.0, 30.2, 30.1, 30.4], // %
    customers: [3610, 3640, 3655, 3690, 3720, 3740, 3760, 3790, 3830, 3870, 3905, 3940],
    mix: [41, 44, 15], // podíl kanálů v %
    prev: { revenue: 104.3, margin: 29.2, customers: 3580 }, // hodnoty za rok 2024
  },
  2026: {
    revenue: [9.4, 9.1, 10.3, 10.9, 11.2, 11.8, 11.1, 11.6, 13.9, 14.6, 15.2, 16.8],
    target: 12,
    margin: [30.6, 30.9, 31.0, 31.2, 31.4, 31.5, 31.3, 31.7, 32.0, 32.2, 32.3, 32.6],
    customers: [3990, 4050, 4110, 4190, 4260, 4330, 4390, 4450, 4570, 4660, 4740, 4812],
    mix: [46, 38, 16],
  },
};
DATA[2026].prev = {
  revenue: sum(DATA[2025].revenue),
  margin: avg(DATA[2025].margin),
  customers: last(DATA[2025].customers),
};

const YMAX = 20;
const TICKS = [0, 5, 10, 15, 20];

const kpiTotals = (year) => {
  const d = DATA[year];
  return { revenue: sum(d.revenue), margin: avg(d.margin), customers: last(d.customers) };
};

/** Měsíc s největším meziměsíčním růstem (index a růst). */
function biggestJump(values) {
  let best = 1;
  for (let i = 2; i < values.length; i++) {
    if (values[i] / values[i - 1] > values[best] / values[best - 1]) best = i;
  }
  return { index: best, growth: values[best] / values[best - 1] - 1 };
}

/** Hladká křivka bez „přestřelení“ (monotónní kubická interpolace). */
function monotonePath(pts) {
  const n = pts.length;
  if (n < 2) return '';
  const dx = [];
  const m = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1].x - pts[i].x);
    m.push((pts[i + 1].y - pts[i].y) / dx[i]);
  }
  const t = [m[0]];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) t.push(0);
    else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      t.push((w1 + w2) / (w1 / m[i - 1] + w2 / m[i]));
    }
  }
  t.push(m[n - 2]);
  const f = (v) => Math.round(v * 100) / 100;
  let d = `M${f(pts[0].x)},${f(pts[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${f(pts[i].x + h)},${f(pts[i].y + h * t[i])} ${f(pts[i + 1].x - h)},${f(pts[i + 1].y - h * t[i + 1])} ${f(pts[i + 1].x)},${f(pts[i + 1].y)}`;
  }
  return d;
}

/* ---------- Spojnicový graf s plochou, cílem a interaktivním křížem ---------- */
function createChart(root) {
  const uid = `hc${Math.random().toString(36).slice(2, 8)}`;
  const svg = svgEl('svg', { 'aria-hidden': 'true', focusable: 'false' }, root);
  const defs = svgEl('defs', {}, svg);
  const grad = svgEl('linearGradient', { id: `${uid}g`, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  svgEl('stop', { offset: '0', class: 'c-stop-a' }, grad);
  svgEl('stop', { offset: '1', class: 'c-stop-b' }, grad);
  const clip = svgEl('clipPath', { id: `${uid}c` }, defs);
  const clipRect = svgEl('rect', { x: 0, y: -20, width: 0, height: 0 }, clip);

  const gGrid = svgEl('g', {}, svg);
  const gTicks = svgEl('g', {}, svg);
  const ref = svgEl('line', { class: 'c-ref' }, svg);
  const plot = svgEl('g', { 'clip-path': `url(#${uid}c)` }, svg);
  const area = svgEl('path', { class: 'c-area', fill: `url(#${uid}g)` }, plot);
  const line = svgEl('path', { class: 'c-line' }, plot);
  const halo = svgEl('circle', { class: 'c-hl-halo', r: 10 }, plot);
  const hl = svgEl('circle', { class: 'c-hl', r: 5 }, plot);
  const anno = svgEl('text', { class: 'c-anno', 'text-anchor': 'end' }, plot);
  const end = svgEl('circle', { class: 'c-end', r: 4 }, plot);
  const endLabel = svgEl('text', { class: 'c-end-label', 'dominant-baseline': 'middle' }, plot);
  const refLabel = svgEl('text', { class: 'c-ref-label', 'dominant-baseline': 'middle' }, svg);
  const cross = svgEl('line', { class: 'c-cross' }, svg);
  const focus = svgEl('circle', { class: 'c-focus', r: 4.5 }, svg);
  const tip = el('div', { class: 'tip', 'aria-hidden': 'true' });
  root.append(tip);

  const M = { t: 18, r: 64, b: 24, l: 30 };
  let W = 0;
  let H = 0;
  let pw = 0;
  let ph = 0;
  let revealed = 0;
  let state = null;
  let active = -1;
  let hideTimer = 0;

  const xAt = (i) => M.l + (i * pw) / 11;
  const yAt = (v) => M.t + (1 - v / YMAX) * ph;

  function layout() {
    W = root.clientWidth;
    H = root.clientHeight;
    if (!W || !H) return;
    pw = W - M.l - M.r;
    ph = H - M.t - M.b;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    clipRect.setAttribute('height', H + 40);
    clipRect.setAttribute('width', W * revealed);

    gGrid.replaceChildren();
    gTicks.replaceChildren();
    for (const t of TICKS) {
      const y = Math.round(yAt(t)) + 0.5;
      svgEl('line', { class: t === 0 ? 'c-axis' : 'c-grid', x1: M.l, x2: W - M.r, y1: y, y2: y }, gGrid);
      const label = svgEl('text', { class: 'c-tick', x: M.l - 8, y, 'text-anchor': 'end', 'dominant-baseline': 'middle' }, gTicks);
      label.textContent = num(t);
    }
    const months = ui().months;
    const every = pw / 11 < 30 ? 2 : 1;
    months.forEach((m, i) => {
      if (i % every) return;
      const label = svgEl('text', { class: 'c-tick', x: xAt(i), y: H - 5, 'text-anchor': 'middle' }, gTicks);
      label.textContent = m;
    });
    if (state) draw(state);
  }

  function draw(s) {
    state = s;
    if (!W) return;
    const pts = s.values.map((v, i) => ({ x: xAt(i), y: yAt(v) }));
    const d = monotonePath(pts);
    line.setAttribute('d', d);
    area.setAttribute('d', `${d}L${pts[11].x},${yAt(0)}L${pts[0].x},${yAt(0)}Z`);

    const ry = yAt(s.target);
    ref.setAttribute('x1', M.l);
    ref.setAttribute('x2', W - M.r);
    ref.setAttribute('y1', ry);
    ref.setAttribute('y2', ry);

    const e = pts[11];
    end.setAttribute('cx', e.x);
    end.setAttribute('cy', e.y);
    endLabel.setAttribute('x', e.x + 9);
    endLabel.setAttribute('y', e.y);
    endLabel.textContent = num(s.values[11], 1);

    let labelY = ry;
    if (Math.abs(labelY - e.y) < 15) labelY = e.y + (labelY >= e.y ? 15 : -15);
    refLabel.setAttribute('x', W - M.r + 9);
    refLabel.setAttribute('y', labelY);
    refLabel.textContent = `${ui().target} ${num(s.targetFinal, Number.isInteger(s.targetFinal) ? 0 : 1)}`;

    const h = pts[s.hlIndex];
    for (const c of [hl, halo]) {
      c.setAttribute('cx', h.x);
      c.setAttribute('cy', h.y);
    }
    anno.setAttribute('x', h.x - 10);
    anno.setAttribute('y', h.y - 9);
    anno.textContent = s.hlLabel;

    if (active >= 0) showAt(active);
  }

  function showAt(i) {
    if (!state || !W) return;
    active = i;
    root.classList.add('is-active');
    const x = xAt(i);
    const y = yAt(state.values[i]);
    cross.setAttribute('x1', x);
    cross.setAttribute('x2', x);
    cross.setAttribute('y1', M.t - 6);
    cross.setAttribute('y2', H - M.b);
    focus.setAttribute('cx', x);
    focus.setAttribute('cy', y);

    const u = ui();
    tip.replaceChildren(
      el('p', { class: 'tip-head' }, `${u.monthsLong[i]} ${state.year}`),
      el('p', { class: 'tip-row' }, el('span', { class: 'key' }), el('strong', {}, num(state.values[i], 1)), `${u.revenue}, ${u.revenueUnit}`),
      el('p', { class: 'tip-row' }, el('span', { class: 'key key-ref' }), el('strong', {}, num(state.targetFinal, 1)), u.target)
    );
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    tip.style.left = `${clamp(x, tw / 2 + 2, W - tw / 2 - 2)}px`;
    tip.style.top = `${y}px`;
    tip.classList.toggle('is-below', y - th - 18 < -8);
  }

  function hide() {
    active = -1;
    root.classList.remove('is-active');
  }

  const indexFrom = (event) => {
    const r = root.getBoundingClientRect();
    return clamp(Math.round(((event.clientX - r.left - M.l) / pw) * 11), 0, 11);
  };

  root.addEventListener('pointermove', (e) => showAt(indexFrom(e)));
  root.addEventListener('pointerdown', (e) => {
    clearTimeout(hideTimer);
    showAt(indexFrom(e));
  });
  root.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  root.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse') return;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, 2400);
  });
  root.addEventListener('focus', () => showAt(active >= 0 ? active : 11));
  root.addEventListener('blur', hide);
  root.addEventListener('keydown', (e) => {
    const keys = { ArrowLeft: -1, ArrowRight: 1, Home: -12, End: 12 };
    if (e.key in keys) {
      e.preventDefault();
      showAt(clamp((active < 0 ? 11 : active) + keys[e.key], 0, 11));
    } else if (e.key === 'Escape') hide();
  });

  new ResizeObserver(() => layout()).observe(root);

  return {
    layout,
    draw,
    intro() {
      tween(1700, (t) => {
        revealed = t;
        clipRect.setAttribute('width', (W + 20) * t);
      }, { ease: easeInOutCubic });
    },
  };
}

/* ---------- Dashboard ---------- */
export function initDashboard() {
  const dash = qs('#dash');
  if (!dash) return;

  const chartRoot = qs('#heroChart', dash);
  const table = qs('#heroTable', dash);
  const insight = qs('#insightText');
  const segbar = qs('#segbar', dash);
  const legend = qs('#mixLegend', dash);
  const mixTip = el('div', { class: 'tip', 'aria-hidden': 'true' });
  qs('.mix', dash).append(mixTip);
  const yearButtons = qsa('[data-year]', dash);
  const kpis = {
    revenue: qs('[data-kpi="revenue"]', dash),
    margin: qs('[data-kpi="margin"]', dash),
    customers: qs('[data-kpi="customers"]', dash),
  };

  const chart = createChart(chartRoot);
  let year = 2026;
  let current = { values: DATA[year].revenue.map(() => 0), target: DATA[year].target };
  let kpiShown = { revenue: 0, margin: 0, customers: 0 };
  let stopTween = () => {};
  let introDone = false;

  function chartState(values, target) {
    const jump = biggestJump(DATA[year].revenue);
    return { values, target, targetFinal: DATA[year].target, hlIndex: jump.index, hlLabel: pct(jump.growth, 1), year };
  }

  function renderKpiValues() {
    const u = ui();
    const set = (node, value, unit) => {
      const target = qs('.kpi-value', node);
      target.replaceChildren(document.createTextNode(value));
      if (unit) target.append(el('span', { class: 'kpi-unit' }, unit));
    };
    set(kpis.revenue, num(kpiShown.revenue, 1), u.revenueUnit);
    set(kpis.margin, num(kpiShown.margin, 1), '%');
    set(kpis.customers, num(Math.round(kpiShown.customers), 0), '');
  }

  function renderDeltas() {
    const u = ui();
    const d = DATA[year];
    const totals = kpiTotals(year);
    const deltas = {
      revenue: pct(totals.revenue / d.prev.revenue - 1, 1),
      margin: `${signed(totals.margin - d.prev.margin, 1)} ${u.pp}`,
      customers: pct(totals.customers / d.prev.customers - 1, 1),
    };
    const raw = {
      revenue: totals.revenue - d.prev.revenue,
      margin: totals.margin - d.prev.margin,
      customers: totals.customers - d.prev.customers,
    };
    for (const key of Object.keys(kpis)) {
      const up = raw[key] >= 0;
      const node = qs('.kpi-delta', kpis[key]);
      node.classList.toggle('is-down', !up);
      node.replaceChildren(
        el('span', { 'aria-hidden': 'true' }, up ? '↑' : '↓'),
        el('span', {}, deltas[key]),
        el('small', {}, `${u.vs} ${year - 1}`)
      );
    }
  }

  function renderSparks() {
    const d = DATA[year];
    const series = { revenue: d.revenue, margin: d.margin, customers: d.customers };
    for (const key of Object.keys(kpis)) {
      const values = series[key];
      const svg = qs('.spark', kpis[key]);
      const min = Math.min(...values);
      const max = Math.max(...values);
      const pts = values.map((v, i) => [(i / (values.length - 1)) * 100, 21 - ((v - min) / (max - min || 1)) * 18]);
      svg.setAttribute('viewBox', '0 0 100 24');
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.replaceChildren();
      svgEl('path', { class: 'spark-line', d: `M${pts.map((p) => p.map((v) => v.toFixed(2)).join(',')).join('L')}`, 'vector-effect': 'non-scaling-stroke' }, svg);
      const [lx, ly] = pts[pts.length - 1];
      svgEl('path', { class: 'spark-dot', d: `M${lx.toFixed(2)},${ly.toFixed(2)}h0.01`, 'vector-effect': 'non-scaling-stroke' }, svg);
    }
  }

  function renderMix() {
    const u = ui();
    const mix = DATA[year].mix;
    const total = sum(mix);
    if (!segbar.children.length) {
      mix.forEach((_, i) => {
        const part = el('span', { class: `seg-part s${i + 1}`, tabindex: '0', role: 'img', 'data-i': i });
        const show = () => {
          const value = DATA[year].mix[i] / sum(DATA[year].mix);
          mixTip.replaceChildren(
            el('p', { class: 'tip-row' }, el('strong', {}, pct(value, 0, false)), ui().channels[i])
          );
          const r = part.getBoundingClientRect();
          const host = segbar.parentElement.getBoundingClientRect();
          mixTip.style.left = `${clamp(r.left - host.left + r.width / 2, 50, host.width - 50)}px`;
          mixTip.style.top = `${r.top - host.top}px`;
          mixTip.classList.add('is-on');
        };
        const hide = () => mixTip.classList.remove('is-on');
        part.addEventListener('pointerenter', show);
        part.addEventListener('pointerleave', hide);
        part.addEventListener('focus', show);
        part.addEventListener('blur', hide);
        segbar.append(part);
      });
    }
    Array.from(segbar.children).forEach((part, i) => {
      part.style.flexGrow = String(mix[i]);
      part.setAttribute('aria-label', `${u.channels[i]}: ${pct(mix[i] / total, 0, false)}`);
    });
    legend.replaceChildren(
      ...mix.map((v, i) =>
        el('li', {}, el('span', { class: `sw s${i + 1}`, 'aria-hidden': 'true' }), u.channels[i], el('b', {}, pct(v / total, 0, false)))
      )
    );
  }

  function renderInsight() {
    if (!insight) return;
    const u = ui();
    const jump = biggestJump(DATA[year].revenue);
    insight.textContent = `${u.insight}: ${u.monthsLong[jump.index]} ${year} (${pct(jump.growth, 1)})`;
  }

  function renderTable() {
    const u = ui();
    const d = DATA[year];
    table.replaceChildren(
      el('caption', {}, `${u.tableCaption} – ${year}`),
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, u.month), el('th', { scope: 'col' }, u.revenue), el('th', { scope: 'col' }, u.target))),
      el('tbody', {}, ...d.revenue.map((v, i) => el('tr', {}, el('th', { scope: 'row' }, u.monthsLong[i]), el('td', {}, num(v, 1)), el('td', {}, num(d.target, 1)))))
    );
  }

  function renderStatic() {
    renderDeltas();
    renderSparks();
    renderMix();
    renderInsight();
    renderTable();
    yearButtons.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-year')) === year)));
  }

  /** Plynulý přechod grafu a čísel na nový rok. */
  function animateTo(duration, ease) {
    stopTween();
    const fromValues = current.values.slice();
    const fromTarget = current.target;
    const fromKpi = { ...kpiShown };
    const to = DATA[year];
    const toKpi = kpiTotals(year);
    stopTween = tween(duration, (t) => {
      current = {
        values: fromValues.map((v, i) => lerp(v, to.revenue[i], t)),
        target: lerp(fromTarget, to.target, t),
      };
      kpiShown = {
        revenue: lerp(fromKpi.revenue, toKpi.revenue, t),
        margin: lerp(fromKpi.margin, toKpi.margin, t),
        customers: lerp(fromKpi.customers, toKpi.customers, t),
      };
      chart.draw(chartState(current.values, current.target));
      renderKpiValues();
    }, { ease });
  }

  function setYear(next) {
    if (next === year || !DATA[next]) return;
    year = next;
    renderStatic();
    animateTo(950, easeInOutCubic);
  }

  yearButtons.forEach((b) => b.addEventListener('click', () => setYear(Number(b.getAttribute('data-year')))));

  // první vykreslení: graf je zatím skrytý a čísla na nule
  current = { values: DATA[year].revenue.slice(), target: DATA[year].target };
  chart.draw(chartState(current.values, current.target));
  chart.layout();
  renderKpiValues();
  renderStatic();

  const startIntro = () => {
    if (introDone) return;
    introDone = true;
    chart.intro();
    const toKpi = kpiTotals(year);
    stopTween = tween(reducedMotion() ? 0 : 1600, (t) => {
      kpiShown = { revenue: toKpi.revenue * t, margin: toKpi.margin * t, customers: toKpi.customers * t };
      renderKpiValues();
    }, { ease: easeOutCubic });
  };

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        setTimeout(startIntro, reducedMotion() ? 0 : 450);
      }
    }, { threshold: 0.25 });
    io.observe(dash);
  } else startIntro();

  document.addEventListener('langchange', () => {
    chart.layout();
    renderKpiValues();
    renderStatic();
  });
}
