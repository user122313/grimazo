// Die großen Momente (Samet, 23.12.2026: „alles nochmal vieeeel dramatischer und emotionaler“).
// Ablauf überall: Spannung, kurze Stille, Ergebnis, Reaktion. Was gezeigt wird, ist in jedem Spiel anders.
// Handy und großer Bildschirm laufen gleich lang, deshalb stehen die Zeiten nur hier.
// Ohne Bewegung (fxOn() === false) gibt es keine Bühne: Das Ergebnis steht sofort da.
import { fxOn, buzz } from './fx.js?v=4fd2a4b2';
import { sfx } from './sfx.js?v=4fd2a4b2';

export const STILLE = 650;
const stimmenTakt = (i, n) => 620 - Math.min(260, (i / Math.max(1, n)) * 260); // wird schneller
/** So lange zählt die Bühne die Stimmen (vor dem Namen). */
export const stimmenDauer = (n) => { let t = 1100; for (let i = 0; i < n; i++) t += stimmenTakt(i, n); return t + STILLE; };
export const EO_DAUER = 3000, WORT_DAUER = 2600, VORSATZ_DAUER = 2200;
/** Elfmeter: Anlauf, Schuss ins Dunkle, Licht an, Lüge oder nicht, Leben weg. */
export const ELFER = { schuss: 1570, licht: 3520, wort: 3690, luege: 4950, leben: 6100, fertig: 7000 };
export const KARTOFFEL = { name: 1500, fertig: 2600 };
export const GLEICH_START = 700;
export const gleichTakt = (n) => Math.min(520, Math.round(2600 / Math.max(1, n)));
export const gleichDauer = (n, allein) => GLEICH_START + n * gleichTakt(n) + (allein ? 1300 : 700);
export const BIETEN = { ergebnis: 1500, fertig: 2300 };
/** Richtig oder Strafe: Die Zahl rattert, kurz Stille, die Zahl. Danach einer nach dem anderen, der Verlierer zuletzt. */
export const SCHAETZ = { rattern: 3000, zahl: 3700, liste: 5000, takt: 420 };
export const schaetzDauer = (n) => SCHAETZ.liste + Math.max(0, n - 1) * SCHAETZ.takt + 700;
/** Wie lange „Weiter“ nach der Auflösung gesperrt bleibt. */
export function rundeSperre(art, r) {
  if (!r) return 900;
  const n = (r.g || []).reduce((s, l) => s + l.length, 0);
  return { elfer: ELFER.fertig, kartoffel: KARTOFFEL.fertig, bieten: BIETEN.fertig, schaetzen: schaetzDauer((r.liste || []).length) + 900, gleich: gleichDauer(n, (r.raus || []).length > 0) + 700 }[art] || 2500;
}

let buehne = null, lauf = 0, timer = [];
const spaeter = (f, ms) => timer.push(setTimeout(f, ms));
function auf(klasse) {
  if (!buehne) { buehne = document.createElement('div'); buehne.className = 'dbuehne'; buehne.setAttribute('aria-hidden', 'true'); document.body.appendChild(buehne); }
  buehne.className = 'dbuehne ' + klasse; buehne.replaceChildren(); void buehne.offsetWidth; buehne.classList.add('an');
  document.body.classList.add('dbuehne-an');
  return buehne;
}
/** Bühne sofort weg, z. B. wenn jemand zur Lobby geht. */
export function dramaWeg() { lauf++; timer.forEach(clearTimeout); timer = []; if (buehne) buehne.classList.remove('an'); document.body.classList.remove('dbuehne-an'); }
const wort = (klasse, text) => { const x = document.createElement('p'); x.className = klasse; x.textContent = text; return x; };

/** Baut eine Bühne auf und meldet true, wenn sie zu Ende ist. Wird sie unterbrochen, false. */
function spielen(klasse, ms, bauen) {
  dramaWeg();
  if (!fxOn()) return Promise.resolve(true);
  const l = ++lauf; bauen(auf(klasse));
  return new Promise((ja) => { setTimeout(() => { if (l !== lauf) { ja(false); return; } dramaWeg(); ja(true); }, ms); });
}

