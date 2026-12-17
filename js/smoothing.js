// Glättung der 478 Gesichtspunkte, damit die Maske nicht zittert und trotzdem nicht hinterherhängt.
//
// Idee: Die Bewegung wird in zwei Teile zerlegt.
// 1) Lage des Kopfes im Bild: Mitte, Größe, Drehung. Das ist der Mittelwert über alle Punkte,
//    rauscht deshalb kaum und wird nur wenig geglättet. So klebt die Maske am Kopf, auch wenn man sich schnell bewegt.
// 2) Form des Gesichts (jeder Punkt relativ zur Lage). Die zittert pro Punkt und wird stark geglättet,
//    solange sie ruhig ist, und wenig, sobald sich etwas schnell ändert (Mund auf, Augenbraue hoch).
// Beide Teile nutzen den One-Euro-Filter: ruhig = stark glätten, schnell = wenig glätten.

const alpha = (cutoff, dt) => {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
};

export class LandmarkSmoother {
  constructor({
    minCutoff = 0.5, beta = 12, dCutoff = 1.0, dead = 0.15,       // Form
    poseMinCutoff = 0.8, poseBeta = 400, poseDead = 0.006,        // Lage
    aspect = 1,
  } = {}) {
    // dead / poseDead: Tempo, das noch als Rauschen gilt und die Glättung nicht lockert
    Object.assign(this, { minCutoff, beta, dCutoff, dead, poseMinCutoff, poseBeta, poseDead, aspect });
    this.reset();
  }

  /** Seitenverhältnis des Bildes (Breite / Höhe). Nötig, damit eine Drehung eine Drehung bleibt. */
  setAspect(aspect) {
    if (aspect > 0 && Number.isFinite(aspect) && Math.abs(aspect - this.aspect) > 1e-3) { this.aspect = aspect; this.reset(); }
  }

  reset() {
    this.shape = null;   // geglättete Form (Mitte 0, Größe 1), x,y,z pro Punkt
    this.dShape = null;  // geglättete Änderung der Form
    this.pose = null;    // geglättet: [cx, cy, cz, a, b]  (a, b = Größe mal cos/sin der Drehung)
    this.dPose = null;
    this.out = null;
    this.lastT = 0;
  }

  /**
   * landmarks: Array von {x,y,z} (normiert auf Bildbreite und Bildhöhe); tMs: Zeit in Millisekunden.
   * Gibt ein Float32Array [x0,y0,z0, x1,...] in denselben Einheiten zurück.
   */
  filter(landmarks, tMs) {
    const n = landmarks.length;
    const A = this.aspect;
    if (!this.out || this.out.length !== n * 3) { this.reset(); this.out = new Float32Array(n * 3); }

    // Mitte (in Einheiten der Bildhöhe, damit x und y gleich lang sind)
    let cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < n; i++) { cx += landmarks[i].x * A; cy += landmarks[i].y; cz += landmarks[i].z * A; }
    cx /= n; cy /= n; cz /= n;

    if (!this.shape) {
      // Erstes Bild: Form und Lage direkt übernehmen
      let s = 0;
      for (let i = 0; i < n; i++) { const dx = landmarks[i].x * A - cx, dy = landmarks[i].y - cy; s += dx * dx + dy * dy; }
      s = Math.sqrt(s / n) || 1e-6;
      this.shape = new Float32Array(n * 3);
      this.dShape = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        this.shape[i * 3] = (landmarks[i].x * A - cx) / s;
        this.shape[i * 3 + 1] = (landmarks[i].y - cy) / s;
        this.shape[i * 3 + 2] = (landmarks[i].z * A - cz) / s;
      }
      this.pose = [cx, cy, cz, s, 0];
      this.dPose = [0, 0, 0, 0, 0];
      this.lastT = tMs;
      return this._compose(n);
    }

    const dt = Math.min(0.25, Math.max(1e-3, (tMs - this.lastT) / 1000));
    this.lastT = tMs;
    const S = this.shape;

    // Beste Lage (Größe und Drehung), die die geglättete Form auf die neuen Punkte legt
    let sa = 0, sb = 0, ss = 0;
    for (let i = 0; i < n; i++) {
      const qx = landmarks[i].x * A - cx, qy = landmarks[i].y - cy;
      const px = S[i * 3], py = S[i * 3 + 1];
      sa += px * qx + py * qy;
      sb += px * qy - py * qx;
      ss += px * px + py * py;
    }
    const a = sa / ss, b = sb / ss;
    const s2 = a * a + b * b || 1e-12;
    const s = Math.sqrt(s2);

    // Form: neue Punkte zurück in die Ruhelage drehen, dann pro Koordinate filtern
    const aD = alpha(this.dCutoff, dt);
    const D = this.dShape;
    for (let i = 0; i < n; i++) {
      const qx = landmarks[i].x * A - cx, qy = landmarks[i].y - cy, qz = landmarks[i].z * A - cz;
      const r = [(a * qx + b * qy) / s2, (-b * qx + a * qy) / s2, qz / s];
      for (let k = 0; k < 3; k++) {
        const j = i * 3 + k;
        D[j] = aD * ((r[k] - S[j]) / dt) + (1 - aD) * D[j];
        const al = alpha(this.minCutoff + this.beta * Math.max(0, Math.abs(D[j]) - this.dead), dt);
        S[j] += al * (r[k] - S[j]);
      }
    }

    // Lage: wenig glätten, bei Bewegung fast gar nicht
    const raw = [cx, cy, cz, a, b];
    for (let k = 0; k < 5; k++) {
      this.dPose[k] = aD * ((raw[k] - this.pose[k]) / dt) + (1 - aD) * this.dPose[k];
      const al = alpha(this.poseMinCutoff + this.poseBeta * Math.max(0, Math.abs(this.dPose[k]) - this.poseDead), dt);
      this.pose[k] += al * (raw[k] - this.pose[k]);
    }
    return this._compose(n);
  }

  _compose(n) {
    const [cx, cy, cz, a, b] = this.pose;
    const s = Math.hypot(a, b);
    const A = this.aspect, S = this.shape, out = this.out;
    for (let i = 0; i < n; i++) {
      const px = S[i * 3], py = S[i * 3 + 1];
      out[i * 3] = (cx + a * px - b * py) / A;
      out[i * 3 + 1] = cy + b * px + a * py;
      out[i * 3 + 2] = (cz + s * S[i * 3 + 2]) / A;
    }
    return out;
  }
}
