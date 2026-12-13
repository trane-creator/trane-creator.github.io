// Velmora Market – fiktivní síť supermarketů. Report obchodní výkonnosti ve stylu Power BI.
// Všechna čísla jsou vymyšlená a generují se deterministicky (při každém načtení stejně).

import { T, L, money, count, pct, pp, axis, axisPct, monthName, sum, group, ratio, growth, random, jitter } from '../core.js';

/* =====================================================================
   DIMENZE
   ===================================================================== */

// kraje: váha = obyvatelé (mil., zaokrouhleno) × hustota sítě prodejen (fiktivní)
const REGIONS = [
  { id: 'PHA', cs: 'Praha', en: 'Prague', nuts2: 'CZ01', pop: 1.38, net: 1.05, g25: 0.052, g26: 0.089, p26: 0.08, eshop: 1.65, aov: 1.09 },
  { id: 'STC', cs: 'Středočeský', en: 'Central Bohemian', nuts2: 'CZ02', pop: 1.44, net: 0.88, g25: 0.047, g26: 0.068, p26: 0.065, eshop: 1.25, aov: 1.04 },
  { id: 'JHC', cs: 'Jihočeský', en: 'South Bohemian', nuts2: 'CZ03', pop: 0.65, net: 0.72, g25: 0.038, g26: 0.049, p26: 0.055, eshop: 0.8, aov: 0.98 },
  { id: 'PLK', cs: 'Plzeňský', en: 'Plzeň', nuts2: 'CZ03', pop: 0.6, net: 0.66, g25: 0.041, g26: 0.052, p26: 0.055, eshop: 0.85, aov: 0.99 },
  { id: 'KVK', cs: 'Karlovarský', en: 'Karlovy Vary', nuts2: 'CZ04', pop: 0.29, net: 0.55, g25: 0.012, g26: -0.012, p26: 0.04, eshop: 0.6, aov: 0.95 },
  { id: 'ULK', cs: 'Ústecký', en: 'Ústí nad Labem', nuts2: 'CZ04', pop: 0.79, net: 0.7, g25: 0.021, g26: 0.008, p26: 0.045, eshop: 0.65, aov: 0.95 },
  { id: 'LBK', cs: 'Liberecký', en: 'Liberec', nuts2: 'CZ05', pop: 0.45, net: 0.64, g25: 0.036, g26: 0.041, p26: 0.05, eshop: 0.8, aov: 0.98 },
  { id: 'HKK', cs: 'Královéhradecký', en: 'Hradec Králové', nuts2: 'CZ05', pop: 0.55, net: 0.82, g25: 0.044, g26: 0.055, p26: 0.055, eshop: 0.85, aov: 0.99 },
  { id: 'PAK', cs: 'Pardubický', en: 'Pardubice', nuts2: 'CZ05', pop: 0.53, net: 0.84, g25: 0.04, g26: 0.047, p26: 0.055, eshop: 0.8, aov: 0.98 },
  { id: 'VYS', cs: 'Vysočina', en: 'Vysočina', nuts2: 'CZ06', pop: 0.51, net: 0.92, g25: 0.039, g26: 0.044, p26: 0.055, eshop: 0.7, aov: 0.97 },
  { id: 'JHM', cs: 'Jihomoravský', en: 'South Moravian', nuts2: 'CZ06', pop: 1.22, net: 1.3, g25: 0.055, g26: 0.094, p26: 0.08, eshop: 1.3, aov: 1.03 },
  { id: 'OLK', cs: 'Olomoucký', en: 'Olomouc', nuts2: 'CZ07', pop: 0.63, net: 1.25, g25: 0.043, g26: 0.052, p26: 0.06, eshop: 0.85, aov: 0.98 },
  { id: 'ZLK', cs: 'Zlínský', en: 'Zlín', nuts2: 'CZ07', pop: 0.58, net: 1.2, g25: 0.045, g26: 0.048, p26: 0.06, eshop: 0.8, aov: 0.98 },
  { id: 'MSK', cs: 'Moravskoslezský', en: 'Moravian-Silesian', nuts2: 'CZ08', pop: 1.17, net: 1.15, g25: 0.034, g26: 0.019, p26: 0.06, eshop: 0.9, aov: 0.97 },
];
const REGION = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

// regiony soudržnosti (NUTS 2) – nadřazená úroveň hierarchie geografie
const NUTS2 = [
  { id: 'CZ01', cs: 'Praha', en: 'Prague' },
  { id: 'CZ02', cs: 'Střední Čechy', en: 'Central Bohemia' },
  { id: 'CZ03', cs: 'Jihozápad', en: 'Southwest' },
  { id: 'CZ04', cs: 'Severozápad', en: 'Northwest' },
  { id: 'CZ05', cs: 'Severovýchod', en: 'Northeast' },
  { id: 'CZ06', cs: 'Jihovýchod', en: 'Southeast' },
  { id: 'CZ07', cs: 'Střední Morava', en: 'Central Moravia' },
  { id: 'CZ08', cs: 'Moravskoslezsko', en: 'Moravia-Silesia' },
];
const NUTS = Object.fromEntries(NUTS2.map((r) => [r.id, r]));

const CHANNELS = [
  { id: 'STORE', cs: 'Prodejny', en: 'Stores', gm: 0, aov: [398, 414, 428] },
  { id: 'ESHOP', cs: 'E-shop', en: 'Online', gm: -0.012, aov: [1240, 1290, 1335] },
  { id: 'B2B', cs: 'Velkoobchod', en: 'Wholesale', gm: -0.065, aov: [8600, 8950, 9300] },
];
const CHANNEL = Object.fromEntries(CHANNELS.map((c) => [c.id, c]));

// sezónnost: [led … pro]
const SEAS = [0.93, 0.88, 0.98, 1.0, 1.02, 1.0, 1.03, 1.03, 0.98, 1.0, 1.02, 1.17];
const flat = Array(12).fill(1);
const CATS = [
  { id: 'FRESH', cs: 'Ovoce, zelenina a pečivo', en: 'Fresh produce & bakery', short: T('Čerstvé', 'Fresh'), share: 0.22, gm: [0.312, 0.309, 0.295], g26: 0.02, g25: 0.004, eshop: 0.7, b2b: 1.2, seas: [0.94, 0.94, 0.98, 1.0, 1.05, 1.07, 1.07, 1.06, 1.0, 0.98, 0.96, 1.0] },
  { id: 'DAIRY', cs: 'Mléčné a chlazené', en: 'Dairy & chilled', short: T('Mléčné', 'Dairy'), share: 0.19, gm: [0.233, 0.235, 0.236], g26: -0.015, g25: -0.004, eshop: 0.9, b2b: 1.0, seas: flat },
  { id: 'MEAT', cs: 'Maso a uzeniny', en: 'Meat & deli', short: T('Maso', 'Meat'), share: 0.16, gm: [0.216, 0.218, 0.219], g26: -0.025, g25: -0.006, eshop: 0.8, b2b: 1.3, seas: [0.96, 0.93, 0.97, 1.0, 1.03, 1.1, 1.1, 1.05, 0.97, 0.96, 0.98, 1.2] },
  { id: 'DRY', cs: 'Trvanlivé potraviny', en: 'Pantry', short: T('Trvanlivé', 'Pantry'), share: 0.2, gm: [0.268, 0.27, 0.272], g26: 0, g25: 0.002, eshop: 1.1, b2b: 0.8, seas: [0.97, 0.95, 0.99, 1.0, 0.98, 0.95, 0.94, 0.95, 0.99, 1.02, 1.05, 1.21] },
  { id: 'DRINK', cs: 'Nápoje', en: 'Beverages', short: T('Nápoje', 'Beverages'), share: 0.14, gm: [0.249, 0.251, 0.254], g26: 0.012, g25: 0.006, eshop: 1.2, b2b: 1.8, seas: [0.86, 0.84, 0.92, 0.98, 1.08, 1.2, 1.26, 1.22, 1.0, 0.92, 0.9, 1.1] },
  { id: 'HOME', cs: 'Drogerie a domácnost', en: 'Household & personal care', short: T('Drogerie', 'Household'), share: 0.09, gm: [0.318, 0.321, 0.326], g26: 0.03, g25: 0.012, eshop: 1.5, b2b: 0.4, seas: [0.97, 0.94, 1.0, 1.0, 0.99, 0.97, 0.96, 0.98, 1.0, 1.02, 1.04, 1.15] },
];
const CAT = Object.fromEntries(CATS.map((c) => [c.id, c]));

