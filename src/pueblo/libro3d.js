// «Mi equipo» en 3D: las hojas siguen siendo HTML (botones, teclado y mascota funcionan igual) y se inclinan con CSS;
// cada hoja se dobla un poco desde el lomo, como un libro abierto de verdad. Detrás, three.js dibuja el cuerpo
// (tapa, grosor y esquinas doradas, doblado igual) con una cámara idéntica a la perspectiva de CSS, para que calcen al píxel.
// Empieza cerrado (se ve la tapa) y se abre al bajar hasta él o al tocarlo; ya abierto se queda así.
// En el modo jugar, la estantería de la casa lo presenta en primer plano y se abre solo (presenta()).
// Para no pesar: este archivo y three se cargan solo al acercarse a la sección, sin luces ni modelos
// (texturas de pocos píxeles hechas en un lienzo) y solo se dibuja mientras el libro se mueve.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BufferGeometry, Float32BufferAttribute,
  MeshBasicMaterial, CanvasTexture, NearestFilter, SRGBColorSpace, DoubleSide, Matrix4,
} from 'three'

const P = 1600 // distancia de la cámara (px): más lejos, menos deformación
const REPOSO = { x: 12, y: -8 } // inclinación cuando nadie lo toca (grados)
const LIM = { x: [-15, 38], y: [-45, 45] } // como un libro en la mano: se inclina bastante, pero nunca de espaldas
const MARGEN = 150 // espacio del lienzo alrededor del libro para lo que sobresale al girar
const GROSOR = 7 // px del pack
const DOBLEZ = 7 // grados que sube cada hoja desde el lomo
// bordes transparentes de Book.png (px del pack): la tapa empieza un poco hacia dentro
const BORDE = { izq: 2, der: 2, arr: 2, aba: 2 }
const COL = { linea: '#1c0a18', tapa: '#ae4924', tapa2: '#8a3625', oscuro: '#4a2123', oro: '#ffc71b', oro2: '#ff9d0e', oro3: '#ffeb47' }

const lim = (v, [a, b]) => Math.min(b, Math.max(a, v))
const suave = (u) => u * u * (3 - 2 * u)
const QUIETO = matchMedia('(prefers-reduced-motion: reduce)')

// textura de una columna: cada fila es un px del grosor, de delante (arriba) hacia atrás
const franjas = (filas) => {
  const c = document.createElement('canvas'); c.width = 1; c.height = filas.length
  const g = c.getContext('2d'); filas.forEach((f, i) => { g.fillStyle = f; g.fillRect(0, i, 1, 1) })
  const t = new CanvasTexture(c); t.magFilter = t.minFilter = NearestFilter; t.generateMipmaps = false; t.colorSpace = SRGBColorSpace
  return t
}

// cuadrilátero a partir de sus 4 esquinas: a-b borde delantero, c-d trasero (la textura va de delante hacia atrás)
const cara = (a, b, c, d) => {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute([...a, ...b, ...c, ...d], 3))
  g.setAttribute('uv', new Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2))
  g.setIndex([0, 1, 2, 0, 2, 3])
  return g
}

