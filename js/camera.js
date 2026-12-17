// Frontkamera starten und stoppen. Geht nur über https oder http://localhost.

let stream = null;

export function cameraPossible() {
  return window.isSecureContext && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}

/** Übersetzt Kamera-Fehler in einen Satz, mit dem man etwas anfangen kann. */
export function cameraErrorText(err) {
  if (!window.isSecureContext) return 'Die Kamera geht nur über https. Öffne die Seite über den QR-Code am großen Bildschirm.';
  const name = err && err.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Die Kamera ist gesperrt. Erlaube sie in den Einstellungen des Browsers für diese Seite und lade neu.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Keine Kamera gefunden.';
  if (name === 'NotReadableError' || name === 'AbortError') return 'Die Kamera wird gerade von einer anderen App benutzt. Schließ sie und versuch es nochmal.';
  return 'Die Kamera ließ sich nicht starten (' + (name || 'unbekannter Fehler') + ').';
}

/**
 * withMic: auch das Mikrofon holen (für den Clip). Sagt der Spieler beim Mikrofon nein,
 * läuft die Kamera trotzdem, nur ohne Ton.
 */
export async function startCamera(video, { withMic = false } = {}) {
  if (!cameraPossible()) throw Object.assign(new Error('unsicher'), { name: 'SecurityError' });
  if (stream && withMic && !stream.getAudioTracks().length) stopCamera(null);
  if (!stream) {
    const videoWish = { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } };
    if (withMic) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: videoWish, audio: { echoCancellation: true, noiseSuppression: true } });
      } catch (err) {
        console.warn('Mit Mikrofon ging es nicht, versuche ohne:', err && err.name);
      }
    }
    if (!stream) stream = await navigator.mediaDevices.getUserMedia({ video: videoWish, audio: false });
  }
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  await video.play();
  if (!video.videoWidth) await new Promise((r) => video.addEventListener('loadedmetadata', r, { once: true }));
  return stream;
}

export function stopCamera(video) {
  if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  if (video) video.srcObject = null;
}

export function cameraRunning() { return !!stream; }

/** Die Tonspur des laufenden Streams (oder null, wenn kein Mikrofon erlaubt wurde). */
export function micTrack() {
  const t = stream && stream.getAudioTracks()[0];
  return t && t.readyState === 'live' ? t : null;
}
