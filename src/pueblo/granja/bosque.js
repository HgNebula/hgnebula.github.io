// Bosque profundo: zona aparte del modo jugar, al oeste del pueblo (se entra por el final del camino principal).
// Mapa armado por código con las losetas «Deep Forest» del Farm RPG - Tiny Asset Pack: río con cascada y puentes,
// una meseta con pasos para subir, ruinas con un altar, un claro de hongos gigantes, un lago y enemigos.
// granja.js maneja al personaje; este módulo da el suelo, los choques, los enemigos y su dibujo.
import { aprendeBlob, pintaBlob, lienzo, T } from './teselas.js'
import { efecto } from '../voz.js'

export const AN = 110, AL = 80 // losetas
const MW = AN * T, MH = AL * T

// ---------- utilidades (iguales a las del pueblo, con otra semilla) ----------
function hash(x, y) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ 0x5bd1e995; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const lerp = (a, b, t) => a + (b - a) * t
function ruido(x, y) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), sx), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), sx), sy) }
function semilla(n) { let s = n >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296) }
function distSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1; let t = ((px - ax) * dx + (py - ay) * dy) / l; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) }
const distPoli = (px, py, pts) => { let m = 1e9; for (let i = 0; i < pts.length - 1; i++) m = Math.min(m, distSeg(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return m }
const enElipse = (x, y, [cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (ruido(x * 0.5, y * 0.5) - 0.5) * 0.3 < 1

// ---------- trazado (en losetas) ----------
const RIO = [[57, -3], [57, 12], [55, 21], [56, 30], [60, 40], [59.6, 50], [53, 62], [55, 83]]
const LAGO = [84, 64, 7.5, 4.6]
// manantial de las hadas (suroeste): estanque con una isla, un risco detrás con su cascada y un anillo de hongos gigantes
const FUENTE = [23, 68.6, 7, 4.4], ISLA = [23, 69.2, 2.7, 1.7]
const RISCO = [23, 60.2, 9.5, 3.6] // repisa elevada detrás del estanque
const ARROYO = [[23.4, 59], [22.5, 61.4], [23, 65.2]], MANANTIAL = [23.4, 59.2, 1.5, 0.9] // nace en una pocita sobre el risco y cae al estanque
const SANTUARIO = [23, 68.6, 12.5, 8] // sin enemigos; cerca del agua las hadas curan
const enRisco = (x, y) => ((x - RISCO[0]) / RISCO[2]) ** 2 + ((y - RISCO[1]) / RISCO[3]) ** 2 < 1
const enSantuario = (x, y, k = 1) => ((x - SANTUARIO[0]) / (SANTUARIO[2] * k)) ** 2 + ((y - SANTUARIO[1]) / (SANTUARIO[3] * k)) ** 2 < 1
const anilloFuente = (x, y) => Math.hypot((x - FUENTE[0]) / FUENTE[2], (y - FUENTE[1]) / FUENTE[3]) // 1 = orilla del estanque
const enFuente = (x, y) => { const dx = (x - FUENTE[0]) / FUENTE[2], dy = (y - FUENTE[1]) / FUENTE[3], a = Math.atan2(dy, dx); return Math.hypot(dx, dy) < 1 + 0.13 * Math.sin(a * 3 + 0.8) + 0.07 * Math.sin(a * 5 + 2) + (ruido(x * 0.6, y * 0.6) - 0.5) * 0.18 } // orilla con entrantes y salientes
// meseta: todo lo que está al norte de la línea del barranco; dos pasos para subir
const bordeMeseta = (x) => Math.round(19 + 2.4 * Math.sin(x * 0.11) + 1.4 * Math.sin(x * 0.037 + 1))
const PASOS = [[16, 21], [87, 92]]
const enPaso = (x) => PASOS.some(([a, b]) => x >= a && x <= b)
// puentes: rectángulo transitable sobre el agua (en px, se calcula al armar)
const PUENTES_Y = [44, 8]
const CAMINOS = [ // [puntos, semiancho]
  [[[112, 40], [98, 40], [86, 42], [72, 44], [62, 44.2]], 1.2],
  [[[57, 44.2], [46, 46], [34, 48], [26, 49]], 1.2],
  [[[30, 48], [24, 40], [19.5, 31], [18.5, 24], [18.5, 18]], 1.05],
  [[[29, 50], [34, 56], [35.5, 62], [33.5, 67], [31, 69.4]], 1.0], // baja al manantial y llega por el este
  [[[86, 42], [88.5, 32], [89.5, 24], [89.5, 19]], 1.05],
  [[[89.5, 19.5], [90.5, 15], [93.5, 12.4], [97, 12]], 0.9], // sube a la cripta
  [[[72, 44], [76, 53], [80, 58.5]], 1.0],
  [[[76.6, 54.6], [75.2, 57.6], [74.6, 60.6]], 0.75], // sendero a la puerta de la torre
]
const RUINAS = [28, 48, 5.4] // claro con columnas rotas
const ALTAR = [22, 8] // altar musical sobre la meseta
const ARBOLEDA = [23, 67, 18, 12.5] // bosque de hongos gigantes alrededor del manantial
const TORRE = [74.5, 59.4] // torre del mago, junto al lago (la puerta mira al sur)
const CRIPTA = [97, 9] // escalera antigua que baja bajo tierra (sobre la meseta, al noreste)
const ENTRADA = [AN - 2.2, 40.2] // llegando desde el pueblo

const distCamino = (x, y) => { let m = 1e9; for (const [p, a] of CAMINOS) m = Math.min(m, distPoli(x, y, p) - a - (ruido(x * 0.5, y * 0.5) - 0.5) * 0.3); return m }
const esAgua = (x, y) => distPoli(x, y, RIO) < 1.35 + (ruido(x * 0.3, y * 0.3) - 0.5) * 0.35 || enElipse(x, y, LAGO) ||
  (enFuente(x, y) && !enElipse(x, y, ISLA)) || enElipse(x, y, MANANTIAL) || (y > ARROYO[0][1] && y < ARROYO[1][1] && distPoli(x, y, ARROYO) < 1.05 + (ruido(x * 0.4, y * 0.4) - 0.5) * 0.25)
const meseta = (x, y) => ((y < bordeMeseta(x) && !enPaso(x)) || enRisco(x + 0.5, y + 0.5)) && !esAgua(x + 0.5, y + 0.5)
const claroRuinas = (x, y) => Math.hypot(x - RUINAS[0], (y - RUINAS[1]) * 1.2) < RUINAS[2]
const claroAltar = (x, y) => Math.hypot(x - ALTAR[0], (y - ALTAR[1]) * 1.2) < 5
const claroTorre = (x, y) => Math.hypot(x - TORRE[0], (y - TORRE[1] + 1) * 1.1) < 4.6
const claroCripta = (x, y) => Math.hypot(x - CRIPTA[0], (y - CRIPTA[1]) * 1.2) < 4.2
// losas de piedra antigua (con huecos, como ruinas): bajo el altar, en las ruinas, y frente a la cripta
const losa = (x, y) => {
  const n = ruido(x * 0.45 + 11, y * 0.45 + 3)
  if (Math.hypot(x - ALTAR[0], (y - ALTAR[1] - 0.6) * 1.25) < 3.4) return n > 0.18
  if (Math.hypot(x - RUINAS[0], (y - RUINAS[1]) * 1.2) < RUINAS[2] - 0.4) return n > 0.36 && distCamino(x, y) > 0.4
  if (Math.hypot(x - CRIPTA[0], (y - CRIPTA[1] - 1.5) * 1.3) < 2.6) return n > 0.2
  if (distPoli(x, y, CAMINOS[5][0]) < 1.1) return n > 0.12 // calzada vieja que sube a la cripta
  return false
}

// ---------- enemigos ----------
const EN = 'Enemy/'
// cada hoja trae 4 filas (direcciones) de cuadros de 32 px; n = cuadros por fila (se calcula del ancho)
const TIPOS = {
  slime: { hojas: (c) => ({ quieto: `Slimes/${c}/Slime/Idle.png`, anda: `Slimes/${c}/Slime/Walk.png`, golpe: `Slimes/${c}/Slime/Damage.png`, muere: `Slimes/${c}/Slime/Dead.png` }), vida: 2, vel: 20, caza: 34, ay: 21, rad: 7, dano: 1, nombre: 'Slime' },
  slimeG: { hojas: (c) => ({ quieto: `Slimes/${c}/Big Slime/Idle.png`, anda: `Slimes/${c}/Big Slime/Walk.png`, golpe: `Slimes/${c}/Big Slime/Damage.png`, muere: `Slimes/${c}/Big Slime/Dead.png` }), vida: 6, vel: 15, caza: 26, ay: 22, rad: 10, dano: 2, nombre: 'Slime grande' },
  hongo: { hojas: (c) => ({ quieto: `Myconid/${c}/Idle.png`, anda: `Myconid/${c}/Walk.png`, golpe: `Myconid/${c}/Damage.png`, muere: `Myconid/${c}/Dead.png`, ataca: `Myconid/${c}/Attack.png` }), vida: 3, vel: 18, caza: 30, ay: 26, rad: 7, dano: 1, nombre: 'Hongo' },
  pincho: { hojas: () => ({ quieto: 'Spike/idle.png', sale: 'Spike/leaving.png', entra: 'Spike/entering.png', escupe: 'Spike/spitting.png', golpe: 'Spike/damage.png', muere: 'Spike/dead.png' }), vida: 2, vel: 0, caza: 0, ay: 23, rad: 7, dano: 1, nombre: 'Planta escupidora' },
}
const FILA = { abajo: 0, arriba: 1, der: 2, izq: 3 } // en todas las hojas de enemigos del pack (slimes, hongos, plantas) la fila 2 mira a la derecha
const VEL_ANIM = { quieto: 6, anda: 8, golpe: 12, muere: 9, ataca: 11, sale: 10, entra: 10, escupe: 10 }

export async function armaBosque(cargar) {
  const I = {}, tareas = []
  const pide = (k, u) => tareas.push(cargar(u).then((i) => { I[k] = i }))
  const OB = 'Objects/', DF = 'Deep Forest/'
  Object.entries({
    pasto: 'Tileset/Tileset Grass Deep Forest.png', orilla: 'Tileset/Tileset Grass Water Deep Forest.png', cascada: 'Tileset/Deep Forest Waterfall.png', agua: 'Tileset/Water tile.png', props: 'Tileset/ALL props seasons.png',
    arbol: OB + 'Tree/' + DF + 'Tree.png', hongo: OB + 'Tree/' + DF + 'Fantasy Mushroom.png', arbusto: OB + 'Tree/' + DF + 'bushes.png', viejo: OB + 'Tree/' + DF + 'Big old Tree.png',
    columna: OB + 'Exterior/' + DF + 'Stone Column.png', pilar: OB + 'Exterior/' + DF + 'Stone Pillar.png', rota: OB + 'Exterior/' + DF + 'Broken Stone Column.png', pilarRoto: OB + 'Exterior/' + DF + 'Broken Stone Pillar.png',
    altar: OB + 'Exterior/' + DF + 'Altar.png', puente: OB + 'Exterior/' + DF + 'Bridge.png', decor: OB + 'Exterior/' + DF + 'Decor.png', portal: OB + 'Exterior/' + DF + 'Root portal.png',
    piedras: OB + 'Props/deep forest stones.png', piedras2: OB + 'Props/deep forest stones 2.png', bala: EN + 'Spike/projectile/Green.png',
    flota: OB + 'Props/Spring/props water.png', raiz: OB + 'Tree/' + DF + 'Root.png', raizA1: OB + 'Tree/' + DF + 'Root Water 1.png', raizA2: OB + 'Tree/' + DF + 'Root Water 2.png', raizA3: OB + 'Tree/' + DF + 'Root Water 3.png',
    torre: OB + "Exterior/Houses/NPCS houses/wizard's house.png",
    banco: OB + 'Exterior/Beach/Wooden Bench.png', cripta: OB + 'Exterior/' + DF + 'Hidden Entrance.png', losas: 'Tileset/Path tiles.png', mariposa: 'Animals/Forest/Bugs/Butterfly/Butterflies.png',
  }).forEach(([k, u]) => pide(k, u))
  const COLORES = { slime: ['Green', 'Blue', 'Pink'], slimeG: ['Green', 'Blue', 'Pink'], hongo: ['Red', 'Blue', 'Purple'], pincho: [''] }
  for (const [t, cs] of Object.entries(COLORES)) for (const c of cs) for (const [a, u] of Object.entries(TIPOS[t].hojas(c))) pide(`${t}|${c}|${a}`, EN + u)
  await Promise.all(tareas)

  // ---------- suelo ----------
  const opaco = (r, g, b, a) => a > 128, macizo = (r, g, b, a) => a > 250
  const pastoClaro = aprendeBlob(I.pasto, [[0, 0, 12, 8]], opaco, { lleno: macizo })
  const pastoOscuro = aprendeBlob(I.pasto, [[12, 0, 12, 8]], opaco, { lleno: macizo })
  const repisa = aprendeBlob(I.pasto, [[12, 16, 12, 8]], opaco, { lleno: macizo }) // pasto alto con su borde de roca (la meseta)
  const naranja = (r, g, b, a) => a > 250 && r > 150 && r > b + 50 // tierra lisa, sin matitas verdes
  const tierra = aprendeBlob(I.pasto, [[4, 8, 4, 4], [16, 8, 4, 4], [4, 12, 4, 4]], opaco, { lleno: naranja }).tabla.get(255) || [[5 * T, 9 * T]]
  const orilla = { img: I.orilla, tabla: pastoClaro.tabla, cache: new Map() }

  const camino = (x, y) => distCamino(x + 0.5, y + 0.5) <= 0
  const agua = (x, y) => esAgua(x + 0.5, y + 0.5)
  const fondo = lienzo(MW, MH), g = fondo.getContext('2d')
  for (let y = 0; y < AL; y++) for (let x = 0; x < AN; x++) { const [sx, sy] = tierra[Math.floor(hash(x + 3, y + 9) * tierra.length)]; g.drawImage(I.pasto, sx, sy, T, T, x * T, y * T, T, T) }
  pintaBlob(g, pastoClaro, AN, AL, (x, y) => !camino(x, y), (x, y) => hash(x * 7, y * 11))
  pintaBlob(g, pastoOscuro, AN, AL, (x, y) => !camino(x, y) && !meseta(x, y) && ruido(x * 0.13, y * 0.13) > 0.56, (x, y) => hash(x * 5, y * 13))
  const seco = (x, y) => !agua(x, y)
  const junto = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!seco(x + dx, y + dy)) return true; return false }
  for (let y = 0; y < AL; y++) for (let x = 0; x < AN; x++) if (junto(x, y)) g.drawImage(I.agua, 0, 0, T, T, x * T, y * T, T, T)
  pintaBlob(g, orilla, AN, AL, seco, (x, y) => hash(x * 3, y * 5), junto)
  pintaBlob(g, repisa, AN, AL, meseta, (x, y) => hash(x * 9, y * 4))
  // losas de piedra (el contorno #38242e de la hoja marca lo que queda fuera de la forma)
  const ladrillo = (r, gg, b, al) => al > 128 && !(r === 0x38 && gg === 0x24 && b === 0x2e)
  const enLosa = (x, y) => losa(x + 0.5, y + 0.5) && !agua(x, y) && !borde(x, y) && !borde(x, y - 1)
  if (I.losas) pintaBlob(g, aprendeBlob(I.losas, [[0, 0, 24, 4]], ladrillo, { lleno: ladrillo }), AN, AL, enLosa, (x, y) => hash(x * 13, y * 7))
  // detalles planos: matitas y florcitas (no sobre el agua ni el camino)
  const r = semilla(77)
  for (let k = 0; k < 900; k++) {
    const x = Math.floor(r() * AN), y = Math.floor(r() * AL), i = [1, 3, 4, 5, 7, 8][Math.floor(r() * 6)]
    if (agua(x, y) || agua(x + 1, y + 1) || camino(x, y) || camino(x + 1, y + 1) || borde(x, y) || borde(x + 1, y + 1) || enLosa(x, y) || enLosa(x + 1, y + 1)) continue
    g.drawImage(I.props, i * T, 4 * T, T, T, x * T + 8, y * T + 8, T, T) // matitas del bosque (fila 4 de la hoja)
  }
  function borde(x, y) { return meseta(x, y) && !meseta(x, y + 1) }

  // ---------- objetos ----------
  const objetos = [], solidos = [], ocupado = []
  const libreDe = (x, y, rad) => ocupado.every(([ox, oy, or]) => Math.hypot(x - ox, (y - oy) * 1.3) > rad + or)
  const ocupa = (x, y, rad) => ocupado.push([x, y, rad])
  const spr = (img, sx, sy, w, h, x, y, op = {}) => { const o = { img, sx, sy, w, h, x: Math.round(x), y: Math.round(y), ax: op.ax ?? Math.round(w / 2), ay: op.ay ?? h - 1, ...op }; objetos.push(o); return o }
  const choque = (x1, y1, x2, y2) => solidos.push([x1, y1, x2, y2])
  // el camino, el agua y los bordes de la meseta quedan libres
  const sueloOk = (tx, ty, margen = 1.2) => tx > 1 && ty > 1 && tx < AN - 1 && ty < AL - 1 && distCamino(tx, ty) > margen && !esAgua(tx, ty) && !esAgua(tx + 0.6, ty) && !esAgua(tx - 0.6, ty) && !borde(Math.floor(tx), Math.floor(ty)) && !borde(Math.floor(tx), Math.floor(ty) + 1) && !enLosa(Math.floor(tx), Math.floor(ty))

  // puentes sobre el río (el del camino principal y el de la meseta)
  const puentes = []
  for (const py of PUENTES_Y) {
    let cx = 0, n = 0; for (let x = 40; x < 75; x += 0.25) if (esAgua(x, py)) { cx += x; n++ }
    cx /= n || 1
    const x0 = Math.round(cx * T - 30), y0 = Math.round(py * T - 30)
    puentes.push({ x0, y0, x1: x0 + 61, y1: y0 + 51, pisoY0: y0 + 15, pisoY1: y0 + 41 })
    objetos.push({ tipo: 'puente', img: I.puente, x: x0, y: y0, plano: true })
  }
  // cascada donde el río baja de la meseta
  const cascadas = []
  for (let x = 45; x < 70; x++) {
    const b = bordeMeseta(x)
    if (esAgua(x + 0.5, b - 0.5) && esAgua(x + 0.5, b + 0.5) && !cascadas.some((c) => Math.abs(c.tx - x) < 4)) {
      let cx = 0, n = 0; for (let xx = x - 3; xx < x + 4; xx += 0.25) if (esAgua(xx, b)) { cx += xx; n++ }
      cascadas.push({ tx: x, x: Math.round((cx / n) * T - 32), y: (b - 2) * T })
    }
  }
  { // la del risco del manantial: el arroyo cae al estanque
    let b = Math.floor(RISCO[1]); while (enRisco(FUENTE[0] - 1.5, b + 0.5)) b++
    cascadas.push({ tx: FUENTE[0], x: Math.round(FUENTE[0] * T - 32), y: (b - 2) * T, fuente: true })
  }
  for (const c of cascadas) objetos.push({ tipo: 'cascada', x: c.x + 32, y: c.y + 63, c })

  // altar musical con un anillo de columnas y pedestales con cristales
  const [ax, ay] = ALTAR
  spr(I.altar, 1, 1, 43, 45, ax * T, ay * T + 14, { anim: [6, 48, 5] }); choque(ax * T - 20, ay * T - 8, ax * T + 20, ay * T + 14); ocupa(ax * T, ay * T, 34)
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.3, x = (ax + Math.cos(ang) * 4.4) * T, y = (ay + 1 + Math.sin(ang) * 3.2) * T
    const rota = i % 3 === 2
    if (rota) spr(I.rota, 8, 1, 17, 29, x, y); else spr(I.columna, 8, 13, 17, 49, x, y)
    choque(x - 7, y - 7, x + 7, y); ocupa(x, y, 14)
  }
  for (const [i, dx] of [[0, -2], [1, 2], [2, -1.2], [3, 1.2]]) { const x = (ax + dx) * T, y = (ay + (i < 2 ? 3.4 : -2.4)) * T; spr(I.decor, 16 * (i % 5), 12, 16, 20, x, y); choque(x - 5, y - 4, x + 5, y); ocupa(x, y, 10) }
  // ruinas: columnas rotas en círculo, pilares y piedras
  const [rx, ry, rr] = RUINAS
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2, x = (rx + Math.cos(ang) * (rr - 0.6)) * T, y = (ry + Math.sin(ang) * (rr - 0.6) / 1.2) * T
    if (distCamino(x / T, y / T) < 0.6) continue
    const k = i % 4
    if (k === 0) spr(I.columna, 40, 13, 17, 49, x, y); else if (k === 1) spr(I.rota, 8, 1, 17, 29, x, y); else if (k === 2) spr(I.pilar, 0, 1, 31, 31, x, y); else spr(I.pilarRoto, 0, 0, 16, 16, x, y)
    choque(x - 7, y - 6, x + 7, y); ocupa(x, y, 14)
  }
  spr(I.piedras, 6, 1, 24, 31, (rx + 1.4) * T, (ry + 1.2) * T); choque((rx + 1.4) * T - 10, (ry + 1.2) * T - 8, (rx + 1.4) * T + 10, (ry + 1.2) * T)
  // portal de raíces al extremo oeste (cerrado: es un adorno con mensaje)
  // la hoja trae el mismo arco en 5 colores (y abajo, con hongos y flores): se usa uno solo, el decorado
  const portal = { x: 6 * T, y: 49 * T }
  spr(I.portal, 0, 48, 48, 48, portal.x, portal.y, { ay: 46, luz: 4, luzY: 22, luzR: 30 })
  choque(portal.x - 22, portal.y - 12, portal.x + 22, portal.y)
  for (let dx = -1; dx <= 1; dx++) ocupa(portal.x + dx * T, portal.y - 8, 18)
  // troncos caídos y tocones
  for (const [tx, ty, k] of [[42, 56, 0], [70, 30, 0], [96, 52, 1], [38, 30, 2], [76, 70, 2], [10, 36, 1], [100, 26, 2], [64, 66, 0]]) {
    const x = tx * T, y = ty * T
    if (!sueloOk(tx, ty, 2) || !libreDe(x, y, 30)) continue
    if (k === 0) { spr(I.viejo, 3, 3, 122, 29, x, y); choque(x - 58, y - 12, x + 58, y); for (let d = -3; d <= 3; d++) ocupa(x + d * T, y, 16) }
    else if (k === 1) { spr(I.viejo, 53, 42, 56, 22, x, y); choque(x - 22, y - 10, x + 22, y); ocupa(x, y, 28) }
    else { spr(I.viejo, 53, 74 + (tx % 2) * 32, 56, 22, x, y); choque(x - 22, y - 10, x + 22, y); ocupa(x, y, 28) }
  }
  // claro de hongos gigantes (arboleda) y hongos sueltos por todo el bosque
  const hongo = (x, y, tam, color, brilla = false) => {
    const fila = color * 48
    if (tam === 2) { spr(I.hongo, 65, fila + 2, 31, 46, x, y, { luz: color }); choque(x - 6, y - 5, x + 6, y); ocupa(x, y, 15) }
    else if (tam === 1) { spr(I.hongo, 40, fila + 20, 15, 24, x, y); choque(x - 4, y - 4, x + 4, y); ocupa(x, y, 9) }
    else { spr(I.hongo, 12, fila + 37, 9, 9, x, y, brilla ? { luz: color, luzR: 12, luzY: 5 } : {}); ocupa(x, y, 5) }
  }
  // ---------- manantial de las hadas ----------
  const [fx, fy] = FUENTE
  // isla con un cristal que brilla (las hadas giran a su alrededor)
  const cristal = { x: fx * T, y: (ISLA[1] + 0.1) * T }
  spr(I.decor, 16 * 4, 0, 16, 32, cristal.x, cristal.y, { ay: 28, luz: 2 }); ocupa(cristal.x, cristal.y, 14)
  // columnas antiguas a los lados de la cascada, con la base en la orilla
  const columnas = []
  for (const lado of [-1, 1]) { const x = (fx + lado * 2.6) * T, y = 65.6 * T; spr(I.columna, 8, 13, 17, 49, x, y); choque(x - 7, y - 7, x + 7, y); ocupa(x, y, 14); columnas.push([x, y]) }
  // banco de madera en la orilla oeste, de lado, mirando al agua (para sentarse a escuchar la música)
  let banco = null
  { let bx = fx - ISLA[2] - 1; while (bx > fx - FUENTE[2] - 4 && esAgua(bx, fy)) bx -= 0.25 // primera tierra al oeste del estanque
    const x = Math.round((bx - 1.1) * T), y = Math.round(fy * T)
    spr(I.banco, 0, 0, 32, 32, x, y, { ay: 27 }); choque(x - 6, y - 9, x - 1, y); ocupa(x, y, 18)
    banco = { x: x + 2, y: y + 1, dir: 'der' } }
  // enredaderas con flores que crecen dentro del agua (animadas) y en tierra junto a la orilla
  const raices = [[fx - 5.6, fy - 1.2, 3, 0], [fx + 5.4, fy - 1.6, 3, 2], [fx - 4.2, fy + 2.6, 2, 4], [fx + 4.6, fy + 2.2, 1, 1], [fx - 6.4, fy + 1, 1, 3], [fx + 6.3, fy + 0.6, 2, 0]]
  for (const [tx, ty, t, c] of raices) { if (!esAgua(tx, ty)) continue; spr(I['raizA' + t], 0, c * 48, 32, 48, tx * T, ty * T, { ay: 45, anim: [4, 32, 3 + c % 2] }); ocupa(tx * T, ty * T, 10) }
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.2, k = 1.25 + r() * 0.25, tx = fx + Math.cos(a) * FUENTE[2] * k, ty = fy + Math.sin(a) * FUENTE[3] * k, x = tx * T, y = ty * T
    if (!sueloOk(tx, ty, 1) || enRisco(tx, ty) || !libreDe(x, y, 10)) continue
    const tam = r() < 0.35 ? 2 : r() < 0.6 ? 1 : 0, c = Math.floor(r() * 5)
    spr(I.raiz, tam * 32, c * 48, 32, 48, x, y, { ay: 45 }); if (tam === 2) choque(x - 4, y - 4, x + 4, y); ocupa(x, y, tam === 2 ? 10 : 7)
  }
  // anillo de hongos gigantes alrededor del estanque (de todos los colores); se abre donde llega el camino y en el risco
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, tx = fx + Math.cos(a) * 10.4 + (r() - 0.5) * 0.8, ty = fy + 0.6 + Math.sin(a) * 6.8 + (r() - 0.5) * 0.6, x = tx * T, y = ty * T
    if (!sueloOk(tx, ty, 1.6) || enRisco(tx, ty + 1) || !libreDe(x, y, 14)) continue
    hongo(x, y, 2, i % 6)
  }
  // más allá del anillo, un bosque de hongos gigantes; entre el anillo y el agua, solo hongos chicos que brillan
  const [hx, hy, hw, hh] = ARBOLEDA
  for (let k = 0; k < 520; k++) {
    const tx = hx + (r() - 0.5) * 2 * hw, ty = hy + (r() - 0.5) * 2 * hh
    if (((tx - hx) / hw) ** 2 + ((ty - hy) / hh) ** 2 > 1 || !sueloOk(tx, ty, 1)) continue
    const dentro = enSantuario(tx, ty, 0.82), tam = dentro ? 0 : r() < 0.45 ? 2 : r() < 0.6 ? 1 : 0, x = tx * T, y = ty * T
    if ((dentro && r() < 0.6) || !libreDe(x, y, tam === 2 ? 15 : 8)) continue
    if (dentro && [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.5], [0.6, 0.6], [-0.6, 0.6]].some(([a, b]) => esAgua(tx + a, ty + b))) continue // no pegados al agua (taparían las hierbas de la orilla)
    hongo(x, y, tam, Math.floor(r() * 6), dentro)
  }
  // sobre el risco: hongos y raíces enmarcando la cascada
  for (const [dx, dy, tam] of [[-5.5, -1, 2], [5.6, -0.8, 2], [-3.4, -2.6, 1], [3.6, -2.4, 1], [-7.4, 0.4, 1], [7.2, 0.6, 1], [-2.2, -0.2, 0], [2.4, 0, 0]]) {
    const tx = fx + dx, ty = RISCO[1] + dy
    if (!enRisco(tx, ty) || esAgua(tx, ty) || esAgua(tx - 1, ty) || esAgua(tx + 1, ty) || esAgua(tx, ty + 0.8) || !libreDe(tx * T, ty * T, 8)) continue
    hongo(tx * T, ty * T, tam, (Math.abs(dx * 3) | 0) % 6, tam === 0)
  }
  // nenúfares, flores de loto, juncos y piedritas en el agua quieta (estanques y lago): flotan con un vaivén
  const flotantes = []
  const quieta = (tx, ty) => (enFuente(tx, ty) && !enElipse(tx, ty, ISLA)) || enElipse(tx, ty, LAGO)
  for (let k = 0; k < 900; k++) {
    const [ex, ey, erx, ery] = k % 2 ? FUENTE : LAGO, tx = Math.floor(ex + (r() - 0.5) * 2.2 * erx) + 0.5, ty = Math.floor(ey + (r() - 0.5) * 2.2 * ery) + 0.5
    if (!quieta(tx, ty) || !esAgua(tx, ty) || flotantes.some((f) => Math.abs(f.tx - tx) < 1.5 && Math.abs(f.ty - ty) < 1.5)) continue
    const orilla = !esAgua(tx + 1, ty) || !esAgua(tx - 1, ty) || !esAgua(tx, ty + 1) || !esAgua(tx, ty - 1)
    if (Math.abs(tx - fx) < 2.2 && ty < fy && enFuente(tx, ty)) continue // la caída de la cascada queda libre
    const px = tx * T, py = ty * T
    if (!libreDe(px, py, 6) || columnas.some(([cx, cy]) => Math.abs(px - cx) < 16 && py > cy - 54 && py < cy + 14)) continue // nada flotando bajo una columna, un hongo o una piedra
    let pieza
    if (orilla) pieza = r() < 0.5 ? [9, 0, 16] : r() < 0.5 ? [6, 4, 16] : [7, 4, 16] // juncos (totoras) y hierbas de orilla
    else { const q = r(); pieza = q < 0.3 ? [3 + Math.floor(r() * 3), 0, 16] : q < 0.55 ? [[0, 1, 2, 6][Math.floor(r() * 4)], 0, 16] : q < 0.75 ? [Math.floor(r() * 3), 4, 16] : q < 0.92 ? [3 + Math.floor(r() * 3), 4, 16] : [7, 0, 32] }
    if (r() < 0.35 && !orilla) continue
    flotantes.push({ tx, ty, sx: pieza[0] * 16, fila: pieza[1], w: pieza[2], x: Math.round(tx * T - pieza[2] / 2), y: Math.round(ty * T - 8), f: Math.floor(r() * 4) })
  }
  // ---------- cripta: escalera de piedra que baja bajo tierra, entre columnas ----------
  const [kx, ky] = CRIPTA, cripta = { x: kx * T, y: ky * T }
  objetos.push({ tipo: 'suelo', img: I.cripta, sx: 22, sy: 49, w: 33, h: 31, x: cripta.x - 16, y: cripta.y - 16 })
  choque(cripta.x - 17, cripta.y - 16, cripta.x + 17, cripta.y + 12); ocupa(cripta.x, cripta.y, 26)
  for (const [dx, dy, rota] of [[-30, 2, 0], [30, 2, 0], [-26, 34, 1], [26, 34, 1]]) {
    const x = cripta.x + dx, y = cripta.y + dy
    if (rota) spr(I.cripta, dx < 0 ? 5 : 56, 65, 17, 29, x, y); else spr(I.cripta, dx < 0 ? 4 : 56, 13, 17, 48, x, y)
    choque(x - 7, y - 6, x + 7, y); ocupa(x, y, 13)
  }
  // ---------- torre del mago: piedra, tejado azul con enredaderas y un cristal en la punta ----------
  let torre = null
  if (I.torre) {
    const x = TORRE[0] * T, y = TORRE[1] * T
    spr(I.torre, 10, 2, 60, 135, x, y, { ax: 30, ay: 134, alto: true, ventanas: [[-5, 55], [-15, 46], [22, 46]] }) // ventanas (dx, alto): de noche se encienden
    choque(x - 24, y - 22, x + 24, y - 3); for (let d = -2; d <= 2; d++) ocupa(x + d * 12, y - 10, 18)
    torre = { x, y }
    for (const [dx, dy, c] of [[-1.9, 0.5, 4], [1.9, 0.4, 2]]) hongo(x + dx * T, y + dy * T, 0, c, true) // honguitos que brillan junto a la puerta
  }
  // árboles: borde muy denso y relleno; cerca de los claros, más ralo
  const fuera = (tx, ty) => claroRuinas(tx, ty) || claroAltar(tx, ty) || claroCripta(tx, ty) || claroTorre(tx, ty) || enSantuario(tx, ty, 0.9) || Math.hypot(tx - ENTRADA[0], ty - ENTRADA[1]) < 4 || Math.hypot(tx - portal.x / T, (ty - portal.y / T) * 1.5) < 6
  let narb = 0
  for (let k = 0; k < 16000 && narb < 900; k++) {
    const tx = 0.5 + r() * (AN - 1), ty = 1 + r() * (AL - 1.2), bordeM = Math.min(tx, AN - tx, ty, AL - ty)
    const prob = bordeM < 3 ? 0.97 : bordeM < 6 ? 0.55 : ((tx - hx) / hw) ** 2 + ((ty - hy) / hh) ** 2 < 1 ? 0.04 : ruido(tx * 0.09 + 40, ty * 0.09) > 0.5 ? 0.5 : 0.07 // arboledas tupidas y claros abiertos
    if (r() > prob || fuera(tx, ty) || !sueloOk(tx, ty, 1.3)) continue
    const x = tx * T, y = ty * T
    if (!libreDe(x, y, 12)) continue
    const h = hash(x | 0, y | 0), fila = h < 0.36 ? 1 : h < 0.7 ? 2 : h < 0.8 ? 0 : h < 0.88 ? 4 : h < 0.95 ? 5 : 3
    if (r() < 0.12 && bordeM > 3 && fila !== 5) { spr(I.arbol, 39, /* árbol mediano; en la fila 5 la columna del medio trae otro árbol grande, no uno mediano */ fila * 48 + 16, 18, 32, x, y); choque(x - 3, y - 4, x + 3, y); ocupa(x, y, 9) }
    else { spr(I.arbol, 64, fila * 48, 32, 48, x, y, { ay: 46, arbol: true }); choque(x - 5, y - 6, x + 5, y); ocupa(x, y, 12) }
    narb++
  }
  // flores y honguitos del bosque (de pie: se ordenan con el personaje)
  const FLORES = [[9, 4], [10, 4], [11, 4], [12, 4], [13, 4], [14, 4], [15, 4], [16, 4], [17, 4], [18, 4], [19, 4], [20, 4], [21, 4], [7, 5], [8, 5], [17, 5], [18, 5], [9, 9], [10, 9], [11, 9], [12, 9], [9, 10], [10, 10], [11, 10], [12, 10]]
  for (let k = 0; k < 2400; k++) {
    const tx = r() * AN, ty = 1 + r() * (AL - 1), x = tx * T, y = ty * T
    if (r() > 0.45 || !sueloOk(tx, ty, 0.6) || !libreDe(x, y, 6)) continue
    const [fx, fy] = FLORES[Math.floor(r() * FLORES.length)]
    spr(I.props, fx * T, fy * T, T, T, x, y, { ay: 14 }); ocupa(x, y, 6)
  }
  // arbustos y hongos sueltos
  for (let k = 0; k < 2600; k++) {
    const tx = r() * AN, ty = 1 + r() * (AL - 1), x = tx * T, y = ty * T
    if (fuera(tx, ty) || !sueloOk(tx, ty, 1.1)) continue
    const q = r()
    if (q < 0.5) { if (!libreDe(x, y, 11) || (ruido(tx * 0.09 + 40, ty * 0.09) < 0.5 && r() < 0.7)) continue; const c = r() < 0.5 ? 0 : 1, f = Math.floor(r() * 9); spr(I.arbusto, 9 + c * 48, f * 32, 32, 32, x, y, { ay: 29 }); choque(x - 9, y - 7, x + 9, y); ocupa(x, y, 11) } // en los claros, pocos arbustos
    else if (q < 0.62) { if (!libreDe(x, y, 8)) continue; hongo(x, y, r() < 0.3 ? 1 : 0, Math.floor(r() * 6)) }
    else if (q < 0.68) { if (!libreDe(x, y, 9)) continue; const f = Math.floor(r() * 2); spr(I.piedras2, 5, 3 + f * 15, 22, 13, x, y); /* solo la columna izquierda: la derecha de la hoja son siluetas blancas, no piedras */ choque(x - 8, y - 5, x + 8, y); ocupa(x, y, 9) }
  }
  // borde de la meseta: choque solo en la cara de roca (la mitad de abajo de la loseta del borde); los costados se pueden subir
  const caras = new Set()
  for (let y = 0; y < AL; y++) for (let x = 0; x < AN; x++) if (borde(x, y)) caras.add(y * AN + x)

  // ---------- más allá del borde oeste (solo se ve en el fondo animado) ----------
  // En el fondo, la cámara se corre a la izquierda para que Darlan no quede bajo el panel; el manantial está pegado al borde
  // oeste y se veía un vacío oscuro. Esta franja sigue el bosque con las mismas reglas del mapa (coordenadas negativas):
  // suelo, meseta al norte, árboles tupidos y, a la altura del manantial, hongos gigantes. Nadie camina por aquí.
  const RELLENO = 48 // losetas hacia el oeste
  const relleno = lienzo(RELLENO * T, MH), gr = relleno.getContext('2d')
  const gx = (x) => x - RELLENO // de la franja al mapa
  for (let y = 0; y < AL; y++) for (let x = 0; x < RELLENO; x++) { const [sx, sy] = tierra[Math.floor(hash(gx(x) + 3, y + 9) * tierra.length)]; gr.drawImage(I.pasto, sx, sy, T, T, x * T, y * T, T, T) }
  pintaBlob(gr, pastoClaro, RELLENO, AL, () => true, (x, y) => hash(gx(x) * 7, y * 11))
  pintaBlob(gr, pastoOscuro, RELLENO, AL, (x, y) => !meseta(gx(x), y) && ruido(gx(x) * 0.13, y * 0.13) > 0.56, (x, y) => hash(gx(x) * 5, y * 13))
  pintaBlob(gr, repisa, RELLENO, AL, (x, y) => meseta(gx(x), y), (x, y) => hash(gx(x) * 9, y * 4))
  const azarO = semilla(123)
  for (let k = 0; k < 400; k++) { const x = Math.floor(azarO() * RELLENO), y = Math.floor(azarO() * AL); if (borde(gx(x), y) || borde(gx(x), y + 1)) continue; gr.drawImage(I.props, [1, 3, 4, 5, 7, 8][Math.floor(azarO() * 6)] * T, 4 * T, T, T, x * T + 8, y * T + 8, T, T) }
  // árboles en una rejilla con desorden (tupido, como el borde del mapa); cerca del manantial, hongos gigantes de colores
  for (let ty = 1.2; ty < AL + 1; ty += 1.6) for (let tx = -0.7 - azarO() * 0.5; tx > -RELLENO; tx -= 1.7 + azarO() * 0.6) {
    const x0 = tx + (azarO() - 0.5) * 0.7, y0 = ty + (azarO() - 0.5) * 0.6
    if (borde(Math.floor(x0), Math.floor(y0)) || borde(Math.floor(x0), Math.floor(y0) + 1) || azarO() < 0.12 + 0.3 * ruido(x0 * 0.15 + 9, y0 * 0.15)) continue // claros sueltos, como en el resto del bosque
    const x = x0 * T, y = y0 * T, hongos = ((x0 - ARBOLEDA[0]) / (ARBOLEDA[2] * 1.9)) ** 2 + ((y0 - ARBOLEDA[1]) / ARBOLEDA[3]) ** 2 < 1 && !meseta(Math.floor(x0), Math.floor(y0))
    if (hongos && azarO() < 0.55) { spr(I.hongo, 65, Math.floor(azarO() * 6) * 48 + 2, 31, 46, x, y, { luz: Math.floor(azarO() * 6), relleno: true }); continue }
    const h = hash(x | 0, y | 0), fila = h < 0.36 ? 1 : h < 0.7 ? 2 : h < 0.8 ? 0 : h < 0.88 ? 4 : h < 0.95 ? 5 : 3
    spr(I.arbol, 64, fila * 48, 32, 48, x, y, { ay: 46, arbol: true, relleno: true })
  }
  // arbustos y hongos chicos entre los árboles
  for (let k = 0; k < 500; k++) {
    const tx = -azarO() * (RELLENO - 0.5) - 0.5, ty = 1 + azarO() * (AL - 1)
    if (borde(Math.floor(tx), Math.floor(ty)) || borde(Math.floor(tx), Math.floor(ty) + 1)) continue
    if (azarO() < 0.7) spr(I.arbusto, 9 + (azarO() < 0.5 ? 0 : 48), Math.floor(azarO() * 9) * 32, 32, 32, tx * T, ty * T, { ay: 29, relleno: true })
    else spr(I.hongo, 40, Math.floor(azarO() * 6) * 48 + 20, 15, 24, tx * T, ty * T, { relleno: true })
  }

  // ---------- enemigos ----------
  const enemigos = []
  const pon = (tipo, color, tx, ty) => {
    if (!sueloOk(tx, ty, -9)) return
    const E = TIPOS[tipo], hojas = {}
    for (const a of Object.keys(E.hojas(color))) { const im = I[`${tipo}|${color}|${a}`]; if (im) hojas[a] = { img: im, n: Math.max(1, Math.floor(im.width / 32)) } }
    if (!hojas.quieto) return
    enemigos.push({ tipo, E, hojas, x: tx * T, y: ty * T, x0: tx * T, y0: ty * T, vida: E.vida, est: tipo === 'pincho' ? 'oculto' : 'quieto', t: Math.random() * 2, dir: 'abajo', vx: 0, vy: 0, espera: Math.random() * 2, cd: 0, golpeT: 0 })
  }
  const r2 = semilla(31)
  const grupo = (tipo, colores, n, cx, cy, rad) => { for (let i = 0; i < n * 4 && n > 0; i++) { const a = r2() * 6.283, d = r2() * rad, tx = cx + Math.cos(a) * d, ty = cy + Math.sin(a) * d * 0.7; const antes = enemigos.length; pon(tipo, colores[i % colores.length], tx, ty); if (enemigos.length > antes) n-- } }
  grupo('slime', ['Green'], 4, 92, 46, 6) // cerca de la entrada: fáciles
  grupo('slime', ['Green', 'Blue'], 3, 72, 50, 5)
  grupo('slime', ['Blue'], 3, 44, 52, 5)
  grupo('hongo', ['Red', 'Purple'], 4, 40, 64, 6) // hongos que rondan el bosque de hongos (no entran al manantial)
  grupo('slime', ['Pink'], 3, 40, 75, 5)
  grupo('slimeG', ['Pink'], 1, 8, 66, 3)
  grupo('pincho', [''], 3, 30, 47, 3.6) // ruinas
  grupo('hongo', ['Blue'], 2, 36, 40, 4)
  grupo('slime', ['Blue', 'Green'], 4, 40, 10, 8) // meseta
  grupo('slimeG', ['Blue', 'Green'], 2, 75, 12, 6)
  grupo('pincho', [''], 3, 22, 9, 6.5)
  grupo('hongo', ['Red', 'Blue'], 3, 88, 9, 5) // cerca de la cripta
  grupo('slime', ['Green', 'Pink'], 3, 84, 60, 8) // lago
  grupo('pincho', [''], 2, 79, 69, 3)
  grupo('slimeG', ['Green'], 1, 12, 46, 3)
  grupo('hongo', ['Purple'], 2, 12, 56, 4)

  // ---------- partículas ----------
  const rs = semilla(5)
  const luciernagas = Array.from({ length: 140 }, () => ({ x: rs() * MW, y: rs() * MH, f: rs() * 6.28, v: 3 + rs() * 5 }))
  const motas = Array.from({ length: 50 }, () => ({ x: rs(), y: rs(), f: rs() * 6.28 }))
  const destellos = []
  for (let y = 0; y < AL; y++) for (let x = 0; x < AN; x++) if (agua(x, y) && agua(x + 1, y) && agua(x, y + 1) && hash(x, y * 9) < 0.28) destellos.push({ x: x * T + 3 + hash(x, y) * 10, y: y * T + 4 + hash(y, x) * 8, f: hash(x * 2, y) * 6.28, w: 2 + Math.floor(hash(x, y * 3) * 3) })

  // mariposas de día: muchas junto al manantial y en los claros, algunas sueltas por el bosque
  const mariposas = []
  for (let i = 0; i < 70; i++) {
    let tx, ty
    if (i < 22) { const a = rs() * 6.28, k = 1.1 + rs() * 0.8; tx = fx + Math.cos(a) * FUENTE[2] * k; ty = fy + Math.sin(a) * FUENTE[3] * k }
    else if (i < 30) { tx = RUINAS[0] + (rs() - 0.5) * 9; ty = RUINAS[1] + (rs() - 0.5) * 7 }
    else if (i < 36) { tx = ALTAR[0] + (rs() - 0.5) * 9; ty = ALTAR[1] + (rs() - 0.5) * 7 }
    else { tx = 4 + rs() * (AN - 8); ty = 4 + rs() * (AL - 8) }
    mariposas.push({ x: tx * T, y: ty * T, x0: tx * T, y0: ty * T, f: rs() * 6.28, fila: Math.floor(rs() * 10), v: 0.6 + rs() * 0.6, alto: 6 + rs() * 8 })
  }
  // hadas: lucecitas con alas que giran sobre el estanque (de día se ven tenues; de noche brillan)
  const COLOR_HADA = ['255,170,230', '150,230,255', '255,240,150', '190,255,190', '210,170,255']
  const hadas = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * 6.28, v: 0.25 + rs() * 0.3, rx: 1.5 + rs() * 5, ry: 1 + rs() * 2.6, alto: 14 + rs() * 22, f: rs() * 6.28, c: COLOR_HADA[i % COLOR_HADA.length], x: 0, y: 0, estela: [] }))
  const chispas = [] // suben del agua del manantial
  const B = { AN, AL, MW, MH, I, fondo, relleno: { img: relleno, ancho: RELLENO * T }, objetos, solidos, enemigos, balas: [], corazones: [], luciernagas, motas, destellos, cascadas, puentes, caras, portal, altar: { x: ax * T, y: ay * T },
    flotantes, mariposas, hadas, chispas, cripta, cristal, torre, banco, fuente: { x: fx * T, y: fy * T, rx: FUENTE[2] * T, ry: FUENTE[3] * T }, curaT: 0,
    santuario: (px, py, k = 1) => enSantuario(px / T, py / T, k), orillaFuente: (px, py) => anilloFuente(px / T, py / T),
    entrada: { x: ENTRADA[0] * T, y: ENTRADA[1] * T }, paseo: CAMINOS[0][0].map(([x, y]) => [x * T, y * T]) } // paseo: sendero de la entrada (para el fondo animado)
  B.enPuente = (px, py) => puentes.some((p) => px > p.x0 && px < p.x1 && py > p.pisoY0 && py < p.pisoY1)
  B.aguaEn = (px, py) => { if (B.enPuente(px, py)) return false; return esAgua(Math.floor(px / T) + 0.5, Math.floor(py / T) + 0.5) }
  B.choca = (px, py) => {
    if (px < 2 || py < 6 || py > MH - 2) return true
    if (B.aguaEn(px, py)) return true
    const tx = Math.floor(px / T), ty = Math.floor(py / T)
    if (caras.has(ty * AN + tx) && py - ty * T > 5) return true
    for (const p of puentes) if (px > p.x0 && px < p.x1 && py > p.y0 && py < p.y1 && !(py > p.pisoY0 && py < p.pisoY1)) return true // barandas
    for (const s of solidos) if (px > s[0] && px < s[2] && py > s[1] && py < s[3]) return true
    return false
  }
  return B
}

