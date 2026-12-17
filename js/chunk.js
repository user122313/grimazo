// Große Nachrichten (Selfie) in kleine Stücke teilen.
// Grund: Ein WebRTC-Datenkanal verträgt je nach Browser nur etwa 16 KB pro Nachricht sicher.

export const CHUNK_CHARS = 12000;

let counter = 0;

/** Macht aus einem Objekt eine Liste von Nachrichten, die einzeln gesendet werden. */
export function pack(obj, size = CHUNK_CHARS) {
  const json = JSON.stringify(obj);
  if (json.length <= size) return [obj];
  const id = Date.now().toString(36) + '-' + (counter++).toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36);
  const n = Math.ceil(json.length / size);
  const out = [];
  for (let i = 0; i < n; i++) out.push({ t: '#', id, i, n, d: json.slice(i * size, (i + 1) * size) });
  return out;
}

/** Setzt Stücke wieder zusammen. feed() gibt das fertige Objekt zurück oder null, solange Teile fehlen. */
export class Unpacker {
  /** maxParts begrenzt die Größe einer Nachricht (150 Stücke = ca. 1,8 MB). Schutz gegen Müll-Daten. */
  constructor(maxParts = 150) { this.parts = new Map(); this.maxParts = maxParts; }

  feed(msg) {
    if (!msg || msg.t !== '#') return msg || null;
    if (!Number.isInteger(msg.n) || msg.n < 1 || msg.n > this.maxParts || typeof msg.id !== 'string' || typeof msg.d !== 'string' || msg.d.length > CHUNK_CHARS * 2 || !Number.isInteger(msg.i) || msg.i < 0 || msg.i >= msg.n) return null;
    let entry = this.parts.get(msg.id);
    if (!entry) {
      if (this.parts.size > 8) this.parts.clear(); // halbe Reste nach Abbruch wegwerfen
      entry = { got: 0, list: new Array(msg.n) };
      this.parts.set(msg.id, entry);
    }
    if (entry.list.length !== msg.n) return null;
    if (entry.list[msg.i] === undefined) { entry.list[msg.i] = String(msg.d); entry.got++; }
    if (entry.got < msg.n) return null;
    this.parts.delete(msg.id);
    try { return JSON.parse(entry.list.join('')); } catch { return null; }
  }
}
