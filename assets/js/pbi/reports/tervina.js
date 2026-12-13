// Tervina pojišťovna – fiktivní česká pojišťovna (cca 2 000 zaměstnanců). Report pro správce BI prostředí:
// architektura datové platformy (dnes / Fabric / Azure), provoz obnovování a governance.
// Všechna čísla jsou vymyšlená a generují se deterministicky (při každém načtení stejně).

import { T, L, count, pct, pp, fixed, axisPct, monthName, sum, group, ratio, growth, random, jitter } from '../core.js';
import { el, svgEl } from '../../util.js';

/* =====================================================================
   ČÍSELNÍKY
   ===================================================================== */

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30];
const LIMIT_MB = 1024; // limit velikosti modelu v Power BI Pro (1 GB) – viz demo platformy
const PRO_SCHEDULE = 8; // limit plánovaných obnovení za den v Power BI Pro
const TARGET_RATE = 0.98; // fiktivní cíl úspěšnosti obnovení

const WS = [
  { id: 'POL', cs: 'Pojistné smlouvy', en: 'Policies' },
  { id: 'CLM', cs: 'Škody', en: 'Claims' },
  { id: 'PRM', cs: 'Předpis a inkaso', en: 'Premiums & collection' },
  { id: 'FIN', cs: 'Finance a IFRS 17', en: 'Finance & IFRS 17' },
  { id: 'ACT', cs: 'Aktuariát', en: 'Actuarial' },
  { id: 'DIS', cs: 'Distribuce a makléři', en: 'Distribution & brokers' },
  { id: 'CSV', cs: 'Klientský servis', en: 'Customer service' },
  { id: 'MKT', cs: 'Marketing a CRM', en: 'Marketing & CRM' },
  { id: 'RSK', cs: 'Rizika a Solvency II', en: 'Risk & Solvency II' },
  { id: 'HRP', cs: 'HR a mzdy', en: 'HR & payroll' },
  { id: 'ITO', cs: 'IT provoz', en: 'IT operations' },
  { id: 'SHD', cs: 'Sdílené dataflow', en: 'Shared dataflows' },
];
const WSM = Object.fromEntries(WS.map((w) => [w.id, w]));

const OWNERS = [
  { id: 'BI', cs: 'BI tým', en: 'BI team' },
  { id: 'FIN', cs: 'Controlling', en: 'Controlling' },
  { id: 'ACT', cs: 'Aktuariát', en: 'Actuarial team' },
  { id: 'CLM', cs: 'Škodní provoz', en: 'Claims operations' },
  { id: 'CSV', cs: 'Klientský servis', en: 'Customer service' },
  { id: 'MKT', cs: 'Marketing', en: 'Marketing' },
  { id: 'RSK', cs: 'Řízení rizik', en: 'Risk management' },
  { id: 'HR', cs: 'HR', en: 'HR' },
  { id: 'ITO', cs: 'IT provoz', en: 'IT operations' },
  { id: 'NONE', cs: 'Bez vlastníka', en: 'No owner' },
];
const OWNERM = Object.fromEntries(OWNERS.map((o) => [o.id, o]));

const GATEWAYS = [
  { id: 'PRG', cs: 'Gateway Praha', en: 'Gateway Prague' },
  { id: 'BRN', cs: 'Gateway Brno', en: 'Gateway Brno' },
  { id: 'CLD', cs: 'Cloudové zdroje', en: 'Cloud sources' },
];
const GWM = Object.fromEntries(GATEWAYS.map((g) => [g.id, g]));

const ENDORSE = [
  { id: 'cert', cs: 'Certifikováno', en: 'Certified' },
  { id: 'promo', cs: 'Promováno', en: 'Promoted' },
  { id: 'none', cs: 'Bez schválení', en: 'Not endorsed' },
];
const ENDM = Object.fromEntries(ENDORSE.map((e) => [e.id, e]));

const LABELS = [
  { id: 'conf', cs: 'Důvěrné', en: 'Confidential' },
  { id: 'int', cs: 'Interní', en: 'Internal' },
  { id: 'pub', cs: 'Veřejné', en: 'Public' },
  { id: 'none', cs: 'Bez štítku', en: 'No label' },
];
const LABM = Object.fromEntries(LABELS.map((e) => [e.id, e]));

const TYPES = [
  { id: 'model', cs: 'Sémantický model', en: 'Semantic model' },
  { id: 'dataflow', cs: 'Dataflow', en: 'Dataflow' },
];
const TYPEM = Object.fromEntries(TYPES.map((e) => [e.id, e]));

const REASONS = [
  { id: 'gw', cs: 'Gateway nedostupná', en: 'Gateway unreachable' },
  { id: 'timeout', cs: 'Timeout zdroje', en: 'Source timeout' },
  { id: 'cred', cs: 'Vypršelo pověření', en: 'Credentials expired' },
  { id: 'size', cs: 'Limit velikosti modelu', en: 'Model size limit' },
  { id: 'schema', cs: 'Změna schématu zdroje', en: 'Source schema change' },
  { id: 'up', cs: 'Selhal vstupní dataflow', en: 'Upstream dataflow failed' },
];
const REASONM = Object.fromEntries(REASONS.map((e) => [e.id, e]));

// [pracovní prostor, česky, anglicky, typ, velikost v lednu (MB), plánovaných obnovení za den, gateway, endorsement, štítek, RLS, vlastník]
const ITEMS = [
  ['POL', 'Pojistné smlouvy', 'Policies', 'model', 430, 4, 'PRG', 'cert', 'conf', 1, 'BI'],
  ['POL', 'Smlouvy – staging', 'Policies – staging', 'dataflow', 0, 4, 'PRG', 'promo', 'int', 0, 'BI'],
  ['POL', 'Produkty a tarify', 'Products & tariffs', 'dataflow', 0, 1, 'PRG', 'none', 'none', 0, 'ACT'],
  ['CLM', 'Škody', 'Claims', 'model', 640, 8, 'PRG', 'cert', 'conf', 1, 'BI'],
  ['CLM', 'Škody – staging', 'Claims – staging', 'dataflow', 0, 8, 'PRG', 'promo', 'conf', 0, 'BI'],
  ['CLM', 'Likvidace – SLA', 'Claims handling SLA', 'model', 210, 4, 'BRN', 'promo', 'int', 1, 'CLM'],
  ['CLM', 'Rezervy – denní stav', 'Reserves – daily position', 'dataflow', 0, 2, 'BRN', 'none', 'conf', 0, 'ACT'],
  ['PRM', 'Předpis pojistného', 'Written premium', 'model', 380, 6, 'PRG', 'cert', 'conf', 1, 'FIN'],
  ['PRM', 'Inkaso a upomínky', 'Collection & reminders', 'model', 250, 8, 'BRN', 'promo', 'int', 1, 'FIN'],
  ['PRM', 'Platby – dataflow', 'Payments dataflow', 'dataflow', 0, 8, 'BRN', 'none', 'int', 0, 'FIN'],
  ['FIN', 'Finanční výsledky', 'Financial results', 'model', 290, 2, 'PRG', 'cert', 'conf', 1, 'FIN'],
  ['FIN', 'IFRS 17 – skupiny smluv', 'IFRS 17 – contract groups', 'model', 600, 2, 'PRG', 'promo', 'conf', 1, 'FIN'],
  ['FIN', 'Hlavní kniha – dataflow', 'General ledger dataflow', 'dataflow', 0, 2, 'PRG', 'promo', 'conf', 0, 'FIN'],
  ['FIN', 'Rozpočet a plán', 'Budget & plan', 'model', 60, 1, 'CLD', 'none', 'none', 0, 'FIN'],
  ['ACT', 'Škodní trojúhelníky', 'Loss triangles', 'model', 480, 1, 'PRG', 'promo', 'conf', 1, 'ACT'],
  ['ACT', 'Rezervy a IBNR', 'Reserves & IBNR', 'model', 350, 1, 'PRG', 'none', 'conf', 0, 'ACT'],
  ['ACT', 'Tarifní analýza', 'Pricing analysis', 'model', 180, 2, 'PRG', 'none', 'int', 0, 'ACT'],
  ['DIS', 'Distribuce – prodej', 'Distribution – sales', 'model', 310, 4, 'BRN', 'cert', 'int', 1, 'BI'],
  ['DIS', 'Provize makléřů', 'Broker commissions', 'model', 140, 2, 'BRN', 'promo', 'conf', 1, 'FIN'],
  ['DIS', 'Makléři – dataflow', 'Brokers dataflow', 'dataflow', 0, 4, 'BRN', 'none', 'none', 0, 'NONE'],
  ['DIS', 'Pobočky a agenti', 'Branches & agents', 'model', 70, 1, 'CLD', 'none', 'pub', 0, 'NONE'],
  ['CSV', 'Klientský servis', 'Customer service', 'model', 260, 6, 'CLD', 'cert', 'int', 1, 'CSV'],
  ['CSV', 'Call centrum', 'Call centre', 'model', 190, 8, 'CLD', 'promo', 'int', 0, 'CSV'],
  ['CSV', 'Reklamace a stížnosti', 'Complaints', 'model', 55, 2, 'CLD', 'none', 'none', 0, 'NONE'],
  ['MKT', 'Marketingové kampaně', 'Marketing campaigns', 'model', 150, 2, 'CLD', 'promo', 'int', 0, 'MKT'],
  ['MKT', 'Klienti – CRM', 'Customers – CRM', 'dataflow', 0, 4, 'CLD', 'promo', 'conf', 0, 'MKT'],
  ['MKT', 'Web a konverze', 'Web & conversion', 'model', 95, 4, 'CLD', 'none', 'pub', 0, 'MKT'],
  ['RSK', 'Solvency II – SCR', 'Solvency II – SCR', 'model', 420, 1, 'PRG', 'cert', 'conf', 1, 'RSK'],
  ['RSK', 'Kapitálové požadavky – dataflow', 'Capital requirements dataflow', 'dataflow', 0, 1, 'PRG', 'promo', 'conf', 0, 'RSK'],
  ['RSK', 'Podvody a anomálie', 'Fraud & anomalies', 'model', 230, 4, 'BRN', 'none', 'conf', 0, 'RSK'],
  ['HRP', 'Zaměstnanci a absence', 'Employees & absence', 'model', 85, 1, 'CLD', 'promo', 'conf', 1, 'HR'],
  ['HRP', 'Fluktuace', 'Attrition', 'model', 40, 1, 'CLD', 'none', 'conf', 0, 'HR'],
  ['HRP', 'Mzdy – dataflow', 'Payroll dataflow', 'dataflow', 0, 1, 'PRG', 'none', 'none', 0, 'NONE'],
  ['ITO', 'Provoz BI – monitoring', 'BI operations monitoring', 'model', 45, 8, 'CLD', 'none', 'int', 0, 'BI'],
  ['ITO', 'Incidenty a požadavky', 'Incidents & requests', 'model', 110, 4, 'CLD', 'promo', 'int', 0, 'ITO'],
  ['ITO', 'Licence a využití', 'Licences & usage', 'model', 30, 1, 'CLD', 'none', 'none', 0, 'ITO'],
  ['SHD', 'Číselníky – dataflow', 'Reference data dataflow', 'dataflow', 0, 4, 'PRG', 'cert', 'int', 0, 'BI'],
  ['SHD', 'Kalendář a svátky', 'Calendar & holidays', 'dataflow', 0, 1, 'CLD', 'cert', 'pub', 0, 'BI'],
  ['SHD', 'Geografie a PSČ', 'Geography & postcodes', 'dataflow', 0, 1, 'CLD', 'promo', 'none', 0, 'BI'],
  ['SHD', 'Organizační struktura', 'Organisation structure', 'dataflow', 0, 2, 'PRG', 'none', 'int', 0, 'BI'],
];
const ITEM_LIST = ITEMS.map((r, i) => ({
  id: `I${String(i + 1).padStart(2, '0')}`,
  workspace: r[0],
  cs: r[1],
  en: r[2],
  type: r[3],
  size0: r[4],
  sched: r[5],
  gateway: r[6],
  endorsement: r[7],
  label: r[8],
  rls: r[9],
  owner: r[10],
}));
const ITEM = Object.fromEntries(ITEM_LIST.map((i) => [i.id, i]));
const BIG = 'I04'; // Škody – model, který se blíží limitu Pro

/* ---------- popisky ---------- */
const wsName = (id) => L(WSM[id] || { cs: id, en: id });
const ownerName = (id) => L(OWNERM[id] || { cs: id, en: id });
const gwName = (id) => L(GWM[id] || { cs: id, en: id });
const endName = (id) => L(ENDM[id] || { cs: id, en: id });
const labName = (id) => L(LABM[id] || { cs: id, en: id });
const typeName = (id) => L(TYPEM[id] || { cs: id, en: id });
const reasonName = (id) => L(REASONM[id] || { cs: id, en: id });
const itemName = (id) => L(ITEM[id] || { cs: id, en: id });

/* =====================================================================
   DATA (log obnovení: položka × měsíc; selhání podle důvodu; inventář)
   ===================================================================== */

