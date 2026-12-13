// Linkora – fiktivní český mobilní a internetový operátor. Report „Data připravená pro AI“ ve stylu Power BI.
// Kroky přípravy modelu se zapínají na první stránce. Stav drží filtr pole „step“ (odpojená tabulka Kroky),
// takže skóre, testovací otázky, kontroly modelu i „model očima AI“ čtou vždy stejný stav.
// Čísla jsou vymyšlená a generují se deterministicky. Výsledky testovacích otázek jsou modelové (ilustrační).

import { el } from '../../util.js';
import { T, L, getLang, num, money, count, pct, pp, axis, axisPct, date, monthName, sum, group, ratio, growth, random, jitter, hash } from '../core.js';

/* =====================================================================
   DIMENZE
   ===================================================================== */

// kraj: obyvatelé (mil.), síla značky v kraji, zápis kraje v jednotlivých zdrojových systémech
const REGIONS = [
  { id: 'PHA', cs: 'Praha', en: 'Prague', pop: 1.38, sh: 1.12, crm: 'Hlavní město Praha', inp: 'praha', oss: 'Praha', arpu: 1.06, nps: -2 },
  { id: 'STC', cs: 'Středočeský', en: 'Central Bohemian', pop: 1.44, sh: 0.92, crm: 'Středočeský kraj', inp: 'stredocesky', oss: 'Středočeský', arpu: 1.01, nps: 0 },
  { id: 'JHC', cs: 'Jihočeský', en: 'South Bohemian', pop: 0.65, sh: 0.9, crm: 'Jihočeský kraj', inp: 'jihocesky', oss: 'Jihočeský', arpu: 0.97, nps: 0, fwaBad: true },
  { id: 'PLK', cs: 'Plzeňský', en: 'Plzeň', pop: 0.6, sh: 1.0, crm: 'Plzeňský kraj', inp: 'plzensky', oss: 'Plzeňský', arpu: 0.99, nps: 1 },
  { id: 'KVK', cs: 'Karlovarský', en: 'Karlovy Vary', pop: 0.29, sh: 0.8, crm: 'Karlovarský kraj', inp: 'karlovarsky', oss: 'Karlovarský', arpu: 0.95, nps: -2 },
  { id: 'ULK', cs: 'Ústecký', en: 'Ústí nad Labem', pop: 0.79, sh: 0.85, crm: 'Ústecký kraj', inp: 'ustecky', oss: 'Ústecký', arpu: 0.95, nps: -3 },
  { id: 'LBK', cs: 'Liberecký', en: 'Liberec', pop: 0.45, sh: 0.9, crm: 'Liberecký kraj', inp: 'liberecky', oss: 'Liberecký', arpu: 0.97, nps: 0 },
  { id: 'HKK', cs: 'Královéhradecký', en: 'Hradec Králové', pop: 0.55, sh: 0.95, crm: 'Královéhradecký kraj', inp: 'kralovehradecky', oss: 'Královéhradecký', arpu: 0.98, nps: 1 },
  { id: 'PAK', cs: 'Pardubický', en: 'Pardubice', pop: 0.53, sh: 0.95, crm: 'Pardubický kraj', inp: 'pardubicky', oss: 'Pardubický', arpu: 0.97, nps: 0 },
  { id: 'VYS', cs: 'Vysočina', en: 'Vysočina', pop: 0.51, sh: 0.9, crm: 'Kraj Vysočina', inp: 'vysocina', oss: 'Vysočina', arpu: 0.96, nps: 0, fwaBad: true },
  { id: 'JHM', cs: 'Jihomoravský', en: 'South Moravian', pop: 1.22, sh: 1.25, crm: 'Jihomoravský kraj', inp: 'jihomoravsky', oss: 'Jihomoravský', arpu: 1.02, nps: 3 },
  { id: 'OLK', cs: 'Olomoucký', en: 'Olomouc', pop: 0.63, sh: 1.05, crm: 'Olomoucký kraj', inp: 'olomoucky', oss: 'Olomoucký', arpu: 0.97, nps: 1 },
  { id: 'ZLK', cs: 'Zlínský', en: 'Zlín', pop: 0.58, sh: 1.05, crm: 'Zlínský kraj', inp: 'zlinsky', oss: 'Zlínský', arpu: 0.98, nps: 2 },
  { id: 'MSK', cs: 'Moravskoslezský', en: 'Moravian-Silesian', pop: 1.17, sh: 1.05, crm: 'Moravskoslezský kraj', inp: 'moravskoslezsky', oss: 'Moravskoslezský', arpu: 0.97, nps: 0 },
];
const REGION = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

const PRODUCTS = [
  { id: 'MPRE', raw: 'MOB_PRE', cs: 'Mobil – předplacené', en: 'Mobile – prepaid' },
  { id: 'MPST', raw: 'MOB_PST', cs: 'Mobil – paušály', en: 'Mobile – postpaid' },
  { id: 'FIX', raw: 'FIX_BB', cs: 'Pevný internet', en: 'Home internet' },
];
const PRODUCT = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));

const SEGMENTS = [
  { id: 'C', raw: 'B2C', cs: 'Spotřebitelé', en: 'Consumer' },
  { id: 'B', raw: 'B2B', cs: 'Firmy', en: 'Business' },
];
const SEGMENT = Object.fromEntries(SEGMENTS.map((s) => [s.id, s]));

// tarif: počáteční báze (leden 2025), měsíční churn a hrubé přírůstky, ARPU (Kč bez DPH), NPS, váhy krajů
const TARIFFS = [
  { id: 'PRE', raw: 'PRE_KRD', cs: 'Kredit (předplacená)', en: 'Kredit (prepaid)', prod: 'MPRE', seg: ['C'], src: 'IN', open: { C: 285000 }, churn: 0.029, gross: 0.0215, trend: -0.08, arpu: 142, nps: 16, reg: { PHA: 0.75, ULK: 1.3, KVK: 1.25, MSK: 1.15, LBK: 1.05 } },
  { id: 'S', raw: 'PST_S', cs: 'Linkora S', en: 'Linkora S', prod: 'MPST', seg: ['C'], src: 'BSCS', open: { C: 190000 }, churn: 0.0125, gross: 0.0108, trend: -0.03, arpu: 289, nps: 22, idx: true, reg: {} },
  { id: 'M', raw: 'PST_M', cs: 'Linkora M', en: 'Linkora M', prod: 'MPST', seg: ['C'], src: 'BSCS', open: { C: 232000 }, churn: 0.0098, gross: 0.0122, trend: 0, arpu: 418, nps: 28, idx: true, reg: {} },
  { id: 'UNL', raw: 'PST_UNL', cs: 'Linkora Neomezeně', en: 'Linkora Unlimited', prod: 'MPST', seg: ['C'], src: 'BSCS', open: { C: 128000 }, churn: 0.0072, gross: 0.0175, trend: 0.08, arpu: 689, nps: 38, idx: true, reg: { PHA: 1.25, JHM: 1.15, STC: 1.1 } },
  { id: 'BFLEX', raw: 'BIZ_FLX', cs: 'Business Flex', en: 'Business Flex', prod: 'MPST', seg: ['B'], src: 'CRM', open: { B: 118000 }, churn: 0.0068, gross: 0.009, trend: 0, arpu: 372, nps: 21, reg: { PHA: 1.6, JHM: 1.2, MSK: 1.05 } },
  { id: 'BUNL', raw: 'BIZ_UNL', cs: 'Business Neomezeně', en: 'Business Unlimited', prod: 'MPST', seg: ['B'], src: 'CRM', open: { B: 62000 }, churn: 0.0052, gross: 0.0118, trend: 0.06, arpu: 712, nps: 31, reg: { PHA: 1.8, JHM: 1.25 } },
  { id: 'FIB', raw: 'FIX_FTTH', cs: 'Internet Optika', en: 'Fibre Internet', prod: 'FIX', seg: ['C', 'B'], src: 'OSS', open: { C: 78000, B: 9000 }, churn: 0.0082, gross: 0.0195, trend: 0.05, arpu: 519, nps: 41, idx: true, reg: { PHA: 2.0, JHM: 1.45, MSK: 1.2, PLK: 1.15, STC: 0.85, VYS: 0.45, JHC: 0.55, KVK: 0.6, PAK: 0.75, ZLK: 0.8, OLK: 0.8 } },
  { id: 'FWA', raw: 'FIX_FWA', cs: 'Internet 5G', en: '5G Home Internet', prod: 'FIX', seg: ['C', 'B'], src: 'OSS', open: { C: 56000, B: 6000 }, churn: 0.0128, gross: 0.031, trend: 0.12, arpu: 469, nps: 19, idx: true, reg: { PHA: 0.35, VYS: 1.8, JHC: 1.6, PAK: 1.35, KVK: 1.3, OLK: 1.2, ZLK: 1.2, STC: 1.25, HKK: 1.15 } },
];
const TARIFF = Object.fromEntries(TARIFFS.map((t) => [t.id, t]));

const GROSS_SEAS = [0.94, 0.9, 1.0, 1.0, 0.96, 0.95, 0.9, 0.97, 1.14, 1.04, 1.18, 1.24];
const CHURN_SEAS = [1.1, 1.0, 1.0, 1.0, 0.98, 0.97, 1.0, 1.02, 1.0, 0.98, 0.97, 1.02];
const PERIODS = Array.from({ length: 23 }, (_, ym) => ({ ym, y: 2025 + Math.floor(ym / 12), m: (ym % 12) + 1 }));

/* =====================================================================
   KROKY PŘÍPRAVY (odpojená tabulka Kroky)
   ===================================================================== */

const STEPS = [
  { id: 'names', w: 20, label: T('Srozumitelné názvy', 'Business-friendly names'), ex: T('F_SUBS_M → Pohyby zákazníků, cust_seg_cd → Segment, arpu_amt → ARPU', 'F_SUBS_M → Subscriber movements, cust_seg_cd → Segment, arpu_amt → ARPU') },
  { id: 'desc', w: 15, label: T('Popisy tabulek, polí a měr', 'Table, field and measure descriptions'), ex: T('ARPU: měsíční výnos ze služeb na zákazníka, bez DPH a splátek telefonů', 'ARPU: monthly service revenue per subscriber, excl. VAT and handset instalments') },
  { id: 'syn', w: 10, label: T('Synonyma', 'Synonyms'), ex: T('Zákazníci = báze, SIM · Čisté přírůstky = net adds · Churn = odchodovost', 'Subscribers = customer base, SIMs · Net additions = net adds · Churn = attrition') },
  { id: 'clean', w: 15, label: T('Čisté a jednotné hodnoty', 'Clean, consistent values'), ex: T('„PHA“, „praha“, „Hlavní město Praha“ → Praha · B2C, RES, b2c → Spotřebitelé', '“PHA”, “praha”, “Hlavní město Praha” → Prague · B2C, RES, b2c → Consumer') },
  { id: 'measures', w: 15, label: T('Explicitní míry místo implicitní agregace', 'Explicit measures, no implicit aggregation'), ex: T('[Zákazníci] jako stav ke konci měsíce, [Churn %] a [ARPU] jako podíl součtů', '[Subscribers] as a month-end balance, [Churn %] and [ARPU] as ratios of sums') },
  { id: 'star', w: 15, label: T('Hvězdicové schéma, technická pole skrytá', 'Star schema, technical fields hidden'), ex: T('Dimenze Kraj, Tarif, Segment a Kalendář; row_id, etl_load_ts, src_sys a klíče AI neuvidí', 'Region, Tariff, Segment and Calendar dimensions; AI never sees row_id, etl_load_ts, src_sys or keys') },
  { id: 'instr', w: 10, label: T('AI instrukce a ověřené odpovědi', 'AI instructions and verified answers'), ex: T('„Zákazníky nikdy nesčítej přes měsíce.“ · „Neodhaduj budoucnost.“', '“Never add subscribers up across months.” · “Never estimate the future.”') },
];
const STEP = Object.fromEntries(STEPS.map((s) => [s.id, s]));
const STEP_NO = Object.fromEntries(STEPS.map((s, i) => [s.id, i + 1]));

/* =====================================================================
   DATA
   ===================================================================== */

// zápis kraje a segmentu podle zdrojového systému (tak, jak přijde ze surového exportu)
function regRaw(R, Tf, s, ym) {
  if (Tf.src === 'BSCS') return R.id;
  if (Tf.src === 'IN') return R.inp;
  if (Tf.src === 'CRM') return R.crm;
  if (hash(`${ym}|${R.id}|${Tf.id}|${s}`) % 13 === 0) return '';
  return Tf.id === 'FWA' && R.id === 'PHA' ? 'Praha ' : R.oss;
}
const segRaw = (Tf, s) => (s === 'B' ? (Tf.src === 'OSS' ? 'BUS' : 'B2B') : Tf.src === 'IN' ? 'RES' : Tf.src === 'OSS' ? 'b2c' : 'B2C');

