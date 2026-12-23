// Handy-Seite: beitreten, einwilligen, Selfie, warten, Maske.
// Das Selfie liegt nur im Speicher dieser Seite und geht nur an den Host.
import { IDEEN, VORSATZ_MAX, putzen } from './vorsatz.js';
import { RUNDEN_NAMEN } from './runde.js';
import { rundeAnsicht, putzeRunde, rundeKnopf } from './runde-ansicht.js';
import { rueckKarte, KNAPP_TEXT, strafText, strafeAngesagt, DOPPELT_LICHT } from './rueckblick.js';
import { VOTE_MS, PROTOCOL, CLIP_SECONDS, normalizeCode, cleanName, REACTIONS, podiumSeconds, QUIZ_QUESTIONS, REGELN } from './game.js';
import { PlayerNet } from './net.js';
import { GRUPPEN, BALD, zeigeUebersicht } from './spiele.js';
import { cameraPossible, cameraErrorText, startCamera, stopCamera, micTrack } from './camera.js';
import { MAX_CLIP_CHARS, cleanClip, cleanReact, URTEILE } from './validate.js';
import { makeThumb, fillHead } from './thumb.js';
import { fxOn, confetti, confettiRain, clearConfetti, replay, floatEmoji, countUp, countdown, buzz, curtain, applyTheme, pruefDauer, pruefTakt, duellStart, DUELL_MS, nebel } from './fx.js';
import { stimmenFallen, seitenWahl, letztesWort, zettelLicht, dramaWeg } from './drama.js';
import { PACKS, ALLE_PACKS, PACK_NAMES, PACK_HINTS } from './questions.js';
import { EDITIONS, EDITION_NAMES, EDITION_HINTS } from './words.js';
import { sfx, unlockAudio, preloadSounds, weckeTon } from './sfx.js';
import { lichterStimmen, lichterSchreiben, lichterWeg, lichtFlug, lichterBild, schreibDauer } from './lichter.js';
import { wechsel, bleibt, letzterTipp, liste } from './bewegung.js';
import { grund } from './grund.js';

const STORE_KEY = 'grimazo.player.v1';
const SELFIE_MAX_SIDE = 800;
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const debug = params.has('debug');

const SCREENS = ['s-join', 's-consent', 's-selfie', 's-wait', 's-reveal', 's-mask', 's-sent', 's-vote', 's-final', 's-judge', 's-quiz', 's-rache', 's-falsch', 's-regeln', 's-rueck', 's-vorsatz', 's-runde'];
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
  const alt = state.screen !== id && SCREENS.find((s) => s !== id && !$(s).hidden);
  state.screen = id;
  bleibt($(id));
  for (const s of SCREENS) $(s).hidden = s !== id;
  // Kamera-Bildschirme und die geheime Karte gehen sofort weg, alle anderen weich
  if (alt) wechsel(['s-mask', 's-selfie', 's-reveal'].includes(alt) ? null : $(alt), SCREENS.indexOf(alt) > SCREENS.indexOf(id));
  window.scrollTo(0, 0);
  if (id !== 's-wait') delete $('mode-chips').dataset.zeigt; // beim Zurückkommen liegt gleich die richtige Karte vorn
  if (id !== 's-wait') state.bald = state.modusSoll = null; // zurück in der Lobby gilt wieder das echte Spiel
  grund(!['s-mask', 's-selfie', 's-reveal'].includes(id));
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
  if (state.lobby && typeof state.lobby.theme === 'string') { applyTheme(state.lobby.theme); document.dispatchEvent(new Event('grimazo-welt')); }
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
  if (st && st.phase === 'regeln') return showRegeln();
  if (st && st.phase === 'falsch') return showFalsch();
  if (st && st.phase === 'vorsatz') return showVorsatz();
  if (st && st.phase === 'runde') return showRunde();
  if (st && st.phase === 'rueckblick') return showRueck();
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

/** Spiel vorbei oder Raum verlassen: Bühne, Lichter, Herzschlag und Stadion sofort aus. */
function dramaAus() { dramaWeg(); lichterWeg(); rundeSicht.aus(); sfx.heart(false); sfx.stadion(0); document.body.classList.remove('spannung', 'drama'); $('s-falsch').classList.remove('getroffen'); state.falschShown = ''; state.quizShown = ''; state.vorsatzShown = ''; state.wortDa = ''; }

function disconnect(message) {
  dramaAus();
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

/** Was beim ersten Verbinden schiefgeht, und was man selbst tun kann. */
const STUCK = {
  slow: {
    direkt: 'Das dauert länger als sonst. Geh ins gleiche WLAN wie der Gastgeber. Ich versuche es weiter …',
    server: 'Ich komme gerade nicht ins Netz. Prüf dein Internet oder wechsle das WLAN. Ich versuche es weiter …',
  },
  gaveup: {
    direkt: 'Eure Geräte finden sich nicht. Geht alle ins gleiche WLAN und tipp nochmal auf „Beitreten“.',
    server: 'Keine Verbindung ins Netz. Prüf dein Internet oder wechsle das WLAN, dann tipp nochmal auf „Beitreten“.',
  },
};

function onStatus(status, why) {
  if (status === 'slow' || status === 'gaveup') {
    const text = state.hosting ? 'Der Raum geht gerade nicht auf. Internet prüfen und neu laden.' : STUCK[status][why === 'server' ? 'server' : 'direkt'];
    if (status === 'gaveup') return disconnect(text);
    $('join-error').textContent = text;
    return;
  }
  state.status = status;
  setPills(status);
  watchHost(status);
  if (status === 'online') { banner(''); if (!state.joined) $('join-error').textContent = ''; return; }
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
      if (state.lobby && state.lobby.phase === 'lobby' && state.stage && !['regeln', 'play'].includes(state.stage.phase)) frageMeinung(state.lobby.mode);
      renderMeinung();
      if (state.lobby && state.lobby.phase === 'lobby' && (state.assign || state.stage)) {
        dramaAus();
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
  loadFaceLib().then((lib) => lib.aufwaermen()).catch((err) => console.warn('Modell lädt nicht:', err));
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
  // Erst muss das Foto zu sehen sein, dann geht die Kamera aus. Sonst war der Kreis am iPhone kurz schwarz und es wirkte wie ein Hänger.
  await new Promise((r) => { const t = setTimeout(r, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); }, 0)); });
  if (mirrored) stopCamera($('selfie-video'));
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
  if (!state.stage) lichterStimmen(lobby && Array.isArray(lobby.players) ? lobby.players.length : 0, true); // jeder Spieler ist ein Licht
  liste($('wait-names'), lobby && Array.isArray(lobby.players) ? lobby.players.slice(0, 12) : [], (p) => cleanName(p.name), (li, p) => {
    const name = cleanName(p.name);
    li.textContent = '';
    const k = document.createElement('i'), t = document.createElement('span'); t.textContent = name; k.setAttribute('aria-hidden', 'true');
    if (name === state.name && state.myThumb) { k.className = 'head-foto'; fillHead(k, state.myThumb, name); } else k.textContent = (name[0] || '?').toUpperCase();
    li.append(k, t); li.setAttribute('aria-label', name + (p.ready ? ', bereit' : ', Selfie fehlt noch'));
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
  });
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

