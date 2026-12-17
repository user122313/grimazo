// Farbangleich der Maske an das Live-Bild.
// Helligkeit und Farbstich werden getrennt behandelt:
// - Helligkeit folgt dem Raum fast ganz (dunkler Raum = dunkle Maske).
// - Der Farbstich wird nur begrenzt übernommen, damit das Gesicht erkennbar bleibt.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

// Grenzen für die Helligkeit: bis 25-fach abdunkeln, bis 2,5-fach aufhellen
// (stärkeres Aufhellen würde Bildrauschen und Ränder sichtbar machen).
const BRIGHT_MIN = 0.04;
const BRIGHT_MAX = 2.5;
// Grenzen für den Farbstich pro Kanal
const TINT_MIN = 0.75;
const TINT_MAX = 1.3;

/**
 * source: mittlere Hautfarbe im Masken-Foto (RGB 0..1)
 * target: mittlere Hautfarbe im Live-Bild (RGB 0..1)
 * Ergebnis: Faktor pro Farbkanal, mit dem die Maske multipliziert wird.
 */
export function targetGain(source, target, tintStrength = 0.8) {
  const ls = Math.max(lum(source), 0.02);
  const lt = Math.max(lum(target), 0.01);
  const bright = clamp(lt / ls, BRIGHT_MIN, BRIGHT_MAX);
  return [0, 1, 2].map((i) => {
    const rs = (source[i] + 0.02) / (ls + 0.02);
    const rt = (target[i] + 0.02) / (lt + 0.02);
    const tint = clamp(rt / rs, TINT_MIN, TINT_MAX);
    return bright * (1 + (tint - 1) * tintStrength);
  });
}