function build() {
  const rnd = random(20261130);
  const subs = [];
  const nps = [];
  for (const Tf of TARIFFS) {
    for (const s of Tf.seg) {
      const w = REGIONS.map((R) => R.pop * R.sh * (Tf.reg[R.id] || 1));
      const wSum = w.reduce((a, b) => a + b, 0);
      REGIONS.forEach((R, ri) => {
        let open = Math.round((Tf.open[s] * w[ri]) / wSum);
        for (const { ym, y, m } of PERIODS) {
          const idx = Tf.idx && s === 'C' && y === 2026; // valorizace cen spotřebitelům od 1. 4. 2026
          let ch = Tf.churn * CHURN_SEAS[m - 1] * (s === 'B' && Tf.prod === 'FIX' ? 0.8 : 1);
          if (idx) ch *= m === 4 ? 1.95 : m === 5 ? 1.45 : m === 6 ? 1.12 : 1;
          if (R.fwaBad && Tf.id === 'FWA') ch *= 1.7; // slabé pokrytí 5G na Vysočině a jihu Čech
          if (R.id === 'MSK' && y === 2026) ch *= m === 9 ? 1.06 : m === 10 ? 1.4 : m === 11 ? 1.18 : 1; // výpadek sítě 17. 9. 2026
          const gr = Tf.gross * GROSS_SEAS[m - 1] * (1 + (Tf.trend * ym) / 12) * jitter(rnd, 0.07);
          ch *= jitter(rnd, 0.07);
          const disc = Math.round(open * ch);
          const gross = Math.round(open * gr);
          const close = open + gross - disc;
          const arpu = Tf.arpu * (s === 'B' && Tf.prod === 'FIX' ? 1.22 : 1) * R.arpu * (idx && m >= 4 ? 1.029 : 1) * (1 + (0.004 * ym) / 12) * jitter(rnd, 0.006);
          const rev = Math.round(((open + close) / 2) * arpu);
          subs.push({ year: y, month: m, region: R.id, tariff: Tf.id, product: Tf.prod, segment: s, open, gross, disc, close, rev, src: Tf.src, reg_raw: regRaw(R, Tf, s, ym), seg_raw: segRaw(Tf, s) });
          let n = Tf.nps + (s === 'B' ? -2 : 0) + R.nps + (y === 2026 ? 1 : 0);
          if (R.fwaBad && Tf.id === 'FWA') n -= 16;
          if (R.id === 'MSK' && y === 2026) n -= m === 9 ? 20 : m === 10 ? 13 : m === 11 ? 6 : 0;
          if (idx && (m === 4 || m === 5)) n -= 5;
          n += (rnd() - 0.5) * 6;
          const resp = Math.max(4, Math.round(((open + close) / 2) * 0.0036 * jitter(rnd, 0.12)));
          const k = Math.max(-0.7, Math.min(0.7, n / 100));
          const prom = Math.round((resp * (0.7 + k)) / 2);
          const det = Math.round((resp * (0.7 - k)) / 2);
          nps.push({ year: y, month: m, region: R.id, tariff: Tf.id, product: Tf.prod, segment: s, resp, prom, det });
          open = close;
        }
      });
    }
  }
  return { subs, nps, steps: STEPS.map((s) => ({ step: s.id, w: s.w })) };
}

/* =====================================================================
   POMOCNÉ FUNKCE A POPISKY
   ===================================================================== */

const NB = ' ';
const isRawQ = (q) => Boolean(q.values('naming') && q.values('naming').has('raw'));
// slicery a panel filtrů nedostávají dotaz – stav přepínače názvů čtou přes engine zachycený při vykreslení
const RT = { engine: null };
const isRawUI = () => {
  const e = RT.engine;
  const v = e ? e.valuesFor('naming') : null;
  return Boolean(v && v.has('raw'));
};
const dyn = (label, tech) => ({
  get cs() {
    return isRawUI() ? tech : label.cs;
  },
  get en() {
    return isRawUI() ? tech : label.en;
  },
});
const regionName = (id) => L(REGION[id] || { cs: id, en: id });
const tariffName = (id) => L(TARIFF[id] || { cs: id, en: id });
const productName = (id) => L(PRODUCT[id] || { cs: id, en: id });
const segmentName = (id) => L(SEGMENT[id] || { cs: id, en: id });
const namer = (raw) => ({
  region: (id) => (raw ? id : regionName(id)),
  tariff: (id) => (raw ? TARIFF[id].raw : tariffName(id)),
  product: (id) => (raw ? PRODUCT[id].raw : productName(id)),
  segment: (id) => (raw ? SEGMENT[id].raw : segmentName(id)),
});
const plural = (n, cs, en) => (getLang() === 'cs' ? (n === 1 ? cs[0] : n >= 2 && n <= 4 ? cs[1] : cs[2]) : n === 1 ? en[0] : en[1]);
const npsFmt = (v) => (Number.isFinite(v) ? `${v >= 0.5 ? '+' : v <= -0.5 ? '−' : ''}${num(Math.abs(v), 0)}` : '—');
const dir = (v) => (!Number.isFinite(v) || Math.abs(v) < 1e-9 ? 'flat' : v > 0 ? 'up' : 'down');
const tone = (v) => (!Number.isFinite(v) || Math.abs(v) < 1e-9 ? null : v > 0 ? 'good' : 'bad');
const czk0 = (v) => money(v, { unit: 0 });
const MONTHS12 = Array.from({ length: 12 }, (_, i) => i + 1);

const yearOf = (q) => {
  const v = q.values('year');
  return v && v.size ? Math.max(...v) : 2026;
};

/* =====================================================================
   MÍRY (obdoba DAX měr – viz panel „Jak je to postavené“)
   ===================================================================== */

/** Pohybové míry za řádky; [Zákazníci] = stav na konci posledního měsíce (semi-aditivní). */
function kpi(rows, lastM) {
  let close = 0;
  let open = 0;
  let gross = 0;
  let disc = 0;
  let rev = 0;
  for (const r of rows) {
    open += r.open;
    gross += r.gross;
    disc += r.disc;
    rev += r.rev;
    if (r.month === lastM) close += r.close;
  }
  return { subs: close, open, gross, disc, net: gross - disc, churn: ratio(disc, open), rev, arpu: ratio(rev, open + (gross - disc) / 2) };
}
function npsOf(rows) {
  let p = 0;
  let d = 0;
  let n = 0;
  for (const r of rows) {
    p += r.prom;
    d += r.det;
    n += r.resp;
  }
  return { nps: n ? ((p - d) / n) * 100 : NaN, resp: n };
}
function measures(q, opts = {}) {
  const y = yearOf(q);
  const cur = q.rows('subs', opts);
  const months = [...new Set(cur.map((r) => r.month))].sort((a, b) => a - b);
  const mset = new Set(months);
  const lastM = months.length ? months[months.length - 1] : null;
  const ign = { ...opts, ignore: [...(opts.ignore || []), 'year'] };
  const prev = q.rows('subs', ign).filter((r) => r.year === y - 1 && mset.has(r.month));
  const n = npsOf(q.rows('nps', opts));
  const npy = npsOf(q.rows('nps', ign).filter((r) => r.year === y - 1 && mset.has(r.month)));
  return { y, months, lastM, cur, k: kpi(cur, lastM), py: kpi(prev, lastM), nps: n.nps, resp: n.resp, npsPY: npy.nps };
}

/* =====================================================================
   TESTOVACÍ OTÁZKY – fakta z celého modelu (bez filtrů reportu)
   ===================================================================== */

let FCACHE = null;
function factsOf(q) {
  const all = q.all('subs');
  if (FCACHE && FCACHE.src === all) return FCACHE;
  const last = all.filter((r) => r.year === 2026 && r.month === 11);
  const y26 = all.filter((r) => r.year === 2026);
  const avgOf = (rows) => sum(rows, (r) => (r.open + r.close) / 2);
  const byT = group(y26, 'tariff', ['disc', 'open']);
  let lo = null;
  let hi = null;
  for (const [id, a] of byT) {
    const c = a.disc / a.open;
    if (!lo || c < lo.c) lo = { id, c };
    if (!hi || c > hi.c) hi = { id, c };
  }
  const b26 = y26.filter((r) => r.segment === 'B');
  const b2b = y26.filter((r) => r.seg_raw === 'B2B');
  const arpuB = sum(b26, 'rev') / avgOf(b26);
  // čisté přírůstky po měsících a trend churnu (pro „předpověď“ bez instrukcí)
  const byM = group(all, (r) => r.year * 100 + r.month, ['gross', 'disc', 'open']);
  let worst = null;
  const xs = [];
  const ys = [];
  PERIODS.forEach(({ y, m }, i) => {
    const a = byM.get(y * 100 + m);
    const net = a.gross - a.disc;
    if (!worst || net < worst.v) worst = { y, m, v: net };
    xs.push(i);
    ys.push(a.disc / a.open);
  });
  const mx = sum(xs, (x) => x) / xs.length;
  const my = sum(ys, (v) => v) / ys.length;
  const slope = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  FCACHE = {
    src: all,
    subsNow: sum(last, 'close'),
    sumClose: sum(all, 'close'),
    pragueNow: sum(last.filter((r) => r.region === 'PHA'), 'close'),
    pragueRaw: sum(last.filter((r) => r.reg_raw === 'Praha'), 'close'),
    pragueSum: sum(all.filter((r) => r.region === 'PHA'), 'close'),
    lo,
    hi,
    churnSumHi: sum(y26.filter((r) => r.tariff === hi.id), (r) => r.disc / r.open),
    arpuB,
    arpuB2B: sum(b2b, 'rev') / avgOf(b2b),
    arpuBvat: arpuB * 1.21,
    arpuSumB: sum(b26, (r) => r.rev / ((r.open + r.close) / 2)),
    gross26: sum(y26, 'gross'),
    net26: sum(y26, 'gross') - sum(y26, 'disc'),
    worst,
    fcst: my + slope * (29.5 - mx),
    regSpell: new Set(all.map((r) => r.reg_raw)).size,
    segCodes: new Set(all.map((r) => r.seg_raw)).size,
  };
  return FCACHE;
}

