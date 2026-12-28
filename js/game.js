// Spiel-Logik ohne Browser und ohne Netz: Raumcode, Lobby, Zuteilung.
// Läuft auch in Node (siehe tests/game.test.mjs).
import { CARDS, EXCUSE_COUNT, dealCards, cardText } from './cards.js?v=4fd2a4b2';
import { WHO, EITHER, PACKS, ALLE_PACKS } from './questions.js?v=4fd2a4b2';
import { startVorsatz, vorsatzStage, vorsatzWeg } from './vorsatz.js?v=4fd2a4b2';
import { RUNDEN_MODI, startRunde, rundeStage, rundeWeg } from './runde.js?v=4fd2a4b2';
import { EDITIONS, WORDS } from './words.js?v=4fd2a4b2';

export const MIN_PLAYERS = 3;
/** Diese Spiele gehen im Raum auch zu zweit (Samet, 28.12.2026). Alle anderen brauchen drei, sonst weiß jeder, wer es war. */
export const ZU_ZWEIT = ['schaetzen', 'elfer'];
export const minFuer = (mode) => (ZU_ZWEIT.includes(mode) ? 2 : MIN_PLAYERS);
export const MAX_PLAYERS = 8;
export const NAME_MAX = 16;
export const PROTOCOL = 1;
export const AI_LABEL = 'KI-Face-Swap · GRIMAZO';
/** Länge eines Clips in Sekunden. */
export const CLIP_SECONDS = 15;
/** Punkte für jeden Mitspieler, der beim Clip gelacht hat. */
export const LAUGH_POINTS = 10;
/** Nach so vielen Millisekunden ohne Lebenszeichen gilt ein Spieler als offline. */
export const OFFLINE_AFTER_MS = 7000;
/**
 * Spiel-Arten: 'karte' = jeder bekommt eine Aufgabe, 'frei' = einfach die Person nachmachen,
 * 'alle' = alle gegen einen (alle spielen dasselbe Opfer, danach Rache), 'wer' = Wer von uns?, 'eo' = Entweder-oder,
 * 'falsch' = Der Falsche (alle kennen ein geheimes Wort, einer nicht).
 */
export const MODES = ['karte', 'frei', 'alle', 'wer', 'eo', 'falsch', 'vorsatz', 'jahr', 'gleich', 'gleichf', 'elfer', 'bieten', 'kartoffel', 'schaetzen'];
/** Spiel-Arten mit Fragen statt Kamera. */
export const QUIZ_MODES = ['wer', 'eo', 'jahr'];
/** „Das war 2026“: Wer gewählt wird, erzählt. Der Rest läuft wie „Wer von uns?“. */
export const ERZAEHLEN = [
  'Erzähl, was wirklich passiert ist. Die anderen dürfen dazwischenreden.',
  'Erzähl die Geschichte in genau drei Sätzen.',
  'Sag, ob die anderen recht haben. Und wenn nicht, warum.',
  'Der links von dir erzählt es. Du darfst nur „Stimmt“ oder „Stimmt nicht“ sagen.',
  'Zeig ein Foto von 2026 her, das dazu passt. Du suchst es aus.',
  'Sag, was du 2027 anders machst. Die anderen entscheiden, ob sie dir glauben.',
  'Sag, wer es eigentlich mehr verdient hätte, und warum.',
  'Jeder darf dir dazu genau eine Frage stellen. Du musst alle beantworten.',
];
// Feedback 20.12.2026: pro Frage länger streiten, dafür eine Runde kürzer.
export const DISCUSS_MS = 19000;   // nach dem Auflösen so lange, bis „Nächste Frage“ geht
export const QUIZ_QUESTIONS = 10;  // danach ist die Runde vorbei
// Feedback 20.12.2026: Adrenalin. „Wer von uns?“ mit Zeitdruck, Angst-Wette, Joker und Strafen.
// 22.12.2026: Das Gericht (schuldig/Freispruch) ist raus. Die Strafe steht schon vor der Wahl fest und trifft, wen die meisten wählen.
export const VOTE_MS = 25000;      // 22.12.2026: vorher 15 s, Frage und Strafe lesen dauert schon 6 bis 9 s. So lange darf man wählen, wer danach nichts hat, ist Feigling
export const BETS = [0, 1, 2, 3];  // Angst-Wette: so viele Stimmen glaube ich zu bekommen (3 = drei oder mehr)
/** Strafen: peinlich, filmbar, harmlos. Kein Schmerz, kein Essen, nichts posten, keine Nachrichten, nichts über Aussehen oder Familie.
 *  Nur was Samet in der Umfrage vom 24.12.2026 behalten hat. Drei Stufen (Samet: „noch viel krasser“): Je länger das Spiel läuft, desto mehr steht auf dem Spiel. */
export const STRAFEN_STUFEN = [
  [ // zum Aufwärmen
    'Mach jetzt die hässlichste Grimasse. Das Foto ist bis morgen dein Sperrbildschirm.',
    'Die Runde stellt dich in eine Pose. So bleibst du bis zur nächsten Auflösung.',
    'Steh auf. Du darfst erst wieder sitzen, wenn der Nächste verliert.',
    'Bis zur nächsten Auflösung darfst du nur flüstern.',
    'Du bekommst einen Schatten. Einer macht dir zehn Minuten lang alles nach.',
    'Die Runde sucht dir den schlechtesten Platz im Raum. Dort sitzt du bis zum Ende.',
  ],
  [ // jetzt wird es peinlich
    'Die Runde gibt dir einen neuen Namen. So heißt du bis zum Ende des Abends.',
    'Fenster auf und raus rufen: „Ich habe bei GRIMAZO verloren!“ Nach 22 Uhr nur flüstern.',
    'Jeder stellt dir eine Frage. Du antwortest ehrlich. Nichts Privates, einmal passen.',
    'Spiel deinen peinlichsten Moment vom letzten Jahr nach. Mit Ton.',
    'Mach einen aus der Runde nach, bis alle erraten, wer es ist.',
    'Die Runde verbietet dir ein Wort. Sagst du es heute noch, gibt es die nächste Strafe.',
    'Jeder darf heute einmal „Stopp“ rufen. Dann frierst du ein, bis er „Weiter“ sagt.',
    'Die Runde sucht einen TikTok-Trend aus. Du drehst ihn jetzt. Hochladen nur, wenn du willst.',
  ],
  [ // richtig krass
    'Geh vor die Tür. Die Runde denkt sich deine Strafe aus, solange du weg bist.',
    'Die Runde macht jetzt ein Foto von dir. Es ist eine Woche lang dein Sperrbildschirm.',
    'Die Runde macht dir eine neue Frisur, ohne Schere. Sie bleibt bis zum Ende des Abends.',
    'Die Runde sucht deinen Klingelton aus. Er bleibt eine Woche.',
    'Du räumst heute alles auf. Allein. Die anderen geben Anweisungen.',
    'Die Runde stellt dir einen Wecker für den nächsten freien Tag, 7 Uhr. Er bleibt an.',
    'Alle speichern dich eine Woche lang unter dem Namen, den die Runde aussucht.',
    'Die Runde sucht dein Profilbild aus deiner Galerie. Es bleibt bis morgen. Einmal darfst du nein sagen.',
  ],
];
export const STRAFEN = STRAFEN_STUFEN.flat();
/** Samets Lieblinge aus den zwei Umfragen vom 24.12.2026. Sie kommen doppelt so oft dran. */
export const STRAFEN_BESTE = [
  'Alle speichern dich eine Woche lang unter dem Namen, den die Runde aussucht.',
  'Die Runde verbietet dir ein Wort. Sagst du es heute noch, gibt es die nächste Strafe.',
  'Du bekommst einen Schatten. Einer macht dir zehn Minuten lang alles nach.',
  'Jeder darf heute einmal „Stopp“ rufen. Dann frierst du ein, bis er „Weiter“ sagt.',
  'Die Runde gibt dir einen neuen Namen. So heißt du bis zum Ende des Abends.',
  'Fenster auf und raus rufen: „Ich habe bei GRIMAZO verloren!“ Nach 22 Uhr nur flüstern.',
  'Jeder stellt dir eine Frage. Du antwortest ehrlich. Nichts Privates, einmal passen.',
  'Mach einen aus der Runde nach, bis alle erraten, wer es ist.',
  'Geh vor die Tür. Die Runde denkt sich deine Strafe aus, solange du weg bist.',
  'Die Runde macht jetzt ein Foto von dir. Es ist eine Woche lang dein Sperrbildschirm.',
  'Die Runde macht dir eine neue Frisur, ohne Schere. Sie bleibt bis zum Ende des Abends.',
  'Du räumst heute alles auf. Allein. Die anderen geben Anweisungen.',
  'Die Runde stellt dir einen Wecker für den nächsten freien Tag, 7 Uhr. Er bleibt an.',
];
/** Samet, 27.12.2026: Eine Strafe pro Spiel, ganz am Schluss, für den mit den meisten verlorenen Runden. Nur Strafen, die keine nächste Auflösung brauchen. */
export const ENDSTRAFEN = STRAFEN.filter((s) => !/Auflösung|der Nächste verliert/.test(s));
export const ZAEHLT_DOPPELT = 'Diese Frage zählt doppelt.';
const endStrafe = (rng) => ENDSTRAFEN[Math.floor(rng() * ENDSTRAFEN.length) % ENDSTRAFEN.length];
/** Verlorene Runden mitzählen. */
function verlorenZaehlen(room, namen, mal = 1) { room.konto = room.konto || {}; for (const n of new Set(namen)) room.konto[n] = (room.konto[n] || 0) + mal; }
/** Wer hat gerade die meisten Runden verloren? Nur wer noch da ist. */
export function hinten(room) { const k = room.konto || {}, da = room.players.map((p) => p.name).filter((n) => k[n]), m = Math.max(0, ...da.map((n) => k[n])); return { namen: da.filter((n) => k[n] === m), zahl: m }; }
/** Bei Gleichstand entscheidet das Los. '' = keiner hat je verloren. */
const amEnde = (room, rng) => { const l = hinten(room).namen; return l.length ? l[Math.floor(rng() * l.length) % l.length] : ''; };
/** Doppelte Strafe: einmal pro Spiel „Wer von uns?“, zufällig in einer dieser Fragen. */
export const DOPPELT_VON = 4, DOPPELT_BIS = 8;
export const DOPPELT_MS = 5000;    // so viel mehr Zeit zum Wählen: erst der Lichtmoment, dann zwei Strafen lesen
/** So stark zählt die Stimme des Opfers in „Alle gegen einen“. */
export const JUDGE_WEIGHT = 2;
/** Nur diese Spiele brauchen ein Selfie. Alle anderen starten ohne (Samet, 25.12.2026: „ohne irgendwelche Hindernisse … direkt spielen“). */
export const GESICHT_MODES = ['karte', 'frei', 'alle'];
const brauchtGesicht = (room) => GESICHT_MODES.includes(modeOf(room));
export const modeOf = (room) => (MODES.includes(room.mode) ? room.mode : 'karte');
/** Clips bei der Premiere auch am Handy zeigen: ohne Ton (alle sitzen zusammen), mit Ton (jeder woanders) oder gar nicht. */
export const PHONE_CLIPS = ['stumm', 'ton', 'aus'];
/** Reaktionen, die man während eines Clips schicken kann. Nur Spaß, keine Punkte. */
export const REACTIONS = ['😂', '🔥', '💀', '😱', '👏'];
/** Farbwelten. Der Host wählt eine, alle Handys im Raum übernehmen sie. Nur Aussehen, kein Einfluss aufs Spiel. */
export const THEMES = ['nacht', 'ozean', 'dschungel', 'abendrot', 'disko'];
export const THEME_NAMES = { nacht: 'Nacht', ozean: 'Ozean', dschungel: 'Dschungel', abendrot: 'Abendrot', disko: 'Disko' };

