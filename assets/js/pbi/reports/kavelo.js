// Kavelo – fiktivní český e-shop s kávou a vybavením pro domácí baristy. Report s vestavěným „datovým agentem“.
// Všechna čísla jsou vymyšlená a generují se deterministicky. Asistent je simulace v prohlížeči: žádný jazykový model.

import { T, L, money, count, pct, pp, axis, monthName, sum, group, ratio, growth, random, jitter } from '../core.js';

/* =====================================================================
   DIMENZE
   ===================================================================== */

const CATS = [
  { id: 'BEANS', cs: 'Kávová zrna', en: 'Coffee beans', dax: 'Coffee beans', short: T('Zrna', 'Beans'), share: [0.4, 0.355], gm: [0.352, 0.337], aov: 640 },
  { id: 'MACH', cs: 'Kávovary', en: 'Espresso machines', dax: 'Espresso machines', short: T('Kávovary', 'Machines'), share: [0.26, 0.325], gm: [0.228, 0.231], aov: 9200 },
  { id: 'GRIND', cs: 'Mlýnky', en: 'Grinders', dax: 'Grinders', short: T('Mlýnky', 'Grinders'), share: [0.12, 0.125], gm: [0.292, 0.294], aov: 3300 },
  { id: 'ACC', cs: 'Příslušenství', en: 'Accessories', dax: 'Accessories', short: T('Příslušenství', 'Accessories'), share: [0.14, 0.12], gm: [0.452, 0.455], aov: 780 },
  { id: 'CARE', cs: 'Čištění a péče', en: 'Cleaning & care', dax: 'Cleaning & care', short: T('Péče', 'Care'), share: [0.08, 0.075], gm: [0.505, 0.51], aov: 420 },
];
const CAT = Object.fromEntries(CATS.map((c) => [c.id, c]));
const catIdx = (id) => CATS.findIndex((c) => c.id === id);

// w = podíl produktu v kategorii [2025, 2026], mo = odchylka marže, a = relativní cena
const PRODUCTS = [
  { id: 'ESP', cat: 'BEANS', cs: 'Espresso Blend Crema 1 kg', en: 'Espresso Blend Crema 1 kg', w: [0.46, 0.42], mo: -0.012, a: 1.25 },
  { id: 'SOE', cat: 'BEANS', cs: 'Single Origin Etiopie 250 g', en: 'Single Origin Ethiopia 250 g', w: [0.3, 0.34], mo: 0.028, a: 0.55 },
  { id: 'FIL', cat: 'BEANS', cs: 'Filtr Mix Brazílie 500 g', en: 'Filter Mix Brazil 500 g', w: [0.24, 0.24], mo: -0.016, a: 0.85 },
  { id: 'ROMA', cat: 'MACH', cs: 'Pákový kávovar Roma Pro', en: 'Lever machine Roma Pro', w: [0.3, 0.28], mo: 0.03, a: 1.5 },
  { id: 'NOVA', cat: 'MACH', cs: 'Automatický kávovar Nova S', en: 'Automatic machine Nova S', w: [0.38, 0.5], mo: -0.035, a: 1.0 },
  { id: 'MINI', cat: 'MACH', cs: 'Kapslový kávovar Mini', en: 'Capsule machine Mini', w: [0.32, 0.22], mo: 0.013, a: 0.35 },
  { id: 'MAN', cat: 'GRIND', cs: 'Ruční mlýnek Compact', en: 'Hand grinder Compact', w: [0.4, 0.34], mo: -0.02, a: 0.5 },
  { id: 'ELEC', cat: 'GRIND', cs: 'Elektrický mlýnek Burr 40', en: 'Electric grinder Burr 40', w: [0.4, 0.44], mo: 0.01, a: 1.0 },
  { id: 'PROZ', cat: 'GRIND', cs: 'Mlýnek Pro Zero', en: 'Grinder Pro Zero', w: [0.2, 0.22], mo: 0.04, a: 1.9 },
  { id: 'TAMP', cat: 'ACC', cs: 'Sada tamper + podložka', en: 'Tamper + mat set', w: [0.3, 0.28], mo: 0.03, a: 0.8 },
  { id: 'MILK', cat: 'ACC', cs: 'Konvička na mléko 600 ml', en: 'Milk jug 600 ml', w: [0.35, 0.34], mo: -0.01, a: 0.6 },
  { id: 'SCALE', cat: 'ACC', cs: 'Váha s časovačem', en: 'Scale with timer', w: [0.35, 0.38], mo: -0.01, a: 1.5 },
  { id: 'DESC', cat: 'CARE', cs: 'Odvápňovač 500 ml', en: 'Descaler 500 ml', w: [0.4, 0.4], mo: -0.01, a: 0.8 },
  { id: 'TABS', cat: 'CARE', cs: 'Čisticí tablety 100 ks', en: 'Cleaning tablets (100)', w: [0.35, 0.35], mo: 0.02, a: 1.0 },
  { id: 'WFIL', cat: 'CARE', cs: 'Vodní filtr do kávovaru', en: 'Machine water filter', w: [0.25, 0.25], mo: -0.01, a: 1.5 },
];
const PROD = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));

const COUNTRIES = [
  { id: 'CZ', cs: 'Česko', en: 'Czechia', share: [0.8, 0.77], gm: 0, aov: 1 },
  { id: 'SK', cs: 'Slovensko', en: 'Slovakia', share: [0.2, 0.23], gm: -0.008, aov: 0.97 },
];
const CTRY = Object.fromEntries(COUNTRIES.map((c) => [c.id, c]));

const SOURCES = [
  { id: 'ORG', cs: 'Organické vyhledávání', en: 'Organic search', share: [0.34, 0.33], gm: 0.008, aov: 1.0 },
  { id: 'PAID', cs: 'Placené vyhledávání', en: 'Paid search', share: [0.27, 0.25], gm: -0.004, aov: 0.95 },
  { id: 'SOC', cs: 'Sociální sítě', en: 'Social', share: [0.08, 0.09], gm: -0.012, aov: 0.85 },
  { id: 'NEWS', cs: 'Newsletter', en: 'Newsletter', share: [0.14, 0.14], gm: 0.025, aov: 1.12 },
  { id: 'MKT', cs: 'Marketplace', en: 'Marketplace', share: [0.17, 0.19], gm: -0.045, aov: 0.9 },
];
const SRC = Object.fromEntries(SOURCES.map((s) => [s.id, s]));
const srcIdx = (id) => SOURCES.findIndex((s) => s.id === id);

const SEAS = [0.92, 0.86, 0.9, 0.88, 0.86, 0.82, 0.8, 0.82, 0.95, 1.05, 1.62, 1.35];
const CAT_SEAS = { MACH: { 1: 0.96, 11: 1.22, 12: 1.1 }, GRIND: { 11: 1.12 }, BEANS: { 11: 0.96, 1: 1.03, 2: 1.03 } };
const SRC_SEAS = { NEWS: { 11: 1.35, 12: 1.15 }, PAID: { 11: 1.15 } };
const LAST_MONTH = { 2025: 12, 2026: 11 };

/* =====================================================================
   DATA – jedna tabulka faktů: měsíc × země × zdroj × produkt
   ===================================================================== */

function build() {
  ROLE = 'all';
  const rnd = random(20261130);
  const sales = [];
  for (const y of [2025, 2026]) {
    const yi = y - 2025;
    for (let m = 1; m <= LAST_MONTH[y]; m++) {
      const total = 13e6 * (y === 2025 ? 1 + 0.011 * (m - 1) : 1.24 * (1 + 0.004 * (m - 1))) * SEAS[m - 1];
      for (const C of COUNTRIES) {
        for (const S of SOURCES) {
          for (const P of PRODUCTS) {
            const cat = CAT[P.cat];
            const f = total * C.share[yi] * S.share[yi] * cat.share[yi] * P.w[yi] * ((CAT_SEAS[P.cat] || {})[m] || 1) * ((SRC_SEAS[S.id] || {})[m] || 1) * jitter(rnd, 0.05);
            const rev = Math.round(f);
            const rate = cat.gm[yi] + P.mo + C.gm + S.gm + (rnd() - 0.5) * 0.006;
            const orders = Math.max(1, Math.round(rev / (cat.aov * P.a * C.aov * S.aov * jitter(rnd, 0.03))));
            sales.push({ year: y, month: m, country: C.id, source: S.id, category: P.cat, product: P.id, rev, gm: Math.round(rev * rate), orders });
          }
        }
      }
    }
  }
  return { sales };
}

/* =====================================================================
   ROLE (RLS) – modul drží aktuální roli, filtr je uvnitř pomocníka R()
   ===================================================================== */

let ROLE = 'all';
const ROLES = [
  { id: 'all', cs: 'Vedení', en: 'Leadership', desc: T('Vidí všechna data.', 'Sees all the data.'), rule: null, test: () => true },
  { id: 'mach', cs: 'Manažer kategorie Kávovary', en: 'Category manager Machines', desc: T('Vidí jen kategorii Kávovary.', 'Sees the Espresso machines category only.'), rule: `'Product'[Category] = "Espresso machines"`, test: (r) => r.category === 'MACH' },
  { id: 'sk', cs: 'Manažer SK', en: 'SK country manager', desc: T('Vidí jen Slovensko.', 'Sees Slovakia only.'), rule: `'Geography'[Country] = "SK"`, test: (r) => r.country === 'SK' },
];
const roleDef = () => ROLES.find((r) => r.id === ROLE) || ROLES[0];
const roleName = () => L(roleDef());
const roleRows = (rows) => (ROLE === 'all' ? rows : rows.filter(roleDef().test));
/** Všechny vizuály i agent čtou řádky jen přes R() – role se tak nedá zrušit slicerem ani panelem filtrů. */
const R = (q, table, opts) => roleRows(q.rows(table, opts));
const roleTag = () => `${L(T('Role', 'Role'))}: ${roleName()}`;
const withRole = (cs, en) => `${L(T(cs, en))} · ${roleTag()}`;

function setRole(engine, id) {
  ROLE = id;
  // engine nemá veřejné „překresli“: krátká změna nepoužívaného pole vyvolá přepočet všech vizuálů a hned se vrátí
  engine.setValues('rolePing', ['x']);
  engine.setValues('rolePing', [], { silent: true });
}

/* =====================================================================
   MÍRY (obdoba DAX měr – viz „Jak je to postavené“)
   ===================================================================== */

const yearOf = (q) => {
  const v = q.values('year');
  return v && v.size ? Math.max(...v) : 2026;
};

function measures(q, opts = {}) {
  const y = yearOf(q);
  const cur = R(q, 'sales', opts);
  const months = new Set(cur.map((r) => r.month));
  const prev = R(q, 'sales', { ...opts, ignore: [...(opts.ignore || []), 'year'] }).filter((r) => r.year === y - 1 && months.has(r.month));
  const rev = sum(cur, 'rev');
  const gm = sum(cur, 'gm');
  const orders = sum(cur, 'orders');
  const revPY = sum(prev, 'rev');
  const gmPY = sum(prev, 'gm');
  const ordersPY = sum(prev, 'orders');
  return { y, cur, prev, months, rev, gm, orders, revPY, gmPY, ordersPY, yoy: growth(rev, revPY), gmPct: ratio(gm, rev), gmPctPY: ratio(gmPY, revPY), aov: ratio(rev, orders), aovPY: ratio(revPY, ordersPY) };
}

/** Rozklad změny marže: mix kategorií (změna podílů) a rate efekt (změna marže v kategorii). Součet = změna celkové marže. */
function bridge(m) {
  const c = group(m.cur, 'category', ['rev', 'gm']);
  const p = group(m.prev, 'category', ['rev', 'gm']);
  const M0 = m.gmPctPY;
  const rows = [];
  let mix = 0;
  let rate = 0;
  for (const cat of CATS) {
    const a = c.get(cat.id);
    const b = p.get(cat.id);
    if (!a && !b) continue;
    const rev1 = a ? a.rev : 0;
    const rev0 = b ? b.rev : 0;
    const w1 = rev1 / m.rev;
    const w0 = rev0 / m.revPY;
    const m1 = rev1 ? a.gm / rev1 : b.gm / rev0;
    const m0 = rev0 ? b.gm / rev0 : m1;
    const mx = (w1 - w0) * (m0 - M0);
    const rt = w1 * (m1 - m0);
    mix += mx;
    rate += rt;
    rows.push({ id: cat.id, w1, w0, m1, m0, mix: mx, rate: rt });
  }
  return { rows, mix, rate, total: m.gmPct - m.gmPctPY };
}

