// Prohlížeč reportu ve stylu Power BI (případně Qlik Sense): celá obrazovka, stránky, slicery,
// panel Filtry, křížový výběr, režim fokusu, zobrazení jako tabulka a panel „Jak je to postavené“.
//
// Použití: mountViewer(host, definiceReportu, { onClose }) → { destroy(), handleEscape() }
// Popis definice reportu je v assets/js/pbi/README.md.

import { el } from '../util.js';
import { getLang, L, date, clamp, shiftL, tint, bestInk, luminance } from './core.js';
import { createEngine } from './engine.js';
import { CHARTS, toTable, setChartUi } from './charts.js';
import { matrix, matrixTable } from './tables.js';
import { slicer, filterCard, valueLabel, fieldLabel } from './slicers.js';
import { renderBlocks } from './about.js';
import { pIcon } from './icons.js';

const TXT = {
  cs: {
    close: 'Zavřít report',
    reports: 'Reporty',
    reset: 'Obnovit výchozí',
    resetLong: 'Obnovit výchozí filtry',
    about: 'Jak je to postavené',
    aboutShort: 'Jak to funguje',
    filters: 'Filtry',
    filtersPage: 'Filtry na této stránce',
    filtersAll: 'Filtry na všech stránkách',
    filtersHint: 'Slicery na stránce filtrují všechny stránky reportu.',
    collapse: 'Sbalit',
    expand: 'Rozbalit',
    collapsePane: 'Sbalit panel Filtry',
    expandPane: 'Rozbalit panel Filtry',
    sample: 'Ukázka · fiktivní firma',
    sampleLong: 'Fiktivní firma a ilustrační data. Nejde o skutečnou společnost ani o skutečná čísla.',
    asOf: 'Data k',
    focus: 'Režim fokusu',
    backToReport: 'Zpět na report',
    more: 'Další možnosti',
    showTable: 'Zobrazit jako tabulku',
    hideTable: 'Skrýt tabulku',
    noData: 'Pro vybrané filtry nejsou žádná data',
    share: 'Podíl',
    ofFirst: 'z prvního kroku',
    ofPrev: 'z předchozího kroku',
    total: 'Celkem',
    search: 'Hledat',
    selectAll: 'Vybrat vše',
    all: 'Vše',
    multiple: 'Více výběrů',
    clearSel: 'Vymazat výběry',
    clearFilter: 'Vymazat filtr',
    is: 'je',
    basicFilter: 'Základní filtrování',
    noMatch: 'Nic nenalezeno',
    from: 'Od',
    to: 'Do',
    pages: 'Stránky reportu',
    pageOf: (i, n) => `Stránka ${i} z ${n}`,
    crossFilter: 'Křížový filtr',
    clearCross: 'Zrušit křížový filtr',
    markHint: 'Šipkami vyberte prvek, Enter filtruje ostatní vizuály, Esc výběr zruší.',
    fact: 'Faktová tabulka',
    dim: 'Dimenze',
    virtual: 'Virtuální vztah',
    model: 'Datový model',
    liveHint: 'Hodnota podle aktuálních filtrů v reportu',
    tableOf: 'Data vizuálu',
    states: { selected: 'Vybráno', possible: 'Možné', alternative: 'Alternativní', excluded: 'Vyloučené', selexcl: 'Vybráno, ale vyloučeno jiným výběrem' },
    selections: 'Výběry',
    noSelections: 'Žádné výběry',
    clearAll: 'Vymazat všechny výběry',
    sheet: 'List',
    prevSheet: 'Předchozí list',
    nextSheet: 'Další list',
    loading: 'Načítám report…',
    toDark: 'Přepnout na tmavý režim',
    toLight: 'Přepnout na světlý režim',
  },
  en: {
    close: 'Close report',
    reports: 'Reports',
    reset: 'Reset',
    resetLong: 'Reset to default filters',
    about: 'How it’s built',
    aboutShort: 'How it works',
    filters: 'Filters',
    filtersPage: 'Filters on this page',
    filtersAll: 'Filters on all pages',
    filtersHint: 'Slicers on the page filter every page of the report.',
    collapse: 'Collapse',
    expand: 'Expand',
    collapsePane: 'Collapse the Filters pane',
    expandPane: 'Expand the Filters pane',
    sample: 'Sample · fictional company',
    sampleLong: 'A fictional company with illustrative data. Not a real business and not real figures.',
    asOf: 'Data as of',
    focus: 'Focus mode',
    backToReport: 'Back to report',
    more: 'More options',
    showTable: 'Show as a table',
    hideTable: 'Hide table',
    noData: 'No data for the selected filters',
    share: 'Share',
    ofFirst: 'of the first step',
    ofPrev: 'of the previous step',
    total: 'Total',
    search: 'Search',
    selectAll: 'Select all',
    all: 'All',
    multiple: 'Multiple selections',
    clearSel: 'Clear selections',
    clearFilter: 'Clear filter',
    is: 'is',
    basicFilter: 'Basic filtering',
    noMatch: 'No matches',
    from: 'From',
    to: 'To',
    pages: 'Report pages',
    pageOf: (i, n) => `Page ${i} of ${n}`,
    crossFilter: 'Cross-filter',
    clearCross: 'Clear the cross-filter',
    markHint: 'Use the arrow keys to pick an item, Enter filters the other visuals, Esc clears it.',
    fact: 'Fact table',
    dim: 'Dimension',
    virtual: 'Virtual relationship',
    model: 'Data model',
    liveHint: 'Value for the current report filters',
    tableOf: 'Visual data',
    states: { selected: 'Selected', possible: 'Possible', alternative: 'Alternative', excluded: 'Excluded', selexcl: 'Selected but excluded by another selection' },
    selections: 'Selections',
    noSelections: 'No selections',
    clearAll: 'Clear all selections',
    sheet: 'Sheet',
    prevSheet: 'Previous sheet',
    nextSheet: 'Next sheet',
    loading: 'Loading the report…',
    toDark: 'Switch to dark mode',
    toLight: 'Switch to light mode',
  },
};

const DEFAULT_THEME = {
  primary: '#118dff',
  accent: '#e66c37',
  canvas: '#f3f3f3',
  header: { bg: '#ffffff', fg: '#252423', sub: '#605e5c' },
  data: ['#118dff', '#12239e', '#e66c37', '#6b007b', '#e044a7', '#744ec2'],
  good: '#107c41',
  bad: '#c4314b',
  neutral: '#8a8886',
  py: '#a19f9d',
  plan: '#252423',
};

