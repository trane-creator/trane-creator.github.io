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

/** Pozice kurzoru na kartě (--px, --py v rozsahu 0–1) pro světelný okraj a náklon. Jen myš. */
function initCardPointer() {
  let last = null;
  const reset = (card) => {
    card.style.removeProperty('--px');
    card.style.removeProperty('--py');
    card.classList.remove('is-pointer');
  };
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const card = e.target instanceof Element ? e.target.closest('.spot, .ai-step, .step-body') : null;
    if (last && last !== card) reset(last);
    last = card;
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--px', clamp((e.clientX - r.left) / r.width, 0, 1).toFixed(3));
    card.style.setProperty('--py', clamp((e.clientY - r.top) / r.height, 0, 1).toFixed(3));
    card.classList.add('is-pointer');
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => {
    if (last) reset(last);
    last = null;
  });
}

/** Světlo v úvodu sleduje kurzor (--hx, --hy) a záře se při scrollování posouvá (--hero-p). */
function initHero() {
  const hero = qs('.hero');
  if (!hero) return;

  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reducedMotion()) return;
    const r = hero.getBoundingClientRect();
    hero.style.setProperty('--hx', `${Math.round(e.clientX - r.left)}px`);
    hero.style.setProperty('--hy', `${Math.round(e.clientY - r.top)}px`);
    hero.classList.add('is-pointer');
  }, { passive: true });
  hero.addEventListener('pointerleave', () => hero.classList.remove('is-pointer'));

  let ticking = false;
  const update = () => {
    ticking = false;
    hero.style.setProperty('--hero-p', clamp(window.scrollY / (hero.offsetHeight || 1), 0, 1).toFixed(4));
  };
  window.addEventListener('scroll', () => {
    if (ticking || reducedMotion()) return;
    ticking = true;
    requestAnimationFrame(update);
  }, { passive: true });
  update();
}

/** Doběhnutou vstupní animaci sundá (viz .anim-done ve style.css). Animace držená na konci
 *  by jinak dál oddělovala obsah a sklo panelu v úvodu by nerozmazalo vlny za sebou. */
function releaseFinished() {
  document.addEventListener('animationend', (e) => {
    const el = e.target;
    if (!(el instanceof Element) || e.pseudoElement) return;
    if (el.classList.contains('hero-anim') || (el.classList.contains('reveal') && el.classList.contains('is-in'))) {
      el.classList.add('anim-done');
    }
  });
  // úvod mohl doběhnout ještě před načtením skriptu
  qsa('.hero-anim').forEach((el) => {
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
