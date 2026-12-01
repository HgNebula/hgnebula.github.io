// Arte ORIGINAL del fondo autónomo (dibujado por código). Misma interfaz que cualquier otro «arte»: bloques de terreno
// encadenables, anillo, enemigo y héroe. El motor (fondo.js) no depende de qué arte se use.
const hash = (n) => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
const suave = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
const acota = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
function semilla(n) { return () => { n |= 0; n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map((f) => f.map((v) => (v + 0.5) / 16))

const PASTO_LUZ = [150, 240, 80], PASTO = [72, 196, 44], PASTO_SOMBRA = [30, 128, 40]
const TIERRA_A = [226, 130, 40], TIERRA_B = [152, 72, 22], TIERRA_SOMBRA = [90, 38, 12], TIERRA_FONDO = [62, 24, 8]

class Lienzo {
  constructor(w, h) { this.w = w; this.h = h; this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.x = this.c.getContext('2d'); this.img = this.x.createImageData(w, h); this.d = this.img.data }
  px(x, y, c, a = 255) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a }
  sello(x, y, s, c) { const m = s >> 1, x0 = Math.round(x) - m, y0 = Math.round(y) - m; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) this.px(x0 + i, y0 + j, c) }
  volcar() { this.x.putImageData(this.img, 0, 0); return this.c }
}

// ---------- terreno ----------
function pintarSuelo(L, altura) {
  for (let x = 0; x < L.w; x++) {
    const top = Math.round(altura(x)), grosor = 4 + (hash(x >> 1) < 0.4 ? 1 : 0) // borde de pasto «festoneado»
    for (let y = top; y < L.h; y++) {
      const d = y - top
      let c
      if (d === 0) c = PASTO_LUZ
      else if (d < grosor - 1) c = PASTO
      else if (d === grosor - 1) c = PASTO_SOMBRA
      else if (d < grosor + 2) c = TIERRA_SOMBRA
      else {
        const chk = (Math.floor(x / 8) + Math.floor(y / 8)) & 1
        c = chk ? TIERRA_A : TIERRA_B
        const prof = suave((d - grosor) / (L.h * 0.45))
        if (prof * 0.9 > BAYER[y & 3][x & 3]) c = chk ? TIERRA_B : TIERRA_SOMBRA
        if (prof > 0.85 && prof * 0.6 > BAYER[(y + 1) & 3][x & 3]) c = TIERRA_FONDO
      }
      L.px(x, y, c)
    }
  }
}

function palmera(L, x, y, alto, rnd) {
  const curva = (rnd() - 0.5) * alto * 0.3, tx = (i) => x + curva * (i / alto) ** 2
  for (let i = 0; i < alto; i++) {
    const cx = Math.round(tx(i)), cy = Math.round(y - i), a = (i >> 1) & 1
    L.px(cx - 1, cy, a ? [166, 104, 50] : [122, 74, 34]); L.px(cx, cy, a ? [138, 84, 38] : [104, 62, 28]); L.px(cx + 1, cy, [82, 48, 22])
  }
  const cx = tx(alto), cy = y - alto
  L.sello(cx - 2, cy + 2, 3, [110, 64, 28]); L.sello(cx + 2, cy + 2, 3, [110, 64, 28])
  for (const g of [-172, -142, -112, -82, -52, -22, 6]) {
    const a = ((g + (rnd() - 0.5) * 14) * Math.PI) / 180, largo = alto * (0.42 + rnd() * 0.1)
    for (let s = 0; s < largo; s++) {
      const px = cx + Math.cos(a) * s, py = cy + Math.sin(a) * s * 0.75 + (s * s) / (largo * 1.9)
      L.sello(px, py, s < largo * 0.55 ? 3 : 2, [52, 150, 48]); L.px(px, py - 1, [118, 222, 84]); L.px(px, py + 2, [26, 100, 42])
    }
  }
}
function girasol(L, x, y, h) {
  for (let i = 0; i < h; i++) L.px(x, y - i, [40, 150, 44])
  L.px(x - 1, y - h * 0.5, [40, 150, 44]); L.px(x + 1, y - h * 0.4, [40, 150, 44])
  for (let a = 0; a < 8; a++) L.sello(x + Math.cos((a * Math.PI) / 4) * 3, y - h + Math.sin((a * Math.PI) / 4) * 3, 2, [255, 214, 56])
  L.sello(x, y - h, 3, [150, 80, 24])
}
const FLOR = ['.pp.pp.', 'pppyppp', '.pp.pp.', '...g...', '..ggg..', '...g...', '...g...']
const CF = { p: [176, 96, 228], y: [255, 232, 90], g: [40, 156, 44] }
function flor(L, x, ySuelo) { const y = ySuelo - FLOR.length + 1; FLOR.forEach((f, j) => [...f].forEach((ch, i) => { if (ch !== '.') L.px(x + i, y + j, CF[ch]) })) }

