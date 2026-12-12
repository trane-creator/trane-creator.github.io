// Náhled designových stylů: přepínač stylů (jen přes odkaz ?design)
// a pomocníci pro animace nových stylů (slova v nadpisech, pořadí prvků, pozice kurzoru).
// Po výběru stylu stačí z tohoto souboru nechat jen část „Animace“.

import { qs, qsa, clamp, reducedMotion } from './util.js';

const root = document.documentElement;
const DEFAULT_STYLE = 'classic';

export const STYLES = [
  {
    id: 'classic',
    name: { cs: 'Analytický', en: 'Analytical' },
    note: { cs: 'současný styl', en: 'current style' },
    colors: ['#0f9488', '#f2a33a', '#5561d6'],
    bg: ['#f3f5f9', '#070b14'],
    font: '"Instrument Serif", Georgia, serif',
    italic: true,
  },
  {
    id: 'editorial',
    name: { cs: 'Editorial', en: 'Editorial' },
    note: { cs: 'papír, typografie', en: 'paper & type' },
    colors: ['#151413', '#dd4a2c', '#3559c3'],
    bg: ['#f3efe6', '#141312'],
    font: '"Newsreader", Georgia, serif',
    italic: true,
  },
  {
    id: 'aurora',
    name: { cs: 'Aurora', en: 'Aurora' },
    note: { cs: 'tmavý tech, sklo', en: 'dark tech, glass' },
    colors: ['#22c3dc', '#8d73f0', '#e6659e'],
    bg: ['#f4f4fa', '#05060d'],
    font: '"Geist", system-ui, sans-serif',
    italic: false,
  },
  {
    id: 'nordic',
    name: { cs: 'Nordic', en: 'Nordic' },
    note: { cs: 'přírodní tóny', en: 'natural tones' },
    colors: ['#2f5d46', '#d46a32', '#c9b48e'],
    bg: ['#f2ece1', '#171a16'],
    font: '"Fraunces", Georgia, serif',
    italic: true,
  },
];

const ids = STYLES.map((s) => s.id);
const current = () => {
  const s = root.getAttribute('data-style');
  return ids.includes(s) ? s : DEFAULT_STYLE;
};

const store = {
  get(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* soukromé okno */ }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch (e) { /* soukromé okno */ }
  },
};

/* =====================================================================
   Animace pro nové styly
   ===================================================================== */

/** Rozdělí nadpis na slova (pro animaci po slovech). Čtečky obrazovky čtou původní text. */
function splitHeading(heading) {
  if (heading.dataset.split) return;
  heading.dataset.split = '1';

  const original = Array.from(heading.childNodes);
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  original.forEach((node) => sr.append(node.cloneNode(true)));

  const visual = document.createElement('span');
  visual.className = 'split';
  visual.setAttribute('aria-hidden', 'true');
  original.forEach((node) => visual.append(node));

  // Pořadí slov se počítá zvlášť pro každý jazyk, aby obě verze animovaly stejně.
  const groups = Array.from(visual.children).filter((n) => n.hasAttribute('lang'));
  (groups.length ? groups : [visual]).forEach((group) => {
    let index = 0;
    const wrap = (content) => {
      const w = document.createElement('span');
      w.className = 'w';
      w.style.setProperty('--wi', String(index++));
      const inner = document.createElement('span');
      inner.append(content);
      w.append(inner);
      return w;
    };
    const walk = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const parts = child.textContent.split(/([ \t\r\n]+)/);
          const frag = document.createDocumentFragment();
          parts.forEach((part) => {
            if (!part) return;
            if (/^[ \t\r\n]+$/.test(part)) frag.append(document.createTextNode(' '));
            else frag.append(wrap(part));
          });
          child.replaceWith(frag);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          // Zvýrazněné slovo (em) se animuje jako celek, aby zůstal přechod barvy i podtržení.
          if (child.tagName === 'EM') child.replaceWith(wrap(child.cloneNode(true)));
          else walk(child);
        }
      });
    };
    walk(group);
  });

  heading.replaceChildren(sr, visual);
}

/** Očísluje prvky seznamů, aby se mohly objevovat postupně. */
function indexChildren() {
  qsa('.chips, .ai-list, .ai-flow, .hero-meta, .socials, .rcard-points, .legend').forEach((list) => {
    Array.from(list.children).forEach((child, i) => child.style.setProperty('--n', String(i)));
  });
}

let prepared = false;
function prepareMotion() {
  if (prepared) return;
  prepared = true;
  qsa('.h2, .contact-title').forEach(splitHeading);
  indexChildren();
}

