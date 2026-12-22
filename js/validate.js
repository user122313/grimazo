// Prüft alles, was von außen kommt, bevor der Host es annimmt.
// Der Host traut keinem Handy: falsche Typen, zu große Daten und fremde Felder fliegen raus.

export const MAX_IMAGE_CHARS = 900000; // ca. 670 KB Bild
const TOKEN_RE = /^[A-Za-z0-9_-]{12,64}$/;
const IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

export function validToken(token) {
  return typeof token === 'string' && TOKEN_RE.test(token);
}

export function checkHello(msg, protocol) {
  if (!msg || typeof msg !== 'object') return { ok: false, msg: 'Ungültige Anfrage.' };
  if (msg.v !== protocol) return { ok: false, reason: 'version', msg: 'Die Seite ist veraltet. Bitte am Handy neu laden.' };
  if (!validToken(msg.token)) return { ok: false, msg: 'Ungültige Anfrage.' };
  if (typeof msg.name !== 'string' || msg.name.length > 64) return { ok: false, reason: 'name', msg: 'Bitte gib einen Namen ein.' };
  return { ok: true };
}

/**
 * Gibt ein sauberes Gesicht zurück (nur die erlaubten Felder) oder null.
 * Erlaubt sind nur Bilder als data:-Adresse, keine Links und kein HTML.
 */
export function cleanFace(face) {
  if (!face || typeof face !== 'object') return null;
  const { width, height, imageDataUrl, landmarks } = face;
  if (!Number.isInteger(width) || !Number.isInteger(height)) return null;
  if (width < 64 || height < 64 || width > 2048 || height > 2048) return null;
  if (typeof imageDataUrl !== 'string' || imageDataUrl.length > MAX_IMAGE_CHARS || !IMAGE_RE.test(imageDataUrl)) return null;
  if (!Array.isArray(landmarks) || landmarks.length < 468 || landmarks.length > 478) return null;
  const pts = [];
  for (const p of landmarks) {
    if (!Array.isArray(p) || p.length !== 3) return null;
    for (const v of p) if (typeof v !== 'number' || !Number.isFinite(v) || v < -2 || v > 3) return null;
    pts.push([p[0], p[1], p[2]]);
  }
  return { width, height, imageDataUrl, landmarks: pts };
}

// ---------- Clip ----------

export const MAX_CLIP_CHARS = 16000000; // ca. 12 MB Video (üblich sind 2 bis 3 MB; manche Handys halten die Datenrate nicht ein)
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * Prüft einen Clip vom Handy. Erlaubt sind nur WebM und MP4, bis ca. 12 MB.
 * Gibt { mime, bytes } zurück oder null. Schaut auch in die ersten Bytes, ob es wirklich ein Video ist.
 */
export function cleanClip(msg) {
  if (!msg || typeof msg !== 'object') return null;
  const { mime, data } = msg;
  if (typeof mime !== 'string' || mime.length > 80) return null;
  const kind = mime.startsWith('video/webm') ? 'video/webm' : mime.startsWith('video/mp4') ? 'video/mp4' : null;
  if (!kind) return null;
  if (typeof data !== 'string' || data.length < 64 || data.length > MAX_CLIP_CHARS || !BASE64_RE.test(data)) return null;
  let bin;
  try { bin = atob(data); } catch { return null; }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const webm = bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  const mp4 = bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70; // "ftyp"
  if ((kind === 'video/webm' && !webm) || (kind === 'video/mp4' && !mp4)) return null;
  return { mime: kind, bytes };
}

/** Prüft eine Stimme. Gibt { percent, laugh } zurück oder null. */
export function cleanVote(msg) {
  if (!msg || typeof msg !== 'object') return null;
  if (typeof msg.percent !== 'number' || !Number.isFinite(msg.percent) || msg.percent < 0 || msg.percent > 100) return null;
  return { percent: Math.round(msg.percent), laugh: msg.laugh === true };
}

/** Prüft eine Reaktion (Nummer in der Liste REACTIONS). Gibt { e } zurück oder null. */
export function cleanReact(msg, count = 5) {
  if (!msg || typeof msg !== 'object' || !Number.isInteger(msg.e) || msg.e < 0 || msg.e >= count) return null;
  return { e: msg.e };
}

