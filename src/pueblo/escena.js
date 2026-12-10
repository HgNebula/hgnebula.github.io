// Animaciones de entrada/salida al hacer scroll + pantalla de equipo (tecnologías).
// [icono, nombre, grupo, descripción]
const TEC = {
  java: ['java', 'Java', 'Backend', 'Spring Boot, APIs REST y autenticación JWT en proyectos de trabajo.'],
  javascript: ['javascript', 'JavaScript', 'Lenguaje', 'La base de mis sitios, paneles y apps móviles.'],
  typescript: ['typescript', 'TypeScript', 'Lenguaje', 'Angular, React y React Native con tipado estricto.'],
  python: ['python', 'Python', 'Lenguaje', 'Scripts y automatización de tareas.'],
  csharp: ['csharp', 'C#', 'Lenguaje', 'Mi stack principal de práctica: ASP.NET Core y pruebas con xUnit.'],
  dotnet: ['dotnetcore', '.NET', 'Backend', 'ASP.NET Core, Entity Framework y Clean Architecture (proyecto Mercaderismo).'],
  php: ['php', 'PHP', 'Backend', 'RigelTrace y la segunda implementación de la API de MintakaRQ.'],
  spring: ['spring', 'Spring Boot', 'Backend', 'APIs con JWT para la app de marcación de visitas y MintakaRQ.'],
  angular: ['angular', 'Angular', 'Frontend', 'Panel del analista de Mercaderismo y la PWA instalable.'],
  react: ['react', 'React', 'Frontend', 'MintakaRQ: tabla, Kanban y cronograma.'],
  rn: ['react', 'React Native', 'Móvil', 'Apps Android con cámara, GPS y modo sin conexión (Expo).'],
  tailwind: ['tailwindcss', 'Tailwind CSS', 'Frontend', 'Interfaces rápidas y consistentes.'],
  sqlserver: ['microsoftsqlserver', 'SQL Server', 'Datos', 'Base de datos de Mercaderismo, con Entity Framework.'],
  mysql: ['mysql', 'MySQL', 'Datos', 'Datos de MintakaRQ y RigelTrace.'],
  docker: ['docker', 'Docker', 'Herramientas', 'Contenedores para el backend y la base de datos.'],
  git: ['git', 'Git y Actions', 'Herramientas', 'Control de versiones e integración continua en GitHub Actions.'],
  azure: ['azure', 'Azure', 'Nube', 'Acceso con Microsoft 365 y adjuntos en Blob Storage.'],
  androidstudio: ['androidstudio', 'Android Studio', 'Móvil', 'Compilación, depuración y pruebas de las apps Android (con Robolectric, sin emulador).'],
  android: ['android', 'Android', 'Móvil', 'Apps de campo con cámara, GPS y modo sin conexión, y ChineseWithOri, mi app nativa para estudiar chino.'],
  kotlin: ['kotlin', 'Kotlin', 'Lenguaje', 'ChineseWithOri: app Android nativa con repaso espaciado, lecturas graduadas y práctica de escritura.'],
  compose: ['jetpackcompose', 'Jetpack Compose', 'Móvil', 'Toda la interfaz de ChineseWithOri: lector, trazos animados y dibujos hechos con código.'],
  expo: ['expo', 'Expo', 'Móvil', 'Base de mis apps en React Native: cámara, ubicación y compilación de los instaladores.'],
  sqlite: ['sqlite', 'SQLite', 'Datos', 'Guarda los datos en el teléfono para trabajar sin conexión.'],
}
// casillas alrededor del personaje: [tecnología, x, y] en unidades de casilla (el panel mide 6 casillas de ancho)
const EQUIPADAS = [['csharp', 0.6, 0], ['java', 0.05, 0.6], ['php', 0.05, 1.65], ['python', 0.6, 2.2], ['typescript', 4.4, 0], ['javascript', 4.95, 0.6], ['dotnet', 4.95, 1.65], ['spring', 4.4, 2.2]]
const INVENTARIO = [['angular', 'react', 'rn', 'tailwind'], ['sqlserver', 'mysql', 'docker', 'git', 'azure'], ['kotlin', 'compose', 'android', 'androidstudio'], ['expo', 'sqlite', null, null, null]] // filas alternadas de 4, 5, 4, 5
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches
const html = document.documentElement

