// Interior de la casa de la granja (Farm RPG - Tiny Asset Pack): cuatro cuartos armados con losetas y muebles del paquete.
// Exporta el plano, el lienzo pintado y la lista de muebles (con su huella para chocar) y de puntos para interactuar.
import { lienzo, datos, T } from './teselas.js'
const enc = (s) => s.replace(/,/g, '').split('/').map(encodeURIComponent).join('/')
const PACK = '/pueblo/farm/'
const img = window.__img || ((u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { console.warn('No cargó', u); ok(null) }; i.src = u }))
const cargar = (u) => img(PACK + enc(u))
const IN = 'Objects/Interior/'
const HOJAS = {
  casa: 'Tileset/Tileset House.png', p1: IN + 'Part 1 copiar.png', p2: IN + 'Part 2 copiar.png', p11: IN + 'Part 11 copiar.png', otros: IN + 'Others.png',
  cortinas: IN + 'Doors, windows and curtains.png', sillas: IN + 'Chairs.png', comodas: IN + 'Dressers.png', mesas: IN + 'Tables and desks.png', ropero: IN + 'Closet.png',
  sofas: IN + 'Sofa and armchair.png', chimenea: IN + 'Fireplace.png', camas: IN + 'Beds.png', gatos: IN + 'cats furniture.png', navidad: IN + 'Xmas.png',
  olla: 'Objects/Work Benches/Kitchen pot.png', vela: IN + 'candle.png', cocina: IN + 'Part 9 copiar.png', tablon: 'Objects/Exterior/Notice Boards.png',
  // casas nuevas: cripta (mazmorra), gallinero (granero), herrería, templo, velas, cristales y columnas del bosque, heno y peces de adorno
  mazmorra: 'Tileset/Dungeon tileset.png', granero: 'Tileset/Barn tileset.png', herrero: IN + 'Blacksmith.png', templo: IN + 'Temple.png', velas: IN + 'Candle 1.png',
  cristales: 'Objects/Exterior/Deep Forest/Decor.png', columna: 'Objects/Exterior/Deep Forest/Stone Column.png', heno: 'Objects/Exterior/Hay Bales.png',
  pez1: 'Icons/Fish/Sea/Red Snapper.png', pez2: 'Icons/Fish/Sea/Salmon.png', pez3: 'Icons/Fish/Sea/Albacore.png',
  // la cámara del jefe (misión «El bucle infinito»): el arco de raíces por el que se llega y el ojo (Ren Kronen, «Animated Pixel Bosses»)
  raices: 'Objects/Exterior/Deep Forest/Root portal.png', jefeQuieto: 'Enemy/Boss/eye_stalker_idle.png', jefeAtaca: 'Enemy/Boss/eye_stalker_attack.png',
}

// ============ plano (36 × 25 losetas) ============
// # pared vista desde arriba · letras minúsculas = cara de la pared del cuarto · mayúsculas = piso del cuarto
// K cocina, E estudio, S sala, D dormitorio, P pasillo/puertas
export const PLANO = [
  '####################################',
  '#kkkkkkkkkkkkkkk#eeeeeeeeeeeeeeeeee#',
  '#kkkkkkkkkkkkkkk#eeeeeeeeeeeeeeeeee#',
  '#kkkkkkkkkkkkkkk#eeeeeeeeeeeeeeeeee#',
  '#KKKKKKKKKKKKKKK#EEEEEEEEEEEEEEEEEE#',
  '#KKKKKKKKKKKKKKK#EEEEEEEEEEEEEEEEEE#',
  '#KKKKKKKKKKKKKKK#EEEEEEEEEEEEEEEEEE#',
  '#KKKKKKKKKKKKKKK#EEEEEEEEEEEEEEEEEE#',
  '#KKKKKKKKKKKKKKKPEEEEEEEEEEEEEEEEEE#',
  '#KKKKKKKKKKKKKKKPEEEEEEEEEEEEEEEEEE#',
  '#KKKKKKKKKKKKKKK#EEEEEEEEEEEEEEEEEE#',
  '#KKKKKKKKKKKKKKK#EEEEEEEEEEEEEEEEEE#',
  '#######PP###############PP#########',
  '#ssssssPPsssssss#dddddddPPddddddddd#',
  '#ssssssPPsssssss#dddddddPPddddddddd#',
  '#ssssssPPsssssss#dddddddPPddddddddd#',
  '#SSSSSSSSSSSSSSS#DDDDDDDDDDDDDDDDDD#',
  '#SSSSSSSSSSSSSSS#DDDDDDDDDDDDDDDDDD#',
  '#SSSSSSSSSSSSSSSPDDDDDDDDDDDDDDDDDD#',
  '#SSSSSSSSSSSSSSSPDDDDDDDDDDDDDDDDDD#',
  '#SSSSSSSSSSSSSSS#DDDDDDDDDDDDDDDDDD#',
  '#SSSSSSSSSSSSSSS#DDDDDDDDDDDDDDDDDD#',
  '#SSSSSSSSSSSSSSS#DDDDDDDDDDDDDDDDDD#',
  '#SSSSSSSSSSSSSSS#DDDDDDDDDDDDDDDDDD#',
  '#######PP###########################',
].map((f) => f.padEnd(36, '#'))
export const AN = 36, AL = PLANO.length
const esPared = (c) => c === '#'
const esCara = (c) => c >= 'a' && c <= 'z'
export const ENTRADA = { x: 8 * T, y: 24 * T - 6 } // al cruzar la puerta de abajo se sale al pueblo

// estilo de cada cuarto: piso (losetas de la hoja de la casa, se alternan) y papel tapiz (columna base del grupo de 4 y filas de la pared)
const ESTILO = {
  k: { piso: [[23, 0], [24, 0]], ajedrez: true, pared: 25, filas: [10, 11, 23] },
  e: { piso: [[19, 0], [20, 0], [21, 0], [22, 0]], pared: 37, filas: [10, 11, 23] },
  s: { piso: [[17, 0]], pared: 1, filas: [10, 11, 23] },
  d: { piso: [[25, 0], [26, 0]], ajedrez: true, pared: 29, filas: [16, 17, 23] },
}
const cuartoDe = (c) => (c === 'P' ? null : c.toLowerCase())

