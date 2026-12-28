// Vier Spiele mit einem Baukasten (Samet, 23.12.2026): Denken wir gleich?, Elfmeter, Bieten, Heiße Kartoffel.
// Reine Spiellogik ohne Bildschirm. rundeStage() liefert je Handy nur, was es sehen darf.
import { findPlayer, playerById, isOnline, shuffle } from './game.js?v=45d5733b';
import { endstrafen } from './vorsatz.js?v=45d5733b';
import { GLEICH, GLEICH_FUSSBALL } from './rundenliste.js?v=45d5733b';
import { BIETEN_PAKETE, KARTOFFEL_PAKETE, paketeVon } from './pakete.js?v=45d5733b';
import { duellPaar, zaehlerNeu, elferLeben, abstand, abgespaced } from './eins/regeln.js?v=45d5733b';

export { elferLeben };

/** Spielart in der Lobby → Regelwerk. */
export const RUNDEN_MODI = { gleich: 'gleich', gleichf: 'gleich', elfer: 'elfer', bieten: 'bieten', kartoffel: 'kartoffel', schaetzen: 'schaetzen' };
export const RUNDEN_NAMEN = { gleich: 'Denken wir gleich?', gleichf: 'Denken wir gleich?', elfer: 'Elfmeter', bieten: 'Bieten', kartoffel: 'Heiße Kartoffel', schaetzen: 'Richtig oder Strafe' };
export const TIPP_MS = 15000, STREIT_MS = 40000, ELFER_MS = 30000, SAGEN_MS = 25000, BIETEN_MS = 15000, BEWEIS_MS = 30000, STRAFWAHL_MS = 90000, PAKET_MS = 20000, SCHAETZ_MS = 45000, FERNWAHL_MS = 45000;
/** Die Kartoffel geht hoch, wann keiner weiß. */
export const HEISS_MIN = 25000, HEISS_MAX = 55000;
export const WEISS_NICHT_MS = 3000;
/** Erst zuhören, dann springen. Erst streiten, dann abkürzen. Nach „weiter“ bleibt kurz Zeit für „Stimmt nicht!“. */
export const HOER_MS = 4000, STREIT_MIN_MS = 20000, WEITER_MS = 1500;
export const GEBOT_MAX = 15;
const STEPS = ['paket', 'tippen', 'streit', 'nochmal', 'schuss', 'sagen', 'halten', 'bieten', 'beweis', 'heiss', 'schaetzen', 'zeigen', 'strafwahl', 'ende'];
export const RUNDEN_STEPS = STEPS;

/** Fragen und Strafen für „Richtig oder Strafe“ kommen aus schaetzen.js. Das lädt nur der Host, die Handys brauchen es nicht. */
let vorrat = null;
export const setzeVorrat = (v) => { vorrat = v; };

const zieh = (room, name, liste, rng) => {
  room.rundeUsed = room.rundeUsed || {};
  let used = (room.rundeUsed[name] || []).filter((i) => Number.isInteger(i) && i < liste.length);
  if (used.length >= liste.length) used = [];
  const frei = liste.map((_, i) => i).filter((i) => !used.includes(i)), i = frei[Math.floor(rng() * frei.length) % frei.length];
  room.rundeUsed[name] = [...used, i];
  return liste[i];
};
/** Letzte Runde: Punkte zählen doppelt, damit bis zum Schluss alles offen ist (24.12.2026). */
export const mal = (v) => (v.art !== 'elfer' && v.z >= v.total ? 2 : 1);
const plus = (v, id, k = 1) => { v.punkte[id] = (v.punkte[id] || 0) + k * mal(v); };
/** Alle Karten eines Pakets. „alles“ mischt: erst das Paket auslosen, sonst käme fast nur Fußball. */
function karte(room, v, rng) {
  const p = v.paket === 'alles' ? paketeVon(v.art).slice(1)[Math.floor(rng() * (paketeVon(v.art).length - 1)) % (paketeVon(v.art).length - 1)] : v.paket;
  if (v.art === 'gleich') return zieh(room, p === 'fussball' ? 'gleichf' : 'gleich', p === 'fussball' ? GLEICH_FUSSBALL : GLEICH, rng);
  if (v.art === 'bieten') return zieh(room, 'bieten-' + p, BIETEN_PAKETE[p], rng);
  const q = KARTOFFEL_PAKETE[p], [vor, nach, trenn] = zieh(room, 'kartoffel-' + p, q.karten, rng); return [vor, nach, q.frage, trenn !== undefined ? trenn : q.trenn === '' && /^[A-ZÄÖÜ]/.test(nach) ? ' ' : q.trenn === undefined ? ' ' : q.trenn]; // „Apfelstrudel“, aber „Wiener Schnitzel“
}
const name = (room, id) => { const p = playerById(room, id); return p ? p.name : ''; };

