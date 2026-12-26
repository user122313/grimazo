// Elfmeter als Bühne: Das ganze Handy ist das Stadion (Samet, 23.12.2026: „noch viel geiler“, „viel dramatischer“).
// Nur Anzeige. Die Regeln stehen in runde.js. Ecken: 0 links, 1 rechts (Samet, 26.12.2026: „nur links und rechts“, ohne Mitte).
import { ELFER } from './drama.js?v=db5b038f';
import { fxOn, buzz, confetti, nebel } from './fx.js?v=db5b038f';
import { sfx } from './sfx.js?v=db5b038f';

const ORT = [25, 75], ECKEN = [['Links', 0], ['Rechts', 1]], RICHTUNG = ['Nach links!', 'Nach rechts!'];
const HERZ = 'M12 21C5 15.5 2 12 2 8a5.3 5.3 0 0 1 10-2.5A5.3 5.3 0 0 1 22 8c0 4-3 7.5-10 13Z';
const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; };
const bild = (src, klasse) => { const i = el('img', klasse); i.src = (window.DATEN && window.DATEN[src]) || src; i.alt = ''; return i; }, PFAD = document.documentElement.dataset.bilder || 'bilder/eins/';
const genitiv = (n) => n + (/[sxzß]$/i.test(n) ? '’' : 's');

