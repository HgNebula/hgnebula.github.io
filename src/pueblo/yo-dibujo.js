// «Yo» dibujado como vector en alta resolución (canvas 2D), con esqueleto simple: cabeza, torso, brazos y piernas se mueven por parámetros.
// Unidades lógicas: lienzo de 120 × 180, pies en y = 170, centro en x = 60.
export const CW = 120, CH = 180, SUELO = 170

const C = {
  linea: '#24121a', gorro: '#c91f2b', gorroO: '#8f1424', gorroL: '#e8454f', piel: '#cf9162', pielO: '#a8683f', pielL: '#e0a97c', rubor: '#f0928f',
  negro: '#1d1d22', negroL: '#34353d', correa: '#3b4249', correaL: '#59626a', short: '#585a60', shortO: '#3f4045', cup: '#c5c0b2', cupO: '#8f8a7c', pelo: '#2a1a15',
  pie: '#c48a4f', azul: '#3f63a8', suela: '#6e4426', cordon: '#e0b07a', cuenta1: '#7a2a22', cuenta2: '#4a3b30', plata: '#bfc4c9',
  movil: '#41503a', movilL: '#64784f', oro: '#e0b443', bolso: '#5a5e66',
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r) }
const rellena = (g, fill, w = 3) => { if (fill) { g.fillStyle = fill; g.fill() } g.lineWidth = w; g.strokeStyle = C.linea; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke() }
const elipse = (g, x, y, rx, ry, fill, w = 3) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); rellena(g, fill, w) }

// ---------- piezas ----------
function pierna(g, x, alza, lado) { // x: cadera; alza: lo que se levanta el pie; lado: true = de perfil (pie hacia +x)
  g.save(); g.translate(0, -alza)
  rr(g, x - 4.5, -16, 9, 8, 3); rellena(g, C.piel, 2.6)
  bota(g, x, lado)
  const bx = x - (lado ? 7.5 : 8.7), bw = lado ? 15 : 17.4
  rr(g, bx, -30, bw, 16, 4.5); rellena(g, C.short, 2.8)
  g.fillStyle = C.shortO; g.beginPath(); g.roundRect(bx, -18, bw, 4, [0, 0, 4, 4]); g.fill()
  // bolsillo cargo al costado (con su solapa)
  const px = lado ? x - 3 : x + (x < 0 ? -8.2 : 2.2); g.fillStyle = C.shortO; g.fillRect(px, -26, 6, 7); g.fillStyle = '#6a6c72'; g.fillRect(px, -26, 6, 1.6)
  rr(g, bx, -30, bw, 16, 4.5); g.lineWidth = 2.8; g.strokeStyle = C.linea; g.stroke()
  g.restore()
}
// pierna doblada de perfil (sentado con las rodillas arriba): muslo de la cadera a la rodilla, canilla de la rodilla a la bota
function piernaDoblada(g, hx, hy, kx, ky, px, alza) {
  const seg = (x0, y0, x1, y1, w, fill) => { // rectángulo redondeado de (x0,y0) a (x1,y1)
    g.save(); g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0)); const L = Math.hypot(x1 - x0, y1 - y0)
    rr(g, -w / 2, -w / 2, L + w, w, w / 2); rellena(g, fill, 2.7); g.restore(); return L
  }
  const ay = -10 - alza
  seg(kx, ky, px, ay, 9, C.piel) // canilla
  g.save(); g.translate(0, -alza); bota(g, px - 2, true); g.restore()
  const L = seg(hx, hy, kx, ky, 15, C.short) // muslo (short cargo)
  g.save(); g.translate(hx, hy); g.rotate(Math.atan2(ky - hy, kx - hx))
  g.fillStyle = C.shortO; g.fillRect(L * 0.35, -2, 7, 6); g.fillStyle = '#6a6c72'; g.fillRect(L * 0.35, -2, 7, 1.5) // bolsillo
  g.fillStyle = C.shortO; g.fillRect(L + 3, -7.5, 4, 15) // ruedo
  g.restore()
}
function bota(g, x, lado) { // bota de caña baja color tabaco, suela oscura y cordones claros
  if (lado) { rr(g, x - 6, -11, 18, 11, [4, 6, 3, 3]); rellena(g, C.pie, 2.8); g.fillStyle = C.suela; g.fillRect(x - 5, -3, 16.5, 2.4); g.fillStyle = C.cordon; g.fillRect(x + 2, -9, 4, 1.4); g.fillRect(x + 3, -6.5, 4, 1.4) }
  else { rr(g, x - 9, -11, 18, 11, [5, 5, 3, 3]); rellena(g, C.pie, 2.8); g.fillStyle = C.suela; g.fillRect(x - 8, -3, 16, 2.4); g.fillStyle = C.cordon; g.fillRect(x - 2.5, -9.5, 5, 1.4); g.fillRect(x - 2.5, -6.8, 5, 1.4) }
  g.lineWidth = 2.8; g.strokeStyle = C.linea; rr(g, lado ? x - 6 : x - 9, -11, 18, 11, lado ? [4, 6, 3, 3] : [5, 5, 3, 3]); g.stroke()
}
function movil(g) { // el teléfono (verde oscuro con dos cámaras doradas), visto por detrás
  rr(g, -7, -11, 14, 22, 2.8); rellena(g, C.movil, 2.6)
  g.fillStyle = C.movilL; g.fillRect(-5, -9, 10, 8)
  for (const [cx, cy] of [[1.8, -6.6], [1.8, -2.6]]) { g.beginPath(); g.arc(cx, cy, 2.1, 0, 7); g.fillStyle = C.oro; g.fill(); g.lineWidth = 1; g.strokeStyle = C.linea; g.stroke() }
}
function brazo(g, hx, hy, ang, sentido, azul, lejos, objeto, largo = 1) { // hombro (hx,hy); ang: 0 cuelga; sentido +1 / -1 gira hacia afuera o adelante; largo > 1: estirado (colgando)
  g.save(); g.translate(hx, hy); g.rotate(ang * sentido)
  const mano = 21.5 * largo
  rr(g, -5.6, -4, 11.2, mano - 0.5, 5.4); rellena(g, lejos ? C.negroL : C.negro, 2.8)
  g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(-3.4, -2, 2, 12)
  if (azul) { const cs = [C.cuenta2, C.cuenta1, C.plata, C.cuenta2, C.cuenta1]; cs.forEach((c, i) => { g.fillStyle = c; g.fillRect(-5.4 + i * 2.2, mano - 10, 2.2, 3.6) }) } // pulseras de cuentas
  elipse(g, 0, mano, 5.3, 5.3, C.piel, 2.6)
  if (objeto === 'movil') { g.save(); g.translate(0, 19); g.rotate(-ang * sentido); movil(g); elipse(g, -1, 3, 4.6, 4.2, C.piel, 2.2); g.restore() }
  g.restore()
}

