// Fondo «pueblo granja» estilo Stardew: mapa armado por código con el Farm RPG - Tiny Asset Pack (EmanuelleDev, versión completa con licencia comercial).
// Cada estación usa sus propias losetas y árboles del paquete (primavera → verano → otoño → invierno con el scroll) y el día pasa solo.
import { aprendeBlob, pintaBlob, lienzo, datos, T } from './teselas.js'
import { armaInterior, PUNTOS, ENTRADA, AN as AN_I, AL as AL_I } from './interior.js'
const enc = (s) => s.replace(/,/g, '').split('/').map(encodeURIComponent).join('/')
export const PACK = '/pueblo/farm/'
const cv = document.getElementById('mundo'), ctx = cv.getContext('2d')
const Q = new URLSearchParams(location.search)
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches

// ============ utilidades ============
const cargar = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { console.warn('No cargó', u); ok(null) }; i.src = PACK + enc(u) })
const lerp = (a, b, t) => a + (b - a) * t
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
function hash(x, y) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
function ruido(x, y) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), sx), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), sx), sy) }
function semilla(n) { let s = n >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296) }
function distSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1; let t = ((px - ax) * dx + (py - ay) * dy) / l; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) }
const distPoli = (px, py, pts) => { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) m = Math.min(m, distSeg(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return m }
const ES = ['Spring', 'Summer', 'Fall', 'Winter']

// ============ mapa (losetas de 16 px; los vértices del autoteselado están en las esquinas) ============
const COLS = 120, FILAS = 62, MW = COLS * T, MH = FILAS * T
const LAGO = [16, 13, 10, 5.6], ESTANQUE = [44, 43, 5.5, 3.2]
const enElipse = (x, y, [cx, cy, rx, ry], extra = 0) => ((x - cx) / (rx + extra)) ** 2 + ((y - cy) / (ry + extra)) ** 2 + (ruido(x * 0.45, y * 0.45) - 0.5) * 0.25 < 1
const esAgua = (x, y) => enElipse(x, y, LAGO) || enElipse(x, y, ESTANQUE)
// casas: sprite del paquete (y su versión nevada), esquina superior izquierda en losetas, puerta en píxeles del sprite
const CASAS = [
  { img: '8', x: 30, y: 4, puerta: [24, 92], granja: true },
  { img: '3', inv: '4', x: 63, y: 16, puerta: [49, 96] },
  { img: '10', x: 72, y: 16, puerta: [52, 102] },
  { img: '11', x: 78, y: 16, puerta: [27, 95] },
  { img: '7', inv: '1', x: 87, y: 16, puerta: [28, 95] },
  { img: '6', inv: '5', x: 96, y: 17, puerta: [26, 88] },
  { img: '7', inv: '1', x: 64, y: 36, puerta: [28, 95] },
  { img: '11', x: 88, y: 36, puerta: [27, 95] },
  { img: '3', inv: '4', x: 97, y: 36, puerta: [49, 96] },
]
const puerta = (c) => [c.x + c.puerta[0] / T, c.y + c.puerta[1] / T] // en losetas
const PLAZA = [82, 33, 4.6]
const PARCELA = { x: 36, y: 15, w: 10, h: 6 }
const CORRAL = { x: 50, y: 6, w: 11, h: 12 }
const CAMINOS = [ // [puntos, semiancho] en losetas
  [[[-2, 25], [30, 25.3], [60, 24.8], [90, 25.2], [122, 25]], 1.5],
  [[[PLAZA[0], 25], [PLAZA[0], 45]], 1.2],
  [[[60, 45.2], [80, 44.8], [106, 45.2]], 1.3],
  [[[26, 25], [28, 36], [34, 46], [36, 64]], 1.2],
  [[[24.5, 25], [21, 20.6]], 1.1],
  [[[55.5, CORRAL.y + CORRAL.h], [55.5, 25]], 1.1],
  ...CASAS.map((c) => { const [px, py] = puerta(c); return [[[px, py + 0.6], [px, c.y < 30 ? 25 : 45]], 1] }),
]
const distCamino = (x, y) => {
  let m = Math.hypot(x - PLAZA[0], (y - PLAZA[1]) * 1.1) - PLAZA[2] - (ruido(x * 0.5, y * 0.5) - 0.5) * 0.3
  for (const [p, a] of CAMINOS) m = Math.min(m, distPoli(x, y, p) - a - (ruido(x * 0.5, y * 0.5) - 0.5) * 0.3)
  return m
}
const enParcela = (x, y) => x >= PARCELA.x && x <= PARCELA.x + PARCELA.w && y >= PARCELA.y && y <= PARCELA.y + PARCELA.h
const PATIO = [27, 12, 40, 14.5] // tierra frente a la casa de la granja
const esPasto = (x, y) => distCamino(x, y) > 0 && !(x >= PARCELA.x - 1 && x <= PARCELA.x + PARCELA.w + 1 && y >= PARCELA.y - 1 && y <= PARCELA.y + PARCELA.h + 1) &&
  !(x >= PATIO[0] && x <= PATIO[2] && y >= PATIO[1] && y <= PATIO[3] && ruido(x * 0.7, y * 0.7) > 0.2)

// ============ estado ============
let A, suelos = [], objetos = [], animales = [], cultivos = [], destellos = [], copos = [], luciernagas = [], mariposas = [], gente = [], solidos = []
// modo: 'fondo' (el granjero sigue su guion) · 'fuera' / 'dentro' (lo controla el visitante)
const juego = { t: 0, scroll: 0, camx: 0, camy: 0, escala: 2, modo: 'fondo', fundido: 0 }
const control = { x: 0, y: 0, accion: false, quieto: false }
let casa = null, cercaDe = null // interior cargado y punto con el que se puede interactuar

// ============ carga ============
const ARBOLES = { // rectángulos 32×46 por estación (con sombra incluida); el tronco toca el suelo en y=44
  arce: { img: 'Objects/Tree/Common/Shadow/Maple Tree.png', est: [[0, 49], [32, 49], [64, 49], [96, 49]] },
  abedul: { img: 'Objects/Tree/Common/Shadow/Birch Tree.png', est: [[128, 50], [96, 2], [128, 2], [160, 2]] },
  caoba: { img: 'Objects/Tree/Common/Shadow/Mahogany Tree.png', est: [[96, 1], [192, 1], [128, 1], [160, 1]] },
  pino: { img: 'Objects/Tree/Common/Shadow/Pine Tree.png', est: [[96, 2], [96, 2], [96, 2], [128, 2]] },
}
const EXT = 'Objects/Exterior/'
const SUELTOS = {
  cerca: EXT + 'Fence and Bridge/Fence Wood.png', pozo: EXT + 'Well .png', farol: EXT + 'Street Lamp.png', buzon: EXT + 'Mailbox.png', tablon: EXT + 'Notice Boards.png',
  fuente: EXT + 'Water fountain.png', espanta: EXT + 'Scarescrow.png', heno: EXT + 'Hay Bales.png', barriles: EXT + 'Village Barrels.png', tendedero: EXT + 'Village Clotheslines.png',
  baldes: EXT + 'Wooden Buckets.png', muneco: EXT + 'Snowman.png', picnic: EXT + 'Picnic.png', letreros: EXT + 'Village Signs.png', pila: EXT + 'Stacked Barrels.png', pajarera: EXT + 'Birdhouse.png',
  escalon: EXT + 'Houses/Door, windows, and chimney/Stairs.png', emojis: 'UI/speech bubble, emojis, reaction.png', props: 'Tileset/ALL props seasons.png', agua1: 'Tileset/Water tile.png', arada: 'Tileset/Tilled Soil and wet soil.png',
}
const CULTIVOS = [ // por estación (en invierno el campo queda en descanso)
  ['Crops/Spring/Carrot.png', 'Crops/Spring/Cabbage.png', 'Crops/Spring/Cauliflower.png', 'Crops/Spring/Strawberry.png'],
  ['Crops/Summer/Tomato.png', 'Crops/Summer/Melon.png', 'Crops/Summer/Sunflower.png', 'Crops/Summer/Hot Pepper.png'],
  ['Crops/Fall/Pumpkin.png', 'Crops/Fall/Beetroot.png', 'Crops/Fall/Grapes.png', 'Crops/Fall/Corn.png'],
]
const AN = 'Animals/'
const BICHOS = {
  gallina: [AN + 'Farm/Chicken/Chicken White.png', AN + 'Farm/Chicken/Chicken Brown White.png', AN + 'Farm/Chicken/Chicken Blonde.png', AN + 'Farm/Chicken/Chicken Black.png'],
  pollito: [AN + 'Farm/Chicken/Baby Chicken Yellow.png'],
  vaca: [AN + 'Farm/Cow/Common Cow/Female Cow Brown.png', AN + 'Farm/Cow/Common Cow/Male Cow Black.png'],
  oveja: [AN + 'Farm/Sheep/Sheep Female.png', AN + 'Farm/Sheep/Sheep Male.png'],
  cerdo: [AN + 'Farm/Pig/Pig Pink.png'], cabra: [AN + 'Farm/Goat/Goat Female Brown.png'],
  pato: [AN + 'Farm/Ducks/Duck Mallad.png', AN + 'Farm/Ducks/Duck White.png', AN + 'Farm/Ducks/Duck Mallad Female.png'],
  perro: [AN + 'Pets/Dogs/1/1.png'], gato: [AN + 'Pets/Cats/1/Ginger.png'], conejo: [AN + 'Forest/Rabbit/Rabbit Brown.png'], cuervo: [AN + 'Forest/Crow/Crow.png'],
  mariposa: [AN + 'Forest/Bugs/Butterfly/Butterflies.png'],
}
async function cargarTodo() {
  const I = {}, tareas = []
  const pide = (k, u) => tareas.push(cargar(u).then((i) => { I[k] = i }))
  ES.forEach((s, e) => { pide('pasto' + e, `Tileset/Tileset Grass ${s}.png`); pide('orilla' + e, `Tileset/Tileset Grass Water ${s}.png`) })
  for (const [k, a] of Object.entries(ARBOLES)) pide(k, a.img)
  for (const [k, u] of Object.entries(SUELTOS)) pide(k, u)
  for (const c of new Set(CASAS.flatMap((c) => [c.img, c.inv].filter(Boolean)))) pide('casa' + c, EXT + 'Houses/' + c + '.png')
  CULTIVOS.flat().forEach((u) => pide(u, u))
  for (const [k, l] of Object.entries(BICHOS)) l.forEach((u, i) => pide(k + i, u))
  await Promise.all(tareas)
  // autoteselado: pasto (islas sobre transparente) y orilla del agua; la tierra llena sale de las losetas limpias del bloque de tierra
  const opaco = (r, g, b, a) => a > 128, macizo = (r, g, b, a) => a > 250
  const capas = ES.map((s, e) => {
    const pasto = aprendeBlob(I['pasto' + e], [[0, 0, 12, 8]], opaco, { lleno: macizo })
    const claro = (r, g, b, a) => a > 250 && r + g + b > 360
    const tierra = aprendeBlob(I['pasto' + e], [[4, 8, 4, 4], [16, 8, 4, 4], [4, 12, 4, 4]], opaco, { lleno: claro }).tabla.get(255) || [[5 * T, 9 * T]]
    const orilla = { img: I['orilla' + e], tabla: pasto.tabla, cache: new Map() } // misma distribución que la hoja de pasto
    return { pasto, tierra, orilla }
  })
  const arada = aprendeBlob(I.arada, [[0, 0, 12, 4]], opaco, { lleno: macizo })
  return { I, capas, arada }
}

// ============ suelo por estación ============
function pintaSuelo(e) {
  const c = lienzo(MW, MH), g = c.getContext('2d'), { I, capas, arada } = A, { pasto, tierra, orilla } = capas[e]
  const imgP = I['pasto' + e]
  for (let y = 0; y < FILAS; y++) for (let x = 0; x < COLS; x++) { const [sx, sy] = tierra[Math.floor(hash(x + 7, y + 3) * tierra.length)]; g.drawImage(imgP, sx, sy, T, T, x * T, y * T, T, T) }
  const cen = (f) => (x, y) => f(x + 0.5, y + 0.5)
  pintaBlob(g, pasto, COLS, FILAS, cen(esPasto), (x, y) => hash(x * 7, y * 11))
  // agua: relleno bajo el agua y bajo la orilla; la orilla (pasto con borde de agua) solo en las celdas secas junto al agua
  const seco = cen((x, y) => !esAgua(x, y))
  const junto = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!seco(x + dx, y + dy)) return true; return false }
  for (let y = 0; y < FILAS; y++) for (let x = 0; x < COLS; x++) {
    if (!junto(x, y)) continue
    if (e < 3) g.drawImage(I.agua1, 0, 0, T, T, x * T, y * T, T, T); else g.drawImage(I.orilla3, 24 * T, 2 * T, T, T, x * T, y * T, T, T)
  }
  pintaBlob(g, orilla, COLS, FILAS, seco, (x, y) => hash(x * 3, y * 5), junto)
  // campo arado
  pintaBlob(g, arada, COLS, FILAS, (x, y) => x >= PARCELA.x && x < PARCELA.x + PARCELA.w && y >= PARCELA.y && y < PARCELA.y + PARCELA.h, (x, y) => hash(x * 5, y * 3))
  // detalles planos de la estación: matas y florcitas sobre el pasto, piedritas sobre la tierra
  const r = semilla(30 + e)
  for (let k = 0; k < 500; k++) {
    const x = Math.floor(r() * COLS), y = Math.floor(r() * FILAS), i = Math.floor(r() * 8)
    if (!esPasto(x, y) || !esPasto(x + 1, y) || !esPasto(x, y + 1) || !esPasto(x + 1, y + 1) || esAgua(x, y) || esAgua(x + 1, y + 1)) continue
    if (r() < 0.55) g.drawImage(I.props, i * T, e * T, T, T, x * T + 8, y * T + 8, T, T)
  }
  for (let k = 0; k < 260; k++) {
    const x = r() * COLS, y = r() * FILAS
    if (distCamino(x, y) > -0.3 || esAgua(Math.round(x), Math.round(y))) continue
    g.drawImage(I.props, Math.floor(r() * 3) * T, 6 * T, T, T, Math.round(x * T), Math.round(y * T), T, T)
  }
  return c
}