// ============ muebles ============
// [hoja, x, y, ancho, alto] en píxeles de la hoja; se colocan con su base (abajo al centro) en la loseta (tx, ty) del plano
// opciones: pared (va colgado, sin choque) · suelo (alfombra, se dibuja primero) · huella [ancho, alto] en losetas para chocar
const M = (hoja, r, tx, ty, op = {}) => ({ hoja, r, tx, ty, ...op })
const MUEBLES = [
  // ----- cocina (servicios) -----
  M('cocina', [0, 72, 96, 40], 4, 5.6, { huella: [6, 2] }), // mesones con lavaplatos y cajones
  M('cocina', [128, 16, 16, 32], 7.6, 5.4, { caja: true, huella: [1, 1] }), M('cocina', [128, 93, 16, 19], 8.7, 5.4, { huella: [1, 1] }),
  M('olla', [32, 0, 32, 32], 14.2, 5.6, { caja: true, huella: [2, 1], anima: [32, 4] }),
  M('mesas', [224, 225, 63, 30], 8, 9.4, { huella: [4, 1] }), M('p11', [84, 117, 70, 40], 8, 10.9, { suelo: true }),
  M('sillas', [128, 0, 16, 32], 6.5, 8.3, { caja: true }), M('sillas', [128, 0, 16, 32], 9.5, 8.3, { caja: true }),
  M('sillas', [144, 0, 16, 32], 6.5, 10.6, { caja: true }), M('sillas', [144, 0, 16, 32], 9.5, 10.6, { caja: true }),
  M('p1', [210, 115, 12, 13], 7.3, 8.9, { z: 0.6 }), M('p1', [241, 115, 13, 13], 8.9, 8.9, { z: 0.6 }),
  M('p1', [196, 11, 9, 21], 11.4, 5.2, { huella: [1, 1] }), M('p1', [180, 14, 9, 18], 12, 5.2, {}),
  M('p1', [37, 0, 20, 16], 13.5, 2.5, { pared: true }), M('p1', [161, 2, 13, 13], 8.5, 2.3, { pared: true }),
  M('p1', [96, 154, 48, 21], 14, 11.7, { huella: [2, 1] }), M('p1', [1, 160, 11, 16], 1.6, 11.7, { huella: [1, 1] }),
  // ----- estudio (proyectos) -----
  M('otros', [1, 46, 30, 34], 18.1, 4.9, { huella: [2, 1] }),
  M('mesas', [136, 200, 51, 20], 21.3, 5.5, { huella: [3, 1] }), M('p2', [135, 72, 50, 24], 21.3, 5.1, { z: 0.6 }), // tres pantallas de frente, con teclado (la silla mira hacia ellas)
  M('mesas', [136, 200, 51, 20], 26, 5.5, { huella: [3, 1] }), M('p2', [69, 72, 20, 16], 26, 4.75, { z: 0.8 }), M('p2', [69, 89, 16, 6], 26, 5.2, { z: 0.8 }),
  M('mesas', [136, 200, 51, 20], 30.7, 5.5, { huella: [3, 1] }), M('p2', [69, 72, 20, 16], 30.7, 4.75, { z: 0.8 }), M('p2', [69, 89, 16, 6], 30.7, 5.2, { z: 0.8 }),
  M('sillas', [16, 32, 16, 32], 21.3, 6.7, { caja: true }), M('sillas', [16, 64, 16, 32], 26, 6.7, { caja: true }), M('sillas', [80, 64, 16, 32], 30.7, 6.7, { caja: true }),
  M('mesas', [136, 200, 51, 20], 26, 10.3, { huella: [3, 1] }), M('p2', [69, 72, 20, 16], 26, 9.55, { z: 0.8 }), M('p2', [69, 89, 16, 6], 26, 10, { z: 0.8 }),
  M('sillas', [16, 0, 16, 32], 26, 11.6, { caja: true }),
  M('p2', [0, 96, 16, 48], 33.6, 5.6, { huella: [1, 1] }), M('p2', [20, 96, 7, 16], 23.3, 5.2, { z: 0.6 }),
  M('tablon', [1, 5, 30, 27], 24, 3.4, { pared: true }), M('p1', [18, 17, 12, 15], 20.5, 2.6, { pared: true }), M('p1', [161, 2, 13, 13], 34, 2.4, { pared: true }),
  M('p11', [4, 165, 70, 40], 26, 9.4, { suelo: true }),
  M('sofas', [162, 11, 29, 20], 19.4, 11.7, { huella: [2, 1] }), M('p1', [1, 160, 11, 16], 34, 11.7, { huella: [1, 1] }), M('p1', [65, 158, 14, 17], 21.4, 11.7, { huella: [1, 1] }),
  // ----- sala (sobre mí + contacto) -----
  M('chimenea', [34, 6, 28, 42], 4, 16.4, { huella: [2, 1] }), M('p1', [81, 42, 11, 22], 1.6, 16.6, { huella: [1, 1] }),
  M('p1', [145, 3, 13, 29], 6.6, 16.4, { huella: [1, 1] }),
  M('otros', [81, 48, 30, 32], 11, 16.5, { huella: [2, 1] }), M('otros', [34, 91, 29, 20], 14, 16.6, { huella: [2, 1] }),
  M('p1', [7, 128, 33, 16], 2.05, 14.6, { pared: true }),
  M('p11', [4, 117, 70, 40], 6.5, 21.4, { suelo: true }),
  M('sofas', [2, 11, 29, 20], 6.5, 19.3, { huella: [2, 1] }), M('p1', [183, 100, 18, 12], 6.5, 21, { huella: [1, 1] }),
  M('sofas', [136, 107, 17, 20], 3.4, 21.6, { huella: [1, 1] }), M('sofas', [136, 107, 17, 20], 9.6, 21.6, { huella: [1, 1] }),
  M('p1', [115, 123, 9, 21], 15.3, 18, {}),
  M('comodas', [2, 98, 27, 12], 14, 21.6, { huella: [2, 1] }), M('p1', [179, 53, 12, 11], 13.6, 21.2, { z: 0.6 }), M('p1', [244, 85, 9, 11], 14.5, 21.2, { z: 0.6 }),
  M('p1', [96, 154, 48, 21], 2.5, 23.7, { huella: [2, 1] }), M('p1', [1, 160, 11, 16], 14.8, 23.7, { huella: [1, 1] }),
  M('p11', [167, 136, 33, 18], 8, 23.9, { suelo: true }), // tapete de la entrada
  // ----- dormitorio (tecnologías) -----
  M('ropero', [32, 304, 32, 32], 19, 16.9, { caja: true, huella: [2, 1] }), M('ropero', [64, 304, 48, 32], 22, 16.9, { caja: true, huella: [3, 1] }),
  M('mesas', [136, 200, 51, 20], 28, 16.9, { huella: [3, 1] }), M('p2', [4, 10, 24, 20], 28, 16.4, { z: 0.6 }),
  M('camas', [7, 269, 33, 34], 31.6, 18.6, { huella: [2, 2] }), M('p1', [152, 74, 17, 22], 32.1, 18.2, { z: 0.6 }), // osito en la almohada derecha (en la izquierda duerme Darlan)
  M('comodas', [34, 98, 27, 12], 33.9, 16.9, { huella: [1, 1] }), M('p1', [66, 3, 11, 12], 33.9, 16.4, { z: 0.6 }),
  M('p11', [84, 165, 70, 40], 28, 22, { suelo: true }), M('mesas', [6, 230, 22, 20], 28, 21, { huella: [1, 1] }), M('p1', [65, 158, 14, 17], 28, 20.4, { z: 0.7 }),
  M('gatos', [4, 1, 22, 31], 18.2, 23.7, { huella: [1, 1] }), M('gatos', [99, 11, 24, 20], 20, 23.7, { huella: [1, 1] }), M('gatos', [290, 6, 12, 9], 21.5, 23.6, {}),
  M('sofas', [168, 107, 17, 20], 33.8, 21.5, { huella: [1, 1] }), M('p1', [1, 160, 11, 16], 34, 23.7, { huella: [1, 1] }), M('p1', [113, 42, 11, 22], 17.45, 16.8, { huella: [1, 1] }),
  M('p1', [129, 16, 11, 16], 33.6, 14.4, { pared: true }), M('p1', [1, 66, 14, 14], 26.9, 14.4, { pared: true }),
]

