// Anzeige für „Denken wir gleich?“, Elfmeter, Bieten und Heiße Kartoffel. Handy und großer Bildschirm nutzen dieselbe Ansicht.
import { RUNDEN_MODI, RUNDEN_NAMEN, RUNDEN_STEPS, TIPP_MS, STREIT_MS, ELFER_MS, BIETEN_MS, BEWEIS_MS, GEBOT_MAX, STREIT_MIN_MS } from './runde.js';
import { FOTOS } from './rundenliste.js';
import { sfx } from './sfx.js';
import { buzz, confetti, fxOn, nebel, replay } from './fx.js';

const FRIST = { tippen: TIPP_MS, nochmal: TIPP_MS, streit: STREIT_MS, schuss: ELFER_MS, halten: ELFER_MS, bieten: BIETEN_MS, beweis: BEWEIS_MS };
const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; };
const und = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1] : l[0] || '');

/** Nimmt vom Host nur die erwarteten Felder an. */
export function putzeRunde(st, round) {
  if (!RUNDEN_MODI[st.mode] || !RUNDEN_STEPS.includes(st.step)) return null;
  const t = (v, n = 40) => (typeof v === 'string' ? v.slice(0, n) : ''), z = (v, lo = 0, hi = 999) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : lo);
  const namen = (l) => (Array.isArray(l) ? l.slice(0, 8).map((x) => t(x, 16)).filter(Boolean) : []), gr = (g) => (Array.isArray(g) ? g.slice(0, 4).map(namen) : []), r = st.result && typeof st.result === 'object' ? st.result : null;
  return { phase: 'runde', round, mode: st.mode, art: RUNDEN_MODI[st.mode], step: st.step, n: z(st.n), z: z(st.z, 0, 99), total: z(st.total, 1, 99), got: z(st.got), expected: z(st.expected), missing: namen(st.missing), strafe: t(st.strafe, 160), left: z(st.left, 0, 90000), letzte: st.letzte === true,
    mine: Number.isInteger(st.mine) ? st.mine : null, bild: FOTOS.includes(st.bild) ? st.bild : FOTOS[0], wort: t(st.wort), antworten: Array.isArray(st.antworten) ? st.antworten.slice(0, 4).map((x) => t(x)) : [], g: st.g ? gr(st.g) : null,
    schuetze: t(st.schuetze, 16), tormann: t(st.tormann, 16), rolle: ['schuetze', 'tormann'].includes(st.rolle) ? st.rolle : 'fan', gebot: z(st.gebot, 0, 99), zahl: z(st.zahl, 0, 99), bieter: t(st.bieter, 16), dran: t(st.dran, 16), richter: t(st.richter, 16),
    vor: t(st.vor), sperre: z(st.sperre, 0, 5000), geschafft: z(st.geschafft), nein: z(st.nein, 0, 8), gesagt: st.gesagt === true, davor: st.davor && typeof st.davor === 'object' ? { name: t(st.davor.name, 16), vor: t(st.davor.vor), nach: t(st.davor.nach) } : null,
    result: r && { sofort: r.sofort === true, zweifler: t(r.zweifler, 16), los: namen(r.los), art: t(r.art), g: gr(r.g), raus: namen(r.raus), tor: r.tor === true, ecke: z(r.ecke, 0, 2), haelt: z(r.haelt, 0, 2), richtig: namen(r.richtig), ok: r.ok === true, bieter: t(r.bieter, 16), gebot: z(r.gebot, 0, 99), zahl: z(r.zahl, 0, 99), wer: t(r.wer, 16), vor: t(r.vor), nach: t(r.nach), geschafft: z(r.geschafft),
      sieger: namen(r.sieger), letzte: namen(r.letzte), strafe: t(r.strafe, 160), table: Array.isArray(r.table) ? r.table.slice(0, 8).map((x) => ({ name: t(x && x.name, 16), points: z(x && x.points, -99, 999) })) : [] } };
}

