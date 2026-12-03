// Reloj del pueblo (esfera día/noche del Farm RPG con su manecilla) y cintas bajo el libro de «Mi equipo»
// para elegir estación, hora y clima. El estado vive en el motor del fondo (window.__granja).
import { hojaFR, recorte } from './ui.js'
const ESTACIONES = ['Primavera', 'Verano', 'Otoño', 'Invierno']
const esperaMotor = () => new Promise((ok) => { const v = () => (window.__granja ? ok(window.__granja) : setTimeout(v, 100)); v() })

// cintas: [grupo, valor, nombre, cinta (x,y en Inventory/Extras.png), icono]
// icono: ['w', col, fila] = weather icons.png · ['h', col, fila] = HUD.png
const CINTAS = [
  ['est', 0, 'Primavera', [263, 195], ['w', 0, 1]],
  ['est', 1, 'Verano', [327, 195], ['w', 0, 0]],
  ['est', 2, 'Otoño', [327, 227], ['w', 2, 1]],
  ['est', 3, 'Invierno', [199, 195], ['w', 3, 1]],
  ['hora', 'dia', 'Día', [360, 195], ['w', 9, 2]],
  ['hora', 'noche', 'Noche', [232, 195], ['w', 4, 2]],
  ['hora', 'ciclo', 'Ciclo de día y noche', [199, 227], ['h', 5, 1]],
  ['tiempo', 'sol', 'Buen tiempo', [263, 227], ['w', 1, 1]],
  ['tiempo', 'lluvia', 'Lluvia', [232, 227], ['w', 3, 0]],
  ['tiempo', 'tormenta', 'Tormenta', [296, 195], ['w', 5, 0]],
]
const GRUPOS = { est: 'Estación', hora: 'Hora', tiempo: 'Clima' }

async function iniciar() {
  const [G, extras, clima, hud, esfera, mano, panel] = await Promise.all([esperaMotor(), hojaFR('Inventory/Extras.png'), hojaFR('weather icons.png'), hojaFR('HUD.png'), hojaFR('Clock/Clock.png'), hojaFR('Clock/clock hand.png'), hojaFR('Clock/Extras.png')])
  const icono = ([h, c, f], z = 2) => recorte(h === 'w' ? clima : hud, c * 16, f * 16, 16, 16, z).toDataURL()

  // ---------- cintas ----------
  const caja = document.getElementById('cintas')
  const botones = []
  if (caja) {
    for (const g of Object.keys(GRUPOS)) {
      const grupo = document.createElement('div'); grupo.className = 'c-grupo'; grupo.setAttribute('role', 'group'); grupo.setAttribute('aria-label', GRUPOS[g])
      const fila = document.createElement('div'); fila.className = 'c-fila'
      for (const [gr, valor, nombre, [cx, cy], ic] of CINTAS) {
        if (gr !== g) continue
        const b = document.createElement('button'); b.type = 'button'; b.className = 'cinta-c'; b.title = nombre; b.setAttribute('aria-label', nombre)
        b.style.setProperty('--fondo', `url(${recorte(extras, cx, cy, 18, 25, 1).toDataURL()})`)
        const i = document.createElement('img'); i.alt = ''; i.src = icono(ic); i.draggable = false; b.append(i)
        b.addEventListener('click', () => G.ponClima({ [gr]: valor }))
        Object.assign(b, { gr, valor, ic, img: i }); botones.push(b); fila.append(b)
      }
      grupo.append(fila, Object.assign(document.createElement('span'), { className: 'c-nombre', textContent: GRUPOS[g] }))
      caja.append(grupo)
    }
  }
  const nieve = icono(['w', 6, 0]), lluvia = icono(['w', 3, 0])
  const pinta = () => {
    for (const b of botones) b.setAttribute('aria-pressed', String(G.clima[b.gr] === b.valor))
    const ll = botones.find((b) => b.valor === 'lluvia'); if (ll) { const inv = G.clima.est === 3; ll.img.src = inv ? nieve : lluvia; ll.title = inv ? 'Nevada' : 'Lluvia'; ll.setAttribute('aria-label', ll.title) }
  }
  addEventListener('granja:clima', pinta); pinta()

  // ---------- reloj ----------
  const reloj = document.getElementById('reloj'); if (!reloj) return
  reloj.style.setProperty('--panel', `url(${recorte(panel, 140, 6, 60, 28, 1).toDataURL()})`)
  const cv = reloj.querySelector('.esfera'), g = cv.getContext('2d'), tHora = reloj.querySelector('.r-hora'), tDia = reloj.querySelector('.r-dia b'), tIc = reloj.querySelector('.r-ic')
  const icTiempo = { sol: icono(['w', 1, 1]), lluvia, tormenta: icono(['w', 5, 0]), nieve, noche: icono(['w', 4, 2]) }
  let antes = ''
  const tic = () => {
    const h = G.hora(), min = Math.floor((h * 24 * 60) / 10) * 10, hh = Math.floor(min / 60) % 24, mm = min % 60
    // manecilla: 8 posiciones, arriba = mediodía (sol), abajo = medianoche (luna)
    const f = ((Math.round((h - 0.5) * 8) % 8) + 8) % 8, est = Math.round(G.clima.est), noche = hh >= 20 || hh < 6
    const tiempo = G.clima.tiempo === 'sol' ? (noche ? 'noche' : 'sol') : G.clima.tiempo === 'lluvia' && est === 3 ? 'nieve' : G.clima.tiempo
    const clave = [f, hh, mm, est, tiempo].join()
    if (clave !== antes) {
      antes = clave
      g.clearRect(0, 0, 32, 32); g.drawImage(esfera, 0, 0); g.drawImage(mano, f * 32, 0, 32, 32, 0, 0, 32, 32)
      tHora.textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
      tDia.textContent = ESTACIONES[est]; tIc.style.backgroundImage = `url(${icTiempo[tiempo]})`
      reloj.setAttribute('aria-label', `Reloj del pueblo: ${tHora.textContent}, ${ESTACIONES[est].toLowerCase()}`)
    }
  }
  tic(); setInterval(tic, 250); reloj.hidden = false
}
iniciar().catch((e) => console.warn('Reloj no disponible', e))
