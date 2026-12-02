// Fondo cinematográfico: un mundo de 16 bits con vida propia (héroe, aldeanos, enemigos, fogata, río, ciclo día/noche).
// Arte: Pixel Crawler (Anokolisa). El suelo, el río, el puente y las casas se arman por código con piezas del pack.
const PACK = './pueblo/pack/'
const cv = document.getElementById('mundo')
const ctx = cv.getContext('2d')
const Q = new URLSearchParams(location.search)

// ============ utilidades ============
const cargar = (ruta) => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('No cargó ' + ruta)); i.src = PACK + ruta })
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
function pixeles(img) { const c = lienzo(img.width, img.height); const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height).data }
function semilla(n) { let s = n >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296) }
const lerp = (a, b, t) => a + (b - a) * t
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
function hash(x, y) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
function ruido(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, s = (t) => t * t * (3 - 2 * t)
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1)
  return a + (b - a) * s(xf) + (c - a) * s(yf) + (a - b - c + d) * s(xf) * s(yf)
}
const fbm = (x, y) => ruido(x, y) * 0.55 + ruido(x * 2.1, y * 2.1) * 0.3 + ruido(x * 4.3, y * 4.3) * 0.15
const rgb = (s) => { const h = parseInt(s.slice(1), 16); return [(h >> 16) & 255, (h >> 8) & 255, h & 255] }

/** Hoja de animación: cuadros cuadrados (ancho de cuadro = alto de la imagen salvo que se indique). `pie` = fila más baja con píxeles. */
async function hoja(ruta, cw) {
  const img = await cargar(ruta), ch = img.height, d = pixeles(img)
  cw = cw ?? ch
  let pie = 0, tope = ch
  for (let y = 0; y < ch; y++) for (let x = 0; x < img.width; x++) if (d[(y * img.width + x) * 4 + 3] > 8) { if (y > pie) pie = y; if (y < tope) tope = y }
  return { img, cw, ch, n: Math.max(1, Math.floor(img.width / cw)), pie, tope }
}
/** Recortes por componentes conexos: saca cada árbol/arbusto/roca de una hoja que trae muchos. */
function recortes(img, minW = 4, minH = 4) {
  const d = pixeles(img), W = img.width, H = img.height, vis = new Uint8Array(W * H), res = []
  for (let y0 = 0; y0 < H; y0++) for (let x0 = 0; x0 < W; x0++) {
    const i0 = y0 * W + x0
    if (vis[i0] || d[i0 * 4 + 3] < 9) continue
    let x1 = x0, x2 = x0, y1 = y0, y2 = y0, n = 0; const pila = [i0]; vis[i0] = 1
    while (pila.length) {
      const i = pila.pop(), x = i % W, y = (i - x) / W; n++
      if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
        const j = ny * W + nx; if (!vis[j] && d[j * 4 + 3] > 8) { vis[j] = 1; pila.push(j) }
      }
    }
    const w = x2 - x1 + 1, h = y2 - y1 + 1
    if (w >= minW && h >= minH) res.push({ img, sx: x1, sy: y1, w, h, llenado: n / (w * h), ...colorMedio(d, W, x1, y1, w, h) })
  }
  return res.sort((a, b) => Math.round(a.sy / 40) - Math.round(b.sy / 40) || a.sx - b.sx)
}
function colorMedio(d, W, x0, y0, w, h) { let r = 0, g = 0, b = 0, n = 0; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const i = (y * W + x) * 4; if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ } } n ||= 1; return { cr: r / n, cg: g / n, cb: b / n } }
const pintaRecorte = (g, r, x, y, alfa = 1) => { g.globalAlpha = alfa; g.drawImage(r.img, r.sx, r.sy, r.w, r.h, Math.round(x - r.w / 2), Math.round(y - r.h), r.w, r.h); g.globalAlpha = 1 }
/** Viste el cuerpo base: recolorea cada píxel de piel según su zona (pelo, túnica, cinturón, pantalón, botas) CONSERVANDO el sombreado original. */
function vestir(h, dir = 'Down') {
  const c = lienzo(h.img.width, h.img.height), x = c.getContext('2d'); x.drawImage(h.img, 0, 0)
  const id = x.getImageData(0, 0, c.width, c.height), d = id.data, W = c.width, alto = h.pie - h.tope + 1
  const pal = {
    pelo: [[44, 28, 20], [74, 48, 30], [112, 76, 46]], tunica: [[34, 78, 140], [52, 112, 190], [96, 160, 226]], cuello: [[120, 28, 36], [196, 52, 58], [244, 120, 100]],
    cinto: [[52, 30, 16], [96, 60, 30], [150, 100, 48]], pantalon: [[48, 38, 32], [78, 62, 50], [112, 92, 72]], bota: [[26, 16, 10], [52, 34, 22], [84, 58, 36]], hebilla: [[190, 150, 40], [250, 210, 80], [255, 236, 140]],
  }
  const tono = (p, L) => p[L < 0.38 ? 0 : L < 0.72 ? 1 : 2]
  for (let y = 0; y < c.height; y++) {
    const f = (y - h.tope) / alto
    for (let cx0 = 0; cx0 < W; cx0 += h.cw) {
      // centro del torso de este cuadro (para separar manos de mangas)
      let sx = 0, n = 0; const yt = h.tope + Math.round(alto * 0.5)
      for (let xx = cx0; xx < cx0 + h.cw; xx++) if (d[(yt * W + xx) * 4 + 3] > 8) { sx += xx; n++ }
      const mid = n ? sx / n : cx0 + h.cw / 2
      for (let xx = cx0; xx < cx0 + h.cw; xx++) {
        const i = (y * W + xx) * 4; if (d[i + 3] < 9) continue
        const r = d[i], g = d[i + 1], bl = d[i + 2], L = (0.3 * r + 0.59 * g + 0.11 * bl) / 255
        const piel = r > g && g > bl && L > 0.34 // las líneas oscuras del contorno y los ojos se dejan tal cual
        if (!piel) continue
        const lado = Math.abs(xx - mid)
        let col = null
        if (f < (dir === 'Down' ? 0.23 : 0.1)) col = tono(pal.pelo, L * 1.1)
        else if (f < 0.16 && dir !== 'Down') col = tono(pal.pelo, L)
        else if (dir === 'Up' && f < 0.36) col = tono(pal.pelo, L)
        else if (dir === 'Side' && f < 0.3 && lado > 1) col = tono(pal.pelo, L * 0.9)
        else if (f >= 0.355 && f < 0.395) col = tono(pal.cuello, L)
        else if (f >= 0.395 && f < 0.6) col = (f > 0.52 && lado > 4.5) ? null : tono(pal.tunica, L)
        else if (f >= 0.6 && f < 0.66) col = (lado < 1.5 && dir === 'Down') ? tono(pal.hebilla, L) : tono(pal.cinto, L)
        else if (f >= 0.66 && f < 0.76) col = tono(pal.tunica, L * 0.85)
        else if (f >= 0.76 && f < 0.9) col = tono(pal.pantalon, L)
        else if (f >= 0.9) col = tono(pal.bota, L)
        if (col) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2] }
      }
    }
  }
  // ---- capa: detrás del cuerpo (perfil), en los hombros (frente) o cubriendo la espalda (de espaldas) ----
  const capa = [[92, 20, 30], [150, 34, 46], [206, 64, 70]], contorno = [48, 12, 18]
  const marca = new Uint8Array(c.width * c.height)
  for (let cx0 = 0, fr = 0; cx0 < W; cx0 += h.cw, fr++) {
    let sx = 0, n = 0; const yt = h.tope + Math.round(alto * 0.5)
    for (let xx = cx0; xx < cx0 + h.cw; xx++) if (d[(yt * W + xx) * 4 + 3] > 8) { sx += xx; n++ }
    const mid = n ? sx / n : cx0 + h.cw / 2
    for (let y = h.tope; y <= h.pie; y++) {
      const f = (y - h.tope) / alto
      if (f < 0.4 || f > 0.84) continue
      for (let xx = cx0; xx < cx0 + h.cw; xx++) {
        const i = (y * W + xx) * 4, vacio = d[i + 3] < 9, lado = xx - mid
        let pinta = false
        if (dir === 'Side') { const ancho = 2.5 + (f - 0.4) * 11 + Math.sin(fr * 1.3 + f * 10) * 1.1; pinta = vacio && lado < -3.2 && lado > -3.2 - ancho }
        else if (dir === 'Down') pinta = vacio && Math.abs(lado) > 3.6 && Math.abs(lado) < 6 && f < 0.72
        else if (dir === 'Up') { const ancho = 4.2 + (f - 0.4) * 5; pinta = Math.abs(lado) < ancho }
        if (!pinta) continue
        const L = vacio ? 0.5 + 0.35 * Math.sin((xx + fr * 2) * 0.9 + f * 14) : (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255
        const col = capa[L < 0.4 ? 0 : L < 0.72 ? 1 : 2]
        d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; marca[y * W + xx] = 1
      }
    }
  }
  // contorno oscuro de la capa donde toca el vacío
  for (let y = 1; y < c.height - 1; y++) for (let xx = 1; xx < W - 1; xx++) {
    if (!marca[y * W + xx]) continue
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = ((y + dy) * W + xx + dx) * 4; if (d[j + 3] < 9) { const i = (y * W + xx) * 4; d[i] = contorno[0]; d[i + 1] = contorno[1]; d[i + 2] = contorno[2]; break } }
  }
  x.putImageData(id, 0, 0)
  return { ...h, img: c }
}
function pintaCuadro(h, f, x, y, volteo = false, alfa = 1) {
  ctx.save(); if (alfa < 1) ctx.globalAlpha = alfa
  ctx.translate(Math.round(x), Math.round(y - h.pie)); if (volteo) ctx.scale(-1, 1)
  ctx.drawImage(h.img, (Math.floor(f) % h.n) * h.cw, 0, h.cw, h.ch, -h.cw / 2, 0, h.cw, h.ch)
  ctx.restore()
}

