// Mikrofon und Rückwärts-Ton für „Rückwärts“ (26.12.2026). Alles bleibt im Speicher dieses Handys: kein Server, keine Datei.
import { werk } from './klang.js?v=7b364ddc';
import { zuschneiden, kurzname } from './regeln.js?v=7b364ddc';

/** iPhone: ohne das läuft der Ton nach einer Aufnahme leise aus der Hörmuschel. 'auto' = wieder wie vorher. */
export const sitzung = (typ) => { try { if (navigator.audioSession) navigator.audioSession.type = typ; } catch { /* nur Safari kennt das */ } };
export const kannAufnehmen = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && kannTon());
const kannTon = () => !!(window.AudioContext || window.webkitAudioContext);

/** Startet sofort. Liefert { stop(), pegel() 0 bis 1, fertig: Promise auf den geputzten Ton oder null, wenn nichts zu hören war }. Wirft, wenn das Mikrofon gesperrt ist. */
export async function aufnehmen() {
  if (!kannAufnehmen()) throw new Error('kein Mikrofon');
  sitzung('play-and-record');
  let strom; try { strom = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); } catch (e) { sitzung('playback'); throw e; }
  const { ac } = werk(); if (ac.state !== 'running') await Promise.race([ac.resume(), new Promise((r) => setTimeout(r, 400))]);
  const q = ac.createMediaStreamSource(strom), an = ac.createAnalyser(), d = new Uint8Array(1024), teile = []; an.fftSize = 1024; q.connect(an);
  const zu = () => { try { q.disconnect(); } catch { /* schon weg */ } strom.getTracks().forEach((t) => t.stop()); sitzung('playback'); };
  let rec; try { rec = new MediaRecorder(strom); } catch (e) { zu(); throw e; }
  const fertig = new Promise((ja) => {
    rec.ondataavailable = (e) => { if (e.data && e.data.size) teile.push(e.data); };
    rec.onerror = () => { zu(); ja(null); };
    rec.onstop = async () => { zu(); try { const b = await new Blob(teile, { type: rec.mimeType }).arrayBuffer(); ja(putzen(await lesen(b))); } catch { ja(null); } };
  });
  rec.start();
  return { fertig, stop() { if (rec.state !== 'inactive') rec.stop(); }, pegel() { an.getByteTimeDomainData(d); let s = 0; for (const x of d) s += ((x - 128) / 128) ** 2; return Math.min(1, Math.sqrt(s / d.length) * 7); } };
}

/** Alte Safaris kennen nur die Rückruf-Form, neue geben zusätzlich ein Versprechen zurück. */
const lesen = (b) => new Promise((ja, nein) => { if (!kannTon()) return nein(new Error('kein Ton')); const v = werk().ac.decodeAudioData(b, ja, nein); if (v && v.catch) v.catch(nein); });
const puffer = (daten, rate) => { const b = werk().ac.createBuffer(1, daten.length, rate); b.copyToChannel(daten, 0); return b; };
const putzen = (b) => { const o = zuschneiden(b.getChannelData(0), b.sampleRate); return o && puffer(o, b.sampleRate); };
export const umdrehen = (b) => puffer(b.getChannelData(0).slice().reverse(), b.sampleRate);

export const satzTon = (text) => fetch(`sfx/satz/${kurzname(text)}.mp3`).then((r) => { if (!r.ok) throw new Error('fehlt'); return r.arrayBuffer(); }).then(lesen).then((b) => putzen(b) || b);

let jetzt = null;
export const still = () => { if (jetzt) { const q = jetzt; jetzt = null; q.onended = null; try { q.stop(); } catch { /* schon aus */ } } };
/** Spielt laut ab. danach() auch dann, wenn der Browser gar keinen Ton macht. */
export function abspielen(b, danach = () => {}) {
  still(); const { ac, raus } = werk(); let da = false; const ende = () => { if (!da) { da = true; if (jetzt === q) jetzt = null; danach(); } };
  const q = ac.createBufferSource(); q.buffer = b; q.connect(raus); q.onended = ende; jetzt = q; if (ac.state !== 'running') ac.resume().catch(() => {}); q.start(); const uhr = setTimeout(ende, b.duration * 1000 + 900); return () => { clearTimeout(uhr); da = true; still(); };
}
