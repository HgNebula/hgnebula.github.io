// Corta las hojas del pack de GUI (tiny RPG · Mana Soul, CC0) en imágenes sueltas para usarlas como marcos con CSS (border-image).
const GUI = '/pueblo/gui/'
// usa el cargador común de la pantalla de carga (con reintentos); aquí una imagen que no llega es un error
const img = window.__img || ((u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { console.warn('No cargó', u); ok(null) }; i.src = u }))
const cargar = (u) => img(u).then((i) => i || Promise.reject(new Error('No cargó ' + u)))
const trozo = (img, x, y, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h); return `url(${c.toDataURL()})` }
const raiz = document.documentElement.style
const hoja = (n) => cargar(`${GUI}20250${n}-Sheet.png`)

async function montar() {
  try {
    const [boton, botonB, cab, banner, casilla, pluma, fIzq, fDer, fArr, fAba] = await Promise.all([
      hoja('421manaSoulButtonA'), hoja('421manaSoulButtonB'), hoja('420manaSoulHeaderB'), hoja('420manaSoulHeaderA'), hoja('423emptyFrame'), hoja('422mouseBig'),
      hoja('425leftArrow'), hoja('425rightArrow'), hoja('425upArrow'), hoja('425downArrow'),
    ])
    const p = (k, v) => raiz.setProperty(k, v)
    p('--btn', trozo(boton, 0, 0, 96, 22)); p('--btn-h', trozo(boton, 96, 0, 96, 22)); p('--btn-p', trozo(boton, 192, 0, 96, 22))
    p('--btn-b', trozo(botonB, 0, 0, 96, 22)); p('--btn-b-h', trozo(botonB, 96, 0, 96, 22)); p('--btn-b-p', trozo(botonB, 192, 0, 96, 22))
    p('--cab', trozo(cab, 0, 0, 96, 22)); p('--banner', trozo(banner, 0, 0, 96, 32))
    // cursor de pluma (23×23 por cuadro, ampliado ×2 sin suavizar)
    const cursor = (n) => { const c = document.createElement('canvas'); c.width = c.height = 46; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(pluma, n * 23, 0, 23, 23, 0, 0, 46, 46); return `url(${c.toDataURL()})` }
    p('--cur', cursor(0)); p('--cur-h', cursor(1)); p('--cur-p', cursor(2))
    p('--casilla', trozo(casilla, 0, 0, 32, 32)); p('--casilla-h', trozo(casilla, 32, 0, 32, 32)); p('--casilla-s', trozo(casilla, 128, 0, 32, 32))
    // flechas (4 cuadros: normal, resaltada, pulsada, apagada)
    for (const [k, img, w, h] of [['izq', fIzq, 21, 14], ['der', fDer, 21, 14], ['arr', fArr, 14, 21], ['aba', fAba, 14, 21]]) {
      p(`--fl-${k}`, trozo(img, 0, 0, w, h)); p(`--fl-${k}-h`, trozo(img, w, 0, w, h)); p(`--fl-${k}-p`, trozo(img, w * 2, 0, w, h))
    }
    // los paneles de 9 cortes se usan directo (la ruta se resuelve respecto a la página, no a la hoja de estilos)
    // se precargan antes, para que la página no aparezca con los paneles todavía vacíos
    const paneles = [['a', 'A'], ['b', 'B'], ['e', 'E']].map(([k, n]) => [k, `${new URL(GUI, document.baseURI).href}20250420manaSoul9Slices${n}-Sheet.png`])
    await Promise.all(paneles.map(([, u]) => cargar(u)))
    for (const [k, u] of paneles) p('--panel-' + k, `url(${u})`)
  } catch (e) { console.warn('GUI no disponible', e) }
  // piezas de interfaz del Farm RPG (papel, cuadro de diálogo festoneado y su colita) para variar del marco azul
  try {
    const FR = '/pueblo/farm/UI/'
    const [dlg, ban] = await Promise.all([cargar(FR + encodeURIComponent('dialogue box.png')), cargar(FR + 'Inventory/Banner.png')])
    const p = (k, v) => raiz.setProperty(k, v)
    p('--papel', trozo(ban, 0, 0, 48, 48)); p('--dialogo', trozo(dlg, 0, 0, 48, 48)); p('--dialogo-liso', trozo(dlg, 0, 48, 48, 48))
    // cuadro de conversación de los personajes con nombre: marco del retrato y placa del nombre
    p('--marco-retrato', trozo(ban, 67, 3, 42, 42)); p('--placa', trozo(ban, 2, 113, 44, 15))
    // colita del globo: mismos colores que el cuadro (relleno del centro y el contorno más oscuro)
    const c = document.createElement('canvas'); c.width = dlg.width; c.height = dlg.height; const g0 = c.getContext('2d'); g0.drawImage(dlg, 0, 0)
    const d = g0.getImageData(0, 0, 48, 48).data, at = (x, y) => [...d.slice((y * 48 + x) * 4, (y * 48 + x) * 4 + 3)]
    let osc = [0, 0, 0], lo = 1e9; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] + d[i + 1] + d[i + 2] < lo) { lo = d[i] + d[i + 1] + d[i + 2]; osc = [d[i], d[i + 1], d[i + 2]] }
    const fill = at(24, 24), cola = document.createElement('canvas'); cola.width = 10; cola.height = 8; const g = cola.getContext('2d')
    for (let y = 0; y < 8; y++) { const w = 9 - y; g.fillStyle = `rgb(${osc})`; g.fillRect(0, y, w + 1, 1); if (w > 1) { g.fillStyle = `rgb(${fill})`; g.fillRect(1, y, w - 1, 1) } }
    g.fillStyle = `rgb(${fill})`; g.fillRect(1, 0, 8, 1)
    p('--cola', `url(${cola.toDataURL()})`); p('--tinta-papel', `rgb(${osc})`)
  } catch (e) { console.warn('UI de Farm RPG no disponible', e) }
  try { await farmUI() } catch (e) { console.warn('Piezas de Farm RPG no disponibles', e) }
  document.documentElement.classList.add('gui-lista')
}
// ---------- más piezas del Farm RPG: cursor de mano, libro del inventario y botones de redes ----------
export const FR = '/pueblo/farm/UI/'
export const hojaFR = (r) => cargar(FR + r.replace(/,/g, '').split('/').map(encodeURIComponent).join('/'))
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g] }
// recorte ampliado ×z sin suavizar
export const recorte = (img, x, y, w, h, z = 1) => { const [c, g] = lienzo(w * z, h * z); g.drawImage(img, x, y, w, h, 0, 0, w * z, h * z); return c }
// dibuja un mapa de bits ('#' = color) sobre un contexto
const bits = (g, filas, x0, y0, color) => { g.fillStyle = color; filas.forEach((f, y) => [...f].forEach((ch, x) => ch === '#' && g.fillRect(x0 + x, y0 + y, 1, 1))) }

