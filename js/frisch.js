// Sorgt dafür, dass niemand eine alte Fassung sieht (Samet, 25.12.2026: „bei mir wird am Handy die alte Version gezeigt“).
// online-aktualisieren.sh schreibt den Stand in <html data-stand> und in stand.txt. Passt beides nicht zusammen, lädt die Seite einmal neu. Nie mitten im Spiel.
const meiner = document.documentElement.dataset.stand;
async function pruefen() {
  if (!meiner || document.hidden) return;
  try {
    const neu = (await (await fetch('stand.txt', { cache: 'no-store' })).text()).trim();
    if (!/^[0-9a-f]{6,12}$/.test(neu) || neu === meiner || !document.querySelector('.heim') || sessionStorage.getItem('stand') === neu) return;
    sessionStorage.setItem('stand', neu); const u = new URL(location.href); u.searchParams.set('v', neu); location.replace(u);
  } catch { /* ohne Netz einfach weiter */ }
}
pruefen(); document.addEventListener('visibilitychange', pruefen); addEventListener('pageshow', (e) => { if (e.persisted) pruefen(); });
