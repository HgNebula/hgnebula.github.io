// Fondo autónomo tipo «video»: el personaje corre solo por un mundo infinito de plataformas con paralaje; salta, recoge anillos
// y aplasta enemigos sin que nadie lo toque. El scroll de la página NO influye en nada de aquí: solo muestra el contenido encima.
// El arte (personaje, terreno, anillos, enemigo) lo pone un módulo aparte (aquí: arte-original.js, dibujado por código).
import '@fontsource-variable/pixelify-sans'
import { cargarArte } from './arte-original.js'

// ---------- utilidades ----------
const mezcla = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const suave = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
const acota = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
function semilla(n) { return () => { n |= 0; n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const hash = (n) => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map((f) => f.map((v) => (v + 0.5) / 16))
const DIA_ARRIBA = [24, 120, 245], DIA_ABAJO = [140, 212, 255], NOCHE_ARRIBA = [8, 8, 46], NOCHE_ABAJO = [46, 30, 118], HAZE = [150, 205, 250]
const PASTO_LUZ = [150, 240, 80], PASTO = [72, 196, 44], PASTO_SOMBRA = [30, 128, 40]
const TIERRA_A = [226, 130, 40], TIERRA_B = [152, 72, 22], TIERRA_SOMBRA = [90, 38, 12], TIERRA_FONDO = [62, 24, 8]

class Lienzo {
  constructor(w, h) { this.w = w; this.h = h; this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.x = this.c.getContext('2d'); this.img = this.x.createImageData(w, h); this.d = this.img.data }
  px(x, y, c, a = 255) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a }
  sello(x, y, s, c) { const m = s >> 1, x0 = Math.round(x) - m, y0 = Math.round(y) - m; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) this.px(x0 + i, y0 + j, c) }
  volcar() { this.x.putImageData(this.img, 0, 0); return this.c }
}

// ---------- paisaje lejano (periódico: se repite sin costuras) ----------
function colinaP(L, altura, haze, celda = 8) {
  for (let x = 0; x < L.w; x++) {
    const top = Math.round(altura(x)), grosor = 4 + (hash(x >> 1) < 0.4 ? 1 : 0)
    for (let y = top; y < L.h; y++) {
      const d = y - top
      let c
      if (d === 0) c = PASTO_LUZ
      else if (d < grosor - 1) c = PASTO
      else if (d === grosor - 1) c = PASTO_SOMBRA
      else if (d < grosor + 2) c = TIERRA_SOMBRA
      else {
        const chk = (Math.floor(x / celda) + Math.floor(y / celda)) & 1
        c = chk ? TIERRA_A : TIERRA_B
        const prof = suave((d - grosor) / (L.h * 0.4))
        if (prof * 0.9 > BAYER[y & 3][x & 3]) c = chk ? TIERRA_B : TIERRA_SOMBRA
        if (prof > 0.85 && prof * 0.6 > BAYER[(y + 1) & 3][x & 3]) c = TIERRA_FONDO
      }
      L.px(x, y, mezcla(c, HAZE, haze))
    }
  }
}
function montanasP(L, base, amp, colores, haze, fase, k1, k2) {
  const ys = []
  for (let x = 0; x < L.w; x++) ys.push(Math.round(base - amp * (1 - Math.abs(Math.sin((k1 * Math.PI * x) / L.w + fase))) - amp * 0.25 * Math.sin((k2 * 2 * Math.PI * x) / L.w + fase * 2)))
  for (let x = 0; x < L.w; x++) {
    const y = ys[x], pendiente = ys[(x + 2) % L.w] - ys[(x - 2 + L.w) % L.w]
    for (let j = y; j < L.h; j++) L.px(x, j, mezcla(j < y + 2 ? colores[2] : pendiente > 0 ? colores[1] : colores[0], HAZE, haze))
  }
}
function nube(L, cx, cy, e) {
  const claro = [255, 255, 255], medio = [205, 230, 255], sombra = [168, 205, 245]
  const circ = [[0, 0, 7], [-9, 3, 6], [9, 3, 6], [-16, 5, 4], [16, 5, 4], [3, -5, 5]].map(([a, b, r]) => [cx + a * e, cy + b * e, r * e])
  for (let y = Math.floor(cy - 12 * e); y < cy + 9 * e; y++) for (let x = Math.floor(cx - 21 * e); x < cx + 21 * e; x++) {
    if (circ.some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 <= r * r)) L.px(x, y, y > cy + 3 * e ? sombra : y > cy - 1 * e ? medio : claro)
  }
}
function palmera(L, x, y, alto, rnd, haze) {
  const t = (c) => mezcla(c, HAZE, haze), curva = (rnd() - 0.5) * alto * 0.4, tx = (i) => x + curva * (i / alto) ** 2
  for (let i = 0; i < alto; i++) {
    const cx = Math.round(tx(i)), cy = Math.round(y - i), a = (i >> 1) & 1
    L.px(cx - 1, cy, t(a ? [166, 104, 50] : [122, 74, 34])); L.px(cx, cy, t(a ? [138, 84, 38] : [104, 62, 28])); L.px(cx + 1, cy, t([82, 48, 22]))
  }
  const cx = tx(alto), cy = y - alto
  for (const g of [-172, -142, -112, -82, -52, -22, 6]) {
    const a = ((g + (rnd() - 0.5) * 14) * Math.PI) / 180, largo = alto * (0.42 + rnd() * 0.12)
    for (let s = 0; s < largo; s++) {
      const px = cx + Math.cos(a) * s, py = cy + Math.sin(a) * s * 0.75 + (s * s) / (largo * 1.9)
      L.sello(px, py, s < largo * 0.55 ? 3 : 2, t([52, 150, 48])); L.px(px, py - 1, t([118, 222, 84])); L.px(px, py + 2, t([26, 100, 42]))
    }
  }
}