export function monta(equipo) {
  if (equipo.__libro3d) return equipo.__libro3d // ya montado (lo pide la página y también el modo jugar)
  const libro = equipo.querySelector('.libro-eq'), cintas = equipo.querySelector('.cintas')
  let grupos = [] // cada grupo de cintas: su punto de enganche bajo el libro, relativo al centro
  const hojas = libro ? [...libro.querySelectorAll('.hoja')] : []
  if (!hojas.length) return
  const lienzo = document.createElement('canvas')
  lienzo.className = 'libro-3d'; lienzo.setAttribute('aria-hidden', 'true')
  let r
  try { r = new WebGLRenderer({ canvas: lienzo, alpha: true, antialias: false, powerPreference: 'low-power' }) } catch { return } // sin WebGL: libro plano de siempre
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 2))

  const escena = new Scene(), cam = new PerspectiveCamera(30, 1, 10, 6000), cuerpo = new Group()
  cam.position.set(0, 0, P); cuerpo.matrixAutoUpdate = false; escena.add(cuerpo)
  const mitades = [new Group(), new Group()]; for (const m of mitades) { m.matrixAutoUpdate = false; cuerpo.add(m) }
  const matTapa = new MeshBasicMaterial({ map: franjas([COL.linea, COL.tapa, COL.tapa, COL.tapa2, COL.tapa2, COL.oscuro, COL.linea]), side: DoubleSide })
  const matOro = new MeshBasicMaterial({ map: franjas([COL.linea, COL.oro3, COL.oro, COL.oro, COL.oro2, COL.oro2, COL.linea]), side: DoubleSide })
  const matLomo = new MeshBasicMaterial({ map: franjas([COL.linea, COL.tapa2, COL.tapa, COL.tapa, COL.tapa, COL.tapa2, COL.linea]), side: DoubleSide })
  let lomoMesh = null
  // la tapa: va pegada al dorso de la hoja izquierda (se ve cuando esa hoja se cierra sobre la derecha)
  const tapa = document.createElement('div')
  tapa.className = 'eq-tapa'; tapa.setAttribute('aria-hidden', 'true')
  tapa.innerHTML = '<em>&lt;/&gt;</em><b>Mi equipo</b><span>Tecnologías</span><i>Darlan Garcés</i>'

  // ---------- medidas: el cuerpo se arma a la medida de las hojas (cambia con la ventana) ----------
  let k = 3, fondo = 21, giro = '', ejeLomo = 0, anchoTapa = 0, centroD = 0
  let ab = 1, enModal = false // ab: cuánto está abierto (0 cerrado, 1 abierto)
  const arma = () => {
    for (const g of grupos) g.el.style.translate = g.el.style.rotate = '' // se miden sin desplazar
    for (const g of mitades) for (const m of [...g.children]) { m.geometry.dispose(); g.remove(m) }
    if (lomoMesh) { lomoMesh.geometry.dispose(); cuerpo.remove(lomoMesh); lomoMesh = null }
    k = parseFloat(getComputedStyle(equipo).getPropertyValue('--k')) || 3
    const W = libro.offsetWidth, H = libro.offsetHeight
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const h of hojas) { x0 = Math.min(x0, h.offsetLeft); x1 = Math.max(x1, h.offsetLeft + h.offsetWidth); y0 = Math.min(y0, h.offsetTop); y1 = Math.max(y1, h.offsetTop + h.offsetHeight) }
    // a coordenadas de three: origen en el centro del libro (como transform-origin) y la y hacia arriba
    const L = x0 - W / 2 + BORDE.izq * k, R = x1 - W / 2 - BORDE.der * k, T = H / 2 - y0 - BORDE.arr * k, B = H / 2 - y1 + BORDE.aba * k
    const D = GROSOR * k, z1 = -0.5, z2 = -D
    // lomo: donde termina la hoja izquierda; cada mitad del cuerpo gira alrededor de él como su hoja
    const lomo = hojas[0].offsetLeft + hojas[0].offsetWidth - W / 2
    const e = 5 * k, f = 0.6
    ;[[L, lomo, 0], [R, lomo, 1]].forEach(([fuera, dentro, i]) => {
      const pon = (geo, mat) => mitades[i].add(new Mesh(geo, mat))
      pon(cara([fuera, T, z1], [dentro, T, z1], [dentro, T, z2], [fuera, T, z2]), matTapa) // canto de arriba
      pon(cara([fuera, B, z1], [dentro, B, z1], [dentro, B, z2], [fuera, B, z2]), matTapa) // de abajo
      pon(cara([fuera, B, z1], [fuera, T, z1], [fuera, T, z2], [fuera, B, z2]), matTapa) // el de fuera
      // esquineras doradas: un poco por fuera del canto para que no parpadeen con él
      for (const sy of [T, B]) {
        const dx = i === 0 ? 1 : -1, dy = sy === T ? -1 : 1, ox = fuera - dx * f, oy = sy - dy * f
        pon(cara([ox, oy, z1], [ox + dx * e, oy, z1], [ox + dx * e, oy, z2], [ox, oy, z2]), matOro)
        pon(cara([ox, oy, z1], [ox, oy + dy * e, z1], [ox, oy + dy * e, z2], [ox, oy, z2]), matOro)
      }
    })
    // el lomo: solo se ve con el libro cerrado (de canto, del lado izquierdo)
    lomoMesh = new Mesh(cara([lomo, B, -D], [lomo, T, -D], [lomo, T, D], [lomo, B, D]), matLomo); cuerpo.add(lomoMesh)
    hojas[1].style.transform = `rotateY(${-DOBLEZ}deg)`
    fondo = D; ejeLomo = lomo
    const h0 = hojas[0], h1 = hojas[1]
    Object.assign(tapa.style, { left: h0.offsetLeft + 'px', top: h0.offsetTop + 'px', width: h0.offsetWidth + 'px', height: h0.offsetHeight + 'px' })
    anchoTapa = h0.offsetWidth
    centroD = h1.offsetLeft + h1.offsetWidth / 2 - W / 2 // cerrado, el libro se corre para quedar centrado
    // cintas: cada una se engancha de la tapa de atrás por su borde de arriba; el nombre sigue al centro de su grupo
    const ox = libro.offsetLeft + W / 2, oy = libro.offsetTop + H / 2
    const pos = (el) => { let x = 0, y = 0; for (let n = el; n && n !== equipo; n = n.offsetParent) { x += n.offsetLeft + (n.offsetParent?.clientLeft || 0); y += n.offsetTop + (n.offsetParent?.clientTop || 0) } return { x, y } }
    grupos = []
    if (cintas) for (const g of cintas.querySelectorAll('.c-grupo')) {
      const fila = g.querySelector('.c-fila'), nombre = g.querySelector('.c-nombre'); if (!fila) continue
      const pf = pos(fila), centro = { x: pf.x + fila.offsetWidth / 2 - ox, y: pf.y - oy }
      for (const c of fila.children) { const pc = pos(c); c.style.transformOrigin = '50% 0'; grupos.push({ el: c, x: pc.x + c.offsetWidth / 2 - ox, y: pc.y - oy, gira: true }) }
      if (nombre) grupos.push({ el: nombre, ...centro })
    }

    const cw = W + MARGEN * 2, ch = H + MARGEN * 2
    Object.assign(lienzo.style, { left: libro.offsetLeft - MARGEN + 'px', top: libro.offsetTop - MARGEN + 'px', width: cw + 'px', height: ch + 'px' })
    r.setSize(cw, ch, false)
    cam.aspect = cw / ch; cam.fov = (2 * Math.atan(ch / 2 / P) * 180) / Math.PI; cam.updateProjectionMatrix()
    pinta()
  }

  // ---------- giro: un resorte lleva el ángulo hacia la meta; el arrastre lo mueve directo ----------
  const ang = { x: REPOSO.x, y: REPOSO.y }, vel = { x: 0, y: 0 }, meta = { ...REPOSO }
  const S = new Matrix4().makeScale(1, -1, 1), M = new Matrix4()
  const pinta = () => {
    const u = suave(lim(ab, [0, 1])), th = 180 - DOBLEZ - u * (180 - 2 * DOBLEZ) // giro de la hoja izquierda: cerrada encima de la derecha → abierta
    const tx = -(1 - u) * centroD
    const css = `translateX(${tx.toFixed(2)}px) rotateX(${ang.x.toFixed(3)}deg) rotateY(${ang.y.toFixed(3)}deg)`
    hojas[0].style.transform = `rotateY(${th.toFixed(3)}deg)`
    tapa.style.transform = `rotateY(${th.toFixed(3)}deg) translateZ(${-fondo}px) translateX(${-anchoTapa}px) rotateY(180deg)`
    equipo.classList.toggle('cerrado', ab < 1)
    const giros = [th, -DOBLEZ]
    mitades.forEach((m, i) => { m.matrix.makeTranslation(ejeLomo, 0, 0).multiply(new Matrix4().makeRotationY((giros[i] * Math.PI) / 180)).multiply(new Matrix4().makeTranslation(-ejeLomo, 0, 0)); m.matrixWorldNeedsUpdate = true })
    if (lomoMesh) lomoMesh.visible = th > 110
    giro = `perspective(${P}px) ${css}`; libro.style.transform = giro
    // las cintas siguen su punto de enganche pero cuelgan derechas (gravedad) y se balancean con el giro
    if (grupos.length) {
      const m = new DOMMatrix(giro), vaiven = lim(-vel.y * 0.05 + vel.x * 0.02, [-14, 14])
      for (const g of grupos) {
        const q = m.transformPoint(new DOMPoint(g.x, g.y, -fondo, 1))
        g.el.style.translate = `${(q.x / q.w - g.x).toFixed(1)}px ${(q.y / q.w - g.y).toFixed(1)}px` // translate/rotate sueltos: no pisan la animación de la cinta
        if (g.gira) g.el.style.rotate = `${vaiven.toFixed(2)}deg`
      }
    }
    // la misma rotación en three (su y apunta al revés que en CSS)
    M.fromArray(new DOMMatrix(css).toFloat64Array()); cuerpo.matrix.copy(S).multiply(M).multiply(S); cuerpo.matrixWorldNeedsUpdate = true
    r.render(escena, cam)
  }
  let anda = false, antes = 0, arr = null
  const paso = (ahora) => {
    const dt = Math.min(0.05, (ahora - antes) / 1000); antes = ahora
    if (arr?.on) { // sigue al dedo; guarda la velocidad para soltarlo con inercia
      for (const e of ['x', 'y']) { vel[e] = (meta[e] - ang[e]) / Math.max(dt, 0.001); ang[e] = meta[e] }
    } else {
      for (const e of ['x', 'y']) { vel[e] += ((meta[e] - ang[e]) * 70 - vel[e] * 11) * dt; ang[e] += vel[e] * dt }
    }
    pinta()
    const quieto = !arr?.on && ['x', 'y'].every((e) => Math.abs(meta[e] - ang[e]) < 0.02 && Math.abs(vel[e]) < 0.05)
    if (quieto) { anda = false; return }
    requestAnimationFrame(paso)
  }
  const despierta = () => { if (anda || !activo) return; anda = true; antes = performance.now(); requestAnimationFrame(paso) }

  // ---------- arrastrar para girar (en táctil solo el gesto horizontal: el vertical sigue siendo scroll) ----------
  let supr = false
  libro.addEventListener('pointerdown', (e) => {
    if (!activo || e.button !== 0) return
    arr = { id: e.pointerId, x: e.clientX, y: e.clientY, ax: ang.x, ay: ang.y, on: false }
  })
  libro.addEventListener('pointermove', (e) => {
    if (!activo) return
    if (arr && e.pointerId === arr.id) {
      const dx = e.clientX - arr.x, dy = e.clientY - arr.y
      if (!arr.on) {
        if (Math.hypot(dx, dy) < 7) return
        if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) { arr = null; return }
        arr.on = true; libro.setPointerCapture(e.pointerId); equipo.classList.add('girando')
      }
      meta.x = lim(arr.ax - dy * 0.18, LIM.x); meta.y = lim(arr.ay + dx * 0.22, LIM.y); despierta()
    } else if (e.pointerType === 'mouse' && !arr) { // sin arrastrar: se asoma un poco hacia el cursor
      const b = libro.getBoundingClientRect(), nx = ((e.clientX - b.left) / b.width) * 2 - 1, ny = ((e.clientY - b.top) / b.height) * 2 - 1
      meta.x = REPOSO.x - ny * 9; meta.y = REPOSO.y + nx * 13; despierta()
    }
  })
  const suelta = (e) => {
    if (!arr || e.pointerId !== arr.id) return
    if (arr.on) { supr = true; equipo.classList.remove('girando'); setTimeout(() => (supr = false), 0) }
    arr = null; meta.x = REPOSO.x; meta.y = REPOSO.y; despierta()
  }
  libro.addEventListener('pointerup', suelta); libro.addEventListener('pointercancel', suelta)
  libro.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !arr) { meta.x = REPOSO.x; meta.y = REPOSO.y; despierta() } })
  libro.addEventListener('click', (e) => {
    if (supr) { e.preventDefault(); e.stopPropagation(); return } // soltar un giro no es un clic
    if (activo && ab < 1) { e.preventDefault(); e.stopPropagation(); abreYa() } // cerrado: tocarlo lo abre
  }, true)
  libro.addEventListener('dragstart', (e) => e.preventDefault())

  // ---------- encendido: solo con el libro a dos hojas (en el celular se apilan y queda plano) ----------
  let activo = false
  const ancho = matchMedia('(min-width: 761px)')
  const obs = new ResizeObserver(() => activo && arma())
  const enciende = () => {
    activo = true; equipo.classList.add('en-3d'); equipo.prepend(lienzo); libro.append(tapa)
    obs.observe(libro); if (cintas) obs.observe(cintas)
    if (ab < 1 || !yaAbrio) { ab = QUIETO.matches || yaAbrio ? 1 : 0; if (ab < 1) addEventListener('scroll', porScroll, { passive: true }) }
    arma(); porScroll()
  }
  const apaga = () => {
    activo = false; anda = false; arr = null; obs.disconnect()
    equipo.classList.remove('en-3d', 'girando', 'cerrado'); libro.style.transform = ''; lienzo.remove(); tapa.remove(); removeEventListener('scroll', porScroll)
    for (const h of hojas) h.style.transform = ''
    for (const g of grupos) g.el.style.translate = g.el.style.rotate = g.el.style.transformOrigin = ''
  }
  // ---------- apertura ----------
  let yaAbrio = false, animA = 0
  const terminoDeAbrir = () => { yaAbrio = true; removeEventListener('scroll', porScroll); vel.y = -150; vel.x = 50; despierta() } // al abrirse, un balanceo: se nota que es 3D
  // en la página: se abre a medida que se baja hasta él (y no se vuelve a cerrar)
  function porScroll() {
    if (!activo || enModal || ab >= 1) return
    const r = libro.getBoundingClientRect(), vh = innerHeight
    const p = lim((vh * 0.95 - r.top) / (vh * 0.6), [0, 1]) // empieza a abrirse al asomar y termina con la tapa ya en pantalla
    if (p > ab) { ab = p; pinta(); if (ab >= 1) terminoDeAbrir() }
  }
  // de golpe pero animado (al tocarlo o al presentarlo en el juego)
  function abreYa(dur = 900) {
    if (!activo || ab >= 1) return
    cancelAnimationFrame(animA)
    const desde = ab, t0 = performance.now()
    const paso = (ahora) => { const u = Math.min(1, (ahora - t0) / dur); ab = desde + (1 - desde) * u; pinta(); if (u < 1) animA = requestAnimationFrame(paso); else terminoDeAbrir() }
    animA = requestAnimationFrame(paso)
  }
  const api = {
    // modo jugar: aparece cerrado en primer plano y se abre solo, como si Darlan lo sacara de la estantería
    presenta() { enModal = true; if (!activo) return; arma(); if (QUIETO.matches) { ab = 1; pinta(); return } cancelAnimationFrame(animA); ab = 0; pinta(); setTimeout(() => abreYa(1000), 280) },
    vuelve() { enModal = false; if (activo) { ab = 1; arma() } }, // de vuelta en la página: ya abierto
  }
  equipo.__libro3d = api

  // la mascota (capa fija aparte) pregunta esto para pararse en la página con el mismo giro
  window.__libro3d = {
    cerrado: () => activo && ab < 1, // cerrado o abriéndose: la mascota espera en su rincón
    estado: () => {
      if (!activo || !giro) return null
      const e = equipo.getBoundingClientRect(), x = e.left + libro.offsetLeft, y = e.top + libro.offsetTop
      const cx = x + libro.offsetWidth / 2, cy = y + libro.offsetHeight / 2, h = hojas[0]
      const lx = x + h.offsetLeft + h.offsetWidth, ly = y + h.offsetTop + h.offsetHeight / 2 // eje del doblez (lomo)
      // transform (con origen 0 0) para algo cuya esquina sin girar está en (px, py) y va pegado a la hoja izquierda
      const enHoja = (px, py) => `translate(${cx}px,${cy}px) ${giro} translate(${lx - cx}px,${ly - cy}px) rotateY(${DOBLEZ}deg) translate(${px - lx}px,${py - ly}px)`
      return { libro, x, y, enHoja }
    },
  }
  const decide = () => (ancho.matches ? enciende() : apaga())
  ancho.addEventListener('change', decide); decide()
  lienzo.addEventListener('webglcontextlost', (e) => { e.preventDefault(); apaga(); ancho.removeEventListener('change', decide) })

  return api
}
