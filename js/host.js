// Host-Seite (Laptop/TV): Raum öffnen, Lobby zeigen, Runde starten.
// Der Host ist die Mitte des Sterns. Er hält den Spielstand und alle Selfies im Speicher
// dieses Browser-Tabs. Nichts davon geht an einen Server.
import {
  PROTOCOL, MIN_PLAYERS, MAX_PLAYERS, makeRoomCode, createRoom, join, touch, setFace, removePlayer,
  canStart, start, backToLobby, publicLobby, assignmentFor, findPlayer, isOnline, playerById,
  swapCard, setClip, clipStatus, startPremiere, currentClip, castVote, voteStatus, closeVote, nextClip,
  standings, stageFor, nextRound, CLIP_SECONDS, setOptions, MODES, PHONE_CLIPS, REACTIONS, THEMES, THEME_NAMES, PODIUM, podium,
  undoResults, pruneGhosts, echoFor, makeSecret,
  QUIZ_MODES, startRevenge, revengeOptions, pickRevenge, randomRevenge, revealRevenge,
  castPick, pollStatus, revealPoll, nextPoll, pollQuestion,
} from './game.js';
import { HostNet } from './net.js';
import { checkHello, cleanFace, cleanClip, cleanVote, cleanReact, cleanNeed, cleanPick, cleanRevenge, RateLimit } from './validate.js';
import { sfx, unlockAudio, setMuted } from './sfx.js';
import { makeThumb, fillHead } from './thumb.js';
import { setFx, fxOn, confetti, confettiRain, clearConfetti, replay, shake, floatEmoji, countUp, countdown, curtain, applyTheme, CURTAIN_SWAP_MS } from './fx.js';
import { PACK_NAMES } from './questions.js';

const STORE_KEY = 'grimazo.host.v1';
const THEME_KEY = 'grimazo.theme';   // zuletzt gewählte Farbwelt (bleibt für den nächsten Raum)
const COLORS = ['#ff3d7f', '#ffd93b', '#3ddba8', '#4cb8ff', '#ff8a3d', '#b58cff', '#b8f03a', '#ff6b6b'];
const $ = (id) => document.getElementById(id);
const debug = new URLSearchParams(location.search).has('debug');
// Gastgeber-Handy: Diese Seite läuft unsichtbar im Handy eines Spielers (play.html) und ist dort die Mitte des Raums.
// Kein großer Bildschirm nötig. Steuern dürfen dann alle Spieler über ihre Handys ("ctl").
const embed = new URLSearchParams(location.search).has('embed') && window.parent !== window;
/** Meldung ans Handy, in dem diese Seite steckt (nur eigene Seite, gleiche Herkunft). */
function tellParent(msg) { if (embed) window.parent.postMessage({ grimazo: 'host', ...msg }, location.origin); }

let room = null;
let net = null;
const connByToken = new Map();   // Geräte-Geheimnis -> Verbindung
const connInfo = new WeakMap();  // Verbindung -> { token, limit }
const headEls = new Map();       // Spieler-ID -> DOM-Element
const thumbs = new Map();        // Spieler-ID -> { key, url }
const clips = new Map();         // Spieler-ID -> { url, mime, data }. Nur im Speicher dieses Tabs, nie auf der Platte.
let shownClip = '';              // welcher Clip gerade auf der Bühne liegt (Runde:Nummer)
let clipPlayed = false;          // der laufende Clip ist einmal durchgelaufen
let revealKey = '';              // für welchen Clip das Ergebnis schon enthüllt wurde
let revealBusy = false;          // die Prozentzahl zählt gerade hoch
let finalSig = '';               // welche Tabelle im Finale gerade steht
let finalTimers = [];            // Töne und Konfetti, die zum Podest gehören
const podiumEls = new Map();     // Spieler-ID -> Foto-Element auf dem Podest
let holdView = false;            // der Vorhang fährt gerade zu: die alte Ansicht bleibt noch kurz stehen
let themeWanted = THEMES[0];
let lastLobbyJson = '';
let shuffleUntil = 0;
let quizKey = '';                // welche Frage gerade aufgebaut ist (n:step)
let quizLockUntil = 0;           // Doppelklick-Sperre für „Auflösen“ / „Nächste Frage“
let rachKey = '';                // welcher Rache-Schritt gerade läuft
let rachTimers = [];
let rachLauf = 0;               // Takt der durchlaufenden Köpfe bei der Rache
const MODE_HINTS = {
  karte: 'Jeder bekommt eine Aufgabe und spielt sie als die Person, die er bekommt.',
  frei: 'Ohne Aufgabe: Jeder macht einfach die Person nach, die er bekommt.',
  alle: 'Alle gegen einen: Einer wird ausgelost, alle anderen machen ihn nach. Danach darf er sich rächen.',
  wer: 'Wer von uns? Eine Frage, jeder tippt geheim einen Namen. Keine Kamera.',
  eo: 'Entweder-oder: Jeder wählt geheim eine Seite, dann sieht jeder, wer wo steht. Keine Kamera.',
};

// ---------- Speichern (nur in diesem Tab, weg wenn der Tab zugeht) ----------

/** Länger als 2 Stunden nicht angefasst: Der gespeicherte Raum gilt als vorbei. */
const SAVED_MAX_MS = 2 * 60 * 60 * 1000;

function persist() {
  if (!room) return;
  room.savedAt = Date.now();
  try { sessionStorage.setItem(STORE_KEY, JSON.stringify(room)); }
  catch (err) { console.warn('Zwischenspeichern ging nicht (Speicher voll?):', err); }
  syncHeirs();
}

// ---------- Erben: Wer übernimmt, wenn das Gastgeber-Handy wegfällt ----------
// Ohne großen Bildschirm bekommen zwei andere Handys laufend eine Kopie des Raums.
// Fällt dieses Handy weg (Akku, Tasche, Anruf), öffnet die Nummer 1 den Raum mit derselben Kopie neu.
// Die Kopie liegt dort nur im Speicher; Fotos gehen einmal mit, danach nur neue.

let selfToken = ''; // das Handy, in dem diese Seite steckt (bekommt keine Kopie)
let heirTimer = 0;
const heirSent = new Map(); // token -> Map(playerId -> face), was dieses Handy schon hat

function syncHeirs() {
  if (!embed || heirTimer) return;
  heirTimer = setTimeout(() => { heirTimer = 0; sendHeirs(); }, 1500);
}

function sendHeirs() {
  if (!room || !net) return;
  const now = Date.now();
  const list = room.players.filter((p) => p.token !== selfToken && isOnline(p, now) && connByToken.get(p.token)).slice(0, 2);
  for (const tok of [...heirSent.keys()]) {
    if (list.some((p) => p.token === tok)) continue;
    const c = connByToken.get(tok);
    if (c) net.send(c, { t: 'heir', rank: 0 });
    heirSent.delete(tok);
  }
  if (!list.length) return;
  const snap = JSON.stringify({ ...room, players: room.players.map((p) => ({ ...p, face: null })) });
  list.forEach((p, i) => {
    let had = heirSent.get(p.token);
    if (!had) { had = new Map(); heirSent.set(p.token, had); }
    const faces = {};
    for (const q of room.players) if (q.face && had.get(q.id) !== q.face) { faces[q.id] = q.face; had.set(q.id, q.face); }
    net.send(connByToken.get(p.token), { t: 'heir', rank: i + 1, snap, faces });
  });
}

function loadSaved() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || 'null');
    // Ein alter Raum (Tab nach Stunden wiederhergestellt) wird nicht fortgesetzt: Die Selfies darin werden gelöscht.
    if (saved && !(Date.now() - saved.savedAt < SAVED_MAX_MS)) { sessionStorage.removeItem(STORE_KEY); return null; }
    if (saved && typeof saved.code === 'string' && Array.isArray(saved.players)) {
      if (typeof saved.secret !== 'string' || !saved.secret) saved.secret = makeSecret();
      for (const key of ['clips', 'swapped', 'results', 'scores']) if (!saved[key] || typeof saved[key] !== 'object') saved[key] = {};
      if (saved.show === undefined) saved.show = null;
      if (!MODES.includes(saved.mode)) saved.mode = 'karte';
      if (!PHONE_CLIPS.includes(saved.phoneClips)) saved.phoneClips = 'stumm';
      if (!THEMES.includes(saved.theme)) saved.theme = THEMES[0];
      return saved;
    }
  } catch { /* kaputt = kein Raum */ }
  return null;
}

// ---------- Raum öffnen ----------

