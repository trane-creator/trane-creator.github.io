// Interaktivní ukázka „Plán vs. skutečnost nákladů“ – Power BI nad datovým skladem (Azure SQL / Fabric Warehouse).
// Vodopád odchylek podle účetních skupin, střediska, měsíční odchylky a komentáře vlastníků rozpočtu.
// Data jsou ilustrační (data.js).

import { el } from '../util.js';
import { L, num, pct, ui } from '../i18n.js';
import { financeData, financeRemainingPlan, FIN_MONTHS, COST_CENTERS, ACCOUNTS } from './data.js';
import { segmented, tabs, panel, kpi, barList, columnChart, waterfall, codeBlock, money, moneyParts, keepFocus, monthsShort, monthsLong } from './viz.js';

const T = {
  app: { cs: 'Náklady: plán vs. skutečnost', en: 'Costs: plan vs actual' },
  tabReport: { cs: 'Report', en: 'Report' },
  tabSql: { cs: 'SQL ve skladu', en: 'SQL in the warehouse' },
  tabDax: { cs: 'DAX míry', en: 'DAX measures' },
  views: { cs: 'Pohled', en: 'View' },
  period: { cs: 'Období', en: 'Period' },
  ytd: { cs: 'Od začátku roku', en: 'Year to date' },
  month: { cs: 'Měsíc', en: 'Month' },
  through: { cs: 'Do měsíce', en: 'Through' },
  unitNote: { cs: 'mil. Kč', en: 'CZK M' },
  plan: { cs: 'Plán', en: 'Plan' },
  actual: { cs: 'Skutečnost', en: 'Actual' },
  variance: { cs: 'Odchylka', en: 'Variance' },
  forecast: { cs: 'Odhad za rok', en: 'Full-year forecast' },
  vsPlan: { cs: 'vs. plán', en: 'vs plan' },
  vsBudget: { cs: 'vs. roční rozpočet', en: 'vs annual budget' },
  over: { cs: 'přečerpáno', en: 'over budget' },
  under: { cs: 'úspora', en: 'under budget' },
  bridge: { cs: 'Most odchylek podle účetních skupin', en: 'Variance bridge by account group' },
  bridgeNote: { cs: 'od plánu ke skutečnosti · klik = filtr', en: 'from plan to actual · click to filter' },
  bridgeTotal: { cs: 'Celkem', en: 'Total' },
  bridgeLabel: { cs: 'Vodopádový graf odchylek. Šipkami procházejte účetní skupiny, Enter vybere skupinu.', en: 'Variance waterfall chart. Use arrow keys to move between account groups, Enter selects one.' },
  byCenter: { cs: 'Odchylka podle střediska', en: 'Variance by cost center' },
  byCenterNote: { cs: 'vlevo úspora, vpravo přečerpání', en: 'left under, right over budget' },
  monthly: { cs: 'Odchylka po měsících', en: 'Variance by month' },
  monthlyNote: { cs: 'klik = vybrat měsíc', en: 'click to pick a month' },
  monthlyLabel: { cs: 'Sloupcový graf měsíčních odchylek. Šipkami procházejte měsíce, Enter vybere měsíc.', en: 'Monthly variance column chart. Use arrow keys to move, Enter selects a month.' },
  top: { cs: 'Největší odchylky a komentáře', en: 'Largest variances and comments' },
  topNote: { cs: 'komentáře z SharePoint seznamu', en: 'comments from a SharePoint list' },
  colItem: { cs: 'Středisko · účet', en: 'Cost center · account' },
  colVar: { cs: 'Odchylka', en: 'Variance' },
  colComment: { cs: 'Komentář vlastníka', en: 'Owner comment' },
  noComment: { cs: 'Čeká na komentář', en: 'Awaiting comment' },
  noNeed: { cs: 'V toleranci – komentář není potřeba', en: 'Within tolerance — no comment needed' },
  filters: { cs: 'Aktivní filtry', en: 'Active filters' },
  remove: { cs: 'Odebrat filtr', en: 'Remove filter' },
  clear: { cs: 'Vymazat výběr', en: 'Clear selection' },
  noFilter: { cs: 'Klikněte na účetní skupinu ve vodopádu nebo na středisko – ostatní vizuály se přefiltrují.', en: 'Click an account group in the waterfall or a cost center — the other visuals filter accordingly.' },
  account: { cs: 'Účet', en: 'Account' },
  center: { cs: 'Středisko', en: 'Cost center' },
  statusOver: { cs: 'nad plánem', en: 'over plan' },
  statusUnder: { cs: 'pod plánem', en: 'under plan' },
  statusOk: { cs: 'v toleranci ±1 %', en: 'within ±1%' },
  sqlIntro: {
    cs: 'Report čte hotovou gold vrstvu z datového skladu. Plán a skutečnost mají stejnou granularitu i klíče – výpočty jsou ve skladu, v Power BI zůstávají jen míry.',
    en: 'The report reads a ready gold layer from the data warehouse. Plan and actuals share grain and keys — calculations live in the warehouse, Power BI keeps only measures.',
  },
  daxIntro: { cs: 'Míry pro report. Hodnota vpravo odpovídá aktuálním filtrům v reportu.', en: 'Measures behind the report. The value on the right reflects the current report filters.' },
  current: { cs: 'Aktuální hodnota (podle filtrů v reportu)', en: 'Current value (based on report filters)' },
  why: { cs: 'Proč takhle', en: 'Why this way' },
  sqlObjects: { cs: 'Objekty ve skladu', en: 'Warehouse objects' },
};
const t = (key) => L(T[key]);