// ---------- estado ----------
const P = 3, VELOCIDAD = 150, G = 620, SALTO_V = 215, CICLO = 100 // segundos de un día completo
const cv = document.getElementById('mundo'), ctx = cv.getContext('2d')
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
let arte, VW, VH, PER, capas, cielo
let cam = 0, t = 0, ultimo = performance.now(), pausado = false
let segs = [], finX = 0, nivel = 0, nSeg = 0, rndMundo = semilla(3)
let anillos = [], enemigos = [], particulas = [], contador = 0, muertos = 0
const h = { estado: 'corre', jy: 0, vy: 0, enSuelo: true, giro: 0, yPie: 0, t: 0 }
const tel = { fps: 0, cam: 0, estado: '', anillos: 0, muertos: 0, noche: 0 }
window.__fondo = tel

const SX = () => Math.floor(VW * 0.3)

function suelo(x) {
  for (const s of segs) if (x >= s.x0 && x < s.x0 + 256) return VH - arte.altoBloque + (s.perfil[Math.floor(x - s.x0)] ?? 192)
  return VH * 0.8
}

function generarHasta(x) {
  while (finX < x) {
    const sig = arte.siguiente(nivel, rndMundo, nSeg)
    const b = arte.bloques[sig.id], x0 = finX
    segs.push({ id: sig.id, x0, img: b.img, perfil: b.perfil })
    nivel = sig.nivel; finX += arte.anchoBloque; nSeg++
    if (nSeg > 1) {
      if (rndMundo() < 0.85) { // grupo de anillos: línea baja o arco
        const arco = rndMundo() < 0.5, a = x0 + 30 + rndMundo() * 90, n = arco ? 8 : 6
        for (let k = 0; k < n; k++) anillos.push({ x: a + k * (arco ? 14 : 16), h: arco ? 18 + Math.round(Math.sin((k / (n - 1)) * Math.PI) * 32) : 14, got: false, fase: rndMundo() * 16 })
      }
      if (rndMundo() < 0.55) { const ex = x0 + 150 + rndMundo() * 80; enemigos.push({ x: ex, vivo: true, vx: -26 }) }
    }
  }
}

