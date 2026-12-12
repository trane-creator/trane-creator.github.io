// Interaktivní ukázka „Obchodní výkonnost 360°“ ve stylu Power BI.
// Křížové filtrování: klik na region, měsíc nebo kategorii přefiltruje ostatní vizuály.
// Záložky Model a DAX ukazují, co je pod kapotou. Data jsou ilustrační (data.js).

import { el, svgEl } from '../util.js';
import { L, num, pct, signed, ui } from '../i18n.js';
import { salesData, REGIONS, CHANNELS, CATEGORIES } from './data.js';
import { segmented, tabs, panel, kpi, barList, lineChart, legend, codeBlock, money, moneyParts, keepFocus, monthsShort, monthsLong } from './viz.js';

const T = {
  app: { cs: 'Obchodní výkonnost 360°', en: 'Sales performance 360°' },
  tabReport: { cs: 'Report', en: 'Report' },
  tabModel: { cs: 'Datový model', en: 'Data model' },
  tabDax: { cs: 'DAX míry', en: 'DAX measures' },
  views: { cs: 'Pohled', en: 'View' },
  year: { cs: 'Rok', en: 'Year' },
  channel: { cs: 'Kanál', en: 'Channel' },
  all: { cs: 'Vše', en: 'All' },
  revenue: { cs: 'Tržby', en: 'Revenue' },
  margin: { cs: 'Hrubá marže', en: 'Gross margin' },
  plan: { cs: 'Plnění plánu', en: 'Plan attainment' },
  orders: { cs: 'Objednávky', en: 'Orders' },
  thousands: { cs: 'tis.', en: 'k' },
  vsLY: { cs: 'vs. loni', en: 'vs LY' },
  vsPlan: { cs: 'vs. plán', en: 'vs plan' },
  aov: { cs: 'Ø objednávka', en: 'Avg. order' },
  planNa: { cs: 'Plán je jen na úrovni kategorií', en: 'Plan exists at category level only' },
  monthly: { cs: 'Tržby po měsících', en: 'Monthly revenue' },
  monthlyNote: { cs: 'klik na měsíc = filtr', en: 'click a month to filter' },
  planSeries: { cs: 'Plán', en: 'Plan' },
  prevSeries: { cs: 'Loni', en: 'Last year' },
  byRegion: { cs: 'Tržby podle regionu', en: 'Revenue by region' },
  byRegionNote: { cs: 'vs. loni', en: 'vs LY' },
  matrix: { cs: 'Kategorie a podkategorie', en: 'Categories and subcategories' },
  matrixNote: { cs: '+ rozbalí, název filtruje', en: '+ expands, name filters' },
  colCat: { cs: 'Kategorie', en: 'Category' },
  colRev: { cs: 'Tržby', en: 'Revenue' },
  colYoY: { cs: 'Δ loni', en: 'Δ LY' },
  colGm: { cs: 'Marže', en: 'Margin' },
  colPlan: { cs: 'Plnění plánu', en: 'Plan att.' },
  total: { cs: 'Celkem', en: 'Total' },
  expand: { cs: 'Rozbalit', en: 'Expand' },
  collapse: { cs: 'Sbalit', en: 'Collapse' },
  filters: { cs: 'Aktivní filtry', en: 'Active filters' },
  clear: { cs: 'Vymazat výběr', en: 'Clear selection' },
  remove: { cs: 'Odebrat filtr', en: 'Remove filter' },
  noFilter: { cs: 'Klikněte na region, měsíc nebo kategorii – ostatní vizuály se přefiltrují.', en: 'Click a region, month or category — the other visuals filter accordingly.' },
  region: { cs: 'Region', en: 'Region' },
  month: { cs: 'Měsíc', en: 'Month' },
  category: { cs: 'Kategorie', en: 'Category' },
  chartLabel: { cs: 'Graf měsíčních tržeb. Šipkami procházejte měsíce, Enter vybere měsíc.', en: 'Monthly revenue chart. Use arrow keys to move between months, Enter selects a month.' },
  allRegions: { cs: 'všechny regiony', en: 'all regions' },
  // model
  modelIntro: {
    cs: 'Hvězdicové schéma se dvěma faktovými tabulkami o různé granularitě. Najeďte nebo klepněte na tabulku.',
    en: 'A star schema with two fact tables at different grain. Hover or tap a table.',
  },
  fact: { cs: 'Faktová tabulka', en: 'Fact table' },
  dim: { cs: 'Dimenze', en: 'Dimension' },
  measures: { cs: 'Tabulka měr', en: 'Measure table' },
  grain: { cs: 'Granularita', en: 'Grain' },
  rows: { cs: 'Řádků', en: 'Rows' },
  columns: { cs: 'Sloupce', en: 'Columns' },
  hiddenKey: { cs: 'skrytý klíč', en: 'hidden key' },
  scroll: { cs: 'Diagram lze posouvat do strany.', en: 'Scroll the diagram sideways.' },
  // dax
  daxIntro: { cs: 'Klíčové míry modelu. Hodnota vpravo se počítá podle filtrů, které máte právě v reportu.', en: 'Key measures of the model. The value on the right reflects the filters currently set in the report.' },
  current: { cs: 'Aktuální hodnota (podle filtrů v reportu)', en: 'Current value (based on report filters)' },
  why: { cs: 'Proč takhle', en: 'Why this way' },
};
const t = (key) => L(T[key]);