// puntos para interactuar: la sección del portafolio que abre cada uno
export const PUNTOS = [
  { x: 8, y: 9.4, id: 'servicios', titulo: 'Recetario de servicios' },
  // las computadoras: cualquiera se enciende y muestra el escritorio con todos los proyectos (con el suyo marcado)
  { x: 21.3, y: 7, id: 'pc', proyecto: 'mercaderismo', titulo: 'Computadora', verbo: 'Encender' },
  { x: 26, y: 7, id: 'pc', proyecto: 'mintakarq', titulo: 'Computadora', verbo: 'Encender' },
  { x: 30.8, y: 7, id: 'pc', proyecto: 'marcacion', titulo: 'Computadora', verbo: 'Encender' },
  { x: 26, y: 11.8, id: 'pc', proyecto: 'rigeltrace', titulo: 'Computadora', verbo: 'Encender' },
  { x: 4, y: 17.4, id: 'sobre-mi', titulo: 'Sobre mí' },
  { x: 14, y: 20, id: 'contacto', titulo: 'Contacto' },
  { x: 11, y: 17.4, id: 'tecnologias', titulo: 'Estantería', verbo: 'Sacar «Mi equipo»' }, // el libro de tecnologías sale de la estantería de la sala
  { x: 29.8, y: 18.6, id: 'cama', titulo: 'Mi cama', verbo: 'Dormir' },
]

// ============ casa de Nathaly (25 × 13): sala con chimenea y árbol de Navidad, y su cuarto rosado con las cosas de Kirara ============
const PLANO_N = [
  '#########################',
  '#sssssssssss#ddddddddddd#',
  '#sssssssssss#ddddddddddd#',
  '#sssssssssss#ddddddddddd#',
  '#SSSSSSSSSSS#DDDDDDDDDDD#',
  '#SSSSSSSSSSS#DDDDDDDDDDD#',
  '#SSSSSSSSSSSPDDDDDDDDDDD#',
  '#SSSSSSSSSSSPDDDDDDDDDDD#',
  '#SSSSSSSSSSS#DDDDDDDDDDD#',
  '#SSSSSSSSSSS#DDDDDDDDDDD#',
  '#SSSSSSSSSSS#DDDDDDDDDDD#',
  '#SSSSSSSSSSS#DDDDDDDDDDD#',
  '#####PP##################',
]
const ESTILO_N = {
  s: { piso: [[19, 0], [20, 0], [21, 0], [22, 0]], pared: 17, filas: [6, 7, 23] },
  d: { piso: [[27, 0], [28, 0]], ajedrez: true, pared: 21, filas: [12, 13, 23] },
}
const MUEBLES_N = [
  // ----- sala -----
  M('chimenea', [62, 208, 36, 48], 3, 4.6, { caja: true, huella: [2, 1] }), // chimenea con guirnalda y medias
  M('navidad', [32, 48, 32, 48], 9.5, 5.2, { caja: true, huella: [2, 1] }), // árbol decorado
  M('navidad', [80, 64, 16, 16], 8.2, 5.6, { caja: true }), M('navidad', [80, 32, 16, 16], 10.8, 5.5, { caja: true }), M('navidad', [144, 64, 16, 16], 9.6, 5.9, { caja: true }),
  M('p11', [160, 72, 34, 28], 6, 9.6, { caja: true, suelo: true }), // alfombra redonda rosada
  M('sofas', [34, 11, 29, 20], 6, 7.6, { huella: [2, 1] }), M('p1', [183, 100, 18, 12], 6, 9.4, { huella: [1, 1] }),
  M('sofas', [168, 107, 17, 20], 3.2, 9.8, { huella: [1, 1] }), M('sofas', [168, 107, 17, 20], 8.8, 9.8, { huella: [1, 1] }),
  M('navidad', [176, 96, 16, 16], 1.6, 6.2, { caja: true, huella: [1, 1] }), // muñequito de nieve
  M('p1', [1, 160, 11, 16], 1.6, 11.7, { huella: [1, 1] }),
  M('gatos', [32, 64, 32, 32], 10.4, 11.7, { caja: true, huella: [1, 1] }), // rascador rosado de Kirara
  M('gatos', [288, 0, 16, 16], 8.6, 11.6, { caja: true }), // platitos
  M('p11', [168, 166, 36, 24], 6, 12, { caja: true, suelo: true }), // tapete de la entrada
  // ----- cuarto -----
  M('camas', [292, 262, 40, 44], 19.5, 6.4, { caja: true, huella: [2, 2] }),
  M('comodas', [34, 98, 27, 12], 22.2, 4.9, { huella: [1, 1] }), M('p1', [66, 3, 11, 12], 22.2, 4.4, { z: 0.6 }),
  M('ropero', [64, 304, 48, 32], 15, 4.9, { caja: true, huella: [3, 1] }),
  M('navidad', [80, 144, 16, 16], 17.4, 4.9, { caja: true, huella: [1, 1] }), // arbolito en maceta
  M('p11', [164, 198, 42, 26], 19, 9.4, { caja: true, suelo: true }),
  M('gatos', [96, 0, 32, 32], 14.6, 11.6, { caja: true }), // camita de Kirara
  M('gatos', [192, 0, 32, 32], 22.3, 11.7, { caja: true, huella: [1, 1] }), // casita de Kirara
  M('sofas', [168, 107, 17, 20], 22.3, 8.6, { huella: [1, 1] }),
  M('p1', [1, 160, 11, 16], 13.6, 4.9, { huella: [1, 1] }), M('p1', [1, 66, 14, 14], 17.4, 2.6, { pared: true }),
]
const L = (cara, texto) => ({ quien: 'darlan', cara, texto })
const PUNTOS_N = [
  { x: 9.5, y: 6.4, id: 'cosa', titulo: 'Árbol de Navidad', lineas: [L('feliz', 'Nathaly deja su árbol armado todo el año.'), L('risa', 'Dice que así en su casa siempre es diciembre.')] },
  { x: 14.6, y: 10.6, id: 'cosa', titulo: 'Camita de Kirara', lineas: [L('risa', 'La camita de Kirara. Aunque ella prefiere dormir en la cama de Nathaly.')] },
]

// ============ casas nuevas: torre del mago, casa del pescador, cripta, gallinero y las casas de los vecinos ============
// quien habla en cada casa: retrato y nombre (los del pack vienen hechos; la bruja se arma con capas, ver personajes.js)
const H = (quien, cara, texto) => ({ quien, cara, texto })
const D = (cara, texto) => ({ quien: 'darlan', cara, texto })
const cuarto = (an, al, caras, puerta) => { // un cuarto: paredes, `caras` filas de pared al fondo y la puerta abajo (columnas `puerta`)
  const f = ['#'.repeat(an)]
  for (let y = 1; y < al - 1; y++) f.push('#' + (y <= caras ? 's' : 'S').repeat(an - 2) + '#')
  f.push([...'#'.repeat(an)].map((c, x) => (puerta.includes(x) ? 'P' : c)).join(''))
  return f
}

