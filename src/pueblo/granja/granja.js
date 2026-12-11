// Fondo «pueblo granja» estilo Stardew: mapa armado por código con el Farm RPG - Tiny Asset Pack (EmanuelleDev, versión completa con licencia comercial).
// Cada estación usa sus propias losetas y árboles del paquete (primavera → verano → otoño → invierno con el scroll) y el día pasa solo.
import { aprendeBlob, pintaBlob, lienzo, datos, T } from './teselas.js'
import { armaInterior, CAMARA } from './interior.js'
import { creaJefe, mueveJefe, golpeaJefe, piezasJefe, lucesJefe, barraJefe } from './jefe.js'
import { armaBosque, mueveBosque, golpeaBosque, dibujaBosque, fotoBosque, aplicaFoto } from './bosque.js'
import { armaPlaya, muevePlaya, dibujaPlaya } from './playa.js'
import { efecto } from '../voz.js'
import { retocaSprite } from '../personajes.js'
import { viste } from '../vecinos-arte.js'
import { pixelesRuta, recorta } from '../png-datos.js'
const enc = (s) => s.replace(/,/g, '').split('/').map(encodeURIComponent).join('/')
export const PACK = '/pueblo/farm/'
let cv = document.getElementById('mundo'), ctx = cv.getContext('2d') // let: fotoPueblo los cambia un momento para pintar en otro lienzo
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
const GALLINERO = [45.4, 9.9] // pie del gallinero (losetas), a la derecha de mi casa; la portezuela de las gallinas queda abajo a la izquierda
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
  icRed: 'Icons/RPG icons/Extras/Bug net.png',
  hojaPrimavera: 'Objects/Tree/Common/Effects/FX Effects Pupple Leafs Fall.png', hojaVerano: 'Objects/Tree/Common/Effects/FX Effects Dark Forest leafs 2.png',
  hojaOtono1: 'Objects/Tree/Common/Effects/FX Effects Orange Leafs Fall 2.png', hojaOtono2: 'Objects/Tree/Common/Effects/FX Effects Red Leafs Fall.png',
  cerca: EXT + 'Fence and Bridge/Fence Wood.png', pozo: EXT + 'Well .png', farol: EXT + 'Street Lamp.png', buzon: EXT + 'Mailbox.png', tablon: EXT + 'Notice Boards.png',
  fuente: EXT + 'Water fountain.png', espanta: EXT + 'Scarescrow.png', heno: EXT + 'Hay Bales.png', barriles: EXT + 'Village Barrels.png', tendedero: EXT + 'Village Clotheslines.png',
  baldes: EXT + 'Wooden Buckets.png', muneco: EXT + 'Snowman.png', picnic: EXT + 'Picnic.png', letreros: EXT + 'Village Signs.png', pila: EXT + 'Stacked Barrels.png', pajarera: EXT + 'Birdhouse.png',
  losas: 'Tileset/Path tiles.png', palomitas: EXT + 'Popcorn .png', algodon: EXT + 'Cotton candy cart.png', helados: EXT + 'ice cream cart.png',
  cajas: EXT + 'Box.png', banca: EXT + 'Beach/Wooden Bench.png', caravana: EXT + 'Houses/NPCS houses/trailer.png', perrera: EXT + 'Houses/dog house.png',
  tina: EXT + 'dog bathtub.png', abejas: 'Animals/Forest/Bugs/Bee/Bees.png', colmena: 'Animals/Forest/Bugs/Bee/Beehive.png', grillo: 'Animals/Forest/Bugs/Cricket.png',
  biciSola: 'Character/Character/PNG/15. Bicycle - Idle/Bicycle/All/Red.png',
  caballoSolo: 'Character/Character/PNG/14. Horse - Idle/Horse/1.png', sillaSola: 'Character/Character/PNG/14. Horse - Idle/Horse/Saddle/Black.png', sombraCaballo: 'Character/Character/PNG/14. Horse - Idle/Horse/Shadow.png',
  gallinero: EXT + 'Houses/Farm Buildings/Chicken Coop/Chicken Coop.png', establo: EXT + 'Houses/Farm Buildings/Stable/Stable.png', bici0: 'Character/Character/Pre-made/Alex/Bicycle/Run Bicycle.png', bici1: 'Character/Character/Pre-made/Lyria/bicycle/run bicycle.png',
  tienda: EXT + 'Beach/Tent.png', vallaB: EXT + 'Fence and Bridge/White Fence.png', tendedero2: EXT + 'Village Clotheslines 2.png',
  charca: 'Objects/Props/Spring/props water.png', oruga: 'Animals/Forest/Bugs/Caterpillar.png', caracol: 'Animals/Forest/Bugs/Snail/Green.png', rana: 'Animals/Forest/Frog/Frogs-Sheet.png',
  manzano: 'Crops/Fruits Tree/Fall/Apple Tree.png', cerezo: 'Crops/Fruits Tree/Spring/Cherry Tree.png', naranjo: 'Crops/Fruits Tree/Summer/Orange Tree.png',
  icRegadera: 'Icons/RPG icons/Weapons and Armor/1. Wood/Watering can.png', icHoz: 'Icons/RPG icons/Weapons and Armor/1. Wood/Sickle.png', icHacha: 'Icons/RPG icons/Weapons and Armor/1. Wood/Axe.png',
  icCana: 'Icons/RPG icons/Weapons and Armor/1. Wood/Fishing Rod.png',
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
const HERRAMIENTAS = [{ k: 'regadera', nombre: 'Regadera', ic: 'icRegadera', accion: 'riega' }, { k: 'hoz', nombre: 'Hoz', ic: 'icHoz', accion: 'hoz' }, { k: 'hacha', nombre: 'Hacha', ic: 'icHacha', accion: 'hacha' }, { k: 'cana', nombre: 'Caña de pescar', ic: 'icCana', accion: 'lanza' }, { k: 'red', nombre: 'Red para bichos', ic: 'icRed', accion: 'atrapa' }]
const ITEMS = { manzana: { nombre: 'Manzana', ic: 'icManzana' }, cereza: { nombre: 'Cereza', ic: 'icCereza' }, naranja: { nombre: 'Naranja', ic: 'icNaranja' } }
CULTIVOS.forEach((l, e) => l.forEach((u, i) => { ITEMS[u] = { nombre: NOMBRES_CULTIVO[e][i], cult: u } }))
// peces: [clave, nombre, ícono del pack, rareza (0 común · 1 poco común · 2 raro · 3 muy raro), solo de noche]
// en el mar (playa) y en el agua dulce (el lago y el estanque del pueblo)
const PECES = {
  mar: [['sardina', 'Sardina', 'Sea/Sardine', 0], ['anchoa', 'Anchoa', 'Sea/Anchovy', 0], ['arenque', 'Arenque', 'Sea/Herring', 0], ['besugo', 'Besugo', 'Sea/Bream', 0], ['salmonete', 'Salmonete', 'Sea/Red Mullet', 0],
    ['gobio', 'Gobio', 'Sea/Goby', 0], ['estrella', 'Estrella de mar', 'Sea/Creatures/Starfish', 0], ['almeja', 'Almeja', 'Sea/Creatures/Clam', 0],
    ['platija', 'Platija', 'Sea/Flounder', 1], ['pargo', 'Pargo rojo', 'Sea/Red Snapper', 1], ['charrasco', 'Charrasco', 'Sea/Sea bullhead', 1], ['salmon', 'Salmón', 'Sea/Salmon', 1], ['albacora', 'Albacora', 'Sea/Albacore', 1],
    ['cangrejo', 'Cangrejo', 'Sea/Creatures/Crab', 1], ['medusa', 'Medusa', 'Sea/Creatures/Jellyfish', 1], ['calamar', 'Calamar', 'Sea/Creatures/Squid', 1], ['camaron', 'Camarón', 'Sea/Creatures/Shrimp', 1],
    ['atun', 'Atún', 'Sea/Tuna', 2], ['fletan', 'Fletán', 'Sea/Halibut', 2], ['payaso', 'Pez payaso', 'Sea/Clownfish', 2], ['globo', 'Pez globo', 'Sea/pufferfish', 2], ['cirujano', 'Pez cirujano azul', 'Sea/Regal Blue Tang', 2],
    ['pulpo', 'Pulpo', 'Sea/Creatures/Octupus', 2], ['caballito', 'Caballito de mar', 'Sea/Creatures/Seahorse', 2], ['langosta', 'Langosta', 'Sea/Creatures/Lobster', 2],
    ['leon', 'Pez león', 'Sea/LionFish', 3], ['borron', 'Pez borrón', 'Sea/BlobFish', 3], ['raya', 'Raya', 'Sea/Creatures/Stingray', 3], ['nautilo', 'Nautilo', 'Sea/Creatures/Nautilus', 3], ['rape', 'Rape', 'Sea/Anglerfish', 3, true]],
  lago: [['carpa', 'Carpa', 'River/Carp', 0], ['perca', 'Perca', 'River/Perch', 0], ['sabalo', 'Sábalo', 'River/Shad ', 0], ['cacho', 'Cacho', 'River/Chub', 0], ['pezsol', 'Pez sol', 'River/Sunfish', 0],
    ['bagre', 'Bagre', 'River/Bullhead Catfish', 1], ['lubina', 'Lubina', 'River/Large Mouth Bass', 1], ['trucha', 'Trucha tigre', 'River/Tiger Trout', 1], ['lucio', 'Lucio', 'River/Pike Fish', 1],
    ['lucioperca', 'Lucioperca', 'River/Walleye', 2], ['esturion', 'Esturión', 'River/Sturgeon', 2], ['dorado', 'Dorado', 'River/Dorado', 2],
    ['pezdorado', 'Pez dorado', 'River/Golden Fish', 3], ['bagreF', 'Bagre fantasma', 'River/Ghost Catfish', 3, true]],
}
const RAREZA = ['Común', 'Poco común', 'Raro', 'Muy raro']
// bichos para la colección (red, herramienta 5): las 27 mariposas y polillas del pack más abeja, grillo y oruga.
// Cada mariposa que vuela en el mundo es de una de las 10 filas de color de su hoja; al atraparla sale una especie de color parecido
// (color medio de cada ícono comparado con el de cada fila) y las raras salen menos
const FILAS_MARIPOSA = [[135, 68, 23], [117, 78, 88], [179, 26, 35], [153, 79, 18], [75, 119, 56], [188, 193, 242], [36, 83, 110], [97, 58, 139], [247, 149, 140], [123, 47, 24]]
const MARIPOSAS = [ // [clave, nombre, archivo del ícono, rareza 0-2, color medio del ícono]
  ['celeste', 'Niña celeste', 'Azure Butterfly', 0, [109, 134, 163]], ['alasave', 'Alas de ave', 'Birdwing Butterfly', 1, [46, 106, 46]], ['col', 'Blanca de la col', 'Cabbage White', 0, [164, 152, 139]],
  ['cinabrio', 'Polilla cinabrio', 'Cinnabar Moth', 1, [113, 36, 44]], ['azufre', 'Azufre limón', 'Cloudless Sulphur', 0, [249, 220, 61]], ['comun', 'Mariposa común', 'Common Butterfly', 0, [170, 98, 161]],
  ['diadema', 'Diadema', 'Diadem butterfly', 1, [202, 134, 36]], ['ojoazul', 'Ninfa ojo azul', 'Eggfly', 1, [47, 84, 90]], ['emperador', 'Emperador', 'Emperor Butterfly', 2, [81, 72, 147]],
  ['pavoreal', 'Pavo real', 'European Peacock', 1, [131, 74, 62]], ['cristal', 'Alas de cristal', 'Glasswing Butterfly', 2, [136, 85, 32]], ['planeadora', 'Planeadora', 'Glider Butterfly', 0, [194, 36, 41]],
  ['goliat', 'Alas de ave Goliat', 'Goliath Birdwing', 2, [118, 144, 46]], ['rayita', 'Rayita', 'Hairstreak Butterfly', 0, [132, 63, 90]], ['io', 'Polilla Io', 'Io Moth', 1, [191, 75, 25]],
  ['luna', 'Polilla luna', 'Luna Moth', 2, [57, 162, 143]], ['migrante', 'Migrante', 'Migrant Butterfly', 0, [202, 154, 59]], ['monarca', 'Monarca', 'Monarch Butterfly', 1, [187, 124, 39]],
  ['morfo', 'Morfo azul', 'Morpho Butterfly', 2, [46, 149, 183]], ['puntanaranja', 'Puntas naranjas', 'Orange Tip', 0, [227, 175, 126]], ['pensamiento', 'Pensamiento pavo real', 'Peacock Pansy', 1, [204, 139, 63]],
  ['metalmark', 'Marca de metal', 'Periander Metalmark', 1, [59, 85, 140]], ['almirante', 'Almirante rojo', 'Red Admiral', 1, [98, 38, 45]], ['oveja', 'Polilla oveja', 'Sheep Moth', 1, [178, 124, 90]],
  ['seda', 'Polilla de la seda', 'Silkmoth', 0, [226, 148, 27]], ['ulises', 'Ulises', 'Ulysses Butterfly', 2, [65, 148, 166]], ['blancabosque', 'Blanca del bosque', 'Wood White', 0, [126, 137, 159]],
]
const INSECTOS = [...MARIPOSAS.map(([k, nombre, u, rz, c]) => ({ k, nombre, icono: 'Icons/Bugs/Butterflies/' + u + '.png', rz, fila: FILAS_MARIPOSA.reduce((m, f, i) => { const d = Math.hypot(f[0] - c[0], f[1] - c[1], f[2] - c[2]); return d < m[0] ? [d, i] : m }, [1e9, 0])[1] })),
  { k: 'abeja', nombre: 'Abeja', icono: 'Icons/Bugs/Bee.png', rz: 0 }, { k: 'grillo', nombre: 'Grillo', icono: 'Icons/Bugs/Cricket.png', rz: 0 }, { k: 'oruga', nombre: 'Oruga', icono: 'Icons/Bugs/Caterpillar.png', rz: 0 }]
