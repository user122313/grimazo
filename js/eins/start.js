// Ein Handy für alle: Spielauswahl und der gleiche Einstieg für jedes Spiel: Wer? Wie? Worüber? So geht’s.
import { B, el, kn, zeig, ton, spielbild, setHeim } from './kern.js';
import { SCHAETZ_THEMEN } from './inhalt.js';
import { PACKS, PACK_NAMES } from '../questions.js';
import { EDITIONS, EDITION_NAMES } from '../words.js';
import { BIETEN_PAKETE, KARTOFFEL_PAKETE, PAKET_NAMEN } from '../pakete.js';
import { silvester } from '../spiele.js';
import { raten } from './raten.js';
import { bieten } from './bieten.js';
import { falsch } from './falsch.js';
import { kartoffel } from './kartoffel.js';
import { wer, eo, gleich } from './waehlen.js';
import { vorsatz } from './vorsatz.js';
import { elfer } from './elfer.js';
import { profi, vereine, top5 } from './fussball.js';
import { PROFI_THEMEN } from './fussballinhalt.js';

const MAX = 10, fest = silvester(), nur = (keys, namen) => Object.fromEntries(keys.map((k) => [k, namen[k]]));
const ohneFeier = (l) => l.filter((k) => fest || k !== 'feiern');
const R = [3, 5, 10];
/** art: [Schlüssel, Name, Satz, ab wie vielen]. themen kann von der Art abhängen. */
export const SPIELE = [
  { id: 'schaetzen', name: 'Richtig oder Strafe', satz: 'Wer daneben liegt, kriegt’s ab.', min: 2, gruppe: 'Neu', los: raten, runden: R, themen: () => SCHAETZ_THEMEN, frage: 'Worüber schätzt ihr?',
    arten: [['geheim', 'Geheim', 'Handy geht herum. Keiner sieht deine Zahl.', 2], ['laut', 'Laut', 'Jeder sagt seine Zahl laut. Keine Zahl zweimal.', 2], ['teams', 'Teams', 'Zwei Teams einigen sich auf je eine Zahl.', 4]],
    regeln: ['Eine Frage kommt, die Antwort ist eine Zahl.', 'Jeder schätzt.', 'Wer am weitesten daneben liegt, kriegt die Strafe.'] },
  { id: 'elfer', name: 'Elfmeter', satz: 'Lüg den Tormann an.', min: 2, gruppe: 'Lügen', los: elfer, runden: [3, 4, 5], einheit: 'Leben',
    arten: [['alle', 'Jeder gegen jeden', 'Jeder schießt und hält reihum.', 2], ['teams', 'Teams', 'Zwei Teams mit gemeinsamen Leben.', 4]],
    regeln: ['Der Schütze wählt geheim eine Ecke.', 'Er sagt dem Tormann laut, wohin. Lügen ist erlaubt.', 'Wer das Duell verliert, verliert ein Leben. Wer keins mehr hat, kriegt eure Strafe.'] },
  { id: 'falsch', name: 'Der Falsche', satz: 'Einer kennt das Wort nicht.', min: 3, gruppe: 'Lügen', los: falsch, runden: [1, 3, 5], themen: () => nur(ohneFeier(EDITIONS), EDITION_NAMES), frage: 'Welche Wörter?',
    arten: [['einer', 'Ein Falscher', 'Er sieht gar nichts und muss bluffen.', 3], ['hinweis', 'Mit Hinweis', 'Der Falsche kennt wenigstens das Thema.', 3], ['zwei', 'Zwei Falsche', 'Sie wissen nichts voneinander.', 6]],
    regeln: ['Alle sehen dasselbe Wort. Nur der Falsche nicht.', 'Reihum sagt jeder ein Wort dazu, zwei Runden lang.', 'Dann streitet ihr und zeigt auf einen.'] },
  { id: 'kartoffel', name: 'Heiße Kartoffel', satz: 'Das Handy geht gleich hoch.', min: 2, gruppe: 'Adrenalin', los: kartoffel, runden: R, frage: 'Welche Wörter?', themen: (art) => nur(Object.keys(art === 'wort' ? KARTOFFEL_PAKETE : BIETEN_PAKETE), PAKET_NAMEN),
    arten: [['wort', 'Was fehlt?', '„Salz und …“ Sag das Wort und gib weiter.', 2], ['sammeln', 'Sammeln', 'Ein Thema. Jeder nennt etwas Neues.', 2]],
    regeln: ['Das Handy ist die Kartoffel.', 'Sag laut etwas Richtiges, tipp und gib es sofort weiter.', 'Wer es hat, wenn es hochgeht, kriegt die Strafe. Wann, weiß keiner.'] },
  { id: 'bieten', name: 'Bieten', satz: 'Wer verspricht zu viel?', min: 2, gruppe: 'Adrenalin', los: bieten, runden: [3, 5, 8], frage: 'Worum bietet ihr?', themen: () => nur(Object.keys(BIETEN_PAKETE), PAKET_NAMEN),
    arten: [['mitte', 'Teams, Handy in der Mitte', 'Ihr sitzt euch gegenüber.', 4], ['seite', 'Teams, von einer Seite', 'Alle schauen aufs gleiche Bild.', 4], ['jeder', 'Jeder für sich', 'Reihum höher, bis einer zweifelt.', 2]],
    regeln: ['Ein Thema kommt, zum Beispiel „Pizzasorten“.', 'Ihr bietet immer höher, wie viele man nennen kann.', '„Beweis es!“ gibt 30 Sekunden. Geschafft? Strafe für die Zweifler. Sonst für den, der geboten hat.'] },
  { id: 'wer', name: 'Wer von uns?', satz: 'Einer kriegt’s ab.', min: 3, gruppe: 'Streiten', los: wer, runden: [5, 10, 15], frage: 'Wie hart soll es werden?', themen: () => nur(ohneFeier(PACKS), PACK_NAMES),
    arten: [['finger', 'Zeigen', 'Auf null zeigt jeder auf einen.', 3], ['geheim', 'Geheim', 'Handy geht herum. Keiner weiß, wer dich gewählt hat.', 3]],
    regeln: ['Eine Frage kommt, zum Beispiel „Wer kommt immer zu spät?“', 'Jeder wählt einen von euch.', 'Die meisten Stimmen? Dann kriegst du die Strafe.'] },
  { id: 'eo', name: 'Entweder-oder', satz: 'Die Minderheit erklärt sich.', min: 3, gruppe: 'Streiten', los: eo, runden: [5, 10, 15], frage: 'Wie hart soll es werden?', themen: () => nur(ohneFeier(PACKS), PACK_NAMES),
    arten: [['hand', 'Hand hoch', 'Alle gleichzeitig, links oder rechts.', 3], ['geheim', 'Geheim', 'Handy geht herum.', 3]],
    regeln: ['Zwei Sachen stehen zur Wahl.', 'Die Minderheit muss sich 20 Sekunden erklären.', 'Wer am öftesten allein war, kriegt am Ende die Strafe.'] },
  { id: 'gleich', name: 'Denken wir gleich?', satz: 'Sag dasselbe wie die anderen.', min: 3, gruppe: 'Streiten', los: gleich, runden: [5, 10, 15], frage: 'Welche Wörter?', themen: () => nur(['bunt', 'fussball'], PAKET_NAMEN),
    arten: [['laut', 'Rufen', 'Auf null ruft jeder ein Wort. Gut bis sechs Leute.', 3], ['geheim', 'Geheim', 'Handy geht herum.', 3]],
    regeln: ['Ein Wort kommt, dazu vier Antworten.', 'Nimm die, an die die meisten denken.', 'Die größte Gruppe kriegt Punkte. Wer am Ende hinten liegt, kriegt die Strafe.'] },
  { id: 'profi', name: 'Wer ist der Profi?', satz: 'Zehn Fragen, ein Fußballer.', min: 2, gruppe: 'Fußball', los: profi, runden: [2, 4, 6], themen: () => PROFI_THEMEN, frage: 'Welche Fußballer?',
    arten: [['reihum', 'Reihum', 'Jede Runde ist ein anderer der Profi.', 2]],
    regeln: ['Einer wird geheim ein Fußballer.', 'Ihr habt zehn Fragen. Er sagt nur Ja oder Nein.', 'Erraten? Strafe für ihn. Sonst sucht er aus, wen es trifft.'] },
  { id: 'vereine', name: 'Zwei Vereine', satz: 'Wer war bei beiden?', min: 2, gruppe: 'Fußball', los: vereine, runden: [1, 2, 3],
    arten: [['alle', 'Jeder gegen jeden', 'Wer richtig ruft, ist sicher.', 2]],
    regeln: ['Zwei Vereine erscheinen.', 'Ruf einen Spieler, der bei beiden war. Dann bist du sicher.', 'Wer übrig bleibt, kriegt die Strafe.'] },
  { id: 'top5', name: 'Blinde Top 5', satz: 'Setz ihn, bevor du den Nächsten kennst.', min: 3, gruppe: 'Fußball', los: top5, runden: [2, 3, 5], themen: () => PROFI_THEMEN, frage: 'Welche Fußballer?',
    arten: [['reihum', 'Reihum', 'Jeder setzt einen Namen, die anderen schreien.', 3]],
    regeln: ['Fünf Fußballer kommen einzeln.', 'Wer dran ist, setzt ihn sofort auf Platz 1 bis 5.', 'Am Ende zeigt ihr auf den, der es verbockt hat. Strafe!'] },
  ...(fest ? [
    { id: 'vorsatz', name: 'Vorsätze-Raten', satz: 'Von wem ist dieser Vorsatz?', min: 3, gruppe: 'Silvester', los: vorsatz, regeln: ['Jeder schreibt geheim, was er 2027 besser machen will.', 'Ihr lest die Zettel vor und zeigt auf einen.', 'Zeigt ihr falsch, kriegt der Schreiber einen Punkt. Der Letzte kriegt die Strafe. Zwei Zettel bleiben geheim.'] },
    { id: 'jahr', name: 'Das war 2026', satz: 'Wen es trifft, der erzählt.', min: 3, gruppe: 'Silvester', los: (o) => wer({ ...o, jahr: true }), runden: [5, 10, 15],
      arten: [['finger', 'Zeigen', 'Auf null zeigt jeder auf einen.', 3], ['geheim', 'Geheim', 'Handy geht herum.', 3]],
      regeln: ['Eine Frage zu 2026 kommt.', 'Jeder wählt einen von euch.', 'Die meisten Stimmen? Dann erzählst du. Wen es am öftesten trifft, der kriegt am Ende die Strafe.'] },
  ] : []),
];
const FILTER = [['Alle', () => true], ['Fußball', (g) => g.gruppe === 'Fußball' || g.id === 'elfer'], ['Zu zweit', (g) => g.min === 2], ['Teams', (g) => (g.arten || []).some((a) => a[0] === 'teams' || a[0] === 'mitte')], ['Große Runde', (g) => g.id !== 'elfer' && g.id !== 'bieten']];

