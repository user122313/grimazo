// Gesicht aufnehmen, Maske (Alpha) bauen, im Browser speichern (localStorage).
import { detectImage } from './landmarker.js?v=d3826eec';
import { FACE_OVAL, LEFT_EYE, RIGHT_EYE, SKIN_SAMPLES } from './mesh.js?v=d3826eec';

const STORE_KEY = 'grimazo.faces.v1';
const MAX_SIDE = 1024;

/** Bild/Video/Canvas in ein Canvas mit höchstens 1024 px Kantenlänge kopieren. */
export function toCanvas(source, { mirror = false, maxSide = MAX_SIDE } = {}) {
  const sw = source.videoWidth || source.naturalWidth || source.width;
  const sh = source.videoHeight || source.naturalHeight || source.height;
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.round(sw * scale);
  c.height = Math.round(sh * scale);
  const ctx = c.getContext('2d');
  if (mirror) { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(source, 0, 0, c.width, c.height);
  return c;
}

export async function fileToCanvas(file, opts = {}) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
  const c = toCanvas(bmp, opts);
  bmp.close && bmp.close();
  return c;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Erkennt das Gesicht auf dem Canvas und baut ein Face-Objekt.
 * Wirft einen Fehler mit deutscher Meldung, wenn kein Gesicht gefunden wird.
 */
export async function createFace(canvas, name, quality = 0.9) {
  const lms = await detectImage(canvas);
  if (!lms) throw new Error('Kein Gesicht gefunden. Tipp: Gesicht frontal, gut beleuchtet, nicht zu klein.');
  return {
    id: 'f' + Date.now().toString(36),
    name: name || 'Gesicht',
    width: canvas.width,
    height: canvas.height,
    imageDataUrl: canvas.toDataURL('image/jpeg', quality),
    // UV-Koordinaten der 478 Punkte (x,y normiert 0..1, z relativ)
    landmarks: lms.map((p) => [round(p.x), round(p.y), round(p.z)]),
    createdAt: new Date().toISOString(),
  };
}

const round = (v) => Math.round(v * 1e5) / 1e5;

// ---------- Speichern ----------

export function listFaces() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); } catch { return []; }
}

/** Speichert ein Gesicht. Gibt zurück, wie viele alte Gesichter wegen vollem Speicher entfernt wurden. */
export function saveFace(face) {
  const faces = listFaces().filter((f) => f.id !== face.id);
  faces.unshift(face);
  let dropped = 0;
  // Bei vollem Speicher die ältesten Gesichter verwerfen
  while (faces.length) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(faces));
      return { saved: faces.length, dropped };
    } catch {
      if (faces.length === 1) throw new Error('Browser-Speicher voll. Lösch alte Gesichter.');
      faces.pop();
      dropped++;
    }
  }
  return { saved: 0, dropped };
}

export function deleteFace(id) {
  localStorage.setItem(STORE_KEY, JSON.stringify(listFaces().filter((f) => f.id !== id)));
}

// ---------- Maske bauen ----------

let filterSupport = null;
function canvasFilterWorks() {
  if (filterSupport !== null) return filterSupport;
  try {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const ctx = c.getContext('2d');
    ctx.filter = 'blur(4px)';
    ctx.fillStyle = '#fff';
    ctx.fillRect(12, 12, 8, 8);
    filterSupport = ctx.getImageData(9, 16, 1, 1).data[3] > 0;
  } catch { filterSupport = false; }
  return filterSupport;
}

function pathPolys(ctx, polys, s = 1) {
  ctx.beginPath();
  for (const poly of polys) {
    poly.forEach((p, i) => (i ? ctx.lineTo(p.x * s, p.y * s) : ctx.moveTo(p.x * s, p.y * s)));
    ctx.closePath();
  }
}

/** Füllt Polygone mit weichem Rand. op: 'source-over' (malen) oder 'destination-out' (ausschneiden). */
function softFill(ctx, W, H, polys, blurPx, op) {
  ctx.save();
  ctx.globalCompositeOperation = op;
  ctx.fillStyle = '#fff';
  if (blurPx < 0.5) {
    pathPolys(ctx, polys);
    ctx.fill();
  } else if (canvasFilterWorks()) {
    ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
    pathPolys(ctx, polys);
    ctx.fill();
  } else {
    // Notlösung: klein zeichnen und weich hochskalieren
    const s = Math.min(1, 2 / blurPx);
    const small = document.createElement('canvas');
    small.width = Math.max(2, Math.round(W * s));
    small.height = Math.max(2, Math.round(H * s));
    const sc = small.getContext('2d');
    sc.fillStyle = '#fff';
    pathPolys(sc, polys, s);
    sc.fill();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(small, 0, 0, W, H);
  }
  ctx.restore();
}

function centroid(pts) {
  let x = 0, y = 0;
  for (const p of pts) { x += p.x; y += p.y; }
  return { x: x / pts.length, y: y / pts.length };
}

