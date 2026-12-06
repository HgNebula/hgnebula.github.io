// Retoque del retrato: un pequeño editor de pixel art (tipo Aseprite) para corregir o personalizar el retrato que arma
// el generador. Reglas: solo se cambia el color de píxeles que ya existen en el personaje (no se puede pintar fuera de
// él) ni sobre ojos y boca, que cambian con cada expresión; lo que se pinta se aplica a las 15 expresiones. Antes de
// publicarse, el servidor revisa el dibujo con IA. Herramientas: lápiz (1 o 2 px), borrador (vuelve al color original),
// cuentagotas y relleno; deshacer y rehacer. Se maneja con ratón, dedo o teclado (flechas + Espacio).
// Zoom de 1× a 4× (botones o Ctrl + rueda; con la herramienta Mover o las barras se recorre) y una lupa redonda que
// sigue al ratón y muestra de más cerca lo que hay debajo.
// abreRetoque(d) → promesa con el retoque nuevo (undefined = sin retoque) o false si se canceló.
import { retratoBase, conRetoque } from './vecinos-retrato.js'
import { CARAS } from './personajes.js'
import { leeRetoque, armaRetoque, RETOQUE } from './vecinos-catalogo.js'

const Z = 6 // tamaño de cada píxel en el lienzo grande (con zoom 1×)
const ZOOM_MAX = 4, LUPA = 140, AUMENTO = 2 // lupa: diámetro en px de pantalla y cuánto acerca respecto a lo que se ve
const EXPR = [['normal', 'Normal'], ['feliz', 'Feliz'], ['risa', 'Risa'], ['sorpresa', 'Sorpresa'], ['serio', 'Serio'], ['molesta', 'Molesto'], ['timida', 'Tímido']]
const HERR = [['lapiz', '✎ Lápiz'], ['borra', '⌫ Borrador'], ['gotero', '◉ Cuentagotas'], ['relleno', '▧ Relleno'], ['mover', '✋ Mover']]
const aHex = (r, g, b) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')

const dlg = document.createElement('dialog')
dlg.className = 'creador retoca'; dlg.setAttribute('aria-labelledby', 'rt-titulo')
dlg.innerHTML = `
  <form method="dialog" novalidate>
    <h2 id="rt-titulo">Retoca tu retrato</h2>
    <button class="cerrar" type="button" aria-label="Cerrar sin guardar">✕</button>
    <p class="cr-nota">Cambia el color de lo que ya está dibujado: se aplica a todas las expresiones. Ojos y boca no se pintan (cambian al hablar). Antes de publicarse, una IA revisa el dibujo.</p>
    <div class="rt-cuerpo">
      <div class="rt-marco"><canvas class="rt-lienzo" width="${64 * Z}" height="${64 * Z}" tabindex="0" role="img" aria-label="Lienzo del retrato: flechas para moverte, Espacio para usar la herramienta, + y − para el zoom"></canvas></div>
      <div class="rt-lado">
        <div class="rt-herr" role="group" aria-label="Herramienta">${HERR.map(([k, t]) => `<button type="button" data-h="${k}" aria-pressed="${k === 'lapiz'}">${t}</button>`).join('')}</div>
        <div class="rt-fila"><span>Zoom</span><button type="button" data-zoom="-1" aria-label="Alejar">−</button><span class="rt-zoom" aria-live="polite">1×</span><button type="button" data-zoom="1" aria-label="Acercar">+</button><button type="button" data-lupa aria-pressed="true">🔍 Lupa</button></div>
        <div class="rt-fila"><span>Grosor</span><button type="button" data-grosor="1" aria-pressed="true">1</button><button type="button" data-grosor="2" aria-pressed="false">2</button></div>
        <div class="rt-fila"><span>Color</span><span class="rt-actual" aria-hidden="true"></span><label class="rt-libre">Otro <input type="color" value="#ff6688" aria-label="Elegir cualquier color" /></label></div>
        <div class="rt-paleta" role="radiogroup" aria-label="Colores del retrato"></div>
        <div class="rt-fila"><button type="button" data-deshacer>↶ Deshacer</button><button type="button" data-rehacer>↷ Rehacer</button></div>
        <button type="button" data-limpia>Quitar todo el retoque</button>
        <p class="rt-cuenta" aria-live="polite"></p>
      </div>
    </div>
    <div class="rt-caras" aria-label="Cómo queda en cada expresión"></div>
    <div class="cr-acciones">
      <button class="boton chico" type="button" data-cancela>Cancelar</button>
      <button class="boton chico morado" type="button" data-usa>Usar retoque</button>
    </div>
  </form>
  <canvas class="rt-lupa" width="${LUPA}" height="${LUPA}" aria-hidden="true" hidden></canvas>`
