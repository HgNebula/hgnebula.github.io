// Creador de vecinos: eliges piel, ojos, pelo, ropa y accesorios (capas del pack + arte nuevo de vecinos-arte.js), le pones nombre y una frase,
// y tu personaje se muda al pueblo. La vista previa usa el mismo armado que los vecinos del fondo.
import { armaPersona } from './granja/granja.js'
import { retratoVecino } from './vecinos-retrato.js'
import { CARAS } from './personajes.js'
import { abreRetoque } from './retoca.js'
import { CATALOGO, ORDEN, TITULOS, GRUPOS, COLOR, LIMITES, PERMITIDOS, valida, alAzar, aCapas, limpiaTexto } from './vecinos-catalogo.js'
import { revisa, revisaNombre } from './vecinos-modera.js'
import { miVecino, guarda, API, fichaTurnstile } from './vecinos.js'

const ERRORES = {
  palabra: 'Ese nombre o frase tiene palabras que no se permiten en el pueblo.',
  enlace: 'Sin enlaces ni @usuarios, porfa.',
  spam: 'Demasiadas letras repetidas.',
  reservado: 'Ese nombre está reservado para los personajes del pueblo. Elige otro.',
  caracteres: 'Solo letras, números y signos básicos (sin emojis).',
  ia: 'Nuestro moderador no aprobó ese nombre o frase. Prueba con algo más amable.',
  revision: 'No pudimos revisar tu texto ahora mismo. Inténtalo en un rato.',
  dibujo: 'Nuestro moderador no aprobó el retoque del retrato. Cambia el dibujo o quítalo con «Quitar retoque».',
  'una-por-ip': 'Desde esta red (wifi) ya se crearon todos los vecinos permitidos por hoy. Prueba más tarde o créalo con los datos móviles; luego puedes volver al wifi sin problema.',
  datos: 'Revisa el nombre (al menos 2 letras) y la frase.',
  espera: 'Muchos cambios seguidos. Inténtalo en unos minutos.',
  'pueblo-lleno': 'Hoy llegaron muchísimos vecinos nuevos y el pueblo ya no recibe más por hoy. Vuelve mañana para crear el tuyo.',
  turnstile: 'No pudimos comprobar que eres una persona. Recarga la página e inténtalo de nuevo.',
  red: 'No hay conexión con el pueblo. Inténtalo en un rato.',
  retrato: 'No se pudo preparar el retoque del retrato. Quítalo con «Quitar retoque» o inténtalo otra vez.',
  servidor: 'El pueblo tuvo un problema al guardar. Espera un momento e inténtalo otra vez.',
  origen: 'Abre la página desde hgnebula.github.io para crear tu vecino.',
  llave: 'No se pudo recuperar tu vecino anterior. Recarga la página e inténtalo de nuevo.',
}
// cualquier otro fallo: el mensaje lleva el código, así quien lo reporte nos dice qué pasó
const errorDe = (e) => e?.codigo === 'servidor' && e.paso ? `${ERRORES.servidor} (código: ${e.paso})` : ERRORES[e?.codigo] || `No se pudo guardar (${e?.codigo || e?.name || 'error'}${e?.estado ? ' ' + e.estado : ''}). Inténtalo otra vez.`

const DIRS = ['abajo', 'izq', 'arriba', 'der'], DIR_I = { abajo: 0, arriba: 1, der: 2, izq: 2 }
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches

const dlg = document.createElement('dialog')
dlg.className = 'creador'; dlg.setAttribute('aria-labelledby', 'cr-titulo')
dlg.innerHTML = `
  <form method="dialog" novalidate>
    <h2 id="cr-titulo">Crea tu vecino</h2>
    <button class="cerrar" type="button" value="cancelar" aria-label="Cerrar">✕</button>
    <p class="cr-nota">Tu personaje se muda al pueblo y pasea por la calle y la plaza.</p>
    <div class="cr-cuerpo">
      <div class="cr-vista">
        <canvas width="32" height="32" role="img" aria-label="Vista previa de tu vecino"></canvas>
        <div class="cr-mini">
          <button type="button" data-gira aria-label="Girar">⟳ Girar</button>
          <button type="button" data-anda aria-pressed="false">Caminar</button>
        </div>
        <div class="cr-ret"><canvas width="64" height="64" role="img" aria-label="Retrato de tu vecino, como se ve al conversar"></canvas></div>
        <div class="cr-mini"><button type="button" data-cara aria-label="Cambiar la expresión del retrato">Cara: Normal</button><button type="button" data-retoca aria-label="Retocar el retrato a mano">✎ Retocar</button></div>
        <button class="cr-quita" type="button" data-quita-retoque hidden>Quitar retoque</button>
      </div>
      <div class="cr-opciones"></div>
    </div>
    <label class="cr-campo">Nombre <input name="nombre" maxlength="${LIMITES.nombre}" autocomplete="off" spellcheck="false" placeholder="¿Cómo se llama?" /></label>
    <label class="cr-campo">Lo que dice al saludar <input name="frase" maxlength="${LIMITES.frase}" autocomplete="off" placeholder="¡Hola! Acabo de mudarme al pueblo." /></label>
    <div class="cr-ts"></div>
    <p class="cr-error" role="alert"></p>
    <div class="cr-acciones">
      <span class="cr-mini cr-azar" role="group" aria-label="Personaje al azar">Al azar: <button type="button" data-azar="chico">Chico</button><button type="button" data-azar="chica">Chica</button></span>
      <button class="boton chico morado" type="submit" value="guardar">Mudarse al pueblo</button>
    </div>
  </form>`
