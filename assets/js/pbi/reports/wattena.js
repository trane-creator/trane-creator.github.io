// Wattena Energie – fiktivní energetická společnost (dodávky elektřiny a plynu, distribuční služby).
// Report „Náklady: plán vs. skutečnost“ ve stylu Power BI. Všechna čísla jsou vymyšlená a generují se
// deterministicky v prohlížeči (při každém načtení stejně).

import { T, L, num, money, pct, axis, monthName, sum, group, ratio, growth, random, jitter, mix, inkOn, textWidth, fitText } from '../core.js';
import { svgEl } from '../../util.js';

/* =====================================================================
   DIMENZE
   ===================================================================== */

const YEAR = 2026;
const LAST = 11; // poslední uzavřený měsíc (data k 30. 11. 2026)
const TOL = 0.01; // firemní pravidlo: tolerance odchylky ±1 % – jediné místo, kde je číslo zapsané
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

const DIVS = [
  { id: 'DIS', cs: 'Distribuce', en: 'Distribution' },
  { id: 'OBC', cs: 'Obchod a zákazníci', en: 'Sales & customers' },
  { id: 'ITD', cs: 'IT a digitalizace', en: 'IT & digital' },
  { id: 'POD', cs: 'Podpůrné útvary', en: 'Corporate functions' },
];
const DIV = Object.fromEntries(DIVS.map((d) => [d.id, d]));

// roční plán 2026 v mil. Kč po účetních skupinách: [PER, SLU, MAT, ITL, OPR, ENE, NAJ, OST]
const CCS = [
  { id: 'DIS-PRO', div: 'DIS', cs: 'Provoz sítě', en: 'Grid operations', owner: T('Vedoucí provozu sítě', 'Head of grid operations'), b: [386, 62, 118, 9, 96, 38, 34, 21] },
  { id: 'DIS-UDR', div: 'DIS', cs: 'Údržba a opravy sítě', en: 'Grid maintenance', owner: T('Vedoucí údržby sítě', 'Head of grid maintenance'), b: [234, 48, 86, 5, 214, 14, 22, 12] },
  { id: 'DIS-MER', div: 'DIS', cs: 'Měření a odečty', en: 'Metering', owner: T('Vedoucí měření', 'Head of metering'), b: [117, 36, 42, 11, 9, 4, 13, 7] },
  { id: 'DIS-DSP', div: 'DIS', cs: 'Dispečink', en: 'Control room', owner: T('Vedoucí dispečinku', 'Head of control room'), b: [77, 9, 2, 24, 6, 7, 3, 4] },
  { id: 'OBC-ZAK', div: 'OBC', cs: 'Zákaznické centrum', en: 'Customer care', owner: T('Vedoucí zákaznického centra', 'Head of customer care'), b: [125, 58, 1, 21, 1, 3, 14, 9] },
  { id: 'OBC-B2B', div: 'OBC', cs: 'Obchod B2B', en: 'B2B sales', owner: T('Vedoucí obchodu B2B', 'Head of B2B sales'), b: [56, 14, 0.5, 4, 0.3, 0.6, 4, 8] },
  { id: 'OBC-DOM', div: 'OBC', cs: 'Marketing a domácnosti', en: 'Marketing & residential', owner: T('Vedoucí marketingu', 'Head of marketing'), b: [58, 74, 2, 6, 0.3, 0.7, 5, 11] },
  { id: 'OBC-FAK', div: 'OBC', cs: 'Fakturace a pohledávky', en: 'Billing & collections', owner: T('Vedoucí fakturace', 'Head of billing'), b: [64, 41, 1, 12, 0.2, 1, 6, 18] },
  { id: 'ITD-PRV', div: 'ITD', cs: 'IT provoz', en: 'IT operations', owner: T('Vedoucí IT provozu', 'Head of IT operations'), b: [74, 38, 3, 96, 7, 9, 12, 3] },
  { id: 'ITD-APL', div: 'ITD', cs: 'Aplikace a licence', en: 'Applications & licences', owner: T('Ředitel IT (CIO)', 'CIO'), b: [65, 52, 0.5, 168, 0.5, 0.5, 3, 2] },
  { id: 'ITD-SEC', div: 'ITD', cs: 'Kybernetická bezpečnost', en: 'Cyber security', owner: T('Manažer bezpečnosti (CISO)', 'CISO'), b: [24, 22, 0.2, 31, 0.1, 0.2, 1, 1.5] },
  { id: 'POD-FIN', div: 'POD', cs: 'Finance a controlling', en: 'Finance & controlling', owner: T('Finanční ředitel (CFO)', 'CFO'), b: [52, 19, 0.4, 6, 0.2, 0.6, 4, 5] },
  { id: 'POD-HR', div: 'POD', cs: 'Lidské zdroje', en: 'Human resources', owner: T('Vedoucí HR', 'Head of HR'), b: [26, 14, 0.3, 4, 0.1, 0.4, 2, 9] },
  { id: 'POD-SPR', div: 'POD', cs: 'Správa budov a vozidel', en: 'Facilities & fleet', owner: T('Vedoucí správy majetku', 'Head of facilities'), b: [26, 31, 9, 1, 42, 46, 58, 14] },
  { id: 'POD-VED', div: 'POD', cs: 'Vedení a právní', en: 'Management & legal', owner: T('Vedoucí právního útvaru', 'Head of legal'), b: [48, 26, 0.3, 2, 0.1, 0.5, 3, 16] },
];
const CC = Object.fromEntries(CCS.map((c) => [c.id, c]));

// účetní skupiny (pořadí = pořadí ve vodopádu); s = krátký popisek pro osy
const GRPS = [
  { id: 'PER', cs: 'Osobní náklady', en: 'Personnel', s: T('Osobní', 'Personnel') },
  { id: 'SLU', cs: 'Externí služby', en: 'External services', s: T('Služby', 'Services') },
  { id: 'MAT', cs: 'Materiál', en: 'Materials', s: T('Materiál', 'Materials') },
  { id: 'ITL', cs: 'IT a licence', en: 'IT & licences', s: T('IT', 'IT') },
  { id: 'OPR', cs: 'Opravy a údržba', en: 'Repairs & maintenance', s: T('Opravy', 'Repairs') },
  { id: 'ENE', cs: 'Energie pro vlastní spotřebu', en: 'Energy for own use', s: T('Energie', 'Energy') },
  { id: 'NAJ', cs: 'Nájemné a leasing', en: 'Rent & leases', s: T('Nájmy', 'Leases') },
  { id: 'OST', cs: 'Ostatní', en: 'Other', s: T('Ostatní', 'Other') },
];
const GRP = Object.fromEntries(GRPS.map((g) => [g.id, g]));

// analytické účty (účtová třída 5 – náklady)
const ACCTS = [
  { id: '521000', grp: 'PER', cs: 'Mzdy', en: 'Wages' },
  { id: '524000', grp: 'PER', cs: 'Zákonné odvody', en: 'Payroll taxes' },
  { id: '527000', grp: 'PER', cs: 'Sociální náklady', en: 'Social costs' },
  { id: '518110', grp: 'SLU', cs: 'Poradenství a právo', en: 'Consulting & legal' },
  { id: '518120', grp: 'SLU', cs: 'Dodavatelé a outsourcing', en: 'Contractors & outsourcing' },
  { id: '518130', grp: 'SLU', cs: 'Marketing', en: 'Marketing' },
  { id: '518140', grp: 'SLU', cs: 'Tisk a poštovné', en: 'Print & postage' },
  { id: '501100', grp: 'MAT', cs: 'Materiál pro síť', en: 'Grid materials' },
  { id: '501200', grp: 'MAT', cs: 'Pohonné hmoty', en: 'Fuel' },
  { id: '501300', grp: 'MAT', cs: 'Drobný materiál', en: 'Small items' },
  { id: '518510', grp: 'ITL', cs: 'Licence software', en: 'Software licences' },
  { id: '518520', grp: 'ITL', cs: 'Cloud a hosting', en: 'Cloud & hosting' },
  { id: '518530', grp: 'ITL', cs: 'Telekomunikace', en: 'Telecoms' },
  { id: '511100', grp: 'OPR', cs: 'Opravy sítě', en: 'Grid repairs' },
  { id: '511200', grp: 'OPR', cs: 'Opravy budov', en: 'Building repairs' },
  { id: '511300', grp: 'OPR', cs: 'Opravy vozidel', en: 'Vehicle repairs' },
  { id: '502100', grp: 'ENE', cs: 'Elektřina', en: 'Electricity' },
  { id: '502200', grp: 'ENE', cs: 'Plyn a teplo', en: 'Gas & heat' },
  { id: '518810', grp: 'NAJ', cs: 'Nájemné', en: 'Rent' },
  { id: '518820', grp: 'NAJ', cs: 'Operativní leasing', en: 'Operating leases' },
  { id: '512000', grp: 'OST', cs: 'Cestovné', en: 'Travel' },
  { id: '548100', grp: 'OST', cs: 'Pojištění', en: 'Insurance' },
  { id: '548900', grp: 'OST', cs: 'Jiné provozní', en: 'Other operating' },
];
const ACCT = Object.fromEntries(ACCTS.map((a) => [a.id, a]));

/** Rozpad skupiny na účty podle typu střediska (podíly v pořadí účtů skupiny). */
function weights(cc, g) {
  const d = cc.slice(0, 3);
  if (g === 'PER') return [0.735, 0.248, 0.017];
  if (g === 'SLU') {
    const own = { 'OBC-DOM': [0.08, 0.12, 0.78, 0.02], 'OBC-FAK': [0.05, 0.25, 0, 0.7], 'OBC-ZAK': [0.03, 0.85, 0.02, 0.1], 'POD-VED': [0.85, 0.12, 0.03, 0], 'POD-FIN': [0.8, 0.15, 0, 0.05], 'POD-HR': [0.3, 0.6, 0.1, 0] }[cc];
    return own || (d === 'ITD' ? [0.35, 0.65, 0, 0] : d === 'DIS' ? [0.08, 0.9, 0, 0.02] : [0.2, 0.7, 0.05, 0.05]);
  }
  if (g === 'MAT') return d === 'DIS' ? (cc === 'DIS-MER' ? [0.9, 0.08, 0.02] : [0.82, 0.15, 0.03]) : cc === 'POD-SPR' ? [0, 0.75, 0.25] : [0, 0.3, 0.7];
  if (g === 'ITL') return { 'ITD-APL': [0.7, 0.28, 0.02], 'ITD-PRV': [0.3, 0.45, 0.25], 'ITD-SEC': [0.75, 0.2, 0.05], 'DIS-DSP': [0.6, 0.1, 0.3] }[cc] || [0.5, 0.1, 0.4];
  if (g === 'OPR') return d === 'DIS' ? (cc === 'DIS-MER' ? [0.6, 0, 0.4] : cc === 'DIS-DSP' ? [0.5, 0.4, 0.1] : [0.88, 0.02, 0.1]) : cc === 'POD-SPR' ? [0, 0.6, 0.4] : [0, 0.7, 0.3];
  if (g === 'ENE') return [0.7, 0.3];
  if (g === 'NAJ') return d === 'DIS' ? [0.25, 0.75] : [0.65, 0.35];
  return cc === 'POD-SPR' ? [0.1, 0.7, 0.2] : [0.3, 0.3, 0.4];
}

// sezónnost plánu po skupinách [led … pro] a výjimky pro konkrétní středisko
const SEAS = {
  PER: [0.97, 0.97, 1.07, 1, 1, 1.06, 1, 1, 1, 1, 1, 1.12], // odměny v březnu, červnu a prosinci
  SLU: [0.85, 0.9, 1, 1, 1, 0.95, 0.85, 0.85, 1.05, 1.1, 1.15, 1.3],
  MAT: [0.7, 0.75, 0.9, 1.05, 1.15, 1.2, 1.15, 1.15, 1.15, 1.1, 0.95, 0.85], // stavební sezóna
  ITL: [2, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 1, 0.9, 0.9], // obnova licencí v lednu
  OPR: [0.75, 0.75, 0.9, 1.05, 1.1, 1.15, 1.15, 1.15, 1.1, 1.05, 0.95, 0.9],
  ENE: [1.5, 1.4, 1.2, 0.9, 0.7, 0.6, 0.6, 0.6, 0.7, 0.9, 1.3, 1.6],
  NAJ: Array(12).fill(1),
  OST: [0.9, 1, 1.05, 1.05, 1, 0.9, 0.8, 0.8, 1.05, 1.15, 1.1, 1.2],
};
const SEAS_CC = {
  'OBC-DOM|SLU': [0.5, 0.7, 1.4, 1.3, 1, 0.6, 0.5, 0.6, 1.4, 1.6, 1.3, 1.1], // jarní a podzimní kampaň
  'DIS-MER|MAT': [0.5, 0.5, 0.7, 0.9, 1.5, 1.6, 1.5, 1.5, 1.4, 0.9, 0.6, 0.4], // dodávky elektroměrů
  'ITD-APL|ITL': [2.2, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 1.3, 0.85, 0.85], // obnova + plánovaný true-up
};
const GROW = { PER: 0.045, SLU: 0.02, MAT: 0.03, ITL: 0.1, OPR: 0.02, ENE: -0.05, NAJ: 0.03, OST: 0.02 }; // plán 2026 proti 2025
const WAGE = 1.0106; // kolektivní smlouva: +5,1 % od dubna místo plánovaných +4,0 %
const ENE_F = [0.87, 0.85, 0.92, 0.95, 0.96, 0.96, 0.96, 0.96, 0.96, 0.95, 0.94, 1]; // mírná zima a nižší cena energie

