// Personajes con nombre del pueblo: Darlan (yo) y Nathaly. Se arman con las capas del personaje modular del pack
// (piel, pelo, ojos, ropa y accesorios) y a Darlan se le retoca por código para parecerse a mí:
// gorro rojo de lana con parche de calavera, lentes, camiseta negra, correa del bolso cruzada y un poco de barba.
// Da dos cosas: el retrato grande de 64×64 con 15 expresiones (para el cuadro de diálogo) y el retoque de los sprites de 32×32.
const enc = (s) => s.replace(/,/g, '').split('/').map(encodeURIComponent).join('/')
const PACK = '/pueblo/farm/'
const RET = 'Character/Character/Portrait/PNG/'
const img = window.__img || ((u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { console.warn('No cargó', u); ok(null) }; i.src = u }))
const cargar = (u) => img(PACK + enc(u))
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const aLienzo = (im) => { const c = lienzo(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); return c }
const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b

export const PERSONAJES = {
  darlan: {
    nombre: 'Darlan',
    // orden de capas del retrato según el .aseprite del pack: piel, pelo, ojos, ropa y accesorios encima
    retrato: ['Skins/Male/4.png', 'Hair/Standart/Black.png', 'Eyes/Brown.png', 'FX.png'],
    sprite: { piel: 4, ropa: 'Red', ojos: 'Male/Black', pelo: 'Standard/Black', retoque: 'darlan' },
  },
  nathaly: {
    nombre: 'Nathaly',
    retrato: ['Skins/Female/1.png', 'Hair/Silvermist/Brown.png', 'Eyes/Brown.png', 'Clothers/Female/Red.png', 'Skins/Ears/Human/1.png', 'Acc/Santa Hat.png', 'FX.png'],
    sprite: { piel: 1, ropa: 'Red', ojos: 'Female/Brown', pelo: 'Silvermist/Brown', acc: 'Santa hat' },
  },
  // los de las casas nuevas: la bruja y el herrero se arman con capas; el pirata y el chef traen su retrato hecho (hoja de 4×2)
  bruja: { nombre: 'Selene', retrato: ['Skins/Female/2.png', 'Hair/Lyria/Black.png', 'Eyes/Green.png', 'Clothers/Female/Purple.png', 'Skins/Ears/Human/1.png', 'Acc/Wizard.png', 'FX.png'] },
  herrero: { nombre: 'Alaric', retrato: ['Skins/Male/3.png', 'Hair/Josh/Black.png', 'Eyes/Brown.png', 'Clothers/Male/Red.png', 'FX.png'] },
  pirata: { nombre: 'Jack', hoja: "Character/NPC'S/Pirate/Premade/Jack/Pirate Portrait.png" },
  chef: { nombre: 'Gaston', hoja: "Character/NPC'S/Chef/Premade/Gaston/Chef Portrait.png" },
}

// expresiones: cuadro quieto (0), hablando (1) y con los ojos cerrados (parpadeo) en la hoja de 5×3 de 64 px.
// fx = se toma de la hoja con efectos (brillos, «!», enojo); si no, de la hoja limpia. Fila 2 = ojos cerrados
export const CARAS = {
  normal: { 0: [0, 0], 1: [1, 0], parpadea: [0, 2] },
  serio: { 0: [2, 0], 1: [3, 0], parpadea: [2, 2] },
  timida: { 0: [0, 2], 1: [1, 2] }, // ojos cerrados, sonriendo
  feliz: { fx: true, 0: [0, 1], 1: [1, 1], parpadea: [0, 2] }, // con brillos
  risa: { fx: true, 0: [0, 2], 1: [1, 2] },
  sorpresa: { fx: true, 0: [2, 1], 1: [2, 1] }, // con «!»
  molesta: { fx: true, 0: [3, 1], 1: [4, 1], parpadea: [3, 2] }, // con la marca de enojo
  guino: { 0: [0, 2], 1: [0, 2] },
  piensa: { 0: [2, 0], 1: [3, 0] },
}

