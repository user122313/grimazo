// Host-Seite (Laptop/TV): Raum öffnen, Lobby zeigen, Runde starten.
// Der Host ist die Mitte des Sterns. Er hält den Spielstand und alle Selfies im Speicher
// dieses Browser-Tabs. Nichts davon geht an einen Server.
import { KOMMT } from './spiele.js';
import {
  PROTOCOL, MIN_PLAYERS, MAX_PLAYERS, makeRoomCode, createRoom, join, touch, setFace, removePlayer,
  canStart, start, backToLobby, publicLobby, assignmentFor, findPlayer, isOnline, playerById,
  swapCard, setClip, clipStatus, startPremiere, currentClip, castVote, voteStatus, closeVote, nextClip,
  standings, stageFor, nextRound, CLIP_SECONDS, setOptions, MODES, PHONE_CLIPS, REACTIONS, THEMES, THEME_NAMES, PODIUM, podium,
  undoResults, pruneGhosts, echoFor, makeSecret,
  QUIZ_MODES, startRevenge, revengeOptions, pickRevenge, randomRevenge, revealRevenge,
  castPick, pollStatus, revealPoll, nextPoll, pollQuestion, discussLeft, lastQuestion, QUIZ_QUESTIONS,
  castBet, useJoker, afterReveal, voteLeft, VOTE_MS, startRueckblick, rueckWeiter, hatRueckblick,
  REGELN, brauchtRegeln, startRegeln, gelesen, regelnStatus, regelnFertig, WORT_RUNDEN,
  castFalsch, falschStatus, falschLeft, falschNext, FALSCH_ROUNDS,
} from './game.js';
import { HostNet } from './net.js';
import { checkHello, cleanFace, cleanClip, cleanVote, cleanReact, cleanNeed, cleanPick, cleanRevenge, cleanBet, cleanFalsch, cleanMeinung, RateLimit } from './validate.js';
import { sfx, unlockAudio, setMuted, weckeTon } from './sfx.js';
import { makeThumb, fillHead } from './thumb.js';
import { lichterStimmen, lichterSchreiben, lichterWeg, lichtFlug, schreibDauer } from './lichter.js';
import { belebe } from './bewegung.js';
import { grund, stimmung } from './grund.js';
import { RUNDEN_MODI, RUNDEN_NAMEN, castRunde, cleanRunde, rundeNext, rundeStage, rundeStatus, rundeLeft, STREIT_MS, STREIT_MIN_MS } from './runde.js';
import { rundeAnsicht, putzeRunde, rundeKnopf } from './runde-ansicht.js';
import { stimmenFallen, seitenWahl, letztesWort, zettelLicht, dramaWeg, rundeSperre, EO_DAUER, WORT_DAUER, VORSATZ_DAUER } from './drama.js';
import { castVorsatz, cleanVorsatz, vorsatzNext, vorsatzStatus, vorsatzLeft } from './vorsatz.js';
import { rueckKarte, rueckDauer, KNAPP_TEXT, strafText, strafeAngesagt, DOPPELT_LICHT } from './rueckblick.js';
import { setFx, fxOn, confetti, confettiRain, clearConfetti, replay, shake, floatEmoji, countUp, countdown, curtain, applyTheme, CURTAIN_SWAP_MS, nebel, pruefTakt, pruefDauer, duellStart, DUELL_MS } from './fx.js';
import { PACKS, PACK_NAMES, PACK_HINTS } from './questions.js';
import { EDITIONS, EDITION_NAMES, EDITION_HINTS } from './words.js';

const STORE_KEY = 'grimazo.host.v1';
const THEME_KEY = 'grimazo.theme';   // zuletzt gewählte Farbwelt (bleibt für den nächsten Raum)
const COLORS = ['#ff3d7f', '#ffd93b', '#3ddba8', '#4cb8ff', '#f5ead6', '#b58cff', '#b8f03a', '#ff6b6b'];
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
let discussTimer = 0;
let voteTimer = 0;     // Countdown beim Wählen (Feigling-Zeit)
let falschKey = '';    // zuletzt gezeichneter Schritt von „Der Falsche“
let falschTimer = 0;   // Countdown bei „Der Falsche“
let falschLockUntil = 0, wortDa = '', dramaWo = '';
let doppeltBis = 0;      // so lange schreiben die Lichter „Doppelte Strafe“
let rueckKey = '';       // welche Karte des Rückblicks gerade steht
let rueckTimer = 0;
let letzteStimmen = 0;
let falschTimers = []; // Spannungs-Pausen beim Aufdecken            // zählt den Knopf während der Diskussion runter (Zeit steht in room.poll.discussUntil)
let rachKey = '';                // welcher Rache-Schritt gerade läuft
let rachTimers = [];
let rachLauf = 0;               // Takt der durchlaufenden Köpfe bei der Rache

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

/** „Brutal 💀“ -> „Brutal“: In der kleinen Kopfzeile bricht das Emoji sonst allein um. */
const ohneBild = (s) => (s || '').replace(/ \S+$/, '');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Beim Verbinden sagt der Knopf, was gerade passiert, sonst drückt man ihn nochmal. */
function oeffnet(an) { $('btn-open').disabled = an; $('btn-open').textContent = an ? 'Öffne Raum …' : 'Raum öffnen'; }

async function openRoom() {
  unlockAudio();
  oeffnet(true);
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
      oeffnet(false);
      return;
    }
  }
  $('start-error').textContent = 'Kein freier Raumcode gefunden. Bitte nochmal versuchen.'; tellParent({ type: 'error', msg: 'Kein freier Raumcode gefunden. Bitte nochmal versuchen.' });
  oeffnet(false);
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
  oeffnet(false);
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
    case 'bet': {
      const b = cleanBet(msg);
      if (!b || room.phase !== 'frage' || !room.poll || b.round !== room.round || b.n !== room.poll.n) break;
      if (castBet(room, info.token, b.bet).ok) { persist(); broadcastStage(); }
      break;
    }
    case 'joker': {
      if (!Number.isInteger(msg.round) || room.phase !== 'frage' || !room.poll || msg.round !== room.round || msg.n !== room.poll.n) break;
      if (useJoker(room, info.token).ok) { sfx.click(); persist(); broadcastStage(); render(); }
      break;
    }
    case 'falsch': {
      const m = cleanFalsch(msg);
      if (!m || room.phase !== 'falsch' || !room.falsch || m.round !== room.round || m.n !== room.falsch.n) break;
      if (castFalsch(room, info.token, m.a, m.choice, Date.now()).ok) { sfx.click(); persist(); broadcastStage(); render(); maybeAutoFalsch(); }
      break;
    }
    case 'vorsatz': {
      const m = cleanVorsatz(msg);
      if (!m || room.phase !== 'vorsatz' || !room.vorsatz || m.round !== room.round || m.n !== room.vorsatz.n) break;
      if (castVorsatz(room, info.token, m).ok) { sfx.click(); persist(); broadcastStage(); render(); maybeAutoVorsatz(); }
      break;
    }
    case 'runde': {
      const m = cleanRunde(msg);
      if (!m || room.phase !== 'runde' || !room.runde || m.round !== room.round || holdView) break;
      if (castRunde(room, info.token, m).ok) { persist(); broadcastStage(); render(); maybeAutoRunde(); }
      break;
    }
    case 'meinung': {
      const m = cleanMeinung(msg);
      if (!m || !MODES.includes(m.mode)) break;
      room.meinungen = [...(Array.isArray(room.meinungen) ? room.meinungen : []), m].slice(-80); // ohne Namen
      persist(); lernenZeigen();
      break;
    }
    case 'revenge': {
      const r = cleanRevenge(msg);
      if (!r || r.round !== room.round) break;
      if (pickRevenge(room, info.token, r.name).ok) { persist(); broadcastStage(); render(); }
      break;
    }
    case 'gelesen':
      if (gelesen(room, info.token)) { sfx.click(); persist(); broadcastStage(); render(); maybeAutoRegeln(); }
      break;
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
    case 'falsch': if (room.phase === 'falsch') doFalschNext(); break;
    case 'vorsatz': if (room.phase === 'vorsatz') doVorsatzNext(); break;
    case 'runde': doRundeNext(); break;
    case 'regeln': doRegelnFertig(); break;
    case 'rueck': if (room.phase === 'rueckblick') doRueckNext(); break;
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
  const weiter = wasPlaying && room.phase !== 'lobby';
  if (weiter) broadcastStage(); // sonst steht der Gegangene noch auf den Knöpfen
  if (wasPlaying) say(weiter ? `${p.name} ist raus. Es geht weiter.` : `${p.name} ist raus. Die Runde wurde beendet.`);
}

// ---------- Start und Ende der Runde ----------

/**
 * Wechsel in eine neue Phase: Vorhang zu, dahinter die neue Ansicht, Vorhang auf.
 * Solange der Vorhang zufährt, bleibt die alte Ansicht stehen. Ohne Effekte wechselt die Ansicht sofort.
 */
function changeScene(text) {
  if (!embed) stimmung(room && room.phase !== 'lobby' ? room.mode : '');
  if (!fxOn()) { render(); return; }
  holdView = true;
  sfx.curtain();
  curtain($('curtain'), text).then(() => { holdView = false; render(); });
}

