// Spiel-Logik ohne Browser und ohne Netz: Raumcode, Lobby, Zuteilung.
// Läuft auch in Node (siehe tests/game.test.mjs).
import { CARDS, EXCUSE_COUNT, dealCards, cardText } from './cards.js';
import { WHO, EITHER, PACKS } from './questions.js';

export const MIN_PLAYERS = 3;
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
 * 'alle' = alle gegen einen (alle spielen dasselbe Opfer, danach Rache), 'wer' = Wer von uns?, 'eo' = Entweder-oder.
 */
export const MODES = ['karte', 'frei', 'alle', 'wer', 'eo'];
/** Spiel-Arten mit Fragen statt Kamera. */
export const QUIZ_MODES = ['wer', 'eo'];
/** So stark zählt die Stimme des Opfers in „Alle gegen einen“. */
export const JUDGE_WEIGHT = 2;
const modeOf = (room) => (MODES.includes(room.mode) ? room.mode : 'karte');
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
  if (room.phase !== 'lobby') backToLobby(room); // Zuteilung stimmt nicht mehr
  return true;
}

export function canStart(room, now) {
  const n = room.players.length;
  if (room.phase !== 'lobby') return { ok: false, why: 'Die Runde läuft schon.' };
  if (n < MIN_PLAYERS) return { ok: false, why: `Noch ${MIN_PLAYERS - n} Spieler nötig (mindestens ${MIN_PLAYERS}).` };
  if (n > MAX_PLAYERS) return { ok: false, why: `Zu viele Spieler (höchstens ${MAX_PLAYERS}).` };
  const noFace = room.players.filter((p) => !p.face);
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
    // Erst stimmen alle ab, welches Fragen-Paket kommt. Bei jedem neuen Start neu.
    room.pack = null;
    room.poll = { kind: 'paket', mode, q: null, n: 0, votes: {}, step: 'vote', result: null };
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
export function nextPoll(room, rng = Math.random) {
  const kind = modeOf(room);
  if (!QUIZ_MODES.includes(kind) || (room.phase !== 'frage')) return { ok: false };
  const pack = PACKS.includes(room.pack) ? room.pack : 'frech';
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

/** Auflösen. „wer“: Stimmen pro Name (ohne Wähler). „eo“: Namen pro Seite, die kleinere Seite muss sich erklären. */
export function revealPoll(room, rng = Math.random) {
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
    const counts = room.players.map((p) => ({ name: p.name, count: 0 }));
    for (const choice of Object.values(poll.votes)) { const c = counts.find((x) => x.name === choice); if (c) c.count += 1; }
    counts.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'de'));
    const max = counts.length ? counts[0].count : 0;
    poll.result = { counts, top: max > 0 ? counts.filter((c) => c.count === max).map((c) => c.name) : [], votes: Object.keys(poll.votes).length };
  } else {
    const sides = [[], []];
    for (const p of room.players) if (poll.votes[p.id] === 0 || poll.votes[p.id] === 1) sides[poll.votes[p.id]].push(p.name);
    sides.forEach((s) => s.sort((a, b) => a.localeCompare(b, 'de')));
    const [a, b] = sides;
    const explain = a.length && b.length && a.length !== b.length ? (a.length < b.length ? a : b) : [];
    poll.result = { sides, explain: explain.slice() };
  }
  poll.step = 'reveal';
  return poll.result;
}

/** Die Frage, wie sie auf dem Bildschirm steht. */
export function pollQuestion(poll) {
  if (!poll) return null;
  if (poll.kind === 'paket') return 'Welche Fragen wollt ihr?';
  const pack = PACKS.includes(poll.pack) ? poll.pack : 'frech';
  return poll.kind === 'wer' ? WHO[pack][poll.q] : EITHER[pack][poll.q];
}

function clearRound(room) {
  room.poll = null;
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
export function pruneGhosts(room, now, after = 30000) {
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
    min: MIN_PLAYERS,
    max: MAX_PLAYERS,
    players: room.players.map((p) => ({ name: p.name, ready: !!p.face, online: isOnline(p, now), clip: !!(room.clips && room.clips[p.id]) })),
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
    if (poll.step === 'reveal' && poll.result) {
      out.result = poll.kind === 'paket'
        ? { counts: poll.result.counts.map((c) => ({ name: c.name, count: c.count })), top: poll.result.top.slice(), tie: !!poll.result.tie }
        : poll.kind === 'wer'
        ? { counts: poll.result.counts.map((c) => ({ name: c.name, count: c.count })), top: poll.result.top.slice() }
        : { sides: poll.result.sides.map((s) => s.slice()), explain: poll.result.explain.slice() };
    }
    return out;
  }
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