/** Pozice kurzoru na kartě (0–1) pro náklon a světlo, a posun úvodu při scrollování. */
function initPointerAndScroll() {
  let last = null;
  const reset = (card) => {
    card.style.removeProperty('--px');
    card.style.removeProperty('--py');
    card.classList.remove('is-pointer');
  };
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || current() === DEFAULT_STYLE) return;
    const card = e.target instanceof Element ? e.target.closest('.spot, .ai-step, .step-body') : null;
    if (last && last !== card) reset(last);
    last = card;
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--px', clamp((e.clientX - r.left) / r.width, 0, 1).toFixed(3));
    card.style.setProperty('--py', clamp((e.clientY - r.top) / r.height, 0, 1).toFixed(3));
    card.classList.add('is-pointer');
  }, { passive: true });
  root.addEventListener('pointerleave', () => { if (last) reset(last); last = null; });

  const hero = qs('.hero');
  if (!hero) return;

  // světlo / tvary v úvodu jemně sledují kurzor
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || current() === DEFAULT_STYLE || reducedMotion()) return;
    const r = hero.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    hero.style.setProperty('--hx', `${Math.round(x)}px`);
    hero.style.setProperty('--hy', `${Math.round(y)}px`);
    hero.style.setProperty('--hnx', ((x / r.width) * 2 - 1).toFixed(3));
    hero.style.setProperty('--hny', ((y / r.height) * 2 - 1).toFixed(3));
    hero.classList.add('is-pointer');
  }, { passive: true });
  hero.addEventListener('pointerleave', () => hero.classList.remove('is-pointer'));

  let ticking = false;
  const update = () => {
    ticking = false;
    if (current() === DEFAULT_STYLE) return;
    const h = hero.offsetHeight || 1;
    hero.style.setProperty('--hero-p', clamp(window.scrollY / h, 0, 1).toFixed(4));
  };
  window.addEventListener('scroll', () => {
    if (ticking || reducedMotion()) return;
    ticking = true;
    requestAnimationFrame(update);
  }, { passive: true });
  update();
}

/* =====================================================================
   Přepínač (zobrazí se jen v režimu náhledu)
   ===================================================================== */

const SVG_NS = 'http://www.w3.org/2000/svg';
function chevron() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'i');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(SVG_NS, 'path');
  p.setAttribute('d', 'M6 9l6 6 6-6');
  svg.append(p);
  return svg;
}

function bi(cs, en) {
  const frag = document.createDocumentFragment();
  const a = document.createElement('span');
  a.lang = 'cs';
  a.textContent = cs;
  const b = document.createElement('span');
  b.lang = 'en';
  b.textContent = en;
  frag.append(a, b);
  return frag;
}

function make(tag, cls, attrs = {}) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  return node;
}

function swatch(style) {
  const sw = make('span', 'dsw-sw', { 'aria-hidden': 'true' });
  sw.style.setProperty('--sw-bg-l', style.bg[0]);
  sw.style.setProperty('--sw-bg-d', style.bg[1]);
  style.colors.forEach((c, i) => sw.style.setProperty(`--sw-${i + 1}`, c));
  const aa = make('b', 'dsw-aa');
  aa.textContent = 'Aa';
  aa.style.fontFamily = style.font;
  if (style.italic) aa.style.fontStyle = 'italic';
  sw.append(aa, make('i'), make('i'), make('i'));
  return sw;
}