// ----- torre del mago (la bruja Selene) -----
const MUEBLES_MAGO = [
  M('otros', [1, 45, 31, 34], 2.6, 4.9, { caja: true, huella: [2, 1] }), M('otros', [40, 44, 34, 35], 4.8, 4.9, { caja: true, huella: [2, 1] }),
  M('olla', [32, 0, 32, 32], 7.5, 5.7, { caja: true, huella: [2, 1], anima: [32, 4] }), // el caldero
  M('otros', [82, 44, 31, 35], 10.3, 4.9, { caja: true, huella: [2, 1] }),
  M('cristales', [16, 8, 16, 24], 12.4, 4.9, { caja: true, huella: [1, 1] }), M('cristales', [64, 8, 16, 24], 13.5, 4.9, { caja: true, huella: [1, 1] }),
  M('p1', [160, 0, 16, 16], 7.5, 2.5, { caja: true, pared: true }), M('p1', [128, 0, 48, 16], 11.4, 2.6, { caja: true, pared: true }),
  M('p11', [84, 165, 70, 40], 4.6, 10, { suelo: true }),
  M('mesas', [136, 200, 51, 20], 10.5, 8.6, { huella: [3, 1] }),
  M('p1', [224, 80, 16, 16], 9.8, 8.1, { caja: true, z: 0.6 }), M('p1', [240, 80, 16, 16], 11, 8.1, { caja: true, z: 0.6 }), M('p1', [256, 80, 16, 16], 11.6, 8.1, { caja: true, z: 0.6 }),
  M('sillas', [16, 0, 16, 32], 10.5, 9.8, { caja: true }),
  M('velas', [0, 0, 16, 32], 1.6, 10.8, { caja: true, huella: [1, 1], anima: [16, 3] }), M('velas', [0, 0, 16, 32], 13.4, 10.8, { caja: true, huella: [1, 1], anima: [16, 3] }),
  M('p1', [128, 128, 16, 24], 13.4, 8, { caja: true }), // la escoba, apoyada en la pared
  M('p1', [96, 148, 16, 30], 1.6, 7.6, { caja: true, huella: [1, 1] }), M('p1', [128, 148, 16, 30], 1.6, 8.8, { caja: true, huella: [1, 1] }),
]
const PUNTOS_MAGO = [
  { x: 5, y: 8.4, id: 'cosa', titulo: 'Selene', verbo: 'Hablar', mision: 'bruja', lineas: [
    H('bruja', 'feliz', '¡Un visitante! Pasa, pasa. Soy Selene, la bruja de este bosque. Y no toques el caldero, que está de mal humor.'),
    D('normal', 'Mucho gusto. ¿Qué estás preparando?'),
    H('bruja', 'normal', 'Un hechizo de luz. Los hechizos son como recetas: si cambias un paso de orden… ¡puf! Sale humo morado.'),
    D('risa', 'Eso me pasa con el código todos los días.'),
    H('bruja', 'sorpresa', '¿Código? Las brujas y los programadores no somos tan distintos. Si algún día encuentras algo raro en la cripta del bosque, ven a contármelo.')] },
  { x: 7.5, y: 6.6, id: 'cosa', titulo: 'Caldero', lineas: [D('sorpresa', 'Burbujea verde y huele a menta… y a calcetín.'), D('risa', 'Mejor no pregunto qué lleva.')] },
  { x: 10.5, y: 9.6, id: 'cosa', titulo: 'Libro de hechizos', lineas: [D('normal', '«Hechizo de luz: repetir tres veces, si la luna está llena; si no, esperar.»'), D('risa', 'Es un if dentro de un for. Selene programa sin saberlo.')] },
]

// ----- casa del pescador (Jack, el pirata retirado) -----
const MUEBLES_PESCADOR = [
  M('camas', [7, 269, 33, 34], 12.4, 6.6, { huella: [2, 2] }),
  M('ropero', [64, 304, 48, 32], 8.6, 4.9, { caja: true, huella: [3, 1] }),
  M('otros', [82, 44, 31, 35], 4.8, 4.9, { caja: true, huella: [2, 1] }),
  M('p1', [96, 40, 16, 25], 1.6, 5.1, { caja: true, huella: [1, 1] }),
  M('pez1', [0, 0, 16, 16], 2.6, 2.6, { caja: true, pared: true }), M('pez2', [0, 0, 16, 16], 4.6, 2.5, { caja: true, pared: true }), M('pez3', [0, 0, 16, 16], 6.6, 2.6, { caja: true, pared: true }),
  M('p11', [4, 117, 70, 40], 7, 9.7, { suelo: true }),
  M('mesas', [6, 229, 22, 21], 4, 8.2, { caja: true, huella: [2, 1] }),
  M('sillas', [160, 0, 16, 32], 2.6, 8.3, { caja: true }), M('sillas', [176, 0, 16, 32], 5.4, 8.3, { caja: true }), // miran a la mesa
  M('herrero', [200, 64, 32, 32], 1.8, 9.8, { caja: true, huella: [1, 1] }), // barril con arpones
  M('p1', [1, 160, 11, 16], 13.4, 9.7, { huella: [1, 1] }),
]
const PUNTOS_PESCADOR = [
  { x: 9, y: 8.2, id: 'cosa', titulo: 'Jack', verbo: 'Hablar', mision: 'pirata', lineas: [
    H('pirata', 'feliz', '¡Arr! Un marinero de tierra firme. Soy Jack. La casa es del pescador, pero me deja quedarme cuando el mar se pone bravo.'),
    D('sorpresa', '¿Eres pirata de verdad?'),
    H('pirata', 'guino', 'Retirado. Ahora solo busco tesoros en la arena… y bugs en mis mapas del tesoro. Una X mal puesta y cavas en el lugar equivocado.'),
    H('pirata', 'piensa', 'Dicen que en la cripta del bosque hay una puerta que nadie ha podido abrir. Si la abres, avísale a este viejo lobo de mar.')] },
  { x: 4.6, y: 3.6, id: 'cosa', titulo: 'Peces disecados', lineas: [D('normal', 'Los peces más grandes que ha pescado el pescador.'), D('risa', 'O eso dice él. El salmón parece de juguete.')] },
]

