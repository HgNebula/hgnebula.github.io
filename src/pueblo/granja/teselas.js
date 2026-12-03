// Autoteselado «dual grid»: cada loseta de 16 px de la hoja se clasifica por sus 4 esquinas (dentro / fuera de la forma).
// Así el mapa solo guarda qué vértices son pasto, agua, etc., y se elige la loseta con esas esquinas (con variantes al azar).
export const T = 16
export const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
export function datos(img) { const c = lienzo(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, img.width, img.height).data }

// region: [x0, y0, ancho, alto] en losetas; dentro(r,g,b,a) decide si un vértice pertenece a la forma
export function aprende(img, region, dentro) {
  const d = datos(img), W = img.width, H = img.height, [rx, ry, rw, rh] = region
  const muestra = (vx, vy) => {
    let si = 0, n = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = Math.min(W - 1, Math.max(0, vx * T + dx)), y = Math.min(H - 1, Math.max(0, vy * T + dy)), i = (y * W + x) * 4
      n++; if (dentro(d[i], d[i + 1], d[i + 2], d[i + 3])) si++
    }
    return si * 2 > n
  }
  const tabla = Array.from({ length: 16 }, () => [])
  for (let j = ry; j < ry + rh; j++) for (let i = rx; i < rx + rw; i++) {
    const m = (muestra(i, j) ? 8 : 0) | (muestra(i + 1, j) ? 4 : 0) | (muestra(i, j + 1) ? 2 : 0) | (muestra(i + 1, j + 1) ? 1 : 0)
    tabla[m].push([i * T, j * T])
  }
  return { img, d, W, tabla }
}
// deja solo las losetas «limpias»: todos sus píxeles cumplen ok(r,g,b,a) (sirve para rellenos sin bordes ni piedras)
export function limpias(capa, m, ok) {
  capa.tabla[m] = capa.tabla[m].filter(([sx, sy]) => {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const i = ((sy + y) * capa.W + sx + x) * 4; if (!ok(capa.d[i], capa.d[i + 1], capa.d[i + 2], capa.d[i + 3])) return false }
    return true
  })
  return capa
}
// pinta en g una capa: v(x, y) → bool por vértice (x 0..cols, y 0..filas); azar(x,y) 0..1 elige la variante
export function pintaCapa(g, capa, cols, filas, v, azar, { vacio = false, lleno = true, espejoV = false } = {}) {
  // la hoja no trae losetas «en diagonal» (dos esquinas opuestas): se rellenan para que no salgan cuadros sueltos
  const V = Array.from({ length: filas + 2 }, (_, y) => Array.from({ length: cols + 2 }, (_, x) => !!v(x, y)))
  for (let pasada = 0; pasada < 3; pasada++) for (let y = 0; y <= filas; y++) for (let x = 0; x <= cols; x++) {
    const p = V[y][x], q = V[y][x + 1], r = V[y + 1][x], t = V[y + 1][x + 1]
    if (p === t && q === r && p !== q) { V[y][x] = V[y][x + 1] = V[y + 1][x] = V[y + 1][x + 1] = true }
  }
  v = (x, y) => V[y]?.[x] ?? false
  for (let y = 0; y <= filas; y++) for (let x = 0; x <= cols; x++) {
    const m = (v(x, y) ? 8 : 0) | (v(x + 1, y) ? 4 : 0) | (v(x, y + 1) ? 2 : 0) | (v(x + 1, y + 1) ? 1 : 0)
    if ((!m && !vacio) || (m === 15 && !lleno)) continue
    let op = capa.tabla[m], volteo = false
    // sin loseta propia: se usa la de la máscara espejada en vertical, volteada (p. ej. orilla de arriba = orilla de abajo al revés)
    if (!op.length && espejoV) { const mv = ((m & 3) << 2) | ((m >> 2) & 3); if (capa.tabla[mv].length) { op = capa.tabla[mv]; volteo = true } }
    if (!op.length) op = capa.tabla[m === 0 ? 0 : 15]
    if (!op.length) continue
    const [sx, sy] = op[Math.floor(azar(x, y) * op.length) % op.length]
    if (volteo) { g.save(); g.translate(x * T, (y + 1) * T); g.scale(1, -1); g.drawImage(capa.img, sx, sy, T, T, 0, 0, T, T); g.restore(); continue }
    g.drawImage(capa.img, sx, sy, T, T, x * T, y * T, T, T) // el vértice (x, y) está en el píxel (x·16, y·16) del mundo
  }
}
// ===== autoteselado «blob» por celdas (hojas tipo Farm RPG: el borde está dentro de la loseta) =====
// clave de 8 bits: N S O E y esquinas NO NE SO SE (una esquina solo cuenta si sus dos lados están abiertos hacia la forma)
const clave = (n, s, o, e, no, ne, so, se) => (n ? 1 : 0) | (s ? 2 : 0) | (o ? 4 : 0) | (e ? 8 : 0) | (n && o && no ? 16 : 0) | (n && e && ne ? 32 : 0) | (s && o && so ? 64 : 0) | (s && e && se ? 128 : 0)
export function aprendeBlob(img, regiones, dentro, { lleno } = {}) {
  const d = datos(img), W = img.width, tabla = new Map()
  const px = (x, y) => { const i = (y * W + x) * 4; return dentro(d[i], d[i + 1], d[i + 2], d[i + 3]) }
  for (const [rx, ry, rw, rh] of regiones) for (let j = ry; j < ry + rh; j++) for (let i = rx; i < rx + rw; i++) {
    const x = i * T, y = j * T, z = T - 1, m = T / 2
    const k = clave(px(x + m, y) && px(x + m - 1, y), px(x + m, y + z) && px(x + m - 1, y + z), px(x, y + m) && px(x, y + m - 1), px(x + z, y + m) && px(x + z, y + m - 1), px(x, y), px(x + z, y), px(x, y + z), px(x + z, y + z))
    if (!px(x + m, y + m)) continue // el centro tiene que ser de la forma
    if (k === 255 && lleno) { let ok = true; for (let yy = 0; yy < T && ok; yy++) for (let xx = 0; xx < T; xx++) { const q = ((y + yy) * W + x + xx) * 4; if (!lleno(d[q], d[q + 1], d[q + 2], d[q + 3])) { ok = false; break } } if (!ok) continue }
    if (!tabla.has(k)) tabla.set(k, [])
    tabla.get(k).push([x, y])
  }
  return { img, tabla, cache: new Map() }
}
const bits = (n) => { let c = 0; while (n) { c += n & 1; n >>= 1 } return c }
// v(x, y) → bool por celda; pinta cada celda de la forma con la loseta que encaja con sus vecinas
export function pintaBlob(g, capa, cols, filas, v, azar, solo = null) {
  const C = Array.from({ length: filas + 2 }, (_, y) => Array.from({ length: cols + 2 }, (_, x) => !!v(x - 1, y - 1)))
  // quita celdas sueltas de un solo ancho en diagonal (las hojas no traen esas piezas)
  for (let p = 0; p < 2; p++) for (let y = 1; y <= filas; y++) for (let x = 1; x <= cols; x++) if (C[y][x]) {
    const n = C[y - 1][x], s = C[y + 1][x], o = C[y][x - 1], e = C[y][x + 1]
    if ((!n && !s) || (!o && !e)) C[y][x] = false
  }
  const c = (x, y) => C[y + 1]?.[x + 1] ?? false
  for (let y = 0; y < filas; y++) for (let x = 0; x < cols; x++) {
    if (!c(x, y) || (solo && !solo(x, y))) continue
    let k = clave(c(x, y - 1), c(x, y + 1), c(x - 1, y), c(x + 1, y), c(x - 1, y - 1), c(x + 1, y - 1), c(x - 1, y + 1), c(x + 1, y + 1))
    let op = capa.tabla.get(k)
    if (!op) {
      if (!capa.cache.has(k)) { let mejor = null, dm = 99; for (const kk of capa.tabla.keys()) { const dd = bits((kk ^ k) & 15) * 4 + bits((kk ^ k) >> 4); if (dd < dm) { dm = dd; mejor = kk } } capa.cache.set(k, mejor) }
      op = capa.tabla.get(capa.cache.get(k)); if (!op) continue
    }
    const [sx, sy] = op[Math.floor(azar(x, y) * op.length) % op.length]
    g.drawImage(capa.img, sx, sy, T, T, x * T, y * T, T, T)
  }
}
export const resumen =(capa) => capa.tabla.map((l, m) => m.toString(2).padStart(4, '0') + ':' + l.length).join(' ')
