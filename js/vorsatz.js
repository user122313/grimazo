// Vorsätze-Raten (22.12.2026): Jeder schreibt geheim Vorsätze für 2027, die Gruppe rät, von wem sie sind.
// Reine Spiellogik ohne Bildschirm. Der Reiz: Der Stoff kommt aus der Gruppe (Playbook-Regel 5), und wer dran ist,
// muss ein Pokerface machen. Die Texte bleiben auf den Handys der Runde und sind nach dem Spiel weg.
import { findPlayer, playerById, isOnline, shuffle, STRAFEN_STUFEN } from './game.js?v=d3826eec';

export const VORSATZ_MAX = 80;
export const RATE_MS = 40000;
/** Jeder schreibt zwei. Gespielt werden höchstens acht, zufällig gezogen: So kann keiner den letzten Zettel ausrechnen. */
export const ZETTEL = 2, RUNDEN = 8;
/** Am Schluss nur peinliche und krasse Strafen, und nur solche, die ganz am Ende noch gehen. */
export const endstrafen = () => STRAFEN_STUFEN.slice(1).flat().filter((s) => !/nächsten Auflösung|der Nächste verliert/.test(s));

/** Für alle, denen nichts einfällt. Nur Anfänge oder harmlose Beispiele. */
export const IDEEN = [
  'Einmal pünktlich kommen', 'Nie wieder „bin gleich da“ schreiben', 'Weniger am Handy, außer am Klo', 'Endlich kochen lernen',
  'Meine Wäsche nicht erst nach zwei Wochen wegräumen', 'Mehr schlafen als mein Handy', 'Einmal ins Fitnessstudio, nicht nur anmelden',
  'Auf Nachrichten am selben Tag antworten', 'Nicht mehr bei allen mitessen', 'Ein ganzes Buch lesen, nicht nur das Cover',
  'Beim Spielen verlieren, ohne zu diskutieren', 'Sparen, aber wirklich', 'Früher aufstehen als mittags', 'Weniger Geld für Essen ausgeben',
  'Mein Zimmer an einem Tag aufräumen', 'Etwas Neues lernen und dranbleiben', 'Kein „Morgen fang ich an“ mehr', 'Öfter rausgehen',
];

export function putzen(t) { return typeof t === 'string' ? t.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, VORSATZ_MAX) : ''; }

/** Eingabe vom Handy: {a:'text', texte:[…]} oder {a:'tipp', name}. */
export function cleanVorsatz(msg) {
  if (!msg || typeof msg !== 'object') return null;
  const { a, round, n } = msg;
  if (!Number.isInteger(round) || round < 0 || round > 9999 || !Number.isInteger(n) || n < 0 || n > 99) return null;
  if (a === 'text') {
    if (!Array.isArray(msg.texte) || msg.texte.length < 1 || msg.texte.length > 2) return null;
    const texte = msg.texte.map(putzen);
    return texte.every((t) => t.length >= 3) ? { a, round, n, texte } : null;
  }
  if (a === 'tipp') return typeof msg.name === 'string' && msg.name.length > 0 && msg.name.length <= 16 ? { a, round, n, name: msg.name } : null;
  return null;
}

export function startVorsatz(room, rng = Math.random) {
  room.assign = {}; room.cards = {};
  room.phase = 'vorsatz';
  room.vorsatz = { step: 'schreiben', n: 0, zahl: ZETTEL, strafe: endstrafen()[Math.floor(rng() * endstrafen().length) % endstrafen().length], texte: {}, liste: [], votes: {}, punkte: {}, result: null, until: null };
}

export function castVorsatz(room, token, m) {
  const me = findPlayer(room, token), v = room.vorsatz;
  if (room.phase !== 'vorsatz' || !v || !me || !m) return { ok: false };
  if (m.a === 'text') {
    if (v.step !== 'schreiben' || m.texte.length !== v.zahl) return { ok: false };
    v.texte[me.id] = m.texte.slice();
    return { ok: true };
  }
  if (v.step !== 'raten' || m.name === me.name || !room.players.some((p) => p.name === m.name)) return { ok: false };
  v.votes[me.id] = m.name;
  return { ok: true };
}

export function vorsatzStatus(room, now) {
  const v = room.vorsatz, da = v.step === 'schreiben' ? v.texte : v.votes;
  const leute = room.players.filter((p) => isOnline(p, now) || da[p.id] !== undefined), fehlt = leute.filter((p) => da[p.id] === undefined);
  return { expected: leute.length, got: leute.length - fehlt.length, missing: fehlt.map((p) => p.name), all: ['schreiben', 'raten'].includes(v.step) && leute.length > 0 && !fehlt.length };
}

export function vorsatzLeft(room, now) {
  const v = room.vorsatz;
  return v && v.step === 'raten' && Number.isFinite(v.until) ? Math.max(0, v.until - now) : 0;
}

