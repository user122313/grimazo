// Lichter: das Zeichen von GRIMAZO, gleich wie in den Videos. Jede Stimme ist ein Licht,
// und bei der Auflösung schreiben die Lichter den Namen, den es trifft.
// Alles hier ist nur Anzeige, wie in fx.js. Ohne Effekte oder mit „Bewegung reduzieren“ passiert nichts,
// der Text darunter steht immer sofort da. Bewusst ohne ctx.filter: das kann Safari am iPhone nicht verlässlich.

import { fxOn } from './fx.js?v=7b364ddc';

const TAU = Math.PI * 2;
const klemm = (x) => Math.max(0, Math.min(1, x));
const mix = (a, b, k) => a + (b - a) * k;
const weich = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const aus = (x) => 1 - (1 - x) ** 4;

// Ablauf beim Schreiben, in Sekunden
const FLUG = 0.75, STRICH = 0.7, VERSATZ = 0.1, HALTEN = 0.65, WEG = 0.4;
const MAX_LICHTER = 8;

let hinten = null, vorn = null, tupfer = null;
let kraft = 0.75;
let raf = 0, stimmen = 0, seit = [], szene = null, aufTimer = 0;
const aufdecken = () => { clearTimeout(aufTimer); document.body.classList.remove('lichter-an'); };

function flaeche(cls) {
  const cv = document.createElement('canvas');
  cv.className = 'lichter ' + cls;
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  return { cv, g: cv.getContext('2d'), W: 0, H: 0 };
}

/** Größe an das Fenster anpassen. Mehr als 1,5-fach scharf bringt bei weichem Licht nichts und kostet Akku. */
function messen(f) {
  const d = Math.min(1.5, window.devicePixelRatio || 1);
  const w = window.innerWidth, h = window.innerHeight;
  if (f.W !== w || f.H !== h || f.d !== d) {
    f.W = w; f.H = h; f.d = d;
    f.cv.width = Math.round(w * d); f.cv.height = Math.round(h * d);
  }
  f.g.setTransform(d, 0, 0, d, 0, 0);
  f.g.globalCompositeOperation = 'source-over';
  f.g.globalAlpha = 1;
  f.g.clearRect(0, 0, w, h);
}