function build() {
  const rnd = random(20261130);
  const refresh = [];
  const failures = [];
  for (const it of ITEM_LIST) {
    const attrs = { workspace: it.workspace, type: it.type, item: it.id, gateway: it.gateway, endorsement: it.endorsement, label: it.label, owner: it.owner };
    const growthRate = it.id === BIG ? 0.0405 : it.id === 'I12' ? 0.015 : 0.004 + rnd() * 0.008;
    const dfBase = 3 + rnd() * 5;
    const carry = {};
    let size = it.size0;
    for (const m of MONTHS) {
      const days = DAYS[m - 1];
      if (m > 1) size *= 1 + growthRate * jitter(rnd, 0.15);
      const runs = it.sched * days + (rnd() < 0.2 ? Math.round(rnd() * 3) : 0);
      const ratioSize = size / LIMIT_MB;
      // pravděpodobnosti selhání podle důvodu
      const base = it.type === 'model' ? 0.0055 : 0.008;
      const probs = {
        timeout: base * (it.type === 'model' ? 0.34 : 0.4),
        cred: base * 0.26 + (it.gateway === 'CLD' && m === 2 ? 0.03 : 0),
        schema: base * 0.22,
        up: it.type === 'dataflow' ? base * 0.05 : base * 0.18,
        gw: 0,
        size: 0,
      };
      if (it.gateway === 'BRN') probs.gw = m <= 6 ? 0.012 : [0.035, 0.065, 0.1, 0.095, 0.085][m - 7];
      if (it.id === BIG && ratioSize > 0.85) probs.size = (ratioSize - 0.85) * 0.6;
      let fails = 0;
      for (const r of REASONS) {
        carry[r.id] = (carry[r.id] || 0) + runs * probs[r.id] * jitter(rnd, 0.35);
        const n = Math.min(runs - fails, Math.floor(carry[r.id]));
        if (n > 0) {
          carry[r.id] -= n;
          fails += n;
          failures.push({ month: m, ...attrs, reason: r.id, n });
        }
      }
      const dur =
        (it.type === 'model' ? 2.2 + size * 0.011 : dfBase) * (1 + 0.012 * (m - 1)) * (it.gateway === 'BRN' && m >= 7 ? 1.25 : 1) * jitter(rnd, 0.05);
      refresh.push({ month: m, ...attrs, sched: it.sched, runs, fails, minTot: Math.round(runs * dur), size: it.type === 'model' ? Math.round(size) : 0 });
    }
  }
  const inventory = ITEM_LIST.map((it) => ({
    workspace: it.workspace,
    type: it.type,
    item: it.id,
    gateway: it.gateway,
    endorsement: it.endorsement,
    label: it.label,
    owner: it.owner,
    rls: it.type === 'model' ? it.rls : -1,
    sched: it.sched,
  }));
  const arch = [];
  for (const v of ['today', 'fabric', 'azure']) for (const n of NODES) arch.push({ variant: v, node: n.id });
  return { refresh, failures, inventory, arch };
}

/* =====================================================================
   ARCHITEKTURA – tři varianty (obsah převzat z dřívější ukázky platformy)
   ===================================================================== */

const VARIANTS = [
  { id: 'today', cs: 'Dnes (M365 + Power BI Pro)', en: 'Today (M365 + Power BI Pro)' },
  { id: 'fabric', cs: 'Microsoft Fabric', en: 'Microsoft Fabric' },
  { id: 'azure', cs: 'Azure + Power BI', en: 'Azure + Power BI' },
];
const VARM = Object.fromEntries(VARIANTS.map((v) => [v.id, v]));

const STAGES = [
  { id: 'src', label: T('Zdroje', 'Sources') },
  { id: 'ingest', label: T('Načtení', 'Ingest') },
  { id: 'bronze', label: T('Bronze', 'Bronze'), sub: T('surová data', 'raw') },
  { id: 'silver', label: T('Silver', 'Silver'), sub: T('vyčištěná', 'cleaned') },
  { id: 'gold', label: T('Gold', 'Gold'), sub: T('pro reporting', 'for reporting') },
  { id: 'model', label: T('Model', 'Model'), sub: T('sémantická vrstva', 'semantic layer') },
  { id: 'use', label: T('Použití', 'Consumption') },
];

const same = (v) => ({ today: v, fabric: v, azure: v });

const NODES = [
  {
    id: 'core', stage: 'src', kind: 'src', name: T('Pojistný systém', 'Core insurance system'),
    tech: same(T('SQL Server (on-prem)', 'SQL Server (on-prem)')),
    desc: T('Smlouvy, předpis, inkaso a škody – hlavní zdroj faktů.', 'Policies, premiums, collection and claims — the main source of facts.'),
  },
  {
    id: 'crm', stage: 'src', kind: 'src', name: T('CRM', 'CRM'),
    tech: same(T('Cloudová aplikace (REST API)', 'Cloud app (REST API)')),
    desc: T('Klienti, obchodní případy a kampaně.', 'Customers, opportunities and campaigns.'),
  },
  {
    id: 'sp', stage: 'src', kind: 'src', name: T('SharePoint a Excel', 'SharePoint & Excel'),
    tech: same(T('Plány, číselníky, komentáře', 'Plans, mappings, comments')),
    desc: T('Ručně spravovaná data. Jasný vlastník, pevná struktura a validace v SharePoint seznamu místo volných Excelů.', 'Manually maintained data. A clear owner, a fixed structure and validation in a SharePoint list instead of loose Excel files.'),
  },
  {
    id: 'dwh', stage: 'src', kind: 'src', name: T('Likvidace škod (export)', 'Claims handling (export)'),
    tech: same(T('Denní export CSV', 'Daily CSV export')),
    desc: T('Škodní události, likvidátoři a důvody zpoždění pro provoz.', 'Claim events, adjusters and delay reasons for operations.'),
  },
  {
    id: 'ingest', stage: 'ingest', kind: 'proc', name: T('Načítání', 'Ingestion'),
    tech: {
      today: T('Dataflow Gen1 + on-premises data gateway', 'Dataflow Gen1 + on-premises data gateway'),
      fabric: T('Data Factory pipeline, Dataflow Gen2', 'Data Factory pipeline, Dataflow Gen2'),
      azure: T('Azure Data Factory (self-hosted IR)', 'Azure Data Factory (self-hosted IR)'),
    },
    desc: T('Pravidelně stahuje data ze zdrojů – ideálně jen změny (inkrementálně) a s logem každého běhu.', 'Pulls data from the sources on a schedule — ideally only changes (incremental), with a log of every run.'),
    note: {
      today: T('Gateway běží na serveru ve firmě. Licence Pro dovolí až 8 plánovaných obnovení denně. Provozní stránka ukazuje, co se stane, když gateway vypadne.', 'The gateway runs on an on-prem server. A Pro licence allows up to 8 scheduled refreshes a day. The Operations page shows what happens when the gateway drops out.'),
      fabric: T('Pipeline řídí pořadí kroků, Dataflow Gen2 transformuje v Power Query a zapisuje rovnou do Lakehouse nebo Warehouse.', 'Pipelines orchestrate the steps; Dataflow Gen2 transforms in Power Query and writes straight to a Lakehouse or Warehouse.'),
      azure: T('Self-hosted integration runtime nahrazuje gateway, hesla a klíče jsou v Azure Key Vault.', 'A self-hosted integration runtime replaces the gateway; passwords and keys live in Azure Key Vault.'),
    },
    migrate: T('Power Query (M) z dataflow Gen1 jde převzít do Dataflow Gen2 – logika se nepíše znovu.', 'Power Query (M) from Gen1 dataflows carries over to Dataflow Gen2 — the logic is not rewritten.'),
  },
  {
    id: 'bronze', stage: 'bronze', kind: 'store', name: T('Surová data', 'Raw data'),
    tech: {
      today: T('Staging dataflow (bez historie)', 'Staging dataflow (no history)'),
      fabric: T('Lakehouse v OneLake (Files + Delta)', 'Lakehouse in OneLake (Files + Delta)'),
      azure: T('ADLS Gen2 – raw zóna (Parquet)', 'ADLS Gen2 — raw zone (Parquet)'),
    },
    desc: T('Kopie zdroje 1 : 1, nic se tu neopravuje. Slouží k dohledání, odkud číslo přišlo, a k opakovanému zpracování.', 'A 1:1 copy of the source; nothing gets fixed here. Used to trace where a number came from and to reprocess.'),
    note: {
      today: T('Bez skladu se historie nedrží – každé obnovení data přepíše. Propojené a počítané entity dataflow navíc vyžadují Premium nebo Fabric.', 'Without a warehouse no history is kept — every refresh overwrites the data. Linked and computed dataflow entities also need Premium or Fabric.'),
      fabric: T('Jedna kopie dat v OneLake ve formátu Delta Parquet, čitelná pro SQL, Spark i Power BI.', 'One copy of the data in OneLake, in Delta Parquet, readable by SQL, Spark and Power BI.'),
      azure: T('Levné úložiště s oddělenými zónami a přístupem přes Entra ID a managed identity.', 'Cheap storage with separate zones and access via Entra ID and managed identity.'),
    },
    migrate: T('Už dnes oddělit „načti“ a „uprav“ do samostatných dotazů – ve Fabric se z nich stanou dvě vrstvy.', 'Keep "load" and "transform" in separate queries today — in Fabric they become two layers.'),
  },
  {
    id: 'silver', stage: 'silver', kind: 'store', name: T('Vyčištěná data', 'Cleaned data'),
    tech: {
      today: T('Power Query: typy, názvy, duplicity', 'Power Query: types, names, duplicates'),
      fabric: T('Lakehouse – Delta tabulky (notebook / Dataflow Gen2)', 'Lakehouse — Delta tables (notebook / Dataflow Gen2)'),
      azure: T('Azure SQL Database – schéma silver (MERGE)', 'Azure SQL Database — silver schema (MERGE)'),
    },
    desc: T('Sjednocené datové typy, názvy a číselníky, odstraněné duplicity a kontrola kvality po každém načtení.', 'Consistent data types, names and code lists, duplicates removed and a quality check after every load.'),
    note: {
      today: T('Čištění je v Power Query. Patří jen do sdíleného dataflow – kopie stejných kroků v různých reportech se časem rozejdou.', 'Cleaning lives in Power Query. It belongs in the shared dataflow only — copies of the same steps in different reports drift apart over time.'),
      fabric: T('Inkrementální MERGE do Delta tabulek, testy kvality v notebooku nebo v pipeline.', 'Incremental MERGE into Delta tables, quality tests in a notebook or pipeline.'),
      azure: T('T-SQL MERGE ze stage tabulek a kontrolní součty proti zdrojovému systému.', 'T-SQL MERGE from staging tables and control totals against the source system.'),
    },
    migrate: T('Jmenná konvence (dim_, fact_, jednotný jazyk a tvar názvů) od prvního dne – při migraci se názvy nemění.', 'A naming convention (dim_, fact_, one language and style) from day one — names do not change during migration.'),
  },
  {
    id: 'gold', stage: 'gold', kind: 'store', name: T('Datový sklad (hvězda)', 'Data warehouse (star)'),
    tech: {
      today: T('Dataflow: dimenze a fakta', 'Dataflow: dimensions and facts'),
      fabric: T('Fabric Warehouse – hvězdicové schéma (T-SQL)', 'Fabric Warehouse — star schema (T-SQL)'),
      azure: T('Azure SQL Database – schéma gold (pohledy)', 'Azure SQL Database — gold schema (views)'),
    },
    desc: T('Dimenze a faktové tabulky připravené pro reporting. Jedna verze pravdy pro Power BI, Qlik, Excel i AI.', 'Dimensions and fact tables ready for reporting. One version of the truth for Power BI, Qlik, Excel and AI.'),
    note: {
      today: T('Bez SQL vrstvy ji Qlik nevidí – čte přímo ze zdrojů a stejná logika vzniká podruhé.', 'Without a SQL layer Qlik cannot see it — it reads the sources directly and the same logic gets built twice.'),
      fabric: T('SQL endpoint pro Qlik a Excel, Direct Lake pro Power BI bez kopírování dat.', 'A SQL endpoint for Qlik and Excel, Direct Lake for Power BI without copying data.'),
      azure: T('Pohledy nad silver vrstvou, oprávnění po schématech a read-only přístup pro nástroje i agenta.', 'Views over the silver layer, schema-level permissions and read-only access for tools and the agent.'),
    },
    migrate: T('Logiku tlačit co nejvíc proti proudu: co je v SQL, slouží všem nástrojům. V DAX zůstávají jen míry.', 'Push logic upstream: whatever lives in SQL serves every tool. DAX keeps only the measures.'),
  },
  {
    id: 'model', stage: 'model', kind: 'model', name: T('Sémantický model', 'Semantic model'),
    tech: {
      today: T('Sdílený model (Import, do 1 GB)', 'Shared model (Import, up to 1 GB)'),
      fabric: T('Semantic model v režimu Direct Lake', 'Semantic model in Direct Lake mode'),
      azure: T('Semantic model (Import) v Power BI Pro', 'Semantic model (Import) in Power BI Pro'),
    },
    desc: T('Vztahy, míry, popisy, synonyma a RLS. Jedna definice předpisu, škodního poměru a plnění plánu pro všechny reporty i AI.', 'Relationships, measures, descriptions, synonyms and RLS. One definition of written premium, loss ratio and plan attainment for every report and for AI.'),
    note: {
      today: T('Jeden sdílený model a tenké reporty nad ním – ne vlastní model v každém souboru .pbix. Model Škody je už na 94 % limitu 1 GB.', 'One shared model with thin reports on top — not a separate model in every .pbix file. The Claims model is already at 94% of the 1 GB limit.'),
      fabric: T('Direct Lake čte Delta tabulky z OneLake – bez plného importu při každém obnovení.', 'Direct Lake reads Delta tables from OneLake — no full import on every refresh.'),
      azure: T('Import z Azure SQL. Větší model nebo častější obnovení by už vyžadovaly kapacitu.', 'Import from Azure SQL. A larger model or more frequent refreshes would require capacity.'),
    },
    migrate: T('Tenké reporty napojené na sdílený model: když se model změní, reporty se jen přepojí.', 'Thin reports bound to a shared model: when the model changes, reports are simply rebound.'),
  },
  {
    id: 'pbi', stage: 'use', kind: 'use', name: T('Power BI reporty', 'Power BI reports'),
    tech: {
      today: T('Pracovní prostor Pro', 'Pro workspace'),
      fabric: T('Pracovní prostor na kapacitě Fabric', 'Workspace on Fabric capacity'),
      azure: T('Pracovní prostor Pro', 'Pro workspace'),
    },
    desc: T('Reporty pro obchod, škody, finance a aktuáře nad jedním modelem, s certifikací a RLS.', 'Reports for sales, claims, finance and actuaries over one model, certified and with RLS.'),
    note: {
      today: T('Power BI Pro je součástí Microsoft 365 E5 – sdílení bez dalších licencí.', 'Power BI Pro is included in Microsoft 365 E5 — sharing needs no extra licences.'),
      fabric: T('Od kapacity F64 čtenáři licenci Pro nepotřebují, u menších kapacit ano (E5 ji obsahuje).', 'From F64 up, viewers need no Pro licence; on smaller capacities they do (E5 includes it).'),
      azure: T('Stejné reporty jako dnes, jen nad stabilním zdrojem z datového skladu.', 'The same reports as today, just on a stable source from the warehouse.'),
    },
  },
  {
    id: 'excel', stage: 'use', kind: 'use', name: T('Excel', 'Excel'),
    tech: same(T('Analyzovat v Excelu (živé připojení)', 'Analyze in Excel (live connection)')),
    desc: T('Kontingenční tabulky nad stejným modelem – stejná čísla jako v reportu, žádné ruční exporty.', 'PivotTables over the same model — the same numbers as the report, no manual exports.'),
  },
  {
    id: 'qlik', stage: 'use', kind: 'use', name: T('Qlik Sense', 'Qlik Sense'),
    tech: {
      today: T('Vlastní načítání ze zdrojů (QVD)', 'Own loads from sources (QVD)'),
      fabric: T('Čte gold přes SQL endpoint', 'Reads gold via the SQL endpoint'),
      azure: T('Čte gold z Azure SQL', 'Reads gold from Azure SQL'),
    },
    desc: T('Asociativní analýza pro provoz a škodní události.', 'Associative analysis for operations and claim events.'),
    note: {
      today: T('Logika je ve skriptu podruhé – riziko, že Qlik a Power BI ukážou jiná čísla.', 'The logic lives in the script a second time — a risk that Qlik and Power BI show different numbers.'),
      fabric: T('Stejný gold jako Power BI – oba nástroje ukazují stejná čísla.', 'The same gold layer as Power BI — both tools show the same numbers.'),
      azure: T('Stejný gold jako Power BI – oba nástroje ukazují stejná čísla.', 'The same gold layer as Power BI — both tools show the same numbers.'),
    },
  },
  {
    id: 'ai', stage: 'use', kind: 'ai', name: T('AI agent', 'AI agent'), unavailable: ['today'],
    tech: {
      today: T('Nedostupné – potřebuje kapacitu F2+', 'Not available — needs F2+ capacity'),
      fabric: T('Fabric data agent, Copilot v Power BI', 'Fabric data agent, Copilot in Power BI'),
      azure: T('Vlastní agent v Microsoft Foundry', 'Custom agent in Microsoft Foundry'),
    },
    desc: T('Odpovídá na otázky v přirozeném jazyce nad schválenými daty – se stejnými mírami a oprávněními jako reporty.', 'Answers natural-language questions over approved data — with the same measures and permissions as the reports.'),
    note: {
      today: T('Copilot v Power BI i Fabric data agent vyžadují placenou kapacitu Fabric F2+ (nebo Premium P1+). Model se ale na AI dá připravit už teď – popisy, synonyma, čisté názvy.', 'Copilot in Power BI and Fabric data agents need paid Fabric capacity F2+ (or Premium P1+). The model can still be prepared for AI now — descriptions, synonyms, clean names.'),
      fabric: T('Fabric data agent nad Lakehouse, Warehouse nebo semantic modelem – nad stejnou gold vrstvou jako reporty.', 'A Fabric data agent over a Lakehouse, Warehouse or semantic model — on the same gold layer as the reports.'),
      azure: T('Model z Azure OpenAI + nástroj, který dotazuje gold vrstvu přes read-only účet. Klíče zůstávají na serveru, nikdy v prohlížeči.', 'An Azure OpenAI model plus a tool that queries the gold layer through a read-only account. Keys stay on the server, never in the browser.'),
    },
    migrate: T('Připravenost na AI začíná dnes: čisté názvy, popisy, synonyma a ověřené odpovědi.', 'AI readiness starts today: clean names, descriptions, synonyms and verified answers.'),
  },
];
const NODEM = Object.fromEntries(NODES.map((n) => [n.id, n]));
const nodeName = (id) => L(NODEM[id] ? NODEM[id].name : T(id, id));
const STAGE_OF = Object.fromEntries(NODES.map((n) => [n.id, STAGES.findIndex((s) => s.id === n.stage)]));

