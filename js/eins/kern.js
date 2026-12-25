// Bausteine für den Modus mit einem Handy: Bildschirm, Knöpfe, Ton, Weitergeben, Strafe, Ende.
import { und, letzte, erste, brauchtRunde, zieher, misch } from './regeln.js?v=d3826eec';
import { NAMENSTRAFEN } from './inhalt.js?v=d3826eec';
import { STRAFEN_STUFEN, STRAFEN_BESTE } from '../game.js?v=d3826eec';
import { confetti, clearConfetti, buzz } from '../fx.js?v=d3826eec';

/** Ein neuer Bildschirm nimmt kurz keinen Tipp an, sonst löst ein Doppeltipp schon den nächsten Knopf aus. */
const SPERRE = 400; let seit = 0;
export const B = document.getElementById('b');
export const el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x !== undefined) e.textContent = x; return e; };
export const kn = (x, k, f) => { const b = el('button', k, x); b.type = 'button'; b.onclick = () => { if (Date.now() - seit < SPERRE) return; ton('tipp', 0.5); f(b); }; return b; };
export const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const bild = (pfad) => { const i = el('img'); i.src = window.DATEN ? window.DATEN[pfad] : pfad; i.alt = ''; i.decoding = 'async'; return i; };
export const spielbild = (n) => bild(`bilder/eins/${n}.webp`);
export const figur = (n) => { const f = el('div', 'bild f-' + n); f.append(spielbild(n)); return f; };
export const szene = (n) => { const f = el('div', 'bild'); f.append(bild(`bilder/eins/${n}.webp`)); return f; };

const TOENE = ['tipp', 'auf', 'hoch', 'tief', 'herz', 'swoosh', 'impact', 'tick', 'verloren2', 'puls', 'schock', 'bass', 'richtig', 'sieg'];
let ac = null; const puf = {};
export function ton(n, v = 1) {
  try {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); for (const k of TOENE) fetch(`sfx/${k}.mp3`).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b, (x) => { puf[k] = x; }, () => {})).catch(() => {}); }
    if (ac.state !== 'running') ac.resume();
    if (!puf[n]) return;
    const q = ac.createBufferSource(), g = ac.createGain(); q.buffer = puf[n]; g.gain.value = v; q.connect(g).connect(ac.destination); q.start();
  } catch { /* ohne Ton spielbar */ }
}
let uhren = [];
export const spaeter = (f, ms) => { const t = setTimeout(f, ms); uhren.push(() => clearTimeout(t)); };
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
/** o.karte = Inhalt sitzt in einer Karte, erste Zeile ist das Schild. o.bild = Spielbild oben beim Einstellen. Im Spiel ist der ganze Bildschirm in der Spielfarbe, außer bei Spannung (nacht) und mit großem Bild. */
/** Ein Bildschirm: Kopf, Mitte, Knöpfe unten. zurueck: false = kein Knopf, Funktion = „Zurück“, sonst „Schluss“ mit Nachfrage. */
let erster = true;
export function zeig(mitte, unten = [], o = {}) {
  uhren.forEach((f) => f()); uhren = []; clearConfetti(); seit = erster ? 0 : Date.now(); erster = false; // direkt nach dem Öffnen zählt schon der erste Tipp
  document.body.classList.toggle('nacht', !!o.nacht); B.className = o.klasse || ''; document.body.classList.remove('eile', 'flut'); puls(1); document.body.classList.toggle('bunt', !!document.body.dataset.spiel && !o.nacht && !o.ohneKopf && typeof o.zurueck !== 'function' && !mitte.some((x) => x && /\bbild\b/.test(x.className))); B.replaceChildren();
  if (!o.ohneKopf) {
    const k = el('div', 'kopf'); k.append(el('span', 'logo', 'GRIMAZO'));
    if (typeof o.zurueck === 'function') k.append(kn('Zurück', 'leise', o.zurueck));
    else if (o.zurueck !== false) k.append(kn('Schluss', 'leise', (b) => { if (b.dataset.sicher) return heim(); b.dataset.sicher = '1'; b.textContent = 'Wirklich aufhören?'; spaeter(() => { delete b.dataset.sicher; b.textContent = 'Schluss'; }, 2500); }));
    if (o.rechts) k.append(kn(o.rechts[0], 'leise', o.rechts[1]));
    B.append(k);
  }
  if (o.bild) { const k = el('div', 'kopfbild'); k.append(spielbild(o.bild)); B.prepend(k); }
  const m = el('div', 'mitte'); if (o.karte) { const k = el('div', 'fkarte'); k.append(...mitte.filter(Boolean)); m.append(k); } else m.append(...mitte.filter(Boolean)); B.append(m, ...unten.filter(Boolean)); m.scrollTop = 0;
  if (m.querySelector('.f-strafe,.f-erwischt')) wumm('rot'); else if (m.querySelector('.f-sieger,.f-geschafft')) wumm('hell');
  return m;
}
/** Vibration nach dem Ergebnis. */
export const buzzer = (gut) => buzz(gut ? [60, 40, 180] : [240, 80, 240]);
export const kasten = (titel, text) => { const s = el('div', 'strafe'); s.append(el('b', '', titel), document.createTextNode(text)); return s; };

