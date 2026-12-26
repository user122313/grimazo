// Vorsätze-Raten: Jeder tippt geheim einen Vorsatz für 2027, die Gruppe rät, von wem er ist.
import { el, kn, zeig, ton, figur, gib, aufNull, werWar, abrechnung, spaeter } from './kern.js?v=db5b038f';
import { IDEEN as ALTE, VORSATZ_MAX, putzen } from '../vorsatz.js?v=db5b038f';
import { MEHR } from '../mehr.js?v=db5b038f';
import { misch } from './regeln.js?v=db5b038f';

const IDEEN = [...ALTE, ...(MEHR.vorsatz ? MEHR.vorsatz.ideen.l : [])];
// Zwei Zettel bleiben zu: So kann keiner ausrechnen, von wem der letzte ist. Wer nie dran war, wird nicht gewertet.
export function vorsatz(o) {
  const punkte = Object.fromEntries(o.namen.map((n) => [n, 0])), zwei = o.namen.length <= 5 ? 2 : 1, dran = new Set(), zettel = [], reihe = [...o.namen, ...(zwei > 1 ? o.namen : [])]; let nr = 0;
  const schreiben = (i) => {
    if (i >= reihe.length) { const l = misch(zettel); zettel.splice(0, zettel.length, ...l.slice(2)); return raten(); } const n = reihe[i];
    gib(n, i ? `${i} von ${reihe.length} Zetteln ${i === 1 ? 'ist' : 'sind'} drin` : 'Jeder schreibt geheim', () => {
      const f = el('form', 'zettel'), t = el('textarea'), ok = kn('Abgeben', 'p', () => { const x = putzen(t.value); if (x.length < 3) return; zettel.push({ n, x }); ton('swoosh', 0.6); schreiben(i + 1); }); t.maxLength = VORSATZ_MAX; t.placeholder = 'Mehr schlafen als mein Handy'; t.setAttribute('aria-label', 'Dein Vorsatz'); t.autocomplete = 'off'; ok.disabled = true; ok.id = 'abgeben';
      t.oninput = () => { ok.disabled = putzen(t.value).length < 3; }; f.append(t); f.onsubmit = (e) => e.preventDefault();
      zeig([el('p', '', `Nur für ${n}`), el('h1', '', 'Was machst du 2027 besser?'), f, kn('Mir fällt nichts ein', 'leise', () => { t.value = misch(IDEEN)[0]; t.oninput(); })], [ok]); t.focus();
    });
  };
  const raten = () => { if (nr >= zettel.length) return abrechnung(Object.fromEntries(Object.entries(punkte).filter(([n]) => dran.has(n))), false, () => vorsatz(o)); const z = zettel[nr++]; dran.add(z.n); zeig([el('p', '', `Zettel ${nr} von ${zettel.length}`), el('h2', '', 'Von wem ist das?'), el('div', 'wort lesen auf', `„${z.x}“`), el('p', '', 'Lest es laut vor und beobachtet die Gesichter. Deiner? Bleib ernst.')], [kn('Auf einen zeigen', 'p', () => zeigen(z))]); ton('auf', 0.7); };
  const zeigen = (z) => aufNull('Auf null zeigt jeder auf einen', () => werWar('Auf wen zeigen die meisten?', o.namen, (n) => auf(z, n), [kn('Gleich viele: nochmal zeigen', '', () => zeigen(z))]));
  const auf = (z, n) => { zeig([el('h1', 'eng', `Ist er von ${n}?`)], [], { nacht: true, zurueck: false }); ton('tief'); spaeter(() => { const ja = n === z.n; if (!ja) punkte[z.n]++; ton(ja ? 'richtig' : 'schock'); zeig([figur(ja ? 'erwischt' : 'geschafft'), el('h1', 'auf', ja ? `Erwischt, ${n}!` : `Nein, von ${z.n}!`), el('p', '', ja ? 'Kein Punkt fürs Pokerface.' : `${z.n} kriegt einen Punkt fürs Pokerface.`)], [kn(nr >= zettel.length ? 'Zum Ende' : 'Nächster Zettel', 'p', raten)], { zurueck: false }); }, 1900); };
  schreiben(0);
}
