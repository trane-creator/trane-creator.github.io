// „Datová krajina“ v pozadí úvodu – pomalu se vlnící hřebeny (canvas).
// Jedna linka je zvýrazněná: insight, který vystoupí ze šumu.
// Při omezení pohybu (prefers-reduced-motion) se vykreslí jen jednou, bez animace.

import { reducedMotion } from './util.js';

const LINES = 24;
const POINTS = 120;
const seed = (n) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

export function initRidges(canvas) {
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const seeds = Array.from({ length: LINES }, (_, i) => ({ a: seed(i * 3 + 1), b: seed(i * 3 + 2), c: seed(i * 3 + 3) }));
  const ys = new Float32Array(POINTS + 1);
  const start = performance.now();
  let w = 0;
  let h = 0;
  let raf = 0;
  let running = false;
  let visible = true;
  let colors = readColors();

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    return {
      line: cs.getPropertyValue('--ridge').trim() || '47, 179, 166',
      accent: cs.getPropertyValue('--ridge-accent').trim() || '242, 166, 62',
      bg: cs.getPropertyValue('--bg').trim() || '#070b14',
      k: parseFloat(cs.getPropertyValue('--ridge-alpha')) || 1,
    };
  }

  const now = () => (performance.now() - start) / 1000;

  function draw(t) {
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    const gap = h / (LINES + 1.5);
    const amp = Math.min(h * 0.55, 300);
    const accentLine = LINES - 8;
    const fadeEnd = w > 1100 ? 0.55 : 0.2;

    for (let i = 0; i < LINES; i++) {
      const s = seeds[i];
      const base = gap * (i + 2);
      const depth = i / (LINES - 1);
      const lineAmp = amp * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(i * 0.65 + s.a * 3)));
      for (let j = 0; j <= POINTS; j++) {
        const x = j / POINTS;
        const envelope = Math.exp(-(((x - 0.7) / 0.18) ** 2)) + 0.4 * Math.exp(-(((x - 0.42) / 0.1) ** 2)) + 0.06;
        const noise =
          0.55 * Math.sin(x * 9 + s.a * 6.28 + t * 0.3) +
          0.3 * Math.sin(x * 21 + s.b * 6.28 - t * 0.2) +
          0.15 * Math.sin(x * 43 + s.c * 6.28 + t * 0.45);
        ys[j] = base - Math.max(0, envelope * (0.62 + 0.38 * noise)) * lineAmp;
      }

      // výplň pod linkou zakryje hřebeny za ní
      ctx.beginPath();
      ctx.moveTo(0, ys[0]);
      for (let j = 1; j <= POINTS; j++) ctx.lineTo((j / POINTS) * w, ys[j]);
      ctx.lineTo(w, base + 1);
      ctx.lineTo(0, base + 1);
      ctx.closePath();
      ctx.fillStyle = colors.bg;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, ys[0]);
      for (let j = 1; j <= POINTS; j++) ctx.lineTo((j / POINTS) * w, ys[j]);
      const accent = i === accentLine;
      const rgb = accent ? colors.accent : colors.line;
      const alpha = (accent ? 0.85 : 0.1 + depth * 0.34) * colors.k;
      // vlevo (za textem) linky slábnou, aby nerušily čtení
      const fade = ctx.createLinearGradient(0, 0, w, 0);
      fade.addColorStop(0, `rgba(${rgb}, ${alpha * 0.08})`);
      fade.addColorStop(fadeEnd * 0.55, `rgba(${rgb}, ${alpha * 0.3})`);
      fade.addColorStop(fadeEnd, `rgba(${rgb}, ${alpha})`);
      fade.addColorStop(1, `rgba(${rgb}, ${alpha})`);
      ctx.strokeStyle = fade;
      ctx.lineWidth = accent ? 1.6 : 1;
      ctx.stroke();
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, rect.width > 1600 ? 1.5 : 2);
    w = rect.width;
    h = rect.height;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(now());
  }

  function frame() {
    draw(now());
    raf = requestAnimationFrame(frame);
  }
  function play() {
    if (running || reducedMotion() || !visible || document.hidden) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }
  function pause() {
    running = false;
    cancelAnimationFrame(raf);
  }

  new ResizeObserver(resize).observe(canvas);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) play();
      else pause();
    }).observe(canvas);
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : play()));
  document.addEventListener('themechange', () => {
    colors = readColors();
    draw(now());
  });

  resize();
  play();
}