/** „Brutal 💀“ -> „Brutal“: In der kleinen Kopfzeile bricht das Emoji sonst allein um. */
const ohneBild = (s) => (s || '').replace(/ \S+$/, '');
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
  const lobby = state.lobby;
  liste($('sent-names'), lobby && Array.isArray(lobby.players) ? lobby.players.slice(0, 12) : [], (p) => cleanName(p.name), (li, p) => {
    const name = cleanName(p.name);
    li.textContent = name + (p.clip ? ' ✓' : ' dreht …');
    li.classList.toggle('bereit', !!p.clip);
    li.classList.toggle('offline', !p.online);
    li.classList.toggle('ich', name === state.name);
  });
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
  if (st.phase === 'regeln') return { phase: 'regeln', round, mode: REGELN[st.mode] ? st.mode : 'wer', mine: st.mine === true, got: int(st.got, 0, 99), expected: int(st.expected, 0, 99), missing: Array.isArray(st.missing) ? st.missing.slice(0, 8).map((n) => cleanName(text(n))).filter(Boolean) : [] };
  if (st.phase === 'runde') return putzeRunde(st, round);
  if (st.phase === 'vorsatz') {
    if (!['schreiben', 'raten', 'zeigen', 'ende'].includes(st.step)) return null;
    const names = (list) => (Array.isArray(list) ? list.slice(0, 8).map((n) => cleanName(text(n))).filter(Boolean) : []), r = st.result && typeof st.result === 'object' ? st.result : {};
    return { phase: 'vorsatz', round, step: st.step, n: int(st.n, 0, 99), total: int(st.total, 0, 99), zahl: int(st.zahl, 1, 2), got: int(st.got, 0, 99), expected: int(st.expected, 0, 99), missing: names(st.missing), left: int(st.left, 0, 60000), fertig: st.fertig === true, strafe: text(st.strafe, 160),
      text: text(st.text, VORSATZ_MAX), meiner: st.meiner === true, options: names(st.options), mine: typeof st.mine === 'string' ? cleanName(text(st.mine)) : null,
      result: { autor: cleanName(text(r.autor)), richtig: names(r.richtig), falsch: Array.isArray(r.falsch) ? r.falsch.slice(0, 8).map((x) => ({ name: cleanName(text(x && x.name)), tipp: cleanName(text(x && x.tipp)) })) : [], sieger: names(r.sieger), letzte: names(r.letzte), strafe: text(r.strafe, 160),
        table: Array.isArray(r.table) ? r.table.slice(0, 8).map((x) => ({ name: cleanName(text(x && x.name)), points: int(x && x.points, 0, 999) })) : [] } };
  }
  if (st.phase === 'falsch') {
    const names = (list) => (Array.isArray(list) ? list.slice(0, 8).map((n) => cleanName(text(n))).filter(Boolean) : []);
    const steps = ['edition', 'wort', 'reden', 'streit', 'vote', 'reveal', 'raten', 'ende'];
    if (!steps.includes(st.step)) return null;
    const out = {
      phase: 'falsch', round, n: int(st.n, 0, 99999), total: int(st.total, 1, 99), step: st.step,
      edition: EDITIONS.includes(st.edition) ? st.edition : null, got: int(st.got, 0, 99), expected: int(st.expected, 0, 99),
      left: int(st.left, 0, 200000), dran: int(st.dran, 0, 99), runden: int(st.runden, 1, 9), fertig: st.fertig === true, mine: st.step === 'edition' ? (EDITIONS.includes(st.mine) ? st.mine : null) : (typeof st.mine === 'string' ? cleanName(text(st.mine)) : null),
      imposter: st.imposter === true, word: typeof st.word === 'string' ? text(st.word, 60) : null, order: names(st.order),
      options: st.step === 'edition' ? EDITIONS.slice() : names(st.options),
      guessOptions: Array.isArray(st.guessOptions) ? st.guessOptions.slice(0, 8).map((w) => text(w, 60)) : [],
      guess: Number.isInteger(st.guess) ? st.guess : null, result: null,
    };
    const r = st.result;
    if (r && typeof r === 'object') {
      const WHYS = ['erwischt', 'reingelegt', 'feigling'];
      out.result = {
        counts: Array.isArray(r.counts) ? r.counts.slice(0, 8).map((c) => ({ name: cleanName(text(c && c.name)), count: int(c && c.count, 0, 99), by: names(c && c.by) })) : [],
        accused: typeof r.accused === 'string' ? cleanName(text(r.accused)) : null, caught: r.caught === true,
        imposter: cleanName(text(r.imposter)), cowards: names(r.cowards),
        word: typeof r.word === 'string' ? text(r.word, 60) : null, guessed: r.guessed === true, guessWord: typeof r.guessWord === 'string' ? text(r.guessWord, 60) : null,
        winner: r.winner === 'crew' ? 'crew' : 'falsch', last: r.last === true,
        punished: Array.isArray(r.punished) ? r.punished.slice(0, 8).map((x) => ({ name: cleanName(text(x && x.name)), why: Array.isArray(x && x.why) ? x.why.filter((w) => WHYS.includes(w)) : [], strafe: text(x && x.strafe, 160) })).filter((x) => x.name) : [],
        table: Array.isArray(r.table) ? r.table.slice(0, 8).map((x) => ({ name: cleanName(text(x && x.name)), points: int(x && x.points, 0, 999) })) : [],
      };
    }
    return out;
  }
  if (st.phase === 'frage') {
    const kind = st.kind === 'eo' || st.kind === 'paket' ? st.kind : 'wer';
    const q = kind === 'paket' ? 'Welche Fragen wollt ihr?' : kind === 'eo' ? (Array.isArray(st.q) ? [text(st.q[0], 120), text(st.q[1], 120)] : ['', '']) : text(st.q, 200);
    const names = (list, max = 8) => (Array.isArray(list) ? list.slice(0, max).map((n) => cleanName(text(n))).filter(Boolean) : []);
    const out = {
      phase: 'frage', round, kind, n: int(st.n, 0, 99999), q, step: ['reveal', 'strafe'].includes(st.step) ? st.step : 'vote',
      mine: kind === 'eo' ? (st.mine === 0 || st.mine === 1 ? st.mine : null) : kind === 'paket' ? (PACKS.includes(st.mine) ? st.mine : null) : (typeof st.mine === 'string' ? cleanName(text(st.mine)) : null),
      mode: ['eo', 'jahr'].includes(st.mode) ? st.mode : 'wer', pack: ALLE_PACKS.includes(st.pack) ? st.pack : null,
      options: kind === 'paket' ? PACKS.slice() : names(st.options), got: int(st.got, 0, 99), expected: int(st.expected, 0, 99), result: null,
      discussLeft: int(st.discussLeft, 0, 60000), last: st.last === true, rueck: st.rueck === true,
      victims: st.victims && typeof st.victims === 'object' ? { names: names(st.victims.names), count: int(st.victims.count, 0, 99) } : null,
      bet: Number.isInteger(st.bet) && st.bet >= 0 && st.bet <= 3 ? st.bet : null, joker: st.joker === true, jokerLeft: st.jokerLeft === true,
      voteLeft: int(st.voteLeft, 0, 60000), strafe: typeof st.strafe === 'string' ? text(st.strafe, 160) : '', strafe2: typeof st.strafe2 === 'string' ? text(st.strafe2, 160) : '', punished: [],
    };
    const WHYS = ['gewaehlt', 'wette', 'feigling'];
    if (Array.isArray(st.punished)) out.punished = st.punished.slice(0, 8).map((x) => ({ name: cleanName(text(x && x.name)), why: Array.isArray(x && x.why) ? x.why.filter((w) => WHYS.includes(w)) : [], strafe: text(x && x.strafe, 160), strafe2: x && typeof x.strafe2 === 'string' ? text(x.strafe2, 160) : '' })).filter((x) => x.name);
    const r = st.result && typeof st.result === 'object' ? st.result : null;
    if (r && kind === 'wer' && Array.isArray(r.counts)) {
      out.result = {
        counts: r.counts.slice(0, 8).map((c) => ({ name: cleanName(text(c && c.name)), count: int(c && c.count, 0, 99), by: names(c && c.by) })), top: names(r.top),
        accused: names(r.accused), safe: names(r.safe), cowards: names(r.cowards),
        bets: Array.isArray(r.bets) ? r.bets.slice(0, 8).map((b) => ({ name: cleanName(text(b && b.name)), bet: int(b && b.bet, 0, 3), actual: int(b && b.actual, 0, 99), ok: !!(b && b.ok) })) : [],
      };
    }
    if (r && kind === 'paket' && Array.isArray(r.counts)) {
      const counts = r.counts.filter((c) => c && PACKS.includes(c.name)).map((c) => ({ name: c.name, count: int(c.count, 0, 99) }));
      const top = Array.isArray(r.top) ? r.top.filter((x) => PACKS.includes(x)).slice(0, 1) : [];
      out.result = { counts, top, tie: !!r.tie };
    }
    if (r && kind === 'eo' && Array.isArray(r.sides)) out.result = { sides: [names(r.sides[0]), names(r.sides[1])], explain: names(r.explain) };
    if (r && out.result && ['eine', 'gleich'].includes(r.knapp)) out.result.knapp = r.knapp;
    return out;
  }
  if (st.phase === 'rueckblick') {
    const ARTEN = ['knapp', 'strafe', 'doppelt', 'luegner', 'detektiv', 'dran', 'allein'];
    const karten = (Array.isArray(st.karten) ? st.karten.slice(0, 7) : []).filter((k) => k && ARTEN.includes(k.art))
      .map((k) => ({ art: k.art, titel: text(k.titel, 80), gross: text(k.gross, 120), text: text(k.text, 420), namen: (Array.isArray(k.namen) ? k.namen.slice(0, 8) : []).map((n) => cleanName(text(n))).filter(Boolean) }));
    return karten.length ? { phase: 'rueckblick', round, mode: ['eo', 'falsch', 'jahr'].includes(st.mode) ? st.mode : 'wer', i: int(st.i, 0, karten.length), karten } : null;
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
  if (!st || !before || ['phase', 'round', 'step', 'n'].some((k) => st[k] !== before[k])) { dramaWeg(); $('s-falsch').classList.remove('getroffen'); }
  // Dunkler Look nur bei Strafen, Aufdecken und Rache (Samet, 21.12.2026)
  const drama = !!st && (st.phase === 'rache'
    || (st.phase === 'frage' && st.step === 'strafe')
    || (st.phase === 'falsch' && ['reveal', 'raten', 'ende'].includes(st.step)));
  document.body.classList.toggle('drama', drama);
  // Jede abgegebene Stimme ist ein Licht. Sonst sind keine Lichter da.
  const doppeltLaeuft = !!st && st.phase === 'frage' && st.step === 'vote' && !!st.strafe2 && Date.now() < (state.doppeltBis || 0);
  if (!doppeltLaeuft && (!st || st.phase !== 'frage' || st.step !== 'reveal') && !(st && st.phase === 'vorsatz' && st.step === 'zeigen')) lichterWeg();
  if (!st) lichterStimmen(state.screen === 's-wait' && state.lobby && Array.isArray(state.lobby.players) ? state.lobby.players.length : 0, true);
  else lichterStimmen(st.phase === 'frage' && st.step === 'vote' ? st.got : 0);
  if (!st || !(st.phase === 'falsch' && (st.step === 'raten' || (st.step === 'streit' && st.left <= 15000))) && !(st && st.phase === 'runde')) sfx.heart(false);
  if (!st || st.phase !== 'runde') rundeSicht.aus();
  if (!st) return;
  if (st.phase === 'frage') { startDiscussTick(st.discussLeft); startVoteTick(st); }
  startFalschTick(st);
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
  if (['frage', 'rache', 'falsch', 'vorsatz', 'runde'].includes(st.phase)) {
    if (state.shows.size) dropShows();
    if (state.assign) { state.assign = null; state.clip = null; dropTargetFace(); }
  }
  const sceneText = { final: 'Finale!', premiere: 'Premiere!', frage: MODE_LABELS[st.mode], vorsatz: 'Vorsätze-Raten', rache: 'RACHE', falsch: 'Der Falsche', rueckblick: 'Rückblick', runde: RUNDEN_NAMEN[st.mode] }[st.phase];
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
    msg = st.judge ? 'Du zählst doppelt. ' : '';
    msg += withClip ? 'Schau, dann stimm ab.' : tv() ? 'Schau erst den Clip am großen Bildschirm, dann stimm ab.' : 'Der Clip lädt noch …';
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
  const modeName = MODE_LABELS[st.mode];
  $('quiz-kind').textContent = paket ? `${modeName} · Abstimmung` : `${modeName}${st.mode === 'jahr' ? '' : ' · ' + ohneBild(PACK_NAMES[st.pack])} · Frage ${st.n} von ${QUIZ_QUESTIONS}`;
  $('quiz-q').textContent = paket ? 'Welche Fragen wollt ihr?' : eo ? 'Was nimmst du?' : st.q;
  $('quiz-kurz').textContent = st.mode === 'eo' ? 'Geheim wählen, dann wird alles aufgedeckt. Wer in der Minderheit ist, erklärt sich.' : 'Geheim wählen, dann wird alles aufgedeckt. Wer die meisten Stimmen hat, bekommt die Strafe.';
  const wer = st.kind === 'wer';
  const voting = st.step === 'vote';
  // Immer nur eine Sache: erst den Namen wählen, dann kommen Angst-Wette und Joker dazu
  const gewaehlt = state.quizPick && state.quizPick.key === qid ? true : st.mine !== null;
  $('s-quiz').classList.toggle('gewaehlt', wer && voting && gewaehlt);
  $('s-quiz').classList.toggle('strafzeit', st.step === 'strafe');
  $('quiz-wette').hidden = !(wer && voting && gewaehlt);
  $('btn-joker').hidden = !(wer && voting && gewaehlt);
  $('quiz-zeit').hidden = !(wer && voting && state.voteEnd > Date.now());
  $('quiz-droht').hidden = !(wer && voting && st.strafe);
  strafeAngesagt($, st);
  $('s-quiz').classList.toggle('doppelt', !!(voting && st.strafe2));
  if (voting && st.strafe2 && state.doppeltDa !== qid) { // Lichtmoment auch am Handy: Meistens gibt es keinen großen Bildschirm
    state.doppeltDa = qid;
    buzz([120, 80, 120]);
    if (fxOn() && st.voteLeft > VOTE_MS) {
      state.doppeltBis = Date.now() + 3200;
      if (!tv()) sfx.schreiben(schreibDauer(6));
      lichterSchreiben(DOPPELT_LICHT, 6).then((da) => { if (da && !tv()) sfx.reveal(2); });
    }
  }
  if (!(st.step === 'reveal' && st.result)) $('quiz-knapp').hidden = true;
  $('quiz-strafe').hidden = st.step !== 'strafe';
  if (st.step !== 'strafe') $('btn-bild').hidden = true;
  if (wer && voting) renderWette(st, qid);
  if (st.step === 'strafe') {
    $('quiz-choices').hidden = true; $('quiz-held').hidden = true; $('s-quiz').classList.remove('ich-dran', 'mit-held');
    renderStrafeHandy(st, key);
    if (state.screen !== 's-quiz') show('s-quiz');
    keepAwake();
    return;
  }
  const reveal = st.step === 'reveal' && st.result;
  $('s-quiz').classList.toggle('zeigt', !!reveal); $('s-quiz').classList.toggle('mit-held', !!reveal && (wer || paket));
  if (!reveal) { $('quiz-held').hidden = true; $('s-quiz').classList.remove('ich-dran'); } else if (!wer && !paket) $('quiz-held').hidden = true;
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
        } else if (eo) b.textContent = st.q[choice];
        else namenKnopf(b, choice);
        b.dataset.choice = String(choice);
        b.addEventListener('click', () => sendPick(choice));
        box.appendChild(b);
      }
      if (navigator.vibrate) navigator.vibrate(60);
    }
    for (const b of box.children) b.setAttribute('aria-pressed', String(String(mine) === b.dataset.choice && mine !== null));
    $('quiz-msg').textContent = mine !== null && mine !== undefined
      ? `${st.got} von ${st.expected} haben gewählt. Ändern geht.`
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
      const held = $('quiz-held'), n = document.createElement('b'), z = document.createElement('p');
      n.textContent = win ? PACK_NAMES[win].toUpperCase() : ''; z.textContent = win ? PACK_HINTS[win] : '';
      held.replaceChildren(n, z); held.hidden = !win; list.hidden = !!win; replay(held, 'zaehlt');
      $('quiz-msg').textContent = win && st.result.tie ? 'Gleichstand. Der Zufall hat entschieden.' : '';
      buzz(win === 'gemein' || win === 'brutal' ? [80, 50, 80, 50, 200] : 80);
      if (!tv()) sfx.reveal(win === 'gemein' || win === 'brutal' ? 2 : 1);
    } else if (eo) {
      st.result.sides.forEach((names, i) => {
        const li = document.createElement('li');
        const a = document.createElement('span'); a.textContent = st.q[i];
        const alleN = st.result.sides.flat().length, z = document.createElement('strong'); z.textContent = (alleN ? Math.round(100 * names.length / alleN) : 0) + ' %';
        const b = document.createElement('b'); b.textContent = names.join(', ') || 'keiner';
        li.append(z, a, b); li.classList.add('eo-block'); li.classList.toggle('erklaert', !!names.length && names.every((n) => st.result.explain.includes(n)));
        li.classList.toggle('ich', names.includes(state.name));
        list.appendChild(li);
      });
      const ex = st.result.explain;
      // Erst die Spannung am großen Bildschirm (1,4 s), dann das Ergebnis am Handy: Alle sehen es im selben Moment.
      const zeigen = () => {
        if (state.quizShown !== key || !state.stage || state.stage.step !== 'reveal') return;
        $('s-quiz').classList.remove('spannt');
        list.hidden = false; replay(list, 'fx-rein');
        $('quiz-msg').textContent = ex.includes(state.name) ? 'Du bist in der Minderheit. Erklär dich!' : ex.length ? `${ex.join(' & ')} muss sich erklären!` : 'Schau auf den großen Bildschirm.';
        if (ex.includes(state.name)) buzz([100, 60, 100]);
        if (!tv()) { sfx.reveal(ex.length ? 2 : 0); if (ex.length) sfx.spiel(ex.length === 1 ? 'lachen' : 'raunen', { delay: 0.5 }); }
        if (st.result.knapp === 'eine') knappZeigen('eine', key);
      };
      if (fxOn()) { list.hidden = true; $('s-quiz').classList.add('spannt'); $('quiz-msg').textContent = tv() ? 'Schau hoch …' : 'Und die Mehrheit sagt …'; seitenWahl(st.q[0], st.q[1], tv()).then(zeigen); } else zeigen();
    } else {
      for (const c of st.result.counts) {
        const li = document.createElement('li');
        const a = document.createElement('span'); a.textContent = c.name;
        const b = document.createElement('b'); b.textContent = String(c.count);
        li.append(a, b);
        if (c.by.length) { const v = document.createElement('small'); v.className = 'gewaehlt-von'; v.textContent = 'von ' + c.by.join(', '); li.appendChild(v); }
        li.classList.toggle('oben', st.result.top.includes(c.name));
        li.classList.toggle('ich', c.name === state.name);
        list.appendChild(li);
      }
      const me = st.result.top.includes(state.name);
      const held = $('quiz-held'), oben = st.result.counts.filter((c) => st.result.top.includes(c.name));
      held.textContent = ''; held.hidden = !oben.length;
      if (oben.length) {
        const n = document.createElement('b'), z = document.createElement('p'), v = document.createElement('ul');
        n.textContent = oben.map((c) => c.name).join(' & ').toUpperCase(); n.style.fontSize = Math.min(27, Math.max(11, 128 / Math.max(...n.textContent.split(' ').map((x) => x.length)))) + 'vw'; z.textContent = `${oben[0].count} von ${st.got} Stimmen${oben.length > 1 ? ', Gleichstand' : ''}. Gewählt von:`;
        oben.flatMap((c) => c.by).forEach((name, i) => { const x = document.createElement('li'); x.textContent = name === state.name ? 'dir' : name; x.style.setProperty('--d', fxOn() ? (0.7 + i * 0.55).toFixed(2) + 's' : '0s'); v.appendChild(x); });
        held.append(n, z, v);
      }
      for (const li of [...list.children]) if (li.classList.contains('oben') || li.querySelector('b').textContent === '0') li.remove(); // steht schon groß oben, Nullen sagen nichts
      list.hidden = !list.children.length;
      const byMe = st.result.counts.find((c) => c.by.includes(state.name));
      const safe = st.result.safe.includes(state.name);
      const myBet = st.result.bets.find((b) => b.name === state.name);
      const coward = st.result.cowards.includes(state.name);
      $('quiz-msg').textContent = (safe ? 'Dein Joker rettet dich! ' : me ? (st.mode === 'jahr' ? 'Stimmt das? Gleich erzählst du. ' : 'Verteidige dich! Danach kommt die Strafe. ')
        : byMe ? `Du hast ${byMe.name} gewählt. Sag laut, warum! ` : 'Jetzt wird diskutiert! ')
        + (myBet ? (myBet.ok ? `Angst-Wette gewonnen (${myBet.actual}).` : `Angst-Wette verloren: ${myBet.bet === 3 ? '3+' : myBet.bet} getippt, ${myBet.actual} bekommen. Strafe kommt!`) : '')
        + (coward ? ' Zu spät gewählt: Feigling! Strafe kommt.' : '');
      if (st.last) $('quiz-msg').textContent += ' Das war die letzte Frage!';
      // Die Lichter schreiben den Namen, erst dann kommen Ton, Vibration und Konfetti
      const los = oben.length ? stimmenFallen(oben[0].count, tv(), oben.length) : Promise.resolve(true); // erst fallen die Stimmen, dann kommt der Name
      los.then(() => { if (state.quizShown !== key) return false; if (!tv() && fxOn() && st.result.top.length) sfx.schreiben(schreibDauer(Math.max(3, Math.min(6, st.got)))); return lichterSchreiben(st.result.top.join(' & '), st.got); }).then(() => {
        if (state.quizShown !== key || !state.stage || state.stage.step !== 'reveal') return;
        $('s-quiz').classList.toggle('ich-dran', me);
        if (me) { buzz([80, 60, 80, 60, 200]); confetti({ count: 60 }); }
        replay(held, 'zaehlt');
        if (!tv()) { sfx.reveal(st.result.top.length ? 2 : 1); if (st.result.top.length) sfx.spiel(st.mode === 'jahr' ? 'ooh' : 'lachen', { delay: 0.6 }); nebel(1); if (fxOn()) held.querySelectorAll('li').forEach((_, i) => setTimeout(() => { if (state.quizShown === key && state.stage && state.stage.step === 'reveal') { sfx.tick(60); buzz(20); } }, 700 + i * 550)); }
        knappZeigen(st.result.knapp, key);
      });
    }
    replay(list, 'fx-rein');
  }
  if (state.screen !== 's-quiz') show('s-quiz');
  keepAwake();
}

