// Playa: zona propia del modo jugar, al sur del pueblo (se baja por el camino que sale de la granja hacia el sur).
// Arena con palmeras, sombrillas, toallas y castillos; el mar con oleaje animado (4 cuadros), dos muelles de madera,
// un bote amarrado, una roca con una sirena y una laguna al este. Fauna: gaviotas que caminan, picotean, se asustan y
// vuelan; bandadas que cruzan el cielo; cangrejitos en la orilla; pelícanos en los muelles; delfines que saltan mar adentro.
// Con la caña (herramienta 4) se pesca en cualquier orilla o desde los muelles; los «puntos de pesca» (ondas en el agua)
// pican antes y dan peces más raros. La lógica de la pesca vive en granja.js (es la misma en el lago del pueblo).
// Todo con el Farm RPG - Tiny Asset Pack de EmanuelleDev.
import { aprendeBlob, pintaBlob, lienzo, T } from './teselas.js'

export const AN = 100, AL = 64 // losetas
const MW = AN * T, MH = AL * T
const lerp = (a, b, t) => a + (b - a) * t
function hash(x, y) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ 0x2f6b9e31; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
function ruido(x, y) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), sx), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), sx), sy) }
function semilla(n) { let s = n >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296) }

// ---------- mapa (en losetas) ----------
// la orilla ondula de oeste a este; al este una laguna se mete en la arena unida al mar por un canal
const orilla = (x) => 31 + 2.2 * Math.sin(x * 0.085 + 0.6) + 1.2 * Math.sin(x * 0.21 + 2)
const LAGUNA = [85, 21, 8.5, 5.5], CANAL = 86.5
const enElipse = (x, y, [cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (ruido(x * 0.5, y * 0.5) - 0.5) * 0.3 < 1
const esMar = (x, y) => y > orilla(x) + (ruido(x * 0.4, 3) - 0.5) * 0.8 || enElipse(x, y, LAGUNA) || (Math.abs(x - CANAL) < 3 + (ruido(2, y * 0.4) - 0.5) && y > LAGUNA[1])
// profundidad aproximada (losetas desde la orilla): la laguna y el canal son bajitos
const hondo = (x, y) => (Math.abs(x - CANAL) < 5 && y < orilla(x) + 3) || enElipse(x, y, LAGUNA) ? 1 : y - orilla(x)
// muelles: rectángulos [x0, y0, x1, y1) en losetas (se unen en una sola forma)
const SUR_O = Math.floor(orilla(25.5)) - 1, SUR_E = Math.floor(orilla(51.5)) - 1
// muelle oeste: pasarela desde la arena, plataforma con la casa del pescador y, al este de la casa, el embarcadero donde
// está amarrado el barco (el barco flota en la ensenada que queda entre la pasarela y el embarcadero)
const MUELLES = [[24, SUR_O, 27, 40], [15, 39, 27, 48], [27, 45, 42, 48], [50, SUR_E, 53, 40], [50, 37, 71, 40]]
const CASA = [19.6, 45.7] // pie de la casa del pescador (losetas)
const BARCO = [34.6, 44.25] // pie (centro abajo) del barco amarrado
const ROCA = [10.5, 36.4] // roca de la sirena, cerca de la orilla oeste (se le habla desde la arena)
const HONDO_NADO = 9 // losetas mar adentro hasta donde se puede nadar (más allá, muy hondo)
const ENTRADA = [36, 2] // llegando desde el pueblo (el camino del sur de la granja termina en x = 36)

export async function armaPlaya(cargar) {
  const I = {}, tareas = []
  const pide = (k, u) => tareas.push(cargar(u).then((i) => { I[k] = i }))
  const B = 'Objects/Exterior/Beach/', AB = 'Animals/Forest/Beach/'
  Object.entries({
    playa: 'Tileset/Beach animations tiles.png', muelle: 'Tileset/Bridge Beach Tileset.png',
    palmera: 'Crops/Fruits Tree/Summer/Coconut tree.png', hamaca: B + 'Coconut Tree.png', sombrilla: B + 'Beach Umbrella.png', silla: B + 'Beach Chair with Umbrella.png',
    tumbona: B + 'Lounge Chair.png', toalla: B + 'Beach Towel.png', piedras: B + 'Stones.png', piedras2: B + 'Stones 2.png', piedras3: B + 'Stones 3.png', piedras4: B + 'Stones 4.png',
    moai: B + 'Moai.png', parrilla: B + 'Grill.png', colgado: B + 'Fish.png', cajas: B + 'Fish Crate.png', barril: B + 'Fish Barrel.png', salvavidas: B + 'Life Ring.png',
    castillo: B + 'Sandcastle.png', castillo2: B + 'Sandcastle 2.png', letrero: B + 'Beach Plates.png', globos: B + 'Balloons.png', basura: B + 'Trash Can.png', mesita: B + 'Small Table.png',
    pelota: B + 'Beach Volleyball Ball.png', balde: B + 'Beach Bucket.png', coco: B + 'Coconut Water.png', radio: B + 'Radio.png', puesto: B + 'Tent.png', bote: B + 'Wood Boat.png', canoa: B + 'wood canoe.png',
    casa: "Objects/Exterior/Houses/NPCS houses/Fishman/Fishman house.png", farol: 'Objects/Exterior/Street Lamp.png',
    estacas: B + 'Props.png', olas: B + 'props 1.png', coral: B + 'sea coral.png', burbujas: B + 'bubbles.png', banca: B + 'Wooden Bench.png',
    gaviota: AB + 'seagull.png', pelicano: AB + 'Pelican.png', punto: B + 'FishPoint.png', salto: B + 'Fish point small.png', cangrejo: 'Animals/Forest/Bugs/Beach Hopper.png',
    sirena: "Character/NPC'S/Mermaid/Premade/Nixie/Sprite.png", brillos: 'Objects/Props/Water props.png', props: 'Tileset/ALL props seasons.png',
    delfin0: AB + 'Blue Dolphin.png', delfin1: AB + 'Pink Dolphin.png', delfin2: AB + 'Purple Dolphin.png', delfin3: AB + 'Green Dolphin.png',
  }).forEach(([k, u]) => pide(k, u))
  await Promise.all(tareas)

  // ---------- celdas ----------
  const MAR = Array.from({ length: AL }, (_, y) => Array.from({ length: AN }, (_, x) => esMar(x + 0.5, y + 0.5)))
  const MUE = Array.from({ length: AL }, (_, y) => Array.from({ length: AN }, (_, x) => MUELLES.some(([x0, y0, x1, y1]) => x >= x0 && x < x1 && y >= y0 && y < y1)))
  const mar = (x, y) => x < 0 || y < 0 || x >= AN ? y > 30 : y >= AL ? true : MAR[y][x]
  const muelle = (x, y) => !!MUE[y]?.[x]
  // ¿hay muelle a menos de m losetas? (incluye la fila de pilotes, que se dibuja bajo el borde sur). Sirve para que los
  // peces que saltan, las ondas, los delfines y las gaviotas en el agua no aparezcan encima de los tablones
  const cercaMuelle = (tx, ty, m) => { for (let y = Math.floor(ty - m - 1); y <= Math.floor(ty + m); y++) for (let x = Math.floor(tx - m); x <= Math.floor(tx + m); x++) if (muelle(x, y)) return true; return false }
  // el barco tapa el agua de la ensenada: ahí no se pesca ni salta nada
  const BX = BARCO[0] * T, BY = BARCO[1] * T
  const enBarco = (px, py, m = 0) => px > BX - 78 - m && px < BX + 78 + m && py > BY - 80 - m && py < BY + 6 + m

  // ---------- suelo: 4 versiones (el oleaje y el agua bajo los muelles se animan) ----------
  const azul = (r, g, b, a) => a > 128 && b > r + 30, opaco = (r, g, b, a) => a > 128
  const agua = aprendeBlob(I.playa, [[0, 0, 12, 4]], azul)
  const medio = aprendeBlob(I.playa, [[12, 8, 12, 4]], opaco), oscuro = aprendeBlob(I.playa, [[12, 4, 12, 4]], opaco)
  const ARENA = [[12 * T, 12 * T], [13 * T, 12 * T], [14 * T, 12 * T]]
  // el oleaje: se anota qué loseta va en cada celda y se pinta 4 veces, bajando 4 filas por cuadro
  const olas = []; pintaBlob({ drawImage: (im, sx, sy, w, h, dx, dy) => olas.push([sx, sy, dx, dy]) }, agua, AN, AL, (x, y) => mar(x, y), (x, y) => hash(x * 7, y * 3))
  const fondos = []
  const r = semilla(41)
  // detalles planos: conchas y estrellas en la arena, algas y conchas bajo el agua (hoja «sea coral»)
  const planos = []
  for (let k = 0; k < 170; k++) {
    const x = r() * AN, y = r() * AL, tx = Math.floor(x), ty = Math.floor(y)
    if (muelle(tx, ty)) continue
    if (!mar(tx, ty) && ty > 6 && !mar(tx, ty + 1) && r() < 0.32) planos.push([[0, 1][Math.floor(r() * 2)] * 16, Math.floor(r() * 4) * 16, x * T, y * T]) // estrella o concha
    else if (mar(tx, ty) && mar(tx + 1, ty) && mar(tx, ty + 1) && hondo(x, y) < 6 && hondo(x, y) > 1) planos.push([[0, 1, 2, 2][Math.floor(r() * 4)] * 16, (5 + Math.floor(r() * 4)) * 16, x * T, y * T])
  }
  for (let f = 0; f < 4; f++) {
    const c = lienzo(MW, MH), g = c.getContext('2d')
    for (let y = 0; y < AL; y++) for (let x = 0; x < AN; x++) { const [sx, sy] = ARENA[Math.floor(hash(x + 5, y * 3) * 3)]; g.drawImage(I.playa, sx, sy, T, T, x * T, y * T, T, T) }
    for (const [sx, sy, dx, dy] of olas) g.drawImage(I.playa, sx, sy + f * 64, T, T, dx, dy, T, T)
    pintaBlob(g, medio, AN, AL, (x, y) => mar(x, y) && hondo(x + 0.5, y + 0.5) > 5, (x, y) => hash(x * 3, y * 9))
    pintaBlob(g, oscuro, AN, AL, (x, y) => mar(x, y) && hondo(x + 0.5, y + 0.5) > 12, (x, y) => hash(x * 5, y * 7))
    for (const [sx, sy, dx, dy] of planos) g.drawImage(I.coral, sx, sy, 16, 16, Math.round(dx) - 8, Math.round(dy) - 8, 16, 16)
    pintaMuelles(g, f)
    fondos.push(c)
  }
  // muelles: tablones con borde (pieza de 3×3 de la hoja) y, debajo del borde sur, los pilotes con el agua que se mueve
  function pintaMuelles(g, f) {
    for (let y = 0; y < AL; y++) for (let x = 0; x < AN; x++) {
      if (!muelle(x, y)) continue
      const n = muelle(x, y - 1), s = muelle(x, y + 1), o = muelle(x - 1, y), e = muelle(x + 1, y)
      const col = !o ? 0 : !e ? 3 : 1 + (x % 2), fila = !n ? 1 : !s ? 3 : 2
      g.drawImage(I.muelle, col * T, fila * T, T, T, x * T, y * T, T, T)
      if (!s) { const pc = !o ? 0 : !e ? 3 : 1 + ((x + 1) % 2); g.drawImage(I.muelle, pc * T, (5 + f) * T, T, T, x * T, (y + 1) * T, T, T) } // pilotes
      if (!n && !mar(x, y - 1)) g.drawImage(I.muelle, 7 * T, 5 * T, 2 * T, T, x * T - 8, y * T - 10, 2 * T, T) // montoncito de arena donde empieza
    }
  }

  // ---------- objetos ----------
  const objetos = [], solidos = [], ocupado = []
  const libreDe = (x, y, rad) => ocupado.every(([ox, oy, or]) => Math.hypot(x - ox, (y - oy) * 1.3) > rad + or)
  const ocupa = (x, y, rad) => ocupado.push([x, y, rad])
  const spr = (img, sx, sy, w, h, x, y, op = {}) => { const o = { img, sx, sy, w, h, x: Math.round(x), y: Math.round(y), ax: op.ax ?? Math.round(w / 2), ay: op.ay ?? h - 1, ...op }; objetos.push(o); return o }
  const choque = (x, y, w, h) => solidos.push([x - w / 2, y - h, x + w / 2, y]) // rectángulo apoyado en (x, y)
  const arena = (tx, ty, m = 1) => { for (let dy = -m; dy <= m; dy++) for (let dx = -m; dx <= m; dx++) { const X = Math.floor(tx + dx), Y = Math.floor(ty + dy); if (mar(X, Y) || muelle(X, Y)) return false } return tx > 1 && tx < AN - 1 && ty > 1 }
  const enCamino = (tx, ty) => Math.abs(tx - ENTRADA[0]) < 3.2 && ty < 12 // la bajada desde el pueblo queda despejada
  const pon = (k, tx, ty, rad, fn) => { if (!arena(tx, ty) || enCamino(tx, ty) || !libreDe(tx * T, ty * T, rad)) return false; ocupa(tx * T, ty * T, rad); fn(tx * T, ty * T); return true }

  // letrero de bienvenida junto a la bajada
  pon('letrero', ENTRADA[0] + 4, 5, 18, (x, y) => { spr(I.letrero, 1, 6, 31, 24, x, y); choque(x, y, 24, 6) })
  // zona de sombrillas al oeste: sillas con sombrilla, tumbonas y toallas
  const usados = new Set()
  const variante = (n, k) => { let v = Math.floor(r() * n); for (let i = 0; i < n && usados.has(k + v); i++) v = (v + 1) % n; usados.add(k + v); return v }
  for (const [tx, ty] of [[8, 13], [14, 17], [7, 21], [19, 12], [12, 25], [72, 13], [79, 15]]) pon('silla', tx, ty, 26, (x, y) => { const v = variante(4, 's'); spr(I.silla, 7 + (v % 2) * 48, 9 + Math.floor(v / 2) * 48, 34, 39, x, y); choque(x, y, 26, 8) })
  for (let i = 0; i < 6; i++) pon('tumbona', 62 + i * 3, 11 + (i % 2) * 0.6, 14, (x, y) => { const v = i % 5; spr(I.tumbona, 7 + v * 32, 2, 20, 30, x, y); choque(x, y, 14, 8) })
  for (let i = 0; i < 4; i++) pon('sombrilla', 63.5 + i * 4.5, 8.5, 14, (x, y) => { const v = i % 3; spr(I.sombrilla, 2 + v * 32, 0, 28, 64, x, y, { ay: 62 }); choque(x, y, 4, 3) })
  for (const [tx, ty] of [[10, 17.5], [17, 21], [23, 15], [44, 16], [47, 19], [76, 19], [69, 21], [33, 21]]) pon('toalla', tx, ty, 14, (x, y) => { const v = Math.floor(r() * 12); objetos.push({ suelo: true, img: I.toalla, sx: 7 + (v % 6) * 32, sy: 1 + Math.floor(v / 6) * 32, w: 18 + (v >= 6 ? 1 : 0), h: 30, x: x - 9, y: y - 15 }) })
  // centro: castillos de arena con baldes, la pelota, el moai, la parrilla y los globos
  for (const [tx, ty] of [[40, 24], [42.5, 25.5], [45, 24.2]]) pon('castillo', tx, ty, 10, (x, y) => { const k = Math.floor(r() * 3); if (k === 2) spr(I.castillo2, 0, 12, 15, 19, x, y); else spr(I.castillo, k ? 2 : 1, k ? 19 : 3, k ? 13 : 15, k ? 13 : 12, x, y); choque(x, y, 10, 5) })
  for (const [tx, ty] of [[41.2, 26.6], [44, 26.8]]) pon('balde', tx, ty, 6, (x, y) => { const k = Math.floor(r() * 2); spr(I.balde, 4 + k * 16, 3, 9, 12, x, y) })
  pon('pelota', 48, 22, 8, (x, y) => spr(I.pelota, 1, 1, 14, 14, x, y))
  pon('moai', 58, 6, 18, (x, y) => { spr(I.moai, 6, 5, 20, 40, x, y, { info: 'moai' }); choque(x, y, 16, 8) })
  pon('parrilla', 52, 9, 22, (x, y) => { spr(I.parrilla, 1, 1, 30, 31, x, y, { info: 'parrilla' }); choque(x, y, 26, 10) })
  for (const [tx, ty] of [[49, 10.5], [55, 11]]) pon('mesita', tx, ty, 10, (x, y) => { const v = Math.floor(r() * 6); spr(I.mesita, 2 + (v % 3) * 16, 4 + Math.floor(v / 3) * 16, 13, 12, x, y); choque(x, y, 10, 5); spr(I.coco, 2 + Math.floor(r() * 3) * 16, 7, 11, 9, x, y - 8, { ay: 8 }) })
  pon('globos', 27, 5.5, 10, (x, y) => spr(I.globos, 3, 4, 11, 27, x, y))
  pon('globos', 31, 6.2, 10, (x, y) => spr(I.globos, 35, 4, 11, 27, x, y))
  pon('radio', 15.5, 13.6, 6, (x, y) => spr(I.radio, 0, 2, 16, 12, x, y))
  pon('basura', 34, 9, 8, (x, y) => { spr(I.basura, 0, 11, 16, 20, x, y); choque(x, y, 10, 5) })
  pon('basura', 66, 24, 8, (x, y) => { spr(I.basura, 16, 11, 15, 20, x, y); choque(x, y, 10, 5) })
  pon('banca', 37, 27, 14, (x, y) => { spr(I.banca, 34, 12, 30, 18, x, y); choque(x, y, 26, 6) })
  // palmeras: borde tupido al norte (con el hueco del camino) y sueltas por la arena
  const palmera = (x, y) => { const c = 1 + Math.floor(hash(x, y) * 7); spr(I.palmera, c * 32, 0, 32, 48, x, y + 3, { ay: 47, alto: true }); choque(x, y + 2, 8, 6) }
  for (let x = 1; x < AN - 1; x += 1.6 + r() * 1.4) pon('palmera', x, 1.6 + r() * 2.2, 14, palmera)
  for (let k = 0; k < 400; k++) { const tx = 2 + r() * (AN - 4), ty = 6 + r() * 22; if (ty < orilla(tx) - 4) pon('palmera', tx, ty, 34 + r() * 20, palmera) }
  // más vida en la arena: sombrillas con tumbona y toalla en el centro, cocos, castillos y plantas de playa
  for (const [tx, ty] of [[29, 15], [37.5, 14], [46, 14.5], [24, 21.5], [57, 19]]) pon('sombra', tx, ty, 24, (x, y) => {
    const v = Math.floor(r() * 6); spr(I.sombrilla, 2 + (v % 3) * 32, 0, 28, 64, x, y, { ay: 62 }); choque(x, y, 4, 3)
    const t2 = Math.floor(r() * 5); spr(I.tumbona, 7 + t2 * 32, 2, 20, 30, x + 18, y + 6); choque(x + 18, y + 6, 14, 8)
    const w = Math.floor(r() * 12); objetos.push({ suelo: true, img: I.toalla, sx: 7 + (w % 6) * 32, sy: 1 + Math.floor(w / 6) * 32, w: 18, h: 30, x: x - 26, y: y - 10 })
  })
  for (let k = 0; k < 10; k++) pon('coco', 4 + r() * (AN - 8), 8 + r() * 18, 8, (x, y) => spr(I.coco, 2 + Math.floor(r() * 3) * 16, 7 + Math.floor(r() * 2) * 16, 11, 9, x, y))
  for (const [tx, ty] of [[71, 25.5], [73, 26.4]]) pon('castillo', tx, ty, 10, (x, y) => { spr(I.castillo, 1, 3, 15, 12, x, y); choque(x, y, 10, 5) })
  const PLANTA = [[9, 8], [9, 8], [9, 8], [10, 8], [11, 8], [12, 8]], FLOR = [[9, 9], [10, 9], [11, 9], [11, 9], [12, 9]]
  for (let k = 0; k < 420; k++) {
    const tx = 2 + r() * (AN - 4), ty = 5 + r() * 26; if (ty > orilla(tx) - 2.5) continue
    const fl = r() < 0.28, L = fl ? FLOR : PLANTA, [c, f] = L[Math.floor(r() * L.length)]
    pon('planta', tx, ty, fl ? 8 : 9, (x, y) => spr(I.props, c * 16, f * 16, 16, 16, x, y + 2, { ay: 15 }))
  }
  // rocas en la arena y en el agua
  for (let k = 0; k < 22; k++) { const tx = 3 + r() * (AN - 6), ty = 8 + r() * 22; if (ty < orilla(tx) - 2) pon('piedra', tx, ty, 18, (x, y) => { const k2 = r() < 0.5; if (k2) spr(I.piedras3, 0, 10, 32, 22, x, y); else spr(I.piedras4, 5, 1, 40, 30, x, y); choque(x, y, k2 ? 24 : 30, 8) }) }
  const rocasMar = []
  for (let k = 0; k < 40 && rocasMar.length < 9; k++) { const tx = 4 + r() * (AN - 8), ty = orilla(tx) + 2 + r() * 10, X = Math.floor(tx), Y = Math.floor(ty); if (!mar(X, Y) || muelle(X, Y) || MUE.some((f, yy) => f.some((m, xx) => m && Math.hypot(xx - tx, yy - ty) < 4))) continue; if (rocasMar.some(([a, b]) => Math.hypot(a - tx, b - ty) < 6) || enBarco(tx * T, ty * T, 30)) continue; rocasMar.push([tx, ty]); const big = r() < 0.5; spr(big ? I.piedras2 : I.piedras, big ? 5 : 0, big ? 1 : 10, big ? 40 : 32, big ? 30 : 22, tx * T, ty * T, { anim: [4, big ? 48 : 32, 2.2] }); solidos.push([tx * T - 14, ty * T - 10, tx * T + 14, ty * T]) }
  for (let k = 0; k < 14; k++) { const tx = 3 + r() * (AN - 6), ty = orilla(tx) + 1.5 + r() * 3, X = Math.floor(tx), Y = Math.floor(ty); if (mar(X, Y) && !cercaMuelle(tx, ty, 1) && !enBarco(tx * T, ty * T, 16)) spr(I.estacas, Math.floor(r() * 2) * 32, 1, 16, 15, tx * T, ty * T, { anim: [2, 16, 1.5] }) }
  // la roca de la sirena
  const sirena = { x: ROCA[0] * T, y: ROCA[1] * T }
  spr(I.piedras2, 5, 1, 40, 30, sirena.x, sirena.y + 6, { anim: [4, 48, 2] }); solidos.push([sirena.x - 22, sirena.y - 14, sirena.x + 22, sirena.y + 6])
  objetos.push({ tipo: 'sirena', x: sirena.x, y: sirena.y + 7 })
  // muelle oeste: la casa del pescador con sus faroles, cajas y barriles de pescado, el pez espada colgado y, al lado,
  // el barco amarrado al embarcadero (como en la referencia). Muelle este: el puesto de pescado, salvavidas y barriles
  const enMuelle = (x, y, w, h) => { solidos.push([x - w / 2, y - h, x + w / 2, y]) }
  const casa = { x: CASA[0] * T, y: CASA[1] * T }
  spr(I.casa, 2, 11, 76, 98, casa.x, casa.y, { ay: 97, info: 'casa', infoX: 16, alto: true }); enMuelle(casa.x, casa.y, 72, 46)
  const faroles = []
  for (const tx of [CASA[0] - 3.1, CASA[0] + 3.4]) { const o = spr(I.farol, 0, 0, 32, 48, tx * T, (CASA[1] + 0.9) * T, { ay: 45, farol: true, alto: true }); faroles.push(o); enMuelle(o.x, o.y, 18, 8) }
  { const x = 25.6 * T, y = 46.2 * T; spr(I.colgado, 5, 3, 30, 45, x, y, { info: 'colgado' }); enMuelle(x, y, 20, 6) }
  for (const [tx, ty, k] of [[16.1, 47.4, 0], [17.1, 47.45, 2], [40.8, 46.3, 1]]) { spr(I.cajas, (k % 4) * 16, 0, 16, 16, tx * T, ty * T); enMuelle(tx * T, ty * T, 12, 6) }
  for (const [tx, ty, k] of [[23.9, 47.6, 0], [24.6, SUR_O + 3.4, 1], [28.2, 46.4, 0]]) { spr(I.barril, 9 + (k % 2) * 32, 8, 15, 18, tx * T, ty * T); enMuelle(tx * T, ty * T, 12, 6) }
  spr(I.basura, 0, 11, 16, 20, 22.4 * T, 47.7 * T); enMuelle(22.4 * T, 47.7 * T, 10, 5)
  const bote = spr(I.bote, 15, 11, 152, 97, BX, BY, { anim: [4, 176, 2], info: 'bote', infoY: 20 })
  { const x = 60.5 * T, y = 39.6 * T; spr(I.puesto, 4, 147, 40, 41, x, y, { info: 'puesto' }); enMuelle(x, y, 36, 12) }
  spr(I.salvavidas, 38, 10, 20, 19, 52.3 * T, (SUR_E + 2.8) * T); solidos.push([52.3 * T - 9, (SUR_E + 2.8) * T - 6, 52.3 * T + 9, (SUR_E + 2.8) * T])
  for (const [tx, ty, k] of [[56, 38.3, 0], [64.5, 38.4, 1], [65.4, 38.45, 0]]) { spr(I.barril, 9 + (k % 2) * 32, 40, 15, 18, tx * T, ty * T); enMuelle(tx * T, ty * T, 12, 6) }
  spr(I.salvavidas, 8, 11, 16, 11, 67.5 * T, 38.6 * T)
  // canoas en la arena junto a la laguna y a la orilla
  pon('canoa', 79, 28, 16, (x, y) => { spr(I.canoa, 1, 2, 29, 43, x, y); choque(x, y, 22, 14) })
  pon('canoa', 74, 27.5, 16, (x, y) => { spr(I.canoa, 33, 3, 29, 43, x, y); choque(x, y, 22, 14) })
  // hamaca entre dos palmeras, al este
  pon('hamaca', 93, 12, 36, (x, y) => { spr(I.hamaca, 3, 9, 72, 36, x, y); choque(x - 26, y, 12, 6); choque(x + 26, y, 12, 6) })

  // ---------- fauna ----------
  const sobreArena = (tx, ty) => arena(tx, ty, 0) && !enCamino(tx, ty) && ty > 5
  const gaviotas = []
  for (let k = 0; k < 400 && gaviotas.length < 16; k++) {
    const tx = 3 + r() * (AN - 6), ty = 8 + r() * 30, X = Math.floor(tx), Y = Math.floor(ty)
    const enSol = solidos.some((q) => tx * T > q[0] - 6 && tx * T < q[2] + 6 && ty * T > q[1] - 4 && ty * T < q[3] + 4)
    const enAgua = mar(X, Y) && !cercaMuelle(tx, ty, 1) && !enBarco(tx * T, ty * T, 10) && hondo(tx, ty) > 1.5 && hondo(tx, ty) < 7, enM = muelle(X, Y) && !enSol
    if (!(enAgua && r() < 0.25) && !(sobreArena(tx, ty) && ty > orilla(tx) - 9) && !(enM && r() < 0.4)) continue
    gaviotas.push({ x: tx * T, y: ty * T, z: 0, est: 'quieta', t: r() * 3, f: r() * 4, vx: 0, vy: 0, volteo: r() < 0.5, enAgua, x0: tx * T, y0: ty * T })
  }
  const cangrejos = []
  for (let k = 0; k < 300 && cangrejos.length < 10; k++) { const tx = 3 + r() * (AN - 6), ty = orilla(tx) - 0.6 - r() * 2.2; if (sobreArena(tx, ty)) cangrejos.push({ x: tx * T, y: ty * T, x0: tx * T, y0: ty * T, vx: 0, t: r() * 3, f: r() * 4, alfa: 1, oculto: 0 }) }
  const pelicanos = [{ x: 41.4 * T, y: 47.5 * T, f: 0, volteo: true }, { x: 69.6 * T, y: 39.4 * T, f: 2, volteo: true }]
  // puntos de pesca: ondas sobre el agua (se mudan cada tanto)
  const aguaPesca = (tx, ty) => { const X = Math.floor(tx), Y = Math.floor(ty); return mar(X, Y) && mar(X + 1, Y) && mar(X - 1, Y) && mar(X, Y + 1) && mar(X, Y - 1) && !cercaMuelle(tx, ty, 1.2) && !enBarco(tx * T, ty * T, 12) && Y < AL - 2 }
  const puntos = []
  const nuevoPunto = (p = {}) => { for (let k = 0; k < 60; k++) { const tx = 3 + Math.random() * (AN - 6), ty = 20 + Math.random() * 30; const h = hondo(tx, ty); if (aguaPesca(tx, ty) && h > 1.5 && h < 11 && !rocasMar.some(([a, b]) => Math.hypot(a - tx, b - ty) < 3)) return Object.assign(p, { x: tx * T, y: ty * T, vida: 45 + Math.random() * 40, t: 0, f: Math.random() * 5 }) } return Object.assign(p, { x: 46 * T, y: 52 * T, vida: 30, t: 0, f: 0 }) }
  for (let k = 0; k < 7; k++) puntos.push(nuevoPunto())
  // destellos del sol sobre el agua
  const destellos = []
  for (let y = 0; y < AL; y++) for (let x = 0; x < AN; x++) if (mar(x, y) && mar(x + 1, y) && mar(x, y + 1) && !muelle(x, y) && !muelle(x, y - 1) && !muelle(x + 1, y - 1) && !enBarco(x * T, y * T, 4) && hash(x * 3, y * 7) < 0.12) destellos.push({ x: x * T + 3 + hash(x, y) * 10, y: y * T + 4 + hash(y, x) * 8, f: hash(x * 2, y) * 6.28, w: 2 + Math.floor(hash(x, y * 3) * 3) })
  const ondas = [] // rayitas blancas de ola que van y vienen (hoja «props 1»)
  for (let k = 0; k < 120; k++) { const tx = 2 + r() * (AN - 4), ty = orilla(tx) + 1 + r() * 25; if (aguaPesca(tx, ty)) ondas.push({ x: tx * T, y: ty * T, c: Math.floor(r() * 4), f: r() * 3 }) }

  // ---------- colisiones ----------
  // nado: quien pregunta puede entrar al agua (viene de la arena o ya nada); enAgua: ya está nadando (entonces los muelles cierran el paso)
  const choca = (px, py, nado = false, enAgua = false) => {
    if (px < 4 || px > MW - 4 || py < 4 || py > MH - 4) return true
    const tx = Math.floor(px / T), ty = Math.floor(py / T)
    if (muelle(tx, ty)) { if (enAgua) return true; for (const s of solidos) if (px > s[0] && px < s[2] && py > s[1] && py < s[3]) return true; return false }
    if (mar(tx, ty)) return !(nado && aguaEn(px, py) && hondo(px / T, py / T) < HONDO_NADO)
    for (const s of solidos) if (px > s[0] && px < s[2] && py > s[1] && py < s[3]) return true
    return false
  }
  const aguaEn = (px, py) => { const tx = Math.floor(px / T), ty = Math.floor(py / T); return mar(tx, ty) && !muelle(tx, ty) && !rocasMar.some(([a, b]) => Math.hypot(a * T - px, b * T - py) < 14) && Math.hypot(sirena.x - px, sirena.y - py) > 22 && !enBarco(px, py) }
  const enMuelleP = (px, py) => muelle(Math.floor(px / T), Math.floor(py / T))
  return {
    AN, AL, MW, MH, I, fondos, objetos, solidos, gaviotas, cangrejos, pelicanos, puntos, nuevoPunto, destellos, ondas, delfines: [], saltos: [], bandada: [], sirena, bote,
    entrada: { x: ENTRADA[0] * T, y: ENTRADA[1] * T + 8 }, choca, casa, faroles, cercaMuelle: (px, py, m) => cercaMuelle(px / T, py / T, m), aguaEn, enMuelle: enMuelleP, hondo: (px, py) => hondo(px / T, py / T),
    delfinT: 6, bandadaT: 12, graznidoT: 4,
  }
}

// ---------- vida de la playa (yo = el jugador; devuelve sonidos que tocar) ----------
const DEST = (P) => { // un sitio donde aterrizar: arena cerca de la orilla, agua bajita o un muelle
  for (let k = 0; k < 40; k++) {
    const x = (3 + Math.random() * (AN - 6)) * T, y = (10 + Math.random() * 30) * T
    if (!P.choca(x, y) && y / T > orilla(x / T) - 9) return { x, y, agua: false }
    if (P.aguaEn(x, y) && !P.cercaMuelle(x, y, 1) && P.hondo(x, y) > 1.5 && P.hondo(x, y) < 7) return { x, y, agua: true }
  }
  return { x: P.entrada.x, y: P.entrada.y + 200, agua: false }
}
export function muevePlaya(P, dt, yo, { camara } = {}) {
  const sonidos = []
  // gaviotas: en tierra caminan un poco, picotean o se acomodan las alas; si te acercas, salen volando y aterrizan lejos
  for (const g of P.gaviotas) {
    g.t -= dt; g.f += dt
    const d = Math.hypot(g.x - yo.x, g.y - yo.y)
    if (g.est !== 'vuela' && g.est !== 'baja' && (d < 34 || Math.random() < dt * 0.006)) {
      const ang = d < 60 ? Math.atan2(g.y - yo.y, g.x - yo.x) + (Math.random() - 0.5) * 0.8 : Math.random() * 6.28
      g.est = 'vuela'; g.vx = Math.cos(ang) * 70; g.vy = Math.sin(ang) * 50; g.t = 2 + Math.random() * 2.5; g.volteo = g.vx > 0; g.enAgua = false
      if (d < 200) sonidos.push(['aleteo', Math.max(0.2, 1 - d / 200)])
      if (d < 260 && Math.random() < 0.6) sonidos.push(['gaviota', Math.max(0.2, 1 - d / 260)])
      continue
    }
    if (g.est === 'vuela') {
      g.z = Math.min(46, g.z + dt * 40); g.x += g.vx * dt; g.y += g.vy * dt
      if (g.x < 10 || g.x > MW - 10) g.vx = -g.vx
      if (g.y < 40 || g.y > MH - 30) g.vy = -g.vy
      g.volteo = g.vx > 0
      if (g.t <= 0) { g.dest = DEST(P); g.est = 'baja' }
      continue
    }
    if (g.est === 'baja') {
      const dx = g.dest.x - g.x, dy = g.dest.y - g.y, dd = Math.hypot(dx, dy), v = 75
      if (dd > 3) { g.vx = (dx / dd) * v; g.vy = (dy / dd) * v; g.x += g.vx * dt; g.y += g.vy * dt; g.volteo = g.vx > 0 }
      g.z = dd > 3 ? Math.max(0, Math.min(g.z, dd * 0.35)) : Math.max(0, g.z - dt * 50) // ya encima del sitio: baja hasta posarse
      if (dd <= 3 && g.z <= 0) { g.z = 0; g.est = 'quieta'; g.t = 1 + Math.random() * 3; g.enAgua = g.dest.agua; g.vx = g.vy = 0 }
      continue
    }
    if (g.t <= 0) { // siguiente gesto
      const q = Math.random()
      if (g.enAgua) { g.est = q < 0.6 ? 'quieta' : q < 0.85 ? 'pica' : 'alas'; g.t = g.est === 'quieta' ? 2 + Math.random() * 4 : g.est === 'pica' ? 0.75 : 1 }
      else if (q < 0.35) { g.est = 'anda'; const ang = Math.random() * 6.28; g.vx = Math.cos(ang) * 10; g.vy = Math.sin(ang) * 6; g.t = 1 + Math.random() * 1.5; g.volteo = g.vx > 0 }
      else { g.est = q < 0.65 ? 'quieta' : q < 0.88 ? 'pica' : 'alas'; g.t = g.est === 'quieta' ? 1.5 + Math.random() * 3 : g.est === 'pica' ? 0.75 : 1; g.vx = g.vy = 0 }
      g.f = 0
    }
    if (g.est === 'anda') { const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt; if (!P.choca(nx, ny) && Math.hypot(nx - g.x0, ny - g.y0) < 90) { g.x = nx; g.y = ny } else { g.vx = -g.vx; g.vy = -g.vy; g.volteo = g.vx > 0 } }
  }
  if ((P.graznidoT -= dt) <= 0) { P.graznidoT = 5 + Math.random() * 9; const g = P.gaviotas[Math.floor(Math.random() * P.gaviotas.length)]; if (g) { const d = Math.hypot(g.x - yo.x, g.y - yo.y); if (d < 320) sonidos.push(['gaviota', Math.max(0.15, 1 - d / 320) * 0.7]) } }
  // bandada que cruza el cielo (cerca de donde mira la cámara)
  const cam = camara || yo
  if ((P.bandadaT -= dt) <= 0) {
    P.bandadaT = 22 + Math.random() * 30
    const izq = Math.random() < 0.5, y0 = cam.y - 120 + Math.random() * 160, x0 = cam.x + (izq ? -1 : 1) * 420
    for (let i = 0; i < 4 + Math.floor(Math.random() * 3); i++) P.bandada.push({ x: x0 + (izq ? -1 : 1) * i * 18, y: y0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 12, z: 80 + Math.random() * 10, vx: izq ? 58 : -58, f: Math.random() * 4, vida: 18 })
    sonidos.push(['gaviota', 0.35])
  }
  for (const b of P.bandada) { b.x += b.vx * dt; b.f += dt; b.vida -= dt }
  P.bandada = P.bandada.filter((b) => b.vida > 0)
  // cangrejitos: corretean de lado por la arena mojada y se esconden si te acercas
  for (const c of P.cangrejos) {
    c.t -= dt; c.f += dt
    const d = Math.hypot(c.x - yo.x, c.y - yo.y)
    if (c.oculto > 0) { c.oculto -= dt; c.alfa = Math.max(0, c.alfa - dt * 3); if (c.oculto <= 0 && d > 90) { c.x = c.x0; c.y = c.y0 } continue }
    c.alfa = Math.min(1, c.alfa + dt * 2)
    if (d < 26) { c.vx = (c.x > yo.x ? 1 : -1) * 55; c.t = 0.5; if (Math.random() < 0.5) c.oculto = 4 + Math.random() * 5 }
    else if (c.t <= 0) { c.vx = Math.random() < 0.45 ? (Math.random() < 0.5 ? -1 : 1) * 22 : 0; c.t = 0.4 + Math.random() * 1.6 }
    const nx = c.x + c.vx * dt
    if (c.vx && !P.choca(nx, c.y) && Math.abs(nx - c.x0) < 60) c.x = nx; else c.vx = 0
  }
  for (const p of P.pelicanos) p.f += dt
  // puntos de pesca: se mudan cuando se acaba su tiempo (o cuando ya picó un pez ahí)
  for (const p of P.puntos) { p.t += dt; p.f += dt; if (p.t > p.vida) P.nuevoPunto(p) }
  // peces que saltan cerca de los puntos y delfines mar adentro (no muy lejos de la cámara)
  if (Math.random() < dt * 0.35) { const p = P.puntos[Math.floor(Math.random() * P.puntos.length)]; if (p && p.t > 1.5) { const x = p.x + (Math.random() - 0.5) * 40, y = p.y + (Math.random() - 0.5) * 24; if (P.aguaEn(x, y) && !P.cercaMuelle(x, y, 1.2)) P.saltos.push({ x, y, t: 0 }) } }
  for (const s of P.saltos) s.t += dt
  P.saltos = P.saltos.filter((s) => s.t < 1.1)
  if ((P.delfinT -= dt) <= 0) {
    P.delfinT = 7 + Math.random() * 12
    for (let k = 0; k < 20; k++) {
      const x = cam.x + (Math.random() - 0.5) * 520, y = cam.y + (Math.random() - 0.2) * 300
      if (P.aguaEn(x, y) && P.aguaEn(x - 20, y) && P.aguaEn(x + 20, y) && P.aguaEn(x, y - 24) && !P.cercaMuelle(x, y, 2.5) && P.hondo(x, y) > 8) {
        const n = Math.random() < 0.3 ? 2 : 1
        for (let i = 0; i < n; i++) P.delfines.push({ x: x + i * 26, y: y + i * 6, t: -i * 0.35, c: Math.floor(Math.random() * 4), volteo: Math.random() < 0.5 })
        const d = Math.hypot(x - yo.x, y - yo.y); if (d < 300) sonidos.push(['chapuzon', Math.max(0.15, 1 - d / 300) * 0.6])
        break
      }
    }
  }
  for (const f of P.delfines) f.t += dt
  P.delfines = P.delfines.filter((f) => f.t < 1)
  return sonidos
}

// ---------- dibujo ----------
// extra: [{ y, dibuja() }] (el personaje, otros jugadores, el corcho de la pesca…) se ordenan con los objetos
export function dibujaPlaya(ctx, P, { cx, cy, W, H, t, calmo, extra, ambiente, yo, sinSirena }) {
  const I = P.I, noche = Math.min(1, Math.max(0, (ambiente.oscuro - 0.2) / 0.5))
  ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#1b6fa8'; ctx.fillRect(0, 0, W, H)
  const fr4 = calmo ? 0 : Math.floor(t * 2.6) % 4
  ctx.drawImage(P.fondos[fr4], cx, cy, W, H, 0, 0, W, H)
  ctx.save(); ctx.translate(-cx, -cy)
  const vis = (x, y, m = 80) => x > cx - m && x < cx + W + m && y > cy - 30 && y < cy + H + m
  for (const d of P.destellos) { if (!vis(d.x, d.y, 4)) continue; const s = Math.sin(t * 2 + d.f); if (s > 0.62) { ctx.fillStyle = s > 0.9 ? '#ffffff' : '#c8f0ff'; ctx.fillRect(Math.round(d.x), Math.round(d.y), d.w, 1) } }
  for (const o of P.ondas) { if (!vis(o.x, o.y, 20)) continue; const k = calmo ? 0 : Math.floor(t * 1.5 + o.f) % 3; ctx.globalAlpha = 0.85; ctx.drawImage(I.olas, o.c * 16, k * 16, 16, 16, Math.round(o.x) - 8, Math.round(o.y) - 8, 16, 16) }
  ctx.globalAlpha = 1
  // puntos de pesca: onda que se abre (entra y sale con un fundido)
  for (const p of P.puntos) { if (!vis(p.x, p.y, 20)) continue; const a = Math.min(1, p.t / 1.5, (p.vida - p.t) / 1.5); ctx.globalAlpha = Math.max(0, a) * 0.75; const k = calmo ? 0 : Math.floor(p.f * 5) % 5; ctx.drawImage(I.punto, k * 16, 0, 16, 16, Math.round(p.x) - 8, Math.round(p.y) - 8, 16, 16); ctx.drawImage(I.punto, ((k + 2) % 5) * 16, 0, 16, 16, Math.round(p.x) + 4, Math.round(p.y) - 3, 16, 16) }
  ctx.globalAlpha = 1
  // peces que saltan y delfines (en el agua, debajo de todo lo demás)
  for (const s of P.saltos) { if (!vis(s.x, s.y, 20)) continue; const k = Math.min(10, Math.floor(s.t * 10)); ctx.drawImage(I.salto, k * 16, 0, 16, 16, Math.round(s.x) - 8, Math.round(s.y) - 12, 16, 16) }
  for (const f of P.delfines) { if (f.t < 0 || !vis(f.x, f.y, 40)) continue; const k = Math.min(7, Math.floor(f.t * 8)), im = I['delfin' + f.c]; if (!im) continue; ctx.save(); ctx.translate(Math.round(f.x), Math.round(f.y)); if (f.volteo) ctx.scale(-1, 1); ctx.drawImage(im, k * 32, 0, 32, 32, -16, -26, 32, 32); ctx.restore() }
  // planos: toallas
  for (const o of P.objetos) if (o.suelo && vis(o.x, o.y)) ctx.drawImage(o.img, o.sx, o.sy, o.w, o.h, o.x, o.y, o.w, o.h)
  // sombras de lo que vuela
  ctx.fillStyle = 'rgba(30,40,60,.22)'
  for (const g of P.gaviotas) if (g.z > 0 && vis(g.x, g.y)) { ctx.beginPath(); ctx.ellipse(Math.round(g.x), Math.round(g.y), 4, 1.6, 0, 0, 7); ctx.fill() }
  for (const b of P.bandada) if (vis(b.x, b.y)) { ctx.beginPath(); ctx.ellipse(Math.round(b.x), Math.round(b.y), 4, 1.5, 0, 0, 7); ctx.fill() }
  const lista = []
  for (const o of P.objetos) if (!o.suelo && vis(o.x, o.y + (o.img === I.bote ? 20 : 0), 180)) lista.push({ y: o.y, o })
  for (const g of P.gaviotas) if (g.z <= 0 && vis(g.x, g.y)) lista.push({ y: g.y, g })
  for (const c of P.cangrejos) if (c.alfa > 0 && vis(c.x, c.y)) lista.push({ y: c.y, c })
  for (const p of P.pelicanos) if (vis(p.x, p.y)) lista.push({ y: p.y, p })
  for (const x of extra) lista.push(x)
  lista.sort((a, b) => a.y - b.y)
  for (const it of lista) {
    if (it.dibuja) { it.dibuja(); continue }
    if (it.g) { gaviota(ctx, I.gaviota, it.g, t, calmo); continue }
    if (it.c) { const c = it.c, k = c.vx ? Math.floor(c.f * 14) % 4 : 0; ctx.globalAlpha = c.alfa; ctx.fillStyle = 'rgba(30,40,60,.2)'; ctx.fillRect(Math.round(c.x) - 3, Math.round(c.y), 6, 1); ctx.drawImage(I.cangrejo, k * 16, 0, 16, 16, Math.round(c.x) - 8, Math.round(c.y) - 11, 16, 16); ctx.globalAlpha = 1; continue }
    if (it.p) { const p = it.p, k = calmo ? 0 : Math.floor(p.f * 2.2) % 4; ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y)); if (p.volteo) ctx.scale(-1, 1); ctx.drawImage(I.pelicano, k * 16, 0, 16, 16, -8, -15, 16, 16); ctx.restore(); continue }
    const o = it.o
    // detrás de algo alto (farol, palmera, la casa): se vuelve medio transparente para que se vea el personaje
    const tapa = o.alto && yo && yo.y < o.y && yo.y > o.y - o.ay + 6 && Math.abs(yo.x - o.x) < o.w / 2 + 2
    ctx.globalAlpha = tapa ? 0.5 : 1
    if (o.tipo === 'sirena') { if (sinSirena) continue; const k = calmo ? 0 : Math.floor(t * 3) % 4; ctx.drawImage(I.sirena, k * 32, 0, 32, 32, o.x - 16, o.y - 36, 32, 32); continue }
    if (o.farol) { ctx.drawImage(o.img, noche > 0.25 ? 32 : 0, 0, 32, 48, o.x - o.ax, o.y - o.ay, 32, 48); ctx.globalAlpha = 1; continue } // de noche, encendido
    const fr = o.anim && !calmo ? Math.floor(t * o.anim[2] + (o.x % 7) * 0.3) % o.anim[0] : 0
    ctx.drawImage(o.img, o.sx + fr * (o.anim ? o.anim[1] : 0), o.sy, o.w, o.h, o.x - o.ax, o.y - o.ay, o.w, o.h)
    ctx.globalAlpha = 1
  }
  // gaviotas en el aire (encima de todo, con su sombra ya en el suelo)
  for (const g of P.gaviotas) if (g.z > 0 && vis(g.x, g.y - g.z)) gaviota(ctx, I.gaviota, g, t, calmo)
  for (const b of P.bandada) if (vis(b.x, b.y - b.z)) { const k = calmo ? 0 : Math.floor(b.f * 9) % 4; ctx.save(); ctx.translate(Math.round(b.x), Math.round(b.y - b.z)); if (b.vx > 0) ctx.scale(-1, 1); ctx.drawImage(I.gaviota, k * 16, 16, 16, 16, -8, -14, 16, 16); ctx.restore() }
  ctx.restore()
  // luz: sol de playa (cálido y claro); de noche, el tinte del cielo con un poco de azul de mar
  ctx.globalCompositeOperation = 'multiply'
  const a = ambiente
  ctx.fillStyle = `rgb(${Math.round(a.c[0] * 0.98)},${Math.round(a.c[1] * 0.97)},${Math.round(Math.min(255, a.c[2] * 1.02))})`; ctx.fillRect(0, 0, W, H)
  ctx.globalCompositeOperation = 'source-over'
  if (noche > 0.25) { // el halo cálido de los faroles del muelle
    ctx.globalCompositeOperation = 'lighter'
    for (const o of P.faroles) for (const dx of [-9, 9]) { const x = o.x + dx - cx, y = o.y - 36 - cy; if (x < -60 || x > W + 60 || y < -60 || y > H + 60) continue; const gr = ctx.createRadialGradient(x, y, 0, x, y, 46); gr.addColorStop(0, `rgba(255,200,110,${0.32 * noche})`); gr.addColorStop(1, 'rgba(255,200,110,0)'); ctx.fillStyle = gr; ctx.fillRect(x - 46, y - 46, 92, 92) }
    ctx.globalCompositeOperation = 'source-over'
  }
  if (noche < 0.95) { ctx.globalCompositeOperation = 'lighter'; const v = ctx.createLinearGradient(0, 0, 0, H); v.addColorStop(0, `rgba(255,230,170,${0.07 * (1 - noche)})`); v.addColorStop(1, 'rgba(255,230,170,0)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over' }
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.8)
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(10,30,60,${0.22 + 0.2 * noche})`); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H)
}
// gaviota: la hoja mira a la izquierda (fila 0 quieta, 1 vuela, 3 alas arriba, 4 picotea; 5–7 lo mismo flotando en el agua)
function gaviota(ctx, im, g, t, calmo) {
  let fila = 0, n = 4, vel = 3
  if (g.z > 0) { fila = 1; vel = 10 }
  else if (g.est === 'pica') { fila = g.enAgua ? 7 : 4; n = 3; vel = 4 }
  else if (g.est === 'alas') { fila = g.enAgua ? 6 : 3; vel = 6 }
  else if (g.enAgua) fila = 5
  else if (g.est === 'anda') vel = 7
  const k = calmo ? 0 : Math.floor(g.f * vel) % n, sube = g.est === 'anda' && !calmo ? -(Math.floor(g.f * 7) % 2) : 0
  ctx.save(); ctx.translate(Math.round(g.x), Math.round(g.y - g.z) + sube); if (g.volteo) ctx.scale(-1, 1)
  if (!g.z && !g.enAgua) { ctx.fillStyle = 'rgba(30,40,60,.22)'; ctx.fillRect(-3, 0, 7, 1) }
  ctx.drawImage(im, k * 16, fila * 16, 16, 16, -8, -14, 16, 16); ctx.restore()
}