/** Prüft die Bitte eines Handys um einen Clip der Premiere. Gibt { round, index } zurück oder null. */
export function cleanNeed(msg) {
  if (!msg || typeof msg !== 'object') return null;
  if (!Number.isInteger(msg.round) || msg.round < 0 || msg.round > 9999) return null;
  if (!Number.isInteger(msg.index) || msg.index < 0 || msg.index > 15) return null;
  return { round: msg.round, index: msg.index };
}

/** Prüft eine Wahl in der Fragen-Runde: Name (Wer von uns?) oder 0/1 (Entweder-oder). Gibt { round, n, choice } oder null. */
export function cleanPick(msg) {
  if (!msg || typeof msg !== 'object') return null;
  if (!Number.isInteger(msg.round) || msg.round < 0 || msg.round > 9999) return null;
  if (!Number.isInteger(msg.n) || msg.n < 0 || msg.n > 99999) return null;
  const c = msg.choice;
  if (c === 0 || c === 1) return { round: msg.round, n: msg.n, choice: c };
  if (typeof c === 'string' && c.length > 0 && c.length <= 16) return { round: msg.round, n: msg.n, choice: c };
  return null;
}

/** Angst-Wette: so viele Stimmen glaube ich zu bekommen (3 = drei oder mehr). Gibt { round, n, bet } oder null. */
export function cleanBet(msg) {
  if (!msg || typeof msg !== 'object') return null;
  if (!Number.isInteger(msg.round) || msg.round < 0 || msg.round > 9999) return null;
  if (!Number.isInteger(msg.n) || msg.n < 0 || msg.n > 99999) return null;
  if (!Number.isInteger(msg.bet) || msg.bet < 0 || msg.bet > 3) return null;
  return { round: msg.round, n: msg.n, bet: msg.bet };
}

/** Prüft die Rache-Wahl des Opfers. Gibt { round, name } oder null. */
/** Der Falsche: {a:'edition'|'vote'|'guess', round, n, choice}. choice ist Text (Thema, Name) oder Index (Raten). */
export function cleanFalsch(msg) {
  if (!msg || typeof msg !== 'object') return null;
  const { a, round, n, choice } = msg;
  if (!['edition', 'gesehen', 'gesagt', 'bereit', 'vote', 'guess'].includes(a)) return null;
  if (!Number.isInteger(round) || round < 0 || round > 9999 || !Number.isInteger(n) || n < 0 || n > 99999) return null;
  if (a === 'guess') return Number.isInteger(choice) && choice >= 0 && choice < 20 ? { a, round, n, choice } : null;
  return typeof choice === 'string' && choice.length > 0 && choice.length <= 40 ? { a, round, n, choice } : null;
}

/** Rückmeldung nach dem Spiel: {a: 0|1|2, mode, text}. Ohne Namen, der Text ist freiwillig. */
export const URTEILE = ['Nochmal!', 'Geht so', 'Nicht meins'];
export function cleanMeinung(msg) {
  if (!msg || typeof msg !== 'object' || ![0, 1, 2].includes(msg.a)) return null;
  if (typeof msg.mode !== 'string' || !/^[a-z]{2,10}$/.test(msg.mode)) return null;
  const text = typeof msg.text === 'string' ? msg.text.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) : '';
  return { a: msg.a, mode: msg.mode, text };
}

export function cleanRevenge(msg) {
  if (!msg || typeof msg !== 'object') return null;
  if (!Number.isInteger(msg.round) || msg.round < 0 || msg.round > 9999) return null;
  if (typeof msg.name !== 'string' || !msg.name.length || msg.name.length > 16) return null;
  return { round: msg.round, name: msg.name };
}

/** Bremse gegen Nachrichten-Flut: höchstens "limit" Nachrichten pro "windowMs". */
export class RateLimit {
  constructor(limit = 400, windowMs = 10000) { this.limit = limit; this.windowMs = windowMs; this.start = 0; this.count = 0; }
  hit(now) {
    if (now - this.start > this.windowMs) { this.start = now; this.count = 0; }
    return ++this.count <= this.limit;
  }
}
