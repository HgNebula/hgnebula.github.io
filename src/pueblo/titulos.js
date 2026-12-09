// Tarjetas de título de zona: al entrar por primera vez a una zona del modo jugar aparece su nombre arriba, en un cartel
// pixel art propio de cada bioma (tarjetas-arte.js), con su animación de entrada, de espera y de salida, partículas y un acorde.
// - Una vez por zona y por carga de página: el registro vive solo en memoria (un Set); al recargar se reinicia.
// - El Pueblo la muestra jugar.js al terminar el diálogo de bienvenida de Darlan; el Bosque y el Manantial,
//   los eventos de granja.js al cruzar (granja:modo y granja:zona).
// - Si llega otra mientras una se está viendo, la anterior se apaga rápido y entra la nueva (nunca se enciman).
// Para sumar una zona: agrega su entrada en AREA_TITLE_CARDS (y su dibujo en tarjetas-arte.js) y llama muestraTitulo(id).
import { efecto } from './voz.js'
import { dibujaTarjeta, precargaArte, PANEL, ANCHO, ALTO } from './tarjetas-arte.js'

const X = 'translateX(-50%)' // el cartel va centrado: todas las animaciones lo conservan
export const AREA_TITLE_CARDS = {
  // acogedor: baja como un letrero de madera que se asienta, respira con un brillo cálido y sube al irse
  pueblo: {
    nombre: 'Pueblo de Darlan', sonido: 'tituloPueblo', particula: 'petalo',
    entra: { kf: [{ opacity: 0, transform: `${X} translateY(-18px)` }, { opacity: 1, transform: `${X} translateY(0)` }], ms: 550, easing: 'cubic-bezier(.22,1.15,.36,1)' },
    espera: { kf: [{ filter: 'drop-shadow(0 0 0 rgba(255,200,110,0))' }, { filter: 'drop-shadow(0 0 7px rgba(255,200,110,.55))' }], ms: 1250, direction: 'alternate' },
    sale: { kf: [{ opacity: 0, transform: `${X} translateY(-10px)` }], ms: 600, easing: 'ease-in' },
  },
  // misterioso: emerge de la sombra despacio, sin rebote, y vuelve a perderse entre los árboles
  bosque: {
    nombre: 'Bosque profundo', sonido: 'tituloBosque', particula: 'espora',
    entra: { kf: [{ opacity: 0, filter: 'brightness(.4)', transform: `${X} translateY(-4px)` }, { opacity: 1, filter: 'brightness(1)', transform: `${X} translateY(0)` }], ms: 750, easing: 'cubic-bezier(.16,1,.3,1)' },
    espera: { kf: [{ transform: 'translateY(0)' }, { transform: 'translateY(2px)' }], ms: 2500, direction: 'alternate' },
    sale: { kf: [{ opacity: 0, filter: 'brightness(.5)', transform: `${X} translateY(3px)` }], ms: 800, easing: 'ease-in' },
  },
  // alegre: entra meciéndose como una ola, se balancea suave al sol y se va hacia un costado con la marea
  playa: {
    nombre: 'La playa', sonido: 'tituloPlaya', particula: 'destello',
    entra: { kf: [{ opacity: 0, transform: `${X} translateY(-12px) rotate(-3deg)` }, { opacity: 1, transform: `${X} translateY(2px) rotate(1deg)`, offset: 0.7 }, { opacity: 1, transform: `${X} translateY(0) rotate(0)` }], ms: 650, easing: 'cubic-bezier(.3,1.2,.4,1)' },
    espera: { kf: [{ transform: 'rotate(-0.6deg)' }, { transform: 'rotate(0.6deg)' }], ms: 1800, direction: 'alternate' },
    sale: { kf: [{ opacity: 0, transform: `${X} translateX(24px) translateY(-4px)` }], ms: 700, easing: 'ease-in' },
  },
  // etéreo: sube flotando con un destello cian, levita mientras se ve y se disuelve flotando hacia arriba
  manantial: {
    nombre: 'Manantial de las hadas', sonido: 'tituloManantial', particula: 'destello',
    entra: { kf: [{ opacity: 0, filter: 'brightness(1.4) drop-shadow(0 0 12px rgba(120,220,255,.7))', transform: `${X} translateY(16px)` }, { opacity: 1, filter: 'brightness(1) drop-shadow(0 0 0 rgba(120,220,255,0))', transform: `${X} translateY(0)` }], ms: 700, easing: 'cubic-bezier(.25,.8,.25,1)' },
    espera: { kf: [{ transform: 'translateY(0)' }, { transform: 'translateY(-4px)' }, { transform: 'translateY(0)' }], ms: 2500 },
    sale: { kf: [{ opacity: 0, filter: 'brightness(1.15) drop-shadow(0 0 8px rgba(120,220,255,.45))', transform: `${X} translateY(-14px)` }], ms: 850, easing: 'ease-in' },
  },
}
const QUEDA = 2500, CORTA = 180 // ms visible tras entrar; salida rápida cuando otra la reemplaza
const PARTICULAS = 7