/** Polygon zur Mitte hin um "px" Pixel schrumpfen (negativ = vergrößern). */
function insetPoly(pts, px) {
  const c = centroid(pts);
  return pts.map((p) => {
    const dx = p.x - c.x, dy = p.y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    const f = Math.max(0, (d - px) / d);
    return { x: c.x + dx * f, y: c.y + dy * f };
  });
}

function scalePoly(pts, k) {
  const c = centroid(pts);
  return pts.map((p) => ({ x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k }));
}

/**
 * Bereitet ein Face-Objekt für das Rendern vor:
 * Textur-Canvas mit Alpha (weicher Rand, Stirn läuft aus, Augen ausgeschnitten), das ganze Foto und die Hautfarbe.
 */
export async function prepareFace(face, { feather = 0.09, holes = true } = {}) {
  const img = await loadImage(face.imageDataUrl);
  const W = face.width, H = face.height;
  const P = (i) => ({ x: face.landmarks[i][0] * W, y: face.landmarks[i][1] * H });
  const faceWidth = Math.hypot(P(234).x - P(454).x, P(234).y - P(454).y) || W * 0.3;
  const blurPx = feather * faceWidth;

  // Alpha-Maske
  const mask = document.createElement('canvas');
  mask.width = W; mask.height = H;
  const mctx = mask.getContext('2d');
  const oval = insetPoly(FACE_OVAL.map(P), blurPx * 1.1);
  softFill(mctx, W, H, [oval], blurPx, 'source-over');

  // Stirn: nach oben auslaufen lassen. Dort sitzen im Foto oft Haare, die auf einer fremden Stirn aufgeklebt aussehen.
  const top = P(10), chin = P(152);
  const fade = mctx.createLinearGradient(
    top.x + (chin.x - top.x) * 0.04, top.y + (chin.y - top.y) * 0.04,
    top.x + (chin.x - top.x) * 0.24, top.y + (chin.y - top.y) * 0.24,
  );
  fade.addColorStop(0, 'rgba(255,255,255,0)');
  fade.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  fade.addColorStop(1, 'rgba(255,255,255,1)');
  mctx.save();
  mctx.globalCompositeOperation = 'destination-in';
  mctx.fillStyle = fade;
  mctx.fillRect(0, 0, W, H);
  mctx.restore();

  if (holes) {
    // Augen: die echten Augen des Trägers bleiben sichtbar (Blick und Blinzeln).
    // Der Mund wird nicht hier ausgeschnitten, sondern im Netz offen gelassen (siehe mesh.js).
    const eyeL = scalePoly(LEFT_EYE.map(P), 1.25);
    const eyeR = scalePoly(RIGHT_EYE.map(P), 1.25);
    softFill(mctx, W, H, [eyeL, eyeR], Math.max(1, faceWidth * 0.028), 'destination-out');
  }

  // Das ganze Foto (ohne Ausschnitt): daraus wird das "weiche" Foto für den Licht-Angleich
  const photo = document.createElement('canvas');
  photo.width = W; photo.height = H;
  photo.getContext('2d').drawImage(img, 0, 0, W, H);

  // Textur = Foto, aber nur dort sichtbar, wo die Maske ist
  const tex = document.createElement('canvas');
  tex.width = W; tex.height = H;
  const tctx = tex.getContext('2d', { willReadFrequently: true });
  tctx.drawImage(img, 0, 0, W, H);
  const skin = sampleSkin(tctx, face.landmarks, W, H);
  tctx.globalCompositeOperation = 'destination-in';
  tctx.drawImage(mask, 0, 0);

  return { face, texture: tex, photo, faceWidth, skin };
}

/** Mittlere Hautfarbe (RGB 0..1) an festen Landmark-Punkten. */
export function sampleSkin(ctx, landmarks, W, H) {
  const get = Array.isArray(landmarks[0])
    ? (i) => [landmarks[i][0], landmarks[i][1]]
    : (i) => [landmarks[i].x, landmarks[i].y];
  let r = 0, g = 0, b = 0, n = 0;
  const rad = Math.max(1, Math.round(Math.min(W, H) * 0.006));
  for (const i of SKIN_SAMPLES) {
    const [u, v] = get(i);
    const x = Math.round(u * W) - rad, y = Math.round(v * H) - rad;
    if (x < 0 || y < 0 || x + 2 * rad >= W || y + 2 * rad >= H) continue;
    const d = ctx.getImageData(x, y, rad * 2 + 1, rad * 2 + 1).data;
    for (let k = 0; k < d.length; k += 4) { r += d[k]; g += d[k + 1]; b += d[k + 2]; n++; }
  }
  if (!n) return [0.6, 0.5, 0.45];
  return [r / n / 255, g / n / 255, b / n / 255];
}
