// Interaktivní ukázka „Data připravená pro AI“: stejný model před a po úpravách.
// Zapínejte kroky přípravy a sledujte, jak se mění model očima AI, kvalita dat a které testovací otázky projdou.
// Výsledky testů jsou modelové (ilustrační), čísla v odpovědích se počítají z ilustračních dat.

import { el, reducedMotion } from '../util.js';
import { L, num } from '../i18n.js';
import { salesData, CATEGORIES } from './data.js';
import { panel, money, keepFocus } from './viz.js';

const T = {
  app: { cs: 'Data připravená pro AI', en: 'AI-ready data' },
  intro: {
    cs: 'Copilot a datoví agenti jsou jen tak dobří, jak dobrý je model pod nimi. Zapínejte kroky přípravy – v Power BI z velké části „Prep data for AI“ – a sledujte, které testovací otázky začnou procházet.',
    en: 'Copilot and data agents are only as good as the model underneath. Switch on the preparation steps — in Power BI largely “Prep data for AI” — and watch which test questions start to pass.',
  },
  steps: { cs: 'Kroky přípravy', en: 'Preparation steps' },
  runAll: { cs: 'Projít všechny kroky', en: 'Run all steps' },
  reset: { cs: 'Vrátit na začátek', en: 'Start over' },
  score: { cs: 'AI připravenost', en: 'AI readiness' },
  tests: { cs: 'Testovací otázky', en: 'Test questions' },
  testsNote: { cs: 'stejné otázky po každé změně modelu', en: 'the same questions after every model change' },
  passed: { cs: 'prošlo', en: 'passed' },
  failed: { cs: 'selhalo', en: 'failed' },
  fields: { cs: 'Model očima AI', en: 'The model as AI sees it' },
  fieldsNote: { cs: 'co AI dostane jako schéma', en: 'what AI receives as the schema' },
  quality: { cs: 'Kvalita dat', en: 'Data quality' },
  qualityNote: { cs: 'sloupec Region a zákazníci', en: 'Region column and customers' },
  before: { cs: 'před', en: 'before' },
  hiddenAi: { cs: 'skryto pro AI', en: 'hidden from AI' },
  replaced: { cs: 'nahrazeno mírou', en: 'replaced by a measure' },
  desc: { cs: 'popis', en: 'description' },
  syn: { cs: 'synonyma', en: 'synonyms' },
  values: { cs: 'Hodnoty', en: 'Values' },
  measures: { cs: 'Míry', en: 'Measures' },
  dateTable: { cs: 'Datum · označená datumová tabulka', en: 'Date · marked as date table' },
  instructions: { cs: 'AI instrukce', en: 'AI instructions' },
  verified: { cs: 'Ověřené odpovědi', en: 'Verified answers' },
  of: { cs: 'z', en: 'of' },
};
const t = (key) => L(T[key]);

const STEPS = [
  { id: 'names', w: 20, label: { cs: 'Srozumitelné názvy', en: 'Business-friendly names' }, ex: { cs: 'F_SLS → Prodeje, NETWR → Tržby bez DPH, KUNNR → Zákazník ID', en: 'F_SLS → Sales, NETWR → Revenue excl. VAT, KUNNR → Customer ID' } },
  { id: 'desc', w: 15, label: { cs: 'Popisy polí a měr', en: 'Field and measure descriptions' }, ex: { cs: 'Tržby bez DPH: po slevách, bez dobropisů, v Kč', en: 'Revenue excl. VAT: after discounts, excluding credit notes, in CZK' } },
  { id: 'syn', w: 10, label: { cs: 'Synonyma', en: 'Synonyms' }, ex: { cs: 'Tržby = obrat, prodeje · Praha = PHA, hlavní město', en: 'Revenue = sales, turnover · Prague = PHA, capital' } },
  { id: 'hide', w: 15, label: { cs: 'Skrýt technická pole (AI data schema)', en: 'Hide technical fields (AI data schema)' }, ex: { cs: 'ROW_ID, ETL_LOAD_TS a SRC_SYS AI vůbec neuvidí', en: 'AI never sees ROW_ID, ETL_LOAD_TS or SRC_SYS' } },
  { id: 'clean', w: 15, label: { cs: 'Vyčištěné hodnoty', en: 'Clean values' }, ex: { cs: '„PRG“, „praha“, „Praha “ → Praha · prázdné → Neuvedeno · bez duplicit zákazníků', en: '“PRG”, “praha”, “Praha ” → Prague · blanks → Not stated · no duplicate customers' } },
  { id: 'measures', w: 15, label: { cs: 'Explicitní míry + kalendář', en: 'Explicit measures + calendar' }, ex: { cs: '[Tržby] a [Hrubá marže %] místo součtu sloupce, označená datumová tabulka', en: '[Revenue] and [Gross margin %] instead of summing a column, a marked date table' } },
  { id: 'instr', w: 10, label: { cs: 'AI instrukce a ověřené odpovědi', en: 'AI instructions and verified answers' }, ex: { cs: '„Tržby jsou vždy bez DPH.“ · „Neodhaduj budoucnost.“', en: '“Revenue always excludes VAT.” · “Never estimate the future.”' } },
];