// ---------- paleta de lo que se dibuja encima ----------
const C = {
  borde: [28, 10, 24], rojoO: [92, 12, 34], rojoS: [150, 24, 48], rojo: [190, 38, 58], rojoL: [222, 70, 84], rojoH: [240, 112, 118],
  doblez: [128, 18, 40], doblezL: [168, 30, 52], parche: [24, 22, 28], hueso: [236, 232, 220],
  negroO: [14, 14, 20], negroS: [30, 30, 38], negro: [46, 46, 56], negroL: [66, 66, 78],
  lente: [24, 16, 22], brillo: [214, 228, 240], correa: [18, 18, 24], correaL: [84, 80, 84], plata: [200, 200, 212], barba: [116, 58, 42],
  short: [112, 112, 120], shortS: [84, 84, 94], bota: [150, 96, 56], botaS: [104, 62, 38],
}
function pone(d, W, x, y, col, a = 255) { if (x < 0 || y < 0 || x >= W) return; const i = (y * W + x) * 4; if (i >= d.length) return; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = a }
const opaco = (d, W, x, y) => x >= 0 && y >= 0 && x < W && d[(y * W + x) * 4 + 3] > 0

// ================= retrato de Darlan (64×64, cabeza fija en los 15 cuadros) =================
// gorro: cubre la parte de arriba del pelo con la forma de la cabeza; el doblez acanalado llega hasta las cejas
function gorroRetrato(pelo, W, ox, oy) {
  const d = pelo.data
  const tramo = (y) => { let a = -1, b = -1; for (let x = 0; x < 64; x++) if (opaco(d, W, ox + x, oy + y)) { if (a < 0) a = x; b = x } return [a, b] }
  const fondo = (x) => 27 + (x > 38 ? 2 : x > 34 ? 1 : 0) // el borde baja un poco hacia la nuca (vista de tres cuartos)
  const forma = new Map()
  for (let y = 11; y <= 30; y++) {
    // copa redonda (media elipse) unida al contorno del pelo, para que lo tape entero
    const hw = y < 12 ? -1 : 17.5 * Math.sqrt(Math.max(0, 1 - ((27 - y) / 16) ** 2))
    let a = Math.round(29.5 - hw), b = Math.round(29.5 + hw)
    if (y >= 14) { const [pa, pb] = tramo(y); if (pa >= 0) { a = Math.min(a, pa - 1); b = Math.max(b, pb + 1) } }
    if (hw < 0 || b < a) continue
    for (let x = a; x <= b; x++) if (y <= fondo(x)) forma.set(x + ',' + y, 1)
  }
  return { forma, fondo }
}
function retocaRetratoDarlan(capas) {
  // capas: canvases 320×192 en el orden de PERSONAJES.darlan.retrato
  const [piel, pelo, ojos] = capas
  const gp = piel.getContext('2d'), gh = pelo.getContext('2d')
  const P = gp.getImageData(0, 0, 320, 192), H = gh.getImageData(0, 0, 320, 192)
  for (let fy = 0; fy < 3; fy++) for (let fx = 0; fx < 5; fx++) {
    const ox = fx * 64, oy = fy * 64
    // camiseta negra de manga larga sobre el torso (desde el cuello hacia abajo)
    for (let y = 49; y < 64; y++) for (let x = 0; x < 64; x++) {
      const i = ((oy + y) * 320 + ox + x) * 4; if (!P.data[i + 3]) continue
      const l = lum(P.data[i], P.data[i + 1], P.data[i + 2])
      const col = l < 40 ? C.negroO : l > 150 ? C.negro : C.negroS
      if (y === 49 && x > 26 && x < 37) continue // el cuello queda a la vista
      pone(P.data, 320, ox + x, oy + y, col)
    }
    // cuello redondo: una línea más clara
    for (let x = 27; x <= 36; x++) if (opaco(P.data, 320, ox + x, oy + 50)) pone(P.data, 320, ox + x, oy + 50, C.negroL)
    // collar plateado en V
    for (const [x, y] of [[27, 51], [28, 52], [29, 53], [30, 54], [31, 54], [32, 54], [33, 53], [34, 52], [35, 51]]) pone(P.data, 320, ox + x, oy + y, C.plata)
    // correa del bolso cruzada (del hombro izquierdo de la imagen hacia la cadera derecha)
    for (let k = 0; k < 16; k++) { const x = 22 + Math.round(k * 1.25), y = 49 + k; if (y > 63) break
      for (const [dx, col] of [[0, C.correaL], [1, C.correa], [2, C.correa]]) if (opaco(P.data, 320, ox + x + dx, oy + y)) pone(P.data, 320, ox + x + dx, oy + y, col) }
    // bigote fino y un poco de barba en el mentón
    for (const [x, y] of [[26, 40], [27, 40], [32, 40], [33, 40], [29, 44], [30, 44], [31, 44], [30, 45]]) pone(P.data, 320, ox + x, oy + y, C.barba, 190)
    // el flequillo que asomaría bajo el gorro se borra (queda la frente)
    for (let y = 26; y <= 31; y++) for (let x = 19; x <= 37; x++) { const i = ((oy + y) * 320 + ox + x) * 4; H.data[i + 3] = 0 }
  }
  gp.putImageData(P, 0, 0); gh.putImageData(H, 0, 0)
  return capas
}
function encimaRetratoDarlan(g) {
  const I = g.getImageData(0, 0, 320, 192), d = I.data
  const Hc = PELO_CACHE // forma del gorro calculada con el pelo original (antes de borrar el flequillo)
  for (let fy = 0; fy < 3; fy++) for (let fx = 0; fx < 5; fx++) {
    const ox = fx * 64, oy = fy * 64
    // ---- gorro ----
    const { forma, fondo } = Hc
    for (const k of forma.keys()) {
      const [x, y] = k.split(',').map(Number)
      const borde = !forma.has(x - 1 + ',' + y) || !forma.has(x + 1 + ',' + y) || !forma.has(x + ',' + (y - 1)) || y === fondo(x)
      const doblez = y >= fondo(x) - 5
      let col
      if (borde) col = C.borde
      else if (doblez) col = y === fondo(x) - 5 ? C.rojoO : (x % 2 ? C.doblezL : C.doblez) // acanalado
      else { const t = (x - 22) / 20 + (y - 12) / 14; col = t < 0.35 ? C.rojoH : t < 0.7 ? C.rojoL : x > 40 ? C.rojoS : C.rojo }
      pone(d, 320, ox + x, oy + y, col)
    }
    // pliegues verticales suaves en la copa
    for (const x of [26, 31, 36, 41]) for (let y = 15; y < fondo(x) - 6; y++) if (forma.has(x + ',' + y) && forma.has(x + ',' + (y - 1)) && forma.has(x + 1 + ',' + y)) { const i = ((oy + y) * 320 + ox + x) * 4; if (d[i] > 200) continue; pone(d, 320, ox + x, oy + y, C.rojoS) }
    // parche con calavera en el doblez
    const PARCHE = ['ppppppp', 'ppwwwpp', 'pwpwpwp', 'pwwwwwp', 'ppwpwpp', 'ppppppp']
    PARCHE.forEach((f, j) => [...f].forEach((ch, i) => pone(d, 320, ox + 21 + i, oy + 22 + j, ch === 'w' ? C.hueso : C.parche)))
    // ---- lentes (marco oscuro, un brillo en cada cristal) ----
    const marco = (x0, x1) => {
      for (let x = x0 + 1; x < x1; x++) { pone(d, 320, ox + x, oy + 30, C.lente); pone(d, 320, ox + x, oy + 38, C.lente) }
      for (let y = 31; y < 38; y++) { pone(d, 320, ox + x0, oy + y, C.lente); pone(d, 320, ox + x1, oy + y, C.lente) }
      pone(d, 320, ox + x0 + 1, oy + 37, C.brillo, 200); pone(d, 320, ox + x0 + 2, oy + 36, C.brillo, 140)
    }
    marco(17, 27); marco(30, 40)
    pone(d, 320, ox + 28, oy + 32, C.lente); pone(d, 320, ox + 29, oy + 32, C.lente) // puente
    for (let x = 41; x <= 43; x++) pone(d, 320, ox + x, oy + 32, C.lente) // patilla hacia la oreja
  }
  g.putImageData(I, 0, 0)
}
let PELO_CACHE = null

