// Menú de pantallas chicas: en el celular la barra de navegación no cabe, así que se abre con el botón ☰.
// Además lleva dentro Música, Sonido y Pausar fondo, para que abajo solo quede «Modo jugar» y no se tape el contenido.
// Los botones se mueven (no se copian), así conservan sus eventos; al volver a pantalla grande regresan a su sitio.
const mq = matchMedia('(max-width:760px), (max-height:500px)')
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
  panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); btn.setAttribute('aria-label', 'Cerrar menú')
  navM.querySelector('a')?.focus()
}
btn.addEventListener('click', () => (abierto() ? cierra() : abre()))
// cerrar al elegir una sección, al tocar fuera o con Esc
navM.addEventListener('click', (e) => { if (e.target.closest('a')) cierra() })
ajustes.addEventListener('click', (e) => { if (e.target.closest('[popovertarget]')) cierra() })
document.addEventListener('pointerdown', (e) => { if (abierto() && !panel.contains(e.target) && !btn.contains(e.target)) cierra() })
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && abierto()) cierra(true) })

function acomoda() {
  if (mq.matches) ajustes.append(...mover)
  else { fijos.append(...orden); cierra() }
}
mq.addEventListener('change', acomoda)
acomoda()
