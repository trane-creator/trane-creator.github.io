// Pomocné funkce sdílené ostatními skripty.

export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = () => motionQuery.matches;

/** Plynulá animace hodnoty 0 → 1. Vrací funkci, která animaci zastaví. */
export function tween(duration, onUpdate, { ease = easeOutCubic, onDone } = {}) {
  if (reducedMotion() || duration <= 0) {
    onUpdate(1);
    if (onDone) onDone();
    return () => {};
  }
  let raf = 0;
  let start = null;
  let stopped = false;
  const step = (now) => {
    if (stopped) return;
    if (start === null) start = now;
    const t = clamp((now - start) / duration, 0, 1);
    onUpdate(ease(t));
    if (t < 1) raf = requestAnimationFrame(step);
    else if (onDone) onDone();
  };
  raf = requestAnimationFrame(step);
  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
  };
}

/** Vytvoří HTML prvek. Text se vkládá vždy bezpečně jako text, nikdy jako HTML. */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue;
    if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false || child === '') continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function svgEl(tag, attrs = {}, parent) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (parent) parent.appendChild(node);
  return node;
}

/** Ikona ze sady <symbol id="i-…"> v index.html. */
export function icon(name, extraClass = '') {
  const svg = svgEl('svg', { class: `i ${extraClass}`.trim(), viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
  svgEl('use', { href: `#i-${name}` }, svg);
  return svg;
}

/* ---------- Postupné zobrazování prvků při scrollování ---------- */
let revealObserver = null;

export function initReveal() {
  const nodes = qsa('.reveal');
  if (!('IntersectionObserver' in window)) {
    nodes.forEach((n) => n.classList.add('is-in'));
    return;
  }
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        revealObserver.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
  );
  nodes.forEach((n) => revealObserver.observe(n));
}

export function observeReveal(nodes) {
  if (!revealObserver) {
    nodes.forEach((n) => n.classList.add('is-in'));
    return;
  }
  nodes.forEach((n) => revealObserver.observe(n));
}
