// Música de fondo original, compuesta y tocada en el navegador (Web Audio, sin archivos de audio).
// Una canción por estación con versión de día y de noche (canciones.js), más bosque, manantial, playa, cripta y jefe; al cambiar la estación o caer la noche,
// la canción actual se apaga despacio y entra la otra al empezar el siguiente compás.
// Instrumentos por síntesis FM (como los chips de 16 bits): campana, caja de música, piano eléctrico, arpa, marimba y guitarra;
// además flauta, colchón de acordes, bajo y percusión suave. Con lluvia suena más apagada (filtro).
// Empieza apagada; se enciende con los botones [data-musica] y recuerda la preferencia.
import { hojaFR, recorte } from './ui.js'
import { ganancia } from './voz.js' // volumen «Música» del panel «Sonido»
import { TEMAS } from './canciones.js'

// ---------- notas y acordes ----------
const LETRA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const alter = (s) => (s === '#' ? 1 : s === 'b' ? -1 : 0)
const midi = (s) => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); if (!m) throw new Error('nota rara: ' + s); return 12 * (+m[3] + 1) + LETRA[m[1]] + alter(m[2]) }
const CALIDAD = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus4: [0, 5, 7], sus2: [0, 2, 7], m6: [0, 3, 7, 9], add9: [0, 4, 7, 14] }
const acorde = (s) => { const m = /^([A-G])([#b]?)(.*)$/.exec(s); if (!m || !CALIDAD[m[3]]) throw new Error('acorde raro: ' + s); return { pc: (LETRA[m[1]] + alter(m[2]) + 12) % 12, int: CALIDAD[m[3]] } }
const enRango = (pc, base) => base + ((pc - base) % 12 + 12) % 12 // la nota de esa clase justo encima de «base»
const hz = (m) => 440 * 2 ** ((m - 69) / 12)

// la noche hereda del día lo que no cambia
const mezcla = (a, b) => { const r = { ...a }; for (const k in b) r[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] ? { ...a[k], ...b[k] } : b[k]; return r }
// compila un tema: melodía en una sola tira de corcheas (número MIDI, '-' sostiene, null silencio) y acordes listos
function compila(nombre) {
  const T = TEMAS[nombre], mel = []
  T.melodia.forEach((c, i) => { const f = c.trim().split(/\s+/); if (f.length !== 8) throw new Error(`${nombre}: el compás ${i + 1} no tiene 8 corcheas`); for (const x of f) mel.push(x === '-' ? '-' : x === '.' ? null : midi(x)) })
  if (T.acordes.length !== T.melodia.length) throw new Error(nombre + ': distinto número de acordes y compases')
  return { nombre, mel, acordes: T.acordes.map(acorde), dia: T.dia, noche: mezcla(T.dia, T.noche || {}) }
}
const COMPILADOS = Object.fromEntries(Object.keys(TEMAS).map((k) => [k, compila(k)]))

// ---------- motor de audio ----------
let ctx = null, volMusica = null, maestro = null, filtro = null, ruido = null, encendida = false, siguiente = 0, reloj = 0
let sonando = null, cruzando = null // { tema, variante, arr, bus, paso, vuelta }; cruzando = la canción que se va mientras entra la nueva
const CRUCE = 1.2 // segundos del fundido cruzado entre canciones (corto: al cambiar de zona la nueva entra casi enseguida)
const curvaCruce = (de, a) => Float32Array.from({ length: 32 }, (_, i) => { const p = i / 31, s = de < a ? Math.sin(p * Math.PI / 2) : Math.cos(p * Math.PI / 2); return Math.max(0.0001, (de < a ? a : de) * s) })
function prepara() {
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 6000; filtro.Q.value = 0.3
  maestro = ctx.createGain(); maestro.gain.value = 0
  volMusica = ctx.createGain(); volMusica.gain.value = ganancia('musica')
  filtro.connect(maestro); maestro.connect(volMusica); volMusica.connect(ctx.destination)
  ruido = hazRuido(ctx)
}
const hazRuido = (c) => { const b = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b }

// envolvente: sube en «a», se queda en «sost» hasta «fin» y se apaga en «r»; o cae exponencial hasta «caida»
function curva(g, t, vol, { a = 0.005, caida = null, fin = 0, sost = 1, r = 0.12 }) {
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a)
  if (caida) { g.gain.exponentialRampToValueAtTime(0.0001, t + caida); return t + caida }
  g.gain.setValueAtTime(vol * sost, t + Math.max(a, fin - r)); g.gain.linearRampToValueAtTime(vol * sost * 0.8, t + fin); g.gain.exponentialRampToValueAtTime(0.0001, t + fin + r); return t + fin + r
}
// FM de dos operadores: un modulador mueve la frecuencia de la portadora; el «índice» cae con el tiempo (brillo → suave)
function fm(c, sal, f, t, vol, { ratio, indice, caeIndice, caida, onda = 'sine', a = 0.004, detune = 0 }) {
  const p = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(), g = c.createGain()
  p.type = onda; p.frequency.value = f; p.detune.value = detune; m.frequency.value = f * ratio
  mg.gain.setValueAtTime(f * indice, t); mg.gain.exponentialRampToValueAtTime(Math.max(0.5, f * indice * 0.03), t + caeIndice)
  m.connect(mg); mg.connect(p.frequency); p.connect(g); g.connect(sal)
  const fin = curva(g, t, vol, { a, caida }); p.start(t); m.start(t); p.stop(fin + 0.05); m.stop(fin + 0.05)
}
function simple(c, sal, onda, f, t, vol, env, detune = 0) {
  const o = c.createOscillator(), g = c.createGain(); o.type = onda; o.frequency.value = f; o.detune.value = detune
  o.connect(g); g.connect(sal); const fin = curva(g, t, vol, env); o.start(t); o.stop(fin + 0.05); return o
}
const INSTRUMENTOS = {
  campana: (c, s, f, t, d, v) => fm(c, s, f, t, v, { ratio: 3.5, indice: 2.2, caeIndice: 1.1, caida: Math.max(1.8, d + 1) }),
  caja: (c, s, f, t, d, v) => fm(c, s, f, t, v, { ratio: 4, indice: 1.3, caeIndice: 0.25, caida: 1.2 }),
  epiano: (c, s, f, t, d, v) => { fm(c, s, f, t, v, { ratio: 1, indice: 1.5, caeIndice: 0.8, caida: Math.max(1.3, d * 1.2) }); fm(c, s, f, t, v * 0.45, { ratio: 1, indice: 0.6, caeIndice: 0.5, caida: Math.max(1.3, d * 1.2), detune: 7 }) },
  arpa: (c, s, f, t, d, v) => fm(c, s, f, t, v, { ratio: 2, indice: 0.9, caeIndice: 0.14, caida: 1.1, onda: 'triangle' }),
  marimba: (c, s, f, t, d, v) => fm(c, s, f, t, v, { ratio: 4, indice: 0.8, caeIndice: 0.05, caida: 0.5 }),
  guitarra: (c, s, f, t, d, v) => fm(c, s, f, t, v, { ratio: 1, indice: 2.6, caeIndice: 0.2, caida: Math.max(0.8, d), onda: 'triangle' }),
  flauta: (c, s, f, t, d, v) => { // sostenida, con soplo al empezar y vibrato que entra tarde
    const o = simple(c, s, 'sine', f, t, v, { a: 0.07, fin: d, sost: 0.85, r: 0.15 }); simple(c, s, 'triangle', f * 2, t, v * 0.12, { a: 0.07, fin: d, sost: 0.8, r: 0.15 })
    if (d > 0.4) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.006, t + 0.35); l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + d + 0.3) }
    const n = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(); n.buffer = ruidoDe(c); bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 2
    n.connect(bp); bp.connect(g); g.connect(s); curva(g, t, v * 0.25, { a: 0.02, caida: 0.12 }); n.start(t); n.stop(t + 0.15)
  },
  bajo: (c, s, f, t, d, v) => { simple(c, s, 'sine', f, t, v, { a: 0.01, fin: d, sost: 0.7, r: 0.1 }); simple(c, s, 'triangle', f, t, v * 0.35, { a: 0.01, caida: 0.3 }) },
}
function pad(c, s, notas, t, d, v) { // colchón: dos sierras desafinadas por nota, filtradas, que entran y salen despacio
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(s)
  for (const n of notas) for (const det of [-8, 8]) simple(c, lp, 'sawtooth', hz(n), t, v / notas.length, { a: Math.min(0.8, d * 0.3), fin: d, sost: 1, r: 0.9 }, det)
}
function shaker(c, s, t, v) { const n = c.createBufferSource(), hp = c.createBiquadFilter(), g = c.createGain(); n.buffer = ruidoDe(c); hp.type = 'highpass'; hp.frequency.value = 7000; n.connect(hp); hp.connect(g); g.connect(s); curva(g, t, v, { a: 0.003, caida: 0.05 }); n.start(t, Math.random() * 0.2); n.stop(t + 0.07) }
function bombo(c, s, t, v) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.14); o.connect(g); g.connect(s); curva(g, t, v, { a: 0.003, caida: 0.18 }); o.start(t); o.stop(t + 0.22) }
const ruidos = new WeakMap(), ruidoDe = (c) => (c === ctx && ruido) || ruidos.get(c) || (ruidos.set(c, hazRuido(c)), ruidos.get(c))