/** Vor dem ersten Mal: „So geht’s“ auf allen Handys. Danach startet das Spiel. */
function doStart(ohneRegeln = false) {
  if (!room || holdView) return;
  if (!ohneRegeln && brauchtRegeln(room)) {
    const r = startRegeln(room, Date.now());
    if (r.ok) { persist(); broadcastLobby(true); broadcastStage(); render(); return; }
  }
  losGehts(start(room, Date.now()));
}
function doRegelnFertig() { if (room && room.phase === 'regeln' && !holdView) losGehts(regelnFertig(room, Date.now())); }
/** Alle haben „Verstanden“ getippt: kurz warten, dann los. */
function maybeAutoRegeln() {
  if (!room || room.phase !== 'regeln' || !regelnStatus(room, Date.now()).all) return;
  setTimeout(() => { if (room && room.phase === 'regeln' && regelnStatus(room, Date.now()).all) doRegelnFertig(); }, 700);
}
function renderRegeln() {
  const st = regelnStatus(room, Date.now()), ol = $('regeln-liste');
  $('regeln-kind').textContent = 'So geht’s';
  $('regeln-titel').textContent = MODE_NAMEN[room.mode] || 'GRIMAZO';
  if (ol.dataset.mode !== room.mode) { ol.dataset.mode = room.mode; regelListe(ol, room.mode); }
  $('regeln-status').textContent = st.missing.length && st.missing.length <= 3 ? `Wir warten auf ${st.missing.join(' & ')}.` : `${st.got} von ${st.expected} haben es verstanden.`;
  $('btn-regeln').classList.toggle('noch-nicht', !st.all);
}
const MODE_NAMEN = { wer: 'Wer von uns?', falsch: 'Der Falsche', eo: 'Entweder-oder', karte: 'Gesichtertausch: Mit Auftrag', frei: 'Gesichtertausch: Frei', alle: 'Alle auf einen', vorsatz: 'Vorsätze-Raten', jahr: 'Das war 2026', ...RUNDEN_NAMEN };

function losGehts(res) {
  if (!res.ok) { $('hint').textContent = res.why; if (embed) broadcast({ t: 'note', msg: res.why }); return; }
  if (room.phase === 'frage') beginQuiz(); else if (room.phase === 'falsch') beginFalsch(); else if (room.phase === 'vorsatz') beginVorsatz(); else if (room.phase === 'runde') beginRunde(); else beginRound();
}

const QUIZ_NAMES = { wer: 'Wer von uns?', eo: 'Entweder-oder', jahr: 'Das war 2026' };

/** Fragen-Runde beginnt (oder nächste Frage): an alle schicken, Vorhang. */
function beginQuiz(scene = true) {
  quizKey = '';
  clearConfetti();
  persist(); broadcastLobby(true); broadcastStage();
  if (scene) changeScene(QUIZ_NAMES[room.mode] || 'Wer von uns?'); else { sfx.whoosh(); render(); }
}

/** Lernen ohne Umfrage: wie lange redet die Gruppe nach der Auflösung über eine Frage? Nur unsere Frage und Sekunden, keine Namen. */
let aufgeloestUm = 0;
function merkeGespraech(poll, now) {
  if (!aufgeloestUm || poll.kind === 'paket') { aufgeloestUm = 0; return; }
  const q = pollQuestion(poll), s = Math.min(600, Math.round((now - aufgeloestUm) / 1000));
  aufgeloestUm = 0;
  room.gespraeche = [...(Array.isArray(room.gespraeche) ? room.gespraeche : []), { s, mode: room.mode, q: Array.isArray(q) ? q.join(' / ') : String(q || '') }].slice(-120);
  lernenZeigen();
}
/** Nur das Handy, das den Raum geöffnet hat, sieht Rückmeldungen und Gesprächszeiten. */
function lernenZeigen() { tellParent({ type: 'meinungen', liste: room.meinungen || [], gespraeche: room.gespraeche || [] }); }
function doQuizNext() {
  if (!room || room.phase !== 'frage' || !room.poll || holdView) return;
  const now = Date.now();
  if (now < quizLockUntil) return;
  quizLockUntil = now + 900;
  const poll = room.poll;
  if (poll.step === 'vote') { revealPoll(room, Math.random, now); aufgeloestUm = now; persist(); broadcastStage(); render(); return; }
  if (poll.step === 'reveal' && discussLeft(room, now) > 0) { quizLockUntil = 0; return; } // erst verteidigen
  if (poll.step === 'reveal' && poll.kind === 'wer') {
    const next = afterReveal(room);
    if (next !== 'next') { persist(); broadcastStage(); render(); return; }
  }
  merkeGespraech(poll, now);
  if (lastQuestion(room)) { if (!zumRueckblick()) { doBackToLobby(); doStart(); } return; } // erst zurückschauen, dann „Nochmal!“
  nextPoll(room, Math.random, now);
  beginQuiz(false);
}

// ---------- Denken wir gleich?, Elfmeter, Bieten, Heiße Kartoffel ----------

let rundeLock = 0;
const rundeSicht = rundeAnsicht({ kind: $('runde-kind'), box: $('runde-box'), msg: $('runde-status') }, null);
function beginRunde() {
  clearConfetti();
  const v = room.runde; if (v.until) v.until += 2600; // erst geht der Vorhang auf, dann läuft die Zeit
  persist(); broadcastLobby(true); broadcastStage(); changeScene(RUNDEN_NAMEN[room.mode]);
}
function rundeWeiter() {
  const vor = room.runde.step, res = rundeNext(room);
  rundeLock = Date.now() + (res === 'zeigen' ? rundeSperre(room.runde.art, room.runde.result) : 900);
  if (res === 'lobby') { doBackToLobby(); doStart(); return; } // „Nochmal!“
  if (vor !== res || res !== 'warten') { persist(); broadcastStage(); render(); }
}
function doRundeNext() { if (room && room.phase === 'runde' && room.runde && !holdView && Date.now() >= rundeLock && rundeKnopf({ ...room.runde, letzte: false, left: rundeLeft(room, Date.now()) })) rundeWeiter(); }
/** Nach der halben Streitzeit darf man abkürzen: Der Knopf erscheint auf allen Handys. */
let streitFrei = '';
setInterval(() => {
  if (!room || room.phase !== 'runde' || !room.runde || room.runde.step !== 'streit' || holdView) return;
  const k = room.round + ':' + room.runde.n; if (streitFrei !== k && rundeLeft(room, Date.now()) <= STREIT_MS - STREIT_MIN_MS) { streitFrei = k; broadcastStage(); render(); }
}, 250);
/** Alle haben getippt: kurz warten, dann von selbst weiter. */
function maybeAutoRunde() {
  const key = () => (room && room.runde ? room.round + ':' + room.runde.n : ''), k = key();
  if (!k || !rundeStatus(room, Date.now()).all) return;
  setTimeout(() => { if (key() === k && !holdView && rundeStatus(room, Date.now()).all) rundeWeiter(); }, 900);
}
setInterval(() => { if (room && room.phase === 'runde' && room.runde && room.runde.until && !holdView && Date.now() >= room.runde.until) rundeWeiter(); }, 200);
function renderRunde() {
  const st = putzeRunde(rundeStage(room, null, Date.now()), room.round); if (!st) return;
  rundeSicht.male(st, '');
  const t = rundeKnopf(st), b = $('btn-runde-next'); b.hidden = !t; if (t) b.textContent = t; b.classList.toggle('noch-nicht', st.got < st.expected);
}

// ---------- Vorsätze-Raten ----------