// ============ geografía ============
const MW = 2800, MH = 1500
const RIO = [[1390, -80], [1345, 260], [1405, 520], [1400, 760], [1335, 1000], [1385, 1300], [1360, 1580]]
const semiancho = (y) => 34 + 8 * Math.sin(y / 110)
function rioX(y) { for (let i = 0; i < RIO.length - 1; i++) { const [x1, y1] = RIO[i], [x2, y2] = RIO[i + 1]; if (y >= y1 && y <= y2) return lerp(x1, x2, (y - y1) / (y2 - y1)) } return RIO[RIO.length - 1][0] }
function distSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1; let t = ((px - ax) * dx + (py - ay) * dy) / l; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) }
const distPoli = (px, py, pts) => { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) m = Math.min(m, distSeg(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return m }
const distRio = (px, py) => distPoli(px, py, RIO) - semiancho(py)

const CASAS = [{ x: 330, pared: 'crema', techo: 0, persiana: true, nombre: 'Proyectos' }, { x: 620, pared: 'tablas', techo: 1, puertaLlana: true, flores: ['#f2c744', '#fff', '#f2c744'], nombre: 'Sobre mí' }, { x: 910, pared: 'ladrillo', techo: 0, flores: ['#8a6ae8', '#f08ad0', '#fff'], nombre: 'Contacto' }]
const BASE_CASA = 470
const CAMINOS = [ // [puntos, semiancho]
  [[[180, 540], [1330, 540]], 14], [[[620, 540], [620, 640]], 12], [[[CASAS[0].x, 478], [CASAS[0].x, 540]], 11], [[[CASAS[1].x, 478], [CASAS[1].x, 540]], 11], [[[CASAS[2].x, 478], [CASAS[2].x, 540]], 11],
  [[[620, 640], [470, 745]], 10], [[[620, 647], [1330, 647]], 11], [[[1470, 647], [1760, 647], [1790, 735]], 11], [[[1790, 735], [1960, 800], [2150, 1010]], 9],
  [[[1330, 540], [1318, 410]], 9], [[[620, 640], [660, 1100]], 9], [[[1790, 735], [2050, 640], [2300, 600]], 8],
]
const CLAROS = [ // elipses sin árboles: [cx, cy, rx, ry]
  [700, 620, 640, 330], [1790, 735, 300, 210], [2150, 1030, 260, 170], [655, 1140, 230, 140], [1318, 420, 40, 50], [1400, 647, 120, 70],
]
const enClaro = (x, y) => { let m = 0; for (const [cx, cy, rx, ry] of CLAROS) m = Math.max(m, 1 - suave(0.78, 1.15, Math.hypot((x - cx) / rx, (y - cy) / ry))); return m }
function distCamino(x, y) { let m = 1e9; for (const [pts, a] of CAMINOS) m = Math.min(m, distPoli(x, y, pts) - a); return m }

// ============ suelo, río y puente (se pintan una vez) ============
const P = { // paletas
  pasto: ['#2b5a27', '#366c2d', '#437f33', '#519238', '#62a444', '#74b650'].map(rgb),
  tierra: ['#86653f', '#9d7a4c', '#b28b57', '#c39f68'].map(rgb), rio: ['#2a68b0', '#3580c9', '#4896dc', '#6db3ec'].map(rgb),
  barro: rgb('#74512f'), orilla: rgb('#a9885a'), arena: rgb('#cdb27c'), piedra: ['#6e665d', '#857b6f', '#9c9183', '#b0a595'].map(rgb),
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
function crearSuelo() {
  const c = lienzo(MW, MH), g = c.getContext('2d'), img = g.createImageData(MW, MH), px = new Uint32Array(img.data.buffer)
  const B = 3, aguas = []
  const col = (a) => (255 << 24) | (a[2] << 16) | (a[1] << 8) | a[0]
  const cols = { pasto: P.pasto.map(col), tierra: P.tierra.map(col), rio: P.rio.map(col), barro: col(P.barro), orilla: col(P.orilla), arena: col(P.arena), piedra: P.piedra.map(col) }
  for (let by = 0; by < MH; by += B) for (let bx = 0; bx < MW; bx += B) {
    const x = bx + 1, y = by + 1, u = bayer(bx / B, by / B)
    let color
    const dr = distRio(x, y), ru = (fbm(x / 28, y / 28) - 0.5) * 7
    const dc = distCamino(x, y) + (fbm(x / 14 + 9, y / 14) - 0.5) * 7
    const enPlaza = ((x - 620) / 58) ** 2 + ((y - 640) / 36) ** 2 < 1
    if (dr + ru < 0) { // agua
      const n = fbm(x / 40, y / 22 + 3), v = Math.min(3, Math.floor(n * 4.6 + (u - 0.5) * 0.9))
      color = cols.rio[Math.max(0, v)]
      if (dr + ru > -3.5) color = cols.rio[0]
      if (hash(bx, by) < 0.012) aguas.push([x, y])
    } else if (dr + ru < 4) color = cols.barro
    else if (dr + ru < 9 && (u < 0.55 || fbm(x / 9, y / 9) > 0.5)) color = (dr + ru < 7) ? cols.orilla : cols.arena
    else if (enPlaza) { color = cols.piedra[Math.min(3, ((hash(bx >> 3, by >> 2) * 3) | 0) + ((bx / B) % 4 === 0 || (by / B) % 3 === 0 ? 0 : 1))] }
    else if (dc < 0) { const v = Math.min(3, Math.max(0, Math.floor(fbm(x / 20, y / 20) * 4.4 + (u - 0.5)))); color = dc < -2.5 ? cols.tierra[v] : cols.tierra[0] }
    else { // pasto: más oscuro y denso en el bosque, más claro en los claros
      const f = 1 - enClaro(x, y), n = fbm(x / 60, y / 60), m = fbm(x / 17 + 40, y / 17)
      const v = (1 - f) * 2.2 + n * 3.1 + (m - 0.5) * 1.1 + 0.35
      color = cols.pasto[Math.max(0, Math.min(5, Math.floor(v + (u - 0.5) * 0.95)))]
    }
    for (let j = 0; j < B; j++) { const o = (by + j) * MW + bx; for (let i = 0; i < B && bx + i < MW; i++) px[o + i] = color }
  }
  g.putImageData(img, 0, 0)
  return { c, aguas }
  function bayer(a, b) { return BAYER[(b & 3) * 4 + (a & 3)] / 16 }
}

function pintaPuente(g) {
  const y0 = 624, y1 = 672, cx = rioX(647), x0 = Math.round(cx - semiancho(647) - 20), x1 = Math.round(cx + semiancho(647) + 20)
  const O = '#24150c'
  g.fillStyle = '#00000040'; g.fillRect(x0, y1 - 2, x1 - x0, 7) // sombra sobre el agua
  for (let x = x0; x < x1; x += 6) { g.fillStyle = O; g.fillRect(x, y0, 7, y1 - y0); g.fillStyle = ((x - x0) / 6) % 2 ? '#8f6238' : '#a3733f'; g.fillRect(x, y0 + 1, 5, y1 - y0 - 2); g.fillStyle = '#6b4526'; g.fillRect(x, y0 + 1, 1, y1 - y0 - 2) }
  for (const yy of [y0 - 3, y1 - 5]) { g.fillStyle = O; g.fillRect(x0 - 4, yy, x1 - x0 + 8, 7); g.fillStyle = '#7b4f2b'; g.fillRect(x0 - 4, yy + 1, x1 - x0 + 8, 4); g.fillStyle = '#9a6a3a'; g.fillRect(x0 - 4, yy + 1, x1 - x0 + 8, 1) }
  for (let x = x0 - 2; x <= x1; x += 26) for (const yy of [y0 - 8, y1 - 10]) { g.fillStyle = O; g.fillRect(x, yy, 6, 14); g.fillStyle = '#7b4f2b'; g.fillRect(x + 1, yy + 1, 4, 12) }
}

// ============ casas (paredes y techos del pack + puerta y ventanas por código) ============
const PIEZA = { // recortes de Props.png (x, y, ancho, alto)
  puerta: [134, 27, 20, 37], puertaLlana: [102, 29, 20, 35], ventana: [101, 65, 22, 31], ventanaPersiana: [128, 65, 32, 31], ventana4: [37, 102, 22, 27], chimenea: [3, 73, 26, 56],
  maceta: [18, 160, 28, 12], arbusto: [50, 154, 28, 17], banca: [83, 160, 58, 32], farol: [4, 130, 8, 47],
}
function recortePieza(A, k) { const [sx, sy, w, h] = PIEZA[k]; return { img: A.propsImg, sx, sy, w, h } }
function crearCasa(tipo, A) {
  const WALL = { crema: 288, ladrillo: 480, tablas: 96 }[tipo.pared], techo = A.techos[tipo.techo], PW = 112, TH = 56
  const TOP = 34, w = 128, roofBottom = TOP + techo.h - 6, h = roofBottom + TH + 4
  const c = lienzo(w, h), g = c.getContext('2d')
  const pega = (k, x, y) => { const p = recortePieza(A, k); g.drawImage(p.img, p.sx, p.sy, p.w, p.h, Math.round(x), Math.round(y), p.w, p.h); return p }
  // chimenea (detrás del techo, asoma por arriba)
  pega('chimenea', 86, TOP - 22)
  // frontón bajo el techo
  g.fillStyle = '#24150c'; g.fillRect(8, roofBottom - 34, PW, 30); g.fillStyle = tipo.pared === 'tablas' ? '#4d321f' : '#e2cba8'; g.fillRect(9, roofBottom - 33, PW - 2, 28)
  g.drawImage(techo.img, techo.sx, techo.sy, techo.w, techo.h, 0, TOP, techo.w, techo.h)
  // paredes
  let x = (w - PW) / 2
  for (const ancho of [32, 32, 32, 16]) { g.drawImage(A.paredes, WALL, 184, ancho, TH, x, roofBottom, ancho, TH); x += ancho }
  // ventanas con maceteros de flores
  const vy = roofBottom + 9
  const ventana = (vx, k) => { const p = pega(k, vx, vy); pega('maceta', vx + p.w / 2 - 14, vy + p.h - 4); return [vx + p.w / 2, vy + p.h / 2] }
  const v1 = ventana(23, tipo.persiana ? 'ventanaPersiana' : 'ventana'), v2 = ventana(83, 'ventana')
  // flores en los maceteros
  const flores = tipo.flores ?? ['#e84a6a', '#f2c744', '#f08ad0']
  for (const [fx, fy] of [[v1[0], vy + 24], [v2[0], vy + 24]]) for (let i = -10; i <= 10; i += 4) { g.fillStyle = flores[(i + 10) / 4 % flores.length | 0]; g.fillRect(Math.round(fx + i), fy - 2 - ((i & 4) ? 1 : 0), 2, 2); g.fillStyle = '#3d8a3a'; g.fillRect(Math.round(fx + i), fy, 2, 1) }
  // puerta con herrajes, escalón y arbusto en maceta
  const dx = w / 2 - 10
  g.fillStyle = '#00000030'; g.fillRect(dx - 4, roofBottom + TH - 2, 28, 4)
  pega(tipo.puertaLlana ? 'puertaLlana' : 'puerta', dx, roofBottom + TH - 36)
  g.fillStyle = '#8c8c94'; g.fillRect(dx - 3, roofBottom + TH - 2, 26, 3); g.fillStyle = '#5a5a62'; g.fillRect(dx - 3, roofBottom + TH + 1, 26, 1)
  pega('arbusto', 2, roofBottom + TH - 15)
  pega('arbusto', w - 30, roofBottom + TH - 15)
  return { c, w, h, ventanas: [v1, v2], puerta: [w / 2, roofBottom + TH], chimenea: [86 + 13, TOP - 22] }
}

// ============ ensamblado del mundo ============
let A = null, suelo = null, objetos = [], particulas = [], luces = [], aldeanos = [], mobs = [], destellos = [], nubes = [], hojas = []
const heroe = { x: 620, y: 650, dir: 'Down', volteo: false, alfa: 1, accion: 'Idle', t: 0 }

function construirMundo() {
  const r = semilla(1234)
  const ya = []
  // casas
  CASAS.forEach((k, i) => { k.spr = A.casas[i]; objetos.push({ y: BASE_CASA, tipo: 'casa', k }) })
  // árboles: bosque denso fuera de los claros
  const bloque = new Map(), clave = (x, y) => ((x / 36) | 0) + ',' + ((y / 36) | 0)
  const libre = (x, y, d) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = bloque.get(((x / 36 | 0) + i) + ',' + ((y / 36 | 0) + j)); if (l) for (const o of l) if (Math.hypot(o.x - x, (o.y - y) * 1.3) < d) return false } return true }
  const cat = A.arboles
  let intentos = 0, n = 0
  while (intentos++ < 14000 && n < 520) {
    const x = r() * MW, y = 20 + r() * (MH + 40)
    if (enClaro(x, y) > 0.06 || distCamino(x, y) < 26 || distRio(x, y) < 14) continue
    if (CASAS.some((c) => Math.abs(x - c.x) < 90 && y > BASE_CASA - 150 && y < BASE_CASA + 40)) continue
    const rc = cat[Math.floor(r() * r() * cat.length * 0.999 + (r() < 0.5 ? r() * cat.length * 0.5 : 0)) % cat.length]
    const d = Math.max(18, rc.w * 0.42)
    if (!libre(x, y, d)) continue
    const o = { x, y, d }; const k = clave(x, y); (bloque.get(k) ?? bloque.set(k, []).get(k)).push(o)
    objetos.push({ y, tipo: 'arbol', x, rc, sombra: rc.w * 0.34 }); n++
  }
  // arbustos, rocas, tocones y flores en los bordes de los claros
  const suma = (lista, cant, cond, tipo, sombra = 0) => { let t = 0, k = 0; while (k++ < cant * 40 && t < cant) { const x = r() * MW, y = 30 + r() * (MH - 30); if (!cond(x, y)) continue; objetos.push({ y, tipo: 'prop', x, rc: lista[Math.floor(r() * lista.length)], sombra }); t++ } void tipo }
  const orilla = (x, y) => !(x > 380 && x < 640 && y > 740 && y < 890) && distCamino(x, y) > 16 && distRio(x, y) > 12 && !(y > BASE_CASA - 150 && y < BASE_CASA + 36 && CASAS.some((c) => Math.abs(x - c.x) < 74))
  const verdes = A.arbustos.filter((q) => q.cg > q.cr - 4); const mezcla = [...verdes, ...verdes, ...verdes, ...A.arbustos]; A.arbustos = mezcla
  suma(A.arbustos, 150, (x, y) => orilla(x, y) && enClaro(x, y) < 0.9 && r() < 0.8, 'arbusto', 9)
  suma(A.arbustos, 70, (x, y) => orilla(x, y) && enClaro(x, y) > 0.3, 'arbusto', 9)
  suma(A.rocas, 60, (x, y) => orilla(x, y) && distRio(x, y) > 6, 'roca', 8)
  suma(A.tocones, 24, (x, y) => orilla(x, y), 'tocon', 6)
  suma(A.hongos, 40, (x, y) => orilla(x, y) && enClaro(x, y) < 0.4, 'hongo', 3)
  // granja: cercado con cultivos
  const gx = 405, gy = 775 // esquina sup. izq. del cercado (68×80)
  objetos.push({ y: gy + 80, tipo: 'cerca', x: gx + 34, rc: A.cerco })
  for (let fila = 0; fila < 4; fila++) for (let col = 0; col < 4; col++) objetos.push({ y: gy + 18 + fila * 15, tipo: 'prop', x: gx + 14 + col * 14, rc: A.cultivos[(fila * 3 + col * 5) % A.cultivos.length], sombra: 0 })
  // más campo de cultivo sin cerca, a la derecha
  for (let fila = 0; fila < 3; fila++) for (let col = 0; col < 7; col++) objetos.push({ y: 790 + fila * 15, tipo: 'prop', x: 520 + col * 13, rc: A.cultivos[(fila * 2 + col) % A.cultivos.length], sombra: 0 })
  // campamento
  const fogata = { x: 1790, y: 735 }
  objetos.push({ y: fogata.y, tipo: 'fogata', x: fogata.x, f: 0 })
  luces.push({ x: fogata.x, y: fogata.y - 10, r: 170, c: '255,160,70', parpadeo: true })
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, x = fogata.x + Math.cos(a) * 46, y = fogata.y + Math.sin(a) * 22 + 6; objetos.push({ y, tipo: 'prop', x, rc: i % 2 ? A.tocones[i % A.tocones.length] : A.rocas[i % A.rocas.length], sombra: 7 }) }
  objetos.push({ y: 745, tipo: 'npc', x: 1745, yy: 745, hoja: A.caballero, f: 0, volteo: false })
  objetos.push({ y: 748, tipo: 'npc', x: 1842, yy: 748, hoja: A.picaro, f: 1.3, volteo: true })
  objetos.push({ y: 690, tipo: 'npc', x: 1795, yy: 690, hoja: A.mago, f: 2.1, volteo: false })
  // bancas, faroles, carteles y humo de chimenea junto a cada casa
  for (const k of CASAS) {
    objetos.push({ y: BASE_CASA + 22, tipo: 'prop', x: k.x + 78, rc: recortePieza(A, 'banca'), sombra: 14 })
    objetos.push({ y: BASE_CASA + 30, tipo: 'farol', x: k.x - 66, rc: recortePieza(A, 'farol') })
    luces.push({ x: k.x - 66, y: BASE_CASA - 10, r: 70, c: '255,196,100', ventana: true })
    objetos.push({ y: BASE_CASA + 36, tipo: 'cartel', x: k.x - 40, texto: k.nombre })
    objetos.push({ y: BASE_CASA - 40, tipo: 'humo', x: k.x - 64 + k.spr.chimenea[0], yy: BASE_CASA - k.spr.h + k.spr.chimenea[1] + 4, f: Math.random() * 4 })
  }
  // luces de las casas (de noche)
  for (const k of CASAS) for (const [vx, vy] of k.spr.ventanas) luces.push({ x: k.x - 64 + vx, y: BASE_CASA - k.spr.h + vy, r: 52, c: '255,205,110', ventana: true })
  // aldeanos que van y vienen por los caminos
  const a = (x1, x2, y, hoja, v, f) => aldeanos.push({ x: x1, x1, x2, y, hoja, v, f, volteo: false })
  a(250, 1250, 548, A.aldeana, 17, 0); a(1000, 300, 553, A.aldeana, 14, 3); a(700, 1300, 656, A.aldeana2, 15, 1); a(1550, 1740, 655, A.aldeana, 13, 2)
  // enemigos patrullando en el bosque (cada uno con su zona)
  const m = (z, tipo, i) => mobs.push({ tipo, x: z[0] + (i - 1) * 60, y: z[1] + ((i * 37) % 70) - 30, ancla: z, vx: 0, vy: 0, espera: i * 0.7, f: i * 1.7, volteo: false })
  const zonaEsq = [2150, 1030], zonaOrco = [655, 1140]
  A.esqueletos.forEach((t, i) => m(zonaEsq, t, i)); A.orcos.forEach((t, i) => m(zonaOrco, t, i))
  // destellos en el agua, nubes y hojas al viento
  const rs = semilla(5); for (const [x, y] of suelo.aguas) destellos.push({ x, y, fase: rs() * 6.28, w: 2 + (rs() * 4 | 0) })
  for (let i = 0; i < 9; i++) nubes.push({ x: rs() * MW, y: rs() * MH, r: 90 + rs() * 120, v: 7 + rs() * 7 })
  for (let i = 0; i < 40; i++) hojas.push({ x: rs() * MW, y: rs() * MH, fase: rs() * 6.28, v: 10 + rs() * 12, c: ['#d8a02a', '#c4581f', '#8fb83a', '#e6c14a'][i % 4] })
  for (let i = 0; i < 90; i++) particulas.push({ x: rs() * MW, y: 40 + rs() * (MH - 80), fase: rs() * 6.28, v: 3 + rs() * 5 }) // luciérnagas
  void ya
}

