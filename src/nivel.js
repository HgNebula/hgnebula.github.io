// Nivel horizontal del portafolio. El scroll de la página avanza al personaje por un mundo de 16 bits con paralaje;
// los paneles (estaciones) aparecen según lo avanzado. Todo el arte es PROVISIONAL y original, dibujado por código.
// Ideas de jugabilidad (salto, recoger anillos, aplastar o chocar con enemigos) tomadas como concepto general del género.
import '@fontsource-variable/pixelify-sans'

// ---------- utilidades ----------
const mezcla = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const suave = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
const acota = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const gauss = (x, c, s) => Math.exp(-(((x - c) / s) ** 2))
function semilla(n) { return () => { n |= 0; n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map((f) => f.map((v) => (v + 0.5) / 16))
const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]

const DIA_ARRIBA = [24, 120, 245], DIA_ABAJO = [140, 212, 255], NOCHE_ARRIBA = [8, 8, 46], NOCHE_ABAJO = [46, 30, 118]
const NUBE = [255, 255, 255], NUBE_SOMBRA = [188, 222, 252]
const MONTE = [[96, 62, 138], [138, 96, 172], [168, 112, 96]]
const PASTO = [[96, 224, 56], [58, 178, 40], [28, 118, 30]]
const TIERRA = [[212, 112, 28], [142, 62, 18]], TIERRA_BORDE = [86, 34, 10]
const ORO = [255, 204, 36], ORO_SOMBRA = [196, 124, 10], ORO_LUZ = [255, 246, 160]
const TUBO = [[122, 102, 196], [178, 158, 238], [70, 54, 132]]

class Lienzo {
  constructor(w, h) { this.w = w; this.h = h; this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.x = this.c.getContext('2d'); this.img = this.x.createImageData(w, h); this.d = this.img.data }
  px(x, y, c, a = 255) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c) }
  volcar() { this.x.putImageData(this.img, 0, 0); return this.c }
}

// ---------- sprites provisionales (originales) ----------
const PAL = { h: '#2a1a12', s: '#e8b48a', k: '#14121c', b: '#2f6fe0', d: '#1f4aa8', l: '#8fb4ff', r: '#d8382c', p: '#2b2f55', w: '#ffffff' }
const CUERPO = [
  '....hhhhhh....', '...hhhhhhhh...', '...hhhhhhhh...', '...hssssssh...', '...sskssksh...', '...ssssssss...', '....sssrss....', '.....ssss.....',
  '...bbbbbbbb...', '..bbbbbbbbbb..', '..bbbllbbbbb..', '..sbbbbbbbbs..', '..sbbbbbbbbs..', '...bbbbbbbb...', '...pppppppp...', '...pppppppp...',
]
const PIERNAS = [
  ['...pp....pp...', '...pp....pp...', '...rr....rr...', '..rrr....rrr..'],
  ['..pp......pp..', '.pp........pp.', '.rr........rr.', 'rrr........rrr'],
  ['....pp..pp....', '....pp..pp....', '....rr..rr....', '...rrr..rrr...'],
  ['...pp....pp...', '....pp..pp....', '.....rrrr.....', '....rrrrrr....'],
]
function spriteDeMapa(filas, paleta) {
  const c = document.createElement('canvas'); c.width = filas[0].length; c.height = filas.length
  const x = c.getContext('2d')
  filas.forEach((f, j) => [...f].forEach((ch, i) => { if (ch !== '.') { x.fillStyle = paleta[ch]; x.fillRect(i, j, 1, 1) } }))
  return c
}
const FRAMES_CORRER = PIERNAS.map((p) => spriteDeMapa([...CUERPO, ...p], PAL))

function bolaSalto(frame) {
  const c = document.createElement('canvas'); c.width = 14; c.height = 14; const x = c.getContext('2d')
  for (let j = 0; j < 14; j++) for (let i = 0; i < 14; i++) {
    const d = Math.hypot(i - 6.5, j - 6.5)
    if (d <= 6.6) { x.fillStyle = d > 5.4 ? '#14121c' : d > 3 ? '#2f6fe0' : '#8fb4ff'; x.fillRect(i, j, 1, 1) }
  }
  const a = (frame * Math.PI) / 2
  x.fillStyle = '#fff'
  for (let t = 0; t < 4; t++) x.fillRect(Math.round(6.5 + Math.cos(a + t * 0.45) * 4), Math.round(6.5 + Math.sin(a + t * 0.45) * 4), 1, 1)
  return c
}
const FRAMES_SALTO = [0, 1, 2, 3].map(bolaSalto)