// ============ objetos ============
// ventanas de una casa: píxeles de vidrio celeste agrupados → puntos de luz de noche
function ventanas(img) {
  const d = datos(img), W = img.width, H = img.height, pts = []
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (d[i + 3] > 200 && d[i + 2] > 170 && d[i + 1] > 150 && d[i] < 150) pts.push([x, y]) }
  const grupos = []
  for (const [x, y] of pts) { const g = grupos.find((q) => Math.abs(q.x / q.n - x) < 9 && Math.abs(q.y / q.n - y) < 9); if (g) { g.x += x; g.y += y; g.n++ } else grupos.push({ x, y, n: 1 }) }
  return grupos.filter((g) => g.n > 6).map((g) => [g.x / g.n, g.y / g.n, Math.min(22, 8 + g.n / 3)])
}
// casas sin versión de invierno en el paquete: las tejas rojizas de la mitad de arriba se vuelven nieve (con su sombreado)
function nevada(img) {
  const c = lienzo(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0)
  const id = g.getImageData(0, 0, c.width, c.height), d = id.data, W = c.width, H = c.height
  for (let y = 0; y < H * 0.5; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2], l = (r * 2 + gg * 3 + b) / 6
    if (d[i + 3] < 128 || r < gg + 35 || r < b + 35 || l < 55) continue // solo teja rojiza; deja el contorno oscuro
    const t = Math.min(1, Math.max(0, (l - 55) / 110)), n = [lerp(178, 252, t), lerp(192, 253, t), lerp(225, 255, t)]
    d[i] = n[0]; d[i + 1] = n[1]; d[i + 2] = n[2]
  }
  g.putImageData(id, 0, 0); return c
}
function construir() {
  const { I } = A, r = semilla(4)
  const ocupado = []
  const libre = (x, y, rad) => ocupado.every(([ox, oy, or]) => Math.hypot(x - ox, (y - oy) * 1.3) > rad + or)
  const ocupa = (x, y, rad) => ocupado.push([x, y, rad])
  const spr = (img, sx, sy, w, h, x, y, extra = {}) => { const o = { tipo: 'spr', img, sx, sy, w, h, x: Math.round(x), y: Math.round(y), ax: Math.round(w / 2), ay: h - 1, ...extra }; objetos.push(o); return o }
  // casas (con sus ventanas para la noche)
  A.luces = new Map()
  for (const c of CASAS) {
    const im = I['casa' + c.img], x = c.x * T, y = c.y * T
    if (!A.luces.has(c.img)) A.luces.set(c.img, ventanas(im))
    if (!c.inv && !I['casa' + c.img + 'n']) I['casa' + c.img + 'n'] = nevada(im)
    objetos.push({ tipo: 'casa', c, x: x + im.width / 2, y: y + c.puerta[1] + 1, x0: x, y0: y }) // se ordena por la línea de la puerta: quien está delante se dibuja encima
    for (let dx = 0; dx <= im.width; dx += 16) for (let dy = im.height * 0.35; dy <= im.height; dy += 16) ocupa(x + dx, y + dy, 14)
    const [px, py] = puerta(c); if (!c.granja) spr(I.buzon, 4, 14, 11, 18, (px - 1.6) * T, (py + 0.9) * T)
  }
  // cercas de madera: tramo horizontal (inicio, medio, fin) y laterales con postes
  const cercaH = (x0, x1, y) => { for (let x = x0; x <= x1; x++) spr(I.cerca, x === x0 ? 0 : x === x1 ? 32 : 16, 32, 16, 16, x * T + 8, y * T + 15, { ay: 15 }); ocupa((x0 + x1) / 2 * T, y * T, 6) }
  const cercaV = (x, y0, y1, der) => { for (let y = y0; y < y1; y++) spr(I.cerca, der ? 32 : 0, 16, 16, 16, x * T + 8, y * T + 15, { ay: 15 }) }
  const c = CORRAL, hueco = 55
  cercaH(c.x, c.x + c.w, c.y); cercaH(c.x, hueco - 1, c.y + c.h); cercaH(hueco + 1, c.x + c.w, c.y + c.h)
  cercaV(c.x, c.y + 1, c.y + c.h); cercaV(c.x + c.w, c.y + 1, c.y + c.h, true)
  for (let x = c.x; x <= c.x + c.w; x += 2) for (let y = c.y; y <= c.y + c.h; y += 2) ocupa(x * T, y * T, 12)
  cercaH(PARCELA.x - 1, PARCELA.x + PARCELA.w + 1, PARCELA.y - 1)
  for (let x = PARCELA.x - 1; x <= PARCELA.x + PARCELA.w + 1; x++) for (let y = PARCELA.y - 1; y <= PARCELA.y + PARCELA.h + 1; y++) ocupa(x * T, y * T, 8)
  // granja: pozo, heno, barriles, baldes, espantapájaros
  objetos.push({ tipo: 'pozo', x: 27 * T, y: 13 * T }); ocupa(27 * T, 13 * T, 18)
  spr(I.heno, 0, 0, 32, 16, 46.5 * T, 13.4 * T); spr(I.heno, 33, 0, 13, 16, 48.6 * T, 13.6 * T); ocupa(47 * T, 13 * T, 20)
  spr(I.pila, 2, 5, 43, 38, 41.5 * T, 12.6 * T); ocupa(41.5 * T, 12.4 * T, 20)
  spr(I.baldes, 2, 1, 11, 15, 29 * T, 13.4 * T); spr(I.barriles, 9, 9, 15, 17, 39.3 * T, 13.6 * T)
  spr(I.espanta, 9, 5, 14, 27, (PARCELA.x + 0.5) * T, (PARCELA.y + 3.2) * T)
  // pueblo: fuente en la plaza, faroles, tablón, letreros, tendedero, picnic, pajarera
  objetos.push({ tipo: 'fuente', x: PLAZA[0] * T, y: (PLAZA[1] + 1.2) * T }); ocupa(PLAZA[0] * T, PLAZA[1] * T, 30)
  for (const [fx, fy] of [[PLAZA[0] - 4.2, PLAZA[1] - 2.5], [PLAZA[0] + 4.6, PLAZA[1] - 2.5], [PLAZA[0] - 4.2, PLAZA[1] + 3.6], [PLAZA[0] + 4.6, PLAZA[1] + 3.6], [30, 26.9], [60, 26.9], [104, 26.9]]) { spr(I.farol, 4, 1, 25, 37, fx * T, fy * T, { luz: [0, -30] }); ocupa(fx * T, fy * T, 8) }
  spr(I.tablon, 1, 5, 30, 27, (PLAZA[0] - 2.4) * T, 27.4 * T); ocupa((PLAZA[0] - 2.4) * T, 27.4 * T, 14)
  spr(I.letreros, 2, 1, 26, 29, 23.6 * T, 23.4 * T); spr(I.letreros, 2, 1, 26, 29, 61.5 * T, 23.4 * T)
  spr(I.tendedero, 6, 10, 36, 21, 103 * T, 23.4 * T); ocupa(103 * T, 23 * T, 18)
  spr(I.picnic, 50, 2, 44, 44, 52 * T, 38 * T, { plano: true, ay: 22 }); ocupa(52 * T, 37 * T, 26)
  spr(I.pajarera, 3, 10, 11, 21, 62 * T, 14.6 * T)
  spr(I.pila, 2, 5, 43, 38, 92 * T, 47.2 * T); spr(I.barriles, 41, 8, 15, 17, 75 * T, 23.4 * T); spr(I.baldes, 51, 3, 10, 12, 76.2 * T, 23.5 * T)
  objetos.push({ tipo: 'muneco', x: (PLAZA[0] + 2.8) * T, y: (PLAZA[1] + 4.2) * T })
  // cultivos: 4 filas de 9; cada fila un tipo y en distintas etapas
  for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) cultivos.push({ fila: j, x: (PARCELA.x + 1 + i) * T, y: (PARCELA.y + 1.9 + j * 1.25) * T, d: hash(i, j) })
  // árboles: borde denso de bosque + sueltos (evitando agua, caminos y construcciones)
  const tipos = Object.keys(ARBOLES)
  const arbolOk = (x, y, rad) => { const tx = x / T, ty = y / T; if (tx > CORRAL.x - 2 && tx < CORRAL.x + CORRAL.w + 2 && ty > CORRAL.y - 1 && ty < CORRAL.y + CORRAL.h + 3) return false; return esPasto(Math.round(tx), Math.round(ty)) && distCamino(tx, ty) > 1.2 && !enElipse(tx, ty, LAGO, 1.5) && !enElipse(tx, ty, ESTANQUE, 1.5) && libre(x, y, rad) }
  let narb = 0
  for (let k = 0; k < 9000 && narb < 460; k++) {
    const x = r() * MW, y = 30 + r() * (MH - 10), borde = Math.min(x, MW - x, y, MH - y) / T
    const enPueblo = x / T > 58 && x / T < 108 && y / T > 12 && y / T < 50
    if (r() > (borde < 4 ? 0.95 : borde < 8 ? 0.4 : enPueblo ? 0.015 : 0.16)) continue
    if (!arbolOk(x, y, 13)) continue
    const t = tipos[Math.floor(hash(x | 0, y | 0) * (borde < 6 ? 4 : 3))]
    objetos.push({ tipo: 'arbol', a: t, x: Math.round(x), y: Math.round(y) }); ocupa(x, y, 13); narb++
  }
  // plantas y flores de la estación (de pie, con su propio orden de dibujo)
  for (let k = 0; k < 1600; k++) {
    const x = r() * MW, y = r() * MH, i = 8 + Math.floor(r() * 7)
    if (r() > 0.4 || !arbolOk(x, y, 6)) continue
    objetos.push({ tipo: 'planta', i, x: Math.round(x), y: Math.round(y) }); ocupa(x, y, 6)
  }
  // animales
  const zona = (x, y, w, h) => ({ x, y, w, h })
  const anim = (tipo, var_, n, z, v) => { for (let i = 0; i < n; i++) animales.push({ tipo, img: I[tipo + (var_ + i) % BICHOS[tipo].length], x: (z.x + 1.5 + r() * (z.w - 3)) * T, y: (z.y + 1.5 + r() * (z.h - 3)) * T, zona: z, v, vx: 0, vy: 0, espera: r() * 3, f: r() * 4, volteo: r() < 0.5 }) }
  anim('vaca', 0, 2, CORRAL, 7); anim('oveja', 0, 2, CORRAL, 7); anim('cerdo', 0, 1, CORRAL, 8); anim('cabra', 0, 1, CORRAL, 8)
  anim('gallina', 0, 4, zona(26, 11, 14, 4), 10); anim('pollito', 0, 3, zona(26, 11, 14, 4), 9)
  anim('gallina', 2, 2, zona(68, 38, 8, 5), 10)
  anim('pato', 0, 3, zona(ESTANQUE[0] - ESTANQUE[2] + 1.5, ESTANQUE[1] - ESTANQUE[3] + 1, ESTANQUE[2] * 2 - 2, ESTANQUE[3] * 2 - 1.5), 6)
  anim('pato', 1, 2, zona(LAGO[0] - 6, LAGO[1] - 3, 12, 5), 6)
  anim('perro', 0, 1, zona(PLAZA[0] - 7, PLAZA[1] - 5, 14, 11), 16); anim('gato', 0, 1, zona(92, 22, 6, 3), 9)
  anim('conejo', 0, 3, zona(4, 36, 20, 14), 14); anim('cuervo', 0, 2, zona(PARCELA.x, PARCELA.y, PARCELA.w, PARCELA.h), 12)
  // choques para el modo jugar: rectángulos [x1, y1, x2, y2] en píxeles del mundo
  solidos = []
  for (const o of objetos) {
    if (o.tipo === 'casa') {
      const im = I['casa' + o.c.img], [px] = [o.x0 + o.c.puerta[0]], fondoCasa = o.y0 + (o.c.granja ? 119 : o.c.puerta[1] + 1)
      if (o.c.granja) { solidos.push([o.x0 + 2, o.y0 + im.height * 0.4, px - 9, fondoCasa], [px + 9, o.y0 + im.height * 0.4, o.x0 + im.width - 2, fondoCasa], [px - 9, o.y0 + im.height * 0.4, px + 9, o.y0 + o.c.puerta[1] - 4]) }
      else solidos.push([o.x0 + 3, o.y0 + im.height * 0.4, o.x0 + im.width - 3, fondoCasa])
    } else if (o.tipo === 'arbol') solidos.push([o.x - 5, o.y - 6, o.x + 5, o.y])
    else if (o.tipo === 'pozo') solidos.push([o.x - 13, o.y - 14, o.x + 13, o.y])
    else if (o.tipo === 'fuente') solidos.push([o.x - 22, o.y - 22, o.x + 22, o.y])
    else if (o.tipo === 'spr' && !o.plano) solidos.push([o.x - o.ax + 1, o.y - Math.min(8, o.h * 0.4), o.x - o.ax + o.w - 1, o.y + 1])
  }
  // partículas
  const rs = semilla(9)
  for (let i = 0; i < 160; i++) copos.push({ x: rs(), y: rs(), v: 0.5 + rs(), f: rs() * 6.28, c: rs() })
  for (let i = 0; i < 70; i++) luciernagas.push({ x: rs() * MW, y: rs() * MH, f: rs() * 6.28, v: 3 + rs() * 5 })
  for (let i = 0; i < 12; i++) mariposas.push({ x: rs() * MW, y: rs() * MH, f: rs() * 6.28, fila: Math.floor(rs() * 10) })
  for (let y = 0; y < FILAS; y++) for (let x = 0; x < COLS; x++) if (esAgua(x, y) && esAgua(x + 1, y) && esAgua(x, y + 1) && hash(x, y * 9) < 0.3) destellos.push({ x: x * T + 3 + hash(x, y) * 10, y: y * T + 4 + hash(y, x) * 8, f: hash(x * 2, y) * 6.28, w: 2 + Math.floor(hash(x, y * 3) * 3) })
}