const REDES = [
  { id: 'linkedin', nombre: 'LinkedIn', url: 'https://www.linkedin.com/in/darlan-garc%C3%A9s-mar%C3%ADn-7639bb229/', base: 10 },
  { id: 'github', nombre: 'GitHub', url: 'https://github.com/HgNebula', base: 4, limpia: true,
    dibujo: ['.#......#.', '.##....##.', '.########.', '##########', '###.##.###', '###.##.###', '##########', '.########.', '..######..', '..#.##.#..'] },
  { id: 'whatsapp', nombre: 'WhatsApp', url: 'https://wa.me/593997524611?text=Hola%20Darlan%2C%20quiero%20cotizar%20un%20proyecto', base: 5, tono: 'hue-rotate(-165deg) saturate(1.1)' },
  { id: 'correo', nombre: 'Correo', url: 'mailto:darlangarces.dev@gmail.com', base: 2, limpia: true,
    dibujo: ['..........', '##########', '##......##', '#.#....#.#', '#..#..#..#', '#...##...#', '#........#', '#........#', '##########', '..........'] },
]
function iconoRed(sheet, r, fila) {
  const [c, g] = lienzo(16, 16); g.drawImage(sheet, r.base * 16, fila ? 17 : 0, 16, fila ? 15 : 16, 0, fila ? 1 : 0, 16, fila ? 15 : 16)
  if (r.limpia) {
    // fondo = color más común del interior (sin contar el blanco del logo original)
    const d = g.getImageData(3, 3, 10, 10).data, cuenta = new Map()
    for (let i = 0; i < d.length; i += 4) { if (d[i] > 230 && d[i + 1] > 230) continue; const k = `${d[i]},${d[i + 1]},${d[i + 2]}`; cuenta.set(k, (cuenta.get(k) || 0) + 1) }
    const fondo = [...cuenta].sort((a, b) => b[1] - a[1])[0][0]
    g.fillStyle = `rgb(${fondo})`; g.fillRect(3, 3 + (fila ? 1 : 0), 10, 10)
    bits(g, r.dibujo, 3, 3 + (fila ? 1 : 0), '#fff')
  }
  return c.toDataURL()
}
async function farmUI() {
  const raiz2 = document.documentElement.style, p = (k, v) => raiz2.setProperty(k, v)
  const [hud, libro, redes] = await Promise.all([hojaFR('HUD.png'), hojaFR('Inventory/Book.png'), hojaFR('social network logos.png')])
  // cursor: la flecha café del pack (normal y al pulsar) y la clara sobre lo que se puede pulsar; punto activo = la punta
  // (las manos de la misma hoja son para el modo construir del pack, no para señalar)
  const mano = (cx, cy) => {
    const c = recorte(hud, cx * 16, cy * 16, 16, 16, 2), d = c.getContext('2d').getImageData(0, 0, 32, 32).data
    let hx = 0, hy = 0; buscar: for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (d[(y * 32 + x) * 4 + 3] > 10) { hx = x + 1; hy = y + 1; break buscar }
    return `url(${c.toDataURL()}) ${hx} ${hy}`
  }
  // manos del pack para agarrar a ORI: abierta al pasar encima y cerrada al arrastrarlo (punto activo en el centro de la palma)
  const palma = (cx, cy) => `url(${recorte(hud, cx * 16, cy * 16, 16, 16, 2).toDataURL()}) 16 16`
  p('--mano-abierta', palma(0, 3) + ', grab'); p('--mano-agarra', palma(1, 3) + ', grabbing')
  p('--cursor', mano(0, 0) + ', auto'); p('--cursor-h', mano(1, 0) + ', pointer'); p('--cursor-p', mano(0, 0) + ', pointer')
  // libro abierto partido en dos hojas (cada una se estira como marco de 9 cortes)
  p('--libro-i', `url(${recorte(libro, 0, 0, 121, 144).toDataURL()})`); p('--libro-d', `url(${recorte(libro, 120, 0, 120, 144).toDataURL()})`)
  // botones de redes
  document.querySelectorAll('[data-redes]').forEach((caja) => {
    caja.replaceChildren(...REDES.map((r) => {
      const a = document.createElement('a'); a.className = 'red'; a.href = r.url; a.title = r.nombre; a.setAttribute('aria-label', r.nombre)
      if (!r.url.startsWith('mailto')) { a.target = '_blank'; a.rel = 'noopener' }
      a.style.setProperty('--ic', `url(${iconoRed(redes, r, 0)})`); a.style.setProperty('--ic-p', `url(${iconoRed(redes, r, 1)})`); if (r.tono) a.style.setProperty('--tono', r.tono)
      if (caja.dataset.redes === 'texto') a.append(Object.assign(document.createElement('span'), { textContent: r.nombre }))
      return a
    }))
  })
}

montar()

const y = Number(new URLSearchParams(location.search).get('y')); if (y) setTimeout(() => scrollTo(0, y), 50)
