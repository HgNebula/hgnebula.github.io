// Arte de las tarjetas de título de zona (titulos.js): un lienzo pequeño (320×100 píxeles del pack) que se muestra ×2 sin
// suavizar. Mezcla sprites del Farm RPG pack (faroles, columnas, hongos, cristales, nenúfares, barriles, slimes, mariposas,
// flores) con detalles dibujados a mano en pixel art (marcos de madera o piedra, techo, arco, enredaderas, cascaditas).
// El texto va aparte, en HTML, encima del panel (ver PANEL).
export const ANCHO = 320, ALTO = 78
export const PANEL = { x: 44, y: 22, w: 232, h: 48 } // zona del texto (para posicionar el HTML)
const BASE = '/pueblo/farm/'
const cache = new Map()
const img = (r) => {
  if (!cache.has(r)) cache.set(r, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = BASE + r.split('/').map(encodeURIComponent).join('/') }))
  return cache.get(r)
}
const HOJAS = {
  farol: 'Objects/Exterior/Street Lamp.png', barril: 'Objects/Exterior/Village Barrels.png', columna: 'Objects/Exterior/Deep Forest/Stone Column.png',
  hongo: 'Objects/Tree/Deep Forest/Fantasy Mushroom.png', decor: 'Objects/Exterior/Deep Forest/Decor.png', agua: 'Objects/Props/Spring/props water.png',
  props: 'Tileset/ALL props seasons.png', slime: 'Enemy/Slimes/Blue/Slime/Idle.png', mariposa: 'Animals/Forest/Bugs/Butterfly/Butterflies.png',
  palmera: 'Crops/Fruits Tree/Summer/Coconut tree.png', gaviota: 'Animals/Forest/Beach/seagull.png', coral: 'Objects/Exterior/Beach/sea coral.png', salvavidas: 'Objects/Exterior/Beach/Life Ring.png',
}
export const precargaArte = () => Promise.all(Object.entries(HOJAS).map(async ([k, r]) => [k, await img(r)])).then(Object.fromEntries)

