// Three.js-Szene: Hintergrund (Webcam oder Bild) plus Masken-Netz mit Foto-Textur.
import * as THREE from './lib-three.js?v=970f7d38';
import { ALL_POINTS } from './mesh.js?v=970f7d38';
import { targetGain } from './colormatch.js?v=970f7d38';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Die Maske soll nicht aufgeklebt aussehen. Dafür übernimmt sie Licht und Grundton vom echten Gesicht darunter:
// Farbe = Foto-Detail mal (weiches Live-Bild / weiches Foto). "Weich" heißt stark verwischt, etwa ein Viertel
// der Gesichtsbreite. Augenbrauen, Lippen, Bart bleiben vom Foto, Schatten und Hautton kommen vom Träger.
// Beide Bilder hängen über das Gesichts-Netz zusammen: derselbe Punkt im Gesicht wird verglichen.
const FRAG = /* glsl */ `
  uniform sampler2D map;
  uniform sampler2D mapLow;
  uniform sampler2D bg;
  uniform vec3 gain;
  uniform float opacity;
  uniform float lowMix;
  uniform float lodLow;
  uniform float lodBg;
  uniform vec2 stepLow;
  uniform vec2 stepBg;
  uniform vec2 res;
  varying vec2 vUv;

  vec3 soft(sampler2D s, vec2 uv, float lod, vec2 d) {
    vec3 c = textureLod(s, uv, lod).rgb * 0.36;
    c += textureLod(s, uv + vec2(d.x, 0.0), lod).rgb * 0.16;
    c += textureLod(s, uv - vec2(d.x, 0.0), lod).rgb * 0.16;
    c += textureLod(s, uv + vec2(0.0, d.y), lod).rgb * 0.16;
    c += textureLod(s, uv - vec2(0.0, d.y), lod).rgb * 0.16;
    return c;
  }

  void main() {
    vec4 t = texture2D(map, vUv);
    vec3 g = gain;
    if (lowMix > 0.0) {
      vec3 live = soft(bg, gl_FragCoord.xy / res, lodBg, stepBg);
      vec3 own = soft(mapLow, vUv, lodLow, stepLow);
      vec3 local = clamp((live + 0.03) / (own + 0.03), 0.3, 3.0);
      g = mix(gain, local, lowMix);
    }
    gl_FragColor = vec4(clamp(t.rgb * g, 0.0, 1.0), t.a * opacity);
  }
`;

/** Anteil der Gesichtsbreite, über den für "weich" gemittelt wird (pro Abtastpunkt). */
const SOFT_SHARE = 0.1;

