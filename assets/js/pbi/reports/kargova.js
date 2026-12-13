// Kargova Logistics – fiktivní firma smluvní logistiky (3PL). Report spolehlivosti dodávek (OTIF) ve vzhledu Qlik Sense.
// Všechna čísla jsou vymyšlená a generují se deterministicky (při každém načtení stejně).

import { T, L, count, pct, pp, axis, axisPct, monthName, growth, random, jitter, mix, inkOn, textWidth, fitText } from '../core.js';
import { CHARTS } from '../charts.js';
import { el, svgEl } from '../../util.js';

/* =====================================================================
   DIMENZE
   ===================================================================== */

const MAIN = 'deliveries';
const TARGET = 0.95;
const YEARS = [2025, 2026];
const LAST = { 2025: 12, 2026: 11 };
const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// capf = kapacita skladu jako násobek průměrného měsíce 2025, pck = základní chybovost vychystání
const WAREHOUSES = [
  { id: 'PRG', cs: 'Praha-východ', en: 'Prague East', capf: 1.35, pck: 0.007 },
  { id: 'BRN', cs: 'Brno', en: 'Brno', capf: 1.17, pck: 0.007 },
  { id: 'OVA', cs: 'Ostrava', en: 'Ostrava', capf: 1.2, pck: 0.006 },
  { id: 'PLZ', cs: 'Plzeň', en: 'Plzeň', capf: 1.22, pck: 0.005 },
  { id: 'OLO', cs: 'Olomouc', en: 'Olomouc', capf: 1.2, pck: 0.007 },
  { id: 'PCE', cs: 'Pardubice', en: 'Pardubice', capf: 1.3, pck: 0.003 },
];
// car = podíl zpožděných dodávek [2025, 2026]; winter = navíc v lednu a únoru, peak = navíc v listopadu a prosinci
const CARRIERS = [
  { id: 'ALF', name: 'Alfa Logistic', car: [0.018, 0.015], dmg: 0.002, wh: ['PRG', 'BRN', 'OVA', 'PLZ', 'OLO', 'PCE'] },
  { id: 'BET', name: 'Beta Cargo', car: [0.027, 0.026], dmg: 0.003, wh: ['PRG', 'BRN', 'OVA', 'PLZ', 'OLO'] },
  { id: 'GAM', name: 'Gama Trans', car: [0.034, 0.033], dmg: 0.004, winter: 0.012, wh: ['BRN', 'OVA', 'OLO'] },
  { id: 'DEL', name: 'Delta Express', car: [0.017, 0.017], dmg: 0.005, peak: 0.01, wh: ['PRG', 'BRN', 'OLO', 'PCE'] },
  { id: 'OME', name: 'Omega Freight', car: [0.045, 0.051], dmg: 0.003, winter: 0.008, wh: ['PRG', 'PLZ', 'OVA'] },
];
const SEGMENTS = [
  { id: 'RET', cs: 'Obchodní řetězce', en: 'Retail chains', sla: 0.95, stk: 0.012, adr: 0.002, mix: { ALF: 0.45, BET: 0.35, GAM: 0.2 }, seas: [0.9, 0.86, 0.96, 1, 1.02, 1, 0.98, 0.98, 1, 1.04, 1.12, 1.2] },
  { id: 'ECO', cs: 'E-commerce', en: 'E-commerce', sla: 0.95, stk: 0.007, adr: 0.013, mix: { DEL: 0.85, ALF: 0.15 }, seas: [0.92, 0.84, 0.92, 0.94, 0.95, 0.9, 0.88, 0.9, 0.98, 1.08, 1.36, 1.42] },
  { id: 'IND', cs: 'Průmysl', en: 'Manufacturing', sla: 0.97, stk: 0.005, adr: 0.001, mix: { OME: 0.45, BET: 0.4, GAM: 0.15 }, seas: [0.96, 1, 1.05, 1.02, 1.03, 1, 0.84, 0.8, 1.02, 1.06, 1.04, 0.84] },
  { id: 'PHR', cs: 'Farmacie', en: 'Pharma', sla: 0.98, stk: 0.002, adr: 0.001, carf: 0.55, mix: { ALF: 0.6, DEL: 0.4 }, seas: [1.08, 1.05, 1.02, 0.98, 0.96, 0.94, 0.92, 0.93, 1, 1.04, 1.06, 1.04] },
  { id: 'WHS', cs: 'Velkoobchod', en: 'Wholesale', sla: 0.94, stk: 0.015, adr: 0.002, mix: { BET: 0.4, GAM: 0.35, ALF: 0.25 }, seas: [0.9, 0.9, 1, 1.02, 1.04, 1.02, 0.98, 0.98, 1, 1.04, 1.06, 1.04] },
];
// vol = průměrný měsíc 2025 (dodávky), wh = rozdělení mezi sklady, g = růst 2026
const CLIENTS = [
  { id: 'LUM', name: 'Lumio drogerie', seg: 'RET', vol: 2600, wh: { PRG: 0.45, BRN: 0.3, OLO: 0.25 }, g: 0.04 },
  { id: 'BRZ', name: 'Brázda potraviny', seg: 'RET', vol: 2400, wh: { BRN: 0.45, OVA: 0.3, OLO: 0.25 }, g: 0.03 },
  { id: 'HOB', name: 'Hobby Domov', seg: 'RET', vol: 1500, wh: { PRG: 0.6, PLZ: 0.4 }, g: 0.06 },
  { id: 'ZAH', name: 'Zahrady Kvítek', seg: 'RET', vol: 900, wh: { PRG: 0.6, BRN: 0.4 }, g: 0.02, seas: [0.6, 0.7, 1.3, 1.6, 1.5, 1.2, 1, 0.9, 0.9, 0.8, 0.7, 0.8] },
  { id: 'KON', name: 'Modrý koník', seg: 'ECO', vol: 1900, wh: { PRG: 1 }, g: 0.1, seas: [0.8, 0.7, 0.8, 0.85, 0.85, 0.8, 0.8, 0.85, 0.95, 1.1, 1.6, 1.9] },
  { id: 'TRE', name: 'Trendo móda', seg: 'ECO', vol: 2300, wh: { PRG: 0.6, BRN: 0.4 }, g: 0.08 },
  { id: 'PUL', name: 'Pulse elektro', seg: 'ECO', ramp: { 9: 600, 10: 1100, 11: 1500 }, wh: { BRN: 1 } }, // nový klient od září 2026
  { id: 'BYL', name: 'Bylinkárna', seg: 'ECO', vol: 900, wh: { OLO: 0.6, PRG: 0.4 }, g: 0.12 },
  { id: 'FER', name: 'Ferrit Automotive', seg: 'IND', vol: 2600, wh: { PLZ: 0.65, OVA: 0.35 }, g: -0.03 },
  { id: 'HYD', name: 'Hydra strojírny', seg: 'IND', vol: 1400, wh: { OVA: 0.6, BRN: 0.4 }, g: 0.02 },
  { id: 'PLA', name: 'Plastoform', seg: 'IND', vol: 1100, wh: { PLZ: 0.55, PRG: 0.45 }, g: 0.05 },
  { id: 'MED', name: 'Medika distribuce', seg: 'PHR', vol: 2600, wh: { PCE: 0.7, PRG: 0.3 }, g: 0.05 },
  { id: 'ZDR', name: 'Lékárny Zdravík', seg: 'PHR', vol: 1100, wh: { PCE: 1 }, g: 0.04 },
  { id: 'HRN', name: 'Velkoobchod Hrnek', seg: 'WHS', vol: 1500, wh: { OLO: 0.55, OVA: 0.45 }, g: -0.02 },
  { id: 'KAN', name: 'Kancelář Plus', seg: 'WHS', vol: 1100, wh: { PRG: 0.45, BRN: 0.3, OLO: 0.25 }, g: 0.01 },
];
// jedna hlavní příčina na nesplněnou dodávku; late = selhání včasnosti, jinak úplnosti
const REASONS = [
  { id: 'CAR', cs: 'Zpoždění dopravce', en: 'Carrier delay', late: true },
  { id: 'CAP', cs: 'Kapacita skladu', en: 'Warehouse capacity', late: true },
  { id: 'STK', cs: 'Chybějící zásoba', en: 'Stock shortage', late: false },
  { id: 'PCK', cs: 'Chyba vychystání', en: 'Picking error', late: false },
  { id: 'ADR', cs: 'Adresa / příjemce', en: 'Address / recipient', late: true },
  { id: 'DMG', cs: 'Poškození v přepravě', en: 'Transit damage', late: false },
];

const idx = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
const WH = idx(WAREHOUSES);
const CAR = idx(CARRIERS);
const SEG = idx(SEGMENTS);
const CLI = idx(CLIENTS);
const REA = idx(REASONS);
const whName = (id) => (WH[id] ? L(WH[id]) : String(id));
const carName = (id) => (CAR[id] ? CAR[id].name : String(id));
const segName = (id) => (SEG[id] ? L(SEG[id]) : String(id));
const cliName = (id) => (CLI[id] ? CLI[id].name : String(id));
const reaName = (id) => (REA[id] ? L(REA[id]) : String(id));

/* =====================================================================
   DATA: dodávky (agregované na měsíc × sklad × dopravce × klient × příčina)
   ===================================================================== */

function build() {
  const rnd = random(20261130);
  const combos = [];
  const vol = new Map(); // sklad|rok|měsíc → počet dodávek (pro vytížení skladu)
  for (const y of YEARS) {
    for (let m = 1; m <= LAST[y]; m++) {
      for (const C of CLIENTS) {
        const S = SEG[C.seg];
        const base = C.ramp ? (y === 2026 && C.ramp[m]) || 0 : C.vol * (C.seas || S.seas)[m - 1] * (y === 2026 ? 1 + C.g : 1);
        if (!base) continue;
        for (const [wh, share] of Object.entries(C.wh)) {
          const avail = Object.entries(S.mix).filter(([c]) => CAR[c].wh.includes(wh));
          const tot = avail.reduce((s, [, w]) => s + w, 0);
          for (const [c, w] of avail) {
            const n = Math.round(base * share * (w / tot) * jitter(rnd, 0.06));
            if (n <= 0) continue;
            combos.push({ y, m, C, S, wh, c, n });
            const k = `${wh}|${y}|${m}`;
            vol.set(k, (vol.get(k) || 0) + n);
          }
        }
      }
    }
  }
  const cap = {};
  for (const W of WAREHOUSES) {
    let s = 0;
    for (let m = 1; m <= 12; m++) s += vol.get(`${W.id}|2025|${m}`) || 0;
    cap[W.id] = (s / 12) * W.capf;
  }
  const rows = [];
  for (const { y, m, C, S, wh, c, n } of combos) {
    const R = CAR[c];
    // přetížení skladu: nad 95 % kapacity rychle roste zpoždění expedice i chybovost vychystání
    const over = Math.max(0, vol.get(`${wh}|${y}|${m}`) / cap[wh] - 0.95);
    const rate = {
      CAR: (R.car[y - 2025] + (m <= 2 ? R.winter || 0 : 0) + (m >= 11 ? R.peak || 0 : 0)) * (S.carf || 1),
      CAP: 0.005 + 0.24 * over,
      STK: S.stk,
      PCK: WH[wh].pck + 0.03 * over + (wh === 'PRG' && y === 2025 ? (m === 3 ? 0.018 : m === 4 ? 0.008 : 0) : 0), // nový WMS v březnu 2025
      ADR: S.adr + (C.seg === 'ECO' && m >= 11 ? 0.004 : 0),
      DMG: R.dmg,
    };
    const key = { year: y, month: m, warehouse: wh, carrier: c, client: C.id, segment: C.seg };
    let fail = 0;
    const out = [];
    for (const Z of REASONS) {
      const x = n * rate[Z.id] * jitter(rnd, 0.25);
      const k = Math.min(n - fail, Math.floor(x) + (rnd() < x - Math.floor(x) ? 1 : 0));
      if (k <= 0) continue;
      fail += k;
      const late = Z.id === 'DMG' ? Math.round(k * 0.15) : Z.late ? k : 0;
      const short = Z.id === 'CAP' ? Math.round(k * 0.2) : Z.late ? 0 : k;
      out.push({ ...key, reason: Z.id, n: k, late, short });
    }
    if (n - fail > 0) rows.push({ ...key, reason: null, n: n - fail, late: 0, short: 0 });
    rows.push(...out);
  }
  return { deliveries: rows };
}

