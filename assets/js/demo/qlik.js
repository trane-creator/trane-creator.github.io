// Interaktivní ukázka „Spolehlivost dodávek (OTIF)“ ve stylu Qlik Sense.
// Asociativní výběry: vybráno / možné / alternativní / vyloučené – stejně jako v Qliku.
// KPI OTIF používá set analysis {<Příčina=>}, takže ho výběr příčiny neovlivní. Data jsou ilustrační.

import { el, svgEl } from '../util.js';
import { L, num, pct, signed, ui } from '../i18n.js';
import { logisticsData, WAREHOUSES, CARRIERS, DESTINATIONS, REASONS } from './data.js';
import { tabs, panel, kpi, barList, lineChart, codeBlock, keepFocus, monthsShort, monthsLong } from './viz.js';

const T = {
  app: { cs: 'Spolehlivost dodávek (OTIF)', en: 'Delivery reliability (OTIF)' },
  tabSheet: { cs: 'List', en: 'Sheet' },
  tabModel: { cs: 'Datový model', en: 'Data model' },
  tabScript: { cs: 'Load skript', en: 'Load script' },
  views: { cs: 'Pohled', en: 'View' },
  selections: { cs: 'Výběry', en: 'Selections' },
  noSel: { cs: 'Žádné výběry – klikněte na hodnotu v seznamu nebo v grafu.', en: 'No selections — click a value in a list or a chart.' },
  clearAll: { cs: 'Vymazat vše', en: 'Clear all' },
  clearField: { cs: 'Zrušit výběr pole', en: 'Clear field' },
  shipments: { cs: 'Zásilky', en: 'Shipments' },
  otif: { cs: 'OTIF', en: 'OTIF' },
  otifTarget: { cs: 'vs. cíl 95 %', en: 'vs 95% target' },
  costPer: { cs: 'Náklady na zásilku', en: 'Cost per shipment' },
  issues: { cs: 'Problémové zásilky', en: 'Problem shipments' },
  ofShip: { cs: 'zásilek', en: 'of shipments' },
  byCarrier: { cs: 'Zásilky podle dopravce', en: 'Shipments by carrier' },
  byCarrierNote: { cs: 'OTIF vpravo', en: 'OTIF on the right' },
  trend: { cs: 'OTIF po měsících', en: 'OTIF by month' },
  trendNote: { cs: '{<Měsíc=>} · vždy celý rok', en: '{<Month=>} · always full year' },
  target: { cs: 'Cíl 95 %', en: 'Target 95%' },
  byIssue: { cs: 'Problémy podle příčiny', en: 'Issues by cause' },
  noIssues: { cs: 'Ve výběru nejsou žádné problémové zásilky.', en: 'No problem shipments in the selection.' },
  heat: { cs: 'Podíl problémů: sklad × měsíc', en: 'Issue rate: warehouse × month' },
  heatNote: { cs: 'klik = výběr skladu a měsíce', en: 'click selects warehouse and month' },
  low: { cs: 'méně problémů', en: 'fewer issues' },
  high: { cs: 'více problémů', en: 'more issues' },
  stSelected: { cs: 'Vybráno', en: 'Selected' },
  stPossible: { cs: 'Možné', en: 'Possible' },
  stAlternative: { cs: 'Alternativní', en: 'Alternative' },
  stExcluded: { cs: 'Vyloučené', en: 'Excluded' },
  chartLabel: { cs: 'Graf OTIF po měsících. Šipkami procházejte měsíce, Enter vybere měsíc.', en: 'OTIF by month chart. Use arrow keys to move, Enter selects a month.' },
  modelIntro: {
    cs: 'Asociativní model: Qlik propojuje tabulky automaticky podle stejných názvů polí. Proto je pojmenování klíčové – jinak vzniknou syntetické klíče nebo nechtěné vazby.',
    en: 'An associative model: Qlik links tables automatically by identical field names. That is why naming matters — otherwise you get synthetic keys or unwanted links.',
  },
  scriptIntro: {
    cs: 'Třívrstvá architektura QVD: Extract (jen změny) → Transform (čištění, číselníky, inkrementální sloučení) → aplikace. Pod tím příklady set analysis použité v listu.',
    en: 'A three-layer QVD architecture: Extract (changes only) → Transform (cleaning, mappings, incremental merge) → app. Below: the set analysis used on the sheet.',
  },
  setAnalysis: { cs: 'Set analysis v listu', en: 'Set analysis on the sheet' },
  scroll: { cs: 'Diagram lze posouvat do strany.', en: 'Scroll the diagram sideways.' },
  currency: { cs: 'Kč', en: 'CZK' },
};
const t = (key) => L(T[key]);

