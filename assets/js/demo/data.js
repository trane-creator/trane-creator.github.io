// Ilustrační data pro interaktivní ukázky reportů.
// Vše se generuje deterministicky (při každém načtení stejně) – nejde o skutečná data žádné firmy.
// Měsíční tržby 2025–2026 odpovídají dashboardu v úvodu stránky.

export function random(seed = 1) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const sum = (arr) => arr.reduce((s, v) => s + v, 0);
const normalize = (arr) => {
  const s = sum(arr);
  return arr.map((v) => v / s);
};
const jitter = (rnd, amount) => 1 + (rnd() * 2 - 1) * amount;
const memo = (fn) => {
  let value;
  return () => (value === undefined ? (value = fn()) : value);
};

/* =====================================================================
   PRODEJE (Power BI ukázka, AI agent)
   ===================================================================== */

export const SALES_YEARS = [2024, 2025, 2026];

// měsíční tržby v mil. Kč
const REVENUE = {
  2024: [7.3, 7.1, 7.9, 8.2, 8.6, 8.4, 7.9, 8.1, 9.2, 9.7, 10.3, 11.6],
  2025: [8.2, 7.9, 8.8, 9.1, 9.6, 9.3, 8.7, 9.0, 10.2, 10.8, 11.4, 12.6],
  2026: [9.4, 9.1, 10.3, 10.9, 11.2, 11.8, 11.1, 11.6, 13.9, 14.6, 15.2, 16.8],
};
// hrubá marže v %
const MARGIN = {
  2024: [28.8, 29.0, 28.9, 29.2, 29.4, 29.6, 28.9, 29.1, 29.4, 29.5, 29.3, 29.3],
  2025: [29.1, 29.4, 29.0, 29.6, 29.9, 30.1, 29.5, 29.7, 30.0, 30.2, 30.1, 30.4],
  2026: [30.6, 30.9, 31.0, 31.2, 31.4, 31.5, 31.3, 31.7, 32.0, 32.2, 32.3, 32.6],
};
const CHANNEL_MIX = { 2024: [0.37, 0.48, 0.15], 2025: [0.41, 0.44, 0.15], 2026: [0.46, 0.38, 0.16] };
const PLAN_TOTAL = { 2024: 102, 2025: 113, 2026: 142 };
const PLAN_CHANNEL_MIX = { 2024: [0.36, 0.49, 0.15], 2025: [0.39, 0.46, 0.15], 2026: [0.44, 0.4, 0.16] };

export const CHANNELS = [
  { id: 'ESH', name: { cs: 'E-shop', en: 'E-shop' }, aov: 1850, gm: -1.5 },
  { id: 'POB', name: { cs: 'Pobočky', en: 'Branches' }, aov: 2350, gm: 1 },
  { id: 'PAR', name: { cs: 'Partneři', en: 'Partners' }, aov: 11800, gm: -3 },
];

export const REGIONS = [
  { id: 'PHA', name: { cs: 'Praha', en: 'Prague' }, w: 0.31, tilt: 1.07 },
  { id: 'JHM', name: { cs: 'Jihomoravský', en: 'South Moravia' }, w: 0.2, tilt: 1.1 },
  { id: 'MSK', name: { cs: 'Moravskoslezský', en: 'Moravia-Silesia' }, w: 0.19, tilt: 0.9 },
  { id: 'STC', name: { cs: 'Středočeský', en: 'Central Bohemia' }, w: 0.16, tilt: 1.0 },
  { id: 'PLK', name: { cs: 'Plzeňský', en: 'Plzeň' }, w: 0.14, tilt: 0.95 },
];