// Nur Buchstaben, die man am TV gut lesen und am Handy gut tippen kann.
// Ohne Vokale (keine echten Wörter) und ohne I, O (Verwechslung mit 1, 0).
const CODE_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
export const CODE_LENGTH = 4;

export function makeRoomCode(rng = Math.random) {
  let s = '';
  for (let i = 0; i < CODE_LENGTH; i++) s += CODE_ALPHABET[Math.floor(rng() * CODE_ALPHABET.length)];
  return s;
}

/** Macht aus einer Eingabe wie " bk-7t " einen Code oder '' wenn ungültig. */
export function normalizeCode(input) {
  const s = String(input || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (s.length !== CODE_LENGTH) return '';
  for (const ch of s) if (!CODE_ALPHABET.includes(ch)) return '';
  return s;
}

/** PeerJS-ID des Hosts. Der Vorsatz verhindert Treffer mit fremden Apps auf dem öffentlichen Server. */
export function hostPeerId(code) {
  return 'grimazo-v1-' + code;
}

export function cleanName(input) {
  return String(input || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
}

const sameName = (a, b) => a.toLocaleLowerCase('de') === b.toLocaleLowerCase('de');

// ---------- Raum ----------

export function createRoom(code) {
  // phase: 'lobby' (warten) → 'play' (alle drehen) → 'premiere' (Clips zeigen, abstimmen) → 'final' (Sieger)
  return {
    code, phase: 'lobby', round: 0, players: [], assign: {}, cards: {}, nextId: 1,
    clips: {}, swapped: {}, show: null, results: {}, scores: {},
    mode: 'karte', phoneClips: 'stumm', theme: 'nacht',
    secret: makeSecret(),
  };
}

/** Zufallswert, den nur dieser Laptop kennt. Daraus entsteht das Kennwort je Handy (echoFor). */
export function makeSecret() {
  const a = new Uint32Array(4);
  if (globalThis.crypto && globalThis.crypto.getRandomValues) globalThis.crypto.getRandomValues(a);
  else for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 0xffffffff);
  return Array.from(a, (n) => n.toString(36)).join('-');
}

function fnv(text, seed) {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36);
}

/**
 * Kennwort, an dem ein Handy seinen Laptop wiedererkennt. Hängt am Geheimnis des Raums und am Geheimnis
 * des Handys: Wer nur den Raumcode kennt, kann es nicht nachbauen. Bleibt gleich, auch nach F5 am Laptop.
 */
export function echoFor(room, token) {
  if (!room.secret) room.secret = makeSecret();
  const t = room.secret + '|' + String(token);
  return fnv(t, 2166136261) + fnv(t + '#', 40389) + fnv('~' + t, 7919);
}

/** Einstellungen des Hosts. Die Spiel-Art lässt sich nur in der Lobby ändern. */
export function setOptions(room, { mode, phoneClips, theme } = {}) {
  let changed = false;
  if (MODES.includes(mode) && mode !== room.mode && room.phase === 'lobby') { room.mode = mode; changed = true; }
  if (PHONE_CLIPS.includes(phoneClips) && phoneClips !== room.phoneClips) { room.phoneClips = phoneClips; changed = true; }
  if (THEMES.includes(theme) && theme !== room.theme) { room.theme = theme; changed = true; } // geht jederzeit
  return changed;
}

export function isOnline(player, now) {
  return now - player.lastSeen < OFFLINE_AFTER_MS;
}

/** Spieler über das Geheimnis seines Geräts finden. */
export function findPlayer(room, token) {
  return room.players.find((p) => p.token === token) || null;
}

/** Spieler über seine feste Platz-Nummer finden (bleibt gleich, auch wenn das Gerät wechselt). */
export function playerById(room, id) {
  return room.players.find((p) => p.id === id) || null;
}

/**
 * Spieler tritt bei oder kommt zurück.
 * Ergebnis: { ok: true, player, rejoined } oder { ok: false, reason, msg }.
 */
export function join(room, { token, name, now, allowTakeover = false }) {
  name = cleanName(name);
  if (!token) return { ok: false, reason: 'token', msg: 'Verbindung fehlerhaft. Seite neu laden.' };
  if (!name) return { ok: false, reason: 'name', msg: 'Bitte gib einen Namen ein.' };

  // 1) Selbes Gerät kommt zurück (Token passt).
  const mine = findPlayer(room, token);
  if (mine) {
    if (room.phase === 'lobby' && !sameName(mine.name, name)) {
      const clash = room.players.find((p) => p !== mine && sameName(p.name, name));
      if (clash) return { ok: false, reason: 'name', msg: `„${name}“ heißt schon jemand. Nimm einen anderen Namen.` };
      mine.name = name;
    }
    mine.lastSeen = now;
    return { ok: true, player: mine, rejoined: true };
  }

  // 2) Gleicher Name von einem anderen Gerät oder Browser.
  const twin = room.players.find((p) => sameName(p.name, name));
  if (twin) {
    if (isOnline(twin, now)) {
      return { ok: false, reason: 'name', msg: `„${name}“ ist schon im Raum. Nimm einen anderen Namen (oder warte 10 Sekunden, wenn du das selbst bist).` };
    }
    // Fremdes Gerät mit bekanntem Namen: Den Platz gibt es nur, wenn der Host am großen Bildschirm Ja sagt.
    if (!allowTakeover) return { ok: false, reason: 'takeover', name: twin.name, msg: `„${twin.name}“ gibt es schon. Der große Bildschirm muss dich erst reinlassen.` };
    twin.token = token; // übernimmt den Platz samt Selfie und Zuteilung
    twin.lastSeen = now;
    return { ok: true, player: twin, rejoined: true };
  }

  // 3) Neuer Spieler.
  if (room.phase !== 'lobby') return { ok: false, reason: 'running', msg: 'Die Runde läuft schon. Warte auf die nächste.' };
  if (room.players.length >= MAX_PLAYERS) return { ok: false, reason: 'full', msg: `Der Raum ist voll (${MAX_PLAYERS} Spieler).` };
  const player = { id: 'p' + room.nextId++, token, name, face: null, consent: false, lastSeen: now };
  room.players.push(player);
  return { ok: true, player, rejoined: false };
}

export function touch(room, token, now) {
  const p = findPlayer(room, token);
  if (p) p.lastSeen = now;
  return p;
}

/** Selfie speichern. Ohne Einwilligung wird nichts angenommen. */
export function setFace(room, token, face, consent) {
  const p = findPlayer(room, token);
  if (!p) return { ok: false, msg: 'Spieler unbekannt.' };
  if (consent !== true) return { ok: false, msg: 'Ohne Einwilligung kein Selfie.' };
  if (room.phase !== 'lobby') return { ok: false, msg: 'Die Runde läuft schon.' };
  if (!validFace(face)) return { ok: false, msg: 'Das Foto ist unvollständig angekommen. Bitte nochmal.' };
  p.face = face;
  p.consent = true;
  return { ok: true, player: p };
}

export function validFace(face) {
  return !!face && typeof face.imageDataUrl === 'string' && face.imageDataUrl.startsWith('data:image/')
    && Number.isFinite(face.width) && Number.isFinite(face.height)
    && Array.isArray(face.landmarks) && face.landmarks.length >= 468;
}

/** Spieler entfernen (verlässt selbst oder wird vom Host entfernt). Löscht auch sein Selfie. */
export function removePlayer(room, token) {
  const i = room.players.findIndex((p) => p.token === token);
  if (i < 0) return false;
  const gone = room.players[i];
  room.players.splice(i, 1);
  if (room.scores) delete room.scores[gone.id];
  // Fragen-Runde: Sie läuft ohne ihn weiter, seine Stimme fällt weg (Stimmen für ihn zählen nicht mehr).
  if (room.phase === 'frage' && room.poll && room.players.length >= MIN_PLAYERS) { delete room.poll.votes[gone.id]; return true; }
  if (room.phase === 'vorsatz' && room.vorsatz && room.players.length >= MIN_PLAYERS) { vorsatzWeg(room, gone); return true; }
  if (room.phase === 'runde' && room.runde && room.players.length >= minFuer(room.runde.mode)) { rundeWeg(room, gone); return true; }
  if (room.phase === 'rueckblick' && room.players.length >= MIN_PLAYERS) return true; // das Spiel ist schon vorbei
  if (room.phase !== 'lobby') backToLobby(room); // Zuteilung stimmt nicht mehr
  return true;
}

export function canStart(room, now) {
  const n = room.players.length;
  if (room.phase !== 'lobby') return { ok: false, why: 'Die Runde läuft schon.' };
  const min = minFuer(modeOf(room));
  if (n < min) return { ok: false, why: `Noch ${min - n} Spieler nötig (mindestens ${min}).` };
  if (n > MAX_PLAYERS) return { ok: false, why: `Zu viele Spieler (höchstens ${MAX_PLAYERS}).` };
  const noFace = brauchtGesicht(room) ? room.players.filter((p) => !p.face) : [];
  if (noFace.length) return { ok: false, why: `Selfie fehlt noch: ${noFace.map((p) => p.name).join(', ')}.` };
  const off = room.players.filter((p) => !isOnline(p, now));
  if (off.length) return { ok: false, why: `Nicht verbunden: ${off.map((p) => p.name).join(', ')}. Warten oder entfernen.` };
  return { ok: true, why: '' };
}

