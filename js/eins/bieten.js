// Bieten: Samets Regel ist 2 gegen 2. Einer sagt an, sein Partner muss liefern. „Jeder für sich“ geht ab zwei Leuten.
import { el, kn, zeig, ton, spaeter, szene, bild, figur, zweiTeams, TEAM, strafsatz, kasten, uhr, endstand, buzzer } from './kern.js?v=aa5804fc';
import { SAMMELN } from './themen.js?v=aa5804fc';
import { misch } from './regeln.js?v=aa5804fc';
import { merkZieher } from './gedaechtnis.js?v=aa5804fc';

const zieh = merkZieher('bieten'); const MAX = 20;
export function bieten(o) {
  const vorrat = Object.fromEntries(o.themen.map((t) => [t, SAMMELN[t].l.map((x) => x[1])])), zeit = o.extra || 30, strafen = {}, nochmal = () => bieten(o); let nr = 0, wort, strafe;
  const neu = () => { nr++; wort = zieh(vorrat); strafe = strafsatz((nr - 1) / o.runden, nr >= o.runden); };
  const fertig = () => (nr >= o.runden ? endstand(strafen, true, nochmal) : runde());
  let runde;

  /** 30 Sekunden: einer nennt, die anderen zählen. danach(geschafft, n) */
  function beweis(wer, gebot, danach) {
    let n = 0; const z = el('div', 'zahl mittel'), mal = () => { z.textContent = `${n} von ${gebot}`; }, u = uhr(zeit * 1000, () => danach(false, n)); mal();
    const g = kn('Zählt!', 'p zaehl', () => { n++; mal(); ton('hoch', 0.8); if (n >= gebot) danach(true, n); }); g.id = 'zaehlt';
    zeig([el('p', '', `${wer}: ${wort.karte}`), z, u.kiste], [g, kn('Doch nicht', '', () => { n = Math.max(0, n - 1); mal(); })], { nacht: true }); u.los();
  }
  function ausgang(ok, n, gebot, wer, verl, wieso) {
    strafen[verl]++; zeig([el('h1', 'eng', `${n} von ${gebot}`)], [], { nacht: true, zurueck: false }); ton('tief');
    spaeter(() => { ton(ok ? 'sieg' : 'verloren2'); buzzer(ok); zeig([figur(ok ? 'geschafft' : 'erwischt'), el('h1', 'auf', ok ? `${wer} hat es geschafft!` : 'Zu viel versprochen!'), kasten(`Strafe für ${verl}`, strafe), wieso ? el('p', '', wieso) : null], [kn(nr >= o.runden ? 'Erledigt: zum Ende' : 'Erledigt: nächste Runde', 'p', fertig)], { zurueck: false }); }, 1500);
  }

  if (o.art !== 'jeder') {
    let T, dran, gebot, von, R; const mitte = o.art === 'mitte', geg = (t) => (t === 'a' ? 'b' : 'a'); let erst = Math.random() < 0.5 ? 'a' : 'b';
    zweiTeams(o.namen, 2, (t) => { T = t; strafen[TEAM.a] = 0; strafen[TEAM.b] = 0; runde(); });
    runde = () => {
      neu(); const x = (t) => ({ an: T[t][(nr - 1) % T[t].length], sp: T[t][nr % T[t].length] }); R = { a: x('a'), b: x('b') }; dran = erst; gebot = 0; von = null;
      const z = (t) => { const d = el('div', 'team ' + t); d.append(el('h2', '', TEAM[t]), el('p', '', `${R[t].an} bietet. ${R[t].sp} muss liefern.`)); return d; };
      zeig([el('p', '', `Runde ${nr} von ${o.runden}`), el('h1', '', nr > 1 ? 'Neue Rollen!' : 'Trau deinem Partner etwas zu'), z('a'), z('b'), kasten('Das droht dir', strafe), el('p', '', mitte ? 'Legt das Handy in die Mitte. Unten sitzt Team Rot.' : 'Alle schauen aufs Handy.')], [kn('Thema aufdecken', 'p', () => { ton('auf'); tisch(); })]);
    };
    const tisch = () => {
      const s = (t, oben) => {
        const u = geg(t), d = el('section', `seite ${t} ${oben ? 'oben' : ''} ${dran === t ? 'dran' : ''}`);
        if (dran === t) {
          d.append(el('h2', '', gebot ? `${R[u].an}: „${R[u].sp} schafft ${gebot}!“` : `${R[t].an}, wie viele schafft ${R[t].sp}?`)); const z = el('div', 'zeile');
          for (const n of (gebot ? [1, 2, 3].map((k) => gebot + k) : [4, 6, 8, 10]).filter((k) => k <= MAX)) z.append(kn(String(n), t === 'a' ? 'p' : 'l', () => { gebot = n; von = t; dran = u; ton('hoch', 0.7); tisch(); }));
          d.append(z); if (gebot) d.append(kn('Stopp! Beweis es!', '', () => { ton('tief'); bereit(); }));
        } else d.append(el('h2', '', gebot ? `Du sagst: ${R[t].sp} schafft` : `${R[u].an} fängt an.`), gebot ? el('div', 'zahl auf', String(gebot)) : el('p', '', 'Gleich bist du dran.'));
        return d;
      };
      const band = el('div', 'band'); band.append(bild(`bilder/eins/${wort.thema}.webp`), el('div', 'k', wort.karte), el('div', '', wort.karte));
      zeig([], [], { ohneKopf: true, klasse: 'tisch' + (mitte ? ' geteilt' : '') }).replaceWith(s('b', true), band, s('a', false));
    };
    const bereit = () => { const t = von, u = geg(t); zeig([szene(wort.thema), el('p', '', wort.karte), el('h1', '', `${R[t].sp} muss ${gebot} nennen!`), el('p', '', `${TEAM[u]} nimmt das Handy und zählt mit. ${zeit} Sekunden.`)], [kn('Zeit läuft!', 'p', () => beweis(R[t].sp, gebot, (ok, n) => { const v = ok ? u : t; erst = v; ausgang(ok, n, gebot, R[t].sp, TEAM[v], `${TEAM[geg(v)]} sucht aus, wer sie macht.`); }))]); };
  } else {
    const l = misch(o.namen); let i, gebot, von, start = 0; for (const n of l) strafen[n] = 0;
    runde = () => { neu(); i = start; gebot = 0; von = null; zeig([szene(wort.thema), el('p', '', `Runde ${nr} von ${o.runden}`), el('h1', 'auf', wort.karte), kasten('Das droht dir', strafe)], [kn(`${l[i]} fängt an`, 'p', dran)]); ton('auf'); };
    const dran = () => {
      const n = l[i], z = el('div', 'pad gleichgross'); for (const k of (gebot ? [1, 2, 3].map((x) => gebot + x) : [3, 5, 7]).filter((x) => x <= MAX)) z.append(kn(String(k), 'p', () => { gebot = k; von = n; i = (i + 1) % l.length; ton('hoch', 0.7); dran(); }));
      zeig([el('p', '', wort.karte), el('h1', '', gebot ? `${n}, mehr als ${gebot}?` : `${n}, wie viele schaffst du?`), gebot ? el('p', '', `${von} verspricht`) : null, gebot ? el('div', 'zahl auf', String(gebot)) : null], [z, gebot ? kn(`Nein! ${von}, beweis es!`, '', () => { ton('tief'); bereit(n); }) : null]);
    };
    const bereit = (zw) => zeig([szene(wort.thema), el('p', '', wort.karte), el('h1', '', `${von} muss ${gebot} nennen!`), el('p', '', `${zw} nimmt das Handy und zählt mit. ${zeit} Sekunden.`)], [kn('Zeit läuft!', 'p', () => beweis(von, gebot, (ok, n) => { const v = ok ? zw : von; start = l.indexOf(v); ausgang(ok, n, gebot, von, v); }))]);
    runde();
  }
}
