// Effekte: Konfetti, fliegende Reaktionen, hochzählende Zahlen, Countdown.
// Alles hier ist nur Anzeige. Der Spielstand ändert sich dadurch nie, und ohne Effekte läuft das Spiel genauso.
// Wer im Gerät „Bewegung reduzieren“ eingestellt hat oder die Effekte am Host ausschaltet, bekommt ruhige Bilder.

import { THEMES } from './game.js';

const COLORS = ['#ff2f74', '#ff8fb3', '#8a3dff', '#b58cff', '#fff6e5']; // GRIMAZO: Pink, Lila, Creme (Samet, 22.12.2026)
const MAX_PARTS = 420;
const MAX_FLOATERS = 36;

let enabled = true;
export function setFx(on) {
  enabled = !!on;
  document.documentElement.classList.toggle('fx-aus', !enabled); // beruhigt auch die CSS-Animationen (siehe style.css)
  if (!enabled) clearConfetti();
}
export function fxOn() {
  return enabled && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

// ---------- Konfetti (eine Zeichenfläche über der ganzen Seite) ----------

let canvas = null, ctx = null, parts = [], raf = 0, last = 0, rainTimer = 0;

function ensureCanvas() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.className = 'fx-konfetti';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  ctx = canvas.getContext('2d');
  resize();
  window.addEventListener('resize', resize);
}

function resize() {
  if (!canvas) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}

function loop(now) {
  raf = 0;
  if (!canvas) return;
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  const g = H * 1.5; // Schwerkraft hängt an der Bildhöhe, damit es am Handy und am TV gleich aussieht
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.vy += g * dt;
    p.vx *= 1 - 1.4 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    p.life -= dt;
    if (p.life <= 0 || p.y > H + 40) { parts.splice(i, 1); continue; }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.fillStyle = p.color;
    // Das Schrumpfen in der Breite sieht aus, als würde sich der Schnipsel drehen
    ctx.beginPath(); ctx.arc(0, 0, p.w * 0.45, 0, 6.29); ctx.fill(); // runde Lichtpunkte statt Papierschnipsel
    ctx.restore();
  }
  if (parts.length) raf = requestAnimationFrame(loop);
  else ctx.clearRect(0, 0, W, H);
}

/**
 * Ein Stoß Konfetti. x und y sind 0..1 (Anteil der Seite), power macht ihn kräftiger.
 * from: 'punkt' (schießt nach oben auseinander) oder 'oben' (rieselt herunter).
 */
export function confetti({ count = 70, x = 0.5, y = 0.4, power = 1, from = 'punkt' } = {}) {
  if (!fxOn()) return;
  ensureCanvas();
  const W = canvas.width, H = canvas.height;
  const size = Math.max(6, Math.min(W, H) * 0.012);
  const n = Math.min(count, MAX_PARTS - parts.length);
  for (let i = 0; i < n; i++) {
    const rain = from === 'oben';
    const angle = rain ? Math.PI / 2 + (Math.random() - 0.5) * 0.9 : -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const speed = (rain ? 0.15 + Math.random() * 0.25 : 0.55 + Math.random() * 0.75) * H * power;
    parts.push({
      x: rain ? Math.random() * W : x * W + (Math.random() - 0.5) * size * 4,
      y: rain ? -20 - Math.random() * H * 0.2 : y * H,
      vx: Math.cos(angle) * speed * (rain ? 0.4 : 0.75),
      vy: Math.sin(angle) * speed,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12,
      w: size * (0.7 + Math.random() * 0.9), h: size * (0.4 + Math.random() * 0.5),
      color: COLORS[(Math.random() * COLORS.length) | 0],
      life: 2.2 + Math.random() * 1.6,
    });
  }
  if (!raf && parts.length) { last = performance.now(); raf = requestAnimationFrame(loop); }
}