function torso(g, vista, p) {
  const lado = vista === 'der' || vista === 'izq'
  g.save()
  if (lado) {
    g.beginPath(); g.moveTo(-15, -52); g.quadraticCurveTo(-19, -42, -17, -26); g.lineTo(17, -26); g.quadraticCurveTo(21, -42, 15, -52); g.quadraticCurveTo(0, -58, -15, -52); g.closePath()
    rellena(g, C.negro, 3)
    g.beginPath(); g.moveTo(-14, -54); g.lineTo(-7, -54); g.lineTo(15, -30); g.lineTo(8, -28); g.closePath(); rellena(g, C.correa, 2.2)
    rr(g, 6, -36, 15, 12, 4); rellena(g, C.bolso, 2.4); g.fillStyle = C.correaL; g.fillRect(8, -33, 11, 1.6)
  } else {
    g.beginPath(); g.moveTo(-23, -53); g.quadraticCurveTo(-30, -40, -27, -26); g.lineTo(27, -26); g.quadraticCurveTo(30, -40, 23, -53); g.quadraticCurveTo(0, -60, -23, -53); g.closePath()
    rellena(g, C.negro, 3)
    g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.moveTo(-20, -52); g.quadraticCurveTo(0, -57, 20, -52); g.lineTo(18, -48); g.quadraticCurveTo(0, -53, -18, -48); g.fill()
    const d = vista === 'arriba' ? -1 : 1 // la correa cruza en sentido contrario por la espalda
    g.beginPath(); g.moveTo(d * -21, -54); g.lineTo(d * -12, -55); g.lineTo(d * 24, -31); g.lineTo(d * 15, -28); g.closePath(); rellena(g, C.correa, 2.4)
    g.strokeStyle = C.correaL; g.lineWidth = 1.2; g.beginPath(); g.moveTo(d * -16, -53); g.lineTo(d * 18, -31); g.stroke()
    if (vista !== 'arriba') { rr(g, 2, -43, 7, 6, 1.6); rellena(g, '#9aa1a8', 1.8) }
  }
  g.restore()
}

