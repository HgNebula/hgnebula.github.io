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
  // vecinos de los visitantes: cada uno recibe una de estas voces según su id
  v0: { f: 420, onda: 'square', dur: 0.045, vari: 0.06, vol: 0.045 }, v1: { f: 560, onda: 'square', dur: 0.042, vari: 0.06, vol: 0.045 },
  v2: { f: 680, onda: 'triangle', dur: 0.04, vari: 0.07, vol: 0.06 }, v3: { f: 380, onda: 'triangle', dur: 0.05, vari: 0.05, vol: 0.06 },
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
// avisa «audio-listo» cuando ya se puede sonar (la mascota lo usa para saludar con voz)
const primera = () => { prepara(); const listo = () => dispatchEvent(new Event('audio-listo')); if (ctx?.state === 'suspended') ctx.resume().then(listo, () => {}); else if (ctx) listo(); for (const ev of GESTOS) removeEventListener(ev, primera, true) }
const GESTOS = ['pointerdown', 'pointerup', 'click', 'touchend', 'keydown']
for (const ev of GESTOS) addEventListener(ev, primera, true)
// si el navegador ya permite sonar sin gesto (sitio visitado a menudo o reproducción automática permitida en su configuración), la voz funciona desde el saludo
try { prepara(); if (ctx?.state === 'running') queueMicrotask(primera); else ctx?.resume().then(() => { if (ctx.state === 'running') primera() }, () => {}) } catch {}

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

