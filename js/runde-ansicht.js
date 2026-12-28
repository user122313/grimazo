// Anzeige für „Denken wir gleich?“, Elfmeter, Bieten und Heiße Kartoffel. Handy und großer Bildschirm nutzen dieselbe Ansicht.
import { RUNDEN_MODI, RUNDEN_NAMEN, RUNDEN_STEPS, TIPP_MS, STREIT_MS, ELFER_MS, SAGEN_MS, BIETEN_MS, BEWEIS_MS, STRAFWAHL_MS, PAKET_MS, SCHAETZ_MS, FERNWAHL_MS, GEBOT_MAX, STREIT_MIN_MS } from './runde.js?v=45d5733b';
import { BIETEN_PAKETE, paketName, paketeVon } from './pakete.js?v=45d5733b';
import { druck } from './grund.js?v=45d5733b';
import { FOTOS } from './rundenliste.js?v=45d5733b';
import { sfx } from './sfx.js?v=45d5733b';
import { buzz, confetti, fxOn, nebel, replay } from './fx.js?v=45d5733b';
import { elferBuehne } from './elfer.js?v=45d5733b';
import { BIETEN, KARTOFFEL, GLEICH_START, gleichTakt, gleichDauer, rundeSperre } from './drama.js?v=45d5733b';
import { schaetzAnsicht, trefferSperre } from './schaetz-ansicht.js?v=45d5733b';

const FRIST = { paket: PAKET_MS, tippen: TIPP_MS, nochmal: TIPP_MS, streit: STREIT_MS, schuss: ELFER_MS, sagen: SAGEN_MS, halten: ELFER_MS, bieten: BIETEN_MS, beweis: BEWEIS_MS, strafwahl: STRAFWAHL_MS, schaetzen: SCHAETZ_MS };
/** Elfmeter hat eine eigene Bühne, solange geschossen wird. */
/** Vor jedem Umbau alle Animationen darin beenden: Sonst stürzt Edge/Chrome 159 ab, wenn ein bewegtes Element verschwindet (gefunden 25.12.2026). */
const ruheVorWechsel = (e) => { try { e.getAnimations({ subtree: true }).forEach((a) => a.cancel()); } catch { /* alte Browser */ } };
/** Die Elfmeter-Bühne geht in zwei Schritten: erst unsichtbar (damit steht alles still), kurz danach wirklich weg. */
function wechsleInhalt(box, neu, buehne) {
  ruheVorWechsel(box);
  if (buehne.parentNode !== box) { box.replaceChildren(...neu); return; }
  buehne.style.display = 'none'; box.replaceChildren(buehne, ...neu);
  setTimeout(() => { if (buehne.parentNode === box && buehne.style.display === 'none') buehne.remove(); }, 120);
}
const schiesst = (st) => st.art === 'elfer' && !['strafwahl', 'ende'].includes(st.step);
const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; };
const und = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1] : l[0] || '');

