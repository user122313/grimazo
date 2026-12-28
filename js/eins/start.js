// Startseite von GRIMAZO: Spiel antippen, sehen, was kommt, „Los geht’s“ (Samet, 25.12.2026: „ohne irgendwelche Hindernisse … direkt spielen“).
// Spielart und Themen stehen offen auf dem Spielblatt, Runden, Zeit und Strafen hinter „Mehr einstellen“. Ohne Auswahl gilt „Alles gemischt“.
import { B, el, kn, zeig, ton, bild, spielbild, setHeim, setSpielName, strafen, setStrafen } from './kern.js?v=4fd2a4b2';
import { PAARE } from './paare.js?v=4fd2a4b2';
import { WER, EO, FALSCH, GLEICHWORT, SAMMELN, KARTOFFEL, ABC, SCHAETZEN, RAUS, PROFI, LIPPEN, RUECK } from './themen.js?v=4fd2a4b2';
import { silvester, GRUPPEN } from '../spiele.js?v=4fd2a4b2';
import { normalizeCode, cleanName, minFuer, MAX_PLAYERS } from '../game.js?v=4fd2a4b2';
import '../frisch.js?v=4fd2a4b2';
import { besuch, begonnen, vorbei, zaehl } from '../zaehler.js?v=4fd2a4b2';
import { raten, frisch } from './raten.js?v=4fd2a4b2';
import { bieten, frischBieten } from './bieten.js?v=4fd2a4b2';
import { falsch, frischFalsch } from './falsch.js?v=4fd2a4b2';
import { kartoffel, frischKartoffel } from './kartoffel.js?v=4fd2a4b2';
import { wer, eo, gleich, frischWer, frischEo, frischGleich } from './waehlen.js?v=4fd2a4b2';
import { vorsatz } from './vorsatz.js?v=4fd2a4b2';
import { elfer } from './elfer.js?v=4fd2a4b2';
import { lippen, frischLippen } from './lippen.js?v=4fd2a4b2';
import { rueck, frischRueck } from './rueck.js?v=4fd2a4b2';
import { punkt } from './punkt.js?v=4fd2a4b2';
import { sitzung } from './aufnahme.js?v=4fd2a4b2';
import { NAMENSTRAFEN } from './inhalt.js?v=4fd2a4b2';
import { elferLeben, leseDuell } from './regeln.js?v=4fd2a4b2';
import { duellStart, neueRunde } from './mitnehmen.js?v=4fd2a4b2';
import { gemerkteWahl, merkWahl } from './gedaechtnis.js?v=4fd2a4b2';
import { leiste, hinweis } from './abend.js?v=4fd2a4b2';
import { profi, vereine, top5, frischProfi } from './fussball.js?v=4fd2a4b2';

