// Modo online (dentro de «Modo jugar»): los visitantes que se conectan se ven caminando en el pueblo de los demás,
// pueden escribir (con globo sobre la cabeza y un historial) y mandar emojis del pack con una rueda.
// - Entras con tu vecino (el de «Tu vecino», guardado en el servidor): los demás te ven con su aspecto y su nombre.
//   El dueño del pueblo (con la clave del panel de revisión guardada en este navegador) entra como Darlan.
// - Todo lo que escribe un visitante pasa en el servidor por el filtro de palabras y por la IA antes de llegar a nadie.
// - Cualquiera puede silenciar a otro (solo para sí) o reportar su vecino.
// Servidor: Durable Object «Sala» del Worker pueblo-api (websocket /en-vivo), ver pueblo-api/src/sala.js.
import { API } from './api.js'
import { miVecino, reporta } from './vecinos.js'
import { valida, aCapas, PERMITIDOS, limpiaTexto } from './vecinos-catalogo.js'
import { retratoVecino } from './vecinos-retrato.js'
import { retrato } from './personajes.js'
import { hojaFR, recorte } from './ui.js'
import { abreCreador } from './creador.js'

const G = () => window.__granja?.online
const raiz = document.documentElement
const MAX_TEXTO = 80, LOG_MAX = 40, GLOBO_MS = 6000
// rueda de emojis: caras del pack (columna, fila); sobre la cabeza sale la misma cara dentro del globo (fila + 7)
export const RUEDA = [
  [0, 0, 'Sonrisa'], [1, 0, 'Contento'], [5, 2, 'Risa'], [4, 1, 'Genial'], [8, 1, 'Sonrojado'], [0, 2, 'Bromista'],
  [3, 1, 'Triste'], [0, 3, 'Llorando'], [5, 4, 'Enojado'], [2, 5, 'Pregunta'], [3, 5, 'Exclamación'], [8, 6, 'Estrella'],
]
const MOTIVOS = {
  espera: 'Vas muy rápido: espera unos segundos antes de escribir otra vez.',
  caracteres: 'Solo se pueden usar letras, números y signos comunes.',
  palabra: 'Ese mensaje no se puede enviar en el pueblo.', enlace: 'No se pueden enviar enlaces ni contactos.', spam: 'Ese mensaje parece spam.',
  ia: 'Ese mensaje no se puede enviar en el pueblo.', revision: 'El chat no está disponible en este momento. Los emojis sí funcionan.',
  vecino: 'No encontré tu vecino en el servidor. Ábrelo en «Tu vecino» y guárdalo otra vez.', clave: 'La clave de administrador no es válida.',
  lleno: 'El pueblo está lleno en este momento. Prueba en un rato.', 'otra-pestana': 'Entraste en línea desde otra pestaña, así que esta se desconectó.',
}

// ---------- elementos ----------
const panel = document.getElementById('online'), boton = document.getElementById('boton-online')
const log = panel.querySelector('.ol-log'), form = panel.querySelector('form'), entrada = form.querySelector('input')
const cuenta = panel.querySelector('.ol-cuenta'), rueda = document.getElementById('rueda'), capa = document.getElementById('etiquetas')
const botonRueda = panel.querySelector('.ol-emo'), botonVer = panel.querySelector('.ol-ver')
// chat limpio: transparente; la caja de escribir solo aparece con «/» o T (en táctil, siempre) y los mensajes se desvanecen solos
const VISTO_MS = 12000
const ponOculto = (si) => { panel.classList.toggle('oculto', si); botonVer.setAttribute('aria-pressed', String(si)); botonVer.textContent = si ? 'Mostrar chat' : 'Ocultar chat'; try { localStorage.setItem('pueblo.chatOculto', si ? '1' : '') } catch { /* sin almacenamiento */ } }
botonVer.addEventListener('click', () => ponOculto(!panel.classList.contains('oculto')))
try { if (localStorage.getItem('pueblo.chatOculto')) ponOculto(true) } catch { /* sin almacenamiento */ }

let como = null // 'darlan' | 'vecino': con quién entra quien tiene las dos cosas (se vuelve a preguntar al salir de línea)
let ws = null, yo = null, activo = false, espera = 2000, ping = 0, tMov = 0, ultimo = '', raf = 0, reintento = 0
const jugadores = new Map() // id → { nombre, dueno, vecino, nodo, globo, tGlobo }
const silenciados = new Set()

