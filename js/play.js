// Handy-Seite: beitreten, einwilligen, Selfie, warten, Maske.
// Das Selfie liegt nur im Speicher dieser Seite und geht nur an den Host.
import { PROTOCOL, CLIP_SECONDS, normalizeCode, cleanName, REACTIONS, podiumSeconds } from './game.js';
import { PlayerNet } from './net.js';
import { cameraPossible, cameraErrorText, startCamera, stopCamera, micTrack } from './camera.js';
import { MAX_CLIP_CHARS, cleanClip, cleanReact } from './validate.js';
import { makeThumb, fillHead } from './thumb.js';
import { fxOn, confetti, confettiRain, clearConfetti, replay, floatEmoji, countUp, countdown, buzz, curtain, applyTheme } from './fx.js';
import { PACKS, PACK_NAMES, PACK_HINTS } from './questions.js';

const STORE_KEY = 'grimazo.player.v1';
const SELFIE_MAX_SIDE = 800;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const debug = params.has('debug');

const SCREENS = ['s-join', 's-consent', 's-selfie', 's-wait', 's-reveal', 's-mask', 's-sent', 's-vote', 's-final', 's-judge', 's-quiz', 's-rache'];
const MIN_CLIP_SECONDS = 3; // vorher lässt sich die Aufnahme nicht beenden

const state = {
  code: '', name: '', token: '',
  net: null, joined: false, status: 'idle',
  hasFace: false, consent: false,
  lobby: null, assign: null,
  myThumb: null, pendingFace: null, sending: false,
  screen: 's-join', mask: null, maskOn: true, maskReady: false,
  stage: null,   // Stand der Runde vom Host: Aufnahme, Premiere oder Finale
  clip: null,    // mein Clip dieser Runde: { round, blob, mime, data, sending, sent, progress, error }
  redo: false,   // ich drehe gerade nochmal
  rec: null,     // laufende Aufnahme
  voteKey: '', votedKey: '', laugh: false,
  // Premiere am Handy: Clips, die der Host geschickt hat (Stelle -> Blob-Adresse, '' = gibt es nicht). Nur im Speicher.
  shows: new Map(), showWant: -1, showAskedAt: 0, showProgress: 0,
  playKey: '', playError: false, keyAt: 0, sound: null, // sound: null = so wie der Host es eingestellt hat
  revealKey: '', revealBusy: false, finalSig: '', lastReact: 0,
  hosting: false, // dieses Handy hat den Raum geöffnet (die Mitte läuft unsichtbar darin)
  takeoverName: '', // ohne großen Bildschirm: jemand will einen Platz übernehmen
  heir: null, // { rank, snap, faces }: Kopie des Raums, falls das Gastgeber-Handy wegfällt (nur im Speicher)
  quietUntil: 0, // kurz nach dem Verbinden (z. B. Neuladen) gibt es keinen Vorhang und kein Warten im Finale
};
let holdScreen = false; // der Vorhang fährt gerade zu: der alte Bildschirm bleibt noch kurz stehen
let finalTimer = 0;

// ---------- Kleines Gedächtnis. Kein Foto. ----------
// Pro Tab (sessionStorage): Geräte-Geheimnis, Raum und Name. Damit kommt man nach Neuladen wieder rein,
// und zwei Tabs im selben Browser sind zwei verschiedene Spieler (praktisch zum Testen am Laptop).
// Dauerhaft (localStorage): nur der Name, damit man ihn nicht jedes Mal tippen muss.