/* ---------- popisky ---------- */
const catName = (id) => L(CAT[id] || { cs: id, en: id });
const catShort = (id) => L(CAT[id] ? CAT[id].short : id);
const prodName = (id) => L(PROD[id] || { cs: id, en: id });
const ctryName = (id) => L(CTRY[id] || { cs: id, en: id });
const srcName = (id) => L(SRC[id] || { cs: id, en: id });
const czk = (v) => money(v);
const czkShort = (v) => money(v, { currency: false });
const monthsLabel = (months) => {
  const list = [...months].sort((a, b) => a - b);
  if (!list.length) return '';
  if (list.length === 1) return monthName(list[0], true);
  const contiguous = list.every((mm, i) => i === 0 || mm === list[i - 1] + 1);
  return contiguous ? `${monthName(list[0])}–${monthName(list[list.length - 1])}` : `${list.length} ${L(T('měsíců', 'months'))}`;
};
const tone = (v) => (!Number.isFinite(v) || Math.abs(v) < 1e-9 ? null : v > 0 ? 'good' : 'bad');
const dir = (v) => (!Number.isFinite(v) || Math.abs(v) < 1e-9 ? 'flat' : v > 0 ? 'up' : 'down');
const sortedKeys = (map) => [...map.keys()].sort((a, b) => a - b);
const noData = { empty: true, emptyText: T('Pro vybrané filtry a roli nejsou data.', 'No data for the selected filters and role.') };

/* =====================================================================
   SLICERY
   ===================================================================== */
const SLICERS = [
  { id: 's-year', kind: 'slicer', field: 'year', style: 'tiles', multi: false, force: true, title: T('Rok', 'Year'), at: [0, 0, 2, 1] },
  { id: 's-month', kind: 'slicer', field: 'month', style: 'dropdown', title: T('Měsíc', 'Month'), at: [2, 0, 3, 1] },
  { id: 's-country', kind: 'slicer', field: 'country', style: 'dropdown', title: T('Země', 'Country'), at: [5, 0, 3, 1] },
  { id: 's-source', kind: 'slicer', field: 'source', style: 'dropdown', title: T('Zdroj návštěvnosti', 'Traffic source'), at: [8, 0, 4, 1] },
];

/* =====================================================================
   STRÁNKA 1 – PRODEJE
   ===================================================================== */

const sales = {
  id: 'prodeje',
  title: T('Prodeje', 'Sales'),
  minRow: 56,
  visuals: [
    ...SLICERS,
    {
      id: 'c-rev',
      kind: 'card',
      title: T('Tržby', 'Revenue'),
      at: [0, 1, 3, 2],
      data(q, h) {
        const m = measures(q);
        if (!m.cur.length) return { label: T('Tržby', 'Revenue'), value: '—', sub: roleTag() };
        const by = group(m.cur, 'month', ['rev']);
        return {
          label: T('Tržby', 'Revenue'),
          value: czk(m.rev),
          delta: { text: pct(m.yoy, 1, { sign: true }), dir: dir(m.yoy), good: m.yoy >= 0, note: T('vs. loni', 'vs last year') },
          sub: `${monthsLabel(m.months)} ${m.y} · ${roleTag()}`,
          spark: { values: sortedKeys(by).map((k) => by.get(k).rev), color: h.theme.primary },
        };
      },
    },
    {
      id: 'c-orders',
      kind: 'card',
      title: T('Objednávky', 'Orders'),
      at: [3, 1, 3, 2],
      data(q, h) {
        const m = measures(q);
        if (!m.cur.length) return { label: T('Objednávky', 'Orders'), value: '—' };
        const d = growth(m.orders, m.ordersPY);
        const by = group(m.cur, 'month', ['orders']);
        return {
          label: T('Objednávky', 'Orders'),
          value: count(m.orders),
          delta: { text: pct(d, 1, { sign: true }), dir: dir(d), good: d >= 0, note: T('vs. loni', 'vs last year') },
          sub: `${L(T('Loni', 'Last year'))}: ${Number.isFinite(d) ? count(m.ordersPY) : '—'}`,
          spark: { values: sortedKeys(by).map((k) => by.get(k).orders), color: h.theme.data[1] },
        };
      },
    },
    {
      id: 'c-aov',
      kind: 'card',
      title: T('Průměrná objednávka', 'Average order value'),
      at: [6, 1, 3, 2],
      data(q, h) {
        const m = measures(q);
        if (!m.cur.length) return { label: T('Průměrná objednávka', 'Average order value'), value: '—' };
        const d = growth(m.aov, m.aovPY);
        const by = group(m.cur, 'month', ['rev', 'orders']);
        return {
          label: T('Průměrná objednávka', 'Average order value'),
          value: money(m.aov, { unit: 0 }),
          delta: { text: pct(d, 1, { sign: true }), dir: dir(d), good: d >= 0, note: T('vs. loni', 'vs last year') },
          sub: T('Tržby / objednávky', 'Revenue / orders'),
          spark: { values: sortedKeys(by).map((k) => ratio(by.get(k).rev, by.get(k).orders)), color: h.theme.data[2] },
        };
      },
    },
    {
      id: 'c-gm',
      kind: 'card',
      title: T('Hrubá marže', 'Gross margin'),
      at: [9, 1, 3, 2],
      data(q, h) {
        const m = measures(q);
        if (!m.cur.length) return { label: T('Hrubá marže', 'Gross margin'), value: '—' };
        const d = m.gmPct - m.gmPctPY;
        const by = group(m.cur, 'month', ['rev', 'gm']);
        return {
          label: T('Hrubá marže', 'Gross margin'),
          value: pct(m.gmPct, 1),
          delta: { text: pp(d), dir: dir(d), good: d >= 0, note: T('vs. loni', 'vs last year') },
          sub: `${czk(m.gm)} ${L(T('hrubého zisku', 'gross profit'))}`,
          spark: { values: sortedKeys(by).map((k) => ratio(by.get(k).gm, by.get(k).rev)), color: h.theme.data[3] },
        };
      },
    },
    {
      id: 'l-trend',
      kind: 'line',
      title: T('Tržby po měsících', 'Revenue by month'),
      subtitle: T('Letos a loni', 'This year and last year'),
      at: [0, 3, 8, 4],
      mh: 270,
      data(q, h) {
        const y = yearOf(q);
        const mf = q.values('month');
        const months = Array.from({ length: 12 }, (_, i) => i + 1).filter((mm) => !mf || mf.has(mm));
        const cy = group(R(q, 'sales'), 'month', ['rev']);
        const py = group(R(q, 'sales', { ignore: ['year'] }).filter((r) => r.year === y - 1), 'month', ['rev']);
        if (!cy.size) return noData;
        const series = [{ name: `${L(T('Tržby', 'Revenue'))} ${y}`, values: months.map((mm) => (cy.has(mm) ? cy.get(mm).rev : null)), color: h.theme.primary, area: true }];
        if (py.size) series.push({ name: `${L(T('Tržby', 'Revenue'))} ${y - 1}`, values: months.map((mm) => (py.has(mm) ? py.get(mm).rev : null)), color: h.theme.py });
        return {
          subtitle: withRole('Letos a loni · listopad = Black Friday', 'This year and last · November = Black Friday'),
          field: 'month',
          x: months.map((mm) => ({ key: mm, label: monthName(mm), long: `${monthName(mm, true)} ${y}` })),
          series,
          format: czk,
          axis,
          min0: true,
          tipFoot: (i) => {
            const a = cy.get(months[i]);
            const b = py.get(months[i]);
            return a && b ? `${L(T('Meziročně', 'Year over year'))}: ${pct(growth(a.rev, b.rev), 1, { sign: true })}` : null;
          },
        };
      },
    },
    {
      id: 'b-cat',
      kind: 'bar',
      title: T('Tržby podle kategorií', 'Revenue by category'),
      subtitle: T('Klik filtruje stránku', 'Click to filter the page'),
      at: [8, 3, 4, 4],
      mh: 250,
      data(q, hx) {
        const g = group(R(q, 'sales'), 'category', ['rev']);
        if (!g.size) return noData;
        return {
          field: 'category',
          valueLabel: T('Tržby', 'Revenue'),
          format: czk,
          items: CATS.filter((c) => g.has(c.id))
            .map((c) => ({ key: c.id, label: catName(c.id), value: g.get(c.id).rev, color: undefined, ci: catIdx(c.id) }))
            .sort((a, b) => b.value - a.value)
            .map((it) => ({ ...it, color: hx.theme.data[it.ci] })),
        };
      },
    },
    {
      id: 'b-src',
      kind: 'bar',
      title: T('Zdroje návštěvnosti', 'Traffic sources'),
      subtitle: T('Tržby podle zdroje objednávky', 'Revenue by order source'),
      at: [0, 7, 4, 4],
      mh: 250,
      data(q, hx) {
        const g = group(R(q, 'sales'), 'source', ['rev']);
        if (!g.size) return noData;
        return {
          field: 'source',
          valueLabel: T('Tržby', 'Revenue'),
          format: czk,
          items: SOURCES.filter((s) => g.has(s.id))
            .map((s) => ({ key: s.id, label: srcName(s.id), value: g.get(s.id).rev, color: hx.theme.data[srcIdx(s.id)] }))
            .sort((a, b) => b.value - a.value),
        };
      },
    },
    {
      id: 'd-country',
      kind: 'donut',
      title: T('Česko a Slovensko', 'Czechia and Slovakia'),
      subtitle: T('Podíl na tržbách', 'Share of revenue'),
      at: [4, 7, 3, 4],
      mh: 250,
      data(q, hx) {
        const g = group(R(q, 'sales'), 'country', ['rev']);
        if (!g.size) return noData;
        const total = sum(R(q, 'sales'), 'rev');
        const items = COUNTRIES.filter((c) => g.has(c.id)).map((c) => ({ key: c.id, label: ctryName(c.id), value: g.get(c.id).rev, color: hx.theme.data[c.id === 'CZ' ? 0 : 2] }));
        return { field: 'country', items, valueLabel: T('Tržby', 'Revenue'), format: czk, center: { value: czk(total), label: T('tržby', 'revenue') } };
      },
    },
    {
      id: 't-prod',
      kind: 'table',
      title: T('Produkty', 'Products'),
      subtitle: T('Řazeno podle tržeb · klik filtruje stránku', 'Sorted by revenue · click to filter the page'),
      at: [7, 7, 5, 4],
      mh: 330,
      data(q) {
        const m = measures(q);
        if (!m.cur.length) return noData;
        const c = group(m.cur, 'product', ['rev', 'gm']);
        const p = group(m.prev, 'product', ['rev']);
        const rows = PRODUCTS.filter((x) => c.has(x.id)).map((x) => ({
          key: x.id,
          label: prodName(x.id),
          values: { rev: c.get(x.id).rev, yoy: growth(c.get(x.id).rev, p.has(x.id) ? p.get(x.id).rev : NaN), gm: ratio(c.get(x.id).gm, c.get(x.id).rev) },
        }));
        return {
          field: 'product',
          rowHeader: T('Produkt', 'Product'),
          compact: true,
          defaultSort: { key: 'rev', dir: 'desc' },
          columns: [
            { key: 'rev', label: T('Tržby', 'Revenue'), format: czkShort, bar: true },
            { key: 'yoy', label: T('Meziročně', 'YoY'), format: (v) => pct(v, 0, { sign: true }), tone: (v) => tone(v) },
          ],
          rows,
          total: { label: T('Celkem', 'Total'), values: { rev: m.rev, yoy: m.yoy } },
        };
      },
    },
  ],
};