/** „Nur eine Stimme Unterschied!“: erst nach dem Namen, überall im selben Moment. */
function knappZeigen(knapp, key) {
  if (!knapp) return;
  const el = $('quiz-knapp');
  el.textContent = KNAPP_TEXT[knapp]; el.hidden = false; el.classList.add('spaeter');
  setTimeout(() => {
    if (state.quizShown !== key || !state.stage || state.stage.step !== 'reveal') return;
    el.classList.remove('spaeter'); replay(el, 'fx-weich');
    if (!tv()) sfx.count(2);
  }, fxOn() ? 1900 : 0);
}

/** Rückblick: überall dieselbe Karte im selben Moment. Am Ende alle auf einmal, dann kann man das Bild teilen. */
function showRueck() {
  const st = state.stage;
  if (!st || st.phase !== 'rueckblick') return;
  const fertig = st.i >= st.karten.length || !fxOn(); // ohne Bewegung steht gleich alles da
  const key = 'rueck:' + st.round + ':' + (fertig ? 'alle' : st.i);
  if (state.quizShown !== key) {
    state.quizShown = key;
    $('s-rueck').classList.toggle('alle', fertig);
    $('rueck-kind').textContent = fertig ? 'Das war heute los' : 'Rückblick';
    $('rueck-karten').replaceChildren(...(fertig ? st.karten.slice().reverse() : [st.karten[st.i]]).map((k, i) => rueckKarte(k, i)));
    $('rueck-msg').textContent = fertig ? (tv() ? 'Noch eine Runde? Drückt „Nochmal!“ am großen Bildschirm.' : 'Noch eine Runde?') : '';
    if (!fertig && st.karten[st.i].namen.includes(state.name)) buzz([80, 60, 160]);
    if (!tv()) { if (fertig) { sfx.win(); sfx.spiel('jubel', { delay: 0.3, vol: 0.7 }); } else sfx.reveal(st.i === st.karten.length - 1 ? 2 : 1); }
    if (fertig && fxOn()) { confetti({ count: 30, x: 0.05, y: 0.55, power: 0.7 }); confetti({ count: 30, x: 0.95, y: 0.55, power: 0.7 }); }
    const bild = fertig ? st.karten.slice().reverse().find((k) => ['dran', 'allein', 'luegner', 'detektiv'].includes(k.art) && k.namen.length < 4) : null;
    $('btn-rueck-bild').hidden = !bild;
    bildFertig(null);
    if (bild) lichterBild({ name: bild.gross, frage: bild.titel, zeile: bild.text }).then((blob) => {
      if (state.quizShown === key && blob) bildFertig(blob);
    });
  }
  if (state.screen !== 's-rueck') show('s-rueck');
  keepAwake();
}