// příběhy ve skutečnosti 2026: středisko × účet × { měsíc: mil. Kč proti plánu }
const EVENTS = [
  { cc: 'DIS-UDR', acct: '511100', d: { 3: 22, 4: 8, 5: 2 } }, // vichřice 14. 3.
  { cc: 'DIS-UDR', acct: '501100', d: { 3: 4, 4: 1.5 } },
  { cc: 'DIS-PRO', acct: '521000', d: { 3: 2.6, 4: -0.9, 5: -1.7, 6: -1.95, 7: -1.7, 8: -1.35, 9: -1, 10: -0.5, 11: -0.2 } }, // přesčasy × neobsazená místa
  { cc: 'DIS-PRO', acct: '524000', d: { 3: 0.9, 4: -0.3, 5: -0.6, 6: -0.65, 7: -0.6, 8: -0.45, 9: -0.3, 10: -0.2, 11: -0.1 } },
  { cc: 'DIS-PRO', acct: '518120', d: { 3: 2.5, 6: 1.2, 7: 1.5, 8: 1.5, 9: 1 } },
  { cc: 'ITD-APL', acct: '518120', d: { 5: 4, 6: 3, 7: 2, 8: 1 } }, // hypercare po spuštění portálu
  { cc: 'ITD-APL', acct: '518520', d: { 6: 1.4, 7: 1.4, 8: 1.4, 9: 1.4, 10: 1.4, 11: 1.4 } },
  { cc: 'ITD-APL', acct: '518510', d: { 10: 18 } }, // true-up licencí
  { cc: 'OBC-ZAK', acct: '518120', d: { 5: 3.5, 6: 4, 7: 2.5, 8: 1 } },
  { cc: 'OBC-FAK', acct: '518140', d: { 6: -0.9, 7: -0.9, 8: -0.9, 9: -0.9, 10: -0.9, 11: -0.9 } },
  { cc: 'DIS-MER', acct: '501100', d: { 5: -3.5, 6: -4.5, 7: -4, 8: -4, 9: -3, 10: 1.5, 11: 2 } }, // zpožděné elektroměry
  { cc: 'OBC-DOM', acct: '518130', d: { 9: -1, 10: -6.5, 11: -4 } }, // kampaň přesunutá na leden 2027
  { cc: 'ITD-SEC', acct: '518110', d: { 9: 2.5, 10: 2 } },
  { cc: 'POD-VED', acct: '518110', d: { 6: 1.8, 7: 1.2 } },
  { cc: 'POD-HR', acct: '518120', d: { 7: 0.8, 8: 1, 9: 0.8 } },
  { cc: 'POD-SPR', acct: '511200', d: { 8: 3.5 } },
  { cc: 'POD-SPR', acct: '518810', d: { 7: -0.4, 8: -0.4, 9: -0.4, 10: -0.4, 11: -0.4 } },
];

// komentáře vlastníků (v praxi seznam SharePoint): středisko × skupina × období
const KIND = { timing: T('Časový posun', 'Timing'), perm: T('Trvalé', 'Permanent'), once: T('Jednorázové', 'One-off') };
const COMMENTS = [
  { cc: 'DIS-UDR', grp: 'OPR', from: 3, to: 5, kind: 'once', text: T('Vichřice 14. 3. poškodila 37 km vedení VN v severní oblasti; opravy dělaly dodavatelské firmy.', 'The 14 March windstorm damaged 37 km of MV lines in the northern area; contractors did the repairs.'), action: T('Pojistná událost nahlášena; plnění v Q1 2027 půjde do výnosů, náklady nesníží.', 'Insurance claim filed; the Q1 2027 payout will be income, not a cost reduction.') },
  { cc: 'DIS-UDR', grp: 'MAT', from: 3, to: 4, kind: 'once', text: T('Sloupy a vodiče na opravy po vichřici.', 'Poles and conductors for the storm repairs.'), action: T('Pohotovostní zásoba doplněna; součást pojistné události.', 'Emergency stock replenished; part of the insurance claim.') },
  { cc: 'ITD-APL', grp: 'ITL', from: 6, to: 11, kind: 'perm', text: T('Roční true-up licencí: o 240 uživatelů víc po spuštění portálu; cloud nad plán od června.', 'Annual licence true-up: 240 more users after the portal launch; cloud above plan since June.'), action: T('Úklid licencí (neaktivní účty, nižší edice), cíl −6 mil. Kč ročně; plán 2027 navýšen.', 'Licence clean-up (inactive accounts, lower editions), target CZK 6M a year; 2027 budget raised.') },
  { cc: 'ITD-APL', grp: 'SLU', from: 5, to: 8, kind: 'once', text: T('Hypercare dodavatele po spuštění portálu a nové fakturace.', 'Vendor hypercare after the portal and new billing go-live.'), action: T('Ukončeno v srpnu, dál jen podpora podle smlouvy.', 'Ended in August; regular support under contract only.') },
  { cc: 'OBC-ZAK', grp: 'SLU', from: 5, to: 8, kind: 'once', text: T('Víc hovorů po přechodu na novou fakturaci – výpomoc externího call centra.', 'More calls after the billing switch – an external call centre helped out.'), action: T('Od září bez výpomoci; FAQ na portálu snížily počet hovorů o 18 %.', 'No outside help since September; portal FAQs cut calls by 18%.') },
  { cc: 'DIS-MER', grp: 'MAT', from: 5, to: 11, kind: 'timing', text: T('Dodavatel zpozdil dodávky chytrých elektroměrů – časový posun, ne úspora.', 'The supplier delayed smart-meter deliveries – timing, not a saving.'), action: T('Doběhne v prosinci (≈ +9 mil. Kč nad plán) a v Q1 2027; odhad za rok to nezná.', 'Catch-up in December (≈ CZK 9M over plan) and Q1 2027; the forecast does not know this.') },
  { cc: 'OBC-DOM', grp: 'SLU', from: 9, to: 11, kind: 'timing', text: T('Podzimní kampaň přesunuta na leden 2027 kvůli novým tarifům.', 'The autumn campaign moved to January 2027 because of the new tariffs.'), action: T('Převod rozpočtu kampaně do roku 2027 schválen.', 'Transfer of the campaign budget to 2027 approved.') },
  { cc: 'DIS-PRO', grp: 'PER', from: 3, to: 3, kind: 'once', text: T('Březen: přesčasy a pohotovost při vichřici.', 'March: overtime and stand-by during the windstorm.'), action: T('Součást pojistné události.', 'Part of the insurance claim.') },
  { cc: 'DIS-PRO', grp: 'PER', from: 4, to: 11, kind: 'once', text: T('28 míst techniků obsazeno se zpožděním (plán od dubna, nástupy srpen–říjen).', '28 technician posts filled late (planned from April, starts August–October).'), action: T('Výpadek kryly dodavatelské čety; od listopadu plný stav.', 'Contractor crews covered the gap; fully staffed since November.') },
  { cc: 'DIS-PRO', grp: 'SLU', from: 3, to: 9, kind: 'once', text: T('Dodavatelské čety při vichřici a za neobsazená místa techniků.', 'Contractor crews for the storm and the vacant technician posts.'), action: T('Od října zpět v plánu.', 'Back on plan since October.') },
  { cc: 'OBC-FAK', grp: 'SLU', from: 6, to: 11, kind: 'perm', text: T('E-faktury snížily tisk a poštovné.', 'E-invoices cut printing and postage.'), action: T('Do plánu 2027 zapracovat −11 mil. Kč ročně.', 'Build a CZK 11M annual saving into the 2027 budget.') },
  { cc: 'ITD-SEC', grp: 'SLU', from: 9, to: 10, kind: 'once', text: T('Externí audit kybernetické bezpečnosti kvůli regulaci – nebyl v plánu.', 'External cyber-security audit required by regulation – not budgeted.'), action: T('Jednorázové; od roku 2027 v rozpočtu.', 'One-off; in the budget from 2027.') },
  { cc: 'POD-HR', grp: 'SLU', from: 7, to: 9, kind: 'once', text: T('Personální agentury na nábor techniků.', 'Recruitment agencies for the technician hiring.'), action: T('Nábor dokončen, od října bez agentur.', 'Hiring complete; no agencies since October.') },
  { cc: 'POD-VED', grp: 'SLU', from: 6, to: 7, kind: 'once', text: T('Právní služby ve sporu s dodavatelem stavebních prací.', 'Legal fees in a dispute with a construction contractor.'), action: T('Spor uzavřen smírem v červenci.', 'Settled in July.') },
  { cc: 'POD-SPR', grp: 'OPR', from: 8, to: 8, kind: 'once', text: T('Havarijní oprava střechy v areálu dispečinku.', 'Emergency roof repair at the control-room site.'), action: T('Do plánu údržby 2027 doplněny revize střech.', 'Roof inspections added to the 2027 maintenance plan.') },
  { cc: 'POD-SPR', grp: 'ENE', from: 1, to: 11, kind: 'perm', text: T('Mírná zima a nižší cena z fixace nákupu energie.', 'A mild winter and a lower price from the fixed energy purchase.'), action: T('Novou cenu zohlednit v plánu 2027.', 'Reflect the new price in the 2027 budget.') },
];

/* =====================================================================
   DATA (fakta: skutečnost po účtech, plán po skupinách, komentáře)
   ===================================================================== */

function build() {
  const rnd = random(20261130);
  const act = [];
  const plan = [];
  const ev = new Map();
  for (const e of EVENTS) for (const [m, d] of Object.entries(e.d)) ev.set(`${e.cc}|${e.acct}|${m}`, (ev.get(`${e.cc}|${e.acct}|${m}`) || 0) + d * 1e6);
  for (const c of CCS) {
    GRPS.forEach((g, gi) => {
      const seas = SEAS_CC[`${c.id}|${g.id}`] || SEAS[g.id];
      const ss = sum(seas, (x) => x);
      const accts = ACCTS.filter((a) => a.grp === g.id);
      const w = weights(c.id, g.id);
      for (const m of MONTHS) {
        const p = (c.b[gi] * 1e6 * seas[m - 1]) / ss;
        plan.push({ year: YEAR, month: m, div: c.div, cc: c.id, grp: g.id, plan: Math.round(p / 1000) * 1000 });
        const p25 = (p / (1 + GROW[g.id])) * jitter(rnd, 0.025); // loňská skutečnost: bez příběhů, jen šum
        const f = (g.id === 'PER' && m >= 4 ? WAGE : 1) * (g.id === 'ENE' ? ENE_F[m - 1] : 1);
        accts.forEach((a, ai) => {
          if (!w[ai]) return;
          act.push({ year: YEAR - 1, month: m, div: c.div, cc: c.id, grp: g.id, acct: a.id, amt: Math.round(p25 * w[ai] * jitter(rnd, 0.02)) });
          if (m > LAST) return;
          const amt = p * f * w[ai] * jitter(rnd, 0.02) + (ev.get(`${c.id}|${a.id}|${m}`) || 0);
          act.push({ year: YEAR, month: m, div: c.div, cc: c.id, grp: g.id, acct: a.id, amt: Math.round(amt) });
        });
      }
    });
  }
  const comments = COMMENTS.map((x, i) => ({ id: i, div: CC[x.cc].div, cc: x.cc, grp: x.grp, from: x.from, to: x.to }));
  return { act, plan, comments };
}

/* =====================================================================
   MÍRY (obdoba DAX měr – viz panel „Jak je to postavené“)
   ===================================================================== */

