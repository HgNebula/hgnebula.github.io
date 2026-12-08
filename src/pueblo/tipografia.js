// «Tipografía sencilla»: cambia la letra pixelada por la del sistema en todo el portafolio.
// La preferencia se guarda en localStorage con una clave compartida: las demos en vivo (mismo dominio)
// la leen y su ORI (ori-guia ≥ 1.2.0) también cambia de letra.
const CLAVE = 'portafolio:tipografia'
const raiz = document.documentElement
const botones = [...document.querySelectorAll('[data-tipografia]')]

export const esSencilla = () => raiz.classList.contains('tipo-sencilla')

function pinta() {
  const si = esSencilla()
  for (const b of botones) {
    b.setAttribute('aria-pressed', String(si))
    b.title = si ? 'Volver a la letra pixelada' : 'Cambia la letra pixelada por una más fácil de leer'
  }
}

function aplica(si, avisa) {
  raiz.classList.toggle('tipo-sencilla', si)
  try { if (si) localStorage.setItem(CLAVE, 'sencilla'); else localStorage.removeItem(CLAVE) } catch {}
  pinta()
  if (avisa) dispatchEvent(new CustomEvent('ori:di', { detail: si
    ? { texto: '¡Entendido! Cambié la letra por una más sencilla. Espero que ahora me entiendas mejor.', feliz: true }
    : { texto: '¡Volvió la letra pixelada! Si te cuesta leerla, la cambias otra vez desde el menú de arriba a la derecha.', feliz: true } }))
}

for (const b of botones) b.addEventListener('click', () => aplica(!esSencilla(), true))
// si se cambia en otra pestaña del portafolio, esta también se actualiza
addEventListener('storage', (e) => { if (e.key === CLAVE || e.key === null) aplica(e.newValue === 'sencilla', false) })
pinta()
