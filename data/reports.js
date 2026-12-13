/* =====================================================================
   REPORTY V PORTFOLIU
   ---------------------------------------------------------------------
   Nový report přidáte takto:
   1) Zkopírujte celý blok { … } jednoho reportu (včetně čárky za ním).
   2) Vložte ho na začátek seznamu (hned pod řádek "window.REPORTS = [").
   3) Přepište hodnoty. Uložte (Commit changes). Za 1–2 minuty je to na webu.

   Pole (povinné je jen "title"):
     id        krátký název bez mezer a diakritiky, např. "prodeje-2026"
     title     název – { cs: "…", en: "…" } nebo jen "…" (pak stejný v obou jazycích)
     category  kategorie pro filtr, např. { cs: "Finance", en: "Finance" }
     year      rok, např. 2026
     tools     nástroje, např. ["Power BI", "DAX", "Power Query"]
     summary   krátký popis na kartu (1–2 věty)
     details   odrážky v detailu reportu: [ { cs: "…", en: "…" }, … ]
     metrics   max. 4 čísla „dopadu“: [ { value: "−70 %", label: { cs: "…", en: "…" } } ]
     image     náhled: cesta k obrázku, např. "assets/reports/prodeje.png"
               (bez obrázku se automaticky vykreslí grafický náhled)
     imageDark náhled pro tmavý režim webu (nepovinné; bez něj se použije image)
     cover     typ automatického náhledu: line | bars | matrix | segments | model | map | list | chat | flow
     embed     odkaz z Power BI „Publikovat na web“ (https://app.powerbi.com/view?r=…)
               POZOR: takový report vidí kdokoli na internetu – jen veřejná/anonymizovaná data!
     link      odkaz na PDF nebo jinou stránku s reportem
     featured  true = velká karta (použije se první taková)
     sample    true = ukázkový report se štítkem „Ukázka“ – u vlastních reportů smažte
     viewer    interaktivní report přes celou obrazovku ze složky assets/js/pbi/reports/:
               velmora | kargova | wattena | tervina | kavelo | linkora
               (u vlastních reportů vynechte – použije se obrázek, embed nebo odkaz;
               jak napsat nový, popisuje assets/js/pbi/README.md)
     company   název firmy na kartě (u ukázek fiktivní firma)
     brand     až 3 barvy firmy pro náhled karty, např. ["#0f6cbd", "#e8590c", "#2b8a3e"]

   Tip: text v uvozovkách nesmí obsahovat " (použijte „ “ nebo ').
   Za posledním polem i za posledním reportem čárka být může.
   ===================================================================== */

