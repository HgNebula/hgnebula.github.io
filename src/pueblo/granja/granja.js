// Fondo «pueblo granja» estilo Stardew: mapa armado por código con el Farm RPG - Tiny Asset Pack (EmanuelleDev, versión completa con licencia comercial).
// Cada estación usa sus propias losetas y árboles del paquete (primavera → verano → otoño → invierno con el scroll) y el día pasa solo.
import { aprendeBlob, pintaBlob, lienzo, datos, T } from './teselas.js'
import { armaInterior } from './interior.js'
import { armaBosque, mueveBosque, golpeaBosque, dibujaBosque, fotoBosque, aplicaFoto } from './bosque.js'
import { efecto } from '../voz.js'
import { retocaSprite } from '../personajes.js'
import { viste } from '../vecinos-arte.js'
import { pixelesRuta, recorta } from '../png-datos.js'
const enc = (s) => s.replace(/,/g, '').split('/').map(encodeURIComponent).join('/')
export const PACK = '/pueblo/farm/'
const cv = document.getElementById('mundo'), ctx = cv.getContext('2d')
const Q = new URLSearchParams(location.search)
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches

// ============ utilidades ============
// cada imagen cuenta para la barra de la pantalla de carga (window.__carga)
const img = window.__img || ((u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { console.warn('No cargó', u); ok(null) }; i.src = u }))
const cargar = (u) => img(PACK + enc(u))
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
  { img: '6', inv: '5', x: 96, y: 17, puerta: [26, 88], id: 'nathaly' }, // casa de Nathaly (se puede entrar)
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
// plaza empedrada (rectángulo en losetas) alrededor de la fuente
const PLAZA_R = [75, 27.6, 89.6, 39.4]
const MERCADO_R = [89.6, 27.6, 111, 35.4] // mercadito de puestos con toldo, pegado al este de la plaza
const PUEBLO_X = 58.5 // de aquí al este las calles son de ladrillo; la granja (al oeste) sigue con tierra
const distCamino = (x, y) => {
  let m = Math.hypot(x - PLAZA[0], (y - PLAZA[1]) * 1.1) - PLAZA[2] - (ruido(x * 0.5, y * 0.5) - 0.5) * 0.3
  for (const R of [PLAZA_R, MERCADO_R]) m = Math.min(m, Math.max(R[0] - x, x - R[2], R[1] - y, y - R[3]))
  for (const [p, a] of CAMINOS) m = Math.min(m, distPoli(x, y, p) - a - (ruido(x * 0.5, y * 0.5) - 0.5) * 0.3)
  return m
}
const esLosa = (x, y) => x >= PUEBLO_X && distCamino(x, y) <= 0
const enParcela = (x, y) => x >= PARCELA.x && x <= PARCELA.x + PARCELA.w && y >= PARCELA.y && y <= PARCELA.y + PARCELA.h
const PATIO = [27, 12, 40, 14.5] // tierra frente a la casa de la granja
const esPasto = (x, y) => distCamino(x, y) > 0 && !(x >= PARCELA.x - 1 && x <= PARCELA.x + PARCELA.w + 1 && y >= PARCELA.y - 1 && y <= PARCELA.y + PARCELA.h + 1) &&
  !(x >= PATIO[0] && x <= PATIO[2] && y >= PATIO[1] && y <= PATIO[3] && ruido(x * 0.7, y * 0.7) > 0.2)