// ============ animales ============
const BESTIARIO = {
  gallina: { cel: 16, ax: 8, ay: 14, anda: 1, quieta: 0, n: 4, mira: 'izq' },
  pollito: { cel: 16, ax: 8, ay: 14, anda: 1, quieta: 0, n: 4, mira: 'izq' },
  vaca: { cel: 32, ax: 16, ay: 30, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  oveja: { cel: 32, ax: 16, ay: 30, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  cerdo: { cel: 32, ax: 16, ay: 30, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  cabra: { cel: 32, ax: 16, ay: 30, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  pato: { cel: 16, ax: 8, ay: 13, anda: 9, quieta: 9, n: 4, mira: 'der', nada: true },
  perro: { cel: 32, ax: 16, ay: 28, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  gato: { cel: 32, ax: 16, ay: 28, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  conejo: { cel: 16, ax: 8, ay: 14, anda: 0, quieta: 0, n: 4, mira: 'der' },
  cuervo: { cel: 32, ax: 16, ay: 30, anda: 2, quieta: 0, n: 5, mira: 'izq', picotea: true },
}

// ============ personas: capas del personaje modular (piel, ropa, ojos, pelo, accesorio y herramienta) ============
const PJ = 'Character/Character/PNG/'
const ANIMS = {
  quieto: { dir: '1. Idle', n: 4, vel: 5 },
  anda: { dir: '2. Walk', n: 6, vel: 10 },
  riega: { dir: '7. Watering', n: 8, vel: 7, arma: 'Weapons/Watering/1.png' },
  pesca: { dir: '12.1. Fishing - Wait', n: 4, vel: 3, arma: 'Weapons/1.png' },
  azada: { dir: '4. Pickaxe, Hoe and Catching insects', n: 6, vel: 7, arma: 'Weapons/Hoe/1.png' },
}
const DIR_I = { abajo: 0, arriba: 1, der: 2, izq: 2 }
async function arma(p) {
  const out = {}
  for (const [k, a] of Object.entries(ANIMS)) {
    if (!p.usa.includes(k)) continue
    const capas = [`Skins/${p.piel}.png`, `Clothers/Farm/${p.ropa}.png`, `Eyes/${p.ojos}.png`, `Hair's/${p.pelo}.png`, p.acc && `Acc/${p.acc}.png`].filter(Boolean)
    const ims = await Promise.all(capas.map((c) => cargar(PJ + a.dir + '/' + c)))
    const c = lienzo(a.n * 4 * 32, 32), g = c.getContext('2d')
    for (const im of ims) if (im) g.drawImage(im, 0, 0)
    out[k] = { img: c, arma: a.arma ? await cargar(PJ + a.dir + '/' + a.arma) : null }
  }
  return out
}

// guion del granjero (losetas): sale de casa, riega, pasa por el corral, va a la plaza, al lago y vuelve
const P = (x, y) => [x * T, y * T]
const PUERTA = puerta(CASAS[0])
const regar = (i, j) => { const x = PARCELA.x + 1 + i + 0.95, y = PARCELA.y + 1.9 + j * 1.25; return [{ ir: P(x, y + 0.62) }, { ir: P(x, y + 0.05) }, { riega: 3.2, dir: 'izq' }, { ir: P(x, y + 0.62) }] }
const GUION = [
  { ir: P(PUERTA[0], PUERTA[1] + 2.2) }, { espera: 1.2, dir: 'abajo' }, { ir: P(PUERTA[0] + 0.3, 14) },
  { ir: P(PARCELA.x - 1.6, 14) }, { ir: P(PARCELA.x - 1.6, PARCELA.y + 2.5) }, { ir: P(PARCELA.x + 2.95, PARCELA.y + 2.5) },
  ...regar(2, 0), { ir: P(PARCELA.x + 6.95, PARCELA.y + 2.5) }, ...regar(6, 0), { ir: P(PARCELA.x + 6.95, PARCELA.y + 3.75) }, ...regar(6, 1), ...regar(3, 2),
  { ir: P(PARCELA.x + PARCELA.w + 1.6, PARCELA.y + 4.4) }, { ir: P(PARCELA.x + PARCELA.w + 1.6, 25) },
  { ir: P(55.5, 25) }, { ir: P(55.5, CORRAL.y + CORRAL.h + 1.4) }, { espera: 3.5, dir: 'arriba' },
  { ir: P(55.5, 25) }, { ir: P(PLAZA[0] - 0.6, 25.2) }, { ir: P(PLAZA[0] - 0.6, 27.8) }, { charla: 5, dir: 'abajo' }, { espera: 1, dir: 'abajo' },
  { ir: P(PLAZA[0] - 0.6, 25.2) }, { ir: P(24.5, 25) }, { ir: P(21.5, 21) }, { espera: 4, dir: 'arriba' },
  { ir: P(24.5, 25) }, { ir: P(PUERTA[0] + 0.3, 25) }, { ir: P(PUERTA[0] + 0.3, 14) }, { ir: P(PUERTA[0], PUERTA[1] + 2.2) }, { ir: P(PUERTA[0], PUERTA[1] + 0.3) }, { puerta: 3 },
]
const ida = (pts, esperas = 2) => { const g = pts.map((p) => ({ ir: P(...p) })); return [...g, { espera: esperas }, ...g.slice(0, -1).reverse(), { espera: esperas }] }
const visita = (c, desde) => { const [px, py] = puerta(c); return [{ ir: P(px, desde) }, { ir: P(px, py + 0.3) }, { puerta: 5 + hash(px, py) * 4 }, { ir: P(px, desde) }] }
const GENTE = [
  { yo: true, piel: 2, ropa: 'Red', ojos: 'Male/Black', pelo: 'Josh/Brown', usa: ['quieto', 'anda', 'riega'], en: [PUERTA[0], PUERTA[1] + 2], vel: 34, guion: GUION },
  { piel: 1, ropa: 'Blue', ojos: 'Male/Brown', pelo: 'Standard/Ginger', acc: 'Farm', usa: ['quieto', 'pesca'], en: [12.5, 19.6], guion: [{ pesca: 40, dir: 'arriba' }] },
  { piel: 3, ropa: 'Pink', ojos: 'Female/Green', pelo: 'Lyria/Blonde', usa: ['quieto', 'anda'], en: [PLAZA[0] - 1.2, 38.6], vel: 18, guion: [{ charla: 3, dir: 'der' }, { espera: 3.4, dir: 'der' }], casa: [[82, 41.5], [82, 45], [89.7, 45.2], [89.7, 42.3]] },
  { piel: 4, ropa: 'Green', ojos: 'Male/Black', pelo: 'Sebastian/Black', usa: ['quieto', 'anda'], en: [PLAZA[0] + 1.0, 38.6], vel: 18, guion: [{ espera: 3, dir: 'izq' }, { charla: 3.4, dir: 'izq' }], casa: [[82.3, 44.8], [65.75, 45.1], [65.75, 42.3]] },
  // grupos que conversan por turnos (casa: ruta en losetas hasta su puerta; de noche o con lluvia fuerte se recogen)
  { piel: 4, ropa: 'Pink', ojos: 'Female/Brown', pelo: 'Iridessa/Brown', usa: ['quieto', 'anda'], en: [69.6, 24.6], vel: 18, guion: [{ charla: 2.6, dir: 'der' }, { espera: 5.2, dir: 'der' }], casa: [[66.06, 24.6], [66.06, 22.3]], saludo: '¡Hola! Estábamos hablando de la feria del domingo.' },
  { piel: 1, ropa: 'Red', ojos: 'Male/Green', pelo: 'Josh/Brown', acc: 'Beret', usa: ['quieto', 'anda'], en: [71.4, 24.6], vel: 18, guion: [{ espera: 2.6, dir: 'izq' }, { charla: 2.6, dir: 'izq' }, { espera: 2.6, dir: 'izq' }], casa: [[75.25, 24.6], [75.25, 22.7]], saludo: 'Dicen que este año la cosecha de calabazas viene enorme.' },
  { piel: 3, ropa: 'Blue', ojos: 'Female/Black', pelo: 'Fawn/Black', usa: ['quieto', 'anda'], en: [70.5, 25.9], vel: 18, guion: [{ espera: 5.2, dir: 'arriba' }, { charla: 2.6, dir: 'arriba' }], casa: [[70.5, 25], [66.06, 25], [66.06, 22.3]], saludo: '¿Ya probaste el pan de la vecina? ¡Está buenísimo!' },
  { piel: 2, ropa: 'Green', ojos: 'Male/Blue', pelo: 'Standard/Black', acc: 'Beard/Black', usa: ['quieto', 'anda'], en: [95.5, 45.4], vel: 16, guion: [{ charla: 3.2, dir: 'der' }, { espera: 2.8, dir: 'der' }], casa: [[89.7, 45.3], [89.7, 42.3]], saludo: 'Buen día. ¿Vienes por el camino del estanque?' },
  { piel: 3, ropa: 'Purple', ojos: 'Female/Green', pelo: 'Lyria/Blonde', usa: ['quieto', 'anda'], en: [97.3, 45.4], vel: 16, guion: [{ espera: 3.2, dir: 'izq' }, { charla: 2.8, dir: 'izq' }], casa: [[100.06, 45.3], [100.06, 42.3]], saludo: '¡Qué lindo día para pasear!' },
  { piel: 1, ropa: 'Red', ojos: 'Female/Blue', pelo: 'Silvermist/Ginger', usa: ['quieto', 'anda'], en: [83.6, 29.8], vel: 18, guion: [{ charla: 2.4, dir: 'der' }, { espera: 2.4, dir: 'der' }, { charla: 1.6, dir: 'der' }, { espera: 2, dir: 'der' }], casa: [[82.3, 26], [79.7, 25.2], [79.7, 22.2]], saludo: 'La fuente de la plaza es mi lugar favorito.' },
  { piel: 4, ropa: 'Blue', ojos: 'Male/Brown', pelo: 'Sebastian/Black', acc: 'Farm', usa: ['quieto', 'anda'], en: [85.2, 30.2], vel: 18, guion: [{ espera: 2.4, dir: 'izq' }, { charla: 2.4, dir: 'izq' }, { espera: 1.6, dir: 'izq' }, { charla: 2, dir: 'izq' }], casa: [[82.6, 26.2], [88.75, 25.2], [88.75, 22.2]], saludo: 'Hoy ordeñé temprano. ¡Las vacas estaban de buen humor!' },
  { piel: 1, ropa: 'Purple', ojos: 'Female/Blue', pelo: 'Iridessa/Brown', usa: ['quieto', 'anda'], en: [10, 25], vel: 24, guion: [...ida([[6, 25], [40, 25.2]], 2), { ir: P(70, 25) }, { espera: 2, dir: 'arriba' }, { ir: P(112, 25) }, { espera: 2.5 }, { ir: P(70, 25) }, { ir: P(6, 25) }] },
  { piel: 2, ropa: 'Blue', ojos: 'Male/Green', pelo: 'Fawn/Black', acc: 'Beard/Black', usa: ['quieto', 'anda'], en: [86, 30], vel: 12, guion: [{ ir: P(86.6, 30) }, { ir: P(87, 36.4) }, { espera: 3, dir: 'izq' }, { ir: P(78, 36.6) }, { espera: 2, dir: 'arriba' }, { ir: P(77.4, 30) }, { espera: 2 }] },
  { piel: 3, ropa: 'Green', ojos: 'Female/Brown', pelo: 'Silvermist/Ginger', usa: ['quieto', 'anda'], en: [puerta(CASAS[3])[0], 25], vel: 22, guion: [...visita(CASAS[3], 25.2), { ir: P(PLAZA[0] + 2, 26.6) }, { espera: 3, dir: 'abajo' }, { ir: P(puerta(CASAS[3])[0], 25.2) }] },
  { piel: 4, ropa: 'Red', ojos: 'Male/Brown', pelo: 'Standard/Black', acc: 'Farm', usa: ['quieto', 'anda', 'azada'], en: [PARCELA.x + 8.9, PARCELA.y + 5.4], vel: 14, guion: [{ azada: 3, dir: 'abajo' }, { espera: 1.5, dir: 'abajo' }, { ir: P(PARCELA.x + 5, PARCELA.y + 5.4) }, { azada: 3, dir: 'abajo' }, { espera: 1.5 }, { ir: P(PARCELA.x + 8.9, PARCELA.y + 5.4) }] },
  { piel: 1, ropa: 'Pink', ojos: 'Female/Black', pelo: 'Fawn/Brown', usa: ['quieto', 'anda'], en: [70, 45], vel: 20, guion: ida([[62, 45.2], [80, 45], [104, 45.2]], 3) },
  { piel: 2, ropa: 'Purple', ojos: 'Male/Blue', pelo: 'Josh/Blonde', acc: 'Beret', usa: ['quieto', 'anda'], en: [40, 47.6], vel: 16, guion: [{ espera: 6, dir: 'arriba' }, { ir: P(36, 47.8) }, { espera: 4, dir: 'arriba' }, { ir: P(40, 47.6) }] },
]

// ============ tiempo, estación y luz ============
// la hora va de 0 a 1 (0 = medianoche, 0.5 = mediodía); un día completo dura DIA segundos
const DIA = 240
// clima elegido por el visitante (desde las cintas del libro): estación fija, hora (ciclo / día / noche) y tiempo (sol / lluvia / tormenta)
const clima = { est: Q.get('est') ? Number(Q.get('est')) : 0, hora: 'ciclo', tiempo: 'sol' }
const vivo = { est: clima.est, h: Q.get('hora') ? Number(Q.get('hora')) : 0.33, lluvia: 0, rayo: 0, proxRayo: 3 }
const FIJAS = { dia: 0.46, noche: 0.93 }
function hora() { return vivo.h }
const CLAVES = [[0, [74, 86, 150], 0.78], [0.21, [80, 92, 160], 0.75], [0.25, [210, 150, 150], 0.35], [0.28, [255, 205, 165], 0.15], [0.33, [255, 246, 232], 0], [0.42, [255, 255, 255], 0], [0.7, [255, 255, 255], 0], [0.74, [255, 210, 160], 0.1], [0.78, [210, 140, 140], 0.38], [0.82, [80, 92, 160], 0.75], [1, [74, 86, 150], 0.78]]
function ambiente(p) { for (let i = 0; i < CLAVES.length - 1; i++) { const a = CLAVES[i], b = CLAVES[i + 1]; if (p >= a[0] && p <= b[0]) { const t = (p - a[0]) / (b[0] - a[0]); return { c: a[1].map((v, k) => Math.round(lerp(v, b[1][k], t))), oscuro: lerp(a[2], b[2], t) } } } return { c: [255, 255, 255], oscuro: 0 } }
const estacion = () => vivo.est
// avanza la hora y acerca estación / lluvia a lo elegido (corre aunque el fondo esté en pausa, para que los botones respondan)
function transiciones(dt, corre) {
  if (clima.hora === 'ciclo') { if (corre) vivo.h = (vivo.h + dt / DIA) % 1 }
  else { const meta = FIJAS[clima.hora]; let d = ((meta - vivo.h + 1.5) % 1) - 0.5; vivo.h = calmo || Math.abs(d) < 0.002 ? meta : (vivo.h + d * Math.min(1, dt * 2.5) + 1) % 1 }
  const e = clima.est - vivo.est; vivo.est = calmo || Math.abs(e) < 0.01 ? clima.est : vivo.est + Math.sign(e) * Math.min(Math.abs(e), dt * 2.2)
  const ll = { sol: 0, lluvia: 1, tormenta: 1.6 }[clima.tiempo]; vivo.lluvia = calmo ? ll : vivo.lluvia + (ll - vivo.lluvia) * Math.min(1, dt * 1.5)
  vivo.rayo = Math.max(0, vivo.rayo - dt * 2.2)
  if (clima.tiempo === 'tormenta' && !calmo) { vivo.proxRayo -= dt; if (vivo.proxRayo <= 0) { vivo.rayo = 1; vivo.proxRayo = 4 + Math.random() * 7 } }
}
function ponClima(c) { Object.assign(clima, c); avisa('clima', { ...clima }) }

// ============ simulación ============
const esNoche = () => vivo.h > 0.8 || vivo.h < 0.25
const quiereCasa = () => esNoche() || vivo.lluvia > 0.6 // de noche o con lluvia fuerte la gente se recoge
// vecinos con casa: van por su ruta hasta la puerta, entran (se desvanecen) y vuelven a salir cuando amanece o escampa
function hogar(g, dt) {
  const quiere = quiereCasa(), ruta = g.casa, a = (p) => [p[0] * T, p[1] * T]
  g.est ??= 'fuera'
  if (g.est === 'fuera') { if (!quiere) return false; g.demora ??= Math.random() * 3; g.demora -= dt; if (g.demora > 0) return false; g.demora = null; g.est = 'yendo'; g.i = 0 }
  g.t += dt; g.anda = false; g.accion = ''; g.charla = false
  const camina = (dest) => { const dx = dest[0] - g.x, dy = dest[1] - g.y, d = Math.hypot(dx, dy); if (d < 1.2) return true; g.x += (dx / d) * Math.min(d, g.vel * dt); g.y += (dy / d) * Math.min(d, g.vel * dt); g.anda = true; g.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'izq' : 'der') : dy > 0 ? 'abajo' : 'arriba'; return false }
  if (g.est === 'yendo') { if (!quiere) { g.est = 'volviendo'; g.i-- } else if (camina(a(ruta[g.i])) && ++g.i >= ruta.length) { g.est = 'entrando'; g.tt = 0 } }
  else if (g.est === 'entrando') { g.dir = 'arriba'; g.tt += dt; g.alfa = Math.max(0, 1 - g.tt / 0.5); if (g.alfa <= 0) { g.est = 'dentro'; g.demora = 1 + Math.random() * 4 } else if (!quiere) g.est = 'saliendo' }
  else if (g.est === 'dentro') { g.alfa = 0; if (!quiere && (g.demora -= dt) <= 0) { g.est = 'saliendo'; g.tt = 0 } }
  else if (g.est === 'saliendo') { g.dir = 'abajo'; g.tt += dt; g.alfa = Math.min(1, g.alfa + dt / 0.5); if (g.alfa >= 1) { g.est = 'volviendo'; g.i = ruta.length - 2 } }
  else if (g.est === 'volviendo') {
    if (quiere) { g.est = 'yendo'; g.i++ }
    else if (camina(g.i >= 0 ? a(ruta[g.i]) : a(g.en)) && --g.i < -1) { g.est = 'fuera'; g.paso = 0; g.pasoT = 0 }
  }
  return true
}
function mueve(g, dt) {
  g.t += dt; g.pasoT += dt
  // al cruzarse con alguien mientras camina: se paran, se miran y se saludan un momento
  g.saludoCD = Math.max(0, (g.saludoCD || 0) - dt)
  if (g.saluda > 0) { g.saluda -= dt; g.anda = false; g.accion = ''; g.charla = true; return }
  if (g.anda && !g.saludoCD) for (const o of gente) {
    if (o === g || o.alfa < 0.9 || Math.hypot(o.x - g.x, o.y - g.y) > 14) continue
    g.saluda = 1.5; g.saludoCD = 14; g.dir = Math.abs(o.x - g.x) > Math.abs(o.y - g.y) ? (o.x < g.x ? 'izq' : 'der') : o.y > g.y ? 'abajo' : 'arriba'
    // el otro también saluda (si no está pescando, regando o entrando a casa)
    if (o !== gente[0] && !o.saludoCD && !o.accion && (o.est ?? 'fuera') === 'fuera') { o.saluda = 1.5; o.saludoCD = 14; o.dir = { izq: 'der', der: 'izq', abajo: 'arriba', arriba: 'abajo' }[g.dir] }
    g.anda = false; g.charla = true; return
  }
  const p = g.guion[g.paso % g.guion.length], sigue = () => { g.paso++; g.pasoT = 0 }
  g.anda = false; g.accion = ''; g.charla = false
  if (p.dir) g.dir = p.dir
  if (p.ir) {
    const dx = p.ir[0] - g.x, dy = p.ir[1] - g.y, d = Math.hypot(dx, dy)
    if (d < 1.2) sigue(); else {
      g.x += (dx / d) * Math.min(d, g.vel * dt); g.y += (dy / d) * Math.min(d, g.vel * dt); g.anda = true
      g.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'izq' : 'der') : dy > 0 ? 'abajo' : 'arriba'
    }
  } else if (p.espera) { if (g.pasoT >= p.espera) sigue() }
  else if (p.riega) { g.accion = 'riega'; if (g.pasoT >= p.riega) sigue() }
  else if (p.azada) { g.accion = 'azada'; if (g.pasoT >= p.azada) sigue() }
  else if (p.pesca) { g.accion = 'pesca'; if (g.pasoT >= p.pesca) sigue() }
  else if (p.charla) { g.charla = true; if (g.pasoT >= p.charla) sigue() }
  else if (p.puerta) { g.dir = 'arriba'; g.alfa = g.pasoT < 0.4 ? 1 - g.pasoT / 0.4 : g.pasoT > p.puerta - 0.4 ? (g.pasoT - p.puerta + 0.4) / 0.4 : 0; if (g.pasoT >= p.puerta) { g.alfa = 1; sigue() } }
}
// ============ modo jugar ============
const avisa = (tipo, detail) => dispatchEvent(new CustomEvent('granja:' + tipo, { detail }))
const PIES = [[-4, -3], [4, -3], [-4, 0], [4, 0]]
const aguaEn = (px, py) => { const cx = Math.floor(px / T), cy = Math.floor(py / T); return esAgua(cx + 0.5, cy + 0.5) }
function libreFuera(x, y) {
  if (x < 6 || y < 10 || x > MW - 6 || y > MH - 2) return false
  for (const [dx, dy] of PIES) {
    const px = x + dx, py = y + dy
    if (aguaEn(px, py)) return false
    for (const s of solidos) if (px > s[0] && px < s[2] && py > s[1] && py < s[3]) return false
  }
  return true
}
function libreDentro(x, y) {
  for (const [dx, dy] of PIES) { const tx = Math.floor((x + dx) / T), ty = Math.floor((y + dy) / T); if (ty >= AL_I) continue; if (casa.bloque[ty]?.[tx] !== false) return false }
  return true
}
function marcaCerca(p) { if (p?.id !== cercaDe?.id) { cercaDe = p; avisa('cerca', p) } }
const puertaGranja = () => puerta(CASAS[0]).map((v) => v * T)
function cambia(fn) { if (!juego.cambio) juego.cambio = { t: 0, fn, hecho: false } }
function entra() {
  cambia(() => { const g = gente[0]; juego.modo = 'dentro'; g.x = ENTRADA.x; g.y = ENTRADA.y - 8; g.dir = 'arriba'; ajustar(); juego.camx = g.x; juego.camy = g.y; avisa('modo', 'dentro') })
}
function sale() {
  cambia(() => { const g = gente[0], [px, py] = puertaGranja(); juego.modo = 'fuera'; g.x = px; g.y = py + 32; g.dir = 'abajo'; ajustar(); juego.camx = g.x; juego.camy = g.y; avisa('modo', 'fuera') })
}
function juega(dt) {
  const g = gente[0]
  g.t += dt; g.accion = ''; g.charla = false; g.alfa = 1
  let ix = control.quieto || juego.cambio ? 0 : control.x, iy = control.quieto || juego.cambio ? 0 : control.y
  const n = Math.hypot(ix, iy); g.anda = n > 0.15
  if (g.anda) {
    ix /= Math.max(1, n); iy /= Math.max(1, n)
    g.dir = Math.abs(ix) > Math.abs(iy) ? (ix < 0 ? 'izq' : 'der') : iy > 0 ? 'abajo' : 'arriba'
    const v = 66 * dt, libre = juego.modo === 'dentro' ? libreDentro : libreFuera
    if (libre(g.x + ix * v, g.y)) g.x += ix * v
    if (libre(g.x, g.y + iy * v)) g.y += iy * v
  }
  if (juego.modo === 'fuera') {
    const [px, py] = puertaGranja()
    if (Math.abs(g.x - px) < 10 && g.y < py + 8 && iy < 0) entra()
    let cerca = null
    for (const c of CASAS) if (!c.granja) { const [qx, qy] = puerta(c).map((v) => v * T); if (Math.hypot(g.x - qx, g.y - qy - 6) < 16) cerca = { id: 'cerrada', titulo: 'Casa de un vecino', texto: 'Está cerrada. La que tiene la puerta abierta es la mía, en la granja.' } }
    for (const o of gente) if (o !== g && o.alfa > 0.5 && Math.hypot(o.x - g.x, o.y - g.y) < 18) cerca = { id: 'vecino', titulo: 'Vecino', texto: o.saludo || '¡Hola! Bienvenido al pueblo.' }
    if (!cerca && Math.hypot(g.x - px, g.y - py - 26) < 34) cerca = { id: 'puerta', titulo: 'Mi casa', texto: 'Sube los escalones para entrar.' }
    marcaCerca(cerca)
  } else if (casa) {
    if (g.y > (AL_I - 1) * T - 2) { sale(); return }
    let mejor = null, dm = 1.5 * T
    for (const p of PUNTOS) { const d = Math.hypot(g.x - p.x * T, g.y - p.y * T); if (d < dm) { dm = d; mejor = p } }
    marcaCerca(mejor)
    for (const a of casa.mascotas) {
      a.espera -= dt; a.f += dt * 6
      if (a.espera <= 0) { if (a.vx || a.vy) { a.vx = a.vy = 0; a.espera = 2 + Math.random() * 5 } else { const ang = Math.random() * 6.283; a.vx = Math.cos(ang) * a.v; a.vy = Math.sin(ang) * a.v * 0.6; a.espera = 1 + Math.random() * 2 } }
      if (a.vx) a.volteo = a.vx > 0
      const z = a.zona, ok = (x, y) => x > z.x * T && x < (z.x + z.w) * T && y > z.y * T && y < (z.y + z.h) * T && libreDentro(x, y) && Math.hypot(x - g.x, y - g.y) > 10
      const nx = a.x + a.vx * dt, ny = a.y + a.vy * dt
      if (ok(nx, a.y)) a.x = nx; else a.vx = -a.vx
      if (ok(a.x, ny)) a.y = ny; else a.vy = -a.vy
    }
  }
  if (control.accion) { control.accion = false; if (cercaDe && !['puerta'].includes(cercaDe.id)) avisa('abrir', cercaDe) }
}
async function jugar(si) {
  const g = gente[0]
  if (si) {
    if (!casa) {
      casa = await armaInterior()
      const M = (tipo, x, y, zona, v) => ({ tipo, img: A.I[tipo + '0'], x: x * T, y: y * T, zona, v, vx: 0, vy: 0, espera: 1, f: 0, volteo: false })
      casa.mascotas = [M('gato', 25, 22, { x: 17, y: 17, w: 18, h: 7 }, 10), M('perro', 9, 23, { x: 1, y: 17, w: 15, h: 7 }, 14)]
    }
    const [px, py] = puertaGranja()
    juego.modo = 'fuera'; g.x = px; g.y = py + 34; g.dir = 'abajo'; g.alfa = 1; g.accion = ''
  } else {
    const [px, py] = puertaGranja()
    juego.modo = 'fondo'; g.paso = 0; g.pasoT = 0; g.x = px; g.y = py + 6; g.alfa = 1
    marcaCerca(null)
  }
  ajustar(); juego.camx = g.x; juego.camy = g.y
}
window.__granja = { control, jugar, juego, clima, vivo, ponClima, hora, esNoche, get yo() { return gente[0] }, get gente() { return gente }, get animales() { return animales }, get vista() { return { w: cv.width, h: cv.height } } }

function actualizar(dt) {
  juego.t += dt
  if (juego.cambio) { const c = juego.cambio; c.t += dt; if (c.t > 0.25 && !c.hecho) { c.hecho = true; c.fn() } if (c.t > 0.5) juego.cambio = null }
  juego.fundido = juego.cambio ? 1 - Math.abs(juego.cambio.t - 0.25) / 0.25 : 0
  for (const g of gente) if (juego.modo === 'fondo' || g !== gente[0]) { if (!(g.casa && hogar(g, dt))) mueve(g, dt) }
  if (juego.modo !== 'fondo') juega(dt)
  const duermen = esNoche()
  for (const a of animales) {
    a.espera -= dt; a.f += dt * 6
    a.duerme = duermen && a.tipo !== 'gato' && !BESTIARIO[a.tipo].nada // de noche se quedan quietos (el gato no: es nocturno; los patos siguen flotando)
    if (a.duerme) { a.vx = a.vy = 0; a.espera = 0.5 + Math.random() * 2; continue }
    if (a.espera <= 0) {
      if (a.vx || a.vy) { a.vx = a.vy = 0; a.espera = 2 + Math.random() * 4 } else { const ang = Math.random() * 6.283; a.vx = Math.cos(ang) * a.v; a.vy = Math.sin(ang) * a.v * 0.5; a.espera = 1.2 + Math.random() * 2.5 }
    }
    if (a.vx) a.volteo = a.vx > 0
    const z = a.zona, nx = a.x + a.vx * dt, ny = a.y + a.vy * dt
    const ok = (x, y) => x > (z.x + 0.8) * T && x < (z.x + z.w - 0.8) * T && y > (z.y + 1) * T && y < (z.y + z.h - 0.4) * T && (BESTIARIO[a.tipo].nada ? esAgua(Math.round(x / T), Math.round(y / T)) && esAgua(Math.round(x / T) + 1, Math.round(y / T)) : true)
    if (ok(nx, a.y)) a.x = nx; else a.vx = -a.vx
    if (ok(a.x, ny)) a.y = ny; else a.vy = -a.vy
  }
  for (const l of luciernagas) { l.f += dt; l.x += Math.sin(l.f * 0.7) * l.v * dt; l.y += Math.cos(l.f * 0.5) * l.v * dt }
  for (const m of mariposas) { m.f += dt; m.x += Math.cos(m.f * 0.7) * 12 * dt + 5 * dt; m.y += Math.sin(m.f * 1.3) * 8 * dt; if (m.x > MW) m.x = 0 }
  // cámara: sigue al granjero (corrida a la derecha en pantallas anchas para no quedar bajo el panel)
  const granjero = gente[0], W = cv.width, H = cv.height, jugando = juego.modo !== 'fondo'
  let tx = granjero.x - (innerWidth > 900 && !jugando ? W * 0.16 : 0), ty = granjero.y - 10
  if (Q.get('cam') && !jugando) [tx, ty] = Q.get('cam').split(',').map(Number)
  const k = Math.min(1, dt * (jugando ? 6 : 1.4))
  juego.camx += (tx - juego.camx) * k; juego.camy += (ty - juego.camy) * k
  const [mw, mh] = juego.modo === 'dentro' ? [AN_I * T, AL_I * T] : [MW, MH]
  juego.camx = mw <= W ? mw / 2 : Math.min(Math.max(juego.camx, W / 2), mw - W / 2); juego.camy = mh <= H ? mh / 2 : Math.min(Math.max(juego.camy, H / 2), mh - H / 2)
}

// ============ dibujo ============
const sombra = (x, y, rx, a = 0.22) => { ctx.fillStyle = `rgba(20,30,20,${a})`; ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), rx, rx * 0.4, 0, 0, 7); ctx.fill() }
function dibujaPersona(g, t) {
  const modo = g.accion && g.anims[g.accion] ? g.accion : g.anda ? 'anda' : 'quieto', a = ANIMS[modo], h = g.anims[modo]
  const di = DIR_I[g.dir], voltea = g.dir === 'izq', fr = Math.floor((g.accion ? g.pasoT : g.t) * a.vel) % a.n, col = di * a.n + fr
  const x = Math.round(g.x), y = Math.round(g.y)
  ctx.globalAlpha = g.alfa; sombra(x, y, 5, 0.25 * g.alfa)
  ctx.save(); ctx.translate(x, y); if (voltea) ctx.scale(-1, 1)
  ctx.drawImage(h.img, col * 32, 0, 32, 32, -16, -25, 32, 32)
  if (h.arma) { const c = h.arma.height, o = (c - 32) / 2; ctx.drawImage(h.arma, col * c, 0, c, c, -16 - o, -25 - o, c, c) }
  ctx.restore(); ctx.globalAlpha = 1
  if (g.charla && A.I.emojis) { // globito del pack con un emoji (cambia cada ~1.4 s; entra con un pequeño salto)
    const k = Math.floor((g.pasoT + g.t * 0.37) / 1.4), [ex, ey] = REACCIONES[(k * 7 + Math.round(g.x)) % REACCIONES.length]
    const sube = Math.max(0, 1 - ((g.pasoT % 1.4) / 0.18)) * 3
    ctx.drawImage(A.I.emojis, ex * 16, ey * 16, 16, 16, x - 8, Math.round(y - 42 + sube), 16, 16)
  }
}
// globos de la hoja de emojis (columna, fila): caras alegres, risas, guiño, corazones, brillos, signos
const REACCIONES = [[0, 7], [1, 7], [3, 7], [5, 7], [8, 7], [5, 8], [7, 8], [0, 9], [1, 9], [5, 9], [4, 12], [2, 12], [3, 12], [7, 13], [8, 13], [0, 13], [4, 8], [6, 9]]
function dibujaAnimal(a) {
  const E = BESTIARIO[a.tipo], anda = a.vx || a.vy, vert = E.abajo != null && Math.abs(a.vy) > Math.abs(a.vx) * 1.2
  const fila = anda ? (vert ? E[a.vy > 0 ? 'abajo' : 'arriba'] : E.anda) : E.quieta, fr = anda || (E.picotea && !a.duerme) || E.nada ? Math.floor(a.f) % E.n : 0
  if (!E.nada) sombra(a.x, a.y, E.cel * 0.28, 0.2)
  // a.volteo = va a la derecha; se voltea la hoja si mira al lado contrario
  const voltea = !(anda && vert) && (E.mira === 'izq' ? a.volteo : !a.volteo)
  ctx.save(); ctx.translate(Math.round(a.x), Math.round(a.y)); if (voltea) ctx.scale(-1, 1)
  ctx.drawImage(a.img, fr * E.cel, fila * E.cel, E.cel, E.cel, -E.ax, -E.ay, E.cel, E.cel); ctx.restore()
}
const brillo = (x, y, rr, a, c = '255,200,110') => { const gr = ctx.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = gr; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2) }
// rombito que flota sobre lo que se puede revisar (más grande si estás cerca)
function marca(x, y, t, cerca) {
  const b = Math.round(Math.sin(t * 4) * 2), s = cerca ? 3 : 2, X = Math.round(x), Y = Math.round(y) + b
  ctx.fillStyle = '#2e222f'; ctx.fillRect(X - s - 1, Y - 1, s * 2 + 3, 3); ctx.fillRect(X - 1, Y - s - 1, 3, s * 2 + 3)
  ctx.fillStyle = cerca ? '#ffd75e' : '#fff3c4'
  for (let i = -s; i <= s; i++) { const w = s - Math.abs(i); ctx.fillRect(X - w, Y + i, w * 2 + 1, 1) }
}
// lluvia / tormenta en coordenadas de pantalla (en invierno, nevada fuerte); los rayos iluminan todo un instante
function lluvia(W, H, t, eo) {
  const L = vivo.lluvia
  if (L > 0.02) {
    const k = Math.min(1, L) * (eo === 3 ? 0.55 : 1)
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${Math.round(255 - 95 * k)},${Math.round(255 - 82 * k)},${Math.round(255 - 50 * k)})`; ctx.fillRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'source-over'
    const fr = (v) => v - Math.floor(v)
    if (eo === 3) {
      const n = Math.round(240 * Math.min(1.4, L))
      for (let i = 0; i < n; i++) { const u = fr(i * 0.6180339), v = fr(i * 0.4142135), vel = 34 + (i % 5) * 9, y = fr(v + t * vel / H) * H, x = fr(u + (t * 26 + Math.sin(t + i) * 8 - y * 0.35) / W) * W; ctx.fillStyle = i % 3 ? 'rgba(255,255,255,.8)' : '#fff'; const s2 = i % 4 === 0 ? 2 : 1; ctx.fillRect(Math.round(x), Math.round(y), s2, s2) }
    } else {
      const n = Math.round(190 * L)
      ctx.fillStyle = 'rgba(196,214,245,.6)'
      for (let i = 0; i < n; i++) { const u = fr(i * 0.6180339), v = fr(i * 0.4142135), vel = 260 + (i % 7) * 26, y = fr(v + t * vel / (H + 20)) * (H + 20) - 10, x = fr(u + (t * 40 - y * 0.28) / W) * W; ctx.fillRect(Math.round(x), Math.round(y), 1, 3); ctx.fillRect(Math.round(x) - 1, Math.round(y) + 3, 1, 3) }
      ctx.fillStyle = 'rgba(214,230,255,.7)'
      for (let i = 0; i < Math.round(70 * L); i++) { const f = fr(t * 1.7 + i * 0.37); if (f > 0.3) continue; const x = Math.round(fr(i * 0.7548776 + Math.floor(t * 1.7 + i * 0.37) * 0.31) * W), y = Math.round(fr(i * 0.5698403 + Math.floor(t * 1.7 + i * 0.37) * 0.17) * H), r = f < 0.15 ? 1 : 2; ctx.fillRect(x - r, y, 1, 1); ctx.fillRect(x + r, y, 1, 1); ctx.fillRect(x, y - 1, 1, 1) }
    }
  }
  if (vivo.rayo > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(200,210,255,${0.45 * vivo.rayo * (vivo.rayo > 0.75 && vivo.rayo < 0.85 ? 0.3 : 1)})`; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over' }
}
function dibujaDentro() {
  const W = cv.width, H = cv.height, t = juego.t, IW = AN_I * T, IH = AL_I * T
  const cx = Math.round(juego.camx - W / 2), cy = Math.round(juego.camy - H / 2)
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1
  ctx.fillStyle = '#140a10'; ctx.fillRect(0, 0, W, H)
  ctx.save(); ctx.translate(-cx, -cy)
  ctx.drawImage(casa.fondo, 0, 0)
  const lista = casa.muebles.map((m) => ({ y: m.base, m }))
  for (const a of casa.mascotas) lista.push({ y: a.y, a })
  lista.push({ y: gente[0].y, g: gente[0] })
  lista.sort((a, b) => a.y - b.y)
  for (const o of lista) {
    if (o.m) { const m = o.m, fr = m.anima && !calmo ? m.anima[0] * (Math.floor(t * 6) % 3) : 0; ctx.drawImage(m.img, m.sx + fr, m.sy, m.w, m.h, m.x, m.y, m.w, m.h) }
    else if (o.a) dibujaAnimal(o.a)
    else dibujaPersona(o.g, t)
  }
  for (const p of PUNTOS) marca(p.x * T, p.y * T - 30, t + p.x, cercaDe === p)
  ctx.restore()
  // luz cálida de interior; de noche se oscurece y brillan la chimenea, las lámparas y las pantallas
  const amb = ambiente(hora()), noche = suave(0.2, 0.7, amb.oscuro)
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${Math.round(lerp(255, 150, noche))},${Math.round(lerp(242, 132, noche))},${Math.round(lerp(226, 175, noche))})`; ctx.fillRect(0, 0, W, H)
  ctx.globalCompositeOperation = 'lighter'
  const fl = 0.85 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.05
  brillo(4 * T - cx, 15.7 * T - cy, 46, 0.32 * fl)
  for (const [lx, ly] of [[1.6, 15.5], [25.8, 15.6], [33.9, 16]]) brillo(lx * T - cx, ly * T - cy, 30, 0.2 + 0.3 * noche)
  for (const [lx, ly] of [[21.3, 4.3], [26, 4.2], [30.7, 4.2], [26, 9]]) brillo(lx * T - cx, ly * T - cy, 22, 0.08 + 0.25 * noche, '140,200,255')
  if (vivo.rayo > 0) { ctx.fillStyle = `rgba(200,210,255,${0.18 * vivo.rayo})`; ctx.fillRect(0, 0, W, H) }
  ctx.globalCompositeOperation = 'source-over'
  if (vivo.lluvia > 0.02) { ctx.fillStyle = `rgba(30,40,70,${0.12 * Math.min(1, vivo.lluvia)})`; ctx.fillRect(0, 0, W, H) }
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.75)
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H)
}
function dibuja() {
  if (juego.modo === 'dentro' && casa) dibujaDentro(); else dibujaFuera()
  if (juego.fundido > 0) { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(10,6,12,${juego.fundido})`; ctx.fillRect(0, 0, cv.width, cv.height) }
}
function dibujaFuera() {
  const W = cv.width, H = cv.height, cx = Math.round(juego.camx - W / 2), cy = Math.round(juego.camy - H / 2), t = juego.t, { I } = A
  const est = estacion(), e0 = Math.floor(est), mezcla = suave(0.35, 0.65, est - e0), e1 = Math.min(3, e0 + 1), eo = mezcla > 0.5 ? e1 : e0
  ctx.imageSmoothingEnabled = false
  ctx.globalAlpha = 1; ctx.drawImage(suelos[e0], cx, cy, W, H, 0, 0, W, H)
  if (mezcla > 0 && e1 !== e0) { ctx.globalAlpha = mezcla; ctx.drawImage(suelos[e1], cx, cy, W, H, 0, 0, W, H); ctx.globalAlpha = 1 }
  ctx.save(); ctx.translate(-cx, -cy)
  if (eo < 3) for (const d of destellos) { if (d.x < cx || d.x > cx + W || d.y < cy || d.y > cy + H) continue; const s = Math.sin(t * 2 + d.f); if (s > 0.6) { ctx.fillStyle = s > 0.88 ? '#ffffff' : '#bfe6ff'; ctx.fillRect(Math.round(d.x), Math.round(d.y), d.w, 1) } }
  const lista = [], vis = (x, y, m = 140) => x > cx - m && x < cx + W + m && y > cy - 20 && y < cy + H + m
  if (eo < 3) for (const c of cultivos) if (vis(c.x, c.y)) lista.push({ y: c.y, tipo: 'cult', c })
  for (const o of objetos) if (vis(o.x, o.y)) { if (o.tipo === 'muneco' && eo !== 3) continue; lista.push(o) }
  for (const a of animales) if (vis(a.x, a.y)) lista.push({ y: a.y - (BESTIARIO[a.tipo].nada ? 8 : 0), tipo: 'animal', a })
  for (const g of gente) if (vis(g.x, g.y)) lista.push({ y: g.y, tipo: 'persona', g })
  lista.sort((a, b) => (a.plano ? -1e6 : a.y) - (b.plano ? -1e6 : b.y))
  for (const o of lista) {
    switch (o.tipo) {
      case 'casa': { const im = I['casa' + (eo === 3 ? (o.c.inv || o.c.img + 'n') : o.c.img)]; ctx.drawImage(im, o.x0, o.y0); if (o.c.granja) for (let k = 0; k < 2; k++) ctx.drawImage(I.escalon, 16, 9, 16, 10, o.x0 + o.c.puerta[0] - 12 + k * 8, o.y0 + 110, 16, 10); break }
      case 'arbol': { const a = ARBOLES[o.a], [sx, sy] = a.est[eo]; ctx.drawImage(I[o.a], sx, sy, 32, 46, o.x - 16, o.y - 44, 32, 46); break }
      case 'planta': ctx.drawImage(I.props, o.i * T, eo * T, T, T, o.x - 8, o.y - 14, T, T); break
      case 'spr': ctx.drawImage(o.img, o.sx, o.sy, o.w, o.h, o.x - o.ax, o.y - o.ay, o.w, o.h); break
      case 'pozo': ctx.drawImage(I.pozo, 0, eo === 3 ? 58 : 10, 32, 38, o.x - 16, o.y - 36, 32, 38); break
      case 'fuente': { const fr = calmo ? 0 : Math.floor(t * 6) % 4; ctx.drawImage(I.fuente, 1 + fr * 48, eo === 3 ? 81 : 14, 46, 50, o.x - 23, o.y - 46, 46, 50); break }
      case 'muneco': ctx.drawImage(I.muneco, 81, 14, 14, 18, o.x - 7, o.y - 17, 14, 18); break
      case 'cult': { const c = o.c, im = I[CULTIVOS[eo][c.fila]]; if (!im) break; const n = im.width / 16, et = Math.min(n - 1, Math.max(1, n - 1 - Math.floor(c.d * 3) - (eo === 0 ? 2 : 0))); ctx.drawImage(im, et * 16, 0, 16, im.height, c.x - 8, c.y - im.height + 2, 16, im.height); break }
      case 'animal': dibujaAnimal(o.a); break
      case 'persona': dibujaPersona(o.g, t); break
    }
  }
  // partículas por estación
  if (eo === 0) for (let i = 0; i < 40; i++) { const u = (t * 0.05 + i * 0.137) % 1, x = cx + ((i * 97.3 + t * 18) % (W + 20)) - 10, y = cy + u * H; ctx.fillStyle = i % 3 ? '#ffd6e8' : '#fff'; ctx.fillRect(Math.round(x + Math.sin(t + i) * 6), Math.round(y), 2, 1) }
  if (eo === 2) for (let i = 0; i < 46; i++) { const u = (t * 0.07 + i * 0.173) % 1, x = cx + ((i * 61.7 + t * 22) % (W + 20)) - 10, y = cy + u * H; ctx.fillStyle = ['#e0662a', '#c23a2a', '#f2a33a'][i % 3]; ctx.fillRect(Math.round(x + Math.sin(t * 1.5 + i) * 8), Math.round(y), 2, 2) }
  if (eo === 3) for (const s of copos) { const y = cy + ((s.y * H + t * 14 * s.v) % H), x = cx + ((s.x * W + Math.sin(t * 0.8 + s.f) * 10 + t * 4) % W); ctx.fillStyle = s.c > 0.7 ? '#fff' : 'rgba(255,255,255,.75)'; ctx.fillRect(Math.round(x), Math.round(y), s.c > 0.85 ? 2 : 1, s.c > 0.85 ? 2 : 1) }
  if (juego.modo === 'fuera') { const [px, py] = puertaGranja(); marca(px, py - 30, t, cercaDe?.id === 'puerta') }
  if (eo < 2 && I.mariposa0 && vivo.lluvia < 0.3) for (const m of mariposas) { if (m.x < cx - 10 || m.x > cx + W || m.y < cy - 10 || m.y > cy + H) continue; const fr = Math.floor(t * 10 + m.f) % 7; ctx.drawImage(I.mariposa0, fr * 16, m.fila * 16, 16, 16, Math.round(m.x) - 8, Math.round(m.y) - 8, 16, 16) }
  ctx.restore()

  // ===== luz del día =====
  const amb = ambiente(hora())
  if (amb.c.some((v) => v < 255)) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${amb.c})`; ctx.fillRect(0, 0, W, H) }
  const noche = suave(0.2, 0.7, amb.oscuro)
  if (noche > 0.02) {
    ctx.globalCompositeOperation = 'lighter'
    const brillo = (x, y, rr, a) => { const gr = ctx.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(255,200,110,${a})`); gr.addColorStop(1, 'rgba(255,200,110,0)'); ctx.fillStyle = gr; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2) }
    for (const o of objetos) {
      if (o.tipo === 'casa') { const im = I['casa' + o.c.img]; if (o.x0 - cx > W || o.x0 + im.width - cx < 0 || o.y0 - cy > H || o.y0 + im.height - cy < 0) continue; for (const [wx, wy, rr] of A.luces.get(o.c.img)) brillo(o.x0 + wx - cx, o.y0 + wy - cy, rr, 0.65 * noche) }
      else if (o.luz) { const x = o.x + o.luz[0] - cx, y = o.y + o.luz[1] - cy; if (x > -60 && x < W + 60 && y > -60 && y < H + 60) brillo(x, y, 34, 0.75 * noche) }
    }
    if (eo < 3) for (const f of luciernagas) { const x = f.x - cx, y = f.y - cy; if (x < 0 || x > W || y < 0 || y > H) continue; const b = (Math.sin(f.f * 2.2) + 1) / 2; ctx.fillStyle = `rgba(220,255,120,${0.85 * b * noche})`; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); ctx.fillStyle = `rgba(220,255,120,${0.2 * b * noche})`; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3) }
  }
  lluvia(W, H, t, eo)
  ctx.globalCompositeOperation = 'source-over'
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.8)
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.28)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H)
}