let MIRA = [0, 0] // hacia dónde miran las pupilas (-1..1), lo fija dibuja()
function ojos(g, tipo, x, y, lado) { // un ojo dentro de la lente
  g.save(); g.translate(x, y)
  if (tipo === 'enojado') { // ceja inclinada hacia el centro + pupila
    const c = x < 0 ? 1 : -1; g.strokeStyle = C.linea; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-4.8 * c, -7.4); g.lineTo(4.4 * c, -4.4); g.stroke()
    elipse(g, MIRA[0] * 1.4, 0.8 + MIRA[1], 3.6, 3.6, '#2a160f', 0); g.restore(); return
  }
  if (tipo === 'mareado') { g.strokeStyle = C.linea; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-3.6, -3.6); g.lineTo(3.6, 3.6); g.moveTo(3.6, -3.6); g.lineTo(-3.6, 3.6); g.stroke(); g.restore(); return }
  if (tipo === 'abiertos' || !tipo) g.translate(MIRA[0] * 1.9, MIRA[1] * 1.6)
  if (tipo === 'cerrados' || tipo === 'dormido') { g.beginPath(); g.moveTo(-4.4, -0.8); g.quadraticCurveTo(0, tipo === 'dormido' ? 2.6 : 2.2, 4.4, -0.8); g.lineWidth = 2.3; g.strokeStyle = C.linea; g.stroke() }
  else if (tipo === 'feliz') { g.beginPath(); g.moveTo(-4.4, 1.6); g.quadraticCurveTo(0, -3.6, 4.4, 1.6); g.lineWidth = 2.4; g.strokeStyle = C.linea; g.stroke() }
  else if (tipo === 'asombro') { elipse(g, 0, 0, 5.6, 5.6, '#fff', 1.8); elipse(g, 0, 0, 2, 2, C.linea, 0) }
  else { elipse(g, 0, 0.4, 5, 5.5, '#2a160f', 0); g.fillStyle = '#fff'; g.beginPath(); g.arc(-1.6, -1.6, 2, 0, 7); g.fill(); g.beginPath(); g.arc(2, 2.2, 0.9, 0, 7); g.fill() }
  g.restore()
}
function boca(g, tipo, x, y) {
  g.save(); g.translate(x, y); g.strokeStyle = C.linea; g.lineWidth = 2; g.lineCap = 'round'
  if (tipo === 'sonrisa') { g.beginPath(); g.moveTo(-4, -1); g.quadraticCurveTo(0, 3.6, 4, -1); g.stroke() }
  else if (tipo === 'abierta') { elipse(g, 0, 0.5, 3.6, 3, '#6b1f26', 1.8) }
  else if (tipo === 'o') { elipse(g, 0, 0.5, 2.4, 2.8, '#6b1f26', 1.7) }
  g.restore()
}
function audifono(g, x, y, w, h) { rr(g, x, y, w, h, 4); rellena(g, C.cup, 2.6); g.fillStyle = C.cupO; g.fillRect(x + (w > 10 ? 2 : 1.5), y + 3, w > 10 ? w - 4 : w - 3, 3); g.strokeStyle = C.linea; g.lineWidth = 2.6; rr(g, x, y, w, h, 4); g.stroke() }

function gorro(g, ancho, bajo, lado) { // cúpula + puño de lana con rayas y etiqueta
  g.beginPath(); g.moveTo(-ancho, bajo + 2); g.bezierCurveTo(-ancho - 2, -66, ancho + 2, -66, ancho, bajo + 2); g.closePath(); rellena(g, C.gorro, 3)
  g.save(); g.clip()
  g.strokeStyle = C.gorroO; g.lineWidth = 1.6
  for (let i = -ancho + 5; i < ancho; i += 6.5) { g.beginPath(); g.moveTo(i * 0.96, bajo - 11); g.quadraticCurveTo(i * 0.7, -52, i * 0.28, -66); g.stroke() }
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(-ancho * 0.35, -52, 13, 5, -0.4, 0, 7); g.fill()
  g.restore()
  rr(g, -ancho - 1.5, bajo - 14, ancho * 2 + 3, 15, 5.5); rellena(g, C.gorro, 3)
  g.save(); g.clip(); g.strokeStyle = C.gorroO; g.lineWidth = 1.7
  for (let i = -ancho + 2; i < ancho + 2; i += 4.6) { g.beginPath(); g.moveTo(i, bajo - 13); g.lineTo(i, bajo) ; g.stroke() }
  g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(-ancho - 2, bajo - 13.5, ancho * 2 + 4, 3)
  g.restore()
  rr(g, -ancho - 1.5, bajo - 14, ancho * 2 + 3, 15, 5.5); g.lineWidth = 3; g.strokeStyle = C.linea; g.stroke()
  const tx = lado ? -7 : -10; g.fillStyle = C.negro; g.fillRect(tx, bajo - 12, 7.5, 9); g.fillStyle = '#fff'; g.fillRect(tx + 2, bajo - 10.5, 3.5, 3); g.fillRect(tx + 2.7, bajo - 7.5, 2.1, 1.6)
}