/** Eingabe vom Handy: {a, round, n, w}. w ist eine kleine Zahl, bei „gebot“ das Gebot. */
export function cleanRunde(m) {
  if (!m || typeof m !== 'object' || !['tipp', 'gebot', 'beweis', 'zaehl', 'weiter', 'passe', 'falsch', 'zahl', 'zahlweg'].includes(m.a)) return null;
  if (!Number.isInteger(m.round) || m.round < 0 || m.round > 9999 || !Number.isInteger(m.n) || m.n < 0 || m.n > 999) return null;
  if (m.a === 'zahl') return typeof m.w === 'number' && m.w >= 0 && m.w <= 9999999999 && Math.abs(m.w * 100 - Math.round(m.w * 100)) < 1e-4 ? { a: 'zahl', round: m.round, n: m.n, w: m.w } : null;
  const w = m.w === undefined ? 0 : m.w;
  return Number.isInteger(w) && w >= -1 && w <= 99 ? { a: m.a, round: m.round, n: m.n, w } : null;
}

export function startRunde(room, mode, rng = Math.random, now = Date.now()) {
  const n = room.players.length;
  room.assign = {}; room.cards = {}; room.phase = 'runde';
  const l = endstrafen();
  room.runde = {
    art: RUNDEN_MODI[mode], mode, step: '', n: 0, z: 0, votes: {}, punkte: {}, until: null, result: null, strafe: l[Math.floor(rng() * l.length) % l.length],
    total: { gleich: 6, elfer: n * elferLeben(n) - 1, bieten: 5, kartoffel: 4, schaetzen: 5 }[RUNDEN_MODI[mode]], order: shuffle(room.players.map((p) => p.id), rng),
  };
  if (room.runde.art === 'elfer') { room.runde.strafe = 'Die denkt ihr euch am Schluss selbst aus.'; room.runde.start = elferLeben(n); room.runde.raus = []; room.runde.zaehler = zaehlerNeu(); room.runde.leben = Object.fromEntries(room.players.map((p) => [p.id, elferLeben(n)])); }
  if (room.runde.art === 'schaetzen') room.runde.strafe = ''; // die sucht die Gruppe erst am Schluss aus
  room.runde.paket = mode === 'gleichf' ? 'fussball' : 'alles';
  if (paketeVon(room.runde.art).length && mode !== 'gleichf') { schritt(room.runde, 'paket', PAKET_MS, now); return; } // erst das Thema wählen
  neueRunde(room, rng, now);
}

/** Elfmeter: Wer kein Leben mehr hat, ist raus, die anderen spielen weiter bis zum Sieger. So gibt es Platz 1, 2, 3 (Samet, 26.12.2026). */
const lebenVon = (v, id) => (v.leben && Number.isInteger(v.leben[id]) ? v.leben[id] : v.start || 3);
const lebende = (room) => room.runde.order.filter((id) => playerById(room, id) && lebenVon(room.runde, id) > 0);
/** Nur noch einer übrig (oder nach 80 Elfmetern: Schluss). */
const tot = (room) => room.runde.art === 'elfer' && (lebende(room).length < 2 || room.runde.z >= 80);

/** Jede sichtbare Änderung, nach der alte Tipps nicht mehr gelten, zählt n hoch. */
const schritt = (v, step, ms, now) => { v.step = step; v.n += 1; v.until = ms ? now + ms : null; };

