// Bausteine für den Modus mit einem Handy: Bildschirm, Knöpfe, Ton, Weitergeben, Strafe, Ende.
import { und, erste, zieher, misch } from './regeln.js?v=4d522b00';
import { merkZieher, merkSpiel, merkStrafe } from './gedaechtnis.js?v=4d522b00';
import { NAMENSTRAFEN } from './inhalt.js?v=4d522b00';
import { MEHR } from '../mehr.js?v=4d522b00';
import { confetti, clearConfetti, buzz } from '../fx.js?v=4d522b00';
import { ton, ausklingen } from './klang.js?v=4d522b00';
import { zaehl, vorbei, wieder } from '../zaehler.js?v=4d522b00';
import { teiler } from './teilen.js?v=4d522b00';
import { mitnehmen } from './mitnehmen.js?v=4d522b00';

/** Ein neuer Bildschirm nimmt kurz keinen Tipp an, sonst löst ein Doppeltipp schon den nächsten Knopf aus. */
const SPERRE = 400; let seit = 0;
export const B = document.getElementById('b');
export const el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x !== undefined) e.textContent = x; return e; };
export const kn = (x, k, f) => { const b = el('button', k, x); b.type = 'button'; b.onclick = () => { if (Date.now() - seit < SPERRE) return; ton('tipp', 0.5); f(b); }; return b; };
export const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const bild = (pfad) => { const i = el('img'); i.src = window.DATEN ? window.DATEN[pfad] : pfad; i.alt = ''; i.decoding = 'sync'; return i; };
export const spielbild = (n) => bild(`bilder/eins/${n}.webp`);
export const figur = (n) => { const f = el('div', 'bild f-' + n); f.append(spielbild(n)); return f; };
export const szene = (n) => { const f = el('div', 'bild'); f.append(bild(`bilder/eins/${n}.webp`)); return f; };

export { ton };
let uhren = [];
export const spaeter = (f, ms) => { const t = setTimeout(f, ms); uhren.push(() => clearTimeout(t)); };
/** Herzschlag mit Bild im selben Moment. Läuft nach der Uhr und driftet nicht wie ein setInterval. */
export function schlaege(ms) {
  const t0 = Date.now(); let n = 0; const los = () => {
    ton('herz', 0.9); if (!ruhig()) for (const e of document.querySelectorAll('.heiss')) e.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.075)', offset: 0.1 }, { transform: 'scale(1)', offset: 0.28 }, { transform: 'scale(1.035)', offset: 0.42 }, { transform: 'scale(1)' }], { duration: ms * 0.95, easing: 'ease-out' });
    n++; spaeter(los, Math.max(0, t0 + n * ms - Date.now())); }; los();
}
export const takt = (f, ms) => { const t = setInterval(f, ms); uhren.push(() => clearInterval(t)); };
/** Beim Verlassen eines Bildschirms aufräumen (Elfmeter-Bühne). */
export const beimGehen = (f) => uhren.push(f);

