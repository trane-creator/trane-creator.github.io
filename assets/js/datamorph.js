// Úvodní scéna „Od dat k rozhodnutí“ – canvas 2D, bez knihoven.
// Tisíce bodů projdou čtyřmi stavy a příběh se pak opakuje s dalším reportem:
//   1. surová data – rotující galaxie bodů a mezi nimi „špinavé“ hodnoty,
//   2. datový model – hvězdicové schéma, data tečou po vazbách do faktové tabulky,
//   3. report – body shora dolů poskládají skutečný snímek reportu (barvy berou z obrázku),
//      pak se ukáže ostrý snímek a klepnutím se otevře interaktivní report,
//   4. rozhodnutí – body se slijí do klíčového čísla z reportu a k němu jedna věta.
// Respektuje „omezit pohyb“ (zůstane statický snímek), jde pozastavit a mimo obrazovku se nekreslí.

import { clamp, reducedMotion } from './util.js';
import { getLang } from './i18n.js';

const T = (cs, en) => ({ cs, en });
const tr = (v) => (v && typeof v === 'object' ? v[getLang()] ?? v.cs : v || '');

/* ---------- obsah ---------- */

const ACTS = [
  {
    key: 'data', move: 1.6, hold: 2.6,
    step: T('Data', 'Data'),
    title: T('Surová data', 'Raw data'),
    text: T('Tisíce řádků z ERP, Excelu a API – každý zdroj jinak, plno překlepů a mezer.', 'Thousands of rows from ERP, Excel and APIs — every source different, full of typos and gaps.'),
  },
  {
    key: 'model', move: 1.8, hold: 2.7,
    step: T('Model', 'Model'),
    title: T('Datový model', 'Data model'),
    text: T('Hvězdicové schéma: fakta uprostřed, dimenze kolem. Jedna verze pravdy pro všechny reporty.', 'A star schema: facts in the middle, dimensions around. One version of the truth for every report.'),
  },
  {
    key: 'report', move: 2.1, hold: 4.6,
    step: T('Report', 'Report'),
    title: T('Report', 'Report'),
    text: null, // firma · nástroj (doplní se podle příběhu)
  },
  {
    key: 'decision', move: 1.8, hold: 3.2,
    step: T('Rozhodnutí', 'Decision'),
    title: T('Rozhodnutí', 'Decision'),
    text: T('Z reportu jedna jasná odpověď – a podle ní další krok.', 'One clear answer from the report — and the next step that follows.'),
  },
];
const SHOT_IN = 0.45; // s po doběhnutí bodů se ukáže ostrý snímek
const SHOT_OUT = 0.8; // s před koncem aktu snímek zmizí

// Příběhy navazují na reporty z data/reports.js (pole viewer). Čísla odpovídají výchozímu
// stavu reportu, který je na snímku – nic se tu nevymýšlí zvlášť.
const STORIES = [
  {
    viewer: 'velmora',
    big: T('+5,9 %', '+5.9%'),
    insight: T('Tržby 7,07 mld. Kč – meziročně o 5,9 % výš.', 'Revenue of CZK 7.07 bn — up 5.9% year on year.'),
    model: { fact: T('Prodeje', 'Sales'), dims: [T('Datum', 'Date'), T('Produkt', 'Product'), T('Kraj', 'Region'), T('Kanál', 'Channel')] },
  },
  {
    viewer: 'kavelo',
    big: T('+19,7 %', '+19.7%'),
    insight: T('Tržby 177,4 mil. Kč, meziročně +19,7 % – asistent odpovídá nad stejným modelem.', 'Revenue of CZK 177.4 M, up 19.7% — the assistant answers from the same model.'),
    model: { fact: T('Prodeje', 'Sales'), dims: [T('Datum', 'Date'), T('Produkt', 'Product'), T('Země', 'Country'), T('Zdroj', 'Source')] },
  },
  {
    viewer: 'kargova',
    big: T('94,8 %', '94.8%'),
    insight: T('Sklad Praha-východ: OTIF 94,8 % – těsně pod cílem 95 %.', 'Praha-východ warehouse: OTIF 94.8% — just below the 95% target.'),
    model: { fact: T('Dodávky', 'Deliveries'), dims: [T('Datum', 'Date'), T('Sklad', 'Warehouse'), T('Dopravce', 'Carrier'), T('Příčina', 'Cause')] },
  },
  {
    viewer: 'linkora',
    big: T('6/6', '6/6'),
    insight: T('Po sedmi krocích přípravy dat odpoví AI správně na 6 ze 6 testovacích otázek.', 'After seven data-preparation steps, AI answers 6 of 6 test questions correctly.'),
    model: { fact: T('Pohyby zákazníků', 'Subscriber moves'), dims: [T('Kalendář', 'Calendar'), T('Tarif', 'Tariff'), T('Kraj', 'Region'), T('Segment', 'Segment')] },
  },
  {
    viewer: 'wattena',
    big: T('+2,1 %', '+2.1%'),
    insight: T('Náklady 66,7 mil. Kč nad plánem – nejvíc opravy a údržba.', 'Costs CZK 66.7 M over plan — mostly repairs and maintenance.'),
    model: { fact: T('Skutečnost', 'Actuals'), dims: [T('Datum', 'Date'), T('Středisko', 'Cost centre'), T('Účet', 'Account'), T('Divize', 'Division')] },
  },
  {
    viewer: 'tervina',
    big: T('8×', '8×'),
    insight: T('Power BI Pro obnoví model 8× denně, kapacita až 48× – podklad pro volbu platformy.', 'Power BI Pro refreshes a model 8× a day, capacity up to 48× — input for the platform choice.'),
    model: { fact: T('Obnovení', 'Refreshes'), dims: [T('Kalendář', 'Calendar'), T('Položka', 'Item'), T('Prostor', 'Workspace'), T('Důvod', 'Reason')] },
  },
];