/** Jemand ist gegangen. War sein Zettel gerade dran, kommt sofort der nächste. */
export function vorsatzWeg(room, gone, now = Date.now()) {
  const v = room.vorsatz;
  delete v.votes[gone.id]; delete v.texte[gone.id];
  for (const id of Object.keys(v.votes)) if (v.votes[id] === gone.name) delete v.votes[id]; // darf neu tippen
  if (v.step === 'raten' && v.liste[v.n - 1].id === gone.id) naechster(room, now);
}

/** Zettel mischen: nie zweimal hintereinander derselbe, wenn es sich vermeiden lässt. */
function mischen(texte, rng) {
  let best = null, wenig = Infinity;
  const alle = Object.entries(texte).flatMap(([id, l]) => l.map((text) => ({ id, text })));
  for (let i = 0; i < 60 && wenig > 0; i++) {
    const l = shuffle(alle, rng).slice(0, RUNDEN), doppelt = l.filter((x, k) => k && l[k - 1].id === x.id).length;
    if (doppelt < wenig) { best = l; wenig = doppelt; }
  }
  return best || [];
}

function naechster(room, now) {
  const v = room.vorsatz;
  while (v.n < v.liste.length && !playerById(room, v.liste[v.n].id)) v.liste.splice(v.n, 1); // Zettel von jemandem, der gegangen ist
  if (v.n >= v.liste.length) { ende(room); return v.step; }
  v.n += 1; v.votes = {}; v.result = null; v.step = 'raten'; v.until = Number.isFinite(now) ? now + RATE_MS : null;
  return v.step;
}

/** Wer am wenigsten erraten und getäuscht hat, bekommt die Strafe. Sind alle gleich, bekommt sie keiner. */
function ende(room) {
  const v = room.vorsatz;
  const table = room.players.map((p) => ({ name: p.name, points: v.punkte[p.id] || 0 })).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'de'));
  const max = table[0].points, min = table[table.length - 1].points;
  const letzte = max === min ? [] : table.filter((x) => x.points === min).map((x) => x.name);
  v.step = 'ende'; v.until = null;
  v.result = { table, sieger: max > min ? table.filter((x) => x.points === max).map((x) => x.name) : [], letzte, strafe: letzte.length ? v.strafe : '' };
}

/** Weiter. Gibt den neuen Schritt zurück, 'warten' (noch zu wenig Zettel) oder 'lobby'. */
export function vorsatzNext(room, rng = Math.random, now = null) {
  const v = room.vorsatz;
  if (room.phase !== 'vorsatz' || !v) return 'lobby';
  if (v.step === 'schreiben') {
    const da = Object.keys(v.texte).filter((id) => playerById(room, id));
    if (da.length < 2) return 'warten';
    v.liste = mischen(Object.fromEntries(da.map((id) => [id, v.texte[id]])), rng);
    v.texte = {};
    return naechster(room, now);
  }
  if (v.step === 'raten') {
    const z = v.liste[v.n - 1], autor = playerById(room, z.id);
    const richtig = [], falsch = [];
    for (const p of room.players) {
      if (p.id === z.id || v.votes[p.id] === undefined) continue; // der Tipp vom Schreiber ist nur Tarnung
      const ok = !!autor && v.votes[p.id] === autor.name;
      (ok ? richtig : falsch).push({ name: p.name, tipp: v.votes[p.id] });
      const wer = ok ? p.id : z.id;
      v.punkte[wer] = (v.punkte[wer] || 0) + 1;
    }
    v.result = { autor: autor ? autor.name : '', richtig: richtig.map((x) => x.name), falsch };
    v.step = 'zeigen'; v.until = null;
    return v.step;
  }
  if (v.step === 'zeigen') return naechster(room, now);
  return 'lobby';
}

/** Was ein Handy sehen darf. Von wem der Zettel ist, steht vor der Auflösung auf keinem Handy: Auch der Schreiber sieht genau dasselbe wie alle. */
export function vorsatzStage(room, me, now) {
  const v = room.vorsatz, st = vorsatzStatus(room, now), z = v.liste[v.n - 1];
  const out = { phase: 'vorsatz', round: room.round, step: v.step, n: v.n, total: v.liste.length, zahl: v.zahl, got: st.got, expected: st.expected, missing: st.missing, left: vorsatzLeft(room, now), fertig: v.step === 'schreiben' && v.texte[me.id] !== undefined };
  if (v.step === 'raten' || v.step === 'zeigen') out.text = z.text;
  if (v.step === 'zeigen') out.meiner = z.id === me.id;
  if (v.step === 'schreiben') out.strafe = v.strafe;
  if (v.step === 'raten') { out.options = room.players.filter((p) => p.id !== me.id).map((p) => p.name); out.mine = v.votes[me.id] || null; }
  if (v.step === 'zeigen') out.result = { autor: v.result.autor, richtig: v.result.richtig.slice(), falsch: v.result.falsch.map((x) => ({ ...x })) };
  if (v.step === 'ende') out.result = { table: v.result.table.map((x) => ({ ...x })), sieger: v.result.sieger.slice(), letzte: v.result.letzte.slice(), strafe: v.result.strafe };
  return out;
}