/** Wucht: Der Bildschirm bebt kurz, eine Farbe flutet einmal durch. Nur ein Aufleuchten, nie Flackern. art: 'rot', 'hell' oder 'spiel'. */
export function wumm(art = 'spiel') {
  if (ruhig()) return; const D = document.body; B.classList.remove('beben'); D.classList.remove('flut'); void B.offsetWidth; D.dataset.flut = art; B.classList.add('beben'); D.classList.add('flut');
}
/** Herzschlag im Licht: Sekunden pro Schlag. */
export const puls = (s) => document.body.style.setProperty('--takt', s + 's');
let heim = () => {}; export const setHeim = (f) => { heim = f; };
export const nachHause = () => heim();
/** Name vom Spiel, für das Bild zum Teilen. */
export let spielName = ''; export const setSpielName = (n) => { spielName = n; };
export const teilen = (o) => ['Teilen', teiler({ id: document.body.dataset.spiel || '', ...o })];
/** o.karte = Inhalt sitzt in einer Karte, erste Zeile ist das Schild. o.bild = Spielbild oben beim Einstellen. Im Spiel ist der ganze Bildschirm in der Spielfarbe, außer bei Spannung (nacht) und mit großem Bild. */
/** Ein Bildschirm: Kopf, Mitte, Knöpfe unten. zurueck: false = kein Knopf, Funktion = „Zurück“, sonst „Schluss“ mit Nachfrage. */
let erster = true;
export function zeig(mitte, unten = [], o = {}) {
  uhren.forEach((f) => f()); uhren = []; clearConfetti(); ausklingen(); seit = erster ? 0 : Date.now(); erster = false; // direkt nach dem Öffnen zählt schon der erste Tipp
  document.body.classList.toggle('nacht', !!o.nacht); B.className = o.klasse || ''; document.body.classList.remove('eile', 'flut'); puls(1); document.body.classList.toggle('bunt', !!document.body.dataset.spiel && !o.nacht && !o.ohneKopf && typeof o.zurueck !== 'function' && !mitte.some((x) => x && /\b(bild|gesichter)\b/.test(x.className))); B.replaceChildren();
  if (!o.ohneKopf) {
    const k = el('div', 'kopf' + (o.titel ? ' titel' : '')); if (!o.titel) k.append(el('span', 'logo', 'GRIMAZO')); // Spielblatt: Zurück, Name, Regeln

    if (typeof o.zurueck === 'function') k.append(kn('Zurück', 'leise', o.zurueck), o.titel ? el('h1', '', o.titel) : '');
    else if (o.zurueck !== false) k.append(kn('Schluss', 'leise', (b) => { if (b.dataset.sicher) return heim(); b.dataset.sicher = '1'; b.textContent = 'Wirklich aufhören?'; spaeter(() => { delete b.dataset.sicher; b.textContent = 'Schluss'; }, 2500); }));
    if (o.hilfe) k.append(o.hilfe);
    if (o.rechts) k.append(kn(o.rechts[0], 'leise', o.rechts[1]));
    B.append(k);
  }
  if (o.bild) { const k = el('div', 'kopfbild'); k.append(spielbild(o.bild)); if (o.titel) B.append(k); else B.prepend(k); }
  const m = el('div', 'mitte'); if (o.karte) { const k = el('div', 'fkarte'); k.append(...mitte.filter(Boolean)); m.append(k); } else m.append(...mitte.filter(Boolean)); B.append(m, ...unten.filter(Boolean)); m.scrollTop = 0;
  if (m.querySelector('.f-strafe,.f-erwischt')) wumm('rot'); else if (m.querySelector('.f-sieger,.f-geschafft')) wumm('hell');
  return m;
}
/** Vibration nach dem Ergebnis. */
export const buzzer = (gut) => buzz(gut ? [60, 40, 180] : [240, 80, 240]);
/** Ein Kasten mit Überschrift und einem Satz. */
export const kasten = (titel, text) => { const s = el('div', 'strafe'); s.append(el('b', '', titel), document.createTextNode(text)); return s; };

