// Música de fondo original, compuesta y tocada en el navegador (Web Audio): un tema chiptune tranquilo de granja.
// No usa archivos de audio. Empieza apagada; se enciende con los botones [data-musica] y recuerda la preferencia.
// Con lluvia o de noche suena más apagada (filtro), como si se oyera desde dentro de la casa.
import { hojaFR, recorte } from './ui.js'
import { ganancia } from './voz.js' // volumen «Música» del panel «Sonido»
const BPM = 96, OCT = 60 / BPM / 2 // duración de una corchea
// melodía por compás: 8 corcheas; número = nota MIDI, '-' = se sostiene, null = silencio
const MELODIA = [
  [76, '-', 79, '-', 81, 79, 76, '-'], [72, '-', 74, 76, '-', '-', null, null], [77, '-', 76, 74, 72, '-', 74, '-'], [74, '-', '-', '-', null, 71, 72, 74],
  [76, '-', 79, '-', 84, '-', 83, 81], [79, '-', 76, '-', 74, 76, '-', null], [77, 76, 74, 72, 74, '-', 77, '-'], [74, '-', 71, '-', 72, '-', '-', '-'],
  [81, '-', 79, 76, '-', 74, 76, '-'], [77, '-', '-', 76, 74, '-', 72, '-'], [76, '-', 72, '-', 79, '-', '-', null], [79, 81, 79, 77, 74, '-', null, null],
  [72, 74, 76, '-', 81, '-', 79, '-'], [77, '-', 76, '-', 74, '-', 72, 74], [74, '-', 79, '-', 77, 76, 74, '-'], [72, '-', '-', '-', null, null, null, null],
]
// acordes (raíz del bajo + notas del arpegio)
const AC = { C: [48, [60, 64, 67]], Am: [45, [57, 60, 64]], F: [41, [57, 60, 65]], G: [43, [55, 59, 62]], Em: [40, [55, 59, 64]] }
const ACORDES = ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'C']
const hz = (m) => 440 * 2 ** ((m - 69) / 12)

let ctx = null, volMusica = null, maestro = null, filtro = null, ruido = null, encendida = false, siguiente = 0, paso = 0, reloj = 0
function prepara() {
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 5000; filtro.Q.value = 0.3
  maestro = ctx.createGain(); maestro.gain.value = 0
  volMusica = ctx.createGain(); volMusica.gain.value = ganancia('musica')
  filtro.connect(maestro); maestro.connect(volMusica); volMusica.connect(ctx.destination)
  const b = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  ruido = b
}
function nota(tipo, frec, t, dur, vol, { vib = 0, salida = filtro } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = tipo; o.frequency.setValueAtTime(frec, t)
  if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.2; lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t + 0.12); l.stop(t + dur + 0.1) }
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(vol * 0.55, t + Math.min(dur, 0.25))
  g.gain.setValueAtTime(vol * 0.55, t + dur - 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08)
  o.connect(g); g.connect(salida); o.start(t); o.stop(t + dur + 0.1)
}
function golpe(t, vol) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruido; f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); s.connect(f); f.connect(g); g.connect(filtro); s.start(t); s.stop(t + 0.06) }
// programa una corchea (melodía, arpegio, bajo y platillo suave)
function programa(i, t) {
  const comp = Math.floor(i / 8) % MELODIA.length, k = i % 8, fila = MELODIA[comp], [bajo, arp] = AC[ACORDES[comp]]
  const m = fila[k]
  if (typeof m === 'number') {
    let n = 1; for (let j = k + 1; j < 8 && fila[j] === '-'; j++) n++
    nota('square', hz(m), t, n * OCT * 0.95, 0.05, { vib: n > 2 ? 3 : 0 })
    nota('triangle', hz(m + 12), t, n * OCT * 0.6, 0.018) // brillo una octava arriba
  }
  nota('triangle', hz(arp[[0, 1, 2, 1][k % 4]] + 12), t, OCT * 0.8, 0.03)
  if (k === 0 || k === 4) nota('triangle', hz(bajo), t, OCT * 3.4, 0.11)
  if (k === 6) nota('triangle', hz(bajo + 7), t, OCT * 1.6, 0.07)
  if (k % 2 === 1) golpe(t, 0.012)
}
function bucle() {
  while (siguiente < ctx.currentTime + 0.25) { programa(paso, siguiente); paso++; siguiente += OCT }
  // ambiente: lluvia o noche → más apagada
  const G = window.__granja, ll = G?.vivo?.lluvia ?? 0, h = G?.hora?.() ?? 0.4, noche = h > 0.82 || h < 0.24
  filtro.frequency.setTargetAtTime(ll > 0.5 ? 1300 : noche ? 2000 : 5000, ctx.currentTime, 0.8)
}
async function enciende() {
  if (!ctx) prepara()
  ctx.resume().catch(() => {}); encendida = true
  siguiente = ctx.currentTime + 0.1
  maestro.gain.cancelScheduledValues(ctx.currentTime); maestro.gain.setTargetAtTime(0.6, ctx.currentTime, 0.4)
  clearInterval(reloj); reloj = setInterval(bucle, 90)
}
function apaga() {
  encendida = false; if (!ctx) return
  maestro.gain.setTargetAtTime(0, ctx.currentTime, 0.25)
  setTimeout(() => { if (!encendida) { clearInterval(reloj); ctx.suspend() } }, 900)
}

// ---------- botones ----------
const botones = [...document.querySelectorAll('[data-musica]')]
const pinta = () => botones.forEach((b) => { b.setAttribute('aria-pressed', String(encendida)); b.title = encendida ? 'Apagar la música' : 'Poner música'; b.classList.toggle('sonando', encendida) })
async function alterna(quiere = !encendida) {
  if (quiere) await enciende(); else apaga()
  localStorage.setItem('musica', quiere ? '1' : '0'); pinta()
  dispatchEvent(new CustomEvent('musica', { detail: encendida }))
}
botones.forEach((b) => b.addEventListener('click', () => alterna()))
// si la dejó encendida la vez anterior, vuelve a sonar con el primer toque (los navegadores no dejan sonar sin un gesto)
if (localStorage.getItem('musica') === '1') {
  const primera = (e) => { if (e.target.closest?.('[data-musica]')) return; removeEventListener('pointerdown', primera, true); removeEventListener('keydown', primera, true); alterna(true) }
  addEventListener('pointerdown', primera, true); addEventListener('keydown', primera, true)
}
document.addEventListener('visibilitychange', () => { if (!ctx || !encendida) return; if (document.hidden) ctx.suspend(); else { ctx.resume().then(() => { siguiente = ctx.currentTime + 0.1 }) } })
pinta()
// icono de nota del HUD del pack
hojaFR('HUD.png').then((hud) => { const r = document.documentElement.style; r.setProperty('--ic-musica', `url(${recorte(hud, 5 * 16, 3 * 16, 16, 16, 2).toDataURL()})`); r.setProperty('--ic-musica-no', `url(${recorte(hud, 9 * 16, 3 * 16, 16, 16, 2).toDataURL()})`) }).catch(() => {})
addEventListener('volumen', () => { if (volMusica) volMusica.gain.setTargetAtTime(ganancia('musica'), ctx.currentTime, 0.05) })
