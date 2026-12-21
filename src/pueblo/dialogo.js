// Cuadro de conversación de los personajes con nombre (Darlan y Nathaly): texto a la izquierda que se escribe letra a letra
// y, a la derecha, el retrato grande con su expresión (mueve la boca al hablar y parpadea) y una placa con el nombre.
// Se avanza con clic, E, espacio o Enter; Escape lo cierra. conversa([...]) devuelve una promesa que se cumple al cerrar.
import { retrato, CARAS, PERSONAJES } from './personajes.js'
import { blip, suena } from './voz.js'

let caja = null, abierto = false, cerrarActual = null
export const dialogoAbierto = () => abierto

function arma() {
  caja = document.createElement('div')
  caja.className = 'dialogo'; caja.hidden = true
  caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-label', 'Conversación')
  caja.innerHTML = `<div class="dl-texto"><p class="dl-p" aria-hidden="true"></p><p class="sr-solo" aria-live="polite"></p><span class="dl-sigue" aria-hidden="true"></span></div>
    <div class="dl-lado"><div class="dl-retrato"><canvas width="64" height="64" aria-hidden="true"></canvas></div><div class="dl-nombre"></div>
      <div class="dl-reporte" hidden><button type="button" class="dl-rep-abre" aria-expanded="false">⚑ Reportar</button>
        <div class="dl-rep-menu" hidden role="group" aria-label="¿Qué tiene de malo?">
          <button type="button" data-motivo="dibujo">Dibujo ofensivo</button><button type="button" data-motivo="nombre">Nombre</button>
          <button type="button" data-motivo="frase">Frase</button><button type="button" data-motivo="otro">Otra cosa</button>
        </div><p class="dl-rep-msj" aria-live="polite"></p></div></div>`
  document.body.append(caja)
  // reportar: los clics aquí no avanzan la conversación
  const rep = caja.querySelector('.dl-reporte'), abre = rep.querySelector('.dl-rep-abre'), menu = rep.querySelector('.dl-rep-menu'), msj = rep.querySelector('.dl-rep-msj')
  rep.addEventListener('click', async (e) => {
    e.stopPropagation()
    const b = e.target.closest('button'); if (!b) return
    if (b === abre) { menu.hidden = !menu.hidden; abre.setAttribute('aria-expanded', String(!menu.hidden)); if (!menu.hidden) menu.querySelector('button').focus(); return }
    if (!b.dataset.motivo || !rep.reporta) return
    menu.hidden = true; abre.hidden = true; msj.textContent = 'Enviando…'
    try { await rep.reporta(b.dataset.motivo); msj.textContent = 'Gracias. Lo revisaremos.' }
    catch (err) { msj.textContent = err.codigo === 'espera' ? 'Ya enviaste muchos reportes hoy.' : 'No se pudo enviar. Inténtalo luego.'; abre.hidden = false }
  })
  return caja
}

// lineas: [{ quien: 'nathaly' | 'darlan', cara: 'feliz', texto: '...' }]
// los vecinos de los visitantes traen además nombre, retrato (promesa de la hoja, ver vecinos-retrato.js) y voz
export function conversa(lineas) {
  if (abierto) return Promise.resolve()
  const c = caja || arma(), p = c.querySelector('.dl-p'), sr = c.querySelector('.sr-solo'), nom = c.querySelector('.dl-nombre'), cv = c.querySelector('canvas'), g = cv.getContext('2d')
  abierto = true; c.hidden = false; c.classList.remove('sale')
  let i = -1, escrito = 0, texto = '', hoja = null, cara = CARAS.normal, boca = 0, tLetra = 0, tBoca = 0, tParpadeo = performance.now() + 2500, parpadea = 0, raf = 0, listo = false
  return new Promise((fin) => {
    const pinta = (ahora) => {
      if (!hoja) return
      const hablando = !listo && escrito < texto.length
      if (hablando && ahora - tBoca > 130) { boca ^= 1; tBoca = ahora }
      if (!hablando) boca = 0
      if (ahora > tParpadeo) { parpadea = ahora + 130; tParpadeo = ahora + 2200 + Math.random() * 2600 }
      const [cx, cy] = cara[boca]
      const cierra = ahora < parpadea && cara.parpadea
      const [fx, fy] = cierra ? cara.parpadea : [cx, cy]
      g.clearRect(0, 0, 64, 64); g.drawImage(cara.fx ? hoja.fx : hoja.limpia, fx * 64, fy * 64, 64, 64, 0, 0, 64, 64)
    }
    const bucle = (ahora) => {
      if (!listo && escrito < texto.length && ahora - tLetra > 26) {
        // avanza 1 letra (2 si va con prisa); las pausas en la puntuación dan ritmo
        const ch = texto[escrito]; escrito++; tLetra = ahora + ('.!?…'.includes(ch) ? 180 : ',;:'.includes(ch) ? 90 : 0)
        p.textContent = texto.slice(0, escrito)
        if (suena(ch)) blip(lineas[i].voz || lineas[i].quien, true)
        if (escrito >= texto.length) termina()
      }
      pinta(ahora); raf = requestAnimationFrame(bucle)
    }
    const termina = () => { listo = true; escrito = texto.length; p.textContent = texto; c.classList.add('listo') }
    const siguiente = async () => {
      i++
      if (i >= lineas.length) return cierra()
      const l = lineas[i], per = PERSONAJES[l.quien] || { nombre: l.nombre || 'Vecino' }
      texto = l.texto; escrito = 0; listo = false; p.textContent = ''; sr.textContent = `${per.nombre}: ${texto}`; c.classList.remove('listo')
      nom.textContent = per.nombre; c.dataset.quien = l.quien
      const rep = c.querySelector('.dl-reporte'); rep.hidden = !l.reporta; rep.reporta = l.reporta || null
      rep.querySelector('.dl-rep-menu').hidden = true; rep.querySelector('.dl-rep-abre').hidden = false; rep.querySelector('.dl-rep-abre').setAttribute('aria-expanded', 'false'); rep.querySelector('.dl-rep-msj').textContent = ''
      cara = CARAS[l.cara] || CARAS.normal
      // el pueblo muestra la emoción sobre la cabeza del que habla
      dispatchEvent(new CustomEvent('dialogo:linea', { detail: { quien: l.quien, cara: l.cara } }))
      hoja = null; hoja = await (l.retrato || retrato(l.quien))
    }
    const avanza = () => { if (!listo) termina(); else siguiente() }
    const cierra = () => {
      cancelAnimationFrame(raf); removeEventListener('keydown', tecla, true); c.removeEventListener('click', avanza)
      cerrarActual = null; c.classList.add('sale'); setTimeout(() => { c.hidden = true; abierto = false; fin() }, 160)
    }
    const tecla = (e) => {
      if (e.target.closest?.('.dl-reporte') && ['Space', 'Enter'].includes(e.code)) return
      if (['KeyE', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) avanza() }
      else if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); cierra() }
      else if (/^(Arrow|Key[WASD])/.test(e.code)) { e.preventDefault(); e.stopImmediatePropagation() } // no se camina mientras se conversa
    }
    addEventListener('keydown', tecla, true); c.addEventListener('click', avanza); cerrarActual = cierra
    siguiente(); raf = requestAnimationFrame(bucle)
  })
}
// permite avanzar desde fuera (botón A del mando táctil)
export function avanzaDialogo() { caja?.click() }
export function cierraDialogo() { cerrarActual?.() }