// ---------- simulación de los enemigos ----------
// devuelve el daño que recibe el personaje en este cuadro (0 si nada)
// otros: jugadores en línea que están en el bosque ({ x, y, desmayado }). Con varios, cada enemigo persigue al más cercano.
// espejo: este navegador no es el anfitrión del bosque (otro jugador simula a los enemigos y manda dónde están, ver fotoBosque):
// aquí solo se suavizan sus posiciones y se calcula el daño que te hacen a ti. alRecoger(id): tomaste un corazón compartido
export function mueveBosque(B, dt, yo, invulnerable, { otros = [], espejo = false, alRecoger = null } = {}) {
  let dano = 0, empuje = null
  const golpea = (n, desde) => { if (invulnerable || dano) return; dano = n; empuje = desde }
  const oye = (tipo, d, alcance = 150) => { if (d < alcance) efecto(tipo, 1 - d / alcance) } // sonido de un enemigo: más fuerte cuanto más cerca
  const refugio = B.santuario(yo.x, yo.y)
  const jugadores = [yo, ...otros]
  // a quién persigue: el jugador más cercano que no esté desmayado ni en el manantial
  const objetivo = (e) => { let m = null, dm = Infinity; for (const p of jugadores) { if (p.desmayado || B.santuario(p.x, p.y)) continue; const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < dm) { dm = d; m = p } } return m }
  for (const e of B.enemigos) {
    const H = e.hojas, dur = (a) => (H[a]?.n || 4) / VEL_ANIM[a]
    if (espejo) { // lo mueve el anfitrión: aquí solo se acerca suave a lo último que mandó y se revisa si te toca
      e.t += dt; e.golpeT = Math.max(0, e.golpeT - dt)
      if (e.est === 'muerto') continue
      e.alfa = Math.min(1, (e.alfa ?? 1) + dt * 2)
      if (e.sx != null) { const k = Math.min(1, dt * 12); e.x += (e.sx - e.x) * k; e.y += (e.sy - e.y) * k }
      if (e.est === 'muere') { if (e.t >= dur('muere') + 0.3) e.est = 'muerto'; continue }
      const dYo = Math.hypot(yo.x - e.x, yo.y - e.y)
      if (e.tipo === 'pincho') { if ((e.est === 'quieto' || e.est === 'escupe') && dYo < e.E.rad + 6) golpea(e.E.dano, e); continue }
      if (e.est === 'ataca') { if (!e.pego && e.t > dur('ataca') * 0.5) { e.pego = true; if (dYo < 24) golpea(e.E.dano, e) } continue }
      if (e.caza && e.tipo !== 'hongo' && e.est !== 'golpe' && dYo < e.E.rad + 5) golpea(e.E.dano, e)
      continue
    }
    e.sx = null // si este navegador pasa a ser espejo, la primera foto lo coloca de golpe
    e.t += dt; e.cd = Math.max(0, e.cd - dt); e.golpeT = Math.max(0, e.golpeT - dt)
    if (e.est === 'muerto') { e.reaparece -= dt; if (e.reaparece <= 0 && jugadores.every((p) => Math.hypot(p.x - e.x0, p.y - e.y0) > 200)) Object.assign(e, { est: e.tipo === 'pincho' ? 'oculto' : 'quieto', vida: e.E.vida, x: e.x0, y: e.y0, t: 0, alfa: 0 }); continue }
    e.alfa = Math.min(1, (e.alfa ?? 1) + dt * 2)
    const p = objetivo(e), q = p || yo, dx = q.x - e.x, dy = q.y - e.y, d = Math.hypot(dx, dy) || 1, dYo = Math.hypot(yo.x - e.x, yo.y - e.y)
    if (e.est === 'muere') { if (e.t >= dur('muere') + 0.3) { e.est = 'muerto'; e.reaparece = 60 } continue }
    if (e.est === 'golpe') { e.x += e.vx * dt; e.y += e.vy * dt; if (B.choca(e.x, e.y)) { e.x -= e.vx * dt; e.y -= e.vy * dt } e.vx *= 1 - Math.min(1, dt * 8); e.vy *= 1 - Math.min(1, dt * 8); if (e.t >= 0.35) { e.est = e.tipo === 'pincho' ? 'quieto' : 'anda'; e.t = 0 } continue }
    const mira = () => { e.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'izq' : 'der') : dy > 0 ? 'abajo' : 'arriba' }
    if (e.tipo === 'pincho') { // planta: sale de la tierra si alguien se acerca, le escupe y se esconde si se alejan todos
      const dp = Math.min(...jugadores.map((j) => Math.hypot(j.x - e.x, j.y - e.y)))
      if (e.est === 'oculto') { if (dp < 96) { e.est = 'sale'; e.t = 0; oye('brota', dYo) } continue }
      if (e.est === 'sale') { if (e.t >= dur('sale')) { e.est = 'quieto'; e.t = 0; e.cd = 0.8 } continue }
      if (e.est === 'entra') { if (e.t >= dur('entra')) { e.est = 'oculto'; e.t = 0 } continue }
      mira()
      if (dp > 140) { e.est = 'entra'; e.t = 0; oye('brota', dYo, 200); continue }
      if (e.est === 'escupe') { if (!e.disparo && e.t > dur('escupe') * 0.5) { e.disparo = true; efecto('escupe', Math.max(0, 1 - dYo / 140)); const v = 74; B.balas.push({ x: e.x, y: e.y - 8, vx: (dx / d) * v, vy: ((dy + 4) / d) * v, t: 0 }) } if (e.t >= dur('escupe')) { e.est = 'quieto'; e.t = 0; e.cd = 1.8 + Math.random() } continue }
      if (e.cd <= 0 && p && d < 120) { e.est = 'escupe'; e.t = 0; e.disparo = false }
      if (dYo < e.E.rad + 6) golpea(e.E.dano, e)
      continue
    }
    if (e.est === 'ataca') { mira(); if (!e.pego && e.t > dur('ataca') * 0.5) { e.pego = true; if (dYo < 24) golpea(e.E.dano, e) } if (e.t >= dur('ataca')) { e.est = 'anda'; e.t = 0; e.cd = 1.2 } continue }
    const caza = !!p && d < 92 // en el manantial no persiguen a nadie
    if (caza && !e.caza) oye(e.tipo === 'hongo' ? 'alertaH' : 'alertaS', dYo) // acaba de ver a alguien
    e.caza = caza
    if (caza) {
      mira()
      if (e.tipo === 'hongo' && d < 20 && e.cd <= 0) { e.est = 'ataca'; e.t = 0; e.pego = false; oye('embiste', dYo); continue }
      // los slimes avanzan a saltitos (solo en la mitad del cuadro en que se estiran)
      const salta = e.tipo === 'hongo' || Math.sin(e.t * 7) > -0.2
      if (e.tipo === 'hongo') { e.pasoS = (e.pasoS || 0) + dt; if (e.pasoS > 0.32) { e.pasoS = 0; oye('pasito', dYo, 120) } }
      else if (salta && !e.salto) oye(e.tipo === 'slimeG' ? 'saltitoG' : 'saltito', dYo)
      e.salto = salta
      const v = e.E.caza * (salta ? 1 : 0.2)
      e.vx = (dx / d) * v; e.vy = (dy / d) * v
      if (dYo < e.E.rad + 5 && e.tipo !== 'hongo') golpea(e.E.dano, e) // a los demás jugadores el daño se lo calcula su propio navegador
    } else {
      e.espera -= dt
      if (e.espera <= 0) {
        if (e.vx || e.vy) { e.vx = e.vy = 0; e.espera = 1.5 + Math.random() * 3 }
        else { if (e.tipo !== 'hongo') oye(e.tipo === 'slimeG' ? 'saltitoG' : 'saltito', dYo, 120); const vuelta = Math.hypot(e.x - e.x0, e.y - e.y0) > 50, ang = vuelta ? Math.atan2(e.y0 - e.y, e.x0 - e.x) : Math.random() * 6.283; e.vx = Math.cos(ang) * e.E.vel; e.vy = Math.sin(ang) * e.E.vel; e.espera = 1 + Math.random() * 2 }
      }
      if (e.vx || e.vy) e.dir = Math.abs(e.vx) > Math.abs(e.vy) ? (e.vx < 0 ? 'izq' : 'der') : e.vy > 0 ? 'abajo' : 'arriba'
    }
    const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt, veda = (px, py) => B.choca(px, py) || (B.santuario(px, py) && !B.santuario(e.x, e.y)) // los enemigos no pisan el manantial
    if (!veda(nx, e.y)) e.x = nx; else e.vx = -e.vx
    if (!veda(e.x, ny)) e.y = ny; else e.vy = -e.vy
    e.est = e.vx || e.vy ? 'anda' : 'quieto'
  }
  // separa a los enemigos que se encimen (lo hace quien los simula)
  const vivos = espejo ? [] : B.enemigos.filter((e) => e.est !== 'muerto' && e.est !== 'oculto' && e.tipo !== 'pincho')
  for (let i = 0; i < vivos.length; i++) for (let j = i + 1; j < vivos.length; j++) { const a = vivos[i], b = vivos[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, m = a.E.rad + b.E.rad; if (d < m) { const p = (m - d) / 2; if (!B.choca(a.x - (dx / d) * p, a.y - (dy / d) * p)) { a.x -= (dx / d) * p; a.y -= (dy / d) * p } if (!B.choca(b.x + (dx / d) * p, b.y + (dy / d) * p)) { b.x += (dx / d) * p; b.y += (dy / d) * p } } }
  // balas de las plantas
  for (let i = B.balas.length - 1; i >= 0; i--) {
    const b = B.balas[i]; b.t += dt
    if (b.choco) { if (b.t > 0.3) B.balas.splice(i, 1); continue }
    b.x += b.vx * dt; b.y += b.vy * dt
    if (Math.hypot(yo.x - b.x, yo.y - 8 - b.y) < 8) { golpea(1, b); b.choco = true; b.t = 0; continue }
    if (b.t > 2.4 || B.choca(b.x, b.y + 8)) { b.choco = true; b.t = 0; oye('chof', Math.hypot(yo.x - b.x, yo.y - b.y)) }
  }
  // corazones que sueltan algunos enemigos: curan medio corazón… o uno entero
  let cura = 0
  for (let i = B.corazones.length - 1; i >= 0; i--) { const c = B.corazones[i]; c.t += dt; if (Math.hypot(yo.x - c.x, yo.y - c.y) < 13) { cura += 2; B.corazones.splice(i, 1); alRecoger?.(c.id) } else if (c.t > 25 && !espejo) B.corazones.splice(i, 1) }
  for (const l of B.luciernagas) { l.f += dt; l.x += Math.sin(l.f * 0.7) * l.v * dt; l.y += Math.cos(l.f * 0.5) * l.v * dt }
  // manantial: junto al agua las hadas curan medio corazón cada poco (y salen chispas alrededor del personaje)
  let manantial = 0
  const junto = refugio && !yo.desmayado && B.orillaFuente(yo.x, yo.y) < 1.6
  B.curaT = junto ? B.curaT + dt : 0
  if (junto && B.curaT > 1.4) { B.curaT = 0; manantial = 1; for (let i = 0; i < 8; i++) B.chispas.push({ x: yo.x + (Math.random() - 0.5) * 16, y: yo.y - Math.random() * 20, vy: -12 - Math.random() * 14, t: 0, vida: 0.8 + Math.random() * 0.6, c: Math.floor(Math.random() * 5) }) }
  // chispas que suben del estanque
  const F = B.fuente
  if (Math.random() < dt * 9) { const a = Math.random() * 6.28, k = Math.sqrt(Math.random()) * 0.9; B.chispas.push({ x: F.x + Math.cos(a) * F.rx * k, y: F.y + Math.sin(a) * F.ry * k, vy: -6 - Math.random() * 8, t: 0, vida: 1.6 + Math.random() * 1.6, c: Math.floor(Math.random() * 5) }) }
  for (let i = B.chispas.length - 1; i >= 0; i--) { const c = B.chispas[i]; c.t += dt; c.y += c.vy * dt; c.x += Math.sin(c.t * 3 + i) * 4 * dt; if (c.t > c.vida) B.chispas.splice(i, 1) }
  // hadas: giran sobre el agua y alrededor del cristal de la isla; dejan una estela de brillitos
  for (const h of B.hadas) {
    h.a += h.v * dt; h.f += dt
    h.x = F.x + Math.cos(h.a) * h.rx * T + Math.sin(h.a * 2.3 + h.f * 0.2) * 10
    h.y = F.y + Math.sin(h.a) * h.ry * T + Math.cos(h.a * 1.7) * 6
    h.estela.unshift([h.x, h.y - h.alto - Math.sin(h.f * 2) * 4]); if (h.estela.length > 10) h.estela.pop()
  }
  // un tintineo de vez en cuando si estás cerca del manantial
  const dF = Math.hypot(yo.x - F.x, (yo.y - F.y) * 1.4)
  if (dF < 220 && Math.random() < dt * 0.5) efecto('hada', 0.6 * (1 - dF / 220))
  // mariposas: revolotean alrededor de su lugar
  for (const m of B.mariposas) {
    m.f += dt * m.v
    m.x = m.x0 + Math.sin(m.f * 0.9) * 28 + Math.sin(m.f * 2.3) * 8
    m.y = m.y0 + Math.cos(m.f * 0.7) * 18 + Math.sin(m.f * 3.1) * 5
    if (Math.hypot(yo.x - m.x, yo.y - m.y) < 22) { m.x0 += (m.x - yo.x) * dt * 3; m.y0 += (m.y - yo.y) * dt * 3 } // se apartan si pasas cerca
  }
  return { dano, empuje, cura, manantial }
}