const NAME_KEY = 'grimazo.name.v1';
function loadStore() {
  let s = {};
  try { s = JSON.parse(sessionStorage.getItem(STORE_KEY) || '{}') || {}; } catch { s = {}; }
  if (!s.name) { try { s.name = localStorage.getItem(NAME_KEY) || ''; } catch { /* privat-Modus */ } }
  return s;
}
function saveStore() {
  try { sessionStorage.setItem(STORE_KEY, JSON.stringify({ token: state.token, name: state.name, room: state.code, host: state.hosting ? state.code || '*' : '' })); } catch { /* privat-Modus */ }
  try { if (state.name) localStorage.setItem(NAME_KEY, state.name); } catch { /* privat-Modus */ }
}
function newToken() {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

// ---------- Anzeige ----------

function show(id) {
  if (state.screen === 's-mask' && id !== 's-mask') stopMask();
  if (state.screen === 's-selfie' && id !== 's-selfie') stopSelfieCam();
  state.screen = id;
  for (const s of SCREENS) $(s).hidden = s !== id;
  window.scrollTo(0, 0);
}

function banner(text) {
  const el = $('banner');
  el.hidden = !text;
  el.textContent = text || '';
}

function setPills(status) {
  const text = status === 'online' ? 'verbunden' : 'verbinde …';
  for (const el of document.querySelectorAll('.screen-kopf .pille')) { el.dataset.state = status; el.textContent = text; }
}

/** Kein frisches Verbinden: Dann darf ein Phasenwechsel mit Vorhang gezeigt werden. */
function calm() {
  return Date.now() > state.quietUntil && !document.hidden;
}

/**
 * Wechsel in eine neue Phase: Vorhang zu, dahinter der neue Bildschirm, Vorhang auf.
 * Solange der Vorhang zufährt, wechselt route() nichts. Ohne Effekte geht es sofort weiter.
 */
function sceneChange(text) {
  if (!fxOn() || !calm()) { route(); return; }
  holdScreen = true;
  buzz(30);
  curtain($('curtain'), text).then(() => { holdScreen = false; route(); });
}

/** Farbwelt des Raums übernehmen (kommt vom Host mit der Lobby). */
function useTheme() {
  if (state.lobby && typeof state.lobby.theme === 'string') applyTheme(state.lobby.theme);
}

/** Entscheidet, welcher Schritt dran ist. */
function route() {
  renderLeitung();
  if (holdScreen) return;
  if (!state.joined) return show('s-join');
  const st = state.stage;
  if (st && st.phase === 'premiere') return showVote();
  if (st && st.phase === 'final') return showFinal();
  if (st && st.phase === 'frage') return showQuiz();
  if (st && st.phase === 'rache') return showRache();
  if (st && st.phase === 'play' && st.judge) return showJudge();
  if (state.assign) {
    if (clipDone()) return showSent();
    if (state.screen !== 's-mask' && state.screen !== 's-reveal') showReveal();
    return;
  }
  if (state.hasFace) return showWait();
  if (state.lobby && state.lobby.phase !== 'lobby') return showWait(); // Runde läuft ohne mich
  show(state.consent ? 's-selfie' : 's-consent');
}

// ---------- Verbindung ----------

function connect() {
  if (state.net) state.net.stop();
  state.joined = false;
  $('join-error').textContent = '';
  $('btn-join').disabled = true;
  $('btn-join').textContent = 'Verbinde …';
  state.net = new PlayerNet({
    code: state.code,
    onStatus: onStatus,
    onOpen: () => { state.showWant = -1; state.net.send({ t: 'hello', v: PROTOCOL, name: state.name, token: state.token }); },
    onMessage: onMessage,
    onBigProgress: (p) => { state.showProgress = p; state.showAskedAt = Date.now(); if (state.screen === 's-vote') renderKinoText(); },
  });
  state.net.start();
}

function disconnect(message) {
  if (state.net) { state.net.stop(); state.net = null; }
  state.heir = null; clearTimeout(heirTimer); heirTimer = 0;
  dropShows(); clearConfetti();
  state.joined = false; state.hasFace = false; state.assign = null; state.lobby = null;
  state.stage = null; state.clip = null; state.redo = false;
  state.myThumb = null; state.pendingFace = null; state.consent = false;
  $('in-consent').checked = false; $('btn-consent').disabled = true;
  dropTargetFace();
  banner('');
  $('btn-join').disabled = false;
  $('btn-join').textContent = 'Beitreten';
  $('join-error').textContent = message || '';
  holdScreen = false;
  clearTimeout(finalTimer); state.finalSig = '';
  applyTheme(''); // zurück zur ersten Farbwelt
  renderLeitung();
  hostJoinForm();
  show('s-join');
}

function onStatus(status) {
  state.status = status;
  setPills(status);
  watchHost(status);
  if (status === 'online') { banner(''); return; }
  if (status === 'unsupported') return disconnect('Dieser Browser kann das leider nicht. Nimm Chrome oder Safari.');
  if (status === 'notfound' && !state.joined) return disconnect(state.hosting ? 'Der Raum geht gerade nicht auf. Internet prüfen und neu laden.' : 'Raum nicht gefunden. Stimmt der Code? Ist der Raum noch offen?');
  if (state.joined) banner(status === 'notfound' ? 'Der Raum ist gerade nicht erreichbar. Ich versuche es weiter …' : 'Verbindung weg. Ich verbinde neu …');
}

function onMessage(msg) {
  switch (msg.t) {
    case 'welcome': {
      const you = msg.you || {};
      // Ist das noch derselbe Laptop? Er kennt ein Kennwort, das nur er und dieses Handy haben.
      const echo = typeof you.echo === 'string' ? you.echo.slice(0, 64) : '';
      const known = knownEcho();
      if (known && echo !== known) {
        forgetRoom();
        disconnect('Das ist nicht mehr derselbe Raum. Bitte neu beitreten.');
        break;
      }
      rememberEcho(echo);
      state.joined = true;
      state.votedKey = ''; // ab jetzt zählt nur, was der Host über meine Stimme sagt
      if (typeof you.name === 'string') state.name = cleanName(you.name);
      if (typeof you.color === 'string' && /^#[0-9a-f]{6}$/i.test(you.color)) document.documentElement.style.setProperty('--c', you.color);
      state.hasFace = !!you.hasFace;
      state.lobby = msg.lobby || null;
      state.quietUntil = Date.now() + 1500;
      useTheme();
      saveStore();
      $('btn-join').disabled = false; $('btn-join').textContent = 'Beitreten';
      // Der Host hat mein Foto verloren (z. B. Raum neu geöffnet): nochmal schicken, wenn ich es noch habe.
      if (!state.hasFace && state.pendingFace && state.faceConfirmed && state.consent && state.lobby && state.lobby.phase === 'lobby') sendSelfie();
      renderWait();
      route();
      break;
    }
    case 'wait':
      // Mein Name ist schon vergeben und gerade offline: Der Host entscheidet am großen Bildschirm.
      $('join-error').textContent = typeof msg.msg === 'string' ? msg.msg.slice(0, 200) : 'Warte, bis dich jemand reinlässt …';
      $('btn-join').textContent = 'Warte …';
      break;
    case 'reject':
      disconnect(typeof msg.msg === 'string' ? msg.msg.slice(0, 200) : 'Beitritt abgelehnt.');
      break;
    case 'lobby':
      state.lobby = msg.lobby || null;
      useTheme();
      renderLeitung();
      if (state.screen === 's-wait') renderWait();
      if (state.lobby && state.lobby.phase === 'lobby' && (state.assign || state.stage)) {
        // Runde vorbei: fremdes Gesicht, eigenen Clip und die Clips der anderen wegwerfen
        dropShows(); clearConfetti(); state.finalSig = ''; clearTimeout(finalTimer);
        state.assign = null; state.stage = null; state.clip = null; state.redo = false;
        dropTargetFace();
        route();
      }
      renderWait();
      if (state.screen === 's-sent') renderSent();
      break;
    case 'assign': {
      if (!msg.target || typeof msg.target.name !== 'string' || !msg.target.face) break;
      const round = Number.isInteger(msg.round) ? msg.round : 0;
      const old = state.assign;
      if (old && old.round === round && old.name === cleanName(msg.target.name) && (state.screen === 's-mask' || state.screen === 's-reveal')) {
        // Dieselbe Zuteilung nochmal (nach Neuverbinden): Maske und Aufnahme laufen weiter.
        if (typeof msg.card === 'string') { old.card = msg.card.slice(0, 160); fillTask(); }
        break;
      }
      state.assign = {
        round, name: cleanName(msg.target.name), face: msg.target.face, thumb: null,
        card: typeof msg.card === 'string' ? msg.card.slice(0, 160) : '',
        mode: msg.mode === 'frei' ? 'frei' : 'karte',
      };
      if (state.clip && state.clip.round !== round) { state.clip = null; state.redo = false; }
      prepareTarget();
      if (holdScreen) break; // der Vorhang zeigt gleich die Karte
      if (clipDone()) route(); else showReveal(); // nach Neuladen mit fertigem Clip nicht nochmal die Karte zeigen
      break;
    }
    case 'stage':
      onStage(msg.stage);
      break;
    case 'show': {
      // Ein Clip der Premiere vom Host. Wird geprüft wie am Host auch und liegt nur im Speicher dieser Seite.
      const st = state.stage;
      if (!st || st.phase !== 'premiere' || msg.round !== st.round || !Number.isInteger(msg.index) || msg.index < 0 || msg.index >= st.total) break;
      const clean = cleanClip(msg);
      const old = state.shows.get(msg.index);
      if (old) URL.revokeObjectURL(old);
      state.shows.set(msg.index, clean ? URL.createObjectURL(new Blob([clean.bytes], { type: clean.mime })) : '');
      if (state.showWant === msg.index) state.showWant = -1;
      pullNext();
      if (state.screen === 's-vote') renderKino();
      break;
    }
    case 'showNone': {
      const st = state.stage;
      if (!st || st.phase !== 'premiere' || msg.round !== st.round || !Number.isInteger(msg.index) || state.shows.get(msg.index)) break;
      state.shows.set(msg.index, '');
      if (state.showWant === msg.index) state.showWant = -1;
      pullNext();
      if (state.screen === 's-vote') renderKino();
      break;
    }
    case 'fx': {
      const r = cleanReact(msg, REACTIONS.length);
      if (r && state.screen === 's-vote') floatEmoji($('fx-layer'), REACTIONS[r.e], { name: cleanName(text(msg.name, 16)) });
      break;
    }
    case 'card':
      if (state.assign && typeof msg.card === 'string') {
        state.assign.card = msg.card.slice(0, 160);
        if (state.stage) state.stage.canSwap = false;
        fillTask();
      }
      break;
    case 'clipOk':
      if (state.clip) { state.clip.sent = true; state.clip.sending = false; state.clip.error = ''; state.clip.data = null; state.clip.replaces = false; }
      buzz(80);
      if (state.screen === 's-sent') { renderSent(); replay($('sent-title'), 'fx-knall'); confetti({ count: 45, y: 0.3, power: 0.8 }); }
      break;
    case 'clipFail':
      if (state.clip) { state.clip.sent = false; state.clip.sending = false; state.clip.error = typeof msg.msg === 'string' ? msg.msg.slice(0, 200) : 'Der Clip wurde nicht angenommen.'; }
      if (state.screen === 's-sent') renderSent();
      break;
    case 'selfieOk':
      state.sending = false;
      state.hasFace = true;
      $('selfie-msg').textContent = '';
      route();
      // Geschafft: Der eigene Kopf springt rein
      if (state.screen === 's-wait') { replay($('me-head').parentElement, 'fx-knall'); confetti({ count: 40, y: 0.3, power: 0.75 }); buzz([40, 40, 90]); }
      break;
    case 'selfieFail':
      state.sending = false;
      selfieReset(typeof msg.msg === 'string' ? msg.msg.slice(0, 200) : 'Das Foto wurde nicht angenommen.');
      break;
    case 'replaced':
      disconnect('Du bist auf einem anderen Gerät beigetreten.');
      break;
    case 'kicked':
      forgetRoom();
      disconnect('Der Host hat dich aus dem Raum entfernt. Dein Foto ist gelöscht.');
      break;
    case 'bye':
      break;
    case 'heir':
      if (msg.rank === 0 || !Number.isInteger(msg.rank)) { state.heir = null; break; }
      if (typeof msg.snap !== 'string' || msg.snap.length > 400000) break;
      state.heir = { rank: Math.min(2, Math.max(1, msg.rank)), snap: msg.snap, faces: { ...(state.heir ? state.heir.faces : {}) } };
      if (msg.faces && typeof msg.faces === 'object') for (const [id, f] of Object.entries(msg.faces)) if (/^p\d{1,3}$/.test(id)) state.heir.faces[id] = f;
      break;
    case 'takeover':
      state.takeoverName = typeof msg.name === 'string' ? cleanName(msg.name) : '';
      renderTakeover();
      break;
    case 'note':
      if (typeof msg.msg === 'string' && !tv()) toast(msg.msg.slice(0, 200));
      break;
    case 'closed':
      dropHostFrame();
      forgetRoom();
      disconnect('Der Raum wurde geschlossen. Alle Fotos sind gelöscht.');
      break;
    default:
      break;
  }
}

const ECHO_KEY = 'grimazo.echo.v1';
function knownEcho() {
  try { const e = JSON.parse(sessionStorage.getItem(ECHO_KEY) || '{}') || {}; return e.room === state.code && typeof e.echo === 'string' ? e.echo : ''; } catch { return ''; }
}
function rememberEcho(echo) {
  try { if (echo) sessionStorage.setItem(ECHO_KEY, JSON.stringify({ room: state.code, echo })); } catch { /* privat-Modus */ }
}

function forgetRoom() {
  try { sessionStorage.removeItem(ECHO_KEY); } catch { /* egal */ }
  try { sessionStorage.setItem(STORE_KEY, JSON.stringify({ token: state.token, name: state.name, room: '' })); } catch { /* egal */ }
}

function leave() {
  if (state.hosting) {
    if (!confirm('Du hast den Raum geöffnet. Raum für alle schließen? Alle Fotos werden gelöscht.')) return;
    if (hostFrame && hostFrame.contentWindow) hostFrame.contentWindow.postMessage({ grimazo: 'play', type: 'close' }, location.origin);
    setTimeout(() => { if (state.joined) { dropHostFrame(); forgetRoom(); disconnect('Der Raum ist geschlossen. Alle Fotos sind gelöscht.'); } }, 1500);
    return;
  }
  if (!confirm('Raum verlassen? Dein Foto wird gelöscht.')) return;
  if (!state.net || !state.net.online || !state.net.send({ t: 'leave' })) {
    alert('Gerade keine Verbindung. Der große Bildschirm erfährt es sonst nicht. Versuch es gleich nochmal.');
    return;
  }
  forgetRoom();
  setTimeout(() => disconnect('Du hast den Raum verlassen. Dein Foto ist gelöscht.'), 250);
}

// ---------- Schritt 1: Code und Name ----------

$('in-code').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
$('join-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const code = normalizeCode($('in-code').value);
  const name = cleanName($('in-name').value);
  if (!name) { $('join-error').textContent = 'Wie heißt du?'; $('in-name').focus(); return; }
  if (state.hosting && !code) {
    // Neuer Raum nur mit Handys: Dieses Handy öffnet ihn und spielt selbst mit.
    state.name = name; saveStore();
    $('btn-join').disabled = true; $('btn-join').textContent = 'Öffne Raum …';
    startHostFrame();
    return;
  }
  if (!code) { $('join-error').textContent = 'Der Code hat 4 Buchstaben. Frag die anderen danach.'; $('in-code').focus(); return; }
  state.code = code; state.name = name;
  saveStore();
  connect();
});

// ---------- Schritt 2: Einwilligung ----------

$('in-consent').addEventListener('change', (e) => { $('btn-consent').disabled = !e.target.checked; });
$('btn-consent').addEventListener('click', () => {
  if (!$('in-consent').checked) return;
  state.consent = true;
  selfieReset('');
  show('s-selfie');
  warmUpVision();
});
$('btn-leave-1').addEventListener('click', leave);
$('btn-leave-2').addEventListener('click', leave);

// ---------- Schritt 3: Selfie ----------

let faceLib = null;
function loadFaceLib() {
  if (!faceLib) faceLib = Promise.all([import('./face-store.js'), import('./landmarker.js')]).then(([store, lm]) => ({ ...store, ...lm }));
  faceLib.catch(() => { faceLib = null; });
  return faceLib;
}
/** Lädt das Erkennungs-Modell schon mal, während der Spieler sich zurechtrückt. */
function warmUpVision() {
  loadFaceLib().then((lib) => lib.getLandmarker('IMAGE')).catch((err) => console.warn('Modell lädt nicht:', err));
}

let selfieMode = 'idle'; // idle | live | checking | ok

function selfieReset(message) {
  selfieMode = 'idle';
  state.pendingFace = null;
  state.faceConfirmed = false;
  $('selfie-frame').classList.remove('blitz', 'sucht', 'passt', 'fx-knall');
  $('selfie-msg').textContent = message || '';
  $('selfie-still').hidden = true;
  $('selfie-video').hidden = true;
  $('selfie-empty').hidden = false;
  $('btn-retake').hidden = true;
  $('btn-selfie').disabled = false;
  $('btn-selfie').textContent = cameraPossible() ? 'Kamera starten' : 'Foto wählen';
  $('selfie-title').textContent = 'Dein Gesicht, bitte';
}

function stopSelfieCam() {
  stopCamera($('selfie-video'));
  if (selfieMode === 'live') selfieReset('');
}

async function selfieButton() {
  if (selfieMode === 'idle') {
    if (!cameraPossible()) { $('in-file').click(); return; }
    try {
      $('btn-selfie').disabled = true;
      await startCamera($('selfie-video'));
      if (state.screen !== 's-selfie') { stopCamera($('selfie-video')); return; } // inzwischen woanders
      $('selfie-video').hidden = false; $('selfie-empty').hidden = true;
      selfieMode = 'live';
      $('btn-selfie').textContent = 'Foto machen';
      $('selfie-msg').textContent = '';
    } catch (err) {
      $('selfie-msg').textContent = cameraErrorText(err) + ' Du kannst unten auch ein Foto wählen.';
    } finally {
      $('btn-selfie').disabled = false;
    }
  } else if (selfieMode === 'live') {
    const lib = await loadFaceLib();
    const canvas = lib.toCanvas($('selfie-video'), { maxSide: SELFIE_MAX_SIDE });
    stopCamera($('selfie-video'));
    if (fxOn()) replay($('selfie-frame'), 'blitz'); // Foto gemacht: kurzer Blitz
    buzz(30);
    await checkSelfie(canvas, true);
  } else if (selfieMode === 'ok') {
    state.faceConfirmed = true; // erst jetzt darf das Foto raus, auch von selbst nach Neuverbinden
    sendSelfie();
  }
}

/** Sucht das Gesicht im Bild. Zeigt das Standbild und sagt, was nicht passt. */
async function checkSelfie(canvas, mirrored) {
  selfieMode = 'checking';
  const still = $('selfie-still');
  still.width = canvas.width; still.height = canvas.height;
  const ctx = still.getContext('2d');
  if (mirrored) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(canvas, 0, 0);
  still.hidden = false; $('selfie-video').hidden = true; $('selfie-empty').hidden = true;
  $('btn-selfie').disabled = true; $('btn-selfie').textContent = 'Suche dein Gesicht …';
  $('selfie-msg').textContent = '';
  $('selfie-frame').classList.add('sucht');
  try {
    const lib = await loadFaceLib();
    const face = await lib.createFace(canvas, state.name, 0.85);
    const lm = face.landmarks;
    const faceWidth = Math.hypot((lm[234][0] - lm[454][0]) * face.width, (lm[234][1] - lm[454][1]) * face.height);
    if (faceWidth < Math.min(face.width, face.height) * 0.22) throw new Error('Dein Gesicht ist zu klein im Bild. Geh näher ran.');
    acceptSelfie(face);
  } catch (err) {
    selfieReset(err && err.message ? err.message : 'Das hat nicht geklappt. Bitte nochmal.');
  }
}

function acceptSelfie(face) {
  state.pendingFace = { width: face.width, height: face.height, imageDataUrl: face.imageDataUrl, landmarks: face.landmarks };
  selfieMode = 'ok';
  const frame = $('selfie-frame');
  frame.classList.remove('sucht');
  frame.classList.add('passt');
  replay(frame, 'fx-knall');
  buzz([30, 40, 60]);
  $('selfie-title').textContent = 'Passt das so?';
  $('btn-selfie').disabled = false;
  $('btn-selfie').textContent = 'Passt, abschicken';
  $('btn-retake').hidden = false;
  makeThumb(state.pendingFace).then((url) => { state.myThumb = url; renderWait(); }).catch(() => {});
}

function sendSelfie() {
  if (!state.pendingFace || state.sending) return;
  if (!state.net || !state.net.online) { $('selfie-msg').textContent = 'Gerade keine Verbindung. Gleich nochmal versuchen.'; return; }
  state.sending = true;
  $('btn-selfie').disabled = true; $('btn-selfie').textContent = 'Schicke …';
  state.net.send({ t: 'selfie', consent: state.consent === true, face: state.pendingFace });
  setTimeout(() => {
    if (!state.sending) return;
    state.sending = false;
    if (state.screen === 's-selfie') {
      $('selfie-msg').textContent = 'Das Foto ist nicht angekommen. Nochmal abschicken.';
      $('btn-selfie').disabled = false; $('btn-selfie').textContent = 'Passt, abschicken';
    }
  }, 12000);
}

$('btn-selfie').addEventListener('click', selfieButton);
$('btn-retake').addEventListener('click', () => { selfieReset(''); selfieButton(); });
$('in-file').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  stopCamera($('selfie-video'));
  try {
    const lib = await loadFaceLib();
    await checkSelfie(await lib.fileToCanvas(file, { maxSide: SELFIE_MAX_SIDE }), false);
  } catch {
    selfieReset('Das Bild ließ sich nicht öffnen. Nimm ein anderes.');
  }
});

