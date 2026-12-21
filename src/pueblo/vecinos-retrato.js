// Retrato de los vecinos (64×64, 15 expresiones como el de Nathaly): se arma con las capas de retrato del pack según lo que
// eligió el visitante, sin IA y sin imágenes subidas. Mismo método que el sprite (vecinos-arte.js):
// 1) capas del pack en sus colores base, teñidas con tablas exactas (piel, iris, pelo, ropa, barba, moño)
// 2) peinados extra dibujados en los grises del pelo (largo, esponjoso, coletas, cola, moño alto, trenza)
// 3) estilos de ropa sobre la blusa/overol del pack (overol, camiseta, vestido, rayas, sudadera)
// 4) accesorios nuevos dibujados por código (gorra, gorro de lana, vincha, audífonos, orejas de gato, flor, corona,
//    aureola, antenitas, lentes, lentes de sol, pecas, rubor, bufanda, mochila)
// En la hoja de retrato del pack solo cambian la boca (piel) y los ojos entre cuadros: lo demás se dibuja una vez en
// 64×64 y se estampa en los 15 cuadros. Coordenadas del cuadro: pelo desde y 14, cara x 18–40 / y 26–46, ojos y 29–37,
// oreja x 42–47 / y 33–40, cuello y 47–48, hombros desde y 49.
import { PACK } from './granja/granja-pack.js'
import { opcion, leeRetoque } from './vecinos-catalogo.js'
import { pixelesRuta, sobre, recorta, aPNG } from './png-datos.js'

const RET = 'Character/Character/Portrait/PNG/'
const enc = (s) => s.replace(/,/g, '').split('/').map(encodeURIComponent).join('/')
const carga = (u) => pixelesRuta(PACK, RET + u)
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
// copia (o recorte) de una capa ya decodificada; sin capa, transparente
const datos = (im, w = 320, h = 192) => (im ? recorta(im, 0, 0, w, h) : new ImageData(w, h))
const enLienzo = (D) => { const c = lienzo(D.width, D.height); c.getContext('2d').putImageData(D, 0, 0); return c }

// nombres del sprite → archivos del retrato
const PEINADO = { Standard: 'Standart' }
const SOMBRERO = { 'Santa hat': 'Santa Hat' }
const CARA_PACK = { 'pirate eye patch': 'Pirate eyepatch', 'Beard/Black': 'Beard/Blonde' }

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const mezcla = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))
const BLANCO = [255, 255, 255], NEGRO = [0, 0, 0]
const OUT = hex('#1c0a18')
// el pelo se tiñe desde la versión rubia del pack: es la única en la que cada color tiene siempre el mismo papel
// (en la negra, un mismo gris es sombra en un peinado y contorno en otro, y al teñir quedaban puntos sueltos).
// Al cargarla se pasa a estos grises de trabajo (contorno, sombra honda, sombra, medio, luz); los peinados extra se
// dibujan con ellos y al final todo se tiñe junto.
const GRIS = { o: hex('#0e0e0e'), d: hex('#141414'), s: hex('#1d1d1d'), m: hex('#2f2f2f'), l: hex('#4e4e4e') }
const RUBIO = [[hex('#1c0a18'), GRIS.o], [hex('#861b15'), GRIS.d], [hex('#ff9d0e'), GRIS.s], [hex('#ffc71b'), GRIS.m], [hex('#fff5a6'), GRIS.l]]
const ARCHIVO_RUBIO = { Lyria: 'blonde' }