// ----- cripta: escalera abajo, columnas, guardianes de armadura y una puerta sellada al fondo -----
const MUEBLES_CRIPTA = [
  M('mazmorra', [16, 176, 48, 16], 9.5, 14, { suelo: true }), // la escalera por la que se baja (y se sube)
  M('templo', [104, 20, 32, 40], 9.5, 8, { caja: true, suelo: true }), M('templo', [104, 20, 32, 40], 9.5, 10.5, { caja: true, suelo: true }), M('templo', [104, 20, 32, 40], 9.5, 13, { caja: true, suelo: true }),
  M('templo', [144, 0, 48, 60], 9.5, 3.9, { caja: true, huella: [3, 1] }), // la puerta sellada
  M('templo', [21, 40, 38, 22], 9.5, 5.3, { caja: true, huella: [3, 1] }), // cordón delante de la puerta
  M('columna', [8, 13, 17, 49], 4, 4.9, { huella: [1, 1] }), M('columna', [8, 13, 17, 49], 15, 4.9, { huella: [1, 1] }),
  M('columna', [8, 13, 17, 49], 4, 10.5, { huella: [1, 1] }), M('columna', [8, 13, 17, 49], 15, 10.5, { huella: [1, 1] }),
  M('herrero', [49, 68, 15, 28], 6.6, 4.8, { caja: true, huella: [1, 1] }), M('herrero', [65, 68, 15, 28], 12.4, 4.8, { caja: true, huella: [1, 1] }), // guardianes
  M('templo', [63, 45, 17, 28], 9.5, 7.6, { caja: true, huella: [1, 1] }), // atril con el libro antiguo
  M('herrero', [208, 6, 16, 26], 2.2, 12.6, { caja: true, huella: [1, 1] }), M('herrero', [224, 12, 16, 20], 16.8, 12.6, { caja: true, huella: [1, 1] }),
  M('velas', [0, 0, 16, 32], 2, 4.7, { caja: true, huella: [1, 1], anima: [16, 3] }), M('velas', [0, 0, 16, 32], 17, 4.7, { caja: true, huella: [1, 1], anima: [16, 3] }),
  M('cristales', [48, 8, 16, 24], 2, 8.4, { caja: true, huella: [1, 1] }), M('cristales', [48, 8, 16, 24], 17, 8.4, { caja: true, huella: [1, 1] }),
]
const PUNTOS_CRIPTA = [
  { x: 9.5, y: 8.6, id: 'cosa', titulo: 'Libro antiguo', verbo: 'Leer', mision: 'libro', lineas: [
    D('sorpresa', 'Un libro de piedra. Las páginas tienen algo que parece… ¿pseudocódigo?'),
    D('normal', '«mientras (sello == cerrado) { esperar(heroe) }»'),
    D('risa', 'Alguien aquí programaba en piedra. Y dejó un bucle infinito.')] },
  { x: 9.5, y: 6.4, id: 'cosa', titulo: 'Puerta sellada', mision: 'puerta', lineas: [
    D('serio', 'Una puerta con un sello que brilla. Del otro lado se oye algo enorme respirando…'),
    D('timida', 'Mejor vuelvo cuando esté más preparado.')] },
  { x: 2.2, y: 13.4, id: 'cosa', titulo: 'Cofre', mision: 'cofre', lineas: [D('normal', 'Cerrado con un candado oxidado. Tiene grabado un 404.'), D('risa', 'Tesoro no encontrado.')] },
]

// ----- cámara del jefe: detrás de la puerta sellada (abajo, la que da a la cripta) y el arco de raíces del bosque al fondo -----
const MUEBLES_CAMARA = [
  M('raices', [96, 0, 48, 48], 4, 4.6, { caja: true, huella: [2, 1] }), // por aquí se llega desde el portal del bosque (y se vuelve)
  M('columna', [8, 13, 17, 49], 8, 4.6, { huella: [1, 1] }), M('columna', [8, 13, 17, 49], 13, 4.6, { huella: [1, 1] }),
  M('columna', [40, 13, 17, 49], 2, 11.6, { huella: [1, 1] }), M('columna', [40, 13, 17, 49], 19, 11.6, { huella: [1, 1] }),
  M('velas', [0, 0, 16, 32], 10.5, 4.4, { caja: true, huella: [1, 1], anima: [16, 3] }), M('velas', [0, 0, 16, 32], 17.5, 4.4, { caja: true, huella: [1, 1], anima: [16, 3] }),
  M('cristales', [48, 8, 16, 24], 16, 4.6, { caja: true, huella: [1, 1] }),
  M('templo', [104, 20, 32, 40], 10.5, 13.4, { caja: true, suelo: true }), // alfombra hacia la puerta de la cripta
]
export const CAMARA = { raices: [4, 5.4], llegada: [4, 6.6], puerta: [9, 10, 11], fuerte: [10.5, 12.4] } // en losetas: arco, donde se aparece, columnas de la puerta y frente a ella

// ----- gallinero por dentro: heno, nidos y las gallinas que se refugian (las pone granja.js) -----
const MUEBLES_GALLINERO = [
  M('heno', [0, 0, 16, 24], 1.6, 3.9, { caja: true, huella: [1, 1] }), M('heno', [16, 0, 16, 24], 2.6, 3.9, { caja: true, huella: [1, 1] }), M('heno', [48, 0, 16, 24], 9.4, 3.9, { caja: true, huella: [1, 1] }),
  M('heno', [64, 0, 16, 24], 3.8, 3.9, { caja: true, huella: [1, 1] }), M('heno', [80, 0, 16, 24], 8.2, 3.9, { caja: true, huella: [1, 1] }),
  M('heno', [32, 0, 16, 24], 9.4, 7.8, { caja: true, huella: [1, 1] }),
]
const PUNTOS_GALLINERO = [
  { x: 3, y: 4.7, id: 'cosa', titulo: 'Nidos', lineas: [D('feliz', 'Los nidos de paja. Aquí se refugian las gallinas cuando llueve o anochece.'), D('risa', 'Hoy no hay huevos… alguien madrugó antes que yo.')] },
]

