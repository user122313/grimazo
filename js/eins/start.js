// Startseite von GRIMAZO: Spiel antippen, „Los geht’s“, fertig (Samet, 25.12.2026: „ohne irgendwelche Hindernisse … direkt spielen“).
// Alles Weitere ist freiwillig: Namen, Art, Runden und Themen liegen hinter kleinen Knöpfen auf dem Spielblatt.
import { B, el, kn, zeig, ton, spielbild, setHeim } from './kern.js?v=d3826eec';
import { SCHAETZ_THEMEN } from './inhalt.js?v=d3826eec';
import { PACKS, PACK_NAMES } from '../questions.js?v=d3826eec';
import { EDITIONS, EDITION_NAMES } from '../words.js?v=d3826eec';
import { BIETEN_PAKETE, KARTOFFEL_PAKETE, PAKET_NAMEN } from '../pakete.js?v=d3826eec';
import { silvester } from '../spiele.js?v=d3826eec';
import { normalizeCode } from '../game.js?v=d3826eec';
import '../frisch.js?v=d3826eec';
import { raten } from './raten.js?v=d3826eec';
import { bieten } from './bieten.js?v=d3826eec';
import { falsch } from './falsch.js?v=d3826eec';
import { kartoffel } from './kartoffel.js?v=d3826eec';
import { wer, eo, gleich } from './waehlen.js?v=d3826eec';
import { vorsatz } from './vorsatz.js?v=d3826eec';
import { elfer } from './elfer.js?v=d3826eec';
import { profi, vereine, top5 } from './fussball.js?v=d3826eec';
import { PROFI_THEMEN } from './fussballinhalt.js?v=d3826eec';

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

let namen = [], zahl = 4, filter = 0; const wahl = {};
// Namen bleiben nur auf diesem Handy, damit es beim nächsten Mal sofort losgeht.
try { const d = JSON.parse(localStorage.getItem('grimazo-runde') || '{}'); namen = (d.namen || []).filter((x) => typeof x === 'string').slice(0, MAX); zahl = Math.min(MAX, Math.max(2, Number(d.zahl) || 4)); } catch { /* neu anfangen */ }
const merken = () => { try { localStorage.setItem('grimazo-runde', JSON.stringify({ namen, zahl })); } catch { /* egal */ } };
/** Wer keinen Namen eingibt, spielt als „Spieler 1“, „Spieler 2“ und so weiter. */
const dabei = () => { const l = namen.slice(0, zahl); for (let i = 1; l.length < zahl; i++) if (!l.includes(`Spieler ${i}`)) l.push(`Spieler ${l.length + 1}`); return l; };

function start() {
  delete document.body.dataset.spiel;
  const f = el('div', 'filter'), g = el('div', 'gitter');
  const mal = () => {
    f.replaceChildren(...FILTER.map(([n], i) => { const b = kn(n, 'ch' + (i === filter ? ' an' : ''), () => { filter = i; mal(); }); b.setAttribute('aria-pressed', i === filter); return b; }));
    g.replaceChildren(...SPIELE.filter(FILTER[filter][1]).map((s, i) => {
      const b = kn('', 'spiel' + (i ? '' : ' gross'), () => { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch { /* geht auch ohne */ } oeffne(s); }), t = el('span'); b.dataset.spiel = s.id;
      t.append(el('b', '', s.name), el('small', '', s.satz)); if (!i) t.append(el('em', '', 'Spielen')); b.append(spielbild(s.id), el('i', '', `${s.min}–${MAX}`), t); return b;
    }));
    if (!window.DATEN) { const c = el('div', 'eigene'); c.append(el('b', '', 'Jeder mit seinem Handy'), el('small', '', 'Ein Raum für alle, auch zum Gesichter tauschen.'), kn('Raum öffnen oder beitreten', '', raum)); g.append(c); }
  };
  zeig([el('h1', '', 'Ein Handy reicht'), f, g], [], { zurueck: false, klasse: 'heim', rechts: window.DATEN ? null : ['Code eingeben', raum] }); mal();
}
setHeim(start);
// Das Licht wandert zum Finger (GRIMAZO-Zeichen seit Film 23)
addEventListener('pointerdown', (e) => { document.body.style.setProperty('--lx', e.clientX + 'px'); document.body.style.setProperty('--ly', e.clientY + 'px'); }, { passive: true });

