// Alle Spiele an einer Stelle: Gruppen, Bilder, ein Satz je Spiel. Handy-Lobby und Startseite nutzen dieselben Karten.
// Neuer Aufbau vom 23.12.2026 (Samet: „ja machma das neu online“, Entwurf docs/elfmeter-spannung-2026-12-23).
/** [Gruppe, [[Spiel, Name, Satz], …]]. Bei drei Spielen ist das erste groß. */
export const GRUPPEN = [
  // Geordnet nach dem Gefühl, nicht nach der Technik (24.12.2026)
  // Samet, 27.12.2026: Dieses Spiel ist das wichtigste, deshalb allein und groß ganz oben (28.12.2026)
  ['Schätzen', [['schaetzen', 'Richtig oder Strafe', 'Wer daneben liegt, kriegt’s ab.']]],
  ['Lügen', [['elfer', 'Elfmeter', 'Lüg den Tormann an.'], ['falsch', 'Der Falsche', 'Einer kennt das Wort nicht.']]],
  ['Adrenalin', [['kartoffel', 'Heiße Kartoffel', 'Sag es, bevor sie hochgeht.'], ['bieten', 'Bieten', 'Wer verspricht zu viel?']]],
  ['Streiten', [['wer', 'Wer von uns?', 'Geheim wählen. Einer kriegt’s ab.'], ['eo', 'Entweder-oder', 'Die Minderheit muss sich erklären.'], ['gleich', 'Denken wir gleich?', 'Tippt dasselbe wie die anderen.']]],
  ['Gesichter tauschen', [['karte', 'Gesichter tauschen', 'Du bist ein Freund. Drei Arten zu spielen.']]],
  ...(silvester() ? [['Nur rund um Silvester', [['vorsatz', 'Vorsätze-Raten', 'Von wem ist dieser Vorsatz?'], ['jahr', 'Das war 2026', 'Wer gewählt wird, erzählt.']]]] : []),
];
/** Zwei Spiele gibt es nur vom 1. Dezember bis 10. Jänner. */
export function silvester(d = new Date()) { return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 10); }
/** Eine Karte, mehrere Arten: Die Auswahl steht im Blatt darunter. */
export const ARTEN = { karte: [['karte', 'Mit Auftrag'], ['frei', 'Frei'], ['alle', 'Alle auf einen']] };
export const karteVon = (id) => (ARTEN.karte.some(([a]) => a === id) ? 'karte' : id === 'gleichf' ? 'gleich' : id);
/** Spiele, die ein KI-Bild haben (bilder/eins/<Spiel>.webp). Die anderen zeigen eine ruhige Farbkarte, bis ihr Bild da ist. */
export const MIT_BILD = ['schaetzen', 'elfer', 'falsch', 'wer', 'kartoffel', 'bieten', 'eo', 'gleich', 'gleichf', 'karte', 'vorsatz', 'jahr'];
export const bildVon = (id) => (MIT_BILD.includes(id) ? `bilder/eins/${id}.webp` : '');
/** Spiele, die es noch nicht gibt. */
const BALD = [['Zwei Wahrheiten', 'Drei Sachen über dich, eine ist gelogen.'], ['Aufgeflogen', 'Von wem stammt das Geständnis?'], ['Geheimauftrag', 'Einer hat eine Mission. Merkt ihr es?'], ['Wer kennt wen?', 'Errate, was der andere geantwortet hat.'], ['Weißt du noch?', 'Eine Erinnerung, ein Detail fehlt.'], ['Grimassen-Meme', 'Deine Grimasse, die Sprüche der anderen.']];
export const KOMMT = BALD.map(([n]) => n);

const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text) e.textContent = text; return e; };
/** Füllt box mit allen Karten. Mit tipp(id) sind es Knöpfe, sonst nur zum Ansehen. */
export function baueKarten(box, tipp) {
  GRUPPEN.forEach(([gruppe, spiele], g) => {
    const gitter = el('div', 'sk-gitter'); gitter.setAttribute('role', 'group'); gitter.setAttribute('aria-label', gruppe);
    spiele.forEach(([id, name, satz], i) => {
      const k = el(tipp ? 'button' : 'div', 'sk' + ((spiele.length === 3 && !i) || spiele.length === 1 ? ' gross' : '')), t = el('span'), src = bildVon(id);
      k.dataset.choice = id;
      if (src) { const im = el('img'); im.src = src; im.alt = ''; im.width = 720; im.height = 900; im.decoding = 'async'; if (g > 1) im.loading = 'lazy'; k.append(im); } else k.classList.add('ohne');
      t.append(el('b', '', name), el('small', '', satz)); k.append(t);
      if (tipp) { k.type = 'button'; k.setAttribute('aria-pressed', 'false'); k.addEventListener('click', () => tipp(id)); }
      gitter.append(k);
    });
    box.append(el('h3', 'sk-gruppe', gruppe), gitter);
  });
  const liste = el('ul', 'sk-bald'); for (const [n, s] of BALD) { const li = el('li'); li.append(el('b', '', n), el('small', '', s)); liste.append(li); }
  box.append(el('h3', 'sk-gruppe', 'Kommt bald'), liste);
}

let blatt = null;
/** Startseite: alle Spiele ansehen. */
export function zeigeUebersicht() {
  if (!blatt) {
    blatt = el('dialog', 'uebersicht'); blatt.setAttribute('aria-labelledby', 'uebersicht-titel');
    const kopf = el('header'), titel = el('h2', '', 'Alle Spiele'), zu = el('button', 'uebersicht-zu', 'Fertig'), rolle = el('div', 'uebersicht-rolle');
    titel.id = 'uebersicht-titel'; zu.type = 'button'; zu.addEventListener('click', () => blatt.close());
    kopf.append(titel, zu); baueKarten(rolle); blatt.append(kopf, rolle); document.body.append(blatt);
    blatt.addEventListener('click', (e) => { if (e.target === blatt) blatt.close(); });
  }
  blatt.showModal(); blatt.querySelector('.uebersicht-rolle').scrollTop = 0;
}