// ---------- Schritt 4: Warten ----------

function showWait() {
  renderWait();
  show('s-wait');
  keepAwake();
}

function renderWait() {
  fillHead($('me-head'), state.myThumb, state.name);
  const lobby = state.lobby;
  const playing = lobby && lobby.phase !== 'lobby';
  $('wait-title').textContent = state.hasFace ? `Du bist drin, ${state.name}` : 'Die Runde läuft schon';
  $('wait-text').textContent = playing
    ? (state.hasFace ? 'Die Runde läuft. Gleich bekommst du dein Gesicht.' : 'Du bist beim nächsten Mal dabei. Warte kurz.')
    : tv() ? 'Schau auf den großen Bildschirm. Gleich geht es los.' : 'Alle drin und mit Selfie? Dann tippt einer auf Start.';
  $('btn-redo').hidden = !!playing;
  renderLobbyTools();
  const list = $('wait-names');
  list.textContent = '';
  if (!lobby || !Array.isArray(lobby.players)) return;
  for (const p of lobby.players.slice(0, 12)) {
    const li = document.createElement('li');
    const name = cleanName(p.name);
    li.textContent = name + (p.ready ? ' ✓' : ' …');
    li.classList.toggle('bereit', !!p.ready);
    li.classList.toggle('offline', !p.online);
    li.classList.toggle('ich', name === state.name);
    if (!p.online && !tv() && !playing && name !== state.name) {
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'weg'; x.textContent = '✕';
      x.setAttribute('aria-label', name + ' entfernen');
      x.addEventListener('click', () => { if (confirm(`${name} ist nicht verbunden. Entfernen? Das Foto wird gelöscht.`)) sendCtl('kick', name); });
      li.appendChild(x);
    }
    list.appendChild(li);
  }
}

$('btn-redo').addEventListener('click', () => { selfieReset(''); show(state.consent ? 's-selfie' : 's-consent'); });

// ---------- Schritt 5 und 6: Enthüllung und Maske ----------

/** Fremdes Gesicht überall wegwerfen: aus der Maske und aus dem Vorschaubild der Karte. */
function dropTargetFace() {
  if (state.mask) state.mask.clearFace();
  $('reveal-head').textContent = '';
}

async function getMask() {
  if (!state.mask) {
    const { LiveMask } = await import('./mask-view.js');
    state.mask = new LiveMask({ canvas: $('mask-canvas'), video: $('cam'), onStats: onMaskStats });
    // Handy während der Aufnahme gedreht: Der Clip hätte das falsche Format. Aufnahme verwerfen und Bescheid sagen.
    state.mask.onResize = () => {
      if (!state.rec) return;
      cancelRecording(); recIdle();
      $('rec-hint').textContent = 'Handy gedreht: Die Aufnahme wurde abgebrochen. Bitte nochmal.';
    };
  }
  return state.mask;
}

/** Lädt das fremde Gesicht in den Renderer und holt das Video-Modell, bevor der Spieler tippt. */
async function prepareTarget() {
  const a = state.assign;
  if (!a) return;
  makeThumb(a.face).then((url) => { if (state.assign === a) { a.thumb = url; fillHead($('reveal-head'), url, a.name); } }).catch(() => {});
  try {
    const mask = await getMask();
    a.triangles = await mask.setFace(a.face);
    a.prepared = true;
    loadFaceLib().then((lib) => lib.getLandmarker('VIDEO')).catch(() => {});
  } catch (err) {
    console.warn('Maske vorbereiten:', err);
    a.error = String(err && err.message || err);
  }
}

function showReveal() {
  const a = state.assign;
  if (!a) return;
  $('reveal-name').textContent = a.name;
  fillHead($('reveal-head'), a.thumb, a.name);
  $('mask-chip').textContent = 'Du bist ' + a.name;
  fillTask();
  // Karte neu einblenden (Animation von vorn)
  const card = $('reveal-card');
  card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
  show('s-reveal');
  if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
  keepAwake();
}

/** Aufgabe auf Karte und Masken-Bild schreiben, Tausch-Knopf zeigen, solange er noch geht. */
function fillTask() {
  const a = state.assign;
  if (!a) return;
  // „Nur nachmachen“: keine Karte, nur der Auftrag, die Person zu spielen.
  const free = a.mode === 'frei';
  const task = free ? `Mach ${a.name} einfach nach: wie ${a.name} redet und sich bewegt.` : a.card;
  $('reveal-task').textContent = task;
  $('reveal-task-box').hidden = !task;
  $('mask-task').textContent = free ? `Mach ${a.name} nach!` : a.card;
  $('mask-task').hidden = !(free || a.card);
  $('btn-swap').hidden = !(state.stage && state.stage.phase === 'play' && state.stage.canSwap);
}

async function startMask() {
  const a = state.assign;
  if (!a) return;
  state.maskReady = false;
  show('s-mask');
  recIdle();
  maskMessage('Starte Kamera …');
  try {
    await startCamera($('cam'), { withMic: true });
  } catch (err) {
    maskMessage(cameraErrorText(err));
    return;
  }
  if (state.screen !== 's-mask') { stopMask(); return; } // Bild schon verlassen: Kamera wieder aus
  try {
    const mask = await getMask();
    if (!a.prepared) a.triangles = await mask.setFace(a.face);
    mask.setMaskEnabled(state.maskOn);
    maskMessage('Lade Maske …');
    if (state.screen !== 's-mask') { stopMask(); return; }
    await mask.start();
    if (state.screen !== 's-mask') { stopMask(); return; }
    maskMessage('');
  } catch (err) {
    console.error(err);
    maskMessage('Die Maske ließ sich nicht laden. Internet prüfen und nochmal versuchen.');
  }
}

function stopMask() {
  cancelRecording();
  if (state.mask) state.mask.stop();
  stopCamera($('cam'));
  state.maskReady = false;
  $('mask-fps').textContent = '';
}

function maskMessage(text) {
  $('mask-msg').hidden = !text;
  $('mask-msg').textContent = text || '';
}

let lostSince = 0;
function onMaskStats(s) {
  $('mask-fps').textContent = s.ready ? `${s.fps} FPS · ${s.ms.toFixed(0)} ms · ${s.delegate}` : 'lädt …';
  if (state.screen !== 's-mask' || !s.ready) return;
  if (!state.maskReady) { state.maskReady = true; recIdle(); }
  if (s.found) { lostSince = 0; if (!$('mask-msg').hidden) maskMessage(''); }
  else {
    if (!lostSince) lostSince = Date.now();
    if (Date.now() - lostSince > 1500) maskMessage('Halte dein Gesicht in die Kamera.');
  }
}

$('btn-mask').addEventListener('click', startMask);
$('btn-swap').addEventListener('click', () => {
  if (state.net && state.net.send({ t: 'swap' })) $('btn-swap').hidden = true;
});

// ---------- Aufnahme: 15 Sekunden mit Maske ----------

let recLib = null;
function loadRecLib() {
  if (!recLib) recLib = import('./recorder.js');
  recLib.catch(() => { recLib = null; });
  return recLib;
}

let recTimer = 0, recStart = 0, recBusy = false;

/** Aussehen während der Aufnahme: pulsender Rahmen und REC. Liegt nur über dem Bild, nicht im Clip. */
function recLook(on) {
  $('s-mask').classList.toggle('nimmt-auf', !!on);
  if (!on) $('rec-bar').classList.remove('knapp');
}