// ---------- píxeles sobre ImageData (64×64 o la hoja entera) ----------
const at = (D, x, y) => (y * D.width + x) * 4
const dentroD = (D, x, y) => x >= 0 && y >= 0 && x < D.width && y < D.height
const lee = (D, x, y) => { if (!dentroD(D, x, y)) return null; const i = at(D, x, y); return D.data[i + 3] ? [D.data[i], D.data[i + 1], D.data[i + 2]] : null }
const pon = (D, x, y, c, a = 255) => { if (!c || !dentroD(D, x, y)) return; const i = at(D, x, y); D.data[i] = c[0]; D.data[i + 1] = c[1]; D.data[i + 2] = c[2]; D.data[i + 3] = a }
const borra = (D, x, y) => { if (dentroD(D, x, y)) D.data[at(D, x, y) + 3] = 0 }
const igual = (a, b) => a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
const vacia = () => new ImageData(64, 64)
function cambia(D, tabla) {
  const d = D.data
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue
    for (const [de, a] of tabla) if (d[i] === de[0] && d[i + 1] === de[1] && d[i + 2] === de[2]) { d[i] = a[0]; d[i + 1] = a[1]; d[i + 2] = a[2]; break }
  }
}
// rellena una forma (función dentro(x, y)) con contorno y luz desde arriba a la izquierda.
// pal: { o contorno, s sombra, m medio, l luz }; veta(x, y) opcional devuelve un color para mechones/rayas
function forma(D, dentro, pal, { x0 = 0, x1 = 63, y0 = 0, y1 = 63, veta, sinBorde } = {}) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!dentro(x, y)) continue
    const borde = !dentro(x - 1, y) || !dentro(x + 1, y) || !dentro(x, y - 1) || !dentro(x, y + 1)
    let c
    if (borde && !sinBorde) c = pal.o
    else if (!dentro(x - 1, y - 1) || !dentro(x, y - 2)) c = pal.l
    else if (!dentro(x + 1, y + 1) || !dentro(x, y + 2)) c = pal.s
    else c = (veta && veta(x, y)) || pal.m
    pon(D, x, y, c)
  }
}
const elipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
const circulo = (cx, cy, r) => elipse(cx, cy, r, r)
const union = (...fs) => (x, y) => fs.some((f) => f(x, y))
const triangulo = (a, b, c) => (x, y) => {
  const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1])
  const P = [x + 0.5, y + 0.5], d1 = s(P, a, b), d2 = s(P, b, c), d3 = s(P, c, a)
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))
}
function linea(D, x0, y0, x1, y1, c) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1
  for (let k = 0; k <= n; k++) pon(D, Math.round(x0 + (x1 - x0) * k / n), Math.round(y0 + (y1 - y0) * k / n), c)
}
// medidas del pelo: arriba de cada columna y tramo de cada fila
function midePelo(H) {
  const arriba = Array(64).fill(99), fila = Array.from({ length: 64 }, () => [99, -1])
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (lee(H, x, y)) { if (arriba[x] === 99) arriba[x] = y; fila[y][0] = Math.min(fila[y][0], x); fila[y][1] = Math.max(fila[y][1], x) }
  return { arriba, fila }
}

// ======================= 2) peinados extra =======================
// mechones: líneas de sombra continuas (sin puntos sueltos, que al teñir se ven como manchas)
const veta = (x, y) => ((x + Math.floor(y / 5)) % 6 === 0 ? GRIS.s : null)
const vetaV = (x, y) => (x % 5 === 0 && y > 31 ? GRIS.s : null)
function extraPelo(tipo, atras, H, P) {
  if (tipo === 'largo') {
    const fondo = (x) => 57 + Math.abs(((x + 60) % 6) - 3) // puntas
    forma(atras, (x, y) => y >= 28 && y <= fondo(x) && x >= 12 - (y - 28) / 10 && x <= 49 + (y - 28) / 10, GRIS, { veta: vetaV })
  } else if (tipo === 'coletas') {
    for (const cx of [11, 50]) forma(atras, union(elipse(cx, 46, 5.5, 11), elipse(cx + (cx < 30 ? 2 : -2), 36, 4, 4)), GRIS, { veta })
  } else if (tipo === 'cola') {
    const bolas = []; for (let t = 0; t <= 1; t += 0.04) bolas.push(circulo(45 + 10 * t - 3 * t * t, 17 + 36 * t, 6.2 - 3.4 * t))
    forma(atras, union(...bolas), GRIS, { veta })
  } else if (tipo === 'chongo') {
    forma(atras, circulo(31, 10, 6.6), GRIS, { veta: (x, y) => ((x - y + 64) % 4 === 0 ? GRIS.s : null) })
  } else if (tipo === 'trenza') {
    for (let k = 0; k < 6; k++) forma(atras, elipse(47.5 + (k % 2 ? 0.8 : -0.4), 40 + k * 3.8, 3.6, 2.7), GRIS)
    forma(atras, union(elipse(48, 62.5, 2.2, 2.2)), GRIS)
  } else if (tipo === 'esponjoso') {
    // el pelo crece 2 px hacia afuera (nunca sobre la cara ni la oreja) y su contorno se mueve con él
    const libre = (x, y) => dentroD(H, x, y) && y < 46 && !lee(H, x, y) && !lee(P, x, y)
    const vecino = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => lee(H, x + a, y + b))
    const borde0 = []; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (igual(lee(H, x, y), GRIS.o) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => libre(x + a, y + b))) borde0.push([x, y])
    for (const [pasada, col] of [[1, GRIS.m], [2, GRIS.o]]) {
      const nuevo = []; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (libre(x, y) && vecino(x, y) && (pasada === 1 || (x * 7 + y * 3) % 11)) nuevo.push([x, y])
      for (const [x, y] of nuevo) pon(H, x, y, col)
    }
    for (const [x, y] of borde0) pon(H, x, y, GRIS.s)
  }
}