/** Nimmt vom Host nur die erwarteten Felder an. */
export function putzeRunde(st, round) {
  if (!RUNDEN_MODI[st.mode] || !RUNDEN_STEPS.includes(st.step)) return null;
  const t = (v, n = 40) => (typeof v === 'string' ? v.slice(0, n) : ''), z = (v, lo = 0, hi = 999) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : lo);
  const namen = (l) => (Array.isArray(l) ? l.slice(0, 8).map((x) => t(x, 16)).filter(Boolean) : []), gr = (g) => (Array.isArray(g) ? g.slice(0, 4).map(namen) : []), r = st.result && typeof st.result === 'object' ? st.result : null;
  const zahl = (v) => (Number.isFinite(v) && v >= 0 ? Math.min(1e10, v) : null), bild = (v) => (typeof v === 'string' && /^[a-z0-9-]{1,30}$/.test(v) ? v : ''), liste = (l, n, f) => (Array.isArray(l) ? l.slice(0, n).map((x) => f(x && typeof x === 'object' ? x : {})) : []);
  return { phase: 'runde', round, mode: st.mode, art: RUNDEN_MODI[st.mode], step: st.step, n: z(st.n), z: z(st.z, 0, 99), total: z(st.total, 1, 99), got: z(st.got), expected: z(st.expected), missing: namen(st.missing), strafe: t(st.strafe, 160), left: z(st.left, 0, 90000), letzte: st.letzte === true,
    einheit: t(st.einheit, 24), thema: t(st.thema, 16), tipp: zahl(st.tipp), paket: paketName(RUNDEN_MODI[st.mode], st.paket) ? st.paket : '', doppelt: st.doppelt === true, stimmen: Array.isArray(st.stimmen) ? st.stimmen.slice(0, 16).map((x) => z(x, 0, 8)) : [], frage: t(st.frage, 120), wurf: st.wurf === true, dreht: st.dreht === true,
    ziele: Array.isArray(st.ziele) ? st.ziele.slice(0, 8).map((x) => ({ w: z(x && x.w, 0, 7), name: t(x && x.name, 16) })).filter((x) => x.name) : [],
    mine: Number.isInteger(st.mine) ? st.mine : null, bild: FOTOS.includes(st.bild) ? st.bild : FOTOS[0], wort: t(st.wort), antworten: Array.isArray(st.antworten) ? st.antworten.slice(0, 4).map((x) => t(x)) : [], g: st.g ? gr(st.g) : null,
    schuetze: t(st.schuetze, 16), tormann: t(st.tormann, 16), rolle: ['schuetze', 'tormann'].includes(st.rolle) ? st.rolle : 'fan', gebot: z(st.gebot, 0, 99), zahl: z(st.zahl, 0, 99), bieter: t(st.bieter, 16),
    start: z(st.start, 0, 3), sagt: [0, 1, 2].includes(st.sagt) ? st.sagt : 0, leben: Array.isArray(st.leben) ? st.leben.slice(0, 8).map((x) => ({ name: t(x && x.name, 16), k: z(x && x.k, 0, 3) })) : [], rufe: Array.isArray(st.rufe) ? st.rufe.slice(0, 8).map((x) => ({ name: t(x && x.name, 16), w: x && x.w === 1 ? 1 : 0 })) : [], dran: t(st.dran, 16), richter: t(st.richter, 16),
    vor: t(st.vor), sperre: z(st.sperre, 0, 5000), geschafft: z(st.geschafft), nein: z(st.nein, 0, 8), gesagt: st.gesagt === true, davor: st.davor && typeof st.davor === 'object' ? { name: t(st.davor.name, 16), vor: t(st.davor.vor), nach: t(st.davor.nach), trenn: t(st.davor.trenn, 2) } : null,
    result: r && { richtig: zahl(r.richtig) || 0, liste: liste(r.liste, 8, (x) => ({ name: t(x.name, 16), zahl: zahl(x.zahl), d: zahl(x.d) || 0 })), verl: namen(r.verl), wie: t(r.wie), stand: liste(r.stand, 8, (x) => ({ name: t(x.name, 16), k: z(x.k, 0, 99) })), auswahl: liste(r.auswahl, 3, (x) => [t(x[0], 24), t(x[1], 160), bild(x[2])]), titel: t(r.titel, 24), figur: bild(r.figur), mal: r.mal === 2 ? 2 : 1, trenn: t(r.trenn, 2), sofort: r.sofort === true, zweifler: t(r.zweifler, 16), los: namen(r.los), art: t(r.art), g: gr(r.g), raus: namen(r.raus), tor: r.tor === true, ecke: z(r.ecke, 0, 2), sagt: z(r.sagt, 0, 2), haelt: z(r.haelt, 0, 2), verlierer: t(r.verlierer, 16), rest: z(r.rest, 0, 3), ok: r.ok === true, bieter: t(r.bieter, 16), gebot: z(r.gebot, 0, 99), zahl: z(r.zahl, 0, 99), wer: t(r.wer, 16), vor: t(r.vor), nach: t(r.nach), geschafft: z(r.geschafft),
      sieger: namen(r.sieger), letzte: namen(r.letzte), strafe: t(r.strafe, 160), table: Array.isArray(r.table) ? r.table.slice(0, 8).map((x) => ({ name: t(x && x.name, 16), points: z(x && x.points, -99, 999) })) : [] } };
}

/** Text auf dem Weiter-Knopf. '' = hier geht es von selbst weiter. */
export function rundeKnopf(st) {
  if (st.step === 'zeigen') return st.letzte ? 'Ergebnis' : { gleich: 'Nächstes Wort', elfer: 'Nächster Elfmeter', bieten: 'Nächstes Thema', kartoffel: 'Nächste Kartoffel', schaetzen: 'Nächste Frage' }[st.art];
  if (st.step === 'streit' && st.left > STREIT_MS - STREIT_MIN_MS) return ''; // erst wird gestritten
  return { paket: 'Los geht’s', tippen: 'Auflösen', streit: 'Nochmal tippen', nochmal: 'Auflösen', ende: 'Nochmal!' }[st.step] || '';
}

