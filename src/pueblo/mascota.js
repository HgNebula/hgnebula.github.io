// Mascota «Yo»: un solo personaje en pixel art (se dibuja con yo-dibujo.js y se convierte a una cuadrícula de 80 × 120 píxeles con paleta fija), que vive en el marco de «Mi equipo» (caminando en el sitio)
// y, al hacer scroll, salta a la esquina inferior, donde parpadea, escucha música, duerme y comenta lo que ves. Se puede arrastrar con el ratón.
import { dibuja, bola as dibujaBola, notas, zzz, cursor, estrellas, cuantiza, CW, CH, SUELO, PIX, GW, GH, SS } from './yo-dibujo.js'
import { hojaFR, recorte } from './ui.js'
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches
const DICHOS = {
  inicio: ['¡Hola! Soy la versión pixelada de Darlan. Te acompaño en el recorrido.'],
  servicios: ['Aquí está lo que hago: webs, sistemas a medida y apps móviles.', '¿Tienes todo en hojas de Excel? De eso se encarga la tarjeta de en medio.'],
  proyectos: ['Mercaderismo funciona sin conexión: guarda las marcaciones y las envía al volver la señal.', 'La ubicación se valida en el servidor, no en la app. Así no se puede falsear.'],
  'sobre-mi': ['Darlan es Ingeniero en Sistemas por la Universidad de Guayaquil.', 'Le gusta explicar las cosas sin tecnicismos.'],
  contacto: ['¿Hablamos? Responde por WhatsApp de 18:00 a 21:00, lunes a viernes.', 'La cotización es sin compromiso.'],
  tecnologias: ['¿Por qué todo parece un videojuego? ¡Porque me encantan! Así que armé mi portafolio como uno.', 'Estas son mis herramientas. Pasa el cursor por una casilla y te cuento dónde la uso.', 'Mi fuerte es .NET con Angular, pero también uso React, Spring Boot y PHP.', 'Con las flechas de abajo me giras. ¡Igual sigo caminando!', 'Las cintas debajo del libro cambian el clima del pueblo. ¡Ponle lluvia!', 'Los botones de abajo llevan a mi LinkedIn, GitHub, WhatsApp y correo.'],
}
const TRAS_FOTO = ['Sí, el gorro y los lentes son los de verdad.', 'En persona soy un poquito más alto. Solo un poquito.', 'Hasta el bolso cruzado es el mismo, ¿viste?', 'Me tomé esa foto en el súper. ¡Por eso la luz!']
const AL_AZAR = ['El pueblo del fondo está armado por código, loseta por loseta. ¡Saluda a los vecinos!', 'Debajo del libro de «Mi equipo» hay cintas: cambian la estación, la hora y el clima del pueblo.', 'Si el fondo te distrae, usa el botón «Pausar fondo».', '¿Quieres verme caminar? Vuelve a «Mi equipo» y salto para allá.', 'Puedes agarrarme y llevarme a otro lado. ¡Prueba!', 'Haz clic en mí: a veces bailo, a veces te enseño una foto.']
const AY = ['¡Oye, ten cuidado!', '¡Oye, eso dolió!', '¡Auch! Todo me da vueltas…', '¡No soy una pelota, eh!', 'Uff… creo que vi estrellitas.']
const WII = ['¡Wiii! ¿Otra vez?', '¡Qué vueltas! Me encantó.', '¡Aterrizaje perfecto!']
const SALUDO = '¡Hola! Soy la versión de Darlan en dibujo. Te acompaño en el recorrido.'
const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2)
const lerp = (a, b, t) => a + (b - a) * t
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const lim = (v, a, b) => Math.max(a, Math.min(b, v))

