// Bildschirme für „Richtig oder Strafe“ im Raum (28.12.2026). Zahlenfeld, Rattern und Auflösung wie im Spiel mit einem Handy (eins/raten.js), nur dass jeder sein eigenes hat.
// runde-ansicht.js ruft das hier auf, Handy und großer Bildschirm nutzen dieselbe Ansicht.
import { wild, und } from './eins/regeln.js?v=45d5733b';
import { SCHAETZ, schaetzDauer } from './drama.js?v=45d5733b';
import { buzz, confetti, fxOn, nebel } from './fx.js?v=45d5733b';
import { sfx } from './sfx.js?v=45d5733b';

const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; };
export const zahlText = (n, jahr) => (jahr ? String(n) : n.toLocaleString('de-AT', { maximumFractionDigits: 2 }).replace(/\u00a0|\u202f/g, '.'));
const punkte = (k) => `${k} ${k === 1 ? 'Strafpunkt' : 'Strafpunkte'}`;
/** So lange bleibt offen, wen es am Schluss trifft. Mit Los laufen erst die Namen durch. */
const LOS_SCHRITTE = 14, losTakt = (i) => 80 + i * 16;
export const trefferSperre = (r) => (r.los && r.los.length > 1 ? Array.from({ length: LOS_SCHRITTE }, (_, i) => losTakt(i)).reduce((a, b) => a + b, 0) + 700 : 2000);