let vorsatzKey = '', vorsatzTimer = 0, vorsatzLockUntil = 0;
function beginVorsatz() { vorsatzKey = ''; clearConfetti(); persist(); broadcastLobby(true); broadcastStage(); changeScene('Vorsätze-Raten'); }
function vorsatzWeiter() {
  vorsatzLockUntil = Date.now() + 900;
  const res = vorsatzNext(room, Math.random, Date.now());
  if (res === 'zeigen') vorsatzLockUntil = Date.now() + 4500 + VORSATZ_DAUER; // erst sehen alle den Namen
  if (res === 'lobby') { doBackToLobby(); doStart(); return; } // „Nochmal!“
  if (res === 'warten') { broadcast({ t: 'note', msg: 'Es müssen mindestens zwei von euch etwas schreiben.' }); return; }
  persist(); broadcastStage(); render();
}
function doVorsatzNext() { if (room && room.phase === 'vorsatz' && room.vorsatz && !holdView && Date.now() >= vorsatzLockUntil) vorsatzWeiter(); }
/** Alle haben geschrieben oder getippt: kurz warten, dann von selbst weiter. */
function maybeAutoVorsatz() {
  const key = () => (room && room.vorsatz ? room.round + ':' + room.vorsatz.step + ':' + room.vorsatz.n : ''), k = key();
  if (!k || !vorsatzStatus(room, Date.now()).all) return;
  setTimeout(() => { if (key() === k && vorsatzStatus(room, Date.now()).all) vorsatzWeiter(); }, 1000);
}
function leaveVorsatz() { if (vorsatzTimer) { clearInterval(vorsatzTimer); vorsatzTimer = 0; } vorsatzKey = ''; }
// Dieselbe Reihe mit Köpfen wie in den anderen Spielen: Man sieht, auf wen alle warten
function vorsatzKoepfe(step, st) {
  if (!['schreiben', 'raten'].includes(step)) return;
  const box = $('vorsatz-inhalt'), sig = step + room.players.map((x) => x.name + st.missing.includes(x.name)).join();
  let reihe = box.querySelector('.falsch-reihe'); if (reihe && reihe.dataset.sig === sig) return;
  if (!reihe) { reihe = document.createElement('div'); reihe.className = 'falsch-reihe'; box.append(reihe); }
  reihe.dataset.sig = sig; reihe.replaceChildren(...room.players.map((x) => falschHead(x.name, st.missing.includes(x.name) ? (step === 'raten' ? 'überlegt …' : 'schreibt …') : 'fertig')));
}
function renderVorsatz() {
  const v = room.vorsatz, st = vorsatzStatus(room, Date.now()), key = room.round + ':' + v.step + ':' + v.n;
  $('vorsatz-status').textContent = v.step === 'schreiben' ? `${st.got} von ${st.expected} haben geschrieben.` : v.step === 'raten' ? `${st.got} von ${st.expected} haben getippt.` : '';
  $('btn-vorsatz-next').textContent = { schreiben: 'Los geht’s', raten: 'Auflösen', zeigen: v.n >= v.liste.length ? 'Ergebnis' : 'Nächster Zettel', ende: 'Nochmal!' }[v.step];
  $('btn-vorsatz-next').classList.toggle('noch-nicht', ['schreiben', 'raten'].includes(v.step) && !st.all);
  if (key === vorsatzKey) { vorsatzKoepfe(v.step, st); return; }
  leaveVorsatz(); vorsatzKey = key;
  const box = $('vorsatz-inhalt'), p = (cls, t) => { const x = document.createElement('p'); x.className = cls; x.textContent = t; return x; };
  $('vorsatz-kind').textContent = 'Vorsätze-Raten' + (v.n && v.step !== 'ende' ? ` · Zettel ${v.n} von ${v.liste.length}` : '');
  if (v.step === 'schreiben') { $('vorsatz-titel').textContent = 'Was willst du 2027 besser machen? Schreib es geheim ins Handy.'; box.replaceChildren(); vorsatzKoepfe(v.step, st); return; }
  const z = v.liste[v.n - 1];
  if (v.step === 'raten') {
    $('vorsatz-titel').textContent = `„${z.text}“`; box.replaceChildren(p('falsch-regel', 'Von wem ist das? Schaut euch in die Augen.')); vorsatzKoepfe(v.step, st); replay($('vorsatz-titel'), 'fx-rein'); sfx.whoosh();
    vorsatzTimer = setInterval(() => { if (!room || !room.vorsatz || vorsatzKey !== key) { leaveVorsatz(); return; } if (vorsatzLeft(room, Date.now()) <= 0) vorsatzWeiter(); }, 300);
    return;
  }
  if (v.step === 'zeigen') {
    const r = v.result; box.replaceChildren();
    zettelLicht(z.text).then(() => { if (vorsatzKey !== key) return false; sfx.schreiben(schreibDauer(4)); return lichterSchreiben(r.autor, 4); }).then(() => { if (vorsatzKey !== key) return; box.replaceChildren(p('falsch-spruch', r.autor), p('falsch-regel', r.richtig.length ? `Erraten von ${r.richtig.join(' & ')}` : 'Keiner hat es gemerkt!')); nebel(1); sfx.reveal(2); });
    return;
  }
  $('vorsatz-titel').textContent = v.result.sieger.length ? (v.result.sieger.length > 2 ? `${v.result.sieger.length} von euch gewinnen!` : `${v.result.sieger.join(' & ')} ${v.result.sieger.length > 1 ? 'gewinnen' : 'gewinnt'}!`) : 'Alle gleich gut!';
  const ol = document.createElement('ol'); ol.className = 'falsch-tabelle';
  for (const x of v.result.table) { const li = document.createElement('li'); li.textContent = `${x.name}: ${x.points}`; ol.appendChild(li); }
  box.replaceChildren(ol, ...(v.result.letzte.length ? [p('falsch-regel', `${v.result.letzte.join(' & ')}: ${v.result.strafe}`)] : [])); sfx.win();
}

// ---------- Rückblick (nach der letzten Frage oder Runde) ----------

function zumRueckblick() {
  if (!startRueckblick(room)) return false;
  if (!fxOn()) rueckWeiter(room, true); // ohne Bewegung: gleich alles auf einmal
  clearConfetti(); sfx.heart(false);
  rueckKey = '';
  persist(); broadcastLobby(true); broadcastStage();
  changeScene('Rückblick');
  return true;
}

/** Knopf: solange Karten laufen, ans Ende springen. Danach dasselbe Spiel nochmal. */
function doRueckNext() {
  if (!room || room.phase !== 'rueckblick' || !room.rueck || holdView) return;
  const now = Date.now();
  if (now < quizLockUntil) return;
  quizLockUntil = now + 900;
  if (room.rueck.i >= room.rueck.karten.length) { doBackToLobby(); doStart(); return; }
  rueckWeiter(room, true); persist(); broadcastStage(); render();
}

function leaveRueck() { clearTimeout(rueckTimer); rueckTimer = 0; rueckKey = ''; }

function renderRueck() {
  const r = room.rueck;
  if (!r) return;
  const key = room.round + ':' + r.i;
  if (key === rueckKey) return;
  rueckKey = key;
  clearTimeout(rueckTimer);
  const fertig = r.i >= r.karten.length;
  $('rueck').classList.toggle('alle', fertig);
  $('rueck-kind').textContent = fertig ? 'Das war heute los' : 'Rückblick';
  $('rueck-status').textContent = fertig ? 'Noch eine Runde?' : '';
  const btn = $('btn-rueck-next');
  btn.textContent = fertig ? 'Nochmal!' : 'Überspringen';
  btn.classList.toggle('noch-nicht', !fertig);
  $('rueck-karten').replaceChildren(...(fertig ? r.karten : [r.karten[r.i]]).map((k, i) => {
    const el = rueckKarte(k, i);
    if (k.namen.length) { // Gesichter gibt es nur hier am Laptop
      const reihe = document.createElement('div'); reihe.className = 'rueck-koepfe'; reihe.setAttribute('aria-hidden', 'true');
      for (const name of k.namen) {
        const p = room.players.find((x) => x.name === name), kopf = document.createElement('div');
        kopf.className = 'head-foto';
        if (p) kopf.style.setProperty('--c', colorOf(p));
        fillHead(kopf, p ? thumbFor(p, render) : null, name);
        reihe.appendChild(kopf);
      }
      el.insertBefore(reihe, el.children[1]);
    }
    return el;
  }));
  nebel(1);
  if (fertig) { sfx.win(); if (fxOn()) { confetti({ count: 45, x: 0.06, y: 0.6, power: 0.9 }); confetti({ count: 45, x: 0.94, y: 0.6, power: 0.9 }); } return; }
  sfx.reveal(r.i === r.karten.length - 1 ? 2 : 1);
  rueckTimer = setTimeout(() => {
    if (!room || room.phase !== 'rueckblick' || rueckKey !== key) return;
    rueckWeiter(room); persist(); broadcastStage(); render();
  }, rueckDauer(r.karten[r.i]));
}

/** Wählen mit Zeitdruck: läuft die Zeit ab, wird aufgelöst. Wer dann nichts hat, ist Feigling. */
function startVoteTimer(on) {
  if (voteTimer) { clearInterval(voteTimer); voteTimer = 0; }
  const el = $('quiz-zeit');
  el.hidden = !on;
  if (!on) { sfx.heart(false); return; }
  sfx.heart(true);
  const n = room.poll.n;
  const tick = () => {
    if (!room || room.phase !== 'frage' || !room.poll || room.poll.n !== n || room.poll.step !== 'vote') {
      clearInterval(voteTimer); voteTimer = 0; el.hidden = true; return;
    }
    const left = Math.ceil(voteLeft(room, Date.now()) / 1000);
    el.textContent = String(left);
    el.classList.toggle('knapp', left <= 5);
    if (left <= 5 && left > 0 && el.dataset.last !== String(left)) { sfx.tick(80); sfx.heart(true, true); }
    el.dataset.last = String(left);
    if (left <= 0) {
      clearInterval(voteTimer); voteTimer = 0; el.hidden = true; sfx.heart(false);
      quizLockUntil = Date.now() + 900;
      aufgeloestUm = Date.now(); revealPoll(room, Math.random, aufgeloestUm); persist(); broadcastStage(); render();
    }
  };
  tick();
  voteTimer = setInterval(tick, 250);
}