async function iniciar() {
  const cont = document.getElementById('yo'), ancla = document.getElementById('yo-ancla'); if (!cont || !ancla) return
  const lienzo = cont.querySelector('canvas'), cx = lienzo.getContext('2d'), burbuja = cont.querySelector('.burbuja'), texto = burbuja.querySelector('span')
  const grande = document.createElement('canvas'); grande.width = GW * SS; grande.height = GH * SS
  lienzo.width = GW; lienzo.height = GH; cx.imageSmoothingEnabled = false
  const gg = grande.getContext('2d', { willReadFrequently: true }), salida = cx.createImageData(GW, GH)
  const raton = { x: -1, y: -1, t: 0 }
  // pupilas hacia el cursor: vector desde la cabeza, más marcado si está cerca
  const miraHacia = () => {
    if (raton.t === 0 || performance.now() - raton.t > 6000) return [0, 0]
    const hx = pos.x + (CW / 2) * pos.s, hy = pos.y + 88 * pos.s, dx = raton.x - hx, dy = raton.y - hy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 90)
    return [(dx / d) * k, (dy / d) * k]
  }
  const pinta = (pose, extra) => {
    if (pose.bola) dibujaBola(gg, pose.ang, pose.ax, pose.ay)
    else dibuja(gg, { mira: miraHacia(), ...pose, sombra: 0 })
    if (extra === 'notas') notas(gg, performance.now()); else if (extra === 'zzz') zzz(gg, performance.now()); else if (extra === 'cursor') cursor(gg); else if (extra === 'estrellas') estrellas(gg, performance.now())
    cuantiza(grande, salida); cx.putImageData(salida, 0, 0)
    // sombra en el suelo, también por píxeles (elipse que se encoge si salta)
    if (pose.bola) return
    const k = 1 - Math.min(0.5, (pose.alto || 0) / 120); cx.fillStyle = 'rgba(20,14,10,.3)'
    const rx = Math.round(30 / PIX * k), cyy = Math.round((SUELO + 1) / PIX); for (let y = -2; y <= 2; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / 2.6) ** 2))); if (w > 0) cx.fillRect(GW / 2 - w, cyy + y, w * 2, 1) }
  }

  // ---------- posiciones ----------
  const escRincon = () => (innerWidth >= 761 && innerHeight >= 700 ? 4 / 3 : 4 / 3)
  let casaX = null // donde el usuario la soltó (null = esquina por defecto)
  const limiteX = (x, s) => lim(x, 0, innerWidth - CW * s)
  const rincon = () => { const s = escRincon(); return { x: limiteX(casaX ?? (innerWidth >= 761 ? 6 : -6), s), y: innerHeight - (CH - 6) * s, s } }
  const enAncla = () => { const r = ancla.getBoundingClientRect(); return { x: r.left, y: r.top, s: r.width / CW } }
  const meta = (d) => (d === 'ancla' ? enAncla() : rincon())
  let modo = 'rincon', pos = rincon(), vj = null, vistaDock = 'abajo', arrastre = null, caida = null, bola = null
  const aplica = () => {
    cont.style.transform = `translate3d(${Math.round(pos.x)}px,${Math.round(pos.y)}px,0)`
    lienzo.style.width = Math.round(CW * pos.s) + "px"; lienzo.style.height = Math.round(CH * pos.s) + "px"
    cont.classList.toggle('viaja', modo === 'viaje' || !!arrastre || !!caida || !!bola)
    cont.classList.toggle('en-libro', modo === 'ancla')
  }

  // ---------- comportamiento en la esquina ----------
  // act: quieto | habla | saluda | salta | musica | duerme
  let act = 'quieto', actT = 0, ocupado = false, ultimaActividad = Date.now(), ciclo = 0, cola = 0, ultimaCharla = 0, guiño = 0
  const pon = (a) => { act = a; actT = performance.now() }
  const puedeActuar = () => (modo === 'rincon' || modo === 'ancla') && !arrastre && !caida && !bola
  let fotoVista = false, clics = 0, toques = []
  const oculta = () => burbuja.classList.remove('ver')
  ;(async function parpadeo() { for (;;) { await espera(2400 + Math.random() * 2600); if (act !== 'quieto' || modo !== 'rincon') continue; guiño = Math.random() < 0.25 ? 2 : 1; await espera(guiño === 2 ? 420 : 150); guiño = 0 } })()

  async function habla(msg, { saluda = false, ms = 36, como = null } = {}) {
    if (!puedeActuar()) return
    const mio = ++ciclo; ocupado = true; pon(como || (saluda ? 'saluda' : 'habla'))
    texto.textContent = ''; burbuja.classList.remove('zzz'); burbuja.classList.add('ver')
    for (let i = 0; i < msg.length && mio === ciclo; i++) { texto.textContent = msg.slice(0, i + 1); if (calmo) { texto.textContent = msg; break } await espera(ms) }
    if (mio !== ciclo) return
    pon('quieto'); await espera(3200 + msg.length * 55); if (mio !== ciclo) return
    oculta(); ocupado = false
  }
  async function salta() {
    if (calmo || !puedeActuar()) return
    const mio = ++ciclo; ocupado = true; pon('salta'); await espera(900); if (mio === ciclo) { ocupado = false; pon('quieto') }
  }
  async function musica(ms = 10000) {
    if (!puedeActuar()) return
    const mio = ++ciclo; ocupado = true; pon('musica'); texto.textContent = '♪ ♫ ♪'; burbuja.classList.remove('zzz'); burbuja.classList.add('ver')
    await espera(ms); if (mio !== ciclo) return
    oculta(); ocupado = false; pon('quieto')
  }
  async function baila(ms = 4200) {
    if (!puedeActuar()) return
    const mio = ++ciclo; ocupado = true; pon('baila'); texto.textContent = '¡Pasito tun tun!'; burbuja.classList.remove('zzz'); burbuja.classList.add('ver')
    await espera(ms); if (mio !== ciclo) return
    oculta(); ocupado = false; pon('quieto')
  }
  async function cosquillas() {
    if (!puedeActuar()) return
    const mio = ++ciclo; ocupado = true; pon('risa'); texto.textContent = '¡Jajaja! ¡Cosquillas no!'; burbuja.classList.remove('zzz'); burbuja.classList.add('ver')
    await espera(2200); if (mio !== ciclo) return
    oculta(); ocupado = false; pon('quieto')
  }
  // la foto: saca el teléfono, flash y muestra la foto real en una tarjeta con forma de teléfono
  const tarjeta = document.createElement('figure'); tarjeta.className = 'foto-yo'; tarjeta.hidden = true
  tarjeta.innerHTML = '<div class="fy-movil"><img src="/pueblo/yo-real.jpg" width="405" height="900" alt="Foto real de Darlan: gorro rojo, lentes, buzo negro, bolso cruzado y short gris, las mismas prendas que su versión en pixel art." loading="lazy" decoding="async"></div><figcaption><b>Este es mi yo real.</b> ¿Me parezco?</figcaption><button type="button" class="fy-cerrar" aria-label="Cerrar la foto">✕</button>'
  document.body.append(tarjeta)
  const destello = document.createElement('div'); destello.className = 'destello'; document.body.append(destello)
  let tFoto = 0
  const cierraFoto = () => { clearTimeout(tFoto); tarjeta.classList.remove('ver'); setTimeout(() => { if (!tarjeta.classList.contains('ver')) tarjeta.hidden = true }, 300) }
  tarjeta.querySelector('.fy-cerrar').addEventListener('click', cierraFoto)
  const colocaFoto = () => {
    const w = innerWidth < 600 ? 150 : 190, h = w * 2.22 + 110, cw = CW * pos.s
    let x = pos.x + cw * 0.78, y = pos.y - 40
    if (x + w > innerWidth - 10) x = pos.x - w + cw * 0.2
    x = lim(x, 8, innerWidth - w - 8); y = lim(y, 70, innerHeight - h - 10)
    tarjeta.style.setProperty('--w', w + 'px'); tarjeta.style.left = Math.round(x) + 'px'; tarjeta.style.top = Math.round(y) + 'px'
    tarjeta.style.setProperty('--ox', Math.round(pos.x + cw / 2 - x) + 'px'); tarjeta.style.setProperty('--oy', Math.round(pos.y + 70 * pos.s - y) + 'px')
  }
  async function foto() {
    if (!puedeActuar()) return
    const mio = ++ciclo; ocupado = true; fotoVista = true; cierraFoto(); pon('foto')
    texto.textContent = 'Espera… te muestro algo.'; burbuja.classList.remove('zzz'); burbuja.classList.add('ver')
    await espera(1500); if (mio !== ciclo) return
    if (!calmo) { destello.classList.remove('va'); void destello.offsetWidth; destello.classList.add('va') }
    await espera(250); if (mio !== ciclo) return
    oculta(); colocaFoto(); tarjeta.hidden = false; void tarjeta.offsetWidth; tarjeta.classList.add('ver')
    tFoto = setTimeout(cierraFoto, 10000)
    await espera(10200); if (mio !== ciclo) return
    pon('quieto'); ocupado = false; habla(TRAS_FOTO[Math.floor(Math.random() * TRAS_FOTO.length)])
  }
  // ---------- caricias: agitar el cursor encima → salta y le sale un globito (corazón o sonrisa, alternando) ----------
  let globos = null, tipoGlobo = 0, ultCaricia = 0
  hojaFR('speech bubble, emojis, reaction.png').then((h) => {
    const c = (x, y) => recorte(h, x * 16, y * 16, 16, 16, 3).toDataURL()
    globos = [[c(4, 12), c(0, 13), c(4, 13)], [c(0, 7), c(5, 8), c(6, 9), c(1, 9)]]
  }).catch(() => {})
  function globo() {
    if (!globos) return
    const lista = globos[tipoGlobo++ % 2], i = document.createElement('img')
    i.src = lista[Math.floor(Math.random() * lista.length)]; i.className = 'reaccion'; i.alt = ''
    i.style.left = Math.round((CW / 2) * pos.s) + 'px'; i.style.top = Math.round(8 * pos.s) + 'px'
    cont.append(i); i.addEventListener('animationend', () => i.remove())
  }
  async function caricia() {
    if (Date.now() - ultCaricia < 1400 || !puedeActuar() || act === 'foto') return
    ultCaricia = Date.now(); despierta(); ultimaActividad = Date.now()
    globo(); salta()
  }
  let roce = { x: 0, dir: 0, giros: [] }
  lienzo.addEventListener('pointermove', (e) => {
    if (arrastre || e.buttons || e.pointerType === 'touch') return
    const dx = e.clientX - roce.x; roce.x = e.clientX
    if (Math.abs(dx) < 3) return
    const dir = Math.sign(dx), ahora = Date.now()
    if (roce.dir && dir !== roce.dir) roce.giros = [...roce.giros.filter((t) => ahora - t < 1100), ahora]
    roce.dir = dir
    if (roce.giros.length >= 4) { roce.giros = []; caricia() }
  })

  // ---------- se estrelló contra el suelo: aplastado, estrellitas y enojado ----------
  async function estrellado() {
    const mio = ++ciclo; ocupado = true; pon('estrellado'); oculta()
    await espera(1500); if (mio !== ciclo) return
    ocupado = false; habla(AY[Math.floor(Math.random() * AY.length)], { como: 'enojado' })
  }
  async function aterriza() {
    const mio = ++ciclo; ocupado = true; pon('aterriza')
    await espera(600); if (mio !== ciclo) return
    ocupado = false; pon('quieto')
    if (Math.random() < 0.6) habla(WII[Math.floor(Math.random() * WII.length)], { saluda: true })
  }
  function duerme() { if (ocupado || act === 'duerme' || modo !== 'rincon' || arrastre) return; pon('duerme'); oculta() }
  function despierta() { ultimaActividad = Date.now(); if (act === 'duerme') { pon('quieto'); habla('¡Ah! Estaba descansando un momento.') } }

  // ---------- viajes entre el marco y la esquina ----------
  function viaja(dest) {
    if (act === 'foto') cierraFoto()
    ++ciclo; ocupado = false; pon('quieto'); oculta(); burbuja.classList.remove('zzz'); caida = null
    if (calmo) { modo = dest; pos = meta(dest); vj = null; return }
    const to = meta(dest), dist = Math.hypot(to.x - pos.x, to.y - pos.y), vuelo = Math.min(950, Math.max(520, 400 + dist * 0.45))
    vj = { t0: performance.now(), dest, from: { ...pos }, vuelo, arco: Math.min(160, 50 + dist * 0.12) }
    modo = 'viaje'
  }
  // se acomoda en el marco cuando el hueco del personaje está cerca del centro de la pantalla y sale antes de desaparecer por un borde
  const quiere = () => {
    const r = ancla.getBoundingClientRect(), vh = innerHeight, cy = (r.top + r.bottom) / 2
    const dentro = modo === 'ancla' || (modo === 'viaje' && vj.dest === 'ancla')
    return dentro ? (cy > vh * 0.12 && cy < vh * 0.9) : (cy > vh * 0.3 && cy < vh * 0.7)
  }
  addEventListener('yo-vista', (e) => { vistaDock = e.detail })
  // si el visitante pone la música de fondo, la mascota se pone a escucharla
  addEventListener('musica', (e) => { if (e.detail && puedeActuar() && act !== 'foto') { musica(9000) } })

  // ---------- arrastrar con el ratón ----------
  let mov = 0
  lienzo.style.touchAction = 'none'
  lienzo.addEventListener('pointerdown', (e) => {
    if (modo !== 'rincon' || e.button > 0 || act === 'foto') return
    e.preventDefault(); try { lienzo.setPointerCapture(e.pointerId) } catch {} despierta(); ++ciclo; ocupado = true; oculta(); caida = null
    bola = null; arrastre = { id: e.pointerId, px: e.clientX, py: e.clientY, vx: 0, vy: 0, t: performance.now(), t0: performance.now(), inc: 0, hist: [[e.clientX, e.clientY, performance.now()]] }; mov = 0
  })
  lienzo.addEventListener('pointermove', (e) => {
    if (!arrastre || e.pointerId !== arrastre.id) return
    const ahora = performance.now(), dt = Math.max(1, ahora - arrastre.t)
    arrastre.vx = lerp(arrastre.vx, (e.clientX - arrastre.px) / dt, 0.35); arrastre.vy = lerp(arrastre.vy, (e.clientY - arrastre.py) / dt, 0.35); mov += Math.abs(e.clientX - arrastre.px) + Math.abs(e.clientY - arrastre.py)
    arrastre.px = e.clientX; arrastre.py = e.clientY; arrastre.t = ahora
    arrastre.hist.push([e.clientX, e.clientY, ahora]); while (arrastre.hist.length > 2 && ahora - arrastre.hist[0][2] > 110) arrastre.hist.shift()
  })
  const suelta = (e) => {
    if (!arrastre || e.pointerId !== arrastre.id) return
    // velocidad real de los últimos ~100 ms (si se detuvo antes de soltar, no hay lanzamiento)
    const h = arrastre.hist, a0 = h[0], a1 = h[h.length - 1], dtl = Math.max(8, a1[2] - a0[2])
    const vx = (a1[0] - a0[0]) / dtl, vy = (a1[1] - a0[1]) / dtl, quieta = performance.now() - arrastre.t > 90
    casaX = limiteX(pos.x, pos.s); arrastre = null
    const v = Math.hypot(vx, vy)
    if (!quieta && v > 0.7 && !calmo) { // ¡lanzado! se hace bola y rebota por la pantalla
      const r = 29 * pos.s
      bola = { x: pos.x + (CW / 2) * pos.s, y: pos.y + (SUELO - 31) * pos.s, vx: lim(vx, -4, 4), vy: lim(vy, -4, 4), r, ang: 0, ax: 1, ay: 1, v0: v, golpes: 0 }
      pon('bola'); oculta(); return
    }
    if (pos.y < rincon().y - 2) caida = { vy: 0, aterrizado: 0 }; else { ocupado = false; pon('quieto') }
  }
  lienzo.addEventListener('pointerup', suelta); lienzo.addEventListener('pointercancel', suelta)

  // pose según la acción en curso (en el libro y en la esquina)
  function poseAccion(ahora, resp) {
    const t = ahora - actT, ojo = guiño === 1 ? 'cerrados' : guiño === 2 ? 'guiño' : 'abiertos'
    if (act === 'habla') return pinta({ bob: resp, boca: Math.floor(ahora / 150) % 2 ? 'abierta' : 'ninguna', cab: Math.sin(ahora / 400) * 0.05 })
    if (act === 'saluda') return pinta({ bob: resp, boca: Math.floor(ahora / 150) % 2 ? 'abierta' : 'sonrisa', ojos: 'feliz', brazoD: 2.5 + Math.sin(ahora / 110) * 0.45, cab: 0.06 })
    if (act === 'salta') {
      let o
      if (t < 140) o = { agacha: t / 140, ojos: 'feliz' }
      else if (t < 690) { const p = (t - 140) / 550; o = { alto: Math.sin(Math.PI * p) * 36, aire: 1, brazoI: 2.5, brazoD: 2.5, ojos: 'feliz', boca: 'abierta' } }
      else o = { agacha: Math.max(0, 0.9 - (t - 690) / 160), ojos: 'feliz', boca: 'sonrisa' }
      return pinta(o)
    }
    if (act === 'musica') { // con los audífonos: ojos cerrados, cabeza al ritmo y golpecito con el pie
      const b = Math.sin(ahora / 260)
      return pinta({ bob: resp, ojos: Math.floor(ahora / 3000) % 3 === 2 ? 'feliz' : 'cerrados', boca: 'sonrisa', cab: calmo ? 0 : b * 0.12, golpe: calmo ? 0 : Math.max(0, Math.sin(ahora / 130)), brazoI: calmo ? 0 : 0.18 + b * 0.18, brazoD: calmo ? 0 : 0.18 - b * 0.18 }, 'notas')
    }
    if (act === 'baila') {
      const b = Math.sin(ahora / 170)
      return pinta({ alto: calmo ? 0 : Math.abs(b) * 7, aire: Math.abs(b) * 0.4, brazoI: 0.3 + Math.max(0, b) * 2.4, brazoD: 0.3 + Math.max(0, -b) * 2.4, ojos: 'feliz', boca: 'abierta', cab: b * 0.1, incl: calmo ? 0 : b * 0.08 }, 'notas')
    }
    if (act === 'risa') return pinta({ bob: resp, ojos: 'feliz', boca: 'abierta', incl: calmo ? 0 : Math.sin(ahora / 45) * 0.06, cab: Math.sin(ahora / 70) * 0.08, brazoI: 0.6, brazoD: 0.6 })
    if (act === 'foto') { // sube el teléfono al pecho (como en la foto real), lo sostiene y lo baja contento
      const sube = ease(lim(t / 450, 0, 1)), baja = ease(lim((t - 1750) / 350, 0, 1))
      if (t < 1750) return pinta({ bob: resp * 0.5, objeto: 'movil', brazoD: -1.69 * sube, ojos: t > 1100 && t < 1350 ? 'cerrados' : 'abiertos', boca: 'sonrisa' })
      return pinta({ bob: resp, objeto: baja < 1 ? 'movil' : null, brazoD: -1.69 * (1 - baja) + (baja >= 1 ? 1.2 + Math.sin(ahora / 300) * 0.15 : 0), ojos: 'feliz', boca: 'sonrisa', cab: 0.05 })
    }
    if (act === 'estrellado') { // aplastado contra el suelo, luego sentado y mareado
      if (t < 380) return pinta({ agacha: 2.6 - (t / 380) * 0.8, ojos: 'mareado', boca: 'o', brazoI: 1.2, brazoD: 1.2 }, 'estrellas')
      const u = ease(lim((t - 380) / 300, 0, 1))
      return pinta({ sentado: u, ojos: 'mareado', boca: 'o', cab: Math.sin(ahora / 200) * 0.12, incl: Math.sin(ahora / 260) * 0.05 }, 'estrellas')
    }
    if (act === 'enojado') return pinta({ bob: resp, ojos: 'enojado', boca: Math.floor(ahora / 150) % 2 ? 'abierta' : 'o', brazoI: -0.45, brazoD: -0.45, cab: Math.sin(ahora / 90) * 0.04 }, 'estrellas')
    if (act === 'aterriza') { const u = lim(t / 600, 0, 1); return pinta({ agacha: (1 - u) * 1.1, ojos: 'feliz', boca: 'sonrisa', brazoI: 2.2 * (1 - u), brazoD: 2.2 * (1 - u) }) }
    if (act === 'duerme') { const u = lim(t / 700, 0, 1), hondo = lim((t - 9000) / 6000, 0, 1); return pinta({ sentado: ease(u), ojos: 'dormido', boca: 'o', bob: resp * 0.6, cab: 0.1 + hondo * 0.22 + Math.sin(ahora / 1400) * 0.04 }, 'zzz') }
    return pinta({ bob: resp, ojos: ojo, boca: 'ninguna' })
  }

  // ---------- bucle de animación ----------
  let anterior = performance.now()
  const frame = (ahora) => {
    const dtf = Math.min(50, ahora - anterior); anterior = ahora
    if (!arrastre && !bola) {
      const q = quiere()
      if (modo === 'rincon' && q) viaja('ancla')
      else if (modo === 'ancla' && !q) viaja('rincon')
      else if (modo === 'viaje' && vj && (vj.dest === 'ancla') !== q) viaja(q ? 'ancla' : 'rincon')
    }
    const resp = calmo ? 0 : Math.sin(ahora / 640)

    if (modo === 'ancla') {
      pos = enAncla()
      if (act !== 'quieto' && act !== 'duerme') poseAccion(ahora, resp) // de frente mientras hace algo
      else pinta({ vista: vistaDock, anda: calmo ? 0 : 1, fase: ahora / 125, bob: 0 })
    } else if (modo === 'rincon') {
      if (arrastre) {
        arrastre.vx *= 0.94
        pos = { x: limiteX(arrastre.px - CW * pos.s / 2, pos.s), y: lim(arrastre.py - 26 * pos.s, -20, innerHeight - (CH - 6) * pos.s), s: pos.s }
        const movido = Math.abs(arrastre.vx) > 0.2
        pinta({ cuelga: 1, brazoI: 2.7 + Math.sin(ahora / 120) * 0.12, brazoD: 2.7 - Math.sin(ahora / 120) * 0.12, aire: 0.5, alto: 2, incl: lim(arrastre.vx * 0.32, -0.5, 0.5) + Math.sin(ahora / 260) * 0.04,
          ojos: movido ? 'feliz' : 'asombro', boca: movido ? 'abierta' : 'o', cab: lim(arrastre.vx * 0.1, -0.2, 0.2) }, 'cursor')
      } else if (bola) {
        const b = bola, s = pos.s, suelo = rincon().y + (SUELO - 31) * s, dt = dtf
        b.vy += 0.0026 * dt; b.x += b.vx * dt; b.y += b.vy * dt
        b.ax += (1 - b.ax) * Math.min(1, dt / 70); b.ay += (1 - b.ay) * Math.min(1, dt / 70)
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.72; b.ax = 0.75; b.ay = 1.2 }
        if (b.x > innerWidth - b.r) { b.x = innerWidth - b.r; b.vx = -Math.abs(b.vx) * 0.72; b.ax = 0.75; b.ay = 1.2 }
        if (b.y < b.r + 4) { b.y = b.r + 4; b.vy = Math.abs(b.vy) * 0.6 }
        let fin = null
        if (b.y >= suelo) {
          b.y = suelo
          const golpe = b.vy
          if (b.golpes === 0 && (golpe > 1.6 || b.v0 > 2.4)) fin = 'estrellado' // primer golpe muy fuerte
          else if (golpe > 0.22) { b.vy = -golpe * 0.52; b.vx *= 0.8; b.ax = 1.25; b.ay = 0.72; b.golpes++ }
          else { b.vy = 0; b.vx *= Math.max(0, 1 - 0.004 * dt); if (Math.abs(b.vx) < 0.06) fin = 'aterriza' }
        }
        b.ang += (b.vx >= 0 ? 1 : -1) * Math.max(Math.abs(b.vx), Math.hypot(b.vx, b.vy) * 0.6) * dt / b.r
        pos = { x: b.x - (CW / 2) * s, y: b.y - (SUELO - 31) * s, s }
        if (fin) { bola = null; casaX = limiteX(pos.x, s); pos = { ...rincon() }; if (fin === 'estrellado') estrellado(); else aterriza(); poseAccion(ahora, resp) }
        else pinta({ bola: 1, ang: b.ang, ax: b.ax, ay: b.ay })
      } else if (caida) {
        const suelo = rincon().y
        if (caida.aterrizado) { pos = { ...rincon(), x: limiteX(pos.x, pos.s) }; const u = lim((ahora - caida.aterrizado) / 220, 0, 1); pinta({ agacha: 1 - u * 0.6, ojos: 'feliz', boca: 'sonrisa' }); if (u >= 1) { caida = null; ocupado = false; pon('quieto') } }
        else { caida.vy += 0.0022 * dtf; pos.y += caida.vy * dtf; pinta({ aire: 1, alto: 2, brazoI: 2.4, brazoD: 2.4, ojos: 'asombro', boca: 'o' }); if (pos.y >= suelo) { pos.y = suelo; caida.aterrizado = ahora } }
      } else {
        pos = rincon(); poseAccion(ahora, resp)
      }
    } else if (modo === 'viaje') {
      const dt = ahora - vj.t0, A = 120, C = 170, to = meta(vj.dest)
      if (dt < A) { pos = { ...vj.from }; pinta({ agacha: dt / A, ojos: 'feliz' }) }
      else if (dt < A + vj.vuelo) {
        const p = (dt - A) / vj.vuelo, e = ease(p)
        pos = { x: lerp(vj.from.x, to.x, e), y: lerp(vj.from.y, to.y, e) - Math.sin(Math.PI * p) * vj.arco, s: lerp(vj.from.s, to.s, e) }
        pinta({ aire: 1, alto: 2, brazoI: 2.2, brazoD: 2.2, ojos: 'feliz', boca: 'abierta' })
      } else if (dt < A + vj.vuelo + C) { pos = { ...to }; pinta({ agacha: 0.8 - ((dt - A - vj.vuelo) / C) * 0.5, ojos: 'feliz', boca: 'sonrisa' }) }
      else { modo = vj.dest; vj = null; pos = meta(modo); pon('quieto') }
    }
    aplica(); cont.style.visibility = 'visible'
    requestAnimationFrame(frame)
  }

  // ---------- comentarios por sección ----------
  const sec = [...document.querySelectorAll('main section[id]')], vistas = new Set()
  let actual = ''
  const mira = () => {
    const mid = innerHeight * 0.45; let id = ''
    for (const s of sec) { const r = s.getBoundingClientRect(); if (r.top < mid && r.bottom > mid) id = s.id }
    if (id && id !== actual) { actual = id; if (!vistas.has(id) && DICHOS[id] && Date.now() - ultimaCharla > 5000 && !ocupado && modo === 'rincon') { vistas.add(id); ultimaCharla = Date.now(); habla(DICHOS[id][0]) } }
  }
  let pend = false
  addEventListener('scroll', () => { despierta(); if (!pend) { pend = true; setTimeout(() => { pend = false; mira() }, 350) } }, { passive: true })
  addEventListener('pointermove', (e) => { raton.x = e.clientX; raton.y = e.clientY; raton.t = performance.now(); if (act === 'duerme') despierta(); ultimaActividad = Date.now() }, { passive: true })
  lienzo.addEventListener('click', async () => {
    if (!(modo === 'rincon' || modo === 'ancla') || mov > 6) { mov = 0; return }
    if (act === 'foto') return // deja terminar la foto
    despierta()
    // tres clics seguidos = cosquillas
    const ahora = Date.now(); toques = [...toques.filter((x) => ahora - x < 1300), ahora]
    if (toques.length >= 3) { toques = []; cosquillas(); return }
    clics++
    const enLibro = modo === 'ancla', propias = enLibro ? DICHOS.tecnologias : [...(DICHOS[actual] ?? []).slice(1), ...AL_AZAR]
    const m = propias[Math.floor(Math.random() * propias.length)]
    if (clics === 2 && !fotoVista) { foto(); return } // la segunda vez siempre enseña la foto
    const r = Math.random()
    if (r < 0.2) foto()
    else if (r < 0.34) musica()
    else if (r < 0.5) baila()
    else { salta(); await espera(800); habla(m) }
  })
  setInterval(() => {
    if (modo !== 'rincon' || arrastre || caida || bola) return
    const quieto = Date.now() - ultimaActividad
    if (!ocupado && act !== 'duerme' && quieto > 60000) duerme()
    else if (!ocupado && act !== 'duerme' && quieto > 14000 && Date.now() - ultimaCharla > 20000) { ultimaCharla = Date.now(); if (cola++ % 2 === 0) musica(22000); else habla(AL_AZAR[Math.floor(cola / 2) % AL_AZAR.length]) }
  }, 4000)

  // ---------- arranque ----------
  if (quiere()) { modo = 'ancla'; pos = enAncla() }
  cont.hidden = false; requestAnimationFrame(frame)
  if (modo === 'rincon') { await espera(1800); if (modo === 'rincon' && !arrastre) { ultimaCharla = Date.now(); habla(SALUDO, { saluda: true }) } }
}
if (!window.__sinMascota) iniciar().catch((e) => console.warn('Mascota no disponible', e))