// ---------- efectos de la mascota (lanzarla, rebotar, estrellarse): sintetizados, sin archivos de audio ----------
// fuerza 0..1 ajusta el volumen y el tono; van por el canal «Efectos» del panel de sonido
const ultimoEf = {}
let ruidoBuf = null
const ruido = () => { if (!ruidoBuf) { ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 } return ruidoBuf }
export function efecto(tipo, fuerza = 1) {
  if (!volumen.efectos || !ctx || ctx.state !== 'running' || document.hidden) return
  const t0 = ctx.currentTime; if (t0 - (ultimoEf[tipo] || 0) < 0.06) return; ultimoEf[tipo] = t0
  const f = Math.max(0.15, Math.min(1, fuerza)), sal = busEfectos
  const tono = (onda, f1, f2, dur, vol, cuando = 0) => { // barrido de frecuencia con caída rápida
    const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + cuando
    o.type = onda; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
    o.connect(g); g.connect(sal); o.start(t); o.stop(t + dur + 0.02)
  }
  const soplo = (f1, f2, dur, vol, q = 1.2) => { // ruido filtrado (golpes y zumbidos)
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = ruido(); fl.type = 'bandpass'; fl.Q.value = q; fl.frequency.setValueAtTime(f1, t0); fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur)
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur)
    s.connect(fl); fl.connect(g); g.connect(sal); s.start(t0); s.stop(t0 + dur + 0.02)
  }
  if (tipo === 'lanza') soplo(500, 2200, 0.22, 0.18 * f, 0.9) // zumbido al salir volando
  else if (tipo === 'rebote') { tono('square', 180 + 220 * f, 420 + 380 * f, 0.09, 0.05 * f); tono('triangle', 90 + 60 * f, 60, 0.08, 0.12 * f) } // «boing» + golpecito
  else if (tipo === 'golpe') { tono('triangle', 140, 40, 0.28, 0.3); soplo(900, 200, 0.22, 0.32); tono('square', 900, 300, 0.25, 0.035, 0.12) } // se estrella: golpe seco y un «uuu» que baja
  else if (tipo === 'aterriza') { tono('triangle', 110, 60, 0.12, 0.16 * f); soplo(600, 250, 0.08, 0.08 * f) }
  else if (tipo === 'agarra') tono('square', 520, 880, 0.06, 0.04) // se agarra de una ventana: «pop»
  else if (tipo === 'abre') { soplo(2600, 700, 0.18, 0.16, 0.6); tono('triangle', 150, 70, 0.12, 0.16); tono('square', 400, 1200, 0.18, 0.05, 0.14) } // ¡rrrip! se rompe la cinta, se abren las solapas y ORI sale
  // ---- girándolo como hélice (fuerza = nivel 1..3) ----
  else if (tipo === 'giro') { const n = Math.round(fuerza); soplo(300 + n * 260, 700 + n * 600, 0.16, 0.05 + n * 0.035, 1.4); if (n === 3) tono('sawtooth', 160, 220, 0.14, 0.02) } // «fiuu» por vuelta, más agudo y fuerte
  else if (tipo === 'nivel') { const n = Math.round(fuerza); [0, 0.07, 0.14].slice(0, n).forEach((d, i) => tono('square', 440 * 2 ** (i * 4 / 12 + (n - 1) * 0.25), 440 * 2 ** (i * 4 / 12 + (n - 1) * 0.25) * 1.02, 0.09, 0.04, d)) } // sube de nivel: arpegio
  else if (tipo === 'lanzaFuerte') { const n = Math.round(fuerza); soplo(400, 3200 + n * 600, 0.3 + n * 0.08, 0.2 + n * 0.06, 0.7); tono('sawtooth', 120 + n * 60, 900 + n * 300, 0.25, 0.03 + n * 0.01) } // sale disparado
  else if (tipo === 'reboteFuerte') { const n = Math.round(fuerza); tono('square', 300 + n * 160, 900 + n * 260, 0.11, 0.05 + n * 0.012); tono('triangle', 160, 50, 0.12, 0.14 + n * 0.03); if (n === 3) soplo(2500, 900, 0.07, 0.08, 2) } // «boing» metálico
  else if (tipo === 'derrumbe') { for (let i = 0; i < 9; i++) { const d = i * 0.11 + Math.random() * 0.06; tono('triangle', 120 + Math.random() * 80, 40, 0.18, 0.16, d); tono('square', 500 + Math.random() * 500, 150, 0.07, 0.025, d) } } // todo cayendo: golpes en cascada
  else if (tipo === 'arregla') { [0, 4, 7, 12, 16, 19, 24].forEach((st, i) => tono('square', 523 * 2 ** (st / 12), 523 * 2 ** (st / 12) * 1.01, 0.12, 0.035, i * 0.07)); tono('sine', 300, 1400, 0.6, 0.05) } // magia: arpegio que sube
  // ---- playa y pesca ----
  else if (tipo === 'plop') { tono('sine', 520, 180, 0.12, 0.12); soplo(1800, 600, 0.1, 0.06, 1.5) } // el corcho cae al agua
  else if (tipo === 'pique') { tono('sine', 300, 140, 0.1, 0.13); soplo(2400, 800, 0.12, 0.09, 1.2); tono('square', 880, 1320, 0.07, 0.035, 0.08) } // ¡pica! chapoteo y un «tin»
  else if (tipo === 'atrapa') { soplo(1600, 500, 0.18, 0.12, 1); [0, 4, 7, 12].forEach((st, i) => tono('square', 587 * 2 ** (st / 12), 587 * 2 ** (st / 12) * 1.01, 0.1, 0.035, 0.1 + i * 0.07)) } // sale del agua: salpicón y arpeggio
  else if (tipo === 'escapa') { tono('square', 440, 330, 0.12, 0.03); tono('square', 330, 220, 0.18, 0.03, 0.13) } // se fue: dos notas que bajan
  else if (tipo === 'gaviota') { const k = 0.9 + Math.random() * 0.25; tono('square', 1500 * k, 1050 * k, 0.16, 0.022 * f); tono('square', 1380 * k, 820 * k, 0.24, 0.02 * f, 0.19); tono('sine', 3000 * k, 2100 * k, 0.16, 0.015 * f) } // «kiau, kiau»
  else if (tipo === 'aleteo') { for (let i = 0; i < 3; i++) { const o = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), t = t0 + i * 0.09; o.buffer = ruido(); fl.type = 'bandpass'; fl.frequency.value = 700; fl.Q.value = 0.8; g.gain.setValueAtTime(0.0008, t); g.gain.linearRampToValueAtTime(0.07 * f, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.08); o.connect(fl); fl.connect(g); g.connect(sal); o.start(t); o.stop(t + 0.1) } } // la gaviota sale volando
  else if (tipo === 'chapuzon') { soplo(1200, 300, 0.35, 0.12 * f, 0.9); tono('sine', 240, 90, 0.2, 0.08 * f) } // delfín que salta y cae
  // ---- combate en el bosque profundo ----
  else if (tipo === 'zas') soplo(500 + 300 * f, 1600 + 900 * f, 0.13, 0.12 + 0.06 * f, 1.1) // la hoz (f bajo) o el hacha cortando el aire
  else if (tipo === 'impacto') { // f = 1: slime (blandito, «splosh»); f < 1: hongo (golpe seco)
    if (f >= 1) { tono('sine', 320, 90, 0.13, 0.22); soplo(1300, 300, 0.08, 0.12, 2) } else { tono('triangle', 190, 60, 0.1, 0.26); soplo(2200, 700, 0.05, 0.16, 1.5) }
  }
  else if (tipo === 'derrota') { soplo(900, 180, 0.28, 0.14, 0.8); tono('square', 660, 1320, 0.08, 0.035, 0.05); tono('square', 990, 1980, 0.1, 0.03, 0.12) } // «puf» y dos notitas
  else if (tipo === 'dolor') { tono('square', 520, 170, 0.17, 0.055); tono('triangle', 170, 70, 0.14, 0.24); soplo(1600, 400, 0.08, 0.12) } // te pegan
  else if (tipo === 'desmayo') [[494, 0], [440, 0.13], [392, 0.26], [262, 0.42]].forEach(([fr, d], i) => tono('square', fr, fr * 0.98, i === 3 ? 0.5 : 0.12, 0.045, d)) // melodía que baja
  else if (tipo === 'cura') [0, 4, 7, 12].forEach((st, i) => tono('square', 660 * 2 ** (st / 12), 660 * 2 ** (st / 12) * 1.01, 0.1, 0.035, i * 0.06)) // recoges un corazón
  // tarjetas de título de zona: un acorde corto con el timbre de cada lugar
  else if (tipo === 'tituloPueblo') { [262, 330, 392, 523].forEach((fr, i) => tono('triangle', fr, fr * 1.002, 1.1, 0.05, i * 0.07)); tono('sine', 131, 131, 1.3, 0.06) } // cálido: Do mayor rasgueado
  else if (tipo === 'tituloBosque') { [294, 440, 523, 659].forEach((fr, i) => tono('sine', fr, fr * 1.001, 1.5, 0.045, i * 0.13)); tono('triangle', 147, 147, 1.6, 0.05) } // misterioso: Re menor con novena, lento
  else if (tipo === 'relincho') { for (let i = 0; i < 7; i++) tono('sawtooth', 760 - i * 38 + (i % 2) * 70, 700 - i * 38, 0.085, 0.018 * f, i * 0.065); soplo(900, 300, 0.25, 0.03 * f, 0.6) } // relincho del caballo al montarlo
  else if (tipo === 'timbre') { for (const d of [0, 0.16]) { tono('sine', 2350, 2300, 0.35, 0.05 * f, d); tono('sine', 3520, 3480, 0.25, 0.02 * f, d) } } // timbre de la bici: ring-ring
  else if (tipo === 'tituloPlaya') { [392, 494, 587, 784, 988].forEach((fr, i) => tono('triangle', fr, fr * 1.004, 0.9, 0.045, i * 0.06)); tono('sine', 196, 196, 1.4, 0.05) } // soleado: Sol mayor brillante y saltarín
  else if (tipo === 'tituloManantial') { [659, 831, 988, 1245, 1319, 1661].forEach((fr, i) => tono('sine', fr, fr * 1.003, 1.2, 0.035, i * 0.05)); tono('sine', 330, 330, 1.6, 0.04) } // mágico: Mi mayor con séptima, en cascada
  else if (tipo === 'hada') { const base = [1568, 1760, 2093, 2349, 2637][Math.floor(Math.random() * 5)]; [0, 0.09, 0.2].forEach((d, i) => tono('sine', base * 2 ** (i * 4 / 12), base * 2 ** (i * 4 / 12) * 1.003, 0.35, 0.03 * f, d)) } // campanitas de hada en el manantial
  else if (tipo === 'manantial') [0, 7, 12, 16].forEach((st, i) => tono('sine', 880 * 2 ** (st / 12), 880 * 2 ** (st / 12) * 1.004, 0.4, 0.04, i * 0.07)) // las hadas te curan
  // enemigos (f = qué tan cerca están: 1 al lado, poco a lo lejos)
  else if (tipo === 'saltito') tono('sine', 180, 430, 0.09, 0.13 * f) // slime: «blup» al saltar
  else if (tipo === 'saltitoG') tono('sine', 105, 250, 0.14, 0.17 * f) // slime grande: más grave
  else if (tipo === 'alertaS') { tono('square', 700, 1100, 0.07, 0.03 * f); tono('square', 900, 1450, 0.07, 0.03 * f, 0.08) } // slime te ve: chillido
  else if (tipo === 'alertaH') { tono('sawtooth', 150, 90, 0.2, 0.05 * f); soplo(500, 280, 0.16, 0.07 * f, 2) } // hongo te ve: gruñido
  else if (tipo === 'pasito') { tono('triangle', 125, 70, 0.05, 0.1 * f); soplo(900, 500, 0.04, 0.04 * f, 2) } // pasos del hongo
  else if (tipo === 'embiste') { soplo(300, 1200, 0.18, 0.12 * f, 1); tono('sawtooth', 115, 70, 0.2, 0.045 * f) } // el hongo toma impulso
  else if (tipo === 'brota') { soplo(250, 900, 0.22, 0.12 * f, 1.5); tono('triangle', 90, 160, 0.15, 0.1 * f) } // planta sale o se mete en la tierra
  else if (tipo === 'chof') soplo(1400, 500, 0.06, 0.08 * f, 2) // proyectil que cae
  else if (tipo === 'escupe') { soplo(400, 1500, 0.09, 0.1 * f, 3); tono('sine', 220, 520, 0.06, 0.07 * f) } // la planta escupe (más fuerte si está cerca)
  else if (tipo === 'golpeFuerte') { // estrellón según el nivel: más grave, más largo y con eco de escombros
    const n = Math.round(fuerza); tono('triangle', 150, 32, 0.4 + n * 0.12, 0.34 + n * 0.03); soplo(1200, 120, 0.3 + n * 0.1, 0.36 + n * 0.04, 0.8); tono('sine', 70, 28, 0.5 + n * 0.15, 0.3)
    for (let i = 1; i < n + 1; i++) tono('square', 700 - i * 90, 200, 0.08, 0.03, 0.1 + i * 0.09) // pedacitos que caen
    tono('square', 1000, 260, 0.4, 0.035, 0.2 + n * 0.08) // «uuuu» mareado
  }
}