document.body.append(dlg)

const form = dlg.querySelector('form'), lista = dlg.querySelector('.cr-opciones'), cv = dlg.querySelector('canvas'), g = cv.getContext('2d')
// retrato (el mismo que sale al conversar con tu vecino en el pueblo): se puede ver con cada expresión
const cvR = dlg.querySelector('.cr-ret canvas'), gR = cvR.getContext('2d'), btnCara = dlg.querySelector('[data-cara]')
const EXPRESIONES = [['normal', 'Normal'], ['feliz', 'Feliz'], ['risa', 'Risa'], ['sorpresa', 'Sorpresa'], ['serio', 'Serio'], ['molesta', 'Molesto'], ['timida', 'Tímido']]
let hojaR = null, expr = 0, parpadeo = 0
const err = dlg.querySelector('.cr-error'), nombre = form.elements.nombre, frase = form.elements.frase, btnAnda = dlg.querySelector('[data-anda]')
let d = miVecino() || alAzar(), dir = 0, anda = false, anims = null, pedido = 0, t0 = 0, raf = 0

// pestañas (Cuerpo, Pelo, Ropa, Accesorios); en cada una, filas ‹ valor › o muestras de color para tocar
const tabs = document.createElement('div'); tabs.className = 'cr-tabs'; tabs.setAttribute('role', 'tablist'); lista.prepend(tabs)
const salidas = {}, muestras = {}, paneles = []
GRUPOS.forEach(([titulo, claves], gi) => {
  const t = document.createElement('button'); t.type = 'button'; t.setAttribute('role', 'tab'); t.textContent = titulo; t.dataset.g = gi; t.setAttribute('aria-selected', String(gi === 0)); tabs.append(t)
  const panel = document.createElement('div'); panel.className = 'cr-panel'; panel.hidden = gi !== 0; panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-label', titulo); lista.append(panel); paneles.push(panel)
  for (const k of claves) {
    const fila = document.createElement('div')
    if (COLOR.has(k)) {
      fila.className = 'cr-fila cr-color'
      fila.innerHTML = `<span class="cr-k">${TITULOS[k]}</span><div class="cr-muestras" role="radiogroup" aria-label="${TITULOS[k]}"></div>`
      const caja = fila.querySelector('.cr-muestras')
      for (const [v, nom, cols] of CATALOGO[k]) {
        const m = document.createElement('button'); m.type = 'button'; m.dataset.k = k; m.dataset.v = v; m.title = nom; m.setAttribute('aria-label', nom); m.setAttribute('role', 'radio')
        m.style.setProperty('--c', k === 'colorPelo' ? cols[2] : cols[0]); m.style.setProperty('--s', k === 'colorPelo' ? cols[0] : cols[1]); caja.append(m)
      }
      muestras[k] = caja
    } else {
      fila.className = 'cr-fila'
      fila.innerHTML = `<span class="cr-k">${TITULOS[k]}</span><button type="button" data-k="${k}" data-d="-1" aria-label="${TITULOS[k]}: anterior">‹</button><output aria-live="polite"></output><button type="button" data-k="${k}" data-d="1" aria-label="${TITULOS[k]}: siguiente">›</button>`
      salidas[k] = fila.querySelector('output')
    }
    panel.append(fila)
  }
})
tabs.addEventListener('click', (e) => {
  const t = e.target.closest('[data-g]'); if (!t) return
  for (const b of tabs.children) b.setAttribute('aria-selected', String(b === t))
  paneles.forEach((p, i) => { p.hidden = i !== Number(t.dataset.g) })
})
lista.addEventListener('click', (e) => {
  const m = e.target.closest('button[data-v]'); if (m) { d = { ...d, [m.dataset.k]: m.dataset.v }; pinta(); return }
  const b = e.target.closest('button[data-k]'); if (!b) return
  const k = b.dataset.k, L = CATALOGO[k], i = L.findIndex(([v]) => v === d[k])
  d = { ...d, [k]: L[(i + Number(b.dataset.d) + L.length) % L.length][0] }; pinta()
})
for (const b of dlg.querySelectorAll('[data-azar]')) b.addEventListener('click', () => { d = { ...d, ...alAzar(b.dataset.azar) }; pinta() })
dlg.querySelector('[data-gira]').addEventListener('click', () => { dir = (dir + 1) % 4 })
btnAnda.addEventListener('click', () => { anda = !anda; btnAnda.setAttribute('aria-pressed', String(anda)) })
dlg.querySelector('[data-retoca]').addEventListener('click', async () => {
  const r = await abreRetoque(d); if (r === false) return // cancelado
  const { retoque, ...resto } = d; d = r ? { ...resto, retoque: r } : resto; pinta()
})
const btnQuita = dlg.querySelector('[data-quita-retoque]')
btnQuita.addEventListener('click', () => { const { retoque, ...resto } = d; d = resto; pinta() })
btnCara.addEventListener('click', () => { expr = (expr + 1) % EXPRESIONES.length; btnCara.textContent = 'Cara: ' + EXPRESIONES[expr][1] })
dlg.querySelector('.cerrar').addEventListener('click', () => dlg.close())

