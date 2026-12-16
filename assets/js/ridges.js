// „Datová krajina“ v pozadí úvodu – pomalu se vlnící hřebeny (canvas).
// Linky mají barvy Aurory (--wave-1 až --wave-3), které se zleva doprava a podle hloubky
// pomalu přelévají. Jedna linka svítí: insight, který vystoupí ze šumu.
// Vlnění je velmi pomalé, takže stačí 30 snímků za sekundu (polovina práce, na pohled stejné).
// Při omezení pohybu (prefers-reduced-motion) a v úsporném režimu (quality.js) se vykreslí
// jen jednou, bez animace.

import { reducedMotion } from './util.js';
import { isLite } from './quality.js';

const LINES = 24;
const POINTS = 120;
const STOPS = 13; // body barevného přechodu na každé lince
const FRAME = 1000 / 30 - 4; // ms mezi snímky (30 fps; rezerva na nepřesnost časovače)
const seed = (n) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};
const rgb = (value, fallback) => {
  const parts = String(value || '').split(',').map((v) => parseFloat(v));
  return parts.length === 3 && parts.every((v) => Number.isFinite(v)) ? parts : fallback;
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
      palette: [
        rgb(cs.getPropertyValue('--wave-1'), [12, 154, 144]),
        rgb(cs.getPropertyValue('--wave-2'), [10, 120, 194]),
        rgb(cs.getPropertyValue('--wave-3'), [51, 70, 224]),
      ],
      k: parseFloat(cs.getPropertyValue('--wave-alpha')) || 1,
    };
  }

  /** Barva tam a zpět azurová → fialová → růžová → fialová → azurová (u se opakuje po 1).
   *  Růžová nikdy nepřechází přímo do azurové, takže mezi nimi nevznikne šedá. */
  function paletteAt(u) {
    const p = colors.palette;
    const f01 = ((u % 1) + 1) % 1;
    const v = (1 - Math.abs(2 * f01 - 1)) * (p.length - 1);
    const i = Math.min(Math.floor(v), p.length - 2);
    const f = v - i;
    const a = p[i];
    const b = p[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }

  const now = () => (performance.now() - start) / 1000;

  function draw(t) {
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    const gap = h / (LINES + 1.5);
    const amp = Math.min(h * 0.55, 300);
    const accentLine = LINES - 8;
    // vlevo (za textem) linky slábnou, aby nerušily čtení; na úzké obrazovce je text nad vlnami
    const [fadeFrom, fadeTo] = w > 1100 ? [0.36, 0.68] : [0, 0.2];
    const fadeAt = (x) => {
      const f = Math.min(1, Math.max(0, (x - fadeFrom) / (fadeTo - fadeFrom)));
      return 0.08 + 0.92 * f * f * (3 - 2 * f);
    };
    const strokeFor = (depth, alpha) => {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      for (let k = 0; k < STOPS; k++) {
        const x = k / (STOPS - 1);
        const [r, gr, b] = paletteAt(x * 0.45 + depth * 1.2 + t * 0.02);
        g.addColorStop(x, `rgba(${r | 0}, ${gr | 0}, ${b | 0}, ${(alpha * fadeAt(x)).toFixed(3)})`);
      }
      return g;
    };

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

      // plocha pod linkou vymaže hřebeny za ní; plátno zůstane průhledné, takže záře pod ním prosvítá
      ctx.beginPath();
      ctx.moveTo(0, ys[0]);
      for (let j = 1; j <= POINTS; j++) ctx.lineTo((j / POINTS) * w, ys[j]);
      ctx.lineTo(w, base + 1);
      ctx.lineTo(0, base + 1);
      ctx.closePath();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      ctx.beginPath();
      ctx.moveTo(0, ys[0]);
      for (let j = 1; j <= POINTS; j++) ctx.lineTo((j / POINTS) * w, ys[j]);
      if (i === accentLine) {
        // zářící linka: široký průsvitný tah a přes něj ostrý
        ctx.strokeStyle = strokeFor(depth, 0.22 * colors.k);
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = strokeFor(depth, Math.min(1, 0.35 + 0.6 * colors.k)); // v tmavém vzhledu tlumeněji
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else {
        ctx.strokeStyle = strokeFor(depth, Math.min(1, (0.22 + depth * 0.48) * colors.k));
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  const still = () => reducedMotion() || isLite();

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, rect.width > 1600 || isLite() ? 1.5 : 2);
    w = rect.width;
    h = rect.height;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(now());
  }

  let lastDraw = 0;
  function frame(t) {
    if (t - lastDraw >= FRAME) {
      lastDraw = t;
      draw(now());
    }
    raf = requestAnimationFrame(frame);
  }
  function play() {
    if (running || still() || !visible || document.hidden) return;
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
  // úsporný režim: vlny zůstanou stát v aktuální poloze, s nižším rozlišením
  document.addEventListener('qualitychange', () => {
    pause();
    resize();
  });

  resize();
  play();
}
