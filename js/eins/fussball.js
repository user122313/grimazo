// Drei Spiele, die nur mit Fußball gehen (Samet, 25.12.2026): Wer ist der Profi?, Zwei Vereine, Blinde Top 5. Am Ende jeder Runde steht immer eine Strafe.
import { el, kn, zeig, ton, spaeter, ruhig, gib, figur, werWar, aufNull, uhr, strafwahl, endstand, kasten, wumm, puls, buzzer } from './kern.js?v=aa5804fc';
import { PROFI, VEREINE } from './themen.js?v=aa5804fc';
import { misch } from './regeln.js?v=aa5804fc';
import { merkZieher } from './gedaechtnis.js?v=aa5804fc';

const karten = (themen) => Object.fromEntries(themen.map((t) => [t, PROFI[t].l])), ohne = (l, n) => l.filter((x) => x !== n);
/** Erst Spannung, dann kurz Stille, dann die Auflösung. */
function gleich(text, weiter) { zeig([el('h1', 'eng', text)], [], { nacht: true, zurueck: false }); ton('puls', 0.6); puls(0.7); spaeter(weiter, ruhig() ? 500 : 1900); }

// ---------- Wer ist der Profi? ----------
const ziehProfi = merkZieher('fussball-profi');
export function profi(o) {
  const strafen = Object.fromEntries(o.namen.map((n) => [n, 0])), l = misch(o.namen); let nr = 0, P, wer;
  const runde = () => { P = l[nr % l.length]; nr++; gib(P, `Runde ${nr} von ${o.runden}. ${P} wird ein Fußballer.`, waehlen); };
  const waehlen = () => {
    const drei = []; while (drei.length < 3) { const k = ziehProfi(karten(o.themen)).karte; if (!drei.includes(k)) drei.push(k); }
    const g = el('div', 'arten'); for (const n of drei) g.append(kn(n, 'wahl', () => { wer = n; fragen(o.extra || 10); }));
    zeig([el('p', '', `Nur für ${P}`), el('h1', '', 'Wer willst du sein?'), g, el('p', '', 'Nimm einen, den du gut kennst.')], [kn('Drei andere', 'leise', waehlen)]);
  };
  function fragen(n) {
    const z = el('div', 'zahl', String(n)), h = el('p', 'hinweis', 'Stellt reihum Fragen.'), t = el('p', '', n === 1 ? 'Frage übrig' : 'Fragen übrig');
    const antwort = (ja) => () => {
      n--; z.textContent = n; t.textContent = n === 1 ? 'Frage übrig' : 'Fragen übrig'; h.textContent = ja ? 'Ja!' : 'Nein!'; ton(ja ? 'hoch' : 'tief', 0.6); wumm(ja ? 'hell' : 'spiel');
      z.classList.remove('knall'); void z.offsetWidth; z.classList.add('knall'); if (n <= 3) { ton('herz'); document.body.classList.add('eile'); } if (!n) spaeter(letzter, 900);
    };
    const j = el('div', 'zeile'); j.append(kn('Nein', '', antwort(false)), kn('Ja', '', antwort(true)));
    zeig([el('p', '', `${P} ist ein Fußballer`), z, t, h, el('p', '', `${P} behält das Handy und antwortet nur mit Ja oder Nein.`)], [j, kn('Erraten!', 'p', () => aufdecken(true))], { karte: true });
  }
  const letzter = () => zeig([el('h1', 'eng', 'Letzter Tipp!'), el('p', '', 'Einigt euch laut auf einen Namen.')], [kn('Falsch', '', () => aufdecken(false)), kn('Richtig', 'p', () => aufdecken(true))], { nacht: true, zurueck: false });
  const aufdecken = (erraten) => gleich(`${P} war …`, () => {
    if (erraten) strafen[P]++; ton('richtig'); buzzer(!erraten);
    zeig([figur(erraten ? 'erwischt' : 'sieger'), el('h1', 'knall', wer), el('p', '', erraten ? `Aufgeflogen! ${P} kriegt die Strafe.` : `Keiner kam drauf. ${P} sucht aus, wen es trifft.`)], [kn(erraten ? 'Zur Strafe' : 'Opfer aussuchen', 'p', () => (erraten ? strafe(P, []) : werWar(`${P}, wen trifft es?`, ohne(o.namen, P), (n) => { strafen[n]++; strafe(n, [P]); })))], { zurueck: false });
  });
  const strafe = (n, chef) => strafwahl({ verl: [n], best: chef, chef, schluss: nr >= o.runden, knopf: nr >= o.runden ? 'Erledigt: zum Ende' : 'Erledigt: nächste Runde', weiter: () => (nr >= o.runden ? endstand(strafen, true, () => profi(o)) : runde()) });
  runde();
}