function neueRunde(room, rng, now) {
  const v = room.runde, ids = v.order.filter((id) => playerById(room, id));
  v.z += 1; v.votes = {}; v.result = null; v.erste = null;
  if (v.art === 'gleich') {
    const [bild, wort, antworten] = karte(room, v, rng);
    Object.assign(v, { bild, wort, antworten: shuffle(antworten, rng) }); schritt(v, 'tippen', TIPP_MS, now);
  } else if (v.art === 'elfer') {
    // Jeder schießt und hält gleich oft: Der Tormann wandert, damit nicht immer dieselben zwei spielen
    const [s, t] = duellPaar(lebende(room), v.zaehler);
    Object.assign(v, { schuetze: s, tormann: t, ecke: null, sagt: null, haelt: null }); schritt(v, 'schuss', ELFER_MS, now);
  } else if (v.art === 'bieten') {
    const [bild, wort] = karte(room, v, rng);
    Object.assign(v, { bild, wort, gebot: 0, bieter: null, dran: ids[(v.z - 1) % ids.length], richter: null, zweifler: null, zahl: 0 }); schritt(v, 'bieten', BIETEN_MS, now);
  } else if (v.art === 'schaetzen') {
    v.frage = vorrat.frage(v.paket, rng); v.zahlen = {}; v.alt = {}; schritt(v, 'schaetzen', SCHAETZ_MS, now);
  } else {
    const start = v.verlierer && playerById(room, v.verlierer) ? v.verlierer : ids[(v.z - 1) % ids.length];
    Object.assign(v, { dran: start, davor: null, einspruch: {}, sperre: 0, karte: karte(room, v, rng), geschafft: 0, richtung: 1, wurf: false, dreht: false });
    schritt(v, 'heiss', HEISS_MIN + Math.floor(rng() * (HEISS_MAX - HEISS_MIN)), now);
  }
}

const danach = (room, id) => { const v = room.runde, ids = v.order.filter((x) => playerById(room, x)); return ids[(ids.indexOf(id) + (v.richtung === -1 ? -1 : 1) + ids.length) % ids.length]; };
/** Heiße Kartoffel: Jede vierte darf man werfen, wohin man will. Jede siebte dreht die Richtung um. */
export const WURF_ALLE = 4, DREH_ALLE = 7;
const ziele = (room, id) => room.runde.order.map((x, w) => ({ x, w, name: name(room, x) })).filter((z) => z.name && z.x !== id).map(({ w, name: n }) => ({ w, name: n }));