/* =====================================================================
   MÍRY (obdoba výrazů Qliku – viz „Jak je to postavené“)
   ===================================================================== */

function agg(rows) {
  let n = 0;
  let fail = 0;
  let late = 0;
  let short = 0;
  for (const r of rows) {
    n += r.n;
    late += r.late;
    short += r.short;
    if (r.reason) fail += r.n;
  }
  return { n, fail, late, short, otif: n ? 1 - fail / n : NaN, ot: n ? 1 - late / n : NaN, inf: n ? 1 - short / n : NaN };
}

function groupAgg(rows, field) {
  const b = new Map();
  for (const r of rows) {
    let list = b.get(r[field]);
    if (!list) b.set(r[field], (list = []));
    list.push(r);
  }
  return new Map([...b].map(([k, list]) => [k, agg(list)]));
}

/** Max(Year) v aktuálním výběru. */
function cyOf(q) {
  let y = 0;
  for (const r of q.rows(MAIN)) if (r.year > y) y = r.year;
  return y || null;
}

/** CY = Max(Year), LY = stejné měsíce o rok dřív. OTIF ignoruje výběr příčiny ({<Reason=>}), počet selhání ne. */
function scope(q, ignore = []) {
  const cy = cyOf(q);
  if (!cy) return null;
  const all = q.rows(MAIN, { ignore: ['year', 'reason', ...ignore] });
  const cur = all.filter((r) => r.year === cy);
  const months = new Set(cur.map((r) => r.month));
  const prev = all.filter((r) => r.year === cy - 1 && months.has(r.month));
  const withReason = q.rows(MAIN, { ignore: ['year', ...ignore] });
  let F = 0;
  let FP = 0;
  for (const r of withReason) {
    if (!r.reason) continue;
    if (r.year === cy) F += r.n;
    else if (r.year === cy - 1 && months.has(r.month)) FP += r.n;
  }
  return { cy, cur, prev, months, A: agg(cur), P: agg(prev), F, FP, withReason };
}

/* ---------- Qlik: výběr vyloučené hodnoty a rok jako jediná hodnota ----------
   Prohlížeč přidá vyloučenou hodnotu k výběru a vznikne prázdná množina. Qlik místo toho zruší výběry,
   které s novou hodnotou nejdou dohromady. Rok se vybírá vždy jen jeden (Max(Year) potřebuje jeden rok). */
const SEL = ['year', 'month', 'warehouse', 'carrier', 'reason', 'segment', 'client'];
const HOOKED = new WeakSet();
function associative(engine) {
  if (!engine || HOOKED.has(engine)) return;
  HOOKED.add(engine);
  const snap = () => Object.fromEntries(SEL.map((f) => [f, [...((engine.getFilter(f) || {}).values || [])]]));
  let prev = snap();
  let busy = false;
  engine.subscribe(() => {
    if (busy) return;
    busy = true;
    try {
      const cur = snap();
      const grown = SEL.filter((f) => cur[f].some((v) => !prev[f].includes(v)));
      if (grown.length) {
        let changed = false;
        if (grown.includes('year') && cur.year.length > 1) {
          cur.year = cur.year.filter((v) => !prev.year.includes(v)).slice(-1);
          changed = true;
        }
        const rows = engine.tables[MAIN].rows;
        const match = (sel) => rows.some((r) => Object.entries(sel).every(([f, vals]) => !vals.length || vals.includes(r[f])));
        if (!match(cur)) {
          const keep = Object.fromEntries(grown.map((f) => [f, cur[f]]));
          for (const f of SEL) {
            if (grown.includes(f) || !cur[f].length) continue;
            if (match({ ...keep, [f]: cur[f] })) keep[f] = cur[f];
            else {
              cur[f] = [];
              changed = true;
            }
          }
        }
        if (changed) {
          const now = snap();
          const diff = SEL.filter((f) => String(cur[f]) !== String(now[f]));
          diff.forEach((f, i) => engine.setValues(f, cur[f], { silent: i < diff.length - 1 }));
        }
      }
    } finally {
      busy = false;
      prev = snap();
    }
  });
}

const ctxOf = (q, h, ignore) => {
  associative(h.engine);
  return scope(q, ignore);
};

/* ---------- formáty a popisky ---------- */
const pct1 = (v) => pct(v, 1);
const int = (v) => count(v, { unit: 0 });
const ok = (v) => Number.isFinite(v);
const dir = (v) => (!ok(v) || Math.abs(v) < 5e-5 ? 'flat' : v > 0 ? 'up' : 'down');
const tone = (v) => (!ok(v) || Math.abs(v) < 5e-5 ? null : v > 0 ? 'good' : 'bad');
const goodIf = (v, positive = true) => (ok(v) ? (v >= 0) === positive : null);
const monthsLabel = (months) => {
  const list = [...months].sort((a, b) => a - b);
  if (!list.length) return '';
  if (list.length === 1) return monthName(list[0], true);
  if (list.every((m, i) => i === 0 || m === list[i - 1] + 1)) return `${monthName(list[0])}–${monthName(list[list.length - 1])}`;
  return `${list.length} ${L(list.length < 5 ? T('měsíce', 'months') : T('měsíců', 'months'))}`;
};
const period = (s) => `${monthsLabel(s.months)} ${s.cy}`;
const EMPTY = { empty: true, emptyText: T('Pro tuto kombinaci výběrů nejsou data – zrušte jeden výběr v liště nahoře.', 'No data for this combination of selections – clear one in the bar at the top.') };

/* =====================================================================
   VLASTNÍ VIZUÁLY: Pareto a heatmapa (SVG)
   ===================================================================== */

function txt(parent, x, y, value, attrs = {}) {
  const t = svgEl('text', { x, y, ...attrs }, parent);
  t.textContent = value;
  return t;
}

/** Značka pro klávesnici, tooltip a výběr (jako v charts.js). */
function addMark(ctx, node, m) {
  ctx.marks.push({ node, ...m });
  node.classList.add('pc-mark');
  if (m.key !== undefined) node.setAttribute('data-key', String(m.key));
  node.addEventListener('click', (e) => {
    e.stopPropagation();
    if (m.onClick) m.onClick();
    else ctx.select(m.field, m.key);
  });
  node.addEventListener('pointerenter', (e) => ctx.tip.show(e, m.tip()));
  node.addEventListener('pointermove', (e) => ctx.tip.move(e));
  node.addEventListener('pointerleave', (e) => ctx.tip.hide(e));
}

/** Popisek do dvou řádků (jednopísmenné předložky zůstanou s dalším slovem). */
function wrap2(label, maxW, size = 11) {
  const words = [];
  for (const w of String(label).split(' ')) {
    if (words.length && words[words.length - 1].length === 1) words[words.length - 1] += ` ${w}`;
    else words.push(w);
  }
  let l1 = '';
  let i = 0;
  while (i < words.length && textWidth(l1 ? `${l1} ${words[i]}` : words[i], size) <= maxW) l1 = l1 ? `${l1} ${words[i++]}` : words[i++];
  if (!l1) return [fitText(label, maxW, size)];
  const rest = words.slice(i).join(' ');
  return rest ? [l1, fitText(rest, maxW, size)] : [l1];
}

/** Výběr více polí najednou (buňka heatmapy); stejná buňka podruhé výběr zruší. */
function selectCell(engine, pairs) {
  const list = Object.entries(pairs);
  const same = list.every(([f, v]) => {
    const x = engine.getFilter(f);
    return x && x.values && x.values.size === 1 && x.values.has(v);
  });
  list.forEach(([f, v], i) => engine.setValues(f, same ? null : [v], { silent: i < list.length - 1 }));
}