const BASE_EDGES = [
  ['core', 'ingest'], ['crm', 'ingest'], ['sp', 'ingest'], ['dwh', 'ingest'],
  ['ingest', 'bronze'], ['bronze', 'silver'], ['silver', 'gold'], ['gold', 'model'],
  ['model', 'pbi'], ['model', 'excel'],
];
const VARIANT_EDGES = {
  today: [['core', 'qlik', 'bypass'], ['dwh', 'qlik', 'bypass']],
  fabric: [['gold', 'qlik'], ['gold', 'ai'], ['model', 'ai']],
  azure: [['gold', 'qlik'], ['gold', 'ai']],
};
const edgesFor = (variant) => [...BASE_EDGES, ...VARIANT_EDGES[variant]].map(([from, to, kind]) => ({ from, to, bypass: kind === 'bypass' }));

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

const PROFILE = {
  today: {
    cost: T('Bez dalších licencí – Power BI Pro je součástí E5.', 'No extra licences — Power BI Pro is included in E5.'),
    scale: T('Model do 1 GB, 8 obnovení denně, bez historie dat.', 'Models up to 1 GB, 8 refreshes a day, no data history.'),
    upkeep: T('Jednoduchá správa, ale logika se snadno rozleze do reportů.', 'Simple to run, but logic easily spreads into reports.'),
    ai: T('Copilot ani data agent nejsou k dispozici.', 'No Copilot and no data agents.'),
  },
  fabric: {
    cost: T('Kapacita F2+ placená průběžně nebo rezervovaná; průběžnou jde pozastavit.', 'F2+ capacity, pay-as-you-go or reserved; pay-as-you-go can be paused.'),
    scale: T('OneLake, Direct Lake, SQL i Spark nad jednou kopií dat.', 'OneLake, Direct Lake, SQL and Spark over one copy of the data.'),
    upkeep: T('Jedna platforma a jedna správa – vhodné i pro malý tým.', 'One platform, one place to manage — fits a small team too.'),
    ai: T('Copilot v Power BI a Fabric data agent.', 'Copilot in Power BI and Fabric data agents.'),
  },
  azure: {
    cost: T('Platí se za každou službu zvlášť (Data Factory, SQL, úložiště).', 'Pay per service (Data Factory, SQL, storage).'),
    scale: T('Každá vrstva škáluje samostatně, plná kontrola.', 'Each layer scales on its own, full control.'),
    upkeep: T('Víc služeb = víc správy (síť, identity, Key Vault).', 'More services = more to manage (network, identity, Key Vault).'),
    ai: T('Vlastní agent v Microsoft Foundry – vyžaduje vývoj.', 'A custom agent in Microsoft Foundry — requires development.'),
  },
};
const PROFILE_ROWS = [
  ['cost', T('Náklady', 'Cost')],
  ['scale', T('Škálování', 'Scalability')],
  ['upkeep', T('Údržba', 'Maintenance')],
  ['ai', T('AI', 'AI')],
];

const GOVERNANCE = [
  same(T('Entra ID skupiny', 'Entra ID groups')),
  same(T('RLS v modelu', 'RLS in the model')),
  same(T('Citlivostní štítky (Purview)', 'Sensitivity labels (Purview)')),
  same(T('Certifikované modely', 'Certified models')),
  { today: T('Lineage v Power BI', 'Lineage in Power BI'), fabric: T('OneLake katalog', 'OneLake catalog'), azure: T('Microsoft Purview Data Map', 'Microsoft Purview Data Map') },
  { today: T('Pověření v gateway', 'Gateway credentials'), fabric: T('Sdílená připojení', 'Shared connections'), azure: T('Key Vault + managed identity', 'Key Vault + managed identity') },
  same(T('Jmenné konvence a popisy', 'Naming conventions & descriptions')),
];

const variantOf = (q) => {
  const v = q.values('variant');
  return v && v.size ? [...v][0] : 'today';
};
const nodeOf = (q) => {
  const v = q.values('node');
  return v && v.size ? [...v][0] : 'gold';
};

/* ---------- vlastní vizuál: diagram architektury ---------- */

const KIND_COLOR = (theme) => ({ src: theme.ui.ref, proc: theme.data[3], store: theme.data[0], model: theme.data[2], use: theme.data[5], ai: theme.data[4] });

