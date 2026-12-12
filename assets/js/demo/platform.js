// Interaktivní ukázka „Datová platforma“: cesta dat od zdrojů přes medallion vrstvy (bronze → silver → gold)
// a sémantický model až k reportům, Qliku a AI agentovi. Přepínač ukazuje stejnou architekturu
// dnes (M365 + Power BI Pro), v Microsoft Fabric a v Azure. Klik na uzel zvýrazní lineage.

import { el, svgEl } from '../util.js';
import { L } from '../i18n.js';
import { segmented, keepFocus } from './viz.js';

const T = {
  app: { cs: 'Datová platforma a sklad', en: 'Data platform & warehouse' },
  platform: { cs: 'Platforma', en: 'Platform' },
  intro: {
    cs: 'Kudy tečou data od zdrojů až k reportům a AI agentovi. Přepněte platformu a klepněte na libovolný uzel – zvýrazní se, odkud data přicházejí a kde se používají (lineage).',
    en: 'How data flows from the sources to reports and an AI agent. Switch the platform and tap any node to highlight where its data comes from and where it is used (lineage).',
  },
  governance: { cs: 'Governance napříč vrstvami', en: 'Governance across layers' },
  inputs: { cs: 'Vstupy', en: 'Inputs' },
  outputs: { cs: 'Výstupy', en: 'Outputs' },
  none: { cs: 'žádné', en: 'none' },
  migrate: { cs: 'Jak stavět dnes, aby šlo migrovat', en: 'How to build today so it migrates' },
  profile: { cs: 'Platforma v kostce', en: 'Platform at a glance' },
  cost: { cs: 'Náklady', en: 'Cost' },
  scale: { cs: 'Škálování', en: 'Scalability' },
  upkeep: { cs: 'Údržba', en: 'Maintenance' },
  ai: { cs: 'AI', en: 'AI' },
  na: { cs: 'nedostupné', en: 'not available' },
  bypass: { cs: 'čte přímo ze zdrojů', en: 'reads sources directly' },
  legendFlow: { cs: 'tok dat', en: 'data flow' },
  legendLineage: { cs: 'lineage vybraného uzlu', en: 'lineage of the selected node' },
  legendBypass: { cs: 'obchvat mimo sklad', en: 'bypass around the warehouse' },
};
const t = (key) => L(T[key]);

const PLATFORMS = [
  { id: 'today', label: { cs: 'Dnes: M365 + Power BI Pro', en: 'Today: M365 + Power BI Pro' }, short: { cs: 'Dnes', en: 'Today' } },
  { id: 'fabric', label: { cs: 'Microsoft Fabric', en: 'Microsoft Fabric' }, short: { cs: 'Fabric', en: 'Fabric' } },
  { id: 'azure', label: { cs: 'Azure + Power BI', en: 'Azure + Power BI' }, short: { cs: 'Azure', en: 'Azure' } },
];

const STAGES = [
  { id: 'src', label: { cs: 'Zdroje', en: 'Sources' } },
  { id: 'ingest', label: { cs: 'Načtení', en: 'Ingest' } },
  { id: 'bronze', label: { cs: 'Bronze', en: 'Bronze' }, sub: { cs: 'surová data', en: 'raw' } },
  { id: 'silver', label: { cs: 'Silver', en: 'Silver' }, sub: { cs: 'vyčištěná', en: 'cleaned' } },
  { id: 'gold', label: { cs: 'Gold', en: 'Gold' }, sub: { cs: 'pro reporting', en: 'for reporting' } },
  { id: 'model', label: { cs: 'Model', en: 'Model' }, sub: { cs: 'sémantická vrstva', en: 'semantic layer' } },
  { id: 'use', label: { cs: 'Použití', en: 'Consumption' } },
];

const same = (v) => ({ today: v, fabric: v, azure: v });