/** Knopf und Hinweis im Ruhezustand. */
function recIdle() {
  clearInterval(recTimer);
  recLook(false);
  $('rec-count').hidden = true;
  $('rec-bar').hidden = true;
  $('btn-mask-toggle').hidden = false;
  const btn = $('btn-rec');
  btn.hidden = false;
  btn.disabled = !state.maskReady;
  btn.textContent = state.maskReady ? 'Aufnahme starten' : 'Maske lädt …';
  $('rec-hint').textContent = state.maskReady ? `${CLIP_SECONDS} Sekunden. Der Clip läuft bei der Premiere auf den Handys im Raum.` : '';
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function recordButton() {
  if (state.rec) { finishRecording(); return; } // "Fertig"
  if (recBusy || !state.maskReady || !state.assign) return;
  recBusy = true;
  const btn = $('btn-rec');
  try {
    const lib = await loadRecLib();
    if (!lib.recordingPossible()) {
      $('rec-hint').textContent = 'Dieser Browser kann nicht aufnehmen. Nimm Chrome (Android) oder Safari (iPhone, aktuell).';
      return;
    }
    // Die Maske ist im Clip immer an
    state.maskOn = true;
    $('btn-mask-toggle').setAttribute('aria-pressed', 'true');
    $('btn-mask-toggle').textContent = 'Maske aus';
    $('btn-mask-toggle').hidden = true;
    state.mask.setMaskEnabled(true);
    btn.hidden = true;
    $('rec-hint').textContent = micTrack() ? '' : 'Ohne Ton: Das Mikrofon ist nicht erlaubt.';
    for (const n of [3, 2, 1]) {
      $('rec-count').hidden = false;
      $('rec-count').textContent = String(n);
      replay($('rec-count'), 'fx-zahl');
      if (navigator.vibrate) navigator.vibrate(40);
      await wait(750);
      if (state.screen !== 's-mask') return;
    }
    $('rec-count').hidden = true;
    const rec = new lib.ClipRecorder({ source: $('mask-canvas'), audioTrack: micTrack() });
    state.rec = rec;
    state.mask.frameHook = () => rec.drawFrame();
    rec.start();
    recStart = Date.now();
    if (navigator.vibrate) navigator.vibrate(120);
    $('rec-bar').hidden = false;
    recLook(true);
    btn.hidden = false; btn.disabled = true; btn.textContent = 'Fertig';
    let shownLeft = -1;
    const tick = () => {
      const sec = (Date.now() - recStart) / 1000;
      $('rec-fill').style.width = Math.min(100, (sec / CLIP_SECONDS) * 100) + '%';
      const left = Math.max(0, Math.ceil(CLIP_SECONDS - sec));
      if (left !== shownLeft) {
        shownLeft = left;
        $('rec-time').textContent = String(left);
        // Die letzten 3 Sekunden: Leiste wird gelb, die Zahl springt, das Handy tickt
        if (left <= 3 && left > 0) { $('rec-bar').classList.add('knapp'); replay($('rec-time'), 'fx-zahl'); buzz(25); }
      }
      if (sec >= MIN_CLIP_SECONDS) btn.disabled = false;
      if (sec >= CLIP_SECONDS) finishRecording();
    };
    tick();
    recTimer = setInterval(tick, 100);
  } catch (err) {
    console.error('Aufnahme:', err);
    state.rec = null;
    if (state.mask) state.mask.frameHook = null;
    recIdle();
    $('rec-hint').textContent = 'Die Aufnahme ließ sich nicht starten. Nochmal versuchen.';
  } finally {
    recBusy = false;
  }
}

async function finishRecording() {
  const rec = state.rec;
  if (!rec) return;
  state.rec = null;
  clearInterval(recTimer);
  recLook(false);
  if (state.mask) state.mask.frameHook = null;
  const round = state.assign ? state.assign.round : -1;
  $('btn-rec').disabled = true; $('btn-rec').textContent = 'Speichere …';
  const blob = await rec.stop();
  if (!state.assign || state.assign.round !== round) return; // Runde ist inzwischen vorbei
  if (!blob || blob.size < 2000) {
    recIdle();
    $('rec-hint').textContent = 'Da kam kein Bild an. Nochmal versuchen.';
    return;
  }
  state.clip = { round, blob, mime: blob.type || rec.mime, data: null, sending: false, sent: false, progress: 0, error: '',
    replaces: !!(state.stage && state.stage.phase === 'play' && state.stage.haveClip) }; // der Host hat noch den alten Versuch
  state.redo = false;
  showSent();
  sendClip();
}

/** Aufnahme abbrechen und wegwerfen (Maske geschlossen, Runde vorbei). */
function cancelRecording() {
  clearInterval(recTimer);
  recLook(false);
  const rec = state.rec;
  state.rec = null;
  if (state.mask) state.mask.frameHook = null;
  if (rec) rec.stop().catch(() => {});
}

$('btn-rec').addEventListener('click', recordButton);

// ---------- Clip an den Host schicken ----------

/** Mein Clip für diese Runde ist da oder unterwegs (und ich drehe nicht gerade neu). */
function clipDone() {
  if (state.redo || !state.assign) return false;
  const c = state.clip;
  if (c && c.round === state.assign.round) return true;
  const st = state.stage;
  return !!(st && st.phase === 'play' && st.round === state.assign.round && st.haveClip);
}

async function sendClip() {
  const c = state.clip;
  if (!c || c.sending || c.sent) return;
  if (!state.net || !state.net.online) { c.error = 'Gerade keine Verbindung. Der Clip geht raus, sobald sie wieder da ist.'; renderSent(); return; }
  c.sending = true; c.progress = 0; c.error = '';
  renderSent();
  try {
    if (!c.data) {
      const lib = await loadRecLib();
      c.data = await lib.blobToBase64(c.blob);
    }
    if (c.data.length > MAX_CLIP_CHARS) {
      c.sending = false; c.error = 'Der Clip ist zu groß geworden. Bitte nochmal drehen.';
      renderSent();
      return;
    }
    const ok = await state.net.sendBig({ t: 'clip', round: c.round, mime: c.mime, data: c.data }, (p) => {
      c.progress = p;
      if (state.screen === 's-sent') renderSent();
    });
    if (state.clip !== c) return;
    c.sending = false;
    if (!ok && !c.sent) c.error = 'Der Clip ist nicht angekommen.';
  } catch (err) {
    console.error('Clip schicken:', err);
    c.sending = false; c.error = 'Der Clip ließ sich nicht schicken.';
  }
  if (state.screen === 's-sent') renderSent();
}

function showSent() {
  renderSent();
  show('s-sent');
  keepAwake();
}

function renderSent() {
  const c = state.clip;
  const sending = !!(c && c.sending && !c.sent);
  const error = c && !c.sent && !c.sending ? c.error : '';
  $('sent-title').textContent = sending ? 'Clip wird geschickt …' : error ? 'Hoppla' : 'Clip ist da!';
  $('sent-bar').hidden = !sending;
  $('sent-fill').style.width = Math.round((c ? c.progress : 0) * 100) + '%';
  $('sent-text').textContent = sending ? `${Math.round((c ? c.progress : 0) * 100)} %. Lass die Seite offen.`
    : error ? error
      : 'Warte, bis alle gedreht haben. Dann startet die Premiere.';
  $('btn-resend').hidden = !error || !c || !c.blob;
  $('btn-again').disabled = sending;
  const list = $('sent-names');
  list.textContent = '';
  const lobby = state.lobby;
  if (!lobby || !Array.isArray(lobby.players)) return;
  for (const p of lobby.players.slice(0, 12)) {
    const li = document.createElement('li');
    const name = cleanName(p.name);
    li.textContent = name + (p.clip ? ' ✓' : ' dreht …');
    li.classList.toggle('bereit', !!p.clip);
    li.classList.toggle('offline', !p.online);
    li.classList.toggle('ich', name === state.name);
    list.appendChild(li);
  }
}

$('btn-resend').addEventListener('click', sendClip);
$('btn-again').addEventListener('click', () => {
  state.redo = true;
  state.clip = null;
  startMask();
});

// ---------- Stand der Runde vom Host ----------

const text = (v, max = 40) => (typeof v === 'string' ? v.slice(0, max) : '');
const int = (v, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : lo);

/** Nimmt nur die erwarteten Felder an. */
function cleanStage(st) {
  if (!st || typeof st !== 'object') return null;
  const round = int(st.round, 0, 9999);
  if (st.phase === 'play') return { phase: 'play', round, haveClip: st.haveClip === true, canSwap: st.canSwap === true, judge: st.judge === true, victim: cleanName(text(st.victim)) };
  if (st.phase === 'frage') {
    const kind = st.kind === 'eo' || st.kind === 'paket' ? st.kind : 'wer';
    const q = kind === 'paket' ? 'Welche Fragen wollt ihr?' : kind === 'eo' ? (Array.isArray(st.q) ? [text(st.q[0], 120), text(st.q[1], 120)] : ['', '']) : text(st.q, 200);
    const names = (list, max = 8) => (Array.isArray(list) ? list.slice(0, max).map((n) => cleanName(text(n))).filter(Boolean) : []);
    const out = {
      phase: 'frage', round, kind, n: int(st.n, 0, 99999), q, step: st.step === 'reveal' ? 'reveal' : 'vote',
      mine: kind === 'eo' ? (st.mine === 0 || st.mine === 1 ? st.mine : null) : kind === 'paket' ? (PACKS.includes(st.mine) ? st.mine : null) : (typeof st.mine === 'string' ? cleanName(text(st.mine)) : null),
      mode: st.mode === 'eo' ? 'eo' : 'wer', pack: PACKS.includes(st.pack) ? st.pack : null,
      options: kind === 'paket' ? PACKS.slice() : names(st.options), got: int(st.got, 0, 99), expected: int(st.expected, 0, 99), result: null,
    };
    const r = st.result && typeof st.result === 'object' ? st.result : null;
    if (r && kind === 'wer' && Array.isArray(r.counts)) out.result = { counts: r.counts.slice(0, 8).map((c) => ({ name: cleanName(text(c && c.name)), count: int(c && c.count, 0, 99) })), top: names(r.top) };
    if (r && kind === 'paket' && Array.isArray(r.counts)) {
      const counts = r.counts.filter((c) => c && PACKS.includes(c.name)).map((c) => ({ name: c.name, count: int(c.count, 0, 99) }));
      const top = Array.isArray(r.top) ? r.top.filter((x) => PACKS.includes(x)).slice(0, 1) : [];
      out.result = { counts, top, tie: !!r.tie };
    }
    if (r && kind === 'eo' && Array.isArray(r.sides)) out.result = { sides: [names(r.sides[0]), names(r.sides[1])], explain: names(r.explain) };
    return out;
  }
  if (st.phase === 'rache') {
    const opts = Array.isArray(st.options) ? st.options.slice(0, 8).map((n) => cleanName(text(n))).filter(Boolean) : null;
    return { phase: 'rache', round, from: cleanName(text(st.from)), me: st.me === true, step: ['choose', 'countdown', 'reveal'].includes(st.step) ? st.step : 'choose', options: opts, pick: typeof st.pick === 'string' ? cleanName(text(st.pick)) : '' };
  }
  if (st.phase === 'premiere') {
    const r = st.result && typeof st.result === 'object' ? { percent: int(st.result.percent, 0, 100), laughs: int(st.result.laughs, 0, 99), points: int(st.result.points, 0, 9999) } : null;
    return {
      phase: 'premiere', round, index: int(st.index, 0, 99), total: int(st.total, 1, 99), step: st.step === 'result' ? 'result' : 'vote',
      actor: cleanName(text(st.actor)), target: cleanName(text(st.target)), mine: st.mine === true, voted: st.voted === true, result: r,
      card: text(st.card, 160), clips: ['stumm', 'ton', 'aus'].includes(st.clips) ? st.clips : 'aus',
      myIndex: Number.isInteger(st.myIndex) && st.myIndex >= 0 && st.myIndex < 99 ? st.myIndex : -1,
      got: int(st.got, 0, 99), expected: int(st.expected, 0, 99), judge: st.judge === true,
    };
  }
  if (st.phase === 'final') {
    const table = Array.isArray(st.table) ? st.table.slice(0, 12).map((r) => ({ name: cleanName(text(r && r.name)), points: int(r && r.points, 0, 99999), place: int(r && r.place, 1, 99) })) : [];
    const names = (list) => (Array.isArray(list) ? list.slice(0, 8).map((n) => cleanName(text(n))).filter(Boolean) : []);
    const aw = st.awards && typeof st.awards === 'object' ? st.awards : {};
    return { phase: 'final', round, place: int(st.place, 0, 99), points: int(st.points, 0, 99999), table, awards: { imitation: names(aw.imitation), laughs: names(aw.laughs) } };
  }
  return null;
}

function onStage(raw) {
  const st = cleanStage(raw);
  const before = state.stage;
  state.stage = st;
  if (!st) return;
  if (st.phase !== 'premiere') state.votedKey = '';
  if (st.phase === 'play' && state.assign && state.assign.round !== st.round) {
    // Neue Runde, die neue Zuteilung ist noch unterwegs: den alten Stand nicht mehr zeigen
    state.assign = null; state.clip = null; state.redo = false;
  }
  // Neue Phase (oder neue Runde): Vorhang. Danach zeigt route() den passenden Bildschirm.
  const newPhase = !before || before.phase !== st.phase || (st.phase === 'play' && before.round !== st.round);
  if (st.phase === 'play') {
    if (state.shows.size || state.finalSig) { dropShows(); clearConfetti(); state.finalSig = ''; clearTimeout(finalTimer); }
    if (newPhase && calm()) sceneChange(`Runde ${st.round + 1}`);
    const c = state.clip;
    // Der Host hat meinen Clip nicht (mehr), ich habe ihn aber noch: von selbst nochmal schicken.
    if (c && c.round === st.round && c.replaces) {
      // Neuer Versuch: "haveClip" meint noch den alten. Angekommen ist er erst mit clipOk.
      if (!c.sent && !c.sending) sendClip();
    } else {
      if (c && c.round === st.round && !st.haveClip && !c.sending) { c.sent = false; sendClip(); }
      if (c && c.round === st.round && st.haveClip) { c.sent = true; c.sending = false; }
    }
    fillTask();
    route();
    if (state.screen === 's-sent') renderSent();
    return;
  }
  // Fragen-Runde, Rache, Premiere oder Finale: Maske und Aufnahme sind vorbei
  state.redo = false;
  if (st.phase === 'frage' || st.phase === 'rache') {
    if (state.shows.size) dropShows();
    if (state.assign) { state.assign = null; state.clip = null; dropTargetFace(); }
  }
  const sceneText = { final: 'Finale!', premiere: 'Premiere!', frage: st.kind === 'eo' ? 'A oder B?' : 'Wer von uns?', rache: 'RACHE' }[st.phase];
  if (st.phase === 'rache' && newPhase) buzz([200, 80, 400]);
  if (newPhase && calm() && st.phase !== 'rache') sceneChange(sceneText);
  route();
  if (st.phase === 'premiere') pullNext();
}

// ---------- Premiere am Handy: Clips vom Host holen und zeigen ----------

/** Alle Clips der anderen aus dem Speicher werfen. */
function dropShows() {
  for (const url of state.shows.values()) if (url) URL.revokeObjectURL(url);
  if (state.clip && state.clip.url) { URL.revokeObjectURL(state.clip.url); state.clip.url = ''; }
  state.shows.clear();
  state.showWant = -1; state.showProgress = 0; state.playKey = ''; state.playError = false;
  const v = $('vote-video');
  v.pause(); v.removeAttribute('src'); v.load();
}

/** Meinen eigenen Clip muss der Host nicht zurückschicken, den habe ich noch. */
function myClipUrl(st) {
  const c = state.clip;
  if (!c || !c.blob || c.round !== st.round) return '';
  if (!c.url) c.url = URL.createObjectURL(c.blob);
  return c.url;
}

function stageClipUrl(st) {
  return (st.index === st.myIndex && myClipUrl(st)) || state.shows.get(st.index) || '';
}

/** Bittet den Host um den nächsten Clip, den ich noch nicht habe. Immer nur einer auf einmal, der laufende zuerst. */
function pullNext() {
  const st = state.stage;
  if (!st || st.phase !== 'premiere' || st.clips === 'aus' || !state.net || !state.net.online) return;
  const now = Date.now();
  if (state.showWant >= 0 && !state.shows.has(state.showWant) && now - state.showAskedAt < 9000) return; // eine Bitte läuft noch
  for (let i = st.index; i < st.total; i++) {
    if (state.shows.has(i) || (i === st.myIndex && myClipUrl(st))) continue;
    state.showWant = i; state.showAskedAt = now; state.showProgress = 0;
    state.net.send({ t: 'need', round: st.round, index: i });
    return;
  }
  state.showWant = -1;
}
setInterval(() => { if (state.stage && state.stage.phase === 'premiere') pullNext(); }, 3000);

function renderKino() {
  const st = state.stage;
  const on = !!st && st.phase === 'premiere' && st.clips !== 'aus';
  $('vote-kino').hidden = !on;
  $('vote-kino-knoepfe').hidden = !on;
  $('vote-reihe').classList.toggle('ohne-kino', !on);
  const v = $('vote-video');
  if (!on) {
    if (state.playKey) { state.playKey = ''; v.pause(); v.removeAttribute('src'); v.load(); }
    return;
  }
  const key = st.round + ':' + st.index;
  const url = stageClipUrl(st);
  if (state.playKey !== key + '|' + url) {
    state.playKey = key + '|' + url;
    state.playError = false;
    v.pause();
    if (url) { v.src = url; startVoteVideo(key); }
    else { v.removeAttribute('src'); v.load(); $('vote-intro').hidden = true; }
  }
  renderKinoText();
}

function renderKinoText() {
  const st = state.stage;
  if (!st || st.phase !== 'premiere') return;
  const url = stageClipUrl(st);
  const load = $('vote-load');
  load.hidden = !!url && !state.playError;
  load.textContent = state.playError ? 'Dieser Clip läuft auf deinem Handy nicht.'
    : state.shows.get(st.index) === '' ? 'Dieser Clip ist nicht da.'
      : state.showWant === st.index && state.showProgress > 0 ? `Clip lädt … ${Math.round(state.showProgress * 100)} %` : 'Clip lädt …';
}

function showSoundState() {
  const on = !$('vote-video').muted;
  $('btn-vote-sound').setAttribute('aria-pressed', String(on));
  $('btn-vote-sound').textContent = on ? 'Ton an' : 'Ton aus';
}

async function startVoteVideo(key) {
  const st = state.stage;
  const alive = () => state.playKey.startsWith(key + '|') && state.screen === 's-vote';
  // War der Clip sofort da, läuft erst 3, 2, 1 wie am großen Bildschirm. Kam er später, startet er gleich.
  if (st && st.step === 'vote' && Date.now() - state.keyAt < 500) await countdown($('vote-intro'), { alive });
  if (alive()) playVoteVideo();
}

function playVoteVideo() {
  const v = $('vote-video');
  const st = state.stage;
  if (!v.getAttribute('src') || !st || st.phase !== 'premiere') return;
  v.muted = !(state.sound !== null ? state.sound : st.clips === 'ton');
  try { v.currentTime = 0; } catch { /* noch nicht geladen */ }
  // Manche Handys lassen Ton erst nach einem Fingertipp zu: dann läuft der Clip stumm, und „Ton aus“ zeigt das an.
  v.play()
    .catch(() => { v.muted = true; return v.play(); })
    .catch((err) => console.warn('Clip startet nicht von selbst:', err && err.name))
    .finally(showSoundState);
  showSoundState();
}

$('btn-vote-sound').addEventListener('click', () => {
  const v = $('vote-video');
  state.sound = v.muted; // merkt sich die Wahl für die nächsten Clips
  v.muted = !state.sound;
  if (v.paused && v.getAttribute('src')) v.play().catch(() => {});
  showSoundState();
});
$('btn-vote-replay').addEventListener('click', playVoteVideo);
$('vote-video').addEventListener('error', () => {
  if (!$('vote-video').getAttribute('src')) return;
  state.playError = true;
  renderKinoText();
});

// Reaktionen: ein Tipp schickt ein Emoji auf den großen Bildschirm und zu den anderen Handys.
REACTIONS.forEach((emoji, e) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'reaktion';
  b.textContent = emoji;
  b.setAttribute('aria-label', 'Reaktion ' + emoji + ' schicken');
  b.addEventListener('click', () => {
    const now = Date.now();
    if (now - state.lastReact < 250 || !state.net || !state.stage || state.stage.phase !== 'premiere') return;
    state.lastReact = now;
    state.net.send({ t: 'react', e });
    floatEmoji($('fx-layer'), emoji);
    replay(b, 'fx-knall');
    buzz(15);
  });
  $('react-bar').appendChild(b);
});