/** Konfetti-Regen von oben für ein paar Sekunden (Finale). */
export function confettiRain(ms = 3600) {
  clearInterval(rainTimer);
  if (!fxOn()) return;
  const end = performance.now() + ms;
  confetti({ count: 60, from: 'oben' });
  rainTimer = setInterval(() => {
    if (performance.now() > end || !fxOn()) { clearInterval(rainTimer); return; }
    confetti({ count: 26, from: 'oben' });
  }, 260);
}

export function clearConfetti() {
  clearInterval(rainTimer);
  parts = [];
  if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
}

// ---------- Kleine Helfer für CSS-Animationen ----------

/** Startet eine CSS-Animation neu, indem die Klasse kurz weg- und wieder drankommt. */
export function replay(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/** Kurzer Ruck (für große Momente). Die Klasse räumt sich selbst weg, damit nichts schief stehen bleibt. */
export function shake(el) {
  if (!el || !fxOn()) return;
  replay(el, 'fx-ruck');
  setTimeout(() => el.classList.remove('fx-ruck'), 600);
}

/** Lässt ein Emoji in einer Ebene nach oben steigen. name ist optional (wer reagiert hat). */
export function floatEmoji(layer, emoji, { name = '', color = '' } = {}) {
  if (!layer || !enabled) return;
  while (layer.children.length >= MAX_FLOATERS) layer.firstChild.remove();
  const el = document.createElement('div');
  el.className = 'fx-emoji';
  const face = document.createElement('span');
  face.textContent = emoji;
  el.appendChild(face);
  if (name) {
    const tag = document.createElement('small');
    tag.textContent = name;
    if (color) tag.style.setProperty('--c', color);
    el.appendChild(tag);
  }
  el.style.setProperty('--x', (10 + Math.random() * 80).toFixed(1) + '%');
  el.style.setProperty('--dx', Math.round((Math.random() - 0.5) * layer.clientWidth * 0.28) + 'px');
  el.style.setProperty('--rot', ((Math.random() - 0.5) * 40).toFixed(0) + 'deg');
  el.style.setProperty('--h', Math.round(layer.clientHeight * (0.55 + Math.random() * 0.3)) + 'px');
  if (!fxOn()) el.classList.add('ruhig');
  layer.appendChild(el);
  setTimeout(() => el.remove(), fxOn() ? 2600 : 1400);
}

/**
 * Zählt eine Zahl hoch (z. B. 0 % → 83 %). onStep(wert) kommt bei jeder neuen ganzen Zahl.
 * Gibt ein Promise zurück, das fertig ist, wenn die Endzahl steht. alive() === false bricht ab.
 */
export function countUp(el, to, { ms = 1400, suffix = '', onStep = null, alive = () => true } = {}) {
  return new Promise((resolve) => {
    if (!el) return resolve();
    if (!fxOn() || to <= 0) { el.textContent = to + suffix; return resolve(); }
    const t0 = performance.now();
    let shown = -1, done = false;
    const finish = () => { if (done) return; done = true; if (alive()) el.textContent = to + suffix; resolve(); };
    const step = (now) => {
      if (done) return;
      if (!alive()) { done = true; return resolve(); }
      const k = Math.min(1, (now - t0) / ms);
      const eased = 1 - Math.pow(1 - k, 3); // schnell los, langsam ins Ziel
      const v = Math.round(to * eased);
      if (v !== shown) { shown = v; el.textContent = v + suffix; if (onStep) onStep(v); }
      if (k < 1) requestAnimationFrame(step); else finish();
    };
    requestAnimationFrame(step);
    // Liegt die Seite im Hintergrund, malt der Browser nicht. Dann steht die Endzahl trotzdem pünktlich da.
    setTimeout(finish, ms + 400);
  });
}

/**
 * Zeigt 3, 2, 1 groß in einem Element. Gibt ein Promise zurück, das danach fertig ist.
 * Ohne Effekte ist es sofort fertig. alive() === false bricht ab (z. B. wenn schon der nächste Clip dran ist).
 */
export function countdown(el, { from = 3, stepMs = 560, onStep = null, alive = () => true } = {}) {
  return new Promise((resolve) => {
    if (!el || !fxOn()) { if (el) el.hidden = true; return resolve(); }
    let n = from;
    el.hidden = false;
    const tick = () => {
      if (!alive()) { el.hidden = true; return resolve(); }
      if (n <= 0) { el.hidden = true; return resolve(); }
      el.textContent = String(n);
      replay(el, 'fx-zahl');
      if (onStep) onStep(n);
      n -= 1;
      setTimeout(tick, stepMs);
    };
    tick();
  });
}

// ---------- Vorhang und Farbwelt ----------

export const CURTAIN_MS = 1300;     // so lange dauert der ganze Vorhang (muss zu style.css passen)
export const CURTAIN_SWAP_MS = 820; // zugedeckt ist die Seite von etwa 370 bis 930 ms. Kurz bevor er aufgeht, wechselt der Inhalt.
let curtainTimer = 0;

/**
 * Vorhang für den Wechsel zwischen zwei Phasen. Das Promise ist fertig, kurz bevor der Vorhang wieder aufgeht:
 * Dann wechselt der Inhalt dahinter, und was dort neu startet (Mischen, Countdown), ist gleich zu sehen.
 * Ohne Effekte ist es sofort fertig (Wert false).
 */
export function curtain(el, text) {
  return new Promise((resolve) => {
    if (!el || !fxOn()) return resolve(false);
    clearTimeout(curtainTimer);
    el.querySelector('.vorhang-text').textContent = text;
    el.hidden = false;
    replay(el, 'laeuft');
    setTimeout(() => resolve(true), CURTAIN_SWAP_MS);
    curtainTimer = setTimeout(() => { el.hidden = true; el.classList.remove('laeuft'); }, CURTAIN_MS + 80);
  });
}

/** Stellt die Farbwelt der Seite ein. Unbekannte Namen fallen auf die erste zurück. Gibt den Namen zurück, der jetzt gilt. */
export function applyTheme(name) {
  const theme = THEMES.includes(name) ? name : THEMES[0];
  const root = document.documentElement;
  if (root.dataset.theme !== theme) {
    root.dataset.theme = theme;
    // Farbe der Browser-Leiste am Handy mitziehen
    const meta = document.querySelector('meta[name="theme-color"]');
    const bg = getComputedStyle(root).getPropertyValue('--nacht').trim();
    if (meta && bg) meta.setAttribute('content', bg);
  }
  return theme;
}

/** Kurzes Summen am Handy, wenn das Gerät es kann. */
export function buzz(pattern) {
  try { if (enabled && navigator.vibrate) navigator.vibrate(pattern); } catch { /* egal */ }
}

/** Der Lichtnebel im Hintergrund leuchtet kurz auf, z. B. bei jeder Stimme. */
export function nebel(kraft = 1) {
  if (!fxOn() || !document.documentElement.animate) return;
  document.dispatchEvent(new CustomEvent('grimazo-nebel', { detail: kraft })); // js/grund.js
  if (document.body.classList.contains('mit-grund')) return; // dort ist ::after die dunkle Ebene
  for (const pseudoElement of ['::before', '::after']) document.documentElement.animate([{ opacity: Math.min(1, 0.55 + 0.45 * kraft) }, { opacity: 0.55 }], { duration: 1100, easing: 'ease-out', pseudoElement });
}
/** „Der Falsche“: wie lang ein Kopf geprüft wird, und wann der Name dasteht. Laptop und Handys rechnen gleich. */
export const pruefTakt = (n) => Math.min(850, Math.round(3400 / Math.max(1, n - 1)));
/** Am Ende bleiben zwei übrig: „Ben oder Mia?“ */
export const DUELL_MS = 2700, duellStart = (n) => 700 + Math.max(0, n - 2) * pruefTakt(n);
export const pruefDauer = (n) => duellStart(n) + DUELL_MS;
