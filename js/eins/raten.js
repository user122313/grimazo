// Richtig oder Strafe: Alle schätzen eine Zahl, wer am weitesten daneben liegt, kriegt die Strafe.
import { el, figur, kn, zeig, ton, spaeter, ruhig, gib, rangliste, rangAuftritt, strafwahl, endstand, zweiTeams, TEAM, kasten, fertigText, wumm, puls, aufNull, werAlles, buzzer } from './kern.js?v=aa5804fc';
import { SCHAETZEN } from './themen.js?v=aa5804fc';
import { merkeSchaetzung, duellEnde } from './mitnehmen.js?v=aa5804fc';
import { misch, und, abstand, abgespaced, wild } from './regeln.js?v=aa5804fc';
import { merkZieher } from './gedaechtnis.js?v=aa5804fc';

const zieh = merkZieher('raten');
const zahl = (n, jahr) => (jahr ? String(n) : n.toLocaleString('de-AT', { maximumFractionDigits: 2 }).replace(/\u00a0|\u202f/g, '.'));

export function raten(o) {
  const strafen = {}, treffer = {}; let nr = 0, wer, F, Z, dran, zeigZahl;
  const vorrat = Object.fromEntries(o.themen.map((t) => [t, SCHAETZEN[t].l])), nochmal = () => raten(o); if (o.duell) { F = o.duell.karte; Z = []; dran = ['Deine Zahl']; return feld(0); }
  const los = (l) => { wer = l; for (const w of l) strafen[w] = 0; runde(); };
  if (o.art === 'teams') zweiTeams(o.namen, 2, () => los([TEAM.a, TEAM.b])); else los(misch(o.namen));

  function runde() {
    F = zieh(vorrat).karte; Z = []; nr++; if (o.art === 'hoch') return einer(); dran = wer.map((_, i) => wer[(i + nr - 1) % wer.length]);
    zeig([el('p', '', `Runde ${nr} von ${o.runden}. ${SCHAETZEN[F[0]].name}`), el('h1', 'auf', F[1]), el('p', '', o.art === 'laut' ? 'Lest es laut vor. Dann sagt jeder reihum seine Zahl.' : o.art === 'teams' ? 'Lest es laut vor. Jedes Team flüstert und einigt sich.' : 'Lest es laut vor. Dann geht das Handy herum.')], [kn(`Handy zu ${dran[0]}`, 'p', () => feld(0))], { karte: true }); ton('auf', 0.7);
  }
  // Höher oder tiefer: Einer sagt eine Zahl, alle anderen setzen mit dem Daumen dagegen.
  function einer() {
    const s = wer[(nr - 1) % wer.length], rest = wer.filter((x) => x !== s), jahr = F[3] === 'Jahr', mehr = jahr ? 'später' : 'mehr', weniger = jahr ? 'früher' : 'weniger'; dran = [s];
    const aufloesen = (oben) => {
      const x = Z[0].zahl, a = F[2], falsch = a === x ? rest : rest.filter((n) => oben.includes(n) !== a > x), verl = falsch.length ? falsch : [s]; for (const n of verl) strafen[n]++; if (a === x) treffer[s] = (treffer[s] || 0) + 1; merkeSchaetzung(F, Math.round(Math.abs(a - x) * 100) / 100);
      ton('verloren2', 0.7); buzzer(false);
      zeig([figur('erwischt'), el('h1', 'auf', a === x ? `${s} hat es genau!` : falsch.length ? `${und(falsch)} ${falsch.length > 1 ? 'liegen' : 'liegt'} falsch!` : 'Alle anderen haben recht!'), el('p', '', `Richtig: ${zahl(a, jahr)}${jahr ? '' : ' ' + F[3]}. ${s} hat ${zahl(x, jahr)} gesagt.`), el('h2', '', `Strafe für ${und(verl)}`)], [kn('Zur Strafe', 'p', () => strafwahl({ verl, best: falsch.length ? [s] : rest, chef: falsch.length ? [s] : [], schluss: nr >= o.runden, knopf: nr >= o.runden ? 'Erledigt: zum Ende' : 'Erledigt: nächste Runde', weiter: fertig }))], { zurueck: false });
    };
    const setzen = (oben) => zaehlen(() => aufloesen(oben));
    zeigZahl = () => {
      const x = Z[0].zahl, t = zahl(x, jahr); zeig([el('p', '', `${s} sagt`), el('div', 'zahl eingabe auf' + (t.length > 8 ? ' lang' : ''), t), el('h2', '', F[1]), el('p', '', `Daumen hoch: Es ist ${mehr}. Daumen runter: Es ist ${weniger}.`)], [kn('Alle bereit', 'p', () => aufNull('Daumen hoch oder runter?', () => werAlles('Wer hat den Daumen oben?', `Oben heißt: ${mehr} als ${t}.`, rest, rest.length, setzen, kn('Keiner', '', () => setzen([])))))], { karte: true });
    };
    zeig([el('p', '', `Runde ${nr} von ${o.runden}. ${SCHAETZEN[F[0]].name}`), el('h1', 'auf', F[1]), el('p', '', `Lest es laut vor. ${s} schätzt, die anderen setzen dagegen.`)], [kn(`${s} tippt die Zahl`, 'p', () => feld(0))], { karte: true }); ton('auf', 0.7);
  }
  function weiter(i) { if (o.duell) return zaehlen(() => (o.duell.tag ? o.duell.tag(Z[0].zahl) : duellEnde(o.duell, Z[0].zahl, `Richtig: ${zahl(F[2], F[3] === 'Jahr')}${F[3] === 'Jahr' ? '' : ' ' + F[3]}`, o.danach))); if (o.art === 'hoch') return zeigZahl(); if (i >= dran.length) return stille(); if (o.art === 'laut') return feld(i); gib(dran[i], fertigText(i, dran.length), () => feld(i), o.art === 'teams'); }
  function feld(i) {
    const w = dran[i], jahr = F[3] === 'Jahr'; let t = '';
    const a = el('div', 'zahl eingabe'), h = el('p', 'hinweis', ''), ok = kn('Fertig', 'p', () => {
      const n = Number(t.replace(',', '.')); if (o.art === 'laut' && Z.some((x) => x.zahl === n)) { h.textContent = 'Die Zahl hat schon jemand. Nimm eine andere.'; ton('verloren2', 0.5); return; }
      Z.push({ n: w, zahl: n }); ton('swoosh', 0.6); weiter(i + 1);
    }); ok.id = 'fertig';
    const mal = () => {
      const [g, k] = t.split(','); a.textContent = t ? (jahr ? g : zahl(Number(g))) + (k !== undefined ? ',' + k : '') : '?'; a.classList.toggle('leer', !t); a.classList.toggle('lang', a.textContent.length > 8);
      h.textContent = o.art === 'laut' && Z.length ? (jahr ? '' : F[3] + '. ') + 'Schon weg: ' + Z.map((x) => zahl(x.zahl, jahr)).join(', ') : F[3]; ok.disabled = !t;
    };
    const p = el('div', 'pad');
    for (const z of ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'Weg']) {
      const b = kn(z, '', () => { if (z === 'Weg') t = t.slice(0, -1); else if (z === ',') { if (!t.includes(',')) t = (t || '0') + ','; } else if (t.replace(',', '').length < (jahr ? 4 : 10) && (!t.includes(',') || t.split(',')[1].length < 2)) t = (t === '0' ? '' : t) + z; mal(); });
      if (z === ',' && jahr) b.disabled = true; if (z === 'Weg') b.setAttribute('aria-label', 'Letzte Ziffer löschen'); p.append(b);
    }
    zeig([el('p', '', w), el('h2', '', F[1]), a, h], [p, ok], { karte: true, klasse: 'tippt' }); mal();
  }
  function stille() { zeig([el('p', '', F[1]), el('h1', 'eng', 'Alle Zahlen sind drin')], [kn('Auflösen', 'p', () => zaehlen(rang))], { nacht: true }); ton('puls', 0.5); }
  function zaehlen(danach) {
    const a = F[2], jahr = F[3] === 'Jahr', z = el('div', 'zahl eingabe', '…'), e = el('p', '', jahr ? ' ' : F[3]), dau = ruhig() ? 1 : 3000, t0 = Date.now(), SCHLAEGE = [0.21, 0.41, 0.62, 0.83]; let schlag = 0, still = 0; // alle 0,62 s ein Herzschlag, dazu klickt jede Zahl (Samets Wahl: „Die Zahl rattert 4“)
    z.classList.add('lang', 'dreht'); e.style.opacity = 0; zeig([el('p', '', F[1]), z, e], [], { nacht: true, zurueck: false }); ton('herz');
    // Die Zahlen rasen los und werden immer langsamer. Eine Schriftgröße für alle, sonst springt es.
    const dreh = () => {
      const x = Math.min(1, (Date.now() - t0) / dau); if (x > SCHLAEGE[schlag] && x < 1) { schlag++; ton('herz'); puls(1 - schlag * 0.15); }
      // Samet, 25.12.2026: Die Zahlen dürfen nichts verraten, „dass jeder denkt, es kann alles sein“. Winzig bis riesig, unabhängig von der Lösung.
      if (x < 0.98) { const w = wild(jahr); z.textContent = zahl(w, jahr); ton('klick'); return spaeter(dreh, 45 + 130 * x ** 3); }
      // Kurz ganz still, dann erst die Zahl
      if (!still) { still = Date.now(); z.textContent = '…'; z.classList.add('still'); return spaeter(dreh, ruhig() ? 1 : 700); }
      { z.classList.remove('still'); wumm('hell'); z.textContent = zahl(a, jahr); z.classList.toggle('lang', z.textContent.length > 8); z.classList.add('knall'); e.style.opacity = 1; ton('richtig'); spaeter(danach, 1700); }
    }; dreh();
  }
  function rang() {
    const jahr = F[3] === 'Jahr', r = abstand(Z, F[2], o.extra === 2 && Z.length >= 5 ? 2 : 1); for (const n of r.genau) treffer[n] = (treffer[n] || 0) + 1; merkeSchaetzung(F, Math.round(r.liste[0].d * 100) / 100);
    const g = rangliste(r.liste.map((x) => [x.n, zahl(x.zahl, jahr), x.d === 0 ? 'genau richtig!' : `${zahl(Math.round(x.d * 100) / 100)} daneben`, r.verl.includes(x.n) ? 'schlecht' : x.d === 0 ? 'genau' : '']), 0.35);
    zeig([el('p', '', `Richtig: ${zahl(F[2], jahr)}${jahr ? '' : ' ' + F[3]}`), g, r.verl.length ? null : kasten('Glück gehabt', 'Alle gleich weit weg. Keiner kriegt eine Strafe.')], [kn('Weiter', 'p', () => {
      if (!r.verl.length) return fertig(); for (const n of r.verl) strafen[n]++;
      const schlecht = r.liste.filter((x) => r.verl.includes(x.n)), wie = schlecht.length === 1 ? abgespaced(schlecht[0].zahl, F[2], jahr) : ''; if (wie) lacher(schlecht[0], wie, jahr, wahl); else wahl();
    })], { nacht: true, zurueck: false });
    rangAuftritt(g, r.verl.length > 0);
    const wahl = () => strafwahl({ verl: r.verl, best: r.best, chef: r.genau, team: o.art === 'teams', schluss: nr >= o.runden, ohne: o.art === 'laut' ? ['Totalausfall'] : [], knopf: nr >= o.runden ? 'Erledigt: zum Ende' : 'Erledigt: nächste Runde', weiter: fertig });
  }
  // Samet, 25.12.2026: „einer macht zum Beispiel eine richtig abgespacede Zahl“. Eigener Moment, damit alle (und die Kamera) lachen können.
  function lacher(x, wie, jahr, weiter) {
    const t = zahl(x.zahl, jahr), z = el('div', 'zahl eingabe auf' + (t.length > 8 ? ' lang' : ''), t);
    zeig([figur('erwischt'), el('p', '', F[1]), el('h1', '', `${x.n} sagt ernsthaft`), z, el('h2', 'auf spaet', `${wie}!`), el('p', '', `Richtig: ${zahl(F[2], jahr)}${jahr ? '' : ' ' + F[3]}`)], [kn('Zur Strafe', 'p', weiter)], { nacht: true, zurueck: false });
  }
  const fertig = () => (nr >= o.runden ? endstand(strafen, true, nochmal, { zusatz: treffer }) : runde());
}