// golpe del personaje con la herramienta: daña a los enemigos que tenga delante; devuelve cuántos alcanzó
export function golpeaBosque(B, yo, fuerza, vol = 1) { // vol: volumen del sonido (golpes de otros jugadores, más bajito si están lejos)
  const fx = yo.x + (yo.dir === 'izq' ? -12 : yo.dir === 'der' ? 12 : 0), fy = yo.y - 4 + (yo.dir === 'abajo' ? 10 : yo.dir === 'arriba' ? -12 : 0)
  let n = 0
  for (const e of B.enemigos) {
    if (['muerto', 'muere', 'oculto', 'sale', 'entra'].includes(e.est)) continue
    const d = Math.hypot(e.x - fx, e.y - 6 - fy)
    if (d > 15 + e.E.rad) continue
    n++; e.vida -= fuerza; e.t = 0; e.golpeT = 0.18
    const ang = Math.atan2(e.y - yo.y, e.x - yo.x), emp = e.tipo === 'pincho' ? 0 : e.tipo === 'slimeG' ? 70 : 150
    e.vx = Math.cos(ang) * emp; e.vy = Math.sin(ang) * emp
    if (vol > 0.02) efecto(e.vida <= 0 ? 'derrota' : 'impacto', (e.tipo.startsWith('slime') ? 1 : 0.5) * vol)
    if (e.vida <= 0) { e.est = 'muere'; if (Math.random() < (e.tipo === 'slimeG' ? 1 : 0.3)) B.corazones.push({ id: Math.random().toString(36).slice(2, 10), x: e.x, y: e.y, t: 0 }) }
    else e.est = 'golpe'
  }
  return n
}

