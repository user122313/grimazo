// Video-Modus von Richtig oder Strafe (Samet, 27.12.2026: „wir werden nur Videos machen zu Richtig oder Strafe“).
// Einer hält das Handy und tippt, alle anderen reden. Die Strafe steht von Anfang an fest, nach jeder Runde kommt ein großer Zwischenstand.
import { el, kn, zeig, ton, spaeter, ruhig, bild, wumm, puls, buzzer, strafwahl, kasten, figur, losen, strafeMachen, endstand, satz } from './kern.js?v=45d5733b';
import { tafel, hinten, standSatz, kopf, verteilen, KOEPFE as ANZAHL } from './stand.js?v=45d5733b';
import { erste } from './regeln.js?v=45d5733b';
import { buzz } from '../fx.js?v=45d5733b';
import { zaehl } from '../zaehler.js?v=45d5733b';

const pfad = (p) => (window.DATEN ? window.DATEN[p] : p), K = 'grimazo-koepfe';
const lies = () => { try { const d = JSON.parse(localStorage.getItem(K) || '{}'); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; } catch { return {}; } };
/** Fotos nur im Speicher dieser Seite: nie gesendet, nie abgelegt, weg beim Schließen. */
const fotos = {};
/** Strafen, die höchstens etwa eine Minute dauern und die man vor der Kamera sofort sieht. Nichts mit Tanzen oder Reden (Samets Umfrage, 24.12.2026), nichts über Minuten, keine Fremden. Jede hat ihr eigenes Bild. */
const FILMBAR = ['Die nasse Abreibung', 'Eiszeit', 'Regenzeit', 'Totale Finsternis', 'Der Gesichtsmaler', 'Die neue Frisur', 'Volle Lautstärke', 'Die Planke', 'Der Krebsgang', 'Frosch-Sprünge', 'Nasen-Schrift', 'Das Buch am Kopf', 'Der Löffel', 'Kniebeugen-Takt'];

const raster = (n) => `koepfe r${n < 5 ? 2 : n < 10 ? 3 : 4}`;

/** 1. Wer ist wer? Kopf antippen, um ihn zu wechseln. weiter({ Name: { nr, foto } }) */
export function koepfeWahl(namen, weiter) {
  const nr = verteilen(namen, lies()), von = (n) => ({ nr: nr[n], foto: fotos[n] }), merk = () => { try { localStorage.setItem(K, JSON.stringify({ ...lies(), ...nr })); } catch { /* dann eben nur jetzt */ } };
  const alle = () => {
    const g = el('div', raster(namen.length)); for (const n of namen) { const b = kn('', 'kopfwahl', () => einer(n)); b.append(kopf(von(n), false, pfad), el('b', n.length > 8 ? 'lang' : '', n)); b.setAttribute('aria-label', `${n}: anderes Gesicht nehmen`); g.append(b); }
    zeig([el('h1', '', 'Das seid ihr'), g, el('p', '', 'Antippen: anderes Gesicht oder echtes Foto.')], [kn('Weiter', 'p', () => { merk(); weiter(Object.fromEntries(namen.map((n) => [n, von(n)]))); })], { nacht: true, klasse: 'film' });
  };
  const einer = (n) => {
    const g = el('div', 'koepfe r4'), i = el('input', 'versteckt'), h = el('p', 'hinweis', 'Das Foto bleibt auf diesem Handy und ist nach dem Schließen weg.'); i.type = 'file'; i.accept = 'image/*'; i.setAttribute('capture', 'user'); i.tabIndex = -1; i.setAttribute('aria-hidden', 'true');
    for (let x = 1; x <= ANZAHL; x++) { const wem = namen.find((m) => m !== n && nr[m] === x), b = kn('', 'kopfwahl' + (nr[n] === x && !fotos[n] ? ' an' : ''), () => { if (wem) nr[wem] = nr[n]; nr[n] = x; delete fotos[n]; alle(); }); b.append(kopf({ nr: x }, false, pfad)); b.setAttribute('aria-label', `Gesicht ${x}`); g.append(b); }
    i.onchange = () => { const f = i.files && i.files[0]; if (!f) return; h.textContent = 'Einen Moment …'; quadrat(f).then((d) => { fotos[n] = d; alle(); }).catch(() => { h.textContent = 'Das Foto ging nicht. Nimm ein Gesicht von oben.'; }); };
    zeig([el('h1', '', `Wer ist ${n}?`), g, h, i], [kn('Echtes Foto machen', '', () => i.click()), kn('Fertig', 'p', alle)], { nacht: true, klasse: 'film' });
  }; alle();
}
/** Foto mittig quadratisch, 360 Punkte. Zuerst der direkte Weg, sonst über ein Bild (manche Browser können nur eins von beiden). */
async function quadrat(datei) {
  const b = await createImageBitmap(datei, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(datei)).catch(() => alsBild(datei)), w = b.naturalWidth || b.width, h = b.naturalHeight || b.height, s = Math.min(w, h), c = document.createElement('canvas'); if (!s) throw new Error('leeres Bild');
  c.width = c.height = 360; c.getContext('2d').drawImage(b, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 360, 360); return c.toDataURL('image/jpeg', 0.85);
}
function alsBild(datei) {
  return new Promise((ja, nein) => { const r = new FileReader(); r.onerror = nein; r.onload = () => { const b = new Image(); b.onerror = nein; b.onload = () => ja(b); b.src = String(r.result).replace(/^data:(?!image\/)[^,]*,/, 'data:image/jpeg;base64,'); }; r.readAsDataURL(datei); });
}