// ---------- Zwei Vereine ----------
const ziehPaar = merkZieher('fussball-paar');
export function vereine(o) {
  const strafen = Object.fromEntries(o.namen.map((n) => [n, 0])); let nr = 0, drin, V;
  const runde = () => { nr++; drin = misch(o.namen); zeig([figur('vereine'), el('p', '', `Runde ${nr} von ${o.runden}`), el('h1', 'auf', 'Alle sind in Gefahr'), el('p', '', 'Wer richtig ruft, ist sicher. Der Letzte kriegt die Strafe.')], [kn('Erste zwei Vereine', 'p', paar)]); };
  const paar = () => aufNull(drin.length === 2 ? `${drin[0]} gegen ${drin[1]}` : 'Gleich kommen zwei Vereine', zeigen, 1);
  function zeigen() {
    V = ziehPaar({ alle: VEREINE }).karte; const p = el('div', 'paar'); p.append(el('div', 'a', V[0]), el('span', '', 'und'), el('div', 'b', V[1]));
    const u = uhr((o.extra || 25) * 1000,() => loesung(false), 5); zeig([el('p', '', drin.length === 2 ? 'Finale!' : `Noch ${drin.length} in Gefahr`), el('h2', '', 'Wer war bei beiden?'), p, u.kiste], [kn('Gerufen!', 'p', () => loesung(true))]); u.los(); ton('auf');
  }
  function loesung(gerufen) {
    const g = el('div', 'rang'); V[2].forEach((x) => { const r = el('div', 'r'); r.append(el('b', '', x)); g.append(r); }); ton(gerufen ? 'schock' : 'verloren2');
    zeig([el('p', '', `${V[0]} und ${V[1]}`), el('h1', '', gerufen ? 'Stimmt der Name?' : 'Keiner wusste es!'), g, el('p', '', 'Es kann noch mehr geben. Ihr entscheidet.')], gerufen ? [kn('Falsch, neue Vereine', '', paar), kn('Stimmt!', 'p', () => werWar('Wer hat es gerufen?', drin, sicher))] : [kn('Neue Vereine', 'p', paar)]);
  }
  function sicher(n) {
    drin = ohne(drin, n); ton('hoch', 0.8);
    if (drin.length > 1) return zeig([el('h1', 'auf', `${n} ist sicher!`), el('p', '', 'Noch in Gefahr'), el('h2', '', drin.join(', '))], [kn('Nächste zwei Vereine', 'p', paar)]);
    const v = drin[0]; strafen[v]++; gleich('Übrig bleibt …', () => { ton('impact', 0.8); buzzer(false); zeig([figur('erwischt'), el('h1', 'knall', `${v}!`), el('p', '', 'Kein einziger Name. Das wird teuer.')], [kn('Zur Strafe', 'p', () => strafwahl({ verl: [v], best: [n], chef: [n], schluss: nr >= o.runden, knopf: nr >= o.runden ? 'Erledigt: zum Ende' : 'Erledigt: nächste Runde', weiter: () => (nr >= o.runden ? endstand(strafen, true, () => vereine(o)) : runde()) }))], { zurueck: false }); });
  }
  runde();
}

// ---------- Blinde Top 5 ----------
const ziehThema = merkZieher('fussball-thema');
export function top5(o) {
  const strafen = Object.fromEntries(o.namen.map((n) => [n, 0])), l = misch(o.namen); let nr = 0, start = 0, platz, fuenf, i, frage, setzer;
  const runde = () => { nr++; const t = ziehThema({ alle: o.themen }).karte; frage = PROFI[t].frage; fuenf = misch(PROFI[t].l).slice(0, 5); platz = Array(5).fill(null); setzer = []; i = 0;
    zeig([figur('top5'), el('p', '', `Runde ${nr} von ${o.runden}`), el('h1', 'auf', frage), el('p', '', 'Fünf Namen kommen einzeln. Wer dran ist, setzt sofort. Tauschen geht nicht.')], [kn(`${l[start % l.length]} fängt an`, 'p', setzen)]); ton('auf', 0.7); };
  const tafel = (tippen) => { const g = el('div', 'tafel'); platz.forEach((x, k) => { const b = x ? el('div', 'platz voll') : kn('', 'platz', () => tippen(k)); if (!x) b.setAttribute('aria-label', 'Platz ' + (k + 1)); b.append(el('b', '', String(k + 1)), el('span', '', x ? x.name : 'frei')); if (x) b.append(el('small', '', x.wer)); g.append(b); }); return g; };
  function setzen() {
    const wer = l[(start + i) % l.length], name = fuenf[i], t = tafel((k) => { platz[k] = { name, wer }; if (!setzer.includes(wer)) setzer.push(wer); i++; ton('impact', 0.6); wumm('spiel'); if (i < 5) setzen(); else fertig(); });
    zeig([el('p', '', `${wer} setzt`), el('h1', 'knall', name), t], [el('p', 'mittig', i === 4 ? 'Der Letzte muss auf den freien Platz.' : `Noch ${4 - i} ${i === 3 ? 'Name' : 'Namen'}. Die anderen dürfen schreien.`)]); if (i) ton('schock', 0.5);
  }
  const fertig = () => { start += 5; zeig([el('p', '', frage), el('h1', '', 'Eure Top 5'), tafel(() => {}), el('p', '', 'Streitet: Wer hat am schlechtesten gesetzt?')], [kn('Auf einen zeigen', 'p', zeigen)]); ton('puls', 0.5); };
  const zeigen = () => aufNull('Auf null zeigt jeder auf einen', () => werWar('Auf wen zeigen die meisten?', setzer, (n) => { strafen[n]++; gleich('Verbockt hat es …', () => { ton('impact', 0.8); buzzer(false); zeig([figur('erwischt'), el('h1', 'knall', `${n}!`), kasten('Dein Werk', platz.map((x, k) => [x, k]).filter(([x]) => x.wer === n).map(([x, k]) => `${x.name} auf Platz ${k + 1}`).join(', '))], [kn('Zur Strafe', 'p', () => strafwahl({ verl: [n], best: [], schluss: nr >= o.runden, knopf: nr >= o.runden ? 'Erledigt: zum Ende' : 'Erledigt: nächste Runde', weiter: () => (nr >= o.runden ? endstand(strafen, true, () => top5(o)) : runde()) }))], { zurueck: false }); }); }, [kn('Gleich viele: nochmal zeigen', '', zeigen)]));
  runde();
}
