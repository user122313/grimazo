// Punktlandung: Start, die Uhr verschwindet, im Kopf mitzählen, Stopp. Wer am weitesten daneben liegt, kriegt die Strafe.
import { el, figur, kn, zeig, ton, spaeter, ruhig, rangliste, rangAuftritt, strafwahl, endstand, zweiTeams, TEAM, kasten, wumm, puls, buzzer } from './kern.js?v=db5b038f';
import { misch, abstand, zieher, sekunden } from './regeln.js?v=db5b038f';

export const ZIELE = [5, 6.5, 7.77, 8, 9, 11, 12, 13.5, 15, 17, 20];
export const STOERER = ['Zählt laut mit, aber falsch.', 'Ruft immer wieder „Jetzt!“', 'Klatscht einen Takt, der dauernd wechselt.', 'Stellt lauter Rechenaufgaben.', 'Zählt rückwärts von 20.', 'Flüstert „Zu spät, zu spät“.', 'Lacht so laut ihr könnt.', 'Ruft wilde Zahlen durcheinander.', 'Starrt ihn an und sagt kein Wort.', 'Zählt ganz, ganz langsam mit.', 'Summt alle ein anderes Lied.', 'Fragt ihn, was er heute gegessen hat.'];
const ziehZiel = zieher(), ziehStoerer = zieher(), z2 = (x) => x.toFixed(2).replace('.', ','), kurz = (x) => String(x).replace('.', ',');