document.body.append(dlg)

const cv = dlg.querySelector('.rt-lienzo'), g = cv.getContext('2d'), paleta = dlg.querySelector('.rt-paleta'), actual = dlg.querySelector('.rt-actual')
const cuenta = dlg.querySelector('.rt-cuenta'), libre = dlg.querySelector('input[type=color]'), caras = dlg.querySelector('.rt-caras')
const marco = dlg.querySelector('.rt-marco'), lupa = dlg.querySelector('.rt-lupa'), gl = lupa.getContext('2d'), textoZoom = dlg.querySelector('.rt-zoom')
const minis = EXPR.map(([k, t]) => { const f = document.createElement('figure'), c = document.createElement('canvas'); c.width = c.height = 64; f.append(c); const fc = document.createElement('figcaption'); fc.textContent = t; f.append(fc); caras.append(f); return [k, c] })

let zoom = 1, conLupa = true, raton = null, arrastre = null
let base = null, cambios = new Map(), pendiente = null, antes = [], despues = [], herr = 'lapiz', grosor = 1, color = '#ff6688', cursor = [32, 32], pintando = false, ultimo = null, fin = null, tPrevia = 0

const original = (i) => { const d = base.cuadro0.data; return aHex(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) }
const visible = (i) => cambios.get(i) || original(i)
const coloresUsados = () => new Set(cambios.values())

function pinta() {
  const d = base.cuadro0.data, Z = cv.width / 64
  g.fillStyle = '#efcfb1'; g.fillRect(0, 0, cv.width, cv.height)
  for (let i = 0; i < 4096; i++) {
    if (!d[i * 4 + 3]) continue
    const x = (i & 63) * Z, y = (i >> 6) * Z
    g.fillStyle = visible(i); g.fillRect(x, y, Z, Z)
    if (!base.permitido[i]) { g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x, y, Z, Z) } // ojos y boca: se ven, pero no se pintan
  }
  g.strokeStyle = 'rgba(60,30,20,.12)'; g.lineWidth = 1; g.beginPath()
  for (let k = 1; k < 64; k++) { g.moveTo(k * Z + 0.5, 0); g.lineTo(k * Z + 0.5, cv.height); g.moveTo(0, k * Z + 0.5); g.lineTo(cv.width, k * Z + 0.5) }
  g.stroke()
  if (document.activeElement === cv) { g.strokeStyle = '#2a1e22'; g.lineWidth = 2; g.strokeRect(cursor[0] * Z + 1, cursor[1] * Z + 1, Z * grosor - 2, Z * grosor - 2) }
  cuenta.textContent = `${cambios.size} de ${RETOQUE.pixeles} píxeles · ${coloresUsados().size} de ${RETOQUE.colores} colores`
  previas()
  dibujaLupa()
}
// las 7 expresiones con el retoque puesto (como mucho una vez cada 120 ms mientras se pinta)
function previas(ya) {
  const ahora = performance.now(); if (!ya && ahora - tPrevia < 120) { clearTimeout(previas.t); previas.t = setTimeout(() => previas(true), 130); return }
  tPrevia = ahora
  const h = conRetoque(base, armaRetoque(cambios) || undefined)
  for (const [k, c] of minis) { const cara = CARAS[k], [fx, fy] = cara[0], x = c.getContext('2d'); x.clearRect(0, 0, 64, 64); x.drawImage(cara.fx ? h.fx : h.limpia, fx * 64, fy * 64, 64, 64, 0, 0, 64, 64) }
}
function armaPaleta() {
  // colores que ya tiene el retrato (ordenados de oscuro a claro) + los que se usaron en el retoque
  const d = base.cuadro0.data, vistos = new Map()
  for (let i = 0; i < 4096; i++) if (d[i * 4 + 3] && base.permitido[i]) { const h = original(i); vistos.set(h, (vistos.get(h) || 0) + 1) }
  for (const c of cambios.values()) vistos.set(c, 99)
  const lum = (h) => parseInt(h.slice(1, 3), 16) * 0.3 + parseInt(h.slice(3, 5), 16) * 0.59 + parseInt(h.slice(5, 7), 16) * 0.11
  const lista = [...vistos].filter(([, n]) => n > 2).map(([h]) => h).sort((a, b) => lum(a) - lum(b)).slice(0, 40)
  paleta.replaceChildren(...lista.map((h) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.c = h; b.style.setProperty('--c', h); b.setAttribute('role', 'radio'); b.setAttribute('aria-label', h); b.title = h; return b }))
  marcaColor()
}
function marcaColor() { actual.style.background = color; for (const b of paleta.children) b.setAttribute('aria-checked', String(b.dataset.c === color)) }
const avisa = (t) => { cuenta.textContent = t }

