// Arte de los vecinos: toma las capas base del pack (en sus colores neutros) y les aplica lo que eligió el visitante:
// 1) tintes: piel, iris, pelo (rampa de 5 tonos), ropa (color principal y de detalle), barba del color del pelo
// 2) peinados extra dibujados en los grises del pelo (así el tinte también los colorea): largo, esponjoso, coletas,
//    cola de caballo, moño alto, trenza
// 3) estilos de ropa sobre el overol: camiseta y pantalón, vestido, rayas, sudadera
// 4) accesorios nuevos píxel a píxel (gorra, gorro de lana, audífonos, orejas de gato, vincha, moño, flor, corona,
//    aureola, antenitas, lentes, lentes de sol, pecas, rubor, bufanda, mochila)
// Todo se ancla en cada cuadro a la cabeza y al cuerpo medidos en la propia hoja, así sigue el rebote al caminar.
// Las coordenadas de los dibujos son las del cuadro quieto de frente (cabeza x 11–21, ojos y 12–14, cuello y 16).
// Vistas: 0 = de frente, 1 = de espaldas, 2 = de lado mirando a la derecha (la izquierda es el mismo dibujo volteado).
import { opcion } from './vecinos-catalogo.js'

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const OUT = hex('#1c0a18') // contorno del pack
const PELO_GRIS = ['#0e0e0e', '#1d1d1d', '#2f2f2f', '#4e4e4e', '#7b7b7b'].map(hex) // rampa neutra del pelo (de oscuro a claro)
const ROPA_BASE = { main: hex('#c41b24'), dark: hex('#801620'), det: hex('#ffffff') }
const PANTALON = hex('#2a3550'), PANTALON_S = hex('#1c2238') // jean de la sudadera (no se tiñe)
const mezcla = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t))

// ---------- utilidades de píxeles sobre ImageData de una hoja (n cuadros × 4 vistas, 32 px) ----------
const at = (D, x, y) => (y * D.width + x) * 4
const lee = (D, x, y) => { if (x < 0 || y < 0 || x >= D.width || y >= 32) return null; const i = at(D, x, y); return D.data[i + 3] ? [D.data[i], D.data[i + 1], D.data[i + 2]] : null }
const pon = (D, x, y, c) => { if (x < 0 || y < 0 || x >= D.width || y >= 32 || !c) return; const i = at(D, x, y); D.data[i] = c[0]; D.data[i + 1] = c[1]; D.data[i + 2] = c[2]; D.data[i + 3] = 255 }
const borra = (D, x, y) => { if (x < 0 || y < 0 || x >= D.width || y >= 32) return; D.data[at(D, x, y) + 3] = 0 }
const igual = (a, b) => a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
const vacia = (W) => new ImageData(W, 32)

// cambia colores exactos (tabla [de, a]) en toda la hoja
function cambia(D, tabla) {
  const d = D.data
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue
    for (const [de, a] of tabla) if (d[i] === de[0] && d[i + 1] === de[1] && d[i + 2] === de[2]) { d[i] = a[0]; d[i + 1] = a[1]; d[i + 2] = a[2]; break }
  }
}
// medidas de cada cuadro: dy de la cabeza (por el rebote), dy del cuerpo y caja del pelo
function mide(piel, ropa, pelo, f) {
  const ox = f * 32
  let top = 99; for (let y = 0; y < 32 && top === 99; y++) for (let x = 0; x < 32; x++) if (lee(piel, ox + x, y)) { top = y; break }
  let rt = 99; for (let y = 0; y < 32 && rt === 99; y++) for (let x = 0; x < 32; x++) if (lee(ropa, ox + x, y)) { rt = y; break }
  let pt = 99, pl = 99, pr = -1, pb = -1
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (lee(pelo, ox + x, y)) { pt = Math.min(pt, y); pl = Math.min(pl, x); pr = Math.max(pr, x); pb = Math.max(pb, y) }
  return { ox, dy: top === 99 ? 0 : top - 8, db: rt === 99 ? 0 : rt - 17, pt, pl, pr, pb }
}