export function elferBuehne(tippen, darf, leise) {
  let timer = [], gewarnt = new Set(), runde = '', szeneZ = '';
  const ton = (f) => { if (!leise()) f(); }, spaeter = (f, ms) => timer.push(setTimeout(f, ms));
  const e = el('div', 'e-szene'), kamera = el('div', 'e-kamera'), feld = el('div', 'e-feld ruhig'), ball = bild(PFAD + 'ball.webp', 'e-ball'), hand = [bild(PFAD + 'hand-l.webp', 'e-hand l'), bild(PFAD + 'hand-l.webp', 'e-hand re')];
  const glanz = el('div', 'e-glanz'), oben = el('div', 'e-oben'), leben = el('ul', 'e-leben'), text = el('div'), urteil = el('div', 'e-urteil'), unten = el('div', 'e-unten');
  text.setAttribute('aria-live', 'polite');
  for (let i = 0; i < 14; i++) { const b = el('i', 'e-blitz'); b.style.cssText = `left:${4 + Math.random() * 92}%;top:${20 + Math.random() * 18}%;animation-delay:${-Math.random() * 3.4}s`; feld.append(b); }
  e.addEventListener('scroll', () => { e.scrollTop = 0; e.scrollLeft = 0; });
  feld.append(...hand, el('div', 'e-nacht'), ball); kamera.append(feld); oben.append(leben, text); e.append(kamera, glanz, el('div', 'e-gefahr'), oben, urteil, unten);

  const sag = (h, p) => text.replaceChildren(...[el('h2', 'e-rein', h), p ? el('p', 'e-rein', p) : null].filter(Boolean));
  /** Leben oben. mehr = vor dem Verlust zeigen, faellt = dieses Herz geht gerade verloren. */
  function malLeben(st, ich, dran, mehr = '', faellt = '') {
    halt(leben); leben.replaceChildren(...st.leben.map((x) => {
      const li = el('li', dran.includes(x.name) ? 'dran' : ''), h = el('div', 'e-herzen'), k = x.k + (x.name === mehr ? 1 : 0); li.append(el('b', '', x.team || (x.name === ich ? 'Du' : x.name)), h); li.setAttribute('aria-label', `${x.name}: ${k} Leben`);
      for (let i = 0; i < st.start; i++) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', HERZ); s.append(p); s.setAttribute('class', i >= k ? 'weg' + (x.name === faellt && i === k ? ' faellt' : '') : ''); h.append(s); }
      return li;
    }));
  }
  /** Teile, die gleich ersetzt werden, erst anhalten: Edge/Chrome 159 stürzt sonst selten ab, wenn sie mitten in der Bewegung verschwinden (Vermutung, 25.12.2026). */
  const halt = (...l) => { try { for (const x of l) x.getAnimations({ subtree: true }).forEach((a) => a.cancel()); } catch { /* alte Browser */ } };
  const kDavon = (st, n) => (st.leben.find((x) => x.name === n) || { k: 9 }).k;
  function aufstellen() {
    ball.getAnimations().forEach((a) => a.cancel()); glanz.getAnimations().forEach((a) => a.cancel()); ball.style.transform = '';
    hand.forEach((h) => { h.style.transform = ''; }); feld.className = 'e-feld ruhig'; kamera.className = 'e-kamera'; urteil.replaceChildren(); glanz.className = 'e-glanz';
  }
  function zonen(sperre) {
    for (const [name, w] of ECKEN) {
      const b = el('button', 'r-ecke'); b.type = 'button'; b.dataset.w = w; b.append(el('span', '', name)); b.style.left = w ? '50.4%' : '7.2%'; b.style.width = '42.4%'; b.addEventListener('click', () => { sfx.click(); tippen(w); });
      if (sperre) { b.disabled = true; spaeter(() => { b.disabled = false; }, sperre); } feld.append(b);
    }
  }
  function wahl(liste) { const w = el('div', 'e-wahl e-rein'); for (const [t, i] of liste) { const b = el('button', 'r-antwort', t); b.type = 'button'; b.dataset.w = i; b.addEventListener('click', () => { sfx.click(); tippen(i); }); w.append(b); } return w; }
  const uhr = (st, ms) => { const u = el('div', 'r-uhr'), i = el('i'); i.style.setProperty('--von', String(Math.min(1, st.left / ms))); i.style.animationDuration = st.left + 'ms'; u.append(i); return u; };
  const blase = (st, ich) => { const b = el('div', 'e-blase e-rein'); b.append(el('small', '', st.schuetze === ich ? 'Du sagst' : `${st.schuetze} sagt`), `„${RICHTUNG[st.sagt]}“`); return b; };

  function male(st, ich, neu, fristen) {
    const s = st.schuetze, t = st.tormann, ichS = ich && s === ich, ichT = ich && t === ich, d = (n) => (n === ich ? 'Du' : n);
    if (!neu) { if (st.step !== 'zeigen') malLeben(st, ich, [s, t]); rufe(st, ich); return; } // geht jemand, verschwindet auch seine Karte
    e.scrollTop = 0; e.scrollLeft = 0;
    timer.forEach(clearTimeout); timer = [];
    if (runde !== String(st.round)) { runde = String(st.round); gewarnt = new Set(); }
    halt(text, urteil, unten); feld.querySelectorAll('.r-ecke').forEach((x) => { halt(x); x.remove(); });
    const z = st.round + ':' + st.z, frisch = z !== szeneZ; szeneZ = z;
    if (st.step === 'zeigen') { zeigen(st, ich); return; }
    aufstellen(); malLeben(st, ich, [s, t]);
    const eng = [s, t].filter((n) => kDavon(st, n) === 1); e.classList.toggle('letztes', eng.length > 0);
    if (st.step === 'schuss') {
      ton(() => { sfx.stadion(0.5); sfx.heart(false); });
      sag(ichS ? 'Wohin schießt du?' : `${s} schießt!`, ichS ? 'Tipp geheim ins Tor. Zeig es keinem.' : eng.length === 2 ? 'Bei beiden geht es um alles!' : eng.length ? (eng[0] === ich ? 'Du hast nur noch ein Leben!' : `${eng[0]} hat nur noch ein Leben!`) : ichT ? 'Du stehst im Tor. Schau genau hin.' : `${t} steht im Tor.`);
      unten.replaceChildren(uhr(st, fristen.schuss)); if (ichS && darf) zonen(0);
      const warn = eng.find((n) => !gewarnt.has(n)); eng.forEach((n) => gewarnt.add(n));
      const los = () => { ton(() => sfx.spiel('pfiff')); buzz(60); };
      if (warn && fxOn() && frisch) {
        const w = el('div', 'e-warnung'), b = el('b', 'e-wumm'); b.append(eng.length === 2 ? 'Für beide' : warn === ich ? 'Dein' : genitiv(warn), el('br'), 'letztes Leben'); w.append(b); urteil.append(w); // beide gleichzeitig: ein Bild für beide
        ton(() => { sfx.stadion(0.04, false, 0.2); sfx.heart(true, 0.85); }); buzz([120, 380, 120, 380, 120]);
        spaeter(() => { urteil.replaceChildren(); ton(() => { sfx.heart(false); sfx.stadion(0.5); }); los(); }, 2300);
      } else if (frisch) { ton(() => sfx.whoosh()); spaeter(los, 450); }
      return;
    }
    ton(() => { sfx.stadion(0.28, false); sfx.heart(true, st.step === 'sagen' ? 0.95 : 1.1); });
    if (st.step === 'sagen') {
      sag(ichS ? `Was sagst du zu ${t}?` : ichT ? `${s} schaut dich an …` : `${s} überlegt …`, ichS ? 'Laut sagen, in die Augen schauen, dann antippen.' : ichT ? 'Gleich kommt eine Ansage. Wahrheit oder Lüge?' : 'Gleich kommt eine Ansage. Achtet auf das Gesicht.');
      unten.replaceChildren(...[ichS && darf ? wahl(ECKEN) : null, uhr(st, fristen.sagen)].filter(Boolean)); return;
    }
    ton(() => sfx.whoosh()); buzz(40);
    sag(ichT ? 'Glaubst du das?' : ichS ? `Glaubt ${t} dir?` : `Lügt ${s}?`, ichT ? 'Tipp ins Tor, wohin du springst.' : ichS ? 'Bleib ernst.' : `Ruf es ${t} zu!`);
    unten.replaceChildren(...[blase(st, ich), el('div', 'e-rufe'), !ichS && !ichT && darf ? wahl([['Lügt!', 0], ['Stimmt!', 1]]) : null, uhr(st, fristen.halten)].filter(Boolean));
    if (ichT && darf) zonen(st.sperre);
    if (st.left > 12000) spaeter(() => ton(() => sfx.heart(true, 1.5)), st.left - 9000);
    rufe(st, ich);
  }
  function rufe(st, ich) {
    const r = unten.querySelector('.e-rufe'); if (!r) return;
    for (const x of st.rufe) { const t = `${x.name === ich ? 'Du' : x.name}: ${x.w ? 'Stimmt!' : 'Lügt!'}`; let s = [...r.children].find((c) => c.dataset.wer === x.name); if (s && s.textContent === t) continue; if (!s) { s = el('span', 'e-rein'); s.dataset.wer = x.name; r.append(s); } s.textContent = t; ton(() => sfx.pop()); }
  }

  function zeigen(st, ich) {
    const r = st.result, s = st.schuetze, W = feld.clientWidth, H = feld.clientHeight, verl = r.verlierer, d = (n) => (n === ich ? 'Du' : n), ich2 = (n) => n === ich;
    aufstellen(); text.replaceChildren(); unten.replaceChildren(); malLeben(st, ich, [s, st.tormann], verl); feld.classList.remove('ruhig');
    const vor = `translate(0, ${-0.25 * H}px) scale(0.78) rotate(260deg)`, zx = (ORT[r.ecke] - 50) / 100 * W, zy = -0.295 * H, ziel = `translate(${zx}px, ${zy}px) scale(0.62) rotate(420deg)`;
    const springen = () => { const m = ORT[r.haelt] / 25 - 2, hx = (ORT[r.haelt] - 50) / 100 * W * 0.9, n = 0.045 * W; hand[0].style.transform = `translate(${hx + n}px, ${-0.02 * H}px) rotate(${m * 22}deg)`; hand[1].style.transform = `translate(${-(hx - n)}px, ${-0.02 * H}px) rotate(${-m * 22}deg)`; };
    const urteilen = () => { const b = el('b', 'e-wumm' + (r.tor ? '' : ' lang'), r.tor ? 'Tor!' : 'Gehalten!'); urteil.replaceChildren(b); };
    const log = r.sagt !== r.ecke, stempel = () => urteil.append(el('span', 'e-stempel e-wumm' + (log ? '' : ' ja'), `${d(s)} ${ich2(s) ? (log ? 'hast gelogen!' : 'warst ehrlich!') : log ? 'hat gelogen!' : 'war ehrlich!'}`));
    const verloren = (faellt) => { malLeben(st, ich, [verl], '', faellt ? verl : ''); const x = el('div', 'e-satz e-rein'); x.append(el('b', '', `${r.team || d(verl)} ${!r.team && ich2(verl) ? 'verlierst' : 'verliert'} ${r.rest ? 'ein' : 'das letzte'} Leben${r.rest ? '' : '!'}`)); if (r.rest === 1) x.append('Nur noch eins übrig!'); else if (!r.rest && !r.team) x.append('Raus!'); unten.replaceChildren(x); };
    if (!fxOn()) { ball.style.transform = ziel; springen(); urteilen(); stempel(); verloren(false); return; }
    kamera.className = 'e-kamera nah'; ton(() => { sfx.stadion(0.05, false, 0.4); sfx.spiel('anlauf'); });
    spaeter(() => ton(() => sfx.heart(false)), ELFER.schuss - 420); // kurz ganz still
    spaeter(() => {
      ton(() => { sfx.spiel('schuss'); sfx.heart(true, 1.5); }); buzz(70); feld.classList.add('dunkel');
      ball.animate([{ transform: 'none', easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)' }, { transform: `translate(0, ${-0.21 * H}px) scale(0.86) rotate(200deg)`, offset: 0.2, easing: 'linear' }, { transform: vor }], { duration: ELFER.licht - ELFER.schuss, fill: 'forwards' });
    }, ELFER.schuss);
    spaeter(() => ton(() => sfx.heart(false)), ELFER.licht - 250);
    // Licht, Ball und Sprung im selben Moment: vorher verrät nichts das Ergebnis
    spaeter(() => { feld.classList.remove('dunkel'); ball.animate([{ transform: vor }, { transform: ziel }], { duration: 190, easing: 'cubic-bezier(0.3, 0.2, 0.6, 1)', fill: 'forwards' }); springen(); }, ELFER.licht);
    spaeter(() => {
      glanz.className = 'e-glanz ' + (r.tor ? 'tor' : 'halt'); glanz.style.setProperty('--gx', 50 + (ORT[r.ecke] - 50) * 1.1 + '%'); glanz.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: 1500 });
      kamera.className = 'e-kamera weit'; buzz(r.tor ? [60, 40, 180] : 240); urteilen();
      if (r.tor) { ton(() => { sfx.spiel('netz'); sfx.spiel('jubel'); sfx.stadion(0.6); nebel(1); }); confetti({ count: 50, x: 0.1, y: 0.45, power: 0.8 }); confetti({ count: 50, x: 0.9, y: 0.45, power: 0.8 }); ball.animate([{ transform: ziel }, { transform: `translate(${zx * 0.98}px, ${-0.185 * H}px) scale(0.6) rotate(470deg)`, easing: 'ease-out' }], { duration: 700, easing: 'cubic-bezier(0.5, 0, 1, 0.6)', fill: 'forwards' }); }
      else ton(() => { sfx.spiel('fang'); sfx.spiel('raunen'); sfx.stadion(0.45); });
    }, ELFER.wort);
    spaeter(() => { stempel(); buzz(90); ton(() => sfx.spiel(log ? 'stempel' : 'ehrlich')); }, ELFER.luege);
    spaeter(() => { verloren(true); if (ich2(verl)) buzz([200, 90, 300]); ton(() => { sfx.spiel('verlust'); if (r.rest === 1) sfx.spiel('ooh', { delay: 0.3, vol: 0.7 }); }); }, ELFER.leben);
  }
  function ende(st, ich) {
    const r = st.result, v = r.letzte[0], weg = !v && r.sieger.length, b = el('div', 'e-ende');
    b.append(bild(`bilder/eins/${r.sieger.length === 1 ? 'podium' : 'gleichstand'}.webp`, ''), el('h2', 'e-wumm', r.sieger.length !== 1 ? 'Unentschieden!' : r.sieger[0] === ich ? 'Du gewinnst!' : `${r.sieger[0]} gewinnt!`));
    // Plätze 1, 2, 3 und so weiter (Samet, 26.12.2026). Wer zuerst raus war, ist Letzter und kriegt die Strafe.
    const ol = el('ol', 'e-plaetze' + (r.table.length > 5 ? ' viel' : '')); r.table.forEach((x, i) => { const li = el('li', x.name === v ? 'letzter' : i ? '' : 'erster'); li.append(el('em', '', `${i + 1}.`), el('b', '', x.name === ich ? 'Du' : x.name), el('span', '', x.name === v ? 'Strafe' : '')); ol.append(li); });
    b.append(ol, el('p', '', v ? r.strafe : weg ? 'Der Verlierer ist weg. Keine Strafe.' : 'Keiner hat ein Leben mehr als die anderen.')); buzz(v === ich ? [200, 80, 300, 80, 500] : 90);
    ton(() => { sfx.heart(false); sfx.stadion(0); sfx.spiel('strafe'); sfx.spiel('buh', { delay: 0.6 }); });
    return b;
  }
  /** Vor dem Entfernen der Bühne alle Animationen beenden: Sonst stürzt Edge/Chrome 159 beim Wechsel zur Strafe ab (gefunden 25.12.2026). */
  const raeumen = () => { try { e.getAnimations({ subtree: true }).forEach((a) => a.cancel()); } catch { /* alte Browser */ } };
  return { e, male, ende, raeumen, aus() { timer.forEach(clearTimeout); timer = []; sfx.stadion(0); sfx.heart(false); szeneZ = ''; raeumen(); } };
}