const state = { tab: 'report', year: 2026, ch: 'all', region: null, month: null, cat: null, sub: null, open: [], measure: 'rev', table: 'plan' };

/* ---------- výpočty ---------- */

function match(f, o = {}) {
  if (state.ch !== 'all' && f.ch !== state.ch) return false;
  if (!o.ignoreRegion && state.region !== null && f.r !== state.region) return false;
  if (!o.ignoreMonth && state.month !== null && f.m !== state.month) return false;
  if (!o.ignoreCat) {
    if (state.sub) {
      if (f.c !== state.sub[0] || f.s !== state.sub[1]) return false;
    } else if (state.cat !== null && f.c !== state.cat) return false;
  }
  return true;
}

function totals(year, o = {}) {
  let rev = 0;
  let gm = 0;
  let ord = 0;
  for (const f of salesData().facts) {
    if (f.y !== year || !match(f, o)) continue;
    rev += f.rev;
    gm += f.gm;
    ord += f.ord;
  }
  return { rev, gm, ord };
}

function planTotal(year, o = {}) {
  if (state.sub && !o.ignoreCat) return null;
  let p = 0;
  for (const row of salesData().plan) {
    if (row.y !== year) continue;
    if (state.ch !== 'all' && row.ch !== state.ch) continue;
    if (!o.ignoreRegion && state.region !== null && row.r !== state.region) continue;
    if (!o.ignoreMonth && state.month !== null && row.m !== state.month) continue;
    if (!o.ignoreCat && state.cat !== null && row.c !== state.cat) continue;
    p += row.plan;
  }
  return p;
}

function monthly(year) {
  const out = Array(12).fill(0);
  for (const f of salesData().facts) if (f.y === year && match(f, { ignoreMonth: true })) out[f.m] += f.rev;
  return out;
}

function monthlyPlan(year) {
  if (state.sub) return null;
  const out = Array(12).fill(0);
  for (const row of salesData().plan) {
    if (row.y !== year) continue;
    if (state.ch !== 'all' && row.ch !== state.ch) continue;
    if (state.region !== null && row.r !== state.region) continue;
    if (state.cat !== null && row.c !== state.cat) continue;
    out[row.m] += row.plan;
  }
  return out;
}

const growth = (now, before) => (before ? now / before - 1 : null);
const tone = (v) => (v === null ? 'neutral' : v >= 0 ? 'good' : 'bad');
const dir = (v) => (v === null || Math.abs(v) < 1e-9 ? 'flat' : v > 0 ? 'up' : 'down');

/* ---------- popisky ---------- */

const channelName = (i) => L(CHANNELS[i].name);
const regionName = (i) => L(REGIONS[i].name);
const catName = (i) => L(CATEGORIES[i].name);
const subName = (c, s) => L(CATEGORIES[c].subs[s].name);

function titleText() {
  const parts = [`${t('revenue')} ${state.year}`];
  if (state.ch !== 'all') parts.push(channelName(state.ch));
  if (state.region !== null) parts.push(regionName(state.region));
  if (state.month !== null) parts.push(monthsLong()[state.month]);
  if (state.sub) parts.push(subName(state.sub[0], state.sub[1]));
  else if (state.cat !== null) parts.push(catName(state.cat));
  return parts.join(' · ');
}

/* ---------- vykreslení ---------- */