/** Raum mit eigenen Handys: Code eintippen oder selbst einen öffnen. */
function raum() {
  const f = el('form', 'zeile codefeld'), i = el('input'), ok = el('button', 'p', 'Rein'), h = el('p', 'hinweis', 'Der Code steht auf dem Handy, das den Raum geöffnet hat.');
  i.placeholder = 'CODE'; i.maxLength = 4; i.autocomplete = 'off'; i.autocapitalize = 'characters'; i.spellcheck = false; i.setAttribute('aria-label', 'Raumcode'); i.oninput = () => { i.value = i.value.toUpperCase().replace(/[^A-Z]/g, ''); }; f.append(i, ok);
  f.onsubmit = (e) => { e.preventDefault(); const c = normalizeCode(i.value); if (c) location.href = 'play.html?r=' + c; else { h.textContent = 'Der Code hat vier Buchstaben.'; i.focus(); } };
  zeig([el('h1', '', 'Jeder mit seinem Handy'), el('p', '', 'Du hast einen Code?'), f, h], [kn('Neuen Raum öffnen', 'p', () => { location.href = 'play.html?neu=1'; }), kn('Am Fernseher oder Laptop zeigen', 'leise', () => { location.href = 'host.html?neu=1'; })], { zurueck: start });
}

function oeffne(s) {
  document.body.dataset.spiel = s.id; if (zahl < s.min) zahl = s.min;
  wahl[s.id] = wahl[s.id] || { art: s.arten ? s.arten[0][0] : '', runden: s.runden ? s.runden[s.id === 'elfer' ? 0 : 1] : 0, themen: {} }; blatt(s, wahl[s.id]);
}
const passt = (s, w) => { if (s.arten && !(zahl >= s.arten.find((a) => a[0] === w.art)[3])) w.art = s.arten.find((a) => zahl >= a[3])[0]; };
const gewaehlt = (s, w) => { const T = s.themen ? s.themen(w.art) : {}, k = Object.keys(T), an = w.themen[k.join()]; return { T, k, an: an ? [...an] : k }; };

/** Das Spielblatt: Regeln, wie viele, los. Mehr muss niemand einstellen. */
function blatt(s, w) {
  passt(s, w); const l = el('ol', 'regeln kurz'); s.regeln.forEach((x) => l.append(el('li', '', x)));
  const z = el('div', 'wieviele'), t = el('button', 'wer'), minus = kn('−', 'rund', () => { zahl--; mal(); }), plus = kn('+', 'rund', () => { zahl++; mal(); }), e = s.arten ? kn('', 'leise einst', () => art(s, w)) : null;
  t.type = 'button'; t.onclick = () => { ton('tipp', 0.5); leute(s, w); }; minus.setAttribute('aria-label', 'Einer weniger'); plus.setAttribute('aria-label', 'Einer mehr'); z.append(minus, t, plus);
  const mal = () => {
    merken(); passt(s, w); minus.disabled = zahl <= s.min; plus.disabled = zahl >= MAX; const echte = namen.slice(0, zahl); t.replaceChildren(el('b', '', `${zahl} Spieler`), el('small', '', echte.length ? echte.join(', ') : 'Namen eingeben'));
    if (e) { const { T, k, an } = gewaehlt(s, w), a = s.arten.length > 1 ? s.arten.find((x) => x[0] === w.art)[1].replace('Teams, ', 'Teams: ') + ' · ' : ''; e.replaceChildren(el('span', '', `${a}${w.runden} ${s.einheit || (w.runden === 1 ? 'Runde' : 'Runden')}${k.length && an.length < k.length ? ' · ' + (an.length === 1 ? T[an[0]] : an.length + ' Themen') : ''}`), el('u', '', 'Ändern')); }
  };
  zeig([el('h1', '', s.name), l, z, e], [kn('Los geht’s', 'p', () => { const { an } = gewaehlt(s, w); s.los({ namen: dabei(), art: w.art, runden: w.runden, themen: an }); })], { zurueck: start, bild: s.id, klasse: 'blatt' }); mal();
}