// ======================= 3) estilos de ropa =======================
const ROPA = { m: hex('#ba1436'), s: hex('#80162e'), o: hex('#471429'), d: hex('#ffffff'), ds: hex('#abc0d5') }
const OSCURO = hex('#0e0e1d') // contorno de la ropa de hombre del pack
function estiloRopa(R, P, estilo, ropa, det) {
  const osc = (c) => mezcla(c, NEGRO, 0.45)
  if (estilo === 'rayas') for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (igual(lee(R, x, y), ROPA.m) && y % 2 === 0) pon(R, x, y, ROPA.d)
  if (estilo === 'camiseta' || estilo === 'sudadera') { // sin tirantes: las líneas de adentro del overol pasan a tela
    const tela = (x, y) => { const c = lee(R, x, y); return c && !igual(c, OUT) && !igual(c, OSCURO) }
    const quita = []
    for (let y = 49; y < 64; y++) for (let x = 0; x < 64; x++) { const c = lee(R, x, y); if ((igual(c, OUT) || igual(c, OSCURO)) && ((tela(x - 1, y) && tela(x + 1, y)) || (tela(x, y - 1) && tela(x, y + 1)))) quita.push([x, y]) }
    for (const [x, y] of quita) pon(R, x, y, ROPA.m)
  }
  let tabla
  if (estilo === 'camiseta') tabla = [[ROPA.m, det[0]], [ROPA.s, det[1]], [ROPA.o, osc(det[1])], [ROPA.d, det[0]], [ROPA.ds, det[1]]]
  else if (estilo === 'sudadera') tabla = [[ROPA.m, ropa[0]], [ROPA.s, ropa[1]], [ROPA.o, osc(ropa[1])], [ROPA.d, ropa[0]], [ROPA.ds, ropa[1]]]
  else tabla = [[ROPA.m, ropa[0]], [ROPA.s, ropa[1]], [ROPA.o, osc(ropa[1])], [ROPA.d, det[0]], [ROPA.ds, det[1]]]
  cambia(R, tabla)
  if (estilo === 'camiseta') { // cuello redondo del color de la ropa
    for (let y = 47; y < 56; y++) for (let x = 20; x < 46; x++) { const c = lee(R, x, y); if (c && !igual(c, OUT) && !lee(R, x, y - 1) && lee(P, x, y - 1)) pon(R, x, y, ropa[0]) }
  }
  if (estilo === 'sudadera') { // capucha caída alrededor del cuello y cordones
    const cuello = (x, y) => y >= 46 && elipse(32, 49.5, 12.5, 4.2)(x, y) && !elipse(31.5, 48.2, 5.5, 2.4)(x, y)
    forma(R, cuello, { o: OUT, s: osc(ropa[1]), m: ropa[1], l: ropa[0] })
    for (const x of [29, 34]) { for (let y = 52; y <= 57; y++) pon(R, x, y, det[0]); pon(R, x, 58, det[1]) }
  }
}

