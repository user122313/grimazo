// Inhalte für „Denken wir gleich?“, „Bieten“ und „Heiße Kartoffel“ (Samet, 23.12.2026).
// Eigene Listen. Nur Namen von Spielern, keine Fotos, Wappen oder Logos. Nichts über Aussehen, Herkunft, Verletzungen oder Privates.

/** [Bild, Wort, vier sehr ähnliche Antworten]. Je ähnlicher, desto länger der Streit: „die wörter MÜSSEN extrem ähnlich sein“. */
export const GLEICH = [
  ['strand', 'Sommer', ['Strand', 'Meer', 'Pool', 'See']],
  ['strand', 'Urlaub', ['Koffer', 'Reisepass', 'Flug', 'Flughafen']],
  ['fruehstueck', 'Frühstück', ['Semmel', 'Brot', 'Toast', 'Croissant']],
  ['fruehstueck', 'Bäckerei', ['Semmel', 'Kipferl', 'Brezel', 'Krapfen']],
  ['kino', 'Kinobuffet ohne Popcorn', ['Nachos', 'Cola', 'Eis', 'Gummibärli']],
  ['kino', 'Horrorfilm', ['Angst', 'Schrei', 'Panik', 'Gänsehaut']],
  ['winter', 'Winterkleidung', ['Haube', 'Schal', 'Handschuhe', 'Jacke']],
  ['winter', 'Weihnachten', ['Baum', 'Kerzen', 'Lichterkette', 'Kugeln']],
  ['winter', 'Skifahren', ['Piste', 'Lift', 'Gondel', 'Hang']],
  ['pizza', 'Pizza', ['Salami', 'Schinken', 'Speck', 'Käse']],
  ['pizza', 'Italien', ['Pizza', 'Pasta', 'Lasagne', 'Risotto']],
  ['bett', 'Schlafen', ['Polster', 'Decke', 'Matratze', 'Leintuch']],
  ['bett', 'Montag in der Früh', ['Wecker', 'Müdigkeit', 'Gähnen', 'Schlummertaste']],
  ['nacht', 'Nacht', ['Mond', 'Sterne', 'Dunkelheit', 'Schlaf']],
  ['nacht', 'Weltall', ['Planet', 'Stern', 'Mond', 'Galaxie']],
  ['feuer', 'Feuer', ['Flamme', 'Glut', 'Hitze', 'Rauch']],
  ['feuer', 'Grillen', ['Würstel', 'Steak', 'Kotelett', 'Spieß']],
  ['feuer', 'Camping', ['Zelt', 'Schlafsack', 'Isomatte', 'Lagerfeuer']],
  ['burger', 'Burger', ['Fleisch', 'Käse', 'Soße', 'Speck']],
  ['burger', 'Fast Food', ['Burger', 'Pommes', 'Döner', 'Pizza']],
  ['kaffee', 'Kaffee', ['Espresso', 'Cappuccino', 'Latte', 'Melange']],
  ['kaffee', 'Müde', ['Gähnen', 'Schlaf', 'Bett', 'Nickerchen']],
];
export const GLEICH_FUSSBALL = [
  ['tor', 'Elfmeter', ['Anlauf', 'Schuss', 'Treffer', 'Tor']],
  ['stadion', 'Stadion', ['Fans', 'Fankurve', 'Tribüne', 'Fangesang']],
  ['tor', 'Tormann', ['Parade', 'Reflex', 'Faustabwehr', 'Glanztat']],
  ['ball', 'Fußballschuhe', ['Stollen', 'Sohle', 'Schuhbänder', 'Leder']],
  ['pokal', 'Weltmeister', ['Pokal', 'Titel', 'Medaille', 'Gold']],
  ['ball', 'Stürmer', ['Tor', 'Treffer', 'Torschuss', 'Abschluss']],
  ['stadion', 'Rote Karte', ['Foul', 'Grätsche', 'Notbremse', 'Tätlichkeit']],
  ['stadion', 'Derby', ['Rivalen', 'Fans', 'Stimmung', 'Fangesang']],
  ['pokal', 'Champions League', ['Hymne', 'Henkelpott', 'Finale', 'Pokal']],
  ['ball', 'Brasilien', ['Pelé', 'Ronaldinho', 'Neymar', 'Ronaldo Nazário']],
  ['stadion', 'Dortmund', ['Reus', 'Lewandowski', 'Haaland', 'Götze']],
  ['pokal', 'Real Madrid', ['Cristiano Ronaldo', 'Zidane', 'Kroos', 'Modrić']],
  ['stadion', 'Bayern', ['Müller', 'Neuer', 'Robben', 'Ribéry']],
  ['ball', 'Die Nummer 10', ['Messi', 'Maradona', 'Pelé', 'Zidane']],
  ['stadion', 'Österreich', ['Alaba', 'Arnautović', 'Sabitzer', 'Polster']],
  ['pokal', 'Der Beste aller Zeiten', ['Messi', 'Cristiano Ronaldo', 'Pelé', 'Maradona']],
  ['pokal', 'Barcelona', ['Messi', 'Xavi', 'Iniesta', 'Ronaldinho']],
  ['tor', 'Bester Tormann', ['Neuer', 'Buffon', 'Casillas', 'Kahn']],
  ['tor', 'Traumtor', ['Fallrückzieher', 'Volley', 'Freistoß', 'Weitschuss']],
  ['ball', 'Trick', ['Übersteiger', 'Beinschuss', 'Elastico', 'Zidane-Drehung']],
];

