// Galerie reportů: filtry, karty a detail v dialogu.
// Data se berou ze souboru data/reports.js (window.REPORTS).

import { qs, el, icon, observeReveal, reducedMotion } from './util.js';
import { L, ui, plural } from './i18n.js';
import { coverSVG } from './covers.js';

const HASH = '#r/';
// Interaktivní ukázky v assets/js/demo/ (pole "demo" v data/reports.js). Jiné hodnoty se ignorují.
const DEMOS = new Set(['sales', 'qlik', 'finance', 'platform', 'agent', 'aiready']);

function slug(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Povolí jen bezpečné odkazy: relativní cesty a http(s). */
function safeUrl(value, httpsOnly = false) {
  if (typeof value !== 'string') return '';
  const url = value.trim();
  if (!url) return '';
  if (/^https:\/\//i.test(url)) return url;
  if (httpsOnly) return '';
  if (/^http:\/\//i.test(url)) return url;
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//')) return '';
  return url;
}

const categoryKey = (category) => {
  if (!category) return '';
  if (typeof category === 'string') return category;
  return String(category.cs || category.en || '');
};

function normalize(list) {
  const used = new Set();
  return list
    .filter((r) => r && typeof r === 'object' && r.title)
    .map((r, i) => {
      const titleText = typeof r.title === 'string' ? r.title : r.title.cs || r.title.en || '';
      let id = slug(r.id || titleText) || `report-${i + 1}`;
      while (used.has(id)) id = `${id}-${i + 1}`;
      used.add(id);
      return {
        id,
        title: r.title,
        summary: r.summary || '',
        details: Array.isArray(r.details) ? r.details : r.details ? [r.details] : [],
        category: r.category || '',
        key: categoryKey(r.category),
        tools: Array.isArray(r.tools) ? r.tools.map(String) : [],
        year: r.year || '',
        image: safeUrl(r.image),
        embed: safeUrl(r.embed, true),
        link: safeUrl(r.link),
        featured: Boolean(r.featured),
        sample: Boolean(r.sample),
        cover: typeof r.cover === 'string' ? r.cover : '',
        metrics: Array.isArray(r.metrics) ? r.metrics.filter((m) => m && m.value) : [],
        demo: DEMOS.has(r.demo) ? r.demo : '',
      };
    });
}

function coverNode(report) {
  const holder = document.createElement('div');
  holder.innerHTML = coverSVG(report.id, report.cover);
  return holder.firstElementChild;
}

function thumb(report, alt = '') {
  if (!report.image) return coverNode(report);
  const img = el('img', { src: report.image, alt, loading: 'lazy', decoding: 'async' });
  img.addEventListener('error', () => img.replaceWith(coverNode(report)), { once: true });
  return img;
}

export function initGallery() {
  const grid = qs('#reportGrid');
  const filters = qs('#reportFilters');
  const stats = qs('#reportStats');
  const dialog = qs('#reportDialog');
  if (!grid || !filters || !dialog) return;

  const data = window.REPORTS;
  if (!Array.isArray(data)) {
    const showError = () => {
      const u = ui();
      grid.replaceChildren(el('div', { class: 'state', role: 'alert' }, el('strong', {}, u.loadError), u.loadErrorHint));
    };
    showError();
    document.addEventListener('langchange', showError);
    return;
  }

  const reports = normalize(data);
  let active = 'all';
  let firstRender = true;
  let openId = null;
  let returnFocus = null;
  let unmountDemo = null;
  let demoToken = 0;

  function stopDemo() {
    demoToken++;
    if (unmountDemo) {
      try {
        unmountDemo();
      } catch (e) {
        /* ukázka se už odpojila */
      }
      unmountDemo = null;
    }
  }

  function loadDemo(report, host) {
    const token = ++demoToken;
    const u = ui();
    import(`./demo/${report.demo}.js`)
      .then((mod) => {
        if (token !== demoToken || !host.isConnected) return;
        host.removeAttribute('aria-busy');
        host.replaceChildren();
        unmountDemo = mod.mount(host);
      })
      .catch(() => {
        if (token !== demoToken) return;
        host.removeAttribute('aria-busy');
        host.replaceChildren(el('div', { class: 'state', role: 'alert' }, el('strong', {}, u.demoError), u.demoErrorHint));
      });
  }

  /* ---------- statistiky a filtry ---------- */
  function renderStats() {
    if (!stats) return;
    const u = ui();
    const areas = new Set(reports.map((r) => r.key).filter(Boolean)).size;
    const tools = new Set(reports.flatMap((r) => r.tools)).size;
    const part = (n, forms) => [el('b', {}, String(n)), ` ${plural(n, forms)}`];
    stats.replaceChildren(...part(reports.length, u.nReports), '  ·  ', ...part(areas, u.nAreas), '  ·  ', ...part(tools, u.nTools));
  }

  function renderFilters() {
    const u = ui();
    const cats = [];
    for (const r of reports) {
      if (r.key && !cats.some((c) => c.key === r.key)) cats.push({ key: r.key, label: L(r.category) });
    }
    if (cats.length < 2) {
      filters.replaceChildren();
      filters.hidden = true;
      return;
    }
    filters.hidden = false;
    const button = (key, label, count) => {
      const b = el('button', { type: 'button', class: 'chip-btn', 'aria-pressed': String(active === key), 'data-key': key }, label, el('span', { class: 'count' }, String(count)));
      b.addEventListener('click', () => {
        if (active === key) return;
        active = key;
        filters.querySelectorAll('.chip-btn').forEach((x) => x.setAttribute('aria-pressed', String(x.getAttribute('data-key') === key)));
        renderGrid(true);
      });
      return b;
    };
    filters.replaceChildren(
      button('all', u.all, reports.length),
      ...cats.map((c) => button(c.key, c.label, reports.filter((r) => r.key === c.key).length))
    );
  }

  /* ---------- karty ---------- */
  function card(report, featured) {
    const u = ui();
    const a = el('a', { class: `rcard spot${featured ? ' is-featured' : ''}`, href: HASH + report.id });
    const media = el('div', { class: 'rcard-media' }, thumb(report));
    const badges = el('div', { class: 'rcard-badges' });
    badges.append(report.category ? el('span', { class: 'tag' }, L(report.category)) : el('span'));
    if (report.demo) badges.append(el('span', { class: 'tag tag-sample is-live' }, report.sample ? `${u.sample} · ${u.interactive}` : u.interactive));
    else if (report.sample) badges.append(el('span', { class: 'tag tag-sample' }, u.sample));
    media.append(badges);

    const meta = [report.year, report.tools.slice(0, 3).join(' · ')].filter(Boolean).join('  /  ');
    const body = el(
      'div',
      { class: 'rcard-body' },
      meta ? el('p', { class: 'rcard-meta' }, meta) : null,
      el('h3', { class: 'rcard-title' }, L(report.title)),
      report.summary ? el('p', { class: 'rcard-summary' }, L(report.summary)) : null,
      featured && report.details.length
        ? el('ul', { class: 'rcard-points' }, ...report.details.slice(0, 3).map((d) => el('li', {}, L(d))))
        : null,
      el('span', { class: 'rcard-cta' }, report.demo ? u.tryIt : u.details, icon('arrow-right'))
    );
    a.append(media, body);
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      open(report.id, a);
    });
    return a;
  }

  function renderGrid(animate = false) {
    const u = ui();
    if (!reports.length) {
      grid.replaceChildren(el('div', { class: 'state' }, el('strong', {}, u.empty), u.emptyHint));
      return;
    }
    const list = active === 'all' ? reports : reports.filter((r) => r.key === active);
    let featuredUsed = active !== 'all' || list.length < 3;
    const cards = list.map((r) => {
      const featured = !featuredUsed && r.featured;
      if (featured) featuredUsed = true;
      return card(r, featured);
    });
    grid.replaceChildren(...cards);
    if (firstRender) {
      firstRender = false;
      cards.forEach((c, i) => {
        c.classList.add('reveal');
        c.style.setProperty('--d', `${(i % 3) * 90}ms`);
      });
      observeReveal(cards);
    } else if (animate && !reducedMotion()) {
      cards.forEach((c, i) => {
        c.classList.add('is-entering');
        c.style.setProperty('--i', String(i));
      });
    }
  }

  /* ---------- detail reportu ---------- */
  function buildDialog(report) {
    const u = ui();
    stopDemo();
    dialog.classList.toggle('has-app', Boolean(report.demo));
    const closeBtn = el('button', { type: 'button', class: 'icon-btn', 'aria-label': u.close, title: u.close }, icon('close'));
    closeBtn.addEventListener('click', close);

    const tags = el(
      'div',
      { class: 'rd-tags' },
      report.category ? el('span', { class: 'tag' }, L(report.category)) : null,
      report.sample ? el('span', { class: `tag tag-sample${report.demo ? ' is-live' : ''}` }, report.demo ? `${u.sample} · ${u.interactive}` : u.sample) : null,
      report.year ? el('span', { class: 'rd-year' }, String(report.year)) : null
    );

    let media = el('div', { class: 'rd-media' });
    if (report.demo) {
      const appHost = el('div', { class: 'rd-app', 'aria-busy': 'true' }, el('div', { class: 'rd-app-loading' }, el('span', { class: 'rd-spinner', 'aria-hidden': 'true' }), u.demoLoading));
      media = el('div', { class: 'rd-live' }, el('p', { class: 'rd-live-hint' }, el('span', { class: 'rd-live-dot', 'aria-hidden': 'true' }), u.demoHint), appHost);
      loadDemo(report, appHost);
    } else if (report.embed) {
      media.append(el('iframe', { src: report.embed, title: L(report.title), loading: 'lazy', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' }));
    } else {
      if (!report.image) media.classList.add('is-cover');
      media.append(thumb(report, L(report.title)));
    }

    const details = report.details.map(L).filter(Boolean);
    const main = el('section', { class: 'rd-main' });
    if (details.length) {
      main.append(el('h4', { class: 'rd-h' }, u.highlights), el('ul', { class: 'rd-list' }, ...details.map((d) => el('li', {}, d))));
    }

    const side = el('aside', { class: 'rd-side' });
    if (report.metrics.length) {
      side.append(
        el('h4', { class: 'rd-h' }, u.impact),
        el('div', { class: 'rd-metrics' }, ...report.metrics.slice(0, 4).map((m) =>
          el('div', { class: 'metric' }, el('p', { class: 'metric-value' }, L(m.value)), el('p', { class: 'metric-label' }, L(m.label)))
        ))
      );
    }
    if (report.tools.length) {
      side.append(el('h4', { class: 'rd-h' }, u.tools), el('ul', { class: 'chips' }, ...report.tools.map((t) => el('li', {}, t))));
    }
    const actions = el('div', { class: 'rd-actions' });
    if (report.link) {
      actions.append(el('a', { class: 'btn btn-primary', href: report.link, target: '_blank', rel: 'noopener' }, u.openReport, icon('arrow-up-right', 'i-out')));
    }
    if (report.embed) {
      actions.append(el('a', { class: 'btn btn-ghost', href: report.embed, target: '_blank', rel: 'noopener' }, u.openFull, icon('arrow-up-right', 'i-out')));
    }
    if (actions.children.length) side.append(actions);
    if (report.sample) side.append(el('p', { class: 'rd-note' }, u.sampleNote));

    const scroll = el(
      'div',
      { class: 'rd-scroll' },
      el('h3', { class: 'rd-title', id: 'rdTitle' }, L(report.title)),
      report.summary ? el('p', { class: 'rd-summary' }, L(report.summary)) : null,
      media,
      el('div', { class: 'rd-grid' }, main, side)
    );
    dialog.replaceChildren(el('div', { class: 'rd-head' }, tags, closeBtn), scroll);
  }

  function open(id, trigger) {
    const report = reports.find((r) => r.id === id);
    if (!report) return;
    cancelClose(); // rychlé znovuotevření během zavírací animace
    returnFocus = trigger || document.activeElement;
    openId = id;
    buildDialog(report);
    if (!dialog.open) {
      dialog.showModal();
      document.documentElement.classList.add('dialog-open');
    }
    const scroller = qs('.rd-scroll', dialog);
    if (scroller) scroller.scrollTop = 0;
    if (location.hash !== HASH + id) history.replaceState(null, '', HASH + id);
  }

  // Zavírání s animací: časovač je pojistka, kdyby animationend nepřišel.
  // Obojí se ruší, jinak by starý časovač zavřel nově otevřený dialog.
  let closeTimer = 0;
  function onCloseEnd(e) {
    if (e.target === dialog) finishClose();
  }
  function cancelClose() {
    clearTimeout(closeTimer);
    dialog.removeEventListener('animationend', onCloseEnd);
    dialog.classList.remove('is-closing');
  }
  function finishClose() {
    cancelClose();
    if (dialog.open) dialog.close();
  }

  function close() {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    if (reducedMotion()) {
      finishClose();
      return;
    }
    dialog.classList.add('is-closing');
    dialog.addEventListener('animationend', onCloseEnd);
    closeTimer = setTimeout(finishClose, 320);
  }

  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });
  // Událost close přichází až po chvíli (v Chromiu i ~150 ms po dialog.close()). Když se mezitím
  // otevřel další report, úklid by ho vymazal – proto se při otevřeném dialogu nic neuklízí.
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    const closedId = openId;
    document.documentElement.classList.remove('dialog-open');
    openId = null;
    stopDemo();
    dialog.classList.remove('has-app');
    dialog.replaceChildren();
    // adresu vrátí jen tehdy, když pořád ukazuje na zavřený report (jinak už vede na další)
    if (closedId && decodeURIComponent(location.hash) === HASH + closedId) {
      history.replaceState(null, '', `${location.pathname}${location.search}#reporty`);
    }
    if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
  });

  function fromHash() {
    const hash = decodeURIComponent(location.hash || '');
    if (hash.startsWith(HASH)) {
      const id = hash.slice(HASH.length);
      if (id !== openId || !dialog.open) open(id);
    } else if (dialog.open) {
      close();
    }
  }

  renderStats();
  renderFilters();
  renderGrid();
  window.addEventListener('hashchange', fromHash);
  fromHash();

  document.addEventListener('langchange', () => {
    renderStats();
    renderFilters();
    renderGrid();
    if (openId) {
      const report = reports.find((r) => r.id === openId);
      if (report) buildDialog(report);
    }
  });
}