const UI_TXT = {
  cs: { step: (k, n, l) => `Krok ${k} z ${n}: ${l}`, steps: 'Kroky příběhu', pause: 'Pozastavit animaci', play: 'Spustit animaci', open: 'Otevřít report', alt: (c) => `Ukázkový report fiktivní firmy ${c}` },
  en: { step: (k, n, l) => `Step ${k} of ${n}: ${l}`, steps: 'Story steps', pause: 'Pause the animation', play: 'Play the animation', open: 'Open the report', alt: (c) => `Sample report of the fictional company ${c}` },
};
const DIRTY = ['NULL', '"PHA "', '13/2026', '#N/A', 'praha', '1 234,5 Kč'];

/* ---------- pomocné ---------- */

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const rnd = (() => {
  let s = 20261213; // deterministicky, ať scéna vypadá při každém načtení stejně
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
})();
const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;

function parseColor(str, fallback) {
  const s = String(str || '').trim();
  let m = s.match(/^#([0-9a-f]{6})$/i);
  if (m) {
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  m = s.match(/^#([0-9a-f]{3})$/i);
  if (m) return m[1].split('').map((c) => parseInt(c + c, 16));
  m = s.match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/);
  if (m) return [+m[1], +m[2], +m[3]];
  return fallback;
}
const mixRgb = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

/** Bod na obvodu zaobleného obdélníku; s ∈ [0, 1). */
function rrPoint(x, y, w, h, r, s) {
  const sh = w - 2 * r;
  const sv = h - 2 * r;
  const arc = (Math.PI * r) / 2;
  let d = s * (2 * sh + 2 * sv + 4 * arc);
  const corner = (cx, cy, a0) => {
    const a = a0 + d / r;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  if (d < sh) return [x + r + d, y];
  d -= sh;
  if (d < arc) return corner(x + w - r, y + r, -Math.PI / 2);
  d -= arc;
  if (d < sv) return [x + w, y + r + d];
  d -= sv;
  if (d < arc) return corner(x + w - r, y + h - r, 0);
  d -= arc;
  if (d < sh) return [x + w - r - d, y + h];
  d -= sh;
  if (d < arc) return corner(x + r, y + h - r, Math.PI / 2);
  d -= arc;
  if (d < sv) return [x, y + h - r - d];
  d -= sv;
  return corner(x + r, y + r, Math.PI);
}

/* ---------- scéna ---------- */

export function initDataMorph(root) {
  if (!root) return;
  const scene = root.querySelector('.dm-scene');
  const shot = root.querySelector('.dm-shot');
  const shotImg = shot && shot.querySelector('img');
  const cap = root.querySelector('.dm-cap');
  if (!scene || !shot || !shotImg || !cap) return;

  const reports = Array.isArray(window.REPORTS) ? window.REPORTS : [];
  const stories = STORIES.map((s) => {
    const r = reports.find((x) => x && x.viewer === s.viewer);
    return r && r.image ? { ...s, id: r.id, company: r.company || '', tools: Array.isArray(r.tools) ? r.tools : [], image: r.image, imageDark: r.imageDark || r.image } : null;
  }).filter(Boolean);
  if (!stories.length) return;

  const u = () => UI_TXT[getLang()] || UI_TXT.cs;
  const dark = () => document.documentElement.getAttribute('data-theme') === 'dark';
  const imageOf = (s) => (dark() ? s.imageDark : s.image);
  let si = 0;

  /* --- statická část: odkaz, snímek, popisky (platí i pro „omezit pohyb“) --- */
  const chipCo = shot.querySelector('.dm-chip-co');
  const chipTools = shot.querySelector('.dm-chip-tools');
  const chipOpen = shot.querySelector('.dm-chip-open-t');
  function applyStory() {
    const s = stories[si];
    shot.setAttribute('href', `#r/${s.id}`);
    shot.setAttribute('aria-label', `${u().open}: ${s.company}`);
    const src = imageOf(s);
    if (shotImg.getAttribute('src') !== src) shotImg.setAttribute('src', src);
    shotImg.setAttribute('alt', u().alt(s.company));
    if (chipCo) chipCo.textContent = s.company;
    if (chipTools) chipTools.textContent = s.tools.slice(0, 2).join(' · ');
    if (chipOpen) chipOpen.textContent = u().open;
  }
  applyStory();

  const live = !reducedMotion() && typeof HTMLCanvasElement !== 'undefined' && !!document.createElement('canvas').getContext;
  if (!live) {
    const onStatic = () => applyStory();
    document.addEventListener('langchange', onStatic);
    document.addEventListener('themechange', onStatic);
    return;
  }

  /* --- živá scéna: kostra --- */
  const canvas = document.createElement('canvas');
  canvas.className = 'dm-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const bloom = document.createElement('canvas');
  bloom.className = 'dm-bloom';
  bloom.setAttribute('aria-hidden', 'true');
  root.prepend(bloom, canvas);
  const ctx = canvas.getContext('2d');
  const bctx = bloom.getContext('2d');
  const off = document.createElement('canvas');
  const octx = off.getContext('2d', { willReadFrequently: true });

  const labels = document.createElement('div');
  labels.className = 'dm-labels';
  labels.setAttribute('aria-hidden', 'true');
  const lbl = Array.from({ length: 5 }, (_, i) => {
    const e = document.createElement('span');
    e.className = `dm-lbl${i === 0 ? ' is-fact' : ''}`;
    e.style.setProperty('--d', `${1.25 + i * 0.1}s`);
    labels.append(e);
    return e;
  });
  const dirt = document.createElement('div');
  dirt.className = 'dm-dirt';
  dirt.setAttribute('aria-hidden', 'true');
  const DIRT_POS = [[0.1, 0.12], [0.82, 0.08], [0.9, 0.62], [0.06, 0.74], [0.6, 0.94], [0.36, 0.02]];
  DIRTY.forEach((v, i) => {
    const e = document.createElement('span');
    e.textContent = v;
    e.style.left = `${DIRT_POS[i][0] * 100}%`;
    e.style.top = `${DIRT_POS[i][1] * 100}%`;
    e.style.setProperty('--d', `${0.4 + i * 0.12}s`);
    e.style.setProperty('--f', `${5 + (i % 3)}s`);
    dirt.append(e);
  });
  const insight = document.createElement('p');
  insight.className = 'dm-insight';
  scene.prepend(dirt, labels);
  scene.append(insight);

  cap.innerHTML = '<p class="dm-kicker"><span class="dm-num"></span><span class="dm-co"></span></p><p class="dm-title"></p><p class="dm-text"></p>';
  const capNum = cap.querySelector('.dm-num');
  const capCo = cap.querySelector('.dm-co');
  const capTitle = cap.querySelector('.dm-title');
  const capText = cap.querySelector('.dm-text');

  const ctrl = document.createElement('div');
  ctrl.className = 'dm-ctrl';
  const steps = document.createElement('div');
  steps.className = 'dm-steps';
  steps.setAttribute('role', 'group');
  const stepBtns = ACTS.map((a, k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dm-step';
    b.innerHTML = `<span class="dm-step-t"><span class="dm-step-n">0${k + 1}</span><span class="dm-step-l"></span></span><span class="dm-bar"><i></i></span>`;
    b.addEventListener('click', () => {
      goTo(k);
      kick();
    });
    steps.append(b);
    return b;
  });
  const pauseBtn = document.createElement('button');
  pauseBtn.type = 'button';
  pauseBtn.className = 'dm-pause';
  pauseBtn.setAttribute('aria-pressed', 'false');
  pauseBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="dm-i-pause" d="M8 5.5v13M16 5.5v13"/><path class="dm-i-play" d="M8 5.5v13l10.5-6.5z"/></svg>';
  pauseBtn.addEventListener('click', () => {
    paused = !paused;
    pauseBtn.setAttribute('aria-pressed', String(paused));
    if (paused) pointer.on = false;
    syncTexts(false);
    kick();
  });
  ctrl.append(steps, pauseBtn);
  root.append(ctrl);
  root.classList.add('is-live');

  /* --- částice --- */
  let N = 0;
  let px; let py; // poloha bez posunu od kurzoru
  let fx; let fy; // odkud se v aktu vyráží
  let tx; let ty; // cíl (pro statické cíle)
  let ox; let oy; let vx; let vy; // posun od kurzoru (pružina)
  let delay; let arc; let seed; let sizeK;
  let role; let colA; let colB; let alv;
  let gR; let gA; let gW; let gH; let gCol; // galaxie
  let lk; // index vazby (model)
  let order; let depthBuf; let bucket; let tsz;

  function alloc(n) {
    N = n;
    const F = () => new Float32Array(n);
    px = F(); py = F(); fx = F(); fy = F(); tx = F(); ty = F();
    ox = F(); oy = F(); vx = F(); vy = F();
    delay = F(); arc = F(); seed = F(); sizeK = F();
    gR = F(); gA = F(); gW = F(); gH = F(); depthBuf = F(); tsz = F();
    role = new Uint8Array(n); alv = new Uint8Array(n); gCol = new Uint8Array(n); lk = new Uint8Array(n);
    colA = new Uint16Array(n); colB = new Uint16Array(n);
    order = new Int32Array(n);
    bucket = new Uint16Array(n);
    for (let i = 0; i < n; i++) {
      seed[i] = rnd();
      arc[i] = rnd() * 2 - 1;
      sizeK[i] = 0.8 + rnd() * 0.45;
      const rr = 0.07 + 0.93 * Math.pow(rnd(), 0.85);
      gR[i] = rr;
      gA[i] = (i % 3) * ((Math.PI * 2) / 3) + rr * 3.4 + gauss() * 0.38;
      gW[i] = 0.09 + 0.3 * (1 - rr);
      gH[i] = gauss() * 7 * (1 - rr * 0.55);
      gCol[i] = rnd() < 0.08 ? 3 : rr < 0.16 ? 4 : rr < 0.42 ? 0 : rr < 0.7 ? 1 : 2;
    }
  }

  /* --- paleta: základ podle vzhledu webu + barvy aktuálního reportu --- */
  const BASE = 16; // 0 cyan, 1 violet, 2 magenta, 3 gold, 4 jádro, 5 text, 6 tlumená, 7 akcent, 8–15 přechod
  let pal = [];
  let palStr = [];
  let reportPal = [];
  function buildPalette() {
    const cs = getComputedStyle(document.documentElement);
    const d = dark();
    const cyan = parseColor(cs.getPropertyValue('--cyan'), [0, 144, 177]);
    const violet = parseColor(cs.getPropertyValue('--violet'), [120, 80, 218]);
    const gold = parseColor(cs.getPropertyValue('--gold'), [201, 133, 16]);
    const accent = parseColor(cs.getPropertyValue('--accent'), [122, 82, 230]);
    const text = parseColor(cs.getPropertyValue('--text'), d ? [236, 238, 255] : [20, 22, 50]);
    const muted = parseColor(cs.getPropertyValue('--text-3'), [93, 97, 132]);
    const magenta = d ? [240, 106, 168] : [208, 62, 140];
    const core = d ? [255, 255, 255] : [36, 28, 96];
    const grad = Array.from({ length: 8 }, (_, k) => {
      const t = k / 7;
      return t < 0.5 ? mixRgb(cyan, violet, t * 2) : mixRgb(violet, magenta, (t - 0.5) * 2);
    });
    pal = [cyan, violet, magenta, gold, core, text, muted, accent, ...grad, ...reportPal];
    const A = d ? [1, 0.68, 0.36] : [0.95, 0.62, 0.32];
    palStr = [];
    for (const c of pal) for (const a of A) palStr.push(`rgba(${c[0]},${c[1]},${c[2]},${a})`);
    counts = new Int32Array(palStr.length + 1);
    starts = new Int32Array(palStr.length);
  }
  let counts = new Int32Array(1);
  let starts = new Int32Array(1);

  /* --- rozměry --- */
  let sw = 0; let sh = 0; // scéna (CSS px)
  let offX = 0; let offY = 0; // scéna v souřadnicích plátna
  let cw = 0; let ch = 0; let dpr = 1;
  function measure() {
    const rr = root.getBoundingClientRect();
    const sr = scene.getBoundingClientRect();
    const cr = canvas.getBoundingClientRect();
    sw = sr.width;
    sh = sr.height;
    offX = sr.left - cr.left;
    offY = sr.top - cr.top;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cw = cr.width;
    ch = cr.height;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    bloom.width = Math.max(1, Math.round(cw / 4));
    bloom.height = Math.max(1, Math.round(ch / 4));
    return rr.width > 0 && sw > 0;
  }

  /* --- rozvržení jednotlivých aktů --- */
  let model = null; // { boxes, links }
  function layoutModel() {
    const W = sw;
    const H = sh;
    const fw = W * 0.3;
    const fh = H * 0.3;
    const fact = { x: W * 0.5 - fw / 2, y: H * 0.5 - fh / 2, w: fw, h: fh };
    const dw = W * 0.235;
    const dh = H * 0.22;
    const P = [[0.13, 0.14], [0.87, 0.14], [0.13, 0.86], [0.87, 0.86]];
    const dims = P.map(([a, b]) => ({ x: W * a - dw / 2, y: H * b - dh / 2, w: dw, h: dh }));
    const links = dims.map((d, k) => {
      const left = k % 2 === 0;
      const top = k < 2;
      const ax = left ? d.x + d.w : d.x;
      const ay = d.y + d.h / 2;
      const bx = fact.x + fact.w * (left ? 0.22 : 0.78);
      const by = top ? fact.y : fact.y + fact.h;
      return { ax, ay, bx, by };
    });
    model = { boxes: [fact, ...dims], links };
    // popisky
    model.boxes.forEach((b, k) => {
      lbl[k].style.left = `${b.x + b.w / 2}px`;
      lbl[k].style.top = `${b.y + b.h * (k === 0 ? 0.2 : 0.21)}px`;
    });
    // přidělení částic
    const shares = [
      ['outline', 0, 0.15], ['header', 0, 0.035], ['rows', 0, 0.09],
      ...[1, 2, 3, 4].flatMap((b) => [['outline', b, 0.075], ['header', b, 0.018], ['rows', b, 0.035]]),
      ...[0, 1, 2, 3].map((l) => ['link', l, 0.0375]),
    ];
    let i = 0;
    for (const [kind, ref, share] of shares) {
      const n = Math.round(N * share);
      for (let k = 0; k < n && i < N; k++, i++) {
        if (kind === 'link') {
          role[i] = 1;
          lk[i] = ref;
          colB[i] = 3;
          alv[i] = 0;
          continue;
        }
        const b = model.boxes[ref];
        role[i] = 0;
        let X;
        let Y;
        if (kind === 'outline') {
          [X, Y] = rrPoint(b.x, b.y, b.w, b.h, Math.min(10, b.h * 0.22), (k + rnd() * 0.6) / n);
          alv[i] = 0;
        } else if (kind === 'header') {
          X = b.x + b.w * (0.04 + 0.92 * ((k + 0.5) / n));
          Y = b.y + b.h * 0.38;
          alv[i] = 0;
        } else {
          const rows = ref === 0 ? [0.55, 0.7, 0.85] : [0.6, 0.8];
          const r = k % rows.length;
          const t = Math.floor(k / rows.length) / Math.ceil(n / rows.length);
          const cell = Math.floor(t * 3);
          X = b.x + b.w * (0.1 + 0.8 * t) + (cell - 1) * 2;
          if (Math.abs(t * 3 - Math.round(t * 3)) < 0.06) X += 3; // mezera mezi „buňkami“
          Y = b.y + b.h * rows[r];
          alv[i] = 1;
        }
        tx[i] = X;
        ty[i] = Y;
        colB[i] = ref === 0 ? 1 : 0;
      }
    }
    for (; i < N; i++) {
      // prach: tiše se vznáší kolem
      role[i] = 2;
      tx[i] = rnd() * W;
      ty[i] = rnd() * H;
      colB[i] = 6;
      alv[i] = 2;
    }
  }

  // report: rastr (halftone) skutečného snímku – mřížka bodů, barva = průměr buňky,
  // velikost = jak moc se buňka liší od pozadí. Pak se přes rastr vynoří ostrý snímek.
  const off2 = document.createElement('canvas');
  const o2 = off2.getContext('2d', { willReadFrequently: true });
  const imgCache = new Map();
  function loadImage(src) {
    if (!imgCache.has(src)) {
      imgCache.set(src, new Promise((res, rej) => {
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = src;
      }));
    }
    return imgCache.get(src);
  }
  const sampleCache = new Map();
  function sampleReport(s) {
    const src = imageOf(s);
    const key = `${src}|${Math.round(sw)}|${N}`;
    if (sampleCache.has(key)) return sampleCache.get(key);
    const p = loadImage(src).then((im) => {
      const cell = Math.sqrt((sw * sh) / (N * 0.97));
      const cols = Math.max(8, Math.floor(sw / cell));
      const rows = Math.max(5, Math.min(Math.floor(N / cols), Math.floor(sh / cell)));
      const cw2 = sw / cols;
      const ch2 = sh / rows;
      // zmenšení ve dvou krocích = průměr barvy v buňce
      off.width = cols * 4;
      off.height = rows * 4;
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(im, 0, 0, off.width, off.height);
      off2.width = cols;
      off2.height = rows;
      o2.imageSmoothingEnabled = true;
      o2.imageSmoothingQuality = 'high';
      o2.drawImage(off, 0, 0, cols, rows);
      const d = o2.getImageData(0, 0, cols, rows).data;
      // pozadí = nejčastější barva
      const hist = new Map();
      for (let k = 0; k < d.length; k += 4) {
        const q = ((d[k] >> 4) << 8) | ((d[k + 1] >> 4) << 4) | (d[k + 2] >> 4);
        hist.set(q, (hist.get(q) || 0) + 1);
      }
      let bq = 0;
      let bn = -1;
      for (const [q, n] of hist) if (n > bn) { bn = n; bq = q; }
      const bg = [((bq >> 8) & 15) * 16 + 8, ((bq >> 4) & 15) * 16 + 8, (bq & 15) * 16 + 8];
      const X = new Float32Array(N);
      const Y = new Float32Array(N);
      const Q = new Uint16Array(N);
      const S = new Float32Array(N);
      const A = new Uint8Array(N);
      const R = new Uint8Array(N);
      const bins = new Map();
      const cells = cols * rows;
      for (let i = 0; i < N; i++) {
        if (i >= cells) {
          // body navíc: tichý prach kolem
          X[i] = rnd() * sw;
          Y[i] = rnd() * sh;
          R[i] = 2;
          Q[i] = 0xffff;
          continue;
        }
        const cx = i % cols;
        const cy = (i / cols) | 0;
        const k = i * 4;
        const r = d[k];
        const g = d[k + 1];
        const b = d[k + 2];
        const dist = Math.hypot(r - bg[0], g - bg[1], b - bg[2]);
        const t = clamp((dist - 6) / 110, 0, 1);
        X[i] = (cx + 0.5) * cw2;
        Y[i] = (cy + 0.5) * ch2;
        S[i] = Math.max(1.2, Math.min(cw2, ch2) * (0.2 + 0.62 * Math.sqrt(t)));
        A[i] = t > 0.22 ? 0 : 1;
        const q = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        let e = bins.get(q);
        if (!e) bins.set(q, (e = { n: 0, r: 0, g: 0, b: 0, idx: bins.size }));
        e.n++;
        e.r += r;
        e.g += g;
        e.b += b;
        Q[i] = e.idx;
      }
      const colors = [...bins.values()].sort((x, y) => x.idx - y.idx).map((e) => [Math.round(e.r / e.n), Math.round(e.g / e.n), Math.round(e.b / e.n)]);
      return { X, Y, Q, S, A, R, colors };
    });
    sampleCache.set(key, p);
    p.catch(() => sampleCache.delete(key));
    return p;
  }

  // rozhodnutí: body v pravidelné mřížce vyplní klíčové číslo, zbytek se rozptýlí jako prach
  function layoutDecision(s) {
    const str = tr(s.big);
    const W = Math.max(1, Math.round(sw));
    const H = Math.max(1, Math.round(sh));
    off.width = W;
    off.height = H;
    const font = (f) => `700 ${f}px Geist, system-ui, -apple-system, "Segoe UI", sans-serif`;
    octx.font = font(100);
    const m = octx.measureText(str).width || 1;
    const fs = Math.min(H * 0.58, (100 * W * 0.84) / m);
    octx.clearRect(0, 0, W, H);
    octx.fillStyle = '#000';
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.font = font(fs);
    octx.fillText(str, W / 2, H * 0.42);
    const d = octx.getImageData(0, 0, W, H).data;
    let area = 0;
    for (let k = 3; k < d.length; k += 4) if (d[k] > 140) area++;
    if (!area) return false;
    // krok mřížky tak, aby číslo vyplnilo zhruba 88 % bodů
    const step = Math.max(1.6, Math.sqrt(area / (N * 0.88)));
    const pts = [];
    let minX = W;
    let maxX = 0;
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2; x < W; x += step) {
        if (d[((y | 0) * W + (x | 0)) * 4 + 3] > 140) {
          pts.push(x, y);
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
    }
    const np = Math.min(N, pts.length / 2);
    // když je bodů v mřížce víc než částic, vezme se rovnoměrný výběr
    const stride = pts.length / 2 / np;
    for (let i = 0; i < N; i++) {
      if (i < np) {
        const k = Math.floor(i * stride) * 2;
        tx[i] = pts[k];
        ty[i] = pts[k + 1];
        role[i] = 0;
        colB[i] = 8 + Math.min(7, Math.floor(((tx[i] - minX) / Math.max(1, maxX - minX)) * 8));
        alv[i] = 0;
      } else {
        tx[i] = rnd() * W;
        ty[i] = rnd() * H;
        role[i] = 2;
        colB[i] = 6;
        alv[i] = 2;
      }
    }
    return true;
  }

  /* --- časování --- */
  let ai = 0; // aktuální akt
  let actStart = 0; // čas začátku aktu (čas příběhu)
  let clock = 0; // čas příběhu (stojí při pauze)
  let paused = false;
  let shotOn = false;
  let pending = false; // čeká se na snímek reportu
  let firstMove = true;

  function setDelays(k) {
    for (let i = 0; i < N; i++) {
      let d;
      if (k === 0) d = rnd() * 0.6;
      else if (k === 1) d = role[i] === 1 ? 0.55 + rnd() * 0.3 : Math.hypot(tx[i] - sw / 2, ty[i] - sh / 2) / Math.hypot(sw / 2, sh / 2) * 0.7 + rnd() * 0.15;
      else if (k === 2) d = (ty[i] / sh) * 0.85 + rnd() * 0.08;
      else d = (tx[i] / sw) * 0.65 + rnd() * 0.2;
      delay[i] = clamp(d, 0, 1);
    }
  }

  function enterAct(k) {
    ai = k;
    actStart = clock;
    for (let i = 0; i < N; i++) {
      fx[i] = px[i];
      fy[i] = py[i];
      colA[i] = colB[i];
    }
    const s = stories[si];
    if (k === 0) {
      for (let i = 0; i < N; i++) {
        role[i] = 3;
        colB[i] = gCol[i];
      }
    } else if (k === 1) {
      layoutModel();
      model.boxes.forEach((b, j) => { lbl[j].textContent = tr(j === 0 ? s.model.fact : s.model.dims[j - 1]); });
    } else if (k === 3) {
      if (!layoutDecision(s)) for (let i = 0; i < N; i++) { tx[i] = px[i]; ty[i] = py[i]; }
      insight.textContent = tr(s.insight);
    }
    setDelays(k);
    root.dataset.act = ACTS[k].key;
    setShot(false);
    if (paused) actStart = clock - moveOf(k) - (k === 2 ? SHOT_IN + 1 : 0);
    syncTexts(true);
  }
  const moveOf = (k) => ACTS[k].move + (firstMove && k === 0 ? 0.8 : 0);

  function applySamples(res) {
    reportPal = res.colors;
    buildPalette();
    for (let i = 0; i < N; i++) {
      tx[i] = res.X[i];
      ty[i] = res.Y[i];
      role[i] = res.R[i];
      tsz[i] = res.S[i];
      if (res.R[i] === 2) {
        colB[i] = 6;
        alv[i] = 2;
      } else {
        colB[i] = BASE + res.Q[i];
        alv[i] = res.A[i];
      }
    }
  }

  function goReport() {
    const s = stories[si];
    pending = true;
    sampleReport(s).then((res) => {
      if (stories[si] !== s || !pending) return;
      pending = false;
      enterAct(2);
      applySamples(res);
      setDelays(2);
      if (paused) advance();
      kick();
    }, () => {
      pending = false;
      enterAct(3);
    });
  }

  function goTo(k) {
    pending = false;
    if (k === 2) goReport();
    else enterAct(k);
  }

  function setShot(on) {
    if (on === shotOn) return;
    shotOn = on;
    shot.classList.toggle('is-on', on);
  }

  function nextStory() {
    si = (si + 1) % stories.length;
    applyStory();
    sampleReport(stories[si]).catch(() => {});
  }

  function advance() {
    if (pending) return;
    const a = ACTS[ai];
    const at = clock - actStart;
    const dur = moveOf(ai) + a.hold;
    if (ai === 2) setShot(at > a.move + SHOT_IN && at < dur - SHOT_OUT);
    if (at < dur) return;
    firstMove = false;
    if (ai === 0) goTo(1);
    else if (ai === 1) goReport();
    else if (ai === 2) goTo(3);
    else {
      nextStory();
      goTo(0);
    }
  }

  /* --- texty --- */
  function syncTexts(animate) {
    const s = stories[si];
    const a = ACTS[ai];
    capNum.textContent = `0${ai + 1} / 0${ACTS.length}`;
    capCo.textContent = s.company ? ` · ${s.company}` : '';
    capTitle.textContent = tr(a.title);
    capText.textContent = a.text ? tr(a.text) : [s.company, ...s.tools.slice(0, 2)].filter(Boolean).join(' · ');
    stepBtns.forEach((b, k) => {
      b.querySelector('.dm-step-l').textContent = tr(ACTS[k].step);
      b.setAttribute('aria-label', u().step(k + 1, ACTS.length, tr(ACTS[k].step)));
      if (k === ai) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
      b.classList.toggle('is-done', k < ai);
    });
    steps.setAttribute('aria-label', u().steps);
    pauseBtn.setAttribute('aria-label', paused ? u().play : u().pause);
    pauseBtn.title = paused ? u().play : u().pause;
    if (ai === 1 && model) model.boxes.forEach((b, j) => { lbl[j].textContent = tr(j === 0 ? s.model.fact : s.model.dims[j - 1]); });
    if (ai === 3) insight.textContent = tr(s.insight);
    if (!animate) return;
    cap.classList.remove('is-swap');
    void cap.offsetWidth; // restart krátké animace popisku
    cap.classList.add('is-swap');
  }

  /* --- kurzor / prst --- */
  const pointer = { x: 0, y: 0, on: false };
  root.addEventListener('pointermove', (e) => {
    const r = scene.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
    pointer.on = !paused;
    if (!paused) kick();
  });
  root.addEventListener('pointerleave', () => { pointer.on = false; });
  root.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') pointer.on = false; });
  root.addEventListener('pointercancel', () => { pointer.on = false; });

  /* --- scroll: při odjezdu z úvodu se body rozletí --- */
  let heroP = 0;
  const hero = root.closest('.hero');
  const onScroll = () => {
    heroP = hero ? clamp(window.scrollY / (hero.offsetHeight || 1), 0, 1) : 0;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* --- výpočet snímku --- */
  function update(time, dt) {
    const a = ACTS[ai];
    const at = clock - actStart;
    const move = moveOf(ai);
    const st0 = move * 0.45;
    const du = move * 0.55;
    const k60 = Math.min(3, dt * 60);
    const cx = sw / 2;
    const cy = sh / 2;
    const R = Math.min(sw * 0.58, sh * 1.05);
    const tilt = 0.5;
    const rot = -0.2;
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    const PR = Math.max(60, sw * 0.12);
    const PR2 = PR * PR;
    const links = model ? model.links : null;
    const damp = Math.pow(0.84, k60);
    const pull = 0.055 * k60;
    for (let i = 0; i < N; i++) {
      let X;
      let Y;
      let depth = 0;
      const ro = role[i];
      if (ro === 3) {
        const ang = gA[i] + gW[i] * time;
        const gx = Math.cos(ang) * gR[i] * R;
        const gz = Math.sin(ang) * gR[i] * R;
        const lx = gx;
        const ly = gz * tilt + gH[i];
        X = cx + lx * cr - ly * sr;
        Y = cy + lx * sr + ly * cr;
        depth = Math.sin(ang) * gR[i];
      } else if (ro === 1 && links) {
        const L = links[lk[i]];
        const t = (seed[i] + time * 0.32) % 1;
        const wob = Math.sin(t * Math.PI * 2 + seed[i] * 9) * 1.6;
        const dx = L.bx - L.ax;
        const dy = L.by - L.ay;
        const len = Math.hypot(dx, dy) || 1;
        X = L.ax + dx * t - (dy / len) * wob;
        Y = L.ay + dy * t + (dx / len) * wob;
      } else if (ro === 2) {
        X = tx[i] + Math.sin(time * 0.5 + seed[i] * 20) * 10;
        Y = ty[i] + Math.cos(time * 0.4 + seed[i] * 13) * 8;
      } else {
        X = tx[i] + Math.sin(time * 1.3 + seed[i] * 30) * 0.6;
        Y = ty[i] + Math.cos(time * 1.1 + seed[i] * 17) * 0.6;
      }
      depthBuf[i] = depth;
      // přechod z výchozí polohy po oblouku
      let p = (at - delay[i] * st0) / du;
      if (p < 1) {
        p = p < 0 ? 0 : p;
        const e = ease(p);
        const dx = X - fx[i];
        const dy = Y - fy[i];
        const bend = Math.sin(Math.PI * e) * arc[i] * Math.min(70, Math.hypot(dx, dy) * 0.28);
        const len = Math.hypot(dx, dy) || 1;
        X = fx[i] + dx * e - (dy / len) * bend;
        Y = fy[i] + dy * e + (dx / len) * bend;
        if (p < 0.5) depthBuf[i] = -2; // značka: ještě původní barva
      }
      px[i] = X;
      py[i] = Y;
      // kurzor odtlačí body, pružina je vrátí
      if (pointer.on && !paused && !shotOn) {
        const ddx = X + ox[i] - pointer.x;
        const ddy = Y + oy[i] - pointer.y;
        const d2 = ddx * ddx + ddy * ddy;
        if (d2 < PR2) {
          const dd = Math.sqrt(d2) || 1;
          const f = (1 - dd / PR) * 1.9 * k60;
          vx[i] += (ddx / dd) * f;
          vy[i] += (ddy / dd) * f;
        }
      }
      vx[i] = (vx[i] - ox[i] * pull) * damp;
      vy[i] = (vy[i] - oy[i] * pull) * damp;
      ox[i] += vx[i] * k60;
      oy[i] += vy[i] * k60;
    }
  }

  function draw() {
    const d = dark();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const at = clock - actStart;
    const a = ACTS[ai];
    const hidden = ai === 2 && shotOn && at > a.move + SHOT_IN + 0.9;
    if (!hidden) {
      ctx.setTransform(dpr, 0, 0, dpr, offX * dpr, offY * dpr);
      ctx.globalCompositeOperation = d ? 'lighter' : 'source-over';
      ctx.globalAlpha = 1 - heroP * 0.85;
      const nb = palStr.length;
      counts.fill(0);
      for (let i = 0; i < N; i++) {
        const c = depthBuf[i] === -2 ? colA[i] : colB[i];
        let lv = alv[i];
        if (role[i] === 3 && depthBuf[i] !== -2) lv = depthBuf[i] > 0.15 ? 0 : depthBuf[i] > -0.25 ? 1 : 2;
        const b = Math.min(nb - 1, c * 3 + lv);
        bucket[i] = b;
        counts[b + 1]++;
      }
      for (let b = 0; b < nb; b++) counts[b + 1] += counts[b];
      starts.set(counts.subarray(0, nb));
      for (let i = 0; i < N; i++) order[starts[bucket[i]]++] = i;
      const base = sw < 480 ? 1.8 : 2.3;
      const kAct = ai === 3 ? 1.12 : 1;
      const spread = heroP * 0.7;
      const scx = sw / 2;
      const scy = sh / 2;
      let k = 0;
      for (let b = 0; b < nb; b++) {
        const end = counts[b + 1];
        if (end === k) continue;
        ctx.fillStyle = palStr[b];
        for (; k < end; k++) {
          const i = order[k];
          let s = base * kAct * sizeK[i];
          if (role[i] === 3 && depthBuf[i] > -2) s *= 0.7 + 0.25 * (depthBuf[i] + 1);
          else if (ai === 2 && role[i] === 0 && depthBuf[i] > -2) s = tsz[i];
          let X = px[i] + ox[i];
          let Y = py[i] + oy[i];
          if (spread) {
            X += (X - scx) * spread;
            Y += (Y - scy) * spread - heroP * 60;
          }
          ctx.fillRect(X - s / 2, Y - s / 2, s, s);
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    if (!lite) {
      bctx.clearRect(0, 0, bloom.width, bloom.height);
      if (!hidden) bctx.drawImage(canvas, 0, 0, bloom.width, bloom.height);
    }
    // průběh kroku
    const dur = moveOf(ai) + a.hold;
    stepBtns[ai].style.setProperty('--p', clamp(at / dur, 0, 1).toFixed(3));
  }

  /* --- smyčka --- */
  let raf = 0;
  let last = 0;
  let visible = true;
  let lite = false;
  let probe = 0;
  let probeSum = 0;
  function frame(now) {
    raf = 0;
    const t = now / 1000;
    const dt = last ? Math.min(0.05, t - last) : 1 / 60;
    if (last && !lite && probe < 210) {
      // po rozběhu změří 120 snímků; když zařízení nestíhá (< ~40 fps), vypne se rozmazaná záře
      probe++;
      if (probe > 90) probeSum += t - last;
      if (probe === 210 && probeSum / 120 > 0.026) {
        lite = true;
        root.classList.add('is-lite');
        bctx.clearRect(0, 0, bloom.width, bloom.height);
      }
    }
    last = t;
    if (!paused) clock += dt;
    advance();
    update(clock, paused ? 0 : dt);
    draw();
    if (running()) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  const running = () => visible && !document.hidden && !paused;
  function kick() {
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }

  /* --- start --- */
  alloc(clamp(Math.round((scene.clientWidth || 600) * 5), 1200, 3000));
  buildPalette();
  measure();
  // začátek: body přiletí z celé šířky úvodu do galaxie
  for (let i = 0; i < N; i++) {
    px[i] = (rnd() * 1.6 - 0.3) * sw;
    py[i] = (rnd() * 1.6 - 0.3) * sh;
    colB[i] = gCol[i];
  }
  enterAct(0);
  sampleReport(stories[si]).catch(() => {});
  if (document.fonts && document.fonts.load) document.fonts.load('700 100px Geist', '+-0123456789,.%×/').catch(() => {});

  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) kick();
  });
  io.observe(root);
  document.addEventListener('visibilitychange', kick);

  let resizeT = 0;
  const ro = new ResizeObserver(() => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      const w = sw;
      if (!measure()) return;
      if (Math.abs(w - sw) < 1) return;
      sampleCache.clear();
      goTo(ai);
      kick();
    }, 120);
  });
  ro.observe(root);

  document.addEventListener('themechange', () => {
    buildPalette();
    applyStory();
    sampleCache.clear();
    if (ai === 2) goReport();
    kick();
  });
  document.addEventListener('langchange', () => {
    applyStory();
    if (ai === 3) goTo(3);
    else syncTexts(false);
    kick();
  });
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', () => {
    if (mq.matches && !paused) pauseBtn.click();
  });

  kick();
}