// Un bloque de 256×256: el suelo sube/baja suavemente entre dos alturas; las palmeras quedan lejos de los bordes (para no cortarse)
function crearBloque(desde, hasta, variante) {
  const altura = (x) => desde + (hasta - desde) * suave(x / 255)
  const L = new Lienzo(256, 256), rnd = semilla(40 + variante * 7 + desde + hasta)
  pintarSuelo(L, altura)
  const plano = desde === hasta
  if (plano && variante === 0) { palmera(L, 70, Math.round(altura(70)) + 1, 84 + Math.floor(rnd() * 14), rnd); palmera(L, 188, Math.round(altura(188)) + 1, 72 + Math.floor(rnd() * 14), rnd) }
  if (plano && variante === 1) { palmera(L, 128, Math.round(altura(128)) + 1, 96 + Math.floor(rnd() * 10), rnd); girasol(L, 40, Math.round(altura(40)), 13); girasol(L, 214, Math.round(altura(214)), 12) }
  if (plano && variante === 2) { for (const x of [34, 96, 150, 212]) rnd() < 0.55 ? girasol(L, x, Math.round(altura(x)), 11 + Math.floor(rnd() * 5)) : flor(L, x, Math.round(altura(x))) }
  if (!plano) { flor(L, 60, Math.round(altura(60))); flor(L, 196, Math.round(altura(196))) }
  for (const x of [20, 110, 175, 235]) if (hash(x + variante * 13 + desde) < 0.5) flor(L, x, Math.round(altura(x)))
  return { img: L.volcar(), perfil: Array.from({ length: 256 }, (_, x) => Math.round(altura(x))) }
}

// ---------- aro y enemigo ----------
function frameAnillo(f, n = 8) {
  const c = document.createElement('canvas'); c.width = 16; c.height = 18; const x = c.getContext('2d')
  const ancho = Math.max(0.1, Math.abs(Math.cos((f / n) * Math.PI)))
  for (let j = 0; j < 18; j++) for (let i = 0; i < 16; i++) {
    const dx = (i - 7.5) / (7.5 * ancho), dy = (j - 8.5) / 8.5, d = Math.hypot(dx, dy)
    if (d <= 1 && d >= 0.56) { x.fillStyle = d > 0.92 ? '#a86400' : d < 0.66 ? '#e0a010' : (dx + dy < -0.2 ? '#fff8b0' : '#ffcc24'); x.fillRect(i, j, 1, 1) }
  }
  return c
}
function frameBicho(f) {
  const c = document.createElement('canvas'); c.width = 24; c.height = 16; const x = c.getContext('2d')
  const px = (i, j, col) => { x.fillStyle = col; x.fillRect(i, j, 1, 1) }
  for (let j = 0; j < 12; j++) for (let i = 0; i < 24; i++) {
    const dx = (i - 11.5) / 11, dy = (j - 11) / 10.5, d = Math.hypot(dx, dy)
    if (dy <= 0.05 && d <= 1) px(i, j, d > 0.88 ? '#4a0c08' : j < 4 ? '#ff6a58' : '#d8382c')
  }
  for (let i = 3; i < 21; i++) px(i, 11, '#4a0c08')
  ;[[8, 5], [15, 5]].forEach(([i, j]) => { x.fillStyle = '#fff'; x.fillRect(i, j, 3, 3); px(i + 2, j + 1, '#14121c') })
  x.fillStyle = '#14121c'; x.fillRect(11, 0, 1, 2); x.fillRect(10, 0, 3, 1)
  const o = f ? 1 : 0
  ;[[5 + o, 12], [17 - o, 12]].forEach(([i, j]) => { x.fillStyle = '#14121c'; x.fillRect(i, j, 3, 2); x.fillRect(i + (f ? 1 : -1), j + 2, 2, 1) })
  return c
}