function frameAnillo(f) { // aro que gira: se «aplasta» y se ensancha
  const c = document.createElement('canvas'); c.width = 10; c.height = 12; const x = c.getContext('2d')
  const ancho = Math.max(0.12, Math.abs(Math.cos((f / 6) * Math.PI)))
  for (let j = 0; j < 12; j++) for (let i = 0; i < 10; i++) {
    const dx = (i - 4.5) / (4.5 * ancho), dy = (j - 5.5) / 5.5, d = Math.hypot(dx, dy)
    if (d <= 1 && d >= 0.58) { x.fillStyle = d > 0.9 ? '#c47c0a' : (i < 4 && j < 6 ? '#fff6a0' : '#ffcc24'); x.fillRect(i, j, 1, 1) }
  }
  return c
}
const FRAMES_ANILLO = [0, 1, 2, 3, 4, 5].map(frameAnillo)

const BICHO = [
  ['...rrrr...', '..rrrrrr..', '.rrwrrwrr.', '.rrkrrkrr.', '.rrrrrrrr.', '..dddddd..', '.k..k.k..k', '.k.k....k.'],
  ['...rrrr...', '..rrrrrr..', '.rrwrrwrr.', '.rrkrrkrr.', '.rrrrrrrr.', '..dddddd..', '..k.kk.k..', '.k..k..k..'],
].map((f) => spriteDeMapa(f.map((fila) => fila.padEnd(10, '.')), { ...PAL, d: '#8e1a14', w: '#ffffff' }))

// ---------- estado ----------
const cv = document.getElementById('mundo'), ctx = cv.getContext('2d')
const recorrido = document.getElementById('recorrido')
const estaciones = [...document.querySelectorAll('.estacion')]
const N = estaciones.length
const hud = { zona: document.getElementById('hud-zona'), anillos: document.getElementById('hud-anillos'), tiempo: document.getElementById('hud-tiempo'), barra: document.getElementById('ruta-barra') }
const nombres = ['Inicio', 'Qué hago', 'Proyectos', 'Sobre mí', 'Contacto']
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches

let P, VW, VH, WORLD, rango
let capas = null, cam = 0, objetivo = 0, camPrev = 0
let anillos = [], enemigos = [], particulas = [], senales = []
let contador = 0, salto = -1, parpadeo = 0, paso = 0, mirando = 1, t0 = performance.now(), ultimo = performance.now()

const suelo = (x) => Math.round(VH * 0.8 + 5 * Math.sin(x / 41) + 3 * Math.sin(x / 17 + 1) + 7 * Math.sin(x / 130))
const camEn = (f) => f * (WORLD - VW)
const SX = () => Math.floor(VW * 0.28) // columna fija del personaje en pantalla

