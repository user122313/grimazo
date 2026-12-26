import { weckeTon } from '../sfx.js?v=970f7d38';
// Ton für den Modus mit einem Handy (Samet, 25.12.2026: „Hört sich holprig an“).
// Gemessen am 25.12.2026: Dateien mit bis zu 0,25 s Stille vorne, 25 dB Unterschied in der Lautstärke, zwei Herzschläge in einer Datei, kein Begrenzer.
// Deshalb: vorher laden, Stille vorne überspringen, gleich laut machen, Ausklang weich, und bei einem großen Moment treten die anderen Klänge zurück.

/** ziel: gewünschte Lautstärke der lautesten 0,1 s in dB. ende: ab da weich ausblenden (Sekunden). gross: drückt die anderen weg. flaeche: läuft unter anderem. */
const TOENE = {
  tipp: { ziel: -27 }, hoch: { ziel: -24 }, tick: { ziel: -22, ende: 0.4 }, auf: { ziel: -18 }, swoosh: { ziel: -19 }, klick: { ziel: -24 }, tief: { ziel: -16, ende: 1.3, flaeche: true },
  herz: { ziel: -13, ende: 0.56, flaeche: true }, puls: { ziel: -14, flaeche: true }, schock: { ziel: -12, ende: 1.7, gross: true }, verloren2: { ziel: -13, gross: true }, richtig: { ziel: -12, ende: 0.9, gross: true }, sieg: { ziel: -12, gross: true }, bass: { ziel: -11, ende: 1.35, gross: true }, impact: { ziel: -9, gross: true },
};
// Karte, Weitergeben, Bumm und Rattern hat Samet am 26.12.2026 ausgesucht (docs/klang-2026-12-25/wahl_einbauen.py).
let ac = null, raus = null; const puf = {}, roh = {}, laeuft = new Set();

/** Wie viel Stille vorne, wie laut: einmal nach dem Laden gemessen. */
export function vermessen(daten, rate, ziel) {
  let spitze = 0; for (let i = 0; i < daten.length; i++) spitze = Math.max(spitze, Math.abs(daten[i]));
  let ab = 0; while (ab < daten.length && Math.abs(daten[ab]) < spitze * 0.04) ab++;
  ab = Math.max(0, ab - Math.round(rate * 0.003)); const f = Math.max(1, Math.min(Math.round(rate * 0.1), daten.length - ab)); let summe = 0, max = 0;
  for (let i = ab; i < daten.length; i++) { summe += daten[i] ** 2; if (i - ab >= f) summe -= daten[i - f] ** 2; if (i - ab >= f - 1) max = Math.max(max, summe); }
  const db = 10 * Math.log10(max / f + 1e-9); return { ab: ab / rate, gain: Math.min(8, 10 ** ((ziel - db) / 20)) };
}
function anlegen() {
  if (ac) return true; const K = window.AudioContext || window.webkitAudioContext; if (!K) return false;
  ac = new K({ latencyHint: 'interactive' }); const k = ac.createDynamicsCompressor(); k.threshold.value = -6; k.knee.value = 4; k.ratio.value = 12; k.attack.value = 0.002; k.release.value = 0.12; // Begrenzer: nichts übersteuert
  const luft = ac.createGain(); luft.gain.value = 0.84; // Der Begrenzer hebt von selbst um gut 3 dB an, ohne diese Luft übersteuert der lauteste Schlag (gemessen 26.12.2026)
  raus = ac.createGain(); raus.gain.value = 0.9; raus.connect(k).connect(luft).connect(ac.destination); return true;
}
/** Für Aufnahmen und Sätze: dieselbe Maschine, derselbe Begrenzer. */
export const werk = () => { anlegen(); return { ac, raus }; };
/** Holt alle Dateien gleich beim Öffnen. So sitzt schon der erste Ton. */
export function laden() {
  try {
    if (!anlegen()) return;
    for (const n of Object.keys(TOENE)) { if (roh[n]) continue; roh[n] = 1; fetch(`sfx/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => new Promise((ja, nein) => ac.decodeAudioData(b, ja, nein))).then((x) => { puf[n] = { x, ...vermessen(x.getChannelData(0), x.sampleRate, TOENE[n].ziel) }; }).catch(() => { delete roh[n]; }); }
  } catch { /* ohne Ton spielbar */ }
}
/** iPhone: Nach Anruf, Sperre oder vor dem ersten Tipp ist der Ton angehalten. */
function wecken() { weckeTon(); try { if (ac && ac.state !== 'running') { const p = ac.resume(); if (p) p.catch(() => {}); return p; } } catch { /* egal */ } return null; }
/** Weich ausblenden statt abschneiden. */
function leiser(s, dauer) { if (s.zu) return; s.zu = true; const t = ac.currentTime; try { s.aus.gain.setTargetAtTime(0, t, dauer / 3); s.q.stop(t + dauer * 2); } catch { /* schon aus */ } }
/** v: 0 bis 1, nur noch als leiser Unterschied zwischen kleinen und großen Momenten. */
export function ton(n, v = 1, nach = false) {
  try {
    laden(); const p = puf[n], art = TOENE[n]; if (!p || document.visibilityState === 'hidden') return;
    // Angehalten? Kurz wecken. Dauert das zu lange, fällt der Ton weg, sonst kämen später alle auf einmal.
    if (ac.state !== 'running') { const w = wecken(), von = Date.now(); if (w && !nach) w.then(() => { if (ac.state === 'running' && Date.now() - von < 150) ton(n, v, true); }).catch(() => {}); return; }
    const t = ac.currentTime;
    for (const s of laeuft) { if (s.n === n) { if (t - s.t < 0.045) return; leiser(s, 0.05); } else if (art.gross && (TOENE[s.n].flaeche || t - s.t > 0.25)) leiser(s, 0.09); }
    const q = ac.createBufferSource(), g = ac.createGain(), aus = ac.createGain(), s = { n, q, aus, t }; // aus: eigener Regler fürs Ausblenden, sonst springt die Lautstärke
    q.buffer = p.x; g.gain.setValueAtTime(p.gain * (0.65 + 0.35 * v), t); q.connect(g).connect(aus).connect(raus);
    const lang = p.x.duration - p.ab, ende = Math.min(art.ende || lang, lang); if (art.ende && ende < lang) { g.gain.setValueAtTime(p.gain * (0.65 + 0.35 * v), t + ende * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + ende); }
    q.start(t, p.ab, ende); laeuft.add(s); q.onended = () => laeuft.delete(s);
  } catch { /* ohne Ton spielbar */ }
}
/** Beim Wechsel auf den nächsten Bildschirm: Was schon länger läuft, klingt aus. Frisches (gerade erst angestoßen) bleibt. */
export function ausklingen() { if (!ac) return; const t = ac.currentTime; for (const s of laeuft) if (t - s.t > 0.3) leiser(s, TOENE[s.n].flaeche ? 0.12 : 0.3); }
laden(); for (const e of ['pointerdown', 'pointerup', 'click']) addEventListener(e, () => { laden(); wecken(); }, { passive: true, capture: true }); // Safari zählt erst das Loslassen
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wecken(); });
