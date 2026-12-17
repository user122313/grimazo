// Nur für Tests mit ?debug=1: ein gemaltes Gesicht und eine Kamera-Attrappe.
// Damit lässt sich der ganze Weg (Selfie, Maske, Aufnahme, Clip) ohne echte Kamera prüfen.
// Die Gesichtserkennung findet die gemalte Figur wie ein echtes Gesicht.

export const VARIANTS = [
  { skin: [226, 178, 148], hair: '#2a1b12', bg: '#6f8fa8', lips: '#b5544f' },
  { skin: [196, 140, 104], hair: '#6b4a1e', bg: '#8a7f6a', lips: '#8c4a40' },
  { skin: [240, 200, 170], hair: '#b8862f', bg: '#5d8a6a', lips: '#c0605c' },
  { skin: [150, 105, 80], hair: '#141010', bg: '#946a7e', lips: '#7a3d3a' },
];

/** Malt eine Figur von vorne. o: skin, hair, bg, lips, cx, cy, scale, tilt (Grad), mouth (0..1 offen), light [links, rechts]. */
export function drawFace(c, o = {}) {
  const W = c.width, H = c.height, g = c.getContext('2d');
  const skin = o.skin || VARIANTS[0].skin;
  const cx = W * (o.cx || 0.5), cy = H * (o.cy || 0.5), s = ((o.scale || 1) * Math.min(W, H * 0.75)) / 480;
  const col = (k) => `rgb(${skin.map((v) => Math.round(Math.min(255, v * k))).join(',')})`;
  const hair = o.hair || '#2a1b12';
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = o.bg || '#6f8fa8'; g.fillRect(0, 0, W, H);
  g.translate(cx, cy); g.rotate(((o.tilt || 0) * Math.PI) / 180); g.translate(-cx, -cy);
  g.fillStyle = '#39507a'; g.beginPath(); g.ellipse(cx, cy + 330 * s, 210 * s, 150 * s, 0, 0, 7); g.fill();
  g.fillStyle = col(0.82); g.fillRect(cx - 48 * s, cy + 120 * s, 96 * s, 110 * s);
  g.fillStyle = hair; g.beginPath(); g.ellipse(cx, cy - 55 * s, 150 * s, 175 * s, 0, 0, 7); g.fill();
  g.fillStyle = col(0.9); g.beginPath();
  g.ellipse(cx - 133 * s, cy + 5 * s, 16 * s, 34 * s, 0, 0, 7); g.ellipse(cx + 133 * s, cy + 5 * s, 16 * s, 34 * s, 0, 0, 7); g.fill();
  const fg = g.createRadialGradient(cx - 20 * s, cy - 30 * s, 20 * s, cx, cy, 210 * s);
  fg.addColorStop(0, col(1.08)); fg.addColorStop(0.6, col(1)); fg.addColorStop(1, col(0.78));
  g.fillStyle = fg; g.beginPath();
  g.moveTo(cx - 128 * s, cy - 70 * s);
  g.bezierCurveTo(cx - 132 * s, cy - 190 * s, cx + 132 * s, cy - 190 * s, cx + 128 * s, cy - 70 * s);
  g.bezierCurveTo(cx + 130 * s, cy + 60 * s, cx + 95 * s, cy + 150 * s, cx, cy + 178 * s);
  g.bezierCurveTo(cx - 95 * s, cy + 150 * s, cx - 130 * s, cy + 60 * s, cx - 128 * s, cy - 70 * s);
  g.fill();
  g.fillStyle = hair; g.beginPath();
  g.moveTo(cx - 132 * s, cy - 70 * s);
  g.bezierCurveTo(cx - 120 * s, cy - 200 * s, cx + 120 * s, cy - 200 * s, cx + 132 * s, cy - 70 * s);
  g.bezierCurveTo(cx + 80 * s, cy - 135 * s, cx - 60 * s, cy - 140 * s, cx - 132 * s, cy - 70 * s);
  g.fill();
  for (const sx of [-1, 1]) {
    const ex = cx + sx * 55 * s, ey = cy - 30 * s;
    g.fillStyle = col(0.8); g.beginPath(); g.ellipse(ex, ey, 36 * s, 20 * s, 0, 0, 7); g.fill();
    g.fillStyle = '#f6f3ee'; g.beginPath(); g.ellipse(ex, ey, 27 * s, 12 * s, 0, 0, 7); g.fill();
    g.fillStyle = '#4a3423'; g.beginPath(); g.arc(ex, ey, 11 * s, 0, 7); g.fill();
    g.fillStyle = '#0c0c0c'; g.beginPath(); g.arc(ex, ey, 5 * s, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + 3 * s, ey - 3 * s, 2 * s, 0, 7); g.fill();
    g.strokeStyle = hair; g.lineWidth = 3 * s; g.beginPath(); g.ellipse(ex, ey, 27 * s, 12 * s, 0, Math.PI, 2 * Math.PI); g.stroke();
    g.lineWidth = 9 * s; g.lineCap = 'round'; g.beginPath();
    g.moveTo(ex - 32 * s, ey - 30 * s); g.quadraticCurveTo(ex, ey - 44 * s, ex + 32 * s, ey - 30 * s); g.stroke();
  }
  g.strokeStyle = col(0.7); g.lineWidth = 4 * s; g.beginPath();
  g.moveTo(cx - 8 * s, cy - 20 * s); g.quadraticCurveTo(cx - 20 * s, cy + 45 * s, cx - 22 * s, cy + 52 * s);
  g.quadraticCurveTo(cx, cy + 68 * s, cx + 22 * s, cy + 52 * s); g.stroke();
  g.fillStyle = col(0.62); g.beginPath();
  g.ellipse(cx - 11 * s, cy + 54 * s, 6 * s, 4 * s, 0, 0, 7); g.ellipse(cx + 11 * s, cy + 54 * s, 6 * s, 4 * s, 0, 0, 7); g.fill();
  // Mund: zu (Strich) oder offen (dunkel mit Zähnen)
  const open = Math.max(0, Math.min(1, o.mouth || 0)) * 34 * s;
  const my = cy + 100 * s;
  g.fillStyle = o.lips || '#b5544f'; g.beginPath();
  g.moveTo(cx - 46 * s, my); g.quadraticCurveTo(cx - 15 * s, my - 16 * s, cx, my - 8 * s);
  g.quadraticCurveTo(cx + 15 * s, my - 16 * s, cx + 46 * s, my);
  g.quadraticCurveTo(cx, my + 28 * s + open * 1.6, cx - 46 * s, my); g.fill();
  if (open > 2) {
    g.fillStyle = '#2a0f12'; g.beginPath();
    g.moveTo(cx - 36 * s, my + 2 * s); g.quadraticCurveTo(cx, my - 2 * s, cx + 36 * s, my + 2 * s);
    g.quadraticCurveTo(cx, my + 8 * s + open * 1.3, cx - 36 * s, my + 2 * s); g.fill();
    g.fillStyle = '#f4f1ea'; g.fillRect(cx - 24 * s, my + 1 * s, 48 * s, Math.min(open * 0.35, 9 * s));
  } else {
    g.strokeStyle = '#6d2c2a'; g.lineWidth = 2.5 * s; g.beginPath();
    g.moveTo(cx - 46 * s, my); g.quadraticCurveTo(cx, my + 6 * s, cx + 46 * s, my); g.stroke();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (o.light) {
    const lg = g.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, o.light[0]); lg.addColorStop(1, o.light[1]);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = lg; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
  }
  return c;
}