const state = { tab: 'report', period: 'ytd', month: FIN_MONTHS - 1, acc: null, cc: null, measure: 'var', sql: 'view' };

/* ---------- výpočty ---------- */

function rowsFor(o = {}) {
  return financeData().filter((r) => {
    if (!o.ignoreMonth) {
      if (state.period === 'ytd' ? r.m > state.month : r.m !== state.month) return false;
    }
    if (!o.ignoreAcc && state.acc !== null && r.a !== state.acc) return false;
    if (!o.ignoreCc && state.cc !== null && r.cc !== state.cc) return false;
    return true;
  });
}

const totalsOf = (rows) => rows.reduce((s, r) => ({ plan: s.plan + r.plan, act: s.act + r.act }), { plan: 0, act: 0 });

/** Odhad za rok: skutečnost do vybraného měsíce + zbytek ročního plánu (transparentní, stejně jako DAX míra). */
function forecast() {
  const inSel = (r) => (state.acc === null || r.a === state.acc) && (state.cc === null || r.cc === state.cc);
  const rows = [...financeData(), ...financeRemainingPlan()].filter(inSel);
  let annual = 0;
  let fc = 0;
  for (const r of rows) {
    annual += r.plan;
    fc += r.m <= state.month ? r.act : r.plan;
  }
  return { annual, fc };
}

const tone = (v) => (Math.abs(v) < 1e-9 ? 'neutral' : v > 0 ? 'bad' : 'good');
const dir = (v) => (Math.abs(v) < 1e-9 ? 'flat' : v > 0 ? 'up' : 'down');
const sign = (v) => (v > 0 ? '+' : v < 0 ? '−' : '');
const signedMoney = (v) => `${sign(v)}${money(Math.abs(v))}`;

const accName = (i) => L(ACCOUNTS[i].name);
const ccName = (i) => L(COST_CENTERS[i].name);
const periodText = () => (state.period === 'ytd' ? `${monthsShort()[0]}–${monthsShort()[state.month]} 2026` : `${monthsLong()[state.month]} 2026`);

/* ---------- vykreslení ---------- */