const YEARS = [2024, 2025, 2026];
const LAST_MONTH = { 2024: 12, 2025: 12, 2026: 11 };
const ESHOP_SHARE = { 2024: 0.085, 2025: 0.108, 2026: 0.134 };
const B2B_SHARE = 0.05;
const BASE = 588e6; // měsíční tržby celé sítě v roce 2024 (fiktivní)

/* =====================================================================
   DATA (fakta: prodeje, účtenky, plán)
   ===================================================================== */

function build() {
  const rnd = random(20261130);
  const sales = [];
  const plan = [];
  const basketAcc = new Map();
  const weightSum = sum(REGIONS, (r) => r.pop * r.net);
  // „čistá“ úroveň tržeb (bez šumu) pro výpočet plánu z loňska
  const level = (y, m, R, C) => {
    const ramp = (m - 6.5) * 0.0028; // růst během roku 2026 zrychluje (e-shop)
    let f = 1;
    if (y >= 2025) f *= 1 + R.g25 + C.g25;
    if (y >= 2026) f *= 1 + R.g26 + C.g26 + ramp;
    return BASE * ((R.pop * R.net) / weightSum) * C.share * SEAS[m - 1] * C.seas[m - 1] * f;
  };

  for (const y of YEARS) {
    for (let m = 1; m <= 12; m++) {
      for (const R of REGIONS) {
        for (const C of CATS) {
          // plán na rok y = loňská úroveň × (1 + cíl kraje) – bez rozpadu na kanály
          if (y >= 2025) {
            const target = y === 2026 ? R.p26 + C.g26 * 0.4 : 0.045 + C.g25 * 0.5;
            plan.push({ year: y, month: m, region: R.id, nuts2: R.nuts2, category: C.id, plan: Math.round(level(y - 1, m, R, C) * (1 + target) * jitter(rnd, 0.006)) });
          }
          if (m > LAST_MONTH[y]) continue;
          const total = level(y, m, R, C);
          const eshop = ESHOP_SHARE[y] * R.eshop * C.eshop * (1 + (y === 2026 ? (m - 6) * 0.012 : 0));
          const b2b = B2B_SHARE * C.b2b;
          const split = { STORE: 1 - eshop - b2b, ESHOP: eshop, B2B: b2b };
          for (const ch of CHANNELS) {
            const rev = Math.round(total * split[ch.id] * jitter(rnd, 0.025));
            const gmRate = C.gm[y - 2024] + ch.gm + (rnd() - 0.5) * 0.004;
            sales.push({ year: y, month: m, region: R.id, nuts2: R.nuts2, channel: ch.id, category: C.id, rev, gm: Math.round(rev * gmRate) });
            const key = `${y}|${m}|${R.id}|${ch.id}`;
            basketAcc.set(key, (basketAcc.get(key) || 0) + rev);
          }
        }
      }
    }
  }
  // účtenky: počet nákupů na úrovni měsíc × kraj × kanál (nejde sčítat přes kategorie)
  const baskets = [];
  for (const [key, rev] of basketAcc) {
    const [ys, ms, region, channel] = key.split('|');
    const y = Number(ys);
    const aov = CHANNEL[channel].aov[y - 2024] * REGION[region].aov * jitter(rnd, 0.01);
    baskets.push({ year: y, month: Number(ms), region, nuts2: REGION[region].nuts2, channel, trx: Math.round(rev / aov) });
  }
  return { sales, baskets, plan };
}

/* =====================================================================
   MÍRY (obdoba DAX měr – viz panel „Jak je to postavené“)
   ===================================================================== */

const yearOf = (q) => {
  const v = q.values('year');
  return v && v.size ? Math.max(...v) : 2026;
};

/** Je kanál filtrovaný (slicerem nebo kliknutím v jiném vizuálu)? Plán se po kanálech nesestavuje. */
const channelFiltered = (q) => {
  const s = q.selection();
  return Boolean(q.values('channel')) || Boolean(s && s.field === 'channel' && q.selected('channel') === null);
};

/** Základní míry pro aktuální kontext filtrů. opts se předají do q.rows (ignore …). */
function measures(q, opts = {}) {
  const y = yearOf(q);
  const cur = q.rows('sales', opts);
  const months = new Set(cur.map((r) => r.month));
  const prevAll = q.rows('sales', { ...opts, ignore: [...(opts.ignore || []), 'year'] });
  const prev = prevAll.filter((r) => r.year === y - 1 && months.has(r.month));
  const planRows = q.rows('plan', opts).filter((r) => months.has(r.month));
  const trx = sum(q.rows('baskets', opts), 'trx');
  const rev = sum(cur, 'rev');
  const gm = sum(cur, 'gm');
  const revPY = sum(prev, 'rev');
  const gmPY = sum(prev, 'gm');
  const planV = sum(planRows, 'plan');
  const trxPY = sum(q.rows('baskets', { ...opts, ignore: [...(opts.ignore || []), 'year'] }).filter((r) => r.year === y - 1 && months.has(r.month)), 'trx');
  return {
    y,
    cur,
    prev,
    months,
    rev,
    gm,
    revPY,
    gmPY,
    yoy: growth(rev, revPY),
    gmPct: ratio(gm, rev),
    gmPctPY: ratio(gmPY, revPY),
    plan: planV,
    planPct: channelFiltered(q) ? NaN : ratio(rev, planV),
    trx,
    aov: ratio(rev, trx),
    aovPY: ratio(revPY, trxPY),
  };
}

/* ---------- popisky ---------- */
const regionName = (id) => L(REGION[id] || { cs: id, en: id });
const nutsName = (id) => L(NUTS[id] || { cs: id, en: id });
const channelName = (id) => L(CHANNEL[id] || { cs: id, en: id });
const catName = (id) => L(CAT[id] || { cs: id, en: id });
const catShort = (id) => L(CAT[id] ? CAT[id].short : id);

const czk = (v) => money(v);
const czkShort = (v) => money(v, { currency: false });
const monthsLabel = (months) => {
  const list = [...months].sort((a, b) => a - b);
  if (!list.length) return '';
  if (list.length === 1) return monthName(list[0], true);
  const contiguous = list.every((m, i) => i === 0 || m === list[i - 1] + 1);
  return contiguous ? `${monthName(list[0])}–${monthName(list[list.length - 1])}` : `${list.length} ${L(T('měsíců', 'months'))}`;
};

const tone = (v, goodIfPositive = true) => (!Number.isFinite(v) || Math.abs(v) < 1e-9 ? null : v > 0 === goodIfPositive ? 'good' : 'bad');
const dir = (v) => (!Number.isFinite(v) || Math.abs(v) < 1e-9 ? 'flat' : v > 0 ? 'up' : 'down');