// ---------- héroe: esqueleto con cinemática inversa (piernas y brazos se adaptan al paso) ----------
const SKIN = [232, 180, 138], HAIR = [46, 28, 20], HOOD = [47, 111, 224], HOOD_LUZ = [143, 180, 255], PANTS = [43, 47, 85], SHOE = [216, 56, 44], OUT = [20, 18, 28]
const css = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
let ctx = null
const sq = (x, y, s, c) => { const m = s >> 1; ctx.fillStyle = css(c); ctx.fillRect(Math.round(x) - m, Math.round(y) - m, s, s) }
function trazo(x0, y0, x1, y1, g, c) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) sq(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, g, c) }
function cadena(pts, g, color, borde) {
  for (let i = 0; i < pts.length - 1; i++) trazo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], g + 2, borde)
  for (let i = 0; i < pts.length - 1; i++) trazo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], g, color)
}
function ik(h, f, l1, l2, haciaAdelante) {
  const dx = f[0] - h[0], dy = f[1] - h[1]
  let d = Math.hypot(dx, dy) || 0.001
  d = Math.min(d, l1 + l2 - 0.01)
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  const ux = dx / d, uy = dy / d, mx = h[0] + ux * a, my = h[1] + uy * a
  const k1 = [mx - uy * hh, my + ux * hh], k2 = [mx + uy * hh, my - ux * hh]
  const k = haciaAdelante ? (k1[0] > k2[0] ? k1 : k2) : (k1[0] < k2[0] ? k1 : k2)
  return [h, k, [h[0] + ux * d, h[1] + uy * d]]
}
function dibujarHeroe(ox, oy, h) {
  ctx.save(); ctx.translate(Math.round(ox), Math.round(oy))
  const k = acota(h.sv / 120)
  if (h.estado === 'salto') { // bola que gira
    const cy = -10, r = 9
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j); if (d <= r + 0.4) { ctx.fillStyle = css(d > r - 1.4 ? OUT : d > 4 ? HOOD : HOOD_LUZ); ctx.fillRect(i, cy + j, 1, 1) } }
    ctx.fillStyle = '#fff'
    for (let n = 0; n < 5; n++) { const a = h.giro + n * 0.4; ctx.fillRect(Math.round(Math.cos(a) * 5.5), Math.round(cy + Math.sin(a) * 5.5), 1, 1) }
    ctx.restore(); return
  }
  const bob = Math.abs(Math.sin(h.fase)) * 1.6 * k
  const hip = [0, -15 - bob], lean = k * 0.42, sh = [Math.sin(lean) * 10, hip[1] - Math.cos(lean) * 10]
  const A = 2 + 9.5 * k, lift = 1 + 7 * k
  const pata = (fase) => ik(hip, [-A * Math.cos(fase), -lift * Math.max(0, Math.sin(fase))], 8, 8, true)
  const brazo = (fase) => { const sw = 3 + 5.5 * k; return ik(sh, [sh[0] + sw * Math.cos(fase) + 1, sh[1] + 9 - k * 2 * (1 + Math.sin(fase))], 5.5, 5.5, false) }
  const f0 = h.fase, f1 = h.fase + Math.PI
  cadena(brazo(f1), 3, HOOD, OUT)
  const pb = pata(f1); cadena(pb, 4, PANTS, OUT); sq(pb[2][0] + 1, pb[2][1] - 1, 5, SHOE)
  trazo(hip[0], hip[1] + 2, sh[0], sh[1], 11, OUT); trazo(hip[0], hip[1] + 2, sh[0], sh[1], 9, HOOD); trazo(hip[0] + 1, hip[1] - 1, sh[0] + 1, sh[1] + 1, 2, HOOD_LUZ)
  trazo(hip[0], hip[1] + 3, hip[0], hip[1] + 1, 9, PANTS)
  const pf = pata(f0); cadena(pf, 4, PANTS, OUT); sq(pf[2][0] + 1, pf[2][1] - 1, 5, SHOE); ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(pf[2][0]) - 1, Math.round(pf[2][1]), 5, 1)
  const cx = sh[0] + Math.sin(lean) * 4 + 1, cy = sh[1] - 6
  for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const d = Math.hypot(i, j); if (d > 6.9) continue; ctx.fillStyle = css(d > 5.7 ? OUT : (j < -1 && i < 5 ? HAIR : SKIN)); ctx.fillRect(Math.round(cx) + i, Math.round(cy) + j, 1, 1) }
  for (const [a, b, c] of [[-5, -7, 3], [-1, -9, 3], [3, -8, 3]]) trazo(cx + a, cy + b + 2, cx + a - 2, cy + b + c + 2, 2, HAIR)
  ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(cx) + 2, Math.round(cy), 3, 3)
  ctx.fillStyle = css(OUT); ctx.fillRect(Math.round(cx) + 4, Math.round(cy) + 1, 1, 2); ctx.fillRect(Math.round(cx) + 3, Math.round(cy) + 4, 3, 1)
  const b0 = brazo(f0); cadena(b0, 3, HOOD, OUT); sq(b0[2][0], b0[2][1], 3, SKIN)
  ctx.restore()
}