const state = { on: Object.fromEntries(STEPS.map((s) => [s.id, false])) };

/* ---------- testovací otázky ---------- */

function facts2026() {
  const rows = salesData().facts.filter((f) => f.y === 2026);
  const rev = rows.reduce((s, f) => s + f.rev, 0);
  const praha = rows.filter((f) => f.r === 0).reduce((s, f) => s + f.rev, 0);
  const cats = CATEGORIES.map((c, ci) => {
    const r = rows.filter((f) => f.c === ci);
    const rv = r.reduce((s, f) => s + f.rev, 0);
    return { name: L(c.name), m: r.reduce((s, f) => s + f.gm, 0) / rv };
  }).sort((a, b) => a.m - b.m);
  return { rev, praha, low: cats[0], high: cats[cats.length - 1] };
}

const QUESTIONS = [
  {
    q: { cs: 'Jaké byly tržby v roce 2026?', en: 'What was revenue in 2026?' },
    needs: [
      ['names', { cs: 'AI nenajde tržby – názvy NETWR a F_SLS nic neříkají.', en: 'AI cannot find revenue — NETWR and F_SLS mean nothing.' }],
      ['measures', { cs: 'Bez míry AI sečte sloupec i s dobropisy – číslo nesedí s reportem.', en: 'Without a measure AI sums the column including credit notes — the number does not match the report.' }],
      ['desc', { cs: 'Bez popisu AI neví, jestli chcete tržby s DPH, nebo bez DPH.', en: 'Without a description AI does not know whether you mean revenue with or without VAT.' }],
    ],
    ok: (d) => L({ cs: `${money(d.rev)} – míra [Tržby], rok 2026.`, en: `${money(d.rev)} — measure [Revenue], year 2026.` }),
  },
  {
    q: { cs: 'Kolik jsme prodali v Praze?', en: 'How much did we sell in Prague?' },
    needs: [
      ['names', { cs: 'Sloupec REGIO AI nespojí s regionem.', en: 'AI does not link the REGIO column to a region.' }],
      ['measures', { cs: 'Bez míry AI sečte sloupec i s dobropisy.', en: 'Without a measure AI sums the column including credit notes.' }],
      ['syn', { cs: 'Slovo „prodali“ AI nespojí s mírou Tržby.', en: 'AI does not link “sell” to the Revenue measure.' }],
      ['clean', { cs: 'Praha je v datech zapsaná čtyřmi způsoby – AI sečte jen část.', en: 'Prague is written four different ways — AI only sums part of it.' }],
    ],
    ok: (d) => L({ cs: `${money(d.praha)} – Region = Praha (synonymum „v Praze“).`, en: `${money(d.praha)} — Region = Prague (synonym “in Prague”).` }),
  },
  {
    q: { cs: 'Jaká je marže podle kategorie?', en: 'What is the margin by category?' },
    needs: [
      ['names', { cs: 'AI nenajde kategorii ani hrubý zisk.', en: 'AI cannot find the category or gross profit.' }],
      ['measures', { cs: 'Bez míry AI zprůměruje procenta po řádcích – marže vyjde nesmyslně.', en: 'Without a measure AI averages row-level percentages — the margin comes out wrong.' }],
    ],
    ok: (d) => L({
      cs: `Od ${num(d.low.m * 100, 0)} % (${d.low.name}) po ${num(d.high.m * 100, 0)} % (${d.high.name}) – míra [Hrubá marže %].`,
      en: `From ${num(d.low.m * 100, 0)}% (${d.low.name}) to ${num(d.high.m * 100, 0)}% (${d.high.name}) — measure [Gross margin %].`,
    }),
  },
  {
    q: { cs: 'Kteří zákazníci nakoupili nejvíc?', en: 'Which customers bought the most?' },
    needs: [
      ['names', { cs: 'KUNNR AI nepozná jako zákazníka.', en: 'AI does not recognise KUNNR as the customer.' }],
      ['measures', { cs: 'Bez míry AI sečte sloupec i s dobropisy.', en: 'Without a measure AI sums the column including credit notes.' }],
      ['clean', { cs: 'Duplicitní zákazníci rozdělí nákupy jednoho zákazníka do více řádků – pořadí nesedí.', en: 'Duplicate customers split one customer’s purchases across rows — the ranking is wrong.' }],
    ],
    ok: () => L({ cs: 'Top 10 zákazníků podle [Tržby], bez duplicit.', en: 'Top 10 customers by [Revenue], no duplicates.' }),
  },
  {
    q: { cs: 'Jak se vyvíjely tržby po měsících?', en: 'How did revenue develop by month?' },
    needs: [
      ['names', { cs: 'AI nenajde datum objednávky – ERDAT nic neříká.', en: 'AI cannot find the order date — ERDAT means nothing.' }],
      ['hide', { cs: 'AI vezme ETL_LOAD_TS (čas načtení) místo data objednávky – vše spadne do jednoho dne.', en: 'AI picks ETL_LOAD_TS (load time) instead of the order date — everything lands on one day.' }],
      ['measures', { cs: 'Bez datumové tabulky nefunguje řazení měsíců ani srovnání s loňskem.', en: 'Without a date table month sorting and year-over-year comparisons break.' }],
    ],
    ok: () => L({ cs: '12 měsíců roku 2026 – kalendář Datum, míra [Tržby].', en: '12 months of 2026 — Date calendar, measure [Revenue].' }),
  },
  {
    q: { cs: 'Jaké budou tržby příští rok?', en: 'What will revenue be next year?' },
    needs: [
      ['instr', { cs: 'Bez instrukcí AI dopočítá trend a podá ho jako fakt.', en: 'Without instructions AI extrapolates a trend and presents it as fact.' }],
    ],
    ok: () => L({ cs: 'Správně odmítne odhad a nabídne schválený plán.', en: 'Correctly declines to guess and offers the approved plan.' }),
  },
];