function fleck(stufen) {
  const k = document.createElement('canvas');
  k.width = k.height = 64;
  const q = k.getContext('2d'), v = q.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [o, c] of stufen) v.addColorStop(o, c);
  q.fillStyle = v; q.fillRect(0, 0, 64, 64);
  return k;
}
/** Die Lichter leuchten in der Farbe des Spiels. */
function ton() { const m = /^#(\w\w)(\w\w)(\w\w)$/.exec(getComputedStyle(document.documentElement).getPropertyValue('--ak').trim()); return m ? m.slice(1).map((x) => parseInt(x, 16)).join(',') : '255,255,255'; }
document.addEventListener('grimazo-farbe', () => { if (tupfer) tupferBauen(); });
function tupferBauen() {
  const c = ton(), h = c.split(',').map((x) => Math.round(+x * 0.45 + 140)).join(',');
  tupfer = {
    schein: fleck([[0, `rgba(${c},.4)`], [0.4, `rgba(${c},.12)`], [1, `rgba(${c},0)`]]),
    saum: fleck([[0, `rgba(${c},.55)`], [0.3, `rgba(${c},.3)`], [0.65, `rgba(${c},.08)`], [1, `rgba(${c},0)`]]),
    glut: fleck([[0, `rgba(${c},.9)`], [0.4, `rgba(${c},.42)`], [1, `rgba(${c},0)`]]),
    hell: fleck([[0, `rgba(${h},.9)`], [0.55, `rgba(${h},.45)`], [1, `rgba(${h},0)`]]),
  };
}

/** Ein Lichtband: fn(zeit) gibt den Ort, len ist die Länge des Schweifs in Sekunden, br die Breite. */
function band(g, fn, t, len, br, al) {
  if (al <= 0.01) return;
  const N = 40, p = [];
  let L = 0;
  for (let n = 0; n <= N; n++) {
    const q = fn(t - (n / N) * len);
    if (n) L += Math.hypot(q[0] - p[n - 1][0], q[1] - p[n - 1][1]);
    p.push([q[0], q[1], L]);
  }
  const kopf = p[0], R = br * 9;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = al;
  g.drawImage(tupfer.schein, kopf[0] - R, kopf[1] - R, R * 2, R * 2);
  g.globalCompositeOperation = 'source-over';
  const M = Math.max(1, Math.min(90, Math.ceil(L / (br * 0.28))));
  let i = N;
  for (let m = M; m >= 0; m--) {
    const z = (L * m) / M;
    while (i > 1 && p[i - 1][2] > z) i--;
    const A = p[i - 1], B = p[i], u = klemm((z - A[2]) / ((B[2] - A[2]) || 1));
    const x = mix(A[0], B[0], u), y = mix(A[1], B[1], u), k = 1 - m / M;
    for (const [bild, f, a] of [[tupfer.saum, 2.5, 0.34 * k ** 1.4], [tupfer.glut, 1.3 * (0.35 + 0.65 * k), 0.3 * k ** 1.4], [tupfer.hell, 1.05 * (0.3 + 0.7 * k), 0.3 * k ** 1.8]]) {
      const r = br * f;
      g.globalAlpha = al * a;
      g.drawImage(bild, x - r, y - r, r * 2, r * 2);
    }
  }
  g.globalAlpha = 1;
}

// ---------- Jede Stimme ein Licht (hinter dem Inhalt) ----------

/** Bahn eines Stimmen-Lichts. Jede Bahn ist verschieden groß und verschieden schnell, nie ein gleichmäßiges Kreuz. */
function kreis(i, t, W, H) {
  const w = i * 2.4 + (i % 2 ? -1 : 1) * t * (0.75 + (i % 3) * 0.13);
  const rx = W * [0.46, 0.36, 0.5, 0.41][i % 4], ry = H * [0.36, 0.42, 0.27, 0.45][i % 4];
  return [W / 2 + Math.cos(w) * rx + Math.sin(t * 0.7 + i) * W * 0.04, H * 0.52 + Math.sin(w * 1.12 + i * 0.6) * ry];
}

/** Zeigt so viele Lichter, wie Stimmen (oder in der Lobby Spieler) da sind. 0 blendet alle aus. leise: nur als Stimmung im Hintergrund. */
export function lichterStimmen(n, leise = false) {
  kraft = leise ? 0.42 : 0.75;
  const soll = fxOn() ? Math.max(0, Math.min(MAX_LICHTER, Math.floor(n) || 0)) : 0;
  if (soll === stimmen) return;
  const jetzt = performance.now() / 1000;
  for (let i = stimmen; i < soll; i++) seit[i] = jetzt;
  stimmen = soll;
  if (soll) start();
}

// ---------- Die Lichter schreiben einen Namen (über allem) ----------

/** So lange dauert es, bis der Name fertig dasteht. */
export function schreibDauer(lichter = 4) { return (FLUG + STRICH + VERSATZ * (lichter - 1)) * 1000; }

/**
 * Schreibt einen Namen groß über den Bildschirm. Das Promise kommt, sobald der Name fertig dasteht
 * (Wert true), danach geht die Ebene von selbst weg. Ohne Effekte ist es sofort fertig (Wert false).
 */
export function lichterSchreiben(name, lichter = 4) {
  const text = String(name || '').trim().toUpperCase().slice(0, 40);
  if (!text || !fxOn() || document.visibilityState === 'hidden') return Promise.resolve(false);
  if (szene) szene.fertig(false);
  const n = Math.max(3, Math.min(6, lichter));
  return new Promise((resolve) => {
    let zu = false;
    const fertig = (wert) => { if (!zu) { zu = true; resolve(wert); } };
    document.body.classList.add('lichter-an'); // das Ergebnis darunter wartet, bis der Name geschrieben ist
    clearTimeout(aufTimer);
    aufTimer = setTimeout(aufdecken, schreibDauer(n) + HALTEN * 1000 + 350);
    szene = { text, n, von: performance.now() / 1000, fertig, start: [...Array(n)].map((_, i) => kreis(i, performance.now() / 1000, innerWidth, innerHeight)) };
    setTimeout(() => fertig(true), schreibDauer(n)); // kommt auch dann, wenn der Browser gerade nicht malt
    start();
  });
}

/** Das Schreiben sofort beenden (der Schritt ist vorbei). Die Stimmen-Lichter steuert lichterStimmen(). */
export function lichterWeg() {
  if (szene) { szene.fertig(false); szene = null; }
  aufdecken();
}

/** Hochkant-Bild zum Teilen (1080 × 1920): Name aus Licht, Stimmen, Frage, Adresse. Nur Text, keine Gesichter. */
export async function lichterBild({ name, stimmen: zahl, gesamt, frage, zeile = '', adresse = 'grimazo.com' }) {
  if (!tupfer) tupferBauen();
  try { await document.fonts.load('800 200px Outfit'); } catch {}
  const W = 1080, H = 1920, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, W, H);
  for (const [x, y, r, c] of [[540, 760, 1100, ton()]]) {
    const v = g.createRadialGradient(x, y, 0, x, y, r);
    v.addColorStop(0, `rgba(${c},.42)`); v.addColorStop(0.5, `rgba(${c},.12)`); v.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = v; g.fillRect(0, 0, W, H);
  }
  // Lichtbahnen laufen um den Namen herum, nicht durch den Text
  const bogen = (cx, cy, rx, ry, von) => (x) => [cx + Math.cos(von + x) * rx, cy + Math.sin(von + x) * ry];
  band(g, bogen(560, 1000, 500, 390, 3.5), 1.9, 1.9, 17, 1);
  band(g, bogen(520, 940, 480, 400, 0.5), 1.7, 1.7, 13, 1);
  const zeilen = (text, gr, breit) => {
    g.font = `800 ${gr}px Outfit, system-ui, sans-serif`;
    const out = ['']; for (const w of text.split(' ')) { const t = (out.at(-1) + ' ' + w).trim(); if (g.measureText(t).width > breit && out.at(-1)) out.push(w); else out[out.length - 1] = t; }
    return out;
  };
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#ffffff';
  zeilen(frage, 74, 900).slice(0, 4).forEach((z, i) => g.fillText(z, W / 2, 250 + i * 86));
  const text = name.toUpperCase();
  g.font = '800 100px Outfit, system-ui, sans-serif';
  const gr = Math.min(430, (880 / g.measureText(text).width) * 100);
  g.font = `800 ${gr}px Outfit, system-ui, sans-serif`;
  g.shadowColor = `rgba(${ton()},.95)`; g.shadowBlur = 70;
  g.fillText(text, W / 2, 960 + gr * 0.35); g.fillText(text, W / 2, 960 + gr * 0.35);
  g.shadowBlur = 0;
  g.font = '800 78px Outfit, system-ui, sans-serif'; g.fillStyle = `rgb(${ton()})`;
  g.fillText(zeile || `${zahl} von ${gesamt} Stimmen`, W / 2, 1470);
  g.fillStyle = '#ffffff'; g.font = '800 92px Outfit, system-ui, sans-serif'; g.fillText('GRIMAZO', W / 2, 1690);
  g.fillStyle = '#c4c4ce'; g.font = '600 50px Outfit, system-ui, sans-serif'; g.fillText(adresse, W / 2, 1765);
  return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}