function cabeza(g, vista, p) {
  const lado = vista === 'der' || vista === 'izq'
  if (vista === 'abajo') {
    rr(g, -33, -46, 66, 49, [14, 14, 22, 22]); rellena(g, C.piel, 3)
    g.fillStyle = C.pielO; g.beginPath(); g.roundRect(-30, -4, 60, 5, [0, 0, 18, 18]); g.fill()
    audifono(g, -43, -30, 11, 27); audifono(g, 32, -30, 11, 27)
    g.fillStyle = C.pelo; for (let i = -24; i <= 20; i += 8) { g.beginPath(); g.moveTo(i, -29); g.lineTo(i + 8, -29); g.lineTo(i + 4 + (i % 16 ? 1 : -1), -22); g.closePath(); g.fill() }
    gorro(g, 35, -27, false)
    // lentes
    for (const s of [-1, 1]) { rr(g, s < 0 ? -30 : 4, -27, 26, 19, 4.5); rellena(g, 'rgba(255,255,255,.14)', 3.8) }
    g.strokeStyle = C.linea; g.lineWidth = 3.4; g.beginPath(); g.moveTo(-4, -20); g.lineTo(4, -20); g.stroke()
    g.beginPath(); g.moveTo(-30, -22); g.lineTo(-33, -22); g.moveTo(30, -22); g.lineTo(33, -22); g.stroke()
    const ol = p.ojos === 'guiño' ? 'abiertos' : p.ojos, orr = p.ojos === 'guiño' ? 'cerrados' : p.ojos
    ojos(g, ol, -17, -17.5); ojos(g, orr, 17, -17.5)
    elipse(g, -23, -6.5, 6, 3.4, C.rubor, 0); elipse(g, 23, -6.5, 6, 3.4, C.rubor, 0)
    boca(g, p.boca, 0, -4)
  } else if (vista === 'arriba') {
    rr(g, -33, -46, 66, 49, [14, 14, 22, 22]); rellena(g, C.piel, 3)
    audifono(g, -43, -30, 11, 27); audifono(g, 32, -30, 11, 27)
    g.fillStyle = C.pelo; g.beginPath(); g.roundRect(-31, -26, 62, 22, [0, 0, 20, 20]); g.fill(); g.lineWidth = 3; g.strokeStyle = C.linea; g.stroke()
    gorro(g, 35, -22, false)
  } else { // perfil hacia +x
    audifono(g, -30, -38, 8, 16) // cuña del lado lejano asomando
    rr(g, -27, -46, 59, 49, [14, 14, 22, 22]); rellena(g, C.piel, 3)
    g.fillStyle = C.pielO; g.beginPath(); g.roundRect(-24, -4, 54, 5, [0, 0, 18, 18]); g.fill()
    g.fillStyle = C.pelo; g.beginPath(); g.roundRect(-26, -30, 17, 22, [0, 0, 8, 12]); g.fill()
    elipse(g, 33, -12, 3.6, 3.6, C.piel, 2.6) // nariz
    gorro(g, 31, -27, true)
    rr(g, 9, -27, 24, 19, 4.5); rellena(g, 'rgba(255,255,255,.14)', 3.8)
    g.strokeStyle = C.linea; g.lineWidth = 2.8; g.beginPath(); g.moveTo(10, -18); g.lineTo(-9, -18); g.stroke()
    ojos(g, p.ojos === 'guiño' ? 'cerrados' : p.ojos, 22.5, -17.5)
    elipse(g, 15, -6.5, 5.6, 3.2, C.rubor, 0)
    boca(g, p.boca, 24, -4)
    audifono(g, -15, -30, 16, 28)
  }
}