export function castRunde(room, token, m, now = Date.now(), rng = Math.random) {
  const me = findPlayer(room, token), v = room.runde, nein = { ok: false };
  if (room.phase !== 'runde' || !v || !me || !m || m.n !== v.n || (v.until && now > v.until + 400)) return nein;
  const { a, w } = m, ich = me.id;
  if (a === 'zahl') { if (v.step !== 'schaetzen') return nein; v.zahlen[ich] = w; delete v.alt[ich]; return { ok: true }; }
  if (a === 'zahlweg') { if (v.step !== 'schaetzen' || v.zahlen[ich] === undefined) return nein; v.alt[ich] = v.zahlen[ich]; delete v.zahlen[ich]; return { ok: true }; } // „Zahl ändern“: Alle warten wieder auf ihn. Kommt nichts Neues, zählt am Ende die alte.
  if (a === 'tipp') {
    if (v.step === 'paket') { if (w < 0 || w >= paketeVon(v.art).length) return nein; v.votes[ich] = w; return { ok: true }; }
    if (v.step === 'strafwahl') { if (me.name === v.result.verlierer || w < 0 || w > (v.art === 'schaetzen' ? v.result.auswahl.length : 0)) return nein; v.votes[ich] = w; return { ok: true }; } // „Strafe steht!“
    if (['tippen', 'nochmal'].includes(v.step)) { if (w < 0 || w >= v.antworten.length) return nein; v.votes[ich] = w; return { ok: true }; }
    if (w < 0 || w > 1) return nein; // 0 links, 1 rechts (Samet, 26.12.2026: ohne Mitte)
    if (v.step === 'schuss') { if (ich !== v.schuetze) return nein; v.ecke = w; schritt(v, 'sagen', SAGEN_MS, now); return { ok: true }; }
    if (v.step === 'sagen') { if (ich !== v.schuetze) return nein; v.sagt = w; halten(v, now); return { ok: true }; } // laut sagen und antippen, damit es alle sehen
    if (v.step === 'halten') { if (ich === v.schuetze) return nein; if (ich === v.tormann) { if (now < v.sperre) return nein; v.haelt = w; } else v.votes[ich] = w; return { ok: true }; } // Zuschauer rufen: 0 = „Lügt!“, 1 = „Stimmt!“
    return nein;
  }
  if (v.step === 'bieten' && ich === v.dran) {
    if (a === 'gebot') { if (w <= v.gebot || w > GEBOT_MAX || w > v.gebot + 5) return nein; v.gebot = w; v.bieter = ich; if (w === GEBOT_MAX) beweis(room, danach(room, ich), now); else { v.dran = danach(room, ich); schritt(v, 'bieten', BIETEN_MS, now); } return { ok: true }; }
    if (a === 'beweis' && v.bieter) { beweis(room, ich, now); return { ok: true }; }
    return nein;
  }
  if (v.step === 'beweis' && a === 'zaehl' && ich === v.richter && (w === 1 || w === -1)) {
    v.zahl = Math.max(0, v.zahl + w); if (v.zahl >= v.gebot) beweisEnde(room, now); return { ok: true };
  }
  if (v.step !== 'heiss') return nein;
  if (a === 'weiter' && ich === v.dran && now >= v.sperre) {
    const ziel = v.wurf ? v.order[w] : null; if (v.wurf && (!ziel || ziel === ich || !playerById(room, ziel))) return nein;
    v.davor = { id: ich, vor: v.karte[0], nach: v.karte[1], trenn: v.karte[3] }; v.einspruch = {}; v.geschafft += 1; v.dreht = v.geschafft % DREH_ALLE === 0; if (v.dreht) v.richtung = -v.richtung;
    v.dran = ziel || danach(room, ich); v.wurf = v.geschafft % WURF_ALLE === WURF_ALLE - 1; v.karte = karte(room, v, rng); v.sperre = now + WEITER_MS; v.n += 1; return { ok: true };
  }
  if (a === 'passe' && ich === v.dran && now >= v.sperre) { v.karte = karte(room, v, rng); v.sperre = now + WEISS_NICHT_MS; v.n += 1; return { ok: true }; }
  // „Stimmt nicht!“: Sagt es mehr als die Hälfte der Zuschauer (ohne Sprecher und den, der sie gerade hat), kommt die Kartoffel zurück
  if (a === 'falsch' && v.davor && ich !== v.davor.id && ich !== v.dran && playerById(room, v.davor.id)) {
    v.einspruch[ich] = true;
    const wer = room.players.filter((p) => p.id !== v.davor.id && p.id !== v.dran && (isOnline(p, now) || v.einspruch[p.id])).length;
    if (Object.keys(v.einspruch).length * 2 > wer) { v.dran = v.davor.id; v.davor = null; v.einspruch = {}; v.sperre = 0; v.geschafft = Math.max(0, v.geschafft - 1); v.dreht = false; v.wurf = false; v.karte = karte(room, v, rng); v.n += 1; }
    return { ok: true };
  }
  return nein;
}

const halten = (v, now) => { schritt(v, 'halten', ELFER_MS, now); v.sperre = now + HOER_MS; };
/** Es zählt ein Dritter: weder wer geboten hat noch wer zweifelt. */
function beweis(room, zweifler, now) {
  const v = room.runde; let r = zweifler;
  for (let i = 0, x = zweifler; i < room.players.length; i++) { x = danach(room, x); if (x !== v.bieter && x !== zweifler && isOnline(playerById(room, x), now)) { r = x; break; } }
  v.zweifler = zweifler; v.richter = r; v.zahl = 0; schritt(v, 'beweis', BEWEIS_MS, now);
}
function zeigen(v, result, now) { v.result = result; schritt(v, 'zeigen', 0, now); }
function beweisEnde(room, now) {
  const v = room.runde, ok = v.zahl >= v.gebot;
  if (playerById(room, v.bieter)) plus(v, v.bieter, ok ? 2 : -1); if (!ok && playerById(room, v.zweifler)) plus(v, v.zweifler);
  zeigen(v, { mal: mal(v), ok, zweifler: name(room, v.zweifler), bieter: name(room, v.bieter), gebot: v.gebot, zahl: v.zahl }, now);
}

