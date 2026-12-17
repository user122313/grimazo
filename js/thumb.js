// Kleines Kopf-Bild: Ausschnitt rund ums Gesicht, aus den Landmarks berechnet.

/** Gibt eine data:-Adresse (JPEG, 252x300) zurück. */
export function makeThumb(face) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of face.landmarks) {
        const x = p[0] * face.width, y = p[1] * face.height;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2 - (maxY - minY) * 0.06;
      const h = (maxY - minY) * 1.55, w = h * (252 / 300);
      const c = document.createElement('canvas');
      c.width = 252; c.height = 300;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#170b33';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error('Bild ließ sich nicht laden'));
    img.src = face.imageDataUrl;
  });
}

/** Setzt Foto oder Anfangsbuchstaben in ein .head-foto-Element. */
export function fillHead(el, url, name) {
  if (url) {
    let img = el.querySelector('img');
    if (!img) { el.textContent = ''; img = document.createElement('img'); img.alt = ''; el.appendChild(img); }
    if (img.getAttribute('src') !== url) img.src = url;
  } else {
    el.textContent = ((name || '?')[0] || '?').toUpperCase();
  }
}