export function mount(host) {
  const charts = [];
  const destroyCharts = () => {
    charts.splice(0).forEach((c) => c.destroy());
  };

  const root = el('div', { class: 'app app-pbi' });
  host.replaceChildren(root);

  function set(patch) {
    Object.assign(state, patch);
    keepFocus(root, render);
  }

  function toggle(key, value) {
    set({ [key]: state[key] === value ? null : value });
  }

  function render() {
    destroyCharts();
    const bar = el(
      'div',
      { class: 'app-bar' },
      el('div', { class: 'app-id' }, el('span', { class: 'app-badge is-pbi' }, 'Power BI'), el('span', { class: 'app-name' }, state.tab === 'report' ? titleText() : t('app'))),
      tabs({
        items: [
          { id: 'report', label: t('tabReport') },
          { id: 'model', label: t('tabModel') },
          { id: 'dax', label: t('tabDax') },
        ],
        value: state.tab,
        label: t('views'),
        onChange: (id, focus) => {
          set({ tab: id });
          if (focus) root.querySelector('[role="tab"][aria-selected="true"]')?.focus();
        },
      })
    );
    const view = el('div', { class: 'app-view', role: 'tabpanel' });
    root.replaceChildren(bar, view); // nejdřív do stránky, ať grafy znají svou šířku
    if (state.tab === 'report') renderReport(view);
    else if (state.tab === 'model') renderModel(view);
    else renderDax(view);
  }

  /* ---------- report ---------- */
  function renderReport(view) {
    const year = state.year;
    const now = totals(year);
    const ly = totals(year - 1);
    const planNow = planTotal(year);

    const toolbar = el(
      'div',
      { class: 'app-toolbar' },
      el(
        'div',
        { class: 'app-slicers' },
        el('div', { class: 'app-slicer' }, el('span', { class: 'app-slicer-label' }, t('year')),
          segmented({ items: [2025, 2026].map((y) => ({ id: y, label: String(y) })), value: year, label: t('year'), fk: 'year', onChange: (y) => set({ year: y }) })),
        el('div', { class: 'app-slicer' }, el('span', { class: 'app-slicer-label' }, t('channel')),
          segmented({
            items: [{ id: 'all', label: t('all') }, ...CHANNELS.map((c, i) => ({ id: i, label: L(c.name) }))],
            value: state.ch,
            label: t('channel'),
            fk: 'ch',
            onChange: (ch) => set({ ch }),
          }))
      ),
      filterChips()
    );

    const revP = moneyParts(now.rev);
    const yoy = growth(now.rev, ly.rev);
    const gmPct = now.rev ? now.gm / now.rev : 0;
    const gmLy = ly.rev ? ly.gm / ly.rev : 0;
    const gmDelta = (gmPct - gmLy) * 100;
    const att = planNow ? now.rev / planNow : null;
    const ordYoY = growth(now.ord, ly.ord);
    const kpis = el(
      'div',
      { class: 'dv-kpis' },
      kpi({ label: t('revenue'), value: revP.value, unit: revP.unit, deltaText: yoy === null ? '' : pct(yoy, 1), dir: dir(yoy), tone: tone(yoy), note: t('vsLY') }),
      kpi({ label: t('margin'), value: num(gmPct * 100, 1), unit: '%', deltaText: `${signed(gmDelta, 1)} ${ui().pp}`, dir: dir(gmDelta), tone: tone(gmDelta), note: t('vsLY') }),
      att === null
        ? kpi({ label: t('plan'), value: '—', sub: t('planNa') })
        : kpi({ label: t('plan'), value: num(att * 100, 1), unit: '%', deltaText: `${now.rev - planNow >= 0 ? '+' : '−'}${money(Math.abs(now.rev - planNow))}`, dir: dir(now.rev - planNow), tone: tone(now.rev - planNow), note: t('vsPlan') }),
      kpi({ label: t('orders'), value: num(now.ord / 1000, 1), unit: t('thousands'), deltaText: ordYoY === null ? '' : pct(ordYoY, 1), dir: dir(ordYoY), tone: tone(ordYoY), note: t('vsLY'), sub: `${t('aov')} ${num(now.ord ? (now.rev * 1e6) / now.ord : 0, 0)} ${getCurrency()}` })
    );

    // spojnicový graf
    const series = [
      { id: 'rev', name: `${t('revenue')} ${year}`, values: monthly(year), kind: 'main' },
      { id: 'prev', name: `${t('prevSeries')} (${year - 1})`, values: monthly(year - 1), kind: 'prev' },
    ];
    const mp = monthlyPlan(year);
    if (mp) series.splice(1, 0, { id: 'plan', name: t('planSeries'), values: mp, kind: 'plan' });
    const maxVal = Math.max(...series.flatMap((s) => s.values));
    const lineHost = el('div', { class: 'dv-line', 'data-fk': 'line' });
    const linePanel = panel(
      { title: t('monthly'), note: t('monthlyNote'), cls: 'span-2' },
      lineHost,
      legend([
        { key: '', label: series[0].name },
        ...(mp ? [{ key: 'key-ref', label: t('planSeries') }] : []),
        { key: 'key-prev', label: series[series.length - 1].name },
      ])
    );

    // regiony
    const regionItems = REGIONS.map((r, i) => {
      let rev = 0;
      let revLy = 0;
      for (const f of salesData().facts) {
        if (f.r !== i || !match(f, { ignoreRegion: true })) continue;
        if (f.y === year) rev += f.rev;
        else if (f.y === year - 1) revLy += f.rev;
      }
      const g = growth(rev, revLy);
      return { id: i, label: regionName(i), value: rev, display: money(rev), extra: g === null ? '' : `${g >= 0 ? '▲' : '▼'} ${pct(g, 0)}`, extraTone: tone(g) };
    }).sort((a, b) => b.value - a.value);
    const regionPanel = panel(
      { title: t('byRegion'), note: t('byRegionNote') },
      barList({ items: regionItems, selected: state.region, onSelect: (id) => toggle('region', id), ariaLabel: t('byRegion'), fk: 'region' })
    );

    const matrixPanel = panel({ title: t('matrix'), note: t('matrixNote'), cls: 'span-3' }, matrix(year));

    view.append(
      toolbar,
      el('div', { class: 'app-grid app-grid-sales' }, kpis, linePanel, regionPanel, matrixPanel)
    );

    const longLabels = monthsLong().map((m) => `${m} ${year}`);
    charts.push(
      lineChart(lineHost, {
        labels: monthsShort(),
        longLabels,
        series,
        format: (v) => money(v),
        tick: (v) => num(v, maxVal < 3 ? 1 : 0),
        selected: state.month,
        onSelect: (i) => toggle('month', i),
        ariaLabel: t('chartLabel'),
      })
    );
  }

  function filterChips() {
    const chips = [];
    const chip = (label, value, onRemove) => {
      const b = el('button', { type: 'button', class: 'app-chip', 'aria-label': `${t('remove')}: ${label} ${value}` }, el('span', {}, `${label}: `), el('b', {}, value), el('span', { class: 'x', 'aria-hidden': 'true' }, '×'));
      b.addEventListener('click', onRemove);
      chips.push(b);
    };
    if (state.region !== null) chip(t('region'), regionName(state.region), () => set({ region: null }));
    if (state.month !== null) chip(t('month'), monthsLong()[state.month], () => set({ month: null }));
    if (state.sub) chip(t('category'), subName(state.sub[0], state.sub[1]), () => set({ sub: null }));
    else if (state.cat !== null) chip(t('category'), catName(state.cat), () => set({ cat: null }));
    if (!chips.length) return el('p', { class: 'app-hint' }, t('noFilter'));
    const clear = el('button', { type: 'button', class: 'app-clear', 'data-fk': 'clear' }, t('clear'));
    clear.addEventListener('click', () => set({ region: null, month: null, cat: null, sub: null }));
    return el('div', { class: 'app-filters', role: 'group', 'aria-label': t('filters') }, ...chips, clear);
  }

  function matrix(year) {
    const rows = CATEGORIES.map((c, ci) => ({ ci, rev: 0, ly: 0, gm: 0, plan: 0, subs: c.subs.map(() => ({ rev: 0, ly: 0, gm: 0 })) }));
    for (const f of salesData().facts) {
      if (!match(f, { ignoreCat: true })) continue;
      const row = rows[f.c];
      const sub = row.subs[f.s];
      if (f.y === year) {
        row.rev += f.rev;
        row.gm += f.gm;
        sub.rev += f.rev;
        sub.gm += f.gm;
      } else if (f.y === year - 1) {
        row.ly += f.rev;
        sub.ly += f.rev;
      }
    }
    for (const p of salesData().plan) {
      if (p.y !== year) continue;
      if (state.ch !== 'all' && p.ch !== state.ch) continue;
      if (state.region !== null && p.r !== state.region) continue;
      if (state.month !== null && p.m !== state.month) continue;
      rows[p.c].plan += p.plan;
    }
    const max = Math.max(...rows.map((r) => r.rev), 1e-9);
    const total = rows.reduce((acc, r) => ({ rev: acc.rev + r.rev, ly: acc.ly + r.ly, gm: acc.gm + r.gm, plan: acc.plan + r.plan }), { rev: 0, ly: 0, gm: 0, plan: 0 });

    const yoyCell = (now, before) => {
      const g = growth(now, before);
      return el('td', { class: `num is-${tone(g)}` }, g === null ? '—' : `${g >= 0 ? '▲' : '▼'} ${pct(g, 1)}`);
    };
    const revCell = (v) => {
      const bar = el('span', { class: 'dv-cellbar', 'aria-hidden': 'true' });
      bar.style.width = `${(v / max) * 100}%`;
      return el('td', { class: 'num has-bar' }, bar, el('span', {}, money(v)));
    };

    const body = el('tbody');
    for (const row of rows) {
      const ci = row.ci;
      const open = state.open.includes(ci);
      const selected = state.cat === ci && !state.sub;
      const dim = (state.cat !== null || state.sub) && state.cat !== ci && !(state.sub && state.sub[0] === ci);
      const exp = el('button', { type: 'button', class: 'dv-exp', 'aria-expanded': String(open), 'aria-label': `${open ? t('collapse') : t('expand')}: ${catName(ci)}`, 'data-fk': `exp-${ci}` }, open ? '−' : '+');
      exp.addEventListener('click', () => set({ open: open ? state.open.filter((x) => x !== ci) : [...state.open, ci] }));
      const name = el('button', { type: 'button', class: 'dv-rowbtn', 'aria-pressed': String(selected), 'data-fk': `cat-${ci}` }, catName(ci));
      name.addEventListener('click', () => set({ cat: selected ? null : ci, sub: null }));
      body.append(
        el('tr', { class: `lvl-0${selected ? ' is-selected' : ''}${dim ? ' is-dim' : ''}` },
          el('th', { scope: 'row' }, el('span', { class: 'dv-cellhead' }, exp, name)),
          revCell(row.rev),
          yoyCell(row.rev, row.ly),
          el('td', { class: 'num' }, row.rev ? `${num((row.gm / row.rev) * 100, 1)} %` : '—'),
          el('td', { class: 'num' }, row.plan ? `${num((row.rev / row.plan) * 100, 0)} %` : '—')
        )
      );
      if (open) {
        CATEGORIES[ci].subs.forEach((s, si) => {
          const sub = row.subs[si];
          const isSel = state.sub && state.sub[0] === ci && state.sub[1] === si;
          const subDim = (state.cat !== null || state.sub) && !isSel && !(state.cat === ci && !state.sub);
          const sbtn = el('button', { type: 'button', class: 'dv-rowbtn', 'aria-pressed': String(Boolean(isSel)), 'data-fk': `sub-${ci}-${si}` }, subName(ci, si));
          sbtn.addEventListener('click', () => set(isSel ? { sub: null, cat: null } : { sub: [ci, si], cat: ci }));
          body.append(
            el('tr', { class: `lvl-1${isSel ? ' is-selected' : ''}${subDim ? ' is-dim' : ''}` },
              el('th', { scope: 'row' }, el('span', { class: 'dv-cellhead' }, sbtn)),
              revCell(sub.rev),
              yoyCell(sub.rev, sub.ly),
              el('td', { class: 'num' }, sub.rev ? `${num((sub.gm / sub.rev) * 100, 1)} %` : '—'),
              el('td', { class: 'num is-muted' }, '—')
            )
          );
        });
      }
    }
    const head = el('thead', {}, el('tr', {}, ...['colCat', 'colRev', 'colYoY', 'colGm', 'colPlan'].map((k, i) => el('th', { scope: 'col', class: i ? 'num' : '' }, t(k)))));
    const foot = el('tfoot', {}, el('tr', {},
      el('th', { scope: 'row' }, t('total')),
      el('td', { class: 'num' }, money(total.rev)),
      yoyCell(total.rev, total.ly),
      el('td', { class: 'num' }, total.rev ? `${num((total.gm / total.rev) * 100, 1)} %` : '—'),
      el('td', { class: 'num' }, total.plan ? `${num((total.rev / total.plan) * 100, 0)} %` : '—')
    ));
    return el('div', { class: 'dv-table-wrap' }, el('table', { class: 'dv-matrix' }, head, body, foot));
  }

  /* ---------- datový model ---------- */
  function renderModel(view) {
    const W = 880;
    const H = 470;
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'dm-svg', role: 'img', 'aria-label': t('modelIntro') });
    const boxes = {};
    const relNodes = [];
    const ROW = 19;

    for (const r of MODEL.rels) {
      const g = svgEl('g', { class: `dm-rel${r.virtual ? ' is-virtual' : ''}`, 'data-a': r.from, 'data-b': r.to }, svg);
      svgEl('path', { d: r.path, class: 'dm-rel-line' }, g);
      if (r.virtual) {
        const tx = svgEl('text', { x: r.label[0], y: r.label[1], class: 'dm-rel-label', 'text-anchor': 'middle' }, g);
        tx.textContent = L(r.text);
      } else {
        const one = svgEl('text', { x: r.one[0], y: r.one[1], class: 'dm-card' }, g);
        one.textContent = '1';
        const many = svgEl('text', { x: r.many[0], y: r.many[1], class: 'dm-card' }, g);
        many.textContent = '*';
        svgEl('path', { d: r.arrow, class: 'dm-arrow' }, g);
      }
      relNodes.push(g);
    }

    for (const tb of MODEL.tables) {
      const h = 34 + tb.cols.length * ROW + 8;
      const g = svgEl('g', { class: `dm-table is-${tb.kind}${state.table === tb.id ? ' is-active' : ''}`, tabindex: '0', role: 'button', 'aria-label': `${L(tb.name)} – ${kindLabel(tb.kind)}`, 'data-id': tb.id, 'data-fk': `tbl-${tb.id}` }, svg);
      svgEl('rect', { x: tb.x, y: tb.y, width: tb.w, height: h, rx: 12, class: 'dm-box' }, g);
      svgEl('path', { d: `M${tb.x},${tb.y + 12}a12,12 0 0 1 12,-12h${tb.w - 24}a12,12 0 0 1 12,12v18h-${tb.w}z`, class: 'dm-head' }, g);
      const name = svgEl('text', { x: tb.x + 14, y: tb.y + 20, class: 'dm-name' }, g);
      name.textContent = L(tb.name);
      tb.cols.forEach((c, i) => {
        const tx = svgEl('text', { x: tb.x + 14, y: tb.y + 34 + 13 + i * ROW, class: `dm-col${c.key ? ' is-key' : ''}${c.measure ? ' is-measure' : ''}` }, g);
        tx.textContent = `${c.measure ? 'ƒx ' : c.key ? '⚿ ' : ''}${L(c.name)}`;
      });
      boxes[tb.id] = g;
      const activate = () => {
        if (state.table === tb.id) return;
        state.table = tb.id;
        highlight();
        renderDetail();
      };
      g.addEventListener('pointerenter', activate);
      g.addEventListener('click', activate);
      g.addEventListener('focus', activate);
    }

    const detail = el('div', { class: 'dm-detail', 'aria-live': 'polite' });
    function highlight() {
      Object.entries(boxes).forEach(([id, g]) => g.classList.toggle('is-active', id === state.table));
      relNodes.forEach((g) => g.classList.toggle('is-active', g.dataset.a === state.table || g.dataset.b === state.table));
    }
    function renderDetail() {
      const tb = MODEL.tables.find((x) => x.id === state.table) || MODEL.tables[0];
      detail.replaceChildren(
        el('p', { class: 'dm-kind' }, kindLabel(tb.kind)),
        el('h5', { class: 'dm-title' }, L(tb.name)),
        tb.grain ? el('p', { class: 'dm-meta' }, el('b', {}, `${t('grain')}: `), L(tb.grain)) : null,
        tb.rows ? el('p', { class: 'dm-meta' }, el('b', {}, `${t('rows')}: `), L(tb.rows)) : null,
        el('p', { class: 'dm-text' }, L(tb.note)),
        el('ul', { class: 'dm-cols' }, ...tb.cols.map((c) => el('li', { class: c.key ? 'is-key' : '' }, L(c.name), c.key ? el('small', {}, ` · ${t('hiddenKey')}`) : null)))
      );
    }
    highlight();
    renderDetail();

    view.append(
      el('p', { class: 'app-intro' }, t('modelIntro')),
      el('div', { class: 'dm-layout' }, el('div', { class: 'dm-canvas', role: 'group', 'aria-label': t('tabModel') }, svg, el('p', { class: 'dm-scroll-hint' }, t('scroll'))), detail)
    );
  }

  /* ---------- DAX ---------- */
  function renderDax(view) {
    const list = el('div', { class: 'dax-list', role: 'group', 'aria-label': t('tabDax') });
    for (const m of MEASURES) {
      const b = el('button', { type: 'button', class: 'dax-item', 'aria-pressed': String(state.measure === m.id), 'data-fk': `m-${m.id}` }, el('span', { class: 'fx', 'aria-hidden': 'true' }, 'ƒx'), L(m.name));
      b.addEventListener('click', () => set({ measure: m.id }));
      list.append(b);
    }
    const m = MEASURES.find((x) => x.id === state.measure) || MEASURES[0];
    const value = m.value();
    const detail = el(
      'div',
      { class: 'dax-detail' },
      codeBlock(L(m.code), 'dax'),
      el('div', { class: 'dax-value' }, el('span', {}, t('current')), el('strong', {}, value), el('small', {}, titleText())),
      el('h5', { class: 'dax-h' }, t('why')),
      el('p', { class: 'dax-why' }, L(m.why))
    );
    view.append(el('p', { class: 'app-intro' }, t('daxIntro')), el('div', { class: 'dax-layout' }, list, detail));
  }

  const kindLabel = (kind) => (kind === 'fact' ? t('fact') : kind === 'measure' ? t('measures') : t('dim'));

  render();
  return () => {
    destroyCharts();
    host.replaceChildren();
  };
}