function kopf(name, ich) { const k = el('span', 'r-kopf'), i = el('i', '', (name[0] || '?').toUpperCase()); i.setAttribute('aria-hidden', 'true'); k.append(i, el('b', '', name === ich ? 'Du' : name)); return k; }
/** Eine der KI-Figuren groß im Spiel, nicht nur in der Auswahl (Samet: „ich feiere die extrem“). */
const figur = (id, k = '') => { const f = el('figure', 'r-figur ' + k), im = el('img'); im.src = `bilder/eins/${id}.webp`; im.alt = ''; f.append(im); return f; };
const voll = (x) => x.vor + x.trenn + x.nach, bleib = (m) => `Dabeigeblieben: ${2 * m} Punkte. Gewechselt: ${m === 1 ? '1 Punkt' : m + ' Punkte'}.`;
// Eigene Szenen mit unseren drei Figuren statt fremder Fotos (Samet, 25.12.2026). Beim Bieten zählt das Thema, sonst das Wort.
const SZENE = { pizza: 'essen', burger: 'essen', fruehstueck: 'essen', kaffee: 'essen', kino: 'filme', bett: 'alltag', ball: 'fussball', tor: 'fussball', stadion: 'fussball', pokal: 'fussball', strand: 'strand', winter: 'winter', nacht: 'nacht', feuer: 'feuer' };
const THEMA = new Map(Object.entries(BIETEN_PAKETE).flatMap(([k, l]) => l.map(([, w]) => [w, k])));
const szene = (st) => `bilder/eins/${(st.art === 'bieten' && THEMA.get(st.wort)) || SZENE[st.bild] || 'alltag'}.webp`;
function foto(st, klein) { const f = el('figure', 'r-foto' + (klein ? ' klein' : '')), im = el('img'); im.src = szene(st); im.alt = ''; f.append(im, el('h2', '', st.wort)); return f; }
function knopf(text, klasse, tun) { const b = el('button', klasse, text); b.type = 'button'; b.addEventListener('click', tun); return b; }
function reihe(st, g, ich) {
  const ul = el('ul', 'r-gruppen');
  st.antworten.map((a, i) => [a, g[i] || []]).filter(([, l]) => l.length).sort((x, y) => y[1].length - x[1].length).forEach(([a, l]) => { const li = el('li'), k = el('span', 'r-koepfe'); k.append(...l.map((n) => kopf(n, ich))); li.append(el('strong', '', a), k); ul.append(li); });
  return ul;
}