/** Wer denkt wie? Die größte Gruppe ist sicher. Gibt es keine eindeutig größte, ist keiner sicher. */
export function gruppen(room, votes, k) {
  const g = Array.from({ length: k }, () => []);
  for (const p of room.players) if (votes[p.id] !== undefined) g[votes[p.id]].push(p.id);
  const max = Math.max(...g.map((x) => x.length)), top = g.filter((x) => x.length === max);
  return { g, alle: g.filter((x) => x.length).length === 1, sicher: max > 0 && top.length === 1 ? top[0] : [] };
}

export function rundeStatus(room, now) {
  const v = room.runde, on = room.players.filter((p) => isOnline(p, now));
  let soll = [], da = () => false;
  if (['paket', 'tippen', 'nochmal'].includes(v.step)) { soll = on; da = (p) => v.votes[p.id] !== undefined; }
  else if (v.step === 'schaetzen') { soll = on; da = (p) => v.zahlen[p.id] !== undefined; }
  else if (['schuss', 'sagen'].includes(v.step)) soll = room.players.filter((p) => p.id === v.schuetze);
  else if (v.step === 'halten') { soll = room.players.filter((p) => p.id === v.tormann); da = () => v.haelt !== null; } // auf Zurufe wird nicht gewartet: Der Tormann entscheidet, wann er springt
  else if (['bieten', 'heiss'].includes(v.step)) soll = room.players.filter((p) => p.id === v.dran);
  else if (v.step === 'strafwahl') { soll = on.filter((p) => p.name !== v.result.verlierer); da = (p) => v.votes[p.id] !== undefined; }
  const fehlt = soll.filter((p) => !da(p)), genug = v.step === 'strafwahl' && v.art === 'elfer' && soll.length > 0 && (soll.length - fehlt.length) * 2 > soll.length; // Strafe: Es genügt, wenn mehr als die Hälfte „steht“ sagt
  return { expected: soll.length, got: soll.length - fehlt.length, missing: fehlt.map((p) => p.name), all: genug || (['paket', 'tippen', 'nochmal', 'halten', 'schaetzen', 'strafwahl'].includes(v.step) && soll.length > 0 && !fehlt.length) };
}
export function rundeLeft(room, now) { const v = room.runde; return v && Number.isFinite(v.until) && v.until ? Math.max(0, v.until - now) : 0; }

