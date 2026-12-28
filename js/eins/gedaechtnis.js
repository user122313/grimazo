// Was sich dieses Handy merkt (Samet, 26.12.2026: „sodass Kunden wiederkommen und Mehrwert haben“): der Abend, die Bilanz, geschaffte Strafen, gesehene Karten, Einstellungen.
// Alles bleibt auf diesem Handy, nichts davon wird gesendet. Löschen geht in der App unter „Euer Abend“.
import { zieher, kurz } from './regeln.js?v=45d5733b';
const K = { runde: 'grimazo-verlauf', karten: 'grimazo-gesehen', wahl: 'grimazo-wahl' }, PAUSE = 8 * 3600e3, MAX_ABENDE = 12;
const lies = (k) => { try { const d = JSON.parse(localStorage.getItem(k) || '{}'); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; } catch { return {}; } };
const schreib = (k, d) => { try { localStorage.setItem(k, JSON.stringify(d)); } catch { /* dann gilt es nur jetzt */ } };

/** Wie zieher(), aber über Abende hinweg: Eine Karte kommt erst wieder, wenn alle anderen dran waren. */
export function merkZieher(name, art) { return zieher({ lies: () => { const l = lies(K.karten)[name]; return Array.isArray(l) ? l : []; }, schreib: (l) => { const d = lies(K.karten); d[name] = l; schreib(K.karten, d); } }, art); }

/** Überrasch uns (getestet): zuerst Spiele, die ihr noch nie hattet, dann die, die an diesem Abend noch nicht dran waren, sonst alle außer dem letzten. */
export function vorschlag(ids, gespielt, heute) {
  const nie = ids.filter((x) => !gespielt[x]); if (nie.length) return nie;
  const offen = ids.filter((x) => !heute.includes(x)), ohne = ids.filter((x) => x !== heute[heute.length - 1]); return offen.length ? offen : ohne.length ? ohne : ids;
}

// ---------- Verlauf ----------
const leer = () => ({ abende: [], ewig: {}, gespielt: {}, strafen: [] });
/** Nur echte Namen zählen: „Spieler 1“ und Teams sind jedes Mal andere Leute. */
export const echterName = (n) => !/^(Spieler\s\d+|Team (Rot|Blau))$/.test(n);
/** Reine Rechnung (getestet): ein fertiges Spiel eintragen. e: { spiel, strafen: { Name: n }, sieger: [Name] } */
export function eintragen(V, e, jetzt) {
  const v = { ...leer(), ...V }; let a = v.abende[v.abende.length - 1]; if (!a || jetzt - a.bis > PAUSE || jetzt < a.von - PAUSE) { a = { von: jetzt, bis: jetzt, spiele: [], leute: {} }; v.abende.push(a); }
  a.bis = Math.max(a.bis, jetzt); a.spiele.push(e.spiel); v.gespielt[e.spiel] = (v.gespielt[e.spiel] || 0) + 1;
  for (const ziel of [a.leute, v.ewig]) { for (const [n, s] of Object.entries(e.strafen)) if (echterName(n)) { ziel[n] = ziel[n] || { s: 0, g: 0 }; ziel[n].s += s; } for (const n of e.sieger) if (echterName(n)) { ziel[n] = ziel[n] || { s: 0, g: 0 }; ziel[n].g++; } }
  v.abende = v.abende.slice(-MAX_ABENDE); return v;
}
/** Wer am meisten kassiert hat, zuerst. Bei Gleichstand der mit weniger Siegen. */
export const tabelle = (leute) => Object.entries(leute).map(([n, x]) => ({ n, s: x.s, g: x.g })).sort((a, b) => b.s - a.s || a.g - b.g);
/** Wer am wenigsten kassiert hat. */
export function gluecklich(leute) { const l = tabelle(leute), m = l.length ? l[l.length - 1].s : 0; return l.filter((x) => x.s === m); }
/** Die mit den meisten Strafen. Niemand, wenn alle gleich viele haben. */
export function kassierer(leute) { const l = tabelle(leute); return l.length > 1 && l[0].s > l[l.length - 1].s ? l.filter((x) => x.s === l[0].s) : []; }
export function verlauf() { const v = { ...leer(), ...lies(K.runde) }; for (const k of ['abende', 'strafen']) if (!Array.isArray(v[k])) v[k] = []; for (const k of ['ewig', 'gespielt']) if (!v[k] || typeof v[k] !== 'object') v[k] = {}; v.abende = v.abende.filter((a) => a && Array.isArray(a.spiele) && a.leute); return v; }
export const merkSpiel = (e) => schreib(K.runde, eintragen(verlauf(), e, Date.now()));
/** Der letzte Abend. heute: läuft er noch? */
export function letzterAbend() { const v = verlauf(), a = v.abende[v.abende.length - 1]; return a ? { ...a, heute: Date.now() - a.bis < PAUSE } : null; }
/** Eine Strafe ist geschafft. Nur Strafen aus der App, nie eigene Texte. */
export function merkStrafe(titel) { const v = verlauf(); if (!v.strafen.includes(titel)) { v.strafen.push(titel); schreib(K.runde, v); } }
/** Alles weg: Verlauf, Sammlung, Einstellungen, Namen und eigene Strafen. Danach neu laden, sonst schreiben die Zieher ihre Karten zurück. */
export function vergiss() { try { for (const k of [...Object.values(K), 'grimazo-runde', 'grimazo-strafen', 'grimazo-koepfe']) localStorage.removeItem(k); } catch { /* nichts da */ } }