/* =====================================================================
   SLICERY (stejné na všech stránkách – synchronizované)
   ===================================================================== */
const SLICERS = [
  { id: 's-year', kind: 'slicer', field: 'year', style: 'tiles', multi: false, force: true, title: T('Rok', 'Year'), at: [0, 0, 2, 1] },
  { id: 's-month', kind: 'slicer', field: 'month', style: 'dropdown', title: T('Měsíc', 'Month'), at: [2, 0, 3, 1] },
  { id: 's-region', kind: 'slicer', field: 'region', style: 'dropdown', search: true, title: T('Kraj', 'Region'), at: [5, 0, 4, 1] },
  { id: 's-channel', kind: 'slicer', field: 'channel', style: 'dropdown', title: T('Kanál', 'Channel'), at: [9, 0, 3, 1] },
];

/* =====================================================================
   STRÁNKY
   ===================================================================== */

const overview = {
  id: 'prehled',
  title: T('Přehled', 'Overview'),
  minRow: 60,
  visuals: [
    ...SLICERS,
    {
      id: 'c-rev',
      kind: 'card',
      title: T('Tržby', 'Revenue'),
      at: [0, 1, 3, 2],
      data(q, h) {
        const m = measures(q);
        const byMonth = group(m.cur, 'month', ['rev']);
        return {
          label: T('Tržby', 'Revenue'),
          value: czk(m.rev),
          delta: { text: pct(m.yoy, 1, { sign: true }), dir: dir(m.yoy), good: m.yoy >= 0, note: T('vs. loni', 'vs last year') },
          sub: `${L(T('Loni', 'Last year'))}: ${czk(m.revPY)} · ${monthsLabel(m.months)} ${m.y}`,
          spark: { values: [...byMonth.keys()].sort((a, b) => a - b).map((k) => byMonth.get(k).rev), color: h.theme.primary },
        };
      },
    },
    {
      id: 'c-gm',
      kind: 'card',
      title: T('Hrubá marže', 'Gross margin'),
      at: [3, 1, 3, 2],
      data(q, h) {
        const m = measures(q);
        const d = m.gmPct - m.gmPctPY;
        const byMonth = group(m.cur, 'month', ['rev', 'gm']);
        return {
          label: T('Hrubá marže', 'Gross margin'),
          value: pct(m.gmPct, 1),
          delta: { text: pp(d), dir: dir(d), good: d >= 0, note: T('vs. loni', 'vs last year') },
          sub: `${czk(m.gm)} ${L(T('hrubého zisku', 'gross profit'))}`,
          spark: { values: [...byMonth.keys()].sort((a, b) => a - b).map((k) => ratio(byMonth.get(k).gm, byMonth.get(k).rev)), color: h.theme.data[1] },
        };
      },
    },
    {
      id: 'c-plan',
      kind: 'card',
      title: T('Plnění plánu', 'Plan attainment'),
      at: [6, 1, 3, 2],
      data(q) {
        const m = measures(q);
        if (!Number.isFinite(m.planPct)) {
          return { label: T('Plnění plánu', 'Plan attainment'), value: '—', sub: T('Plán se nesestavuje po kanálech – zrušte filtr kanálu.', 'The plan has no channel split – clear the channel filter.') };
        }
        const gap = m.rev - m.plan;
        return {
          label: T('Plnění plánu', 'Plan attainment'),
          value: pct(m.planPct, 1),
          delta: { text: money(gap, { sign: true }), dir: dir(gap), good: gap >= 0, note: T('vs. plán', 'vs plan') },
          sub: `${L(T('Plán', 'Plan'))}: ${czk(m.plan)}`,
          progress: { value: m.planPct, target: 1, max: 1.15 },
        };
      },
    },
    {
      id: 'c-aov',
      kind: 'card',
      title: T('Průměrný nákup', 'Average basket'),
      at: [9, 1, 3, 2],
      data(q, h) {
        const m = measures(q);
        const d = growth(m.aov, m.aovPY);
        const catFiltered = q.values('category') || (q.selection() && q.selection().field === 'category');
        const byMonth = group(m.cur, 'month', ['rev']);
        const trxByMonth = group(q.rows('baskets'), 'month', ['trx']);
        return {
          label: T('Průměrný nákup', 'Average basket'),
          value: money(m.aov, { unit: 0 }),
          delta: { text: pct(d, 1, { sign: true }), dir: dir(d), good: d >= 0, note: T('vs. loni', 'vs last year') },
          sub: catFiltered ? T('Útrata za vybrané kategorie na jednu účtenku', 'Spend on the selected categories per receipt') : `${count(m.trx)} ${L(T('účtenek', 'receipts'))}`,
          spark: { values: [...byMonth.keys()].sort((a, b) => a - b).map((k) => ratio(byMonth.get(k).rev, (trxByMonth.get(k) || {}).trx)), color: h.theme.data[2] },
        };
      },
    },
    {
      id: 'l-trend',
      kind: 'line',
      title: T('Tržby po měsících', 'Revenue by month'),
      subtitle: T('Letos, loni a plán', 'This year, last year and plan'),
      at: [0, 3, 8, 4],
      data(q, h) {
        const y = yearOf(q);
        const monthFilter = q.values('month');
        const months = Array.from({ length: 12 }, (_, i) => i + 1).filter((mm) => !monthFilter || monthFilter.has(mm));
        const cy = group(q.rows('sales'), 'month', ['rev']);
        const py = group(q.rows('sales', { ignore: ['year'] }).filter((r) => r.year === y - 1), 'month', ['rev']);
        const pl = group(q.rows('plan'), 'month', ['plan']);
        const showPlan = !channelFiltered(q);
        const series = [
          { name: `${L(T('Tržby', 'Revenue'))} ${y}`, values: months.map((mm) => (cy.has(mm) ? cy.get(mm).rev : null)), color: h.theme.primary, area: true },
          { name: `${L(T('Tržby', 'Revenue'))} ${y - 1}`, values: months.map((mm) => (py.has(mm) ? py.get(mm).rev : null)), color: h.theme.py },
        ];
        if (showPlan) series.push({ name: `${L(T('Plán', 'Plan'))} ${y}`, values: months.map((mm) => (pl.has(mm) ? pl.get(mm).plan : null)), color: h.theme.plan, dash: 'dash', width: 1.5 });
        return {
          field: 'month',
          x: months.map((mm) => ({ key: mm, label: monthName(mm), long: `${monthName(mm, true)} ${y}` })),
          series,
          format: czk,
          axis,
          min0: false,
          tipFoot: (i) => {
            const mm = months[i];
            const a = cy.get(mm);
            const b = py.get(mm);
            if (!a || !b) return null;
            return `${L(T('Meziročně', 'Year over year'))}: ${pct(growth(a.rev, b.rev), 1, { sign: true })}`;
          },
        };
      },
    },
    {
      id: 'm-regions',
      kind: 'map',
      title: T('Kraje', 'Regions'),
      at: [8, 3, 4, 4],
      switch: {
        label: T('Míra na mapě', 'Map measure'),
        default: 'plan',
        options: [
          { id: 'plan', label: T('Plán', 'Plan') },
          { id: 'yoy', label: T('Meziročně', 'YoY') },
          { id: 'rev', label: T('Tržby', 'Revenue') },
        ],
      },
      data(q, h) {
        let mode = h.sw;
        const y = yearOf(q);
        const cur = group(q.rows('sales'), 'region', ['rev']);
        const months = new Set(q.rows('sales').map((r) => r.month));
        const prev = group(q.rows('sales', { ignore: ['year'] }).filter((r) => r.year === y - 1 && months.has(r.month)), 'region', ['rev']);
        const planG = group(q.rows('plan').filter((r) => months.has(r.month)), 'region', ['plan']);
        if (mode === 'plan' && channelFiltered(q)) mode = 'rev';
        const values = {};
        for (const R of REGIONS) {
          const c = cur.get(R.id);
          if (!c) continue;
          if (mode === 'rev') values[R.id] = c.rev;
          else if (mode === 'yoy') values[R.id] = growth(c.rev, (prev.get(R.id) || {}).rev);
          else values[R.id] = ratio(c.rev, (planG.get(R.id) || {}).plan);
        }
        const fmt = mode === 'rev' ? czk : mode === 'yoy' ? (v) => pct(v, 1, { sign: true }) : (v) => pct(v, 1);
        return {
          field: 'region',
          values,
          names: Object.fromEntries(REGIONS.map((r) => [r.id, regionName(r.id)])),
          format: fmt,
          short: mode === 'rev' ? (v) => axis(v) : mode === 'yoy' ? (v) => pct(v, 0, { sign: true }) : (v) => pct(v, 0),
          valueLabel: mode === 'rev' ? T('Tržby', 'Revenue') : mode === 'yoy' ? T('Meziročně', 'Year over year') : T('Plnění plánu', 'Plan attainment'),
          diverging: mode === 'rev' ? null : { mid: mode === 'yoy' ? 0 : 1, pos: h.theme.good, neg: h.theme.bad },
          subtitle: mode === 'plan' ? T('Plnění plánu: zelená nad plánem, červená pod', 'Plan attainment: green above plan, red below') : mode === 'yoy' ? T('Meziroční růst tržeb', 'Revenue growth year over year') : T('Tržby za vybrané období', 'Revenue for the selected period'),
          tipExtra: (id) => {
            const c = cur.get(id);
            if (!c) return [];
            return [
              { label: T('Tržby', 'Revenue'), value: czk(c.rev) },
              { label: T('Meziročně', 'Year over year'), value: pct(growth(c.rev, (prev.get(id) || {}).rev), 1, { sign: true }) },
            ];
          },
        };
      },
    },
    {
      id: 'b-cats',
      kind: 'bar',
      title: T('Tržby podle kategorií', 'Revenue by category'),
      subtitle: T('Čárka = loňské tržby', 'Marker = last year'),
      at: [0, 7, 5, 4],
      data(q) {
        const y = yearOf(q);
        const cur = group(q.rows('sales'), 'category', ['rev', 'gm']);
        const months = new Set(q.rows('sales').map((r) => r.month));
        const prev = group(q.rows('sales', { ignore: ['year'] }).filter((r) => r.year === y - 1 && months.has(r.month)), 'category', ['rev']);
        const items = CATS.filter((c) => cur.has(c.id))
          .map((c) => {
            const a = cur.get(c.id);
            const b = prev.get(c.id) || { rev: NaN };
            return {
              key: c.id,
              label: catName(c.id),
              value: a.rev,
              target: b.rev,
              tip: {
                title: catName(c.id),
                rows: [
                  { color: '', label: T(`Tržby ${y}`, `Revenue ${y}`), value: czk(a.rev) },
                  { label: T(`Tržby ${y - 1}`, `Revenue ${y - 1}`), value: czk(b.rev) },
                  { label: T('Meziročně', 'Year over year'), value: pct(growth(a.rev, b.rev), 1, { sign: true }) },
                  { label: T('Hrubá marže', 'Gross margin'), value: pct(ratio(a.gm, a.rev), 1) },
                ],
              },
            };
          })
          .sort((a, b) => b.value - a.value);
        return { field: 'category', items, format: czkShort, valueLabel: T('Tržby', 'Revenue'), targetLabel: T('Loni', 'Last year') };
      },
    },
    {
      id: 'd-channels',
      kind: 'donut',
      title: T('Podíl kanálů', 'Channel mix'),
      at: [5, 7, 3, 4],
      data(q, h) {
        const g = group(q.rows('sales'), 'channel', ['rev']);
        // barva patří kanálu (index v číselníku), ne pořadí po filtrování
        const items = CHANNELS.map((c, i) => ({ c, i }))
          .filter(({ c }) => g.has(c.id))
          .map(({ c, i }) => ({ key: c.id, label: channelName(c.id), value: g.get(c.id).rev, color: h.theme.data[i] }));
        const total = items.reduce((s, it) => s + it.value, 0);
        return { field: 'channel', items, format: czk, valueLabel: T('Tržby', 'Revenue'), center: { value: czkShort(total), label: T('celkem', 'total') } };
      },
    },
    {
      id: 't-summary',
      kind: 'text',
      title: T('Shrnutí', 'Summary'),
      subtitle: T('Generováno z aktuálních filtrů', 'Generated from the current filters'),
      at: [8, 7, 4, 4],
      mh: 0,
      data(q) {
        const m = measures(q);
        if (!m.cur.length) return { empty: true };
        const paras = [];
        paras.push([
          T('Tržby za ', 'Revenue for '),
          { b: `${monthsLabel(m.months)} ${m.y}` },
          T(' jsou ', ' is '),
          { b: czk(m.rev) },
          ', ',
          m.yoy >= 0 ? { good: pct(m.yoy, 1, { sign: true }) } : { bad: pct(m.yoy, 1, { sign: true }) },
          T(' proti loňsku.', ' year over year.'),
        ]);
        if (Number.isFinite(m.planPct)) {
          const gap = m.rev - m.plan;
          paras.push([
            T('Plán je splněný na ', 'The plan is '),
            { b: pct(m.planPct, 1) },
            T('', ' achieved'),
            gap >= 0 ? [T(' – nad plánem o ', ' – ahead by ')] : [T(' – do plánu chybí ', ' – short by ')],
            gap >= 0 ? { good: czk(gap) } : { bad: czk(-gap) },
            '.',
          ].flat());
        }
        // kraj nejvíc pod plánem (bez filtru kraje)
        if (Number.isFinite(m.planPct)) {
          const cur = group(q.rows('sales', { ignore: ['region'] }), 'region', ['rev']);
          const pl = group(q.rows('plan', { ignore: ['region'] }).filter((r) => m.months.has(r.month)), 'region', ['plan']);
          let worst = null;
          for (const [id, a] of cur) {
            const p = ratio(a.rev, (pl.get(id) || {}).plan);
            if (Number.isFinite(p) && (!worst || p < worst.p)) worst = { id, p };
          }
          if (worst && worst.p < 1) paras.push([T('Nejvíc za plánem je kraj ', 'Furthest behind plan: '), { b: regionName(worst.id) }, ' (', { bad: pct(worst.p, 1) }, ').']);
        }
        // nejrychleji rostoucí kanál
        const chNow = group(q.rows('sales', { ignore: ['channel'] }), 'channel', ['rev']);
        const chPrev = group(q.rows('sales', { ignore: ['channel', 'year'] }).filter((r) => r.year === m.y - 1 && m.months.has(r.month)), 'channel', ['rev']);
        let best = null;
        for (const [id, a] of chNow) {
          const g = growth(a.rev, (chPrev.get(id) || {}).rev);
          if (Number.isFinite(g) && (!best || g > best.g)) best = { id, g };
        }
        if (best) {
          const total = [...chNow.values()].reduce((s, a) => s + a.rev, 0);
          paras.push([T('Nejrychleji roste ', 'Fastest-growing channel: '), { b: channelName(best.id) }, ' (', { good: pct(best.g, 1, { sign: true }) }, T('), podíl na tržbách ', '), share of revenue '), { b: pct(chNow.get(best.id).rev / total, 1) }, '.']);
        }
        return { paragraphs: paras };
      },
    },
  ],
};

