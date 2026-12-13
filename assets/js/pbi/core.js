// Společný základ prohlížeče reportů: texty, formáty čísel, měsíce, náhodná data, pomocné výpočty.
// Všechna data v ukázkách jsou fiktivní a generují se deterministicky (při každém načtení stejně).

import { getLang, L, num } from '../i18n.js';

export { getLang, L, num };

/** Dvojjazyčný text: T('Tržby', 'Revenue'). Překládá se funkcí L(). */
export const T = (cs, en = cs) => ({ cs, en });

export const MONTHS = {
  cs: ['led', 'úno', 'bře', 'dub', 'kvě', 'čvn', 'čvc', 'srp', 'zář', 'říj', 'lis', 'pro'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
export const MONTHS_LONG = {
  cs: ['leden', 'únor', 'březen', 'duben', 'květen', 'červen', 'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
/** Název měsíce 1–12. */
export const monthName = (m, long = false) => (long ? MONTHS_LONG : MONTHS)[getLang()][m - 1] || String(m);

const minus = (text) => text.replace(/-/g, '−');
const locale = () => (getLang() === 'cs' ? 'cs-CZ' : 'en-US');

/** Číslo s pevným počtem desetinných míst. */
export function fixed(value, decimals = 0) {
  return num(value, decimals);
}

/** Procento z podílu 0–1: pct(0.125) → „12,5 %“. */
export function pct(value, decimals = 1, { sign = false } = {}) {
  if (!Number.isFinite(value)) return '—';
  return minus(
    new Intl.NumberFormat(locale(), {
      style: 'percent',
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      signDisplay: sign ? 'exceptZero' : 'auto',
    }).format(value)
  );
}

/** Rozdíl v procentních bodech: pp(0.012) → „+1,2 p. b.“. */
export function pp(value, decimals = 1) {
  if (!Number.isFinite(value)) return '—';
  const n = minus(
    new Intl.NumberFormat(locale(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals, signDisplay: 'exceptZero' }).format(value * 100)
  );
  return getLang() === 'cs' ? `${n} p. b.` : `${n} pp`;
}

const UNITS = {
  cs: { 0: '', 1: 'tis.', 2: 'mil.', 3: 'mld.' },
  en: { 0: '', 1: 'K', 2: 'M', 3: 'B' },
};

function scale(value, unit) {
  const a = Math.abs(value);
  let k = 0;
  if (unit === 'auto') k = a >= 1e9 ? 3 : a >= 1e6 ? 2 : a >= 1e4 ? 1 : 0;
  else if (typeof unit === 'number') k = unit;
  return { k, v: value / Math.pow(1000, k) };
}

// výchozí počet desetinných míst podle velikosti čísla po převodu na jednotky
const autoDecimals = (k, v) => (k === 0 ? 0 : Math.abs(v) < 10 ? 2 : 1);

/**
 * Částka v Kč se zobrazovacími jednotkami jako v Power BI:
 * money(145_900_000) → „145,9 mil. Kč“ / „CZK 145.9M“.
 * opts: { unit: 'auto' | 0–3, decimals, sign, currency: false }
 */
export function money(value, opts = {}) {
  if (!Number.isFinite(value)) return '—';
  const { unit = 'auto', sign = false, currency = true } = opts;
  const { k, v } = scale(value, unit);
  const d = opts.decimals ?? autoDecimals(k, v);
  const n = minus(
    new Intl.NumberFormat(locale(), { minimumFractionDigits: d, maximumFractionDigits: d, signDisplay: sign ? 'exceptZero' : 'auto' }).format(v)
  );
  const u = UNITS[getLang()][k];
  if (getLang() === 'cs') return `${n}${u ? ` ${u}` : ''}${currency ? ' Kč' : ''}`;
  return `${currency ? 'CZK ' : ''}${n}${u}`;
}

/** Počet kusů / osob se zobrazovacími jednotkami: count(12400) → „12,4 tis.“ / „12.4K“. */
export function count(value, opts = {}) {
  if (!Number.isFinite(value)) return '—';
  const { unit = 'auto', sign = false } = opts;
  const { k, v } = scale(value, unit);
  const d = opts.decimals ?? autoDecimals(k, v);
  const n = minus(
    new Intl.NumberFormat(locale(), { minimumFractionDigits: d, maximumFractionDigits: d, signDisplay: sign ? 'exceptZero' : 'auto' }).format(v)
  );
  const u = UNITS[getLang()][k];
  if (!u) return n;
  return getLang() === 'cs' ? `${n} ${u}` : `${n}${u}`;
}

/** Krátký popisek osy: axisMoney(120e6) → „120 mil.“ / „120M“ (bez měny). */
export function axis(value, step = 0) {
  const a = Math.max(Math.abs(value), Math.abs(step));
  const k = a >= 1e9 ? 3 : a >= 1e6 ? 2 : a >= 1e4 ? 1 : 0;
  const v = value / Math.pow(1000, k);
  const s = step / Math.pow(1000, k);
  const d = s && Math.abs(s) < 1 ? (Math.abs(s) < 0.1 ? 2 : 1) : 0;
  const n = minus(new Intl.NumberFormat(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(v));
  const u = UNITS[getLang()][k];
  if (!u) return n;
  return getLang() === 'cs' ? `${n} ${u}` : `${n}${u}`;
}

/** Popisek osy pro procenta (hodnoty 0–1). */
export function axisPct(value, step = 0.1) {
  const d = step < 0.01 ? 1 : 0;
  return pct(value, d);
}

/** Datum ve formátu „30. 11. 2026“ / „Nov 30, 2026“. ISO řetězec „2026-11-30“. */
export function date(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  if (getLang() === 'cs') return `${d}. ${m}. ${y}`;
  return `${MONTHS.en[m - 1]} ${d}, ${y}`;
}

/* ---------- výpočty ---------- */

export const sum = (rows, key) => {
  let s = 0;
  if (typeof key === 'function') for (const r of rows) s += key(r) || 0;
  else for (const r of rows) s += r[key] || 0;
  return s;
};

/** Seskupí řádky podle pole a sečte zadané míry: group(rows, 'region', ['rev', 'gm']). */
export function group(rows, field, keys) {
  const out = new Map();
  for (const r of rows) {
    const g = typeof field === 'function' ? field(r) : r[field];
    let acc = out.get(g);
    if (!acc) {
      acc = {};
      for (const k of keys) acc[k] = 0;
      out.set(g, acc);
    }
    for (const k of keys) acc[k] += r[k] || 0;
  }
  return out;
}

export const ratio = (a, b) => (b ? a / b : NaN);
export const growth = (cur, prev) => (prev ? cur / prev - 1 : NaN);
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/** Deterministický generátor pseudonáhodných čísel 0–1 (mulberry32). */
export function random(seed = 1) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Náhodná odchylka kolem 1: jitter(rnd, 0.05) → 0,95–1,05. */
export const jitter = (rnd, amount) => 1 + (rnd() * 2 - 1) * amount;

/** Číselný hash textu – na semínka generátoru. */
export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* ---------- osy a křivky ---------- */

function niceStep(range, count) {
  const raw = range / Math.max(1, count);
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  const unit = raw / power;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
  return nice * power;
}

/** „Hezký“ rozsah osy: niceDomain(0, 87) → { lo: 0, hi: 100, step: 20, ticks: [0, 20, …] }. */
export function niceDomain(min, max, count = 4) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    min = 0;
    max = 1;
  }
  if (min === max) {
    if (min === 0) max = 1;
    else if (min > 0) min = 0;
    else max = 0;
  }
  const step = niceStep(max - min, count);
  const lo = Math.floor(min / step + 1e-9) * step;
  const hi = Math.ceil(max / step - 1e-9) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e9) / 1e9);
  return { lo, hi, step, ticks };
}

/** Hladká křivka bez přestřelení (monotónní kubická interpolace). Body s y === null přeruší čáru. */
export function monotonePath(points) {
  const parts = [];
  let run = [];
  for (const p of points) {
    if (p.y === null || !Number.isFinite(p.y)) {
      if (run.length) parts.push(run);
      run = [];
    } else run.push(p);
  }
  if (run.length) parts.push(run);
  return parts.map(segment).join('');
}

function segment(points) {
  const n = points.length;
  if (n === 1) return `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}h0.01`;
  if (n === 2) return `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}L${points[1].x.toFixed(1)},${points[1].y.toFixed(1)}`;
  const dx = [];
  const slope = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(points[i + 1].x - points[i].x);
    slope.push((points[i + 1].y - points[i].y) / dx[i]);
  }
  const t = [slope[0]];
  for (let i = 1; i < n - 1; i++) t.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
  t.push(slope[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / slope[i];
    const b = t[i + 1] / slope[i];
    const h = a * a + b * b;
    if (h > 9) {
      const k = 3 / Math.sqrt(h);
      t[i] = k * a * slope[i];
      t[i + 1] = k * b * slope[i];
    }
  }
  let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const h = dx[i] / 3;
    d += `C${(p0.x + h).toFixed(1)},${(p0.y + t[i] * h).toFixed(1)} ${(p1.x - h).toFixed(1)},${(p1.y - t[i + 1] * h).toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  }
  return d;
}

/* ---------- barvy ---------- */

export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(v, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Smíchá dvě barvy: mix('#ffffff', '#0f7b4f', 0.4). */
export function mix(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Relativní jas (WCAG) – podle něj se volí bílý nebo tmavý text na barevné ploše. */
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const inkOn = (hex) => (luminance(hex) > 0.4 ? '#252423' : '#ffffff');

/** Kontrastní poměr WCAG dvou barev. */
export function contrast(a, b) {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Tmavý, nebo světlý text – ten, který má na dané ploše vyšší kontrast. */
export const bestInk = (bg, dark = '#1b1a19', light = '#ffffff') => (contrast(bg, dark) >= contrast(bg, light) ? dark : light);

/* ---------- OKLCH: z něj se odvozují barvy pro tmavý režim ---------- */

const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const toGam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

/** '#0f7b4f' → [L, C, h] (h v radiánech). */
export function toOklch(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => toLin(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)];
}

function oklchToLinRgb(L, C, h) {
  const A = C * Math.cos(h);
  const B = C * Math.sin(h);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

/** [L, C, h] → hex; mimo sRGB ubírá sytost (odstín i světlost drží). */
export function fromOklch(L, C, h) {
  const inGamut = (c) => c.every((v) => v >= -1e-4 && v <= 1 + 1e-4);
  let rgb = oklchToLinRgb(L, C, h);
  if (!inGamut(rgb)) {
    let lo = 0;
    let hi = C;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToLinRgb(L, mid, h))) lo = mid;
      else hi = mid;
    }
    rgb = oklchToLinRgb(L, lo, h);
  }
  return `#${rgb.map((v) => Math.round(toGam(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** Stejný odstín, světlost posunutá do pásma lo–hi (pro značky na tmavé ploše). */
export function shiftL(hex, lo, hi = lo) {
  const [L, C, h] = toOklch(hex);
  return fromOklch(Math.min(hi, Math.max(lo, L)), C, h);
}

/** Tmavá plocha s nádechem barvy značky: světlost L, sytost nejvýš maxC. */
export function tint(hex, L, maxC = 0.02) {
  const [, C, h] = toOklch(hex);
  return fromOklch(L, Math.min(C, maxC), h);
}

/* ---------- měření textu ---------- */

let measureCtx = null;
/** Šířka textu v px (pro popisky os a zkracování). */
export function textWidth(text, size = 11, weight = 400) {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  measureCtx.font = `${weight} ${size}px "Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif`;
  return measureCtx.measureText(String(text)).width;
}

/** Zkrátí text na danou šířku s výpustkou. */
export function fitText(text, width, size = 11, weight = 400) {
  const s = String(text);
  if (textWidth(s, size, weight) <= width) return s;
  let lo = 0;
  let hi = s.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (textWidth(`${s.slice(0, mid)}…`, size, weight) <= width) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? `${s.slice(0, lo).trimEnd()}…` : '';
}