/** Angst-Wette und Joker beim Wählen. */
function renderWette(st, qid) {
  const box = $('quiz-wette-knoepfe');
  const mine = state.quizBet && state.quizBet.key === qid ? state.quizBet.bet : st.bet;
  if (box.dataset.key !== qid) {
    box.dataset.key = qid;
    box.textContent = '';
    for (const bet of [0, 1, 2, 3]) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = bet === 3 ? '3+' : String(bet); b.dataset.bet = String(bet);
      b.addEventListener('click', () => sendBet(bet));
      box.appendChild(b);
    }
  }
  for (const b of box.children) b.setAttribute('aria-pressed', String(mine !== null && mine !== undefined && String(mine) === b.dataset.bet));
  const jk = $('btn-joker');
  const used = st.joker || (state.quizJoker === qid);
  jk.setAttribute('aria-pressed', String(used));
  jk.disabled = used || !st.jokerLeft;
  jk.textContent = used ? 'Joker gesetzt: Du bist sicher' : st.jokerLeft ? 'Joker setzen (1× pro Runde)' : 'Joker schon verbraucht';
}

function sendBet(bet) {
  const st = state.stage;
  if (!st || st.phase !== 'frage' || st.step !== 'vote') return;
  if (!state.net || !state.net.send({ t: 'bet', round: st.round, n: st.n, bet })) { $('quiz-msg').textContent = 'Gerade keine Verbindung. Gleich nochmal tippen.'; return; }
  state.quizBet = { key: st.round + ':' + st.n, bet };
  buzz(25);
  showQuiz();
}

$('btn-joker').addEventListener('click', () => {
  const st = state.stage;
  if (!st || st.phase !== 'frage' || st.step !== 'vote' || !st.jokerLeft || st.joker) return;
  if (!confirm('Joker setzen? Wenn du die meisten Stimmen bekommst, bekommst du keine Strafe. Geht nur 1× pro Runde.')) return;
  if (!state.net || !state.net.send({ t: 'joker', round: st.round, n: st.n })) return;
  state.quizJoker = st.round + ':' + st.n;
  buzz([30, 30, 30]);
  showQuiz();
});

/** Strafe am Handy: Wer dran ist, sieht seine Aufgabe groß. Alle anderen sehen, wer jetzt was macht. */
function renderStrafeHandy(st, key) {
  $('quiz-result').hidden = true;
  if (state.quizShown === key) return;
  state.quizShown = key;
  const mine = st.punished.find((x) => x.name === state.name);
  const other = st.punished.find((x) => x.name !== state.name);
  const show = mine || other;
  const card = $('quiz-strafe');
  card.textContent = '';
  const h = document.createElement('h3');
  h.textContent = mine ? (mine.why.includes('gewaehlt') ? 'Du bist dran!' : mine.why.includes('wette') ? 'Wette verloren!' : 'Nicht gewählt!') : `${other ? other.name : ''} ist dran!`;
  const p = document.createElement('p');
  if (show && !mine && !show.strafe2) p.textContent = `„${show.strafe}“`; else strafText(p, show);
  card.classList.toggle('sicher', !mine);
  card.append(h, p);
  replay(card, 'fx-knall');
  const others = st.punished.filter((x) => x !== show && x.name !== state.name).map((x) => x.name);
  $('quiz-msg').textContent = (mine ? 'Los, alle schauen zu. ' : 'Du kommst davon. Schau zu und lach. ') + (others.length ? `Auch dran: ${others.join(', ')}.` : '');
  if (mine) buzz([300, 100, 300, 100, 500]); else buzz(60);
  if (!tv()) { sfx.bass(); sfx.spiel('strafe', { delay: 0.15 }); if (!mine) sfx.spiel('lachen', { delay: 0.9 }); }
  // Bild zum Teilen gleich vorbereiten: Am iPhone muss das Teilen direkt auf den Tipp folgen
  const dran = st.punished.find((x) => x.why.includes('gewaehlt'));
  const zahl = dran && st.result ? st.result.counts.find((c) => c.name === dran.name) : null;
  $('btn-bild').hidden = !zahl;
  bildFertig(null);
  if (zahl) lichterBild({ name: dran.name, stimmen: zahl.count, gesamt: st.result.counts.reduce((s, c) => s + c.count, 0), frage: st.q }).then((blob) => {
    if (state.quizShown === key && blob) bildFertig(blob);
  });
}
let teilBild = null;
/** „Bild teilen“ ist erst tippbar, wenn das Bild wirklich da ist. Vorher würde ein Tipp ins Leere gehen. */
function bildFertig(blob) {
  teilBild = blob ? new File([blob], 'grimazo.png', { type: 'image/png' }) : null;
  for (const id of ['btn-bild', 'btn-rueck-bild']) $(id).disabled = !teilBild;
}
async function bildTeilen() {
  if (!teilBild) return;
  if (navigator.canShare && navigator.canShare({ files: [teilBild] })) {
    try { await navigator.share({ files: [teilBild] }); } catch {} // abgebrochen: nichts tun
    return;
  }
  const a = document.createElement('a'); // Teilen geht hier nicht: Bild speichern
  a.href = URL.createObjectURL(teilBild); a.download = 'grimazo.png'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$('btn-bild').addEventListener('click', bildTeilen);
$('btn-rueck-bild').addEventListener('click', bildTeilen);

/** Countdown beim Wählen (die Zeit kommt vom Host als Rest in ms). */
let voteTick = 0;
function startVoteTick(st) {
  if (voteTick) { clearInterval(voteTick); voteTick = 0; }
  const on = st.kind === 'wer' && st.step === 'vote' && st.voteLeft > 0;
  state.voteEnd = on ? Date.now() + st.voteLeft : 0;
  const el = $('quiz-zeit');
  el.hidden = !on;
  if (!on) return;
  const tick = () => {
    const left = Math.max(0, Math.ceil((state.voteEnd - Date.now()) / 1000));
    el.textContent = String(left);
    el.classList.toggle('knapp', left <= 5);
    if (left <= 5 && left > 0 && el.dataset.last !== String(left)) { buzz(20); if (!tv()) sfx.tick(80); }
    el.dataset.last = String(left);
    if (left <= 0) { clearInterval(voteTick); voteTick = 0; }
  };
  tick();
  voteTick = setInterval(tick, 250);
}

// ---------- Der Falsche am Handy ----------

/** Countdown beim Abstimmen und Raten (Rest kommt vom Host). */
let falschTick = 0;
function startFalschTick(st) {
  if (falschTick) { clearInterval(falschTick); falschTick = 0; }
  const on = !!st && st.phase === 'falsch' && ['streit', 'vote', 'raten'].includes(st.step) && st.left > 0;
  state.falschEnd = on ? Date.now() + st.left : 0;
  const el = $('falsch-zeit');
  el.hidden = !on;
  if (!on) return;
  const tick = () => {
    const left = Math.max(0, Math.ceil((state.falschEnd - Date.now()) / 1000));
    el.textContent = left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : String(left);
    if (st.step === 'streit') { streitTipp(left); if (left === 15 && el.dataset.last !== '15' && !tv()) sfx.heart(true); }
    el.classList.toggle('knapp', left <= 5);
    if (left <= 5 && left > 0 && el.dataset.last !== String(left)) { buzz(20); if (!tv()) sfx.tick(80); }
    el.dataset.last = String(left);
    if (left <= 0) { clearInterval(falschTick); falschTick = 0; }
  };
  tick();
  falschTick = setInterval(tick, 250);
}

function sendFalsch(a, choice) {
  const st = state.stage;
  if (!st || st.phase !== 'falsch') return;
  if (!state.net || !state.net.send({ t: 'falsch', a, round: st.round, n: st.n, choice })) { $('falsch-msg').textContent = 'Gerade keine Verbindung. Gleich nochmal tippen.'; return; }
  state.falschPick = { key: st.round + ':' + st.n + ':' + st.step + (st.step === 'reden' ? ':' + st.dran : ''), choice };
  buzz(25);
  showFalsch();
}

// Geheimes Wort nur zeigen, solange der Finger drauf ist.
{
  const card = $('falsch-karte');
  const open = (e) => { e.preventDefault(); card.classList.add('offen'); buzz(15); };
  const close = () => {
    const war = card.classList.contains('offen'); card.classList.remove('offen');
    const st = state.stage;
    if (war && st && st.phase === 'falsch' && st.step === 'wort' && !st.fertig) sendFalsch('gesehen', 'ja'); // alle haben geschaut: es geht von selbst weiter
  };
  card.addEventListener('pointerdown', open);
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) card.addEventListener(ev, close);
  card.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** Name mit rundem Buchstaben. Kein Foto: Die Selfies gehen laut Einwilligung nur an den Laptop und an den einen Mitspieler. */
function namenKnopf(b, name) {
  const k = document.createElement('i'), n = document.createElement('span');
  k.textContent = (name[0] || '?').toUpperCase(); k.setAttribute('aria-hidden', 'true'); n.textContent = name;
  b.classList.add('mit-kopf'); b.append(k, n);
}

// ---------- Denken wir gleich?, Elfmeter, Bieten, Heiße Kartoffel am Handy ----------

const rundeSicht = rundeAnsicht({ kind: $('runde-kind'), box: $('runde-box'), msg: $('runde-msg') }, (m) => {
  const st = state.stage;
  if (st && state.net && state.net.send({ t: 'runde', round: st.round, n: st.n, ...m })) return true;
  $('runde-msg').textContent = 'Gerade keine Verbindung. Gleich nochmal tippen.'; return false;
}, () => tv());
function showRunde() { const st = state.stage; if (!st || st.phase !== 'runde') return; rundeSicht.male(st, state.name); if (state.screen !== 's-runde') show('s-runde'); keepAwake(); }

// ---------- Vorsätze-Raten am Handy ----------

let vorsatzTick = 0, ideeNr = Math.floor(Math.random() * IDEEN.length);
function sendVorsatz(m) {
  const st = state.stage;
  if (st && state.net && state.net.send({ t: 'vorsatz', round: st.round, n: st.n, ...m })) return true;
  $('vorsatz-msg').textContent = 'Gerade keine Verbindung. Gleich nochmal tippen.'; return false;
}
function showVorsatz() {
  const st = state.stage;
  if (!st || st.phase !== 'vorsatz') return;
  const key = st.round + ':' + st.step + ':' + st.n, neu = state.vorsatzShown !== key, r = st.result, wartet = st.missing.filter((n) => n !== state.name), knoepfe = st.options.join('|');
  if (neu) { state.vorsatzShown = key; state.zettel = []; state.vorsatzTipp = null; $('vorsatz-feld').value = ''; $('vorsatz-choices').replaceChildren(); $('vorsatz-ende').replaceChildren(); clearInterval(vorsatzTick); }
  const fertig = st.fertig || state.zettel.length >= st.zahl, schreibt = st.step === 'schreiben' && !fertig;
  $('vorsatz-kind').textContent = 'Vorsätze-Raten' + (['raten', 'zeigen'].includes(st.step) ? ` · Zettel ${st.n} von ${st.total}` : '');
  $('vorsatz-form').hidden = !schreibt; $('vorsatz-zeit').hidden = st.step !== 'raten';
  $('vorsatz-choices').hidden = st.step !== 'raten'; $('vorsatz-ende').hidden = st.step !== 'ende'; $('vorsatz-name').hidden = st.step !== 'zeigen';
  $('s-vorsatz').classList.toggle('zettel', ['raten', 'zeigen'].includes(st.step));
  const titel = $('vorsatz-titel'), msg = $('vorsatz-msg');
  if (st.step === 'schreiben') {
    titel.textContent = fertig ? 'Dein Zettel ist im Topf.' : state.zettel.length ? 'Und noch einer?' : 'Was willst du 2027 besser machen?';
    msg.textContent = fertig ? (wartet.length ? `Wir warten auf ${wartet.join(' & ')}.` : 'Gleich geht’s los.') : `Schreib so, dass sie dich nicht gleich erkennen. Der Letzte bekommt: ${r.strafe || st.strafe}`;
    $('btn-vorsatz-ok').textContent = st.zahl > 1 && !state.zettel.length ? 'Weiter' : 'In den Topf';
  } else if (st.step === 'raten') {
    const mine = state.vorsatzTipp || st.mine;
    titel.textContent = `„${st.text}“`;
    if (neu || state.vorsatzNamen !== knoepfe) {
      state.vorsatzNamen = knoepfe; $('vorsatz-choices').replaceChildren(); if (!st.options.includes(state.vorsatzTipp)) state.vorsatzTipp = null; clearInterval(vorsatzTick);
      for (const name of st.options) { const b = document.createElement('button'); b.type = 'button'; b.className = 'wahl-knopf'; b.dataset.name = name; namenKnopf(b, name); b.addEventListener('click', () => { if (sendVorsatz({ a: 'tipp', name })) { state.vorsatzTipp = name; buzz(25); showVorsatz(); } }); $('vorsatz-choices').appendChild(b); }
      const bis = Date.now() + st.left, el = $('vorsatz-zeit'), tick = () => { el.textContent = String(Math.max(0, Math.ceil((bis - Date.now()) / 1000))); if (bis <= Date.now()) clearInterval(vorsatzTick); };
      tick(); vorsatzTick = setInterval(tick, 250); buzz(60); if (!tv()) sfx.whoosh(); replay(titel, 'fx-rein');
    }
    for (const b of $('vorsatz-choices').children) b.setAttribute('aria-pressed', String(b.dataset.name === mine));
    // Auf jedem Handy steht genau dasselbe, sonst verrät ein Blick zur Seite den Schreiber.
    msg.textContent = mine ? `Getippt. ${st.got} von ${st.expected} sind fertig.` : 'Von wem ist das? Ist es deiner, bleib ernst und tipp irgendwen.';
  } else if (st.step === 'zeigen') {
    titel.textContent = `„${st.text}“`;
    if (neu) {
      const held = $('vorsatz-name'), fertigText = () => {
        if (state.vorsatzShown !== key) return;
        held.textContent = r.autor.toUpperCase(); held.classList.remove('spaeter');
        const ok = r.richtig.includes(state.name), getippt = r.falsch.some((x) => x.name === state.name);
        msg.textContent = st.meiner ? (r.falsch.length ? `${r.falsch.length} hast du getäuscht. Und, schaffst du das wirklich?` : 'Alle haben dich erkannt. Schaffst du das wirklich?') : ok ? 'Richtig! Ein Punkt für dich.' : getippt ? 'Daneben. Glaubt ihr, das klappt?' : 'Glaubt ihr, das klappt?';
        replay(held, 'fx-knall'); buzz(st.meiner ? [80, 60, 200] : ok ? [40, 40, 40] : 60); if (!tv()) { sfx.reveal(2); sfx.spiel('ooh', { delay: 0.45 }); nebel(1); } if (ok && fxOn()) confetti({ count: 40 });
      };
      held.textContent = r.autor.toUpperCase(); held.style.fontSize = Math.min(27, Math.max(11, 128 / Math.max(3, r.autor.length))) + 'vw'; held.classList.add('spaeter'); msg.textContent = 'Das ist von …';
      if (fxOn()) zettelLicht(st.text, tv()).then(() => { if (state.vorsatzShown !== key) return false; if (!tv()) sfx.schreiben(schreibDauer(4)); return lichterSchreiben(r.autor, 4); }).then(fertigText); else fertigText();
    }
  } else {
    titel.textContent = r.sieger.length ? (r.sieger.length > 1 ? (r.sieger.length > 2 ? `${r.sieger.length} von euch gewinnen!` : `${r.sieger.join(' & ')} gewinnen!`) : r.sieger[0] === state.name ? 'Du gewinnst!' : `${r.sieger[0]} gewinnt!`) : 'Alle gleich gut!';
    msg.textContent = r.letzte.length ? (r.letzte.length === 1 && r.letzte[0] === state.name ? 'Deine Strafe: ' : `Strafe für ${r.letzte.map((n) => (n === state.name ? 'dich' : n)).join(' & ')}: `) + r.strafe : 'Keiner bekommt eine Strafe.';
    if (neu) {
      for (const x of r.table) { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = x.name; b.textContent = String(x.points); li.append(a, b); li.classList.toggle('ich', x.name === state.name); $('vorsatz-ende').appendChild(li); }
      if (!tv()) { sfx.win(); sfx.spiel('jubel', { delay: 0.25, vol: 0.8 }); if (r.letzte.length) sfx.spiel('strafe', { delay: 2.2 }); } if (fxOn()) confetti({ count: 60 });
    }
  }
  if (state.screen !== 's-vorsatz') show('s-vorsatz');
  keepAwake();
}
$('btn-vorsatz-idee').addEventListener('click', () => { ideeNr = (ideeNr + 1) % IDEEN.length; $('vorsatz-feld').value = IDEEN[ideeNr]; buzz(15); });
$('vorsatz-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const st = state.stage, t = putzen($('vorsatz-feld').value);
  if (!st || st.step !== 'schreiben') return;
  if (t.length < 3) { $('vorsatz-msg').textContent = 'Schreib ein paar Wörter, oder tipp auf „Idee“.'; $('vorsatz-feld').focus(); return; }
  const alle = [...state.zettel, t];
  if (alle.length >= st.zahl && !sendVorsatz({ a: 'text', texte: alle })) return;
  state.zettel = alle; $('vorsatz-feld').value = ''; buzz(30); if (alle.length >= st.zahl) $('vorsatz-feld').blur(); showVorsatz();
});

