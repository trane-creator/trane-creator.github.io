# Prohlížeč reportů ve stylu Power BI / Qlik

Statický prohlížeč interaktivních reportů pro portfolio. Bez knihoven a bez build kroku – ES moduly, SVG a CSS.
Každý report je **fiktivní firma** s vlastními barvami (bez log a bez jmen skutečných firem) a s daty
generovanými deterministicky v prohlížeči.

| Soubor | Co dělá |
|---|---|
| `viewer.js` | `mountViewer(host, def, { onClose })` – horní lišta, plátno 12 sloupců, záložky stránek, panel filtrů, panel „Jak je to postavené“, režim fokusu, tabulkový pohled, Esc. |
| `engine.js` | Tabulky, filtry (slicery, panel filtrů), křížový výběr mezi vizuály. |
| `charts.js` | Karta, spojnicový, sloupcový, pruhový, prstencový graf, kartogram krajů ČR, vodopád, budík, trychtýř, bodový graf, vlastní vizuál. |
| `tables.js` | Matice a tabulka (rozbalování, řazení, datové pruhy, ikony). |
| `slicers.js` | Slicery (dropdown, dlaždice, seznam, rozsah, Qlik listbox) a karty v panelu filtrů. |
| `about.js` | Bloky panelu „Jak je to postavené“ – text, diagram modelu, kód se zvýrazněním a živou hodnotou. |
| `core.js` | Formáty (Kč, %, p. b.), agregace, deterministický generátor náhody, barvy, měření textu. |
| `reports/<id>.js` | Jeden report = jeden soubor s `export default { … }`. |

Report se v galerii zapne dvěma řádky: `viewer: '<id>'` u položky v `data/reports.js` a `<id>` v množině
`VIEWERS` v `assets/js/gallery.js`. CSS prohlížeče (`assets/css/pbi.css`) se načítá až při otevření reportu.

## Definice reportu

```js
import { T, money, pct, group, sum, ratio, growth, random, jitter } from '../core.js';

export default {
  id: 'velmora',                       // = název souboru
  company: { name: 'Velmora Market', tag: T('Síť supermarketů', 'Supermarket chain') },
  title: T('Obchodní výkonnost', 'Sales performance'),
  asOf: '2026-11-30',                  // „Data k …“
  mainTable: 'sales',                  // tabulka pro šedé hodnoty bez dat ve slicerech
  skin: 'pbi',                         // 'pbi' (výchozí) | 'qlik'
  interaction: 'select',               // 'select' = křížové zvýraznění jako Power BI | 'filter' = klik filtruje (Qlik vždy)
  theme: { … },                        // viz Barvy
  fields: { … },                       // pole pro slicery, filtry a výběr
  defaults: { year: [2026] },          // výchozí filtry (tlačítko „Obnovit výchozí“ se vrací sem)
  filters: [{ field: 'category', label: T('Kategorie', 'Category') }],   // panel filtrů: celý report
  filtersNote: T('…', '…'),            // poznámka pod filtry (volitelně)
  tables: () => ({ sales: [...], plan: [...] }),   // funkce, volá se jednou
  pages: [ … ],
  about: [ … ],                        // záložky panelu „Jak je to postavené“
  panes: [ … ],                        // volitelně vlastní pravé panely (např. asistent)
  css: '.pv[data-report="x"] … { }',   // volitelně CSS jen pro tento report
};
```

Všechny texty pro uživatele jsou dvojjazyčné: `T('česky', 'English')`. Pole `L(x)` vrátí text v aktuálním jazyce.

### Tabulky a pole

- Řádky jsou obyčejné objekty, např. `{ year: 2026, month: 11, region: 'PHA', channel: 'ESHOP', rev: 123456 }`.
- **Filtr na pole se uplatní jen na tabulky, které to pole obsahují** (zjišťuje se z klíčů prvních 50 řádků).
  Tak se chovají vztahy v Power BI: tabulka plánu bez sloupce `channel` filtr kanálu nevidí.