const MAX = 10, fest = silvester();
/** Themen ohne die, die gerade nicht passen: Feiertage nur um Weihnachten, 2026 hat ein eigenes Spiel. */
const passend = (T) => () => Object.fromEntries(Object.entries(T).filter(([k]) => k !== 'jahr' && (fest || k !== 'feiern')));
const ENDE = 'Wer die meisten Runden verliert, kriegt am Ende die Strafe.'; // Samet, 27.12.2026: nie nach jeder Runde
const R = [3, 5, 10], RR = [5, 10, 15], sek = (...l) => l.map((n) => [n, `${n} Sek.`]);
/** art: [Schlüssel, Name, Satz, ab wie vielen]. themen kann von der Art abhängen. extra: [Frage, [[Wert, Name], …], normal]. */
export const SPIELE = [
  { id: 'schaetzen', name: 'Richtig oder Strafe', satz: 'Wer daneben liegt, kriegt’s ab.', min: 2, gruppe: 'Richtig oder Strafe', los: raten, runden: R, themen: passend(SCHAETZEN), frisch, ding: ['neue Frage', 'neue Fragen'], frage: 'Worüber schätzt ihr?', extra: ['Wer verliert die Runde?', [[1, 'Der Letzte'], [2, 'Die letzten zwei']], 1],
    arten: [['geheim', 'Geheim', 'Handy geht herum. Keiner sieht deine Zahl.', 2], ['laut', 'Laut', 'Jeder sagt seine Zahl laut. Keine Zahl zweimal.', 2], ['hoch', 'Höher, tiefer', 'Einer schätzt, alle anderen zeigen mit dem Daumen: mehr oder weniger?', 3], ['teams', 'Teams', 'Zwei Teams einigen sich auf je eine Zahl.', 4], ['video', 'Video', 'Zum Filmen: Einer tippt, alle sagen ihre Zahl laut. Die Strafe steht von Anfang an fest.', 2]], von: (n, art) => (art === 'video' ? 3 : 5),
    regeln: ['Eine Frage kommt, die Antwort ist eine Zahl.', 'Jeder schätzt.', 'Wer am weitesten daneben liegt, verliert die Runde.', ENDE] },
  { id: 'elfer', name: 'Elfmeter', satz: 'Lüg den Tormann an.', min: 2, gruppe: 'Lügen', los: elfer, runden: [1, 2, 3, 5], einheit: 'Leben', von: (n, art) => (art === 'teams' ? 3 : elferLeben(n)),
    arten: [['alle', 'Jeder gegen jeden', 'Wer keine Leben mehr hat, ist raus. Der Rest spielt um Platz 1.', 2], ['teams', 'Teams', 'Zwei Teams mit gemeinsamen Leben.', 4]],
    regeln: ['Der Schütze wählt geheim eine Ecke.', 'Er sagt dem Tormann laut, wohin. Lügen ist erlaubt.', 'Tor: Der Tormann verliert ein Leben. Gehalten: der Schütze.', 'Ohne Leben bist du raus. Wer zuerst raus ist, kriegt eure Strafe.'] },
  { id: 'rueck', name: 'Rückwärts', satz: 'Sprich Kauderwelsch, bis es Sinn ergibt.', min: 2, gruppe: 'Ablachen', frisch: frischRueck, ding: ['neuer Satz', 'neue Sätze'], los: rueck, runden: R, von: (n) => (n > 5 ? 10 : 5) /* jeder soll drankommen */, themen: () => RUECK, frage: 'Was wird umgedreht?', extra: ['Wie oft darf man anhören?', [[1, 'Einmal'], [3, 'Dreimal'], [99, 'Egal']], 3],
    arten: [['nach', 'Klassisch', 'Hör den Satz rückwärts und sprich ihn nach. Umgedreht muss man dich verstehen.', 2], ['selbst', 'Eigene Stimme', 'Einer von euch spricht den Satz, der Nächste macht ihn rückwärts nach.', 2], ['raten', 'Nur raten', 'Hör den Satz rückwärts und sag, was er heißt. Geht ohne Mikrofon.', 2]],
    regeln: ['Du hörst einen Satz rückwärts.', 'Sprich genau das Kauderwelsch nach.', 'Wir drehen deine Aufnahme um. Versteht man dich nicht, verlierst du die Runde.', ENDE] },
  { id: 'lippen', name: 'Lippenlesen', satz: 'Kein Ton. Nur der Mund.', min: 2, gruppe: 'Ablachen', frisch: frischLippen, ding: ['neuer Satz', 'neue Sätze'], los: lippen, runden: R, von: (n, art) => (art === 'alle' && n > 5 ? 10 : 5), themen: () => LIPPEN, frage: 'Welche Sätze?', extra: ['Wie viel Zeit? Teams kriegen doppelt.', sek(20, 30, 45), 30],
    arten: [['paar', 'Zu zweit', 'Einer formt, einer liest. Klappt es nicht, streitet ihr, wer schuld ist.', 2], ['alle', 'Alle lesen', 'Wer den Satz zuerst ruft, kriegt den Punkt.', 3], ['teams', 'Teams', 'So viele Sätze wie möglich, bevor die Zeit um ist.', 4]],
    regeln: ['Einer sieht einen Satz am Handy.', 'Er formt ihn mit den Lippen, ganz ohne Ton.', 'Die anderen lesen, bevor die Zeit um ist. Sonst verliert einer die Runde.', 'Wer am Ende hinten liegt, kriegt die Strafe.'] },
  { id: 'punkt', name: 'Punktlandung', satz: 'Stopp bei genau 10 Sekunden.', min: 2, gruppe: 'Nerven behalten', los: punkt, runden: [1, 3, 5], extra: ['Dürfen die anderen stören?', [[1, 'Ja, voll'], [0, 'Nein, still']], 1],
    arten: [['zehn', 'Genau 10', 'Immer 10 Sekunden. Klingt leicht.', 2], ['zufall', 'Andere Zeiten', 'Jede Runde ein neues Ziel, von 5 bis 20 Sekunden.', 2], ['teams', 'Teams', 'Jeder stoppt ein Stück. Zusammen genau 30 Sekunden.', 4]],
    regeln: ['Drück Start. Die Uhr siehst du nicht.', 'Zähl im Kopf. Die anderen stören dich.', 'Drück Stopp. Wer am weitesten daneben liegt, verliert die Runde.', ENDE] },
  { id: 'falsch', name: 'Der Falsche', satz: 'Einer kennt das Wort nicht.', min: 3, gruppe: 'Lügen', frisch: frischFalsch, ding: ['neues Wort', 'neue Wörter'], los: falsch, runden: [1, 3, 5], themen: (art) => (art === 'anders' ? passend(PAARE)() : passend(FALSCH)()), frage: 'Welche Wörter?', extra: ['Wie oft redet jeder?', [[1, 'Einmal'], [2, 'Zweimal'], [3, 'Dreimal']], 2],
    arten: [['einer', 'Ein Falscher', 'Er sieht das Wort nicht und muss bluffen.', 3], ['anders', 'Anderes Wort', 'Einer hat ein ähnliches Wort und weiß es nicht.', 3], ['hinweis', 'Mit Hinweis', 'Der Falsche kennt wenigstens das Thema.', 3], ['zwei', 'Zwei Falsche', 'Sie wissen nichts voneinander.', 6]],
    regeln: ['Alle sehen dasselbe Wort. Nur der Falsche nicht.', 'Reihum sagt jeder etwas dazu.', 'Dann streitet ihr und zeigt auf einen. Erwischt? Der Falsche verliert die Runde.', ENDE] },
  { id: 'kartoffel', name: 'Heiße Kartoffel', satz: 'Das Handy geht gleich hoch.', min: 2, gruppe: 'Nerven behalten', frisch: frischKartoffel, ding: ['neue Karte', 'neue Karten'], los: kartoffel, runden: R, frage: 'Was müsst ihr sagen?', gemischt: 'Jede Runde ein anderes Thema', themen: (art) => (art === 'wort' ? passend(KARTOFFEL)() : art === 'abc' ? ABC : passend(SAMMELN)()), extra: ['Wie lange brennt sie?', [[0.5, 'Kurz'], [1, 'Normal'], [1.8, 'Lang']], 1],
    arten: [['wort', 'Was fehlt?', 'Am Handy steht „Salz und …“. Du sagst „Pfeffer“ und gibst weiter.', 2], ['sammeln', 'Sammeln', 'Ein Thema pro Runde. Jeder nennt etwas Neues, nichts doppelt.', 2], ['abc', 'Buchstabe', '„Ein Tier mit B“. Nach jedem Weitergeben kommt ein neuer Buchstabe.', 2]],
    regeln: ['Das Handy ist die Kartoffel.', 'Sag laut etwas Richtiges, tipp und gib es sofort weiter.', 'Wer es hat, wenn es hochgeht, verliert die Runde. Wann, weiß keiner.', ENDE] },
  { id: 'bieten', name: 'Bieten', satz: 'Wer verspricht zu viel?', min: 2, gruppe: 'Nerven behalten', frisch: frischBieten, ding: ['neues Thema', 'neue Themen'], los: bieten, runden: [3, 5, 8], frage: 'Worum bietet ihr?', themen: passend(SAMMELN), extra: ['Wie viel Zeit zum Beweisen?', sek(20, 30, 45), 30],
    arten: [['mitte', 'Gegenüber', 'Zwei Teams, das Handy liegt in der Mitte.', 4], ['seite', 'Auf einer Seite', 'Zwei Teams, alle schauen aufs gleiche Bild.', 4], ['jeder', 'Jeder für sich', 'Reihum höher, bis einer zweifelt.', 2]],
    regeln: ['Ein Thema kommt, zum Beispiel „Pizzasorten“.', 'Bietet immer höher, wie viele ihr nennen könnt.', '„Beweis es!“ startet die Uhr. Geschafft? Die Zweifler verlieren die Runde. Sonst der, der geboten hat.', ENDE] },
  { id: 'wer', name: 'Wer von uns?', satz: 'Einer kriegt’s ab.', min: 3, gruppe: 'Streiten', frisch: frischWer, ding: ['neue Frage', 'neue Fragen'], los: wer, runden: RR, frage: 'Wie hart soll es werden?', themen: passend(WER), extra: ['Darf man sich rausreden?', [[0, 'Nein'], [1, 'Ja, 15 Sekunden']], 0],
    arten: [['finger', 'Zeigen', 'Auf null zeigt jeder auf einen.', 3], ['geheim', 'Geheim', 'Handy geht herum. Keiner weiß, wer dich gewählt hat.', 3]],
    regeln: ['Eine Frage kommt, zum Beispiel „Wer kommt immer zu spät?“', 'Jeder wählt einen von euch.', 'Die meisten Stimmen? Dann verlierst du die Runde.', ENDE] },
  { id: 'eo', name: 'Entweder-oder', satz: 'Die Minderheit erklärt sich.', min: 3, gruppe: 'Streiten', frisch: frischEo, ding: ['neue Frage', 'neue Fragen'], los: eo, runden: RR, frage: 'Wie hart soll es werden?', themen: passend(EO), extra: ['Wie lange erklären?', sek(10, 20, 30), 20],
    arten: [['hand', 'Hand hoch', 'Alle gleichzeitig, links oder rechts.', 3], ['geheim', 'Geheim', 'Handy geht herum.', 3]],
    regeln: ['Zwei Sachen stehen zur Wahl.', 'Die Minderheit muss sich erklären, solange die Uhr läuft.', 'Wer am öftesten in der Minderheit war, kriegt am Ende die Strafe.'] },
  { id: 'gleich', name: 'Denken wir gleich?', satz: 'Sag dasselbe wie die anderen.', min: 3, gruppe: 'Streiten', frisch: frischGleich, ding: ['neues Wort', 'neue Wörter'], los: gleich, runden: RR, frage: 'Welche Wörter?', themen: passend(GLEICHWORT),
    arten: [['laut', 'Rufen', 'Auf null ruft jeder ein Wort. Gut bis sechs Leute.', 3], ['geheim', 'Geheim', 'Handy geht herum.', 3]],
    regeln: ['Ein Wort kommt, dazu vier Antworten.', 'Nimm die, an die die meisten denken.', 'Die größte Gruppe kriegt Punkte. Wer am Ende hinten liegt, kriegt die Strafe.'] },
  { id: 'profi', name: 'Wer ist der Profi?', satz: 'Wenige Fragen, ein Fußballer.', min: 2, gruppe: 'Fußball', frisch: frischProfi, ding: ['neuer Fußballer', 'neue Fußballer'], los: profi, runden: [2, 4, 6], themen: passend(PROFI), frage: 'Welche Fußballer?', extra: ['Wie viele Fragen?', [[5, '5'], [10, '10'], [15, '15']], 10],
    arten: [['reihum', 'Reihum', 'Jede Runde ist ein anderer der Profi.', 2]],
    regeln: ['Einer wird geheim ein Fußballer.', 'Ihr fragt reihum. Er sagt nur Ja oder Nein.', 'Erraten? Er verliert die Runde. Sonst sucht er aus, wen es trifft.', ENDE] },
  { id: 'vereine', name: 'Zwei Vereine', satz: 'Wer war bei beiden?', min: 2, gruppe: 'Fußball', los: vereine, runden: [1, 2, 3], extra: ['Wie viel Zeit?', sek(15, 25, 40), 25],
    arten: [['alle', 'Jeder gegen jeden', 'Wer richtig ruft, ist sicher.', 2]],
    regeln: ['Zwei Vereine erscheinen.', 'Ruf einen Spieler, der bei beiden war. Dann bist du sicher.', 'Wer übrig bleibt, verliert die Runde.', ENDE] },
  { id: 'top5', name: 'Blinde Top 5', satz: 'Setz ihn, bevor du den Nächsten kennst.', min: 3, gruppe: 'Fußball', los: top5, runden: [2, 3, 5], themen: passend(PROFI), frage: 'Welche Fußballer?', gemischt: 'Jede Runde ein anderes Thema',
    arten: [['reihum', 'Reihum', 'Jeder setzt einen Namen, die anderen schreien.', 3]],
    regeln: ['Fünf Namen kommen einzeln.', 'Wer dran ist, setzt den Namen sofort auf Platz 1 bis 5.', 'Dann zeigt ihr auf den, der es verbockt hat. Er verliert die Runde.', ENDE] },
  ...(fest ? [
    { id: 'vorsatz', name: 'Vorsätze-Raten', satz: 'Von wem ist dieser Vorsatz?', min: 3, gruppe: 'Silvester', los: vorsatz, regeln: ['Jeder schreibt geheim, was er 2027 besser machen will.', 'Ihr lest die Zettel vor und zeigt auf einen.', 'Falsch geraten? Punkt für den Schreiber. Wer am wenigsten Punkte hat, kriegt die Strafe. Zwei Zettel bleiben geheim.'] },
    { id: 'jahr', name: 'Das war 2026', satz: 'Wen es trifft, der erzählt.', min: 3, gruppe: 'Silvester', los: (o) => wer({ ...o, jahr: true }), runden: [5, 10, 15],
      arten: [['finger', 'Zeigen', 'Auf null zeigt jeder auf einen.', 3], ['geheim', 'Geheim', 'Handy geht herum.', 3]],
      regeln: ['Eine Frage zu 2026 kommt.', 'Jeder wählt einen von euch.', 'Die meisten Stimmen? Dann erzählst du. Wen es am öftesten trifft, der kriegt am Ende die Strafe.'] },
  ] : []),
];
const FILTER = [['Alle', () => true], ['Fußball', (g) => g.gruppe === 'Fußball' || g.id === 'elfer'], ['Zu zweit', (g) => g.min === 2], ['Teams', (g) => (g.arten || []).some((a) => a[0] === 'teams' || a[0] === 'mitte')], ['Große Runde', (g) => g.id !== 'elfer' && g.id !== 'bieten']];