function construir() {
  P = innerWidth < 600 ? 3 : 4
  VW = Math.ceil(innerWidth / P); VH = Math.ceil(innerHeight / P)
  cv.width = VW; cv.height = VH
  WORLD = VW * 7
  rango = Math.round((WORLD - VW) * P * 0.85)
  recorrido.style.height = innerHeight + rango + 'px'
  const rnd = semilla(11)

  // cielo: de día a noche a lo largo del recorrido (con puntos «dithering»)
  const wc = VW + Math.ceil(WORLD * 0.06)
  const cielo = new Lienzo(wc, VH)
  for (let y = 0; y < VH; y++) {
    const v = y / VH, dia = mezcla(DIA_ARRIBA, DIA_ABAJO, v), noche = mezcla(NOCHE_ARRIBA, NOCHE_ABAJO, v)
    for (let x = 0; x < wc; x++) cielo.px(x, y, suave((x / wc - 0.3) / 0.5) > BAYER[y & 3][x & 3] ? noche : dia)
  }
  for (let n = 0; n < wc * VH * 0.004; n++) {
    const x = (0.35 + rnd() * 0.65) * wc, y = rnd() * VH * 0.7
    cielo.px(x, y, [255, 255, 255])
    if (rnd() < 0.15) { for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) cielo.px(x + a, y + b, [190, 200, 255]) }
  }

  // nubes
  const wn = VW + Math.ceil(WORLD * 0.14)
  const nubes = new Lienzo(wn, VH)
  for (let cx = 20; cx < wn; cx += 55 + Math.floor(rnd() * 60)) {
    const noche = suave((cx / wn - 0.45) / 0.4), cy = Math.round(VH * (0.1 + rnd() * 0.28)), e = 0.7 + rnd() * 0.6
    const c1 = mezcla(NUBE, [96, 96, 170], noche * 0.8), c2 = mezcla(NUBE_SOMBRA, [60, 60, 130], noche * 0.8)
    const circ = [[0, 0, 6], [-7, 2, 5], [7, 2, 5], [-13, 4, 3], [13, 4, 3], [2, -4, 4]].map(([a, b, r]) => [cx + a * e, cy + b * e, r * e])
    for (let y = cy - 10 * e; y < cy + 8 * e; y++) for (let x = cx - 17 * e; x < cx + 17 * e; x++) if (circ.some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 <= r * r)) nubes.px(x, y, y > cy + 2 * e ? c2 : c1)
  }

  // montañas
  const wm = VW + Math.ceil(WORLD * 0.3)
  const montes = new Lienzo(wm, VH)
  for (let x = 0; x < wm; x++) {
    const y = Math.round((VH * 0.6 - VH * 0.22 * (1 - Math.abs(Math.sin(x * 0.017 + 1.2))) - VH * 0.05 * Math.sin(x * 0.05)) / 2) * 2
    const noche = suave((x / wm - 0.45) / 0.4)
    const tone = (c) => mezcla(c, [38, 28, 86], noche * 0.7)
    for (let j = y; j < VH; j++) montes.px(x, j, tone(j < y + 2 ? MONTE[1] : (j - y - VH * 0.05) / (VH * 0.07) > BAYER[j & 3][x & 3] ? MONTE[2] : MONTE[0]))
  }

  // tuberías (solo en la parte nocturna)
  const wt = VW + Math.ceil(WORLD * 0.5)
  const tubos = new Lienzo(wt, VH)
  const x0 = Math.floor(wt * 0.5)
  for (const [fy, g] of [[0.3, 7], [0.44, 5]]) {
    const y = Math.round(VH * fy)
    tubos.rect(x0, y, wt - x0, g, TUBO[0]); tubos.rect(x0, y, wt - x0, 1, TUBO[1]); tubos.rect(x0, y + g - 2, wt - x0, 2, TUBO[2])
    for (let x = x0 + 14; x < wt; x += 26) tubos.rect(x, y - 1, 3, g + 2, TUBO[2])
  }
  for (let x = x0 + 60; x < wt; x += 150) for (let y = Math.round(VH * 0.3); y < VH * 0.85; y++) { tubos.px(x, y, TUBO[1]); tubos.px(x + 1, y, TUBO[0]); tubos.px(x + 2, y, TUBO[0]); tubos.px(x + 3, y, TUBO[2]) }

  // terreno (paralaje 1): colinas con cuadros y pasto, flores
  const terreno = new Lienzo(WORLD, VH)
  for (let x = 0; x < WORLD; x++) {
    const top = suelo(x)
    for (let y = top; y < VH; y++) {
      const d = y - top
      terreno.px(x, y, d === 0 ? PASTO[0] : d < 3 ? PASTO[1] : d < 5 ? PASTO[2] : d === 5 ? TIERRA_BORDE : (((x >> 2) + (y >> 2)) & 1) ? TIERRA[0] : TIERRA[1])
    }
  }
  const FLOR = ['.pp.pp.', 'pppyppp', '.pp.pp.', '...g...', '..ggg..', '...g...', '...g...']
  const CF = { p: [176, 96, 228], y: [255, 232, 90], g: [40, 156, 44] }
  for (let n = 0; n < WORLD / 28; n++) {
    const x = Math.round(rnd() * (WORLD - 8)), y = suelo(x) - FLOR.length + 1
    FLOR.forEach((f, j) => [...f].forEach((ch, i) => { if (ch !== '.') terreno.px(x + i, y + j, CF[ch]) }))
  }

  // primer plano (paralaje 1.3): pasto alto en el borde inferior
  const wf = Math.ceil(WORLD * 1.3) + VW
  const frente = new Lienzo(wf, VH)
  for (let x = 0; x < wf; x++) {
    const alto = 2 + Math.floor(rnd() * 5)
    for (let j = 0; j < alto; j++) frente.px(x, VH - 1 - j, PASTO[(x + j) % 3 === 0 ? 0 : j > 2 ? 0 : 1])
  }

  capas = { cielo: cielo.volcar(), nubes: nubes.volcar(), montes: montes.volcar(), tubos: tubos.volcar(), terreno: terreno.volcar(), frente: frente.volcar() }

  // objetos del mundo: señales (una por estación), anillos y enemigos
  senales = estaciones.map((_, i) => ({ i, x: Math.round(camEn(i / (N - 1)) + SX() + VW * 0.12) }))
  anillos = []; enemigos = []
  const ar = semilla(5)
  for (let i = 0; i < N - 1; i++) {
    const a = senales[i].x + VW * 0.18, b = senales[i + 1].x - VW * 0.16
    // tres grupos por tramo: línea baja, arco que pide salto y línea baja
    const tramo = b - a
    for (let k = 0; k < 6; k++) anillos.push({ x: a + k * 13, h: 12, got: false })
    for (let k = 0; k < 7; k++) anillos.push({ x: a + tramo * 0.38 + k * 12, h: 18 + Math.round(Math.sin((k / 6) * Math.PI) * 26), got: false })
    for (let k = 0; k < 5; k++) anillos.push({ x: a + tramo * 0.75 + k * 13, h: 12, got: false })
    enemigos.push({ x0: Math.round(a + tramo * 0.58), x: Math.round(a + tramo * 0.58), dir: ar() < 0.5 ? -1 : 1, vivo: true })
  }
  particulas = []
}