- `fields.<pole> = { label: T(…), values: [...], format: (v) => 'popisek' }` – `values` určuje pořadí ve slicerech.
- Data generujte deterministicky: `const rnd = random(seed)`, `jitter(rnd, 0.03)` → číslo kolem 1 ± 3 %.
  Žádné `Math.random()`, žádné síťové požadavky.

### Stránky

```js
{ id: 'prehled', title: T('Přehled', 'Overview'), minRow: 60, maxRow: 128,
  filters: [{ field: 'nuts2', label: T(…) }],   // panel filtrů: jen tato stránka
  defaults: { … },                              // výchozí filtry stránky
  visuals: [ … ] }
```

Plátno má 12 sloupců. Výška řádku se dopočítá tak, aby stránka vyplnila obrazovku, ale zůstane mezi
`minRow` (výchozí 50 px) a `maxRow` (128 px). Pod šířkou plátna 720 px se vizuály skládají pod sebe
(2 sloupce; karty, slicery a budíky mají půl šířky).

### Vizuál

```js
{ id: 'c-rev', kind: 'card', title: T(…), subtitle: T(…),
  at: [x, y, w, h],          // sloupec 0–11, řádek, šířka ve sloupcích, výška v řádcích
  mh: 260,                   // výška v mobilním skládání (0 = podle obsahu); výchozí podle druhu
  order: 5,                  // pořadí v mobilním skládání (výchozí podle at)
  half: true,                // v mobilním skládání poloviční šířka
  switch: { label: T(…), default: 'plan', options: [{ id: 'plan', label: T(…) }, …] },  // přepínač míry
  data(q, h) { return { … } } }   // vrací volby pro daný druh (níže)
```

`data(q, h)` se volá při každé změně filtrů. Vrátí-li `{ empty: true, emptyText: T(…) }`, vizuál ukáže
prázdný stav. Vrácené `title` / `subtitle` přepíšou nadpis (např. podle přepínače).

`h = { theme, t, lang, engine, page, sw }` – `sw` je id zvolené možnosti přepínače.

**Dotaz `q`** (pro vizuál, který ho volá):

| Metoda | Vrací |
|---|---|
| `q.rows(table, { ignore: ['year'], only: [...], noSelection })` | řádky po všech filtrech a křížovém výběru jiného vizuálu. `ignore` vynechá filtry polí (např. pro loňský rok). |
| `q.all(table)` | všechny řádky bez filtrů |
| `q.values(field)` | `Set` vybraných hodnot pole, nebo `null` (= vše) |
| `q.range(field)` | `[min, max]` nebo `null` |
| `q.selected(field)` | hodnota vybraná kliknutím **v tomto vizuálu** (pro zvýraznění), jinak `null` |
| `q.selection()` | aktuální křížový výběr `{ source, field, value }` nebo `null` |
| `q.states(field, table)` | Qlik stavy hodnot: `selected / possible / alternative / excluded` |
| `q.page()` | id stránky |

Vizuál, ve kterém uživatel klikl, se svým výběrem nefiltruje – zvýrazní vybranou značku a ostatní ztlumí.

### Druhy vizuálů a jejich volby

Všechny grafy přijímají `field` (pole pro křížový výběr kliknutím), `format(v)` pro hodnoty a `label` pro čtečky.