const retratos = {}
// retrato ya hecho del pack (4×2 cuadros de 64: normal, feliz, guiño, pensando / enojo, neutro, sorpresa, nervioso):
// se reparte en la hoja de 5×3 que usan las CARAS, así sirven las mismas expresiones
async function hojaHecha(ruta) {
  const im = await cargar(ruta), hoja = lienzo(320, 192), g = hoja.getContext('2d')
  if (im) for (const [[sx, sy], ...dst] of [[[0, 0], [0, 0], [1, 0]], [[3, 0], [2, 0], [3, 0], [2, 2]], [[1, 0], [0, 1], [1, 1]], [[2, 1], [2, 1]], [[0, 1], [3, 1], [4, 1], [3, 2]], [[2, 0], [0, 2], [1, 2]]]) for (const [dx, dy] of dst) g.drawImage(im, sx * 64, sy * 64, 64, 64, dx * 64, dy * 64, 64, 64)
  return { fx: hoja, limpia: hoja }
}
export function retrato(id) {
  if (retratos[id]) return retratos[id]
  return (retratos[id] = (async () => {
    const p = PERSONAJES[id]
    if (p.hoja) return hojaHecha(p.hoja)
    const ims = await Promise.all(p.retrato.map((r) => cargar(RET + r)))
    const capas = ims.map((im) => (im ? aLienzo(im) : lienzo(320, 192)))
    if (id === 'darlan') {
      PELO_CACHE = gorroRetrato(capas[1].getContext('2d').getImageData(0, 0, 320, 192), 320, 0, 0)
      retocaRetratoDarlan(capas)
    }
    // los efectos (brillos, «!», enojo) van al final para que nada los tape
    const hoja = lienzo(320, 192), g = hoja.getContext('2d'), fx = p.retrato.indexOf('FX.png')
    capas.forEach((c, i) => i !== fx && g.drawImage(c, 0, 0))
    if (id === 'darlan') encimaRetratoDarlan(g)
    const limpia = lienzo(320, 192); limpia.getContext('2d').drawImage(hoja, 0, 0)
    if (fx >= 0) g.drawImage(capas[fx], 0, 0)
    return { fx: hoja, limpia }
  })())
}