// ---------- figura completa ----------
export function dibuja(g, p = {}) {
  const o = { vista: 'abajo', fase: 0, anda: 0, bob: 0, ojos: 'abiertos', boca: 'ninguna', brazoI: 0, brazoD: 0, agacha: 0, alto: 0, aire: 0, sentado: 0, cab: 0, cabX: 0, incl: 0, cuelga: 0, sombra: 1, objeto: null, golpe: 0, colgado: 0, patea: 0, ...p }
  const lado = o.vista === 'der' || o.vista === 'izq', flip = o.vista === 'izq'
  MIRA = o.mira ? [flip ? -o.mira[0] : o.mira[0], o.mira[1]] : [0, 0]
  g.save(); g.setTransform(g.canvas.width / CW, 0, 0, g.canvas.height / CH, 0, 0)
  g.clearRect(0, 0, CW, CH)
  // sombra (queda en el suelo aunque salte)
  if (o.sombra) { const k = 1 - Math.min(0.5, o.alto / 120); g.fillStyle = `rgba(20,14,10,${0.26 * k})`; g.beginPath(); g.ellipse(CW / 2, SUELO + 1, 30 * k, 5.2 * k, 0, 0, 7); g.fill() }
  // sentado en un borde (colgado): todo sube 10 unidades para que las piernas quepan colgando bajo el asiento
  g.translate(CW / 2, SUELO - o.alto - (o.colgado ? 10 : 0))
  if (flip) g.scale(-1, 1)
  // aplastar / estirar apoyado en los pies
  const sq = o.agacha, st = o.aire
  g.scale(1 + sq * 0.1 - st * 0.05, 1 - sq * 0.16 + st * 0.06)
  if (o.incl) { g.translate(0, -118 * (o.cuelga ? 1 : 0)); g.rotate(o.incl); g.translate(0, 118 * (o.cuelga ? 1 : 0)) }

  const s = Math.sin(o.fase), c = Math.cos(o.fase), a = o.anda
  const rebote = a ? Math.abs(s) * 2.6 : 0, resp = o.bob, y0 = -rebote - resp * 1.2
  const sd = o.sentado // 0..1: se sienta (baja el cuerpo, estira las piernas)

  // piernas
  const rod = sd && o.rodillas && lado // sentado de perfil con las rodillas arriba: las piernas se dibujan entre el torso y el brazo cercano
  const piernasRodillas = () => {
    g.save(); g.translate(0, -20 - y0 * 0.6)
    const p = Math.sin(o.patea), alza = Math.pow(Math.max(0, p), 6) * 5 // de vez en cuando levanta la punta del pie
    piernaDoblada(g, -8, -9, 15, -29, 20, 0) // lejana
    piernaDoblada(g, -3, -8, 22, -28, 28, alza) // cercana: la rodilla asoma delante del cuerpo
    g.restore()
  }
  if (rod) { /* van más abajo */ }
  else if (sd && o.colgado) { // sentado en el borde de una ventana: piernas colgando que patalean por turnos
    // muslos hacia adelante (se ven cortos, de frente) y las piernas más separadas que de pie
    g.save(); g.translate(0, 13); g.scale(1, 0.78)
    pierna(g, -12, Math.max(0, Math.sin(o.patea)) * 7, false); pierna(g, 12, Math.max(0, -Math.sin(o.patea)) * 7, false)
    g.restore()
  } else if (sd) {
    g.save(); g.translate(0, 0)
    for (const sg of [-1, 1]) { g.save(); g.translate(sg * 15, -6); rr(g, -8.5, -12, 17, 14, 5); rellena(g, C.short, 2.8); elipse(g, sg * 1.5, 7.5, 9, 6, C.pie, 2.8); g.restore() }
    g.restore()
  } else if (lado) {
    const sx = a * s * 11, alzaA = a * Math.max(0, c) * 5 + o.aire * 9, alzaB = a * Math.max(0, -c) * 5 + o.aire * 9
    pierna(g, -sx - 2, alzaB + (a ? 0 : 0), true) // pierna lejana, más oscura se simula con orden
    g.save(); g.globalAlpha = 1
    pierna(g, sx + 2, alzaA, true); g.restore()
  } else {
    const l = a * Math.max(0, s) * 8 + o.aire * 8, r = a * Math.max(0, -s) * 8 + o.aire * 8
    const sp = o.cuelga ? 5 : 0
    pierna(g, -9 - sp, l, false); pierna(g, 9 + sp, r + o.golpe * 3.5, false)
  }

  g.save(); g.translate(0, sd ? -4 + 0 : 0)
  g.translate(0, rod ? 24 : sd ? sd * 17 : 0) // con las rodillas arriba el cuerpo baja hasta el asiento (en total 20)
  g.save(); g.translate(0, y0 * 0.6)
  // brazos lejanos / torso / brazos cercanos
  const sh = -50, tarde = []
  const B = (hx, ang, sent, azul, lejos, obj, largo) => { if (ang > 1.7 || obj) tarde.push([hx, ang, sent, azul, lejos, obj, largo]); else brazo(g, hx, sh, ang, sent, azul, lejos, obj, largo) }
  if (lado) {
    const sw = a * s * 0.8
    B(0, -sw * 0.9 - o.brazoI, 1, false, true)
    torso(g, o.vista, o); if (rod) piernasRodillas()
    B(0, sw + o.brazoD, -1, true, false)
  } else {
    const sw = a * s * 0.55, d = o.vista === 'arriba' ? -1 : 1
    torso(g, o.vista, o)
    B(-27 * d, 0.12 + sw + o.brazoI, 1, d > 0, false, null, o.estiraI)
    B(27 * d, 0.12 - sw + o.brazoD, -1, false, false, o.objeto, o.estiraD)
  }
  g.restore()
  // cabeza
  g.save(); g.translate(o.cabX, -56 + y0 + (sd ? sd * 3 : 0)); g.rotate(o.cab); cabeza(g, o.vista, o); g.restore()
  for (const [hx, ang, sent, azul, lejos, obj, largo] of tarde) brazo(g, hx, sh + y0 * 0.6, ang, sent, azul, lejos, obj, largo)
  g.restore()
  g.restore()
}