// dibujo de una plantilla de texto: cada letra es un color de la tabla; '.' no pinta
function plantilla(D, ox, x0, y0, filas, cols, espejo = false) {
  filas.forEach((fila, j) => [...fila].forEach((ch, i) => {
    if (ch === '.' || ch === ' ') return
    const x = espejo ? 32 - (x0 + i) : x0 + i
    if (ch === '-') borra(D, ox + x, y0 + j); else pon(D, ox + x, y0 + j, cols[ch])
  }))
}

// ======================= 2) peinados extra (en grises: 0 contorno … 4 brillo) =======================
const G = { '#': PELO_GRIS[0], h: PELO_GRIS[1], H: PELO_GRIS[2], L: PELO_GRIS[3], W: PELO_GRIS[4] }
const EXTRAS = {
  // [vista] → [{ capa: 'atras'|'frente', x, y, filas, espejo? }]
  coletas: {
    0: [{ capa: 'atras', x: 7, y: 10, filas: ['..##', '.#Hh', '#LHh', '#HHh', '#Hhh', '#hh#', '.##.'] }, { capa: 'atras', x: 22, y: 10, filas: ['##..', 'hH#.', 'hHL#', 'hHH#', 'hhH#', '#hh#', '.##.'] }],
    1: [{ capa: 'frente', x: 7, y: 10, filas: ['..##', '.#Hh', '#LHh', '#HHh', '#Hhh', '#hh#', '.##.'] }, { capa: 'frente', x: 22, y: 10, filas: ['##..', 'hH#.', 'hHL#', 'hHH#', 'hhH#', '#hh#', '.##.'] }],
    2: [{ capa: 'atras', x: 8, y: 10, filas: ['..##', '.#Hh', '#LHh', '#HHh', '#Hhh', '#hh#', '.##.'] }],
  },
  cola: {
    1: [{ capa: 'frente', x: 14, y: 13, filas: ['#hHh#', '#HLH#', '.#Hh#', '.#HH#', '.#hh#', '..#h#', '..##.'] }],
    2: [{ capa: 'atras', x: 8, y: 9, filas: ['...###', '..#HLh', '.#HLHh', '#HHHh#', '#Hhh#.', '#hh#..', '.##...'] }],
  },
  chongo: {
    0: [{ capa: 'atras', x: 13, y: 3, filas: ['.#####.', '#HLWLH#', '#HLLHh#', '#hHHhh#', '.##h##.'] }],
    1: [{ capa: 'frente', x: 13, y: 3, filas: ['.#####.', '#HLWLH#', '#HLLHh#', '#hHHhh#', '.#hhh#.'] }],
    2: [{ capa: 'atras', x: 10, y: 4, filas: ['.####.', '#HLWH#', '#HLHh#', '#hHhh#', '.####.'] }],
  },
  trenza: {
    1: [{ capa: 'frente', x: 14, y: 14, filas: ['.#H#.', '#HLh#', '.#h#.', '#HLh#', '.#h#.', '#HLh#', '.#h#.', '..#..'] }],
    2: [{ capa: 'atras', x: 9, y: 12, filas: ['.#H#', '#HLh#', '.#h#', '#HLh#', '.#h#', '#HLh#', '.##.'] }],
  },
}
// pelo largo: cortinas que bajan por los lados (de frente) o por la espalda; se ajustan al ancho real del pelo
function peloLargo(L, m, vista) {
  const { ox, dy } = m, y0 = 14 + dy, y1 = 19 + dy
  if (vista === 0) {
    for (const [x0, lado] of [[m.pl, -1], [m.pr - 2, 1]]) for (let y = y0; y <= y1; y++) for (let i = 0; i < 3; i++) {
      const x = x0 + i, borde = (lado < 0 && i === 0) || (lado > 0 && i === 2) || y === y1
      pon(L.frente, ox + x, y, borde ? G['#'] : (i === 1 ? G.H : G.h))
    }
  } else if (vista === 1) {
    for (let y = y0; y <= y1; y++) for (let x = m.pl + 1; x <= m.pr - 1; x++) pon(L.frente, ox + x, y, x === m.pl + 1 || x === m.pr - 1 || (y === y1 && x % 2) ? G['#'] : y === y1 ? null : x % 3 === 0 ? G.H : x % 3 === 1 ? G.h : G.L)
  } else {
    for (let y = y0 - 2; y <= y1; y++) for (let x = m.pl - 1; x <= m.pl + 3; x++) pon(L.atras, ox + x, y, x === m.pl - 1 || y === y1 ? G['#'] : x % 2 ? G.H : G.h)
  }
}
// esponjoso: el pelo crece 1 px hacia afuera (nunca sobre la cara) y su contorno se mueve con él
function esponjoso(pelo, piel, m) {
  const { ox } = m, nuevo = []
  for (let y = 0; y < 18 + m.dy; y++) for (let x = 0; x < 32; x++) {
    if (lee(pelo, ox + x, y) || lee(piel, ox + x, y)) continue
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => lee(pelo, ox + x + a, y + b))) nuevo.push([x, y])
  }
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (igual(lee(pelo, ox + x, y), G['#']) && !lee(piel, ox + x, y)) pon(pelo, ox + x, y, G.h)
  for (const [x, y] of nuevo) pon(pelo, ox + x, y, G['#'])
}