/** „Wer von uns?“: Die Stimmen fallen einzeln. Man sieht, wie viele es werden, aber nicht, für wen. */
export function stimmenFallen(n, leise = false, erste = 1) {
  return spielen('stimmen', stimmenDauer(n), (b) => {
    const z = wort('dbuehne-zahl', ''), t = wort('dbuehne-satz', erste > 1 ? 'Gleichstand! Je …' : 'Eine Person hat …'); b.append(t, z);
    if (!leise) sfx.heart(true, 1);
    let ms = 1100;
    for (let i = 0; i < n; i++) {
      spaeter(() => { z.textContent = String(i + 1); t.textContent = i ? 'Stimmen für …' : 'Stimme für …'; b.style.setProperty('--glut', String(Math.min(1, 0.25 + (i + 1) / n * 0.75))); z.classList.remove('schlag'); void z.offsetWidth; z.classList.add('schlag'); buzz(25); if (!leise) { sfx.spiel('stempel', { tempo: 0.85 + i * 0.07, vol: 0.6 }); sfx.heart(true, 1 + 0.5 * (i + 1) / n); } }, ms);
      ms += stimmenTakt(i, n);
    }
    spaeter(() => { if (!leise) sfx.heart(false); b.classList.add('still'); }, ms);
  });
}

/** Entweder-oder: Das Licht wandert zwischen beiden Seiten, immer langsamer, dann wird es dunkel. */
export function seitenWahl(a, b2, leise = false) {
  return spielen('seiten', EO_DAUER, (b) => {
    const s = [wort('dbuehne-seite', a), wort('dbuehne-seite', b2)]; b.append(s[0], wort('dbuehne-oder', 'oder'), s[1]);
    let ms = 150;
    [170, 190, 220, 260, 320, 400, 500].forEach((d, i) => { spaeter(() => { s[i % 2].classList.add('hell'); s[1 - i % 2].classList.remove('hell'); buzz(12); if (!leise) sfx.tick(20 + i * 6); }, ms); ms += d; });
    if (!leise) sfx.heart(true, 1.2);
    spaeter(() => { s.forEach((x) => x.classList.remove('hell')); b.classList.add('still'); if (!leise) sfx.heart(false); }, EO_DAUER - STILLE);
  });
}

/** Der Falsche rät: Sein Wort steht groß da, dann Stille. Ob es stimmt, sagt erst der nächste Moment. */
export function letztesWort(name, geraten, leise = false) {
  return spielen('wort', WORT_DAUER, (b) => {
    b.append(wort('dbuehne-satz', geraten ? `${name} sagt …` : `${name} sagt nichts.`), wort('dbuehne-wort', geraten ? `„${geraten}“` : '…'));
    const lang = Math.max(...b.lastChild.textContent.split(/[\s-]/).map((x) => x.length)); if (lang > 9) b.lastChild.style.fontSize = `clamp(1.6rem, ${Math.round(140 / lang * 10) / 10}vw, 8rem)`; // lange Wörter bleiben in einer Zeile
    if (!leise) { sfx.spiel('stempel', { delay: 0.55 }); sfx.heart(true, 1.35); }
    spaeter(() => { b.classList.add('still'); if (!leise) sfx.heart(false); }, WORT_DAUER - STILLE);
  });
}

/** Vorsätze: Der Zettel allein im warmen Licht. Ruhig, nicht laut. */
export function zettelLicht(text, leise = false) {
  return spielen('zettel', VORSATZ_DAUER, (b) => {
    b.append(wort('dbuehne-zettel', `„${text}“`), wort('dbuehne-satz', 'Das ist von …'));
    if (!leise) sfx.heart(true, 0.85);
    spaeter(() => { b.classList.add('still'); if (!leise) sfx.heart(false); }, VORSATZ_DAUER - STILLE);
  });
}