const regions = {
  id: 'regiony',
  title: T('Regiony', 'Regions'),
  minRow: 60,
  filters: [{ field: 'nuts2', label: T('Region soudržnosti (NUTS 2)', 'NUTS 2 region') }],
  visuals: [
    ...SLICERS,
    {
      id: 'x-regions',
      kind: 'matrix',
      title: T('Výkonnost podle regionů', 'Performance by region'),
      subtitle: T('NUTS 2 → kraje · klikněte na + pro rozbalení', 'NUTS 2 → regions · click + to expand'),
      at: [0, 1, 7, 6],
      mh: 420,
      data(q) {
        const y = yearOf(q);
        const cur = q.rows('sales');
        const months = new Set(cur.map((r) => r.month));
        const prev = q.rows('sales', { ignore: ['year'] }).filter((r) => r.year === y - 1 && months.has(r.month));
        const planR = q.rows('plan').filter((r) => months.has(r.month));
        const noPlan = channelFiltered(q);
        const agg = (rows, key) => group(rows, key, ['rev', 'gm']);
        const cR = agg(cur, 'region');
        const pR = agg(prev, 'region');
        const lR = group(planR, 'region', ['plan']);
        const cN = agg(cur, 'nuts2');
        const pN = agg(prev, 'nuts2');
        const lN = group(planR, 'nuts2', ['plan']);
        const vals = (c, p, l) => ({
          rev: c.rev,
          yoy: growth(c.rev, p ? p.rev : NaN),
          plan: noPlan ? NaN : l ? l.plan : NaN,
          att: noPlan ? NaN : ratio(c.rev, l ? l.plan : NaN),
          gm: ratio(c.gm, c.rev),
        });
        const rows = NUTS2.filter((n) => cN.has(n.id)).map((n) => ({
          key: n.id,
          label: nutsName(n.id),
          values: vals(cN.get(n.id), pN.get(n.id), lN.get(n.id)),
          children: REGIONS.filter((r) => r.nuts2 === n.id && cR.has(r.id)).map((r) => ({ key: r.id, label: regionName(r.id), values: vals(cR.get(r.id), pR.get(r.id), lR.get(r.id)) })),
        }));
        const tot = { rev: sum(cur, 'rev'), gm: sum(cur, 'gm') };
        return {
          field: 'nuts2',
          rowHeader: T('Region', 'Region'),
          defaultSort: { key: 'rev', dir: 'desc' },
          expanded: ['CZ06'],
          columns: [
            { key: 'rev', label: T('Tržby', 'Revenue'), format: czkShort, bar: true },
            { key: 'yoy', label: T('Meziročně', 'YoY'), format: (v) => pct(v, 1, { sign: true }), tone: (v) => tone(v), icon: (v) => dir(v) },
            { key: 'plan', label: T('Plán', 'Plan'), format: czkShort },
            { key: 'att', label: T('Plnění', 'Attainment'), format: (v) => pct(v, 1), tone: (v) => tone(v - 1) },
            { key: 'gm', label: T('Marže %', 'Margin %'), format: (v) => pct(v, 1) },
          ],
          rows,
          total: { label: T('Celkem', 'Total'), values: vals(tot, { rev: sum(prev, 'rev') }, { plan: sum(planR, 'plan') }) },
        };
      },
    },
    {
      id: 'b-gap',
      kind: 'bar',
      title: T('Odchylka od plánu', 'Variance to plan'),
      subtitle: T('Tržby − plán za stejné měsíce', 'Revenue − plan for the same months'),
      at: [7, 1, 5, 6],
      mh: 420,
      data(q) {
        if (channelFiltered(q)) return { empty: true, emptyText: T('Plán se nesestavuje po kanálech – zrušte filtr kanálu.', 'The plan has no channel split – clear the channel filter.') };
        const cur = group(q.rows('sales'), 'region', ['rev']);
        const months = new Set(q.rows('sales').map((r) => r.month));
        const pl = group(q.rows('plan').filter((r) => months.has(r.month)), 'region', ['plan']);
        const items = REGIONS.filter((r) => cur.has(r.id) && pl.has(r.id))
          .map((r) => ({ key: r.id, label: regionName(r.id), value: cur.get(r.id).rev - pl.get(r.id).plan, att: ratio(cur.get(r.id).rev, pl.get(r.id).plan) }))
          .sort((a, b) => b.value - a.value)
          .map((it) => ({
            ...it,
            tip: { title: it.label, rows: [{ label: T('Odchylka', 'Variance'), value: money(it.value, { sign: true }) }, { label: T('Plnění plánu', 'Plan attainment'), value: pct(it.att, 1) }] },
          }));
        return { field: 'region', items, diverging: true, format: (v) => money(v, { sign: true, currency: false }), valueLabel: T('Odchylka', 'Variance') };
      },
    },
    {
      id: 's-growth',
      kind: 'scatter',
      title: T('Růst vs. plnění plánu', 'Growth vs plan attainment'),
      subtitle: T('Velikost bubliny = tržby · čáry = celá síť', 'Bubble size = revenue · lines = whole chain'),
      at: [0, 7, 7, 4],
      mh: 320,
      data(q, h) {
        if (channelFiltered(q)) return { empty: true, emptyText: T('Plán se nesestavuje po kanálech – zrušte filtr kanálu.', 'The plan has no channel split – clear the channel filter.') };
        const y = yearOf(q);
        const curRows = q.rows('sales');
        const months = new Set(curRows.map((r) => r.month));
        const cur = group(curRows, 'region', ['rev']);
        const prevRows = q.rows('sales', { ignore: ['year'] }).filter((r) => r.year === y - 1 && months.has(r.month));
        const prev = group(prevRows, 'region', ['rev']);
        const planRows = q.rows('plan').filter((r) => months.has(r.month));
        const pl = group(planRows, 'region', ['plan']);
        const points = REGIONS.filter((r) => cur.has(r.id) && prev.has(r.id) && pl.has(r.id)).map((r) => ({
          key: r.id,
          label: regionName(r.id),
          short: r.id,
          x: growth(cur.get(r.id).rev, prev.get(r.id).rev),
          y: ratio(cur.get(r.id).rev, pl.get(r.id).plan),
          size: cur.get(r.id).rev,
          color: h.theme.primary,
        }));
        return {
          field: 'region',
          points,
          xLabel: T('Meziroční růst', 'Growth YoY'),
          yLabel: T('Plnění plánu', 'Plan attainment'),
          xFormat: (v) => pct(v, 1, { sign: true }),
          yFormat: (v) => pct(v, 1),
          xAxis: (v) => pct(v, 0),
          yAxis: (v) => pct(v, 0),
          sizeLabel: T('Tržby', 'Revenue'),
          sizeFormat: czk,
          refX: growth(sum(curRows, 'rev'), sum(prevRows, 'rev')),
          refY: 1,
        };
      },
    },
    {
      id: 'b-eshop',
      kind: 'bar',
      title: T('Podíl e-shopu na tržbách', 'Online share of revenue'),
      subtitle: T('Nezávisí na filtru kanálu', 'Ignores the channel filter'),
      at: [7, 7, 5, 4],
      mh: 400,
      data(q) {
        const g = new Map();
        for (const r of q.rows('sales', { ignore: ['channel'] })) {
          const a = g.get(r.region) || { all: 0, web: 0 };
          a.all += r.rev;
          if (r.channel === 'ESHOP') a.web += r.rev;
          g.set(r.region, a);
        }
        const items = [...g.entries()].map(([id, a]) => ({ key: id, label: regionName(id), value: ratio(a.web, a.all) })).sort((a, b) => b.value - a.value);
        return { field: 'region', items, format: (v) => pct(v, 1), valueLabel: T('Podíl e-shopu', 'Online share') };
      },
    },
  ],
};

