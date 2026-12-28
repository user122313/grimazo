// Wer von uns?, Das war 2026, Entweder-oder und Denken wir gleich? mit einem Handy.
import { el, kn, zeig, ton, figur, geheimRunde, aufNull, werWar, werAlles, kasten, rangliste, abrechnung, lage, uhr, spaeter, buzzer } from './kern.js?v=4fd2a4b2';
import { WER, EO, GLEICHWORT } from './themen.js?v=4fd2a4b2';
import { ERZAEHLEN } from '../game.js?v=4fd2a4b2';
import { gruppen, getroffen, minderheit, gleiche, und, misch } from './regeln.js?v=4fd2a4b2';
import { merkZieher } from './gedaechtnis.js?v=4fd2a4b2';

const ziehWer = merkZieher('waehlen-wer'), ziehEo = merkZieher('waehlen-eo'), ziehGleich = merkZieher('waehlen-gleich'), ziehErz = merkZieher('waehlen-erz');
/** Wie viele Karten aus diesem Thema auf diesem Handy noch nie dran waren. */
export const frischWer = (t) => ziehWer.neu(t, WER[t].l), frischEo = (t) => ziehEo.neu(t, EO[t].l), frischGleich = (t) => ziehGleich.neu(t, GLEICHWORT[t].l);
const mal = (n) => (n === 1 ? '1 Stimme' : n + ' Stimmen');

export function wer(o) {
  const jahr = o.jahr, punkte = Object.fromEntries(o.namen.map((n) => [n, 0])), vorrat = Object.fromEntries((jahr ? ['jahr'] : o.themen).map((t) => [t, WER[t].l])); let nr = 0, f, s;
  const runde = () => { nr++; f = ziehWer(vorrat).karte; s = jahr ? ziehErz({ e: ERZAEHLEN }).karte : '';
    zeig([el('p', '', `Frage ${nr} von ${o.runden}`), el('h1', 'auf', f), jahr ? kasten('Wen es trifft, für den gilt', s) : null], [jahr ? null : lage(punkte, nr, o.runden), kn('Andere Frage', 'leise', () => { nr--; runde(); }), kn(o.art === 'geheim' ? 'Geheim wählen' : 'Alle zeigen auf einen', 'p', o.art === 'geheim' ? geheim : zeigen)], { karte: true }); ton('auf', 0.7); };
  const zeigen = () => aufNull('Auf null zeigt jeder auf einen', () => werWar('Auf wen zeigen die meisten?', o.namen, (n) => trifft([n]), [kn('Gleich viele: nochmal zeigen', '', zeigen)]));
  const geheim = () => geheimRunde(o.namen, f, o.namen, (st) => { const namen = Object.fromEntries(Object.entries(st).map(([w, i]) => [w, o.namen[i]])), g = gruppen(namen), t = getroffen(namen);
    zeig([el('p', '', f), el('h1', 'eng', 'Alle haben gewählt')], [kn('Auflösen', 'p', () => { ton('tief'); zeig([el('h1', 'eng', 'Es trifft …')], [], { nacht: true, zurueck: false }); spaeter(() => {
      if (!t.length) { ton('schock'); return zeig([figur('gleichstand'), el('h1', 'auf', 'Keiner kriegt es ab!'), el('p', '', 'Die Stimmen sind zu gleich verteilt.'), rangliste(g.slice(0, 5).map((x) => [x.was, mal(x.wer.length)]))], [kn('Weiter', 'p', fertig)], { zurueck: false }); }
      trifft(t, g); }, 1700); })], { nacht: true }); });
  // „Rausreden“: 15 Sekunden, dann entscheiden die anderen, ob es dabei bleibt.
  const trifft = (t, g) => {
    if (!o.extra || jahr) return strafe(t, g); const u = uhr(15000, () => glaubt(), 5); ton('schock');
    const glaubt = () => zeig([el('h1', '', `Glaubt ihr ${und(t)}?`), el('p', '', 'Daumen hoch oder runter. Die Mehrheit zählt.')], [kn('Ja, noch mal Glück gehabt', '', () => { ton('sieg', 0.6); fertig(); }), kn('Nein, Runde verloren!', 'p', () => strafe(t, g))], { nacht: true, zurueck: false });
    zeig([figur('wer'), el('p', '', f), el('h1', 'auf', `${und(t)}, ${t.length > 1 ? 'redet euch' : 'red dich'} raus!`), u.kiste], [kn('Fertig geredet', 'p', glaubt)], { zurueck: false }); u.los();
  };
  const strafe = (t, g) => { for (const n of t) punkte[n]++; ton('bass'); buzzer(false); zeig([figur('erwischt'), el('h1', 'auf', `${und(t)}!`), g ? el('p', '', `${mal(g[0].wer.length)}${t.length > 1 ? ' für jeden' : ''} von ${o.namen.length}`) : null, jahr ? kasten('Jetzt erzählst du', s) : el('h2', '', `${t.length > 1 ? 'Ihr verliert' : 'Du verlierst'} die Runde`)], [kn(nr >= o.runden ? 'Wer kriegt die Strafe?' : 'Nächste Frage', 'p', fertig)], { zurueck: false }); };
  const fertig = () => (nr >= o.runden ? abrechnung(punkte, true, () => wer(o), jahr ? { text: (n) => (n ? `${n}-mal erzählt` : 'nie erzählt') } : {}) : runde());
  runde();
}