export const CATEGORIES = [
  {
    id: 'ELE', name: { cs: 'Elektronika', en: 'Electronics' }, w: 0.3, gm: 21, trend: 1.08, aov: 1.8,
    season: [0.9, 0.85, 0.9, 0.9, 0.95, 1.0, 1.3, 1.2, 1.0, 1.05, 1.25, 1.5],
    channel: [1.25, 0.95, 0.9],
    subs: [
      { id: 'TEL', name: { cs: 'Telefony', en: 'Phones' }, w: 0.42, gm: -1 },
      { id: 'NTB', name: { cs: 'Notebooky', en: 'Laptops' }, w: 0.38, gm: -3 },
      { id: 'PRI', name: { cs: 'Příslušenství', en: 'Accessories' }, w: 0.2, gm: 8 },
    ],
  },
  {
    id: 'DOM', name: { cs: 'Domácnost', en: 'Home' }, w: 0.24, gm: 33, trend: 0.98, aov: 0.8,
    season: [0.95, 0.9, 1.0, 1.0, 1.0, 0.95, 0.9, 0.95, 1.0, 1.05, 1.1, 1.25],
    channel: [0.95, 1.15, 0.8],
    subs: [
      { id: 'KUC', name: { cs: 'Kuchyně', en: 'Kitchen' }, w: 0.4, gm: 1 },
      { id: 'UKL', name: { cs: 'Úklid', en: 'Cleaning' }, w: 0.25, gm: -2 },
      { id: 'BYD', name: { cs: 'Bydlení', en: 'Living' }, w: 0.35, gm: 1 },
    ],
  },
  {
    id: 'SPO', name: { cs: 'Sport', en: 'Sports' }, w: 0.19, gm: 35, trend: 1.02, aov: 1.1,
    season: [0.8, 0.8, 0.95, 1.15, 1.25, 1.25, 1.15, 1.1, 1.0, 0.9, 0.85, 1.0],
    channel: [1.0, 1.1, 0.6],
    subs: [
      { id: 'CYK', name: { cs: 'Cyklo', en: 'Cycling' }, w: 0.4, gm: -1 },
      { id: 'OUT', name: { cs: 'Outdoor', en: 'Outdoor' }, w: 0.35, gm: 2 },
      { id: 'FIT', name: { cs: 'Fitness', en: 'Fitness' }, w: 0.25, gm: 0 },
    ],
  },
  {
    id: 'KAN', name: { cs: 'Kancelář', en: 'Office' }, w: 0.15, gm: 29, trend: 0.92, aov: 0.9,
    season: [1.1, 1.05, 1.05, 0.95, 0.95, 0.9, 0.8, 0.95, 1.2, 1.05, 1.0, 0.95],
    channel: [0.8, 0.85, 2.2],
    subs: [
      { id: 'PAP', name: { cs: 'Papír a potřeby', en: 'Paper & supplies' }, w: 0.45, gm: 3 },
      { id: 'NAB', name: { cs: 'Nábytek', en: 'Furniture' }, w: 0.3, gm: -2 },
      { id: 'TIS', name: { cs: 'Tisk', en: 'Printing' }, w: 0.25, gm: -1 },
    ],
  },
  {
    id: 'ZAH', name: { cs: 'Zahrada', en: 'Garden' }, w: 0.12, gm: 38, trend: 1.0, aov: 1.0,
    season: [0.4, 0.5, 0.9, 1.6, 1.8, 1.6, 1.3, 1.1, 0.8, 0.6, 0.5, 0.6],
    channel: [0.9, 1.2, 0.7],
    subs: [
      { id: 'NAR', name: { cs: 'Nářadí', en: 'Tools' }, w: 0.4, gm: 0 },
      { id: 'ZAV', name: { cs: 'Zavlažování', en: 'Irrigation' }, w: 0.25, gm: 3 },
      { id: 'ZNA', name: { cs: 'Zahradní nábytek', en: 'Garden furniture' }, w: 0.35, gm: -2 },
    ],
  },
];

const REGION_CHANNEL = { PHA: [1.15, 0.95, 1.0], MSK: [0.9, 1.15, 1.0] };

function regionShares(year) {
  return normalize(REGIONS.map((r) => r.w * Math.pow(r.tilt, year - 2024)));
}

function categoryShares(year, month, channel) {
  return normalize(
    CATEGORIES.map((c) => c.w * c.season[month] * Math.pow(c.trend, year - 2024) * c.channel[channel])
  );
}

/**
 * Faktová tabulka prodejů: rok × měsíc × region × kanál × podkategorie.
 * rev = tržby (mil. Kč), gm = hrubý zisk (mil. Kč), ord = počet objednávek.
 * Plán je na úrovni rok × měsíc × region × kanál × kategorie (jiná granularita).
 */
