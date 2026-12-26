import { grund } from './grund.js?v=970f7d38';
// Startseite: Code eintippen und zur Handy-Seite springen.
import { normalizeCode } from './game.js?v=970f7d38';
import './bewegung.js?v=970f7d38';
import { zeigeUebersicht } from './spiele.js?v=970f7d38';
import { lichterStimmen } from './lichter.js?v=970f7d38';

lichterStimmen(3, true);

const input = document.getElementById('in-code');
const error = document.getElementById('code-error');
const fromUrl = normalizeCode(new URLSearchParams(location.search).get('r'));
if (fromUrl) location.replace('play.html?r=' + fromUrl);

input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z]/g, ''); error.textContent = ''; });
document.getElementById('code-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const code = normalizeCode(input.value);
  if (!code) { error.textContent = 'Der Code hat 4 Buchstaben. Er steht auf dem Handy, das den Raum geöffnet hat.'; input.focus(); return; }
  location.href = 'play.html?r=' + code;
});
document.getElementById('btn-code').disabled = false; // vorher würde ein Klick ins Leere gehen
document.getElementById('btn-alle-spiele').addEventListener('click', () => zeigeUebersicht());
grund(true);