// programa una corchea del tema: melodía (y su doble), arpegio, bajo, colchón y percusión
function corchea(c, S, t) {
  const { tema, arr } = S, OCT = 60 / arr.bpm / 2, nComp = tema.acordes.length
  const i = S.paso % (nComp * 8), k = i % 8, comp = Math.floor(i / 8), ac = tema.acordes[comp], sal = S.bus
  const tt = t + (k % 2 ? (arr.swing || 0) * OCT : 0)
  const m = tema.mel[i]
  if (typeof m === 'number') {
    let n = 1; for (let j = i + 1; j < tema.mel.length && tema.mel[j] === '-'; j++) n++
    INSTRUMENTOS[arr.mel.inst](c, sal, hz(m + (arr.mel.oct || 0)), tt, n * OCT * 0.95, arr.mel.vol)
    if (arr.doble && S.vuelta % 2 === 1) INSTRUMENTOS[arr.doble.inst](c, sal, hz(m + (arr.doble.oct || 0)), tt, n * OCT * 0.95, arr.doble.vol)
  }
  if (arr.arp?.dieci) { // arpegio en semicorcheas: dos notas por corchea
    const raiz = enRango(ac.pc, arr.arp.base), tonos = [...ac.int, ...ac.int.map((v) => v + 12)].map((v) => raiz + v)
    for (const j of [0, 1]) { const x = arr.arp.dieci[k * 2 + j]; if (x != null) INSTRUMENTOS[arr.arp.inst](c, sal, hz(tonos[x % tonos.length]), tt + j * OCT / 2, OCT / 2, arr.arp.vol) }
  } else if (arr.arp) {
    const x = arr.arp.patron[k]
    if (x != null) { const raiz = enRango(ac.pc, arr.arp.base), tonos = [...ac.int, ...ac.int.map((v) => v + 12)].map((v) => raiz + v); INSTRUMENTOS[arr.arp.inst](c, sal, hz(tonos[x % tonos.length]), tt, OCT, arr.arp.vol) }
  }
  if (arr.bajo) { const g = arr.bajo.golpes[k]; if (g != null) INSTRUMENTOS[arr.bajo.inst || 'bajo'](c, sal, hz(enRango(ac.pc, 36) + g), tt, OCT * 1.8, arr.bajo.vol) }
  if (k === 0 && arr.pad?.vol) { const r = enRango(ac.pc, 53); pad(c, sal, ac.int.slice(0, 4).map((v) => r + v), t, OCT * 8, arr.pad.vol) }
  if (arr.perc) { if (arr.perc.shaker?.includes(k)) shaker(c, sal, tt, arr.perc.vol); if (arr.perc.bombo?.includes(k)) bombo(c, sal, t, arr.perc.vol * 6) }
  S.paso++; if (S.paso % (nComp * 8) === 0) S.vuelta++
  return OCT
}