/* =====================================================================
   STRÁNKA 2 – MARŽE (mix vs. marže v kategoriích)
   ===================================================================== */

const margin = {
  id: 'marze',
  title: T('Marže', 'Margin'),
  minRow: 56,
  visuals: [
    ...SLICERS,
    {
      id: 'c-gm2',
      kind: 'card',
      title: T('Hrubá marže', 'Gross margin'),
      at: [0, 1, 3, 2],
      data(q, h) {
        const m = measures(q);
        if (!m.cur.length) return { label: T('Hrubá marže', 'Gross margin'), value: '—', sub: roleTag() };
        const d = m.gmPct - m.gmPctPY;
        return {
          label: T('Hrubá marže', 'Gross margin'),
          value: pct(m.gmPct, 1),
          delta: { text: pp(d), dir: dir(d), good: d >= 0, note: T('vs. loni', 'vs last year') },
          sub: Number.isFinite(m.gmPctPY) ? `${L(T('Loni', 'Last year'))}: ${pct(m.gmPctPY, 1)}` : T('Loňská data nejsou k dispozici', 'No last-year data'),
        };
      },
    },
    {
      id: 'c-mix',
      kind: 'card',
      title: T('Efekt mixu kategorií', 'Category mix effect'),
      at: [3, 1, 3, 2],
      data(q) {
        const m = measures(q);
        if (!m.cur.length || !m.prev.length) return { label: T('Efekt mixu kategorií', 'Category mix effect'), value: '—', sub: T('Potřebuje srovnání s loňskem', 'Needs a last-year comparison') };
        const b = bridge(m);
        return { label: T('Efekt mixu kategorií', 'Category mix effect'), value: pp(b.mix), delta: { text: pp(b.mix), dir: dir(b.mix), good: b.mix >= 0, note: '' }, sub: T('Změna podílů kategorií s různou marží', 'Shift of shares between categories with different margins') };
      },
    },
    {
      id: 'c-rate',
      kind: 'card',
      title: T('Efekt marže v kategoriích', 'Category margin (rate) effect'),
      at: [6, 1, 3, 2],
      data(q) {
        const m = measures(q);
        if (!m.cur.length || !m.prev.length) return { label: T('Efekt marže v kategoriích', 'Category margin (rate) effect'), value: '—', sub: T('Potřebuje srovnání s loňskem', 'Needs a last-year comparison') };
        const b = bridge(m);
        return { label: T('Efekt marže v kategoriích', 'Category margin (rate) effect'), value: pp(b.rate), delta: { text: pp(b.rate), dir: dir(b.rate), good: b.rate >= 0, note: '' }, sub: T('Změna marže uvnitř kategorií', 'Change of margin inside categories') };
      },
    },
    {
      id: 'c-gp',
      kind: 'card',
      title: T('Hrubý zisk', 'Gross profit'),
      at: [9, 1, 3, 2],
      data(q, h) {
        const m = measures(q);
        if (!m.cur.length) return { label: T('Hrubý zisk', 'Gross profit'), value: '—' };
        const d = growth(m.gm, m.gmPY);
        const by = group(m.cur, 'month', ['gm']);
        return {
          label: T('Hrubý zisk', 'Gross profit'),
          value: czk(m.gm),
          delta: { text: pct(d, 1, { sign: true }), dir: dir(d), good: d >= 0, note: T('vs. loni', 'vs last year') },
          sub: `${L(T('Loni', 'Last year'))}: ${Number.isFinite(d) ? czk(m.gmPY) : '—'}`,
          spark: { values: sortedKeys(by).map((k) => by.get(k).gm), color: h.theme.data[3] },
        };
      },
    },
    {
      id: 'w-bridge',
      kind: 'waterfall',
      title: T('Most marže: loni → letos', 'Margin bridge: last year → this year'),
      subtitle: T('Hrubá marže v %, rozložená na mix a marži v kategoriích', 'Gross margin %, split into mix and category margin'),
      at: [0, 3, 5, 5],
      mh: 320,
      data(q, h) {
        const m = measures(q);
        if (!m.cur.length || !m.prev.length) return { empty: true, emptyText: T('Rozklad potřebuje loňská data (rok 2026) a neprázdný výběr.', 'The bridge needs last-year data (select 2026) and a non-empty selection.') };
        const b = bridge(m);
        return {
          subtitle: withRole('Hrubá marže v %: mix a marže v kategoriích', 'Gross margin %: mix and category margin'),
          steps: [
            { key: 'PY', label: `${L(T('Marže', 'Margin'))} ${m.y - 1}`, value: m.gmPctPY, total: true },
            { key: 'MIX', label: L(T('Mix', 'Mix')), value: b.mix },
            { key: 'RATE', label: L(T('Marže kat.', 'Cat. margin')), value: b.rate },
            { key: 'CY', label: `${L(T('Marže', 'Margin'))} ${m.y}`, value: m.gmPct, total: true },
          ],
          format: (v) => pct(v, 1),
          deltaFormat: (v) => pp(v),
          axis: (v) => pct(v, 0),
          zeroBased: false,
          totalLabel: T('Hrubá marže', 'Gross margin'),
          deltaLabel: T('Změna', 'Change'),
          colors: { total: h.theme.primary, up: h.theme.good, down: h.theme.bad },
        };
      },
    },
    {
      id: 'x-cat',
      kind: 'matrix',
      title: T('Rozklad podle kategorií', 'Breakdown by category'),
      subtitle: T('Mix = (podíl letos − loni) × (marže kategorie loni − marže celkem loni) · Marže kat. = podíl letos × změna marže', 'Mix = (share now − before) × (category margin before − total margin before) · Cat. margin = share now × margin change'),
      at: [5, 3, 7, 5],
      mh: 330,
      data(q) {
        const m = measures(q);
        if (!m.cur.length) return noData;
        const hasPY = m.prev.length > 0;
        const b = hasPY ? bridge(m) : { rows: [], mix: NaN, rate: NaN };
        const by = Object.fromEntries(b.rows.map((r) => [r.id, r]));
        const cur = group(m.cur, 'category', ['rev', 'gm']);
        const rows = CATS.filter((c) => cur.has(c.id)).map((c) => {
          const r = by[c.id];
          return { key: c.id, label: catName(c.id), values: { share: cur.get(c.id).rev / m.rev, gm0: r ? r.m0 : NaN, gm1: cur.get(c.id).gm / cur.get(c.id).rev, mix: r ? r.mix : NaN, rate: r ? r.rate : NaN } };
        });
        return {
          field: 'category',
          rowHeader: T('Kategorie', 'Category'),
          defaultSort: { key: 'share', dir: 'desc' },
          columns: [
            { key: 'share', label: T('Podíl', 'Share'), format: (v) => pct(v, 1), bar: true },
            { key: 'gm0', label: T('Marže loni', 'Margin PY'), format: (v) => pct(v, 1) },
            { key: 'gm1', label: T('Marže letos', 'Margin CY'), format: (v) => pct(v, 1) },
            { key: 'mix', label: T('Mix', 'Mix'), format: (v) => pp(v, 2), tone: (v) => tone(v) },
            { key: 'rate', label: T('Marže kat.', 'Cat. margin'), format: (v) => pp(v, 2), tone: (v) => tone(v) },
          ],
          rows,
          total: { label: T('Celkem', 'Total'), values: { share: 1, gm0: m.gmPctPY, gm1: m.gmPct, mix: b.mix, rate: b.rate } },
        };
      },
    },
    {
      id: 'l-gm',
      kind: 'line',
      title: T('Hrubá marže po měsících', 'Gross margin by month'),
      subtitle: T('Letos a loni · pokles v listopadu: Black Friday táhne kávovary', 'This year and last · November dip: Black Friday pulls machines'),
      at: [0, 8, 6, 4],
      mh: 260,
      data(q, h) {
        const y = yearOf(q);
        const mf = q.values('month');
        const months = Array.from({ length: 12 }, (_, i) => i + 1).filter((mm) => !mf || mf.has(mm));
        const cy = group(R(q, 'sales'), 'month', ['rev', 'gm']);
        const py = group(R(q, 'sales', { ignore: ['year'] }).filter((r) => r.year === y - 1), 'month', ['rev', 'gm']);
        if (!cy.size) return noData;
        const at = (g, mm) => (g.has(mm) ? ratio(g.get(mm).gm, g.get(mm).rev) : null);
        const series = [{ name: `${L(T('Marže', 'Margin'))} ${y}`, values: months.map((mm) => at(cy, mm)), color: h.theme.data[1] }];
        if (py.size) series.push({ name: `${L(T('Marže', 'Margin'))} ${y - 1}`, values: months.map((mm) => at(py, mm)), color: h.theme.py });
        return { field: 'month', x: months.map((mm) => ({ key: mm, label: monthName(mm), long: `${monthName(mm, true)} ${y}` })), series, format: (v) => pct(v, 1), axis: (v) => pct(v, 0), min0: false, minSpan: 0.03 };
      },
    },
    {
      id: 'b-gm-src',
      kind: 'bar',
      title: T('Marže podle zdroje vs. průměr', 'Margin by source vs average'),
      subtitle: T('Rozdíl v p. b. proti celkové marži · marketplace odvádí provize', 'Difference in pp vs total margin · the marketplace charges fees'),
      at: [6, 8, 6, 4],
      mh: 260,
      data(q, h) {
        const m = measures(q);
        if (!m.cur.length) return noData;
        const g = group(m.cur, 'source', ['rev', 'gm']);
        return {
          field: 'source',
          diverging: true,
          colors: { pos: h.theme.good, neg: h.theme.bad },
          valueLabel: T('Rozdíl marže', 'Margin difference'),
          format: (v) => pp(v),
          items: SOURCES.filter((s) => g.has(s.id))
            .map((s) => ({ key: s.id, label: srcName(s.id), value: ratio(g.get(s.id).gm, g.get(s.id).rev) - m.gmPct }))
            .sort((a, b) => b.value - a.value),
        };
      },
    },
  ],
};

/* =====================================================================
   ASISTENT – simulace datového agenta (bez jazykového modelu)
   ===================================================================== */

const AI_INSTRUCTIONS = [
  T('Odpovídej jen z datového modelu a schválených měr. Nic si nevymýšlej.', 'Answer only from the data model and approved measures. Never make things up.'),
  T('Používej explicitní míry ([Revenue], [GM %] …). Sloupce sám nesčítej.', 'Use explicit measures ([Revenue], [GM %] …). Never sum columns yourself.'),
  T('Změnu marže vždy rozlož na mix kategorií a marži v kategoriích.', 'Always split a margin change into category mix and category margin.'),
  T('Neodhaduj budoucí hodnoty a nevytvářej predikce. Nabídni trend nebo meziroční srovnání.', 'Never estimate future values or create forecasts. Offer the trend or a year-over-year comparison.'),
  T('Dotazuj se v kontextu aktuálního uživatele. Nikdy neukazuj data mimo jeho roli (RLS).', "Query in the current user's context. Never show data outside their role (RLS)."),
  T('U každé odpovědi uveď použité míry a filtry. Nesedí-li otázka na model, řekni to.', 'For every answer state the measures and filters used. If the question does not fit the model, say so.'),
];

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const KEYS = {
  forecast: ['predik', 'budouc', 'pristi', 'forecast', 'predict', 'next', '2027', 'budem', 'bude', 'prognoz', 'future', '=will'],
  margin: ['marz', 'margin', 'mix', 'proc', 'why', 'rozklad', 'bridge'],
  products: ['produkt', 'product', 'nejlep', 'nejhor', 'best', 'worst', '=top'],
  country: ['slovensk', 'czech', 'cesk', 'zem', 'countr', '=sk', '=cz', 'srovn', 'compar', '=vs'],
  categories: ['kategor', 'categor', 'kavovar', 'machine', 'zrna', 'beans', 'sortiment'],
  trend: ['trzb', 'revenue', 'sales', 'prodej', 'trend', 'vyvoj', 'mesic', 'month', 'obrat', 'sell', 'prodal'],
};
function matchIntent(text) {
  const tokens = norm(text).split(/[^a-z0-9]+/).filter(Boolean);
  for (const id of ['forecast', 'margin', 'products', 'country', 'categories', 'trend']) {
    if (KEYS[id].some((k) => (k[0] === '=' ? tokens.includes(k.slice(1)) : tokens.some((t) => t.startsWith(k))))) return id;
  }
  return null;
}