/** Das Ergebnis am Handy: Zahl zählt hoch, beim eigenen Clip gibt es je nach Ergebnis Konfetti. */
async function revealOnPhone(key, st) {
  const alive = () => { const now = state.stage; return !!now && now.phase === 'premiere' && now.step === 'result' && now.round + ':' + now.index === key; };
  const el = $('vote-title');
  state.revealBusy = true;
  await countUp(el, st.result.percent, { suffix: ` % ${st.target}`, ms: 700 + st.result.percent * 9, alive });
  state.revealBusy = false;
  if (!alive()) return;
  el.textContent = `${st.result.percent} % ${st.target}`;
  replay(el, 'fx-knall');
  if (!st.mine) { buzz(40); return; }
  if (st.result.percent >= 75) { confetti({ count: 110, y: 0.45 }); buzz([60, 50, 60, 50, 160]); }
  else if (st.result.percent >= 40) { confetti({ count: 35, y: 0.45, power: 0.8 }); buzz(80); }
  else buzz(200);
}

// ---------- Premiere: abstimmen ----------

function showVote() {
  const st = state.stage;
  if (!st || st.phase !== 'premiere') return;
  const key = st.round + ':' + st.index;
  if (state.voteKey !== key) {
    state.voteKey = key; state.laugh = false; state.keyAt = Date.now();
    $('in-percent').value = '50';
    $('vote-value').textContent = '50 %';
    $('btn-laugh').setAttribute('aria-pressed', 'false');
    if (!st.mine && st.step === 'vote' && navigator.vibrate) navigator.vibrate(60);
  }
  const voted = st.voted || state.votedKey === key;
  const withClip = st.clips !== 'aus';
  const count = st.expected ? `${st.got} von ${st.expected} haben abgestimmt.` : '';
  $('vote-count').textContent = `Clip ${st.index + 1} von ${st.total}`;
  let title, msg = '', box = false;
  if (st.step === 'result' && st.result) {
    title = `${st.result.percent} % ${st.target}`;
    const laughs = st.result.laughs === 1 ? '1 hat gelacht' : `${st.result.laughs} haben gelacht`;
    msg = `${laughs}. ${st.mine ? 'Du bekommst' : st.actor + ' bekommt'} ${st.result.points} Punkte.`;
  } else if (st.mine) {
    title = 'Dein Clip läuft!';
    msg = ('Die anderen stimmen gerade ab. ' + count).trim();
  } else if (voted) {
    title = 'Stimme ist drin';
    msg = count || 'Gleich kommt das Ergebnis.';
  } else {
    title = st.judge ? 'Wie sehr bist das DU?' : `Wie sehr ist das ${st.target}?`;
    msg = st.judge ? 'Du bist Richter: Deine Stimme zählt doppelt. ' : '';
    msg += withClip ? 'Schau den Clip, dann stimm ab.' : tv() ? 'Schau erst den Clip am großen Bildschirm, dann stimm ab.' : 'Der Clip lädt noch …';
    box = true;
  }
  const result = st.step === 'result' && !!st.result;
  if (result && state.revealKey !== key) { state.revealKey = key; revealOnPhone(key, st); }
  if (!(result && state.revealBusy)) $('vote-title').textContent = title;
  $('vote-card').textContent = (st.mine ? `Du spielst ${st.target}.` : `${st.actor} spielt ${st.target}.`) + (st.card ? ' Aufgabe: ' + st.card : '');
  $('vote-card').hidden = false;
  $('vote-msg').textContent = msg;
  renderKino();
  $('vote-box').hidden = !box;
  $('btn-vote').hidden = !box;
  $('btn-vote').disabled = false;
  if (state.screen !== 's-vote') show('s-vote');
  keepAwake();
}

