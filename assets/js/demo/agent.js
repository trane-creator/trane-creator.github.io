// Interaktivní ukázka „AI agent nad reporty“ – SIMULACE bez jazykového modelu.
// Odpovědi se počítají z ilustračních dat (data.js) stejně, jako by je spočítal dotaz DAX nad sémantickým modelem.
// Panel vpravo ukazuje, co musí skutečný agent udělat správně: pochopit otázku, namapovat ji na model,
// použít schválené míry, respektovat RLS a AI instrukce.

import { el, reducedMotion } from '../util.js';
import { L, num, pct, signed, ui, getLang } from '../i18n.js';
import { salesData, REGIONS, CHANNELS, CATEGORIES } from './data.js';
import { segmented, codeBlock, money, keepFocus, typeText } from './viz.js';

const T = {
  app: { cs: 'Zeptej se dat', en: 'Ask your data' },
  sim: { cs: 'Simulace', en: 'Simulation' },
  simNote: {
    cs: 'Simulace bez skutečného jazykového modelu: rozpozná jen několik typů otázek, čísla ale počítá z dat stejně jako dotaz nad modelem.',
    en: 'A simulation without a real language model: it recognises only a few question types, but computes the numbers from the data just like a query against the model.',
  },
  user: { cs: 'Přihlášen jako', en: 'Signed in as' },
  userAll: { cs: 'Vedení', en: 'Management' },
  userMor: { cs: 'Manažer Morava', en: 'Moravia manager' },
  welcome: {
    cs: 'Dobrý den, jsem datový agent nad modelem Obchodní výkonnost. Ptejte se na tržby, marži, regiony, kanály nebo plán – vždy uvidíte, jak jsem k odpovědi došel.',
    en: 'Hello, I am a data agent over the Sales performance model. Ask about revenue, margin, regions, channels or the plan — you can always see how I got to the answer.',
  },
  suggest: { cs: 'Zkuste se zeptat', en: 'Try asking' },
  placeholder: { cs: 'Napište otázku…', en: 'Type a question…' },
  send: { cs: 'Odeslat', en: 'Send' },
  inputLabel: { cs: 'Otázka pro agenta', en: 'Question for the agent' },
  thinking: { cs: 'Agent počítá…', en: 'The agent is computing…' },
  how: { cs: 'Jak agent postupoval', en: 'How the agent worked' },
  howEmpty: { cs: 'Položte otázku – tady uvidíte každý krok agenta.', en: 'Ask a question — every step of the agent shows up here.' },
  showSteps: { cs: 'Zobrazit postup', en: 'Show steps' },
  s1: { cs: 'Pochopení otázky', en: 'Understanding the question' },
  s2: { cs: 'Mapování na model', en: 'Mapping to the model' },
  s3: { cs: 'Dotaz nad modelem', en: 'Query against the model' },
  s4: { cs: 'Kontroly', en: 'Checks' },
  s5: { cs: 'Zdroj', en: 'Source' },
  source: { cs: 'Sémantický model „Obchodní výkonnost“ · certifikovaný · ilustrační data', en: 'Semantic model “Sales performance” · certified · illustrative data' },
  rlsAll: { cs: 'RLS: role Vedení – všechny regiony', en: 'RLS: Management role — all regions' },
  rlsMor: { cs: 'RLS: role Morava – jen Jihomoravský a Moravskoslezský kraj', en: 'RLS: Moravia role — South Moravia and Moravia-Silesia only' },
  measuresOk: { cs: 'Jen schválené míry, implicitní agregace vypnuté', en: 'Approved measures only, implicit aggregations off' },
  reset: { cs: 'Nový rozhovor', en: 'New conversation' },
  you: { cs: 'Vy', en: 'You' },
  agent: { cs: 'Agent', en: 'Agent' },
};
const t = (key) => L(T[key]);

const MORAVA = [1, 2];
const state = { user: 'all', messages: [], selected: null, seq: 0, pending: null, draft: '' };

/* ---------- výpočty nad daty (respektují RLS) ---------- */

const allowedRegions = (user) => (user === 'all' ? [0, 1, 2, 3, 4] : MORAVA);
function calc(user) {
  const { facts, plan } = salesData();
  const ok = new Set(allowedRegions(user));
  const rev = (fn) => { let s = 0; for (const f of facts) if (ok.has(f.r) && fn(f)) s += f.rev; return s; };
  const gm = (fn) => { let s = 0; for (const f of facts) if (ok.has(f.r) && fn(f)) s += f.gm; return s; };
  const pl = (fn) => { let s = 0; for (const p of plan) if (ok.has(p.r) && fn(p)) s += p.plan; return s; };
  return { rev, gm, pl, regions: [...ok] };
}