// ============ guion del héroe ============
const PUERTA = (i) => [CASAS[i].x, BASE_CASA + 8]
const GUION = [
  { ir: [620, 600] }, { espera: 1.2 },
  { ir: [620, 540] }, { ir: [620, 486] }, { puerta: 3 },
  { ir: [620, 540] }, { ir: [330, 540] }, { ir: [330, 486] }, { puerta: 3 },
  { ir: [330, 540] }, { ir: [430, 570] }, { ir: [470, 745] }, { ir: [470, 765] },
  { anim: 'Collect', dir: 'Down', dur: 5 }, { anim: 'Watering', dir: 'Down', dur: 6 },
  { ir: [470, 745] }, { ir: [560, 600] }, { ir: [620, 540] }, { ir: [910, 540] }, { ir: [910, 486] }, { puerta: 3 },
  { ir: [910, 540] }, { ir: [1318, 540] }, { ir: [1316, 424] }, { anim: 'Fishing', dir: 'Side', dur: 11 },
  { ir: [1318, 540] }, { ir: [1330, 647] }, { ir: [1480, 647] }, { ir: [1700, 647] }, { ir: [1760, 700] }, { espera: 2.2, dir: 'Side', volteo: false },
  { anim: 'Collect', dir: 'Side', dur: 4 }, { ir: [1700, 647] }, { ir: [1480, 647] }, { ir: [1330, 647] }, { ir: [900, 647] }, { ir: [620, 647] },
]
let paso = 0, pasoT = 0

