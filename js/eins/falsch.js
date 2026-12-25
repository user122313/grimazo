// Der Falsche: Handy geht herum, einer (oder zwei) kennt das Wort nicht.
import { el, kn, zeig, ton, spaeter, figur, uhr, aufNull, werWar, strafsatz, kasten, endstand, gib } from './kern.js?v=d3826eec';
import { WORDS, EDITION_NAMES } from '../words.js?v=d3826eec';
import { streitMs } from '../game.js?v=d3826eec';
import { misch, zieher } from './regeln.js?v=d3826eec';

const zieh = zieher();
export function falsch(o) {
  const vorrat = Object.fromEntries(o.themen.map((t) => [t, WORDS[t]])), strafen = Object.fromEntries(o.namen.map((n) => [n, 0])), sitz = misch(o.namen); let nr = 0, w, F, strafe, erst;
  const runde = () => { nr++; w = zieh(vorrat); F = misch(o.namen).slice(0, o.art === 'zwei' ? 2 : 1); erst = misch(o.namen)[0]; strafe = strafsatz((nr - 1) / o.runden, nr >= o.runden); zeigWort(0); };
  const zeigWort = (i) => {
    if (i >= sitz.length) return reden(); const n = sitz[i];
    gib(n, `Runde ${nr} von ${o.runden}. ${i + 1} von ${sitz.length}`, () => {
      const f = F.includes(n), k = el('div', 'wort'), zu = () => k.replaceChildren(el('span', '', 'Hier gedrückt halten')), t = () => { const s = el('span', ''); s.append(el('strong', '', f ? 'Du bist der Falsche!' : w.karte)); if (o.art === 'hinweis') s.append(el('em', '', `Thema: ${EDITION_NAMES[w.thema]}`)); k.replaceChildren(s); };
      zu(); k.id = 'wort'; let ab = 0; const b = kn('Gemerkt, weitergeben', 'p', () => { ton('swoosh', 0.6); zeigWort(i + 1); }); b.disabled = true;
      k.onpointerdown = (e) => { e.preventDefault(); ab = Date.now(); t(); }; const los = () => { if (!ab) return; if (Date.now() - ab > 350) b.disabled = false; ab = 0; zu(); }; k.onpointerup = k.onpointercancel = k.onpointerleave = los; k.oncontextmenu = (e) => e.preventDefault();
      zeig([el('h2', '', `Nur für ${n}`), k, el('p', '', 'Merk es dir und lass dir nichts anmerken.')], [b]);
    });
  };
  const reden = () => zeig([figur('falsch'), el('h1', '', `${erst} fängt an`), el('p', '', `Reihum sagt jeder ein Wort dazu, zwei Runden lang. Nicht zu leicht, sonst ${o.art === 'zwei' ? 'wissen es die Falschen' : 'weiß es der Falsche'}.`), kasten('Darum geht es', strafe)], [kn('Zwei Runden vorbei: streiten!', 'p', streit)]);
  const streit = () => { const u = uhr(streitMs(o.namen.length), zeigen); zeig([el('h1', '', 'Wer hat nur so getan?'), u.kiste], [kn('Wir sind bereit', 'p', zeigen)], { nacht: true }); u.los(); ton('puls', 0.6); };
  const zeigen = () => aufNull('Auf null zeigt jeder auf einen', () => werWar('Auf wen zeigen die meisten?', o.namen, auf, [kn('Gleich viele: nochmal zeigen', '', zeigen)]));
  const auf = (n) => {
    zeig([el('h1', 'eng', `War es ${n}?`)], [], { nacht: true, zurueck: false }); ton('tief');
    spaeter(() => {
      const ja = F.includes(n), rest = F.filter((x) => x !== n); ton(ja ? 'richtig' : 'schock');
      if (ja) zeig([figur('erwischt'), el('h1', 'auf', `${n} war ${F.length > 1 ? 'einer der Falschen' : 'der Falsche'}!`), rest.length ? el('p', '', `Der zweite war ${rest[0]} und kommt davon.`) : null, el('p', '', `Letzte Chance: ${n} rät laut das Wort.`)], [kn('Wort aufdecken', 'p', () => { ton('auf'); zeig([el('p', '', 'Das Wort war'), el('h1', 'auf', w.karte), el('p', '', `Hat ${n} es gesagt?`)], [kn('Ja, erraten', '', () => sieg([n], F)), kn('Nein', 'p', () => erwischt(n))], { zurueck: false }); })], { zurueck: false });
      else zeig([figur('geschafft'), el('h1', 'auf', `${n} war es nicht!`), el('p', '', `${F.length > 1 ? 'Die Falschen waren' : 'Der Falsche war'} ${F.join(' und ')}. Das Wort war „${w.karte}“.`)], [kn('Weiter', 'p', () => sieg(F))], { zurueck: false });
    }, 2200);
  };
  const fertig = () => (nr >= o.runden ? endstand(strafen, true, () => falsch(o)) : runde()), knopf = () => (nr >= o.runden ? 'Erledigt: zum Ende' : 'Erledigt: nächste Runde');
  const erwischt = (n) => { strafen[n]++; ton('bass', 0.8); zeig([figur('strafe'), el('h1', 'auf', `Strafe für ${n}`), kasten('Die Strafe', strafe)], [kn(knopf(), 'p', fertig)], { zurueck: false }); };
  const sieg = (l, frei = l) => werWar(`${l.join(' und ')} ${l.length > 1 ? 'gewinnen' : 'gewinnt'}! Wer kriegt die Strafe?`, o.namen.filter((x) => !frei.includes(x)), erwischt);
  runde();
}
