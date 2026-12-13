// Galerie reportů: filtry, karty a detail v dialogu.
// Data se berou ze souboru data/reports.js (window.REPORTS).

import { qs, el, icon, observeReveal, reducedMotion } from './util.js';
import { L, ui, plural } from './i18n.js';
import { coverSVG } from './covers.js';

const HASH = '#r/';
// Reporty na celou obrazovku v assets/js/pbi/reports/ (pole "viewer" v data/reports.js). Jiné hodnoty se ignorují.
const VIEWERS = new Set(['velmora', 'kargova', 'wattena', 'tervina', 'kavelo', 'linkora']);
const HEX = /^#[0-9a-f]{6}$/i;

let cssPromise = null;
/** Styly prohlížeče reportů se načtou až při prvním otevření (nebo najetí na kartu). */
function viewerCss() {
  if (!cssPromise) {
    cssPromise = new Promise((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'assets/css/pbi.css';
      link.addEventListener('load', () => resolve(), { once: true });
      link.addEventListener('error', () => resolve(), { once: true });
      document.head.append(link);
    });
  }
  return cssPromise;
}

const loadViewer = (name) => Promise.all([viewerCss(), import('./pbi/viewer.js'), import(`./pbi/reports/${name}.js`)]);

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
        imageDark: safeUrl(r.imageDark),
        embed: safeUrl(r.embed, true),
        link: safeUrl(r.link),
        featured: Boolean(r.featured),
        sample: Boolean(r.sample),
        cover: typeof r.cover === 'string' ? r.cover : '',
        metrics: Array.isArray(r.metrics) ? r.metrics.filter((m) => m && m.value) : [],
        viewer: VIEWERS.has(r.viewer) ? r.viewer : '',
        brand: Array.isArray(r.brand) ? r.brand.filter((c) => typeof c === 'string' && HEX.test(c)).slice(0, 3) : [],
        company: r.company || '',
      };
    });
}

function coverNode(report) {
  const holder = document.createElement('div');
  holder.innerHTML = coverSVG(report.id, report.cover);
  const svg = holder.firstElementChild;
  // náhled v barvách firmy z reportu (pole "brand" v data/reports.js);
  // style.css z nich skládá --cyan/--violet/--gold a v tmavém režimu je zesvětlí
  report.brand.forEach((color, i) => svg.style.setProperty(`--b${i + 1}`, color));
  return svg;
}

const siteDark = () => document.documentElement.getAttribute('data-theme') === 'dark';

/** Náhled karty: obrázek (u reportu s variantou pro tmavý režim podle vzhledu webu), jinak grafický náhled. */
function thumb(report, alt = '') {
  if (!report.image) return coverNode(report);
  const img = el('img', { src: siteDark() && report.imageDark ? report.imageDark : report.image, alt, loading: 'lazy', decoding: 'async' });
  if (report.imageDark) {
    img.dataset.light = report.image;
    img.dataset.dark = report.imageDark;
  }
  img.addEventListener('error', () => img.replaceWith(coverNode(report)), { once: true });
  return img;
}