/** o: { senden, spaeter, timer, ton, neuMalen, box, kopf, figur, knopf, uhr, tippen, auf } aus runde-ansicht.js */
export function schaetzAnsicht(o) {
  let E = { key: '', t: '', offen: true };
  /** Echte Wartezeit, auch mit „Bewegung reduzieren“: Alle sehen dasselbe zur selben Zeit. */
  const nach = (f, ms) => o.timer.push(setTimeout(f, ms));
  const zeig = (x) => { x.classList.remove('wartet'); x.classList.add('kam'); };
  const lang = (e) => { const n = e.textContent.length; e.classList.toggle('lang', n > 7); e.classList.toggle('sehrlang', n > 10); };

  /** Frage, eigene Zahl, Tasten. Nach „Fertig“ bleibt alles an seinem Platz, nur die Tasten machen der Figur Platz. */
  function tippen(st) {
    const jahr = st.einheit === 'Jahr', key = st.round + ':' + st.n, a = el('div', 's-zahl'), feld = el('div', 's-feld'), frage = el('h2', 'r-titel s-frage' + (st.frage.length > 68 ? ' langtext' : ''), st.frage), einheit = el('p', 's-einheit', st.einheit);
    if (!o.senden) return [frage, einheit, o.figur('schaetzen'), o.uhr(st)];
    if (E.key !== key) E = { key, t: st.tipp === null ? '' : String(st.tipp).replace('.', ','), offen: st.tipp === null };
    const pad = el('div', 's-pad'), ok = o.knopf('Fertig', 'btn pink r-breit s-ok', () => { if (E.offen) abgeben(); else { o.senden({ a: 'zahlweg' }); E.offen = true; stand(); o.neuMalen(); } });
    const stand = () => {
      const [g, k] = E.t.split(','); a.textContent = E.t ? (jahr ? g : zahlText(Number(g))) + (k !== undefined ? ',' + k : '') : '?'; a.classList.toggle('leer', !E.t); lang(a);
      ok.textContent = E.offen ? 'Fertig' : 'Zahl ändern'; ok.disabled = !E.t; feld.classList.toggle('fertig', !E.offen); for (const b of pad.children) b.disabled = !E.offen || (jahr && b.dataset.z === ',');
    };
    const abgeben = () => { if (E.key !== key || !E.offen || !E.t) return; if (o.senden({ a: 'zahl', w: Number(E.t.replace(',', '.')) })) { E.offen = false; buzz(30); o.ton(() => sfx.spiel('swoosh', { vol: 0.8 })); stand(); o.neuMalen(); } };
    for (const z of ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'Weg']) {
      const b = o.knopf(z, 's-taste', () => {
        if (z === 'Weg') E.t = E.t.slice(0, -1); else if (z === ',') { if (!E.t.includes(',')) E.t = (E.t || '0') + ','; }
        else if (E.t.replace(',', '').length < (jahr ? 4 : 10) && (!E.t.includes(',') || E.t.split(',')[1].length < 2)) E.t = (E.t === '0' ? '' : E.t) + z;
        buzz(8); stand();
      }); b.dataset.z = z; if (z === 'Weg') b.setAttribute('aria-label', 'Letzte Ziffer löschen'); pad.append(b);
    }
    feld.append(pad, o.figur('warten', 's-warten')); stand();
    if (st.left) o.timer.push(setTimeout(abgeben, Math.max(0, st.left - 500))); // Zeit aus: Was schon da steht, zählt
    return [frage, a, einheit, feld, ok, o.uhr(st)];
  }

  const wer = (l, ich) => (l.length === 1 && l[0] === ich ? 'Du' : und(l));
  function urteil(st, ich) {
    const r = st.result, v = r.verl, du = v.length === 1 && v[0] === ich, x = r.liste.find((y) => y.name === v[0]);
    if (!r.liste.length) return 'Keiner hat getippt.';
    if (!v.length) return r.liste.length > 1 ? 'Alle gleich weit weg. Keiner verliert!' : 'Keiner verliert.';
    if (x && x.zahl === null) return `${wer(v, ich)} ${du ? 'hast' : v.length > 1 ? 'haben' : 'hat'} nichts getippt!`;
    if (r.wie && x) return `${wer(v, ich)} ${du ? 'sagst' : 'sagt'} ernsthaft ${zahlText(x.zahl, st.einheit === 'Jahr')}!`;
    return `${wer(v, ich)} ${du ? 'liegst' : v.length > 1 ? 'liegen' : 'liegt'} am weitesten daneben!`;
  }
  function zeile(x, ich, zahl, wie, klasse) { const li = el('li', klasse), t = el('span', 's-was'); if (zahl) t.append(el('strong', '', zahl)); if (wie) t.append(el('small', '', wie)); li.append(o.kopf(x.name, ich), t); return li; }

  function loesung(st, ich) {
    const r = st.result, jahr = st.einheit === 'Jahr', z = el('div', 's-zahl'), e = el('p', 's-einheit', jahr ? '\u00a0' : st.einheit), ul = el('ol', 's-liste' + (r.liste.length > 4 ? ' viele' : '')), u = el('h2', 'r-titel s-urteil', urteil(st, ich));
    z.textContent = '…'; z.classList.add('sehrlang', 'dreht'); e.classList.add('wartet'); u.classList.add('wartet');
    for (const x of r.liste) {
      const schlecht = r.verl.includes(x.name), wie = x.zahl === null ? 'nichts getippt' : x.d === 0 ? 'genau richtig!' : schlecht && r.wie ? (r.liste.length > 4 ? '' : r.wie) : `${zahlText(x.d)} ${jahr ? (x.d === 1 ? 'Jahr ' : 'Jahre ') : ''}daneben`;
      ul.append(zeile(x, ich, x.zahl === null ? '' : zahlText(x.zahl, jahr), wie, (schlecht ? 'schlecht' : x.zahl !== null && x.d === 0 ? 'genau' : '') + ' wartet'));
    }
    // Solange die Zahl rattert, zittern die drei Figuren mit. Sie sind bei allen gleich und verraten nichts.
    const rest = el('div', 's-rest'), leute = el('div', 's-leute'); leute.append(u, ul); rest.append(leute, o.figur('schaetzen', 's-angst'));
    return [el('p', 's-frage klein', st.frage), z, e, rest];
  }
  /** Erst rattert die Zahl (sie verrät nichts), dann Stille, dann die Lösung. Danach die Leute, der Beste zuerst. */
  function aufloesen(st, ich) {
    const r = st.result, jahr = st.einheit === 'Jahr', z = o.box.querySelector('.s-zahl'), li = [...o.box.querySelectorAll('.s-liste li')], ichVerliere = r.verl.includes(ich);
    const schluss = () => {
      const u = o.box.querySelector('.s-urteil'); if (u) zeig(u); o.auf(); if (ichVerliere) { o.box.classList.add('getroffen'); buzz([200, 80, 200, 80, 400]); } else buzz(60);
      if (r.verl.length) o.ton(() => { sfx.reveal(2); sfx.spiel('lachen', { delay: 0.45 }); nebel(1); }); else o.ton(() => sfx.spiel('raunen'));
      if (fxOn() && r.liste.some((x) => x.name === ich && x.zahl !== null && x.d === 0)) confetti({ count: 60, x: 0.5, y: 0.5 });
    };
    const t0 = Date.now(); o.ton(() => sfx.heart(true, 1.05));
    const dreh = () => { const x = (Date.now() - t0) / SCHAETZ.rattern; if (x >= 0.98) return; z.textContent = zahlText(wild(jahr), jahr); o.ton(() => sfx.spiel('klick', { vol: 0.7 })); nach(dreh, 45 + 130 * x ** 3); }; if (fxOn()) dreh();
    nach(() => { z.textContent = '…'; z.classList.remove('dreht'); z.classList.add('still'); o.ton(() => sfx.heart(false)); }, SCHAETZ.rattern);
    nach(() => { z.classList.remove('still', 'sehrlang'); z.textContent = zahlText(r.richtig, jahr); lang(z); z.classList.add('knall'); const e = o.box.querySelector('.s-einheit'); if (e) e.classList.remove('wartet'); buzz(80); o.ton(() => sfx.spiel('richtig')); }, SCHAETZ.zahl);
    nach(() => { const a = o.box.querySelector('.s-angst'); if (a) a.classList.add('weg'); }, SCHAETZ.liste - 450);
    li.forEach((x, i) => nach(() => { zeig(x); buzz(12); o.ton(() => sfx.spiel('rein', { tempo: 1.15 - i * 0.07 })); }, SCHAETZ.liste + i * SCHAETZ.takt + (x.classList.contains('schlecht') ? 300 : 0)));
    nach(schluss, schaetzDauer(li.length));
  }

  /** Schluss: Erst trifft es jemanden, dann suchen die anderen auf ihren Handys aus. Der Verlierer sieht dabei zu. */
  function wahl(st, ich) {
    const r = st.result, mich = r.verlierer === ich, l = el('div', 's-strafen'), kann = o.senden && !mich;
    [...r.auswahl, ['Eure Idee', mich ? 'Sie denken sich selbst etwas aus.' : 'Ihr denkt euch selbst etwas aus.', '']].forEach(([titel, was], i) => { const k = kann ? o.knopf('', 'r-antwort', () => o.tippen(i)) : el('div', 'r-antwort'); k.dataset.w = i; k.append(el('b', '', titel), el('span', '', was), el('i', 'r-stimmen')); l.append(k); });
    const t = el('h2', 'r-titel gross s-wen', mich ? 'Dich trifft es!' : `${r.verlierer} hat verloren!`), p = el('p', 'r-satz', mich ? 'Die anderen suchen deine Strafe aus.' : `Was soll ${r.verlierer} machen?`), u = o.uhr(st);
    const decke = el('div', 's-decke'), unten = el('div', 's-leute'); for (const x of [p, l, u]) if (x) { x.classList.add('wartet'); unten.append(x); }
    decke.append(unten, o.figur('schaetzen', 's-angst')); return [t, decke]; // bis feststeht, wen es trifft, zittern alle drei
  }
  function treffen(st, ich) {
    const r = st.result, t = o.box.querySelector('.s-wen'), fertig = t.textContent, rest = o.box.querySelectorAll('.wartet');
    const da = () => { t.textContent = fertig; t.classList.add('kam'); rest.forEach(zeig); const a = o.box.querySelector('.s-angst'); if (a) a.remove(); if (r.verlierer === ich) { o.box.classList.add('getroffen'); buzz([300, 100, 500]); } else buzz(120); o.ton(() => { sfx.reveal(1); sfx.spiel('strafe', { delay: 0.2 }); }); };
    o.ton(() => sfx.heart(true, 1.25)); t.textContent = 'Die Strafe trifft …';
    if (r.los.length > 1) { let ms = 0; for (let i = 0; i < LOS_SCHRITTE; i++) { ms += losTakt(i); if (fxOn()) nach(() => { t.textContent = `Das Los trifft … ${r.los[i % r.los.length]}`; o.ton(() => sfx.spiel('klick', { vol: 0.7 })); }, ms); } nach(() => { t.textContent = 'Das Los trifft …'; }, fxOn() ? ms + 250 : 0); }
    const ende = trefferSperre(r); nach(() => o.ton(() => sfx.heart(false)), ende - 500); nach(da, ende);
  }

  function ende(st, ich) {
    const r = st.result, wen = r.letzte[0], ul = el('ol', 's-liste viele'), b = [];
    for (const x of r.table) ul.append(zeile(x, ich, '', r.table.length > 6 ? String(-x.points || 0) : punkte(-x.points), x.name === wen ? 'schlecht' : ''));
    if (wen) { const s = el('div', 's-schluss'); s.append(el('b', Math.max(...r.titel.split(' ').map((x) => x.length)) > 14 ? 'lang' : '', r.titel), el('span', '', r.strafe)); b.push(o.figur(r.figur || 'strafe', 's-bild'), el('p', 'r-satz', wen === ich ? 'Du musst jetzt:' : `Lest ${wen} vor:`), s); }
    else b.push(o.figur('gleichstand', 's-bild'), el('h2', 'r-titel gross', 'Keine Strafe!'), el('p', 'r-satz', r.los.length ? 'Wer verloren hat, ist gegangen.' : 'Kein einziges Mal lag einer weiter weg als die anderen.'));
    return [...b, ul];
  }
  /** Sofort, ohne Pause davor (Samet, 26.12.2026, zum Strafen-Moment: „nein“). */
  function endeZeigen(st, ich) {
    const r = st.result, s = o.box.querySelector('.s-schluss'), f = o.box.querySelector('.s-bild'); if (s) zeig(s); if (f) zeig(f); if (r.letzte[0] === ich) buzz([200, 80, 300]); o.ton(() => { sfx.spiel('strafe'); sfx.spiel(s ? 'lachen' : 'jubel', { delay: 0.4 }); }); if (fxOn()) { confetti({ count: 45, x: 0.1 }); confetti({ count: 45, x: 0.9 }); }
  }

  /** Der Stand in einer Zeile: zu dritt oder viert alle, sonst nur, wer hinten liegt. */
  const verlorene = (stand, n) => {
    if (!stand.length) return 'Noch hat keiner einen Strafpunkt.'; if (n <= 4) return 'Strafpunkte: ' + stand.map((x) => `${x.name} ${x.k}`).join(', ');
    const k = stand[0].k, h = stand.filter((x) => x.k === k).map((x) => x.name); return h.length > 2 ? `${h.length} Leute liegen hinten, je ${punkte(k)}.` : `${und(h)} ${h.length > 1 ? 'liegen' : 'liegt'} hinten, ${h.length > 1 ? 'je ' : ''}${punkte(k)}.`;
  };
  return {
    baue: (st, ich) => ({ schaetzen: tippen, zeigen: loesung, strafwahl: wahl, ende })[st.step](st, ich),
    los: (st, ich) => { const f = { zeigen: aufloesen, strafwahl: treffen, ende: endeZeigen }[st.step]; if (f) f(st, ich); },
    fertig: (st) => (E.key === st.round + ':' + st.n && o.senden ? !E.offen : st.tipp !== null),
    text: (st) => (st.step === 'paket' ? 'Die Mehrheit entscheidet.' : st.step === 'schaetzen' ? 'Keiner sieht deine Zahl.' : st.step === 'zeigen' ? (st.letzte ? 'Das war die letzte Frage. Wen trifft es?' : verlorene(st.result.stand, st.result.liste.length)) : st.step === 'ende' && st.result.table.length > 6 ? 'Rechts stehen die Strafpunkte.' : ''),
  };
}
