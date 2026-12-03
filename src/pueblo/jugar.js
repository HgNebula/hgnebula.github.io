// Modo jugar: el fondo pasa a ser un juego. Caminas con el granjero por el pueblo, entras a mi casa
// y cada rincón (escritorios, recetario, chimenea, ropero, teléfono) abre una parte del portafolio.
const raiz = document.documentElement
const hud = document.getElementById('hud'), aviso = document.getElementById('aviso'), libro = document.getElementById('libro')
const libroT = document.getElementById('libro-t'), libroC = libro.querySelector('.libro-c')
let activo = false, abierto = false, cerca = null, volverA = 0, tAviso = 0
const G = () => window.__granja

// ---------- contenido: se toma de las secciones de la página (una sola fuente) ----------
const limpia = (n) => {
  const c = n.cloneNode(true); c.classList.remove('marco', 'grande', 'centro')
  for (const e of [c, ...c.querySelectorAll('[data-anim],[data-e],[id],[style]')]) { e.removeAttribute('data-anim'); e.removeAttribute('data-e'); e.removeAttribute('id'); e.style.removeProperty('--d') }
  return c
}
const CONTENIDO = {
  servicios: () => { const d = document.createElement('div'); d.className = 'menu'; document.querySelectorAll('#servicios article').forEach((a) => d.append(limpia(a))); return ['Recetario de servicios', d] },
  'proyecto-0': () => ['Proyecto', limpia(document.querySelectorAll('#proyectos .proyecto')[0])],
  'proyecto-1': () => ['Proyecto', limpia(document.querySelectorAll('#proyectos .proyecto')[1])],
  'proyecto-2': () => ['Proyecto de trabajo', limpia(document.querySelectorAll('#proyectos .rejilla.dos article')[0])],
  'proyecto-3': () => ['Proyecto de trabajo', limpia(document.querySelectorAll('#proyectos .rejilla.dos article')[1])],
  'sobre-mi': () => ['Sobre mí', limpia(document.querySelectorAll('#sobre-mi .marco')[0])],
  tecnologias: () => ['Mi equipo', limpia(document.querySelectorAll('#sobre-mi .marco')[1])],
  contacto: () => ['Contacto', limpia(document.querySelector('#contacto .marco'))],
}
const VERBO = { servicios: 'Leer', 'sobre-mi': 'Mirar', tecnologias: 'Abrir', contacto: 'Llamar', vecino: 'Hablar', cerrada: 'Tocar' }

// ---------- avisos (abajo al centro) ----------
function muestraAviso(titulo, texto, ms = 0) {
  aviso.querySelector('b').textContent = titulo; aviso.querySelector('span').textContent = texto
  aviso.hidden = false; clearTimeout(tAviso); if (ms) tAviso = setTimeout(() => { aviso.hidden = true; pintaCerca() }, ms)
}
const tecla = () => (matchMedia('(pointer: coarse)').matches ? 'Toca A' : 'E')
function pintaCerca() {
  if (abierto) return
  if (!cerca) { aviso.hidden = true; return }
  if (cerca.id === 'puerta') return muestraAviso(cerca.titulo, cerca.texto)
  muestraAviso(cerca.titulo, `${tecla()} · ${VERBO[cerca.id] || 'Ver'}`)
}
addEventListener('granja:cerca', (e) => { cerca = e.detail; pintaCerca() })
addEventListener('granja:abrir', (e) => {
  const p = e.detail
  if (p.id === 'vecino' || p.id === 'cerrada') return muestraAviso(p.titulo, p.texto, 3500)
  const f = CONTENIDO[p.id]; if (!f) return
  const [titulo, nodo] = f()
  libroT.textContent = titulo; libroC.replaceChildren(nodo)
  abierto = true; libro.hidden = false; aviso.hidden = true; G().control.quieto = true
  libroC.scrollTop = 0; libro.querySelector('.cerrar').focus()
})
function cierraLibro() { abierto = false; libro.hidden = true; G().control.quieto = false; pintaCerca() }
libro.querySelector('.cerrar').addEventListener('click', cierraLibro)

// ---------- entrar / salir ----------
async function activar() {
  if (activo || !G()) return
  activo = true; volverA = scrollY
  raiz.classList.add('jugando'); hud.hidden = false
  await G().jugar(true)
  muestraAviso('Modo jugar', matchMedia('(pointer: coarse)').matches ? 'Usa las flechas de la pantalla. Mi casa es la de la granja.' : 'Flechas o WASD para caminar. Mi casa es la de la granja.', 5000)
}
async function desactivar() {
  if (!activo) return
  activo = false; if (abierto) cierraLibro()
  Object.assign(G().control, { x: 0, y: 0, accion: false, quieto: false })
  await G().jugar(false)
  raiz.classList.remove('jugando'); hud.hidden = true; aviso.hidden = true
  scrollTo({ top: volverA, behavior: 'instant' })
}
document.querySelectorAll('[data-jugar]').forEach((b) => b.addEventListener('click', activar))
document.getElementById('salir').addEventListener('click', desactivar)

// ---------- teclado ----------
const DIRS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }
const pulsadas = new Set()
const recalcula = () => { let x = 0, y = 0; for (const k of pulsadas) { const d = DIRS[k] || PAD[k]; if (d) { x += d[0]; y += d[1] } } Object.assign(G().control, { x, y }) }
addEventListener('keydown', (e) => {
  if (!activo) return
  if (e.code === 'Escape') { e.preventDefault(); abierto ? cierraLibro() : desactivar(); return }
  if (abierto) { if (e.code === 'KeyE') { e.preventDefault(); cierraLibro() } return }
  if (DIRS[e.code]) { e.preventDefault(); pulsadas.add(e.code); recalcula() }
  else if (['KeyE', 'Space', 'Enter'].includes(e.code) && !e.repeat) { e.preventDefault(); G().control.accion = true }
})
addEventListener('keyup', (e) => { if (pulsadas.delete(e.code)) recalcula() })
addEventListener('blur', () => { pulsadas.clear(); if (activo) recalcula() })

// ---------- controles táctiles ----------
const PAD = { arr: [0, -1], aba: [0, 1], izq: [-1, 0], der: [1, 0] }
document.querySelectorAll('#pad [data-d]').forEach((b) => {
  const k = b.dataset.d
  const on = (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); pulsadas.add(k); recalcula() }
  const off = () => { pulsadas.delete(k); recalcula() }
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off)
})
document.getElementById('pad-a').addEventListener('pointerdown', (e) => { e.preventDefault(); if (abierto) cierraLibro(); else G().control.accion = true })