$('in-percent').addEventListener('input', (e) => { $('vote-value').textContent = e.target.value + ' %'; });
$('btn-laugh').addEventListener('click', (e) => {
  state.laugh = !state.laugh;
  e.currentTarget.setAttribute('aria-pressed', String(state.laugh));
});
$('btn-vote').addEventListener('click', () => {
  const st = state.stage;
  if (!st || st.phase !== 'premiere' || st.mine || st.step !== 'vote') return;
  if (!state.net || !state.net.send({ t: 'vote', round: st.round, index: st.index, percent: Number($('in-percent').value), laugh: state.laugh })) {
    $('vote-msg').textContent = 'Gerade keine Verbindung. Gleich nochmal tippen.';
    return;
  }
  state.votedKey = st.round + ':' + st.index;
  buzz(30);
  showVote();
  replay($('vote-title'), 'fx-knall');
});

// ---------- Alle gegen einen: Opfer und Richter ----------

function showJudge() {
  const st = state.stage;
  $('judge-name').textContent = st.victim || state.name;
  if (state.screen !== 's-judge') { show('s-judge'); buzz([60, 40, 160]); }
  keepAwake();
}

// ---------- Fragen-Runde ----------

function showQuiz() {
  const st = state.stage;
  if (!st || st.phase !== 'frage') return;
  const qid = st.round + ':' + st.n;
  const key = qid + ':' + st.step;
  const eo = st.kind === 'eo';
  const paket = st.kind === 'paket';
  const modeName = st.mode === 'eo' ? 'Entweder-oder' : 'Wer von uns?';
  $('quiz-kind').textContent = paket ? `${modeName} · Abstimmung` : `${modeName} · ${PACK_NAMES[st.pack] || ''} · Frage ${st.n}`;
  $('quiz-q').textContent = paket ? 'Welche Fragen wollt ihr?' : eo ? 'Was nimmst du?' : st.q;
  const reveal = st.step === 'reveal' && st.result;
  const box = $('quiz-choices');
  box.hidden = !!reveal;
  box.classList.toggle('zwei', eo);
  if (!reveal) {
    const wanted = eo ? [0, 1] : st.options;
    const mine = state.quizPick && state.quizPick.key === qid ? state.quizPick.choice : st.mine;
    if (box.dataset.key !== qid) {
      box.dataset.key = qid;
      box.textContent = '';
      for (const choice of wanted) {
        const b = document.createElement('button');
        b.type = 'button';
        if (paket) {
          const t = document.createElement('b'); t.textContent = PACK_NAMES[choice];
          const h = document.createElement('small'); h.textContent = PACK_HINTS[choice];
          b.append(t, h);
          b.classList.add('paket-knopf');
        } else b.textContent = eo ? st.q[choice] : choice;
        b.dataset.choice = String(choice);
        b.addEventListener('click', () => sendPick(choice));
        box.appendChild(b);
      }
      if (navigator.vibrate) navigator.vibrate(60);
    }
    for (const b of box.children) b.setAttribute('aria-pressed', String(String(mine) === b.dataset.choice && mine !== null));
    $('quiz-msg').textContent = mine !== null && mine !== undefined
      ? `Gewählt. Umentscheiden geht noch. ${st.got} von ${st.expected} haben gewählt.`
      : `Tipp ${paket ? 'ein Paket' : eo ? 'eine Seite' : 'einen Namen'} an. ${st.got} von ${st.expected} haben gewählt.`;
    $('quiz-result').hidden = true;
  } else if (state.quizShown !== key) {
    state.quizShown = key;
    const list = $('quiz-result');
    list.textContent = '';
    list.hidden = false;
    if (paket) {
      for (const c of st.result.counts) {
        const li = document.createElement('li');
        const a = document.createElement('span'); a.textContent = PACK_NAMES[c.name];
        const b = document.createElement('b'); b.textContent = String(c.count);
        li.append(a, b);
        li.classList.toggle('oben', st.result.top.includes(c.name));
        list.appendChild(li);
      }
      const win = st.result.top[0];
      $('quiz-msg').textContent = win ? `${st.result.tie ? 'Gleichstand, der Zufall sagt: ' : 'Gewonnen hat: '}${PACK_NAMES[win]}` : '';
      buzz(win === 'gemein' ? [80, 50, 80, 50, 200] : 80);
    } else if (eo) {
      st.result.sides.forEach((names, i) => {
        const li = document.createElement('li');
        const a = document.createElement('span'); a.textContent = st.q[i];
        const b = document.createElement('b'); b.textContent = names.join(', ') || 'keiner';
        li.append(a, b);
        li.classList.toggle('ich', names.includes(state.name));
        list.appendChild(li);
      });
      const ex = st.result.explain;
      $('quiz-msg').textContent = ex.includes(state.name) ? 'Du bist in der Minderheit. Erklär dich!' : ex.length ? `${ex.join(' & ')} muss sich erklären!` : 'Schau auf den großen Bildschirm.';
      if (ex.includes(state.name)) buzz([100, 60, 100]);
    } else {
      for (const c of st.result.counts) {
        const li = document.createElement('li');
        const a = document.createElement('span'); a.textContent = c.name + (st.result.top.includes(c.name) ? ' 👑' : '');
        const b = document.createElement('b'); b.textContent = String(c.count);
        li.append(a, b);
        li.classList.toggle('oben', st.result.top.includes(c.name));
        li.classList.toggle('ich', c.name === state.name);
        list.appendChild(li);
      }
      const me = st.result.top.includes(state.name);
      $('quiz-msg').textContent = me ? 'Die meisten haben dich gewählt. Verteidige dich!' : 'Wer wen gewählt hat, bleibt geheim.';
      if (me) { buzz([80, 60, 80, 60, 200]); confetti({ count: 60 }); }
    }
    replay(list, 'fx-rein');
  }
  if (state.screen !== 's-quiz') show('s-quiz');
  keepAwake();
}

function sendPick(choice) {
  const st = state.stage;
  if (!st || st.phase !== 'frage' || st.step !== 'vote') return;
  if (!state.net || !state.net.send({ t: 'pick', round: st.round, n: st.n, choice })) {
    $('quiz-msg').textContent = 'Gerade keine Verbindung. Gleich nochmal tippen.';
    return;
  }
  state.quizPick = { key: st.round + ':' + st.n, choice };
  buzz(30);
  showQuiz();
}

// ---------- Rache ----------

function showRache() {
  const st = state.stage;
  if (!st || st.phase !== 'rache') return;
  const key = st.round + ':' + st.step;
  const box = $('rache-choices');
  const btn = $('btn-rache');
  const choosing = st.me && st.step === 'choose' && Array.isArray(st.options);
  box.hidden = !choosing;
  btn.hidden = !choosing;
  if (state.racheKey !== key) {
    state.racheKey = key;
    replay($('rache-wort'), 'fx-knall');
    if (choosing) {
      state.racheWish = '';
      box.textContent = '';
      for (const name of st.options) {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = name; b.dataset.choice = name;
        b.addEventListener('click', () => { state.racheWish = name; showRache(); buzz(20); });
        box.appendChild(b);
      }
    }
    if (st.step === 'countdown' && !tv() && calm()) phoneCountdown();
    if (st.step === 'reveal') {
      const me = st.pick === state.name;
      buzz(me ? [300, 100, 300] : 120);
      if (!me && st.me) confetti({ count: 70 });
    }
  }
  for (const b of box.children) b.setAttribute('aria-pressed', String(b.dataset.choice === state.racheWish));
  btn.disabled = !state.racheWish;
  btn.textContent = state.racheWish ? `${state.racheWish} ist dran!` : 'Wähl dein Opfer';
  let title, text2;
  if (st.step === 'reveal') {
    const me = st.pick === state.name;
    title = me ? 'DU bist dran!' : `${st.pick} ist dran!`;
    text2 = me ? `${st.from} hat dich gewählt. Nächste Runde machen dich alle nach.` : `Nächste Runde machen alle ${st.pick} nach.`;
  } else if (st.me) {
    title = st.step === 'choose' ? 'Räch dich!' : 'Gewählt!';
    text2 = st.step === 'choose' ? 'Alle haben dich nachgemacht. Wer muss als Nächstes dran glauben? Geheim wählen.' : (tv() ? 'Schau auf den großen Bildschirm. 3, 2, 1 …' : '3, 2, 1 …');
  } else {
    title = `${st.from} rächt sich …`;
    text2 = st.step === 'choose' ? `${st.from} sucht sich gerade das nächste Opfer aus. Bist du es?` : (tv() ? 'Gewählt. Schau auf den großen Bildschirm!' : 'Gewählt. 3, 2, 1 …');
  }
  $('rache-title').textContent = title;
  $('rache-text').textContent = text2;
  if (state.screen !== 's-rache') show('s-rache');
  keepAwake();
}

