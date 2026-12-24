// Wo unter dem Spiel viel Platz leer bleibt, steht eine der KI-Figuren (Samet, 24.12.2026: „ich feiere die extrem“).
// Sie liegt nur im freien Platz: Nichts verschiebt sich, und wird der Platz gebraucht, blendet sie weg.
const BILD = { wer: 'wer', jahr: 'jahr', eo: 'eo', falsch: 'falsch', vorsatz: 'vorsatz' }, WO = ['s-quiz', 's-falsch', 's-vorsatz'], MIN = 170, LUFT = 14;
let e = null, geplant = 0;
function messen() {
  geplant = 0;
  const s = WO.map((id) => document.getElementById(id)).find((x) => x && !x.hidden), b = BILD[document.body.dataset.spiel] && (s?.id === 's-falsch' && document.getElementById('falsch-titel').textContent.startsWith('Erwischt') ? 'erwischt' : s?.querySelector('.wahl-liste:not([hidden]) [aria-pressed="true"]') ? 'warten' : BILD[document.body.dataset.spiel]), leiste = document.getElementById('leitung');
  let oben = 0; if (s && b) for (const x of s.querySelectorAll('.screen-mitte > *')) { const q = x.getBoundingClientRect(); if (q.height && (x.textContent.trim() || x.querySelector('img'))) oben = Math.max(oben, q.bottom); }
  const unten = leiste && !leiste.hidden ? leiste.getBoundingClientRect().top + 18 : innerHeight, frei = unten - oben - LUFT, da = !!s && !!b && oben > 0 && frei >= MIN;
  if (!e) { if (!da) return; e = document.createElement('div'); e.className = 'fuell'; e.setAttribute('aria-hidden', 'true'); e.append(new Image()); document.body.append(e); }
  e.classList.toggle('da', da); if (!da) return;
  const src = `bilder/spiele/${b}.webp`, im = e.firstChild; if (!im.src.endsWith(src)) im.src = src;
  e.style.top = Math.round(oben + LUFT) + 'px'; e.style.height = Math.round(Math.min(frei, 340)) + 'px'; e.style.marginTop = Math.round(Math.max(0, frei - 340)) + 'px';
}
const bald = () => { if (!geplant) geplant = requestAnimationFrame(messen); };
export function fuellen() {
  const m = new MutationObserver(bald); for (const id of WO) { const x = document.getElementById(id); if (x) m.observe(x, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class'] }); }
  m.observe(document.body, { attributes: true, attributeFilter: ['data-spiel'] }); addEventListener('resize', bald);
}
