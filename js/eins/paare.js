// „Der Falsche“, Spielart „Anderes Wort“: zwei Wörter, die sich so ähnlich sind, dass man lange aneinander vorbeiredet.
const P = (name, text) => ({ name, l: text.trim().split('\n').flatMap((z) => z.split(',')).map((x) => x.trim().split('/')).filter((x) => x.length === 2) });
export const PAARE = {
  essen: P('Essen', `Pizza/Döner, Schnitzel/Cordon bleu, Pommes/Chips, Ketchup/Mayo, Kaugummi/Lakritze, Eis/Schlagobers, Kaffee/Energydrink, Popcorn/Nachos, Nutella/Erdnussbutter, Burger/Hotdog
Sushi/Fischstäbchen, Spaghetti/Lasagne, Wassermelone/Ananas, Zwiebel/Knoblauch, Müsli/Joghurt, Lebkuchen/Vanillekipferl, Gurke/Zucchini, Kaiserschmarrn/Palatschinken, Leberkäse/Käsekrainer, Eistee/Cola`),
  alltag: P('Alltag', `Wecker/Feuermelder, Dusche/Badewanne, Bett/Sofa, Socken/Unterhose, Zahnbürste/Kamm, Regenschirm/Regenjacke, Lift/Rolltreppe, Kühlschrank/Gefrierfach, Schlüssel/Geldbörse, Polster/Decke
Staubsauger/Föhn, Mistkübel/Biotonne, Rucksack/Koffer, Spiegel/Fenster, Klobürste/Klopapier, Brille/Sonnenbrille, Kerze/Taschenlampe, Hausschuhe/Badeschlapfen, Kopfhörer/Lautsprecher, Ladekabel/Powerbank`),
  schule: P('Schule', `Schularbeit/Test, Lehrer/Direktor, Turnsaal/Schulhof, Hausübung/Referat, Schultasche/Federpennal, Mathe/Physik, Wandertag/Schikurs, Pause/Freistunde, Tafel/Beamer, Zeugnis/Frühwarnung
Schummelzettel/Abschreiben, Klassensprecher/Streber, Kantine/Automat, Lineal/Geodreieck, Kuli/Bleistift, Vokabeln/Gedicht, Gruppenarbeit/Partnerarbeit, Sommerferien/Weihnachtsferien, Schulglocke/Pausenaufsicht, Zuspätkommen/Schwänzen`),
  orte: P('Orte', `Kino/Theater, Schwimmbad/Strand, Flughafen/Bahnhof, Zoo/Bauernhof, Berg/Hügel, McDonald’s/Würstelstand, Friseur/Zahnarzt, Museum/Bibliothek, Prater/Zirkus, Wien/Graz
U-Bahn/Straßenbahn, Wald/Park, Hotel/Campingplatz, Supermarkt/Einkaufszentrum, Fitnessstudio/Turnsaal, Eislaufplatz/Schipiste, Disco/Konzert, Spielplatz/Skatepark, Tankstelle/Parkgarage, Italien/Kroatien`),
  netz: P('Handy & Internet', `TikTok/Instagram, WhatsApp/Snapchat, Netflix/YouTube, Selfie/Story, Sprachnachricht/Anruf, Emoji/Sticker, Minecraft/Roblox, FIFA/Mario Kart, Playstation/Switch, Fortnite/Brawl Stars
Influencer/YouTuber, Passwort/PIN, Hashtag/Kommentar, Like/Follower, ChatGPT/Google, Spam/Werbung, Akku leer/Kein Netz, Stummschalten/Blockieren, Gruppenchat/Livestream, Bluetooth/WLAN`),
  wild: P('Wild gemischt', `Batman/Spider-Man, Harry Potter/Gandalf, Christkind/Nikolo, Zombie/Vampir, Hai/Krokodil, Katze/Hund, Taube/Möwe, Gelse/Wespe, Einhorn/Drache, Pinguin/Eisbär
Polizist/Security, Pilot/Busfahrer, Clown/Zauberer, Roboter/Alien, Lagerfeuer/Feuerwerk, Hochzeit/Geburtstag, Achterbahn/Geisterbahn, Lotto/Schatzsuche, Traum/Albtraum, Karaoke/Tanzen`),
  fussball: P('Fußball', `Messi/Ronaldo, Elfmeter/Freistoß, Tormann/Schiedsrichter, Gelbe Karte/Rote Karte, Champions League/Weltmeisterschaft, Eckball/Einwurf, Eigentor/Fehlpass, Fallrückzieher/Kopfball, Trainer/Kapitän, Trikot/Stutzen
Ersatzbank/Tribüne, Verlängerung/Nachspielzeit, Haaland/Mbappé, Rapid/Austria, Abseits/Foul, Tunnel/Übersteiger, Stadion/Käfig, Fanschal/Fahne, Halbzeit/Abpfiff, Videobeweis/Zeitlupe`),
};
for (const t of Object.values(PAARE)) t.bsp = `${t.l[0][0]} und ${t.l[0][1]}`;
