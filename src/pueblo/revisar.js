// Panel de revisión de los vecinos que crean los visitantes (solo para el dueño del pueblo, con la clave de administrador
// guardada como secreto ADMIN_CLAVE en Cloudflare). Muestra los reportados y ocultos con su retrato, nombre y frase, y
// permite volver a mostrarlos, ocultarlos o borrarlos. La página en sí no tiene nada secreto: sin la clave, la API no
// responde nada.
import { API, LOCAL } from './api.js'
import { retratoVecino } from './vecinos-retrato.js'

const CLAVE = 'pueblo.admin', MOTIVO = { dibujo: 'dibujo', nombre: 'nombre', frase: 'frase', otro: 'otra cosa' }
const $ = (s) => document.querySelector(s)
const form = $('#entrar'), campo = $('#clave'), recuerda = $('#recuerda'), salir = $('#salir'), filtros = $('#filtros'), lista = $('#lista'), aviso = $('#aviso')
let clave = '', ver = 'todos' // se abre con todos los vecinos; los filtros dejan ver solo los reportados u ocultos
// en local la página habla con el servidor de pruebas de este equipo, no con el de verdad: se avisa para no confundirse
if (LOCAL) {
  const n = document.createElement('p'); n.className = 'nota-local'
  n.append('Estás en la copia local: aquí solo salen los vecinos de prueba de tu computadora. Los vecinos de tus visitantes están en ')
  const a = Object.assign(document.createElement('a'), { href: 'https://hgnebula.github.io/revisar.html', textContent: 'hgnebula.github.io/revisar.html' })
  n.append(a, '.'); form.before(n)
}
try { clave = localStorage.getItem(CLAVE) || '' } catch { /* modo privado */ }

async function pide(ruta, opciones = {}) {
  const r = await fetch(API + ruta, { ...opciones, headers: { 'Content-Type': 'application/json', Authorization: 'Admin ' + clave, ...(opciones.headers || {}) } })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw Object.assign(new Error(j.error || 'servidor'), { codigo: j.error, status: r.status })
  return j
}
const fecha = (t) => new Date(t).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })

async function carga() {
  aviso.textContent = 'Cargando…'
  try {
    const { vecinos } = await pide('/admin/vecinos?ver=' + ver)
    aviso.textContent = vecinos.length ? `${vecinos.length} vecino${vecinos.length === 1 ? '' : 's'}` : ''
    lista.replaceChildren(...vecinos.map(tarjeta))
    if (!vecinos.length) { const p = document.createElement('p'); p.className = 'vacio'; p.textContent = ver === 'todos' ? 'Todavía no hay vecinos.' : 'Nada pendiente: no hay vecinos reportados ni ocultos.'; lista.append(p) }
    entrado(true)
  } catch (e) {
    lista.replaceChildren()
    if (e.codigo === 'clave') { aviso.textContent = 'Clave incorrecta.'; olvida(); entrado(false) }
    else aviso.textContent = 'No se pudo conectar con la API (' + (e.codigo || e.message) + ').'
  }
}
function tarjeta(v) {
  const el = document.createElement('article'); el.className = 'vecino' + (v.oculto ? ' oculto' : '')
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Retrato de ' + (v.nombre || 'vecino'))
  retratoVecino(v).then((h) => cv.getContext('2d').drawImage(h.limpia, 0, 0, 64, 64, 0, 0, 64, 64)).catch(() => {})
  const info = document.createElement('div')
  const h2 = document.createElement('h2'); h2.textContent = v.nombre || '(sin nombre)'
  const frase = document.createElement('p'); frase.textContent = v.frase ? '«' + v.frase + '»' : '(sin frase)'
  const marcas = document.createElement('p')
  const marca = (t, roja) => { const s = document.createElement('span'); s.className = 'marca' + (roja ? ' roja' : ''); s.textContent = t; marcas.append(s) }
  if (v.oculto) marca('OCULTO', true)
  if (v.reportes) marca(`${v.reportes} reporte${v.reportes === 1 ? '' : 's'}: ${[...new Set(v.motivos)].map((m) => MOTIVO[m] || m).join(', ')}`, true)
  if (v.retoque) marca('retrato retocado')
  const dato = document.createElement('p'); dato.className = 'dato'; dato.textContent = `Creado ${fecha(v.creado)} · cambiado ${fecha(v.cambiado)} · id ${v.id}`
  info.append(h2, frase, marcas, dato)
  const acc = document.createElement('div'); acc.className = 'acciones'
  const boton = (t, fn, peligro) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; if (peligro) b.className = 'peligro'; b.addEventListener('click', fn); acc.append(b) }
  const haz = async (accion, texto) => {
    for (const b of acc.querySelectorAll('button')) b.disabled = true
    try { await pide('/admin/vecinos/' + encodeURIComponent(v.id), { method: 'POST', body: JSON.stringify({ accion }) }); aviso.textContent = texto; carga() }
    catch (e) { aviso.textContent = 'No se pudo: ' + (e.codigo || e.message); for (const b of acc.querySelectorAll('button')) b.disabled = false }
  }
  if (v.oculto || v.reportes) boton(v.oculto ? 'Mostrar (está bien)' : 'Está bien (quitar reportes)', () => haz('mostrar', `${v.nombre} vuelve a estar en el pueblo.`))
  if (!v.oculto) boton('Ocultar', () => haz('ocultar', `${v.nombre} quedó oculto.`))
  boton('Borrar', () => { if (confirm(`¿Borrar a «${v.nombre}» para siempre? Su dueño podrá crear otro vecino.`)) haz('borrar', `${v.nombre} fue borrado.`) }, true)
  el.append(cv, info, acc)
  return el
}
function entrado(si) { filtros.hidden = !si; salir.hidden = !clave; campo.closest('form').querySelector('[type=submit]').textContent = si ? 'Cambiar clave' : 'Entrar' }
function olvida() { clave = ''; try { localStorage.removeItem(CLAVE) } catch { /* nada */ } }

form.addEventListener('submit', (e) => {
  e.preventDefault(); clave = campo.value.trim(); campo.value = ''
  try { if (recuerda.checked) localStorage.setItem(CLAVE, clave); else localStorage.removeItem(CLAVE) } catch { /* nada */ }
  carga()
})
salir.addEventListener('click', () => { olvida(); lista.replaceChildren(); aviso.textContent = 'Clave olvidada en este navegador.'; entrado(false) })
filtros.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return
  if (b.id === 'recarga') return carga()
  ver = b.dataset.ver; for (const x of filtros.querySelectorAll('[data-ver]')) x.setAttribute('aria-pressed', String(x === b)); carga()
})
if (clave) { recuerda.checked = true; carga() }
