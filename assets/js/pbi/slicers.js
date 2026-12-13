// Slicery (rozbalovací seznam, dlaždice, seznam, rozsah, Qlik list box) a karty panelu Filtry.

import { el } from '../util.js';
import { L } from './core.js';
import { pIcon } from './icons.js';

export function valueLabel(engine, field, value) {
  const f = engine.fieldDefs[field] || {};
  if (f.format) return L(f.format(value));
  if (f.labels && f.labels[value] !== undefined) return L(f.labels[value]);
  return String(value);
}

export const fieldLabel = (engine, field) => L((engine.fieldDefs[field] || {}).label || field);

/** Krátký popis filtru: „je Vše“, „je Praha“, „je Praha, Brno +2“. */
export function filterSummary(engine, field, page, t) {
  const f = engine.getFilter(field, page);
  if (f && f.range) {
    const fmt = (engine.fieldDefs[field] || {}).format || ((v) => String(v));
    return `${t.is} ${L(fmt(f.range[0]))} – ${L(fmt(f.range[1]))}`;
  }
  if (!f || !f.values || !f.values.size) return `${t.is} ${t.all}`;
  const labels = [...f.values].map((v) => valueLabel(engine, field, v));
  const head = labels.slice(0, 2).join(', ');
  return `${t.is} ${head}${labels.length > 2 ? ` +${labels.length - 2}` : ''}`;
}

function availableValues(engine, field, table) {
  if (!table || !engine.tables[table] || !engine.tables[table].fields.has(field)) return null;
  const rows = engine.rows(table, { ignore: [field], noSelection: true });
  return new Set(rows.map((r) => r[field]));
}

/**
 * Seznam hodnot se zaškrtávátky (v rozbalovacím slicerech, slicerech typu „list“ i v panelu Filtry).
 * opts: { field, page, multi, search, store, table, fk, label }
 */
export function valueList(container, opts, ctx) {
  const { engine, t } = ctx;
  const { field, page = null, multi = true, store, fk } = opts;
  const values = engine.fieldValues(field);
  const filter = engine.getFilter(field, page);
  const selected = filter && filter.values ? filter.values : new Set();
  const available = availableValues(engine, field, opts.table || ctx.mainTable);
  const showSearch = opts.search ?? values.length > 8;
  const query = (store.q || '').trim().toLocaleLowerCase();

  if (showSearch) {
    const input = el('input', { type: 'search', class: 'ps-search', placeholder: t.search, 'aria-label': `${t.search}: ${fieldLabel(engine, field)}`, 'data-fk': `${fk}-q`, value: store.q || '' });
    input.addEventListener('input', () => {
      store.q = input.value;
      ctx.refreshList();
    });
    container.append(el('div', { class: 'ps-search-wrap' }, pIcon('search'), input));
  }

  const list = el('div', { class: 'ps-list', role: 'group', 'aria-label': fieldLabel(engine, field) });
  if (multi && !query) {
    const allOn = selected.size === 0;
    const b = el('button', { type: 'button', role: 'checkbox', 'aria-checked': String(allOn), class: 'ps-item is-all', 'data-fk': `${fk}-all` }, el('span', { class: 'ps-box', 'aria-hidden': 'true' }, allOn ? pIcon('check') : null), t.selectAll);
    b.addEventListener('click', () => {
      if (!allOn) engine.setValues(field, null, { page });
    });
    list.append(b);
  }
  let shown = 0;
  for (const value of values) {
    const label = valueLabel(engine, field, value);
    if (query && !label.toLocaleLowerCase().includes(query)) continue;
    shown++;
    const on = selected.has(value);
    const empty = available && !available.has(value);
    const b = el(
      'button',
      { type: 'button', role: multi ? 'checkbox' : 'radio', 'aria-checked': String(on), class: `ps-item${empty ? ' is-empty' : ''}`, 'data-fk': `${fk}-${value}` },
      el('span', { class: `ps-box${multi ? '' : ' is-radio'}`, 'aria-hidden': 'true' }, on ? pIcon('check') : null),
      el('span', { class: 'ps-item-t' }, label)
    );
    b.addEventListener('click', () => {
      if (!multi && opts.force && on) return;
      engine.toggleValue(field, value, { page, multi });
    });
    list.append(b);
  }
  if (!shown) list.append(el('p', { class: 'ps-none' }, t.noMatch));
  container.append(list);
}