// ---------- Wie war's? Kommt in der Lobby nach einem Spiel, ein Tipp genügt ----------

const gefragt = new Set(); // jedes Spiel nur einmal, sonst nervt es
function frageMeinung(mode) { if (gefragt.has(mode) || !MODE_LABELS[mode]) return; gefragt.add(mode); state.meinungFuer = mode; state.meinungWahl = null; renderMeinung(); }
function renderMeinung() {
  const an = !!(state.meinungFuer && state.joined && state.lobby && state.lobby.phase === 'lobby');
  $('meinung').hidden = !an;
  if (!an) return;
  $('meinung-titel').textContent = state.meinungWahl === null ? `Wie war „${MODE_LABELS[state.meinungFuer]}“?` : 'Was war gut, was nicht?';
  $('meinung-wahl').hidden = state.meinungWahl !== null; $('meinung-form').hidden = state.meinungWahl === null;
}
URTEILE.forEach((u, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'wahl-knopf'; b.textContent = u; b.addEventListener('click', () => { state.meinungWahl = i; buzz(20); renderMeinung(); }); $('meinung-wahl').appendChild(b); });
$('meinung-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!state.net || !state.net.send({ t: 'meinung', a: state.meinungWahl, mode: state.meinungFuer, text: $('meinung-text').value })) { banner('Gerade keine Verbindung. Gleich nochmal tippen.'); return; }
  $('meinung-text').value = ''; state.meinungFuer = null; renderMeinung(); banner('Danke!');
});
$('btn-meinung-weg').addEventListener('click', () => { state.meinungFuer = null; renderMeinung(); });
$('btn-meinungen').addEventListener('click', async () => {
  const l = state.meinungen || [], z = state.gespraeche || [], name = (m) => MODE_LABELS[m] || m;
  // Dieses Format liest rueckmeldungen_auswerten.py: Bei Änderungen dort mitziehen.
  const t = ['GRIMAZO, Rückmeldungen', ...l.map((m) => `${name(m.mode)}: ${URTEILE[m.a]}${m.text ? ' – ' + m.text : ''}`), ...(z.length ? ['', 'So lange habt ihr geredet:', ...z.map((x) => `${x.s} s | ${name(x.mode)} | ${x.q}`)] : [])].join('\n');
  try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); banner('Kopiert.'); } } catch { /* abgebrochen */ }
});

function falschChoices(list, label, mine, onPick, disabled = false, mitKopf = false) {
  const box = $('falsch-choices');
  box.hidden = false;
  box.textContent = '';
  list.forEach((choice, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wahl-knopf';
    const t = label(choice, i);
    if (Array.isArray(t)) { const x = document.createElement('b'); x.textContent = t[0]; const h = document.createElement('small'); h.textContent = t[1]; b.append(x, h); b.classList.add('paket-knopf'); }
    else if (mitKopf) namenKnopf(b, t);
    else b.textContent = t;
    b.setAttribute('aria-pressed', String(mine === choice || mine === i));
    b.disabled = disabled;
    b.addEventListener('click', () => onPick(choice, i));
    box.appendChild(b);
  });
}