// ---------- Frage des Tages ----------
export const tagText = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Für alle am selben Tag dieselbe Frage. Bis alle dran waren, kommt keine doppelt. */
export function tagesfrage(SCHAETZEN, tag = tagText()) {
  const l = Object.values(SCHAETZEN).flatMap((x) => x.l).map((x) => [kurz('tag' + x[1]), x]).sort((a, b) => (a[0] < b[0] ? -1 : 1)), [j, m, d] = tag.split('-').map(Number);
  return l[Math.floor(Date.UTC(j, m - 1, d) / 864e5) % l.length][1];
}
export const tagAntwort = () => { const t = verlauf().tag; return t && t.t === tagText() && Number.isFinite(t.z) ? t.z : null; };
/** t: der Tag, an dem die Frage aufging. Wer um Mitternacht tippt, bekommt danach noch die neue. */
export const merkTag = (z, t = tagText()) => schreib(K.runde, { ...verlauf(), tag: { t, z } });

// ---------- Einstellungen je Spiel ----------
export const merkWahl = (id, w) => { const d = lies(K.wahl); d[id] = { art: w.art, runden: w.runden, extra: w.extra, fest: !!w.fest, themen: Object.fromEntries(Object.entries(w.themen).map(([k, s]) => [k, [...s]])) }; schreib(K.wahl, d); };
/** Nur was es noch gibt, sonst der normale Start. */
export function gemerkteWahl(s) {
  const w = { art: s.arten ? s.arten[0][0] : '', runden: s.runden ? s.runden[1] : 0, extra: s.extra ? s.extra[2] : 0, themen: {} }, d = lies(K.wahl)[s.id]; if (!d) return w;
  if (s.arten && s.arten.some((a) => a[0] === d.art)) w.art = d.art; if (d.fest && s.runden && s.runden.includes(d.runden)) { w.runden = d.runden; w.fest = true; } if (s.extra && s.extra[1].some((x) => x[0] === d.extra)) w.extra = d.extra;
  for (const [k, l] of Object.entries(d.themen || {})) { const da = k.split(','), x = Array.isArray(l) ? l.filter((y) => da.includes(y)) : []; if (x.length) w.themen[k] = new Set(x); } return w;
}

// ---------- Startbildschirm ----------
let angebot = null; if (typeof addEventListener === 'function') addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); angebot = e; });
/** Erst nach zwei fertigen Spielen, nur einmal wegklicken, nie in TikTok, Instagram und Co. (dort geht es nicht). */
export function dazulegen() {
  const v = verlauf(), ua = navigator.userAgent, app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; if (app || v.keinSymbol || window.DATEN || Object.values(v.gespielt).reduce((a, b) => a + b, 0) < 2) return null;
  if (angebot) return { knopf: 'Auf den Startbildschirm', los: () => { const a = angebot; angebot = null; if (a) a.prompt(); } }; return /iphone|ipad/i.test(ua) && !/instagram|tiktok|musical_ly|bytedance|snapchat|fban|fbav/i.test(ua) ? { satz: 'Im Browser auf „Teilen“, dann „Zum Home-Bildschirm“. Ab dann bleibt dort gespeichert, was ihr spielt.' } : null;
}
export const keinSymbol = () => schreib(K.runde, { ...verlauf(), keinSymbol: true });