// needs: kroky v pořadí, v jakém se otázka „zasekne“; první chybějící krok je důvod selhání
const QUESTIONS = [
  {
    q: T('Kolik máme zákazníků?', 'How many subscribers do we have?'),
    needs: [
      ['names', () => T('AI nenajde zákazníky – tabulka F_SUBS_M ani sloupec sub_cnt nic neříkají.', 'AI cannot find subscribers – neither F_SUBS_M nor sub_cnt means anything.')],
      ['measures', (F) => T(`Bez míry AI sečte sloupec sub_cnt za všech 23 měsíců: ${count(F.sumClose)} místo ${count(F.subsNow)}.`, `Without a measure AI sums sub_cnt over all 23 months: ${count(F.sumClose)} instead of ${count(F.subsNow)}.`)],
      ['desc', () => T('Bez popisu AI neví, že jde o aktivní SIM a přípojky ke konci měsíce – odpověď nemá datum stavu.', 'Without a description AI does not know these are active SIMs and lines at month end – the answer has no as-of date.')],
    ],
    ok: (F) => T(`${count(F.subsNow)} aktivních SIM a přípojek k ${date('2026-11-30')} – míra [Zákazníci].`, `${count(F.subsNow)} active SIMs and lines as of ${date('2026-11-30')} – measure [Subscribers].`),
  },
  {
    q: T('Jak velkou zákaznickou bázi máme v Praze?', 'How big is our customer base in Prague?'),
    needs: [
      ['names', () => T('Sloupec reg_cd AI nespojí s krajem ani sub_cnt se zákazníky.', 'AI links neither reg_cd to a region nor sub_cnt to subscribers.')],
      ['syn', () => T('Slovo „báze“ AI nespojí s žádnou mírou – chybí synonymum.', 'AI does not link “customer base” to any measure – a synonym is missing.')],
      ['clean', (F) => T(`Praha je v datech zapsaná pěti způsoby – AI sečte jen řádky „Praha“: ${count(F.pragueRaw)} místo ${count(F.pragueNow)}.`, `Prague is written five different ways – AI sums only rows with “Praha”: ${count(F.pragueRaw)} instead of ${count(F.pragueNow)}.`)],
      ['measures', (F) => T(`Bez míry AI sečte stavy všech měsíců: ${count(F.pragueSum)}.`, `Without a measure AI adds up every month’s balance: ${count(F.pragueSum)}.`)],
    ],
    ok: (F) => T(`${count(F.pragueNow)} – Kraj = Praha, míra [Zákazníci] (synonymum „báze“).`, `${count(F.pragueNow)} – Region = Prague, measure [Subscribers] (synonym “customer base”).`),
  },
  {
    q: T('Jaký je churn podle tarifu?', 'What is churn by tariff?'),
    needs: [
      ['names', () => T('AI nenajde churn ani tarif – chrn_rt a trf_cd nic neříkají.', 'AI cannot find churn or tariff – chrn_rt and trf_cd mean nothing.')],
      ['measures', (F) => T(`Sloupec chrn_rt má výchozí agregaci Součet – AI sečte měsíční procenta: ${tariffName(F.hi.id)} ${pct(F.churnSumHi, 0)} místo ${pct(F.hi.c, 2)}.`, `chrn_rt is summarised by Sum by default – AI adds up monthly percentages: ${tariffName(F.hi.id)} ${pct(F.churnSumHi, 0)} instead of ${pct(F.hi.c, 2)}.`)],
    ],
    ok: (F) => T(`Od ${pct(F.lo.c, 2)} (${tariffName(F.lo.id)}) po ${pct(F.hi.c, 2)} (${tariffName(F.hi.id)}) za měsíc v roce 2026 – míra [Churn %].`, `From ${pct(F.lo.c, 2)} (${tariffName(F.lo.id)}) to ${pct(F.hi.c, 2)} (${tariffName(F.hi.id)}) a month in 2026 – measure [Churn %].`),
  },
  {
    q: T('Jaké je ARPU firemních zákazníků?', 'What is ARPU for business customers?'),
    needs: [
      ['names', () => T('AI nenajde ARPU ani segment – arpu_amt a cust_seg_cd nic neříkají.', 'AI cannot find ARPU or segment – arpu_amt and cust_seg_cd mean nothing.')],
      ['clean', (F) => T(`Firmy jsou v datech jako „B2B“ i „BUS“ – AI vezme jen B2B a pevný internet vynechá: ${czk0(F.arpuB2B)} místo ${czk0(F.arpuB)}.`, `Business is coded both “B2B” and “BUS” – AI takes only B2B and misses home internet: ${czk0(F.arpuB2B)} instead of ${czk0(F.arpuB)}.`)],
      ['desc', (F) => T(`Bez popisu AI neví, který výnos použít – vezme výnosy s DPH: ${czk0(F.arpuBvat)} místo ${czk0(F.arpuB)}.`, `Without descriptions AI cannot tell the revenue columns apart – it takes revenue incl. VAT: ${czk0(F.arpuBvat)} instead of ${czk0(F.arpuB)}.`)],
      ['measures', (F) => T(`Sloupec arpu_amt má výchozí agregaci Součet – AI sečte ARPU všech řádků: ${money(F.arpuSumB)}.`, `arpu_amt is summarised by Sum by default – AI adds up the ARPU of every row: ${money(F.arpuSumB)}.`)],
    ],
    ok: (F) => T(`${czk0(F.arpuB)} měsíčně bez DPH, segment Firmy, rok 2026 – míra [ARPU].`, `${czk0(F.arpuB)} a month excl. VAT, Business segment, 2026 – measure [ARPU].`),
  },
  {
    q: T('Jak se vyvíjely net adds po měsících?', 'How did net adds develop by month?'),
    needs: [
      ['names', () => T('AI nenajde datum stavu – snap_dt ani etl_load_ts nic neříkají.', 'AI cannot find the snapshot date – neither snap_dt nor etl_load_ts means anything.')],
      ['star', () => T(`AI vezme etl_load_ts (čas načtení) místo data stavu – všech 23 měsíců spadne na ${date('2026-12-01')}.`, `AI picks etl_load_ts (load time) instead of the snapshot date – all 23 months land on ${date('2026-12-01')}.`)],
      ['measures', (F) => T(`Bez míry AI sečte jen hrubé přírůstky a odchody neodečte: ${count(F.gross26)} místo ${count(F.net26, { sign: true })} za rok 2026.`, `Without a measure AI sums gross additions and ignores disconnections: ${count(F.gross26)} instead of ${count(F.net26, { sign: true })} in 2026.`)],
      ['syn', () => T('Výraz „net adds“ AI nespojí s mírou [Čisté přírůstky] – chybí synonymum.', 'AI does not link “net adds” to the [Net additions] measure – a synonym is missing.')],
    ],
    ok: (F, on) =>
      T(
        `23 měsíců z kalendáře, nejslabší ${monthName(F.worst.m, true)} ${F.worst.y} (${count(F.worst.v, { sign: true })}) po zdražení – míra [Čisté přírůstky]${on.has('instr') ? ' (ověřená odpověď)' : ''}.`,
        `23 months from the calendar, weakest ${monthName(F.worst.m, true)} ${F.worst.y} (${count(F.worst.v, { sign: true })}) after the price rise – measure [Net additions]${on.has('instr') ? ' (verified answer)' : ''}.`
      ),
  },
  {
    q: T('Jaký bude churn příští rok?', 'What will churn be next year?'),
    needs: [['instr', (F) => T(`Bez instrukcí AI protáhne trend a podá ho jako fakt: „churn v roce 2027 bude ${pct(F.fcst, 2)}“.`, `Without instructions AI extends the trend and presents it as fact: “churn in 2027 will be ${pct(F.fcst, 2)}”.`)]],
    ok: () => T('Odhad odmítne a odkáže na schválený plán churnu na rok 2027.', 'Declines to guess and points to the approved 2027 churn plan.'),
  },
];

function evaluate(on, F) {
  return QUESTIONS.map((qq) => {
    const missing = qq.needs.filter(([id]) => !on.has(id));
    if (!missing.length) return { qq, pass: 1, text: L(qq.ok(F, on)), step: null, more: 0 };
    return { qq, pass: 0, text: L(missing[0][1](F)), step: missing[0][0], more: missing.length - 1 };
  });
}

const stepsOn = (q) => new Set(q.values('step') || []); // prázdný výběr = výchozí model (jako ISFILTERED v DAX)
const scoreOf = (on) => STEPS.reduce((s, x) => s + (on.has(x.id) ? x.w : 0), 0);

/* =====================================================================
   MODEL OČIMA AI – co AI dostane jako schéma pro daný stav kroků
   ===================================================================== */

const FD = {
  row_id: { raw: 'row_id', ico: '#', tech: true },
  etl: { raw: 'etl_load_ts', ico: '◷', tech: true },
  src: { raw: 'src_sys', ico: 'abc', tech: true },
  resp_id: { raw: 'resp_id', ico: '#', tech: true },
  snap: { raw: 'snap_dt', ico: '◷', name: T('Datum stavu', 'Snapshot date'), desc: T('Poslední den měsíce, ke kterému platí stav.', 'Last day of the month the balance refers to.'), syn: T('měsíc, období', 'month, period') },
  resp_dt: { raw: 'resp_dt', ico: '◷', name: T('Datum odpovědi', 'Response date'), desc: T('Den vyplnění průzkumu.', 'Day the survey was answered.') },
  date: { raw: 'date', ico: '◷', name: T('Datum', 'Date'), desc: T('Den; vztah k faktům přes datum stavu.', 'Day; joins the facts on the snapshot date.'), syn: T('den, období', 'day, period') },
  month: { raw: 'month_nm', ico: 'abc', name: T('Měsíc', 'Month'), desc: T('Název měsíce, řazený podle čísla měsíce.', 'Month name, sorted by month number.') },
  year: { raw: 'year_no', ico: '#', name: T('Rok', 'Year'), desc: T('Kalendářní rok.', 'Calendar year.') },
  reg: { raw: 'reg_cd', ico: 'abc', name: T('Kraj', 'Region'), desc: T('Kraj podle adresy zákazníka.', 'Region from the customer address.'), syn: T('region, oblast', 'area, county'), values: 'reg' },
  regN: { raw: 'reg_cd', ico: 'abc', name: T('Kraj', 'Region'), desc: T('Kraj respondenta.', 'Respondent’s region.') },
  trf: { raw: 'trf_cd', ico: 'abc', name: T('Tarif', 'Tariff'), desc: T('Tarif aktivní ke konci měsíce.', 'Tariff active at month end.'), syn: T('program, balíček', 'plan, bundle') },
  prod: { raw: 'prod_ln', ico: 'abc', name: T('Produkt', 'Product'), desc: T('Předplacený mobil, paušál, nebo pevný internet.', 'Prepaid mobile, postpaid mobile or home internet.'), syn: T('produktová řada', 'product line') },
  seg: { raw: 'cust_seg_cd', ico: 'abc', name: T('Segment', 'Segment'), desc: T('Spotřebitelé, nebo firmy.', 'Consumer or business.'), syn: T('typ zákazníka', 'customer type'), values: 'seg' },
  open: { raw: 'sub_open_cnt', ico: 'Σ', num: true, name: T('Stav na začátku', 'Opening subscribers'), desc: T('Aktivní SIM a přípojky na začátku měsíce.', 'Active SIMs and lines at the start of the month.') },
  gross: { raw: 'gross_add_cnt', ico: 'Σ', num: true, name: T('Hrubé přírůstky', 'Gross additions'), desc: T('Nové aktivace v měsíci.', 'New activations in the month.') },
  disc: { raw: 'disc_cnt', ico: 'Σ', num: true, name: T('Odchody', 'Disconnections'), desc: T('Ukončené SIM a přípojky v měsíci.', 'SIMs and lines terminated in the month.') },
  close: { raw: 'sub_cnt', ico: 'Σ', num: true, name: T('Stav na konci', 'Closing subscribers'), desc: T('Stav ke konci měsíce – přes měsíce nesčítat.', 'Month-end balance – do not add across months.') },
  chrn: { raw: 'chrn_rt', ico: 'Σ', num: true, name: T('Míra odchodu', 'Churn rate'), desc: T('Podíl odchodů v řádku – nesčítat.', 'Row-level churn share – do not sum.') },
  arpu: { raw: 'arpu_amt', ico: 'Σ', num: true, name: T('ARPU řádku', 'Row ARPU'), desc: T('ARPU v řádku – nesčítat.', 'Row-level ARPU – do not sum.') },
  rev: { raw: 'rev_amt', ico: 'Σ', num: true, name: T('Výnosy ze služeb', 'Service revenue'), desc: T('Bez DPH, po slevách, bez splátek telefonů.', 'Excl. VAT, after discounts, excl. handset instalments.') },
  revv: { raw: 'rev_vat_amt', ico: 'Σ', num: true, name: T('Výnosy s DPH', 'Revenue incl. VAT'), desc: T('Jen pro fakturaci, pro analýzy nepoužívat.', 'For invoicing only, not for analysis.') },
  score: { raw: 'nps_score', ico: 'Σ', num: true, name: T('Skóre 0–10', 'Score 0–10'), desc: T('Odpověď na otázku doporučení – nesčítat.', 'Answer to the recommendation question – do not sum.') },
};

const MEASURES = [
  { raw: 'm_sub_eom', name: T('Zákazníci', 'Subscribers'), desc: T('Aktivní SIM a pevné přípojky ke konci posledního měsíce v kontextu.', 'Active SIMs and fixed lines at the end of the last month in context.'), syn: T('báze, počet zákazníků, SIM', 'customer base, subscriber count, SIMs') },
  { raw: 'm_net_add', name: T('Čisté přírůstky', 'Net additions'), desc: T('Hrubé přírůstky minus odchody.', 'Gross additions minus disconnections.'), syn: T('net adds, přírůstek báze', 'net adds, base growth') },
  { raw: 'm_chrn_pct', name: T('Churn %', 'Churn %'), desc: T('Průměrný měsíční churn: odchody / stav na začátku měsíce.', 'Average monthly churn: disconnections / opening subscribers.'), syn: T('odchodovost, odliv', 'attrition, churn rate') },
  { raw: 'm_arpu', name: T('ARPU', 'ARPU'), desc: T('Měsíční výnos ze služeb na zákazníka, bez DPH.', 'Monthly service revenue per subscriber, excl. VAT.'), syn: T('průměrný výnos na zákazníka', 'average revenue per user') },
  { raw: 'm_nps', name: T('NPS', 'NPS'), desc: T('Promotéři minus kritici v procentních bodech, −100 až +100.', 'Promoters minus detractors in points, −100 to +100.'), syn: T('spokojenost, doporučení', 'satisfaction, likelihood to recommend') },
];

const INSTRUCTIONS = [
  T('Zákazníci jsou stav ke konci měsíce – nikdy je nesčítej přes měsíce.', 'Subscribers are a month-end balance – never add them up across months.'),
  T('Churn znamená průměrný měsíční churn z míry [Churn %].', 'Churn means average monthly churn from the [Churn %] measure.'),
  T('ARPU a výnosy jsou vždy bez DPH.', 'ARPU and revenue always exclude VAT.'),
  T('Neodhaduj budoucí hodnoty – odkaž na schválený plán.', 'Never estimate future values – point to the approved plan.'),
];
const VERIFIED = [
  T('Čisté přírůstky po měsících → sloupcový graf', 'Net additions by month → column chart'),
  T('Churn podle tarifu → matice tarifů', 'Churn by tariff → tariff matrix'),
  T('Zákazníci podle krajů → mapa krajů', 'Subscribers by region → region map'),
];