// ----- casas de los vecinos: cada una con su tema (el cocinero Gaston y el herrero Alaric están en casa) -----
const VEC = cuarto(17, 11, 3, [7, 8]), ENTRADA_V = { x: 8 * T, y: 10 * T - 6 }
const VECINOS = {
  cocina: { estilo: { s: { piso: [[23, 0], [24, 0]], ajedrez: true, pared: 13, filas: [6, 7, 23] } }, ventanas: [[11, 1, 103, 131]], fuego: [9, 4.9], luces: [],
    muebles: [M('cocina', [0, 72, 96, 40], 4.5, 5.6, { huella: [6, 2] }), M('olla', [32, 0, 32, 32], 9, 5.6, { caja: true, huella: [2, 1], anima: [32, 4] }),
      M('mesas', [232, 360, 64, 28], 9, 7.8, { caja: true, huella: [4, 1] }), M('p1', [224, 112, 16, 16], 8.4, 7.3, { caja: true, z: 0.6 }), M('p1', [256, 128, 16, 16], 9.7, 7.3, { caja: true, z: 0.6 }),
      M('sillas', [160, 0, 16, 32], 6.4, 7.9, { caja: true }), M('sillas', [176, 0, 16, 32], 11.6, 7.9, { caja: true }), // miran a la mesa
      M('p1', [208, 0, 16, 16], 2.5, 2.4, { caja: true, pared: true }), M('p1', [224, 0, 16, 16], 4, 2.4, { caja: true, pared: true }),
      M('p1', [1, 160, 11, 16], 15.4, 9.7, { huella: [1, 1] }), M('p11', [167, 136, 33, 18], 8, 10.9, { suelo: true })],
    npc: { id: 'chef', x: 13.4, y: 6.4, dir: 'abajo' },
    puntos: [{ x: 13.4, y: 7.3, id: 'cosa', titulo: 'Gaston', verbo: 'Hablar', lineas: [
      H('chef', 'feliz', '¡Bonjour! Soy Gaston, el cocinero del pueblo. Llegas justo: acabo de sacar un pastel del horno.'),
      H('chef', 'piensa', 'Una receta es como un programa: los ingredientes son variables y los pasos, el algoritmo.'),
      D('risa', '¿Y si se quema?'),
      H('chef', 'guino', 'Entonces se depura… con la nariz. Ningún error se esconde de un buen olfato.')] }] },
  herreria: { estilo: { s: { piso: [[13, 0]], pared: 45, filas: [16, 17, 23] } }, ventanas: [[12, 1, 7, 131]], fuego: [4.2, 4.4], luces: [],
    muebles: [M('herrero', [22, 5, 19, 21], 2.5, 4.9, { caja: true, huella: [1, 1] }), M('herrero', [97, 11, 14, 18], 4.2, 4.9, { caja: true, huella: [1, 1] }), M('herrero', [47, 0, 17, 16], 6, 6.6, { caja: true, huella: [1, 1] }),
      M('herrero', [49, 68, 15, 28], 9.5, 4.8, { caja: true, huella: [1, 1] }), M('herrero', [65, 68, 15, 28], 10.7, 4.8, { caja: true, huella: [1, 1] }),
      M('herrero', [114, 65, 28, 31], 14.6, 4.9, { caja: true, huella: [2, 1] }), M('herrero', [1, 64, 46, 32], 9, 7.8, { caja: true, huella: [3, 1] }),
      M('herrero', [5, 40, 20, 16], 6.5, 2.7, { caja: true, pared: true }), M('herrero', [198, 34, 19, 23], 1.8, 9.7, { caja: true, huella: [1, 1] }),
      M('herrero', [231, 35, 18, 22], 15.4, 9.7, { caja: true, huella: [1, 1] })],
    npc: { id: 'herrero', x: 9, y: 6.2, dir: 'abajo' },
    puntos: [{ x: 9, y: 8.6, id: 'cosa', titulo: 'Alaric', verbo: 'Hablar', lineas: [
      H('herrero', 'normal', 'Bienvenido a la herrería. Soy Alaric. ¿Ves esa espada? La forjé y la volví a forjar veinte veces.'),
      D('sorpresa', '¿Veinte?'),
      H('herrero', 'piensa', 'Igual que tu código, supongo. Nadie lo hace perfecto a la primera: se calienta, se golpea, se prueba… y se vuelve a empezar.'),
      H('herrero', 'feliz', 'Si algún día bajas a la cripta del bosque, pásate antes. Algo te podré afilar.')] }] },
  musica: { estilo: { s: { piso: [[19, 0], [20, 0], [21, 0], [22, 0]], pared: 5, filas: [12, 13, 23] } }, ventanas: [[7, 1, 103, 195]], fuego: null, luces: [[2, 4.4]],
    muebles: [M('otros', [2, 88, 29, 23], 3, 4.9, { caja: true, huella: [2, 1] }), M('otros', [66, 86, 29, 25], 13.5, 4.9, { caja: true, huella: [2, 1] }),
      M('p1', [112, 128, 16, 24], 5, 4.9, { caja: true }), M('p1', [80, 40, 16, 25], 1.6, 5.1, { caja: true, huella: [1, 1] }),
      M('p11', [4, 165, 70, 40], 8.5, 8.4, { suelo: true }), M('sofas', [2, 11, 29, 20], 8.5, 6.6, { huella: [2, 1] }), M('p1', [183, 100, 18, 12], 10.8, 6.6, { huella: [1, 1] }),
      M('sofas', [136, 107, 17, 20], 5.4, 8.6, { huella: [1, 1] }), M('sofas', [136, 107, 17, 20], 11.6, 8.6, { huella: [1, 1] }), // más adentro: libre el paso frente a la puerta
      M('p1', [16, 16, 24, 16], 11, 2.6, { caja: true, pared: true }), M('p1', [1, 160, 11, 16], 15.4, 9.7, { huella: [1, 1] })],
    puntos: [{ x: 3, y: 5.8, id: 'cosa', titulo: 'Piano', lineas: [D('feliz', 'Un piano bien afinado. En esta casa vive alguien que toca de noche.'), D('risa', 'Por eso a veces se oye música desde la plaza.')] }] },
  lectura: { estilo: { s: { piso: [[17, 0]], pared: 29, filas: [10, 11, 23] } }, ventanas: [[7, 1, 7, 195]], fuego: null, luces: [[13, 8.6]],
    muebles: [M('otros', [1, 45, 31, 34], 2.6, 4.9, { caja: true, huella: [2, 1] }), M('otros', [40, 44, 34, 35], 4.8, 4.9, { caja: true, huella: [2, 1] }),
      M('otros', [82, 44, 31, 35], 12.4, 4.9, { caja: true, huella: [2, 1] }), M('otros', [1, 45, 31, 34], 14.6, 4.9, { caja: true, huella: [2, 1] }),
      M('mesas', [136, 200, 51, 20], 8.5, 6.6, { huella: [3, 1] }), M('p1', [224, 80, 16, 16], 8, 6.1, { caja: true, z: 0.6 }), M('p1', [176, 16, 16, 16], 9.2, 6.1, { caja: true, z: 0.6 }),
      M('sillas', [16, 0, 16, 32], 8.5, 7.8, { caja: true }), // más adentro: libre el paso frente a la puerta
      M('sofas', [136, 107, 17, 20], 13, 9.6, { huella: [1, 1] }), M('p1', [115, 123, 9, 21], 14.3, 9.4, {}),
      M('p11', [84, 117, 70, 40], 8.5, 9.2, { suelo: true }), M('p1', [1, 160, 11, 16], 1.6, 9.7, { huella: [1, 1] })],
    puntos: [{ x: 8.5, y: 8.4, id: 'cosa', titulo: 'Escritorio', lineas: [D('normal', 'Un libro abierto: «Estructuras de datos para todos».'), D('risa', 'Tiene más notas en los márgenes que texto. Me cae bien quien vive aquí.')] }] },
  jardin: { estilo: { s: { piso: [[26, 0], [27, 0]], pared: 33, filas: [6, 7, 23] } }, ventanas: [[3, 1, 199, 131], [11, 1, 199, 131]], fuego: null, luces: [],
    muebles: [M('p1', [96, 148, 16, 30], 1.6, 4.9, { caja: true, huella: [1, 1] }), M('p1', [112, 148, 16, 30], 7.6, 4.9, { caja: true, huella: [1, 1] }),
      M('p1', [128, 148, 16, 30], 9.4, 4.9, { caja: true, huella: [1, 1] }), M('p1', [160, 148, 16, 30], 15.4, 4.9, { caja: true, huella: [1, 1] }),
      M('p1', [0, 156, 16, 20], 1.6, 9.7, { caja: true, huella: [1, 1] }), M('p1', [1, 160, 11, 16], 15.4, 9.7, { huella: [1, 1] }), M('p1', [65, 158, 14, 17], 14.4, 9.7, { huella: [1, 1] }),
      M('mesas', [6, 229, 22, 21], 8.5, 7.8, { caja: true, huella: [2, 1] }), M('p1', [96, 148, 16, 30], 8.5, 7.3, { caja: true, z: 0.6 }),
      M('sillas', [160, 0, 16, 32], 7, 7.9, { caja: true }), M('sillas', [176, 0, 16, 32], 10, 7.9, { caja: true }), // miran a la mesa
      M('p11', [160, 72, 34, 28], 8.5, 10.4, { caja: true, suelo: true })],
    puntos: [{ x: 8.5, y: 8.8, id: 'cosa', titulo: 'Macetas', lineas: [D('feliz', 'Esta casa es un invernadero. Hay más plantas que muebles.'), D('normal', 'Cada maceta tiene una etiqueta con su nombre y la fecha en que la regaron.')] }] },
  gatos: { estilo: { s: { piso: [[27, 0], [28, 0]], ajedrez: true, pared: 17, filas: [12, 13, 23] } }, ventanas: [[7, 1, 199, 131]], fuego: null, luces: [[13, 4.6, '255,150,190']], tema: 'gatos',
    muebles: [M('gatos', [4, 1, 22, 31], 2, 4.9, { huella: [1, 1] }), M('gatos', [32, 64, 32, 32], 4, 4.9, { caja: true, huella: [1, 1] }), M('gatos', [192, 0, 32, 32], 14.6, 4.9, { caja: true, huella: [1, 1] }),
      M('gatos', [96, 0, 32, 32], 12, 9.6, { caja: true }), M('gatos', [99, 11, 24, 20], 4, 9.7, { huella: [1, 1] }), M('gatos', [288, 0, 16, 16], 6, 9.6, { caja: true }),
      M('sofas', [34, 11, 29, 20], 9, 5.3, { huella: [2, 1] }), M('p11', [160, 72, 34, 28], 9, 8, { caja: true, suelo: true }),
      M('p1', [1, 160, 11, 16], 15.4, 9.7, { huella: [1, 1] })],
    puntos: [{ x: 9, y: 6.6, id: 'cosa', titulo: 'Casa de gatos', lineas: [D('risa', 'Aquí los dueños de la casa son los gatos.'), D('feliz', 'Los humanos solo pagan el alquiler.')] }] },
  taller: { estilo: { s: { piso: [[25, 0], [26, 0]], ajedrez: true, pared: 49, filas: [16, 17, 23] } }, ventanas: [[2, 1, 103, 131]], fuego: null, luces: [],
    muebles: [M('p1', [144, 36, 28, 28], 8, 5.6, { caja: true, huella: [1, 1] }), M('p1', [144, 36, 28, 28], 11.5, 6.2, { caja: true, huella: [1, 1] }),
      M('p1', [48, 16, 16, 16], 7, 2.6, { caja: true, pared: true }), M('p1', [64, 16, 32, 16], 10, 2.6, { caja: true, pared: true }), M('p1', [16, 16, 24, 16], 13.5, 2.6, { caja: true, pared: true }),
      M('otros', [0, 4, 16, 28], 15.4, 4.9, { caja: true, huella: [1, 1] }),
      M('mesas', [225, 224, 63, 32], 4, 8.8, { caja: true, huella: [4, 1] }), M('p1', [240, 144, 32, 16], 4, 8.3, { caja: true, z: 0.6 }),
      M('sofas', [168, 107, 17, 20], 14.4, 9.6, { huella: [1, 1] }), M('p11', [84, 165, 70, 40], 10, 9.8, { suelo: true }), M('p1', [1, 160, 11, 16], 1.6, 9.7, { huella: [1, 1] })],
    puntos: [{ x: 8, y: 6.4, id: 'cosa', titulo: 'Caballete', lineas: [D('sorpresa', 'Un cuadro a medio pintar: es la plaza del pueblo… ¡y estoy yo en una esquina!'), D('feliz', 'Salí bien. Hasta el gorro rojo.')] }] },
}
for (const [k, v] of Object.entries(VECINOS)) Object.assign(v, { plano: VEC, entrada: ENTRADA_V })