export const salesData = memo(() => {
  const rnd = random(20260312);
  const facts = [];
  const plan = [];

  for (const y of SALES_YEARS) {
    const rShares = regionShares(y);
    for (let m = 0; m < 12; m++) {
      const total = REVENUE[y][m];
      const chShares = normalize(CHANNEL_MIX[y].map((v) => v * jitter(rnd, 0.03)));
      const monthRows = [];
      CHANNELS.forEach((ch, chi) => {
        const cells = [];
        const cShares = categoryShares(y, m, chi);
        REGIONS.forEach((r, ri) => {
          const rc = (REGION_CHANNEL[r.id] || [1, 1, 1])[chi];
          CATEGORIES.forEach((c, ci) => {
            c.subs.forEach((s, si) => {
              const w = rShares[ri] * rc * jitter(rnd, 0.05) * cShares[ci] * s.w * jitter(rnd, 0.07);
              cells.push({ y, m, r: ri, ch: chi, c: ci, s: si, w });
            });
          });
        });
        const chTotal = total * chShares[chi];
        const wSum = sum(cells.map((x) => x.w));
        for (const cell of cells) {
          const c = CATEGORIES[cell.c];
          const rev = (chTotal * cell.w) / wSum;
          const gmPct = c.gm + c.subs[cell.s].gm + ch.gm + (rnd() * 2 - 1) * 0.8;
          const aov = ch.aov * c.aov * jitter(rnd, 0.08);
          monthRows.push({ y, m, r: cell.r, ch: chi, c: cell.c, s: cell.s, rev, gmPct, ord: (rev * 1e6) / aov });
        }
      });
      // doladění marže tak, aby celkový měsíc odpovídal dashboardu v úvodu
      const revSum = sum(monthRows.map((x) => x.rev));
      const gmNow = sum(monthRows.map((x) => x.rev * x.gmPct)) / revSum;
      const shift = MARGIN[y][m] - gmNow;
      for (const row of monthRows) {
        facts.push({ y: row.y, m: row.m, r: row.r, ch: row.ch, c: row.c, s: row.s, rev: row.rev, gm: (row.rev * (row.gmPct + shift)) / 100, ord: row.ord });
      }
    }
  }

  // plán: tvar podle loňského roku, struktura podle loňských podílů
  for (const y of SALES_YEARS) {
    const base = REVENUE[y - 1] || REVENUE[y];
    const shape = normalize(base);
    const ref = facts.filter((f) => f.y === (REVENUE[y - 1] ? y - 1 : y));
    for (let m = 0; m < 12; m++) {
      const monthPlan = PLAN_TOTAL[y] * shape[m];
      CHANNELS.forEach((ch, chi) => {
        const chPlan = monthPlan * PLAN_CHANNEL_MIX[y][chi];
        const cells = new Map();
        for (const f of ref) {
          if (f.m !== m || f.ch !== chi) continue;
          const key = f.r * 10 + f.c;
          cells.set(key, (cells.get(key) || 0) + f.rev);
        }
        const total = sum([...cells.values()]);
        for (const [key, v] of cells) {
          plan.push({ y, m, r: Math.floor(key / 10), ch: chi, c: key % 10, plan: (chPlan * v) / total });
        }
      });
    }
  }
  return { facts, plan };
});

/* =====================================================================
   LOGISTIKA (Qlik ukázka) – rok 2026
   ===================================================================== */