function buildPanel(onPick) {
  const panel = make('aside', 'dsw', { id: 'designSwitcher', 'aria-label': 'Design' });
  const head = make('div', 'dsw-head');
  const title = make('p', 'dsw-title');
  title.append(bi('Náhled stylu', 'Style preview'));
  const toggle = make('button', 'dsw-toggle', { type: 'button', 'aria-expanded': 'true', 'aria-controls': 'dswBody' });
  const toggleLabel = make('span', 'dsw-current');
  toggle.append(toggleLabel, chevron());
  head.append(title, toggle);

  const body = make('div', 'dsw-body', { id: 'dswBody' });
  const group = make('div', 'dsw-opts', { role: 'radiogroup', 'aria-label': 'Design' });
  STYLES.forEach((style, i) => {
    const opt = make('button', 'dsw-opt', { type: 'button', role: 'radio', 'data-style-id': style.id, 'aria-checked': 'false', tabindex: '-1' });
    const text = make('span', 'dsw-text');
    const name = make('span', 'dsw-name');
    name.append(bi(style.name.cs, style.name.en));
    const note = make('span', 'dsw-note');
    note.append(bi(style.note.cs, style.note.en));
    text.append(name, note);
    const num = make('span', 'dsw-num', { 'aria-hidden': 'true' });
    num.textContent = String(i + 1);
    opt.append(swatch(style), text, num);
    group.append(opt);
  });

  const foot = make('div', 'dsw-foot');
  const hint = make('p', 'dsw-hint');
  hint.append(bi('Volba platí jen v tomto prohlížeči.', 'Your pick applies to this browser only.'));
  const exit = make('button', 'dsw-exit', { type: 'button' });
  exit.append(bi('Ukončit náhled', 'Exit preview'));
  foot.append(hint, exit);
  body.append(group, foot);
  panel.append(head, body);

  const options = qsa('.dsw-opt', panel);
  const sync = () => {
    const id = current();
    options.forEach((opt) => {
      const on = opt.dataset.styleId === id;
      opt.setAttribute('aria-checked', String(on));
      opt.tabIndex = on ? 0 : -1;
    });
    const style = STYLES.find((s) => s.id === id) || STYLES[0];
    toggleLabel.replaceChildren(bi(style.name.cs, style.name.en));
  };
  const setOpen = (open, persist = true) => {
    panel.classList.toggle('is-min', !open);
    toggle.setAttribute('aria-expanded', String(open));
    const label = open ? 'Sbalit náhled stylu / Collapse' : 'Rozbalit náhled stylu / Expand';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    if (persist) store.set('designPanel', open ? 'open' : 'min');
  };

  group.addEventListener('click', (e) => {
    const opt = e.target instanceof Element ? e.target.closest('.dsw-opt') : null;
    if (!opt) return;
    const rect = opt.getBoundingClientRect();
    const origin = e.detail === 0
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : { x: e.clientX, y: e.clientY };
    onPick(opt.dataset.styleId, origin);
  });
  group.addEventListener('keydown', (e) => {
    const keys = ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const i = Math.max(0, options.findIndex((o) => o.dataset.styleId === current()));
    let next = i;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (i + 1) % options.length;
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (i - 1 + options.length) % options.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = options.length - 1;
    const opt = options[next];
    const rect = opt.getBoundingClientRect();
    opt.focus();
    onPick(opt.dataset.styleId, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  });
  toggle.addEventListener('click', () => setOpen(panel.classList.contains('is-min')));
  exit.addEventListener('click', () => {
    store.remove('designPreview');
    store.remove('style');
    store.remove('designPanel');
    onPick(DEFAULT_STYLE, null, { persist: false });
    root.removeAttribute('data-preview');
    panel.remove();
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('design');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    } catch (err) { /* nic */ }
  });

  sync();
  setOpen(store.get('designPanel') !== 'min', false);
  document.addEventListener('stylechange', sync);
  return panel;
}

/** Přepne styl – s kruhovým odhalením (View Transitions), pokud to prohlížeč umí.
    Během běžícího přechodu se další volba jen zařadí a provede se hned po něm. */
let activeTransition = null;
let queued = null;
function applyStyle(id, origin, { persist = true } = {}) {
  if (!ids.includes(id)) return;
  if (activeTransition) {
    queued = { id, persist };
    return;
  }
  const run = () => {
    root.setAttribute('data-style', id);
    if (persist) store.set('style', id);
    if (id !== DEFAULT_STYLE) prepareMotion();
    document.dispatchEvent(new CustomEvent('stylechange', { detail: { style: id } }));
    const theme = root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    document.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
  };
  if (id === current()) return;
  if (!document.startViewTransition || reducedMotion() || !origin) {
    run();
    return;
  }
  const { x, y } = origin;
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  root.classList.add('style-vt');
  const vt = document.startViewTransition(run);
  activeTransition = vt;
  vt.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 700, easing: 'cubic-bezier(.65, 0, .35, 1)', pseudoElement: '::view-transition-new(root)' }
    );
  }).catch(() => {});
  vt.finished.catch(() => {}).finally(() => {
    root.classList.remove('style-vt');
    activeTransition = null;
    if (queued) {
      const next = queued;
      queued = null;
      applyStyle(next.id, null, { persist: next.persist });
    }
  });
}

export function initStyles() {
  if (current() !== DEFAULT_STYLE) prepareMotion();
  initPointerAndScroll();

  if (!root.hasAttribute('data-preview')) return;
  const panel = buildPanel(applyStyle);
  document.body.append(panel);
  // Panel nese texty v obou jazycích; aktivní jazyk řeší globální CSS.
}