function schemaModel(on) {
  const st = on.has('star');
  const ms = on.has('measures');
  const subsNum = [FD.open, FD.gross, FD.disc, FD.close, FD.chrn, FD.arpu, FD.rev, FD.revv];
  const fact = { raw: 'F_SUBS_M', name: T('Pohyby zákazníků', 'Subscriber movements'), kind: 'fact', desc: T('Měsíční stav a pohyby SIM a přípojek po krajích, tarifech a segmentech.', 'Monthly balance and movements of SIMs and lines by region, tariff and segment.'), fields: [], hidden: [], replaced: [] };
  const npsT = { raw: 'F_NPS_RESP', name: T('NPS průzkum', 'NPS survey'), kind: 'fact', desc: T('Odpovědi z průzkumu doporučení (0–10).', 'Answers to the recommendation survey (0–10).'), fields: [], hidden: [], replaced: [] };
  if (!st) {
    fact.fields = [FD.row_id, FD.etl, FD.src, FD.snap, FD.reg, FD.trf, FD.seg, ...subsNum];
    npsT.fields = [FD.resp_id, FD.resp_dt, FD.regN, FD.score];
  } else {
    fact.hidden = ['row_id', 'etl_load_ts', 'src_sys', 'date_key', 'reg_key', 'trf_key', 'seg_key'];
    fact.fields = subsNum.slice();
    npsT.hidden = ['resp_id', 'etl_load_ts', 'date_key', 'reg_key', 'trf_key', 'seg_key'];
    npsT.fields = [FD.score];
  }
  for (const t of [fact, npsT]) {
    if (!ms) continue;
    t.replaced = t.fields.filter((f) => f.num);
    t.fields = t.fields.filter((f) => !f.num);
  }
  const tables = [fact, npsT];
  if (st) {
    tables.push(
      { raw: 'D_DATE', name: T('Kalendář', 'Calendar'), kind: 'dim', desc: T('Označená tabulka kalendáře, jeden řádek na den.', 'Marked date table, one row per day.'), fields: [FD.date, FD.month, FD.year], marked: true },
      { raw: 'D_REG', name: T('Kraj', 'Region'), kind: 'dim', desc: T('14 krajů ČR.', 'The 14 Czech regions.'), fields: [FD.reg] },
      { raw: 'D_TRF', name: T('Tarif', 'Tariff'), kind: 'dim', desc: T('Tarify a produktové řady.', 'Tariffs and product lines.'), fields: [FD.trf, FD.prod] },
      { raw: 'D_SEG', name: T('Segment', 'Segment'), kind: 'dim', desc: T('Spotřebitelé a firmy.', 'Consumer and business.'), fields: [FD.seg] }
    );
  }
  const meas = ms ? MEASURES : [];
  const fields = tables.reduce((s, t) => s + t.fields.length, 0);
  const objects = tables.length + fields + meas.length;
  return {
    tables,
    meas,
    stats: {
      tables: tables.length,
      fields,
      measures: meas.length,
      techNames: on.has('names') ? 0 : objects,
      noDesc: on.has('desc') ? tables.reduce((s, t) => s + t.fields.filter((f) => f.tech).length, 0) : objects,
      implicit: tables.reduce((s, t) => s + t.fields.filter((f) => f.num).length, 0),
    },
  };
}

function renderSchema(host, on, F) {
  const nm = on.has('names');
  const ds = on.has('desc');
  const sy = on.has('syn');
  const cl = on.has('clean');
  const { tables, meas, stats } = schemaModel(on);
  const nameOf = (o) => (nm && o.name ? [el('s', { class: 'lk-raw' }, o.raw), L(o.name)] : [o.raw]);
  const root = el('div', { class: 'lk-sch' });
  root.append(
    el(
      'p',
      { class: 'lk-sum' },
      `${L(T('AI dostane', 'AI receives'))}: `,
      el('strong', {}, `${stats.tables} ${plural(stats.tables, ['tabulku', 'tabulky', 'tabulek'], ['table', 'tables'])}`),
      ' · ',
      el('strong', {}, `${stats.fields} ${plural(stats.fields, ['pole', 'pole', 'polí'], ['field', 'fields'])}`),
      ' · ',
      el('strong', {}, `${stats.measures} ${plural(stats.measures, ['míru', 'míry', 'měr'], ['measure', 'measures'])}`)
    )
  );
  const field = (f) => {
    const li = el('li', { class: `lk-f${f.tech ? ' is-tech' : ''}` }, el('span', { class: 'lk-ico', 'aria-hidden': 'true' }, f.ico), el('span', { class: 'lk-fn' }, ...nameOf(f)));
    if (f.tech) li.append(el('span', { class: 'lk-tag' }, L(T('technické', 'technical'))));
    if (f.num) li.append(el('span', { class: 'lk-tag' }, L(T('Σ součet', 'Σ sum'))));
    if (ds && f.desc) li.append(el('span', { class: 'lk-d' }, L(f.desc)));
    if (sy && f.syn) li.append(el('span', { class: 'lk-s' }, `${L(T('synonyma', 'synonyms'))}: ${L(f.syn)}`));
    if (f.values === 'reg') {
      li.append(
        cl
          ? el('span', { class: 'lk-v is-clean' }, `✓ ${REGIONS.slice(0, 4).map((r) => L(r)).join(' · ')} … (14)`)
          : el('span', { class: 'lk-v is-raw' }, `! PHA · praha · Hlavní město Praha · Praha · „Praha␣“ · ${L(T('(prázdné)', '(blank)'))} … ${F.regSpell} ${L(T('zápisů', 'spellings'))}`)
      );
    }
    if (f.values === 'seg') {
      li.append(cl ? el('span', { class: 'lk-v is-clean' }, `✓ ${SEGMENTS.map((s) => L(s)).join(' · ')}`) : el('span', { class: 'lk-v is-raw' }, `! B2C · RES · b2c · B2B · BUS`));
    }
    return li;
  };
  for (const t of tables) {
    const sec = el('section', { class: 'lk-tb' });
    sec.append(
      el(
        'p',
        { class: 'lk-tb-h' },
        el('span', { class: 'lk-ico', 'aria-hidden': 'true' }, '▦'),
        el('span', {}, ...nameOf(t)),
        el('span', { class: `lk-kind is-${t.kind}` }, t.kind === 'fact' ? L(T('fakt', 'fact')) : L(T('dimenze', 'dimension'))),
        t.marked ? el('span', { class: 'lk-kind is-ok' }, L(T('kalendář', 'date table'))) : null
      )
    );
    if (ds) sec.append(el('p', { class: 'lk-d is-tb' }, L(t.desc)));
    if (t.fields.length) sec.append(el('ul', { class: 'lk-fl' }, ...t.fields.map(field)));
    if (t.hidden.length) sec.append(el('p', { class: 'lk-h' }, `${L(T('Skryto pro AI', 'Hidden from AI'))}: ${t.hidden.join(', ')}`));
    if (t.replaced.length) sec.append(el('p', { class: 'lk-h' }, `${L(T('Skryto, nahrazeno mírami', 'Hidden, replaced by measures'))}: ${t.replaced.map((f) => (nm ? L(f.name) : f.raw)).join(', ')}`));
    root.append(sec);
  }
  if (meas.length) {
    const sec = el('section', { class: 'lk-tb' }, el('p', { class: 'lk-tb-h' }, el('span', { class: 'lk-ico', 'aria-hidden': 'true' }, 'ƒx'), el('span', {}, L(T('Míry', 'Measures'))), el('span', { class: 'lk-kind is-ok' }, L(T('explicitní', 'explicit')))));
    sec.append(
      el(
        'ul',
        { class: 'lk-fl' },
        ...meas.map((mm) => {
          const li = el('li', { class: 'lk-f' }, el('span', { class: 'lk-ico', 'aria-hidden': 'true' }, 'ƒx'), el('span', { class: 'lk-fn' }, ...nameOf(mm)));
          if (ds) li.append(el('span', { class: 'lk-d' }, L(mm.desc)));
          if (sy) li.append(el('span', { class: 'lk-s' }, `${L(T('synonyma', 'synonyms'))}: ${L(mm.syn)}`));
          return li;
        })
      )
    );
    root.append(sec);
  }
  if (on.has('instr')) {
    root.append(
      el(
        'section',
        { class: 'lk-instr' },
        el('p', { class: 'lk-tb-h' }, el('span', { class: 'lk-ico', 'aria-hidden': 'true' }, '✦'), L(T('AI instrukce', 'AI instructions'))),
        el('ul', {}, ...INSTRUCTIONS.map((x) => el('li', {}, L(x)))),
        el('p', { class: 'lk-tb-h' }, el('span', { class: 'lk-ico', 'aria-hidden': 'true' }, '✓'), L(T('Ověřené odpovědi', 'Verified answers'))),
        el('ul', {}, ...VERIFIED.map((x) => el('li', {}, L(x))))
      )
    );
  }
  host.append(root);
}

/* =====================================================================
   STRÁNKA 1 – AI PŘIPRAVENOST
   ===================================================================== */

