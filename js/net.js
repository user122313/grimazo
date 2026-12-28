// Verbindung über PeerJS (WebRTC). Stern: jeder Spieler spricht nur mit dem Host.
// Der PeerJS-Server vermittelt nur den Verbindungsaufbau. Fotos laufen direkt von Gerät zu Gerät.
// "Peer" kommt als globale Variable aus peerjs.min.js (siehe HTML).
import { pack, Unpacker } from './chunk.js?v=45d5733b';
import { hostPeerId } from './game.js?v=45d5733b';
import { RTC, holeUmleitung } from './relay.js?v=45d5733b';

const PEER_OPTIONS = { debug: 1, config: RTC };
const PING_EVERY_MS = 2000;
const DEAD_AFTER_MS = 8000;
const CONNECT_TIMEOUT_MS = 9000;
// Erstes Verbinden: nach 20 s sagen, was los ist, nach 60 s aufhören. Gezählt in Takten von PING_EVERY_MS,
// damit ein gesperrtes Handy die Zeit nicht aufbraucht.
const SLOW_AFTER_TICKS = 10;
const GIVE_UP_TICKS = 30;
// Große Nachrichten (Clip): Der Empfänger bestätigt alle paar Stücke. So sieht das Handy den Fortschritt,
// und beide Seiten wissen, dass der andere noch da ist, auch wenn der Versand eine halbe Minute dauert.
const ACK_EVERY = 8;
const NO_HELLO_MS = 45000;          // so lange darf eine Verbindung offen sein, ohne Spieler zu werden
const BIG_MAX_PARTS = 1400;         // 1400 Stücke = ca. 16 MB Text (12 MB Video)
const BIG_STALL_MS = 45000;         // so lange darf zwischen zwei Bestätigungen nichts kommen
const PARTS_PER_10S = 4000;         // Bremse gegen Stück-Flut

function sendPacked(conn, obj) {
  if (!conn || !conn.open) return false;
  try {
    for (const part of pack(obj)) conn.send(part);
    return true;
  } catch (err) {
    console.warn('Senden ging nicht:', err);
    return false;
  }
}

// Fehler, nach denen ein neuer Versuch sinnvoll ist (Netz oder Server kurz weg).
const RETRY_ERRORS = new Set(['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected', 'webrtc', 'negotiation-failed', 'connection-error']);
const FATAL_ERRORS = new Set(['browser-incompatible', 'ssl-unavailable', 'invalid-id', 'invalid-key']);

// ---------- Host ----------

export class HostNet {
  /**
   * onStatus(status, info): 'online' | 'reconnecting' | 'error'
   * onMessage(conn, msg), onDisconnect(conn)
   */
  constructor({ code, onStatus, onMessage, onDisconnect, onActivity }) {
    this.code = code;
    this.onStatus = onStatus || (() => {});
    this.onMessage = onMessage || (() => {});
    this.onDisconnect = onDisconnect || (() => {});
    this.onActivity = onActivity || (() => {}); // ein Stück einer großen Nachricht kam an
    this.peer = null;
    this.conns = new Set();
    this.known = new WeakSet(); // Verbindungen, die zu einem Spieler im Raum gehören
    this.stopped = false;
  }

  /** Öffnet den Raum. Lehnt ab mit err.type === 'unavailable-id', wenn der Code schon vergeben ist. */
  open() {
    holeUmleitung(); // früh holen: PeerJS antwortet auf einen Spieler sofort, dann muss der Zugang schon da sein
    clearInterval(this._um);
    this._um = setInterval(() => { if (this.stopped) clearInterval(this._um); else holeUmleitung(); }, 60000);
    return new Promise((resolve, reject) => {
      let settled = false;
      const peer = new Peer(hostPeerId(this.code), PEER_OPTIONS);
      this.peer = peer;
      peer.on('open', () => {
        this.onStatus('online');
        if (!settled) { settled = true; resolve(); }
      });
      peer.on('connection', (conn) => this._wire(conn));
      peer.on('disconnected', () => {
        if (this.stopped || peer.destroyed) return;
        this.onStatus('reconnecting');
        this._reconnectSoon();
      });
      peer.on('error', (err) => {
        if (!settled && (err.type === 'unavailable-id' || FATAL_ERRORS.has(err.type))) {
          settled = true;
          peer.destroy();
          reject(err);
          return;
        }
        if (!settled && RETRY_ERRORS.has(err.type)) {
          // Server gerade nicht erreichbar: als Fehler melden, der Aufrufer versucht es nochmal.
          settled = true;
          peer.destroy();
          reject(err);
          return;
        }
        if (err.type === 'peer-unavailable') return; // betrifft den Host nicht
        // Beim Neu-Verbinden ist der Raumcode vergeben: Ein anderes Gerät hat den Raum übernommen.
        if (err.type === 'unavailable-id') { this.stopped = true; clearTimeout(this._rt); this.onStatus('lost'); return; }
        console.warn('PeerJS (Host):', err.type, err.message);
        if (RETRY_ERRORS.has(err.type) && !this.stopped) { this.onStatus('reconnecting'); this._reconnectSoon(); }
      });
    });
  }

