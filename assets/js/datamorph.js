// Úvodní scéna „Od dat k rozhodnutí“ – canvas 2D, bez knihoven.
// Tisíce bodů projdou čtyřmi stavy a příběh se pak opakuje s dalším reportem:
//   1. surová data – rotující galaxie bodů a mezi nimi „špinavé“ hodnoty,
//   2. datový model – body se slétnou do hvězdicového schématu a „zhmotní“ se v ostrý diagram
//      (karty tabulek se sloupci, vazby 1:*), po vazbách tečou datové pakety do faktové tabulky,
//   3. report – body shora dolů dopadají na místa snímku reportu (barvy berou z obrázku) a za nimi
//      se odkrývá ostrý snímek; klepnutím se otevře interaktivní report,
//   4. rozhodnutí – body se slijí do klíčového čísla z reportu, z nich vyroste ostré číslo a k němu věta.
// Body jsou kulaté a po dopadu se „vpijí“ do ostrého obsahu (karta, snímek, číslo), takže hrubý
// rastr z bodů nikdy nezůstane stát; na konci kroku se z obsahu zase vynoří a letí dál.
// Respektuje „omezit pohyb“ (zůstane statický snímek), jde pozastavit a mimo obrazovku se nekreslí.

import { clamp, reducedMotion } from './util.js';
import { getLang } from './i18n.js';
import { isLite, setLite, tooSlow, frameSampler } from './quality.js';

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
    key: 'model', move: 2.0, hold: 3.0,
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
const SHOT_OUT = 0.8; // s před koncem aktu snímek zmizí
// kolik sekund před koncem kroku se ostrý obsah rozpadne zpět na body (data, model, report, rozhodnutí)
const RELEASE = [0, 0.35, SHOT_OUT, 0.55];
const ABSORB = 0.42; // s, za jak dlouho se bod po dopadu vpije do ostrého obsahu
// stav pozastavené scény po kliknutí na krok: s po doletu bodů (vše už je ostré)
const PAUSE_AT = [0, 0.8, 1.45, 0.8];
const TAU = Math.PI * 2;

