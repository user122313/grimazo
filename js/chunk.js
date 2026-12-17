// Große Nachrichten (Selfie) in kleine Stücke teilen.
// Grund: Ein WebRTC-Datenkanal verträgt je nach Browser nur etwa 16 KB pro Nachricht sicher.

export const CHUNK_CHARS = 12000;
/** Eine halb fertige Nachricht, die so lange kein Stück mehr bekam, wird verworfen. */
const STALE_MS = 60000;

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
  /** maxOpen: so viele halb fertige Nachrichten dürfen gleichzeitig offen sein. Die älteste fliegt raus. */
  constructor(maxParts = 150, maxOpen = 9) { this.parts = new Map(); this.maxParts = maxParts; this.maxOpen = maxOpen; }

  feed(msg) {
    if (!msg || msg.t !== '#') return msg || null;
    if (!Number.isInteger(msg.n) || msg.n < 1 || msg.n > this.maxParts || typeof msg.id !== 'string' || typeof msg.d !== 'string' || msg.d.length > CHUNK_CHARS * 2 || !Number.isInteger(msg.i) || msg.i < 0 || msg.i >= msg.n) return null;
    let entry = this.parts.get(msg.id);
    if (!entry) {
      // Halbe Reste wegwerfen: was seit einer Minute kein Stück mehr bekam, und das Älteste, wenn zu viel offen ist
      const now = Date.now();
      for (const [id, e] of this.parts) if (now - e.at > STALE_MS) this.parts.delete(id);
      while (this.parts.size >= this.maxOpen) this.parts.delete(this.parts.keys().next().value);
      entry = { got: 0, list: new Array(msg.n), at: now };
      this.parts.set(msg.id, entry);
    }
    if (entry.list.length !== msg.n) return null;
    if (entry.list[msg.i] === undefined) { entry.list[msg.i] = String(msg.d); entry.got++; entry.at = Date.now(); }
    if (entry.got < msg.n) return null;
    this.parts.delete(msg.id);
    try { return JSON.parse(entry.list.join('')); } catch { return null; }
  }
}