function paretoChart(host, ctx, d) {
  const W = host.clientWidth;
  const H = host.clientHeight;
  if (W < 120 || H < 120) return;
  const svg = svgEl('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'pc-svg', role: 'img', 'aria-label': L(T('Pareto příčin nesplněných dodávek', 'Pareto of failure reasons')) });
  host.append(svg);
  const ink = ctx.theme.mode === 'dark' ? ctx.theme.ui.ink : '#2d3436';
  const color = ctx.theme.primary;
  // legenda
  let lx = 4;
  let ly = 2;
  const legend = (draw, label) => {
    const w = 18 + textWidth(label, 11);
    if (lx + w > W && lx > 4) {
      lx = 4;
      ly += 16;
    }
    draw(lx, ly + 7);
    txt(svg, lx + 17, ly + 11, label, { class: 'pc-legend-t' });
    lx += w + 12;
  };
  legend((x, y) => svgEl('rect', { x, y: y - 5, width: 10, height: 10, rx: 2, fill: color }, svg), L(T('Podíl na selháních', 'Share of failures')));
  legend((x, y) => {
    svgEl('line', { x1: x - 1, x2: x + 12, y1: y, y2: y, stroke: ink, 'stroke-width': 2 }, svg);
    svgEl('circle', { cx: x + 5.5, cy: y, r: 3, fill: ink }, svg);
  }, L(T('Kumulativně', 'Cumulative')));
  legend((x, y) => svgEl('line', { x1: x - 1, x2: x + 12, y1: y, y2: y, stroke: ctx.theme.ui.ref, 'stroke-width': 1.5, 'stroke-dasharray': '3 2' }, svg), pct(0.8, 0));
  const top = ly + 34;
  const left = Math.ceil(textWidth(pct(1, 0), 11)) + 12;
  const right = 6;
  const n = d.items.length;
  const step = (W - left - right) / n;
  const lines = d.items.map((it) => wrap2(it.label, step - 6));
  const bottom = 10 + 13 * Math.max(...lines.map((l) => l.length));
  const ph = H - top - bottom;
  if (ph < 40) return;
  const yAt = (v) => top + ph - v * ph;
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    svgEl('line', { x1: left, x2: W - right, y1: yAt(t), y2: yAt(t), stroke: ctx.theme.ui.grid, 'shape-rendering': 'crispEdges' }, svg);
    txt(svg, left - 7, yAt(t) + 4, pct(t, 0), { 'text-anchor': 'end', class: 'pc-tick' });
  }
  const bw = Math.min(step * 0.62, 64);
  const cxAt = (i) => left + step * (i + 0.5);
  const dim = (it) => d.sel && !d.sel.has(it.key);
  d.items.forEach((it, i) => {
    const y = yAt(it.share);
    const r = Math.min(3, bw / 2, top + ph - y);
    svgEl('path', { d: `M${cxAt(i) - bw / 2},${top + ph}V${y + r}q0,${-r} ${r},${-r}H${cxAt(i) + bw / 2 - r}q${r},0 ${r},${r}V${top + ph}Z`, fill: color, opacity: dim(it) ? 0.3 : 1 }, svg);
    lines[i].forEach((line, k) => txt(svg, cxAt(i), top + ph + 15 + 13 * k, line, { 'text-anchor': 'middle', class: `pc-tick${d.sel && d.sel.has(it.key) ? ' is-strong' : ''}` }));
  });
  svgEl('line', { x1: left, x2: W - right, y1: yAt(0.8), y2: yAt(0.8), stroke: ctx.theme.ui.ref, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, svg);
  svgEl('path', { d: d.items.map((it, i) => `${i ? 'L' : 'M'}${cxAt(i).toFixed(1)},${yAt(it.cum).toFixed(1)}`).join(''), fill: 'none', stroke: ink, 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
  d.items.forEach((it, i) => svgEl('circle', { cx: cxAt(i), cy: yAt(it.cum), r: 3.5, fill: ink, stroke: ctx.theme.ui.surface, 'stroke-width': 1.5 }, svg));
  d.items.forEach((it, i) => txt(svg, cxAt(i), yAt(it.share) - 6, pct(it.share, 0), { 'text-anchor': 'middle', class: 'pc-dlabel pc-halo', opacity: dim(it) ? 0.5 : 1 }));
  d.items.forEach((it, i) => {
    const hit = svgEl('rect', { x: left + step * i, y: top, width: step, height: ph + bottom, fill: 'transparent' }, svg);
    addMark(ctx, hit, {
      key: it.key,
      field: 'reason',
      label: `${it.label}: ${pct(it.share, 1)}`,
      tip: () => ({
        title: it.label,
        rows: [
          { color, label: T('Nesplněné dodávky', 'Failed deliveries'), value: int(it.value) },
          { label: T('Podíl na selháních', 'Share of failures'), value: pct(it.share, 1) },
          { color: ink, label: T('Kumulativně', 'Cumulative'), value: pct(it.cum, 1) },
          { label: T('Dopad na OTIF', 'OTIF impact'), value: pp(-it.impact) },
        ],
      }),
    });
  });
}

/**
 * Heatmapa s jednou sekvenční škálou pro celou mřížku.
 * o: { rows: [{ key, label }], cols: [{ key, label }], groups, value(r, c), cell(r, c) → { n, otif }, format, formatShort,
 *      rowSel: Set | null, colSel(c) → bool | null, onRow, onCol, onCell, rowField, legend, wrapCols, minCol }
 */
function heatChart(host, ctx, o) {
  const W = host.clientWidth;
  const H = host.clientHeight;
  if (W < 100 || H < 80) return;
  const labelW = Math.ceil(Math.max(...o.rows.map((r) => textWidth(r.label, 11.5, 600)))) + 14;
  const nc = o.cols.length;
  const nr = o.rows.length;
  let cw = (W - labelW - 2) / nc;
  const scroll = cw < (o.minCol || 30);
  if (scroll) cw = o.minCol || 30;
  const colLines = o.cols.map((c) => (o.wrapCols ? wrap2(c.label, cw - 4, 11) : [c.label]));
  const headH = (o.groups ? 17 : 0) + 7 + 13 * Math.max(...colLines.map((l) => l.length));
  const legendH = 28;
  const rh = Math.max(20, Math.min(46, (H - headH - legendH - (scroll ? 12 : 0)) / nr));
  const SW = Math.floor(labelW + cw * nc + 2);
  const SH = Math.floor(headH + rh * nr + legendH);
  const box = el('div', { class: 'kg-scroll' });
  host.append(box);
  const svg = svgEl('svg', { width: SW, height: SH, viewBox: `0 0 ${SW} ${SH}`, class: 'pc-svg', role: 'img', 'aria-label': L(o.label || '') }, box);
  const vals = [];
  for (const r of o.rows) for (const c of o.cols) if (ok(o.value(r.key, c.key))) vals.push(o.value(r.key, c.key));
  const hi = Math.max(0.01, ...vals);
  const primary = ctx.theme.primary;
  // postupná škála: ve světlém režimu od světlé k tmavé, v tmavém od plochy ke světlé
  const dark = ctx.theme.mode === 'dark';
  const rampLo = dark ? mix(ctx.theme.ui.surface, primary, 0.16) : '#fff4ec';
  const rampHi = dark ? '#ffd9bd' : '#7a2e08';
  const ramp = (v) => {
    const t = Math.max(0, Math.min(1, v / hi));
    return t < 0.55 ? mix(rampLo, primary, t / 0.55) : mix(primary, rampHi, (t - 0.55) / 0.45);
  };
  const colOn = o.cols.map((c) => o.colSel(c.key));
  const colActive = colOn.some((x) => x !== null);
  if (o.groups) {
    for (const g of o.groups) {
      const x0 = labelW + cw * g.from;
      txt(svg, x0 + 3, 12, g.label, { class: 'pc-tick is-strong' });
      if (g.from > 0) svgEl('line', { x1: x0, x2: x0, y1: 2, y2: headH + rh * nr, stroke: ctx.theme.ui.ref, 'stroke-width': 1 }, svg);
    }
  }
  o.cols.forEach((c, j) => {
    const cx = labelW + cw * (j + 0.5);
    colLines[j].forEach((line, k) => txt(svg, cx, (o.groups ? 17 : 0) + 12 + 13 * k, line, { 'text-anchor': 'middle', class: `pc-tick${colOn[j] ? ' is-strong' : ''}` }));
    const hit = svgEl('rect', { x: labelW + cw * j, y: 0, width: cw, height: headH, fill: 'transparent', class: 'kg-hit' }, svg);
    hit.addEventListener('click', () => o.onCol(c.key));
  });
  o.rows.forEach((r, i) => {
    const y = headH + rh * i;
    const rowDim = o.rowSel && !o.rowSel.has(r.key);
    txt(svg, labelW - 9, y + rh / 2 + 4, r.label, { 'text-anchor': 'end', class: `pc-cat${o.rowSel && o.rowSel.has(r.key) ? ' is-strong' : ''}`, opacity: rowDim ? 0.55 : 1 });
    const rhit = svgEl('rect', { x: 0, y, width: labelW, height: rh, fill: 'transparent', class: 'kg-hit' }, svg);
    rhit.addEventListener('click', () => o.onRow(r.key));
    o.cols.forEach((c, j) => {
      const v = o.value(r.key, c.key);
      const x = labelW + cw * j;
      const fill = ok(v) ? ramp(v) : ctx.theme.ui.empty;
      const faded = rowDim || (colActive && !colOn[j]);
      svgEl('rect', { x: x + 1, y: y + 1, width: cw - 2, height: rh - 2, rx: 2, fill, opacity: faded ? 0.3 : 1 }, svg);
      if (!ok(v)) return;
      let label = o.format(v);
      if (textWidth(label, 10.5) > cw - 5) label = o.formatShort(v);
      if (textWidth(label, 10.5) <= cw - 5 && rh >= 18) txt(svg, x + cw / 2, y + rh / 2 + 3.5, label, { 'text-anchor': 'middle', style: `font-size:10.5px;fill:${inkOn(fill)}`, opacity: faded ? 0.45 : 1 });
      const hit = svgEl('rect', { x, y, width: cw, height: rh, fill: 'transparent' }, svg);
      addMark(ctx, hit, {
        key: r.key,
        field: o.rowField,
        label: `${r.label}, ${c.long || c.label}: ${o.format(v)}`,
        onClick: () => o.onCell(r.key, c.key),
        tip: () => o.tip(r, c, v),
      });
    });
  });
  // legenda škály
  const ly = headH + rh * nr + 12;
  const title = L(o.legend);
  txt(svg, labelW, ly + 9, title, { class: 'pc-legend-t' });
  const gx = labelW + textWidth(title, 11) + 10;
  const gw = Math.max(60, Math.min(150, SW - gx - 60));
  const id = `kgh${Math.round(Math.random() * 1e9)}`;
  const grad = svgEl('linearGradient', { id, x1: 0, x2: 1, y1: 0, y2: 0 }, svgEl('defs', {}, svg));
  [0, 0.3, 0.55, 0.8, 1].forEach((t) => svgEl('stop', { offset: `${t * 100}%`, 'stop-color': ramp(t * hi) }, grad));
  txt(svg, gx, ly + 9, o.formatShort(0), { class: 'pc-tick' });
  const gx0 = gx + textWidth(o.formatShort(0), 11) + 6;
  svgEl('rect', { x: gx0, y: ly + 1, width: gw, height: 9, rx: 4, fill: `url(#${id})` }, svg);
  txt(svg, gx0 + gw + 6, ly + 9, o.formatShort(hi), { class: 'pc-tick' });
}

/* =====================================================================
   DATA PRO VIZUÁLY
   ===================================================================== */

function paretoData(q) {
  const cy = cyOf(q);
  if (!cy) return null;
  let N = 0;
  const g = new Map();
  for (const r of q.rows(MAIN, { ignore: ['year', 'reason'] })) {
    if (r.year !== cy) continue;
    N += r.n;
    if (r.reason) g.set(r.reason, (g.get(r.reason) || 0) + r.n);
  }
  const total = [...g.values()].reduce((a, b) => a + b, 0);
  if (!total) return null;
  const items = REASONS.filter((x) => g.has(x.id))
    .map((x) => ({ key: x.id, label: L(x), value: g.get(x.id) }))
    .sort((a, b) => b.value - a.value);
  let acc = 0;
  for (const it of items) {
    acc += it.value;
    Object.assign(it, { share: it.value / total, cum: acc / total, impact: it.value / N });
  }
  return { cy, items, total, N };
}

/** Buňky sklad × měsíc: ignoruje výběr skladu a období (jen ho zvýrazní), čitatel respektuje příčinu. */
function whCells(q) {
  const out = new Map();
  const get = (r) => {
    const k = `${r.warehouse}|${r.year}-${r.month}`;
    let c = out.get(k);
    if (!c) out.set(k, (c = { wh: r.warehouse, y: r.year, m: r.month, n: 0, fail: 0, fsel: 0, by: new Map() }));
    return c;
  };
  for (const r of q.rows(MAIN, { ignore: ['warehouse', 'year', 'month', 'reason'] })) {
    const c = get(r);
    c.n += r.n;
    if (r.reason) {
      c.fail += r.n;
      c.by.set(r.reason, (c.by.get(r.reason) || 0) + r.n);
    }
  }
  for (const r of q.rows(MAIN, { ignore: ['warehouse', 'year', 'month'] })) if (r.reason) get(r).fsel += r.n;
  return out;
}

const YM = YEARS.flatMap((y) => MONTHS.filter((m) => m <= LAST[y]).map((m) => ({ y, m, key: `${y}-${m}` })));

/* =====================================================================
   OBJEKTY LISTŮ
   ===================================================================== */

// filtrační panel vlevo – stejný na všech listech (výběry platí v celé aplikaci)
const LISTBOXES = (o) => [
  { id: 'lb-year', kind: 'slicer', field: 'year', style: 'listbox', sortByState: false, title: T('Rok', 'Year'), at: [0, 0, 2, 1], mh: 64, half: false, order: o },
  { id: 'lb-month', kind: 'slicer', field: 'month', style: 'listbox', sortByState: false, title: T('Měsíc', 'Month'), at: [0, 1, 2, 2], mh: 122, half: false, order: o + 1 },
  { id: 'lb-wh', kind: 'slicer', field: 'warehouse', style: 'listbox', title: T('Sklad', 'Warehouse'), at: [0, 3, 2, 3], mh: 200, order: o + 2 },
  { id: 'lb-car', kind: 'slicer', field: 'carrier', style: 'listbox', title: T('Dopravce', 'Carrier'), at: [0, 6, 2, 3], mh: 200, order: o + 3 },
  { id: 'lb-reason', kind: 'slicer', field: 'reason', style: 'listbox', title: T('Příčina', 'Reason'), at: [0, 9, 2, 3], mh: 200, half: false, order: o + 4 },
];

const card = (id, at, title, order, fn, extra = {}) => ({
  id,
  kind: 'card',
  title,
  at,
  order,
  ...extra,
  data(q, h) {
    const s = ctxOf(q, h);
    return s ? { label: title, ...fn(s, q, h) } : EMPTY;
  },
});

const failCard = (id, at, order) =>
  card(id, at, T('Pozdní či neúplné', 'Late or incomplete'), order, (s, q) => {
    const g = growth(s.F, s.FP);
    const note = q.values('reason') ? ` · ${L(T('vybrané příčiny', 'selected reasons'))}` : '';
    return {
      value: count(s.F),
      delta: { text: pct(g, 1, { sign: true }), dir: dir(g), good: goodIf(g, false), note: T('vs. loni', 'vs last year') },
      sub: `${pct(s.F / s.A.n, 1)} ${L(T('dodávek', 'of deliveries'))}${note}`,
    };
  });

const overview = {
  id: 'prehled',
  title: T('Přehled', 'Overview'),
  minRow: 56,
  visuals: [
    ...LISTBOXES(6),
    card('c-otif', [2, 0, 2, 2], T('OTIF', 'OTIF'), 1, (s, q, h) => {
      const d = s.A.otif - TARGET;
      const m = groupAgg(s.cur, 'month');
      return {
        value: pct(s.A.otif, 1),
        delta: { text: pp(d), dir: dir(d), good: goodIf(d), note: T('vs. cíl 95 %', 'vs 95% target') },
        sub: `${L(T('Loni', 'Last year'))} ${pct(s.P.otif, 1)} · ${period(s)}`,
        spark: { values: [...m.keys()].sort((a, b) => a - b).map((k) => m.get(k).otif), color: h.theme.primary },
      };
    }, { half: false }),
    card('c-ot', [4, 0, 2, 2], T('Včasnost', 'On time'), 2, (s) => {
      const d = s.A.ot - s.P.ot;
      return { value: pct(s.A.ot, 1), delta: { text: pp(d), dir: dir(d), good: goodIf(d), note: T('vs. loni', 'vs last year') }, sub: `${count(s.A.late)} ${L(T('pozdě', 'late'))}` };
    }),
    card('c-if', [6, 0, 2, 2], T('Úplnost', 'In full'), 3, (s) => {
      const d = s.A.inf - s.P.inf;
      return { value: pct(s.A.inf, 1), delta: { text: pp(d), dir: dir(d), good: goodIf(d), note: T('vs. loni', 'vs last year') }, sub: `${count(s.A.short)} ${L(T('neúplně', 'incomplete'))}` };
    }),
    card('c-del', [8, 0, 2, 2], T('Dodávky', 'Deliveries'), 4, (s) => {
      const g = growth(s.A.n, s.P.n);
      return { value: count(s.A.n), delta: { text: pct(g, 1, { sign: true }), dir: dir(g), good: null, note: T('vs. loni', 'vs last year') }, sub: period(s) };
    }),
    failCard('c-fail', [10, 0, 2, 2], 5),
    {
      id: 'v-trend',
      kind: 'custom',
      title: T('OTIF po měsících', 'OTIF by month'),
      subtitle: T('Letos, loni a cíl · {<Month=>}: vždy celý rok, vybraný měsíc se jen zvýrazní', 'This year, last year and target · {<Month=>}: always the full year, a selected month is highlighted'),
      at: [2, 2, 10, 5],
      mh: 270,
      order: 20,
      data(q, h) {
        associative(h.engine);
        const cy = cyOf(q);
        if (!cy) return EMPTY;
        const rows = q.rows(MAIN, { ignore: ['year', 'month', 'reason'] });
        const line = (y) => {
          const g = groupAgg(rows.filter((r) => r.year === y), 'month');
          return MONTHS.map((m) => (g.has(m) ? g.get(m).otif : null));
        };
        const cur = line(cy);
        const prev = line(cy - 1);
        const series = [{ name: `OTIF ${cy}`, values: cur, color: h.theme.primary, area: true }];
        if (prev.some(ok)) series.push({ name: `OTIF ${cy - 1}`, values: prev, color: h.theme.py });
        series.push({ name: L(T('Cíl 95 %', 'Target 95%')), values: MONTHS.map(() => TARGET), color: h.theme.plan, dash: 'dash', width: 1.5 });
        const sel = q.values('month');
        const selKey = sel && sel.size === 1 ? [...sel][0] : null;
        const o = {
          field: 'month',
          x: MONTHS.map((m) => ({ key: m, label: monthName(m), long: monthName(m, true) })),
          series,
          format: pct1,
          axis: (v, step) => axisPct(v, step),
          min0: false,
          minSpan: 0.04,
          tipFoot: (i) => (ok(cur[i]) && ok(prev[i]) ? `${L(T('Meziročně', 'Year over year'))}: ${pp(cur[i] - prev[i])}` : null),
        };
        return {
          render(host, ctx) {
            CHARTS.line(host, o, { ...ctx, selectedKey: () => selKey });
          },
          table: { columns: ['', ...series.map((x) => x.name)], rows: MONTHS.map((m, i) => [monthName(m, true), ...series.map((x) => (ok(x.values[i]) ? pct1(x.values[i]) : '—'))]) },
        };
      },
    },
    {
      id: 'm-wh',
      kind: 'matrix',
      title: T('Sklady', 'Warehouses'),
      subtitle: T('OTIF pod cílem 95 % červeně · klik na sklad = výběr', 'OTIF below the 95% target in red · click a warehouse to select it'),
      at: [2, 7, 5, 5],
      mh: 330,
      order: 21,
      data(q, h) {
        const s = ctxOf(q, h);
        if (!s) return EMPTY;
        const cur = groupAgg(s.cur, 'warehouse');
        const prev = groupAgg(s.prev, 'warehouse');
        const vals = (a, b) => ({ n: a.n, otif: a.otif, ot: a.ot, inf: a.inf, d: b && b.n ? a.otif - b.otif : NaN });
        return {
          field: 'warehouse',
          rowHeader: T('Sklad', 'Warehouse'),
          defaultSort: { key: 'otif', dir: 'asc' },
          columns: [
            { key: 'n', label: T('Dodávky', 'Deliveries'), format: (v) => count(v), bar: true },
            { key: 'otif', label: 'OTIF', format: pct1, tone: (v) => (v >= TARGET ? 'good' : 'bad') },
            { key: 'ot', label: T('Včasnost', 'On time'), format: pct1 },
            { key: 'inf', label: T('Úplnost', 'In full'), format: pct1 },
            { key: 'd', label: T('Δ OTIF loni', 'Δ OTIF LY'), format: (v) => pp(v), tone, icon: dir },
          ],
          rows: WAREHOUSES.filter((w) => cur.has(w.id)).map((w) => ({ key: w.id, label: L(w), values: vals(cur.get(w.id), prev.get(w.id)) })),
          total: { label: T('Celkem', 'Total'), values: vals(s.A, s.P) },
        };
      },
    },
    {
      id: 'b-car',
      kind: 'bar',
      title: T('Dopravci', 'Carriers'),
      at: [7, 7, 5, 5],
      mh: 260,
      order: 22,
      data(q, h) {
        const s = ctxOf(q, h);
        if (!s) return EMPTY;
        const net = scope(q, ['carrier']); // {<Carrier=>}
        const g = groupAgg(s.cur, 'carrier');
        const items = CARRIERS.filter((c) => g.has(c.id))
          .map((c) => {
            const a = g.get(c.id);
            return {
              key: c.id,
              label: c.name,
              value: a.otif,
              target: TARGET,
              tip: {
                title: c.name,
                rows: [
                  { color: h.theme.primary, label: 'OTIF', value: pct1(a.otif) },
                  { label: T('Včasnost', 'On time'), value: pct1(a.ot) },
                  { label: T('Úplnost', 'In full'), value: pct1(a.inf) },
                  { label: T('Dodávky', 'Deliveries'), value: int(a.n) },
                  { label: T('Celá síť {<Carrier=>}', 'Network {<Carrier=>}'), value: pct1(net.A.otif) },
                ],
              },
            };
          })
          .sort((a, b) => b.value - a.value);
        return {
          field: 'carrier',
          items,
          format: pct1,
          valueLabel: 'OTIF',
          targetLabel: T('Cíl', 'Target'),
          subtitle: T(`OTIF · čárka = cíl 95 % · celá síť ${pct1(net.A.otif)}`, `OTIF · marker = 95% target · whole network ${pct1(net.A.otif)}`),
        };
      },
    },
  ],
};

const causes = {
  id: 'priciny',
  title: T('Příčiny', 'Root causes'),
  minRow: 56,
  visuals: [
    ...LISTBOXES(90),
    failCard('c-fail2', [2, 0, 2, 2], 1),
    card('c-impact', [4, 0, 2, 2], T('Dopad na OTIF', 'OTIF impact'), 2, (s, q) => {
      const imp = s.F / s.A.n;
      const d = imp - s.FP / s.P.n;
      return {
        value: pp(-imp),
        delta: { text: pp(-d), dir: dir(-d), good: goodIf(d, false), note: T('vs. loni', 'vs last year') },
        sub: q.values('reason') ? T('jen vybrané příčiny', 'selected reasons only') : T('všechny příčiny = 100 % − OTIF', 'all reasons = 100% − OTIF'),
      };
    }),
    {
      id: 't-story',
      kind: 'text',
      title: T('Co z dat plyne', 'What the data says'),
      at: [6, 0, 6, 2],
      mh: 0,
      order: 3,
      data(q, h) {
        const s = ctxOf(q, h);
        if (!s) return EMPTY;
        const paras = [];
        const P = paretoData(q);
        if (P && P.items.length > 1) {
          const [a, b] = P.items;
          paras.push([T('Dvě nejčastější příčiny – ', 'The two most frequent reasons – '), { b: a.label }, T(' a ', ' and '), { b: b.label }, T(' – stojí za ', ' – account for '), { b: pct(b.cum, 0) }, T(` nesplněných dodávek roku ${P.cy}.`, ` of failed deliveries in ${P.cy}.`)]);
        }
        let worst = null;
        for (const c of whCells(q).values()) if (c.n >= 300 && (!worst || c.fail / c.n > worst.fail / worst.n)) worst = c;
        if (worst) {
          const top = [...worst.by.entries()].sort((a, b) => b[1] - a[1])[0];
          const otif = 1 - worst.fail / worst.n;
          paras.push([T('Nejhorší měsíc skladu: ', 'Worst warehouse month: '), { b: `${whName(worst.wh)} · ${monthName(worst.m, true)} ${worst.y}` }, ' – OTIF ', otif < TARGET ? { bad: pct1(otif) } : { b: pct1(otif) }, T(', hlavně ', ', mainly '), { b: reaName(top[0]) }, ` (${pct(top[1] / worst.fail, 0)}).`]);
        }
        const net = scope(q, ['carrier']);
        let wc = null;
        for (const [id, a] of groupAgg(net.cur, 'carrier')) if (a.n >= 500 && (!wc || a.otif < wc.a.otif)) wc = { id, a };
        if (wc) paras.push([T('Nejslabší dopravce: ', 'Weakest carrier: '), { b: carName(wc.id) }, ' – OTIF ', wc.a.otif < TARGET ? { bad: pct1(wc.a.otif) } : { b: pct1(wc.a.otif) }, T(` (celá síť ${pct1(net.A.otif)}).`, ` (network ${pct1(net.A.otif)}).`)]);
        return { paragraphs: paras };
      },
    },
    {
      id: 'p-pareto',
      kind: 'custom',
      title: T('Pareto příčin', 'Pareto of reasons'),
      subtitle: T('{<Reason=>}: vždy všechny příčiny, výběr se jen zvýrazní', '{<Reason=>}: always all reasons, a selection is highlighted'),
      at: [2, 2, 5, 5],
      mh: 300,
      order: 4,
      data(q, h) {
        associative(h.engine);
        const d = paretoData(q);
        if (!d) return EMPTY;
        d.sel = q.values('reason');
        return {
          render: (host, ctx) => paretoChart(host, ctx, d),
          table: { columns: ['', L(T('Nesplněné', 'Failed')), L(T('Podíl', 'Share')), L(T('Kumulativně', 'Cumulative'))], rows: d.items.map((it) => [it.label, int(it.value), pct1(it.share), pct1(it.cum)]) },
        };
      },
    },
    {
      id: 'h-car',
      kind: 'custom',
      title: T('Dopravce × příčina', 'Carrier × reason'),
      subtitle: T('Dopad na OTIF dopravce v p. b. · klik = výběr obou', 'OTIF impact on the carrier in pp · click selects both'),
      at: [7, 2, 5, 5],
      mh: 300,
      order: 5,
      data(q, h) {
        associative(h.engine);
        const cy = cyOf(q);
        if (!cy) return EMPTY;
        const N = new Map();
        const F = new Map();
        for (const r of q.rows(MAIN, { ignore: ['carrier', 'reason', 'year'] })) {
          if (r.year !== cy) continue;
          N.set(r.carrier, (N.get(r.carrier) || 0) + r.n);
          if (r.reason) F.set(`${r.carrier}|${r.reason}`, (F.get(`${r.carrier}|${r.reason}`) || 0) + r.n);
        }
        const rows = CARRIERS.filter((c) => N.get(c.id)).map((c) => ({ key: c.id, label: c.name }));
        if (!rows.length) return EMPTY;
        const value = (c, r) => (N.get(c) ? (F.get(`${c}|${r}`) || 0) / N.get(c) : NaN);
        const reasons = q.values('reason');
        const fmt = (v) => pp(v).replace(/^\+/, '');
        const o = {
          label: T('Dopravce × příčina', 'Carrier × reason'),
          rows,
          cols: REASONS.map((x) => ({ key: x.id, label: L(x) })),
          wrapCols: true,
          minCol: 52,
          value,
          format: (v) => pct(v, 1),
          formatShort: (v) => pct(v, 0),
          rowField: 'carrier',
          rowSel: q.values('carrier'),
          colSel: (k) => (reasons ? reasons.has(k) : null),
          onRow: (k) => h.engine.toggleValue('carrier', k, { multi: true }),
          onCol: (k) => h.engine.toggleValue('reason', k, { multi: true }),
          onCell: (c, r) => selectCell(h.engine, { carrier: c, reason: r }),
          legend: T(`Dopad ${cy}:`, `Impact ${cy}:`),
          tip: (r, c, v) => ({
            title: `${r.label} · ${c.label}`,
            rows: [
              { label: T('Dopad na OTIF dopravce', 'Impact on carrier OTIF'), value: fmt(-v) },
              { label: T('Nesplněné dodávky', 'Failed deliveries'), value: int(F.get(`${r.key}|${c.key}`) || 0) },
              { label: T('Dodávky dopravce', 'Carrier deliveries'), value: int(N.get(r.key)) },
            ],
          }),
        };
        return {
          render: (host, ctx) => heatChart(host, ctx, o),
          table: { columns: ['', ...o.cols.map((c) => c.label)], rows: rows.map((r) => [r.label, ...o.cols.map((c) => pct(value(r.key, c.key), 1))]) },
        };
      },
    },
    {
      id: 'h-wh',
      kind: 'custom',
      title: T('Nesplněné dodávky: sklad × měsíc', 'Failed deliveries: warehouse × month'),
      subtitle: T('Podíl dodávek mimo OTIF · ignoruje výběr skladu a období (jen ho zvýrazní) · s výběrem příčiny jen ta příčina', 'Share of deliveries missing OTIF · ignores the warehouse and period selection (highlights it) · with a reason selected, that reason only'),
      at: [2, 7, 10, 5],
      mh: 330,
      order: 6,
      data(q, h) {
        associative(h.engine);
        const cells = whCells(q);
        if (!cells.size) return EMPTY;
        const years = q.values('year');
        const months = q.values('month');
        const value = (w, k) => {
          const c = cells.get(`${w}|${k}`);
          return c && c.n ? c.fsel / c.n : NaN;
        };
        const o = {
          label: T('Heatmapa sklad × měsíc', 'Heatmap warehouse × month'),
          rows: WAREHOUSES.map((w) => ({ key: w.id, label: L(w) })),
          cols: YM.map((c) => ({ key: c.key, label: monthName(c.m), long: `${monthName(c.m, true)} ${c.y}` })),
          groups: YEARS.map((y) => ({ label: String(y), from: YM.findIndex((c) => c.y === y) })),
          minCol: 30,
          value,
          format: (v) => pct(v, 1),
          formatShort: (v) => pct(v, 0),
          rowField: 'warehouse',
          rowSel: q.values('warehouse'),
          colSel: (k) => {
            if (!years && !months) return null;
            const [y, m] = k.split('-').map(Number);
            return (!years || years.has(y)) && (!months || months.has(m));
          },
          onRow: (w) => h.engine.toggleValue('warehouse', w, { multi: true }),
          onCol: (k) => {
            const [y, m] = k.split('-').map(Number);
            selectCell(h.engine, { year: y, month: m });
          },
          onCell: (w, k) => {
            const [y, m] = k.split('-').map(Number);
            selectCell(h.engine, { warehouse: w, year: y, month: m });
          },
          legend: q.values('reason') ? T('Vybrané příčiny:', 'Selected reasons:') : T('Mimo OTIF:', 'Missing OTIF:'),
          tip: (r, c, v) => {
            const x = cells.get(`${r.key}|${c.key}`);
            return {
              title: `${r.label} · ${c.long}`,
              rows: [
                { label: 'OTIF', value: pct1(1 - x.fail / x.n) },
                { label: q.values('reason') ? T('Vybrané příčiny', 'Selected reasons') : T('Mimo OTIF', 'Missing OTIF'), value: pct1(v) },
                { label: T('Dodávky', 'Deliveries'), value: int(x.n) },
              ],
            };
          },
        };
        return {
          render: (host, ctx) => heatChart(host, ctx, o),
          table: { columns: ['', ...WAREHOUSES.map((w) => L(w))], rows: YM.map((c) => [`${monthName(c.m, true)} ${c.y}`, ...WAREHOUSES.map((w) => pct1(value(w.id, c.key)))]) },
        };
      },
    },
  ],
};

const clients = {
  id: 'klienti',
  title: T('Klienti', 'Clients'),
  minRow: 56,
  visuals: [
    ...LISTBOXES(90),
    {
      id: 'b-seg',
      kind: 'bar',
      title: T('OTIF podle segmentu', 'OTIF by segment'),
      subtitle: T('Čárka = SLA segmentu · barvy segmentů platí i vpravo', 'Marker = segment SLA · segment colours apply on the right too'),
      at: [2, 0, 4, 5],
      mh: 260,
      order: 1,
      data(q, h) {
        const s = ctxOf(q, h);
        if (!s) return EMPTY;
        const g = groupAgg(s.cur, 'segment');
        const items = SEGMENTS.map((S, i) => ({ S, i }))
          .filter(({ S }) => g.has(S.id))
          .map(({ S, i }) => {
            const a = g.get(S.id);
            return {
              key: S.id,
              label: L(S),
              value: a.otif,
              target: S.sla,
              color: h.theme.data[i],
              tip: { title: L(S), rows: [{ color: h.theme.data[i], label: 'OTIF', value: pct1(a.otif) }, { label: 'SLA', value: pct(S.sla, 0) }, { label: T('Odchylka', 'Gap'), value: pp(a.otif - S.sla) }, { label: T('Dodávky', 'Deliveries'), value: int(a.n) }] },
            };
          });
        return { field: 'segment', items, format: pct1, valueLabel: 'OTIF', targetLabel: 'SLA' };
      },
    },
    {
      id: 's-cli',
      kind: 'scatter',
      title: T('Klienti: objem a plnění SLA', 'Clients: volume and SLA'),
      subtitle: T('Pod nulou = OTIF pod smluvním SLA · velikost = nesplněné dodávky', 'Below zero = OTIF under the contract SLA · size = failed deliveries'),
      at: [6, 0, 6, 5],
      mh: 300,
      order: 2,
      data(q, h) {
        const s = ctxOf(q, h);
        if (!s) return EMPTY;
        const g = groupAgg(s.cur, 'client');
        const points = CLIENTS.filter((c) => g.has(c.id)).map((c) => {
          const a = g.get(c.id);
          return { key: c.id, label: c.name, x: a.n, y: a.otif - SEG[c.seg].sla, size: Math.max(1, a.fail), color: h.theme.data[SEGMENTS.indexOf(SEG[c.seg])] };
        });
        return {
          field: 'client',
          points,
          xLabel: T('Dodávky', 'Deliveries'),
          yLabel: T('OTIF − SLA', 'OTIF − SLA'),
          xFormat: int,
          yFormat: (v) => pp(v),
          xAxis: (v) => (v < 0 || v > Math.max(...points.map((p) => p.x)) * 1.1 ? '' : axis(v)),
          yAxis: (v) => pp(v, 0),
          sizeLabel: T('Nesplněné', 'Failed'),
          sizeFormat: int,
          refY: 0,
        };
      },
    },
    {
      id: 'x-cli',
      kind: 'table',
      title: T('Klienti a SLA', 'Clients and SLA'),
      subtitle: T('Seřazeno od největšího zaostání za SLA · klik na klienta = výběr', 'Sorted by the largest SLA gap · click a client to select it'),
      at: [2, 5, 10, 7],
      mh: 470,
      order: 3,
      data(q, h) {
        const s = ctxOf(q, h);
        if (!s) return EMPTY;
        const cur = groupAgg(s.cur, 'client');
        const prev = groupAgg(s.prev, 'client');
        const top = new Map();
        for (const r of s.withReason) {
          if (r.year !== s.cy || !r.reason) continue;
          const m = top.get(r.client) || new Map();
          m.set(r.reason, (m.get(r.reason) || 0) + r.n);
          top.set(r.client, m);
        }
        const rows = CLIENTS.filter((c) => cur.has(c.id)).map((c) => {
          const a = cur.get(c.id);
          const b = prev.get(c.id);
          const t = top.has(c.id) ? [...top.get(c.id).entries()].sort((x, y) => y[1] - x[1])[0] : null;
          const sla = SEG[c.seg].sla;
          return {
            key: c.id,
            label: c.name,
            values: { seg: segName(c.seg), n: a.n, otif: a.otif, sla, gap: a.otif - sla, d: b && b.n ? a.otif - b.otif : NaN, top: t ? `${reaName(t[0])} (${pct(t[1] / a.fail, 0)})` : '—' },
          };
        });
        return {
          field: 'client',
          rowHeader: T('Klient', 'Client'),
          defaultSort: { key: 'gap', dir: 'asc' },
          compact: true,
          columns: [
            { key: 'seg', label: T('Segment', 'Segment'), align: 'left' },
            { key: 'n', label: T('Dodávky', 'Deliveries'), format: int, bar: true },
            { key: 'otif', label: 'OTIF', format: pct1, tone: (v, r) => (r && ok(r.values.sla) ? (v >= r.values.sla ? 'good' : 'bad') : null) },
            { key: 'sla', label: 'SLA', format: (v) => pct(v, 0) },
            { key: 'gap', label: T('Odchylka od SLA', 'Gap to SLA'), format: (v) => pp(v), tone, icon: dir },
            { key: 'd', label: T('Δ OTIF loni', 'Δ OTIF LY'), format: (v) => pp(v), tone, icon: dir },
            { key: 'top', label: T('Hlavní příčina', 'Top reason'), align: 'left' },
          ],
          rows,
          total: { label: T('Celkem', 'Total'), values: { seg: '', n: s.A.n, otif: s.A.otif, sla: NaN, gap: NaN, d: s.A.otif - s.P.otif, top: '' } },
        };
      },
    },
  ],
};

/* =====================================================================
   „JAK JE TO POSTAVENÉ“
   ===================================================================== */

const LQ = (e) => e.query('__about');
const liveS = (fn, ignore) => (e) => {
  const s = scope(LQ(e), ignore);
  return s ? fn(s, LQ(e)) : '—';
};
const c = (cs, en) => `// ${L(T(cs, en))}`;
const qcode = (title, fn, live, note) => ({ code: { title, lang: 'qlik', get code() { return fn(); }, live, note } });

function statesBlock(host, ctx) {
  const e = ctx.engine;
  const STATES = [
    ['selected', T('Vybráno', 'Selected'), T('zelená – hodnota, kterou jste vybrali', 'green – a value you selected')],
    ['possible', T('Možné', 'Possible'), T('bílá – souvisí s výběry v ostatních polích', 'white – associated with the selections in other fields')],
    ['alternative', T('Alternativní', 'Alternative'), T('světle šedá – stejné pole jako výběr; šla by vybrat místo něj', 'light grey – same field as a selection; could be selected instead')],
    ['excluded', T('Vyloučené', 'Excluded'), T('tmavě šedá – s výběry v jiných polích nemá žádnou asociaci', 'dark grey – no association with the selections in other fields')],
    ['selexcl', T('Vybráno, ale vyloučeno', 'Selected excluded'), T('šrafovaná – vybraná dřív, než ji vyloučil výběr v jiném poli', 'hatched – selected before a selection in another field excluded it')],
  ];
  host.append(el('ul', { class: 'kg-legend' }, ...STATES.map(([k, name, desc]) => el('li', {}, el('span', { class: `kg-st is-${k}` }, L(name)), el('span', {}, L(desc))))));
  host.append(el('p', { class: 'kg-now' }, L(T('Stav polí právě teď (mění se s výběry):', 'Field states right now (they change with your selections):'))));
  for (const f of ['warehouse', 'carrier', 'month']) {
    const def = e.fieldDefs[f];
    const chips = [...e.states(f, MAIN).entries()].map(([v, st]) => el('span', { class: `kg-st is-${st}`, title: ctx.t.states[st] }, L(def.format ? def.format(v) : v)));
    host.append(el('div', { class: 'kg-states' }, el('span', { class: 'kg-f' }, L(def.label)), ...chips));
  }
}

const about = [
  {
    id: 'brief',
    title: T('Zadání', 'Brief'),
    blocks: [
      { p: T('Kargova Logistics je fiktivní firma smluvní logistiky (3PL): šest skladů, pět dopravců a patnáct klientů v pěti segmentech. Aplikaci používá ředitel provozu, vedoucí skladů, manažer dopravy a key account manažeři na týdenní poradě kvality. Hlavní metrika je OTIF – dodávka je v pořádku, jen když dorazí včas (do slíbeného data) a zároveň v plném rozsahu.', 'Kargova Logistics is a fictional contract logistics company (3PL): six warehouses, five carriers and fifteen clients in five segments. Operations, warehouse managers, the transport manager and key account managers use the app in their weekly quality review. The key metric is OTIF – a delivery counts only if it arrives on time (by the promised date) and in full.') },
      { h: T('Otázky, na které aplikace odpovídá', 'Questions the app answers') },
      {
        ul: [
          T('Plníme cíl OTIF 95 % a jsme na tom líp než loni? (list Přehled)', 'Are we hitting the 95% OTIF target, and are we better than last year? (Overview sheet)'),
          T('Který sklad nebo dopravce OTIF táhne dolů? (Přehled)', 'Which warehouse or carrier drags OTIF down? (Overview)'),
          T('Které příčiny stojí nejvíc procentních bodů a kdy a kde vrcholí? (Příčiny)', 'Which reasons cost the most percentage points, and when and where do they peak? (Root causes)'),
          T('Kteří klienti jsou pod smluvním SLA? (Klienti)', 'Which clients are below their contract SLA? (Clients)'),
        ],
      },
      { h: T('Jak aplikaci používat', 'How to use it') },
      {
        ul: [
          T('Klik na hodnotu v seznamu vlevo nebo na prvek grafu je výběr – jako v Qlik Sense. Výběry platí na všech listech a ukazuje je lišta Výběry nahoře; křížkem je zrušíte.', 'A click on a value in the lists on the left or on a chart element is a selection – as in Qlik Sense. Selections apply to every sheet and appear in the Selections bar at the top; the cross clears them.'),
          T('Barvy v seznamech ukazují asociace: zelená vybráno, bílá možné, světle šedá alternativní, tmavě šedá vyloučené (záložka Výběry).', 'Colours in the lists show associations: green selected, white possible, light grey alternative, dark grey excluded (Selections tab).'),
          T('Listy přepínáte šipkami vpravo nahoře. Aplikace se otevírá s výběrem roku 2026.', 'Switch sheets with the arrows at the top right. The app opens with 2026 selected.'),
          T('Některé objekty schválně ignorují část výběrů (set analysis) – vždy to říká jejich podtitulek, např. {<Month=>}.', 'Some objects deliberately ignore part of the selections (set analysis) – their subtitle always says so, e.g. {<Month=>}.'),
          T('Ikona tabulky u objektu ukáže data, ze kterých vznikl.', 'The table icon on an object shows the data behind it.'),
        ],
      },
      { note: T('Firma, klienti, dopravci i všechna čísla jsou vymyšlené. Data se generují v prohlížeči deterministicky (leden 2025 – listopad 2026), aby se aplikace chovala jako skutečná. Vzhled napodobuje Qlik Sense, běží ale na vlastním prohlížeči reportů.', 'The company, clients, carriers and all figures are fictional. The data is generated in the browser deterministically (January 2025 – November 2026) so the app behaves like a real one. It mimics the Qlik Sense look but runs on a custom report viewer.') },
    ],
  },
  {
    id: 'states',
    title: T('Výběry', 'Selections'),
    blocks: [
      { p: T('Power BI filtruje po vztazích daným směrem. Qlik drží jednu množinu „možných“ řádků a každou hodnotu každého pole obarví podle toho, jak s výběrem souvisí. Proto je vidět i to, co s výběrem nesouvisí – a to je často ta zajímavá informace.', 'Power BI filters along relationships in a set direction. Qlik keeps one set of “possible” rows and colours every value of every field by how it relates to the selection. So you also see what is not related – often the interesting part.') },
      { custom: statesBlock },
      { h: T('Zkuste si to', 'Try it') },
      {
        ul: [
          T('Rok 2026 je vybraný: prosinec je v seznamu měsíců tmavě šedý (vyloučený) – data jsou do listopadu. Rok 2025 je světle šedý (alternativní).', '2026 is selected: December is dark grey (excluded) in the month list – the data ends in November. 2025 is light grey (alternative).'),
          T('Vyberte sklad Pardubice: Beta Cargo, Gama Trans a Omega Freight zešednou – z Pardubic nejezdí. Seznam se přeřadí: vybrané a možné hodnoty nahoru.', 'Select the Pardubice warehouse: Beta Cargo, Gama Trans and Omega Freight turn grey – they do not run from Pardubice. The list re-sorts with selected and possible values on top.'),
          T('Klik na vyloučenou hodnotu výběr nerozbije: jako v Qlik Sense se zruší výběry, které s ní nejdou dohromady (prosinec zruší rok 2026 a ukáže prosinec 2025).', 'A click on an excluded value does not break the selection: as in Qlik Sense, the selections that conflict with it are cleared (December clears 2026 and shows December 2025).'),
          T('Rok se vybírá vždy jen jeden – srovnání s loňskem stojí na Max(Year).', 'Only one year is selected at a time – the comparison with last year relies on Max(Year).'),
        ],
      },
      { note: T('Grafy, které slouží jako mapa celku (trend, Pareto, heatmapy), ignorují výběr ve vlastní dimenzi a vybranou hodnotu jen zvýrazní. Ostatní objekty se výběrem filtrují včetně sebe sama – klik na sloupec dopravce nechá v grafu jen jeho.', 'Charts that act as a map of the whole (trend, Pareto, heatmaps) ignore the selection in their own dimension and only highlight the selected value. Other objects filter themselves too – a click on a carrier bar leaves only that carrier in the chart.') },
    ],
  },
  {
    id: 'model',
    title: T('Datový model', 'Data model'),
    blocks: [
      { p: T('Asociativní model: Qlik spojí tabulky automaticky přes pole se stejným názvem. Každá vazba je právě jedno společné pole (popisek na čáře) a výběr se šíří oběma směry – i z dimenze přes fakt do jiné dimenze.', 'An associative model: Qlik links tables automatically through fields with the same name. Each link is exactly one shared field (the label on the line), and a selection propagates both ways – even from a dimension through the fact to another dimension.') },
      {
        model: {
          width: 780,
          height: 450,
          boxW: 136,
          legend: false,
          tables: [
            { id: 'cal', name: T('Kalendář', 'Calendar'), kind: 'dim', cols: ['DeliveryDate', 'Year', 'Month', 'YearMonth'], x: 20, y: 0 },
            { id: 'rea', name: T('Příčiny', 'Reasons'), kind: 'dim', cols: ['ReasonID', 'Reason', 'ReasonGroup'], x: 80, y: 0 },
            { id: 'wh', name: T('Sklady', 'Warehouses'), kind: 'dim', cols: ['WarehouseID', 'Warehouse', 'Region', 'DailyCapacity'], x: 0, y: 50 },
            { id: 'del', name: T('Dodávky (fakt)', 'Deliveries (fact)'), kind: 'fact', cols: ['DeliveryID', 'DeliveryDate', 'WarehouseID', 'CarrierID', 'ClientID', 'ReasonID', 'OnTimeFlag', 'InFullFlag', 'OTIFFlag'], x: 50, y: 50 },
            { id: 'car', name: T('Dopravci', 'Carriers'), kind: 'dim', cols: ['CarrierID', 'Carrier', 'Mode'], x: 100, y: 50 },
            { id: 'cli', name: T('Klienti', 'Clients'), kind: 'dim', cols: ['ClientID', 'Client', 'Segment'], x: 50, y: 100 },
            { id: 'seg', name: T('Segmenty', 'Segments'), kind: 'dim', cols: ['Segment', 'SLA_OTIF'], x: 100, y: 100 },
          ],
          rels: [
            { from: 'cal', to: 'del', card: '1:*', both: true, label: 'DeliveryDate' },
            { from: 'rea', to: 'del', card: '1:*', both: true, label: 'ReasonID' },
            { from: 'wh', to: 'del', card: '1:*', both: true, label: 'WarehouseID' },
            { from: 'car', to: 'del', card: '1:*', both: true, label: 'CarrierID' },
            { from: 'cli', to: 'del', card: '1:*', both: true, label: 'ClientID' },
            { from: 'seg', to: 'cli', card: '1:*', both: true, label: 'Segment' },
          ],
        },
      },
      { p: T('Oranžová hlavička = faktová tabulka (jeden řádek = jedna dodávka), šedá = dimenze. Šipky oběma směry: asociace nemají směr filtru. ReasonID je u dodávek v OTIF prázdné (null) – proto výběr příčiny dodávky v pořádku vyloučí a KPI OTIF ho musí ignorovat.', 'Orange header = fact table (one row = one delivery), grey = dimensions. Arrows both ways: associations have no filter direction. ReasonID is empty (null) for deliveries in OTIF – so selecting a reason excludes the good deliveries, and the OTIF KPI has to ignore it.') },
      { h: T('Jak se vyhnout syntetickým klíčům a smyčkám', 'Avoiding synthetic keys and loops') },
      {
        ul: [
          T('Syntetický klíč vznikne, když dvě tabulky sdílejí víc než jedno pole – třeba kdyby Dodávky i Sklady měly pole Region. Qlik pak vytvoří tabulku $Syn se všemi kombinacemi. Řešení: přejmenovat (DeliveryRegion), QUALIFY, nebo jeden složený klíč přes AutoNumber().', 'A synthetic key appears when two tables share more than one field – e.g. if both Deliveries and Warehouses had a Region field. Qlik then builds a $Syn table of all combinations. Fix: rename (DeliveryRegion), QUALIFY, or one composite key via AutoNumber().'),
          T('Smyčka by vznikla, kdyby Klienti měli i WarehouseID (domovský sklad): ke skladu by vedly dvě cesty a Qlik by jednu vazbu odpojil. Pole se proto jmenuje HomeWarehouseID.', 'A loop would appear if Clients also had WarehouseID (home warehouse): two paths would lead to the warehouse and Qlik would cut one link. So the field is named HomeWarehouseID.'),
          T('Jedno datum v kalendáři: DeliveryDate = slíbené datum dodání. Skutečné datum (DeliveredDate) zůstává jen v QVD pod vlastním názvem, s kalendářem se nespojí.', 'One date in the calendar: DeliveryDate = the promised delivery date. The actual date (DeliveredDate) stays in the QVD under its own name and does not link to the calendar.'),
          T('Jedna hlavní příčina na dodávku, ReasonID přímo ve faktu. Vedlejší příčiny by šly do vlastní tabulky přes DeliveryID; Count(DISTINCT DeliveryID) by zůstal správný, součty přes příčiny už ne.', 'One primary reason per delivery, ReasonID directly in the fact. Secondary reasons would go into their own table via DeliveryID; Count(DISTINCT DeliveryID) would stay correct, sums across reasons would not.'),
        ],
      },
    ],
  },
  {
    id: 'set',
    title: 'Set analysis',
    blocks: [
      { p: T('Hodnota vpravo nahoře u každého výrazu se počítá z aktuálních výběrů. Změňte výběr (třeba příčinu nebo měsíc) a vraťte se sem: OTIF zůstane, počet selhání se změní. $(=…) se vyhodnotí jednou pro celý objekt ještě před výpočtem.', 'The value at the top right of each expression is computed from the current selections. Change a selection (a reason or a month) and come back: OTIF stays, the failure count changes. $(=…) is evaluated once per object before the calculation.') },
      qcode('OTIF %', () => `${c('výběr příčiny se ignoruje (Reason=)', 'the reason selection is ignored (Reason=)')}
Count({<Reason=, OTIFFlag={1}, Year={$(=Max(Year))}>} DISTINCT DeliveryID)
  / Count({<Reason=, Year={$(=Max(Year))}>} DISTINCT DeliveryID)`, liveS((s) => pct1(s.A.otif))),
      qcode(T('Pozdní či neúplné', 'Late or incomplete'), () => `${c('výběr příčiny se uplatní – počítá jen vybrané příčiny', 'the reason selection applies – counts the selected reasons only')}
Count({<OTIFFlag={0}, Year={$(=Max(Year))}>} DISTINCT DeliveryID)`, liveS((s) => int(s.F))),
      qcode(T('Trend po měsících', 'Trend by month'), () => `${c('dimenze Month; výběr měsíce se ignoruje, graf ukáže celý rok', 'dimension Month; the month selection is ignored, the chart shows the full year')}
Count({<Month=, Reason=, OTIFFlag={1}, Year={$(=Max(Year))}>} DISTINCT DeliveryID)
  / Count({<Month=, Reason=, Year={$(=Max(Year))}>} DISTINCT DeliveryID)`, liveS((s) => `${pct1(s.A.otif)} ${L(T('za celý rok', 'full year'))}`, ['month'])),
      qcode(T('Loni ve stejných měsících', 'Last year, same months'), () => `${c('P() = měsíce, které mají data v aktuálním roce', 'P() = the months that have data in the current year')}
Count({<Reason=, OTIFFlag={1}, Year={$(=Max(Year)-1)},
        Month=P({<Reason=, Year={$(=Max(Year))}>} Month)>} DISTINCT DeliveryID)
  / Count({<Reason=, Year={$(=Max(Year)-1)},
        Month=P({<Reason=, Year={$(=Max(Year))}>} Month)>} DISTINCT DeliveryID)`, liveS((s) => pct1(s.P.otif)), T('Bez P() by se leden–listopad 2026 srovnával s celým rokem 2025 včetně prosincové špičky.', 'Without P(), January–November 2026 would be compared with the whole of 2025, including the December peak.')),
      qcode(T('Dopad na OTIF', 'OTIF impact'), () => `${c('čitatel respektuje výběr příčiny, jmenovatel ne', 'the numerator respects the reason selection, the denominator does not')}
- Count({<OTIFFlag={0}, Year={$(=Max(Year))}>} DISTINCT DeliveryID)
  / Count({<Reason=, Year={$(=Max(Year))}>} DISTINCT DeliveryID)`, liveS((s) => pp(-s.F / s.A.n)), T('Stejná míra barví heatmapu sklad × měsíc: s vybranou příčinou ukáže, kde a kdy stála nejvíc.', 'The same measure colours the warehouse × month heatmap: with a reason selected it shows where and when it cost most.')),
      qcode(T('Celá síť pro srovnání dopravců', 'Network benchmark for carriers'), () => `${c('výběr dopravce se ignoruje – čárka v tooltipu i podtitulku', 'the carrier selection is ignored – used in the tooltip and subtitle')}
Count({<Carrier=, Reason=, OTIFFlag={1}, Year={$(=Max(Year))}>} DISTINCT DeliveryID)
  / Count({<Carrier=, Reason=, Year={$(=Max(Year))}>} DISTINCT DeliveryID)`, liveS((s) => pct1(s.A.otif), ['carrier'])),
      qcode(T('Pareto – kumulativní podíl', 'Pareto – cumulative share'), () => `${c('dimenze Reason seřazená sestupně podle počtu selhání', 'dimension Reason sorted by failure count, descending')}
RangeSum(Above(Count({<Reason=, OTIFFlag={0}, Year={$(=Max(Year))}>} DISTINCT DeliveryID), 0, RowNo()))
  / Count({<Reason=, OTIFFlag={0}, Year={$(=Max(Year))}>} DISTINCT TOTAL DeliveryID)`, (e) => {
        const d = paretoData(LQ(e));
        return d && d.items.length > 1 ? `${L(T('první dvě', 'top two'))} ${pct1(d.items[1].cum)}` : '—';
      }),
    ],
  },
  {
    id: 'script',
    title: T('Load skript', 'Load script'),
    blocks: [
      { p: T('Tři vrstvy QVD, každá jako samostatná úloha v řetězu reloadů: 1) extract stáhne z TMS jen změněné dodávky do raw QVD, 2) transform je vyčistí, namapuje kódy a spočítá příznaky OTIF do clean QVD, 3) aplikace čte jen clean QVD a staví asociativní model.', 'Three QVD layers, each a separate task in the reload chain: 1) extract pulls only changed deliveries from the TMS into a raw QVD, 2) transform cleans them, maps codes and computes the OTIF flags into a clean QVD, 3) the app reads only clean QVDs and builds the associative model.') },
      qcode(T('1) Extract – inkrementálně', '1) Extract – incremental'), () => `LET vRaw = 'lib://Kargova_QVD/1_raw';

${c('poslední změna, která už je v QVD', 'the latest change already in the QVD')}
IF FileSize('$(vRaw)/Deliveries.qvd') > 0 THEN
  LastLoad:
  LOAD Max(ModifiedDate) AS MaxModified
  FROM [$(vRaw)/Deliveries.qvd] (qvd);
  LET vLastReload = Timestamp(Peek('MaxModified', 0, 'LastLoad'), 'YYYY-MM-DD hh:mm:ss');
  DROP TABLE LastLoad;
ELSE
  LET vLastReload = '2024-01-01 00:00:00';   ${c('první plné načtení', 'first full load')}
END IF

LIB CONNECT TO 'Kargova_TMS';

Deliveries:
SQL SELECT DeliveryID, WarehouseCode, CarrierCode, ClientCode,
       PromisedDate, DeliveredDate, QtyOrdered, QtyDelivered,
       ExceptionCode, ModifiedDate
FROM dbo.Deliveries
WHERE ModifiedDate >= '$(vLastReload)';

${c('historie: jen dodávky, které v deltě nejsou (změněné přepíše delta)', 'history: only deliveries not in the delta (the delta replaces changed ones)')}
IF FileSize('$(vRaw)/Deliveries.qvd') > 0 THEN
  Concatenate (Deliveries)
  LOAD * FROM [$(vRaw)/Deliveries.qvd] (qvd)
  WHERE NOT Exists(DeliveryID);
END IF

STORE Deliveries INTO [$(vRaw)/Deliveries.qvd] (qvd);
DROP TABLE Deliveries;`, null, T('Smazané dodávky delta nezachytí – jednou za noc se proto výsledek zúží Inner Join se seznamem DeliveryID, které v TMS ještě existují.', 'The delta does not catch deleted deliveries – so once a night the result is narrowed with an Inner Join to the DeliveryIDs that still exist in the TMS.')),
      qcode(T('2) Transform – ApplyMap a příznaky OTIF', '2) Transform – ApplyMap and OTIF flags'), () => `LET vRaw   = 'lib://Kargova_QVD/1_raw';
LET vClean = 'lib://Kargova_QVD/2_clean';

${c('40+ kódů výjimek z WMS a TMS → 6 příčin', '40+ exception codes from the WMS and TMS → 6 reasons')}
MapReason:
MAPPING LOAD ExceptionCode, ReasonID
FROM [$(vRaw)/ExceptionCodes.qvd] (qvd);

${c('dopravce má v TMS víc kódů (pobočky) → jeden CarrierID', 'a carrier has several TMS codes (depots) → one CarrierID')}
MapCarrier:
MAPPING LOAD CarrierCode, CarrierID
FROM [$(vRaw)/CarrierCodes.qvd] (qvd);

Deliveries:
LOAD
    DeliveryID,
    Date(Floor(PromisedDate))                      AS DeliveryDate,
    Upper(Trim(WarehouseCode))                     AS WarehouseID,
    ApplyMap('MapCarrier', CarrierCode, 'OTHER')   AS CarrierID,
    ClientCode                                     AS ClientID,
    If(Floor(DeliveredDate) <= Floor(PromisedDate), 1, 0) AS OnTimeFlag,
    If(QtyDelivered >= QtyOrdered, 1, 0)           AS InFullFlag,
    If(Floor(DeliveredDate) <= Floor(PromisedDate)
       and QtyDelivered >= QtyOrdered, 1, 0)       AS OTIFFlag,
    ${c('příčina jen u dodávek mimo OTIF, jinak null', 'a reason only for deliveries missing OTIF, otherwise null')}
    If(Floor(DeliveredDate) > Floor(PromisedDate) or QtyDelivered < QtyOrdered,
       ApplyMap('MapReason', ExceptionCode, 'UNK')) AS ReasonID
FROM [$(vRaw)/Deliveries.qvd] (qvd)
WHERE Not IsNull(DeliveredDate);                   ${c('jen dokončené dodávky', 'completed deliveries only')}

STORE Deliveries INTO [$(vClean)/Deliveries.qvd] (qvd);
DROP TABLE Deliveries;`, null, T('ApplyMap s výchozí hodnotou (UNK, OTHER) nespadne na novém kódu – ten se objeví jako „neurčeno“ a hlídá ho kontrola kvality dat.', 'ApplyMap with a default (UNK, OTHER) does not fail on a new code – it shows up as “unknown” and a data-quality check watches it.')),
      qcode(T('3) Model – aplikace a kalendář', '3) Model – app and calendar'), () => `LET vClean = 'lib://Kargova_QVD/2_clean';

Deliveries: LOAD * FROM [$(vClean)/Deliveries.qvd] (qvd);
Warehouses: LOAD WarehouseID, Warehouse, Region, DailyCapacity FROM [$(vClean)/Warehouses.qvd] (qvd);
Carriers:   LOAD CarrierID, Carrier, Mode FROM [$(vClean)/Carriers.qvd] (qvd);
Clients:    LOAD ClientID, Client, Segment FROM [$(vClean)/Clients.qvd] (qvd);
Segments:   LOAD Segment, SLA_OTIF FROM [$(vClean)/Segments.qvd] (qvd);
Reasons:    LOAD ReasonID, Reason, ReasonGroup FROM [$(vClean)/Reasons.qvd] (qvd);

${c('kalendář jen pro data, která v modelu jsou', 'a calendar only for the dates in the model')}
Range:
LOAD Min(FieldValue('DeliveryDate', RecNo())) AS MinDate,
     Max(FieldValue('DeliveryDate', RecNo())) AS MaxDate
AUTOGENERATE FieldValueCount('DeliveryDate');
LET vMin = Peek('MinDate', 0, 'Range');
LET vMax = Peek('MaxDate', 0, 'Range');
DROP TABLE Range;

Calendar:
LOAD DeliveryDate,
     Year(DeliveryDate)                         AS Year,
     Month(DeliveryDate)                        AS Month,
     Date(MonthStart(DeliveryDate), 'MMM YYYY') AS YearMonth;
LOAD Date($(vMin) + IterNo() - 1) AS DeliveryDate
AUTOGENERATE 1 WHILE $(vMin) + IterNo() - 1 <= $(vMax);`, null, T('Názvy polí jsou záměrně stejné jen u klíčů – asociace tak vzniknou přesně tam, kde mají. Month() vrací duální hodnotu (text i číslo), proto v set analysis funguje i P() a řazení měsíců.', 'Field names match only for keys on purpose – so associations form exactly where they should. Month() returns a dual value (text and number), which is why P() and month sorting work in set analysis.')),
    ],
  },
  {
    id: 'decisions',
    title: T('Rozhodnutí', 'Decisions'),
    blocks: [
      {
        decisions: [
          {
            q: T('OTIF se počítá v transform vrstvě, ne v grafu', 'OTIF is computed in the transform layer, not in the chart'),
            a: T('Příznaky 0/1 v clean QVD jsou jedna definice pro všechny aplikace a výrazy zůstanou jednoduché a rychlé. Pravidlo je dohodnuté s klienty: včas = nejpozději v slíbený den, v plném rozsahu = dodané množství ≥ objednané; dělená dodávka je neúplná, i když zbytek dorazí druhý den.', 'The 0/1 flags in the clean QVD are one definition for every app, and expressions stay simple and fast. The rule is agreed with clients: on time = no later than the promised day, in full = delivered quantity ≥ ordered; a split delivery is not in full even if the rest arrives the next day.'),
          },
          {
            q: T('Set analysis jen tam, kde to uživatel vidí', 'Set analysis only where the user can see it'),
            a: T('Objekt, který ignoruje výběr, to říká v podtitulku ({<Reason=>}, {<Month=>}). Jinak asociativní logika překvapí: uživatel vybere příčinu a OTIF by spadl na nulu, protože všechny vybrané dodávky selhaly.', 'An object that ignores a selection says so in its subtitle ({<Reason=>}, {<Month=>}). Otherwise the associative logic surprises: the user selects a reason and OTIF would drop to zero, because every selected delivery failed.'),
          },
          {
            q: T('Max(Year) místo pevného roku, loňsko přes P()', 'Max(Year) instead of a fixed year, last year via P()'),
            a: T('Aplikace funguje 1. ledna bez úprav a srovnání je férové: leden–listopad proti lednu–listopadu. Rok se vybírá jen jeden, jinak by Max(Year) tiše vybral pozdější ze dvou.', 'The app works on 1 January without changes and the comparison is fair: January–November against January–November. Only one year can be selected, otherwise Max(Year) would silently pick the later of two.'),
          },
          {
            q: T('Jedna hlavní příčina na dodávku', 'One primary reason per delivery'),
            a: T('Pareto pak dává součet 100 % a nic se nepočítá dvakrát. Mapování 40+ provozních kódů na 6 příčin vlastní provoz; nový kód spadne do UNK, ne mimo report.', 'The Pareto then sums to 100% and nothing is counted twice. Operations owns the mapping of 40+ codes to 6 reasons; a new code falls into UNK, not out of the report.'),
          },
          {
            q: T('Heatmapa s jednou škálou a jedním odstínem', 'A heatmap with one scale and one hue'),
            a: T('Škála je společná pro celou mřížku (ne po sloupcích), takže se dají porovnat měsíce i sklady. Brno v říjnu a listopadu 2026 je vidět na první pohled: nový e-commerce klient od září a sklad nad kapacitou.', 'The scale is shared by the whole grid (not per column), so months and warehouses can be compared. Brno in October and November 2026 stands out at a glance: a new e-commerce client since September and a warehouse above capacity.'),
          },
          {
            q: T('Inkrementální extract a tři vrstvy QVD', 'Incremental extract and three QVD layers'),
            a: T('TMS se ptáme jen na změny, reload aplikace trvá sekundy a clean QVD může číst i další aplikace (scorecard dopravců) bez nového dotazu do zdroje.', 'The TMS is queried for changes only, the app reload takes seconds, and other apps (a carrier scorecard) can read the clean QVDs without another query to the source.'),
          },
          {
            q: T('Section Access pro klienty', 'Section Access for clients'),
            a: T('Stejnou aplikaci lze sdílet s klienty: Section Access omezí data podle ClientID, takže klient vidí jen své dodávky a svoje SLA, Kargova vidí vše.', 'The same app can be shared with clients: Section Access reduces the data by ClientID, so a client sees only their deliveries and SLA, while Kargova sees everything.'),
          },
        ],
      },
    ],
  },
];

/* =====================================================================
   DEFINICE REPORTU
   ===================================================================== */

const S = '.pv[data-report="kargova"]';
const css = `
${S} .ql-item{min-height:25px;font-size:12.5px}
${S} .pv-visual[data-vid="lb-year"]{padding:4px 8px}
${S} .pv-visual[data-vid="lb-year"] .ps{gap:2px}
${S} .pv-visual[data-vid="lb-year"] .ps-head{min-height:18px}
${S} [data-vid="lb-year"] .ql-list,${S} [data-vid="lb-month"] .ql-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start}
${S} [data-vid="lb-month"] .ql-list{grid-template-columns:repeat(4,minmax(0,1fr))}
${S} [data-vid="lb-year"] .ql-item,${S} [data-vid="lb-month"] .ql-item{justify-content:center;padding:0 2px;box-shadow:inset -1px 0 0 var(--pv-line-2)}
${S} [data-vid="lb-year"] .ql-check,${S} [data-vid="lb-month"] .ql-check{display:none}
${S} .kg-scroll{width:100%;height:100%;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain}
${S} .kg-hit{cursor:pointer}
${S} .kg-legend{display:grid;gap:7px;margin:6px 0 14px;padding:0;list-style:none;font-size:13px;color:var(--pv-ink-soft)}
${S} .kg-legend li{display:grid;grid-template-columns:minmax(120px,170px) 1fr;gap:10px;align-items:center}
${S} .kg-st{display:inline-block;padding:4px 9px;border:1px solid var(--pv-field-line);border-radius:3px;background:var(--ql-possible);color:var(--pv-ink);font-size:12.5px;white-space:nowrap}
${S} .kg-legend .kg-st{justify-self:start}
${S} .kg-st.is-selected{border-color:#009845;background:#009845;color:#fff}
${S} .kg-st.is-alternative{border-color:var(--ql-alt);background:var(--ql-alt)}
${S} .kg-st.is-excluded{border-color:var(--ql-excl);background:var(--ql-excl);color:var(--ql-excl-ink)}
${S} .kg-st.is-selexcl{border-color:var(--ql-excl-2);background:repeating-linear-gradient(135deg,var(--ql-excl) 0 6px,var(--ql-excl-2) 6px 12px);color:var(--ql-excl-ink)}
${S} .kg-now{margin:12px 0 6px;font-size:12.5px;font-weight:600;color:var(--pv-ink-2)}
${S} .kg-states{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:0 0 10px}
${S} .kg-f{min-width:76px;font-size:12px;font-weight:600;color:var(--pv-ink-2)}
`;

export default {
  id: 'kargova',
  company: { name: 'Kargova Logistics', tag: T('Smluvní logistika', 'Contract logistics') },
  title: T('Spolehlivost dodávek (OTIF)', 'Delivery reliability (OTIF)'),
  asOf: '2026-11-30',
  mainTable: MAIN,
  skin: 'qlik',
  theme: {
    primary: '#e8601a',
    accent: '#00a6a6',
    canvas: '#f7f4f1',
    header: { bg: '#2d3436', fg: '#ffffff', sub: '#d3d8da', accent: '#f26b1d' },
    data: ['#e8601a', '#2e86de', '#b08900', '#00a6a6', '#8e5bd0', '#d6457a'],
    good: '#107c41',
    bad: '#c4314b',
    py: '#9aa3a7',
    plan: '#2d3436',
    // tmavý režim: vlastní kroky ověřené validátorem palet proti tmavé ploše (CVD ΔE ≥ 8, kontrast ≥ 3 : 1)
    dark: { data: ['#ea621d', '#348ce4', '#b38c0b', '#05a7a7', '#9d6ae1', '#de4c80'] },
  },
  fields: {
    year: { label: T('Rok', 'Year'), values: YEARS },
    month: { label: T('Měsíc', 'Month'), values: MONTHS, format: (m) => monthName(m) },
    warehouse: { label: T('Sklad', 'Warehouse'), values: WAREHOUSES.map((w) => w.id), format: whName },
    carrier: { label: T('Dopravce', 'Carrier'), values: CARRIERS.map((x) => x.id), format: carName },
    reason: { label: T('Příčina', 'Reason'), values: REASONS.map((x) => x.id), format: reaName },
    segment: { label: T('Segment', 'Segment'), values: SEGMENTS.map((x) => x.id), format: segName },
    client: { label: T('Klient', 'Client'), values: CLIENTS.map((x) => x.id), format: cliName },
  },
  defaults: { year: [2026] },
  tables: build,
  pages: [overview, causes, clients],
  about,
  css,
};