export function initGallery() {
  const grid = qs('#reportGrid');
  const filters = qs('#reportFilters');
  const stats = qs('#reportStats');
  const dialog = qs('#reportDialog');
  if (!grid || !filters || !dialog) return;

  // náhledy karet se přepnou se vzhledem webu
  document.addEventListener('themechange', () => {
    for (const img of document.querySelectorAll('img[data-dark]')) img.src = siteDark() ? img.dataset.dark : img.dataset.light;
  });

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
  let unmountViewer = null;
  let viewerToken = 0;
  let viewer = null;
  let openAnim = null;

  /** Odpojí běžící report (posluchače, observery) a zneplatní rozpracované načítání. */
  function stopViewer() {
    viewerToken++;
    if (unmountViewer) {
      try {
        unmountViewer();
      } catch (e) {
        /* report se už odpojil */
      }
      unmountViewer = null;
    }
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
    if (report.viewer) badges.append(el('span', { class: 'tag tag-sample is-live' }, report.sample ? `${u.sample} · ${u.interactive}` : u.interactive));
    else if (report.sample) badges.append(el('span', { class: 'tag tag-sample' }, u.sample));
    media.append(badges);

    const meta = [report.company || report.year, report.tools.slice(0, 3).join(' · ')].filter(Boolean).join('  /  ');
    const body = el(
      'div',
      { class: 'rcard-body' },
      meta ? el('p', { class: 'rcard-meta' }, meta) : null,
      el('h3', { class: 'rcard-title' }, L(report.title)),
      report.summary ? el('p', { class: 'rcard-summary' }, L(report.summary)) : null,
      featured && report.details.length
        ? el('ul', { class: 'rcard-points' }, ...report.details.slice(0, 3).map((d) => el('li', {}, L(d))))
        : null,
      el('span', { class: 'rcard-cta' }, report.viewer ? u.tryIt : u.details, icon('arrow-right'))
    );
    a.append(media, body);
    if (report.viewer) {
      // načte prohlížeč dopředu, aby se report otevřel okamžitě
      const warm = () => loadViewer(report.viewer).catch(() => {});
      a.addEventListener('pointerenter', warm, { once: true });
      a.addEventListener('focus', warm, { once: true });
      a.addEventListener('touchstart', warm, { once: true, passive: true });
    }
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

  /* ---------- report na celou obrazovku ---------- */
  function buildViewer(report) {
    const u = ui();
    stopViewer();

    dialog.classList.add('is-viewer');
    const closeBtn = el('button', { type: 'button', class: 'icon-btn pv-loading-x', 'aria-label': u.close, title: u.close }, icon('close'));
    closeBtn.addEventListener('click', close);
    const host = el('div', { class: 'pv-host', 'aria-busy': 'true' }, el('div', { class: 'pv-loading' }, el('span', { class: 'rd-spinner', 'aria-hidden': 'true' }), el('p', { id: 'rdTitle' }, u.demoLoading), closeBtn));
    dialog.replaceChildren(host);
    const token = ++viewerToken;
    loadViewer(report.viewer)
      .then(([, mod, rep]) => {
        if (token !== viewerToken || !host.isConnected) return;
        host.removeAttribute('aria-busy');
        viewer = mod.mountViewer(host, rep.default, { onClose: close });
        unmountViewer = () => {
          if (viewer) viewer.destroy();
          viewer = null;
        };
      })
      .catch((err) => {
        if (token !== viewerToken) return;
        console.error(err);
        host.removeAttribute('aria-busy');
        host.replaceChildren(el('div', { class: 'pv-loading' }, el('div', { class: 'state', role: 'alert' }, el('strong', {}, u.demoError), u.demoErrorHint), closeBtn));
      });
  }

  const cardFor = (id) => grid.querySelector(`a.rcard[href="${CSS.escape(HASH + id)}"]`);

  /** Výřez dialogu (clip-path) odpovídající kartě, nebo null, když karta není vidět. */
  function cardClip(id) {
    const card = cardFor(id);
    if (!card) return null;
    const r = card.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (!r.width || r.bottom < 0 || r.top > vh) return null;
    return `inset(${Math.max(0, r.top)}px ${Math.max(0, vw - r.right)}px ${Math.max(0, vh - r.bottom)}px ${Math.max(0, r.left)}px round 22px)`;
  }

  function animateViewerIn(id) {
    if (reducedMotion() || typeof dialog.animate !== 'function') return;
    const from = cardClip(id);
    openAnim = dialog.animate(
      [
        { clipPath: from || 'inset(14% 12% 14% 12% round 22px)', opacity: from ? 1 : 0 },
        { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 },
      ],
      { duration: from ? 560 : 380, easing: 'cubic-bezier(.2, .8, .2, 1)' }
    );
    openAnim.onfinish = () => {
      openAnim = null;
    };
  }

  function buildDialog(report) {
    const u = ui();
    stopViewer();
    dialog.classList.remove('is-viewer');
    const closeBtn = el('button', { type: 'button', class: 'icon-btn', 'aria-label': u.close, title: u.close }, icon('close'));
    closeBtn.addEventListener('click', close);

    const tags = el(
      'div',
      { class: 'rd-tags' },
      report.category ? el('span', { class: 'tag' }, L(report.category)) : null,
      report.sample ? el('span', { class: 'tag tag-sample' }, u.sample) : null,
      report.year ? el('span', { class: 'rd-year' }, String(report.year)) : null
    );

    const media = el('div', { class: 'rd-media' });
    if (report.embed) {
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
    returnFocus = trigger || cardFor(id) || document.activeElement;
    openId = id;
    if (report.viewer) buildViewer(report);
    else buildDialog(report);
    if (!dialog.open) {
      dialog.showModal();
      document.documentElement.classList.add('dialog-open');
      if (report.viewer) animateViewerIn(id);
    }
    const scroller = qs('.rd-scroll', dialog);
    if (scroller) scroller.scrollTop = 0;
    if (location.hash !== HASH + id) history.replaceState(null, '', HASH + id);
  }

  // Zavírání s animací: časovač je pojistka, kdyby animationend nepřišel.
  // Obojí se ruší, jinak by starý časovač zavřel nově otevřený dialog.
  let closeTimer = 0;
  let closeAnim = null;
  function onCloseEnd(e) {
    if (e.target === dialog) finishClose();
  }
  function cancelClose() {
    clearTimeout(closeTimer);
    dialog.removeEventListener('animationend', onCloseEnd);
    dialog.classList.remove('is-closing');
    if (closeAnim) {
      closeAnim.onfinish = null;
      closeAnim.cancel();
      closeAnim = null;
    }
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
    if (dialog.classList.contains('is-viewer') && typeof dialog.animate === 'function') {
      // report se „vrátí“ do své karty
      if (openAnim) {
        openAnim.cancel();
        openAnim = null;
      }
      const to = cardClip(openId);
      closeAnim = dialog.animate(
        [
          { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 },
          { clipPath: to || 'inset(14% 12% 14% 12% round 22px)', opacity: to ? 0.35 : 0 },
        ],
        { duration: to ? 440 : 300, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' }
      );
      closeAnim.onfinish = finishClose;
      closeTimer = setTimeout(finishClose, 700);
      return;
    }
    dialog.addEventListener('animationend', onCloseEnd);
    closeTimer = setTimeout(finishClose, 320);
  }

  // Esc nejdřív zavře vrstvu uvnitř reportu (seznam, panel, režim fokusu). Řeší se už na keydown:
  // zrušená událost keydown zabrání zavření dialogu (událost cancel prohlížeč někdy nedovolí zrušit).
  dialog.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !viewer || dialog.classList.contains('is-closing')) return;
    if (viewer.handleEscape()) {
      e.preventDefault();
      e.stopPropagation();
    }
  });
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
    stopViewer();
    dialog.classList.remove('is-viewer');
    dialog.replaceChildren();
    // adresu vrátí jen tehdy, když pořád ukazuje na zavřený report (jinak už vede na další)
    if (closedId && decodeURIComponent(location.hash) === HASH + closedId) {
      history.replaceState(null, '', `${location.pathname}${location.search}#reporty`);
    }
    // karta se mohla mezitím překreslit (např. po změně jazyka) – pak se fokus vrátí na její novou verzi
    const back = returnFocus && returnFocus.isConnected ? returnFocus : closedId ? cardFor(closedId) : null;
    if (back) back.focus({ preventScroll: true });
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
      // report na celou obrazovku si jazyk přepne sám (a zachová filtry)
      const report = reports.find((r) => r.id === openId);
      if (report && !report.viewer) buildDialog(report);
    }
  });
}