export function eo(o) {
  const punkte = Object.fromEntries(o.namen.map((n) => [n, 0])), vorrat = Object.fromEntries(o.themen.map((t) => [t, EO[t].l])); let nr = 0, f;
  const paar = (k) => { const d = el('div', 'paar ' + (k || '')); d.append(el('div', 'a', f[0]), el('span', '', 'oder'), el('div', 'b', f[1])); return d; };
  const runde = () => { nr++; f = ziehEo(vorrat).karte; zeig([el('p', '', `Runde ${nr} von ${o.runden}`), paar('auf'), el('p', '', o.art === 'geheim' ? 'Lest es laut vor. Dann geht das Handy herum.' : 'Das Obere: linke Hand hoch. Das Untere: rechte Hand hoch.')], [kn('Andere Frage', 'leise', () => { nr--; runde(); }), kn(o.art === 'geheim' ? 'Geheim wählen' : 'Alle bereit', 'p', o.art === 'geheim' ? geheim : hand)]); ton('auf', 0.7); };
  const hand = () => aufNull('Auf null hebt jeder eine Hand', () => werAlles('Wer ist in der Minderheit?', 'Tippt alle an, die in der Minderheit sind.', o.namen, Math.floor((o.namen.length - 1) / 2), allein, kn('Einig oder gleich viele', '', () => fertig())));
  const geheim = () => geheimRunde(o.namen, 'Was nimmst du?', f, (st) => { const m = minderheit(st); zeig([paar(), el('h1', 'eng', 'Wer steht allein da?')], [kn('Auflösen', 'p', () => { if (m.length) return allein(m, f[st[m[0]]]); ton('schock'); zeig([figur('gleichstand'), el('h1', 'auf', gruppen(st).length === 1 ? 'Alle sind sich einig!' : 'Genau halbe-halbe!'), el('p', '', 'Keiner muss sich erklären.')], [kn('Weiter', 'p', fertig)], { zurueck: false }); })], { nacht: true }); }, 'arten');
  const allein = (m, was) => { for (const n of m) punkte[n]++; ton('schock'); const u = uhr((o.extra || 20) * 1000,() => { ton('verloren2', 0.6); fertig(); }, 5); zeig([figur('eo'), el('h1', 'auf', `${und(m)}, ${m.length > 1 ? 'erklärt euch' : 'erklär dich'}!`), was ? el('p', '', `Gewählt: ${was}`) : null, u.kiste], [kn(nr >= o.runden ? 'Fertig' : 'Nächste Frage', 'p', fertig)], { zurueck: false }); u.los(); };
  const fertig = () => (nr >= o.runden ? abrechnung(punkte, true, () => eo(o), { text: (n) => (n ? `${n}-mal in der Minderheit` : 'nie in der Minderheit') }) : runde());
  runde();
}

export function gleich(o) {
  const punkte = Object.fromEntries(o.namen.map((n) => [n, 0])), vorrat = Object.fromEntries(o.themen.map((t) => [t, GLEICHWORT[t].l])); let nr = 0, w, a;
  const runde = () => { nr++; const k = ziehGleich(vorrat).karte; w = k[1]; a = misch(k[2]); const g = el('div', 'namen'); g.append(...a.map((x) => el('div', 'wahlwort', x)));
    zeig([figur('gleich'), el('p', '', `Runde ${nr} von ${o.runden}`), el('h1', 'auf', w), g, el('p', '', 'Woran denken die meisten?')], [kn('Anderes Wort', 'leise', () => { nr--; runde(); }), kn(o.art === 'geheim' ? 'Geheim wählen' : 'Alle bereit', 'p', o.art === 'geheim' ? geheim : laut)]); ton('auf', 0.7); };
  const laut = () => aufNull('Auf null ruft jeder ein Wort davon', () => werAlles('Wer hat dasselbe gesagt?', 'Größte Gruppe antippen. Zwei gleich große? Beide.', o.namen, o.namen.length, (l) => zeigen(l), kn('Alle verschieden', '', () => zeigen([]))));
  const geheim = () => geheimRunde(o.namen, w, a, (st) => zeig([el('p', '', w), el('h1', 'eng', 'Denkt ihr gleich?')], [kn('Auflösen', 'p', () => zeigen(gleiche(st), st))], { nacht: true }));
  const zeigen = (l, st) => { for (const n of l) punkte[n]++; const eins = l.length === o.namen.length; ton(l.length ? 'sieg' : 'verloren2'); zeig([figur(eins ? 'geschafft' : l.length ? 'gleich' : 'gleichstand'), el('h1', 'auf', eins ? 'Alle dasselbe!' : l.length ? `Punkt für ${und(l)}` : 'Jeder denkt etwas anderes!'), st ? rangliste(gruppen(st).map((x) => [a[x.was], und(x.wer)])) : null], [kn(nr >= o.runden ? 'Zum Ende' : 'Nächstes Wort', 'p', fertig)], { zurueck: false }); if (st) document.querySelector('.rang').classList.add('worte'); };
  const fertig = () => (nr >= o.runden ? abrechnung(punkte, false, () => gleich(o)) : runde());
  runde();
}