  _reconnectSoon() {
    clearTimeout(this._rt);
    this._rt = setTimeout(() => {
      if (this.stopped || !this.peer || this.peer.destroyed) return;
      if (this.peer.disconnected) {
        try { this.peer.reconnect(); } catch (err) { console.warn(err); }
        this._reconnectSoon(); // prüft nach, bis 'open' kommt
      }
    }, 2000);
  }

  _wire(conn) {
    const unpacker = new Unpacker(BIG_MAX_PARTS, 2); // ein Handy schickt höchstens Selfie und Clip gleichzeitig
    const flood = { start: 0, count: 0 };
    this.conns.add(conn);
    // Wer sich nicht als Spieler meldet, fliegt nach kurzer Zeit raus (45 s decken auch das Warten auf "Reinlassen").
    setTimeout(() => { if (this.conns.has(conn) && !this.known.has(conn)) this.closeConn(conn, 0); }, NO_HELLO_MS);
    conn.on('data', (raw) => {
      if (raw && raw.t === '#') {
        // Große Nachrichten (Selfie, Clip) nimmt der Host erst an, wenn die Verbindung zu einem Spieler gehört.
        if (!this.known.has(conn)) { this.closeConn(conn, 0); return; }
        const now = Date.now();
        if (now - flood.start > 10000) { flood.start = now; flood.count = 0; }
        if (++flood.count > PARTS_PER_10S) { this.closeConn(conn, 0); return; }
        this.onActivity(conn);
        if (Number.isInteger(raw.i) && Number.isInteger(raw.n) && (raw.i % ACK_EVERY === ACK_EVERY - 1 || raw.i === raw.n - 1)) {
          sendPacked(conn, { t: '#ok', id: String(raw.id).slice(0, 64), i: raw.i, n: raw.n });
        }
      }
      const msg = unpacker.feed(raw);
      if (msg && typeof msg === 'object' && typeof msg.t === 'string') this.onMessage(conn, msg);
    });
    const gone = () => {
      if (!this.conns.delete(conn)) return;
      this.onDisconnect(conn);
    };
    conn.on('close', gone);
    conn.on('error', (err) => { console.warn('Verbindung (Host):', err && err.type); gone(); });
  }

  send(conn, obj) { return sendPacked(conn, obj); }

  /** Der Host hat diese Verbindung als Spieler angenommen: Ab jetzt darf sie große Nachrichten schicken. */
  markKnown(conn) { this.known.add(conn); }

  closeConn(conn, afterMs = 300) {
    setTimeout(() => { try { conn.close(); } catch { /* schon zu */ } }, afterMs);
  }

  stop() {
    this.stopped = true;
    clearTimeout(this._rt);
    if (this.peer && !this.peer.destroyed) this.peer.destroy();
    this.conns.clear();
  }
}

// ---------- Spieler ----------

/** Wie zwei Geräte verbunden sind: 'direkt' oder 'umleitung'. '' = der Browser verrät es nicht. l: Einträge aus getStats(). */
export function wegVon(l) {
  const je = (id) => l.find((x) => x.id === id), tr = l.find((x) => x.type === 'transport' && x.selectedCandidatePairId);
  const paar = (tr && je(tr.selectedCandidatePairId)) || l.find((x) => x.type === 'candidate-pair' && x.state === 'succeeded' && (x.selected || x.nominated));
  if (!paar) return '';
  return [paar.localCandidateId, paar.remoteCandidateId].some((id) => (je(id) || {}).candidateType === 'relay') ? 'umleitung' : 'direkt';
}