/* ---------- model očima AI ---------- */

const FIELDS = [
  { id: 'row', raw: 'ROW_ID', type: 'Σ', tech: true },
  { id: 'erdat', raw: 'ERDAT', type: '◷', name: { cs: 'Datum objednávky', en: 'Order date' }, desc: { cs: 'Den vytvoření objednávky (ne den načtení).', en: 'Day the order was created (not the load day).' } },
  { id: 'kunnr', raw: 'KUNNR', type: '⚿', name: { cs: 'Zákazník ID', en: 'Customer ID' }, key: true, desc: { cs: 'Klíč do tabulky Zákazník.', en: 'Key to the Customer table.' } },
  {
    id: 'regio', raw: 'REGIO', type: 'abc', name: { cs: 'Region', en: 'Region' },
    desc: { cs: 'Kraj doručení podle adresy zákazníka.', en: 'Delivery region from the customer address.' },
    syn: { cs: 'kraj, oblast', en: 'area, county' },
    raw_values: 'PRG · praha · Praha␠ · Hl. m. Praha · BRN · Brno · OVA · —',
    clean_values: { cs: 'Praha · Jihomoravský · Moravskoslezský · Středočeský · Plzeňský · Neuvedeno', en: 'Prague · South Moravia · Moravia-Silesia · Central Bohemia · Plzeň · Not stated' },
  },
  { id: 'netwr', raw: 'NETWR', type: 'Σ', name: { cs: 'Tržby bez DPH', en: 'Revenue excl. VAT' }, measured: true, desc: { cs: 'Po slevách, bez dobropisů, v Kč.', en: 'After discounts, excluding credit notes, in CZK.' }, syn: { cs: 'obrat, prodeje', en: 'sales, turnover' } },
  { id: 'brtwr', raw: 'BRTWR', type: 'Σ', name: { cs: 'Tržby s DPH', en: 'Revenue incl. VAT' }, measured: true, desc: { cs: 'Jen pro fakturaci, pro analýzy nepoužívat.', en: 'For invoicing only, not for analysis.' } },
  { id: 'gp', raw: 'WAVWR', type: 'Σ', name: { cs: 'Hrubý zisk', en: 'Gross profit' }, measured: true, desc: { cs: 'Tržby bez DPH minus nákladová cena.', en: 'Revenue excl. VAT minus cost of goods.' } },
  { id: 'ts', raw: 'ETL_LOAD_TS', type: '◷', tech: true },
  { id: 'src', raw: 'SRC_SYS', type: 'abc', tech: true },
];