const leeLocal = (k) => { try { return localStorage.getItem(k) } catch { return null } }
const llave = () => { try { const l = JSON.parse(leeLocal('pueblo.miLlave')); return l && typeof l.id === 'string' && typeof l.llave === 'string' ? l : null } catch { return null } }
const claveAdmin = () => leeLocal('pueblo.admin') || ''

// ---------- avisos breves del sistema en el historial ----------
function sistema(texto) { agrega({ texto, sistema: true }) }
function agrega({ id, nombre, texto, sistema: sis, dueno }) {
  const li = document.createElement('li')
  if (sis) { li.className = 'sis'; li.textContent = texto }
  else {
    const b = document.createElement('b'); b.textContent = nombre + ':'; if (dueno) b.className = 'dueno'
    li.append(b, ' ', texto)
    if (id && id !== yo?.id && !dueno) { // acciones sobre los demás visitantes
      const acc = document.createElement('span'); acc.className = 'ol-acc'
      const sil = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Silenciar' })
      sil.addEventListener('click', () => { silenciados.add(id); for (const n of log.querySelectorAll(`[data-id="${CSS.escape(id)}"]`)) n.remove(); sistema(`Silenciaste a ${nombre}. Ya no verás sus mensajes.`); quitaGlobo(id) })
      const rep = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Reportar' })
      rep.addEventListener('click', async () => { rep.disabled = true; try { await reporta(id, 'frase'); sistema(`Gracias. Revisaré el reporte sobre ${nombre}.`) } catch { sistema('No se pudo enviar el reporte.'); rep.disabled = false } })
      acc.append(sil, rep); li.append(acc); li.dataset.id = id
    }
  }
  log.append(li); setTimeout(() => li.classList.add('sale'), VISTO_MS - 800); setTimeout(() => li.classList.add('visto'), VISTO_MS)
  while (log.children.length > LOG_MAX) log.firstElementChild.remove()
  log.scrollTop = log.scrollHeight
  return li
}
// tus mensajes salen al instante en tu pantalla (tenues) mientras el servidor los revisa; al aprobarse quedan normales y si no, se quitan
const pendientes = []