// ---------- hecho bola (al lanzarlo): gorro arriba, cuerpo negro enrollado, rayas de giro ----------
export function bola(g, ang = 0, ax = 1, ay = 1) {
  g.save(); g.setTransform(g.canvas.width / CW, 0, 0, g.canvas.height / CH, 0, 0); g.clearRect(0, 0, CW, CH)
  const cx = CW / 2, cy = SUELO - 31, R = 29
  g.translate(cx, cy + (1 - ay) * R); g.scale(ax, ay); g.rotate(ang)
  g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = C.negro; g.fill()
  g.save(); g.clip()
  g.fillStyle = C.gorro; g.fillRect(-R, -R, R * 2, R * 0.95) // gorro
  g.strokeStyle = C.gorroO; g.lineWidth = 1.6; for (let i = -R; i < R; i += 6) { g.beginPath(); g.moveTo(i, -R); g.lineTo(i * 0.9, -R * 0.05); g.stroke() }
  g.fillStyle = C.gorroL; g.fillRect(-R, -R * 0.12, R * 2, 3.2)
  g.fillStyle = C.negro; g.fillRect(-4, -R * 0.7, 7.5, 9); g.fillStyle = '#fff'; g.fillRect(-2, -R * 0.62, 3.5, 3) // parche
  g.fillStyle = C.cup; g.beginPath(); g.roundRect(R - 9, -8, 10, 18, 4); g.fill() // audífono asomando
  g.fillStyle = C.correa; g.save(); g.rotate(0.6); g.fillRect(-R, 6, R * 2, 5); g.restore() // correa del bolso
  g.fillStyle = C.pie; g.beginPath(); g.ellipse(-8, R - 3, 9, 6, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(9, R - 4, 8, 6, 0, 0, 7); g.fill() // botas
  g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 2.4 // rayas de giro
  for (const a of [0.3, 2.4, 4.4]) { g.beginPath(); g.arc(0, 0, R * 0.62, a, a + 1.1); g.stroke() }
  g.restore()
  g.beginPath(); g.arc(0, 0, R, 0, 7); g.lineWidth = 3; g.strokeStyle = C.linea; g.stroke()
  g.restore()
}

// ---------- adornos ----------
export function estrellas(g, t) { // halo de estrellitas girando sobre la cabeza (mareado)
  g.save(); g.setTransform(g.canvas.width / CW, 0, 0, g.canvas.height / CH, 0, 0)
  for (let i = 0; i < 4; i++) {
    const a = t / 380 + (i * Math.PI) / 2, x = 60 + Math.cos(a) * 30, y = 34 + Math.sin(a) * 7, sz = 4.6 + Math.sin(a) * 1.2
    g.save(); g.translate(x, y); g.rotate(t / 300 + i)
    g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? sz * 0.45 : sz, b = (k * Math.PI) / 5 - Math.PI / 2; g.lineTo(Math.cos(b) * r, Math.sin(b) * r) } g.closePath()
    g.fillStyle = '#ffd75e'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = C.linea; g.stroke(); g.restore()
  }
  g.restore()
}
// caja de cartón donde ORI espera al cargar la página: se sacude y por el agujero para agarrarla asoman sus ojos
// sacude = giro (rad) sobre la base, salto = px hacia arriba, tapa 0..1 = las solapas se abren, soloBase = la mitad de abajo (al salir ORI)
export function caja(g, t, { sacude = 0, salto = 0, tapa = 0, soloBase = false, alfa = 1, limpia = true } = {}) {
  g.save(); g.setTransform(g.canvas.width / CW, 0, 0, g.canvas.height / CH, 0, 0)
  if (limpia) g.clearRect(0, 0, CW, CH)
  g.globalAlpha = alfa
  const W = 80, H = 60, x0 = (CW - W) / 2, yb = SUELO + 1 - salto, L = '#2a160f', CARTON = '#c48a4f', SOMBRA = '#a8683f', CLARO = '#e0b07a', CINTA = '#e9d9c4'
  g.translate(CW / 2, yb); g.rotate(sacude); g.translate(-CW / 2, -yb)
  const alto = soloBase ? H * 0.5 : H, y0 = yb - alto
  g.fillStyle = CARTON; g.fillRect(x0, y0, W, alto)
  g.fillStyle = SOMBRA; g.fillRect(x0 + W - 9, y0, 9, alto); g.fillRect(x0, yb - 4, W, 4) // lado en sombra y base
  if (!soloBase) {
    g.fillStyle = CINTA; g.fillRect(CW / 2 - 6, y0, 12, 20); g.fillStyle = '#bfc4c9'; g.fillRect(CW / 2 - 6, y0 + 18, 12, 2) // cinta que baja por el frente
    // agujero para agarrarla, con los ojos de ORI mirando de un lado a otro (y parpadeando)
    const ax = CW / 2 - 17, ay = y0 + 25
    g.fillStyle = L; g.beginPath(); g.roundRect(ax, ay, 34, 10, 5); g.fill()
    if (t % 3200 > 140) { const ex = Math.sin(t / 650) * 6; g.fillStyle = '#ffffff'; g.fillRect(CW / 2 - 7 + ex, ay + 3.5, 3.5, 3.5); g.fillRect(CW / 2 + 3 + ex, ay + 3.5, 3.5, 3.5) }
    // flechitas de «este lado arriba» y una etiqueta
    g.strokeStyle = '#6e4426'; g.lineWidth = 1.8
    for (const fx of [x0 + 10, x0 + 18]) { g.beginPath(); g.moveTo(fx, yb - 10); g.lineTo(fx, yb - 20); g.moveTo(fx - 3, yb - 17); g.lineTo(fx, yb - 20); g.lineTo(fx + 3, yb - 17); g.stroke() }
    g.fillStyle = '#ffffff'; g.fillRect(x0 + W - 32, yb - 19, 17, 11); g.fillStyle = '#9aa1a8'; g.fillRect(x0 + W - 29, yb - 16, 11, 1.6); g.fillRect(x0 + W - 29, yb - 12.5, 8, 1.6)
  }
  g.strokeStyle = L; g.lineWidth = 2.6; g.strokeRect(x0, y0, W, alto)
  if (!soloBase) { // solapas de arriba: cerradas con cinta; al abrir giran hacia afuera
    const ang = tapa * 2.3, ancho = W / 2 + 1
    for (const lado of [-1, 1]) {
      g.save(); g.translate(lado < 0 ? x0 : x0 + W, y0); g.rotate(lado * ang)
      const x = lado < 0 ? 0 : -ancho
      g.fillStyle = CLARO; g.fillRect(x, -7, ancho, 7); g.strokeStyle = L; g.lineWidth = 2.2; g.strokeRect(x, -7, ancho, 7)
      if (tapa < 0.05) { g.fillStyle = CINTA; g.fillRect(lado < 0 ? ancho - 6 : x, -7, 6, 7) } // la cinta las une en el centro
      g.restore()
    }
  }
  g.restore()
}