// neutrální barvy pro grafy (v CSS jim odpovídají proměnné --pv-*)
const UI = {
  light: { ink: '#252423', ink2: '#605e5c', ink3: '#8a8886', label: '#3b3a39', grid: '#e8e8e8', zero: '#c8c6c4', ref: '#8a8886', track: '#edebe9', empty: '#f3f2f1', muted: '#a19f9d', surface: '#ffffff', surface2: '#fafafa' },
  dark: { ink: '#ebe9e6', ink2: '#b6b3af', ink3: '#94918d', label: '#d4d1cd', grid: '#34363b', zero: '#5c5e63', ref: '#8f8c88', track: '#34363b', empty: '#2a2c31', muted: '#77746f' },
};

/** Vzhled webu (světlý / tmavý) – report se mu přizpůsobí. */
const siteMode = () => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

/**
 * Barvy reportu pro daný režim. Tmavý režim má vlastní kroky: report je může zadat v theme.dark
 * (ověřené validátorem palet proti tmavé ploše), jinak se odvodí v OKLCH – stejný odstín,
 * světlost posunutá tak, aby značky měly na tmavé ploše kontrast aspoň 3 : 1.
 */
function resolveTheme(base, mode) {
  if (mode !== 'dark') return { ...base, mode, ui: UI.light, onPrimary: '#ffffff' };
  const d = base.dark || {};
  const data = d.data || base.data.map((c) => shiftL(c, 0.62, 0.7));
  const primary = d.primary || (base.primary === base.data[0] ? data[0] : shiftL(base.primary, 0.62, 0.7));
  const lightHead = luminance(base.header.bg) > 0.3;
  const header = lightHead
    ? { bg: tint(base.primary, 0.23, 0.02), fg: UI.dark.ink, sub: UI.dark.ink2, accent: shiftL(base.header.accent || base.accent, 0.72, 0.8) }
    : { ...base.header };
  return {
    ...base,
    mode,
    primary,
    accent: d.accent || shiftL(base.accent, 0.66, 0.76),
    canvas: d.canvas || tint(base.primary, 0.19, 0.012),
    header: { ...header, ...(d.header || {}) },
    data,
    good: d.good || shiftL(base.good, 0.7, 0.76),
    bad: d.bad || shiftL(base.bad, 0.66, 0.72),
    neutral: d.neutral || UI.dark.ref,
    py: d.py || shiftL(base.py, 0.55, 0.58),
    plan: d.plan || shiftL(base.plan, 0.84, 0.88),
    ui: { ...UI.dark, surface: d.surface || tint(base.primary, 0.255, 0.008), surface2: tint(base.primary, 0.225, 0.008) },
    onPrimary: bestInk(primary),
  };
}

/** Přepne vzhled celého webu; když web neposlouchá (samostatná stránka), nastaví ho sám. */
function requestSiteMode(mode) {
  const ev = new CustomEvent('themerequest', { detail: { theme: mode }, cancelable: true });
  document.dispatchEvent(ev);
  if (ev.defaultPrevented) return;
  document.documentElement.setAttribute('data-theme', mode);
  try { localStorage.setItem('theme', mode); } catch (e) { /* soukromé okno */ }
  document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: mode } }));
}

// výchozí výšky vizuálů v úzkém (mobilním) rozvržení
const STACK_H = { card: 118, slicer: 74, line: 250, column: 250, bar: 260, donut: 240, map: 270, waterfall: 260, gauge: 190, funnel: 230, scatter: 280, matrix: 380, table: 380, text: 0, custom: 320 };
const HALF = new Set(['card', 'slicer', 'gauge']);

/** Zachová fokus klávesnice po překreslení (prvky mají atribut data-fk). */
function keepFocus(root, render) {
  const active = document.activeElement;
  const key = active && root.contains(active) ? active.getAttribute('data-fk') : null;
  render();
  if (key) {
    const next = root.querySelector(`[data-fk="${CSS.escape(key)}"]`);
    if (next && next !== document.activeElement) next.focus({ preventScroll: true });
  }
}

