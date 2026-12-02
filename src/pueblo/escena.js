// Animaciones de entrada/salida al hacer scroll + inventario de tecnologías.
const TEC = [
  ['java', 'Java', 'Backend', 'Spring Boot, APIs REST y autenticación JWT en proyectos de trabajo.'],
  ['javascript', 'JavaScript', 'Lenguaje', 'La base de mis sitios, paneles y apps móviles.'],
  ['typescript', 'TypeScript', 'Lenguaje', 'Angular, React y React Native con tipado estricto.'],
  ['python', 'Python', 'Lenguaje', 'Scripts y automatización de tareas.'],
  ['csharp', 'C#', 'Lenguaje', 'Mi stack principal de práctica: ASP.NET Core y pruebas con xUnit.'],
  ['dotnetcore', '.NET', 'Backend', 'ASP.NET Core, Entity Framework y Clean Architecture (proyecto Mercaderismo).'],
  ['php', 'PHP', 'Backend', 'RigelTrace y la segunda implementación de la API de MintakaRQ.'],
  ['spring', 'Spring Boot', 'Backend', 'APIs con JWT para la app de marcación de visitas y MintakaRQ.'],
  ['angular', 'Angular', 'Frontend', 'Panel del analista de Mercaderismo y la PWA instalable.'],
  ['react', 'React', 'Frontend', 'MintakaRQ: tabla, Kanban y cronograma.'],
  ['react', 'React Native', 'Móvil', 'Apps Android con cámara, GPS y modo sin conexión (Expo).'],
  ['microsoftsqlserver', 'SQL Server', 'Datos', 'Base de datos de Mercaderismo, con Entity Framework.'],
  ['mysql', 'MySQL', 'Datos', 'Datos de MintakaRQ y RigelTrace.'],
  ['tailwindcss', 'Tailwind CSS', 'Frontend', 'Interfaces rápidas y consistentes.'],
  ['docker', 'Docker', 'Herramientas', 'Contenedores para el backend y la base de datos.'],
  ['git', 'Git y Actions', 'Herramientas', 'Control de versiones e integración continua en GitHub Actions.'],
  ['azure', 'Azure', 'Nube', 'Acceso con Microsoft 365 y adjuntos en Blob Storage.'],
]
const FILAS = [4, 5, 4, 5]
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches
const html = document.documentElement

// ---------- inventario ----------
const inv = document.getElementById('inv'), detalle = document.getElementById('detalle')
let k = 0, sel = null
FILAS.forEach((n, fila) => {
  for (let c = 0; c < n; c++, k++) {
    const t = TEC[k], b = document.createElement('button')
    b.type = 'button'; b.className = 'casilla' + (t ? '' : ' vacia'); b.setAttribute('role', 'listitem')
    b.style.setProperty('--x', c + (fila % 2 === 0 ? 0.5 : 0)); b.style.setProperty('--f', fila); b.style.setProperty('--i', k)
    b.dataset.anim = 'pop'
    if (t) {
      b.innerHTML = `<img src="pueblo/iconos/${t[0]}.svg" alt="" draggable="false">`; b.setAttribute('aria-label', t[1])
      const mostrar = () => { sel?.classList.remove('sel'); sel = b; b.classList.add('sel'); detalle.innerHTML = `<b>${t[1]} <small>· ${t[2]}</small></b><span>${t[3]}</span>` }
      b.addEventListener('mouseenter', mostrar); b.addEventListener('focus', mostrar); b.addEventListener('click', mostrar)
    } else { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true') }
    inv.append(b)
  }
})

// ---------- retrato animado (el héroe del fondo) ----------
const cv = document.getElementById('retrato'), cx = cv.getContext('2d'); cx.imageSmoothingEnabled = false
const pintaRetrato = (t) => {
  const h = window.heroeIdle; if (!h) return
  cx.clearRect(0, 0, 64, 64)
  const f = Math.floor(t * 5) % h.n, alto = h.pie - h.tope + 1, sy = h.tope - 2, sh = alto + 4
  cx.drawImage(h.img, f * h.cw, sy, h.cw, sh, 32 - h.cw, 62 - sh * 2, h.cw * 2, sh * 2)
}
const bucle = (ms) => { pintaRetrato(ms / 1000); if (!calmo || !pintaRetrato.hecho) requestAnimationFrame(bucle); pintaRetrato.hecho = true }
addEventListener('heroe-listo', () => requestAnimationFrame(bucle)); if (window.heroeIdle) requestAnimationFrame(bucle)

// ---------- entrada / salida por scroll ----------
const sel2 = 'main .marco, main .cinta, main .rejilla > *, main .capturas figure, main .acciones, main .baja'
const nodos = new Set([...document.querySelectorAll(sel2)])
document.querySelectorAll('[data-anim]').forEach((n) => nodos.add(n))
const lista = [...nodos].filter((n) => !n.closest('[data-anim]') || n.hasAttribute('data-anim'))
for (const n of lista) {
  if (!n.dataset.anim) {
    const hermanos = n.parentElement ? [...n.parentElement.children] : [n], i = hermanos.indexOf(n)
    n.dataset.anim = n.matches('.cinta') ? 'zoom' : n.parentElement.matches('.rejilla') ? (i % 2 ? 'der' : 'izq') : 'arriba'
    n.style.setProperty('--i', n.parentElement.matches('.rejilla, .capturas') ? i : 0)
  }
}
html.classList.add('anima')
const estado = () => {
  const vh = innerHeight
  for (const n of lista) {
    const r = n.getBoundingClientRect()
    const e = r.top > vh * 0.9 ? 'antes' : r.bottom < vh * 0.14 ? 'despues' : 'visto'
    if (n.dataset.e !== e) n.dataset.e = e
  }
}
let pend = false
const pide = () => { if (!pend) { pend = true; requestAnimationFrame(() => { pend = false; estado() }) } }
addEventListener('scroll', pide, { passive: true }); addEventListener('resize', pide)
estado()
