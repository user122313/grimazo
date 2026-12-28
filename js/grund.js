// Lebendiger Hintergrund aus der Anklick-Seite, die Samet „perfekt“ fand (22.12.2026, design-auswahl/basis/looks.html):
// fließende Farben. Finger und Maus ziehen sie mit, jeder Tipp dreht sie an der Stelle auf, jeder Spielzug und jeder neue Bildschirm bewegt sie. Technik: Paper Shaders „Mesh Gradient“ (Apache-2.0), gebündelt in lib-welt.js.
// Aus bei Kamera und Maske (die brauchen die Grafik selbst), bei „Effekte aus“, in anderen Farbwelten und auf zu langsamen Handys.
import { fxOn } from './fx.js?v=45d5733b';
/** Farben nach Gefühl (24.12.2026). Grundlage: Jonauskaite & Mohr 2025 (132 Studien): Rot = viel Erregung, dunkel = eher negativ, hell und Rosa = positiv, Blau = ruhig, Lila = stark.
 *  Wilms & Oberfeld 2017: Kräftige, helle Farben regen mehr an. Pink und Lila bleiben überall, nur das Gewicht wandert. */
const STIMMUNG = {
  neutral: [['#3a1290', '#c81e6e', '#1d0a4a', '#7a2be0', '#e8307f'], 0.35],
  luegen: [['#1a0838', '#5a1590', '#0b0318', '#3d1285', '#8e1758'], 0.2], // dunkel, langsam: Misstrauen
  adrenalin: [['#b8104e', '#e8205c', '#5a0a35', '#c81260', '#f03a70'], 0.6], // Richtung Rot, kräftig, schnell
  streit: [['#5a14c8', '#e0246a', '#2a0a5e', '#6a22e0', '#e83074'], 0.45], // zwei Seiten gegeneinander
  erzaehlen: [['#2a2a8c', '#6a40b8', '#171450', '#4b46c4', '#9a408c'], 0.18], // Richtung Blau, ruhig
  gesichter: [['#8a2be0', '#dc3c98', '#4a14a0', '#b034d0', '#e85aa0'], 0.4], // heller, Rosa: Spaß
};
const ZU = { elfer: 'luegen', falsch: 'luegen', kartoffel: 'adrenalin', bieten: 'adrenalin', schaetzen: 'adrenalin', wer: 'streit', eo: 'streit', gleich: 'streit', gleichf: 'streit', vorsatz: 'erzaehlen', jahr: 'erzaehlen', karte: 'gesichter', frei: 'gesichter', alle: 'gesichter' };
export const stimmungVon = (spiel) => ZU[spiel] || 'neutral';
const HEISS = ['#c8103c', '#e8204c', '#6a0628', '#d81848', '#f03c58'];
let jetzt = 'neutral', heiss = 0;
const misch = (a, b, x) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - x) + parseInt(b.slice(i, i + 2), 16) * x).toString(16).padStart(2, '0')).join('');
function malen() { const [f, t] = STIMMUNG[jetzt]; lib.zeigen(heiss ? f.map((c, i) => misch(c, HEISS[i], heiss * 0.7)) : f, t * (1 + heiss * 1.2)); }
/** Welches Spiel läuft? Leer = Auswahl und Startseite. */
export function stimmung(spiel) { const S = ['karte', 'frei', 'alle'].includes(spiel) ? 'karte' : spiel === 'gleichf' ? 'gleich' : spiel || ''; if ((document.documentElement.dataset.spiel || '') !== S) { if (S) document.documentElement.dataset.spiel = S; else delete document.documentElement.dataset.spiel; document.dispatchEvent(new Event('grimazo-farbe')); }
  const s = stimmungVon(spiel); document.body.dataset.stimmung = s; if (s === jetzt) return; jetzt = s; if (an) malen(); }
/** 0 bis 1: Die Farbe wird röter und schneller, je länger es dauert. */
export function druck(x) { const n = Math.round(Math.max(0, Math.min(1, x)) * 20) / 20; if (n === heiss) return; heiss = n; if (an) malen(); }
let lib = null, laedt = false, soll = false, zuLangsam = false, an = false, probe = 0, lahm = 0, seite = 0.42;
const nacht = () => { const t = document.documentElement.dataset.theme; return fxOn() && (!t || t === 'nacht'); }, erlaubt = () => false; // Look 1 (25.12.2026): ruhige Fläche in der Spielfarbe statt fließendem Pink-Lila, lädt schneller und spart Akku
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
  if (!lib) { if (laedt) return; laedt = true; import('./lib-welt.js?v=45d5733b').then((m) => { lib = m; stellen(); }).catch(() => { laedt = false; }); return; }
  try { malen(); an = true; document.body.classList.add('grund-an'); clearTimeout(probe); probe = setTimeout(messen, 1500); } catch { zuLangsam = true; aus(); }
}
/** ja = darf laufen. Bei jedem Bildschirmwechsel und nach „Effekte“ oder „Farben“ aufrufen. */
export function grund(ja) { const lief = an; soll = ja; stellen(); if (an && lief) lib.schwung(seite = -seite); }
/** Kurzer Stoß: der Hintergrund wird einen Moment schneller und heller. */
export function stoss(kraft = 0.5) { if (an) lib.stoss(kraft); }
document.addEventListener('pointerdown', () => stoss(0.3), { passive: true });
document.addEventListener('grimazo-nebel', (e) => { stoss(0.35 + 0.4 * e.detail); if (an) lib.irgendwo(e.detail); });
document.addEventListener('grimazo-welt', stellen);