const FIELDS = [
  { key: 'm', label: { cs: 'Měsíc', en: 'Month' }, count: 12, name: (i) => monthsShort()[i], grid: true },
  { key: 'wh', label: { cs: 'Sklad', en: 'Warehouse' }, count: WAREHOUSES.length, name: (i) => L(WAREHOUSES[i].name) },
  { key: 'car', label: { cs: 'Dopravce', en: 'Carrier' }, count: CARRIERS.length, name: (i) => CARRIERS[i].name },
  { key: 'dest', label: { cs: 'Destinace', en: 'Destination' }, count: DESTINATIONS.length, name: (i) => L(DESTINATIONS[i].name) },
  { key: 'rs', label: { cs: 'Příčina', en: 'Issue' }, count: REASONS.length, name: (i) => L(REASONS[i].name) },
];

const emptySel = () => ({ m: [], wh: [], car: [], dest: [], rs: [] });
const state = { tab: 'sheet', sel: emptySel() };

/* ---------- asociativní logika ---------- */

function rowsWhere(sel, except = []) {
  return logisticsData().filter((r) => FIELDS.every((f) => except.includes(f.key) || !sel[f.key].length || sel[f.key].includes(r[f.key])));
}

function fieldStates() {
  const out = {};
  for (const f of FIELDS) {
    const compatible = new Set(rowsWhere(state.sel, [f.key]).map((r) => r[f.key]));
    const has = state.sel[f.key].length > 0;
    out[f.key] = Array.from({ length: f.count }, (_, v) => {
      if (state.sel[f.key].includes(v)) return 'selected';
      if (compatible.has(v)) return has ? 'alternative' : 'possible';
      return 'excluded';
    });
  }
  return out;
}

function nextSelection(key, v, status) {
  const sel = Object.fromEntries(Object.entries(state.sel).map(([k, list]) => [k, [...list]]));
  if (sel[key].includes(v)) {
    sel[key] = sel[key].filter((x) => x !== v);
    return sel;
  }
  if (status !== 'excluded') {
    sel[key].push(v);
    return sel;
  }
  // výběr vyloučené hodnoty: zruší výběry, které s ní nejsou kompatibilní (jako Qlik)
  sel[key] = [v];
  for (const f of FIELDS) {
    if (f.key === key || !sel[f.key].length) continue;
    const ok = logisticsData().some((r) => r[key] === v && sel[f.key].includes(r[f.key]));
    if (!ok) sel[f.key] = [];
  }
  if (!rowsWhere(sel).length) FIELDS.forEach((f) => f.key !== key && (sel[f.key] = []));
  return sel;
}

const sumN = (rows) => rows.reduce((s, r) => s + r.n, 0);
const otifOf = (rows) => {
  const all = sumN(rows);
  return all ? sumN(rows.filter((r) => r.rs === 0)) / all : null;
};

/* ---------- vykreslení ---------- */

