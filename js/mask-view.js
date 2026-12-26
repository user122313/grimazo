// Live-Maske am Handy: Frontkamera plus das Gesicht des Mitspielers als Netz darüber.
// Nutzt die Module aus dem Prototyp (Landmarker, Renderer, Glättung, Farbangleich).
import { MaskRenderer } from './renderer.js?v=db5b038f';
import { getLandmarker, officialTriangles, info } from './landmarker.js?v=db5b038f';
import { prepareFace, sampleSkin } from './face-store.js?v=db5b038f';
import { delaunayFaceTriangles, openMouth } from './mesh.js?v=db5b038f';

let meshCache = null; // Dreiecke des offiziellen Netzes mit offenem Mund (einmal berechnet)
import { LandmarkSmoother } from './smoothing.js?v=db5b038f';

export class LiveMask {
  /** onStats({ fps, ms, delegate, found }) kommt etwa zweimal pro Sekunde. */
  constructor({ canvas, video, onStats }) {
    this.canvas = canvas;
    this.video = video;
    this.onStats = onStats || (() => {});
    this.renderer = null;
    this.smoother = new LandmarkSmoother();
    this.skinCanvas = document.createElement('canvas');
    this.skinCtx = this.skinCanvas.getContext('2d', { willReadFrequently: true });
    this.landmarker = null;
    this.running = false;
    this.lastVideoTime = -1;
    this.stat = { t: 0, det: 0, ms: 0, found: false, n: 0 };
    this.frameHook = null;
  }

  _ensureRenderer() {
    if (!this.renderer) this.renderer = new MaskRenderer(this.canvas);
    return this.renderer;
  }

  /** Gesicht des Mitspielers laden. Geht auch ohne Kamera (zum Vorbereiten). */
  async setFace(face) {
    const r = this._ensureRenderer();
    const prepared = await prepareFace(face, { feather: 0.09, holes: true });
    if (!meshCache) { const official = officialTriangles(); if (official) meshCache = openMouth(official); }
    const tris = meshCache || openMouth(delaunayFaceTriangles(face.landmarks.map((p) => ({ x: p[0], y: p[1] }))));
    r.setFace(prepared, tris);
    r.resetGain();
    this.hasFace = true;
    return tris.length / 3;
  }

  clearFace() {
    this.hasFace = false;
    const r = this.renderer;
    if (!r) return;
    r.hasFace = false; r.updateVisibility();
    // Das fremde Gesicht auch aus dem Grafik-Speicher nehmen, nicht nur ausblenden
    const u = r.maskMat && r.maskMat.uniforms;
    if (r.faceTex) { r.faceTex.dispose(); r.faceTex = null; if (u && u.map) u.map.value = null; }
    if (r.lowTex) { r.lowTex.dispose(); r.lowTex = null; if (u && u.mapLow) u.mapLow.value = null; }
  }

  setMaskEnabled(on) { this._ensureRenderer().setMaskEnabled(on); }

  /** Startet die Schleife. Die Kamera muss schon laufen (video spielt). */
  async start() {
    const r = this._ensureRenderer();
    r.setBackground(this.video);
    this.smoother.setAspect(this.video.videoWidth / this.video.videoHeight);
    this.smoother.reset();
    this.sizeKey = this.video.videoWidth + 'x' + this.video.videoHeight;
    this.running = true;
    this.run = (this.run || 0) + 1;
    this._schedule(this.run);
    if (!this.landmarker) this.landmarker = await getLandmarker('VIDEO');
  }

  stop() {
    this.running = false;
    this.frameHook = null;
    if (this.renderer) this.renderer.clearPose();
  }

  /**
   * Ein Durchlauf pro neuem Kamerabild (nicht pro Bildschirm-Bild): spart am Handy die halbe Arbeit.
   * Browser ohne requestVideoFrameCallback bekommen die alte Schleife und prüfen selbst auf ein neues Bild.
   */
  _schedule(run) {
    const v = this.video;
    if (typeof v.requestVideoFrameCallback === 'function') {
      v.requestVideoFrameCallback((now) => { if (this.running && run === this.run) { this._schedule(run); this._frame(now, true); } });
    } else {
      requestAnimationFrame((now) => {
        if (!this.running || run !== this.run) return;
        this._schedule(run);
        const fresh = v.currentTime !== this.lastVideoTime;
        this.lastVideoTime = v.currentTime;
        if (fresh) this._frame(now, false);
      });
    }
  }

  _frame(now) {
    const v = this.video, r = this.renderer;
    if (v.readyState < 2 || !v.videoWidth) return;
    // Handy gedreht: Die Kamera liefert ein anderes Format. Fläche und Glättung neu einstellen, sonst verzerrt es.
    const sizeKey = v.videoWidth + 'x' + v.videoHeight;
    if (this.sizeKey && sizeKey !== this.sizeKey) {
      this.sizeKey = sizeKey;
      r.setBackground(v);
      this.smoother.setAspect(v.videoWidth / v.videoHeight);
      this.smoother.reset();
      if (this.onResize) this.onResize();
      return;
    }
    if (this.landmarker) {
      const t0 = performance.now();
      let lms = null;
      try {
        const res = this.landmarker.detectForVideo(v, t0);
        lms = res.faceLandmarks && res.faceLandmarks[0];
      } catch (err) {
        console.warn('Erkennung:', err);
      }
      this.stat.ms += performance.now() - t0;
      this.stat.det++;
      this.stat.found = !!lms;
      if (lms) {
        r.setLandmarks(this.smoother.filter(lms, t0));
        if (this.stat.n++ % 10 === 0) {
          const w = 160, h = Math.round((160 * v.videoHeight) / v.videoWidth);
          if (this.skinCanvas.width !== w || this.skinCanvas.height !== h) { this.skinCanvas.width = w; this.skinCanvas.height = h; }
          this.skinCtx.drawImage(v, 0, 0, w, h);
          r.setTargetSkin(sampleSkin(this.skinCtx, lms, w, h), 0.8);
        }
      } else {
        r.clearPose();
        this.smoother.reset();
      }
    }
    r.refreshBackground();
    r.render();
    if (this.frameHook) this.frameHook(); // Aufnahme: genau dieses Bild abgreifen
    if (now - this.stat.t > 500) {
      const dt = (now - this.stat.t) / 1000;
      this.onStats({
        fps: Math.round(this.stat.det / dt),
        ms: this.stat.det ? this.stat.ms / this.stat.det : 0,
        delegate: info.delegate.VIDEO,
        found: this.stat.found,
        ready: !!this.landmarker,
      });
      this.stat.t = now; this.stat.det = 0; this.stat.ms = 0;
    }
  }
}
