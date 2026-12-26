// Zählt, was passiert, nie wer es war: keine Namen, keine Fotos, keine Stimmen, keine eigenen Texte, keine Kennung, kein Cookie (Samet, 26.12.2026).
// Eigenes Handy ausnehmen: einmal grimazo.com/?ich öffnen. Wieder mitzählen: grimazo.com/?ich=0
const ZIEL = 'https://zahlen.grimazo.com/z'; // Adresse der Gegenstelle. Leer = es wird nichts gezählt und nichts gesendet.
const KEY = 'grimazo-nichtzaehlen', q = new URLSearchParams(location.search), daheim = /^(localhost|127\.|\[::1\]|192\.168\.|10\.)/.test(location.hostname) || location.protocol === 'file:';
let aus = !ZIEL || !!window.DATEN || daheim || navigator.globalPrivacyControl === true || navigator.webdriver === true;
try { if (q.has('ich')) { if (q.get('ich') === '0') localStorage.removeItem(KEY); else localStorage.setItem(KEY, '1'); alert(q.get('ich') === '0' ? 'Dieses Gerät zählt wieder mit.' : 'Dieses Gerät zählt ab jetzt nicht mehr mit.'); } if (localStorage.getItem(KEY)) aus = true; } catch { /* dann zählt es eben mit */ }

let korb = [], uhr = 0;
const TEST = typeof window !== 'undefined' && window.__zaehlerTest; // Prüfung: sammelt nur in einer Liste
/** was, a, b: kurze Wörter aus der App selbst, nie etwas Eingetipptes. */
export function zaehl(was, a = '', b = '') {
  if (TEST) { TEST.push([was, String(a), String(b)]); return; } if (aus) return;
  korb.push([was, String(a).slice(0, 140), String(b).slice(0, 40)]); if (korb.length >= 30) raus(); else if (!uhr) uhr = setTimeout(raus, 2500);
}
function raus() {
  clearTimeout(uhr); uhr = 0; if (!korb.length) return; const t = JSON.stringify(korb); korb = [];
  try { if (navigator.sendBeacon && navigator.sendBeacon(ZIEL, t)) return; } catch { /* anders versuchen */ }
  fetch(ZIEL, { method: 'POST', body: t, keepalive: true, mode: 'no-cors', credentials: 'omit' }).catch(() => {});
}
addEventListener('pagehide', raus); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') raus(); });

const QUELLEN = [['QR-Code', /^qr$/], ['Herausforderung', /^duell$/], ['Link von Freunden', /^link$/], ['Spielseite', /^seite$/], ['tiktok', /tiktok/], ['instagram', /instagram/], ['youtube', /youtu/], ['google', /google\./], ['whatsapp', /whatsapp|wa\.me/], ['snapchat', /snapchat/], ['chatgpt', /chatgpt|openai/], ['andere Suche', /bing|duckduckgo|ecosia|yahoo/], ['facebook', /facebook|fb\./], ['reddit', /reddit/]];
/** Woher jemand kommt: ein eigener Link (?von=tiktok) zuerst, dann App oder Seite davor. Die genaue Adresse wird nie gesendet. */
export function herkunft(von, ref, ua) {
  const s = [von || '', (() => { try { return new URL(ref).hostname; } catch { return ''; } })()], app = /musical_ly|bytedance|tiktok/i.test(ua) ? 'tiktok' : /instagram/i.test(ua) ? 'instagram' : /snapchat/i.test(ua) ? 'snapchat' : '';
  for (const x of [s[0], app, s[1]]) { const l = x.toLowerCase(); if (!l) continue; if (/^(www\.)?grimazo\.com$/.test(l)) return 'intern'; const f = QUELLEN.find(([, r]) => r.test(l)); if (f) return f[0]; if (x !== s[0]) return 'andere Seite'; }
  return 'direkt';
}
export const geraet = (ua, tipp = 0) => (/iphone|ipod/i.test(ua) ? 'iPhone' : /ipad/i.test(ua) || (/macintosh/i.test(ua) && tipp > 1) ? 'iPad' : /android/i.test(ua) ? (/mobile/i.test(ua) ? 'Android' : 'Android-Tablet') : 'Laptop');
export function besuch() { const v = herkunft(q.get('von'), document.referrer, navigator.userAgent); if (v !== 'intern') zaehl('besuch', v, geraet(navigator.userAgent, navigator.maxTouchPoints)); }

