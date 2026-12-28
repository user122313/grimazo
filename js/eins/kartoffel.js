// Heiße Kartoffel: Das Handy selbst ist die Kartoffel. Wann sie hochgeht, weiß keiner.
import { wumm, puls, el, kn, zeig, ton, schlaege, spaeter, spielbild, figur, werWar, abrechnung, lage, rundeVerloren, buzzer, kasten } from './kern.js?v=4d522b00';
import { SAMMELN, KARTOFFEL, ABC, BUCHSTABEN } from './themen.js?v=4d522b00';
import { HEISS_MIN, HEISS_MAX, WEISS_NICHT_MS } from '../runde.js?v=4d522b00';
import { misch, zieher } from './regeln.js?v=4d522b00';
import { merkZieher } from './gedaechtnis.js?v=4d522b00';

const ziehWort = merkZieher('kartoffel-wort'), ziehThema = merkZieher('kartoffel-thema'), ziehAbc = merkZieher('kartoffel-abc'), ziehBuch = zieher();
/** Wie viele Karten aus diesem Thema auf diesem Handy noch nie dran waren. Buchstaben gehen nie aus. */
export const frischKartoffel = (t, art) => (art === 'wort' ? ziehWort.neu(t, KARTOFFEL[t].l) : art === 'sammeln' ? ziehThema.neu(t, SAMMELN[t].l.map((x) => x[1])) : null);
const trenner = (q, [, nach, t]) => (t !== undefined ? t : q.trenn === '' && /^[A-ZÄÖÜ]/.test(nach) ? ' ' : q.trenn === undefined ? ' ' : q.trenn);
export function kartoffel(o) {
  const strafen = Object.fromEntries(o.namen.map((n) => [n, 0])), wort = o.art === 'wort', abc = o.art === 'abc', schnur = o.extra || 1; let vorrat = Object.fromEntries(o.themen.map((t) => [t, wort ? KARTOFFEL[t].l : abc ? ABC[t].l : SAMMELN[t].l.map((x) => x[1])])); let nr = 0, start = misch(o.namen)[0], K, zahl, buch = '';
  const neu = () => { if (abc) buch = ziehBuch({ abc: BUCHSTABEN }).karte; else K = ziehWort(vorrat); };
  // Ein Thema pro Runde, mit Beispiel davor (Samet, 25.12.2026: „Es kamen irgendwelche Sätze … viel übersichtlicher“).
  const ziehRunde = zieher(), alle = vorrat; let thema;
  const beispiel = () => { if (!wort) return `Thema: ${(abc ? ABC : SAMMELN)[thema].name}`; const q = KARTOFFEL[thema], [a, b] = q.l[Math.floor(Math.random() * q.l.length)]; return `${q.name}. Steht da „${a}“, sagst du „${b}“.`; };
  const runde = () => { nr++; zahl = 0; thema = ziehRunde({ t: o.themen }).karte; vorrat = { [thema]: alle[thema] }; zeig([figur('kartoffel'), el('p', '', `Runde ${nr} von ${o.runden}`), el('h1', '', `${start} hat die Kartoffel`), el('p', '', abc ? 'Sag etwas mit dem Buchstaben, tipp und gib das Handy sofort weiter.' : wort ? 'Sag, was fehlt, tipp und gib das Handy sofort weiter.' : 'Nenne etwas, tipp und gib das Handy sofort weiter. Nichts doppelt!'), kasten('Diese Runde', beispiel())], [lage(strafen, nr, o.runden), o.themen.length > 1 ? kn('Anderes Thema', 'leise', () => { nr--; runde(); }) : null, kn('Zünden!', 'p', heiss)]); };
  const heiss = () => {
    if (wort) neu(); else if (abc) { K = ziehAbc(vorrat); neu(); } else K = ziehThema(vorrat); let davor = null, sperre = 0; const k = el('div', 'heiss'), f = el('p', ''), t = el('h1', ''), c = el('p', 'hinweis', ''), g = kn('Gesagt! Weitergeben', 'p zaehl', () => {
      if (Date.now() < sperre) return; zahl++; ton('swoosh', 0.8); if (wort) davor = K; if (wort || abc) neu(); zu(800); mal(true);
    }), nein = kn('Weiß nicht', '', () => { if (Date.now() < sperre) return; neu(); davor = null; ton('verloren2', 0.3); zu(WEISS_NICHT_MS, true); mal(true); }), falsch = kn('Stimmt nicht! Zurück damit', '', () => { zahl = Math.max(0, zahl - 1); davor = null; neu(); ton('verloren2', 0.4); mal(true); });
    // Nach dem Weitergeben nur 0,8 s gegen Doppeltippen, und die Knöpfe bleiben hell: Bei jedem Mal dunkel zu werden sah aus wie ein Ruckler. „Weiß nicht“ kostet echte Zeit, das darf man sehen.
    const zu = (ms, sichtbar) => { sperre = Date.now() + ms; if (!sichtbar) return; g.disabled = nein.disabled = true; spaeter(() => { g.disabled = nein.disabled = false; }, ms); };
    const mal = (neuDa) => { const q = wort ? KARTOFFEL[K.thema] : null; f.textContent = abc ? `${K.karte} mit` : wort ? q.frage : 'Nenne eins davon'; t.textContent = abc ? buch : wort ? K.karte[0] + (trenner(q, K.karte) === ' ' ? ' …' : '…') : K.karte; if (neuDa) { t.classList.remove('auf'); void t.offsetWidth; t.classList.add('auf'); }
      c.textContent = davor ? `Richtig war: ${davor.karte[0]}${trenner(KARTOFFEL[davor.thema], davor.karte)}${davor.karte[1]}` : zahl ? `${zahl}-mal weitergegeben` : ' '; falsch.disabled = !davor; };
    g.id = 'gesagt'; k.append(spielbild('kartoffel')); const zwei = el('div', 'zeile'); zwei.append(...(abc ? [nein] : [nein, falsch]));
    zeig([k, f, t, c], [g, wort || abc ? zwei : null], { nacht: true }); mal(); g.style.touchAction = 'manipulation';
    puls(0.62); schlaege(620); spaeter(knall, (window.HEISS_TEST || schnur * (HEISS_MIN + Math.random() * (HEISS_MAX - HEISS_MIN))));
  };
  const bummBild = figur('bumm'); // schon vorher da, damit beim Knall nichts lädt
  const knall = () => { ton('impact'); buzzer(false); zeig([bummBild, el('h1', 'knall riesig', 'Bumm!')], [], { nacht: true, zurueck: false }); wumm('rot'); spaeter(() => werWar('Wer hat das Handy in der Hand?', o.namen, (n) => {
    strafen[n]++; start = n; rundeVerloren([n], nr >= o.runden, () => (nr >= o.runden ? abrechnung(strafen, true, () => kartoffel(o)) : runde()));
  }), 1600); };
  runde();
}
