// Generované náhledy reportů – použijí se, když report nemá vlastní obrázek (pole "image").
// Typ náhledu se volí polem "cover": line | bars | matrix | segments | model | map | list | chat | flow.
// Barvy se berou z CSS (třídy .cv-*), takže náhledy fungují ve světlém i tmavém vzhledu.

const KINDS = ['line', 'bars', 'matrix', 'segments', 'model', 'map', 'list', 'chat', 'flow'];

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function random(seedValue) {
  let a = seedValue || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (v) => Math.round(v * 10) / 10;
const rect = (x, y, w, h, cls, rx = 0, extra = '') =>
  `<rect class="${cls}" x="${f(x)}" y="${f(y)}" width="${f(Math.max(0, w))}" height="${f(Math.max(0, h))}" rx="${rx}"${extra}/>`;
const dot = (x, y, cls, r) => `<circle class="${cls} cv-ring" cx="${f(x)}" cy="${f(y)}" r="${r}"/>`;
const hline = (x1, x2, y, cls) => `<line class="${cls}" x1="${f(x1)}" x2="${f(x2)}" y1="${f(y)}" y2="${f(y)}"/>`;

function column(x, base, w, h, cls) {
  const r = Math.min(3, h / 2);
  const top = base - h;
  return `<path class="${cls}" d="M${f(x)},${f(base)}V${f(top + r)}Q${f(x)},${f(top)} ${f(x + r)},${f(top)}H${f(x + w - r)}Q${f(x + w)},${f(top)} ${f(x + w)},${f(top + r)}V${f(base)}Z"/>`;
}

const DRAW = {
  line(R, rnd) {
    let s = '';
    for (let j = 0; j <= 3; j++) s += hline(R.x, R.x + R.w, R.y + (j * R.h) / 3, j === 3 ? 'cv-axis' : 'cv-grid');
    const n = 12;
    let v = 0.22 + rnd() * 0.15;
    const vals = [];
    for (let i = 0; i < n; i++) {
      v = Math.min(0.92, Math.max(0.08, v + (rnd() - 0.36) * 0.17));
      vals.push(v);
    }
    const pts = vals.map((val, i) => [R.x + (i * R.w) / (n - 1), R.y + R.h - val * R.h]);
    const d = `M${pts.map((p) => p.map(f).join(',')).join('L')}`;
    s += `<path class="cv-area" d="${d}L${f(R.x + R.w)},${f(R.y + R.h)}L${f(R.x)},${f(R.y + R.h)}Z"/>`;
    s += hline(R.x, R.x + R.w, R.y + R.h * (0.32 + rnd() * 0.2), 'cv-ref');
    s += `<path class="cv-line" d="${d}"/>`;
    let hi = 1;
    for (let i = 2; i < n; i++) if (vals[i] - vals[i - 1] > vals[hi] - vals[hi - 1]) hi = i;
    s += dot(pts[hi][0], pts[hi][1], 'cv-s2', 4.5) + dot(pts[n - 1][0], pts[n - 1][1], 'cv-s1', 3.5);
    return s;
  },

  bars(R, rnd) {
    let s = hline(R.x, R.x + R.w, R.y + R.h, 'cv-axis');
    const n = 9;
    const step = R.w / n;
    const bw = Math.min(14, step - 6);
    const hs = Array.from({ length: n }, () => 0.25 + rnd() * 0.7);
    const hi = hs.indexOf(Math.max(...hs));
    hs.forEach((v, i) => {
      s += column(R.x + i * step + (step - bw) / 2, R.y + R.h, bw, v * R.h, i === hi ? 'cv-s2' : 'cv-bar');
    });
    s += hline(R.x, R.x + R.w, R.y + R.h * 0.42, 'cv-ref');
    return s;
  },

  matrix(R, rnd) {
    let s = '';
    const cols = 12;
    const rows = 6;
    const g = 3;
    const cw = (R.w - g * (cols - 1)) / cols;
    const ch = (R.h - g * (rows - 1)) / rows;
    const phase = rnd() * 6;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = Math.min(1, Math.max(0, 0.5 + 0.38 * Math.sin(c * 0.55 + phase) * Math.cos(r * 0.8 + phase / 2) + (rnd() - 0.5) * 0.35));
        s += rect(R.x + c * (cw + g), R.y + r * (ch + g), cw, ch, 'cv-s1', 2.5, ` fill-opacity="${f(0.1 + v * 0.85)}"`);
      }
    }
    return s;
  },

  segments(R, rnd) {
    let s = '';
    const rows = 6;
    const bh = 9;
    const step = R.h / rows;
    for (let r = 0; r < rows; r++) {
      const y = R.y + r * step + (step - bh) / 2;
      s += rect(R.x, y + 2, 26, 5, 'cv-muted', 2.5);
      const total = (R.w - 36) * (0.55 + rnd() * 0.45);
      const parts = [0.3 + rnd() * 0.4, 0.2 + rnd() * 0.3, 0.1 + rnd() * 0.2];
      const sumParts = parts[0] + parts[1] + parts[2];
      let x = R.x + 36;
      parts.forEach((p, i) => {
        const w = (p / sumParts) * total - 2;
        s += rect(x, y, w, bh, `cv-s${i + 1}`, 3);
        x += w + 2;
      });
    }
    return s;
  },

  model(R) {
    const cx = R.x + R.w / 2;
    const cy = R.y + R.h / 2;
    const dims = [
      [R.x, R.y + 2], [R.x + R.w - 50, R.y + 2],
      [R.x, R.y + R.h - 22], [R.x + R.w - 50, R.y + R.h - 22],
    ];
    let s = '';
    dims.forEach(([x, y]) => { s += `<line class="cv-link" x1="${f(cx)}" y1="${f(cy)}" x2="${f(x + 25)}" y2="${f(y + 10)}"/>`; });
    dims.forEach(([x, y]) => { s += rect(x, y, 50, 20, 'cv-dim', 6) + rect(x + 8, y + 8, 26, 4, 'cv-muted', 2); });
    s += rect(cx - 34, cy - 17, 68, 34, 'cv-fact', 8) + rect(cx - 22, cy - 6, 44, 5, 'cv-ink', 2.5) + rect(cx - 16, cy + 3, 32, 4, 'cv-muted', 2);
    return s;
  },

  map(R, rnd) {
    let s = '';
    const cols = 10;
    const rows = 5;
    const g = 3;
    const cw = (R.w - g * (cols - 1)) / cols;
    const ch = (R.h - g * (rows - 1)) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const edge = (c === 0 && r > 2) || (c === cols - 1 && r < 1) || (r === rows - 1 && c > 6);
        if (edge || rnd() < 0.08) continue;
        const v = 0.15 + rnd() * 0.8;
        s += rect(R.x + c * (cw + g), R.y + r * (ch + g), cw, ch, 'cv-s1', 3, ` fill-opacity="${f(v)}"`);
      }
    }
    return s;
  },

  list(R, rnd) {
    let s = rect(R.x, R.y, R.w * 0.3, 6, 'cv-ink', 3) + rect(R.x + R.w * 0.55, R.y, R.w * 0.18, 6, 'cv-ink', 3);
    const rows = 5;
    const step = (R.h - 14) / rows;
    for (let r = 0; r < rows; r++) {
      const y = R.y + 16 + r * step;
      s += hline(R.x, R.x + R.w, y - 4, 'cv-grid');
      const state = rnd();
      s += `<circle class="${state > 0.75 ? 'cv-s2' : state > 0.2 ? 'cv-s1' : 'cv-bar'}" cx="${f(R.x + 4)}" cy="${f(y + 4)}" r="3.5"/>`;
      s += rect(R.x + 14, y + 1.5, R.w * (0.22 + rnd() * 0.15), 5, 'cv-muted', 2.5);
      s += rect(R.x + R.w * 0.55, y + 1.5, R.w * (0.1 + rnd() * 0.15), 5, 'cv-muted', 2.5);
      s += rect(R.x + R.w * 0.85, y, R.w * 0.13, 8, 'cv-chip', 4);
    }
    return s;
  },
};