function makeNet(code) {
  return new HostNet({
    code,
    onStatus: setNetState,
    onMessage: handleMessage,
    onDisconnect: handleDisconnect,
    // Ein Stück eines Clips kam an: Der Spieler ist da, auch wenn der Versand lange dauert.
    onActivity: (conn) => { const info = connInfo.get(conn); if (room && info && info.token) touch(room, info.token, Date.now()); },
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function openRoom() {
  unlockAudio();
  $('btn-open').disabled = true;
  $('start-error').textContent = '';
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = makeRoomCode();
    const candidate = makeNet(code);
    try {
      await candidate.open();
      net = candidate;
      room = createRoom(code);
      setOptions(room, { theme: themeWanted });
      persist();
      showRoom();
      return;
    } catch (err) {
      candidate.stop();
      if (err.type === 'unavailable-id') continue; // Code gibt es schon: neuen würfeln
      $('start-error').textContent = 'Keine Verbindung zum Vermittlungs-Server. Internet prüfen und nochmal versuchen.'; tellParent({ type: 'error', msg: 'Keine Verbindung zum Vermittlungs-Server. Internet prüfen und nochmal versuchen.' });
      $('btn-open').disabled = false;
      return;
    }
  }
  $('start-error').textContent = 'Kein freier Raumcode gefunden. Bitte nochmal versuchen.'; tellParent({ type: 'error', msg: 'Kein freier Raumcode gefunden. Bitte nochmal versuchen.' });
  $('btn-open').disabled = false;
}

/** Nach F5: denselben Raum wieder aufmachen. Die Handys verbinden sich von selbst neu. */
async function resumeRoom(saved) {
  room = saved;
  for (const p of room.players) { p.lastSeen = 0; p.goneAt = Date.now(); } // alle gelten als weg, bis sie sich melden
  // Die Clips lagen nur im Speicher und sind nach dem Neuladen weg. Die Handys schicken sie von selbst nochmal.
  if (room.phase === 'play' || room.phase === 'premiere') {
    if (room.phase === 'premiere') {
      undoResults(room);
      room.phase = 'play'; room.show = null;
    }
    room.clips = {};
    persist();
  }
  showRoom();
  setNetState('reconnecting');
  // Übernimmt ein Handy den Raum, kann der alte Code noch bis zu einer Minute belegt sein.
  for (let attempt = 0; attempt < (embed ? 40 : 12); attempt++) {
    if (room !== saved) return; // inzwischen geschlossen (oder ein neuer Raum ist offen)
    const candidate = makeNet(saved.code);
    try {
      await candidate.open();
      if (room !== saved) { candidate.stop(); return; }
      net = candidate;
      return;
    } catch (err) {
      candidate.stop();
      // Der Server braucht kurz, bis der alte Code wieder frei ist.
      await wait(1500);
    }
  }
  if (room !== saved) return;
  setNetState('error');
  if (embed) { tellParent({ type: 'lost' }); return; }
  say('Der Raum ließ sich nicht wieder öffnen. „Raum schließen“ und neu öffnen.', Infinity);
}

function closeRoom(ask = true) {
  if (!room) return;
  if (ask && !embed && !confirm('Raum schließen? Alle Selfies werden gelöscht.')) return;
  broadcast({ t: 'closed' });
  sessionStorage.removeItem(STORE_KEY);
  const old = net;
  setTimeout(() => old && old.stop(), 400); // kurz warten, damit "closed" noch rausgeht
  net = null; room = null;
  holdView = false;
  notice = { text: '', until: 0 };
  endTakeover();
  leaveFinal();
  dropClips();
  connByToken.clear(); headEls.clear(); thumbs.clear();
  $('heads').textContent = '';
  $('view-room').hidden = true;
  $('view-start').hidden = false;
  $('btn-open').disabled = false;
}

// ---------- Nachrichten von den Handys ----------

function send(token, obj) {
  const conn = connByToken.get(token);
  return conn ? net.send(conn, obj) : false;
}

function broadcast(obj) {
  if (!net) return;
  for (const conn of connByToken.values()) net.send(conn, obj);
}

function broadcastLobby(force = false) {
  if (!room) return;
  const lobby = publicLobby(room, Date.now());
  const json = JSON.stringify(lobby);
  if (!force && json === lastLobbyJson) return;
  lastLobbyJson = json;
  broadcast({ t: 'lobby', lobby });
}

/** Jedem Handy seinen Stand der Runde schicken (Aufnahme, Premiere, Finale). */
function sendStage(token) {
  const st = stageFor(room, token, Date.now());
  if (st) send(token, { t: 'stage', stage: st });
}
function broadcastStage() {
  if (!room) return;
  for (const p of room.players) sendStage(p.token);
}

/** Alle Clips aus dem Speicher werfen. */
function dropClips() {
  for (const c of clips.values()) URL.revokeObjectURL(c.url);
  clips.clear();
  shownClip = ''; revealKey = '';
  const v = $('stage-video');
  v.pause(); v.removeAttribute('src'); v.load();
}

function colorOf(player) {
  return COLORS[(parseInt(player.id.slice(1), 10) - 1) % COLORS.length];
}

function handleMessage(conn, msg) {
  if (!room) return;
  const now = Date.now();
  let info = connInfo.get(conn);
  if (!info) { info = { token: null, limit: new RateLimit() }; connInfo.set(conn, info); }
  if (!info.limit.hit(now)) { net.closeConn(conn, 0); return; }

  if (msg.t === 'hello') return onHello(conn, info, msg, now);
  if (msg.t === 'ping' && takeover && takeover.conn === conn) { net.send(conn, { t: 'pong' }); return; } // wartet auf das Ja
  if (!info.token || connByToken.get(info.token) !== conn) return; // erst "hello", und nur die aktuelle Verbindung zählt
  const player = touch(room, info.token, now);
  if (!player) return;

  switch (msg.t) {
    case 'ping':
      net.send(conn, { t: 'pong' });
      break;
    case 'selfie': {
      const face = cleanFace(msg.face);
      const res = face ? setFace(room, info.token, face, msg.consent === true)
        : { ok: false, msg: 'Das Foto ist unvollständig angekommen. Bitte nochmal.' };
      if (res.ok) {
        net.send(conn, { t: 'selfieOk' });
        sfx.ready();
        persist(); render(); broadcastLobby();
        replay(headEls.get(player.id), 'fx-huepf');
      } else {
        net.send(conn, { t: 'selfieFail', msg: res.msg });
      }
      break;
    }
    case 'clip': {
      const clean = cleanClip(msg);
      const res = clean ? setClip(room, info.token, msg.round)
        : { ok: false, msg: 'Der Clip ist kaputt oder zu groß angekommen. Bitte nochmal drehen.' };
      if (!res.ok) { net.send(conn, { t: 'clipFail', msg: res.msg }); break; }
      const old = clips.get(player.id);
      if (old) URL.revokeObjectURL(old.url);
      // "data" ist der Clip als Text. Er bleibt im Speicher, damit er bei der Premiere an die Handys weitergehen kann.
      clips.set(player.id, { url: URL.createObjectURL(new Blob([clean.bytes], { type: clean.mime })), mime: clean.mime, data: msg.data });
      net.send(conn, { t: 'clipOk' });
      sendStage(info.token);
      sfx.ready();
      persist(); render(); broadcastLobby();
      replay(headEls.get(player.id), 'fx-huepf');
      break;
    }
    case 'need': {
      // Ein Handy bittet um einen Clip der Premiere, um ihn selbst zu zeigen.
      const need = cleanNeed(msg);
      if (!need || room.phase !== 'premiere' || !room.show || need.round !== room.round || room.phoneClips === 'aus') break;
      const actorId = room.show.order[need.index];
      if (!actorId) break;
      if (!info.shown) info.shown = new Map();
      if (now - (info.shown.get(need.index) || 0) < 3000) break; // derselbe Clip nicht mehrfach hintereinander
      info.shown.set(need.index, now);
      const c = clips.get(actorId);
      if (!c || !c.data) { net.send(conn, { t: 'showNone', round: need.round, index: need.index }); break; }
      net.send(conn, { t: 'show', round: need.round, index: need.index, mime: c.mime, data: c.data });
      break;
    }
    case 'react': {
      const r = cleanReact(msg, REACTIONS.length);
      if (!r || room.phase !== 'premiere') break;
      if (now - (info.lastReact || 0) < 180) break;
      info.lastReact = now;
      floatEmoji($('stage-fx'), REACTIONS[r.e], { name: player.name, color: colorOf(player) });
      sfx.pop();
      for (const c of connByToken.values()) if (c !== conn) net.send(c, { t: 'fx', e: r.e, name: player.name });
      break;
    }
    case 'swap': {
      const res = swapCard(room, info.token);
      if (res.ok) { net.send(conn, { t: 'card', card: res.card }); sendStage(info.token); persist(); }
      break;
    }
    case 'vote': {
      const vote = cleanVote(msg);
      if (!vote || room.phase !== 'premiere' || !room.show || msg.round !== room.round || msg.index !== room.show.index) break;
      if (castVote(room, info.token, vote.percent, vote.laugh).ok) {
        broadcastStage(); // alle sehen, wie viele schon abgestimmt haben
        sfx.click();
        persist(); render();
        maybeAutoClose();
      }
      break;
    }
    case 'pick': {
      const pick = cleanPick(msg);
      if (!pick || room.phase !== 'frage' || !room.poll || pick.round !== room.round || pick.n !== room.poll.n) break;
      if (castPick(room, info.token, pick.choice).ok) {
        sfx.click();
        persist(); broadcastStage(); render();
        maybeAutoReveal();
      }
      break;
    }
    case 'revenge': {
      const r = cleanRevenge(msg);
      if (!r || r.round !== room.round) break;
      if (pickRevenge(room, info.token, r.name).ok) { persist(); broadcastStage(); render(); }
      break;
    }
    case 'ctl':
      control(msg, player);
      break;
    case 'leave':
      dropPlayer(info.token, 'left');
      break;
    default:
      break; // Unbekanntes wird ignoriert
  }
}

/**
 * Steuerung vom Handy (ohne großen Bildschirm darf jeder Spieler die Knöpfe des Laptops drücken).
 * Jede Aktion prüft selbst, ob sie gerade passt; Doppelklicks fangen die Sperren der Knöpfe ab.
 */
function control(msg, player) {
  const a = typeof msg.a === 'string' ? msg.a : '';
  const val = typeof msg.v === 'string' ? msg.v : '';
  switch (a) {
    case 'mode': if (MODES.includes(val) && setOptions(room, { mode: val })) { persist(); render(); broadcastLobby(true); } break;
    case 'clips': if (PHONE_CLIPS.includes(val) && !(embed && val === 'aus') && setOptions(room, { phoneClips: val })) { persist(); render(); broadcastLobby(true); if (room.phase === 'premiere') broadcastStage(); } break;
    case 'start': if (room.phase === 'lobby') doStart(); break;
    case 'premiere': if (room.phase === 'play') doPremiere(); break;
    case 'next': if (room.phase === 'premiere') stageNext(); break;
    case 'quiz': if (room.phase === 'frage') doQuizNext(); break;
    case 'round': if (room.phase === 'final' && room.mode !== 'alle') doNextRound(); else if (room.phase === 'rache' && room.revenge && room.revenge.step === 'reveal') doNextRound(); break;
    case 'revenge': if (room.phase === 'final') doRevenge(); break;
    case 'random': if (room.phase === 'rache') doRevengeRandom(); break;
    case 'lobby': if (room.phase !== 'lobby') doBackToLobby(); break;
    case 'letin': if (takeover) endTakeover(true); break;
    case 'kick': {
      // Ohne großen Bildschirm: Wer weg ist, darf von den anderen entfernt werden (aber niemand, der verbunden ist).
      const p = room.players.find((x) => x.name === val);
      if (embed && p && !isOnline(p, Date.now()) && p.token !== player.token) dropPlayer(p.token, 'kicked');
      break;
    }
    case 'deny': if (takeover) endTakeover(false); break;
    case 'close': if (embed) { broadcast({ t: 'closed' }); closeRoom(false); tellParent({ type: 'closed' }); } break;
    default: break;
  }
}

function onHello(conn, info, msg, now) {
  const check = checkHello(msg, PROTOCOL);
  if (!check.ok) { net.send(conn, { t: 'reject', reason: check.reason || 'bad', msg: check.msg }); net.closeConn(conn); return; }
  // Eine Verbindung = ein Gerät = ein Geheimnis. Ein zweites "hello" mit anderem Geheimnis legt keine weiteren Plätze an.
  if (info.token && info.token !== msg.token) { net.send(conn, { t: 'reject', reason: 'bad', msg: 'Verbindung fehlerhaft. Seite neu laden.' }); net.closeConn(conn); return; }
  const res = join(room, { token: msg.token, name: msg.name, now });
  if (!res.ok && res.reason === 'takeover') { askTakeover(conn, info, msg, res.name); return; }
  if (!res.ok) { net.send(conn, { t: 'reject', reason: res.reason, msg: res.msg }); net.closeConn(conn); return; }
  admit(conn, info, msg, res, now);
}

/** Der Spieler ist drin: Verbindung merken, Stand schicken. */
function admit(conn, info, msg, res, now) {
  // Alte Verbindung desselben Spielers ablösen (z. B. nach Neuladen am Handy)
  const old = connByToken.get(msg.token);
  if (old && old !== conn) { net.send(old, { t: 'replaced' }); net.closeConn(old); }
  // Platz wurde von einem anderen Gerät übernommen: altes Geheimnis vergessen
  for (const [tok, c] of connByToken) if (c === conn && tok !== msg.token) connByToken.delete(tok);
  for (const [tok, c] of connByToken) {
    if (!findPlayer(room, tok)) { net.send(c, { t: 'replaced' }); net.closeConn(c); connByToken.delete(tok); }
  }
  info.token = msg.token;
  connByToken.set(msg.token, conn);
  net.markKnown(conn);

  const p = res.player;
  net.send(conn, {
    t: 'welcome',
    you: { name: p.name, color: colorOf(p), hasFace: !!p.face, echo: echoFor(room, msg.token) },
    lobby: publicLobby(room, now),
  });
  // Erst der Stand, dann die Zuteilung: So weiß das Handy schon, ob sein Clip da ist.
  sendStage(msg.token);
  const a = assignmentFor(room, msg.token);
  if (a) net.send(conn, { t: 'assign', ...a });
  if (!res.rejoined) sfx.join();
  persist(); render(); broadcastLobby(true);
}

// ---------- Platz mit neuem Gerät übernehmen: nur mit Ja am großen Bildschirm ----------

let takeover = null; // { conn, info, msg, name, timer }
let takeoverAskedAt = 0;

function takeoverBar() {
  let bar = $('takeover');
  if (bar) return bar;
  bar = document.createElement('div');
  bar.id = 'takeover'; bar.className = 'frage-leiste'; bar.hidden = true;
  bar.setAttribute('role', 'alertdialog');
  const text = document.createElement('p'); text.id = 'takeover-text';
  const yes = document.createElement('button'); yes.type = 'button'; yes.className = 'btn klein'; yes.textContent = 'Reinlassen';
  const no = document.createElement('button'); no.type = 'button'; no.className = 'btn klein papier'; no.textContent = 'Ablehnen';
  yes.addEventListener('click', () => endTakeover(true));
  no.addEventListener('click', () => endTakeover(false));
  bar.append(text, yes, no);
  document.body.appendChild(bar);
  return bar;
}

function askTakeover(conn, info, msg, name) {
  const now = Date.now();
  if (takeover || now - takeoverAskedAt < 5000) {
    net.send(conn, { t: 'reject', reason: 'name', msg: `„${name}“ gibt es schon. Nimm einen anderen Namen oder versuch es gleich nochmal.` });
    net.closeConn(conn);
    return;
  }
  takeoverAskedAt = now;
  takeover = { conn, info, msg, name, timer: setTimeout(() => endTakeover(false), 30000) };
  net.send(conn, { t: 'wait', msg: 'Schau zum großen Bildschirm: Dort muss dich jemand reinlassen.' });
  const bar = takeoverBar();
  $('takeover-text').textContent = `„${name}“ ist nicht verbunden. Jemand will den Platz mit einem anderen Gerät übernehmen. Ist das wirklich ${name}?`;
  bar.hidden = false;
  sfx.join();
  // Ohne großen Bildschirm fragen die Handys der anderen.
  broadcast({ t: 'takeover', name });
}

function endTakeover(yes) {
  const t = takeover;
  takeover = null;
  const bar = $('takeover');
  if (bar) bar.hidden = true;
  if (t) broadcast({ t: 'takeover', name: '' });
  if (!t) return;
  clearTimeout(t.timer);
  if (!room || !net) return;
  const now = Date.now();
  const res = yes ? join(room, { token: t.msg.token, name: t.msg.name, now, allowTakeover: true }) : { ok: false, reason: 'name', msg: 'Der große Bildschirm hat abgelehnt. Nimm einen anderen Namen.' };
  if (!res.ok) { net.send(t.conn, { t: 'reject', reason: res.reason, msg: res.msg }); net.closeConn(t.conn); return; }
  admit(t.conn, t.info, t.msg, res, now);
}

function handleDisconnect(conn) {
  if (takeover && takeover.conn === conn) { clearTimeout(takeover.timer); takeover = null; const bar = $('takeover'); if (bar) bar.hidden = true; }
  const info = connInfo.get(conn);
  if (!info || !info.token || !room) return;
  if (connByToken.get(info.token) !== conn) return; // war schon abgelöst
  connByToken.delete(info.token);
  const p = findPlayer(room, info.token);
  if (p) { p.lastSeen = 0; p.goneAt = Date.now(); } // sofort als weg zeigen
  render(); broadcastLobby();
  maybeAutoClose(); // vielleicht fehlte nur noch diese Stimme
}

function dropPlayer(token, why) {
  const p = findPlayer(room, token);
  if (!p) return;
  const conn = connByToken.get(token);
  if (conn) { net.send(conn, { t: why === 'left' ? 'bye' : 'kicked' }); net.closeConn(conn); connByToken.delete(token); }
  const wasPlaying = room.phase !== 'lobby';
  removePlayer(room, token); // löscht auch sein Selfie
  if (wasPlaying) dropClips();
  thumbs.delete(p.id);
  sfx.leave();
  persist(); render(); broadcastLobby(true);
  if (wasPlaying) say(`${p.name} ist raus. Die Runde wurde beendet.`);
}

// ---------- Start und Ende der Runde ----------

/**
 * Wechsel in eine neue Phase: Vorhang zu, dahinter die neue Ansicht, Vorhang auf.
 * Solange der Vorhang zufährt, bleibt die alte Ansicht stehen. Ohne Effekte wechselt die Ansicht sofort.
 */
function changeScene(text) {
  if (!fxOn()) { render(); return; }
  holdView = true;
  sfx.curtain();
  curtain($('curtain'), text).then(() => { holdView = false; render(); });
}

function doStart() {
  if (!room || holdView) return;
  const res = start(room, Date.now());
  if (!res.ok) { $('hint').textContent = res.why; if (embed) broadcast({ t: 'note', msg: res.why }); return; }
  if (room.phase === 'frage') beginQuiz(); else beginRound();
}

const QUIZ_NAMES = { wer: 'Wer von uns?', eo: 'Entweder-oder' };

/** Fragen-Runde beginnt (oder nächste Frage): an alle schicken, Vorhang. */
function beginQuiz(scene = true) {
  quizKey = '';
  clearConfetti();
  persist(); broadcastLobby(true); broadcastStage();
  if (scene) changeScene(room.mode === 'eo' ? 'A oder B?' : 'Wer von uns?'); else { sfx.whoosh(); render(); }
}

function doQuizNext() {
  if (!room || room.phase !== 'frage' || !room.poll || holdView) return;
  const now = Date.now();
  if (now < quizLockUntil) return;
  quizLockUntil = now + 900;
  if (room.poll.step === 'vote') { revealPoll(room); persist(); broadcastStage(); render(); return; }
  nextPoll(room);
  beginQuiz(false);
}

/** Alle haben gewählt: nach kurzer Pause von selbst auflösen. */
function maybeAutoReveal() {
  if (!room || room.phase !== 'frage' || !room.poll || room.poll.step !== 'vote') return;
  if (!pollStatus(room, Date.now()).all) return;
  const n = room.poll.n;
  setTimeout(() => {
    if (room && room.phase === 'frage' && room.poll && room.poll.n === n && room.poll.step === 'vote' && pollStatus(room, Date.now()).all) {
      quizLockUntil = Date.now() + 900;
      revealPoll(room); persist(); broadcastStage(); render();
    }
  }, 900);
}

// ---------- Rache ----------

function doRevenge() {
  if (!room || holdView) return;
  const res = startRevenge(room);
  if (!res.ok) { say(res.why, 5000); return; }
  rachKey = '';
  clearConfetti();
  persist(); broadcastLobby(true); broadcastStage();
  render();
}

function doRevengeRandom() {
  if (!room || room.phase !== 'rache') return;
  if (randomRevenge(room).ok) { persist(); broadcastStage(); render(); }
}

/** Neue Zuteilung an alle schicken und die Köpfe mischen. */
function beginRound() {
  dropClips();
  persist();
  for (const p of room.players) {
    sendStage(p.token);
    const a = assignmentFor(room, p.token);
    if (a) send(p.token, { t: 'assign', ...a });
  }
  broadcastLobby(true);
  // Gemischt wird erst, wenn der Vorhang wieder aufgeht, sonst sieht man den Anfang nicht.
  const lead = fxOn() ? CURTAIN_SWAP_MS : 0;
  const round = room.round;
  shuffleUntil = Date.now() + lead + 2400;
  const victim = room.mode === 'alle' ? playerById(room, room.victim) : null;
  changeScene(victim ? `Alle sind ${victim.name}!` : `Runde ${round + 1}`);
  setTimeout(() => { if (room && room.phase === 'play' && room.round === round) playShuffle(); }, lead);
  setTimeout(render, lead + 2450);
}

function doBackToLobby() {
  if (!room || holdView) return;
  if (room.phase === 'premiere' && !embed && !confirm('Premiere abbrechen? Die Clips dieser Runde sind dann weg.')) return;
  stopRache();
  backToLobby(room);
  dropClips();
  persist(); render(); broadcastLobby(true);
}

function doNextRound() {
  if (!room || holdView) return;
  stopRache();
  const res = nextRound(room, Date.now());
  if (!res.ok) { // z. B. jemand ist gerade offline: dann wartet die Lobby
    dropClips();
    persist(); render(); broadcastLobby(true);
    return;
  }
  beginRound();
}

// ---------- Premiere ----------

function doPremiere() {
  if (!room || holdView) return;
  const res = startPremiere(room);
  if (!res.ok) { say(res.why, 5000); return; }
  persist(); broadcastLobby(true); broadcastStage();
  changeScene('Premiere!');
}

/** Der Knopf auf der Bühne: erst Wertung zeigen, dann nächster Clip, am Ende das Finale. */
let stageLockUntil = 0;
function stageNext() {
  if (!room || room.phase !== 'premiere' || holdView) return;
  // Derselbe Knopf heißt nacheinander "Wertung zeigen" und "Nächster Clip": Ein Doppelklick darf nicht beides auslösen.
  const now = Date.now();
  if (now < stageLockUntil) return;
  stageLockUntil = now + 900;
  const clip = currentClip(room);
  if (clip && clip.step === 'vote') { doCloseVote(); return; }
  const res = nextClip(room);
  persist(); broadcastLobby(true); broadcastStage();
  if (res.final) changeScene('Finale!'); else render();
}

function doCloseVote() {
  if (!room || room.phase !== 'premiere') return;
  const clip = currentClip(room);
  if (!clip || clip.step !== 'vote') return;
  closeVote(room);
  stageLockUntil = Date.now() + 900; // die Wertung kam gerade (vielleicht von selbst): ein Klick jetzt soll sie nicht überspringen
  persist(); broadcastStage(); // der Ton kommt beim Enthüllen (revealResult)
  render();
}

/** Alle haben abgestimmt und der Clip ist einmal durch: Wertung von selbst zeigen. */
function maybeAutoClose() {
  if (!room || room.phase !== 'premiere' || !clipPlayed) return;
  if (voteStatus(room, Date.now()).all) setTimeout(() => { if (room && voteStatus(room, Date.now()).all) doCloseVote(); }, 600);
}

function playStageClip() {
  const v = $('stage-video');
  if (!v.getAttribute('src')) return;
  v.currentTime = 0;
  v.play().catch((err) => { console.warn('Clip startet nicht von selbst:', err && err.name); v.controls = true; });
}

function renderStage() {
  const clip = currentClip(room);
  if (!clip) return;
  const key = room.round + ':' + clip.index;
  const v = $('stage-video');
  if (shownClip !== key) {
    const first = !shownClip;
    shownClip = key;
    clipPlayed = false;
    $('stage-fx').textContent = '';
    const c = clips.get(clip.actorId);
    $('stage-missing').hidden = !!c;
    $('stage-missing').textContent = 'Dieser Clip ist nicht mehr da.';
    v.hidden = !c;
    v.controls = false;
    replay($('stage-title').parentElement, 'fx-rein');
    if (c) {
      v.src = c.url;
      if (first) sfx.whoosh();
      // 3, 2, 1, dann läuft der Clip. Ist inzwischen schon der nächste dran, passiert nichts mehr.
      const alive = () => !!room && room.phase === 'premiere' && shownClip === key;
      countdown($('stage-intro'), { onStep: (n) => sfx.count(n), alive }).then(() => { if (alive()) playStageClip(); });
    } else { $('stage-intro').hidden = true; v.removeAttribute('src'); v.load(); clipPlayed = true; }
  }
  $('stage-count').textContent = `Clip ${clip.index + 1} von ${clip.total}`;
  $('stage-title').textContent = `Wie sehr ist das ${clip.target}?`;
  $('stage-by').textContent = room.mode === 'alle' ? `${clip.actor} spielt ${clip.target} · ${clip.target}s Stimme zählt doppelt` : `${clip.actor} spielt ${clip.target}`;
  $('stage-task').textContent = clip.card;
  $('stage-task-box').hidden = !clip.card;
  const result = clip.step === 'result' ? room.results[clip.actorId] : null;
  $('stage-result').hidden = !result;
  if (result) {
    if (revealKey !== key) { revealKey = key; revealResult(key, result); }
    if (!revealBusy) $('stage-percent').textContent = result.percent + ' %';
    $('stage-laughs').textContent = result.laughs === 1 ? '1 hat gelacht' : `${result.laughs} haben gelacht`;
    $('stage-points').textContent = `${result.points} Punkte für ${clip.actor}`;
    $('stage-votes').textContent = '';
  } else {
    const st = voteStatus(room, Date.now());
    $('stage-votes').textContent = st.all ? 'Alle Stimmen sind da.'
      : st.expected ? `Stimmt am Handy ab: ${st.got} von ${st.expected}. Fehlt noch: ${st.missing.join(', ')}.`
        : 'Gerade ist niemand zum Abstimmen verbunden.';
  }
  const last = clip.index + 1 >= clip.total;
  $('btn-stage-next').textContent = !result ? 'Wertung zeigen' : last ? 'Zum Finale' : 'Nächster Clip';
}

/** Das Ergebnis eines Clips enthüllen: Zahl zählt hoch, dann Ton, Konfetti und Lacher, je nachdem wie gut es war. */
async function revealResult(key, result) {
  const alive = () => !!room && room.phase === 'premiere' && shownClip === key && revealKey === key;
  const box = $('stage-result');
  const num = $('stage-percent');
  revealBusy = true;
  box.classList.add('zaehlt');
  num.textContent = '0 %';
  await countUp(num, result.percent, { suffix: ' %', ms: 700 + result.percent * 9, onStep: (v) => { if (v % 3 === 0) sfx.tick(v); }, alive });
  revealBusy = false;
  box.classList.remove('zaehlt');
  if (!alive()) return;
  num.textContent = result.percent + ' %';
  const stark = result.percent >= 75 ? 2 : result.percent >= 40 ? 1 : 0;
  replay(num, 'fx-knall');
  sfx.reveal(stark);
  if (stark === 2) { confetti({ count: 150, x: 0.6, y: 0.6, power: 1.1 }); shake($('stage')); }
  else if (stark === 1) confetti({ count: 45, x: 0.6, y: 0.6, power: 0.8 });
  for (let i = 0; i < Math.min(result.laughs, 6); i++) setTimeout(() => { if (alive()) floatEmoji($('stage-fx'), REACTIONS[0]); }, 400 + i * 130);
}

function renderFinal() {
  const { table, awards } = standings(room);
  const winners = table.filter((r) => r.place === 1 && r.points > 0);
  $('final-kicker').textContent = `Runde ${room.round + 1} ist durch`;
  const rev = room.mode === 'alle' && !!playerById(room, room.victim);
  $('btn-revenge').hidden = !rev;
  $('btn-next-round').hidden = rev;
  if (rev) $('btn-revenge').textContent = `Rache für ${playerById(room, room.victim).name}!`;
  $('final-winner').textContent = winners.length ? winners.map((r) => r.name).join(' & ') + (winners.length > 1 ? ' gewinnen!' : ' gewinnt!') : 'Kein Sieger';
  const aw = [];
  if (awards.imitation.length) aw.push('Beste Imitation: ' + awards.imitation.join(', '));
  if (awards.laughs.length) aw.push('Größter Lachflash: ' + awards.laughs.join(', '));
  $('final-awards').textContent = aw.join(' · ');
  // Fotos auf dem Podest nachziehen (das kleine Kopf-Bild ist manchmal erst einen Moment später fertig)
  for (const [id, foto] of podiumEls) {
    const p = playerById(room, id);
    if (p) fillHead(foto, thumbFor(p, render), p.name);
  }
  // Die Seite malt jede Sekunde neu. Podest und Tabelle werden nur gebaut, wenn sich etwas geändert hat, sonst würde der Einflug ständig neu starten.
  const sig = room.round + '|' + table.map((r) => r.id + ':' + r.points + ':' + r.place + ':' + r.name).join(',');
  if (sig === finalSig) return;
  finalSig = sig;
  const showAt = buildPodium(table); // Sekunden, bis der Sieger oben steht
  const winner = $('final-winner');
  winner.style.setProperty('--d', showAt + 's');
  replay(winner, 'fx-spaet');
  $('final-awards').style.setProperty('--d', (showAt + 0.5) + 's');
  replay($('final-awards'), 'fx-spaet');
  const list = $('final-table');
  list.textContent = '';
  list.style.setProperty('--start', Math.round(showAt * 1000 + 700) + 'ms');
  for (const [i, row] of table.entries()) {
    const li = document.createElement('li');
    li.className = 'fx-reihe';
    li.style.setProperty('--i', String(i));
    const place = document.createElement('b'); place.textContent = row.place + '.';
    const name = document.createElement('span'); name.textContent = row.name;
    const now = document.createElement('small'); now.textContent = row.round ? `+${row.round.points} (${row.round.percent} %)` : room.mode === 'alle' && row.id === room.victim ? 'Opfer 🎯' : 'kein Clip';
    const pts = document.createElement('i'); pts.textContent = String(row.points);
    li.append(place, name, now, pts);
    list.appendChild(li);
  }
}

/**
 * Baut das Podest: Die besten drei mit Punkten. Der schlechteste Platz fährt zuerst hoch, der Sieger zuletzt.
 * Wer gleich viele Punkte hat, steht gleich hoch und kommt gleichzeitig.
 * Gibt zurück, nach wie vielen Sekunden der Sieger oben steht (0 ohne Effekte).
 */
function buildPodium(table) {
  const box = $('final-podium');
  box.textContent = '';
  podiumEls.clear();
  for (const t of finalTimers) clearTimeout(t);
  finalTimers = [];
  const { top, steps } = podium(table); // steps z. B. [3, 2, 1]
  box.hidden = !top.length;
  const fx = fxOn();
  const delayOf = (place) => (fx ? PODIUM.first + steps.indexOf(place) * PODIUM.step : 0);
  const later = (sec, fn) => finalTimers.push(setTimeout(() => { if (room && room.phase === 'final') fn(); }, sec * 1000));
  // Im Bild: Zweiter links, Erster in der Mitte, Dritter rechts
  const order = [];
  top.forEach((row, i) => { if (i % 2) order.unshift(row); else order.push(row); });
  box.classList.toggle('viele', top.length > 3); // Gleichstand: mehr als drei stehen oben, etwas kleiner
  for (const row of order) {
    const p = playerById(room, row.id);
    const el = document.createElement('div');
    el.className = 'podest-platz p' + Math.min(3, row.place);
    el.style.setProperty('--d', delayOf(row.place) + 's');
    const head = document.createElement('div'); head.className = 'head';
    if (p) head.style.setProperty('--c', colorOf(p));
    const foto = document.createElement('div'); foto.className = 'head-foto';
    const name = document.createElement('span'); name.className = 'head-name'; name.textContent = row.name;
    head.append(foto, name);
    if (row.place === 1) { const crown = document.createElement('span'); crown.className = 'podest-krone'; crown.textContent = '👑'; head.appendChild(crown); }
    const block = document.createElement('div'); block.className = 'podest-block';
    const num = document.createElement('b'); num.textContent = String(row.place);
    const pts = document.createElement('small'); pts.textContent = row.points + (row.points === 1 ? ' Punkt' : ' Punkte');
    block.append(num, pts);
    el.append(head, block);
    box.appendChild(el);
    if (p) { podiumEls.set(p.id, foto); fillHead(foto, thumbFor(p, render), p.name); }
    else fillHead(foto, null, row.name);
  }
  if (!top.length) return 0; // kein Sieger: keine Fanfare
  const winAt = delayOf(1);
  if (!fx) { sfx.win(); return 0; }
  for (const place of steps) if (place !== 1) later(delayOf(place), () => sfx.step(place));
  later(winAt, () => sfx.step(1));
  later(winAt + PODIUM.settle, () => { sfx.win(); confettiRain(4200); shake($('final-podium')); });
  return winAt + PODIUM.settle;
}

// ---------- Fragen-Runde (Anzeige) ----------

function renderQuiz() {
  const poll = room.poll;
  if (!poll) return;
  const key = poll.n + ':' + poll.step;
  const st = pollStatus(room, Date.now());
  const reveal = poll.step === 'reveal';
  $('quiz-status').textContent = reveal ? '' : st.all ? 'Alle haben gewählt!'
    : st.expected ? `Geheim am Handy wählen: ${st.got} von ${st.expected}. Fehlt noch: ${st.missing.join(', ')}.` : 'Gerade ist niemand verbunden.';
  const paket = poll.kind === 'paket';
  $('btn-quiz-next').textContent = reveal ? (paket ? 'Erste Frage' : 'Nächste Frage') : 'Auflösen';
  // Während gewählt wird: Köpfe aller Spieler, wer schon gewählt hat, bekommt einen Haken (nicht was).
  const row = $('quiz-koepfe');
  row.hidden = reveal;
  if (!reveal) {
    const sig = room.players.map((p) => p.id + (poll.votes[p.id] !== undefined ? '1' : '0')).join(',');
    if (row.dataset.sig !== sig) {
      row.dataset.sig = sig;
      row.textContent = '';
      for (const p of room.players) {
        const done = poll.votes[p.id] !== undefined;
        const el = makeHead();
        el.querySelector('.head-weg').remove();
        el.querySelector('.head-name').textContent = p.name;
        el.querySelector('.head-status').textContent = done ? 'hat gewählt ✓' : 'überlegt …';
        el.classList.toggle('bereit', done);
        el.classList.toggle('wartet', !done);
        el.style.setProperty('--c', colorOf(p));
        fillHead(el.querySelector('.head-foto'), thumbFor(p, render), p.name);
        row.appendChild(el);
      }
    }
  } else if (row.dataset.sig) { row.dataset.sig = ''; row.textContent = ''; }
  if (key === quizKey) return; // nur neu bauen, wenn sich die Frage oder der Schritt ändert
  quizKey = key;
  const q = pollQuestion(poll);
  const eo = poll.kind === 'eo';
  $('quiz').classList.toggle('ist-eo', eo);
  $('quiz').classList.toggle('zeigt', reveal);
  const packName = PACK_NAMES[poll.pack] || '';
  $('quiz-kind').textContent = paket ? `${QUIZ_NAMES[room.mode] || ''} · Welche Fragen?` : `${QUIZ_NAMES[poll.kind]} · ${packName} · Frage ${poll.n}`;
  $('quiz-q').textContent = paket ? (reveal ? 'Welche Fragen wollt ihr?' : 'Welche Fragen? Stimmt am Handy ab!') : eo ? 'Was nimmst du?' : q;
  replay($('quiz-q'), 'fx-rein');
  $('quiz-eo').hidden = !eo;
  $('quiz-bars').hidden = eo || !reveal;
  $('quiz-explain').hidden = true;
  if (eo) {
    $('eo-a').textContent = q[0];
    $('eo-b').textContent = q[1];
    for (const side of ['a', 'b']) $(`eo-${side}-names`).textContent = '';
  }
  if (!reveal || !poll.result) return;
  const res = poll.result;
  if (eo) {
    res.sides.forEach((names, i) => {
      const ul = $(`eo-${i ? 'b' : 'a'}-names`);
      names.forEach((name, j) => {
        const li = document.createElement('li');
        li.className = 'fx-reihe';
        li.style.setProperty('--i', String(j));
        const p = room.players.find((x) => x.name === name);
        if (p) li.style.setProperty('--c', colorOf(p));
        const foto = document.createElement('span'); foto.className = 'head-foto';
        fillHead(foto, p ? thumbFor(p, render) : null, name);
        const label = document.createElement('span'); label.textContent = name;
        li.append(foto, label);
        ul.appendChild(li);
      });
    });
    const [a, b] = res.sides;
    const ex = $('quiz-explain');
    ex.hidden = false;
    ex.textContent = res.explain.length ? `Erklär dich, ${res.explain.join(' & ')}!`
      : !a.length || !b.length ? 'Alle einer Meinung. Langweilig!' : 'Gleichstand. Streitet euch!';
    replay(ex, 'fx-knall');
    sfx.reveal(res.explain.length ? 2 : 1);
    if (res.explain.length) shake($('quiz-eo'));
    return;
  }
  // Wer von uns: Balken mit Köpfen, der Meistgewählte kriegt die Krone. Paket-Abstimmung: Balken pro Paket.
  const box = $('quiz-bars');
  box.textContent = '';
  const max = Math.max(1, ...res.counts.map((c) => c.count));
  if (paket) {
    res.counts.forEach((c, i) => {
      const row = document.createElement('div');
      row.className = 'balken-reihe fx-reihe' + (c.name === res.winner ? ' oben' : '');
      row.style.setProperty('--i', String(res.counts.length - 1 - i));
      const icon = document.createElement('div'); icon.className = 'head-foto paket-icon';
      icon.textContent = (PACK_NAMES[c.name] || '').split(' ').pop();
      const name = document.createElement('span'); name.className = 'balken-name'; name.textContent = (PACK_NAMES[c.name] || c.name).replace(/ \S+$/, '');
      const bar = document.createElement('div'); bar.className = 'balken-bar';
      const fill = document.createElement('i'); fill.style.setProperty('--w', (c.count / max * 100).toFixed(0) + '%');
      bar.appendChild(fill);
      const num = document.createElement('b'); num.textContent = String(c.count);
      row.append(icon, name, bar, num);
      box.appendChild(row);
    });
    const ex = $('quiz-explain');
    ex.hidden = false;
    ex.textContent = `${res.tie ? 'Gleichstand! Der Zufall sagt: ' : ''}${PACK_NAMES[res.winner]}!`;
    const wait = fxOn() ? 250 + res.counts.length * 120 : 0;
    setTimeout(() => {
      if (!room || room.phase !== 'frage' || quizKey !== key) return;
      replay(ex, 'fx-knall'); sfx.reveal(res.winner === 'gemein' ? 2 : 1);
      if (res.winner === 'gemein') shake($('quiz-bars')); else confetti({ count: 60, x: 0.5, y: 0.35, power: 0.8 });
    }, wait);
    return;
  }
  res.counts.forEach((c, i) => {
    const p = room.players.find((x) => x.name === c.name);
    const row = document.createElement('div');
    row.className = 'balken-reihe fx-reihe' + (res.top.includes(c.name) ? ' oben' : '');
    row.style.setProperty('--i', String(res.counts.length - 1 - i)); // der Meistgewählte kommt zuletzt
    if (p) row.style.setProperty('--c', colorOf(p));
    const head = document.createElement('div'); head.className = 'head-foto';
    if (p) fillHead(head, thumbFor(p, render), p.name); else fillHead(head, null, c.name);
    const name = document.createElement('span'); name.className = 'balken-name'; name.textContent = c.name + (res.top.includes(c.name) ? ' 👑' : '');
    const bar = document.createElement('div'); bar.className = 'balken-bar';
    const fill = document.createElement('i'); fill.style.setProperty('--w', (c.count / max * 100).toFixed(0) + '%');
    bar.appendChild(fill);
    const num = document.createElement('b'); num.textContent = String(c.count);
    row.append(head, name, bar, num);
    box.appendChild(row);
  });
  const ex = $('quiz-explain');
  ex.hidden = false;
  ex.textContent = !res.top.length ? 'Keiner hat gewählt.' : res.top.length > 1 ? `${res.top.join(' & ')} teilen sich die Ehre!` : `${res.top[0]}, das bist du!`;
  const wait = fxOn() ? 250 + res.counts.length * 120 : 0;
  setTimeout(() => {
    if (!room || room.phase !== 'frage' || quizKey !== key) return;
    replay(ex, 'fx-knall'); sfx.reveal(2);
    if (res.top.length) confetti({ count: 90, x: 0.5, y: 0.35, power: 0.9 });
  }, wait);
}

// ---------- Rache (Anzeige) ----------

function stopRache() {
  for (const t of rachTimers) clearTimeout(t);
  rachTimers = [];
  rachKey = '';
  const box = $('rache-koepfe');
  if (box) box.textContent = '';
  if (rachLauf) { clearInterval(rachLauf); rachLauf = 0; }
}

function renderRache() {
  const r = room.revenge;
  if (!r) return;
  const from = playerById(room, r.from);
  const fromName = from ? from.name : '?';
  const online = from && isOnline(from, Date.now());
  $('btn-rache-random').hidden = r.step !== 'choose';
  $('btn-rache-random').textContent = online ? 'Zufall wählen' : `${fromName} ist weg: Zufall wählen`;
  $('btn-rache-next').hidden = r.step !== 'reveal';
  if (r.step === 'reveal') $('btn-rache-next').textContent = `Nächste Runde: Alle sind ${r.pick}!`;
  const key = r.step;
  if (key === rachKey) return;
  const before = rachKey;
  rachKey = key;
  const sec = $('rache');
  const later = (ms, fn) => rachTimers.push(setTimeout(() => { if (room && room.phase === 'rache') fn(); }, fxOn() ? ms : 0));
  if (key === 'choose') {
    // 1. dunkel, Stille, Bass, großes RACHE, dann laufen die Köpfe durch
    sec.classList.remove('enthuellt');
    sec.classList.add('start');
    $('rache-reveal').hidden = true;
    $('rache-zahl').hidden = true;
    $('rache-sub').textContent = '';
    sfx.bass();
    replay($('rache-wort'), 'fx-rache');
    shake(sec);
    later(900, () => { $('rache-sub').textContent = `${fromName} sucht sich am Handy das nächste Opfer aus …`; replay($('rache-sub'), 'fx-rein'); });
    later(1300, () => buildRacheKoepfe());
    return;
  }
  if (key === 'countdown') {
    if (!before) buildRacheKoepfe();
    $('rache-sub').textContent = `${fromName} hat gewählt.`;
    const box = $('rache-zahl');
    const alive = () => !!room && room.phase === 'rache' && room.revenge && room.revenge.step === 'countdown';
    sfx.bass();
    countdown(box, { onStep: (n) => sfx.count(n), stepMs: 800, alive }).then(() => {
      if (!alive()) return;
      revealRevenge(room); persist(); broadcastStage(); render();
    });
    return;
  }
  if (key === 'reveal') {
    if (rachLauf) { clearInterval(rachLauf); rachLauf = 0; }
    $('rache-koepfe').textContent = '';
    $('rache-zahl').hidden = true;
    sec.classList.add('enthuellt');
    const p = room.players.find((x) => x.name === r.pick);
    $('rache-name').textContent = `${r.pick}!`;
    $('rache-sub').textContent = `${fromName} hat sich gerächt.`;
    fillHead($('rache-foto'), p ? thumbFor(p, render) : null, r.pick);
    if (p) $('rache-reveal').style.setProperty('--c', colorOf(p));
    $('rache-reveal').hidden = false;
    replay($('rache-reveal'), 'fx-knall');
    sfx.boom();
    shake(sec);
    confetti({ count: 120, x: 0.5, y: 0.45, power: 1.1 });
  }
}

/** Die wählbaren Köpfe laufen der Reihe nach durch (wie ein Glücksrad, das nie stehen bleibt). */
function buildRacheKoepfe() {
  const box = $('rache-koepfe');
  box.textContent = '';
  const names = revengeOptions(room);
  const els = names.map((name) => {
    const p = room.players.find((x) => x.name === name);
    const el = makeHead();
    el.querySelector('.head-weg').remove();
    el.querySelector('.head-status').remove();
    el.querySelector('.head-name').textContent = name;
    if (p) { el.style.setProperty('--c', colorOf(p)); fillHead(el.querySelector('.head-foto'), thumbFor(p, render), name); }
    box.appendChild(el);
    return el;
  });
  if (rachLauf) clearInterval(rachLauf);
  if (!fxOn() || !els.length) return;
  let i = 0;
  rachLauf = setInterval(() => {
    els.forEach((el, j) => el.classList.toggle('dran', j === i % els.length));
    sfx.tick(30 + (i % els.length) * 10);
    i += 1;
  }, 420);
}

/** Aufräumen, wenn das Finale vorbei ist. */
function leaveFinal() {
  for (const t of finalTimers) clearTimeout(t);
  finalTimers = [];
  podiumEls.clear();
  $('final-podium').textContent = ''; // die Kopf-Bilder sollen nicht versteckt in der Seite bleiben
  if (finalSig) { finalSig = ''; clearConfetti(); }
}

function playShuffle() {
  const heads = $('heads');
  const rnd = () => (Math.random() * 16 - 8).toFixed(1) + 'rem';
  for (const el of headEls.values()) {
    for (const k of ['--mx1', '--my1', '--mx2', '--my2', '--mx3', '--my3']) el.style.setProperty(k, rnd());
  }
  heads.classList.remove('mischt');
  void heads.offsetWidth; // Animation neu starten
  heads.classList.add('mischt');
  sfx.shuffle();
  setTimeout(() => heads.classList.remove('mischt'), 2400);
}

// ---------- Anzeige ----------

function setNetState(state) {
  tellParent({ type: 'net', state });
  const el = $('net-state');
  el.dataset.state = state;
  el.textContent = state === 'online' ? 'Raum ist offen' : state === 'error' ? 'Keine Verbindung' : 'Verbinde neu …';
}

function showRoom() {
  if (room) { room.tv = !embed; if (embed && room.phoneClips === 'aus') room.phoneClips = 'stumm'; }
  $('view-start').hidden = true;
  $('view-room').hidden = false;
  const codeEl = $('code');
  codeEl.textContent = '';
  for (const ch of room.code) { const s = document.createElement('span'); s.textContent = ch; codeEl.appendChild(s); }
  setupJoinLink();
  render();
}

/** Adresse, die die Handys öffnen. Auf "localhost" fragt die Seite den lokalen Server nach der WLAN-Adresse. */
let shownJoinUrl = '';
let joinLinkTimer = 0;

async function setupJoinLink() {
  let base = new URL('.', location.href).href.replace(/\/$/, '');
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const warn = $('lan-warn');
  if (local) {
    try {
      const res = await fetch('lan.json', { cache: 'no-store' });
      const info = res.ok ? await res.json() : null;
      if (info && typeof info.url === 'string' && /^https:\/\/[0-9a-z.\-:[\]]+$/i.test(info.url)) { base = info.url; warn.hidden = true; }
      else throw new Error('keine WLAN-Adresse');
    } catch {
      warn.hidden = false;
      warn.textContent = 'So kommen nur Tabs auf diesem Laptop rein. Für Handys: „python serve.py“ ohne „--local“ starten (siehe README).';
    }
  }
  if (!room) return;
  const url = `${base}/play.html?r=${room.code}`;
  if (url !== shownJoinUrl) {
    shownJoinUrl = url;
    $('join-url').textContent = base.replace(/^https?:\/\//, '');
    drawQr($('qr'), url);
  }
  if (debug) window.__grimazoHost.joinUrl = url;
  if (embed) {
    let qr = '';
    try { qr = $('qr').toDataURL('image/png'); } catch { /* ohne QR geht es auch */ }
    tellParent({ type: 'room', code: room.code, url, qr });
  }
  // Wechselt der Laptop das WLAN, ändert sich seine Adresse. Deshalb regelmäßig nachfragen.
  clearTimeout(joinLinkTimer);
  if (local) joinLinkTimer = setTimeout(setupJoinLink, 8000);
}

function drawQr(canvas, text) {
  if (typeof qrcode !== 'function') return;
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const quiet = 2;
  const cell = Math.floor(canvas.width / (n + quiet * 2));
  const off = Math.floor((canvas.width - cell * n) / 2);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#170b33';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(off + c * cell, off + r * cell, cell, cell);
}

/** Kopf-Bild mit Zwischenspeicher. Gibt die Adresse zurück oder null, solange es noch gebaut wird. */
function thumbFor(player, onReady) {
  const face = player.face;
  if (!face) { thumbs.delete(player.id); return null; }
  const key = face.imageDataUrl.length + ':' + face.imageDataUrl.slice(-24);
  const hit = thumbs.get(player.id);
  if (hit && hit.key === key) return hit.url;
  thumbs.set(player.id, { key, url: null });
  makeThumb(face).then((url) => {
    const entry = thumbs.get(player.id);
    if (entry && entry.key === key) { entry.url = url; onReady(); }
  }).catch((err) => console.warn(err));
  return null;
}

function makeHead() {
  const el = document.createElement('div');
  el.className = 'head';
  const foto = document.createElement('div'); foto.className = 'head-foto';
  const name = document.createElement('span'); name.className = 'head-name';
  const status = document.createElement('span'); status.className = 'head-status';
  const weg = document.createElement('button'); weg.className = 'head-weg'; weg.textContent = '✕';
  el.append(foto, name, status, weg);
  return el;
}

function render() {
  if (!room) return;
  showTheme();
  if (holdView) return; // der Vorhang fährt gerade zu
  const now = Date.now();
  const playing = room.phase === 'play';
  const shuffling = now < shuffleUntil;
  const heads = $('heads');
  const onStage = room.phase === 'premiere';
  const final = room.phase === 'final';
  const quiz = room.phase === 'frage';
  const rache = room.phase === 'rache';
  $('view-room').classList.toggle('spielt', playing && !shuffling);
  $('host-grid').hidden = onStage || final || quiz || rache;
  $('stage').hidden = !onStage;
  $('final').hidden = !final;
  $('quiz').hidden = !quiz;
  $('rache').hidden = !rache;
  if (!rache) stopRache();
  if (quiz) { renderQuiz(); return; }
  if (rache) { renderRache(); return; }
  if (onStage) { renderStage(); return; }
  if (!onStage && shownClip) { shownClip = ''; revealKey = ''; $('stage-video').pause(); $('stage-intro').hidden = true; }
  if (!final) leaveFinal();
  if (final) { renderFinal(); return; }

  // Köpfe der Spieler (bleiben im DOM, damit die Einflug-Animation nur einmal läuft)
  const seen = new Set();
  room.players.forEach((p, i) => {
    seen.add(p.id);
    let el = headEls.get(p.id);
    if (!el) {
      el = makeHead();
      el.classList.add('neu');
      el.querySelector('.head-weg').addEventListener('click', () => {
        const cur = room && room.players.find((x) => x.id === p.id);
        if (cur && confirm(`${cur.name} entfernen? Das Selfie wird gelöscht.`)) dropPlayer(cur.token, 'kicked');
      });
      headEls.set(p.id, el);
    }
    if (heads.children[i] !== el) heads.insertBefore(el, heads.children[i] || null);
    const online = isOnline(p, now);
    const judge = playing && room.mode === 'alle' && p.id === room.victim;
    const hasClip = playing && (!!room.clips[p.id] || judge);
    el.classList.remove('frei');
    el.classList.toggle('offline', !online);
    el.classList.toggle('bereit', online && !!p.face && (!playing || hasClip));
    el.classList.toggle('wartet', online && (!p.face || (playing && !hasClip)));
    el.style.setProperty('--c', colorOf(p));
    el.querySelector('.head-name').textContent = p.name;
    el.querySelector('.head-status').textContent = !online ? 'nicht verbunden'
      : !p.face ? 'macht Selfie …'
        : !playing ? 'bereit'
          : judge ? 'ist das Opfer 🎯' : hasClip ? 'Clip ist da' : 'dreht …';
    el.classList.toggle('opfer', judge);
    el.querySelector('.head-weg').setAttribute('aria-label', `${p.name} entfernen`);
    fillHead(el.querySelector('.head-foto'), thumbFor(p, render), p.name);
  });
  for (const [id, el] of headEls) if (!seen.has(id)) { el.remove(); headEls.delete(id); }

  // Freie Plätze (nur in der Lobby)
  heads.querySelectorAll('.head.frei').forEach((el) => el.remove());
  if (!playing) {
    for (let i = room.players.length; i < MAX_PLAYERS; i++) {
      const el = makeHead();
      el.classList.add('frei');
      el.querySelector('.head-foto').textContent = '?';
      el.querySelector('.head-name').remove();
      el.querySelector('.head-weg').remove();
      el.querySelector('.head-status').textContent = i < MIN_PLAYERS ? 'fehlt noch' : 'frei';
      heads.appendChild(el);
    }
  }

  // Einstellungen (nur in der Lobby zu sehen)
  $('options').hidden = playing;
  for (const btn of document.querySelectorAll('[data-opt]')) btn.setAttribute('aria-pressed', String(room[btn.dataset.opt] === btn.dataset.val));
  const quizMode = QUIZ_MODES.includes(room.mode);
  $('wahl-clips').hidden = quizMode;
  $('options-hint').textContent = (MODE_HINTS[room.mode] || MODE_HINTS.karte)
    + (quizMode ? '' : ' ' + (room.phoneClips === 'ton' ? 'Clips laufen am Handy mit Ton (wenn jeder woanders sitzt).'
      : room.phoneClips === 'aus' ? 'Clips laufen nur hier am großen Bildschirm (spart Daten).'
        : 'Clips laufen am Handy stumm mit (wenn ihr zusammen sitzt).'));

  // Texte und Knöpfe
  const n = room.players.length;
  $('crowd-count').textContent = playing ? '' : `${n} von ${MAX_PLAYERS}`;
  const startBtn = $('btn-start'), lobbyBtn = $('btn-lobby'), premiereBtn = $('btn-premiere');
  if (playing) {
    const cs = clipStatus(room);
    const victim = room.mode === 'alle' ? playerById(room, room.victim) : null;
    $('crowd-title').textContent = shuffling ? (victim ? 'Wen trifft es heute …' : 'Gesichter werden vertauscht …')
      : victim ? `Heute sind alle … ${victim.name}!` : `Dreht euren Clip! ${CLIP_SECONDS} Sekunden.`;
    $('hint').textContent = shuffling ? ''
      : cs.have === cs.total ? 'Alle Clips sind da. Film ab!'
        : cs.have ? `${cs.have} von ${cs.total} Clips da. Dreht noch: ${cs.missing.join(', ')}.`
          : victim ? `Alle machen ${victim.name} nach, ${CLIP_SECONDS} Sekunden. ${victim.name} ist Richter, die Stimme zählt doppelt.`
          : room.mode === 'frei' ? 'Schaut aufs Handy und macht die Person nach. Keinem zeigen, wen ihr spielt!'
            : 'Schaut aufs Handy. Keinem zeigen, wen ihr spielt!';
    startBtn.hidden = true;
    lobbyBtn.hidden = shuffling;
    premiereBtn.hidden = shuffling;
    premiereBtn.disabled = cs.have < 1;
    premiereBtn.textContent = cs.have && cs.have < cs.total ? `Premiere mit ${cs.have} Clips` : 'Premiere starten';
  } else {
    const check = canStart(room, now);
    const again = room.round > 0 && Object.keys(room.scores || {}).length > 0;
    $('crowd-title').textContent = n ? 'Wer ist dabei?' : 'Noch keiner da';
    const ids = room.players.map((p) => p.id);
    const sameCrew = room.order && room.order.length === ids.length && room.order.every((t) => ids.includes(t));
    $('hint').textContent = !check.ok ? check.why : again && !sameCrew ? 'Neue Besetzung: Alle starten wieder bei 0 Punkten.' : 'Alle bereit. Los geht’s!';
    startBtn.hidden = false;
    startBtn.disabled = !check.ok;
    startBtn.textContent = quizMode ? 'Erste Frage' : again ? `Runde ${room.round + 1} starten` : 'Start';
    lobbyBtn.hidden = true;
    premiereBtn.hidden = true;
  }
  if (notice.until > now) $('hint').textContent = notice.text; // eine Meldung bleibt kurz stehen
}

/** Meldung in der Hinweis-Zeile, die render() nicht gleich wieder überschreibt. */
let notice = { text: '', until: 0 };
function say(text, ms = 8000) {
  notice = { text, until: Date.now() + ms };
  $('hint').textContent = text;
  // Ohne großen Bildschirm liest das sonst keiner: an die Handys schicken.
  if (embed && room && net) broadcast({ t: 'note', msg: String(text).slice(0, 200) });
}

// ---------- Start ----------

$('btn-open').addEventListener('click', openRoom);
$('btn-close').addEventListener('click', () => closeRoom());
$('btn-start').addEventListener('click', () => { unlockAudio(); doStart(); });
$('btn-lobby').addEventListener('click', doBackToLobby);
$('btn-premiere').addEventListener('click', () => { unlockAudio(); doPremiere(); });
$('btn-stage-next').addEventListener('click', stageNext);
$('btn-replay').addEventListener('click', playStageClip);
$('btn-final-lobby').addEventListener('click', doBackToLobby);
$('btn-next-round').addEventListener('click', () => { unlockAudio(); doNextRound(); });
$('btn-revenge').addEventListener('click', () => { unlockAudio(); doRevenge(); });
$('btn-rache-random').addEventListener('click', doRevengeRandom);
$('btn-rache-next').addEventListener('click', () => { unlockAudio(); doNextRound(); });
$('btn-rache-lobby').addEventListener('click', doBackToLobby);
$('btn-quiz-next').addEventListener('click', () => { unlockAudio(); doQuizNext(); });
$('btn-quiz-lobby').addEventListener('click', doBackToLobby);
$('stage-video').addEventListener('ended', () => { clipPlayed = true; maybeAutoClose(); });
$('stage-video').addEventListener('error', () => { clipPlayed = true; $('stage-missing').hidden = false; $('stage-missing').textContent = 'Dieser Clip lässt sich hier nicht abspielen.'; });
$('btn-full').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
});
for (const btn of document.querySelectorAll('[data-opt]')) {
  btn.addEventListener('click', () => {
    if (!room || !setOptions(room, { [btn.dataset.opt]: btn.dataset.val })) return;
    sfx.click();
    persist(); render(); broadcastLobby(true);
    if (room.phase === 'premiere') broadcastStage();
  });
}
$('btn-copy').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  try { await navigator.clipboard.writeText(shownJoinUrl); btn.textContent = 'Kopiert ✓'; }
  catch { btn.textContent = 'Ging nicht, Adresse abtippen'; }
  setTimeout(() => { btn.textContent = 'Link kopieren'; }, 2200);
});
// Farbwelt: ein Knopf, der reihum wechselt. Geht in jeder Phase, die Handys ziehen sofort mit.
try { const t = localStorage.getItem(THEME_KEY); if (THEMES.includes(t)) themeWanted = t; } catch { /* kein Speicher: Nacht */ }
function showTheme() {
  const theme = applyTheme(room ? room.theme : themeWanted);
  $('btn-theme').textContent = 'Farben: ' + THEME_NAMES[theme];
}
showTheme();
$('btn-theme').addEventListener('click', () => {
  if (!room) return;
  const next = THEMES[(THEMES.indexOf(room.theme) + 1) % THEMES.length];
  if (!setOptions(room, { theme: next })) return;
  themeWanted = next;
  try { localStorage.setItem(THEME_KEY, next); } catch { /* egal */ }
  sfx.click();
  persist(); render(); broadcastLobby(true);
});
let fxWanted = true;
try { fxWanted = localStorage.getItem('grimazo.fx') !== '0'; } catch { /* kein Speicher: Effekte bleiben an */ }
function showFxState() {
  setFx(fxWanted);
  $('btn-fx').setAttribute('aria-pressed', String(fxWanted));
  $('btn-fx').textContent = fxWanted ? 'Effekte an' : 'Effekte aus';
}
showFxState();
$('btn-fx').addEventListener('click', () => {
  fxWanted = !fxWanted;
  try { localStorage.setItem('grimazo.fx', fxWanted ? '1' : '0'); } catch { /* egal */ }
  showFxState();
});
$('btn-sound').addEventListener('click', (e) => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', String(on));
  e.currentTarget.textContent = on ? 'Ton an' : 'Ton aus';
  setMuted(!on);
  if (on) unlockAudio();
});
document.addEventListener('pointerdown', unlockAudio, { once: true });