$('btn-rache').addEventListener('click', () => {
  const st = state.stage;
  if (!st || st.phase !== 'rache' || !st.me || st.step !== 'choose' || !state.racheWish) return;
  if (!state.net || !state.net.send({ t: 'revenge', round: st.round, name: state.racheWish })) {
    $('rache-text').textContent = 'Gerade keine Verbindung. Gleich nochmal tippen.';
    return;
  }
  buzz([60, 40, 200]);
  $('btn-rache').disabled = true;
});

// ---------- Finale ----------

function showFinal() {
  const st = state.stage;
  if (!st || st.phase !== 'final') return;
  $('final-kicker').textContent = `Runde ${st.round + 1} ist durch`;
  const sig = st.round + '|' + st.table.map((r) => r.name + ':' + r.points).join(',');
  if (sig !== state.finalSig) {
    state.finalSig = sig;
    clearTimeout(finalTimer);
    // Am großen Bildschirm fährt erst das Podest hoch. Das Handy verrät den Sieger nicht vorher.
    const waitMs = calm() && tv() ? podiumSeconds(st.table) * 1000 : 0;
    if (waitMs) {
      $('final-title').textContent = 'Trommelwirbel …';
      $('final-points').textContent = 'Schau auf den großen Bildschirm.';
      $('final-table').textContent = '';
      $('final-awards').textContent = '';
      replay($('final-title'), 'fx-knall');
      finalTimer = setTimeout(() => revealFinal(sig), waitMs);
    } else revealFinal(sig);
  }
  if (state.screen !== 's-final') show('s-final');
  keepAwake();
}

/** Platz, Punkte und Tabelle zeigen. sig stellt sicher, dass es noch dasselbe Finale ist. */
function revealFinal(sig) {
  const st = state.stage;
  if (!st || st.phase !== 'final' || state.finalSig !== sig) return;
  const won = st.place === 1 && st.points > 0;
  $('final-title').textContent = won ? 'Du hast gewonnen!' : st.place === 1 ? 'Kein Sieger' : st.place ? `Platz ${st.place}` : 'Runde vorbei';
  $('final-points').textContent = st.place ? `${st.points} Punkte` : '';
  const list = $('final-table');
  list.textContent = '';
  for (const [i, row] of st.table.entries()) {
    const li = document.createElement('li');
    li.className = 'fx-reihe';
    li.style.setProperty('--i', String(i));
    const place = document.createElement('b'); place.textContent = row.place + '.';
    const name = document.createElement('span'); name.textContent = row.name;
    const pts = document.createElement('i'); pts.textContent = String(row.points);
    li.append(place, name, pts);
    li.classList.toggle('ich', row.name === state.name);
    list.appendChild(li);
  }
  const aw = [];
  if (st.awards.imitation.length) aw.push('Beste Imitation: ' + st.awards.imitation.join(', '));
  if (st.awards.laughs.length) aw.push('Größter Lachflash: ' + st.awards.laughs.join(', '));
  $('final-awards').textContent = aw.join(' · ');
  replay($('final-title'), 'fx-knall');
  if (won) confettiRain(3800);
  buzz(won ? [80, 60, 80, 60, 200] : 100);
}
$('btn-mask-close').addEventListener('click', () => {
  state.redo = false;
  if (clipDone()) showSent(); else if (state.assign) showReveal(); else route();
});
$('btn-mask-toggle').addEventListener('click', (e) => {
  state.maskOn = !state.maskOn;
  e.currentTarget.setAttribute('aria-pressed', String(state.maskOn));
  e.currentTarget.textContent = state.maskOn ? 'Maske aus' : 'Maske an';
  if (state.mask) state.mask.setMaskEnabled(state.maskOn);
});

// ---------- Ohne großen Bildschirm: Raum am Handy öffnen und steuern ----------
// Die Mitte des Raums ist dieselbe Seite wie am Laptop (host.html). Sie läuft unsichtbar in einem
// Rahmen auf dem Handy, das den Raum geöffnet hat. Dieses Handy spielt ganz normal mit.

/** Gibt es einen großen Bildschirm? Ohne Lobby-Info: ja (so wie bisher). */
function tv() {
  return !state.lobby || state.lobby.tv !== false;
}

let hostFrame = null;
function startHostFrame() {
  if (hostFrame) return;
  hostFrame = document.createElement('iframe');
  hostFrame.className = 'host-rahmen';
  hostFrame.title = 'Raum (unsichtbar)';
  hostFrame.setAttribute('aria-hidden', 'true');
  hostFrame.tabIndex = -1;
  hostFrame.src = 'host.html?embed=1' + (debug ? '&debug=1' : '');
  document.body.appendChild(hostFrame);
}
function dropHostFrame() {
  if (hostFrame) { hostFrame.remove(); hostFrame = null; }
  state.hosting = false;
  saveStore();
}
window.addEventListener('message', (e) => {
  if (!hostFrame || e.source !== hostFrame.contentWindow || e.origin !== location.origin) return;
  const d = e.data;
  if (!d || d.grimazo !== 'host') return;
  if (d.type === 'room' && typeof d.code === 'string') {
    const code = normalizeCode(d.code);
    if (!code) return;
    if (typeof d.url === 'string' && /^https?:\/\//.test(d.url)) state.joinUrl = d.url;
    hostFrame.contentWindow.postMessage({ grimazo: 'play', type: 'me', token: state.token }, location.origin);
    if (state.code !== code || !state.net) {
      state.code = code;
      $('in-code').value = code;
      saveStore();
      connect();
    }
    renderLobbyTools();
  } else if (d.type === 'error') {
    $('join-error').textContent = typeof d.msg === 'string' ? d.msg.slice(0, 200) : 'Der Raum ging nicht auf.';
    $('btn-join').disabled = false; $('btn-join').textContent = 'Raum öffnen';
    dropHostFrame(); state.hosting = true; saveStore(); // nochmal versuchen darf man
  } else if (d.type === 'closed') {
    dropHostFrame();
  } else if (d.type === 'lost' || (d.type === 'net' && d.state === 'lost')) {
    lostHost();
  } else if (d.type === 'net' && d.state === 'online') {
    takeoverPending = false;
  }
});

/** Dieses Handy ist nicht mehr die Mitte (ein anderes hat übernommen): nur noch Spieler. */
function lostHost() {
  takeoverPending = false;
  dropHostFrame();
  try { sessionStorage.removeItem(HOST_STORE_KEY); } catch { /* egal */ }
}

// ---------- Übernahme: Das Gastgeber-Handy ist weg ----------

const HOST_STORE_KEY = 'grimazo.host.v1'; // derselbe Schlüssel wie in host.js (gleicher Tab, gleicher Speicher)
let heirTimer = 0;
let takeoverPending = false;

/** Wird bei jeder Änderung der Verbindung aufgerufen. Erbe Nummer 1 wartet kurz, Nummer 2 etwas länger. */
function watchHost(status) {
  if (status === 'online') {
    clearTimeout(heirTimer); heirTimer = 0;
    // Der alte Raum ist wieder da, bevor meine Kopie offen war: Kopie wegwerfen.
    if (takeoverPending) lostHost();
    return;
  }
  if (heirTimer || !state.joined || !state.heir || state.hosting || tv()) return;
  heirTimer = setTimeout(takeOver, state.heir.rank === 1 ? 7000 : 20000);
}

function takeOver() {
  heirTimer = 0;
  const heir = state.heir;
  if (!heir || state.status === 'online' || state.hosting || !state.joined) return;
  let room;
  try { room = JSON.parse(heir.snap); } catch { return; }
  if (!room || !Array.isArray(room.players) || normalizeCode(room.code) !== state.code) return;
  for (const p of room.players) if (heir.faces[p.id]) p.face = heir.faces[p.id];
  room.savedAt = Date.now();
  try { sessionStorage.setItem(HOST_STORE_KEY, JSON.stringify(room)); } catch { return; }
  state.heir = null;
  state.hosting = true;
  takeoverPending = true;
  saveStore();
  toast('Das Handy mit dem Raum ist weg. Dein Handy übernimmt …');
  startHostFrame();
}

/** Eingabe-Seite für "Neuen Raum öffnen": nur der Name. */
function hostJoinForm() {
  const hosting = state.hosting && !state.code;
  $('code-feld').hidden = hosting;
  $('join-title').textContent = hosting ? 'Neuen Raum öffnen' : 'Rein in den Raum';
  $('btn-join').textContent = hosting ? 'Raum öffnen' : 'Beitreten';
}

const MODE_LABELS = { karte: 'Mit Aufgabe', frei: 'Nur nachmachen', alle: 'Alle gegen einen', wer: 'Wer von uns?', eo: 'Entweder-oder' };

function joinLink() {
  if (state.joinUrl) return state.joinUrl;
  return new URL('play.html?r=' + state.code, location.href).href;
}

let qrDrawn = '';
function drawPhoneQr(text) {
  const canvas = $('gast-qr');
  if (typeof qrcode !== 'function' || qrDrawn === text) return;
  qrDrawn = text;
  const qr = qrcode(0, 'M');
  qr.addData(text); qr.make();
  const n = qr.getModuleCount(), size = canvas.width, cell = size / (n + 8);
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
  g.fillStyle = '#111';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect(Math.floor((c + 4) * cell), Math.floor((r + 4) * cell), Math.ceil(cell), Math.ceil(cell));
}

/** Warum der Start noch nicht geht (wie canStart im Spiel, nur mit dem, was die Lobby verrät). */
function startWhy(lobby) {
  const ps = Array.isArray(lobby.players) ? lobby.players : [];
  const min = Number.isInteger(lobby.min) ? lobby.min : 3;
  if (ps.length < min) return `Noch ${min - ps.length} Spieler nötig (mindestens ${min}).`;
  const noFace = ps.filter((p) => !p.ready).map((p) => cleanName(p.name));
  if (noFace.length) return `Selfie fehlt noch: ${noFace.join(', ')}.`;
  const off = ps.filter((p) => !p.online).map((p) => cleanName(p.name));
  if (off.length) return `Nicht verbunden: ${off.join(', ')}.`;
  return '';
}

/** Lobby ohne großen Bildschirm: Code, QR, Spiel-Art und Start auf jedem Handy. */
function renderLobbyTools() {
  const lobby = state.lobby;
  const on = !!(state.joined && lobby && lobby.tv === false && lobby.phase === 'lobby');
  $('raum-code').hidden = !on;
  $('gast-box').hidden = !on;
  $('lobby-steuer').hidden = !on || !state.hasFace;
  if (!on) return;
  $('raum-code').textContent = 'Raumcode: ' + state.code;
  drawPhoneQr(joinLink());
  $('btn-share').hidden = !navigator.share;
  const chips = $('mode-chips');
  if (!chips.children.length) {
    for (const [val, label] of Object.entries(MODE_LABELS)) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.dataset.choice = val;
      b.addEventListener('click', () => { sendCtl('mode', val); buzz(15); });
      chips.appendChild(b);
    }
  }
  for (const b of chips.children) b.setAttribute('aria-pressed', String(b.dataset.choice === lobby.mode));
  const why = startWhy(lobby);
  $('start-why').textContent = why;
  $('btn-ctl-start').disabled = !!why;
  $('btn-ctl-start').textContent = lobby.mode === 'wer' || lobby.mode === 'eo' ? 'Erste Frage' : 'Start';
}