export const WAREHOUSES = [
  { id: 'PHA', name: { cs: 'Praha', en: 'Prague' }, w: 0.45, serves: ['CZB', 'CZM', 'SK', 'DE', 'PL'] },
  { id: 'BRN', name: { cs: 'Brno', en: 'Brno' }, w: 0.33, serves: ['CZB', 'CZM', 'SK', 'DE'] },
  { id: 'OVA', name: { cs: 'Ostrava', en: 'Ostrava' }, w: 0.22, serves: ['CZB', 'CZM', 'SK', 'PL'] },
];
export const CARRIERS = [
  { id: 'ALF', name: 'Alfa Logistic', w: 0.27, otif: 0.956, cost: 182, delay: 0.3, serves: ['CZB', 'CZM', 'SK'] },
  { id: 'BET', name: 'Beta Cargo', w: 0.22, otif: 0.934, cost: 168, delay: 0.32, serves: ['CZB', 'CZM', 'SK', 'DE', 'PL'] },
  { id: 'GAM', name: 'Gama Trans', w: 0.2, otif: 0.902, cost: 149, delay: 0.5, serves: ['CZB', 'CZM', 'PL'] },
  { id: 'DEL', name: 'Delta Express', w: 0.17, otif: 0.968, cost: 215, delay: 0.25, serves: ['CZB', 'CZM'] },
  { id: 'OME', name: 'Omega Freight', w: 0.14, otif: 0.889, cost: 389, delay: 0.52, serves: ['SK', 'DE', 'PL'] },
];
export const DESTINATIONS = [
  { id: 'CZB', name: { cs: 'Čechy', en: 'Bohemia' }, w: 0.38, cf: 1 },
  { id: 'CZM', name: { cs: 'Morava', en: 'Moravia' }, w: 0.3, cf: 1.05 },
  { id: 'SK', name: { cs: 'Slovensko', en: 'Slovakia' }, w: 0.14, cf: 1.35 },
  { id: 'DE', name: { cs: 'Německo', en: 'Germany' }, w: 0.11, cf: 1.8 },
  { id: 'PL', name: { cs: 'Polsko', en: 'Poland' }, w: 0.07, cf: 1.6 },
];
export const REASONS = [
  { id: 'OK', name: { cs: 'Bez problému', en: 'No issue' } },
  { id: 'CAP', name: { cs: 'Kapacita skladu', en: 'Warehouse capacity' } },
  { id: 'CAR', name: { cs: 'Zpoždění dopravce', en: 'Carrier delay' } },
  { id: 'INC', name: { cs: 'Neúplná dodávka', en: 'Incomplete delivery' } },
  { id: 'ADR', name: { cs: 'Chybná adresa', en: 'Wrong address' } },
  { id: 'DMG', name: { cs: 'Poškození', en: 'Damage' } },
];
const SHIP_SEASON = [0.85, 0.82, 0.92, 0.95, 0.98, 0.96, 0.9, 0.93, 1.02, 1.08, 1.22, 1.38];
// Provozní události, které má heatmapa odhalit: [sklad ('*' = všechny), měsíc, pokles OTIF, příčina (index v REASONS)]
const SHIP_EVENTS = [
  ['OVA', 0, 0.008, 2], // zima: zpoždění dopravců na severu
  ['OVA', 1, 0.014, 2],
  ['PHA', 2, 0.016, 3], // březen: přechod na nový WMS → neúplné dodávky
  ['PHA', 3, 0.007, 3],
  ['BRN', 6, 0.015, 1], // léto: dovolené → kapacita skladu
  ['BRN', 7, 0.02, 1],
  ['*', 10, 0.006, 1], // vrchol sezóny pro všechny sklady
  ['*', 11, 0.01, 1],
  ['OVA', 10, 0.042, 1], // Ostrava v sezóně nestíhá
  ['OVA', 11, 0.048, 1],
];

/** Zásilky: měsíc × sklad × dopravce × destinace × příčina (OK = bez problému). n = počet, cost = Kč. */
export const logisticsData = memo(() => {
  const rnd = random(4711);
  const rows = [];
  for (let m = 0; m < 12; m++) {
    WAREHOUSES.forEach((wh, wi) => {
      CARRIERS.forEach((car, ci) => {
        DESTINATIONS.forEach((dest, di) => {
          if (!wh.serves.includes(dest.id) || !car.serves.includes(dest.id)) return;
          const n = Math.round(10500 * SHIP_SEASON[m] * wh.w * car.w * dest.w * 3.1 * jitter(rnd, 0.12));
          if (n <= 0) return;
          const events = SHIP_EVENTS.filter(([w, em]) => (w === '*' || w === wh.id) && em === m);
          let otif = car.otif * jitter(rnd, 0.008);
          events.forEach(([, , drop]) => { otif -= drop; });
          if (dest.id === 'DE') otif -= 0.012;
          otif = Math.min(0.995, otif);
          const ok = Math.round(n * otif);
          const issues = n - ok;
          // váhy příčin: kapacita, zpoždění dopravce, neúplná dodávka, adresa, poškození; událost posílí svou příčinu
          const base = [0.14, car.delay, 0.2, 0.11, 0.07];
          events.forEach(([, , drop, ri]) => { base[ri - 1] += drop * 11; });
          const weights = normalize(base.map((v) => v * jitter(rnd, 0.25)));
          const split = weights.map((w) => Math.floor(issues * w));
          split[1] += issues - sum(split);
          const costPer = car.cost * dest.cf * jitter(rnd, 0.04);
          const push = (ri, count) => {
            if (count > 0) rows.push({ m, wh: wi, car: ci, dest: di, rs: ri, n: count, cost: count * costPer });
          };
          push(0, ok);
          split.forEach((count, i) => push(i + 1, count));
        });
      });
    });
  }
  return rows;
});

/* =====================================================================
   FINANCE – plán vs. skutečnost nákladů, leden–listopad 2026
   ===================================================================== */

