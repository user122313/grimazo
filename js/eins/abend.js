// Gründe zum Wiederkommen (Samet, 26.12.2026): Euer Abend, ewige Bilanz, Strafen-Sammlung, Frage des Tages, Überrasch uns.
// Ohne Druck: keine Serie, die man verlieren kann, keine Mitteilungen, nichts läuft ab.
import { el, kn, zeig, bild, figur, spielbild, ton, spaeter, ruhig, rangliste, teilen, strafText, buzzer, STRAFENLISTE } from './kern.js?v=4d522b00';
import { und, daneben, abgespaced } from './regeln.js?v=4d522b00';
import { verlauf, letzterAbend, tabelle, kassierer, gluecklich, vergiss, tagesfrage, tagAntwort, merkTag, tagText, dazulegen, keinSymbol, vorschlag } from './gedaechtnis.js?v=4d522b00';
import { fordern } from './mitnehmen.js?v=4d522b00';
import { zaehl } from '../zaehler.js?v=4d522b00';

const spieleText = (n) => (n === 1 ? '1 Spiel' : `${n} Spiele`), wert = (z, x) => `${x[3] === 'Jahr' ? z : daneben(z)}${x[3] === 'Jahr' ? '' : ' ' + x[3]}`;
const kachel = (symbol, titel, klein, f) => { const b = kn('', 'extra', f), t = el('span'); t.append(el('b', '', titel), el('small', '', klein)); b.append(bild(`bilder/symbole/${symbol}.webp`), t); return b; };

/** Die Leiste unter dem großen Spiel auf der Startseite. o: { SPIELE, SCHAETZEN, oeffne, start, tagSpielen, ueberraschen } */
export function leiste(o) {
  const g = el('div', 'extras'), x = tagesfrage(o.SCHAETZEN), z = tagAntwort(), a = letzterAbend(), v = verlauf();
  g.append(kachel('birne', 'Frage des Tages', z === null ? 'Jeden Tag eine neue' : z === x[2] ? 'Genau gewusst!' : 'Schon gelöst', () => tag(o)), kachel('wuerfel', 'Überrasch uns', 'Wir suchen eins aus', () => ueberraschen(o)));
  if (a) { const k = kassierer(a.leute), wer = k.length && k.length < 3 ? `${und(k.map((y) => y.n))} ${k.length > 1 ? 'haben je' : 'hat'} ${strafText(k[0].s)} kassiert.` : `${spieleText(a.spiele.length)} gespielt.`; const b = kachel('krone', a.heute ? 'Euer Abend' : 'Letztes Mal', a.heute ? wer : `${wer} Revanche?`, () => abend(o)); b.classList.add('breit'); g.append(b); }
  else if (v.strafen.length) { const b = kachel('krone', 'Eure Strafen', `${v.strafen.length} von ${STRAFENLISTE.length} überlebt`, () => sammlung(o, o.start)); b.classList.add('breit'); g.append(b); }
  return g;
}

/** Unter den Spielen: der Hinweis auf den Startbildschirm, oder nichts. */
export function hinweis() {
  const s = dazulegen(); if (!s) return ''; const d = el('div', 'eigene dazu'), r = el('div', 'zeile'); d.append(el('b', '', 'GRIMAZO wie eine App'), el('small', '', s.satz || 'Ein Tipp, und das Symbol liegt auf deinem Startbildschirm.')); if (s.los) r.append(kn(s.knopf, '', () => { zaehl('extra', 'startbildschirm'); s.los(); d.remove(); })); r.append(kn('Nicht mehr zeigen', 'leise', () => { keinSymbol(); d.remove(); })); d.append(r); return d;
}

/** Rückblick: heute oder der letzte Abend, dazu die Bilanz über alle Abende. */
export function abend(o, immer = false, still = false) {
  const v = verlauf(), a = letzterAbend(); if (!a) return o.start(); if (!still) zaehl('extra', 'abend');
  const leute = immer ? v.ewig : a.leute, l = tabelle(leute).slice(0, 10), k = kassierer(leute), n = immer ? Object.values(v.gespielt).reduce((x, y) => x + y, 0) : a.spiele.length, zuletzt = o.SPIELE.find((s) => s.id === a.spiele[a.spiele.length - 1]) || o.SPIELE[0];
  const titel = k.length && k.length < 3 ? `${und(k.map((y) => y.n))} ${k.length > 1 ? 'haben' : 'hat'} am meisten kassiert!` : k.length && gluecklich(leute).length === 1 ? `${gluecklich(leute)[0].n} kommt am besten weg!` : k.length ? `${k.length} haben am meisten kassiert!` : l.length > 1 ? 'Alle gleichauf!' : `${spieleText(n)} gespielt!`, w = el('div', 'zeile');
  if (v.abende.length > 1) w.append(...[[false, a.heute ? 'Dieser Abend' : 'Letztes Mal'], [true, 'Insgesamt']].map(([x, t]) => { const b = kn(t, 'ch' + (x === immer ? ' an' : ''), () => abend(o, x, true)); b.setAttribute('aria-pressed', x === immer); return b; }));
  const liste = l.map((y) => [y.n, strafText(y.s), y.g ? `${y.g}-mal gewonnen` : '', '']);
  zeig([w.childElementCount ? w : null, l.length < 6 ? figur(k.length ? 'erwischt' : 'gleichstand') : null, el('h1', 'auf', titel), el('p', '', l.length ? spieleText(n) : 'Spielt mit euren Namen und jeder für sich, dann steht hier, wer am meisten kassiert hat.'), l.length ? rangliste(liste) : null],
    [kn(`Strafen-Sammlung: ${v.strafen.length} von ${STRAFENLISTE.length}`, '', () => sammlung(o, () => abend(o, immer, true))), kn(a.heute ? 'Weiterspielen' : 'Revanche', 'p', () => o.oeffne(zuletzt))], { zurueck: o.start, klasse: 'abend', rechts: l.length ? teilen({ titel, bildname: k.length ? 'erwischt' : 'gleichstand', liste: l.map((y) => [y.n, strafText(y.s)]), rot: k.length }) : null }); const bildfeld = document.querySelector('.abend .bild'); if (bildfeld && bildfeld.offsetHeight < 110) bildfeld.remove(); if (!still) ton('auf', 0.7);
}