/** Mischt eine Kopie (Fisher-Yates). */
export function shuffle(list, rng = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Rotation A→B, B→C, C→A über eine Reihenfolge. Niemand bekommt sich selbst,
 * jedes Gesicht wird genau einmal gespielt. shift wandert mit der Runde,
 * damit man in Runde 2 nicht wieder denselben spielt.
 */
export function assignRotation(order, round = 0) {
  const n = order.length;
  if (n < 2) throw new Error('Mindestens 2 Spieler für eine Zuteilung.');
  const shift = 1 + (round % (n - 1));
  const map = {};
  for (let i = 0; i < n; i++) map[order[i]] = order[(i + shift) % n];
  return map;
}

// ---------- So geht’s: kurze Erklärung vor dem Spiel ----------
// Samet, 22.12.2026: „ich glaube nicht, dass jeder versteht direkt, wenn sie ein Spiel starten, worum es da geht.“
// Jeder liest es einmal pro Spielart. Beim nächsten Mal geht es sofort los, nur Neue lesen es noch.

export const REGELN = {
  wer: ['Eine Frage kommt, z. B. „Wer kommt immer zu spät?“', 'Jeder wählt geheim einen von euch.', 'Die meisten Stimmen? Dann verlierst du die Runde. Wer am Ende die meisten verloren hat, kriegt die Strafe.'],
  eo: ['Zwei Sachen stehen zur Wahl.', 'Jeder tippt geheim auf eine.', 'Die Minderheit muss sich erklären.'],
  vorsatz: ['Jeder schreibt geheim, was er 2027 besser machen will.', 'Ein Zettel nach dem anderen: Von wem ist der?', 'Dein eigener? Tipp irgendwen und bleib ernst. Jeder, der falsch rät, bringt dir einen Punkt.'],
  jahr: ['Eine Frage zu 2026 kommt, zum Beispiel „Wer hatte den peinlichsten Moment?“', 'Jeder wählt geheim einen von euch.', 'Die meisten Stimmen? Dann erzählst du.'],
  falsch: ['Alle sehen dasselbe Wort, z. B. „Pizza“. Nur einer sieht keins.', 'Reihum sagt jeder ein Wort dazu, z. B. „Käse“. Der Falsche blufft.', 'Dann streitet ihr: Wer hat nur so getan? Wer die meisten Runden verliert, kriegt am Ende die Strafe.'],
  gleich: ['Ein Bild und ein Wort kommen, dazu vier ähnliche Antworten.', 'Jeder tippt geheim, woran die anderen denken.', 'Nicht einig? Dann streitet ihr und tippt nochmal. Überreden bringt 2 Punkte, Nachgeben 1.'],
  gleichf: ['Ein Fußball-Wort kommt, dazu vier ähnliche Antworten.', 'Jeder tippt geheim, woran die anderen denken.', 'Nicht einig? Dann streitet ihr und tippt nochmal. Überreden bringt 2 Punkte, Nachgeben 1.'],
  elfer: ['Der Schütze wählt geheim eine Ecke.', 'Er sagt dem Tormann laut, wohin. Lügen ist erlaubt.', 'Das Duell kostet ein Leben. Ohne Leben bist du raus, die anderen spielen weiter. Wer zuerst raus ist, kriegt eure Strafe.'],
  bieten: ['Ihr wählt ein Paket, z. B. Essen. Dann kommt ein Thema wie „Pizzasorten“.', 'Reihum bietet ihr höher: „Ich nenne 6!“', 'Glaubst du es nicht? „Beweis es!“ Dann hat er 30 Sekunden, ein Dritter zählt.'],
  kartoffel: ['Da steht ein Anfang, z. B. „Salz und …“.', 'Sag laut, was fehlt, und gib die Kartoffel weiter. Manchmal darfst du sie werfen.','Wer sie hat, wenn die Zeit aus ist, verliert. Wann, weiß keiner.'],
  schaetzen: ['Alle sehen dieselbe Frage. Jeder tippt geheim seine Zahl.', 'Wer am weitesten daneben liegt, kriegt einen Strafpunkt.', 'Wer am Schluss die meisten hat, macht die Strafe. Alle zuhause? Ruft euch an.'],
  karte: ['Du bekommst das Gesicht von einem Freund und einen geheimen Auftrag.', 'Du spielst ihn 15 Sekunden lang nach.', 'Alle schauen die Clips und geben Punkte.'],
  frei: ['Du bekommst das Gesicht von einem Freund.', 'Du machst ihn 15 Sekunden lang nach, wie du willst.', 'Alle schauen die Clips und geben Punkte.'],
  alle: ['Einer von euch wird ausgelost. Ihr alle bekommt sein Gesicht.', 'Jeder macht ihn 15 Sekunden lang nach.', 'Er bewertet euch. Danach kommt seine Rache.'],
};
const hatGelesen = (room, id) => !!(room.gelesen && room.gelesen[modeOf(room)] && room.gelesen[modeOf(room)][id]);
/** Muss vor diesem Spiel noch jemand lesen, wie es geht? */
export function brauchtRegeln(room) { return room.players.some((p) => !hatGelesen(room, p.id)); }
export function startRegeln(room, now) {
  const check = canStart(room, now);
  if (check.ok) room.phase = 'regeln';
  return check;
}
export function gelesen(room, token) {
  const me = findPlayer(room, token);
  if (room.phase !== 'regeln' || !me) return false;
  const alle = (room.gelesen = room.gelesen || {}), m = modeOf(room);
  (alle[m] = alle[m] || {})[me.id] = true;
  return true;
}
export function regelnStatus(room, now) {
  const da = room.players.filter((p) => isOnline(p, now) || hatGelesen(room, p.id)), fehlt = da.filter((p) => !hatGelesen(room, p.id));
  return { expected: da.length, got: da.length - fehlt.length, all: da.length > 0 && !fehlt.length, missing: fehlt.map((p) => p.name) };
}
/** Fertig gelesen: jetzt wirklich starten. Wer überstimmt wurde, muss es beim nächsten Mal nicht nochmal sehen. */
export function regelnFertig(room, now, rng = Math.random) {
  if (room.phase !== 'regeln') return { ok: false, why: '' };
  for (const p of room.players) if (!hatGelesen(room, p.id)) gelesen(room, p.token);
  room.phase = 'lobby';
  return start(room, now, rng);
}

export function start(room, now, rng = Math.random, opts = {}) {
  const check = canStart(room, now);
  if (!check.ok) return check;
  // Die Reihenfolge wird nur beim ersten Start gemischt und dann behalten,
  // damit die Rotation über die Runden wirklich wechselt.
  // Zuteilung hängt an der Platz-Nummer, nicht am Gerät: Wer mit neuem Handy zurückkommt, behält sein Ziel.
  const ids = room.players.map((p) => p.id);
  const keep = room.order && room.order.length === ids.length && room.order.every((t) => ids.includes(t));
  // Neue Besetzung: neu mischen, Punkte auf 0. Die Runden-Nummer läuft weiter, damit ein alter Clip oder
  // eine alte Stimme nie zu einer neuen Runde passt.
  if (!keep) { room.order = shuffle(ids, rng); room.scores = {}; }
  const mode = modeOf(room);
  clearRound(room);
  if (QUIZ_MODES.includes(mode)) {
    room.assign = {};
    room.cards = {};
    room.phase = 'frage';
    if (mode === 'jahr') { room.pack = 'jahr'; room.poll = { n: 0 }; return { ok: nextPoll(room, rng, now).ok, why: '' }; } // die Fragen stehen fest, keine Abstimmung
    // Erst stimmen alle ab, welches Fragen-Paket kommt. Bei jedem neuen Start neu.
    room.pack = null;
    room.poll = { kind: 'paket', mode, q: null, n: 0, votes: {}, step: 'vote', result: null };
    return { ok: true, why: '' };
  }
  if (RUNDEN_MODI[mode]) { startRunde(room, mode, rng, now); return { ok: true, why: '' }; }
  if (mode === 'vorsatz') { startVorsatz(room, rng); return { ok: true, why: '' }; }
  if (mode === 'falsch') {
    room.assign = {};
    room.cards = {};
    room.phase = 'falsch';
    room.falschScore = {};
    room.falsch = { step: 'edition', n: 0, votes: {}, edition: null, imposter: null, result: null };
    return { ok: true, why: '' };
  }
  if (mode === 'alle') {
    const before = room.victim;
    const wish = opts.victim && playerById(room, opts.victim) ? opts.victim : null;
    room.victim = wish || drawVictim(room, before, rng);
    if (before && before !== room.victim && playerById(room, before)) room.lastVictim = before;
    const actors = room.order.filter((id) => id !== room.victim);
    room.assign = {};
    for (const id of actors) room.assign[id] = room.victim;
    room.cards = dealCards(actors, rng);
  } else {
    room.victim = null;
    room.assign = assignRotation(room.order, room.round);
    room.cards = mode === 'frei' ? {} : dealCards(room.order, rng);
  }
  room.phase = 'play';
  return { ok: true, why: '' };
}

/** Lost ein Opfer aus. Das letzte Opfer nur, wenn es keinen anderen gibt. */
function drawVictim(room, before, rng) {
  const ids = room.players.map((p) => p.id);
  const pool = ids.filter((id) => id !== before);
  const list = pool.length ? pool : ids;
  return list[Math.floor(rng() * list.length) % list.length];
}

// ---------- Rache (nur „Alle gegen einen“) ----------

/** Nach dem Finale: Das Opfer darf sich das nächste Opfer aussuchen. */
export function startRevenge(room) {
  if (modeOf(room) !== 'alle' || room.phase !== 'final') return { ok: false, why: 'Rache gibt es nur im Finale von „Alle gegen einen“.' };
  if (!playerById(room, room.victim)) return { ok: false, why: 'Das Opfer ist nicht mehr da.' };
  room.revenge = { from: room.victim, pick: null, step: 'choose' };
  room.phase = 'rache';
  return { ok: true, why: '' };
}

/** Wen das Opfer wählen darf: alle anderen, ohne das Opfer davor (wenn dann noch jemand übrig bleibt). */
export function revengeOptions(room) {
  const from = room.revenge ? room.revenge.from : room.victim;
  const others = room.players.filter((p) => p.id !== from);
  const fresh = others.filter((p) => p.id !== room.lastVictim);
  return (fresh.length ? fresh : others).map((p) => p.name);
}

/** Das Opfer wählt am Handy. Gilt nur einmal und nur für erlaubte Namen. */
export function pickRevenge(room, token, name) {
  const me = findPlayer(room, token);
  const r = room.revenge;
  if (room.phase !== 'rache' || !r || !me) return { ok: false, msg: 'Gerade keine Rache.' };
  if (me.id !== r.from) return { ok: false, msg: 'Nur das Opfer darf wählen.' };
  if (r.step !== 'choose') return { ok: false, msg: 'Die Wahl steht schon fest.' };
  if (!revengeOptions(room).includes(name)) return { ok: false, msg: 'Diese Person geht nicht.' };
  r.pick = name;
  r.step = 'countdown';
  return { ok: true };
}

/** Der Laptop wählt für das Opfer (z. B. wenn es offline ist). */
export function randomRevenge(room, rng = Math.random) {
  const r = room.revenge;
  if (room.phase !== 'rache' || !r || r.step !== 'choose') return { ok: false };
  const opts = revengeOptions(room);
  if (!opts.length) return { ok: false };
  r.pick = opts[Math.floor(rng() * opts.length) % opts.length];
  r.step = 'countdown';
  return { ok: true };
}

/** Nach dem Countdown: Jetzt dürfen alle sehen, wer dran ist. */
export function revealRevenge(room) {
  const r = room.revenge;
  if (room.phase !== 'rache' || !r || !r.pick) return { ok: false };
  r.step = 'reveal';
  return { ok: true };
}

// ---------- Fragen-Runden („Wer von uns?“, „Entweder-oder“) ----------

/** Nächste Frage, ohne Wiederholung, bis alle durch sind. */
export function nextPoll(room, rng = Math.random, now = null) {
  const mode = modeOf(room), kind = mode === 'jahr' ? 'wer' : mode;
  if (!QUIZ_MODES.includes(mode) || (room.phase !== 'frage')) return { ok: false };
  const pack = mode === 'jahr' ? 'jahr' : PACKS.includes(room.pack) ? room.pack : 'frech';
  const list = (kind === 'wer' ? WHO : EITHER)[pack];
  const askedKey = kind + ':' + pack;
  room.asked = room.asked || {};
  let used = (room.asked[askedKey] || []).filter((i) => Number.isInteger(i) && i >= 0 && i < list.length);
  if (used.length >= list.length) used = [];
  const free = [];
  for (let i = 0; i < list.length; i++) if (!used.includes(i)) free.push(i);
  const q = free[Math.floor(rng() * free.length) % free.length];
  used.push(q);
  room.asked[askedKey] = used;
  room.poll = { kind, pack, q, n: room.poll ? room.poll.n + 1 : 0, votes: {}, step: 'vote', result: null };
  if (kind === 'wer') {
    room.poll.bets = {};
    room.poll.jokers = {};
    // Alle sehen beim Wählen, worum es geht. Nie zweimal hintereinander dieselbe Strafe.
    if (!room.endStrafe) room.endStrafe = endStrafe(rng); // steht ab Frage 1 da, trifft aber erst am Schluss
    const zieh = (l) => { const list = [...l, ...l.filter((s) => STRAFEN_BESTE.includes(s))]; return list[Math.floor(rng() * list.length) % list.length]; };
    const doppelt = room.poll.n === room.doppeltBei;
    const alle = ERZAEHLEN.filter((s) => s !== room.letzteStrafe);
    // Erst alle anderen, dann wieder von vorne: So kommt keine Strafe zweimal, solange noch neue da sind.
    const neu = alle.filter((s) => !(room.strafenWeg || []).includes(s)), frei = neu.length >= (doppelt ? 2 : 1) ? neu : alle;
    if (frei === alle) room.strafenWeg = (room.strafenWeg || []).filter((s) => !alle.includes(s));
    if (mode !== 'jahr') { room.poll.strafe = room.endStrafe; if (doppelt) room.poll.strafe2 = ZAEHLT_DOPPELT; } else {
    room.poll.strafe = zieh(frei);
    // Doppelte Strafe: Beide stehen ab Beginn der Frage da (Regel: Die Strafe steht vor der Wahl fest).
    if (doppelt) room.poll.strafe2 = zieh(frei.filter((s) => s !== room.poll.strafe));
    room.letzteStrafe = room.poll.strafe2 || room.poll.strafe;
    room.strafenWeg = [...(room.strafenWeg || []), room.poll.strafe, room.poll.strafe2].filter(Boolean); }
    if (Number.isFinite(now)) room.poll.voteUntil = now + VOTE_MS + (doppelt ? DOPPELT_MS : 0);
    // Erste Frage: jetzt würfeln, wann sie kommt. Gesagt wird es keinem.
    if (!room.doppeltBei) room.doppeltBei = DOPPELT_VON + Math.floor(rng() * (DOPPELT_BIS - DOPPELT_VON + 1)) % (DOPPELT_BIS - DOPPELT_VON + 1);
  }
  return { ok: true };
}

/** Noch so viele ms zum Wählen (Host-Zeit). 0 = keine Zeit gesetzt oder abgelaufen. */
export function voteLeft(room, now) {
  const poll = room.poll;
  return poll && poll.step === 'vote' && Number.isFinite(poll.voteUntil) ? Math.max(0, poll.voteUntil - now) : 0;
}

function werVote(room, token) {
  const me = findPlayer(room, token);
  const poll = room.poll;
  if (room.phase !== 'frage' || !poll || !me || poll.kind !== 'wer') return { me: null, msg: 'Gerade keine Frage.' };
  if (poll.step !== 'vote') return { me: null, msg: 'Die Frage ist schon aufgelöst.' };
  return { me, poll };
}

/** Angst-Wette: wie viele Stimmen ich selbst bekomme. Umentscheiden geht bis zur Auflösung. */
export function castBet(room, token, bet) {
  const { me, poll, msg } = werVote(room, token);
  if (!me) return { ok: false, msg };
  if (!BETS.includes(bet)) return { ok: false, msg: 'Diese Wette gibt es nicht.' };
  poll.bets = poll.bets || {};
  poll.bets[me.id] = bet;
  return { ok: true };
}

/** Joker: einmal pro Runde. Wer ihn setzt und am meisten Stimmen bekommt, verliert die Runde nicht. */
export function useJoker(room, token) {
  const { me, poll, msg } = werVote(room, token);
  if (!me) return { ok: false, msg };
  room.jokerUsed = room.jokerUsed || {};
  if (room.jokerUsed[me.id]) return { ok: false, msg: 'Dein Joker ist schon weg.' };
  room.jokerUsed[me.id] = true;
  poll.jokers = poll.jokers || {};
  poll.jokers[me.id] = true;
  return { ok: true };
}

/** Geheime Wahl: bei „wer“ ein anderer Name, bei „eo“ 0 oder 1. Bis zur Auflösung darf man umentscheiden. */
export function castPick(room, token, choice) {
  const me = findPlayer(room, token);
  const poll = room.poll;
  if (room.phase !== 'frage' || !poll || !me) return { ok: false, msg: 'Gerade keine Frage.' };
  if (poll.step !== 'vote') return { ok: false, msg: 'Die Frage ist schon aufgelöst.' };
  if (poll.kind === 'paket') {
    if (!PACKS.includes(choice)) return { ok: false, msg: 'Dieses Paket gibt es nicht.' };
  } else if (poll.kind === 'wer') {
    if (typeof choice !== 'string' || choice === me.name || !room.players.some((p) => p.name === choice)) return { ok: false, msg: 'Diese Person geht nicht.' };
  } else if (choice !== 0 && choice !== 1) return { ok: false, msg: 'Ungültige Wahl.' };
  poll.votes[me.id] = choice;
  return { ok: true };
}

/** Wie viele schon gewählt haben. Gewartet wird nur auf Leute, die verbunden sind. */
export function pollStatus(room, now) {
  const poll = room.poll;
  if (!poll) return { expected: 0, got: 0, missing: [], all: false };
  const voters = room.players.filter((p) => isOnline(p, now) || poll.votes[p.id] !== undefined);
  const missing = voters.filter((p) => poll.votes[p.id] === undefined);
  return { expected: voters.length, got: voters.length - missing.length, missing: missing.map((p) => p.name), all: voters.length > 0 && !missing.length };
}

/** Auflösen. „wer“: Stimmen pro Name mit Wählern. „eo“: Namen pro Seite, die kleinere Seite muss sich erklären.
 *  now (Host-Zeit) startet die Diskussionszeit; ohne now gibt es keine Sperre (Tests). */
export function revealPoll(room, rng = Math.random, now = null) {
  const poll = room.poll;
  if (room.phase !== 'frage' || !poll) return null;
  if (poll.step === 'reveal') return poll.result;
  if (poll.kind === 'paket') {
    // Mehrheit gewinnt. Gleichstand (oder keiner hat gewählt): Zufall unter den Besten.
    const counts = PACKS.map((name) => ({ name, count: 0 }));
    for (const choice of Object.values(poll.votes)) { const c = counts.find((x) => x.name === choice); if (c) c.count += 1; }
    const max = Math.max(...counts.map((c) => c.count));
    const top = counts.filter((c) => c.count === max).map((c) => c.name);
    const winner = top[Math.floor(rng() * top.length) % top.length];
    counts.sort((a, b) => b.count - a.count || PACKS.indexOf(a.name) - PACKS.indexOf(b.name));
    room.pack = winner;
    poll.result = { counts, top: [winner], tie: top.length > 1 && max > 0, winner };
  } else if (poll.kind === 'wer') {
    // Wer wen gewählt hat, wird offen gezeigt (Feedback 20.12.2026: mehr Streit, länger diskutieren).
    const counts = room.players.map((p) => ({ name: p.name, count: 0, by: [] }));
    for (const [id, choice] of Object.entries(poll.votes)) {
      const c = counts.find((x) => x.name === choice);
      const voter = playerById(room, id);
      if (c) { c.count += 1; if (voter) c.by.push(voter.name); }
    }
    for (const c of counts) c.by.sort((a, b) => a.localeCompare(b, 'de'));
    counts.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'de'));
    const max = counts.length ? counts[0].count : 0;
    const top = max > 0 ? counts.filter((c) => c.count === max).map((c) => c.name) : [];
    const jokered = (name) => { const p = room.players.find((x) => x.name === name); return !!(p && poll.jokers && poll.jokers[p.id]); };
    // Angst-Wette: nur wer gewettet hat, kann danebenliegen. 3 heißt „drei oder mehr“.
    const bets = [];
    for (const p of room.players) {
      const bet = poll.bets ? poll.bets[p.id] : undefined;
      if (!BETS.includes(bet)) continue;
      const actual = (counts.find((c) => c.name === p.name) || { count: 0 }).count;
      bets.push({ name: p.name, bet, actual, ok: bet === 3 ? actual >= 3 : actual === bet });
    }
    // Feigling: verbunden, aber bis zum Auflösen nichts gewählt (nur wenn die Host-Zeit bekannt ist).
    const cowards = Number.isFinite(now) ? room.players.filter((p) => isOnline(p, now) && poll.votes[p.id] === undefined).map((p) => p.name) : [];
    poll.result = {
      counts, top, votes: Object.keys(poll.votes).length,
      accused: top.filter((n) => !jokered(n)), safe: top.filter(jokered), bets, cowards, knapp: knappheit(counts.map((c) => c.count)),
    };
  } else {
    const sides = [[], []];
    for (const p of room.players) if (poll.votes[p.id] === 0 || poll.votes[p.id] === 1) sides[poll.votes[p.id]].push(p.name);
    sides.forEach((s) => s.sort((a, b) => a.localeCompare(b, 'de')));
    const [a, b] = sides;
    const explain = a.length && b.length && a.length !== b.length ? (a.length < b.length ? a : b) : [];
    poll.result = { sides, explain: explain.slice(), knapp: knappheit([a.length, b.length]) };
  }
  poll.step = 'reveal';
  if (poll.kind !== 'paket') {
    if (Number.isFinite(now)) poll.discussUntil = now + DISCUSS_MS;
    // Wer in dieser Runde am öftesten dran war (für das Ende der Runde)
    if (poll.kind === 'wer') verlorenZaehlen(room, [...poll.result.accused, ...poll.result.bets.filter((b) => !b.ok).map((b) => b.name), ...poll.result.cowards], poll.strafe2 ? 2 : 1);
    room.quizTally = room.quizTally || {};
    const hit = poll.kind === 'wer' ? poll.result.top : poll.result.explain;
    for (const name of hit) room.quizTally[name] = (room.quizTally[name] || 0) + 1;
    merkeFrage(room);
  }
  return poll.result;
}

