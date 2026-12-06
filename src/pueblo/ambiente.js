// Efectos de sonido del clima del pueblo, sintetizados con Web Audio (sin archivos):
// lluvia = siseo de ruido filtrado + gotas sueltas; tormenta = lluvia más fuerte + retumbo grave + trueno tras cada rayo del fondo;
// nevada (invierno) = viento suave. Lee el estado del motor del fondo (window.__granja.vivo) y sigue sus transiciones.
// Usa el audio de voz.js y sale por el volumen «Efectos» del panel «Sonido»; no suena hasta el primer gesto del visitante.
import { audio, sonidosActivos, salidaEfectos } from './voz.js'
const REFUERZO = 0.8 // lluvia, tormenta y viento sonaban muy fuertes: ajuste general, aparte de la barra «Efectos»

let A = null // nodos, se arman la primera vez que hace falta
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))

function ruido(ctx, seg, marron) { // búfer de ruido blanco o «marrón» (grave, para truenos y retumbo)
  const n = Math.floor(ctx.sampleRate * seg), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0)
  let u = 0
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (marron) { u = (u + 0.02 * w) / 1.02; d[i] = u * 3.5 } else d[i] = w }
  return b
}
function filtro(ctx, tipo, f, q = 0.7) { const x = ctx.createBiquadFilter(); x.type = tipo; x.frequency.value = f; x.Q.value = q; return x }
function bucle(ctx, buf) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(ctx.currentTime, Math.random() * buf.duration); return s }

function arma(ctx) {
  const blanco = ruido(ctx, 3), marron = ruido(ctx, 5, true)
  const total = ctx.createGain(); total.gain.value = 0; total.connect(salidaEfectos())
  const canal = (fuente, filtros) => { const g = ctx.createGain(); g.gain.value = 0; let n = fuente; for (const f of filtros) { n.connect(f); n = f } n.connect(g); g.connect(total); return g }
  const siseo = canal(bucle(ctx, blanco), [filtro(ctx, 'highpass', 1100), filtro(ctx, 'lowpass', 7500)]) // lluvia fina
  const cuerpo = canal(bucle(ctx, blanco), [filtro(ctx, 'bandpass', 480, 0.6)]) // lluvia gruesa contra el suelo y los techos
  const retumbo = canal(bucle(ctx, marron), [filtro(ctx, 'lowpass', 160)]) // fondo grave de tormenta
  const fViento = filtro(ctx, 'bandpass', 380, 1.2), viento = canal(bucle(ctx, blanco), [fViento]) // nevada
  return { ctx, blanco, marron, total, siseo, cuerpo, retumbo, viento, fViento, proxViento: 0 }
}

// una gota: un «plip» muy corto que baja de tono
function gota() {
  const { ctx, total } = A, t = ctx.currentTime + Math.random() * 0.06, o = ctx.createOscillator(), g = ctx.createGain(), f = 1500 + Math.random() * 2600, v = 0.012 + Math.random() * 0.025
  o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.4, t + 0.03)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04)
  o.connect(g); g.connect(total); o.start(t); o.stop(t + 0.05)
}

// trueno: llega un poco después del destello (la luz viaja más rápido); si está cerca empieza con un chasquido
function trueno() {
  const { ctx, total, blanco, marron } = A, cerca = Math.random() < 0.45, t = ctx.currentTime + (cerca ? 0.15 : 0.5) + Math.random() * 0.9
  const largo = 3 + Math.random() * 2.5
  if (cerca) { // chasquido seco
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = filtro(ctx, 'lowpass', 3200); s.buffer = blanco
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35)
    s.connect(f); f.connect(g); g.connect(total); s.start(t, Math.random()); s.stop(t + 0.4)
  }
  // retumbo: ruido grave con golpes de volumen al azar que se apagan poco a poco
  const s = ctx.createBufferSource(), g = ctx.createGain(), f = filtro(ctx, 'lowpass', cerca ? 260 : 170); s.buffer = marron
  const pico = cerca ? 0.95 : 0.6
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pico, t + (cerca ? 0.06 : 0.3))
  let u = t + 0.35
  while (u < t + largo * 0.7) { const k = 1 - (u - t) / largo; g.gain.linearRampToValueAtTime(pico * k * (0.45 + Math.random() * 0.55), u); u += 0.15 + Math.random() * 0.35 }
  g.gain.exponentialRampToValueAtTime(0.001, t + largo)
  f.frequency.setValueAtTime(f.frequency.value, t); f.frequency.linearRampToValueAtTime(90, t + largo)
  s.connect(f); f.connect(g); g.connect(total); s.start(t, Math.random() * 1.5); s.stop(t + largo + 0.1)
}

let rayoAntes = 0, acum = 0
setInterval(() => {
  const G = window.__granja, ctx = audio(); if (!G || !ctx) return
  const L = G.vivo.lluvia, nieve = Math.round(G.vivo.est) === 3, rayo = G.vivo.rayo
  if (!A) { if (L < 0.02) { rayoAntes = rayo; return } A = arma(ctx) }
  const t = ctx.currentTime, suave = (p, v) => p.setTargetAtTime(v, t, 0.5)
  suave(A.total.gain, sonidosActivos() && !document.hidden ? REFUERZO : 0)
  const lluvia = nieve ? 0 : L
  suave(A.siseo.gain, 0.09 * lim(lluvia))
  suave(A.cuerpo.gain, 0.12 * lim((lluvia - 0.3) / 1.3))
  suave(A.retumbo.gain, 0.12 * lim((lluvia - 1) / 0.6))
  suave(A.viento.gain, nieve ? 0.08 * lim(L) : 0)
  if (nieve && t > A.proxViento) { A.fViento.frequency.setTargetAtTime(250 + Math.random() * 400, t, 0.8); A.proxViento = t + 1 + Math.random() * 2 } // ráfagas
  if (sonidosActivos() && !document.hidden) {
    if (lluvia > 0.05) { acum += lluvia * 22 * 0.1; while (acum >= 1) { acum -= 1; gota() } } // ~22 gotas/s con lluvia normal
    if (rayo > rayoAntes + 0.5) trueno()
  }
  rayoAntes = rayo
}, 100)