function getCurrency() {
  return L({ cs: 'Kč', en: 'CZK' });
}

/* ---------- model: tabulky a vazby ---------- */

const C = (cs, en = cs, extra = {}) => ({ name: { cs, en }, ...extra });

const MODEL = {
  tables: [
    {
      id: 'mer', kind: 'measure', x: 24, y: 18, w: 176,
      name: { cs: 'Míry', en: 'Measures' },
      cols: [C('Tržby', 'Revenue', { measure: true }), C('Tržby LY', 'Revenue LY', { measure: true }), C('Tržby YoY %', 'Revenue YoY %', { measure: true }), C('Hrubá marže %', 'Gross margin %', { measure: true }), C('Plnění plánu %', 'Plan attainment %', { measure: true })],
      note: { cs: 'Všechny míry na jednom místě, se složkami a popisem. Implicitní agregace jsou vypnuté – report i AI používají jen schválené míry.', en: 'All measures in one place, with folders and descriptions. Implicit aggregations are off — reports and AI use approved measures only.' },
    },
    {
      id: 'prod', kind: 'dim', x: 24, y: 214, w: 176,
      name: { cs: 'Produkt', en: 'Product' },
      cols: [C('Produkt ID', 'Product ID', { key: true }), C('Podkategorie', 'Subcategory'), C('Kategorie', 'Category'), C('Značka', 'Brand')],
      grain: { cs: '1 řádek = produkt', en: '1 row = product' }, rows: { cs: '≈ 4 800', en: '≈ 4,800' },
      note: { cs: 'Hierarchie Kategorie → Podkategorie → Produkt pro drill-down. Plán zná jen kategorii – proto virtuální vazba přes TREATAS.', en: 'Category → Subcategory → Product hierarchy for drill-down. The plan only knows the category — hence a virtual relationship via TREATAS.' },
    },
    {
      id: 'fact', kind: 'fact', x: 262, y: 122, w: 196,
      name: { cs: 'Prodeje', en: 'Sales' },
      cols: [C('Datum', 'Date'), C('Region ID', 'Region ID', { key: true }), C('Kanál ID', 'Channel ID', { key: true }), C('Produkt ID', 'Product ID', { key: true }), C('Tržby bez DPH', 'Revenue excl. VAT'), C('Hrubý zisk', 'Gross profit'), C('Počet objednávek', 'Order count')],
      grain: { cs: 'den × region × kanál × produkt', en: 'day × region × channel × product' }, rows: { cs: '≈ 1,2 mil.', en: '≈ 1.2 M' },
      note: { cs: 'Hlavní faktová tabulka. Jen číselné hodnoty a klíče, žádné texty. Inkrementální refresh po dnech.', en: 'The main fact table. Only numeric values and keys, no text. Incremental refresh by day.' },
    },
    {
      id: 'date', kind: 'dim', x: 520, y: 18, w: 164,
      name: { cs: 'Datum', en: 'Date' },
      cols: [C('Datum', 'Date'), C('Rok', 'Year'), C('Měsíc', 'Month'), C('Fiskální rok', 'Fiscal year')],
      grain: { cs: '1 řádek = den', en: '1 row = day' }, rows: '3 653',
      note: { cs: 'Vlastní kalendář označený jako Date table – funguje time intelligence (YTD, LY) i správné řazení měsíců.', en: 'A custom calendar marked as a date table — enables time intelligence (YTD, LY) and correct month sorting.' },
    },
    {
      id: 'reg', kind: 'dim', x: 520, y: 182, w: 164,
      name: { cs: 'Region', en: 'Region' },
      cols: [C('Region ID', 'Region ID', { key: true }), C('Region', 'Region'), C('Kód kraje', 'Region code')],
      grain: { cs: '1 řádek = region', en: '1 row = region' }, rows: '14',
      note: { cs: 'Sdílená (conformed) dimenze pro prodeje i plán. Na ní stojí i row-level security.', en: 'A conformed dimension shared by sales and plan. Row-level security is defined on it too.' },
    },
    {
      id: 'chan', kind: 'dim', x: 520, y: 324, w: 164,
      name: { cs: 'Kanál', en: 'Channel' },
      cols: [C('Kanál ID', 'Channel ID', { key: true }), C('Kanál', 'Channel')],
      grain: { cs: '1 řádek = kanál', en: '1 row = channel' }, rows: '3',
      note: { cs: 'Malá dimenze, ale vlastní tabulka: jednotné názvy a pořadí kanálů ve všech reportech.', en: 'A tiny dimension, but its own table: consistent channel names and sort order across reports.' },
    },
    {
      id: 'plan', kind: 'fact', x: 726, y: 150, w: 138,
      name: { cs: 'Plán', en: 'Plan' },
      cols: [C('Měsíc', 'Month'), C('Region ID', 'Region ID', { key: true }), C('Kanál ID', 'Channel ID', { key: true }), C('Kategorie', 'Category'), C('Plán tržeb', 'Revenue plan')],
      grain: { cs: 'měsíc × region × kanál × kategorie', en: 'month × region × channel × category' }, rows: '≈ 2 700',
      note: { cs: 'Jiná granularita než prodeje, proto samostatná faktová tabulka se sdílenými dimenzemi – žádné obousměrné vazby ani slučování do jedné tabulky.', en: 'A different grain from sales, so a separate fact table with shared dimensions — no bidirectional relationships and no merging into one table.' },
    },
  ],
  rels: [
    { from: 'prod', to: 'fact', path: 'M200,262 L262,262', one: [206, 255], many: [251, 255], arrow: 'M228,258 l6,4 l-6,4' },
    { from: 'date', to: 'fact', path: 'M520,70 C490,70 490,150 458,150', one: [508, 64], many: [462, 144], arrow: 'M487,106 l4,6 l4,-6' },
    { from: 'reg', to: 'fact', path: 'M520,228 L458,228', one: [508, 222], many: [462, 222], arrow: 'M492,224 l-6,4 l6,4' },
    { from: 'chan', to: 'fact', path: 'M520,356 C490,356 490,300 458,300', one: [508, 350], many: [462, 294], arrow: 'M487,330 l4,-6 l4,6' },
    { from: 'date', to: 'plan', path: 'M684,70 C706,70 706,176 726,176', one: [688, 64], many: [716, 170], arrow: 'M701,120 l4,6 l4,-6' },
    { from: 'reg', to: 'plan', path: 'M684,228 L726,228', one: [688, 222], many: [716, 222], arrow: 'M702,224 l6,4 l-6,4' },
    { from: 'chan', to: 'plan', path: 'M684,356 C706,356 706,262 726,262', one: [688, 350], many: [716, 256], arrow: 'M701,310 l4,-6 l4,6' },
    { from: 'prod', to: 'plan', virtual: true, path: 'M112,318 L112,446 L795,446 L795,268', label: [454, 440], text: { cs: 'TREATAS – virtuální vazba přes Kategorii', en: 'TREATAS — virtual relationship via Category' } },
  ],
};