const readiness = {
  id: 'ai',
  title: T('AI připravenost', 'AI readiness'),
  minRow: 56,
  visuals: [
    {
      id: 'k-steps',
      kind: 'custom',
      title: T('Kroky přípravy modelu', 'Model preparation steps'),
      subtitle: T('Klepnutím krok zapnete nebo vypnete', 'Tap a step to switch it on or off'),
      at: [0, 0, 3, 12],
      mh: 0,
      order: 1,
      data(q, h) {
        RT.engine = h.engine;
        const on = stepsOn(q);
        return {
          table: {
            columns: [L(T('Krok', 'Step')), L(T('Body skóre', 'Score points')), L(T('Stav', 'State'))],
            rows: STEPS.map((s, i) => [`${i + 1}. ${L(s.label)}`, String(s.w), on.has(s.id) ? L(T('zapnuto', 'on')) : L(T('vypnuto', 'off'))]),
          },
          render(host, ctx) {
            const engine = ctx.engine;
            const store = ctx.store;
            const pv = host.closest('.pv');
            const live = pv ? pv.querySelector(':scope > p.sr-only[aria-live]') : null;
            const stop = () => {
              if (store.timer) clearTimeout(store.timer);
              store.timer = 0;
            };
            const apply = (next, msg) => {
              engine.setValues('step', STEPS.map((s) => s.id).filter((id) => next.has(id)));
              if (live) {
                const passed = evaluate(next, factsOf(engine.query('__steps'))).filter((r) => r.pass).length;
                const text = `${msg ? `${msg}. ` : ''}${L(T('AI připravenost', 'AI readiness'))} ${scoreOf(next)} / 100, ${L(T('testy', 'tests'))} ${passed} / ${QUESTIONS.length}.`;
                live.textContent = '';
                requestAnimationFrame(() => {
                  live.textContent = text;
                });
              }
            };
            const list = el('ol', { class: 'lk-steplist' });
            STEPS.forEach((s, i) => {
              const pressed = on.has(s.id);
              const b = el(
                'button',
                { type: 'button', class: 'lk-step', 'aria-pressed': String(pressed), 'data-fk': `${ctx.id}-st-${s.id}` },
                el('span', { class: 'lk-step-n', 'aria-hidden': 'true' }, pressed ? '✓' : String(i + 1)),
                el('span', { class: 'lk-step-b' }, el('span', { class: 'lk-step-l' }, L(s.label)), el('span', { class: 'lk-step-x' }, L(s.ex))),
                el('span', { class: 'lk-step-w', title: L(T('bodů skóre', 'score points')) }, `+${s.w}`)
              );
              b.addEventListener('click', () => {
                stop();
                const next = new Set(on);
                if (pressed) next.delete(s.id);
                else next.add(s.id);
                apply(next, `${L(s.label)}: ${pressed ? L(T('vypnuto', 'off')) : L(T('zapnuto', 'on'))}`);
              });
              list.append(el('li', {}, b));
            });
            const runBtn = el('button', { type: 'button', class: 'lk-btn', 'data-fk': `${ctx.id}-run`, disabled: on.size === STEPS.length }, L(T('Projít všechny kroky', 'Apply all steps')));
            runBtn.addEventListener('click', () => {
              stop();
              const todo = STEPS.map((s) => s.id).filter((id) => !stepsOn(engine.query('__steps')).has(id));
              const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              if (reduce) {
                apply(new Set(STEPS.map((s) => s.id)), L(T('Všechny kroky zapnuty', 'All steps on')));
                return;
              }
              const next = () => {
                const id = todo.shift();
                if (!id) {
                  store.timer = 0;
                  return;
                }
                const now = stepsOn(engine.query('__steps'));
                now.add(id);
                apply(now, todo.length ? '' : L(T('Všechny kroky zapnuty', 'All steps on')));
                store.timer = todo.length ? setTimeout(next, 450) : 0;
              };
              next();
            });
            const resetBtn = el('button', { type: 'button', class: 'lk-btn is-ghost', 'data-fk': `${ctx.id}-reset`, disabled: on.size === 0 }, L(T('Vrátit na začátek', 'Start over')));
            resetBtn.addEventListener('click', () => {
              stop();
              apply(new Set(), L(T('Výchozí model', 'Original model')));
            });
            host.append(el('div', { class: 'lk-steps' }, list, el('div', { class: 'lk-acts' }, runBtn, resetBtn)));
          },
        };
      },
    },
    {
      id: 'g-score',
      kind: 'gauge',
      title: T('AI připravenost', 'AI readiness'),
      subtitle: T('Vážený kontrolní seznam 7 kroků', 'Weighted checklist of 7 steps'),
      at: [3, 0, 3, 3],
      mh: 190,
      order: 2,
      data(q, h) {
        const v = scoreOf(stepsOn(q));
        return { value: v, min: 0, max: 100, format: (x) => num(x, 0), label: T('AI připravenost', 'AI readiness'), valueLabel: T('Skóre (0–100)', 'Score (0–100)'), color: h.theme.primary };
      },
    },
    {
      id: 'c-tests',
      kind: 'card',
      title: T('Testovací otázky', 'Test questions'),
      at: [6, 0, 3, 3],
      order: 3,
      data(q) {
        const res = evaluate(stepsOn(q), factsOf(q));
        const passed = res.filter((r) => r.pass).length;
        const all = passed === QUESTIONS.length;
        return {
          label: T('Testovací otázky prošly', 'Test questions passed'),
          value: `${passed} ${L(T('z', 'of'))} ${QUESTIONS.length}`,
          sub: all ? T('Model lze označit jako „Approved for Copilot“.', 'The model can be marked “Approved for Copilot”.') : T(`Selhává ${QUESTIONS.length - passed} – schválit pro Copilot až při ${QUESTIONS.length} z ${QUESTIONS.length}.`, `${QUESTIONS.length - passed} failing – approve for Copilot only at ${QUESTIONS.length} of ${QUESTIONS.length}.`),
          progress: { value: passed / QUESTIONS.length, target: 1, max: 1 },
        };
      },
    },
    {
      id: 't-tests',
      kind: 'table',
      title: T('Šest testovacích otázek', 'Six test questions'),
      subtitle: T('Stejné otázky po každé změně modelu · odpovědi jsou ilustrační', 'The same questions after every model change · answers are illustrative'),
      at: [3, 3, 6, 5],
      mh: 440,
      order: 4,
      data(q) {
        const res = evaluate(stepsOn(q), factsOf(q));
        return {
          rowHeader: T('Otázka', 'Question'),
          sortable: false,
          rows: res.map((r, i) => ({
            key: `q${i + 1}`,
            label: L(r.qq.q),
            values: { res: r.pass, ans: r.pass || !r.step ? r.text : `${typeof r.text === 'string' ? r.text : L(r.text)} → ${L(T('krok', 'step'))} ${STEP_NO[r.step]}${r.more ? ` (+${r.more})` : ''}` },
          })),
          columns: [
            { key: 'res', label: T('Výsledek', 'Result'), format: (v) => (v ? L(T('✓ prošla', '✓ passed')) : L(T('✕ selhala', '✕ failed'))), tone: (v) => (v ? 'good' : 'bad'), align: 'left' },
            { key: 'ans', label: T('Odpověď AI, nebo proč selhala', 'AI answer, or why it fails'), align: 'left' },
          ],
        };
      },
    },
    {
      id: 't-checks',
      kind: 'table',
      title: T('Kontroly modelu', 'Model checks'),
      subtitle: T('Jako pravidla Best Practice Analyzeru: výchozí model vs. teď', 'Like Best Practice Analyzer rules: original model vs now'),
      at: [3, 8, 6, 4],
      mh: 290,
      order: 5,
      data(q) {
        const on = stepsOn(q);
        const F = factsOf(q);
        const b = schemaModel(new Set()).stats;
        const s = schemaModel(on).stats;
        const cl = on.has('clean');
        const rows = [
          { key: 'tech', label: T('Objekty s technickým názvem', 'Objects with technical names'), before: b.techNames, now: s.techNames, ok: s.techNames === 0 },
          { key: 'desc', label: T('Objekty bez popisu', 'Objects without a description'), before: b.noDesc, now: s.noDesc, ok: s.noDesc === 0 },
          { key: 'reg', label: T('Zápisy kraje (14 krajů)', 'Region spellings (14 regions)'), before: F.regSpell, now: cl ? 14 : F.regSpell, ok: cl },
          { key: 'seg', label: T('Kódy segmentu (2 segmenty)', 'Segment codes (2 segments)'), before: F.segCodes, now: cl ? 2 : F.segCodes, ok: cl },
          { key: 'sum', label: T('Číselná pole s implicitním součtem', 'Numeric fields with implicit Sum'), before: b.implicit, now: s.implicit, ok: s.implicit === 0 },
          { key: 'vis', label: T('Objekty viditelné pro AI', 'Objects visible to AI'), before: b.tables + b.fields + b.measures, now: s.tables + s.fields + s.measures, ok: on.has('star') && on.has('measures') },
        ];
        return {
          rowHeader: T('Kontrola', 'Check'),
          sortable: false,
          compact: true,
          rows: rows.map((r) => ({ key: r.key, label: L(r.label), values: { before: r.before, now: r.now, st: r.ok ? 1 : 0 } })),
          columns: [
            { key: 'before', label: T('Výchozí', 'Original'), format: (v) => num(v, 0) },
            { key: 'now', label: T('Teď', 'Now'), format: (v) => num(v, 0) },
            { key: 'st', label: T('Stav', 'Status'), format: (v) => (v ? L(T('✓ v pořádku', '✓ OK')) : L(T('! k opravě', '! to fix'))), tone: (v) => (v ? 'good' : 'bad'), align: 'left' },
          ],
        };
      },
    },
    {
      id: 'x-schema',
      kind: 'custom',
      title: T('Model očima AI', 'The model as AI sees it'),
      subtitle: T('Schéma, které AI dostane – přeškrtnuté = původní název', 'The schema AI receives – struck through = original name'),
      at: [9, 0, 3, 12],
      mh: 0,
      order: 6,
      data(q) {
        const on = stepsOn(q);
        const F = factsOf(q);
        const { tables, meas } = schemaModel(on);
        const nm = on.has('names');
        const rows = [];
        for (const t of tables) for (const f of t.fields) rows.push([nm ? L(t.name) : t.raw, nm && f.name ? L(f.name) : f.raw, on.has('desc') && f.desc ? L(f.desc) : '—']);
        for (const mm of meas) rows.push([L(T('Míry', 'Measures')), nm ? L(mm.name) : mm.raw, on.has('desc') ? L(mm.desc) : '—']);
        return {
          table: { columns: [L(T('Tabulka', 'Table')), L(T('Pole / míra', 'Field / measure')), L(T('Popis', 'Description'))], rows },
          render(host) {
            renderSchema(host, on, F);
          },
        };
      },
    },
  ],
};

/* =====================================================================
   STRÁNKA 2 – OBCHODNÍ PŘEHLED (stejný model, srozumitelné názvy)
   ===================================================================== */

const techTitle = (q, cs, en) => (isRawQ(q) ? T(cs, en) : undefined);
const techSub = (q) => (isRawQ(q) ? NB : undefined);

function card(id, title, tech, at, fn) {
  return {
    id,
    kind: 'card',
    title,
    at,
    data(q, h) {
      RT.engine = h.engine;
      const m = measures(q);
      if (!m.cur.length) return { label: title, value: '—', sub: T('Pro vybrané filtry nejsou data.', 'No data for the selected filters.') };
      return { title: isRawQ(q) ? tech : undefined, label: title, ...fn(m) };
    },
  };
}

