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

| Co | Kde | Hledejte text |
|---|---|---|
| E-mail | `index.html` (sekce Kontakt, 3×) | `jmeno@example.com` |
| LinkedIn | `index.html` (sekce Kontakt) | `vas-profil` |
| Texty o vás | `index.html` (úvod, AI v reportingu, přístup, toolbox) | dvojice `<span lang="cs">` / `<span lang="en">` |
| Štítky „právě se učím“ | `index.html` (toolbox) | `class="is-learning"` – smazáním se z čárkovaného štítku stane běžný |
| Reporty | `data/reports.js` | viz kapitola 3 |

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

Když report nemá obrázek, web vykreslí vlastní grafický náhled (pole `cover`: `line`, `bars`, `matrix`,
`segments`, `model`, `map`, `list`, `chat`, `flow`).

Ukázkové reporty mají `sample: true` a štítek „Ukázka“. Až přidáte vlastní, můžete ukázky smazat
(nebo si je nechat jako ukázku dovedností – jsou označené jako ilustrační).

### Interaktivní ukázky

Šest ukázek má pole `demo` – v detailu se místo obrázku spustí proklikatelný report:

| `demo` | Co ukazuje |
|---|---|
| `sales` | Power BI report: křížové filtrování, matice, hvězdicový model, DAX |
| `qlik` | Qlik Sense: asociativní výběry, set analysis, load skript s QVD |
| `finance` | Plán vs. skutečnost: vodopád odchylek, gold vrstva skladu v T-SQL |
| `platform` | Datová platforma dnes / Fabric / Azure: lineage, governance, migrace |
| `agent` | Simulace AI agenta nad modelem: RLS, postup odpovědi, odmítnutí predikce |
| `aiready` | Příprava dat pro AI: názvy, popisy, synonyma, čištění, testovací otázky |

- Kód ukázek je v `assets/js/demo/`, ilustrační data generuje `assets/js/demo/data.js`
  (vždy stejná čísla, žádná skutečná data). Vzhled je v `assets/css/demo.css`.
- AI agent je **simulace v prohlížeči** – nevolá žádný jazykový model ani API a nepotřebuje klíč.
  Skutečný agent by potřeboval backend (např. Azure Functions + Azure OpenAI / Microsoft Foundry,
  nebo Fabric data agent); API klíč nikdy nepatří do statického webu.
- Vlastní report bez pole `demo` funguje jako dřív (obrázek, odkaz, Power BI embed).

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
assets/reports/         náhledy reportů (obrázky)
assets/css/style.css    vzhled – barvy jsou nahoře v sekci TOKENY (světlý i tmavý režim)
assets/js/              skripty (dashboard v úvodu, galerie, animace, jazyk, vzhled)
assets/js/demo/         interaktivní ukázky reportů + ilustrační data
assets/css/demo.css     vzhled interaktivních ukázek
assets/css/themes/      náhled designových stylů (Editorial, Aurora, Nordic) – dočasné
assets/fonts/           písma Inter, Instrument Serif, JetBrains Mono a písma náhledových
                        stylů: Newsreader, Geist, Fraunces (licence SIL OFL)
assets/img/             ikona webu a náhledový obrázek pro sdílení (og.png)
.nojekyll               GitHub Pages použije soubory tak, jak jsou (bez Jekyllu)
```

**Barvy:** v `assets/css/style.css` v sekci *2. Tokeny*. Hlavní barva je `--teal`, akcent `--amber-ui`.

**Dashboard v úvodu** používá ilustrační data (na stránce je tak označen). Čísla jsou v `assets/js/dashboard.js`.

---

## 6. Technické poznámky

- Bez frameworku, bez build kroku a bez cookies. Písma jsou uložená v repozitáři,
  takže web nevolá Google Fonts ani jiné externí služby.
- Respektuje systémový světlý/tmavý režim a nastavení „omezit pohyb“. Volbu jazyka a vzhledu si pamatuje v prohlížeči.
- Detail reportu má vlastní odkaz (`…/#r/id-reportu`), který lze poslat dál.
- **Náhled stylů:** odkaz `…/?design` zobrazí panel pro přepínání mezi čtyřmi styly
  (`?design=editorial`, `aurora`, `nordic` otevře rovnou konkrétní). Volba platí jen v daném
  prohlížeči, ostatní návštěvníci vidí výchozí styl. Po výběru se nepoužité styly a písma smažou.
- Licence písem: `assets/fonts/LICENSE-*.txt`. Ikona GitHubu vychází z Lucide (ISC).

- Web: https://trane-creator.github.io