function archVisual(host, ctx, d) {
  const { variant, node, engine } = d;
  const edges = edgesFor(variant);
  const { up, down } = lineage(edges, node);
  const inLine = (id) => id === node || up.has(id) || down.has(id);
  const kindColor = KIND_COLOR(ctx.theme);
  const narrow = host.clientWidth < 640;
  const wrap = el('div', { class: `tv-arch${narrow ? ' is-narrow' : ''}` });
  host.append(wrap);
  const legend = el(
    'p',
    { class: 'tv-legend' },
    el('span', { class: 'tv-lg is-flow' }, L(T('tok dat', 'data flow'))),
    el('span', { class: 'tv-lg is-line' }, L(T('lineage vybraného uzlu', 'lineage of the selected node'))),
    variant === 'today' ? el('span', { class: 'tv-lg is-bypass' }, L(T('obchvat mimo sklad', 'bypass around the warehouse'))) : null
  );
  const board = el('div', { class: 'tv-board' });
  for (const stage of STAGES) {
    const nodes = el('div', { class: 'tv-nodes' });
    for (const n of NODES.filter((x) => x.stage === stage.id)) {
      const sel = n.id === node;
      const lin = inLine(n.id);
      const na = (n.unavailable || []).includes(variant);
      const bypass = variant === 'today' && n.id === 'qlik';
      const b = el(
        'button',
        {
          type: 'button',
          class: `tv-node${sel ? ' is-sel' : ''}${lin ? ' is-lin' : ''}${!lin ? ' is-dim' : ''}${na ? ' is-na' : ''}`,
          style: `--c:${kindColor[n.kind]}`,
          'aria-pressed': String(sel),
          'data-id': n.id,
          'data-fk': `node-${n.id}`,
        },
        el('span', { class: 'tv-node-name' }, L(n.name)),
        el('span', { class: 'tv-node-tech' }, L(n.tech[variant])),
        bypass ? el('span', { class: 'tv-node-flag' }, `⚠ ${L(T('čte přímo ze zdrojů', 'reads sources directly'))}`) : null,
        na ? el('span', { class: 'tv-node-flag' }, `✕ ${L(T('nedostupné', 'not available'))}`) : null
      );
      b.addEventListener('click', () => engine.setValues('node', [n.id]));
      nodes.append(b);
    }
    board.append(el('div', { class: 'tv-col' }, el('p', { class: 'tv-stage' }, L(stage.label), stage.sub ? el('small', {}, L(stage.sub)) : null), nodes));
  }
  wrap.append(legend, board);
  if (narrow) return;

  // čáry toku dat (po rozložení: měří se skutečné pozice uzlů)
  const svg = svgEl('svg', { class: 'tv-edges', 'aria-hidden': 'true' });
  board.prepend(svg);
  const br = board.getBoundingClientRect();
  const pos = {};
  board.querySelectorAll('.tv-node').forEach((b) => {
    const r = b.getBoundingClientRect();
    pos[b.dataset.id] = { l: r.left - br.left, r: r.right - br.left, y: r.top - br.top + r.height / 2 };
  });
  svg.setAttribute('width', board.scrollWidth);
  svg.setAttribute('height', board.scrollHeight);
  const defs = svgEl('defs', {}, svg);
  const marker = (id, color) => {
    const m = svgEl('marker', { id, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto' }, defs);
    svgEl('path', { d: 'M0,0L8,4L0,8z', fill: color }, m);
  };
  const uid = `${ctx.id}-m`;
  const cFlow = ctx.theme.mode === 'dark' ? '#6e7076' : '#b3b0ad';
  const cLine = ctx.theme.primary;
  const cByp = ctx.theme.data[1];
  marker(`${uid}-f`, cFlow);
  marker(`${uid}-l`, cLine);
  marker(`${uid}-b`, cByp);
  const onLine = (e) => (e.from === node || up.has(e.from)) && (e.to === node || up.has(e.to)) || (e.from === node || down.has(e.from)) && (e.to === node || down.has(e.to));
  const laneBase = board.scrollHeight - 12;
  let lane = 0;
  const ordered = edges.map((e) => ({ e, lin: onLine(e) })).sort((a, b) => Number(a.lin) - Number(b.lin));
  for (const { e, lin } of ordered) {
    const a = pos[e.from];
    const b = pos[e.to];
    if (!a || !b) continue;
    let dPath;
    if (STAGE_OF[e.to] - STAGE_OF[e.from] <= 1) {
      const mx = (a.r + b.l) / 2;
      dPath = `M${a.r},${a.y}C${mx},${a.y} ${mx},${b.y} ${b.l - 2},${b.y}`;
    } else {
      const yb = laneBase - (lane % 3) * 7;
      const xv = b.l - 8 - (lane % 3) * 3;
      lane++;
      dPath = `M${a.r},${a.y}H${a.r + 8}V${yb}H${xv}V${b.y}H${b.l - 2}`;
    }
    const color = lin ? cLine : e.bypass ? cByp : cFlow;
    svgEl(
      'path',
      {
        d: dPath,
        fill: 'none',
        stroke: color,
        'stroke-width': lin ? 2.2 : 1.4,
        'stroke-linejoin': 'round',
        'stroke-dasharray': e.bypass ? '5 3' : '',
        opacity: lin || (!lin && !e.bypass) ? (lin ? 1 : 0.7) : 0.85,
        'marker-end': `url(#${uid}-${lin ? 'l' : e.bypass ? 'b' : 'f'})`,
      },
      svg
    );
  }
}

function archTable(variant) {
  return {
    columns: [L(T('Vrstva', 'Layer')), L(T('Uzel', 'Node')), L(T('Technologie', 'Technology')), L(T('Omezení', 'Limits')), L(T('Tip pro migraci', 'Migration tip'))],
    rows: NODES.map((n) => [L((STAGES.find((s) => s.id === n.stage) || {}).label), L(n.name), L(n.tech[variant]), n.note ? L(n.note[variant]) : '—', n.migrate ? L(n.migrate) : '—']),
  };
}

function detailVisual(host, d) {
  const { variant, node } = d;
  const n = NODEM[node];
  const edges = edgesFor(variant);
  const { up, down } = lineage(edges, node);
  const ins = edges.filter((e) => e.to === node).map((e) => nodeName(e.from));
  const outs = edges.filter((e) => e.from === node).map((e) => nodeName(e.to));
  const stage = STAGES.find((s) => s.id === n.stage);
  const na = (n.unavailable || []).includes(variant);
  const box = (cls, title, text) => (text ? el('section', { class: `tv-box ${cls}` }, el('h4', {}, L(title)), el('p', {}, L(text))) : null);
  const wrap = el(
    'div',
    { class: 'tv-detail' },
    el('p', { class: 'tv-kick' }, `${L(stage.label)} · ${L(VARM[variant])}`),
    el('h4', { class: 'tv-dh' }, L(n.name), na ? el('span', { class: 'tv-badge' }, L(T('nedostupné', 'not available'))) : null),
    el('p', { class: 'tv-tech' }, el('strong', {}, `${L(T('Technologie', 'Technology'))}: `), L(n.tech[variant])),
    el('p', { class: 'tv-desc' }, L(n.desc)),
    el(
      'div',
      { class: 'tv-boxes' },
      box('is-limit', T('Omezení a poznámky', 'Limits and notes'), n.note ? n.note[variant] : null),
      box('is-tip', T('Jak stavět dnes, aby šlo migrovat', 'How to build today so it migrates'), n.migrate)
    ),
    el(
      'p',
      { class: 'tv-io' },
      el('strong', {}, `${L(T('Vstupy', 'Inputs'))}: `),
      ins.length ? ins.join(', ') : L(T('žádné', 'none')),
      el('span', { class: 'tv-sep' }, '·'),
      el('strong', {}, `${L(T('Výstupy', 'Outputs'))}: `),
      outs.length ? outs.join(', ') : L(T('žádné', 'none')),
      el('span', { class: 'tv-sep' }, '·'),
      `${L(T('lineage', 'lineage'))}: ${up.size} ${L(T('proti proudu', 'upstream'))}, ${down.size} ${L(T('po proudu', 'downstream'))}`
    )
  );
  host.append(el('div', { class: 'tv-scroll' }, wrap));
}

function profileVisual(host, d) {
  const { variant } = d;
  const rows = PROFILE_ROWS.map(([key, label]) => el('div', { class: 'tv-prow' }, el('dt', {}, L(label)), el('dd', {}, L(PROFILE[variant][key]))));
  host.append(el('div', { class: 'tv-scroll' }, el('p', { class: 'tv-kick' }, L(VARM[variant])), el('dl', { class: 'tv-profile' }, ...rows)));
}

const GOV_LAYERS = [T('Identita', 'Identity'), T('Řádky', 'Rows'), T('Data', 'Data'), T('Důvěra', 'Trust'), T('Katalog a lineage', 'Catalogue & lineage'), T('Tajemství', 'Secrets'), T('Konvence', 'Convention')];

function govLayersVisual(host) {
  const th = (txt) => el('th', { scope: 'col' }, txt);
  const head = el('tr', {}, th(L(T('Vrstva', 'Layer'))), ...['today', 'fabric', 'azure'].map((v) => th(L(VARM[v]).replace(/ \(.*\)/, ''))));
  const body = GOVERNANCE.map((g, i) => {
    const allSame = g.today === g.fabric && g.fabric === g.azure;
    return el(
      'tr',
      {},
      el('th', { scope: 'row' }, L(GOV_LAYERS[i])),
      allSame ? el('td', { colspan: 3, class: 'is-same' }, L(g.today)) : null,
      !allSame ? el('td', {}, L(g.today)) : null,
      !allSame ? el('td', {}, L(g.fabric)) : null,
      !allSame ? el('td', {}, L(g.azure)) : null
    );
  });
  host.append(el('div', { class: 'tv-scroll' }, el('table', { class: 'tv-gov' }, el('thead', {}, head), el('tbody', {}, ...body))));
}

/* =====================================================================
   MÍRY
   ===================================================================== */

const REF = 'refresh';

/** Základní míry nad logem obnovení pro aktuální kontext filtrů. */
function ops(q, opts = {}) {
  const rows = q.rows(REF, opts);
  const runs = sum(rows, 'runs');
  const fails = sum(rows, 'fails');
  const min = sum(rows, 'minTot');
  return { rows, runs, fails, rate: ratio(runs - fails, runs), avg: ratio(min, runs) };
}
const monthly = (rows) => {
  const g = group(rows, 'month', ['runs', 'fails', 'minTot']);
  return MONTHS.filter((m) => g.has(m)).map((m) => ({ m, ...g.get(m) }));
};
/** Velikosti modelů v posledním vybraném měsíci. */
function sizes(rows) {
  const models = rows.filter((r) => r.type === 'model');
  if (!models.length) return { last: null, list: [] };
  const last = Math.max(...models.map((r) => r.month));
  const list = group(models.filter((r) => r.month === last), 'item', ['size']);
  return { last, list: [...list.entries()].map(([item, v]) => ({ item, size: v.size })).sort((a, b) => b.size - a.size) };
}
/** Governance míry nad inventářem. */
function gov(q, opts = {}) {
  const rows = q.rows('inventory', opts);
  const n = rows.length;
  const models = rows.filter((r) => r.type === 'model');
  const cert = rows.filter((r) => r.endorsement === 'cert').length;
  const promo = rows.filter((r) => r.endorsement === 'promo').length;
  const labelled = rows.filter((r) => r.label !== 'none').length;
  const rls = models.filter((r) => r.rls === 1).length;
  const noOwner = rows.filter((r) => r.owner === 'NONE').length;
  return { rows, n, models: models.length, cert, promo, labelled, rls, noOwner, certPct: ratio(cert, n), labelPct: ratio(labelled, n), rlsPct: ratio(rls, models.length) };
}

const live = (fn) => (engine) => fn(engine.query('__about'));
const mins = (v) => (Number.isFinite(v) ? `${fixed(v, 1)} min` : '—');
const dir = (v) => (!Number.isFinite(v) || Math.abs(v) < 1e-9 ? 'flat' : v > 0 ? 'up' : 'down');
const EMPTY = { empty: true };

/* =====================================================================
   SLICERY
   ===================================================================== */
const sl = (id, field, title, at, extra = {}) => ({ id, kind: 'slicer', field, title, at, ...extra });

/* =====================================================================
   STRÁNKA 1 – ARCHITEKTURA
   ===================================================================== */

const archPage = {
  id: 'architektura',
  title: T('Architektura', 'Architecture'),
  minRow: 58,
  visuals: [
    sl('s-variant', 'variant', T('Varianta platformy · Dnes = M365 + Power BI Pro, Azure = Azure + Power BI', 'Platform variant · Today = M365 + Power BI Pro, Azure = Azure + Power BI'), [0, 0, 12, 1], { style: 'tiles', multi: false, force: true, table: 'arch' }),
    {
      id: 'v-arch',
      kind: 'custom',
      title: T('Datová platforma: od zdroje po použití', 'Data platform: from source to use'),
      subtitle: T('Medallion bronze → silver → gold, jeden sdílený model a jeden sklad pro Power BI, Qlik, Excel i AI agenta', 'Medallion bronze → silver → gold, one shared model and one warehouse for Power BI, Qlik, Excel and an AI agent'),
      at: [0, 1, 12, 6],
      mh: 640,
      data(q, h) {
        const d = { variant: variantOf(q), node: nodeOf(q), engine: h.engine };
        return {
          render: (host, ctx) => archVisual(host, ctx, d),
          table: archTable(d.variant),
        };
      },
    },
    {
      id: 'v-detail',
      kind: 'custom',
      title: T('Detail vybraného uzlu', 'Selected node detail'),
      subtitle: T('Technologie, omezení a tip pro migraci – klepněte na uzel v diagramu', 'Technology, limits and migration tip – tap a node in the diagram'),
      at: [0, 7, 7, 4],
      mh: 330,
      data(q) {
        const d = { variant: variantOf(q), node: nodeOf(q) };
        return { render: (host) => detailVisual(host, d), table: archTable(d.variant) };
      },
    },
    {
      id: 'v-profile',
      kind: 'custom',
      title: T('Platforma v kostce', 'Platform at a glance'),
      subtitle: T('Náklady, škálování, údržba a AI ve zvolené variantě', 'Cost, scalability, maintenance and AI in the chosen variant'),
      at: [7, 7, 5, 4],
      mh: 270,
      data(q) {
        const d = { variant: variantOf(q) };
        return {
          render: (host) => profileVisual(host, d),
          table: { columns: ['', L(VARM[d.variant])], rows: PROFILE_ROWS.map(([k, label]) => [L(label), L(PROFILE[d.variant][k])]) },
        };
      },
    },
  ],
};

/* =====================================================================
   STRÁNKA 2 – PROVOZ OBNOVOVÁNÍ
   ===================================================================== */

const opsPage = {
  id: 'provoz',
  title: T('Provoz obnovování', 'Refresh operations'),
  minRow: 58,
  visuals: [
    sl('s-month', 'month', T('Měsíc 2026', 'Month 2026'), [0, 0, 3, 1], { style: 'dropdown' }),
    sl('s-ws', 'workspace', T('Pracovní prostor', 'Workspace'), [3, 0, 3, 1], { style: 'dropdown', search: true }),
    sl('s-type', 'type', T('Typ položky', 'Item type'), [6, 0, 3, 1], { style: 'tiles' }),
    sl('s-gw', 'gateway', T('Zdroj / gateway', 'Source / gateway'), [9, 0, 3, 1], { style: 'dropdown' }),
    {
      id: 'c-rate',
      kind: 'card',
      title: T('Úspěšnost obnovení', 'Refresh success rate'),
      at: [0, 1, 3, 2],
      data(q, h) {
        const m = ops(q);
        if (!m.runs) return EMPTY;
        const all = ops(q, { ignore: ['month'] });
        const filtered = Boolean(q.values('month'));
        const d = m.rate - all.rate;
        return {
          label: T('Úspěšnost obnovení', 'Refresh success rate'),
          value: pct(m.rate, 1),
          delta: filtered ? { text: pp(d), dir: dir(d), good: d >= 0, note: T('vs. celý rok', 'vs full year') } : undefined,
          sub: `${count(m.runs - m.fails)} ${L(T('z', 'of'))} ${count(m.runs)} ${L(T('obnovení', 'refreshes'))} · ${L(T('cíl', 'target'))} ${pct(TARGET_RATE, 0)}`,
          spark: { values: monthly(all.rows).map((r) => ratio(r.runs - r.fails, r.runs)), color: h.theme.primary },
        };
      },
    },
    {
      id: 'c-fail',
      kind: 'card',
      title: T('Selhání', 'Failures'),
      at: [3, 1, 3, 2],
      data(q, h) {
        const m = ops(q);
        if (!m.runs) return EMPTY;
        const all = ops(q, { ignore: ['month'] });
        const top = group(q.rows('failures'), 'item', ['n']);
        const worst = [...top.entries()].sort((a, b) => b[1].n - a[1].n)[0];
        return {
          label: T('Selhání', 'Failures'),
          value: count(m.fails),
          sub: worst ? `${L(T('nejvíc', 'most'))}: ${itemName(worst[0])} (${count(worst[1].n)})` : L(T('Bez selhání', 'No failures')),
          spark: { values: monthly(all.rows).map((r) => r.fails), color: h.theme.data[1] },
        };
      },
    },
    {
      id: 'c-dur',
      kind: 'card',
      title: T('Průměrná doba obnovení', 'Average refresh duration'),
      at: [6, 1, 3, 2],
      data(q, h) {
        const m = ops(q);
        if (!m.runs) return EMPTY;
        const series = monthly(m.rows);
        const first = series[0];
        const last = series[series.length - 1];
        const g = series.length > 1 ? growth(ratio(last.minTot, last.runs), ratio(first.minTot, first.runs)) : NaN;
        return {
          label: T('Průměrná doba obnovení', 'Average refresh duration'),
          value: mins(m.avg),
          delta: Number.isFinite(g) ? { text: pct(g, 0, { sign: true }), dir: dir(g), good: g <= 0, note: `${monthName(last.m)} ${L(T('vs.', 'vs'))} ${monthName(first.m)}` } : undefined,
          sub: L(T('Vážený průměr přes všechna obnovení', 'Weighted average over all refreshes')),
          spark: { values: series.map((r) => ratio(r.minTot, r.runs)), color: h.theme.data[3] },
        };
      },
    },
    {
      id: 'c-size',
      kind: 'card',
      title: T('Nejplnější model vs. limit Pro', 'Fullest model vs Pro limit'),
      at: [9, 1, 3, 2],
      data(q, h) {
        const m = ops(q);
        const s = sizes(m.rows);
        if (!s.list.length) return { label: T('Nejplnější model vs. limit Pro', 'Fullest model vs Pro limit'), value: '—', sub: T('Žádný sémantický model ve výběru', 'No semantic model in the selection') };
        const top = s.list[0];
        const hist = group(m.rows.filter((r) => r.item === top.item), 'month', ['size']);
        const ms = [...hist.keys()].sort((a, b) => a - b);
        const d = ratio(hist.get(ms[ms.length - 1]).size - hist.get(ms[0]).size, LIMIT_MB);
        return {
          label: T('Nejplnější model vs. limit Pro', 'Fullest model vs Pro limit'),
          value: pct(top.size / LIMIT_MB, 0),
          delta: ms.length > 1 ? { text: pp(d), dir: dir(d), good: d <= 0, note: `${monthName(ms[0])}–${monthName(ms[ms.length - 1])}` } : undefined,
          sub: `${itemName(top.item)} · ${count(top.size)} MB / ${count(LIMIT_MB)} MB`,
          spark: { values: ms.map((k) => hist.get(k).size / LIMIT_MB), color: h.theme.bad },
        };
      },
    },
    {
      id: 'l-rate',
      kind: 'line',
      title: T('Úspěšnost obnovení po měsících', 'Refresh success rate by month'),
      subtitle: T('Podle zdroje a gateway, cíl 98 %', 'By source and gateway, target 98%'),
      at: [0, 3, 5, 4],
      mh: 270,
      data(q, h) {
        const rows = q.rows(REF);
        if (!rows.length) return EMPTY;
        const mf = q.values('month');
        const months = MONTHS.filter((m) => !mf || mf.has(m));
        const series = GATEWAYS.filter((g) => rows.some((r) => r.gateway === g.id)).map((g) => {
          const gm = group(rows.filter((r) => r.gateway === g.id), 'month', ['runs', 'fails']);
          return { name: L(g), color: h.theme.data[GATEWAYS.indexOf(g) === 1 ? 1 : GATEWAYS.indexOf(g) === 0 ? 0 : 2], values: months.map((m) => (gm.has(m) ? ratio(gm.get(m).runs - gm.get(m).fails, gm.get(m).runs) : null)), width: 2 };
        });
        series.push({ name: L(T('Cíl 98 %', 'Target 98%')), values: months.map(() => TARGET_RATE), color: h.theme.plan, dash: 'dash', width: 1.5 });
        return {
          field: 'month',
          x: months.map((m) => ({ key: m, label: monthName(m), long: `${monthName(m, true)} 2026` })),
          series,
          format: (v) => pct(v, 1),
          axis: (v, step) => axisPct(v, step),
          min0: false,
          minSpan: 0.06,
        };
      },
    },
    {
      id: 'b-reasons',
      kind: 'bar',
      title: T('Selhání podle důvodu', 'Failures by reason'),
      subtitle: T('Log selhání; důvod nefiltruje ostatní vizuály', 'Failure log; a reason does not filter the rest'),
      at: [5, 3, 4, 4],
      mh: 270,
      data(q, h) {
        const g = group(q.rows('failures'), 'reason', ['n']);
        const items = REASONS.filter((r) => g.has(r.id))
          .map((r) => ({ key: r.id, label: r, value: g.get(r.id).n, color: h.theme.data[REASONS.indexOf(r)] }))
          .sort((a, b) => b.value - a.value);
        if (!items.length) return EMPTY;
        return { field: 'reason', items, format: count, valueLabel: T('Selhání', 'Failures') };
      },
    },
    {
      id: 'b-gw',
      kind: 'bar',
      title: T('Selhání podle gateway', 'Failures by gateway'),
      subtitle: T('Podíl ze všech obnovení', 'Share of all refreshes'),
      at: [9, 3, 3, 4],
      mh: 270,
      data(q, h) {
        const g = group(q.rows(REF), 'gateway', ['runs', 'fails']);
        const items = GATEWAYS.filter((x) => g.has(x.id))
          .map((x) => ({ key: x.id, label: x, value: ratio(g.get(x.id).fails, g.get(x.id).runs), color: h.theme.data[GATEWAYS.indexOf(x) === 1 ? 1 : GATEWAYS.indexOf(x) === 0 ? 0 : 2] }))
          .sort((a, b) => b.value - a.value);
        if (!items.length) return EMPTY;
        return { field: 'gateway', items, format: (v) => pct(v, 1), valueLabel: T('Podíl selhání', 'Failure rate') };
      },
    },
    {
      id: 'l-dur',
      kind: 'line',
      title: T('Doba obnovení po měsících', 'Refresh duration by month'),
      subtitle: T('Průměr v minutách podle typu položky', 'Average minutes by item type'),
      at: [0, 7, 4, 4],
      mh: 250,
      data(q, h) {
        const rows = q.rows(REF);
        if (!rows.length) return EMPTY;
        const mf = q.values('month');
        const months = MONTHS.filter((m) => !mf || mf.has(m));
        const series = TYPES.filter((t) => rows.some((r) => r.type === t.id)).map((t) => {
          const gm = group(rows.filter((r) => r.type === t.id), 'month', ['runs', 'minTot']);
          return { name: L(t), color: h.theme.data[t.id === 'model' ? 0 : 4], width: 2, values: months.map((m) => (gm.has(m) ? ratio(gm.get(m).minTot, gm.get(m).runs) : null)) };
        });
        return {
          field: 'month',
          x: months.map((m) => ({ key: m, label: monthName(m), long: `${monthName(m, true)} 2026` })),
          series,
          format: mins,
          axis: (v) => `${fixed(v, 0)}`,
          min0: true,
        };
      },
    },
    {
      id: 'b-size',
      kind: 'bar',
      title: T('Velikost modelů vs. limit Pro', 'Model size vs Pro limit'),
      subtitle: T('Podíl limitu 1 GB; červeně nad 85 %', 'Share of the 1 GB limit; red above 85%'),
      at: [4, 7, 4, 4],
      mh: 270,
      data(q, h) {
        const s = sizes(q.rows(REF));
        if (!s.list.length) return EMPTY;
        const items = s.list.slice(0, 14).map((x) => ({
          key: x.item,
          label: ITEM[x.item],
          value: x.size / LIMIT_MB,
          target: 1,
          color: x.size / LIMIT_MB > 0.85 ? h.theme.bad : h.theme.primary,
          tip: { title: itemName(x.item), rows: [{ color: h.theme.primary, label: L(T('Velikost', 'Size')), value: `${count(x.size)} MB` }, { color: h.theme.ui.ink, label: L(T('Limit Pro', 'Pro limit')), value: `${count(LIMIT_MB)} MB`, dash: 'solid' }] },
        }));
        return { field: 'item', items, max: 1.08, format: (v) => pct(v, 0), valueLabel: T('Podíl limitu', 'Share of limit'), targetLabel: T('Limit Pro (1 GB)', 'Pro limit (1 GB)') };
      },
    },
    {
      id: 'b-sched',
      kind: 'bar',
      title: T('Obnovení za den vs. limit Pro', 'Refreshes per day vs Pro limit'),
      subtitle: T('Plánovaná, od 6 denně; limit Pro je 8', 'Scheduled, 6+ a day; the Pro limit is 8'),
      at: [8, 7, 4, 4],
      mh: 270,
      data(q, h) {
        const rows = q.rows(REF);
        const g = group(rows, 'item', ['sched', 'runs']);
        const items = [...g.keys()]
          .map((id) => ({ id, sched: ITEM[id].sched }))
          .filter((x) => x.sched >= 6)
          .sort((a, b) => b.sched - a.sched || (ITEM[a.id].cs < ITEM[b.id].cs ? -1 : 1))
          .map((x) => ({ key: x.id, label: ITEM[x.id], value: x.sched, target: PRO_SCHEDULE, color: x.sched >= PRO_SCHEDULE ? h.theme.data[3] : h.theme.primary }));
        if (!items.length) return EMPTY;
        return { field: 'item', items, max: 9, format: count, valueLabel: T('Plánovaná obnovení za den', 'Scheduled refreshes per day'), targetLabel: T('Limit Pro', 'Pro limit') };
      },
    },
    {
      id: 't-story',
      kind: 'text',
      title: T('Co z toho plyne', 'What it tells us'),
      at: [0, 11, 12, 2],
      mh: 0,
      data(q) {
        const rows = q.rows(REF);
        if (!rows.length) return EMPTY;
        const g = group(rows, 'gateway', ['runs', 'fails']);
        const b = g.get('BRN');
        const rest = [...g.entries()].filter(([k]) => k !== 'BRN');
        const rr = ratio(sum(rest.map(([, v]) => v), 'runs') - sum(rest.map(([, v]) => v), 'fails'), sum(rest.map(([, v]) => v), 'runs'));
        const s = sizes(rows);
        const top = s.list[0];
        const parts = [];
        if (b) parts.push([T('Gateway Brno: úspěšnost ', 'Gateway Brno: success rate '), { bad: pct(ratio(b.runs - b.fails, b.runs), 1) }, T(' proti ', ' vs '), { b: pct(rr, 1) }, T(' u ostatních zdrojů – jediný server bez záložního uzlu. ', ' on the other sources – a single server with no standby node. ')]);
        if (top && top.size / LIMIT_MB > 0.85) parts[0] = [...(parts[0] || []), itemName(top.item), T(' je na ', ' is at '), { bad: pct(top.size / LIMIT_MB, 0) }, T(' limitu Pro (1 GB) a roste – čas rozdělit model nebo přejít na Direct Lake.', ' of the Pro limit (1 GB) and growing — time to split the model or move to Direct Lake.')];
        if (!parts.length) parts.push([T('Ve vybraném kontextu nejsou žádné anomálie.', 'No anomalies in the selected context.')]);
        return { paragraphs: parts };
      },
    },
  ],
};

/* =====================================================================
   STRÁNKA 3 – GOVERNANCE
   ===================================================================== */

const govPage = {
  id: 'governance',
  title: T('Governance', 'Governance'),
  minRow: 58,
  visuals: [
    sl('s-ws2', 'workspace', T('Pracovní prostor', 'Workspace'), [0, 0, 3, 1], { style: 'dropdown', search: true }),
    sl('s-type2', 'type', T('Typ položky', 'Item type'), [3, 0, 3, 1], { style: 'tiles' }),
    sl('s-end', 'endorsement', T('Endorsement', 'Endorsement'), [6, 0, 3, 1], { style: 'dropdown' }),
    sl('s-lab', 'label', T('Citlivostní štítek', 'Sensitivity label'), [9, 0, 3, 1], { style: 'dropdown' }),
    {
      id: 'c-cert',
      kind: 'card',
      title: T('Certifikované položky', 'Certified items'),
      at: [0, 1, 3, 2],
      data(q) {
        const g = gov(q);
        if (!g.n) return EMPTY;
        return { label: T('Certifikované položky', 'Certified items'), value: pct(g.certPct, 0), sub: `${g.cert} ${L(T('z', 'of'))} ${g.n} · ${g.promo} ${L(T('promovaných', 'promoted'))}` };
      },
    },
    {
      id: 'c-label',
      kind: 'card',
      title: T('Pokrytí štítky', 'Label coverage'),
      at: [3, 1, 3, 2],
      data(q) {
        const g = gov(q);
        if (!g.n) return EMPTY;
        return {
          label: T('Pokrytí štítky', 'Label coverage'),
          value: pct(g.labelPct, 0),
          sub: `${g.n - g.labelled} ${L(T('položek bez citlivostního štítku', 'items without a sensitivity label'))}`,
          progress: { value: g.labelPct, target: 1, max: 1 },
        };
      },
    },
    {
      id: 'c-rls',
      kind: 'card',
      title: T('Pokrytí RLS (modely)', 'RLS coverage (models)'),
      at: [6, 1, 3, 2],
      data(q) {
        const g = gov(q);
        if (!g.models) return { label: T('Pokrytí RLS (modely)', 'RLS coverage (models)'), value: '—', sub: T('Dataflow RLS nemají – ve výběru není žádný model.', 'Dataflows have no RLS – there is no model in the selection.') };
        return { label: T('Pokrytí RLS (modely)', 'RLS coverage (models)'), value: pct(g.rlsPct, 0), sub: `${g.rls} ${L(T('z', 'of'))} ${g.models} ${L(T('modelů má role RLS', 'models have RLS roles'))}` };
      },
    },
    {
      id: 'c-owner',
      kind: 'card',
      title: T('Položky bez vlastníka', 'Items without an owner'),
      at: [9, 1, 3, 2],
      data(q) {
        const g = gov(q);
        if (!g.n) return EMPTY;
        return {
          label: T('Položky bez vlastníka', 'Items without an owner'),
          value: count(g.noOwner),
          delta: g.noOwner ? { text: pct(ratio(g.noOwner, g.n), 0), dir: 'up', good: false, note: T('všech položek', 'of all items') } : undefined,
          sub: g.noOwner ? T('Nelze je certifikovat ani řešit incidenty', 'They cannot be certified and incidents have no addressee') : T('Každá položka má vlastníka', 'Every item has an owner'),
        };
      },
    },
    {
      id: 'd-end',
      kind: 'donut',
      title: T('Endorsement', 'Endorsement'),
      subtitle: T('Stav schválení položek', 'Item endorsement status'),
      at: [0, 3, 3, 4],
      mh: 250,
      data(q, h) {
        const rows = q.rows('inventory');
        const items = ENDORSE.map((e, i) => ({ key: e.id, label: e, value: rows.filter((r) => r.endorsement === e.id).length, color: h.theme.data[[2, 3, 5][i]] })).filter((x) => x.value);
        if (!items.length) return EMPTY;
        return { field: 'endorsement', items, format: count, valueLabel: T('Položek', 'Items'), center: { value: count(rows.length), label: T('položek', 'items') } };
      },
    },
    {
      id: 'd-label',
      kind: 'donut',
      title: T('Citlivostní štítky', 'Sensitivity labels'),
      subtitle: T('Štítky z Microsoft Purview', 'Labels from Microsoft Purview'),
      at: [3, 3, 3, 4],
      mh: 250,
      data(q, h) {
        const rows = q.rows('inventory');
        const items = LABELS.map((e, i) => ({ key: e.id, label: e, value: rows.filter((r) => r.label === e.id).length, color: [h.theme.data[0], h.theme.data[5], h.theme.data[2], h.theme.data[1]][i] })).filter((x) => x.value);
        if (!items.length) return EMPTY;
        return { field: 'label', items, format: count, valueLabel: T('Položek', 'Items'), center: { value: count(rows.length), label: T('položek', 'items') } };
      },
    },
    {
      id: 'b-cov',
      kind: 'bar',
      title: T('Pokrytí štítky podle prostoru', 'Label coverage by workspace'),
      subtitle: T('Podíl položek se štítkem; červeně pod 75 %', 'Share of items with a label; red below 75%'),
      at: [6, 3, 6, 4],
      mh: 270,
      data(q, h) {
        const g = group(q.rows('inventory').map((r) => ({ ws: r.workspace, n: 1, l: r.label !== 'none' ? 1 : 0 })), 'ws', ['n', 'l']);
        const items = WS.filter((w) => g.has(w.id))
          .map((w) => ({ key: w.id, label: w, value: ratio(g.get(w.id).l, g.get(w.id).n), color: ratio(g.get(w.id).l, g.get(w.id).n) < 0.75 ? h.theme.bad : h.theme.primary }))
          .sort((a, b) => a.value - b.value);
        if (!items.length) return EMPTY;
        return { field: 'workspace', items, max: 1, format: (v) => pct(v, 0), valueLabel: T('Podíl se štítkem', 'Share labelled') };
      },
    },
    {
      id: 'm-inv',
      kind: 'matrix',
      title: T('Inventář: pracovní prostor → položky', 'Inventory: workspace → items'),
      subtitle: T('Řádek prostoru: splněno / celkem; rozbalte pro položky', 'Workspace row: met / total; expand for items'),
      at: [0, 7, 8, 5],
      mh: 400,
      data(q) {
        const rows = q.rows('inventory');
        if (!rows.length) return EMPTY;
        const yes = '✓';
        const no = '✗';
        const kids = (list) =>
          list.map((r) => ({
            key: r.item,
            label: ITEM[r.item],
            values: {
              type: typeName(r.type),
              end: endName(r.endorsement),
              lab: r.label === 'none' ? `${no} ${labName('none')}` : labName(r.label),
              rls: r.rls < 0 ? '—' : r.rls ? yes : no,
              owner: r.owner === 'NONE' ? `${no} ${ownerName('NONE')}` : ownerName(r.owner),
            },
          }));
        const out = WS.map((w) => {
          const list = rows.filter((r) => r.workspace === w.id);
          if (!list.length) return null;
          const models = list.filter((r) => r.type === 'model');
          const noOwner = list.filter((r) => r.owner === 'NONE').length;
          return {
            key: w.id,
            label: w,
            values: {
              type: `${list.length} ${L(T('položek', 'items'))}`,
              end: `${list.filter((r) => r.endorsement === 'cert').length} / ${list.length}`,
              lab: `${list.filter((r) => r.label !== 'none').length} / ${list.length}`,
              rls: models.length ? `${models.filter((r) => r.rls === 1).length} / ${models.length}` : '—',
              owner: noOwner ? `${noOwner} ${L(T('bez vlastníka', 'without owner'))}` : '—',
            },
            children: kids(list),
          };
        }).filter(Boolean);
        const col = (key, label) => ({ key, label, align: 'left' });
        return {
          field: 'workspace',
          rowHeader: T('Prostor / položka', 'Workspace / item'),
          columns: [col('type', T('Typ', 'Type')), col('end', T('Certifikováno', 'Certified')), col('lab', T('Štítek', 'Label')), col('rls', T('RLS', 'RLS')), col('owner', T('Vlastník', 'Owner'))],
          rows: out,
          sortable: false,
          compact: true,
        };
      },
    },
    {
      id: 'v-gov',
      kind: 'custom',
      title: T('Governance napříč vrstvami', 'Governance across layers'),
      subtitle: T('Stejná pravidla, jiný nástroj', 'Same rules, different tool'),
      at: [8, 7, 4, 5],
      mh: 360,
      data() {
        return {
          render: (host) => govLayersVisual(host),
          table: {
            columns: [L(T('Vrstva', 'Layer')), L(T('Dnes', 'Today')), 'Fabric', 'Azure'],
            rows: GOVERNANCE.map((g, i) => [L(GOV_LAYERS[i]), L(g.today), L(g.fabric), L(g.azure)]),
          },
        };
      },
    },
  ],
};

/* =====================================================================
   PANEL „JAK JE TO POSTAVENÉ“
   ===================================================================== */

const code = (title, lang, src, liveFn, note) => ({ code: { title, lang, code: src, live: liveFn, note } });

const about = [
  {
    id: 'brief',
    title: T('Zadání', 'Brief'),
    blocks: [
      { p: T('Tervina pojišťovna je fiktivní česká pojišťovna s asi 2 000 zaměstnanci. BI tým dnes provozuje Power BI na Microsoft 365 s licencemi Pro a plánuje Fabric nebo Azure. Report je pracovní nástroj datového architekta: ukazuje, kam platforma směřuje, jak se dnes daří obnovování dat a co je pod kontrolou governance.', 'Tervina pojišťovna is a fictional Czech insurer with about 2,000 employees. Its BI team runs Power BI today on Microsoft 365 with Pro licences and plans Fabric or Azure. The report is a data architect’s working tool: where the platform is heading, how data refresh is doing today and what governance covers.') },
      { h: T('Otázky, na které report odpovídá', 'Questions the report answers') },
      {
        ul: [
          T('Jak vypadá jedna architektura v třech variantách a co v každé z nich omezuje? (Architektura)', 'What does one architecture look like in three variants and what limits each? (Architecture)'),
          T('Která obnovení selhávají, proč a blíží se nějaký model limitu Pro? (Provoz obnovování)', 'Which refreshes fail, why, and is any model approaching the Pro limit? (Refresh operations)'),
          T('Co je certifikované, označené štítkem a chráněné RLS a kdo za to odpovídá? (Governance)', 'What is certified, labelled and protected by RLS, and who owns it? (Governance)'),
        ],
      },
      { h: T('Jak report používat', 'How to use it') },
      {
        ul: [
          T('Na první stránce přepínejte variantu platformy a klepněte na libovolný uzel: v bočním panelu se objeví technologie, omezení a tip pro migraci a v diagramu se zvýrazní lineage (odkud data přicházejí a kam jdou).', 'On the first page switch the platform variant and tap any node: the side box shows technology, limits and a migration tip, and the diagram highlights its lineage (where data comes from and where it goes).'),
          T('Slicery měsíce, prostoru, typu a gateway platí pro provozní stránku. Klik na sloupec nebo měsíc ostatní vizuály přefiltruje.', 'The month, workspace, type and gateway slicers drive the operations page. Click a bar or a month to cross-filter the other visuals.'),
          T('Governance stránka čte inventář (aktuální stav), ne log – filtr měsíce na ni proto nepůsobí. Je to záměr, stejně jako chybějící vztah v modelu.', 'The governance page reads the inventory (current state), not the log – so the month filter does not affect it. That is deliberate, like a missing relationship in the model.'),
          T('Ikona tabulky u vizuálu ukáže data, ze kterých vznikl (i pro diagram architektury).', 'The table icon on a visual shows the data behind it (also for the architecture diagram).'),
        ],
      },
      { note: T('Firma i všechna čísla jsou vymyšlené. Log obnovení se generuje v prohlížeči deterministicky; za ním není žádné skutečné prostředí.', 'The company and all figures are fictional. The refresh log is generated in the browser deterministically; no real environment is behind it.') },
    ],
  },
  {
    id: 'model',
    title: T('Datový model', 'Data model'),
    blocks: [
      { p: T('Monitorovací dataset je hvězdicové schéma se dvěma fakty: log obnovení (položka × měsíc) a log selhání (položka × měsíc × důvod). Dimenze filtrují fakta jedním směrem. Tabulka Architektura je záměrně odpojená – slouží jen jako zdroj hodnot pro slicer varianty a výběr uzlu (parametr, ne vztah).', 'The monitoring dataset is a star schema with two facts: the refresh log (item × month) and the failure log (item × month × reason). Dimensions filter facts in one direction. The Architecture table is deliberately disconnected – it only feeds the variant slicer and the node selection (a parameter, not a relationship).') },
      {
        model: {
          width: 780,
          height: 380,
          boxW: 128,
          tables: [
            { id: 'cal', name: T('Kalendář', 'Calendar'), kind: 'dim', cols: ['Datum', 'MěsícKlíč', 'Měsíc'], x: 50, y: 0 },
            { id: 'arch', name: T('Architektura', 'Architecture'), kind: 'dim', cols: ['Varianta', 'Uzel'], x: 100, y: 0 },
            { id: 'ref', name: T('Obnovení', 'Refresh'), kind: 'fact', cols: ['MěsícKlíč', 'PoložkaKlíč', 'Pokusů', 'Selhání', 'MinutCelkem', 'VelikostMB'], x: 25, y: 50 },
            { id: 'fail', name: T('Selhání', 'Failures'), kind: 'fact', cols: ['MěsícKlíč', 'PoložkaKlíč', 'DůvodKód', 'Počet'], x: 75, y: 50 },
            { id: 'ws', name: T('Pracovní prostor', 'Workspace'), kind: 'dim', cols: ['ProstorKód', 'Prostor'], x: 0, y: 100 },
            { id: 'item', name: T('Položky', 'Items'), kind: 'dim', cols: ['PoložkaKlíč', 'ProstorKód', 'Typ', 'Gateway', 'Endorsement', 'Štítek', 'RLS', 'Vlastník'], x: 50, y: 100 },
            { id: 'rs', name: T('Důvod selhání', 'Failure reason'), kind: 'dim', cols: ['DůvodKód', 'Důvod'], x: 100, y: 100 },
          ],
          rels: [
            { from: 'cal', to: 'ref', card: '1:*' },
            { from: 'cal', to: 'fail', card: '1:*' },
            { from: 'item', to: 'ref', card: '1:*' },
            { from: 'item', to: 'fail', card: '1:*' },
            { from: 'ws', to: 'item', card: '1:*' },
            { from: 'rs', to: 'fail', card: '1:*' },
          ],
        },
      },
      { h: T('Proč takhle', 'Why this shape') },
      {
        ul: [
          T('Log obnovení a log selhání mají různé zrno: jedno obnovení může mít jen jeden důvod, ale důvody se sčítají jen na straně selhání. Kdyby byly v jedné tabulce, počty pokusů by se násobily počtem důvodů.', 'The refresh log and the failure log have different grains. Reasons add up only on the failure side; in one table the attempt counts would be multiplied by the number of reasons.'),
          T('Velikost modelu je stav na konci měsíce, ne součet – míra proto bere poslední vybraný měsíc (nelze ji sčítat přes čas).', 'Model size is an end-of-month state, not a sum – the measure takes the last selected month (it cannot be added over time).'),
          T('Inventář (governance) je aktuální snímek položek, proto nemá vztah na kalendář. Filtr měsíce ho ignoruje, stejně jako tabulka bez vztahu v Power BI.', 'The inventory (governance) is a current snapshot of items, so it has no relationship to the calendar. The month filter ignores it, like an unrelated table in Power BI.'),
        ],
      },
      { note: T('V ukázce jsou atributy položky (prostor, typ, gateway, endorsement …) kvůli jednoduchosti zploštěny i do faktů. V plnohodnotném modelu leží jen v dimenzi Položky.', 'In the sample the item attributes (workspace, type, gateway, endorsement …) are flattened into the facts for simplicity. In a full model they live only in the Items dimension.') },
    ],
  },
  {
    id: 'dax',
    title: T('DAX míry', 'DAX measures'),
    blocks: [
      { p: T('Hodnota vpravo nahoře u každé míry se počítá z aktuálních filtrů v reportu. Změňte slicer (měsíc, prostor, gateway) a vraťte se sem.', 'The value at the top right of each measure is computed from the current report filters. Change a slicer (month, workspace, gateway) and come back.') },
      code('Obnovení', 'dax', 'Obnovení =\nSUM ( Obnovení[Pokusů] )', live((q) => count(ops(q).runs))),
      code('Selhání', 'dax', 'Selhání =\nSUM ( Obnovení[Selhání] )', live((q) => count(ops(q).fails))),
      code(
        'Úspěšnost %',
        'dax',
        'Úspěšnost % =\nDIVIDE ( [Obnovení] - [Selhání], [Obnovení] )',
        live((q) => pct(ops(q).rate, 1)),
        T('DIVIDE vrátí prázdnou hodnotu místo chyby, když ve výběru žádné obnovení není.', 'DIVIDE returns blank instead of an error when the selection has no refresh.')
      ),
      code(
        'Průměrná doba (min)',
        'dax',
        'Průměrná doba (min) =\nDIVIDE ( SUM ( Obnovení[MinutCelkem] ), [Obnovení] )',
        live((q) => mins(ops(q).avg)),
        T('Vážený průměr: sčítají se minuty a dělí se počtem obnovení, ne průměr průměrů po položkách.', 'A weighted average: minutes are summed and divided by the number of refreshes, not an average of per-item averages.')
      ),
      code(
        'Velikost modelu (MB)',
        'dax',
        `Velikost modelu (MB) =
-- stav na konci posledního vybraného měsíce, ne součet přes čas
VAR _posledni = MAX ( 'Kalendář'[MěsícKlíč] )
RETURN
    CALCULATE (
        SUM ( Obnovení[VelikostMB] ),
        'Kalendář'[MěsícKlíč] = _posledni
    )`,
        live((q) => {
          const s = sizes(ops(q).rows);
          return s.list.length ? `${count(sum(s.list, 'size'))} MB` : '—';
        })
      ),
      code(
        'Nejplnější model % limitu',
        'dax',
        `Limit Pro (MB) = 1024

Nejplnější model % limitu =
MAXX (
    VALUES ( Položky[PoložkaKlíč] ),
    DIVIDE ( [Velikost modelu (MB)], [Limit Pro (MB)] )
)`,
        live((q) => {
          const s = sizes(ops(q).rows);
          return s.list.length ? `${pct(s.list[0].size / LIMIT_MB, 1)} (${itemName(s.list[0].item)})` : '—';
        }),
        T('Iterátor MAXX vyhodnotí velikost pro každou položku zvlášť a vrátí nejvyšší podíl – právě ten hlídáme.', 'The MAXX iterator evaluates the size per item and returns the highest share – the one we watch.')
      ),
      code(
        'Pokrytí štítky %',
        'dax',
        `Pokrytí štítky % =
DIVIDE (
    CALCULATE ( COUNTROWS ( Položky ), Položky[Štítek] <> "Bez štítku" ),
    COUNTROWS ( Položky )
)`,
        live((q) => pct(gov(q).labelPct, 1))
      ),
      code(
        'Pokrytí RLS % (modely)',
        'dax',
        `Pokrytí RLS % (modely) =
VAR _modely = CALCULATETABLE ( Položky, Položky[Typ] = "Sémantický model" )
RETURN
    DIVIDE (
        COUNTROWS ( FILTER ( _modely, Položky[RLS] = TRUE () ) ),
        COUNTROWS ( _modely )
    )`,
        live((q) => (gov(q).models ? pct(gov(q).rlsPct, 1) : '—')),
        T('Dataflow RLS nemají, proto jmenovatel tvoří jen modely. Pozor: RLS omezuje jen uživatele s rolí Viewer v pracovním prostoru; Admin, Member a Contributor omezeni nejsou (Microsoft Learn: Row-level security (RLS) with Power BI).', 'Dataflows have no RLS, so the denominator is models only. Note: RLS restricts only users with the Viewer role in the workspace; Admins, Members and Contributors are not restricted (Microsoft Learn: Row-level security (RLS) with Power BI).')
      ),
      code(
        'Certifikováno %',
        'dax',
        `Certifikováno % =
DIVIDE (
    CALCULATE ( COUNTROWS ( Položky ), Položky[Endorsement] = "Certifikováno" ),
    COUNTROWS ( Položky )
)`,
        live((q) => pct(gov(q).certPct, 1))
      ),
    ],
  },
  {
    id: 'source',
    title: T('Sběr dat', 'Data collection'),
    blocks: [
      { p: T('Skutečný monitoring by si log obnovení stahoval sám: Power BI REST API vrací historii obnovení každého modelu (stav, začátek, konec a chybu) a administrátorské Scanner API inventář prostorů a položek včetně endorsementu a štítků. Surový JSON se uloží do bronze, v silver se rozparsuje a v gold vznikne fakt Obnovení. Vlastní log dává trend přes celý rok nezávisle na tom, jak dlouho historii drží služba.', 'A real monitor would collect its own log: the Power BI REST API returns the refresh history of each model (status, start, end and error) and the admin Scanner API returns an inventory of workspaces and items including endorsement and labels. Raw JSON lands in bronze, is parsed in silver and becomes the Refresh fact in gold. Your own log gives a trend over the whole year regardless of how long the service keeps history.') },
      code(
        'Historie obnovení – odpověď REST API (zkráceno)',
        'json',
        `// GET https://api.powerbi.com/v1.0/myorg/groups/{groupId}/datasets/{datasetId}/refreshes
{
  "value": [
    {
      "requestId": "5f1d0c3e-0b7a-4d3e-9a52-3c6a1f0b8e11",
      "refreshType": "Scheduled",
      "status": "Failed",
      "startTime": "2026-11-27T03:00:12.35Z",
      "endTime": "2026-11-27T03:04:41.02Z",
      "serviceExceptionJson": "{\\"errorCode\\":\\"DM_GWPipeline_Gateway_MashupDataAccessError\\"}"
    },
    {
      "requestId": "a7c2b5d9-61f4-4c0e-8d17-92e0f5b3c604",
      "refreshType": "Scheduled",
      "status": "Completed",
      "startTime": "2026-11-27T07:00:09.11Z",
      "endTime": "2026-11-27T07:09:18.40Z"
    }
  ]
}`,
        undefined,
        T('Stav Completed / Failed, typ obnovení a chyba v serviceExceptionJson stačí na fakt Obnovení i na rozpad selhání podle důvodu.', 'Status Completed / Failed, the refresh type and the error in serviceExceptionJson are enough for the Refresh fact and for the failure split by reason.')
      ),
      code(
        'Silver → gold: rozparsování logu (T-SQL)',
        'sql',
        `-- bronze.refresh_history_raw: jeden řádek = jedna odpověď API pro jednu položku
CREATE OR ALTER VIEW gold.v_refresh_log AS
SELECT
    r.item_id,
    j.requestId,
    j.refreshType,
    j.status,
    j.startTime,
    j.endTime,
    DATEDIFF(SECOND, j.startTime, j.endTime)             AS duration_s,
    JSON_VALUE(j.serviceExceptionJson, '$.errorCode')    AS error_code
FROM bronze.refresh_history_raw AS r
CROSS APPLY OPENJSON(r.payload, '$.value')
WITH (
    requestId            varchar(40)   '$.requestId',
    refreshType          varchar(30)   '$.refreshType',
    status               varchar(20)   '$.status',
    startTime            datetime2     '$.startTime',
    endTime              datetime2     '$.endTime',
    serviceExceptionJson nvarchar(max) '$.serviceExceptionJson'
) AS j;`,
        undefined,
        T('Kód chyby se v gold překládá číselníkem na „důvod“ (gateway, pověření, timeout …) – číselník je dimenze Důvod selhání.', 'In gold the error code is mapped to a “reason” (gateway, credentials, timeout …) with a lookup – the lookup is the Failure reason dimension.')
      ),
    ],
  },
  {
    id: 'variants',
    title: T('Varianty', 'Variants'),
    blocks: [
      { p: T('Co se mění, když se stejná architektura přesune z M365 s Power BI Pro do Fabric nebo Azure. Jen ověřená fakta z dokumentace Microsoftu.', 'What changes when the same architecture moves from M365 with Power BI Pro to Fabric or Azure. Only facts verified in the Microsoft documentation.') },
      {
        kv: [
          [T('Plánovaná obnovení za den', 'Scheduled refreshes per day'), T('Pro: až 8 · Premium / PPU / kapacita Fabric: až 48 (Microsoft Learn: Configure scheduled refresh)', 'Pro: up to 8 · Premium / PPU / Fabric capacity: up to 48 (Microsoft Learn: Configure scheduled refresh)')],
          [T('Direct Lake', 'Direct Lake'), T('Doporučeno Direct Lake on OneLake pro nové modely, bez návratu k DirectQuery; varianta nad SQL endpointem se k DirectQuery vrátit může (Microsoft Learn: Direct Lake overview)', 'Direct Lake on OneLake is recommended for new models, with no fallback to DirectQuery; the SQL-endpoint flavour can fall back (Microsoft Learn: Direct Lake overview)')],
          [T('Git integrace', 'Git integration'), T('Vyžaduje kapacitu Fabric (nebo Premium) (Microsoft Learn: Git integration)', 'Needs a Fabric (or Premium) capacity (Microsoft Learn: Git integration)')],
          [T('Copilot v Power BI', 'Copilot in Power BI'), T('Placená kapacita Fabric F2+ nebo Premium P1+; samotné Pro ani PPU nestačí (Microsoft Learn: Copilot introduction)', 'Paid Fabric capacity F2+ or Premium P1+; Pro or PPU alone is not enough (Microsoft Learn: Copilot introduction)')],
          [T('RLS', 'RLS'), T('Omezuje jen uživatele s rolí Viewer v prostoru – u Admin, Member a Contributor nepůsobí (Microsoft Learn: RLS with Power BI)', 'Restricts only users with the Viewer role in the workspace – not Admins, Members or Contributors (Microsoft Learn: RLS with Power BI)')],
        ],
      },
      { note: T('Licenční detaily a limity se mění. Před rozhodnutím je ověřte v aktuální dokumentaci; v reportu nejsou žádné ceny.', 'Licensing details and limits change. Verify them in current documentation before deciding; the report contains no prices.') },
    ],
  },
  {
    id: 'decisions',
    title: T('Rozhodnutí', 'Decisions'),
    blocks: [
      {
        decisions: [
          {
            q: T('Stavět dnes tak, aby to šlo přenést – „co nejvíc proti proudu“', 'Build today so it can move – “as far upstream as possible”'),
            a: T('Matthew Roche: data se mají transformovat „as far upstream as possible, and as far downstream as necessary“. V praxi: čištění ve sdíleném dataflow (ne v každém .pbix), logika dimenzí a faktů mimo DAX, v modelu jen míry. Stejné kroky se pak ve Fabric stanou Dataflow Gen2 a Lakehouse a v Azure Data Factory a SQL – přepisují se konektory, ne byznys logika.', 'Matthew Roche: data should be transformed “as far upstream as possible, and as far downstream as necessary”. In practice: cleaning in a shared dataflow (not in every .pbix), dimension and fact logic outside DAX, only measures in the model. The same steps then become Dataflow Gen2 and a Lakehouse in Fabric, or Data Factory and SQL in Azure – connectors get rewritten, business logic does not.'),
          },
          {
            q: T('Jeden sdílený sémantický model a tenké reporty', 'One shared semantic model and thin reports'),
            a: T('Jedna definice předpisu, škodního poměru a plnění plánu. Reporty jsou jen pohledy, takže přepojení na Direct Lake nebo jiný zdroj je změna jednoho modelu. Cena: model roste (Škody je na 94 % limitu 1 GB), proto je potřeba ho hlídat a včas dělit na domény nebo přejít na Direct Lake.', 'One definition of written premium, loss ratio and plan attainment. Reports are just views, so moving to Direct Lake or another source changes one model. The price: the model grows (Claims is at 94% of the 1 GB limit), so it must be watched and split by domain in time, or moved to Direct Lake.'),
          },
          {
            q: T('Vlastní log obnovení místo spoléhání na historii služby', 'Own refresh log instead of relying on service history'),
            a: T('Trend přes celý rok a rozpad podle důvodu a gateway potřebuje trvalý log. REST API se stahuje do bronze, parsuje v silver a v gold z něj vzniká fakt. Monitoring tak funguje beze změny i po přechodu na jinou platformu – mění se jen zdroj logu.', 'A year-long trend and a split by reason and gateway need a permanent log. The REST API is pulled into bronze, parsed in silver and becomes a fact in gold. The monitor keeps working unchanged after a platform change – only the log source changes.'),
          },
          {
            q: T('Gateway jako jediný bod selhání', 'The gateway as a single point of failure'),
            a: T('Gateway Brno obsluhuje osm položek a od července selhává řádově častěji než ostatní zdroje. Řešení nezávislé na platformě: druhý uzel v clusteru gateway, oddělení kritických modelů a upozornění na selhání. Ve Fabric a Azure gateway nahradí pipeline a self-hosted integration runtime, ale zdroj on-prem zůstává – nutnost redundance se nemění.', 'Gateway Brno serves eight items and since July has failed an order of magnitude more often than the other sources. A platform-independent fix: a second node in the gateway cluster, separating critical models and failure alerts. In Fabric and Azure the gateway is replaced by pipelines and a self-hosted integration runtime, but the on-prem source stays – the need for redundancy does not change.'),
          },
          {
            q: T('Governance stejná ve všech variantách', 'Governance the same in every variant'),
            a: T('Přístup řízený Entra ID skupinami (ne jednotlivci), RLS v modelu, citlivostní štítky z Purview a certifikace jen pro modely s vlastníkem. Mění se katalog (lineage v Power BI → OneLake katalog → Purview Data Map) a správa tajemství (gateway → sdílená připojení → Key Vault). Čtyři položky bez vlastníka se tak nedají certifikovat ani řešit při incidentu – proto je governance stránka ukazuje jako první problém.', 'Access via Entra ID groups (not individuals), RLS in the model, Purview sensitivity labels and certification only for models with an owner. What changes is the catalogue (Power BI lineage → OneLake catalog → Purview Data Map) and secret management (gateway → shared connections → Key Vault). Four items without an owner cannot be certified or handled in an incident – so the governance page shows them as the first problem.'),
          },
          {
            q: T('Kdy nestačí Pro: Fabric, nebo Azure?', 'When Pro is not enough: Fabric or Azure?'),
            a: T('Fabric: jedna platforma a správa, Direct Lake, Git integrace a Copilot (ty vyžadují kapacitu), vhodné pro malý tým; platí se kapacita. Azure: každá služba zvlášť, plná kontrola a nezávislé škálování, ale víc správy (síť, identity, Key Vault). Report proto drží architekturu neutrální a rozhodnutí odkládá až na chvíli, kdy ho vynutí limity (velikost modelu, 8 obnovení denně, AI).', 'Fabric: one platform and one place to manage, Direct Lake, Git integration and Copilot (which need capacity), fits a small team; you pay for capacity. Azure: each service separately, full control and independent scaling, but more to manage (network, identity, Key Vault). The report therefore keeps the architecture neutral and defers the choice until limits force it (model size, 8 refreshes a day, AI).'),
          },
        ],
      },
    ],
  },
];

/* =====================================================================
   DEFINICE REPORTU
   ===================================================================== */

const CSS = `
.pv[data-report="tervina"] { --tv-flow: #b3b0ad; }
.pv.is-dark[data-report="tervina"] { --tv-flow: #6e7076; }
.pv[data-report="tervina"] .tv-arch { position: absolute; inset: 0; overflow: auto; overscroll-behavior: contain; }
.pv[data-report="tervina"] .tv-legend { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 0 0 6px; font-size: 11px; color: var(--pv-ink-2); }
.pv[data-report="tervina"] .tv-lg { display: inline-flex; align-items: center; gap: 6px; }
.pv[data-report="tervina"] .tv-lg::before { content: ""; width: 20px; height: 0; border-top: 2px solid var(--tv-flow); }
.pv[data-report="tervina"] .tv-lg.is-line::before { border-top-color: var(--t-primary); }
.pv[data-report="tervina"] .tv-lg.is-bypass::before { border-top: 2px dashed #e4604f; }
.pv[data-report="tervina"] .tv-board { position: relative; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); column-gap: 18px; min-width: 820px; padding-bottom: 36px; }
.pv[data-report="tervina"] .tv-edges { position: absolute; left: 0; top: 0; pointer-events: none; z-index: 0; overflow: visible; }
.pv[data-report="tervina"] .tv-col { position: relative; z-index: 1; display: flex; flex-direction: column; min-width: 0; }
.pv[data-report="tervina"] .tv-stage { margin: 0 0 8px; font-size: 11.5px; font-weight: 600; color: var(--pv-ink); text-transform: uppercase; letter-spacing: .03em; }
.pv[data-report="tervina"] .tv-stage small { display: block; font-size: 10.5px; font-weight: 400; text-transform: none; letter-spacing: 0; color: var(--pv-ink-2); }
.pv[data-report="tervina"] .tv-nodes { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 7px; }
.pv[data-report="tervina"] .tv-node { display: block; width: 100%; min-height: 46px; padding: 6px 8px 6px 10px; text-align: left; font: inherit; color: var(--pv-ink); background: var(--pv-surface); border: 1px solid var(--pv-line); border-left: 4px solid var(--c); border-radius: 6px; cursor: pointer; touch-action: manipulation; }
.pv[data-report="tervina"] .tv-node:hover { background: var(--pv-tint); }
.pv[data-report="tervina"] .tv-node:focus-visible { outline: 2px solid var(--t-primary); outline-offset: 2px; }
.pv[data-report="tervina"] .tv-node.is-lin { border-color: var(--c); }
.pv[data-report="tervina"] .tv-node.is-sel { box-shadow: 0 0 0 2px var(--c); background: var(--pv-tint); }
.pv[data-report="tervina"] .tv-node.is-dim { opacity: .5; }
.pv[data-report="tervina"] .tv-node.is-na { border-style: dashed; border-left-style: solid; }
.pv[data-report="tervina"] .tv-node-name { display: block; font-size: 12px; font-weight: 600; line-height: 1.25; }
.pv[data-report="tervina"] .tv-node-tech { display: block; margin-top: 1px; font-size: 10.5px; line-height: 1.3; color: var(--pv-ink-2); }
.pv[data-report="tervina"] .tv-node-flag { display: block; margin-top: 2px; font-size: 10.5px; font-weight: 600; color: var(--pv-bad-ink); }
.pv[data-report="tervina"] .tv-arch.is-narrow .tv-board { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding-bottom: 4px; }
.pv[data-report="tervina"] .tv-arch.is-narrow .tv-nodes { display: grid; grid-template-columns: 1fr 1fr; justify-content: stretch; }
.pv[data-report="tervina"] .tv-arch.is-narrow .tv-col:not(:last-child)::after { content: "↓"; align-self: center; margin-top: 2px; color: var(--pv-ink-3); }
.pv[data-report="tervina"] .tv-scroll { position: absolute; inset: 0; overflow: auto; overscroll-behavior: contain; }
.pv[data-report="tervina"] .tv-kick { margin: 0 0 2px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: var(--pv-ink-2); }
.pv[data-report="tervina"] .tv-dh { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 4px; font-size: 16px; }
.pv[data-report="tervina"] .tv-badge { padding: 1px 8px; font-size: 11px; font-weight: 600; color: var(--pv-bad-ink); border: 1px solid var(--pv-bad-ink); border-radius: 10px; }
.pv[data-report="tervina"] .tv-tech, .pv[data-report="tervina"] .tv-desc, .pv[data-report="tervina"] .tv-io { margin: 0 0 6px; font-size: 12.5px; line-height: 1.45; }
.pv[data-report="tervina"] .tv-io { font-size: 11.5px; color: var(--pv-ink-2); }
.pv[data-report="tervina"] .tv-sep { margin: 0 6px; }
.pv[data-report="tervina"] .tv-boxes { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; margin: 6px 0; }
.pv[data-report="tervina"] .tv-box { padding: 6px 10px 8px; border-radius: 6px; border-left: 4px solid #d9a21b; background: var(--pv-warn-bg); }
.pv[data-report="tervina"] .tv-box.is-tip { border-left-color: #1f9e78; background: var(--pv-good-bg); }
.pv[data-report="tervina"] .tv-box h4 { margin: 0 0 2px; font-size: 11.5px; font-weight: 600; }
.pv[data-report="tervina"] .tv-box p { margin: 0; font-size: 12px; line-height: 1.45; }
.pv[data-report="tervina"] .tv-profile { margin: 0; }
.pv[data-report="tervina"] .tv-prow { display: grid; grid-template-columns: 92px 1fr; gap: 10px; padding: 7px 0; border-top: 1px solid var(--pv-line-2); }
.pv[data-report="tervina"] .tv-prow dt { font-size: 12px; font-weight: 600; }
.pv[data-report="tervina"] .tv-prow dd { margin: 0; font-size: 12.5px; line-height: 1.45; }
.pv[data-report="tervina"] .tv-gov { width: 100%; border-collapse: collapse; font-size: 12px; }
.pv[data-report="tervina"] .tv-gov th, .pv[data-report="tervina"] .tv-gov td { padding: 6px 8px; text-align: left; vertical-align: top; border-top: 1px solid var(--pv-line-2); line-height: 1.35; }
.pv[data-report="tervina"] .tv-gov thead th { position: sticky; top: 0; background: var(--pv-surface); border-top: 0; border-bottom: 1px solid var(--pv-line); font-size: 11px; color: var(--pv-ink-2); }
.pv[data-report="tervina"] .tv-gov tbody th small { display: block; font-size: 10.5px; font-weight: 400; color: var(--pv-ink-3); }
.pv[data-report="tervina"] .tv-gov td.is-same { text-align: center; color: var(--pv-ink-2); background: var(--pv-tint); }
`;

export default {
  id: 'tervina',
  company: { name: 'Tervina pojišťovna', tag: T('Pojišťovna', 'Insurer') },
  title: T('Datová platforma a provoz BI', 'Data platform & BI operations'),
  asOf: '2026-11-30',
  mainTable: 'refresh',
  theme: {
    primary: '#4458b8',
    accent: '#ff6f61',
    canvas: '#eff1f9',
    header: { bg: '#2b3a8c', fg: '#ffffff', sub: '#c9d0f0', accent: '#ffb3aa' },
    data: ['#4458b8', '#e4604f', '#1f9e78', '#d9a21b', '#a0679c', '#2a9fc2'],
    good: '#107c41',
    bad: '#b4232f',
    py: '#9a9ba8',
    plan: '#3b3a39',
    // tmavý režim: vlastní kroky ověřené validátorem palet proti tmavé ploše (CVD ΔE ≥ 8, kontrast ≥ 3 : 1)
    dark: { data: ['#6881e5', '#e76251', '#22a07a', '#c99400', '#a2699e', '#35a7ca'] },
  },
  fields: {
    variant: { label: T('Varianta platformy', 'Platform variant'), values: VARIANTS.map((v) => v.id), format: (v) => (v === 'today' ? L(T('Dnes', 'Today')) : v === 'fabric' ? 'Fabric' : 'Azure') },
    node: { label: T('Uzel architektury', 'Architecture node'), values: NODES.map((n) => n.id), format: nodeName },
    month: { label: T('Měsíc', 'Month'), values: MONTHS, format: (m) => monthName(m, true) },
    workspace: { label: T('Pracovní prostor', 'Workspace'), values: WS.map((w) => w.id), format: wsName },
    type: { label: T('Typ položky', 'Item type'), values: TYPES.map((t) => t.id), format: typeName },
    gateway: { label: T('Zdroj / gateway', 'Source / gateway'), values: GATEWAYS.map((g) => g.id), format: gwName },
    item: { label: T('Položka', 'Item'), values: ITEM_LIST.map((i) => i.id), format: itemName },
    reason: { label: T('Důvod selhání', 'Failure reason'), values: REASONS.map((r) => r.id), format: reasonName },
    endorsement: { label: T('Endorsement', 'Endorsement'), values: ENDORSE.map((e) => e.id), format: endName },
    label: { label: T('Citlivostní štítek', 'Sensitivity label'), values: LABELS.map((e) => e.id), format: labName },
    owner: { label: T('Vlastník', 'Owner'), values: OWNERS.map((o) => o.id), format: ownerName },
  },
  defaults: { variant: ['today'], node: ['gold'] },
  filters: [
    { field: 'owner', label: T('Vlastník', 'Owner') },
    { field: 'endorsement', label: T('Endorsement', 'Endorsement') },
    { field: 'label', label: T('Citlivostní štítek', 'Sensitivity label') },
  ],
  filtersNote: T('Provozní stránka čte log obnovení (po měsících), governance stránka inventář položek – ten je aktuální snímek, takže filtr měsíce na něj nepůsobí.', 'The operations page reads the refresh log (by month); the governance page reads the item inventory – a current snapshot, so the month filter does not affect it.'),
  tables: build,
  pages: [archPage, opsPage, govPage],
  about,
  css: CSS,
};