// Příběhy navazují na reporty z data/reports.js (pole viewer). Čísla odpovídají výchozímu
// stavu reportu, který je na snímku – nic se tu nevymýšlí zvlášť.
// model: faktová tabulka (fact), její míry (m) a čtyři dimenze – dim(název, atribut, klíč = název).
const dim = (name, attr, key) => ({ name, attr, key: key || name });
const STORIES = [
  {
    viewer: 'velmora',
    big: T('+5,9 %', '+5.9%'),
    insight: T('Tržby 7,07 mld. Kč – meziročně o 5,9 % výš.', 'Revenue of CZK 7.07 bn — up 5.9% year on year.'),
    model: {
      fact: T('Prodeje', 'Sales'), m: [T('Tržby', 'Revenue'), T('Marže', 'Margin')],
      dims: [dim(T('Datum', 'Date'), T('Měsíc', 'Month')), dim(T('Produkt', 'Product'), T('Kategorie', 'Category')), dim(T('Kraj', 'Region'), T('Okres', 'District')), dim(T('Kanál', 'Channel'), T('Typ', 'Type'))],
    },
  },
  {
    viewer: 'kavelo',
    big: T('+19,7 %', '+19.7%'),
    insight: T('Tržby 177,4 mil. Kč, meziročně +19,7 % – asistent odpovídá nad stejným modelem.', 'Revenue of CZK 177.4 M, up 19.7% — the assistant answers from the same model.'),
    model: {
      fact: T('Prodeje', 'Sales'), m: [T('Tržby', 'Revenue'), T('Objednávky', 'Orders')],
      dims: [dim(T('Datum', 'Date'), T('Měsíc', 'Month')), dim(T('Produkt', 'Product'), T('Kategorie', 'Category')), dim(T('Země', 'Country'), T('Region', 'Region')), dim(T('Zdroj', 'Source'), T('Kampaň', 'Campaign'))],
    },
  },
  {
    viewer: 'kargova',
    big: T('94,8 %', '94.8%'),
    insight: T('Sklad Praha-východ: OTIF 94,8 % – těsně pod cílem 95 %.', 'Praha-východ warehouse: OTIF 94.8% — just below the 95% target.'),
    model: {
      fact: T('Dodávky', 'Deliveries'), m: [T('Kusy', 'Units'), T('Zpoždění', 'Delay')],
      dims: [dim(T('Datum', 'Date'), T('Týden', 'Week')), dim(T('Sklad', 'Warehouse'), T('Region', 'Region')), dim(T('Dopravce', 'Carrier'), T('Typ', 'Type')), dim(T('Příčina', 'Cause'), T('Skupina', 'Group'))],
    },
  },
  {
    viewer: 'linkora',
    big: T('6/6', '6/6'),
    insight: T('Po sedmi krocích přípravy dat odpoví AI správně na 6 ze 6 testovacích otázek.', 'After seven data-preparation steps, AI answers 6 of 6 test questions correctly.'),
    model: {
      fact: T('Pohyby zákazníků', 'Subscriber moves'), m: [T('Přípojky', 'Lines'), T('Odchody', 'Churned')],
      dims: [dim(T('Kalendář', 'Calendar'), T('Měsíc', 'Month'), T('Datum', 'Date')), dim(T('Tarif', 'Tariff'), T('Cena', 'Price')), dim(T('Kraj', 'Region'), T('Okres', 'District')), dim(T('Segment', 'Segment'), T('Skupina', 'Group'))],
    },
  },
  {
    viewer: 'wattena',
    big: T('+2,1 %', '+2.1%'),
    insight: T('Náklady 66,7 mil. Kč nad plánem – nejvíc opravy a údržba.', 'Costs CZK 66.7 M over plan — mostly repairs and maintenance.'),
    model: {
      fact: T('Skutečnost', 'Actuals'), m: [T('Náklady', 'Costs'), T('Plán', 'Plan')],
      dims: [dim(T('Datum', 'Date'), T('Měsíc', 'Month')), dim(T('Středisko', 'Cost centre'), T('Vedoucí', 'Manager')), dim(T('Účet', 'Account'), T('Skupina', 'Group')), dim(T('Divize', 'Division'), T('Úsek', 'Unit'))],
    },
  },
  {
    viewer: 'tervina',
    big: T('8×', '8×'),
    insight: T('Power BI Pro obnoví model 8× denně, kapacita až 48× – podklad pro volbu platformy.', 'Power BI Pro refreshes a model 8× a day, capacity up to 48× — input for the platform choice.'),
    model: {
      fact: T('Obnovení', 'Refreshes'), m: [T('Počet', 'Count'), T('Doba', 'Duration')],
      dims: [dim(T('Kalendář', 'Calendar'), T('Hodina', 'Hour'), T('Datum', 'Date')), dim(T('Položka', 'Item'), T('Typ', 'Type')), dim(T('Prostor', 'Workspace'), T('Kapacita', 'Capacity')), dim(T('Důvod', 'Reason'), T('Skupina', 'Group'))],
    },
  },
];

const UI_TXT = {
  cs: { fact: 'Fakt', step: (k, n, l) => `Krok ${k} z ${n}: ${l}`, steps: 'Kroky příběhu', pause: 'Pozastavit animaci', play: 'Spustit animaci', open: 'Otevřít report', alt: (c) => `Ukázkový report fiktivní firmy ${c}` },
  en: { fact: 'Fact', step: (k, n, l) => `Step ${k} of ${n}: ${l}`, steps: 'Story steps', pause: 'Pause the animation', play: 'Play the animation', open: 'Open the report', alt: (c) => `Sample report of the fictional company ${c}` },
};
const DIRTY = ['NULL', '"PHA "', '13/2026', '#N/A', 'praha', '1 234,5 Kč'];

/* ---------- pomocné ---------- */

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const rnd = (() => {
  let s = 20261213; // deterministicky, ať scéna vypadá při každém načtení stejně
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
})();
const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;