const asofOf = (q) => {
  const v = q.values('asof');
  return v && v.size ? Math.max(...v) : LAST;
};
const perOf = (q) => {
  const v = q.values('per');
  return v && v.size === 1 ? [...v][0] : 'YTD';
};
/** Tolerance – jediné pravidlo pro stav, barvy i texty (what-if parametr, výchozí firemní ±1 %). */
const tolOf = (q) => {
  const v = q.values('tol');
  return v && v.size ? Math.min(...v) : TOL;
};
/** Filtr účtu: plán po účtech neexistuje (chybějící vztah je záměr). */
const acctFiltered = (q) => Boolean(q.values('acct'));
const inPer = (m, asof, per) => (per === 'M' ? m === asof : m <= asof);

/** Skutečnost, plán a odchylka pro období (YTD / měsíc ke stavu k) a aktuální filtry. */
function measures(q, opts = {}) {
  const asof = asofOf(q);
  const per = perOf(q);
  const rows = q.rows('act', opts);
  const cur = rows.filter((r) => r.year === YEAR && inPer(r.month, asof, per));
  const prev = rows.filter((r) => r.year === YEAR - 1 && inPer(r.month, asof, per));
  const noPlan = acctFiltered(q);
  const planRows = noPlan ? [] : q.rows('plan', opts).filter((r) => inPer(r.month, asof, per));
  const act = sum(cur, 'amt');
  const plan = noPlan ? NaN : sum(planRows, 'plan');
  const v = noPlan ? NaN : act - plan;
  return { asof, per, tol: tolOf(q), cur, prev, planRows, noPlan, act, plan, v, vp: ratio(v, plan), py: sum(prev, 'amt'), months: new Set(cur.map((r) => r.month)) };
}

/** Odhad za rok = skutečnost do stavu k + plán zbývajících měsíců (ignoruje přepínač období i klik na měsíc). */
function forecast(q) {
  const asof = asofOf(q);
  const act = sum(q.rows('act', { ignore: ['month'] }).filter((r) => r.year === YEAR && r.month <= asof), 'amt');
  const planRows = q.rows('plan', { ignore: ['month'] });
  const fy = acctFiltered(q) ? NaN : sum(planRows, 'plan');
  const rest = sum(planRows.filter((r) => r.month > asof), 'plan');
  const fc = act + rest;
  return { asof, act, fy, rest, fc: acctFiltered(q) ? NaN : fc, v: fc - fy, vp: ratio(fc - fy, fy) };
}

/** Odchylky po dvojicích středisko × skupina (pro komentáře a shrnutí). */
function pairs(m) {
  const a = group(m.cur, (r) => `${r.cc}|${r.grp}`, ['amt']);
  const p = group(m.planRows, (r) => `${r.cc}|${r.grp}`, ['plan']);
  return [...new Set([...a.keys(), ...p.keys()])].map((k) => {
    const [cc, grp] = k.split('|');
    const av = (a.get(k) || {}).amt || 0;
    const pv = (p.get(k) || {}).plan || 0;
    return { cc, grp, a: av, p: pv, v: av - pv, vp: ratio(av - pv, pv) };
  });
}

/** Komentáře k dvojici, které se týkají zvoleného období (řádky tabulky Komentáře po filtrech). */
const commentsFor = (q, cc, grp, months) =>
  q.rows('comments').filter((c) => c.cc === cc && c.grp === grp && [...months].some((mm) => mm >= c.from && mm <= c.to)).map((c) => COMMENTS[c.id]);

/* ---------- stav, popisky, formáty ---------- */

const SYM = { over: '▲', ok: '●', under: '▼' };
const statusOf = (vp, tol) => (!Number.isFinite(vp) ? null : Math.abs(vp) <= tol + 1e-12 ? 'ok' : vp > 0 ? 'over' : 'under');
const tolText = (tol) => `±${pct(tol, tol < 0.01 ? 1 : 0)}`;
function statusLabel(st, tol) {
  if (!st) return '—';
  if (st === 'ok') return `● ${L(T('V toleranci', 'Within tolerance'))} ${tolText(tol)}`;
  return st === 'over' ? `▲ ${L(T('Nad plánem', 'Over plan'))}` : `▼ ${L(T('Pod plánem', 'Under plan'))}`;
}
const toneOf = (st) => (st === 'over' ? 'bad' : st === 'under' ? 'good' : null);
const goodOf = (st) => (st === 'over' ? false : st === 'under' ? true : null);
const dirOf = (v) => (!Number.isFinite(v) || Math.abs(v) < 1 ? 'flat' : v > 0 ? 'up' : 'down');

const ccName = (id) => L(CC[id] || { cs: id, en: id });
const divName = (id) => L(DIV[id] || { cs: id, en: id });
const grpName = (id) => L(GRP[id] || { cs: id, en: id });
const acctName = (id) => `${id} ${L(ACCT[id] || { cs: '', en: '' })}`;

const czk = (v) => money(v);
const signed = (v) => money(v, { sign: true });
const signedS = (v) => money(v, { sign: true, currency: false });
/** Částka v mil. Kč bez jednotky (tabulky a vodopád; jednotka je v podtitulku). */
const mil = (v, sign = false) => (!Number.isFinite(v) ? '—' : `${sign && v >= 50000 ? '+' : ''}${num(v / 1e6, 1)}`);
const milAxis = (v, step) => num(v / 1e6, step && step < 1e6 ? (step < 1e5 ? 2 : 1) : 0);
const pctS = (v) => pct(v, 1, { sign: true });

const span = (a, b) => (a === b ? monthName(a) : `${monthName(a)}–${monthName(b)}`);
function periodLabel(m) {
  const ms = [...m.months].sort((x, y) => x - y);
  const [a, b] = ms.length ? [ms[0], ms[ms.length - 1]] : m.per === 'M' ? [m.asof, m.asof] : [1, m.asof];
  return a === b ? `${monthName(a, true)} ${YEAR}` : `${span(a, b)} ${YEAR}`;
}
// plán jako šedomodré sloupce: ve tmavém režimu tmavší krok, aby nesvítil víc než skutečnost
const planFill = (theme) => (theme.mode === 'dark' ? '#647186' : '#b8c0cc');
const tolFill = (theme) => (theme.mode === 'dark' ? '#3d3f45' : '#e4e2e0');
const NO_PLAN_ACCT = T('Plán se nesestavuje po účtech – zrušte filtr účtu (panel Filtry).', 'The plan is not built by account – clear the account filter (Filters pane).');

/* ---------- vlastní vizuál: heatmapa odchylek měsíc × skupina ---------- */

function addMark(ctx, node, m) {
  node.classList.add('pc-mark');
  node.setAttribute('data-key', String(m.key));
  node.addEventListener('click', (e) => {
    e.stopPropagation();
    ctx.select(m.field, m.key);
  });
  node.addEventListener('pointerenter', (e) => ctx.tip.show(e, m.tip()));
  node.addEventListener('pointermove', (e) => ctx.tip.move(e));
  node.addEventListener('pointerleave', (e) => ctx.tip.hide(e));
  ctx.marks.push({ node, ...m });
}

function heatColor(c, theme, tol) {
  if (!c || !Number.isFinite(c.vp)) return theme.ui.empty;
  if (c.st === 'ok') return tolFill(theme);
  const k = Math.min(1, (Math.abs(c.vp) - tol) / 0.12);
  return mix(theme.ui.surface, c.st === 'over' ? theme.bad : theme.good, 0.3 + 0.7 * k);
}