// ---------- utilidades de dibujo ----------
function semilla(n) { let s = n >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296) }
const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h) }
const spr = (g, im, sx, sy, w, h, x, y, voltea = false) => { if (!im) return; if (!voltea) { g.drawImage(im, sx, sy, w, h, Math.round(x), Math.round(y), w, h); return } g.save(); g.translate(Math.round(x) + w, Math.round(y)); g.scale(-1, 1); g.drawImage(im, sx, sy, w, h, 0, 0, w, h); g.restore() }
const brillo = (g, x, y, r, c, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2) }
// panel con textura de papel: relleno, motitas y una línea interior decorativa
function papel(g, { x, y, w, h }, fondo, mota, linea, r) {
  rect(g, fondo, x, y, w, h)
  for (let i = 0; i < w * h * 0.05; i++) rect(g, mota, x + r() * w, y + r() * h, 1, 1)
  if (linea) { rect(g, linea, x + 4, y + 4, w - 8, 1); rect(g, linea, x + 4, y + h - 5, w - 8, 1); rect(g, linea, x + 4, y + 4, 1, h - 8); rect(g, linea, x + w - 5, y + 4, 1, h - 8)
    for (const [cx, cy] of [[x + 4, y + 4], [x + w - 7, y + 4], [x + 4, y + h - 7], [x + w - 7, y + h - 7]]) rect(g, linea, cx, cy, 3, 3) }
}
// marco de tablas de madera (con vetas) y placas doradas en las esquinas
function marcoMadera(g, { x, y, w, h }, r) {
  const t = 6, M = ['#5b3424', '#8a5634', '#a86c3f', '#c58a52']
  const tabla = (bx, by, bw, bh) => { rect(g, M[0], bx, by, bw, bh); rect(g, M[2], bx + 1, by + 1, bw - 2, bh - 2); rect(g, M[3], bx + 1, by + 1, bw - 2, 1); for (let i = 0; i < bw * bh * 0.08; i++) rect(g, M[1], bx + 1 + r() * (bw - 2), by + 2 + r() * (bh - 3), 2, 1) }
  tabla(x - t, y - t, w + t * 2, t); tabla(x - t, y + h, w + t * 2, t); tabla(x - t, y, t, h); tabla(x + w, y, t, h)
  for (const [px, py] of [[x - t - 1, y - t - 1], [x + w - 1, y - t - 1], [x - t - 1, y + h - 1], [x + w - 1, y + h - 1]]) {
    rect(g, '#6b4a1c', px, py, t + 2, t + 2); rect(g, '#d9a24a', px + 1, py + 1, t, t); rect(g, '#ffe39a', px + 1, py + 1, t, 1); rect(g, '#6b4a1c', px + 3, py + 3, 2, 2)
  }
}
// marco de bloques de piedra con musgo
function marcoPiedra(g, { x, y, w, h }, r, { piedra = ['#3b3f35', '#7d8170', '#9a9e8a', '#b8bba6'], musgo = ['#2f6b3a', '#5fae5a'] } = {}) {
  const t = 7
  const bloques = (bx, by, bw, bh, horiz) => {
    rect(g, piedra[0], bx, by, bw, bh)
    let p = 0; const largo = horiz ? bw : bh
    while (p < largo) { const l = Math.min(largo - p, 9 + Math.floor(r() * 8)); const [qx, qy, qw, qh] = horiz ? [bx + p + 1, by + 1, l - 1, bh - 2] : [bx + 1, by + p + 1, bw - 2, l - 1]; rect(g, piedra[r() < 0.5 ? 1 : 2], qx, qy, qw, qh); rect(g, piedra[3], qx, qy, qw, 1); p += l }
    for (let i = 0; i < largo * 0.5; i++) { const k = r() * largo; const [mx, my] = horiz ? [bx + k, by + (r() < 0.6 ? 0 : bh - 2)] : [bx + (r() < 0.5 ? 0 : bw - 2), by + k]; rect(g, musgo[r() < 0.6 ? 0 : 1], mx, my, 2, 2) }
  }
  bloques(x - t, y - t, w + t * 2, t, true); bloques(x - t, y + h, w + t * 2, t, true); bloques(x - t, y, t, h, false); bloques(x + w, y, t, h, false)
}
// enredadera que sigue una lista de puntos, con hojas alternadas (y flores si se pide)
function enredadera(g, pts, r, { hoja = ['#2f6b3a', '#6fbf63'], tallo = '#3c5a2a', flor = null } = {}) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay))
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, y = ay + ((by - ay) * k) / n + Math.sin((x + ay) * 0.35) * 1.2
      rect(g, tallo, x, y, 1, 1)
      if (k % 5 === 0) { const s = (k / 5) % 2 ? -1 : 1; rect(g, hoja[0], x + s, y - 2, 2, 2); rect(g, hoja[1], x + s, y - 2, 1, 1) }
      if (flor && k % 17 === 8) { rect(g, flor, x - 1, y - 1, 3, 3); rect(g, '#ffe9a6', x, y, 1, 1) }
    }
  }
}
// columna de piedra del pack, estirada repitiendo el fuste para cubrir de «arriba» a «abajo»
function columna(g, im, x, arriba, abajo) {
  if (!im) return
  const sx = 8, sy = 13, w = 17, cap = 11, base = 10, fuste = 49 - cap - base
  spr(g, im, sx, sy, w, cap, x, arriba)
  for (let y = arriba + cap; y < abajo - base; y += fuste) spr(g, im, sx, sy + cap, w, Math.min(fuste, abajo - base - y), x, y)
  spr(g, im, sx, sy + 49 - base, w, base, x, abajo - base)
}
// farol colgado de un soporte (sprite encendido del farol de la calle) y su halo
function farol(g, im, x, y, lado, color, ganchoX) {
  rect(g, '#3a2418', Math.min(x + 5, ganchoX), y - 7, Math.abs(ganchoX - (x + 5)) + 1, 2) // brazo
  rect(g, '#3a2418', x + 5, y - 6, 1, 6) // cadena
  brillo(g, x + 5, y + 7, 22, color, 0.45)
  spr(g, im, 36, 2, 11, 14, x, y, lado > 0)
}
const LUCES = { calida: '255,200,110', verde: '160,255,140', cian: '140,230,255' }
const hongoG = (g, im, color, x, y, voltea) => spr(g, im, 40, color * 48 + 20, 15, 24, x, y, voltea) // hongo mediano (color: 0 rojo, 1 rosa, 2 azul, 3 verde, 4 morado, 5 naranja)
const hongoC = (g, im, color, x, y) => spr(g, im, 12, color * 48 + 37, 9, 9, x, y)
const florP = (g, im, col, x, y) => spr(g, im, col * 16, 64, 16, 16, x, y) // flores de la fila 4 de la hoja de props