function head(engine, v, page, ctx, active) {
  const label = L(v.title) || fieldLabel(engine, v.field);
  const h = el('div', { class: 'ps-head' }, el('span', { class: 'ps-title' }, label));
  if (active && !v.force) {
    const erase = el('button', { type: 'button', class: 'ps-erase', 'aria-label': `${ctx.t.clearSel}: ${label}`, title: ctx.t.clearSel, 'data-fk': `${v.id}-erase` }, pIcon('eraser'));
    erase.addEventListener('click', () => {
      if (v.style === 'range') engine.setRange(v.field, null, { page });
      else engine.setValues(v.field, null, { page });
    });
    h.append(erase);
  }
  return h;
}

/** Slicer jako vizuál na plátně. */
export function slicer(host, v, ctx) {
  const { engine, t } = ctx;
  const field = v.field;
  const page = v.scope === 'page' ? engine.page : null;
  const filter = engine.getFilter(field, page);
  const selected = filter && filter.values ? filter.values : new Set();
  const multi = v.multi !== false;
  const style = v.style || 'dropdown';
  host.classList.add('ps', `ps-s-${style}`);
  const fk = v.id;

  if (style === 'range') {
    host.append(head(engine, v, page, ctx, Boolean(filter && filter.range)));
    rangeSlicer(host, v, ctx, page);
    return;
  }

  if (style === 'listbox') {
    host.append(head(engine, v, page, ctx, selected.size > 0));
    listbox(host, v, ctx, page);
    return;
  }

  host.append(head(engine, v, page, ctx, selected.size > 0));

  if (style === 'tiles') {
    const available = availableValues(engine, field, v.table || ctx.mainTable);
    const row = el('div', { class: 'ps-tiles', role: 'group', 'aria-label': L(v.title) || fieldLabel(engine, field) });
    for (const value of engine.fieldValues(field)) {
      const on = selected.has(value);
      const b = el('button', { type: 'button', class: `ps-tile${available && !available.has(value) ? ' is-empty' : ''}`, 'aria-pressed': String(on), 'data-fk': `${fk}-${value}` }, valueLabel(engine, field, value));
      b.addEventListener('click', () => {
        if (!multi && v.force && on) return;
        engine.toggleValue(field, value, { page, multi });
      });
      row.append(b);
    }
    host.append(row);
    return;
  }

  if (style === 'list') {
    const store = ctx.store;
    const box = el('div', { class: 'ps-inline' });
    valueList(box, { field, page, multi, force: v.force, search: v.search, store, table: v.table, fk }, { ...ctx, refreshList: ctx.rerender });
    host.append(box);
    return;
  }

  // rozbalovací seznam
  const summary = selected.size === 0 ? t.all : selected.size === 1 ? valueLabel(engine, field, [...selected][0]) : t.multiple;
  const open = ctx.popover.isOpen(v.id);
  const btn = el(
    'button',
    { type: 'button', class: `ps-dd${selected.size ? ' is-set' : ''}`, 'aria-haspopup': 'true', 'aria-expanded': String(open), 'data-fk': `${fk}-dd`, 'aria-label': `${L(v.title) || fieldLabel(engine, field)}: ${summary}` },
    el('span', { class: 'ps-dd-t' }, summary),
    pIcon('chevron-down')
  );
  btn.addEventListener('click', () => {
    const store = ctx.store;
    ctx.popover.toggle(v.id, btn, (box, refresh) => {
      box.classList.add('ps-pop');
      valueList(box, { field, page, multi, force: v.force, search: v.search, store, table: v.table, fk: `${fk}-p` }, { ...ctx, refreshList: refresh });
    });
  });
  host.append(btn);
}

/* ---------- rozsah (dvojitý posuvník) ---------- */