const NODES = [
  {
    id: 'erp', stage: 'src', kind: 'src', name: { cs: 'ERP', en: 'ERP' },
    tech: same({ cs: 'SQL Server (on-prem)', en: 'SQL Server (on-prem)' }),
    desc: { cs: 'Účetnictví, objednávky a sklad – hlavní zdroj faktů.', en: 'Finance, orders and inventory — the main source of facts.' },
  },
  {
    id: 'crm', stage: 'src', kind: 'src', name: { cs: 'CRM', en: 'CRM' },
    tech: same({ cs: 'Cloudová aplikace (REST API)', en: 'Cloud app (REST API)' }),
    desc: { cs: 'Zákazníci, obchodní případy a kampaně.', en: 'Customers, opportunities and campaigns.' },
  },
  {
    id: 'sp', stage: 'src', kind: 'src', name: { cs: 'SharePoint a Excel', en: 'SharePoint & Excel' },
    tech: same({ cs: 'Plány, číselníky, komentáře', en: 'Plans, mappings, comments' }),
    desc: { cs: 'Ručně spravovaná data. Jasný vlastník, pevná struktura a validace v SharePoint seznamu místo volných Excelů.', en: 'Manually maintained data. A clear owner, a fixed structure and validation in a SharePoint list instead of loose Excel files.' },
  },
  {
    id: 'wms', stage: 'src', kind: 'src', name: { cs: 'WMS (sklad)', en: 'WMS (warehouse)' },
    tech: same({ cs: 'Denní export CSV', en: 'Daily CSV export' }),
    desc: { cs: 'Zásilky, dopravci a důvody zpoždění pro logistiku.', en: 'Shipments, carriers and delay reasons for logistics.' },
  },
  {
    id: 'ingest', stage: 'ingest', kind: 'proc', name: { cs: 'Načítání', en: 'Ingestion' },
    tech: {
      today: { cs: 'Dataflow Gen1 + on-premises data gateway', en: 'Dataflow Gen1 + on-premises data gateway' },
      fabric: { cs: 'Data Factory pipeline, Dataflow Gen2', en: 'Data Factory pipeline, Dataflow Gen2' },
      azure: { cs: 'Azure Data Factory (self-hosted IR)', en: 'Azure Data Factory (self-hosted IR)' },
    },
    desc: { cs: 'Pravidelně stahuje data ze zdrojů – ideálně jen změny (inkrementálně) a s logem každého běhu.', en: 'Pulls data from the sources on a schedule — ideally only changes (incremental), with a log of every run.' },
    note: {
      today: { cs: 'Gateway běží na serveru ve firmě. Licence Pro dovolí až 8 plánovaných obnovení denně.', en: 'The gateway runs on an on-prem server. A Pro licence allows up to 8 scheduled refreshes a day.' },
      fabric: { cs: 'Pipeline řídí pořadí kroků, Dataflow Gen2 transformuje v Power Query a zapisuje rovnou do Lakehouse nebo Warehouse.', en: 'Pipelines orchestrate the steps; Dataflow Gen2 transforms in Power Query and writes straight to a Lakehouse or Warehouse.' },
      azure: { cs: 'Self-hosted integration runtime nahrazuje gateway, hesla a klíče jsou v Azure Key Vault.', en: 'A self-hosted integration runtime replaces the gateway; passwords and keys live in Azure Key Vault.' },
    },
    migrate: { cs: 'Power Query (M) z dataflow Gen1 jde převzít do Dataflow Gen2 – logika se nepíše znovu.', en: 'Power Query (M) from Gen1 dataflows carries over to Dataflow Gen2 — the logic is not rewritten.' },
  },
  {
    id: 'bronze', stage: 'bronze', kind: 'store', name: { cs: 'Surová data', en: 'Raw data' },
    tech: {
      today: { cs: 'Staging dataflow (bez historie)', en: 'Staging dataflow (no history)' },
      fabric: { cs: 'Lakehouse v OneLake (Files + Delta)', en: 'Lakehouse in OneLake (Files + Delta)' },
      azure: { cs: 'ADLS Gen2 – raw zóna (Parquet)', en: 'ADLS Gen2 — raw zone (Parquet)' },
    },
    desc: { cs: 'Kopie zdroje 1 : 1, nic se tu neopravuje. Slouží k dohledání, odkud číslo přišlo, a k opakovanému zpracování.', en: 'A 1:1 copy of the source; nothing gets fixed here. Used to trace where a number came from and to reprocess.' },
    note: {
      today: { cs: 'Bez skladu se historie nedrží – každé obnovení data přepíše. Propojené a počítané entity dataflow navíc vyžadují Premium nebo Fabric.', en: 'Without a warehouse no history is kept — every refresh overwrites the data. Linked and computed dataflow entities also need Premium or Fabric.' },
      fabric: { cs: 'Jedna kopie dat v OneLake ve formátu Delta Parquet, čitelná pro SQL, Spark i Power BI.', en: 'One copy of the data in OneLake, in Delta Parquet, readable by SQL, Spark and Power BI.' },
      azure: { cs: 'Levné úložiště s oddělenými zónami a přístupem přes Entra ID a managed identity.', en: 'Cheap storage with separate zones and access via Entra ID and managed identity.' },
    },
    migrate: { cs: 'Už dnes oddělit „načti“ a „uprav“ do samostatných dotazů – ve Fabric se z nich stanou dvě vrstvy.', en: 'Keep "load" and "transform" in separate queries today — in Fabric they become two layers.' },
  },
  {
    id: 'silver', stage: 'silver', kind: 'store', name: { cs: 'Vyčištěná data', en: 'Cleaned data' },
    tech: {
      today: { cs: 'Power Query: typy, názvy, duplicity', en: 'Power Query: types, names, duplicates' },
      fabric: { cs: 'Lakehouse – Delta tabulky (notebook / Dataflow Gen2)', en: 'Lakehouse — Delta tables (notebook / Dataflow Gen2)' },
      azure: { cs: 'Azure SQL Database – schéma silver (MERGE)', en: 'Azure SQL Database — silver schema (MERGE)' },
    },
    desc: { cs: 'Sjednocené datové typy, názvy a číselníky, odstraněné duplicity a kontrola kvality po každém načtení.', en: 'Consistent data types, names and code lists, duplicates removed and a quality check after every load.' },
    note: {
      today: { cs: 'Čištění je v Power Query. Patří jen do sdíleného dataflow – kopie stejných kroků v různých reportech se časem rozejdou.', en: 'Cleaning lives in Power Query. It belongs in the shared dataflow only — copies of the same steps in different reports drift apart over time.' },
      fabric: { cs: 'Inkrementální MERGE do Delta tabulek, testy kvality v notebooku nebo v pipeline.', en: 'Incremental MERGE into Delta tables, quality tests in a notebook or pipeline.' },
      azure: { cs: 'T-SQL MERGE ze stage tabulek a kontrolní součty proti ERP (viz ukázka Plán vs. skutečnost).', en: 'T-SQL MERGE from staging tables and control totals against the ERP (see the Plan vs actual sample).' },
    },
    migrate: { cs: 'Jmenná konvence (dim_, fact_, jednotný jazyk a tvar názvů) od prvního dne – při migraci se názvy nemění.', en: 'A naming convention (dim_, fact_, one language and style) from day one — names do not change during migration.' },
  },
  {
    id: 'gold', stage: 'gold', kind: 'store', name: { cs: 'Datový sklad (hvězda)', en: 'Data warehouse (star)' },
    tech: {
      today: { cs: 'Dataflow: dimenze a fakta', en: 'Dataflow: dimensions and facts' },
      fabric: { cs: 'Fabric Warehouse – hvězdicové schéma (T-SQL)', en: 'Fabric Warehouse — star schema (T-SQL)' },
      azure: { cs: 'Azure SQL Database – schéma gold (pohledy)', en: 'Azure SQL Database — gold schema (views)' },
    },
    desc: { cs: 'Dimenze a faktové tabulky připravené pro reporting. Jedna verze pravdy pro Power BI, Qlik, Excel i AI.', en: 'Dimensions and fact tables ready for reporting. One version of the truth for Power BI, Qlik, Excel and AI.' },
    note: {
      today: { cs: 'Bez SQL vrstvy ji Qlik nevidí – čte přímo ze zdrojů a stejná logika vzniká podruhé.', en: 'Without a SQL layer Qlik cannot see it — it reads the sources directly and the same logic gets built twice.' },
      fabric: { cs: 'SQL endpoint pro Qlik a Excel, Direct Lake pro Power BI bez kopírování dat.', en: 'A SQL endpoint for Qlik and Excel, Direct Lake for Power BI without copying data.' },
      azure: { cs: 'Pohledy nad silver vrstvou, oprávnění po schématech a read-only přístup pro nástroje i agenta.', en: 'Views over the silver layer, schema-level permissions and read-only access for tools and the agent.' },
    },
    migrate: { cs: 'Logiku tlačit co nejvíc proti proudu: co je v SQL, slouží všem nástrojům. V DAX zůstávají jen míry.', en: 'Push logic upstream: whatever lives in SQL serves every tool. DAX keeps only the measures.' },
  },
  {
    id: 'model', stage: 'model', kind: 'model', name: { cs: 'Sémantický model', en: 'Semantic model' },
    tech: {
      today: { cs: 'Sdílený model (Import, do 1 GB)', en: 'Shared model (Import, up to 1 GB)' },
      fabric: { cs: 'Semantic model v režimu Direct Lake', en: 'Semantic model in Direct Lake mode' },
      azure: { cs: 'Semantic model (Import) v Power BI Pro', en: 'Semantic model (Import) in Power BI Pro' },
    },
    desc: { cs: 'Vztahy, míry, popisy, synonyma a RLS. Jedna definice tržeb, marže a plnění plánu pro všechny reporty i AI.', en: 'Relationships, measures, descriptions, synonyms and RLS. One definition of revenue, margin and plan attainment for every report and for AI.' },
    note: {
      today: { cs: 'Jeden sdílený model a tenké reporty nad ním – ne vlastní model v každém souboru .pbix.', en: 'One shared model with thin reports on top — not a separate model in every .pbix file.' },
      fabric: { cs: 'Direct Lake čte Delta tabulky z OneLake – bez plného importu při každém obnovení.', en: 'Direct Lake reads Delta tables from OneLake — no full import on every refresh.' },
      azure: { cs: 'Import z Azure SQL. Větší model nebo častější obnovení by už vyžadovaly kapacitu.', en: 'Import from Azure SQL. A larger model or more frequent refreshes would require capacity.' },
    },
    migrate: { cs: 'Tenké reporty napojené na sdílený model: když se model změní, reporty se jen přepojí.', en: 'Thin reports bound to a shared model: when the model changes, reports are simply rebound.' },
  },
  {
    id: 'pbi', stage: 'use', kind: 'use', name: { cs: 'Power BI reporty', en: 'Power BI reports' },
    tech: {
      today: { cs: 'Pracovní prostor Pro', en: 'Pro workspace' },
      fabric: { cs: 'Pracovní prostor na kapacitě Fabric', en: 'Workspace on Fabric capacity' },
      azure: { cs: 'Pracovní prostor Pro', en: 'Pro workspace' },
    },
    desc: { cs: 'Reporty pro obchod, finance a provoz nad jedním modelem, s certifikací a RLS.', en: 'Reports for sales, finance and operations over one model, certified and with RLS.' },
    note: {
      today: { cs: 'Power BI Pro je součástí Microsoft 365 E5 – sdílení bez dalších licencí.', en: 'Power BI Pro is included in Microsoft 365 E5 — sharing needs no extra licences.' },
      fabric: { cs: 'Od kapacity F64 čtenáři licenci Pro nepotřebují, u menších kapacit ano (E5 ji obsahuje).', en: 'From F64 up, viewers need no Pro licence; on smaller capacities they do (E5 includes it).' },
      azure: { cs: 'Stejné reporty jako dnes, jen nad stabilním zdrojem z datového skladu.', en: 'The same reports as today, just on a stable source from the warehouse.' },
    },
  },
  {
    id: 'excel', stage: 'use', kind: 'use', name: { cs: 'Excel', en: 'Excel' },
    tech: same({ cs: 'Analyzovat v Excelu (živé připojení)', en: 'Analyze in Excel (live connection)' }),
    desc: { cs: 'Kontingenční tabulky nad stejným modelem – stejná čísla jako v reportu, žádné ruční exporty.', en: 'PivotTables over the same model — the same numbers as the report, no manual exports.' },
  },
  {
    id: 'qlik', stage: 'use', kind: 'use', name: { cs: 'Qlik Sense', en: 'Qlik Sense' },
    tech: {
      today: { cs: 'Vlastní načítání ze zdrojů (QVD)', en: 'Own loads from sources (QVD)' },
      fabric: { cs: 'Čte gold přes SQL endpoint', en: 'Reads gold via the SQL endpoint' },
      azure: { cs: 'Čte gold z Azure SQL', en: 'Reads gold from Azure SQL' },
    },
    desc: { cs: 'Asociativní analýza pro provoz a logistiku.', en: 'Associative analysis for operations and logistics.' },
    note: {
      today: { cs: 'Logika je ve skriptu podruhé – riziko, že Qlik a Power BI ukážou jiná čísla.', en: 'The logic lives in the script a second time — a risk that Qlik and Power BI show different numbers.' },
      fabric: { cs: 'Stejný gold jako Power BI – oba nástroje ukazují stejná čísla.', en: 'The same gold layer as Power BI — both tools show the same numbers.' },
      azure: { cs: 'Stejný gold jako Power BI – oba nástroje ukazují stejná čísla.', en: 'The same gold layer as Power BI — both tools show the same numbers.' },
    },
  },
  {
    id: 'ai', stage: 'use', kind: 'ai', name: { cs: 'AI agent', en: 'AI agent' }, unavailable: ['today'],
    tech: {
      today: { cs: 'Nedostupné – potřebuje kapacitu F2+', en: 'Not available — needs F2+ capacity' },
      fabric: { cs: 'Fabric data agent, Copilot v Power BI', en: 'Fabric data agent, Copilot in Power BI' },
      azure: { cs: 'Vlastní agent v Microsoft Foundry', en: 'Custom agent in Microsoft Foundry' },
    },
    desc: { cs: 'Odpovídá na otázky v přirozeném jazyce nad schválenými daty – se stejnými mírami a oprávněními jako reporty.', en: 'Answers natural-language questions over approved data — with the same measures and permissions as the reports.' },
    note: {
      today: { cs: 'Copilot v Power BI i Fabric data agent vyžadují placenou kapacitu Fabric F2+ (nebo Premium P1+). Model se ale na AI dá připravit už teď – popisy, synonyma, čisté názvy.', en: 'Copilot in Power BI and Fabric data agents need paid Fabric capacity F2+ (or Premium P1+). The model can still be prepared for AI now — descriptions, synonyms, clean names.' },
      fabric: { cs: 'Data agent čerpá z Lakehouse, Warehouse i semantic modelu (až 5 zdrojů) a jde ho zapojit i do Copilot Studio. Zatím je v preview.', en: 'A data agent draws on Lakehouses, Warehouses and semantic models (up to 5 sources) and can be plugged into Copilot Studio. Still in preview.' },
      azure: { cs: 'Model z Azure OpenAI + nástroj, který dotazuje gold vrstvu přes read-only účet. Klíče zůstávají na serveru, nikdy v prohlížeči. Napojení přímo na semantic model přes Power BI MCP server je zatím v preview.', en: 'An Azure OpenAI model plus a tool that queries the gold layer through a read-only account. Keys stay on the server, never in the browser. Connecting straight to the semantic model via the Power BI MCP server is still in preview.' },
    },
    migrate: { cs: 'Připravenost na AI začíná dnes: čisté názvy, popisy, synonyma a ověřené odpovědi (viz ukázka Data připravená pro AI).', en: 'AI readiness starts today: clean names, descriptions, synonyms and verified answers (see the AI-ready data sample).' },
  },
];