// ============ estado/tiempo ============
const juego = { t: 0, scroll: 0, camx: 620, camy: 560, escala: 3, listo: false }
function fase() { // 0..1: 0 amanecer, .15-.55 día, .7 atardecer, .8-.92 noche
  if (Q.get('hora')) return Number(Q.get('hora'))
  return (0.14 + juego.t / 170 + juego.scroll * 0.35) % 1
}
const CLAVES = [ // [fase, [r,g,b], oscuridad 0..1]
  [0, [255, 196, 150], 0.25], [0.1, [255, 244, 228], 0.0], [0.5, [255, 255, 255], 0.0], [0.66, [255, 205, 150], 0.12], [0.76, [200, 130, 130], 0.45],
  [0.84, [70, 82, 150], 0.9], [0.94, [64, 76, 140], 0.92], [1, [255, 196, 150], 0.25],
]
function ambiente(p) { for (let i = 0; i < CLAVES.length - 1; i++) { const a = CLAVES[i], b = CLAVES[i + 1]; if (p >= a[0] && p <= b[0]) { const t = (p - a[0]) / (b[0] - a[0]); return { c: a[1].map((v, k) => Math.round(lerp(v, b[1][k], t))), oscuro: lerp(a[2], b[2], t) } } } return { c: [255, 255, 255], oscuro: 0 } }

