// Přechod z úvodu do reportů: plynoucí vlny v barvách Aurory (stejné barvy jako hřebeny v úvodu).
// Každá vrstva je SVG o dvojnásobné šířce, které se posouvá o polovinu (CSS transform → plynulé i na iPadu).
// Vlny se při prvním zobrazení „nakreslí“ zleva doprava, při scrollování se vrstvy mírně posunou
// (hloubka) a mimo obrazovku animace stojí. Při omezení pohybu jsou vlny jen statické (viz CSS).

import { clamp, reducedMotion } from './util.js';

const NS = 'http://www.w3.org/2000/svg';
const W = 1440; // jedna perioda = šířka obrazovky ve viewBoxu
const H = 160;

// waves: počet vln na jednu periodu (celé číslo → navazuje bez švu)
const LAYERS = [
  { y: 92, amp: 30, waves: 1, harm: 0.38, phase: 2.2, dur: 92, line: 1, glow: 26, alpha: 0.55, depth: 26, dots: 0 },
  { y: 84, amp: 20, waves: 2, harm: 0.3, phase: 1.1, dur: 66, line: 1.25, glow: 14, alpha: 0.8, depth: 16, dots: 2, reverse: true },
  { y: 78, amp: 26, waves: 2, harm: 0.42, phase: 0, dur: 48, line: 1.75, glow: 12, alpha: 1, depth: 8, dots: 3 },
];

function yAt(L, x) {
  const t = (2 * Math.PI * L.waves * x) / W + L.phase;
  return L.y + L.amp * Math.sin(t) + L.amp * L.harm * Math.sin(2 * t + 1.7 * L.phase + 0.6);
}

/** Hladká křivka přes body (Catmull-Rom → kubické Bézierovy křivky). */
function pathFor(L) {
  const step = 24;
  const pts = [];
  for (let x = -step * 2; x <= 2 * W + step * 2; x += step) pts.push([x, yAt(L, x)]);
  const f = (n) => n.toFixed(1);
  let d = `M${f(pts[1][0])},${f(pts[1][1])}`;
  for (let i = 1; i < pts.length - 2; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
  }
  return d;
}

const svgEl = (name, attrs, parent) => {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (parent) parent.append(n);
  return n;
};

function layer(L, i) {
  const box = document.createElement('div');
  box.className = `flow-layer${L.reverse ? ' is-rev' : ''}`;
  box.style.setProperty('--dur', `${L.dur}s`);
  box.style.setProperty('--depth', String(L.depth));
  box.style.setProperty('--alpha', String(L.alpha));
  const svg = svgEl('svg', { viewBox: `0 0 ${2 * W} ${H}`, preserveAspectRatio: 'none', focusable: 'false' });
  const id = `flowGrad${i}`;
  const grad = svgEl('linearGradient', { id, x1: 0, y1: 0, x2: W, y2: 0, gradientUnits: 'userSpaceOnUse', spreadMethod: 'repeat' }, svgEl('defs', {}, svg));
  // azurová → fialová → růžová → fialová → azurová (růžová nikdy přímo do azurové)
  [[0, 1], [0.27, 2], [0.5, 3], [0.73, 2], [1, 1]].forEach(([o, c]) => svgEl('stop', { offset: o, class: `fs-${c}` }, grad));
  const d = pathFor(L);
  const paint = `url(#${id})`;
  svgEl('path', { d, class: 'flow-glow', stroke: paint, style: `stroke-width:${L.glow}px` }, svg);
  svgEl('path', { d, class: 'flow-line', stroke: paint, style: `stroke-width:${L.line}px` }, svg);
  // „datové body“ jedou s vlnou (opakují se po periodě, takže posun navazuje)
  for (let k = 0; k < L.dots; k++) {
    const x0 = ((k + 0.5) * W) / L.dots + (i * 97) % 160;
    for (const x of [x0, x0 + W]) {
      const g = svgEl('g', { class: 'flow-dot', style: `--k:${k}` }, svg);
      svgEl('ellipse', { cx: x, cy: yAt(L, x), rx: 7, ry: 7, fill: paint, class: 'flow-dot-glow' }, g);
      svgEl('ellipse', { cx: x, cy: yAt(L, x), rx: 2.6, ry: 2.6, fill: paint, class: 'flow-dot-core' }, g);
    }
  }
  box.append(svg);
  return box;
}

export function initFlow(host) {
  if (!host) return;
  const clip = document.createElement('div');
  clip.className = 'flow-clip';
  LAYERS.forEach((L, i) => clip.append(layer(L, i)));
  host.append(clip);

  // body jsou elipsy kvůli preserveAspectRatio="none" – poměr stran se dorovná podle skutečné šířky
  const fixDots = () => {
    const r = host.getBoundingClientRect();
    if (!r.width) return;
    const sx = (2 * W) / (r.width * 2); // jednotky viewBoxu na pixel vodorovně
    const sy = H / r.height; // a svisle
    host.querySelectorAll('.flow-dot ellipse').forEach((e) => {
      const base = e.classList.contains('flow-dot-glow') ? 7 : 2.6;
      e.setAttribute('rx', (base * sx).toFixed(2));
      e.setAttribute('ry', (base * sy).toFixed(2));
    });
  };
  fixDots();
  if ('ResizeObserver' in window) new ResizeObserver(fixDots).observe(host);

  if (!('IntersectionObserver' in window)) {
    host.classList.add('is-in');
    return;
  }
  let visible = false;
  let ticking = false;
  const update = () => {
    ticking = false;
    const r = host.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    // 0 = přechod je dole na obrazovce, 1 = odjíždí nahoru
    host.style.setProperty('--flow-p', clamp((vh - r.top) / (vh + r.height), 0, 1).toFixed(3));
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        visible = e.isIntersecting;
        host.classList.toggle('is-paused', !visible);
        if (visible) {
          host.classList.add('is-in');
          update();
        }
      }
    },
    { rootMargin: '80px 0px' }
  );
  io.observe(host);
  window.addEventListener(
    'scroll',
    () => {
      if (!visible || ticking || reducedMotion()) return;
      ticking = true;
      requestAnimationFrame(update);
    },
    { passive: true }
  );
}
