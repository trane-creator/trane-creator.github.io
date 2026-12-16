// Úsporný režim pro slabší zařízení: třída q-lite na <html> vypne drahé efekty
// (rozmazávání při animacích, záři scény, vlnění v pozadí). Obsah i vzhled zůstávají.
//
// Zapne se třemi cestami:
//  1. nápověda prohlížeče (málo paměti, úspora dat) – vyhodnotí ji už skript v <head>,
//     aby úvodní animace rovnou běžely v lehčí podobě;
//  2. měření po načtení (watchQuality): když prohlížeč nestíhá zhruba 50 snímků za sekundu;
//  3. scéna v úvodu (datamorph.js), která měří vlastní snímky, kdykoli se rozběhne.
// Rozhodnutí z měření si prohlížeč pamatuje 14 dní (localStorage 'quality'), takže další
// návštěva začne rovnou lehce. Ručně jde režim vynutit adresou ?quality=lite nebo ?quality=full.

const KEY = 'quality';
const root = document.documentElement;

export const isLite = () => root.classList.contains('q-lite');

/** Přepne stránku do úsporného režimu (jen jednou; ?quality=full ho zakáže). */
export function setLite(reason) {
  if (isLite() || root.classList.contains('q-full')) return;
  root.classList.add('q-lite');
  try { localStorage.setItem(KEY, `lite:${Date.now()}`); } catch (e) { /* soukromé okno */ }
  document.dispatchEvent(new CustomEvent('qualitychange', { detail: { lite: true, reason } }));
}

/** Vyhodnotí délky snímků (ms). Medián nad 21 ms znamená trvale pod ~48 fps, horní decil
 *  nad 40 ms znamená, že každý desátý snímek vypadne – obojí je na pohled „sekání“. */
export function tooSlow(samples) {
  if (samples.length < 20) return false;
  const s = Float64Array.from(samples).sort();
  return s[s.length >> 1] > 21 || s[Math.floor(s.length * 0.9)] > 40;
}

/** Sběr délek snímků: 120 snímků, nebo aspoň 20 za 2,5 s (velmi pomalé zařízení).
 *  add(ms) vrací true, když je vzorek kompletní; mezera přes 1 s (skrytá karta) ho vynuluje. */
export function frameSampler() {
  let samples = [];
  let total = 0;
  return {
    samples: () => samples,
    add(ms) {
      if (ms > 1000) {
        samples = [];
        total = 0;
        return false;
      }
      samples.push(ms);
      total += ms;
      return samples.length >= 120 || (total > 2500 && samples.length >= 20);
    },
  };
}

/** Po načtení stránky změří zhruba dvě sekundy snímků, dokud je karta vidět. */
export function watchQuality() {
  if (isLite() || root.classList.contains('q-full') || !window.requestAnimationFrame) return;

  const measure = () => {
    const probe = frameSampler();
    let last = 0;
    const tick = (t) => {
      if (isLite()) return;
      const done = last ? probe.add(t - last) : false;
      last = t;
      if (!done) requestAnimationFrame(tick);
      else if (tooSlow(probe.samples())) setLite('fps');
    };
    requestAnimationFrame(tick);
  };
  const later = () => setTimeout(() => {
    if (document.hidden) document.addEventListener('visibilitychange', later, { once: true });
    else measure();
  }, 1200);

  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
}