// ============ simulación ============
function actualizar(dt) {
  juego.t += dt
  // héroe
  pasoT += dt
  const p = GUION[paso % GUION.length]
  if (p.ir) {
    const dx = p.ir[0] - heroe.x, dy = p.ir[1] - heroe.y, d = Math.hypot(dx, dy)
    if (d < 1.5) { paso++; pasoT = 0 } else {
      const v = 46; heroe.x += (dx / d) * Math.min(d, v * dt); heroe.y += (dy / d) * Math.min(d, v * dt)
      if (Math.abs(dx) > Math.abs(dy)) { heroe.dir = 'Side'; heroe.volteo = dx < 0 } else heroe.dir = dy > 0 ? 'Down' : 'Up'
      heroe.accion = 'Walk'
    }
  } else if (p.puerta) {
    heroe.accion = 'Idle'; heroe.dir = 'Up'
    heroe.alfa = pasoT < 0.5 ? 1 - pasoT / 0.5 : pasoT > p.puerta - 0.5 ? (pasoT - (p.puerta - 0.5)) / 0.5 : 0
    if (pasoT >= p.puerta) { heroe.alfa = 1; paso++; pasoT = 0 }
  } else if (p.anim) {
    heroe.accion = p.anim; heroe.dir = p.dir; heroe.volteo = false
    if (pasoT >= p.dur) { paso++; pasoT = 0 }
  } else if (p.espera) {
    heroe.accion = 'Idle'; if (p.dir) { heroe.dir = p.dir; heroe.volteo = !!p.volteo }
    if (pasoT >= p.espera) { paso++; pasoT = 0 }
  }
  heroe.t += dt
  // aldeanos
  for (const a of aldeanos) {
    const dir = Math.sign(a.x2 - a.x1); a.x += dir * a.v * dt; a.f += dt * 7; a.volteo = dir < 0
    if ((dir > 0 && a.x > a.x2) || (dir < 0 && a.x < a.x2)) { [a.x1, a.x2] = [a.x2, a.x1] }
  }
  // enemigos
  for (const m of mobs) {
    m.f += dt * 6; m.espera -= dt
    if (m.espera <= 0) {
      if (m.vx || m.vy) { m.vx = m.vy = 0; m.espera = 1 + Math.random() * 2.5 } else {
        const a = Math.random() * 6.283, v = 16 + Math.random() * 8; m.vx = Math.cos(a) * v; m.vy = Math.sin(a) * v * 0.6; m.volteo = m.vx < 0; m.espera = 1 + Math.random() * 2
      }
    }
    if (Math.hypot(m.x - m.ancla[0], (m.y - m.ancla[1]) * 1.4) > 85) { m.vx = (m.ancla[0] - m.x) * 0.2; m.vy = (m.ancla[1] - m.y) * 0.2; m.volteo = m.vx < 0 }
    m.x += m.vx * dt; m.y += m.vy * dt
  }
  for (const n of nubes) { n.x += n.v * dt; if (n.x - n.r > MW) n.x = -n.r }
  for (const h of hojas) { h.fase += dt; h.x += (h.v + Math.sin(h.fase * 1.3) * 6) * dt; h.y += (h.v * 0.5 + Math.cos(h.fase) * 4) * dt; if (h.x > MW) h.x = 0; if (h.y > MH) h.y = 0 }
  for (const f of particulas) { f.fase += dt; f.x += Math.sin(f.fase * 0.7) * f.v * dt; f.y += Math.cos(f.fase * 0.5) * f.v * dt }
  // cámara: sigue al héroe con suavidad
  const ancho = cv.width, alto = cv.height
  let tx = heroe.x - (innerWidth > 900 ? ancho * 0.13 : 0), ty = heroe.y - 20
  if (Q.get('cam')) { const [cx, cy] = Q.get('cam').split(',').map(Number); tx = cx; ty = cy }
  juego.camx += (tx - juego.camx) * Math.min(1, dt * 1.6); juego.camy += (ty - juego.camy) * Math.min(1, dt * 1.6)
  juego.camx = Math.min(Math.max(juego.camx, ancho / 2), MW - ancho / 2); juego.camy = Math.min(Math.max(juego.camy, alto / 2), MH - alto / 2)
}

