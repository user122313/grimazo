// Lebendiger Hintergrund aus der Anklick-Seite, die Samet „perfekt“ fand (22.12.2026, design-auswahl/basis/looks.html):
// fließende Farben. Finger und Maus ziehen sie mit, jeder Tipp dreht sie an der Stelle auf, jeder Spielzug und jeder neue Bildschirm bewegt sie. Technik: Paper Shaders „Mesh Gradient“ (Apache-2.0), gebündelt in lib-welt.js.
// Aus bei Kamera und Maske (die brauchen die Grafik selbst), bei „Effekte aus“, in anderen Farbwelten und auf zu langsamen Handys.
import { fxOn } from './fx.js';
const FARBEN = ['#3a1290', '#c81e6e', '#1d0a4a', '#7a2be0', '#e8307f'], TEMPO = 0.35;
let lib = null, laedt = false, soll = false, zuLangsam = false, an = false, probe = 0, lahm = 0, seite = 0.42;
const nacht = () => { const t = document.documentElement.dataset.theme; return fxOn() && (!t || t === 'nacht'); }, erlaubt = () => soll && !zuLangsam && nacht();
function aus() { an = false; clearTimeout(probe); if (lib) lib.weg(); document.body.classList.remove('grund-an'); }
/** Misst eine gute Sekunde lang: Zweimal unter 24 Bildern pro Sekunde, dann bleibt der ruhige Verlauf stehen. Ein einzelner Ruckler zählt nicht. */
function messen() {
  let n = 0; const t0 = performance.now();
  const f = () => { if (!an) return; if (document.hidden) { probe = setTimeout(messen, 3000); return; } n += 1; const d = performance.now() - t0; if (d < 1200) requestAnimationFrame(f); else if (n / d * 1000 >= 24) lahm = 0; else if (++lahm > 1) { zuLangsam = true; aus(); } else probe = setTimeout(messen, 1500); };
  requestAnimationFrame(f);
}
function stellen() {
  document.body.classList.toggle('mit-grund', nacht()); // andere Farbwelten behalten ihren eigenen Nebel
  if (!erlaubt()) { if (an) aus(); return; }
  if (an) return;
  if (!lib) { if (laedt) return; laedt = true; import('./lib-welt.js').then((m) => { lib = m; stellen(); }).catch(() => { laedt = false; }); return; }
  try { lib.zeigen(FARBEN, TEMPO); an = true; document.body.classList.add('grund-an'); clearTimeout(probe); probe = setTimeout(messen, 1500); } catch { zuLangsam = true; aus(); }
}
/** ja = darf laufen. Bei jedem Bildschirmwechsel und nach „Effekte“ oder „Farben“ aufrufen. */
export function grund(ja) { const lief = an; soll = ja; stellen(); if (an && lief) lib.schwung(seite = -seite); }
/** Kurzer Stoß: der Hintergrund wird einen Moment schneller und heller. */
export function stoss(kraft = 0.5) { if (an) lib.stoss(kraft); }
document.addEventListener('pointerdown', () => stoss(0.3), { passive: true });
document.addEventListener('grimazo-nebel', (e) => { stoss(0.35 + 0.4 * e.detail); if (an) lib.irgendwo(e.detail); });
document.addEventListener('grimazo-welt', stellen);
