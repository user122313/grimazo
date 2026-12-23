// Alle Spiele an einer Stelle: Gruppen, Platzhalter und die Übersicht. Gleiche Ordnung in host.html.
/** Karten zum Wischen in der Lobby. */
export const GRUPPEN = [['Diskutieren', ['falsch', 'wer', 'gleich', 'eo', 'luege']], ['Fußball', ['elfer', 'bieten', 'kartoffel', 'gleichf']], ['Familie', ['vorsatz', 'jahr', 'kennt', 'noch']], ['Gesichter', ['karte', 'frei', 'alle']]];
/** Spiele, die es noch nicht gibt. Sie lassen sich ansehen, aber nicht starten. */
export const BALD = {
  luege: ['Zwei Wahrheiten', 'Drei Sachen über dich, eine ist gelogen. Merken sie, welche?'],
  kennt: ['Wer kennt wen?', 'Du beantwortest geheim eine Frage über dich. Wer errät deine Antwort?'],
  noch: ['Weißt du noch?', 'Eine Erinnerung von euch, ein Detail fehlt. Wer weiß es noch?'],
};
/** Die Übersicht: jede Gruppe mit einem Satz, jedes Spiel mit einem Satz. Erst was man spielen kann, dann was kommt. */
const UEBERSICHT = [
  ['Diskutieren', 'Bluffen, wählen, streiten.', [
    ['falsch', 'Der Falsche', 'Einer kennt das Wort nicht. Findet ihn.'],
    ['wer', 'Wer von uns?', 'Geheim wählen. Einer kriegt die Strafe.'],
    ['gleich', 'Denken wir gleich?', 'Tippt dasselbe wie die anderen.'],
    ['eo', 'Entweder-oder', 'Die Minderheit muss sich erklären.'],
  ], [
    ['luege', 'Zwei Wahrheiten', 'Drei Sachen über dich, eine ist gelogen.'],
    ['auf', 'Aufgeflogen', 'Von wem stammt das Geständnis?'],
    ['geheim', 'Geheimauftrag', 'Einer hat eine Mission. Merkt ihr es?'],
  ]],
  ['Fußball', 'Wissen, bluffen, angeben.', [
    ['elfer', 'Elfmeter', 'Lüg den Tormann an.'],
    ['bieten', 'Bieten', 'Wer verspricht zu viel?'],
    ['kartoffel', 'Heiße Kartoffel', 'Nachname sagen und schnell weiter.'],
    ['gleichf', 'Denken wir gleich?', 'Dasselbe Spiel, nur mit Fußball.'],
  ], []],
  ['Familie', 'Locker und lustig, für alle am Tisch.', [
    ['vorsatz', 'Vorsätze-Raten', 'Von wem ist dieser Vorsatz?'],
    ['jahr', 'Das war 2026', 'Wer gewählt wird, muss erzählen.'],
  ], [
    ['kennt', 'Wer kennt wen?', 'Errate, was der andere geantwortet hat.'],
    ['noch', 'Weißt du noch?', 'Eine Erinnerung, ein Detail fehlt.'],
  ]],
  ['Gesichter', 'Du trägst das Gesicht von einem Freund.', [
    ['karte', 'Mit Auftrag', 'Das Spiel sagt dir, was du spielst.'],
    ['frei', 'Frei', 'Wer macht seinen Freund am besten nach?'],
    ['alle', 'Alle auf einen', 'Alle spielen einen. Dann kommt seine Rache.'],
  ], [
    ['meme', 'Grimassen-Meme', 'Deine Grimasse, die Sprüche der anderen.'],
  ]],
];

/** Namen aller Spiele, die noch kommen. */
export const KOMMT = UEBERSICHT.flatMap(([, , , bald]) => bald.map(([, n]) => n));

const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text) e.textContent = text; return e; };
let blatt = null, gewaehlt = null;
function baue() {
  blatt = el('dialog', 'uebersicht'); blatt.setAttribute('aria-labelledby', 'uebersicht-titel');
  const kopf = el('header'), titel = el('h2', '', 'Alle Spiele'), zu = el('button', 'uebersicht-zu', 'Fertig'), rolle = el('div', 'uebersicht-rolle');
  titel.id = 'uebersicht-titel'; zu.type = 'button'; zu.addEventListener('click', () => blatt.close());
  kopf.append(titel, zu);
  for (const [name, satz, da, bald] of UEBERSICHT) {
    const teil = el('section'); teil.append(el('h3', '', name), el('p', '', satz));
    const liste = el('ul'); teil.append(liste);
    for (const [spiele, kommt] of [[da, false], [bald, true]]) {
      if (kommt && spiele.length) liste.append(el('li', 'uebersicht-bald', 'Bald verfügbar'));
      for (const [id, n, s] of spiele) {
        const li = el('li'), z = el(gewaehlt && !kommt ? 'button' : 'div', 'uebersicht-spiel' + (kommt ? ' kommt' : '')), b = el('img');
        b.src = `bilder/${id}.png`; b.alt = ''; b.width = b.height = 400;
        const t = el('span'); t.append(el('b', '', n), el('small', '', s)); z.append(b, t);
        if (z.tagName === 'BUTTON') { z.type = 'button'; z.addEventListener('click', () => { blatt.close(); gewaehlt(id); }); }
        li.append(z); liste.append(li);
      }
    }
    rolle.append(teil);
  }
  blatt.append(kopf, rolle); document.body.append(blatt);
  blatt.addEventListener('click', (e) => { if (e.target === blatt) blatt.close(); });
}
/** Öffnet die Übersicht. Mit wahl(id) lassen sich die fertigen Spiele antippen. */
export function zeigeUebersicht(wahl) {
  gewaehlt = wahl || null;
  if (!blatt) baue();
  blatt.showModal(); blatt.querySelector('.uebersicht-rolle').scrollTop = 0;
}