// ============ dibujo ============
function sombra(x, y, rx) { ctx.fillStyle = 'rgba(10,20,10,0.28)'; ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), rx, rx * 0.4, 0, 0, 7); ctx.fill() }
function hojaHeroe() {
  const dir = heroe.dir
  if (heroe.accion === 'Walk') return A.heroe.Walk[dir]
  if (heroe.accion === 'Idle') return A.heroe.Idle[dir]
  return (A.heroe[heroe.accion] ?? A.heroe.Idle)[dir] ?? A.heroe.Idle[dir]
}
function dibuja() {
  const W = cv.width, H = cv.height, cx = Math.round(juego.camx - W / 2), cy = Math.round(juego.camy - H / 2), t = juego.t
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(suelo.c, cx, cy, W, H, 0, 0, W, H)
  ctx.save(); ctx.translate(-cx, -cy)
  // destellos del agua
  for (const d of destellos) { if (d.x < cx - 8 || d.x > cx + W + 8 || d.y < cy - 8 || d.y > cy + H + 8) continue; const s = Math.sin(t * 2 + d.fase); if (s > 0.55) { ctx.fillStyle = s > 0.85 ? '#ffffff' : '#bfe6ff'; ctx.fillRect(d.x, d.y, d.w, 1) } }
  // lista ordenada por profundidad
  const lista = []
  const vis = (x, y, m = 130) => x > cx - m && x < cx + W + m && y > cy - m * 0.6 && y < cy + H + m * 2
  for (const o of objetos) if (vis(o.x ?? o.k?.x, o.y)) lista.push(o)
  for (const a of aldeanos) if (vis(a.x, a.y)) lista.push({ y: a.y, tipo: 'aldeano', a })
  for (const m of mobs) if (vis(m.x, m.y)) lista.push({ y: m.y, tipo: 'mob', m })
  lista.push({ y: heroe.y, tipo: 'heroe' })
  lista.sort((a, b) => a.y - b.y)
  const viento = Math.sin(t * 0.9)
  for (const o of lista) {
    switch (o.tipo) {
      case 'casa': { const k = o.k; sombra(k.x, BASE_CASA - 2, 56); ctx.drawImage(k.spr.c, k.x - 64, BASE_CASA - k.spr.h); break }
      case 'arbol': { sombra(o.x + 4, o.y - 1, o.sombra); pintaRecorte(ctx, o.rc, o.x + viento * 0.4 * (o.rc.h > 90 ? 1 : 0), o.y); break }
      case 'cartel': {
        const w = Math.max(30, o.texto.length * 5 + 10); ctx.fillStyle = '#24150c'; ctx.fillRect(o.x - 1, o.y - 14, 3, 14); ctx.fillRect(o.x - w / 2 - 1, o.y - 25, w + 2, 13)
        ctx.fillStyle = '#4a2f18'; ctx.fillRect(o.x - w / 2, o.y - 24, w, 11); ctx.fillStyle = '#6b4526'; ctx.fillRect(o.x - w / 2, o.y - 24, w, 2); ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 8px "Pixelify","Courier New",monospace'; ctx.textAlign = 'center'; ctx.fillText(o.texto, o.x, o.y - 15.5); break
      }
      case 'farol': { sombra(o.x, o.y - 1, 5); pintaRecorte(ctx, o.rc, o.x, o.y); ctx.fillStyle = '#24150c'; ctx.fillRect(o.x - 4, o.y - 56, 9, 11); ctx.fillStyle = '#ffd36a'; ctx.fillRect(o.x - 3, o.y - 55, 7, 8); ctx.fillStyle = '#fff3c4'; ctx.fillRect(o.x - 1, o.y - 54, 3, 4); break }
      case 'humo': pintaCuadro(A.humo, t * 4 + o.f, o.x, o.yy, false, 0.5); break
      case 'prop': { if (o.sombra) sombra(o.x, o.y - 1, o.sombra); pintaRecorte(ctx, o.rc, o.x, o.y); break }
      case 'cerca': pintaRecorte(ctx, o.rc, o.x, o.y); break
      case 'fogata': {
        const f = Math.floor(t * 8)
        pintaCuadro(A.fogataBase, f, o.x, o.y); pintaCuadro(A.llama, f, o.x, o.y - 6); pintaCuadro(A.humo, t * 5, o.x + 2, o.y - 30, false, 0.55); break
      }
      case 'npc': { sombra(o.x, o.y, 7); pintaCuadro(o.hoja, t * 4 + o.f, o.x, o.y, o.volteo); break }
      case 'aldeano': { const a = o.a; sombra(a.x, a.y, 7); pintaCuadro(a.hoja, a.f, a.x, a.y, a.volteo); break }
      case 'mob': { const m = o.m, mov = m.vx || m.vy; sombra(m.x, m.y, 8); pintaCuadro(mov ? m.tipo.run : m.tipo.idle, m.f, m.x, m.y, m.volteo); break }
      case 'heroe': { sombra(heroe.x, heroe.y, 7 * heroe.alfa); pintaCuadro(hojaHeroe(), heroe.t * (heroe.accion === 'Walk' ? 9 : 6), heroe.x, heroe.y, heroe.volteo, heroe.alfa); break }
    }
  }
  // hojas cayendo
  for (const h of hojas) { if (h.x < cx || h.x > cx + W || h.y < cy || h.y > cy + H) continue; ctx.fillStyle = h.c; ctx.fillRect(Math.round(h.x), Math.round(h.y), 2, 2) }
  // sombras de nubes
  ctx.fillStyle = 'rgba(8,24,16,0.10)'
  for (const n of nubes) { if (n.x + n.r < cx || n.x - n.r > cx + W || n.y + n.r < cy || n.y - n.r > cy + H) continue; ctx.beginPath(); ctx.ellipse(n.x, n.y, n.r, n.r * 0.5, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(n.x + n.r * 0.5, n.y - 10, n.r * 0.6, n.r * 0.35, 0, 0, 7); ctx.fill() }
  ctx.restore()

  // ===== iluminación =====
  const amb = ambiente(fase())
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = `rgb(${amb.c[0]},${amb.c[1]},${amb.c[2]})`; ctx.fillRect(0, 0, W, H)
  ctx.globalCompositeOperation = 'lighter'
  const noche = suave(0.25, 0.8, amb.oscuro)
  if (noche > 0.02) {
    for (const l of luces) {
      const x = l.x - cx, y = l.y - cy; if (x < -l.r || x > W + l.r || y < -l.r || y > H + l.r) continue
      const flick = l.parpadeo ? 0.85 + Math.sin(t * 11 + l.x) * 0.08 + Math.sin(t * 17) * 0.05 : 1
      const a = (l.ventana ? 0.55 : 0.8) * noche * flick
      const gr = ctx.createRadialGradient(x, y, 0, x, y, l.r); gr.addColorStop(0, `rgba(${l.c},${a})`); gr.addColorStop(1, `rgba(${l.c},0)`)
      ctx.fillStyle = gr; ctx.fillRect(x - l.r, y - l.r, l.r * 2, l.r * 2)
    }
    for (const f of particulas) { const x = f.x - cx, y = f.y - cy; if (x < 0 || x > W || y < 0 || y > H) continue; const b = (Math.sin(f.fase * 2.2) + 1) / 2; ctx.fillStyle = `rgba(220,255,120,${0.85 * b * noche})`; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); ctx.fillStyle = `rgba(220,255,120,${0.18 * b * noche})`; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3) }
  }
  ctx.globalCompositeOperation = 'source-over'
  // viñeta
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75)
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.42)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H)
  // pájaros de día (en pantalla)
  if (noche < 0.3) for (let i = 0; i < 4; i++) { const px = ((t * (22 + i * 5) + i * 190) % (W + 80)) - 40, py = 30 + i * 22 + Math.sin(t * 0.8 + i) * 6, ala = Math.sin(t * 9 + i * 2) > 0; ctx.fillStyle = 'rgba(30,25,20,.75)'; ctx.fillRect(Math.round(px), Math.round(py), 2, 1); ctx.fillRect(Math.round(px) - (ala ? 2 : 1), Math.round(py) - (ala ? 1 : 0), 2, 1); ctx.fillRect(Math.round(px) + 2, Math.round(py) - (ala ? 1 : 0), 2, 1) }
}