| `kind` | Volby `o` |
|---|---|
| `card` | `{ label, value: 'text', delta: { text, dir: 'up'\|'down'\|'flat', good: bool\|null, note }, sub, spark: { values, color }, progress: { value, target, max } }` |
| `line` | `{ x: [{ key, label, long }], series: [{ name, values, color, dash: 'dash'\|'dot', area, width }], format, axis(v, step), min0: true, minSpan, tipFoot(i) }` – `null` v hodnotách přeruší čáru |
| `column` | `{ x: [{ key, label, long }], series: [{ name, values, color }], stacked, labels, format, axis, tipFoot(i) }` |
| `bar` | `{ items: [{ key, label, value, color, target, tip }], diverging, colors: { pos, neg }, max, valueLabel, targetLabel }` – vodorovné pruhy, při mnoha položkách se posouvá |
| `donut` | `{ items: [{ key, label, value, color }], center: { value, label }, valueLabel }` |
| `map` | kartogram 14 krajů ČR: `{ values: { PHA: 1.02, … }, names, format, short, valueLabel, color, diverging: { mid, pos, neg }, tipExtra(id) }` – kódy krajů `PHA STC JHC PLK KVK ULK LBK HKK PAK VYS JHM OLK ZLK MSK` |
| `waterfall` | `{ steps: [{ key, label, value, total }], format, deltaFormat, axis, colors: { up, down, total }, totalLabel, deltaLabel, zeroBased }` |
| `gauge` | `{ value, min, max, target, format, label, color, valueLabel, targetLabel }` |
| `funnel` | `{ items: [{ key, label, value, color }], color, valueLabel }` |
| `scatter` | `{ points: [{ key, label, short, x, y, size, color }], xFormat, yFormat, xAxis, yAxis, xLabel, yLabel, refX, refY, sizeLabel, sizeFormat, labels }` |
| `matrix`, `table` | `{ rowHeader, columns: [{ key, label, format(v,row), bar, heat, tone(v,row) → 'good'\|'bad'\|null, icon(v,row) → 'up'\|'down'\|'flat', align }], rows: [{ key, label, values, children }], total: { label, values }, defaultSort: { key, dir }, expanded: [keys], compact }` |
| `text` | `{ paragraphs: [[ 'text', T(…), { b: 'tučně' }, { good: '+5 %' }, { bad: '−3 %' } ], …] }` – generované shrnutí |
| `slicer` | bez `data`; `{ field, style: 'dropdown'\|'tiles'\|'list'\|'range'\|'listbox', multi: false, force: true, search: true, scope: 'page', table, min, max, step, format }` |
| `custom` | `{ render(host, ctx) }` – vlastní SVG/HTML; `ctx.theme`, `ctx.tip.show(e, { title, rows })`, `ctx.select(field, key)` |

Tabulkový pohled („Zobrazit jako tabulku“) a fokus vznikají automaticky ze stejných voleb.

## Barvy (`theme`)

```js
theme: {
  primary: '#0f7b4f',      // hlavní barva značky: jedna řada = jedna barva
  accent: '#e8771a',
  canvas: '#edf2ee',       // pozadí plátna (světlé, s nádechem značky)
  header: { bg, fg, sub, accent },   // pás s názvem firmy nahoře na stránce
  data: [ … 6 barev … ],   // kategoriální paleta v pevném pořadí
  good: '#107c41', bad: '#c4314b',   // jen pro dobré/špatné (plnění, odchylky), nikdy jako „řada 4“
  py: '#9aa5a0',           // loňský rok (šedá)
  plan: '#3b3a39',         // plán (tmavá přerušovaná čára)
  dark: { data: [ … ] },   // volitelně: vlastní kroky pro tmavý režim (cokoli z klíčů výše)
}
```

### Světlý a tmavý režim

Report se řídí vzhledem webu (`html[data-theme]`); přepínač slunce/měsíc v liště reportu přepne celý web
(událost `themerequest`, web odpoví `themechange` a report se překreslí). Vizuály dostávají v `h.theme` / `ctx.theme`
vždy barvy **aktuálního** režimu – nikdy si je neukládejte do proměnné modulu.

- `theme.mode` je `'light'` nebo `'dark'`; `theme.ui` nese neutrální barvy pro vlastní SVG:
  `ink`, `ink2`, `ink3`, `label`, `grid`, `zero`, `ref`, `track`, `empty`, `muted`, `surface`.
- Tmavé kroky se odvozují v OKLCH (stejný odstín, světlost do pásma s kontrastem ≥ 3 : 1 vůči ploše).
  Kategoriální paletu ale zadejte ručně v `theme.dark.data` a ověřte ji proti tmavé ploše:
  `validate_palette.js "#…,#…" --mode dark --surface <plocha>` (plochu vrací `tint(primary, 0.255, 0.008)` z `core.js`).
