// Heiße Kartoffel: Das Handy selbst ist die Kartoffel. Wann sie hochgeht, weiß keiner.
import { wumm, puls, el, kn, zeig, ton, takt, spaeter, spielbild, figur, werWar, strafwahl, endstand, buzzer } from './kern.js?v=d3826eec';
import { BIETEN_PAKETE, KARTOFFEL_PAKETE } from '../pakete.js?v=d3826eec';
import { HEISS_MIN, HEISS_MAX, WEITER_MS, WEISS_NICHT_MS } from '../runde.js?v=d3826eec';
import { misch, zieher } from './regeln.js?v=d3826eec';

const ziehWort = zieher(), ziehThema = zieher();
const trenner = (q, [, nach, t]) => (t !== undefined ? t : q.trenn === '' && /^[A-ZÄÖÜ]/.test(nach) ? ' ' : q.trenn === undefined ? ' ' : q.trenn);
export function kartoffel(o) {
  const strafen = Object.fromEntries(o.namen.map((n) => [n, 0])), wort = o.art === 'wort', vorrat = Object.fromEntries(o.themen.map((t) => [t, wort ? KARTOFFEL_PAKETE[t].karten : BIETEN_PAKETE[t].map((x) => x[1])])); let nr = 0, start = misch(o.namen)[0], K, zahl;
  const neu = () => { K = ziehWort(vorrat); };
  const runde = () => { nr++; zahl = 0; zeig([figur('kartoffel'), el('p', '', `Runde ${nr} von ${o.runden}`), el('h1', '', `${start} hat die Kartoffel`), el('p', '', wort ? 'Sag, was fehlt, tipp und gib das Handy sofort weiter.' : 'Nenne etwas, tipp und gib das Handy sofort weiter. Nichts doppelt!')], [kn('Zünden!', 'p', heiss)]); };
  const heiss = () => {
    if (wort) neu(); else K = ziehThema(vorrat); let davor = null, sperre = 0; const k = el('div', 'heiss'), f = el('p', ''), t = el('h1', ''), c = el('p', 'hinweis', ''), g = kn('Gesagt! Weitergeben', 'p zaehl', () => {
      if (Date.now() < sperre) return; zahl++; ton('swoosh', 0.8); if (wort) { davor = K; neu(); } zu(WEITER_MS); mal(true);
    }), nein = kn('Weiß nicht', '', () => { if (Date.now() < sperre) return; neu(); davor = null; ton('verloren2', 0.3); zu(WEISS_NICHT_MS); mal(true); }), falsch = kn('Stimmt nicht! Zurück damit', '', () => { zahl = Math.max(0, zahl - 1); davor = null; neu(); ton('verloren2', 0.4); mal(true); });
    const zu = (ms) => { sperre = Date.now() + ms; g.disabled = nein.disabled = true; spaeter(() => { g.disabled = nein.disabled = false; }, ms); };
    const mal = (neuDa) => { const q = wort ? KARTOFFEL_PAKETE[K.thema] : null; f.textContent = wort ? q.frage : 'Nenne eins davon'; t.textContent = wort ? K.karte[0] + (trenner(q, K.karte) === ' ' ? ' …' : '…') : K.karte; if (neuDa) { t.classList.remove('auf'); void t.offsetWidth; t.classList.add('auf'); }
      c.textContent = davor ? `Richtig war: ${davor.karte[0]}${trenner(KARTOFFEL_PAKETE[davor.thema], davor.karte)}${davor.karte[1]}` : zahl ? `${zahl}-mal weitergegeben` : ' '; falsch.disabled = !davor; };
    g.id = 'gesagt'; k.append(spielbild('kartoffel')); const zwei = el('div', 'zeile'); zwei.append(nein, falsch);
    zeig([k, f, t, c], [g, wort ? zwei : null], { nacht: true }); mal(); g.style.touchAction = 'manipulation';
    puls(0.62); takt(() => ton('herz', 0.9), 620); spaeter(knall, (window.HEISS_TEST || HEISS_MIN + Math.random() * (HEISS_MAX - HEISS_MIN)));
  };
  const knall = () => { ton('impact'); ton('richtig'); buzzer(false); zeig([el('h1', 'auf riesig', 'Bumm!')], [], { nacht: true, zurueck: false }); wumm('rot'); spaeter(() => werWar('Wer hat das Handy in der Hand?', o.namen, (n) => {
    strafen[n]++; start = n; strafwahl({ verl: [n], best: [], schluss: nr >= o.runden, ohne: ['Totalausfall', 'Socken-Urteil', 'Zeitlupe'], knopf: nr >= o.runden ? 'Erledigt: zum Ende' : 'Erledigt: nächste Runde', weiter: () => (nr >= o.runden ? endstand(strafen, true, () => kartoffel(o)) : runde()) });
  }), 1600); };
  runde();
}