let namen = [], filter = 0; const wahl = {}, gelesen = new Set();
try { namen = JSON.parse(sessionStorage.getItem('namen') || '[]').filter((x) => typeof x === 'string').slice(0, MAX); } catch { /* neu anfangen */ }
const merken = () => { try { sessionStorage.setItem('namen', JSON.stringify(namen)); } catch { /* egal */ } };

function start() {
  delete document.body.dataset.spiel;
  const f = el('div', 'filter'), g = el('div', 'gitter');
  const mal = () => {
    f.replaceChildren(...FILTER.map(([n], i) => { const b = kn(n, 'ch' + (i === filter ? ' an' : ''), () => { filter = i; mal(); }); b.setAttribute('aria-pressed', i === filter); return b; }));
    g.replaceChildren(...SPIELE.filter(FILTER[filter][1]).map((s, i) => {
      const b = kn('', 'spiel' + (i ? '' : ' gross'), () => { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch { /* geht auch ohne */ } oeffne(s); }), t = el('span'); b.dataset.spiel = s.id;
      t.append(el('b', '', s.name), el('small', '', s.satz)); if (!i) t.append(el('em', '', 'Spielen')); b.append(spielbild(s.id), el('i', '', `${s.min}–${MAX}`), t); return b;
    }));
    const c = el('div', 'eigene'); c.append(el('b', '', 'Gesichter tauschen'), el('small', '', 'Dafür braucht jeder sein eigenes Handy.')); if (!window.DATEN) c.append(Object.assign(el('a', '', 'Raum öffnen'), { href: 'play.html?neu=1' })); g.append(c);
  };
  zeig([el('h1', '', 'Ein Handy reicht'), f, g], [], { zurueck: window.DATEN ? false : () => { location.href = 'index.html'; }, klasse: 'heim' }); mal();
}
setHeim(start);
// Das Licht wandert zum Finger (GRIMAZO-Zeichen seit Film 23)
addEventListener('pointerdown', (e) => { document.body.style.setProperty('--lx', e.clientX + 'px'); document.body.style.setProperty('--ly', e.clientY + 'px'); }, { passive: true });