/** Wer jetzt dran ist: beim Jahresrückblick erzählen die Meistgewählten, die Strafe kommt erst nach der letzten Frage. */
function punishments(room, rng) {
  const poll = room.poll, l = [], ende = lastQuestion(room) ? amEnde(room, rng) : '';
  if (modeOf(room) === 'jahr') for (const n of (poll.result || {}).accused || []) l.push({ name: n, why: ['gewaehlt'], strafe: poll.strafe, ...(poll.strafe2 ? { strafe2: poll.strafe2 } : {}) });
  if (!ende) return l; const x = l.find((y) => y.name === ende); if (x) { x.why.push('ende'); x.strafe2 = room.endStrafe; } else l.unshift({ name: ende, why: ['ende'], strafe: room.endStrafe }); return l;
}
/** Kommt nach dieser Auflösung noch ein Bildschirm mit Strafe oder Geschichte? */
export function strafeKommt(room) { const p = room.poll; return !!p && p.kind === 'wer' && !!p.result && ((modeOf(room) === 'jahr' && p.result.accused.length > 0) || (lastQuestion(room) && hinten(room).zahl > 0)); }

/** Nach dem Auflösen von „Wer von uns?“: 'strafe' (jemand ist dran) oder 'next' (nichts zu tun, nächste Frage). */
export function afterReveal(room, rng = Math.random) {
  const poll = room.poll;
  if (room.phase !== 'frage' || !poll || poll.kind !== 'wer' || poll.step !== 'reveal' || !poll.result) return 'next';
  poll.punished = punishments(room, rng);
  if (!poll.punished.length) return 'next';
  merkeStrafen(room, poll.punished);
  poll.step = 'strafe';
  return 'strafe';
}