function showFalsch() {
  const st = state.stage;
  if (!st || st.phase !== 'falsch') return;
  const key = st.round + ':' + st.n + ':' + st.step + (st.step === 'reden' ? ':' + st.dran : '');
  const fresh = state.falschShown !== key;
  state.falschShown = key;
  const pick = state.falschPick && state.falschPick.key === key ? state.falschPick.choice : null;
  const r = st.result;
  $('s-falsch').classList.toggle('zeigt', !['edition', 'wort', 'reden', 'streit', 'vote'].includes(st.step));
  $('falsch-kind').textContent = st.step === 'edition' ? 'Der Falsche · Thema wählen' : `Der Falsche · ${ohneBild(EDITION_NAMES[st.edition])} · Runde ${st.n} von ${st.total}`;
  const card = $('falsch-karte');
  card.hidden = !['wort', 'reden', 'streit', 'vote'].includes(st.step);
  card.classList.toggle('klein', st.step !== 'wort');
  $('falsch-reihum').hidden = $('btn-falsch-ok').hidden = !['reden', 'streit'].includes(st.step); // nach der Auflösung braucht keiner mehr sein Wort
  card.classList.toggle('falsch-ich', st.imposter);
  $('falsch-wort').textContent = st.imposter ? `DU BIST DER FALSCHE\nThema: ${EDITION_NAMES[st.edition] || ''}\nTu so, als ob du es weißt!` : st.word || '';
  $('falsch-choices').hidden = true;
  $('falsch-ende').hidden = st.step !== 'ende';
  if (st.step !== 'reveal') { $('falsch-pruefung').hidden = true; document.body.classList.remove('spannung'); }
  const msg = $('falsch-msg');
  if (st.step === 'edition') {
    $('falsch-titel').textContent = 'Welches Thema wollt ihr?';
    const mine = pick !== null ? pick : st.mine;
    falschChoices(st.options, (e) => [EDITION_NAMES[e], EDITION_HINTS[e]], mine, (e) => sendFalsch('edition', e));
    msg.textContent = `${st.got} von ${st.expected} haben gewählt.`;
  } else if (st.step === 'wort') {
    const me = st.order.indexOf(state.name), da = pick !== null || st.fertig;
    $('falsch-titel').textContent = da ? 'Gemerkt?' : 'Schau geheim dein Wort an.';
    msg.textContent = da ? `Gleich geht’s los, ${me === 0 ? 'du fängst' : (st.order[0] || 'einer') + ' fängt'} an. ${st.got} von ${st.expected} sind bereit.` : 'Danach sagt reihum jeder laut ein Wort, das dazu passt.';
    if (fresh) buzz(60); // für alle gleich: Das Vibrieren hört man
  } else if (st.step === 'reden') {
    const n = st.order.length || 1, name = st.order[st.dran % n], ich = name === state.name, runde = Math.floor(st.dran / n) + 1;
    $('falsch-titel').textContent = ich ? 'Du bist dran!' : `${name} ist dran.`;
    msg.textContent = ich ? (runde > 1 ? 'Sag ein neues Wort. Keins doppelt!' : 'Sag laut ein Wort, das dazu passt.') : 'Hör genau hin: Passt das Wort wirklich?';
    reihum(st.order, name, st.dran % n, `Wort ${runde} von ${st.runden}`);
    okKnopf('Gesagt', ich && pick === null, () => sendFalsch('gesagt', String(st.dran)));
    if (fresh && ich) { buzz([120, 60, 120]); replay($('falsch-titel'), 'fx-knall'); }
  } else if (st.step === 'streit') {
    const da = pick !== null || st.fertig;
    $('falsch-titel').textContent = 'Streitet! Wer blufft?';
    reihum([], '', 0, '');
    okKnopf(da ? 'Bereit' : 'Ich weiß, wer es ist', true, () => { if (!da) sendFalsch('bereit', 'ja'); }, da);
    msg.textContent = `${st.got} von ${st.expected} wollen abstimmen.`;
    if (fresh) { buzz([200, 80, 200]); replay($('falsch-titel'), 'fx-knall'); if (!tv()) sfx.whoosh(); streitTipp(Math.ceil(st.left / 1000)); }
  } else if (st.step === 'vote') {
    $('falsch-titel').textContent = 'Wer ist der Falsche?';
    const mine = pick !== null ? pick : st.mine;
    falschChoices(st.options, (n) => n, mine, (n) => sendFalsch('vote', n), false, true);
    msg.textContent = `${st.got} von ${st.expected} haben abgestimmt.`;
  } else if (st.step === 'reveal' && r) {
    $('falsch-titel').textContent = 'Wer war es?';
    msg.textContent = tv() ? 'Schaut auf den großen Bildschirm!' : '';
    if (fresh) {
      const da = () => state.falschShown === key;
      const aufloesen = () => {
        if (!da()) return;
        document.body.classList.remove('spannung');
        const ich = r.imposter === state.name, reingelegt = !r.caught && r.accused === state.name;
        $('falsch-titel').textContent = `${r.imposter} war der Falsche!`;
        replay($('falsch-titel'), 'fx-knall'); $('s-falsch').classList.toggle('getroffen', ich || reingelegt);
        const reihe = $('falsch-pruefung'); reihe.classList.remove('duell-zwei');
        for (const li of reihe.children) li.classList.toggle('war-es', li.dataset.name === r.imposter);
        buzz(ich || reingelegt ? [80, 60, 80, 60, 300] : r.caught ? [400] : [200, 80, 200]);
        if (!tv()) { sfx.reveal(2); sfx.spiel(r.caught ? 'jubel' : 'raunen', { delay: 0.4 }); nebel(1); }
        const von = ((r.counts || []).find((c) => c.name === r.imposter) || { by: [] }).by;
        msg.textContent = ich ? (r.caught ? 'Sie haben dich.' : 'Du kommst davon. Keiner war sich sicher.')
          : reingelegt ? 'Und alle dachten, du bist es.' : r.caught ? 'Erwischt! Jetzt hat er noch eine Chance.' : von.length ? `Nur ${von.join(' & ')} ${von.length > 1 ? 'hatten' : 'hatte'} recht.` : 'Und keiner hat’s gemerkt.';
      };
      buzz([100, 100, 100, 100, 100]);
      if (!fxOn()) setTimeout(aufloesen, 50);
      else if (tv()) setTimeout(aufloesen, pruefDauer(r.counts.length) + schreibDauer(4));
      else pruefenAmHandy(st, r, da, aufloesen);
    }
  } else if (st.step === 'raten' && r) {
    if (st.imposter) {
      $('falsch-titel').textContent = 'Erwischt! Letzte Chance: Welches Wort war es?';
      const mine = pick !== null ? pick : st.guess;
      falschChoices(st.guessOptions, (w) => w, mine, (w, i) => { if (st.guess === null && !(state.falschPick && state.falschPick.key === key)) sendFalsch('guess', i); }, st.guess !== null || pick !== null);
      msg.textContent = 'Richtig geraten: Du rettest dich. Falsch: Strafe!';
    } else {
      $('falsch-titel').textContent = `${r.imposter} rät jetzt das Wort …`;
      msg.textContent = 'Daumen drücken, dass er es nicht weiß!';
    }
    if (fresh && !tv()) sfx.heart(true);
  } else if (st.step === 'ende' && r && r.caught && fxOn() && state.wortDa !== key) { // erst steht sein Wort allein da, dann kommt die Wahrheit
    if (fresh) letztesWort(r.imposter, r.guessWord, tv()).then(() => { if (state.falschShown === key) { state.wortDa = key; state.falschShown = ''; showFalsch(); } });
  } else if (st.step === 'ende' && r) {
    if (!tv()) sfx.heart(false);
    $('falsch-titel').textContent = `Das Wort war: ${r.word || ''}`;
    if (fresh) {
      const box = $('falsch-ende');
      box.textContent = '';
      const mine = r.punished.find((x) => x.name === state.name);
      const h = document.createElement('h3');
      h.textContent = r.winner === 'crew' ? 'ERWISCHT!' : r.caught ? 'GERETTET!' : 'DER FALSCHE GEWINNT!';
      const p = document.createElement('p');
      p.textContent = mine ? `Deine Strafe: ${mine.strafe}` : 'Du kommst davon.';
      box.classList.toggle('sicher', !mine);
      box.append(h, p);
      replay(box, 'fx-knall');
      buzz(mine ? [300, 100, 300, 100, 500] : 60);
      if (!tv()) { sfx.reveal(2); sfx.spiel(r.winner === 'crew' ? 'jubel' : 'raunen', { delay: 0.35 }); if (mine) sfx.spiel('strafe', { delay: 1.2 }); }
    }
    const others = r.punished.filter((x) => x.name !== state.name).map((x) => x.name);
    msg.textContent = `${r.imposter} war der Falsche.` + (others.length ? ` Auch dran: ${others.join(', ')}.` : '')
      + (r.last && r.table.length ? ` Endstand: ${r.table.map((x) => `${x.name} ${x.points}`).join(', ')}.` : '');
  }
  if (state.screen !== 's-falsch') show('s-falsch');
  keepAwake();
}

/** Wer ist dran, wer war schon: die Reihe unter dem Titel. */
function reihum(order, dran, stelle, text) {
  const ol = $('falsch-reihum');
  if (!order.length) { ol.dataset.art = 'tipp'; return; }
  ol.dataset.art = 'reihe'; ol.setAttribute('aria-label', text);
  ol.replaceChildren(...order.map((name, i) => {
    const li = document.createElement('li'); namenKnopf(li, name);
    li.classList.toggle('dran', name === dran); li.classList.toggle('war', i < stelle);
    return li;
  }));
}
function okKnopf(label, zeigen, tun, ruhig = false) {
  const b = $('btn-falsch-ok');
  b.textContent = label; b.onclick = tun; b.style.visibility = zeigen ? '' : 'hidden'; b.classList.toggle('ruhig', ruhig); // Platz bleibt, nichts springt
}
/** Stoff zum Streiten: alle 20 Sekunden ein neuer Anstoß. */
const TIPPS = ['„Warum genau dieses Wort?“', 'Wer hat zu lange überlegt?', 'Wessen Wort passt zu allem?', '„Schwör, dass du es kennst!“', 'Wer ist auf einmal so still?', 'Wer hat nur nachgeredet?'];
let tippNr = -1;
function streitTipp(left) {
  const ol = $('falsch-reihum'), i = Math.floor(left / 20) % TIPPS.length;
  if (ol.dataset.art === 'tipp' && tippNr === i && ol.firstChild) return;
  tippNr = i; ol.dataset.art = 'tipp';
  const li = document.createElement('li'); li.textContent = TIPPS[i]; ol.replaceChildren(li);
}

