// Töne: kleine Klicks aus dem Browser (Web Audio), die großen Momente als MP3 aus sfx/
// (Pixabay-Lizenz, siehe sfx/LIZENZ.txt). Feedback 20.12.2026: dramatischer.
let ctx = null;
let muted = false;

const FILES = ['tick', 'impact', 'revenge', 'swoosh', 'win', 'drumroll', 'gasp', 'vineboom', 'riser', 'herz', 'hammer', 'schreiben', 'treffer', 'tief', 'tipp'];
const VOL = { tick: 0.9, impact: 1, revenge: 1, swoosh: 0.7, win: 0.9, drumroll: 0.8, gasp: 0.9, vineboom: 1, riser: 0.8, herz: 0.75, hammer: 1, schreiben: 0.95, treffer: 0.9, tief: 0.95, tipp: 0.55 };
const pool = {};
function audioFor(name) {
  if (typeof Audio === 'undefined') return null;
  let list = pool[name];
  if (!list) { const a = new Audio(new URL('../sfx/' + name + '.mp3', import.meta.url).href); a.preload = 'auto'; list = pool[name] = [a]; }
  let a = list.find((x) => x.paused || x.ended);
  if (!a) { if (list.length >= 3) a = list[0]; else { a = list[0].cloneNode(); list.push(a); } }
  return a;
}
/** Spielt eine Ton-Datei. delay in Sekunden. */
function file(name, { vol = 1, delay = 0 } = {}) {
  if (muted || !FILES.includes(name)) return;
  const go = () => {
    if (muted) return;
    const a = audioFor(name);
    if (!a) return;
    a.volume = Math.min(1, (VOL[name] || 1) * vol);
    try { a.currentTime = 0; } catch {}
    const p = a.play(); if (p && p.catch) p.catch(() => {});
  };
  if (delay > 0) setTimeout(go, delay * 1000); else go();
}
/** Lädt die Dateien vor, damit der erste große Moment nicht hängt. */
export function preloadSounds() { for (const n of FILES) audioFor(n); }

/** Muss einmal nach einem Klick laufen, sonst bleibt der Browser stumm. */
export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { ctx = null; }
}

export function setMuted(on) { muted = !!on; if (muted) stopHeart(); }

// Herzschlag als Schleife: läuft beim Wählen, bis er gestoppt wird.
let heart = null;
function startHeart(fast = false) {
  if (muted || typeof Audio === 'undefined') return;
  if (!heart) { heart = new Audio(new URL('../sfx/herz.mp3', import.meta.url).href); heart.loop = true; heart.preload = 'auto'; }
  heart.volume = VOL.herz;
  heart.playbackRate = fast ? 1.35 : 1;
  if (heart.paused) { try { heart.currentTime = 0; } catch {} const p = heart.play(); if (p && p.catch) p.catch(() => {}); }
}
function stopHeart() { if (heart && !heart.paused) heart.pause(); }

function tone(freq, start, dur, { type = 'sine', gain = 0.18, slideTo = null } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

export const sfx = {
  join() { tone(420, 0, 0.12, { type: 'triangle', slideTo: 760 }); },
  ready() { tone(660, 0, 0.1, { type: 'triangle' }); tone(990, 0.09, 0.18, { type: 'triangle' }); },
  leave() { tone(380, 0, 0.2, { type: 'triangle', slideTo: 190 }); },
  click() { file('tipp'); },
  /** Herzschlag, bis es feststeht, dann kurz Stille vor dem Schlag. */
  spannung(ms = 2500) { if (muted) return; startHeart(true); setTimeout(stopHeart, Math.max(0, ms - 180)); },
  result() {
    for (let i = 0; i < 6; i++) tone(180 + i * 40, i * 0.06, 0.07, { type: 'square', gain: 0.06 });
    tone(880, 0.4, 0.35, { type: 'triangle', gain: 0.2 });
  },
  win() { file('win'); },
  /** Ein Tick beim Hochzählen. Die Tonhöhe steigt mit der Zahl (0..100). */
  tick(v = 50) { tone(260 + v * 6, 0, 0.035, { type: 'square', gain: 0.045 }); },
  /** Countdown vor dem Clip: 3, 2, 1. */
  count(n = 1) { file(n <= 1 ? 'impact' : 'tick'); },
  /** Jemand schickt eine Reaktion. */
  pop() { tone(700 + Math.random() * 500, 0, 0.07, { type: 'sine', gain: 0.07, slideTo: 1500 }); },
  /** Das Ergebnis steht. stark: 0 = mau, 1 = gut, 2 = Volltreffer. */
  reveal(stark = 1) {
    if (stark <= 0) { tone(330, 0, 0.22, { type: 'triangle', slideTo: 247 }); tone(247, 0.2, 0.4, { type: 'triangle', slideTo: 175, gain: 0.16 }); return; }
    if (stark === 1) { file('impact', { vol: 0.8 }); return; }
    file('treffer'); file('tief');
  },
  /** Spannung vor dem Auflösen. */
  drumroll() { file('drumroll'); },
  /** Herzschlag an (fast = schneller, z. B. in den letzten Sekunden) oder aus. */
  heart(on = true, fast = false) { if (on) startHeart(fast); else stopHeart(); },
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
  shuffle() {
    for (let i = 0; i < 14; i++) tone(300 + Math.random() * 700, i * 0.13, 0.09, { type: 'square', gain: 0.06 });
    tone(520, 1.9, 0.12, { type: 'triangle' });
    tone(780, 2.02, 0.12, { type: 'triangle' });
    tone(1040, 2.14, 0.4, { type: 'triangle', gain: 0.22 });
  },
};
