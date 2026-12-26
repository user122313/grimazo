// Rückwärts: Die App dreht Gesprochenes um. Aufnahmen bleiben im Speicher dieses Handys und sind nach der Runde weg.
import { el, figur, kn, zeig, ton, gib, spaeter, takt, beimGehen, ruhig, werWar, strafsatz, strafeFuer, kasten, endstand, wumm, buzzer, nachHause, bild } from './kern.js?v=aa5804fc';
import { RUECK } from './themen.js?v=aa5804fc';
import { aufnehmen, umdrehen, satzTon, abspielen, still, kannAufnehmen } from './aufnahme.js?v=aa5804fc';
import { misch } from './regeln.js?v=aa5804fc';
import { merkZieher } from './gedaechtnis.js?v=aa5804fc';

const zieh = merkZieher('rueck'), MAX_S = 7; let erlaubt = false;
/** Runde Scheibe: dreht sich beim Abspielen rückwärts, wächst beim Aufnehmen mit der Stimme. */
const scheibe = (n) => { const s = el('div', 'scheibe'); s.append(bild(`bilder/symbole/${n}.webp`)); return s; };

export function rueck(o) {
  const l = misch(o.namen), vorrat = Object.fromEntries(o.themen.map((t) => [t, RUECK[t].l])), strafen = Object.fromEntries(l.map((n) => [n, 0])), mitMikro = o.art !== 'raten'; let mikro = mitMikro, selbst = o.art === 'selbst', nr = 0, L, S, x, strafe, vor, zur;
  const schluss = () => nr >= o.runden;
  if (mikro && !erlaubt) erlauben(); else runde();

  function erlauben(fehler) {
    const kann = kannAufnehmen();
    zeig([figur('rueck'), el('h1', '', fehler ? 'Das Mikrofon ist gesperrt' : 'Das Spiel braucht dein Mikrofon'), el('p', '', fehler ? (kann ? 'Erlaube es in den Einstellungen vom Browser. Bist du über TikTok oder Instagram hier? Öffne grimazo.com direkt in Safari oder Chrome.' : 'Dieser Browser kann nicht aufnehmen. Öffne grimazo.com in Safari oder Chrome.') : 'Eure Aufnahmen bleiben auf diesem Handy. Nach der Runde sind sie weg.')],
      [kn('Ohne Mikrofon spielen', !kann ? 'p' : fehler ? '' : 'leise', () => { mikro = selbst = false; runde(); } /* Stand und Runde bleiben */), kann ? kn(fehler ? 'Nochmal versuchen' : 'Mikrofon erlauben', 'p', (b) => { b.disabled = true; aufnehmen().then((a) => { a.stop(); erlaubt = true; if (b.isConnected) runde(); }).catch(() => { if (b.isConnected) erlauben(true); }); }) : null], { zurueck: nachHause });
  }
  function runde() {
    nr++; L = l[(nr - 1) % l.length]; S = l[nr % l.length]; x = zieh(vorrat).karte; strafe = strafsatz((nr - 1) / o.runden, schluss()); vor = zur = null; const laden = selbst ? null : satzTon(x).then((b) => { vor = b; zur = umdrehen(b); });
    const los = kn(selbst ? `Handy zu ${S}` : `Handy zu ${L}`, 'p', (b) => { if (selbst) return vorsprechen(); b.disabled = true; laden.then(hoeren).catch(() => { nr--; zeig([el('h1', '', 'Der Satz lädt nicht'), el('p', '', 'Schau, ob du Internet hast.')], [kn('Nochmal', 'p', runde)]); }); });
    zeig([figur('rueck'), el('p', '', `Runde ${nr} von ${o.runden}`), el('h1', 'auf', selbst ? `${S} spricht, ${L} macht’s nach` : `${L} ist dran`), el('p', '', mikro ? `${L} hört einen Satz rückwärts und spricht genau dieses Kauderwelsch nach. Dann drehen wir es um.` : `${L} hört einen Satz rückwärts und muss sagen, was es heißt.`), kasten('Das droht dir', strafe)], [los]); ton('auf');
  }
  /** Eigene Stimme: Die anderen dürfen den Satz nicht hören. */
  const vorsprechen = () => gib(S, 'Alle anderen halten sich die Ohren zu', () => zeig([el('p', '', `Nur für ${S}`), el('div', 'wort lesen auf', x), el('p', '', 'Geh ein paar Schritte weg und sprich leise, aber deutlich ins Handy.')], [kn('Anderer Satz', 'leise', () => { x = zieh(vorrat).karte; document.querySelector('.wort').textContent = x; }), kn('Aufnehmen', 'p', () => sprechen('Sprich den Satz', x, (b) => { vor = b; zur = umdrehen(b); zeig([el('h1', 'auf', 'Im Kasten!'), el('p', '', 'Alle dürfen die Ohren wieder aufmachen.')], [kn(`Handy zu ${L}`, 'p', hoeren)]); }, vorsprechen))]));
  /** Aufnehmen: Ein Tipp startet, ein Tipp beendet. Nach sieben Sekunden hört es von selbst auf. */
  function sprechen(titel, hilfe, fertig, nochmal) {
    const s = scheibe('mikrofon'), h = el('h1', '', 'Moment …'), k = kn('Fertig', 'p zaehl kurz', () => ende()); let a = null, zu = false; k.disabled = true;
    const nichts = () => { if (k.isConnected) zeig([el('h1', 'auf', 'Nichts gehört'), el('p', '', 'Halt das Handy näher an den Mund und sprich lauter.')], [kn('Nochmal', 'p', () => sprechen(titel, hilfe, fertig, nochmal))], { nacht: true, zurueck: nochmal }); };
    const ende = () => { if (!a || zu) return; zu = true; k.disabled = true; h.textContent = 'Wird umgedreht …'; a.stop(); spaeter(nichts, 5000); }, weg = () => { zu = true; if (a) a.stop(); };
    zeig([s, h, el('p', '', hilfe)], [k], { nacht: true, zurueck: false }); beimGehen(weg); spaeter(() => { if (!a && k.isConnected) { erlaubt = false; nr--; erlauben(true); } }, 15000); // die Frage nach dem Mikrofon hängt
    aufnehmen().then((r) => {
      if (zu) return r.stop(); a = r; h.textContent = titel; buzzer(true); spaeter(() => { k.disabled = false; }, 600); s.classList.add('live');
      takt(() => { if (!zu) s.style.setProperty('--laut', a.pegel().toFixed(2)); }, 60); spaeter(ende, MAX_S * 1000);
      r.fertig.then((b) => { if (!k.isConnected) return; return b ? fertig(b) : nichts(); });
    }).catch(() => { if (!k.isConnected) return; erlaubt = false; nr--; erlauben(true); });
  }
  /** Spielt ab und dreht dazu die Scheibe. */
  function laeuft(s, b, danach) { s.classList.remove('dreht'); void s.offsetWidth; s.style.setProperty('--dauer', b.duration + 's'); s.classList.add('dreht'); return abspielen(b, () => { s.classList.remove('dreht'); danach(); }); }
  function hoeren() {
    let rest = o.extra; const s = scheibe('kopfhoerer'), h = el('p', 'hinweis', mikro ? 'Merk dir den Klang, nicht den Sinn.' : 'Alle hören mit, aber nur einer darf antworten.'), text = () => (rest > 5 ? 'Anhören' : rest ? `Anhören (${rest === 1 ? 'einmal' : `noch ${rest}-mal`})` : 'Oft genug gehört');
    const weiter = kn(mikro ? 'Nachsprechen' : 'Auflösen', '', () => { still(); mikro ? sprechen('Sprich es nach', 'Genau so, wie du es gehört hast.', (b) => umgedreht(umdrehen(b)), hoeren) : aufloesen(); }), an = kn(text(), 'p', () => { rest--; an.disabled = weiter.disabled = true; laeuft(s, zur, () => { an.textContent = text(); an.disabled = !rest; weiter.disabled = false; an.className = ''; weiter.className = 'p'; }); }); weiter.disabled = true;
    zeig([el('p', '', mikro ? 'Rückwärts' : `${L}, was heißt das?`), s, el('h1', '', mikro ? `${L} hört zu` : 'Hör genau hin'), h], [an, weiter], { nacht: true }); beimGehen(still);
  }
  /** Der große Moment: kurz still, dann läuft die Aufnahme umgedreht. */
  function umgedreht(b) {
    const s = figur('lauschen'), h = el('h1', '', 'Alle herhören!'), p = el('p', '', `So klingt ${L} umgedreht.`), nochmal = kn('Nochmal hören', '', () => los()), auf = kn('Auflösen', 'p', () => { still(); aufloesen(b); }); nochmal.style.visibility = auf.style.visibility = 'hidden';
    const los = () => { nochmal.disabled = auf.disabled = true; laeuft(s, b, () => { h.textContent = 'Was sollte das heißen?'; p.textContent = 'Ruft es laut!'; for (const k of [nochmal, auf]) { k.disabled = false; k.style.visibility = ''; } }); };
    zeig([s, h, p], [nochmal, auf], { nacht: true, zurueck: false }); beimGehen(still); ton('tief'); spaeter(los, ruhig() ? 300 : 1500);
  }
  function aufloesen(b) {
    zeig([el('p', '', 'Der Satz war'), el('h1', 'knall', `„${x}“`), el('h2', '', mikro ? `Hat man ${L} verstanden?` : `Hat ${L} es gewusst?`)], [b ? kn('Nochmal umgedreht hören', 'leise', () => abspielen(b)) : null, kn(mikro ? 'Nein, Kauderwelsch' : 'Nein', '', () => { still(); trifft(L); }), kn('Ja!', 'p', () => { still(); geschafft(); })], { nacht: true, zurueck: false }); wumm('hell'); beimGehen(still); spaeter(() => abspielen(vor), 350);
  }
  function geschafft() { const rest = l.filter((n) => n !== L); ton('sieg'); buzzer(true); zeig([figur('geschafft'), el('h1', 'auf', `${L} hat’s geschafft!`), el('p', '', rest.length > 1 ? `${L} sucht aus, wen es trifft.` : `Dann kriegt ${rest[0]} die Strafe.`)], [kn(rest.length > 1 ? 'Einen aussuchen' : 'Zur Strafe', 'p', () => (rest.length > 1 ? werWar('Wer kriegt die Strafe?', rest, trifft) : trifft(rest[0])))], { zurueck: false }); }
  const trifft = (n) => { strafen[n]++; strafeFuer(n, strafe, schluss() ? 'Erledigt: zum Ende' : 'Erledigt: nächste Runde', () => (schluss() ? endstand(strafen, true, () => rueck(o)) : runde())); };
}
