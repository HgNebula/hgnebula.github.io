// Tema retro de 16 bits: la escena del fondo se DIBUJA aquí con código (sin imágenes), en una resolución baja que luego
// se amplía sin suavizar (image-rendering: pixelated), igual que los juegos de esa época. Todo el arte es original.
import '@fontsource-variable/pixelify-sans'

const raiz = document.documentElement
const CLAVE = 'tema'

// ---- utilidades -------------------------------------------------------------------------------------------------
const mezcla = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const suave = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
const gauss = (x, c, s) => Math.exp(-(((x - c) / s) ** 2))
// Números «aleatorios» repetibles: la escena es igual en cada visita
function semilla(n) { return () => { n |= 0; n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map((f) => f.map((v) => (v + 0.5) / 16))

const DIA_ARRIBA = [24, 120, 245], DIA_ABAJO = [140, 212, 255]
const NOCHE_ARRIBA = [8, 8, 46], NOCHE_ABAJO = [46, 30, 118]
const NUBE = [255, 255, 255], NUBE_SOMBRA = [188, 222, 252]
const MONTE = [[96, 62, 138], [138, 96, 172], [168, 112, 96]]
const PASTO = [[96, 224, 56], [58, 178, 40], [28, 118, 30]]
const TIERRA = [[212, 112, 28], [142, 62, 18]], TIERRA_BORDE = [86, 34, 10]
const ORO = [255, 204, 36], ORO_SOMBRA = [196, 124, 10], ORO_LUZ = [255, 246, 160]
const TUBO = [[122, 102, 196], [178, 158, 238], [70, 54, 132]]

class Lienzo {
  constructor(w, h) {
    this.w = w; this.h = h
    this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h
    this.x = this.c.getContext('2d'); this.img = this.x.createImageData(w, h); this.d = this.img.data
  }
  px(x, y, c, a = 255) {
    x |= 0; y |= 0
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    const i = (y * this.w + x) * 4
    this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a
  }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c) }
  volcar() { this.x.putImageData(this.img, 0, 0); return this.c }
}

// ---- piezas de la escena -----------------------------------------------------------------------------------------
function cielo(L, rnd) {
  for (let y = 0; y < L.h; y++) {
    const v = y / L.h
    const dia = mezcla(DIA_ARRIBA, DIA_ABAJO, v), noche = mezcla(NOCHE_ARRIBA, NOCHE_ABAJO, v)
    for (let x = 0; x < L.w; x++) {
      // de día a noche de izquierda a derecha, con «dithering» (puntos) en la franja de cambio
      const t = suave((x / L.w - 0.5) / 0.42)
      L.px(x, y, t > BAYER[y & 3][x & 3] ? noche : dia)
    }
  }
  // estrellas y destellos solo en la parte nocturna
  for (let n = 0; n < L.w * L.h * 0.004; n++) {
    const x = (0.62 + rnd() * 0.38) * L.w, y = rnd() * L.h * 0.75
    L.px(x, y, [255, 255, 255])
    if (rnd() < 0.18) { L.px(x - 1, y, [190, 200, 255]); L.px(x + 1, y, [190, 200, 255]); L.px(x, y - 1, [190, 200, 255]); L.px(x, y + 1, [190, 200, 255]) }
  }
}

function nube(L, cx, cy, e) {
  const circ = [[0, 0, 6], [-7, 2, 5], [7, 2, 5], [-13, 4, 3], [13, 4, 3], [2, -4, 4]].map(([a, b, r]) => [cx + a * e, cy + b * e, r * e])
  for (let y = cy - 10 * e; y < cy + 8 * e; y++) for (let x = cx - 17 * e; x < cx + 17 * e; x++) {
    if (circ.some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 <= r * r)) L.px(x, y, y > cy + 2 * e ? NUBE_SOMBRA : NUBE)
  }
}

function montes(L) {
  for (let x = 0; x < L.w; x++) {
    const y0 = L.h * 0.58 - L.h * 0.2 * (1 - Math.abs(Math.sin(x * 0.019 + 1.2))) - L.h * 0.05 * Math.sin(x * 0.05)
    const y = Math.round(y0 / 2) * 2
    for (let j = y; j < L.h; j++) L.px(x, j, j < y + 2 ? MONTE[1] : ((j - y - L.h * 0.05) / (L.h * 0.07) > BAYER[j & 3][x & 3] ? MONTE[2] : MONTE[0]))
  }
}

function tuberias(L) {
  // tuberías metálicas a la derecha (zona nocturna)
  const horiz = (y, x0, g) => { L.rect(x0, y, L.w - x0, g, TUBO[0]); L.rect(x0, y, L.w - x0, 1, TUBO[1]); L.rect(x0, y + g - 2, L.w - x0, 2, TUBO[2]); for (let x = x0 + 12; x < L.w; x += 22) L.rect(x, y - 1, 3, g + 2, TUBO[2]) }
  horiz(Math.round(L.h * 0.3), Math.round(L.w * 0.74), 7)
  horiz(Math.round(L.h * 0.43), Math.round(L.w * 0.84), 5)
  const sx = Math.round(L.w * 0.93)
  for (let y = Math.round(L.h * 0.3); y < L.h * 0.8; y++) { L.px(sx, y, TUBO[1]); L.px(sx + 1, y, TUBO[0]); L.px(sx + 2, y, TUBO[0]); L.px(sx + 3, y, TUBO[2]) }
}

