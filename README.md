# trane-creator.github.io

Osobní portfolio datového analytika: interaktivní reporty v Power BI a Qliku, datové modely a sklady,
Microsoft Fabric a Azure a AI v reportingu.
Statický web (HTML, CSS, JavaScript) bez build kroku, hostovaný zdarma na **GitHub Pages**.

Web: **https://trane-creator.github.io**

---

## 1. Zapnutí webu (jednorázově)

1. V repozitáři otevřete **Settings → Pages**.
2. **Source:** `Deploy from a branch` · **Branch:** `main` · složka `/ (root)` → **Save**.
3. Po 1–2 minutách web poběží na https://trane-creator.github.io.
   Průběh nasazení je vidět v záložce **Actions**.

> Každá další změna uložená do větve `main` se na web nasadí automaticky (1–2 minuty).
> V Safari pak stránku obnovte, případně podržte tlačítko obnovení.

---

## 2. Co doplnit hned na začátku

| Co | Kde | Jak |
|---|---|---|
| E-mail, LinkedIn, životopis (PDF), fotka, certifikace | `data/profile.js` | Vyplňte hodnoty v uvozovkách. Prázdná hodnota = prvek se na webu nezobrazí, takže nic nevisí napůl. |
| Texty o vás | `index.html` (úvod, O mně, AI v reportingu, přístup, toolbox) | dvojice `<span lang="cs">` / `<span lang="en">` |
| Poznámky architekta | `index.html`, sekce `id="poznamky"` | tři karty se zdroji – upravte nebo přidejte vlastní |
| Reporty | `data/reports.js` | viz kapitola 3 |

`data/profile.js` se dá upravit přímo na GitHubu (ikona tužky). Fotku nahrajte do `assets/img/`
a do pole `photo` napište cestu, např. `assets/img/foto.jpg`. Odkazy na LinkedIn a životopis
musí začínat `https://` (nebo jde o cestu k souboru v repozitáři).

Každý text na stránce je ve dvou jazycích vedle sebe:

```html
<span lang="cs">Český text</span><span lang="en">English text</span>
```

Upravte obě verze, aby přepínač CS/EN dával smysl.

---

## 3. Přidání reportu (z iPadu, jen v prohlížeči)

1. **Náhled (volitelné):** otevřete složku `assets/reports` → **Add file → Upload files** →
   vyberte screenshot reportu (ideálně poměr 16 : 10, PNG/JPG do ~500 kB, název bez mezer a diakritiky) → **Commit changes**.
2. Otevřete soubor `data/reports.js` → ikona tužky (**Edit**).
3. Zkopírujte celý blok jednoho reportu `{ … },` a vložte ho na začátek seznamu (pod řádek `window.REPORTS = [`).
4. Přepište hodnoty – popis všech polí je přímo v hlavičce souboru. Minimum:

   ```js
   {
     id: 'muj-report',
     title: { cs: 'Název reportu', en: 'Report title' },
     category: { cs: 'Finance', en: 'Finance' },
     year: 2026,
     tools: ['Power BI', 'DAX'],
     summary: { cs: 'Krátký popis.', en: 'Short description.' },
     image: 'assets/reports/muj-report.png',
   },
   ```

5. **Commit changes**. Za 1–2 minuty je report na webu.

Pro tmavý režim webu můžete přidat i tmavou variantu: `imageDark: 'assets/reports/muj-report-dark.png'`
(karta si obrázek přepne podle vzhledu). Když report nemá obrázek, web vykreslí vlastní grafický náhled
(pole `cover`: `line`, `bars`, `matrix`, `segments`, `model`, `map`, `list`, `chat`, `flow`).

Ukázkové reporty mají `sample: true` a štítek „Ukázka“. Až přidáte vlastní, můžete ukázky smazat
(nebo si je nechat jako ukázku dovedností – jsou označené jako ilustrační).

### Interaktivní reporty přes celou obrazovku

Šest ukázkových reportů má pole `viewer`. Po kliknutí na kartu se otevře report přes celou
obrazovku jako v Power BI: stránky, slicery, panel Filtry, křížové filtrování, zobrazení
jako tabulka, režim fokus a šuplík **Jak je to postavené** (datový model, kód, rozhodnutí).

| `viewer` | Firma (fiktivní) | Co ukazuje |
|---|---|---|
| `velmora` | Velmora Market, síť supermarketů | Power BI: obchodní výkonnost, plán přes TREATAS, time intelligence |
| `kargova` | Kargova Logistics, 3PL | Qlik Sense: asociativní výběry, OTIF, set analysis, load skript s QVD |
| `wattena` | Wattena Energie | Náklady plán vs. skutečnost, vodopád odchylek, gold vrstva v T-SQL |
| `tervina` | Tervina pojišťovna | Datová platforma: provoz, kvalita dat, governance, cesta do Fabricu |
| `kavelo` | Kavelo, e-shop s kávou | Report s AI asistentem (simulace), RLS a odmítnutí mimo data |
| `linkora` | Linkora, telekomunikace | Příprava dat pro AI: připravenost modelu, popisy, synonyma, testovací otázky |

- **Firmy i čísla jsou smyšlené** (generují se v prohlížeči, vždy stejná). Barvy reportů
  odpovídají „značce“ každé firmy, loga nejsou.
- Kód reportů je v `assets/js/pbi/reports/`, společný prohlížeč v `assets/js/pbi/`, vzhled
  v `assets/css/pbi.css`. Jak napsat další report: `assets/js/pbi/README.md`.
- Karty mají skutečné náhledy reportů ve světlé i tmavé variantě (`assets/reports/<report>-light.webp`,
  `-dark.webp`). Reporty samotné mají světlý i tmavý režim – řídí se vzhledem webu a v liště je přepínač.