const BASE_EDGES = [
  ['erp', 'ingest'], ['crm', 'ingest'], ['sp', 'ingest'], ['wms', 'ingest'],
  ['ingest', 'bronze'], ['bronze', 'silver'], ['silver', 'gold'], ['gold', 'model'],
  ['model', 'pbi'], ['model', 'excel'],
];
const PLATFORM_EDGES = {
  today: [['erp', 'qlik', 'bypass'], ['wms', 'qlik', 'bypass']],
  fabric: [['gold', 'qlik'], ['gold', 'ai'], ['model', 'ai']],
  azure: [['gold', 'qlik'], ['gold', 'ai']],
};
const edgesFor = (platform) => [...BASE_EDGES, ...PLATFORM_EDGES[platform]].map(([from, to, kind]) => ({ from, to, bypass: kind === 'bypass' }));

const GOVERNANCE = [
  same({ cs: 'Entra ID skupiny', en: 'Entra ID groups' }),
  same({ cs: 'RLS v modelu', en: 'RLS in the model' }),
  same({ cs: 'Citlivostní štítky (Purview)', en: 'Sensitivity labels (Purview)' }),
  same({ cs: 'Certifikované modely', en: 'Certified models' }),
  {
    today: { cs: 'Lineage v Power BI', en: 'Lineage in Power BI' },
    fabric: { cs: 'OneLake katalog', en: 'OneLake catalog' },
    azure: { cs: 'Microsoft Purview Data Map', en: 'Microsoft Purview Data Map' },
  },
  {
    today: { cs: 'Pověření v gateway', en: 'Gateway credentials' },
    fabric: { cs: 'Sdílená připojení', en: 'Shared connections' },
    azure: { cs: 'Key Vault + managed identity', en: 'Key Vault + managed identity' },
  },
  same({ cs: 'Jmenné konvence a popisy', en: 'Naming conventions & descriptions' }),
];