// ---------- bosque compartido en línea: el anfitrión manda una «foto» de los enemigos cercanos y los demás la aplican ----------
const ESTADOS = ['quieto', 'anda', 'golpe', 'ataca', 'muere', 'muerto', 'oculto', 'sale', 'entra', 'escupe'], DIRS_E = ['abajo', 'arriba', 'izq', 'der']
const r1 = (v) => Math.round(v * 10) / 10
export function fotoBosque(B, jugadores) {
  const l = []
  B.enemigos.forEach((e, i) => { if (e.est !== 'muerto' && l.length < 40 && jugadores.some((p) => Math.hypot(p.x - e.x, p.y - e.y) < 420)) l.push([i, r1(e.x), r1(e.y), ESTADOS.indexOf(e.est), DIRS_E.indexOf(e.dir), e.vida, e.caza ? 1 : 0]) })
  return { k: 'ene', l, b: B.balas.filter((b) => !b.choco).slice(0, 12).map((b) => [r1(b.x), r1(b.y), r1(b.vx), r1(b.vy)]), c: B.corazones.slice(0, 12).map((c) => [c.id, r1(c.x), r1(c.y)]) }
}
export function aplicaFoto(B, f) {
  const num = (v) => typeof v === 'number' && Number.isFinite(v)
  if (!Array.isArray(f?.l)) return
  for (const a of f.l) {
    if (!Array.isArray(a) || !a.slice(0, 7).every(num)) continue
    const [i, x, y, es, di, vida, caza] = a, e = B.enemigos[i]; if (!e) continue
    const est = ESTADOS[es] || 'quieto'
    if (e.est !== est) { e.est = est; e.t = 0; e.pego = false }
    if (vida < e.vida) e.golpeT = 0.18
    e.vida = vida; e.dir = DIRS_E[di] || e.dir; e.caza = !!caza
    if (e.sx == null || Math.hypot(x - e.x, y - e.y) > 80) { e.x = x; e.y = y } // primera foto o salto grande: directo
    e.sx = x; e.sy = y
  }
  if (Array.isArray(f.b)) B.balas = f.b.filter((b) => Array.isArray(b) && b.slice(0, 4).every(num)).map(([x, y, vx, vy]) => ({ x, y, vx, vy, t: 0 }))
  if (Array.isArray(f.c)) { B.recogidos ??= new Set(); B.corazones = f.c.filter((c) => Array.isArray(c) && typeof c[0] === 'string' && num(c[1]) && num(c[2]) && !B.recogidos.has(c[0])).map(([id, x, y]) => B.corazones.find((c) => c.id === id) || { id, x, y, t: 0 }) }
}