- V CSS reportu (`css`) používejte proměnné místo barev: `--pv-ink*`, `--pv-surface`, `--pv-surface-2`, `--pv-line`,
  `--pv-tint`, `--pv-tint-2`, `--pv-tint-line`, `--pv-good-ink/-bg`, `--pv-bad-ink/-bg`, `--pv-warn-ink/-bg`,
  `--t-primary` a text na ní `--t-on-primary`. Tmavé hodnoty nastavuje `.pv.is-dark` v `pbi.css`.

Pravidla:

- Kategoriální paletu ověřte validátorem (skill dataviz): `node <dataviz>/scripts/validate_palette.js "#…,#…" --mode light`.
  FAIL opravte, WARN kontrastu vyžaduje viditelné popisky nebo tabulkový pohled.
- **Barva patří entitě, ne pořadí** – index barvy berte z číselníku, ne z pořadí po filtrování.
- Jedna řada = jedna barva; legenda až od dvou řad. Sekvenční škála = jeden odstín, divergentní = dva odstíny a šedý střed.
- Žádné dvě osy Y. Dvě míry v různém měřítku → dva grafy.

## Panel „Jak je to postavené“ (`about`)

```js
about: [{ id: 'model', title: T('Datový model', 'Data model'), blocks: [
  { p: T(…) }, { h: T(…) }, { ul: [T(…), …] }, { note: T(…) },
  { kv: [[T('Klíč'), T('Hodnota')], …] },
  { decisions: [{ q: T(…), a: T(…) }, …] },
  { model: { width: 780, boxW: 122, height: 400,
             tables: [{ id, name, kind: 'fact'|'dim', cols: [...], x: 0–100, y: 0–100 }],
             rels: [{ from, to, card: '1:*', virtual, both, label }] } },
  { code: { title, lang: 'dax'|'sql'|'m'|'python'|'json'|'kql'|'qlik', code: `…`,
            live: (engine) => 'hodnota z aktuálních filtrů', note: T(…) } },
  { custom: (host, ctx) => { … } },
] }]
```

`live` u kódu ukazuje hodnotu míry pro aktuální filtry (`engine.query('__about')` vrací stejný dotaz jako `q`).

## Vlastní pravý panel (`panes`)

```js
panes: [{ id: 'copilot', title: T('Asistent', 'Assistant'), short: T('Asistent'), icon: 'spark',
          render(host, ctx) { … } }]   // ctx = { engine, theme, t, lang, store, rerender, announce }
```

Tlačítko se objeví v horní liště; panel nahradí panel filtrů. `store` je trvalý objekt pro stav panelu,
`announce(text)` přečte text čtečkou obrazovky, `engine.setValues(field, [hodnoty])` nastaví filtr.

## Pomocné funkce (`core.js`)

`money(v, { unit, decimals, sign, currency })` → „145,9 mil. Kč“ / „CZK 145.9M“ · `pct(v, 1, { sign })` · `pp(v)` (p. b.) ·
`count(v)` · `axis(v, step)` (krátké popisky osy) · `axisPct` · `date(iso)` · `monthName(m, long)` ·
`sum(rows, key|fn)` · `group(rows, field|fn, [keys])` → `Map` součtů · `ratio` · `growth` · `clamp` ·
`random(seed)` · `jitter(rnd, a)` · `hash(text)` · `mix(a, b, t)` · `inkOn(hex)` · `textWidth` · `fitText`.

## Vývoj a kontrola

- Vývojová stránka **`/_pv.html?r=<id>`** načte report bez galerie (soubor se necommituje, je v `.git/info/exclude`).
- Kontrolní skript (Playwright) projde všechny stránky ve třech velikostech, panel „Jak je to postavené“ a anglickou verzi
  a vypíše chyby konzole, oříznuté nebo překrývající se popisky a přetečení. U natočených popisků os
  hlásí překryv falešně – rozhodne snímek.
