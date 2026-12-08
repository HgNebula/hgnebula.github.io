// Sección Proyectos: arriba, una ficha por proyecto (miniatura, nombre, de qué trata y sellos);
// abajo se ve solo el proyecto elegido. Sin JavaScript se ven todos, uno debajo de otro.
// Se usa la clase .activo (no el atributo hidden) porque el modo jugar clona estos artículos dentro del libro.
const seccion = document.getElementById('proyectos')
const articulos = [...seccion.querySelectorAll('.proyecto[data-proyecto]')]

// ícono para las fichas sin capturas (un teléfono con un pin de ubicación, en pixel art)
const ICONO = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="#6b3a22" d="M4 1h8v1h1v12h-1v1H4v-1H3V2h1z"/><path fill="#f6dfb3" d="M4 3h8v9H4z"/><path fill="#c91f2b" d="M7 4h2v1h1v2H9v1H8v1H7V8H6V7H5V5h1V4zM7 5v2h2V5z"/><path fill="#6b3a22" d="M7 13h2v1H7z"/></svg>'

const lista = document.createElement('div')
lista.className = 'pr-elige'; lista.setAttribute('role', 'tablist'); lista.setAttribute('aria-label', 'Elige un proyecto')

const fichas = articulos.map((art, i) => {
  const id = art.dataset.proyecto
  art.id ||= 'proyecto-' + id
  art.setAttribute('role', 'tabpanel'); art.setAttribute('aria-labelledby', 'ficha-' + id)
  const b = document.createElement('button')
  b.type = 'button'; b.className = 'pr-ficha'; b.id = 'ficha-' + id
  b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', art.id); b.dataset.proyecto = id
  const img = art.querySelector('.carrusel img')
  const mini = document.createElement('span'); mini.className = 'pr-mini'
  if (img) { const m = document.createElement('img'); m.src = img.getAttribute('src'); m.alt = ''; m.loading = 'lazy'; m.decoding = 'async'; mini.append(m); if (+img.getAttribute('height') > +img.getAttribute('width')) mini.classList.add('alta') }
  else { mini.innerHTML = ICONO; mini.classList.add('icono') }
  const nombre = document.createElement('span'); nombre.className = 'pr-nombre'; nombre.textContent = art.dataset.nombre
  const lema = document.createElement('span'); lema.className = 'pr-lema'; lema.textContent = art.dataset.lema
  const sellos = document.createElement('span'); sellos.className = 'pr-sellos'
  for (const t of (art.dataset.sellos || '').split('|').filter(Boolean)) {
    const s = document.createElement('i'); s.textContent = t
    s.className = t === 'Demo en vivo' ? 'vivo' : t === 'Trabajo' ? 'trabajo' : ''
    sellos.append(s)
  }
  b.append(mini, nombre, lema, sellos)
  b.addEventListener('click', () => elige(i, true))
  return b
})
lista.append(...fichas)
seccion.querySelector('.intro').after(lista)
seccion.classList.add('con-fichas')

let actual = -1
function elige(i, porUsuario = false) {
  if (i === actual) return
  actual = i
  // la animación de scroll (escena.js) marcó como «ya pasado» lo que estaba oculto: se muestra de una vez, sin esperar a bajar
  for (const nd of [articulos[i], ...articulos[i].querySelectorAll('[data-anim]')]) nd.dataset.e = 'visto'
  articulos.forEach((a, k) => a.classList.toggle('activo', k === i))
  requestAnimationFrame(() => dispatchEvent(new Event('scroll')))
  fichas.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1 })
  const art = articulos[i]
  // el carrusel estuvo oculto: vuelve a la primera captura
  const c = art.querySelector('.carrusel')
  if (c) {
    const p = c.querySelector('.car-pista'); p.scrollLeft = 0
    delete c.dataset.destino; delete c.dataset.cuando; c.dataset.ultimo = Date.now()
    c.querySelectorAll('.car-puntos button').forEach((b, k) => (k === 0 ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')))
  }
  if (!porUsuario) return
  // en pantallas chicas el detalle puede quedar fuera de la vista: se baja hasta él
  const r = art.getBoundingClientRect()
  if (r.top > innerHeight * 0.75) art.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })
  dispatchEvent(new CustomEvent('proyecto:elegido', { detail: { id: art.dataset.proyecto, nombre: art.dataset.nombre } }))
}

// teclado de las pestañas: flechas, Inicio y Fin
lista.addEventListener('keydown', (e) => {
  const n = fichas.length, mapa = { ArrowRight: actual + 1, ArrowDown: actual + 1, ArrowLeft: actual - 1, ArrowUp: actual - 1, Home: 0, End: n - 1 }
  if (!(e.key in mapa)) return
  e.preventDefault(); const i = (mapa[e.key] + n) % n; elige(i, true); fichas[i].focus(); fichas[i].scrollIntoView({ block: 'nearest', inline: 'nearest' })
})

// el proyecto que esté a la vista, para que ORI hable de ese
export const proyectoActual = () => articulos[actual]?.dataset.proyecto
window.__proyectoActual = proyectoActual
elige(0)
