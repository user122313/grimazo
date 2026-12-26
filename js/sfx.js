// Töne: alles aufgenommene Klänge aus sfx/ (Lizenzen: sfx/LIZENZ.txt), keine Piepser mehr (Samet, 23.12.2026).
// Sie laufen über Web Audio: nur so stimmen am iPhone Lautstärke und Zeitpunkt. Ist eine Datei noch nicht geladen, spielt sie ein normales Audio-Element.
let ctx = null, haupt = null;
let muted = false;

const VOL = { tick: 0.9, impact: 1, revenge: 1, swoosh: 0.7, win: 0.9, drumroll: 0.8, gasp: 0.9, vineboom: 1, riser: 0.8, herz: 0.9, hammer: 1, schreiben: 0.95, treffer: 0.9, tief: 0.95, tipp: 0.55,
  jubel: 0.9, raunen: 0.9, ooh: 0.85, lachen: 0.75, buh: 0.7, schuss: 1, pfiff: 0.7, fang: 1, netz: 0.9, stempel: 0.9, ehrlich: 0.9, anlauf: 1, auf: 0.9, verlust: 0.9, rein: 0.7, bereit: 0.8, raus: 0.7, mau: 0.9, strafe: 1, hoch: 0.5, fanfare: 0.95, stadion: 1 };
const FILES = Object.keys(VOL);
const pool = {}, puffer = {};
const adresse = (name) => new URL('../sfx/' + name + '.mp3', import.meta.url).href;
function audioFor(name) {
  if (typeof Audio === 'undefined') return null;
  let list = pool[name];
  if (!list) { const a = new Audio(adresse(name)); a.preload = 'auto'; list = pool[name] = [a]; }
  let a = list.find((x) => x.paused || x.ended);
  if (!a) { if (list.length >= 3) a = list[0]; else { a = list[0].cloneNode(); list.push(a); } }
  return a;
}
/** Holt eine Datei einmal in den Speicher. */
function hol(name) {
  if (!ctx || puffer[name] || typeof fetch === 'undefined') return;
  puffer[name] = 'lädt';
  fetch(adresse(name)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => new Promise((ja, nein) => ctx.decodeAudioData(b, ja, nein)))
    .then((x) => { puffer[name] = x; if (name === 'stadion' && stadZiel) stadionAuf(...stadZiel); }).catch(() => { delete puffer[name]; });
}
/** Manche Dateien haben bis zu 0,25 s Stille vorne (gemessen 25.12.2026). Die wird übersprungen, sonst kommt der Ton zu spät. */
const vorne = {}; function stille(name) {
  if (vorne[name] === undefined) { const d = puffer[name].getChannelData(0); let m = 0, i = 0; for (let k = 0; k < d.length; k++) m = Math.max(m, Math.abs(d[k])); while (i < d.length && Math.abs(d[i]) < m * 0.04) i++; vorne[name] = Math.max(0, i / puffer[name].sampleRate - 0.003); }
  return vorne[name];
}
const da = (name) => ctx && ctx.state === 'running' && puffer[name] && puffer[name] !== 'lädt';
/** Spielt eine Ton-Datei. delay in Sekunden, tempo macht sie schneller und höher. */
function file(name, { vol = 1, delay = 0, tempo = 1 } = {}) {
  if (muted || !FILES.includes(name)) return;
  const go = () => {
    if (muted) return;
    if (da(name)) {
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = puffer[name]; s.playbackRate.value = tempo; g.gain.value = (VOL[name] || 1) * vol; s.connect(g).connect(haupt); s.start(0, stille(name)); return;
    }
    hol(name);
    const a = audioFor(name);
    if (!a) return;
    a.volume = Math.min(1, (VOL[name] || 1) * vol * 0.72); a.playbackRate = tempo;
    try { a.currentTime = 0; } catch {}
    const p = a.play(); if (p && p.catch) p.catch(() => {});
  };
  if (delay > 0) setTimeout(go, delay * 1000); else go();
}
/** Lädt die Dateien vor, damit der erste große Moment nicht hängt. */
export function preloadSounds() { unlockAudio(); for (const n of FILES) if (ctx) hol(n); else audioFor(n); }

/** Muss einmal nach einem Klick laufen, sonst bleibt der Browser stumm. */
export function unlockAudio() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const k = ctx.createDynamicsCompressor(); k.threshold.value = -8; k.ratio.value = 6; // mehrere Klänge zusammen übersteuern nicht
      haupt = ctx.createGain(); haupt.gain.value = 0.72; haupt.connect(k).connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume();
  } catch { ctx = null; }
}

/** Nach Sperrbildschirm, Anruf oder Kamera hält das iPhone den Ton an: beim nächsten Tippen oder Zurückkommen weckt ihn das wieder. */
export function weckeTon() { if (ctx && ctx.state !== 'running') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch {} } }

export function setMuted(on) { muted = !!on; if (muted) { stopHeart(); stadionAuf(0); } }

