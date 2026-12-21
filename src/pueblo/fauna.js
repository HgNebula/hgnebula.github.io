// Sonidos de la vida del pueblo, sintetizados con Web Audio (sin archivos): animales de la granja, pájaros, gallo al amanecer,
// murmullo de los vecinos que conversan y, de noche, grillos, búho y ranas del lago.
// Cada sonido sale de donde está su fuente en el mapa: suena más fuerte cuanto más cerca de la cámara y a la izquierda o derecha según el lado.
// Todo depende de la hora y el clima: de noche los animales duermen, con lluvia casi no se oyen y los pájaros callan; en invierno no hay grillos ni ranas.
// Usa el audio de voz.js y sale por el volumen «Efectos» del panel «Sonido».
import { audio, sonidosActivos, salidaEfectos } from './voz.js'

const T = 16 // loseta del mapa, en píxeles
let S = null // salida y búfer de ruido, se arman con el primer sonido
const azar = (a, b) => a + Math.random() * (b - a)
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))

function prepara(ctx) {
  if (S) return S
  const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  const total = ctx.createGain(); total.gain.value = 1.7; total.connect(salidaEfectos()) // refuerzo general: los animales e insectos se oían muy bajos (aparte de la barra «Efectos»)
  return (S = { ctx, ruido: b, total })
}
// nodo final de un sonido: volumen y lado (−1 izquierda … 1 derecha)
function salida(vol, lado) {
  const { ctx, total } = S, g = ctx.createGain(); g.gain.value = vol
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = lim(lado, -1, 1); g.connect(p); p.connect(total) } else g.connect(total)
  return g
}
const filtro = (tipo, f, q = 1) => { const x = S.ctx.createBiquadFilter(); x.type = tipo; x.frequency.value = f; x.Q.value = q; return x }
// envolvente: sube en «a» segundos, se mantiene y cae al final
function env(g, t, dur, pico, a = 0.01, r = 0.05) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pico, t + a); g.gain.setValueAtTime(pico, t + Math.max(a, dur - r)); g.gain.linearRampToValueAtTime(0, t + dur) }
// un oscilador con curva de frecuencia [[segundo, Hz], …], pasando por una cadena de filtros
function tono(dest, t, dur, tipo, curva, pico, filtros = [], a, r) {
  const { ctx } = S, o = ctx.createOscillator(), g = ctx.createGain()
  o.type = tipo; o.frequency.setValueAtTime(curva[0][1], t)
  for (const [s, f] of curva.slice(1)) o.frequency.linearRampToValueAtTime(f, t + s)
  let n = o; for (const f of filtros) { n.connect(f); n = f } n.connect(g); g.connect(dest)
  env(g, t, dur, pico, a, r); o.start(t); o.stop(t + dur + 0.02)
  return o
}
function soplo(dest, t, dur, pico, filtros, a = 0.005, r = 0.04) { // ráfaga de ruido filtrado
  const { ctx, ruido } = S, s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = ruido
  let n = s; for (const f of filtros) { n.connect(f); n = f } n.connect(g); g.connect(dest)
  env(g, t, dur, pico, a, r); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02)
}
function vibrato(o, t, dur, hz, prof) { const l = S.ctx.createOscillator(), g = S.ctx.createGain(); l.frequency.value = hz; g.gain.value = prof; l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + dur + 0.02) }