const assortment = {
  id: 'sortiment',
  title: T('Sortiment', 'Categories'),
  minRow: 60,
  visuals: [
    ...SLICERS,
    {
      id: 'w-bridge',
      kind: 'waterfall',
      title: T('Meziroční změna tržeb podle kategorií', 'Revenue change by category, year over year'),
      subtitle: T('Loňské tržby → příspěvky kategorií → letošní tržby', 'Last year → category contributions → this year'),
      at: [0, 1, 7, 5],
      data(q, h) {
        const m = measures(q);
        if (!m.cur.length) return { empty: true };
        const cur = group(m.cur, 'category', ['rev']);
        const prev = group(m.prev, 'category', ['rev']);
        const steps = [{ key: 'PY', label: `${L(T('Tržby', 'Revenue'))} ${m.y - 1}`, value: m.revPY, total: true }];
        for (const c of CATS) {
          if (!cur.has(c.id) && !prev.has(c.id)) continue;
          steps.push({ key: c.id, label: catShort(c.id), value: (cur.get(c.id) || { rev: 0 }).rev - (prev.get(c.id) || { rev: 0 }).rev });
        }
        steps.push({ key: 'CY', label: `${L(T('Tržby', 'Revenue'))} ${m.y}`, value: m.rev, total: true });
        return {
          field: 'category',
          steps,
          format: czkShort,
          deltaFormat: (v) => money(v, { sign: true, currency: false }),
          axis,
          totalLabel: T('Součet', 'Total'),
          deltaLabel: T('Změna proti loňsku', 'Change vs last year'),
          colors: { total: h.theme.primary, up: h.theme.good, down: h.theme.bad },
        };
      },
    },
    {
      id: 'k-margin',
      kind: 'column',
      title: T('Hrubá marže podle kategorií', 'Gross margin by category'),
      subtitle: T('Letos vs. loni', 'This year vs last year'),
      at: [7, 1, 5, 5],
      data(q, h) {
        const m = measures(q);
        const cur = group(m.cur, 'category', ['rev', 'gm']);
        const prev = group(m.prev, 'category', ['rev', 'gm']);
        const cats = CATS.filter((c) => cur.has(c.id));
        return {
          field: 'category',
          x: cats.map((c) => ({ key: c.id, label: catShort(c.id), long: catName(c.id) })),
          series: [
            { name: String(m.y), values: cats.map((c) => ratio(cur.get(c.id).gm, cur.get(c.id).rev)), color: h.theme.primary },
            { name: String(m.y - 1), values: cats.map((c) => (prev.has(c.id) ? ratio(prev.get(c.id).gm, prev.get(c.id).rev) : NaN)), color: h.theme.py },
          ],
          format: (v) => pct(v, 1),
          axis: (v) => axisPct(v, 0.05),
          labels: false,
          tipFoot: (i) => {
            const c = cats[i];
            const a = cur.get(c.id);
            const b = prev.get(c.id);
            if (!b) return null;
            return `${L(T('Změna', 'Change'))}: ${pp(ratio(a.gm, a.rev) - ratio(b.gm, b.rev))}`;
          },
        };
      },
    },
    {
      id: 'x-cats',
      kind: 'table',
      title: T('Kategorie v číslech', 'Categories in numbers'),
      at: [0, 6, 7, 5],
      mh: 360,
      data(q) {
        const m = measures(q);
        const cur = group(m.cur, 'category', ['rev', 'gm']);
        const prev = group(m.prev, 'category', ['rev', 'gm']);
        const pl = group(q.rows('plan').filter((r) => m.months.has(r.month)), 'category', ['plan']);
        const noPlan = channelFiltered(q);
        const rows = CATS.filter((c) => cur.has(c.id)).map((c) => {
          const a = cur.get(c.id);
          const b = prev.get(c.id) || { rev: NaN, gm: NaN };
          return {
            key: c.id,
            label: catName(c.id),
            values: {
              rev: a.rev,
              share: ratio(a.rev, m.rev),
              yoy: growth(a.rev, b.rev),
              gm: ratio(a.gm, a.rev),
              dgm: ratio(a.gm, a.rev) - ratio(b.gm, b.rev),
              att: noPlan ? NaN : ratio(a.rev, (pl.get(c.id) || {}).plan),
            },
          };
        });
        return {
          field: 'category',
          rowHeader: T('Kategorie', 'Category'),
          defaultSort: { key: 'rev', dir: 'desc' },
          columns: [
            { key: 'rev', label: T('Tržby', 'Revenue'), format: czkShort, bar: true },
            { key: 'share', label: T('Podíl', 'Share'), format: (v) => pct(v, 1) },
            { key: 'yoy', label: T('Meziročně', 'YoY'), format: (v) => pct(v, 1, { sign: true }), tone: (v) => tone(v), icon: (v) => dir(v) },
            { key: 'gm', label: T('Marže %', 'Margin %'), format: (v) => pct(v, 1) },
            { key: 'dgm', label: T('Δ marže', 'Δ margin'), format: (v) => pp(v), tone: (v) => tone(v), icon: (v) => dir(v) },
            { key: 'att', label: T('Plnění plánu', 'Plan att.'), format: (v) => pct(v, 1), tone: (v) => tone(v - 1) },
          ],
          rows,
          total: { label: T('Celkem', 'Total'), values: { rev: m.rev, share: 1, yoy: m.yoy, gm: m.gmPct, dgm: m.gmPct - m.gmPctPY, att: m.planPct } },
        };
      },
    },
    {
      id: 'l-margin',
      kind: 'line',
      title: T('Hrubá marže % po měsících', 'Gross margin % by month'),
      at: [7, 6, 5, 5],
      data(q, h) {
        const y = yearOf(q);
        const monthFilter = q.values('month');
        const months = Array.from({ length: 12 }, (_, i) => i + 1).filter((mm) => !monthFilter || monthFilter.has(mm));
        const cy = group(q.rows('sales'), 'month', ['rev', 'gm']);
        const py = group(q.rows('sales', { ignore: ['year'] }).filter((r) => r.year === y - 1), 'month', ['rev', 'gm']);
        return {
          field: 'month',
          x: months.map((mm) => ({ key: mm, label: monthName(mm), long: `${monthName(mm, true)} ${y}` })),
          series: [
            { name: String(y), values: months.map((mm) => (cy.has(mm) ? ratio(cy.get(mm).gm, cy.get(mm).rev) : null)), color: h.theme.primary },
            { name: String(y - 1), values: months.map((mm) => (py.has(mm) ? ratio(py.get(mm).gm, py.get(mm).rev) : null)), color: h.theme.py },
          ],
          format: (v) => pct(v, 1),
          axis: (v, step) => axisPct(v, step),
          min0: false,
          minSpan: 0.03,
        };
      },
    },
  ],
};