// Herzschlag als Schleife: läuft, bis er gestoppt wird. Ein neues Tempo ändert ihn, ohne neu anzufangen.
let heart = null, herz = null;
function startHeart(tempo = 1) {
  if (muted) return;
  if (herz) { herz.s.playbackRate.setTargetAtTime(tempo, ctx.currentTime, 0.2); return; }
  if (da('herz')) {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = puffer.herz; s.loop = true; s.playbackRate.value = tempo; g.gain.value = VOL.herz; s.connect(g).connect(haupt); s.start(); herz = { s, g };
    if (heart && !heart.paused) heart.pause();
    return;
  }
  hol('herz');
  if (typeof Audio === 'undefined') return;
  if (!heart) { heart = new Audio(adresse('herz')); heart.loop = true; heart.preload = 'auto'; }
  heart.volume = VOL.herz * 0.72;
  heart.playbackRate = tempo;
  if (heart.paused) { try { heart.currentTime = 0; } catch {} const p = heart.play(); if (p && p.catch) p.catch(() => {}); }
}
function stopHeart() {
  if (heart && !heart.paused) heart.pause();
  if (herz) { const { s, g } = herz; herz = null; g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); s.stop(ctx.currentTime + 0.3); }
}

// Stadion: Menschen im Hintergrund, die leiser und dumpfer werden, wenn es ernst wird.
let stad = null, stadZiel = null;
function stadionAuf(v, hell = true, zeit = 0.6) {
  stadZiel = v > 0 && !muted ? [v, hell, zeit] : null;
  if (!stad) {
    if (!stadZiel) return;
    if (!da('stadion')) { hol('stadion'); return; }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = puffer.stadion; s.loop = true; f.type = 'lowpass'; f.frequency.value = 9000; g.gain.value = 0;
    s.connect(f).connect(g).connect(haupt); s.start(); stad = { s, f, g };
  }
  const t = ctx.currentTime; stad.g.gain.cancelScheduledValues(t); stad.g.gain.setTargetAtTime(stadZiel ? v : 0, t, zeit / 3); stad.f.frequency.setTargetAtTime(hell ? 9000 : 350, t, zeit / 3);
  if (!stadZiel) { stad.s.stop(t + zeit + 0.6); stad = null; }
}

export const sfx = {
  join() { file('rein'); },
  ready() { file('bereit'); },
  leave() { file('raus'); },
  click() { file('tipp'); },
  /** Herzschlag, bis es feststeht, dann kurz Stille vor dem Schlag. */
  spannung(ms = 2500, tempo = 1.35) { if (muted) return; startHeart(tempo); setTimeout(stopHeart, Math.max(0, ms - 180)); },
  result() { for (let i = 0; i < 6; i++) file('hoch', { delay: i * 0.07, tempo: 1 + i * 0.1 }); file('impact', { delay: 0.45, vol: 0.8 }); },
  win() { file('win'); file('fanfare', { vol: 0.8 }); },
  /** Ein Tick beim Hochzählen. Die Tonhöhe steigt mit der Zahl (0..100). */
  tick(v = 50) { file('hoch', { tempo: 0.8 + v / 110 }); },
  /** Countdown vor dem Clip: 3, 2, 1. */
  count(n = 1) { file(n <= 1 ? 'impact' : 'tick'); },
  /** Jemand schickt eine Reaktion. */
  pop() { file('hoch', { tempo: 1.3 + Math.random() * 0.5, vol: 0.8 }); },
  /** Das Ergebnis steht. stark: 0 = mau, 1 = gut, 2 = Volltreffer. */
  reveal(stark = 1) {
    if (stark <= 0) { file('mau'); return; }
    if (stark === 1) { file('impact', { vol: 0.8 }); return; }
    file('treffer'); file('tief');
  },
  /** Spannung vor dem Auflösen. */
  drumroll() { file('drumroll'); },
  /** Herzschlag an (fast = schneller, z. B. in den letzten Sekunden) oder aus. */
  heart(on = true, fast = false) { if (on) startHeart(typeof fast === 'number' ? fast : fast ? 1.35 : 1); else stopHeart(); },
  /** Schlag beim Aufdecken in „Der Falsche“. */
  hammer() { file('hammer'); file('impact', { vol: 0.7, delay: 0.05 }); },
  /** Die Lichter schreiben einen Namen, wie im Video. ms: so lange dauert es, bis er dasteht (Schlag im Ton bei 1,65 s). */
  schreiben(ms = 1650) { file('schreiben', { delay: Math.max(0, ms - 1650) / 1000 }); },
  /** Der Vorhang fährt zu: Wechsel in die nächste Phase. */
  curtain() { file('swoosh'); },
  /** Ein Platz fährt aufs Podest. platz: 3, 2 oder 1 (je besser, desto höher der Ton). */
  step(platz = 3) { file(platz <= 1 ? 'impact' : 'tick', { vol: platz <= 1 ? 1 : 0.75 }); },
  /** Vorhang auf: die Premiere beginnt. */
  whoosh() { file('swoosh'); },
  /** Tiefer Bass-Schlag: Die Rache beginnt. */
  bass() { file('revenge'); },
  /** Knall bei der Enthüllung des nächsten Opfers. */
  boom() { file('vineboom'); file('gasp', { delay: 0.5 }); },
  shuffle() { for (let i = 0; i < 14; i++) file('hoch', { delay: i * 0.13, tempo: 0.8 + Math.random() * 0.9 }); file('auf', { delay: 1.95 }); },
  /** Ein einzelner Klang mit Namen, für die eigenen Momente der Spiele. */
  spiel(name, wie) { file(name, wie); },
  /** Menschen im Stadion: v 0..1, hell = false klingt dumpf und weit weg, 0 = aus. */
  stadion(v, hell = true, zeit = 0.6) { stadionAuf(v, hell, zeit); },
};
