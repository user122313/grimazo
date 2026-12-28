// Zwischenstand für den Video-Modus: groß, aus zwei Metern lesbar, zum In-die-Kamera-Halten (Samet, 27.12.2026).
// Drei Looks gebaut, gewählt ist das rote Licht (LOOK). Köpfe: eigene KI-Figuren, je ein freches und ein geschlagenes Gesicht.
/** Gewählter Look: 'karte' (Spielerkarten), 'absturz' (jeder Fehler lässt dich sinken) oder 'licht' (der Letzte groß im roten Licht). */
export const LOOK = 'licht'; // Samets Wahl vom 27.12.2026: „ich finde 3 gut“
export const LOOKS = ['karte', 'absturz', 'licht'];
/** So viele gezeichnete Köpfe gibt es (bilder/koepfe). */
export const KOEPFE = 10;
const el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x !== undefined) e.textContent = x; return e; };

/** Wer liegt hinten? Niemand, solange alle gleich viele Runden verloren haben. (getestet) */
export function hinten(stand) {
  const z = stand.map((x) => x.runden.filter((r) => r === false).length), m = Math.max(...z), l = stand.filter((_, i) => z[i] === m).map((x) => x.n);
  return m && l.length < stand.length ? l : [];
}
/** Ein Satz, der den Stand sagt. offen: wie viele Runden noch kommen. (getestet) */
export function standSatz(stand, offen) {
  const l = hinten(stand), z = stand.map(mal); if (offen === 1 && Math.max(...z) - Math.min(...z) < 2) return 'Letzte Frage. Es kann noch jeden treffen!'; // sie zählt doppelt
  const rest = offen === 1 ? 'Eine Frage noch.' : `Noch ${offen} Fragen.`;
  return `${!l.length ? 'Alles offen.' : l.length === 1 ? `${l[0]} liegt hinten.` : l.length === 2 ? `${l[0]} und ${l[1]} liegen hinten.` : `${l.length} liegen hinten.`} ${rest}`;
}
/** Jeder bekommt einen eigenen Kopf. Wer schon einmal gespielt hat, behält seinen. */
export function verteilen(namen, gemerkt = {}) {
  const weg = new Set(), k = {}; for (const n of namen) { const x = gemerkt[n]; if (Number.isInteger(x) && x >= 1 && x <= KOEPFE && !weg.has(x)) { k[n] = x; weg.add(x); } }
  for (const n of namen) if (!k[n]) { let x = 1; while (weg.has(x)) x++; k[n] = x; weg.add(x); } return k;
}
/** Kopf einer Person. k: { nr, foto }. Ein eigenes Foto gilt für beide Gesichter, beim Verlieren wird es grau. */
export function kopf(k, geschlagen, pfad = (p) => p) {
  const e = el('span', 'kopfb' + (k.foto ? ' echt' : '') + (geschlagen ? ' weh' : '')), i = el('img'); i.alt = ''; i.decoding = 'sync'; i.src = k.foto || pfad(`bilder/koepfe/${k.nr}${geschlagen ? 'b' : 'g'}.webp`); e.append(i); return e;
}
/** Ein Punkt je Runde: Haken = durchgekommen, Kreuz = verloren, leer = kommt noch. Farbe ist nie das einzige Zeichen. */
function punkte(x, runden, doppelt) {
  const felder = doppelt ? runden - 1 : runden, p = el('span', 'pkte' + (felder > 6 ? ' viele' : '')); for (let i = 0; i < felder; i++) { const r = x.runden[i], s = el('i', r === undefined ? 'offen' : r ? 'ja' : 'nein'); if (r !== undefined && (i === x.runden.length - 1 || (i > runden - 3 && x.runden.length === runden))) s.classList.add('neu'); if (doppelt && i === felder - 1) { s.classList.add('doppelt'); s.append(el('small', '', '2×')); } p.append(s); }
  p.setAttribute('role', 'img'); p.setAttribute('aria-label', `${x.runden.filter((r) => r === false).length} von ${runden} Kreuzen`); return p;
}
const mal = (x) => x.runden.filter((r) => r === false).length;

/** stand: [{ n: Name, k: Kopf, runden: [true = durchgekommen, false = verloren] }]. o: { runden, look, pfad, doppelt: letzte Frage als ein breites Feld } */
export function tafel(stand, o) {
  const look = o.look || LOOK, schlecht = hinten(stand), g = el('div', `stand s-${look} n${stand.length}`), kf = (x) => kopf(x.k, schlecht.includes(x.n), o.pfad);
  if (look === 'absturz') {
    // Jeder startet oben. Jede verlorene Runde reißt dich eine Stufe tiefer, ganz unten wartet das Rot.
    g.style.setProperty('--stufen', o.runden);
    stand.forEach((x, i) => { const s = el('div', 'saeule' + (schlecht.includes(x.n) ? ' tief' : '')); s.style.setProperty('--tief', mal(x)); s.style.setProperty('--vor', mal({ runden: x.runden.slice(0, -1) })); s.style.setProperty('--i', i); const f = el('div', 'faellt'); f.append(kf(x), el('b', '', x.n)); s.append(f); g.append(s); });
    g.append(el('div', 'rotmeer')); return g;
  }
  if (look === 'licht') {
    // Der Letzte füllt das Bild. Liegt keiner allein hinten, stehen alle gleich groß da.
    const gross = schlecht.length && schlecht.length < 3 ? schlecht : [], klein = stand.filter((x) => !gross.includes(x.n));
    if (gross.length) { const b = el('div', 'gross g' + gross.length); for (const x of stand.filter((y) => gross.includes(y.n))) { const e = el('div', 'einer'); e.append(kf(x), el('b', x.n.length > 8 ? 'lang' : '', x.n), punkte(x, o.runden, o.doppelt)); b.append(e); } g.append(b); }
    const r = el('div', 'reihe k' + klein.length); for (const x of klein) { const e = el('div', 'einer'); e.append(kf(x), el('b', x.n.length > 8 ? 'lang' : '', x.n), punkte(x, o.runden, o.doppelt)); r.append(e); } g.append(r); return g;
  }
  stand.forEach((x, i) => { const c = el('div', 'karte1 f' + (i % 5) + (schlecht.includes(x.n) ? ' letzter' : '')); c.style.setProperty('--i', i); const oben = el('div', 'bildfeld'); oben.append(el('span', 'nr' + (mal(x) ? '' : ' null'), String(mal(x))), kf(x)); c.append(oben, el('b', x.n.length > 8 ? 'lang' : '', x.n), punkte(x, o.runden, o.doppelt)); g.append(c); });
  return g;
}