// ---------- dibujo ----------
function bloque(capa, par) { const sx = Math.floor(cam * par); ctx.drawImage(capa, sx, 0, VW, VH, 0, 0, VW, VH) }
const aEnPantalla = (x) => Math.round(x - cam)

function dibujarAnillo(x, y, t) { const f = FRAMES_ANILLO[Math.floor((t * 9 + x) % 6) | 0]; ctx.drawImage(f, aEnPantalla(x) - 5, y - 6) }

function dibujarSenal(s, t) {
  const sx = aEnPantalla(s.x), y = suelo(s.x)
  if (sx < -20 || sx > VW + 20) return
  ctx.fillStyle = '#6a3a14'; ctx.fillRect(sx - 1, y - 26, 3, 26)
  const meta = s.i === N - 1
  // cartel que gira (se aplasta y ensancha)
  const ancho = Math.max(1, Math.round(Math.abs(Math.cos(t * 2 + s.i)) * 11))
  ctx.fillStyle = meta ? '#d8382c' : '#f5c842'; ctx.fillRect(sx - ancho, y - 36, ancho * 2 + 1, 11)
  ctx.fillStyle = meta ? '#ffd54a' : '#1a2a7a'; ctx.fillRect(sx - ancho + 1, y - 35, Math.max(0, ancho * 2 - 1), 9)
  ctx.fillStyle = meta ? '#d8382c' : '#f5c842'; ctx.fillRect(sx - 1, y - 33, 3, 4)
}

function dibujarPersonaje(charX, y, vel, t) {
  const sx = SX()
  const flash = parpadeo > 0 && Math.floor(t * 18) % 2 === 0
  if (flash) return
  const salta = salto >= 0
  const alt = salta ? Math.round(30 * Math.sin(Math.PI * salto)) : 0
  ctx.save()
  if (mirando < 0) { ctx.translate(sx * 2, 0); ctx.scale(-1, 1) }
  if (salta) ctx.drawImage(FRAMES_SALTO[Math.floor(t * 18) % 4], sx - 7, y - 14 - alt)
  else {
    const corre = Math.abs(vel) > 0.08
    ctx.drawImage(FRAMES_CORRER[corre ? [1, 2, 3, 2][Math.floor(paso / 3) % 4] : 0], sx - 7, y - 20)
  }
  ctx.restore()
  // estela de velocidad
  if (Math.abs(vel) > 3) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; for (let k = 0; k < 3; k++) ctx.fillRect(sx - mirando * (12 + k * 5) - 4, y - 6 - alt - k * 5, 5, 1) }
}