// ======================= 4) accesorios nuevos =======================
function colores(acc) {
  const [m, s] = acc.map(hex)
  return { a: m, A: s, oo: mezcla(s, NEGRO, 0.4), b: mezcla(m, BLANCO, 0.3), bb: mezcla(m, BLANCO, 0.55), o: OUT }
}
const AMARILLO = { o: hex('#8a5a10'), s: hex('#c8961e'), m: hex('#f7d64a'), l: hex('#fff2a0') }
const ROSA = { o: hex('#7a2a4a'), s: hex('#c8507e'), m: hex('#f58cb4'), l: hex('#ffd0e2') }
const BLANCA = { o: hex('#6a6a7a'), s: hex('#c8c8d8'), m: hex('#f4f4f8'), l: BLANCO }
const LILA = { o: hex('#4a3070'), s: hex('#8a6ac8'), m: hex('#b89af0'), l: hex('#e4d8ff') }
const HOJA = { o: hex('#1f4a1c'), s: hex('#2f6e2a'), m: hex('#5aa83c'), l: hex('#8ad06a') }
const MARCO = hex('#2a1e22'), BRILLO = hex('#dce8f4'), CRISTAL = hex('#283040'), CRISTAL_L = hex('#5a6a88')

// gorro de lana y gorra: copa redonda unida al contorno del pelo (lo tapa entero) con el borde que baja hacia la nuca
function copa(H, M, fondo) {
  const forma = new Set()
  for (let y = 11; y <= 30; y++) {
    const hw = y < 12 ? -1 : 17.5 * Math.sqrt(Math.max(0, 1 - ((27 - y) / 16) ** 2))
    let a = Math.round(29.5 - hw), b = Math.round(29.5 + hw)
    if (y >= 14 && M.fila[y][1] >= 0) { a = Math.min(a, M.fila[y][0] - 1); b = Math.max(b, M.fila[y][1] + 1) }
    if (hw < 0 || b < a) continue
    for (let x = a; x <= b; x++) if (y <= fondo(x)) forma.add(x + ',' + y)
  }
  // lo que asome por encima (puntas de peinados parados) se quita
  for (let y = 0; y < 30; y++) for (let x = 0; x < 64; x++) if (lee(H, x, y) && !forma.has(x + ',' + y) && y < fondo(x) - 4) borra(H, x, y)
  return (x, y) => forma.has(x + ',' + y)
}
function gorroLana(D, H, M, C) {
  const fondo = (x) => 27 + (x > 38 ? 2 : x > 34 ? 1 : 0), dentro = copa(H, M, fondo)
  for (let y = 11; y <= 30; y++) for (let x = 0; x < 64; x++) {
    if (!dentro(x, y)) continue
    const borde = !dentro(x - 1, y) || !dentro(x + 1, y) || !dentro(x, y - 1) || y === fondo(x)
    let c
    if (borde) c = C.o
    else if (y >= fondo(x) - 5) c = y === fondo(x) - 5 ? C.oo : (x % 2 ? C.a : C.A) // doblez acanalado
    else { const t = (x - 22) / 20 + (y - 12) / 14; c = t < 0.35 ? C.bb : t < 0.7 ? C.b : x > 40 ? C.A : C.a }
    pon(D, x, y, c)
  }
  for (const x of [26, 31, 36, 41]) for (let y = 15; y < fondo(x) - 6; y++) if (dentro(x, y) && dentro(x, y - 1) && dentro(x + 1, y) && x > 26) pon(D, x, y, C.A) // pliegues
  forma(D, circulo(30, 9, 3.8), { o: C.o, s: C.a, m: C.b, l: C.bb }) // pompón
}
function gorra(D, H, M, C) {
  const fondo = (x) => 22 + (x > 38 ? 1 : 0), dentro = copa(H, M, fondo)
  forma(D, dentro, { o: C.o, s: C.A, m: C.a, l: C.b }, { y0: 10, y1: 30 })
  for (let y = 13; y <= 21; y++) if (dentro(30, y) && dentro(30, y + 1)) pon(D, 30, y, C.A) // costura
  pon(D, 29, 11, C.bb); pon(D, 30, 11, C.b) // botón
  // visera hacia el frente (la cara mira un poco a la izquierda)
  const visera = (x, y) => (y === 22 && x >= 13 && x <= 38) || (y === 23 && x >= 11 && x <= 37) || (y === 24 && x >= 11 && x <= 34) || (y === 25 && x >= 13 && x <= 30)
  forma(D, visera, { o: C.o, s: C.oo, m: C.A, l: C.a }, { y0: 21, y1: 26 })
}
function vincha(D, H, M, C) {
  for (let x = 0; x < 64; x++) {
    const t = M.arriba[x]; if (t === 99) continue
    for (let k = 0; k < 3; k++) { const y = t + 4 + k; if (lee(H, x, y) && y < 30) pon(D, x, y, k === 0 ? C.b : k === 1 ? C.a : C.A) }
  }
}
function audifonos(D, detras, C) {
  const GRIS_O = hex('#3a3a46'), GRIS_L = hex('#6a6a7a')
  for (let y = 8; y <= 33; y++) for (let x = 8; x <= 52; x++) { // arco sobre la cabeza
    const r = Math.hypot((x - 30) / 19, (y - 32) / 20); if (y > 31) continue
    if (r >= 0.92 && r <= 1.02) pon(D, x, y, r > 0.97 ? OUT : r > 0.95 ? GRIS_O : GRIS_L)
  }
  const pal = { o: C.o, s: C.A, m: C.a, l: C.b }
  forma(detras, (x, y) => x >= 9 && x <= 15 && y >= 30 && y <= 42 && !((x === 9 || x === 15) && (y === 30 || y === 42)), pal) // la de atrás asoma
  forma(D, (x, y) => x >= 41 && x <= 49 && y >= 29 && y <= 43 && !((x === 41 || x === 49) && (y === 29 || y === 43)), pal)
  for (let y = 31; y <= 41; y++) pon(D, 42, y, C.oo) // almohadilla
}
function orejasGato(detras, C) {
  const pal = { o: C.o, s: C.A, m: C.a, l: C.b }
  forma(detras, triangulo([12, 25], [27, 15], [12, 5]), pal)
  forma(detras, triangulo([33, 15], [48, 24], [48, 5]), pal)
  forma(detras, triangulo([15, 20], [22, 16], [15, 10]), ROSA, { sinBorde: true })
  forma(detras, triangulo([38, 16], [45, 20], [45, 10]), ROSA, { sinBorde: true })
}
function flor(D, cx, cy, pal) {
  for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; forma(D, circulo(cx + 3 * Math.cos(a), cy + 3 * Math.sin(a), 2.3), pal) }
  forma(D, circulo(cx, cy, 1.7), AMARILLO)
}
function corona(D, M) {
  const pals = [ROSA, BLANCA, LILA, AMARILLO]
  ;[15, 20, 25, 30, 35, 40, 45].forEach((x, i) => {
    const t = M.arriba[x]; if (t === 99) return
    if (i < 6) forma(D, elipse(x + 2.5, t + 4.5, 1.8, 1.1), HOJA)
    forma(D, (px, py) => Math.abs(px - x) + Math.abs(py - (t + 3)) <= 2, pals[i % pals.length])
    pon(D, x, t + 3, AMARILLO.m)
  })
}
function halo(D) {
  for (let y = 2; y <= 14; y++) for (let x = 14; x <= 48; x++) {
    const r = Math.hypot((x - 30.5) / 12.5, (y - 7.5) / 3.6)
    if (r >= 0.62 && r <= 1) pon(D, x, y, r > 0.9 ? AMARILLO.s : y < 7.5 ? AMARILLO.l : AMARILLO.m)
  }
}
function antenas(D, detras, M, C) {
  for (const [x0, x1] of [[24, 18], [37, 43]]) {
    const y0 = (M.arriba[x0] === 99 ? 14 : M.arriba[x0]) + 2
    linea(detras, x0, y0, x1, 6, OUT); linea(detras, x0 + 1, y0, x1 + 1, 6, C.A)
    forma(D, circulo(x1 + 0.5, 4.5, 2.8), { o: C.o, s: C.A, m: C.a, l: C.bb })
  }
}
function lentes(D, sol) {
  const marco = (x0, x1) => {
    for (let x = x0 + 1; x < x1; x++) { pon(D, x, 30, MARCO); pon(D, x, 38, MARCO) }
    for (let y = 31; y < 38; y++) { pon(D, x0, y, MARCO); pon(D, x1, y, MARCO) }
    if (sol) for (let y = 31; y < 38; y++) for (let x = x0 + 1; x < x1; x++) pon(D, x, y, (x - x0 + (y - 31)) % 7 === 2 ? CRISTAL_L : CRISTAL)
    pon(D, x0 + 1, 37, BRILLO, 200); pon(D, x0 + 2, 36, BRILLO, 140)
  }
  marco(17, 27); marco(30, 40)
  pon(D, 28, 32, MARCO); pon(D, 29, 32, MARCO)
  for (let x = 41; x <= 43; x++) pon(D, x, 32, MARCO)
}
function bufanda(D, C) {
  const pal = { o: C.o, s: C.A, m: C.a, l: C.b }
  forma(D, (x, y) => x >= 23 && x <= 29 && y >= 49 && y <= 62, pal, { veta: (x, y) => (y % 3 === 0 ? C.A : null) }) // la punta que cuelga
  for (let x = 24; x <= 28; x += 2) pon(D, x, 63, C.A) // flecos
  forma(D, (x, y) => elipse(32, 48, 12, 3.8)(x, y), pal, { veta: (x) => (x % 3 === 0 ? C.A : null) })
}
function mochila(D, C) {
  for (const [xa, xb] of [[23, 21], [39, 41]]) for (let y = 49; y <= 63; y++) {
    const x = Math.round(xa + (xb - xa) * (y - 49) / 14)
    pon(D, x - 1, y, C.o); pon(D, x, y, C.A); pon(D, x + 1, y, C.a); pon(D, x + 2, y, C.o)
    if (y === 56 || y === 57) { pon(D, x, y, AMARILLO.s); pon(D, x + 1, y, AMARILLO.m) } // hebilla
  }
}