// ============ arranque ============
function ajustar() {
  juego.escala = Q.get('esc') ? Number(Q.get('esc')) : Math.min(4, Math.max(2, Math.round(innerHeight / 450))) + (juego.modo !== 'fondo' ? 1 : 0)
  cv.width = Math.ceil(innerWidth / juego.escala); cv.height = Math.ceil(innerHeight / juego.escala)
  ctx.imageSmoothingEnabled = false
}
addEventListener('resize', ajustar)
addEventListener('scroll', () => { if (juego.modo !== 'fondo') return; const m = document.documentElement.scrollHeight - innerHeight; juego.scroll = m > 0 ? scrollY / m : 0 }, { passive: true })
const botonPausa = document.getElementById('pausa')
botonPausa?.addEventListener('click', () => { juego.pausa = !juego.pausa; botonPausa.setAttribute('aria-pressed', String(juego.pausa)); botonPausa.textContent = juego.pausa ? 'Reanudar fondo' : 'Pausar fondo' })
document.addEventListener('visibilitychange', () => { cuadro.p = undefined })
function cuadro(ahora) {
  const dt = Math.min(0.05, (ahora - (cuadro.p ?? ahora)) / 1000); cuadro.p = ahora
  const corre = juego.modo !== 'fondo' || (!juego.pausa && (!calmo || juego.t < 0.1))
  transiciones(dt, corre); if (corre) actualizar(dt)
  dibuja(); requestAnimationFrame(cuadro)
}
async function iniciar() {
  A = await cargarTodo()
  construir()
  suelos = [0, 1, 2, 3].map(pintaSuelo)
  gente = await Promise.all(GENTE.map(async (p) => ({ ...p, x: p.en[0] * T, y: p.en[1] * T, dir: 'abajo', anda: false, t: Math.random() * 3, alfa: 1, accion: '', paso: 0, pasoT: 0, vel: p.vel || 20, anims: await arma(p) })))
  const SALUDOS = ['', '¡Shh! Que se espantan los peces.', '¿Viste la fuente de la plaza? La limpiaron ayer.', 'Darlan siempre anda arreglando algo en su computadora.', '¡Buen día! ¿Vas a la casa de la granja?', 'Este pueblo es tranquilo, pero nunca falta qué hacer.', 'Acabo de salir a tomar aire. ¡Bonito día!', 'Esta tierra está lista para sembrar.', '¡Hola! ¿Paseando por el pueblo?', 'De joven yo también tenía una granja así.']
  gente.forEach((g, i) => { g.saludo = SALUDOS[i] || '¡Hola!' })
  const granjero = gente[0]
  if (Q.get('paso')) { granjero.paso = Number(Q.get('paso')); const p = GUION[granjero.paso]; if (p?.ir) [granjero.x, granjero.y] = p.ir }
  ajustar(); juego.camx = granjero.x; juego.camy = granjero.y
  if (Q.get('cam')) [juego.camx, juego.camy] = Q.get('cam').split(',').map(Number)
  document.documentElement.classList.add('mundo-listo')
  window.__mundo = { juego, gente, A, objetos, animales }
  requestAnimationFrame(cuadro)
}
iniciar().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;z-index:99;top:60px;left:10px;color:#f88;background:#000a;padding:8px">${e.stack}</pre>`) })