export class PlayerNet {
  /**
   * onStatus(status, grund): 'connecting' | 'online' | 'reconnecting' | 'notfound' | 'unsupported'
   *   nur beim ersten Verbinden: 'slow' | 'gaveup', grund 'server' (Vermittler nicht erreicht) | 'direkt' (Geräte finden sich nicht)
   * onOpen(): Verbindung zum Host steht (auch nach jedem Wiederverbinden)
   * onMessage(msg)
   * onWeg(weg): einmal je Raum: 'direkt' | 'umleitung' | 'gescheitert' (Geräte finden sich nicht) | 'server' (Vermittler nicht erreicht)
   */
  constructor({ code, onStatus, onOpen, onMessage, onBigProgress, onWeg }) {
    this.onWeg = onWeg || (() => {});
    this.wegGesagt = false;
    this.hostId = hostPeerId(code);
    this.onBigProgress = onBigProgress || (() => {}); // ein Stück einer großen Nachricht vom Host kam an (0..1)
    this.onStatus = onStatus || (() => {});
    this.onOpen = onOpen || (() => {});
    this.onMessage = onMessage || (() => {});
    this.peer = null;
    this.conn = null;
    this.everConnected = false;
    this.misses = 0;
    this.waitTicks = 0;
    this.serverSeen = false;
    this.stopped = false;
    this.lastHeard = 0;
    this.big = null; // laufender Versand einer großen Nachricht
    this._onVisible = () => { if (document.visibilityState === 'visible') this._check(true); };
  }

  start() {
    this.onStatus('connecting');
    this._makePeer();
    this._hb = setInterval(() => { this._check(false); this._firstWait(); }, PING_EVERY_MS);
    document.addEventListener('visibilitychange', this._onVisible);
    window.addEventListener('online', this._onVisible);
  }

  _makePeer() {
    if (this.stopped) return;
    const peer = new Peer(PEER_OPTIONS);
    this.peer = peer;
    peer.on('open', () => { this.serverSeen = true; this._connect(); });
    peer.on('disconnected', () => {
      if (this.stopped || peer.destroyed) return;
      this._retry(1000);
    });
    peer.on('error', (err) => {
      if (this.stopped) return;
      if (FATAL_ERRORS.has(err.type)) { this.onStatus('unsupported'); return; }
      if (err.type === 'peer-unavailable') {
        // Den Host gibt es (gerade) nicht.
        this.misses++;
        if (!this.everConnected && this.misses >= 2) this.onStatus('notfound');
        this._retry(this.everConnected ? 2000 : 3500);
        return;
      }
      console.warn('PeerJS (Spieler):', err.type, err.message);
      this._retry(2000);
    });
  }

  async _connect() {
    if (!this._bereit()) return;
    this._connecting = true;
    await holeUmleitung();
    this._connecting = false;
    if (!this._bereit()) return;
    this._connecting = true;
    const conn = this.peer.connect(this.hostId, { reliable: true, serialization: 'json' });
    const unpacker = new Unpacker(BIG_MAX_PARTS); // der Host schickt bei der Premiere ganze Clips
    this.conn = conn;
    const timer = setTimeout(() => {
      if (this.conn === conn && !conn.open) { this._drop(conn); this._retry(500); }
    }, CONNECT_TIMEOUT_MS);
    conn.on('open', () => {
      clearTimeout(timer);
      this._connecting = false;
      this.everConnected = true;
      this.misses = 0;
      this.lastHeard = Date.now();
      this.onStatus('online');
      this.onOpen();
      setTimeout(() => this._wegMessen(conn), 3000); // erst dann steht der endgültige Weg fest
    });
    conn.on('data', (raw) => {
      this.lastHeard = Date.now();
      if (raw && raw.t === '#ok') { this._bigAck(raw); return; }
      if (raw && raw.t === '#' && Number.isInteger(raw.i) && Number.isInteger(raw.n) && raw.n > 0) this.onBigProgress(Math.min(1, (raw.i + 1) / raw.n));
      const msg = unpacker.feed(raw);
      if (msg && typeof msg === 'object' && typeof msg.t === 'string' && msg.t !== 'pong') this.onMessage(msg);
    });
    const gone = () => {
      clearTimeout(timer);
      if (this.conn !== conn) return;
      this._bigEnd(false);
      this._drop(conn);
      if (!this.stopped) { this.onStatus(this.everConnected ? 'reconnecting' : 'connecting'); this._retry(1200); }
    };
    conn.on('close', gone);
    conn.on('error', gone);
  }