window.REPORTS = [
  {
    id: 'obchodni-vykonnost',
    title: { cs: 'Obchodní výkonnost 360°', en: 'Sales performance 360°' },
    category: { cs: 'Obchod', en: 'Sales' },
    year: 2026,
    tools: ['Power BI', 'DAX', 'Star schema', 'RLS'],
    summary: {
      cs: 'Síť supermarketů ve stylu Power BI: tři stránky, křížové filtrování, rozbalovací matice a mapa krajů. Pod kapotou hvězdicový model se třemi fakty a DAX míry včetně TREATAS.',
      en: 'A supermarket chain in Power BI style: three pages, cross-filtering, an expandable matrix and a region map. Under the hood: a star schema with three fact tables and DAX measures including TREATAS.',
    },
    details: [
      { cs: 'Klik na měsíc, region nebo kategorii přefiltruje ostatní vizuály', en: 'Click a month, region or category to cross-filter the other visuals' },
      { cs: 'Plán s jinou granularitou než prodeje – virtuální vazba přes TREATAS', en: 'A plan at a different grain than sales — a virtual relationship via TREATAS' },
      { cs: 'Time intelligence: meziroční srovnání nad vlastním kalendářem', en: 'Time intelligence: year-over-year over a custom calendar' },
      { cs: 'Záložka DAX ukazuje hodnotu každé míry podle aktuálních filtrů', en: 'The DAX tab shows each measure’s value for the current filters' },
    ],
    metrics: [
      { value: '3', label: { cs: 'faktové tabulky v jednom modelu', en: 'fact tables in one model' } },
      { value: '7', label: { cs: 'DAX měr s vysvětlením', en: 'DAX measures, explained' } },
    ],
    cover: 'line',
    featured: true,
    sample: true,
    viewer: 'velmora',
    image: 'assets/reports/velmora-light.webp',
    imageDark: 'assets/reports/velmora-dark.webp',
    company: 'Velmora Market',
    brand: ['#0f7b4f', '#e8771a', '#3d8fd1'],
  },
  {
    id: 'logistika-qlik',
    title: { cs: 'Spolehlivost dodávek v Qlik Sense', en: 'Delivery reliability in Qlik Sense' },
    category: { cs: 'Provoz', en: 'Operations' },
    year: 2026,
    tools: ['Qlik Sense', 'Set analysis', 'QVD', 'Load script'],
    summary: {
      cs: 'Asociativní analýza OTIF pro smluvní logistiku: výběry ukazují, co spolu souvisí a co je vyloučené. K tomu datový model a třívrstvý load skript s QVD.',
      en: 'Associative OTIF analysis for a contract logistics firm: selections show what is related and what is excluded. Plus the data model and a three-layer QVD load script.',
    },
    details: [
      { cs: 'Stavy výběru jako v Qliku: vybráno, možné, alternativní, vyloučené', en: 'Selection states as in Qlik: selected, possible, alternative, excluded' },
      { cs: 'Set analysis: KPI OTIF ignoruje výběr příčiny, trend ignoruje měsíc, loňsko přes Max(Year)-1', en: 'Set analysis: the OTIF KPI ignores the reason, the trend ignores the month, last year via Max(Year)-1' },
      { cs: 'Heatmapa sklad × měsíc odhalí přetížené Brno v říjnu a listopadu', en: 'A warehouse × month heatmap exposes overloaded Brno in October and November' },
      { cs: 'Load skript: vrstvy QVD, ApplyMap, inkrementální načítání a prevence syntetických klíčů', en: 'Load script: QVD layers, ApplyMap, incremental loads and avoiding synthetic keys' },
    ],
    metrics: [
      { value: '7', label: { cs: 'výrazů set analysis s živými hodnotami', en: 'set analysis expressions with live values' } },
      { value: '3', label: { cs: 'vrstvy QVD v load skriptu', en: 'QVD layers in the load script' } },
    ],
    cover: 'matrix',
    sample: true,
    viewer: 'kargova',
    image: 'assets/reports/kargova-light.webp',
    imageDark: 'assets/reports/kargova-dark.webp',
    company: 'Kargova Logistics',
    brand: ['#e8601a', '#2e86de', '#00a6a6'],
  },
  {
    id: 'plan-vs-skutecnost',
    title: { cs: 'Náklady: plán vs. skutečnost', en: 'Costs: plan vs actual' },
    category: { cs: 'Finance', en: 'Finance' },
    year: 2026,
    tools: ['Power BI', 'DAX', 'T-SQL', 'Azure SQL'],
    summary: {
      cs: 'Most odchylek od plánu po účetních skupinách, nákladová střediska s tolerancí ±1 %, odhad za rok a komentáře vlastníků. Pod tím gold vrstva datového skladu v T-SQL.',
      en: 'A variance bridge by account group, cost centres with a ±1% tolerance, a full-year forecast and owner comments. Underneath: the warehouse gold layer in T-SQL.',
    },
    details: [
      { cs: 'Vodopád odchylek podle účetních skupin – klik filtruje celou stránku', en: 'A variance waterfall by account group — a click filters the whole page' },
      { cs: 'Odhad za rok = skutečnost + zbytek plánu, transparentně v DAX', en: 'Full-year forecast = actuals + remaining plan, transparent in DAX' },
      { cs: 'Stav odchylky vždy symbolem i textem, tolerance jako jeden parametr', en: 'Variance status always as a symbol and text, tolerance as one parameter' },
      { cs: 'SQL: gold pohled, MERGE s vodoznakem a kontrola součtů proti ERP', en: 'SQL: a gold view, a watermark MERGE and control totals against the ERP' },
    ],
    metrics: [
      { value: '±1 %', label: { cs: 'tolerance odchylky jako jeden parametr', en: 'variance tolerance as one parameter' } },
      { value: '3', label: { cs: 'SQL objekty datového skladu', en: 'warehouse SQL objects' } },
    ],
    cover: 'bars',
    sample: true,
    viewer: 'wattena',
    image: 'assets/reports/wattena-light.webp',
    imageDark: 'assets/reports/wattena-dark.webp',
    company: 'Wattena Energie',
    brand: ['#24569c', '#e0a100', '#3fa7d6'],
  },
  {
    id: 'datova-platforma',
    title: { cs: 'Datová platforma a provoz BI', en: 'Data platform & BI operations' },
    category: { cs: 'Architektura', en: 'Architecture' },
    year: 2026,
    tools: ['Power BI', 'Microsoft Fabric', 'Azure', 'Governance'],
    summary: {
      cs: 'Jedna architektura ve třech variantách (M365 + Power BI Pro, Fabric, Azure) s lineage po kliknutí na uzel. K tomu provoz obnovování a governance pojišťovny.',
      en: 'One architecture in three variants (M365 + Power BI Pro, Fabric, Azure) with click-through lineage. Plus refresh operations and governance for an insurer.',
    },
    details: [
      { cs: 'Medallion bronze → silver → gold a jeden sdílený sémantický model', en: 'Medallion bronze → silver → gold and one shared semantic model' },
      { cs: 'U každého uzlu technologie, omezení a tip, jak stavět dnes, aby šlo migrovat', en: 'For every node: technology, limits and a tip on building today so it migrates' },
      { cs: 'Provoz: úspěšnost obnovení, důvody selhání, velikost modelu vs. limit Pro', en: 'Operations: refresh success, failure reasons, model size vs the Pro limit' },
      { cs: 'Governance: endorsement, štítky citlivosti, RLS a vlastníci položek', en: 'Governance: endorsement, sensitivity labels, RLS and item owners' },
    ],
    metrics: [
      { value: '3', label: { cs: 'varianty platformy', en: 'platform variants' } },
      { value: '40', label: { cs: 'sledovaných položek v provozu', en: 'monitored items in operations' } },
    ],
    cover: 'flow',
    sample: true,
    viewer: 'tervina',
    image: 'assets/reports/tervina-light.webp',
    imageDark: 'assets/reports/tervina-dark.webp',
    company: 'Tervina pojišťovna',
    brand: ['#4458b8', '#e4604f', '#1f9e78'],
  },
  {
    id: 'ai-agent',
    title: { cs: 'AI asistent nad reporty', en: 'AI assistant over reports' },
    category: 'AI',
    year: 2026,
    tools: ['Power BI', 'DAX', 'RLS', 'Copilot'],
    summary: {
      cs: 'Report prodeje a marže e-shopu s kávou a v pravém panelu simulace datového agenta. U každé odpovědi ukáže pět kroků – mapování na model, DAX, RLS, výsledek a ověřenou odpověď.',
      en: 'A sales and margin report for a coffee online shop with a simulated data agent in the right pane. Every answer shows five steps — model mapping, DAX, RLS, the result and a verified answer.',
    },
    details: [
      { cs: 'Přepínač rolí omezí vizuály i agenta – agent vidí jen data, která vidí uživatel', en: 'A role switch restricts visuals and agent alike — the agent sees only what the user sees' },
      { cs: 'Změna marže rozložená na mix kategorií a marži v kategoriích (vodopád)', en: 'The margin change split into category mix and category margin (waterfall)' },
      { cs: 'Odmítne vymýšlet predikce – drží se AI instrukcí', en: 'Declines to invent forecasts — it follows the AI instructions' },
      { cs: 'Čistá simulace v prohlížeči: bez jazykového modelu a bez API klíčů', en: 'A pure in-browser simulation: no language model and no API keys' },
    ],
    metrics: [
      { value: '6', label: { cs: 'typů otázek', en: 'question types' } },
      { value: '3', label: { cs: 'role RLS, které omezí report i agenta', en: 'RLS roles that restrict report and agent' } },
    ],
    cover: 'chat',
    sample: true,
    viewer: 'kavelo',
    image: 'assets/reports/kavelo-light.webp',
    imageDark: 'assets/reports/kavelo-dark.webp',
    company: 'Kavelo',
    brand: ['#6a2cff', '#e5307e', '#0096b8'],
  },
  {
    id: 'ai-ready-data',
    title: { cs: 'Data připravená pro AI', en: 'AI-ready data' },
    category: 'AI',
    year: 2026,
    tools: ['Power BI', 'Prep data for AI', 'Data quality', 'Star schema'],
    summary: {
      cs: 'Zapínejte sedm kroků přípravy modelu a sledujte, jak se mění skóre, šest testovacích otázek i schéma, které AI dostane. Obchodní přehled operátora běží nad stejným modelem.',
      en: 'Switch seven model-preparation steps on and off and watch the score, six test questions and the schema AI receives change. The operator’s business overview runs on the same model.',
    },
    details: [
      { cs: 'Sedm kroků přípravy modelu, každý jde zapnout a vypnout', en: 'Seven model preparation steps, each can be toggled' },
      { cs: 'Model očima AI: co dostane jako schéma před úpravami a po nich', en: 'The model as AI sees it: the schema it gets before and after' },
      { cs: 'Šest testovacích otázek – u neúspěšných i důvod, proč selhaly', en: 'Six test questions — failures come with the reason why' },
      { cs: 'Obchodní přehled s přepínačem srozumitelných a technických názvů', en: 'A business overview with a readable vs technical names switch' },
    ],
    metrics: [
      { value: '7', label: { cs: 'kroků přípravy', en: 'preparation steps' } },
      { value: '6', label: { cs: 'testovacích otázek', en: 'test questions' } },
    ],
    cover: 'list',
    sample: true,
    viewer: 'linkora',
    image: 'assets/reports/linkora-light.webp',
    imageDark: 'assets/reports/linkora-dark.webp',
    company: 'Linkora',
    brand: ['#0057b8', '#d97000', '#2aa86c'],
  },
];
