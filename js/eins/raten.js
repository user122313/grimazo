// Richtig oder Strafe: Alle schätzen eine Zahl, wer am weitesten daneben liegt, kriegt die Strafe.
import { el, figur, kn, zeig, ton, takt, spaeter, ruhig, gib, rangliste, strafwahl, endstand, zweiTeams, TEAM, kasten, fertigText, wumm, puls } from './kern.js?v=d3826eec';
import { FRAGEN, SCHAETZ_THEMEN } from './inhalt.js?v=d3826eec';
import { misch, abstand, abgespaced, wild, zieher } from './regeln.js?v=d3826eec';

const zieh = zieher();
const zahl = (n, jahr) => (jahr ? String(n) : n.toLocaleString('de-AT', { maximumFractionDigits: 2 }).replace(/\u00a0|\u202f/g, '.'));

export function raten(o) {
  const strafen = {}, treffer = {}; let nr = 0, wer, F, Z, dran;
  const vorrat = Object.fromEntries(o.themen.map((t) => [t, FRAGEN.filter((f) => f[0] === t)])), nochmal = () => raten(o);
  const los = (l) => { wer = l; for (const w of l) strafen[w] = 0; runde(); };
  if (o.art === 'teams') zweiTeams(o.namen, 2, () => los([TEAM.a, TEAM.b])); else los(misch(o.namen));

  function runde() {
    F = zieh(vorrat).karte; Z = []; nr++; dran = wer.map((_, i) => wer[(i + nr - 1) % wer.length]);
    zeig([el('p', '', `Runde ${nr} von ${o.runden}. ${SCHAETZ_THEMEN[F[0]]}`), el('h1', 'auf', F[1]), el('p', '', o.art === 'laut' ? 'Lest es laut vor. Dann sagt jeder reihum seine Zahl.' : o.art === 'teams' ? 'Lest es laut vor. Jedes Team flüstert und einigt sich.' : 'Lest es laut vor. Dann geht das Handy herum.')], [kn(`Handy zu ${dran[0]}`, 'p', () => feld(0))], { karte: true }); ton('auf', 0.7);
  }
  function weiter(i) { if (i >= dran.length) return stille(); if (o.art === 'laut') return feld(i); gib(dran[i], fertigText(i, dran.length), () => feld(i), o.art === 'teams'); }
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
  function stille() { zeig([el('p', '', F[1]), el('h1', 'eng', 'Alle Zahlen sind drin')], [kn('Auflösen', 'p', zaehlen)], { nacht: true }); ton('puls', 0.5); }
  function zaehlen() {
    const a = F[2], jahr = F[3] === 'Jahr', z = el('div', 'zahl eingabe', '…'), e = el('p', '', jahr ? ' ' : F[3]), dau = ruhig() ? 1 : 3000, t0 = Date.now(), SCHLAEGE = [0.3, 0.55, 0.74, 0.88]; let schlag = 0, da = false, still = 0;
    z.classList.toggle('lang', false); e.style.opacity = 0; zeig([el('p', '', F[1]), z, e], [], { nacht: true, zurueck: false }); ton('herz');
    takt(() => {
      const x = Math.min(1, (Date.now() - t0) / dau); if (x > SCHLAEGE[schlag] && x < 1) { schlag++; ton('herz'); puls(1 - schlag * 0.15); }
      // Samet, 25.12.2026: Die Zahlen dürfen nichts verraten, „dass jeder denkt, es kann alles sein“. Winzig bis riesig, unabhängig von der Lösung.
      if (x < 0.98) { const w = wild(jahr); z.textContent = zahl(w, jahr); z.classList.toggle('lang', z.textContent.length > 8); return; }
      // Kurz ganz still, dann erst die Zahl
      if (!still) { still = Date.now(); z.textContent = '…'; z.classList.remove('lang'); z.classList.add('still'); return; } if (Date.now() - still < (ruhig() ? 1 : 700)) return;
      if (!da) { da = true; z.classList.remove('still'); wumm('hell'); z.textContent = zahl(a, jahr); z.classList.toggle('lang', z.textContent.length > 8); z.classList.add('auf'); e.style.opacity = 1; ton('richtig'); spaeter(rang, 1700); }
    }, 70);
  }
  function rang() {
    const jahr = F[3] === 'Jahr', r = abstand(Z, F[2]); for (const n of r.genau) treffer[n] = (treffer[n] || 0) + 1;
    const g = rangliste(r.liste.map((x) => [x.n, zahl(x.zahl, jahr), x.d === 0 ? 'genau richtig!' : `${zahl(Math.round(x.d * 100) / 100)} daneben`, r.verl.includes(x.n) ? 'schlecht' : x.d === 0 ? 'genau' : '']), 0.35);
    zeig([el('p', '', `Richtig: ${zahl(F[2], jahr)}${jahr ? '' : ' ' + F[3]}`), g, r.verl.length ? null : kasten('Glück gehabt', 'Alle gleich weit weg. Keiner kriegt eine Strafe.')], [kn(r.verl.length ? 'Zur Strafe' : 'Weiter', 'p', () => {
      if (!r.verl.length) return fertig(); for (const n of r.verl) strafen[n]++;
      const schlecht = r.liste.filter((x) => r.verl.includes(x.n)), wie = schlecht.length === 1 ? abgespaced(schlecht[0].zahl, F[2], jahr) : ''; if (wie) lacher(schlecht[0], wie, jahr, wahl); else wahl();
    })], { nacht: true, zurueck: false });
    // Bester zuerst. Vor dem Letzten bleibt es kurz still, dann knallt er rein. Der Knopf wartet so lange.
    const n = r.liste.length, pech = r.verl.length > 0, halt = pech && !ruhig() ? 1200 : 0, wann = (i) => (ruhig() ? 0 : i * 350 + (i === n - 1 ? halt : 0)), knopf = document.querySelector('#b>button.p');
    [...g.children].forEach((e, i) => { e.style.animationDelay = wann(i) / 1000 + 's'; }); if (pech) { g.lastChild.classList.add('kracht'); spaeter(() => { ton('herz'); puls(0.7); }, wann(n - 2) + 500); }
    knopf.disabled = true; spaeter(() => { knopf.disabled = false; }, wann(n - 1) + 350);
    const wahl = () => strafwahl({ verl: r.verl, best: r.best, chef: r.genau, team: o.art === 'teams', schluss: nr >= o.runden, ohne: o.art === 'laut' ? ['Totalausfall'] : [], knopf: nr >= o.runden ? 'Erledigt: zum Ende' : 'Erledigt: nächste Runde', weiter: fertig });
    r.liste.forEach((_, i) => spaeter(() => { const letzter = i === n - 1 && pech; ton(letzter ? 'verloren2' : 'hoch', 0.7); if (letzter) { ton('impact', 0.8); wumm('rot'); } }, wann(i) + 80));
  }
  // Samet, 25.12.2026: „einer macht zum Beispiel eine richtig abgespacede Zahl“. Eigener Moment, damit alle (und die Kamera) lachen können.
  function lacher(x, wie, jahr, weiter) {
    const t = zahl(x.zahl, jahr), z = el('div', 'zahl eingabe auf' + (t.length > 8 ? ' lang' : ''), t);
    zeig([figur('erwischt'), el('p', '', F[1]), el('h1', '', `${x.n} sagt ernsthaft`), z, el('h2', 'auf spaet', `${wie}!`), el('p', '', `Richtig: ${zahl(F[2], jahr)}${jahr ? '' : ' ' + F[3]}`)], [kn('Zur Strafe', 'p', weiter)], { nacht: true, zurueck: false });
  }
  const fertig = () => (nr >= o.runden ? endstand(strafen, true, nochmal, { zusatz: treffer }) : runde());
}