// Jede Sekunde prüfen, ob jemand weg ist (Status-Wechsel geht dann auch an die Handys).
setInterval(() => {
  if (!room) return;
  if (pruneGhosts(room, Date.now()).length) persist();
  render(); broadcastLobby();
  maybeAutoClose(); // falls der letzte fehlende Wähler still offline ging
}, 1000);

window.addEventListener('beforeunload', (e) => {
  if (room && room.players.length && !debug && !embed) { e.preventDefault(); e.returnValue = ''; }
});

if (debug) {
  window.__grimazoHost = {
    get room() { return room; },
    get online() { return net && net.peer && net.peer.open; },
    get clips() { return clips; },
    start: doStart,
    backToLobby: doBackToLobby,
    premiere: doPremiere,
    stageNext,
    nextRound: doNextRound,
    revenge: doRevenge,
    quizNext: doQuizNext,
  };
}

const saved = loadSaved();
if (saved) resumeRoom(saved);
if (embed) {
  // Unsichtbar im Handy: kein Ton (die Handys machen ihre eigenen), Clips stumm, Raum gleich öffnen.
  setMuted(true);
  $('stage-video').muted = true;
  if (!saved) openRoom();
  setInterval(syncHeirs, 5000); // neue Erben, wenn jemand geht oder kommt
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || e.origin !== location.origin || !e.data || e.data.grimazo !== 'play') return;
    if (e.data.type === 'close' && room) { broadcast({ t: 'closed' }); closeRoom(false); }
    if (e.data.type === 'me' && typeof e.data.token === 'string') { selfToken = e.data.token; syncHeirs(); }
  });
}