/** Reihenfolge der Abteilungen auf der Startseite, nach dem Gefühl. Silvester steht oben, solange es das gibt. „Richtig oder Strafe“ ist das große Bild darüber. */
export const ABTEILUNGEN = ['Silvester', 'Nerven behalten', 'Lügen', 'Streiten', 'Ablachen', 'Fußball'];

let namen = [], zahl = 4, filter = 0; const wahl = {};
// Namen bleiben nur auf diesem Handy, damit es beim nächsten Mal sofort losgeht.
try { const d = JSON.parse(localStorage.getItem('grimazo-runde') || '{}'); namen = (d.namen || []).filter((x) => typeof x === 'string').slice(0, MAX); zahl = Math.min(MAX, Math.max(2, Number(d.zahl) || 4)); } catch { /* neu anfangen */ }
const merken = () => { try { localStorage.setItem('grimazo-runde', JSON.stringify({ namen, zahl })); } catch { /* egal */ } };
/** Wer keinen Namen eingibt, spielt als „Spieler 1“, „Spieler 2“ und so weiter. */
const dabei = () => { const l = namen.slice(0, zahl); for (let i = 1; l.length < zahl; i++) if (!l.includes(`Spieler\u00a0${i}`)) l.push(`Spieler\u00a0${l.length + 1}`); return l; };