for (const b of INSECTOS) ITEMS['bicho:' + b.k] = { nombre: b.nombre, ic: 'bicho:' + b.k, icono: b.icono, rareza: b.rz }
function especieMariposa(fila) {
  let l = INSECTOS.filter((b) => b.fila === fila); if (!l.length) l = INSECTOS.filter((b) => b.fila != null)
  const peso = (b) => [6, 3, 1][b.rz], total = l.reduce((s, b) => s + peso(b), 0); let r = Math.random() * total
  for (const b of l) if ((r -= peso(b)) <= 0) return b.k
  return l[0].k
}
for (const l of Object.values(PECES)) for (const [k, nombre, u, rz] of l) ITEMS['pez:' + k] = { nombre, ic: 'pez:' + k, rareza: rz, icono: 'Icons/Fish/' + u + '.png' }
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
  pinguino: [AN + 'Forest/Penguin/Penguin.png'], pinguinito: [AN + 'Forest/Penguin/baby penguin.png'],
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
  for (const [k, it] of Object.entries(ITEMS)) if (it.icono) pide(k, it.icono) // íconos de los peces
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
  // gallinero (con su versión nevada del pack) y establo con el caballo, al este del corral (el de invierno se nieva solo)
  const corta = (im, x, y, w, h) => { const c = lienzo(w, h); c.getContext('2d').drawImage(im, x, y, w, h, 0, 0, w, h); return c }
  const despeja = (tx, ty, w, h) => { for (let x = tx - w / 2; x <= tx + w / 2; x += 1) for (let y = ty - h; y <= ty + 0.5; y += 1) ocupa(x * T, y * T, 12) }
  if (I.gallinero) { const c = corta(I.gallinero, 13, 2, 55, 78); spr(c, 0, 0, 55, 78, GALLINERO[0] * T, GALLINERO[1] * T, { inv: corta(I.gallinero, 13, 82, 55, 78), solidoAlto: 34 }); despeja(GALLINERO[0], GALLINERO[1], 4.5, 5) }
  if (I.establo) { const c = corta(I.establo, 24, 10, 76, 54); spr(c, 0, 0, 76, 54, ESTABLO[0] * T, ESTABLO[1] * T, { inv: nevada(c), solidoAlto: 26 }); despeja(ESTABLO[0], ESTABLO[1] + 1.5, 6, 5) }
  // pueblo: fuente en la plaza, faroles, tablón, letreros, tendedero, picnic, pajarera
  objetos.push({ tipo: 'fuente', x: PLAZA[0] * T, y: (PLAZA[1] + 1.2) * T }); ocupa(PLAZA[0] * T, PLAZA[1] * T, 30)
  for (const [fx, fy] of [[PLAZA[0] - 4.2, PLAZA[1] - 2.5], [PLAZA[0] + 4.6, PLAZA[1] - 2.5], [PLAZA[0] - 4.2, PLAZA[1] + 3.6], [PLAZA[0] + 4.6, PLAZA[1] + 3.6], [30, 26.9], [60, 26.9], [104, 26.9]]) { spr(I.farol, 4, 1, 25, 37, fx * T, fy * T, { luz: [0, -30] }); ocupa(fx * T, fy * T, 8) }
  spr(I.tablon, 1, 5, 30, 27, (PLAZA[0] - 2.4) * T, 27.4 * T); ocupa((PLAZA[0] - 2.4) * T, 27.4 * T, 14)
  spr(I.letreros, 2, 1, 26, 29, 23.6 * T, 23.4 * T); spr(I.letreros, 2, 1, 26, 29, 61.5 * T, 23.4 * T)
  spr(I.tendedero, 6, 10, 36, 21, 103 * T, 23.4 * T); ocupa(103 * T, 23 * T, 18)
  spr(I.picnic, 50, 2, 44, 44, 52 * T, 38 * T, { plano: true, ay: 22 }); ocupa(52 * T, 37 * T, 26)
  spr(I.pajarera, 3, 10, 11, 21, 62 * T, 14.6 * T)
  spr(I.pila, 2, 5, 43, 38, 92 * T, 47.2 * T); spr(I.baldes, 51, 3, 10, 12, 76.2 * T, 23.5 * T)
  objetos.push({ tipo: 'muneco', x: (PLAZA[0] + 3.4) * T, y: (PLAZA[1] + 6.6) * T })
  // más muñecos de nieve (solo se ven en invierno)
  for (const [mx, my] of [[34, 27.8], [70.5, 28.4], [95, 48.4], [12, 30]]) { objetos.push({ tipo: 'muneco', x: mx * T, y: my * T }); ocupa(mx * T, my * T, 10) }
  // plaza: carritos de comida, quiosco, mercadito de cajas, bancas, teléfono
  const pon = (img, sx, sy, w, h, tx, ty, op = {}) => { if (!img) return; spr(img, sx, sy, w, h, tx * T, ty * T, op); ocupa(tx * T, ty * T, Math.max(w, h) * 0.45) }
  pon(I.palomitas, 0, 0, 48, 48, 76.6, 33.6) // la hoja trae el carrito lleno y vacío (no son cuadros de animación): siempre lleno
  pon(I.algodon, 0, 0, 32, 48, 88.4, 33.6)
  pon(I.helados, 0, 0, 32, 48, 93.4, 34.8)
  for (let i = 0; i < 5; i++) pon(I.cajas, 48 + i * 16, 32 + (i % 2) * 16, 16, 16, 84.4 + i, 28.5)
  // bancas de lado a cada costado de la fuente, mirando hacia ella (la hoja trae la de lado mirando a la derecha; la otra se voltea)
  pon(I.banca, 10, 2, 12, 28, 78.9, 37.4); pon(I.banca, 10, 2, 12, 28, 85.1, 37.4, { espejo: true })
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
  { const n0 = animales.length; anim('gallina', 0, 4, zona(26, 11, 14, 4), 10); anim('pollito', 0, 3, zona(26, 11, 14, 4), 9); for (let i = n0; i < animales.length; i++) animales[i].gallinero = true }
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
  n0 = animales.length; anim('pinguino', 0, 3, zona(LAGO[0] - 7, LAGO[1] - 3, 14, 6), 9); anim('pinguinito', 0, 2, zona(LAGO[0] - 5, LAGO[1] - 2, 10, 4), 7); temporada(n0, [3]) // pasean por el lago helado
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
    else if (o.tipo === 'spr' && !o.plano) solidos.push([o.x - o.ax + 1, o.y - (o.solidoAlto ?? Math.min(o.w > 60 ? 30 : 8, o.h * 0.4)), o.x - o.ax + o.w - 1, o.y + 1])
  }
  // partículas
  const rs = semilla(9)
  for (let i = 0; i < 160; i++) copos.push({ x: rs(), y: rs(), v: 0.5 + rs(), f: rs() * 6.28, c: rs() })
  for (let i = 0; i < 70; i++) luciernagas.push({ x: rs() * MW, y: rs() * MH, f: rs() * 6.28, v: 3 + rs() * 5 })
  for (let i = 0; i < 30; i++) mariposas.push({ x: rs() * MW, y: rs() * MH, f: rs() * 6.28, fila: Math.floor(rs() * 10) })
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
  // pingüinos (solo en invierno, sobre el lago helado): fila 0 de frente, 1 de lado, 2 de espaldas. El adulto mira a la derecha en su hoja; el bebé, a la izquierda
  pinguino: { cel: 16, ax: 8, ay: 15, anda: 1, quieta: 0, n: 4, mira: 'der', abajo: 0, arriba: 2 },
  pinguinito: { cel: 16, ax: 8, ay: 15, anda: 1, quieta: 0, n: 4, mira: 'izq', abajo: 0, arriba: 2 },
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
  // pesca del modo jugar: lanzar, sentir la picada, recoger el sedal y alzar lo atrapado (ver «pesca» más abajo)
  lanza: { dir: '12. Fishing - Cast', n: 15, vel: 18, arma: 'Weapons/1.png', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  pica: { dir: '12.2. Fishing - Bite', n: 8, vel: 12, arma: 'Weapons/1.png', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  recoge: { dir: '12.3. Fishing - Reel', n: 4, vel: 10, arma: 'Weapons/1.png', ojos: 'Green', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  saca: { dir: '12.4. Fishing - Catch', n: 4, vel: 6, arma: 'Weapons/1.png', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  azada: { dir: '4. Pickaxe, Hoe and Catching insects', n: 6, vel: 7, arma: 'Weapons/Hoe/1.png', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  hoz: { dir: '5. Axe and Sickle', n: 6, vel: 12, arma: 'Weapons/Sickle/1.png', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  hacha: { dir: '5. Axe and Sickle', n: 6, vel: 12, arma: 'Weapons/Axe/1.png', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  // dormido: el pack solo trae cabeza, ojos cerrados, pelo y manos (la cobija de la cama tapa el resto); sin ropa ni retoque
  duerme: { dir: '19. Sleep', n: 2, vel: 1.1, dormir: true },
  sienta: { dir: '18. Setting', n: 1, vel: 1, molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } }, // en el sofá de casa y en el banco del manantial
  acaricia: { dir: '13.3 Carrying - Pick Up', n: 4, vel: 2.4, cuadros: [0, 0, 1] }, // agachado junto al perro, dándole palmaditas (el «Petting» del pack es a la altura de un caballo)
  // en bicicleta (capas del pack: de frente y de espaldas la bici va debajo del cuerpo; de lado, delante; ver arma)
  bici: { dir: '15. Bicycle - Idle', n: 2, vel: 2, bici: 'Red', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  pedalea: { dir: '15.1 Bicycle - Run', n: 4, vel: 10, bici: 'Red', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  // a caballo (el caballo mide 32×48; el jinete va arriba, en las primeras 32 filas; la carpeta del pelo aquí se llama «Hair»)
  monta: { dir: '14. Horse - Idle', n: 2, vel: 2, caballo: '1', silla: 'Black', pelos: 'Hair', alto: 48, molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  trota: { dir: '14.1 Horse - Walk', n: 4, vel: 9, caballo: '1', silla: 'Black', pelos: 'Hair', alto: 48, molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  galopa: { dir: '14.2 Horse - Run', n: 6, vel: 13, caballo: '1', silla: 'Black', pelos: 'Hair', alto: 48, molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  // con paraguas cuando llueve (el paraguas va encima de todo)
  paraguas: { dir: '17 Umbrela - Idle', n: 4, vel: 4, paraguas: 'Red', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  paraguasAnda: { dir: '17.1 Umbrela - Walk', n: 6, vel: 10, paraguas: 'Red', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  paraguasCorre: { dir: '17.2 Umbrela - Run', n: 8, vel: 15, paraguas: 'Red', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  // golpe y desmayo en el bosque (el golpe trae sus propios cuadros en blanco: el destello del impacto); el desmayo se ve una vez y se queda en el suelo
  herido: { dir: '10. Damage', n: 4, vel: 12, cuadros: [0, 2], molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  muere: { dir: '11. Death', n: 4, vel: 5, unaVez: true, ojos: 'Green', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  // nadando en el mar de la playa: solo asoman la cabeza y los brazos (el pack no trae ropa para estas)
  flota: { dir: '24. Swim - Idle', n: 4, vel: 4, sinRopa: true, molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  nada: { dir: '24.3 Swim - Swim', n: 4, vel: 8, sinRopa: true, molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } },
  atrapa: { dir: '4. Pickaxe, Hoe and Catching insects', n: 6, vel: 12, arma: 'Weapons/Bug net.png', molde: { piel: 4, ropa: 'Red', pelo: 'Standard/Black' } }, // red para bichos
  flauta: { dir: '22. Flute', n: 6, vel: 6, arma: ['Flute.png', 'Fx.png'], ojos: 'Green' }, // la flauta y sus notitas van en capas aparte; toca con los ojos cerrados (el pack solo trae esos)
}
const DIR_I = { abajo: 0, arriba: 1, der: 2, izq: 2 }
// casas de vecinos que se pueden visitar (índice en CASAS → interior y nombre)
const VECINO_CASA = { 1: ['v-cocina', 'Casa de Gaston, el chef'], 2: ['v-herreria', 'Herrería de Alaric'], 3: ['v-musica', 'Casa de los músicos'], 4: ['v-lectura', 'Casa de los libros'], 6: ['v-jardin', 'Casa del jardín'], 7: ['v-gatos', 'Casa de los gatos'], 8: ['v-taller', 'Taller de pintura'] }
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
  // todas las animaciones a la vez (antes una tras otra: con las ~30 de Darlan la carga se quedaba un buen rato en el 90 %)
  await Promise.all(Object.entries(ANIMS).map(async ([k, a]) => {
    if (!p.usa.includes(k)) return
    const capas = a.dormir
      ? { piel: `Skins/${p.piel}.png`, ojos: `Eyes/${p.ojos.split('/')[0]}/Green.png`, pelo: `Hair's/${p.pelo}.png` } // dormido: ojos cerrados (una sola versión por género)
      : { piel: `Skins/${p.piel}.png`, ropa: !a.sinRopa && `Clothers/Farm/${p.ropa}.png`, ojos: `Eyes/${a.ojos ? p.ojos.split('/')[0] + '/' + a.ojos : p.ojos}.png`, pelo: `${a.pelos || "Hair's"}/${p.pelo}.png`, acc: p.acc && `Acc/${p.acc}.png`, acc2: p.acc2 && `Acc/${p.acc2}.png` }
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
      if (!exactos) return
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
    const c = lienzo(a.n * 4 * 32, a.alto || 32), g = c.getContext('2d')
    if (a.caballo) for (const u of ['Horse/Shadow.png', 'Horse/' + a.caballo + '.png', 'Horse/Saddle/' + a.silla + '.png']) { const im = await cargar(PJ + a.dir + '/' + u); if (im) g.drawImage(im, 0, 0) } // el caballo y su silla debajo del jinete
    const bici = a.bici ? await cargar(PJ + a.dir + '/Bicycle/All/' + a.bici + '.png') : null, V = a.n * 32 // V: ancho de una vista
    if (bici) g.drawImage(bici, 0, 0, 2 * V, 32, 0, 0, 2 * V, 32) // de frente y de espaldas: la bici queda debajo del cuerpo (como en los personajes ya hechos del pack)
    for (const k of ['atras', 'piel', 'ropa', 'ojos', 'pelo', 'acc2', 'acc', 'frente']) if (ims[k]) g.drawImage(ims[k], 0, 0)
    if (bici) g.drawImage(bici, 2 * V, 0, 2 * V, 32, 2 * V, 0, 2 * V, 32) // de lado: el cuadro y la canasta delante de la pierna
    if (a.paraguas) { const im = await cargar(PJ + a.dir + '/Umbrela/' + a.paraguas + '.png'); if (im) g.drawImage(im, 0, 0) }
    out[k] = { img: c, arma: a.arma ? await capasArma(a) : null }
  }))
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
  const [pa, pq] = await Promise.all([lee(a.dir, `${a.pelos || "Hair's"}/${m.pelo}.png`), lee(Q.dir, `Hair's/${m.pelo}.png`)])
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
  { yo: true, id: 'darlan', piel: 4, ropa: 'Red', ojos: 'Male/Black', pelo: 'Standard/Black', retoque: 'darlan', usa: ['quieto', 'anda', 'corre', 'riega', 'hoz', 'hacha', 'duerme', 'sienta', 'acaricia', 'flauta', 'lanza', 'pesca', 'pica', 'recoge', 'saca', 'bici', 'pedalea', 'monta', 'trota', 'galopa', 'paraguas', 'paraguasAnda', 'paraguasCorre', 'herido', 'muere', 'flota', 'nada', 'atrapa'], en: [PUERTA[0], PUERTA[1] + 2], vel: 34, guion: GUION },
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
// lo pescado va todo en una casilla («Pescado»): el ícono es el del último pez y el nombre lleva la cuenta por especie
ITEMS.pescado = { nombre: 'Pescado', ic: null }
function guardaPez(k) {
  inv.peces ??= {}; inv.peces[k] = (inv.peces[k] || 0) + 1
  if (!inv.items.pescado) { inv.items.pescado = 0; inv.orden.push('pescado') }
  inv.items.pescado++; ITEMS.pescado.ic = 'pez:' + k
  ITEMS.pescado.nombre = 'Pescado: ' + Object.entries(inv.peces).map(([q, n]) => ITEMS['pez:' + q].nombre + (n > 1 ? ' ×' + n : '')).join(', ')
  avisa('inv', inv)
  return inv.peces[k]
}
// lo atrapado con la red va en una casilla («Bichos»); al tocarla se abre la colección (ver jugar.js)
ITEMS.bichos = { nombre: 'Bichos', ic: null }
function guardaBicho(k) {
  inv.bichos ??= {}; inv.bichos[k] = (inv.bichos[k] || 0) + 1
  if (!inv.items.bichos) { inv.items.bichos = 0; inv.orden.push('bichos') }
  inv.items.bichos++; ITEMS.bichos.ic = 'bicho:' + k
  ITEMS.bichos.nombre = `Bichos (${Object.keys(inv.bichos).length} de ${INSECTOS.length}) · toca para ver la colección`
  avisa('inv', inv)
  return inv.bichos[k]
}
// colección para el libro: todas las especies, con lo atrapado (las que faltan salen como silueta)
function coleccion(tipo) {
  if (tipo === 'bichos') return { titulo: 'Colección de bichos', lista: INSECTOS.map((b) => ({ nombre: b.nombre, n: inv.bichos?.[b.k] || 0, rz: b.rz, ic: icono('bicho:' + b.k) })) }
  if (tipo === 'pescado') return { titulo: 'Colección de peces', lista: Object.values(PECES).flat().map(([k, nombre, , rz]) => ({ nombre, n: inv.peces?.[k] || 0, rz, ic: icono('pez:' + k) })) }
  return null
}
// red: barre frente al personaje; atrapa una mariposa, abeja, grillo u oruga que esté ahí (vuelve a aparecer en un rato)
function atrapaBicho(g) {
  const [fx, fy] = frente(g, 14), t = juego.t, cerca = (x, y, r = 22) => Math.hypot(x - fx, (y - fy) * 1.2) < r, libre = (o) => !(o.vuelve > t)
  let h = null
  if (juego.modo === 'fuera') {
    const eo = estAhora()
    if (eo < 2 && vivo.lluvia < 0.3) { const m = mariposas.find((m) => libre(m) && cerca(m.x, m.y + 8, 24)); if (m) h = { fila: m.fila, o: m } }
    if (!h && eo < 2 && !esNoche()) { const a = (A.abejas || []).find((a) => libre(a) && cerca(a.x, a.y - 4, 30)); if (a) h = { k: 'abeja', o: a } }
    if (!h && eo < 3) { const q = (A.grillos || []).find((q) => libre(q) && cerca(q.x, q.y)); if (q) h = { k: 'grillo', o: q } }
    if (!h && eo < 2) { const b = A.bichitos.find((b) => b.k === 'oruga' && libre(b) && cerca(b.x, b.y)); if (b) h = { k: 'oruga', o: b } }
  } else if (juego.modo === 'bosque' && bosque && !esNoche()) { const m = bosque.mariposas.find((m) => libre(m) && cerca(m.x, m.y, 26)); if (m) h = { fila: m.fila, o: m } }
  if (!h) return
  h.o.vuelve = t + 40
  const k = h.k || especieMariposa(h.fila), n = guardaBicho(k), it = ITEMS['bicho:' + k]
  efecto('atrapa')
  avisa('mensaje', { titulo: n === 1 ? '¡Nuevo en la colección!' : '¡Atrapado!', texto: n === 1 ? `${it.nombre}. Toca la casilla «Bichos» para ver tu colección.` : `${it.nombre} · llevas ${n}.` })
}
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
// busca el hueco libre más cercano dentro de la casa (en espiral de medio tile)
function sitioLibre(g) {
  for (let r = 4; r <= 64; r += 4) for (let a = 0; a < 16; a++) { const x = g.x + Math.cos(a * Math.PI / 8) * r, y = g.y + Math.sin(a * Math.PI / 8) * r; if (y < (casa.AL - 1) * T - 4 && libreDentro(x, y)) { g.x = x; g.y = y; return } }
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
  const M = mascota
  if (id === 'darlan') c.mascotas = [M('gato', 25, 22, { x: 17, y: 17, w: 18, h: 7 }, 10), M('perro', 9, 23, { x: 1, y: 17, w: 15, h: 7 }, 14)]
  else if (id !== 'nathaly') { // casas nuevas: el personaje que vive ahí y, en la casa de los gatos, sus gatos
    c.mascotas = c.tema === 'gatos' ? [M('gato', 4, 7, { x: 1, y: 5, w: 15, h: 4 }, 10), M('gato', 12, 8, { x: 1, y: 5, w: 15, h: 4 }, 8)] : []
    if (c.npc) c.npc = await armaNpc(c.npc, c)
  } else {
    c.mascotas = [M('kirara', 17, 9, { x: 1, y: 4, w: 22, h: 8 }, 9)]
    // Nathaly dentro de su casa (cuando ya se recogió): junto al sofá, mira a Darlan si se acerca
    const n = nathaly(); c.ella = { id: 'nathaly', anims: n.anims, x: 4 * T, y: 7.7 * T, dir: 'abajo', t: 0, pasoT: 0, alfa: 1, anda: false, accion: '', charla: false, est: 'fuera' }
  }
  return (casas[id] = c)
}
const mascota = (tipo, x, y, zona, v, img = A.I[tipo + '0']) => ({ tipo, img, x: x * T, y: y * T, zona, v, vx: 0, vy: 0, espera: 1, f: 0, volteo: false })
// personajes de las casas nuevas: la bruja se arma con capas como los vecinos; el chef, el herrero y el pirata traen su hoja hecha
const HOJA_NPC = { chef: "Character/NPC'S/Chef/Premade/Gaston/Chef Sprites Idle.png", herrero: "Character/NPC'S/Blacksmith/Premade/Alaric/Blacksmith Idle.png", pirata: "Character/NPC'S/Pirate/Premade/OLD/Idle.png" }
async function armaNpc(n, c) {
  let anims = null
  if (n.id === 'bruja') anims = await arma({ piel: 2, ropa: 'Purple', ojos: 'Female/Green', pelo: 'Lyria/Black', acc: 'Wizard', usa: ['quieto'] }) // solo quieta: no camina
  else {
    const im = await cargar(HOJA_NPC[n.id]); if (!im) return null
    let h = im // el pirata viene en rejilla de 4×4 (una fila por dirección): se pasa a una sola tira abajo-arriba-lado
    if (im.height > 32) { h = lienzo(384, 32); const g = h.getContext('2d'); for (let f = 0; f < 3; f++) g.drawImage(im, 0, f * 32, 128, 32, f * 128, 0, 128, 32) }
    anims = { quieto: { img: h, def: { n: 4, vel: 3 } } }
  }
  if (c.bloque[Math.floor(n.y)]) c.bloque[Math.floor(n.y)][Math.floor(n.x)] = true // no se le atraviesa
  return { id: n.id, anims, x: n.x * T, y: n.y * T, dir: n.dir || 'abajo', dir0: n.dir || 'abajo', t: 0, pasoT: 0, alfa: 1, anda: false, accion: '' }
}
// en el gallinero están las gallinas que se refugiaron (con lluvia o de noche); si no hay ninguna, unas que se quedaron adentro
function gallinasDentro() {
  const z = { x: 1, y: 3.5, w: 9, h: 4 }, dentro = animales.filter((a) => a.gallinero && a.refugio === 'dentro')
  const lista = dentro.length ? dentro : [{ tipo: 'gallina', img: A.I.gallina1 }, { tipo: 'gallina', img: A.I.gallina2 }, { tipo: 'pollito', img: A.I.pollito0 }]
  return lista.slice(0, 8).map((a, i) => mascota(a.tipo, 2 + ((i * 2.3) % 7), 4.6 + (i % 3) * 0.9, z, a.tipo === 'pollito' ? 9 : 10, a.img))
}
function entra(id = 'darlan', salida = null, pos = null) { // pos: dónde aparecer, si no es la puerta de abajo
  if (juego.entrando) return
  juego.entrando = true
  if (montado()) bajaMontura(gente[0], 16, 26) // la bici o el caballo se quedan afuera, al lado de la puerta
  interior(id).then((c) => cambia(() => {
    juego.entrando = false; casa = c; juego.salida = salida
    if (id === 'gallinero') c.mascotas = gallinasDentro()
    if (id === 'camara') preparaCamara(c)
    if (id === 'cripta') preparaCripta(c)
    if (c.npc) c.npc.dir = c.npc.dir0
    { const g = gente[0]; g.x = c.entrada.x; g.y = c.entrada.y - 8; if (!libreDentro(g.x, g.y)) sitioLibre(g) } // por si algún mueble tapa la entrada
    if (c.ella) { const yaDentro = nathaly()?.est === 'dentro'; Object.assign(c.ella, { est: yaDentro ? 'sentada' : 'fuera', x: 4 * T, y: 7.7 * T, alfa: yaDentro ? 1 : 0, dir: 'abajo' }) }
    const g = gente[0]; juego.modo = 'dentro'; g.x = c.entrada.x; g.y = c.entrada.y - 8; g.dir = 'arriba'; if (pos) Object.assign(g, pos); g.empuje = null; ajustar(); juego.camx = g.x; juego.camy = g.y; avisa('modo', 'dentro')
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
// ---------- mini misión «El bucle infinito» ----------
// 1) en la cripta, el libro antiguo habla de un bucle que espera a un héroe y la puerta no se abre desde ahí;
// 2) el portal de raíces del bosque se abre y lleva a la cámara detrás de la puerta; 3) el ojo que la guarda cae y la
// puerta queda abierta (y el cofre del 404 por fin se abre). Corta a propósito: unos minutos.
const MISION = 'pueblo:bucle'
let paso = 0
try { paso = Number(localStorage.getItem(MISION)) || 0 } catch { /* sin almacenamiento: dura lo que la visita */ }
const avanza = (n) => { if (n <= paso) return; paso = n; try { localStorage.setItem(MISION, String(n)) } catch { /* ídem */ } }
// líneas de los puntos que cambian con la misión (los demás se abren tal cual)
const D_ = (cara, texto) => ({ quien: 'darlan', cara, texto })
function puntoMision(p) {
  if (p.mision === 'libro') {
    if (paso >= 2) return { ...p, lineas: [D_('feliz', '«mientras (sello == cerrado) { esperar(heroe) }»… y abajo, recién grabado: «break;».'), D_('risa', 'Bucle terminado. Hasta la piedra lo sabe.')] }
    return { ...p, lineas: [...p.lineas, D_('serio', 'Para salir de un bucle hay que cambiar su condición. Pero esta puerta no se abre desde aquí…'), D_('sorpresa', 'Las raíces del techo vienen del oeste del bosque. ¡El portal de raíces! Quizá por ahí se llega al otro lado.')],
      alFin: () => { if (paso < 1) { avanza(1); avisa('mensaje', { titulo: 'Misión: El bucle infinito', texto: 'Ve al portal de raíces, al oeste del bosque, y busca el otro lado de la puerta sellada.' }) } } }
  }
  if (p.mision === 'puerta' && paso === 1) return { ...p, lineas: [D_('serio', 'El sello brilla más fuerte. Del otro lado algo me está esperando…'), D_('normal', 'Desde aquí no se abre. Tengo que ir por el portal de raíces del bosque.')] }
  if (p.mision === 'cofre' && paso >= 2) return { ...p, lineas: [D_('sorpresa', '¡El candado se abrió solo! Ahora dice 200 OK.'), D_('feliz', 'Adentro hay una nota: «Rompiste el bucle infinito. Gracias por jugar en mi pueblo». Y está firmada… por mí.'), D_('risa', 'El mejor tesoro: que alguien llegue hasta aquí.')], alFin: () => efecto('manantial') }
  if (p.mision === 'bruja' && paso >= 2) return { ...p, lineas: [...p.lineas, { quien: 'bruja', cara: 'feliz', texto: '¿Rompiste el bucle de la cripta? ¡Lo sabía! Brujas y programadores: lo nuestro es cambiar condiciones.' }] }
  if (p.mision === 'pirata' && paso >= 2) return { ...p, lineas: [...p.lineas, { quien: 'pirata', cara: 'feliz', texto: '¿Abriste la puerta de la cripta? ¡Arr! Eso merece una canción… pero canto fatal, así que te ahorro el castigo.' }] }
  return p
}
// la cámara del jefe: sellada (y con el ojo) hasta vencerlo; después, la puerta de abajo lleva a la cripta
function preparaCamara(c) {
  const sellada = paso < 2
  for (const x of CAMARA.puerta) c.bloque[c.AL - 1][x] = sellada
  c.jefe = sellada ? creaJefe({ quieto: c.I.jefeQuieto, ataca: c.I.jefeAtaca }, [3 * T, 6.2 * T, (c.AN - 3) * T, (c.AL - 3.2) * T]) : null
  c.vioJefe = false; c.salidaLista = false // el arco de raíces no te devuelve hasta soltar «arriba» (si no, al llegar caminando rebotas)
}
// en la cripta, ya vencido el jefe: sin el cordón y con la puerta abierta (la de la hoja del templo, x 144)
function preparaCripta(c) {
  if (paso < 2 || c.abierta) return
  c.abierta = true
  c.muebles = c.muebles.filter((m) => !(m.hoja === 'templo' && m.r[0] === 21)) // el cordón
  for (let x = 8; x <= 10; x++) c.bloque[5][x] = false
  c.puntos = c.puntos.filter((p) => p.mision !== 'puerta')
}
const entraCamara = (pos) => entra('camara', { modo: 'bosque', x: bosque.portal.x, y: bosque.portal.y + 16 }, pos) // las raíces devuelven al portal del bosque
// desmayado ante el jefe: despiertas frente al portal de raíces, con todos tus corazones (y el ojo vuelve a empezar)
function desmayoCamara() {
  cambia(() => {
    const g = gente[0]; juego.modo = 'bosque'; casa = null; juego.salida = null
    Object.assign(g, { x: bosque.portal.x, y: bosque.portal.y + 18, dir: 'abajo', desmayado: false, accion: '' }); juego.uso = null; juego.vida = 10; juego.invul = 1.5
    ajustar(); juego.camx = g.x; juego.camy = g.y
    avisa('mensaje', { titulo: 'Te desmayaste…', texto: 'Despiertas frente al portal de raíces, con todos tus corazones. El ojo te sigue esperando.' })
  })
}
// el golpe de un enemigo (bosque o jefe): resta vida, empuja y, si era el último corazón, desmaya
function recibeGolpe(g, r, alDesmayo) {
  juego.vida = Math.max(0, juego.vida - r.dano); juego.invul = 1.1; mandaEv({ k: 'dano', f: juego.vida <= 0 ? 1 : 0 }) // los demás te ven parpadear
  efecto(juego.vida <= 0 ? 'desmayo' : 'dolor')
  const ang = Math.atan2(g.y - r.empuje.y, g.x - r.empuje.x); g.empuje = { vx: Math.cos(ang) * 150, vy: Math.sin(ang) * 150, t: 0.16 }
  // el golpe se ve (el personaje se encoge y destella); si era el último corazón, cae al suelo
  if (montado() && juego.vida <= 0) bajaMontura(g)
  if (!montado()) { g.pasoT = 0; juego.uso = juego.vida <= 0 ? { accion: 'muere', t: 0, dur: 1e9, hecho: true } : { accion: 'herido', t: 0, dur: 0.34, hecho: true } }
  if (juego.vida <= 0) { g.desmayado = true; setTimeout(alDesmayo, 1700) }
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
    if (desmayo) { const mo = montado(); if (mo) juego.monturas[mo.k] = monturaEnCasa(mo.k); g.x = bosque.entrada.x - 10; g.y = bosque.entrada.y; g.dir = 'izq'; g.desmayado = false; juego.uso = null; g.accion = ''; juego.vida = 10; juego.sentado = null; juego.invul = 1.5; avisa('mensaje', { titulo: 'Te desmayaste…', texto: 'Despiertas en la entrada del bosque, con todos tus corazones.' }); return }
    juego.modo = 'fuera'; g.x = 12 * T; g.y = CAMINO_Y * T + 4; g.dir = 'der'; juego.vida = 10; juego.sentado = null; juego.invul = 0; ajustar(); juego.camx = g.x; juego.camy = g.y; avisa('modo', 'fuera')
  })
}
const libreBosque = (x, y) => { for (const [dx, dy] of PIES) if (bosque.choca(x + dx, y + dy)) return false; return true }
// ---------- playa (playa.js): se baja por el camino que sale de la granja hacia el sur ----------
let playa = null, armandoPlaya = null, playaVista = false
const CAMINO_PLAYA_X = 36 // donde el camino del sur llega al borde del mapa (losetas)
function entraPlaya() {
  if (juego.entrando) return
  juego.entrando = true
  ;(armandoPlaya ||= armaPlaya(cargar)).then((p) => cambia(() => {
    playa = p; juego.entrando = false; juego.pesca = null
    const g = gente[0]; juego.modo = 'playa'; g.x = p.entrada.x; g.y = p.entrada.y; g.dir = 'abajo'; ajustar(); juego.camx = g.x; juego.camy = g.y; avisa('modo', 'playa')
    if (!playaVista) { playaVista = true; setTimeout(() => avisa('mensaje', { titulo: 'La playa', texto: 'Elige la caña (' + (matchMedia('(pointer: coarse)').matches ? 'casilla 4' : 'tecla 4') + ') y úsala mirando al agua para pescar. Desde los muelles y en las ondas del agua pican peces más raros.' }), 700) }
  })).catch((e) => { juego.entrando = false; console.warn('Playa sin armar', e) })
}
function salePlaya() {
  cambia(() => {
    const g = gente[0]; juego.pesca = null
    juego.modo = 'fuera'; g.x = CAMINO_PLAYA_X * T; g.y = MH - 3 * T; g.dir = 'arriba'; ajustar(); juego.camx = g.x; juego.camy = g.y; avisa('modo', 'fuera')
  })
}
// ---------- bicicleta: estacionada junto a mi casa; con E te subes y te bajas (se queda donde la dejes) ----------
// montado vas a la velocidad de correr sin gastar energía (la recuperas como al caminar); con Shift pedaleas aún más
// rápido gastando energía, igual que al correr. Al entrar a una casa te bajas y la dejas en la puerta.
const VEL_BICI = 118, VEL_TURBO = 170
// monturas: la bici (junto a mi casa) y el caballo (en el establo). Mismo manejo y mismas velocidades.
const ESTABLO = [67, 13.4] // pie del establo (losetas), al este del corral
const MONTURAS = {
  bici: { titulo: 'Bicicleta', quieto: 'bici', mueve: 'pedalea', turbo: 'pedalea', sonido: 'timbre', radio: 18, casa: () => { const [px, py] = puertaGranja(); return [px + 30, py + 30, 'izq'] } },
  caballo: { titulo: 'Caballo', quieto: 'monta', mueve: 'trota', turbo: 'galopa', sonido: 'relincho', radio: 22, casa: () => [ESTABLO[0] * T + 4, (ESTABLO[1] + 1.3) * T, 'izq'] },
}
const monturaEnCasa = (k) => { const [x, y, dir] = MONTURAS[k].casa(); return { k, z: 'fuera', x, y, dir, monta: false, paso: 0 } }
const montura = (k) => ((juego.monturas ||= {})[k] ||= monturaEnCasa(k))
const montado = () => juego.monturas ? Object.values(juego.monturas).find((m) => m.monta) || null : null
const monturasAqui = (z) => Object.keys(MONTURAS).map((k) => juego.modo === 'fondo' || !juego.monturas?.[k] ? monturaEnCasa(k) : juego.monturas[k]).filter((m) => !m.monta && m.z === z) // las que no has movido siguen en su sitio
function subeMontura(g, m) {
  const M = MONTURAS[m.k]; m = montura(m.k); m.monta = true; m.paso = 0; g.x = m.x; g.y = m.y; g.dir = m.dir; efecto(M.sonido, 0.8)
  const vio = 'vio_' + m.k; if (!juego[vio]) { juego[vio] = true; avisa('mensaje', { titulo: m.k === 'caballo' ? 'A caballo' : 'En bicicleta', texto: 'Vas tan rápido como corriendo, sin cansarte. Mantén ' + (matchMedia('(pointer: coarse)').matches ? 'el joystick al borde' : 'Shift') + (m.k === 'caballo' ? ' para galopar' : ' para ir todavía más rápido') + ' (eso sí gasta energía). Pulsa usar para bajarte.' }) }
}
function bajaMontura(g, dx = 0, dy = 0) { const m = montado(); if (!m) return; m.monta = false; m.z = juego.modo === 'dentro' ? 'fuera' : juego.modo; m.x = g.x + dx; m.y = g.y + dy; m.dir = g.dir === 'izq' || g.dir === 'der' ? g.dir : 'der'; g.accion = '' }
function dibujaMonturaSola(m) {
  const I = A.I
  ctx.save(); ctx.translate(Math.round(m.x), Math.round(m.y)); if (m.dir === 'izq') ctx.scale(-1, 1)
  if (m.k === 'caballo') { if (I.caballoSolo) { const fr = calmo ? 0 : Math.floor(juego.t * 1.5 + m.x) % 2, sx = (4 + fr) * 32; for (const im of [I.sombraCaballo, I.caballoSolo, I.sillaSola]) if (im) ctx.drawImage(im, sx, 0, 32, 48, -16, -41, 32, 48) } } // quieto, de lado, respirando
  else if (I.biciSola) { ctx.restore(); sombra(m.x, m.y, 7, 0.25); ctx.save(); ctx.translate(Math.round(m.x), Math.round(m.y)); if (m.dir === 'izq') ctx.scale(-1, 1); ctx.drawImage(I.biciSola, 4 * 32, 0, 32, 32, -16, -25, 32, 32) }
  ctx.restore()
}
// desde la arena (o ya en el agua) se puede entrar al mar a nadar; desde los muelles no se salta y nadando no se sube a ellos.
// En bici o a caballo el agua sigue cerrada. Los jugadores en línea (g = remoto) pueden estar nadando: sin restricción de muelle
const VEL_NADO = 44
const librePlaya = (x, y, g = gente[0]) => {
  const local = g === gente[0], nado = !local || (!montado() && !playa.enMuelle(g.x, g.y)), enAgua = local && playa.aguaEn(g.x, g.y)
  for (const [dx, dy] of PIES) if (playa.choca(x + dx, y + dy, nado, enAgua)) return false
  return true
}
const DICHOS_SIRENA = [
  '¡Hola! Casi nadie se acerca a mi roca. ¿Viniste a pescar?',
  'Esas ondas en el agua son bancos de peces. Si lanzas ahí, pican antes.',
  'Desde la punta del muelle salen peces más grandes. ¡Inténtalo!',
  'De noche se acerca el rape, con su lucecita. Dicen que es muy difícil de pescar.',
  'Me gusta oír a las gaviotas por la mañana. Son ruidosas, pero alegres.',
  'Cuando el mar está tranquilo, los delfines saltan allá lejos. Mira bien.',
]
const INFO_PLAYA = {
  moai: { titulo: 'Cabeza de piedra', verbo: 'Mirar', texto: 'Mira al mar desde hace muchísimo tiempo. Nadie sabe quién la trajo hasta aquí.' },
  parrilla: { titulo: 'Parrilla', verbo: 'Mirar', texto: 'Todavía huele a pescado asado. Alguien hizo una parrillada hace poco.' },
  puesto: { titulo: 'Puesto de pescado', verbo: 'Mirar', texto: 'El pescador salió temprano al mar. Volverá con la pesca del día.' },
  colgado: { titulo: 'Pez espada', verbo: 'Mirar', texto: 'El récord del muelle. ¿Podrás pescar uno así de grande?' },
  bote: { titulo: 'Barco del pescador', verbo: 'Mirar', texto: 'Está bien amarrado al embarcadero, junto a su casa. Hoy el mar está tranquilo.' },
  casa: { titulo: 'Casa del pescador', verbo: 'Tocar', texto: 'Nadie contesta. En la puerta hay un cartelito: «Salí a pescar. Vuelvo con la marea».' },
}
function sale() {
  cambia(() => {
    const s = juego.salida; juego.salida = null
    if (s) { // casas nuevas: se vuelve justo frente a la puerta por la que se entró (pueblo, bosque o playa)
      const g = gente[0]; juego.modo = s.modo; g.x = s.x; g.y = s.y; g.dir = 'abajo'; ajustar(); juego.camx = g.x; juego.camy = g.y
      if (s.modo === 'fuera') avisa('modo', 'fuera') // al bosque y a la playa se vuelve sin repetir su tarjeta de título
      return
    }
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
  { id: 'playa', dura: 34 }, // pescando en la punta del muelle este (lanza, espera, pica y saca un pez… y vuelve a lanzar)
]
const MUELLE_FONDO = [70.3, 38.6] // dónde pesca en el fondo (losetas): la punta del muelle este, mirando al mar abierto
const enEscenaPlaya = () => juego.modo === 'fondo' && !juego.enCasa && juego.escena === 'playa' && !!playa
// la pesca del fondo: solo se ve (no guarda peces en la colección del visitante)
function pescaFondo(g, dt) {
  let p = juego.pesca
  if (!p) { const [ox, oy] = BOYA[g.dir]; p = juego.pesca = { fase: 'lanza', t: 0, bx: g.x + ox, by: g.y + oy, espera: 4 + Math.random() * 4 } }
  p.t += dt
  if (p.fase === 'lanza') { g.accion = 'lanza'; g.pasoT = p.t; if (p.t >= LANZA_DUR) { p.fase = 'espera'; p.t = 0 } }
  else if (p.fase === 'espera') { g.accion = 'pesca'; g.pasoT = p.t; if (p.t >= p.espera) { p.fase = 'pica'; p.t = 0; p.pez = eligePez({ zona: 'mar', muelle: true }); g.emote = { c: [3, 12], t: 1 } } }
  else if (p.fase === 'pica') { g.accion = 'pica'; g.pasoT = p.t; if (p.t >= 0.55) { p.fase = 'recoge'; p.t = 0 } }
  else if (p.fase === 'recoge') { g.accion = 'recoge'; g.pasoT = p.t; if (p.t >= RECOGE_DUR) { p.fase = 'saca'; p.t = 0 } }
  else if (p.fase === 'saca') { g.accion = 'saca'; g.pasoT = Math.min(p.t, 3.5 / 6); if (p.t >= SACA_DUR + 0.8) { juego.pesca = null; g.accion = '' } }
}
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
  if (falta < PRECARGA_ESCENA && !armandoPlaya) { armandoPlaya = armaPlaya(cargar); armandoPlaya.then((p) => { playa ||= p }).catch(() => {}) }
  if (falta > 0 || juego.cambio || g.alfa < 1) return false
  if (!bosque) { armandoBosque?.then((b) => { bosque = b }).catch(() => {}); return false } // aún armándose: espera un poco más
  juego.vuelta = Object.fromEntries(Object.entries(g).filter(([, v]) => v === null || typeof v !== 'object' && typeof v !== 'function')) // dónde iba de su paseo
  cambia(() => entraEscena(1))
  return true
}
function entraEscena(i) {
  const g = gente[0], e = ESCENAS_FONDO[i]
  if (e.id === 'playa' && !playa) return entraEscena(0) // la playa aún no está armada: de vuelta al pueblo
  juego.escenaI = i; juego.escena = e.id; juego.escenaT = 0; juego.pesca = null
  Object.assign(g, { anda: false, corre: false, prisa: false, accion: '', charla: false, alfa: 1, pasoT: 0 })
  if (e.id === 'pueblo') { if (juego.vuelta) Object.assign(g, juego.vuelta); juego.vuelta = null }
  else if (e.id === 'bosque') { const [a, b] = bosque.paseo; Object.assign(g, { x: a[0] + (b[0] - a[0]) * 0.55, y: a[1] + (b[1] - a[1]) * 0.55, dir: 'izq' }); g.ruta = bosque.paseo.slice(1).map((p) => [...p]) } // ya unos pasos dentro del sendero, a la vista
  else if (e.id === 'manantial') { const b = bosque.banco; Object.assign(g, { x: b.x, y: b.y, dir: b.dir, accion: 'sienta' }) }
  else if (e.id === 'playa') Object.assign(g, { x: MUELLE_FONDO[0] * T, y: MUELLE_FONDO[1] * T, dir: 'der' })
  ajustar(); juego.camx = g.x; juego.camy = g.y
}
// fuera del pueblo: cada ambiente hace lo suyo hasta que se le acaba el tiempo (o anochece) y la vista pasa al siguiente
function rutinaEscena(g, dt) {
  const e = ESCENAS_FONDO[juego.escenaI]
  juego.escenaT += dt; g.t += dt; g.pasoT += dt; g.anda = false; g.corre = false; g.charla = false
  if (!bosque) { entraEscena(0); return }
  if (e.id === 'bosque') { g.accion = ''; if (g.ruta?.length && andaHacia(g, g.ruta[0], dt, 34)) g.ruta.shift() }
  else if (e.id === 'manantial') { const b = bosque.banco; Object.assign(g, { accion: 'sienta', x: b.x, y: b.y, dir: b.dir }) }
  else if (e.id === 'playa') { Object.assign(g, { x: MUELLE_FONDO[0] * T, y: MUELLE_FONDO[1] * T, dir: 'der' }); if (playa) pescaFondo(g, dt) }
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
// ---------- pesca (caña, herramienta 4): en la playa y en el lago / estanque del pueblo ----------
// lanzar → esperar (el corcho flota) → ¡pica! (hay un instante para tirar: E o A) → recoger → alzar lo atrapado.
// Moverse o pulsar antes de tiempo recoge el sedal vacío. En las ondas («puntos de pesca») y desde los muelles pica antes y salen peces más raros.
const BOYA = { der: [20, 7], izq: [-20, 7], abajo: [0, 21], arriba: [0, -29] } // donde termina el sedal de la hoja del pack, desde los pies
const LANZA_DUR = 15 / 18, RECOGE_DUR = 0.45, SACA_DUR = 1.6
const aguaParaPescar = (x, y) => juego.modo === 'playa' ? !!playa?.aguaEn(x, y) : juego.modo === 'fuera' && aguaEn(x, y)
function pescar(g) {
  const [ox, oy] = BOYA[g.dir], bx = g.x + ox, by = g.y + oy
  if (juego.modo === 'fuera' && estAhora() === 3 && aguaEn(bx, by)) { avisa('mensaje', { titulo: 'Caña de pescar', texto: 'El agua está congelada. En invierno se pesca en la playa.' }); return }
  if (!aguaParaPescar(bx, by)) { avisa('mensaje', { titulo: 'Caña de pescar', texto: 'Ponte en la orilla, mirando al agua, para lanzar el anzuelo.' }); return }
  const punto = juego.modo === 'playa' ? playa.puntos.find((p) => p.t > 1 && Math.hypot(p.x - bx, p.y - by) < 30) : null
  const muelle = juego.modo === 'playa' && playa.enMuelle(g.x, g.y)
  const espera = punto ? 1.2 + Math.random() * 2.2 : (muelle ? 2.2 : 2.8) + Math.random() * 5
  juego.pesca = { fase: 'lanza', t: 0, bx, by, zona: juego.modo === 'playa' ? 'mar' : 'lago', punto, muelle, espera, gira: 0 }
  efecto('zas', 0.35)
}
function eligePez(p) {
  const l = PECES[p.zona].filter((f) => !f[4] || esNoche())
  const pesos = p.punto ? [36, 34, 21, 9] : p.muelle ? [50, 31, 15, 4] : [60, 28, 10, 2.5]
  const hay = [0, 1, 2, 3].filter((rz) => l.some((f) => f[3] === rz))
  let x = Math.random() * hay.reduce((s, rz) => s + pesos[rz], 0), rz = hay[0]
  for (const q of hay) { x -= pesos[q]; if (x <= 0) { rz = q; break } }
  const op = l.filter((f) => f[3] === rz)
  return op[Math.floor(Math.random() * op.length)]
}
function pescando(g, dt) {
  const p = juego.pesca; p.t += dt; g.anda = false; g.corre = false
  const mueve = !control.quieto && Math.hypot(control.x, control.y) > 0.5, pulsa = control.accion
  control.accion = false
  if (p.fase === 'lanza') { g.accion = 'lanza'; g.pasoT = p.t; if (p.t >= LANZA_DUR) { p.fase = 'espera'; p.t = 0; efecto('plop') } }
  else if (p.fase === 'espera') {
    g.accion = 'pesca'; g.pasoT = p.t
    if (mueve || pulsa) { p.fase = 'recoge'; p.t = 0; p.ok = false }
    else if (p.t >= p.espera) { p.pez = eligePez(p); p.fase = 'pica'; p.t = 0; p.ventana = [1, 0.85, 0.72, 0.6][p.pez[3]]; g.emote = { c: [3, 12], t: 1 }; efecto('pique') }
  } else if (p.fase === 'pica') {
    g.accion = 'pica'; g.pasoT = p.t
    if (pulsa) { p.fase = 'recoge'; p.t = 0; p.ok = true; efecto('zas', 0.5) }
    else if (mueve || p.t > p.ventana) { p.fase = 'recoge'; p.t = 0; p.ok = false; p.escapo = true }
  } else if (p.fase === 'recoge') {
    g.accion = 'recoge'; g.pasoT = p.t
    if (p.t >= RECOGE_DUR) {
      if (!p.ok) { juego.pesca = null; g.accion = ''; if (p.escapo) { efecto('escapa'); avisa('mensaje', { titulo: 'Se escapó…', texto: 'Cuando el corcho se hunda y salga el «!», tira enseguida.' }) } return }
      p.fase = 'saca'; p.t = 0; efecto('atrapa')
      const [k, nombre, , rz] = p.pez, n = guardaPez(k)
      avisa('mensaje', { titulo: '¡' + nombre + '!', texto: RAREZA[rz] + (n === 1 ? ' · es la primera vez que lo pescas.' : ' · llevas ' + n + '.') })
      if (p.punto && playa) playa.nuevoPunto(p.punto) // ese banco de peces se va a otro lado
    }
  } else if (p.fase === 'saca') { g.accion = 'saca'; g.pasoT = Math.min(p.t, 3.5 / 6); if (p.t >= SACA_DUR) { juego.pesca = null; g.accion = '' } }
}
// corcho flotando (rojo y blanco); al picar se hunde y salpica. En la mano, lo atrapado sobre la cabeza.
function dibujaBoya(t) {
  const p = juego.pesca; if (!p) return
  const g = gente[0]
  if (p.fase === 'saca') { const pez = A.I['pez:' + p.pez[0]]; if (pez) { const sube = Math.min(1, p.t / 0.35), y = Math.round(g.y - 30 - sube * 8); ctx.globalAlpha = Math.min(1, p.t / 0.15); ctx.drawImage(pez, 0, 0, 16, 16, Math.round(g.x) - 8, y - 8, 16, 16); if (Math.floor(t * 8) % 2) { ctx.fillStyle = '#fff6c0'; ctx.fillRect(Math.round(g.x) + 7, y - 9, 1, 1); ctx.fillRect(Math.round(g.x) - 9, y - 3, 1, 1) } ctx.globalAlpha = 1 } return }
  if (p.fase !== 'espera' && p.fase !== 'pica') return
  const x = Math.round(p.bx), hunde = p.fase === 'pica' ? (Math.floor(p.t * 10) % 2 ? 2 : 1) : 0, y = Math.round(p.by + (calmo ? 0 : Math.sin(t * 3) * 0.6)) + hunde
  const r = (p.fase === 'pica' ? 3 : 2) + ((t * 1.6) % 1) * 3 // anillo que se abre en el agua
  ctx.strokeStyle = `rgba(230,250,255,${0.55 * (1 - ((t * 1.6) % 1))})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x + 0.5, y + 1.5, r, r * 0.45, 0, 0, 7); ctx.stroke()
  ctx.fillStyle = '#2a1a22'; ctx.fillRect(x - 2, y - 3, 5, 6 - hunde)
  ctx.fillStyle = '#e83b3b'; ctx.fillRect(x - 1, y - 2, 3, 2)
  if (hunde < 2) { ctx.fillStyle = '#f4f4f4'; ctx.fillRect(x - 1, y, 3, 2 - hunde) }
  if (p.fase === 'pica') { ctx.fillStyle = '#e8fbff'; for (let i = 0; i < 4; i++) { const a = i * 1.6 + t * 9; ctx.fillRect(Math.round(x + Math.cos(a) * 5), Math.round(y - 2 - Math.abs(Math.sin(a)) * 4), 1, 1) } }
}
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
  if (juego.pesca) { pescando(g, dt); return }
  const parado = control.quieto || juego.cambio || g.desmayado
  let ix = parado ? 0 : control.x, iy = parado ? 0 : control.y
  const n = Math.hypot(ix, iy); g.anda = n > 0.15
  // correr: Shift en teclado; en pantallas táctiles, con el joystick empujado hasta el borde
  // energía: se gasta corriendo y se recupera caminando o quieto. Si se agota, queda «agotado» y solo camina hasta
  // recuperar un 35 % (antes se alternaba correr/caminar cuadro a cuadro y la animación se veía rara)
  if (juego.energia <= 0) juego.agotado = true; else if (juego.energia >= 0.35) juego.agotado = false
  g.corre = g.anda && !juego.agotado && control.corre && !g.nada // nadando no se corre
  juego.energia = Math.max(0, Math.min(1, juego.energia + (g.corre ? -0.11 : 0.16) * dt))
  const mont = montado(), enBici = !!mont
  if (g.anda) {
    ix /= Math.max(1, n); iy /= Math.max(1, n)
    g.dir = Math.abs(ix) > Math.abs(iy) ? (ix < 0 ? 'izq' : 'der') : iy > 0 ? 'abajo' : 'arriba'
    const v = (enBici ? (g.corre ? VEL_TURBO : VEL_BICI) : g.nada ? VEL_NADO : g.corre ? 118 : 66) * dt, libre = juego.modo === 'dentro' ? libreDentro : juego.modo === 'bosque' ? libreBosque : juego.modo === 'playa' ? librePlaya : libreFuera
    const atorado = !libre(g.x, g.y) // si quedó dentro de algo (un mueble, una roca), se le deja salir caminando
    if (atorado || libre(g.x + ix * v, g.y)) g.x += ix * v
    if (atorado || libre(g.x, g.y + iy * v)) g.y += iy * v
  }
  if (enBici) { // pedalea / trota mientras avanza (con turbo, más rápido o al galope); quieto, se detiene
    const b = mont, M = MONTURAS[b.k]; b.paso += dt * (g.anda && g.corre && M.turbo === M.mueve ? 1.5 : 1); b.z = juego.modo; b.x = g.x; b.y = g.y; b.dir = g.dir
    g.accion = g.anda ? (g.corre ? M.turbo : M.mueve) : M.quieto; g.pasoT = b.paso
  }
  // nadando en el mar o la laguna de la playa: solo asoma la cabeza; al entrar y al salir del agua, chapuzón
  const nada = juego.modo === 'playa' && !!playa && !enBici && playa.aguaEn(g.x, g.y)
  if (nada !== !!g.nada) { efecto('plop'); if (nada && !juego.vioNado) { juego.vioNado = true; avisa('mensaje', { titulo: 'A nadar', texto: 'El agua está tibia. Nadando se avanza más despacio y no se puede correr; mar adentro se pone muy hondo.' }) } }
  g.nada = nada
  if (nada) { g.accion = g.anda ? 'nada' : 'flota'; g.pasoT = g.t }
  let cerca = null, ella = null
  // puertas: se entra caminando hacia ellas (sin tarjeta de «E para entrar»); se vuelve un poco más abajo para no reentrar
  const alPie = (px, py, ancho = 8) => Math.abs(g.x - px) < ancho && g.y < py + 4 && g.y > py - 14 && iy < 0
  const pasa = (destino, modo) => entra(destino, { modo, x: g.x, y: g.y + 10 })
  if (juego.modo === 'fuera') {
    const [px, py] = puertaGranja(), [nx, ny] = puertaNathaly()
    if (Math.abs(g.x - px) < 10 && g.y < py + 8 && g.y > py - 10 && iy < 0) entra('darlan')
    if (Math.abs(g.x - nx) < 8 && g.y < ny + 8 && g.y > ny - 10 && iy < 0) entra('nathaly')
    CASAS.forEach((c, i) => {
      const v = VECINO_CASA[i]; if (!v) return
      const [qx, qy] = puerta(c).map((v) => v * T)
      if (Math.abs(g.x - qx) < 8 && g.y < qy + 8 && g.y > qy - 10 && iy < 0) entra(v[0], { modo: 'fuera', x: qx, y: qy + 12 }) // como en la de Nathaly: se entra subiendo a la puerta
    })
    if (alPie(GALLINERO[0] * T + 10, GALLINERO[1] * T + 9)) pasa('gallinero', 'fuera') // la puerta grande roja (la portezuela es de las gallinas)
    for (const a of animales) if (a.tipo === 'kirara' && !a.oculto && Math.hypot(a.x - g.x, a.y - g.y) < 16) cerca = { id: 'kirara', titulo: 'Kirara', a }
    for (const o of gente) if (o !== g && !o.enLinea && o.alfa > 0.5 && Math.hypot(o.x - g.x, o.y - g.y) < 18) cerca = o.especial ? { id: o.id, titulo: o.id === 'nathaly' ? 'Nathaly' : o.id } : { id: 'vecino', titulo: o.nombre || 'Vecino', texto: o.saludo || '¡Hola! Bienvenido al pueblo.', g: o }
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
    // el camino que baja de la granja hacia el sur termina en la playa
    const bajada = Math.abs(g.x - CAMINO_PLAYA_X * T) < 3 * T
    if (bajada && g.y > MH - 2.6 * T && iy > 0) entraPlaya()
    if (!cerca && bajada && g.y > MH - 12 * T) cerca = { id: 'puerta', titulo: 'Camino a la playa', texto: 'Sigue al sur para bajar a la playa.' }
  } else if (juego.modo === 'playa' && playa) {
    if (g.y < playa.entrada.y - 4 && iy < 0) { salePlaya(); return }
    if (g.y < playa.entrada.y + 5 * T && Math.abs(g.x - playa.entrada.x) < 4 * T) cerca = { id: 'puerta', titulo: 'Camino al pueblo', texto: 'Sigue al norte para volver al pueblo.' }
    const s = playa.sirena
    if (Math.hypot(g.x - s.x, g.y - s.y) < 70 && playa.aguaEn(...frente(g, 20))) cerca = estAhora() === 3 ? { id: 'cerrada', titulo: 'Roca de la sirena', verbo: 'Mirar', texto: 'La roca está vacía. Con el frío, la sirena se fue a aguas más cálidas; volverá en primavera.' } : { id: 'cerrada', titulo: 'Sirena', verbo: 'Hablar', texto: DICHOS_SIRENA[Math.floor(juego.t / 6) % DICHOS_SIRENA.length] }
    for (const o of playa.objetos) if (o.info && o.info !== 'casa' && Math.hypot(g.x - o.x - (o.infoX || 0), (g.y - o.y + (o.infoY || 0)) * 1.3) < (o.infoY ? 56 : o.infoX ? 18 : 26)) cerca = { id: 'cerrada', ...INFO_PLAYA[o.info] }
    { const o = playa.objetos.find((o) => o.info === 'casa'); if (o && alPie(o.x + 16, o.y + 3)) pasa('pescador', 'playa') }
  } else if (juego.modo === 'bosque' && bosque) {
    if (g.x > bosque.MW - 8 && ix > 0) { saleBosque(); return }
    // zonas dentro del bosque (para las tarjetas de título): entra cerca del estanque y sale un poco más lejos, así no parpadea en el borde
    const enManantial = bosque.santuario(g.x, g.y, juego.zona === 'manantial' ? 1.2 : 0.95)
    if (enManantial !== (juego.zona === 'manantial')) { juego.zona = enManantial ? 'manantial' : 'bosque'; avisa('zona', juego.zona) }
    if (g.x > bosque.MW - 6 * T) cerca = { id: 'puerta', titulo: 'Camino al pueblo', texto: 'Sigue al este para volver al pueblo.' }
    if (Math.hypot(g.x - bosque.altar.x, g.y - bosque.altar.y - 18) < 26) cerca = { id: 'cerrada', titulo: 'Altar antiguo', verbo: 'Mirar', texto: 'Una piedra con una nota musical grabada. Brilla un poco… como si esperara una melodía.' }
    if (bosque.orillaFuente(g.x, g.y) < 1.5 && bosque.santuario(g.x, g.y)) cerca = { id: 'cerrada', titulo: 'Manantial de las hadas', verbo: 'Mirar', texto: 'El agua brilla desde el fondo y unas lucecitas con alas giran sobre el estanque. Quédate junto a la orilla para recuperar corazones.' }
    if (bosque.banco && Math.hypot(g.x - bosque.banco.x, g.y - bosque.banco.y) < 22) cerca = { id: 'banco', titulo: 'Banco del manantial', verbo: 'Sentarse', texto: 'Siéntate a escuchar el agua y la música de las hadas.' }
    if (alPie(bosque.cripta.x, bosque.cripta.y + 15, 10)) pasa('cripta', 'bosque') // se baja caminando escaleras abajo
    if (bosque.torre && alPie(bosque.torre.x, bosque.torre.y)) pasa('mago', 'bosque')
    if (paso >= 1 && alPie(bosque.portal.x, bosque.portal.y + 6, 12)) { entraCamara({ x: CAMARA.llegada[0] * T, y: CAMARA.llegada[1] * T, dir: 'abajo' }); return } // abierto por la misión: se entra caminando
    if (Math.hypot(g.x - bosque.portal.x, g.y - bosque.portal.y - 4) < 34) cerca = paso >= 1 ? { id: 'puerta', titulo: 'Portal de raíces', texto: paso >= 2 ? 'Lleva a la cámara bajo la cripta. Camina hacia el arco para entrar.' : 'Las raíces se abrieron. Camina hacia el arco para entrar.' }
      : { id: 'cerrada', titulo: 'Portal de raíces', verbo: 'Mirar', texto: 'Las raíces están cerradas. Quizá algún día se abran hacia otra parte del bosque.' }
  } else if (casa) {
    if (casa.id === 'camara') {
      if (!(iy < 0)) casa.salidaLista = true
      if (casa.salidaLista && alPie(CAMARA.raices[0] * T, CAMARA.raices[1] * T, 12)) { sale(); return } // el arco de raíces devuelve al bosque
      if (g.y > (casa.AL - 1) * T - 2) { entra('cripta', { modo: 'bosque', x: bosque.cripta.x, y: bosque.cripta.y + 25 }, { x: 9.5 * T, y: 5.7 * T, dir: 'abajo' }); return } // la puerta abierta da a la cripta (delante, sin quedar tapado por el atril)
    } else if (casa.id === 'cripta' && paso >= 2 && alPie(9.5 * T, 4.6 * T, 14)) { entra('camara', { modo: 'bosque', x: bosque.portal.x, y: bosque.portal.y + 16 }, { x: CAMARA.fuerte[0] * T, y: CAMARA.fuerte[1] * T, dir: 'arriba' }); return }
    if (g.y > (casa.AL - 1) * T - 2) { sale(); return }
    let dm = 1.5 * T
    for (const p of casa.puntos) { const d = Math.hypot(g.x - p.x * T, g.y - p.y * T); if (d < dm) { dm = d; cerca = p } }
    cerca = mueveMascotas(dt, g) || cerca
    if (casa.npc) { const n = casa.npc; n.t += dt; n.pasoT += dt; if (n.emote) n.emote.t -= dt; if (Math.hypot(g.x - n.x, g.y - n.y) < 44) mira(n, g.x, g.y); else n.dir = n.dir0 }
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
  // la bici: subirse si está cerca (y no hay nada más importante delante); montado y quieto, la opción de bajarse
  let bq = null
  if (enBici) { if (!cerca && !g.anda) cerca = { id: 'bici', titulo: MONTURAS[mont.k].titulo, verbo: 'Bajarse' } }
  else for (const m of monturasAqui(juego.modo)) if (Math.hypot(g.x - m.x, (g.y - m.y) * 1.3) < MONTURAS[m.k].radio) { bq = m; cerca = { id: 'bici', titulo: MONTURAS[m.k].titulo, verbo: 'Montar' } } // pegado a la montura, subirse va primero (antes el manantial o un letrero la tapaban)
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
    if (enBici) { // montado, usar = bajarse: un pasito hacia donde mira, pero solo si ahí se puede pisar (si no, frente al agua quedaba «atorado» y caminaba sobre ella)
      const libre = juego.modo === 'dentro' ? libreDentro : juego.modo === 'bosque' ? libreBosque : juego.modo === 'playa' ? librePlaya : libreFuera, d = g.dir === 'izq' ? -6 : 6
      bajaMontura(g, -d * 10 / 6, 2); const nx = [g.x + d, g.x - d, g.x].find((x) => libre(x, g.y)); if (nx !== undefined) g.x = nx
      marcaCerca(null); return
    }
    if (cercaDe?.id === 'bici' && bq) { subeMontura(g, bq); marcaCerca(null); return }
    if (cercaDe?.id === 'banco' && bosque?.banco) { // sentarse en el banco del manantial
      const b = bosque.banco; juego.sentado = { x: b.x, y: b.y, dir: b.dir, sale: [g.x, g.y], t: 0 }; marcaCerca(null)
      if (!juego.vioBanco) { juego.vioBanco = true; avisa('mensaje', { titulo: 'Sentado junto al manantial', texto: 'Quédate escuchando todo lo que quieras. Muévete o pulsa usar para levantarte.' }) }
      return
    }
    if (cercaDe?.id === 'entrar') { entra(cercaDe.destino, cercaDe.salida); marcaCerca(null); return }
    if (g.nada && (!cercaDe || cercaDe.id === 'puerta')) return // nadando no se usan herramientas
    if (h.k === 'red' && (!cercaDe || cercaDe.id === 'puerta')) { usa('atrapa', () => atrapaBicho(g)); return } // red: atrapa bichos (en el bosque no es un arma)
    // la caña: frente al agua (playa, lago o estanque del pueblo) lanza el anzuelo
    if (h.k === 'cana' && (!cercaDe || cercaDe.id === 'puerta') && (juego.modo === 'playa' || juego.modo === 'fuera')) { pescar(g); if (juego.pesca) marcaCerca(null); return }
    if (juego.modo === 'playa' && (!cercaDe || cercaDe.id === 'puerta')) { usa(h.accion, null); return } // las demás herramientas: solo el gesto
    // en el bosque la herramienta sirve de arma (el hacha pega más fuerte)
    // (con la regadera solo se riega: no es un arma; la caña tampoco)
    if (juego.modo === 'bosque' && h.k === 'cana' && !(cercaDe && cercaDe.id !== 'puerta')) { avisa('mensaje', { titulo: 'Caña de pescar', texto: 'Aquí mejor defiéndete con la hoz o el hacha. Para pescar, ve a la playa o al lago del pueblo.' }); return }
    if (juego.modo === 'dentro' && casa?.jefe && !cercaDe && ['hoz', 'hacha'].includes(h.k)) { usa(h.k, () => { const f = h.k === 'hacha' ? 2 : 1; efecto('zas', f === 2 ? 1 : 0.5); golpeaJefe(casa.jefe, g, f) }); return }
    if (juego.modo === 'dentro' && casa?.jefe && !cercaDe) { avisa('mensaje', { titulo: 'El Bucle Infinito', texto: 'Elige la hoz o el hacha para pelear.' }); return }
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
    if (cercaDe && !['puerta'].includes(cercaDe.id)) avisa('abrir', cercaDe.mision ? puntoMision(cercaDe) : cercaDe)
  }
}
async function jugar(si) {
  // si se pulsa «Modo jugar» antes de que la granja termine de cargar, se espera a que esté lista en vez de romper
  if (!gente.length) await new Promise((ok) => addEventListener('granja:lista', ok, { once: true }))
  const g = gente[0]
  juego.durmiendo = null; g.duerme = false; g.aCasa = null; g.casaEst = null; juego.vida = 10; juego.sentado = null; juego.escena = 'pueblo'; juego.escenaI = 0; juego.escenaT = 0; juego.vuelta = null; g.ruta = null; juego.invul = 0; g.empuje = null; g.desmayado = false; juego.pesca = null; juego.monturas = null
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
  const o = quien === 'darlan' ? gente[0] : quien?.startsWith('v:') ? gente.find((g) => g.id === quien) : juego.modo === 'dentro' && casa?.npc && quien === casa.npc.id ? casa.npc : juego.modo === 'dentro' && casa?.ella ? casa.ella : nathaly()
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
const usaTodo = () => ['quieto', 'anda', 'corre', 'riega', 'azada', 'hoz', 'hacha', 'pesca', 'sienta', 'lanza', 'pica', 'recoge', 'saca', 'bici', 'pedalea', 'monta', 'trota', 'galopa', 'paraguas', 'paraguasAnda', 'paraguasCorre', 'herido', 'muere', 'flota', 'nada', 'atrapa']
// En dos tiempos, para que el personaje aparezca al instante: primero quieto y caminando (el pack los trae listos), y
// enseguida, en segundo plano, correr, herramientas y sentarse (que hay que recolorear) se suman al mismo objeto.
// Se guarda por aspecto: si ya se empezó a armar (p. ej. al pulsar «En línea»), se reutiliza.
const armados = new Map(), ORDEN_EXTRA = ['corre', 'paraguasAnda', 'paraguas', 'paraguasCorre', 'pedalea', 'bici', 'trota', 'monta', 'galopa', 'hoz', 'hacha', 'riega', 'azada', 'pesca', 'sienta', 'lanza', 'pica', 'recoge', 'saca', 'flota', 'nada', 'herido', 'muere', 'atrapa']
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
const PREDICE_MAX = 0.25, VEL_MAX = 185 // (en bici con turbo se va a 170)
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
  if (ac && ac !== r.accion) r.pasoT = 0 // la animación empieza cuando cambia la acción (no en cada mensaje: pescar dura varios segundos)
  Object.assign(r, { z, tx: x, ty: y, dir: d, anda: a, corre: c, accion: ac || '' })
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
      if (r.z === 'fuera' ? libreFuera(nx, ny) : r.z === 'bosque' ? !bosque || libreBosque(nx, ny) : r.z === 'playa' ? !playa || librePlaya(nx, ny, r) : true) { r.tx = nx; r.ty = ny }
      r.pred += k
    }
    const dx = r.tx - r.x, dy = r.ty - r.y, dist = Math.hypot(dx, dy)
    if (dist > 90) { r.x = r.tx; r.y = r.ty } // salto grande (pestaña dormida, red lenta): se pone en su sitio
    else if (dist > 0.3) { const k = Math.min(1, dt * 12); r.x += dx * k; r.y += dy * k }
    else { r.x = r.tx; r.y = r.ty }
  }
}
// en qué zona estoy yo, y mi estado para mandarlo a los demás
const miZona = () => (juego.modo === 'dentro' && casa ? (['darlan', 'nathaly'].includes(casa.id) ? casa.id : null) : juego.modo === 'fuera' ? 'fuera' : juego.modo === 'bosque' ? 'bosque' : juego.modo === 'playa' ? 'playa' : null)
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

window.__granja = { coleccion, conectaRed, recibeEv, online, agregaVecino, quitaVecino, control, jugar, entra, entraBosque, get bosque() { return bosque }, entraPlaya, get playa() { return playa }, zoom, juego, clima, vivo, ponClima, hora, esNoche, inv, elige, icono, HERRAMIENTAS, ITEMS, get yo() { return gente[0] }, get casa() { return casa }, fotoPueblo, get gente() { return gente }, get animales() { return animales }, get objetos() { return objetos }, get cultivos() { return cultivos }, get caidas() { return A.caidas }, get vista() { return { w: cv.width, h: cv.height } } }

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
    if (r.dano) recibeGolpe(g, r, () => saleBosque(true)) // con el último corazón, despierta en la entrada
    if (r.manantial && juego.vida < 10) { efecto('manantial'); mandaEv({ k: 'cura' }); juego.vida = Math.min(10, juego.vida + r.manantial); if (!juego.vioManantial) { juego.vioManantial = true; avisa('mensaje', { titulo: 'Manantial de las hadas', texto: 'Las hadas te curan mientras descansas junto al agua. Aquí los enemigos no se acercan.' }) } }
    if (r.cura && juego.vida < 10) { efecto('cura'); mandaEv({ k: 'cura' }); juego.vida = Math.min(10, juego.vida + r.cura); avisa('mensaje', { titulo: '¡Un corazón!', texto: 'Recuperas un poco de vida.' }) }
    if (g.empuje) { const e = g.empuje; e.t -= dt; if (libreBosque(g.x + e.vx * dt, g.y)) g.x += e.vx * dt; if (libreBosque(g.x, g.y + e.vy * dt)) g.y += e.vy * dt; if (e.t <= 0) g.empuje = null }
  } else if (juego.modo === 'dentro' && casa?.jefe) {
    const g = gente[0], J = casa.jefe
    if (!casa.vioJefe) { casa.vioJefe = true; avisa('mensaje', { titulo: '¡El Bucle Infinito!', texto: 'El guardián del sello despierta. Esquiva sus orbes y golpéalo con la hoz o el hacha.' }) }
    const choca = (px, py) => casa.bloque[Math.floor(py / T)]?.[Math.floor(px / T)] !== false
    const r = mueveJefe(J, dt, g, choca)
    if (r.dano && !(juego.invul > 0) && !juego.cambio && !g.desmayado) recibeGolpe(g, r, desmayoCamara)
    if (r.cura && juego.vida < 10) { efecto('cura'); juego.vida = Math.min(10, juego.vida + r.cura); avisa('mensaje', { titulo: '¡Un corazón!', texto: 'Recuperas un poco de vida.' }) }
    if (g.empuje) { const e = g.empuje; e.t -= dt; if (libreDentro(g.x + e.vx * dt, g.y)) g.x += e.vx * dt; if (libreDentro(g.x, g.y + e.vy * dt)) g.y += e.vy * dt; if (e.t <= 0) g.empuje = null }
    if (r.cayo) { // el sello se rompe: la puerta de abajo queda libre
      avanza(2); for (const x of CAMARA.puerta) casa.bloque[casa.AL - 1][x] = false
      efecto('derrumbe', 0.8); vivo.rayo = 1
      avisa('mensaje', { titulo: '¡Rompiste el bucle!', texto: 'break; El sello se deshizo y la puerta de la cripta quedó abierta. Quizá el cofre del 404 ya no esté cerrado…' })
    }
  } else if (juego.modo === 'playa' && playa) {
    for (const [k, v] of muevePlaya(playa, dt, gente[0], { camara: { x: juego.camx, y: juego.camy } })) efecto(k, v) // gaviotas, delfines…
  } else if (enEscenaPlaya()) muevePlaya(playa, dt, gente[0], { camara: { x: juego.camx, y: juego.camy } }) // corte del fondo: gaviotas, delfines y olas siguen (sin sonidos)
  else if (enEscenaBosque()) mueveBosque(bosque, dt, LEJOS, true) // corte del fondo: el bosque sigue vivo (hadas, mariposas, enemigos paseando)
  const duermen = esNoche()
  for (const a of animales) {
    a.espera -= dt; a.f += dt * 6; if (a.emote && (a.emote.t -= dt) <= 0) a.emote = null
    if (a.tipo === 'kirara') a.oculto = ellaEnCasa() // de noche Kirara está en casa con Nathaly
    else if (a.temporada) a.oculto = !a.temporada.includes(Math.round(vivo.est))
    a.alfa = Math.max(0, Math.min(1, (a.alfa ?? (a.oculto ? 0 : 1)) + (a.oculto ? -dt : dt) * 1.2)) // aparecen y se van con un fundido, nunca de golpe
    a.duerme = duermen && a.tipo !== 'gato' && !BESTIARIO[a.tipo].nada // de noche se quedan quietos (el gato no: es nocturno; los patos siguen flotando)
    if (a.gallinero && refugio(a, dt)) continue // con lluvia (o de noche) las gallinas y pollitos se meten al gallinero
    if (a.tipo === 'cuervo' && vuelaCuervo(a, dt)) continue // los cuervos del huerto salen volando si alguien se acerca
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
  const [mw, mh] = adentro() ? [casa.AN * T, casa.AL * T] : (juego.modo === 'bosque' || enEscenaBosque()) && bosque ? [bosque.MW, bosque.MH] : (juego.modo === 'playa' || enEscenaPlaya()) && playa ? [playa.MW, playa.MH] : [MW, MH]
  // en el fondo, dentro de la casa, la cámara puede pasar del borde izquierdo (margen oscuro) para que Darlan no quede bajo el panel
  const margen = juego.modo === 'fondo' && (juego.enCasa || enEscenaBosque()) && innerWidth > 900 ? (!juego.enCasa && bosque?.relleno ? Math.min(W * 0.5, bosque.relleno.ancho) : W * 0.5) : 0 // en el bosque, sin pasar de la franja que sigue al oeste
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
  let modo = g.accion && g.anims[g.accion] ? g.accion : g.anda ? (g.corre && g.anims.corre ? 'corre' : 'anda') : 'quieto'
  if (!g.accion && vivo.lluvia > 0.35 && !adentro()) { const p = { quieto: 'paraguas', anda: 'paraguasAnda', corre: 'paraguasCorre' }[modo]; if (g.anims[p]) modo = p } // llueve: abre el paraguas
  const h = g.anims[modo], a = h.def || ANIMS[modo]
  const di = DIR_I[g.dir], voltea = g.dir === 'izq', paso = Math.floor((g.accion ? g.pasoT : g.t) * a.vel), fr = a.cuadros ? a.cuadros[paso % a.cuadros.length] : a.unaVez ? Math.min(paso, a.n - 1) : paso % a.n, col = di * a.n + fr
  const x = Math.round(g.x), y = Math.round(g.y), alza = modo === 'sienta' ? -6 : 0 // sentado en el sofá: el dibujo sube al cojín (la posición en el piso no cambia, así el sofá no lo tapa)
  ctx.globalAlpha = g.alfa; if (!alza && modo !== 'nada' && modo !== 'flota') sombra(x, y, 5, 0.25 * g.alfa) // en el agua, sin sombra (la hoja ya trae su ondita)
  ctx.save(); ctx.translate(x, y); if (voltea) ctx.scale(-1, 1)
  const H = h.img.height; ctx.drawImage(h.img, col * 32, 0, 32, H, -16, -25 + alza - (H - 32), 32, H) // a caballo la hoja mide 48: sube para que los cascos pisen el suelo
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
// gallinas y pollitos de la granja: cuando llueve o anochece corren a la portezuela del gallinero y entran; al
// escampar (o amanecer) salen de a uno y vuelven a su patio
function refugio(a, dt) {
  const quiere = vivo.lluvia > 0.5 || esNoche(), px = GALLINERO[0] * T - 10, py = GALLINERO[1] * T + 3
  a.refugio ??= 'fuera'
  const camina = (x, y, v) => { const dx = x - a.x, dy = y - a.y, d = Math.hypot(dx, dy); if (d < 2) { a.vx = a.vy = 0; return true } a.vx = (dx / d) * v; a.vy = (dy / d) * v; a.x += a.vx * dt; a.y += a.vy * dt; a.volteo = a.vx > 0; return false }
  if (quiere && (a.refugio === 'fuera' || a.refugio === 'sale')) { a.refugio = 'va'; a.oculto = false; a.retraso = Math.random() * 1.2 }
  if (a.refugio === 'va') { if ((a.retraso -= dt) > 0) return true; if (camina(px, py, a.v * 2.6)) { a.refugio = 'dentro'; a.oculto = true } return true }
  if (a.refugio === 'dentro') { a.vx = a.vy = 0; if (!quiere) { a.refugio = 'sale'; a.retraso = Math.random() * 3; a.x = px; a.y = py; const z = a.zona; a.meta = [(z.x + 1.5 + Math.random() * (z.w - 3)) * T, (z.y + 1.5 + Math.random() * (z.h - 3)) * T] } return true }
  if (a.refugio === 'sale') { if ((a.retraso -= dt) > 0) return true; a.oculto = false; if (camina(a.meta[0], a.meta[1], a.v * 1.4)) { a.refugio = 'fuera'; a.espera = 1 + Math.random() * 2 } return true }
  return false
}
// cuervos: si te acercas (tú, Darlan paseando o un jugador en línea) alzan el vuelo, se alejan aleteando y se posan
// en otro lado del huerto, lejos de quien los espantó. La hoja no trae vuelo: se alternan los cuadros de alas abiertas.
function vuelaCuervo(a, dt) {
  const quien = [gente[0], ...[...remotos.values()].filter((r) => r.z === 'fuera')] // solo tú y los jugadores en línea (la vecina que cosecha vive en el huerto: con ella ya están acostumbrados)
  let cerca = null, dc = 1e9
  if (juego.modo === 'fuera' || juego.modo === 'fondo') for (const g of quien) { const d = Math.hypot(g.x - a.x, g.y - a.y); if (d < dc) { dc = d; cerca = g } }
  const v = a.vuelo
  if (!v) {
    if (!cerca || dc > 34) return false
    const ang = Math.atan2(a.y - cerca.y, a.x - cerca.x) + (Math.random() - 0.5) * 0.9
    a.vuelo = { z: 0, vx: Math.cos(ang) * 78, vy: Math.sin(ang) * 52, t: 1.6 + Math.random() * 1.2, dest: null }
    a.volteo = a.vuelo.vx > 0
    const yo = gente[0], vol = juego.modo === 'fuera' ? Math.max(0, 1 - Math.hypot(yo.x - a.x, yo.y - a.y) / 220) : 0
    if (vol > 0.05) efecto('aleteo', vol)
    return true
  }
  const z = a.zona
  if (!v.dest) { // alejándose
    v.z = Math.min(40, v.z + dt * 55); a.x += v.vx * dt; a.y += v.vy * dt; v.t -= dt
    if (v.t <= 0) { // busca dónde posarse: dentro del huerto, lejos de quien lo espantó
      let mejor = null, dm = -1
      for (let k = 0; k < 14; k++) { const x = (z.x + 1 + Math.random() * (z.w - 2)) * T, y = (z.y + 1.2 + Math.random() * (z.h - 1.8)) * T; if (enSolido(x, y)) continue; const d = cerca ? Math.hypot(x - cerca.x, y - cerca.y) : 99; if (d > dm) { dm = d; mejor = [x, y] } }
      v.dest = mejor || [(z.x + z.w / 2) * T, (z.y + z.h / 2) * T]
    }
  } else { // vuelve y baja
    const dx = v.dest[0] - a.x, dy = v.dest[1] - a.y, d = Math.hypot(dx, dy)
    if (d > 2) { a.x += (dx / d) * Math.min(d, 70 * dt); a.y += (dy / d) * Math.min(d, 70 * dt); a.volteo = dx > 0 }
    v.z = d > 2 ? Math.max(0, Math.min(v.z, d * 0.4)) : Math.max(0, v.z - dt * 45)
    if (d <= 2 && v.z <= 0) { a.vuelo = null; a.vx = a.vy = 0; a.espera = 1.5 + Math.random() * 2 }
  }
  a.vx = a.vy = 0
  return true
}
function dibujaAnimal(a) {
  const al = a.alfa ?? (a.oculto ? 0 : 1); if (al <= 0) return
  ctx.globalAlpha = al; dibujaAnimal2(a); ctx.globalAlpha = 1
}
function dibujaAnimal2(a) {
  if (a.emote && A.I.emojis) { const [ex, ey] = a.emote.c; ctx.globalAlpha = Math.min(1, a.emote.t / 0.3); ctx.drawImage(A.I.emojis, ex * 16, ey * 16, 16, 16, Math.round(a.x) - 8, Math.round(a.y) - 36, 16, 16); ctx.globalAlpha = a.alfa ?? 1 }
  if (a.vuelo) { // cuervo en el aire: sombra en el suelo y aleteo rápido (fila de alas abiertas)
    const E = BESTIARIO[a.tipo], fr = calmo ? 0 : [0, 1, 2, 1][Math.floor(juego.t * 14) % 4]
    sombra(a.x, a.y, 4 + 3 * (1 - a.vuelo.z / 40), 0.18)
    ctx.save(); ctx.translate(Math.round(a.x), Math.round(a.y - a.vuelo.z)); if (a.volteo) ctx.scale(-1, 1)
    ctx.drawImage(a.img, fr * E.cel, E.anda * E.cel, E.cel, E.cel, -E.ax, -E.ay, E.cel, E.cel); ctx.restore(); return
  }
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
const densidad = (W, H) => Math.min(1, (W * H) / 60000) // en lienzos chicos (el retrato del libro) caen menos gotas
function lluvia(W, H, t, eo) {
  const L = vivo.lluvia, dn = densidad(W, H)
  if (L > 0.02) {
    const k = Math.min(1, L) * (eo === 3 ? 0.55 : 1)
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${Math.round(255 - 95 * k)},${Math.round(255 - 82 * k)},${Math.round(255 - 50 * k)})`; ctx.fillRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'source-over'
    const fr = (v) => v - Math.floor(v)
    if (eo === 3) {
      const n = Math.ceil(240 * Math.min(1.4, L) * dn)
      for (let i = 0; i < n; i++) { const u = fr(i * 0.6180339), v = fr(i * 0.4142135), vel = 34 + (i % 5) * 9, y = fr(v + t * vel / H) * H, x = fr(u + (t * 26 + Math.sin(t + i) * 8 - y * 0.35) / W) * W; ctx.fillStyle = i % 3 ? 'rgba(255,255,255,.8)' : '#fff'; const s2 = i % 4 === 0 ? 2 : 1; ctx.fillRect(Math.round(x), Math.round(y), s2, s2) }
    } else {
      const n = Math.ceil(190 * L * dn)
      ctx.fillStyle = 'rgba(196,214,245,.6)'
      for (let i = 0; i < n; i++) { const u = fr(i * 0.6180339), v = fr(i * 0.4142135), vel = 260 + (i % 7) * 26, y = fr(v + t * vel / (H + 20)) * (H + 20) - 10, x = fr(u + (t * 40 - y * 0.28) / W) * W; ctx.fillRect(Math.round(x), Math.round(y), 1, 3); ctx.fillRect(Math.round(x) - 1, Math.round(y) + 3, 1, 3) }
      ctx.fillStyle = 'rgba(214,230,255,.7)'
      for (let i = 0; i < Math.ceil(70 * L * dn); i++) { const f = fr(t * 1.7 + i * 0.37); if (f > 0.3) continue; const x = Math.round(fr(i * 0.7548776 + Math.floor(t * 1.7 + i * 0.37) * 0.31) * W), y = Math.round(fr(i * 0.5698403 + Math.floor(t * 1.7 + i * 0.37) * 0.17) * H), r = f < 0.15 ? 1 : 2; ctx.fillRect(x - r, y, 1, 1); ctx.fillRect(x + r, y, 1, 1); ctx.fillRect(x, y - 1, 1, 1) }
    }
  }
  if (vivo.rayo > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(200,210,255,${0.45 * vivo.rayo * (vivo.rayo > 0.75 && vivo.rayo < 0.85 ? 0.3 : 1)})`; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over' }
}
// remolino morado dentro del arco de raíces (portal abierto); x, y = centro del arco, en coordenadas del mundo
function remolino(x, y, t, a = 1) {
  ctx.fillStyle = `rgba(20,8,34,${0.75 * a})`; ctx.beginPath(); ctx.ellipse(x, y, 7, 10, 0, 0, 7); ctx.fill()
  for (let i = 0; i < 14; i++) {
    const k = i / 14, ang = (calmo ? 0 : t * 2.4) + k * 9, r = 1 + k * 7
    ctx.fillStyle = i % 3 ? `rgba(190,120,255,${a * (0.4 + 0.6 * k)})` : `rgba(255,230,255,${a})`
    ctx.fillRect(Math.round(x + Math.cos(ang) * r * 0.75), Math.round(y + Math.sin(ang) * r), 1, 1)
  }
}
// sello mágico sobre la puerta de abajo de la cámara mientras el jefe sigue vivo
function sello(x0, x1, y, t) {
  const a = 0.55 + (calmo ? 0 : Math.sin(t * 5) * 0.2)
  ctx.fillStyle = `rgba(150,70,230,${a * 0.5})`; ctx.fillRect(x0, y - 18, x1 - x0, 18)
  ctx.fillStyle = `rgba(230,180,255,${a})`
  for (let x = x0; x < x1; x += 4) { const o = calmo ? 0 : Math.floor(t * 8 + x) % 18; ctx.fillRect(x, y - 1 - o, 1, 2) }
  ctx.fillRect(x0, y - 18, x1 - x0, 1)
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
  if (casa.npc) lista.push({ y: casa.npc.y, g: casa.npc })
  if (casa.jefe) for (const pz of piezasJefe(ctx, casa.jefe, t, calmo)) lista.push({ y: pz.y, d: pz.dibuja })
  if (casa.id === 'camara') lista.push({ y: CAMARA.raices[1] * T - 0.5 * T, d: () => remolino(CAMARA.raices[0] * T, 4.6 * T - 12, t) })
  lista.sort((a, b) => a.y - b.y)
  for (const o of lista) {
    if (o.d) o.d()
    else if (o.m) {
      const m = o.m, fr = m.anima && !calmo ? m.anima[0] * (Math.floor(t * 6) % 3) : 0; ctx.drawImage(m.img, m.sx + fr, m.sy, m.w, m.h, m.x, m.y, m.w, m.h)
      if (casa.abierta && m.hoja === 'templo' && m.r[0] === 144) { ctx.fillStyle = '#0c0614'; ctx.fillRect(m.x + 10, m.y + 31, 12, 3); ctx.fillRect(m.x + 8, m.y + 33, 16, 22); ctx.fillStyle = 'rgba(150,80,220,.4)'; ctx.fillRect(m.x + 8, m.y + 52, 16, 3) } // la puerta de la cripta, ya abierta
    }
    else if (o.a) dibujaAnimal(o.a)
    else dibujaPersona(o.g, t)
  }
  if (casa.id === 'camara' && casa.bloque[casa.AL - 1][CAMARA.puerta[0]]) sello(CAMARA.puerta[0] * T, (CAMARA.puerta.at(-1) + 1) * T, casa.AL * T, t)
  if (juego.modo === 'dentro') for (const p of casa.puntos) marca(p.x * T, p.y * T - 30, t + p.x, cercaDe === p)
  ctx.restore()
  // luz cálida de interior; de noche se oscurece y brillan la chimenea, las lámparas y las pantallas
  const amb = ambiente(hora()), noche = suave(0.2, 0.7, amb.oscuro)
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${Math.round(lerp(255, 150, noche))},${Math.round(lerp(242, 132, noche))},${Math.round(lerp(226, 175, noche))})`; ctx.fillRect(0, 0, W, H)
  ctx.globalCompositeOperation = 'lighter'
  const fl = 0.85 + Math.sin(t * 9) * 0.08 + Math.sin(t * 23) * 0.05
  if (casa.oscuro) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgb(120,105,150)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter' } // la cripta: bajo tierra, solo la luz de las velas
  if (casa.fuego) brillo(casa.fuego[0] * T - cx, casa.fuego[1] * T - cy, 46, 0.32 * fl)
  for (const [lx, ly, c] of casa.luces) brillo(lx * T - cx, ly * T - cy, 30, 0.2 + 0.3 * noche, c)
  for (const [lx, ly] of casa.pantallas) brillo(lx * T - cx, ly * T - cy, 22, 0.08 + 0.25 * noche, '140,200,255')
  if (casa.jefe) lucesJefe(casa.jefe, cx, cy, brillo, t)
  if (casa.id === 'camara') brillo(CAMARA.raices[0] * T - cx, 4.6 * T - 12 - cy, 26, 0.3, '190,110,255')
  if (vivo.rayo > 0) { ctx.fillStyle = `rgba(200,210,255,${0.18 * vivo.rayo})`; ctx.fillRect(0, 0, W, H) }
  ctx.globalCompositeOperation = 'source-over'
  if (vivo.lluvia > 0.02) { ctx.fillStyle = `rgba(30,40,70,${0.12 * Math.min(1, vivo.lluvia)})`; ctx.fillRect(0, 0, W, H) }
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.75)
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H)
  if (casa.jefe) barraJefe(ctx, casa.jefe, W)
}
function dibujaZonaBosque() {
  const W = cv.width, H = cv.height, cx = Math.round(juego.camx - W / 2), cy = Math.round(juego.camy - H / 2), t = juego.t, g = gente[0]
  const parpadea = juego.invul > 0 && !juego.uso && !g.desmayado && Math.floor(t * 14) % 2 === 0 // mientras se ve el golpe (o el desmayo) no parpadea: esa animación ya destella
  const extra = [{ y: g.y, dibuja: () => { if (!parpadea) dibujaPersona(g, t) } }]
  for (const m of monturasAqui('bosque')) extra.push({ y: m.y, dibuja: () => dibujaMonturaSola(m) })
  for (const r of remotos.values()) if (r.z === 'bosque') extra.push({ y: r.y, dibuja: () => { if (!(r.invul > 0 && Math.floor(t * 14) % 2 === 0)) dibujaPersona(r, t) } }) // jugadores en línea en el bosque (parpadean si los golpean)
  if (paso >= 1) extra.push({ y: bosque.portal.y + 0.5, dibuja: () => remolino(bosque.portal.x, bosque.portal.y - 10, t) })
  dibujaBosque(ctx, bosque, { cx, cy, W, H, t, calmo, extra, ambiente: ambiente(hora()), yo: g })
  lluvia(W, H, t, 0)
}
function dibujaZonaPlaya() {
  const W = cv.width, H = cv.height, cx = Math.round(juego.camx - W / 2), cy = Math.round(juego.camy - H / 2), t = juego.t, g = gente[0]
  const extra = [{ y: g.y, dibuja: () => { dibujaPersona(g, t); if (juego.pesca?.fase === 'saca') dibujaBoya(t) } }]
  if (juego.pesca && juego.pesca.fase !== 'saca') extra.push({ y: juego.pesca.by - 2, dibuja: () => dibujaBoya(t) })
  for (const m of monturasAqui('playa')) extra.push({ y: m.y, dibuja: () => dibujaMonturaSola(m) })
  for (const r of remotos.values()) if (r.z === 'playa') extra.push({ y: r.y, dibuja: () => dibujaPersona(r, t) }) // jugadores en línea en la playa
  dibujaPlaya(ctx, playa, { cx, cy, W, H, t, calmo, extra, ambiente: ambiente(hora()), yo: g, sinSirena: estAhora() === 3 }) // en invierno la sirena no está
  lluvia(W, H, t, 0)
}
function dibuja() {
  if ((juego.modo === 'bosque' || enEscenaBosque()) && bosque) dibujaZonaBosque(); else if ((juego.modo === 'playa' || enEscenaPlaya()) && playa) dibujaZonaPlaya(); else if (adentro()) dibujaDentro(); else dibujaFuera()
  if (juego.fundido > 0) { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(10,6,12,${juego.fundido})`; ctx.fillRect(0, 0, cv.width, cv.height) }
}
// ---------- hojas que caen de los árboles (efectos del pack: «FX Effects … Leafs») ----------
// cada hoja de efectos trae hojitas sueltas de 2 a 4 px en distintas vueltas: se recortan una vez (manchas conexas) y al caer
// se van alternando, así parece que giran. Al tocar el suelo se quedan un rato y se desvanecen.
const recortesHoja = new WeakMap()
function hojitas(img) {
  if (recortesHoja.has(img)) return recortesHoja.get(img)
  const W = img.width, H = img.height, c = lienzo(W, H), g = c.getContext('2d'); g.drawImage(img, 0, 0)
  const D = g.getImageData(0, 0, W, H).data, visto = new Uint8Array(W * H), out = []
  for (let i = 0; i < W * H; i++) {
    if (visto[i] || D[i * 4 + 3] < 30) continue
    let x0 = W, x1 = 0, y0 = H, y1 = 0; const pila = [i]; visto[i] = 1
    while (pila.length) {
      const j = pila.pop(), px = j % W, py = (j / W) | 0; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const qx = px + dx, qy = py + dy, q = qy * W + qx; if (qx >= 0 && qy >= 0 && qx < W && qy < H && !visto[q] && D[q * 4 + 3] >= 30) { visto[q] = 1; pila.push(q) } }
    }
    if (x1 - x0 < 6 && y1 - y0 < 6) out.push([x0, y0, x1 - x0 + 1, y1 - y0 + 1])
  }
  recortesHoja.set(img, out); return out
}
const HOJAS_EST = [['hojaPrimavera'], ['hojaVerano'], ['hojaOtono1', 'hojaOtono2'], []], RITMO_HOJAS = [2.4, 0.6, 9, 0] // hojas por segundo
function hojasAlSuelo(I, eo, cx, cy, W, H, t) { // mueve todas y dibuja las que ya están en el suelo (debajo de personas y objetos)
  const L = A.hojasCaen ??= [], dt = Math.min(0.1, Math.max(0, t - (A.hojaT ?? t))); A.hojaT = t
  const fuentes = HOJAS_EST[eo].map((k) => I[k]).filter(Boolean)
  if (fuentes.length && !calmo && vivo.lluvia < 0.6) {
    A.hojaAcum = (A.hojaAcum || 0) + dt * RITMO_HOJAS[eo]
    const arb = A.hojaArb && A.hojaArbT > t - 1 ? A.hojaArb : (A.hojaArbT = t, A.hojaArb = objetos.filter((o) => (o.tipo === 'arbol' || o.tipo === 'frutal') && o.x > cx && o.x < cx + W && o.y > cy + 40 && o.y < cy + H + 10))
    while (A.hojaAcum >= 1) {
      A.hojaAcum -= 1; if (!arb.length || L.length > 140) break
      const a = arb[Math.floor(Math.random() * arb.length)], img = fuentes[Math.floor(Math.random() * fuentes.length)], R = hojitas(img); if (!R.length) break
      L.push({ img, R, k: Math.floor(Math.random() * R.length), x: a.x + (Math.random() - 0.5) * 22, y: a.y + 2 + Math.random() * 8, z: 16 + Math.random() * 22, vz: 8 + Math.random() * 6, vx: (Math.random() - 0.3) * 8, f: Math.random() * 6.28, edad: 0, suelo: 0 })
    }
  }
  for (let i = L.length - 1; i >= 0; i--) {
    const h = L[i]; h.edad += dt
    if (h.z > 0) { h.z = Math.max(0, h.z - h.vz * dt); h.x += (h.vx + Math.sin(h.edad * 2.6 + h.f) * 12) * dt } else h.suelo += dt
    if (h.suelo > 5 || h.x < cx - 200 || h.x > cx + W + 200 || h.y < cy - 200 || h.y > cy + H + 200) { L.splice(i, 1); continue }
    if (h.z > 0) continue
    const r = h.R[h.k]; ctx.globalAlpha = Math.min(1, (5 - h.suelo) / 1.5); ctx.drawImage(h.img, r[0], r[1], r[2], r[3], Math.round(h.x), Math.round(h.y), r[2], r[3])
  }
  ctx.globalAlpha = 1
}
function hojasAlAire(I) { // las que todavía caen, encima de todo; cambian de vuelta cada poco (parece que giran)
  for (const h of A.hojasCaen || []) {
    if (h.z <= 0) continue
    const r = h.R[(h.k + Math.floor(h.edad / 0.22)) % h.R.length]
    ctx.globalAlpha = 0.18; ctx.fillStyle = '#1a1a10'; ctx.fillRect(Math.round(h.x), Math.round(h.y) + 1, 2, 1); ctx.globalAlpha = 1
    ctx.drawImage(h.img, r[0], r[1], r[2], r[3], Math.round(h.x), Math.round(h.y - h.z), r[2], r[3])
  }
}
// «Mi equipo» en el modo jugar (donde ORI no está): Darlan frente a su casa, pintado con el mismo motor en un lienzo pequeño,
// así la estación, la hora y el clima que se elijan con las cintas se ven ahí mismo. Pide prestados el lienzo y la cámara y los devuelve.
// para el retrato: la casilla de pasto pleno más cercana a la puerta de la granja (sin árboles ni muros), en px
let sitioFoto = null
function buscaSitioFoto() {
  const [dx, dy] = puerta(CASAS[0]), libreAqui = (x, y) => !solidos.some(([a, b, c, d]) => x + 12 > a && x - 12 < c && y + 4 > b && y - 18 < d)
  let mejor = null, md = Infinity
  for (let y = dy + 1; y <= dy + 7; y += 0.5) for (let x = dx - 8; x <= dx + 8; x += 0.5) {
    let ok = true
    for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1 && ok; i++) ok = esPasto(Math.floor(x) + i, Math.floor(y) + j)
    if (!ok || !libreAqui(x * T, y * T)) continue
    const d = (x - dx) ** 2 + (y - dy) ** 2 * 1.5
    if (d < md) { md = d; mejor = [x * T, y * T] }
  }
  return mejor || [dx * T, dy * T + 30]
}
function fotoPueblo(lienzo, { dir = 'abajo', anda = false } = {}) {
  if (!suelos[0]) return
  sitioFoto ||= buscaSitioFoto()
  const g = gente[0], cvP = cv, ctxP = ctx, cam = [juego.camx, juego.camy], modo = juego.modo, pesca = juego.pesca
  const guarda = { x: g.x, y: g.y, dir: g.dir, anda: g.anda, corre: g.corre, accion: g.accion, alfa: g.alfa, duerme: g.duerme, nada: g.nada, emote: g.emote, t: g.t }
  const [px, fy] = sitioFoto
  try {
    cv = lienzo; ctx = lienzo.getContext('2d'); ctx.imageSmoothingEnabled = false
    Object.assign(g, { x: px, y: fy, dir, anda, corre: false, accion: '', alfa: 1, duerme: false, nada: false, emote: null, t: performance.now() / 1000 })
    juego.camx = px; juego.camy = fy - (lienzo.height / 2 - 10); juego.modo = 'fuera'; juego.pesca = null
    dibujaFuera()
  } finally { cv = cvP; ctx = ctxP; Object.assign(g, guarda); juego.camx = cam[0]; juego.camy = cam[1]; juego.modo = modo; juego.pesca = pesca }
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
  for (const b of A.bichitos) if ((b.k === 'oruga' ? eo < 2 : eo === 0 || eo === 2) && !(b.vuelve > t) && vis(b.x, b.y)) lista.push({ y: b.y - 1, tipo: 'bichito', b })
  if (eo < 3) for (const c of cultivos) if (vis(c.x, c.y)) lista.push({ y: c.y, tipo: 'cult', c })
  // ranas y grillos van en el suelo: se ordenan por profundidad con personas y animales (antes salían encima de todo)
  if (eo < 2 && I.rana) for (const n of A.ranas) if (vis(n.x, n.y, 20)) lista.push({ y: n.y - 2, tipo: 'rana', n })
  if (eo < 3 && I.grillo) for (const q of A.grillos || []) if (!(q.vuelve > t) && vis(q.x, q.y)) lista.push({ y: q.y - 2, tipo: 'grillo', q })
  for (const o of objetos) if (vis(o.x, o.y)) { if (o.tipo === 'muneco' && eo !== 3) continue; lista.push(o) }
  for (const a of animales) if (vis(a.x, a.y)) lista.push({ y: a.y - (BESTIARIO[a.tipo].nada ? 8 : 0) + (a.vuelo?.z > 10 ? 1e5 : 0), tipo: 'animal', a }) // en el aire, encima de todo
  for (const g of gente) if (!g.enLinea && vis(g.x, g.y)) lista.push({ y: g.y, tipo: 'persona', g })
  if (juego.modo !== 'fondo') for (const r of remotos.values()) if (r.z === 'fuera' && vis(r.x, r.y)) lista.push({ y: r.y, tipo: 'persona', g: r }) // jugadores en línea
  if (juego.pesca && juego.modo === 'fuera') lista.push({ y: juego.pesca.fase === 'saca' ? gente[0].y + 0.1 : juego.pesca.by - 2, tipo: 'boya' }) // pescando en el lago o el estanque
  const deDia = !esNoche() && vivo.lluvia < 0.5
  for (const b of A.bicis || []) if (b.alfa > 0 && vis(b.x, b.y)) lista.push({ y: b.y, tipo: 'bici', b })
  for (const m of monturasAqui('fuera')) if (vis(m.x, m.y)) lista.push({ y: m.y, tipo: 'biciSola', b: m }) // mi bici y el caballo, quietos
  hojasAlSuelo(I, eo, cx, cy, W, H, t)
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
      case 'spr': { const fr = o.anim && !calmo ? Math.floor(t * o.anim[1]) % o.anim[0] : 0; if (o.espejo) { ctx.save(); ctx.translate(o.x * 2, 0); ctx.scale(-1, 1) } ctx.drawImage(eo === 3 && o.inv ? o.inv : o.img, o.sx + fr * o.w, o.sy, o.w, o.h, o.x - o.ax, o.y - o.ay, o.w, o.h); if (o.espejo) ctx.restore(); break }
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
      case 'boya': dibujaBoya(t); break
      case 'biciSola': dibujaMonturaSola(o.b); break
      case 'cuerda': if (A.cuerdaJunta && I.cuerda) { const fr = calmo ? 0 : Math.floor(t * 8) % 8; sombra(o.x - 22, o.y, 5); sombra(o.x, o.y, 5); sombra(o.x + 22, o.y, 5); ctx.drawImage(I.cuerda, fr * 80, 0, 80, 32, o.x - 40, o.y - 27, 80, 32) } break
    }
  }
  // partículas por estación: hojas (pétalos en primavera) que se desprenden de los árboles a la vista; la nieve, de todo el cielo
  hojasAlAire(I)
  if (eo === 3) for (const s of copos.slice(0, Math.ceil(copos.length * densidad(W, H)))) { const y = cy + ((s.y * H + t * 14 * s.v) % H), x = cx + ((s.x * W + Math.sin(t * 0.8 + s.f) * 10 + t * 4) % W); ctx.fillStyle = s.c > 0.7 ? '#fff' : 'rgba(255,255,255,.75)'; ctx.fillRect(Math.round(x), Math.round(y), s.c > 0.85 ? 2 : 1, s.c > 0.85 ? 2 : 1) }
  if (juego.modo === 'fuera') { const [px, py] = puertaGranja(); marca(px, py - 30, t, cercaDe?.id === 'puerta') }
  // colmenas colgando y abejas zumbando alrededor de algunos árboles (primavera y verano, de día)
  if (eo < 2 && deDia) for (const a of A.abejas || []) {
    if (!vis(a.x, a.y)) continue
    if (a.colmena && I.colmena) ctx.drawImage(I.colmena, (Math.floor(t * 4 + a.f) % 7) * 16, 0, 16, 32, a.x + 3, a.y - 34, 16, 32)
    if (I.abejas && !(a.vuelve > t)) for (let k = 0; k < 3; k++) { const u = t * (1.6 + k * 0.4) + a.f + k * 2.1, bx = a.x + Math.cos(u) * (10 + k * 3), by = a.y - 28 + Math.sin(u * 1.7) * 6; ctx.drawImage(I.abejas, (Math.floor(t * 12 + k) % 4) * 16, 0, 16, 16, Math.round(bx) - 8, Math.round(by) - 8, 16, 16) }
  }
  if (eo < 2 && I.mariposa0 && vivo.lluvia < 0.3) for (const m of mariposas) { if (m.vuelve > t || m.x < cx - 10 || m.x > cx + W || m.y < cy - 10 || m.y > cy + H) continue; const fr = Math.floor(t * 10 + m.f) % 7; ctx.drawImage(I.mariposa0, fr * 16, m.fila * 16, 16, 16, Math.round(m.x) - 8, Math.round(m.y) - 8, 16, 16) }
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
