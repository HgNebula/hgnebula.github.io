// Vecinos creados por la gente que visita la página: guardar el tuyo y poner en el pueblo los de todos.
// API (Cloudflare Worker, carpeta pueblo-api):
// - GET  {API}/vecinos      → lista de vecinos (los más recientes)
// - POST {API}/vecinos      → crea o actualiza el tuyo (con una llave secreta que solo guarda tu navegador)
// - WS   {API}/en-vivo      → avisa al momento cuando alguien crea, cambia o borra su vecino
// Sin API (o si no responde) tu vecino se guarda igual en este navegador y solo lo ves tú.
import './granja/granja.js'
import { valida, aCapas } from './vecinos-catalogo.js'
// si el retrato tiene retoque, el servidor necesita verlo terminado para revisarlo con IA (no se guarda: solo se revisa;
// el servidor comprueba que de verdad contenga los píxeles pintados). Se hace sin canvas: ver vistaRetrato
import { vistaRetrato } from './vecinos-retrato.js'

import { API, LOCAL } from './api.js'
export { API }
// anti-bots (Cloudflare Turnstile) antes de guardar: solo en el sitio publicado (en local el Worker no tiene la clave).
// Casi siempre es invisible; si Cloudflare duda, muestra una casilla dentro del creador.
const TURNSTILE = LOCAL ? null : '0x4AAAAAAGjHTVr1jCI-Nyit'
let tsScript = null, tsWidget = null
function cargaTurnstile() {
  tsScript ||= new Promise((ok, mal) => {
    const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true
    s.onload = () => ok(window.turnstile); s.onerror = () => { tsScript = null; mal(new ErrorVecino('turnstile')) }
    document.head.append(s)
  })
  return tsScript
}
// pide una ficha nueva (cada una sirve para un solo guardado). caja: elemento dentro del diálogo donde puede aparecer la casilla
export async function fichaTurnstile(caja) {
  if (!TURNSTILE) return undefined
  const ts = await cargaTurnstile()
  if (tsWidget !== null) { try { ts.remove(tsWidget) } catch { /* ya no está */ } tsWidget = null }
  return new Promise((ok, mal) => {
    // si Cloudflare no responde (bloqueadores, extensiones, red lenta) no se queda colgado: a los 45 s avisa
    const tm = setTimeout(() => mal(new ErrorVecino('turnstile')), 45000)
    const falla = (c) => { clearTimeout(tm); console.warn('Turnstile:', c); mal(new ErrorVecino('turnstile')); return true }
    try { tsWidget = ts.render(caja, { sitekey: TURNSTILE, appearance: 'interaction-only', language: 'es', callback: (f) => { clearTimeout(tm); ok(f) }, 'error-callback': falla, 'expired-callback': falla, 'timeout-callback': falla }) }
    catch (e) { falla(e) } // render puede lanzar (p. ej. si el script quedó a medias): igual es un fallo de la comprobación
  })
}
const CLAVE = 'pueblo.miVecino', CLAVE_LLAVE = 'pueblo.miLlave', MAX_EN_PUEBLO = 25

const lee = (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const escribe = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* modo privado: solo dura esta visita */ } }

export function miVecino() { return valida(lee(CLAVE)) }
const miLlave = () => { const l = lee(CLAVE_LLAVE); return l && typeof l.id === 'string' && typeof l.llave === 'string' ? l : null }

// errores con un código que el creador traduce a un mensaje
export class ErrorVecino extends Error { constructor(codigo, estado, info) { super(codigo + (info?.paso ? ' en ' + info.paso : '') + (info?.detalle ? ': ' + info.detalle : '')); this.codigo = codigo; this.estado = estado; this.paso = info?.paso } }