// efecto de velocidad alrededor de la bola: 1 = remolino blanco, 2 = remolino doble con chispas doradas, 3 = aro de fuego que parpadea
// (vx, vy) = hacia dónde vuela: si se da, deja estelas detrás en vez de girar en el sitio
export function velocidad(g, t, nivel, vx = 0, vy = 0) {
  if (!nivel) return
  g.save(); g.setTransform(g.canvas.width / CW, 0, 0, g.canvas.height / CH, 0, 0)
  const cx = CW / 2, cy = SUELO - 31, R = 29, v = Math.hypot(vx, vy)
  g.lineCap = 'round'
  if (v > 0.3) { // en vuelo: rayas detrás, más largas y de más colores según el nivel
    const ux = -vx / v, uy = -vy / v, px = -uy, py = ux, n = 2 + nivel * 2
    const cols = nivel === 3 ? ['#ffd75e', '#e8454f', '#ffffff', '#c91f2b'] : nivel === 2 ? ['#ffffff', '#ffd75e'] : ['#ffffff']
    for (let i = 0; i < n; i++) {
      const o = ((i / (n - 1)) * 2 - 1) * R * 0.85, largo = 14 + nivel * 9 + Math.sin(t / 40 + i * 2) * 5, a = R * Math.sqrt(1 - (o / R) ** 2) * 0.9
      g.strokeStyle = cols[i % cols.length]; g.lineWidth = nivel === 3 ? 3.4 : 2.6
      g.beginPath(); g.moveTo(cx + px * o + ux * a, cy + py * o + uy * a); g.lineTo(cx + px * o + ux * (a + largo), cy + py * o + uy * (a + largo)); g.stroke()
    }
  } else { // girando en la mano: arcos que dan vueltas, cada nivel más rápido y con más capas
    const capas = nivel === 3 ? [[R + 5, '#e8454f', 3.6], [R + 10, '#ffd75e', 3], [R + 2, '#ffffff', 2.2]] : nivel === 2 ? [[R + 5, '#ffffff', 3], [R + 10, '#ffd75e', 2.4]] : [[R + 6, '#ffffff', 2.6]]
    capas.forEach(([r, col, w], k) => {
      const a0 = t / (90 - nivel * 22) * (k % 2 ? -1 : 1) + k
      g.strokeStyle = col; g.lineWidth = w
      for (let j = 0; j < 2 + nivel; j++) { const a = a0 + (j * Math.PI * 2) / (2 + nivel); g.beginPath(); g.arc(cx, cy, r, a, a + 0.9 + nivel * 0.15); g.stroke() }
    })
  }
  if (nivel === 3 || (nivel === 2 && Math.floor(t / 90) % 2)) { // chispas
    for (let i = 0; i < nivel * 2; i++) {
      const a = t / 70 + i * 2.4 + Math.sin(i * 7.1) * 3, d = R + 8 + ((t / 6 + i * 13) % 14)
      g.fillStyle = i % 2 ? '#ffd75e' : nivel === 3 ? '#e8454f' : '#ffffff'
      g.fillRect(cx + Math.cos(a) * d - 1.6, cy + Math.sin(a) * d - 1.6, 3.2, 3.2)
    }
  }
  g.restore()
}
export function notas(g, t) { // notas musicales que suben y se desvanecen
  g.save(); g.setTransform(g.canvas.width / CW, 0, 0, g.canvas.height / CH, 0, 0)
  const cols = ['#c91f2b', '#ffffff', '#3b2b2f', '#c91f2b']
  for (let i = 0; i < 4; i++) {
    const u = ((t / 1800 + i / 4) % 1), x = [14, 98, 104, 10][i] + Math.sin(u * 6 + i) * 4, y = 96 - u * 70
    g.globalAlpha = Math.sin(Math.PI * u) ; g.fillStyle = cols[i]; g.strokeStyle = C.linea; g.lineWidth = 1.4
    g.beginPath(); g.ellipse(x, y, 3.6, 2.8, -0.4, 0, 7); g.fill(); g.stroke()
    g.lineWidth = 2; g.beginPath(); g.moveTo(x + 3, y - 1); g.lineTo(x + 3, y - 12); g.lineTo(x + 9, y - 9); g.stroke()
  }
  g.restore()
}
export function zzz(g, t) {
  g.save(); g.setTransform(g.canvas.width / CW, 0, 0, g.canvas.height / CH, 0, 0)
  for (let i = 0; i < 3; i++) {
    const u = ((t / 2400 + i / 3) % 1), x = 84 + u * 18 + i * 2, y = 54 - u * 34, sz = 8 + u * 8
    g.globalAlpha = Math.sin(Math.PI * u); g.fillStyle = '#fff'; g.strokeStyle = C.linea; g.lineWidth = 2.4; g.font = `800 ${sz}px Pixelify, monospace`; g.textAlign = 'center'
    g.strokeText('Z', x, y); g.fillText('Z', x, y)
  }
  g.restore()
}
export function cursor(g, x = 60, y = 14) {
  g.save(); g.setTransform(g.canvas.width / CW, 0, 0, g.canvas.height / CH, 0, 0); g.translate(x, y)
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 17); g.lineTo(4.4, 13); g.lineTo(7.6, 20); g.lineTo(10.6, 18.6); g.lineTo(7.4, 11.8); g.lineTo(13, 11.6); g.closePath()
  g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = C.linea; g.lineJoin = 'round'; g.stroke(); g.restore()
}