// ---------- conexión ----------
function conecta() {
  { const v = miVecino(); if (v) G()?.precarga?.(aCapas(v)) } // tu personaje se empieza a armar ya, mientras el servidor responde
  if (!API) { sistema('El modo online no está disponible aquí.'); return apaga() }
  const l = llave(), v = miVecino(), conVecino = !!(l && v)
  let admin = claveAdmin()
  if (!admin && !conVecino) { apaga(false); return pideVecino() }
  // con la clave de administrador y un vecino guardados en este navegador: se pregunta con quién entrar
  if (admin && conVecino) {
    if (!como) { apaga(false); return eligeComo(v) }
    if (como === 'vecino') admin = ''
  }
  activo = true; boton.setAttribute('aria-pressed', 'true'); boton.textContent = 'Salir de línea'
  panel.hidden = false; raiz.classList.add('en-linea')
  if (!log.children.length) sistema('Conectando…')
  try { ws = new WebSocket(API.replace(/^http/, 'ws') + '/en-vivo') } catch { return falla() }
  ws.onopen = () => {
    espera = 2000
    ws.send(JSON.stringify(admin ? { t: 'entra', admin } : { t: 'entra', id: l.id, llave: l.llave }))
    clearInterval(ping); ping = setInterval(() => ws?.readyState === 1 && ws.send('ping'), 30000)
  }
  ws.onmessage = (m) => { let msg; try { msg = JSON.parse(m.data) } catch { return } recibe(msg) }
  ws.onclose = () => { clearInterval(ping); if (activo) falla() }
}
function falla() {
  limpiaJugadores(); yo = null
  if (!activo) return
  sistema('Se cortó la conexión. Reintentando…')
  clearTimeout(reintento); reintento = setTimeout(() => { if (activo) conecta() }, espera); espera = Math.min(60000, espera * 2)
}
async function recibe(msg) {
  const g = G(); if (!g) return
  switch (msg.tipo) {
    case 'tu': {
      yo = { id: msg.id, nombre: msg.nombre, dueno: msg.dueno }; ultimo = ''; g.horaCompartida?.(true) // todos con la misma hora del día
      // mundo compartido: lo que haces (sacudir árboles, cosechar, recoger, pelear en el bosque) les llega a los demás
      g.conectaRed?.({ yo: msg.id, manda: (e) => { if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'ev', e })) } })
      for (const li of [...log.querySelectorAll('li.sis')]) if (/^(Conectando|Se cortó)/.test(li.textContent)) li.remove()
      const v = miVecino()
      if (!msg.dueno && v) { await g.ponYo(aCapas(v)); pintaHud(v) }
      const otros = msg.jugadores.filter((j) => !silenciados.has(j.id))
      await Promise.all(otros.map((j) => llega(j))) // los demás jugadores se arman a la vez, no uno tras otro
      sistema(otros.length ? `Estás en línea como ${msg.nombre}. ${otros.length === 1 ? 'Hay 1 persona más' : `Hay ${otros.length} personas más`} en el pueblo.` : `Estás en línea como ${msg.nombre}. Por ahora no hay nadie más; cuando alguien entre, lo verás aquí.`)
      pintaCuenta(); cancelAnimationFrame(raf); raf = requestAnimationFrame(cuadro)
      break
    }
    case 'llega': if (!silenciados.has(msg.j.id)) { await llega(msg.j); sistema(`${msg.j.nombre} entró al pueblo.`) } break
    case 'mov': if (jugadores.has(msg.id)) g.mueveRemoto(msg.id, msg); break
    case 'ev': if (msg.id !== yo?.id) g.recibeEv?.(msg.id, msg.e); break // cambios en el mundo que hizo otro jugador
    case 'se-va': { const j = jugadores.get(msg.id); if (j) { sistema(`${j.nombre} salió del pueblo.`); quitaJugador(msg.id) } break }
    case 'emo': { const e = RUEDA[msg.e]; if (!e || silenciados.has(msg.id)) break; g.emoRemoto(msg.id === yo?.id ? null : msg.id, [e[0], e[1] + 7]); break }
    case 'di': {
      if (silenciados.has(msg.id)) break
      const mio = msg.id === yo?.id, j = jugadores.get(msg.id)
      if (!mio && !j) break
      if (mio && pendientes.length) { const i = Math.max(0, pendientes.findIndex((p) => p.texto === msg.texto)), [p] = pendientes.splice(i, 1); p.li.classList.remove('pendiente'); break }
      agrega({ id: msg.id, nombre: mio ? yo.nombre : j.nombre, texto: msg.texto, dueno: mio ? yo.dueno : j.dueno })
      ponGlobo(mio ? '@yo' : msg.id, msg.texto)
      break
    }
    case 'no': {
      if (pendientes.length) { pendientes.shift().li.remove(); quitaGlobo('@yo') } // el mensaje que ya se veía no pasó la revisión
      sistema(MOTIVOS[msg.motivo] || 'No se pudo enviar.')
      if (['vecino', 'clave', 'lleno', 'otra-pestana'].includes(msg.motivo)) apaga(false)
      break
    }
  }
}
async function llega(j) {
  if (jugadores.has(j.id) || j.id === yo?.id) return
  const vecino = j.dueno ? null : valida(j.vecino); if (!j.dueno && !vecino) return
  const nodo = document.createElement('div'); nodo.className = 'etiqueta-pj' + (j.dueno ? ' dueno' : ''); nodo.hidden = true
  const nom = document.createElement('span'); nom.className = 'ep-nombre'; nom.textContent = j.nombre
  nodo.append(nom); capa.append(nodo)
  jugadores.set(j.id, { nombre: j.nombre, dueno: j.dueno, vecino, nodo, globo: null, tGlobo: 0 })
  await G().ponRemoto(j.id, { capas: vecino && aCapas(vecino), dueno: j.dueno, nombre: j.nombre, z: j.z, x: j.x, y: j.y, d: j.d })
  pintaCuenta()
}
function quitaJugador(id) { const j = jugadores.get(id); if (!j) return; j.nodo.remove(); jugadores.delete(id); G()?.quitaRemoto(id); pintaCuenta() }
function limpiaJugadores() { G()?.conectaRed?.(null); pendientes.length = 0; for (const id of [...jugadores.keys()]) quitaJugador(id); quitaGlobo('@yo') }
function pintaCuenta() { cuenta.textContent = yo ? `${jugadores.size + 1} en línea` : 'Sin conexión' }