/** Text auf dem Weiter-Knopf. '' = hier geht es von selbst weiter. */
export function rundeKnopf(st) {
  if (st.step === 'zeigen') return st.letzte ? 'Ergebnis' : { gleich: 'Nächstes Wort', elfer: 'Nächster Elfmeter', bieten: 'Nächstes Thema', kartoffel: 'Nächste Kartoffel' }[st.art];
  if (st.step === 'streit' && st.left > STREIT_MS - STREIT_MIN_MS) return ''; // erst wird gestritten
  return { tippen: 'Auflösen', streit: 'Nochmal tippen', nochmal: 'Auflösen', ende: 'Nochmal!' }[st.step] || '';
}

function kopf(name, ich) { const k = el('span', 'r-kopf'), i = el('i', '', (name[0] || '?').toUpperCase()); i.setAttribute('aria-hidden', 'true'); k.append(i, el('b', '', name === ich ? 'Du' : name)); return k; }
function foto(st, klein) { const f = el('figure', 'r-foto' + (klein ? ' klein' : '')), im = el('img'); im.src = `bilder/fotos/${st.bild}.jpg`; im.alt = ''; f.append(im, el('h2', '', st.wort)); return f; }
function knopf(text, klasse, tun) { const b = el('button', klasse, text); b.type = 'button'; b.addEventListener('click', tun); return b; }
function reihe(st, g, ich) {
  const ul = el('ul', 'r-gruppen');
  st.antworten.map((a, i) => [a, g[i] || []]).filter(([, l]) => l.length).sort((x, y) => y[1].length - x[1].length).forEach(([a, l]) => { const li = el('li'), k = el('span', 'r-koepfe'); k.append(...l.map((n) => kopf(n, ich))); li.append(el('strong', '', a), k); ul.append(li); });
  return ul;
}

