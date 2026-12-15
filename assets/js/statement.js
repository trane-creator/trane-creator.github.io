// Přechod z úvodu do obsahu: světelný horizont a velká věta, která se při scrollování
// rozsvěcuje slovo po slovu (jako by ji někdo četl). Skript jen rozdělí větu na slova
// a nastavuje dvě proměnné: --hz (horizont se rozsvítí a roztáhne) a --sp (kolik věty
// už svítí). Vzhled je v CSS (sekce 9). Čtečky obrazovky čtou původní větu vcelku.
// Bez JS nebo při omezení pohybu svítí věta celá a horizont stojí.

import { clamp, reducedMotion } from './util.js';

/** Rozdělí text skupiny na slova (.sw, pořadí --i); zvýraznění (em) zůstane jako jeden celek. */
function splitGroup(group) {
  let index = 0;
  const word = (content) => {
    const w = document.createElement('span');
    w.className = 'sw';
    w.style.setProperty('--i', String(index++));
    w.append(content);
    return w;
  };
  const walk = (node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) frag.append(document.createTextNode(' '));
          else frag.append(word(part));
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        if (child.tagName === 'EM') child.replaceWith(word(child.cloneNode(true)));
        else walk(child);
      }
    });
  };
  const visual = document.createElement('span');
  group.childNodes.forEach((n) => visual.append(n.cloneNode(true)));
  walk(visual);
  visual.style.setProperty('--n', String(index));
  return visual;
}

export function initStatement(host) {
  const text = host && host.querySelector('.statement-text');
  if (!text) return;
  if (reducedMotion()) return; // věta svítí celá (výchozí hodnoty v CSS)

  // každá jazyková verze: původní text pro čtečky (sr-only) + rozdělená kopie jen pro oči
  Array.from(text.children).forEach((group) => {
    if (!group.hasAttribute('lang')) return;
    const visual = splitGroup(group);
    visual.classList.add('st-words');
    visual.setAttribute('aria-hidden', 'true');
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.append(...Array.from(group.childNodes));
    group.append(sr, visual);
  });
  host.classList.add('is-split');

  let ticking = false;
  let visible = false;
  const update = () => {
    ticking = false;
    const vh = window.innerHeight || 1;
    const hr = host.getBoundingClientRect();
    const tr = text.getBoundingClientRect();
    // horizont: rozsvítí se, když hrana úvodu vyjíždí ze spodní poloviny obrazovky
    host.style.setProperty('--hz', clamp((vh - hr.top) / (vh * 0.75), 0, 1).toFixed(4));
    // věta: začne svítit, když vjede do spodní části obrazovky, celá svítí zhruba v horní třetině
    host.style.setProperty('--sp', clamp((vh * 0.92 - tr.top) / (vh * 0.5 + tr.height * 0.45), 0, 1).toFixed(4));
  };
  const onScroll = () => {
    if (!visible || ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) update();
  }, { rootMargin: '200px 0px' });
  io.observe(host);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
}
