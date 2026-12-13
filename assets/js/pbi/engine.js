// Datový model reportu: tabulky, filtry (slicery a panel filtrů) a křížový výběr mezi vizuály.
//
// Filtrování funguje jako vztahy v Power BI: filtr na pole se uplatní jen na tabulky,
// které to pole obsahují. Tabulka plánu bez kanálu tedy filtr kanálu „nevidí“ –
// stejně jako fakt bez vztahu k dimenzi.

const keyOf = (field, page) => (page ? `page:${page}:${field}` : `report:${field}`);

export function createEngine(def) {
  const tables = {};
  for (const [name, rows] of Object.entries(def.tables())) {
    const fields = new Set();
    for (const r of rows.slice(0, 50)) Object.keys(r).forEach((k) => fields.add(k));
    tables[name] = { rows, fields };
  }
  const fieldDefs = def.fields || {};
  const pages = def.pages || [];

  let filters = new Map(); // klíč → { field, page, values: Set | null, range: [min, max] | null }
  let selection = null; // { source, field, value }
  let pageId = pages.length ? pages[0].id : '';
  const listeners = new Set();
  let cache = new Map();

  /* ---------- výchozí stav ---------- */

  function defaultFilters() {
    const out = new Map();
    const put = (field, value, page) => {
      if (value === null || value === undefined) return;
      const entry = { field, page: page || null, values: null, range: null };
      if (value && typeof value === 'object' && !Array.isArray(value) && 'range' in value) entry.range = value.range.slice();
      else entry.values = new Set(Array.isArray(value) ? value : [value]);
      out.set(keyOf(field, page), entry);
    };
    for (const [field, value] of Object.entries(def.defaults || {})) put(field, value, null);
    for (const p of pages) for (const [field, value] of Object.entries(p.defaults || {})) put(field, value, p.id);
    return out;
  }

  const signature = (map, sel) =>
    JSON.stringify([
      [...map.entries()]
        .map(([k, f]) => [k, f.values ? [...f.values].sort() : null, f.range])
        .sort((a, b) => (a[0] < b[0] ? -1 : 1)),
      sel ? [sel.source, sel.field, sel.value] : null,
    ]);
  const defaultSig = () => signature(defaultFilters(), null);

  filters = defaultFilters();

  function emit(reason) {
    cache = new Map();
    for (const fn of listeners) fn(reason);
  }

  /* ---------- domény polí ---------- */

  const domainCache = new Map();
  function fieldValues(field) {
    const d = fieldDefs[field];
    if (d && Array.isArray(d.values)) return d.values;
    if (domainCache.has(field)) return domainCache.get(field);
    const set = new Set();
    for (const t of Object.values(tables)) if (t.fields.has(field)) for (const r of t.rows) set.add(r[field]);
    const list = [...set].sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'cs')));
    domainCache.set(field, list);
    return list;
  }

  /* ---------- filtry ---------- */

  const active = () => [...filters.values()].filter((f) => !f.page || f.page === pageId);

  function getFilter(field, page = null) {
    return filters.get(keyOf(field, page)) || null;
  }

  /** Hodnoty, které pro pole na aktuální stránce zůstávají (průnik filtru stránky a všech stránek). */
  function valuesFor(field) {
    let out = null;
    for (const f of active()) {
      if (f.field !== field || !f.values) continue;
      out = out ? new Set([...out].filter((v) => f.values.has(v))) : new Set(f.values);
    }
    return out;
  }

  function rangeFor(field) {
    let out = null;
    for (const f of active()) {
      if (f.field !== field || !f.range) continue;
      out = out ? [Math.max(out[0], f.range[0]), Math.min(out[1], f.range[1])] : f.range.slice();
    }
    return out;
  }

  function setValues(field, values, { page = null, silent = false } = {}) {
    const key = keyOf(field, page);
    const list = values ? [...values] : [];
    if (!list.length) filters.delete(key);
    else filters.set(key, { field, page, values: new Set(list), range: null });
    if (selection && selection.field === field) selection = null;
    if (!silent) emit('filter');
  }

  function setRange(field, range, { page = null } = {}) {
    const key = keyOf(field, page);
    if (!range) filters.delete(key);
    else filters.set(key, { field, page, values: null, range: [Math.min(range[0], range[1]), Math.max(range[0], range[1])] });
    emit('filter');
  }

  /** Přepne jednu hodnotu ve filtru (vícenásobný výběr) nebo ji nastaví jako jedinou. */
  function toggleValue(field, value, { page = null, multi = true } = {}) {
    const current = getFilter(field, page);
    const set = new Set(current && current.values ? current.values : []);
    if (multi) {
      if (set.has(value)) set.delete(value);
      else set.add(value);
    } else if (set.size === 1 && set.has(value)) set.clear();
    else {
      set.clear();
      set.add(value);
    }
    setValues(field, set, { page });
  }

  function clearAll() {
    filters = new Map();
    selection = null;
    emit('filter');
  }

  function reset() {
    filters = defaultFilters();
    selection = null;
    emit('reset');
  }

  const isDefault = () => signature(filters, selection) === defaultSig();

  /* ---------- křížový výběr ---------- */

  function select(source, field, value) {
    if (selection && selection.source === source && selection.field === field && selection.value === value) selection = null;
    else selection = { source, field, value };
    emit('select');
  }

  function clearSelection() {
    if (!selection) return;
    selection = null;
    emit('select');
  }

  /* ---------- dotazy ---------- */

  /**
   * Řádky tabulky po uplatnění filtrů.
   * opts.ignore  pole, jejichž filtry se neuplatní (jako ALL / REMOVEFILTERS v DAX)
   * opts.only    uplatní jen filtry těchto polí (jako ALLEXCEPT)
   * opts.source  id vizuálu – jeho vlastní výběr ho nefiltruje (zvýrazní se jen vybraný prvek)
   * opts.noSelection  ignoruje křížový výběr úplně
   */
  function rows(table, opts = {}) {
    const t = tables[table];
    if (!t) throw new Error(`Neznámá tabulka: ${table}`);
    const ignore = opts.ignore || [];
    const only = opts.only || null;
    const useSel =
      selection &&
      !opts.noSelection &&
      selection.source !== opts.source &&
      !ignore.includes(selection.field) &&
      (!only || only.includes(selection.field)) &&
      t.fields.has(selection.field);
    const key = `${table}|${ignore.slice().sort().join(',')}|${only ? only.slice().sort().join(',') : '*'}|${useSel ? 1 : 0}`;
    if (cache.has(key)) return cache.get(key);

    const conds = [];
    for (const f of active()) {
      if (!t.fields.has(f.field) || ignore.includes(f.field) || (only && !only.includes(f.field))) continue;
      const field = f.field;
      if (f.values) {
        const set = f.values;
        conds.push((r) => set.has(r[field]));
      } else if (f.range) {
        const [lo, hi] = f.range;
        conds.push((r) => r[field] >= lo && r[field] <= hi);
      }
    }
    if (useSel) {
      const { field, value } = selection;
      conds.push((r) => r[field] === value);
    }
    const out = conds.length ? t.rows.filter((r) => conds.every((c) => c(r))) : t.rows;
    cache.set(key, out);
    return out;
  }

  /** Asociativní stavy hodnot pole jako v Qliku: selected | possible | alternative | excluded | selexcl. */
  function states(field, table) {
    const others = rows(table, { ignore: [field], noSelection: true });
    const possible = new Set(others.map((r) => r[field]));
    const sel = valuesFor(field);
    const out = new Map();
    for (const v of fieldValues(field)) {
      if (sel && sel.has(v)) out.set(v, possible.has(v) ? 'selected' : 'selexcl');
      else if (!possible.has(v)) out.set(v, 'excluded');
      else out.set(v, sel ? 'alternative' : 'possible');
    }
    return out;
  }

  /** Dotazovací objekt pro jeden vizuál (jeho vlastní výběr ho nefiltruje). */
  function query(source) {
    return {
      rows: (table, opts = {}) => rows(table, { ...opts, source }),
      all: (table) => tables[table].rows,
      values: valuesFor,
      range: rangeFor,
      domain: fieldValues,
      states,
      /** Hodnota vybraná přímo v tomto vizuálu (pro zvýraznění), jinak null. */
      selected: (field) => (selection && selection.source === source && (!field || selection.field === field) ? selection.value : null),
      selection: () => selection,
      page: () => pageId,
    };
  }

  return {
    def,
    tables,
    fieldDefs,
    fieldValues,
    getFilter,
    valuesFor,
    rangeFor,
    setValues,
    setRange,
    toggleValue,
    clearAll,
    reset,
    isDefault,
    select,
    clearSelection,
    selection: () => selection,
    rows,
    states,
    query,
    get page() {
      return pageId;
    },
    setPage(id) {
      if (id === pageId || !pages.some((p) => p.id === id)) return;
      pageId = id;
      selection = null;
      emit('page');
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