function construir() {
  VW = Math.ceil(innerWidth / P); VH = Math.ceil(innerHeight / P)
  cv.width = VW; cv.height = VH
  PER = Math.ceil((VW * 3) / 16) * 16 // período de las capas: múltiplo de 16 para que el damero encaje
  const rnd = semilla(11)
  const mk = () => new Lienzo(PER, VH)

  const nubes = mk()
  for (let cx = 30; cx < PER; cx += Math.floor(PER / 7)) { const cy = Math.round(VH * (0.1 + rnd() * 0.26)), e = 0.8 + rnd() * 0.7; for (const d of [-PER, 0, PER]) nube(nubes, cx + d, cy, e) }
  const lejos = mk(); montanasP(lejos, VH * 0.62, VH * 0.2, [[132, 126, 214], [160, 154, 232], [196, 192, 250]], 0.25, 0.4, 5, 2)
  const cerca = mk(); montanasP(cerca, VH * 0.66, VH * 0.2, [[96, 78, 168], [124, 104, 196], [156, 138, 226]], 0.1, 1.7, 8, 3)
  const altL = (x) => VH * 0.7 + 14 * Math.sin((3 * 2 * Math.PI * x) / PER + 1) + 7 * Math.sin((9 * 2 * Math.PI * x) / PER)
  const colLejos = mk(); colinaP(colLejos, altL, 0.5)
  for (let x = 60; x < PER - 30; x += 90 + Math.floor(rnd() * 70)) for (const d of [-PER, 0, PER]) palmera(colLejos, x + d, Math.round(altL(x)) + 1, 34 + Math.floor(rnd() * 14), rnd, 0.5)
  const altM = (x) => VH * 0.74 + 12 * Math.sin((4 * 2 * Math.PI * x) / PER + 2) + 6 * Math.sin((11 * 2 * Math.PI * x) / PER)
  const colMedio = mk(); colinaP(colMedio, altM, 0.22)
  for (let x = 40; x < PER - 30; x += 120 + Math.floor(rnd() * 90)) for (const d of [-PER, 0, PER]) palmera(colMedio, x + d, Math.round(altM(x)) + 1, 52 + Math.floor(rnd() * 20), rnd, 0.22)
  const frente = mk()
  for (let x = 0; x < PER; x++) { const alto = 3 + Math.floor(hash(x) * 6); for (let j = 0; j < alto; j++) frente.px(x, VH - 1 - j, j === alto - 1 ? PASTO_LUZ : (x + j) % 3 === 0 ? PASTO : PASTO_SOMBRA) }
  capas = { nubes: nubes.volcar(), lejos: lejos.volcar(), cerca: cerca.volcar(), colLejos: colLejos.volcar(), colMedio: colMedio.volcar(), frente: frente.volcar() }

  // cielo: colores por fila y estrellas fijas
  cielo = { dia: [], noche: [], estrellas: Array.from({ length: Math.floor(VW * VH * 0.0035) }, () => ({ x: Math.floor(rnd() * VW), y: Math.floor(rnd() * VH * 0.65), u: rnd(), cruz: rnd() < 0.14 })), img: new Lienzo(VW, VH) }
  for (let y = 0; y < VH; y++) { const v = y / VH; cielo.dia.push(mezcla(DIA_ARRIBA, DIA_ABAJO, v)); cielo.noche.push(mezcla(NOCHE_ARRIBA, NOCHE_ABAJO, v)) }

  // mundo: se reinicia (los segmentos dependen de la altura de pantalla)
  segs = []; finX = 0; nivel = arte.nivelInicial; nSeg = 0; rndMundo = semilla(3); anillos = []; enemigos = []; particulas = []
  cam = 0; generarHasta(VW * 2 + 600)
  h.yPie = suelo(cam + SX())
}

// ---------- dibujo ----------
function periodico(capa, par) {
  const o = Math.floor(cam * par) % PER
  let dx = 0, sx = o
  while (dx < VW) { const w = Math.min(VW - dx, PER - sx); ctx.drawImage(capa, sx, 0, w, VH, dx, 0, w, VH); dx += w; sx = 0 }
}

