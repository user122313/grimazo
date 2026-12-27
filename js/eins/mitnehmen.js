// Weitersagen (Samet, 26.12.2026): Alle spielen auf einem Handy, danach soll GRIMAZO auf jedem Handy sein. QR-Code, Link und Herausforderung.
// Im Link stehen nur ein Kürzel der Frage und eine Zahl, nie ein Name.
import { el, kn, zeig, bild, figur, rangliste, ton, buzzer } from './kern.js?v=d6a75c4e';
import { zaehl } from '../zaehler.js?v=d6a75c4e';
import { kurz, daneben } from './regeln.js?v=d6a75c4e';
const SEITE = 'https://grimazo.com/';

/** Öffnet das Teilen-Menü vom Handy, sonst wird der Text kopiert. */
async function schicken(k, text, url, was) {
  try { if (navigator.share) { await navigator.share({ text, url }); zaehl('duell', was); return; } } catch (x) { if (x && x.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); k.textContent = 'Kopiert, jetzt einfügen'; zaehl('duell', was); } catch { k.textContent = 'Geht hier nicht'; }
}

/** Die beste Schätzung vom Spiel: { frage, d }. Neues Spiel = wieder leer. */
let beste = null;
export const neueRunde = () => { beste = null; };
export function merkeSchaetzung(F, d) { const wert = d / (F[3] === 'Jahr' ? 100 : Math.max(1, Math.abs(F[2]))); if (!beste || wert <= beste.wert) beste = { frage: F[1], d, wert }; }
export const fordern = (k, frage, d, wer) => schicken(k, `${frage} ${d ? `${wer} ${daneben(d)} daneben. Schafft ihr das besser?` : `${wer === 'Ich lag' ? 'Ich hab' : 'Wir haben'} es genau gewusst. Ihr auch?`}`, `${SEITE}?f=${kurz(frage)}&d=${d}&von=duell`, 'geschickt');

/** QR-Code groß, darunter Link und Herausforderung. */
export function mitnehmen(zurueck) {
  const id = document.body.dataset.spiel || '', b = beste, q = el('div', 'qr'), i = bild('bilder/symbol/qr.png'); i.alt = 'QR-Code zu grimazo.com'; q.append(i); zaehl('mitnehmen', id);
  zeig([el('h1', '', 'Nimm’s mit nach Hause'), q, el('p', '', 'Kamera draufhalten, fertig. Kein Download, kein Konto.')],
    [b ? kn('Freunde herausfordern', 'p', (k) => fordern(k, b.frage, b.d, 'Wir lagen')) : null, kn('Link schicken', b ? '' : 'p', (k) => schicken(k, 'Partyspiele mit einem Handy. Wer verliert, kriegt die Strafe.', `${SEITE}?spiel=${id}&von=link`, 'link'))], { zurueck });
}

/** Jemand hat eine Herausforderung geöffnet. spielen(): Zahl tippen, danach fertig(zahl). richtig: gleich danach das ganze Spiel. */
export function duellStart(D, spielen, heim) {
  zaehl('duell', 'geoeffnet');
  zeig([el('p', '', 'Herausforderung'), el('h1', 'auf', D.karte[1]), el('h2', '', D.d ? `Sie lagen ${daneben(D.d)} daneben.` : 'Sie haben es genau gewusst.')], [kn('Das schaff ich besser', 'p', spielen)], { karte: true, zurueck: heim, bild: 'schaetzen' });
}
export function duellEnde(D, zahl, text, spiel) {
  const d = Math.round(Math.abs(zahl - D.karte[2]) * 100) / 100, gut = d < D.d, gleich = d === D.d, z = (n) => (n ? `${daneben(n)} daneben` : 'genau richtig'), l = [['Du', z(d), '', gut ? 'genau' : gleich ? '' : 'schlecht'], ['Deine Freunde', z(D.d), '', '']];
  zaehl('duell', gut ? 'geschafft' : gleich ? 'gleich' : 'verloren'); buzzer(gut || gleich);
  zeig([figur(gut ? 'geschafft' : gleich ? 'gleichstand' : 'erwischt'), el('h1', 'auf', gut ? 'Du bist besser!' : gleich ? 'Gleich gut!' : 'Verloren!'), el('p', '', text), rangliste(gut || gleich ? l : l.reverse())], [kn('Weiterschicken', '', (k) => fordern(k, D.karte[1], d, 'Ich lag')), kn('Mit Strafen spielen', 'p', spiel)], { zurueck: false, klasse: 'duell' });
  ton(gut || gleich ? 'sieg' : 'verloren2');
}
