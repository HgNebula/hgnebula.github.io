// Nivel horizontal del portafolio. El scroll de la página avanza al personaje por un mundo de 16 bits con paralaje;
// los paneles (estaciones) aparecen según lo avanzado. TODO el arte es PROVISIONAL y ORIGINAL, dibujado por código.
// Movimiento: la cámara sigue al scroll con un resorte amortiguado (inercia) y el personaje se anima con un esqueleto
// (cinemática inversa en piernas y brazos), así que el paso se adapta a la velocidad en vez de repetir cuadros fijos.
import '@fontsource-variable/pixelify-sans'

// ---------- utilidades ----------
const mezcla = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const suave = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
const acota = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
function semilla(n) { return () => { n |= 0; n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const hash = (n) => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map((f) => f.map((v) => (v + 0.5) / 16))
const css = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`

const DIA_ARRIBA = [24, 120, 245], DIA_ABAJO = [140, 212, 255], NOCHE_ARRIBA = [8, 8, 46], NOCHE_ABAJO = [46, 30, 118]
const HAZE = [150, 205, 250]
const PASTO_LUZ = [150, 240, 80], PASTO = [72, 196, 44], PASTO_SOMBRA = [30, 128, 40]
const TIERRA_A = [226, 130, 40], TIERRA_B = [152, 72, 22], TIERRA_SOMBRA = [90, 38, 12], TIERRA_FONDO = [62, 24, 8]
const TUBO = [[122, 102, 196], [178, 158, 238], [70, 54, 132]]
const OUT = [20, 18, 28]

class Lienzo {
  constructor(w, h) { this.w = w; this.h = h; this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.x = this.c.getContext('2d'); this.img = this.x.createImageData(w, h); this.d = this.img.data }
  px(x, y, c, a = 255) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c) }
  sello(x, y, s, c) { const m = s >> 1; this.rect(Math.round(x) - m, Math.round(y) - m, s, s, c) }
  volcar() { this.x.putImageData(this.img, 0, 0); return this.c }
}

// ---------- arte del mundo ----------
function pintarColina(L, altura, { haze = 0, celda = 8, profundidad = 0.4 } = {}) {
  for (let x = 0; x < L.w; x++) {
    const top = Math.round(altura(x))
    const grosor = 4 + (hash(x >> 1) < 0.4 ? 1 : 0) // borde de pasto «festoneado»
    for (let y = top; y < L.h; y++) {
      const d = y - top
      let c
      if (d === 0) c = PASTO_LUZ
      else if (d < grosor - 1) c = PASTO
      else if (d === grosor - 1) c = PASTO_SOMBRA
      else if (d < grosor + 2) c = TIERRA_SOMBRA
      else {
        c = ((Math.floor(x / celda) + Math.floor(y / celda)) & 1) ? TIERRA_A : TIERRA_B
        const prof = suave((d - grosor) / (L.h * profundidad))
        if (prof * 0.9 > BAYER[y & 3][x & 3]) c = ((Math.floor(x / celda) + Math.floor(y / celda)) & 1) ? TIERRA_B : TIERRA_SOMBRA
        if (prof > 0.85 && prof * 0.6 > BAYER[(y + 1) & 3][x & 3]) c = TIERRA_FONDO
      }
      L.px(x, y, haze ? mezcla(c, HAZE, haze) : c)
    }
  }
}

function montanas(L, base, amp, colores, haze, fase) {
  const ys = []
  for (let x = 0; x < L.w; x++) ys.push(Math.round(base - amp * (1 - Math.abs(Math.sin(x * 0.012 + fase))) - amp * 0.25 * Math.sin(x * 0.043 + fase * 2)))
  for (let x = 0; x < L.w; x++) {
    const y = ys[x], pendiente = (ys[Math.min(L.w - 1, x + 2)] ?? y) - (ys[Math.max(0, x - 2)] ?? y)
    for (let j = y; j < L.h; j++) {
      const c = j < y + 2 ? colores[2] : pendiente > 0 ? colores[1] : colores[0]
      L.px(x, j, mezcla(c, HAZE, haze))
    }
  }
}

function nube(L, cx, cy, e, noche) {
  const claro = mezcla([255, 255, 255], [110, 110, 190], noche * 0.8), medio = mezcla([205, 230, 255], [84, 84, 160], noche * 0.8), sombra = mezcla([168, 205, 245], [60, 60, 130], noche * 0.8)
  const circ = [[0, 0, 7], [-9, 3, 6], [9, 3, 6], [-16, 5, 4], [16, 5, 4], [3, -5, 5]].map(([a, b, r]) => [cx + a * e, cy + b * e, r * e])
  for (let y = Math.floor(cy - 12 * e); y < cy + 9 * e; y++) for (let x = Math.floor(cx - 21 * e); x < cx + 21 * e; x++) {
    if (!circ.some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 <= r * r)) continue
    L.px(x, y, y > cy + 3 * e ? sombra : y > cy - 1 * e ? medio : claro)
  }
}

function palmera(L, x, y, alto, rnd, haze) {
  const t = (c) => (haze ? mezcla(c, HAZE, haze) : c)
  const curva = (rnd() - 0.5) * alto * 0.4
  const tx = (i) => x + curva * (i / alto) ** 2
  for (let i = 0; i < alto; i++) {
    const cx = Math.round(tx(i)), cy = Math.round(y - i), anillo = (i >> 1) & 1
    L.px(cx - 1, cy, t(anillo ? [166, 104, 50] : [122, 74, 34])); L.px(cx, cy, t(anillo ? [138, 84, 38] : [104, 62, 28])); L.px(cx + 1, cy, t([82, 48, 22]))
  }
  const cx = tx(alto), cy = y - alto
  L.sello(cx - 2, cy + 2, 3, t([110, 64, 28])); L.sello(cx + 2, cy + 2, 3, t([110, 64, 28]))
  for (const grados of [-172, -142, -112, -82, -52, -22, 6]) {
    const a = ((grados + (rnd() - 0.5) * 14) * Math.PI) / 180, largo = alto * (0.42 + rnd() * 0.12)
    for (let s = 0; s < largo; s++) {
      const px = cx + Math.cos(a) * s, py = cy + Math.sin(a) * s * 0.75 + (s * s) / (largo * 1.9)
      const g = s < largo * 0.55 ? 3 : 2
      L.sello(px, py, g, t([52, 150, 48]))
      L.px(px, py - 1, t([118, 222, 84]))
      L.px(px, py + 2, t([26, 100, 42]))
    }
  }
}

function girasol(L, x, y, h) {
  for (let i = 0; i < h; i++) L.px(x, y - i, [40, 150, 44])
  L.px(x - 1, y - h * 0.5, [40, 150, 44]); L.px(x + 1, y - h * 0.4, [40, 150, 44])
  const cy = y - h
  for (let a = 0; a < 8; a++) L.sello(x + Math.cos((a * Math.PI) / 4) * 3, cy + Math.sin((a * Math.PI) / 4) * 3, 2, [255, 214, 56])
  L.sello(x, cy, 3, [150, 80, 24])
}

// ---------- sprites de objetos (originales) ----------
function frameAnillo(f, n = 8) {
  const c = document.createElement('canvas'); c.width = 16; c.height = 18; const x = c.getContext('2d')
  const ancho = Math.max(0.1, Math.abs(Math.cos((f / n) * Math.PI)))
  for (let j = 0; j < 18; j++) for (let i = 0; i < 16; i++) {
    const dx = (i - 7.5) / (7.5 * ancho), dy = (j - 8.5) / 8.5, d = Math.hypot(dx, dy)
    if (d <= 1 && d >= 0.56) {
      x.fillStyle = d > 0.92 ? '#a86400' : d < 0.66 ? '#e0a010' : (dx + dy < -0.2 ? '#fff8b0' : '#ffcc24')
      x.fillRect(i, j, 1, 1)
    }
  }
  return c
}
const FRAMES_ANILLO = Array.from({ length: 8 }, (_, f) => frameAnillo(f))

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
const FRAMES_BICHO = [frameBicho(0), frameBicho(1)]

// ---------- el héroe: esqueleto con cinemática inversa ----------
const SKIN = [232, 180, 138], HAIR = [46, 28, 20], HOOD = [47, 111, 224], HOOD_LUZ = [143, 180, 255], PANTS = [43, 47, 85], SHOE = [216, 56, 44]

let ctx = null
const sq = (x, y, s, c) => { const m = s >> 1; ctx.fillStyle = css(c); ctx.fillRect(Math.round(x) - m, Math.round(y) - m, s, s) }
function trazo(x0, y0, x1, y1, g, c) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) sq(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, g, c) }
function cadena(pts, g, color, borde) {
  for (let i = 0; i < pts.length - 1; i++) trazo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], g + 2, borde)
  for (let i = 0; i < pts.length - 1; i++) trazo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], g, color)
}
function ik(h, f, l1, l2, haciaAdelante) {
  let dx = f[0] - h[0], dy = f[1] - h[1], d = Math.hypot(dx, dy) || 0.001
  d = Math.min(d, l1 + l2 - 0.01)
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  const ux = dx / d, uy = dy / d, mx = h[0] + ux * a, my = h[1] + uy * a
  const k1 = [mx - uy * hh, my + ux * hh], k2 = [mx + uy * hh, my - ux * hh]
  const k = haciaAdelante ? (k1[0] > k2[0] ? k1 : k2) : (k1[0] < k2[0] ? k1 : k2)
  return [h, k, [h[0] + ux * d, h[1] + uy * d]]
}

function dibujarHeroe(ox, oy, h) {
  ctx.save()
  ctx.translate(Math.round(ox), Math.round(oy))
  if (h.mirando < 0) ctx.scale(-1, 1)
  const k = acota(h.sv / 120)
  if (h.estado === 'salto') {
    // bola que gira (al saltar)
    const cy = -10, r = 9
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const d = Math.hypot(i, j)
      if (d <= r + 0.4) { ctx.fillStyle = css(d > r - 1.4 ? OUT : d > 4 ? HOOD : HOOD_LUZ); ctx.fillRect(i, cy + j, 1, 1) }
    }
    ctx.fillStyle = '#fff'
    for (let n = 0; n < 5; n++) { const a = h.giro + n * 0.4; ctx.fillRect(Math.round(Math.cos(a) * 5.5), Math.round(cy + Math.sin(a) * 5.5), 1, 1) }
    ctx.restore(); return
  }
  const bob = h.estado === 'corre' ? Math.abs(Math.sin(h.fase)) * 1.6 * k : Math.sin(h.t * 2.2) * 0.5
  const hip = [0, -15 - bob]
  const lean = h.estado === 'freno' ? -0.34 : k * 0.42
  const sh = [Math.sin(lean) * 10, hip[1] - Math.cos(lean) * 10]
  const A = 2 + 9.5 * k, lift = 1 + 7 * k

  const pata = (fase) => {
    let foot
    if (h.estado === 'freno') foot = fase === h.fase ? [8, 0] : [-2, 0]
    else foot = [-A * Math.cos(fase), -lift * Math.max(0, Math.sin(fase))]
    return ik(hip, foot, 8, 8, true)
  }
  const brazo = (fase) => {
    const sw = 3 + 5.5 * k
    let mano = [sh[0] + sw * Math.cos(fase) + 1, sh[1] + 9 - k * 2 * (1 + Math.sin(fase))]
    if (h.estado === 'freno') mano = [sh[0] + (fase === h.fase ? -5 : 5), sh[1] + 8]
    return ik(sh, mano, 5.5, 5.5, false)
  }
  const f0 = h.fase, f1 = h.fase + Math.PI

  // detrás
  cadena(brazo(f1), 3, HOOD, OUT)
  const pb = pata(f1); cadena(pb, 4, PANTS, OUT); sq(pb[2][0] + 1, pb[2][1] - 1, 5, SHOE)
  // torso
  trazo(hip[0], hip[1] + 2, sh[0], sh[1], 11, OUT); trazo(hip[0], hip[1] + 2, sh[0], sh[1], 9, HOOD)
  trazo(hip[0] + 1, hip[1] - 1, sh[0] + 1, sh[1] + 1, 2, HOOD_LUZ)
  trazo(hip[0], hip[1] + 3, hip[0], hip[1] + 1, 9, PANTS)
  // delante
  const pf = pata(f0); cadena(pf, 4, PANTS, OUT)
  sq(pf[2][0] + 1, pf[2][1] - 1, 5, SHOE); ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(pf[2][0]) - 1, Math.round(pf[2][1]), 5, 1)
  // cabeza
  const cx = sh[0] + Math.sin(lean) * 4 + 1, cy = sh[1] - 6
  for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) {
    const d = Math.hypot(i, j)
    if (d > 6.9) continue
    ctx.fillStyle = css(d > 5.7 ? OUT : (j < -1 && i < 5 ? HAIR : SKIN)); ctx.fillRect(Math.round(cx) + i, Math.round(cy) + j, 1, 1)
  }
  for (const [a, b, c] of [[-5, -7, 3], [-1, -9, 3], [3, -8, 3]]) trazo(cx + a, cy + b + 2, cx + a - 2, cy + b + c + 2, 2, HAIR) // mechones
  ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(cx) + 2, Math.round(cy), 3, 3)
  ctx.fillStyle = css(OUT); ctx.fillRect(Math.round(cx) + 4, Math.round(cy) + 1, 1, 2)
  ctx.fillRect(Math.round(cx) + 3, Math.round(cy) + 4, k > 0.5 ? 3 : 2, 1)
  // brazo frontal
  cadena(brazo(f0), 3, HOOD, OUT); sq(brazo(f0)[2][0], brazo(f0)[2][1], 3, SKIN)
  ctx.restore()
}

// ---------- estado ----------
const cv = document.getElementById('mundo')
ctx = cv.getContext('2d')
const recorrido = document.getElementById('recorrido')
const estaciones = [...document.querySelectorAll('.estacion')]
const N = estaciones.length
const hud = { zona: document.getElementById('hud-zona'), anillos: document.getElementById('hud-anillos'), tiempo: document.getElementById('hud-tiempo'), barra: document.getElementById('ruta-barra') }
const nombres = ['Inicio', 'Qué hago', 'Proyectos', 'Sobre mí', 'Contacto']
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
const DEBUG = location.search.includes('debug')

const P = 3
let VW, VH, WORLD, rango
let capas = null, cam = 0, vel = 0
let anillos = [], enemigos = [], particulas = [], senales = []
let contador = 0, parpadeo = 0, t0 = performance.now(), ultimo = performance.now()
const heroe = { fase: 0, sv: 0, mirando: 1, estado: 'quieto', t: 0, giro: 0, pico: 0, tFreno: 0, jy: 0, vy: 0, enSuelo: true, yPie: 0, lead: 0 }
const telemetria = { fps: 0, vel: 0, estado: 'quieto', cam: 0, jy: 0, fase: 0, anillos: 0 }
window.__nivel = telemetria

const suelo = (x) => Math.round(VH * 0.82 + 6 * Math.sin(x / 55) + 3 * Math.sin(x / 23 + 1) + 9 * Math.sin(x / 170))
const camEn = (f) => f * (WORLD - VW)
const SX = () => Math.floor(VW * 0.3)

function construir() {
  VW = Math.ceil(innerWidth / P); VH = Math.ceil(innerHeight / P)
  cv.width = VW; cv.height = VH
  WORLD = VW * 7
  rango = Math.round((WORLD - VW) * P * 0.85)
  recorrido.style.height = innerHeight + rango + 'px'
  const rnd = semilla(11)
  const ancho = (par) => VW + Math.ceil(WORLD * par) + 4

  // cielo: de día a noche a lo largo del recorrido (con puntos «dithering»)
  const wc = ancho(0.06), cielo = new Lienzo(wc, VH)
  for (let y = 0; y < VH; y++) {
    const v = y / VH, dia = mezcla(DIA_ARRIBA, DIA_ABAJO, v), noche = mezcla(NOCHE_ARRIBA, NOCHE_ABAJO, v)
    for (let x = 0; x < wc; x++) cielo.px(x, y, suave((x / wc - 0.3) / 0.5) > BAYER[y & 3][x & 3] ? noche : dia)
  }
  for (let n = 0; n < wc * VH * 0.0035; n++) {
    const x = (0.35 + rnd() * 0.65) * wc, y = rnd() * VH * 0.65
    cielo.px(x, y, [255, 255, 255])
    if (rnd() < 0.14) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) cielo.px(x + a, y + b, [190, 200, 255])
  }

  const wn = ancho(0.12), nubes = new Lienzo(wn, VH)
  for (let cx = 30; cx < wn; cx += 70 + Math.floor(rnd() * 80)) nube(nubes, cx, Math.round(VH * (0.1 + rnd() * 0.26)), 0.8 + rnd() * 0.7, suave((cx / wn - 0.4) / 0.4))

  const wm1 = ancho(0.15), lejos = new Lienzo(wm1, VH)
  montanas(lejos, VH * 0.62, VH * 0.2, [[132, 126, 214], [160, 154, 232], [196, 192, 250]], 0.25, 0.4)
  const wm2 = ancho(0.27), cerca = new Lienzo(wm2, VH)
  montanas(cerca, VH * 0.66, VH * 0.2, [[96, 78, 168], [124, 104, 196], [156, 138, 226]], 0.1, 1.7)

  const wt = ancho(0.4), tubos = new Lienzo(wt, VH), x0 = Math.floor(wt * 0.5)
  for (const [fy, g] of [[0.3, 7], [0.42, 5]]) {
    const y = Math.round(VH * fy)
    tubos.rect(x0, y, wt - x0, g, TUBO[0]); tubos.rect(x0, y, wt - x0, 1, TUBO[1]); tubos.rect(x0, y + g - 2, wt - x0, 2, TUBO[2])
    for (let x = x0 + 14; x < wt; x += 26) tubos.rect(x, y - 1, 3, g + 2, TUBO[2])
  }
  for (let x = x0 + 60; x < wt; x += 170) for (let y = Math.round(VH * 0.3); y < VH * 0.7; y++) { tubos.px(x, y, TUBO[1]); tubos.px(x + 1, y, TUBO[0]); tubos.px(x + 2, y, TUBO[0]); tubos.px(x + 3, y, TUBO[2]) }

  // colinas lejanas y medias con palmeras (perspectiva atmosférica: más claras mientras más lejos)
  const wl = ancho(0.45), colLejos = new Lienzo(wl, VH)
  pintarColina(colLejos, (x) => VH * 0.7 + 14 * Math.sin(x / 80 + 1) + 7 * Math.sin(x / 31), { haze: 0.5, celda: 8 })
  for (let x = 60; x < wl - 30; x += 90 + Math.floor(rnd() * 70)) palmera(colLejos, x, Math.round(VH * 0.7 + 14 * Math.sin(x / 80 + 1) + 7 * Math.sin(x / 31)) + 1, 34 + Math.floor(rnd() * 14), rnd, 0.5)
  const wmd = ancho(0.7), colMedio = new Lienzo(wmd, VH)
  const altMedio = (x) => VH * 0.74 + 12 * Math.sin(x / 70 + 2) + 6 * Math.sin(x / 27)
  pintarColina(colMedio, altMedio, { haze: 0.22, celda: 8 })
  for (let x = 40; x < wmd - 30; x += 120 + Math.floor(rnd() * 90)) palmera(colMedio, x, Math.round(altMedio(x)) + 1, 52 + Math.floor(rnd() * 20), rnd, 0.22)

  // terreno donde camina el personaje (paralaje 1)
  const terreno = new Lienzo(WORLD, VH)
  pintarColina(terreno, suelo, { celda: 8, profundidad: 0.45 })
  for (let x = 50; x < WORLD - 40; x += 210 + Math.floor(rnd() * 150)) palmera(terreno, x, suelo(x) + 1, 78 + Math.floor(rnd() * 26), rnd, 0)
  const FLOR = ['.pp.pp.', 'pppyppp', '.pp.pp.', '...g...', '..ggg..', '...g...', '...g...']
  const CF = { p: [176, 96, 228], y: [255, 232, 90], g: [40, 156, 44] }
  for (let n = 0; n < WORLD / 26; n++) {
    const x = Math.round(rnd() * (WORLD - 8)), y = suelo(x) - FLOR.length + 1
    if (rnd() < 0.22) girasol(terreno, x, suelo(x), 11 + Math.floor(rnd() * 5))
    else FLOR.forEach((f, j) => [...f].forEach((ch, i) => { if (ch !== '.') terreno.px(x + i, y + j, CF[ch]) }))
  }

  // primer plano (paralaje 1.4): pasto alto y matas en el borde inferior
  const wf = ancho(1.4), frente = new Lienzo(wf, VH)
  for (let x = 0; x < wf; x++) {
    const alto = 3 + Math.floor(hash(x) * 6)
    for (let j = 0; j < alto; j++) frente.px(x, VH - 1 - j, j === alto - 1 ? PASTO_LUZ : (x + j) % 3 === 0 ? PASTO : PASTO_SOMBRA)
  }
  for (let x = 40; x < wf; x += 160 + Math.floor(rnd() * 160)) for (let a = -3; a <= 3; a++) for (let j = 0; j < 12 - Math.abs(a) * 2; j++) frente.px(x + a * 2 + (j >> 3), VH - 1 - j, j % 5 === 0 ? PASTO_LUZ : PASTO)

  capas = { cielo: cielo.volcar(), nubes: nubes.volcar(), lejos: lejos.volcar(), cerca: cerca.volcar(), tubos: tubos.volcar(), colLejos: colLejos.volcar(), colMedio: colMedio.volcar(), terreno: terreno.volcar(), frente: frente.volcar() }

  // objetos del mundo: señales (una por estación), anillos y enemigos
  senales = estaciones.map((_, i) => ({ i, x: Math.round(camEn(i / (N - 1)) + SX() + VW * 0.14) }))
  anillos = []; enemigos = []
  const ar = semilla(5)
  for (let i = 0; i < N - 1; i++) {
    const a = senales[i].x + VW * 0.2, b = senales[i + 1].x - VW * 0.18, tramo = b - a
    for (let k = 0; k < 7; k++) anillos.push({ x: a + k * 16, h: 14, got: false })
    for (let k = 0; k < 9; k++) anillos.push({ x: a + tramo * 0.4 + k * 14, h: 18 + Math.round(Math.sin((k / 8) * Math.PI) * 30), got: false })
    for (let k = 0; k < 6; k++) anillos.push({ x: a + tramo * 0.78 + k * 16, h: 14, got: false })
    for (const f of [0.28, 0.62]) { const ex = Math.round(a + tramo * f); enemigos.push({ x0: ex, x: ex, dir: ar() < 0.5 ? -1 : 1, vivo: true }) }
  }
  particulas = []
}

// ---------- dibujo ----------
function bloque(capa, par, cx) { ctx.drawImage(capa, Math.floor(cx * par), 0, VW, VH, 0, 0, VW, VH) }

function dibujarSenal(s, t, cx) {
  const sx = Math.round(s.x - cx), y = suelo(s.x)
  if (sx < -30 || sx > VW + 30) return
  const meta = s.i === N - 1
  ctx.fillStyle = '#4a2a0e'; ctx.fillRect(sx - 2, y - 44, 5, 44); ctx.fillStyle = '#8a5a2a'; ctx.fillRect(sx - 2, y - 44, 2, 44)
  const w = Math.max(2, Math.round(Math.abs(Math.cos(t * 1.6 + s.i)) * 17))
  ctx.fillStyle = css(OUT); ctx.fillRect(sx - w - 1, y - 62, w * 2 + 3, 20)
  ctx.fillStyle = meta ? '#d8382c' : '#f5c842'; ctx.fillRect(sx - w, y - 61, w * 2 + 1, 18)
  ctx.fillStyle = meta ? '#ffd54a' : '#1a2a7a'; ctx.fillRect(sx - w + 2, y - 59, Math.max(0, w * 2 - 3), 14)
  if (w > 8) { ctx.fillStyle = meta ? '#d8382c' : '#f5c842'; ctx.fillRect(sx - 3, y - 55, 7, 6) }
}

function dibujar(t) {
  const cx = Math.round(cam)
  bloque(capas.cielo, 0.06, cx); bloque(capas.nubes, 0.12, cx); bloque(capas.lejos, 0.15, cx); bloque(capas.cerca, 0.27, cx)
  bloque(capas.tubos, 0.4, cx); bloque(capas.colLejos, 0.45, cx); bloque(capas.colMedio, 0.7, cx)
  ctx.drawImage(capas.terreno, cx, 0, VW, VH, 0, 0, VW, VH)
  for (const s of senales) dibujarSenal(s, t, cx)
  for (const a of anillos) {
    const sx = Math.round(a.x - cx)
    if (!a.got && sx > -12 && sx < VW + 12) ctx.drawImage(FRAMES_ANILLO[Math.floor(t * 11 + a.x * 0.13) % 8], sx - 8, suelo(a.x) - a.h - 9)
  }
  for (const e of enemigos) {
    const sx = Math.round(e.x - cx)
    if (!e.vivo || sx < -16 || sx > VW + 16) continue
    ctx.save(); if (e.dir < 0) { ctx.translate(sx * 2, 0); ctx.scale(-1, 1) }
    ctx.drawImage(FRAMES_BICHO[Math.floor(t * 6) % 2], sx - 12, suelo(e.x) - 16); ctx.restore()
  }
  // sombra del personaje (se achica al saltar)
  const px = SX() + Math.round(heroe.lead), pie = Math.round(heroe.yPie)
  const sombra = Math.max(4, 10 - heroe.jy * 0.12)
  ctx.fillStyle = 'rgba(20,10,40,0.35)'; ctx.fillRect(px - sombra, pie, sombra * 2, 2)
  if (!(parpadeo > 0 && Math.floor(t * 18) % 2 === 0)) dibujarHeroe(px, pie - heroe.jy, { ...heroe, t })
  for (const p of particulas) {
    const sx = Math.round(p.x - cx)
    if (p.tipo === 'anillo') ctx.drawImage(FRAMES_ANILLO[Math.floor(t * 11 + p.x) % 8], sx - 8, Math.round(p.y) - 9)
    else if (p.tipo === 'polvo') { ctx.fillStyle = `rgba(255,236,200,${acota(p.vida * 2)})`; const r = Math.round(2 + (0.5 - p.vida) * 6); ctx.fillRect(sx - r, Math.round(p.y) - r, r * 2, r * 2) }
    else { ctx.fillStyle = '#fff6a0'; ctx.fillRect(sx, Math.round(p.y), 2, 2) }
  }
  bloque(capas.frente, 1.4, cx)
}

// ---------- lógica ----------
const G = 620, SALTO_V = 215
function actualizar(dt, t) {
  const prog = acota(scrollY / Math.max(1, rango))
  const objetivo = camEn(prog)
  if (quieto) { vel = 0; cam = objetivo }
  else {
    // resorte amortiguado: sigue al scroll con inercia (no se «teletransporta» con cada paso de la rueda)
    const k = 70, c = 2 * Math.sqrt(k) * 0.9
    vel += (k * (objetivo - cam) - c * vel) * dt
    cam += vel * dt
  }
  cam = acota(cam, 0, WORLD - VW)

  const h = heroe, v = vel, av = Math.abs(v)
  h.sv += (av - h.sv) * Math.min(1, dt * 10)
  if (av > 10) h.mirando = v > 0 ? 1 : -1
  h.lead += (acota(v * 0.07, -14, 14) - h.lead) * Math.min(1, dt * 8)
  h.t = t
  const charX = Math.floor(cam) + SX() + Math.round(h.lead)
  const sueloY = suelo(charX)

  // salto con gravedad
  if (!h.enSuelo || h.vy > 0) {
    h.vy -= G * dt; h.jy += h.vy * dt
    if (h.jy <= 0) { h.jy = 0; h.vy = 0; h.enSuelo = true; for (let n = 0; n < 5; n++) particulas.push({ x: charX + (n - 2) * 3, y: sueloY - 1, vx: (n - 2) * 0.35, vy: -0.3, vida: 0.5, tipo: 'polvo' }) }
  }
  h.yPie += (sueloY - h.yPie) * Math.min(1, dt * 28)
  if (Math.abs(h.yPie - sueloY) > 12) h.yPie = sueloY

  // estados de animación
  h.pico = Math.max(av, h.pico - 140 * dt)
  if (!h.enSuelo) { h.estado = 'salto'; h.giro += dt * 16 }
  else if (h.pico > 95 && av < h.pico * 0.45 && av > 6) { h.estado = 'freno'; h.tFreno = 0.22 }
  else if (h.estado === 'freno' && h.tFreno > 0) h.tFreno -= dt
  else h.estado = av > 5 ? 'corre' : 'quieto'
  if (h.estado === 'freno' && h.tFreno <= 0) h.estado = av > 5 ? 'corre' : 'quieto'
  if (h.estado === 'corre') h.fase += Math.min(av, 150) * dt * 0.24 // tope: con scroll muy rápido las piernas no se «desdibujan»
  if (h.estado === 'freno' && Math.random() < 0.5) particulas.push({ x: charX - h.mirando * 6, y: sueloY - 2, vx: -h.mirando * 0.4, vy: -0.2, vida: 0.45, tipo: 'polvo' })

  if (parpadeo > 0) parpadeo -= dt
  const centroY = sueloY - 12 - h.jy

  for (const a of anillos) {
    if (a.got) continue
    if (Math.abs(a.x - charX) < 9 && Math.abs(suelo(a.x) - a.h - centroY) < 14) {
      a.got = true; contador++
      for (let n = 0; n < 5; n++) particulas.push({ x: a.x, y: suelo(a.x) - a.h, vx: (n - 2) * 0.45, vy: -1.3 - n * 0.1, vida: 0.4, tipo: 'chispa' })
    }
  }
  for (const e of enemigos) {
    if (!e.vivo) continue
    e.x += e.dir * 24 * dt; if (Math.abs(e.x - e.x0) > 30) e.dir *= -1
    if (Math.abs(e.x - charX) < 12) {
      if (!h.enSuelo && h.vy <= 40 && h.jy > 4) { e.vivo = false; h.vy = 150; for (let n = 0; n < 7; n++) particulas.push({ x: e.x, y: suelo(e.x) - 6, vx: (n - 3) * 0.6, vy: -1.5, vida: 0.5, tipo: 'chispa' }) }
      else if (parpadeo <= 0) {
        const perdidos = Math.min(contador, 5); contador -= perdidos; parpadeo = 1
        for (let n = 0; n < perdidos; n++) particulas.push({ x: charX, y: sueloY - 14, vx: (n - perdidos / 2) * 0.8, vy: -2.2 - (n % 3) * 0.4, vida: 1.4, tipo: 'anillo' })
        e.vivo = false
      }
    }
  }
  for (const p of particulas) { p.x += p.vx; p.y += p.vy; if (p.tipo !== 'polvo') p.vy += 0.12; p.vida -= dt; if (p.tipo === 'anillo' && p.y > suelo(p.x) - 4) { p.y = suelo(p.x) - 4; p.vy *= -0.55 } }
  particulas = particulas.filter((p) => p.vida > 0)

  // paneles: visibles cerca de su estación
  estaciones.forEach((el, i) => {
    const o = acota(1 - (Math.abs(prog - i / (N - 1)) - 0.03) / 0.05)
    el.style.opacity = o.toFixed(3)
    el.style.transform = `translateX(${Math.round((1 - o) * 40)}px)`
    el.classList.toggle('activa', o > 0.6)
    el.toggleAttribute('inert', o < 0.2)
  })
  hud.zona.textContent = nombres[Math.round(prog * (N - 1))] ?? ''
  hud.anillos.textContent = String(contador).padStart(3, '0')
  const seg = Math.floor((performance.now() - t0) / 1000)
  hud.tiempo.textContent = `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`
  hud.barra.style.width = prog * 100 + '%'
}

let fpsMuestras = []
function bucle(ahora) {
  const dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora
  const t = Math.max(0, (ahora - t0) / 1000) // nunca negativo (el primer cuadro puede llegar un instante antes que t0)
  actualizar(dt, t)
  dibujar(t)
  fpsMuestras.push(dt); if (fpsMuestras.length > 30) fpsMuestras.shift()
  Object.assign(telemetria, { fps: Math.round(fpsMuestras.length / (fpsMuestras.reduce((a, b) => a + b, 0) || 1)), vel: Math.round(vel), estado: heroe.estado, cam: Math.round(cam), jy: Math.round(heroe.jy), fase: +heroe.fase.toFixed(2), anillos: contador })
  if (DEBUG) { const el = document.getElementById('depuracion'); if (el) el.textContent = JSON.stringify(telemetria) }
  requestAnimationFrame(bucle)
}

// ---------- entradas ----------
function saltar() { if (heroe.enSuelo) { heroe.enSuelo = false; heroe.vy = SALTO_V } }
function soltarSalto() { if (heroe.vy > 90) heroe.vy *= 0.55 } // salto corto si se suelta pronto
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return
  if ((e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') && !e.repeat) { e.preventDefault(); saltar() }
  else if (e.key === 'ArrowRight' || e.key === 'd') scrollBy({ top: 90 })
  else if (e.key === 'ArrowLeft' || e.key === 'a') scrollBy({ top: -90 })
})
addEventListener('keyup', (e) => { if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') soltarSalto() })
cv.addEventListener('pointerdown', saltar)
cv.addEventListener('pointerup', soltarSalto)
let esperar
addEventListener('resize', () => { clearTimeout(esperar); esperar = setTimeout(construir, 200) })

if (DEBUG) { const pre = document.createElement('pre'); pre.id = 'depuracion'; pre.style.cssText = 'position:fixed;left:8px;bottom:36px;z-index:20;margin:0;padding:4px 8px;background:rgba(0,0,0,.7);color:#8f8;font:12px monospace'; document.body.append(pre) }
construir()
requestAnimationFrame(bucle)