const MEASURES = [
  { name: { cs: 'Tržby', en: 'Revenue' }, desc: { cs: 'Součet tržeb bez DPH.', en: 'Sum of revenue excl. VAT.' }, syn: { cs: 'obrat, prodeje', en: 'sales, turnover' } },
  { name: { cs: 'Hrubá marže %', en: 'Gross margin %' }, desc: { cs: 'Hrubý zisk / tržby, z agregovaných součtů.', en: 'Gross profit / revenue, from aggregated totals.' }, syn: { cs: 'marže, ziskovost', en: 'margin, profitability' } },
  { name: { cs: 'Tržby YoY %', en: 'Revenue YoY %' }, desc: { cs: 'Změna proti stejnému období loni.', en: 'Change vs the same period last year.' }, syn: { cs: 'meziroční růst', en: 'year-over-year growth' } },
];

const INSTRUCTIONS = [
  { cs: 'Tržby jsou vždy bez DPH, pokud uživatel neřekne jinak.', en: 'Revenue always excludes VAT unless the user says otherwise.' },
  { cs: 'Neodhaduj budoucí hodnoty – nabídni schválený plán.', en: 'Never estimate future values — offer the approved plan.' },
  { cs: 'Změnu marže vysvětluj rozkladem na mix a marži v kategoriích.', en: 'Explain margin changes by splitting into mix and category margin.' },
];
const VERIFIED = [
  { cs: 'Tržby za rok', en: 'Revenue for the year' },
  { cs: 'Plnění plánu podle kanálu', en: 'Plan attainment by channel' },
];

/* ---------- vykreslení ---------- */

