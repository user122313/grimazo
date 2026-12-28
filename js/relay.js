// Server für den Verbindungsaufbau zwischen zwei Geräten.
// STUN sagt einem Gerät nur, unter welcher Adresse es von außen erreichbar ist. Das reicht in vielen Netzen.
// TURN leitet alles um, wenn sich zwei Geräte nicht direkt finden (z. B. mobile Daten, 28.12.2026 am echten Handy so passiert).
// Die Zugänge dafür sind kurzlebig und kommen von einem eigenen kleinen Dienst mit Kostenbremse (grimazo/umleit-dienst).
// Hier stehen nie feste Zugangsdaten: Diese Datei kann jeder lesen. Gibt der Dienst nichts her, läuft alles wie bisher ohne TURN.
const DIENST = 'https://umleitung.grimazo.com/';
const GILT_MS = 2 * 3600e3;   // der Zugang läuft nach 3 Stunden ab, nach 2 wird ein neuer geholt
const PAUSE_MS = 20e3;        // kam nichts, frühestens nach 20 s wieder fragen
const WARTEN_MS = 4000;

const STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];

/** PeerJS liest dieses Objekt bei jeder neuen Verbindung. Deshalb wird es verändert und nie ersetzt. */
export const RTC = { iceServers: [...STUN] };

const echt = (x) => x && typeof x.username === 'string' && typeof x.credential === 'string' && Array.isArray(x.urls) && x.urls.length > 0 && x.urls.every((u) => /^turns?:/.test(u));
let bis = 0, laeuft = null;

/** Holt bei Bedarf einen Zugang. Scheitert nie, wartet höchstens 4 Sekunden. */
export function holeUmleitung(jetzt = Date.now()) {
  if (jetzt < bis) return Promise.resolve();
  if (!laeuft) laeuft = (async () => {
    const stopp = new AbortController(), uhr = setTimeout(() => stopp.abort(), WARTEN_MS);
    let turn = [];
    try {
      const r = await fetch(DIENST, { method: 'POST', credentials: 'omit', signal: stopp.signal });
      if (r.ok) { const d = await r.json(); if (d && Array.isArray(d.iceServers)) turn = d.iceServers.filter(echt).slice(0, 2); }
    } catch { /* ohne Umleitung weiter */ }
    clearTimeout(uhr);
    RTC.iceServers = [...STUN, ...turn];
    bis = jetzt + (turn.length ? GILT_MS : PAUSE_MS);
    laeuft = null;
  })();
  return laeuft;
}