export const fertigText = (i, n) => `${i} von ${n} ${i === 1 ? 'ist' : 'sind'} fertig`;
/** „Gib das Handy an …“: sieht für alle gleich aus. */
export function gib(name, fertig, weiter, team, weg = 'Alle anderen schauen weg.') {
  zeig([el('p', '', fertig), el('h1', '', `Gib das Handy an ${name}`), el('p', '', weg)], [kn(team ? 'Wir sind bereit' : `Ich bin ${name}`, 'p', weiter)], { klasse: 'gib' });
}
/** Jeder tippt geheim eine von mehreren Antworten. fertig({ Name: Index }). */
export function geheimRunde(namen, titel, antworten, fertig, klasse = 'namen') {
  const st = {}, dran = (i) => {
    if (i >= namen.length) return fertig(st);
    const n = namen[i];
    gib(n, i ? fertigText(i, namen.length) : 'Jeder wählt geheim', () => {
      const g = el('div', klasse), ok = kn('Fertig', 'p', () => { ton('swoosh', 0.6); dran(i + 1); }); ok.disabled = true;
      antworten.forEach((a, w) => g.append(kn(a, 'ch wahl' + (a.split(/[\s-]/).some((x) => x.length > 12) ? ' lang' : ''), (b) => { st[n] = w; for (const x of g.children) x.classList.toggle('an', x === b); ok.disabled = false; })));
      zeig([el('p', '', `Nur für ${n}`), el('h2', '', titel), g], [ok]);
    });
  }; dran(0);
}
const neu = (e) => { e.classList.remove('knall'); void e.offsetWidth; e.classList.add('knall'); };
/** Drei, zwei, eins, Jetzt! */
export function aufNull(text, weiter, danach = 2) {
  let n = 3; const z = el('div', 'zahl auf', '3'); zeig([el('h1', '', text), z], [], { nacht: true }); ton('herz');
  takt(() => { n--; if (n > 0) { z.textContent = n; ton('herz'); neu(z); } else if (n === 0) { z.textContent = 'Jetzt!'; ton('richtig'); buzz(200); neu(z); wumm('hell'); } else if (n === -danach) weiter(); }, 1000);
}
/** Einen Namen antippen. */
export function werWar(titel, namen, weiter, extra = []) { const g = el('div', 'namen'); for (const n of namen) g.append(kn(n, '', () => weiter(n))); zeig([el('h1', '', titel), g], extra); }
/** Mehrere Namen antippen. */
export function werAlles(titel, hinweis, namen, max, weiter, extra) {
  const an = new Set(), g = el('div', 'namen'), w = kn('Fertig', 'p', () => weiter([...an]));
  const mal = () => { g.replaceChildren(...namen.map((n) => { const b = kn(n, 'ch' + (an.has(n) ? ' an' : ''), () => { if (an.has(n)) an.delete(n); else an.add(n); mal(); }); b.setAttribute('aria-pressed', an.has(n)); return b; })); w.disabled = !an.size || an.size > max; };
  zeig([el('h1', '', titel), g, el('p', '', hinweis)], [extra, w]); mal();
}
/** Balken-Uhr mit Zahl. fertig() bei null. */
export function uhr(ms, fertig, ab = 10) {
  const kiste = el('div', 'uhrbox'), z = el('h2', '', String(ms / 1000)), u = el('div', 'uhr'), i = el('i'), ende = Date.now() + ms; u.append(i); kiste.append(z, u); let alt = ms / 1000;
  return { kiste, los() { takt(() => { const l = Math.max(0, ende - Date.now()), s = Math.ceil(l / 1000); i.style.transform = `scaleX(${l / ms})`; if (s !== alt) { alt = s; z.textContent = s; if (s <= ab && s > 0) { ton('herz', 0.8); z.className = 'eng'; if (s <= 5) document.body.classList.add('eile'); } } if (!l) fertig(); }, 100); } };
}
/** Zwei Teams, antippen wechselt. */
export const TEAM = { a: 'Team Rot', b: 'Team Blau' };
export function zweiTeams(namen, min, weiter) {
  let T; const neu = () => { const l = misch(namen), h = Math.ceil(l.length / 2); T = { a: l.slice(0, h), b: l.slice(h) }; mal(); };
  const box = (t) => { const d = el('div', 'team ' + t), g = el('div', 'namen'); g.append(...T[t].map((n) => kn(n, t === 'a' ? 'p' : 'l', () => { const u = t === 'a' ? 'b' : 'a'; T[t] = T[t].filter((x) => x !== n); T[u].push(n); mal(); }))); d.append(el('h2', '', TEAM[t]), g); return d; };
  const mal = () => { const ok = T.a.length >= min && T.b.length >= min, w = kn('Teams passen', 'p', () => weiter(T)); w.disabled = !ok; zeig([el('h1', '', 'Zwei Teams'), box('a'), box('b'), el('p', '', ok ? 'Name antippen: wechselt das Team.' : `Jedes Team braucht mindestens ${min === 1 ? 'einen' : 'zwei'}.`)], [kn('Neu mischen', '', neu), w]); };
  neu();
}