export function mountViewer(host, def, { onClose } = {}) {
  const engine = createEngine(def);
  const baseTheme = { ...DEFAULT_THEME, ...(def.theme || {}), header: { ...DEFAULT_THEME.header, ...((def.theme && def.theme.header) || {}) } };
  // jeden objekt po celou dobu: vizuály si ho berou z kontextu, při přepnutí režimu se jen přepíše obsah
  const theme = {};
  let mode = '';
  const qlik = def.skin === 'qlik';
  const t = () => TXT[getLang()];
  const wideScreen = () => window.innerWidth >= 1180;

  const state = {
    side: !qlik && wideScreen() ? 'filters' : null, // 'filters' | id vlastního panelu | null
    focus: null, // { id, table }
    drawer: false,
    drawerTab: 0,
    openCards: new Set(),
    mode: '',
  };
  const stores = new Map();
  const storeFor = (id) => {
    if (!stores.has(id)) stores.set(id, {});
    return stores.get(id);
  };
  const cardStores = new Map();
  const cardStore = (key) => {
    if (!cardStores.has(key)) cardStores.set(key, {});
    return cardStores.get(key);
  };
  const lastOpts = new Map();
  let frames = new Map();
  let destroyed = false;

  /* ---------- kostra ---------- */
  const root = el('div', { class: `pv${qlik ? ' is-qlik' : ''}` });
  function applyMode(next) {
    mode = next;
    for (const k of Object.keys(theme)) delete theme[k];
    Object.assign(theme, resolveTheme(baseTheme, mode));
    const vars = {
      '--t-primary': theme.primary,
      '--t-on-primary': theme.onPrimary,
      '--t-accent': theme.accent,
      '--t-canvas': theme.canvas,
      '--t-head-bg': theme.header.bg,
      '--t-head-fg': theme.header.fg,
      '--t-head-sub': theme.header.sub || theme.header.fg,
      '--t-head-accent': theme.header.accent || theme.accent,
      '--t-good': theme.good,
      '--t-bad': theme.bad,
      '--pv-surface': mode === 'dark' ? theme.ui.surface : null,
      '--pv-surface-2': mode === 'dark' ? theme.ui.surface2 : null,
    };
    for (const [k, v] of Object.entries(vars)) {
      if (v) root.style.setProperty(k, v);
      else root.style.removeProperty(k);
    }
    root.classList.toggle('is-dark', mode === 'dark');
    setChartUi(theme.ui);
  }
  applyMode(siteMode());

  const bar = el('header', { class: 'pv-bar' });
  const selBar = el('div', { class: 'ql-selbar' });
  const canvasScroll = el('div', { class: 'pv-canvas' });
  const pageHead = el('div', { class: 'pv-head' });
  const grid = el('div', { class: 'pv-grid' });
  canvasScroll.append(pageHead, grid);
  const focusLayer = el('div', { class: 'pv-focus', hidden: true });
  const main = el('main', { class: 'pv-main' }, canvasScroll, focusLayer);
  const side = el('aside', { class: 'pv-side' });
  const scrim = el('div', { class: 'pv-scrim', hidden: true });
  const body = el('div', { class: 'pv-body' }, main, scrim, side);
  const tabs = el('nav', { class: 'pv-tabs' });
  const drawer = el('section', { class: 'pv-drawer', hidden: true, tabindex: '-1' });
  const drawerScrim = el('div', { class: 'pv-drawer-scrim', hidden: true });
  const layer = el('div', { class: 'pv-layer' });
  const tipEl = el('div', { class: 'pv-tip', role: 'tooltip', hidden: true });
  const live = el('p', { class: 'sr-only', 'aria-live': 'polite' });
  layer.append(tipEl);
  root.append(bar, ...(qlik ? [selBar] : []), body, tabs, drawerScrim, drawer, layer, live);
  if (def.css) root.append(el('style', {}, def.css));
  root.setAttribute('data-report', def.id || '');
  host.replaceChildren(root);

  /* ---------- tooltip ---------- */
  let tipTouch = false;
  const tip = {
    show(e, content) {
      if (!content) return;
      fillTip(content);
      tipTouch = e && e.pointerType === 'touch';
      tipEl.hidden = false;
      if (e && Number.isFinite(e.clientX)) tip.place(e.clientX, e.clientY);
    },
    move(e) {
      if (!tipEl.hidden && e.pointerType !== 'touch') tip.place(e.clientX, e.clientY);
    },
    hide(e) {
      if (e && e.pointerType === 'touch') return; // na dotyku zůstane do dalšího klepnutí
      tipEl.hidden = true;
    },
    showAt(rect, content) {
      fillTip(content);
      tipEl.hidden = false;
      tip.place(rect.left + rect.width / 2, rect.top + Math.min(rect.height / 2, 24));
    },
    place(x, y) {
      const w = tipEl.offsetWidth;
      const h = tipEl.offsetHeight;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let left = x + 14;
      let top = y + 16;
      if (left + w > vw - 8) left = Math.max(8, x - w - 14);
      if (top + h > vh - 8) top = Math.max(8, y - h - 12);
      tipEl.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    },
  };
  function fillTip(c) {
    const rows = (c.rows || []).map((r) =>
      el(
        'tr',
        {},
        el('td', {}, r.color ? el('span', { class: `pv-sw${r.dash && r.dash !== 'solid' ? ' is-dash' : ''}`, style: `--c:${r.color}` }) : null),
        el('td', { class: 'pv-tip-l' }, L(r.label)),
        el('td', { class: 'pv-tip-v' }, r.value)
      )
    );
    tipEl.replaceChildren(
      c.title ? el('p', { class: 'pv-tip-t' }, L(c.title)) : '',
      rows.length ? el('table', {}, el('tbody', {}, ...rows)) : '',
      c.foot ? el('p', { class: 'pv-tip-f' }, L(c.foot)) : ''
    );
  }

  /* ---------- vyskakovací seznam (rozbalovací slicer) ---------- */
  const pop = { id: null, box: null, build: null, anchorKey: null };
  const popover = {
    isOpen: (id) => pop.id === id,
    toggle(id, anchor, build) {
      if (pop.id === id) popover.close(true);
      else popover.open(id, anchor, build);
    },
    open(id, anchor, build) {
      popover.close(false);
      pop.id = id;
      pop.build = build;
      pop.anchorKey = anchor.getAttribute('data-fk');
      pop.box = el('div', { class: 'pv-pop', role: 'dialog', 'aria-label': anchor.getAttribute('aria-label') || '' });
      layer.append(pop.box);
      build(pop.box, popover.refresh);
      anchor.setAttribute('aria-expanded', 'true');
      const r = anchor.getBoundingClientRect();
      const vh = window.innerHeight;
      const below = vh - r.bottom - 12;
      const above = r.top - 12;
      const width = Math.max(r.width, 220);
      pop.box.style.width = `${Math.min(width, window.innerWidth - 16)}px`;
      pop.box.style.left = `${clamp(r.left, 8, window.innerWidth - Math.min(width, window.innerWidth - 16) - 8)}px`;
      if (below >= 220 || below >= above) {
        pop.box.style.top = `${r.bottom + 4}px`;
        pop.box.style.maxHeight = `${Math.max(160, Math.min(380, below))}px`;
      } else {
        pop.box.style.bottom = `${vh - r.top + 4}px`;
        pop.box.style.maxHeight = `${Math.max(160, Math.min(380, above))}px`;
      }
      const first = pop.box.querySelector('input, button');
      if (first) first.focus({ preventScroll: true });
    },
    refresh() {
      if (!pop.id) return;
      keepFocus(pop.box, () => {
        pop.box.replaceChildren();
        pop.build(pop.box, popover.refresh);
      });
    },
    close(returnFocus = true) {
      if (!pop.id) return false;
      const key = pop.anchorKey;
      pop.box.remove();
      pop.id = null;
      pop.box = null;
      const anchor = key ? root.querySelector(`[data-fk="${CSS.escape(key)}"]`) : null;
      if (anchor) {
        anchor.setAttribute('aria-expanded', 'false');
        if (returnFocus) anchor.focus({ preventScroll: true });
      }
      return true;
    },
  };

  root.addEventListener('pointerdown', (e) => {
    if (pop.id && !pop.box.contains(e.target) && !(pop.anchorKey && e.target.closest(`[data-fk="${CSS.escape(pop.anchorKey)}"]`))) popover.close(false);
    if (tipTouch && !e.target.closest('.pc-mark')) {
      tipEl.hidden = true;
      tipTouch = false;
    }
  });

  /* ---------- interakce ---------- */
  function interact(v, field, key) {
    if (!field) return;
    if (qlik || def.interaction === 'filter') engine.toggleValue(field, key, { multi: true });
    else engine.select(v.id, field, key);
  }

  function announce(text) {
    live.textContent = '';
    requestAnimationFrame(() => {
      live.textContent = text;
    });
  }

  /* ---------- lišta ---------- */
  function renderBar() {
    const u = t();
    const page = currentPage();
    if (qlik) {
      const pages = def.pages;
      const i = pages.indexOf(page);
      const nav = (dir) => {
        const next = pages[i + dir];
        if (next) engine.setPage(next.id);
      };
      const prev = el('button', { type: 'button', class: 'pv-icon-btn', 'aria-label': u.prevSheet, title: u.prevSheet, disabled: i === 0, 'data-fk': 'q-prev' }, pIcon('chevron-left'));
      const next = el('button', { type: 'button', class: 'pv-icon-btn', 'aria-label': u.nextSheet, title: u.nextSheet, disabled: i === pages.length - 1, 'data-fk': 'q-next' }, pIcon('chevron-right'));
      prev.addEventListener('click', () => nav(-1));
      next.addEventListener('click', () => nav(1));
      bar.replaceChildren(
        el(
          'div',
          { class: 'pv-bar-l' },
          el('span', { class: 'ql-app-i', 'aria-hidden': 'true' }, pIcon('report')),
          el('div', { class: 'pv-crumbs' }, el('span', { class: 'pv-crumb is-co' }, L(def.company.name)), pIcon('chevron-right', 'pv-crumb-sep'), el('h2', { class: 'pv-title', id: 'rdTitle' }, L(def.title))),
          el('span', { class: 'pv-badge', title: u.sampleLong }, u.sample)
        ),
        el(
          'div',
          { class: 'pv-bar-r' },
          el('div', { class: 'ql-sheetnav' }, prev, el('span', { class: 'ql-sheet-n' }, `${u.sheet} ${i + 1}/${pages.length}`), next),
          barButton('about', 'info', u.about, u.aboutShort, openDrawer),
          modeButton(),
          closeButton()
        )
      );
      renderSelBar();
      return;
    }
    const resetBtn = barButton('reset', 'reset', u.resetLong, u.reset, () => {
      engine.reset();
      announce(u.resetLong);
    });
    resetBtn.disabled = engine.isDefault();
    const filtersBtn = barButton('filters', 'filter', u.filters, u.filters, () => toggleSide('filters'));
    filtersBtn.classList.add('pv-only-narrow');
    filtersBtn.setAttribute('aria-pressed', String(state.side === 'filters'));
    const n = activeFilterCount();
    if (n) filtersBtn.append(el('span', { class: 'pv-count' }, String(n)));
    const extra = (def.panes || []).map((p) => {
      const b = barButton(`pane-${p.id}`, p.icon || 'spark', L(p.title), L(p.short || p.title), () => toggleSide(p.id));
      b.setAttribute('aria-pressed', String(state.side === p.id));
      b.classList.add('is-pane');
      return b;
    });
    bar.replaceChildren(
      el(
        'div',
        { class: 'pv-bar-l' },
        el('span', { class: 'pv-app-i', 'aria-hidden': 'true' }, pIcon('report')),
        el(
          'div',
          { class: 'pv-crumbs' },
          el('span', { class: 'pv-crumb is-muted' }, u.reports),
          pIcon('chevron-right', 'pv-crumb-sep'),
          el('span', { class: 'pv-crumb is-co' }, L(def.company.name)),
          pIcon('chevron-right', 'pv-crumb-sep'),
          el('h2', { class: 'pv-title', id: 'rdTitle' }, L(def.title))
        ),
        el('span', { class: 'pv-badge', title: u.sampleLong }, u.sample)
      ),
      el('div', { class: 'pv-bar-r' }, ...extra, resetBtn, barButton('about', 'info', u.about, u.aboutShort, openDrawer), filtersBtn, modeButton(), closeButton())
    );
  }

  function barButton(key, iconName, label, short, onClick) {
    const b = el('button', { type: 'button', class: 'pv-btn', 'data-fk': `bar-${key}`, 'aria-label': label, title: label }, pIcon(iconName), el('span', { class: 'pv-btn-t' }, short));
    b.addEventListener('click', onClick);
    return b;
  }

  function modeButton() {
    const u = t();
    const label = mode === 'dark' ? u.toLight : u.toDark;
    const b = el('button', { type: 'button', class: 'pv-icon-btn pv-mode', 'data-fk': 'bar-mode', 'aria-label': label, title: label }, pIcon(mode === 'dark' ? 'sun' : 'moon'));
    b.addEventListener('click', () => requestSiteMode(mode === 'dark' ? 'light' : 'dark'));
    return b;
  }

  function closeButton() {
    const u = t();
    const b = el('button', { type: 'button', class: 'pv-close', 'data-fk': 'bar-close', 'aria-label': u.close, title: u.close }, pIcon('close'));
    b.addEventListener('click', () => onClose && onClose());
    return b;
  }

  function activeFilterCount() {
    let n = 0;
    for (const spec of filterSpecs()) {
      const f = engine.getFilter(spec.field, spec.page);
      if (f && ((f.values && f.values.size) || f.range)) n++;
    }
    return n;
  }

  /* ---------- Qlik: lišta výběrů ---------- */
  function renderSelBar() {
    if (!qlik) return;
    const u = t();
    const chips = [];
    const seen = new Set();
    for (const p of [null, engine.page]) {
      for (const field of Object.keys(engine.fieldDefs)) {
        const f = engine.getFilter(field, p);
        if (!f || seen.has(`${p}:${field}`)) continue;
        seen.add(`${p}:${field}`);
        let text = '';
        if (f.values && f.values.size) {
          const labels = [...f.values].map((v) => valueLabel(engine, field, v));
          text = labels.length > 2 ? `${labels.length} z ${engine.fieldValues(field).length}` : labels.join(', ');
          if (getLang() === 'en' && labels.length > 2) text = `${labels.length} of ${engine.fieldValues(field).length}`;
        } else if (f.range) text = `${f.range[0]} – ${f.range[1]}`;
        else continue;
        const x = el('button', { type: 'button', class: 'ql-chip-x', 'aria-label': `${u.clearFilter}: ${fieldLabel(engine, field)}`, 'data-fk': `chip-${field}` }, pIcon('close'));
        x.addEventListener('click', () => (f.range ? engine.setRange(field, null, { page: p }) : engine.setValues(field, null, { page: p })));
        chips.push(el('div', { class: 'ql-chip' }, el('span', { class: 'ql-chip-f' }, fieldLabel(engine, field)), el('span', { class: 'ql-chip-v' }, text), el('span', { class: 'ql-chip-bar', 'aria-hidden': 'true' }), x));
      }
    }
    const clear = el('button', { type: 'button', class: 'pv-icon-btn', 'aria-label': u.clearAll, title: u.clearAll, disabled: !chips.length, 'data-fk': 'q-clear' }, pIcon('clear'));
    clear.addEventListener('click', () => engine.clearAll());
    selBar.replaceChildren(
      el('span', { class: 'ql-sel-l' }, u.selections),
      clear,
      chips.length ? el('div', { class: 'ql-chips' }, ...chips) : el('span', { class: 'ql-none' }, u.noSelections)
    );
  }

  /* ---------- záhlaví stránky (pás s názvem firmy) ---------- */
  function renderHead() {
    const u = t();
    const page = currentPage();
    const right = el('div', { class: 'pv-head-r' });
    const sel = engine.selection();
    if (sel && !qlik) {
      const label = `${fieldLabel(engine, sel.field)}: ${valueLabel(engine, sel.field, sel.value)}`;
      const chip = el('button', { type: 'button', class: 'pv-xchip', 'data-fk': 'xchip', 'aria-label': `${u.clearCross} (${label})`, title: u.clearCross }, el('span', { class: 'pv-xchip-l' }, u.crossFilter), el('span', {}, label), pIcon('close'));
      chip.addEventListener('click', () => engine.clearSelection());
      right.append(chip);
    }
    if (def.asOf) right.append(el('span', { class: 'pv-asof' }, `${u.asOf} ${date(def.asOf)}`));
    right.append(el('span', { class: 'pv-sample-pill', title: u.sampleLong }, u.sample));
    pageHead.replaceChildren(
      el(
        'div',
        { class: 'pv-co' },
        el('p', { class: 'pv-co-name' }, L(def.company.name), def.company.tag ? el('span', { class: 'pv-co-tag' }, L(def.company.tag)) : null),
        el('p', { class: 'pv-co-sub' }, `${L(def.title)} · ${L(page.title)}`)
      ),
      right
    );
  }

  /* ---------- záložky stránek ---------- */
  function renderTabs() {
    const u = t();
    if (qlik) {
      tabs.hidden = true;
      return;
    }
    const list = el('div', { class: 'pv-tablist', role: 'tablist', 'aria-label': u.pages });
    def.pages.forEach((p, i) => {
      const on = p.id === engine.page;
      const b = el('button', { type: 'button', role: 'tab', class: 'pv-tab', 'aria-selected': String(on), tabindex: on ? '0' : '-1', 'data-fk': `tab-${p.id}` }, L(p.title));
      b.addEventListener('click', () => engine.setPage(p.id));
      b.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const next = def.pages[(i + (e.key === 'ArrowRight' ? 1 : def.pages.length - 1)) % def.pages.length];
        engine.setPage(next.id);
        requestAnimationFrame(() => {
          const nb = tabs.querySelector(`[data-fk="tab-${CSS.escape(next.id)}"]`);
          if (nb) nb.focus();
        });
      });
      list.append(b);
    });
    const idx = def.pages.findIndex((p) => p.id === engine.page);
    tabs.replaceChildren(list, el('span', { class: 'pv-pageof' }, u.pageOf(idx + 1, def.pages.length)));
  }

  /* ---------- panel vpravo (Filtry nebo vlastní panel) ---------- */
  function filterSpecs() {
    const page = currentPage();
    return [
      ...(page.filters || []).map((f) => ({ ...(typeof f === 'string' ? { field: f } : f), page: page.id })),
      ...(def.filters || []).map((f) => ({ ...(typeof f === 'string' ? { field: f } : f), page: null })),
    ];
  }

  function toggleSide(id) {
    state.side = state.side === id ? null : id;
    renderSide();
    renderBar();
    afterLayoutChange();
  }

  function renderSide() {
    const u = t();
    const narrow = !wideScreen();
    root.classList.toggle('is-narrow', narrow);
    const open = state.side !== null;
    side.classList.toggle('is-open', open);
    side.classList.toggle('is-collapsed', !open && !qlik);
    scrim.hidden = !(narrow && open);
    if (qlik && !open) {
      side.replaceChildren();
      side.hidden = true;
      return;
    }
    side.hidden = false;
    if (!open) {
      // sbalený panel Filtry: úzký svislý pruh jako v Power BI
      const b = el('button', { type: 'button', class: 'pv-side-strip', 'aria-label': u.expandPane, title: u.expandPane, 'data-fk': 'side-expand' }, pIcon('chevrons-left'), el('span', { class: 'pv-strip-t' }, u.filters));
      const n = activeFilterCount();
      if (n) b.append(el('span', { class: 'pv-count' }, String(n)));
      b.addEventListener('click', () => toggleSide('filters'));
      side.replaceChildren(b);
      return;
    }
    if (state.side !== 'filters') {
      const p = (def.panes || []).find((x) => x.id === state.side);
      if (!p) {
        state.side = null;
        renderSide();
        return;
      }
      const close = el('button', { type: 'button', class: 'pv-icon-btn', 'aria-label': u.close, title: u.close, 'data-fk': 'side-close' }, pIcon('close'));
      close.addEventListener('click', () => toggleSide(p.id));
      const box = el('div', { class: 'pv-side-body is-pane' });
      side.replaceChildren(el('div', { class: 'pv-side-head' }, el('h3', {}, L(p.title)), close), box);
      p.render(box, paneCtx());
      return;
    }
    renderPane();
  }

  function paneCtx() {
    return { engine, theme, t: t(), lang: getLang(), store: storeFor('__pane'), rerender: renderSide, announce };
  }

  function renderPane() {
    if (state.side !== 'filters') {
      if (!state.side) renderSide();
      return;
    }
    const u = t();
    keepFocus(side, () => {
      const collapse = el('button', { type: 'button', class: 'pv-icon-btn', 'aria-label': u.collapsePane, title: u.collapsePane, 'data-fk': 'side-collapse' }, pIcon('chevrons-right'));
      collapse.addEventListener('click', () => toggleSide('filters'));
      const specs = filterSpecs();
      const ctx = { engine, t: u, openCards: state.openCards, cardStore, renderPane, mainTable: def.mainTable };
      const section = (title, list) =>
        list.length ? el('div', { class: 'pf-section' }, el('h4', { class: 'pf-h' }, title), ...list.map((s) => filterCard(s, ctx))) : null;
      side.replaceChildren(
        el('div', { class: 'pv-side-head' }, el('h3', {}, u.filters), collapse),
        el(
          'div',
          { class: 'pv-side-body' },
          section(u.filtersPage, specs.filter((s) => s.page)),
          section(u.filtersAll, specs.filter((s) => !s.page)),
          def.filtersNote ? el('p', { class: 'pf-note' }, L(def.filtersNote)) : el('p', { class: 'pf-note' }, u.filtersHint)
        )
      );
    });
  }

  scrim.addEventListener('click', () => {
    state.side = null;
    renderSide();
    renderBar();
  });

  /* ---------- stránka a vizuály ---------- */
  const currentPage = () => def.pages.find((p) => p.id === engine.page) || def.pages[0];

  function layoutMode() {
    return canvasScroll.clientWidth < 720 ? 'stack' : 'grid';
  }

  function applyRows() {
    const page = currentPage();
    if (state.mode !== 'grid') return;
    const rows = Math.max(...page.visuals.map((v) => v.at[1] + v.at[3]));
    const cs = getComputedStyle(canvasScroll);
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const gap = 10;
    const avail = canvasScroll.clientHeight - pageHead.offsetHeight - pad - 12;
    const rh = clamp((avail - gap * (rows - 1)) / rows, page.minRow || 50, page.maxRow || 128);
    grid.style.setProperty('--rh', `${rh.toFixed(1)}px`);
  }

  function frameFor(v) {
    const u = t();
    const isSlicer = v.kind === 'slicer';
    const f = el('section', { class: `pv-visual pv-k-${v.kind}${v.bare ? ' is-bare' : ''}`, 'data-vid': v.id });
    if (state.mode === 'grid') {
      const [x, y, w, h] = v.at;
      f.style.gridColumn = `${x + 1} / span ${w}`;
      f.style.gridRow = `${y + 1} / span ${h}`;
    } else {
      const half = v.half ?? HALF.has(v.kind);
      f.style.gridColumn = half ? 'span 1' : '1 / -1';
      const hgt = v.mh ?? STACK_H[v.kind] ?? 260;
      if (hgt) f.style.height = `${hgt}px`;
      else f.classList.add('is-auto');
    }
    if (!isSlicer && !v.bare) {
      const actions = el('div', { class: 'pv-vactions' });
      let switcher = null;
      if (v.switch) {
        // přepínač míry ve vizuálu (jako parametr polí v Power BI)
        const store = storeFor(v.id);
        const cur = store.sw ?? v.switch.default ?? v.switch.options[0].id;
        switcher = el('div', { class: 'pv-switch', role: 'group', 'aria-label': L(v.switch.label || v.title) });
        for (const opt of v.switch.options) {
          const b = el('button', { type: 'button', class: 'pv-sw-btn', 'aria-pressed': String(opt.id === cur), 'data-fk': `${v.id}-sw-${opt.id}` }, L(opt.label));
          b.addEventListener('click', () => {
            store.sw = opt.id;
            switcher.querySelectorAll('.pv-sw-btn').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            keepFocus(root, () => {
              renderVisual(f, v);
              if (state.focus && state.focus.id === v.id) renderFocus();
            });
          });
          switcher.append(b);
        }
      }
      if (v.kind !== 'text') {
        const focusBtn = el('button', { type: 'button', class: 'pv-vbtn', 'aria-label': `${u.focus}: ${L(v.title)}`, title: u.focus, 'data-fk': `${v.id}-focus` }, pIcon('focus'));
        focusBtn.addEventListener('click', () => openFocus(v.id, false));
        const tableBtn = el('button', { type: 'button', class: 'pv-vbtn', 'aria-label': `${u.showTable}: ${L(v.title)}`, title: u.showTable, 'data-fk': `${v.id}-table` }, pIcon('table'));
        tableBtn.addEventListener('click', () => openFocus(v.id, true));
        actions.append(tableBtn, focusBtn);
      }
      f.setAttribute('aria-labelledby', `vt-${v.id}`);
      f.append(
        el(
          'header',
          { class: 'pv-vh' },
          el('div', { class: 'pv-vt' }, el('h3', { id: `vt-${v.id}` }, L(v.title)), v.subtitle ? el('p', { class: 'pv-vs' }, L(v.subtitle)) : null),
          el('div', { class: 'pv-vh-r' }, switcher, actions)
        )
      );
    } else f.setAttribute('aria-label', L(v.title) || fieldLabel(engine, v.field || ''));
    f.append(el('div', { class: 'pv-vb' }));
    return f;
  }

  function renderPage() {
    popover.close(false);
    tip.hide();
    state.mode = layoutMode();
    grid.className = `pv-grid is-${state.mode}`;
    root.classList.toggle('is-stack', state.mode === 'stack');
    frames = new Map();
    const page = currentPage();
    const list = state.mode === 'stack' ? page.visuals.slice().sort((a, b) => (a.order ?? a.at[1] * 100 + a.at[0]) - (b.order ?? b.at[1] * 100 + b.at[0])) : page.visuals;
    grid.replaceChildren(...list.map((v) => {
      const f = frameFor(v);
      frames.set(v.id, { f, v });
      return f;
    }));
    renderHead();
    applyRows();
    for (const { f, v } of frames.values()) renderVisual(f, v);
    canvasScroll.scrollTop = 0;
  }

  function refreshVisuals() {
    keepFocus(root, () => {
      renderHead();
      for (const { f, v } of frames.values()) renderVisual(f, v);
      if (state.focus) renderFocus();
    });
  }

  function chartCtx(v, frame, opts) {
    const q = engine.query(v.id);
    return {
      id: `${opts.prefix || ''}${v.id}`,
      engine,
      theme,
      t: t(),
      tip,
      popover,
      marks: [],
      mainTable: def.mainTable,
      store: storeFor(v.id),
      select: (field, key) => interact(v, field, key),
      selectedKey: (field) => (qlik ? null : q.selected(field)),
      rerender: () => keepFocus(root, () => renderVisual(frame, v, opts)),
      q,
    };
  }

  /** Vykreslí obsah vizuálu do nového prvku (staré posluchače událostí zmizí s ním). */
  function renderVisual(frame, v, opts = {}) {
    const old = frame.querySelector(':scope > .pv-vb');
    const bodyEl = el('div', { class: 'pv-vb' });
    if (old) old.replaceWith(bodyEl);
    else frame.append(bodyEl);
    const ctx = chartCtx(v, frame, opts);
    if (v.kind === 'slicer') {
      slicer(bodyEl, v, ctx);
      return;
    }
    let o = null;
    try {
      const sw = v.switch ? storeFor(v.id).sw ?? v.switch.default ?? v.switch.options[0].id : null;
      o = v.data ? v.data(ctx.q, { theme, t: ctx.t, lang: getLang(), engine, page: engine.page, sw }) : {};
    } catch (err) {
      console.error(`Vizuál ${v.id}:`, err);
    }
    lastOpts.set(v.id, o);
    const h3 = frame.querySelector('.pv-vh h3');
    if (h3) h3.textContent = L((o && o.title) || v.title);
    const sub = frame.querySelector('.pv-vs');
    if (sub) sub.textContent = L((o && o.subtitle) || v.subtitle);
    if (!o || o.empty) {
      bodyEl.append(el('p', { class: 'pc-empty' }, (o && L(o.emptyText)) || ctx.t.noData));
      return;
    }
    if (v.kind === 'matrix' || v.kind === 'table') matrix(bodyEl, o, ctx);
    else if (v.kind === 'text') textVisual(bodyEl, o);
    else if (CHARTS[v.kind]) CHARTS[v.kind](bodyEl, o, ctx);
    keyNav(bodyEl, v, ctx);
    bodyEl.addEventListener('click', (e) => {
      if (e.target.closest('.pc-mark, button, input, a')) return;
      const sel = engine.selection();
      if (sel && sel.source === v.id) engine.clearSelection();
    });
  }

  function textVisual(hostEl, o) {
    hostEl.classList.add('pv-text');
    for (const para of o.paragraphs || []) {
      const p = el('p');
      for (const part of para) {
        if (part === null || part === undefined) continue;
        if (typeof part === 'string' || typeof part === 'number' || (part.cs !== undefined && part.en !== undefined)) p.append(L(part));
        else if (part.b !== undefined) p.append(el('strong', {}, L(part.b)));
        else if (part.good !== undefined) p.append(el('strong', { class: 'is-good' }, L(part.good)));
        else if (part.bad !== undefined) p.append(el('strong', { class: 'is-bad' }, L(part.bad)));
      }
      hostEl.append(p);
    }
  }

  /* ---------- klávesnice uvnitř grafu ---------- */
  let escConsumed = -1;
  function keyNav(bodyEl, v, ctx) {
    const marks = ctx.marks.filter((m) => m.node.isConnected);
    if (!marks.length) return;
    const store = ctx.store;
    bodyEl.tabIndex = 0;
    bodyEl.setAttribute('role', 'group');
    bodyEl.setAttribute('data-fk', `${ctx.id}-body`);
    bodyEl.setAttribute('aria-label', `${L(v.title)}. ${ctx.t.markHint}`);
    const focusMark = (i) => {
      marks.forEach((m) => m.node.classList.remove('is-kfocus'));
      const m = marks[i];
      if (!m) return;
      store.ki = i;
      m.node.classList.add('is-kfocus');
      if (m.onFocus) m.onFocus();
      if (m.tip) tip.showAt(m.node.getBoundingClientRect(), m.tip());
      announce(m.label || '');
    };
    bodyEl.addEventListener('keydown', (e) => {
      const n = marks.length;
      let i = store.ki ?? -1;
      if (['ArrowRight', 'ArrowDown'].includes(e.key)) i = (i + 1) % n;
      else if (['ArrowLeft', 'ArrowUp'].includes(e.key)) i = (i - 1 + n) % n;
      else if (e.key === 'Home') i = 0;
      else if (e.key === 'End') i = n - 1;
      else if ((e.key === 'Enter' || e.key === ' ') && i >= 0) {
        e.preventDefault();
        const m = marks[i];
        if (m.field) ctx.select(m.field, m.key);
        return;
      } else if (e.key === 'Escape') {
        const sel = engine.selection();
        if (sel && sel.source === v.id) {
          e.preventDefault();
          escConsumed = performance.now();
          engine.clearSelection();
        }
        return;
      } else return;
      e.preventDefault();
      focusMark(i);
    });
    bodyEl.addEventListener('focus', () => {
      if (bodyEl.matches(':focus-visible') && store.ki !== undefined && marks[store.ki]) focusMark(store.ki);
    });
    bodyEl.addEventListener('blur', () => {
      marks.forEach((m) => {
        m.node.classList.remove('is-kfocus');
        if (m.onBlur) m.onBlur();
      });
      tip.hide();
    });
    if (document.activeElement === bodyEl && store.ki !== undefined && marks[store.ki]) {
      marks[store.ki].node.classList.add('is-kfocus');
    }
  }

  /* ---------- režim fokusu a zobrazení jako tabulka ---------- */
  function openFocus(id, asTable) {
    state.focus = { id, table: asTable };
    renderFocus();
    const back = focusLayer.querySelector('.pv-back');
    if (back) back.focus({ preventScroll: true });
  }

  function closeFocus() {
    if (!state.focus) return false;
    const id = state.focus.id;
    state.focus = null;
    focusLayer.hidden = true;
    focusLayer.replaceChildren();
    main.classList.remove('has-focus');
    const btn = grid.querySelector(`[data-fk="${CSS.escape(id)}-focus"]`);
    if (btn) btn.focus({ preventScroll: true });
    return true;
  }

  function renderFocus() {
    const u = t();
    const entry = frames.get(state.focus.id);
    if (!entry) {
      closeFocus();
      return;
    }
    const { v } = entry;
    const back = el('button', { type: 'button', class: 'pv-back', 'data-fk': 'focus-back' }, pIcon('back'), u.backToReport);
    back.addEventListener('click', closeFocus);
    const toggle = el('button', { type: 'button', class: 'pv-btn', 'data-fk': 'focus-table', 'aria-pressed': String(state.focus.table) }, pIcon('table'), el('span', { class: 'pv-btn-t' }, state.focus.table ? u.hideTable : u.showTable));
    toggle.addEventListener('click', () => {
      state.focus.table = !state.focus.table;
      keepFocus(root, renderFocus);
    });
    const frame = el('section', { class: `pv-visual pv-k-${v.kind} is-focus`, 'aria-labelledby': `vtf-${v.id}` }, el('header', { class: 'pv-vh' }, el('div', { class: 'pv-vt' }, el('h3', { id: `vtf-${v.id}` }, L(v.title)), v.subtitle ? el('p', { class: 'pv-vs' }, L(v.subtitle)) : null)));
    const wrap = el('div', { class: `pv-focus-in${state.focus.table ? ' with-table' : ''}` }, frame);
    focusLayer.replaceChildren(el('div', { class: 'pv-focus-bar' }, back, toggle), wrap);
    focusLayer.hidden = false;
    main.classList.add('has-focus');
    renderVisual(frame, v, { prefix: 'f-' });
    if (state.focus.table) {
      const o = lastOpts.get(v.id);
      const data = o ? (v.kind === 'matrix' || v.kind === 'table' ? matrixTable(o) : toTable(v.kind, o)) : null;
      if (data) {
        wrap.append(
          el(
            'div',
            { class: 'pv-dtable' },
            el(
              'table',
              { class: 'pt is-data' },
              el('caption', { class: 'sr-only' }, `${u.tableOf}: ${L(v.title)}`),
              el('thead', {}, el('tr', {}, ...data.columns.map((c, i) => el('th', { scope: 'col', class: i === 0 ? 'is-left' : '' }, c)))),
              el('tbody', {}, ...data.rows.map((r) => el('tr', {}, ...r.map((c, i) => (i === 0 ? el('th', { scope: 'row', class: 'pt-head' }, c) : el('td', { class: 'pt-num' }, c))))))
            )
          )
        );
      }
    }
  }

  /* ---------- panel „Jak je to postavené“ ---------- */
  let drawerReturn = null;
  function openDrawer() {
    drawerReturn = document.activeElement;
    state.drawer = true;
    renderDrawer();
    drawer.hidden = false;
    drawerScrim.hidden = false;
    requestAnimationFrame(() => drawer.classList.add('is-in'));
    const first = drawer.querySelector('.pv-dtab[aria-selected="true"]') || drawer.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }
  function closeDrawer() {
    if (!state.drawer) return false;
    state.drawer = false;
    drawer.classList.remove('is-in');
    drawer.hidden = true;
    drawerScrim.hidden = true;
    if (drawerReturn && drawerReturn.isConnected) drawerReturn.focus({ preventScroll: true });
    else {
      const b = bar.querySelector('[data-fk="bar-about"]');
      if (b) b.focus({ preventScroll: true });
    }
    return true;
  }
  drawerScrim.addEventListener('click', closeDrawer);

  function renderDrawer() {
    if (!state.drawer) return;
    const u = t();
    const sections = def.about || [];
    const close = el('button', { type: 'button', class: 'pv-icon-btn', 'aria-label': u.close, title: u.close, 'data-fk': 'drawer-close' }, pIcon('close'));
    close.addEventListener('click', closeDrawer);
    const tabList = el('div', { class: 'pv-dtabs', role: 'tablist', 'aria-label': u.about });
    sections.forEach((s, i) => {
      const b = el('button', { type: 'button', role: 'tab', class: 'pv-dtab', 'aria-selected': String(i === state.drawerTab), tabindex: i === state.drawerTab ? '0' : '-1', 'data-fk': `dtab-${s.id}`, id: `dtab-${s.id}`, 'aria-controls': 'pv-dpanel' }, L(s.title));
      b.addEventListener('click', () => {
        state.drawerTab = i;
        keepFocus(drawer, renderDrawer);
        const panel = drawer.querySelector('.pv-dbody');
        if (panel) panel.scrollTop = 0;
      });
      b.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        state.drawerTab = (i + (e.key === 'ArrowRight' ? 1 : sections.length - 1)) % sections.length;
        renderDrawer();
        const nb = drawer.querySelector(`[data-fk="dtab-${CSS.escape(sections[state.drawerTab].id)}"]`);
        if (nb) nb.focus();
      });
      tabList.append(b);
    });
    const cur = sections[state.drawerTab] || sections[0];
    const panel = el('div', { class: 'pv-dbody', role: 'tabpanel', id: 'pv-dpanel', 'aria-labelledby': cur ? `dtab-${cur.id}` : null, tabindex: '0' });
    if (cur) renderBlocks(panel, cur.blocks || [], { engine, t: u, theme });
    const keepScroll = drawer.querySelector('.pv-dbody');
    const top = keepScroll ? keepScroll.scrollTop : 0;
    drawer.setAttribute('aria-label', u.about);
    drawer.replaceChildren(
      el('div', { class: 'pv-dhead' }, el('div', {}, el('p', { class: 'pv-dkicker' }, `${L(def.company.name)} · ${L(def.title)}`), el('h3', {}, u.about)), close),
      tabList,
      panel
    );
    panel.scrollTop = top;
  }

  /* ---------- změny a překreslování ---------- */
  const unsub = engine.subscribe((reason) => {
    if (destroyed) return;
    if (reason === 'page') {
      closeFocus();
      renderPage();
      renderTabs();
      renderBar();
      renderSide();
      return;
    }
    refreshVisuals();
    if (state.side === 'filters') renderPane();
    else renderSide();
    popover.refresh();
    if (qlik) renderSelBar();
    keepFocus(root, renderBar);
    if (state.drawer) keepFocus(drawer, renderDrawer);
  });

  function renderAll() {
    renderBar();
    renderTabs();
    renderSide();
    renderPage();
    if (state.focus) renderFocus();
    if (state.drawer) renderDrawer();
  }

  // změna velikosti: přepočítá výšku řádků mřížky, případně přepne rozvržení
  let raf = 0;
  let lastSize = '';
  function afterLayoutChange() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (destroyed) return;
      const size = `${canvasScroll.clientWidth}x${canvasScroll.clientHeight}`;
      if (size === lastSize) return;
      lastSize = size;
      if (layoutMode() !== state.mode) renderPage();
      else {
        applyRows();
        refreshVisuals();
      }
    });
  }
  const ro = new ResizeObserver(afterLayoutChange);
  ro.observe(canvasScroll);

  let wasWide = wideScreen();
  const onWinResize = () => {
    const wide = wideScreen();
    if (wide === wasWide) return;
    wasWide = wide;
    if (!qlik) state.side = wide ? state.side || 'filters' : null;
    renderSide();
    renderBar();
  };
  window.addEventListener('resize', onWinResize);

  const onLang = () => {
    tip.hide();
    popover.close(false);
    keepFocus(root, renderAll);
  };
  document.addEventListener('langchange', onLang);

  // změna vzhledu webu (i z přepínače v liště reportu): stejné překreslení jako při změně jazyka
  const onTheme = () => {
    const next = siteMode();
    if (next === mode) return;
    applyMode(next);
    tip.hide();
    popover.close(false);
    keepFocus(root, renderAll);
  };
  document.addEventListener('themechange', onTheme);

  renderAll();
  lastSize = `${canvasScroll.clientWidth}x${canvasScroll.clientHeight}`;

  return {
    engine,
    /** Zavře nejvyšší otevřenou vrstvu. Vrací true, když něco zavřel (Esc pak report nezavře). */
    handleEscape() {
      if (performance.now() - escConsumed < 120) return true;
      tipEl.hidden = true;
      if (popover.close(true)) return true;
      if (closeDrawer()) return true;
      if (closeFocus()) return true;
      if (state.side && !wideScreen()) {
        state.side = null;
        renderSide();
        renderBar();
        return true;
      }
      return false;
    },
    destroy() {
      destroyed = true;
      unsub();
      ro.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onWinResize);
      document.removeEventListener('langchange', onLang);
      document.removeEventListener('themechange', onTheme);
      host.replaceChildren();
    },
  };
}