/** [Bild, Thema]. Die Gruppe entscheidet, was zählt. */
export const BIETEN = [
  ['ball', 'Spieler aus Brasilien'], ['stadion', 'Spieler, die bei Bayern waren'], ['pokal', 'Länder, die schon bei einer WM waren'], ['tor', 'Tormänner'],
  ['stadion', 'Spieler, die bei Dortmund waren'], ['pokal', 'Spieler von Real Madrid'], ['stadion', 'Vereine aus der Premier League'], ['stadion', 'Vereine aus Österreich'],
  ['ball', 'Spieler aus Österreich'], ['ball', 'Spieler aus Frankreich'], ['ball', 'Stürmer, die heute spielen'], ['stadion', 'Stadien'],
  ['pokal', 'Champions-League-Sieger'], ['ball', 'Spieler aus Argentinien'], ['ball', 'Trainer'], ['stadion', 'Vereine aus Spanien'],
  ['ball', 'Spieler aus Deutschland'], ['pokal', 'Spieler von Barcelona'], ['stadion', 'Vereine aus Italien'], ['ball', 'Spieler mit der Nummer 10'],
  ['ball', 'Spieler aus der Türkei'], ['ball', 'Spieler aus England'], ['stadion', 'Vereine aus der Bundesliga'], ['ball', 'Verteidiger'],
];

/** Vorname → Nachname. Bei doppelten Vornamen zählt jeder, der passt: Das entscheidet die Gruppe. */
export const NAMEN = [
  ['Romelu', 'Lukaku'], ['Kylian', 'Mbappé'], ['Erling', 'Haaland'], ['Zinédine', 'Zidane'], ['Robert', 'Lewandowski'], ['Manuel', 'Neuer'], ['Marko', 'Arnautović'], ['David', 'Alaba'],
  ['Jude', 'Bellingham'], ['Lamine', 'Yamal'], ['Florian', 'Wirtz'], ['Jamal', 'Musiala'], ['Harry', 'Kane'], ['Bukayo', 'Saka'], ['Virgil', 'van Dijk'], ['Luka', 'Modrić'], ['Toni', 'Kroos'],
  ['Joshua', 'Kimmich'], ['Mesut', 'Özil'], ['Miroslav', 'Klose'], ['Bastian', 'Schweinsteiger'], ['Philipp', 'Lahm'], ['Ousmane', 'Dembélé'], ['Antoine', 'Griezmann'], ['N’Golo', 'Kanté'],
  ['Paul', 'Pogba'], ['Olivier', 'Giroud'], ['Sergio', 'Ramos'], ['Andrés', 'Iniesta'], ['Xabi', 'Alonso'], ['Gerard', 'Piqué'], ['Iker', 'Casillas'], ['Gianluigi', 'Buffon'], ['Andrea', 'Pirlo'],
  ['Francesco', 'Totti'], ['Zlatan', 'Ibrahimović'], ['Wayne', 'Rooney'], ['Steven', 'Gerrard'], ['Frank', 'Lampard'], ['Didier', 'Drogba'], ['Samuel', 'Eto’o'], ['Sadio', 'Mané'], ['Mohamed', 'Salah'],
  ['Riyad', 'Mahrez'], ['Kevin', 'De Bruyne'], ['Eden', 'Hazard'], ['Thibaut', 'Courtois'], ['Arjen', 'Robben'], ['Wesley', 'Sneijder'], ['Frenkie', 'de Jong'], ['Memphis', 'Depay'],
  ['Christian', 'Eriksen'], ['Victor', 'Osimhen'], ['Vinícius', 'Júnior'], ['Arda', 'Güler'], ['Hakan', 'Çalhanoğlu'], ['Marcel', 'Sabitzer'], ['Konrad', 'Laimer'], ['Christoph', 'Baumgartner'],
  ['Thomas', 'Müller'], ['Leroy', 'Sané'], ['Kai', 'Havertz'], ['Serge', 'Gnabry'], ['Antonio', 'Rüdiger'], ['İlkay', 'Gündoğan'], ['Marco', 'Reus'], ['Mario', 'Götze'], ['Lukas', 'Podolski'],
  ['Mats', 'Hummels'], ['Lionel', 'Messi'], ['Cristiano', 'Ronaldo'], ['Diego', 'Maradona'], ['Thierry', 'Henry'], ['Oliver', 'Kahn'],
];
/** Alle Bilder, die das Handy laden darf. */
export const FOTOS = [...new Set([...GLEICH, ...GLEICH_FUSSBALL, ...BIETEN].map((x) => x[0]))];
