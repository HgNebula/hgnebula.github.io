// Jefe de la mini misión «El bucle infinito»: un ojo con tentáculos que flota en la cámara escondida detrás de la puerta
// sellada de la cripta (arte: Eye Stalker de «Animated Pixel Bosses», de Ren Kronen). Rodea al personaje, lanza orbes en
// abanico y, con la mitad de la vida, también anillos. granja.js maneja al personaje, sus corazones y el desmayo;
// aquí van el jefe, sus orbes y su dibujo.
import { efecto } from '../voz.js'

const VIDA = 16, CUADRO = 48, N = 9
const VEL_ANIM = { quieto: 8, ataca: 10 }
const lim = (v, a, b) => Math.min(b, Math.max(a, v))

// zona: [x0, y0, x1, y1] en px, donde puede flotar (el suelo libre de la cámara)
export function creaJefe(hojas, zona) {
  return { hojas, zona, x: (zona[0] + zona[2]) / 2, y: zona[1] + (zona[3] - zona[1]) * 0.3, vida: VIDA, max: VIDA, est: 'despierta', t: 0, cd: 1.6,
    golpeT: 0, ang: -Math.PI / 2, ataques: 0, orbes: [], corazones: [], chispas: [], soltados: 0, vencido: false }
}

// choca(px, py): true si ese punto es pared o mueble. Devuelve el daño al personaje, desde dónde (para el empuje),
// la curación recogida y si el jefe acaba de caer
export function mueveJefe(J, dt, yo, choca) {
  let dano = 0, empuje = null, cura = 0, cayo = false
  const golpea = (n, desde) => { if (!dano && !yo.desmayado) { dano = n; empuje = desde } }
  J.t += dt; J.golpeT = Math.max(0, J.golpeT - dt)
  const fase2 = J.vida <= J.max / 2
  if (J.est === 'despierta') { if (J.t > 1.4) { J.est = 'quieto'; J.t = 0; efecto('alertaH', 0.9) } }
  else if (J.est === 'muere') {
    if (Math.random() < dt * 30) J.chispas.push({ x: J.x + (Math.random() - 0.5) * 34, y: J.y - 24 + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 30, t: 0, vida: 0.6 + Math.random() * 0.6 })
    if (J.t > 2.2) { J.est = 'muerto'; J.vencido = true; cayo = true }
  } else if (J.est !== 'muerto') {
    // rodea al personaje a media distancia (más rápido cuando está herido), sin salir del suelo de la cámara
    J.ang += dt * (fase2 ? 0.95 : 0.55)
    const [x0, y0, x1, y1] = J.zona
    const tx = lim(yo.x + Math.cos(J.ang) * 78, x0, x1), ty = lim(yo.y - 6 + Math.sin(J.ang) * 44, y0, y1)
    const k = Math.min(1, dt * (fase2 ? 1.5 : 0.9)); J.x += (tx - J.x) * k; J.y += (ty - J.y) * k
    if (J.est === 'quieto') {
      J.cd -= dt
      if (J.cd <= 0) { J.est = 'ataca'; J.t = 0; J.disparo = false }
    } else if (J.est === 'ataca') {
      if (!J.disparo && J.t > 0.45) { // el ojo se carga de luz y suelta los orbes
        J.disparo = true; J.ataques++
        const base = Math.atan2(yo.y - 6 - (J.y - 22), yo.x - J.x)
        const lanza = (a, v) => J.orbes.push({ x: J.x + Math.cos(a) * 10, y: J.y - 22 + Math.sin(a) * 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0 })
        if (fase2 && J.ataques % 2 === 0) for (let i = 0; i < 10; i++) lanza(base + (i / 10) * Math.PI * 2, 58) // anillo
        else { const n = fase2 ? 5 : 3; for (let i = 0; i < n; i++) lanza(base + (i - (n - 1) / 2) * 0.3, fase2 ? 84 : 72) } // abanico hacia el personaje
        efecto('escupe', 0.9)
      }
      if (J.t >= N / VEL_ANIM.ataca) { J.est = 'quieto'; J.t = 0; J.cd = fase2 ? 1.1 + Math.random() * 0.5 : 1.8 + Math.random() * 0.6 }
    }
    if (Math.hypot(yo.x - J.x, yo.y - J.y) < 15) golpea(1, J) // tocarlo duele
  }
  // orbes: vuelan por encima del suelo (su sombra va 10 px más abajo) y revientan contra las paredes
  for (let i = J.orbes.length - 1; i >= 0; i--) {
    const o = J.orbes[i]; o.t += dt
    if (o.choco) { if (o.t > 0.25) J.orbes.splice(i, 1); continue }
    o.x += o.vx * dt; o.y += o.vy * dt
    if (Math.hypot(yo.x - o.x, yo.y - 8 - o.y) < 7) { golpea(1, o); o.choco = true; o.t = 0; continue }
    if (o.t > 5 || choca(o.x, o.y + 10)) { o.choco = true; o.t = 0; efecto('chof', 0.4) }
  }
  // corazones que suelta al perder un tercio de su vida
  for (let i = J.corazones.length - 1; i >= 0; i--) { const c = J.corazones[i]; c.t += dt; if (Math.hypot(yo.x - c.x, yo.y - c.y) < 13) { cura += 2; J.corazones.splice(i, 1) } }
  for (let i = J.chispas.length - 1; i >= 0; i--) { const c = J.chispas[i]; c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 40 * dt; if (c.t > c.vida) J.chispas.splice(i, 1) }
  return { dano, empuje, cura, cayo }
}