/* =====================================================================
   „JAK JE TO POSTAVENÉ“
   ===================================================================== */

const live = (fn) => (engine) => fn(measures(engine.query('__about')));

const about = [
  {
    id: 'brief',
    title: T('Zadání', 'Brief'),
    blocks: [
      { p: T('Velmora Market je fiktivní síť supermarketů se 14 kraji, e-shopem a velkoobchodem. Report slouží vedení obchodu a regionálním manažerům na pravidelnou poradu: jak jsme na tom proti loňsku a proti plánu a kde je potřeba zasáhnout.', 'Velmora Market is a fictional supermarket chain covering 14 regions, with an online shop and a wholesale arm. The report is for sales leadership and regional managers in their regular review: how we stand against last year and the plan, and where to act.') },
      { h: T('Otázky, na které report odpovídá', 'Questions the report answers') },
      {
        ul: [
          T('Rosteme rychleji než loni a plníme plán? (karty, trend)', 'Are we growing and on plan? (cards, trend)'),
          T('Které kraje zaostávají a proč – málo roste trh, nebo jsme měli příliš ambiciózní plán? (Regiony)', 'Which regions lag, and why – a weak market or an over-ambitious plan? (Regions)'),
          T('Které kategorie táhnou růst a kde nám klesá marže? (Sortiment)', 'Which categories drive growth and where is margin slipping? (Categories)'),
        ],
      },
      { h: T('Jak report používat', 'How to use it') },
      {
        ul: [
          T('Slicery nahoře platí pro všechny stránky (synchronizované slicery).', 'The slicers at the top apply to every page (synced slicers).'),
          T('Klik na měsíc, kraj, kanál nebo kategorii přefiltruje ostatní vizuály. Druhý klik výběr zruší.', 'Click a month, region, channel or category to cross-filter the other visuals. Click again to clear.'),
          T('Ikona tabulky u vizuálu ukáže data, ze kterých graf vznikl (přístupnost a kontrola čísel).', 'The table icon on a visual shows the data behind it (accessibility and number checks).'),
          T('Na mapě přepínáte míru: plnění plánu, meziroční růst nebo tržby (obdoba parametru polí).', 'The map switches measures: plan attainment, growth or revenue (like a field parameter).'),
        ],
      },
      { note: T('Firma i všechna čísla jsou vymyšlené. Generují se v prohlížeči deterministicky, aby se report choval jako skutečný.', 'The company and all figures are fictional. They are generated in the browser deterministically so the report behaves like a real one.') },
    ],
  },
  {
    id: 'model',
    title: T('Datový model', 'Data model'),
    blocks: [
      { p: T('Hvězdicové schéma se třemi fakty v různé granularitě. Dimenze filtrují fakta jedním směrem (1 → *), žádné obousměrné vztahy.', 'A star schema with three fact tables at different grains. Dimensions filter facts in one direction (1 → *); no bidirectional relationships.') },
      {
        model: {
          height: 400,
          width: 780,
          boxW: 122,
          tables: [
            { id: 'cal', name: T('Kalendář', 'Calendar'), kind: 'dim', cols: ['Datum', 'MěsícKlíč', 'Rok', 'MáData'], x: 50, y: 0 },
            { id: 'bask', name: T('Účtenky', 'Receipts'), kind: 'fact', cols: ['Datum', 'KrajKód', 'KanálKód', 'Počet'], x: 0, y: 50 },
            { id: 'ch', name: T('Kanál', 'Channel'), kind: 'dim', cols: ['KanálKód', 'Kanál'], x: 25, y: 50 },
            { id: 'sales', name: T('Prodeje', 'Sales'), kind: 'fact', cols: ['Datum', 'KrajKód', 'KanálKód', 'KategorieKód', 'Tržba', 'HrubáMarže'], x: 50, y: 50 },
            { id: 'cat', name: T('Kategorie', 'Category'), kind: 'dim', cols: ['KategorieKód', 'Kategorie'], x: 75, y: 50 },
            { id: 'plan', name: T('Plán', 'Plan'), kind: 'fact', cols: ['MěsícKlíč', 'KrajKód', 'KategorieKód', 'Částka'], x: 100, y: 50 },
            { id: 'geo', name: T('Geografie', 'Geography'), kind: 'dim', cols: ['KrajKód', 'Kraj', 'NUTS2', 'Manažer'], x: 50, y: 100 },
          ],
          rels: [
            { from: 'cal', to: 'sales', card: '1:*' },
            { from: 'cal', to: 'bask', card: '1:*' },
            { from: 'cal', to: 'plan', card: '*:*', virtual: true, label: 'TREATAS' },
            { from: 'geo', to: 'sales', card: '1:*' },
            { from: 'geo', to: 'bask', card: '1:*' },
            { from: 'geo', to: 'plan', card: '1:*' },
            { from: 'ch', to: 'sales', card: '1:*' },
            { from: 'ch', to: 'bask', card: '1:*' },
            { from: 'cat', to: 'sales', card: '1:*' },
            { from: 'cat', to: 'plan', card: '1:*' },
          ],
        },
      },
      { h: T('Proč tři fakta', 'Why three fact tables') },
      {
        ul: [
          T('Prodeje: řádek = den × prodejna × kategorie (v ukázce agregováno na měsíc × kraj). Tržby a marže jsou aditivní přes všechny dimenze.', 'Sales: one row per day × store × category (aggregated to month × region in the sample). Revenue and margin are additive across every dimension.'),
          T('Účtenky: počet nákupů nejde sčítat přes kategorie – jeden nákup obsahuje více kategorií. Proto má vlastní fakt bez vazby na kategorii.', 'Receipts: a receipt count is not additive across categories – one basket spans several. So it gets its own fact with no category key.'),
          T('Plán: controlling ho sestavuje po měsících, krajích a kategoriích, ne po dnech ani kanálech. Ke kalendáři se váže virtuálně na úrovni měsíce (TREATAS), kanál ho nefiltruje vůbec.', 'Plan: finance builds it by month, region and category – not by day or channel. It links to the calendar virtually at month level (TREATAS); channel does not filter it at all.'),
        ],
      },
      { note: T('Důsledek: když filtrujete kanál, plnění plánu nedává smysl – report ho proto skryje a napíše proč (ISFILTERED). Chovat se „chytře“ je lepší než ukázat špatné číslo.', 'Consequence: when you filter a channel, plan attainment is meaningless – so the report hides it and says why (ISFILTERED). Better to behave than to show a wrong number.') },
    ],
  },
  {
    id: 'dax',
    title: T('DAX míry', 'DAX measures'),
    blocks: [
      { p: T('Hodnota vpravo nahoře u každé míry se počítá z aktuálních filtrů v reportu. Zkuste změnit slicer a vrátit se sem.', 'The value at the top right of each measure is computed from the current report filters. Change a slicer and come back.') },
      {
        code: {
          title: 'Tržby',
          lang: 'dax',
          code: `Tržby =
SUM ( Prodeje[Tržba] )`,
          live: live((m) => money(m.rev)),
        },
      },
      {
        code: {
          title: 'Tržby PY',
          lang: 'dax',
          code: `Tržby PY =
-- stejné období loni, ale jen do data, kdy letos máme data
CALCULATE (
    [Tržby],
    CALCULATETABLE (
        SAMEPERIODLASTYEAR ( 'Kalendář'[Datum] ),
        'Kalendář'[MáData] = TRUE
    )
)`,
          live: live((m) => money(m.revPY)),
          note: T('Sloupec Kalendář[MáData] = Datum ≤ poslední datum v prodejích. Bez něj by se leden–listopad letos srovnával s celým loňským rokem.', 'Calendar[HasData] = Date ≤ the last date in sales. Without it, January–November this year would be compared with the whole of last year.'),
        },
      },
      {
        code: {
          title: 'Tržby YoY %',
          lang: 'dax',
          code: `Tržby YoY % =
DIVIDE ( [Tržby] - [Tržby PY], [Tržby PY] )`,
          live: live((m) => pct(m.yoy, 1, { sign: true })),
        },
      },
      {
        code: {
          title: 'Plán YTD',
          lang: 'dax',
          code: `Plán YTD =
VAR _mesice =
    CALCULATETABLE (
        VALUES ( 'Kalendář'[MěsícKlíč] ),
        'Kalendář'[MáData] = TRUE
    )
RETURN
    CALCULATE (
        SUM ( Plán[Částka] ),
        TREATAS ( _mesice, Plán[MěsícKlíč] )
    )`,
          live: live((m) => money(m.plan)),
          note: T('TREATAS přenese filtr měsíců z denního kalendáře na plán v měsíční granularitě, aniž by v modelu musel být vztah mnoho:mnoho.', 'TREATAS applies the month filter from the daily calendar to the monthly plan without a many-to-many relationship in the model.'),
        },
      },
      {
        code: {
          title: 'Plnění plánu %',
          lang: 'dax',
          code: `Plnění plánu % =
IF (
    ISFILTERED ( Kanál[Kanál] ),
    BLANK (),  -- plán nemá rozpad na kanály
    DIVIDE ( [Tržby], [Plán YTD] )
)`,
          live: live((m) => (Number.isFinite(m.planPct) ? pct(m.planPct, 1) : '(BLANK)')),
        },
      },
      {
        code: {
          title: 'Hrubá marže %',
          lang: 'dax',
          code: `Hrubá marže % =
DIVIDE ( SUM ( Prodeje[HrubáMarže] ), [Tržby] )`,
          live: live((m) => pct(m.gmPct, 1)),
        },
      },
      {
        code: {
          title: 'Průměrný nákup',
          lang: 'dax',
          code: `Průměrný nákup =
DIVIDE ( [Tržby], SUM ( Účtenky[Počet] ) )`,
          live: live((m) => money(m.aov, { unit: 0 })),
          note: T('Při filtru kategorie se jmenovatel nemění (účtenky kategorii neznají) – míra pak ukazuje útratu za kategorii na jednu účtenku. Karta to v podtitulku vysvětlí.', 'With a category filter the denominator does not change (receipts have no category), so the measure shows category spend per receipt. The card explains this in its subtitle.'),
        },
      },
    ],
  },
  {
    id: 'decisions',
    title: T('Rozhodnutí', 'Decisions'),
    blocks: [
      {
        decisions: [
          {
            q: T('Plán nerozpočítávat na dny ani kanály', 'Do not spread the plan to days or channels'),
            a: T('Rozpočítání by vytvořilo čísla, která nikdo neplánoval. Plán zůstává v granularitě, ve které vznikl, a s kalendářem se spojí přes TREATAS. Report pak u kanálu poctivě ukáže, že plán není.', 'Spreading would invent numbers nobody planned. The plan stays at its native grain and joins the calendar via TREATAS. The report then honestly shows there is no plan by channel.'),
          },
          {
            q: T('Jednosměrné vztahy, žádné „Both“', 'Single-direction relationships, no “Both”'),
            a: T('Obousměrné filtrování mezi fakty vede k nejednoznačným cestám a pomalým dotazům. Kde je potřeba (např. slicer jen s hodnotami s daty), stačí filtr na úrovni vizuálu nebo míra.', 'Bidirectional filtering between facts creates ambiguous paths and slow queries. Where needed (e.g. a slicer showing only values with data), a visual-level filter or a measure is enough.'),
          },
          {
            q: T('Vlastní tabulka kalendáře, automatické datum/čas vypnuté', 'Own calendar table, auto date/time off'),
            a: T('Jedna označená tabulka kalendáře místo skrytých tabulek pro každý sloupec s datem: menší model a fungující time intelligence (SAMEPERIODLASTYEAR, DATEADD).', 'One marked calendar table instead of hidden tables for every date column: a smaller model and working time intelligence (SAMEPERIODLASTYEAR, DATEADD).'),
          },
          {
            q: T('Zabezpečení na úrovni řádků podle kraje', 'Row-level security by region'),
            a: T('Dynamické RLS: tabulka Manažer ↔ KrajKód a filtr USERPRINCIPALNAME(). Regionální manažer vidí jen svůj kraj, vedení vše. Role se testují přes „Zobrazit jako“.', 'Dynamic RLS: a Manager ↔ RegionCode table filtered by USERPRINCIPALNAME(). A regional manager sees only their region; leadership sees everything. Roles are tested with “View as”.'),
          },
          {
            q: T('Import a přírůstková aktualizace', 'Import with incremental refresh'),
            a: T('S licencí Pro jde naplánovat až 8 aktualizací denně; přírůstková aktualizace načítá jen poslední dny. Až firma přejde na Fabric, stejné tabulky mohou ležet v lakehouse a model je přečte v režimu Direct Lake.', 'With a Pro licence you can schedule up to 8 refreshes a day; incremental refresh loads only recent days. When the company moves to Fabric, the same tables can live in a lakehouse and the model reads them in Direct Lake mode.'),
          },
        ],
      },
    ],
  },
];