// ============ arranque ============
function ajustar() {
  juego.escala = Q.get('esc') ? Number(Q.get('esc')) : Math.max(2, Math.floor(innerHeight / 340))
  cv.width = Math.ceil(innerWidth / juego.escala); cv.height = Math.ceil(innerHeight / juego.escala)
  ctx.imageSmoothingEnabled = false
}
addEventListener('resize', ajustar)
addEventListener('scroll', () => { const m = document.documentElement.scrollHeight - innerHeight; juego.scroll = m > 0 ? scrollY / m : 0 }, { passive: true })
const botonPausa = document.getElementById('pausa')
botonPausa?.addEventListener('click', () => { juego.pausa = !juego.pausa; botonPausa.setAttribute('aria-pressed', String(juego.pausa)); botonPausa.textContent = juego.pausa ? 'Reanudar fondo' : 'Pausar fondo' })
document.addEventListener('visibilitychange', () => { cuadro.p = undefined })

function cuadro(ahora) {
  const dt = Math.min(0.05, (ahora - (cuadro.p ?? ahora)) / 1000); cuadro.p = ahora
  if (!juego.pausa && (!matchMedia('(prefers-reduced-motion: reduce)').matches || juego.t < 0.1)) actualizar(dt)
  dibuja()
  requestAnimationFrame(cuadro)
}