function start() {
  delete document.body.dataset.spiel; sitzung('auto'); vorbei(false);
  const f = el('div', 'filter'), g = el('div', 'regal');
  const mal = () => {
    f.replaceChildren(...FILTER.map(([n], i) => { const b = kn(n, 'ch' + (i === filter ? ' an' : ''), () => { filter = i; mal(); }); b.setAttribute('aria-pressed', i === filter); return b; }));
    const karte = (s, i) => {
      const b = kn('', 'spiel' + (i ? '' : ' gross'), () => { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch { /* geht auch ohne */ } oeffne(s); }), t = el('span'); b.dataset.spiel = s.id;
      t.append(el('b', '', s.name), el('small', '', s.satz)); if (!i) t.append(el('em', '', 'Spielen')); b.append(spielbild(s.id), el('i', '', `${s.min}–${MAX}`), t); return b;
    };
    // Ohne Filter stehen die Spiele nach Gefühl geordnet, mit Filter in einer Liste.
    const gitter = (l) => { const d = el('div', 'gitter'); d.append(...l); return d; }, [erstes, ...rest] = SPIELE.filter(FILTER[filter][1]), extras = leiste({ SPIELE, SCHAETZEN, oeffne, start, zahl: () => zahl, tagSpielen });
    g.replaceChildren(gitter([karte(erstes, 0), extras])); if (filter) g.append(gitter(rest.map((s) => karte(s, 1))));
    else for (const a of ABTEILUNGEN) { const l = rest.filter((s) => s.gruppe === a); if (l.length) g.append(el('h2', '', a), gitter(l.map((s) => karte(s, 1)))); }
    if (!window.DATEN && !filter) { const t = kn('', 'spiel', () => mitHandys(TAUSCH)), s = el('span'); t.dataset.spiel = 'karte'; s.append(el('b', '', TAUSCH.name), el('small', '', TAUSCH.satz)); t.append(spielbild('karte'), el('i', '', `${minFuer('karte')}–${MAX_PLAYERS}`), s); g.append(el('h2', '', 'Jeder braucht ein Handy'), gitter([t])); }
    g.append(hinweis()); if (!window.DATEN) { const c = el('div', 'eigene'); c.append(el('b', '', 'Euer eigener Raum'), el('small', '', 'Mit euren Handys, auch von zuhause.'), kn('Raum öffnen oder beitreten', '', raum)); const a = el('a', 'erklaert', 'Alle Spiele kurz erklärt'); a.href = 'spiele/'; g.append(c, a); }
  };
  zeig([el('h1', '', 'Ein Handy reicht'), f, g], [], { zurueck: false, klasse: 'heim', rechts: window.DATEN ? null : ['Code eingeben', raum] }); mal();
}
/** Die Zahl für die Frage des Tages tippen, danach fertig(Zahl). */
const tagSpielen = (karte, fertig) => { document.body.dataset.spiel = 'schaetzen'; setSpielName(SPIELE[0].name); raten({ duell: { karte, tag: fertig }, themen: [] }); };
setHeim(start);
// Alle Bilder in Ruhe vorladen, damit im Spiel keins nachspringt.
if (!window.DATEN) addEventListener('load', () => setTimeout(() => { for (const n of [...SPIELE.map((s) => s.id), 'bumm', 'podium', 'raus', 'finale', 'lauschen', 'erwischt', 'geschafft', 'gleichstand', 'sieger', 'strafe', 'schwamm', 'stadion', 'warten', ...NAMENSTRAFEN.map((s) => s[2]).filter((x) => x && x !== 'schwamm')]) { const i = new Image(); i.src = `bilder/eins/${n}.webp`; } }, 900));
// Das Licht wandert zum Finger (GRIMAZO-Zeichen seit Film 23)
addEventListener('pointerdown', (e) => { document.body.style.setProperty('--lx', e.clientX + 'px'); document.body.style.setProperty('--ly', e.clientY + 'px'); }, { passive: true });

