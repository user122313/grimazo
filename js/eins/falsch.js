// Der Falsche: Handy geht herum, einer (oder zwei) kennt das Wort nicht.
import { el, kn, zeig, ton, spaeter, figur, uhr, aufNull, werWar, abrechnung, lage, rundeVerloren, gib } from './kern.js?v=4d522b00';
import { FALSCH } from './themen.js?v=4d522b00';
import { PAARE } from './paare.js?v=4d522b00';
import { streitMs } from '../game.js?v=4d522b00';
import { misch } from './regeln.js?v=4d522b00';
import { merkZieher } from './gedaechtnis.js?v=4d522b00';

const zieh = merkZieher('falsch');
/** Wie viele Wörter aus diesem Thema auf diesem Handy noch nie dran waren. */
export const frischFalsch = (t, art) => zieh.neu(t, (art === 'anders' ? PAARE : FALSCH)[t].l);
export function falsch(o) {
  // „Anderes Wort“: Der Falsche weiß nicht, dass er es ist. Beide Wörter stammen aus einer Karte mit vier sehr ähnlichen Antworten.
  const anders = o.art === 'anders', Q = anders ? PAARE : FALSCH, wieOft = ['', 'eine Runde', 'zwei Runden', 'drei Runden'][o.extra || 2];
  const vorrat = Object.fromEntries(o.themen.map((t) => [t, Q[t].l])), strafen = Object.fromEntries(o.namen.map((n) => [n, 0])), sitz = misch(o.namen); let nr = 0, w, F, erst;
  const runde = () => { nr++; w = zieh(vorrat); if (anders) { const [a, b] = misch(w.karte); w = { thema: w.thema, karte: a, statt: b }; } F =misch(o.namen).slice(0, o.art === 'zwei' ? 2 : 1); erst = misch(o.namen)[0]; zeigWort(0); };
  const zeigWort = (i) => {
    if (i >= sitz.length) return reden(); const n = sitz[i];
    gib(n, `Runde ${nr} von ${o.runden}. ${i + 1} von ${sitz.length}`, () => {
      const f = F.includes(n), k = el('div', 'wort'), zu = () => k.replaceChildren(el('span', '', 'Hier gedrückt halten')), t = () => { const s = el('span', ''); s.append(el('strong', '', f ? w.statt || 'Du bist der Falsche!' : w.karte)); if (o.art === 'hinweis') s.append(el('em', '', `Thema: ${FALSCH[w.thema].name}`)); k.replaceChildren(s); };
      zu(); k.id = 'wort'; let ab = 0; const b = kn('Gemerkt, weitergeben', 'p', () => { ton('swoosh', 0.6); zeigWort(i + 1); }); b.disabled = true;
      k.onpointerdown = (e) => { e.preventDefault(); ab = Date.now(); t(); }; const los = () => { if (!ab) return; if (Date.now() - ab > 350) b.disabled = false; ab = 0; zu(); }; k.onpointerup = k.onpointercancel = k.onpointerleave = los; k.oncontextmenu = (e) => e.preventDefault();
      zeig([el('h2', '', `Nur für ${n}`), k, el('p', '', anders ? 'Einer hat ein anderes Wort. Vielleicht du.' : 'Merk es dir und lass dir nichts anmerken.')], [b]);
    });
  };
  const reden = () => zeig([figur('falsch'), el('h1', '', `${erst} fängt an`), el('p', '', anders ? `Reihum sagt jeder etwas zu seinem Wort, ${wieOft} lang. Hört genau hin: Vielleicht bist du selbst der Falsche.` : `Reihum sagt jeder ein Wort dazu, ${wieOft} lang. Nicht zu leicht, sonst ${o.art === 'zwei' ? 'wissen es die Falschen' : 'weiß es der Falsche'}.`)], [lage(strafen, nr, o.runden), kn('Neues Wort, neue Rollen', 'leise', () => { nr--; runde(); }), kn('Alle waren dran: streiten!', 'p', streit)]);
  const streit = () => { const u = uhr(streitMs(o.namen.length), zeigen); zeig([el('h1', '', anders ? 'Wer hat ein anderes Wort?' : 'Wer hat nur so getan?'), u.kiste], [kn('Wir sind bereit', 'p', zeigen)], { nacht: true }); u.los(); ton('puls', 0.6); };
  const zeigen = () => aufNull('Auf null zeigt jeder auf einen', () => werWar('Auf wen zeigen die meisten?', o.namen, auf, [kn('Gleich viele: nochmal zeigen', '', zeigen)]));
  const auf = (n) => {
    zeig([el('h1', 'eng', `War es ${n}?`)], [], { nacht: true, zurueck: false }); ton('tief');
    spaeter(() => {
      const ja = F.includes(n), rest = F.filter((x) => x !== n); ton(ja ? 'richtig' : 'schock');
      if (ja) zeig([figur('erwischt'), el('h1', 'auf', `${n} war ${F.length > 1 ? 'einer der Falschen' : 'der Falsche'}!`), rest.length ? el('p', '', `Der zweite war ${rest[0]} und kommt davon.`) : null, el('p', '', anders ? `${n} hatte „${w.statt}“. Letzte Chance: Rate laut das Wort der anderen.` : `Letzte Chance: ${n} rät laut das Wort.`)], [kn('Wort aufdecken', 'p', () => { ton('auf'); zeig([el('p', '', 'Das Wort war'), el('h1', 'auf', w.karte), el('p', '', `Hat ${n} es gesagt?`)], [kn('Ja, erraten', '', () => sieg([n], F)), kn('Nein', 'p', () => erwischt(n))], { zurueck: false }); })], { zurueck: false });
      else zeig([figur('geschafft'), el('h1', 'auf', `${n} war es nicht!`), el('p', '', `${F.length > 1 ? 'Die Falschen waren' : 'Der Falsche war'} ${F.join(' und ')}. Das Wort war „${w.karte}“${anders ? `, das andere „${w.statt}“` : ''}.`)], [kn('Weiter', 'p', () => sieg(F))], { zurueck: false });
    }, 2200);
  };
  const fertig = () => (nr >= o.runden ? abrechnung(strafen, true, () => falsch(o)) : runde());
  const erwischt = (n) => { strafen[n]++; rundeVerloren([n], nr >= o.runden, fertig); };
  const sieg = (l, frei = l) => werWar(`${l.join(' und ')} ${l.length > 1 ? 'gewinnen' : 'gewinnt'}! Wer verliert die Runde?`, o.namen.filter((x) => !frei.includes(x)), erwischt);
  runde();
}
