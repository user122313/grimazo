// Bewegung bei allem: Antippen macht Licht, Bildschirme gehen weich raus und der nächste kommt herein.
// Nur Anzeige. Ohne Effekte oder mit „Bewegung reduzieren“ wechselt alles sofort.

import { fxOn } from './fx.js?v=7b364ddc';
import { autoAnimate } from './lib-auto-animate.js?v=7b364ddc';

const RAUS_MS = 160;
let tipp = null;

/** Wo zuletzt getippt wurde (für Lichter, die vom Finger losfliegen). Ohne frischen Tipp: Mitte unten. */
export function letzterTipp() {
  return tipp && performance.now() - tipp.t < 1500 ? [tipp.x, tipp.y] : [window.innerWidth / 2, window.innerHeight * 0.8];
}

/** Alter Bildschirm geht, neuer kommt. Der alte ist schon versteckt (hidden), er wird nur noch kurz gezeigt. */
export function wechsel(alt, zurueck = false) {
  document.body.classList.toggle('zurueck', !!zurueck);
  if (!alt || !fxOn() || document.hidden) return;
  alt.classList.add('geht');
  alt.inert = true;
  clearTimeout(alt.gehtTimer);
  alt.gehtTimer = setTimeout(() => bleibt(alt), RAUS_MS);
}
/** Räumt den Ausgang auf, auch wenn der Bildschirm sofort wieder gebraucht wird. */
export function bleibt(el) {
  if (!el.classList.contains('geht')) return;
  clearTimeout(el.gehtTimer);
  el.classList.remove('geht');
  el.inert = false;
}

/** Was in dieser Liste dazukommt, geht oder den Platz wechselt, bewegt sich dorthin (AutoAnimate). */
export function belebe(el) {
  if (el.belebt || !fxOn()) return;
  el.belebt = true;
  autoAnimate(el, { duration: 320, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
}

/**
 * Baut eine Liste um, ohne alles neu zu machen: Wer schon da ist, behält sein Element, damit nur Neues hereinkommt.
 * eintraege: Daten, schluessel(e): eindeutiger Text, fuellen(li, e): Inhalt setzen.
 */
export function liste(ul, eintraege, schluessel, fuellen) {
  belebe(ul);
  const da = ul.eintraege || (ul.eintraege = new Map());
  const jetzt = new Set();
  let davor = null;
  for (const e of eintraege) {
    const k = schluessel(e);
    if (jetzt.has(k)) continue;
    jetzt.add(k);
    let li = da.get(k);
    if (!li) { li = document.createElement('li'); da.set(k, li); }
    fuellen(li, e);
    const falsch = davor && li.parentNode === ul && (davor.compareDocumentPosition(li) & Node.DOCUMENT_POSITION_PRECEDING);
    if (li.parentNode !== ul || falsch) ul.insertBefore(li, davor ? davor.nextSibling : ul.firstChild);
    davor = li;
  }
  for (const [k, li] of da) if (!jetzt.has(k)) { li.remove(); da.delete(k); }
}

/** Ein Lichtpunkt genau unter dem Finger. */
function licht(x, y) {
  const s = document.createElement('span');
  s.className = 'licht-tipp';
  s.setAttribute('aria-hidden', 'true');
  s.style.left = x + 'px';
  s.style.top = y + 'px';
  document.body.appendChild(s);
  setTimeout(() => s.remove(), 600);
}

document.addEventListener('pointerdown', (e) => {
  const ziel = e.target instanceof Element && e.target.closest('button, a.btn, .haken, summary');
  if (!ziel || ziel.disabled) return;
  tipp = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (fxOn()) licht(e.clientX, e.clientY);
}, { passive: true, capture: true });
document.addEventListener('touchstart', () => {}, { passive: true }); // erst damit zeigt Safari am iPhone den gedrückten Knopf