let fake = null;

/**
 * Ersetzt die Kamera dieser Seite durch eine gemalte Figur, die sich bewegt (wandert, neigt sich, macht den Mund auf).
 * Mit Ton (leiser Dauerton), wenn die Seite ein Mikrofon will. Nur in diesem Tab, bis zum Neuladen.
 */
export function installFakeCamera(variant = 1, { width = 720, height = 1280, light = ['#ffffff', '#6a6a76'], still = false } = {}) {
  if (fake) clearInterval(fake.timer);
  const c = document.createElement('canvas'); c.width = width; c.height = height;
  const base = VARIANTS[variant % VARIANTS.length];
  const t0 = performance.now();
  const paint = () => {
    const t = still ? 0 : (performance.now() - t0) / 1000;
    drawFace(c, {
      ...base, light, scale: 1.15 + 0.08 * Math.sin(t * 0.7),
      cx: 0.5 + 0.07 * Math.sin(t * 1.1), cy: 0.45 + 0.03 * Math.sin(t * 0.9),
      tilt: 7 * Math.sin(t * 0.8), mouth: Math.max(0, Math.sin(t * 2.2)),
    });
  };
  paint();
  const timer = setInterval(paint, 33);
  const video = c.captureStream(30);
  let audioCtx = null;
  navigator.mediaDevices.getUserMedia = async (wish) => {
    const tracks = [video.getVideoTracks()[0].clone()];
    if (wish && wish.audio) {
      audioCtx = audioCtx || new AudioContext();
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(), dest = audioCtx.createMediaStreamDestination();
      osc.frequency.value = 330; gain.gain.value = 0.05; osc.connect(gain).connect(dest); osc.start();
      tracks.push(dest.stream.getAudioTracks()[0]);
    }
    return new MediaStream(tracks);
  };
  fake = { timer, canvas: c };
  return c;
}