/** 2. Zuerst die Strafe. weiter([Name, Text, Bild]) */
export function einsatzWahl(weiter) {
  // Samet, 28.12.2026: Die Strafe suchen sich die Leute selbst aus, sie kommt nicht von uns. Deshalb steht das eigene Feld vorne, Vorschläge nur auf Wunsch. Der Text bleibt im Speicher der Seite.
  const nimm = (s) => strafeSteht(s, () => weiter(s)), selbst = () => einsatzWahl(weiter), f = el('form', 'zeile'), i = el('input');
  i.placeholder = 'Eure Strafe'; i.maxLength = 40; i.autocomplete = 'off'; i.enterKeyHint = 'done'; i.setAttribute('aria-label', 'Eure Strafe'); f.append(i);
  const fertig = () => { zaehl('strafe', 'selbst ausgedacht'); nimm([i.value.trim() || 'Eure Strafe', 'Habt ihr euch selbst ausgesucht.', 'strafe']); }; f.onsubmit = (e) => { e.preventDefault(); fertig(); };
  zeig([figur('strafe'), el('h1', 'auf', 'Worum spielt ihr?'), f, el('p', '', 'Ihr entscheidet selbst. Nur, was für alle okay ist und keinem wehtut.')], [kn('Vorschläge ansehen', 'leise', () => strafwahl({ nur: FILMBAR, nimm, selbst })), kn('Steht!', 'p', fertig)], { klasse: 'film' }); ton('bass', 0.7);
}
/** 3. Darum geht’s: in die Kamera halten. */
function strafeSteht(s, weiter) {
  zeig([figur(s[2]), el('p', '', 'Wer am Ende hinten liegt, kriegt'), el('h1', 'auf', s[0]), kasten('Die Strafe', satz(s, 'Der Sieger'))], [kn('Start', 'p', () => schrei(weiter))], { klasse: 'strafzeit' }); ton('impact', 0.8); buzz([120, 60, 240]);
}
/** 4. Alle schreien den Namen vom Spiel. */
function schrei(weiter) {
  let n = 3; const z = el('div', 'zahl', '3'), h = el('h1', '', 'Alle zusammen!'), m = [h, z]; zeig(m, [], { nacht: true, klasse: 'film schrei' }); ton('herz');
  const los = () => { n--; if (n) { z.textContent = n; ton('herz'); if (!ruhig()) z.animate([{ transform: 'scale(1.5)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.25,1)' }); return spaeter(los, 800); }
    h.textContent = ''; z.className = 'ruf knall'; z.replaceChildren(el('span', 'gut', 'Richtig'), el('small', '', 'oder'), el('span', 'boese', 'Strafe!')); ton('richtig'); wumm('hell'); buzz(200); spaeter(weiter, 1900); }; spaeter(los, 800);
}
/** Kleine Leiste mit der Strafe, die über allem hängt. */
export function einsatz(s) { const e = el('div', 'einsatz'), t = el('span'); t.append(el('small', '', 'Am Ende für den Letzten'), el('b', '', s[0])); const i = el('span', 'rundbild'); i.append(bild(`bilder/eins/${s[2]}.webp`)); e.append(i, t); return e; }

/** 5. Alle Zahlen auf einen Blick, bevor aufgelöst wird. liste: [{ n, text }] */
export function tippTafel(frage, liste, k, weiter) {
  const g = el('div', 'tipps t' + liste.length); liste.forEach((x, i) => { const r = el('div', 'tipp'); r.style.setProperty('--i', i); r.append(kopf(k[x.n], false, pfad), el('b', '', x.n), el('span', x.text.length > 9 ? 'lang' : '', x.text)); g.append(r); });
  zeig([el('h2', '', frage), g], [kn('Auflösen', 'p', weiter)], { nacht: true, klasse: 'film' });
  if (!ruhig()) liste.forEach((_, i) => spaeter(() => ton('hoch', 0.5), 120 + i * 130));
}
const stand = (namen, k, verlauf, bis) => namen.map((n) => ({ n, k: k[n], runden: bis === undefined ? verlauf[n] : verlauf[n].slice(0, bis) }));

/** 6. Auflösung in einem Bild: groß die richtige Zahl, der Beste in Grün, dann Stille, dann der Letzte in Rot. Die übrigen Zahlen standen gerade auf der Tafel.
    o: { zahl, einheit, gut: [{ n, text, wie }], schlecht: [{ n, text, wie, irre }], k, knopf } */
export function aufloesung(o, weiter) {
  const g = el('div', 'duo z' + (o.gut.length + o.schlecht.length)), reihe = (x, rot) => { const r = el('div', rot ? 'zwei schlecht' : 'zwei genau'), wie = x.irre ? `Ernsthaft? ${x.wie}` : x.wie; r.append(kopf(o.k[x.n], rot, pfad), el('b', x.n.length > 8 ? 'lang' : '', x.n), el('b', 'was' + (x.text.length > 9 ? ' lang' : ''), x.text), el('small', '', wie)); g.append(r); return r; };
  o.gut.forEach((x) => reihe(x, false)); const rote = o.schlecht.map((x) => reihe(x, true)), w = kn(o.knopf, 'p', weiter), l = el('div', 'loesung'); l.append(el('small', '', 'Richtig ist'), el('b', o.zahl.length > 7 ? 'lang' : '', o.zahl), el('span', '', o.einheit));
  zeig([l, g, rote.length ? null : kasten('Glück gehabt', 'Alle gleich weit weg. Keiner verliert die Runde.')], [w], { nacht: true, klasse: 'film', zurueck: false });
  const halt = ruhig() ? 1 : 1500; w.disabled = true; ton('hoch', 0.7); if (rote.length && !ruhig()) { for (const r of rote) r.classList.add('gleich'); spaeter(() => { ton('herz'); puls(0.7); }, 700); }
  spaeter(() => { w.disabled = false; if (!rote.length) return; for (const r of rote) { r.classList.remove('gleich'); r.classList.add('kommt'); } ton('verloren2', 0.7); ton('impact', 0.8); wumm('rot'); buzzer(false); }, halt);
}
/** Köpfe nebeneinander: die Sieger oder der Geschlagene. */
const gesichter = (k) => (l, weh) => { const g = el('div', 'gesichter' + (weh ? ' rot' : '')); g.append(...l.map((n) => kopf(k[n], weh, pfad))); return g; };
/** 7. Zwischenstand nach jeder Runde: Wer liegt hinten, was droht, wie viele Runden noch. */
export function zwischenstand({ namen, k, verlauf, runden, strafe, nr }, weiter) {
  const s = stand(namen, k, verlauf), l = hinten(s);
  zeig([el('h1', '', standSatz(s, runden - nr)), tafel(s, { runden: runden + 1, pfad, doppelt: true }), einsatz(strafe)], [kn(nr + 1 === runden ? 'Letzte Frage, zählt doppelt' : 'Nächste Frage', 'p', weiter)], { nacht: true, klasse: 'film', zurueck: false });
  ton('swoosh', 0.6); if (l.length) spaeter(() => { ton('impact', 0.6); wumm('rot'); }, ruhig() ? 0 : 900);
}
/** 8. Nach der letzten Lösung sofort: alter Stand, Stille, dann fallen die Kreuze. Vorher verrät nichts, wen es trifft, auch der Knopf nicht. o.satz: was in der letzten Frage passiert ist */
export function entscheidung(o, nochmal) {
  const { namen, k, verlauf, runden, strafe, treffer } = o, neu = stand(namen, k, verlauf), alt = stand(namen, k, verlauf, runden - 1), felder = runden + 1, kreuze = (n) => (n > 1 ? `${n} Kreuze` : n ? '1 Kreuz' : 'kein Kreuz'), punkte = Object.fromEntries(neu.map((x) => [x.n, x.runden.filter((r) => r === false).length])), max = Math.max(...Object.values(punkte)), l = namen.filter((n) => punkte[n] === max);
  const ende = (verl) => endstand(punkte, true, nochmal, { text: kreuze, zusatz: treffer, verl, gesichter: gesichter(k), gefilmt: true }); if (!max) return ende('');
  const best = erste(punkte, true), machen = (n) => strafeMachen(strafe, n, best, () => ende(n), kopf(k[n], true, pfad)), h = el('h1', '', 'Wer kriegt die Strafe?'), w = kn(l.length === 1 ? 'Zur Strafe' : 'Das Los entscheidet', 'p', () => (l.length === 1 ? machen(l[0]) : losen(l, machen))); let t = tafel(alt, { runden: felder, pfad, doppelt: true }); const p = el('p', 'nachsatz weg', o.satz);
  zeig([h, p, t, einsatz(strafe)], [w], { nacht: true, klasse: 'film', zurueck: false }); w.disabled = true; w.classList.add('weg'); ton('puls', 0.5); puls(0.7); if (!ruhig()) { spaeter(() => ton('herz'), 700); spaeter(() => ton('herz'), 1300); }
  spaeter(() => { const n = tafel(neu, { runden: felder, pfad, doppelt: true }); n.classList.add('sofort'); t.replaceWith(n); t = n; h.textContent = l.length === 1 ? `${l[0]} kriegt die Strafe!` : l.length === namen.length ? 'Alle gleich schlecht!' : 'Gleichstand!'; ton('verloren2'); ton('impact', 0.8); wumm('rot'); buzzer(false); w.disabled = false; w.classList.remove('weg'); p.classList.remove('weg'); }, ruhig() ? 1 : 2000);
}