/** Alle haben gewählt: nach kurzer Pause von selbst auflösen. */
function maybeAutoReveal() {
  if (!room || room.phase !== 'frage' || !room.poll || room.poll.step !== 'vote') return;
  if (!pollStatus(room, Date.now()).all) return;
  const n = room.poll.n;
  setTimeout(() => {
    if (room && room.phase === 'frage' && room.poll && room.poll.n === n && room.poll.step === 'vote' && pollStatus(room, Date.now()).all) {
      quizLockUntil = Date.now() + 900;
      aufgeloestUm = Date.now(); revealPoll(room, Math.random, aufgeloestUm); persist(); broadcastStage(); render();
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
      : st.expected ? `Stimmt am Handy ab: ${st.got} von ${st.expected}.${st.missing.length && st.missing.length < 4 ? ' Fehlt noch: ' + st.missing.join(', ') + '.' : ''}`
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
  nebel(stark / 2);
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
  if (winners.length) finalTimers.push(setTimeout(() => { if (room && room.phase === 'final') nebel(1); }, showAt * 1000));
  $('final-awards').style.setProperty('--d', (showAt + 0.5) + 's');
  replay($('final-awards'), 'fx-spaet');
  const list = $('final-table');
  list.classList.toggle('ohne-sieger', !winners.length);
  list.textContent = '';
  list.style.setProperty('--start', Math.round(showAt * 1000 + 700) + 'ms');
  for (const [i, row] of table.entries()) {
    const li = document.createElement('li');
    li.className = 'fx-reihe';
    li.style.setProperty('--i', String(i));
    const place = document.createElement('b'); place.textContent = row.place + '.';
    const name = document.createElement('span'); name.textContent = row.name;
    const now = document.createElement('small'); now.textContent = row.round ? `+${row.round.points} (${row.round.percent} %)` : room.mode === 'alle' && row.id === room.victim ? 'Opfer' : 'kein Clip';
    const pts = document.createElement('i'); pts.textContent = String(row.points);
    const kopf = document.createElement('div'); kopf.className = 'head-foto';
    const wer = playerById(room, row.id);
    if (wer) kopf.style.setProperty('--c', colorOf(wer));
    fillHead(kopf, wer ? thumbFor(wer, render) : null, row.name);
    li.append(place, kopf, name, now, pts);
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
  later(winAt + PODIUM.settle, () => { sfx.win(); sfx.spiel('jubel', { delay: 0.2 }); confettiRain(4200); shake($('final-podium')); });
  return winAt + PODIUM.settle;
}

// ---------- Fragen-Runde (Anzeige) ----------

/** Diskussionszeit nach dem Auflösen: Knopf zählt runter, erst danach geht es weiter. */
function startDiscuss(on) {
  if (discussTimer) { clearInterval(discussTimer); discussTimer = 0; }
  if (!on) return;
  discussTimer = setInterval(() => {
    if (!room || room.phase !== 'frage' || !room.poll || discussLeft(room, Date.now()) <= 0) {
      clearInterval(discussTimer); discussTimer = 0;
      if (room && room.phase === 'frage') broadcastStage(); // Handys: Knopf wieder frei
    }
    if (room && room.phase === 'frage' && room.poll) quizButton(room.poll.step === 'reveal', room.poll.kind === 'paket');
  }, 250);
}

function quizButton(reveal, paket) {
  const btn = $('btn-quiz-next');
  const poll = room.poll;
  const left = reveal && !paket ? Math.ceil(discussLeft(room, Date.now()) / 1000) : 0;
  const wait = left > 0;
  const ende = lastQuestion(room) && hatRueckblick(room);
  const next = ende ? 'Rückblick' : lastQuestion(room) ? 'Nochmal!' : 'Nächste Frage';
  if (poll.step === 'strafe') {
    btn.textContent = next;
    btn.classList.remove('wartet-diskussion', 'noch-nicht'); btn.setAttribute('aria-disabled', 'false');
    $('quiz-status').textContent = ende ? 'Letzte Strafe erledigt? Dann schaut zurück.' : 'Strafe erledigt? Dann weiter.';
    return;
  }
  const res = poll.result;
  const dran = reveal && poll.kind === 'wer' && res && res.accused && res.accused.length;
  const toPenalty = reveal && poll.kind === 'wer' && res && (dran || (res.bets || []).some((b) => !b.ok) || (res.cowards || []).length);
  const after = toPenalty ? (room.mode === 'jahr' && dran ? 'Erzählen' : 'Zur Strafe') : next;
  btn.textContent = !reveal ? 'Auflösen' : paket ? 'Erste Frage' : wait ? `${after} (${left})` : after;
  btn.classList.toggle('wartet-diskussion', wait);
  const da = reveal ? null : pollStatus(room, Date.now()); // Pink erst, wenn alle gewählt haben
  btn.classList.toggle('noch-nicht', !!da && da.got < da.expected);
  btn.setAttribute('aria-disabled', String(wait));
  if (reveal && !paket) {
    const end = lastQuestion(room) ? ' Das war die letzte Frage!' : '';
    const lost = poll.kind === 'wer' && res ? (res.bets || []).filter((b) => !b.ok).map((b) => b.name) : [];
    const cow = poll.kind === 'wer' && res ? res.cowards || [] : [];
    const extra = (lost.length ? ` Angst-Wette verloren: ${lost.join(', ')}.` : '') + (cow.length ? ` Feigling: ${cow.join(', ')}.` : '') + (res && res.safe && res.safe.length ? ` Joker rettet ${res.safe.join(' & ')}!` : '');
    $('quiz-status').textContent = (wait ? (dran ? `Noch ${left} s.` : `Diskutiert! Wer gewählt hat, sagt warum. Noch ${left} s.`) : 'Fertig gestritten? Dann weiter.') + extra + end;
  }
}

// Spielauswahl: das gewählte Spiel groß, mit Bild und einem Satz
function zeigeAuswahl(knopf) {
  const box = $('auswahl-gross'); if (!knopf || box.dataset.spiel === knopf.dataset.val) return;
  box.dataset.spiel = knopf.dataset.val;
  box.querySelector('img').src = knopf.querySelector('img').getAttribute('src');
  box.querySelector('b').textContent = knopf.querySelector('b').textContent; box.querySelector('p').textContent = knopf.querySelector('span').textContent;
  box.classList.remove('neu'); void box.offsetWidth; box.classList.add('neu');
  $('auswahl-bald').textContent = 'Bald verfügbar: ' + KOMMT.join(', ');
}

// „So geht’s“ in drei Schritten. Steht dort, wo sowieso alle kurz warten (Paket- oder Themenwahl).
function regelListe(ol, mode) { // Texte: REGELN in game.js, gleich auf Laptop und Handy
  ol.className = 'regel';
  ol.replaceChildren(...(REGELN[mode] || []).map((t, i) => {
    const li = document.createElement('li'); li.style.setProperty('--i', String(i));
    const n = document.createElement('b'); n.textContent = String(i + 1);
    const s = document.createElement('span'); s.textContent = t;
    li.append(n, s);
    return li;
  }));
  return ol;
}

// Themen und Pakete: dieselben Kacheln in jedem Spiel
function kacheln(box, liste, namen, tipps) {
  box.replaceChildren(...liste.map((e) => { const c = document.createElement('div'); c.className = 'edition sticker'; c.append(falschLine('edition-name', namen[e]), falschLine('edition-tipp', tipps[e])); return c; }));
}

function renderQuiz() {
  const poll = room.poll;
  if (!poll) return;
  const key = poll.n + ':' + poll.step;
  const st = pollStatus(room, Date.now());
  $('quiz-droht').hidden = !(poll.kind === 'wer' && poll.step === 'vote' && poll.strafe);
  $('quiz').classList.toggle('doppelt', !!poll.strafe2 && poll.step === 'vote');
  if (poll.step === 'strafe') { renderStrafe(key); return; }
  $('quiz-strafen').hidden = true;
  strafeAngesagt($, poll);
  const reveal = poll.step === 'reveal';
  $('quiz-status').textContent = reveal ? '' : st.all ? 'Alle haben gewählt!'
    : st.expected ? `Geheim am Handy wählen: ${st.got} von ${st.expected}.${st.missing.length && st.missing.length < 4 ? ' Fehlt noch: ' + st.missing.join(', ') + '.' : ''}` : 'Gerade ist niemand verbunden.';
  const paket = poll.kind === 'paket';
  quizButton(reveal, paket);
  // Während gewählt wird: Köpfe aller Spieler, wer schon gewählt hat, bekommt einen Haken (nicht was).
  const row = $('quiz-koepfe');
  row.hidden = reveal || paket;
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
  startDiscuss(reveal && !paket);
  startVoteTimer(!reveal && poll.kind === 'wer' && voteLeft(room, Date.now()) > 0);
  const q = pollQuestion(poll);
  const eo = poll.kind === 'eo';
  $('quiz').classList.toggle('ist-eo', eo);
  $('quiz').classList.toggle('zeigt', reveal);
  $('quiz').classList.remove('wartet');
  const packName = PACK_NAMES[poll.pack] || '';
  $('quiz-kind').textContent = paket ? `${QUIZ_NAMES[room.mode] || ''} ` : `${QUIZ_NAMES[room.mode]}${room.mode === 'jahr' ? '' : ' · ' + ohneBild(packName)} · Frage ${poll.n} von ${QUIZ_QUESTIONS}`;
  $('quiz-q').textContent = paket ? (reveal ? 'Welche Fragen wollt ihr?' : 'Welche Fragen? Stimmt am Handy ab!') : eo ? 'Was nimmst du?' : q;
  replay($('quiz-q'), 'fx-rein');
  $('quiz-pakete').hidden = !(paket && !reveal);
  if (paket && !reveal) kacheln($('quiz-pakete'), PACKS, PACK_NAMES, PACK_HINTS);
  $('quiz-eo').hidden = !eo;
  $('quiz-bars').hidden = eo || !reveal;
  $('quiz-explain').hidden = true;
  $('quiz-knapp').hidden = true;
  if (poll.strafe2 && !reveal && fxOn() && voteLeft(room, Date.now()) > VOTE_MS) { // kurzer Lichtmoment, danach stehen beide Strafen da
    doppeltBis = Date.now() + 3200;
    sfx.schreiben(schreibDauer(6)); nebel(1);
    lichterSchreiben(DOPPELT_LICHT, 6).then((da) => { if (da && quizKey === key) sfx.reveal(2); });
  }
  if (eo) {
    $('eo-a').textContent = q[0];
    $('eo-b').textContent = q[1];
    for (const side of ['a', 'b']) { $(`eo-${side}-names`).textContent = ''; $(`eo-${side}-zahl`).textContent = ''; }
    $('quiz-eo').className = 'eo-seiten';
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
    const seiten = $('quiz-eo'), ges = a.length + b.length, za = ges ? Math.round(a.length / ges * 100) : 0;
    $('quiz').classList.add('wartet'); seiten.className = 'eo-seiten spannt';
    const zeigen = () => {
      if (!room || room.phase !== 'frage' || quizKey !== key) return;
      $('quiz').classList.remove('wartet');
      seiten.className = 'eo-seiten offen' + (a.length > b.length ? ' a-gross' : b.length > a.length ? ' b-gross' : '');
      if (ges) { $('eo-a-zahl').textContent = za + ' %'; $('eo-b-zahl').textContent = 100 - za + ' %'; }
      nebel(1); replay(ex, 'fx-knall'); sfx.reveal(res.explain.length ? 2 : 0); if (res.explain.length) sfx.spiel(res.explain.length === 1 ? 'lachen' : 'raunen', { delay: 0.5 });
      if (res.knapp === 'eine') knappZeigen(res.knapp, key);
    };
    quizLockUntil = Date.now() + (fxOn() ? EO_DAUER + 900 : 900);
    if (fxOn()) seitenWahl(q[0], q[1]).then(zeigen); else zeigen();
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
      replay(ex, 'fx-knall'); sfx.reveal(res.winner === 'gemein' || res.winner === 'brutal' ? 2 : 1);
      if (res.winner === 'gemein' || res.winner === 'brutal') shake($('quiz-bars')); else confetti({ count: 60, x: 0.5, y: 0.35, power: 0.8 });
    }, wait);
    return;
  }
  // Ab 6 Leuten nur die mit Stimmen als Balken, der Rest steht in einer Zeile. Sonst läuft die Liste aus dem Bild.
  const reihen = res.counts.length > 5 ? res.counts.filter((c) => c.count > 0) : res.counts;
  box.classList.toggle('viele', reihen.length > 4);
  reihen.forEach((c, i) => {
    const p = room.players.find((x) => x.name === c.name);
    const row = document.createElement('div');
    row.className = 'balken-reihe fx-reihe' + (res.top.includes(c.name) ? ' oben' : '');
    row.style.setProperty('--i', String(res.counts.length - 1 - i)); // der Meistgewählte kommt zuletzt
    if (p) row.style.setProperty('--c', colorOf(p));
    const head = document.createElement('div'); head.className = 'head-foto';
    if (p) fillHead(head, thumbFor(p, render), p.name); else fillHead(head, null, c.name);
    const name = document.createElement('span'); name.className = 'balken-name'; name.textContent = c.name;
    if (c.by && c.by.length) {
      const von = document.createElement('small'); von.className = 'balken-von';
      von.style.setProperty('--d', fxOn() ? (1.2 + (res.counts.length - 1 - i) * 0.25).toFixed(2) + 's' : '0s');
      von.textContent = 'von ' + c.by.join(', ');
      name.appendChild(von);
    }
    const bar = document.createElement('div'); bar.className = 'balken-bar';
    const fill = document.createElement('i'); fill.style.setProperty('--w', (c.count / max * 100).toFixed(0) + '%');
    bar.appendChild(fill);
    const num = document.createElement('b'); num.textContent = String(c.count);
    row.append(head, name, bar, num);
    box.appendChild(row);
  });  if (reihen.length < res.counts.length) {
    const ohne = document.createElement('p'); ohne.className = 'balken-ohne';
    ohne.textContent = 'Ohne Stimme: ' + res.counts.filter((c) => !reihen.includes(c)).map((c) => c.name).join(', ');
    box.appendChild(ohne);
  }

  const ex = $('quiz-explain');
  ex.hidden = false;
  ex.textContent = !res.top.length ? 'Keiner hat gewählt.' : res.top.length > 1 ? `${res.top.join(' & ')}: Wer hat recht? Streitet euch!` : `${res.top[0]}, verteidige dich!`;
  // Die Lichter schreiben den Namen, erst dann kommen Ton und Konfetti. Danach laufen die Balken los (body.lichter-an).
  const los = res.top.length ? stimmenFallen(max, false, res.top.length) : Promise.resolve(true);
  los.then(() => { if (quizKey !== key) return false; if (fxOn() && res.top.length) sfx.schreiben(schreibDauer(Math.max(3, Math.min(6, st.got)))); return lichterSchreiben(res.top.join(' & '), st.got); }).then(() => {
    if (!room || room.phase !== 'frage' || quizKey !== key) return;
    knappZeigen(res.knapp, key);
    nebel(1); replay(ex, 'fx-knall'); sfx.reveal(2);
    if (res.top.length) sfx.spiel(room.mode === 'jahr' ? 'ooh' : 'lachen', { delay: 0.6 });
    if (res.top.length) { confetti({ count: 45, x: 0.08, y: 0.6, power: 0.9 }); confetti({ count: 45, x: 0.92, y: 0.6, power: 0.9 }); } // an den Seiten, nie über dem Text
  });
}

/** „Nur eine Stimme Unterschied!“ kommt erst, wenn der Name schon dasteht. Nur bei echten Zahlen (game.js knappheit). */
function knappZeigen(knapp, key) {
  if (!knapp) return;
  const el = $('quiz-knapp');
  el.textContent = KNAPP_TEXT[knapp]; el.hidden = false; el.classList.add('spaeter'); // Platz ist schon da, nichts springt
  setTimeout(() => {
    if (!room || room.phase !== 'frage' || quizKey !== key) return;
    el.classList.remove('spaeter');
    replay(el, 'fx-weich'); sfx.count(2);
  }, fxOn() ? 1900 : 0);
}

/** Strafe am großen Bildschirm: groß, wen es trifft und was er tun muss. Darunter Wette und Feigling. */
/**
 * Viele Strafen auf einmal liest keiner. Ab `ab` Leuten steht immer eine groß da, die Namen darunter bleiben als Übersicht.
 * Läuft im Kreis, bis der Bildschirm wechselt; jeder hat seine Strafe zusätzlich am eigenen Handy.
 */
function strafenNacheinander(list, items, why, ab) {
  const viele = items.length >= ab;
  list.classList.toggle('nacheinander', viele);
  if (!viele) return false;
  list.textContent = '';
  const gross = document.createElement('li'); gross.className = 'strafe-gross';
  const wer = document.createElement('b'), was = document.createElement('span');
  gross.append(wer, was);
  const namen = items.map((x) => { const li = document.createElement('li'); li.className = 'strafe-name'; li.textContent = x.name; return li; });
  list.append(gross, ...namen);
  let i = -1;
  const weiter = () => {
    i = (i + 1) % items.length;
    const x = items[i];
    wer.textContent = `${x.name} (${x.why.map((w) => why[w] || w).join(', ')})`;
    was.textContent = x.strafe;
    namen.forEach((li, k) => li.classList.toggle('dran', k === i));
    replay(gross, 'fx-weich');
  };
  weiter();
  const uhr = setInterval(() => { if (!gross.isConnected) clearInterval(uhr); else weiter(); }, 4200);
  return true;
}

function renderStrafe(key) {
  $('quiz-pakete').hidden = true;
  const poll = room.poll;
  quizButton(true, false);
  if (key === quizKey) return;
  quizKey = key;
  startDiscuss(false); startVoteTimer(false);
  $('quiz-bars').hidden = true; $('quiz-explain').hidden = true; $('quiz-knapp').hidden = true; $('quiz-eo').hidden = true; $('quiz-koepfe').hidden = true;
  const box = $('quiz-strafen');
  box.hidden = false;
  const all = poll.punished || [];
  const main = all.filter((x) => x.why.includes('gewaehlt'));
  const rest = all.filter((x) => !main.includes(x));
  $('quiz-q').textContent = main.length ? `${main.map((x) => x.name).join(' & ')}, ${main.length > 1 ? 'ihr seid' : 'du bist'} dran!` : 'Nicht gewählt, trotzdem dran!';
  const heads = $('strafe-koepfe');
  heads.textContent = '';
  for (const x of main) {
    const p = room.players.find((y) => y.name === x.name);
    const head = document.createElement('div'); head.className = 'head-foto';
    if (p) head.style.setProperty('--c', colorOf(p));
    fillHead(head, p ? thumbFor(p, render) : null, x.name);
    heads.appendChild(head);
  }
  const text = $('strafe-text');
  text.hidden = !main.length;
  strafText(text, main[0]);
  const WHY = { wette: 'Angst-Wette verloren', feigling: 'nicht gewählt' };
  const list = $('strafe-liste');
  list.textContent = '';
  rest.forEach((x, i) => {
    const li = document.createElement('li');
    li.style.setProperty('--d', fxOn() ? (0.9 + i * 0.35).toFixed(2) + 's' : '0s');
    const b = document.createElement('b'); b.textContent = `${x.name} (${x.why.map((w) => WHY[w] || w).join(', ')}): `;
    li.append(b, document.createTextNode(x.strafe));
    list.appendChild(li);
  });
  const reihum = strafenNacheinander(list, rest, WHY, 3);
  sfx.heart(false);
  box.classList.toggle('viele', reihum);
  sfx.bass();
  replay(main.length ? text : list, 'fx-knall');
  if (main.length) shake($('quiz'));
}

// ---------- Der Falsche (Ablauf und Anzeige) ----------

function beginFalsch() {
  falschKey = '';
  clearConfetti();
  persist(); broadcastLobby(true); broadcastStage();
  changeScene('Der Falsche');
}

function doFalschNext() {
  if (!room || room.phase !== 'falsch' || !room.falsch || holdView) return;
  const now = Date.now();
  if (now < falschLockUntil) return;
  falschLockUntil = now + 900;
  const res = falschNext(room, Math.random, now);
  if (res === 'lobby') { if (!zumRueckblick()) doBackToLobby(); return; }
  persist(); broadcastStage(); render();
}

/** Alle haben getippt: kurz warten, dann von selbst weiter. */
function maybeAutoFalsch() {
  const f = room && room.falsch;
  if (!f || !['edition', 'wort', 'streit', 'vote', 'raten'].includes(f.step) || !falschStatus(room, Date.now()).all) return;
  const key = f.n + ':' + f.step;
  setTimeout(() => {
    const g = room && room.falsch;
    if (g && g.n + ':' + g.step === key && falschStatus(room, Date.now()).all) {
      falschLockUntil = Date.now() + 900;
      falschNext(room, Math.random, Date.now()); persist(); broadcastStage(); render();
    }
  }, 1200);
}

function leaveFalsch() {
  if (falschTimer) { clearInterval(falschTimer); falschTimer = 0; }
  falschTimers.forEach(clearTimeout); falschTimers = [];
  falschKey = '';
}

/** Countdown beim Abstimmen und Raten, mit Herzschlag. Läuft die Zeit ab, geht es von selbst weiter. */
function startFalschTimer() {
  if (falschTimer) { clearInterval(falschTimer); falschTimer = 0; }
  const f = room.falsch;
  const el = $('falsch-zeit');
  const on = ['streit', 'vote', 'raten'].includes(f.step) && falschLeft(room, Date.now()) > 0;
  el.hidden = !on;
  if (!on) { sfx.heart(false); return; }
  const key = f.n + ':' + f.step, ruhig = f.step === 'streit'; // beim Streiten klopft das Herz erst am Schluss
  sfx.heart(!ruhig);
  const tick = () => {
    const g = room && room.falsch;
    if (!g || g.n + ':' + g.step !== key) { clearInterval(falschTimer); falschTimer = 0; el.hidden = true; return; }
    const left = Math.ceil(falschLeft(room, Date.now()) / 1000);
    el.textContent = left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : String(left);
    if (ruhig && left === 15) sfx.heart(true);
    el.classList.toggle('knapp', left <= 5);
    if (left <= 5) sfx.heart(true, true);
    if (left <= 0) {
      clearInterval(falschTimer); falschTimer = 0; el.hidden = true; sfx.heart(false);
      falschLockUntil = Date.now() + 900;
      falschNext(room, Math.random, Date.now()); persist(); broadcastStage(); render();
    }
  };
  tick();
  falschTimer = setInterval(tick, 250);
}

function falschHead(name, extra) {
  const p = room.players.find((x) => x.name === name);
  const el = document.createElement('div'); el.className = 'falsch-kopf';
  if (p) el.style.setProperty('--c', colorOf(p));
  const head = document.createElement('div'); head.className = 'head-foto';
  fillHead(head, p ? thumbFor(p, render) : null, name);
  const label = document.createElement('span'); label.textContent = name;
  el.append(head, label);
  if (extra) { const x = document.createElement('small'); x.textContent = extra; el.appendChild(x); }
  return el;
}

function falschButton(f) {
  const btn = $('btn-falsch-next');
  const st = falschStatus(room, Date.now());
  const last = f.n >= FALSCH_ROUNDS;
  const r = f.result;
  btn.textContent = { edition: 'Thema festlegen', wort: 'Los geht’s', reden: 'Weiter', streit: 'Abstimmen!', vote: 'Auflösen', reveal: r && r.caught ? 'Letzte Chance' : 'Ergebnis', raten: 'Ergebnis', ende: last ? 'Rückblick' : 'Nächste Runde' }[f.step] || 'Weiter';
  btn.classList.toggle('noch-nicht', ['edition', 'wort', 'reden', 'streit', 'vote'].includes(f.step) && (f.step === 'reden' || st.got < st.expected));
  $('falsch-status').textContent = f.step === 'edition' ? `${st.got} von ${st.expected} haben gewählt.`
    : f.step === 'wort' ? `${st.got} von ${st.expected} haben ihr Wort angeschaut.`
      : f.step === 'reden' ? `Runde ${Math.floor(f.dran / f.order.length) + 1} von ${WORT_RUNDEN}. Danach streitet ihr.`
      : f.step === 'streit' ? `${st.got} von ${st.expected} wollen abstimmen.`
      : f.step === 'vote' ? `${st.got} von ${st.expected} haben abgestimmt. Wer nicht wählt, ist Feigling.`
        : f.step === 'raten' ? `${r ? r.imposter : ''} rät jetzt am Handy das Wort …`
          : f.step === 'ende' && last ? 'Das war die letzte Runde.' : '';
}

function falschLine(cls, text) {
  const p = document.createElement('p'); p.className = cls; p.textContent = text; return p;
}

function renderFalsch() {
  const f = room.falsch;
  if (!f) return;
  falschButton(f);
  const key = f.n + ':' + f.step + (f.step === 'reden' ? ':' + f.dran : '');
  if (key === falschKey) return;
  falschKey = key;
  falschTimers.forEach(clearTimeout); falschTimers = [];
  const box = $('falsch-inhalt');
  box.textContent = '';
  box.className = 'falsch-inhalt schritt-' + f.step;
  const r = f.result;
  $('falsch-kind').textContent = f.step === 'edition' ? 'Der Falsche · Thema wählen' : `Der Falsche · ${ohneBild(EDITION_NAMES[f.edition])} · Runde ${f.n} von ${FALSCH_ROUNDS}`;
  startFalschTimer();
  const order = (f.order || []).map((id) => (playerById(room, id) || {}).name).filter(Boolean);
  if (f.step === 'edition') {
    $('falsch-titel').textContent = 'Welches Thema? Stimmt am Handy ab!';
    const list = document.createElement('div'); list.className = 'editionen';
    kacheln(list, EDITIONS, EDITION_NAMES, EDITION_HINTS); box.append(list);
    sfx.whoosh();
    return;
  }
  if (f.step === 'wort') {
    $('falsch-titel').textContent = 'Schaut aufs Handy. Einer von euch kennt das Wort NICHT.';
    box.appendChild(falschLine('falsch-regel', 'Reihum sagt jeder EIN Wort dazu. Zu leicht, und der Falsche errät es. Zu schwer, und ihr haltet euch gegenseitig für den Falschen.'));
    const row = document.createElement('div'); row.className = 'falsch-reihe';
    order.forEach((name, i) => row.appendChild(falschHead(name, `${i + 1}.`)));
    box.appendChild(row);
    sfx.whoosh();
    return;
  }
  if (f.step === 'reden' || f.step === 'streit') {
    const name = order[f.dran % order.length];
    $('falsch-titel').textContent = f.step === 'reden' ? `${name}, sag ein Wort!` : 'Streitet! Wer ist der Falsche?';
    const row = document.createElement('div'); row.className = 'falsch-reihe' + (f.step === 'reden' ? ' pruefung' : ' verdacht');
    order.forEach((n) => { const k = falschHead(n); if (f.step === 'reden' && n === name) k.classList.add('prueft'); row.appendChild(k); });
    box.appendChild(row);
    if (f.step === 'streit') { box.appendChild(falschLine('falsch-regel', 'Fragt nach: Warum genau dieses Wort?')); sfx.whoosh(); }
    return;
  }
  if (f.step === 'vote') {
    $('falsch-titel').textContent = 'Wer ist der Falsche? Stimmt am Handy ab!';
    const row = document.createElement('div'); row.className = 'falsch-reihe verdacht';
    order.forEach((name) => row.appendChild(falschHead(name)));
    box.appendChild(row);
    return;
  }
  if (f.step === 'reveal') {
    falschLockUntil = Date.now() + 3200; // erst die Spannung, dann weiter
    $('falsch-titel').textContent = r.accused || !r.counts.some((c) => c.count > 0) ? 'Und der Falsche ist …' : 'Gleichstand! Und der Falsche ist …';
    const bars = document.createElement('ul'); bars.className = 'falsch-stimmen';
    for (const c of r.counts.filter((x) => x.count > 0)) {
      const li = document.createElement('li');
      li.append(falschLine('stimmen-name', `${c.name}: ${c.count}`), falschLine('stimmen-von', c.by.length ? 'von ' + c.by.join(', ') : ''));
      bars.appendChild(li);
    }
    const alle = order.includes(r.imposter) ? order : [...order, r.imposter], n = alle.length;
    const reihe = document.createElement('div'); reihe.className = 'falsch-reihe pruefung';
    const kopf = new Map(alle.map((name) => [name, falschHead(name, ' ')]));
    reihe.append(...kopf.values()); box.append(reihe, bars);
    const da = () => room && room.phase === 'falsch' && falschKey === key;
    const frei = (name) => { const k = kopf.get(name); k.classList.remove('prueft'); k.classList.add('frei'); k.querySelector('small').textContent = 'war es nicht'; };
    const fest = () => {
      if (!da()) return;
      kopf.get(r.imposter).classList.add('war-es'); box.classList.add('aufgeloest');
      $('falsch-titel').textContent = `${r.imposter} war der Falsche!`; replay($('falsch-titel'), 'fx-knall');
      if (!r.caught) box.appendChild(falschLine('falsch-regel', r.accused ? `${r.accused} war es nicht. ${r.imposter} kommt davon!` : `Keiner hat's gemerkt. ${r.imposter} kommt davon!`));
      nebel(1); sfx.reveal(2); sfx.spiel(r.caught ? 'jubel' : 'raunen', { delay: 0.4 }); shake($('falsch')); reihe.classList.remove('duell-zwei');
    };
    // Einer nach dem anderen wird freigesprochen, der Beschuldigte kommt so spät wie möglich. Den Namen schreiben die Lichter.
    const rest = alle.filter((x) => x !== r.imposter).sort((x, y) => (x === r.accused) - (y === r.accused));
    if (!fxOn()) { rest.forEach(frei); fest(); return; }
    falschLockUntil = Date.now() + pruefDauer(n) + schreibDauer(4) + 400;
    sfx.heart(true, 1.05);
    const takt = pruefTakt(n);
    const zwei = [rest[rest.length - 1], r.imposter].filter(Boolean).sort((x, y) => x.localeCompare(y, 'de'));
    falschTimers.push(setTimeout(() => { if (!da()) return; reihe.classList.add('duell-zwei'); zwei.forEach((x) => kopf.get(x).classList.add('zweifel')); $('falsch-titel').textContent = zwei.join(' oder ') + '?'; replay($('falsch-titel'), 'fx-knall'); sfx.spiel('stempel'); sfx.heart(true, 1.6); }, duellStart(n)));
    falschTimers.push(setTimeout(() => sfx.heart(false), duellStart(n) + DUELL_MS - 600));
    rest.slice(0, -1).forEach((name, i) => {
      falschTimers.push(setTimeout(() => { kopf.get(name).classList.add('prueft'); sfx.tick(60); }, 700 + i * takt));
      falschTimers.push(setTimeout(() => frei(name), 700 + i * takt + takt * 0.62));
    });
    falschTimers.push(setTimeout(() => { if (!da()) return; $('falsch-titel').textContent = 'Und der Falsche ist …'; zwei.forEach((x) => kopf.get(x).classList.remove('zweifel')); sfx.schreiben(schreibDauer(4)); lichterSchreiben(r.imposter, 4).then(() => { rest.slice(-1).forEach(frei); fest(); }); }, pruefDauer(n)));
    return;
  }
  if (f.step === 'raten') {
    $('falsch-titel').textContent = `${r.imposter}, letzte Chance: Welches Wort war es?`;
    box.appendChild(falschLine('falsch-regel', 'Rät er richtig, rettet er sich. Rät er falsch, kassiert er die Strafe.'));
    const list = document.createElement('div'); list.className = 'raten-woerter';
    for (const w of f.options) list.appendChild(falschLine('raten-wort sticker', w));
    box.appendChild(list);
    return;
  }
  // ende: Wer erwischt wurde, hat geraten. Erst steht sein Wort allein da, dann kommt die Wahrheit.
  if (r.caught && fxOn() && wortDa !== room.round + ':' + key) {
    falschLockUntil = Date.now() + WORT_DAUER + 1500; $('falsch-titel').textContent = '';
    letztesWort(r.imposter, r.guessWord).then(() => { if (falschKey === key && room && room.falsch) { wortDa = room.round + ':' + key; falschKey = ''; render(); } });
    return;
  }
  const crew = r.winner === 'crew';
  const richtig = ((r.counts || []).find((c) => c.name === r.imposter) || { by: [] }).by;
  $('falsch-titel').textContent = `Das Wort war: ${r.word}`;
  const spruch = falschLine('falsch-spruch ' + (crew ? 'erwischt' : 'entkommen'), crew ? 'ERWISCHT!' : r.caught ? 'GERETTET!' : 'DER FALSCHE GEWINNT!');
  box.appendChild(spruch);
  box.appendChild(falschLine('falsch-regel', r.caught
    ? (r.guessed ? `${r.imposter} hat „${r.guessWord}“ geraten. Richtig! Er rettet sich.` : `${r.imposter} hat ${r.guessWord ? `„${r.guessWord}“` : 'nichts'} geraten. Falsch!`)
    : richtig.length ? `${r.imposter} kommt davon. Nur ${richtig.join(' & ')} ${richtig.length > 1 ? 'hatten' : 'hatte'} recht.` : `${r.imposter} war der Falsche und keiner hat's gemerkt.`));
  const WHY = { erwischt: 'erwischt', reingelegt: 'reingelegt', feigling: 'Feigling' };
  const list = document.createElement('ul'); list.className = 'strafen-liste';
  r.punished.forEach((x, i) => {
    const li = document.createElement('li');
    li.style.setProperty('--d', fxOn() ? (0.6 + i * 0.3).toFixed(2) + 's' : '0s');
    const was = document.createElement('p'); was.textContent = x.strafe;
    li.append(falschHead(x.name, x.why.map((w) => WHY[w] || w).join(', ')), was);
    list.appendChild(li);
  });
  list.classList.add('mit-kopf');
  if (strafenNacheinander(list, r.punished, WHY, 4)) list.classList.remove('mit-kopf');
  box.appendChild(list);
  if (r.last && r.table.length) {
    const t = document.createElement('ol'); t.className = 'falsch-tabelle';
    for (const row of r.table) { const li = document.createElement('li'); li.textContent = `${row.name}: ${row.points} Punkte`; t.appendChild(li); }
    box.append(falschLine('falsch-regel', 'Punkte'), t);
  }
  sfx.reveal(2); if (r.punished.length) sfx.spiel('strafe', { delay: 1.2 });
  if (crew) { sfx.spiel('jubel', { delay: 0.35 }); confetti({ count: 90, x: 0.5, y: 0.3, power: 0.9 }); } else sfx.spiel('raunen', { delay: 0.35 });
  replay(spruch, 'fx-knall'); shake($('falsch'));
}

// ---------- Rache (Anzeige) ----------

function isDrama(room) {
  if (!room) return false;
  if (room.phase === 'rache') return true;
  if (room.phase === 'frage') return !!room.poll && room.poll.step === 'strafe';
  if (room.phase === 'falsch') return !!room.falsch && ['reveal', 'raten', 'ende'].includes(room.falsch.step);
  return false;
}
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
      warn.textContent = 'Testfassung: läuft gerade nur auf diesem Laptop.';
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
  const now = Date.now(), wo = [room.phase, room.round, (room.poll || {}).n, (room.poll || {}).step, (room.falsch || {}).n, (room.falsch || {}).step, (room.vorsatz || {}).n, (room.vorsatz || {}).step].join(':');
  if (wo !== dramaWo) { dramaWo = wo; dramaWeg(); } // neuer Schritt oder Lobby: die alte Bühne ist vorbei
  document.body.dataset.spiel = room.mode;
  const playing = room.phase === 'play';
  const shuffling = now < shuffleUntil;
  const heads = $('heads');
  const onStage = room.phase === 'premiere';
  const final = room.phase === 'final';
  const quiz = room.phase === 'frage';
  const rache = room.phase === 'rache';
  const falsch = room.phase === 'falsch';
  const rueck = room.phase === 'rueckblick';
  $('view-room').classList.toggle('spielt', playing && !shuffling);
  $('host-grid').hidden = onStage || final || quiz || rache || falsch || rueck || ['vorsatz', 'runde'].includes(room.phase);
  $('runde').hidden = room.phase !== 'runde';
  if (room.phase !== 'runde') rundeSicht.aus();
  $('vorsatz').hidden = room.phase !== 'vorsatz';
  if (room.phase !== 'vorsatz') leaveVorsatz();
  $('rueck').hidden = !rueck;
  const regeln = room.phase === 'regeln';
  if (regeln) $('host-grid').hidden = true;
  $('regeln').hidden = !regeln;
  if (!rueck) leaveRueck();
  $('falsch').hidden = !falsch;
  if (!falsch) leaveFalsch();
  if (!quiz && !falsch && room.phase !== 'runde') sfx.heart(false);
  // Jede abgegebene Stimme ist ein Licht. Sonst sind keine Lichter da.
  const doppeltLaeuft = quiz && room.poll && room.poll.strafe2 && room.poll.step === 'vote' && now < doppeltBis;
  if (!doppeltLaeuft && (!quiz || !room.poll || room.poll.step !== 'reveal') && !(falsch && room.falsch.step === 'reveal') && !(room.phase === 'vorsatz' && room.vorsatz.step === 'zeigen')) lichterWeg();
  if (room.phase === 'lobby') lichterStimmen(room.players.length, true); // jeder Spieler ist ein Licht
  else {
    const stimmenJetzt = quiz && room.poll && room.poll.step === 'vote' ? pollStatus(room, now).got : falsch && ['vote', 'edition'].includes(room.falsch.step) ? falschStatus(room, now).got : 0; // auch bei „Der Falsche“ ist jede Stimme ein Licht
    lichterStimmen(stimmenJetzt);
    if (stimmenJetzt > letzteStimmen) nebel(0.8);
    letzteStimmen = stimmenJetzt;
  }
  // Dunkler Look nur bei Strafen, Aufdecken und Rache (Samet, 21.12.2026). Fragen, Abstimmung und Ergebnis laufen im Glas-Look.
  document.body.classList.toggle('drama', isDrama(room));
  $('stage').hidden = !onStage;
  $('final').hidden = !final;
  $('quiz').hidden = !quiz;
  $('rache').hidden = !rache;
  if (!rache) stopRache();
  if (regeln) { renderRegeln(); return; }
  if (rueck) { renderRueck(); return; }
  if (falsch) { renderFalsch(); return; }
  if (room.phase === 'vorsatz') { renderVorsatz(); return; }
  if (room.phase === 'runde') { renderRunde(); return; }
  if (quiz) { renderQuiz(); return; }
  if (rache) { renderRache(); return; }
  if (onStage) { renderStage(); return; }
  if (!onStage && shownClip) { shownClip = ''; revealKey = ''; $('stage-video').pause(); $('stage-intro').hidden = true; }
  if (!final) leaveFinal();
  if (final) { renderFinal(); return; }

  // Köpfe der Spieler (bleiben im DOM, damit die Einflug-Animation nur einmal läuft)
  belebe(heads);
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
    const neu = !el.isConnected;
    if (heads.children[i] !== el) heads.insertBefore(el, heads.children[i] || null);
    if (neu) { // jeder Spieler ist ein Licht: es fliegt herein und wird zum Kopf
      const r = el.getBoundingClientRect();
      if (r.width) lichtFlug([window.innerWidth * (i % 2 ? 1.05 : -0.05), window.innerHeight * 0.2], [r.left + r.width / 2, r.top + r.height * 0.4], { dauer: 0.7, breite: 13 });
    }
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
          : judge ? 'ist das Opfer' : hasClip ? 'Clip ist da' : 'dreht …';
    el.classList.toggle('opfer', judge);
    el.querySelector('.head-weg').setAttribute('aria-label', `${p.name} entfernen`);
    fillHead(el.querySelector('.head-foto'), thumbFor(p, render), p.name);
  });
  for (const [id, el] of headEls) if (!seen.has(id)) {
    const r = el.getBoundingClientRect();
    if (r.width) lichtFlug([r.left + r.width / 2, r.top + r.height * 0.4], [window.innerWidth / 2, -120], { dauer: 0.7, breite: 11 });
    el.remove(); headEls.delete(id);
  }

  // Freie Plätze (nur in der Lobby)
  const frei = playing ? '' : room.players.length + '/' + Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, room.players.length + 1));
  if (heads.dataset.frei !== frei) heads.querySelectorAll('.head.frei').forEach((el) => el.remove());
  if (!playing && heads.dataset.frei !== frei) {
    // Nur so viele leere Plätze, wie bis zum Start fehlen, plus einer für den Nächsten (Lobby wie Stilbild 2, 21.12.2026)
    const shown = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, room.players.length + 1));
    for (let i = room.players.length; i < shown; i++) {
      const el = makeHead();
      el.classList.add('frei');
      el.querySelector('.head-foto').textContent = '?';
      el.querySelector('.head-name').remove();
      el.querySelector('.head-weg').remove();
      el.querySelector('.head-status').textContent = i < MIN_PLAYERS ? 'fehlt noch' : 'frei';
      heads.appendChild(el);
    }
  }
  heads.dataset.frei = frei;

  // Einstellungen (nur in der Lobby zu sehen)
  $('options').hidden = playing;
  for (const btn of document.querySelectorAll('[data-opt]')) btn.setAttribute('aria-pressed', String(room[btn.dataset.opt] === btn.dataset.val));
  const quizMode = QUIZ_MODES.includes(room.mode) || ['falsch', 'vorsatz'].includes(room.mode) || !!RUNDEN_MODI[room.mode]; // ohne Kamera: keine Clip-Einstellung
  $('wahl-clips').hidden = quizMode;
  // Nur die gewählte Karte erklärt sich, dafür groß genug für 3 m Abstand.
  const gewaehlt = document.querySelector('[data-opt="mode"][aria-pressed="true"] span');
  $('options-hint').textContent = gewaehlt ? gewaehlt.textContent + '.' : '';
  zeigeAuswahl(gewaehlt && gewaehlt.closest('button'));

  // Texte und Knöpfe
  const n = room.players.length;
  $('crowd-count').textContent = playing ? '' : `${n} von ${MAX_PLAYERS}`;
  const startBtn = $('btn-start'), lobbyBtn = $('btn-lobby'), premiereBtn = $('btn-premiere');
  $('crowd-kind').hidden = !playing; $('crowd-kind').textContent = MODE_NAMEN[room.mode] || '';
  if (playing) {
    const cs = clipStatus(room);
    const victim = room.mode === 'alle' ? playerById(room, room.victim) : null;
    $('crowd-title').textContent = shuffling ? (victim ? 'Wen trifft es heute …' : 'Gesichter werden vertauscht …')
      : victim ? `Heute sind alle … ${victim.name}!` : `Dreht euren Clip! ${CLIP_SECONDS} Sekunden.`;
    $('hint').textContent = shuffling ? ''
      : cs.have === cs.total ? 'Alle Clips sind da. Film ab!'
        : cs.have ? `${cs.have} von ${cs.total} Clips da. Dreht noch: ${cs.missing.join(', ')}.`
          : victim ? `Alle machen ${victim.name} nach, ${CLIP_SECONDS} Sekunden. Die Stimme von ${victim.name} zählt doppelt.`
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
    startBtn.textContent = RUNDEN_MODI[room.mode] ? 'Los geht’s' : quizMode ? 'Erste Frage' : again ? `Runde ${room.round + 1} starten` : 'Start';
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
$('btn-regeln').addEventListener('click', () => doRegelnFertig());
$('btn-regeln-lobby').addEventListener('click', () => doBackToLobby());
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
$('btn-rueck-lobby').addEventListener('click', doBackToLobby);
$('btn-rueck-next').addEventListener('click', () => { unlockAudio(); doRueckNext(); });
$('btn-falsch-next').addEventListener('click', () => { unlockAudio(); doFalschNext(); });
$('btn-vorsatz-next').addEventListener('click', () => { unlockAudio(); doVorsatzNext(); });
$('btn-vorsatz-lobby').addEventListener('click', doBackToLobby);
$('btn-runde-next').addEventListener('click', () => { unlockAudio(); doRundeNext(); });
$('btn-runde-lobby').addEventListener('click', doBackToLobby);
$('btn-falsch-lobby').addEventListener('click', doBackToLobby);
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
  document.dispatchEvent(new Event('grimazo-welt'));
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
  if (!embed) grund(true); // im Gastgeber-Handy ist diese Seite unsichtbar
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
document.addEventListener('pointerdown', unlockAudio, { once: true }); document.addEventListener('visibilitychange', weckeTon);

// Jede Sekunde prüfen, ob jemand weg ist (Status-Wechsel geht dann auch an die Handys).
setInterval(() => {
  if (!room) return;
  if (pruneGhosts(room, Date.now()).length) persist();
  render(); broadcastLobby();
  if (room && room.phase === 'vorsatz') maybeAutoVorsatz();
  if (room && room.phase === 'runde') maybeAutoRunde();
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
    start: () => doStart(true), startMitRegeln: () => doStart(),
    backToLobby: doBackToLobby,
    premiere: doPremiere,
    stageNext,
    nextRound: doNextRound,
    revenge: doRevenge,
    quizNext: doQuizNext,
    falschNext: doFalschNext,
    vorsatzNext: doVorsatzNext, rundeNext: doRundeNext,
    rueckNext: doRueckNext,
    render,
  };
}

const saved = loadSaved();
oeffnet(false); // im HTML gesperrt, bis der Code da ist: sonst geht der erste Klick ins Leere
if (saved) resumeRoom(saved);
else if (!embed && new URLSearchParams(location.search).has('neu')) openRoom(); // auf der Startseite wurde schon „Raum öffnen“ gedrückt: kein zweiter Klick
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

// Im Spiel gehört der Bildschirm der Runde: Die Knöpfe oben kommen erst, wenn sich die Maus bewegt.
let mausTimer = 0;
window.addEventListener('mousemove', () => {
  document.body.classList.add('maus');
  clearTimeout(mausTimer); mausTimer = setTimeout(() => document.body.classList.remove('maus'), 2500);
});
