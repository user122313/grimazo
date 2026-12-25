// Nimmt die Maske als kurzen Clip auf. Der Clip liegt nur im Speicher dieser Seite und geht nur an den Host.
// Das Bild wird auf eine kleine Zeichenfläche kopiert und bekommt dort das Pflicht-Label eingebrannt.
// Erst dann geht es in die Aufnahme. Der Clip ist nicht gespiegelt: Am Handy sieht man sich wie im Spiegel,
// die anderen sehen im Clip aber das Gesicht so, wie sie es kennen.
import { AI_LABEL } from './game.js?v=d3826eec';

const LONG_SIDE = 854;            // 480 x 854 bei Hochkant
const VIDEO_BITS = 1100000;       // ca. 2 MB für 15 Sekunden
const AUDIO_BITS = 64000;
const MIMES = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4'];

export function pickMime() {
  if (typeof MediaRecorder !== 'function') return '';
  return MIMES.find((m) => MediaRecorder.isTypeSupported(m)) || '';
}

export function recordingPossible() {
  return !!pickMime() && typeof HTMLCanvasElement.prototype.captureStream === 'function';
}

const even = (v) => Math.max(2, Math.round(v / 2) * 2);

export class ClipRecorder {
  /** source: die Zeichenfläche mit Kamera und Maske. audioTrack: Mikrofon oder null. */
  constructor({ source, audioTrack = null, mirror = false, label = AI_LABEL }) {
    this.source = source;
    this.mirror = mirror;
    this.label = label;
    const scale = Math.min(1, LONG_SIDE / Math.max(source.width, source.height));
    this.canvas = document.createElement('canvas');
    this.canvas.width = even(source.width * scale);
    this.canvas.height = even(source.height * scale);
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.mime = pickMime();
    this.stream = this.canvas.captureStream(30);
    if (audioTrack) this.stream.addTrack(audioTrack);
    this.chunks = [];
    this.rec = new MediaRecorder(this.stream, { mimeType: this.mime, videoBitsPerSecond: VIDEO_BITS, audioBitsPerSecond: AUDIO_BITS });
    this.rec.addEventListener('dataavailable', (e) => { if (e.data && e.data.size) this.chunks.push(e.data); });
    this.frames = 0;
    this.wantStart = false;
    // Kein Bild hier: Die WebGL-Fläche ist außerhalb des Render-Schritts leer, das erste Bild wäre schwarz.
  }

  /** Nach jedem fertigen Bild der Maske aufrufen. */
  drawFrame() {
    const { ctx, canvas, source } = this;
    const w = canvas.width, h = canvas.height;
    ctx.save();
    if (this.mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(source, 0, 0, w, h);
    ctx.restore();
    drawLabel(ctx, w, h, this.label);
    this.frames++;
    if (this.wantStart) this._begin();
  }

  /** Startet mit dem nächsten fertigen Bild der Maske, damit der Clip nicht mit einem schwarzen Bild beginnt. */
  start() {
    this.wantStart = true;
    this.startTimer = setTimeout(() => this._begin(), 400); // falls gerade kein Bild kommt
  }

  _begin() {
    clearTimeout(this.startTimer);
    if (!this.wantStart) return;
    this.wantStart = false;
    if (this.rec.state === 'inactive') { try { this.rec.start(1000); } catch (err) { console.warn('Aufnahme startet nicht:', err); } }
  }

  /** Beendet die Aufnahme. Gibt den Clip als Blob zurück (oder null, wenn nichts aufgenommen wurde). */
  stop() {
    clearTimeout(this.startTimer);
    this.wantStart = false;
    return new Promise((resolve) => {
      const done = () => {
        for (const t of this.stream.getVideoTracks()) t.stop();
        resolve(this.chunks.length ? new Blob(this.chunks, { type: this.mime.split(';')[0] }) : null);
      };
      if (this.rec.state === 'inactive') return done();
      this.rec.addEventListener('stop', done, { once: true });
      try { this.rec.stop(); } catch { done(); }
    });
  }
}

/** Das Label „KI-Face-Swap · GRIMAZO“ unten in die Mitte malen. */
export function drawLabel(ctx, w, h, label) {
  if (!label) return;
  const fs = Math.max(13, Math.round(h * 0.026));
  ctx.font = `600 ${fs}px system-ui, sans-serif`;
  const padX = Math.round(fs * 0.75), padY = Math.round(fs * 0.45);
  const bw = Math.ceil(ctx.measureText(label).width) + padX * 2;
  const bh = fs + padY * 2;
  const x = Math.round((w - bw) / 2);
  const y = h - bh - Math.round(h * 0.022);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, bw, bh, bh / 2); else ctx.rect(x, y, bw, bh);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w / 2, y + bh / 2 + 1);
}

/** Blob in Base64 (ohne „data:“-Vorsatz), damit er als Text durch die Verbindung passt. */
export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => { const s = String(r.result); resolve(s.slice(s.indexOf(',') + 1)); };
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
