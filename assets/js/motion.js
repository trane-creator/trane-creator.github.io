// Animace stránky: slova v nadpisech, postupné nabíhání položek seznamů,
// pozice kurzoru na kartách (světelný okraj a náklon) a posun úvodu při scrollování.
// Samotné animace jsou v CSS (sekce 17); tady se jen připraví prvky a proměnné.

import { qs, qsa, clamp, reducedMotion } from './util.js';

/** Rozdělí nadpis na slova (animace po slovech). Čtečky obrazovky čtou původní text. */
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
          // Zvýrazněné slovo (em) se animuje jako celek, aby zůstal přechod barvy.
          if (child.tagName === 'EM') child.replaceWith(wrap(child.cloneNode(true)));
          else walk(child);
        }
      });
    };
    walk(group);
  });

  heading.replaceChildren(sr, visual);
}

/** Očísluje prvky seznamů (--n), aby se mohly objevovat postupně. */
function indexChildren() {
  qsa('.chips, .ai-list, .ai-flow, .hero-meta, .socials, .rcard-points, .legend').forEach((list) => {
    Array.from(list.children).forEach((child, i) => child.style.setProperty('--n', String(i)));
  });
}

/** Pozice kurzoru na kartě: --px, --py (0–1) pro světelný okraj a náklon, u karet .spot
 *  navíc --mx, --my (px) pro světlo pod kurzorem. Jen myš a nejvýš jednou za snímek. */
function initCardPointer() {
  let last = null;
  let ev = null;
  let queued = false;
  const reset = (card) => {
    card.style.removeProperty('--px');
    card.style.removeProperty('--py');
    card.classList.remove('is-pointer');
  };
  const apply = () => {
    queued = false;
    const e = ev;
    if (!e) return;
    const card = e.target instanceof Element ? e.target.closest('.spot, .ai-step, .step-body') : null;
    if (last && last !== card) reset(last);
    last = card;
    if (!card) return;
    const r = card.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    card.style.setProperty('--px', clamp(x / r.width, 0, 1).toFixed(3));
    card.style.setProperty('--py', clamp(y / r.height, 0, 1).toFixed(3));
    if (card.classList.contains('spot')) {
      card.style.setProperty('--mx', `${Math.round(x)}px`);
      card.style.setProperty('--my', `${Math.round(y)}px`);
    }
    card.classList.add('is-pointer');
  };
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    ev = e;
    if (!queued) {
      queued = true;
      requestAnimationFrame(apply);
    }
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    ev = null;
    if (last) reset(last);
    last = null;
  });
}

/** Světlo v úvodu sleduje kurzor (--hx, --hy) a při scrollování úvod tiše ustoupí.
 *  Proměnné a styly se píšou jen na prvky, kterých se týkají (ne na celý úvod), a nejvýš
 *  jednou za snímek – přepočet stylů celého úvodu v každém snímku byl na slabších PC znát. */
function initHero() {
  const hero = qs('.hero');
  if (!hero) return;
  const bg = qs('.hero-bg', hero) || hero;
  const copy = qs('.hero-copy', hero);
  const visual = qs('.hero-visual', hero);

  let mx = 0;
  let my = 0;
  let pointerQueued = false;
  const movePointer = () => {
    pointerQueued = false;
    const r = hero.getBoundingClientRect();
    bg.style.setProperty('--hx', `${Math.round(mx - r.left)}px`);
    bg.style.setProperty('--hy', `${Math.round(my - r.top)}px`);
  };
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reducedMotion()) return;
    mx = e.clientX;
    my = e.clientY;
    if (!pointerQueued) {
      pointerQueued = true;
      requestAnimationFrame(movePointer);
    }
    hero.classList.add('is-pointer');
  }, { passive: true });
  hero.addEventListener('pointerleave', () => hero.classList.remove('is-pointer'));

  // odjezd z úvodu: text ztmavne a popojede, scéna o kousek méně (0 → 1 = výška úvodu)
  let heroH = hero.offsetHeight || 1;
  let lastP = -1;
  let ticking = false;
  const set = (el, p, fade, shift) => {
    if (!el) return;
    el.style.opacity = p ? (1 - p * fade).toFixed(3) : '';
    el.style.translate = p ? `0 ${(-shift * p).toFixed(1)}px` : '';
  };
  const update = () => {
    ticking = false;
    const p = reducedMotion() ? 0 : clamp(window.scrollY / heroH, 0, 1);
    if (Math.abs(p - lastP) < 0.0005) return;
    lastP = p;
    // během odjezdu dostanou obě části vlastní vrstvu (will-change v CSS), takže se jen skládají
    hero.classList.toggle('is-leaving', p > 0);
    set(copy, p, 0.95, 48);
    set(visual, p, 0.9, 40);
  };
  const queue = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', () => {
    heroH = hero.offsetHeight || 1;
    lastP = -1;
    queue();
  });
  update();
}

/** Doběhnutou vstupní animaci sundá (viz .anim-done ve style.css). Animace držená na konci
 *  by jinak dál oddělovala obsah a sklo panelu v úvodu by nerozmazalo vlny za sebou. */
function releaseFinished() {
  document.addEventListener('animationend', (e) => {
    const el = e.target;
    if (!(el instanceof Element) || e.pseudoElement) return;
    if (el.classList.contains('hero-anim') || el.classList.contains('hw') || (el.classList.contains('reveal') && el.classList.contains('is-in'))) {
      el.classList.add('anim-done');
    }
  });
  // úvod mohl doběhnout ještě před načtením skriptu
  qsa('.hero-anim, .hero-title .hw').forEach((el) => {
    const anims = el.getAnimations ? el.getAnimations() : [];
    if (anims.length && anims.every((a) => a.playState === 'finished')) el.classList.add('anim-done');
  });
}

export function initMotion() {
  releaseFinished();
  qsa('.h2, .contact-title').forEach(splitHeading);
  indexChildren();
  initCardPointer();
  initHero();
}