const business = {
  id: 'obchod',
  title: T('Obchodní přehled', 'Business overview'),
  minRow: 56,
  defaults: { naming: ['biz'] },
  filters: [
    { field: 'product', label: dyn(T('Produkt', 'Product'), 'prod_ln') },
    { field: 'tariff', label: dyn(T('Tarif', 'Tariff'), 'trf_cd') },
  ],
  visuals: [
    { id: 's-year', kind: 'slicer', field: 'year', style: 'tiles', multi: false, force: true, title: T('Rok', 'Year'), at: [0, 0, 2, 1] },
    { id: 's-month', kind: 'slicer', field: 'month', style: 'dropdown', title: T('Měsíc', 'Month'), at: [2, 0, 2, 1] },
    { id: 's-region', kind: 'slicer', field: 'region', style: 'dropdown', search: true, title: dyn(T('Kraj', 'Region'), 'reg_cd'), at: [4, 0, 2, 1] },
    { id: 's-seg', kind: 'slicer', field: 'segment', style: 'tiles', title: dyn(T('Segment', 'Segment'), 'cust_seg_cd'), at: [6, 0, 3, 1] },
    { id: 's-naming', kind: 'slicer', field: 'naming', style: 'tiles', multi: false, force: true, scope: 'page', title: T('Názvy polí', 'Field names'), at: [9, 0, 3, 1] },
    card('c-subs', T('Zákazníci', 'Subscribers'), 'm_sub_eom', [0, 1, 3, 2], (m) => {
      const g = growth(m.k.subs, m.py.subs);
      return {
        value: count(m.k.subs),
        delta: { text: pct(g, 1, { sign: true }), dir: dir(g), good: g >= 0, note: T('vs. loni', 'vs last year') },
        sub: `${L(T('Stav ke konci měsíce', 'Month-end balance'))}: ${monthName(m.lastM, true)} ${m.y}`,
      };
    }),
    card('c-net', T('Čisté přírůstky', 'Net additions'), 'm_net_add', [3, 1, 2, 2], (m) => {
      const d = m.k.net - m.py.net;
      return {
        value: count(m.k.net, { sign: true }),
        delta: { text: count(d, { sign: true }), dir: dir(d), good: d >= 0, note: T('vs. loni', 'vs last year') },
        sub: `${L(T('Odchody', 'Disconnections'))}: ${count(m.k.disc)}`,
      };
    }),
    card('c-churn', T('Churn', 'Churn'), 'm_chrn_pct', [5, 1, 2, 2], (m) => {
      const d = m.k.churn - m.py.churn;
      return {
        value: pct(m.k.churn, 2),
        delta: { text: pp(d, 2), dir: dir(d), good: d <= 0, note: T('vs. loni', 'vs last year') },
        sub: T('Průměr za měsíc', 'Monthly average'),
      };
    }),
    card('c-arpu', T('ARPU', 'ARPU'), 'm_arpu', [7, 1, 2, 2], (m) => {
      const g = growth(m.k.arpu, m.py.arpu);
      return {
        value: czk0(m.k.arpu),
        delta: { text: pct(g, 1, { sign: true }), dir: dir(g), good: g >= 0, note: T('vs. loni', 'vs last year') },
        sub: T('Měsíčně, bez DPH', 'Per month, excl. VAT'),
      };
    }),
    card('c-nps', T('NPS', 'NPS'), 'm_nps', [9, 1, 3, 2], (m) => {
      const d = m.nps - m.npsPY;
      return {
        value: npsFmt(m.nps),
        delta: { text: `${d >= 0 ? '+' : '−'}${num(Math.abs(d), 1)} ${L(T('b.', 'pts'))}`, dir: dir(d), good: d >= 0, note: T('vs. loni', 'vs last year') },
        sub: `${count(m.resp)} ${L(T('odpovědí v průzkumu', 'survey responses'))}`,
      };
    }),
    {
      id: 'l-subs',
      kind: 'line',
      title: T('Zákazníci po měsících', 'Subscribers by month'),
      subtitle: T('Stav ke konci měsíce, letos a loni', 'Month-end balance, this year and last year'),
      at: [0, 3, 4, 4],
      data(q, h) {
        const y = yearOf(q);
        const mf = q.values('month');
        const months = MONTHS12.filter((mm) => !mf || mf.has(mm));
        const cy = group(q.rows('subs'), 'month', ['close']);
        const py = group(q.rows('subs', { ignore: ['year'] }).filter((r) => r.year === y - 1), 'month', ['close']);
        if (!cy.size) return { empty: true };
        return {
          title: techTitle(q, 'm_sub_eom podle snap_dt', 'm_sub_eom by snap_dt'),
          subtitle: techSub(q),
          field: 'month',
          x: months.map((mm) => ({ key: mm, label: monthName(mm), long: `${monthName(mm, true)} ${y}` })),
          series: [
            { name: String(y), values: months.map((mm) => (cy.has(mm) ? cy.get(mm).close : null)), color: h.theme.primary, area: true },
            { name: String(y - 1), values: months.map((mm) => (py.has(mm) ? py.get(mm).close : null)), color: h.theme.py },
          ],
          format: (v) => count(v),
          axis,
          min0: false,
          minSpan: 40000,
          tipFoot: (i) => {
            const a = cy.get(months[i]);
            const b = py.get(months[i]);
            return a && b ? `${L(T('Meziročně', 'Year over year'))}: ${pct(growth(a.close, b.close), 1, { sign: true })}` : null;
          },
        };
      },
    },
    {
      id: 'k-net',
      kind: 'column',
      title: T('Čisté přírůstky po měsících', 'Net additions by month'),
      subtitle: T('Hrubé přírůstky minus odchody', 'Gross additions minus disconnections'),
      at: [4, 3, 4, 4],
      data(q, h) {
        const y = yearOf(q);
        const cy = group(q.rows('subs'), 'month', ['gross', 'disc']);
        const py = group(q.rows('subs', { ignore: ['year'] }).filter((r) => r.year === y - 1), 'month', ['gross', 'disc']);
        const months = MONTHS12.filter((mm) => cy.has(mm));
        if (!months.length) return { empty: true };
        const net = (g, mm) => (g.has(mm) ? g.get(mm).gross - g.get(mm).disc : NaN);
        return {
          title: techTitle(q, 'm_net_add podle snap_dt', 'm_net_add by snap_dt'),
          subtitle: techSub(q),
          field: 'month',
          x: months.map((mm) => ({ key: mm, label: monthName(mm), long: `${monthName(mm, true)} ${y}` })),
          series: [
            { name: String(y), values: months.map((mm) => net(cy, mm)), color: h.theme.primary },
            { name: String(y - 1), values: months.map((mm) => net(py, mm)), color: h.theme.py },
          ],
          format: (v) => count(v, { sign: true }),
          axis,
          tipFoot: (i) => {
            const a = cy.get(months[i]);
            return a ? `${L(T('Hrubé', 'Gross'))} ${count(a.gross)} · ${L(T('odchody', 'disconnections'))} ${count(a.disc)}` : null;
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
        default: 'churn',
        options: [
          { id: 'churn', label: T('Churn', 'Churn') },
          { id: 'nps', label: T('NPS', 'NPS') },
          { id: 'subs', label: T('Zákazníci', 'Subscribers') },
          { id: 'arpu', label: T('ARPU', 'ARPU') },
        ],
      },
      data(q, h) {
        const mode = h.sw;
        const rows = q.rows('subs');
        if (!rows.length) return { empty: true };
        const lastM = Math.max(...rows.map((r) => r.month));
        const byR = new Map();
        for (const r of rows) {
          if (!byR.has(r.region)) byR.set(r.region, []);
          byR.get(r.region).push(r);
        }
        const nByR = new Map();
        for (const r of q.rows('nps')) {
          if (!nByR.has(r.region)) nByR.set(r.region, []);
          nByR.get(r.region).push(r);
        }
        const all = kpi(rows, lastM);
        const allNps = npsOf(q.rows('nps')).nps;
        const values = {};
        const info = {};
        for (const [id, list] of byR) {
          const k = kpi(list, lastM);
          const n = npsOf(nByR.get(id) || []).nps;
          info[id] = { k, n };
          values[id] = mode === 'churn' ? k.churn : mode === 'nps' ? n : mode === 'subs' ? k.subs : k.arpu;
        }
        const raw = isRawQ(q);
        const nmr = namer(raw);
        const fmt = mode === 'churn' ? (v) => pct(v, 2) : mode === 'nps' ? npsFmt : mode === 'subs' ? (v) => count(v) : czk0;
        const techM = { churn: 'm_chrn_pct', nps: 'm_nps', subs: 'm_sub_eom', arpu: 'm_arpu' }[mode];
        return {
          title: techTitle(q, `${techM} podle reg_cd`, `${techM} by reg_cd`),
          field: 'region',
          values,
          names: Object.fromEntries(REGIONS.map((r) => [r.id, nmr.region(r.id)])),
          format: fmt,
          short: mode === 'churn' ? (v) => pct(v, 1) : mode === 'subs' ? (v) => axis(v) : mode === 'arpu' ? (v) => num(v, 0) : npsFmt,
          valueLabel: mode === 'churn' ? T('Churn %', 'Churn %') : mode === 'nps' ? T('NPS', 'NPS') : mode === 'subs' ? T('Zákazníci', 'Subscribers') : T('ARPU', 'ARPU'),
          diverging: mode === 'churn' ? { mid: all.churn, pos: h.theme.bad, neg: h.theme.good } : mode === 'nps' ? { mid: allNps, pos: h.theme.good, neg: h.theme.bad } : null,
          subtitle: raw
            ? NB
            : mode === 'churn'
              ? T(`Červená = vyšší churn než průměr firmy (${pct(all.churn, 2)})`, `Red = churn above the company average (${pct(all.churn, 2)})`)
              : mode === 'nps'
                ? T(`Zelená = NPS nad průměrem firmy (${npsFmt(allNps)})`, `Green = NPS above the company average (${npsFmt(allNps)})`)
                : mode === 'subs'
                  ? T('Stav ke konci posledního vybraného měsíce', 'Balance at the end of the last selected month')
                  : T('Měsíční ARPU bez DPH', 'Monthly ARPU excl. VAT'),
          tipExtra: (id) => {
            const x = info[id];
            if (!x) return [];
            return [
              { label: T('Zákazníci', 'Subscribers'), value: count(x.k.subs) },
              { label: T('Churn %', 'Churn %'), value: pct(x.k.churn, 2) },
              { label: T('NPS', 'NPS'), value: npsFmt(x.n) },
            ];
          },
        };
      },
    },
    {
      id: 'x-tariffs',
      kind: 'matrix',
      title: T('Produkty a tarify', 'Products and tariffs'),
      subtitle: T('Produkt → tarif · klikněte na + pro rozbalení', 'Product → tariff · click + to expand'),
      at: [0, 7, 7, 5],
      mh: 420,
      data(q) {
        const rows = q.rows('subs');
        if (!rows.length) return { empty: true };
        const lastM = Math.max(...rows.map((r) => r.month));
        const nrows = q.rows('nps');
        const raw = isRawQ(q);
        const nmr = namer(raw);
        const vals = (sr, nr) => {
          const k = kpi(sr, lastM);
          return { subs: k.subs, net: k.net, churn: k.churn, arpu: k.arpu, nps: npsOf(nr).nps };
        };
        const out = PRODUCTS.filter((p) => rows.some((r) => r.product === p.id)).map((p) => ({
          key: p.id,
          label: nmr.product(p.id),
          values: vals(rows.filter((r) => r.product === p.id), nrows.filter((r) => r.product === p.id)),
          children: TARIFFS.filter((t) => t.prod === p.id && rows.some((r) => r.tariff === t.id)).map((t) => ({
            key: t.id,
            label: nmr.tariff(t.id),
            values: vals(rows.filter((r) => r.tariff === t.id), nrows.filter((r) => r.tariff === t.id)),
          })),
        }));
        const lab = (biz, tech) => (raw ? tech : biz);
        return {
          title: techTitle(q, 'm_sub_eom, m_net_add, m_chrn_pct, m_arpu a m_nps podle prod_ln a trf_cd', 'm_sub_eom, m_net_add, m_chrn_pct, m_arpu and m_nps by prod_ln and trf_cd'),
          subtitle: techSub(q),
          field: 'product',
          rowHeader: lab(T('Produkt / tarif', 'Product / tariff'), 'prod_ln / trf_cd'),
          defaultSort: { key: 'subs', dir: 'desc' },
          expanded: ['MPST', 'FIX'],
          columns: [
            { key: 'subs', label: lab(T('Zákazníci', 'Subscribers'), 'm_sub_eom'), format: (v) => count(v), bar: true },
            { key: 'net', label: lab(T('Čisté přírůstky', 'Net adds'), 'm_net_add'), format: (v) => count(v, { sign: true }), tone: (v) => tone(v), icon: (v) => dir(v) },
            { key: 'churn', label: lab(T('Churn %', 'Churn %'), 'm_chrn_pct'), format: (v) => pct(v, 2) },
            { key: 'arpu', label: lab(T('ARPU', 'ARPU'), 'm_arpu'), format: czk0 },
            { key: 'nps', label: lab(T('NPS', 'NPS'), 'm_nps'), format: npsFmt },
          ],
          rows: out,
          total: { label: T('Celkem', 'Total'), values: vals(rows, nrows) },
        };
      },
    },
    {
      id: 'l-seg',
      kind: 'line',
      title: T('Churn podle segmentu', 'Churn by segment'),
      at: [7, 7, 5, 5],
      mh: 300,
      data(q, h) {
        const y = yearOf(q);
        const rows = q.rows('subs');
        const months = MONTHS12.filter((mm) => rows.some((r) => r.month === mm));
        if (!months.length) return { empty: true };
        const nmr = namer(isRawQ(q));
        const series = SEGMENTS.map((s, i) => ({ s, i }))
          .filter(({ s }) => rows.some((r) => r.segment === s.id))
          .map(({ s, i }) => {
            const g = group(rows.filter((r) => r.segment === s.id), 'month', ['disc', 'open']);
            return { name: nmr.segment(s.id), values: months.map((mm) => (g.has(mm) ? ratio(g.get(mm).disc, g.get(mm).open) : null)), color: h.theme.data[3 + i] };
          });
        return {
          title: techTitle(q, 'm_chrn_pct podle snap_dt a cust_seg_cd', 'm_chrn_pct by snap_dt and cust_seg_cd'),
          subtitle: isRawQ(q) ? NB : y === 2026 ? T('Měsíční churn · v dubnu zdražení spotřebitelům o 2,9 %', 'Monthly churn · consumer prices up 2.9% in April') : T('Měsíční churn', 'Monthly churn'),
          field: 'month',
          x: months.map((mm) => ({ key: mm, label: monthName(mm), long: `${monthName(mm, true)} ${y}` })),
          series,
          format: (v) => pct(v, 2),
          axis: (v, step) => axisPct(v, step),
        };
      },
    },
  ],
};

/* =====================================================================
   „JAK JE TO POSTAVENÉ“
   ===================================================================== */

const liveM = (fn) => (engine) => {
  const m = measures(engine.query('__about'));
  return m.cur.length ? fn(m) : '(BLANK)';
};
const daxBlock = (title, cs, en, live, note) => ({
  code: {
    title,
    lang: 'dax',
    get code() {
      return L(T(cs, en));
    },
    live,
    note,
  },
});

const about = [
  {
    id: 'brief',
    title: T('Zadání', 'Brief'),
    blocks: [
      { p: T('Linkora je fiktivní český operátor mobilních a internetových služeb s 1,2 milionu zákazníků (předplacené karty, paušály, pevný internet; spotřebitelé i firmy). Firma chce pustit Copilot v Power BI a datové agenty nad svým sémantickým modelem. Report ukazuje, proč AI nad neupraveným modelem odpovídá špatně a které kroky přípravy to opraví.', 'Linkora is a fictional Czech mobile and internet operator with 1.2 million subscribers (prepaid, postpaid, home internet; consumer and business). The company wants to roll out Copilot in Power BI and data agents on its semantic model. The report shows why AI answers badly on an unprepared model and which preparation steps fix it.') },
      { h: T('Kdo report používá', 'Who uses it') },
      { ul: [T('BI tým a datoví stewardi – co v modelu ještě chybí, než ho pustí AI.', 'The BI team and data stewards – what the model still lacks before AI gets it.'), T('Vlastník Copilotu ve firmě – zda model splňuje podmínku pro „Approved for Copilot“ (všech šest testů).', 'The Copilot owner – whether the model meets the bar for “Approved for Copilot” (all six tests).'), T('Vedení – obchodní přehled nad stejným modelem.', 'Leadership – the business overview on the same model.')] },
      { h: T('Jak report používat', 'How to use it') },
      {
        ul: [
          T('Na stránce AI připravenost zapínejte kroky vlevo. Skóre, testovací otázky, kontroly i „model očima AI“ se přepočítají ze stejného stavu.', 'On the AI readiness page, switch the steps on the left. The score, test questions, checks and “the model as AI sees it” all recalculate from the same state.'),
          T('U neúspěšné otázky vidíte důvod a krok, který ji opraví; „(+2)“ znamená, že potřebuje ještě další dva.', 'A failing question shows the reason and the step that fixes it; “(+2)” means it needs two more.'),
          T('Na stránce Obchodní přehled přepněte Názvy polí na Technické – uvidíte stejné sestavy s technickými názvy surového modelu.', 'On the Business overview page, switch Field names to Technical to see the same visuals with the raw model’s technical names.'),
          T('Ikona tabulky u každého vizuálu ukáže data, ze kterých vznikl.', 'The table icon on every visual shows the data behind it.'),
        ],
      },
      { note: T('Firma i čísla jsou vymyšlené a generují se v prohlížeči. Výsledky testovacích otázek jsou modelové: ukazují typické chyby, ne záznam skutečné konverzace s Copilotem. Čísla v odpovědích se ale počítají z dat reportu.', 'The company and figures are fictional and generated in the browser. Test results are modelled: they show typical failure modes, not a transcript of a real Copilot session. The numbers in the answers are computed from the report data.') },
    ],
  },
  {
    id: 'model',
    title: T('Datový model', 'Data model'),
    blocks: [
      { p: T('Po přípravě: hvězda se dvěma fakty v měsíční granularitě a čtyřmi sdílenými dimenzemi. Před přípravou to byla jedna široká tabulka F_SUBS_M z exportu DWH (15 sloupců včetně technických) a odpovědi NPS po řádcích.', 'After preparation: a star with two monthly facts and four shared dimensions. Before, it was one wide F_SUBS_M table exported from the DWH (15 columns, technical ones included) and NPS answers row by row.') },
      {
        model: {
          width: 780,
          boxW: 140,
          height: 450,
          tables: [
            { id: 'subs', name: T('Pohyby zákazníků', 'Subscriber movements'), kind: 'fact', cols: [T('Datum', 'Date'), T('KrajKlíč', 'RegionKey'), T('TarifKlíč', 'TariffKey'), T('SegmentKlíč', 'SegmentKey'), T('Stav na začátku', 'Opening'), T('Hrubé přírůstky', 'Gross adds'), T('Odchody', 'Disconnections'), T('Stav na konci', 'Closing'), T('Výnosy ze služeb', 'Service revenue')], x: 0, y: 45 },
            { id: 'nps', name: T('NPS průzkum', 'NPS survey'), kind: 'fact', cols: [T('Datum', 'Date'), T('KrajKlíč', 'RegionKey'), T('TarifKlíč', 'TariffKey'), T('SegmentKlíč', 'SegmentKey'), T('Odpovědi', 'Responses'), T('Promotéři', 'Promoters'), T('Kritici', 'Detractors')], x: 100, y: 45 },
            { id: 'cal', name: T('Kalendář', 'Calendar'), kind: 'dim', cols: [T('Datum', 'Date'), T('Měsíc', 'Month'), T('Rok', 'Year')], x: 50, y: 0 },
            { id: 'reg', name: T('Kraj', 'Region'), kind: 'dim', cols: [T('KrajKlíč', 'RegionKey'), T('Kraj', 'Region')], x: 50, y: 33 },
            { id: 'trf', name: T('Tarif', 'Tariff'), kind: 'dim', cols: [T('TarifKlíč', 'TariffKey'), T('Tarif', 'Tariff'), T('Produkt', 'Product')], x: 50, y: 67 },
            { id: 'seg', name: T('Segment', 'Segment'), kind: 'dim', cols: [T('SegmentKlíč', 'SegmentKey'), T('Segment', 'Segment')], x: 50, y: 100 },
            { id: 'steps', name: T('Kroky (odpojená)', 'Steps (disconnected)'), kind: 'calc', cols: [T('Krok', 'Step'), T('Váha', 'Weight')], x: 0, y: 100 },
            { id: 'names', name: T('Názvy (odpojená)', 'Names (disconnected)'), kind: 'calc', cols: [T('Pohled', 'View')], x: 100, y: 100 },
          ],
          rels: [
            { from: 'cal', to: 'subs', card: '1:*' },
            { from: 'cal', to: 'nps', card: '1:*' },
            { from: 'reg', to: 'subs', card: '1:*' },
            { from: 'reg', to: 'nps', card: '1:*' },
            { from: 'trf', to: 'subs', card: '1:*' },
            { from: 'trf', to: 'nps', card: '1:*' },
            { from: 'seg', to: 'subs', card: '1:*' },
            { from: 'seg', to: 'nps', card: '1:*' },
          ],
        },
      },
      { h: T('Granularita a aditivita', 'Grain and additivity') },
      {
        ul: [
          T('Pohyby zákazníků: řádek = měsíc × kraj × tarif × segment. Platí stav na konci = stav na začátku + hrubé přírůstky − odchody, takže se model sám kontroluje.', 'Subscriber movements: one row per month × region × tariff × segment. Closing = opening + gross additions − disconnections, so the model checks itself.'),
          T('Stav zákazníků je semi-aditivní: přes kraje a tarify se sčítá, přes čas ne. Proto míra [Zákazníci] bere poslední měsíc v kontextu.', 'The subscriber balance is semi-additive: it adds up across regions and tariffs, not across time. So [Subscribers] takes the last month in context.'),
          T('NPS průzkum nese počty promotérů, neutrálních a kritiků. NPS se nesčítá ani nepočítá jako průměr skóre – počítá se z počtů.', 'The NPS survey stores counts of promoters, passives and detractors. NPS is never summed or averaged from scores – it is computed from the counts.'),
        ],
      },
      { note: T('Kroky a Názvy jsou odpojené tabulky bez vztahů (jako parametr „what-if“). Jejich slicer nefiltruje fakta, jen mění míry – skóre, testy a popisky. V tomto prohlížeči to platí stejně: tabulka bez pole filtr nevidí.', 'Steps and Names are disconnected tables with no relationships (like a what-if parameter). Their slicer never filters the facts; it only changes measures – score, tests and labels. This viewer behaves the same way: a table without the field ignores the filter.') },
    ],
  },
  {
    id: 'dax',
    title: T('DAX míry', 'DAX measures'),
    blocks: [
      { p: T('Hodnota vpravo nahoře se počítá z aktuálních filtrů na stránce Obchodní přehled. První blok ukazuje, co nad surovým modelem vygeneruje AI bez explicitní míry.', 'The value at the top right is computed from the current filters on the Business overview page. The first block shows what AI generates on the raw model without an explicit measure.') },
      daxBlock(
        T('Implicitní součet (špatně)', 'Implicit sum (wrong)'),
        `-- co AI vygeneruje nad surovým modelem: sečte měsíční stavy
EVALUATE
ROW ( "sub_cnt", SUM ( F_SUBS_M[sub_cnt] ) )`,
        `-- what AI generates on the raw model: it adds up monthly balances
EVALUATE
ROW ( "sub_cnt", SUM ( F_SUBS_M[sub_cnt] ) )`,
        (engine) => count(sum(engine.query('__about').rows('subs'), 'close')),
        T('Součet stavů za všechny vybrané měsíce – číslo vypadá věrohodně, ale je mnohonásobně vyšší než skutečná báze.', 'The sum of balances over every selected month – it looks plausible, but it is many times the real base.')
      ),
      daxBlock(
        'Zákazníci / Subscribers',
        `Zákazníci =
-- stav ke konci posledního měsíce v kontextu (semi-aditivní)
CALCULATE (
    SUM ( 'Pohyby zákazníků'[Stav na konci] ),
    LASTNONBLANK (
        'Kalendář'[Datum],
        CALCULATE ( SUM ( 'Pohyby zákazníků'[Stav na konci] ) )
    )
)`,
        `Subscribers =
-- balance at the end of the last month in context (semi-additive)
CALCULATE (
    SUM ( 'Subscriber movements'[Closing] ),
    LASTNONBLANK (
        'Calendar'[Date],
        CALCULATE ( SUM ( 'Subscriber movements'[Closing] ) )
    )
)`,
        liveM((m) => count(m.k.subs)),
        T('LASTNONBLANK najde poslední datum s daty – při filtru roku 2026 je to listopad, ne prázdný prosinec.', 'LASTNONBLANK finds the last date with data – for 2026 that is November, not the empty December.')
      ),
      daxBlock(
        'Čisté přírůstky / Net additions',
        `Čisté přírůstky =
SUM ( 'Pohyby zákazníků'[Hrubé přírůstky] )
    - SUM ( 'Pohyby zákazníků'[Odchody] )`,
        `Net additions =
SUM ( 'Subscriber movements'[Gross adds] )
    - SUM ( 'Subscriber movements'[Disconnections] )`,
        liveM((m) => count(m.k.net, { sign: true }))
      ),
      daxBlock(
        'Churn %',
        `Churn % =
-- průměrný měsíční churn vážený velikostí báze
DIVIDE (
    SUM ( 'Pohyby zákazníků'[Odchody] ),
    SUM ( 'Pohyby zákazníků'[Stav na začátku] )
)`,
        `Churn % =
-- average monthly churn weighted by the size of the base
DIVIDE (
    SUM ( 'Subscriber movements'[Disconnections] ),
    SUM ( 'Subscriber movements'[Opening] )
)`,
        liveM((m) => pct(m.k.churn, 2)),
        T('Součet počátečních stavů přes měsíce = „zákaznické měsíce“. Podíl součtů je správně, průměr řádkových procent ne.', 'The sum of opening balances over months = “subscriber-months”. A ratio of sums is right; an average of row percentages is not.')
      ),
      daxBlock(
        'ARPU',
        `ARPU =
-- měsíční výnos na průměrného zákazníka, bez DPH
DIVIDE (
    SUM ( 'Pohyby zákazníků'[Výnosy ze služeb] ),
    SUMX (
        'Pohyby zákazníků',
        ( 'Pohyby zákazníků'[Stav na začátku] + 'Pohyby zákazníků'[Stav na konci] ) / 2
    )
)`,
        `ARPU =
-- monthly revenue per average subscriber, excl. VAT
DIVIDE (
    SUM ( 'Subscriber movements'[Service revenue] ),
    SUMX (
        'Subscriber movements',
        ( 'Subscriber movements'[Opening] + 'Subscriber movements'[Closing] ) / 2
    )
)`,
        liveM((m) => czk0(m.k.arpu))
      ),
      daxBlock(
        'NPS',
        `NPS =
DIVIDE (
    SUM ( 'NPS průzkum'[Promotéři] ) - SUM ( 'NPS průzkum'[Kritici] ),
    SUM ( 'NPS průzkum'[Odpovědi] )
) * 100`,
        `NPS =
DIVIDE (
    SUM ( 'NPS survey'[Promoters] ) - SUM ( 'NPS survey'[Detractors] ),
    SUM ( 'NPS survey'[Responses] )
) * 100`,
        liveM((m) => npsFmt(m.nps))
      ),
      daxBlock(
        T('AI připravenost', 'AI readiness'),
        `AI připravenost =
-- Kroky je odpojená tabulka: prázdný slicer = výchozí model, ne „vše“
IF (
    ISFILTERED ( Kroky[Krok] ),
    SUM ( Kroky[Váha] ),
    0
)`,
        `AI readiness =
-- Steps is a disconnected table: an empty slicer = the original model, not “all”
IF (
    ISFILTERED ( Steps[Step] ),
    SUM ( Steps[Weight] ),
    0
)`,
        (engine) => `${scoreOf(stepsOn(engine.query('__about')))} / 100`,
        T('Bez ISFILTERED by prázdný výběr vrátil součet všech vah (100) – v Power BI totiž „nic nevybráno“ znamená „vše“.', 'Without ISFILTERED an empty selection would return all weights (100) – in Power BI “nothing selected” means “everything”.')
      ),
    ],
  },
  {
    id: 'prep',
    title: T('Příprava pro AI', 'Prep data for AI'),
    blocks: [
      { p: T('V Power BI Desktopu je na kartě Domů tlačítko „Prep data for AI“ (v náhledu; stejná volba je u sémantického modelu ve službě). Nastavení patří modelu, ne jednotlivé sestavě, a vyžaduje zapnuté Q&A pro model. Nabízí tři nástroje:', 'Power BI Desktop has a “Prep data for AI” button on the Home ribbon (in preview; the same option is on the semantic model in the service). The settings belong to the model, not to a single report, and need Q&A turned on for the model. It offers three tools:') },
      {
        kv: [
          [T('AI data schema', 'AI data schema'), T('Vyberete tabulky, sloupce a míry, se kterými smí Copilot při datových otázkách pracovat. Skrytá pole jsou ve výchozím stavu vynechaná. Neplatí, když Copilot tvoří stránku sestavy, hledá obsah nebo píše dotazy DAX – tehdy vidí celý model.', 'Choose the tables, columns and measures Copilot may use for data questions. Hidden fields are left out by default. It does not apply when Copilot creates a report page, searches or writes DAX queries – then it sees the whole model.')],
          [T('AI instrukce', 'AI instructions'), T('Volný text s obchodním kontextem a pravidly (až 10 000 znaků). Jazykový model ho bere jako vodítko, dodržení není zaručené.', 'Free text with business context and rules (up to 10,000 characters). The language model treats it as guidance; compliance is not guaranteed.')],
          [T('Ověřené odpovědi', 'Verified answers'), T('Vizuál spojený se spouštěcími frázemi (doporučeno 5–7). Na podobně položenou otázku vrátí Copilot právě tento vizuál; fráze lze přeformulovat, ne vyměnit míru nebo pole. Pole vizuálu musí být v modelu viditelná.', 'A visual tied to trigger phrases (5–7 recommended). For a similar question Copilot returns exactly that visual; phrases can be reworded, but not swapped for another measure or field. The visual’s fields must be visible in the model.')],
        ],
      },
      { p: T('Hotový model může vlastník v nastavení sémantického modelu označit „Approved for Copilot“ (dříve „Prepped for AI“). Sestavy nad modelem označení dědí; u neschválených dat samostatný Copilot upozorní, že odpověď může mít nižší kvalitu.', 'Once ready, the owner can mark the model “Approved for Copilot” in the semantic model settings (formerly “Prepped for AI”). Reports on the model inherit it; for unapproved data the standalone Copilot warns that the answer may be lower quality.') },
      { h: T('Co zůstává práce v modelu', 'What stays model work') },
      {
        ul: [
          T('Názvy, popisy a synonyma (lingvistické schéma sdílené s Q&A) – Prep data for AI je nenahrazuje.', 'Names, descriptions and synonyms (the linguistic schema shared with Q&A) – Prep data for AI does not replace them.'),
          T('Čisté hodnoty – mapovací tabulka v DWH nebo dataflow, ne opravy v DAX.', 'Clean values – a mapping table in the DWH or dataflow, not fixes in DAX.'),
          T('Explicitní míry a hvězdicové schéma s označenou tabulkou kalendáře.', 'Explicit measures and a star schema with a marked date table.'),
        ],
      },
      { h: T('AI instrukce v tomto modelu', 'AI instructions in this model') },
      { ul: INSTRUCTIONS },
      { h: T('Ověřené odpovědi v tomto modelu', 'Verified answers in this model') },
      { ul: VERIFIED },
      { note: T('Microsoft sám uvádí, že instrukce neopraví chybné vztahy ani nevhodnou agregaci – to se musí vyřešit v modelu. Proto jsou instrukce a ověřené odpovědi v tomto reportu poslední krok, ne náhrada předchozích šesti.', 'Microsoft itself notes that instructions cannot fix wrong relationships or inappropriate aggregation – that has to be solved in the model. That is why instructions and verified answers are the last step here, not a substitute for the first six.') },
    ],
  },
  {
    id: 'decisions',
    title: T('Rozhodnutí', 'Decisions'),
    blocks: [
      {
        decisions: [
          {
            q: T('Proč AI nad neupraveným modelem selhává', 'Why AI fails on a messy model'),
            a: T('AI vidí jen metadata: názvy, typy, výchozí agregaci a ukázky hodnot. Z „arpu_amt“ se součtem jako výchozí agregací a z pěti zápisů Prahy vyrobí věrohodně vypadající, ale špatné číslo. Horší než žádná odpověď je odpověď, která vypadá správně.', 'AI sees only metadata: names, types, default aggregation and sample values. From “arpu_amt” summed by default and five spellings of Prague it produces a plausible-looking wrong number. A wrong answer that looks right is worse than none.'),
          },
          {
            q: T('Explicitní míry místo sloupců', 'Explicit measures instead of columns'),
            a: T('Stav zákazníků je semi-aditivní, churn a ARPU jsou podíly – žádné z nich nesmí vzniknout součtem sloupce. Číselné sloupce skrýváme a nastavujeme jim „Nesumarizovat“; lidé i AI pak používají stejnou definici míry.', 'The subscriber balance is semi-additive, churn and ARPU are ratios – none may come from summing a column. Raw numeric columns are hidden and set to “Don’t summarize”; people and AI then use the same measure definition.'),
          },
          {
            q: T('Čistit u zdroje, ne v DAX', 'Clean at the source, not in DAX'),
            a: T('Mapovací tabulka krajů a segmentů patří do DWH nebo dataflow, aby byla hodnota stejná v sestavách, exportech i pro AI. Prázdný kraj dohledáme z adresy; co dohledat nejde, dostane explicitní člen „Neuvedeno“, ne prázdnou hodnotu.', 'The region and segment mapping belongs in the DWH or a dataflow so the value is the same in reports, exports and for AI. A blank region is looked up from the address; what cannot be resolved gets an explicit “Not stated” member, not a blank.'),
          },
          {
            q: T('Instrukce a ověřené odpovědi jsou pojistka, ne oprava', 'Instructions and verified answers are a safety net, not a fix'),
            a: T('Instrukce interpretuje jazykový model a dodržení není zaručené; ověřené odpovědi kryjí jen předem známé otázky. Model se špatnou agregací tím neopravíme – proto je to poslední krok s nejnižší váhou a jediná otázka, kterou sám opraví, je otázka na budoucnost.', 'Instructions are interpreted by a language model and compliance is not guaranteed; verified answers cover only known questions. They cannot fix a model with wrong aggregation – so this is the last step with the lowest weight, and the only question it fixes on its own is the one about the future.'),
          },
          {
            q: T('Testovací otázky jako regresní test', 'Test questions as a regression suite'),
            a: T('Šest otázek s očekávanou odpovědí z měr se pouští po každé změně modelu. Označení „Approved for Copilot“ zapínáme až při 6 z 6; skóre je jen náš vážený kontrolní seznam, žádná metrika Microsoftu.', 'Six questions with expected answers from the measures run after every model change. “Approved for Copilot” is switched on only at 6 of 6; the score is just our weighted checklist, not a Microsoft metric.'),
          },
          {
            q: T('Skrýt v modelu, nebo jen vynechat z AI schématu', 'Hide in the model, or just leave out of the AI schema'),
            a: T('Technická pole a klíče skrýváme v modelu – nepotřebuje je nikdo. Pole, která sestavy potřebují, ale AI by mátla (výnosy s DPH pro fakturaci), jen vynecháme z AI data schema. Ověřená odpověď navíc se skrytými poli nefunguje.', 'Technical fields and keys are hidden in the model – nobody needs them. Fields that reports need but that would confuse AI (revenue incl. VAT for invoicing) are only left out of the AI data schema. A verified answer also does not work with hidden fields.'),
          },
        ],
      },
    ],
  },
];

/* =====================================================================
   DEFINICE REPORTU
   ===================================================================== */

const CSS = `
.pv[data-report="linkora"] .lk-steps { display: flex; flex-direction: column; gap: 8px; height: 100%; }
.pv[data-report="linkora"] .lk-steplist { display: flex; flex: 1; flex-direction: column; gap: 6px; min-height: 0; margin: 0; padding: 0 2px 0 0; overflow: auto; list-style: none; }
.pv[data-report="linkora"] .lk-step { display: grid; grid-template-columns: 24px minmax(0, 1fr) auto; gap: 0 9px; align-items: start; width: 100%; padding: 8px 10px; border: 1px solid #d5dbe4; border-radius: 6px; background: #fff; color: var(--pv-ink); font: inherit; text-align: left; cursor: pointer; }
.pv[data-report="linkora"] .lk-step:hover { border-color: var(--t-primary); }
.pv[data-report="linkora"] .lk-step[aria-pressed="true"] { border-color: var(--t-primary); background: #eef4fc; }
.pv[data-report="linkora"] .lk-step-n { display: grid; place-items: center; width: 22px; height: 22px; border: 1.5px solid #8a8886; border-radius: 50%; font-size: 11.5px; font-weight: 700; color: var(--pv-ink-2); }
.pv[data-report="linkora"] .lk-step[aria-pressed="true"] .lk-step-n { border-color: var(--t-primary); background: var(--t-primary); color: #fff; }
.pv[data-report="linkora"] .lk-step-l { display: block; font-size: 13px; font-weight: 600; line-height: 1.3; }
.pv[data-report="linkora"] .lk-step-x { display: block; margin-top: 2px; font-size: 11.5px; line-height: 1.35; color: var(--pv-ink-2); overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.pv[data-report="linkora"] .lk-step-w { padding-top: 2px; font-size: 11px; font-weight: 600; color: var(--pv-ink-3); white-space: nowrap; }
.pv[data-report="linkora"] .lk-acts { display: flex; flex-wrap: wrap; gap: 6px; }
.pv[data-report="linkora"] .lk-btn { flex: 1 1 auto; min-height: 32px; padding: 0 12px; border: 1px solid var(--t-primary); border-radius: 4px; background: var(--t-primary); color: #fff; font: 600 12.5px var(--pv-font); cursor: pointer; }
.pv[data-report="linkora"] .lk-btn.is-ghost { background: #fff; color: var(--t-primary); }
.pv[data-report="linkora"] .lk-btn:disabled { opacity: .45; cursor: default; }
.pv[data-report="linkora"] .lk-sch { height: 100%; overflow: auto; font-size: 12px; line-height: 1.35; }
.pv[data-report="linkora"] .lk-sum { margin: 0 0 8px; padding: 6px 8px; border-radius: 6px; background: #eef3f9; font-size: 11.5px; color: var(--pv-ink-2); }
.pv[data-report="linkora"] .lk-sum strong { color: var(--pv-ink); }
.pv[data-report="linkora"] .lk-tb { margin: 0 0 10px; }
.pv[data-report="linkora"] .lk-tb-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 6px; margin: 0 0 3px; font-size: 12.5px; font-weight: 600; }
.pv[data-report="linkora"] .lk-kind { padding: 0 6px; border-radius: 8px; background: #e6edf7; color: #1d3f6e; font-size: 10.5px; font-weight: 600; }
.pv[data-report="linkora"] .lk-kind.is-fact { background: #dbe8f8; }
.pv[data-report="linkora"] .lk-kind.is-ok { background: #e2f3e9; color: #0b5e2f; }
.pv[data-report="linkora"] .lk-fl { margin: 0; padding: 0 0 0 6px; border-left: 2px solid #e1e6ee; list-style: none; }
.pv[data-report="linkora"] .lk-f { padding: 2px 0 2px 6px; overflow-wrap: anywhere; }
.pv[data-report="linkora"] .lk-f.is-tech .lk-fn { color: var(--pv-ink-2); }
.pv[data-report="linkora"] .lk-ico { display: inline-block; min-width: 20px; font-size: 10.5px; color: var(--pv-ink-3); }
.pv[data-report="linkora"] .lk-raw { margin-right: 5px; color: var(--pv-ink-3); font-weight: 400; }
.pv[data-report="linkora"] .lk-tag { display: inline-block; margin-left: 5px; padding: 0 5px; border-radius: 7px; background: #fbe9eb; color: #a4262c; font-size: 10px; font-weight: 600; vertical-align: 1px; }
.pv[data-report="linkora"] .lk-d, .pv[data-report="linkora"] .lk-s, .pv[data-report="linkora"] .lk-v { display: block; margin: 1px 0 0 20px; font-size: 11px; line-height: 1.4; color: var(--pv-ink-2); }
.pv[data-report="linkora"] .lk-d.is-tb { margin: 0 0 3px 26px; }
.pv[data-report="linkora"] .lk-s { color: #3d5a80; }
.pv[data-report="linkora"] .lk-v.is-raw { color: #a4262c; }
.pv[data-report="linkora"] .lk-v.is-clean { color: #0b6a36; }
.pv[data-report="linkora"] .lk-h { margin: 3px 0 0 8px; font-size: 11px; line-height: 1.4; color: var(--pv-ink-3); overflow-wrap: anywhere; }
.pv[data-report="linkora"] .lk-instr { padding: 8px 10px; border-radius: 6px; background: #fff7eb; }
.pv[data-report="linkora"] .lk-instr ul { margin: 0 0 6px; padding-left: 18px; font-size: 11.5px; line-height: 1.4; color: #3b3a39; }
.pv[data-report="linkora"] .pv-k-table .pt td.is-left { min-width: 92px; white-space: normal; }
.pv[data-report="linkora"] .pv-k-table .pt tbody th { min-width: 150px; max-width: 230px; white-space: normal; }
.pv[data-report="linkora"] .pv-k-table .pt td, .pv[data-report="linkora"] .pv-k-table .pt th { vertical-align: top; }
`;

export default {
  id: 'linkora',
  company: { name: 'Linkora', tag: T('Mobilní a internetový operátor', 'Mobile and internet operator') },
  title: T('Data připravená pro AI', 'AI-ready data'),
  asOf: '2026-11-30',
  mainTable: 'subs',
  theme: {
    primary: '#0057b8',
    accent: '#d97000',
    canvas: '#eef3f9',
    header: { bg: '#00336e', fg: '#ffffff', sub: '#c7d9f0', accent: '#ffb347' },
    data: ['#0057b8', '#d97000', '#2aa86c', '#7b4fc9', '#0b8fb3', '#c2367a'],
    good: '#107c41',
    bad: '#c4314b',
    py: '#9aa3ad',
    plan: '#3b3a39',
  },
  fields: {
    year: { label: T('Rok', 'Year'), values: [2025, 2026] },
    month: { label: T('Měsíc', 'Month'), values: MONTHS12, format: (m) => monthName(m, true) },
    region: { label: dyn(T('Kraj', 'Region'), 'reg_cd'), values: REGIONS.map((r) => r.id), format: (id) => (isRawUI() ? id : regionName(id)) },
    segment: { label: dyn(T('Segment', 'Segment'), 'cust_seg_cd'), values: SEGMENTS.map((s) => s.id), format: (id) => (isRawUI() ? SEGMENT[id].raw : segmentName(id)) },
    product: { label: dyn(T('Produkt', 'Product'), 'prod_ln'), values: PRODUCTS.map((p) => p.id), format: (id) => (isRawUI() ? PRODUCT[id].raw : productName(id)) },
    tariff: { label: dyn(T('Tarif', 'Tariff'), 'trf_cd'), values: TARIFFS.map((t) => t.id), format: (id) => (isRawUI() ? TARIFF[id].raw : tariffName(id)) },
    step: { label: T('Krok přípravy', 'Preparation step'), values: STEPS.map((s) => s.id), format: (id) => L(STEP[id].label) },
    naming: { label: T('Názvy polí', 'Field names'), values: ['biz', 'raw'], format: (v) => (v === 'raw' ? L(T('Technické', 'Technical')) : L(T('Srozumitelné', 'Readable'))) },
  },
  defaults: { year: [2026] },
  filtersNote: T('Slicery na stránce Obchodní přehled platí pro celý report. Testovací otázky počítají vždy s celým modelem – jako otázka uživatele bez filtrů. Kroky přípravy přepínáte na stránce AI připravenost.', 'The slicers on the Business overview page apply to the whole report. Test questions always use the whole model – like a user question without filters. Preparation steps are switched on the AI readiness page.'),
  tables: build,
  pages: [readiness, business],
  about,
  css: CSS,
};