- Pole `brand` (až 3 barvy) obarví automatický náhled karty, když chybí obrázek; pole `company` se ukáže na kartě.
- AI asistent je **simulace v prohlížeči** – nevolá žádný jazykový model ani API a nepotřebuje klíč.
  Skutečný agent by potřeboval backend (např. Azure Functions + Azure OpenAI / Microsoft Foundry,
  nebo Fabric data agent); API klíč nikdy nepatří do statického webu.
- Vlastní report bez pole `viewer` funguje jako dřív (obrázek, odkaz, Power BI embed).

**Když se reporty nezobrazí:** v `data/reports.js` je syntaktická chyba (chybějící čárka, závorka
nebo uvozovka). Web to oznámí přímo v sekci Reporty.

---

## 4. Power BI reporty na webu – na co si dát pozor

- **Screenshot nebo PDF** (pole `image`, `link`) je nejbezpečnější a funguje vždy.
- **Živý report** (pole `embed`) jde jen přes Power BI **Publish to web**. Takový report vidí
  **kdokoli na internetu bez přihlášení**. Používejte ho jen s veřejnými nebo anonymizovanými daty.
- **Nikdy nepublikujte pracovní data.** Publish to web bývá ve firemních tenantech zakázaný
  a jeho použití s interními daty může porušit firemní pravidla. Na portfolio používejte veřejné datasety
  (např. Kaggle, data.gov.cz) nebo smyšlená data.

---

## 5. Struktura

```
index.html              obsah stránky (texty CS + EN)
404.html                stránka pro neexistující odkaz
data/reports.js         seznam reportů  ← sem přidáváte práci
data/profile.js         kontakty, LinkedIn, životopis, fotka, certifikace
assets/reports/         náhledy reportů (obrázky)
assets/css/style.css    vzhled – barvy jsou nahoře v sekci TOKENY (světlý i tmavý režim)
assets/js/              skripty (scéna v úvodu, galerie, animace, jazyk, vzhled)
assets/js/pbi/          prohlížeč reportů ve stylu Power BI (dokumentace v README.md)
assets/js/pbi/reports/  jednotlivé interaktivní reporty (jeden soubor = jeden report)
assets/css/pbi.css      vzhled prohlížeče reportů
assets/fonts/           písma Geist a JetBrains Mono (licence SIL OFL)
assets/img/             ikona webu a náhledový obrázek pro sdílení (og.png)
robots.txt, sitemap.xml pro vyhledávače (po větší změně obsahu upravte datum v sitemap.xml)
.nojekyll               GitHub Pages použije soubory tak, jak jsou (bez Jekyllu)
```

**Barvy:** v `assets/css/style.css` v sekci *2. Tokeny*. Paleta „Aqua & Luminous Blue“ vychází z barev roku 2027
(Pantone Aqua Splash, WGSN Luminous Blue): mořská `--cyan`, zářivě modrá `--violet` (názvy zůstaly z dřívější
palety), teplá zlatá `--gold` jako protipól, akcent `--accent`. Přechod v barevných slovech je `--grad-text`
a jeho tři barvy (R, G, B) jsou `--wave-1` až `--wave-3` – berou si je i vlny, horizont a scéna v úvodu.

**Scéna v úvodu** (`assets/js/datamorph.js`): tisíce bodů projdou čtyřmi kroky – surová data, datový model,
report a rozhodnutí – a pak se příběh opakuje s dalším reportem. Snímky bere z `data/reports.js`
(`image` / `imageDark`). Tabulky a sloupce pro krok Model a čísla a věty pro krok Rozhodnutí jsou
v poli `STORIES` na začátku souboru.
Když report změníte tak, že se změní jeho výchozí čísla, upravte i `STORIES` a přefoťte náhled.
Při „omezit pohyb“ zůstane jen statický snímek reportu; animaci jde kdykoli pozastavit.

---

## 6. Technické poznámky

- Bez frameworku, bez build kroku a bez cookies. Písma jsou uložená v repozitáři,
  takže web nevolá Google Fonts ani jiné externí služby.
- Respektuje systémový světlý/tmavý režim a nastavení „omezit pohyb“. Volbu jazyka a vzhledu si pamatuje v prohlížeči.
- Detail reportu má vlastní odkaz (`…/#r/id-reportu`), který lze poslat dál. Esc nebo tlačítko zavřít ho ukončí.
- Vlny v úvodu kreslí `assets/js/ridges.js` (canvas). Přechod pod úvodem (světelný horizont a věta, která se při scrollování rozsvěcuje slovo po slovu) je `assets/js/statement.js`; text věty je v `index.html` u `#statement`.
  Při nastavení „omezit pohyb“ se nehýbou.
- Na slabších zařízeních se zapne úsporný režim (`assets/js/quality.js`, třída `q-lite`): podle nápovědy prohlížeče
  (málo paměti, úspora dat) nebo když stránka po načtení nestíhá ~50 snímků za sekundu. Vzhled zůstává, jen animace
  nabíhají bez rozmazání, scéna nemá rozmazanou záři a vlny v pozadí stojí. Prohlížeč si volbu pamatuje 14 dní;
  ručně ji jde vynutit adresou `?quality=lite` nebo vypnout `?quality=full`.
- Dřívější náhled čtyř stylů (Analytický, Editorial, Aurora, Nordic) zůstává v historii gitu
  jako commit `3275b98`: https://github.com/trane-creator/trane-creator.github.io/tree/3275b98
- Licence písem: `assets/fonts/LICENSE-*.txt`. Ikona GitHubu vychází z Lucide (ISC).

- Web: https://trane-creator.github.io