/** So geht’s: kommt nur, wenn jemand in der Gruppe dieses Spiel noch nie erklärt bekommen hat. */
function showRegeln() {
  const st = state.stage;
  if (!st || st.phase !== 'regeln') return;
  const key = st.round + ':' + st.mode, neu = state.regelnShown !== key, da = st.mine || state.regelnOk === key;
  if (neu) {
    state.regelnShown = key;
    $('regeln-bild').src = `bilder/${st.mode}.png`;
    $('regeln-titel').textContent = MODE_LABELS[st.mode];
    $('regeln-liste').replaceChildren(...REGELN[st.mode].map((t, i) => {
      const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span');
      b.textContent = String(i + 1); s.textContent = t; li.style.setProperty('--i', String(i)); li.append(b, s); return li;
    }));
    if (!da && !tv()) sfx.whoosh();
  }
  const b = $('btn-gelesen');
  b.textContent = da ? 'Alles klar' : 'Verstanden'; b.disabled = da;
  $('regeln-msg').textContent = !da ? '' : !st.missing.filter((n) => n !== state.name).length ? 'Gleich geht’s los.' : `Wir warten auf ${st.missing.filter((n) => n !== state.name).join(' & ')}.`;
  if (state.screen !== 's-regeln') show('s-regeln');
  keepAwake();
}
$('btn-gelesen').addEventListener('click', () => {
  const st = state.stage;
  if (!st || st.phase !== 'regeln' || !state.net || !state.net.send({ t: 'gelesen' })) return;
  state.regelnOk = st.round + ':' + st.mode; buzz(25); showRegeln();
});

/** Ohne großen Bildschirm: Einer nach dem anderen wird freigesprochen, dann schreiben die Lichter den Namen. */
function pruefenAmHandy(st, r, da, fertig) {
  const alle = r.counts.map((c) => c.name); if (!alle.includes(r.imposter)) alle.push(r.imposter);
  const reihe = $('falsch-pruefung'), li = new Map(), n = alle.length, takt = pruefTakt(n);
  reihe.textContent = ''; reihe.hidden = false; document.body.classList.add('spannung');
  for (const name of alle) { const x = document.createElement('li'); x.dataset.name = name; namenKnopf(x, name); li.set(name, x); reihe.appendChild(x); }
  const rest = alle.filter((x) => x !== r.imposter).sort((x, y) => (x === r.accused) - (y === r.accused)); // der Beschuldigte so spät wie möglich
  sfx.heart(true, 1.05); reihe.classList.remove('duell-zwei');
  rest.slice(0, -1).forEach((name, i) => {
    setTimeout(() => { if (da()) { li.get(name).classList.add('prueft'); sfx.tick(60); $('falsch-titel').textContent = name === state.name ? 'Du?' : `${name}?`; } }, 700 + i * takt);
    setTimeout(() => { if (da()) { li.get(name).classList.replace('prueft', 'frei'); buzz(30); $('falsch-titel').textContent = 'War es nicht.'; } }, 700 + i * takt + takt * 0.62);
  });
  const zwei = [rest[rest.length - 1], r.imposter].filter(Boolean).sort((x, y) => x.localeCompare(y, 'de')); // nach dem Alphabet, damit die Reihenfolge nichts verrät
  setTimeout(() => { if (!da()) return; reihe.classList.add('duell-zwei'); zwei.forEach((x) => li.get(x).classList.add('zweifel')); $('falsch-titel').textContent = zwei.map((x) => (x === state.name ? 'Du' : x)).sort((x) => (x === 'Du' ? -1 : 0)).join(' oder ') + '?'; replay($('falsch-titel'), 'fx-knall'); sfx.spiel('stempel'); sfx.heart(true, 1.6); if (zwei.includes(state.name)) buzz([80, 120, 80, 120, 80, 120, 80, 120, 80]); }, duellStart(n));
  setTimeout(() => { if (da()) sfx.heart(false); }, duellStart(n) + DUELL_MS - 600);
  setTimeout(() => { if (!da()) return; $('falsch-titel').textContent = ''; li.forEach((x) => x.classList.remove('zweifel')); sfx.schreiben(schreibDauer(4)); lichterSchreiben(r.imposter, 4).then(fertig); }, pruefDauer(n));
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
  lichtFlug(letzterTipp(), [window.innerWidth / 2, -80]); // deine Stimme fliegt als Licht los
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
    if (st.step === 'choose' && !tv()) sfx.bass();
    if (st.step === 'countdown' && !tv() && calm()) phoneCountdown();
    if (st.step === 'reveal') {
      const me = st.pick === state.name;
      if (!tv()) sfx.boom();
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
  list.classList.toggle('ohne-sieger', !st.table.some((x) => x.points > 0));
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
  if (d.type === 'meinungen' && Array.isArray(d.liste)) { state.meinungen = d.liste.filter((m) => m && URTEILE[m.a]).slice(-80).map((m) => ({ a: m.a, mode: text(m.mode, 10), text: text(m.text, 200) })); state.gespraeche = (Array.isArray(d.gespraeche) ? d.gespraeche : []).slice(-120).map((x) => ({ s: int(x && x.s, 0, 600), mode: text(x && x.mode, 10), q: text(x && x.q, 200) })); $('btn-meinungen').hidden = !state.meinungen.length && !state.gespraeche.length; $('btn-meinungen').textContent = 'Rückmeldungen teilen' + (state.meinungen.length ? ` (${state.meinungen.length})` : ''); return; }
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

const MODE_LABELS = { karte: 'Mit Auftrag', frei: 'Frei', alle: 'Alle auf einen', wer: 'Wer von uns?', eo: 'Entweder-oder', falsch: 'Der Falsche', vorsatz: 'Vorsätze-Raten', jahr: 'Das war 2026', ...RUNDEN_NAMEN };
const gruppeVon = (m) => GRUPPEN.findIndex(([, l]) => l.includes(m));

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
  if (ps.length < min) return `Noch ${min - ps.length} Spieler nötig`;
  const noFace = ps.filter((p) => !p.ready).map((p) => cleanName(p.name));
  if (noFace.length) return `Selfie fehlt noch: ${noFace.join(', ')}.`;
  const off = ps.filter((p) => !p.online).map((p) => cleanName(p.name));
  if (off.length) return `Nicht verbunden: ${off.join(', ')}.`;
  return '';
}

/** Was man auf der Karte liest: ein Satz, der das ganze Spiel erklärt. */
const MODE_SATZ = {
  wer: 'Eine Frage. Jeder wählt geheim einen von euch. Wer die meisten Stimmen hat, kriegt die Strafe.',
  falsch: 'Alle sehen dasselbe Wort, nur einer sieht keins. Er blufft. Findet ihn!',
  vorsatz: 'Jeder schreibt geheim, was er 2027 besser machen will. Von wem ist welcher Zettel?',
  jahr: 'Wer hatte 2026 den peinlichsten Moment? Wer die meisten Stimmen hat, muss erzählen.',
  eo: 'Zwei Seiten, du musst dich entscheiden. Wer in der Minderheit ist, muss sich erklären.',
  karte: 'Du bekommst das Gesicht von einem Freund und einen Auftrag. Spiel ihn nach!',
  frei: 'Du bekommst das Gesicht von einem Freund und machst ihn nach. Wer kann es am besten?',
  gleich: 'Ein Bild, vier ähnliche Antworten. Tippt ihr alle dasselbe? Wenn nicht, wird gestritten.',
  gleichf: 'Messi oder Ronaldo? Tippt dasselbe wie die anderen, sonst wird gestritten.',
  elfer: 'Einer schießt, einer hält. Sag dem Tormann, wohin du schießt. Oder lüg ihn an.',
  bieten: '„Ich nenne 6 Brasilianer!“ Wer bietet mehr? Und wer muss es dann beweisen?',
  kartoffel: 'Romelu wer? Nachnamen sagen und weitergeben, bevor die Zeit aus ist.',
  alle: 'Alle spielen dieselbe Person. Danach kommt ihre Rache.',
};

/** Lobby ohne großen Bildschirm, zwei Schritte: erst Freunde reinholen, dann das Spiel aussuchen. */
function renderLobbyTools() {
  const lobby = state.lobby;
  const on = !!(state.joined && lobby && lobby.tv === false && lobby.phase === 'lobby');
  if (on && state.lobbySchritt === undefined) state.lobbySchritt = state.hosting ? 'holen' : 'wahl'; // wer beitritt, muss keinen einladen
  const holen = on && state.lobbySchritt === 'holen';
  $('s-wait').classList.toggle('nur-handys', on);
  $('raum-code').hidden = $('gast-box').hidden = !holen;
  $('lobby-steuer').hidden = !on || holen || !state.hasFace;
  // Der Code bleibt nach dem Weitertippen oben in der Ecke. Antippen zeigt QR-Code und Link wieder groß (Samet, 23.12.2026).
  const ecke = $('code-ecke'); ecke.hidden = !on || holen; ecke.previousElementSibling.hidden = !ecke.hidden && state.net && state.net.online;
  if (on && ecke.dataset.code !== state.code) { ecke.dataset.code = state.code; const b = document.createElement('b'); b.textContent = state.code; ecke.replaceChildren('Code ', b); ecke.setAttribute('aria-label', 'Raumcode ' + state.code.split('').join(' ') + ', Freunde einladen'); }
  if (!on) return;
  const n = Array.isArray(lobby.players) ? lobby.players.length : 0, min = Number.isInteger(lobby.min) ? lobby.min : 3;
  $('wait-title').textContent = holen ? (n < 2 ? 'Hol deine Freunde rein' : n < min ? `Noch ${min - n === 1 ? 'einer fehlt' : (min - n) + ' fehlen'}` : n < 8 ? "Kommt noch wer?" : "Alle drin!") : 'Was spielen wir?';
  $('raum-code').textContent = state.code;
  $('raum-code').setAttribute('aria-label', 'Raumcode ' + state.code.split('').join(' '));
  if (holen) drawPhoneQr(joinLink());
  $('btn-share').hidden = !navigator.share;
  const box = $('mode-chips');
  if (!box.children.length) baueKarten(box);
  if (state.baldBei !== lobby.mode) state.bald = null; // jemand hat ein echtes Spiel gewählt: Das gilt
  if (state.modusSoll && (state.modusSoll === lobby.mode || Date.now() > state.modusBis)) state.modusSoll = null; // bis der Raum umgestellt ist, bleibt die gewählte Karte stehen
  const zeigt = state.bald || state.modusSoll || lobby.mode;
  for (const b of box.children) b.setAttribute('aria-pressed', String(b.dataset.choice === zeigt));
  for (const p of $('mode-punkte').children) { p.classList.toggle('an', p.dataset.m === zeigt); p.hidden = gruppeVon(p.dataset.m) !== gruppeVon(zeigt); }
  [...$('mode-gruppen').children].forEach((g, i) => g.setAttribute('aria-pressed', String(i === gruppeVon(zeigt))));
  if (!$('lobby-steuer').hidden && box.dataset.zeigt !== zeigt && !kartenFinger) zeigeKarte(zeigt, box.dataset.zeigt ? 'smooth' : 'instant');
  const why = state.bald ? 'Daran bauen wir gerade.' : startWhy(lobby);
  $('start-why').textContent = why;
  $('btn-ctl-start').disabled = !!why;
  $('btn-ctl-start').textContent = state.bald ? 'Bald verfügbar' : why || 'Los geht’s';
}

let kartenFinger = false, kartenTimer = 0;
function zeigeKarte(mode, behavior) {
  const box = $('mode-chips'), b = [...box.children].find((x) => x.dataset.choice === mode);
  if (!b || !box.clientWidth) return;
  box.dataset.zeigt = mode;
  box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: fxOn() ? behavior : 'instant' });
}
/** Eine Karte ist gewählt: echtes Spiel für alle umstellen, „Bald“-Karte nur hier ansehen. */
function waehleKarte(val) {
  const echt = state.modusSoll || state.lobby.mode, vorher = state.bald || echt;
  state.bald = BALD[val] ? val : null; state.baldBei = state.lobby.mode;
  if (val !== vorher) buzz(15);
  if (!state.bald && echt !== val && sendCtl('mode', val)) { state.modusSoll = val; state.modusBis = Date.now() + 1500; setTimeout(renderLobbyTools, 1600); }
  renderLobbyTools();
}
function baueKarten(box) {
  for (const [name, spiele] of GRUPPEN) {
    const g = document.createElement('button'); g.type = 'button'; g.textContent = name;
    g.addEventListener('click', () => { kartenFinger = false; zeigeKarte(spiele[0], 'smooth'); waehleKarte(spiele[0]); });
    $('mode-gruppen').appendChild(g);
  }
  for (const val of GRUPPEN.flatMap(([, l]) => l)) {
    const label = BALD[val] ? BALD[val][0] : MODE_LABELS[val];
    const b = document.createElement('button'), im = document.createElement('img'), t = document.createElement('b'), h = document.createElement('span');
    b.type = 'button'; b.dataset.choice = val; b.className = 'spiel-karte';
    im.src = `bilder/${val}.png`; im.alt = ''; t.textContent = label; h.textContent = BALD[val] ? BALD[val][1] : MODE_SATZ[val];
    const f = document.createElement('i'); f.className = 'karten-bild'; f.append(im);
    b.append(f, t, h);
    if (BALD[val]) { const e = document.createElement('em'); e.textContent = 'Bald'; b.append(e); b.classList.add('bald'); }
    b.addEventListener('click', () => { kartenFinger = false; zeigeKarte(val, 'smooth'); waehleKarte(val); });
    const p = document.createElement('i'); p.dataset.m = val;
    box.appendChild(b); $('mode-punkte').appendChild(p);
  }
  // Wischen wählt aus: Die Karte, die in der Mitte liegen bleibt, ist das Spiel (auf allen Handys)
  const finger = () => { kartenFinger = true; };
  box.addEventListener('touchstart', finger, { passive: true }); box.addEventListener('wheel', finger, { passive: true });
  const ruht = () => {
    if (!kartenFinger) return;
    const m = box.scrollLeft + box.clientWidth / 2;
    const b = [...box.children].reduce((x, y) => (Math.abs(y.offsetLeft + y.offsetWidth / 2 - m) < Math.abs(x.offsetLeft + x.offsetWidth / 2 - m) ? y : x));
    kartenFinger = false; box.dataset.zeigt = b.dataset.choice;
    if (state.lobby) waehleKarte(b.dataset.choice);
  };
  box.addEventListener('scroll', () => { clearTimeout(kartenTimer); kartenTimer = setTimeout(ruht, 160); }, { passive: true });
}
$('btn-alle-spiele').addEventListener('click', () => zeigeUebersicht((id) => { if (!state.lobby || state.lobby.phase !== 'lobby') return; kartenFinger = false; zeigeKarte(id, 'smooth'); waehleKarte(id); }));
$('code-ecke').addEventListener('click', () => { state.lobbySchritt = 'holen'; renderWait(); });
$('btn-zur-wahl').addEventListener('click', () => { state.lobbySchritt = 'wahl'; renderWait(); });
$('wait-names').addEventListener('click', (e) => { if (e.target.closest('.weg') || !$('s-wait').classList.contains('nur-handys')) return; state.lobbySchritt = state.lobbySchritt === 'holen' ? 'wahl' : 'holen'; renderWait(); });

