// Voz de la mascota «Yo» al estilo de los RPG retro (los «blips» de Undertale): un pitido corto por cada letra mientras se escribe el globo.
// Se genera con Web Audio (sin archivos de sonido). Suena solo después del primer gesto del visitante (regla de los navegadores).
// También maneja los volúmenes del panel «Sonido» (música, voz y efectos, 0–100, se recuerdan en localStorage):
// la voz sale por su propio volumen y los efectos del clima y de los animales (ambiente.js, fauna.js) por el bus de efectos. La música (musica.js) lee su volumen de aquí.
let ctx = null, salidaVoz = null, busEfectos = null, ultimo = 0

// ---------- volúmenes (50 = nivel normal, 100 = el doble, 0 = apagado) ----------
const apagadoAntes = localStorage.getItem('sonidos') === '0' || localStorage.getItem('voz') === '0' // versión anterior: botón sí/no
const lee = (k, def) => { const v = Number(localStorage.getItem('vol-' + k)); return localStorage.getItem('vol-' + k) == null || Number.isNaN(v) ? def : v }
export const volumen = { musica: lee('musica', 50), voz: lee('voz', apagadoAntes ? 0 : 50), efectos: lee('efectos', apagadoAntes ? 0 : 50) }
export const ganancia = (k) => volumen[k] / 50
function aplica() {
  if (!ctx) return
  salidaVoz.gain.setTargetAtTime(ganancia('voz'), ctx.currentTime, 0.05)
  busEfectos.gain.setTargetAtTime(ganancia('efectos'), ctx.currentTime, 0.05)
}
export function ponVolumen(k, v) {
  volumen[k] = v; localStorage.setItem('vol-' + k, String(v)); aplica()
  dispatchEvent(new CustomEvent('volumen', { detail: { ...volumen } }))
}

// tono de cada estado de ánimo: frecuencia base (Hz), forma de onda, duración (s) y cuánto varía al azar
const TONOS = {
  normal: { f: 520, onda: 'square', dur: 0.045, vari: 0.06, vol: 0.05 },
  feliz: { f: 640, onda: 'square', dur: 0.04, vari: 0.08, vol: 0.05 },
  enojado: { f: 230, onda: 'sawtooth', dur: 0.05, vari: 0.04, vol: 0.06 },
  // personajes con nombre del cuadro de conversación
  darlan: { f: 330, onda: 'square', dur: 0.05, vari: 0.05, vol: 0.045 },
  nathaly: { f: 780, onda: 'square', dur: 0.038, vari: 0.07, vol: 0.04 },
}

function prepara() {
  if (ctx) return
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    salidaVoz = ctx.createGain(); salidaVoz.connect(ctx.destination)
    busEfectos = ctx.createGain(); busEfectos.connect(ctx.destination)
    salidaVoz.gain.value = ganancia('voz'); busEfectos.gain.value = ganancia('efectos')
  } catch { ctx = null }
}
// el primer toque o tecla habilita el audio
const primera = () => { prepara(); if (ctx?.state === 'suspended') ctx.resume(); removeEventListener('pointerdown', primera, true); removeEventListener('keydown', primera, true) }
addEventListener('pointerdown', primera, true); addEventListener('keydown', primera, true)

// para los efectos del clima y de los animales: el contexto ya habilitado (o null si aún no hubo gesto), su salida y si vale la pena sonar
export const audio = () => (ctx && ctx.state === 'running' ? ctx : null)
export const salidaEfectos = () => busEfectos
export const sonidosActivos = () => volumen.efectos > 0

// un pitido; separa los pitidos al menos 28 ms para que no se encimen si el texto va muy rápido.
// En «Modo jugar» la mascota está oculta: no suena (salvo el cuadro de conversación, que pasa siempre = true).
export function blip(tipo = 'normal', siempre = false) {
  if (!volumen.voz || !ctx || ctx.state !== 'running' || document.hidden || (!siempre && document.documentElement.classList.contains('jugando'))) return
  const ahora = ctx.currentTime; if (ahora - ultimo < 0.028) return; ultimo = ahora
  const t = TONOS[tipo] || TONOS.normal, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = t.onda; o.frequency.value = t.f * (1 + (Math.random() * 2 - 1) * t.vari)
  g.gain.setValueAtTime(0, ahora); g.gain.linearRampToValueAtTime(t.vol, ahora + 0.004); g.gain.setValueAtTime(t.vol, ahora + t.dur * 0.6); g.gain.linearRampToValueAtTime(0, ahora + t.dur)
  o.connect(g); g.connect(salidaVoz); o.start(ahora); o.stop(ahora + t.dur + 0.01)
}
// ¿esta letra suena? (letras y números; espacios y signos van en silencio, como en los juegos)
export const suena = (c) => /[\p{L}\p{N}]/u.test(c)

// ---------- panel «Sonido»: un deslizador por canal ----------
for (const r of document.querySelectorAll('[data-vol]')) {
  const k = r.dataset.vol, salida = r.parentElement.querySelector('output')
  const pinta = () => { r.value = volumen[k]; if (salida) salida.textContent = volumen[k] + '%'; r.style.setProperty('--progreso', volumen[k] + '%') }
  r.addEventListener('input', () => { ponVolumen(k, Number(r.value)); pinta() })
  if (k === 'voz') r.addEventListener('change', () => { prepara(); ctx?.resume(); ['feliz', 'normal', 'feliz'].forEach((t, i) => setTimeout(() => blip(t), i * 70)) }) // muestra de cómo suena
  pinta()
}