// ---------- herramientas ----------
function aplica(x, y) {
  for (let dy = 0; dy < grosor; dy++) for (let dx = 0; dx < grosor; dx++) {
    const px = x + dx, py = y + dy; if (px < 0 || py < 0 || px > 63 || py > 63) continue
    const i = py * 64 + px; if (!base.permitido[i]) continue
    if (herr === 'borra' || color === original(i)) { if (cambios.has(i)) { anota(); cambios.delete(i) } continue } // borrar o pintar del color original = sin retoque
    if (!cambios.has(i) && cambios.size >= RETOQUE.pixeles) { avisa(`Llegaste al máximo de ${RETOQUE.pixeles} píxeles retocados.`); return }
    if (!coloresUsados().has(color) && coloresUsados().size >= RETOQUE.colores) { avisa(`Llegaste al máximo de ${RETOQUE.colores} colores: usa uno que ya pusiste.`); return }
    if (cambios.get(i) !== color) { anota(); cambios.set(i, color) }
  }
}
function rellena(x, y) {
  const i0 = y * 64 + x; if (!base.permitido[i0]) return
  const de = visible(i0), cola = [i0], visto = new Set([i0])
  while (cola.length) {
    const i = cola.pop(), px = i & 63, py = i >> 6
    const vx = grosor; grosor = 1; aplica(px, py); grosor = vx
    for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = px + ax, ny = py + ay, j = ny * 64 + nx
      if (nx < 0 || ny < 0 || nx > 63 || ny > 63 || visto.has(j) || !base.permitido[j]) continue
      visto.add(j); if (visible(j) === de) cola.push(j)
    }
  }
}
function usa(x, y, nuevo) {
  const i = y * 64 + x
  if (herr === 'gotero') { if (base.cuadro0.data[i * 4 + 3]) { color = visible(i); libre.value = color; marcaColor(); elige('lapiz') } return }
  if (nuevo) guarda()
  if (herr === 'relleno') { if (nuevo) rellena(x, y) }
  else if (ultimo && !nuevo) { // trazo continuo entre el punto anterior y este
    const [x0, y0] = ultimo, n = Math.max(Math.abs(x - x0), Math.abs(y - y0)) || 1
    for (let k = 1; k <= n; k++) aplica(Math.round(x0 + (x - x0) * k / n), Math.round(y0 + (y - y0) * k / n))
  } else aplica(x, y)
  ultimo = [x, y]; pinta()
}
// al empezar un trazo se prepara el paso de deshacer; se anota solo si el trazo cambia algo
const guarda = () => { pendiente = new Map(cambios) }
const anota = () => { if (!pendiente) return; antes.push(pendiente); pendiente = null; if (antes.length > 60) antes.shift(); despues = [] }
function elige(h) { herr = h; cv.style.cursor = h === 'mover' ? 'grab' : ''; for (const b of dlg.querySelectorAll('[data-h]')) b.setAttribute('aria-pressed', String(b.dataset.h === h)) }