// ---------- conversión a pixel art: cuadrícula de 80 × 120 (1 píxel = 1,5 unidades), paleta fija, sin suavizado ----------
export const PIX = 1.5, GW = CW / PIX, GH = CH / PIX, SS = 4
const PAL = ['#24121a', '#c91f2b', '#8f1424', '#e8454f', '#cf9162', '#a8683f', '#e0a97c', '#f0928f', '#1d1d22', '#34353d', '#3b4249', '#59626a', '#585a60', '#3f4045', '#c5c0b2', '#8f8a7c', '#2a1a15', '#c07a45', '#3f63a8', '#ffffff', '#e9d9c4', '#6b1f26', '#9aa1a8', '#2a160f', '#c48a4f', '#6e4426', '#e0b07a', '#7a2a22', '#4a3b30', '#bfc4c9', '#41503a', '#64784f', '#e0b443', '#5a5e66', '#6a6c72', '#ffd75e'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))
const cacheColor = new Map(), cnt = new Float32Array(PAL.length)
const colorIdx = (r, g, b) => { const k = (r >> 2) << 12 | (g >> 2) << 6 | (b >> 2); let i = cacheColor.get(k); if (i === undefined) { let m = 1e9; i = 0; PAL.forEach((p, j) => { const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; if (d < m) { m = d; i = j } }); cacheColor.set(k, i) } return i }
// grande: lienzo de (GW·SS) × (GH·SS) ya dibujado; salida: ImageData GW × GH. El contorno pesa más para que las líneas finas no se pierdan.
export function cuantiza(grande, salida) {
  const d = grande.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, GW * SS, GH * SS).data, o = salida.data, W = GW * SS
  for (let py = 0; py < GH; py++) for (let px = 0; px < GW; px++) {
    cnt.fill(0); let n = 0
    for (let y = 0; y < SS; y++) for (let x = 0; x < SS; x++) { const i = ((py * SS + y) * W + px * SS + x) * 4; if (d[i + 3] < 128) continue; n++; const c = colorIdx(d[i], d[i + 1], d[i + 2]); cnt[c] += c === 0 ? 2.2 : 1 }
    const p = (py * GW + px) * 4
    if (n < SS * SS / 2) { o[p + 3] = 0; continue }
    let k = 0; for (let j = 1; j < PAL.length; j++) if (cnt[j] > cnt[k]) k = j
    o[p] = PAL[k][0]; o[p + 1] = PAL[k][1]; o[p + 2] = PAL[k][2]; o[p + 3] = 255
  }
}