  /** Darf gerade eine neue Verbindung aufgebaut werden? */
  _bereit() { return !(this.stopped || this._connecting || !this.peer || this.peer.destroyed || this.peer.disconnected || (this.conn && this.conn.open)); }

  _drop(conn) {
    this._connecting = false;
    if (this.conn === conn) this.conn = null;
    try { conn.close(); } catch { /* schon zu */ }
  }

  _retry(delay) {
    if (this.stopped) return;
    clearTimeout(this._rt);
    this._rt = setTimeout(() => {
      if (this.stopped) return;
      if (!this.peer || this.peer.destroyed) { this._makePeer(); return; }
      if (this.peer.disconnected) {
        try { this.peer.reconnect(); } catch { this.peer.destroy(); this._makePeer(); }
        return; // 'open' ruft _connect()
      }
      this._connect();
    }, delay);
  }

  /** Klappt das erste Verbinden nicht, darf das Handy nicht still weiter „Verbinde …“ zeigen. */
  _firstWait() {
    if (this.stopped || this.everConnected || document.visibilityState === 'hidden') return;
    this.waitTicks++;
    const why = this.serverSeen ? 'direkt' : 'server';
    if (this.waitTicks === SLOW_AFTER_TICKS) this.onStatus('slow', why);
    else if (this.waitTicks === GIVE_UP_TICKS) { this.onStatus('gaveup', why); this._weg(why === 'direkt' ? 'gescheitert' : 'server'); }
  }

  _weg(weg) { if (weg && !this.wegGesagt) { this.wegGesagt = true; this.onWeg(weg); } }
  async _wegMessen(conn) {
    if (this.wegGesagt || this.stopped || !conn.open || !conn.peerConnection) return;
    try { this._weg(wegVon([...(await conn.peerConnection.getStats()).values()])); } catch { /* dann eben nicht */ }
  }

  /** Lebenszeichen senden und prüfen, ob der Host noch antwortet. */
  _check(immediate) {
    if (this.stopped) return;
    const conn = this.conn;
    if (conn && conn.open) {
      // Während ein Clip hochlädt, stehen die Lebenszeichen hinter dem Clip in der Schlange: länger warten.
      if (Date.now() - this.lastHeard > (this.big ? BIG_STALL_MS : DEAD_AFTER_MS)) {
        this._bigEnd(false);
        this._drop(conn);
        this.onStatus('reconnecting');
        this._retry(200);
        return;
      }
      sendPacked(conn, { t: 'ping' });
    } else if (immediate && !this._connecting) {
      this._retry(100);
    }
  }

  get online() { return !!(this.conn && this.conn.open); }

  send(obj) { return sendPacked(this.conn, obj); }

  /**
   * Schickt eine große Nachricht (Clip). onProgress(0..1) kommt, wenn der Host Stücke bestätigt.
   * Ergebnis: true, wenn alles bestätigt ist; false bei Abbruch.
   */
  sendBig(obj, onProgress = () => {}) {
    this._bigEnd(false);
    const conn = this.conn;
    if (!conn || !conn.open) return Promise.resolve(false);
    const parts = pack(obj);
    if (parts.length === 1) return Promise.resolve(sendPacked(conn, obj));
    if (parts.length > BIG_MAX_PARTS) return Promise.resolve(false);
    return new Promise((resolve) => {
      this.big = { id: parts[0].id, n: parts.length, onProgress, resolve };
      try { for (const part of parts) conn.send(part); }
      catch (err) { console.warn('Clip senden ging nicht:', err); this._bigEnd(false); }
    });
  }

  _bigAck(raw) {
    const big = this.big;
    if (!big || raw.id !== big.id || !Number.isInteger(raw.i)) return;
    big.onProgress(Math.min(1, (raw.i + 1) / big.n));
    if (raw.i >= big.n - 1) this._bigEnd(true);
  }

  _bigEnd(ok) {
    const big = this.big;
    if (!big) return;
    this.big = null;
    big.resolve(ok);
  }

  stop() {
    this._bigEnd(false);
    this.stopped = true;
    clearInterval(this._hb);
    clearTimeout(this._rt);
    document.removeEventListener('visibilitychange', this._onVisible);
    window.removeEventListener('online', this._onVisible);
    if (this.peer && !this.peer.destroyed) this.peer.destroy();
    this.conn = null;
  }
}
