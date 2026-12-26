// Ergebnis als Bild fürs Teilen (26.12.2026). Freiwillig: Das Bild entsteht nur auf diesem Handy und geht nirgends hin, bevor jemand selbst auf „Teilen“ tippt.
import { bild, spielName } from './kern.js?v=db5b038f';
import { zaehl } from '../zaehler.js?v=db5b038f';
const W = 1080, H = 1920; // Story-Format. Oben 250 und unten 340 Punkte bleiben ohne Text, dort liegen die Knöpfe der Apps.
const zeilen = (c, text, breite, groesse, max) => { for (let g = groesse; ; g -= 6) { c.font = `800 ${g}px Outfit, system-ui, sans-serif`; const l = []; let z = ''; for (const w of text.split(' ')) { const n = z ? z + ' ' + w : w; if (c.measureText(n).width > breite && z) { l.push(z); z = w; } else z = n; } l.push(z); if ((l.length <= max && l.every((x) => c.measureText(x).width <= breite)) || g < 50) return { l, g }; } };
const kasten = (c, x, y, b, h, r, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, b, h, r); c.fill(); };
/** o: { id, titel, bildname, liste: [[Name, Wert]], rot: so viele Zeilen oben sind Verlierer, letzter: der Letzte hat verloren und muss immer drauf } */
export async function male(o) {
  const l = document.createElement('canvas'), c = l.getContext('2d'), s = getComputedStyle(document.body), ak = s.getPropertyValue('--ak').trim() || '#fff', at = s.getPropertyValue('--at').trim() || '#151517'; l.width = W; l.height = H;
  const i = bild(`bilder/eins/${o.bildname}.webp`); await Promise.all([i.decode(), document.fonts ? document.fonts.load('800 80px Outfit').catch(() => {}) : 0]);
  c.fillStyle = '#151517'; c.fillRect(0, 0, W, H); const v = c.createRadialGradient(W / 2, 620, 60, W / 2, 620, 900); v.addColorStop(0, ak); v.addColorStop(1, 'transparent'); c.globalAlpha = 0.35; c.fillStyle = v; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
  const bh = 800, by = 150, q = i.naturalWidth * (bh / W); c.save(); c.beginPath(); c.roundRect(60, by, W - 120, bh, 70); c.clip(); c.drawImage(i, 0, Math.max(0, (i.naturalHeight - q) * 0.04), i.naturalWidth, Math.min(q, i.naturalHeight), 60, by, W - 120, bh); const u = c.createLinearGradient(0, by + bh * 0.62, 0, by + bh); u.addColorStop(0, 'rgba(21,21,23,0)'); u.addColorStop(1, 'rgba(21,21,23,.96)'); c.fillStyle = u; c.fillRect(60, by, W - 120, bh); c.restore();
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const t = zeilen(c, o.titel, W - 150, 104, 2); let y = by + bh + 34 + (t.l.length === 1 ? t.g * 0.4 : 0); c.fillStyle = '#fff'; for (const z of t.l) { y += t.g * 0.98; c.fillText(z, W / 2, y - t.g * 0.55); }
  y -= t.g * 0.2; const hz = 72, fy = 1560, platz = Math.floor((fy - 26 - y) / (hz + 10)), zeig = o.liste.length <= platz ? o.liste : o.letzter ? [...o.liste.slice(0, platz - 1), o.liste[o.liste.length - 1]] : o.liste.slice(0, platz); zeig.forEach(([n, w], k) => { const r = k < (o.rot || 0) || (o.letzter && k === zeig.length - 1), oben = y + k * (hz + 10); kasten(c, 110, oben, W - 220, hz, hz / 2, r ? '#f01a30' : '#2b2b31'); c.fillStyle = '#fff'; c.font = '700 40px Outfit, system-ui, sans-serif'; c.textAlign = 'left'; c.fillText(n, 150, oben + 50); c.textAlign = 'right'; c.fillText(w, W - 150, oben + 50); });
  c.textAlign = 'center'; c.font = '700 38px Outfit, system-ui, sans-serif'; const fuss = `${spielName || 'Partyspiele'} · grimazo.com`, fb = c.measureText(fuss).width + 90; kasten(c, (W - fb) / 2, fy, fb, 84, 42, ak); c.fillStyle = at; c.fillText(fuss, W / 2, fy + 55);
  return new Promise((ja, nein) => l.toBlob((b) => (b ? ja(b) : nein(new Error('Bild geht nicht'))), 'image/jpeg', 0.9));
}
/** Malt das Bild schon vorher, damit beim Antippen sofort das Teilen-Menü aufgeht (das iPhone verlangt das). */
export function teiler(o) {
  let b = null, fehler = false; const los = () => male(o).then((x) => { b = x; }).catch(() => { fehler = true; }); setTimeout(los, 700);
  return async (k) => {
    if (!b) { await los(); if (fehler || !b) { if (k) k.textContent = 'Geht hier nicht'; return; } }
    const f = new File([b], 'grimazo-ergebnis.jpg', { type: 'image/jpeg' });
    try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); zaehl('geteilt', o.id); return; } } catch (x) { if (x && x.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); zaehl('geteilt', o.id);
  };
}
