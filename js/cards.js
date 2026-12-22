// Aufgabenkarten. Quelle: Vault-Notiz „GRIMAZO – Aufgabenkarten v1“ (Version 1.1, geprüft am 16.12.2026).
// Die Texte hier sind wortgleich mit der Notiz. Neue Karten zuerst dort eintragen und gegen die
// Schutzregeln in Abschnitt 4 prüfen (Situation statt Eigenschaft, nichts über Aussehen, Herkunft,
// Privates, kein Alkohol), dann hierher kopieren.

export const CARDS = [
  // Ausreden
  'Du kommst 20 Minuten zu spät zum Treffen. Erfind die beste Ausrede.',
  'Erklär deiner Mama, warum dein Zimmer noch nicht aufgeräumt ist.',
  'Du hast das Gruppengeld verloren. Überzeug alle, dass es nicht deine Schuld ist.',
  'Du hast eine Sprachnachricht in die falsche Gruppe geschickt. Rette dich.',
  'Sag eine Geburtstagsparty ab, mit der absurdesten Ausrede, die dir einfällt.',
  'Dein Handy hat 1 %. Sag deinen Freunden schnell, wo ihr euch trefft.',
  // Verteidigen
  'Verteidige dein Lieblingsessen gegen alle, die es grauslich finden.',
  'Rechtfertige, warum du gerade beim Zocken verloren hast.',
  'Verteidige, warum du dir das letzte Stück Pizza genommen hast.',
  'Verteidige deinen Musikgeschmack vor einer strengen Jury.',
  'Erklär, warum dein Lieblingsverein trotz Niederlage der beste ist.',
  // Erklären
  'Hilf deiner Oma am Telefon, das WLAN neu zu starten.',
  'Du bist Chill-Weltmeister geworden. Halt deine Siegerrede.',
  'Erklär einem Touristen, wie man beim Würstelstand bestellt.',
  'Erklär einem Alien, warum in der U-Bahn niemand redet.',
  'Verkauf deinen Freunden einen Ausflug in den Baumarkt als Event des Jahres.',
  // Beschweren
  'Das WLAN fällt aus, mitten im entscheidenden Match. Reagier.',
  'Beschwer dich beim Kellner über kalte Pommes.',
  'Die Öffis fahren dir vor der Nase davon. Beschwer dich.',
  'Beschwer dich beim Bäcker, dass die Leberkässemmel viel zu dünn ist.',
  'Der Automat hat dein Geld geschluckt. Beschwer dich beim Automaten.',
  // Angeben
  'Gib mit etwas völlig Normalem an, das du heute geschafft hast.',
  'Prahl mit deinem neuen Rekord in einem Handyspiel.',
  'Erzähl, wie du gestern angeblich einen Profi im Elfmeterschießen geschlagen hast.',
  'Präsentier deine Jause wie ein Sternekoch im Fernsehen.',
  'Erklär, warum du der beste Beifahrer der Welt bist.',
  // Gefühle
  'Deine Lieblingsband spielt morgen in deinem Wohnzimmer. Ruf sofort deine Freunde an und verkünde es.',
  'Dein Paket ist nach zwei Wochen endlich da. Zeig deine Freude.',
  'Dir wurde das Serienfinale gespoilert. Halt eine Trauerrede für die Serie.',
  'Jemand hat dein Eis aus dem Gefrierfach gegessen. Stell die Familie zur Rede.',
  // Bluffen
  'Halt eine Rede über Kaugummi, als wäre es Weltgeschichte.',
  'Du hast bei der Geschichte nicht zugehört und sollst was dazu sagen. Bluff dich durch.',
  'Erklär allen, warum du die Rechnung heute nicht zahlst.',
  // Alltag Familie
  'Überred deine Eltern, dass du heute länger wegbleiben darfst.',
  'Du hast den Geburtstag deiner Tante vergessen. Ruf an und rette die Lage.',
  'Erzähl deinen Tag wie den Trailer zu einem Actionfilm.',
  // Alltag Fußball
  'Du hast gerade das Siegtor geschossen. Gib das Interview danach.',
  'Diskutier mit dem Schiri über eine klare Fehlentscheidung.',
  // Alltag Gym
  'Erklär einem Gym-Neuling sehr ernst, wie man richtig Wasser trinkt.',
  'Erklär, warum heute leider unbedingt Ruhetag sein muss.',
];

/** Die ersten Karten sind Ausreden. Jede Partie bekommt mindestens eine davon (Regel aus der Notiz). */
export const EXCUSE_COUNT = 6;

/**
 * Teilt jedem Spieler eine Karte zu. Solange genug Karten da sind, bekommt jeder eine andere,
 * und mindestens eine davon ist eine Ausreden-Karte. Gibt { spielerId: kartenNummer } zurück.
 */
export function dealCards(ids, rng = Math.random, count = CARDS.length) {
  const deck = [];
  for (let i = 0; i < count; i++) deck.push(i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const out = {};
  ids.forEach((id, i) => { out[id] = deck[i % deck.length]; });
  const excuses = Math.min(EXCUSE_COUNT, count);
  if (ids.length && !ids.some((id) => out[id] < excuses)) {
    out[ids[Math.floor(rng() * ids.length)]] = Math.floor(rng() * excuses);
  }
  return out;
}

/** Text einer Karte. Unbekannte Nummer gibt einen leeren Text. */
export function cardText(index) {
  const text = CARDS[index];
  return typeof text === 'string' ? text : '';
}