// ---------- qué canción toca: estación y hora del pueblo ----------
const NOMBRES = ['primavera', 'verano', 'otono', 'invierno']
let forzado = null // para probar: window.__musica.toca('bosque', 'noche')
let enManantial = false
function quiere() {
  if (forzado) return forzado
  const G = window.__granja, e = Math.min(3, Math.max(0, Math.round(G?.vivo?.est ?? 0))), v = G?.esNoche?.() ? 'noche' : 'dia'
  // en el bosque suena su tema; junto al manantial, el de las hadas (entra cerca del estanque y se va un poco más lejos, para que no vaya y venga)
  if ((G?.juego?.modo === 'bosque' || (G?.juego?.modo === 'fondo' && !G.juego.enCasa && ['bosque', 'manantial'].includes(G.juego.escena))) && G.bosque) {
    const B = G.bosque, yo = G.yo
    enManantial = !!yo && B.santuario(yo.x, yo.y, enManantial ? 1.35 : 1.05)
    return [enManantial ? 'manantial' : 'bosque', v]
  }
  enManantial = false
  // la cripta y la cámara: la música se apaga y queda un fondo de suspenso; con el ojo despierto, su tema de pelea
  const c = G?.casa
  if (G?.juego?.modo === 'dentro' && c && (c.id === 'cripta' || c.id === 'camara')) return [c.jefe && c.jefe.est !== 'muerto' ? 'jefe' : 'cripta', 'dia']
  if (G?.juego?.modo === 'playa' || (G?.juego?.modo === 'fondo' && !G.juego.enCasa && G.juego.escena === 'playa')) return ['playa', v]
  return [NOMBRES[e], v]
}
function empieza([nombre, variante], t, fundido) {
  const tema = COMPILADOS[nombre], nivel = tema[variante].nivel ?? 1
  const bus = ctx.createGain(); if (fundido) bus.gain.setValueCurveAtTime(curvaCruce(0, nivel), t, CRUCE); else bus.gain.setValueAtTime(nivel, t); bus.connect(filtro)
  sonando = { tema, variante, arr: tema[variante], bus, paso: 0, vuelta: 0, clave: nombre + '/' + variante }
}
function bucle() {
  const G = window.__granja, ll = G?.vivo?.lluvia ?? 0
  filtro.frequency.setTargetAtTime(Math.min(sonando?.arr.filtro ?? 6000, ll > 0.5 ? 1300 : 99999), ctx.currentTime, 0.8)
  while (siguiente < ctx.currentTime + 0.3) {
    const q = quiere()
    // en el siguiente tiempo (no hace falta esperar al compás): si cambió la estación o el día/noche, la canción actual se va apagando y entra la nueva
    if (sonando && sonando.paso % 2 === 0 && sonando.clave !== q.join('/')) {
      // fundido cruzado: la vieja sigue sonando mientras baja y la nueva sube a la vez (potencia constante: no hay hueco en medio)
      const viejo = sonando.bus, nv = sonando.arr.nivel ?? 1, viejoS = sonando
      try { viejo.gain.cancelScheduledValues(siguiente); viejo.gain.setValueCurveAtTime(curvaCruce(nv, 0), siguiente, CRUCE) } catch { viejo.gain.cancelScheduledValues(0); viejo.gain.setValueAtTime(nv * 0.6, siguiente); viejo.gain.linearRampToValueAtTime(0.0001, siguiente + CRUCE) } // si aún estaba entrando (cambios muy seguidos)
      const fin = siguiente + CRUCE; let tv = siguiente
      empieza(q, siguiente, true)
      // la vieja sigue tocando sus notas durante el cruce (si no, se quedaría muda de golpe)
      cruzando = { S: viejoS, t: tv, fin }; setTimeout(() => viejo.disconnect(), (CRUCE + 3) * 1000)
    }
    if (cruzando) { while (cruzando.t < Math.min(cruzando.fin, siguiente + 0.3)) cruzando.t += corchea(ctx, cruzando.S, cruzando.t); if (cruzando.t >= cruzando.fin) cruzando = null }
    siguiente += corchea(ctx, sonando, siguiente)
  }
}
async function enciende() {
  if (!ctx) prepara()
  ctx.resume().catch(() => {}); encendida = true
  siguiente = ctx.currentTime + 0.1
  if (!sonando) empieza(quiere(), siguiente, false)
  maestro.gain.cancelScheduledValues(ctx.currentTime); maestro.gain.setTargetAtTime(callada ? 0 : 0.5, ctx.currentTime, 0.4)
  clearInterval(reloj); reloj = setInterval(bucle, 90)
}
// callar un rato sin tocar la preferencia (p. ej. mientras suena el jueguito de la computadora, que trae su propia música)
let callada = false
function calla(v) { callada = v; if (ctx && encendida) { maestro.gain.cancelScheduledValues(ctx.currentTime); maestro.gain.setTargetAtTime(v ? 0 : 0.5, ctx.currentTime, 0.25) } }
function apaga() {
  encendida = false; if (!ctx) return
  maestro.gain.setTargetAtTime(0, ctx.currentTime, 0.25)
  setTimeout(() => { if (!encendida) { clearInterval(reloj); ctx.suspend() } }, 900)
}