/** Diese Frage ist die letzte der Runde. */
export function lastQuestion(room) {
  return !!(room.poll && room.poll.kind !== 'paket' && room.poll.n >= QUIZ_QUESTIONS);
}

/** Noch so viele ms Diskussion (Host-Zeit). */
export function discussLeft(room, now) {
  const poll = room.poll;
  return poll && poll.step === 'reveal' && Number.isFinite(poll.discussUntil) ? Math.max(0, poll.discussUntil - now) : 0;
}

/** Am öftesten dran in dieser Runde: Namen mit der höchsten Zahl. */
export function quizVictims(room) {
  const t = room.quizTally || {};
  const max = Math.max(0, ...Object.values(t));
  return { names: max ? Object.keys(t).filter((n) => t[n] === max).sort((a, b) => a.localeCompare(b, 'de')) : [], count: max };
}

/** Die Frage, wie sie auf dem Bildschirm steht. */
export function pollQuestion(poll) {
  if (!poll) return null;
  if (poll.kind === 'paket') return 'Welche Fragen wollt ihr?';
  const pack = ALLE_PACKS.includes(poll.pack) ? poll.pack : 'frech';
  return poll.kind === 'wer' ? WHO[pack][poll.q] : EITHER[pack][poll.q];
}

// ---------- Knappe Ergebnisse und Rückblick (22.12.2026) ----------

/** 'gleich' (Gleichstand vorne), 'eine' (genau eine Stimme Unterschied) oder null. Zählt erst ab 3 Stimmen. */
export function knappheit(zahlen) {
  const z = zahlen.slice().sort((a, b) => b - a);
  if (z.reduce((s, x) => s + x, 0) < 3) return null;
  const d = z[0] - (z[1] || 0);
  return d === 0 ? 'gleich' : d === 1 ? 'eine' : null;
}

const alphabet = (list) => list.slice().sort((a, b) => a.localeCompare(b, 'de'));

/** Was in diesem Spiel passiert ist. Nur gezählt, nie bewertet. */
function abend(room) {
  if (!room.abend) room.abend = { fragen: 0, allein: {}, luegner: {}, detektiv: {}, dran: {}, knapp: null, strafen: [], doppelt: null };
  return room.abend;
}

/** Merkt sich die knappste Abstimmung mit mindestens 3 Stimmen und höchstens 2 Stimmen Unterschied. */
function merkeKnapp(room, frage, gruppen) {
  const a = abend(room);
  const g = gruppen.filter((x) => x.zahl > 0).sort((x, y) => y.zahl - x.zahl);
  const gesamt = g.reduce((s, x) => s + x.zahl, 0);
  if (gesamt < 3 || !g.length) return;
  const max = g[0].zahl, zweite = g.find((x) => x.zahl < max);
  const vorne = g.filter((x) => x.zahl === max);
  const unterschied = vorne.length > 1 ? 0 : max - (zweite ? zweite.zahl : 0);
  if (unterschied > 2) return;
  if (a.knapp && (a.knapp.unterschied < unterschied || (a.knapp.unterschied === unterschied && a.knapp.gesamt >= gesamt))) return;
  a.knapp = { frage, unterschied, gesamt, max, vorne: vorne.map((x) => x.name), zahl2: zweite ? zweite.zahl : 0, dahinter: zweite ? g.filter((x) => x.zahl === zweite.zahl).map((x) => x.name) : [] };
}

function merkeFrage(room) {
  const a = abend(room), poll = room.poll, r = poll.result, q = pollQuestion(poll);
  a.fragen += 1;
  if (poll.kind === 'wer') { merkeKnapp(room, q, r.counts.map((c) => ({ name: c.name, zahl: c.count }))); return; }
  merkeKnapp(room, 'Was nimmst du?', r.sides.map((s, i) => ({ name: `„${q[i]}“`, zahl: s.length })));
  if (r.explain.length === 1) a.allein[r.explain[0]] = (a.allein[r.explain[0]] || 0) + 1;
}

function merkeStrafen(room, punished) {
  const a = abend(room);
  for (const x of punished) a.strafen.push({ name: x.name, strafe: x.strafe });
  const d = punished.filter((x) => x.strafe2 && !x.why.includes('ende'));
  if (d.length) a.doppelt = { namen: d.map((x) => x.name), strafen: [d[0].strafe, d[0].strafe2] };
}

/** Die Höchsten einer Zählung: { namen, zahl } oder null, wenn nichts gezählt wurde. */
function hoechste(zaehlung) {
  const max = Math.max(0, ...Object.values(zaehlung || {}));
  return max ? { namen: alphabet(Object.keys(zaehlung).filter((n) => zaehlung[n] === max)), zahl: max } : null;
}

/** Gibt es etwas zum Zurückschauen? Hat nie jemand gewählt, geht es ohne Rückblick weiter. */
export function hatRueckblick(room) {
  const a = room.abend;
  return !!a && !!(a.knapp || a.strafen.length || hoechste(a.luegner) || hoechste(a.detektiv) || hoechste(room.quizTally) || hoechste(a.dran));
}

/** Die Karten des Rückblicks. Die wichtigste (am öftesten dran) kommt zuletzt. */
function rueckKarten(room, mode, rng) {
  const a = abend(room), karten = [];
  // Mehr als drei gleichauf: die Zahl groß, die Namen klein darunter
  const karte = (art, titel, h, text) => karten.push({ art, titel, namen: h.namen.slice(), gross: h.namen.length > 3 ? `${h.namen.length} gleichauf` : h.namen.join(' & '), text: (h.namen.length > 3 ? h.namen.join(', ') + ': ' : '') + text });
  if (a.knapp) {
    const k = a.knapp, liste = (l) => l.join(' & ');
    const wer = k.unterschied === 0 ? `${liste(k.vorne)}, je ${k.max} Stimme${k.max > 1 ? 'n' : ''}` : `${liste(k.vorne)} vor ${liste(k.dahinter) || 'niemandem'}`;
    karten.push({ art: 'knapp', titel: 'Am knappsten', namen: [], gross: k.unterschied === 0 ? 'Gleichstand' : `${k.max} zu ${k.zahl2}`, text: mode === 'eo' ? wer : `${k.frage} ${wer}.` });
  }
  if (a.doppelt) karte('doppelt', 'Die doppelte Strafe ging an', { namen: a.doppelt.namen }, a.doppelt.strafen.join(' Und: '));
  else if (a.strafen.length) {
    const s = a.strafen[Math.floor(rng() * a.strafen.length) % a.strafen.length];
    karte('strafe', a.strafen.length > 1 ? 'Eine Strafe von heute, vom Zufall gezogen' : 'Die Strafe ging an', { namen: [s.name] }, s.strafe);
  }
  const l = hoechste(a.luegner), d = hoechste(a.detektiv);
  if (l) karte('luegner', 'Bester Lügner', l, `${l.zahl}× davongekommen`);
  if (d) karte('detektiv', 'Bester Detektiv', d, `${d.zahl}× den Falschen erkannt`);
  const allein = hoechste(a.allein), dran = hoechste(mode === 'falsch' ? a.dran : room.quizTally);
  const gleich = allein && dran && allein.zahl === dran.zahl && allein.namen.join() === dran.namen.join();
  if (dran && !gleich) karte('dran', mode === 'eo' ? 'Am öftesten in der Minderheit' : 'Am öftesten dran', dran, `${dran.zahl}× in ${a.fragen} ${mode === 'falsch' ? 'Runde' : 'Frage'}${a.fragen > 1 ? 'n' : ''}`);
  if (allein) karte('allein', 'Am öftesten ganz allein', allein, `${allein.zahl}× gegen alle anderen`);
  return karten;
}

/** Nach der letzten Frage oder Runde. false: nichts zu zeigen. */
export function startRueckblick(room, rng = Math.random) {
  if (!['frage', 'falsch'].includes(room.phase) || !hatRueckblick(room)) return false;
  const mode = modeOf(room);
  const karten = rueckKarten(room, mode, rng);
  if (!karten.length) return false;
  room.rueck = { mode, karten, i: 0 };
  room.poll = null; room.falsch = null;
  room.phase = 'rueckblick';
  return true;
}

/** Nächste Karte. alles = true springt ans Ende (Übersicht). Gibt true zurück, wenn alle Karten durch sind. */
export function rueckWeiter(room, alles = false) {
  const r = room.rueck;
  if (room.phase !== 'rueckblick' || !r) return false;
  r.i = alles ? r.karten.length : Math.min(r.karten.length, r.i + 1);
  return r.i >= r.karten.length;
}

function clearRound(room) {
  room.abend = null;
  room.rueck = null;
  room.doppeltBei = null; room.konto = null; room.endStrafe = null;
  room.poll = null;
  room.falsch = null;
  room.vorsatz = null;
  room.runde = null;
  room.jokerUsed = {};
  room.quizTally = {};
  room.revenge = null;
  room.clips = {};
  room.swapped = {};
  room.show = null;
  room.results = {};
}