/** Raum mit eigenen Handys: Code eintippen oder selbst einen öffnen. */
function raum() {
  const f = el('form', 'zeile codefeld'), i = el('input'), ok = el('button', 'p', 'Rein'), h = el('p', 'hinweis', 'Der Code steht auf dem Handy, das den Raum geöffnet hat.');
  i.placeholder = 'CODE'; i.maxLength = 4; i.autocomplete = 'off'; i.autocapitalize = 'characters'; i.spellcheck = false; i.setAttribute('aria-label', 'Raumcode'); i.oninput = () => { i.value = i.value.toUpperCase().replace(/[^A-Z]/g, ''); }; f.append(i, ok);
  f.onsubmit = (e) => { e.preventDefault(); const c = normalizeCode(i.value); if (c) location.href = 'play.html?r=' + c; else { h.textContent = 'Der Code hat vier Buchstaben.'; i.focus(); } };
  zeig([el('h1', '', 'Jeder mit seinem Handy'), el('p', '', 'Du hast einen Code?'), f, h], [kn('Neuen Raum öffnen', 'p', () => { location.href = 'play.html?neu=1'; }), kn('Am Fernseher oder Laptop zeigen', 'leise', () => { location.href = 'host.html?neu=1'; })], { zurueck: start });
}

/** Gibt es nur im Raum. Die anderen Raum-Spiele gehen auch mit einem Handy. */
const TAUSCH = { id: 'karte', name: 'Gesichter tauschen', satz: 'Du bist ein Freund.' }, IM_RAUM = GRUPPEN.flatMap(([, l]) => l.map(([id]) => id));
/** Vor dem Start klar sagen, dass jeder ein Handy braucht, dann sofort der Raum (Samet, 28.12.2026). Der Name geht über den Speicher dieses Tabs, nie über die Adresse. */
function mitHandys(s, zurueck = start) {
  document.body.dataset.spiel = s.id; const l = el('ol', 'regeln kurz'), f = el('form', 'zeile'), i = el('input'), h = el('p', 'hinweis', '');
  for (const x of ['Du machst den Raum auf.', 'Deine Freunde öffnen deinen Link am eigenen Handy.', `Ab ${minFuer(s.id)} Leuten geht’s los. Jeder woanders? Ruft euch dabei an.`]) l.append(el('li', '', x));
  i.placeholder = 'Dein Name'; i.maxLength = 16; i.autocomplete = 'given-name'; i.enterKeyHint = 'go'; i.setAttribute('aria-label', 'Dein Name'); try { i.value = localStorage.getItem('grimazo-ich') || ''; } catch { /* leer */ } f.append(i);
  const los = () => {
    const name = cleanName(i.value); if (!name) { h.textContent = 'Wie heißt du?'; i.focus(); return; }
    try { localStorage.setItem('grimazo-ich', name); sessionStorage.setItem('grimazo-raum', JSON.stringify({ name, spiel: s.id })); } catch { /* dann fragt der Raum noch einmal */ } location.href = 'play.html?neu=1';
  };
  f.onsubmit = (e) => { e.preventDefault(); los(); };
  zeig([el('p', '', s.name), el('h1', '', 'Jeder braucht sein Handy'), l, f, h], [kn('Raum erstellen', 'p', los), kn('Ich habe einen Code', 'leise', raum)], { zurueck, bild: s.id });
}