/** Zeit um, alle fertig oder „Weiter“ getippt. Gibt den neuen Schritt zurück, am Ende 'lobby'. */
export function rundeNext(room, rng = Math.random, now = Date.now()) {
  const v = room.runde;
  if (room.phase !== 'runde' || !v) return 'lobby';
  if (v.step === 'paket') {
    const l = paketeVon(v.art), z = l.map((_, i) => Object.values(v.votes).filter((w) => w === i).length), max = Math.max(...z), top = l.filter((_, i) => z[i] === max);
    v.paket = max ? top[Math.floor(rng() * top.length) % top.length] : 'alles'; neueRunde(room, rng, now); return v.step;
  }
  if (v.step === 'tippen') {
    const r = gruppen(room, v.votes, v.antworten.length);
    if (!Object.keys(v.votes).length) { zeigen(v, { art: 'leer', g: [] }, now); return v.step; }
    if (r.alle) { gleichEnde(room, now); return v.step; }
    v.erste = { ...v.votes }; schritt(v, 'streit', STREIT_MS, now); return v.step;
  }
  if (v.step === 'streit') { v.votes = {}; schritt(v, 'nochmal', TIPP_MS, now); return v.step; }
  if (v.step === 'nochmal') { for (const id of Object.keys(v.erste)) if (v.votes[id] === undefined && playerById(room, id)) v.votes[id] = v.erste[id]; gleichEnde(room, now); return v.step; }
  if (v.step === 'schuss') { v.ecke = Math.floor(rng() * 2) % 2; schritt(v, 'sagen', SAGEN_MS, now); return v.step; }
  if (v.step === 'sagen') { v.sagt = Math.floor(rng() * 2) % 2; halten(v, now); return v.step; }
  if (v.step === 'halten') {
    if (v.haelt === null) v.haelt = Math.floor(rng() * 2) % 2;
    const tor = v.ecke !== v.haelt, verl = tor ? v.tormann : v.schuetze, rest = Math.max(0, lebenVon(v, verl) - 1);
    v.leben[verl] = rest; if (!rest) v.raus.push(verl);
    zeigen(v, { tor, ecke: v.ecke, sagt: v.sagt, haelt: v.haelt, verlierer: name(room, verl), rest }, now); return v.step;
  }
  if (v.step === 'bieten') { // zu langsam: Wer nichts sagt, bietet das Kleinste oder zweifelt
    if (v.bieter) beweis(room, v.dran, now); else { v.gebot = 2; v.bieter = v.dran; v.dran = danach(room, v.dran); schritt(v, 'bieten', BIETEN_MS, now); }
    return v.step;
  }
  if (v.step === 'beweis') { beweisEnde(room, now); return v.step; }
  if (v.step === 'heiss') { v.verlierer = v.dran; plus(v, v.dran, -1); zeigen(v, { wer: name(room, v.dran), vor: v.karte[0], nach: v.karte[1], trenn: v.karte[3], geschafft: v.geschafft }, now); return v.step; }
  if (v.step === 'schaetzen') { schaetzEnde(room, now); return v.step; }
  if (v.step === 'zeigen') { if (v.art === 'elfer' ? tot(room) : v.z >= v.total) ende(room, now, rng); else neueRunde(room, rng, now); return v.step; }
  if (v.step === 'strafwahl') { strafeFest(room, now, rng); return v.step; }
  return 'lobby';
}

/** Elfmeter: Die Gruppe denkt sich die Strafe selbst aus, erst ganz am Schluss. Keine Vorschläge (Samet, 24.12.2026: „nein die strafen bei elfmeter sollen selber entschieden werden“). */
export const EIGENE_IDEE = 'Die Strafe steht. Keine Ausreden!';
function strafeFest(room, now, rng) {
  const v = room.runde, r = v.schluss; v.schluss = null;
  if (v.art === 'schaetzen') {
    const l = [...v.result.auswahl, EURE_IDEE], z = l.map((_, i) => Object.values(v.votes).filter((w) => w === i).length), max = Math.max(...z), top = max ? l.filter((_, i) => z[i] === max) : v.result.auswahl;
    const [titel, strafe, figur] = top[Math.floor(rng() * top.length) % top.length]; schritt(v, 'ende', 0, now); v.result = { ...r, titel, strafe, figur }; return;
  }
  schritt(v, 'ende', 0, now); v.result = { ...r, strafe: EIGENE_IDEE };
}

/** Richtig oder Strafe: Neben den drei Vorschlägen geht immer auch etwas Eigenes. */
export const EURE_IDEE = ['Eure Idee', 'Die anderen sagen jetzt laut, was es wird. Nichts posten und nichts, was weh tut.', 'strafe'];
/** Wer am weitesten daneben liegt, verliert die Runde. Wer da ist und nichts tippt, liegt am allerweitesten daneben. Hat keiner getippt oder liegen alle gleich weit weg, verliert keiner. */
function schaetzEnde(room, now) {
  const v = room.runde, [thema, , richtig, einheit] = v.frage, jahr = einheit === 'Jahr'; v.zahlen = { ...v.alt, ...v.zahlen };
  const da = room.players.filter((p) => v.zahlen[p.id] !== undefined), stumm = da.length ? room.players.filter((p) => v.zahlen[p.id] === undefined && isOnline(p, now)) : [];
  const r = da.length ? abstand(da.map((p) => ({ n: p.id, zahl: v.zahlen[p.id] })), richtig) : { liste: [], verl: [] }, verl = stumm.length ? stumm.map((p) => p.id) : r.verl;
  for (const id of verl) plus(v, id, -1);
  const liste = [...r.liste.map((x) => ({ name: name(room, x.n), zahl: x.zahl, d: Math.round(x.d * 100) / 100 })), ...stumm.map((p) => ({ name: p.name, zahl: null, d: 0 }))], einer = verl.length === 1 && !stumm.length ? v.zahlen[verl[0]] : null;
  const stand = v.z >= v.total ? [] : room.players.filter((p) => v.punkte[p.id]).map((p) => ({ name: p.name, k: -v.punkte[p.id] })).sort((a, b) => b.k - a.k); // nach der letzten Frage nicht: Der Schluss soll spannend bleiben
  zeigen(v, { mal: mal(v), thema, richtig, einheit, liste, verl: verl.map((id) => name(room, id)), wie: einer === null ? '' : abgespaced(einer, richtig, jahr), stand }, now);
}