/* =====================================================================
   DEFINICE REPORTU
   ===================================================================== */

export default {
  id: 'velmora',
  company: { name: 'Velmora Market', tag: T('Síť supermarketů', 'Supermarket chain') },
  title: T('Obchodní výkonnost', 'Sales performance'),
  asOf: '2026-11-30',
  mainTable: 'sales',
  theme: {
    primary: '#0f7b4f',
    accent: '#e8771a',
    canvas: '#edf2ee',
    header: { bg: '#0b5e3c', fg: '#ffffff', sub: '#cde6d8', accent: '#b9e27f' },
    data: ['#0f7b4f', '#e8771a', '#3d8fd1', '#c2185b', '#6f9f2a', '#8a63c9'],
    good: '#107c41',
    bad: '#c4314b',
    py: '#9aa5a0',
    plan: '#3b3a39',
    // tmavý režim: vlastní kroky ověřené validátorem palet proti tmavé ploše (CVD ΔE ≥ 8, kontrast ≥ 3 : 1)
    dark: { data: ['#409e70', '#e67516', '#3d8fd1', '#db376f', '#73a430', '#9771d8'] },
  },
  fields: {
    year: { label: T('Rok', 'Year'), values: [2025, 2026] },
    month: { label: T('Měsíc', 'Month'), values: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], format: (m) => monthName(m, true) },
    region: { label: T('Kraj', 'Region'), values: REGIONS.map((r) => r.id), format: regionName },
    nuts2: { label: T('Region soudržnosti', 'NUTS 2 region'), values: NUTS2.map((r) => r.id), format: nutsName },
    channel: { label: T('Kanál', 'Channel'), values: CHANNELS.map((c) => c.id), format: channelName },
    category: { label: T('Kategorie', 'Category'), values: CATS.map((c) => c.id), format: catName },
  },
  defaults: { year: [2026] },
  filters: [{ field: 'category', label: T('Kategorie', 'Category') }],
  filtersNote: T('Slicery nahoře platí pro všechny stránky. Kanál nefiltruje plán – ten se po kanálech nesestavuje.', 'The slicers at the top apply to every page. Channel does not filter the plan – it is not built by channel.'),
  tables: build,
  pages: [overview, regions, assortment],
  about,
};