export function punkt(o) {
  const teams = o.art === 'teams', strafen = {}, treffer = {}, ich = misch(o.namen); let T = null, nr = 0, ziel, Z, L, stoer;
  const los = (l) => { for (const n of l) strafen[n] = 0; runde(); };
  if (teams) zweiTeams(o.namen, 2, (t) => { T = t; los([TEAM.a, TEAM.b]); }); else los(ich);
  const von = (n) => (T.a.includes(n) ? TEAM.a : TEAM.b);
  function runde() {
    nr++; Z = []; ziel = teams ? 30 : o.art === 'zufall' ? ziehZiel({ z: ZIELE }).karte : 10; stoer = o.extra ? ziehStoerer({ s: STOERER }).karte : 'Seid ganz still.';
    const dreh = (l) => l.map((_, i) => l[(i + nr - 1) % l.length]); L = teams ? [...dreh(T.a), ...dreh(T.b)] : dreh(ich);
    zeig([figur('punkt'), el('p', '', `Runde ${nr} von ${o.runden}`), el('h1', 'auf', teams ? 'Zusammen 30 Sekunden' : `Stopp bei ${kurz(ziel)} Sekunden`), el('p', '', teams ? 'Jeder im Team stoppt ein Stück. Alle Stücke zusammen sollen genau 30 Sekunden sein. Keine Absprache mehr, sobald es losgeht!' : 'Die Uhr siehst du nicht. Zähl im Kopf und drück im richtigen Moment.'), kasten('Alle anderen', stoer)], [kn(`Handy zu ${L[0]}`, 'p', () => dran(0))]); ton('auf');
  }
  function dran(i) {
    const n = L[i], best = !teams && Z.length ? abstand(Z, ziel).liste[0] : null;
    zeig([el('p', '', teams ? `${von(n)}, ${T.a.includes(n) ? i + 1 : i + 1 - T.a.length}. von ${T.a.includes(n) ? T.a.length : T.b.length}` : `Ziel: ${z2(ziel)} Sekunden`), el('h1', 'auf', `${n} ist dran`), el('p', '', best ? `Zu schlagen: ${best.n} mit ${z2(best.zahl)}` : teams ? 'Zusammen genau 30 Sekunden.' : 'Drück Start und zähl im Kopf.'), kasten('Alle anderen', stoer)], [kn('Start', 'p zaehl', (b) => lauf(i, b.zeit))], { nacht: true });
    const b = document.querySelector('#b>.zaehl'); b.onclick = ((f) => (e) => { b.zeit = e.timeStamp; f(e); })(b.onclick);
  }
  function lauf(i, t0) {
    let fertig = false; const stopp = (t) => { if (fertig || t - t0 < 250) return; fertig = true; ton('tipp', 0.5); teams ? merken(i, sekunden(t - t0)) : zahl(i, sekunden(t - t0)); }; // die ersten 0,25 s zählt noch der Start-Tipp
    const b = el('button', 'p zaehl stopp', 'Stopp!'); b.type = 'button'; b.onpointerdown = (e) => stopp(e.timeStamp); b.onclick = (e) => stopp(e.timeStamp); // sofort beim Berühren, nicht erst beim Loslassen
    zeig([el('p', '', L[i]), el('h1', '', 'Die Uhr läuft'), el('p', '', teams ? 'Zusammen 30 Sekunden' : `Stopp bei ${z2(ziel)}`)], [b], { nacht: true, zurueck: false });
    // Das Licht schlägt absichtlich unregelmäßig, sonst könnte man damit mitzählen.
    if (o.extra) { const schlag = () => { const s = 0.45 + Math.random() * 1.1; puls(s); ton('herz', 0.5); spaeter(schlag, s * 1000); }; spaeter(schlag, 500); }
    spaeter(() => stopp(performance.now()), (ziel * 2 + 10) * 1000);
  }
  function merken(i, s) { Z.push({ n: L[i], zahl: s }); ton('swoosh'); if (i + 1 < L.length) { const wechsel = i + 1 === T.a.length; zeig([el('h1', 'auf', 'Gestoppt!'), el('p', '', wechsel ? `Jetzt ist ${TEAM.b} dran. Wie viel ${TEAM.a} hat, seht ihr erst am Schluss.` : 'Wie viel es war, erfahrt ihr erst am Schluss.')], [kn(`Handy zu ${L[i + 1]}`, 'p', () => dran(i + 1))], { nacht: true }); } else stille(teamRang); }
  const stille = (danach) => { zeig([el('h1', 'eng', teams ? 'Wer war näher dran?' : 'Wer kriegt die Strafe?')], [kn('Auflösen', 'p', danach)], { nacht: true, zurueck: false }); ton('puls', 0.5); };
  /** Kurz still, dann knallt die Zahl rein. */
  function zahl(i, s) {
    Z.push({ n: L[i], zahl: s }); const d = Math.round(Math.abs(s - ziel) * 100) / 100, z = el('div', 'zahl', '…'), h = el('h2', '', '\u00a0'), p = el('p', '', '\u00a0'), k = kn(i + 1 < L.length ? `Handy zu ${L[i + 1]}` : 'Zur Rangliste', 'p', () => (i + 1 < L.length ? dran(i + 1) : stille(rang))); k.style.visibility = 'hidden';
    zeig([el('p', '', `${L[i]} hat gestoppt bei`), z, h, p], [k], { nacht: true, zurueck: false });
    spaeter(() => { z.textContent = z2(s); z.classList.add('knall'); wumm(d > 2 ? 'rot' : 'hell'); ton(d <= 0.3 ? 'richtig' : d > 2 ? 'schock' : 'impact', 0.8); buzzer(d <= 0.3); h.textContent = !d ? 'Genau drauf!' : d <= 0.1 ? 'Unfassbar knapp!' : d <= 0.3 ? 'Richtig stark!' : d > 4 ? 'Völlig daneben!' : ''; p.textContent = !d ? 'Auf die Hundertstel!' : `${z2(d)} Sekunden zu ${s > ziel ? 'spät' : 'früh'}`; k.style.visibility = ''; }, ruhig() ? 1 : 750);
  }
  function rang() {
    const r = abstand(Z, ziel); for (const n of r.genau) treffer[n] = (treffer[n] || 0) + 1;
    zeigRang(r, r.liste.map((x) => [x.n, z2(x.zahl), x.d < 0.005 ? 'genau drauf!' : `${z2(x.d)} daneben`, r.verl.includes(x.n) ? 'schlecht' : x.d < 0.005 ? 'genau' : '']), `Ziel: ${z2(ziel)} Sekunden`);
  }
  function teamRang() {
    const summe = (l) => Math.round(Z.filter((x) => l.includes(x.n)).reduce((s, x) => s + x.zahl, 0) * 100) / 100, r = abstand([{ n: TEAM.a, zahl: summe(T.a) }, { n: TEAM.b, zahl: summe(T.b) }], ziel);
    zeigRang(r, r.liste.map((x) => [x.n, z2(x.zahl), (x.n === TEAM.a ? T.a : T.b).map((n) => `${n} ${z2(Z.find((y) => y.n === n).zahl)}`).join(' + '), r.verl.includes(x.n) ? 'schlecht' : '']), 'Ziel: zusammen 30,00 Sekunden');
  }
  function zeigRang(r, zeilen, kopf) {
    const g = rangliste(zeilen, 0.35); zeig([el('p', '', kopf), g, r.verl.length ? null : kasten('Glück gehabt', 'Alle gleich weit weg. Keiner kriegt eine Strafe.')], [kn('Weiter', 'p', () => {
      if (!r.verl.length) return fertig(); for (const n of r.verl) strafen[n]++;
      strafwahl({ verl: r.verl, best: r.best, chef: teams ? [] : r.genau, team: teams, schluss: nr >= o.runden, knopf: nr >= o.runden ? 'Erledigt: zum Ende' : 'Erledigt: nächste Runde', weiter: fertig });
    })], { nacht: true, zurueck: false }); rangAuftritt(g, r.verl.length > 0);
  }
  const fertig = () => (nr >= o.runden ? endstand(strafen, true, () => punkt(o), { zusatz: treffer }) : runde());
}