// ================= sprites de 32×32 (cualquier animación y dirección) =================
// capas: { piel, ropa, ojos, pelo } como canvases de n×4 cuadros. Se retocan en el sitio antes de juntarlas.
export function retocaSprite(tipo, capas, n) {
  if (tipo !== 'darlan') return
  // si una capa del pack no cargó (imagen que falta en ese servidor), se deja el sprite sin retocar en vez de romper el pueblo
  if (!capas.piel || !capas.pelo) return
  const W = capas.piel.width, cuadros = W / 32
  const datos = {}; for (const k of ['piel', 'ropa', 'ojos', 'pelo']) if (capas[k]) datos[k] = capas[k].getContext('2d').getImageData(0, 0, W, 32)
  const { piel, ropa, ojos, pelo } = datos
  for (let f = 0; f < cuadros; f++) {
    const ox = f * 32, dir = Math.floor(f / n) // 0 abajo, 1 arriba, 2 lado
    // ---- gorro: las 4 filas de arriba del pelo pasan a lana roja; la quinta es el doblez y tapa la frente ----
    let top = -1; for (let y = 0; y < 32 && top < 0; y++) for (let x = 0; x < 32; x++) if (opaco(pelo.data, W, ox + x, y)) { top = y; break }
    if (top >= 0) {
      for (let y = top; y <= top + 4; y++) {
        let a = -1, b = -1
        for (let x = 0; x < 32; x++) if (opaco(pelo.data, W, ox + x, y)) { if (a < 0) a = x; b = x }
        if (a < 0) continue
        for (let x = a; x <= b; x++) {
          const i = (y * W + ox + x) * 4, hay = pelo.data[i + 3] > 0, l = hay ? lum(pelo.data[i], pelo.data[i + 1], pelo.data[i + 2]) : 60
          let col
          if (y === top + 4) col = x === a || x === b ? C.borde : dir === 1 ? C.doblez : (x % 2 ? C.doblezL : C.doblez)
          else col = l < 20 ? C.borde : l < 35 ? C.rojoS : l < 60 ? C.rojo : l < 100 ? C.rojoL : C.rojoH
          if (!hay && y !== top + 4) continue
          pone(pelo.data, W, ox + x, y, col)
        }
      }
    }
    // ---- lentes: marco a los lados de los ojos y un puente entre ellos ----
    if (ojos && dir !== 1) {
      let y0 = -1, xs = []
      for (let y = 0; y < 32 && y0 < 0; y++) for (let x = 0; x < 32; x++) if (opaco(ojos.data, W, ox + x, y)) { y0 = y; break }
      if (y0 >= 0) {
        for (let x = 0; x < 32; x++) if (opaco(ojos.data, W, ox + x, y0) || opaco(ojos.data, W, ox + x, y0 + 1)) xs.push(x)
        const a = Math.min(...xs), b = Math.max(...xs)
        for (let x = a; x <= b; x++) if (!opaco(ojos.data, W, ox + x, y0)) pone(ojos.data, W, ox + x, y0, C.lente) // puente
        for (const y of [y0, y0 + 1]) { if (dir === 0) pone(ojos.data, W, ox + a - 1, y, C.lente); pone(ojos.data, W, ox + b + 1, y, C.lente) }
        // parche del gorro: un punto claro sobre la frente, del lado del ojo que mira al frente
        if (top >= 0) pone(pelo.data, W, ox + (dir === 2 ? b - 1 : a), top + 3, C.hueso)
      }
    }
    // ---- ropa negra ----
    let fondoRopa = -1
    if (ropa) for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const i = (y * W + ox + x) * 4; if (!ropa.data[i + 3]) continue
      fondoRopa = Math.max(fondoRopa, y)
      const l = lum(ropa.data[i], ropa.data[i + 1], ropa.data[i + 2])
      pone(ropa.data, W, ox + x, y, l < 30 ? C.negroO : l > 170 ? C.negroL : l > 90 ? C.negro : C.negroS)
    }
    // correa cruzada (de frente y de espaldas)
    if (ropa && fondoRopa > 0 && dir !== 2) {
      let r0 = -1; for (let y = 0; y < 32 && r0 < 0; y++) for (let x = 0; x < 32; x++) if (opaco(ropa.data, W, ox + x, y)) { r0 = y; break }
      let a = 99; for (let x = 0; x < 32; x++) if (opaco(ropa.data, W, ox + x, r0 + 1)) a = Math.min(a, x)
      for (let k = 0; k <= fondoRopa - r0; k++) { const x = dir === 0 ? a + 1 + k : a + 5 - k, y = r0 + k; if (opaco(ropa.data, W, ox + x, y)) pone(ropa.data, W, ox + x, y, C.correaL) }
    }
    // piernas: short gris bajo la ropa y botas cafés en los pies
    if (piel && fondoRopa > 0) {
      let ult = -1; for (let y = 31; y >= 0 && ult < 0; y--) for (let x = 0; x < 32; x++) if (opaco(piel.data, W, ox + x, y)) { ult = y; break }
      for (let y = fondoRopa + 1; y <= ult; y++) for (let x = 0; x < 32; x++) {
        const i = (y * W + ox + x) * 4; if (!piel.data[i + 3]) continue
        const l = lum(piel.data[i], piel.data[i + 1], piel.data[i + 2]); if (l < 40) continue // contorno
        if (y === fondoRopa + 1) pone(piel.data, W, ox + x, y, l > 150 ? C.short : C.shortS)
        else if (y >= ult - 1) pone(piel.data, W, ox + x, y, l > 150 ? C.bota : C.botaS)
      }
    }
  }
  for (const k of Object.keys(datos)) capas[k].getContext('2d').putImageData(datos[k], 0, 0)
}