async function pinta() {
  for (const k of ORDEN) {
    if (salidas[k]) salidas[k].textContent = CATALOGO[k].find(([v]) => v === d[k])?.[1] ?? '—'
    if (muestras[k]) for (const m of muestras[k].children) m.setAttribute('aria-checked', String(m.dataset.v === d[k]))
  }
  const mio = ++pedido, a = await armaPersona({ ...aCapas(d), usa: ['quieto', 'anda'] })
  if (mio === pedido) anims = a
  btnQuita.hidden = !d.retoque
  const h = await retratoVecino(d)
  if (mio === pedido) hojaR = h
}
function cuadro(ahora) {
  raf = requestAnimationFrame(cuadro)
  if (!anims) return
  const h = anims[anda ? 'anda' : 'quieto'], n = anda ? 6 : 4, vel = anda ? 10 : 5
  const lado = DIRS[dir], fr = calmo ? 0 : Math.floor((ahora - t0) / 1000 * vel) % n, col = DIR_I[lado] * n + fr
  g.clearRect(0, 0, cv.width, cv.height)
  g.fillStyle = 'rgba(40,24,16,.28)'; g.beginPath(); g.ellipse(16, 28, 6, 2, 0, 0, Math.PI * 2); g.fill()
  g.save(); g.translate(16, 28); if (lado === 'izq') g.scale(-1, 1)
  g.drawImage(h.img, col * 32, 0, 32, 32, -16, -25, 32, 32); g.restore()
  if (hojaR) { // parpadea de vez en cuando, como en el cuadro de conversación
    const c = CARAS[EXPRESIONES[expr][0]], cierra = !calmo && c.parpadea && ahora % 3600 < 140, [fx, fy] = cierra ? c.parpadea : c[0]
    gR.clearRect(0, 0, 64, 64); gR.drawImage(c.fx ? hojaR.fx : hojaR.limpia, fx * 64, fy * 64, 64, 64, 0, 0, 64, 64)
  }
}

export function abreCreador() {
  const yo = miVecino()
  if (yo) d = yo
  nombre.value = yo?.nombre || ''; frase.value = yo?.frase || ''; err.textContent = ''
  dlg.querySelector('h2').textContent = yo ? 'Tu vecino' : 'Crea tu vecino'
  pinta(); t0 = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(cuadro)
  dlg.showModal(); (yo ? form.querySelector('[type=submit]') : nombre).focus({ preventScroll: true }); form.scrollTop = 0
}
dlg.addEventListener('close', () => cancelAnimationFrame(raf))
// tocar fuera del papel cierra
dlg.addEventListener('pointerdown', (e) => { if (e.target === dlg) dlg.close() })

form.addEventListener('submit', async (e) => {
  e.preventDefault()
  // revisión inmediata (la definitiva la hace el servidor, con la misma lista y además con IA)
  const n = limpiaTexto(nombre.value, LIMITES.nombre), f = limpiaTexto(frase.value, LIMITES.frase)
  if (n.length < 2) { err.textContent = 'Ponle un nombre (al menos 2 letras).'; nombre.focus(); return }
  if (!PERMITIDOS.test(n) || !PERMITIDOS.test(f)) { err.textContent = ERRORES.caracteres; return }
  const malo = revisaNombre(n) || revisa(f); if (malo) { err.textContent = ERRORES[malo]; return }
  const v = valida({ ...d, nombre: n, frase: f })
  if (!v) { err.textContent = ERRORES.datos; return }
  const nuevo = !miVecino()
  const btn = form.querySelector('[type=submit]'); btn.disabled = true; err.textContent = API ? 'Mudándose…' : ''
  try { await guarda(v, () => fichaTurnstile(dlg.querySelector('.cr-ts'))); err.textContent = '' } catch (e) { console.warn('Guardar vecino', e); err.textContent = errorDe(e); return } finally { btn.disabled = false }
  dlg.close()
  const texto = nuevo ? `¡Bienvenido/a, ${v.nombre}! Ya te mudaste: búscate paseando por la calle y la plaza.` : `¡Listo! ${v.nombre} estrena look.`
  dispatchEvent(new CustomEvent('ori:di', { detail: { texto, feliz: true } }))
})

for (const b of document.querySelectorAll('[data-creador]')) b.addEventListener('click', abreCreador)
