// Reine Regeln für den Modus mit einem Handy, ohne Bildschirm. Getestet in tests/eins.test.mjs.
export const misch = (l, rng = Math.random) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
export const und = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1]);

/** Zieht aus mehreren Themen, ohne dass etwas doppelt kommt. Erst das Thema auslosen, sonst käme fast nur das größte. */
export function zieher() {
  const weg = {};
  return (themen, rng = Math.random) => { // themen: { key: [Karten] }
    let frei = Object.entries(themen).map(([k, l]) => [k, l.map((_, i) => i).filter((i) => !(weg[k] || []).includes(i))]).filter(([, l]) => l.length);
    if (!frei.length) { for (const k in themen) weg[k] = []; frei = Object.entries(themen).map(([k, l]) => [k, l.map((_, i) => i)]).filter(([, l]) => l.length); }
    const [k, l] = frei[Math.floor(rng() * frei.length)], i = l[Math.floor(rng() * l.length)];
    (weg[k] = weg[k] || []).push(i); return { thema: k, karte: themen[k][i] };
  };
}
/** Schätzen: z = [{ n: Name, zahl }]. Alle gleich weit weg heißt: keiner verliert. */
export function abstand(z, richtig) {
  const liste = z.map((x) => ({ ...x, d: Math.abs(x.zahl - richtig) })).sort((a, b) => a.d - b.d), min = liste[0].d, max = liste[liste.length - 1].d;
  return { liste, verl: max === min ? [] : liste.filter((x) => x.d === max).map((x) => x.n), best: liste.filter((x) => x.d === min).map((x) => x.n), genau: liste.filter((x) => x.d === 0).map((x) => x.n) };
}
/** Zufallszahl zum Durchrattern: jede Größe von 0 bis zu Milliarden gleich oft. Bei Jahren irgendeins von 1 bis 2999. */
export function wild(jahr, zufall = Math.random) { if (jahr) return 1 + Math.floor(zufall() * 2999); const g = Math.floor(zufall() * 11); return g ? Math.floor(10 ** (g - 1) * (1 + zufall() * 9)) : 0; }
/** Völlig daneben: mindestens fünfmal zu viel oder zu wenig, bei Jahren ab 100 Jahren. Sonst ''. */
export function abgespaced(zahl, richtig, jahr) {
  if (jahr) return Math.abs(zahl - richtig) >= 100 ? `${Math.abs(zahl - richtig).toLocaleString('de-AT').replace(/\u00a0|\u202f/g, '.')} Jahre daneben` : '';
  if (zahl === 0) return 'Null. Einfach null.';
  const viel = zahl > richtig, m = Math.floor(viel ? zahl / richtig : richtig / zahl); return m >= 5 ? `${m.toLocaleString('de-AT').replace(/\u00a0|\u202f/g, '.')}-mal zu ${viel ? 'viel' : 'wenig'}` : '';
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
/** Teams: abwechselnd schießt jedes Team, in jedem Team kommt jeder dran. */
export function teamPaarung(a, b, z) { const r = Math.floor((z - 1) / 2), [s, t] = z % 2 ? [a, b] : [b, a]; return [s[r % s.length], t[(r + (z % 2)) % t.length]]; }
/** Schluss: wer am schlechtesten steht. viel = viele Punkte sind schlecht. Alle gleich: keiner. */
export function letzte(punkte, viel) { const w = Object.values(punkte), s = viel ? Math.max(...w) : Math.min(...w), g = viel ? Math.min(...w) : Math.max(...w); return s === g ? [] : Object.keys(punkte).filter((n) => punkte[n] === s); }
export function erste(punkte, viel) { const w = Object.values(punkte), g = viel ? Math.min(...w) : Math.max(...w); return Object.keys(punkte).filter((n) => punkte[n] === g); }
/** In der letzten Runde keine Strafe, die eine nächste Runde braucht. */
export const brauchtRunde = (text) => /Runde lang|Runden|nächsten? (Runde|Strafe|Auflösung)|nächste Runde|der Nächste verliert/.test(text);