function altura(x, w, h) {
  // colinas altas a los lados y un valle en el centro, donde va el contenido
  return h * 0.82 - 0.2 * h * gauss(x, 0.04 * w, 0.17 * w) - 0.16 * h * gauss(x, 0.98 * w, 0.17 * w) + 0.012 * h * Math.sin(x / 9)
}

function colinas(L) {
  for (let x = 0; x < L.w; x++) {
    const top = Math.round(altura(x, L.w, L.h))
    for (let y = top; y < L.h; y++) {
      const d = y - top
      let c
      if (d === 0) c = PASTO[0]
      else if (d < 3) c = PASTO[1]
      else if (d < 5) c = PASTO[2]
      else if (d === 5) c = TIERRA_BORDE
      else c = (((x >> 2) + (y >> 2)) & 1) ? TIERRA[0] : TIERRA[1]
      L.px(x, y, c)
    }
  }
}

const FLOR = ['.pp.pp.', 'pppyppp', '.pp.pp.', '...g...', '..ggg..', '...g...', '...g...']
const COL = { p: [176, 96, 228], y: [255, 232, 90], g: [40, 156, 44] }
function flores(L, rnd) {
  for (let n = 0; n < 7; n++) {
    const x = Math.round(L.w * (0.3 + rnd() * 0.4)), y = Math.round(altura(x, L.w, L.h)) - FLOR.length + 1
    FLOR.forEach((fila, j) => [...fila].forEach((ch, i) => { if (ch !== '.') L.px(x + i, y + j, COL[ch]) }))
  }
}

function aro(L, cx, cy) {
  const r = 5
  for (let y = -r - 1; y <= r + 1; y++) for (let x = -3; x <= 3; x++) {
    const d = Math.hypot(x * 1.5, y)
    if (d <= r + 0.6 && d >= r - 1.9) L.px(cx + x, cy + y, d > r - 0.4 ? ORO_SOMBRA : (x < 0 && y < 0 ? ORO_LUZ : ORO))
  }
}

function pasto(L, rnd) {
  for (let x = 0; x < L.w; x++) {
    const alto = 2 + Math.floor(rnd() * 5)
    for (let j = 0; j < alto; j++) L.px(x, L.h - 1 - j, PASTO[(x + j) % 3 === 0 ? 0 : j > 2 ? 0 : 1])
  }
}

// ---- montaje ------------------------------------------------------------------------------------------------------
let fondo = null, frente = null
function dibujar() {
  const P = innerWidth < 600 ? 3 : 4 // tamaño de cada «píxel» de la escena
  const w = Math.ceil(innerWidth / P), h = Math.ceil(innerHeight / P)
  const rnd = semilla(7)

  const a = new Lienzo(w, h)
  cielo(a, rnd)
  if (innerWidth > 700) tuberias(a)
  montes(a)
  ;[[0.1, 0.16, 1.1], [0.27, 0.3, 0.8], [0.45, 0.12, 1], [0.6, 0.24, 0.7]].forEach(([fx, fy, e]) => nube(a, Math.round(w * fx), Math.round(h * fy), e))

  const b = new Lienzo(w, h)
  colinas(b); flores(b, rnd)
  ;[[0.03, 0.62], [0.055, 0.64], [0.62, 0.745], [0.65, 0.745], [0.68, 0.745]].forEach(([fx, fy]) => aro(b, Math.round(w * fx), Math.round(h * fy)))
  pasto(b, rnd)

  for (const [lienzo, id] of [[a, 'escena-fondo'], [b, 'escena-frente']]) {
    let el = document.getElementById(id)
    if (!el) { el = document.createElement('canvas'); el.id = id; el.className = 'escena'; el.setAttribute('aria-hidden', 'true'); el.dataset.capa = id; document.body.append(el) }
    el.width = w; el.height = h
    el.getContext('2d').drawImage(lienzo.volcar(), 0, 0)
  }
}

function aplicar(retro) {
  raiz.classList.toggle('retro', retro)
  if (retro) dibujar()
  const boton = document.getElementById('tema')
  if (boton) { boton.textContent = retro ? 'Ver tema clásico' : 'Ver tema retro'; boton.setAttribute('aria-pressed', String(retro)) }
}

function boton() {
  const pie = document.querySelector('.pie p')
  if (!pie || document.getElementById('tema')) return
  const b = document.createElement('button'); b.id = 'tema'; b.type = 'button'; b.className = 'tema-boton'
  b.addEventListener('click', () => {
    const retro = !raiz.classList.contains('retro')
    try { localStorage.setItem(CLAVE, retro ? 'retro' : 'clasico') } catch { /* ignorado */ }
    aplicar(retro)
  })
  pie.append(' · ', b)
}

boton()
aplicar(raiz.classList.contains('retro'))
let t
addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => raiz.classList.contains('retro') && dibujar(), 200) })