const punto = (e) => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * 64), Math.floor((e.clientY - r.top) / r.height * 64)] }
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault(); cv.setPointerCapture(e.pointerId)
  if (herr === 'mover' || e.button === 1) { arrastre = [e.clientX, e.clientY, marco.scrollLeft, marco.scrollTop]; return } // mover (o botón de la rueda)
  pintando = true; ultimo = null; const [x, y] = punto(e); cursor = [x, y]; usa(x, y, true) })
cv.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { raton = [e.clientX, e.clientY]; dibujaLupa() }
  if (arrastre) { marco.scrollLeft = arrastre[2] - (e.clientX - arrastre[0]); marco.scrollTop = arrastre[3] - (e.clientY - arrastre[1]); return }
  if (!pintando || herr === 'relleno' || herr === 'gotero') return; const [x, y] = punto(e); usa(x, y, false) })
const suelta = () => { arrastre = null; pintando = false; ultimo = null; previas(true) }
cv.addEventListener('pointerup', suelta); cv.addEventListener('pointercancel', suelta)
cv.addEventListener('pointerleave', () => { raton = null; dibujaLupa() })
marco.addEventListener('scroll', () => dibujaLupa())
// Ctrl + rueda (o el gesto de pellizcar del touchpad): zoom hacia donde está el ratón
marco.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); ponZoom(zoom + (e.deltaY < 0 ? 1 : -1), e) }, { passive: false })
cv.addEventListener('keydown', (e) => {
  if (e.key === '+' || e.key === '-') { e.preventDefault(); ponZoom(zoom + (e.key === '+' ? 1 : -1)); return }
  const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
  if (m) { e.preventDefault(); cursor = [Math.max(0, Math.min(63, cursor[0] + m[0])), Math.max(0, Math.min(63, cursor[1] + m[1]))]; if (e.shiftKey && herr !== 'relleno' && herr !== 'gotero') { usa(cursor[0], cursor[1], false) } else pinta(); return }
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); ultimo = null; usa(cursor[0], cursor[1], true); ultimo = [...cursor] }
})
cv.addEventListener('focus', () => pinta()); cv.addEventListener('blur', () => pinta())

dlg.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return
  if (b.dataset.h) elige(b.dataset.h)
  else if (b.dataset.zoom) ponZoom(zoom + Number(b.dataset.zoom))
  else if ('lupa' in b.dataset) { conLupa = !conLupa; b.setAttribute('aria-pressed', String(conLupa)); dibujaLupa() }
  else if (b.dataset.grosor) { grosor = Number(b.dataset.grosor); for (const x of dlg.querySelectorAll('[data-grosor]')) x.setAttribute('aria-pressed', String(x === b)) }
  else if (b.dataset.c) { color = b.dataset.c; libre.value = color; marcaColor(); if (herr === 'borra' || herr === 'gotero') elige('lapiz') }
  else if ('deshacer' in b.dataset) { if (antes.length) { despues.push(cambios); cambios = antes.pop(); pinta() } }
  else if ('rehacer' in b.dataset) { if (despues.length) { antes.push(cambios); cambios = despues.pop(); pinta() } }
  else if ('limpia' in b.dataset) { if (cambios.size) { guarda(); anota(); cambios = new Map(); pinta() } }
  else if ('usa' in b.dataset) termina(armaRetoque(cambios))
  else if ('cancela' in b.dataset || b.classList.contains('cerrar')) termina(false)
})
libre.addEventListener('input', () => { color = libre.value.toLowerCase(); marcaColor(); if (herr === 'borra' || herr === 'gotero') elige('lapiz') })
dlg.addEventListener('cancel', (e) => { e.preventDefault(); termina(false) })
function termina(v) { if (!fin) return; const f = fin; fin = null; dlg.close(); f(v) }