const dauer = (ms) => { const m = ms / 60000; return m < 1 ? 'unter 1' : m < 3 ? '1 bis 3' : m < 6 ? '3 bis 6' : m < 11 ? '6 bis 11' : m < 21 ? '11 bis 21' : 'über 21'; };
let jetzt = null, letzte = null, nr = 0, zuletzt = '', anfang = 0, stufe = 0;
const abend = () => { const m = (Date.now() - anfang) / 60000; for (const x of [10, 30, 60, 120]) if (m >= x && stufe < x) { stufe = x; zaehl('abend', x); } };
/** Ein Spiel beginnt. o: { spiel, modus: 'ein' | 'mehr', art, leute, themen } */
export function begonnen(o) {
  if (jetzt) vorbei(false); letzte = o; const da = Date.now(); if (!anfang) anfang = da; nr++; jetzt = { spiel: o.spiel, seit: da };
  zaehl('start', o.spiel, o.modus); zaehl('leute', Math.min(20, o.leute)); zaehl('spielnr', Math.min(10, nr)); if (o.art) zaehl('art', o.spiel, o.art); if (zuletzt === o.spiel) zaehl('nochmal', o.spiel);
  const t = o.themen || []; if (t.length && t.length < 7) for (const x of t) zaehl('thema', o.spiel, x); else if (t.length) zaehl('thema', o.spiel, 'gemischt'); zuletzt = o.spiel; abend();
}
/** Zu Ende gespielt (true) oder vorher weggegangen (false). Doppelte Aufrufe zählen nur einmal. */
export function vorbei(fertig) { if (!jetzt) return; zaehl(fertig ? 'fertig' : 'abbruch', jetzt.spiel, dauer(Date.now() - jetzt.seit)); jetzt = null; abend(); }

/** „Nochmal“ mit denselben Einstellungen. */
export const wieder = () => { if (letzte) begonnen(letzte); };

let raumVor = '';
/** Raum mit mehreren Handys: beobachtet nur den Stand auf dem Gastgeber-Handy und merkt, wann ein Spiel beginnt und endet. */
export function raumStand(room) {
  const p = room.phase, warten = ['lobby', 'regeln'].includes(p), aus = ['final', 'rueckblick'].includes(p) || [room.runde, room.vorsatz].some((x) => x && x.step === 'ende' && p !== 'lobby');
  const lage = warten ? 'warten' : aus ? 'aus' : 'spielt'; if (lage === raumVor) return; const vor = raumVor; raumVor = lage;
  if (lage === 'spielt') begonnen({ spiel: room.mode, modus: 'mehr', leute: room.players.length }); else if (lage === 'aus') vorbei(true); else if (vor === 'spielt') vorbei(room.mode === 'falsch' && !!room.falsch && room.falsch.step === 'ende');
}

let fehlerZahl = 0; const gemeldet = new Set();
/** Fehlertext ohne alles in Anführungszeichen, damit nie ein Name mitgeht. */
export const fehlerText = (m) => String(m || 'unbekannt').replace(/(["'„“”‚‘’`]).*?(["'„“”‚‘’`]|$)/g, '…').replace(/https?:\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 110);
const fehler = (m, f, z) => { const t = `${fehlerText(m)} (${String(f || '').split('?')[0].split('/').pop().slice(0, 24)}:${z || 0})`; if (gemeldet.has(t) || fehlerZahl > 4) return; gemeldet.add(t); fehlerZahl++; zaehl('fehler', t, geraet(navigator.userAgent, navigator.maxTouchPoints)); };
addEventListener('error', (e) => { if (e.message) fehler(e.message, e.filename, e.lineno); }); addEventListener('unhandledrejection', (e) => fehler(e.reason && e.reason.message, 'versprechen', 0));