// ======================= 3) estilos de ropa (sobre los colores base del overol) =======================
function estiloRopa(R, m, estilo) {
  const { ox, db } = m, cintura = 21 + db
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const c = lee(R, ox + x, y); if (!c) continue
    const arriba = y < cintura
    if (estilo === 'camiseta' && arriba && (igual(c, ROPA_BASE.main) || igual(c, ROPA_BASE.dark))) pon(R, ox + x, y, ROPA_BASE.det)
    else if (estilo === 'rayas' && igual(c, ROPA_BASE.main) && y % 2 === 0) pon(R, ox + x, y, ROPA_BASE.det)
    else if (estilo === 'sudadera') {
      if (arriba && igual(c, ROPA_BASE.det)) pon(R, ox + x, y, ROPA_BASE.main)
      else if (!arriba && (igual(c, ROPA_BASE.main) || igual(c, ROPA_BASE.dark))) pon(R, ox + x, y, igual(c, ROPA_BASE.dark) ? PANTALON_S : PANTALON)
    }
  }
  if (estilo === 'vestido') { // falda: rellena entre las piernas y se abre un píxel por lado
    for (let y = cintura; y <= 23 + db; y++) {
      let a = 99, b = -1; for (let x = 0; x < 32; x++) if (lee(R, ox + x, y)) { a = Math.min(a, x); b = Math.max(b, x) }
      if (b < 0) continue
      const abre = y >= 22 + db ? 1 : 0
      for (let x = a - abre; x <= b + abre; x++) pon(R, ox + x, y, x === a - abre || x === b + abre ? ROPA_BASE.dark : ROPA_BASE.main)
      pon(R, ox + a - abre - 1, y, OUT); pon(R, ox + b + abre + 1, y, OUT)
    }
  }
}

