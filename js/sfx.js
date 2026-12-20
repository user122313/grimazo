// Kleine Töne aus dem Browser selbst (Web Audio). Keine Sound-Dateien nötig.
let ctx = null;
let muted = false;

/** Muss einmal nach einem Klick laufen, sonst bleibt der Browser stumm. */
export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { ctx = null; }
}

export function setMuted(on) { muted = !!on; }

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
  click() { tone(520, 0, 0.05, { type: 'square', gain: 0.07 }); },
  result() {
    for (let i = 0; i < 6; i++) tone(180 + i * 40, i * 0.06, 0.07, { type: 'square', gain: 0.06 });
    tone(880, 0.4, 0.35, { type: 'triangle', gain: 0.2 });
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.2, { type: 'triangle', gain: 0.2 }));
    tone(1319, 0.6, 0.6, { type: 'triangle', gain: 0.22 });
  },
  /** Ein Tick beim Hochzählen. Die Tonhöhe steigt mit der Zahl (0..100). */
  tick(v = 50) { tone(260 + v * 6, 0, 0.035, { type: 'square', gain: 0.045 }); },
  /** Countdown vor dem Clip: 3, 2, 1. */
  count(n = 1) { tone(n <= 1 ? 880 : 520, 0, 0.12, { type: 'triangle', gain: 0.16 }); },
  /** Jemand schickt eine Reaktion. */
  pop() { tone(700 + Math.random() * 500, 0, 0.07, { type: 'sine', gain: 0.07, slideTo: 1500 }); },
  /** Das Ergebnis steht. stark: 0 = mau, 1 = gut, 2 = Volltreffer. */
  reveal(stark = 1) {
    if (stark <= 0) { tone(330, 0, 0.22, { type: 'triangle', slideTo: 247 }); tone(247, 0.2, 0.4, { type: 'triangle', slideTo: 175, gain: 0.16 }); return; }
    tone(660, 0, 0.12, { type: 'triangle', gain: 0.2 });
    tone(880, 0.1, stark > 1 ? 0.14 : 0.35, { type: 'triangle', gain: 0.2 });
    if (stark > 1) { tone(1109, 0.22, 0.14, { type: 'triangle', gain: 0.2 }); tone(1319, 0.34, 0.55, { type: 'triangle', gain: 0.22 }); }
  },
  /** Der Vorhang fährt zu: Wechsel in die nächste Phase. */
  curtain() { tone(200, 0, 0.3, { type: 'sawtooth', gain: 0.04, slideTo: 620 }); tone(392, 0.32, 0.1, { type: 'triangle', gain: 0.14 }); tone(587, 0.42, 0.16, { type: 'triangle', gain: 0.16 }); },
  /** Ein Platz fährt aufs Podest. platz: 3, 2 oder 1 (je besser, desto höher der Ton). */
  step(platz = 3) { const f = platz <= 1 ? 660 : platz === 2 ? 495 : 392; tone(f * 0.5, 0, 0.5, { type: 'triangle', gain: 0.16, slideTo: f }); tone(f, 0.45, 0.16, { type: 'triangle', gain: 0.18 }); },
  /** Vorhang auf: die Premiere beginnt. */
  whoosh() { tone(160, 0, 0.45, { type: 'sawtooth', gain: 0.05, slideTo: 900 }); tone(784, 0.4, 0.3, { type: 'triangle', gain: 0.18 }); },
  /** Tiefer Bass-Schlag: Die Rache beginnt. */
  bass() { tone(110, 0, 0.9, { type: 'sine', gain: 0.5, slideTo: 38 }); tone(55, 0, 1.1, { type: 'triangle', gain: 0.35, slideTo: 30 }); tone(1800, 0, 0.05, { type: 'square', gain: 0.05, slideTo: 200 }); },
  /** Knall bei der Enthüllung des nächsten Opfers. */
  boom() { tone(90, 0, 0.7, { type: 'sine', gain: 0.5, slideTo: 35 }); tone(392, 0.05, 0.18, { type: 'sawtooth', gain: 0.08 }); [523, 622, 784].forEach((f, i) => tone(f, 0.15 + i * 0.1, 0.3, { type: 'triangle', gain: 0.18 })); },
  shuffle() {
    for (let i = 0; i < 14; i++) tone(300 + Math.random() * 700, i * 0.13, 0.09, { type: 'square', gain: 0.06 });
    tone(520, 1.9, 0.12, { type: 'triangle' });
    tone(780, 2.02, 0.12, { type: 'triangle' });
    tone(1040, 2.14, 0.4, { type: 'triangle', gain: 0.22 });
  },
};