/** Zieht die Punkte der laufenden Premiere wieder ab (Abbruch oder Neuladen mitten in der Premiere). */
export function undoResults(room) {
  for (const [id, r] of Object.entries(room.results || {})) {
    if (room.scores[id] !== undefined) room.scores[id] = Math.max(0, room.scores[id] - (r.points || 0));
  }
  room.results = {};
}

/** Spieler ohne Selfie, die seit einer halben Minute weg sind, räumt die Lobby von selbst ab. */
export function pruneGhosts(room, now, after = brauchtGesicht(room) ? 30000 : 300000) {
  if (room.phase !== 'lobby') return [];
  const gone = room.players.filter((p) => !p.face && !isOnline(p, now) && now - Math.max(p.goneAt || 0, p.lastSeen || 0) > after);
  for (const p of gone) removePlayer(room, p.token);
  return gone;
}

/** Runde beenden. Die Punkte bleiben, solange dieselben Leute weiterspielen. */
export function backToLobby(room) {
  // Premiere abgebrochen: Die Punkte dieser halben Premiere zählen nicht.
  if (room.phase === 'premiere') undoResults(room);
  if (room.phase !== 'lobby') room.round += 1;
  room.phase = 'lobby';
  room.assign = {};
  room.cards = {};
  clearRound(room);
}

/** Nächste Runde mit denselben Leuten: neue Zuteilung, neue Karten, Punkte bleiben. */
export function nextRound(room, now, rng = Math.random) {
  // Rache entschieden: Das gewählte Opfer ist in der nächsten Runde dran.
  const r = room.revenge;
  const chosen = r && r.pick ? room.players.find((p) => p.name === r.pick) : null;
  backToLobby(room);
  return start(room, now, rng, { victim: chosen ? chosen.id : null });
}

/** Was alle sehen dürfen: Namen und Status, keine Gesichter, keine Zuteilung. */
export function publicLobby(room, now) {
  return {
    code: room.code,
    phase: room.phase,
    mode: modeOf(room),
    // Wen alle spielen, darf jeder wissen (steht ja auch groß am Bildschirm).
    victim: modeOf(room) === 'alle' && room.phase === 'play' && playerById(room, room.victim) ? playerById(room, room.victim).name : null,
    theme: THEMES.includes(room.theme) ? room.theme : 'nacht',
    // Gibt es einen großen Bildschirm? Ohne ihn zeigen die Handys die Knöpfe zum Steuern.
    tv: room.tv !== false,
    clips: PHONE_CLIPS.includes(room.phoneClips) ? room.phoneClips : 'stumm',
    min: minFuer(modeOf(room)),
    max: MAX_PLAYERS,
    players: room.players.map((p) => ({ name: p.name, ready: !!p.face || !brauchtGesicht(room), online: isOnline(p, now), clip: !!(room.clips && room.clips[p.id]) })),
  };
}

/** Was genau ein Spieler heimlich bekommt: Name und Gesicht seines Ziels und seine Aufgabenkarte. */
export function assignmentFor(room, token) {
  if (room.phase !== 'play') return null;
  const me = findPlayer(room, token);
  const target = me && playerById(room, room.assign[me.id]);
  if (!target || !target.face) return null;
  const card = cardText((room.cards || {})[me.id]);
  return { round: room.round, target: { name: target.name, face: target.face }, card, mode: modeOf(room) };
}

// ---------- Aufgabe tauschen (Veto) ----------

/** Einmal pro Runde darf jeder seine Aufgabe tauschen, solange sein Clip noch nicht da ist. */
export function swapCard(room, token, rng = Math.random, count = CARDS.length) {
  const me = findPlayer(room, token);
  if (!me || room.phase !== 'play') return { ok: false, msg: 'Gerade nicht möglich.' };
  if (room.mode === 'frei') return { ok: false, msg: 'In dieser Spiel-Art gibt es keine Aufgabe.' };
  if (!room.assign[me.id]) return { ok: false, msg: 'Du drehst in dieser Runde nicht.' };
  if (room.clips[me.id]) return { ok: false, msg: 'Dein Clip ist schon da.' };
  if (room.swapped[me.id]) return { ok: false, msg: 'Du hast schon einmal getauscht.' };
  const used = new Set(Object.values(room.cards));
  const free = [];
  for (let i = 0; i < count; i++) if (!used.has(i)) free.push(i);
  if (!free.length) return { ok: false, msg: 'Keine andere Aufgabe mehr da.' };
  // Regel: Jede Runde hat mindestens eine Ausreden-Karte. Halte ich die einzige, bekomme ich wieder eine.
  const excuses = Math.min(EXCUSE_COUNT, count);
  const others = Object.entries(room.cards).some(([id, c]) => id !== me.id && c < excuses);
  const pool = room.cards[me.id] < excuses && !others && free.some((i) => i < excuses) ? free.filter((i) => i < excuses) : free;
  const pick = pool[Math.floor(rng() * pool.length)];
  room.cards[me.id] = pick;
  room.swapped[me.id] = true;
  return { ok: true, card: cardText(pick) };
}

// ---------- Clips ----------

/** Merkt sich, dass der Clip eines Spielers angekommen ist. Der Clip selbst liegt nur im Speicher des Host-Tabs. */
export function setClip(room, token, round) {
  const me = findPlayer(room, token);
  if (!me) return { ok: false, msg: 'Spieler unbekannt.' };
  if (room.phase !== 'play') return { ok: false, msg: 'Die Aufnahme-Zeit ist vorbei.' };
  if (round !== room.round) return { ok: false, msg: 'Der Clip gehört zu einer alten Runde.' };
  if (!room.assign[me.id]) return { ok: false, msg: 'Du spielst in dieser Runde nicht mit.' };
  room.clips[me.id] = true;
  return { ok: true, player: me };
}

/** Wie viele Clips da sind und wer noch dreht. */
export function clipStatus(room) {
  const playing = room.players.filter((p) => room.assign[p.id]);
  const missing = playing.filter((p) => !room.clips[p.id]);
  return { have: playing.length - missing.length, total: playing.length, missing: missing.map((p) => p.name) };
}

// ---------- Premiere und Wertung ----------

/** Zeigt die Clips in zufälliger Reihenfolge. Geht ab einem Clip. */
export function startPremiere(room, rng = Math.random) {
  if (room.phase !== 'play') return { ok: false, why: 'Gerade läuft keine Aufnahme.' };
  const ids = (room.order || []).filter((id) => room.clips[id] && playerById(room, id));
  if (!ids.length) return { ok: false, why: 'Noch kein Clip da.' };
  room.show = { order: shuffle(ids, rng), index: 0, step: 'vote', votes: {} };
  room.results = {};
  room.phase = 'premiere';
  return { ok: true, why: '' };
}

/** Der Clip, der gerade läuft: wer spielt wen, mit welcher Aufgabe. */
export function currentClip(room) {
  if (room.phase !== 'premiere' || !room.show) return null;
  const actorId = room.show.order[room.show.index];
  const actor = playerById(room, actorId);
  const target = playerById(room, room.assign[actorId]);
  if (!actor || !target) return null;
  return {
    actorId, actor: actor.name, targetId: target.id, target: target.name,
    card: cardText((room.cards || {})[actorId]),
    index: room.show.index, total: room.show.order.length, step: room.show.step,
  };
}

/** Stimme abgeben: „Wie sehr ist das X?“ (0–100) und ob man gelacht hat. Für den eigenen Clip stimmt man nicht. */
export function castVote(room, token, percent, laugh) {
  const clip = currentClip(room);
  const me = findPlayer(room, token);
  if (!clip || !me) return { ok: false, msg: 'Gerade läuft kein Clip.' };
  if (clip.step !== 'vote') return { ok: false, msg: 'Die Wertung ist schon zu.' };
  if (me.id === clip.actorId) return { ok: false, msg: 'Für den eigenen Clip stimmst du nicht ab.' };
  if (typeof percent !== 'number' || !Number.isFinite(percent)) return { ok: false, msg: 'Ungültige Stimme.' };
  const weight = modeOf(room) === 'alle' && me.id === room.victim ? JUDGE_WEIGHT : 1;
  room.show.votes[me.id] = { percent: Math.round(Math.min(100, Math.max(0, percent))), laugh: laugh === true, weight };
  return { ok: true };
}

/** Wer abstimmen soll (alle, die online sind, außer dem Spieler im Clip) und wer schon hat. */
export function voteStatus(room, now) {
  const clip = currentClip(room);
  if (!clip) return { expected: 0, got: 0, missing: [], all: false };
  // Wer schon abgestimmt hat, zählt mit, auch wenn er gerade offline ist. Gewartet wird nur auf Leute, die da sind.
  const voters = room.players.filter((p) => p.id !== clip.actorId && (isOnline(p, now) || room.show.votes[p.id]));
  const missing = voters.filter((p) => !room.show.votes[p.id]);
  const got = voters.length - missing.length;
  return { expected: voters.length, got, missing: missing.map((p) => p.name), all: voters.length > 0 && missing.length === 0 };
}

/** Wertung schließen: Durchschnitt in Prozent plus Punkte für Lacher. Zählt die Punkte aufs Konto. */
export function closeVote(room) {
  const clip = currentClip(room);
  if (!clip) return null;
  if (clip.step === 'result') return room.results[clip.actorId];
  const votes = Object.values(room.show.votes);
  const w = (v) => (Number.isFinite(v.weight) && v.weight > 0 ? v.weight : 1);
  const sum = votes.reduce((s, v) => s + w(v), 0);
  const percent = sum ? Math.round(votes.reduce((s, v) => s + v.percent * w(v), 0) / sum) : 0;
  const laughs = votes.filter((v) => v.laugh).length;
  const result = { percent, laughs, votes: votes.length, points: percent + laughs * LAUGH_POINTS };
  room.results[clip.actorId] = result;
  room.scores[clip.actorId] = (room.scores[clip.actorId] || 0) + result.points;
  room.show.step = 'result';
  return result;
}

/** Nächster Clip, oder nach dem letzten das Finale. Schließt vorher die Wertung, falls noch offen. */
export function nextClip(room) {
  if (room.phase !== 'premiere' || !room.show) return { ok: false };
  closeVote(room);
  if (room.show.index + 1 < room.show.order.length) {
    room.show.index += 1;
    room.show.step = 'vote';
    room.show.votes = {};
    return { ok: true, final: false };
  }
  room.phase = 'final';
  return { ok: true, final: true };
}

/** Tabelle nach Gesamtpunkten, dazu die Auszeichnungen dieser Runde. */
/** Zeiten fürs Podest im Finale, in Sekunden: erster Platz fährt hoch, Abstand zum nächsten, bis er oben steht. */
export const PODIUM = { first: 0.5, step: 0.9, settle: 0.6 };