function oeffne(s) {
  document.body.dataset.spiel = s.id; neueRunde(); zaehl('angesehen', s.id); setSpielName(s.name); if (zahl < s.min) zahl = s.min;
  wahl[s.id] = wahl[s.id] || gemerkteWahl(s); blatt(s, wahl[s.id]);
}
/** Symbol je Thema (bilder/symbole, eigene Bilder vom 26.12.2026). */
const SYMBOL = { '*': 'wuerfel', jahr: 'stern', bunt: 'stern', locker: 'brille', frech: 'zunge', gemein: 'kaktus', brutal: 'blitz', chaos: 'sturm', feiern: 'geschenk', verrueckt: 'ente', notfall: 'rettung', schule: 'tasche', internet: 'handy', gaming: 'controller', urlaub: 'strand', daheim: 'sofa', alltag: 'sofa', zukunft: 'rakete', abend: 'karten', spiel: 'karten', superkraft: 'held', essen: 'burger', fussballer: 'schuh', kicker: 'schuh', frauen: 'schuh', fussball: 'ball', wien: 'riesenrad', oesterreich: 'riesenrad', orte: 'pin', tiere: 'hund', tier: 'hund', filme: 'popcorn', film: 'popcorn', serien: 'augen', musik: 'kopfhoerer', berufe: 'helm', beruf: 'helm', sport: 'basketball', marken: 'einkauf', marke: 'einkauf', technik: 'laptop', fahren: 'auto', auto: 'auto', welt: 'globus', land: 'kompass', kindheit: 'teddy', sprueche: 'blase', paare: 'puzzle', doppel: 'buch', wort: 'buch', gegenteil: 'pfeile', rekorde: 'feuer', kult: 'feuer', preise: 'muenzen', weltall: 'planet', geschichte: 'sanduhr', tor: 'handschuh', abwehr: 'schild', elfmeter: 'binde', trainer: 'pfeife', legenden: 'krone', talente: 'stern', star: 'stern', name: 'schildchen', stadt: 'haus', draussen: 'baum', tun: 'laufen', mitte: 'tafel', sturm: 'tor', premier: 'stadion', bundesliga: 'stadion', laliga: 'stadion', leicht: 'lippen', ruf: 'mikrofon' };
/** s.von: Vorschlag je nach Leuten, solange keiner selbst gewählt hat. */
const passt = (s, w) => { if (s.von && !w.fest) w.runden = s.von(zahl, w.art); if (s.arten && !(zahl >= s.arten.find((a) => a[0] === w.art)[3])) w.art = s.arten.find((a) => zahl >= a[3])[0]; };
const gewaehlt = (s, w) => { const T = s.themen ? s.themen(w.art) : {}, k = Object.keys(T), an = w.themen[k.join()]; return { T, k, an: an ? [...an] : k }; };

/** Das Spielblatt. Samet, 25.12.2026: „Man startet dann einfach direkt mit irgendwas … das sollten wir viel übersichtlicher machen.“
 *  Deshalb stehen Spielart und Themen mit je einem Beispiel offen da. Runden, Zeit und Strafen liegen hinter „Mehr einstellen“. */