// ---------- Strafen ----------
const ziehName = merkZieher('strafen'), ziehEigen = zieher();
export const satz = (s, best) => s[1].replace(/\{best\}/g, best);
/** Einstellung der Runde: stufe 'locker', 'mix' oder 'krass', dazu eigene Strafen. Bleibt nur auf diesem Handy. */
export function strafen() {
  try { const d = JSON.parse(localStorage.getItem('grimazo-strafen') || '{}'); return { stufe: ['locker', 'krass'].includes(d.stufe) ? d.stufe : 'mix', eigene: (Array.isArray(d.eigene) ? d.eigene : []).filter((x) => typeof x === 'string' && x.trim()).slice(0, 20) }; } catch { return { stufe: 'mix', eigene: [] }; }
}
export const setStrafen = (s) => { try { localStorage.setItem('grimazo-strafen', JSON.stringify(s)); } catch { /* dann gilt es nur jetzt nicht */ } };
const T = MEHR.strafen || {}, aus = (...k) => k.flatMap((x) => (T[x] ? T[x].l : []));
/** Jede Strafe mit Namen, einmal: für die Sammlung. */
export const STRAFENLISTE = [...new Map([...NAMENSTRAFEN, ...Object.entries({ koerper: 'sport', kopf: 'schule', regel: 'wort', diener: 'alltag', mut: 'verrueckt', extrem: 'feuer' }).flatMap(([k, b]) => aus(k).map((s) => [s[0], s[1], s[2] || b]))].map((s) => [s[0], s])).values()];
const NAMEN = { locker: aus('koerper', 'kopf', 'regel'), mix: [...NAMENSTRAFEN, ...aus('koerper', 'kopf', 'regel', 'diener', 'mut', 'extrem')], krass: [...NAMENSTRAFEN, ...aus('extrem', 'diener', 'mut')] };
/** Die Strafe steht sofort da, mit eigenem Bild. Der schwarze Moment davor ist raus (Samet, 26.12.2026: „Strafen-Moment: nein“). */
export function strafeZeigen(name, bildname, karte, knopf) { zeig([figur(bildname), el('h1', 'auf', name), karte], [knopf], { zurueck: false, klasse: 'strafzeit' }); ton('impact', 0.8); buzz([120, 60, 240]); }
/** Die Runde sucht eine von drei Strafen aus. o: { verl, best, team, knopf, weiter } */
export function strafwahl(o) {
  // Video-Modus: o.nimm(Strafe) sucht sie schon vor dem Spiel aus, o.nur sind die Strafen, die man vor der Kamera sieht.
  const S = strafen(), v = o.nimm ? 'den Letzten' : und(o.verl), best = (o.best || []).filter((n) => !o.verl.includes(n)), einer = o.nimm ? 'Der Sieger' : best.length ? misch(best)[0] : 'Einer aus der Runde', film = o.nur ? STRAFENLISTE.filter((s) => o.nur.includes(s[0])) : null, sanft = film && film.filter((s) => NAMEN[S.stufe].some((x) => x[0] === s[0])), liste = film ? (sanft.length > 5 ? sanft : film) : NAMEN[S.stufe].filter((s) => best.length || !/\{best\}/.test(s[1]) || NAMENSTRAFEN.includes(s)), g = el('div', 'arten'), drei = [];
  if (S.eigene.length) drei.push(['Eure Strafe', ziehEigen({ [S.eigene.join()]: S.eigene }).karte]);
  while (drei.length < 3) { const s = ziehName({ [film ? 'film' : S.stufe + (best.length ? '' : 'ohnebest')]: liste }).karte; if (!drei.includes(s)) drei.push(s); }
  let geschafft = ''; const mach = (s, bildname) => { if (o.nimm) return o.nimm([s[0], s[1], bildname]); const k = kasten(v, satz(s, einer)); if (o.team) k.append(el('p', '', 'Das andere Team sucht aus, wer sie macht.')); strafeZeigen(s[0], bildname, k, kn(o.knopf, 'p', () => { if (geschafft) merkStrafe(geschafft); o.weiter(); })); };
  for (const s of drei) { const b = kn('', 'art', () => { if (s[0] !== 'Eure Strafe') geschafft = s[0]; zaehl('strafe', s[0] === 'Eure Strafe' ? 'eigene' : s[0]); mach(s, s[2] || 'strafe'); }); b.append(el('b', '', s[0]), el('small', '', satz(s, einer))); g.append(b); }
  zeig([el('p', '', o.nimm ? 'Zuerst die Strafe' : 'Die Runde sucht aus'), el('h1', 'auf', o.nimm ? 'Worum spielt ihr?' : `Strafe für ${v}`), g], [kn('Wir denken uns selbst eine aus', '', () => { if (o.selbst) return o.selbst(); zaehl('strafe', 'selbst ausgedacht'); mach(['Eure eigene Strafe', 'Einigt euch laut. Nichts, was wehtut, und keiner muss etwas posten.'], 'strafe'); }), o.nimm ? zweiKnoepfe(kn('Drei andere', 'leise', () => strafwahl(o)), kn('Alle ansehen', 'leise', () => alleStrafen(film, einer, mach, () => strafwahl(o)))) : kn('Drei andere', 'leise', () => strafwahl(o))], { zurueck: o.nimm ? undefined : false }); ton('bass', 0.7);
}
const zweiKnoepfe = (...l) => { const z = el('div', 'zeile'); z.append(...l); return z; };
/** Video-Modus: alle Strafen, die man vor der Kamera sieht, zum Durchscrollen. So findet man die für die geplante Folge. */
function alleStrafen(l, einer, mach, zurueck) { const g = el('div', 'arten alle'); for (const s of l) { const b = kn('', 'art', () => { zaehl('strafe', s[0]); mach(s, s[2] || 'strafe'); }); b.append(el('b', '', s[0]), el('small', '', satz(s, einer))); g.append(b); } zeig([el('h1', '', 'Alle Strafen fürs Video'), g], [], { zurueck, klasse: 'film liste' }); }
/** Video-Modus: Die Strafe steht seit dem Anfang fest, jetzt trifft sie einen. */
export function strafeMachen(s, n, best, weiter, gesicht) { const b = best.filter((x) => x !== n); const karte = kasten(n, satz(s, b.length ? misch(b)[0] : 'Einer aus der Runde')); if (gesicht) { karte.classList.add('mitkopf'); karte.prepend(gesicht); } strafeZeigen(s[0], s[2], karte, kn('Zum Endstand', 'p', () => { if (STRAFENLISTE.some((x) => x[0] === s[0])) merkStrafe(s[0]); weiter(); })); }