// ======================= 4) accesorios nuevos =======================
// a = principal, A = sombra, b = luz, # = contorno, y/Y = dorado, p/P = rosa, w = blanco, g/G = cristal, l = hoja, f = peca, r = rubor
function coloresAcc(acc) {
  const [m, s] = acc.map(hex)
  return { a: m, A: s, b: mezcla(m, [255, 255, 255], 0.35), '#': OUT, y: hex('#f7d64a'), Y: hex('#c8961e'), p: hex('#f58cb4'), P: hex('#c8507e'),
    w: hex('#fff6e8'), g: hex('#cfe8f4'), G: hex('#283040'), k: hex('#3a2a2a'), l: hex('#5aa83c'), L: hex('#2f6e2a'), f: hex('#b8643c'), r: hex('#f29a9a'), o: hex('#f0a020') }
}
const ACC = {
  lentes: {
    0: ['k..k..k', 'k.....k', 'k.....k', '.kk.kk.'],
    2: ['kkkk..k', '...k..k', '...k..k', '....kk.'],
    pos: { 0: [13, 12], 2: [12, 12] },
  },
  sol: {
    0: ['kkkkkkk', 'kGgkGgk', '.GG.GG.'],
    2: ['kkkkkkk', '....Ggk', '....GG.'],
    pos: { 0: [13, 12], 2: [12, 12] },
  },
  pecas: { 0: ['f.....f', '.f...f.'], 2: ['.f.f', 'f...'], pos: { 0: [13, 14], 2: [14, 14] } },
  rubor: { 0: ['r.....r'], 2: ['.rr'], pos: { 0: [13, 14], 2: [14, 14] } },
  orejas: {
    0: ['#.......#', '#a#...#a#', '#pa#.#ap#', '#aa#.#aa#'], 1: ['#.......#', '#a#...#a#', '#aa#.#aa#', '#aa#.#aa#'], 2: ['..#..#...', '.#a##a#..', '#pa##aa#.'],
    pos: { 0: [12, 4], 1: [12, 4], 2: [12, 5] },
  },
  halo: { 0: ['.yyyyy.', 'y.....y', '.yyyyy.'], 1: ['.yyyyy.', 'y.....y', '.yyyyy.'], 2: ['.yyyy.', 'Y....Y', '.yyyy.'], pos: { 0: [13, 2], 1: [13, 2], 2: [13, 2] } },
  antenas: { 0: ['a.....a', '#.....#', '.#...#.', '.#...#.'], 1: ['a.....a', '#.....#', '.#...#.', '.#...#.'], 2: ['..a..', '..#..', '.#...', '.#...'], pos: { 0: [13, 3], 1: [13, 3], 2: [14, 3] } },
  corona: { 0: ['.pl.ywl.p', 'l.wpl.yl.'], 1: ['.pl.ywl.p', 'l.wpl.yl.'], 2: ['pl.ywl.p', '.wpl.yl.'], pos: { 0: [12, 7], 1: [12, 7], 2: [12, 7] } },
  mono: { 0: ['#...#', 'a#.#a', 'aaAaa', 'a#.#a', '#...#'], 2: ['#...#', 'a#.#a', 'aaAaa', 'a#.#a', '#...#'], pos: { 0: [17, 5], 1: [17, 5], 2: [11, 6] } },
  flor: { 0: ['.p.', 'pyp', '.p.', '.l.'], 2: ['.p.', 'pyp', '.p.', 'l..'], pos: { 0: [19, 8], 1: [19, 8], 2: [11, 8] } },
  audifonos: {
    0: ['....#####....', '...#aaaaa#...', '..#a.....a#..', '.#a.......a#.', '.#a.......a#.', '#aa#.....#aa#', 'aAA#.....#AAa', 'aAA#.....#AAa', '#aa#.....#aa#'],
    1: ['....#####....', '...#aaaaa#...', '..#a.....a#..', '.#a.......a#.', '.#a.......a#.', '#aa#.....#aa#', 'aAA#.....#AAa', 'aAA#.....#AAa', '#aa#.....#aa#'],
    2: ['.#a#', '.#a#', '..a.', '..a.', '#aa#', 'aAAa', 'aAAa', '#aa#'],
    pos: { 0: [10, 5], 1: [10, 5], 2: [13, 6] },
  },
  bufanda: {
    0: ['#aaaaa#', '#AaAaA#', '....#a#', '....#A#', '.....#.'], 1: ['#aaaaa#', '#AaAaA#', '#a#....', '#A#....', '.#.....'],
    2: ['#aaaa#', '#AaAa#', '#aA#..', '#Aa#..', '.##...'], pos: { 0: [13, 16], 1: [13, 16], 2: [13, 16] }, cuerpo: true,
  },
  mochila: {
    0: ['.A...A.', '.A...A.', '.A...A.'], 1: ['.#####.', '#aaaaa#', '#AAAAA#', '#abwba#', '#aaaaa#', '#aaaaa#', '.#####.'], 2: ['.###', '#aa#', '#AA#', '#ab#', '#aa#', '#aa#', '.##.'],
    pos: { 0: [13, 17], 1: [13, 17], 2: [10, 17] }, cuerpo: true,
  },
}
// gorras y gorros: se pintan sobre las primeras filas del pelo (siguen la forma de cada peinado)
function cubrePelo(pelo, gris, m, vista, tipo, C) {
  const { ox, pt } = m, filas = tipo === 'lana' ? 5 : tipo === 'vincha' ? 0 : 4
  if (tipo === 'vincha') {
    const y = pt + 2
    for (let x = 0; x < 32; x++) { const g = lee(gris, ox + x, y); if (!g) continue; pon(pelo, ox + x, y, igual(g, G['#']) ? C['#'] : C.a); pon(pelo, ox + x, y + 1, igual(lee(gris, ox + x, y + 1), G['#']) ? C['#'] : lee(gris, ox + x, y + 1) ? C.A : null) }
    return
  }
  for (let y = pt; y < pt + filas; y++) for (let x = 0; x < 32; x++) {
    const g = lee(gris, ox + x, y); if (!g) continue
    const n = PELO_GRIS.findIndex((p) => igual(p, g))
    const c = n <= 0 ? C['#'] : y === pt + filas - 1 && tipo === 'lana' ? ((x % 2) ? C.b : C.a) : n >= 3 ? C.b : n === 1 ? C.A : C.a
    pon(pelo, ox + x, y, c)
  }
  if (tipo === 'lana') { const cx = vista === 2 ? Math.round((m.pl + m.pr) / 2) - 1 : 16; plantilla(pelo, ox, cx - 1, pt - 2, ['.#.', '#b#', '.#.'], C) } // pompón
  if (tipo === 'gorra') { // visera
    const y = pt + filas
    if (vista === 0) { for (let x = m.pl + 1; x <= m.pr - 1; x++) pon(pelo, ox + x, y, C.A); pon(pelo, ox + m.pl, y, C['#']); pon(pelo, ox + m.pr, y, C['#']) }
    else if (vista === 2) { for (let x = m.pr - 3; x <= m.pr + 3; x++) pon(pelo, ox + x, y, C.A); for (let x = m.pr - 2; x <= m.pr + 3; x++) pon(pelo, ox + x, y + 1, C['#']) }
    plantilla(pelo, ox, vista === 2 ? Math.round((m.pl + m.pr) / 2) : 16, pt, ['b'], C) // botón de arriba
  }
}