export function mount(host) {
  const charts = [];
  const destroyCharts = () => charts.splice(0).forEach((c) => c.destroy());
  const root = el('div', { class: 'app app-pbi app-fin' });
  host.replaceChildren(root);

  const set = (patch) => {
    Object.assign(state, patch);
    keepFocus(root, render);
  };

  function render() {
    destroyCharts();
    const bar = el(
      'div',
      { class: 'app-bar' },
      el('div', { class: 'app-id' }, el('span', { class: 'app-badge is-pbi' }, 'Power BI'), el('span', { class: 'app-name' }, state.tab === 'report' ? `${t('app')} · ${periodText()}` : `${t('app')} 2026`)),
      tabs({
        items: [
          { id: 'report', label: t('tabReport') },
          { id: 'sql', label: t('tabSql') },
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
    else if (state.tab === 'sql') renderSql(view);
    else renderDax(view);
  }

  /* ---------- report ---------- */
  function renderReport(view) {
    const cur = totalsOf(rowsFor());
    const v = cur.act - cur.plan;
    const vPct = cur.plan ? v / cur.plan : 0;
    const { annual, fc } = forecast();
    const fcGap = fc - annual;

    const monthSelect = el('select', { class: 'app-select', 'aria-label': t('month'), 'data-fk': 'month' },
      ...Array.from({ length: FIN_MONTHS }, (_, m) => el('option', { value: String(m), selected: m === state.month }, monthsLong()[m])));
    monthSelect.addEventListener('change', () => set({ month: Number(monthSelect.value) }));

    const toolbar = el(
      'div',
      { class: 'app-toolbar' },
      el(
        'div',
        { class: 'app-slicers' },
        el('div', { class: 'app-slicer' }, el('span', { class: 'app-slicer-label' }, t('period')),
          segmented({ items: [{ id: 'ytd', label: t('ytd') }, { id: 'month', label: t('month') }], value: state.period, label: t('period'), fk: 'period', onChange: (p) => set({ period: p }) })),
        el('div', { class: 'app-slicer' }, el('span', { class: 'app-slicer-label' }, state.period === 'ytd' ? t('through') : t('month')), monthSelect)
      ),
      filterChips()
    );

    const planP = moneyParts(cur.plan);
    const actP = moneyParts(cur.act);
    const varP = moneyParts(Math.abs(v));
    const fcP = moneyParts(fc);
    const statusText = Math.abs(vPct) <= 0.01 ? t('statusOk') : v > 0 ? t('statusOver') : t('statusUnder');
    const kpis = el(
      'div',
      { class: 'dv-kpis' },
      kpi({ label: t('plan'), value: planP.value, unit: planP.unit, sub: periodText() }),
      kpi({ label: t('actual'), value: actP.value, unit: actP.unit, deltaText: pct(vPct, 1), dir: dir(v), tone: Math.abs(vPct) <= 0.01 ? 'neutral' : tone(v), note: t('vsPlan') }),
      kpi({ label: t('variance'), value: `${sign(v)}${varP.value}`, unit: varP.unit, sub: `${Math.abs(vPct) <= 0.01 ? '●' : v > 0 ? '▲' : '▼'} ${statusText}` }),
      kpi({ label: t('forecast'), value: fcP.value, unit: fcP.unit, deltaText: signedMoney(fcGap), dir: dir(fcGap), tone: tone(fcGap), note: t('vsBudget') })
    );

    // vodopád podle účtů (respektuje středisko a období, ignoruje výběr účtu)
    const accRows = rowsFor({ ignoreAcc: true });
    const steps = ACCOUNTS.map((a, i) => {
      const x = totalsOf(accRows.filter((r) => r.a === i));
      return { id: i, label: accName(i), value: x.act - x.plan };
    });
    const accTotal = totalsOf(accRows);
    steps.push({ id: 'total', label: t('bridgeTotal'), value: accTotal.act - accTotal.plan, total: true });
    const wfHost = el('div', { class: 'dv-wfall', 'data-fk': 'wf' });
    const wfPanel = panel({ title: t('bridge'), note: `${t('unitNote')} · ${t('bridgeNote')}`, cls: 'span-2' }, wfHost, el('ul', { class: 'legend dv-legend' },
      el('li', {}, el('span', { class: 'key key-bad', 'aria-hidden': 'true' }), `▲ ${t('over')}`),
      el('li', {}, el('span', { class: 'key key-good', 'aria-hidden': 'true' }), `▼ ${t('under')}`),
      el('li', {}, el('span', { class: 'key key-total', 'aria-hidden': 'true' }), t('bridgeTotal'))));

    // střediska (respektuje účet a období, ignoruje výběr střediska)
    const ccRows = rowsFor({ ignoreCc: true });
    const ccItems = COST_CENTERS.map((c, i) => {
      const x = totalsOf(ccRows.filter((r) => r.cc === i));
      const d = x.act - x.plan;
      return { id: i, label: ccName(i), value: d, display: signedMoney(d), tone: d > 0 ? 'bad' : 'good', extra: x.plan ? pct(d / x.plan, 1) : '', extraTone: tone(d) };
    }).sort((a, b) => b.value - a.value);
    const ccPanel = panel(
      { title: t('byCenter'), note: t('byCenterNote') },
      barList({ items: ccItems, selected: state.cc, onSelect: (id) => set({ cc: state.cc === id ? null : id }), ariaLabel: t('byCenter'), diverging: true, fk: 'cc' })
    );

    // měsíční odchylky (vždy celý rok, respektuje účet a středisko)
    const monthRows = rowsFor({ ignoreMonth: true });
    const monthly = Array.from({ length: FIN_MONTHS }, (_, m) => {
      const x = totalsOf(monthRows.filter((r) => r.m === m));
      return x.act - x.plan;
    });
    const colHost = el('div', { class: 'dv-cols', 'data-fk': 'cols' });
    const colPanel = panel({ title: t('monthly'), note: `${t('unitNote')} · ${t('monthlyNote')}` }, colHost);

    // největší odchylky + komentáře
    const cells = new Map();
    for (const r of rowsFor()) {
      const key = `${r.cc}-${r.a}`;
      const c = cells.get(key) || { cc: r.cc, a: r.a, plan: 0, act: 0 };
      c.plan += r.plan;
      c.act += r.act;
      cells.set(key, c);
    }
    const top = [...cells.values()].map((c) => ({ ...c, v: c.act - c.plan })).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 5);
    const topBody = el('tbody', {}, ...top.map((c) => {
      const comment = commentFor(c);
      return el('tr', {},
        el('th', { scope: 'row' }, `${ccName(c.cc)} · ${accName(c.a)}`),
        el('td', { class: `num is-${tone(c.v)}` }, `${c.v > 0 ? '▲' : '▼'} ${signedMoney(c.v)}`),
        el('td', { class: `fin-comment${comment.muted ? ' is-muted' : ''}` }, comment.text));
    }));
    const topPanel = panel(
      { title: t('top'), note: t('topNote'), cls: 'span-2' },
      el('div', { class: 'dv-table-wrap' }, el('table', { class: 'dv-matrix fin-top' },
        el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, t('colItem')), el('th', { scope: 'col', class: 'num' }, t('colVar')), el('th', { scope: 'col' }, t('colComment')))),
        topBody))
    );

    view.append(toolbar, el('div', { class: 'app-grid app-grid-fin' }, kpis, wfPanel, ccPanel, topPanel, colPanel));

    const unitM = ui().revenueUnit;
    charts.push(
      waterfall(wfHost, {
        steps,
        format: (x) => num(x, Math.abs(x) < 10 ? 2 : 1),
        tick: (x) => num(x, Math.abs(x) < 1 && x !== 0 ? 1 : 0),
        selected: state.acc,
        onSelect: (id) => set({ acc: state.acc === id ? null : id }),
        good: (x) => x <= 0,
        ariaLabel: t('bridgeLabel'),
        totalLabel: `${t('variance')} (${unitM})`,
        deltaLabel: `${t('variance')} (${unitM})`,
      }),
      columnChart(colHost, {
        labels: monthsShort().slice(0, FIN_MONTHS),
        longLabels: monthsLong().slice(0, FIN_MONTHS).map((m) => `${m} 2026`),
        values: monthly,
        format: (x) => signedMoney(x),
        tick: (x) => num(x, Math.abs(x) < 1 && x !== 0 ? 1 : 0),
        selected: state.period === 'month' ? state.month : null,
        onSelect: (m) => set({ month: m }),
        tone: (x, i) => (state.period === 'ytd' && i > state.month ? 'muted' : x > 0 ? 'bad' : 'good'),
        seriesName: t('variance'),
        ariaLabel: t('monthlyLabel'),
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
    if (state.acc !== null) chip(t('account'), accName(state.acc), () => set({ acc: null }));
    if (state.cc !== null) chip(t('center'), ccName(state.cc), () => set({ cc: null }));
    if (!chips.length) return el('p', { class: 'app-hint' }, t('noFilter'));
    const clear = el('button', { type: 'button', class: 'app-clear', 'data-fk': 'clear' }, t('clear'));
    clear.addEventListener('click', () => set({ acc: null, cc: null }));
    return el('div', { class: 'app-filters', role: 'group', 'aria-label': t('filters') }, ...chips, clear);
  }

  /* ---------- SQL ---------- */
  function renderSql(view) {
    const list = el('div', { class: 'dax-list', role: 'group', 'aria-label': t('sqlObjects') });
    for (const s of SQL) {
      const b = el('button', { type: 'button', class: 'dax-item', 'aria-pressed': String(state.sql === s.id), 'data-fk': `sql-${s.id}` }, el('span', { class: 'fx', 'aria-hidden': 'true' }, s.icon), L(s.name));
      b.addEventListener('click', () => set({ sql: s.id }));
      list.append(b);
    }
    const s = SQL.find((x) => x.id === state.sql) || SQL[0];
    view.append(
      el('p', { class: 'app-intro' }, t('sqlIntro')),
      el('div', { class: 'dax-layout' }, list, el('div', { class: 'dax-detail' }, codeBlock(L(s.code), 'sql'), el('h5', { class: 'dax-h' }, t('why')), el('p', { class: 'dax-why' }, L(s.why))))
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
    const context = [periodText(), state.acc !== null ? accName(state.acc) : null, state.cc !== null ? ccName(state.cc) : null].filter(Boolean).join(' · ');
    view.append(
      el('p', { class: 'app-intro' }, t('daxIntro')),
      el('div', { class: 'dax-layout' }, list, el('div', { class: 'dax-detail' },
        codeBlock(L(m.code), 'dax'),
        el('div', { class: 'dax-value' }, el('span', {}, t('current')), el('strong', {}, m.value()), el('small', {}, context)),
        el('h5', { class: 'dax-h' }, t('why')),
        el('p', { class: 'dax-why' }, L(m.why))))
    );
  }

  render();
  return () => {
    destroyCharts();
    host.replaceChildren();
  };
}

/* ---------- komentáře vlastníků rozpočtu (v praxi SharePoint seznam / Power Apps) ---------- */

// [od měsíce, do měsíce] = období, kterého se komentář týká (0 = leden)
const COMMENTS = {
  'IT-SLU': [{ m: [5, 11], cs: 'Od června nové licence a cloudové služby, rozpočet navýšíme v revizi.', en: 'New licences and cloud services since June; budget to be raised in the revision.' }],
  'PRV-ENE': [{ m: [1, 11], cs: 'Fixovaná cena energie od února – trvalá úspora.', en: 'Fixed energy price since February — a lasting saving.' }],
  'LOG-ENE': [{ m: [1, 11], cs: 'Nižší cena energie, sklady jedou v úsporném režimu.', en: 'Lower energy price; warehouses run in eco mode.' }],
  'MKT-SLU': [
    { m: [2, 3], cs: 'Kampaň přesunuta z března na duben – časový posun, ne úspora.', en: 'Campaign moved from March to April — timing, not a saving.' },
    { m: [8, 8], cs: 'Podzimní kampaň rozšířena o online formáty (schváleno).', en: 'Autumn campaign extended with online formats (approved).' },
  ],
  'LOG-MAT': [{ m: [0, 11], cs: 'Dražší obalový materiál, jednáme s novým dodavatelem.', en: 'Packaging got pricier; negotiating with a new supplier.' }],
  'HR-SLU': [{ m: [0, 11], cs: 'Nábor řešen interně, méně externích agentur.', en: 'Recruiting handled in-house, fewer external agencies.' }],
  'IT-ODP': [{ m: [0, 11], cs: 'Posun nákupu serverů – odpisy začnou později.', en: 'Server purchase postponed — depreciation starts later.' }],
  'OBC-PER': [{ m: [6, 11], cs: 'Od července dva noví obchodníci (schváleno vedením).', en: 'Two new sales reps since July (approved by management).' }],
  'PRV-MAT': [{ m: [0, 11], cs: 'Vyšší spotřeba náhradních dílů po revizi linky.', en: 'Higher spare-part usage after the line overhaul.' }],
};

/** Komentář k odchylce za zvolené období; malé odchylky komentář nepotřebují. */
function commentFor(c) {
  const [from, to] = state.period === 'ytd' ? [0, state.month] : [state.month, state.month];
  const hit = (COMMENTS[`${COST_CENTERS[c.cc].id}-${ACCOUNTS[c.a].id}`] || []).find((x) => x.m[0] <= to && x.m[1] >= from);
  if (hit) return { text: L(hit), muted: false };
  if (c.plan && Math.abs(c.v) / c.plan < 0.03) return { text: t('noNeed'), muted: true };
  return { text: t('noComment'), muted: true };
}

/* ---------- SQL ve skladu ---------- */

const SQL = [
  {
    id: 'view',
    icon: '▦',
    name: { cs: 'gold.v_naklady_plan_skutecnost', en: 'gold.v_cost_plan_actual' },
    code: {
      cs: `-- Gold vrstva: plán a skutečnost na stejné granularitě
CREATE OR ALTER VIEW gold.v_naklady_plan_skutecnost AS
WITH skutecnost AS (
    SELECT  d.mesic_id,
            hk.stredisko_id,
            u.skupina_id,
            SUM(hk.castka_czk) AS skutecnost_czk
    FROM    silver.hlavni_kniha AS hk
    JOIN    silver.ucet         AS u ON u.ucet_id = hk.ucet_id
    JOIN    gold.dim_datum      AS d ON d.datum   = hk.datum_uctovani
    WHERE   u.typ = 'N'                      -- jen nákladové účty
    GROUP BY d.mesic_id, hk.stredisko_id, u.skupina_id
)
SELECT  p.mesic_id,
        p.stredisko_id,
        p.skupina_id,
        p.plan_czk,
        COALESCE(s.skutecnost_czk, 0) AS skutecnost_czk
FROM    silver.rozpocet AS p
LEFT JOIN skutecnost   AS s
       ON  s.mesic_id     = p.mesic_id
       AND s.stredisko_id = p.stredisko_id
       AND s.skupina_id   = p.skupina_id
WHERE   p.verze = 'SCHVALENY';`,
      en: `-- Gold layer: plan and actuals at the same grain
CREATE OR ALTER VIEW gold.v_cost_plan_actual AS
WITH actuals AS (
    SELECT  d.month_id,
            gl.cost_center_id,
            a.account_group_id,
            SUM(gl.amount_czk) AS actual_czk
    FROM    silver.general_ledger AS gl
    JOIN    silver.account        AS a ON a.account_id = gl.account_id
    JOIN    gold.dim_date         AS d ON d.date       = gl.posting_date
    WHERE   a.type = 'E'                     -- expense accounts only
    GROUP BY d.month_id, gl.cost_center_id, a.account_group_id
)
SELECT  b.month_id,
        b.cost_center_id,
        b.account_group_id,
        b.budget_czk,
        COALESCE(x.actual_czk, 0) AS actual_czk
FROM    silver.budget AS b
LEFT JOIN actuals     AS x
       ON  x.month_id         = b.month_id
       AND x.cost_center_id   = b.cost_center_id
       AND x.account_group_id = b.account_group_id
WHERE   b.version = 'APPROVED';`,
    },
    why: {
      cs: 'Skutečnost se nejdřív agreguje na granularitu plánu (měsíc × středisko × skupina) a až pak se spojí. Bez toho by JOIN násobil řádky. Pohled je stejný v Azure SQL i ve Fabric Warehouse (T-SQL).',
      en: 'Actuals are first aggregated to the plan grain (month × cost center × group) and only then joined — otherwise the JOIN would multiply rows. The view runs the same in Azure SQL and Fabric Warehouse (T-SQL).',
    },
  },
  {
    id: 'merge',
    icon: '⇄',
    name: { cs: 'Inkrementální MERGE', en: 'Incremental MERGE' },
    code: {
      cs: `-- Silver vrstva: načtení jen nových a změněných dokladů
MERGE silver.hlavni_kniha AS cil
USING (
    SELECT  doklad_id, radek, datum_uctovani, ucet_id,
            UPPER(TRIM(stredisko)) AS stredisko_id,
            CAST(castka AS DECIMAL(18, 2)) AS castka_czk,
            zmeneno
    FROM    bronze.erp_doklady
    WHERE   zmeneno > @posledni_nacteni
) AS zdroj
ON  cil.doklad_id = zdroj.doklad_id
AND cil.radek     = zdroj.radek
WHEN MATCHED AND zdroj.zmeneno > cil.zmeneno THEN
    UPDATE SET castka_czk   = zdroj.castka_czk,
               ucet_id      = zdroj.ucet_id,
               stredisko_id = zdroj.stredisko_id,
               zmeneno      = zdroj.zmeneno
WHEN NOT MATCHED THEN
    INSERT (doklad_id, radek, datum_uctovani, ucet_id, stredisko_id, castka_czk, zmeneno)
    VALUES (zdroj.doklad_id, zdroj.radek, zdroj.datum_uctovani, zdroj.ucet_id,
            zdroj.stredisko_id, zdroj.castka_czk, zdroj.zmeneno);`,
      en: `-- Silver layer: load only new and changed documents
MERGE silver.general_ledger AS tgt
USING (
    SELECT  document_id, line_no, posting_date, account_id,
            UPPER(TRIM(cost_center)) AS cost_center_id,
            CAST(amount AS DECIMAL(18, 2)) AS amount_czk,
            modified_at
    FROM    bronze.erp_documents
    WHERE   modified_at > @last_load
) AS src
ON  tgt.document_id = src.document_id
AND tgt.line_no     = src.line_no
WHEN MATCHED AND src.modified_at > tgt.modified_at THEN
    UPDATE SET amount_czk     = src.amount_czk,
               account_id     = src.account_id,
               cost_center_id = src.cost_center_id,
               modified_at    = src.modified_at
WHEN NOT MATCHED THEN
    INSERT (document_id, line_no, posting_date, account_id, cost_center_id, amount_czk, modified_at)
    VALUES (src.document_id, src.line_no, src.posting_date, src.account_id,
            src.cost_center_id, src.amount_czk, src.modified_at);`,
    },
    why: {
      cs: 'Čištění (TRIM, UPPER, datové typy) proběhne jednou ve skladu, ne v každém reportu. Inkrementální načítání drží refresh krátký i při milionech dokladů. Spouští ho pipeline v Azure Data Factory nebo ve Fabric.',
      en: 'Cleaning (TRIM, UPPER, data types) happens once in the warehouse, not in every report. Incremental loads keep refreshes short even with millions of documents. It runs from an Azure Data Factory or Fabric pipeline.',
    },
  },
  {
    id: 'test',
    icon: '✓',
    name: { cs: 'Kontrola kvality dat', en: 'Data quality check' },
    code: {
      cs: `-- Test po každém načtení: sedí součty na zdrojový systém?
SELECT  d.mesic_id,
        SUM(hk.castka_czk)                AS sklad_czk,
        MAX(k.kontrolni_soucet_czk)       AS erp_czk,
        SUM(hk.castka_czk)
          - MAX(k.kontrolni_soucet_czk)   AS rozdil_czk
FROM    silver.hlavni_kniha   AS hk
JOIN    gold.dim_datum        AS d ON d.datum = hk.datum_uctovani
JOIN    bronze.erp_kontrola   AS k ON k.mesic_id = d.mesic_id
GROUP BY d.mesic_id
HAVING  ABS(SUM(hk.castka_czk) - MAX(k.kontrolni_soucet_czk)) > 1;
-- prázdný výsledek = OK, jinak pipeline zastaví publikaci reportu`,
      en: `-- Test after every load: do totals match the source system?
SELECT  d.month_id,
        SUM(gl.amount_czk)            AS warehouse_czk,
        MAX(c.control_total_czk)      AS erp_czk,
        SUM(gl.amount_czk)
          - MAX(c.control_total_czk)  AS difference_czk
FROM    silver.general_ledger AS gl
JOIN    gold.dim_date         AS d ON d.date = gl.posting_date
JOIN    bronze.erp_control    AS c ON c.month_id = d.month_id
GROUP BY d.month_id
HAVING  ABS(SUM(gl.amount_czk) - MAX(c.control_total_czk)) > 1;
-- empty result = OK, otherwise the pipeline stops publishing the report`,
    },
    why: {
      cs: 'Finanční report musí sedět na korunu. Automatická kontrola proti kontrolním součtům z ERP zastaví publikaci dřív, než špatné číslo uvidí vedení – nebo AI agent.',
      en: 'A finance report has to reconcile to the crown. An automated check against ERP control totals stops publishing before a wrong number reaches management — or an AI agent.',
    },
  },
];

/* ---------- DAX ---------- */

const MEASURES = [
  {
    id: 'var',
    name: { cs: 'Odchylka', en: 'Variance' },
    code: {
      cs: "Odchylka =\n[Skutečnost] - [Plán]\n\nOdchylka % =\nDIVIDE ( [Odchylka], [Plán] )",
      en: "Variance =\n[Actual] - [Plan]\n\nVariance % =\nDIVIDE ( [Variance], [Plan] )",
    },
    why: {
      cs: 'Kladná odchylka u nákladů je špatně, proto má vlastní formátování (červená + ▲). Znaménko i barvy jsou dané v modelu, ne ručně v každém vizuálu.',
      en: 'A positive cost variance is bad, so it has its own formatting (red + ▲). Sign and colours are defined in the model, not by hand in each visual.',
    },
    value: () => {
      const x = totalsOf(rowsFor());
      return signedMoney(x.act - x.plan);
    },
  },
  {
    id: 'ytd',
    name: { cs: 'Skutečnost YTD', en: 'Actual YTD' },
    code: {
      cs: "Skutečnost YTD =\nCALCULATE (\n    [Skutečnost],\n    DATESYTD ( 'Datum'[Datum] )\n)",
      en: "Actual YTD =\nCALCULATE (\n    [Actual],\n    DATESYTD ( 'Date'[Date] )\n)",
    },
    why: {
      cs: 'Kumulace od začátku roku nad vlastní datumovou tabulkou. Stejná míra funguje pro měsíc, kvartál i rok podle toho, co je ve vizuálu.',
      en: 'Year-to-date accumulation over a custom date table. The same measure works for a month, quarter or year depending on the visual.',
    },
    value: () => {
      const rows = financeData().filter((r) => r.m <= state.month && (state.acc === null || r.a === state.acc) && (state.cc === null || r.cc === state.cc));
      return money(totalsOf(rows).act);
    },
  },
  {
    id: 'fc',
    name: { cs: 'Odhad za rok', en: 'Full-year forecast' },
    code: {
      cs: "Odhad za rok =\nVAR _posledni = MAX ( 'Skutečnost'[Datum] )\nVAR _skutecnost = CALCULATE ( [Skutečnost], DATESYTD ( 'Datum'[Datum] ) )\nVAR _zbytekPlanu =\n    CALCULATE (\n        [Plán],\n        'Datum'[Datum] > _posledni,\n        'Datum'[Rok] = YEAR ( _posledni )\n    )\nRETURN\n    _skutecnost + _zbytekPlanu",
      en: "Full-year forecast =\nVAR _last = MAX ( 'Actuals'[Date] )\nVAR _actual = CALCULATE ( [Actual], DATESYTD ( 'Date'[Date] ) )\nVAR _remainingPlan =\n    CALCULATE (\n        [Plan],\n        'Date'[Date] > _last,\n        'Date'[Year] = YEAR ( _last )\n    )\nRETURN\n    _actual + _remainingPlan",
    },
    why: {
      cs: 'Transparentní odhad: skutečnost do posledního uzavřeného měsíce + zbytek plánu. Každý ho umí vysvětlit – žádná „černá skříňka“.',
      en: 'A transparent forecast: actuals up to the last closed month plus the remaining plan. Anyone can explain it — no black box.',
    },
    value: () => money(forecast().fc),
  },
  {
    id: 'status',
    name: { cs: 'Stav odchylky', en: 'Variance status' },
    code: {
      cs: 'Stav odchylky =\nVAR _p = [Odchylka %]\nRETURN\n    SWITCH (\n        TRUE (),\n        ISBLANK ( _p ), BLANK (),\n        ABS ( _p ) <= 0.01, "● v toleranci",\n        _p > 0, "▲ nad plánem",\n        "▼ pod plánem"\n    )',
      en: 'Variance status =\nVAR _p = [Variance %]\nRETURN\n    SWITCH (\n        TRUE (),\n        ISBLANK ( _p ), BLANK (),\n        ABS ( _p ) <= 0.01, "● within tolerance",\n        _p > 0, "▲ over plan",\n        "▼ under plan"\n    )',
    },
    why: {
      cs: 'Stav je vždy text + symbol, nikdy jen barva – čitelné pro barvoslepé i při tisku. Tolerance ±1 % je jedno číslo v modelu, ne v každém vizuálu.',
      en: 'Status is always text + symbol, never colour alone — readable for colour-blind users and in print. The ±1% tolerance is one number in the model, not in every visual.',
    },
    value: () => {
      const x = totalsOf(rowsFor());
      const p = x.plan ? (x.act - x.plan) / x.plan : 0;
      return Math.abs(p) <= 0.01 ? `● ${t('statusOk')}` : p > 0 ? `▲ ${t('statusOver')} (${pct(p, 1)})` : `▼ ${t('statusUnder')} (${pct(p, 1)})`;
    },
  },
];
