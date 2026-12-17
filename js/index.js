// Startseite: Code eintippen und zur Handy-Seite springen.
import { normalizeCode } from './game.js';

const input = document.getElementById('in-code');
const error = document.getElementById('code-error');
const fromUrl = normalizeCode(new URLSearchParams(location.search).get('r'));
if (fromUrl) location.replace('play.html?r=' + fromUrl);

input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z]/g, ''); error.textContent = ''; });
document.getElementById('code-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const code = normalizeCode(input.value);
  if (!code) { error.textContent = 'Der Code hat 4 Buchstaben. Schau auf den großen Bildschirm.'; input.focus(); return; }
  location.href = 'play.html?r=' + code;
});