// ============ estado ============
let A, suelos = [], objetos = [], animales = [], cultivos = [], destellos = [], copos = [], luciernagas = [], mariposas = [], gente = [], solidos = []
// modo: 'fondo' (el granjero sigue su guion) · 'fuera' / 'dentro' (lo controla el visitante)
// zoom: acercamiento extra del modo jugar (+ / -), nunca más lejos que la vista inicial; zoomV es el valor que se ve y se acerca suave a zoom · enCasa: en el fondo, Darlan pasa la noche en su casa
const juego = { t: 0, scroll: 0, camx: 0, camy: 0, escala: 2, modo: 'fondo', fundido: 0, vida: 10, energia: 1, zoom: 0, zoomV: 0, enCasa: false }
const control = { x: 0, y: 0, accion: false, quieto: false, corre: false }
let casa = null, cercaDe = null // interior en el que se está y punto con el que se puede interactuar
const casas = {} // interiores ya armados (la casa de Darlan y la de Nathaly)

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
  losas: 'Tileset/Path tiles.png', palomitas: EXT + 'Popcorn .png', algodon: EXT + 'Cotton candy cart.png', helados: EXT + 'ice cream cart.png',
  cajas: EXT + 'Box.png', banca: EXT + 'Beach/Wooden Bench.png', caravana: EXT + 'Houses/NPCS houses/trailer.png', perrera: EXT + 'Houses/dog house.png',
  tina: EXT + 'dog bathtub.png', abejas: 'Animals/Forest/Bugs/Bee/Bees.png', colmena: 'Animals/Forest/Bugs/Bee/Beehive.png', grillo: 'Animals/Forest/Bugs/Cricket.png',
  bici0: 'Character/Character/Pre-made/Alex/Bicycle/Run Bicycle.png', bici1: 'Character/Character/Pre-made/Lyria/bicycle/run bicycle.png',
  tienda: EXT + 'Beach/Tent.png', vallaB: EXT + 'Fence and Bridge/White Fence.png', tendedero2: EXT + 'Village Clotheslines 2.png',
  charca: 'Objects/Props/Spring/props water.png', oruga: 'Animals/Forest/Bugs/Caterpillar.png', caracol: 'Animals/Forest/Bugs/Snail/Green.png', rana: 'Animals/Forest/Frog/Frogs-Sheet.png',
  manzano: 'Crops/Fruits Tree/Fall/Apple Tree.png', cerezo: 'Crops/Fruits Tree/Spring/Cherry Tree.png', naranjo: 'Crops/Fruits Tree/Summer/Orange Tree.png',
  icRegadera: 'Icons/RPG icons/Weapons and Armor/1. Wood/Watering can.png', icHoz: 'Icons/RPG icons/Weapons and Armor/1. Wood/Sickle.png', icHacha: 'Icons/RPG icons/Weapons and Armor/1. Wood/Axe.png',
  icManzana: 'Icons/Food Icons/Apple.png', icCereza: 'Icons/Food Icons/Cherry.png', icNaranja: 'Icons/Food Icons/Orange.png',
  cuerda: "Character/NPC'S/Child/Premade/Jump rope.png",
  venadoAnda: 'Animals/Forest/Deer/Male/Walk.png', venadoQuieto: 'Animals/Forest/Deer/Male/Idle.png',
  escalon: EXT + 'Houses/Door, windows, and chimney/Stairs.png', emojis: 'UI/speech bubble, emojis, reaction.png', props: 'Tileset/ALL props seasons.png', agua1: 'Tileset/Water tile.png', arada: 'Tileset/Tilled Soil and wet soil.png',
}
const CULTIVOS = [ // por estación (en invierno el campo queda en descanso)
  ['Crops/Spring/Carrot.png', 'Crops/Spring/Cabbage.png', 'Crops/Spring/Cauliflower.png', 'Crops/Spring/Strawberry.png'],
  ['Crops/Summer/Tomato.png', 'Crops/Summer/Melon.png', 'Crops/Summer/Sunflower.png', 'Crops/Summer/Hot Pepper.png'],
  ['Crops/Fall/Pumpkin.png', 'Crops/Fall/Beetroot.png', 'Crops/Fall/Grapes.png', 'Crops/Fall/Corn.png'],
]
const NOMBRES_CULTIVO = [['Zanahoria', 'Repollo', 'Coliflor', 'Fresa'], ['Tomate', 'Melón', 'Girasol', 'Ají'], ['Calabaza', 'Remolacha', 'Uvas', 'Maíz']]
// árboles frutales: columna (x en px) de cada estación con fruta / sin fruta; la fruta sale solo en su estación; 'sil' = silueta blanca (destello al golpearlo)
const FRUTALES = {
  manzano: { nombre: 'Manzano', est: [128, 128, 224, 256], vacio: [128, 128, 160, 256], fruta: 2, sil: 384, item: 'manzana' },
  cerezo: { nombre: 'Cerezo', est: [160, 192, 224, 256], vacio: [128, 192, 224, 256], fruta: 0, sil: 384, item: 'cereza' },
  naranjo: { nombre: 'Naranjo', est: [96, 160, 192, 224], vacio: [96, 96, 192, 224], fruta: 1, sil: 352, item: 'naranja' },
}
// inventario: herramientas fijas en las primeras casillas y lo recogido después
const HERRAMIENTAS = [{ k: 'regadera', nombre: 'Regadera', ic: 'icRegadera', accion: 'riega' }, { k: 'hoz', nombre: 'Hoz', ic: 'icHoz', accion: 'hoz' }, { k: 'hacha', nombre: 'Hacha', ic: 'icHacha', accion: 'hacha' }]
const ITEMS = { manzana: { nombre: 'Manzana', ic: 'icManzana' }, cereza: { nombre: 'Cereza', ic: 'icCereza' }, naranja: { nombre: 'Naranja', ic: 'icNaranja' } }
CULTIVOS.forEach((l, e) => l.forEach((u, i) => { ITEMS[u] = { nombre: NOMBRES_CULTIVO[e][i], cult: u } }))
const AN = 'Animals/'
const BICHOS = {
  gallina: [AN + 'Farm/Chicken/Chicken White.png', AN + 'Farm/Chicken/Chicken Brown White.png', AN + 'Farm/Chicken/Chicken Blonde.png', AN + 'Farm/Chicken/Chicken Black.png'],
  pollito: [AN + 'Farm/Chicken/Baby Chicken Yellow.png'],
  vaca: [AN + 'Farm/Cow/Common Cow/Female Cow Brown.png', AN + 'Farm/Cow/Common Cow/Male Cow Black.png'],
  oveja: [AN + 'Farm/Sheep/Sheep Female.png', AN + 'Farm/Sheep/Sheep Male.png'],
  cerdo: [AN + 'Farm/Pig/Pig Pink.png'], cabra: [AN + 'Farm/Goat/Goat Female Brown.png'],
  pato: [AN + 'Farm/Ducks/Duck Mallad.png', AN + 'Farm/Ducks/Duck White.png', AN + 'Farm/Ducks/Duck Mallad Female.png'],
  perro: [AN + 'Pets/Dogs/1/1.png'], gato: [AN + 'Pets/Cats/1/Ginger.png'], kirara: [AN + 'Pets/Cats/4/1.png'],
  zorro: [AN + 'Forest/Fox/Red Fox.png', AN + 'Forest/Fox/White Fox.png'], capibara: [AN + 'Forest/Capybara/Brown Capybara.png', AN + 'Forest/Capybara/Light Brown Capybara.png'], conejo: [AN + 'Forest/Rabbit/Rabbit Brown.png'], cuervo: [AN + 'Forest/Crow/Crow.png'],
  mariposa: [AN + 'Forest/Bugs/Butterfly/Butterflies.png'],
}
// Kirara, la gata siamesa de Nathaly: el gato de cabeza oscura del pack, recoloreado (cuerpo crema, máscara café y ojos azules)
function siames(img) {
  const c = lienzo(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0)
  const d = g.getImageData(0, 0, c.width, c.height), px = d.data
  const MAPA = { '3c3e3a': [92, 60, 44], ffffff: [246, 234, 212], e1eafa: [230, 211, 178], c7cfde: [200, 172, 134], '000000': [70, 140, 220] }
  for (let i = 0; i < px.length; i += 4) { if (!px[i + 3]) continue; const k = [px[i], px[i + 1], px[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join(''), n = MAPA[k]; if (n) [px[i], px[i + 1], px[i + 2]] = n }
  g.putImageData(d, 0, 0); return c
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
  if (I.kirara0) I.kirara0 = siames(I.kirara0)
  // cultivos: cuadros con dibujo; el primero es la semilla y el último el producto cosechado (sale al cortarlo)
  const fases = {}
  for (const u of CULTIVOS.flat()) { const im = I[u]; if (!im) continue; const d = datos(im), W = im.width, n = W / 16, llenos = []; for (let f = 0; f < n; f++) { let hay = false; for (let y = 0; y < im.height && !hay; y++) for (let x = f * 16; x < f * 16 + 16; x++) if (d[(y * W + x) * 4 + 3] > 20) { hay = true; break } if (hay) llenos.push(f) } fases[u] = { crece: llenos.slice(1, -1), producto: llenos[llenos.length - 1] } }
  // venado: el pack trae caminar (fila 0 lado, 1 abajo, 2 arriba) y quieto en hojas aparte; se juntan en una con el quieto de lado en la fila 3
  if (I.venadoAnda && I.venadoQuieto) { const c = lienzo(128, 128), g = c.getContext('2d'); g.drawImage(I.venadoAnda, 0, 0, 128, 96, 0, 0, 128, 96); g.drawImage(I.venadoQuieto, 0, 0, 64, 32, 0, 96, 64, 32); I.venado0 = c }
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
  const mojada = aprendeBlob(I.arada, [[0, 4, 12, 4]], opaco, { lleno: macizo }) // tierra regada (se oscurece donde cae el agua)
  // las losas son opacas hasta el borde: el contorno (#38242e) marca lo que queda fuera de la forma
  const ladrillo = (r, g, b, al) => al > 128 && !(r === 0x38 && g === 0x24 && b === 0x2e)
  const losas = I.losas ? aprendeBlob(I.losas, [[0, 0, 24, 4]], ladrillo, { lleno: ladrillo }) : null // relleno: solo losas lisas (sin tapas redondas)
  return { I, capas, arada, mojada, losas, fases }
}

// ============ suelo por estación ============
function pintaSuelo(e) {
  const c = lienzo(MW, MH), g = c.getContext('2d'), { I, capas, arada } = A, { pasto, tierra, orilla } = capas[e]
  const imgP = I['pasto' + e]
  for (let y = 0; y < FILAS; y++) for (let x = 0; x < COLS; x++) { const [sx, sy] = tierra[Math.floor(hash(x + 7, y + 3) * tierra.length)]; g.drawImage(imgP, sx, sy, T, T, x * T, y * T, T, T) }
  const cen = (f) => (x, y) => f(x + 0.5, y + 0.5)
  pintaBlob(g, pasto, COLS, FILAS, cen((x, y) => esPasto(x, y) || esLosa(x, y)), (x, y) => hash(x * 7, y * 11)) // bajo las losas va pasto (se ve por su borde)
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
  // calles y plaza del pueblo: ladrillo del pack con su borde (autoteselado blob)
  if (A.losas) pintaBlob(g, A.losas, COLS, FILAS, cen(esLosa), (x, y) => hash(x * 13, y * 7))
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
  spr(I.pila, 2, 5, 43, 38, 92 * T, 47.2 * T); spr(I.baldes, 51, 3, 10, 12, 76.2 * T, 23.5 * T)
  objetos.push({ tipo: 'muneco', x: (PLAZA[0] + 2.8) * T, y: (PLAZA[1] + 4.2) * T })
  // más muñecos de nieve (solo se ven en invierno)
  for (const [mx, my] of [[34, 27.8], [70.5, 28.4], [95, 48.4], [12, 30]]) { objetos.push({ tipo: 'muneco', x: mx * T, y: my * T }); ocupa(mx * T, my * T, 10) }
  // plaza: carritos de comida, quiosco, mercadito de cajas, bancas, teléfono
  const pon = (img, sx, sy, w, h, tx, ty, op = {}) => { if (!img) return; spr(img, sx, sy, w, h, tx * T, ty * T, op); ocupa(tx * T, ty * T, Math.max(w, h) * 0.45) }
  pon(I.palomitas, 0, 0, 48, 48, 76.6, 33.6) // la hoja trae el carrito lleno y vacío (no son cuadros de animación): siempre lleno
  pon(I.algodon, 0, 0, 32, 48, 88.4, 33.6)
  pon(I.helados, 0, 0, 32, 48, 93.4, 34.8)
  for (let i = 0; i < 5; i++) pon(I.cajas, 48 + i * 16, 32 + (i % 2) * 16, 16, 16, 84.4 + i, 28.5)
  pon(I.banca, 32, 0, 32, 32, 79, 39.4); pon(I.banca, 32, 0, 32, 32, 85.4, 39.4)
  // caravana amarilla al oeste de la plaza y la casita del perro con su tina
  pon(I.caravana, 560, 0, 112, 96, 69.4, 33.8)
  if (I.caravana) for (let dx = -3; dx <= 3; dx += 1.5) ocupa((69.4 + dx) * T, 32.5 * T, 16)
  pon(I.perrera, 0, 0, 48, 48, 106.6, 41.8); pon(I.tina, 32, 0, 32, 32, 109.2, 42)
  // mercadito al este de la plaza: puestos con toldo del pack (verduras, frutas y panes, pescado)
  for (const [sx, sy, tx] of [[0, 48, 93.6], [48, 96, 97.2], [96, 48, 100.8], [0, 144, 104.4]]) pon(I.tienda, sx, sy, 48, 48, tx, 30.9)
  pon(I.cajas, 48, 32, 16, 16, 109.4, 30.6); pon(I.cajas, 64, 48, 16, 16, 109.4, 31.7); pon(I.cajas, 80, 32, 16, 16, 110.4, 30.7); pon(I.barriles, 41, 8, 15, 17, 91.6, 30.8)
  pon(I.banca, 32, 0, 32, 32, 107.6, 35.3);
  // niños saltando la cuerda en medio del mercadito (de noche se van a sus casas y la escena se deshace)
  objetos.push({ tipo: 'cuerda', x: 98.6 * T, y: 33.8 * T }); spr(I.farol, 4, 1, 25, 37, 102.6 * T, 35.2 * T, { luz: [0, -30] }); ocupa(102.6 * T, 35.2 * T, 8)
  // tendedero con ropa junto a la casa del oeste
  pon(I.tendedero2, 1, 10, 63, 21, 61.4, 40.4)
  // huerto de frutales al sur del pueblo (manzanos, cerezos y naranjos) con su valla blanca y una entrada al medio
  A.frutales = []; A.caidas = []
  const TIPOS_F = ['manzano', 'cerezo', 'naranjo']
  for (let x = 72; x <= 90; x += 1.5) for (let y = 47; y <= 54.5; y += 1.5) ocupa(x * T, y * T, 10) // el huerto queda despejado
  ;[75, 78, 81, 84, 87].forEach((fx, i) => [49.9, 52.8].forEach((fy, j) => { const o = { tipo: 'frutal', f: TIPOS_F[(i + j * 2) % 3], x: fx * T, y: fy * T, golpe: 0, cosechado: 0 }; objetos.push(o); A.frutales.push(o); ocupa(o.x, o.y, 22) }))
  if (I.vallaB) for (const vx of [72.5, 74.5, 76.5, 78.5, 84.5, 86.5, 88.5]) pon(I.vallaB, 48, 16, 32, 13, vx + 1, 47.3)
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
  const anim = (tipo, var_, n, z, v) => { for (let i = 0; i < n; i++) animales.push({ tipo, img: I[tipo + (var_ + i) % (BICHOS[tipo]?.length || 1)], x: (z.x + 1.5 + r() * (z.w - 3)) * T, y: (z.y + 1.5 + r() * (z.h - 3)) * T, zona: z, v, vx: 0, vy: 0, espera: r() * 3, f: r() * 4, volteo: r() < 0.5 }) }
  anim('vaca', 0, 2, CORRAL, 7); anim('oveja', 0, 2, CORRAL, 7); anim('cerdo', 0, 1, CORRAL, 8); anim('cabra', 0, 1, CORRAL, 8)
  anim('gallina', 0, 4, zona(26, 11, 14, 4), 10); anim('pollito', 0, 3, zona(26, 11, 14, 4), 9)
  anim('gallina', 2, 2, zona(68, 38, 8, 5), 10)
  anim('pato', 0, 3, zona(ESTANQUE[0] - ESTANQUE[2] + 1.5, ESTANQUE[1] - ESTANQUE[3] + 1, ESTANQUE[2] * 2 - 2, ESTANQUE[3] * 2 - 1.5), 6)
  anim('pato', 1, 2, zona(LAGO[0] - 6, LAGO[1] - 3, 12, 5), 6)
  anim('perro', 0, 1, zona(PLAZA[0] - 7, PLAZA[1] - 5, 14, 11), 16); anim('kirara', 0, 1, zona(92, 22, 6, 3), 9)
  anim('perro', 0, 1, zona(91, 41, 7, 3), 12)
  // por estación: zorros en otoño, venados en invierno; capibaras junto al estanque (menos en invierno)
  const temporada = (desde, est) => { for (let i = desde; i < animales.length; i++) animales[i].temporada = est }
  let n0 = animales.length; anim('zorro', 0, 3, zona(4, 36, 20, 14), 18); anim('zorro', 1, 1, zona(98, 50, 16, 8), 18); temporada(n0, [2])
  n0 = animales.length; anim('venado', 0, 2, zona(5, 36, 20, 14), 10); anim('venado', 0, 2, zona(96, 50, 18, 8), 10); temporada(n0, [3])
  n0 = animales.length; anim('capibara', 0, 2, zona(ESTANQUE[0] - 6, ESTANQUE[1] + 2.5, 12, 4), 5); temporada(n0, [0, 1, 2])
  // abejas: enjambres en algunos árboles (y colmenas colgando en unos pocos); grillos saltando en el pasto
  const arboles = objetos.filter((o) => o.tipo === 'arbol' && o.x > 20 * T && o.x < 112 * T && o.y > 12 * T && o.y < 52 * T)
  A.abejas = []; for (let i = 0; i < 12 && arboles.length; i++) { const a = arboles[Math.floor(hash(i, 77) * arboles.length)]; A.abejas.push({ x: a.x, y: a.y, f: i * 1.7, colmena: i < 4 }) }
  A.grillos = []; for (let i = 0, k = 0; i < 400 && A.grillos.length < 18; i++) { const x = r() * COLS, y = 12 + r() * (FILAS - 16); if (esPasto(Math.round(x), Math.round(y)) && distCamino(x, y) > 1 && !esAgua(Math.round(x), Math.round(y))) A.grillos.push({ x: x * T, y: y * T, f: r() * 10, k: k++ }) }
  // ciclistas por el camino principal y el de abajo (de día y sin lluvia)
  A.bicis = [{ img: I.bici0, ruta: [[4, 25.6], [116, 25.6]], casa: [[88.75, 25.6], [88.75, 22.4]], i: 1, x: 4 * T, y: 25.6 * T, vel: 46, espera: 0 }, { img: I.bici1, ruta: [[104, 45.6], [61, 45.6]], casa: [[100.06, 45.6], [100.06, 42.6]], i: 1, x: 104 * T, y: 45.6 * T, vel: 40, espera: 3 }].filter((b) => b.img)
  anim('conejo', 0, 3, zona(4, 36, 20, 14), 14); anim('cuervo', 0, 2, zona(PARCELA.x, PARCELA.y, PARCELA.w, PARCELA.h), 12)
  // choques para el modo jugar: rectángulos [x1, y1, x2, y2] en píxeles del mundo
  solidos = []
  for (const o of objetos) {
    if (o.tipo === 'casa') {
      const im = I['casa' + o.c.img], [px] = [o.x0 + o.c.puerta[0]], fondoCasa = o.y0 + (o.c.granja ? 119 : o.c.puerta[1] + 1)
      if (o.c.granja) { solidos.push([o.x0 + 2, o.y0 + im.height * 0.4, px - 9, fondoCasa], [px + 9, o.y0 + im.height * 0.4, o.x0 + im.width - 2, fondoCasa], [px - 9, o.y0 + im.height * 0.4, px + 9, o.y0 + o.c.puerta[1] - 4]) }
      else solidos.push([o.x0 + 3, o.y0 + im.height * 0.4, o.x0 + im.width - 3, fondoCasa])
    } else if (o.tipo === 'arbol' || o.tipo === 'frutal') solidos.push([o.x - 5, o.y - 6, o.x + 5, o.y])
    else if (o.tipo === 'pozo') solidos.push([o.x - 13, o.y - 14, o.x + 13, o.y])
    else if (o.tipo === 'fuente') solidos.push([o.x - 22, o.y - 22, o.x + 22, o.y])
    else if (o.tipo === 'spr' && !o.plano) solidos.push([o.x - o.ax + 1, o.y - Math.min(o.w > 60 ? 30 : 8, o.h * 0.4), o.x - o.ax + o.w - 1, o.y + 1])
  }
  // partículas
  const rs = semilla(9)
  for (let i = 0; i < 160; i++) copos.push({ x: rs(), y: rs(), v: 0.5 + rs(), f: rs() * 6.28, c: rs() })
  for (let i = 0; i < 70; i++) luciernagas.push({ x: rs() * MW, y: rs() * MH, f: rs() * 6.28, v: 3 + rs() * 5 })
  for (let i = 0; i < 12; i++) mariposas.push({ x: rs() * MW, y: rs() * MH, f: rs() * 6.28, fila: Math.floor(rs() * 10) })
  // agua con vida: nenúfares flotando, juncos y totoras en la orilla, ranas sobre algunas hojas
  const agua = (x, y) => esAgua(x + 0.5, y + 0.5)
  A.nenufares = []; A.juncos = []; A.ranas = []
  for (let y = 1; y < FILAS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
    if (!agua(x, y)) continue
    let orilla = false, hondo = true
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!agua(x + dx, y + dy)) { hondo = false; orilla = true }
    const h = hash(x * 31, y * 17)
    if (hondo && h < 0.16) A.nenufares.push({ x: x * T + 8, y: y * T + 8, c: Math.floor(hash(x, y * 5) * 7), f: h * 40, estanque: enElipse(x, y, ESTANQUE) })
    else if (orilla && h < 0.2) { const k = Math.floor(hash(y, x * 3) * 3); A.juncos.push({ x: x * T + 8, y: y * T + 12, c: [6, 7, 9][k], fila: k === 2 ? 0 : 4, f: h * 30 }) }
  }
  for (const n of A.nenufares.filter((n) => n.estanque).slice(0, 2)) { n.rana = true; A.ranas.push(n) }
  for (const n of A.nenufares.filter((n) => !n.estanque && n.c < 6).slice(0, 2)) { n.rana = true; A.ranas.push(n) }
  // orugas (primavera y verano) y caracoles (primavera y otoño) que avanzan despacito por el pasto
  A.bichitos = []
  for (let i = 0; A.bichitos.length < 22 && i < 600; i++) {
    const x = rs() * COLS, y = 12 + rs() * (FILAS - 16)
    if (!esPasto(Math.round(x), Math.round(y)) || distCamino(x, y) < 1 || agua(Math.floor(x), Math.floor(y)) || enParcela(x, y)) continue
    const k = A.bichitos.length % 2 ? 'caracol' : 'oruga'
    A.bichitos.push({ k, x: x * T, y: y * T, x0: x * T, dir: rs() < 0.5 ? -1 : 1, f: rs() * 9, vel: k === 'oruga' ? 2.4 : 1.4 })
  }
  for (let y = 0; y < FILAS; y++) for (let x = 0; x < COLS; x++) if (esAgua(x, y) && esAgua(x + 1, y) && esAgua(x, y + 1) && hash(x, y * 9) < 0.3) destellos.push({ x: x * T + 3 + hash(x, y) * 10, y: y * T + 4 + hash(y, x) * 8, f: hash(x * 2, y) * 6.28, w: 2 + Math.floor(hash(x, y * 3) * 3) })
}

// ============ animales ============
const BESTIARIO = {
  gallina: { cel: 16, ax: 8, ay: 14, anda: 1, quieta: 0, n: 4, mira: 'izq' },
  pollito: { cel: 16, ax: 8, ay: 14, anda: 1, quieta: 0, n: 4, mira: 'der' },
  vaca: { cel: 32, ax: 16, ay: 30, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  oveja: { cel: 32, ax: 16, ay: 30, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  cerdo: { cel: 32, ax: 16, ay: 30, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  cabra: { cel: 32, ax: 16, ay: 30, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  pato: { cel: 16, ax: 8, ay: 13, anda: 9, quieta: 9, n: 4, mira: 'der', nada: true },
  perro: { cel: 32, ax: 16, ay: 28, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  gato: { cel: 32, ax: 16, ay: 28, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  kirara: { cel: 32, ax: 16, ay: 28, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  zorro: { cel: 32, ax: 16, ay: 28, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  venado: { cel: 32, ax: 16, ay: 30, anda: 0, quieta: 3, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  capibara: { cel: 32, ax: 16, ay: 28, anda: 0, quieta: 0, n: 4, mira: 'izq', abajo: 1, arriba: 2 },
  conejo: { cel: 16, ax: 8, ay: 14, anda: 0, quieta: 0, n: 4, mira: 'izq' },
  cuervo: { cel: 32, ax: 16, ay: 30, anda: 2, quieta: 0, n: 5, mira: 'izq', picotea: true },
}

// ============ personas: capas del personaje modular (piel, ropa, ojos, pelo, accesorio y herramienta) ============
const PJ = 'Character/Character/PNG/'
const ANIMS = {
  quieto: { dir: '1. Idle', n: 4, vel: 5 },
  anda: { dir: '2. Walk', n: 6, vel: 10 },
  // molde: las capas que SÍ trae el pack para esa animación; con ellas se arma a cualquier personaje creado (ver adaptaCapas)
  corre: { dir: '3. Run', n: 8, vel: 15, molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  riega: { dir: '7. Watering', n: 8, vel: 7, arma: 'Weapons/Watering/1.png', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  pesca: { dir: '12.1. Fishing - Wait', n: 4, vel: 3, arma: 'Weapons/1.png', molde: { piel: 1, ropa: 'Blue', pelo: 'Standard/Ginger' } },
  azada: { dir: '4. Pickaxe, Hoe and Catching insects', n: 6, vel: 7, arma: 'Weapons/Hoe/1.png', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  hoz: { dir: '5. Axe and Sickle', n: 6, vel: 12, arma: 'Weapons/Sickle/1.png', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  hacha: { dir: '5. Axe and Sickle', n: 6, vel: 12, arma: 'Weapons/Axe/1.png', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  // dormido: el pack solo trae cabeza, ojos cerrados, pelo y manos (la cobija de la cama tapa el resto); sin ropa ni retoque
  duerme: { dir: '19. Sleep', n: 2, vel: 1.1, dormir: true },
  sienta: { dir: '18. Setting', n: 1, vel: 1, molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } }, // en el sofá de casa y en el banco del manantial
  acaricia: { dir: '13.3 Carrying - Pick Up', n: 4, vel: 2.4, cuadros: [0, 0, 1] }, // agachado junto al perro, dándole palmaditas (el «Petting» del pack es a la altura de un caballo)
  flauta: { dir: '22. Flute', n: 6, vel: 6, arma: ['Flute.png', 'Fx.png'], ojos: 'Green' }, // la flauta y sus notitas van en capas aparte; toca con los ojos cerrados (el pack solo trae esos)
}
const DIR_I = { abajo: 0, arriba: 1, der: 2, izq: 2 }
const NI = "Character/NPC'S/Child/PNG/"
const ANIMS_N = { quieto: { dir: 'Idle', n: 2, vel: 3 }, anda: { dir: 'Walk', n: 4, vel: 8 } }
// herramienta o instrumento encima del personaje (una capa o varias juntas, p. ej. la flauta y sus notas)
async function capasArma(a) {
  const ims = (await Promise.all([a.arma].flat().map((u) => cargar(PJ + a.dir + '/' + u)))).filter(Boolean); if (ims.length < 2) return ims[0] || null
  const c = lienzo(ims[0].width, ims[0].height), g = c.getContext('2d'); for (const im of ims) g.drawImage(im, 0, 0); return c
}
export { arma as armaPersona }
async function arma(p) {
  const out = {}
  if (p.nino) { // niños: cuerpo, ojos, ropa, pelo y (quietos) su helado
    for (const [k, a] of Object.entries(ANIMS_N)) {
      const capas = [`Body/${p.piel}.png`, 'Body/Eyes.png', `Clothers/${p.ropa}.png`, `Hair's/${p.pelo}.png`, k === 'quieto' && p.acc && `Acc/${p.acc}.png`].filter(Boolean)
      const ims = await Promise.all(capas.map((u) => cargar(NI + a.dir + '/' + u))), c = lienzo(a.n * 4 * 32, 32), g = c.getContext('2d')
      for (const im of ims) if (im) g.drawImage(im, 0, 0)
      out[k] = { img: c, arma: null, def: a }
    }
    return out
  }
  for (const [k, a] of Object.entries(ANIMS)) {
    if (!p.usa.includes(k)) continue
    const capas = a.dormir
      ? { piel: `Skins/${p.piel}.png`, ojos: `Eyes/${p.ojos.split('/')[0]}/Green.png`, pelo: `Hair's/${p.pelo}.png` } // dormido: ojos cerrados (una sola versión por género)
      : { piel: `Skins/${p.piel}.png`, ropa: `Clothers/Farm/${p.ropa}.png`, ojos: `Eyes/${a.ojos ? p.ojos.split('/')[0] + '/' + a.ojos : p.ojos}.png`, pelo: `Hair's/${p.pelo}.png`, acc: p.acc && `Acc/${p.acc}.png`, acc2: p.acc2 && `Acc/${p.acc2}.png` }
    const ims = {}
    await Promise.all(Object.entries(capas).map(async ([k, u]) => {
      if (!u) return
      let im = await cargar(PJ + a.dir + '/' + u)
      if (!im && u.includes('Santa hat')) im = await cargar(PJ + a.dir + '/' + u.replace('Santa hat', 'Santa Hat')) // en algunas animaciones el pack lo escribe con mayúscula
      if (!im) return; const cc = lienzo(im.width, 32); cc.getContext('2d').drawImage(im, 0, 0); ims[k] = cc
    }))
    // personajes creados (vecinos de los visitantes): el pack no trae correr ni herramientas con su piel, ropa o peinado;
    // se arman con el molde de la animación (ver adaptaCapas). Si no se puede, se les ve caminando o quietos, como antes.
    let exactos = null
    if (a.molde && Object.entries(capas).some(([q, u]) => u && !ims[q])) {
      exactos = await adaptaCapas(a, capas, ims)
      if (!exactos) continue
      for (const [q, D] of Object.entries(exactos)) { const cc = lienzo(D.width, 32); cc.getContext('2d').putImageData(D, 0, 0); ims[q] = cc }
    }
    if (p.retoque && !a.dormir) retocaSprite(p.retoque, ims, a.n) // Darlan: gorro, lentes, ropa negra… (ver personajes.js)
    if (p.vecino && ims.piel) { // vecinos creados por visitantes: tintes, peinados, ropa y accesorios nuevos (vecinos-arte.js)
      // las capas se decodifican a mano y no se leen del canvas: con el ruido anti-rastreo de algunos navegadores los
      // tintes (que buscan colores exactos) dejaban puntos sin teñir (ver png-datos.js)
      const W = ims.piel.width, L = {}
      await Promise.all(Object.entries(capas).map(async ([k, u]) => {
        if (!u || !ims[k]) return
        let D = exactos?.[k] || await pixelesRuta(PACK, PJ + a.dir + '/' + u)
        if (!D && u.includes('Santa hat')) D = await pixelesRuta(PACK, PJ + a.dir + '/' + u.replace('Santa hat', 'Santa Hat'))
        L[k] = D ? recorta(D, 0, 0, W, 32) : ims[k].getContext('2d').getImageData(0, 0, W, 32)
      }))
      viste(L, p.vecino, a.n)
      for (const [k, D] of Object.entries(L)) { const cc = ims[k] || (ims[k] = lienzo(W, 32)); cc.getContext('2d').putImageData(D, 0, 0) }
    }
    const c = lienzo(a.n * 4 * 32, 32), g = c.getContext('2d')
    for (const k of ['atras', 'piel', 'ropa', 'ojos', 'pelo', 'acc2', 'acc', 'frente']) if (ims[k]) g.drawImage(ims[k], 0, 0)
    out[k] = { img: c, arma: a.arma ? await capasArma(a) : null }
  }
  return out
}

// ---------- correr y herramientas para cualquier personaje creado ----------
// El pack trae esas animaciones solo con algunas capas (el «molde»: las de Darlan o del pescador). Para las demás:
// · piel y ropa: el molde se recolorea con la paleta del personaje (comparando, píxel a píxel, el molde y su color en «quieto»,
//   donde el pack sí trae todas las variantes);
// · ojos, pelo y accesorios: se toman de su «quieto» (cuadro de frente, de espaldas o de lado) y se pegan donde está la cabeza
//   en cada cuadro de la animación. La cabeza se mide con el pelo del molde (las manos, al alzar el hacha, taparían la piel).
// Devuelve { capa: ImageData } solo con las capas que faltaban, o null si no se pudo (sin molde o sin su «quieto»).
async function adaptaCapas(a, capas, ims) {
  const Q = ANIMS.quieto, W = a.n * 4 * 32, m = a.molde
  const lee = (dir, u) => pixelesRuta(PACK, PJ + dir + '/' + u)
  const tiene = (q) => !!ims[q] // lo que sí trae el pack para esta animación (ya cargado en arma)
  const out = {}
  for (const [q, base] of [['piel', `Skins/${m.piel}.png`], ['ropa', `Clothers/Farm/${m.ropa}.png`]]) {
    if (!capas[q] || tiene(q)) continue
    const [molde, de, a_] = await Promise.all([lee(a.dir, base), lee(Q.dir, base), lee(Q.dir, capas[q])])
    if (!molde || !de || !a_) return null
    out[q] = recolorea(recorta(molde, 0, 0, W, 32), paleta(de, a_))
  }
  const cab = ['ojos', 'pelo', 'acc', 'acc2'].filter((q) => capas[q])
  const faltan = cab.filter((q) => !tiene(q))
  if (!faltan.length) return out
  const [pa, pq] = await Promise.all([lee(a.dir, `Hair's/${m.pelo}.png`), lee(Q.dir, `Hair's/${m.pelo}.png`)])
  if (!pa || !pq) return null
  for (const q of faltan) {
    let src = await lee(Q.dir, capas[q])
    if (!src && capas[q].includes('Santa hat')) src = await lee(Q.dir, capas[q].replace('Santa hat', 'Santa Hat'))
    if (!src) return null
    const D = new ImageData(W, 32)
    for (let f = 0; f < a.n * 4; f++) {
      const vista = Math.floor(f / a.n); if (vista > 2) continue
      const fq = vista * Q.n, ca = cabezaEn(pa, f), cq = cabezaEn(pq, fq); if (!ca || !cq) continue
      pega(src, fq, D, f, Math.round(ca[0] - cq[0]), ca[1] - cq[1])
    }
    out[q] = D
  }
  return out
}
const rgba = (d, i) => ((d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | d[i + 3]) >>> 0
// color del molde → color del personaje, comparando las dos hojas de «quieto» en el mismo píxel
function paleta(de, a) {
  const M = new Map(), n = Math.min(de.data.length, a.data.length)
  for (let i = 0; i < n; i += 4) if (de.data[i + 3] && a.data[i + 3]) { const k = rgba(de.data, i); if (!M.has(k)) M.set(k, i) }
  return { M, d: a.data }
}
function recolorea(D, { M, d }) {
  const o = D.data
  for (let i = 0; i < o.length; i += 4) { if (!o[i + 3]) continue; const j = M.get(rgba(o, i)); if (j != null) { o[i] = d[j]; o[i + 1] = d[j + 1]; o[i + 2] = d[j + 2]; o[i + 3] = d[j + 3] } }
  return D
}
// [centro x, borde de arriba] del pelo en el cuadro f (null si el cuadro está vacío)
function cabezaEn(D, f) {
  const x0 = f * 32; if (x0 + 32 > D.width) return null
  const op = (x, y) => D.data[(y * D.width + x0 + x) * 4 + 3] > 0
  let arriba = -1
  for (let y = 0; y < 32 && arriba < 0; y++) for (let x = 0; x < 32; x++) if (op(x, y)) { arriba = y; break }
  if (arriba < 0) return null
  let s = 0, n = 0 // centro: promedio de las 4 primeras filas del pelo
  for (let y = arriba; y < Math.min(32, arriba + 4); y++) for (let x = 0; x < 32; x++) if (op(x, y)) { s += x; n++ }
  return [s / n, arriba]
}
// copia el cuadro fs de S en el cuadro fd de D, corrido (dx, dy)
function pega(S, fs, D, fd, dx, dy) {
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const i = (y * S.width + fs * 32 + x) * 4; if (!S.data[i + 3]) continue
    const X = x + dx, Y = y + dy; if (X < 0 || X > 31 || Y < 0 || Y > 31) continue
    const j = (Y * D.width + fd * 32 + X) * 4; D.data.set(S.data.subarray(i, i + 4), j)
  }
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
// la vecina que cosecha: se para entre los surcos, corta con la hoz lo que ya está listo y recoge lo que suelta
const cosechar = (i, j) => { const x = PARCELA.x + 1 + i + 0.95, y = PARCELA.y + 1.9 + j * 1.25; return [{ ir: P(x, y + 0.62) }, { ir: P(x, y + 0.05) }, { hoz: 1.5, dir: 'izq' }, { espera: 1.2, dir: 'izq' }, { ir: P(x, y + 0.62) }] }
const ida = (pts, esperas = 2) => { const g = pts.map((p) => ({ ir: P(...p) })); return [...g, { espera: esperas }, ...g.slice(0, -1).reverse(), { espera: esperas }] }
const visita = (c, desde) => { const [px, py] = puerta(c); return [{ ir: P(px, desde) }, { ir: P(px, py + 0.3) }, { puerta: 5 + hash(px, py) * 4 }, { ir: P(px, desde) }] }
const GENTE = [
  // Darlan (yo): el que pasea solo por el pueblo y el que manejas en «Modo jugar»
  { yo: true, id: 'darlan', piel: 4, ropa: 'Red', ojos: 'Male/Black', pelo: 'Standard/Black', retoque: 'darlan', usa: ['quieto', 'anda', 'corre', 'riega', 'hoz', 'hacha', 'duerme', 'sienta', 'acaricia', 'flauta'], en: [PUERTA[0], PUERTA[1] + 2], vel: 34, guion: GUION },
  { piel: 1, ropa: 'Blue', ojos: 'Male/Brown', pelo: 'Standard/Ginger', acc: 'Farm', usa: ['quieto', 'pesca', 'anda'], en: [12.5, 19.6], vel: 22, guion: [{ pesca: 40, dir: 'arriba' }], casa: [[12.5, 22.6], [24.5, 25], [66.06, 25], [66.06, 22.3]] },
  { piel: 3, ropa: 'Pink', ojos: 'Female/Green', pelo: 'Lyria/Blonde', usa: ['quieto', 'anda'], en: [PLAZA[0] - 1.2, 38.6], vel: 18, guion: [{ charla: 3, dir: 'der' }, { espera: 3.4, dir: 'der' }], casa: [[82, 41.5], [82, 45], [89.7, 45.2], [89.7, 42.3]] },
  { piel: 4, ropa: 'Green', ojos: 'Male/Black', pelo: 'Sebastian/Black', usa: ['quieto', 'anda'], en: [PLAZA[0] + 1.0, 38.6], vel: 18, guion: [{ espera: 3, dir: 'izq' }, { charla: 3.4, dir: 'izq' }], casa: [[82.3, 44.8], [65.75, 45.1], [65.75, 42.3]] },
  // Nathaly: espera en la plaza, justo donde Darlan se detiene a charlar; en «Modo jugar» se puede hablar con ella
  { id: 'nathaly', especial: true, piel: 1, ropa: 'Red', ojos: 'Female/Brown', pelo: 'Silvermist/Brown', acc: 'Santa hat', usa: ['quieto', 'anda'], en: [PLAZA[0] - 0.6, 29.8], vel: 14,
    guion: [{ espera: 5, dir: 'abajo' }, { ir: P(PLAZA[0] + 0.8, 30) }, { espera: 3.5, dir: 'der' }, { ir: P(PLAZA[0] - 0.6, 29.8) }, { espera: 6, dir: 'arriba' }, { espera: 2.5, dir: 'izq' }],
    casa: [[PLAZA[0] - 0.6, 25.1], [97.625, 25.1], [97.625, 22.7]] }, // de noche (o con lluvia fuerte) se va a su casa, la de la puerta rosada
  // grupos que conversan por turnos (casa: ruta en losetas hasta su puerta; de noche o con lluvia fuerte se recogen)
  { piel: 4, ropa: 'Pink', ojos: 'Female/Brown', pelo: 'Iridessa/Brown', usa: ['quieto', 'anda'], en: [69.6, 24.6], vel: 18, guion: [{ charla: 2.6, dir: 'der' }, { espera: 5.2, dir: 'der' }], casa: [[66.06, 24.6], [66.06, 22.3]], saludo: '¡Hola! Estábamos hablando de la feria del domingo.' },
  { piel: 1, ropa: 'Red', ojos: 'Male/Green', pelo: 'Josh/Brown', acc: 'Beret', usa: ['quieto', 'anda'], en: [71.4, 24.6], vel: 18, guion: [{ espera: 2.6, dir: 'izq' }, { charla: 2.6, dir: 'izq' }, { espera: 2.6, dir: 'izq' }], casa: [[75.25, 24.6], [75.25, 22.7]], saludo: 'Dicen que este año la cosecha de calabazas viene enorme.' },
  { piel: 3, ropa: 'Blue', ojos: 'Female/Black', pelo: 'Fawn/Black', usa: ['quieto', 'anda'], en: [70.5, 25.9], vel: 18, guion: [{ espera: 5.2, dir: 'arriba' }, { charla: 2.6, dir: 'arriba' }], casa: [[70.5, 25], [66.06, 25], [66.06, 22.3]], saludo: '¿Ya probaste el pan de la vecina? ¡Está buenísimo!' },
  { piel: 2, ropa: 'Green', ojos: 'Male/Blue', pelo: 'Standard/Black', acc: 'Beard/Black', usa: ['quieto', 'anda'], en: [95.5, 45.4], vel: 16, guion: [{ charla: 3.2, dir: 'der' }, { espera: 2.8, dir: 'der' }], casa: [[89.7, 45.3], [89.7, 42.3]], saludo: 'Buen día. ¿Vienes por el camino del estanque?' },
  { piel: 3, ropa: 'Purple', ojos: 'Female/Green', pelo: 'Lyria/Blonde', usa: ['quieto', 'anda'], en: [97.3, 45.4], vel: 16, guion: [{ espera: 3.2, dir: 'izq' }, { charla: 2.8, dir: 'izq' }], casa: [[100.06, 45.3], [100.06, 42.3]], saludo: '¡Qué lindo día para pasear!' },
  { piel: 1, ropa: 'Red', ojos: 'Female/Blue', pelo: 'Silvermist/Ginger', usa: ['quieto', 'anda'], en: [83.6, 29.8], vel: 18, guion: [{ charla: 2.4, dir: 'der' }, { espera: 2.4, dir: 'der' }, { charla: 1.6, dir: 'der' }, { espera: 2, dir: 'der' }], casa: [[82.3, 26], [79.7, 25.2], [79.7, 22.2]], saludo: 'La fuente de la plaza es mi lugar favorito.' },
  { piel: 4, ropa: 'Blue', ojos: 'Male/Brown', pelo: 'Sebastian/Black', acc: 'Farm', usa: ['quieto', 'anda'], en: [85.2, 30.2], vel: 18, guion: [{ espera: 2.4, dir: 'izq' }, { charla: 2.4, dir: 'izq' }, { espera: 1.6, dir: 'izq' }, { charla: 2, dir: 'izq' }], casa: [[82.6, 26.2], [88.75, 25.2], [88.75, 22.2]], saludo: 'Hoy ordeñé temprano. ¡Las vacas estaban de buen humor!' },
  { piel: 1, ropa: 'Purple', ojos: 'Female/Blue', pelo: 'Iridessa/Brown', usa: ['quieto', 'anda'], en: [10, 25], vel: 24, guion: [...ida([[6, 25], [40, 25.2]], 2), { ir: P(70, 25) }, { espera: 2, dir: 'arriba' }, { ir: P(112, 25) }, { espera: 2.5 }, { ir: P(70, 25) }, { ir: P(6, 25) }], casa: [[79.7, 25.2], [79.7, 22.2]] },
  { piel: 2, ropa: 'Blue', ojos: 'Male/Green', pelo: 'Fawn/Black', acc: 'Beard/Black', usa: ['quieto', 'anda'], en: [86, 30], vel: 12, guion: [{ ir: P(86.6, 30) }, { ir: P(87, 36.4) }, { espera: 3, dir: 'izq' }, { ir: P(78, 36.6) }, { espera: 2, dir: 'arriba' }, { ir: P(77.4, 30) }, { espera: 2 }], casa: [[86.6, 27.2], [88.75, 25.2], [88.75, 22.2]] },
  { piel: 3, ropa: 'Green', ojos: 'Female/Brown', pelo: 'Silvermist/Ginger', usa: ['quieto', 'anda'], en: [puerta(CASAS[3])[0], 25], vel: 22, guion: [...visita(CASAS[3], 25.2), { ir: P(PLAZA[0] + 2, 26.6) }, { espera: 3, dir: 'abajo' }, { ir: P(puerta(CASAS[3])[0], 25.2) }], casa: [[puerta(CASAS[3])[0], 25.2], [puerta(CASAS[3])[0], puerta(CASAS[3])[1] + 0.3]] },
  { piel: 4, ropa: 'Red', ojos: 'Male/Brown', pelo: 'Standard/Black', acc: 'Farm', usa: ['quieto', 'anda', 'azada'], en: [PARCELA.x + 8.9, PARCELA.y + 5.4], vel: 14, guion: [{ azada: 3, dir: 'abajo' }, { espera: 1.5, dir: 'abajo' }, { ir: P(PARCELA.x + 5, PARCELA.y + 5.4) }, { azada: 3, dir: 'abajo' }, { espera: 1.5 }, { ir: P(PARCELA.x + 8.9, PARCELA.y + 5.4) }], casa: [[PARCELA.x + PARCELA.w + 1.4, PARCELA.y + 5.6], [47.4, 22.6], [47.4, 25], [75.25, 25], [75.25, 22.7]] },
  { piel: 2, ropa: 'Green', ojos: 'Female/Brown', pelo: 'Fawn/Brown', acc: 'Farm', usa: ['quieto', 'anda', 'hoz'], en: [PARCELA.x + PARCELA.w + 1.4, PARCELA.y + 3.77], vel: 14, saludo: '¡Mira qué cosecha! Lo que está listo se corta y vuelve a crecer.',
    guion: [...cosechar(8, 1), ...cosechar(5, 1), ...cosechar(2, 1), { ir: P(PARCELA.x + PARCELA.w + 1.4, PARCELA.y + 3.77) }, { espera: 3, dir: 'abajo' }, ...cosechar(7, 3), ...cosechar(4, 3), { ir: P(PARCELA.x + PARCELA.w + 1.4, PARCELA.y + 5.6) }, { ir: P(PARCELA.x + PARCELA.w + 1.4, PARCELA.y + 3.77) }, { espera: 2.5, dir: 'izq' }], casa: [[PARCELA.x + PARCELA.w + 1.4, PARCELA.y + 3.77], [47.4, 22.6], [47.4, 25], [88.75, 25.2], [88.75, 22.2]] },
  // niños: tres saltan la cuerda en el mercadito y dos comen helado junto al carrito; de noche cada uno se va a su casa
  { nino: true, grupo: 'cuerda', piel: 1, ropa: 'Girl/Pink', pelo: 'Lyria/Ginger', en: [96.75, 33.8], vel: 15, guion: [{ espera: 6, dir: 'der' }], saludo: '¡Ven a saltar! Ya vamos en cincuenta saltos.', casa: [[96, 35.6], [90.8, 35.6], [90.8, 25.6], [79.69, 25.2], [79.69, 22.2]] },
  { nino: true, grupo: 'cuerda', piel: 2, ropa: 'Boy/Blue', pelo: 'Sebastian/Black', en: [98.6, 33.8], vel: 15, guion: [{ espera: 6, dir: 'abajo' }], saludo: '¡No me hagas perder la cuenta!', casa: [[98.6, 35.6], [90.8, 35.6], [90.8, 25.6], [75.25, 25], [75.25, 22.7]] },
  { nino: true, grupo: 'cuerda', piel: 1, ropa: 'Girl/Red', pelo: 'Silvermist/Brown', en: [100.45, 33.8], vel: 15, guion: [{ espera: 6, dir: 'izq' }], saludo: '¡Más rápido, más rápido!', casa: [[100, 35.6], [90.8, 35.6], [90.8, 25.6], [88.75, 25.2], [88.75, 22.2]] },
  { nino: true, piel: 3, ropa: 'Boy/Green', pelo: 'Josh/Blonde', acc: 'Ice cream/Pink', en: [95.3, 35.1], vel: 14, guion: [{ espera: 4, dir: 'abajo' }, { espera: 3, dir: 'izq' }], saludo: '¡El helado de fresa es el mejor!', casa: [[89.2, 37.5], [82, 40.5], [82, 45], [65.75, 45.1], [65.75, 42.3]] },
  { nino: true, piel: 4, ropa: 'Girl/Purple', pelo: 'Lyria/Black', acc: 'Ice cream/Cream', en: [91.9, 33.1], vel: 14, guion: [{ espera: 3.5, dir: 'der' }, { espera: 3, dir: 'abajo' }], saludo: 'Mmm... vainilla. ¿Quieres probar? Bueno, no.', casa: [[89.2, 37.5], [82, 40.5], [82, 45], [89.7, 45.2], [89.7, 42.3]] },
  { piel: 1, ropa: 'Pink', ojos: 'Female/Black', pelo: 'Fawn/Brown', usa: ['quieto', 'anda'], en: [70, 45], vel: 20, guion: ida([[62, 45.2], [80, 45], [104, 45.2]], 3), casa: [[89.7, 45.2], [89.7, 42.3]] },
  { piel: 2, ropa: 'Purple', ojos: 'Male/Blue', pelo: 'Josh/Blonde', acc: 'Beret', usa: ['quieto', 'anda'], en: [40, 47.6], vel: 16, guion: [{ espera: 6, dir: 'arriba' }, { ir: P(36, 47.8) }, { espera: 4, dir: 'arriba' }, { ir: P(40, 47.6) }], casa: [[47, 46.4], [60, 45.2], [65.75, 45.1], [65.75, 42.3]] },
]

// ============ tiempo, estación y luz ============
// la hora va de 0 a 1 (0 = medianoche, 0.5 = mediodía); un día completo dura DIA segundos
const DIA = 360 // segundos que dura un día completo (de día ~3 min 20 s: le alcanza para su paseo y los cortes al bosque)
// clima elegido por el visitante (desde las cintas del libro): estación fija, hora (ciclo / día / noche) y tiempo (sol / lluvia / tormenta)
const clima = { est: Q.get('est') ? Number(Q.get('est')) : 0, hora: 'ciclo', tiempo: 'sol' }
const vivo = { est: clima.est, h: Q.get('hora') ? Number(Q.get('hora')) : 0.33, lluvia: 0, rayo: 0, proxRayo: 3 }
const FIJAS = { dia: 0.46, noche: 0.93 }
// en línea todos ven la misma hora: sale de la hora real (Date.now), sin pedirle nada al servidor. Mientras tanto no cuentan la hora
// fijada a mano ni dormir para saltar la noche.
let horaEnLinea = false
const horaComun = () => (Date.now() / 1000 / DIA + 0.33) % 1
function horaCompartida(si) { horaEnLinea = si }
function hora() { return vivo.h }
const CLAVES = [[0, [74, 86, 150], 0.78], [0.21, [80, 92, 160], 0.75], [0.25, [210, 150, 150], 0.35], [0.28, [255, 205, 165], 0.15], [0.33, [255, 246, 232], 0], [0.42, [255, 255, 255], 0], [0.7, [255, 255, 255], 0], [0.74, [255, 210, 160], 0.1], [0.78, [210, 140, 140], 0.38], [0.82, [80, 92, 160], 0.75], [1, [74, 86, 150], 0.78]]
function ambiente(p) { for (let i = 0; i < CLAVES.length - 1; i++) { const a = CLAVES[i], b = CLAVES[i + 1]; if (p >= a[0] && p <= b[0]) { const t = (p - a[0]) / (b[0] - a[0]); return { c: a[1].map((v, k) => Math.round(lerp(v, b[1][k], t))), oscuro: lerp(a[2], b[2], t) } } } return { c: [255, 255, 255], oscuro: 0 } }
const estacion = () => vivo.est
// avanza la hora y acerca estación / lluvia a lo elegido (corre aunque el fondo esté en pausa, para que los botones respondan)
function transiciones(dt, corre) {
  if (horaEnLinea) { const meta = horaComun(), d = (meta - vivo.h + 1) % 1; vivo.h = calmo || d < 0.002 || d > 0.998 ? meta : (vivo.h + Math.min(d, (0.03 + d * 0.32) * dt)) % 1 }
  else if (clima.hora === 'ciclo') { if (corre) vivo.h = (vivo.h + dt / DIA) % 1 }
  // hora elegida a mano: el tiempo siempre avanza (como un día de verdad) y tarda unos segundos, así se ve el atardecer o el amanecer
  else { const meta = FIJAS[clima.hora], d = (meta - vivo.h + 1) % 1; vivo.h = calmo || d < 0.002 || d > 0.998 ? meta : (vivo.h + Math.min(d, (0.03 + d * 0.32) * dt)) % 1 }
  const e = clima.est - vivo.est; vivo.est = calmo || Math.abs(e) < 0.01 ? clima.est : vivo.est + Math.sign(e) * Math.min(Math.abs(e), dt * 2.2)
  const ll = { sol: 0, lluvia: 1, tormenta: 1.6 }[clima.tiempo]; vivo.lluvia = calmo ? ll : vivo.lluvia + (ll - vivo.lluvia) * Math.min(1, dt * 1.5)
  vivo.rayo = Math.max(0, vivo.rayo - dt * 2.2)
  if (clima.tiempo === 'tormenta' && !calmo) { vivo.proxRayo -= dt; if (vivo.proxRayo <= 0) { vivo.rayo = 1; vivo.proxRayo = 4 + Math.random() * 7 } }
}
function ponClima(c) { Object.assign(clima, c); avisa('clima', { ...clima }) }

// ============ cosecha, fruta y cosas que caen al suelo ============
const estAhora = () => Math.min(3, Math.round(vivo.est))
const cultivoDe = (c) => CULTIVOS[estAhora()]?.[c.fila]
// etapa de crecimiento (índice en las fases con dibujo): cada planta tiene la suya; tras cortarla vuelve a crecer desde brote
const REBROTE = 70
function etapa(c, u) {
  const F = A.fases[u]; if (!F || !F.crece.length) return -1
  const L = F.crece.length, base = Math.max(0, Math.min(L - 1, L - 1 - Math.floor(c.d * 3) - (estAhora() === 0 ? 1 : 0)))
  return c.rebrote > 0 ? Math.max(0, Math.min(base, Math.floor((1 - c.rebrote / REBROTE) * (base + 1)))) : base
}
const cosechable = (c) => { const u = cultivoDe(c); if (!u) return false; const L = A.fases[u]?.crece.length || 0; return !(c.rebrote > 0) && etapa(c, u) >= L - 2 }
const frente = (g, d = 13) => [g.x + (g.dir === 'izq' ? -d : g.dir === 'der' ? d : 0), g.y + (g.dir === 'abajo' ? d * 0.6 : g.dir === 'arriba' ? -d * 0.8 : 0)]
function cultivoCerca(x, y, dm = 18) { let m = null; for (const c of cultivos) { const d = Math.hypot(c.x - x, c.y - y); if (d < dm) { dm = d; m = c } } return m }
function soltar(k, x, y, z, dueño = null, id = null) { const d = { id, k, x, y, z, vz: 30 + Math.random() * 40, vx: (Math.random() - 0.5) * 34, t: 0, dueño }; A.caidas.push(d); return d }
// corta con la hoz lo que tenga delante (si ya está listo suelta su producto)
function corta(g) {
  const [fx, fy] = frente(g), c = cultivoCerca(fx, fy, 20)
  if (!c || !cosechable(c)) return false
  const u = cultivoDe(c); c.rebrote = REBROTE
  if (g === gente[0] && juego.modo !== 'fondo') { const d = soltar(u, c.x, c.y - 2, 6, null, idCaida()); mandaEv({ k: 'corta', i: cultivos.indexOf(c), id: d.id }) } // en línea los demás lo ven
  else soltar(u, c.x, c.y - 2, 6, g.yo ? null : g)
  return true
}
// sacude un árbol: los frutales sueltan su fruta en su estación; los demás solo se mecen
// frutas: lo que soltó el árbol en el navegador de otro jugador (llega por la red); sin ellas, lo sacudes tú y se avisa a los demás
function sacude(o, frutas = null) {
  o.golpe = 1
  const r = (v) => Math.round(v * 10) / 10
  if (o.tipo !== 'frutal') { if (!frutas) mandaEv({ k: 'arbol', x: o.x, y: o.y }); return }
  const F = FRUTALES[o.f]
  if (frutas) { if (frutas.length) { o.cosechado = 90; for (const [id, x, y, z, vx] of frutas) A.caidas.push({ id, k: F.item, x, y, z, vz: 0, vx, t: 0 }) } return }
  if (estAhora() === F.fruta && !(o.cosechado > 0)) {
    o.cosechado = 90; const lista = []
    for (let i = 0; i < 3; i++) { const d = { id: idCaida(), k: F.item, x: o.x + (Math.random() - 0.5) * 22, y: o.y + 3 + Math.random() * 7, z: 18 + Math.random() * 14, vz: 0, vx: (Math.random() - 0.5) * 16, t: 0 }; A.caidas.push(d); lista.push([d.id, r(d.x), r(d.y), r(d.z), r(d.vx)]) }
    mandaEv({ k: 'arbol', x: o.x, y: o.y, f: lista })
  } else { mandaEv({ k: 'arbol', x: o.x, y: o.y }); avisa('mensaje', { titulo: F.nombre, texto: estAhora() === F.fruta ? 'Ya no le queda fruta. Vuelve a crecer en un rato.' : `Da fruta en ${['primavera', 'verano', 'otoño', 'invierno'][F.fruta]}.` })
}
}
const inv = { sel: 0, items: {}, orden: [] }
function guarda(k) { if (!inv.items[k]) { inv.items[k] = 0; inv.orden.push(k) } inv.items[k]++; avisa('inv', inv); avisa('recoge', { k, nombre: ITEMS[k]?.nombre || k, n: inv.items[k] }) }
function icono(k) {
  const h = HERRAMIENTAS.find((x) => x.k === k), it = ITEMS[k], { I } = A
  if (h) return { img: I[h.ic], sx: 0, sy: 0 }
  if (it?.ic) return { img: I[it.ic], sx: 0, sy: 0 }
  if (it?.cult) { const im = I[it.cult], F = A.fases[it.cult]; return im && F ? { img: im, sx: F.producto * 16, sy: im.height - 16 } : null }
  return null
}
function mueveCaidas(dt) {
  const yo = gente[0]
  for (let i = A.caidas.length - 1; i >= 0; i--) {
    const d = A.caidas[i]; d.t += dt
    if (d.va) { // volando hacia quien la recoge
      const o = d.va, dx = o.x - d.x, dy = o.y - 6 - d.y, dd = Math.hypot(dx, dy), v = 160 * dt
      if (dd < 5 || d.t > 3) { A.caidas.splice(i, 1); if (o === yo && !d.dueño) guarda(d.k); continue }
      d.x += (dx / dd) * Math.min(dd, v); d.y += (dy / dd) * Math.min(dd, v); d.z += (10 - d.z) * Math.min(1, dt * 8); continue
    }
    if (d.z > 0 || d.vz > 0) { d.vz -= 420 * dt; d.z += d.vz * dt; if (d.z <= 0) { d.z = 0; d.vz = Math.abs(d.vz) > 50 ? -d.vz * 0.35 : 0 } }
    d.x += d.vx * dt; d.vx *= Math.max(0, 1 - 4 * dt)
    if (d.dueño) { if (d.t > 1.1) d.va = d.dueño }
    else if (juego.modo === 'fuera' && d.t > 0.45 && Math.hypot(yo.x - d.x, yo.y - d.y) < 20) { d.va = yo; if (d.id) mandaEv({ k: 'recoge', id: d.id }) } // los demás la ven volar hacia ti
    if (d.t > 120) A.caidas.splice(i, 1)
  }
}

// ============ simulación ============
const esNoche = () => vivo.h > 0.8 || vivo.h < 0.25
const quiereCasa = () => esNoche() || vivo.lluvia > 0.6 // de noche o con lluvia fuerte la gente se recoge
// vecinos con casa: van por su ruta hasta la puerta, entran (se desvanecen) y vuelven a salir cuando amanece o escampa
function hogar(g, dt) {
  const quiere = quiereCasa(), ruta = g.casa, a = (p) => [p[0] * T, p[1] * T]
  g.est ??= 'fuera'
  if (g.conversa && g.est !== 'dentro') { g.anda = false; return true } // si le hablan en el camino, se detiene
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
  // los personajes con nombre se quedan mirando a Darlan cuando lo tienen cerca (y conversan si él conversa)
  if (g.especial) {
    const yo = gente[0], dx = yo.x - g.x, dy = yo.y - g.y
    if (g.conversa || Math.hypot(dx, dy) < 30) { g.anda = false; g.accion = ''; g.charla = !g.conversa && !!yo.charla; g.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'izq' : 'der') : dy > 0 ? 'abajo' : 'arriba'; return }
  }
  if (g.anda && !g.saludoCD && !g.prisa) for (const o of gente) {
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
      const vel = g.prisa ? g.vel * 2.2 : g.vel // con prisa (de noche, camino a casa) va corriendo
      g.x += (dx / d) * Math.min(d, vel * dt); g.y += (dy / d) * Math.min(d, vel * dt); g.anda = true
      g.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'izq' : 'der') : dy > 0 ? 'abajo' : 'arriba'
    }
  } else if (p.espera) { if (g.pasoT >= p.espera) sigue() }
  else if (p.riega) { g.accion = 'riega'; if (g.pasoT >= p.riega) sigue() }
  else if (p.azada) { g.accion = 'azada'; if (g.pasoT >= p.azada) sigue() }
  else if (p.hoz) { g.accion = 'hoz'; if (!g.corto && g.pasoT > 0.45) { g.corto = true; corta(g) } if (g.pasoT >= p.hoz) { g.corto = false; sigue() } }
  else if (p.pesca) { g.accion = 'pesca'; if (g.pasoT >= p.pesca) sigue() }
  else if (p.charla) { g.charla = true; if (g.pasoT >= p.charla) sigue() }
  else if (p.puerta) { g.dir = 'arriba'; g.alfa = g.pasoT < 0.4 ? 1 - g.pasoT / 0.4 : g.pasoT > p.puerta - 0.4 ? (g.pasoT - p.puerta + 0.4) / 0.4 : 0; if (g.pasoT >= p.puerta) { g.alfa = 1; sigue() } }
}
// ============ modo jugar ============
const avisa = (tipo, detail) => dispatchEvent(new CustomEvent('granja:' + tipo, { detail }))
const PIES = [[-4, -3], [4, -3], [-4, 0], [4, 0]]
const aguaEn = (px, py) => { const cx = Math.floor(px / T), cy = Math.floor(py / T); return esAgua(cx + 0.5, cy + 0.5) }
// pies de un animal dentro de algo sólido (con un margen para que no se pegue a las paredes)
const enSolido = (x, y) => solidos.some((s) => x > s[0] - 3 && x < s[2] + 3 && y > s[1] - 2 && y < s[3] + 3)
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
  for (const [dx, dy] of PIES) { const tx = Math.floor((x + dx) / T), ty = Math.floor((y + dy) / T); if (ty >= casa.AL) continue; if (casa.bloque[ty]?.[tx] !== false) return false }
  return true
}
function marcaCerca(p) { if (p?.id !== cercaDe?.id || p?.titulo !== cercaDe?.titulo || p?.verbo !== cercaDe?.verbo) { cercaDe = p; avisa('cerca', p) } else if (p) cercaDe = p }
const puertaGranja = () => puerta(CASAS[0]).map((v) => v * T)
const CASA_N = CASAS.find((c) => c.id === 'nathaly'), puertaNathaly = () => puerta(CASA_N).map((v) => v * T)
const nathaly = () => gente.find((g) => g.id === 'nathaly')
const ellaEnCasa = () => ['dentro', 'entrando'].includes(nathaly()?.est)
function cambia(fn) { if (!juego.cambio) juego.cambio = { t: 0, fn, hecho: false } }
// arma (una sola vez) el interior de cada casa con sus mascotas
const armando = {} // promesas en curso: el interior se arma una sola vez aunque se pida varias veces
function interior(id) { return casas[id] ? Promise.resolve(casas[id]) : (armando[id] ||= armaCasa(id)) }
async function armaCasa(id) {
  const c = await armaInterior(id)
  const M = (tipo, x, y, zona, v) => ({ tipo, img: A.I[tipo + '0'], x: x * T, y: y * T, zona, v, vx: 0, vy: 0, espera: 1, f: 0, volteo: false })
  if (id === 'darlan') c.mascotas = [M('gato', 25, 22, { x: 17, y: 17, w: 18, h: 7 }, 10), M('perro', 9, 23, { x: 1, y: 17, w: 15, h: 7 }, 14)]
  else {
    c.mascotas = [M('kirara', 17, 9, { x: 1, y: 4, w: 22, h: 8 }, 9)]
    // Nathaly dentro de su casa (cuando ya se recogió): junto al sofá, mira a Darlan si se acerca
    const n = nathaly(); c.ella = { id: 'nathaly', anims: n.anims, x: 4 * T, y: 7.7 * T, dir: 'abajo', t: 0, pasoT: 0, alfa: 1, anda: false, accion: '', charla: false, est: 'fuera' }
  }
  return (casas[id] = c)
}
function entra(id = 'darlan') {
  if (juego.entrando) return
  juego.entrando = true
  interior(id).then((c) => cambia(() => {
    juego.entrando = false; casa = c
    if (c.ella) { const yaDentro = nathaly()?.est === 'dentro'; Object.assign(c.ella, { est: yaDentro ? 'sentada' : 'fuera', x: 4 * T, y: 7.7 * T, alfa: yaDentro ? 1 : 0, dir: 'abajo' }) }
    const g = gente[0]; juego.modo = 'dentro'; g.x = c.entrada.x; g.y = c.entrada.y - 8; g.dir = 'arriba'; ajustar(); juego.camx = g.x; juego.camy = g.y; avisa('modo', 'dentro')
  }))
}
// ---------- mundo compartido en el modo en línea ----------
// online.js llama conectaRed({ yo, manda }) al entrar y conectaRed(null) al salir. Lo que cambia el mundo (sacudir un árbol, cosechar,
// recoger algo, golpear enemigos…) se avisa con mandaEv y llega a los demás por recibeEv. En el bosque, el jugador de id menor
// es el «anfitrión»: simula a los enemigos y manda su foto 10 veces por segundo (ver fotoBosque/aplicaFoto en bosque.js)
let red = null
function conectaRed(r) { red = r?.yo ? r : null; juego.anfitrionB = true }
const mandaEv = (e) => { if (red) try { red.manda(e) } catch { /* sin conexión */ } }
const idCaida = () => (red?.yo || 'yo').slice(0, 12) + ':' + Math.random().toString(36).slice(2, 8)
const otrosEnBosque = () => red ? [...remotos.entries()].filter(([, r]) => r.z === 'bosque').map(([id, r]) => ({ id, x: r.x, y: r.y })) : []
const DIRS_RED = ['abajo', 'arriba', 'izq', 'der']
function recibeEv(id, e) {
  if (!e || typeof e !== 'object' || typeof e.k !== 'string') return
  const num = (v) => typeof v === 'number' && Number.isFinite(v), txt = (v) => typeof v === 'string' && v.length <= 40
  const quien = remotos.get(id)
  if (e.k === 'arbol') {
    if (!num(e.x) || !num(e.y)) return
    const o = objetos.find((o) => (o.tipo === 'arbol' || o.tipo === 'frutal') && Math.abs(o.x - e.x) < 1 && Math.abs(o.y - e.y) < 1); if (!o) return
    const frutas = Array.isArray(e.f) ? e.f.filter((a) => Array.isArray(a) && txt(a[0]) && a.slice(1, 5).every(num)).slice(0, 6) : []
    sacude(o, frutas)
  } else if (e.k === 'corta') {
    const c = cultivos[e.i]; if (!c || !txt(e.id)) return
    const u = cultivoDe(c); c.rebrote = REBROTE; if (u) soltar(u, c.x, c.y - 2, 6, null, e.id)
  } else if (e.k === 'recoge') { // otro jugador la tomó: vuela hacia él (y no entra a tu inventario)
    const i = A.caidas.findIndex((d) => d.id === e.id); if (i < 0) return
    const d = A.caidas[i]; if (d.va) return
    if (quien) { d.va = quien; d.t = 0 } else A.caidas.splice(i, 1)
  } else if (e.k === 'golpe') { // un jugador espejo golpeó: lo aplica el anfitrión
    if (!bosque || !juego.anfitrionB || juego.modo !== 'bosque' || !num(e.x) || !num(e.y) || !DIRS_RED.includes(e.dir)) return
    const yo = gente[0], cerca = Math.max(0, 1 - Math.hypot(e.x - yo.x, e.y - yo.y) / 260)
    golpeaBosque(bosque, { x: e.x, y: e.y, dir: e.dir }, e.f === 2 ? 2 : 1, cerca)
  } else if (e.k === 'corazon') { if (bosque && txt(e.id)) { const i = bosque.corazones.findIndex((c) => c.id === e.id); if (i >= 0) bosque.corazones.splice(i, 1) } }
  else if (e.k === 'dano' || e.k === 'cura') { // golpe o curación de otro jugador: se ve (parpadeo / destellos) y se oye según la distancia
    if (!quien || quien.z !== miZona()) return
    const vol = Math.max(0, 1 - Math.hypot(quien.x - gente[0].x, quien.y - gente[0].y) / 300)
    if (e.k === 'dano') { quien.invul = 1.1; if (vol > 0.05) efecto(e.f ? 'desmayo' : 'dolor', vol * 0.8) }
    else if (bosque && quien.z === 'bosque') { for (let i = 0; i < 8; i++) bosque.chispas.push({ x: quien.x + (Math.random() - 0.5) * 16, y: quien.y - Math.random() * 20, vy: -12 - Math.random() * 14, t: 0, vida: 0.8 + Math.random() * 0.6, c: Math.floor(Math.random() * 5) }); if (vol > 0.05) efecto('cura', vol * 0.6) }
  }
  else if (e.k === 'ene') { if (bosque && juego.modo === 'bosque' && juego.esperaFoto) { juego.ultFoto = juego.t; aplicaFoto(bosque, e) } }
}
// ---------- bosque profundo (bosque.js): se entra por el oeste del camino principal ----------
let bosque = null, armandoBosque = null, bosqueVisto = false
const CAMINO_Y = 25 // fila del camino principal (losetas)
function entraBosque() {
  if (juego.entrando) return
  juego.entrando = true
  ;(armandoBosque ||= armaBosque(cargar)).then((b) => cambia(() => {
    bosque = b; juego.entrando = false
    const g = gente[0]; juego.modo = 'bosque'; g.x = b.entrada.x; g.y = b.entrada.y; g.dir = 'izq'; ajustar(); juego.camx = g.x; juego.camy = g.y; avisa('modo', 'bosque')
    if (!bosqueVisto) { bosqueVisto = true; setTimeout(() => avisa('mensaje', { titulo: 'Bosque profundo', texto: 'Aquí hay slimes y hongos. Ataca con la hoz o el hacha (' + (matchMedia('(pointer: coarse)').matches ? 'botón A' : 'tecla E') + ') y cuida tus corazones. Al suroeste, en el bosque de hongos, hay un manantial donde las hadas curan.' }), 700) }
  })).catch((e) => { juego.entrando = false; console.warn('Bosque sin armar', e) })
}
function saleBosque(desmayo = false) {
  cambia(() => {
    const g = gente[0]
    if (desmayo) { g.x = bosque.entrada.x - 10; g.y = bosque.entrada.y; g.dir = 'izq'; g.desmayado = false; juego.vida = 10; juego.sentado = null; juego.invul = 1.5; avisa('mensaje', { titulo: 'Te desmayaste…', texto: 'Despiertas en la entrada del bosque, con todos tus corazones.' }); return }
    juego.modo = 'fuera'; g.x = 12 * T; g.y = CAMINO_Y * T + 4; g.dir = 'der'; juego.vida = 10; juego.sentado = null; juego.invul = 0; ajustar(); juego.camx = g.x; juego.camy = g.y; avisa('modo', 'fuera')
  })
}
const libreBosque = (x, y) => { for (const [dx, dy] of PIES) if (bosque.choca(x + dx, y + dy)) return false; return true }
function sale() {
  cambia(() => {
    const g = gente[0], deN = casa?.id === 'nathaly', [px, py] = deN ? puertaNathaly() : puertaGranja()
    juego.modo = 'fuera'; g.x = px; g.y = py + (deN ? 12 : 32); g.dir = 'abajo'; ajustar(); juego.camx = g.x; juego.camy = g.y; avisa('modo', 'fuera')
  })
}
// mascotas de la casa: pasean por su cuarto sin chocar con Darlan; devuelve a Kirara si está al alcance
function mueveMascotas(dt, g) {
  let k = null
  for (const a of casa.mascotas) {
    a.espera -= dt; a.f += dt * 6; if (a.emote) a.emote.t -= dt
    if (a.espera <= 0) { if (a.vx || a.vy) { a.vx = a.vy = 0; a.espera = 2 + Math.random() * 5 } else { const ang = Math.random() * 6.283; a.vx = Math.cos(ang) * a.v; a.vy = Math.sin(ang) * a.v * 0.6; a.espera = 1 + Math.random() * 2 } }
    if (a.vx) a.volteo = a.vx > 0
    const z = a.zona, ok = (x, y) => x > z.x * T && x < (z.x + z.w) * T && y > z.y * T && y < (z.y + z.h) * T && libreDentro(x, y) && Math.hypot(x - g.x, y - g.y) > 10 && (!casa.ella || casa.ella.est === 'fuera' || Math.hypot(x - casa.ella.x, y - casa.ella.y) > 10)
    const nx = a.x + a.vx * dt, ny = a.y + a.vy * dt
    if (ok(nx, a.y)) a.x = nx; else a.vx = -a.vx
    if (ok(a.x, ny)) a.y = ny; else a.vy = -a.vy
    if (a.tipo === 'kirara' && Math.hypot(a.x - g.x, a.y - g.y) < 18) k = { id: 'kirara', titulo: 'Kirara', a }
  }
  return k
}

// ============ fondo animado: de noche Darlan vuelve a casa, pasa la noche en la sala (sofá, flauta junto a la chimenea, el perro) y a las 23:00 se acuesta ============
const andaHacia = (g, [x, y], dt, vel) => {
  const dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy); if (d < 1.2) return true
  g.x += (dx / d) * Math.min(d, vel * dt); g.y += (dy / d) * Math.min(d, vel * dt); g.anda = true
  g.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'izq' : 'der') : dy > 0 ? 'abajo' : 'arriba'; return false
}
// camino más corto a la puerta siguiendo su ruta de siempre: hacia adelante o desandando lo caminado (sin las paradas)
function caminoACasa(g) {
  const L = GUION.length, k = g.paso % L, ir = (i) => GUION[i].ir
  const largo = (pts) => pts.reduce((s, p, i) => s + Math.hypot(p[0] - (i ? pts[i - 1][0] : g.x), p[1] - (i ? pts[i - 1][1] : g.y)), 0)
  const ida = [], vuelta = []
  for (let i = k; i < L - 1; i++) if (ir(i)) ida.push([...ir(i), i])
  for (let i = k - 1; i >= 0; i--) if (ir(i)) vuelta.push([...ir(i), i])
  vuelta.push([...ir(L - 2), L - 2]) // del frente de la casa sube a la puerta
  return largo(vuelta) < largo(ida) ? vuelta : ida
}
function rutinaYo(g, dt) {
  if (juego.enCasa) return enCasaFondo(g, dt)
  if (juego.escena !== 'pueblo') return rutinaEscena(g, dt)
  if (cuentaEscena(g, dt)) return
  const L = GUION.length, noche = esNoche()
  if (noche && !g.aCasa) { g.aCasa = caminoACasa(g); g.saluda = 0 }
  if (!noche && g.aCasa) { // amaneció (o cambiaron la hora) antes de llegar: retoma su paseo desde el punto al que iba
    const p = g.aCasa[0]; if (p) g.paso = p[2]; g.pasoT = 0; g.aCasa = null; g.alfa = 1
  }
  g.prisa = !!g.aCasa
  if (g.aCasa) { // corre a casa; en la puerta se desvanece y la vista pasa adentro
    g.t += dt; g.pasoT += dt; g.accion = ''; g.charla = false; g.anda = false
    if (g.aCasa.length) { if (andaHacia(g, g.aCasa[0], dt, g.vel * 2.2)) { g.aCasa.shift(); g.pasoT = 0 } g.corre = g.anda; return }
    g.corre = false; g.dir = 'arriba'; g.alfa = Math.max(0, g.alfa - dt / 0.4)
    if (!g.alfa && casas.darlan) cambia(() => entraFondo())
    return
  }
  mueve(g, dt)
  g.corre = false
}
// ---------- cortes de plano del fondo: de día, cada tanto la vista se funde a otro ambiente y vuelve al pueblo ----------
// Darlan deja su paseo en pausa, aparece allá (caminando por el bosque, sentado en el banco del manantial…) y al volver
// lo retoma justo donde estaba. Para sumar un ambiente (p. ej. la playa): agrega su entrada aquí y su caso en entraEscena y rutinaEscena.
const ESCENAS_FONDO = [
  { id: 'pueblo', dura: 30 }, // su paseo de siempre
  { id: 'bosque', dura: 24 }, // entra al bosque por el este y camina por el sendero
  { id: 'manantial', dura: 36 }, // sentado en el banco, con el plano del estanque y la música de las hadas
]
const PRECARGA_ESCENA = 12 // s antes del corte en que se empieza a armar el bosque, para que el fundido no se trabe
const enEscenaBosque = () => juego.modo === 'fondo' && !juego.enCasa && (juego.escena === 'bosque' || juego.escena === 'manantial') && !!bosque
const LEJOS = { x: -1e5, y: -1e5 } // en el fondo los enemigos del bosque no persiguen a nadie: solo pasean
juego.escena = 'pueblo'; juego.escenaI = 0; juego.escenaT = 0
const duraEscenas = () => ESCENAS_FONDO.slice(1).reduce((s, e) => s + e.dura, 0)
// en el pueblo: cuenta el tiempo y, si es de día y queda luz para el viaje, corta al siguiente ambiente
function cuentaEscena(g, dt) {
  juego.escenaT += dt
  const falta = ESCENAS_FONDO[0].dura - juego.escenaT, luz = clima.hora === 'dia' ? 1e9 : ((0.8 - vivo.h + 1) % 1) * DIA
  if (esNoche() || g.aCasa || luz < duraEscenas() + 8) { if (falta < 0) juego.escenaT = ESCENAS_FONDO[0].dura - 5; return false }
  if (falta < PRECARGA_ESCENA && !armandoBosque) armandoBosque = armaBosque(cargar)
  if (falta > 0 || juego.cambio || g.alfa < 1) return false
  if (!bosque) { armandoBosque?.then((b) => { bosque = b }).catch(() => {}); return false } // aún armándose: espera un poco más
  juego.vuelta = Object.fromEntries(Object.entries(g).filter(([, v]) => v === null || typeof v !== 'object' && typeof v !== 'function')) // dónde iba de su paseo
  cambia(() => entraEscena(1))
  return true
}
function entraEscena(i) {
  const g = gente[0], e = ESCENAS_FONDO[i]
  juego.escenaI = i; juego.escena = e.id; juego.escenaT = 0
  Object.assign(g, { anda: false, corre: false, prisa: false, accion: '', charla: false, alfa: 1, pasoT: 0 })
  if (e.id === 'pueblo') { if (juego.vuelta) Object.assign(g, juego.vuelta); juego.vuelta = null }
  else if (e.id === 'bosque') { const [a, b] = bosque.paseo; Object.assign(g, { x: a[0] + (b[0] - a[0]) * 0.55, y: a[1] + (b[1] - a[1]) * 0.55, dir: 'izq' }); g.ruta = bosque.paseo.slice(1).map((p) => [...p]) } // ya unos pasos dentro del sendero, a la vista
  else if (e.id === 'manantial') { const b = bosque.banco; Object.assign(g, { x: b.x, y: b.y, dir: b.dir, accion: 'sienta' }) }
  ajustar(); juego.camx = g.x; juego.camy = g.y
}
// fuera del pueblo: cada ambiente hace lo suyo hasta que se le acaba el tiempo (o anochece) y la vista pasa al siguiente
function rutinaEscena(g, dt) {
  const e = ESCENAS_FONDO[juego.escenaI]
  juego.escenaT += dt; g.t += dt; g.pasoT += dt; g.anda = false; g.corre = false; g.charla = false
  if (!bosque) { entraEscena(0); return }
  if (e.id === 'bosque') { g.accion = ''; if (g.ruta?.length && andaHacia(g, g.ruta[0], dt, 34)) g.ruta.shift() }
  else if (e.id === 'manantial') { const b = bosque.banco; Object.assign(g, { accion: 'sienta', x: b.x, y: b.y, dir: b.dir }) }
  if ((juego.escenaT > e.dura || esNoche()) && !juego.cambio) cambia(() => entraEscena(esNoche() ? 0 : (juego.escenaI + 1) % ESCENAS_FONDO.length))
}
// dentro de la casa: del tapete de la entrada al dormitorio, junto a la cama
const A_LA_CAMA = [[8, 20.6], [8.7, 19], [15.4, 19], [25, 19], [29.8, 18.6]]
const CAMA = { x: 31.6 * T - 8, y: 18.6 * T - 34 } // almohada izquierda de la cama doble (centro de la cabeza) y borde de arriba de la cama
function acuesta(g) { Object.assign(g, { duerme: true, alfa: 1, anda: false, corre: false, camaX: CAMA.x - 16, camaY: CAMA.y - 2, x: CAMA.x, y: 18.65 * T, casaEst: 'duerme' }) }
// de 20:00 a 23:00 hace cosas en la sala; a las 23:00 (y hasta las 6:00) duerme
const horaDeDormir = () => { const h = vivo.h * 24; return h >= 23 || h < 6 }
const SALA = { sofa: [5.95, 19.4], frenteSofa: [6.2, 20.15], flauta: [4.6, 17.7], paso: [8, 20.6] }
const TAREAS = ['sofa', 'flauta', 'perro', 'sofa']
const DURA = { sofa: 13, flauta: 9, perro: 5 }
function tareaEn(tipo, g, ya = false) { // { tipo, ruta (px), dura, t }; «ya» = empieza sentado sin caminar
  const t = { tipo, ruta: [], dura: DURA[tipo] * (0.8 + Math.random() * 0.4), t: 0 }
  if (g.accion === 'sienta' || g.casaEst === 'tarde' && g.tarea?.tipo === 'sofa') t.ruta.push(P(...SALA.frenteSofa)) // se levanta del sofá
  if (tipo === 'sofa') { if (ya) Object.assign(g, { x: SALA.sofa[0] * T, y: SALA.sofa[1] * T }); else t.ruta.push(P(...SALA.frenteSofa), P(...SALA.sofa)) }
  else if (tipo === 'flauta') t.ruta.push(P(...SALA.flauta))
  else if (tipo === 'perro') { const p = casa.mascotas?.find((m) => m.tipo === 'perro'); if (!p) return tareaEn('flauta', g); p.vx = p.vy = 0; p.espera = 99; t.mascota = p; const lado = p.x < 8 * T ? 1 : -1; t.lado = lado; p.volteo = lado > 0; t.ruta.push([p.x + lado * 10, p.y + 1]) } // se agacha a su lado y el perro lo mira
  return t
}
function entraFondo(dormido = false) {
  const g = gente[0], c = casas.darlan; if (!c) return
  casa = c; juego.enCasa = true
  Object.assign(g, { x: c.entrada.x, y: c.entrada.y - 8, dir: 'arriba', alfa: 1, prisa: false, corre: false, sale: false, aCasa: null, duerme: false, casaEst: 'va', k: 0, pasoT: 0 })
  if (dormido) { if (horaDeDormir()) acuesta(g); else Object.assign(g, { casaEst: 'tarde', tarea: tareaEn('sofa', g, true) }) }
  ajustar(); juego.camx = g.x; juego.camy = g.y
}
function enCasaFondo(g, dt) {
  g.t += dt; g.pasoT += dt; g.anda = false; g.accion = ''; g.charla = false; g.corre = false
  mueveMascotas(dt, g)
  // volvió a anochecer mientras salía: da la vuelta y regresa a la cama desde el punto más cercano del camino
  if (g.sale && esNoche()) { let k = 0, dm = 1e9; A_LA_CAMA.forEach(([x, y], i) => { const d = Math.hypot(x * T - g.x, y * T - g.y); if (d < dm) { dm = d; k = i } }); Object.assign(g, { sale: null, alfa: 1, casaEst: 'va', k, pasoT: 0 }) }
  if (g.sale) { // baja a la puerta, se desvanece y la vista vuelve al pueblo
    if (g.sale.length) { if (andaHacia(g, g.sale[0], dt, 36)) g.sale.shift(); return }
    g.dir = 'abajo'; g.alfa = Math.max(0, g.alfa - dt * 2.5); if (!g.alfa) cambia(saleFondo)
    return
  }
  const noche = esNoche()
  if (g.casaEst === 'va' && !g.aDormir && noche && !horaDeDormir() && g.k <= 1) { g.casaEst = 'tarde'; g.ti = -1; g.tarea = null } // aún es temprano: a la sala
  if (g.casaEst === 'tarde') { // en la sala: sofá, flauta junto a la chimenea, acariciar al perro… hasta las 23:00
    if (!noche) { soltarMascota(g); g.sale = salidaDesde(g); g.casaEst = 'va'; return }
    if (horaDeDormir()) { // a dormir: se levanta y va al dormitorio
      soltarMascota(g); const desde = g.tarea?.tipo === 'sofa' && !g.tarea.ruta.length ? [P(...SALA.frenteSofa)] : []
      Object.assign(g, { casaEst: 'va', aDormir: true, k: 1, tarea: null, previa: desde }); return
    }
    if (!g.tarea) { g.ti = ((g.ti ?? -1) + 1) % TAREAS.length; g.tarea = tareaEn(TAREAS[g.ti], g) }
    const ta = g.tarea
    if (ta.ruta.length) { if (andaHacia(g, ta.ruta[0], dt, 30)) { ta.ruta.shift(); g.pasoT = 0 } return }
    ta.t += dt
    if (ta.tipo === 'sofa') { g.accion = 'sienta'; g.dir = 'abajo' }
    else if (ta.tipo === 'flauta') { g.accion = 'flauta'; g.dir = 'abajo' }
    else if (ta.tipo === 'perro') { g.accion = 'acaricia'; g.dir = ta.lado > 0 ? 'izq' : 'der' }
    if (ta.t > ta.dura) { soltarMascota(g); g.ti = (g.ti + 1) % TAREAS.length; g.tarea = tareaEn(TAREAS[g.ti], g) }
    return
  }
  if (g.casaEst === 'va') { // camina al dormitorio; si amanece en el camino, da la vuelta y sale
    if (!noche) { g.aDormir = false; g.sale = salidaDesde(g); return }
    if (g.previa?.length) { if (andaHacia(g, g.previa[0], dt, 34)) g.previa.shift(); return }
    if (g.k < A_LA_CAMA.length) { if (andaHacia(g, P(...A_LA_CAMA[g.k]), dt, 34)) { g.k++; g.pasoT = 0 } return }
    g.dir = 'der'; g.alfa = Math.max(0, 1 - g.pasoT / 0.35) // se mete a la cama
    if (!g.alfa) acuesta(g)
  } else if (g.casaEst === 'duerme') {
    if (!noche) { Object.assign(g, { duerme: false, aDormir: false, casaEst: 'despierta', x: 29.8 * T, y: 18.6 * T, dir: 'izq', alfa: 0, pasoT: 0 }) } // amaneció: se levanta
  } else if (g.casaEst === 'despierta') { // aparece junto a la cama, se despereza un momento y sale
    g.alfa = Math.min(1, g.pasoT / 0.35)
    if (g.pasoT > 1.6) g.sale = salidaDesde(g)
  }
}
// camino a la puerta según el cuarto (cocina, estudio, sala, dormitorio); empieza en el punto más cercano del camino
const SALIDAS = { k: [[11.8, 8], [11.8, 11.2], [8, 11.4], [8, 17.9]], e: [[17.6, 8.9], [14.6, 8.9], [11.8, 11.2], [8, 11.4], [8, 17.9]], s: [[8, 17.9]], d: [[25, 19], [15.4, 19], [8.7, 19]] }
function salidaDesde(g) {
  const x = g.x / T, y = g.y / T, ruta = SALIDAS[y < 12 ? (x < 16.5 ? 'k' : 'e') : x < 16.5 ? 's' : 'd']
  let i0 = 0, dm = 1e9; ruta.forEach(([px, py], i) => { const d = Math.hypot(px - x, py - y); if (d < dm) { dm = d; i0 = i } })
  return [...ruta.slice(i0), [8, 20.6], [casa.entrada.x / T, casa.entrada.y / T]].map(([px, py]) => P(px, py))
}
function soltarMascota(g) { const p = g.tarea?.mascota; if (p) p.espera = 0.5 }
function saleFondo() {
  const g = gente[0], [px, py] = puertaGranja()
  juego.enCasa = false; casa = null
  Object.assign(g, { x: px, y: py + 6, dir: 'abajo', alfa: 1, sale: false, duerme: false, aCasa: null, casaEst: null, paso: 0, pasoT: 0 })
  ajustar(); juego.camx = g.x; juego.camy = g.y
}
const adentro = () => !!casa && (juego.modo === 'dentro' || (juego.modo === 'fondo' && juego.enCasa))

const mira = (o, x, y) => { const dx = x - o.x, dy = y - o.y; o.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'izq' : 'der') : dy > 0 ? 'abajo' : 'arriba' }
// usar una herramienta: Darlan se queda quieto mientras dura la animación y el efecto llega a mitad del golpe
function usa(accion, fn) { if (juego.uso) return; juego.uso = { accion, t: 0, dur: accion === 'riega' ? 1.15 : 0.5, fn, hecho: false } }
// dormir en el modo jugar: se acuesta, la pantalla se oscurece, amanece y se levanta junto a la cama
const SUEÑO = { acostarse: 0.5, negro: 1.4, amanece: 2.2, claro: 3.4, despierta: 4.2 }
function dormir() {
  if (horaEnLinea) { avisa('mensaje', { titulo: 'Mi cama', texto: 'En línea la hora es la misma para todos, así que no puedo dormir para saltarme la noche.' }); return }
  if (!(esNoche() || vivo.h > 0.72)) { avisa('mensaje', { titulo: 'Mi cama', texto: 'Todavía es de día. Mejor duermo cuando oscurezca.' }); return }
  const g = gente[0]; juego.durmiendo = { t: 0, hecho: false }
  Object.assign(g, { duerme: true, alfa: 1, anda: false, corre: false, accion: '', camaX: CAMA.x - 16, camaY: CAMA.y - 2, x: 29.8 * T, y: 18.65 * T })
  marcaCerca(null)
}
function sueña(g, dt) {
  const s = juego.durmiendo; s.t += dt; g.t += dt; g.anda = false
  if (!s.hecho && s.t >= SUEÑO.amanece) { // ya en negro: es la mañana siguiente (si la hora estaba fija en noche, vuelve al ciclo)
    s.hecho = true; vivo.h = 0.27; if (clima.hora === 'noche') ponClima({ hora: 'ciclo' })
  }
  if (s.t >= SUEÑO.despierta) { juego.durmiendo = null; Object.assign(g, { duerme: false, x: 29.8 * T, y: 18.6 * T, dir: 'izq', alfa: 1 }); avisa('mensaje', { titulo: '¡Buenos días!', texto: 'Dormí de maravilla. Ya amaneció en el pueblo.' }) }
}
function juega(dt) {
  const g = gente[0]
  if (juego.durmiendo) { control.accion = false; return sueña(g, dt) }
  g.t += dt; g.accion = ''; g.charla = false; g.alfa = 1
  if (juego.sentado) { // sentado en un banco: se queda quieto (escuchando la música) hasta que te muevas o pulses usar
    const s = juego.sentado; s.t += dt
    Object.assign(g, { accion: 'sienta', pasoT: s.t, anda: false, corre: false, x: s.x, y: s.y, dir: s.dir })
    juego.energia = Math.min(1, juego.energia + 0.3 * dt)
    const quiere = (!control.quieto && Math.hypot(control.x, control.y) > 0.5) || control.accion
    control.accion = false
    if (quiere && s.t > 0.5) { juego.sentado = null; g.x = s.sale[0]; g.y = s.sale[1]; g.accion = ''; g.dir = 'abajo' }
    return
  }
  if (juego.uso) { const u = juego.uso; u.t += dt; g.accion = u.accion; g.pasoT = u.t; if (!u.hecho && u.t >= u.dur * 0.55) { u.hecho = true; u.fn?.() } if (u.t >= u.dur) juego.uso = null; control.accion = false; return }
  const parado = control.quieto || juego.cambio || g.desmayado
  let ix = parado ? 0 : control.x, iy = parado ? 0 : control.y
  const n = Math.hypot(ix, iy); g.anda = n > 0.15
  // correr: Shift en teclado; en pantallas táctiles, con el joystick empujado hasta el borde
  // energía: se gasta corriendo y se recupera caminando o quieto. Si se agota, queda «agotado» y solo camina hasta
  // recuperar un 35 % (antes se alternaba correr/caminar cuadro a cuadro y la animación se veía rara)
  if (juego.energia <= 0) juego.agotado = true; else if (juego.energia >= 0.35) juego.agotado = false
  g.corre = g.anda && !juego.agotado && control.corre
  juego.energia = Math.max(0, Math.min(1, juego.energia + (g.corre ? -0.11 : 0.16) * dt))
  if (g.anda) {
    ix /= Math.max(1, n); iy /= Math.max(1, n)
    g.dir = Math.abs(ix) > Math.abs(iy) ? (ix < 0 ? 'izq' : 'der') : iy > 0 ? 'abajo' : 'arriba'
    const v = (g.corre ? 118 : 66) * dt, libre = juego.modo === 'dentro' ? libreDentro : juego.modo === 'bosque' ? libreBosque : libreFuera
    if (libre(g.x + ix * v, g.y)) g.x += ix * v
    if (libre(g.x, g.y + iy * v)) g.y += iy * v
  }
  let cerca = null, ella = null
  if (juego.modo === 'fuera') {
    const [px, py] = puertaGranja(), [nx, ny] = puertaNathaly()
    if (Math.abs(g.x - px) < 10 && g.y < py + 8 && g.y > py - 10 && iy < 0) entra('darlan')
    if (Math.abs(g.x - nx) < 8 && g.y < ny + 8 && g.y > ny - 10 && iy < 0) entra('nathaly')
    for (const c of CASAS) if (!c.granja && !c.id) { const [qx, qy] = puerta(c).map((v) => v * T); if (Math.hypot(g.x - qx, g.y - qy - 6) < 16) cerca = { id: 'cerrada', titulo: 'Casa de un vecino', texto: 'Está cerrada. La que tiene la puerta abierta es la mía, en la granja.' } }
    if (Math.hypot(g.x - nx, g.y - ny - 6) < 16) cerca = { id: 'puerta', titulo: 'Casa de Nathaly', texto: ellaEnCasa() ? 'Hay luz adentro. Sube a la puerta para entrar.' : 'Sube a la puerta para entrar.' }
    for (const a of animales) if (a.tipo === 'kirara' && !a.oculto && Math.hypot(a.x - g.x, a.y - g.y) < 16) cerca = { id: 'kirara', titulo: 'Kirara', a }
    for (const o of gente) if (o !== g && !o.enLinea && o.alfa > 0.5 && Math.hypot(o.x - g.x, o.y - g.y) < 18) cerca = o.especial ? { id: o.id, titulo: o.id === 'nathaly' ? 'Nathaly' : o.id } : { id: 'vecino', titulo: o.nombre || 'Vecino', texto: o.saludo || '¡Hola! Bienvenido al pueblo.', g: o }
    if (!cerca && Math.hypot(g.x - px, g.y - py - 26) < 34) cerca = { id: 'puerta', titulo: 'Mi casa', texto: 'Sube los escalones para entrar.' }
    // frutales y cultivos: se sacuden o se riegan / cosechan con la herramienta elegida
    if (!cerca) for (const o of A.frutales) if (Math.hypot(o.x - g.x, (o.y - g.y) * 1.4) < 24) { const F = FRUTALES[o.f]; cerca = { id: 'frutal', titulo: F.nombre, verbo: estAhora() === F.fruta && !(o.cosechado > 0) ? 'Sacudir' : 'Golpear', o } }
    if (!cerca && estAhora() < 3) {
      const h = HERRAMIENTAS[inv.sel], [fx, fy] = frente(g), c = cultivoCerca(fx, fy, 18)
      if (c && (h.k === 'regadera' || (h.k === 'hoz' && cosechable(c)))) cerca = { id: 'cultivo', titulo: ITEMS[cultivoDe(c)]?.nombre || 'Cultivo', verbo: h.k === 'regadera' ? 'Regar' : 'Cosechar', c }
    }
    const nn = nathaly(); if (nn && nn.alfa > 0.5) ella = nn
    // al final del camino, hacia el oeste, empieza el bosque
    const enCamino = Math.abs(g.y - CAMINO_Y * T) < 2.4 * T
    if (enCamino && g.x < 2 * T && ix < 0) entraBosque()
    if (!cerca && enCamino && g.x < 30 * T) cerca = { id: 'puerta', titulo: 'Camino al bosque', texto: 'Sigue al oeste para entrar al bosque. ¡Cuidado con los slimes!' }
  } else if (juego.modo === 'bosque' && bosque) {
    if (g.x > bosque.MW - 8 && ix > 0) { saleBosque(); return }
    // zonas dentro del bosque (para las tarjetas de título): entra cerca del estanque y sale un poco más lejos, así no parpadea en el borde
    const enManantial = bosque.santuario(g.x, g.y, juego.zona === 'manantial' ? 1.2 : 0.95)
    if (enManantial !== (juego.zona === 'manantial')) { juego.zona = enManantial ? 'manantial' : 'bosque'; avisa('zona', juego.zona) }
    if (g.x > bosque.MW - 6 * T) cerca = { id: 'puerta', titulo: 'Camino al pueblo', texto: 'Sigue al este para volver al pueblo.' }
    if (Math.hypot(g.x - bosque.altar.x, g.y - bosque.altar.y - 18) < 26) cerca = { id: 'cerrada', titulo: 'Altar antiguo', verbo: 'Mirar', texto: 'Una piedra con una nota musical grabada. Brilla un poco… como si esperara una melodía.' }
    if (bosque.orillaFuente(g.x, g.y) < 1.5 && bosque.santuario(g.x, g.y)) cerca = { id: 'cerrada', titulo: 'Manantial de las hadas', verbo: 'Mirar', texto: 'El agua brilla desde el fondo y unas lucecitas con alas giran sobre el estanque. Quédate junto a la orilla para recuperar corazones.' }
    if (bosque.banco && Math.hypot(g.x - bosque.banco.x, g.y - bosque.banco.y) < 22) cerca = { id: 'banco', titulo: 'Banco del manantial', verbo: 'Sentarse', texto: 'Siéntate a escuchar el agua y la música de las hadas.' }
    if (Math.hypot(g.x - bosque.cripta.x, g.y - bosque.cripta.y - 18) < 30) cerca = { id: 'cerrada', titulo: 'Escalera antigua', verbo: 'Mirar', texto: 'Unos escalones de piedra bajan a la oscuridad. Sale un aire frío… mejor no bajar todavía.' }
    if (Math.hypot(g.x - bosque.portal.x, g.y - bosque.portal.y - 4) < 34) cerca = { id: 'cerrada', titulo: 'Portal de raíces', verbo: 'Mirar', texto: 'Las raíces están cerradas. Quizá algún día se abran hacia otra parte del bosque.' }
  } else if (casa) {
    if (g.y > (casa.AL - 1) * T - 2) { sale(); return }
    let dm = 1.5 * T
    for (const p of casa.puntos) { const d = Math.hypot(g.x - p.x * T, g.y - p.y * T); if (d < dm) { dm = d; cerca = p } }
    cerca = mueveMascotas(dt, g) || cerca
    if (casa.ella) {
      const e = casa.ella, n = nathaly(), enCasa = ['entrando', 'dentro'].includes(n.est), SITIO = [4 * T, 7.7 * T], ent = [casa.entrada.x, casa.entrada.y - 8]
      e.t += dt; e.pasoT += dt; if (e.emote) e.emote.t -= dt; e.anda = false
      const camina = (p) => { const dx = p[0] - e.x, dy = p[1] - e.y, d = Math.hypot(dx, dy); if (d < 1.5) return true; e.x += (dx / d) * Math.min(d, 28 * dt); e.y += (dy / d) * Math.min(d, 28 * dt); e.anda = true; e.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'izq' : 'der') : dy > 0 ? 'abajo' : 'arriba'; return false }
      if (e.est === 'fuera' && enCasa) { e.est = 'llega'; e.x = ent[0]; e.y = ent[1]; e.alfa = 0; e.k = 0 } // llega a casa: aparece en la puerta
      if (e.est === 'llega') { e.alfa = Math.min(1, e.alfa + dt * 2.5); const r = [[4.5 * T, 10.6 * T], [4.4 * T, 8.5 * T], SITIO]; if (camina(r[e.k]) && ++e.k >= r.length) e.est = 'sentada' } // rodea la mesita entre el sillón y la mesa
      else if (e.est === 'sentada') { if (!enCasa && !n.conversa) { e.est = 'se_va'; e.k = 0 } else if (Math.hypot(g.x - e.x, g.y - e.y) < 48 || n.conversa) mira(e, g.x, g.y); else e.dir = 'abajo' }
      else if (e.est === 'se_va') { const r = [[4.4 * T, 8.5 * T], [4.5 * T, 10.6 * T], ent]; if (e.k < r.length) { if (camina(r[e.k])) e.k++ } else { e.dir = 'abajo'; e.alfa = Math.max(0, e.alfa - dt * 2.5); if (!e.alfa) e.est = 'fuera' } }
      if (e.est !== 'fuera') { ella = e; if (e.est === 'sentada' && Math.hypot(g.x - e.x, g.y - e.y) < 26) cerca = { id: 'nathaly', titulo: 'Nathaly' } }
    }
  }
  marcaCerca(cerca)
  // al acercarse a Nathaly, los dos se saludan con una carita feliz
  if (ella) {
    const d = Math.hypot(ella.x - g.x, ella.y - g.y)
    if (d < 30 && !juego.cercaDeElla && juego.t > (juego.emoteCD || 0)) { juego.emoteCD = juego.t + 10; emociona(ella, 'feliz', true); setTimeout(() => emociona(gente[0], 'feliz', true), 450) }
    juego.cercaDeElla = d < 30
  }
  if (control.accion) {
    control.accion = false
    const h = HERRAMIENTAS[inv.sel]
    if (cercaDe?.id === 'banco' && bosque?.banco) { // sentarse en el banco del manantial
      const b = bosque.banco; juego.sentado = { x: b.x, y: b.y, dir: b.dir, sale: [g.x, g.y], t: 0 }; marcaCerca(null)
      if (!juego.vioBanco) { juego.vioBanco = true; avisa('mensaje', { titulo: 'Sentado junto al manantial', texto: 'Quédate escuchando todo lo que quieras. Muévete o pulsa usar para levantarte.' }) }
      return
    }
    // en el bosque la herramienta sirve de arma (el hacha pega más fuerte)
    // (con la regadera solo se riega: no es un arma)
    if (juego.modo === 'bosque' && !(cercaDe && cercaDe.id !== 'puerta')) { if (h.k === 'regadera') { usa('riega', null); return } usa(h.k === 'hacha' ? 'hacha' : 'hoz', () => { const f = h.k === 'hacha' ? 2 : 1; efecto('zas', f === 2 ? 1 : 0.5); golpeaBosque(bosque, g, f); if (!juego.anfitrionB) mandaEv({ k: 'golpe', x: Math.round(g.x), y: Math.round(g.y), dir: g.dir, f }) }); return }
    if (cercaDe?.id === 'frutal') { const o = cercaDe.o; mira(g, o.x, o.y); usa('hacha', () => sacude(o)); return }
    if (cercaDe?.id === 'cultivo') { mira(g, cercaDe.c.x, cercaDe.c.y); usa(h.accion, h.k === 'hoz' ? () => corta(g) : null); return }
    if (!cercaDe && juego.modo === 'fuera') { // sin nada delante: se usa la herramienta igual (el hacha mece el árbol que tenga enfrente)
      const [fx, fy] = frente(g, 12); let arbol = null
      if (h.k === 'hacha') for (const o of objetos) if (o.tipo === 'arbol' && Math.hypot(o.x - fx, (o.y - fy) * 1.4) < 16) arbol = o
      usa(h.accion, h.k === 'hacha' ? () => arbol && sacude(arbol) : h.k === 'hoz' ? () => corta(g) : null); return
    }
    if (cercaDe?.id === 'cama') { dormir(); return }
    if (cercaDe?.id === 'kirara') { cercaDe.a.emote = { c: [7, 13], t: 1.6 }; cercaDe.a.vx = cercaDe.a.vy = 0; cercaDe.a.espera = 2.5; mira(g, cercaDe.a.x, cercaDe.a.y) }
    if (cercaDe && !['puerta'].includes(cercaDe.id)) avisa('abrir', cercaDe)
  }
}
async function jugar(si) {
  // si se pulsa «Modo jugar» antes de que la granja termine de cargar, se espera a que esté lista en vez de romper
  if (!gente.length) await new Promise((ok) => addEventListener('granja:lista', ok, { once: true }))
  const g = gente[0]
  juego.durmiendo = null; g.duerme = false; g.aCasa = null; g.casaEst = null; juego.vida = 10; juego.sentado = null; juego.escena = 'pueblo'; juego.escenaI = 0; juego.escenaT = 0; juego.vuelta = null; g.ruta = null; juego.invul = 0; g.empuje = null; g.desmayado = false
  if (si) {
    await interior('darlan')
    const [px, py] = puertaGranja()
    juego.modo = 'fuera'; juego.enCasa = false; casa = null; g.x = px; g.y = py + 34; g.dir = 'abajo'; g.alfa = 1; g.accion = ''; g.prisa = false; g.sale = false
  } else {
    const [px, py] = puertaGranja()
    juego.modo = 'fondo'; juego.zoom = juego.zoomV = 0; g.paso = 0; g.pasoT = 0; g.x = px; g.y = py + 6; g.alfa = 1; g.corre = false
    marcaCerca(null)
    if (esNoche()) { await interior('darlan'); entraFondo(true); return } // de noche vuelve directo a la vista de adentro, ya dormido
  }
  ajustar(); juego.camx = g.x; juego.camy = g.y
}
// ============ emociones: globitos sobre la cabeza de Darlan y Nathaly ============
// caras de la hoja de emojis (columna, fila) según la expresión del retrato
const EMOJIS = {
  feliz: [[3, 7], [0, 7], [5, 7], [6, 9]], risa: [[5, 9], [0, 9], [5, 8], [7, 8]], sorpresa: [[3, 12]], molesta: [[3, 10]],
  serio: [[2, 12]], timida: [[8, 8], [3, 7]],
}
function emociona(o, cara) {
  if (!o) return
  const lista = EMOJIS[cara]; if (!lista) return
  const L = lista
  o.emote = { c: L[Math.floor(Math.random() * L.length)], t: 2.2 }
}
// el cuadro de conversación avisa cada línea: el que habla muestra su emoción
addEventListener('dialogo:linea', (e) => {
  const { quien, cara } = e.detail
  const o = quien === 'darlan' ? gente[0] : quien?.startsWith('v:') ? gente.find((g) => g.id === quien) : juego.modo === 'dentro' && casa?.ella ? casa.ella : nathaly()
  emociona(o, cara)
})
const elige = (i) => { if (i >= 0 && i < HERRAMIENTAS.length && inv.sel !== i) { inv.sel = i; avisa('inv', inv) } }
// ============ vecinos creados por los visitantes de la página (ver creador.js y vecinos.js) ============
// llegan como capas del pack ya validadas; pasean entre la calle principal y la plaza, saludan y de noche se van a casa
const PUERTAS_V = [[[66.06, 25], [66.06, 22.3]], [[75.25, 25], [75.25, 22.7]], [[79.7, 25.2], [79.7, 22.2]], [[88.75, 25.2], [88.75, 22.2]]]
const azar = (a, b) => a + Math.random() * (b - a)
function paseoVisitante() {
  const x1 = azar(30, 104), x2 = azar(30, 104), px = PLAZA[0] + azar(-2.5, 2.5)
  return [{ ir: P(x1, 25.1) }, { espera: azar(2, 5), dir: 'abajo' }, { ir: P(px, 25.2) }, { ir: P(px, azar(26.6, 28)) }, { espera: azar(3, 6), dir: 'abajo' },
    { ir: P(px, 25.2) }, { ir: P(x2, 25.1) }, { espera: azar(2, 4) }]
}
const visitantes = new Map(), turnos = new Map() // turno: si llega otro cambio o un borrado mientras se arma el sprite, el armado viejo se descarta
async function agregaVecino(id, capas, { nombre, frase, mio } = {}) {
  if (!gente.length) await new Promise((ok) => addEventListener('granja:lista', ok, { once: true }))
  const turno = (turnos.get(id) || 0) + 1; turnos.set(id, turno)
  const p = { ...capas, usa: ['quieto', 'anda'] }
  const anims = await arma(p)
  if (turnos.get(id) !== turno) return null
  quitaVecino(id, false)
  const x = azar(34, 100), casa = PUERTAS_V[Math.floor(Math.random() * PUERTAS_V.length)]
  const g = { ...p, id: 'v:' + id, visitante: true, mio: !!mio, nombre, saludo: frase || '¡Hola! Acabo de mudarme al pueblo.', en: [x, 25.1], casa: [[x, 25.1], ...casa],
    x: x * T, y: 25.1 * T, dir: 'abajo', anda: false, t: Math.random() * 3, alfa: 0, entra: 0, accion: '', paso: 0, pasoT: 0, vel: azar(14, 20), guion: paseoVisitante(), anims }
  gente.push(g); visitantes.set(id, g)
  return g
}
function quitaVecino(id, cancela = true) {
  if (cancela) turnos.set(id, (turnos.get(id) || 0) + 1)
  const g = visitantes.get(id); if (!g) return
  visitantes.delete(id); const i = gente.indexOf(g); if (i > 0) gente.splice(i, 1)
}
// ============ modo online: los otros visitantes en línea (ver online.js) ============
// Cada jugador remoto se dibuja como su vecino (o como Darlan si es el dueño del pueblo) y se desliza hacia la última
// posición que llegó por el websocket. Solo se ve si está en la misma zona que tú (afuera o dentro de la misma casa).
const remotos = new Map(), turnosR = new Map()
let animsDarlan = null // las animaciones originales de Darlan, mientras juegas en línea con tu vecino
const listaGranja = () => (gente.length ? Promise.resolve() : new Promise((ok) => addEventListener('granja:lista', ok, { once: true })))
// el pack solo trae todas las variantes para estar quieto y caminar; correr y las herramientas se arman con el molde de cada
// animación (adaptaCapas). Si alguna no se puede armar, en esa se les ve caminando o quietos.
const usaTodo = () => ['quieto', 'anda', 'corre', 'riega', 'azada', 'hoz', 'hacha', 'pesca', 'sienta']
// En dos tiempos, para que el personaje aparezca al instante: primero quieto y caminando (el pack los trae listos), y
// enseguida, en segundo plano, correr, herramientas y sentarse (que hay que recolorear) se suman al mismo objeto.
// Se guarda por aspecto: si ya se empezó a armar (p. ej. al pulsar «En línea»), se reutiliza.
const armados = new Map(), ORDEN_EXTRA = ['corre', 'hoz', 'hacha', 'riega', 'azada', 'pesca', 'sienta']
function armaVecino(capas) {
  const k = JSON.stringify(capas)
  if (!armados.has(k)) {
    const base = arma({ ...capas, usa: ['quieto', 'anda'] })
    // una por una y en orden de uso (correr primero): cada una se ve apenas está lista, sin esperar a las demás
    const todo = base.then(async (b) => {
      for (const an of ORDEN_EXTRA) { if (b[an]) continue; try { Object.assign(b, await arma({ ...capas, usa: [an] })) } catch (e) { console.warn('No se armó la animación', an, e) } }
      return b
    })
    armados.set(k, { base, todo })
  }
  return armados.get(k)
}
const precarga = (capas) => { if (capas) listaGranja().then(() => armaVecino(capas)) }
async function ponRemoto(id, { capas, dueno, nombre, z, x, y, d }) {
  await listaGranja()
  const turno = (turnosR.get(id) || 0) + 1; turnosR.set(id, turno)
  const anims = dueno ? animsDarlan || gente[0].anims : await armaVecino(capas).base
  if (turnosR.get(id) !== turno) return
  const r = { id: 'r:' + id, remoto: true, nombre, dueno: !!dueno, anims, z: z || 'fuera', x: x || 0, y: y || 0, tx: x || 0, ty: y || 0, dir: d || 'abajo', anda: false, corre: false, accion: '', t: Math.random() * 3, pasoT: 0, alfa: 0, entra: 0, paso: 0 }
  remotos.set(id, r)
  const v = visitantes.get(id); if (v) v.enLinea = true // su versión «vecino que pasea» se esconde mientras juega
}
// Predicción de movimiento (dead reckoning): con las dos últimas posiciones recibidas se calcula hacia dónde y qué tan rápido
// camina cada jugador; entre un mensaje y el siguiente se le sigue moviendo así (como máximo 0,25 s), en vez de dejarlo
// esperando. Con red lenta se ve fluido; el mensaje siguiente corrige cualquier diferencia.
const PREDICE_MAX = 0.25, VEL_MAX = 130
function mueveRemoto(id, { z, x, y, d, a, c, ac }) {
  const r = remotos.get(id); if (!r) return
  const ahora = performance.now(), dtm = (ahora - (r.tRec || 0)) / 1000
  if (r.z !== z) { r.x = x; r.y = y; r.alfa = 0; r.entra = 0; r.vx = r.vy = 0 } // cambió de zona: aparece directo en la puerta
  else if (a && r.rx != null && dtm > 0.03 && dtm < 0.6) {
    let vx = (x - r.rx) / dtm, vy = (y - r.ry) / dtm; const v = Math.hypot(vx, vy)
    if (v > VEL_MAX) { vx *= VEL_MAX / v; vy *= VEL_MAX / v }
    r.vx = vx; r.vy = vy
  } else r.vx = r.vy = 0
  r.rx = x; r.ry = y; r.tRec = ahora; r.pred = 0
  Object.assign(r, { z, tx: x, ty: y, dir: d, anda: a, corre: c, accion: ac || '' })
  if (ac) r.pasoT = 0
}
function quitaRemoto(id) {
  turnosR.set(id, (turnosR.get(id) || 0) + 1); remotos.delete(id)
  const v = visitantes.get(id); if (v) v.enLinea = false
}
function emoRemoto(id, c) { const r = id === null ? gente[0] : remotos.get(id); if (r) r.emote = { c, t: 2.2 } }
function actualizaRemotos(dt) {
  for (const r of remotos.values()) {
    r.t += dt; r.pasoT += dt
    if (r.entra != null) { r.alfa = Math.min(1, (r.entra += dt) / 0.5); if (r.alfa >= 1) r.entra = null }
    if (r.emote && (r.emote.t -= dt) <= 0) r.emote = null
    if (r.invul > 0) r.invul -= dt // recibió un golpe: parpadea como tú
    // sigue su trayectoria mientras llega el próximo mensaje (afuera no atraviesa paredes ni árboles)
    if (r.anda && (r.vx || r.vy) && r.pred < PREDICE_MAX) {
      const k = Math.min(dt, PREDICE_MAX - r.pred), nx = r.tx + r.vx * k, ny = r.ty + r.vy * k
      if (r.z === 'fuera' ? libreFuera(nx, ny) : r.z === 'bosque' ? !bosque || libreBosque(nx, ny) : true) { r.tx = nx; r.ty = ny }
      r.pred += k
    }
    const dx = r.tx - r.x, dy = r.ty - r.y, dist = Math.hypot(dx, dy)
    if (dist > 90) { r.x = r.tx; r.y = r.ty } // salto grande (pestaña dormida, red lenta): se pone en su sitio
    else if (dist > 0.3) { const k = Math.min(1, dt * 12); r.x += dx * k; r.y += dy * k }
    else { r.x = r.tx; r.y = r.ty }
  }
}
// en qué zona estoy yo, y mi estado para mandarlo a los demás
const miZona = () => (juego.modo === 'dentro' && casa ? casa.id : juego.modo === 'fuera' ? 'fuera' : juego.modo === 'bosque' ? 'bosque' : null)
function miEstado() {
  const g = gente[0], z = miZona(); if (!g || !z) return null
  return { z, x: Math.round(g.x * 10) / 10, y: Math.round(g.y * 10) / 10, d: g.dir, a: !!g.anda, c: !!g.corre, ac: g.accion || '' }
}
// tu aspecto en línea: tu vecino (o Darlan si no hay capas)
async function ponYo(capas) {
  await listaGranja()
  const g = gente[0]
  if (!capas) { if (animsDarlan) { g.anims = animsDarlan; animsDarlan = null } return }
  const anims = await armaVecino(capas).base
  animsDarlan ||= g.anims; g.anims = anims
  const v = visitantes.get('mio'); if (v) v.enLinea = true
}
function quitaYo() { const v = visitantes.get('mio'); if (v) v.enLinea = false; return ponYo(null) }
// de coordenadas del mundo a píxeles de la pantalla (para los nombres y los globos de texto, que van en HTML)
function aPantalla(x, y) {
  const W = cv.width, H = cv.height, cx = Math.round(juego.camx - W / 2), cy = Math.round(juego.camy - H / 2), r = cv.getBoundingClientRect()
  return [r.left + ((x - cx) * r.width) / W, r.top + ((y - cy) * r.height) / H, r.width / W]
}
const online = { conectaRed, recibeEv, precarga, horaCompartida, ponRemoto, mueveRemoto, quitaRemoto, emoRemoto, miZona, miEstado, ponYo, quitaYo, aPantalla, get remotos() { return remotos } }

window.__granja = { conectaRed, recibeEv, online, agregaVecino, quitaVecino, control, jugar, entra, entraBosque, get bosque() { return bosque }, zoom, juego, clima, vivo, ponClima, hora, esNoche, inv, elige, icono, HERRAMIENTAS, ITEMS, get yo() { return gente[0] }, get gente() { return gente }, get animales() { return animales }, get objetos() { return objetos }, get cultivos() { return cultivos }, get caidas() { return A.caidas }, get vista() { return { w: cv.width, h: cv.height } } }

function actualizar(dt) {
  juego.t += dt
  if (juego.zoomV !== juego.zoom) { const d = juego.zoom - juego.zoomV; juego.zoomV = Math.abs(d) < 0.01 ? juego.zoom : juego.zoomV + d * Math.min(1, dt * 8); ajustar() } // acercamiento suave
  if (juego.cambio) { const c = juego.cambio; c.t += dt; if (c.t > 0.25 && !c.hecho) { c.hecho = true; c.fn() } if (c.t > 0.5) juego.cambio = null }
  juego.fundido = juego.cambio ? 1 - Math.abs(juego.cambio.t - 0.25) / 0.25 : 0
  if (juego.durmiendo) { const s = juego.durmiendo.t; juego.fundido = s < SUEÑO.acostarse ? 0 : s < SUEÑO.negro ? (s - SUEÑO.acostarse) / (SUEÑO.negro - SUEÑO.acostarse) : s < SUEÑO.amanece ? 1 : Math.max(0, 1 - (s - SUEÑO.amanece) / (SUEÑO.claro - SUEÑO.amanece)) }
  actualizaRemotos(dt)
  for (const g of gente) { if (g.entra != null) { g.alfa = Math.min(1, (g.entra += dt) / 0.8); if (g.alfa >= 1) g.entra = null } if (g.emote && (g.emote.t -= dt) <= 0) g.emote = null; if (g === gente[0] && juego.modo === 'fondo') rutinaYo(g, dt); else if (g !== gente[0]) { if (!(g.casa && hogar(g, dt))) mueve(g, dt) } }
  if (juego.modo !== 'fondo') juega(dt)
  juego.invul = Math.max(0, (juego.invul || 0) - dt)
  if (juego.modo === 'bosque' && bosque) {
    const g = gente[0], otros = otrosEnBosque(), ids = otros.map((o) => o.id)
    // en línea, uno solo simula a los enemigos (el de id menor entre los que están en el bosque) y los demás copian su «foto»
    juego.esperaFoto = !!red?.yo && ids.length > 0 && [red.yo, ...ids].some((x) => x < red.yo) // hay otro con id menor: él manda
    juego.anfitrionB = !juego.esperaFoto || juego.t - (juego.ultFoto ?? -1e9) > 1.5 // si su foto no llega (servidor viejo, corte), simulas tú
    const r = mueveBosque(bosque, dt, g, juego.invul > 0 || !!juego.cambio || g.desmayado, { otros, espejo: !juego.anfitrionB, alRecoger: (id) => { if (!juego.anfitrionB) { (bosque.recogidos ??= new Set()).add(id); mandaEv({ k: 'corazon', id }) } } })
    if (juego.anfitrionB && ids.length && (juego.fotoT = (juego.fotoT || 0) + dt) > 0.1) { juego.fotoT = 0; mandaEv(fotoBosque(bosque, [g, ...otros])) }
    if (r.dano) {
      juego.vida = Math.max(0, juego.vida - r.dano); juego.invul = 1.1; mandaEv({ k: 'dano', f: juego.vida <= 0 ? 1 : 0 }) // los demás te ven parpadear
      efecto(juego.vida <= 0 ? 'desmayo' : 'dolor')
      const ang = Math.atan2(g.y - r.empuje.y, g.x - r.empuje.x); g.empuje = { vx: Math.cos(ang) * 150, vy: Math.sin(ang) * 150, t: 0.16 }
      if (juego.vida <= 0) { g.desmayado = true; juego.uso = null; setTimeout(() => saleBosque(true), 500) }
    }
    if (r.manantial && juego.vida < 10) { efecto('manantial'); mandaEv({ k: 'cura' }); juego.vida = Math.min(10, juego.vida + r.manantial); if (!juego.vioManantial) { juego.vioManantial = true; avisa('mensaje', { titulo: 'Manantial de las hadas', texto: 'Las hadas te curan mientras descansas junto al agua. Aquí los enemigos no se acercan.' }) } }
    if (r.cura && juego.vida < 10) { efecto('cura'); mandaEv({ k: 'cura' }); juego.vida = Math.min(10, juego.vida + r.cura); avisa('mensaje', { titulo: '¡Un corazón!', texto: 'Recuperas un poco de vida.' }) }
    if (g.empuje) { const e = g.empuje; e.t -= dt; if (libreBosque(g.x + e.vx * dt, g.y)) g.x += e.vx * dt; if (libreBosque(g.x, g.y + e.vy * dt)) g.y += e.vy * dt; if (e.t <= 0) g.empuje = null }
  } else if (enEscenaBosque()) mueveBosque(bosque, dt, LEJOS, true) // corte del fondo: el bosque sigue vivo (hadas, mariposas, enemigos paseando)
  const duermen = esNoche()
  for (const a of animales) {
    a.espera -= dt; a.f += dt * 6; if (a.emote && (a.emote.t -= dt) <= 0) a.emote = null
    if (a.tipo === 'kirara') a.oculto = ellaEnCasa() // de noche Kirara está en casa con Nathaly
    else if (a.temporada) a.oculto = !a.temporada.includes(Math.round(vivo.est))
    a.alfa = Math.max(0, Math.min(1, (a.alfa ?? (a.oculto ? 0 : 1)) + (a.oculto ? -dt : dt) * 1.2)) // aparecen y se van con un fundido, nunca de golpe
    a.duerme = duermen && a.tipo !== 'gato' && !BESTIARIO[a.tipo].nada // de noche se quedan quietos (el gato no: es nocturno; los patos siguen flotando)
    if (a.duerme) { a.vx = a.vy = 0; a.espera = 0.5 + Math.random() * 2; continue }
    if (a.espera <= 0) {
      if (a.vx || a.vy) { a.vx = a.vy = 0; a.espera = 2 + Math.random() * 4 } else { const ang = Math.random() * 6.283; a.vx = Math.cos(ang) * a.v; a.vy = Math.sin(ang) * a.v * 0.5; a.espera = 1.2 + Math.random() * 2.5 }
    }
    if (a.vx) a.volteo = a.vx > 0
    const z = a.zona, nx = a.x + a.vx * dt, ny = a.y + a.vy * dt
    const ok = (x, y) => x > (z.x + 0.8) * T && x < (z.x + z.w - 0.8) * T && y > (z.y + 1) * T && y < (z.y + z.h - 0.4) * T && (BESTIARIO[a.tipo].nada ? esAgua(Math.round(x / T), Math.round(y / T)) && esAgua(Math.round(x / T) + 1, Math.round(y / T)) : !enSolido(x, y) || enSolido(a.x, a.y)) // en tierra no se meten en casas, cercas ni carritos (si ya están dentro, pueden salir)
    if (ok(nx, a.y)) a.x = nx; else a.vx = -a.vx
    if (ok(a.x, ny)) a.y = ny; else a.vy = -a.vy
  }
  for (const b of A.bicis || []) {
    b.alfa ??= 1; b.est ??= 'fuera'
    const hacia = (p) => { const [tx, ty] = p.map((v) => v * T), dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy); if (d < 2) return true; b.anda = true; b.x += (dx / d) * Math.min(d, b.vel * dt); b.y += (dy / d) * Math.min(d, b.vel * dt); b.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'izq' : 'der') : dy > 0 ? 'abajo' : 'arriba'; return false }
    if (b.est === 'fuera' && quiereCasa()) { b.est = 'yendo'; b.k = 0 }
    if (b.est !== 'fuera') {
      b.anda = false
      if (b.est === 'yendo') { if (!quiereCasa()) { b.est = 'volviendo'; b.k = 0 } else if (hacia(b.casa[b.k]) && ++b.k >= b.casa.length) b.est = 'entrando' }
      else if (b.est === 'entrando') { b.dir = 'arriba'; b.alfa = Math.max(0, b.alfa - dt * 2); if (!b.alfa) b.est = 'dentro' }
      else if (b.est === 'dentro') { if (!quiereCasa()) b.est = 'saliendo' }
      else if (b.est === 'saliendo') { b.dir = 'abajo'; b.alfa = Math.min(1, b.alfa + dt * 2); if (b.alfa >= 1) { b.est = 'volviendo'; b.k = b.casa.length - 2 } }
      else if (b.est === 'volviendo') { if (quiereCasa()) { b.est = 'yendo'; b.k = 0 } else if (b.k < 0 || hacia(b.casa[b.k])) { if (--b.k < -1) { b.est = 'fuera'; b.espera = 1 } } }
      continue
    }
    if ((b.espera -= dt) > 0) { b.anda = false; continue }
    const [tx, ty] = b.ruta[b.i].map((v) => v * T), dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy)
    if (d < 2) { b.i = (b.i + 1) % b.ruta.length; b.espera = 2 + Math.random() * 4; continue }
    b.anda = true; b.x += (dx / d) * Math.min(d, b.vel * dt); b.y += (dy / d) * Math.min(d, b.vel * dt); b.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'izq' : 'der') : dy > 0 ? 'abajo' : 'arriba'
  }
  // al regar, la tierra bajo la planta queda mojada un rato
  for (const yo of [gente[0], ...[...remotos.values()].filter((r) => r.z === 'fuera')]) if (yo.accion === 'riega') { let m = null, dm = 22; for (const c of cultivos) { const d = Math.hypot(c.x - (yo.x + (yo.dir === 'izq' ? -14 : yo.dir === 'der' ? 14 : 0)), c.y - yo.y); if (d < dm) { dm = d; m = c } } if (m) m.moja = 45 } // también lo que riegan los demás jugadores
  { const k = gente.filter((g) => g.grupo === 'cuerda'); A.cuerdaJunta = k.length > 0 && k.every((g) => (g.est ?? 'fuera') === 'fuera' && !g.anda && Math.hypot(g.x - g.en[0] * T, g.y - g.en[1] * T) < 3) }
  for (const c of cultivos) { if (c.moja > 0) c.moja -= dt; if (c.rebrote > 0) c.rebrote -= dt }
  for (const o of objetos) if (o.golpe > 0) o.golpe = Math.max(0, o.golpe - dt * 2.4)
  for (const o of A.frutales) if (o.cosechado > 0) o.cosechado -= dt
  mueveCaidas(dt)
  // orugas y caracoles: van y vuelven despacio cerca de donde nacieron
  for (const b of A.bichitos) { b.f += dt; b.x += b.dir * b.vel * dt * (Math.sin(b.f * 3) > -0.3 ? 1 : 0); if (Math.abs(b.x - b.x0) > 18) b.dir = Math.sign(b.x0 - b.x) }
  for (const l of luciernagas) { l.f += dt; l.x += Math.sin(l.f * 0.7) * l.v * dt; l.y += Math.cos(l.f * 0.5) * l.v * dt }
  for (const m of mariposas) { m.f += dt; m.x += Math.cos(m.f * 0.7) * 12 * dt + 5 * dt; m.y += Math.sin(m.f * 1.3) * 8 * dt; if (m.x > MW) m.x = 0 }
  // cámara: sigue al granjero (corrida a la derecha en pantallas anchas para no quedar bajo el panel)
  const granjero = gente[0], W = cv.width, H = cv.height, jugando = juego.modo !== 'fondo'
  let tx = granjero.x - (innerWidth > 900 && !jugando ? W * 0.16 : 0), ty = granjero.y - 10
  if (Q.get('cam') && !jugando) [tx, ty] = Q.get('cam').split(',').map(Number)
  // sentado en el banco del manantial: la cámara se desliza despacio a un plano del estanque, con el personaje a un lado;
  // «plano» sube y baja suave, así el viaje de ida y el regreso al levantarse son igual de lentos
  const enPlano = (juego.sentado && juego.modo === 'bosque' || juego.escena === 'manantial' && enEscenaBosque()) && bosque?.fuente
  juego.plano = Math.max(0, Math.min(1, (juego.plano ?? 0) + (enPlano ? dt / 0.2 : -dt / 2.4)))
  if (enPlano) { const f = bosque.fuente, sx = (juego.sentado ?? bosque.banco).x; tx = jugando || innerWidth <= 900 ? f.x + (sx - f.x) * 0.3 : (sx - 8 + f.x + f.rx) / 2 - W * 0.28; ty = f.y - 6 } // en el fondo ancho: banco y estanque a la derecha del panel
  const k = Math.min(1, dt * ((jugando ? 6 : 1.4) - (jugando ? 4.9 : 0.5) * juego.plano))
  juego.camx += (tx - juego.camx) * k; juego.camy += (ty - juego.camy) * k
  const [mw, mh] = adentro() ? [casa.AN * T, casa.AL * T] : (juego.modo === 'bosque' || enEscenaBosque()) && bosque ? [bosque.MW, bosque.MH] : [MW, MH]
  // en el fondo, dentro de la casa, la cámara puede pasar del borde izquierdo (margen oscuro) para que Darlan no quede bajo el panel
  const margen = juego.modo === 'fondo' && (juego.enCasa || enEscenaBosque()) && innerWidth > 900 ? W * 0.5 : 0
  juego.camx = mw + margen <= W ? (mw - margen) / 2 : Math.min(Math.max(juego.camx, W / 2 - margen), mw - W / 2); juego.camy = mh <= H ? mh / 2 : Math.min(Math.max(juego.camy, H / 2), mh - H / 2)
}

// ============ dibujo ============
const sombra = (x, y, rx, a = 0.22) => { ctx.fillStyle = `rgba(20,30,20,${a})`; ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), rx, rx * 0.4, 0, 0, 7); ctx.fill() }
// «Zzz» que suben desde la cabeza al dormir: tres zetas de píxeles (blancas con borde oscuro) que crecen y se desvanecen
function zetas(x, y, t) {
  if (calmo) return
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.4 + i / 3) % 1, s = 3 + Math.round(u * 2), zx = Math.round(x + u * 9 + Math.sin(u * 6 + i) * 1.5), zy = Math.round(y - u * 15)
    const px = [];  for (let k = 0; k < s; k++) px.push([k, 0], [k, s - 1]); for (let k = 1; k < s - 1; k++) px.push([s - 1 - k, k])
    ctx.globalAlpha = Math.min(1, (1 - u) * 2.5, u * 6)
    ctx.fillStyle = '#24121a'; for (const [a, b] of px) ctx.fillRect(zx + a - 1, zy + b - 1, 3, 3)
    ctx.fillStyle = '#ffffff'; for (const [a, b] of px) ctx.fillRect(zx + a, zy + b, 1, 1)
  }
  ctx.globalAlpha = 1
}
function dibujaPersona(g, t) {
  if (g.duerme && g.anims.duerme) { const fr = calmo ? 0 : Math.floor(g.t * ANIMS.duerme.vel) % 2; ctx.globalAlpha = g.alfa; ctx.drawImage(g.anims.duerme.img, fr * 32, 0, 32, 32, Math.round(g.camaX), Math.round(g.camaY), 32, 32); ctx.globalAlpha = 1; zetas(g.camaX + 21, g.camaY + 9, g.t); return }
  const modo = g.accion && g.anims[g.accion] ? g.accion : g.anda ? (g.corre && g.anims.corre ? 'corre' : 'anda') : 'quieto', h = g.anims[modo], a = h.def || ANIMS[modo]
  const di = DIR_I[g.dir], voltea = g.dir === 'izq', paso = Math.floor((g.accion ? g.pasoT : g.t) * a.vel), fr = a.cuadros ? a.cuadros[paso % a.cuadros.length] : paso % a.n, col = di * a.n + fr
  const x = Math.round(g.x), y = Math.round(g.y), alza = modo === 'sienta' ? -6 : 0 // sentado en el sofá: el dibujo sube al cojín (la posición en el piso no cambia, así el sofá no lo tapa)
  ctx.globalAlpha = g.alfa; if (!alza) sombra(x, y, 5, 0.25 * g.alfa)
  ctx.save(); ctx.translate(x, y); if (voltea) ctx.scale(-1, 1)
  ctx.drawImage(h.img, col * 32, 0, 32, 32, -16, -25 + alza, 32, 32)
  if (h.arma) { const c = h.arma.height, o = (c - 32) / 2; ctx.drawImage(h.arma, col * c, 0, c, c, -16 - o, -25 - o, c, c) }
  ctx.restore(); ctx.globalAlpha = 1
  if (!A.I.emojis) return
  if (g.emote) { // emoción puntual (al conversar o al encontrarse Darlan y Nathaly): entra con un saltito y se desvanece al final
    const [ex, ey] = g.emote.c, sube = Math.max(0, 1 - (2.2 - g.emote.t) / 0.18) * 3
    ctx.globalAlpha = Math.min(1, g.emote.t / 0.3); ctx.drawImage(A.I.emojis, ex * 16, ey * 16, 16, 16, x - 8, Math.round(y - 42 + sube), 16, 16); ctx.globalAlpha = 1
  } else if (g.charla) { // globito del pack con un emoji (cambia cada ~1.4 s; entra con un pequeño salto)
    const k = Math.floor((g.pasoT + g.t * 0.37) / 1.4)
    // Darlan y Nathaly: solo caritas felices; los demás vecinos, caritas y signos (sin corazones)
    const L = g.yo || g.id === 'nathaly' ? ALEGRES : REACCIONES, [ex, ey] = L[(k * 7 + Math.round(g.x)) % L.length]
    const sube = Math.max(0, 1 - ((g.pasoT % 1.4) / 0.18)) * 3
    ctx.drawImage(A.I.emojis, ex * 16, ey * 16, 16, 16, x - 8, Math.round(y - 42 + sube), 16, 16)
  }
}
// globos de la hoja de emojis (columna, fila): caras alegres, risas, guiño, brillos, signos (sin corazones)
const REACCIONES = [[0, 7], [1, 7], [3, 7], [5, 7], [8, 7], [5, 8], [7, 8], [0, 9], [5, 9], [2, 12], [3, 12], [7, 13], [8, 13], [4, 8], [6, 9]]
const ALEGRES = [[0, 7], [1, 7], [3, 7], [5, 7], [5, 8], [7, 8], [0, 9], [5, 9], [6, 9], [7, 13], [8, 13]]
function dibujaAnimal(a) {
  const al = a.alfa ?? (a.oculto ? 0 : 1); if (al <= 0) return
  ctx.globalAlpha = al; dibujaAnimal2(a); ctx.globalAlpha = 1
}
function dibujaAnimal2(a) {
  if (a.emote && A.I.emojis) { const [ex, ey] = a.emote.c; ctx.globalAlpha = Math.min(1, a.emote.t / 0.3); ctx.drawImage(A.I.emojis, ex * 16, ey * 16, 16, 16, Math.round(a.x) - 8, Math.round(a.y) - 36, 16, 16); ctx.globalAlpha = a.alfa ?? 1 }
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
  const W = cv.width, H = cv.height, t = juego.t
  const cx = Math.round(juego.camx - W / 2), cy = Math.round(juego.camy - H / 2)
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1
  ctx.fillStyle = '#140a10'; ctx.fillRect(0, 0, W, H)
  ctx.save(); ctx.translate(-cx, -cy)
  ctx.drawImage(casa.fondo, 0, 0)
  const lista = casa.muebles.map((m) => ({ y: m.base, m }))
  for (const a of casa.mascotas) lista.push({ y: a.y, a })
  lista.push({ y: gente[0].y, g: gente[0] })
  if (juego.modo === 'dentro') for (const r of remotos.values()) if (r.z === casa.id) lista.push({ y: r.y, g: r }) // jugadores en línea en esta misma casa
  if (casa.ella && casa.ella.est !== 'fuera') lista.push({ y: casa.ella.y, g: casa.ella })
  lista.sort((a, b) => a.y - b.y)
  for (const o of lista) {
    if (o.m) { const m = o.m, fr = m.anima && !calmo ? m.anima[0] * (Math.floor(t * 6) % 3) : 0; ctx.drawImage(m.img, m.sx + fr, m.sy, m.w, m.h, m.x, m.y, m.w, m.h) }
    else if (o.a) dibujaAnimal(o.a)
    else dibujaPersona(o.g, t)
  }
  if (juego.modo === 'dentro') for (const p of casa.puntos) marca(p.x * T, p.y * T - 30, t + p.x, cercaDe === p)
  ctx.restore()
  // luz cálida de interior; de noche se oscurece y brillan la chimenea, las lámparas y las pantallas
  const amb = ambiente(hora()), noche = suave(0.2, 0.7, amb.oscuro)
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${Math.round(lerp(255, 150, noche))},${Math.round(lerp(242, 132, noche))},${Math.round(lerp(226, 175, noche))})`; ctx.fillRect(0, 0, W, H)
  ctx.globalCompositeOperation = 'lighter'
  const fl = 0.85 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.05
  brillo(casa.fuego[0] * T - cx, casa.fuego[1] * T - cy, 46, 0.32 * fl)
  for (const [lx, ly, c] of casa.luces) brillo(lx * T - cx, ly * T - cy, 30, 0.2 + 0.3 * noche, c)
  for (const [lx, ly] of casa.pantallas) brillo(lx * T - cx, ly * T - cy, 22, 0.08 + 0.25 * noche, '140,200,255')
  if (vivo.rayo > 0) { ctx.fillStyle = `rgba(200,210,255,${0.18 * vivo.rayo})`; ctx.fillRect(0, 0, W, H) }
  ctx.globalCompositeOperation = 'source-over'
  if (vivo.lluvia > 0.02) { ctx.fillStyle = `rgba(30,40,70,${0.12 * Math.min(1, vivo.lluvia)})`; ctx.fillRect(0, 0, W, H) }
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.75)
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H)
}
function dibujaZonaBosque() {
  const W = cv.width, H = cv.height, cx = Math.round(juego.camx - W / 2), cy = Math.round(juego.camy - H / 2), t = juego.t, g = gente[0]
  const parpadea = juego.invul > 0 && Math.floor(t * 14) % 2 === 0
  const extra = [{ y: g.y, dibuja: () => { if (!parpadea) dibujaPersona(g, t) } }]
  for (const r of remotos.values()) if (r.z === 'bosque') extra.push({ y: r.y, dibuja: () => { if (!(r.invul > 0 && Math.floor(t * 14) % 2 === 0)) dibujaPersona(r, t) } }) // jugadores en línea en el bosque (parpadean si los golpean)
  dibujaBosque(ctx, bosque, { cx, cy, W, H, t, calmo, extra, ambiente: ambiente(hora()) })
  lluvia(W, H, t, 0)
}
function dibuja() {
  if ((juego.modo === 'bosque' || enEscenaBosque()) && bosque) dibujaZonaBosque(); else if (adentro()) dibujaDentro(); else dibujaFuera()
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
  // nenúfares (planos sobre el agua, se mecen); en invierno el agua está helada
  if (eo < 3 && I.charca) for (const n of A.nenufares) { if (!vis(n.x, n.y, 20)) continue; const fr = calmo ? 0 : Math.floor(t * 1.5 + n.f) % 4; ctx.drawImage(I.charca, n.c * 16, fr * 16, 16, 16, n.x - 8, n.y - 8, 16, 16) }
  if (eo < 3) { for (const j of A.juncos) if (vis(j.x, j.y)) lista.push({ y: j.y, tipo: 'junco', j }); for (const d of A.caidas) if (vis(d.x, d.y)) lista.push({ y: d.y, tipo: 'caida', d }) }
  else for (const d of A.caidas) if (vis(d.x, d.y)) lista.push({ y: d.y, tipo: 'caida', d })
  for (const b of A.bichitos) if ((b.k === 'oruga' ? eo < 2 : eo === 0 || eo === 2) && vis(b.x, b.y)) lista.push({ y: b.y - 1, tipo: 'bichito', b })
  if (eo < 3) for (const c of cultivos) if (vis(c.x, c.y)) lista.push({ y: c.y, tipo: 'cult', c })
  // ranas y grillos van en el suelo: se ordenan por profundidad con personas y animales (antes salían encima de todo)
  if (eo < 2 && I.rana) for (const n of A.ranas) if (vis(n.x, n.y, 20)) lista.push({ y: n.y - 2, tipo: 'rana', n })
  if (eo < 3 && I.grillo) for (const q of A.grillos || []) if (vis(q.x, q.y)) lista.push({ y: q.y - 2, tipo: 'grillo', q })
  for (const o of objetos) if (vis(o.x, o.y)) { if (o.tipo === 'muneco' && eo !== 3) continue; lista.push(o) }
  for (const a of animales) if (vis(a.x, a.y)) lista.push({ y: a.y - (BESTIARIO[a.tipo].nada ? 8 : 0), tipo: 'animal', a })
  for (const g of gente) if (!g.enLinea && vis(g.x, g.y)) lista.push({ y: g.y, tipo: 'persona', g })
  if (juego.modo !== 'fondo') for (const r of remotos.values()) if (r.z === 'fuera' && vis(r.x, r.y)) lista.push({ y: r.y, tipo: 'persona', g: r }) // jugadores en línea
  const deDia = !esNoche() && vivo.lluvia < 0.5
  for (const b of A.bicis || []) if (b.alfa > 0 && vis(b.x, b.y)) lista.push({ y: b.y, tipo: 'bici', b })
  lista.sort((a, b) => (a.plano ? -1e6 : a.y) - (b.plano ? -1e6 : b.y))
  for (const o of lista) {
    switch (o.tipo) {
      case 'casa': { const im = I['casa' + (eo === 3 ? (o.c.inv || o.c.img + 'n') : o.c.img)]; ctx.drawImage(im, o.x0, o.y0); if (o.c.granja) for (let k = 0; k < 2; k++) ctx.drawImage(I.escalon, 16, 9, 16, 10, o.x0 + o.c.puerta[0] - 12 + k * 8, o.y0 + 110, 16, 10); break }
      case 'arbol': { const pino = eo === 3 && o.a !== 'pino' && hash(o.x, o.y) < 0.55, k = pino ? 'pino' : o.a, a = ARBOLES[k], [sx, sy] = a.est[eo], dx = o.golpe ? Math.round(Math.sin(o.golpe * 28) * o.golpe * 2) : 0; ctx.drawImage(I[k], sx, sy, 32, 46, o.x - 16 + dx, o.y - 44, 32, 46); break }
      case 'frutal': { // se mece al sacudirlo y destella en blanco un instante
        const F = FRUTALES[o.f], im = I[o.f]; if (!im) break
        const conFruta = eo === F.fruta && !(o.cosechado > 0), sx = (conFruta ? F.est : F.vacio)[eo], dx = o.golpe ? Math.round(Math.sin(o.golpe * 28) * o.golpe * 2.5) : 0
        ctx.drawImage(im, sx, 0, 32, 48, o.x - 16 + dx, o.y - 46, 32, 48)
        if (o.golpe > 0.7) { ctx.globalAlpha = (o.golpe - 0.7) * 2; ctx.drawImage(im, F.sil, 0, 32, 48, o.x - 16 + dx, o.y - 46, 32, 48); ctx.globalAlpha = 1 }
        break
      }
      case 'junco': { const j = o.j, fr = calmo ? 0 : Math.floor(t * 2 + j.f) % 4; ctx.drawImage(I.charca, j.c * 16, (j.fila + fr) * 16, 16, 16, j.x - 8, j.y - 14, 16, 16); break }
      case 'caida': { const d = o.d, ic = icono(d.k); sombra(d.x, d.y, 4, 0.22); if (ic?.img) ctx.drawImage(ic.img, ic.sx, ic.sy, 16, 16, Math.round(d.x) - 8, Math.round(d.y - 13 - d.z + (d.z === 0 && !d.va ? Math.sin(t * 4 + d.x) * 1 : 0)), 16, 16); break }
      case 'bichito': { const b = o.b, im = b.k === 'oruga' ? I.oruga : I.caracol; if (!im) break; const fr = Math.floor(b.f * (b.k === 'oruga' ? 5 : 3)) % 4; ctx.save(); ctx.translate(Math.round(b.x), Math.round(b.y)); if (b.k === 'caracol' ? b.dir < 0 : b.dir > 0) ctx.scale(-1, 1); ctx.drawImage(im, fr * 16, 0, 16, 16, -8, -12, 16, 16); ctx.restore(); break } // en invierno buena parte del bosque son pinos nevados
      case 'planta': ctx.drawImage(I.props, o.i * T, eo * T, T, T, o.x - 8, o.y - 14, T, T); break
      case 'spr': { const fr = o.anim && !calmo ? Math.floor(t * o.anim[1]) % o.anim[0] : 0; ctx.drawImage(o.img, o.sx + fr * o.w, o.sy, o.w, o.h, o.x - o.ax, o.y - o.ay, o.w, o.h); break }
      case 'bici': { const b = o.b; ctx.globalAlpha = b.alfa ?? 1; const fila = { abajo: 0, arriba: 1, der: 2, izq: 2 }[b.dir || 'der'], fr = b.anda ? Math.floor(t * 10) % 4 : 0; sombra(b.x, b.y, 7); ctx.save(); ctx.translate(Math.round(b.x), Math.round(b.y)); if (b.dir === 'izq') ctx.scale(-1, 1); ctx.drawImage(b.img, fr * 32, fila * 32, 32, 32, -16, -27, 32, 32); ctx.restore(); ctx.globalAlpha = 1; break }
      case 'pozo': ctx.drawImage(I.pozo, 0, eo === 3 ? 58 : 10, 32, 38, o.x - 16, o.y - 36, 32, 38); break
      case 'fuente': { const fr = calmo ? 0 : Math.floor(t * 6) % 4; ctx.drawImage(I.fuente, 1 + fr * 48, eo === 3 ? 81 : 14, 46, 50, o.x - 23, o.y - 46, 46, 50); break }
      case 'muneco': ctx.drawImage(I.muneco, 81, 14, 14, 18, o.x - 7, o.y - 17, 14, 18); break
      case 'cult': { const c = o.c, im = I[CULTIVOS[eo][c.fila]]; if (c.moja > 0) { // tierra regada: mancha húmeda más oscura bajo la planta (se va secando)
          const k = Math.min(1, c.moja / 8); ctx.fillStyle = `rgba(58,30,22,${0.42 * k})`; ctx.beginPath(); ctx.ellipse(c.x, c.y - 1, 8, 4.5, 0, 0, 7); ctx.fill()
          ctx.fillStyle = `rgba(58,30,22,${0.25 * k})`; ctx.beginPath(); ctx.ellipse(c.x + 2, c.y, 10, 5.5, 0, 0, 7); ctx.fill() } if (!im) break; const u = CULTIVOS[eo][c.fila], k = etapa(c, u); if (k < 0) break; ctx.drawImage(im, A.fases[u].crece[k] * 16, 0, 16, im.height, c.x - 8, c.y - im.height + 2, 16, im.height); break }
      case 'animal': dibujaAnimal(o.a); break
      case 'rana': { const n = o.n, fr = calmo ? 0 : (Math.floor(t * 3 + n.f) % 12 < 4 ? Math.floor(t * 6) % 4 : 0); ctx.drawImage(I.rana, fr * 16, 0, 16, 16, n.x - 8, n.y - 12, 16, 16); break }
      case 'grillo': { // salta en el pasto (no en invierno)
        const q = o.q, ciclo = (t * 0.5 + q.f) % 4, salto = ciclo < 0.5 ? Math.sin(ciclo / 0.5 * Math.PI) * 6 : 0, fr = ciclo < 0.5 ? 1 + Math.floor(ciclo * 6) % 3 : 0
        const dx = Math.floor((t * 0.5 + q.f) / 4) % 2 ? 1 : -1
        ctx.save(); ctx.translate(Math.round(q.x + dx * (ciclo < 0.5 ? ciclo * 12 : 6)), Math.round(q.y - salto)); if (dx > 0) ctx.scale(-1, 1); ctx.drawImage(I.grillo, fr * 16, 0, 16, 16, -8, -12, 16, 16); ctx.restore(); break
      }
      case 'persona': if (!(o.g.grupo === 'cuerda' && A.cuerdaJunta)) dibujaPersona(o.g, t); break
      case 'cuerda': if (A.cuerdaJunta && I.cuerda) { const fr = calmo ? 0 : Math.floor(t * 8) % 8; sombra(o.x - 22, o.y, 5); sombra(o.x, o.y, 5); sombra(o.x + 22, o.y, 5); ctx.drawImage(I.cuerda, fr * 80, 0, 80, 32, o.x - 40, o.y - 27, 80, 32) } break
    }
  }
  // partículas por estación
  if (eo === 0) for (let i = 0; i < 40; i++) { const u = (t * 0.05 + i * 0.137) % 1, x = cx + ((i * 97.3 + t * 18) % (W + 20)) - 10, y = cy + u * H; ctx.fillStyle = i % 3 ? '#ffd6e8' : '#fff'; ctx.fillRect(Math.round(x + Math.sin(t + i) * 6), Math.round(y), 2, 1) }
  if (eo === 2) for (let i = 0; i < 46; i++) { const u = (t * 0.07 + i * 0.173) % 1, x = cx + ((i * 61.7 + t * 22) % (W + 20)) - 10, y = cy + u * H; ctx.fillStyle = ['#e0662a', '#c23a2a', '#f2a33a'][i % 3]; ctx.fillRect(Math.round(x + Math.sin(t * 1.5 + i) * 8), Math.round(y), 2, 2) }
  if (eo === 3) for (const s of copos) { const y = cy + ((s.y * H + t * 14 * s.v) % H), x = cx + ((s.x * W + Math.sin(t * 0.8 + s.f) * 10 + t * 4) % W); ctx.fillStyle = s.c > 0.7 ? '#fff' : 'rgba(255,255,255,.75)'; ctx.fillRect(Math.round(x), Math.round(y), s.c > 0.85 ? 2 : 1, s.c > 0.85 ? 2 : 1) }
  if (juego.modo === 'fuera') { const [px, py] = puertaGranja(); marca(px, py - 30, t, cercaDe?.id === 'puerta') }
  // colmenas colgando y abejas zumbando alrededor de algunos árboles (primavera y verano, de día)
  if (eo < 2 && deDia) for (const a of A.abejas || []) {
    if (!vis(a.x, a.y)) continue
    if (a.colmena && I.colmena) ctx.drawImage(I.colmena, (Math.floor(t * 4 + a.f) % 7) * 16, 0, 16, 32, a.x + 3, a.y - 34, 16, 32)
    if (I.abejas) for (let k = 0; k < 3; k++) { const u = t * (1.6 + k * 0.4) + a.f + k * 2.1, bx = a.x + Math.cos(u) * (10 + k * 3), by = a.y - 28 + Math.sin(u * 1.7) * 6; ctx.drawImage(I.abejas, (Math.floor(t * 12 + k) % 4) * 16, 0, 16, 16, Math.round(bx) - 8, Math.round(by) - 8, 16, 16) }
  }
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
  juego.escala = Q.get('esc') ? Number(Q.get('esc')) : Math.min(4, Math.max(2, Math.round(innerHeight / 450))) + (juego.modo !== 'fondo' ? 1 + juego.zoomV : juego.enCasa ? 1 : 0)
  cv.width = Math.ceil(innerWidth / juego.escala); cv.height = Math.ceil(innerHeight / juego.escala)
  ctx.imageSmoothingEnabled = false
}
addEventListener('resize', ajustar)
// zoom del modo jugar: la meta va en escalones enteros (pixel art nítido en reposo) y la vista se desliza hasta ella (ver actualizar)
const ZOOM_MAX = 3
function zoom(d) {
  if (juego.modo === 'fondo') return
  const z = Math.max(0, Math.min(ZOOM_MAX, juego.zoom + d))
  juego.zoom = z
}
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
  // saludo por orden para los vecinos que no traen uno propio (los personajes con nombre no cuentan)
  let k = 0; for (const g of gente) { if (g.especial) continue; g.saludo ||= SALUDOS[k] || '¡Hola!'; k++ }
  interior('darlan').catch((e) => console.warn('Interior sin armar', e)) // se arma de antemano para la noche del fondo
  const granjero = gente[0]
  if (Q.get('paso')) { granjero.paso = Number(Q.get('paso')); const p = GUION[granjero.paso]; if (p?.ir) [granjero.x, granjero.y] = p.ir }
  ajustar(); juego.camx = granjero.x; juego.camy = granjero.y
  if (Q.get('cam')) [juego.camx, juego.camy] = Q.get('cam').split(',').map(Number)
  document.documentElement.classList.add('mundo-listo')
  window.__mundo = { juego, gente, A, objetos, animales }
  avisa('lista')
  requestAnimationFrame(cuadro)
}
iniciar().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;z-index:99;top:60px;left:10px;color:#f88;background:#000a;padding:8px">${e.stack}</pre>`) })