const PROFILE = {
  today: {
    cost: { cs: 'Bez dalších licencí – Power BI Pro je součástí E5.', en: 'No extra licences — Power BI Pro is included in E5.' },
    scale: { cs: 'Model do 1 GB, 8 obnovení denně, bez historie dat.', en: 'Models up to 1 GB, 8 refreshes a day, no data history.' },
    upkeep: { cs: 'Jednoduchá správa, ale logika se snadno rozleze do reportů.', en: 'Simple to run, but logic easily spreads into reports.' },
    ai: { cs: 'Copilot ani data agent nejsou k dispozici.', en: 'No Copilot and no data agents.' },
  },
  fabric: {
    cost: { cs: 'Kapacita F2+ placená průběžně nebo rezervovaná; průběžnou jde pozastavit.', en: 'F2+ capacity, pay-as-you-go or reserved; pay-as-you-go can be paused.' },
    scale: { cs: 'OneLake, Direct Lake, SQL i Spark nad jednou kopií dat.', en: 'OneLake, Direct Lake, SQL and Spark over one copy of the data.' },
    upkeep: { cs: 'Jedna platforma a jedna správa – vhodné i pro malý tým.', en: 'One platform, one place to manage — fits a small team too.' },
    ai: { cs: 'Copilot v Power BI a Fabric data agent.', en: 'Copilot in Power BI and Fabric data agents.' },
  },
  azure: {
    cost: { cs: 'Platí se za každou službu zvlášť (Data Factory, SQL, úložiště).', en: 'Pay per service (Data Factory, SQL, storage).' },
    scale: { cs: 'Každá vrstva škáluje samostatně, plná kontrola.', en: 'Each layer scales on its own, full control.' },
    upkeep: { cs: 'Víc služeb = víc správy (síť, identity, Key Vault).', en: 'More services = more to manage (network, identity, Key Vault).' },
    ai: { cs: 'Vlastní agent v Microsoft Foundry – vyžaduje vývoj.', en: 'A custom agent in Microsoft Foundry — requires development.' },
  },
};