DRAW.chat = function chat(R, rnd) {
  // otázka → odpověď s mini grafem → další otázka
  let s = rect(R.x + R.w * 0.44, R.y, R.w * 0.56, 18, 'cv-chip-on', 9) + rect(R.x + R.w * 0.5, R.y + 7, R.w * 0.38, 4, 'cv-panel', 2);
  const y = R.y + 26;
  s += rect(R.x, y, R.w * 0.78, 48, 'cv-dim', 9);
  s += rect(R.x + 10, y + 9, R.w * 0.5, 4, 'cv-muted', 2) + rect(R.x + 10, y + 17, R.w * 0.36, 4, 'cv-muted', 2);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const h = 6 + rnd() * 14;
    s += column(R.x + 12 + i * 13, y + 42, 8, h, i === n - 2 ? 'cv-s2' : 'cv-s1');
  }
  s += rect(R.x + R.w * 0.56, y + 30, R.w * 0.16, 9, 'cv-chip', 4.5);
  s += rect(R.x + R.w * 0.58, R.y + R.h - 14, R.w * 0.42, 14, 'cv-chip-on', 7);
  s += dot(R.x + 8, R.y + R.h - 7, 'cv-muted', 2.5) + dot(R.x + 16, R.y + R.h - 7, 'cv-muted', 2.5) + dot(R.x + 24, R.y + R.h - 7, 'cv-muted', 2.5);
  return s;
};

