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
     cover     typ automatického náhledu: line | bars | matrix | segments | model | map | list
     embed     odkaz z Power BI „Publikovat na web“ (https://app.powerbi.com/view?r=…)
               POZOR: takový report vidí kdokoli na internetu – jen veřejná/anonymizovaná data!
     link      odkaz na PDF nebo jinou stránku s reportem
     featured  true = velká karta (použije se první taková)
     sample    true = ukázkový report se štítkem „Ukázka“ – u vlastních reportů smažte

   Tip: text v uvozovkách nesmí obsahovat " (použijte „ “ nebo ').
   Za posledním polem i za posledním reportem čárka být může.
   ===================================================================== */

window.REPORTS = [
  {
    id: 'obchodni-vykonnost',
    title: { cs: 'Obchodní výkonnost 360°', en: 'Sales performance 360°' },
    category: { cs: 'Obchod', en: 'Sales' },
    year: 2026,
    tools: ['Power BI', 'DAX', 'Power Query'],
    summary: {
      cs: 'Manažerský přehled tržeb, marže a plnění plánu na jedné stránce – s drill-through do regionů, produktů a obchodníků.',
      en: 'An executive one-pager for revenue, margin and plan attainment — with drill-through to regions, products and sales reps.',
    },
    details: [
      { cs: 'Čtyři klíčová KPI s porovnáním proti plánu i loňskému roku', en: 'Four key KPIs compared against plan and the previous year' },
      { cs: 'Time intelligence v DAX: YTD, meziroční srovnání, klouzavé průměry', en: 'Time intelligence in DAX: YTD, year-over-year, rolling averages' },
      { cs: 'Drill-through stránky pro region, produkt a obchodníka', en: 'Drill-through pages for region, product and sales rep' },
      { cs: 'Row-level security podle regionu a plánovaný refresh', en: 'Row-level security by region and scheduled refresh' },
    ],
    metrics: [
      { value: '−70 %', label: { cs: 'času na měsíční reporting', en: 'time spent on monthly reporting' } },
      { value: '12 → 1', label: { cs: 'Excelů nahrazeno jedním modelem', en: 'spreadsheets replaced by one model' } },
    ],
    cover: 'line',
    featured: true,
    sample: true,
  },
  {
    id: 'plan-vs-skutecnost',
    title: { cs: 'Plán vs. skutečnost', en: 'Budget vs. actual' },
    category: { cs: 'Finance', en: 'Finance' },
    year: 2025,
    tools: ['Power BI', 'DAX', 'Excel', 'SharePoint'],
    summary: {
      cs: 'Měsíční přehled odchylek od rozpočtu podle nákladových středisek, s analýzou příčin a komentáři vlastníků.',
      en: 'A monthly view of budget variances by cost center, with root-cause analysis and owner comments.',
    },
    details: [
      { cs: 'Odchylky v Kč i v % se zvýrazněním největších rozdílů', en: 'Variances in CZK and % with the largest gaps highlighted' },
      { cs: 'Vodopádový graf: cesta od plánu ke skutečnosti', en: 'Waterfall chart: the path from budget to actual' },
      { cs: 'Komentáře vlastníků středisek ze SharePoint listu', en: 'Cost-center owner comments from a SharePoint list' },
      { cs: 'Podklady pro měsíční uzávěrku na jedno kliknutí', en: 'Month-end close inputs in a single click' },
    ],
    metrics: [
      { value: { cs: '3 dny', en: '3 days' }, label: { cs: 'rychlejší měsíční uzávěrka', en: 'faster month-end close' } },
    ],
    cover: 'bars',
    sample: true,
  },
  {
    id: 'provozni-prehled',
    title: { cs: 'Provozní přehled', en: 'Operations overview' },
    category: { cs: 'Provoz', en: 'Operations' },
    year: 2025,
    tools: ['Power BI', 'Power Query', 'SharePoint'],
    summary: {
      cs: 'Vytížení, kapacity a SLA v čase – heatmapa podle dní a hodin ukazuje, kde vznikají špičky.',
      en: 'Utilization, capacity and SLA over time — a day-by-hour heatmap shows where peaks build up.',
    },
    details: [
      { cs: 'Heatmapa vytížení podle dne v týdnu a hodiny', en: 'Utilization heatmap by weekday and hour' },
      { cs: 'Sledování SLA se stavovými ikonami a prahovými hodnotami', en: 'SLA tracking with status icons and thresholds' },
      { cs: 'Data ze SharePoint listů a Excelu propojená v Power Query', en: 'SharePoint list and Excel data combined in Power Query' },
      { cs: 'Mobilní rozložení pro rychlou kontrolu v terénu', en: 'Mobile layout for quick checks in the field' },
    ],
    cover: 'matrix',
    sample: true,
  },
  {
    id: 'fluktuace-a-nabor',
    title: { cs: 'Fluktuace a nábor', en: 'Attrition & hiring' },
    category: 'HR',
    year: 2026,
    tools: ['Power BI', 'DAX', 'Power Query'],
    summary: {
      cs: 'Kde a proč lidé odcházejí: kohortní pohled na fluktuaci, délku náboru a strukturu týmů.',
      en: 'Where and why people leave: a cohort view of attrition, time-to-hire and team structure.',
    },
    details: [
      { cs: 'Kohortní analýza odchodů podle délky zaměstnání', en: 'Cohort analysis of leavers by tenure' },
      { cs: 'Náborový trychtýř od inzerátu po nástup', en: 'Hiring funnel from job ad to first day' },
      { cs: 'Agregace a anonymizace citlivých údajů', en: 'Aggregation and anonymization of sensitive data' },
      { cs: 'Přístup řízený rolemi pro HR a vedoucí týmů', en: 'Role-based access for HR and team leads' },
    ],
    cover: 'segments',
    sample: true,
  },
  {
    id: 'datovy-model',
    title: { cs: 'Datový model: hvězdicové schéma', en: 'Data model: star schema' },
    category: { cs: 'Architektura', en: 'Architecture' },
    year: 2026,
    tools: ['Power BI', 'DAX', 'Data modeling'],
    summary: {
      cs: 'Návrh sdíleného sémantického modelu – fakta, sdílené dimenze a míry, které znovu použije každý report.',
      en: 'Design of a shared semantic model — facts, conformed dimensions and measures every report can reuse.',
    },
    details: [
      { cs: 'Dimenzionální model s jasně definovanou granularitou', en: 'Dimensional model with a clearly defined grain' },
      { cs: 'Jednotná kalendářní dimenze a konvence pojmenování', en: 'A single date dimension and naming conventions' },
      { cs: 'Knihovna DAX měr s popisy a formátováním', en: 'A library of DAX measures with descriptions and formatting' },
      { cs: 'Dokumentace modelu a připravenost na Microsoft Fabric', en: 'Model documentation and readiness for Microsoft Fabric' },
    ],
    cover: 'model',
    sample: true,
  },
  {
    id: 'katalog-datovych-zdroju',
    title: { cs: 'Katalog datových zdrojů', en: 'Data source catalog' },
    category: 'Governance',
    year: 2026,
    tools: ['SharePoint', 'Power BI', 'Power Automate'],
    summary: {
      cs: 'Přehled datových zdrojů, jejich vlastníků a obnovy dat – základ datové governance bez dalších licencí.',
      en: 'An inventory of data sources, owners and refresh schedules — data governance foundations without extra licenses.',
    },
    details: [
      { cs: 'Evidence zdrojů, vlastníků a citlivosti dat v SharePoint listu', en: 'Sources, owners and data sensitivity tracked in a SharePoint list' },
      { cs: 'Přehled stavu obnovy datových sad', en: 'Overview of dataset refresh status' },
      { cs: 'Pravidla pojmenování a životní cyklus reportů', en: 'Naming rules and report lifecycle' },
      { cs: 'Podklad pro budoucí nasazení Microsoft Purview', en: 'Groundwork for a future Microsoft Purview rollout' },
    ],
    cover: 'list',
    sample: true,
  },
];