// cada casa: plano, estilos, muebles, ventanas [x, y, cortina x, y], puntos, entrada (por la puerta de abajo), fuego y luces [x, y, color?]
// tiles: hoja de losetas de pisos y paredes (por defecto la de la casa; la cripta usa la mazmorra y el gallinero, el granero)
// npc: personaje que vive ahí (granja.js lo arma y lo dibuja; mira hacia ti cuando te acercas)
const CASAS = {
  mago: { plano: cuarto(15, 12, 3, [6, 7]), estilo: { s: { piso: [[29, 0]], pared: 9, filas: [12, 13, 23] } }, muebles: MUEBLES_MAGO, puntos: PUNTOS_MAGO, entrada: { x: 7 * T, y: 11 * T - 6 },
    ventanas: [], fuego: null, luces: [[7.5, 4.6, '120,255,140'], [12.4, 3.6, '140,200,255'], [13.5, 3.6, '120,255,230'], [1.6, 9.6], [13.4, 9.6]], npc: { id: 'bruja', x: 5, y: 7.4, dir: 'abajo' } },
  pescador: { plano: cuarto(15, 11, 3, [6, 7]), estilo: { s: { piso: [[26, 0], [27, 0]], pared: 33, filas: [16, 17, 23] } }, muebles: MUEBLES_PESCADOR, puntos: PUNTOS_PESCADOR, entrada: { x: 7 * T, y: 10 * T - 6 },
    ventanas: [[10, 1, 103, 195]], fuego: null, luces: [[1.6, 3.6]], npc: { id: 'pirata', x: 9, y: 7.4, dir: 'abajo' } },
  cripta: { plano: cuarto(19, 14, 2, [8, 9, 10]), tiles: 'mazmorra', estilo: { s: { piso: [[6, 8], [6, 8], [5, 11], [6, 8], [6, 8], [7, 11], [6, 8]], pared: 1, filas: [4, 4] } },
    muebles: MUEBLES_CRIPTA, puntos: PUNTOS_CRIPTA, entrada: { x: 9.5 * T, y: 13 * T - 6 }, ventanas: [], fuego: null, oscuro: true,
    luces: [[2, 3.4], [17, 3.4], [2, 7.4, '255,80,90'], [17, 7.4, '255,80,90'], [9.5, 2.6, '200,120,255']] },
  camara: { plano: cuarto(21, 15, 2, CAMARA.puerta), tiles: 'mazmorra', estilo: { s: { piso: [[6, 8], [6, 8], [5, 11], [6, 8], [6, 8], [7, 11], [6, 8]], pared: 1, filas: [4, 4] } },
    muebles: MUEBLES_CAMARA, puntos: [], entrada: { x: 10.5 * T, y: 15 * T - 6 }, ventanas: [], fuego: null, oscuro: true,
    luces: [[10.5, 3.2], [17.5, 3.2], [16, 3.4, '200,120,255'], [4, 3.6, '150,255,170']] },
  gallinero: { plano: cuarto(11, 9, 2, [5, 6]), tiles: 'granero', estilo: { s: { piso: [[6, 8], [6, 8], [6, 13]], pared: 1, filas: [4, 5], cols: [0, 0, 0] } },
    muebles: MUEBLES_GALLINERO, puntos: PUNTOS_GALLINERO, entrada: { x: 6 * T, y: 8 * T - 6 }, ventanas: [], fuego: null, luces: [] },
  ...Object.fromEntries(Object.entries(VECINOS).map(([k, v]) => ['v-' + k, v])),
  darlan: { plano: PLANO, estilo: ESTILO, muebles: MUEBLES, puntos: PUNTOS, entrada: ENTRADA,
    ventanas: [[2, 1, 103, 131], [10, 1, 103, 131], [27, 1, 103, 195], [31, 1, 103, 195]], // solo en las paredes que dan afuera
    fuego: [4, 15.7], luces: [[1.6, 15.5], [17.45, 15.6], [33.9, 16]], pantallas: [[21.3, 4.3], [26, 4.2], [30.7, 4.2], [26, 9]] },
  nathaly: { plano: PLANO_N, estilo: ESTILO_N, muebles: MUEBLES_N, puntos: PUNTOS_N, entrada: { x: 6 * T, y: 12 * T - 6 },
    ventanas: [[5, 1, 199, 131], [19, 1, 7, 195]],
    fuego: [3, 3.9], luces: [[22.2, 4], [9.5, 3.6, '255,150,190'], [17.4, 4.2, '255,150,190']] },
}