export function mount(host) {
  const charts = [];
  const destroyCharts = () => charts.splice(0).forEach((c) => c.destroy());
  const root = el('div', { class: 'app app-qlik' });
  host.replaceChildren(root);

  const set = (patch) => {
    Object.assign(state, patch);
    keepFocus(root, render);
  };
  const pick = (key, v, status) => set({ sel: nextSelection(key, v, status) });

  function render() {
    destroyCharts();
    const bar = el(
      'div',
      { class: 'app-bar' },
      el('div', { class: 'app-id' }, el('span', { class: 'app-badge is-qlik' }, 'Qlik Sense'), el('span', { class: 'app-name' }, t('app'))),
      tabs({
        items: [
          { id: 'sheet', label: t('tabSheet') },
          { id: 'model', label: t('tabModel') },
          { id: 'script', label: t('tabScript') },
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
    if (state.tab === 'sheet') renderSheet(view);
    else if (state.tab === 'model') renderModel(view);
    else renderScript(view);
  }

  /* ---------- list ---------- */
  function renderSheet(view) {
    const states = fieldStates();
    const cur = rowsWhere(state.sel);
    const noIssue = rowsWhere(state.sel, ['rs']);
    const n = sumN(cur);
    const cost = cur.reduce((s, r) => s + r.cost, 0);
    const otif = otifOf(noIssue);
    const issues = sumN(cur.filter((r) => r.rs !== 0));

    // lišta výběrů
    const chips = FIELDS.filter((f) => state.sel[f.key].length).map((f) => {
      const values = state.sel[f.key].map((v) => f.name(v));
      const b = el('button', { type: 'button', class: 'app-chip is-qlik', 'aria-label': `${t('clearField')}: ${L(f.label)}`, 'data-fk': `selchip-${f.key}` },
        el('span', {}, `${L(f.label)}: `), el('b', {}, values.length > 2 ? `${values.length} / ${f.count}` : values.join(', ')), el('span', { class: 'x', 'aria-hidden': 'true' }, '×'));
      b.addEventListener('click', () => set({ sel: { ...state.sel, [f.key]: [] } }));
      return b;
    });
    let selBar;
    if (chips.length) {
      const clear = el('button', { type: 'button', class: 'app-clear', 'data-fk': 'clearall' }, t('clearAll'));
      clear.addEventListener('click', () => set({ sel: emptySel() }));
      selBar = el('div', { class: 'app-filters', role: 'group', 'aria-label': t('selections') }, ...chips, clear);
    } else {
      selBar = el('p', { class: 'app-hint' }, t('noSel'));
    }

    // filtrační panely
    const panes = el('div', { class: 'qv-panes' });
    for (const f of FIELDS) {
      const list = el('div', { class: `qv-list${f.grid ? ' is-grid' : ''}`, role: 'group', 'aria-label': L(f.label) });
      for (let v = 0; v < f.count; v++) {
        const st = states[f.key][v];
        const b = el('button', { type: 'button', class: `qv-item is-${st}`, 'aria-pressed': String(st === 'selected'), 'data-fk': `qv-${f.key}-${v}`, title: f.key === 'm' ? monthsLong()[v] : null }, f.name(v));
        b.addEventListener('click', () => pick(f.key, v, st));
        list.append(b);
      }
      const head = el('div', { class: 'qv-pane-head' }, el('span', {}, L(f.label)));
      if (state.sel[f.key].length) {
        const x = el('button', { type: 'button', class: 'qv-clear', 'aria-label': `${t('clearField')}: ${L(f.label)}`, 'data-fk': `qvclear-${f.key}` }, '×');
        x.addEventListener('click', () => set({ sel: { ...state.sel, [f.key]: [] } }));
        head.append(x);
      }
      panes.append(el('div', { class: 'qv-pane' }, head, list));
    }
    panes.append(
      el('ul', { class: 'qv-legend' },
        ...[['selected', 'stSelected'], ['possible', 'stPossible'], ['alternative', 'stAlternative'], ['excluded', 'stExcluded']].map(([cls, key]) =>
          el('li', {}, el('span', { class: `qv-sw is-${cls}`, 'aria-hidden': 'true' }), t(key))))
    );

    // KPI
    const otifGap = otif === null ? null : (otif - 0.95) * 100;
    const kpis = el(
      'div',
      { class: 'dv-kpis' },
      kpi({ label: t('shipments'), value: num(n, 0) }),
      kpi({
        label: t('otif'),
        value: otif === null ? '—' : num(otif * 100, 1),
        unit: otif === null ? '' : '%',
        deltaText: otifGap === null ? '' : `${signed(otifGap, 1)} ${ui().pp}`,
        dir: otifGap === null ? 'flat' : otifGap >= 0 ? 'up' : 'down',
        tone: otifGap === null ? 'neutral' : otifGap >= 0 ? 'good' : 'bad',
        note: t('otifTarget'),
        code: L({ cs: 'Sum({<Příčina=>} [OTIF příznak]) / Count({<Příčina=>} [Zásilka ID])', en: 'Sum({<Issue=>} [OTIF flag]) / Count({<Issue=>} [Shipment ID])' }),
      }),
      kpi({ label: t('costPer'), value: n ? num(cost / n, 0) : '—', unit: n ? t('currency') : '' }),
      kpi({ label: t('issues'), value: num(issues, 0), sub: n ? `${pct(issues / n, 1, false)} ${t('ofShip')}` : '' })
    );

    // dopravci
    const byCar = CARRIERS.map((c, i) => {
      const rows = cur.filter((r) => r.car === i);
      const o = otifOf(noIssue.filter((r) => r.car === i));
      return { i, n: sumN(rows), otif: o };
    }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
    const carPanel = panel(
      { title: t('byCarrier'), note: t('byCarrierNote') },
      barList({
        items: byCar.map((x) => ({
          id: x.i,
          label: CARRIERS[x.i].name,
          value: x.n,
          display: num(x.n, 0),
          extra: x.otif === null ? '' : `${x.otif >= 0.95 ? '✓' : '!'} ${pct(x.otif, 1, false)}`,
          extraTone: x.otif === null ? 'neutral' : x.otif >= 0.95 ? 'good' : 'bad',
        })),
        selected: state.sel.car.length === 1 ? state.sel.car[0] : null,
        onSelect: (id) => pick('car', id, states.car[id]),
        ariaLabel: t('byCarrier'),
        fk: 'car',
      })
    );

    // příčiny
    const byIssue = REASONS.map((r, i) => ({ i, n: sumN(cur.filter((x) => x.rs === i)) })).filter((x) => x.i !== 0 && x.n > 0).sort((a, b) => b.n - a.n);
    const issuePanel = panel(
      { title: t('byIssue') },
      byIssue.length
        ? barList({
            items: byIssue.map((x) => ({ id: x.i, label: L(REASONS[x.i].name), value: x.n, display: num(x.n, 0), tone: 'accent' })),
            selected: state.sel.rs.length === 1 ? state.sel.rs[0] : null,
            onSelect: (id) => pick('rs', id, states.rs[id]),
            ariaLabel: t('byIssue'),
            fk: 'rs',
          })
        : el('p', { class: 'dv-empty' }, t('noIssues'))
    );

    // trend (set analysis: ignoruje výběr měsíce i příčiny)
    const trendRows = rowsWhere(state.sel, ['m', 'rs']);
    const monthly = Array.from({ length: 12 }, (_, m) => {
      const o = otifOf(trendRows.filter((r) => r.m === m));
      return o === null ? null : o * 100;
    });
    const lineHost = el('div', { class: 'dv-line', 'data-fk': 'trend' });
    const trendPanel = panel({ title: t('trend'), note: t('trendNote'), cls: 'span-2' }, lineHost);

    // heatmapa sklad × měsíc
    const heatRows = rowsWhere(state.sel, ['m', 'wh']);
    const heat = el('div', { class: 'qv-heat', role: 'group', 'aria-label': t('heat') });
    heat.append(el('span', { class: 'qv-heat-corner' }), ...monthsShort().map((m) => el('span', { class: 'qv-heat-col' }, m)));
    let minRate = Infinity;
    let maxRate = 0;
    const cells = WAREHOUSES.map((w, wi) => Array.from({ length: 12 }, (_, m) => {
      const rows = heatRows.filter((r) => r.wh === wi && r.m === m);
      const all = sumN(rows);
      const rate = all ? sumN(rows.filter((r) => r.rs !== 0)) / all : null;
      if (rate !== null) {
        minRate = Math.min(minRate, rate);
        maxRate = Math.max(maxRate, rate);
      }
      return rate;
    }));
    // sekvenční škála od nejnižší po nejvyšší hodnotu ve výběru (min. rozpětí 2 p. b., ať šum nevypadá jako problém)
    const lo = Math.min(minRate, maxRate - 0.02);
    const shade = (rate) => `${Math.round((0.1 + 0.9 * ((rate - lo) / (maxRate - lo || 1))) * 100)}%`;
    WAREHOUSES.forEach((w, wi) => {
      heat.append(el('span', { class: 'qv-heat-row' }, L(w.name)));
      cells[wi].forEach((rate, m) => {
        const inSel = (!state.sel.wh.length || state.sel.wh.includes(wi)) && (!state.sel.m.length || state.sel.m.includes(m));
        const label = rate === null ? '—' : pct(rate, 1, false);
        const cell = el('button', {
          type: 'button',
          disabled: rate === null,
          class: `qv-cell${rate === null ? ' is-empty' : ''}${inSel ? '' : ' is-out'}`,
          'aria-label': `${L(w.name)}, ${monthsLong()[m]}: ${label}`,
          title: `${L(w.name)} · ${monthsLong()[m]}: ${label}`,
          'data-fk': `cell-${wi}-${m}`,
        });
        if (rate !== null) cell.style.setProperty('--a', shade(rate));
        cell.addEventListener('click', () => {
          const sel = Object.fromEntries(Object.entries(state.sel).map(([k, list]) => [k, [...list]]));
          sel.wh = [wi];
          sel.m = [m];
          set({ sel });
        });
        heat.append(cell);
      });
    });
    const heatPanel = panel(
      { title: t('heat'), note: t('heatNote'), cls: 'span-2' },
      el('div', { class: 'dv-table-wrap' }, heat),
      el('div', { class: 'qv-scale', 'aria-hidden': 'true' },
        el('span', {}, `${t('low')} · ${pct(lo, 1, false)}`), el('i'), el('span', {}, `${pct(maxRate, 1, false)} · ${t('high')}`))
    );

    view.append(
      el('div', { class: 'app-toolbar' }, selBar),
      el('div', { class: 'qv-layout' }, panes, el('div', { class: 'app-grid app-grid-qlik' }, kpis, carPanel, issuePanel, trendPanel, heatPanel))
    );

    charts.push(
      lineChart(lineHost, {
        labels: monthsShort(),
        longLabels: monthsLong().map((m) => `${m} 2026`),
        series: [{ id: 'otif', name: 'OTIF', values: monthly, kind: 'main' }],
        format: (v) => `${num(v, 1)} %`,
        tick: (v) => `${num(v, 0)} %`,
        domain: [85, 100],
        target: { value: 95, label: t('target') },
        selected: state.sel.m.length === 1 ? state.sel.m[0] : null,
        onSelect: (m) => pick('m', m, states.m[m]),
        ariaLabel: t('chartLabel'),
      })
    );
  }

  /* ---------- datový model ---------- */
  function renderModel(view) {
    const svg = svgEl('svg', { viewBox: '0 0 840 420', class: 'dm-svg', role: 'img', 'aria-label': t('modelIntro') });
    const ROW = 19;
    for (const link of QMODEL.links) {
      const g = svgEl('g', { class: 'dm-rel is-assoc' }, svg);
      svgEl('path', { d: link.path, class: 'dm-rel-line' }, g);
      const w = L(link.field).length * 6.4 + 18;
      svgEl('rect', { x: link.at[0] - w / 2, y: link.at[1] - 11, width: w, height: 20, rx: 10, class: 'dm-key-chip' }, g);
      const tx = svgEl('text', { x: link.at[0], y: link.at[1] + 3.5, 'text-anchor': 'middle', class: 'dm-key-text' }, g);
      tx.textContent = L(link.field);
    }
    for (const tb of QMODEL.tables) {
      const h = 34 + tb.cols.length * ROW + 8;
      const g = svgEl('g', { class: `dm-table is-${tb.kind}` }, svg);
      svgEl('rect', { x: tb.x, y: tb.y, width: tb.w, height: h, rx: 12, class: 'dm-box' }, g);
      svgEl('path', { d: `M${tb.x},${tb.y + 12}a12,12 0 0 1 12,-12h${tb.w - 24}a12,12 0 0 1 12,12v18h-${tb.w}z`, class: 'dm-head' }, g);
      const name = svgEl('text', { x: tb.x + 14, y: tb.y + 20, class: 'dm-name' }, g);
      name.textContent = L(tb.name);
      tb.cols.forEach((c, i) => {
        const tx = svgEl('text', { x: tb.x + 14, y: tb.y + 47 + i * ROW, class: `dm-col${c.key ? ' is-key' : ''}` }, g);
        tx.textContent = `${c.key ? '⚿ ' : ''}${L(c.name)}`;
      });
    }
    view.append(
      el('p', { class: 'app-intro' }, t('modelIntro')),
      el('div', { class: 'dm-canvas is-wide' }, svg, el('p', { class: 'dm-scroll-hint' }, t('scroll'))),
      el('ul', { class: 'app-notes' }, ...QMODEL.notes.map((n) => el('li', {}, L(n))))
    );
  }

  /* ---------- skript ---------- */
  function renderScript(view) {
    view.append(
      el('p', { class: 'app-intro' }, t('scriptIntro')),
      codeBlock(L(SCRIPT), 'qlik'),
      el('h5', { class: 'dax-h' }, t('setAnalysis')),
      codeBlock(L(SETS), 'qlik')
    );
  }

  render();
  return () => {
    destroyCharts();
    host.replaceChildren();
  };
}

/* ---------- model a skript ---------- */

const C = (cs, en = cs, key = false) => ({ name: { cs, en }, key });
const QMODEL = {
  tables: [
    { id: 'fact', kind: 'fact', x: 320, y: 104, w: 200, name: { cs: 'Zásilky', en: 'Shipments' }, cols: [C('Zásilka ID', 'Shipment ID'), C('MěsícID', 'MonthID', true), C('SkladID', 'WarehouseID', true), C('DopravceID', 'CarrierID', true), C('DestinaceID', 'DestinationID', true), C('PříčinaID', 'IssueID', true), C('Náklady', 'Cost'), C('OTIF příznak', 'OTIF flag')] },
    { id: 'cal', kind: 'dim', x: 24, y: 20, w: 190, name: { cs: 'Kalendář', en: 'Calendar' }, cols: [C('MěsícID', 'MonthID', true), C('Měsíc', 'Month'), C('Kvartál', 'Quarter'), C('Rok', 'Year')] },
    { id: 'wh', kind: 'dim', x: 24, y: 262, w: 190, name: { cs: 'Sklady', en: 'Warehouses' }, cols: [C('SkladID', 'WarehouseID', true), C('Sklad', 'Warehouse'), C('Kapacita palet', 'Pallet capacity')] },
    { id: 'car', kind: 'dim', x: 626, y: 14, w: 190, name: { cs: 'Dopravci', en: 'Carriers' }, cols: [C('DopravceID', 'CarrierID', true), C('Dopravce', 'Carrier'), C('SLA (dny)', 'SLA (days)')] },
    { id: 'dest', kind: 'dim', x: 626, y: 150, w: 190, name: { cs: 'Destinace', en: 'Destinations' }, cols: [C('DestinaceID', 'DestinationID', true), C('Destinace', 'Destination'), C('Země', 'Country')] },
    { id: 'rs', kind: 'dim', x: 626, y: 286, w: 190, name: { cs: 'Příčiny', en: 'Issues' }, cols: [C('PříčinaID', 'IssueID', true), C('Příčina', 'Issue'), C('Odpovědnost', 'Owner')] },
  ],
  links: [
    { path: 'M214,70 C270,70 270,160 320,160', at: [267, 115], field: { cs: 'MěsícID', en: 'MonthID' } },
    { path: 'M214,310 C270,310 270,198 320,198', at: [267, 255], field: { cs: 'SkladID', en: 'WarehouseID' } },
    { path: 'M626,60 C575,60 575,216 520,216', at: [574, 132], field: { cs: 'DopravceID', en: 'CarrierID' } },
    { path: 'M626,198 C590,198 580,236 520,236', at: [575, 216], field: { cs: 'DestinaceID', en: 'DestinationID' } },
    { path: 'M626,334 C575,334 575,254 520,254', at: [578, 300], field: { cs: 'PříčinaID', en: 'IssueID' } },
  ],
  notes: [
    { cs: 'Každá vazba = jedno společné pole. Ostatní stejné názvy (např. „Název“) přejmenuji, aby nevznikl syntetický klíč.', en: 'Each link = one shared field. Other identical names (e.g. “Name”) get renamed so no synthetic key appears.' },
    { cs: 'Žádné cyklické vazby: kalendář je jen jeden a datumová pole ostatních tabulek mají vlastní názvy.', en: 'No circular references: there is a single calendar and other date fields get their own names.' },
    { cs: 'Stejný model jde do Power BI: SkladID, DopravceID… jsou zároveň klíče hvězdicového schématu v gold vrstvě.', en: 'The same model maps to Power BI: WarehouseID, CarrierID… are also the star-schema keys in the gold layer.' },
  ],
};

const SCRIPT = {
  cs: `// ===== 1) EXTRACT – jen řádky změněné od posledního načtení =====
Zasilky_delta:
SQL SELECT * FROM dbo.Shipments
WHERE ModifiedAt >= '$(vPosledniNacteni)';
STORE Zasilky_delta INTO [lib://QVD/1_extract/Zasilky_delta.qvd] (qvd);

// ===== 2) TRANSFORM – čištění, číselníky a sjednocené názvy =====
MapPricina:
MAPPING LOAD IssueCode, IssueID
FROM [lib://QVD/1_extract/Issues.qvd] (qvd);

Zasilky:
LOAD
    ShipmentID                              AS [Zásilka ID],
    MonthStart(ShipDate)                    AS [MěsícID],
    Upper(Trim(WarehouseCode))              AS [SkladID],
    CarrierCode                             AS [DopravceID],
    Country & '-' & Region                  AS [DestinaceID],
    ApplyMap('MapPricina', IssueCode, 'OK') AS [PříčinaID],
    If(DeliveredDate <= PromisedDate
       and QtyDelivered = QtyOrdered, 1, 0) AS [OTIF příznak],
    FreightCost                             AS [Náklady]
FROM [lib://QVD/1_extract/Zasilky_delta.qvd] (qvd);

// inkrementální sloučení s historií
Concatenate (Zasilky)
LOAD * FROM [lib://QVD/2_transform/Zasilky.qvd] (qvd)
WHERE Not Exists([Zásilka ID]);

STORE Zasilky INTO [lib://QVD/2_transform/Zasilky.qvd] (qvd);`,
  en: `// ===== 1) EXTRACT – only rows changed since the last load =====
Shipments_delta:
SQL SELECT * FROM dbo.Shipments
WHERE ModifiedAt >= '$(vLastLoad)';
STORE Shipments_delta INTO [lib://QVD/1_extract/Shipments_delta.qvd] (qvd);

// ===== 2) TRANSFORM – cleaning, mappings and consistent names =====
MapIssue:
MAPPING LOAD IssueCode, IssueID
FROM [lib://QVD/1_extract/Issues.qvd] (qvd);

Shipments:
LOAD
    ShipmentID                              AS [Shipment ID],
    MonthStart(ShipDate)                    AS [MonthID],
    Upper(Trim(WarehouseCode))              AS [WarehouseID],
    CarrierCode                             AS [CarrierID],
    Country & '-' & Region                  AS [DestinationID],
    ApplyMap('MapIssue', IssueCode, 'OK')   AS [IssueID],
    If(DeliveredDate <= PromisedDate
       and QtyDelivered = QtyOrdered, 1, 0) AS [OTIF flag],
    FreightCost                             AS [Cost]
FROM [lib://QVD/1_extract/Shipments_delta.qvd] (qvd);

// incremental merge with history
Concatenate (Shipments)
LOAD * FROM [lib://QVD/2_transform/Shipments.qvd] (qvd)
WHERE Not Exists([Shipment ID]);

STORE Shipments INTO [lib://QVD/2_transform/Shipments.qvd] (qvd);`,
};

const SETS = {
  cs: `// KPI OTIF – výběr příčiny ho neovlivní
Sum({<Příčina=>} [OTIF příznak]) / Count({<Příčina=>} [Zásilka ID])

// Trend vždy za celý rok, i když je vybraný měsíc
Sum({<Měsíc=, Příčina=>} [OTIF příznak]) / Count({<Měsíc=, Příčina=>} [Zásilka ID])

// Srovnání se sítí: ignoruje výběr dopravce
Sum({<Dopravce=>} [OTIF příznak]) / Count({<Dopravce=>} [Zásilka ID])`,
  en: `// OTIF KPI – unaffected by the issue selection
Sum({<Issue=>} [OTIF flag]) / Count({<Issue=>} [Shipment ID])

// Trend always shows the full year, even with a month selected
Sum({<Month=, Issue=>} [OTIF flag]) / Count({<Month=, Issue=>} [Shipment ID])

// Network benchmark: ignores the carrier selection
Sum({<Carrier=>} [OTIF flag]) / Count({<Carrier=>} [Shipment ID])`,
};