// ======================= armado =======================
const bases = new Map(), hechos = new Map()
const CLAVES = ['piel', 'ojos', 'colorOjos', 'peinado', 'extraPelo', 'colorPelo', 'ropa', 'colorRopa', 'colorDetalle', 'cabeza', 'cara', 'cuerpo', 'colorAcc']
// retrato generado, sin retoque: { limpia, efectos, cuadro0, permitido } (permitido[y*64+x] = 1 si ese píxel se puede
// retocar: está pintado y es igual en las 15 expresiones, o sea, no es ojo ni boca)
export function retratoBase(d) {
  const clave = JSON.stringify(d, CLAVES)
  if (!bases.has(clave)) bases.set(clave, arma(d))
  return bases.get(clave)
}
// d: elecciones del catálogo (y su retoque, si tiene). Devuelve { fx, limpia }: hojas de 320×192 como las de
// personajes.js (con y sin efectos)
export function retratoVecino(d) {
  const clave = JSON.stringify(d, CLAVES) + JSON.stringify(d.retoque || null)
  if (!hechos.has(clave)) {
    if (hechos.size > 60) hechos.clear() // el editor arma muchos mientras se pinta
    hechos.set(clave, retratoBase(d).then((b) => conRetoque(b, d.retoque)))
  }
  return hechos.get(clave)
}
export function conRetoque(b, retoque) {
  const cambios = leeRetoque(retoque)
  let limpia = b.limpia
  if (cambios.size) {
    const I = new ImageData(new Uint8ClampedArray(b.limpiaD.data), 320, 192)
    for (const [i, c] of cambios) {
      if (!b.permitido[i]) continue // si después cambió el peinado o la ropa, lo que cae fuera del personaje no se pinta
      const x = i & 63, y = i >> 6, [r, v, a] = hex(c)
      for (let fy = 0; fy < 3; fy++) for (let fx = 0; fx < 5; fx++) { const k = ((fy * 64 + y) * 320 + fx * 64 + x) * 4; I.data[k] = r; I.data[k + 1] = v; I.data[k + 2] = a; I.data[k + 3] = 255 }
    }
    limpia = enLienzo(I)
  }
  const fx = lienzo(320, 192), gf = fx.getContext('2d'); gf.drawImage(limpia, 0, 0); gf.drawImage(b.efectos, 0, 0)
  return { fx, limpia }
}
// cuadro 0 terminado (con retoque) como PNG, para que el servidor lo revise. Se arma desde los datos y se codifica
// a mano: si saliera del canvas, el ruido anti-rastreo de algunos navegadores cambiaría los colores pintados
export async function vistaRetrato(d) {
  const b = await retratoBase(d), D = new ImageData(new Uint8ClampedArray(b.cuadro0.data), 64, 64)
  for (const [i, c] of leeRetoque(d.retoque)) if (b.permitido[i]) { const [r, v, a] = hex(c); D.data.set([r, v, a, 255], i * 4) }
  return aPNG(D)
}
async function arma(d) {
  const cab = d.cabeza || '', cara = d.cara || '', cue = d.cuerpo || ''
  const elfo = cab.startsWith('Elf/'), packCab = cab && !cab.startsWith('n:') && !elfo ? (SOMBRERO[cab] || cab) : null
  const rutas = {
    piel: `Skins/${d.ojos === 'Female' ? 'Female' : 'Male'}/1.png`, ojos: 'Eyes/Blue.png', pelo: `Hair/${PEINADO[d.peinado] || d.peinado}/${ARCHIVO_RUBIO[d.peinado] || 'Blonde'}.png`,
    ropa: `Clothers/${d.ropa === 'vestido' ? 'Female' : 'Male'}/Red.png`, oreja: `Skins/Ears/${elfo ? 'Elf' : 'Human'}/1.png`, fx: 'FX.png',
    sombrero: packCab && `Acc/${packCab}.png`, cara: CARA_PACK[cara] && `Acc/${CARA_PACK[cara]}.png`, mono: cab === 'n:mono' && 'Acc/Butterfly/Red.png',
  }
  const ims = {}; await Promise.all(Object.entries(rutas).map(async ([k, u]) => { if (u) ims[k] = await carga(u) }))
  const piel = datos(ims.piel), ojos = datos(ims.ojos), fxH = datos(ims.fx)
  const uno = (k) => (ims[k] ? datos(ims[k], 64, 64) : null)
  const H = uno('pelo') || vacia(), R = uno('ropa') || vacia(), O = uno('oreja'), S = uno('sombrero'), K = uno('cara'), B = uno('mono')
  const P0 = datos(ims.piel, 64, 64) // piel del cuadro 0, para medir
  cambia(H, RUBIO); if (K && cara.startsWith('Beard')) cambia(K, RUBIO)
  const atras = vacia(), detras = vacia(), frente = vacia(), caraL = vacia(), cuerpoL = vacia()

  // colores elegidos
  const tonoPiel = (opcion('piel', d.piel) || opcion('piel', 'clara'))[2].map(hex)
  const iris = (opcion('colorOjos', d.colorOjos) || opcion('colorOjos', 'cafes'))[2].map(hex)
  const rampa = (opcion('colorPelo', d.colorPelo) || opcion('colorPelo', 'negro'))[2].map(hex)
  const ropa = (opcion('colorRopa', d.colorRopa) || opcion('colorRopa', 'rojo'))[2].map(hex)
  const det = (opcion('colorDetalle', d.colorDetalle) || opcion('colorDetalle', 'blanco'))[2].map(hex)
  const C = colores((opcion('colorAcc', d.colorAcc) || opcion('colorAcc', 'rojo'))[2])

  // 2) peinados extra (en grises) y medidas del pelo
  if (d.extraPelo) extraPelo(d.extraPelo, atras, H, P0)
  const M = midePelo(H)
  // 3) ropa
  estiloRopa(R, P0, d.ropa, ropa, det)
  // 4) accesorios (los gorros también recortan el pelo, por eso van antes de teñirlo)
  const id = cab.startsWith('n:') ? cab.slice(2) : ''
  if (id === 'lana') gorroLana(frente, H, M, C)
  else if (id === 'gorra') gorra(frente, H, M, C)
  else if (id === 'vincha') vincha(frente, H, M, C)
  else if (id === 'audifonos') audifonos(frente, detras, C)
  else if (id === 'orejas') orejasGato(detras, C)
  else if (id === 'flor') { forma(frente, elipse(37, 25, 2.6, 1.5), HOJA); forma(frente, elipse(45.5, 25.5, 2.6, 1.5), HOJA); flor(frente, 41, 21, ROSA) }
  else if (id === 'corona') corona(frente, M)
  else if (id === 'halo') halo(frente)
  else if (id === 'antenas') antenas(frente, detras, M, C)
  if (cara === 'n:lentes' || cara === 'n:sol') lentes(caraL, cara === 'n:sol')
  else if (cara === 'n:pecas') for (const [x, y] of [[20, 40], [22, 41], [24, 40], [21, 42], [34, 40], [36, 41], [38, 40], [37, 42]]) pon(caraL, x, y, hex('#b8643c'), 210)
  else if (cara === 'n:rubor') for (const cx of [21.5, 36.5]) for (let y = 39; y <= 42; y++) for (let x = 17; x <= 41; x++) if (elipse(cx, 40.5, 3.2, 1.4)(x, y)) pon(caraL, x, y, hex('#f27a8a'), 120)
  if (cue === 'n:bufanda') bufanda(cuerpoL, C)
  else if (cue === 'n:mochila') mochila(cuerpoL, C)

  // 1) tintes
  const tablaPiel = [[hex('#f9e6cf'), tonoPiel[0]], [hex('#fbbb98'), tonoPiel[1]], [hex('#d3695c'), mezcla(tonoPiel[1], [110, 30, 40], 0.35)]]
  cambia(piel, tablaPiel); if (O) cambia(O, tablaPiel)
  cambia(ojos, [[hex('#00cdf9'), iris[1]], [hex('#005ba7'), iris[0]], [hex('#8dfdff'), mezcla(iris[1], [255, 246, 232], 0.45)], [hex('#1f1f38'), mezcla(iris[0], NEGRO, 0.55)]])
  const tablaPelo = [[GRIS.o, OUT], [GRIS.d, rampa[0]], [GRIS.s, rampa[1]], [GRIS.m, rampa[2]], [GRIS.l, mezcla(rampa[3], rampa[4], 0.5)]]
  cambia(H, tablaPelo); cambia(atras, tablaPelo)
  if (K && cara.startsWith('Beard')) cambia(K, tablaPelo)
  if (B) cambia(B, [[hex('#ba1436'), C.a], [hex('#80162e'), C.A], [hex('#471429'), C.oo]])

  // armado de las hojas: lo fijo se estampa en los 15 cuadros; piel (boca) y ojos son hojas completas
  // todo se arma en arreglos (sin leer del canvas, ver png-datos.js)
  const limpiaD = new ImageData(320, 192)
  const estampa = (capas) => { for (const D of capas) if (D) for (let fy = 0; fy < 3; fy++) for (let fx = 0; fx < 5; fx++) sobre(limpiaD, D, fx * 64, fy * 64) }
  estampa([detras, atras]); sobre(limpiaD, piel); estampa([H]); sobre(limpiaD, ojos); estampa([R, O, K, caraL, cuerpoL, frente, S, B])
  // qué se puede retocar: lo pintado que no cambia entre expresiones (ojos y boca sí cambian)
  const L = limpiaD.data, permitido = new Uint8Array(4096)
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const k0 = (y * 320 + x) * 4; if (L[k0 + 3] < 255) continue
    let fijo = true
    for (let f = 1; f < 15 && fijo; f++) { const k = (((f / 5 | 0) * 64 + y) * 320 + (f % 5) * 64 + x) * 4; for (let c = 0; c < 4; c++) if (L[k + c] !== L[k0 + c]) { fijo = false; break } }
    if (fijo) permitido[y * 64 + x] = 1
  }
  return { limpia: enLienzo(limpiaD), limpiaD, efectos: enLienzo(fxH), cuadro0: recorta(limpiaD, 0, 0, 64, 64), permitido }
}