/** Barva z proměnné ve tvaru „R, G, B“ (např. --wave-1). */
function rgbVar(cs, name, fallback) {
  const parts = String(cs.getPropertyValue(name) || '').split(',').map((v) => parseFloat(v));
  return parts.length === 3 && parts.every((v) => Number.isFinite(v)) ? parts : fallback;
}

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

  // datový model jako ostrý diagram (karty tabulek + vazby 1:*); body se do něj „zhmotní“
  const SVGNS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
    return e;
  };
  const modelEl = document.createElement('div');
  modelEl.className = 'dm-model';
  modelEl.setAttribute('aria-hidden', 'true');
  const linkSvg = svgEl('svg', { class: 'dm-links' });
  const defs = svgEl('defs');
  linkSvg.append(defs);
  const linkEls = [0, 1, 2, 3].map((k) => {
    const g = svgEl('linearGradient', { id: `dmLink${k}`, gradientUnits: 'userSpaceOnUse' });
    g.append(svgEl('stop', { offset: '0', class: 'dm-ls-a' }), svgEl('stop', { offset: '1', class: 'dm-ls-b' }));
    defs.append(g);
    const path = svgEl('path', { class: 'dm-link', pathLength: '1', stroke: `url(#dmLink${k})` });
    const end1 = svgEl('circle', { class: 'dm-end dm-end-1', r: '2.6' });
    const endN = svgEl('circle', { class: 'dm-end dm-end-n', r: '2.6' });
    const t1 = svgEl('text', { class: 'dm-card-1' });
    t1.textContent = '1';
    const tN = svgEl('text', { class: 'dm-card-n' });
    tN.textContent = '*';
    // celá vazba se rozsvítí najednou (třída is-on), až jsou ostré obě karty, které spojuje
    const grp = svgEl('g', { class: 'dm-lg' });
    grp.append(path, end1, endN, t1, tN);
    linkSvg.append(grp);
    return { g, grp, path, end1, endN, t1, tN, on: false };
  });
  modelEl.append(linkSvg);
  const ICON = {
    table: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3" width="12" height="10" rx="2.2"/><path d="M2 6.7h12M6.3 6.7V13"/></svg>',
    key: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="5.2" cy="8" r="2.6"/><path d="M7.8 8h6M11.6 8v2.4M13.8 8v1.9"/></svg>',
    link: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.6 9.4l2.8-2.8M5.4 7.2 4.1 8.5a2.3 2.3 0 0 0 3.3 3.3l1.3-1.3M10.6 8.8l1.3-1.3a2.3 2.3 0 0 0-3.3-3.3L7.3 5.5"/></svg>',
    col: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 5h9M3.5 8h9M3.5 11h6"/></svg>',
  };
  const cards = [0, 1, 2, 3, 4].map((k) => {
    const el = document.createElement('div');
    el.className = `dm-tbl${k === 0 ? ' is-fact' : ''}`;
    el.innerHTML = `<div class="dm-tbl-h">${ICON.table}<b></b><span class="dm-tag"></span></div><div class="dm-tbl-b"></div>`;
    modelEl.append(el);
    return { el, name: el.querySelector('b'), tag: el.querySelector('.dm-tag'), body: el.querySelector('.dm-tbl-b'), on: false };
  });
  // karta (nebo vazba) se zaostří ve chvíli, kdy na její obrys dopadnou body (časy počítá setDelays)
  const setOn = (item, on) => {
    if (item.on === on) return;
    item.on = on;
    (item.grp || item.el).classList.toggle('is-on', on);
  };
  function syncModel(at, dur) {
    const on = model && model.on;
    cards.forEach((c, k) => setOn(c, !!on && at >= on[k] && at < dur - RELEASE[1]));
    linkEls.forEach((e, k) => setOn(e, !!on && at >= model.linkOn[k] && at < dur - RELEASE[1]));
  }
  const field = (icon, text, cls) => {
    const f = document.createElement('span');
    f.className = `dm-f${cls ? ` ${cls}` : ''}`;
    if (icon.startsWith('<')) f.insertAdjacentHTML('beforeend', icon);
    else {
      const i = document.createElement('i');
      i.textContent = icon;
      f.append(i);
    }
    const t = document.createElement('span');
    t.textContent = text;
    f.append(t);
    return f;
  };
  function fillModel() {
    const m = stories[si].model;
    cards.forEach((c, k) => {
      if (k === 0) {
        c.name.textContent = tr(m.fact);
        c.tag.textContent = u().fact;
        c.body.replaceChildren(...m.m.map((x) => field('Σ', tr(x), 'is-m')), ...m.dims.map((d) => field(ICON.link, tr(d.key))));
      } else {
        const d = m.dims[k - 1];
        c.name.textContent = tr(d.name);
        c.tag.textContent = 'Dim';
        c.body.replaceChildren(field(ICON.key, tr(d.key), 'is-k'), field(ICON.col, tr(d.attr)));
      }
    });
  }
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
  scene.prepend(dirt, modelEl);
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
  let lk; let lt; let lp; // vazba, pořadí v paketu a fáze paketu (model)
  let order; let depthBuf; let bucket; let tsz;
  let land; // kdy se bod začne vpíjet do ostrého obsahu (čas kroku, s)

  function alloc(n) {
    N = n;
    const F = () => new Float32Array(n);
    px = F(); py = F(); fx = F(); fy = F(); tx = F(); ty = F();
    ox = F(); oy = F(); vx = F(); vy = F();
    delay = F(); arc = F(); seed = F(); sizeK = F();
    gR = F(); gA = F(); gW = F(); gH = F(); depthBuf = F(); tsz = F(); land = F();
    role = new Uint8Array(n); alv = new Uint8Array(n); gCol = new Uint8Array(n); lk = new Uint8Array(n); lt = new Uint8Array(n); lp = F();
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
  const BASE = 16; // 0 mořská, 1 modrá, 2 nebeská, 3 zlatá, 4 jádro, 5 text, 6 tlumená, 7 akcent, 8–15 přechod
  let pal = [];
  let palStr = [];
  let reportPal = [];
  function buildPalette() {
    const cs = getComputedStyle(document.documentElement);
    const d = dark();
    const cyan = parseColor(cs.getPropertyValue('--cyan'), [15, 157, 148]);
    const violet = parseColor(cs.getPropertyValue('--violet'), [53, 80, 230]);
    const gold = parseColor(cs.getPropertyValue('--gold'), [201, 133, 16]);
    const accent = parseColor(cs.getPropertyValue('--accent'), [47, 70, 216]);
    const text = parseColor(cs.getPropertyValue('--text'), d ? [245, 245, 247] : [10, 22, 32]);
    const muted = parseColor(cs.getPropertyValue('--text-3'), [86, 102, 114]);
    // přechod nadpisu (--wave-1 → --wave-3, R, G, B): z něj je barevné číslo rozhodnutí a třetí
    // barva galaxie (prostřední, nebesky modrá), aby scéna ladila s barevnými slovy
    const w1 = rgbVar(cs, '--wave-1', d ? [143, 240, 222] : [12, 154, 144]);
    const w2 = rgbVar(cs, '--wave-2', d ? [67, 184, 242] : [10, 120, 194]);
    const w3 = rgbVar(cs, '--wave-3', d ? [91, 107, 255] : [51, 70, 224]);
    const core = d ? [255, 255, 255] : [12, 30, 52];
    const grad = Array.from({ length: 8 }, (_, k) => {
      const t = k / 7;
      return t < 0.5 ? mixRgb(w1, w2, t * 2) : mixRgb(w2, w3, (t - 0.5) * 2);
    });
    pal = [cyan, violet, w2, gold, core, text, muted, accent, ...grad, ...reportPal];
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
  let lite = isLite(); // úsporný režim (quality.js): bez záře, nižší rozlišení, méně bodů
  function measure() {
    const rr = root.getBoundingClientRect();
    const sr = scene.getBoundingClientRect();
    const cr = canvas.getBoundingClientRect();
    sw = sr.width;
    sh = sr.height;
    offX = sr.left - cr.left;
    offY = sr.top - cr.top;
    // v úsporném režimu nejvýš 1,5 (retina o 44 % méně pixelů, běžný notebook beze změny)
    dpr = Math.min(lite ? 1.5 : 2, window.devicePixelRatio || 1);
    cw = cr.width;
    ch = cr.height;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    bloom.width = lite ? 1 : Math.max(1, Math.round(cw / 4));
    bloom.height = lite ? 1 : Math.max(1, Math.round(ch / 4));
    return rr.width > 0 && sw > 0;
  }

  /* --- rozvržení jednotlivých aktů --- */
  let model = null; // { boxes, links, revealT }
  function layoutModel() {
    const W = sw;
    const H = sh;
    const compact = W < 440;
    const fs = clamp(W * 0.0195, 9, 12);
    const headH = fs * (compact ? 2.3 : 2.54);
    const rowH = fs * 1.52;
    const padB = fs * 0.55;
    const radius = compact ? 9 : 12;
    const dw = Math.round(W * 0.235);
    const dh = Math.round(headH + 2 * rowH + padB * 2);
    const fw = Math.round(W * 0.29);
    const fh = Math.round(Math.min(H * 0.62, headH + 6 * rowH + padB * 2));
    const fact = { x: Math.round(W / 2 - fw / 2), y: Math.round(H / 2 - fh / 2), w: fw, h: fh, rows: 6 };
    const P = [[0.145, 0.2], [0.855, 0.2], [0.145, 0.8], [0.855, 0.8]];
    const dims = P.map(([a, b]) => ({ x: Math.round(W * a - dw / 2), y: Math.round(H * b - dh / 2), w: dw, h: dh, rows: 2 }));
    // vazby: hladké křivky z boku dimenze do boku faktové tabulky
    const links = dims.map((d, k) => {
      const left = k % 2 === 0;
      const top = k < 2;
      const ax = left ? d.x + d.w : d.x;
      const ay = d.y + d.h / 2;
      const bx = left ? fact.x : fact.x + fact.w;
      const by = fact.y + fact.h * (top ? 0.3 : 0.7);
      return { ax, ay, bx, by, c1x: ax + (bx - ax) * 0.55, c1y: ay, c2x: bx - (bx - ax) * 0.55, c2y: by, dir: left ? 1 : -1, top };
    });
    model = { boxes: [fact, ...dims], links };
    // ostrý diagram: karty a vazby ve stejných souřadnicích jako body
    modelEl.style.setProperty('--dm-fs', `${fs.toFixed(2)}px`);
    modelEl.classList.toggle('is-compact', compact);
    model.boxes.forEach((bx, k) => {
      const st = cards[k].el.style;
      st.left = `${bx.x}px`;
      st.top = `${bx.y}px`;
      st.width = `${bx.w}px`;
      st.height = `${bx.h}px`;
      st.borderRadius = `${radius}px`;
    });
    linkSvg.setAttribute('viewBox', `0 0 ${W.toFixed(1)} ${H.toFixed(1)}`);
    links.forEach((L, k) => {
      const e = linkEls[k];
      const f = (v) => v.toFixed(1);
      e.path.setAttribute('d', `M${f(L.ax)} ${f(L.ay)}C${f(L.c1x)} ${f(L.c1y)} ${f(L.c2x)} ${f(L.c2y)} ${f(L.bx)} ${f(L.by)}`);
      for (const [n, v] of [['x1', L.ax], ['y1', L.ay], ['x2', L.bx], ['y2', L.by]]) e.g.setAttribute(n, f(v));
      e.end1.setAttribute('cx', f(L.ax));
      e.end1.setAttribute('cy', f(L.ay));
      e.endN.setAttribute('cx', f(L.bx));
      e.endN.setAttribute('cy', f(L.by));
      e.t1.setAttribute('x', f(L.ax + L.dir * 8));
      e.t1.setAttribute('y', f(L.top ? L.ay - 6 : L.ay + 13));
      e.tN.setAttribute('x', f(L.bx - L.dir * 11));
      e.tN.setAttribute('y', f(L.top ? L.by + 15 : L.by - 5));
    });
    // přidělení částic: obrys karty, linka pod hlavičkou, řádky sloupců, pakety na vazbách, prach
    const ROWLEN = [0.72, 0.56, 0.64, 0.5, 0.6, 0.46];
    const shares = [
      ['outline', 0, 0.16], ['header', 0, 0.03], ['rows', 0, 0.09],
      ...[1, 2, 3, 4].flatMap((n) => [['outline', n, 0.08], ['header', n, 0.016], ['rows', n, 0.035]]),
      ...[0, 1, 2, 3].map((l) => ['link', l, 0.01]),
    ];
    let i = 0;
    for (const [kind, ref, share] of shares) {
      const n = Math.max(kind === 'link' ? 8 : 4, Math.round(N * share));
      const trail = n >= 20 ? 5 : 4;
      for (let k = 0; k < n && i < N; k++, i++) {
        if (kind === 'link') {
          role[i] = 1;
          lk[i] = ref;
          lt[i] = k % trail;
          lp[i] = Math.floor(k / trail) / Math.ceil(n / trail) + ref * 0.17;
          colB[i] = 8;
          alv[i] = 0;
          continue;
        }
        const bx = model.boxes[ref];
        role[i] = 0;
        lk[i] = ref; // u bodů karty: číslo karty (kvůli času, kdy se karta zaostří)
        let X;
        let Y;
        if (kind === 'outline') {
          [X, Y] = rrPoint(bx.x, bx.y, bx.w, bx.h, radius, (k + 0.5) / n);
          alv[i] = 0;
        } else if (kind === 'header') {
          X = bx.x + bx.w * ((k + 0.5) / n);
          Y = bx.y + headH;
          alv[i] = 1;
        } else {
          // řádky: krátké linky odsazené za ikonou, různě dlouhé jako názvy sloupců
          const per = Math.ceil(n / bx.rows);
          const r = Math.floor(k / per);
          const t = ((k % per) + 0.5) / per;
          const x0 = bx.x + fs * 2.1;
          X = x0 + (bx.w - fs * 2.9) * ROWLEN[(r + ref) % ROWLEN.length] * t;
          Y = bx.y + headH + padB + (r + 0.5) * rowH;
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
        S[i] = Math.max(1.2, Math.min(cw2, ch2) * (0.24 + 0.72 * Math.sqrt(t)));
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

  // rozhodnutí: body v pravidelné mřížce vyplní klíčové číslo, zbytek se rozptýlí jako prach;
  // stejné číslo se pak vykreslí i ostře (drawBig) – stejné písmo, velikost i poloha
  let big = null;
  function layoutDecision(s) {
    big = null;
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
    const tw = octx.measureText(str).width;
    big = { str, font: font(fs), x: W / 2, y: H * 0.42, x0: W / 2 - tw / 2, x1: W / 2 + tw / 2 };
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
    const move = moveOf(k);
    for (let i = 0; i < N; i++) {
      let d;
      if (k === 0) d = rnd() * 0.6;
      else if (k === 1) d = role[i] === 1 ? 0.55 + rnd() * 0.3 : Math.hypot(tx[i] - sw / 2, ty[i] - sh / 2) / Math.hypot(sw / 2, sh / 2) * 0.7 + rnd() * 0.15;
      else if (k === 2) d = (ty[i] / sh) * 0.85 + rnd() * 0.08;
      else d = (tx[i] / sw) * 0.65 + rnd() * 0.2;
      delay[i] = clamp(d, 0, 1);
      // okamžik dopadu (viz update: start = delay · 0,45 · move, let trvá 0,55 · move)
      land[i] = delay[i] * move * 0.45 + move * 0.55 + 0.06;
    }
    if (k !== 1 || !model) return;
    // model: karta se zaostří, když na ni dopadá většina jejích bodů; body se vpijí až s ní
    const sum = new Float64Array(5);
    const cnt = new Float64Array(5);
    for (let i = 0; i < N; i++) {
      if (role[i] !== 0) continue;
      sum[lk[i]] += land[i];
      cnt[lk[i]]++;
    }
    model.on = Array.from(sum, (v, j) => (cnt[j] ? v / cnt[j] : move) - 0.12);
    model.linkOn = [1, 2, 3, 4].map((j) => Math.max(model.on[0], model.on[j]) + 0.12);
    for (let i = 0; i < N; i++) if (role[i] === 0) land[i] = Math.max(land[i], model.on[lk[i]] + 0.08);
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
      fillModel();
    } else if (k === 3) {
      if (!layoutDecision(s)) for (let i = 0; i < N; i++) { tx[i] = px[i]; ty[i] = py[i]; }
      insight.textContent = tr(s.insight);
    }
    setDelays(k);
    root.dataset.act = ACTS[k].key;
    setShot(false);
    syncModel(-1, 0);
    if (paused) actStart = clock - moveOf(k) - PAUSE_AT[k];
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

  // report: ostrý snímek se odkrývá shora dolů těsně za body, které na něj dopadají (--rv = čelo)
  const frameEl = shot.querySelector('.dm-frame');
  let rvLast = '';
  function syncShot(at) {
    const move = moveOf(2);
    const rv = ai === 2 ? clamp((at - move * 0.55 - 0.1) / (move * 0.45 * 0.85), -0.1, 1.25) : 1.25;
    const v = rv.toFixed(3);
    if (v !== rvLast && frameEl) frameEl.style.setProperty('--rv', (rvLast = v));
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
    if (ai === 1) syncModel(at, dur);
    if (ai === 2) {
      setShot(at > moveOf(2) * 0.55 && at < dur - SHOT_OUT);
      syncShot(at);
    }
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
    if (ai === 1 && model) fillModel();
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
        // datový paket: hlava a krátký ohon, jede po křivce vazby od dimenze k faktům
        const L = links[lk[i]];
        let t = (lp[i] + time * 0.3 - lt[i] * 0.022) % 1;
        if (t < 0) t += 1;
        const v = 1 - t;
        const b0 = v * v * v;
        const b1 = 3 * v * v * t;
        const b2 = 3 * v * t * t;
        const b3 = t * t * t;
        X = b0 * L.ax + b1 * L.c1x + b2 * L.c2x + b3 * L.bx;
        Y = b0 * L.ay + b1 * L.c1y + b2 * L.c2y + b3 * L.by;
        colB[i] = 8 + Math.min(3, (t * 4) | 0);
        alv[i] = t < 0.05 || t > 0.95 || lt[i] > 2 ? 2 : lt[i] === 0 ? 0 : 1;
      } else if (ro === 2) {
        X = tx[i] + Math.sin(time * 0.5 + seed[i] * 20) * 10;
        Y = ty[i] + Math.cos(time * 0.4 + seed[i] * 13) * 8;
      } else {
        const amp = ai === 1 ? 0 : 0.5;
        X = tx[i] + Math.sin(time * 1.3 + seed[i] * 30) * amp;
        Y = ty[i] + Math.cos(time * 1.1 + seed[i] * 17) * amp;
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

  /** Klíčové číslo v kroku Rozhodnutí: ostrý text, který se odkrývá zleva těsně za dopadajícími body. */
  function drawBig(at, fade, spread) {
    if (!big || fade <= 0.002) return;
    const move = moveOf(3);
    // čelo dopadu jako podíl šířky scény (viz setDelays: zpoždění ≈ x / šířka · 0,65 + 0,1)
    const front = ((at - move * 0.55 - 0.12) / (move * 0.45) - 0.1) / 0.65;
    if (front < -0.15) return;
    const span = big.x1 - big.x0 || 1;
    const g = ctx.createLinearGradient(big.x0, 0, big.x1, 0);
    for (let j = 0; j <= 8; j++) {
      const x = big.x0 + (span * j) / 8;
      const av = clamp((front * sw - x) / (sw * 0.12) + 0.5, 0, 1) * fade;
      const c = pal[8 + Math.round((j * 7) / 8)];
      g.addColorStop(j / 8, `rgba(${c[0]},${c[1]},${c[2]},${av.toFixed(3)})`);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (spread) {
      ctx.translate(sw / 2, sh / 2 - heroP * 60);
      ctx.scale(1 + spread, 1 + spread);
      ctx.translate(-sw / 2, -sh / 2);
    }
    ctx.font = big.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = g;
    ctx.fillText(big.str, big.x, big.y);
    ctx.restore();
  }

  function draw() {
    const d = dark();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const at = clock - actStart;
    const dur = moveOf(ai) + ACTS[ai].hold;
    ctx.setTransform(dpr, 0, 0, dpr, offX * dpr, offY * dpr);
    const spread = heroP * 0.7;
    const baseA = 1 - heroP * 0.85;
    // ke konci kroku se ostrý obsah zase rozpadne na body (rel 0 → 1), ty pak letí do dalšího kroku
    const rel = ai === 0 ? 1 : clamp((at - (dur - RELEASE[ai])) / 0.32, 0, 1);
    if (ai === 3) drawBig(at, baseA * (1 - rel), spread);

    ctx.globalCompositeOperation = d ? 'lighter' : 'source-over';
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
    // kulaté body (kruh má menší plochu než čtverec, proto o něco větší průměr)
    const base = sw < 480 ? 2.05 : 2.6;
    const kAct = ai === 3 ? 1.1 : 1;
    const scx = sw / 2;
    const scy = sh / 2;
    // v kroku Model prach ustoupí, jakmile se zaostří faktová tabulka (zůstanou pakety)
    const passes = ai === 1 ? 2 : 1;
    const dustA = ai === 1 && model && model.on ? 1 - 0.6 * clamp((at - model.on[0]) / 0.8, 0, 1) * (1 - rel) : 1;
    for (let pass = 0; pass < passes; pass++) {
      ctx.globalAlpha = baseA * (pass === 0 ? 1 : dustA);
      for (let b = 0; b < nb; b++) {
        const end = counts[b + 1];
        let open = false;
        for (let k = counts[b]; k < end; k++) {
          const i = order[k];
          const ro = role[i];
          if (passes === 2 && (ro === 2 ? 1 : 0) !== pass) continue;
          let s = base * kAct * sizeK[i];
          if (ro === 3 && depthBuf[i] > -2) s *= 0.7 + 0.25 * (depthBuf[i] + 1);
          else if (ai === 2 && ro === 0 && depthBuf[i] > -2) s = tsz[i];
          else if (ro === 1 && depthBuf[i] > -2) s = lt[i] === 0 ? 3.2 : 2.3;
          if (ai > 0 && ro === 0) {
            // dopadlý bod se vpije do ostrého obsahu (zmenší se do ztracena)
            const u = (at - land[i]) / ABSORB;
            if (u > 0) {
              let v = u >= 1 ? 0 : 1 - u * u * (3 - 2 * u);
              if (rel > v) v = rel;
              s *= v;
            }
          }
          if (s < 0.2) continue;
          let X = px[i] + ox[i];
          let Y = py[i] + oy[i];
          if (spread) {
            X += (X - scx) * spread;
            Y += (Y - scy) * spread - heroP * 60;
          }
          if (!open) {
            ctx.beginPath();
            open = true;
          }
          const r = s / 2;
          ctx.moveTo(X + r, Y);
          ctx.arc(X, Y, r, 0, TAU);
        }
        if (open) {
          ctx.fillStyle = palStr[b];
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (!lite) {
      bctx.clearRect(0, 0, bloom.width, bloom.height);
      bctx.drawImage(canvas, 0, 0, bloom.width, bloom.height);
    }
    // průběh kroku
    stepBtns[ai].style.setProperty('--p', clamp(at / dur, 0, 1).toFixed(3));
  }

  /* --- smyčka --- */
  let raf = 0;
  let last = 0;
  let visible = true;
  // po 1,5 s běhu změří snímky scény; když zařízení nestíhá, přepne celou stránku do úsporného
  // režimu (quality.js) – scéna pak vypne rozmazanou záři a sníží rozlišení
  const probe = frameSampler();
  let probeWarm = 1500;
  let probeDone = false;
  function frame(now) {
    raf = 0;
    const t = now / 1000;
    const dt = last ? Math.min(0.05, t - last) : 1 / 60;
    if (last && !lite && !probeDone) {
      const ms = (t - last) * 1000;
      if (probeWarm > 0) probeWarm -= ms;
      else if (probe.add(ms)) {
        probeDone = true;
        if (tooSlow(probe.samples())) setLite('scene');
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

  /* --- úsporný režim --- */
  function goLite() {
    if (lite) return;
    lite = true;
    root.classList.add('is-lite');
    if (measure()) draw();
  }
  document.addEventListener('qualitychange', goLite);

  /* --- start --- */
  // počet bodů podle šířky scény; o slabším zařízení víme předem → o 30 % méně bodů
  alloc(clamp(Math.round((scene.clientWidth || 600) * (lite ? 3.5 : 5)), lite ? 900 : 1200, lite ? 2100 : 3000));
  if (lite) root.classList.add('is-lite');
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
