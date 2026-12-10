// La computadora de Darlan (modo jugar): al usar cualquiera de las computadoras de la casa se "enciende" una pantalla
// con su propio escritorio. Arranca (unos instantes, se salta con un clic o una tecla), muestra un ícono por proyecto
// y cada ícono abre una ventana con la ficha completa del proyecto (la misma de la página: una sola fuente).
// Sin emojis: los íconos son la primera captura de cada proyecto o un dibujo pixel art.

const ICONO = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="#6b3a22" d="M4 1h8v1h1v12h-1v1H4v-1H3V2h1z"/><path fill="#f6dfb3" d="M4 3h8v9H4z"/><path fill="#c91f2b" d="M7 4h2v1h1v2H9v1H8v1H7V8H6V7H5V5h1V4zM7 5v2h2V5z"/><path fill="#6b3a22" d="M7 13h2v1H7z"/></svg>'
const NOTA = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="#3b2a1e" d="M3 1h8l3 3v11H3z"/><path fill="#fffaf0" d="M4 2h6v3h3v9H4z"/><path fill="#d8c8a8" d="M11 2l2 2h-2z"/><path fill="#7a8aa0" d="M5 7h7v1H5zM5 9h7v1H5zM5 11h5v1H5z"/></svg>'

const MANDO = '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="#1f2340" d="M3 4h10v1h1v1h1v6h-1v1h-3v-1h-1v-1H7v1H6v1H3v-1H2v-1H1V6h1V5h1z"/><path fill="#4b5bd6" d="M3 5h10v1h1v6h-2v-1h-1v-1H5v1H4v1H2V6h1z"/><path fill="#fff" d="M4 7h1V6h1v1h1v1H6v1H5V8H4z"/><path fill="#ffc71b" d="M11 6h1v1h-1z"/><path fill="#e8434b" d="M12 7h1v1h-1zM10 7h1v1h-1z"/><path fill="#5ed36b" d="M11 8h1v1h-1z"/></svg>'
const JUEGO = 'jueguito/index.html' // copia de la build del juego (public/jueguito), relativa a la página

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
