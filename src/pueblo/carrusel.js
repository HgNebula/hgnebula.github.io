// Carrusel de capturas de los proyectos. El deslizamiento lo hace el navegador (scroll-snap):
// con el dedo, la rueda o las flechas del teclado. Aquí solo van los botones, los puntos, el
// arrastre con mouse y el avance automático.
// Todo va por delegación en `document` porque el modo jugar clona estas fichas dentro del libro
// (cloneNode no copia los eventos) y así los clones funcionan igual.
const CADA = 5000 // ms entre capturas
const quieto = matchMedia('(prefers-reduced-motion: reduce)')
const pista = (c) => c.querySelector('.car-pista')
const indice = (p) => Math.round(p.scrollLeft / Math.max(1, p.clientWidth))
// mientras dura el deslizamiento suave, la captura «actual» es hacia donde va (para clics seguidos)
const actual = (c) => (Date.now() - (+c.dataset.cuando || 0) < 700 ? +c.dataset.destino : indice(pista(c)))
const total = (p) => p.children.length

function ir(c, i, suave = true) {
  const p = pista(c), n = total(p)
  i = ((i % n) + n) % n // al pasar la última vuelve a la primera
  c.dataset.destino = i; c.dataset.cuando = Date.now()
  p.scrollTo({ left: i * p.clientWidth, behavior: suave && !quieto.matches ? 'smooth' : 'instant' })
  marca(c, i)
}
function marca(c, i) {
  c.querySelectorAll('.car-puntos button').forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')))
}

// ---------- botones y puntos ----------
document.addEventListener('click', (e) => {
  const b = e.target.closest('.carrusel button'); if (!b) return
  const c = b.closest('.carrusel'), i = actual(c)
  if (b.matches('.car-ant')) ir(c, i - 1)
  else if (b.matches('.car-sig')) ir(c, i + 1)
  else if (b.matches('.car-pausa')) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))
  else if (b.closest('.car-puntos')) ir(c, [...b.parentElement.children].indexOf(b))
  c.dataset.ultimo = Date.now() // tocar algo reinicia la cuenta del avance automático
})

// ---------- al deslizar a mano, los puntos siguen a la captura visible ----------
let pend = new Set()
document.addEventListener('scroll', (e) => {
  const p = e.target; if (!(p instanceof Element) || !p.matches('.car-pista')) return
  if (!pend.size) requestAnimationFrame(() => { for (const q of pend) marca(q.parentElement, actual(q.parentElement)); pend.clear() })
  pend.add(p)
}, { capture: true, passive: true })

// ---------- arrastre con mouse (el táctil ya lo resuelve el navegador) ----------
let arr = null
document.addEventListener('pointerdown', (e) => {
  const p = e.target.closest?.('.car-pista')
  if (!p || e.pointerType !== 'mouse' || e.button !== 0) return
  arr = { p, x: e.clientX, izq: p.scrollLeft, movio: false }
  e.preventDefault() // que no arrastre la imagen como archivo
})
addEventListener('pointermove', (e) => {
  if (!arr) return
  const dx = e.clientX - arr.x
  if (!arr.movio && Math.abs(dx) > 4) { arr.movio = true; arr.p.classList.add('arrastrando') }
  if (arr.movio) arr.p.scrollLeft = arr.izq - dx
})
addEventListener('pointerup', (e) => {
  if (!arr) return
  const { p, x, izq, movio } = arr; arr = null
  if (!movio) return
  p.classList.remove('arrastrando')
  const dx = e.clientX - x, desde = Math.round(izq / p.clientWidth)
  // basta con arrastrar un poco (1/6 del ancho) para pasar a la siguiente o volver a la anterior
  ir(p.parentElement, Math.abs(dx) > p.clientWidth / 6 ? desde - Math.sign(dx) : desde)
  p.parentElement.dataset.ultimo = Date.now()
})

// ---------- avance automático ----------
// Se detiene si: el visitante pidió menos movimiento, la pestaña está oculta, el carrusel no se ve,
// el mouse o el foco están encima, se presionó pausa, o se tocó hace menos de un intervalo.
setInterval(() => {
  if (quieto.matches || document.hidden) return
  for (const c of document.querySelectorAll('.carrusel')) {
    if (c.matches(':hover, :focus-within') || c.querySelector('.car-pausa[aria-pressed="true"]')) continue
    if (Date.now() - (+c.dataset.ultimo || 0) < CADA) continue
    const r = c.getBoundingClientRect()
    if (!r.width || r.bottom < 0 || r.top > innerHeight) continue
    if (!c.dataset.ultimo) { c.dataset.ultimo = Date.now(); continue } // recién aparece: espera un intervalo completo
    ir(c, actual(c) + 1)
  }
}, CADA)

// con menos movimiento no hay avance automático: el botón de pausa sobra
const pausa = () => document.documentElement.classList.toggle('car-quieto', quieto.matches)
quieto.addEventListener('change', pausa); pausa()