// ============ armado ============
function recorte(img, [x0, y0, w, h]) { // ajusta el rectángulo a los píxeles visibles
  const d = datos(img), W = img.width; let x1 = 1e9, y1 = 1e9, x2 = -1, y2 = -1
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (d[(y * W + x) * 4 + 3] > 8) { x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x); y2 = Math.max(y2, y) }
  return x2 < 0 ? [x0, y0, w, h] : [x1, y1, x2 - x1 + 1, y2 - y1 + 1]
}
let hojas = null // las hojas del pack se cargan una vez y sirven para todas las casas
export async function armaInterior(id = 'darlan') {
  const C = CASAS[id], PLANO = C.plano, AN = PLANO[0].length, AL = PLANO.length, ESTILO = C.estilo
  const celda = (x, y) => PLANO[y]?.[x] ?? '#'
  const I = hojas || (hojas = {})
  await Promise.all(Object.entries(HOJAS).map(async ([k, u]) => { I[k] ||= await cargar(u) }))
  const W = AN * T, H = AL * T, c = lienzo(W, H), g = c.getContext('2d'), casa = I[C.tiles || 'casa'] || I.casa
  const tile = (sx, sy, x, y) => g.drawImage(casa, sx * T, sy * T, T, T, x * T, y * T, T, T)
  // pisos (también debajo de las caras de pared y de las puertas)
  for (let y = 0; y < AL; y++) for (let x = 0; x < AN; x++) {
    const ch = celda(x, y); if (esPared(ch)) continue
    let cu = ch === 'P' ? null : ch.toLowerCase()
    if (!cu) { for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [0, -2], [0, 2]]) { const v = celda(x + dx, y + dy); if (!esPared(v) && v !== 'P') { cu = v.toLowerCase(); break } } }
    const E = ESTILO[cu] || ESTILO.s, p = E.ajedrez ? E.piso[(x + y) % E.piso.length] : E.piso[(x + y * 3) % E.piso.length]
    tile(p[0], p[1], x, y)
  }
  // caras de pared: tres filas (papel tapiz, moldura y zócalo); bordes del tramo con su remate
  for (let y = 0; y < AL; y++) for (let x = 0; x < AN; x++) {
    const ch = celda(x, y); if (!esCara(ch)) continue
    const E = ESTILO[ch]; let fila = 0; while (esCara(celda(x, y - fila - 1))) fila++
    const izq = !esCara(celda(x - 1, y)), der = !esCara(celda(x + 1, y))
    const col = E.pared + (E.cols || [0, 1, 2])[izq ? 0 : der ? 2 : 1]
    tile(col, E.filas[Math.min(fila, E.filas.length - 1)], x, y)
  }
  // paredes vistas desde arriba: relleno oscuro y moldura de madera hacia el lado del cuarto
  const lleno = (x, y) => tile(6, 2, x, y)
  const lado = (sx, sy, x, y, cx, cy, cw, ch, voltea) => {
    g.save(); g.beginPath(); g.rect(x * T + cx, y * T + cy, cw, ch); g.clip()
    if (voltea) { g.translate(x * T * 2 + T, 0); g.scale(-1, 1) }
    tile(sx, sy, x, y); g.restore()
  }
  for (let y = 0; y < AL; y++) for (let x = 0; x < AN; x++) {
    if (!esPared(celda(x, y))) continue
    lleno(x, y)
    const abajo = !esPared(celda(x, y + 1)), arriba = !esPared(celda(x, y - 1)), izq = !esPared(celda(x - 1, y)), der = !esPared(celda(x + 1, y))
    if (abajo) lado(6, 3, x, y, 0, 8, 16, 8)
    if (arriba) lado(6, 0, x, y, 0, 0, 16, 8)
    if (der) lado(4, 2, x, y, 8, 0, 8, 16, true)
    if (izq) lado(4, 2, x, y, 0, 0, 8, 16)
  }
  // ventanas con cortinas en las paredes del fondo
  const ventana = (x, y, ancho = 3) => {
    for (let i = 0; i < ancho; i++) for (let j = 0; j < 2; j++) tile(41 + (ancho === 1 ? 0 : i === 0 ? 0 : i === ancho - 1 ? 2 : 1), 2 + j, x + i, y + j)
  }
  // [x, y, cortina izquierda x, y] en la hoja de cortinas (la derecha está 23 px más allá)
  for (const [x, y, cx, cy] of C.ventanas || []) {
    ventana(x, y)
    g.drawImage(I.cortinas, cx, cy, 10, 24, x * T - 2, y * T - 3, 10, 24); g.drawImage(I.cortinas, cx + 23, cy, 10, 24, (x + 3) * T - 8, y * T - 3, 10, 24)
  }
  // muebles
  const muebles = C.muebles.map((m) => {
    const img = I[m.hoja]; if (!img) return null
    const [sx, sy, w, h] = m.caja ? recorte(img, m.r) : m.r
    const x = Math.round(m.tx * T - w / 2), y = Math.round(m.ty * T - h)
    return { ...m, img, sx, sy, w, h, x, y, base: (m.ty + (m.z || 0)) * T }
  }).filter(Boolean)
  for (const m of muebles) if (m.suelo || m.pared) g.drawImage(m.img, m.sx, m.sy, m.w, m.h, m.x, m.y, m.w, m.h)
  // choques: paredes, caras de pared y huellas de los muebles
  const bloque = Array.from({ length: AL }, (_, y) => Array.from({ length: AN }, (_, x) => esPared(celda(x, y)) || esCara(celda(x, y))))
  for (const m of muebles) if (m.huella) {
    const [hw, hh] = m.huella, x0 = Math.round(m.tx - hw / 2), y0 = Math.ceil(m.ty) - hh
    for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + hw; x++) if (bloque[y]) bloque[y][x] = true
  }
  return { id, fondo: c, muebles: muebles.filter((m) => !m.suelo && !m.pared), bloque, I, AN, AL, puntos: C.puntos, entrada: C.entrada, fuego: C.fuego, luces: C.luces || [], pantallas: C.pantallas || [], npc: C.npc || null, tema: C.tema || null, oscuro: !!C.oscuro }
}