// ---------- Eine Strafe pro Spiel, ganz am Schluss (Samet, 27.12.2026) ----------
// Während des Spiels zählt nur, wer eine Runde verliert. „Ganz am Schluss sollte der, der am meisten verloren hat, die Strafe bekommen. Und das bei jedem Spiel.“
export const malVerloren = (n) => (n ? `${n}-mal verloren` : 'nie verloren');
/** Zeile unten am Beginn jeder Runde: Wer liegt gerade hinten? So bleibt die Strafe bis zum Schluss spannend. */
export function lage(punkte, nr, runden) {
  const m = Math.max(...Object.values(punkte)), l = Object.keys(punkte).filter((n) => punkte[n] === m);
  return el('p', 'mittig', runden === 1 ? 'Nur eine Runde. Wer sie verliert, kriegt die Strafe.' : nr === 1 || !m ? 'Die Strafe kommt am Ende: für den mit den meisten verlorenen Runden.' : `${nr >= runden ? 'Letzte Runde! ' : ''}${l.length > 3 ? `${l.length} Leute liegen` : `${und(l)} ${l.length > 1 ? 'liegen' : 'liegt'}`} hinten: ${malVerloren(m)}.`);
}
export const rundenKnopf = (letzteRunde) => (letzteRunde ? 'Wer kriegt die Strafe?' : 'Nächste Runde');
export const verliert = (l) => `${und(l)} ${l.length > 1 ? 'verlieren' : 'verliert'} die Runde`;
/** Jemand hat die Runde verloren. Keine Strafe, nur ein Strich mehr. */
export function rundeVerloren(l, letzteRunde, weiter) { ton('verloren2'); buzzer(false); zeig([figur('erwischt'), el('h1', 'auf', verliert(l) + '!')], [kn(rundenKnopf(letzteRunde), 'p', weiter)], { zurueck: false }); }
/** Gleich viele verlorene Runden: Das Los trifft einen. Wen, steht vorher fest, die Namen laufen nur durch. */
export function losen(l, weiter) {
  const s = misch(l)[0], h = el('h1', 'rolle', ruhig() ? s : ''), k = kn('Zur Strafe', 'p', () => weiter(s)); zeig([el('p', '', 'Gleichstand. Einen trifft es.'), h], [k], { nacht: true, zurueck: false }); if (ruhig()) return; k.disabled = true; let i = 0;
  const los = () => { if (i < 13) { h.textContent = l[i % l.length]; ton('klick'); return spaeter(los, 70 + i++ ** 2 * 2.4); } h.textContent = '…'; spaeter(() => { h.textContent = s; h.classList.add('knall'); ton('impact', 0.8); buzzer(false); wumm('rot'); k.disabled = false; }, 800); }; los();
}

