// Matice a tabulka ve stylu Power BI: rozbalování řádků, řazení, datové pruhy, ikony a barevné škály.
//
// o: {
//   rowHeader: T(…),                        // nadpis prvního sloupce
//   columns: [{ key, label, format(v, row), bar: true, heat: true, tone(v, row) → 'good'|'bad'|null,
//               icon(v, row) → 'up'|'down'|'flat'|null, align: 'left' }],
//   rows: [{ key, label, values: { [col]: v }, children: [ … ] }],
//   total: { label, values },               // řádek celkem (volitelně)
//   field,                                  // pole pro křížový výběr kliknutím na řádek 1. úrovně
//   sortable: true, defaultSort: { key, dir: 'desc' },
// }

import { el } from '../util.js';
import { L, mix, bestInk } from './core.js';

const ICON = { up: '▲', down: '▼', flat: '▬' };

export function matrix(host, o, ctx) {
  const store = ctx.store;
  if (!store.expanded) store.expanded = new Set(o.expanded || []);
  if (store.sort === undefined) store.sort = o.defaultSort || null;
  host.classList.add('pt-host');
  const sel = o.field ? ctx.selectedKey(o.field) : null;
  const t = ctx.t;

  const sortRows = (list) => {
    if (!store.sort) return list;
    const { key, dir } = store.sort;
    const val = (r) => (key === '__label' ? L(r.label) : r.values[key]);
    const out = list.slice().sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      if (typeof va === 'string' || typeof vb === 'string') return String(va).localeCompare(String(vb), 'cs');
      const na = Number.isFinite(va) ? va : -Infinity;
      const nb = Number.isFinite(vb) ? vb : -Infinity;
      return na - nb;
    });
    return dir === 'desc' ? out.reverse() : out;
  };

  // rozsahy pro datové pruhy a barevné škály (jen řádky 1. úrovně)
  const ranges = {};
  for (const c of o.columns) {
    if (!c.bar && !c.heat) continue;
    const vals = o.rows.map((r) => r.values[c.key]).filter((v) => Number.isFinite(v));
    ranges[c.key] = { min: Math.min(0, ...vals), max: Math.max(...vals.map(Math.abs), 1e-9) };
  }

  const cell = (c, row, level) => {
    const v = row.values[c.key];
    const td = el('td', { class: `pt-num${c.align === 'left' ? ' is-left' : ''}` });
    const textValue = v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v)) ? '—' : c.format ? c.format(v, row) : String(v);
    const tone = c.tone && Number.isFinite(v) ? c.tone(v, row) : null;
    const ic = c.icon && Number.isFinite(v) ? c.icon(v, row) : null;
    if (ic) td.append(el('span', { class: `pt-icon is-${tone || 'neutral'}`, 'aria-hidden': 'true' }, ICON[ic] || ''));
    td.append(el('span', { class: tone ? `is-${tone}` : '' }, textValue));
    if (c.bar && Number.isFinite(v) && level === 0) {
      const r = ranges[c.key];
      const w = Math.max(0, Math.min(100, (Math.abs(v) / r.max) * 100));
      const color = v < 0 ? ctx.theme.bad : c.barColor || ctx.theme.primary;
      td.classList.add('has-bar');
      td.style.setProperty('--bar', `${w.toFixed(1)}%`);
      td.style.setProperty('--bar-c', mix(ctx.theme.ui.surface, color, 0.32));
    }
    if (c.heat && Number.isFinite(v)) {
      const r = ranges[c.key];
      const k = r.max - r.min ? (v - r.min) / (r.max - r.min) : 0;
      const bg = mix(ctx.theme.ui.surface, c.heatColor || ctx.theme.primary, 0.08 + 0.72 * Math.max(0, Math.min(1, k)));
      td.style.background = bg;
      td.style.color = bestInk(bg, '#252423', ctx.theme.mode === 'dark' ? '#ebe9e6' : '#ffffff');
    }
    return td;
  };

  const tbody = el('tbody');
  const addRow = (row, level) => {
    const hasKids = Array.isArray(row.children) && row.children.length > 0;
    const open = hasKids && store.expanded.has(row.key);
    const tr = el('tr', { class: `pt-row lvl-${level}${level === 0 && sel !== null ? (row.key === sel ? ' is-sel' : ' is-dim') : ''}` });
    const th = el('th', { scope: 'row', class: 'pt-head' });
    th.style.setProperty('--lvl', String(level));
    if (hasKids) {
      const exp = el('button', { type: 'button', class: 'pt-exp', 'aria-expanded': String(open), 'aria-label': `${open ? t.collapse : t.expand}: ${L(row.label)}`, 'data-fk': `${ctx.id}-exp-${row.key}` }, open ? '−' : '+');
      exp.addEventListener('click', (e) => {
        e.stopPropagation();
        if (store.expanded.has(row.key)) store.expanded.delete(row.key);
        else store.expanded.add(row.key);
        ctx.rerender();
      });
      th.append(exp);
    } else if (o.rows.some((r) => r.children && r.children.length)) th.append(el('span', { class: 'pt-exp-sp', 'aria-hidden': 'true' }));
    if (level === 0 && o.field) {
      const b = el('button', { type: 'button', class: 'pt-name', 'aria-pressed': String(row.key === sel), 'data-fk': `${ctx.id}-row-${row.key}` }, L(row.label));
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        ctx.select(o.field, row.key);
      });
      th.append(b);
    } else th.append(el('span', { class: 'pt-name' }, L(row.label)));
    tr.append(th, ...o.columns.map((c) => cell(c, row, level)));
    tbody.append(tr);
    if (open) sortRows(row.children).forEach((child) => addRow(child, level + 1));
  };
  sortRows(o.rows).forEach((r) => addRow(r, 0));

  const headCell = (key, label, align) => {
    const th = el('th', { scope: 'col', class: align === 'left' || key === '__label' ? 'is-left' : '' });
    if (o.sortable === false) {
      th.append(L(label));
      return th;
    }
    const active = store.sort && store.sort.key === key;
    th.setAttribute('aria-sort', active ? (store.sort.dir === 'desc' ? 'descending' : 'ascending') : 'none');
    const b = el('button', { type: 'button', class: 'pt-sort', 'data-fk': `${ctx.id}-sort-${key}` }, L(label), el('span', { class: 'pt-sort-i', 'aria-hidden': 'true' }, active ? (store.sort.dir === 'desc' ? '↓' : '↑') : ''));
    b.addEventListener('click', () => {
      if (!store.sort || store.sort.key !== key) store.sort = { key, dir: key === '__label' ? 'asc' : 'desc' };
      else if (store.sort.dir === (key === '__label' ? 'asc' : 'desc')) store.sort = { key, dir: key === '__label' ? 'desc' : 'asc' };
      else store.sort = o.defaultSort || null;
      ctx.rerender();
    });
    th.append(b);
    return th;
  };

  const thead = el('thead', {}, el('tr', {}, headCell('__label', o.rowHeader || '', 'left'), ...o.columns.map((c) => headCell(c.key, c.label, c.align))));
  const table = el('table', { class: `pt${o.compact ? ' is-compact' : ''}` }, el('caption', { class: 'sr-only' }, L(o.caption || o.rowHeader || '')), thead, tbody);
  if (o.total) {
    const tr = el('tr', { class: 'pt-total' }, el('th', { scope: 'row', class: 'pt-head' }, L(o.total.label || t.total)));
    for (const c of o.columns) {
      const v = o.total.values[c.key];
      const tone = c.tone && Number.isFinite(v) ? c.tone(v, o.total) : null;
      tr.append(el('td', { class: 'pt-num' }, el('span', { class: tone ? `is-${tone}` : '' }, v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v)) ? '—' : c.format ? c.format(v, o.total) : String(v))));
    }
    table.append(el('tfoot', {}, tr));
  }
  const wrap = el('div', { class: 'pt-wrap' }, table);
  host.append(wrap);
  if (store.scroll) {
    wrap.scrollTop = store.scroll[0];
    wrap.scrollLeft = store.scroll[1];
  }
  wrap.addEventListener('scroll', () => {
    store.scroll = [wrap.scrollTop, wrap.scrollLeft];
  }, { passive: true });
}

/** Tabulková podoba matice pro „Zobrazit jako tabulku“. */
export function matrixTable(o) {
  const rows = [];
  const walk = (list, level) => {
    for (const r of list) {
      rows.push([`${'  '.repeat(level)}${L(r.label)}`, ...o.columns.map((c) => {
        const v = r.values[c.key];
        return v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v)) ? '—' : c.format ? c.format(v, r) : String(v);
      })]);
      if (r.children) walk(r.children, level + 1);
    }
  };
  walk(o.rows, 0);
  return { columns: [L(o.rowHeader || ''), ...o.columns.map((c) => L(c.label))], rows };
}
