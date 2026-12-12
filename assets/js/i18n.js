// Jazyk stránky (CS / EN) a texty, které vytváří JavaScript.
// Texty přímo na stránce jsou v index.html jako dvojice:
//   <span lang="cs">Český text</span><span lang="en">English text</span>

const root = document.documentElement;
const STORAGE_KEY = 'lang';

export const UI = {
  cs: {
    themeToDark: 'Přepnout na tmavý vzhled',
    themeToLight: 'Přepnout na světlý vzhled',
    menuOpen: 'Otevřít menu',
    menuClose: 'Zavřít menu',
    all: 'Vše',
    sample: 'Ukázka',
    details: 'Zobrazit detail',
    close: 'Zavřít',
    highlights: 'Klíčové prvky',
    impact: 'Dopad',
    tools: 'Nástroje',
    openReport: 'Otevřít report',
    openFull: 'Otevřít na celou obrazovku',
    sampleNote: 'Ukázkový projekt s ilustračními daty.',
    interactive: 'interaktivní',
    tryIt: 'Vyzkoušet report',
    demoHint: 'Interaktivní ukázka s ilustračními daty – klikejte na grafy, tabulky a záložky.',
    demoLoading: 'Načítám report…',
    demoError: 'Ukázku se nepodařilo načíst.',
    demoErrorHint: 'Zkuste stránku obnovit.',
    nReports: ['report', 'reporty', 'reportů'],
    nAreas: ['oblast', 'oblasti', 'oblastí'],
    nTools: ['nástroj', 'nástroje', 'nástrojů'],
    empty: 'Zatím tu nejsou žádné reporty.',
    emptyHint: 'Přidejte první report do souboru data/reports.js.',
    loadError: 'Reporty se nepodařilo načíst.',
    loadErrorHint: 'Zkontrolujte soubor data/reports.js – nejčastěji chybí čárka, závorka nebo uvozovka.',
    copied: 'E-mail zkopírován do schránky',
    copyFailed: 'Kopírování se nepovedlo. E-mail: ',
    revenue: 'Tržby',
    target: 'Cíl',
    revenueUnit: 'mil. Kč',
    pp: 'p. b.',
    vs: 'vs.',
    insight: 'Největší meziměsíční růst',
    channels: ['E-shop', 'Pobočky', 'Partneři'],
    share: 'podíl',
    tableCaption: 'Měsíční tržby a cíl v mil. Kč (ilustrační data)',
    month: 'Měsíc',
    months: ['led', 'úno', 'bře', 'dub', 'kvě', 'čvn', 'čvc', 'srp', 'zář', 'říj', 'lis', 'pro'],
    monthsLong: ['leden', 'únor', 'březen', 'duben', 'květen', 'červen', 'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec'],
  },
  en: {
    themeToDark: 'Switch to dark theme',
    themeToLight: 'Switch to light theme',
    menuOpen: 'Open menu',
    menuClose: 'Close menu',
    all: 'All',
    sample: 'Sample',
    details: 'View details',
    close: 'Close',
    highlights: 'Highlights',
    impact: 'Impact',
    tools: 'Tools',
    openReport: 'Open report',
    openFull: 'Open full screen',
    sampleNote: 'Sample project with illustrative data.',
    interactive: 'interactive',
    tryIt: 'Try the report',
    demoHint: 'An interactive sample with illustrative data — click the charts, tables and tabs.',
    demoLoading: 'Loading the report…',
    demoError: 'The sample could not be loaded.',
    demoErrorHint: 'Try reloading the page.',
    nReports: ['report', 'reports'],
    nAreas: ['area', 'areas'],
    nTools: ['tool', 'tools'],
    empty: 'No reports yet.',
    emptyHint: 'Add your first report to data/reports.js.',
    loadError: 'Reports could not be loaded.',
    loadErrorHint: 'Check data/reports.js – usually a comma, bracket or quote is missing.',
    copied: 'Email copied to clipboard',
    copyFailed: 'Copy failed. Email: ',
    revenue: 'Revenue',
    target: 'Target',
    revenueUnit: 'CZK M',
    pp: 'pp',
    vs: 'vs',
    insight: 'Biggest month-over-month growth',
    channels: ['E-shop', 'Branches', 'Partners'],
    share: 'share',
    tableCaption: 'Monthly revenue and target in CZK M (illustrative data)',
    month: 'Month',
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    monthsLong: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
};

let lang = root.getAttribute('data-lang') === 'en' ? 'en' : 'cs';

export const getLang = () => lang;
export const ui = () => UI[lang];
const locale = () => (lang === 'cs' ? 'cs-CZ' : 'en-US');

/** Vrátí text v aktuálním jazyce: přijme "text" i { cs: "…", en: "…" }. */
export function L(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'object') return String(value[lang] ?? value.cs ?? value.en ?? '');
  return '';
}

// Typografické minus (U+2212) místo spojovníku – v obou jazycích.
const minus = (text) => text.replace('-', '\u2212');

export function num(value, decimals = 0) {
  return minus(new Intl.NumberFormat(locale(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value));
}

export function signed(value, decimals = 1) {
  return minus(new Intl.NumberFormat(locale(), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    signDisplay: 'exceptZero',
  }).format(value));
}

export function pct(value, decimals = 1, withSign = true) {
  return minus(new Intl.NumberFormat(locale(), {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    signDisplay: withSign ? 'exceptZero' : 'auto',
  }).format(value));
}

/** Skloňování podle čísla: cs [1, 2–4, 5+], en [1, jinak]. */
export function plural(n, forms) {
  if (lang === 'en') return n === 1 ? forms[0] : forms[1];
  const rule = new Intl.PluralRules('cs-CZ').select(n);
  if (rule === 'one') return forms[0];
  if (rule === 'few') return forms[1];
  return forms[2];
}

export function setLang(next, { persist = true } = {}) {
  if (next !== 'cs' && next !== 'en') return;
  lang = next;
  root.setAttribute('data-lang', next);
  root.setAttribute('lang', next);
  if (persist) {
    try { localStorage.setItem(STORAGE_KEY, next); } catch (e) { /* soukromé okno */ }
  }
  document.querySelectorAll('[data-set-lang]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.getAttribute('data-set-lang') === next));
  });
  document.querySelectorAll('[data-label-cs]').forEach((node) => {
    const label = node.getAttribute(`data-label-${next}`);
    if (label) node.setAttribute('aria-label', label);
  });
  document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: next } }));
}