// ---------- dibujo ----------
const CORAZON = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...']
function corazon(ctx, x, y) {
  ctx.fillStyle = '#2e222f'; for (let j = -1; j <= CORAZON.length; j++) for (let i = -1; i <= 7; i++) { let n = false; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (CORAZON[j + a]?.[i + b] === '#') n = true; if (n && CORAZON[j]?.[i] !== '#') ctx.fillRect(x + i, y + j, 1, 1) }
  for (let j = 0; j < CORAZON.length; j++) for (let i = 0; i < 7; i++) if (CORAZON[j][i] === '#') { ctx.fillStyle = j < 2 && i > 0 && i < 3 ? '#ff9aa8' : '#e83b52'; ctx.fillRect(x + i, y + j, 1, 1) }
}
function dibujaEnemigo(ctx, e, t, calmo) {
  if (e.est === 'muerto' || e.est === 'oculto') return
  const a = e.est === 'golpe' ? 'golpe' : e.hojas[e.est] ? e.est : 'quieto', h = e.hojas[a]
  const fin = ['muere', 'sale', 'entra', 'ataca', 'escupe'].includes(a)
  const fr = calmo && !fin ? 0 : fin ? Math.min(h.n - 1, Math.floor(e.t * VEL_ANIM[a])) : Math.floor(e.t * VEL_ANIM[a]) % h.n
  const fila = FILA[e.dir] ?? 0, x = Math.round(e.x), y = Math.round(e.y)
  ctx.globalAlpha = (e.alfa ?? 1) * (a === 'muere' ? Math.max(0, 1 - Math.max(0, e.t - (h.n / VEL_ANIM.muere)) / 0.3) : 1)
  ctx.fillStyle = 'rgba(10,20,20,.25)'; ctx.beginPath(); ctx.ellipse(x, y, e.E.rad + 1, (e.E.rad + 1) * 0.4, 0, 0, 7); ctx.fill()
  ctx.drawImage(h.img, fr * 32, fila * 32, 32, 32, x - 16, y - e.E.ay, 32, 32)
  if (e.golpeT > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7; ctx.drawImage(h.img, fr * 32, fila * 32, 32, 32, x - 16, y - e.E.ay, 32, 32); ctx.globalCompositeOperation = 'source-over' }
  ctx.globalAlpha = 1
  // barrita de vida cuando ya lo golpearon
  if (e.vida < e.E.vida && e.vida > 0) { const w = 14, k = e.vida / e.E.vida; ctx.fillStyle = '#2e222f'; ctx.fillRect(x - w / 2 - 1, y - e.E.ay - 2, w + 2, 4); ctx.fillStyle = '#e83b52'; ctx.fillRect(x - w / 2, y - e.E.ay - 1, Math.round(w * k), 2) }
}