// para escuchar cada canción por separado: toca una fija, vuelve a la automática, o la renderiza a WAV
window.__musica = {
  calla,
  toca: (nombre, variante = 'dia') => { forzado = [nombre, variante]; if (!encendida) alterna(true) },
  auto: () => { forzado = null },
  actual: () => sonando?.clave ?? null,
  temas: () => Object.keys(TEMAS),
  async wav(nombre, variante = 'dia', vueltas = 1) {
    const tema = COMPILADOS[nombre], arr = tema[variante], seg = (tema.mel.length * vueltas * 60) / arr.bpm / 2 + 3, R = 44100
    const c = new OfflineAudioContext(2, Math.ceil(seg * R), R), f = c.createBiquadFilter(), g = c.createGain()
    f.type = 'lowpass'; f.frequency.value = arr.filtro ?? 6000; f.Q.value = 0.3; g.gain.value = 0.5; f.connect(g); g.connect(c.destination)
    const bus = c.createGain(); bus.gain.value = arr.nivel ?? 1; bus.connect(f); const S = { tema, arr, bus, paso: 0, vuelta: 0 }
    let t = 0.05; while (S.paso < tema.mel.length * vueltas) t += corchea(c, S, t)
    const b = await c.startRendering(), L = b.getChannelData(0), Rr = b.getChannelData(1), n = L.length
    let pico = 0, suma = 0; const pcm = new Int16Array(n * 2)
    for (let i = 0; i < n; i++) { const a = L[i], d = Rr[i]; pico = Math.max(pico, Math.abs(a), Math.abs(d)); suma += a * a; pcm[i * 2] = Math.max(-1, Math.min(1, a)) * 32767; pcm[i * 2 + 1] = Math.max(-1, Math.min(1, d)) * 32767 }
    const h = new DataView(new ArrayBuffer(44)), w = (o, s) => [...s].forEach((ch, i) => h.setUint8(o + i, ch.charCodeAt(0)))
    w(0, 'RIFF'); h.setUint32(4, 36 + pcm.byteLength, true); w(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 2, true)
    h.setUint32(24, R, true); h.setUint32(28, R * 4, true); h.setUint16(32, 4, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, pcm.byteLength, true)
    const bytes = new Uint8Array(44 + pcm.byteLength); bytes.set(new Uint8Array(h.buffer), 0); bytes.set(new Uint8Array(pcm.buffer), 44)
    let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return { pico: +pico.toFixed(3), rms: +Math.sqrt(suma / n).toFixed(4), segundos: +seg.toFixed(1), base64: btoa(bin) }
  },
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