// ---------- globos de texto sobre la cabeza (HTML encima del canvas, para que el texto se lea nítido) ----------
const globos = new Map() // id ('@yo' para ti) → { nodo, t }
function ponGlobo(id, texto) {
  let gl = globos.get(id)
  if (!gl) { const nodo = document.createElement('div'); nodo.className = 'globo-pj'; nodo.hidden = true; capa.append(nodo); gl = { nodo, t: 0 }; globos.set(id, gl) }
  gl.nodo.textContent = texto; gl.t = performance.now() + GLOBO_MS; gl.nodo.classList.remove('sale')
  capa.append(gl.nodo) // el último mensaje queda encima de los demás globos
}
function quitaGlobo(id) { const gl = globos.get(id); if (gl) { gl.nodo.remove(); globos.delete(id) } }
function cuadro() {
  const g = G(); if (!g || !activo) return
  const ahora = performance.now(), zona = g.miZona(), w = window.__granja
  // posición: se manda solo si cambió (como mucho 10 veces por segundo)
  if (yo && ws?.readyState === 1 && ahora - tMov > 100) {
    const e = g.miEstado()
    if (e) { const k = JSON.stringify(e); if (k !== ultimo) { ultimo = k; tMov = ahora; ws.send(JSON.stringify({ t: 'mov', ...e })) } }
  }
  for (const [id, j] of jugadores) {
    const r = g.remotos.get(id), ve = r && r.z === zona && r.alfa > 0.05
    j.nodo.hidden = !ve; if (!ve) continue
    const [sx, sy, esc] = g.aPantalla(r.x, r.y)
    j.nodo.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy + 3 * esc)}px) translate(-50%, 0)` // el nombre va bajo los pies: así no tapa emojis ni globos
  }
  for (const [id, gl] of globos) {
    if (ahora > gl.t) { gl.nodo.classList.add('sale'); if (ahora > gl.t + 300) quitaGlobo(id); continue }
    const r = id === '@yo' ? w.yo : g.remotos.get(id), ve = r && (id === '@yo' || r.z === zona)
    gl.nodo.hidden = !ve; if (!ve) continue
    const [sx, sy, esc] = g.aPantalla(r.x, r.y) // justo sobre la cabeza
    gl.nodo.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy - 30 * esc)}px) translate(-50%, -100%)`
  }
  raf = requestAnimationFrame(cuadro)
}

// ---------- HUD: con tu vecino, el retrato y el nombre son los suyos ----------
const hudNombre = document.querySelector('#hud-pj .hp-datos b'), hudCanvas = document.querySelector('#hud-pj canvas')
async function pintaHud(v) {
  hudNombre.textContent = v ? v.nombre : 'Darlan'
  try { const h = v ? await retratoVecino(v) : await retrato('darlan'); const cx = hudCanvas.getContext('2d'); cx.clearRect(0, 0, 64, 64); cx.drawImage(h.limpia, 0, 0, 64, 64, 0, 0, 64, 64) } catch { /* sin retrato */ }
}

// ---------- apagar ----------
export function apaga(aviso = true) {
  const estaba = activo
  activo = false; como = null; clearTimeout(reintento); clearInterval(ping); cancelAnimationFrame(raf)
  if (ws) { try { if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'sale' })); ws.onclose = null; ws.close(1000) } catch { /* nada */ } ws = null }
  limpiaJugadores(); yo = null; cierraRueda()
  boton.setAttribute('aria-pressed', 'false'); boton.textContent = 'En línea'
  panel.hidden = true; raiz.classList.remove('en-linea'); entrada.blur()
  if (estaba && G()) { G().quitaYo(); G().horaCompartida?.(false); pintaHud(null) }
  if (aviso && estaba) log.replaceChildren()
}
export const enLinea = () => activo

// sin vecino guardado en el servidor: se explica y se ofrece abrir el creador
function pideVecino() {
  panel.hidden = false; log.replaceChildren()
  sistema('Para entrar en línea necesitas tu vecino: es como te verán los demás. Créalo con «Tu vecino» (se guarda en el pueblo) y vuelve a pulsar «En línea».')
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'boton chico', textContent: 'Crear mi vecino' })
  b.addEventListener('click', () => { panel.hidden = true; abreCreador() })
  const li = document.createElement('li'); li.className = 'sis'; li.append(b); log.append(li)
  form.hidden = true
}

// clave de administrador y vecino en el mismo navegador: dos botones para elegir con quién entrar
function eligeComo(v) {
  panel.hidden = false; log.replaceChildren(); form.hidden = true
  sistema('¿Con quién quieres entrar al pueblo?')
  const li = document.createElement('li'); li.className = 'sis'
  for (const [valor, texto] of [['vecino', `Como ${v.nombre}`], ['darlan', 'Como Darlan']]) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'boton chico', textContent: texto })
    b.addEventListener('click', () => { como = valor; form.hidden = false; log.replaceChildren(); conecta() })
    li.append(b, ' ')
  }
  log.append(li)
}

