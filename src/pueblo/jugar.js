// Modo jugar: el fondo pasa a ser un juego. Caminas con el granjero por el pueblo, entras a mi casa
// y cada rincón (escritorios, recetario, chimenea, ropero, teléfono) abre una parte del portafolio.
import { conversa, dialogoAbierto, avanzaDialogo, cierraDialogo } from './dialogo.js'
import { bienvenida, charlaNathaly } from './charlas.js'
import { retrato } from './personajes.js'
import { retratoVecino } from './vecinos-retrato.js'
import { API, reporta } from './vecinos.js'
import { hojaFR, recorte } from './ui.js'
import { muestraTitulo, ocultaTitulo } from './titulos.js'
import { creaPC } from './pc.js'
import { apaga as apagaOnline, abreRueda, cierraRueda, ruedaAbierta, enfocaChat, enLinea } from './online.js'
const raiz = document.documentElement
// las instrucciones del modo jugar se cierran con su × o con H (y se recuerda en este navegador)
const ayuda = document.getElementById('ayuda')
function ponAyuda(ver) { ayuda.hidden = !ver; try { localStorage.setItem('pueblo.ayudaOculta', ver ? '' : '1') } catch { /* sin almacenamiento */ } }
ayuda.querySelector('.ayuda-x').addEventListener('click', () => ponAyuda(false))
try { if (localStorage.getItem('pueblo.ayudaOculta')) ayuda.hidden = true } catch { /* sin almacenamiento */ }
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
  'sobre-mi': () => ['Sobre mí', limpia(document.querySelectorAll('#sobre-mi .marco')[0])],
  tecnologias: () => ['Mi equipo', limpia(document.querySelectorAll('#sobre-mi .marco')[1])],
  contacto: () => ['Contacto', limpia(document.querySelector('#contacto .marco'))],
}
const KIRARA = ['Prrr... ronronea feliz.', 'Te mira con sus ojitos azules y parpadea lento.', 'Se estira y se deja acariciar la cabecita.', 'Mrrau. Parece que le caes bien.']
const VERBO = { servicios: 'Leer', 'sobre-mi': 'Mirar', tecnologias: 'Abrir', contacto: 'Llamar', vecino: 'Hablar', cerrada: 'Tocar', nathaly: 'Hablar', kirara: 'Acariciar', cosa: 'Mirar' }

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
  muestraAviso(cerca.titulo, `${tecla()} · ${cerca.verbo || VERBO[cerca.id] || 'Ver'}`)
}
addEventListener('granja:cerca', (e) => { cerca = e.detail; pintaCerca() })
addEventListener('granja:mensaje', (e) => muestraAviso(e.detail.titulo, e.detail.texto, 2400))
addEventListener('granja:recoge', (e) => { muestraAviso('+1 ' + e.detail.nombre, `Llevas ${e.detail.n} en el inventario`, 1600); pintaInv() })
addEventListener('granja:inv', () => pintaInv())
addEventListener('granja:abrir', (e) => {
  const p = e.detail
  // vecino creado por un visitante: conversa con su retrato (armado con lo que eligió) y su frase
  if (p.id === 'vecino' && p.g?.vecino) { const g = p.g, voz = 'v' + ([...g.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 4); return hablaCon(g.id, [{ quien: g.id, nombre: g.nombre || 'Vecino', retrato: retratoVecino(g.vecino), voz, cara: 'feliz', texto: p.texto, reporta: !g.mio && API ? (motivo) => reporta(g.id.slice(2), motivo) : null }]) }
  if (p.id === 'vecino' || p.id === 'cerrada') return muestraAviso(p.titulo, p.texto, 3500)
  if (p.id === 'nathaly') return hablaCon('nathaly', charlaNathaly())
  if (p.id === 'kirara') return muestraAviso('Kirara', KIRARA[Math.floor(Math.random() * KIRARA.length)], 2600)
  if (p.id === 'cosa') return hablaCon(null, p.lineas).then(() => p.alFin?.()) // alFin: lo que pasa al terminar de leer (p. ej. empieza la misión)
  if (p.id === 'pc') return abrePanel(() => pc.abre(p.proyecto), () => pc.escape()) // la computadora: escritorio con los proyectos
  if (p.id === 'tecnologias' && document.getElementById('equipo')) return abrePanel(abreEquipo) // la estantería: sale el libro 3D
  const f = CONTENIDO[p.id]; if (!f) return
  const [titulo, nodo] = f()
  libroT.textContent = titulo; libroC.replaceChildren(nodo)
  abierto = true; libro.hidden = false; aviso.hidden = true; G().control.quieto = true
  libroC.scrollTop = 0; libro.querySelector('.cerrar').focus()
})
// conversación con un personaje con nombre: se detiene a Darlan y el otro lo mira mientras hablan
async function hablaCon(id, lineas) {
  const o = G().gente.find((g) => g.id === id)
  aviso.hidden = true; G().control.quieto = true; if (o) o.conversa = true
  await conversa(lineas)
  if (o) o.conversa = false
  if (activo) { G().control.quieto = false; pintaCerca() }
}
function cierraLibro() { if (cierreExtra) { const f = cierreExtra; cierreExtra = escExtra = null; f() } abierto = false; libro.hidden = true; G().control.quieto = false; pintaCerca() }
// paneles propios (la computadora, el libro de la estantería): abrir devuelve cómo cerrarlo; esc, si consume la tecla (p. ej. cierra una ventana)
let cierreExtra = null, escExtra = null
function abrePanel(abrir, esc = null) { abierto = true; aviso.hidden = true; G().control.quieto = true; cierreExtra = abrir(); escExtra = esc }
const pc = creaPC({ limpia, alCerrar: () => cierraLibro() })
// «Mi equipo» de la página pasa a primer plano (el mismo nodo, con su libro 3D y sus botones) y al cerrar vuelve a su lugar
function abreEquipo() {
  const eq = document.getElementById('equipo'), marca = document.createComment('equipo')
  eq.before(marca)
  const capa = document.createElement('div'); capa.className = 'eq-modal'
  capa.setAttribute('role', 'dialog'); capa.setAttribute('aria-modal', 'true'); capa.setAttribute('aria-label', 'Mi equipo: tecnologías con las que trabajo')
  const x = document.createElement('button'); x.type = 'button'; x.className = 'cerrar'; x.setAttribute('aria-label', 'Guardar el libro'); x.textContent = '✕'
  x.addEventListener('click', () => cierraLibro())
  capa.addEventListener('click', (e) => { if (e.target === capa) cierraLibro() })
  capa.append(eq, x); hud.append(capa); x.focus()
  import('./libro3d.js').then((m) => m.monta(eq)?.presenta()).catch(() => {})
  // donde en la página se para ORI: Darlan frente a su casa (estación, hora y clima de las cintas); las flechas lo giran
  const ancla = eq.querySelector('#yo-ancla'), mini = document.createElement('canvas')
  mini.className = 'yo-mini'; mini.width = 48; mini.height = 56; mini.setAttribute('aria-hidden', 'true'); ancla?.append(mini)
  let dir = 'abajo', andaHasta = 0, raf = 0, ult = 0
  const vista = (e) => { dir = e.detail; andaHasta = performance.now() + 1200 } // al girarlo da unos pasitos en el sitio
  addEventListener('yo-vista', vista)
  const pinta = (ahora) => { raf = requestAnimationFrame(pinta); if (ahora - ult < 70) return; ult = ahora; G().fotoPueblo?.(mini, { dir, anda: ahora < andaHasta }) }
  raf = requestAnimationFrame(pinta)
  return () => { cancelAnimationFrame(raf); removeEventListener('yo-vista', vista); mini.remove(); marca.replaceWith(eq); capa.remove(); eq.__libro3d?.vuelve() }
}
libro.querySelector('.cerrar').addEventListener('click', cierraLibro)

// ---------- HUD del personaje: retrato de Darlan, vida (corazones) y energía (baja al correr) ----------
const hudPj = document.getElementById('hud-pj')
let hudListo = false, rafHud = 0
async function montaHud() {
  if (hudListo) return
  hudListo = true
  try {
    const [barras, cara] = await Promise.all([hojaFR('Bars.png'), retrato('darlan')])
    const st = raiz.style, url = (c) => `url(${c.toDataURL()})`
    st.setProperty('--corazon', url(recorte(barras, 0, 0, 16, 16))); st.setProperty('--corazon-m', url(recorte(barras, 16, 0, 16, 16))); st.setProperty('--corazon-v', url(recorte(barras, 32, 0, 16, 16)))
    st.setProperty('--barra', url(recorte(barras, 0, 96, 48, 16))); st.setProperty('--barra-v', url(recorte(barras, 144, 96, 48, 16)))
    hudPj.querySelector('canvas').getContext('2d').drawImage(cara.limpia, 0, 0, 64, 64, 0, 0, 64, 64)
  } catch (e) { console.warn('HUD sin arte', e) }
}
let vidaPintada = -1
function pintaHud() {
  const J = G()?.juego; if (!J) return
  const vida = J.vida ?? 10
  if (vida !== vidaPintada) { // 5 corazones = 10 medios
    vidaPintada = vida; const v = hudPj.querySelector('.hp-vida')
    v.replaceChildren(...Array.from({ length: 5 }, (_, i) => { const e = document.createElement('i'); if (vida < i * 2 + 1) e.className = 'vacio'; else if (vida < i * 2 + 2) e.className = 'medio'; return e }))
    v.setAttribute('aria-label', `Vida: ${vida / 2} de 5 corazones`)
  }
  const barraE = hudPj.querySelector('.hp-energia'); barraE.style.setProperty('--e', (J.energia ?? 1).toFixed(3)); barraE.classList.toggle('agotado', !!J.agotado) // agotado: solo camina hasta recuperar
  if (activo) rafHud = requestAnimationFrame(pintaHud)
}

// ---------- inventario: herramientas (1-5) y lo que vas recogiendo; «Bichos» y «Pescado» abren su colección ----------
const invEl = document.getElementById('mochila'), CASILLAS = 8
let invListo = false
async function montaInv() {
  if (invListo) return
  invListo = true
  try {
    const hoja = await hojaFR('Inventory/inventory.png'), st = raiz.style, url = (c) => `url(${c.toDataURL()})`
    st.setProperty('--mochila-casilla', url(recorte(hoja, 7, 9, 18, 18))); st.setProperty('--mochila-casilla-sel', url(recorte(hoja, 7, 41, 18, 18)))
    // en pantallas con mouse: la barra de madera del pack con sus 8 casillas (Inventory/Slots.png); en el celular siguen sueltas en columna
    const barra = await hojaFR('Inventory/Slots.png').catch(() => null)
    if (barra) { st.setProperty('--mochila-barra', url(recorte(barra, 6, 249, 165, 28))); invEl.classList.add('barra') }
  } catch (e) { console.warn('Inventario sin arte', e) }
  invEl.replaceChildren(...Array.from({ length: CASILLAS }, (_, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'casilla'
    b.append(Object.assign(document.createElement('canvas'), { width: 16, height: 16 }), document.createElement('b'), Object.assign(document.createElement('small'), { textContent: i + 1 }))
    b.addEventListener('click', () => { const k = claveCasilla(i); if (COLECCIONES.includes(k)) abreColeccion(k); else G().elige(i) })
    return b
  }))
  pintaInv()
}
const COLECCIONES = ['bichos', 'pescado']
function claveCasilla(i) { const g = G(); return [...g.HERRAMIENTAS.map((h) => h.k), ...g.inv.orden][i] }
// libro con todas las especies: lo atrapado con su ícono y cuántos llevas; lo que falta, como silueta y «???»
function abreColeccion(tipo) {
  const c = G().coleccion?.(tipo); if (!c) return
  const rejilla = document.createElement('div'); rejilla.className = 'coleccion'
  for (const e of c.lista) {
    const f = document.createElement('figure'), cv = Object.assign(document.createElement('canvas'), { width: 16, height: 16 }), x = cv.getContext('2d')
    if (e.ic?.img) { x.imageSmoothingEnabled = false; x.drawImage(e.ic.img, e.ic.sx, e.ic.sy, 16, 16, 0, 0, 16, 16); if (!e.n) { x.globalCompositeOperation = 'source-in'; x.fillStyle = '#4a3a33'; x.fillRect(0, 0, 16, 16) } }
    const cap = document.createElement('figcaption'); cap.textContent = e.n ? `${e.nombre}${e.n > 1 ? ' ×' + e.n : ''}` : '???'
    if (!e.n) f.classList.add('falta'); if (e.rz >= 2) f.classList.add('rara')
    f.append(cv, cap); rejilla.append(f)
  }
  const hay = c.lista.filter((e) => e.n).length
  libroT.textContent = `${c.titulo} (${hay} de ${c.lista.length})`; libroC.replaceChildren(rejilla)
  abierto = true; libro.hidden = false; aviso.hidden = true; G().control.quieto = true
  libroC.scrollTop = 0; libro.querySelector('.cerrar').focus()
}
function pintaInv() {
  const g = G(); if (!g?.inv || !invEl.children.length) return
  const { inv, HERRAMIENTAS, ITEMS } = g, claves = [...HERRAMIENTAS.map((h) => h.k), ...inv.orden].slice(0, CASILLAS)
  ;[...invEl.children].forEach((b, i) => {
    const k = claves[i], ic = k && g.icono(k), cx = b.querySelector('canvas').getContext('2d'), herr = i < HERRAMIENTAS.length
    cx.clearRect(0, 0, 16, 16); if (ic?.img) { cx.imageSmoothingEnabled = false; cx.drawImage(ic.img, ic.sx, ic.sy, 16, 16, 0, 0, 16, 16) }
    b.querySelector('b').textContent = !herr && k ? inv.items[k] : ''
    const nombre = herr ? HERRAMIENTAS[i].nombre : k ? ITEMS[k]?.nombre : ''
    b.title = nombre ? `${nombre}${herr ? ' (' + (i + 1) + ')' : ''}` : 'Vacío'; b.setAttribute('aria-label', b.title)
    b.classList.toggle('sel', herr && inv.sel === i); b.setAttribute('aria-pressed', String(herr && inv.sel === i)); b.disabled = !herr && !COLECCIONES.includes(k)
  })
}

// ---------- entrar / salir ----------
async function activar() {
  if (activo) return
  // pulsado mientras la granja aún carga: se espera a que esté lista (antes se ignoraba o rompía y solo quedaba el fondo)
  if (!G() || !document.documentElement.classList.contains('mundo-listo')) {
    if (activar.esperando) return
    activar.esperando = true
    await new Promise((ok) => addEventListener('granja:lista', ok, { once: true }))
    activar.esperando = false
    if (activo || !G()) return
  }
  activo = true; volverA = scrollY
  raiz.classList.add('jugando'); hud.hidden = false
  montaHud(); montaInv(); cancelAnimationFrame(rafHud); rafHud = requestAnimationFrame(pintaHud)
  await G().jugar(true)
  if (!dialogoAbierto()) { G().control.quieto = true; await conversa(bienvenida(matchMedia('(pointer: coarse)').matches)); if (activo) { G().control.quieto = false; pintaCerca() } }
  if (activo) muestraTitulo('pueblo') // tarjeta del Pueblo: justo después del saludo de Darlan
}
async function desactivar() {
  if (!activo) return
  activo = false; if (abierto) cierraLibro(); cierraDialogo(); apagaOnline(); ocultaTitulo()
  Object.assign(G().control, { x: 0, y: 0, accion: false, quieto: false, corre: false })
  await G().jugar(false)
  raiz.classList.remove('jugando'); hud.hidden = true; aviso.hidden = true
  scrollTo({ top: volverA, behavior: 'instant' })
}
document.querySelectorAll('[data-jugar]').forEach((b) => b.addEventListener('click', activar))
document.getElementById('salir').addEventListener('click', desactivar)

// ---------- teclado ----------
const stick = { x: 0, y: 0 } // joystick táctil (de -1 a 1)
const DIRS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }
const pulsadas = new Set()
const recalcula = () => {
  let x = stick.x, y = stick.y
  for (const k of pulsadas) { const d = DIRS[k]; if (d) { x += d[0]; y += d[1] } }
  Object.assign(G().control, { x, y })
}
addEventListener('keydown', (e) => {
  if (!activo || dialogoAbierto()) return
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return // escribiendo en el chat
  if (ruedaAbierta()) { if (e.code === 'Escape' || e.code === 'KeyQ') { e.preventDefault(); cierraRueda() } return }
  if (e.code === 'Escape') { e.preventDefault(); if (abierto && escExtra?.()) return; abierto ? cierraLibro() : desactivar(); return }
  // modo online: T para escribir, Q para la rueda de emojis
  if (!abierto && enLinea() && !e.repeat && (e.code === 'KeyT' || e.key === '/' || e.code === 'NumpadDivide') && enfocaChat()) { e.preventDefault(); return }
  if (!e.repeat && e.code === 'KeyH') { e.preventDefault(); ponAyuda(ayuda.hidden); return }
  if (!abierto && enLinea() && !e.repeat && e.code === 'KeyQ') { e.preventDefault(); abreRueda(); return }
  if (abierto) { if (e.code === 'KeyE') { e.preventDefault(); cierraLibro() } return }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { G().control.corre = true; return }
  // zoom: + acerca, - aleja (hasta la vista inicial); Ctrl/Cmd + queda para el zoom del navegador
  if (!e.ctrlKey && !e.metaKey && (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd')) { e.preventDefault(); G().zoom(1); return }
  if (!e.ctrlKey && !e.metaKey && (e.key === '-' || e.code === 'NumpadSubtract')) { e.preventDefault(); G().zoom(-1); return }
  if (/^Digit[1-8]$/.test(e.code)) { G().elige(Number(e.code.slice(5)) - 1); return }
  if (DIRS[e.code]) { e.preventDefault(); pulsadas.add(e.code); recalcula() }
  else if (['KeyE', 'Space', 'Enter'].includes(e.code) && !e.repeat) { e.preventDefault(); G().control.accion = true }
})
// con el ratón, el clic izquierdo sobre el mundo también usa la herramienta (como la E); los botones y paneles siguen igual
addEventListener('pointerdown', (e) => {
  if (!activo || abierto || e.button !== 0 || e.pointerType !== 'mouse' || dialogoAbierto()) return
  if (e.target.closest?.('button, a, input, textarea, select, label, dialog, form, [role="dialog"], [role="button"], [tabindex], canvas:not(#mundo)')) return // ni sobre la mascota
  G().control.accion = true
})
addEventListener('keyup', (e) => { if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { if (G()) G().control.corre = false; return } if (pulsadas.delete(e.code)) recalcula() })
addEventListener('blur', () => { pulsadas.clear(); stick.x = stick.y = 0; if (activo) { G().control.corre = false; recalcula() } })

// ---------- controles táctiles: joystick ----------
// El pomo sigue al dedo; la dirección es libre (diagonales incluidas) y la fuerza va de 0 a 1: poco = camina despacio,
// al borde = corre. Si el dedo se sale de la base, el pomo se queda en el borde y sigue apuntando hacia el dedo.
const stickEl = document.getElementById('stick'), pomo = document.getElementById('stick-pomo')
let dedo = null
function mueveStick(e) {
  const r = stickEl.getBoundingClientRect(), R = r.width / 2 - 14 // recorrido del pomo
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2)
  const d = Math.hypot(dx, dy)
  if (d > R) { dx *= R / d; dy *= R / d }
  pomo.style.transform = `translate(${dx}px, ${dy}px)`
  const f = Math.min(1, d / R), MUERTA = 0.18 // zona muerta en el centro para que no se mueva solo
  const k = f < MUERTA ? 0 : (f - MUERTA) / (1 - MUERTA) / (f || 1)
  stick.x = (dx / R) * k; stick.y = (dy / R) * k
  const corre = f > 0.92
  stickEl.classList.toggle('corre', corre)
  if (G()) G().control.corre = corre
  recalcula()
}
function sueltaStick() {
  dedo = null; stick.x = stick.y = 0; pomo.style.transform = ''
  stickEl.classList.remove('activo', 'corre')
  if (G()) { G().control.corre = false; recalcula() }
}
stickEl.addEventListener('pointerdown', (e) => {
  e.preventDefault(); if (dedo !== null) return
  dedo = e.pointerId; stickEl.setPointerCapture?.(e.pointerId); stickEl.classList.add('activo'); mueveStick(e)
})
stickEl.addEventListener('pointermove', (e) => { if (e.pointerId === dedo) { e.preventDefault(); mueveStick(e) } })
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) stickEl.addEventListener(ev, (e) => { if (e.pointerId === dedo) sueltaStick() })
document.getElementById('pad-a').addEventListener('pointerdown', (e) => { e.preventDefault(); if (dialogoAbierto()) avanzaDialogo(); else if (abierto) cierraLibro(); else G().control.accion = true })