const regionName = (i) => L(REGIONS[i].name);
const regionLong = (i) => (getLang() === 'cs' && REGIONS[i].id !== 'PHA' ? `${regionName(i)} kraj` : regionName(i));
const scopeText = (user) => (user === 'all' ? '' : L({ cs: ' (jen regiony, ke kterým máte přístup)', en: ' (only regions you have access to)' }));
const pp = () => ui().pp;
const moreCs = (g) => (g >= 0 ? `o ${pct(g, 1, false)} víc` : `o ${pct(-g, 1, false)} méně`);
const upEn = (g) => (g >= 0 ? `up ${pct(g, 1, false)}` : `down ${pct(-g, 1, false)}`);
const quote = (text) => (getLang() === 'cs' ? `„${text}“` : `“${text}”`);
const rlsCheck = (user) => ({ ok: true, text: user === 'all' ? t('rlsAll') : t('rlsMor') });

/* ---------- typy otázek ---------- */

const INTENTS = [
  {
    id: 'forecast',
    keys: ['pristi', 'budouc', 'predik', 'odhad', 'forecast', 'predict', 'next year', '2027', 'bude'],
    question: { cs: 'Jaké budou tržby v příštím roce?', en: 'What will revenue be next year?' },
    answer(user) {
      const c = calc(user);
      const plan26 = c.pl((p) => p.y === 2026);
      return {
        refused: true,
        text: L({
          cs: `Konkrétní číslo vám nedám: v modelu není schválená predikce a AI instrukce mi zakazují odhadovat budoucí hodnoty. Můžu nabídnout plán na rok 2026 (${money(plan26)}${scopeText(user)}) nebo trend za posledních 12 měsíců.`,
          en: `I won't give you a number here: the model has no approved forecast and my AI instructions forbid estimating future values. I can offer the 2026 plan (${money(plan26)}${scopeText(user)}) or the trend over the last 12 months.`,
        }),
        intent: { cs: 'Predikce budoucích tržeb → mimo rozsah', en: 'Forecast of future revenue → out of scope' },
        map: [
          { from: { cs: 'příští rok', en: 'next year' }, to: { cs: "'Datum'[Rok] = 2027 – v modelu neexistuje", en: "'Date'[Year] = 2027 — not in the model" }, warn: true },
        ],
        query: {
          cs: '-- Dotaz se nespustil: otázka míří do budoucnosti.\n-- AI instrukce: „Neodhaduj budoucí hodnoty.\n--   Nabídni schválený plán nebo trend.“',
          en: '-- No query was run: the question is about the future.\n-- AI instruction: "Never estimate future values.\n--   Offer the approved plan or the trend instead."',
        },
        checks: [
          rlsCheck(user),
          { ok: true, text: L({ cs: 'AI instrukce použita: žádné vymyšlené predikce', en: 'AI instruction applied: no made-up forecasts' }) },
          { info: true, text: L({ cs: 'Pro predikce by musel vzniknout schválený model a míra – ne odhad jazykového modelu.', en: 'Forecasts would need an approved model and measure — not a language-model guess.' }) },
        ],
      };
    },
  },
  {
    id: 'praha',
    keys: ['praha', 'praze', 'prahu', 'prague', 'pha', 'hlavni mesto', 'capital'],
    question: { cs: 'Kolik jsme letos prodali v Praze?', en: 'How much did we sell in Prague this year?' },
    answer(user) {
      const map = [
        { from: { cs: 'prodali', en: 'sell' }, to: { cs: '[Tržby]', en: '[Revenue]' }, note: { cs: 'synonymum míry', en: 'measure synonym' } },
        { from: { cs: 'v Praze', en: 'in Prague' }, to: { cs: "'Region'[Region] = \"Praha\"", en: "'Region'[Region] = \"Prague\"" }, note: { cs: 'synonyma: Praze, PHA, hlavní město', en: 'synonyms: Praha, PHA, capital' } },
        { from: { cs: 'letos', en: 'this year' }, to: { cs: "'Datum'[Rok] = 2026", en: "'Date'[Year] = 2026" } },
      ];
      const query = {
        cs: "EVALUATE\nSUMMARIZECOLUMNS (\n    TREATAS ( { \"Praha\" }, 'Region'[Region] ),\n    TREATAS ( { 2026 }, 'Datum'[Rok] ),\n    \"Tržby\", [Tržby],\n    \"Tržby YoY %\", [Tržby YoY %]\n)",
        en: "EVALUATE\nSUMMARIZECOLUMNS (\n    TREATAS ( { \"Prague\" }, 'Region'[Region] ),\n    TREATAS ( { 2026 }, 'Date'[Year] ),\n    \"Revenue\", [Revenue],\n    \"Revenue YoY %\", [Revenue YoY %]\n)",
      };
      if (user !== 'all') {
        return {
          refused: true,
          text: L({
            cs: 'K regionu Praha nemáte přístup, takže vám jeho čísla neukážu. Agent vidí jen data, která vidíte vy v reportu. Můžu ukázat tržby za Jihomoravský nebo Moravskoslezský kraj.',
            en: 'You do not have access to the Prague region, so I will not show its numbers. The agent sees only the data you see in the report. I can show revenue for South Moravia or Moravia-Silesia.',
          }),
          intent: { cs: 'Tržby · region Praha · rok 2026', en: 'Revenue · Prague region · 2026' },
          map,
          query,
          checks: [
            { ok: false, text: L({ cs: 'RLS: role Morava nemá přístup k regionu Praha → dotaz vrátil prázdný výsledek', en: 'RLS: the Moravia role has no access to Prague → the query returned an empty result' }) },
            { ok: true, text: L({ cs: 'Agent prázdný výsledek nevydává za nulu', en: 'The agent does not present an empty result as zero' }) },
          ],
        };
      }
      const c = calc(user);
      const now = c.rev((f) => f.y === 2026 && f.r === 0);
      const ly = c.rev((f) => f.y === 2025 && f.r === 0);
      const all = c.rev((f) => f.y === 2026);
      return {
        text: L({
          cs: `V Praze jsme v roce 2026 prodali za ${money(now)}, meziročně ${moreCs(now / ly - 1)}. Praha tvoří ${pct(now / all, 0, false)} všech tržeb.`,
          en: `In Prague we sold ${money(now)} in 2026, ${upEn(now / ly - 1)} year over year. Prague makes up ${pct(now / all, 0, false)} of total revenue.`,
        }),
        intent: { cs: 'Tržby · region Praha · rok 2026 + srovnání', en: 'Revenue · Prague region · 2026 + comparison' },
        map,
        query,
        checks: [
          rlsCheck(user),
          { ok: true, text: L({ cs: 'Synonymum „v Praze“ nalezeno v modelu (lingvistické schéma)', en: 'Synonym “Prague” found in the model (linguistic schema)' }) },
          { ok: true, text: t('measuresOk') },
        ],
      };
    },
  },
  {
    id: 'margin',
    keys: ['marz', 'margin', 'zisk', 'profit'],
    question: { cs: 'Proč v červenci klesla marže?', en: 'Why did the margin drop in July?' },
    answer(user) {
      const c = calc(user);
      const m1 = 5;
      const m2 = 6;
      const T1 = c.rev((f) => f.y === 2026 && f.m === m1);
      const T2 = c.rev((f) => f.y === 2026 && f.m === m2);
      const g1 = c.gm((f) => f.y === 2026 && f.m === m1) / T1;
      const g2 = c.gm((f) => f.y === 2026 && f.m === m2) / T2;
      let mix = 0;
      let rate = 0;
      const rows = CATEGORIES.map((cat, ci) => {
        const r1 = c.rev((f) => f.y === 2026 && f.m === m1 && f.c === ci);
        const r2 = c.rev((f) => f.y === 2026 && f.m === m2 && f.c === ci);
        const mm1 = c.gm((f) => f.y === 2026 && f.m === m1 && f.c === ci) / r1;
        const mm2 = c.gm((f) => f.y === 2026 && f.m === m2 && f.c === ci) / r2;
        mix += (r2 / T2 - r1 / T1) * mm1;
        rate += (r2 / T2) * (mm2 - mm1);
        return { ci, s1: r1 / T1, s2: r2 / T2, mm2 };
      });
      const top = rows.reduce((a, b) => (b.s2 - b.s1 > a.s2 - a.s1 ? b : a));
      const cat = L(CATEGORIES[top.ci].name);
      return {
        text: L({
          cs: `Marže klesla z ${num(g1 * 100, 1)} % v červnu na ${num(g2 * 100, 1)} % v červenci (${signed((g2 - g1) * 100, 1)} ${pp()})${scopeText(user)}. Nejde o zhoršení cen: marže ve všech kategoriích naopak vzrostly (${signed(rate * 100, 1)} ${pp()}). Pokles způsobil mix – podíl kategorie ${cat} vzrostl z ${pct(top.s1, 0, false)} na ${pct(top.s2, 0, false)} a ta má nejnižší marži (${num(top.mm2 * 100, 0)} %). Mixový efekt je ${signed(mix * 100, 1)} ${pp()}`, // zkratka „p. b.“ končí větu sama
          en: `The margin fell from ${num(g1 * 100, 1)}% in June to ${num(g2 * 100, 1)}% in July (${signed((g2 - g1) * 100, 1)} ${pp()})${scopeText(user)}. Prices are not the problem: margins rose in every category (${signed(rate * 100, 1)} ${pp()}). The drop comes from the mix — the share of ${cat} grew from ${pct(top.s1, 0, false)} to ${pct(top.s2, 0, false)}, and it has the lowest margin (${num(top.mm2 * 100, 0)}%). The mix effect is ${signed(mix * 100, 1)} ${pp()}.`,
        }),
        table: {
          head: [L({ cs: 'Kategorie', en: 'Category' }), L({ cs: 'Podíl čvn → čvc', en: 'Share Jun → Jul' }), L({ cs: 'Marže čvc', en: 'Margin Jul' })],
          rows: rows.map((r) => [L(CATEGORIES[r.ci].name), `${pct(r.s1, 0, false)} → ${pct(r.s2, 0, false)}`, `${num(r.mm2 * 100, 1)} %`]),
        },
        intent: { cs: 'Vysvětlení změny · Hrubá marže % · červen → červenec 2026', en: 'Explain a change · Gross margin % · June → July 2026' },
        map: [
          { from: { cs: 'marže', en: 'margin' }, to: { cs: '[Hrubá marže %]', en: '[Gross margin %]' } },
          { from: { cs: 'v červenci', en: 'in July' }, to: { cs: "'Datum'[Měsíc] = červenec, srovnání s červnem", en: "'Date'[Month] = July, compared with June" } },
          { from: { cs: 'proč', en: 'why' }, to: { cs: 'rozklad podle Produkt[Kategorie]', en: 'breakdown by Product[Category]' }, note: { cs: 'podle AI instrukce', en: 'per AI instruction' } },
        ],
        query: {
          cs: "EVALUATE\nSUMMARIZECOLUMNS (\n    'Produkt'[Kategorie],\n    'Datum'[Měsíc],\n    TREATAS ( { 2026 }, 'Datum'[Rok] ),\n    TREATAS ( { 6, 7 }, 'Datum'[Číslo měsíce] ),\n    \"Tržby\", [Tržby],\n    \"Hrubá marže %\", [Hrubá marže %]\n)",
          en: "EVALUATE\nSUMMARIZECOLUMNS (\n    'Product'[Category],\n    'Date'[Month],\n    TREATAS ( { 2026 }, 'Date'[Year] ),\n    TREATAS ( { 6, 7 }, 'Date'[Month number] ),\n    \"Revenue\", [Revenue],\n    \"Gross margin %\", [Gross margin %]\n)",
        },
        checks: [
          rlsCheck(user),
          { ok: true, text: L({ cs: 'AI instrukce: „Změnu marže rozlož na mix a marži v kategoriích.“', en: 'AI instruction: “Split a margin change into mix and category margin.”' }) },
          { ok: true, text: L({ cs: 'Kontrola: mix + marže v kategoriích = celková změna', en: 'Check: mix + category margin = total change' }) },
        ],
      };
    },
  },
  {
    id: 'eshop',
    keys: ['e-shop', 'eshop', 'online', 'internet', 'kanal', 'channel', 'plan'],
    question: { cs: 'Plní e-shop plán?', en: 'Is the e-shop on plan?' },
    answer(user) {
      const c = calc(user);
      const rows = CHANNELS.map((ch, i) => {
        const r = c.rev((f) => f.y === 2026 && f.ch === i);
        const p = c.pl((x) => x.y === 2026 && x.ch === i);
        return { i, r, p, att: r / p };
      });
      const e = rows[0];
      const worst = rows.reduce((a, b) => (b.att < a.att ? b : a));
      return {
        verified: true,
        text: L({
          cs: `Ano. E-shop má v roce 2026 tržby ${money(e.r)} proti plánu ${money(e.p)}, tedy plnění ${num(e.att * 100, 1)} %${scopeText(user)}. Pod plánem jsou naopak ${L(CHANNELS[worst.i].name).toLowerCase()} (${num(worst.att * 100, 1)} %).`,
          en: `Yes. In 2026 the e-shop has revenue of ${money(e.r)} against a plan of ${money(e.p)}, i.e. ${num(e.att * 100, 1)}% attainment${scopeText(user)}. ${L(CHANNELS[worst.i].name)} are below plan instead (${num(worst.att * 100, 1)}%).`,
        }),
        table: {
          head: [L({ cs: 'Kanál', en: 'Channel' }), L({ cs: 'Tržby', en: 'Revenue' }), L({ cs: 'Plnění', en: 'Attainment' })],
          rows: rows.map((r) => [L(CHANNELS[r.i].name), money(r.r), `${r.att >= 1 ? '▲' : '▼'} ${num(r.att * 100, 1)} %`]),
        },
        intent: { cs: 'Plnění plánu · kanál E-shop · rok 2026', en: 'Plan attainment · E-shop channel · 2026' },
        map: [
          { from: { cs: 'e-shop', en: 'e-shop' }, to: { cs: "'Kanál'[Kanál] = \"E-shop\"", en: "'Channel'[Channel] = \"E-shop\"" }, note: { cs: 'synonyma: eshop, online', en: 'synonyms: eshop, online' } },
          { from: { cs: 'plní plán', en: 'on plan' }, to: { cs: '[Plnění plánu %]', en: '[Plan attainment %]' } },
        ],
        query: {
          cs: "EVALUATE\nSUMMARIZECOLUMNS (\n    'Kanál'[Kanál],\n    TREATAS ( { 2026 }, 'Datum'[Rok] ),\n    \"Tržby\", [Tržby],\n    \"Plnění plánu %\", [Plnění plánu %]\n)",
          en: "EVALUATE\nSUMMARIZECOLUMNS (\n    'Channel'[Channel],\n    TREATAS ( { 2026 }, 'Date'[Year] ),\n    \"Revenue\", [Revenue],\n    \"Plan attainment %\", [Plan attainment %]\n)",
        },
        checks: [
          rlsCheck(user),
          { ok: true, text: L({ cs: 'Ověřená odpověď: „Plnění plánu podle kanálu“ (schválil controlling)', en: 'Verified answer: “Plan attainment by channel” (approved by controlling)' }) },
          { ok: true, text: t('measuresOk') },
        ],
      };
    },
  },
  {
    id: 'region',
    keys: ['region', 'kraj', 'nejrychlej', 'fastest'],
    question: { cs: 'Který region rostl nejrychleji?', en: 'Which region grew the fastest?' },
    answer(user) {
      const c = calc(user);
      const rows = c.regions.map((ri) => {
        const now = c.rev((f) => f.y === 2026 && f.r === ri);
        const ly = c.rev((f) => f.y === 2025 && f.r === ri);
        return { ri, now, g: now / ly - 1 };
      }).sort((a, b) => b.g - a.g);
      const [a, b] = rows;
      const low = rows[rows.length - 1];
      return {
        text: L({
          cs: `Nejrychlejší růst má ${regionLong(a.ri)}: ${pct(a.g, 1)} na ${money(a.now)}${scopeText(user)}.${rows.length > 2 ? ` Na druhém místě je ${regionLong(b.ri)} (${pct(b.g, 1)}).` : ''} Nejpomalejší růst má ${regionLong(low.ri)} (${pct(low.g, 1)}) – tam se vyplatí podívat blíž.`,
          en: `${regionName(a.ri)} grew the fastest: ${pct(a.g, 1)} to ${money(a.now)}${scopeText(user)}.${rows.length > 2 ? ` Second is ${regionName(b.ri)} (${pct(b.g, 1)}).` : ''} ${regionName(low.ri)} grows the slowest (${pct(low.g, 1)}) — worth a closer look.`,
        }),
        table: {
          head: [L({ cs: 'Region', en: 'Region' }), L({ cs: 'Tržby 2026', en: 'Revenue 2026' }), L({ cs: 'Δ loni', en: 'Δ LY' })],
          rows: rows.map((r) => [regionName(r.ri), money(r.now), `${r.g >= 0 ? '▲' : '▼'} ${pct(r.g, 1)}`]),
        },
        intent: { cs: 'Žebříček · Tržby YoY % · podle regionu · 2026', en: 'Ranking · Revenue YoY % · by region · 2026' },
        map: [
          { from: { cs: 'region', en: 'region' }, to: { cs: "'Region'[Region]", en: "'Region'[Region]" }, note: { cs: 'synonymum: kraj', en: 'synonym: area' } },
          { from: { cs: 'rostl nejrychleji', en: 'grew the fastest' }, to: { cs: '[Tržby YoY %], seřadit sestupně', en: '[Revenue YoY %], sort descending' } },
        ],
        query: {
          cs: "EVALUATE\nTOPN (\n    5,\n    SUMMARIZECOLUMNS (\n        'Region'[Region],\n        TREATAS ( { 2026 }, 'Datum'[Rok] ),\n        \"Tržby\", [Tržby],\n        \"Tržby YoY %\", [Tržby YoY %]\n    ),\n    [Tržby YoY %], DESC\n)",
          en: "EVALUATE\nTOPN (\n    5,\n    SUMMARIZECOLUMNS (\n        'Region'[Region],\n        TREATAS ( { 2026 }, 'Date'[Year] ),\n        \"Revenue\", [Revenue],\n        \"Revenue YoY %\", [Revenue YoY %]\n    ),\n    [Revenue YoY %], DESC\n)",
        },
        checks: [
          rlsCheck(user),
          { ok: true, text: t('measuresOk') },
          { info: true, text: L({ cs: 'Bez ověřené odpovědi – sestaveno z modelu', en: 'No verified answer — composed from the model' }) },
        ],
      };
    },
  },
  {
    id: 'revenue',
    keys: ['trzb', 'obrat', 'revenue', 'sales', 'prodej', 'prodal', 'kolik'],
    question: { cs: 'Jaké byly tržby v roce 2026?', en: 'What was revenue in 2026?' },
    answer(user) {
      const c = calc(user);
      const now = c.rev((f) => f.y === 2026);
      const ly = c.rev((f) => f.y === 2025);
      const plan = c.pl((p) => p.y === 2026);
      return {
        verified: true,
        text: L({
          cs: `Tržby za rok 2026 jsou ${money(now)}${scopeText(user)}, meziročně ${moreCs(now / ly - 1)} (2025: ${money(ly)}). Plán je splněn na ${num((now / plan) * 100, 1)} %.`,
          en: `Revenue for 2026 is ${money(now)}${scopeText(user)}, ${upEn(now / ly - 1)} year over year (2025: ${money(ly)}). The plan is ${num((now / plan) * 100, 1)}% achieved.`,
        }),
        intent: { cs: 'Tržby · rok 2026 · srovnání s 2025 a plánem', en: 'Revenue · 2026 · vs 2025 and plan' },
        map: [
          { from: { cs: 'tržby', en: 'revenue' }, to: { cs: '[Tržby]', en: '[Revenue]' }, note: { cs: 'synonyma: obrat, prodeje', en: 'synonyms: sales, turnover' } },
          { from: { cs: 'v roce 2026', en: 'in 2026' }, to: { cs: "'Datum'[Rok] = 2026", en: "'Date'[Year] = 2026" } },
        ],
        query: {
          cs: "EVALUATE\nSUMMARIZECOLUMNS (\n    'Datum'[Rok],\n    TREATAS ( { 2025, 2026 }, 'Datum'[Rok] ),\n    \"Tržby\", [Tržby],\n    \"Plnění plánu %\", [Plnění plánu %]\n)",
          en: "EVALUATE\nSUMMARIZECOLUMNS (\n    'Date'[Year],\n    TREATAS ( { 2025, 2026 }, 'Date'[Year] ),\n    \"Revenue\", [Revenue],\n    \"Plan attainment %\", [Plan attainment %]\n)",
        },
        checks: [
          rlsCheck(user),
          { ok: true, text: L({ cs: 'Ověřená odpověď: „Tržby za rok“ (schválil controlling)', en: 'Verified answer: “Revenue for the year” (approved by controlling)' }) },
          { ok: true, text: L({ cs: 'Tržby bez DPH – podle popisu míry v modelu', en: 'Revenue excl. VAT — per the measure description in the model' }) },
        ],
      };
    },
  },
];