// ======================= armado =======================
// L: { piel, ropa, ojos, pelo, acc?, acc2? } como ImageData de la hoja (n cuadros por vista). Devuelve L con capas
// nuevas «atras» (detrás de todo) y «frente» (encima de todo). d: las elecciones del catálogo.
export function viste(L, d, n) {
  const W = L.piel.width, cuadros = W / 32
  L.atras = vacia(W); L.frente = vacia(W)
  const hayOjos = !!L.ojos
  const medidas = []
  for (let f = 0; f < cuadros; f++) medidas.push(mide(L.piel, L.ropa || L.piel, L.pelo || L.piel, f))

  // peinados extra y ropa (en colores base, antes de teñir)
  const pelos = [L.pelo, L.atras] // lo que lleva color de pelo
  for (let f = 0; f < cuadros; f++) {
    const m = medidas[f], vista = Math.floor(f / n); if (vista > 2) continue
    if (d.extraPelo === 'esponjoso' && L.pelo) esponjoso(L.pelo, L.piel, m)
    else if (d.extraPelo === 'largo') peloLargo(L, m, vista)
    else for (const e of EXTRAS[d.extraPelo]?.[vista] || []) plantilla(L[e.capa], m.ox, e.x, e.y + m.dy, e.filas, G)
    if (L.ropa && d.ropa !== 'overol') estiloRopa(L.ropa, m, d.ropa)
  }
  const frentePelo = L.frente; L.frente = vacia(W); pelos.push(frentePelo) // las mechas de pelo del frente se tiñen aparte

  // 1) tintes
  const piel = opcion('piel', d.piel)?.[2].map(hex), iris = opcion('colorOjos', d.colorOjos)?.[2].map(hex)
  const rampa = opcion('colorPelo', d.colorPelo)?.[2].map(hex), ropa = opcion('colorRopa', d.colorRopa)?.[2].map(hex), det = opcion('colorDetalle', d.colorDetalle)?.[2].map(hex)
  if (piel) cambia(L.piel, [[hex('#f9e6cf'), piel[0]], [hex('#fcba92'), piel[1]]])
  if (piel && L.acc && d.cabeza.startsWith('Elf/')) cambia(L.acc, [[hex('#f9e6cf'), piel[0]], [hex('#fcba92'), piel[1]]]) // orejas de elfo del color de la piel
  if (iris && hayOjos) cambia(L.ojos, [[hex('#1a3473'), iris[0]], [hex('#2eafc7'), iris[1]]])
  const gris = L.pelo ? new ImageData(new Uint8ClampedArray(L.pelo.data), W, 32) : null
  if (rampa) for (const P of pelos) if (P) cambia(P, PELO_GRIS.map((g, i) => [g, rampa[i]]))
  if (ropa && L.ropa) cambia(L.ropa, [[ROPA_BASE.main, ropa[0]], [ROPA_BASE.dark, ropa[1]], [ROPA_BASE.det, det ? det[0] : ROPA_BASE.det]])
  if (rampa && L.acc2 && d.cara.startsWith('Beard')) cambia(L.acc2, [[hex('#0e0e0e'), rampa[1]], [hex('#ae4924'), rampa[2]], [hex('#1d1d1d'), rampa[1]], [hex('#2f2f2f'), rampa[2]]])
  if (rampa && L.acc2 && d.cara.startsWith('Beard')) recolorUnico(L.acc2, rampa[2])

  // 4) accesorios nuevos
  const C = coloresAcc(opcion('colorAcc', d.colorAcc)?.[2] || ['#c41b24', '#801620'])
  for (let f = 0; f < cuadros; f++) {
    const m = medidas[f], vista = Math.floor(f / n); if (vista > 2) continue
    for (const k of ['cabeza', 'cara', 'cuerpo']) {
      const v = d[k]; if (!v?.startsWith('n:')) continue
      const id = v.slice(2)
      if (id === 'gorra' || id === 'lana' || id === 'vincha') { if (L.pelo && gris) cubrePelo(L.pelo, gris, m, vista, id, C); continue }
      const a = ACC[id]; if (!a) continue
      if ((id === 'pecas' || id === 'rubor' || id === 'lentes' || id === 'sol') && vista === 1) continue // de espaldas no se ve la cara
      const dib = a[vista] || (vista === 1 ? a[0] : null); if (!dib) continue
      const [x, y] = a.pos[vista] || a.pos[0], dyy = a.cuerpo ? m.db : m.dy
      const espejo = vista === 1 && !a[1] && (id === 'mono' || id === 'flor') // de espaldas, lo que va a un lado queda al otro
      plantilla(L.frente, m.ox, x, y + dyy, dib, C, espejo)
    }
  }
  // capas finales: atras = pelo que va detrás; frente = mechas del pelo + accesorios
  const fin = vacia(W); mezclaEn(fin, frentePelo); mezclaEn(fin, L.frente); L.frente = fin
  return L
}
function mezclaEn(D, S) { for (let i = 0; i < S.data.length; i += 4) if (S.data[i + 3]) { D.data[i] = S.data[i]; D.data[i + 1] = S.data[i + 1]; D.data[i + 2] = S.data[i + 2]; D.data[i + 3] = 255 } }
// la barba del pack viene de un solo color: se pasa al tono medio del pelo
function recolorUnico(D, c) { for (let i = 0; i < D.data.length; i += 4) if (D.data[i + 3] && !(D.data[i] === OUT[0] && D.data[i + 1] === OUT[1])) { D.data[i] = c[0]; D.data[i + 1] = c[1]; D.data[i + 2] = c[2] } }