const state = { platform: 'today', node: 'gold' };

/* ---------- lineage ---------- */

function lineage(edges, id) {
  const walk = (start, next) => {
    const seen = new Set();
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift();
      for (const e of edges) {
        const [a, b] = next(e);
        if (a === cur && !seen.has(b)) {
          seen.add(b);
          queue.push(b);
        }
      }
    }
    return seen;
  };
  return { up: walk(id, (e) => [e.to, e.from]), down: walk(id, (e) => [e.from, e.to]) };
}

const nodeName = (id) => L(NODES.find((n) => n.id === id).name);

/* ---------- vykreslení ---------- */

export function mount(host) {
  const cleanups = [];
  const cleanup = () => cleanups.splice(0).forEach((fn) => fn());
  const root = el('div', { class: 'app app-platform' });
  host.replaceChildren(root);

  const set = (patch) => {
    Object.assign(state, patch);
    keepFocus(root, render);
  };

  function render() {
    cleanup();
    const p = state.platform;
    const edges = edgesFor(p);
    const isNA = (n) => (n.unavailable || []).includes(p);
    const { up, down } = lineage(edges, state.node);

    const bar = el(
      'div',
      { class: 'app-bar' },
      el('div', { class: 'app-id' }, el('span', { class: 'app-badge is-arch' }, 'Fabric · Azure'), el('span', { class: 'app-name' }, t('app'))),
      segmented({ items: PLATFORMS.map((x) => ({ id: x.id, label: L(x.short) })), value: p, label: t('platform'), fk: 'pf', onChange: (id) => set({ platform: id }) })
    );

    // diagram
    const nodeEls = {};
    const board = el('div', { class: 'pf-board' });
    for (const stage of STAGES) {
      const col = el('div', { class: `pf-col is-${stage.id}` }, el('p', { class: 'pf-stage' }, L(stage.label), stage.sub ? el('small', {}, L(stage.sub)) : null));
      const list = el('div', { class: 'pf-nodes' });
      for (const n of NODES.filter((x) => x.stage === stage.id)) {
        const sel = n.id === state.node;
        const inLine = up.has(n.id) || down.has(n.id);
        const bypass = p === 'today' && n.id === 'qlik';
        const b = el(
          'button',
          {
            type: 'button',
            class: `pf-node is-${n.kind}${sel ? ' is-sel' : ''}${inLine ? ' is-lin' : ''}${!sel && !inLine ? ' is-dim' : ''}${isNA(n) ? ' is-na' : ''}`,
            'aria-pressed': String(sel),
            'data-fk': `node-${n.id}`,
          },
          el('span', { class: 'pf-node-name' }, L(n.name)),
          el('span', { class: 'pf-node-tech' }, L(n.tech[p])),
          bypass ? el('span', { class: 'pf-node-flag' }, `⚠ ${t('bypass')}`) : null,
          isNA(n) ? el('span', { class: 'pf-node-flag' }, `✕ ${t('na')}`) : null
        );
        b.addEventListener('click', () => set({ node: n.id }));
        nodeEls[n.id] = b;
        list.append(b);
      }
      col.append(list);
      board.append(col);
    }
    const svg = svgEl('svg', { class: 'pf-edges', 'aria-hidden': 'true', focusable: 'false' });
    const wrap = el('div', { class: 'pf-wrap' }, svg, board);

    const legendRow = el('ul', { class: 'legend dv-legend pf-legend' },
      el('li', {}, el('span', { class: 'key key-flow', 'aria-hidden': 'true' }), t('legendFlow')),
      el('li', {}, el('span', { class: 'key', 'aria-hidden': 'true' }), t('legendLineage')),
      p === 'today' ? el('li', {}, el('span', { class: 'key key-bypass', 'aria-hidden': 'true' }), t('legendBypass')) : null);

    const gov = el('div', { class: 'pf-gov' }, el('p', { class: 'pf-gov-title' }, t('governance')),
      el('ul', { class: 'chips pf-gov-chips' }, ...GOVERNANCE.map((g) => el('li', {}, L(g[p])))));

    // detail
    const n = NODES.find((x) => x.id === state.node) || NODES[0];
    const inputs = edges.filter((e) => e.to === n.id).map((e) => nodeName(e.from));
    const outputs = edges.filter((e) => e.from === n.id).map((e) => nodeName(e.to));
    const stage = STAGES.find((s) => s.id === n.stage);
    const detail = el(
      'div',
      { class: 'pf-detail', 'aria-live': 'polite' },
      el('p', { class: 'dm-kind' }, `${L(stage.label)}${stage.sub ? ` · ${L(stage.sub)}` : ''}`),
      el('h5', { class: 'dm-title' }, L(n.name)),
      el('p', { class: `pf-tech${isNA(n) ? ' is-na' : ''}` }, el('b', {}, `${L(PLATFORMS.find((x) => x.id === p).label)}: `), L(n.tech[p])),
      el('p', { class: 'dm-text' }, L(n.desc)),
      n.note ? el('p', { class: 'pf-note' }, L(n.note[p])) : null,
      n.migrate ? el('div', { class: 'pf-migrate' }, el('p', { class: 'pf-migrate-title' }, t('migrate')), el('p', {}, L(n.migrate))) : null,
      el('p', { class: 'pf-flow' }, el('b', {}, `${t('inputs')}: `), inputs.join(', ') || t('none'), el('br'), el('b', {}, `${t('outputs')}: `), outputs.join(', ') || t('none'))
    );
    const prof = PROFILE[p];
    const profile = el(
      'div',
      { class: 'pf-profile' },
      el('p', { class: 'dm-kind' }, t('profile')),
      el('h5', { class: 'dm-title' }, L(PLATFORMS.find((x) => x.id === p).label)),
      el('dl', {}, ...['cost', 'scale', 'upkeep', 'ai'].flatMap((k) => [el('dt', {}, t(k)), el('dd', {}, L(prof[k]))]))
    );

    const view = el('div', { class: 'app-view' },
      el('p', { class: 'app-intro' }, t('intro')),
      wrap,
      legendRow,
      gov,
      el('div', { class: 'pf-bottom' }, detail, profile));
    root.replaceChildren(bar, view);

    // hrany: počítají se z pozic uzlů (offset = bez vlivu animací dialogu)
    const draw = () => {
      const vertical = wrap.clientWidth < 860;
      wrap.classList.toggle('is-vertical', vertical);
      svg.replaceChildren();
      if (vertical || !wrap.clientWidth) return;
      const W = wrap.clientWidth;
      const H = wrap.clientHeight;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const lane = board.offsetTop + board.offsetHeight + 12;
      const box = (node) => ({ l: node.offsetLeft, r: node.offsetLeft + node.offsetWidth, y: node.offsetTop + node.offsetHeight / 2 });
      const order = [...edges].sort((a, b) => Number(isOn(a)) - Number(isOn(b)));
      for (const e of order) {
        const a = box(nodeEls[e.from]);
        const b = box(nodeEls[e.to]);
        let d;
        if (e.bypass) {
          const xa = a.r + 13;
          const xb = b.l - 13;
          d = `M${a.r},${a.y} H${xa - 6} Q${xa},${a.y} ${xa},${a.y + 6} V${lane - 6} Q${xa},${lane} ${xa + 6},${lane} H${xb - 6} Q${xb},${lane} ${xb},${lane - 6} V${b.y + 6} Q${xb},${b.y} ${xb + 6},${b.y} H${b.l}`;
        } else {
          const dx = Math.max(12, (b.l - a.r) / 2);
          d = `M${a.r},${a.y} C${a.r + dx},${a.y} ${b.l - dx},${b.y} ${b.l},${b.y}`;
        }
        svgEl('path', { d, class: `pf-edge${e.bypass ? ' is-bypass' : ''}${isOn(e) ? ' is-on' : ''}` }, svg);
      }
    };
    const upAll = new Set([...up, state.node]);
    const downAll = new Set([...down, state.node]);
    const isOn = (e) => (upAll.has(e.from) && upAll.has(e.to)) || (downAll.has(e.from) && downAll.has(e.to));

    let last = '';
    const ro = new ResizeObserver(() => {
      const size = `${wrap.clientWidth}x${board.offsetHeight}`;
      if (size === last) return;
      last = size;
      draw();
    });
    ro.observe(wrap);
    ro.observe(board);
    cleanups.push(() => ro.disconnect());
    draw();
  }

  render();
  return () => {
    cleanup();
    host.replaceChildren();
  };
}