// ---------- lógica ----------
function actualizar(dt, t) {
  // el avance sale del scroll, suavizado
  const prog = acota(scrollY / Math.max(1, rango))
  objetivo = camEn(prog)
  camPrev = cam
  cam += quieto ? objetivo - cam : (objetivo - cam) * Math.min(1, dt * 9)
  const vel = cam - camPrev
  if (Math.abs(vel) > 0.04) { mirando = vel > 0 ? 1 : -1; paso += Math.abs(vel) * 0.9 }
  const charX = Math.floor(cam) + SX()
  const sueloY = suelo(charX)

  if (salto >= 0) { salto += dt / 0.7; if (salto >= 1) salto = -1 }
  if (parpadeo > 0) parpadeo -= dt
  const alt = salto >= 0 ? 30 * Math.sin(Math.PI * salto) : 0
  const centroY = sueloY - 10 - alt

  for (const a of anillos) {
    if (a.got) continue
    if (Math.abs(a.x - charX) < 7 && Math.abs(suelo(a.x) - a.h - centroY) < 12) {
      a.got = true; contador++
      for (let k = 0; k < 4; k++) particulas.push({ x: a.x, y: suelo(a.x) - a.h, vx: (k - 1.5) * 0.5, vy: -1.2 - k * 0.1, vida: 0.4, tipo: 'chispa' })
    }
  }
  for (const e of enemigos) {
    if (!e.vivo) continue
    e.x += e.dir * 22 * dt; if (Math.abs(e.x - e.x0) > 26) e.dir *= -1
    if (Math.abs(e.x - charX) < 9) {
      if (alt > 6) { e.vivo = false; salto = Math.max(0.15, salto * 0.5); for (let k = 0; k < 6; k++) particulas.push({ x: e.x, y: suelo(e.x) - 5, vx: (k - 2.5) * 0.6, vy: -1.5, vida: 0.5, tipo: 'chispa' }) }
      else if (parpadeo <= 0) {
        const perdidos = Math.min(contador, 5); contador -= perdidos; parpadeo = 1
        for (let k = 0; k < perdidos; k++) particulas.push({ x: charX, y: sueloY - 12, vx: (k - perdidos / 2) * 0.7, vy: -2 - (k % 3) * 0.4, vida: 1.3, tipo: 'anillo' })
        e.vivo = false
      }
    }
  }
  for (const p of particulas) { p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.vida -= dt; if (p.tipo === 'anillo' && p.y > suelo(p.x) - 4) { p.y = suelo(p.x) - 4; p.vy *= -0.55 } }
  particulas = particulas.filter((p) => p.vida > 0)

  // paneles: visibles cerca de su estación
  estaciones.forEach((el, i) => {
    const o = acota(1 - (Math.abs(prog - i / (N - 1)) - 0.03) / 0.05)
    el.style.opacity = o.toFixed(3)
    el.style.transform = `translateX(${Math.round((1 - o) * 40)}px)`
    el.classList.toggle('activa', o > 0.6)
    el.toggleAttribute('inert', o < 0.2)
  })
  const cerca = Math.round(prog * (N - 1))
  hud.zona.textContent = nombres[cerca] ?? ''
  hud.anillos.textContent = String(contador).padStart(3, '0')
  const seg = Math.floor((performance.now() - t0) / 1000)
  hud.tiempo.textContent = `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}`
  hud.barra.style.width = prog * 100 + '%'
  return { vel, charX, sueloY }
}

function dibujar(t, est) {
  bloque(capas.cielo, 0.06); bloque(capas.nubes, 0.14); bloque(capas.montes, 0.3); bloque(capas.tubos, 0.5)
  ctx.drawImage(capas.terreno, Math.floor(cam), 0, VW, VH, 0, 0, VW, VH)
  for (const s of senales) dibujarSenal(s, t)
  for (const a of anillos) if (!a.got && aEnPantalla(a.x) > -10 && aEnPantalla(a.x) < VW + 10) dibujarAnillo(a.x, suelo(a.x) - a.h, t)
  for (const e of enemigos) if (e.vivo && aEnPantalla(e.x) > -12 && aEnPantalla(e.x) < VW + 12) {
    ctx.save(); if (e.dir < 0) { ctx.translate(aEnPantalla(e.x) * 2, 0); ctx.scale(-1, 1) }
    ctx.drawImage(BICHO[Math.floor(t * 6) % 2], aEnPantalla(e.x) - 5, suelo(e.x) - 8); ctx.restore()
  }
  dibujarPersonaje(est.charX, est.sueloY, est.vel, t)
  for (const p of particulas) {
    if (p.tipo === 'anillo') ctx.drawImage(FRAMES_ANILLO[Math.floor(t * 9 + p.x) % 6], aEnPantalla(p.x) - 5, Math.round(p.y) - 6)
    else { ctx.fillStyle = '#fff6a0'; ctx.fillRect(aEnPantalla(p.x), Math.round(p.y), 2, 2) }
  }
  bloque(capas.frente, 1.3)
}

function bucle(ahora) {
  const dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora
  const t = (ahora - t0) / 1000
  const est = actualizar(dt, t)
  dibujar(t, est)
  requestAnimationFrame(bucle)
}

// ---------- entradas ----------
function saltar() { if (salto < 0) salto = 0 }
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return
  if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); saltar() }
  else if (e.key === 'ArrowRight' || e.key === 'd') scrollBy({ top: 90 })
  else if (e.key === 'ArrowLeft' || e.key === 'a') scrollBy({ top: -90 })
})
cv.addEventListener('pointerdown', saltar)
let esperar
addEventListener('resize', () => { clearTimeout(esperar); esperar = setTimeout(construir, 200) })

construir()
requestAnimationFrame(bucle)