// ---------- casillas ----------
const izq = document.getElementById('eq-izq'), inv = document.getElementById('inv'), detalle = document.getElementById('detalle')
let sel = null, n = 0
const casilla = (clave, x, y, padre) => {
  const t = clave && TEC[clave], b = document.createElement('button')
  b.type = 'button'; b.className = 'casilla' + (t ? '' : ' vacia'); b.setAttribute('role', 'listitem')
  b.style.setProperty('--x', x); b.style.setProperty('--y', y); b.style.setProperty('--i', n++ % 9); b.dataset.anim = 'pop'
  if (t) {
    b.innerHTML = `<img src="${ICONOS}${t[0]}.svg" alt="" draggable="false">`; b.setAttribute('aria-label', t[1])
    const mostrar = () => { sel?.classList.remove('sel'); sel = b; b.classList.add('sel'); detalle.innerHTML = `<b>${t[1]} <small>· ${t[2]}</small></b><span>${t[3]}</span>` }
    b.addEventListener('mouseenter', mostrar); b.addEventListener('focus', mostrar); b.addEventListener('click', mostrar)
  } else { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true') }
  padre.append(b)
}
const ICONOS = '/pueblo/iconos/'
for (const [c, x, y] of EQUIPADAS) casilla(c, x, y, izq)
INVENTARIO.forEach((fila, f) => fila.forEach((c, i) => casilla(c, i + (f % 2 === 0 ? 0.5 : 0), f * 0.5, inv)))

// ---------- flechas: giran al personaje (que sigue caminando en el sitio) ----------
const flechas = [...document.querySelectorAll('.eq-flechas .flecha')]
for (const b of flechas) b.addEventListener('click', () => {
  flechas.forEach((o) => o.classList.toggle('sel', o === b))
  window.dispatchEvent(new CustomEvent('yo-vista', { detail: b.dataset.v }))
})
// con el teclado: las flechas del teclado también giran al personaje cuando el foco está en el grupo
document.querySelector('.eq-flechas')?.addEventListener('keydown', (e) => {
  const m = { ArrowLeft: 'izq', ArrowRight: 'der', ArrowUp: 'arriba', ArrowDown: 'abajo' }[e.key]; if (!m) return
  e.preventDefault(); flechas.find((b) => b.dataset.v === m)?.click()
})

// ---------- entrada / salida por scroll ----------
const sel2 = 'main .marco, main .cinta, main .rejilla > *, main .carrusel, main .acciones, main .baja'
const nodos = new Set([...document.querySelectorAll(sel2)])
document.querySelectorAll('[data-anim]').forEach((nd) => nodos.add(nd))
const lista = [...nodos].filter((nd) => !nd.closest('[data-anim]') || nd.hasAttribute('data-anim'))
for (const nd of lista) {
  if (!nd.dataset.anim) {
    const hermanos = nd.parentElement ? [...nd.parentElement.children] : [nd], i = hermanos.indexOf(nd)
    nd.dataset.anim = nd.matches('.cinta') ? 'zoom' : nd.parentElement.matches('.rejilla') ? (i % 2 ? 'der' : 'izq') : 'arriba'
    nd.style.setProperty('--i', nd.parentElement.matches('.rejilla, .capturas') ? i : 0)
  }
}
html.classList.add('anima')
const estado = () => {
  const vh = innerHeight
  for (const nd of lista) {
    const r = nd.getBoundingClientRect()
    const e = r.top > vh * 0.9 ? 'antes' : r.bottom < vh * 0.14 ? 'despues' : 'visto'
    if (nd.dataset.e !== e) nd.dataset.e = e
  }
}
let pend = false
const pide = () => { if (!pend) { pend = true; requestAnimationFrame(() => { pend = false; estado() }) } }
addEventListener('scroll', pide, { passive: true }); addEventListener('resize', pide)
estado()
void calmo

// ---------- «Mi equipo» en 3D: three.js se descarga solo al acercarse al libro (no frena la carga inicial) ----------
const equipo = document.getElementById('equipo')
if (equipo && !calmo && 'IntersectionObserver' in window) {
  new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return
    o.disconnect(); import('./libro3d.js').then((m) => m.monta(equipo)).catch(() => {}) // si falla, queda el libro plano
  }, { rootMargin: '700px 0px' }).observe(equipo)
}