// ---------- las tres tarjetas ----------
const DIBUJOS = {
  pueblo(g, S, r) {
    const P = PANEL
    papel(g, P, '#f6e7c4', '#ead6a8', '#d9b77a', r)
    marcoMadera(g, P, r)
    // techo de casita sobre el centro, con ventana y veleta
    const cx = 160, top = 7, base = P.y - 5
    // chimenea (detrás del tejado) con una bocanada de humo
    rect(g, '#4a2a1c', cx + 18, top - 1, 8, 12); rect(g, '#a8552e', cx + 19, top, 6, 10); rect(g, '#6b3a22', cx + 17, top - 2, 10, 3); rect(g, '#c58a52', cx + 18, top - 2, 8, 1)
    for (const [hx, hy, hr] of [[cx + 24, top - 4, 1], [cx + 28, top - 5, 2], [cx + 33, top - 6, 1]]) { rect(g, 'rgba(240,235,225,.75)', hx - hr, hy - hr, hr * 2 + 1, hr * 2 + 1) }
    // tejado a dos aguas: tejas en hileras desfasadas, borde oscuro y cumbrera clara
    for (let y = top; y <= base; y++) {
      const half = 3 + (y - top) * 3, fila = Math.floor((y - top) / 3)
      rect(g, '#4a1e12', cx - half - 1, y, half * 2 + 2, 1)
      rect(g, (y - top) % 3 === 2 ? '#7a3520' : (fila % 2 ? '#a8502e' : '#b85c34'), cx - half, y, half * 2, 1)
      if ((y - top) % 3 !== 2) for (let x = cx - half + ((fila % 2) * 3); x < cx + half; x += 6) rect(g, '#8a3f24', x, y, 1, 1)
    }
    rect(g, '#e08a5a', cx - 2, top, 4, 1); rect(g, '#4a1e12', cx - 1, top - 1, 2, 1)
    // ventanita redonda bajo la cumbrera, con luz cálida
    brillo(g, cx, top + 10, 9, LUCES.calida, 0.35)
    rect(g, '#4a2a1c', cx - 3, top + 6, 6, 8); rect(g, '#4a2a1c', cx - 4, top + 7, 8, 6); rect(g, '#ffd98a', cx - 3, top + 7, 6, 6); rect(g, '#fff1c4', cx - 2, top + 8, 2, 2); rect(g, '#4a2a1c', cx, top + 7, 1, 6); rect(g, '#4a2a1c', cx - 3, top + 10, 6, 1)
    // veleta (gallito) sobre la punta
    rect(g, '#3a2418', cx, top - 3, 1, 3); rect(g, '#a8552e', cx - 3, top - 5, 5, 2); rect(g, '#a8552e', cx + 1, top - 6, 2, 1); rect(g, '#d9a24a', cx - 4, top - 5, 1, 1)
    enredadera(g, [[cx - 62, base + 4], [cx - 48, base], [cx - 40, base + 2]], r, { flor: '#f49ac1' }); enredadera(g, [[cx + 40, base + 2], [cx + 50, base], [cx + 64, base + 4]], r, { flor: '#f49ac1' })
    // faroles colgados a los lados
    farol(g, S.farol, 14, 40, -1, LUCES.calida, P.x - 6); farol(g, S.farol, ANCHO - 25, 40, 1, LUCES.calida, P.x + P.w + 6)
    // flores rosadas en la esquina de arriba a la izquierda y abajo; espigas y barril abajo a la derecha
    for (const [x, y] of [[P.x - 10, P.y - 14], [P.x + 2, P.y - 16], [P.x + 14, P.y - 13]]) florP(g, S.props, 11, x, y)
    enredadera(g, [[P.x - 4, P.y - 4], [P.x + 26, P.y - 6]], r, { flor: '#f49ac1' })
    enredadera(g, [[P.x + P.w + 4, P.y + 8], [P.x + P.w + 6, P.y + 40]], r, { flor: '#f49ac1' })
    // cerquita de madera abajo a la izquierda
    for (let i = 0; i < 4; i++) { rect(g, '#4a2a1c', P.x - 2 + i * 6, P.y + P.h - 14, 4, 16); rect(g, '#a86c3f', P.x - 1 + i * 6, P.y + P.h - 13, 2, 14) }
    rect(g, '#4a2a1c', P.x - 2, P.y + P.h - 9, 22, 3); rect(g, '#c58a52', P.x - 2, P.y + P.h - 9, 22, 1)
    florP(g, S.props, 15, P.x + 18, P.y + P.h - 8); florP(g, S.props, 11, P.x - 12, P.y + P.h - 6)
    spr(g, S.barril, 40, 7, 14, 20, P.x + P.w - 12, P.y + P.h - 12)
    rect(g, '#7a5a34', P.x + P.w - 26, P.y + P.h - 4, 12, 8); rect(g, '#c9a66b', P.x + P.w - 25, P.y + P.h - 3, 10, 6); rect(g, '#e8cf95', P.x + P.w - 23, P.y + P.h - 5, 6, 2) // costal
    // separador: barra dorada con un farolito al centro (bajo el título)
    const ly = P.y + 34
    rect(g, '#8a5a1c', P.x + 30, ly, P.w - 60, 3); rect(g, '#e2b24e', P.x + 31, ly + 1, P.w - 62, 1)
    for (const s of [-1, 1]) { rect(g, '#c98a3c', 160 + s * 12 - 2, ly - 1, 4, 5); rect(g, '#d9a24a', P.x + (s < 0 ? 24 : P.w - 28), ly - 1, 4, 5) }
    spr(g, S.farol, 36, 2, 11, 14, 155, ly - 6)
  },

  bosque(g, S, r) {
    const P = PANEL
    papel(g, P, '#8f9156', '#7f8148', '#6f7240', r)
    marcoPiedra(g, P, r, { piedra: ['#2d2a20', '#5d4a32', '#7a6244', '#9a7f58'], musgo: ['#2f6b3a', '#6fbf63'] })
    // enredaderas por el borde de arriba y en las esquinas del papel
    enredadera(g, [[P.x - 4, P.y - 5], [P.x + 60, P.y - 7], [P.x + 120, P.y - 4], [P.x + 180, P.y - 7], [P.x + P.w + 4, P.y - 5]], r)
    enredadera(g, [[P.x + 6, P.y + 6], [P.x + 18, P.y + 12]], r, { hoja: ['#5d6e3a', '#7f8f4c'], tallo: '#5d6e3a' })
    enredadera(g, [[P.x + P.w - 6, P.y + 6], [P.x + P.w - 18, P.y + 12]], r, { hoja: ['#5d6e3a', '#7f8f4c'], tallo: '#5d6e3a' })
    // columnas cubiertas de enredadera a los lados
    columna(g, S.columna, 22, 14, 76); columna(g, S.columna, ANCHO - 39, 14, 76)
    enredadera(g, [[24, 70], [36, 56], [25, 42], [27, 26]], r); enredadera(g, [[ANCHO - 26, 70], [ANCHO - 38, 54], [ANCHO - 27, 40], [ANCHO - 28, 24]], r)
    farol(g, S.farol, 3, 34, -1, LUCES.verde, 22); farol(g, S.farol, ANCHO - 14, 34, 1, LUCES.verde, ANCHO - 22)
    // hongos, slime y mariposa en las esquinas de abajo
    hongoG(g, S.hongo, 2, 4, 50); hongoG(g, S.hongo, 4, 14, 38); hongoG(g, S.hongo, 0, P.x + 6, P.y + P.h - 18); hongoC(g, S.hongo, 0, P.x + 22, P.y + P.h - 8)
    spr(g, S.slime, 0, 0, 32, 32, P.x + 26, P.y + P.h - 22)
    hongoG(g, S.hongo, 0, P.x + P.w - 22, P.y + P.h - 18, true); hongoG(g, S.hongo, 4, P.x + P.w - 34, P.y + P.h - 16); hongoC(g, S.hongo, 5, ANCHO - 18, 44)
    spr(g, S.mariposa, 0, 6 * 16, 16, 16, P.x + P.w - 26, P.y + 6)
    for (const [x, y] of [[8, 36], [ANCHO - 14, 34], [P.x + 30, P.y + P.h - 2]]) florP(g, S.props, 12, x, y)
    // separador: rama con hojas y un honguito al centro
    const ly = P.y + 34
    enredadera(g, [[P.x + 30, ly], [160, ly + 1], [P.x + P.w - 30, ly]], r, { tallo: '#6b4426' })
    rect(g, '#6b4426', P.x + 30, ly + 1, P.w - 60, 1)
    hongoC(g, S.hongo, 0, 156, ly - 6)
  },

  manantial(g, S, r) {
    const P = PANEL
    papel(g, P, '#a3a68f', '#94977f', '#868a72', r)
    { const gr = g.createRadialGradient(160, P.y + 30, 10, 160, P.y + 30, 140); gr.addColorStop(0, 'rgba(180,240,255,.18)'); gr.addColorStop(1, 'rgba(180,240,255,0)'); g.fillStyle = gr; g.fillRect(P.x, P.y, P.w, P.h) }
    marcoPiedra(g, P, r)
    // arco de piedra sobre el centro, con la piedra clave y un cristal con alitas de hada
    const cx = 160, cy = P.y + 2, R1 = 30, R2 = 22
    for (let y = cy - R1; y <= cy; y++) for (let x = cx - R1; x <= cx + R1; x++) { const d = Math.hypot(x - cx, (y - cy) * 1.15); if (d <= R1 && d >= R2) { const a = Math.atan2(y - cy, x - cx), bloque = Math.floor((a + Math.PI) / 0.32) % 2; rect(g, d > R1 - 1.2 || d < R2 + 1 ? '#3b3f35' : bloque ? '#8d917e' : '#a5a993', x, y, 1, 1) } }
    for (let y = cy - R2 + 1; y <= cy; y++) for (let x = cx - R2 + 1; x < cx + R2; x++) if (Math.hypot(x - cx, (y - cy) * 1.15) < R2 - 1) rect(g, '#1c2a33', x, y, 1, 1) // hueco del arco
    rect(g, '#3b3f35', cx - 6, cy - R1 - 4, 12, 9); rect(g, '#b8bba6', cx - 5, cy - R1 - 3, 10, 7); rect(g, '#8d917e', cx - 3, cy - R1 - 1, 6, 3) // piedra clave
    for (const s of [-1, 1]) { rect(g, '#3b3f35', cx + s * (R1 + 4) - 4, cy - 8, 8, 8); rect(g, '#9a9e8a', cx + s * (R1 + 4) - 3, cy - 7, 6, 6) } // remates
    brillo(g, cx, cy - 10, 26, LUCES.cian, 0.55)
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) rect(g, 'rgba(230,250,255,.75)', cx + s * (6 + i), cy - 14 + Math.abs(i - 2), 1, 4 - Math.abs(i - 2)) // alitas
    spr(g, S.decor, 16 * 4 + 3, 8, 10, 12, cx - 5, cy - 19); spr(g, S.decor, 16 * 1 + 3, 8, 10, 12, cx - 11, cy - 15); spr(g, S.decor, 16 * 4 + 3, 8, 10, 12, cx + 1, cy - 15)
    enredadera(g, [[P.x - 4, P.y - 5], [P.x + 40, P.y - 8], [cx - R1 - 6, P.y - 5]], r); enredadera(g, [[cx + R1 + 6, P.y - 5], [P.x + P.w - 40, P.y - 8], [P.x + P.w + 4, P.y - 5]], r)
    spr(g, S.agua, 96, 0, 16, 16, P.x + 6, P.y - 16) // loto arriba a la izquierda
    hongoG(g, S.hongo, 2, P.x + P.w - 36, P.y - 22); hongoC(g, S.hongo, 4, P.x + P.w - 22, P.y - 9)
    // columnas, enredaderas con flores y faroles dorados
    columna(g, S.columna, 22, 12, 74); columna(g, S.columna, ANCHO - 39, 12, 74)
    enredadera(g, [[24, 68], [36, 54], [25, 40], [27, 24]], r, { flor: '#f49ac1' }); enredadera(g, [[ANCHO - 26, 68], [ANCHO - 38, 52], [ANCHO - 27, 38], [ANCHO - 28, 22]], r, { flor: '#f49ac1' })
    farol(g, S.farol, 3, 32, -1, LUCES.calida, 22); farol(g, S.farol, ANCHO - 14, 32, 1, LUCES.calida, ANCHO - 22)
    // cascaditas a los lados que caen en pocitas con nenúfares
    for (const x of [14, ANCHO - 18]) {
      for (let y = 46; y < 70; y++) { rect(g, y % 4 === 0 ? '#e8fbff' : '#7fd6f5', x, y, 4, 1); rect(g, '#bff0ff', x + 1, y, 1, 1) }
      g.fillStyle = '#3f8fc9'; g.beginPath(); g.ellipse(x + 2, 72, 13, 4, 0, 0, 7); g.fill(); rect(g, '#bff0ff', x - 6, 70, 16, 1)
      spr(g, S.agua, 48, 0, 16, 16, x - 12, 62); spr(g, S.agua, 96, 0, 16, 16, x + 4, 62)
    }
    // hongos que brillan y cristales en las esquinas de abajo
    brillo(g, P.x + 16, P.y + P.h - 10, 22, LUCES.cian, 0.4); brillo(g, P.x + P.w - 18, P.y + P.h - 10, 22, '255,170,230', 0.35)
    hongoG(g, S.hongo, 2, P.x + 4, P.y + P.h - 19); hongoG(g, S.hongo, 4, P.x + 16, P.y + P.h - 18); spr(g, S.decor, 16 * 1 + 3, 8, 10, 12, P.x + 32, P.y + P.h - 12)
    hongoG(g, S.hongo, 1, P.x + P.w - 22, P.y + P.h - 19, true); hongoG(g, S.hongo, 5, P.x + P.w - 34, P.y + P.h - 16); spr(g, S.decor, 16 * 4 + 3, 8, 10, 12, P.x + P.w - 46, P.y + P.h - 12)
    // separador: ondas de agua con un cristal al centro
    const ly = P.y + 35
    for (let x = P.x + 30; x < P.x + P.w - 30; x++) { if (Math.abs(x - 160) < 7) continue; const y = ly + Math.round(Math.sin(x * 0.28) * 1.5); rect(g, '#5cc7ec', x, y, 1, 2); if (x % 9 === 0) rect(g, '#e8fbff', x, y - 1, 2, 1) }
    spr(g, S.decor, 16 * 4 + 3, 8, 10, 12, 155, ly - 6)
  },

  // soleado: papel color arena, marco de tablas de muelle, palmeras a los lados, olas abajo, conchas, estrellas y una gaviota
  playa(g, S, r) {
    const P = PANEL
    papel(g, P, '#f8e2b0', '#efd197', '#e2b56e', r)
    { const gr = g.createRadialGradient(160, P.y + 10, 8, 160, P.y + 10, 150); gr.addColorStop(0, 'rgba(255,250,220,.35)'); gr.addColorStop(1, 'rgba(255,250,220,0)'); g.fillStyle = gr; g.fillRect(P.x, P.y, P.w, P.h) }
    marcoMadera(g, P, r)
    // sol sobre el centro, con rayos
    const cx = 160, cy = 10
    brillo(g, cx, cy, 24, '255,220,120', 0.55)
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; for (let k = 9; k < 13; k++) rect(g, '#ffcf4a', cx + Math.cos(a) * k, cy + Math.sin(a) * k * 0.9, 1, 1) }
    g.fillStyle = '#e8932e'; g.beginPath(); g.arc(cx, cy, 7, 0, 7); g.fill(); g.fillStyle = '#ffd25a'; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill(); rect(g, '#fff1b0', cx - 3, cy - 4, 3, 2)
    // cuerda de muelle por el borde de arriba
    for (let x = P.x - 4; x < P.x + P.w + 4; x++) { const y = P.y - 4 + Math.round(Math.sin(x * 0.12) * 1.5); rect(g, (x >> 1) % 2 ? '#c9a66b' : '#9b7a46', x, y, 1, 2) }
    // palmeras a los lados (del pack) y olas que llegan a la arena por abajo
    spr(g, S.palmera, 2 * 32, 0, 32, 48, 4, 26); spr(g, S.palmera, 5 * 32, 0, 32, 48, ANCHO - 36, 24, true)
    for (const [x0, x1] of [[0, P.x - 8], [P.x + P.w + 8, ANCHO]]) for (let x = x0; x < x1; x++) { const y = 70 + Math.round(Math.sin(x * 0.3) * 1.2); rect(g, '#3aa8e0', x, y + 1, 1, ALTO - y); rect(g, '#e8fbff', x, y, 1, 1); if (x % 7 === 0) rect(g, '#bff0ff', x, y + 4, 2, 1) }
    // gaviota volando arriba a la derecha y otra posada en la esquina
    spr(g, S.gaviota, 16, 16, 16, 16, P.x + P.w - 30, 2, true); spr(g, S.gaviota, 0, 0, 16, 16, P.x - 14, P.y - 16)
    // salvavidas colgado, conchas y estrellas en las esquinas de abajo
    spr(g, S.salvavidas, 38, 10, 20, 19, P.x + P.w - 10, P.y + 2)
    spr(g, S.coral, 0, 0, 16, 16, P.x + 4, P.y + P.h - 14); spr(g, S.coral, 16, 48, 16, 16, P.x + 18, P.y + P.h - 10)
    spr(g, S.coral, 0, 48, 16, 16, P.x + P.w - 20, P.y + P.h - 14); spr(g, S.coral, 16, 16, 16, 16, P.x + P.w - 34, P.y + P.h - 10)
    spr(g, S.props, 9 * 16, 8 * 16, 16, 16, P.x - 12, P.y + P.h - 10); spr(g, S.props, 11 * 16, 9 * 16, 16, 16, P.x + P.w - 2, P.y + P.h - 12)
    // separador: ola con una concha al centro
    const ly = P.y + 35
    for (let x = P.x + 30; x < P.x + P.w - 30; x++) { if (Math.abs(x - 160) < 7) continue; const y = ly + Math.round(Math.sin(x * 0.28) * 1.5); rect(g, '#3aa8e0', x, y, 1, 2); if (x % 9 === 0) rect(g, '#e8fbff', x, y - 1, 2, 1) }
    spr(g, S.coral, 16, 48, 16, 16, 152, ly - 8)
  },
}

// dibuja la tarjeta de un tema en un lienzo nuevo (null si el tema no tiene dibujo)
export async function dibujaTarjeta(tema) {
  const dib = DIBUJOS[tema]; if (!dib) return null
  const S = await precargaArte()
  const c = document.createElement('canvas'); c.width = ANCHO; c.height = ALTO
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false
  dib(g, S, semilla(tema.length * 977 + 13))
  return c
}