/** Eine Ansicht. teile = {kind, box, msg}. senden = null: nur zuschauen (großer Bildschirm). */
export function rundeAnsicht(teile, senden, leise = () => false) {
  let gebaut = '', zuletzt = '', timer = [];
  const spaeter = (f, ms) => timer.push(setTimeout(f, fxOn() ? ms : 0));
  const weg = () => { timer.forEach(clearTimeout); timer = []; };
  const ton = (f) => { if (!leise()) f(); };

  function uhr(st) {
    const ms = FRIST[st.step]; if (!ms || !st.left) return null;
    const u = el('div', 'r-uhr'), i = el('i'); i.style.setProperty('--von', String(Math.min(1, st.left / ms))); i.style.animationDuration = st.left + 'ms'; u.append(i); u.setAttribute('role', 'presentation'); return u;
  }
  function tor(st, waehlen) {
    const t = el('div', 'r-tor'), im = el('img'), ball = el('img', 'r-ball'); im.src = 'bilder/tor.jpg'; im.alt = ''; ball.src = 'bilder/ball.png'; ball.alt = '';
    t.append(im, el('i', 'r-seite links', st.tormann), el('i', 'r-seite rechts', st.tormann), el('i', 'r-seite mitte', st.tormann), ball);
    if (waehlen) { const w = el('div', 'r-ecken'); [['Links', 0], ['Mitte', 2], ['Rechts', 1]].forEach(([x, i]) => { const b = knopf(x, 'r-ecke', () => tippen(i)); b.dataset.w = i; b.dataset.t = x; if (st.sperre) { b.disabled = true; timer.push(setTimeout(() => { b.disabled = false; }, st.sperre)); } w.append(b); }); t.append(w); }
    return t;
  }
  let st0 = null, ich0 = '', gewaehlt = null;
  const tippen = (w) => { if (senden && senden({ a: 'tipp', w })) { gewaehlt = w; buzz(25); male(st0, ich0); } };
  const tu = (a, w) => { if (senden && senden({ a, w })) buzz(30); };

  /** Mehrere sind Letzter: Die Namen laufen durch und bleiben stehen. */
  function losen(s, r) {
    if (!fxOn()) return;
    const b = s.firstChild, fertig = b.textContent; s.classList.add('lost'); let t = 0;
    for (let i = 0; i < 16; i++) { t += 70 + i * 14; spaeter(() => { b.textContent = 'Das Los trifft … ' + r.los[i % r.los.length]; }, t); }
    spaeter(() => { b.textContent = fertig; s.classList.remove('lost'); buzz(200); ton(() => sfx.reveal(1)); }, t + 450);
  }
  function baue(st, ich) {
    const b = [], r = st.result, h = (t, k = '') => el('h2', 'r-titel ' + k, t), p = (t) => el('p', 'r-satz', t), dran = ich && st.dran === ich;
    if (st.step === 'ende') {
      const ol = el('ol', 'r-tabelle'); r.table.forEach((x, i) => { const li = el('li', x.name === ich ? 'ich' : ''); li.append(el('em', '', String(i + 1)), kopf(x.name, ich), el('strong', '', String(x.points))); ol.append(li); });
      b.push(h(!r.sieger.length ? 'Alle gleich gut!' : r.sieger.length > 2 ? `${r.sieger.length} von euch gewinnen!` : r.sieger.includes(ich) && r.sieger.length === 1 ? 'Du gewinnst!' : `${und(r.sieger)} ${r.sieger.length > 1 ? 'gewinnen' : 'gewinnt'}!`), ol);
      if (r.letzte.length) { const s = el('div', 'r-strafe'); s.append(el('b', '', 'Strafe für ' + (r.letzte[0] === ich ? 'dich' : r.letzte[0])), el('span', '', r.strafe)); if (r.los.length > 1) losen(s, r); b.push(s); }
      return b;
    }
    if (st.art === 'gleich') {
      if (['tippen', 'nochmal'].includes(st.step)) {
        const w = el('div', 'r-wahl'); st.antworten.forEach((a, i) => { const k = senden ? knopf(a, 'r-antwort', () => tippen(i)) : el('div', 'r-antwort', a); k.dataset.w = i; w.append(k); });
        return [foto(st), w, uhr(st)];
      }
      if (st.step === 'streit') return [foto(st, true), h('Jetzt streiten!'), reihe(st, st.g || [], ich), uhr(st)];
      const t = r.art === 'alle' ? 'Ihr denkt gleich!' : r.art === 'offen' ? 'Keiner gibt nach!' : r.art === 'leer' ? 'Keiner hat getippt.' : r.raus.length === 1 ? (r.raus[0] === ich ? 'Du denkst anders!' : `${r.raus[0]} denkt anders!`) : `${r.raus.length} denken anders!`;
      return [foto(st, true), h(t, 'gross'), reihe(st, r.g, ich)];
    }
    if (st.art === 'elfer') {
      const s = st.rolle === 'schuetze' && ich, k = st.rolle === 'tormann' && ich;
      if (st.step === 'schuss') return [h(s ? 'Wohin schießt du?' : `${st.schuetze} schießt`), tor(st, s), p(s ? 'Zeig es keinem.' : k ? 'Du stehst im Tor. Schau genau hin.' : `${st.tormann} steht im Tor.`), uhr(st)];
      if (st.step === 'halten') {
        if (s) return [h(`Sag ${st.tormann}, wohin!`), tor(st), p('Laut und mit Blick in die Augen. Lügen ist erlaubt.'), uhr(st)];
        if (k) return [h('Wohin springst du?'), tor(st, true), p(`Hör ${st.schuetze} zu: Wahrheit oder Lüge?`), uhr(st)];
        const w = el('div', 'r-wahl zwei'); if (senden) ['Tor', 'Gehalten'].forEach((x, i) => { const q = knopf(x, 'r-antwort', () => tippen(i)); q.dataset.w = i; w.append(q); });
        return [h(`Trifft ${st.schuetze} gegen ${st.tormann}?`), tor(st), senden ? w : p('Tippt am Handy: Tor oder gehalten?'), uhr(st)];
      }
      const t = tor(st), erg = h(r.tor ? 'Tor!' : 'Gehalten!', 'gross spaet'), satz = p(r.richtig.length ? `${r.tor ? '' : '2 Punkte! '}Richtig getippt: ${und(r.richtig.map((n) => (n === ich ? 'du' : n)))}` : r.tor ? `${st.schuetze} trifft.` : `${st.tormann} hält.`); satz.classList.add('spaet');
      t.classList.add('schuss', ['nach-links', 'nach-rechts', 'nach-mitte'][r.ecke], r.tor ? 'drin' : 'gehalten', ['wand-links', 'wand-rechts', 'wand-mitte'][r.haelt]);
      return [erg, t, satz];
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
        return [p(st.wort), h(st.bieter === ich ? `Nenn ${st.gebot}!` : `${st.bieter} muss ${st.gebot} nennen`, 'gross'), z, ich && st.richter === ich ? w : p(`${st.richter} zählt mit. Passt auf, ob alles stimmt.`), uhr(st)];
      }
      return [foto(st, true), h(r.ok ? 'Geschafft!' : 'Zu viel versprochen!', 'gross'), el('div', 'r-zahl', `${r.zahl} von ${r.gebot}`), p(r.ok ? `2 Punkte für ${r.bieter === ich ? 'dich' : r.bieter}.` : `Minus 1 für ${r.bieter === ich ? 'dich' : r.bieter}, plus 1 für ${r.zweifler === ich ? 'dich' : r.zweifler}.`)];
    }
    if (st.step === 'heiss') {
      const f = el('div', 'r-feuer'), im = el('img'); im.src = 'bilder/kartoffel.png'; im.alt = ''; f.append(im);
      const zu = el('p', 'r-davor', st.davor ? `Richtig war: ${st.davor.vor} ${st.davor.nach}` : dran ? 'Laut sagen, dann schnell weiter.' : 'Hör genau zu: Stimmt der Nachname?');
      const nein = st.davor && st.davor.name !== ich && !dran && senden ? knopf('Stimmt nicht!', 'btn papier r-breit r-nein', () => tu('falsch')) : null;
      const ja = dran ? knopf('Gesagt, weiter!', 'btn pink r-breit r-sperre', () => tu('weiter')) : null, wn = dran ? knopf('Weiß nicht (3 s)', 'btn papier r-breit r-sperre', () => tu('passe')) : null;
      if (st.sperre) for (const x of [ja, wn]) if (x) { x.disabled = true; timer.push(setTimeout(() => { x.disabled = false; }, st.sperre)); }
      return [f, h(`${st.vor} …`, 'gross'), dran ? p('Wie heißt er weiter?') : p(`${st.dran} hat die Kartoffel.`), ja, wn, zu, nein];
    }
    const f = el('div', 'r-feuer aus'), im = el('img'); im.src = 'bilder/kartoffel.png'; im.alt = ''; f.append(im);
    return [f, h(r.wer === ich ? 'Du hast sie!' : `${r.wer} hat sie!`, 'gross'), p(`Es war ${r.vor} ${r.nach}.`), p(r.geschafft ? `${r.geschafft} Mal ging es gut.` : 'Gleich beim ersten Namen.')];
  }

  function male(st, ich) {
    st0 = st; ich0 = ich;
    const key = [st.round, st.n, st.step, ich].join(':'), szene = [st.round, st.z, st.step].join(':'), neu = key !== gebaut, dran = ich && st.dran === ich;
    teile.kind.textContent = RUNDEN_NAMEN[st.mode] + (st.step === 'ende' ? '' : ` · ${st.z} von ${st.total}`);
    if (neu) {
      const frisch = szene !== zuletzt; weg(); gebaut = key; zuletzt = szene; gewaehlt = null;
      teile.box.className = `r-box r-${st.art} r-${st.step}` + (frisch ? ' frisch' : '') + (dran ? ' dran' : ''); teile.box.replaceChildren(...baue(st, ich).filter(Boolean));
      klang(st, ich, frisch, dran);
    }
    const mine = gewaehlt !== null ? gewaehlt : st.mine;
    for (const b of teile.box.querySelectorAll('[data-w]')) b.setAttribute('aria-pressed', String(+b.dataset.w === mine));
    const z = teile.box.querySelector('[data-zahl]'); if (z) { const t = `${st.zahl} von ${st.gebot}`; if (z.textContent !== t) { if (z.textContent) { replay(z, 'fx-knall'); ton(() => sfx.pop()); } z.textContent = t; } }
    const nein = teile.box.querySelector('.r-nein'); if (nein) { nein.disabled = st.gesagt; nein.textContent = st.gesagt ? 'Du sagst nein. Wer noch?' : st.nein ? `Stimmt nicht! (${st.nein})` : 'Stimmt nicht!'; }
    const wartet = st.missing.filter((n) => n !== ich), tippt = ['tippen', 'nochmal', 'halten'].includes(st.step);
    // Erste Runde: Die Strafe steht fest, bevor jemand verliert
    const droht = st.strafe && st.z === 1 && (st.step === 'tippen' ? mine !== null : ['schuss', 'bieten', 'heiss'].includes(st.step) && !dran && !(st.rolle === 'schuetze' && ich) && !st.davor);
    teile.msg.classList.toggle('lang', st.z === 1 && ['tippen', 'schuss', 'bieten', 'heiss'].includes(st.step));
    teile.msg.textContent = droht ? `Wer verliert: ${st.strafe}` : tippt && (mine !== null || !ich || st.rolle === 'schuetze') && st.art !== 'bieten' ? (wartet.length ? `Wir warten auf ${und(wartet)}.` : 'Alle fertig!')
      : { tippen: 'Tipp, woran die anderen denken.', nochmal: 'Und jetzt? Bleibst du dabei?', streit: 'Überrede die anderen! Nur die größte Gruppe bekommt Punkte.' }[st.step] || (st.step === 'zeigen' && st.art === 'gleich' ? { alle: st.result.sofort ? 'Sofort einig: 2 Punkte für jeden.' : 'Dabeigeblieben: 2 Punkte. Gewechselt: 1 Punkt.', mehr: 'Dabeigeblieben: 2 Punkte. Gewechselt: 1 Punkt.', offen: 'Kein Punkt für euch.', leer: 'Kein Punkt für euch.' }[st.result.art] : '');
  }

  function klang(st, ich, frisch, dran) {
    const r = st.result;
    sfx.heart(!leise() && st.step === 'heiss', true);
    if (st.step === 'zeigen' && st.art === 'elfer') {
      ton(() => sfx.whoosh()); buzz(40);
      spaeter(() => { teile.box.classList.add('da'); buzz(r.tor ? [60, 40, 160] : 200); ton(() => { sfx.reveal(2); nebel(1); }); if (r.tor && fxOn()) confetti({ count: 60 }); }, 1500);
      if (!fxOn()) teile.box.classList.add('da');
    } else if (st.step === 'zeigen') { const gut = r.ok || r.art === 'alle'; buzz(gut ? [40, 40, 40] : 180); ton(() => (gut ? sfx.win() : sfx.reveal(1))); if (gut && fxOn()) confetti({ count: 50 }); }
    else if (st.step === 'ende') { ton(() => sfx.win()); if (fxOn()) confetti({ count: 60 }); }
    else if (dran) { buzz(st.step === 'heiss' ? [90, 40, 90] : 60); if (st.step !== 'heiss') ton(() => sfx.whoosh()); }
    else if (frisch) ton(() => sfx.whoosh());
  }
  return { male, aus() { weg(); if (gebaut) sfx.heart(false); gebaut = ''; zuletzt = ''; teile.box.replaceChildren(); } };
}