/**
 * Das Podest: die besten drei mit Punkten (top) und in welcher Reihenfolge die Plätze enthüllt werden (steps,
 * schlechtester zuerst, gleiche Plätze zusammen). table kommt aus standings() oder vom Host ans Handy.
 */
export function podium(table) {
  // Platz 1 bis 3. Teilen sich mehrere den dritten Platz, stehen alle oben (kein Abschneiden nach dem Alphabet).
  const top = (Array.isArray(table) ? table : []).filter((r) => r && r.points > 0 && r.place <= 3);
  const steps = [...new Set(top.map((r) => r.place))].sort((a, b) => b - a);
  return { top, steps };
}

/** Sekunden, bis der Sieger auf dem Podest steht. 0, wenn niemand Punkte hat. Handy und Host rechnen gleich. */
export function podiumSeconds(table) {
  const { steps } = podium(table);
  return steps.length ? Math.round((PODIUM.first + (steps.length - 1) * PODIUM.step + PODIUM.settle) * 10) / 10 : 0;
}

export function standings(room) {
  const table = room.players
    .map((p) => ({ id: p.id, name: p.name, points: (room.scores || {})[p.id] || 0, round: (room.results || {})[p.id] || null }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'de'));
  let place = 0, last = null;
  table.forEach((row, i) => { if (row.points !== last) { place = i + 1; last = row.points; } row.place = place; });
  const played = table.filter((r) => r.round);
  const best = (key) => {
    const top = played.reduce((m, r) => Math.max(m, r.round[key]), 0);
    return top > 0 ? played.filter((r) => r.round[key] === top).map((r) => r.name) : [];
  };
  return { table, awards: { imitation: best('percent'), laughs: best('laughs') } };
}

/** Was ein Handy über den Stand der Runde wissen darf. Keine Stimmen anderer, keine Zuteilung anderer. */
export function stageFor(room, token, now) {
  const me = findPlayer(room, token);
  if (!me || room.phase === 'lobby') return null;
  const judge = modeOf(room) === 'alle' && me.id === room.victim;
  if (room.phase === 'play') {
    const victim = modeOf(room) === 'alle' ? playerById(room, room.victim) : null;
    return { phase: 'play', round: room.round, haveClip: !!room.clips[me.id], canSwap: !judge && room.mode !== 'frei' && !room.swapped[me.id] && !room.clips[me.id], judge, victim: victim ? victim.name : null };
  }
  if (room.phase === 'frage') {
    const poll = room.poll;
    if (!poll) return null;
    const ps = pollStatus(room, now);
    const out = { phase: 'frage', round: room.round, kind: poll.kind, mode: modeOf(room), pack: poll.pack || null, n: poll.n, q: pollQuestion(poll), step: poll.step, mine: poll.votes[me.id] === undefined ? null : poll.votes[me.id], got: ps.got, expected: ps.expected };
    if (poll.kind === 'wer') out.options = room.players.filter((p) => p.id !== me.id).map((p) => p.name);
    if (poll.kind === 'paket') out.options = PACKS.slice();
    if (poll.kind === 'wer') {
      out.bet = poll.bets && BETS.includes(poll.bets[me.id]) ? poll.bets[me.id] : null;
      out.joker = !!(poll.jokers && poll.jokers[me.id]);
      out.jokerLeft = !(room.jokerUsed && room.jokerUsed[me.id]);
      out.voteLeft = voteLeft(room, now);
    }
    if (poll.kind === 'wer') { out.strafe = poll.strafe || null; out.strafe2 = poll.strafe2 || null; }
    if (poll.step === 'strafe') {
      out.punished = (poll.punished || []).map((x) => ({ name: x.name, why: x.why.slice(), strafe: x.strafe, strafe2: x.strafe2 || null }));
      out.last = lastQuestion(room);
      if (out.last) { out.victims = quizVictims(room); out.rueck = hatRueckblick(room); }
    }
    if (poll.step === 'reveal' && poll.kind !== 'paket') {
      out.discussLeft = discussLeft(room, now); out.strafeKommt = strafeKommt(room); out.hinten = hinten(room);
      out.last = lastQuestion(room);
      if (out.last) { out.victims = quizVictims(room); out.rueck = hatRueckblick(room); }
    }
    if (poll.step !== 'vote' && poll.result) {
      out.result = poll.kind === 'paket'
        ? { counts: poll.result.counts.map((c) => ({ name: c.name, count: c.count })), top: poll.result.top.slice(), tie: !!poll.result.tie }
        : poll.kind === 'wer'
        ? { counts: poll.result.counts.map((c) => ({ name: c.name, count: c.count, by: (c.by || []).slice() })), top: poll.result.top.slice(),
            accused: (poll.result.accused || []).slice(), safe: (poll.result.safe || []).slice(),
            bets: (poll.result.bets || []).map((b) => ({ ...b })), cowards: (poll.result.cowards || []).slice(), knapp: poll.result.knapp || null }
        : { sides: poll.result.sides.map((s) => s.slice()), explain: poll.result.explain.slice(), knapp: poll.result.knapp || null };
    }
    return out;
  }
  if (room.phase === 'regeln') {
    const st = regelnStatus(room, now);
    return { phase: 'regeln', round: room.round, mode: modeOf(room), mine: hatGelesen(room, me.id), got: st.got, expected: st.expected, missing: st.missing };
  }
  if (room.phase === 'falsch') return room.falsch ? falschStage(room, me, now) : null;
  if (room.phase === 'runde') return room.runde ? rundeStage(room, me, now) : null;
  if (room.phase === 'vorsatz') return room.vorsatz ? vorsatzStage(room, me, now) : null;
  if (room.phase === 'rueckblick') return room.rueck ? { phase: 'rueckblick', round: room.round, mode: room.rueck.mode, i: room.rueck.i, karten: room.rueck.karten.map((k) => ({ ...k, namen: k.namen.slice() })) } : null;
  if (room.phase === 'rache') {
    const r = room.revenge;
    const from = r && playerById(room, r.from);
    if (!r || !from) return null;
    const out = { phase: 'rache', round: room.round, from: from.name, me: me.id === r.from, step: r.step };
    if (out.me && r.step === 'choose') out.options = revengeOptions(room);
    if (r.step === 'reveal') out.pick = r.pick;
    return out;
  }
  if (room.phase === 'premiere') {
    const clip = currentClip(room);
    if (!clip) return null;
    const out = {
      phase: 'premiere', round: room.round, index: clip.index, total: clip.total, step: clip.step,
      actor: clip.actor, target: clip.target, mine: clip.actorId === me.id, voted: !!room.show.votes[me.id],
      card: clip.card, judge,
      // Für die Clips am Handy: ob sie dort laufen sollen und an welcher Stelle mein eigener kommt (-1 = keiner).
      clips: PHONE_CLIPS.includes(room.phoneClips) ? room.phoneClips : 'stumm',
      myIndex: room.show.order.indexOf(me.id),
    };
    if (clip.step === 'vote') { const vs = voteStatus(room, now); out.got = vs.got; out.expected = vs.expected; }
    if (clip.step === 'result') {
      const r = room.results[clip.actorId];
      out.result = { percent: r.percent, laughs: r.laughs, points: r.points };
    }
    return out;
  }
  const { table, awards } = standings(room);
  const row = table.find((r) => r.id === me.id);
  return {
    phase: 'final', round: room.round, place: row ? row.place : 0, points: row ? row.points : 0,
    table: table.map((r) => ({ name: r.name, points: r.points, place: r.place })), awards,
  };
}


// ---------- Der Falsche (Imposter, 20.12.2026) ----------
// Alle sehen dasselbe geheime Wort, nur der Falsche nicht. Reihum sagt jeder ein Wort dazu, dann wird abgestimmt.
// Erwischt: Der Falsche darf das Wort raten und sich so retten. Nicht erwischt: Wer falsch getippt hat, kassiert.

export const FALSCH_ROUNDS = 5;        // Runden pro Spiel
export const FALSCH_VOTE_MS = 30000;   // Zeit zum Abstimmen (Samet, 22.12.2026: vorher zu kurz)
export const WORT_RUNDEN = 2;          // so oft sagt jeder reihum ein Wort, erst danach wird gestritten
/** Streitzeit: üblich sind bei solchen Spielen 1 bis 2 Minuten, mit mehr Leuten mehr. 4 Leute = 100 s, 8 = 140 s. */
export const streitMs = (n) => Math.min(150000, 60000 + 10000 * n);
export const GUESS_MS = 20000;         // Zeit, das Wort zu raten
export const GUESS_OPTIONS = 6;        // so viele Wörter stehen beim Raten zur Wahl
export const FALSCH_STEPS = ['edition', 'wort', 'reden', 'streit', 'vote', 'reveal', 'raten', 'ende'];

function falschOk(room) { return room.phase === 'falsch' && room.falsch; }

/** Neue Runde: neuer Falscher, neues Wort aus der Edition, neue Reihenfolge. */
function newFalschRound(room, rng) {
  const f = room.falsch;
  const ids = room.players.map((p) => p.id);
  const pool = ids.length > 1 ? ids.filter((id) => id !== f.lastImposter) : ids;
  const imposter = pool[Math.floor(rng() * pool.length) % pool.length];
  const list = WORDS[f.edition] || WORDS[EDITIONS[0]];
  room.falschUsed = room.falschUsed || {};
  let used = (room.falschUsed[f.edition] || []).filter((i) => Number.isInteger(i) && i >= 0 && i < list.length);
  if (used.length >= list.length) used = [];
  const free = [];
  for (let i = 0; i < list.length; i++) if (!used.includes(i)) free.push(i);
  const wi = free[Math.floor(rng() * free.length) % free.length];
  used.push(wi);
  room.falschUsed[f.edition] = used;
  const word = list[wi];
  const decoys = shuffle(list.filter((w) => w !== word), rng).slice(0, GUESS_OPTIONS - 1);
  let order = shuffle(ids, rng);
  // Der Falsche fängt nie an: Er soll erst hören, was die anderen sagen.
  if (order.length > 1 && order[0] === imposter) order = order.slice(1).concat(order[0]);
  Object.assign(f, {
    step: 'wort', n: f.n + 1, imposter, word, options: shuffle([word, ...decoys], rng), order,
    votes: {}, dran: 0, fertig: {}, streitUntil: null, voteUntil: null, guess: null, guessUntil: null, result: null, lastImposter: imposter,
  });
}