function gleichEnde(room, now) {
  const v = room.runde, r = gruppen(room, v.votes, v.antworten.length), offen = !r.sicher.length;
  // Wer die anderen überredet, bekommt 2, wer nachgibt, 1: Nachgeben soll sich nicht immer lohnen
  if (!offen) for (const id of r.sicher) plus(v, id, !v.erste || v.erste[id] === v.votes[id] ? 2 : 1);
  zeigen(v, { mal: mal(v), sofort: !v.erste, art: r.alle ? 'alle' : offen ? 'offen' : 'mehr', g: r.g.map((l) => l.map((id) => name(room, id))), raus: offen || r.alle ? [] : room.players.filter((p) => !r.sicher.includes(p.id) && v.votes[p.id] !== undefined).map((p) => p.name) }, now);
}

/** Wer die wenigsten Punkte hat, bekommt die Strafe. Sind mehrere Letzter, entscheidet das Los. Sind alle gleich, bekommt sie keiner. */
function ende(room, now, rng, ohneStrafe = false) {
  const v = room.runde; if (v.art === 'elfer') v.punkte = Object.fromEntries(room.players.map((p) => { const i = v.raus.indexOf(p.id); return [p.id, i < 0 ? 100 + lebenVon(v, p.id) : i]; })); // Wer zuerst raus war, steht unten
  const table = room.players.map((p) => ({ name: p.name, points: v.punkte[p.id] || 0 })).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'de'));
  const max = table[0].points, min = table[table.length - 1].points, los = max === min && !(v.art === 'schaetzen' && min < 0) ? [] : table.filter((x) => x.points === min).map((x) => x.name), letzte = los.length && !ohneStrafe ? [los[Math.floor(rng() * los.length) % los.length]] : [];
  schritt(v, 'ende', 0, now); v.result = { table, sieger: max > min ? table.filter((x) => x.points === max).map((x) => x.name) : [], los, letzte, strafe: letzte.length ? v.strafe : '' };
  if (v.art === 'schaetzen' && letzte.length) { // alle anderen suchen aus, der Verlierer schaut zu
    v.votes = {}; v.schluss = v.result; schritt(v, 'strafwahl', FERNWAHL_MS, now); v.result = { verlierer: letzte[0], los, auswahl: [0, 1, 2].map(() => zieh(room, 'fernstrafe', vorrat.strafen, rng)) };
  }
  if (v.art === 'elfer' && letzte.length) { v.votes = {}; v.schluss = v.result; schritt(v, 'strafwahl', STRAFWAHL_MS, now); v.result = { verlierer: letzte[0] }; }
}

/** Jemand ist gegangen. War er gerade wichtig, beginnt diese Runde neu. */
export function rundeWeg(room, gone, rng = Math.random, now = Date.now()) {
  const v = room.runde; delete v.votes[gone.id]; delete v.punkte[gone.id]; if (v.zahlen) { delete v.zahlen[gone.id]; delete v.alt[gone.id]; } if (v.leben) delete v.leben[gone.id]; if (v.erste) delete v.erste[gone.id];
  const ersterRaus = v.art === 'elfer' && v.raus[0] === gone.id; if (v.raus) v.raus = v.raus.filter((id) => id !== gone.id);
  if (v.davor && v.davor.id === gone.id) v.davor = null; if (v.einspruch) delete v.einspruch[gone.id];
  v.order = v.order.filter((id) => id !== gone.id);
  if (v.art === 'elfer' && !['strafwahl', 'ende'].includes(v.step) && lebende(room).length < 2) { ende(room, now, rng, ersterRaus || !v.raus.length); return; } // keiner mehr zum Schießen da
  if (v.step === 'strafwahl' && v.result.verlierer === gone.name) { v.result = { ...v.schluss, letzte: [], strafe: '' }; v.schluss = null; schritt(v, 'ende', 0, now); return; } // Verlierer weg, keine Strafe mehr
  if (['zeigen', 'strafwahl', 'ende'].includes(v.step)) return;
  if ([v.schuetze, v.tormann, v.dran, v.bieter, v.richter, v.zweifler].includes(gone.id)) { v.z -= 1; neueRunde(room, rng, now); }
}