const QUESTIONS = [
  { id: 'trend', q: T('Jak se vyvíjejí tržby?', 'How is revenue trending?') },
  { id: 'categories', q: T('Které kategorie prodávají nejvíc?', 'Which categories sell the most?') },
  { id: 'margin', q: T('Proč se změnila hrubá marže?', 'Why did gross margin change?') },
  { id: 'country', q: T('Porovnej Česko a Slovensko', 'Compare Czechia and Slovakia') },
  { id: 'products', q: T('Nejlepší a nejhorší produkty', 'Best and worst products') },
  { id: 'forecast', q: T('Jaké budou tržby v příštím roce?', 'What will revenue be next year?') },
];

/** Dotaz DAX z aktuálních filtrů. Role se do dotazu nepíše – uplatní ji model. */
function buildDax(q, groupBy, measuresList, order) {
  const args = [`TREATAS ( { ${yearOf(q)} }, 'Date'[Year] )`];
  const mm = q.values('month');
  if (mm && mm.size) args.push(`TREATAS ( { ${[...mm].sort((a, b) => a - b).join(', ')} }, 'Date'[Month Number] )`);
  const add = (field, col, fn) => {
    const v = q.values(field);
    if (v && v.size) args.push(`TREATAS ( { ${[...v].map((x) => `"${fn(x)}"`).join(', ')} }, ${col} )`);
  };
  add('country', "'Geography'[Country]", (x) => x);
  add('source', "'Traffic Source'[Source]", (x) => SRC[x].en);
  add('category', "'Product'[Category]", (x) => CAT[x].dax);
  add('product', "'Product'[Product]", (x) => PROD[x].en);
  const head = roleDef().rule ? `-- RLS role "${roleDef().en}" is applied by the semantic model, not by this query:\n-- ${roleDef().rule}\n` : '-- RLS role "Leadership": no table filter\n';
  const body = [...groupBy, ...args, ...measuresList.map(([n, e]) => `"${n}", ${e}`)].map((x) => `    ${x}`).join(',\n');
  return `${head}EVALUATE\nSUMMARIZECOLUMNS (\n${body}\n)\nORDER BY ${order}`;
}

const MAP_COMMON = [
  { from: T('letos / loni', 'this year / last year'), to: "'Date'[Year] + [Revenue PY]" },
];

/** Tvorba odpovědí. Vrací { text, intent, map, dax, result(host), verified } – vše z aktuálního stavu enginu a role. */
const INTENTS = {
  trend(q) {
    const m = measures(q);
    const by = group(m.cur, 'month', ['rev']);
    const pyBy = group(m.prev, 'month', ['rev']);
    const best = [...by.entries()].sort((a, b) => b[1].rev - a[1].rev)[0];
    const text = !m.cur.length
      ? T('Pro vybrané filtry a roli nejsou data.', 'No data for the selected filters and role.')
      : T(
          `Tržby za ${monthsLabel(m.months)} ${m.y} jsou ${czk(m.rev)}${Number.isFinite(m.yoy) ? `, meziročně ${pct(m.yoy, 1, { sign: true })}` : ''}. Nejsilnější měsíc je ${monthName(best[0], true)} (${czk(best[1].rev)})${best[0] === 11 ? ' – efekt Black Friday' : ''}.`,
          `Revenue for ${monthsLabel(m.months)} ${m.y} is ${czk(m.rev)}${Number.isFinite(m.yoy) ? `, ${pct(m.yoy, 1, { sign: true })} year over year` : ''}. The strongest month is ${monthName(best[0], true)} (${czk(best[1].rev)})${best[0] === 11 ? ' – the Black Friday effect' : ''}.`
        );
    return {
      text,
      intent: T('Vývoj tržeb v čase → míra [Revenue] po měsících', 'Revenue over time → measure [Revenue] by month'),
      map: [
        { from: T('tržby', 'revenue'), to: '[Revenue]', note: T('synonymum míry', 'measure synonym') },
        { from: T('vyvíjejí', 'trending'), to: "'Date'[Month Number]", note: T('osa času', 'time axis') },
        ...MAP_COMMON,
      ],
      dax: buildDax(q, ["'Date'[Month Number]"], [['Revenue', '[Revenue]'], ['Revenue PY', '[Revenue PY]']], "'Date'[Month Number]"),
      verified: m.cur.length ? T('Tržby po měsících (meziročně)', 'Revenue by month (YoY)') : null,
      result(host) {
        const max = Math.max(1, ...[...by.values()].map((v) => v.rev));
        for (const k of sortedKeys(by)) {
          const prev = pyBy.get(k);
          barRow(host, monthName(k), by.get(k).rev / max, czkShort(by.get(k).rev), prev ? pct(growth(by.get(k).rev, prev.rev), 0, { sign: true }) : '', 0);
        }
      },
    };
  },
  categories(q) {
    const m = measures(q);
    const g = group(m.cur, 'category', ['rev', 'gm']);
    const list = CATS.filter((c) => g.has(c.id)).sort((a, b) => g.get(b.id).rev - g.get(a.id).rev);
    const text = !list.length
      ? T('Pro vybrané filtry a roli nejsou data.', 'No data for the selected filters and role.')
      : T(
          `Nejvíc prodává kategorie ${catName(list[0].id)}: ${czk(g.get(list[0].id).rev)} (${pct(g.get(list[0].id).rev / m.rev, 0)} tržeb) s marží ${pct(ratio(g.get(list[0].id).gm, g.get(list[0].id).rev), 1)}.${list.length > 1 ? ` Druhá je ${catName(list[1].id)} (${pct(g.get(list[1].id).rev / m.rev, 0)}).` : ''}`,
          `The top category is ${catName(list[0].id)}: ${czk(g.get(list[0].id).rev)} (${pct(g.get(list[0].id).rev / m.rev, 0)} of revenue) at a ${pct(ratio(g.get(list[0].id).gm, g.get(list[0].id).rev), 1)} margin.${list.length > 1 ? ` Second is ${catName(list[1].id)} (${pct(g.get(list[1].id).rev / m.rev, 0)}).` : ''}`
        );
    return {
      text,
      intent: T('Pořadí kategorií → [Revenue] a [GM %] podle Product[Category]', 'Category ranking → [Revenue] and [GM %] by Product[Category]'),
      map: [
        { from: T('kategorie', 'categories'), to: "'Product'[Category]" },
        { from: T('prodávají nejvíc', 'sell the most'), to: '[Revenue] DESC', note: T('řazení podle tržeb', 'sorted by revenue') },
      ],
      dax: buildDax(q, ["'Product'[Category]"], [['Revenue', '[Revenue]'], ['GM %', '[GM %]']], '[Revenue] DESC'),
      verified: null,
      result(host) {
        const max = Math.max(1, ...list.map((c) => g.get(c.id).rev));
        for (const c of list) barRow(host, catShort(c.id), g.get(c.id).rev / max, czkShort(g.get(c.id).rev), pct(ratio(g.get(c.id).gm, g.get(c.id).rev), 1), THEME_DATA[catIdx(c.id)]);
      },
    };
  },
  margin(q) {
    const m = measures(q);
    if (!m.cur.length || !m.prev.length) {
      return {
        text: T('Rozklad změny marže potřebuje srovnání s loňskem. Vyberte rok 2026 a neprázdný výběr.', 'The margin bridge needs a last-year comparison. Select 2026 and a non-empty selection.'),
        intent: T('Změna marže → rozklad mix vs. marže v kategoriích', 'Margin change → mix vs category-margin split'),
        map: [{ from: T('marže', 'margin'), to: '[GM %], [GM % PY]' }],
        dax: buildDax(q, ["'Product'[Category]"], [['GM %', '[GM %]'], ['GM % PY', '[GM % PY]']], "'Product'[Category]"),
        verified: null,
        result() {},
      };
    }
    const b = bridge(m);
    const topMix = [...b.rows].sort((a, c) => a.mix - c.mix)[0];
    const topRate = [...b.rows].sort((a, c) => a.rate - c.rate)[0];
    const up = b.total >= 0;
    const text = b.rows.length < 2
      ? T(
          `Hrubá marže ${up ? 'vzrostla' : 'klesla'} z ${pct(m.gmPctPY, 1)} na ${pct(m.gmPct, 1)} (${pp(b.total)}). Ve výběru je jediná kategorie, takže efekt mixu je nulový a celá změna je změna marže uvnitř ní (${catName(topRate.id)}).`,
          `Gross margin ${up ? 'rose' : 'fell'} from ${pct(m.gmPctPY, 1)} to ${pct(m.gmPct, 1)} (${pp(b.total)}). The selection holds a single category, so the mix effect is zero and the whole change is margin inside it (${catName(topRate.id)}).`
        )
      : T(
      `Hrubá marže ${up ? 'vzrostla' : 'klesla'} z ${pct(m.gmPctPY, 1)} na ${pct(m.gmPct, 1)} (${pp(b.total)}). Efekt mixu kategorií je ${pp(b.mix)} (největší vliv: ${catName(topMix.id)}, podíl ${pct(topMix.w0, 1)} → ${pct(topMix.w1, 1)}), efekt marže v kategoriích ${pp(b.rate)} (největší vliv: ${catName(topRate.id)}, marže ${pct(topRate.m0, 1)} → ${pct(topRate.m1, 1)}).`,
      `Gross margin ${up ? 'rose' : 'fell'} from ${pct(m.gmPctPY, 1)} to ${pct(m.gmPct, 1)} (${pp(b.total)}). The category mix effect is ${pp(b.mix)} (biggest driver: ${catName(topMix.id)}, share ${pct(topMix.w0, 1)} → ${pct(topMix.w1, 1)}) and the category margin effect is ${pp(b.rate)} (biggest driver: ${catName(topRate.id)}, margin ${pct(topRate.m0, 1)} → ${pct(topRate.m1, 1)}).`
    );
    return {
      text,
      intent: T('Proč se změnila marže → podle AI instrukce rozklad na mix a marži v kategoriích', 'Why margin changed → per AI instruction a split into mix and category margin'),
      map: [
        { from: T('marže', 'margin'), to: '[GM %]', note: T('hrubá marže', 'gross margin') },
        { from: T('proč se změnila', 'why it changed'), to: '[Mix Effect] + [Rate Effect]', note: T('AI instrukce č. 3', 'AI instruction no. 3') },
        { from: T('po kategoriích', 'by category'), to: "'Product'[Category]" },
      ],
      dax: buildDax(q, ["'Product'[Category]"], [['Share', '[Revenue Share]'], ['GM %', '[GM %]'], ['GM % PY', '[GM % PY]'], ['Mix Effect', '[Mix Effect]'], ['Rate Effect', '[Rate Effect]']], "'Product'[Category]"),
      verified: T('Most marže: mix vs. marže v kategoriích', 'Margin bridge: mix vs category margin'),
      result(host) {
        kvRow(host, `${L(T('Marže', 'Margin'))} ${m.y - 1}`, pct(m.gmPctPY, 1));
        kvRow(host, L(T('Mix kategorií', 'Category mix')), pp(b.mix, 2), tone(b.mix));
        kvRow(host, L(T('Marže v kategoriích', 'Category margin')), pp(b.rate, 2), tone(b.rate));
        kvRow(host, `${L(T('Marže', 'Margin'))} ${m.y}`, pct(m.gmPct, 1), null, true);
        host.append(h('div', { class: 'kv-sep' }));
        for (const r of b.rows) kvRow(host, catShort(r.id), `${pp(r.mix, 2)} · ${pp(r.rate, 2)}`, null, false, L(T('mix · marže', 'mix · margin')));
      },
    };
  },
  country(q) {
    const m = measures(q);
    const c = group(m.cur, 'country', ['rev', 'gm', 'orders']);
    const p = group(m.prev, 'country', ['rev']);
    const have = COUNTRIES.filter((x) => c.has(x.id));
    const row = (id) => {
      const v = c.get(id);
      return v ? { rev: v.rev, yoy: growth(v.rev, p.has(id) ? p.get(id).rev : NaN), gm: ratio(v.gm, v.rev), aov: ratio(v.rev, v.orders) } : null;
    };
    const cz = row('CZ');
    const sk = row('SK');
    let text;
    if (!have.length) text = T('Pro vybrané filtry a roli nejsou data.', 'No data for the selected filters and role.');
    else if (cz && sk) {
      text = T(
        `Česko: ${czk(cz.rev)} (${pct(cz.yoy, 1, { sign: true })}), marže ${pct(cz.gm, 1)}. Slovensko: ${czk(sk.rev)} (${pct(sk.yoy, 1, { sign: true })}), marže ${pct(sk.gm, 1)}. Slovensko roste rychleji a má o ${pp(Math.abs(sk.gm - cz.gm)).replace(/^[+−-]/, '')} ${sk.gm < cz.gm ? 'nižší' : 'vyšší'} marži.`,
        `Czechia: ${czk(cz.rev)} (${pct(cz.yoy, 1, { sign: true })}), margin ${pct(cz.gm, 1)}. Slovakia: ${czk(sk.rev)} (${pct(sk.yoy, 1, { sign: true })}), margin ${pct(sk.gm, 1)}. Slovakia grows ${sk.yoy > cz.yoy ? 'faster' : 'slower'} with a margin ${pp(Math.abs(sk.gm - cz.gm)).replace(/^[+−-]/, '')} ${sk.gm < cz.gm ? 'lower' : 'higher'}.`
      );
    } else {
      const only = have[0];
      const r = row(only.id);
      text = T(
        `Vidím jen jednu zemi: ${ctryName(only.id)} (${czk(r.rev)}, marže ${pct(r.gm, 1)}). Druhá země je mimo vaši roli nebo filtr, proto srovnání nelze sestavit.`,
        `I can see only one country: ${ctryName(only.id)} (${czk(r.rev)}, margin ${pct(r.gm, 1)}). The other country is outside your role or filter, so I cannot build the comparison.`
      );
    }
    return {
      text,
      intent: T('Srovnání zemí → míry podle Geography[Country]', 'Country comparison → measures by Geography[Country]'),
      map: [
        { from: T('Česko, Slovensko', 'Czechia, Slovakia'), to: "'Geography'[Country] IN { \"CZ\", \"SK\" }" },
        { from: T('porovnej', 'compare'), to: '[Revenue], [Revenue PY], [GM %], [AOV]' },
      ],
      dax: buildDax(q, ["'Geography'[Country]"], [['Revenue', '[Revenue]'], ['Revenue PY', '[Revenue PY]'], ['Orders', '[Orders]'], ['AOV', '[AOV]'], ['GM %', '[GM %]']], "'Geography'[Country]"),
      verified: have.length ? T('Tržby a marže podle země', 'Revenue and margin by country') : null,
      result(host) {
        const head = h('div', { class: 'kv-cmp kv-cmp-h' }, h('span', {}, ''), h('b', {}, 'CZ'), h('b', {}, 'SK'));
        host.append(head);
        const cell = (r, f) => (r ? f(r) : L(T('mimo roli', 'outside role')));
        const lines = [
          [T('Tržby', 'Revenue'), (r) => czkShort(r.rev)],
          [T('Meziročně', 'YoY'), (r) => pct(r.yoy, 1, { sign: true })],
          [T('Marže', 'Margin'), (r) => pct(r.gm, 1)],
          [T('Prům. objednávka', 'AOV'), (r) => money(r.aov, { unit: 0 })],
        ];
        for (const [lab, f] of lines) host.append(h('div', { class: 'kv-cmp' }, h('span', {}, L(lab)), h('span', { class: cz ? '' : 'is-off' }, cell(cz, f)), h('span', { class: sk ? '' : 'is-off' }, cell(sk, f))));
      },
    };
  },
  products(q) {
    const m = measures(q);
    const g = group(m.cur, 'product', ['rev', 'gm']);
    const list = PRODUCTS.filter((p) => g.has(p.id)).map((p) => ({ id: p.id, rev: g.get(p.id).rev, gm: ratio(g.get(p.id).gm, g.get(p.id).rev) }));
    const byRev = [...list].sort((a, b) => b.rev - a.rev);
    const byGm = [...list].sort((a, b) => a.gm - b.gm);
    const text = !list.length
      ? T('Pro vybrané filtry a roli nejsou data.', 'No data for the selected filters and role.')
      : T(
          `Nejlepší produkt podle tržeb je ${prodName(byRev[0].id)} (${czk(byRev[0].rev)}). Nejnižší marži má ${prodName(byGm[0].id)}: ${pct(byGm[0].gm, 1)} při tržbách ${czk(byGm[0].rev)}.`,
          `The best product by revenue is ${prodName(byRev[0].id)} (${czk(byRev[0].rev)}). The lowest margin is ${prodName(byGm[0].id)}: ${pct(byGm[0].gm, 1)} on revenue of ${czk(byGm[0].rev)}.`
        );
    return {
      text,
      intent: T('Nejlepší / nejhorší produkty → [Revenue] a [GM %] podle Product[Product]', 'Best / worst products → [Revenue] and [GM %] by Product[Product]'),
      map: [
        { from: T('nejlepší', 'best'), to: '[Revenue] DESC', note: T('podle tržeb', 'by revenue') },
        { from: T('nejhorší', 'worst'), to: '[GM %] ASC', note: T('podle marže', 'by margin') },
        { from: T('produkty', 'products'), to: "'Product'[Product]" },
      ],
      dax: buildDax(q, ["'Product'[Product]"], [['Revenue', '[Revenue]'], ['GM %', '[GM %]']], '[Revenue] DESC'),
      verified: null,
      result(host) {
        host.append(h('div', { class: 'kv-sub' }, L(T('Nejvyšší tržby', 'Top revenue'))));
        for (const p of byRev.slice(0, 3)) kvRow(host, prodName(p.id), `${czkShort(p.rev)} · ${pct(p.gm, 1)}`);
        host.append(h('div', { class: 'kv-sub' }, L(T('Nejnižší marže', 'Lowest margin'))));
        for (const p of byGm.slice(0, 3)) kvRow(host, prodName(p.id), `${pct(p.gm, 1)} · ${czkShort(p.rev)}`, 'bad');
      },
    };
  },
  forecast(q) {
    const m = measures(q);
    return {
      refused: true,
      text: T(
        `Konkrétní číslo na příští rok vám nedám: v modelu není schválená predikce a moje AI instrukce mi zakazují odhadovat budoucí hodnoty. Můžu ukázat trend ${m.y} (${czk(m.rev)}, ${pct(m.yoy, 1, { sign: true })} meziročně) nebo meziroční srovnání po měsících.`,
        `I will not give you a number for next year: the model has no approved forecast and my AI instructions forbid estimating future values. I can show the ${m.y} trend (${czk(m.rev)}, ${pct(m.yoy, 1, { sign: true })} year over year) or a monthly year-over-year comparison.`
      ),
      intent: T('Predikce budoucích tržeb → mimo rozsah', 'Forecast of future revenue → out of scope'),
      map: [{ from: T('příští rok', 'next year'), to: "'Date'[Year] = 2027", note: T('v modelu neexistuje', 'not in the model'), warn: true }],
      dax: `-- No query was run: the question is about the future.\n-- AI instruction no. 4: "Never estimate future values or\n--   create forecasts. Offer the trend instead."`,
      verified: null,
      result(host) {
        host.append(h('div', { class: 'kv-note' }, L(T('Pro predikci by musel vzniknout schválený model a míra – ne odhad agenta.', 'A forecast would need an approved model and measure – not an agent guess.'))));
      },
    };
  },
};

