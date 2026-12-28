// Elfmeter mit einem Handy: Schütze wählt geheim, sagt laut etwas, gibt das Handy dem Tormann. Bühne: js/elfer.js.
// Samet, 26.12.2026: nur links und rechts. Wer raus ist, ist raus, die anderen spielen weiter: Platz 1, 2, 3 und so weiter.
import { vorbei, wieder } from '../zaehler.js?v=4fd2a4b2';
import { merkSpiel } from './gedaechtnis.js?v=4fd2a4b2';
import { el, kn, zeig, ton, gib, figur, medaille, rangliste, zweiTeams, TEAM, beimGehen, spaeter, schlussKnoepfe, ruhig, buzzer, teilen } from './kern.js?v=4fd2a4b2';
import { elferBuehne } from '../elfer.js?v=4fd2a4b2';
import { preloadSounds } from '../sfx.js?v=4fd2a4b2';
import { confetti } from '../fx.js?v=4fd2a4b2';
import { ELFER } from '../drama.js?v=4fd2a4b2';
import { misch, duellPaar, zaehlerNeu, teamPaarung } from './regeln.js?v=4fd2a4b2';

export function elfer(o) {
  let T = null, z = 0, S, K, ecke, sagt; const leben = {}, l = misch(o.namen), ms = { schuss: 1, sagen: 1, halten: 1 }, raus = [], zaehler = zaehlerNeu(), dabei = () => l.filter((n) => leben[n] > 0);
  const von = (n) => (T ? (T.a.includes(n) ? TEAM.a : TEAM.b) : n), wieViele = (n) => (n === 1 ? '1 Leben' : n + ' Leben');
  const los = () => { for (const k of T ? [TEAM.a, TEAM.b] : l) leben[k] = o.runden; duell(); };
  if (o.art === 'teams') zweiTeams(o.namen, 2, (t) => { T = t; los(); }); else los();
  const stand = (step, mehr) => { const da = T ? [S, K] : l.filter((n) => leben[n] > 0 || n === S || n === K); return { step, round: 1, z, schuetze: S, tormann: K, start: o.runden, leben: (da.length > 6 ? [S, K] : da).map((n) => ({ name: n, k: leben[von(n)], team: T ? von(n) : '' })), sagt: null, rufe: [], left: 0, sperre: 0, ...mehr }; };
  function buehne(st, ich, tipp) { const kiste = el('div', 'play stadion'), b = elferBuehne(tipp || (() => {}), !!tipp, () => false); kiste.append(b.e); zeig([], [], { ohneKopf: true, klasse: 'voll' }).replaceWith(kiste); beimGehen(() => b.aus()); b.male(st, ich, true, ms); return b; }
  function duell() {
    z++; [S, K] = T ? teamPaarung(T.a, T.b, z) : duellPaar(dabei(), zaehler); const finale = !T && l.length > 2 && dabei().length === 2;
    zeig([figur(finale ? 'finale' : 'elfer'), el('p', '', finale ? 'Finale' : `Elfmeter ${z}${T || l.length < 3 ? '' : `, noch ${dabei().length} dabei`}`), el('h1', 'auf', `${S} gegen ${K}`), el('p', '', !T && leben[S] === 1 && leben[K] === 1 ? 'Wer verliert, ist raus!' : `${S} schießt: ${wieViele(leben[von(S)])}. ${K} hält: ${wieViele(leben[von(K)])}.`)], [kn(`Handy zu ${S}`, 'p', () => { preloadSounds(); gib(S, `${K} schaut weg`, schuss); })]); if (finale) ton('puls', 0.6);
  }
  const schuss = () => buehne(stand('schuss'), S, (w) => { ecke = w; sagen(); });
  const sagen = () => buehne(stand('sagen'), S, (w) => { sagt = w; gib(K, `${S} sagt etwas. Wahrheit oder Lüge?`, halten); });
  const halten = () => buehne(stand('halten', { sagt, sperre: 1500 }), K, (haelt) => { ton('tief'); zeig([el('h1', 'eng', 'Alle herschauen!'), el('p', '', 'Halt das Handy so, dass es jeder sieht.')], [kn('Schuss!', 'p', () => zeigen(haelt))], { nacht: true, zurueck: false }); });
  function zeigen(haelt) {
    const tor = ecke !== haelt, verl = tor ? K : S, rest = leben[von(verl)] - 1; leben[von(verl)] = rest; const b = buehne(stand('zeigen', { result: { tor, ecke, sagt, haelt, verlierer: verl, team: T ? von(verl) : '', rest } }), null);
    if (!rest && !T) raus.push(verl); const ende = !rest && (T || dabei().length < 2);
    spaeter(() => { const w = kn(rest ? 'Nächster Elfmeter' : ende ? 'Zum Ergebnis' : 'Weiter', 'p e-rein', rest ? duell : !ende ? () => ausgeschieden(verl) : T ? () => strafe(verl) : sieger); w.id = 'weiter'; b.e.querySelector('.e-unten').append(w); }, ruhig() ? 600 : ELFER.fertig);
  }
  function ausgeschieden(n) {
    const rest = dabei(); ton('verloren2'); buzzer(false);
    zeig([figur('raus'), el('h1', 'auf', `${n} ist raus!`), el('h2', '', `Platz ${rest.length + 1}`), el('p', '', rest.length === 2 ? `Jetzt kommt das Finale: ${rest[0]} gegen ${rest[1]}.` : `${rest.length} spielen weiter. ${n} darf ab jetzt nur noch reinschreien.`)], [kn(rest.length === 2 ? 'Zum Finale' : 'Weiter', 'p', duell)], { zurueck: false });
  }
  function sieger() {
    const [n] = dabei(), liste = [n, ...raus.slice().reverse()], v = raus[0]; ton('sieg'); buzzer(true);
    const g = rangliste(liste.map((x, i) => [x, i === liste.length - 1 ? 'Strafe' : i ? '' : wieViele(leben[x]), '', i === liste.length - 1 ? 'schlecht' : ''])); g.classList.add('plaetze'); [...g.children].forEach((r, i) => r.prepend(medaille(i + 1)));
    vorbei(true); merkSpiel({ spiel: 'elfer', strafen: Object.fromEntries(l.map((x) => [x, x === v ? 1 : 0])), sieger: [n] }); zeig([figur('podium'), el('h1', 'auf', `${n} gewinnt!`), g], [kn(`Strafe für ${v}`, 'p', () => strafe(v))], { zurueck: false, rechts: teilen({ titel: `${n} gewinnt!`, bildname: 'podium', liste: liste.map((x, i) => [`${i + 1}. ${x}`, i === liste.length - 1 ? 'Strafe' : '']), letzter: true }) }); confetti({ count: 60, x: 0.1, y: 0.4 }); confetti({ count: 60, x: 0.9, y: 0.4 });
  }
  // Samet, 24.12.2026: Beim Elfmeter denkt sich die Runde die Strafe selbst aus, keine Vorschläge.
  function strafe(verl, still) { if (!still) { if (T) { vorbei(true); merkSpiel({ spiel: 'elfer', strafen: {}, sieger: [] }); } ton('bass'); buzzer(false); } zeig([figur('strafe'), el('h1', 'auf', T ? `${von(verl)} hat verloren!` : `Strafe für ${verl}`), el('p', '', T || l.length < 3 ? '' : 'Als Erster raus, also Letzter.'), el('p', '', 'Die Strafe denkt ihr euch selbst aus. Nichts, was wehtut, und keiner muss etwas posten.')], schlussKnoepfe(kn('Strafe erledigt: nochmal', 'p', () => { wieder(); elfer(o); }), () => strafe(verl, true)), { zurueck: false }); }
}
