// Hlavní skript stránky: vzhled, jazyk, navigace, animace a jednotlivé moduly.

import { qs, qsa, clamp, initReveal } from './util.js';
import { setLang, getLang, ui } from './i18n.js';
import { initRidges } from './ridges.js';
import { initStatement } from './statement.js';
import { initProfile } from './profile.js';
import { initDataMorph } from './datamorph.js';
import { initGallery } from './gallery.js';
import { initMotion } from './motion.js';

const root = document.documentElement;

/** Spustí část stránky tak, aby chyba v ní nerozbila zbytek. */
function safe(name, fn) {
  try {
    fn();
  } catch (error) {
    console.error(`[${name}]`, error);
  }
}

/* ---------- Jazyk ---------- */
function initLang() {
  qsa('[data-set-lang]').forEach((btn) => {
    btn.addEventListener('click', () => setLang(btn.getAttribute('data-set-lang')));
  });
  setLang(getLang(), { persist: false });
}

/* ---------- Světlý / tmavý vzhled ---------- */
function initTheme() {
  const btn = qs('#themeToggle');
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const current = () => (root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  let timer = 0;

  const syncMeta = () => {
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
    qsa('meta[name="theme-color"]').forEach((m) => {
      m.setAttribute('content', bg);
      m.removeAttribute('media');
    });
  };
  const syncLabel = () => {
    if (!btn) return;
    const label = current() === 'dark' ? ui().themeToLight : ui().themeToDark;
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
  };
  const apply = (theme, persist) => {
    root.classList.add('theme-anim');
    root.setAttribute('data-theme', theme);
    if (persist) {
      try { localStorage.setItem('theme', theme); } catch (e) { /* soukromé okno */ }
    }
    syncMeta();
    syncLabel();
    document.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
    clearTimeout(timer);
    timer = setTimeout(() => root.classList.remove('theme-anim'), 500);
  };

  if (btn) btn.addEventListener('click', () => apply(current() === 'dark' ? 'light' : 'dark', true));
  // přepínač v liště reportu žádá o změnu vzhledu celého webu
  document.addEventListener('themerequest', (e) => {
    e.preventDefault();
    apply(e.detail && e.detail.theme === 'dark' ? 'dark' : 'light', true);
  });
  media.addEventListener('change', (e) => {
    let stored = null;
    try { stored = localStorage.getItem('theme'); } catch (err) { /* nic */ }
    if (!stored) apply(e.matches ? 'dark' : 'light', false);
  });
  document.addEventListener('langchange', syncLabel);
  syncMeta();
  syncLabel();
}

/* ---------- Navigace, ukazatel průběhu, časová osa ---------- */
function initNav() {
  const nav = qs('#nav');
  const bar = qs('.progress span');
  const menuBtn = qs('#menuToggle');
  const menu = qs('#mobileMenu');
  const timeline = qs('#timeline');
  const steps = timeline ? qsa('.step', timeline) : [];
  let ticking = false;

  const updateTimeline = () => {
    if (!timeline) return;
    const r = timeline.getBoundingClientRect();
    const line = window.innerHeight * 0.62;
    timeline.style.setProperty('--p', clamp((line - r.top - 24) / (r.height - 48), 0, 1).toFixed(4));
    steps.forEach((step) => step.classList.toggle('is-lit', step.getBoundingClientRect().top + 24 < line));
  };

  const update = () => {
    ticking = false;
    const y = window.scrollY;
    nav.classList.toggle('is-scrolled', y > 8);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.setProperty('--sp', max > 0 ? clamp(y / max, 0, 1).toFixed(4) : '0');
    updateTimeline();
  };
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  // zvýraznění aktivní sekce v menu
  const links = qsa('.nav-links a');
  const sections = ['top', 'reporty', 'ai', 'pristup', 'toolbox', 'poznamky', 'kontakt'].map((id) => document.getElementById(id)).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const id = entry.target.id;
        links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${id}`));
      }
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => io.observe(s));
  }

  // mobilní menu
  if (!menuBtn || !menu) return;
  const setOpen = (open) => {
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? ui().menuClose : ui().menuOpen);
    menu.hidden = !open;
    nav.classList.toggle('is-open', open);
  };
  menuBtn.addEventListener('click', () => setOpen(menuBtn.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setOpen(false); menuBtn.focus(); } });
  document.addEventListener('click', (e) => { if (!menu.hidden && !nav.contains(e.target)) setOpen(false); });
  window.matchMedia('(min-width: 901px)').addEventListener('change', (e) => { if (e.matches) setOpen(false); });
  document.addEventListener('langchange', () => setOpen(menuBtn.getAttribute('aria-expanded') === 'true'));
}

/* ---------- Světlo pod kurzorem na kartách ---------- */
function initSpotlight() {
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const card = e.target instanceof Element ? e.target.closest('.spot') : null;
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
}

/* ---------- Kopírování e-mailu ---------- */
let toastTimer = 0;
function toast(message) {
  const node = qs('#toast');
  if (!node) return;
  node.textContent = message;
  node.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('is-on'), 2600);
}

function initCopy() {
  const btn = qs('#copyEmail');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    const email = btn.getAttribute('data-email') || '';
    try {
      await navigator.clipboard.writeText(email);
      toast(ui().copied);
    } catch (e) {
      toast(ui().copyFailed + email);
    }
  });
}

// zbytky dřívějšího náhledu stylů (odkaz ?design) se už nepoužívají
safe('cleanup', () => {
  try {
    ['designPreview', 'style', 'designPanel'].forEach((key) => localStorage.removeItem(key));
  } catch (e) { /* soukromé okno */ }
});
safe('lang', initLang);
safe('theme', initTheme);
safe('nav', initNav);
safe('motion', initMotion);
safe('reveal', initReveal);
safe('spotlight', initSpotlight);
safe('profile', initProfile);
safe('copy', initCopy);
safe('ridges', () => initRidges(qs('#ridges')));
safe('statement', () => initStatement(qs('#statement')));
safe('datamorph', () => initDataMorph(qs('#dataMorph')));
safe('gallery', initGallery);
safe('year', () => {
  const y = qs('#year');
  if (y) y.textContent = String(new Date().getFullYear());
});