/* ---------- DAX míry ---------- */

const MEASURES = [
  {
    id: 'rev',
    name: { cs: 'Tržby', en: 'Revenue' },
    code: {
      cs: "Tržby =\nSUM ( 'Prodeje'[Tržby bez DPH] )",
      en: "Revenue =\nSUM ( 'Sales'[Revenue excl. VAT] )",
    },
    why: { cs: 'Základní explicitní míra. Všechny ostatní na ní stavějí, takže definice tržeb je v modelu jen jednou.', en: 'The base explicit measure. Everything else builds on it, so revenue is defined exactly once.' },
    value: () => money(totals(state.year).rev),
  },
  {
    id: 'ly',
    name: { cs: 'Tržby LY', en: 'Revenue LY' },
    code: {
      cs: "Tržby LY =\nCALCULATE (\n    [Tržby],\n    SAMEPERIODLASTYEAR ( 'Datum'[Datum] )\n)",
      en: "Revenue LY =\nCALCULATE (\n    [Revenue],\n    SAMEPERIODLASTYEAR ( 'Date'[Date] )\n)",
    },
    why: { cs: 'Time intelligence nad vlastní kalendářní tabulkou. Respektuje všechny filtry reportu, jen posune období o rok.', en: 'Time intelligence over a custom date table. It respects every report filter and only shifts the period by a year.' },
    value: () => money(totals(state.year - 1).rev),
  },
  {
    id: 'yoy',
    name: { cs: 'Tržby YoY %', en: 'Revenue YoY %' },
    code: {
      cs: 'Tržby YoY % =\nVAR _ly = [Tržby LY]\nRETURN\n    DIVIDE ( [Tržby] - _ly, _ly )',
      en: 'Revenue YoY % =\nVAR _ly = [Revenue LY]\nRETURN\n    DIVIDE ( [Revenue] - _ly, _ly )',
    },
    why: { cs: 'Proměnná zabrání dvojímu výpočtu a DIVIDE bezpečně ošetří dělení nulou (nový region bez loňských dat).', en: 'The variable avoids computing LY twice and DIVIDE safely handles division by zero (e.g. a new region without last-year data).' },
    value: () => {
      const g = growth(totals(state.year).rev, totals(state.year - 1).rev);
      return g === null ? '—' : pct(g, 1);
    },
  },
  {
    id: 'gm',
    name: { cs: 'Hrubá marže %', en: 'Gross margin %' },
    code: {
      cs: "Hrubá marže % =\nDIVIDE (\n    SUM ( 'Prodeje'[Hrubý zisk] ),\n    [Tržby]\n)",
      en: "Gross margin % =\nDIVIDE (\n    SUM ( 'Sales'[Gross profit] ),\n    [Revenue]\n)",
    },
    why: { cs: 'Poměr se počítá až z agregovaných součtů – nikdy průměrem procent po řádcích, který by dával špatná čísla.', en: 'The ratio is computed from aggregated totals — never by averaging row-level percentages, which would be wrong.' },
    value: () => {
      const x = totals(state.year);
      return x.rev ? `${num((x.gm / x.rev) * 100, 1)} %` : '—';
    },
  },
  {
    id: 'plan',
    name: { cs: 'Plnění plánu %', en: 'Plan attainment %' },
    code: {
      cs: "Plnění plánu % =\nVAR _plan =\n    CALCULATE (\n        SUM ( 'Plán'[Plán tržeb] ),\n        TREATAS ( VALUES ( 'Produkt'[Kategorie] ), 'Plán'[Kategorie] )\n    )\nRETURN\n    IF (\n        NOT ISFILTERED ( 'Produkt'[Podkategorie] ),\n        DIVIDE ( [Tržby], _plan )\n    )",
      en: "Plan attainment % =\nVAR _plan =\n    CALCULATE (\n        SUM ( 'Plan'[Revenue plan] ),\n        TREATAS ( VALUES ( 'Product'[Category] ), 'Plan'[Category] )\n    )\nRETURN\n    IF (\n        NOT ISFILTERED ( 'Product'[Subcategory] ),\n        DIVIDE ( [Revenue], _plan )\n    )",
    },
    why: { cs: 'Plán má jinou granularitu. TREATAS přenese filtr kategorie bez fyzické vazby a pod úrovní kategorie míra záměrně vrací prázdno – žádná vymyšlená čísla.', en: 'The plan has a different grain. TREATAS passes the category filter without a physical relationship, and below category level the measure deliberately returns blank — no made-up numbers.' },
    value: () => {
      const p = planTotal(state.year);
      return p ? `${num((totals(state.year).rev / p) * 100, 1)} %` : '—';
    },
  },
  {
    id: 'title',
    name: { cs: 'Titulek reportu', en: 'Report title' },
    code: {
      cs: "Titulek reportu =\nVAR _rok = SELECTEDVALUE ( 'Datum'[Rok] )\nVAR _region =\n    SELECTEDVALUE ( 'Region'[Region], \"všechny regiony\" )\nRETURN\n    \"Tržby \" & _rok & \" · \" & _region",
      en: "Report title =\nVAR _year = SELECTEDVALUE ( 'Date'[Year] )\nVAR _region =\n    SELECTEDVALUE ( 'Region'[Region], \"all regions\" )\nRETURN\n    \"Revenue \" & _year & \" · \" & _region",
    },
    why: { cs: 'Dynamický titulek přes podmíněné formátování: čtenář vždy vidí, na jaký výřez dat se dívá.', en: 'A dynamic title via conditional formatting: readers always know which slice of data they are looking at.' },
    value: () => `${t('revenue')} ${state.year} · ${state.region === null ? t('allRegions') : regionName(state.region)}`,
  },
];