/** Alle Strafen der App. Geschaffte hell mit Haken, die anderen warten noch. */
export function sammlung(o, zurueck) {
  const da = new Set(verlauf().strafen), g = el('div', 'album'), n = STRAFENLISTE.filter((s) => da.has(s[0])).length; zaehl('extra', 'sammlung');
  for (const s of STRAFENLISTE.slice().sort((a, b) => da.has(b[0]) - da.has(a[0]))) { const k = el('div', 'st' + (da.has(s[0]) ? ' da' : '')); if (da.has(s[0])) k.append(spielbild(s[2])); k.append(el('b', s[0].split(/[\s-]/).some((x) => x.length > 12) ? 'lang' : '', s[0])); g.append(k); }
  zeig([el('h1', '', n ? `${n} von ${STRAFENLISTE.length} überlebt` : 'Noch keine überlebt'), el('p', '', n ? 'Wer traut sich an den Rest?' : 'Wer eine Strafe mit Namen schafft, sieht sie hier.'), g, kn('Alles löschen, was gemerkt ist', 'leise', (b) => { if (b.dataset.sicher) { vergiss(); location.reload(); return; } b.dataset.sicher = '1'; b.textContent = 'Wirklich löschen? Auch eure Namen.'; spaeter(() => { delete b.dataset.sicher; b.textContent = 'Alles löschen, was gemerkt ist'; }, 3000); })], [], { zurueck, klasse: 'sammlung offen' });
}

/** Das Spiel sucht aus. Erst eins, das zu eurer Anzahl passt und das ihr noch nicht kennt. */
export function ueberraschen(o) {
  zaehl('extra', 'ueberraschung'); const v = verlauf().gespielt, zahl = o.zahl(), geht = o.SPIELE.filter((s) => s.min <= zahl), a = letzterAbend(), topf = vorschlag(geht.map((s) => s.id), v, a && a.heute ? a.spiele : []).map((id) => geht.find((s) => s.id === id)), s = topf[Math.floor(Math.random() * topf.length)]; if (ruhig()) return o.oeffne(s);
  const h = el('h1', 'rolle', ''); zeig([el('p', '', 'Ihr spielt'), h], [], { nacht: true, zurueck: false }); let i = 0; const los = () => { h.textContent = geht[(i * 5 + 1) % geht.length].name; ton('tick', 0.5); i++; spaeter(i < 11 ? los : () => o.oeffne(s), i < 11 ? 70 + i * i * 2.4 : 420); if (i === 11) { h.textContent = s.name; h.classList.add('knall'); ton('impact', 0.6); } }; los();
}

/** Eine Schätzfrage pro Tag, für alle dieselbe. */
export function tag(o) {
  const heute = tagText(), x = tagesfrage(o.SCHAETZEN, heute), z = tagAntwort(); document.body.dataset.spiel = 'schaetzen'; if (z !== null) return tagEnde(o, x, z, true); zaehl('extra', 'tagesfrage');
  zeig([el('p', '', 'Frage des Tages'), el('h1', 'auf', x[1]), el('h2', '', 'Heute bekommen alle dieselbe Frage.')], [kn('Zahl tippen', 'p', () => o.tagSpielen(x, (zahl) => { merkTag(zahl, heute); tagEnde(o, x, zahl); }))], { karte: true, zurueck: o.start, bild: 'schaetzen' }); ton('auf', 0.7);
}
function tagEnde(o, x, z, still) {
  const jahr = x[3] === 'Jahr', d = Math.round(Math.abs(z - x[2]) * 100) / 100, nah = jahr ? d <= 5 : d <= Math.abs(x[2]) * 0.1, weit = abgespaced(z, x[2], jahr), art = !d ? 2 : nah ? 1 : 0;
  zeig([figur(art ? 'geschafft' : weit ? 'erwischt' : 'gleichstand'), el('h1', 'auf', !d ? 'Genau richtig!' : nah ? 'Knapp dran!' : weit ? 'Völlig daneben!' : 'Daneben!'), el('p', '', x[1]), rangliste([['Richtig', wert(x[2], x), '', 'genau'], ['Du', wert(z, x), '', art === 2 ? 'genau' : '']]), el('p', '', 'Morgen kommt eine neue.')],
    [kn('Mit Strafen spielen', '', () => o.oeffne(o.SPIELE[0])), kn('Freunde herausfordern', 'p', (b) => fordern(b, x[1], d, 'Ich lag'))], { zurueck: o.start, klasse: 'duell' }); if (!still) { ton(art ? 'sieg' : 'verloren2'); buzzer(!!art); }
}