// golpe del personaje con la herramienta (como en el bosque: la hoz pega 1, el hacha 2). Devuelve si le dio
export function golpeaJefe(J, yo, fuerza) {
  if (J.est !== 'quieto' && J.est !== 'ataca') return false
  const fx = yo.x + (yo.dir === 'izq' ? -12 : yo.dir === 'der' ? 12 : 0), fy = yo.y - 4 + (yo.dir === 'abajo' ? 10 : yo.dir === 'arriba' ? -12 : 0)
  if (Math.hypot(J.x - fx, J.y - 6 - fy) > 30) return false
  J.vida = Math.max(0, J.vida - fuerza); J.golpeT = 0.2
  const ang = Math.atan2(J.y - yo.y, J.x - yo.x), [x0, y0, x1, y1] = J.zona
  J.x = lim(J.x + Math.cos(ang) * 14, x0, x1); J.y = lim(J.y + Math.sin(ang) * 10, y0, y1)
  // suelta un corazón al bajar de 2/3 y de 1/3 de su vida
  const tramo = J.vida <= J.max / 3 ? 2 : J.vida <= (J.max * 2) / 3 ? 1 : 0
  while (J.soltados < tramo && J.vida > 0) { J.soltados++; J.corazones.push({ x: lim(J.x, x0, x1), y: lim(J.y + 12, y0, y1), t: 0 }) }
  if (J.vida <= 0) { J.est = 'muere'; J.t = 0; J.orbes.length = 0; efecto('derrota', 1) }
  else efecto('impacto', 0.8)
  return true
}

