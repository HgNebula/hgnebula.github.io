// Botón «Despejar pantalla» (icono de ojo junto al reloj): oculta toda la interfaz (navegación, secciones, botones, panel de sonido)
// y deja solo el nombre, el reloj del pueblo y la mascota, para mirar el fondo animado. Se vuelve con el mismo botón, con Esc o tocando el reloj.
// También carga el polyfill del atributo popover (panel «Sonido») solo en navegadores que no lo traen.
if (!Object.hasOwn(HTMLElement.prototype, 'popover')) import('@oddbird/popover-polyfill')

const raiz = document.documentElement, boton = document.getElementById('despejar'), reloj = document.getElementById('reloj')
let antes = 0
function despeja(si = !raiz.classList.contains('despejado')) {
  if (si === raiz.classList.contains('despejado')) return
  if (si) { antes = scrollY; document.querySelectorAll('[popover]').forEach((p) => { try { if (p.matches(':popover-open')) p.hidePopover() } catch {} }) }
  raiz.classList.toggle('despejado', si)
  boton.setAttribute('aria-pressed', String(si))
  const txt = si ? 'Volver a mostrar la página' : 'Despejar pantalla para ver el fondo'
  boton.setAttribute('aria-label', txt); boton.title = si ? 'Volver a mostrar la página' : 'Despejar pantalla'
  if (!si) scrollTo({ top: antes, behavior: 'instant' })
  dispatchEvent(new CustomEvent('despejar', { detail: si }))
}
boton?.addEventListener('click', () => despeja())
addEventListener('keydown', (e) => { if (e.key === 'Escape' && raiz.classList.contains('despejado')) despeja(false) })
// el reloj lleva a «Mi equipo» (donde están las cintas del clima): si la página está despejada, primero la vuelve a mostrar
reloj?.addEventListener('click', () => despeja(false), true)
