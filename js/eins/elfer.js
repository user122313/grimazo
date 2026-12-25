// Elfmeter mit einem Handy: Schütze wählt geheim, sagt laut etwas, gibt das Handy dem Tormann. Bühne: js/elfer.js, unverändert.
import { el, kn, zeig, ton, gib, figur, zweiTeams, TEAM, beimGehen, spaeter, nachHause, ruhig, buzzer } from './kern.js?v=d3826eec';
import { elferBuehne } from '../elfer.js?v=d3826eec';
import { ELFER } from '../drama.js?v=d3826eec';
import { misch, paarung, teamPaarung } from './regeln.js?v=d3826eec';

export function elfer(o) {
  let T = null, z = 0, S, K, ecke, sagt; const leben = {}, l = misch(o.namen), ms = { schuss: 1, sagen: 1, halten: 1 };
  const von = (n) => (T ? (T.a.includes(n) ? TEAM.a : TEAM.b) : n);
  const los = () => { for (const k of T ? [TEAM.a, TEAM.b] : l) leben[k] = o.runden; duell(); };
  if (o.art === 'teams') zweiTeams(o.namen, 2, (t) => { T = t; los(); }); else los();
  const stand = (step, mehr) => ({ step, round: 1, z, schuetze: S, tormann: K, start: o.runden, leben: (T || l.length > 6 ? [S, K] : l).map((n) => ({ name: n, k: leben[von(n)] })), sagt: null, rufe: [], left: 0, sperre: 0, ...mehr });
  function buehne(st, ich, tipp) { const kiste = el('div', 'play stadion'), b = elferBuehne(tipp || (() => {}), !!tipp, () => false); kiste.append(b.e); zeig([], [], { ohneKopf: true, klasse: 'voll' }).replaceWith(kiste); beimGehen(() => b.aus()); b.male(st, ich, true, ms); return b; }
  function duell() {
    z++; [S, K] = T ? teamPaarung(T.a, T.b, z) : paarung(l, z);
    zeig([figur('elfer'), el('p', '', `Elfmeter ${z}`), el('h1', 'auf', `${S} gegen ${K}`), el('p', '', T ? `${von(S)} schießt: ${leben[von(S)]} Leben. ${von(K)} hält: ${leben[von(K)]} Leben.` : `${S} schießt, ${K} steht im Tor.`)], [kn(`Handy zu ${S}`, 'p', () => gib(S, `${K} schaut weg`, schuss))]);
  }
  const schuss = () => buehne(stand('schuss'), S, (w) => { ecke = w; sagen(); });
  const sagen = () => buehne(stand('sagen'), S, (w) => { sagt = w; gib(K, `${S} sagt etwas. Wahrheit oder Lüge?`, halten); });
  const halten = () => buehne(stand('halten', { sagt, sperre: 1500 }), K, (haelt) => { ton('tief'); zeig([el('h1', 'eng', 'Alle herschauen!'), el('p', '', 'Halt das Handy so, dass es jeder sieht.')], [kn('Schuss!', 'p', () => zeigen(haelt))], { nacht: true, zurueck: false }); });
  function zeigen(haelt) {
    const tor = ecke !== haelt, verl = tor ? K : S, rest = leben[von(verl)] - 1; leben[von(verl)] = rest; const b = buehne(stand('zeigen', { result: { tor, ecke, sagt, haelt, verlierer: verl, rest } }), null);
    spaeter(() => { const w = kn(rest ? 'Nächster Elfmeter' : 'Zur Strafe', 'p e-rein', rest ? duell : () => strafe(verl)); w.id = 'weiter'; b.e.querySelector('.e-unten').append(w); }, ruhig() ? 600 : ELFER.fertig);
  }
  // Samet, 24.12.2026: Beim Elfmeter denkt sich die Runde die Strafe selbst aus, keine Vorschläge.
  function strafe(verl) { ton('bass'); buzzer(false); zeig([figur('strafe'), el('h1', 'auf', `${von(verl)} hat verloren!`), el('p', '', 'Die Strafe denkt ihr euch selbst aus. Einigt euch laut.')], [kn('Strafe erledigt: nochmal', 'p', () => elfer(o)), kn('Anderes Spiel', '', nachHause)], { zurueck: false }); }
}