const SUGGESTED = ['revenue', 'region', 'eshop', 'margin', 'praha', 'forecast'];

const normalize = (text) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function matchIntent(text) {
  const q = normalize(text);
  for (const intent of INTENTS) if (intent.keys.some((k) => q.includes(k))) return intent.id;
  return null;
}

function unknownAnswer() {
  return {
    unknown: true,
    text: L({
      cs: 'Tuhle otázku v simulaci neumím. Skutečný agent by ji přeložil na dotaz nad modelem – tady zkuste některou z nabízených otázek, nebo se zeptejte na tržby, marži, region, e-shop či Prahu.',
      en: 'This simulation cannot answer that. A real agent would translate it into a query against the model — here, try one of the suggested questions, or ask about revenue, margin, regions, the e-shop or Prague.',
    }),
    intent: { cs: 'Nerozpoznáno', en: 'Not recognised' },
    map: [],
    query: { cs: '-- Žádný dotaz: otázka nebyla rozpoznána.', en: '-- No query: the question was not recognised.' },
    checks: [{ info: true, text: L({ cs: 'Když si agent není jistý, raději se doptá nebo odmítne – nehádá.', en: 'When unsure, the agent asks back or declines — it does not guess.' }) }],
  };
}

function answerFor(msg) {
  const intent = INTENTS.find((x) => x.id === msg.intent);
  return intent ? intent.answer(msg.user) : unknownAnswer();
}