/* ---------- drobné DOM pomůcky ---------- */
function h(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return node;
}
function barRow(host, label, frac, value, extra, color) {
  const fill = h('i', { style: `width:${Math.max(2, Math.round(frac * 100))}%${color ? `;background:${color}` : ''}` });
  host.append(h('div', { class: 'kv-bar' }, h('span', { class: 'kv-bar-l' }, label), h('span', { class: 'kv-bar-t' }, fill), h('span', { class: 'kv-bar-v' }, value), h('span', { class: 'kv-bar-x' }, extra || '')));
}
function kvRow(host, label, value, tn, strong, hint) {
  host.append(h('div', { class: `kv-row${strong ? ' is-strong' : ''}`, title: hint || null }, h('span', {}, label), h('b', { class: tn ? `is-${tn}` : '' }, value)));
}

let THEME_DATA = [];

function renderAssistant(host, ctx) {
  THEME_DATA = ctx.theme.data; // barvy aktuálního režimu (světlý / tmavý)
  const { engine, store } = ctx;
  const q = () => engine.query('__agent');
  host.classList.add('kv-pane');

  const roleBox = h('div', { class: 'kv-roles', role: 'radiogroup', 'aria-label': L(T('Role (zabezpečení na úrovni řádků)', 'Role (row-level security)')) });
  const roleNote = h('p', { class: 'kv-rolenote' });
  const chips = h('div', { class: 'kv-chips' });
  const answer = h('div', { class: 'kv-answer', 'aria-live': 'polite' });
  const input = h('input', { type: 'text', class: 'kv-input', enterkeyhint: 'send', autocomplete: 'off', 'aria-label': L(T('Zeptejte se na data', 'Ask about the data')), placeholder: L(T('Zeptejte se na data…', 'Ask about the data…')) });
  const send = h('button', { type: 'button', class: 'kv-send', 'aria-label': L(T('Odeslat', 'Send')) }, L(T('Zeptat se', 'Ask')));

  function ask(id, text) {
    store.last = { id, text };
    update();
    host.querySelector('.kv-scroll').scrollTo({ top: answer.offsetTop - 8, behavior: 'smooth' });
  }
  function submit() {
    const text = input.value.trim();
    if (!text) return;
    ask(matchIntent(text) || 'unknown', text);
    input.value = '';
  }
  send.addEventListener('click', submit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
  });

  for (const r of ROLES) {
    const b = h('button', { type: 'button', role: 'radio', class: 'kv-role', 'data-role': r.id, onclick: () => setRole(engine, r.id) }, L(r));
    roleBox.append(b);
  }
  for (const it of QUESTIONS) chips.append(h('button', { type: 'button', class: 'kv-chip', onclick: () => ask(it.id, L(it.q)) }, L(it.q)));

  function step(n, title, body, open) {
    return h('details', { class: 'kv-step', open: open ? true : null }, h('summary', {}, h('span', { class: 'kv-n' }, String(n)), h('span', {}, title)), h('div', { class: 'kv-step-b' }, body));
  }

  function update() {
    for (const b of roleBox.querySelectorAll('.kv-role')) {
      const on = b.dataset.role === ROLE;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
    }
    roleNote.textContent = `${roleName()} – ${L(roleDef().desc)} ${L(T('Platí pro vizuály i pro agenta.', 'Applies to the visuals and to the agent.'))}`;
    answer.replaceChildren();
    const last = store.last;
    if (!last) {
      answer.append(h('p', { class: 'kv-hint' }, L(T('Vyberte otázku nebo napište vlastní. U každé odpovědi uvidíte pět kroků, jak k ní agent došel.', 'Pick a question or type your own. Every answer shows the five steps the agent took.'))));
      return;
    }
    const qy = q();
    const a = last.id === 'unknown' ? null : INTENTS[last.id](qy);
    answer.append(h('div', { class: 'kv-q' }, last.text));
    if (!a) {
      answer.append(
        h('div', { class: 'kv-a' }, L(T('Té otázce nerozumím nad tímto modelem. Umím: vývoj tržeb, kategorie, změnu marže, Česko vs. Slovensko, nejlepší a nejhorší produkty. Predikce odmítám.', 'I cannot map that question to this model. I can do: revenue trend, categories, margin change, Czechia vs Slovakia, best and worst products. I decline forecasts.'))),
        step(1, L(T('Výklad a mapování na model', 'Interpretation and model mapping')), h('p', {}, L(T('Žádný záměr nesedí. Raději to řeknu, než abych hádal. (AI instrukce č. 6)', 'No intent matches. Better to say so than to guess. (AI instruction no. 6)'))), true)
      );
      return;
    }
    const text = L(a.text);
    ctx.announce(text);
    answer.append(h('div', { class: `kv-a${a.refused ? ' is-refused' : ''}` }, a.refused ? h('b', {}, `${L(T('Odmítnuto', 'Declined'))}. `) : null, text));

    const m1 = h('div', {}, h('p', { class: 'kv-intent' }, L(a.intent)), h('ul', { class: 'kv-map' }, a.map.map((x) => h('li', { class: x.warn ? 'is-warn' : '' }, h('span', {}, L(x.from)), ' → ', h('code', {}, x.to), x.note ? h('em', {}, ` ${L(x.note)}`) : null))));
    const m2 = h('pre', { class: 'kv-code', tabindex: '0' }, a.dax);
    const total = qy.all('sales').length;
    const seen = roleRows(qy.all('sales')).length;
    const filters = [];
    for (const f of ['year', 'month', 'country', 'source', 'category', 'product']) {
      const v = qy.values(f);
      if (v && v.size) filters.push(`${L(engine.fieldDefs[f].label)}: ${[...v].map((x) => (engine.fieldDefs[f].format ? engine.fieldDefs[f].format(x) : x)).join(', ')}`);
    }
    const sel = qy.selection();
    const m3 = h(
      'div',
      {},
      h('p', {}, h('b', {}, roleName()), roleDef().rule ? [' – ', h('code', {}, roleDef().rule)] : ` – ${L(T('bez omezení řádků', 'no row restriction'))}`),
      h('p', { class: 'kv-small' }, `${L(T('Agent dotazuje model jako přihlášený uživatel: vidí', 'The agent queries the model as the signed-in user: it sees'))} ${count(seen)} / ${count(total)} ${L(T('řádků faktů', 'fact rows'))}.`),
      h('p', { class: 'kv-small' }, `${L(T('Aktivní filtry reportu', 'Active report filters'))}: ${filters.length ? filters.join(' · ') : L(T('žádné', 'none'))}${sel ? ` · ${L(T('křížový výběr', 'cross-filter'))}: ${sel.value}` : ''}`)
    );
    const res = h('div', { class: 'kv-result' });
    a.result(res);
    const verified = a.verified
      ? h('div', { class: 'kv-ver is-ok' }, h('b', {}, `✓ ${L(T('Ověřená odpověď', 'Verified answer'))}`), h('span', {}, `${L(a.verified)} – ${L(T('schválil controlling', 'approved by finance'))}`))
      : a.refused
        ? h('div', { class: 'kv-ver is-warn' }, h('b', {}, L(T('AI instrukce použita', 'AI instruction applied'))), h('span', {}, L(T('Žádné vymyšlené predikce (č. 4).', 'No made-up forecasts (no. 4).'))))
        : h('div', { class: 'kv-ver' }, h('b', {}, L(T('Bez ověřené odpovědi', 'No verified answer'))), h('span', {}, L(T('Sestaveno z modelu – ověřte před sdílením.', 'Composed from the model – verify before sharing.'))));
    answer.append(
      step(1, L(T('Výklad a mapování na model', 'Interpretation and model mapping')), m1, false),
      step(2, L(T('Vygenerovaný dotaz DAX', 'Generated DAX query')), m2, false),
      step(3, L(T('Kontext RLS', 'RLS context')), m3, false),
      step(4, L(T('Výsledek z enginu (živě)', 'Result from the engine (live)')), res, true),
      step(5, L(T('Ověřená odpověď', 'Verified answer')), verified, true)
    );
  }

  const instr = h('details', { class: 'kv-instr' }, h('summary', {}, L(T('AI instrukce, kterými se agent řídí', 'AI instructions the agent follows'))), h('ol', {}, AI_INSTRUCTIONS.map((x) => h('li', {}, L(x)))));
  const scroll = h(
    'div',
    { class: 'kv-scroll' },
    h('p', { class: 'kv-sim' }, h('b', {}, L(T('Simulace v prohlížeči. ', 'In-browser simulation. '))), L(T('Žádný jazykový model, žádné API klíče, žádná data neopouštějí stránku. Otázky se přiřazují k šesti záměrům podle klíčových slov.', 'No language model, no API keys, no data leaves the page. Questions are matched to six intents by keywords.'))),
    h('div', { class: 'kv-h' }, L(T('Role (RLS)', 'Role (RLS)'))),
    roleBox,
    roleNote,
    h('div', { class: 'kv-h' }, L(T('Zeptejte se', 'Ask a question'))),
    chips,
    answer,
    instr
  );
  host.replaceChildren(scroll, h('div', { class: 'kv-ask' }, input, send));

  if (store.unsub) store.unsub();
  store.unsub = engine.subscribe(() => {
    if (!host.isConnected) {
      store.unsub();
      store.unsub = null;
      return;
    }
    update();
  });
  update();
}

