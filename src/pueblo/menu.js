// Menú ☰ (en el celular y en la computadora): las secciones y los ajustes (Música, Sonido, Tu vecino, Pausar fondo, Tipografía sencilla) van
// dentro, para que en pantalla solo quede «Modo jugar» y no se tape el pueblo. Los botones se mueven (no se copian), así
// conservan sus eventos.
const btn = document.getElementById('menu-btn'), panel = document.getElementById('menu-movil')
const navM = panel.querySelector('nav'), ajustes = panel.querySelector('.mm-ajustes'), fijos = document.querySelector('.botones-fijos')
for (const a of document.querySelectorAll('.cab nav.principal a')) navM.append(a.cloneNode(true))
const orden = [...fijos.children], mover = orden.filter((b) => !b.hasAttribute('data-jugar'))

const abierto = () => !panel.hidden
function cierra(foco = false) {
  if (!abierto()) return
  panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', 'Abrir menú')
  if (foco) btn.focus()
}
function abre() {
  // el panel se abre justo debajo del botón (la cabecera mide distinto en cada pantalla)
  const r = btn.getBoundingClientRect(); panel.style.setProperty('--menu-top', Math.round(r.bottom + 8) + 'px'); panel.style.setProperty('--menu-der', Math.round(innerWidth - r.right) + 'px')
  panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); btn.setAttribute('aria-label', 'Cerrar menú')
  navM.querySelector('a')?.focus()
}
btn.addEventListener('click', () => (abierto() ? cierra() : abre()))
// cerrar al elegir una sección, al tocar fuera o con Esc
navM.addEventListener('click', (e) => { if (e.target.closest('a')) cierra() })
// los que abren algo (Sonido, Tu vecino) cierran el menú; los interruptores (Música, Pausar fondo, Tipografía) lo dejan abierto
ajustes.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.hasAttribute('aria-pressed')) cierra() })
document.addEventListener('pointerdown', (e) => { if (abierto() && !panel.contains(e.target) && !btn.contains(e.target)) cierra() })
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && abierto()) cierra(true) })

ajustes.append(...mover)
addEventListener('resize', () => cierra())