function leute(s, w) {
  const f = el('form', 'zeile'), i = el('input'), plus = el('button', 'p', 'Dazu'), g = el('div', 'namen'), h = el('p', ''), zu = () => blatt(s, w);
  i.placeholder = 'Name'; i.maxLength = 12; i.autocomplete = 'off'; i.enterKeyHint = 'done'; i.setAttribute('aria-label', 'Name'); plus.classList.add('dazu'); f.append(i, plus);
  const mal = () => {
    merken(); g.replaceChildren(...namen.map((n) => { const b = kn(n + '  ×', '', () => { namen = namen.filter((x) => x !== n); zahl = Math.max(s.min, zahl - 1); mal(); }); b.setAttribute('aria-label', n + ' entfernen'); return b; }));
    plus.disabled = namen.length >= MAX; const rest = zahl - namen.length; h.textContent = !namen.length ? 'Geht auch ohne: Dann seid ihr Spieler 1, 2, 3 …' : rest > 0 ? `${rest} noch ohne Namen.` : `${zahl} spielen mit. Antippen nimmt einen Namen weg.`;
  };
  f.onsubmit = (e) => { e.preventDefault(); const n = i.value.trim(); if (n && namen.length < MAX && !namen.some((x) => x.toLowerCase() === n.toLowerCase())) { namen.push(n); zahl = Math.max(zahl, namen.length); ton('tipp', 0.5); } i.value = ''; i.focus(); mal(); };
  zeig([el('p', '', s.name), el('h1', '', 'Wer spielt mit?'), f, g, h], [kn('Fertig', 'p', zu)], { zurueck: zu, bild: s.id }); mal();
}
function art(s, w) {
  const g = el('div', 'arten'), r = el('div', 'zeile'), da = (a) => zahl >= a[3], zu = () => blatt(s, w); passt(s, w);
  const mal = () => {
    g.replaceChildren(...s.arten.map((a) => { const b = kn('', 'ch art' + (w.art === a[0] ? ' an' : ''), () => { w.art = a[0]; mal(); }); b.append(el('b', '', a[1]), el('small', '', da(a) ? a[2] : `Erst ab ${a[3]} Leuten.`)); b.setAttribute('aria-pressed', w.art === a[0]); b.disabled = !da(a); return b; }));
    r.replaceChildren(...s.runden.map((n) => { const b = kn(`${n} ${s.einheit || (n === 1 ? 'Runde' : 'Runden')}`, 'ch' + (w.runden === n ? ' an' : ''), () => { w.runden = n; mal(); }); b.setAttribute('aria-pressed', w.runden === n); return b; }));
  };
  zeig([el('p', '', s.name), el('h1', '', s.arten.length > 1 ? 'Wie spielt ihr?' : 'Wie viele Runden?'), s.arten.length > 1 ? g : null, r], [s.themen ? kn(s.frage.replace('?', ' auswählen').replace(/^(Worüber schätzt ihr|Wie hart soll es werden|Worum bietet ihr) auswählen$/, 'Themen auswählen').replace(/^Welche /, ''), '', () => themen(s, w)) : null, kn('Fertig', 'p', zu)], { zurueck: zu, bild: s.id }); mal();
}
function themen(s, w) {
  const T = s.themen(w.art), alleK = Object.keys(T), key = alleK.join(); let an = w.themen[key] || new Set(alleK); const g = el('div', 'namen'), zu = () => { w.themen[key] = an.size ? an : new Set(alleK); blatt(s, w); }, weiter = kn('Fertig', 'p', zu);
  const mal = () => {
    const alle = an.size === alleK.length, b0 = kn('Alles', 'ch' + (alle ? ' an' : ''), () => { an = new Set(alle ? [] : alleK); mal(); });
    g.replaceChildren(b0, ...alleK.map((k) => kn(T[k], 'ch' + (!alle && an.has(k) ? ' an' : ''), () => { if (alle) an = new Set([k]); else if (an.has(k)) an.delete(k); else an.add(k); mal(); })));
    for (const b of g.children) b.setAttribute('aria-pressed', b.classList.contains('an')); weiter.disabled = !an.size;
  };
  zeig([el('p', '', s.name), el('h1', '', s.frage), g], [weiter], { zurueck: () => art(s, w), bild: s.id }); mal();
}
// Alte Links und QR-Codes mit ?r=CODE führen weiter direkt in den Raum.
const code = window.DATEN ? '' : normalizeCode(new URLSearchParams(location.search).get('r'));
if (code) location.replace('play.html?r=' + code); else if (B) start();