// lista: [{ y, dibuja() }] con el personaje y quien más haya; aquí se suman suelo, objetos, enemigos y efectos
export function dibujaBosque(ctx, B, { cx, cy, W, H, t, calmo, extra, ambiente, yo = null }) {
  const I = B.I
  ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#0d1f1d'; ctx.fillRect(0, 0, W, H)
  ctx.drawImage(B.fondo, cx, cy, W, H, 0, 0, W, H)
  if (cx < 0 && B.relleno) ctx.drawImage(B.relleno.img, -B.relleno.ancho - cx, -cy) // el bosque sigue más allá del borde oeste
  ctx.save(); ctx.translate(-cx, -cy)
  for (const d of B.destellos) { if (d.x < cx || d.x > cx + W || d.y < cy || d.y > cy + H) continue; const s = Math.sin(t * 2 + d.f); if (s > 0.6) { ctx.fillStyle = s > 0.88 ? '#ffffff' : '#bfe6ff'; ctx.fillRect(Math.round(d.x), Math.round(d.y), d.w, 1) } }
  const vis = (x, y, m = 80) => x > cx - m && x < cx + W + m && y > cy - 20 && y < cy + H + m
  const noche = Math.min(1, Math.max(0, (ambiente.oscuro - 0.2) / 0.5))
  // nenúfares, lotos y juncos: se mecen sobre el agua (4 cuadros por pieza, uno debajo del otro)
  for (const f of B.flotantes) { if (!vis(f.x, f.y, 40)) continue; const fr = calmo ? 0 : Math.floor(t * 1.6 + f.f) % 4; ctx.drawImage(I.flota, f.sx, (f.fila + fr) * 16, f.w, 16, f.x, f.y, f.w, 16) }
  for (const o of B.objetos) if (o.tipo === 'puente' && vis(o.x + 30, o.y + 25)) ctx.drawImage(o.img, 9, 4, 61, 51, o.x, o.y, 61, 51)
  for (const o of B.objetos) if (o.tipo === 'suelo' && vis(o.x, o.y)) ctx.drawImage(o.img, o.sx, o.sy, o.w, o.h, o.x, o.y, o.w, o.h)
  const lista = []
  for (const o of B.objetos) if (o.tipo !== 'puente' && o.tipo !== 'suelo' && vis(o.x, o.y)) lista.push({ y: o.y, o })
  for (const e of B.enemigos) if (vis(e.x, e.y)) lista.push({ y: e.y, e })
  for (const c of B.corazones) if (vis(c.x, c.y)) lista.push({ y: c.y, c })
  for (const x of extra) lista.push(x)
  lista.sort((a, b) => a.y - b.y)
  for (const it of lista) {
    if (it.dibuja) { it.dibuja(); continue }
    if (it.e) { dibujaEnemigo(ctx, it.e, t, calmo); continue }
    if (it.c) { const c = it.c, sube = Math.round(Math.sin(t * 4 + c.x) * 1.5); if (c.t < 20 || Math.floor(t * 8) % 2) corazon(ctx, Math.round(c.x) - 3, Math.round(c.y) - 10 + sube); continue }
    const o = it.o
    if (o.tipo === 'cascada') { const fr = calmo ? 0 : Math.floor(t * 10) % 8; ctx.drawImage(I.cascada, fr * 64, 0, 64, 64, o.c.x, o.c.y, 64, 64); continue }
    const fr = o.anim && !calmo ? Math.floor(t * o.anim[2]) % o.anim[0] : 0
    if (o.alto && yo && yo.y < o.y - 4 && yo.y > o.y - o.ay + 16 && Math.abs(yo.x - o.x) < o.w / 2) ctx.globalAlpha = 0.5 // detrás de la torre: se transparenta
    ctx.drawImage(o.img, o.sx + fr * (o.anim ? o.anim[1] : 0), o.sy, o.w, o.h, o.x - o.ax, o.y - o.ay, o.w, o.h)
    ctx.globalAlpha = 1
  }
  // balas: bolitas verdes que vuelan (y salpican al chocar)
  for (const b of B.balas) {
    if (b.choco) { const k = Math.min(2, Math.floor(b.t * 10)); ctx.drawImage(I.bala, 192 + k * 32 + 8, 28, 24, 12, Math.round(b.x) - 12, Math.round(b.y) - 2, 24, 12) }
    else { ctx.fillStyle = 'rgba(10,20,20,.25)'; ctx.fillRect(Math.round(b.x) - 2, Math.round(b.y) + 8, 5, 2); ctx.drawImage(I.bala, 78, 5, 6, 6, Math.round(b.x) - 3, Math.round(b.y) - 3, 6, 6) }
  }
  // mariposas (de día; al anochecer se esconden): sombrita en el suelo y la mariposa más arriba
  const dia = 1 - noche
  if (dia > 0.05) for (const m of B.mariposas) {
    if (!vis(m.x, m.y, 20) || m.vuelve > t) continue
    const fr = calmo ? 0 : Math.floor(t * 9 + m.f * 3) % 7, alto = m.alto + Math.sin(m.f * 4) * 2
    ctx.globalAlpha = 0.18 * dia; ctx.fillStyle = '#0a1414'; ctx.fillRect(Math.round(m.x) - 2, Math.round(m.y), 4, 1)
    ctx.globalAlpha = dia; ctx.drawImage(I.mariposa, fr * 16, m.fila * 16, 16, 16, Math.round(m.x) - 8, Math.round(m.y - alto) - 8, 16, 16)
  }
  ctx.globalAlpha = 1
  ctx.restore()
  // luz de cada bioma (se mezcla suave según dónde mira la cámara):
  // bosque profundo: sombrío y verde, como bajo el follaje · manantial de las hadas: más claro, frío y lavanda, con un velo mágico
  const amb = ambiente, mm = luzManantial(cx + W / 2, cy + H / 2), mix = (a, b) => a + (b - a) * mm
  ctx.globalCompositeOperation = 'multiply'
  ctx.fillStyle = `rgb(${Math.round(amb.c[0] * mix(0.72, 0.9))},${Math.round(amb.c[1] * mix(0.87, 0.88))},${Math.round(amb.c[2] * mix(0.72, 1))})`; ctx.fillRect(0, 0, W, H)
  ctx.globalCompositeOperation = 'lighter'
  if (mm > 0.01) { const v = ctx.createLinearGradient(0, 0, 0, H); v.addColorStop(0, `rgba(150,110,255,${0.11 * mm})`); v.addColorStop(0.55, `rgba(110,170,255,${0.06 * mm})`); v.addColorStop(1, `rgba(90,220,255,${0.09 * mm})`); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H) }
  const brillo = (x, y, rr, a, c) => { const gr = ctx.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = gr; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2) }
  const LUZ_HONGO = ['255,90,110', '255,150,210', '90,200,255', '140,255,140', '200,120,255', '255,170,70']
  for (const o of B.objetos) if (o.luz != null) { const x = o.x - cx, y = o.y - (o.luzY ?? 30) - cy; if (x > -40 && x < W + 40 && y > -40 && y < H + 40) brillo(x, y, o.luzR ?? 26, 0.08 + 0.3 * noche, LUZ_HONGO[o.luz]) }
  // torre del mago: las ventanas se encienden al anochecer y el cristal de la punta late
  if (B.torre) {
    const x = B.torre.x - cx, y = B.torre.y - cy
    if (x > -80 && x < W + 80 && y > -40 && y < H + 160) {
      for (const [dx, al] of B.objetos.find((o) => o.ventanas).ventanas) brillo(x + dx, y - al, 12, 0.5 * noche * (0.85 + 0.15 * Math.sin(t * 3 + dx)), '255,190,90')
      brillo(x + 1, y - 128, 18, 0.18 + 0.3 * noche + Math.sin(t * 2) * 0.06, '120,230,255')
    }
  }
  // manantial: el agua brilla (late suave), el cristal de la isla ilumina y suben chispas de colores
  const F = B.fuente, fxp = F.x - cx, fyp = F.y - cy
  if (fxp > -260 && fxp < W + 260 && fyp > -200 && fyp < H + 200) {
    const late = Math.sin(t * 1.3) * 0.03
    ctx.save(); ctx.translate(fxp, fyp); ctx.scale(1, F.ry / F.rx); brillo(0, 0, F.rx * 1.25, 0.1 + 0.16 * noche + late, '120,220,255'); ctx.restore()
    brillo(B.cristal.x - cx, B.cristal.y - 14 - cy, 34, 0.22 + 0.3 * noche + Math.sin(t * 2.4) * 0.05, '150,240,255')
    brillo(B.cristal.x - cx, B.cristal.y - 40 - cy, 22, 0.08 + 0.12 * noche, '255,190,240')
  }
  const COLOR_CHISPA = ['255,170,230', '150,230,255', '255,240,150', '190,255,190', '210,170,255']
  for (const c of B.chispas) { const x = Math.round(c.x - cx), y = Math.round(c.y - cy); if (x < 0 || x > W || y < 0 || y > H) continue; const a = Math.sin((c.t / c.vida) * Math.PI) * (0.5 + 0.5 * noche); ctx.fillStyle = `rgba(${COLOR_CHISPA[c.c]},${a})`; ctx.fillRect(x, y, 1, 1); if (Math.sin(t * 9 + c.x) > 0.3) { ctx.fillStyle = `rgba(${COLOR_CHISPA[c.c]},${a * 0.35})`; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3) } }
  // hadas: cuerpecito brillante, alitas que aletean y estela
  for (const h of B.hadas) {
    const [hx, hy] = h.estela[0] || [h.x, h.y], x = Math.round(hx - cx), y = Math.round(hy - cy)
    if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue
    const fuerza = 0.55 + 0.45 * noche
    h.estela.forEach(([ex, ey], i) => { if (i % 2) return; ctx.fillStyle = `rgba(${h.c},${(0.5 - i * 0.05) * fuerza})`; ctx.fillRect(Math.round(ex - cx), Math.round(ey - cy), 1, 1) })
    brillo(x, y, 14, 0.35 * fuerza, h.c)
    const ala = calmo ? 1 : Math.floor(t * 20 + h.f) % 2
    ctx.fillStyle = `rgba(255,255,255,${0.55 * fuerza})`
    if (ala) { ctx.fillRect(x - 3, y - 2, 2, 2); ctx.fillRect(x + 2, y - 2, 2, 2) } else { ctx.fillRect(x - 3, y, 2, 1); ctx.fillRect(x + 2, y, 2, 1) }
    ctx.fillStyle = `rgba(${h.c},${fuerza})`; ctx.fillRect(x - 1, y - 1, 2, 2); ctx.fillStyle = `rgba(255,255,255,${fuerza})`; ctx.fillRect(x, y - 1, 1, 1)
  }
  { const x = B.altar.x - cx, y = B.altar.y - cy; brillo(x, y, 40, 0.12 + 0.25 * noche + Math.sin(t * 2) * 0.04, '120,255,230') }
  for (const f of B.luciernagas) { const x = f.x - cx, y = f.y - cy; if (x < 0 || x > W || y < 0 || y > H) continue; const b = (Math.sin(f.f * 2.2) + 1) / 2, a = 0.25 + 0.75 * noche; ctx.fillStyle = `rgba(220,255,120,${0.85 * b * a})`; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); ctx.fillStyle = `rgba(220,255,120,${0.2 * b * a})`; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3) }
  // motas de polvo que flotan en la luz del día
  if (!calmo) for (const m of B.motas) { const x = ((m.x * W + t * 6 + Math.sin(t * 0.6 + m.f) * 12) % W + W) % W, y = ((m.y * H - t * 4) % H + H) % H; ctx.fillStyle = `rgba(255,250,200,${0.25 * (1 - noche) * ((Math.sin(t + m.f) + 1) / 2)})`; ctx.fillRect(Math.round(x), Math.round(y), 1, 1) }
  ctx.globalCompositeOperation = 'source-over'
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75)
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(${Math.round(mix(0, 34))},${Math.round(mix(12, 12))},${Math.round(mix(6, 60))},${mix(0.52, 0.4)})`); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H)
}
// 0 en el bosque, 1 en el manantial: sube suave al acercarse al santuario (px del mundo)
function luzManantial(px, py) {
  const [sx, sy, rx, ry] = SANTUARIO, d = Math.hypot((px / T - sx) / rx, (py / T - sy) / ry), k = Math.min(1, Math.max(0, (1.55 - d) / 0.6))
  return k * k * (3 - 2 * k)
}