/** Eine Ansicht. teile = {kind, box, msg}. senden = null: nur zuschauen (großer Bildschirm). */
export function rundeAnsicht(teile, senden, leise = () => false) {
  let gebaut = '', zuletzt = '', timer = [], seit = 0;
  const spaeter = (f, ms) => timer.push(setTimeout(f, fxOn() ? ms : 0));
  const weg = () => { timer.forEach(clearTimeout); timer = []; };
  const ton = (f) => { if (!leise()) f(); };

  function uhr(st) {
    const ms = st.art === 'schaetzen' && st.step === 'strafwahl' ? FERNWAHL_MS : FRIST[st.step]; if (!ms || !st.left) return null;
    const u = el('div', 'r-uhr'), i = el('i'); i.style.setProperty('--von', String(Math.min(1, st.left / ms))); i.style.animationDuration = st.left + 'ms'; u.append(i); u.setAttribute('role', 'presentation'); return u;
  }
  let st0 = null, ich0 = '', gewaehlt = null;
  let offen = true; // false: Das Ergebnis läuft noch, nichts darf es vorher verraten
  const tippen = (w) => { if (senden && senden({ a: 'tipp', w })) { gewaehlt = w; buzz(25); male(st0, ich0); } };
  const schaetz = schaetzAnsicht({ senden, spaeter, timer: { push: (x) => timer.push(x) }, ton, neuMalen: () => male(st0, ich0), box: teile.box, kopf, figur, knopf, uhr, tippen: (w) => tippen(w), auf: () => auf() });
  const elfer = elferBuehne((w) => tippen(w), !!senden, leise);
  const tu = (a, w) => { if (senden && senden({ a, w })) buzz(30); };

  /** Mehrere sind Letzter: Die Namen laufen durch und bleiben stehen. */
  function losen(s, r) {
    if (!fxOn()) return;
    const b = s.firstChild, fertig = b.textContent; s.classList.add('lost'); let t = 0;
    for (let i = 0; i < 16; i++) { t += 70 + i * 14; spaeter(() => { b.textContent = 'Das Los trifft … ' + r.los[i % r.los.length]; }, t); }
    spaeter(() => { b.textContent = fertig; s.classList.remove('lost'); buzz(200); ton(() => sfx.reveal(1)); }, t + 450);
  }
  /** Köpfe erst verstecken: Sie kommen einzeln dazu. Der eine, der anders denkt, zuletzt. */
  function warten(ul, r) {
    if (!fxOn()) return ul;
    for (const li of ul.children) li.classList.add('wartet'); for (const k of ul.querySelectorAll('.r-kopf')) k.classList.add('wartet');
    return ul;
  }
  const zeig = (x) => { x.classList.remove('wartet'); x.classList.add('kam'); }, auf = () => { document.body.classList.remove('dunkelt'); teile.box.classList.add('da'); teile.box.querySelectorAll('.verdeckt').forEach((x) => x.classList.add('jetzt')); };
  function baue(st, ich) {
    const b = [], r = st.result, h = (t, k = '') => el('h2', 'r-titel ' + k, t), p = (t) => el('p', 'r-satz', t), geheim = (t) => el('p', 'r-satz verdeckt', t), dran = ich && st.dran === ich;
    if (st.art === 'schaetzen' && st.step !== 'paket') return schaetz.baue(st, ich);
    if (st.step === 'ende' && st.art === 'elfer') return [elfer.ende(st, ich)];
    if (st.step === 'strafwahl') {
      const mich = r.verlierer === ich, k = senden && !mich ? knopf('Strafe steht!', 'btn pink r-breit', () => tippen(0)) : null; if (k) k.dataset.w = 0;
      return [figur('strafe'), h(mich ? 'Du hast verloren!' : `Was muss ${r.verlierer} machen?`, 'gross'), p(mich ? 'Die anderen denken sich gerade deine Strafe aus.' : `Denkt euch zusammen etwas aus. Laut, damit ${r.verlierer} es hört.`), k, uhr(st)];
    }
    if (st.step === 'paket') {
      const w = el('div', 'r-pakete'); paketeVon(st.art).forEach((a, i) => { const k = senden ? knopf('', 'r-antwort', () => tippen(i)) : el('div', 'r-antwort'); k.dataset.w = i; k.append(el('b', '', paketName(st.art, a)), el('i', 'r-stimmen')); w.append(k); });
      return [h('Welches Thema?'), w, uhr(st)];
    }
    if (st.step === 'ende') {
      const ol = el('ol', 'r-tabelle'); r.table.forEach((x, i) => { const li = el('li', x.name === ich ? 'ich' : ''); li.append(el('em', '', String(i + 1)), kopf(x.name, ich), el('strong', '', String(x.points))); ol.append(li); });
      b.push(figur(r.sieger.length ? 'sieger' : 'gleichstand', 'klein'), h(!r.sieger.length ? 'Alle gleich gut!' : r.sieger.length > 2 ? `${r.sieger.length} von euch gewinnen!` : r.sieger.includes(ich) && r.sieger.length === 1 ? 'Du gewinnst!' : `${und(r.sieger)} ${r.sieger.length > 1 ? 'gewinnen' : 'gewinnt'}!`), ol);
      if (r.letzte.length) { const s = el('div', 'r-strafe'); s.append(el('b', '', 'Strafe für ' + (r.letzte[0] === ich ? 'dich' : r.letzte[0])), el('span', '', r.strafe)); b.push(s); }
      return b;
    }
    if (st.art === 'gleich') {
      if (['tippen', 'nochmal'].includes(st.step)) {
        const w = el('div', 'r-wahl'); st.antworten.forEach((a, i) => { const k = senden ? knopf(a, 'r-antwort', () => tippen(i)) : el('div', 'r-antwort', a); k.dataset.w = i; w.append(k); });
        return [foto(st), w, uhr(st)];
      }
      if (st.step === 'streit') return [foto(st, true), h('Jetzt streiten!'), reihe(st, st.g || [], ich), uhr(st)];
      const t = r.art === 'alle' ? 'Ihr denkt gleich!' : r.art === 'offen' ? 'Keiner gibt nach!' : r.art === 'leer' ? 'Keiner hat getippt.' : r.raus.length === 1 ? (r.raus[0] === ich ? 'Du denkst anders!' : `${r.raus[0]} denkt anders!`) : `${r.raus.length} denken anders!`;
      return [foto(st, true), h(t, 'gross verdeckt'), warten(reihe(st, r.g, ich), r, ich)];
    }
    if (st.art === 'bieten') {
      if (st.step === 'bieten') {
        const z = el('div', 'r-zahl', st.gebot ? String(st.gebot) : '?'), w = el('div', 'r-gebote');
        if (dran) { for (const k of st.gebot ? [1, 2, 3] : [3, 4, 5]) if (st.gebot + k <= GEBOT_MAX) w.append(knopf(String(st.gebot + k), 'r-antwort', () => tu('gebot', st.gebot + k))); }
        return [foto(st), z, p(st.gebot ? `${st.bieter === ich ? 'Du sagst' : st.bieter + ' sagt'}: „Ich nenne ${st.gebot}!“` : dran ? 'Wie viele schaffst du?' : 'Wer traut sich wie viel zu?'), dran ? w : p(`${st.dran} ist dran.`), dran && st.gebot ? knopf('Beweis es!', 'btn pink r-breit', () => tu('beweis')) : null, uhr(st)];
      }
      if (st.step === 'beweis') {
        const z = el('div', 'r-zahl'), w = el('div', 'r-gebote'); z.dataset.zahl = '1';
        if (ich && st.richter === ich) w.append(knopf('Zählt!', 'r-antwort an', () => tu('zaehl', 1)), knopf('Doch nicht', 'r-antwort', () => tu('zaehl', -1)));
        return [figur('bieten', 'klein'), p(st.wort), h(st.bieter === ich ? `Nenn ${st.gebot}!` : `${st.bieter} muss ${st.gebot} nennen`, 'gross'), z, ich && st.richter === ich ? w : p(`${st.richter} zählt mit. Passt auf, ob alles stimmt.`), uhr(st)];
      }
      const e = el('div', 'e-ende'), im = el('img'); im.src = szene(st); im.alt = '';
      const da = el('img', 'verdeckt'); da.src = `bilder/eins/${r.ok ? 'geschafft' : 'erwischt'}.webp`; da.alt = '';
      e.append(im, da, el('p', 'r-satz', st.wort), el('div', 'r-zahl', `${r.zahl} von ${r.gebot}`), h(r.ok ? 'Geschafft!' : 'Zu viel versprochen!', 'verdeckt'), geheim(r.ok ? `${2 * r.mal} Punkte für ${r.bieter === ich ? 'dich' : r.bieter}.` : `Minus ${r.mal} für ${r.bieter === ich ? 'dich' : r.bieter}, plus ${r.mal} für ${r.zweifler === ich ? 'dich' : r.zweifler}.`)); return [e];
    }
    if (st.step === 'heiss') {
      const f = el('div', 'r-feuer'), im = el('img'); im.src = 'bilder/kartoffel-heiss.webp'; im.alt = ''; f.append(im);
      const zu = el('p', 'r-davor', st.davor ? `Richtig war: ${voll(st.davor)}` : dran ? 'Laut sagen, dann schnell weiter.' : 'Hör genau zu: Stimmt das?');
      // Jede vierte Kartoffel darf man werfen: Dann stehen statt „weiter“ die Namen da
      const wirft = dran && st.wurf && st.ziele.length > 0, wurf = wirft ? el('div', 'r-ziele') : null; if (wirft) for (const x of st.ziele) wurf.append(knopf(x.name, 'r-antwort r-sperre', () => tu('weiter', x.w)));
      const nein = st.davor && st.davor.name !== ich && !dran && senden ? knopf('Stimmt nicht!', 'btn papier r-breit r-nein', () => tu('falsch')) : null;
      const ja = dran && !wirft ? knopf('Gesagt, weiter!', 'btn pink r-breit r-sperre', () => tu('weiter')) : null, wn = dran ? knopf('Weiß nicht (3 s)', 'btn papier r-breit r-sperre', () => tu('passe')) : null;
      if (st.sperre) for (const x of [ja, wn, ...(wurf ? wurf.children : [])]) if (x) { x.disabled = true; timer.push(setTimeout(() => { x.disabled = false; }, st.sperre)); }
      const ruf = wirft ? 'Sag es und wirf! Zu wem?' : st.dreht ? 'Andere Richtung!' : '';
      return [wirft ? null : f, h(`${st.vor} …`, 'gross'), p(dran ? st.frage : `${st.dran} hat die Kartoffel${st.wurf ? ' und darf werfen!' : '.'}`), ruf ? el('p', 'r-ruf', ruf) : null, wurf, ja, wn, wirft ? null : zu, nein];
    }
    const e = el('div', 'e-ende'), im = el('img'); im.src = 'bilder/eins/kartoffel.webp'; im.alt = '';
    e.append(im, h(r.wer === ich ? 'Du hast sie!' : `${r.wer} hat sie!`, 'verdeckt'), geheim(`Gesucht war: ${voll(r)}`), geheim(r.geschafft ? `${r.geschafft} Mal ging es gut.` : 'Gleich beim ersten Mal.')); return [e];
  }

  function male(st, ich) {
    st0 = st; ich0 = ich;
    const key = [st.round, st.n, st.step, ich].join(':'), szene = [st.round, st.z, st.step].join(':'), neu = key !== gebaut, dran = ich && st.dran === ich;
    teile.kind.textContent = RUNDEN_NAMEN[st.mode] + (['paket', 'ende', 'strafwahl'].includes(st.step) || st.art === 'elfer' ? '' : st.doppelt ? ' · zählt doppelt!' : ` · ${st.z} von ${st.total}`); if (st.art === 'schaetzen' && st.doppelt && ['schaetzen', 'zeigen'].includes(st.step)) teile.kind.textContent = 'Letzte Frage · zählt doppelt!';
    teile.kind.dataset.thema = st.art === 'schaetzen' ? (['schaetzen', 'zeigen'].includes(st.step) ? paketName(st.art, st.thema) : '') : st.art !== 'elfer' && !['paket', 'ende'].includes(st.step) && st.paket !== 'alles' ? paketName(st.art, st.paket) : ''; teile.kind.classList.toggle('doppelt', st.doppelt && !['ende', 'strafwahl'].includes(st.step));
    if (st.step !== 'heiss') druck(0);
    if (neu) {
      const frisch = szene !== zuletzt; weg(); gebaut = key; if (frisch) seit = Date.now(); const trifft = st.art === 'schaetzen' && st.step === 'strafwahl'; const echt = st.art === 'schaetzen'; /* alle sehen die Lösung im selben Moment, auch mit „Bewegung reduzieren“ (dort ohne Rattern), sonst verrät es einer im Anruf */ offen = !(st.step === 'zeigen' || trifft) || !(fxOn() || echt); document.body.classList.toggle('moment', !offen); document.body.classList.toggle('dunkelt', !offen && st.art !== 'elfer');
      if (!offen) (echt ? (f, ms) => timer.push(setTimeout(f, ms)) : spaeter)(() => { offen = true; document.body.classList.remove('moment'); male(st0, ich0); }, trifft ? trefferSperre(st.result) : rundeSperre(st.art, st.result));
      zuletzt = szene; gewaehlt = null;
      teile.box.className = `r-box r-${st.art} r-${st.step}` + (frisch ? ' frisch' : '') + (dran ? ' dran' : '') + (st.step === 'zeigen' && ['bieten', 'kartoffel'].includes(st.art) ? ' e-dunkel' : ''); 
      if (schiesst(st)) { elfer.e.style.display = ''; if (elfer.e.parentNode !== teile.box || teile.box.childNodes.length > 1) teile.box.replaceChildren(elfer.e); elfer.male(st, ich, true, FRIST); }
      else { wechsleInhalt(teile.box, baue(st, ich).filter(Boolean), elfer.e); if (st.art === 'schaetzen' && st.step !== 'paket') { ton(() => sfx.heart(false)); if (st.step === 'schaetzen') ton(() => sfx.spiel('auf', { vol: 0.8 })); schaetz.los(st, ich); } else if (st.art !== 'elfer') klang(st, ich, frisch, dran); }
    }
    if (!neu && schiesst(st)) elfer.male(st, ich, false, FRIST);
    const mine = gewaehlt !== null ? gewaehlt : st.mine;
    for (const b of teile.box.querySelectorAll('[data-w]')) b.setAttribute('aria-pressed', String(+b.dataset.w === mine));
    if (st.stimmen.length) teile.box.querySelectorAll('.r-stimmen').forEach((x, i) => { const n = '●'.repeat(st.stimmen[i] || 0); if (x.textContent !== n) x.textContent = n; });
    const z = teile.box.querySelector('[data-zahl]'); if (z) { const t = `${st.zahl} von ${st.gebot}`; if (z.textContent !== t) { if (z.textContent) { replay(z, 'fx-knall'); buzz(20); ton(() => sfx.spiel('hoch', { tempo: 0.75 + st.zahl * 0.09, vol: 1.4 })); } z.classList.toggle('eng', st.gebot - st.zahl <= 1); ton(() => sfx.heart(true, 0.95 + 0.7 * st.zahl / Math.max(1, st.gebot))); z.textContent = t; } }
    const nein = teile.box.querySelector('.r-nein'); if (nein) { nein.disabled = st.gesagt; nein.textContent = st.gesagt ? 'Du sagst nein. Wer noch?' : st.nein ? `Stimmt nicht! (${st.nein})` : 'Stimmt nicht!'; }
    const wartet = st.missing.filter((n) => n !== ich), tippt = ['paket', 'tippen', 'nochmal', 'halten', 'strafwahl', 'schaetzen'].includes(st.step), schon = st.step === 'schaetzen' ? schaetz.fertig(st) : mine !== null;
    // Erste Runde: Die Strafe steht fest, bevor jemand verliert
    const droht = st.strafe && st.z === 1 && (st.step === 'tippen' ? mine !== null : ['bieten', 'heiss'].includes(st.step) && !dran && !st.davor);
    teile.msg.classList.toggle('lang', st.z === 1 && ['tippen', 'schuss', 'bieten', 'heiss'].includes(st.step));
    if (!offen) { teile.msg.textContent = '\u00a0'; return; }
    teile.msg.textContent = droht ? `Wer verliert: ${st.strafe}` : tippt && (schon || !ich || (st.step === 'strafwahl' ? st.result.verlierer === ich : st.rolle === 'schuetze')) && st.art !== 'bieten' ? (wartet.length ? `Wir warten auf ${und(st.art === 'schaetzen' && wartet.length > 2 ? [wartet[0], `${wartet.length - 1} andere`] : wartet)}.` : 'Alle fertig!')
      : st.art === 'schaetzen' && schaetz.text(st) ? schaetz.text(st) : { strafwahl: 'Nichts posten und nichts, was weh tut.', paket: 'Die Mehrheit entscheidet. Bei Gleichstand das Los.', tippen: 'Tipp, woran die anderen denken.', nochmal: 'Und jetzt? Bleibst du dabei?', streit: 'Überrede die anderen! Nur die größte Gruppe bekommt Punkte.' }[st.step] || (st.step === 'zeigen' && st.art === 'gleich' ? { alle: st.result.sofort ? `Sofort einig: ${2 * st.result.mal} Punkte für jeden.` : bleib(st.result.mal), mehr: bleib(st.result.mal), offen: 'Kein Punkt für euch.', leer: 'Kein Punkt für euch.' }[st.result.art] : st.step === 'zeigen' ? '\u00a0' : '');
  }

  function klang(st, ich, frisch, dran) {
    const r = st.result, knall = (gut) => { auf(); if (ich && ((r.raus || []).includes(ich) || r.wer === ich || (r.ok === false && r.bieter === ich && st.art === 'bieten'))) teile.box.classList.add('getroffen'); /* das eigene Handy glüht */ buzz(gut ? [50, 40, 50, 40, 160] : [260]); if (gut && fxOn()) { confetti({ count: 45, x: 0.08, y: 0.55, power: 0.9 }); confetti({ count: 45, x: 0.92, y: 0.55, power: 0.9 }); } ton(() => nebel(1)); };
    if (st.step === 'heiss') { // je länger, desto schneller schlägt das Herz. Es verrät nicht, wann sie hochgeht.
      const puls = () => { const x = Math.min(1, (Date.now() - seit) / 45000), t = 0.95 + x * 0.95; druck(x); // der Hintergrund wird mit röter
 teile.box.style.setProperty('--puls', (0.62 / t).toFixed(2) + 's'); ton(() => sfx.heart(true, t)); };
      puls(); if (fxOn()) for (let i = 1; i < 19; i++) spaeter(puls, i * 3000);
    } else if (st.step !== 'beweis') ton(() => sfx.heart(false));
    if (st.step === 'zeigen' && st.art === 'gleich') gleichZeigen(st, ich, r, knall);
    else if (st.step === 'zeigen' && st.art === 'bieten') {
      const z = teile.box.querySelector('.r-zahl'), n = Math.max(1, r.zahl);
      if (fxOn()) { z.textContent = `0 von ${r.gebot}`; for (let i = 1; i <= r.zahl; i++) spaeter(() => { z.textContent = `${i} von ${r.gebot}`; ton(() => sfx.spiel('hoch', { tempo: 0.75 + i * 0.09, vol: 1.3 })); }, 100 + i * 750 / n); }
      spaeter(() => { knall(r.ok); ton(() => { if (r.ok) sfx.spiel('jubel'); else { sfx.spiel('strafe'); sfx.spiel('buh', { delay: 0.25 }); } }); }, BIETEN.ergebnis);
    } else if (st.step === 'zeigen') { // Kartoffel: Herz aus, Licht aus, Stille. Dann der Name.
      buzz(400); ton(() => sfx.spiel('tief', { vol: 0.8 }));
      spaeter(() => { knall(false); if (r.wer === ich) buzz([300, 90, 300]); ton(() => { sfx.reveal(2); sfx.spiel('lachen', { delay: 0.55 }); }); }, KARTOFFEL.name);
    } else if (st.step === 'ende') endeZeigen(r, ich);
    else if (dran) { buzz(st.step === 'heiss' ? [90, 40, 90] : 60); if (st.step !== 'heiss') ton(() => sfx.whoosh()); }
    else if (st.step === 'streit') { buzz([120, 60, 120]); ton(() => { sfx.spiel('strafe', { vol: 0.8 }); sfx.spiel('raunen', { vol: 0.7, delay: 0.2 }); }); }
    else if (frisch) ton(() => sfx.whoosh());
  }

  /** Einer nach dem anderen kommt dazu. Denkt genau einer anders, wird es dunkel, und er steht allein im Licht. */
  function gleichZeigen(st, ich, r, knall) {
    const li = [...teile.box.querySelectorAll('.r-gruppen li')], allein = r.raus.length === 1, koepfe = li.flatMap((x) => [...x.querySelectorAll('.r-kopf')]), n = koepfe.length, takt = gleichTakt(n), gut = r.art === 'alle';
    const fertig = () => { knall(gut); ton(() => { if (gut) { sfx.spiel('jubel'); return; } if (r.art === 'mehr') { sfx.reveal(2); sfx.spiel(allein ? 'lachen' : 'raunen', { delay: 0.4 }); } else sfx.reveal(0); }); if (r.raus.includes(ich)) buzz([200, 80, 200, 80, 400]); };
    if (!fxOn()) { fertig(); return; }
    ton(() => sfx.heart(true, 1.05));
    koepfe.forEach((k, i) => {
      const letzter = allein && i === n - 1;
      spaeter(() => { const p = k.closest('li'); if (p.classList.contains('wartet')) zeig(p); zeig(k); if (letzter) p.classList.add('solo'); else { buzz(20); ton(() => { sfx.spiel('rein', { tempo: 0.8 + i * 0.1 }); sfx.heart(true, 1.05 + 0.4 * (i + 1) / n); }); } }, letzter ? gleichDauer(n, true) - 60 : GLEICH_START + i * takt);
    });
    if (allein) spaeter(() => { teile.box.classList.add('allein'); ton(() => sfx.heart(false)); }, GLEICH_START + (n - 1) * takt);
    else spaeter(() => ton(() => sfx.heart(false)), gleichDauer(n, false) - 500);
    spaeter(fertig, gleichDauer(n, allein)); spaeter(() => teile.box.classList.add('danach'), gleichDauer(n, allein) + 2000);
  }

  /** Endstand: vom letzten Platz nach oben, der Sieger zuletzt. Danach die Strafe. */
  function endeZeigen(r, ich) {
    const li = [...teile.box.querySelectorAll('.r-tabelle li')], titel = teile.box.querySelector('.r-titel'), s = teile.box.querySelector('.r-strafe'), sieg = () => { ton(() => { sfx.win(); if (r.sieger.length) sfx.spiel('jubel', { delay: 0.25, vol: 0.8 }); }); if (fxOn()) { confetti({ count: 60, x: 0.1 }); confetti({ count: 60, x: 0.9 }); } if (r.sieger.includes(ich)) buzz([50, 40, 50, 40, 250]); };
    if (!fxOn()) { sieg(); return; }
    [...li, titel, s].forEach((x) => x && x.classList.add('wartet')); let t = 350;
    ton(() => sfx.heart(true, 1.1));
    for (let i = li.length - 1; i > 0; i--) { const k = i; spaeter(() => { zeig(li[k]); buzz(15); ton(() => sfx.spiel('rein', { tempo: 0.8 + (li.length - k) * 0.1 })); }, t); t += 380; }
    spaeter(() => ton(() => sfx.heart(false)), t + 250); t += 850;
    spaeter(() => { if (li[0]) zeig(li[0]); zeig(titel); sieg(); }, t);
    if (s) spaeter(() => { zeig(s); ton(() => sfx.spiel('strafe')); if (r.letzte[0] === ich && r.los.length < 2) buzz([300, 100, 500]); if (r.los.length > 1) losen(s, r); }, t + 1900);
  }
  return { male, aus() { weg(); document.body.classList.remove('moment', 'dunkelt'); druck(0); if (gebaut) { sfx.heart(false); elfer.aus(); } gebaut = ''; zuletzt = ''; teile.box.replaceChildren(); } };
}