let ctlLockUntil = 0;
function sendCtl(a, v) {
  const now = Date.now();
  if (now < ctlLockUntil || !state.net || !state.net.online) return;
  ctlLockUntil = now + 700;
  state.net.send(v === undefined ? { t: 'ctl', a } : { t: 'ctl', a, v });
}

/** Welcher Knopf gerade dran ist (sonst drückt man ihn am Laptop). null = keiner. */
function leitungFor(st, lobby) {
  const phase = st ? st.phase : lobby.phase;
  if (phase === 'premiere' && st) {
    if (st.step === 'vote') return { label: 'Wertung zeigen', a: 'next' };
    if (st.step === 'result') return { label: st.index + 1 >= st.total ? 'Zum Finale' : 'Nächster Clip', a: 'next' };
    return null;
  }
  if (phase === 'play') return { label: 'Premiere starten', a: 'premiere' };
  if (phase === 'frage' && st) return st.step === 'reveal' ? { label: st.kind === 'paket' ? 'Erste Frage' : 'Nächste Frage', a: 'quiz' } : { label: 'Auflösen', a: 'quiz' };
  if (phase === 'final') return lobby.mode === 'alle' ? { label: 'Rache!', a: 'revenge' } : { label: 'Nächste Runde', a: 'round' };
  if (phase === 'rache' && st) {
    if (st.step === 'reveal') return { label: 'Nächste Runde', a: 'round' };
    if (st.step === 'choose' && !st.me) {
      // Nur wenn das Opfer nicht verbunden ist: Sonst nimmt man ihm die Wahl weg.
      const victim = (lobby.players || []).find((p) => cleanName(p.name) === st.from);
      return victim && victim.online ? null : { label: `${st.from} ist weg: Zufall wählen`, a: 'random', small: true };
    }
    return null;
  }
  return null;
}

function renderLeitung() {
  const lobby = state.lobby;
  const on = !!(state.joined && lobby && lobby.tv === false && lobby.phase !== 'lobby');
  const bar = $('leitung');
  bar.hidden = !on;
  document.body.classList.toggle('mit-leitung', on);
  renderTakeover();
  if (!on) return;
  const item = leitungFor(state.stage, lobby);
  const main = $('ctl-main');
  main.hidden = !item;
  if (item) {
    main.textContent = item.label;
    main.dataset.a = item.a;
    main.classList.toggle('klein', !!item.small);
    main.classList.toggle('papier', !!item.small);
  }
}

function renderTakeover() {
  const show = !!(state.takeoverName && state.joined && !tv());
  $('frage-rein').hidden = !show;
  if (show) $('frage-rein-text').textContent = `„${state.takeoverName}“ will mit einem anderen Handy rein. Ist das wirklich ${state.takeoverName}?`;
}

let toastTimer = 0;
function toast(text) {
  banner(text);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { if (state.status === 'online') banner(''); }, 5000);
}

/** Rache ohne großen Bildschirm: 3, 2, 1 groß auf dem Handy. */
let countTimers = [];
function phoneCountdown() {
  for (const t of countTimers) clearTimeout(t);
  const el = $('rache-zahl-h');
  countTimers = [3, 2, 1].map((n, i) => setTimeout(() => {
    el.hidden = false; el.textContent = String(n); replay(el, 'fx-knall'); buzz(40);
  }, i * 800));
  countTimers.push(setTimeout(() => { el.hidden = true; }, 2400));
}

$('ctl-main').addEventListener('click', (e) => { const a = e.currentTarget.dataset.a; if (a) sendCtl(a); });
$('ctl-lobby').addEventListener('click', () => { if (confirm('Zurück zur Lobby? Die Runde ist dann vorbei.')) sendCtl('lobby'); });
$('btn-ctl-start').addEventListener('click', () => sendCtl('start'));
$('btn-letin').addEventListener('click', () => { sendCtl('letin'); state.takeoverName = ''; renderTakeover(); });
$('btn-deny').addEventListener('click', () => { sendCtl('deny'); state.takeoverName = ''; renderTakeover(); });
$('btn-share').addEventListener('click', () => { navigator.share({ title: 'GRIMAZO', text: `Komm in meinen GRIMAZO-Raum: ${state.code}`, url: joinLink() }).catch(() => {}); });

// ---------- Bildschirm wach halten ----------

let wakeLock = null;
async function keepAwake() {
  try {
    if (!wakeLock && navigator.wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch { /* nicht überall erlaubt */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state.joined) keepAwake();
});

// ---------- Start ----------

(function init() {
  const saved = loadStore();
  state.token = typeof saved.token === 'string' && saved.token.length >= 12 ? saved.token : newToken();
  state.name = cleanName(saved.name);
  const fromUrl = normalizeCode(params.get('r'));
  const savedRoom = normalizeCode(saved.room);
  state.code = fromUrl || savedRoom;
  // "Neuen Raum öffnen" oder nach Neuladen des Handys, das den Raum offen hat
  if (typeof saved.host === 'string' && saved.host && (saved.host === state.code || saved.host === '*')) state.hosting = true;
  if (params.has('neu') && !fromUrl) { state.hosting = true; if (savedRoom && saved.host !== savedRoom) state.code = ''; }
  if (state.hosting && state.code && saved.host === state.code) startHostFrame(); // der Raum steht noch im Speicher dieses Tabs
  $('in-code').value = state.code;
  $('in-name').value = state.name;
  saveStore();
  selfieReset('');
  show('s-join');
  if (location.protocol === 'file:') { $('join-error').textContent = 'Bitte nicht per Doppelklick öffnen. Siehe README.'; return; }
  if (typeof Peer !== 'function') { $('join-error').textContent = 'Die Seite konnte nicht ganz laden. Internet prüfen und neu laden.'; $('btn-join').disabled = true; return; }
  // Nach Neuladen im selben Raum: gleich wieder rein.
  hostJoinForm();
  if (state.hosting && state.code && saved.host === state.code) return; // verbindet sich, sobald der Rahmen den Raum wieder offen hat
  if (state.code && state.name && savedRoom === state.code) connect();
  else if (state.code || state.hosting) $('in-name').focus();
})();

if (debug) {
  // Nur zum Testen ohne Kamera: baut ein gemaltes Gesicht mit erfundenen Punkten.
  window.__grimazoPlay = {
    state,
    fakeSelfie(seed = 1, noisy = false) {
      const c = document.createElement('canvas');
      c.width = 480; c.height = 640;
      const g = c.getContext('2d');
      g.fillStyle = `hsl(${(seed * 67) % 360} 60% 45%)`; g.fillRect(0, 0, 480, 640);
      if (noisy) { // Rauschen macht das JPEG groß (wie ein echtes Foto), damit die Stückelung getestet wird
        const d = g.getImageData(0, 0, 480, 640);
        for (let i = 0; i < d.data.length; i += 4) { d.data[i] = Math.random() * 255; d.data[i + 1] = Math.random() * 255; d.data[i + 2] = Math.random() * 255; }
        g.putImageData(d, 0, 0);
      }
      g.fillStyle = '#f2c9a0'; g.beginPath(); g.ellipse(240, 320, 150, 200, 0, 0, 7); g.fill();
      g.fillStyle = '#222'; g.beginPath(); g.arc(185, 270, 18, 0, 7); g.arc(295, 270, 18, 0, 7); g.fill();
      g.fillRect(190, 410, 100, 14);
      g.font = '700 60px sans-serif'; g.fillStyle = '#fff'; g.fillText(String(seed), 20, 70);
      const landmarks = [];
      for (let i = 0; i < 478; i++) {
        const r = Math.sqrt((i + 1) / 478) * 0.3, a = i * 2.399963;
        landmarks.push([+(0.5 + r * Math.cos(a) * 0.95).toFixed(5), +(0.5 + r * Math.sin(a) * 1.0).toFixed(5), 0]);
      }
      state.consent = true;
      acceptSelfie({ width: 480, height: 640, imageDataUrl: c.toDataURL('image/jpeg', 0.85), landmarks });
      sendSelfie();
    },
    /** Selfie mit einer gemalten Figur, die die echte Gesichtserkennung findet (echte 478 Punkte). */
    async drawnSelfie(variant = 0) {
      const [fakeLib, lib] = await Promise.all([import('./debug-fake.js'), loadFaceLib()]);
      const c = document.createElement('canvas'); c.width = 480; c.height = 640;
      fakeLib.drawFace(c, fakeLib.VARIANTS[variant % fakeLib.VARIANTS.length]);
      const face = await lib.createFace(c, state.name, 0.85);
      state.consent = true;
      acceptSelfie(face);
      sendSelfie();
      return { points: face.landmarks.length };
    },
    /** Kamera-Attrappe für diesen Tab: eine gemalte Figur, die sich bewegt. Danach laufen Maske und Aufnahme wie am Handy. */
    async fakeCamera(variant = 1, opts) {
      const fakeLib = await import('./debug-fake.js');
      fakeLib.installFakeCamera(variant, opts);
      return true;
    },
    /** Nimmt ohne Kamera einen kurzen Clip von einer gemalten Fläche auf und schickt ihn (prüft Aufnahme, Label, Versand). */
    async fakeClip(seconds = 2, seed = 1, noisy = false) {
      const lib = await loadRecLib();
      const src = document.createElement('canvas'); src.width = 720; src.height = 1280;
      const g = src.getContext('2d');
      let n = 0;
      const paint = () => {
        g.fillStyle = `hsl(${(seed * 67 + n * 4) % 360} 70% 45%)`; g.fillRect(0, 0, 720, 1280);
        g.fillStyle = '#fff'; g.font = '700 200px sans-serif'; g.fillText(String(seed), 60 + (n * 9) % 400, 640);
        if (noisy) for (let i = 0; i < 900; i++) { g.fillStyle = `hsl(${Math.random() * 360} 80% ${20 + Math.random() * 60}%)`; g.fillRect(Math.random() * 720, Math.random() * 1280, 40, 40); }
        n++;
      };
      paint();
      const rec = new lib.ClipRecorder({ source: src, audioTrack: null });
      rec.start();
      const timer = setInterval(() => { paint(); rec.drawFrame(); }, 33);
      await new Promise((r) => setTimeout(r, seconds * 1000));
      clearInterval(timer);
      const blob = await rec.stop();
      state.clip = { round: state.assign.round, blob, mime: blob.type || rec.mime, data: null, sending: false, sent: false, progress: 0, error: '' };
      state.redo = false;
      showSent();
      await sendClip();
      return { size: blob.size, mime: blob.type, frames: rec.frames, w: rec.canvas.width, h: rec.canvas.height };
    },
    /** Lädt das echte Erkennungs-Modell und sucht in einem leeren Bild (prüft, ob MediaPipe mit den Sicherheitsregeln läuft). */
    async testVision() {
      const lib = await loadFaceLib();
      const c = document.createElement('canvas'); c.width = 320; c.height = 240;
      c.getContext('2d').fillRect(0, 0, 320, 240);
      const res = await lib.detectImage(c);
      return { loaded: true, delegate: lib.info.delegate.IMAGE, found: !!res };
    },
  };
}