/* =====================================================================
   PANEL „JAK JE TO POSTAVENÉ“
   ===================================================================== */

const live = (fn) => (engine) => fn(measures(engine.query('__about')));

const about = [
  {
    id: 'brief',
    title: T('Zadání', 'Brief'),
    blocks: [
      { p: T('Kavelo je fiktivní český e-shop s kávou a vybavením pro domácí baristy (zrna, kávovary, mlýnky, příslušenství, čištění). Prodává do Česka a na Slovensko, návštěvníky získává z organického a placeného vyhledávání, sociálních sítí, newsletteru a marketplace. Report slouží vedení a manažerům kategorií a zemí – a ukazuje, jak může nad stejným modelem fungovat datový agent.', 'Kavelo is a fictional Czech online shop for coffee and home-barista equipment (beans, espresso machines, grinders, accessories, cleaning). It sells to Czechia and Slovakia and gets visitors from organic and paid search, social, newsletter and a marketplace. The report serves leadership and category and country managers – and shows how a data agent can work over the same model.') },
      { h: T('Otázky, na které report odpovídá', 'Questions the report answers') },
      {
        ul: [
          T('Rosteme a kolik z toho jsou objednávky a kolik vyšší košík? (Prodeje)', 'Are we growing, and is it more orders or a higher basket? (Sales)'),
          T('Proč klesá hrubá marže, když rostou tržby? Je to mix kategorií, nebo marže uvnitř kategorií? (Marže)', 'Why does gross margin fall while revenue grows? Is it category mix or margin inside categories? (Margin)'),
          T('Může se kdokoli zeptat agenta v češtině a dostat odpověď, kterou jde zkontrolovat? (Asistent)', 'Can anyone ask the agent in plain language and get an answer that can be checked? (Assistant)'),
        ],
      },
      { h: T('Jak report používat', 'How to use it') },
      {
        ul: [
          T('Otevřete panel Asistent v horní liště, zvolte otázku a rozbalte pět kroků odpovědi.', 'Open the Assistant pane in the top bar, pick a question and expand the five steps of the answer.'),
          T('Přepněte roli: Vedení vidí vše, Manažer kategorie Kávovary jen kávovary, Manažer SK jen Slovensko. Role omezí vizuály i agenta a slicery ji nezruší.', 'Switch the role: Leadership sees all, Category manager Machines only machines, SK country manager only Slovakia. The role restricts visuals and agent alike and slicers cannot clear it.'),
          T('Klik na kategorii, zdroj nebo produkt přefiltruje ostatní vizuály; agent odpovídá v aktuálním kontextu filtrů.', 'Click a category, source or product to cross-filter the other visuals; the agent answers in the current filter context.'),
        ],
      },
      { note: T('Firma i všechna čísla jsou vymyšlená. Asistent je simulace v prohlížeči: žádný jazykový model, žádné API klíče, žádná data neopouštějí stránku.', 'The company and all figures are fictional. The assistant is an in-browser simulation: no language model, no API keys, no data leaves the page.') },
    ],
  },
  {
    id: 'model',
    title: T('Datový model', 'Data model'),
    blocks: [
      { p: T('Hvězdicové schéma: jeden fakt a čtyři dimenze, vztahy 1 → * jedním směrem. Názvy tabulek, sloupců a měr jsou anglicky a srozumitelně, protože je čte i agent – česká synonyma patří do popisů a synonym modelu.', 'A star schema: one fact table and four dimensions, single-direction 1 → * relationships. Table, column and measure names are plain English because the agent reads them too – Czech synonyms belong in the model descriptions and synonyms.') },
      {
        model: {
          width: 780,
          height: 330,
          boxW: 150,
          tables: [
            { id: 'date', name: T('Date', 'Date'), kind: 'dim', cols: ['Date', 'Year', 'Month Number', 'Month'], x: 0, y: 0 },
            { id: 'prod', name: 'Product', kind: 'dim', cols: ['Product Code', 'Product', 'Category'], x: 33, y: 0 },
            { id: 'geo', name: 'Geography', kind: 'dim', cols: ['Country Code', 'Country'], x: 67, y: 0 },
            { id: 'src', name: 'Traffic Source', kind: 'dim', cols: ['Source Code', 'Source'], x: 100, y: 0 },
            { id: 'sales', name: 'Sales', kind: 'fact', cols: ['Date', 'Product Code', 'Country Code', 'Source Code', 'Revenue', 'Gross Profit', 'Orders'], x: 50, y: 100 },
          ],
          rels: [
            { from: 'date', to: 'sales', card: '1:*' },
            { from: 'prod', to: 'sales', card: '1:*' },
            { from: 'geo', to: 'sales', card: '1:*' },
            { from: 'src', to: 'sales', card: '1:*' },
          ],
        },
      },
      { h: T('Co je v modelu záměrně zjednodušené', 'What is deliberately simplified') },
      {
        ul: [
          T('Granularita ukázky: měsíc × země × zdroj × produkt. Ve skutečnosti by fakt držel řádky objednávek.', 'Sample grain: month × country × source × product. A real fact table would hold order lines.'),
          T('Objednávka se počítá k hlavnímu produktu (a jeho kategorii), takže počet objednávek je aditivní přes kategorie. Průměrná objednávka je tržby / objednávky.', 'An order is counted against its main product (and category), so order counts are additive across categories. Average order value is revenue / orders.'),
          T('Role RLS jsou tabulkové filtry na dimenzích Product a Geography. Filtr se šíří do faktu relací, takže platí pro každou míru.', 'RLS roles are table filters on the Product and Geography dimensions. The filter propagates to the fact through the relationships, so it applies to every measure.'),
        ],
      },
    ],
  },
  {
    id: 'dax',
    title: T('DAX míry', 'DAX measures'),
    blocks: [
      { p: T('Hodnota vpravo nahoře u každé míry se počítá z aktuálních filtrů a role. Přepněte roli v panelu Asistent nebo změňte slicer a vraťte se sem.', 'The value at the top right of each measure is computed from the current filters and role. Switch the role in the Assistant pane or change a slicer and come back.') },
      { code: { title: 'Revenue', lang: 'dax', code: `Revenue =\nSUM ( Sales[Revenue] )`, live: live((m) => money(m.rev)) } },
      { code: { title: 'Orders', lang: 'dax', code: `Orders =\nSUM ( Sales[Orders] )`, live: live((m) => count(m.orders)) } },
      { code: { title: 'AOV', lang: 'dax', code: `AOV =\nDIVIDE ( [Revenue], [Orders] )`, live: live((m) => money(m.aov, { unit: 0 })) } },
      { code: { title: 'Gross Profit', lang: 'dax', code: `Gross Profit =\nSUM ( Sales[Gross Profit] )`, live: live((m) => money(m.gm)) } },
      { code: { title: 'GM %', lang: 'dax', code: `GM % =\nDIVIDE ( [Gross Profit], [Revenue] )`, live: live((m) => pct(m.gmPct, 1)) } },
      {
        code: {
          title: 'Revenue PY',
          lang: 'dax',
          code: `Revenue PY =\n-- stejné období loni, jen měsíce, ve kterých letos máme data\nCALCULATE (\n    [Revenue],\n    CALCULATETABLE (\n        SAMEPERIODLASTYEAR ( 'Date'[Date] ),\n        'Date'[Has Data] = TRUE\n    )\n)`,
          live: live((m) => money(m.revPY)),
        },
      },
      {
        code: {
          title: 'GM % PY',
          lang: 'dax',
          code: `GM % PY =\nDIVIDE (\n    CALCULATE (\n        [Gross Profit],\n        CALCULATETABLE (\n            SAMEPERIODLASTYEAR ( 'Date'[Date] ),\n            'Date'[Has Data] = TRUE\n        )\n    ),\n    [Revenue PY]\n)`,
          live: live((m) => pct(m.gmPctPY, 1)),
        },
      },
      {
        code: {
          title: 'Mix Effect',
          lang: 'dax',
          code: `Mix Effect =\n-- (podíl letos − podíl loni) × (marže kategorie loni − marže celkem loni)\nVAR _gmPYTotal =\n    CALCULATE ( [GM % PY], ALLSELECTED ( 'Product'[Category] ) )\nVAR _revTotal =\n    CALCULATE ( [Revenue], ALLSELECTED ( 'Product'[Category] ) )\nVAR _revPYTotal =\n    CALCULATE ( [Revenue PY], ALLSELECTED ( 'Product'[Category] ) )\nRETURN\n    SUMX (\n        VALUES ( 'Product'[Category] ),\n        VAR _w1 = DIVIDE ( [Revenue], _revTotal )\n        VAR _w0 = DIVIDE ( [Revenue PY], _revPYTotal )\n        RETURN ( _w1 - _w0 ) * ( [GM % PY] - _gmPYTotal )\n    )`,
          live: live((m) => (m.prev.length ? pp(bridge(m).mix, 2) : '—')),
          note: T('Míra používá kontextový přechod: uvnitř SUMX se [GM % PY] vyhodnotí pro každou kategorii zvlášť.', 'The measure relies on context transition: inside SUMX, [GM % PY] is evaluated for each category separately.'),
        },
      },
      {
        code: {
          title: 'Rate Effect',
          lang: 'dax',
          code: `Rate Effect =\n-- podíl letos × změna marže uvnitř kategorie\nVAR _revTotal =\n    CALCULATE ( [Revenue], ALLSELECTED ( 'Product'[Category] ) )\nRETURN\n    SUMX (\n        VALUES ( 'Product'[Category] ),\n        DIVIDE ( [Revenue], _revTotal ) * ( [GM %] - [GM % PY] )\n    )`,
          live: live((m) => (m.prev.length ? pp(bridge(m).rate, 2) : '—')),
          note: T('Mix Effect + Rate Effect = [GM %] − [GM % PY]. Rozklad je přesný, žádný nevysvětlený zbytek.', 'Mix Effect + Rate Effect = [GM %] − [GM % PY]. The split is exact, with no unexplained remainder.'),
        },
      },
    ],
  },
  {
    id: 'agent',
    title: T('Asistent (agent)', 'Assistant (agent)'),
    blocks: [
      { p: T('Asistent v reportu je simulace: pravidla níže jsou skutečný návrh, ale místo jazykového modelu otázku přiřadí ke jednomu ze šesti záměrů podle klíčových slov a výsledek spočítá stejným kódem jako vizuály. Návrh ale platí i pro skutečného agenta (Copilot nebo datový agent nad sémantickým modelem).', 'The assistant in the report is a simulation: the rules below are a real design, but instead of a language model it matches the question to one of six intents by keywords and computes the result with the same code as the visuals. The design applies equally to a real agent (Copilot or a data agent over a semantic model).') },
      { h: T('Jak se otázka mapuje na míry', 'How a question maps to measures') },
      {
        kv: [
          [T('Vývoj tržeb', 'Revenue trend'), '[Revenue], [Revenue PY] × Date[Month Number]'],
          [T('Kategorie', 'Categories'), '[Revenue], [GM %] × Product[Category]'],
          [T('Proč se změnila marže', 'Why margin changed'), '[Mix Effect], [Rate Effect] × Product[Category]'],
          [T('Česko vs. Slovensko', 'Czechia vs Slovakia'), '[Revenue], [AOV], [GM %] × Geography[Country]'],
          [T('Nejlepší / nejhorší produkty', 'Best / worst products'), '[Revenue], [GM %] × Product[Product]'],
          [T('Predikce', 'Forecast'), T('odmítnuto (AI instrukce č. 4)', 'declined (AI instruction no. 4)')],
        ],
      },
      { h: T('Pět kroků každé odpovědi', 'Five steps of every answer') },
      {
        ul: [
          T('1 Výklad: záměr a mapování slov na tabulky, sloupce a míry (včetně synonym).', '1 Interpretation: the intent and the mapping of words to tables, columns and measures (including synonyms).'),
          T('2 Dotaz: vygenerovaný EVALUATE SUMMARIZECOLUMNS s filtry z aktuálního stavu reportu.', '2 Query: a generated EVALUATE SUMMARIZECOLUMNS with filters from the current report state.'),
          T('3 RLS: role uživatele, její tabulkový filtr a počet řádků, které agent vidí.', '3 RLS: the user role, its table filter and the number of rows the agent sees.'),
          T('4 Výsledek: živě z enginu reportu, se stejnými filtry a rolí jako vizuály.', '4 Result: live from the report engine, with the same filters and role as the visuals.'),
          T('5 Ověření: odznak „ověřená odpověď“, pokud otázka odpovídá schválenému dotazu; jinak upozornění.', '5 Verification: a “verified answer” badge when the question matches an approved query; otherwise a warning.'),
        ],
      },
      { h: T('AI instrukce', 'AI instructions') },
      { ul: AI_INSTRUCTIONS },
      { h: T('Ověřené odpovědi', 'Verified answers') },
      { p: T('Tři otázky mají schválenou podobu: tržby po měsících, most marže (mix vs. marže v kategoriích) a tržby a marže podle země. Schválil je controlling a odpovědi na ně se vždy skládají ze stejných měr. Ostatní odpovědi nesou upozornění „bez ověřené odpovědi“.', 'Three questions have an approved form: revenue by month, the margin bridge (mix vs category margin) and revenue and margin by country. Finance approved them, and their answers are always built from the same measures. Other answers carry a “no verified answer” warning.') },
      { h: T('Jak se RLS uplatní na agenta', 'How RLS applies to the agent') },
      { p: T('Agent se na model ptá jako přihlášený uživatel, ne jako servisní účet. Role je tabulkový filtr v modelu, takže ho agent nemůže obejít žádným dotazem – ani formulací otázky. V ukázce to znamená, že agent i vizuály čtou řádky stejným pomocníkem, který roli vždy aplikuje.', 'The agent queries the model as the signed-in user, not as a service account. A role is a table filter in the model, so no query – and no wording of a question – can bypass it. In the demo this means the agent and the visuals read rows through the same helper, which always applies the role.') },
      {
        code: {
          title: T('Definice rolí (tabulkové filtry)', 'Role definitions (table filters)'),
          lang: 'dax',
          code: `-- Role: Leadership\n-- (bez filtru)\n\n-- Role: Category manager Machines\n'Product'[Category] = "Espresso machines"\n\n-- Role: SK country manager\n'Geography'[Country] = "SK"`,
          live: (engine) => `${roleName()}: ${count(roleRows(engine.query('__about').all('sales')).length)} / ${count(engine.query('__about').all('sales').length)}`,
          note: T('Živá hodnota: kolik řádků faktu vidí aktuální role.', 'Live value: how many fact rows the current role sees.'),
        },
      },
      {
        code: {
          title: T('Ukázka dotazu agenta', 'Sample agent query'),
          lang: 'dax',
          code: `EVALUATE\nSUMMARIZECOLUMNS (\n    'Product'[Category],\n    TREATAS ( { 2026 }, 'Date'[Year] ),\n    "Share", [Revenue Share],\n    "GM %", [GM %],\n    "GM % PY", [GM % PY],\n    "Mix Effect", [Mix Effect],\n    "Rate Effect", [Rate Effect]\n)\nORDER BY 'Product'[Category]`,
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
            q: T('Explicitní míry místo sčítání sloupců', 'Explicit measures instead of summing columns'),
            a: T('Agent (i člověk) pak neskládá výpočet z hrubých sloupců, ale volá schválené míry: jedna definice marže, jedno PY, jeden mix efekt. Bez nich dá každá otázka trochu jiné číslo.', 'The agent (and a human) then does not build a calculation from raw columns but calls approved measures: one definition of margin, one PY, one mix effect. Without them every question yields a slightly different number.'),
          },
          {
            q: T('Popisy a synonyma v modelu', 'Descriptions and synonyms in the model'),
            a: T('Agent se opírá o jména a popisy. Míra [GM %] s popisem „hrubá marže, synonyma: ziskovost, marže“ se najde; sloupec „Col17“ ne. Jména jsou anglicky a stabilní, česká synonyma jdou do popisů. Příprava modelu pro AI je z poloviny práce s metadaty.', 'The agent relies on names and descriptions. A [GM %] measure described as “gross margin, synonyms: profitability, margin” is found; a column called “Col17” is not. Names are plain English and stable, Czech synonyms go into descriptions. Preparing a model for AI is half metadata work.'),
          },
          {
            q: T('Agent nesmí vidět víc než uživatel', 'The agent must not see more than the user'),
            a: T('Agent s širším přístupem by byl obcházením RLS: manažer SK by se mohl zeptat na čísla z Česka. Proto agent dotazuje model v identitě uživatele a role se aplikuje v modelu, ne v promptu. Pozor: RLS v Power BI omezuje jen uživatele s rolí Viewer v pracovním prostoru; správci, členové a přispěvatelé omezeni nejsou (Microsoft Learn: Row-level security (RLS) with Power BI).', 'An agent with broader access would be a way around RLS: the SK manager could ask for Czech numbers. So the agent queries the model as the user and the role is applied in the model, not in a prompt. Note: Power BI RLS restricts only users with the Viewer role in the workspace; Admins, Members and Contributors are not restricted (Microsoft Learn: Row-level security (RLS) with Power BI).'),
          },
          {
            q: T('Rozklad marže počítá model, ne agent', 'The model computes the margin bridge, not the agent'),
            a: T('Mix a marže v kategoriích jsou míry v modelu s přesným součtem. Agent je jen zavolá. Jazykový model, který by rozklad „odhadl“, by dal věrohodné, ale nesprávné číslo.', 'Mix and category margin are measures in the model with an exact sum. The agent only calls them. A language model that “estimated” the split would give a plausible but wrong number.'),
          },
          {
            q: T('Odmítnout predikci je funkce', 'Declining a forecast is a feature'),
            a: T('Bez schváleného predikčního modelu by agent musel číslo vymyslet. AI instrukce mu to zakazují a nabídnou se trend nebo meziroční srovnání. Důvěra v agenta stojí na tom, že umí říct „to nevím“.', 'Without an approved forecast model the agent would have to invent a number. The AI instructions forbid it and offer the trend or a year-over-year comparison instead. Trust in an agent rests on it being able to say “I do not know”.'),
          },
          {
            q: T('Ověřené odpovědi a transparentnost kroků', 'Verified answers and visible steps'),
            a: T('Nejčastější otázky mají schválený tvar a odznak. U ostatních agent ukáže dotaz a kontext, aby šlo odpověď zkontrolovat. Licence: Copilot v Power BI vyžaduje placenou kapacitu Fabric F2 a vyšší nebo Power BI Premium P1 a vyšší; samotná licence Pro nebo PPU nestačí (Microsoft Learn: Copilot introduction).', 'The most common questions have an approved form and a badge. For the rest the agent shows the query and context so the answer can be checked. Licensing: Copilot in Power BI needs a paid Fabric capacity F2 or higher or Power BI Premium P1 or higher; Pro or PPU alone is not enough (Microsoft Learn: Copilot introduction).'),
          },
        ],
      },
    ],
  },
];

