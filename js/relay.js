// Server für den Verbindungsaufbau zwischen zwei Geräten.
// STUN sagt einem Gerät nur, unter welcher Adresse es von außen erreichbar ist. Das reicht in den meisten Netzen.
// TURN leitet alles um, wenn sich zwei Geräte nicht direkt finden (z. B. Handynetz und Schul-WLAN).
// Die TURN-Server, die PeerJS von sich aus mitbringt, antworteten am 22.12.2026 nicht. Deshalb stehen sie hier nicht mehr.
//
// TURN einschalten: die Einträge vom Anbieter hier eintragen, zum Beispiel
//   { urls: 'turns:beispiel.anbieter.com:443?transport=tcp', username: '…', credential: '…' }
// Was hier steht, kann jeder Besucher der Seite lesen. Nur Zugangsdaten mit eigenem Mengen-Limit eintragen.
export const TURN = [];

export const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  ...TURN,
];