/* ---------- vykreslení ---------- */
// Kostra (lišta, chat, vstup, inspektor) vzniká jednou; překreslují se jen části.
// Pole pro otázku se tak nikdy nepřepíše a na iPadu nezmizí klávesnice.

export function mount(host) {
  let stopTyping = null;
  let pendingTimer = 0;
  let lastCount = -1;

  const userSlot = el('div', { class: 'app-slicer' });
  const bar = el(
    'div',
    { class: 'app-bar' },
    el('div', { class: 'app-id' }, el('span', { class: 'app-badge is-ai' }, 'AI'), el('span', { class: 'app-name' }, t('app')), el('span', { class: 'app-sim' }, t('sim'))),
    userSlot
  );
  const log = el('div', { class: 'ag-log', role: 'log', 'aria-live': 'polite', 'aria-label': t('app'), tabindex: '0' });
  const chips = el('div', { class: 'ag-suggest' }, el('p', { class: 'ag-suggest-label' }, t('suggest')),
    el('div', { class: 'chips' }, ...SUGGESTED.map((id) => {
      const intent = INTENTS.find((x) => x.id === id);
      const b = el('button', { type: 'button', class: 'ag-chip', 'data-fk': `q-${id}` }, L(intent.question));
      b.addEventListener('click', () => ask({ intent: id }));
      return b;
    })));
  const input = el('input', { type: 'text', class: 'ag-input', placeholder: t('placeholder'), 'aria-label': t('inputLabel'), autocomplete: 'off', enterkeyhint: 'send', maxlength: '160' });
  input.value = state.draft;
  input.addEventListener('input', () => {
    state.draft = input.value;
  });
  const form = el('form', { class: 'ag-form' }, input, el('button', { type: 'submit', class: 'btn btn-primary ag-send' }, t('send')));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || state.pending) return;
    input.value = '';
    ask({ intent: matchIntent(text), text });
  });
  const resetSlot = el('div', { class: 'ag-reset' });
  const inspect = el('aside', { class: 'ag-inspect', 'aria-label': t('how') });
  const root = el(
    'div',
    { class: 'app app-agent' },
    bar,
    el('div', { class: 'app-view' },
      el('p', { class: 'app-intro' }, t('simNote')),
      el('div', { class: 'ag-layout' }, el('section', { class: 'ag-chat' }, log, chips, form, resetSlot), inspect))
  );
  host.replaceChildren(root);

  function ask({ intent, text }) {
    if (state.pending) return;
    state.messages.push({ id: ++state.seq, role: 'user', intent, text: text || null });
    const agentMsg = { id: ++state.seq, role: 'agent', intent, user: state.user, fresh: true };
    state.pending = agentMsg;
    state.draft = '';
    renderLog();
    const finish = () => {
      pendingTimer = 0;
      state.messages.push(agentMsg);
      state.pending = null;
      state.selected = agentMsg.id;
      keepFocus(root, () => {
        renderLog();
        renderInspect();
      });
    };
    if (reducedMotion()) finish();
    else pendingTimer = setTimeout(finish, 650);
  }

  function renderUser() {
    userSlot.replaceChildren(
      el('span', { class: 'app-slicer-label' }, t('user')),
      segmented({
        items: [{ id: 'all', label: t('userAll') }, { id: 'mor', label: t('userMor') }],
        value: state.user,
        label: t('user'),
        fk: 'user',
        onChange: (u) => {
          state.user = u;
          keepFocus(root, renderUser);
        },
      })
    );
  }

  function renderLog() {
    if (stopTyping) {
      stopTyping();
      stopTyping = null;
    }
    const nodes = [el('div', { class: 'ag-msg is-agent is-welcome' }, el('p', { class: 'ag-who' }, t('agent')), el('p', { class: 'ag-text' }, t('welcome')))];
    let typing = null;
    for (const m of state.messages) {
      if (m.role === 'user') {
        const intent = INTENTS.find((x) => x.id === m.intent);
        nodes.push(el('div', { class: 'ag-msg is-user' }, el('p', { class: 'ag-who' }, t('you')), el('p', { class: 'ag-text' }, m.text || (intent ? L(intent.question) : ''))));
        continue;
      }
      const a = answerFor(m);
      const textNode = el('p', { class: 'ag-text' });
      if (m.fresh) typing = { node: textNode, text: a.text, msg: m };
      else textNode.textContent = a.text;
      const sel = state.selected === m.id;
      const stepsBtn = el('button', { type: 'button', class: 'ag-steps-btn', 'aria-pressed': String(sel), 'data-fk': `steps-${m.id}` }, t('showSteps'));
      stepsBtn.addEventListener('click', () => {
        state.selected = m.id;
        keepFocus(root, () => {
          renderLog();
          renderInspect();
        });
      });
      const flags = [];
      if (a.verified) flags.push(el('span', { class: 'ag-flag is-ok' }, `✓ ${L({ cs: 'ověřená odpověď', en: 'verified answer' })}`));
      if (a.refused) flags.push(el('span', { class: 'ag-flag is-warn' }, `⚑ ${L({ cs: 'odmítnuto podle pravidel', en: 'declined by the rules' })}`));
      if (m.user !== 'all') flags.push(el('span', { class: 'ag-flag' }, `RLS: ${t('userMor')}`));
      nodes.push(
        el('div', { class: `ag-msg is-agent${sel ? ' is-selected' : ''}` },
          el('p', { class: 'ag-who' }, t('agent')),
          textNode,
          a.table ? answerTable(a.table) : null,
          el('div', { class: 'ag-meta' }, ...flags, stepsBtn))
      );
    }
    if (state.pending) {
      nodes.push(el('div', { class: 'ag-msg is-agent is-pending' }, el('p', { class: 'ag-who' }, t('agent')),
        el('p', { class: 'ag-dots', role: 'status', 'aria-label': t('thinking') }, el('span'), el('span'), el('span'))));
    }
    log.replaceChildren(...nodes);

    const count = state.messages.length + (state.pending ? 1 : 0);
    if (count !== lastCount) log.scrollTop = log.scrollHeight;
    lastCount = count;

    if (state.messages.length) {
      const reset = el('button', { type: 'button', class: 'app-clear', 'data-fk': 'reset' }, t('reset'));
      reset.addEventListener('click', () => {
        if (pendingTimer) clearTimeout(pendingTimer);
        pendingTimer = 0;
        Object.assign(state, { messages: [], selected: null, pending: null });
        renderLog();
        renderInspect();
        input.focus({ preventScroll: true });
      });
      resetSlot.replaceChildren(reset);
    } else {
      resetSlot.replaceChildren();
    }

    if (typing) {
      const { node, text, msg } = typing;
      const stop = typeText(node, text, {
        onDone: () => {
          msg.fresh = false;
          log.scrollTop = log.scrollHeight;
        },
      });
      // když se překreslí dřív, než text doběhne, zobrazí se celý
      stopTyping = () => {
        stop();
        msg.fresh = false;
      };
    }
  }

  function renderInspect() {
    const selMsg = state.messages.find((m) => m.id === state.selected);
    const parts = [el('p', { class: 'dm-kind' }, t('how'))];
    if (!selMsg) {
      parts.push(el('p', { class: 'ag-empty' }, t('howEmpty')));
    } else {
      const a = answerFor(selMsg);
      const step = (n, title, ...body) => el('li', { class: 'ag-step' }, el('p', { class: 'ag-step-title' }, el('span', { class: 'ag-step-n', 'aria-hidden': 'true' }, String(n)), title), ...body);
      parts.push(
        el('ol', { class: 'ag-steps' },
          step(1, t('s1'), el('p', { class: 'ag-step-text' }, L(a.intent))),
          step(2, t('s2'), a.map.length
            ? el('ul', { class: 'ag-map' }, ...a.map.map((x) => el('li', { class: x.warn ? 'is-warn' : '' },
              el('span', { class: 'ag-from' }, quote(L(x.from))), el('span', { class: 'ag-arrow', 'aria-hidden': 'true' }, '→'), el('code', {}, L(x.to)), x.note ? el('small', {}, L(x.note)) : null)))
            : el('p', { class: 'ag-step-text' }, '—')),
          step(3, t('s3'), codeBlock(L(a.query), 'dax')),
          step(4, t('s4'), el('ul', { class: 'ag-checks' }, ...a.checks.map((c) => el('li', { class: c.info ? 'is-info' : c.ok ? 'is-ok' : 'is-bad' },
            el('span', { 'aria-hidden': 'true' }, c.info ? 'ℹ' : c.ok ? '✓' : '✕'), c.text)))),
          step(5, t('s5'), el('p', { class: 'ag-step-text' }, t('source'))))
      );
    }
    inspect.replaceChildren(...parts);
  }

  renderUser();
  renderLog();
  renderInspect();

  return () => {
    if (stopTyping) stopTyping();
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      pendingTimer = 0;
      if (state.pending) {
        state.pending.fresh = false;
        state.messages.push(state.pending);
        state.selected = state.pending.id;
        state.pending = null;
      }
    }
    host.replaceChildren();
  };
}

function answerTable({ head, rows }) {
  return el(
    'div',
    { class: 'dv-table-wrap ag-table-wrap' },
    el('table', { class: 'ag-table' },
      el('thead', {}, el('tr', {}, ...head.map((h, i) => el('th', { scope: 'col', class: i ? 'num' : '' }, h)))),
      el('tbody', {}, ...rows.map((r) => el('tr', {}, ...r.map((c, i) => (i ? el('td', { class: 'num' }, c) : el('th', { scope: 'row' }, c)))))))
  );
}