// ---------- dibujo ----------
const CORAZON = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...']
function corazon(ctx, x, y) {
  for (let j = 0; j < CORAZON.length; j++) for (let i = 0; i < 7; i++) if (CORAZON[j][i] === '#') { ctx.fillStyle = j < 2 && i > 0 && i < 3 ? '#ff9aa8' : '#e83b52'; ctx.fillRect(x + i, y + j, 1, 1) }
}
// piezas para ordenar con el resto de la escena (por su y en el suelo)
export function piezasJefe(ctx, J, t, calmo) {
  const l = []
  for (const c of J.corazones) l.push({ y: c.y, dibuja: () => { const s = calmo ? 0 : Math.round(Math.sin(t * 4 + c.x) * 1.5); corazon(ctx, Math.round(c.x) - 3, Math.round(c.y) - 10 + s) } })
  if (J.est !== 'muerto') l.push({ y: J.y, dibuja: () => {
    const muere = J.est === 'muere', ataca = J.est === 'ataca', h = ataca ? J.hojas.ataca : J.hojas.quieto
    if (!h) return
    const fr = calmo ? 0 : ataca ? Math.min(N - 1, Math.floor(J.t * VEL_ANIM.ataca)) : Math.floor(t * VEL_ANIM.quieto) % N
    const bob = calmo ? 0 : Math.round(Math.sin(t * 2.2) * 3), tiembla = muere ? Math.round((Math.random() - 0.5) * 4) : 0
    const x = Math.round(J.x) - CUADRO / 2 + tiembla, y = Math.round(J.y) - CUADRO - 8 + bob
    const alfa = J.est === 'despierta' ? Math.min(1, J.t / 1.2) : muere ? Math.max(0, 1 - J.t / 2.2) * (Math.floor(t * 16) % 2 ? 1 : 0.55) : 1
    ctx.globalAlpha = alfa * 0.3; ctx.fillStyle = '#0a0612'; ctx.beginPath(); ctx.ellipse(Math.round(J.x), Math.round(J.y), 13, 5, 0, 0, 7); ctx.fill()
    ctx.globalAlpha = alfa; ctx.drawImage(h, fr * CUADRO, 0, CUADRO, CUADRO, x, y, CUADRO, CUADRO)
    if (J.golpeT > 0 || muere) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = muere ? 0.4 * alfa : 0.7; ctx.drawImage(h, fr * CUADRO, 0, CUADRO, CUADRO, x, y, CUADRO, CUADRO); ctx.globalCompositeOperation = 'source-over' }
    ctx.globalAlpha = 1
  } })
  // orbes: bolita morada con centro blanco y su sombra en el suelo; al reventar, un destello que se abre
  for (const o of J.orbes) l.push({ y: o.y + 10, dibuja: () => {
    const x = Math.round(o.x), y = Math.round(o.y)
    if (o.choco) { const r = 2 + Math.round(o.t * 20); ctx.fillStyle = `rgba(220,160,255,${Math.max(0, 1 - o.t * 4)})`; ctx.fillRect(x - r, y, r * 2, 1); ctx.fillRect(x, y - r, 1, r * 2); return }
    ctx.fillStyle = 'rgba(10,6,18,.3)'; ctx.fillRect(x - 2, y + 10, 5, 2)
    ctx.fillStyle = '#5a2a8c'; ctx.fillRect(x - 2, y - 3, 5, 7); ctx.fillRect(x - 3, y - 2, 7, 5)
    ctx.fillStyle = '#b77bff'; ctx.fillRect(x - 2, y - 2, 5, 5)
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 2, 2)
  } })
  for (const c of J.chispas) l.push({ y: c.y + 30, dibuja: () => { ctx.fillStyle = `rgba(230,190,255,${Math.max(0, 1 - c.t / c.vida)})`; ctx.fillRect(Math.round(c.x), Math.round(c.y), 2, 2) } })
  return l
}
// brillo morado del ojo y de los orbes (se pinta con 'lighter', en coordenadas de pantalla)
export function lucesJefe(J, cx, cy, brillo, t) {
  if (J.est !== 'muerto') { const k = J.est === 'ataca' ? 0.45 : J.est === 'muere' ? 0.6 * Math.max(0, 1 - J.t / 2.2) : 0.22; brillo(J.x - cx, J.y - 30 - cy, 46, k + Math.sin(t * 3) * 0.04, '190,110,255') }
  for (const o of J.orbes) if (!o.choco) brillo(o.x - cx, o.y - cy, 12, 0.35, '200,140,255')
}
// barra de vida del jefe arriba al centro (en pantalla)
export function barraJefe(ctx, J, W) {
  if (J.est === 'muerto') return
  const w = Math.min(160, Math.round(W * 0.5)), x = Math.round((W - w) / 2), y = 28, k = J.vida / J.max
  const alfa = J.est === 'despierta' ? Math.min(1, J.t / 1.2) : J.est === 'muere' ? Math.max(0, 1 - J.t / 1.2) : 1
  ctx.globalAlpha = alfa
  ctx.fillStyle = '#1b0f24'; ctx.fillRect(x - 2, y - 2, w + 4, 8)
  ctx.fillStyle = '#3d2353'; ctx.fillRect(x, y, w, 4)
  ctx.fillStyle = J.golpeT > 0 ? '#ffffff' : '#b05cff'; ctx.fillRect(x, y, Math.round(w * k), 4)
  ctx.fillStyle = '#e2c4ff'; ctx.fillRect(x, y, Math.round(w * k), 1)
  ctx.globalAlpha = 1
}