export const FIN_MONTHS = 11;
export const COST_CENTERS = [
  { id: 'IT', name: { cs: 'IT', en: 'IT' } },
  { id: 'MKT', name: { cs: 'Marketing', en: 'Marketing' } },
  { id: 'OBC', name: { cs: 'Obchod', en: 'Sales' } },
  { id: 'LOG', name: { cs: 'Logistika', en: 'Logistics' } },
  { id: 'PRV', name: { cs: 'Provoz', en: 'Operations' } },
  { id: 'HR', name: { cs: 'HR', en: 'HR' } },
  { id: 'FIN', name: { cs: 'Finance', en: 'Finance' } },
  { id: 'VED', name: { cs: 'Vedení', en: 'Management' } },
];
export const ACCOUNTS = [
  { id: 'PER', name: { cs: 'Osobní náklady', en: 'Personnel' } },
  { id: 'SLU', name: { cs: 'Služby', en: 'Services' } },
  { id: 'MAT', name: { cs: 'Materiál', en: 'Materials' } },
  { id: 'ENE', name: { cs: 'Energie', en: 'Energy' } },
  { id: 'ODP', name: { cs: 'Odpisy', en: 'Depreciation' } },
];
// roční plán v mil. Kč – sloupce odpovídají ACCOUNTS
const BUDGET = {
  IT: [14.0, 9.6, 1.2, 0.8, 4.4],
  MKT: [8.5, 12.0, 1.6, 0.2, 0.6],
  OBC: [26.0, 4.2, 0.9, 0.4, 0.8],
  LOG: [18.5, 6.8, 5.6, 2.9, 3.6],
  PRV: [22.0, 5.1, 7.2, 6.4, 5.8],
  HR: [6.2, 1.9, 0.3, 0.1, 0.2],
  FIN: [7.4, 2.2, 0.2, 0.1, 0.3],
  VED: [9.0, 2.6, 0.2, 0.1, 0.4],
};
const FLAT = Array(12).fill(1);
const FIN_SEASON = {
  PER: [1, 1, 1, 1, 1, 1.3, 1, 1, 1, 1, 1, 1.3],
  ENE: [1.5, 1.4, 1.2, 0.9, 0.7, 0.6, 0.6, 0.6, 0.7, 0.9, 1.3, 1.6],
  MKT_SLU: [0.6, 0.8, 1.6, 1.0, 0.9, 0.7, 0.5, 0.6, 1.5, 1.2, 1.4, 1.2],
};

function finVariance(cc, acc, m) {
  if (acc === 'ENE') return m === 0 ? 1.03 : 0.91;
  if (cc === 'IT' && acc === 'SLU') return m < 5 ? 1.04 : 1.22;
  if (cc === 'MKT' && acc === 'SLU') return m === 2 ? 0.62 : m === 3 ? 1.45 : m === 8 ? 1.18 : 1;
  if (cc === 'LOG' && acc === 'MAT') return 1.07;
  if (cc === 'PRV' && acc === 'MAT') return 1.03;
  if (cc === 'HR' && acc === 'SLU') return 0.86;
  if (cc === 'IT' && acc === 'ODP') return 0.93;
  if (cc === 'OBC' && acc === 'PER') return m >= 6 ? 1.05 : 1.0;
  if (acc === 'PER') return 1.012;
  return 1;
}

/** Hlavní kniha (zjednodušeně): nákladové středisko × účetní skupina × měsíc. plan/act v mil. Kč. */
export const financeData = memo(() => {
  const rnd = random(902);
  const rows = [];
  COST_CENTERS.forEach((cc, cci) => {
    ACCOUNTS.forEach((acc, ai) => {
      const season = cc.id === 'MKT' && acc.id === 'SLU' ? FIN_SEASON.MKT_SLU : FIN_SEASON[acc.id] || FLAT;
      const seasonSum = sum(season);
      for (let m = 0; m < FIN_MONTHS; m++) {
        const plan = (BUDGET[cc.id][ai] * season[m]) / seasonSum;
        const act = plan * finVariance(cc.id, acc.id, m) * jitter(rnd, 0.02);
        rows.push({ cc: cci, a: ai, m, plan, act });
      }
    });
  });
  return rows;
});

/** Roční plán celkem (pro odhad za celý rok). */
export const financeAnnualPlan = () => sum(Object.values(BUDGET).flat());

/** Plán na zbývající měsíce roku (skutečnost ještě není) – pro odhad za celý rok. */
export const financeRemainingPlan = memo(() => {
  const rows = [];
  COST_CENTERS.forEach((cc, cci) => {
    ACCOUNTS.forEach((acc, ai) => {
      const season = cc.id === 'MKT' && acc.id === 'SLU' ? FIN_SEASON.MKT_SLU : FIN_SEASON[acc.id] || FLAT;
      const seasonSum = sum(season);
      for (let m = FIN_MONTHS; m < 12; m++) rows.push({ cc: cci, a: ai, m, plan: (BUDGET[cc.id][ai] * season[m]) / seasonSum });
    });
  });
  return rows;
});
