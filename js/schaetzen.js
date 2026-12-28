// Vorrat für „Richtig oder Strafe“ im Raum (28.12.2026): dieselben Fragen wie mit einem Handy, dazu Strafen, die jeder für sich zuhause machen kann.
// Nur der Host lädt diese Datei. Die Handys bekommen immer nur die eine Frage, die gerade dran ist, und die Lösung erst bei der Auflösung.
import { setzeVorrat } from './runde.js?v=45d5733b';
import { SCHAETZEN } from './eins/themen.js?v=45d5733b';
import { NAMENSTRAFEN } from './eins/inhalt.js?v=45d5733b';
import { MEHR } from './mehr.js?v=45d5733b';
import { merkZieher } from './eins/gedaechtnis.js?v=45d5733b';

/** Bild je Strafen-Gruppe, wenn die Strafe kein eigenes hat (wie in eins/kern.js). */
const BILD = { koerper: 'sport', kopf: 'schule', regel: 'wort', diener: 'alltag', mut: 'verrueckt', extrem: 'feuer' };
/** Nur was allein und über einen Anruf geht: Keiner muss neben einem stehen, keiner muss dafür laut schreien, nichts bis zum „nächsten Spiel“. */
const GEHT_ALLEIN = ['Totalausfall', 'Socken-Urteil', 'Zeitlupe', 'Der Roboter', 'Identitätsdiebstahl', 'Verkehrte Welt', 'Umbenannt', 'Die Wahrheit',
  'Kniebeugen-Takt', 'Der Krebsgang', 'Das Buch am Kopf', 'Der Löffel', 'Eingefroren', 'Der Flaschenwurf', 'ABC rückwärts', 'Kopfrechnen', 'Frosch-Sprünge', 'Gegenteil-Tag', 'Siebener-Falle', 'Wortkette',
  'Schnellzeichner', 'Die Marionette', 'Das Schild', 'Nasen-Schrift', 'Die Planke', 'Hände hoch', 'Der Polster-Kopf'];
/** Diese Gruppenbilder passten nicht zur Strafe (brennendes Essen bei „Die Marionette“). Eigene Bilder fehlen noch. */
const PASST = { 'Die Marionette': 's-roboter', 'Der Polster-Kopf': 's-buch', 'Das Schild': 'strafe', 'Eingefroren': 'strafe', 'Der Flaschenwurf': 'strafe', 'Hände hoch': 'strafe', 'ABC rückwärts': 'wort', 'Kopfrechnen': 'wort', 'Gegenteil-Tag': 'wort', 'Siebener-Falle': 'wort', 'Wortkette': 'wort' };
const ALLE = [...NAMENSTRAFEN, ...Object.entries(MEHR.strafen).flatMap(([k, g]) => g.l.map(([n, was, bild]) => [n, was, bild || BILD[k] || 'strafe']))];
/** [Name, was man macht, Bild] */
export const FERNSTRAFEN = GEHT_ALLEIN.map((n) => ALLE.find((s) => s[0] === n)).filter(Boolean).map(([n, was, bild]) => [n, was, PASST[n] || bild]);

// Derselbe Merkzettel wie „Richtig oder Strafe“ mit einem Handy: Was dort schon dran war, kommt hier nicht gleich wieder.
const zieh = merkZieher('raten', (f) => f[3]);
setzeVorrat({
  frage: (thema, rng) => zieh(SCHAETZEN[thema] ? { [thema]: SCHAETZEN[thema].l } : Object.fromEntries(Object.entries(SCHAETZEN).map(([k, t]) => [k, t.l])), rng).karte,
  strafen: FERNSTRAFEN,
});