/* =====================================================================
   DEFINICE REPORTU
   ===================================================================== */

const DATA_COLORS = ['#6a2cff', '#e5307e', '#0096b8', '#c97b00', '#7a3fd0', '#2f8f5b'];
THEME_DATA = DATA_COLORS;

const CSS = `
.pv[data-report="kavelo"] { --kv-mute: color-mix(in srgb, var(--t-primary) 30%, var(--pv-ink-2)); --kv-chip-ink: color-mix(in srgb, var(--t-primary) 72%, var(--pv-ink)); }
.pv.is-dark[data-report="kavelo"] .kv-code { box-shadow: 0 0 0 1px var(--pv-line); }
.pv[data-report="kavelo"] .kv-pane { height: 100%; min-height: 0; }
.pv[data-report="kavelo"] .kv-scroll { flex: 1; min-height: 0; overflow: auto; padding: 10px 12px 14px; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
.pv[data-report="kavelo"] .kv-sim { margin: 0 0 8px; padding: 8px 10px; border-radius: 8px; background: var(--pv-tint); border: 1px solid var(--pv-tint-line); font-size: 12.5px; line-height: 1.4; color: var(--kv-chip-ink); }
.pv[data-report="kavelo"] .kv-h { margin: 12px 0 6px; font-size: 12px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: var(--kv-mute); }
.pv[data-report="kavelo"] .kv-roles { display: flex; flex-direction: column; gap: 6px; }
.pv[data-report="kavelo"] .kv-role { min-height: 40px; padding: 8px 12px; text-align: left; border: 1px solid var(--pv-line, #d6d6d6); border-radius: 8px; background: var(--pv-surface); color: inherit; font: inherit; font-size: 13.5px; cursor: pointer; touch-action: manipulation; }
.pv[data-report="kavelo"] .kv-role.is-on { border-color: var(--t-primary); background: var(--t-primary); color: var(--t-on-primary); font-weight: 600; }
.pv[data-report="kavelo"] .kv-rolenote { margin: 6px 0 0; font-size: 12px; line-height: 1.4; color: var(--pv-ink-2); }
.pv[data-report="kavelo"] .kv-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.pv[data-report="kavelo"] .kv-chip { min-height: 38px; padding: 6px 12px; border: 1px solid var(--pv-tint-line); border-radius: 19px; background: var(--pv-surface); color: var(--kv-chip-ink); font: inherit; font-size: 13px; text-align: left; cursor: pointer; touch-action: manipulation; }
.pv[data-report="kavelo"] .kv-chip:hover { background: var(--pv-tint); }
.pv[data-report="kavelo"] .kv-answer { margin-top: 12px; }
.pv[data-report="kavelo"] .kv-hint { margin: 0; font-size: 13px; color: var(--pv-ink-2); }
.pv[data-report="kavelo"] .kv-q { margin-left: auto; width: fit-content; max-width: 92%; padding: 7px 11px; border-radius: 14px 14px 3px 14px; background: var(--t-primary); color: var(--t-on-primary); font-size: 13px; }
.pv[data-report="kavelo"] .kv-a { margin: 8px 0; padding: 10px 12px; border-radius: 3px 14px 14px 14px; background: var(--pv-surface); border: 1px solid var(--pv-line, #d6d6d6); font-size: 13.5px; line-height: 1.5; }
.pv[data-report="kavelo"] .kv-a.is-refused { border-color: #c97b00; background: var(--pv-warn-bg); }
.pv[data-report="kavelo"] .kv-step { margin: 6px 0; border: 1px solid var(--pv-line, #d6d6d6); border-radius: 8px; background: var(--pv-surface); }
.pv[data-report="kavelo"] .kv-step > summary { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 6px 10px; font-size: 13px; font-weight: 600; cursor: pointer; list-style: none; }
.pv[data-report="kavelo"] .kv-step > summary::-webkit-details-marker { display: none; }
.pv[data-report="kavelo"] .kv-n { flex: none; display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--t-primary); color: var(--t-on-primary); font-size: 12px; }
.pv[data-report="kavelo"] .kv-step-b { padding: 2px 10px 10px; font-size: 12.5px; line-height: 1.45; }
.pv[data-report="kavelo"] .kv-step-b p { margin: 4px 0; }
.pv[data-report="kavelo"] .kv-intent { font-weight: 600; }
.pv[data-report="kavelo"] .kv-map { margin: 4px 0 0; padding-left: 16px; }
.pv[data-report="kavelo"] .kv-map li { margin: 3px 0; }
.pv[data-report="kavelo"] .kv-map li.is-warn { color: var(--pv-warn-ink); }
.pv[data-report="kavelo"] .kv-map em { color: var(--pv-ink-3); font-style: normal; }
.pv[data-report="kavelo"] code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 11.5px; background: var(--pv-tint); padding: 1px 4px; border-radius: 4px; overflow-wrap: anywhere; }
.pv[data-report="kavelo"] .kv-code { margin: 0; padding: 8px 10px; overflow: auto; border-radius: 6px; background: #1d1536; color: #efe9ff; font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 11.5px; line-height: 1.5; white-space: pre; -webkit-overflow-scrolling: touch; }
.pv[data-report="kavelo"] .kv-small { font-size: 12px; color: var(--pv-ink-2); }
.pv[data-report="kavelo"] .kv-bar { display: grid; grid-template-columns: 64px 1fr 58px 40px; align-items: center; gap: 6px; min-height: 22px; font-size: 12px; }
.pv[data-report="kavelo"] .kv-bar-t { display: block; height: 10px; border-radius: 5px; background: var(--pv-tint-2); overflow: hidden; }
.pv[data-report="kavelo"] .kv-bar-t i { display: block; height: 100%; background: var(--t-primary); border-radius: 5px; }
.pv[data-report="kavelo"] .kv-bar-v, .pv[data-report="kavelo"] .kv-bar-x { text-align: right; font-variant-numeric: tabular-nums; }
.pv[data-report="kavelo"] .kv-bar-x { color: var(--pv-ink-2); }
.pv[data-report="kavelo"] .kv-row { display: flex; justify-content: space-between; gap: 10px; padding: 3px 0; border-bottom: 1px solid var(--pv-line-2); font-variant-numeric: tabular-nums; }
.pv[data-report="kavelo"] .kv-row.is-strong { font-weight: 700; }
.pv[data-report="kavelo"] .kv-row b.is-good { color: var(--pv-good-ink); }
.pv[data-report="kavelo"] .kv-row b.is-bad { color: var(--pv-bad-ink); }
.pv[data-report="kavelo"] .kv-sep { height: 8px; }
.pv[data-report="kavelo"] .kv-sub { margin: 8px 0 2px; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--kv-mute); }
.pv[data-report="kavelo"] .kv-cmp { display: grid; grid-template-columns: 1.3fr 1fr 1fr; gap: 6px; padding: 3px 0; border-bottom: 1px solid var(--pv-line-2); text-align: right; font-variant-numeric: tabular-nums; }
.pv[data-report="kavelo"] .kv-cmp span:first-child { text-align: left; color: var(--pv-ink-2); }
.pv[data-report="kavelo"] .kv-cmp .is-off { color: var(--pv-ink-3); font-size: 11px; }
.pv[data-report="kavelo"] .kv-note { color: var(--pv-ink-2); }
.pv[data-report="kavelo"] .kv-ver { display: flex; flex-direction: column; gap: 2px; padding: 8px 10px; border-radius: 8px; background: var(--pv-sunken); }
.pv[data-report="kavelo"] .kv-ver.is-ok { background: var(--pv-good-bg); color: var(--pv-good-ink); }
.pv[data-report="kavelo"] .kv-ver.is-warn { background: var(--pv-warn-bg); color: var(--pv-warn-ink); }
.pv[data-report="kavelo"] .kv-instr { margin-top: 14px; border-top: 1px solid var(--pv-line, #d6d6d6); padding-top: 8px; font-size: 12.5px; }
.pv[data-report="kavelo"] .kv-instr summary { min-height: 40px; display: flex; align-items: center; font-weight: 600; cursor: pointer; }
.pv[data-report="kavelo"] .kv-instr ol { margin: 4px 0 0; padding-left: 18px; line-height: 1.45; }
.pv[data-report="kavelo"] .kv-instr li { margin: 4px 0; }
.pv[data-report="kavelo"] .kv-ask { flex: none; display: flex; gap: 6px; padding: 8px 10px calc(8px + env(safe-area-inset-bottom, 0px)); border-top: 1px solid var(--pv-line, #d6d6d6); background: var(--pv-surface-2); }
.pv[data-report="kavelo"] .kv-input { flex: 1; min-width: 0; min-height: 42px; padding: 8px 10px; border: 1px solid var(--pv-tint-line); border-radius: 8px; font: inherit; font-size: 16px; background: var(--pv-surface); }
.pv[data-report="kavelo"] .kv-send { flex: none; min-height: 42px; padding: 0 14px; border: 0; border-radius: 8px; background: var(--t-primary); color: var(--t-on-primary); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; touch-action: manipulation; }
.pv[data-report="kavelo"] .kv-role:focus-visible, .pv[data-report="kavelo"] .kv-chip:focus-visible, .pv[data-report="kavelo"] .kv-send:focus-visible, .pv[data-report="kavelo"] .kv-input:focus-visible, .pv[data-report="kavelo"] .kv-step > summary:focus-visible { outline: 2px solid var(--t-primary); outline-offset: 2px; }
`;