/** Eingabe vom Handy. a: 'edition' (Thema), 'vote' (Name), 'guess' (Index eines Worts, nur der Falsche). */
export function castFalsch(room, token, a, choice, now = null) {
  const me = findPlayer(room, token);
  if (!falschOk(room) || !me) return { ok: false, msg: 'Gerade läuft „Der Falsche“ nicht.' };
  const f = room.falsch;
  if (a === 'edition') {
    if (f.step !== 'edition' || !EDITIONS.includes(choice)) return { ok: false, msg: 'Gerade keine Themen-Wahl.' };
    f.votes[me.id] = choice;
    return { ok: true };
  }
  if (a === 'gesehen' || a === 'bereit') { // Wort angeschaut, oder genug gestritten
    if (f.step !== (a === 'gesehen' ? 'wort' : 'streit')) return { ok: false, msg: 'Gerade nicht.' };
    f.fertig[me.id] = true;
    return { ok: true };
  }
  if (a === 'gesagt') { // nur wer dran ist, und nur für genau diesen Zug (doppelt tippen überspringt niemanden)
    if (f.step !== 'reden' || choice !== String(f.dran) || f.order[f.dran % f.order.length] !== me.id) return { ok: false, msg: 'Du bist gerade nicht dran.' };
    redeWeiter(room, now);
    return { ok: true };
  }
  if (a === 'vote') {
    if (f.step !== 'vote') return { ok: false, msg: 'Gerade wird nicht abgestimmt.' };
    if (typeof choice !== 'string' || choice === me.name || !room.players.some((p) => p.name === choice)) return { ok: false, msg: 'Diese Person geht nicht.' };
    f.votes[me.id] = choice;
    return { ok: true };
  }
  if (a === 'guess') {
    if (f.step !== 'raten' || me.id !== f.imposter) return { ok: false, msg: 'Nur der Falsche darf raten.' };
    if (f.guess !== null) return { ok: false, msg: 'Du hast schon geraten.' };
    if (!Number.isInteger(choice) || choice < 0 || choice >= f.options.length) return { ok: false, msg: 'Dieses Wort gibt es nicht.' };
    f.guess = choice;
    return { ok: true };
  }
  return { ok: false, msg: 'Unbekannt.' };
}

/** Der Nächste ist dran. Nach zwei Runden beginnt der Streit. */
function redeWeiter(room, now) {
  const f = room.falsch;
  f.dran += 1;
  if (f.dran < f.order.length * WORT_RUNDEN) return;
  f.step = 'streit'; f.fertig = {};
  f.streitUntil = Number.isFinite(now) ? now + streitMs(room.players.length) : null;
}

/** Wer muss in diesem Schritt noch tippen? Gewartet wird nur auf Leute, die verbunden sind. */
export function falschStatus(room, now) {
  if (!falschOk(room)) return { expected: 0, got: 0, all: false, missing: [] };
  const f = room.falsch;
  if (f.step === 'raten') {
    const got = f.guess !== null ? 1 : 0;
    return { expected: 1, got, all: got === 1, missing: got ? [] : [(playerById(room, f.imposter) || {}).name].filter(Boolean) };
  }
  if (f.step === 'wort' || f.step === 'streit') {
    const da = room.players.filter((p) => isOnline(p, now) || f.fertig[p.id]), fehlt = da.filter((p) => !f.fertig[p.id]);
    return { expected: da.length, got: da.length - fehlt.length, all: da.length > 0 && !fehlt.length, missing: fehlt.map((p) => p.name) };
  }
  if (f.step !== 'edition' && f.step !== 'vote') return { expected: 0, got: 0, all: false, missing: [] };
  const voters = room.players.filter((p) => isOnline(p, now) || f.votes[p.id] !== undefined);
  const missing = voters.filter((p) => f.votes[p.id] === undefined);
  return { expected: voters.length, got: voters.length - missing.length, all: voters.length > 0 && !missing.length, missing: missing.map((p) => p.name) };
}

/** Restzeit (ms) beim Abstimmen oder Raten. */
export function falschLeft(room, now) {
  if (!falschOk(room)) return 0;
  const f = room.falsch;
  const until = f.step === 'vote' ? f.voteUntil : f.step === 'streit' ? f.streitUntil : f.step === 'raten' ? f.guessUntil : null;
  return Number.isFinite(until) ? Math.max(0, until - now) : 0;
}

function falschReveal(room, now) {
  const f = room.falsch;
  const counts = room.players.map((p) => ({ name: p.name, id: p.id, count: 0, by: [] }));
  for (const p of room.players) {
    const pick = f.votes[p.id];
    const c = counts.find((x) => x.name === pick);
    if (c) { c.count += 1; c.by.push(p.name); }
  }
  counts.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'de'));
  const max = counts.length ? counts[0].count : 0;
  const top = max > 0 ? counts.filter((c) => c.count === max) : [];
  const accused = top.length === 1 ? top[0] : null;
  const imp = playerById(room, f.imposter);
  // Feigling: war verbunden, hat aber nicht abgestimmt.
  const cowards = Number.isFinite(now) ? room.players.filter((p) => f.votes[p.id] === undefined && isOnline(p, now)).map((p) => p.name) : [];
  f.result = {
    counts: counts.map((c) => ({ name: c.name, count: c.count, by: c.by })),
    top: top.map((c) => c.name), accused: accused ? accused.name : null,
    caught: !!(accused && accused.id === f.imposter), imposter: imp ? imp.name : '', cowards,
  };
  f.step = 'reveal';
}

function falschFinish(room, rng) {
  const f = room.falsch;
  const r = f.result;
  const imp = playerById(room, f.imposter);
  r.word = f.word;
  r.guessed = r.caught ? f.guess !== null && f.options[f.guess] === f.word : null;
  r.guessWord = r.caught && f.guess !== null ? f.options[f.guess] : null;
  r.winner = !r.caught || r.guessed ? 'falsch' : 'crew';
  const score = (room.falschScore = room.falschScore || {});
  const add = (name, pts) => { if (name) score[name] = (score[name] || 0) + pts; };
  const correct = room.players.filter((p) => p.id !== f.imposter && f.votes[p.id] === (imp && imp.name)).map((p) => p.name);
  if (!r.caught) add(imp && imp.name, 3);
  else { for (const n of correct) add(n, 1); if (r.guessed) add(imp && imp.name, 2); }
  const why = new Map();
  const mark = (name, w) => { if (!name) return; if (!why.has(name)) why.set(name, []); why.get(name).push(w); };
  if (r.caught && !r.guessed) mark(imp && imp.name, 'erwischt');
  if (!r.caught) {
    for (const p of room.players) if (p.id !== f.imposter && f.votes[p.id] !== undefined && f.votes[p.id] !== (imp && imp.name)) mark(p.name, 'reingelegt');
  }
  for (const n of r.cowards) mark(n, 'feigling');
  verlorenZaehlen(room, why.keys());
  r.last = f.n >= FALSCH_ROUNDS;
  r.punished = [...why.entries()].map(([name, w]) => ({ name, why: w, strafe: 'Runde verloren' }));
  const ende = r.last ? amEnde(room, rng) : '';
  if (ende) { const x = r.punished.find((y) => y.name === ende) || { name: ende, why: [] }; r.punished = [{ ...x, why: ['ende', ...x.why], strafe: endStrafe(rng) }, ...r.punished.filter((y) => y.name !== ende)]; }
  // Für den Rückblick mitzählen: wer davonkam, wer richtig lag, wer eine Strafe bekam
  const a = abend(room), plus = (z, name) => { if (name) z[name] = (z[name] || 0) + 1; };
  a.fragen += 1;
  if (r.winner === 'falsch') plus(a.luegner, imp && imp.name);
  for (const n of correct) plus(a.detektiv, n);
  for (const n of why.keys()) plus(a.dran, n);
  merkeStrafen(room, r.punished.filter((x) => x.why.includes('ende')));
  merkeKnapp(room, `Runde ${f.n}, wer ist der Falsche?`, r.counts.map((c) => ({ name: c.name, zahl: c.count })));
  r.table = Object.entries(score).map(([name, points]) => ({ name, points })).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'de'));
  f.step = 'ende';
}

/** Nächster Schritt (Knopf am Laptop oder Leiter-Knopf am Handy). Gibt 'lobby' zurück, wenn das Spiel vorbei ist. */
export function falschNext(room, rng = Math.random, now = null) {
  if (!falschOk(room)) return 'none';
  const f = room.falsch;
  if (f.step === 'edition') {
    const counts = EDITIONS.map((e) => ({ e, c: Object.values(f.votes).filter((v) => v === e).length }));
    const max = Math.max(...counts.map((x) => x.c));
    const top = counts.filter((x) => x.c === max).map((x) => x.e);
    f.edition = top[Math.floor(rng() * top.length) % top.length];
    newFalschRound(room, rng);
    return 'wort';
  }
  if (f.step === 'wort') { f.step = 'reden'; f.dran = 0; f.fertig = {}; return 'reden'; }
  if (f.step === 'reden') { redeWeiter(room, now); return f.step; }
  if (f.step === 'streit') {
    f.step = 'vote'; f.votes = {};
    f.voteUntil = Number.isFinite(now) ? now + FALSCH_VOTE_MS : null;
    return 'vote';
  }
  if (f.step === 'vote') { falschReveal(room, now); return 'reveal'; }
  if (f.step === 'reveal') {
    if (f.result.caught) { f.step = 'raten'; f.guessUntil = Number.isFinite(now) ? now + GUESS_MS : null; return 'raten'; }
    falschFinish(room, rng); return 'ende';
  }
  if (f.step === 'raten') { falschFinish(room, rng); return 'ende'; }
  if (f.step === 'ende') {
    if (f.n >= FALSCH_ROUNDS) return 'lobby';
    newFalschRound(room, rng);
    return 'wort';
  }
  return 'none';
}

/** Was ein Handy sieht. Das Wort bekommt nur, wer nicht der Falsche ist (bis zur Auflösung). */
export function falschStage(room, me, now) {
  const f = room.falsch;
  const st = falschStatus(room, now);
  const imp = me.id === f.imposter;
  const open = f.step === 'ende';
  const out = {
    phase: 'falsch', round: room.round, n: f.n, total: FALSCH_ROUNDS, step: f.step, edition: f.edition,
    got: st.got, expected: st.expected, left: falschLeft(room, now),
    mine: f.votes[me.id] === undefined ? null : f.votes[me.id],
  };
  if (f.step === 'edition') { out.options = EDITIONS.slice(); return out; }
  out.imposter = imp;
  out.word = imp && !open ? null : f.word;
  out.order = f.order.map((id) => (playerById(room, id) || {}).name).filter(Boolean);
  out.fertig = !!f.fertig[me.id];
  if (f.step === 'reden') { out.dran = f.dran; out.runden = WORT_RUNDEN; }
  if (f.step === 'vote') out.options = room.players.filter((p) => p.id !== me.id).map((p) => p.name);
  if (f.step === 'raten') { out.guessOptions = f.options.slice(); out.guess = f.guess; }
  if (f.result) {
    const r = f.result;
    out.result = { counts: r.counts.map((c) => ({ ...c, by: c.by.slice() })), accused: r.accused, caught: r.caught, imposter: r.imposter, cowards: r.cowards.slice() };
    if (open) Object.assign(out.result, { word: r.word, guessed: r.guessed, guessWord: r.guessWord, winner: r.winner,
      punished: r.punished.map((x) => ({ name: x.name, why: x.why.slice(), strafe: x.strafe })), last: r.last, table: r.table.map((x) => ({ ...x })) });
  }
  return out;
}