function rangeSlicer(host, v, ctx, page) {
  const { engine } = ctx;
  const field = v.field;
  const cur = engine.getFilter(field, page);
  const lo0 = v.min;
  const hi0 = v.max;
  const [lo, hi] = cur && cur.range ? cur.range : [lo0, hi0];
  const fmt = v.format || ((x) => String(x));
  const step = v.step || 1;
  const id = `${v.id}`;
  const out = el('div', { class: 'ps-range-vals' });
  const a = el('input', { type: 'range', min: lo0, max: hi0, step, value: lo, 'aria-label': `${ctx.t.from}`, 'data-fk': `${id}-a` });
  const b = el('input', { type: 'range', min: lo0, max: hi0, step, value: hi, 'aria-label': `${ctx.t.to}`, 'data-fk': `${id}-b` });
  const track = el('div', { class: 'ps-range' }, el('span', { class: 'ps-range-fill' }), a, b);
  const paint = () => {
    const x = Number(a.value);
    const y = Number(b.value);
    const l = Math.min(x, y);
    const r = Math.max(x, y);
    const p = (n) => ((n - lo0) / (hi0 - lo0 || 1)) * 100;
    track.style.setProperty('--a', `${p(l)}%`);
    track.style.setProperty('--b', `${p(r)}%`);
    out.replaceChildren(el('span', {}, L(fmt(l))), el('span', {}, L(fmt(r))));
  };
  const commit = () => {
    const x = Number(a.value);
    const y = Number(b.value);
    const l = Math.min(x, y);
    const r = Math.max(x, y);
    engine.setRange(field, l === lo0 && r === hi0 ? null : [l, r], { page });
  };
  for (const input of [a, b]) {
    input.addEventListener('input', paint);
    input.addEventListener('change', commit);
  }
  paint();
  host.append(track, out);
}

/* ---------- Qlik list box s asociativními stavy ---------- */

const STATE_ORDER = { selected: 0, selexcl: 0, possible: 1, alternative: 2, excluded: 3 };

function listbox(host, v, ctx, page) {
  const { engine, t } = ctx;
  const states = engine.states(v.field, v.table || ctx.mainTable);
  let values = engine.fieldValues(v.field).slice();
  if (v.sortByState !== false) values.sort((x, y) => STATE_ORDER[states.get(x)] - STATE_ORDER[states.get(y)]);
  const list = el('div', { class: 'ql-list', role: 'group', 'aria-label': L(v.title) || fieldLabel(engine, v.field) });
  for (const value of values) {
    const st = states.get(value);
    const b = el(
      'button',
      { type: 'button', class: `ql-item is-${st}`, 'aria-pressed': String(st === 'selected' || st === 'selexcl'), 'data-fk': `${v.id}-${value}`, title: t.states[st] },
      el('span', { class: 'ql-item-t' }, valueLabel(engine, v.field, value)),
      st === 'selected' ? pIcon('check', 'ql-check') : null
    );
    b.addEventListener('click', () => engine.toggleValue(v.field, value, { page, multi: true }));
    list.append(b);
  }
  host.append(list);
}

/* ---------- karta v panelu Filtry ---------- */

export function filterCard(spec, ctx) {
  const { engine, t } = ctx;
  const field = spec.field;
  const page = spec.page || null;
  const key = `${page || 'report'}:${field}`;
  const open = ctx.openCards.has(key);
  const f = engine.getFilter(field, page);
  const active = Boolean(f && ((f.values && f.values.size) || f.range));
  const label = L(spec.label) || fieldLabel(engine, field);
  const toggle = el(
    'button',
    { type: 'button', class: 'pf-toggle', 'aria-expanded': String(open), 'data-fk': `pf-${key}` },
    el('span', { class: 'pf-name' }, label),
    el('span', { class: 'pf-sum' }, filterSummary(engine, field, page, t)),
    pIcon(open ? 'chevron-up' : 'chevron-down', 'pf-chev')
  );
  toggle.addEventListener('click', () => {
    if (ctx.openCards.has(key)) ctx.openCards.delete(key);
    else ctx.openCards.add(key);
    ctx.renderPane();
  });
  const headRow = el('div', { class: 'pf-head' }, toggle);
  if (active) {
    const erase = el('button', { type: 'button', class: 'pf-erase', 'aria-label': `${t.clearFilter}: ${label}`, title: t.clearFilter, 'data-fk': `pf-${key}-erase` }, pIcon('eraser'));
    erase.addEventListener('click', () => {
      if (f.range) engine.setRange(field, null, { page });
      else engine.setValues(field, null, { page });
    });
    headRow.append(erase);
  }
  const cardEl = el('div', { class: `pf-card${open ? ' is-open' : ''}${active ? ' is-active' : ''}` }, headRow);
  if (open) {
    const body = el('div', { class: 'pf-body' }, el('p', { class: 'pf-type' }, t.basicFilter));
    const store = ctx.cardStore(key);
    valueList(body, { field, page, multi: true, search: spec.search, store, table: spec.table, fk: `pf-${key}` }, { ...ctx, refreshList: ctx.renderPane });
    cardEl.append(body);
  }
  return cardEl;
}