function heatmap(host, ctx, o) {
  const W = host.clientWidth;
  const H = host.clientHeight;
  if (W < 120 || H < 80) return;
  const svg = svgEl('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'pc-svg', role: 'img', 'aria-label': L(o.label) });
  host.append(svg);
  const txt = (parent, x, y, s, attrs) => {
    const t = svgEl('text', { x, y, ...attrs }, parent);
    t.textContent = s;
    return t;
  };
  const labelW = Math.min(W * 0.3, Math.max(...o.groups.map((g) => textWidth(L(g.s), 11.5))) + 12);
  const top = 20;
  const cw = (W - labelW - 2) / o.months.length;
  const ch = Math.max(14, Math.min(32, (H - top - 26) / o.groups.length));
  const sel = ctx.selectedKey('grp');
  const every = Math.max(1, Math.ceil((Math.max(...o.months.map((mm) => textWidth(monthName(mm), 11))) + 4) / cw));
  o.months.forEach((mm, j) => {
    if (j % every === 0) txt(svg, labelW + cw * (j + 0.5), 13, monthName(mm), { 'text-anchor': 'middle', class: 'pc-tick' });
  });
  o.groups.forEach((g, i) => {
    const y = top + i * ch;
    const row = svgEl('g', { opacity: sel && sel !== g.id ? 0.35 : 1 }, svg);
    txt(row, labelW - 8, y + ch / 2 + 4, fitText(L(g.s), labelW - 10, 11.5), { 'text-anchor': 'end', class: `pc-cat${sel === g.id ? ' is-strong' : ''}` });
    o.months.forEach((mm, j) => {
      const c = o.cell(g.id, mm);
      const fill = heatColor(c, ctx.theme, o.tol);
      const x = labelW + cw * j;
      const rect = svgEl('rect', { x: x + 1, y: y + 1, width: Math.max(1, cw - 2), height: Math.max(1, ch - 2), rx: 3, fill }, row);
      if (c && (c.st === 'over' || c.st === 'under') && cw >= 12) txt(row, x + cw / 2, y + ch / 2 + 3.5, SYM[c.st], { 'text-anchor': 'middle', class: 'wt-sym', fill: inkOn(fill) });
      addMark(ctx, rect, {
        key: g.id,
        field: 'grp',
        label: `${grpName(g.id)}, ${monthName(mm, true)}: ${c ? statusLabel(c.st, o.tol) : '—'}`,
        tip: () => ({
          title: `${grpName(g.id)} · ${monthName(mm, true)} ${YEAR}`,
          rows: c
            ? [
                { color: fill, label: T('Odchylka', 'Variance'), value: `${signed(c.v)} (${pctS(c.vp)})` },
                { label: T('Skutečnost', 'Actual'), value: czk(c.a) },
                { label: T('Plán', 'Plan'), value: czk(c.p) },
                { label: T('Stav', 'Status'), value: statusLabel(c.st, o.tol) },
              ]
            : [],
        }),
      });
    });
  });
  // legenda pod mřížkou
  const ly = top + o.groups.length * ch + 17;
  const items = [
    [ctx.theme.bad, `▲ ${L(T('nad plánem', 'over plan'))}`],
    [ctx.theme.good, `▼ ${L(T('pod plánem', 'under plan'))}`],
    [tolFill(ctx.theme), `${L(T('v toleranci', 'within'))} ${tolText(o.tol)}`],
  ];
  let lx = 4;
  for (const [c, s] of items) {
    svgEl('rect', { x: lx, y: ly - 9, width: 10, height: 10, rx: 2, fill: c }, svg);
    txt(svg, lx + 14, ly, s, { class: 'pc-legend-t' });
    lx += 28 + textWidth(s, 11);
  }
}

/* =====================================================================
   SLICERY (stejné na všech stránkách – synchronizované)
   ===================================================================== */

const SLICERS = [
  { id: 's-asof', kind: 'slicer', field: 'asof', style: 'dropdown', multi: false, force: true, title: T('Stav k (uzávěrka)', 'As of (close)'), at: [0, 0, 3, 1] },
  { id: 's-per', kind: 'slicer', field: 'per', style: 'tiles', multi: false, force: true, title: T('Období', 'Period'), at: [3, 0, 3, 1] },
  { id: 's-div', kind: 'slicer', field: 'div', style: 'dropdown', title: T('Divize', 'Division'), at: [6, 0, 3, 1] },
  { id: 's-tol', kind: 'slicer', field: 'tol', style: 'tiles', multi: false, force: true, title: T('Tolerance odchylky', 'Variance tolerance'), at: [9, 0, 3, 1] },
];

/* =====================================================================
   STRÁNKY
   ===================================================================== */

const overview = {
  id: 'prehled',
  title: T('Přehled', 'Overview'),
  minRow: 56,
  visuals: [
    ...SLICERS,
    {
      id: 'c-act',
      kind: 'card',
      title: T('Skutečnost', 'Actual'),
      at: [0, 1, 3, 2],
      data(q, h) {
        const m = measures(q);
        const yoy = growth(m.act, m.py);
        const byM = group(m.cur, 'month', ['amt']);
        return {
          label: T('Skutečnost', 'Actual'),
          value: czk(m.act),
          delta: { text: pctS(yoy), dir: dirOf(yoy), good: null, note: T('vs. loni', 'vs last year') },
          sub: `${periodLabel(m)} · ${L(T('loni', 'last year'))} ${czk(m.py)}`,
          spark: { values: [...byM.keys()].sort((a, b) => a - b).map((k) => byM.get(k).amt), color: h.theme.primary },
        };
      },
    },
    {
      id: 'c-plan',
      kind: 'card',
      title: T('Plán', 'Plan'),
      at: [3, 1, 3, 2],
      data(q) {
        const m = measures(q);
        const f = forecast(q);
        return {
          label: T('Plán', 'Plan'),
          value: czk(m.plan),
          delta: { text: pct(ratio(f.act, f.fy), 1), dir: 'flat', good: null, note: T(`ročního plánu vyčerpáno k ${f.asof}. měsíci`, `of the annual plan used by month ${f.asof}`) },
          sub: `${L(T('Roční plán', 'Annual plan'))} ${czk(f.fy)}`,
        };
      },
    },
    {
      id: 'c-var',
      kind: 'card',
      title: T('Odchylka', 'Variance'),
      at: [6, 1, 3, 2],
      data(q, h) {
        const m = measures(q);
        const st = statusOf(m.vp, m.tol);
        const a = group(m.cur, 'month', ['amt']);
        const p = group(m.planRows, 'month', ['plan']);
        return {
          label: T('Odchylka', 'Variance'),
          value: signed(m.v),
          delta: { text: pctS(m.vp), dir: dirOf(m.v), good: goodOf(st), note: T('proti plánu', 'vs plan') },
          sub: statusLabel(st, m.tol),
          spark: { values: [...a.keys()].sort((x, y) => x - y).map((k) => a.get(k).amt - ((p.get(k) || {}).plan || 0)), color: h.theme.data[2] },
        };
      },
    },
    {
      id: 'c-fc',
      kind: 'card',
      title: T('Odhad za rok', 'Full-year forecast'),
      at: [9, 1, 3, 2],
      data(q, h) {
        const f = forecast(q);
        const st = statusOf(f.vp, tolOf(q));
        return {
          label: T('Odhad za rok', 'Full-year forecast'),
          value: czk(f.fc),
          delta: { text: signed(f.v), dir: dirOf(f.v), good: goodOf(st), note: T('vs. roční plán', 'vs annual plan') },
          sub: `= ${L(T('skutečnost', 'actual'))} ${span(1, f.asof)} + ${L(T('plán', 'plan'))} ${f.asof < 12 ? (f.asof === 11 ? monthName(12, true) : span(f.asof + 1, 12)) : '—'}`,
        };
      },
    },
    {
      id: 'w-bridge',
      kind: 'waterfall',
      title: T('Most odchylek: plán → skutečnost', 'Variance bridge: plan → actual'),
      subtitle: T('Podle účetních skupin · mil. Kč · klik na skupinu filtruje stránku', 'By account group · CZK M · click a group to filter the page'),
      at: [0, 3, 8, 4],
      mh: 300,
      data(q, h) {
        const m = measures(q);
        if (!m.cur.length) return { empty: true };
        const a = group(m.cur, 'grp', ['amt']);
        const p = group(m.planRows, 'grp', ['plan']);
        const steps = [{ key: null, label: T('Plán', 'Plan'), value: m.plan, total: true }];
        for (const g of GRPS) {
          if (!a.has(g.id) && !p.has(g.id)) continue;
          steps.push({ key: g.id, label: g.s, value: ((a.get(g.id) || {}).amt || 0) - ((p.get(g.id) || {}).plan || 0) });
        }
        steps.push({ key: null, label: T('Skutečnost', 'Actual'), value: m.act, total: true });
        return {
          field: 'grp',
          steps,
          format: (v) => mil(v),
          deltaFormat: (v) => mil(v, true),
          axis: milAxis,
          totalLabel: T('Součet (mil. Kč)', 'Total (CZK M)'),
          deltaLabel: T('Odchylka (mil. Kč)', 'Variance (CZK M)'),
          // náklady: růst nad plán je špatně (červená), pod plán dobře (zelená)
          colors: { up: h.theme.bad, down: h.theme.good, total: h.theme.primary },
        };
      },
    },
    {
      id: 'l-cum',
      kind: 'line',
      title: T('Odhad za rok', 'Full-year forecast'),
      at: [8, 3, 4, 4],
      mh: 300,
      switch: {
        label: T('Zobrazení', 'View'),
        default: 'var',
        options: [
          { id: 'var', label: T('Odchylka', 'Variance') },
          { id: 'abs', label: T('Náklady', 'Costs') },
        ],
      },
      data(q, h) {
        const asof = asofOf(q);
        const tol = tolOf(q);
        const a = group(q.rows('act', { ignore: ['month'] }).filter((r) => r.year === YEAR && r.month <= asof), 'month', ['amt']);
        const p = group(q.rows('plan', { ignore: ['month'] }), 'month', ['plan']);
        if (!a.size) return { empty: true };
        let ca = 0;
        let cp = 0;
        const cumA = [];
        const cumP = [];
        for (const mm of MONTHS) {
          cp += (p.get(mm) || {}).plan || 0;
          cumP.push(cp);
          if (mm <= asof) ca += (a.get(mm) || {}).amt || 0;
          cumA.push(mm <= asof ? ca : null);
        }
        const gap = cumA[asof - 1] - cumP[asof - 1];
        const x = MONTHS.map((mm) => ({ key: mm, label: monthName(mm), long: `${monthName(mm, true)} ${YEAR}` }));
        const fcName = T('Odhad (zbytek podle plánu)', 'Forecast (rest to plan)');
        if (h.sw === 'abs') {
          return {
            subtitle: T('Kumulativně od ledna · odhad = skutečnost + zbývající plán', 'Cumulative from January · forecast = actuals + remaining plan'),
            x,
            series: [
              { name: T('Skutečnost', 'Actual'), values: cumA, color: h.theme.primary, area: true },
              { name: T('Plán', 'Plan'), values: cumP, color: h.theme.plan, dash: 'dash', width: 1.5 },
              { name: fcName, values: MONTHS.map((mm, i) => (mm < asof ? null : cumP[i] + gap)), color: h.theme.data[1], dash: 'dot', width: 3 },
            ],
            format: czk,
            axis,
            tipFoot: (i) => (i + 1 > asof ? `${L(T('Odhad proti plánu', 'Forecast vs plan'))}: ${signed(gap)}` : `${L(T('Odchylka', 'Variance'))}: ${signed(cumA[i] - cumP[i])}`),
          };
        }
        const cv = cumA.map((v, i) => (v === null ? null : v - cumP[i]));
        return {
          subtitle: T('Kumulativní odchylka; odhad drží zbytek roku na plánu · šedě tolerance', 'Cumulative variance; the forecast keeps the rest of the year on plan · grey = tolerance'),
          x,
          series: [
            { name: T('Odchylka kumulativně', 'Cumulative variance'), values: cv, color: h.theme.primary, width: 2.5 },
            { name: fcName, values: MONTHS.map((mm) => (mm < asof ? null : gap)), color: h.theme.data[1], dash: 'dot', width: 3 },
            { name: `+${pct(tol, tol < 0.01 ? 1 : 0)} ${L(T('plánu', 'of plan'))}`, values: cumP.map((v) => v * tol), color: h.theme.ui.ref, dash: 'dash', width: 1 },
            { name: `−${pct(tol, tol < 0.01 ? 1 : 0)} ${L(T('plánu', 'of plan'))}`, values: cumP.map((v) => -v * tol), color: h.theme.ui.ref, dash: 'dash', width: 1 },
          ],
          format: signed,
          axis,
          min0: false,
          tipFoot: (i) => (i + 1 > asof ? `${L(T('Odhad proti ročnímu plánu', 'Forecast vs annual plan'))}: ${signed(gap)}` : statusLabel(statusOf(ratio(cv[i], cumP[i]), tol), tol)),
        };
      },
    },
    {
      id: 'k-month',
      kind: 'column',
      title: T('Skutečnost a plán po měsících', 'Actual and plan by month'),
      subtitle: T('Klik na měsíc přefiltruje stránku', 'Click a month to cross-filter the page'),
      at: [0, 7, 7, 4],
      mh: 280,
      data(q, h) {
        const asof = asofOf(q);
        const tol = tolOf(q);
        const a = group(q.rows('act').filter((r) => r.year === YEAR && r.month <= asof), 'month', ['amt']);
        const p = group(q.rows('plan'), 'month', ['plan']);
        const months = MONTHS.filter((mm) => a.has(mm) || p.has(mm));
        if (!months.length) return { empty: true };
        return {
          field: 'month',
          x: months.map((mm) => ({ key: mm, label: monthName(mm), long: `${monthName(mm, true)} ${YEAR}` })),
          series: [
            { name: T('Skutečnost', 'Actual'), values: months.map((mm) => (a.has(mm) ? a.get(mm).amt : null)), color: h.theme.primary },
            { name: T('Plán', 'Plan'), values: months.map((mm) => (p.has(mm) ? p.get(mm).plan : null)), color: planFill(h.theme) },
          ],
          format: (v) => (v ? czk(v) : '—'),
          axis,
          tipFoot: (i) => {
            const mm = months[i];
            if (!a.has(mm) || !p.has(mm)) return L(T('Po uzávěrce – jen plán', 'After the close – plan only'));
            const d = a.get(mm).amt - p.get(mm).plan;
            return `${L(T('Odchylka', 'Variance'))}: ${signed(d)} · ${statusLabel(statusOf(ratio(d, p.get(mm).plan), tol), tol)}`;
          },
        };
      },
    },
    {
      id: 't-sum',
      kind: 'text',
      title: T('Shrnutí', 'Summary'),
      subtitle: T('Generováno z aktuálních filtrů', 'Generated from the current filters'),
      at: [7, 7, 5, 4],
      mh: 0,
      data(q) {
        const m = measures(q);
        if (!m.cur.length) return { empty: true };
        const f = forecast(q);
        const st = statusOf(m.vp, m.tol);
        const toned = (text, s) => (s === 'over' ? { bad: text } : s === 'under' ? { good: text } : { b: text });
        const paras = [[T('Náklady za ', 'Costs for '), { b: periodLabel(m) }, ': ', { b: czk(m.act) }, ', ', toned(`${signed(m.v)} (${pctS(m.vp)})`, st), T(' proti plánu – ', ' against plan – '), { b: statusLabel(st, m.tol) }, '.']];
        const a = group(m.cur, 'grp', ['amt']);
        const p = group(m.planRows, 'grp', ['plan']);
        const gv = GRPS.filter((g) => a.has(g.id) || p.has(g.id)).map((g) => ({ id: g.id, v: ((a.get(g.id) || {}).amt || 0) - ((p.get(g.id) || {}).plan || 0) }));
        if (gv.length > 1) {
          const over = gv.filter((x) => x.v > 0).sort((x, y) => y.v - x.v).slice(0, 2);
          const under = gv.filter((x) => x.v < 0).sort((x, y) => x.v - y.v)[0];
          if (over.length) paras.push([T('Nejvíc nad plánem: ', 'Largest overspend: '), ...over.flatMap((x, i) => [i ? T(' a ', ' and ') : '', { b: grpName(x.id) }, ' ', { bad: signed(x.v) }]), '.']);
          if (under) paras.push([T('Nejvíc pod plánem: ', 'Largest underspend: '), { b: grpName(under.id) }, ' ', { good: signed(under.v) }, '.']);
        }
        // podčerpání, které je jen časový posun (podle povahy v komentářích vlastníků)
        const timing = pairs(m).filter((x) => x.v < 0 && commentsFor(q, x.cc, x.grp, m.months).some((c) => c.kind === 'timing'));
        const tsum = sum(timing, 'v');
        if (tsum < -1e6) paras.push([{ b: T('Pozor: ', 'Watch out: ') }, { b: czk(-tsum) }, T(' z podčerpání je jen časový posun (', ' of the underspend is only timing ('), [...new Set(timing.map((x) => ccName(x.cc)))].join(', '), T(') – náklad přijde později, nejde o úsporu.', ') – the cost comes later; it is not a saving.')]);
        if (Number.isFinite(f.fc)) paras.push([T('Odhad za rok ', 'The full-year forecast is '), { b: czk(f.fc) }, ', ', toned(signed(f.v), statusOf(f.vp, m.tol)), T(' proti ročnímu plánu; počítá se zbytkem roku přesně podle plánu.', ' against the annual plan, assuming the rest of the year goes exactly to plan.')]);
        return { paragraphs: paras };
      },
    },
  ],
};

const centres = {
  id: 'strediska',
  title: T('Nákladová střediska', 'Cost centres'),
  minRow: 56,
  visuals: [
    ...SLICERS,
    {
      id: 'x-cc',
      kind: 'matrix',
      title: T('Plán a skutečnost podle středisek', 'Plan and actual by cost centre'),
      subtitle: T('Divize → středisko · mil. Kč · klikněte na + pro rozbalení', 'Division → cost centre · CZK M · click + to expand'),
      at: [0, 1, 8, 6],
      mh: 440,
      data(q) {
        const m = measures(q);
        if (!m.cur.length && !m.planRows.length) return { empty: true };
        const aC = group(m.cur, 'cc', ['amt']);
        const pC = group(m.planRows, 'cc', ['plan']);
        const aD = group(m.cur, 'div', ['amt']);
        const pD = group(m.planRows, 'div', ['plan']);
        const vals = (a, p) => ({ plan: p, act: a, v: a - p, vp: ratio(a - p, p), st: ratio(a - p, p) });
        const val = (ga, gp, id) => vals((ga.get(id) || {}).amt || 0, (gp.get(id) || {}).plan || 0);
        const rows = DIVS.filter((d) => aD.has(d.id) || pD.has(d.id)).map((d) => ({
          key: d.id,
          label: d,
          values: val(aD, pD, d.id),
          children: CCS.filter((c) => c.div === d.id && (aC.has(c.id) || pC.has(c.id))).map((c) => ({ key: c.id, label: c, values: val(aC, pC, c.id) })),
        }));
        const tone = (v, row) => toneOf(statusOf(row.values.vp, m.tol));
        return {
          field: 'div',
          rowHeader: T('Divize / středisko', 'Division / cost centre'),
          expanded: ['DIS'],
          compact: true,
          columns: [
            { key: 'plan', label: T('Plán', 'Plan'), format: (v) => mil(v) },
            { key: 'act', label: T('Skutečnost', 'Actual'), format: (v) => mil(v) },
            { key: 'v', label: T('Odchylka', 'Variance'), format: (v) => mil(v, true), tone },
            { key: 'vp', label: T('Odch. %', 'Var. %'), format: pctS, tone },
            { key: 'st', label: T('Stav', 'Status'), format: (v) => statusLabel(statusOf(v, m.tol), m.tol), tone, align: 'left' },
          ],
          rows,
          total: { label: T('Celkem', 'Total'), values: vals(m.act, m.plan) },
        };
      },
    },
    {
      id: 'b-cc',
      kind: 'bar',
      title: T('Odchylka podle středisek', 'Variance by cost centre'),
      subtitle: T('Skutečnost − plán · ▲ nad, ▼ pod plánem, ● v toleranci', 'Actual − plan · ▲ over, ▼ under plan, ● within tolerance'),
      at: [8, 1, 4, 6],
      mh: 460,
      data(q, h) {
        const m = measures(q);
        const aC = group(m.cur, 'cc', ['amt']);
        const pC = group(m.planRows, 'cc', ['plan']);
        const items = CCS.filter((c) => aC.has(c.id) || pC.has(c.id))
          .map((c) => {
            const a = (aC.get(c.id) || {}).amt || 0;
            const p = (pC.get(c.id) || {}).plan || 0;
            const vp = ratio(a - p, p);
            const st = statusOf(vp, m.tol);
            return {
              key: c.id,
              label: L(c),
              value: a - p,
              st,
              color: st === 'over' ? h.theme.bad : st === 'under' ? h.theme.good : h.theme.neutral,
              tip: {
                title: L(c),
                rows: [
                  { label: T('Skutečnost', 'Actual'), value: czk(a) },
                  { label: T('Plán', 'Plan'), value: czk(p) },
                  { label: T('Odchylka', 'Variance'), value: `${signed(a - p)} (${pctS(vp)})` },
                  { label: T('Stav', 'Status'), value: statusLabel(st, m.tol) },
                  { label: T('Vlastník', 'Owner'), value: L(c.owner) },
                ],
              },
            };
          })
          .sort((x, y) => y.value - x.value);
        if (!items.length) return { empty: true };
        const sym = new Map(items.map((it) => [it.value, SYM[it.st] || '']));
        return { field: 'cc', items, diverging: true, format: (v) => `${sym.get(v) || ''} ${signedS(v)}`.trim(), valueLabel: T('Odchylka', 'Variance') };
      },
    },
    {
      id: 't-comments',
      kind: 'table',
      title: T('Největší odchylky a komentáře vlastníků', 'Largest variances and owner comments'),
      subtitle: T('Středisko × skupina, seřazeno podle velikosti odchylky · komentáře ze seznamu SharePoint', 'Cost centre × group, sorted by the size of the variance · comments from a SharePoint list'),
      at: [0, 7, 12, 5],
      mh: 520,
      data(q) {
        const m = measures(q);
        const list = pairs(m)
          .filter((x) => Math.abs(x.v) >= 5e5)
          .sort((x, y) => Math.abs(y.v) - Math.abs(x.v))
          .slice(0, 8);
        if (!list.length) return { empty: true, emptyText: T('Žádná odchylka nad 0,5 mil. Kč.', 'No variance above CZK 0.5M.') };
        const rows = list.map((x) => {
          const cm = commentsFor(q, x.cc, x.grp, m.months);
          const st = statusOf(x.vp, m.tol);
          return {
            key: x.cc,
            label: CC[x.cc],
            values: {
              grp: grpName(x.grp),
              v: x.v,
              vp: x.vp,
              kind: cm.length ? [...new Set(cm.map((c) => L(KIND[c.kind])))].join(' + ') : '—',
              owner: L(CC[x.cc].owner),
              text: cm.length ? cm.map((c) => L(c.text)).join(' ') : st === 'ok' ? L(T('V toleranci – komentář není potřeba.', 'Within tolerance – no comment needed.')) : L(T('Čeká na komentář vlastníka.', 'Awaiting the owner’s comment.')),
              action: cm.length ? cm.map((c) => L(c.action)).join(' ') : '—',
            },
          };
        });
        const st = (row) => statusOf(row.values.vp, m.tol);
        return {
          field: 'cc',
          rowHeader: T('Středisko', 'Cost centre'),
          sortable: false,
          compact: true,
          columns: [
            { key: 'grp', label: T('Účetní skupina', 'Account group'), align: 'left' },
            { key: 'v', label: T('Odchylka', 'Variance'), format: (v, row) => `${SYM[st(row)] || ''} ${signed(v)}`.trim(), tone: (v, row) => toneOf(st(row)) },
            { key: 'kind', label: T('Povaha', 'Nature'), align: 'left' },
            { key: 'owner', label: T('Vlastník', 'Owner'), align: 'left' },
            { key: 'text', label: T('Komentář', 'Comment'), align: 'left' },
            { key: 'action', label: T('Opatření', 'Action'), align: 'left' },
          ],
          rows,
        };
      },
    },
  ],
};

const accounts = {
  id: 'ucty',
  title: T('Účty a odhad', 'Accounts & forecast'),
  minRow: 56,
  filters: [{ field: 'acct', label: T('Účet', 'GL account') }],
  visuals: [
    ...SLICERS,
    {
      id: 'x-acct',
      kind: 'matrix',
      title: T('Účetní skupiny a účty', 'Account groups and accounts'),
      at: [0, 1, 7, 5],
      mh: 420,
      data(q) {
        const m = measures(q);
        if (!m.cur.length) return { empty: true };
        const aG = group(m.cur, 'grp', ['amt']);
        const pG = group(m.planRows, 'grp', ['plan']);
        const yG = group(m.prev, 'grp', ['amt']);
        const aA = group(m.cur, 'acct', ['amt']);
        const yA = group(m.prev, 'acct', ['amt']);
        const vals = (a, p, y) => ({ act: a, plan: p, vp: ratio(a - p, p), py: y, yoy: growth(a, y) });
        const rows = GRPS.filter((g) => aG.has(g.id)).map((g) => ({
          key: g.id,
          label: g,
          values: vals(aG.get(g.id).amt, m.noPlan ? NaN : (pG.get(g.id) || {}).plan || 0, (yG.get(g.id) || {}).amt || 0),
          children: ACCTS.filter((x) => x.grp === g.id && aA.has(x.id)).map((x) => ({ key: x.id, label: acctName(x.id), values: vals(aA.get(x.id).amt, NaN, (yA.get(x.id) || {}).amt || 0) })),
        }));
        const st = (v) => statusOf(v, m.tol);
        return {
          subtitle: m.noPlan ? NO_PLAN_ACCT : T('mil. Kč · plán je jen po skupinách, účty mají skutečnost a srovnání s loňskem', 'CZK M · the plan exists only by group; accounts show actuals and last year'),
          field: 'grp',
          rowHeader: T('Skupina / účet', 'Group / account'),
          expanded: ['OPR'],
          compact: true,
          columns: [
            { key: 'act', label: T('Skutečnost', 'Actual'), format: (v) => mil(v) },
            { key: 'plan', label: T('Plán', 'Plan'), format: (v) => mil(v) },
            { key: 'vp', label: T('Odch. %', 'Var. %'), format: (v) => `${SYM[st(v)] || ''} ${pctS(v)}`.trim(), tone: (v) => toneOf(st(v)) },
            { key: 'py', label: String(YEAR - 1), format: (v) => mil(v) },
            { key: 'yoy', label: T('Meziročně', 'YoY'), format: pctS },
          ],
          rows,
          total: { label: T('Celkem', 'Total'), values: vals(m.act, m.plan, m.py) },
        };
      },
    },
    {
      id: 'h-heat',
      kind: 'custom',
      title: T('Kdy a kde odchylka vznikla', 'When and where the variance arose'),
      subtitle: T('Odchylka % po měsících · klik na řádek filtruje skupinu', 'Variance % by month · click a row to filter the group'),
      at: [7, 1, 5, 5],
      mh: 340,
      data(q) {
        if (acctFiltered(q)) return { empty: true, emptyText: NO_PLAN_ACCT };
        const asof = asofOf(q);
        const tol = tolOf(q);
        const key = (r) => `${r.grp}|${r.month}`;
        const a = group(q.rows('act', { ignore: ['month'] }).filter((r) => r.year === YEAR && r.month <= asof), key, ['amt']);
        const p = group(q.rows('plan', { ignore: ['month'] }).filter((r) => r.month <= asof), key, ['plan']);
        const groups = GRPS.filter((g) => MONTHS.some((mm) => p.has(`${g.id}|${mm}`)));
        if (!groups.length) return { empty: true };
        const months = MONTHS.filter((mm) => mm <= asof);
        const cell = (g, mm) => {
          const av = (a.get(`${g}|${mm}`) || {}).amt || 0;
          const pv = (p.get(`${g}|${mm}`) || {}).plan || 0;
          if (!pv) return null;
          const vp = ratio(av - pv, pv);
          return { a: av, p: pv, v: av - pv, vp, st: statusOf(vp, tol) };
        };
        return {
          render: (host, ctx) => heatmap(host, ctx, { groups, months, cell, tol, label: T('Heatmapa odchylek po měsících a skupinách', 'Variance heatmap by month and group') }),
          table: {
            columns: ['', ...months.map((mm) => monthName(mm))],
            rows: groups.map((g) => [grpName(g.id), ...months.map((mm) => {
              const c = cell(g.id, mm);
              return c ? `${SYM[c.st]} ${pctS(c.vp)}` : '—';
            })]),
          },
        };
      },
    },
    {
      id: 't-fc',
      kind: 'table',
      title: T('Odhad za rok podle skupin', 'Full-year forecast by account group'),
      at: [0, 6, 9, 5],
      mh: 400,
      data(q) {
        if (acctFiltered(q)) return { empty: true, emptyText: NO_PLAN_ACCT };
        const asof = asofOf(q);
        const tol = tolOf(q);
        const actRows = q.rows('act', { ignore: ['month'] }).filter((r) => r.year === YEAR && r.month <= asof);
        const planRows = q.rows('plan', { ignore: ['month'] });
        const aG = group(actRows, 'grp', ['amt']);
        const fG = group(planRows, 'grp', ['plan']);
        const rG = group(planRows.filter((r) => r.month > asof), 'grp', ['plan']);
        const vals = (a, fy, rest) => ({ fy, act: a, rest, fc: a + rest, v: a + rest - fy, vp: ratio(a + rest - fy, fy) });
        const rows = GRPS.filter((g) => fG.has(g.id)).map((g) => ({ key: g.id, label: g, values: vals((aG.get(g.id) || {}).amt || 0, fG.get(g.id).plan, (rG.get(g.id) || {}).plan || 0) }));
        if (!rows.length) return { empty: true };
        const st = (row) => statusOf(row.values.vp, tol);
        return {
          subtitle: `${L(T('Odhad = skutečnost', 'Forecast = actuals'))} ${span(1, asof)} + ${L(T('plán', 'plan'))} ${asof < 12 ? span(asof + 1, 12) : '—'} · ${L(T('mil. Kč', 'CZK M'))}`,
          field: 'grp',
          rowHeader: T('Účetní skupina', 'Account group'),
          compact: true,
          columns: [
            { key: 'fy', label: T('Roční plán', 'FY plan'), format: (v) => mil(v) },
            { key: 'act', label: `${L(T('Skutečnost', 'Actual'))} ${span(1, asof)}`, format: (v) => mil(v) },
            { key: 'rest', label: T('Zbytek plánu', 'Rest of plan'), format: (v) => mil(v) },
            { key: 'fc', label: T('Odhad za rok', 'Forecast'), format: (v) => mil(v) },
            { key: 'v', label: T('Odhad − plán', 'Fcst − plan'), format: (v, row) => `${SYM[st(row)] || ''} ${mil(v, true)}`.trim(), tone: (v, row) => toneOf(st(row)) },
          ],
          rows,
          total: { label: T('Celkem', 'Total'), values: vals(sum(actRows, 'amt'), sum(planRows, 'plan'), sum(planRows.filter((r) => r.month > asof), 'plan')) },
        };
      },
    },
    {
      id: 'k-yoy',
      kind: 'column',
      title: T(`Skutečnost ${YEAR} vs. ${YEAR - 1}`, `Actuals ${YEAR} vs ${YEAR - 1}`),
      subtitle: T('Po měsících · kontext k plánu', 'By month · context for the plan'),
      at: [9, 6, 3, 5],
      mh: 280,
      data(q, h) {
        const asof = asofOf(q);
        const rows = q.rows('act');
        const cy = group(rows.filter((r) => r.year === YEAR && r.month <= asof), 'month', ['amt']);
        const py = group(rows.filter((r) => r.year === YEAR - 1), 'month', ['amt']);
        const months = MONTHS.filter((mm) => cy.has(mm) || py.has(mm));
        if (!months.length) return { empty: true };
        return {
          field: 'month',
          x: months.map((mm) => ({ key: mm, label: monthName(mm), long: `${monthName(mm, true)}` })),
          series: [
            { name: String(YEAR), values: months.map((mm) => (cy.has(mm) ? cy.get(mm).amt : null)), color: h.theme.primary },
            { name: String(YEAR - 1), values: months.map((mm) => (py.has(mm) ? py.get(mm).amt : null)), color: h.theme.py },
          ],
          format: (v) => (v ? czk(v) : '—'),
          axis,
          tipFoot: (i) => {
            const mm = months[i];
            return cy.has(mm) && py.has(mm) ? `${L(T('Meziročně', 'Year over year'))}: ${pctS(growth(cy.get(mm).amt, py.get(mm).amt))}` : null;
          },
        };
      },
    },
  ],
};

/* =====================================================================
   „JAK JE TO POSTAVENÉ“
   ===================================================================== */

const live = (fn) => (engine) => {
  const q = engine.query('__about');
  return fn(measures(q), forecast(q));
};
/** Kód v jazyce stránky: identifikátory v modelu se překládají (getter se čte při každém vykreslení). */
const codeBlock = (title, lang, cs, en, liveFn, note) => ({ code: { title, lang, get code() { return L(T(cs, en)); }, live: liveFn, note } });
/** SQL: názvy objektů jsou ve skladu anglicky, přeloží se jen komentáře. */
const sqlBlock = (title, fn, note) => ({ code: { title, lang: 'sql', get code() { return fn((cs, en) => L(T(cs, en))); }, note } });

const SQL_VIEW = (c) => `-- ${c('Gold: plán a skutečnost ve stejné granularitě (měsíc × středisko × skupina)', 'Gold: plan and actuals at the same grain (month × cost centre × group)')}
CREATE OR ALTER VIEW gold.v_cost_plan_actual AS
WITH act_m AS (
    SELECT  gl.period_key,
            gl.cost_centre_id,
            a.account_group_id,
            SUM(gl.amount_czk) AS actual_czk
    FROM    silver.gl_line AS gl
    JOIN    silver.account AS a ON a.account_id = gl.account_id
    WHERE   a.is_opex = 1   -- ${c('jen OPEX: bez nákupu komodity a odpisů', 'OPEX only: no commodity purchase, no depreciation')}
    GROUP BY gl.period_key, gl.cost_centre_id, a.account_group_id
),
bud_m AS (
    SELECT  period_key, cost_centre_id, account_group_id,
            SUM(amount_czk) AS plan_czk
    FROM    silver.budget
    WHERE   budget_version = 'B2026'
    GROUP BY period_key, cost_centre_id, account_group_id
)
-- ${c('FULL JOIN: neztratí se náklad bez plánu ani plán bez nákladu', 'FULL JOIN: keeps costs without a plan and plan without costs')}
SELECT  COALESCE(x.period_key, b.period_key)             AS period_key,
        COALESCE(x.cost_centre_id, b.cost_centre_id)     AS cost_centre_id,
        COALESCE(x.account_group_id, b.account_group_id) AS account_group_id,
        COALESCE(b.plan_czk, 0)                          AS plan_czk,
        COALESCE(x.actual_czk, 0)                        AS actual_czk
FROM    act_m AS x
FULL OUTER JOIN bud_m AS b
        ON  b.period_key       = x.period_key
        AND b.cost_centre_id   = x.cost_centre_id
        AND b.account_group_id = x.account_group_id;`;

const SQL_MERGE = (c) => `-- ${c('Silver: přírůstkové načtení řádků hlavní knihy ze stagingu s vodoznakem', 'Silver: incremental load of GL lines from staging with a watermark')}
DECLARE @from datetime2(6) =
    (SELECT last_modified FROM etl.watermark WHERE table_name = 'silver.gl_line');
DECLARE @to datetime2(6) =
    (SELECT MAX(modified_at) FROM stg.erp_gl_line WHERE modified_at > @from);

IF @to IS NOT NULL
BEGIN
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;

    MERGE silver.gl_line AS tgt
    USING (
        -- ${c('jen nejnovější verze řádku v okně (@from, @to]', 'only the latest version of each line in the window (@from, @to]')}
        SELECT  document_id, line_no, period_key, account_id,
                UPPER(TRIM(cost_centre)) AS cost_centre_id,
                CAST(amount AS decimal(18, 2)) AS amount_czk,
                modified_at
        FROM (
            SELECT  s.*,
                    ROW_NUMBER() OVER (PARTITION BY s.document_id, s.line_no
                                       ORDER BY s.modified_at DESC) AS rn
            FROM    stg.erp_gl_line AS s
            WHERE   s.modified_at > @from AND s.modified_at <= @to
        ) AS v
        WHERE   v.rn = 1
    ) AS src
    ON  tgt.document_id = src.document_id
    AND tgt.line_no     = src.line_no
    WHEN MATCHED AND src.modified_at > tgt.modified_at THEN
        UPDATE SET period_key     = src.period_key,
                   account_id     = src.account_id,
                   cost_centre_id = src.cost_centre_id,
                   amount_czk     = src.amount_czk,
                   modified_at    = src.modified_at
    WHEN NOT MATCHED BY TARGET THEN
        INSERT (document_id, line_no, period_key, account_id, cost_centre_id, amount_czk, modified_at)
        VALUES (src.document_id, src.line_no, src.period_key, src.account_id,
                src.cost_centre_id, src.amount_czk, src.modified_at);

    UPDATE etl.watermark
    SET    last_modified = @to
    WHERE  table_name = 'silver.gl_line';

    COMMIT TRANSACTION;
END;`;

const SQL_CHECK = (c) => `-- ${c('Kontrola po každém načtení: sedí náklady na kontrolní součty z ERP?', 'Check after every load: do costs match the ERP control totals?')}
DECLARE @tolerance_czk decimal(18, 2) = 1.00;  -- ${c('zaokrouhlení, ne ±1 % z plánu!', 'rounding only – not the ±1 % plan tolerance!')}

WITH wh AS (
    SELECT  period_key,
            SUM(amount_czk) AS total_czk,
            COUNT(*)        AS line_count
    FROM    silver.gl_line
    WHERE   account_id LIKE '5%'   -- ${c('účtová třída 5 = náklady', 'account class 5 = costs')}
    GROUP BY period_key
),
erp AS (
    SELECT  period_key, total_czk, line_count
    FROM    stg.erp_control_total
    WHERE   account_class = '5'
)
SELECT  COALESCE(e.period_key, w.period_key)                AS period_key,
        e.total_czk                                         AS erp_czk,
        w.total_czk                                         AS warehouse_czk,
        COALESCE(w.total_czk, 0) - COALESCE(e.total_czk, 0) AS difference_czk
FROM    erp AS e
FULL OUTER JOIN wh AS w ON w.period_key = e.period_key
WHERE   ABS(COALESCE(w.total_czk, 0) - COALESCE(e.total_czk, 0)) > @tolerance_czk
   OR   COALESCE(w.line_count, 0) <> COALESCE(e.line_count, 0);
-- ${c('prázdný výsledek = OK; jinak pipeline skončí chybou a model se neobnoví', 'empty result = OK; otherwise the pipeline fails and the model is not refreshed')}`;

const about = [
  {
    id: 'brief',
    title: T('Zadání', 'Brief'),
    blocks: [
      { p: T('Wattena Energie je fiktivní energetická společnost: dodávky elektřiny a plynu a distribuční služby, zhruba 1 500 zaměstnanců a provozní náklady (OPEX) kolem 3,5 mld. Kč ročně. Report používá controlling, finanční ředitel a vlastníci nákladových středisek na měsíční uzávěrce.', 'Wattena Energie is a fictional energy company: electricity and gas supply plus distribution services, about 1,500 employees and operating costs (OPEX) of roughly CZK 3.5 billion a year. Controlling, the CFO and cost-centre owners use the report at the monthly close.') },
      { h: T('Otázky, na které report odpovídá', 'Questions the report answers') },
      {
        ul: [
          T('Jsme v plánu? O kolik a v čem – personál, služby, IT, opravy? (Přehled: karty a most odchylek)', 'Are we on plan? By how much and where – people, services, IT, repairs? (Overview: cards and the bridge)'),
          T('Které středisko je mimo toleranci, kdo za něj odpovídá a co s tím dělá? (Nákladová střediska)', 'Which cost centre is outside tolerance, who owns it and what are they doing about it? (Cost centres)'),
          T('Je podčerpání úspora, nebo jen časový posun? (povaha v komentářích, shrnutí)', 'Is an underspend a saving or just timing? (nature in the comments, summary)'),
          T('Jak dopadne celý rok, když zbytek půjde podle plánu? (karta, graf a tabulka odhadu)', 'How will the full year end if the rest goes to plan? (forecast card, chart and table)'),
        ],
      },
      { h: T('Jak report používat', 'How to use it') },
      {
        ul: [
          T('Stav k = měsíc uzávěrky, Období přepíná YTD a jeden měsíc. Slicery platí na všech stránkách.', 'As of = the closing month; Period switches between YTD and a single month. The slicers apply to every page.'),
          T('Klik na účetní skupinu ve vodopádu přefiltruje celou stránku – karty, grafy i shrnutí. Stejně funguje klik na měsíc, divizi nebo středisko. Pro všechny stránky nastavte filtr v panelu Filtry.', 'Click an account group in the waterfall to filter the whole page – cards, charts and summary. A month, division or cost centre works the same way. For all pages, use the Filters pane.'),
          T('Tolerance je jeden parametr: přepněte ±0,5 / 1 / 2 % a změní se stav, barvy i texty v celém reportu.', 'Tolerance is one parameter: switch ±0.5 / 1 / 2% and status, colours and texts change across the report.'),
          T('Barvy nákladů: červená = nad plánem (špatně), zelená = pod plánem. Stav je vždy i symbolem a textem: ▲ nad plánem, ● v toleranci, ▼ pod plánem.', 'Cost colours: red = over plan (bad), green = under plan. Status always comes with a symbol and text: ▲ over plan, ● within tolerance, ▼ under plan.'),
        ],
      },
      { note: T('Firma i všechna čísla jsou vymyšlené. Generují se v prohlížeči deterministicky, aby se report choval jako skutečný.', 'The company and all figures are fictional. They are generated in the browser deterministically so the report behaves like a real one.') },
    ],
  },
  {
    id: 'model',
    title: T('Datový model', 'Data model'),
    blocks: [
      { p: T('Hvězdicové schéma se dvěma fakty v různé granularitě a sdílenými dimenzemi. Vztahy 1 → * filtrují jedním směrem.', 'A star schema with two fact tables at different grains and shared dimensions. 1 → * relationships filter in one direction.') },
      {
        model: {
          width: 780,
          height: 540,
          boxW: 128,
          label: T('Datový model reportu nákladů', 'Cost report data model'),
          tables: [
            { id: 'cal', name: T('Kalendář', 'Calendar'), kind: 'dim', cols: [T('MěsícKlíč', 'MonthKey'), T('Rok', 'Year'), T('Měsíc', 'Month'), T('Uzavřeno', 'IsClosed')], x: 50, y: 0 },
            { id: 'grp', name: T('Účetní skupina', 'Account group'), kind: 'dim', cols: [T('SkupinaKód', 'GroupCode'), T('Skupina', 'Group'), T('Pořadí', 'SortOrder')], x: 50, y: 33 },
            { id: 'com', name: T('Komentáře', 'Comments'), kind: 'other', cols: [T('StřediskoKód', 'CostCentreCode'), T('SkupinaKód', 'GroupCode'), T('MěsícOd', 'MonthFrom'), T('MěsícDo', 'MonthTo'), T('Povaha', 'Nature'), T('Komentář', 'Comment')], x: 50, y: 64 },
            { id: 'cc', name: T('Středisko', 'Cost centre'), kind: 'dim', cols: [T('StřediskoKód', 'CostCentreCode'), T('Středisko', 'CostCentre'), T('Divize', 'Division'), T('Vlastník', 'Owner')], x: 50, y: 100 },
            { id: 'act', name: T('Skutečnost', 'Actuals'), kind: 'fact', cols: [T('MěsícKlíč', 'MonthKey'), T('StřediskoKód', 'CostCentreCode'), T('ÚčetKód', 'AccountCode'), T('SkupinaKód', 'GroupCode'), T('Částka', 'Amount')], x: 26, y: 50 },
            { id: 'acct', name: T('Účet', 'Account'), kind: 'dim', cols: [T('ÚčetKód', 'AccountCode'), T('Účet', 'Account'), T('SkupinaKód', 'GroupCode')], x: 0, y: 50 },
            { id: 'plan', name: T('Plán', 'Plan'), kind: 'fact', cols: [T('MěsícKlíč', 'MonthKey'), T('StřediskoKód', 'CostCentreCode'), T('SkupinaKód', 'GroupCode'), T('Verze', 'Version'), T('Částka', 'Amount')], x: 74, y: 50 },
            { id: 'par', name: T('Parametry', 'Parameters'), kind: 'calc', cols: [T('Stav k', 'As of'), T('Období (YTD / měsíc)', 'Period (YTD / month)'), T('Tolerance', 'Tolerance')], x: 100, y: 0 },
          ],
          rels: [
            { from: 'cal', to: 'act', card: '1:*' },
            { from: 'cal', to: 'plan', card: '1:*' },
            { from: 'grp', to: 'act', card: '1:*' },
            { from: 'grp', to: 'plan', card: '1:*' },
            { from: 'grp', to: 'com', card: '1:*' },
            { from: 'cc', to: 'act', card: '1:*' },
            { from: 'cc', to: 'plan', card: '1:*' },
            { from: 'cc', to: 'com', card: '1:*' },
            { from: 'acct', to: 'act', card: '1:*' },
          ],
        },
      },
      { h: T('Granularita a proč', 'Grain and why') },
      {
        ul: [
          T('Skutečnost: měsíc × středisko × účet, agregováno ve skladu z řádků hlavní knihy (jen OPEX – bez nákupu komodity a odpisů). Nese i kód skupiny, takže dimenze Účetní skupina filtruje oba fakty.', 'Actuals: month × cost centre × account, aggregated in the warehouse from GL lines (OPEX only – no commodity purchase, no depreciation). It also carries the group code, so the Account group dimension filters both facts.'),
          T('Plán: měsíc × středisko × účetní skupina – controlling po účtech neplánuje. Účet proto plán nefiltruje; chybějící vztah je záměr.', 'Plan: month × cost centre × account group – controlling does not plan by account. So Account does not filter the plan; the missing relationship is deliberate.'),
          T('Kalendář má granularitu účetního období (měsíce) s příznakem Uzavřeno – oba fakty jsou měsíční, denní datum nepotřebujeme.', 'The calendar is at accounting-period (month) grain with an IsClosed flag – both facts are monthly, so no daily date is needed.'),
          T('Komentáře: řádek = komentář vlastníka ke dvojici středisko × skupina za období, s povahou (časový posun, trvalé, jednorázové).', 'Comments: one row per owner comment for a cost centre × group pair and period, with its nature (timing, permanent, one-off).'),
          T('Parametry bez vztahů: Stav k, Období (YTD / měsíc) a Tolerance – čtou je jen míry.', 'Disconnected parameters: As of, Period (YTD / month) and Tolerance – only measures read them.'),
        ],
      },
      { note: T('Na stránce Účty a odhad je filtr Účet. Plán po účtech neexistuje, proto míry plánu vrátí prázdnou hodnotu a vizuály napíšou proč – místo čísla, které by bylo špatně.', 'The Accounts & forecast page has an Account filter. There is no plan by account, so plan measures return blank and the visuals say why – instead of showing a wrong number.') },
    ],
  },
  {
    id: 'dax',
    title: T('DAX míry', 'DAX measures'),
    blocks: [
      { p: T('Hodnota vpravo nahoře se počítá z aktuálních filtrů v reportu. Změňte slicer nebo klikněte na skupinu ve vodopádu a vraťte se sem.', 'The value at the top right is computed from the current report filters. Change a slicer or click a group in the waterfall and come back.') },
      codeBlock(T('Stav k', 'As of'), 'dax', `Stav k =
-- měsíc uzávěrky ze slicer tabulky; bez výběru poslední uzavřený
VAR _posledni =
    CALCULATE (
        MAX ( 'Kalendář'[Měsíc] ),
        'Kalendář'[Uzavřeno] = TRUE (),
        REMOVEFILTERS ( 'Kalendář'[Měsíc] )
    )
RETURN
    SELECTEDVALUE ( 'Stav k'[Měsíc], _posledni )`, `As of =
-- closing month from the slicer table; without a selection the last closed one
VAR _last =
    CALCULATE (
        MAX ( 'Calendar'[Month] ),
        'Calendar'[IsClosed] = TRUE (),
        REMOVEFILTERS ( 'Calendar'[Month] )
    )
RETURN
    SELECTEDVALUE ( 'As of'[Month], _last )`, live((m) => `${monthName(m.asof, true)} ${YEAR}`)),
      codeBlock(T('Skutečnost', 'Actual'), 'dax', `Skutečnost =
VAR _do = [Stav k]
VAR _od = IF ( SELECTEDVALUE ( 'Období'[Období], "YTD" ) = "YTD", 1, _do )
RETURN
    CALCULATE (
        SUM ( 'Skutečnost'[Částka] ),
        KEEPFILTERS ( 'Kalendář'[Měsíc] >= _od && 'Kalendář'[Měsíc] <= _do )
    )`, `Actual =
VAR _to = [As of]
VAR _from = IF ( SELECTEDVALUE ( 'Period'[Period], "YTD" ) = "YTD", 1, _to )
RETURN
    CALCULATE (
        SUM ( 'Actuals'[Amount] ),
        KEEPFILTERS ( 'Calendar'[Month] >= _from && 'Calendar'[Month] <= _to )
    )`, live((m) => czk(m.act)), T('KEEPFILTERS zachová klik na měsíc v grafu: výsledkem je průnik období a výběru.', 'KEEPFILTERS keeps a month clicked in a chart: the result is the intersection of the period and the selection.')),
      codeBlock(T('Plán', 'Plan'), 'dax', `Plán =
VAR _do = [Stav k]
VAR _od = IF ( SELECTEDVALUE ( 'Období'[Období], "YTD" ) = "YTD", 1, _do )
RETURN
    IF (
        NOT ISFILTERED ( 'Účet' ),  -- plán není po účtech
        CALCULATE (
            SUM ( 'Plán'[Částka] ),
            KEEPFILTERS ( 'Kalendář'[Měsíc] >= _od && 'Kalendář'[Měsíc] <= _do )
        )
    )`, `Plan =
VAR _to = [As of]
VAR _from = IF ( SELECTEDVALUE ( 'Period'[Period], "YTD" ) = "YTD", 1, _to )
RETURN
    IF (
        NOT ISFILTERED ( 'Account' ),  -- the plan is not by account
        CALCULATE (
            SUM ( 'Plan'[Amount] ),
            KEEPFILTERS ( 'Calendar'[Month] >= _from && 'Calendar'[Month] <= _to )
        )
    )`, live((m) => (Number.isFinite(m.plan) ? czk(m.plan) : '(BLANK)')), T('Bez ISFILTERED by filtr účtu plán vůbec nezúžil (vztah vede jen ke Skutečnosti) a míra by ukázala plán celé skupiny.', 'Without ISFILTERED an account filter would not narrow the plan at all (the relationship only reaches Actuals) and the measure would show the whole group’s plan.')),
      codeBlock(T('Odchylka a Odchylka %', 'Variance and Variance %'), 'dax', `Odchylka =
IF ( NOT ISBLANK ( [Plán] ), [Skutečnost] - [Plán] )

Odchylka % =
DIVIDE ( [Odchylka], [Plán] )`, `Variance =
IF ( NOT ISBLANK ( [Plan] ), [Actual] - [Plan] )

Variance % =
DIVIDE ( [Variance], [Plan] )`, live((m) => `${signed(m.v)} · ${pctS(m.vp)}`), T('Konvence: náklady kladně, odchylka = skutečnost − plán; kladná = přečerpání.', 'Convention: costs are positive, variance = actual − plan; positive = overspend.')),
      codeBlock(T('Tolerance', 'Tolerance'), 'dax', `Tolerance =
-- what-if parametr: DATATABLE ( "Tolerance", DOUBLE, { { 0.005 }, { 0.01 }, { 0.02 } } )
-- výchozí hodnota = firemní pravidlo ±1 %; jediné místo, kde je číslo zapsané
SELECTEDVALUE ( 'Tolerance'[Tolerance], 0.01 )`, `Tolerance =
-- what-if parameter: DATATABLE ( "Tolerance", DOUBLE, { { 0.005 }, { 0.01 }, { 0.02 } } )
-- default = the company rule of ±1%; the only place the number is written
SELECTEDVALUE ( 'Tolerance'[Tolerance], 0.01 )`, live((m) => tolText(m.tol))),
      codeBlock(T('Stav a Barva stavu', 'Status and Status colour'), 'dax', `Stav =
VAR _p = [Odchylka %]
VAR _t = [Tolerance]
RETURN
    SWITCH (
        TRUE (),
        ISBLANK ( _p ), BLANK (),
        ABS ( _p ) <= _t,
            "● V toleranci ±" & FORMAT ( _t, IF ( _t * 100 = INT ( _t * 100 ), "0 %", "0.0 %" ) ),
        _p > 0, "▲ Nad plánem",
        "▼ Pod plánem"
    )

Barva stavu =
-- podmíněné formátování všech vizuálů čte stav, ne znaménko
SWITCH ( LEFT ( [Stav], 1 ), "▲", "#C4314B", "▼", "#107C41", "#605E5C" )`, `Status =
VAR _p = [Variance %]
VAR _t = [Tolerance]
RETURN
    SWITCH (
        TRUE (),
        ISBLANK ( _p ), BLANK (),
        ABS ( _p ) <= _t,
            "● Within tolerance ±" & FORMAT ( _t, IF ( _t * 100 = INT ( _t * 100 ), "0%", "0.0%" ) ),
        _p > 0, "▲ Over plan",
        "▼ Under plan"
    )

Status colour =
-- conditional formatting in every visual reads the status, not the sign
SWITCH ( LEFT ( [Status], 1 ), "▲", "#C4314B", "▼", "#107C41", "#605E5C" )`, live((m) => statusLabel(statusOf(m.vp, m.tol), m.tol))),
      codeBlock(T('Odhad za rok', 'Full-year forecast'), 'dax', `Odhad za rok =
-- skutečnost do uzávěrky + plán zbývajících měsíců;
-- filtr na Kalendář[Měsíc] přepíše přepínač období i klik na měsíc
VAR _do = [Stav k]
VAR _skutecnost =
    CALCULATE ( SUM ( 'Skutečnost'[Částka] ), 'Kalendář'[Měsíc] <= _do )
VAR _zbytekPlanu =
    CALCULATE ( SUM ( 'Plán'[Částka] ), 'Kalendář'[Měsíc] > _do )
RETURN
    IF ( NOT ISFILTERED ( 'Účet' ), _skutecnost + _zbytekPlanu )

Odhad proti plánu =
[Odhad za rok] - CALCULATE ( SUM ( 'Plán'[Částka] ), REMOVEFILTERS ( 'Kalendář'[Měsíc] ) )`, `Full-year forecast =
-- actuals up to the close + plan for the remaining months;
-- the filter on Calendar[Month] overrides the period switch and a clicked month
VAR _to = [As of]
VAR _actual =
    CALCULATE ( SUM ( 'Actuals'[Amount] ), 'Calendar'[Month] <= _to )
VAR _remainingPlan =
    CALCULATE ( SUM ( 'Plan'[Amount] ), 'Calendar'[Month] > _to )
RETURN
    IF ( NOT ISFILTERED ( 'Account' ), _actual + _remainingPlan )

Forecast vs plan =
[Full-year forecast] - CALCULATE ( SUM ( 'Plan'[Amount] ), REMOVEFILTERS ( 'Calendar'[Month] ) )`, live((m, f) => `${czk(f.fc)} · ${signed(f.v)}`), T('Záměrně jednoduché a průhledné: každý ho přepočítá a ví, co předpokládá. Známé posuny (prosincové elektroměry) nezná – proto stojí vedle komentářů.', 'Deliberately simple and transparent: anyone can recompute it and knows what it assumes. It does not know about known shifts (the December meters) – which is why it sits next to the comments.')),
    ],
  },
  {
    id: 'sql',
    title: T('SQL ve skladu', 'SQL in the warehouse'),
    blocks: [
      { p: T('Report čte hotovou gold vrstvu z datového skladu. Mapování účtů na skupiny, filtr OPEX i agregace jsou ve skladu, v Power BI zůstávají jen míry. Názvy objektů ve skladu jsou anglicky (konvence týmu), česky jsou až popisky v modelu.', 'The report reads a ready gold layer from the data warehouse. Account-to-group mapping, the OPEX filter and aggregation live in the warehouse; Power BI keeps only measures. Warehouse objects are named in English (team convention); Czech labels live in the model.') },
      sqlBlock('gold.v_cost_plan_actual', SQL_VIEW, T('Skutečnost se nejdřív agreguje na granularitu plánu a teprve pak spojí – jinak by JOIN násobil řádky. FULL JOIN drží i náklady, které nikdo neplánoval; ty jsou na poradě nejzajímavější. Pohled je stejný v Azure SQL i ve Fabric Warehouse (T-SQL).', 'Actuals are aggregated to the plan grain first and only then joined – otherwise the JOIN would multiply rows. The FULL JOIN keeps costs nobody planned, which are the most interesting ones at the review. The view is the same in Azure SQL and Fabric Warehouse (T-SQL).')),
      sqlBlock(T('Inkrementální MERGE s vodoznakem', 'Incremental MERGE with a watermark'), SQL_MERGE, T('Horní mez okna se zjistí předem, takže co dorazí během načítání, vezme další běh. Storno je v ERP nový řádek s opačným znaménkem, proto MERGE nepotřebuje DELETE. Čištění (TRIM, UPPER, typy) proběhne jednou ve skladu, ne v každém reportu. Spouští ho pipeline v Azure Data Factory nebo ve Fabric.', 'The upper bound of the window is fixed first, so anything arriving during the load is picked up by the next run. A reversal in the ERP is a new line with the opposite sign, so MERGE needs no DELETE. Cleaning (TRIM, UPPER, types) happens once in the warehouse, not in every report. It runs from an Azure Data Factory or Fabric pipeline.')),
      sqlBlock(T('Kontrolní součty proti ERP', 'Control totals against the ERP'), SQL_CHECK, T('Finanční report musí sedět na korunu: tolerance kontroly je 1 Kč na zaokrouhlení, ne obchodních ±1 %. Při rozdílu se model neobnoví a vedení vidí včerejší, ale správná čísla.', 'A finance report has to reconcile to the crown: the check tolerates CZK 1 of rounding, not the business ±1%. On a difference the model is not refreshed, so management sees yesterday’s but correct numbers.')),
    ],
  },
  {
    id: 'decisions',
    title: T('Rozhodnutí', 'Decisions'),
    blocks: [
      {
        decisions: [
          {
            q: T('Plán zůstává v granularitě, ve které vzniká', 'The plan stays at the grain it is made at'),
            a: T('Controlling plánuje měsíc × středisko × účetní skupina. Plán nerozpočítáváme na účty – vznikla by čísla, která nikdo neplánoval. Účet plán „nevidí“ a míry plánu vrátí prázdno s vysvětlením.', 'Controlling plans by month × cost centre × account group. We do not spread the plan to accounts – that would invent numbers nobody planned. Account does not filter the plan and plan measures return blank with an explanation.'),
          },
          {
            q: T('Jedna znaménková konvence a barvy podle stavu', 'One sign convention, colours by status'),
            a: T('Náklady jsou kladné, odchylka = skutečnost − plán. Přečerpání = ▲ a červená, podčerpání = ▼ a zelená – ve vodopádu, pruzích, matici, heatmapě i textu. Barvu určuje stav (míra), ne znaménko ve vizuálu; pro výnosy by stačilo otočit jedno pravidlo.', 'Costs are positive, variance = actual − plan. Overspend = ▲ and red, underspend = ▼ and green – in the waterfall, bars, matrix, heatmap and text. Colour comes from the status measure, not the sign in a visual; for revenue one rule would flip.'),
          },
          {
            q: T('Tolerance je jedno pravidlo', 'Tolerance is one rule'),
            a: T('±1 % je jedna míra [Tolerance] s výchozí hodnotou firemního pravidla. Odkazuje se na ni stav, barvy, heatmapa i shrnutí – žádné 0,01 natvrdo ve vizuálu. Přepínač v reportu slouží k citlivostní analýze; pravidlo mění controlling na jednom místě.', '±1% is one [Tolerance] measure defaulting to the company rule. Status, colours, heatmap and summary all reference it – no hard-coded 0.01 in any visual. The switch in the report is for sensitivity checks; controlling changes the rule in one place.'),
          },
          {
            q: T('Podčerpání není automaticky úspora', 'An underspend is not automatically a saving'),
            a: T('Každý komentář má povahu: časový posun, trvalé, nebo jednorázové. Shrnutí sečte podčerpání s povahou časový posun (elektroměry, kampaň) a upozorní, že náklad teprve přijde. Zelená tak nevede k falešnému klidu.', 'Every comment has a nature: timing, permanent or one-off. The summary adds up underspends marked as timing (meters, campaign) and warns that the cost is still to come. Green does not create false comfort.'),
          },
          {
            q: T('Komentáře: dnes SharePoint, později sklad', 'Comments: SharePoint today, the warehouse later'),
            a: T('Vlastníci píšou komentáře do seznamu SharePoint – M365 už mají, oprávnění jsou po střediscích a seznam má historii verzí. Model ho čte jako tabulku Komentáře. Až bude potřeba schvalování a audit, přesune se do tabulky ve skladu s formulářem v Power Apps; report se nezmění, jen zdroj.', 'Owners write comments in a SharePoint list – they already have M365, permissions follow cost centres and the list keeps version history. The model reads it as the Comments table. When approval and audit are needed it moves to a warehouse table with a Power Apps form; the report does not change, only the source.'),
          },
          {
            q: T('Odhad je záměrně jednoduchý', 'The forecast is deliberately simple'),
            a: T('Odhad za rok = skutečnost do uzávěrky + zbývající plán. Každý ho přepočítá a ví, co předpokládá: zbytek roku přesně podle plánu. Další krok nejsou statistické modely, ale sloupec „známé úpravy“ od vlastníků (např. prosincové elektroměry).', 'Full-year forecast = actuals to the close + the remaining plan. Anyone can recompute it and knows what it assumes: the rest of the year exactly to plan. The next step is not a statistical model but a “known adjustments” column from owners (e.g. the December meters).'),
          },
          {
            q: T('Stav k = uzavřený měsíc, ne dnešek', 'As of = the closed month, not today'),
            a: T('Výchozí stav je poslední měsíc s příznakem Uzavřeno z kalendáře uzávěrek. Rozúčtovaný prosinec tak nekazí YTD a všichni na poradě vidí stejná čísla.', 'The default is the last month flagged IsClosed in the close calendar. A half-booked December does not distort YTD, and everyone at the review sees the same numbers.'),
          },
          {
            q: T('Logika ve skladu, v Power BI míry a RLS', 'Logic in the warehouse, measures and RLS in Power BI'),
            a: T('Mapování účtů, filtr OPEX a agregace jsou v gold vrstvě, takže stejná čísla čte i Excel nebo Qlik. Vlastník střediska vidí jen svá střediska (RLS přes tabulku Středisko ↔ UPN), controlling vše.', 'Account mapping, the OPEX filter and aggregation live in the gold layer, so Excel or Qlik read the same numbers. A cost-centre owner sees only their cost centres (RLS via a CostCentre ↔ UPN table); controlling sees everything.'),
          },
        ],
      },
    ],
  },
];

/* =====================================================================
   DEFINICE REPORTU
   ===================================================================== */

export default {
  id: 'wattena',
  company: { name: 'Wattena Energie', tag: T('Energetika · dodávky a distribuce', 'Energy · supply & distribution') },
  title: T('Náklady: plán vs. skutečnost', 'Costs: plan vs actual'),
  asOf: '2026-11-30',
  mainTable: 'act',
  theme: {
    primary: '#24569c',
    accent: '#e0a100',
    canvas: '#eef2f7',
    header: { bg: '#13294b', fg: '#ffffff', sub: '#c3d0e4', accent: '#f6b400' },
    data: ['#24569c', '#e0a100', '#9c4a8f', '#3fa7d6', '#e0673a', '#1c9c8c'],
    good: '#107c41',
    bad: '#c4314b',
    neutral: '#8a8886',
    py: '#a9b3c1',
    plan: '#5d6673',
    // tmavý režim: vlastní kroky ověřené validátorem palet proti tmavé ploše (CVD ΔE ≥ 8, kontrast ≥ 3 : 1)
    dark: { data: ['#568ad4', '#c58d00', '#b15da3', '#3ca4d3', '#e2693c', '#1f9e8e'] },
  },
  fields: {
    asof: { label: T('Stav k', 'As of'), values: MONTHS.filter((m) => m <= LAST), format: (m) => `${monthName(m, true)} ${YEAR}` },
    per: { label: T('Období', 'Period'), values: ['YTD', 'M'], format: (v) => (v === 'YTD' ? 'YTD' : T('Měsíc', 'Month')) },
    tol: { label: T('Tolerance', 'Tolerance'), values: [0.005, 0.01, 0.02], format: tolText },
    div: { label: T('Divize', 'Division'), values: DIVS.map((d) => d.id), format: divName },
    cc: { label: T('Nákladové středisko', 'Cost centre'), values: CCS.map((c) => c.id), format: ccName },
    grp: { label: T('Účetní skupina', 'Account group'), values: GRPS.map((g) => g.id), format: grpName },
    acct: { label: T('Účet', 'GL account'), values: ACCTS.map((a) => a.id), format: acctName },
    month: { label: T('Měsíc', 'Month'), values: MONTHS, format: (m) => monthName(m, true) },
  },
  defaults: { asof: [LAST], per: ['YTD'], tol: [TOL] },
  filters: [
    { field: 'cc', label: T('Nákladové středisko', 'Cost centre'), search: true },
    { field: 'grp', label: T('Účetní skupina', 'Account group') },
  ],
  filtersNote: T('Slicery nahoře i filtry tady platí pro všechny stránky. Klik ve vizuálu filtruje jen aktuální stránku. Filtr Účet nefiltruje plán – plán po účtech neexistuje.', 'The slicers at the top and these filters apply to every page. A click in a visual filters the current page only. The Account filter does not filter the plan – there is no plan by account.'),
  tables: build,
  pages: [overview, centres, accounts],
  about,
  css: [
    '.pv[data-report="wattena"] .ps-tiles { gap: 3px; }',
    '.pv[data-report="wattena"] .ps-tile { min-width: 0; padding: 0 6px; }',
    '.pv[data-report="wattena"] .wt-sym { font-size: 10px; font-weight: 700; }',
    '.pv[data-report="wattena"] [data-vid="t-comments"] .pt td.is-left, .pv[data-report="wattena"] [data-vid="t-comments"] .pt tbody th { white-space: normal; vertical-align: top; line-height: 1.35; }',
    '.pv[data-report="wattena"] [data-vid="t-comments"] .pt tbody th { min-width: 120px; }',
    '.pv[data-report="wattena"] [data-vid="t-comments"] .pt td:nth-child(5) { min-width: 120px; }',
    '.pv[data-report="wattena"] [data-vid="t-comments"] .pt td:nth-child(6) { min-width: 240px; }',
    '.pv[data-report="wattena"] [data-vid="t-comments"] .pt td:nth-child(7) { min-width: 190px; }',
  ].join('\n'),
};