export default {
  id: 'kavelo',
  company: { name: 'Kavelo', tag: T('Káva a vybavení pro domácí baristy', 'Coffee and home-barista gear') },
  title: T('Prodeje, marže a asistent', 'Sales, margin and assistant'),
  asOf: '2026-11-30',
  mainTable: 'sales',
  theme: {
    primary: '#6a2cff',
    accent: '#e5307e',
    canvas: '#f4f1fb',
    header: { bg: '#2a1466', fg: '#ffffff', sub: '#d3c6f7', accent: '#ff7ab8' },
    data: DATA_COLORS,
    good: '#107c41',
    bad: '#c4314b',
    py: '#a39db3',
    plan: '#3b3a39',
    // tmavý režim: vlastní kroky ověřené validátorem palet proti tmavé ploše (CVD ΔE ≥ 8, kontrast ≥ 3 : 1)
    dark: { data: ['#826dff', '#ea3682', '#0898ba', '#cc7e08', '#9a63f6', '#419e69'] },
  },
  fields: {
    year: { label: T('Rok', 'Year'), values: [2025, 2026] },
    month: { label: T('Měsíc', 'Month'), values: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], format: (m) => monthName(m, true) },
    country: { label: T('Země', 'Country'), values: COUNTRIES.map((c) => c.id), format: ctryName },
    source: { label: T('Zdroj návštěvnosti', 'Traffic source'), values: SOURCES.map((s) => s.id), format: srcName },
    category: { label: T('Kategorie', 'Category'), values: CATS.map((c) => c.id), format: catName },
    product: { label: T('Produkt', 'Product'), values: PRODUCTS.map((p) => p.id), format: prodName },
  },
  defaults: { year: [2026] },
  filters: [
    { field: 'category', label: T('Kategorie', 'Category') },
    { field: 'product', label: T('Produkt', 'Product') },
  ],
  filtersNote: T('Role (RLS) se nastavuje v panelu Asistent a filtry ji nezruší: omezuje data pod nimi.', 'The role (RLS) is set in the Assistant pane and filters cannot clear it: it restricts the data beneath them.'),
  tables: build,
  pages: [sales, margin],
  panes: [{ id: 'assistant', title: T('Asistent', 'Assistant'), short: T('Asistent', 'Assistant'), icon: 'spark', render: renderAssistant }],
  about,
  css: CSS,
};
