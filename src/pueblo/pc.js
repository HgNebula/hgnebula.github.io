// La computadora de Darlan (modo jugar): al usar cualquiera de las computadoras de la casa se "enciende" una pantalla
// con su propio escritorio. Arranca (unos instantes, se salta con un clic o una tecla), muestra un ícono por proyecto
// y cada ícono abre una ventana con la ficha completa del proyecto (la misma de la página: una sola fuente).
// Sin emojis: los íconos son la primera captura de cada proyecto o un dibujo pixel art.

const ICONO = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="#6b3a22" d="M4 1h8v1h1v12h-1v1H4v-1H3V2h1z"/><path fill="#f6dfb3" d="M4 3h8v9H4z"/><path fill="#c91f2b" d="M7 4h2v1h1v2H9v1H8v1H7V8H6V7H5V5h1V4zM7 5v2h2V5z"/><path fill="#6b3a22" d="M7 13h2v1H7z"/></svg>'
const NOTA = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="#3b2a1e" d="M3 1h8l3 3v11H3z"/><path fill="#fffaf0" d="M4 2h6v3h3v9H4z"/><path fill="#d8c8a8" d="M11 2l2 2h-2z"/><path fill="#7a8aa0" d="M5 7h7v1H5zM5 9h7v1H5zM5 11h5v1H5z"/></svg>'

const MANDO = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="#1f2340" d="M3 4h10v1h1v1h1v6h-1v1h-3v-1h-1v-1H7v1H6v1H3v-1H2v-1H1V6h1V5h1z"/><path fill="#4b5bd6" d="M3 5h10v1h1v6h-2v-1h-1v-1H5v1H4v1H2V6h1z"/><path fill="#fff" d="M4 7h1V6h1v1h1v1H6v1H5V8H4z"/><path fill="#ffc71b" d="M11 6h1v1h-1z"/><path fill="#e8434b" d="M12 7h1v1h-1zM10 7h1v1h-1z"/><path fill="#5ed36b" d="M11 8h1v1h-1z"/></svg>'
const JUEGO = 'jueguito/index.html' // copia de la build del juego (public/jueguito), relativa a la página

// fondo de escritorio: colina verde y cielo con nubes, pintado a 160×100 y ampliado en pixelado (dibujo propio)
function pintaFondo() {
  const W = 160, H = 100, c = document.createElement('canvas'); c.width = W; c.height = H; c.className = 'pc-fondo'; c.setAttribute('aria-hidden', 'true')
  const g = c.getContext('2d')
  let sem = 7; const azar = () => ((sem = (sem * 16807) % 2147483647) / 2147483647)
  const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1) }
  // cielo en franjas con tramado entre una y otra
  const cielo = ['#1f5fc4', '#2a6fd0', '#3880da', '#4990e2', '#5ba1e8', '#70b2ee', '#86c2f2', '#9dd0f5']
  const banda = 8
  for (let y = 0; y < 66; y++) {
    const f = y / banda, i = Math.min(cielo.length - 1, Math.floor(f)), j = Math.min(cielo.length - 1, i + 1), t = f - i
    for (let x = 0; x < W; x++) px(x, y, t > 0.6 && (x + y) % 2 === 0 ? cielo[j] : t > 0.8 ? cielo[j] : cielo[i])
  }
  // nubes: grupos de círculos en bloque, con sombra abajo
  const nube = (cx, cy, r) => {
    const bolas = [[0, 0, r], [-r * 0.9, r * 0.25, r * 0.7], [r * 0.95, r * 0.2, r * 0.75], [r * 1.7, r * 0.45, r * 0.5], [-r * 1.6, r * 0.5, r * 0.45]]
    for (let y = -r * 1.2; y <= r * 1.2; y++) for (let x = -r * 2.4; x <= r * 2.4; x++) {
      let dentro = false, abajo = 0
      for (const [bx, by, br] of bolas) { const d = Math.hypot(x - bx, y - by); if (d <= br) { dentro = true; abajo = Math.max(abajo, (y - by) / br) } }
      if (!dentro || y > r * 0.75) continue
      px(Math.round(cx + x), Math.round(cy + y), abajo > 0.45 ? '#d6e6f6' : abajo > 0.1 ? '#f1f7fd' : '#ffffff')
    }
  }
  nube(138, 14, 5); nube(26, 36, 5); nube(102, 32, 4); nube(64, 44, 3); nube(150, 44, 2.5) // lejos de la fila de íconos
  // colina lejana (más azulada) y la colina principal con su curva suave
  const lejos = (x) => 58 + Math.sin(x * 0.045 + 2.2) * 4 + Math.sin(x * 0.11) * 1.2
  const cerca = (x) => 62 - Math.sin((x / W) * Math.PI * 0.95 + 0.25) * 12 + Math.sin(x * 0.07) * 1.5
  for (let x = 0; x < W; x++) for (let y = Math.round(lejos(x)); y < H; y++) px(x, y, y - lejos(x) < 1.5 ? '#8ccf8a' : '#6fb57a')
  const verdes = ['#9ee26a', '#7fd352', '#64c040', '#52aa36', '#43952e', '#367f27', '#2b6b20']
  for (let x = 0; x < W; x++) {
    const top = Math.round(cerca(x))
    for (let y = top; y < H; y++) {
      const d = y - top, base = Math.min(verdes.length - 1, Math.floor(d / 6 + (y / H) * 1.5)), t = (d / 6) % 1
      px(x, y, d < 2 ? '#b8ef7c' : t > 0.75 && (x + y) % 2 === 0 ? verdes[Math.min(verdes.length - 1, base + 1)] : verdes[base])
    }
  }
  // matas de pasto y florecitas sueltas
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(azar() * W), top = Math.round(cerca(x)), y = top + 4 + Math.floor(azar() * (H - top - 4))
    if (azar() < 0.12) { px(x, y, azar() < 0.5 ? '#fff6c8' : '#ffd0e0'); continue }
    px(x, y, '#2f7424'); px(x + 1, y - 1, '#2f7424'); px(x + 2, y, '#2f7424'); px(x + 1, y, '#5cb43a')
  }
  return c
}