export class MaskRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(1);
    // Keine Farbraum-Umrechnung: Pixel gehen 1:1 durch (Video sieht aus wie im Original)
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setClearColor(0x111111, 1);

    this.scene = new THREE.Scene();
    this.W = 1280; this.H = 720;
    this.camera = new THREE.OrthographicCamera(0, this.W, this.H, 0, 0.1, 10000);
    this.camera.position.set(0, 0, 3000);

    // Hintergrund
    this.bgMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false });
    this.bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.bgMat);
    this.bg.renderOrder = 0;
    this.bg.visible = false;
    this.scene.add(this.bg);

    // Masken-Netz
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(ALL_POINTS * 3);
    this.uv = new Float32Array(ALL_POINTS * 2);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2));
    this.maskMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        map: { value: null },
        mapLow: { value: null },
        bg: { value: null },
        gain: { value: new THREE.Vector3(1, 1, 1) },
        opacity: { value: 1 },
        lowMix: { value: 0 },
        lodLow: { value: 4 },
        lodBg: { value: 5 },
        stepLow: { value: new THREE.Vector2(0.03, 0.03) },
        stepBg: { value: new THREE.Vector2(0.03, 0.03) },
        res: { value: new THREE.Vector2(1280, 720) },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthTest: true,
      depthWrite: false,
      depthFunc: THREE.LessEqualDepth,
    });
    // Tiefen-Pass: schreibt nur die Tiefe (gleicher Vertex-Shader = identische Tiefe).
    // Danach malt der Farb-Pass pro Pixel nur das vorderste Dreieck. So wird bei
    // Deckkraft < 1 und Kopfdrehung (Nase über Wange) nichts doppelt geblendet.
    this.depthMat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
      side: THREE.DoubleSide,
      colorWrite: false,
      depthTest: true,
      depthWrite: true,
    });
    this.maskDepth = new THREE.Mesh(this.geo, this.depthMat);
    this.maskDepth.frustumCulled = false;
    this.maskDepth.renderOrder = 1;
    this.maskDepth.visible = false;
    this.scene.add(this.maskDepth);

    this.mask = new THREE.Mesh(this.geo, this.maskMat);
    this.mask.frustumCulled = false;
    this.mask.renderOrder = 2;
    this.mask.visible = false;
    this.scene.add(this.mask);

    this.maskEnabled = true;
    this.hasFace = false;
    this.hasPose = false;
    this.blend = 0.85; // wie stark Licht und Grundton vom echten Gesicht kommen (0 = gar nicht)
  }

  /** 0 = Maske behält ihre eigene Farbe (nur Helligkeit folgt), 1 = Licht und Grundton ganz vom Träger. */
  setBlend(v) { this.blend = Math.min(1, Math.max(0, v)); this._updateBlend(); }

  _updateBlend() {
    const u = this.maskMat.uniforms;
    u.lowMix.value = this.bgTex && this.lowTex ? this.blend : 0;
  }

  /** Bei Video: sagt dem Hintergrund, dass ein neues Kamerabild da ist. */
  refreshBackground() { if (this.bgTex && this.bgIsVideo) this.bgTex.needsUpdate = true; }

  setSize(W, H) {
    if (W === this.W && H === this.H && this.sized) return;
    this.sized = true;
    this.W = W; this.H = H;
    this.renderer.setSize(W, H, false);
    Object.assign(this.camera, { left: 0, right: W, top: H, bottom: 0 });
    this.camera.updateProjectionMatrix();
    this.bg.scale.set(W, H, 1);
    this.bg.position.set(W / 2, H / 2, -2000);
    this.maskMat.uniforms.res.value.set(W, H);
  }

  /** Hintergrund: <video> oder Canvas/Bild. */
  setBackground(source) {
    if (this.bgTex) this.bgTex.dispose();
    const isVideo = source instanceof HTMLVideoElement;
    const W = isVideo ? source.videoWidth : source.width;
    const H = isVideo ? source.videoHeight : source.height;
    this.bgTex = isVideo ? new THREE.VideoTexture(source) : new THREE.CanvasTexture(source);
    this.bgIsVideo = isVideo;
    this.bgTex.colorSpace = THREE.NoColorSpace;
    // Verkleinerungs-Stufen: daraus liest die Maske das "weiche" Live-Bild
    this.bgTex.minFilter = THREE.LinearMipmapLinearFilter;
    this.bgTex.generateMipmaps = true;
    this.bgMat.map = this.bgTex;
    this.maskMat.uniforms.bg.value = this.bgTex;
    this._updateBlend();
    this.bgMat.needsUpdate = true;
    this.bg.visible = true;
    this.setSize(W, H);
    this.hasPose = false;
  }

  /** prepared: Ergebnis von prepareFace(); triangles: Uint16Array mit Indizes. */
  setFace(prepared, triangles) {
    if (this.faceTex) this.faceTex.dispose();
    this.faceTex = new THREE.CanvasTexture(prepared.texture);
    this.faceTex.colorSpace = THREE.NoColorSpace;
    this.faceTex.minFilter = THREE.LinearMipmapLinearFilter;
    this.faceTex.anisotropy = 4;
    this.maskMat.uniforms.map.value = this.faceTex;
    // Das ganze Foto ohne Ausschnitt, für das "weiche" Foto (sonst würde der Rand ins Schwarze ziehen)
    if (this.lowTex) this.lowTex.dispose();
    this.lowTex = new THREE.CanvasTexture(prepared.photo);
    this.lowTex.colorSpace = THREE.NoColorSpace;
    this.lowTex.minFilter = THREE.LinearMipmapLinearFilter;
    const u = this.maskMat.uniforms;
    u.mapLow.value = this.lowTex;
    const texel = Math.max(1, prepared.faceWidth * SOFT_SHARE);
    u.lodLow.value = Math.log2(texel);
    u.stepLow.value.set(texel / prepared.photo.width, texel / prepared.photo.height);
    this._updateBlend();
    const lms = prepared.face.landmarks;
    for (let i = 0; i < ALL_POINTS; i++) {
      const p = lms[i] || lms[0];
      this.uv[i * 2] = p[0];
      this.uv[i * 2 + 1] = 1 - p[1]; // CanvasTexture ist vertikal gespiegelt (flipY)
    }
    this.geo.attributes.uv.needsUpdate = true;
    // Index-Puffer nur neu anlegen, wenn sich die Dreiecke ändern (sonst bleibt alter GPU-Puffer liegen)
    if (!this.geo.index || this.geo.index.array !== triangles) {
      this.geo.setIndex(new THREE.BufferAttribute(triangles, 1));
    }
    this.sourceSkin = prepared.skin;
    this.hasFace = true;
    this.updateVisibility();
  }

  /** Live-Landmarks: Float32Array [x,y,z,...] oder Array von {x,y,z} (normiert). */
  setLandmarks(lm) {
    const W = this.W, H = this.H;
    const flat = !(lm[0] && typeof lm[0] === 'object');
    const n = Math.min(ALL_POINTS, flat ? lm.length / 3 : lm.length);
    for (let i = 0; i < n; i++) {
      const x = flat ? lm[i * 3] : lm[i].x;
      const y = flat ? lm[i * 3 + 1] : lm[i].y;
      const z = flat ? lm[i * 3 + 2] : lm[i].z;
      this.pos[i * 3] = x * W;
      this.pos[i * 3 + 1] = (1 - y) * H;
      this.pos[i * 3 + 2] = -z * W; // kleiner z-Wert in MediaPipe = näher an der Kamera
    }
    this.geo.attributes.position.needsUpdate = true;
    // Breite des Gesichts im Live-Bild (Wange zu Wange): daraus die passende Verkleinerungs-Stufe
    const fw = Math.hypot(this.pos[234 * 3] - this.pos[454 * 3], this.pos[234 * 3 + 1] - this.pos[454 * 3 + 1]);
    const texel = Math.max(1, fw * SOFT_SHARE);
    const u = this.maskMat.uniforms;
    u.lodBg.value = Math.log2(texel);
    u.stepBg.value.set(texel / W, texel / H);
    this.hasPose = true;
    this.updateVisibility();
  }

  clearPose() { this.hasPose = false; this.updateVisibility(); }

  setMaskEnabled(on) { this.maskEnabled = on; this.updateVisibility(); }
  setOpacity(v) { this.maskMat.uniforms.opacity.value = v; }

  /**
   * Farbangleich: Helligkeit folgt dem Live-Bild fast ganz, der Farbstich nur begrenzt
   * (siehe colormatch.js). Sanft nachgeführt, damit nichts flackert.
   */
  setTargetSkin(target, tintStrength = 0.8) {
    if (!this.sourceSkin || !target) return;
    const g = this.maskMat.uniforms.gain.value;
    const [r, gr, b] = targetGain(this.sourceSkin, target, tintStrength);
    const k = 0.25;
    g.x += (r - g.x) * k;
    g.y += (gr - g.y) * k;
    g.z += (b - g.z) * k;
  }

  resetGain() { this.maskMat.uniforms.gain.value.set(1, 1, 1); }

  updateVisibility() {
    this.mask.visible = this.maskEnabled && this.hasFace && this.hasPose;
    this.maskDepth.visible = this.mask.visible;
  }

  render() { this.renderer.render(this.scene, this.camera); }

  /**
   * Aktuelles Bild als PNG-Blob, so wie es auf dem Schirm aussieht (optional gespiegelt),
   * mit eingebranntem KI-Label. Rendert direkt davor und kopiert sofort (kein preserveDrawingBuffer nötig).
   */
  snapshot({ mirror = false, label = 'KI-Face-Swap · GRIMAZO' } = {}) {
    this.render();
    const src = this.canvas;
    const out = document.createElement('canvas');
    out.width = src.width; out.height = src.height;
    const ctx = out.getContext('2d');
    ctx.save();
    if (mirror) { ctx.translate(out.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(src, 0, 0);
    ctx.restore();
    if (label) {
      const fs = Math.max(12, Math.round(out.height * 0.028));
      ctx.font = `600 ${fs}px system-ui, sans-serif`;
      const padX = Math.round(fs * 0.7), padY = Math.round(fs * 0.45);
      const w = Math.ceil(ctx.measureText(label).width) + padX * 2;
      const h = fs + padY * 2;
      const x = Math.round((out.width - w) / 2);
      const y = out.height - h - Math.round(out.height * 0.02);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, h / 2); else ctx.rect(x, y, w, h);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, out.width / 2, y + h / 2);
    }
    return new Promise((resolve) => out.toBlob(resolve, 'image/png'));
  }
}