/** Was ein Handy sehen darf. me = null ist der große Bildschirm. */
export function rundeStage(room, me, now) {
  const v = room.runde, st = rundeStatus(room, now), ich = me ? me.id : null, w = (id) => name(room, id), r = v.result;
  const out = { phase: 'runde', round: room.round, mode: v.mode, art: v.art, step: v.step, n: v.n, z: v.z, total: v.total, got: st.got, expected: st.expected, missing: st.missing, strafe: v.strafe,
    left: v.step === 'heiss' ? 0 : rundeLeft(room, now), letzte: v.art === 'elfer' ? tot(room) : v.z >= v.total, mine: v.votes[ich] === undefined ? null : v.votes[ich], paket: v.step === 'paket' ? '' : v.paket, doppelt: mal(v) > 1 };
  if (v.step === 'paket') { out.stimmen = paketeVon(v.art).map((_, i) => Object.values(v.votes).filter((x) => x === i).length); return out; }
  if (v.art === 'schaetzen') {
    Object.assign(out, { frage: v.frage[1], einheit: v.frage[3], thema: v.frage[0], tipp: v.step === 'schaetzen' && ich && v.zahlen[ich] !== undefined ? v.zahlen[ich] : null });
    if (v.step === 'strafwahl') out.stimmen = [...r.auswahl, 0].map((_, i) => Object.values(v.votes).filter((x) => x === i).length);
  } else if (v.art === 'gleich') {
    Object.assign(out, { bild: v.bild, wort: v.wort, antworten: v.antworten.slice() });
    if (v.erste && ['streit', 'nochmal'].includes(v.step)) out.g = gruppen(room, v.erste, v.antworten.length).g.map((l) => l.map(w));
  } else if (v.art === 'elfer') {
    Object.assign(out, { schuetze: w(v.schuetze), tormann: w(v.tormann), rolle: ich === v.schuetze ? 'schuetze' : ich === v.tormann ? 'tormann' : 'fan', start: v.start, sagt: ['halten', 'zeigen'].includes(v.step) ? v.sagt : null,
      leben: v.order.filter((id) => playerById(room, id)).map((id) => ({ name: w(id), k: lebenVon(v, id) })), rufe: ['halten'].includes(v.step) ? Object.keys(v.votes).filter((id) => playerById(room, id)).map((id) => ({ name: w(id), w: v.votes[id] })) : [] });
    const spielt = ich && !['strafwahl', 'ende'].includes(v.step);
    if (spielt && ich === v.schuetze) out.mine = v.ecke; if (spielt && ich === v.tormann) { out.mine = v.haelt; if (v.step === 'halten') out.sperre = Math.max(0, v.sperre - now); } // die Ecke sieht nur der Schütze
  } else if (v.art === 'bieten') Object.assign(out, { bild: v.bild, wort: v.wort, gebot: v.gebot, zahl: v.zahl, bieter: w(v.bieter), dran: w(v.dran), richter: w(v.richter) });
  else if (v.step === 'heiss') Object.assign(out, { dran: w(v.dran), vor: v.karte[0], frage: v.karte[2], wurf: v.wurf, ziele: v.wurf ? ziele(room, v.dran) : [], dreht: v.dreht, sperre: Math.max(0, v.sperre - now), geschafft: v.geschafft, davor: v.davor ? { name: w(v.davor.id), vor: v.davor.vor, nach: v.davor.nach, trenn: v.davor.trenn } : null, nein: Object.keys(v.einspruch).length, gesagt: !!v.einspruch[ich] });
  if (r) out.result = JSON.parse(JSON.stringify(r));
  return out;
}