export function creaPC({ limpia, alCerrar }) {
  const capa = document.createElement('div')
  capa.className = 'pc'; capa.hidden = true
  capa.setAttribute('role', 'dialog'); capa.setAttribute('aria-modal', 'true'); capa.setAttribute('aria-label', 'Computadora de Darlan')
  capa.innerHTML = `
    <div class="pc-monitor">
      <div class="pc-pantalla">
        <div class="pc-escritorio" role="list" aria-label="Proyectos"></div>
        <section class="pc-ventana" hidden aria-labelledby="pc-v-t">
          <header class="pc-v-cab"><span class="pc-v-ic"></span><h2 id="pc-v-t"></h2><button class="pc-v-x" type="button" aria-label="Cerrar ventana">×</button></header>
          <div class="pc-v-cuerpo libro-c"></div>
        </section>
        <div class="pc-barra">
          <span class="pc-inicio">DarlanOS</span>
          <span class="pc-tarea" hidden></span>
          <button class="pc-apagar" type="button">Apagar</button>
          <span class="pc-hora"></span>
        </div>
        <div class="pc-arranque" aria-hidden="true"><b>DarlanOS</b><span>Cargando proyectos…</span><i><u></u></i></div>
      </div>
      <span class="pc-led" aria-hidden="true"></span>
    </div>`
  ;(document.getElementById('hud') || document.body).append(capa)
  capa.querySelector('.pc-pantalla').prepend(pintaFondo())
  const pantalla = capa.querySelector('.pc-pantalla'), escritorio = capa.querySelector('.pc-escritorio')
  const ventana = capa.querySelector('.pc-ventana'), vTitulo = ventana.querySelector('h2'), vIcono = ventana.querySelector('.pc-v-ic'), vCuerpo = ventana.querySelector('.pc-v-cuerpo')
  const tarea = capa.querySelector('.pc-tarea'), hora = capa.querySelector('.pc-hora'), arranque = capa.querySelector('.pc-arranque')
  let iconos = [], reloj = 0, tArranque = 0, abierta = false, vistaVez = false, alSalirVentana = null

  // íconos: uno por proyecto de la página, más una nota de bienvenida
  function armaIconos() {
    const arts = [...document.querySelectorAll('#proyectos .proyecto[data-proyecto]')]
    const nota = { id: 'leeme', nombre: 'Léeme.txt', icono: NOTA, abre: () => {
      const d = document.createElement('div'); d.className = 'pc-nota'
      d.innerHTML = '<h3>Hola, soy Darlan</h3><p>Esta es mi computadora. Cada ícono del escritorio es un proyecto en el que trabajé (y hay un jueguito escondido): ábrelo para ver qué problema resolvía, cómo lo hice y con qué tecnologías.</p><p>Algunos tienen demo en vivo que puedes probar ahí mismo. Cuando termines, pulsa «Apagar» (o Esc) para volver a la casa.</p>'
      return d
    } }
    const juego = { id: 'jueguito', nombre: 'Jueguito.exe', icono: MANDO, juego: true, abre: () => {
      const d = document.createElement('div'); d.className = 'pc-juego'
      const f = document.createElement('iframe'); f.src = JUEGO; f.title = 'Jueguito'; f.allow = 'autoplay; fullscreen'
      const ayuda = document.createElement('p'); ayuda.className = 'pc-juego-ayuda'; ayuda.textContent = 'Haz clic en el juego para jugar · Esc o × para salir'
      f.addEventListener('load', () => {
        try { f.contentWindow.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); cierraVentana() } }) } catch { /* otro origen: queda la × */ }
        f.focus()
      })
      d.append(f, ayuda)
      window.__musica?.calla?.(true) // el juego trae su propia música
      alSalirVentana = () => window.__musica?.calla?.(false)
      return d
    } }
    const lista = [nota, juego, ...arts.map((a) => {
      const img = a.querySelector('.carrusel img')
      return { id: a.dataset.proyecto, nombre: a.dataset.nombre, lema: a.dataset.lema, img: img?.getAttribute('src'), icono: ICONO, abre: () => limpia(a) }
    })]
    escritorio.replaceChildren()
    iconos = lista.map((p) => {
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'pc-icono'; b.dataset.id = p.id; b.setAttribute('role', 'listitem')
      if (p.lema) b.title = p.lema
      const ic = document.createElement('span'); ic.className = 'pc-ic'
      if (p.img) { const m = document.createElement('img'); m.src = p.img; m.alt = ''; m.loading = 'lazy'; m.decoding = 'async'; ic.append(m) } else ic.innerHTML = p.icono
      const n = document.createElement('span'); n.className = 'pc-nombre'; n.textContent = p.nombre
      b.append(ic, n)
      b.addEventListener('click', () => abreVentana(p, ic))
      escritorio.append(b)
      return b
    })
  }

  function abreVentana(p, ic) {
    alSalirVentana?.(); alSalirVentana = null
    ventana.classList.toggle('con-juego', !!p.juego)
    vTitulo.textContent = p.nombre
    vIcono.replaceChildren(ic.cloneNode(true))
    vCuerpo.replaceChildren(p.abre()); vCuerpo.scrollTop = 0
    ventana.hidden = false; ventana.classList.remove('entra'); void ventana.offsetWidth; ventana.classList.add('entra')
    tarea.textContent = p.nombre; tarea.hidden = false
    iconos.forEach((b) => b.classList.toggle('sel', b.dataset.id === p.id))
    ventana.querySelector('.pc-v-x').focus()
  }
  function cierraVentana() {
    if (ventana.hidden) return false
    ventana.hidden = true; tarea.hidden = true; vCuerpo.replaceChildren() // quita el juego (y su sonido) si estaba abierto
    alSalirVentana?.(); alSalirVentana = null
    escritorio.querySelector('.pc-icono.sel')?.focus()
    return true
  }
  const pintaHora = () => { const d = new Date(); hora.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') }
  const terminaArranque = () => { clearTimeout(tArranque); arranque.classList.add('listo'); (escritorio.querySelector('.pc-icono.sel') || iconos[0])?.focus() }

  ventana.querySelector('.pc-v-x').addEventListener('click', cierraVentana)
  capa.querySelector('.pc-apagar').addEventListener('click', () => alCerrar())
  arranque.addEventListener('click', terminaArranque)
  capa.addEventListener('click', (e) => { if (e.target === capa) alCerrar() }) // clic fuera del monitor: apagar

  return {
    // devuelve la función que la apaga (la llama el modo jugar al cerrar)
    abre(marcado) {
      armaIconos()
      iconos.forEach((b) => b.classList.toggle('sel', b.dataset.id === marcado))
      ventana.hidden = true; tarea.hidden = true
      arranque.classList.remove('listo'); arranque.style.setProperty('--dura', vistaVez ? '0.45s' : '1.1s')
      capa.hidden = false; pantalla.classList.remove('enciende'); void pantalla.offsetWidth; pantalla.classList.add('enciende')
      tArranque = setTimeout(terminaArranque, vistaVez ? 550 : 1300); vistaVez = true
      pintaHora(); clearInterval(reloj); reloj = setInterval(pintaHora, 15000)
      abierta = true
      return () => { abierta = false; clearTimeout(tArranque); clearInterval(reloj); capa.hidden = true; vCuerpo.replaceChildren(); alSalirVentana?.(); alSalirVentana = null }
    },
    // Esc: primero cierra la ventana abierta; si no había, deja que se apague la computadora
    escape() { if (!abierta) return false; if (!arranque.classList.contains('listo')) { terminaArranque(); return true } return cierraVentana() },
    get abierta() { return abierta },
  }
}