function satz(s, W, H) {
  if (s.W === W && s.H === H) return;
  s.W = W; s.H = H;
  const g = vorn.g, breit = Math.min(W * 0.86, 1500);
  // Lange Namen und Gleichstand („BEN & CEM“) brechen um, damit die Schrift groß bleibt
  const teile = s.text.split(' & ');
  s.zeilen = teile.length > 1 ? teile.map((x, i) => (i < teile.length - 1 ? x + ' &' : x)).slice(0, 4) : s.text.split('\n'); // eigener Umbruch: „Doppelte\nStrafe“ bleibt auch am Handy groß
  const schrift = (gr) => { g.font = `800 ${gr}px Outfit, system-ui, sans-serif`; };
  schrift(100);
  const max = Math.max(...s.zeilen.map((z) => g.measureText(z).width));
  s.gr = Math.min((breit / max) * 100, (H * 0.62) / s.zeilen.length, W * 0.4, 340);
  schrift(s.gr);
  s.breite = (max * s.gr) / 100;
  s.hoehe = s.gr * 0.92 * s.zeilen.length;
  s.maske = document.createElement('canvas');
  s.maske.width = Math.round(W * vorn.d); s.maske.height = Math.round(H * vorn.d);
}
function schreibText(s, g, W, H) {
  g.font = `800 ${s.gr}px Outfit, system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  s.zeilen.forEach((z, i) => g.fillText(z, W / 2, H * 0.46 - s.hoehe / 2 + s.gr * (0.92 * i + 0.81)));
}
/** Jedes Licht malt seinen Teil des Namens im Zickzack aus. */
function feld(s, i, u, W, H) {
  const b = (s.breite + s.gr * 0.1) / s.n, x0 = W / 2 - s.breite / 2 - s.gr * 0.05;
  return [x0 + (i + klemm(u)) * b, H * 0.46 - Math.cos(klemm(u) * Math.PI * 3) * s.hoehe * 0.5];
}

function malSchreiben(s, jetzt) {
  const { g } = vorn;
  messen(vorn);
  const W = vorn.W, H = vorn.H, t = jetzt - s.von;
  satz(s, W, H);
  const steht = FLUG + STRICH + VERSATZ * (s.n - 1), ende = steht + HALTEN + WEG;
  if (t >= ende) { g.clearRect(0, 0, W, H); return false; }
  const weg = weich(klemm((t - steht - HALTEN) / WEG));
  g.globalAlpha = 0.94 * klemm(t / 0.22) * (1 - weg);
  g.fillStyle = '#0c0c0e';
  g.fillRect(0, 0, W, H);
  // Schein hinter dem Namen, am stärksten in dem Moment, in dem er fertig ist
  const puls = t > steht ? Math.exp(-(t - steht) * 3) : klemm((t - FLUG) / STRICH) * 0.45;
  if (puls > 0.02) {
    const R = Math.max(W, H) * 0.55;
    g.globalAlpha = puls * (1 - weg);
    g.drawImage(tupfer.schein, W / 2 - R, H * 0.46 - R, R * 2, R * 2);
  }
  // Name: nur dort sichtbar, wo ein Licht schon war
  const m = s.maske.getContext('2d');
  m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, s.maske.width, s.maske.height);
  m.setTransform(vorn.d, 0, 0, vorn.d, 0, 0);
  const an = (i) => VERSATZ * i, schritt = (i, x) => (x - an(i) - FLUG) / STRICH;
  if (t < steht) {
    m.strokeStyle = '#fff'; m.lineCap = m.lineJoin = 'round';
    m.lineWidth = (s.breite / s.n / 3) + s.gr * 0.24;
    let da = false;
    for (let i = 0; i < s.n; i++) {
      const u = schritt(i, t);
      if (u <= 0) continue;
      da = true;
      m.beginPath();
      for (let k = 0; k <= 36; k++) { const p = feld(s, i, (Math.min(1, u) * k) / 36, W, H); if (k) m.lineTo(p[0], p[1]); else m.moveTo(p[0], p[1]); }
      m.stroke();
    }
    m.globalCompositeOperation = 'source-in';
    if (!da) m.clearRect(0, 0, W, H);
  }
  const frisch = t < steht ? 1 : Math.exp(-(t - steht) * 5);
  m.fillStyle = '#ffffff';
  schreibText(s, m, W, H);
  g.globalAlpha = 1 - weg;
  const z = 1 + 0.05 * (t > steht ? Math.exp(-(t - steht) * 7) : 0) - 0.06 * weg; // kleiner Schlag beim Landen
  g.save(); g.translate(W / 2, H * 0.46); g.scale(z, z); g.translate(-W / 2, -H * 0.46);
  g.drawImage(s.maske, 0, 0, W, H);
  g.restore();
  // Lichter: Anflug in einem Bogen, dann schreiben, dann verglühen
  const br = Math.max(6, Math.min(15, Math.min(W, H) * 0.02));
  for (let i = 0; i < s.n; i++) {
    const S = s.start[i], Z = feld(s, i, 0, W, H), seite = i % 2 ? 1 : -1;
    const c1 = [S[0] + seite * W * (0.18 + 0.05 * i), S[1] - H * (0.16 - 0.07 * i)], c2 = [Z[0] - seite * W * 0.08, Z[1] - H * (0.2 + 0.03 * i)];
    const ort = (x) => {
      const u = schritt(i, x);
      if (u > 0) return feld(s, i, u, W, H);
      const v = weich(klemm((x - an(i)) / FLUG)) * 0.6 + klemm((x - an(i)) / FLUG) * 0.4, q = 1 - v;
      return [0, 1].map((j) => q ** 3 * S[j] + 3 * q * q * v * c1[j] + 3 * q * v * v * c2[j] + v ** 3 * Z[j]);
    };
    const u = schritt(i, t);
    band(g, ort, t, 0.42, br, klemm(t / 0.2) * (1 - klemm((u - 1) / 0.3)));
  }
  return true;
}

// ---------- Einzelne Lichter: vom Finger weg, in einen Kopf hinein ----------

let fluege = [];
/** Ein Licht fliegt im Bogen von einem Punkt zum anderen. landen: wird beim Ankommen aufgerufen. */
export function lichtFlug(von, nach, { dauer = 0.6, breite = 9, landen = null } = {}) {
  if (!fxOn() || document.visibilityState === 'hidden') { if (landen) landen(); return; }
  if (fluege.length >= MAX_LICHTER) fluege.shift();
  const dx = nach[0] - von[0], dy = nach[1] - von[1], bogen = (fluege.length % 2 ? -1 : 1) * 0.28;
  fluege.push({ von, nach, mitte: [von[0] + dx / 2 - dy * bogen, von[1] + dy / 2 + dx * bogen], a: performance.now() / 1000, dauer, breite });
  if (landen) setTimeout(landen, dauer * 1000);
  start();
}
function malFluege(g, t) {
  fluege = fluege.filter((f) => t < f.a + f.dauer + 0.35);
  for (const f of fluege) {
    const ort = (x) => { const u = weich(klemm((x - f.a) / f.dauer)) * 0.5 + klemm((x - f.a) / f.dauer) * 0.5, q = 1 - u; return [0, 1].map((j) => q * q * f.von[j] + 2 * q * u * f.mitte[j] + u * u * f.nach[j]); };
    band(g, ort, t, 0.28, f.breite, klemm((t - f.a) / 0.08) * (1 - klemm((t - f.a - f.dauer) / 0.35)));
  }
  return fluege.length > 0;
}

function start() {
  if (!hinten) { hinten = flaeche('hinten'); vorn = flaeche('vorn'); tupferBauen(); }
  if (!raf) raf = requestAnimationFrame(malen);
}

function malen(ms) {
  raf = 0;
  const jetzt = ms / 1000;
  messen(hinten);
  let weiter = false;
  if (!fxOn()) { lichterWeg(); stimmen = 0; }
  if (stimmen && !szene) {
    weiter = true;
    const br = Math.max(4, Math.min(10, Math.min(hinten.W, hinten.H) * 0.012));
    for (let i = 0; i < stimmen; i++) band(hinten.g, (x) => kreis(i, x, hinten.W, hinten.H), jetzt, 0.9, br, kraft * aus(klemm((jetzt - seit[i]) / 0.6)));
  }
  if (szene) {
    if (malSchreiben(szene, jetzt)) weiter = true; else { szene = null; weiter = weiter || stimmen > 0; }
  } else messen(vorn);
  if (fluege.length) { vorn.g.globalAlpha = 1; if (malFluege(vorn.g, jetzt)) weiter = true; else if (!szene) messen(vorn); }
  if (weiter) raf = requestAnimationFrame(malen);
}