function blatt(s, w) {
  passt(s, w); const l = el('ol', 'regeln kurz'), auf = kn('Regeln', 'leise soeinfach', () => { l.hidden = !l.hidden; auf.textContent = l.hidden ? 'Regeln' : 'Zu'; auf.setAttribute('aria-expanded', !l.hidden); }); s.regeln.forEach((x) => l.append(el('li', '', x)));
  const viele = (s.arten || []).length > 1, wo = Object.keys(gewaehlt(s, w).T).length > 0; l.hidden = wo; auf.setAttribute('aria-expanded', !l.hidden);
  const m = el('div', 'modus'), ms = el('p', 'modussatz', ''), t = el('div', 'themen');
  const z = el('div', 'wieviele'), wer = el('button', 'wer'), minus = kn('−', 'rund', () => { zahl--; mal(); }), plus = kn('+', 'rund', () => { zahl++; mal(); }), e = s.arten ? kn('', 'leise einst', () => mehr(s, w)) : null;
  wer.type = 'button'; wer.onclick = () => { ton('tipp', 0.5); leute(s, w); }; minus.setAttribute('aria-label', 'Einer weniger'); plus.setAttribute('aria-label', 'Einer mehr'); z.append(minus, wer, plus);
  let alt = null;
  const kacheln = () => {
    const { T, k } = gewaehlt(s, w), key = k.join(), stand = key + (s.frisch ? w.art : ''); if (stand === alt) return; alt = stand; t.replaceChildren(); if (!k.length) return;
    const setz = () => { const { an } = gewaehlt(s, w), alle = an.length === k.length; for (const b of t.querySelectorAll('button')) { const da = b.dataset.t === '*' ? alle : !alle && an.includes(b.dataset.t); b.classList.toggle('an', da); b.setAttribute('aria-pressed', da); } zeile(); };
    const kachel = (id, name, bsp) => { const b = kn('', 'ch thema', () => {
      const { an } = gewaehlt(s, w), alle = an.length === k.length; let n;
      if (id === '*') n = k; else if (alle) n = [id]; else n = an.includes(id) ? an.filter((x) => x !== id) : [...an, id];
      w.themen[key] = new Set(n.length ? n : k); setz(); }); b.dataset.t = id; const zeile1 = el('span', 'mitbild'); if (SYMBOL[id]) zeile1.append(bild(`bilder/symbole/${SYMBOL[id]}.webp`)); zeile1.append(el('b', '', name)); b.append(zeile1, el('small', '', bsp)); return b; };
    const gruppe = (titel, l) => { if (!l.length) return; t.append(el('h2', '', titel)); const g = el('div', 'kacheln'); g.append(...l); t.append(g); };
    const noch = (l) => { const n = l.reduce((a, x) => a + s.frisch(x, w.art), 0); return n ? `Noch ${n} ${s.ding[n === 1 ? 0 : 1]}` : 'Alle schon gespielt'; }, zaehlt = s.frisch && s.frisch(k[0], w.art) !== null, unter = (x) => (zaehlt && s.frisch(x, w.art) < T[x].l.length ? noch([x]) : T[x].bsp); // was dieses Handy schon hatte, kommt erst wieder, wenn alles dran war
    const stufen = k.filter((x) => T[x].stufe), rest = k.filter((x) => !T[x].stufe), alles = kachel('*', 'Alles gemischt', zaehlt ? noch(k) : s.gemischt || `Aus allen ${k.length} Themen`);
    if (stufen.length) { gruppe(s.frage, [alles, ...stufen.map((x) => kachel(x, T[x].name, unter(x)))]); gruppe('Oder ein Thema', rest.map((x) => kachel(x, T[x].name, unter(x)))); } else gruppe(s.frage, [alles, ...rest.map((x) => kachel(x, T[x].name, unter(x)))]);
    setz();
  };
  const zeile = () => { if (!e) return; const { T, k, an } = gewaehlt(s, w), was = !k.length ? '' : an.length === k.length ? 'Alles gemischt' : an.length < 3 ? an.map((x) => T[x].name).join(' und ') : an.length + ' Themen'; e.replaceChildren(el('span', '', `${was ? was + ' · ' : ''}${w.runden} ${s.einheit || (w.runden === 1 ? 'Runde' : 'Runden')}`), el('u', '', 'Mehr einstellen')); };
  const mal = () => {
    merken(); passt(s, w); minus.disabled = zahl <= s.min; plus.disabled = zahl >= MAX; const echte = namen.slice(0, zahl); wer.replaceChildren(el('b', '', `${zahl} Spieler`), el('small', '', echte.length ? echte.join(', ') : 'Namen eingeben'));
    if (viele) { m.replaceChildren(...s.arten.map((a) => { const da = zahl >= a[3], b = kn('', 'ch' + (w.art === a[0] ? ' an' : ''), () => { w.art = a[0]; mal(); }); b.append(el('b', '', a[1]), da ? '' : el('small', '', `ab ${a[3]}`)); b.disabled = !da; b.setAttribute('aria-pressed', w.art === a[0]); return b; })); ms.textContent = s.arten.find((a) => a[0] === w.art)[2]; }
    kacheln(); zeile();
  };
  let jeder = null; if (!window.DATEN && IM_RAUM.includes(s.id)) { const x = el('span'); x.append(el('b', '', 'Jeder mit seinem Handy'), el('small', '', 'Auch von zuhause')); jeder = kn('', 'jeder', () => mitHandys(s, () => oeffne(s))); jeder.append(bild('bilder/symbole/handy.webp'), x, el('em', '', 'Raum')); }
  zeig([el('p', 'worum', s.satz), jeder, wo ? l : null, viele ? el('h2', 'frage', 'Wie spielt ihr?') : null, viele ? m : null, viele ? ms : null, t, wo ? null : l], [z, e, kn('Los geht’s', 'p', () => { const { k, an } = gewaehlt(s, w); merkWahl(s.id, w); begonnen({ spiel: s.id, modus: 'ein', art: w.art, leute: zahl, themen: k.length ? (an.length === k.length ? ['gemischt'] : an) : [] }); s.los({ namen: dabei(), art: w.art, runden: w.runden, extra: w.extra, themen: an }); })], { zurueck: start, hilfe: wo ? auf : el('span'), titel: s.name, bild: s.id, klasse: 'blatt' + (viele || wo ? ' offen' : '') }); mal();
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
/** Eine Reihe Knöpfe, einer davon ist an. */
function reihe(liste, jetzt, setz) {
  const r = el('div', 'zeile'), mal = (v) => r.replaceChildren(...liste.map(([wert, name]) => { const b = kn(name, 'ch' + (v === wert ? ' an' : ''), () => { setz(wert); mal(wert); }); b.setAttribute('aria-pressed', v === wert); return b; })); mal(jetzt); return r;
}
function mehr(s, w) {
  const zu = () => blatt(s, w), S = strafen(), eigene = S.eigene.length;
  zeig([el('p', '', s.name), el('h2', '', s.einheit ? `Wie viele ${s.einheit}?` : 'Wie viele Runden?'), reihe(s.runden.map((n) => [n, String(n)]), w.runden, (n) => { w.runden = n; w.fest = true; }), s.extra ? el('h2', '', s.extra[0]) : null, s.extra ? reihe(s.extra[1], w.extra, (n) => { w.extra = n; }) : null,
    s.id === 'elfer' ? null : el('h2', '', 'Wie krass sind die Strafen?'), s.id === 'elfer' ? null : reihe([['locker', 'Locker'], ['mix', 'Gemischt'], ['krass', 'Nur krasse']], S.stufe, (n) => setStrafen({ ...strafen(), stufe: n }))],
  [s.id === 'elfer' ? null : kn(eigene ? `Eure eigenen Strafen (${eigene})` : 'Eigene Strafen dazuschreiben', '', () => eigeneStrafen(s, w)), kn('Fertig', 'p', zu)], { zurueck: zu, bild: s.id });
}
/** Eigene Strafen der Runde. Sie bleiben nur auf diesem Handy. */
function eigeneStrafen(s, w) {
  const f = el('form', 'zeile'), i = el('input'), plus = el('button', 'p', 'Dazu'), g = el('div', 'arten'), h = el('p', ''), zu = () => mehr(s, w);
  i.placeholder = 'Zum Beispiel: 10 Kniebeugen'; i.maxLength = 90; i.autocomplete = 'off'; i.enterKeyHint = 'done'; i.setAttribute('aria-label', 'Eigene Strafe'); plus.classList.add('dazu'); f.append(i, plus);
  const mal = () => { const l = strafen().eigene; g.replaceChildren(...l.map((x) => { const b = kn(x + '  ×', '', () => { setStrafen({ ...strafen(), eigene: strafen().eigene.filter((y) => y !== x) }); mal(); }); b.setAttribute('aria-label', x + ' entfernen'); return b; })); plus.disabled = l.length >= 20; h.textContent = l.length ? 'Eine davon steht bei jeder Strafe zur Auswahl. Antippen nimmt sie weg.' : 'Nichts, was wehtut, und keiner muss etwas posten.'; };
  f.onsubmit = (e) => { e.preventDefault(); const n = i.value.trim(), S = strafen(); if (n && S.eigene.length < 20 && !S.eigene.includes(n)) { setStrafen({ ...S, eigene: [...S.eigene, n] }); ton('tipp', 0.5); } i.value = ''; i.focus(); mal(); };
  zeig([el('p', '', s.name), el('h1', '', 'Eure eigenen Strafen'), f, h, g], [kn('Fertig', 'p', zu)], { zurueck: zu, bild: s.id }); mal();
}
// Alte Links und QR-Codes mit ?r=CODE führen weiter direkt in den Raum.
const code = window.DATEN ? '' : normalizeCode(new URLSearchParams(location.search).get('r'));
if (code) location.replace('play.html?r=' + code); else if (B) {
  besuch(); const q = new URLSearchParams(location.search), D = window.DATEN ? null : leseDuell(location.search, { ...SCHAETZEN, raus: { l: RAUS } }), film = q.has('film'), s = SPIELE.find((x) => x.id === (film ? 'schaetzen' : q.get('spiel'))); // grimazo.com/?film führt direkt zum Filmen
  if (D || s) history.replaceState(null, '', location.pathname); // Neu laden zeigt dann wieder die Startseite
  if (D) { document.body.dataset.spiel = 'schaetzen'; setSpielName(SPIELE[0].name); duellStart(D, () => raten({ duell: D, themen: [], danach: () => oeffne(SPIELE[0]) }), start); } else if (s) { if (film) (wahl[s.id] = gemerkteWahl(s)).art = 'video'; oeffne(s); } else start();
}