const vistas = new Set()
let actual = null // { el, tm, sale }
precargaArte() // las hojas del pack ya quedan listas para cuando haga falta la primera

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const musicaEncendida = () => document.querySelector('[data-musica]')?.getAttribute('aria-pressed') === 'true'
const pct = (v, t) => `${((v / t) * 100).toFixed(2)}%`

async function arma(id, def) {
  const el = document.createElement('div')
  el.className = `titulo-zona tz-${id}`; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite')
  const caja = document.createElement('div'); caja.className = 'tz-caja'
  const arte = await dibujaTarjeta(id); if (arte) { arte.className = 'tz-arte'; caja.append(arte) }
  const texto = document.createElement('div'); texto.className = 'tz-texto'
  Object.assign(texto.style, { left: pct(PANEL.x, ANCHO), top: pct(PANEL.y, ALTO), width: pct(PANEL.w, ANCHO), height: pct(PANEL.h, ALTO) })
  const n = document.createElement('p'); n.className = 'tz-nombre'; n.textContent = def.nombre
  texto.append(n); caja.append(texto)
  for (let i = 0; i < PARTICULAS; i++) { const p = document.createElement('b'); p.className = 'tz-p tz-' + def.particula; p.style.cssText = `left:${(8 + Math.random() * 84).toFixed(1)}%;top:${(10 + Math.random() * 70).toFixed(1)}%;animation-delay:${(Math.random() * 2.4).toFixed(2)}s;animation-duration:${(2.2 + Math.random() * 1.6).toFixed(2)}s`; caja.append(p) }
  el.append(caja)
  return el
}

// salida: parte de donde esté (la animación de entrada no se cancela, así no salta) y al terminar se quita
function retira(t, rapida) {
  if (!t || t.sale) return t?.sale || Promise.resolve()
  clearTimeout(t.tm)
  const def = t.def, kf = quieto() ? [{ opacity: 0 }] : def.sale.kf
  const a = t.el.animate(kf, { duration: rapida ? CORTA : def.sale.ms, easing: def.sale.easing, fill: 'forwards' })
  t.sale = a.finished.catch(() => {}).then(() => t.el.remove())
  return t.sale
}

export async function muestraTitulo(id) {
  const def = AREA_TITLE_CARDS[id]
  if (!def || vistas.has(id)) return
  vistas.add(id)
  const previa = actual; actual = null
  const [el] = await Promise.all([arma(id, def), retira(previa, true)]) // la anterior se apaga rápido mientras se prepara esta
  if (!vistas.has(id)) return // se ocultó todo mientras tanto (salió del modo jugar)
  document.body.append(el)
  const t = { el, def, tm: 0, sale: null }; actual = t
  const mov = !quieto()
  el.animate(mov ? def.entra.kf : [{ opacity: 0, transform: X }, { opacity: 1, transform: X }], { duration: def.entra.ms, easing: def.entra.easing, fill: 'forwards' })
  if (mov) el.querySelector('.tz-caja').animate(def.espera.kf, { duration: def.espera.ms, delay: def.entra.ms, iterations: Infinity, direction: def.espera.direction || 'normal', easing: 'ease-in-out' })
  if (musicaEncendida()) efecto(def.sonido)
  t.tm = setTimeout(() => { if (actual === t) actual = null; retira(t, false) }, def.entra.ms + QUEDA)
}
// al salir del modo jugar no queda ninguna en pantalla
export function ocultaTitulo() { const t = actual; actual = null; retira(t, true) }

// cruces de zona que avisa la granja
addEventListener('granja:modo', (e) => { if (e.detail === 'bosque' || e.detail === 'playa') muestraTitulo(e.detail) })
addEventListener('granja:zona', (e) => muestraTitulo(e.detail))