DRAW.flow = function flow(R) {
  // zdroje → vrstvy → výstupy
  let s = '';
  const srcY = [R.y + 6, R.y + 32, R.y + 58];
  const mid = R.y + R.h / 2 - 9;
  const cols = [R.x + 40, R.x + 84, R.x + 128];
  const outY = [R.y + 14, R.y + 52];
  srcY.forEach((y) => { s += `<path class="cv-link" d="M${f(R.x + 26)},${f(y + 9)} C${f(R.x + 34)},${f(y + 9)} ${f(R.x + 32)},${f(mid + 9)} ${f(cols[0])},${f(mid + 9)}"/>`; });
  for (let i = 0; i < cols.length - 1; i++) s += hline(cols[i] + 30, cols[i + 1], mid + 9, 'cv-link');
  outY.forEach((y) => { s += `<path class="cv-link" d="M${f(cols[2] + 30)},${f(mid + 9)} C${f(cols[2] + 40)},${f(mid + 9)} ${f(cols[2] + 38)},${f(y + 9)} ${f(cols[2] + 46)},${f(y + 9)}"/>`; });
  srcY.forEach((y) => { s += rect(R.x, y, 26, 18, 'cv-dim', 5) + rect(R.x + 6, y + 7, 14, 4, 'cv-muted', 2); });
  ['cv-bar', 'cv-s3', 'cv-s2'].forEach((cls, i) => {
    s += rect(cols[i], mid, 30, 18, 'cv-dim', 5) + rect(cols[i] + 6, mid + 6, 18, 6, cls, 3);
  });
  outY.forEach((y, i) => { s += rect(cols[2] + 46, y, 30, 18, i ? 'cv-fact' : 'cv-dim', 5) + rect(cols[2] + 52, y + 7, 18, 4, i ? 'cv-s1' : 'cv-muted', 2); });
  return s;
};

function sidePanel(S, rnd) {
  let s = rect(S.x, S.y, S.w * 0.6, 5, 'cv-muted', 2.5);
  const widths = [1, 0.78, 0.6, 0.46, 0.32].map((w) => w * (0.85 + rnd() * 0.15));
  widths.forEach((w, i) => {
    const y = S.y + 16 + i * 16;
    s += rect(S.x, y, S.w * 0.35, 4, 'cv-muted', 2);
    s += rect(S.x, y + 6, S.w * w, 6, i === 0 ? 'cv-s1' : 'cv-bar', 3);
  });
  return s;
}

/** Vrátí SVG (jako text) s abstraktním náhledem dashboardu. Neobsahuje žádný uživatelský text. */
export function coverSVG(seedText = 'report', kind = '') {
  const h = hash(String(seedText));
  const rnd = random(h);
  const type = KINDS.includes(kind) ? kind : KINDS[h % KINDS.length];
  const W = 400;
  const H = 250;

  const parts = [
    `<svg class="cover-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">`,
    rect(22, 26, 356, 260, 'cv-panel', 12),
    rect(38, 42, 86, 8, 'cv-ink', 4),
    rect(38, 56, 54, 6, 'cv-muted', 3),
    rect(296, 41, 32, 13, 'cv-chip', 6.5),
    rect(334, 41, 28, 13, 'cv-chip-on', 6.5),
  ];

  for (let k = 0; k < 3; k++) {
    const x = 38 + k * 110;
    parts.push(
      rect(x, 74, 100, 44, 'cv-tile', 8),
      rect(x + 10, 84, 34, 5, 'cv-muted', 2.5),
      rect(x + 10, 96, 40 + rnd() * 16, 10, 'cv-ink', 3),
      rect(x + 72, 97, 18, 7, k === 0 ? 'cv-s1' : 'cv-muted', 3.5)
    );
  }

  parts.push(rect(38, 128, 232, 124, 'cv-tile', 10), rect(278, 128, 84, 124, 'cv-tile', 10));
  parts.push(DRAW[type]({ x: 52, y: 142, w: 204, h: 92 }, rnd));
  parts.push(sidePanel({ x: 288, y: 142, w: 64 }, rnd));
  parts.push('</svg>');
  return parts.join('');
}
