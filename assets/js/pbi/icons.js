// Ikony prohlížeče reportů (čárové, 24 × 24). Bez log a ochranných známek.

import { svgEl } from '../util.js';

const PATHS = {
  'chevron-down': 'M6 9l6 6 6-6',
  'chevron-up': 'M6 15l6-6 6 6',
  'chevron-right': 'M9 6l6 6-6 6',
  'chevron-left': 'M15 6l-6 6 6 6',
  'chevrons-right': 'M6 6l6 6-6 6M13 6l6 6-6 6',
  'chevrons-left': 'M18 6l-6 6 6 6M11 6l-6 6 6 6',
  eraser: 'M4.6 15.4l9-9a2 2 0 012.8 0l2.6 2.6a2 2 0 010 2.8L12.2 18.6H7.8zM9.2 10.8l5 5M12.2 18.6H20',
  search: 'M10.5 4.5a6 6 0 110 12 6 6 0 010-12zM19.5 19.5l-4.6-4.6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  focus: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  table: 'M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14',
  reset: 'M4.5 12a7.5 7.5 0 107.5-7.5 7.4 7.4 0 00-5.4 2.3M4.5 4v4.5H9',
  info: 'M12 3.5a8.5 8.5 0 110 17 8.5 8.5 0 010-17zM12 11v5.5M12 7.6v.01',
  filter: 'M4 5h16l-6.2 7.4V18l-3.6 2v-7.6z',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M19 12H5M11 6l-6 6 6 6',
  spark: 'M12 3.5l1.9 5.2 5.1 1.8-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.8zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z',
  layers: 'M12 3.5l8.5 4.7L12 13 3.5 8.2zM3.5 12.6L12 17.4l8.5-4.8M3.5 16.6L12 21.4l8.5-4.8',
  report: 'M4 4h16v16H4zM8 16v-4M12 16V8M16 16v-6',
  send: 'M4.5 12L20 4.5 15.5 20l-3.2-6.6zM12.3 13.4L20 4.5',
  clear: 'M8 4h8M5 7h14M7 7l1 13h8l1-13',
  lock: 'M7 11V8a5 5 0 0110 0v3M5.5 11h13v9h-13z',
  bookmark: 'M7 4h10v16l-5-3.5L7 20z',
  user: 'M12 4a4 4 0 110 8 4 4 0 010-8zM4.5 20a7.5 7.5 0 0115 0',
  database: 'M12 4c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  play: 'M8 5.5v13l10-6.5z',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  shield: 'M12 3.5l7.5 3v5.5c0 4.4-3.2 7.6-7.5 8.5-4.3-.9-7.5-4.1-7.5-8.5V6.5z',
  warn: 'M12 4l9 16H3zM12 10v4.5M12 17.2v.01',
  ok: 'M12 3.5a8.5 8.5 0 110 17 8.5 8.5 0 010-17zM8 12.3l2.8 2.8L16.2 9.6',
  sun: 'M12 8a4 4 0 110 8 4 4 0 010-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  moon: 'M19.5 14.2A7.8 7.8 0 019.8 4.5a7.8 7.8 0 109.7 9.7z',
};

/** Ikona jako SVG prvek. */
export function pIcon(name, cls = '') {
  const svg = svgEl('svg', { class: `pi ${cls}`.trim(), viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
  svgEl('path', { d: PATHS[name] || '' }, svg);
  return svg;
}
