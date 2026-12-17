// GRIMAZO Masken-Prototyp: Gesichtsnetz (Dreiecke) und wichtige Landmark-Indizes.
// Reines JS ohne Imports, damit es auch in Node getestet werden kann.

// Umriss des Gesichts (MediaPipe Face Mesh, geordnete Schleife)
export const FACE_OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
  400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21,
  54, 103, 67, 109,
];

// Augen-Konturen (geordnete Schleifen)
export const LEFT_EYE = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];
export const RIGHT_EYE = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];

// Innere Lippenkontur (Mundöffnung)
export const LIPS_INNER = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191];

// Hautpunkte für den Farbangleich (Stirn, Wangen, Nase)
export const SKIN_SAMPLES = [151, 9, 108, 337, 50, 280, 117, 346, 205, 425, 4, 197];

// Anzahl Punkte im Netz ohne Iris (468) bzw. mit Iris (478)
export const MESH_POINTS = 468;
export const ALL_POINTS = 478;

/**
 * Baut die Dreiecksliste aus FaceLandmarker.FACE_LANDMARKS_TESSELATION.
 * Die Kanten kommen dort als Dreier-Gruppen (a-b, b-c, c-a). Wir prüfen das.
 * Gibt null zurück, wenn die Struktur nicht passt.
 */
export function trianglesFromTesselation(connections) {
  if (!Array.isArray(connections) || connections.length < 300 || connections.length % 3 !== 0) return null;
  const out = [];
  const seen = new Set();
  let bad = 0;
  for (let k = 0; k < connections.length; k += 3) {
    const a = connections[k], b = connections[k + 1], c = connections[k + 2];
    if (a.end !== b.start || b.end !== c.start || c.end !== a.start) { bad++; continue; }
    const t = [a.start, b.start, c.start];
    if (t.some((i) => i >= MESH_POINTS)) { bad++; continue; }
    const key = [...t].sort((x, y) => x - y).join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t[0], t[1], t[2]);
  }
  // Mehr als 2 % kaputte Gruppen: Struktur ist anders als erwartet
  if (bad > connections.length / 3 * 0.02) return null;
  return new Uint16Array(out);
}

/**
 * Notlösung: Delaunay-Triangulierung (Bowyer-Watson) der Quellpunkte.
 * Dreiecke außerhalb des Gesichtsumrisses werden verworfen.
 * points: Array von {x, y} (normiert 0..1), nur die ersten 468 werden genutzt.
 */
export function delaunayFaceTriangles(points) {
  const n = Math.min(points.length, MESH_POINTS);
  const px = new Float64Array(n + 3), py = new Float64Array(n + 3);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    px[i] = points[i].x; py[i] = points[i].y;
    minX = Math.min(minX, px[i]); maxX = Math.max(maxX, px[i]);
    minY = Math.min(minY, py[i]); maxY = Math.max(maxY, py[i]);
  }
  const d = Math.max(maxX - minX, maxY - minY) * 20 + 1;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  px[n] = cx - d; py[n] = cy - d;
  px[n + 1] = cx + d; py[n + 1] = cy - d;
  px[n + 2] = cx; py[n + 2] = cy + d;

  let tris = [makeTri(n, n + 1, n + 2)];

  function makeTri(a, b, c) {
    const ax = px[a], ay = py[a], bx = px[b], by = py[b], qx = px[c], qy = py[c];
    const D = 2 * (ax * (by - qy) + bx * (qy - ay) + qx * (ay - by));
    if (Math.abs(D) < 1e-18) return { a, b, c, x: 0, y: 0, r2: Infinity };
    const ux = ((ax * ax + ay * ay) * (by - qy) + (bx * bx + by * by) * (qy - ay) + (qx * qx + qy * qy) * (ay - by)) / D;
    const uy = ((ax * ax + ay * ay) * (qx - bx) + (bx * bx + by * by) * (ax - qx) + (qx * qx + qy * qy) * (bx - ax)) / D;
    return { a, b, c, x: ux, y: uy, r2: (ax - ux) ** 2 + (ay - uy) ** 2 };
  }

  for (let i = 0; i < n; i++) {
    const x = px[i], y = py[i];
    const bad = [], keep = [];
    for (const t of tris) {
      if ((x - t.x) ** 2 + (y - t.y) ** 2 < t.r2) bad.push(t); else keep.push(t);
    }
    const edges = new Map();
    for (const t of bad) {
      for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
        const key = u < v ? u + '_' + v : v + '_' + u;
        if (edges.has(key)) edges.set(key, null); else edges.set(key, [u, v]);
      }
    }
    for (const e of edges.values()) if (e) keep.push(makeTri(e[0], e[1], i));
    tris = keep;
  }

  const oval = FACE_OVAL.map((i) => points[i]);
  const out = [];
  for (const t of tris) {
    if (t.a >= n || t.b >= n || t.c >= n) continue;
    const mx = (px[t.a] + px[t.b] + px[t.c]) / 3, my = (py[t.a] + py[t.b] + py[t.c]) / 3;
    if (!pointInPolygon(mx, my, oval)) continue;
    out.push(t.a, t.b, t.c);
  }
  return new Uint16Array(out);
}

export function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Lässt den Mund im Netz offen: alle Dreiecke weg, die ganz zwischen den Innenkanten der Lippen liegen.
 * Macht der Träger den Mund auf, sieht man seine echten Zähne statt einer gedehnten Lippen-Textur.
 */
export function openMouth(triangles) {
  const inner = new Set(LIPS_INNER);
  const keep = [];
  for (let i = 0; i + 2 < triangles.length; i += 3) {
    const a = triangles[i], b = triangles[i + 1], c = triangles[i + 2];
    if (!(inner.has(a) && inner.has(b) && inner.has(c))) keep.push(a, b, c);
  }
  return new Uint16Array(keep);
}