// ---------- voces de cada animal (v = volumen, p = lado) ----------
const VOCES = {
  vaca(t, v, p) { // muuu: grave, con la «boca» (filtro) que se abre y se cierra
    const d = azar(1, 1.5), f0 = azar(95, 125), dest = salida(v, p), lp = filtro('lowpass', 350, 5)
    lp.frequency.setValueAtTime(350, t); lp.frequency.linearRampToValueAtTime(900, t + d * 0.35); lp.frequency.linearRampToValueAtTime(450, t + d)
    tono(dest, t, d, 'sawtooth', [[0, f0 * 0.9], [0.15, f0 * 1.15], [d, f0 * 0.85]], 0.5, [lp], 0.15, 0.3)
  },
  oveja(t, v, p, f0 = azar(270, 320)) { // beee: tembloroso y nasal
    const d = azar(0.5, 0.8), dest = salida(v, p)
    const o = tono(dest, t, d, 'sawtooth', [[0, f0], [d, f0 * 0.92]], 0.35, [filtro('bandpass', 1100, 2.2)], 0.04, 0.12)
    vibrato(o, t, d, 8, f0 * 0.06)
  },
  cabra(t, v, p) { VOCES.oveja(t, v, p, azar(360, 420)) },
  cerdo(t, v, p) { // oinc oinc: gruñidos cortos
    const dest = salida(v, p), n = 2 + Math.floor(Math.random() * 2)
    for (let i = 0; i < n; i++) { const u = t + i * azar(0.16, 0.22), f = azar(130, 170); tono(dest, u, 0.12, 'sawtooth', [[0, f * 1.2], [0.12, f * 0.8]], 0.45, [filtro('bandpass', 550, 3)], 0.01, 0.04); soplo(dest, u, 0.1, 0.12, [filtro('bandpass', 600, 2)]) }
  },
  gallina(t, v, p) { // co-co-co… coooc
    const dest = salida(v, p), n = 3 + Math.floor(Math.random() * 4); let u = t
    for (let i = 0; i < n; i++) { const f = azar(520, 700); tono(dest, u, 0.05, 'square', [[0, f], [0.05, f * 0.7]], 0.25, [filtro('bandpass', 900, 3)], 0.004, 0.02); u += azar(0.07, 0.14) }
    if (Math.random() < 0.5) tono(dest, u + 0.05, 0.28, 'square', [[0, 600], [0.08, 800], [0.28, 520]], 0.22, [filtro('bandpass', 1000, 3)], 0.02, 0.1)
  },
  pollito(t, v, p) { // pío pío
    const dest = salida(v, p), n = 2 + Math.floor(Math.random() * 3)
    for (let i = 0; i < n; i++) { const u = t + i * azar(0.13, 0.2), f = azar(2900, 3500); tono(dest, u, 0.08, 'sine', [[0, f], [0.08, f * 0.85]], 0.25, [], 0.005, 0.03) }
  },
  pato(t, v, p) { // cuac cuac
    const dest = salida(v, p), n = 1 + Math.floor(Math.random() * 3)
    for (let i = 0; i < n; i++) { const u = t + i * azar(0.18, 0.26), f = azar(230, 270); tono(dest, u, 0.15, 'sawtooth', [[0, f * 1.15], [0.15, f * 0.75]], 0.4, [filtro('bandpass', 1150, 6)], 0.008, 0.05) }
  },
  perro(t, v, p) { // guau guau
    const dest = salida(v, p), n = 1 + Math.floor(Math.random() * 3)
    for (let i = 0; i < n; i++) { const u = t + i * azar(0.22, 0.32), f = azar(230, 290); tono(dest, u, 0.13, 'sawtooth', [[0, f * 1.25], [0.13, f * 0.75]], 0.45, [filtro('lowpass', 1500, 1)], 0.005, 0.05); soplo(dest, u, 0.09, 0.25, [filtro('bandpass', 750, 1.2)]) }
  },
  gato(t, v, p) { // miau: la «boca» se abre (filtro sube) y se cierra
    const d = azar(0.5, 0.75), dest = salida(v, p), bp = filtro('bandpass', 700, 3)
    bp.frequency.setValueAtTime(700, t); bp.frequency.linearRampToValueAtTime(1700, t + d * 0.4); bp.frequency.linearRampToValueAtTime(800, t + d)
    tono(dest, t, d, 'sawtooth', [[0, 560], [d * 0.4, 740], [d, 460]], 0.35, [bp], 0.05, 0.15)
  },
  cuervo(t, v, p) { // cra cra: áspero
    const dest = salida(v, p), n = 1 + Math.floor(Math.random() * 3)
    for (let i = 0; i < n; i++) { const u = t + i * azar(0.3, 0.42), f = azar(420, 520); const o = tono(dest, u, 0.24, 'sawtooth', [[0, f], [0.24, f * 0.85]], 0.3, [filtro('bandpass', 1300, 2)], 0.01, 0.08); vibrato(o, u, 0.24, 60, 70); soplo(dest, u, 0.22, 0.08, [filtro('bandpass', 1500, 2)]) }
  },
}
function gallo(t, v, p) { // ki-ki-ri-kííí
  const dest = salida(v, p), bp = () => filtro('bandpass', 1400, 2.5)
  const notas = [[0, 0.12, 560, 600], [0.16, 0.12, 640, 680], [0.32, 0.18, 720, 760], [0.55, 0.75, 900, 620]]
  for (const [s, d, a, b] of notas) { const o = tono(dest, t + s, d, 'sawtooth', [[0, a], [d * 0.3, b * 1.05], [d, b]], 0.32, [bp()], 0.015, d * 0.3); vibrato(o, t + s, d, 12, 12) }
}
function pajaro(t, v, p) { // tres tipos de canto al azar
  const dest = salida(v, p), k = Math.random()
  if (k < 0.4) { const n = 3 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { const u = t + i * azar(0.07, 0.11), f = azar(2400, 3200); tono(dest, u, 0.06, 'sine', [[0, f], [0.06, f * 1.5]], 0.3, [], 0.005, 0.02) } }
  else if (k < 0.7) { const d = azar(0.35, 0.6), o = tono(dest, t, d, 'sine', [[0, azar(3200, 3800)], [d, azar(3000, 3600)]], 0.22, [], 0.02, 0.05); vibrato(o, t, d, azar(22, 32), 450) }
  else { const a = azar(2600, 3100), b = a * azar(0.72, 0.8); tono(dest, t, 0.18, 'sine', [[0, a], [0.18, a * 0.98]], 0.25, [], 0.02, 0.05); tono(dest, t + 0.24, 0.24, 'sine', [[0, b], [0.24, b * 0.95]], 0.25, [], 0.02, 0.08) }
}
function grillo(t, v, p) { // cri-cri: tres pulsos agudos
  const dest = salida(v, p), f = azar(4200, 4700)
  for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) tono(dest, t + r * 0.25 + i * 0.045, 0.022, 'sine', [[0, f], [0.022, f]], 0.3, [], 0.003, 0.008)
}
function buho(t, v, p) { // uu… uu-uu
  const dest = salida(v, p)
  for (const [s, d] of [[0, 0.4], [0.75, 0.22], [1.05, 0.5]]) tono(dest, t + s, d, 'sine', [[0, 390], [d * 0.3, 410], [d, 360]], 0.4, [filtro('lowpass', 900, 0.7)], 0.06, 0.15)
}
function rana(t, v, p) { // croac
  const dest = salida(v, p), f = azar(180, 240)
  for (const [s, d] of [[0, 0.07], [0.11, 0.13]]) { const o = tono(dest, t + s, d, 'square', [[0, f], [d, f * 1.3]], 0.3, [filtro('bandpass', 700, 3)], 0.005, 0.03); vibrato(o, t + s, d, 40, 40) }
}
function murmullo(t, v, p, f0) { // vecinos que conversan: sílabas suaves con el tono de cada uno
  const dest = salida(v, p), n = 1 + Math.floor(Math.random() * 3)
  for (let i = 0; i < n; i++) { const u = t + i * azar(0.07, 0.12), f = f0 * azar(0.85, 1.2); tono(dest, u, 0.06, 'triangle', [[0, f], [0.06, f * azar(0.9, 1.1)]], 0.5, [filtro('lowpass', 1400, 0.8)], 0.008, 0.03) }
}