export async function abreRetoque(d) {
  base = await retratoBase(d)
  // del retoque guardado solo queda lo que cae sobre el personaje actual (si cambió el peinado, lo demás se descarta)
  cambios = new Map([...leeRetoque(d.retoque)].filter(([i]) => base.permitido[i])); antes = []; despues = []
  zoom = 0; ponZoom(1); raton = null
  elige('lapiz'); armaPaleta(); pinta(); previas(true)
  dlg.showModal(); cv.focus({ preventScroll: true })
  return new Promise((ok) => { fin = ok })
}

// ---------- zoom y lupa ----------
// el lienzo crece dentro del marco (que se recorre con barras o con Mover); el punto bajo el ratón (o el centro) se queda quieto
function ponZoom(z, e) {
  z = Math.max(1, Math.min(ZOOM_MAX, z)); if (z === zoom) return
  const r = marco.getBoundingClientRect(), ax = e ? e.clientX - r.left : marco.clientWidth / 2, ay = e ? e.clientY - r.top : marco.clientHeight / 2
  const fx = (marco.scrollLeft + ax) / (cv.offsetWidth || 1), fy = (marco.scrollTop + ay) / (cv.offsetHeight || 1)
  zoom = z; textoZoom.textContent = z + '×'
  cv.width = cv.height = 64 * Z * z // más resolución: la cuadrícula sigue fina
  marco.style.setProperty('--zoom', z)
  marco.scrollLeft = fx * cv.offsetWidth - ax; marco.scrollTop = fy * cv.offsetHeight - ay
  if (base) pinta()
}
// lupa: círculo que sigue al ratón y muestra ampliado lo que hay debajo (solo con ratón; con el dedo taparía el dibujo)
function dibujaLupa() {
  if (!conLupa || !raton || !base || arrastre) { lupa.hidden = true; return }
  const r = cv.getBoundingClientRect(), [mx, my] = raton
  if (mx < r.left || my < r.top || mx >= r.right || my >= r.bottom) { lupa.hidden = true; return }
  const m = marco.getBoundingClientRect(); if (mx < m.left || my < m.top || mx >= m.right || my >= m.bottom) { lupa.hidden = true; return }
  lupa.hidden = false; lupa.style.left = mx - LUPA / 2 + 'px'; lupa.style.top = my - LUPA / 2 + 'px'
  const esc = cv.width / r.width, lado = (LUPA / AUMENTO) * esc // trozo del lienzo (en sus píxeles) que cabe en la lupa
  const cx = (mx - r.left) * esc, cy = (my - r.top) * esc
  gl.imageSmoothingEnabled = false
  gl.fillStyle = '#efcfb1'; gl.fillRect(0, 0, LUPA, LUPA)
  gl.drawImage(cv, cx - lado / 2, cy - lado / 2, lado, lado, 0, 0, LUPA, LUPA)
  // marca del píxel que se va a pintar
  const Zc = cv.width / 64, px = Math.floor(cx / Zc), py = Math.floor(cy / Zc), k = LUPA / lado
  gl.strokeStyle = '#2a1e22'; gl.lineWidth = 2
  gl.strokeRect((px * Zc - (cx - lado / 2)) * k, (py * Zc - (cy - lado / 2)) * k, Zc * grosor * k, Zc * grosor * k)
}