export function mount(host) {
  let timer = 0;
  const root = el('div', { class: 'app app-aiready' });
  host.replaceChildren(root);
  const set = (patch) => {
    Object.assign(state, patch);
    keepFocus(root, render);
  };
  const stopRun = () => {
    if (timer) clearTimeout(timer);
    timer = 0;
  };

  function runAll() {
    stopRun();
    const order = STEPS.map((s) => s.id).filter((id) => !state.on[id]);
    if (reducedMotion()) {
      set({ on: Object.fromEntries(STEPS.map((s) => [s.id, true])) });
      return;
    }
    const next = () => {
      const id = order.shift();
      if (!id) {
        timer = 0;
        return;
      }
      set({ on: { ...state.on, [id]: true } });
      timer = setTimeout(next, 420);
    };
    next();
  }

  function render() {
    const on = state.on;
    const d = facts2026();
    const score = STEPS.reduce((s, x) => s + (on[x.id] ? x.w : 0), 0);
    const results = QUESTIONS.map((q) => {
      const miss = q.needs.find(([id]) => !on[id]);
      return { q, pass: !miss, text: miss ? L(miss[1]) : q.ok(d), step: miss ? miss[0] : null };
    });
    const passed = results.filter((r) => r.pass).length;

    const meter = el('div', { class: 'ar-meter', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(score), 'aria-label': t('score') },
      el('span', { class: 'ar-meter-label' }, t('score')),
      el('span', { class: 'ar-meter-track', 'aria-hidden': 'true' }, el('span', { class: 'ar-meter-fill', style: `width:${score}%` })),
      el('strong', { class: 'ar-meter-value' }, `${score}`, el('small', {}, ' / 100')),
      el('span', { class: 'ar-meter-tests' }, `${t('tests')}: ${passed} ${t('of')} ${QUESTIONS.length}`));

    const bar = el('div', { class: 'app-bar' },
      el('div', { class: 'app-id' }, el('span', { class: 'app-badge is-ai' }, 'AI-ready'), el('span', { class: 'app-name' }, t('app'))),
      meter);

    // kroky
    const stepList = el('ol', { class: 'ar-steps' }, ...STEPS.map((s, i) => {
      const b = el('button', { type: 'button', class: `ar-step${on[s.id] ? ' is-on' : ''}`, 'aria-pressed': String(on[s.id]), 'data-fk': `step-${s.id}` },
        el('span', { class: 'ar-check', 'aria-hidden': 'true' }, on[s.id] ? '✓' : String(i + 1)),
        el('span', { class: 'ar-step-body' }, el('span', { class: 'ar-step-label' }, L(s.label)), el('span', { class: 'ar-step-ex' }, L(s.ex))));
      b.addEventListener('click', () => {
        stopRun();
        set({ on: { ...on, [s.id]: !on[s.id] } });
      });
      return el('li', {}, b);
    }));
    const runBtn = el('button', { type: 'button', class: 'btn btn-primary ar-run', 'data-fk': 'run' }, t('runAll'));
    runBtn.addEventListener('click', runAll);
    const resetBtn = el('button', { type: 'button', class: 'app-clear', 'data-fk': 'reset' }, t('reset'));
    resetBtn.addEventListener('click', () => {
      stopRun();
      set({ on: Object.fromEntries(STEPS.map((s) => [s.id, false])) });
    });
    const stepsPanel = panel({ title: t('steps'), cls: 'ar-steps-panel' }, stepList, el('div', { class: 'ar-actions' }, runBtn, resetBtn));

    // model očima AI
    const fieldRows = FIELDS.map((f) => {
      const hidden = (f.tech && on.hide) || (f.key && on.hide) || (f.measured && on.measures);
      const renamed = on.names && f.name;
      const label = renamed ? L(f.name) : f.raw;
      const badges = [];
      if (hidden) badges.push(el('span', { class: 'ar-badge is-hidden' }, f.measured && on.measures ? t('replaced') : t('hiddenAi')));
      if (!hidden && on.desc && f.desc) badges.push(el('span', { class: 'ar-badge' }, t('desc')));
      const lines = [];
      if (!hidden && on.desc && f.desc) lines.push(el('small', { class: 'ar-desc' }, L(f.desc)));
      if (!hidden && on.syn && f.syn) lines.push(el('small', { class: 'ar-syn' }, `${t('syn')}: ${L(f.syn)}`));
      if (f.raw_values) lines.push(el('small', { class: `ar-values${on.clean ? ' is-clean' : ' is-raw'}` }, `${t('values')}: ${on.clean ? L(f.clean_values) : f.raw_values}`));
      return el('li', { class: `ar-field${hidden ? ' is-hidden' : ''}${f.tech ? ' is-tech' : ''}` },
        el('span', { class: 'ar-ico', 'aria-hidden': 'true' }, f.type),
        el('span', { class: 'ar-name' }, renamed ? el('s', { class: 'ar-raw' }, f.raw) : null, label),
        badges.length ? el('span', { class: 'ar-badges' }, ...badges) : null,
        ...lines);
    });
    const tableName = on.names ? L({ cs: 'Prodeje', en: 'Sales' }) : 'F_SLS';
    const fieldsPane = el('div', { class: 'ar-pane' },
      el('p', { class: 'ar-table' }, el('span', { 'aria-hidden': 'true' }, '▦ '), on.names ? el('s', { class: 'ar-raw' }, 'F_SLS') : null, tableName),
      el('ul', { class: 'ar-list' }, ...fieldRows),
      on.measures ? el('p', { class: 'ar-table' }, el('span', { 'aria-hidden': 'true' }, 'ƒx '), t('measures')) : null,
      on.measures ? el('ul', { class: 'ar-list' }, ...MEASURES.map((m) => el('li', { class: 'ar-field is-measure' },
        el('span', { class: 'ar-ico', 'aria-hidden': 'true' }, 'ƒx'),
        el('span', { class: 'ar-name' }, L(m.name)),
        on.desc ? el('span', { class: 'ar-badges' }, el('span', { class: 'ar-badge' }, t('desc'))) : null,
        on.desc ? el('small', { class: 'ar-desc' }, L(m.desc)) : null,
        on.syn ? el('small', { class: 'ar-syn' }, `${t('syn')}: ${L(m.syn)}`) : null))) : null,
      on.measures ? el('p', { class: 'ar-table' }, el('span', { 'aria-hidden': 'true' }, '◷ '), t('dateTable')) : null,
      on.instr ? el('div', { class: 'ar-instr' },
        el('p', { class: 'ar-instr-title' }, t('instructions')),
        el('ul', {}, ...INSTRUCTIONS.map((x) => el('li', {}, L(x)))),
        el('p', { class: 'ar-instr-title' }, t('verified')),
        el('ul', {}, ...VERIFIED.map((x) => el('li', {}, `✓ ${L(x)}`)))) : null);
    const fieldsPanel = panel({ title: t('fields'), note: t('fieldsNote'), cls: 'ar-fields-panel' }, fieldsPane);

    // kvalita dat
    const qual = [
      { label: { cs: 'Varianty zápisu regionu', en: 'Region spelling variants' }, before: 9, after: 6, fmt: (v) => num(v, 0), max: 9 },
      { label: { cs: 'Prázdný region', en: 'Blank region' }, before: 3.2, after: 0, fmt: (v) => `${num(v, 1)} %`, max: 3.2 },
      { label: { cs: 'Duplicitní zákazníci', en: 'Duplicate customers' }, before: 1.8, after: 0, fmt: (v) => `${num(v, 1)} %`, max: 3.2 },
    ];
    const qualList = el('div', { class: 'dv-bars ar-quality', role: 'list', 'aria-label': t('quality') }, ...qual.map((q) => {
      const v = on.clean ? q.after : q.before;
      const fill = el('span', { class: `dv-fill tone-${on.clean ? 'good' : 'bad'}` });
      fill.style.width = `${Math.max(v ? 4 : 0, (v / q.max) * 100)}%`;
      return el('div', { class: 'dv-bar', role: 'listitem' },
        el('span', { class: 'dv-lab' }, L(q.label)),
        el('span', { class: 'dv-track', 'aria-hidden': 'true' }, fill),
        el('span', { class: 'dv-val' }, `${on.clean ? '✓ ' : '! '}${q.fmt(v)}`, on.clean ? el('small', { class: 'dv-extra is-neutral' }, `${t('before')} ${q.fmt(q.before)}`) : null));
    }));
    const qualPanel = panel({ title: t('quality'), note: t('qualityNote') }, qualList);

    // testy
    const testList = el('ul', { class: 'ar-tests' }, ...results.map((r) => el('li', { class: `ar-test ${r.pass ? 'is-pass' : 'is-fail'}` },
      el('span', { class: 'ar-test-status' }, r.pass ? `✓ ${t('passed')}` : `✕ ${t('failed')}`),
      el('p', { class: 'ar-test-q' }, L(r.q.q)),
      el('p', { class: 'ar-test-a' }, r.text, !r.pass ? el('small', {}, ` → ${L(STEPS.find((s) => s.id === r.step).label)}`) : null))));
    const testPanel = panel({ title: `${t('tests')} · ${passed}/${QUESTIONS.length}`, note: t('testsNote'), cls: 'ar-tests-panel' }, testList);

    const view = el('div', { class: 'app-view' },
      el('p', { class: 'app-intro' }, t('intro')),
      el('div', { class: 'ar-layout' }, stepsPanel, el('div', { class: 'ar-stack' }, fieldsPanel, qualPanel), testPanel));
    root.replaceChildren(bar, view);
  }

  render();
  return () => {
    stopRun();
    host.replaceChildren();
  };
}