// Schutz vor Doppeltippen, je Knopf einzeln: Sonst ginge „Los geht’s“ gleich nach dem Wischen verloren. Spielwahl braucht keinen Schutz.
const ctlLock = {};
function sendCtl(a, v) {
  const now = Date.now();
  if ((a !== 'mode' && now < (ctlLock[a] || 0)) || !state.net || !state.net.online) return false;
  ctlLock[a] = now + 700;
  return state.net.send(v === undefined ? { t: 'ctl', a } : { t: 'ctl', a, v });
}

/** Diskussionszeit nach dem Auflösen: der Knopf unten zählt mit (die Zeit kommt vom Host als Rest in ms). */
let discussTick = 0;
function startDiscussTick(leftMs) {
  state.discussEnd = Date.now() + (leftMs || 0);
  if (discussTick) { clearInterval(discussTick); discussTick = 0; }
  if (!leftMs) return;
  discussTick = setInterval(() => {
    renderLeitung();
    if (Date.now() >= state.discussEnd) { clearInterval(discussTick); discussTick = 0; }
  }, 500);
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
  if (phase === 'frage' && st) {
    if (st.step === 'vote') return { label: 'Auflösen', a: 'quiz' };
    if (st.kind === 'paket') return { label: 'Erste Frage', a: 'quiz' };
    const next = st.last ? (st.rueck ? 'Rückblick' : 'Nochmal!') : 'Nächste Frage';
    if (st.step === 'strafe') return { label: next, a: 'quiz' };
    const left = Math.ceil((state.discussEnd - Date.now()) / 1000);
    const r = st.result;
    const toPenalty = st.kind === 'wer' && r && (r.accused.length || r.bets.some((b) => !b.ok) || r.cowards.length);
    return { label: (toPenalty ? (st.mode === 'jahr' && r.accused.length ? 'Erzählen' : 'Zur Strafe') : next) + (left > 0 ? ` (${left})` : ''), a: 'quiz' };
  }
  if (phase === 'regeln' && st) return { label: 'Los geht’s', a: 'regeln' };
  if (phase === 'falsch' && st) {
    const r = st.result;
    const label = { edition: 'Thema festlegen', wort: 'Los geht’s', reden: 'Überspringen', streit: 'Abstimmen!', vote: 'Auflösen', reveal: r && r.caught ? 'Letzte Chance' : 'Ergebnis', raten: 'Ergebnis', ende: r && r.last ? 'Rückblick' : 'Nächste Runde' }[st.step];
    return label ? { label, a: 'falsch' } : null;
  }
  if (phase === 'vorsatz' && st) return { label: { schreiben: 'Los geht’s', raten: 'Auflösen', zeigen: st.n >= st.total ? 'Ergebnis' : 'Nächster Zettel', ende: 'Nochmal!' }[st.step], a: 'vorsatz' };
  if (phase === 'runde' && st) { const t = rundeKnopf(st); return t ? { label: t, a: 'runde' } : null; }
  if (phase === 'rueckblick' && st) return { label: st.i >= st.karten.length ? 'Nochmal!' : 'Überspringen', a: 'rueck', small: st.i < st.karten.length };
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
  const spiel = (state.stage && state.stage.mode) || (lobby && lobby.mode); // Symbol und Name oben, in jedem Spiel gleich
  if (MODE_LABELS[spiel] && document.body.dataset.spiel !== spiel) { document.body.dataset.spiel = spiel; for (const z of document.querySelectorAll('.spiel-zeile')) z.textContent = MODE_LABELS[spiel]; }
  const on = !!(state.joined && lobby && lobby.tv === false && lobby.phase !== 'lobby');
  const bar = $('leitung');
  bar.hidden = !on;
  document.body.classList.toggle('mit-leitung', on);
  renderTakeover();
  if (!on) return;
  const item = leitungFor(state.stage, lobby);
  const main = $('ctl-main'), st = state.stage;
  main.classList.toggle('ruhig', !!(st && (st.phase === 'regeln' || ['vote', 'edition', 'wort', 'reden', 'streit', 'schreiben', 'raten', 'tippen', 'nochmal', 'halten'].includes(st.step)) && (st.step === 'reden' || st.got < st.expected)) || (item && item.a === 'premiere' && state.screen !== 's-sent')); // solange gewählt wird, drängt der Knopf nicht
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
    el.hidden = false; el.textContent = String(n); replay(el, 'fx-knall'); buzz(40); sfx.count(n);
  }, i * 800));
  countTimers.push(setTimeout(() => { el.hidden = true; }, 2400));
}

$('ctl-main').addEventListener('click', (e) => { const a = e.currentTarget.dataset.a, st = state.stage; if (st && st.phase === 'vorsatz' && st.step === 'schreiben' && st.got < st.expected && !confirm('Es schreiben noch nicht alle. Trotzdem weiter?')) return; if (a) sendCtl(a); });
$('ctl-lobby').addEventListener('click', () => { const st = state.stage, aus = st && (st.phase === 'final' || (st.phase === 'rueckblick' && st.i >= st.karten.length) || (['vorsatz', 'runde'].includes(st.phase) && st.step === 'ende')); if (aus || confirm('Zurück zur Lobby? Die Runde ist dann vorbei.')) sendCtl('lobby'); });
$('btn-ctl-start').addEventListener('click', () => sendCtl('start'));
$('btn-letin').addEventListener('click', () => { sendCtl('letin'); state.takeoverName = ''; renderTakeover(); });
$('btn-deny').addEventListener('click', () => { sendCtl('deny'); state.takeoverName = ''; renderTakeover(); });
$('btn-share').addEventListener('click', () => { navigator.share({ title: 'GRIMAZO', text: `Komm in meinen GRIMAZO-Raum: ${state.code}`, url: joinLink() }).catch(() => {}); });

// Töne am Handy erst nach dem ersten Tippen freischalten (Browser-Regel), dann vorladen.
document.addEventListener('pointerdown', () => { unlockAudio(); if (!tv()) preloadSounds(); }, { once: true });
document.addEventListener('pointerdown', weckeTon); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') weckeTon(); else sfx.stadion(0); });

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
  $('btn-join').disabled = false; // im HTML gesperrt, bis der Code da ist: sonst geht der erste Tipp ins Leere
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