export const fertigText = (i, n) => `${i} von ${n} ${i === 1 ? 'ist' : 'sind'} fertig`;
/** „Gib das Handy an …“: sieht für alle gleich aus. */
export function gib(name, fertig, weiter, team) {
  zeig([el('p', '', fertig), el('h1', '', `Gib das Handy an ${name}`), el('p', '', 'Alle anderen schauen weg.')], [kn(team ? 'Wir sind bereit' : `Ich bin ${name}`, 'p', weiter)], { klasse: 'gib' });
}
/** Jeder tippt geheim eine von mehreren Antworten. fertig({ Name: Index }). */
export function geheimRunde(namen, titel, antworten, fertig, klasse = 'namen') {
  const st = {}, dran = (i) => {
    if (i >= namen.length) return fertig(st);
    const n = namen[i];
    gib(n, i ? fertigText(i, namen.length) : 'Jeder wählt geheim', () => {
      const g = el('div', klasse), ok = kn('Fertig', 'p', () => { ton('swoosh', 0.6); dran(i + 1); }); ok.disabled = true;
      antworten.forEach((a, w) => g.append(kn(a, 'ch wahl', (b) => { st[n] = w; for (const x of g.children) x.classList.toggle('an', x === b); ok.disabled = false; })));
      zeig([el('p', '', `Nur für ${n}`), el('h2', '', titel), g], [ok]);
    });
  }; dran(0);
}
const neu = (e) => { e.classList.remove('knall'); void e.offsetWidth; e.classList.add('knall'); };
/** Drei, zwei, eins, Jetzt! */
export function aufNull(text, weiter, danach = 2) {
  let n = 3; const z = el('div', 'zahl auf', '3'); zeig([el('h1', '', text), z], [], { nacht: true }); ton('herz');
  takt(() => { n--; if (n > 0) { z.textContent = n; ton('herz'); neu(z); wumm('spiel'); } else if (n === 0) { z.textContent = 'Jetzt!'; ton('richtig'); buzz(200); neu(z); wumm('hell'); } else if (n === -danach) weiter(); }, 1000);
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
const ziehName = zieher(), gehabt = new Set();
const satz = (s, best) => s[1].replace(/\{best\}/g, best);
/** Ein Satz, der schon vor der Runde dasteht. teil: 0 bis 1, wie weit das Spiel ist (wird krasser). Lieblinge kommen doppelt so oft. */
export function strafsatz(teil, schluss) {
  const l = STRAFEN_STUFEN[schluss ? 2 : Math.min(2, Math.floor(teil * 3))].filter((s) => !schluss || !brauchtRunde(s)); let frei = l.filter((s) => !gehabt.has(s)); if (!frei.length) { l.forEach((s) => gehabt.delete(s)); frei = l; }
  const s = misch([...frei, ...frei.filter((x) => STRAFEN_BESTE.includes(x))])[0]; gehabt.add(s); return s;
}
/** Die Runde sucht eine von drei Strafen aus. o: { verl, best, chef, team, schluss, knopf, weiter } */
export function strafwahl(o) {
  const v = und(o.verl), best = (o.best || []).filter((n) => !o.verl.includes(n)), einer = best.length ? misch(best)[0] : 'Einer aus der Runde', liste = NAMENSTRAFEN.filter((s) => (!o.schluss || !brauchtRunde(s[1])) && !(o.ohne || []).includes(s[0])), g = el('div', 'arten'), drei = [];
  while (drei.length < 3) { const s = ziehName({ [(o.schluss ? 'schluss' : 'alle') + (o.ohne || []).join()]: liste }).karte; if (!drei.includes(s)) drei.push(s); }
  const mach = (s, bildname) => { const k = kasten(v, satz(s, einer)); if (o.team) k.append(el('p', '', 'Das andere Team sucht aus, wer sie macht.')); zeig([figur(bildname), el('h1', 'auf', s[0]), k], [kn(o.knopf || 'Erledigt', 'p', o.weiter)], { zurueck: false }); ton('impact', 0.8); buzz([120, 60, 240]); };
  for (const s of drei) { const b = kn('', 'art', () => mach(s, s[2] || 'strafe')); b.append(el('b', '', s[0]), el('small', '', satz(s, einer))); g.append(b); }
  zeig([el('p', '', o.chef && o.chef.length ? `${und(o.chef)} ${o.chef.length > 1 ? 'suchen' : 'sucht'} die Strafe aus` : 'Die Runde sucht aus'), el('h1', 'auf', `Strafe für ${v}`), g], [kn('Wir denken uns selbst eine aus', '', () => mach(['Eure eigene Strafe', 'Einigt euch laut. Nichts, was wehtut, und keiner muss etwas posten.'], 'strafe')), kn('Drei andere', 'leise', () => strafwahl(o))], { zurueck: false }); ton('bass', 0.7);
}

// ---------- Rangliste und Ende ----------
/** zeilen: [Name, Zahl, Zusatz, Klasse] */
export function rangliste(zeilen, takten) {
  const g = el('div', 'rang' + (zeilen.length > 5 ? ' viel' : ''));
  zeilen.forEach(([n, z, zusatz, k], i) => { const r = el('div', 'r ' + (k || '')); r.append(el('b', '', n), el('span', '', z), el('small', '', zusatz || '')); if (takten) r.style.animationDelay = i * takten + 's'; g.append(r); });
  return g;
}
export const strafText = (n) => (n === 1 ? '1 Strafe' : n + ' Strafen'), punktText = (n) => (n === 1 ? '1 Punkt' : n + ' Punkte');
/** Endstand. viel = viele sind schlecht (Strafen). o: { zusatz: { Name: wie oft genau richtig }, text: Zahl → Wort } */
export function endstand(punkte, viel, nochmal, o = {}) {
  const zu = o.zusatz || {}, text = o.text || (viel ? strafText : punktText), s = erste(punkte, viel), z = Math.max(...s.map((n) => zu[n] || 0)), b = s.filter((n) => (zu[n] || 0) === z), gleich = b.length === Object.keys(punkte).length;
  const v = letzte(punkte, viel), arm = viel && b.length > 3 && v.length <= 3; // acht Sieger sind kein Ende, ein Verlierer schon
  const l = Object.keys(punkte).sort((x, y) => (viel ? punkte[x] - punkte[y] : punkte[y] - punkte[x]) || (zu[y] || 0) - (zu[x] || 0));
  zeig([figur(gleich ? 'gleichstand' : arm ? 'erwischt' : 'sieger'), el('h1', 'auf', gleich ? 'Unentschieden!' : arm ? `${und(v)} ${v.length > 1 ? 'haben' : 'hat'} am meisten kassiert!` : b.length > 3 ? `${b.length} gewinnen!` : `${und(b)} ${b.length > 1 ? 'gewinnen' : 'gewinnt'}!`), rangliste(l.map((n) => [n, text(punkte[n]), zu[n] ? `${zu[n]}-mal genau richtig` : '']))], [kn('Nochmal', 'p', nochmal), kn('Anderes Spiel', '', nachHause)], { zurueck: false });
  ton('sieg'); if (!gleich) { confetti({ count: 50, x: 0.1, y: 0.4 }); confetti({ count: 50, x: 0.9, y: 0.4 }); }
}
/** Spiele mit Punkten: Erst kriegt der Letzte die Strafe, dann kommt der Endstand. */
export function abrechnung(punkte, viel, nochmal, text) {
  const v = letzte(punkte, viel), ende = () => endstand(punkte, viel, nochmal, { text });
  if (v.length) strafwahl({ verl: v, best: erste(punkte, viel), schluss: true, knopf: 'Zum Endstand', weiter: ende }); else ende();
}
