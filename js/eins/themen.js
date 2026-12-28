// Alle Themen für den Modus mit einem Handy: die bisherigen Listen und die große Datenbank (mehr.js) zusammen.
// Jedes Thema: { name, l: Einträge, bsp: Beispiel für das Startblatt, stufe: true bei „wie hart“ }
import { WHO, EITHER, PACKS, PACK_NAMES } from '../questions.js?v=4d522b00';
import { EDITIONS, EDITION_NAMES, WORDS } from '../words.js?v=4d522b00';
import { GLEICH, GLEICH_FUSSBALL } from '../rundenliste.js?v=4d522b00';
import { BIETEN_PAKETE, KARTOFFEL_PAKETE, PAKET_NAMEN } from '../pakete.js?v=4d522b00';
import { FRAGEN, SCHAETZ_THEMEN } from './inhalt.js?v=4d522b00';
import { NEUE_FRAGEN } from './fragen-neu.js?v=4d522b00';
import { FLACH } from './flach.js?v=4d522b00';
import { ZWEI_VEREINE, PROFIS, PROFI_THEMEN, TOP5_FRAGE } from './fussballinhalt.js?v=4d522b00';
import { MEHR } from '../mehr.js?v=4d522b00';

const kurz = (l, text = (x) => x) => l.map(text).sort((a, b) => a.length - b.length)[0];
/** alt: { key: Thema }, dazu die neuen. Gleicher Schlüssel: Einträge kommen dazu. */
function dazu(alt, neu = {}, bsp) {
  const T = { ...alt }; for (const [k, t] of Object.entries(neu)) T[k] = T[k] ? { ...T[k], l: [...T[k].l, ...t.l] } : { ...t };
  for (const t of Object.values(T)) t.bsp = bsp(t); return T;
}
const aus = (keys, bau) => Object.fromEntries(keys.map((k) => [k, bau(k)]));
export const WER = dazu({ jahr: { name: '2026', l: WHO.jahr }, ...aus(PACKS, (k) => ({ name: PACK_NAMES[k], l: WHO[k], stufe: k !== 'feiern' })) }, { ...MEHR.wer, ...MEHR.jahr }, (t) => `„… ${kurz(t.l).replace('Wer von uns ', '')}“`);
export const EO = dazu(aus(PACKS, (k) => ({ name: PACK_NAMES[k], l: EITHER[k], stufe: k !== 'feiern' })), MEHR.eo, (t) => kurz(t.l, (x) => x.join(' oder ')));
export const FALSCH = dazu(aus(EDITIONS, (k) => ({ name: EDITION_NAMES[k], l: WORDS[k] })), MEHR.falsch, (t) => t.l.slice(0, 3).join(', '));
export const GLEICHWORT = dazu({ bunt: { name: PAKET_NAMEN.bunt, l: GLEICH }, fussball: { name: PAKET_NAMEN.fussball, l: GLEICH_FUSSBALL } }, MEHR.gleich, (t) => t.l[0][2].slice(0, 3).join(', '));
export const SAMMELN = dazu(aus(Object.keys(BIETEN_PAKETE), (k) => ({ name: PAKET_NAMEN[k], l: BIETEN_PAKETE[k] })), MEHR.bieten, (t) => `„${t.l[0][1]}“`);
export const KARTOFFEL = dazu(aus(Object.keys(KARTOFFEL_PAKETE), (k) => ({ name: PAKET_NAMEN[k], frage: KARTOFFEL_PAKETE[k].frage, trenn: KARTOFFEL_PAKETE[k].trenn, l: KARTOFFEL_PAKETE[k].karten })), MEHR.kartoffel, (t) => `„${t.l[0][0]}${t.trenn === '' ? '…' : ' …'}“`);
export const SCHAETZEN = dazu(aus(Object.keys(SCHAETZ_THEMEN), (k) => ({ name: SCHAETZ_THEMEN[k], l: FRAGEN.filter((f) => f[0] === k) })), aus(Object.keys(MEHR.schaetzen || {}), (k) => ({ ...MEHR.schaetzen[k], l: MEHR.schaetzen[k].l.map((f) => [k, ...f]) })), (t) => `„${kurz(t.l, (f) => f[1])}“`);
for (const f of NEUE_FRAGEN) SCHAETZEN[f[0]].l.push(f.slice(0, 4)); // seit 27.12.2026, mit Quelle in fragen-neu.js
/** Schwache Fragen, die Samet am 27.12.2026 ganz rausgeworfen hat. Nur alte Herausforderungs-Links kennen sie noch. */
export const RAUS = Object.values(SCHAETZEN).flatMap((t) => t.l).filter((f) => FLACH.has(f[1]));
for (const t of Object.values(SCHAETZEN)) { t.l = t.l.filter((f) => !FLACH.has(f[1])); t.bsp = `„${kurz(t.l, (f) => f[1])}“`; }
export const PROFI = dazu(aus(Object.keys(PROFIS), (k) => ({ name: PROFI_THEMEN[k], frage: TOP5_FRAGE[k], l: PROFIS[k] })), MEHR.profis, (t) => t.l.slice(0, 2).join(', '));
export const LIPPEN = dazu({}, MEHR.lippen, (t) => `„${kurz(t.l)}“`);
export const RUECK = dazu({}, MEHR.rueck, (t) => `„${t.l[0]}“`);
export const VEREINE = [...ZWEI_VEREINE, ...(MEHR.vereine || [])];

/** „Heiße Kartoffel“ mit Buchstaben: eine Sorte pro Runde, bei jedem Weitergeben ein neuer Buchstabe. */
export const BUCHSTABEN = [...'ABDEFGHKLMNPRSTW'];
export const ABC = Object.fromEntries([['tier', 'Tiere', 'Ein Tier'], ['essen', 'Essen', 'Etwas zu essen'], ['name', 'Vornamen', 'Ein Vorname'], ['land', 'Länder', 'Ein Land'], ['stadt', 'Städte', 'Eine Stadt'], ['beruf', 'Berufe', 'Ein Beruf'], ['daheim', 'Daheim', 'Etwas in der Wohnung'], ['schule', 'Schule', 'Etwas in der Schule'], ['marke', 'Marken', 'Eine Marke'], ['film', 'Filme', 'Ein Film oder eine Serie'], ['star', 'Stars', 'Ein Star'], ['spiel', 'Spiele', 'Ein Spiel'], ['kicker', 'Fußballer', 'Ein Fußballer'], ['tun', 'Verben', 'Etwas, das man tun kann'], ['draussen', 'Draußen', 'Etwas, das man draußen sieht']].map(([k, name, satz]) => [k, { name, l: [satz], bsp: `„${satz} mit B“` }]));
