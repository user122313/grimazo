// Gemeinsame Anzeige für Laptop und Handy: doppelte Strafe, knappes Ergebnis, Karten im Rückblick.
// Nur Anzeige. Was drinsteht, kommt aus game.js.

export const KNAPP_TEXT = { eine: 'Nur eine Stimme Unterschied!', gleich: 'Gleichstand!' };
export const DOPPELT_LICHT = 'Zählt\ndoppelt';

/** Die angekündigte Strafe vor der Wahl. Bei der doppelten stehen beide untereinander. */
export function strafeAngesagt($, poll) {
  const jahr = poll.mode === 'jahr' || poll.pack === 'jahr', zwei = jahr && !!poll.strafe2;
  $('quiz-droht-wort').textContent = jahr ? (poll.strafe2 ? 'Zwei Aufgaben!' : 'Wen es trifft:') : poll.strafe2 ? 'Zählt doppelt! Am Ende droht:' : 'Am Ende droht:';
  $('quiz-droht-text').textContent = poll.strafe || '';
  $('quiz-droht-zwei').textContent = zwei ? poll.strafe2 : '';
  $('quiz-droht-zwei').hidden = !zwei;
  $('quiz-droht').classList.toggle('zwei', zwei);
}

/** Die Strafe selbst, groß. x: { strafe, strafe2 } oder nichts. */
export function strafText(el, x) {
  el.textContent = '';
  el.classList.toggle('zwei', !!(x && x.strafe2));
  if (!x) return;
  if (!x.strafe2) { el.textContent = x.strafe; return; }
  for (const s of [x.strafe, x.strafe2]) { const t = document.createElement('span'); t.textContent = s; el.appendChild(t); }
}

/** Eine Karte: kleine Zeile, groß der Name oder die Zahl, darunter der Satz. */
export function rueckKarte(k, i = 0) {
  const el = document.createElement('article');
  el.className = 'rueck-karte art-' + k.art;
  el.style.setProperty('--i', String(i));
  const t = document.createElement('p'); t.className = 'rueck-titel'; t.textContent = k.titel;
  const g = document.createElement('h2'); g.className = 'rueck-gross'; g.textContent = k.gross;
  // Kurzes („Ben & Cem“, „2 zu 1“) bleibt auf einer Zeile und wird riesig, Langes bricht nur nach dem „&“ um.
  const kurz = k.gross.length <= 11, satz = kurz ? k.gross.replace(/ /g, '\u00a0') : k.gross.replace(/ & /g, '\u00a0& ');
  g.textContent = satz; g.style.setProperty('--n', String(Math.max(4, ...satz.split(' ').map((x) => x.length)))); g.style.setProperty('--ganz', String(Math.max(4, k.gross.length)));
  const s = document.createElement('p'); s.className = 'rueck-text'; s.textContent = k.text;
  el.append(t, g, s);
  return el;
}

/** So lange bleibt eine Karte stehen: kurze Sätze kurz, lange so lange, dass man sie vorlesen kann. */
export function rueckDauer(k) { return Math.max(3400, Math.min(9000, 2000 + (k.gross.length + k.text.length) * 48)); }