// ---------- Rangliste und Ende ----------
/** zeilen: [Name, Zahl, Zusatz, Klasse] */
export function rangliste(zeilen, takten) {
  const g = el('div', 'rang' + (zeilen.length > 5 ? ' viel' : ''));
  zeilen.forEach(([n, z, zusatz, k], i) => { const r = el('div', 'r ' + (k || '')); r.append(el('b', '', n), el('span', '', z), el('small', '', zusatz || '')); if (takten) r.style.animationDelay = i * takten + 's'; g.append(r); });
  return g;
}
/** Bester zuerst. Vor dem Letzten bleibt es kurz still, dann knallt er rein. Der Knopf wartet so lange. */
export function rangAuftritt(g, pech) {
  const n = g.children.length, halt = pech && !ruhig() ? 1200 : 0, wann = (i) => (ruhig() ? 0 : i * 350 + (i === n - 1 ? halt : 0)), knopf = document.querySelector('#b>button.p');
  [...g.children].forEach((e, i) => { e.style.animationDelay = wann(i) / 1000 + 's'; spaeter(() => { const letzter = i === n - 1 && pech; ton(letzter ? 'verloren2' : 'hoch', 0.7); if (letzter) { ton('impact', 0.8); wumm('rot'); } }, wann(i) + 80); });
  if (pech) { g.lastChild.classList.add('kracht'); spaeter(() => { ton('herz'); puls(0.7); }, wann(n - 2) + 500); }
  knopf.disabled = true; spaeter(() => { knopf.disabled = false; }, wann(n - 1) + 350);
}
/** Platz 1 bis 3 mit Medaille, danach nur die Zahl. */
export const medaille = (i) => { const e = el('i', 'medaille'); if (i < 4) e.append(bild(`bilder/symbole/medaille${i}.webp`)); e.append(el('span', '', String(i))); return e; };
export const strafText = (n) => (n === 1 ? '1 Strafe' : n + ' Strafen'), punktText = (n) => (n === 1 ? '1 Punkt' : n + ' Punkte');
const beurteilt = new Set();
/** „Wie war’s?“: ein Tipp, freiwillig. Jedes Spiel fragt nur einmal, solange die Seite offen ist. */
function urteil() {
  const id = document.body.dataset.spiel || ''; if (!id || beurteilt.has(id)) return null; const r = el('div', 'urteil');
  r.append(el('p', '', 'Wie war’s?'), ...['Super', 'Geht so', 'Nicht meins'].map((x, i) => kn(x, '', () => { beurteilt.add(id); zaehl('bewertung', id, i); r.replaceChildren(el('p', '', 'Danke, das hilft uns.')); }))); return r;
}
/** Knöpfe am Ende von jedem Spiel. nochmalZeigen: malt denselben Endstand wieder, wenn man vom QR-Code zurückkommt. */
export function schlussKnoepfe(nochmal, nochmalZeigen) { const z = el('div', 'zeile schluss'); z.append(kn('Anderes Spiel', '', nachHause), kn('Für dein Handy', '', () => mitnehmen(nochmalZeigen))); return [urteil(), nochmal, z]; }
/** Endstand. viel = viele sind schlecht (verlorene Runden). o: { zusatz: { Name: wie oft genau richtig }, text: Zahl → Wort, verl: wer die Strafe hatte, gesichter: (Namen, geschlagen) → Köpfe statt Spielbild } */
export function endstand(punkte, viel, nochmal, o = {}) {
  vorbei(true);
  const zu = o.zusatz || {}, text = o.text, s = erste(punkte, viel), z = Math.max(...s.map((n) => zu[n] || 0)), b = s.filter((n) => (zu[n] || 0) === z), gleich = b.length === Object.keys(punkte).length;
  const v = o.verl ? [o.verl] : [], arm = v.length && (gleich || b.length > 3); // acht Sieger sind kein Ende, ein Verlierer schon
  const l = Object.keys(punkte).sort((x, y) => (viel ? punkte[x] - punkte[y] : punkte[y] - punkte[x]) || (zu[y] || 0) - (zu[x] || 0));
  // Geteilt wird der, der die Strafe hatte. Bei Punkten steht der Sieger vorne.
  const lustig = v.length && (viel || arm), hoch = [...v, ...l.slice().reverse().filter((n) => !v.includes(n))];
  const karte = lustig ? { titel: `${v[0]} hat verloren!`, bildname: 'erwischt', liste: hoch.map((n) => [n, text(punkte[n])]), rot: 1 } : { titel: gleich ? 'Unentschieden!' : b.length > 3 ? `${b.length} gewinnen!` : `${und(b)} ${b.length > 1 ? 'gewinnen' : 'gewinnt'}!`, bildname: gleich ? 'gleichstand' : 'sieger', liste: l.map((n) => [n, text(punkte[n])]) };
  zeig([o.gesichter && !(gleich && !arm) ? o.gesichter(arm ? v : b.slice(0, 3), !!arm) : figur(arm ? 'erwischt' : gleich ? 'gleichstand' : 'sieger'), el('h1', 'auf', arm ? `${v[0]} hat verloren!` : gleich ? 'Unentschieden!' : b.length > 3 ? `${b.length} gewinnen!` : `${und(b)} ${b.length > 1 ? 'gewinnen' : 'gewinnt'}!`), rangliste(l.map((n) => [n, text(punkte[n]), zu[n] ? `${zu[n]}-mal genau richtig` : ''])), o.gefilmt && l.length < (innerHeight < 700 ? 4 : 5) ? el('p', '', 'Gefilmt? Schreib #RichtigOderStrafe dazu, dann finden wir euch.') : null], schlussKnoepfe(kn('Nochmal', 'p', () => { wieder(); nochmal(); }), () => endstand(punkte, viel, nochmal, { ...o, still: true })), { zurueck: false, rechts: teilen(karte) });
  if (o.still) return; merkSpiel({ spiel: document.body.dataset.spiel || '', strafen: Object.fromEntries(Object.keys(punkte).map((n) => [n, v.includes(n) ? 1 : 0])), sieger: gleich || b.length > 3 ? [] : b }); ton('sieg'); if (!gleich) { confetti({ count: 50, x: 0.1, y: 0.4 }); confetti({ count: 50, x: 0.9, y: 0.4 }); }
}
/** Schluss von jedem Spiel: Rangliste, der Letzte knallt rein, er kriegt die Strafe, dann kommt der Endstand. o: { text, team, zusatz } */
export function abrechnung(punkte, viel, nochmal, o = {}) {
  const w = Object.values(punkte), tief = viel ? Math.max(...w) : Math.min(...w), text = o.text || (viel ? malVerloren : punktText), ende = (verl) => endstand(punkte, viel, nochmal, { text, zusatz: o.zusatz, verl });
  if (viel && !tief) return ende(''); // keiner hat je verloren
  const hinten = Object.keys(punkte).filter((n) => punkte[n] === tief), einer = hinten.length === 1, l = Object.keys(punkte).sort((x, y) => (viel ? punkte[x] - punkte[y] : punkte[y] - punkte[x])), g = rangliste(l.map((n) => [n, text(punkte[n]), '', hinten.includes(n) ? 'schlecht' : '']), 0.35);
  const wahl = (n) => strafwahl({ verl: [n], best: erste(punkte, viel), team: o.team, knopf: 'Zum Endstand', weiter: () => ende(n) });
  zeig([el('p', '', 'Wer kriegt die Strafe?'), g], [kn(einer ? 'Zur Strafe' : 'Das Los entscheidet', 'p', () => (einer ? wahl(hinten[0]) : losen(hinten, wahl)))], { nacht: true, zurueck: false }); rangAuftritt(g, einer);
}