function dibujarCielo(noche) {
  const L = cielo.img, d = L.d
  for (let y = 0; y < VH; y++) {
    const a = cielo.dia[y], b = cielo.noche[y]
    for (let x = 0; x < VW; x++) { const c = noche > BAYER[y & 3][x & 3] ? b : a, i = (y * VW + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255 }
  }
  L.x.putImageData(L.img, 0, 0); ctx.drawImage(L.c, 0, 0)
  if (noche > 0.25) for (const e of cielo.estrellas) {
    if (e.u > noche) continue
    const par = Math.floor(t * 2 + e.x) % 3 === 0
    ctx.fillStyle = par ? '#bcc8ff' : '#fff'; ctx.fillRect(e.x, e.y, 1, 1)
    if (e.cruz && !par) { ctx.fillStyle = '#9aa8ff'; ctx.fillRect(e.x - 1, e.y, 3, 1); ctx.fillRect(e.x, e.y - 1, 1, 3) }
  }
}

function dibujar() {
  const noche = suave((Math.sin((2 * Math.PI * t) / CICLO - Math.PI / 2) + 1) / 2 * 1.25 - 0.1)
  tel.noche = +noche.toFixed(2)
  const cx = Math.floor(cam)
  dibujarCielo(noche)
  periodico(capas.nubes, 0.12); periodico(capas.lejos, 0.15); periodico(capas.cerca, 0.27); periodico(capas.colLejos, 0.45); periodico(capas.colMedio, 0.7)
  if (noche > 0.02) { ctx.fillStyle = `rgba(10,8,70,${(noche * 0.5).toFixed(3)})`; ctx.fillRect(0, 0, VW, VH) }
  for (const s of segs) { const sx = s.x0 - cx; if (sx > -256 && sx < VW) ctx.drawImage(s.img, sx, VH - arte.altoBloque) }
  for (const a of anillos) { const sx = a.x - cx; if (!a.got && sx > -12 && sx < VW + 12) arte.anillo.dibujar(ctx, t, sx, suelo(a.x) - a.h, a.fase) }
  for (const e of enemigos) { const sx = e.x - cx; if (e.vivo && sx > -30 && sx < VW + 30) arte.enemigo.dibujar(ctx, t, sx, suelo(e.x)) }
  const px = SX(), pie = Math.round(h.yPie), sombra = Math.max(4, 11 - h.jy * 0.12)
  ctx.fillStyle = 'rgba(20,10,40,0.3)'; ctx.fillRect(px - sombra, pie, sombra * 2, 2)
  arte.heroe.dibujar(ctx, px, pie - h.jy, h)
  for (const p of particulas) {
    const sx = Math.round(p.x - cx)
    if (p.tipo === 'anillo') arte.anillo.dibujar(ctx, t, sx, p.y, p.x)
    else if (p.tipo === 'polvo') { ctx.fillStyle = `rgba(255,236,200,${acota(p.vida * 2)})`; const r = Math.round(2 + (0.5 - p.vida) * 6); ctx.fillRect(sx - r, Math.round(p.y) - r, r * 2, r * 2) }
    else { ctx.fillStyle = '#fff6a0'; ctx.fillRect(sx, Math.round(p.y), 2, 2) }
  }
  periodico(capas.frente, 1.4)
  if (noche > 0.02) { ctx.fillStyle = `rgba(10,8,70,${(noche * 0.15).toFixed(3)})`; ctx.fillRect(0, 0, VW, VH) }
}

// ---------- lógica (piloto automático) ----------
function saltar() { if (h.enSuelo) { h.enSuelo = false; h.vy = SALTO_V } }
function actualizar(dt) {
  t += dt; h.t = t
  cam += VELOCIDAD * dt
  generarHasta(cam + VW * 2 + 400)
  segs = segs.filter((s) => s.x0 + 256 > cam - 300)
  anillos = anillos.filter((a) => a.x > cam - 60); enemigos = enemigos.filter((e) => e.x > cam - 80); particulas = particulas.filter((p) => p.vida > 0)

  const charX = cam + SX(), sueloY = suelo(charX)
  if (!h.enSuelo) {
    h.vy -= G * dt; h.jy += h.vy * dt; h.giro += dt * 16
    if (h.jy <= 0) { h.jy = 0; h.vy = 0; h.enSuelo = true; for (let n = 0; n < 4; n++) particulas.push({ x: charX + (n - 2) * 3, y: sueloY - 1, vx: (n - 2) * 0.3, vy: -0.3, vida: 0.45, tipo: 'polvo' }) }
  }
  h.yPie += (sueloY - h.yPie) * Math.min(1, dt * 28)
  h.estado = h.enSuelo ? 'corre' : 'salto'

  // decide saltar: enemigo cerca por delante, o un arco de anillos altos
  if (h.enSuelo) {
    const amenaza = enemigos.some((e) => e.vivo && e.x - charX > 28 && e.x - charX < 62)
    const arco = !amenaza && anillos.some((a) => !a.got && a.h > 22 && a.x - charX > 30 && a.x - charX < 48)
    if (amenaza || arco) saltar()
  }
  const centroY = sueloY - 14 - h.jy
  for (const a of anillos) {
    if (a.got || Math.abs(a.x - charX) > 10) continue
    if (Math.abs(suelo(a.x) - a.h - centroY) < 16) { a.got = true; contador++; for (let n = 0; n < 4; n++) particulas.push({ x: a.x, y: suelo(a.x) - a.h, vx: (n - 1.5) * 0.45, vy: -1.2, vida: 0.4, tipo: 'chispa' }) }
  }
  for (const e of enemigos) {
    if (!e.vivo) continue
    e.x += e.vx * dt
    if (Math.abs(e.x - charX) < 16) {
      if (!h.enSuelo && h.jy < 38) { e.vivo = false; muertos++; h.vy = Math.max(h.vy, 120); for (let n = 0; n < 7; n++) particulas.push({ x: e.x, y: suelo(e.x) - 8, vx: (n - 3) * 0.6, vy: -1.5, vida: 0.5, tipo: 'chispa' }) }
      else if (h.enSuelo) {
        const perdidos = Math.min(contador, 5); contador -= perdidos; e.vivo = false
        for (let n = 0; n < perdidos; n++) particulas.push({ x: charX, y: sueloY - 16, vx: (n - perdidos / 2) * 0.8, vy: -2.2 - (n % 3) * 0.4, vida: 1.3, tipo: 'anillo' })
      }
    }
  }
  for (const p of particulas) { p.x += p.vx; p.y += p.vy; if (p.tipo !== 'polvo') p.vy += 0.12; p.vida -= dt; if (p.tipo === 'anillo' && p.y > suelo(p.x) - 4) { p.y = suelo(p.x) - 4; p.vy *= -0.55 } }
}

let muestras = []
function bucle(ahora) {
  const dt = Math.min(0.05, Math.max(0, (ahora - ultimo) / 1000)); ultimo = ahora
  if (!pausado) { actualizar(dt); dibujar() }
  muestras.push(dt); if (muestras.length > 30) muestras.shift()
  Object.assign(tel, { fps: Math.round(muestras.length / (muestras.reduce((a, b) => a + b, 0) || 1)), cam: Math.round(cam), estado: h.estado, anillos: contador, muertos })
  requestAnimationFrame(bucle)
}

// ---------- arranque ----------
const boton = document.getElementById('pausa')
function pausar(si) { pausado = si; if (boton) { boton.textContent = si ? 'Reanudar fondo' : 'Pausar fondo'; boton.setAttribute('aria-pressed', String(si)) } }
boton?.addEventListener('click', () => pausar(!pausado))
let esperar
addEventListener('resize', () => { clearTimeout(esperar); esperar = setTimeout(construir, 200) })

cargarArte().then((a) => {
  arte = a
  construir()
  if (quieto) { pausar(true); actualizar(0.016); dibujar(); return } // «reducir movimiento»: una imagen fija
  requestAnimationFrame(bucle)
})