function oeffne(s) { document.body.dataset.spiel = s.id; const w = (wahl[s.id] = wahl[s.id] || { art: s.arten ? s.arten[0][0] : '', runden: s.runden ? s.runden[s.id === 'elfer' ? 0 : 1] : 0, themen: {} }); if (namen.length < s.min || !s.arten) leute(s, w); else nachLeuten(s, w); }
const nachLeuten = (s, w) => (s.arten ? art(s, w) : regeln(s, w, () => leute(s, w)));

function leute(s, w) {
  const f = el('form', 'zeile'), i = el('input'), plus = el('button', 'p', 'Dazu'), g = el('div', 'namen'), h = el('p', ''), weiter = kn('Weiter', 'p', () => nachLeuten(s, w));
  i.placeholder = 'Name'; i.maxLength = 12; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Name'); plus.classList.add('dazu'); f.append(i, plus);
  const mal = () => {
    merken(); g.replaceChildren(...namen.map((n) => { const b = kn(n + '  ×', '', () => { namen = namen.filter((x) => x !== n); mal(); }); b.setAttribute('aria-label', n + ' entfernen'); return b; }));
    const fehlt = s.min - namen.length; weiter.disabled = fehlt > 0; plus.disabled = namen.length >= MAX; h.textContent = fehlt > 0 ? `Noch ${fehlt} ${fehlt === 1 ? 'Name' : 'Namen'}. Ab ${s.min} geht’s los.` : `${namen.length} spielen mit. Antippen nimmt einen Namen weg.`;
  };
  f.onsubmit = (e) => { e.preventDefault(); const n = i.value.trim(); if (n && namen.length < MAX && !namen.some((x) => x.toLowerCase() === n.toLowerCase())) { namen.push(n); ton('tipp', 0.5); } i.value = ''; i.focus(); mal(); };
  zeig([el('p', '', s.name), el('h1', '', 'Wer spielt mit?'), f, g, h], [weiter], { zurueck: start, bild: s.id }); mal();
}
function art(s, w) {
  const g = el('div', 'arten'), r = el('div', 'zeile'), da = (a) => namen.length >= a[3]; if (!da(s.arten.find((a) => a[0] === w.art))) w.art = s.arten.find(da)[0];
  const weiter = kn('Weiter', 'p', () => (s.themen ? themen(s, w) : regeln(s, w, () => art(s, w))));
  const mal = () => {
    g.replaceChildren(...s.arten.map((a) => { const b = kn('', 'ch art' + (w.art === a[0] ? ' an' : ''), () => { w.art = a[0]; mal(); }); b.append(el('b', '', a[1]), el('small', '', da(a) ? a[2] : `Erst ab ${a[3]} Leuten.`)); b.setAttribute('aria-pressed', w.art === a[0]); b.disabled = !da(a); return b; }));
    r.replaceChildren(...s.runden.map((n) => { const b = kn(`${n} ${s.einheit || (n === 1 ? 'Runde' : 'Runden')}`, 'ch' + (w.runden === n ? ' an' : ''), () => { w.runden = n; mal(); }); b.setAttribute('aria-pressed', w.runden === n); return b; }));
  };
  zeig([el('p', '', s.name), el('h1', '', s.arten.length > 1 ? 'Wie spielt ihr?' : 'Wie viele Runden?'), s.arten.length > 1 ? g : null, r, kn(`${namen.length} spielen mit. Leute ändern`, 'leise', () => leute(s, w))], [weiter], { zurueck: start, bild: s.id }); mal();
}
function themen(s, w) {
  const T = s.themen(w.art), alleK = Object.keys(T), key = alleK.join(); let an = w.themen[key] || new Set(alleK); const g = el('div', 'namen'), weiter = kn('Weiter', 'p', () => { w.themen[key] = an; w.jetzt = [...an]; regeln(s, w, () => themen(s, w)); });
  const mal = () => {
    const alle = an.size === alleK.length, b0 = kn('Alles', 'ch' + (alle ? ' an' : ''), () => { an = new Set(alle ? [] : alleK); mal(); });
    g.replaceChildren(b0, ...alleK.map((k) => kn(T[k], 'ch' + (!alle && an.has(k) ? ' an' : ''), () => { if (alle) an = new Set([k]); else if (an.has(k)) an.delete(k); else an.add(k); mal(); })));
    for (const b of g.children) b.setAttribute('aria-pressed', b.classList.contains('an')); weiter.disabled = !an.size;
  };
  zeig([el('p', '', s.name), el('h1', '', s.frage), g], [weiter], { zurueck: () => art(s, w), bild: s.id }); mal();
}
function regeln(s, w, zurueck) {
  const los = () => { gelesen.add(s.id); s.los({ namen: namen.slice(), art: w.art, runden: w.runden, themen: w.jetzt || [] }); }; if (gelesen.has(s.id)) return los();
  const l = el('ol', 'regeln'); s.regeln.forEach((x) => l.append(el('li', '', x))); const f = el('div', 'bild'); f.append(spielbild(s.id));
  zeig([f, el('h1', '', s.name), l], [kn('Los geht’s', 'p', los)], { zurueck });
}
if (B) start();