export async function cargarArte() {
  const bloques = {
    p0: crearBloque(192, 192, 0), p1: crearBloque(192, 192, 1), p2: crearBloque(192, 192, 2),
    q0: crearBloque(128, 128, 0), q1: crearBloque(128, 128, 1), q2: crearBloque(128, 128, 2),
    sube: crearBloque(192, 128, 0), baja: crearBloque(128, 192, 0),
  }
  const frAnillo = Array.from({ length: 8 }, (_, f) => frameAnillo(f)), frBicho = [frameBicho(0), frameBicho(1)]
  return {
    nombre: 'original',
    altoBloque: 256, anchoBloque: 256,
    bloques,
    nivelInicial: 192,
    siguiente(nivel, rnd, n) {
      if (nivel === 192) return n > 1 && rnd() < 0.3 ? { id: 'sube', nivel: 128 } : { id: ['p0', 'p1', 'p2'][Math.floor(rnd() * 3)], nivel: 192 }
      return rnd() < 0.45 ? { id: 'baja', nivel: 192 } : { id: ['q0', 'q1', 'q2'][Math.floor(rnd() * 3)], nivel: 128 }
    },
    anillo: { dibujar(c, t, x, y, fase) { c.drawImage(frAnillo[Math.floor(t * 11 + fase) % 8], Math.round(x) - 8, Math.round(y) - 9) } },
    enemigo: { dibujar(c, t, x, ySuelo) { c.drawImage(frBicho[Math.floor(t * 6) % 2], Math.round(x) - 12, Math.round(ySuelo) - 16) } },
    heroe: { dibujar(c, ox, oy, h) { ctx = c; dibujarHeroe(ox, oy, { estado: h.estado, fase: h.t * 26, sv: 150, giro: h.giro }) } },
  }
}
