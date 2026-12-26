// Lippenlesen: Einer sieht einen Satz und formt ihn stumm mit den Lippen, die anderen lesen. Die Uhr läuft.
import { el, figur, kn, zeig, ton, gib, uhr, werWar, strafsatz, strafeFuer, kasten, endstand, abrechnung, zweiTeams, TEAM, wumm, buzzer } from './kern.js?v=aa5804fc';
import { LIPPEN } from './themen.js?v=aa5804fc';
import { misch, paarung } from './regeln.js?v=aa5804fc';
import { merkZieher } from './gedaechtnis.js?v=aa5804fc';

const zieh = merkZieher('lippen'), NICHT = 'Schaut noch nicht aufs Handy.';
export function lippen(o) {
  const l = misch(o.namen), vorrat = Object.fromEntries(o.themen.map((t) => [t, LIPPEN[t].l])), strafen = Object.fromEntries(l.map((n) => [n, 0])), punkte = Object.fromEntries(l.map((n) => [n, 0])), nochmal = () => lippen(o), satz = () => zieh(vorrat).karte;
  let nr = 0, S, L, strafe; const schluss = () => nr >= o.runden, knopf = () => (schluss() ? 'Erledigt: zum Ende' : 'Erledigt: nächste Runde');
  /** Der Satz, nur für den Sprecher. Erst lesen, dann läuft die Uhr. fertig(ja, Satz) */
  function formen(wer, wen, sek, fertig) {
    let x = satz(); const w = el('div', 'wort lesen auf', x), u = uhr(sek * 1000, () => fertig(false, x)), h = el('p', '', `Zeig ${wen} dein Gesicht, nicht das Handy.`), anders = kn('Anderer Satz', 'leise', () => { x = satz(); w.textContent = x; w.classList.remove('auf'); void w.offsetWidth; w.classList.add('auf'); });
    const ja = kn('Erraten!', 'p zaehl', () => fertig(true, x)), los = kn('Uhr starten', 'p', () => { los.replaceWith(ja); anders.remove(); u.kiste.style.visibility = ''; h.textContent = 'Nur die Lippen! Wer einen Ton macht, hat verloren.'; u.los(); ton('richtig', 0.4); }); u.kiste.style.visibility = 'hidden';
    zeig([el('p', '', `Nur für ${wer}`), w, h, u.kiste], [anders, los]);
  }
  // ---------- Zu zweit: Einer formt, einer liest ----------
  function paar() {
    nr++; [S, L] = paarung(l, nr); strafe = strafsatz((nr - 1) / o.runden, schluss());
    zeig([figur('lippen'), el('p', '', `Runde ${nr} von ${o.runden}`), el('h1', 'auf', `${S} formt, ${L} liest`), el('p', '', 'Ganz ohne Ton. Setzt euch gegenüber.'), kasten('Das droht euch', strafe)], [kn(`Handy zu ${S}`, 'p', () => gib(S, `${L} setzt sich gegenüber`, () => formen(S, L, o.extra, (ja, x) => (ja ? gelesen(x) : zuSpaet(x))), false, NICHT))]); ton('auf');
  }
  function gelesen(x) {
    const rest = l.filter((n) => n !== S && n !== L); ton('sieg'); buzzer(true);
    zeig([figur('geschafft'), el('h1', 'auf', `${L} hat’s gelesen!`), el('p', '', `„${x}“`), el('p', '', rest.length ? `${S} und ${L} suchen aus, wen es trifft.` : 'Ihr seid beide sicher.')], [kn(rest.length ? 'Einen aussuchen' : schluss() ? 'Zum Ende' : 'Nächste Runde', 'p', () => (rest.length ? werWar('Wer kriegt die Strafe?', rest, trifft) : fertig()))], { zurueck: false });
  }
  function zuSpaet(x) { ton('verloren2'); buzzer(false); zeig([figur('erwischt'), el('h1', 'auf', 'Zeit um!'), el('p', '', 'Der Satz war'), el('h2', '', `„${x}“`), el('p', '', 'Undeutlich geformt oder schlecht gelesen? Streitet!')], [kn('Wer ist schuld?', 'p', () => werWar('Wer ist schuld?', [S, L], trifft))], { zurueck: false }); wumm('rot'); }
  const trifft = (n) => { strafen[n]++; strafeFuer(n, strafe, knopf(), fertig); };
  const fertig = () => (schluss() ? endstand(strafen, true, nochmal) : paar());
  // ---------- Alle raten: Wer es zuerst ruft, kriegt den Punkt ----------
  function alle() {
    nr++; S = l[(nr - 1) % l.length]; const rest = l.filter((n) => n !== S), weiter = () => (schluss() ? abrechnung(punkte, false, nochmal) : alle());
    zeig([figur('lippen'), el('p', '', `Runde ${nr} von ${o.runden}`), el('h1', 'auf', `${S} formt, alle lesen`), el('p', '', `Wer den Satz zuerst ruft, kriegt einen Punkt. ${S} auch. Der Letzte kriegt am Ende die Strafe.`)], [kn(`Handy zu ${S}`, 'p', () => gib(S, 'Alle schauen auf den Mund', () => formen(S, 'allen', o.extra, (ja, x) => {
      if (ja) return werWar('Wer hat’s gerufen?', rest, (n) => { punkte[n]++; punkte[S]++; ton('sieg'); buzzer(true); zeig([figur('geschafft'), el('h1', 'auf', `Punkt für ${n} und ${S}!`), el('p', '', `„${x}“`)], [kn('Weiter', 'p', weiter)], { zurueck: false }); });
      ton('verloren2'); buzzer(false); zeig([figur('erwischt'), el('h1', 'auf', 'Keiner hat’s!'), el('p', '', 'Der Satz war'), el('h2', '', `„${x}“`)], [kn('Weiter', 'p', weiter)], { zurueck: false });
    }), false, NICHT))]); ton('auf');
  }
  // ---------- Teams: So viele Sätze wie möglich ----------
  function team(T, zug, P) {
    if (zug >= o.runden * 2) return abrechnung(P, false, nochmal, undefined, true); const wer = zug % 2 ? 'b' : 'a', r = Math.floor(zug / 2), leute = T[wer], sprecher = leute[r % leute.length], sek = o.extra * 2; let n = 0;
    zeig([figur('lippen'), el('p', '', `Runde ${r + 1} von ${o.runden}`), el('h1', 'auf', `${TEAM[wer]}: ${sprecher} formt`), el('p', '', `${sek} Sekunden. Das eigene Team liest so viele Sätze, wie es schafft.`), el('p', '', `Stand: ${P[TEAM.a]} zu ${P[TEAM.b]}`)], [kn(`Handy zu ${sprecher}`, 'p', () => gib(sprecher, `${TEAM[wer]} macht sich bereit`, () => {
      const w = el('div', 'wort lesen'), z = el('p', '', ''), neu = () => { w.textContent = satz(); z.textContent = n === 1 ? '1 Satz geschafft' : `${n} Sätze geschafft`; w.classList.remove('auf'); void w.offsetWidth; w.classList.add('auf'); }, u = uhr(sek * 1000, () => { P[TEAM[wer]] += n; ton(n ? 'sieg' : 'verloren2'); buzzer(n > 0); zeig([figur(n ? 'geschafft' : 'erwischt'), el('h1', 'auf', n === 1 ? 'Ein Satz!' : n ? `${n} Sätze!` : 'Kein einziger!'), el('p', '', `Stand: ${TEAM.a} ${P[TEAM.a]}, ${TEAM.b} ${P[TEAM.b]}`)], [kn(zug + 1 >= o.runden * 2 ? 'Zum Ende' : 'Anderes Team', 'p', () => team(T, zug + 1, P))], { zurueck: false }); });
      neu(); zeig([w, z, u.kiste], [kn('Geht nicht, weiter', '', () => { ton('klick'); neu(); }), kn('Erraten!', 'p zaehl', () => { n++; ton('hoch'); neu(); })]); u.los();
    }, false, NICHT))]); ton('auf');
  }
  if (o.art === 'teams') zweiTeams(o.namen, 2, (T) => team(T, 0, { [TEAM.a]: 0, [TEAM.b]: 0 })); else if (o.art === 'alle') alle(); else paar();
}