// ---------- enviar ----------
form.addEventListener('submit', (e) => {
  e.preventDefault()
  const texto = limpiaTexto(entrada.value, MAX_TEXTO)
  if (!texto || !yo || ws?.readyState !== 1) return
  if (!yo.dueno && !PERMITIDOS.test(texto)) { sistema(MOTIVOS.caracteres); return }
  ws.send(JSON.stringify({ t: 'di', texto })); entrada.value = ''
  const li = agrega({ id: yo.id, nombre: yo.nombre, texto, dueno: yo.dueno }); li.classList.add('pendiente'); pendientes.push({ texto, li }); ponGlobo('@yo', texto)
  if (!tactil) cierraChat() // como en los juegos: Enter envía y cierra la caja
})
entrada.addEventListener('keydown', (e) => { if (e.key === 'Escape' || (e.key === 'Enter' && !entrada.value.trim())) { e.preventDefault(); cierraChat() } e.stopPropagation() })
function cierraChat() { panel.classList.remove('escribiendo'); entrada.blur() }
entrada.addEventListener('blur', () => panel.classList.remove('escribiendo'))
entrada.addEventListener('keyup', (e) => e.stopPropagation())
// al escribir, el personaje se queda quieto (las teclas que estaban pulsadas se sueltan)
entrada.addEventListener('focus', () => { panel.classList.add('escribiendo'); dispatchEvent(new Event('blur')) })
boton.addEventListener('click', () => { if (activo) { apaga(); sistema('Saliste de línea.') } else { form.hidden = false; log.replaceChildren(); conecta() } })

// ---------- rueda de emojis ----------
let ruedaLista = false
async function montaRueda() {
  if (ruedaLista) return
  ruedaLista = true
  let hoja = null; try { hoja = await hojaFR('speech bubble, emojis, reaction.png') } catch { /* sin arte */ }
  RUEDA.forEach(([c, f, nombre], i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'r-emo'; b.setAttribute('aria-label', nombre); b.title = nombre
    const a = (i / RUEDA.length) * Math.PI * 2 - Math.PI / 2
    b.style.setProperty('--x', Math.cos(a).toFixed(3)); b.style.setProperty('--y', Math.sin(a).toFixed(3))
    if (hoja) { const cv = recorte(hoja, c * 16, f * 16, 16, 16); cv.setAttribute('aria-hidden', 'true'); b.append(cv) } else b.textContent = nombre[0]
    b.addEventListener('click', () => { manda(i); cierraRueda() })
    rueda.append(b)
  })
}
function manda(i) { if (yo && ws?.readyState === 1) ws.send(JSON.stringify({ t: 'emo', e: i })) }
export async function abreRueda() {
  if (!activo || !yo) return
  await montaRueda(); rueda.hidden = false; rueda.querySelector('button')?.focus()
}
export function cierraRueda() { if (!rueda.hidden) { rueda.hidden = true; if (rueda.contains(document.activeElement)) document.activeElement.blur() } }
export const ruedaAbierta = () => !rueda.hidden
rueda.addEventListener('click', (e) => { if (e.target === rueda) cierraRueda() })
rueda.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.code === 'KeyQ') { e.preventDefault(); e.stopPropagation(); cierraRueda(); return }
  const bs = [...rueda.querySelectorAll('button')], i = bs.indexOf(document.activeElement)
  if (['ArrowRight', 'ArrowDown'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); bs[(i + 1) % bs.length].focus() }
  if (['ArrowLeft', 'ArrowUp'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); bs[(i - 1 + bs.length) % bs.length].focus() }
})
botonRueda.addEventListener('click', () => (ruedaAbierta() ? cierraRueda() : abreRueda()))
// para escribir: T (o Intro sin nada cerca es «usar», así que se deja la T)
export function enfocaChat() { if (activo && yo && !form.hidden) { panel.classList.add('escribiendo'); entrada.focus(); return true } return false }
// el botón de la rueda lleva una carita del pack
hojaFR('speech bubble, emojis, reaction.png').then((h) => { const cv = recorte(h, 0, 0, 16, 16); cv.setAttribute('aria-hidden', 'true'); botonRueda.querySelector('i').replaceWith(cv) }).catch(() => { botonRueda.textContent = 'Emo' })
// en pantallas táctiles no hay tecla T
const tactil = matchMedia('(pointer: coarse)').matches
if (tactil) { entrada.placeholder = 'Escribe algo'; botonRueda.title = 'Emojis'; botonRueda.setAttribute('aria-label', 'Emojis') }