// ---------- cuándo y cuánto suena cada cosa ----------
// veces por minuto que vocaliza cada animal (de día y sin lluvia) y su volumen base
const FRECUENCIA = { vaca: 2.2, oveja: 2.6, cabra: 2.4, cerdo: 2.8, gallina: 5, pollito: 6, pato: 4, perro: 1.8, gato: 1.2, cuervo: 2.2, conejo: 0, mariposa: 0 }
const VOLUMEN = { vaca: 0.16, oveja: 0.12, cabra: 0.11, cerdo: 0.12, gallina: 0.1, pollito: 0.07, pato: 0.11, perro: 0.13, gato: 0.09, cuervo: 0.1 }
const LAGO = [16 * T, 13 * T], GALLINERO = [33 * T, 13 * T]
let ultimaHora = null, cantoGallo = false, sigGrillo = 0, sigPajaro = 0
const PASO = 0.25 // segundos entre revisiones

setInterval(() => {
  const ctx = audio(), G = window.__granja
  if (!ctx || !G || !sonidosActivos() || document.hidden || !G.animales?.length) return
  prepara(ctx)
  const { juego, vivo } = G, h = G.hora(), L = vivo.lluvia, invierno = Math.round(vivo.est) === 3
  const noche = G.esNoche(), alba = h > 0.24 && h < 0.34, dentro = juego.modo === 'dentro' || juego.enCasa
  // la cámara es el «oído»: distancia en píxeles del mundo
  const W = G.vista?.w || 800, oido = Math.max(260, W * 0.55), cx = juego.camx, cy = juego.camy
  const donde = (x, y, base) => { const d = Math.hypot(x - cx, (y - cy) * 1.2), k = lim(1 - d / oido); return [base * k * k * (dentro ? 0.25 : 1), (x - cx) / (oido * 0.8)] }
  const t0 = ctx.currentTime + 0.05
  const lluvia = lim(L) // 0 sin lluvia, 1 lluvia; la tormenta (hasta 1.6) apaga casi todo
  const animo = noche ? 0.06 : (1 - lluvia * 0.85) * (L > 1.2 ? 0.2 : 1)

  // animales del mapa
  for (const a of G.animales) {
    const fpm = FRECUENCIA[a.tipo]; if (!fpm || !VOCES[a.tipo]) continue
    const k = a.tipo === 'gato' ? (noche ? 1.5 : 0.6) * (1 - lluvia * 0.8) : a.duerme ? 0.05 : animo
    if (Math.random() > (fpm / 60) * PASO * k) continue
    const [v, p] = donde(a.x, a.y, VOLUMEN[a.tipo]); if (v < 0.004) continue
    VOCES[a.tipo](t0 + Math.random() * 0.2, v, p)
  }
  // gallo: una vez al amanecer (y muy de vez en cuando durante la mañana)
  if (ultimaHora != null && ultimaHora < 0.26 && h >= 0.26) cantoGallo = true
  if (cantoGallo || (alba && Math.random() < 0.004 * (1 - lluvia))) { cantoGallo = false; const [v, p] = donde(...GALLINERO, 0.2); if (v > 0.004) gallo(t0, v, p) }
  ultimaHora = h
  // pájaros: más al amanecer, pocos al mediodía, ninguno de noche ni con lluvia; en invierno, casi nada
  if (!noche && lluvia < 0.3 && t0 > sigPajaro) {
    const ganas = (alba ? 1 : h < 0.6 ? 0.55 : 0.35) * (invierno ? 0.2 : 1) * (1 - lluvia * 3)
    if (Math.random() < ganas * 0.5) pajaro(t0, azar(0.04, 0.09) * (dentro ? 0.25 : 1), azar(-0.9, 0.9))
    sigPajaro = t0 + azar(0.4, 1.6) / Math.max(0.2, ganas)
  }
  // noche: grillos (sin invierno ni lluvia), búho y ranas cerca del lago
  if (noche && !invierno && lluvia < 0.4 && t0 > sigGrillo) { for (let i = 0; i < 2; i++) if (Math.random() < 0.7) grillo(t0 + azar(0, 0.6), azar(0.012, 0.03) * (dentro ? 0.3 : 1), azar(-1, 1)); sigGrillo = t0 + azar(0.5, 1.1) }
  if (noche && lluvia < 0.6 && Math.random() < 0.0035) buho(t0, 0.07 * (dentro ? 0.3 : 1), azar(-0.8, 0.8))
  if ((noche || lluvia > 0.2) && !invierno && L < 1.2 && Math.random() < 0.06) { const [v, p] = donde(LAGO[0] + azar(-120, 120), LAGO[1] + azar(-50, 50), 0.09); if (v > 0.004) rana(t0, v, p) }
  // vecinos conversando
  for (const g of G.gente) {
    if (!g.charla || g.alfa < 0.5 || g === G.yo) continue
    if (Math.random() > 0.65) continue
    g.vozF ??= (g.ojos?.startsWith('Female') ? 230 : 150) * azar(0.9, 1.15)
    const [v, p] = donde(g.x, g.y, 0.05); if (v > 0.003) murmullo(t0 + Math.random() * 0.15, v, p, g.vozF)
  }
}, PASO * 1000)