async function iniciar() {
  const E = 'Environment/', En = 'Entities/', cuerpo = En + 'Characters/Body_A/Animations/'
  const dirs = ['Down', 'Side', 'Up']
  const anim = async (carpeta, nombre, extra = '') => Object.fromEntries(await Promise.all(dirs.map(async (d) => [d, vestir(await hoja(`${cuerpo}${carpeta}/${nombre}_${d}-Sheet.png`), d)])))
  const [Walk, Idle, Collect, Watering, Fishing] = await Promise.all([
    anim('Walk_Base', 'Walk'), anim('Idle_Base', 'Idle'), anim('Collect_Base', 'Collect'), anim('Watering_Base', 'Watering'), anim('Fishing_Base', 'Fishing'),
  ])
  const mob = async (c) => ({ run: await hoja(`${En}Mobs/${c}/Run/Run-Sheet.png`), idle: await hoja(`${En}Mobs/${c}/Idle/Idle-Sheet.png`) })
  const npc = (n) => hoja(`${En}Npc's/${n}/Idle/Idle-Sheet.png`)
  const [esq1, esq2, esq3, orc1, orc2, orc3, caballero, picaro, mago, aldeana, aldeana2] = await Promise.all([
    mob('Skeleton Crew/Skeleton - Base'), mob('Skeleton Crew/Skeleton - Warrior'), mob('Skeleton Crew/Skeleton - Mage'),
    mob('Orc Crew/Orc'), mob('Orc Crew/Orc - Rogue'), mob('Orc Crew/Orc - Shaman'),
    npc('Knight'), npc('Rogue'), npc('Wizzard'),
    hoja(`${En}Npc's/Citizen_F/Peasant_A/Walk/Walk-Sheet.png`), hoja(`${En}Npc's/Citizen_F/Tavern_A/Walk/Walk_Side-Sheet.png`),
  ])
  const [veg, rocasImg, paredes, techosImg, tallerImg, f2, f1b, humoImg, llamaImg, farm, props] = await Promise.all([
    cargar(E + 'Props/Static/Vegetation.png'), cargar(E + 'Props/Static/Rocks.png'), cargar(E + 'Structures/Buildings/Walls.png'), cargar(E + 'Structures/Buildings/Roofs.png'),
    cargar(E + 'Structures/Stations/Anvil/Anvil.png'), cargar(E + 'Structures/Stations/Bonfire/Bonfire_02-Sheet.png'), cargar(E + 'Structures/Stations/Bonfire/Fire_01-Sheet.png'),
    cargar(E + 'Structures/Stations/Bonfire/Smoke-Sheet.png'), cargar(E + 'Structures/Stations/Bonfire/Fire_02-Sheet.png'), cargar(E + 'Props/Static/Farm.png'), cargar(E + 'Structures/Buildings/Props.png'),
  ])
  void f1b; void llamaImg
  const arbolesImgs = await Promise.all([
    ...[3, 4, 5].map((n) => cargar(E + `Props/Static/Trees/Model_01/Size_0${n}.png`)), ...[2, 3, 4, 5].map((n) => cargar(E + `Props/Static/Trees/Model_02/Size_0${n}.png`)),
    ...[3, 4, 5].map((n) => cargar(E + `Props/Static/Trees/Model_03/Size_0${n}.png`)),
  ])
  const arbolesTodos = arbolesImgs.flatMap((im, i) => recortes(im, 20, 28).filter((r) => r.llenado > (i >= 7 ? 0.3 : 0.5) && r.h > 34 && r.cb < r.cr + 14 && r.cb < r.cg + 14)).filter((r) => r.w > r.h * 0.22)
  const otono = (r) => r.cr > r.cg + 8, verdesA = arbolesTodos.filter((r) => !otono(r)), arboles = [...verdesA, ...verdesA, ...verdesA, ...arbolesTodos.filter(otono)]
  const vegetacion = recortes(veg, 2, 2)
  const rocasTodas = recortes(rocasImg, 3, 3)
  const cultivos = recortes(farm, 6, 7).filter((r) => r.sx > 56 && r.sx < 176 && r.sy < 112 && r.w <= 18 && r.h <= 20)
  const cerco = recortes(props, 20, 20).find((r) => r.sx === 6 && r.sy === 176) ?? recortes(props, 20, 20)[0]
  const estaciones = recortes(tallerImg, 24, 20).slice(0, 3)
  const techos = [{ img: techosImg, sx: 0, sy: 6, w: 128, h: 89 }, { img: techosImg, sx: 128, sy: 6, w: 128, h: 89 }]
  A = {
    heroe: { Walk, Idle, Collect, Watering, Fishing }, esqueletos: [esq1, esq2, esq3], orcos: [orc1, orc2, orc3], caballero, picaro, mago, aldeana, aldeana2,
    arboles, arbustos: vegetacion.filter((r) => r.w >= 18 && r.h >= 16 && r.sy < 140).slice(0, 12),
    hongos: vegetacion.filter((r) => r.w <= 14 && r.h <= 16 && r.sy > 130).slice(0, 40), rocas: rocasTodas.filter((r) => r.w >= 8 && r.h >= 8 && r.sy < 220),
    tocones: arbolesImgs.flatMap((im) => recortes(im, 10, 10).filter((r) => r.h < 28 && r.w >= 12)).slice(0, 8), cultivos, cerco, estaciones,
    paredes, techos, fogataBase: await hoja(E + 'Structures/Stations/Bonfire/Bonfire_02-Sheet.png'), llama: await hoja(E + 'Structures/Stations/Bonfire/Fire_01-Sheet.png'), humo: await hoja(E + 'Structures/Stations/Bonfire/Smoke-Sheet.png'),
  }
  void f2; void humoImg
  if (!A.tocones.length) A.tocones = A.arbustos.slice(0, 2)
  if (!A.hongos.length) A.hongos = A.arbustos.slice(0, 2)
  A.propsImg = props
  window.heroeIdle = A.heroe.Idle.Down; window.dispatchEvent(new Event('heroe-listo'))
  A.casas = CASAS.map((k) => crearCasa(k, A))
  suelo = crearSuelo()
  const g = suelo.c.getContext('2d')
  pintaPuente(g)
  // detalles sobre el suelo: pasto, flores y piedritas sueltas
  const r = semilla(77)
  for (let i = 0; i < 9000; i++) { const x = r() * MW, y = r() * MH; if (distRio(x, y) < 8 || distCamino(x, y) < 0 || (((x - 620) / 58) ** 2 + ((y - 640) / 36) ** 2 < 1)) continue; g.fillStyle = r() < 0.5 ? 'rgba(20,50,18,.55)' : 'rgba(150,200,90,.45)'; g.fillRect(Math.round(x), Math.round(y), 1, r() < 0.5 ? 2 : 1) }
  const flores = vegetacion.filter((q) => q.sy > 300 && q.w <= 8)
  const hierbas = vegetacion.filter((q) => q.sy > 140 && q.sy < 300 && q.w <= 16)
  for (let i = 0; i < 1700; i++) {
    const x = r() * MW, y = 20 + r() * (MH - 20)
    if (distRio(x, y) < 10 || distCamino(x, y) < 2 || enClaro(x, y) < 0.05 && r() < 0.6) continue
    const lista = r() < 0.5 && flores.length ? flores : hierbas; if (!lista.length) continue
    const q = lista[Math.floor(r() * lista.length)]; g.drawImage(q.img, q.sx, q.sy, q.w, q.h, Math.round(x), Math.round(y), q.w, q.h)
  }
  construirMundo()
  ajustar()
  if (Q.get('paso')) { paso = Number(Q.get('paso')); const p = GUION[paso]; if (p?.ir) { heroe.x = p.ir[0]; heroe.y = p.ir[1] } }
  juego.camx = heroe.x; juego.camy = heroe.y
  if (Q.get("cam")) { const [cx, cy] = Q.get("cam").split(",").map(Number); juego.camx = cx; juego.camy = cy }
  juego.listo = true
  document.documentElement.classList.add('mundo-listo')
  window.__mundo = { juego, heroe, A, objetos }
  requestAnimationFrame(cuadro)
}
iniciar().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;z-index:99;top:60px;left:10px;color:#f88;background:#000a;padding:8px">${e.stack}</pre>`) })
