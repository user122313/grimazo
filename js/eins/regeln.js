// Reine Regeln für den Modus mit einem Handy, ohne Bildschirm. Getestet in tests/eins.test.mjs.
export const misch = (l, rng = Math.random) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
export const und = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1]);

/** Zieht aus mehreren Themen, ohne dass etwas doppelt kommt. Erst das Thema auslosen, sonst käme fast nur das größte.
 *  merk: { lies, schreib } hält die gezogenen Karten über den Abend hinaus fest. Waren alle dran, wird die ältere Hälfte wieder frei. lieb: diese Karten kommen dreimal so oft.
 *  Abwechslung (Samet, 27.12.2026: „eine Intelligenz im Spiel, sodass es schon weiß, welche Fragen drangekommen sind“): nie zweimal hintereinander dasselbe Thema, und mit art(karte) auch nicht dieselbe Sorte (zwei Jahreszahlen, zweimal Meter), solange es etwas anderes gibt.
 *  zieh.merke(karte): kam woanders schon dran. zieh.neu(k, liste): so viele waren noch nie dran. */
export function zieher(merk, art) {
  const weg = new Set(merk ? merk.lies() : []), id = (k, i, x) => (merk ? kurz(JSON.stringify(x)) : `${k}:${i}`); let vorher = null;
  const zieh = (themen, rng = Math.random, lieb = []) => { // themen: { key: [Karten] }
    const da = Object.entries(themen).map(([k, l]) => [k, l.map((x, i) => [i, id(k, i, x)])]), offen = () => da.map(([k, l]) => [k, l.filter((x) => !weg.has(x[1]))]).filter(([, l]) => l.length); let frei = offen();
    if (!frei.length) { const alle = new Set(da.flatMap(([, l]) => l.map((x) => x[1]))), alt = [...weg].filter((x) => alle.has(x)); for (const x of alt.slice(0, Math.ceil(alt.length / 2))) weg.delete(x); frei = offen(); }
    if (vorher && frei.length > 2) frei = frei.filter(([k]) => k !== vorher.k);
    if (vorher && art) { const g = frei.map(([k, l]) => [k, l.filter(([i]) => art(themen[k][i]) !== vorher.a)]).filter(([, l]) => l.length); if (g.length) frei = g; }
    const [k, l0] = frei[Math.floor(rng() * frei.length)], beste = l0.filter(([i]) => lieb.includes(themen[k][i])), l = [...l0, ...beste, ...beste], [i, n] = l[Math.floor(rng() * l.length)];
    weg.add(n); vorher = { k, a: art && art(themen[k][i]) }; if (merk) merk.schreib([...weg]); return { thema: k, karte: themen[k][i] };
  };
  zieh.merke = (karte) => { const n = id('', 0, karte); weg.delete(n); weg.add(n); if (merk) merk.schreib([...weg]); };
  zieh.neu = (k, l) => l.filter((x, i) => !weg.has(id(k, i, x))).length;
  return zieh;
}
/** Schätzen: z = [{ n: Name, zahl }]. Alle gleich weit weg heißt: keiner verliert. */
export function abstand(z, richtig, wieViele = 1) { // wieViele 2: auch der Vorletzte verliert, außer er ist gleichzeitig der Beste
  const liste = z.map((x) => ({ ...x, d: Math.abs(x.zahl - richtig) })).sort((a, b) => a.d - b.d), min = liste[0].d, max = liste[liste.length - 1].d, ab = liste[liste.length - wieViele].d, grenze = ab > min ? ab : max;
  return { liste, verl: max === min ? [] : liste.filter((x) => x.d >= grenze).map((x) => x.n), best: liste.filter((x) => x.d === min).map((x) => x.n), genau: liste.filter((x) => x.d === 0).map((x) => x.n) };
}
/** Zufallszahl zum Durchrattern: jede Größe von 0 bis zu Milliarden gleich oft. Bei Jahren irgendeins von 1 bis 2999. */
export function wild(jahr, zufall = Math.random) { if (jahr) return 1 + Math.floor(zufall() * 2999); const g = Math.floor(zufall() * 11); return g ? Math.floor(10 ** (g - 1) * (1 + zufall() * 9)) : 0; }
/** Völlig daneben: mindestens fünfmal zu viel oder zu wenig, bei Jahren ab 100 Jahren. Sonst ''. */
export function abgespaced(zahl, richtig, jahr) {
  if (jahr) return Math.abs(zahl - richtig) >= 100 ? `${Math.abs(zahl - richtig).toLocaleString('de-AT').replace(/\u00a0|\u202f/g, '.')} Jahre daneben` : '';
  if (zahl === 0) return 'Null. Einfach null.';
  const viel = zahl > richtig, m = Math.floor(viel ? zahl / richtig : richtig / zahl); return m >= 5 ? `${m.toLocaleString('de-AT').replace(/\u00a0|\u202f/g, '.')}-mal ${viel ? 'so viel' : 'zu wenig'}` : '';
}
/** Geheime Stimmen { wer: was } → sortierte Gruppen [{ was, wer: [] }], größte zuerst. */
export function gruppen(stimmen) {
  const g = new Map(); for (const [wer, was] of Object.entries(stimmen)) g.set(was, [...(g.get(was) || []), wer]);
  return [...g].map(([was, wer]) => ({ was, wer })).sort((a, b) => b.wer.length - a.wer.length);
}
/** Wer die meisten Stimmen hat. Haben alle Genannten gleich viele und sind es mehr als zwei, trifft es keinen. */
export function getroffen(stimmen) { const g = gruppen(stimmen), top = g.filter((x) => x.wer.length === g[0].wer.length); return top.length > 2 ? [] : top.map((x) => x.was); }
/** Entweder-oder: wer in der kleineren Gruppe ist. Einig oder gleich viele: keiner. */
export function minderheit(stimmen) { const g = gruppen(stimmen); return g.length === 2 && g[0].wer.length !== g[1].wer.length ? g[1].wer : []; }
/** Denken wir gleich? Einen Punkt gibt es in der größten Gruppe, wenn sie mindestens zu zweit ist. */
export function gleiche(stimmen) { const g = gruppen(stimmen), m = g[0].wer.length; return m < 2 ? [] : g.filter((x) => x.wer.length === m).flatMap((x) => x.wer); }
/** Elfmeter: Jeder schießt und hält gleich oft, der Tormann wandert. z zählt ab 1. */
export function paarung(l, z) { const i = (z - 1) % l.length, d = 1 + (Math.floor((z - 1) / l.length) % (l.length - 1)); return [l[i], l[(i + d) % l.length]]; }
/** Elfmeter mit Ausscheiden: Wer schießt und wer hält als Nächstes? lebende: noch dabei, in Sitzreihenfolge. zaehler merkt sich, wer wie oft dran war, und wird hier weitergezählt. */
export const zaehlerNeu = () => ({ s: {}, t: {}, p: {} });
export function duellPaar(lebende, zaehler) {
  const { s, t, p } = zaehler, k = lebende.length, wie = (o, x) => o[x] || 0, sorte = (l, ...f) => l.map((x) => ({ x, w: f.map((g) => g(x)) })).sort((a, b) => { const i = a.w.findIndex((v, j) => v !== b.w[j]); return i < 0 ? 0 : a.w[i] - b.w[i]; })[0].x;
  const S = sorte(lebende, (x) => wie(s, x), (x) => wie(s, x) + wie(t, x)), ab = lebende.indexOf(S), T = sorte(lebende.filter((x) => x !== S), (x) => wie(t, x), (x) => wie(p, S + '>' + x), (x) => (lebende.indexOf(x) - ab + k) % k);
  s[S] = wie(s, S) + 1; t[T] = wie(t, T) + 1; p[S + '>' + T] = wie(p, S + '>' + T) + 1; return [S, T];
}
/** Alle spielen bis zum Sieger weiter. Bei vielen Leuten weniger Leben, sonst dauert es ewig: zusammen höchstens Leute mal Leben minus eins Elfmeter. */
export const elferLeben = (n) => (n <= 3 ? 3 : n <= 5 ? 2 : 1);
/** Teams: abwechselnd schießt jedes Team, in jedem Team kommt jeder dran. */
export function teamPaarung(a, b, z) { const r = Math.floor((z - 1) / 2), [s, t] = z % 2 ? [a, b] : [b, a]; return [s[r % s.length], t[(r + (z % 2)) % t.length]]; }
/** Schluss: wer am schlechtesten steht. viel = viele Punkte sind schlecht. Alle gleich: keiner. */
export function letzte(punkte, viel) { const w = Object.values(punkte), s = viel ? Math.max(...w) : Math.min(...w), g = viel ? Math.min(...w) : Math.max(...w); return s === g ? [] : Object.keys(punkte).filter((n) => punkte[n] === s); }
export function erste(punkte, viel) { const w = Object.values(punkte), g = viel ? Math.min(...w) : Math.max(...w); return Object.keys(punkte).filter((n) => punkte[n] === g); }
/** In der letzten Runde keine Strafe, die eine nächste Runde braucht. */
export const brauchtRunde = (text) => /Runde lang|Runden|nächsten? (Runde|Strafe|Auflösung)|nächste Runde|der Nächste verliert/.test(text);
/** Gestoppt in Millisekunden → Sekunden auf zwei Stellen, wie es am Bildschirm steht. So stimmen Anzeige und Rangliste überein. */
export const sekunden = (ms) => Math.round(ms / 10) / 100;
/** Reine Rechnung (getestet in eins.test.mjs): Stille vorne und hinten weg, gleich laut. null = da war nichts. */
export function zuschneiden(x, rate) {
  const f = Math.max(1, Math.round(rate * 0.02)), l = []; for (let i = 0; i + f <= x.length; i += f) { let s = 0; for (let k = i; k < i + f; k++) s += x[k] * x[k]; l.push(Math.sqrt(s / f)); }
  const max = Math.max(0, ...l); if (max < 0.006) return null; const laut = l.map((v) => v > max * 0.1), a = laut.indexOf(true), b = laut.lastIndexOf(true); if (b - a < 6) return null; // unter 0,12 s: nur ein Knacksen
  const von = Math.max(0, a * f - Math.round(rate * 0.06)), bis = Math.min(x.length, (b + 1) * f + Math.round(rate * 0.1)), o = x.slice(von, bis); let sp = 0; for (const v of o) sp = Math.max(sp, Math.abs(v));
  const g = Math.min(12, 0.9 / sp, 0.2 / (max * 0.7)), r = Math.min(Math.round(rate * 0.012), o.length >> 1); for (let i = 0; i < o.length; i++) o[i] *= g * Math.min(1, i / r, (o.length - 1 - i) / r); return o;
}
/** Fertige Sätze der App-Stimme: Dateiname aus dem Text. */
export const kurzname = (t) => t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** Kurzes Kürzel für einen Text, damit eine Frage in einen Link passt (FNV-1a). */
export const kurz = (t) => { let h = 0x811c9dc5; for (const b of new TextEncoder().encode(t)) h = Math.imul(h ^ b, 0x01000193) >>> 0; return h.toString(36); };
/** Zahl im Link und auf der Seite: 12, 1.500 oder 0,5 */
export const daneben = (n) => n.toLocaleString('de-AT', { maximumFractionDigits: 2 }).replace(/\u00a0|\u202f/g, '.');
/** Liest eine Herausforderung aus der Adresse. Nur eine bekannte Frage und eine echte Zahl gelten, sonst null. */
export function leseDuell(suche, SCHAETZEN) {
  const q = new URLSearchParams(suche), f = q.get('f') || '', d = q.get('d') || ''; if (!/^[a-z0-9]{1,8}$/.test(f) || !/^\d{1,12}(\.\d{1,2})?$/.test(d)) return null;
  const karte = Object.values(SCHAETZEN).flatMap((x) => x.l).find((x) => kurz(x[1]) === f); return karte ? { karte, d: Number(d) } : null;
}