// reporta el vecino de otro visitante (motivo: dibujo | nombre | frase | otro). Con varios reportes de personas distintas,
// el servidor lo oculta hasta que el dueño del pueblo lo revise
export async function reporta(id, motivo) {
  if (!API) throw new ErrorVecino('red')
  let r; try { r = await fetch(API + '/vecinos/' + encodeURIComponent(id) + '/reporte', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ motivo }) }) } catch { throw new ErrorVecino('red') }
  if (!r.ok) throw new ErrorVecino((await r.json().catch(() => ({}))).error || 'servidor')
}
// pideFicha: función que devuelve la ficha anti-bots (se pide una por intento)
export async function guarda(d, pideFicha, intento = 0) {
  const v = valida(d); if (!v) throw new ErrorVecino('datos')
  if (API) {
    const l = miLlave()
    let r, vista
    if (v.retoque) { try { vista = await vistaRetrato(v) } catch (e) { console.warn('Vista del retrato', e); throw new ErrorVecino('retrato') } }
    const turnstile = pideFicha ? await pideFicha() : undefined
    try {
      r = await fetch(API + '/vecinos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ datos: v, id: l?.id, llave: l?.llave, turnstile, vista }) })
    } catch { throw new ErrorVecino('red') }
    const res = await r.json().catch(() => ({}))
    if (r.status === 403 && res.error === 'llave' && intento < 1) { try { localStorage.removeItem(CLAVE_LLAVE) } catch { /* nada */ } return guarda(d, pideFicha, intento + 1) } // la llave ya no sirve (vecino borrado): se crea de nuevo
    // fallo pasajero de Cloudflare (5xx, o una página de error en vez de la respuesta de la API): un reintento solo, con ficha nueva
    if ((r.status >= 500 || !res.error && !r.ok) && intento < 1) { await new Promise((ok) => setTimeout(ok, 1500)); return guarda(d, pideFicha, intento + 1) }
    if (!r.ok) throw new ErrorVecino(res.error || 'servidor', r.status, res) // res.paso / res.detalle: en qué paso falló el servidor
    if (res.llave) escribe(CLAVE_LLAVE, { id: res.id, llave: res.llave })
    if (otros.has(res.id)) { otros.delete(res.id); quita(res.id) } // el aviso en vivo de tu propio vecino pudo llegar antes que esta respuesta
  }
  escribe(CLAVE, v)
  // ya quedó guardado: si al dibujarlo en el pueblo algo falla, no se reporta como «no se pudo guardar»
  try { await pon('mio', v, true) } catch (e) { console.warn('El vecino se guardó, pero no se pudo poner en el pueblo', e) }
  return v
}

function pon(id, v, mio = false) {
  return window.__granja?.agregaVecino(id, aCapas(v), { nombre: v.nombre, frase: v.frase, mio })
}
const quita = (id) => window.__granja?.quitaVecino(id)

// ---- los vecinos de los demás ----
const otros = new Map() // id → datos
function recibe(v) {
  if (!v?.id || v.id === miLlave()?.id) return
  const d = valida(v); if (!d) return
  const antes = otros.get(v.id)
  if (antes && JSON.stringify(antes) === JSON.stringify(d)) return
  otros.set(v.id, d)
  if (otros.size > MAX_EN_PUEBLO) { const viejo = otros.keys().next().value; otros.delete(viejo); quita(viejo) } // los más antiguos se van primero
  pon(v.id, d)
}

async function cargaOtros() {
  try {
    const r = await fetch(API + '/vecinos'); if (!r.ok) return
    const { vecinos } = await r.json()
    for (const v of vecinos.slice(0, MAX_EN_PUEBLO).reverse()) recibe(v) // del más antiguo al más nuevo
  } catch { /* sin API: solo el tuyo */ }
}

// websocket con reconexión (espera cada vez más, hasta 1 min) y un «ping» cada 30 s para que no se corte
let espera = 2000
function enVivo() {
  let ws, ping
  try { ws = new WebSocket(API.replace(/^http/, 'ws') + '/en-vivo') } catch { return }
  ws.onopen = () => { espera = 2000; ping = setInterval(() => ws.readyState === 1 && ws.send('ping'), 30000) }
  ws.onmessage = (m) => {
    let msg; try { msg = JSON.parse(m.data) } catch { return }
    if (msg.tipo === 'vecino') recibe(msg.vecino)
    else if (msg.tipo === 'se-fue' && otros.has(msg.id)) { otros.delete(msg.id); quita(msg.id) }
  }
  ws.onclose = () => { clearInterval(ping); setTimeout(enVivo, espera); espera = Math.min(60000, espera * 2) }
}

const yo = miVecino()
if (yo) pon('mio', yo, true)
if (API) cargaOtros().then(enVivo)
