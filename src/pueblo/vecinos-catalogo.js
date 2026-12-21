// Catálogo de lo que se puede elegir al crear un vecino. Lo usan el editor (para mostrar las opciones), el pueblo
// (para dibujarlo: ver vecinos-arte.js) y el servidor (para aceptar solo valores de esta lista).
// Un personaje se guarda solo como elecciones (ids cortos), nunca como imagen: pesa poco y nadie puede subir dibujos.
// Base: el personaje modular del pack (licencia con permiso de modificar). Colores, peinados extra, estilos de ropa y
// accesorios nuevos están hechos por código encima de esas capas.

// [id, nombre, colores]
const ROPA_COLORES = [
  ['rojo', 'Rojo', ['#c41b24', '#801620']], ['vino', 'Vino', ['#7a1a32', '#4a0f20']], ['naranja', 'Naranja', ['#e86a1a', '#a8440e']],
  ['amarillo', 'Amarillo', ['#f0c020', '#b08410']], ['mostaza', 'Mostaza', ['#c8a030', '#8a6a18']], ['lima', 'Lima', ['#8ac830', '#5a8a1e']],
  ['verde', 'Verde', ['#2f8a3c', '#1d5a28']], ['bosque', 'Verde bosque', ['#2a5a3a', '#18382a']], ['menta', 'Menta', ['#5ac8a0', '#2f8a6e']],
  ['celeste', 'Celeste', ['#4fb0e0', '#2f7aa8']], ['azul', 'Azul', ['#2f5cc0', '#1f3a80']], ['marino', 'Azul marino', ['#1a3473', '#101f48']],
  ['morado', 'Morado', ['#6a35a8', '#44206e']], ['lila', 'Lila', ['#a888d8', '#7a5aa8']], ['rosa', 'Rosa', ['#f08ab8', '#c05a88']],
  ['fucsia', 'Fucsia', ['#d02a7a', '#8a1450']], ['cafe', 'Café', ['#7a4a28', '#4e2e18']], ['beige', 'Beige', ['#d8c098', '#a89068']],
  ['gris', 'Gris', ['#8a8a96', '#5e5e6a']], ['negro', 'Negro', ['#2e2e36', '#18181e']], ['blanco', 'Blanco', ['#f2f2f2', '#c4c4cc']],
]

export const CATALOGO = {
  piel: [
    ['porcelana', 'Porcelana', ['#fff0e6', '#f0c0a8']], ['clara', 'Clara', ['#f9e6cf', '#fcba92']], ['rosada', 'Rosada', ['#f8d4c4', '#e8a090']],
    ['triguena', 'Trigueña', ['#ffd59a', '#f49d68']], ['media', 'Media', ['#ffc68b', '#ef7b55']], ['oliva', 'Oliva', ['#d9b07a', '#b07a48']],
    ['morena', 'Morena', ['#e68e5b', '#bb5138']], ['canela', 'Canela', ['#c8875a', '#9a5630']], ['cafe', 'Café', ['#a0603a', '#703a22']],
    ['cacao', 'Cacao', ['#7a4428', '#52281a']], ['ebano', 'Ébano', ['#5a3020', '#3a1c12']],
    ['verde', 'Verde (fantasía)', ['#a8d890', '#70a860']], ['azul', 'Azul (fantasía)', ['#a8c8f0', '#7090c8']], ['lila', 'Lila (fantasía)', ['#d0b8f0', '#a088d0']],
    ['gris', 'Gris (fantasía)', ['#c8c8d0', '#9898a8']],
  ],
  ojos: [['Male', 'Sencillos'], ['Female', 'Con pestañas']],
  colorOjos: [
    ['negros', 'Negros', ['#1d1d1d', '#4e4e4e']], ['cafes', 'Cafés', ['#32131e', '#8a3625']], ['ambar', 'Ámbar', ['#6a3a08', '#d89020']],
    ['avellana', 'Avellana', ['#4a3a12', '#9a8030']], ['verdes', 'Verdes', ['#115536', '#7ec433']], ['azules', 'Azules', ['#1a3473', '#2eafc7']],
    ['celestes', 'Celestes', ['#1f5a80', '#7ad8f0']], ['grises', 'Grises', ['#3a4048', '#9aa8b8']], ['violetas', 'Violetas', ['#3a1a6a', '#9a6ae0']],
    ['rojos', 'Rojos', ['#6a0f14', '#e03a3a']], ['dorados', 'Dorados', ['#7a5a08', '#f0d040']],
  ],
  // los tres primeros son los cortes de chico del pack
  peinado: [['Standard', 'Corto clásico'], ['Sebastian', 'Despeinado'], ['Josh', 'Corto en puntas'], ['Lyria', 'Melena corta'], ['Fawn', 'Coleta alta'], ['Silvermist', 'Largo lacio'], ['Iridessa', 'Moño']],
  extraPelo: [['', 'Nada'], ['largo', 'Pelo largo'], ['esponjoso', 'Esponjoso'], ['coletas', 'Coletas'], ['cola', 'Cola de caballo'], ['chongo', 'Moño alto'], ['trenza', 'Trenza']],
  colorPelo: [
    ['negro', 'Negro', ['#0e0e0e', '#1d1d1d', '#2f2f2f', '#4e4e4e', '#7b7b7b']], ['oscuro', 'Castaño oscuro', ['#1f0f0c', '#3a1d14', '#55301f', '#74472c', '#9a6a43']],
    ['castano', 'Castaño', ['#2b1408', '#5a2e14', '#7f4520', '#a8642f', '#cf8f4f']], ['claro', 'Castaño claro', ['#4a2412', '#8a5228', '#b07838', '#cf9e55', '#ead08a']],
    ['rubio', 'Rubio', ['#861b15', '#ff9d0e', '#ffc71b', '#ffeb47', '#fff39c']], ['platino', 'Platino', ['#6b5a4a', '#c9b48e', '#e6d6ad', '#f5ead0', '#fffaf0']],
    ['pelirrojo', 'Pelirrojo', ['#5a1208', '#a8300e', '#d9531a', '#f07a2a', '#ffab5e']], ['cobrizo', 'Cobrizo', ['#4a1a10', '#8c3a1e', '#b85a2a', '#d98040', '#f0aa6a']],
    ['gris', 'Gris', ['#2a2a33', '#55555f', '#80808a', '#a8a8b2', '#d6d6de']], ['blanco', 'Blanco', ['#6a6a78', '#b0b0bc', '#d4d4de', '#ececf2', '#ffffff']],
    ['rosa', 'Rosa', ['#5e1a3a', '#b03a6e', '#e0609a', '#f28ab8', '#ffc0dc']], ['morado', 'Morado', ['#2a0f3d', '#4f1f73', '#7a35a8', '#a35fd1', '#cc96f0']],
    ['azul', 'Azul', ['#0e1a40', '#1f3a80', '#2f5cc0', '#4f88e8', '#8ab8ff']], ['celeste', 'Celeste', ['#1a4050', '#2f7a9a', '#4fb0d0', '#80d4ec', '#c0f0ff']],
    ['verde', 'Verde', ['#0f2a14', '#1f5a2a', '#2f8a3c', '#5ab85a', '#9ae08a']], ['menta', 'Menta', ['#1a4a40', '#2f8a78', '#4fc0a8', '#80e0c8', '#c0fae8']],
    ['lila', 'Lila', ['#4a3060', '#8060a8', '#a888d0', '#c8b0e8', '#e8dcff']], ['rojo', 'Rojo', ['#3a0808', '#7a1010', '#b81e1e', '#e03a3a', '#ff7a6a']],
  ],
  ropa: [['overol', 'Overol'], ['camiseta', 'Camiseta y pantalón'], ['vestido', 'Vestido'], ['rayas', 'Overol a rayas'], ['sudadera', 'Sudadera']],
  colorRopa: ROPA_COLORES,
  colorDetalle: ROPA_COLORES,
  // cabeza: sombreros del pack (ruta de su capa) y cosas nuevas dibujadas por código (prefijo «n:»)
  cabeza: [
    ['', 'Nada'],
    ['n:gorra', 'Gorra'], ['n:lana', 'Gorro de lana'], ['n:audifonos', 'Audífonos'], ['n:orejas', 'Orejas de gato'], ['n:vincha', 'Vincha'],
    ['n:mono', 'Moño'], ['n:flor', 'Flor en el pelo'], ['n:corona', 'Corona de flores'], ['n:halo', 'Aureola'], ['n:antenas', 'Antenitas'],
    ['Farm', 'Sombrero de paja'], ['Beret', 'Boina'], ['Cook', 'Gorro de chef'], ['Wizard', 'Sombrero de mago'], ['Pirate', 'Sombrero pirata'],
    ['Leprechaun', 'Sombrero de duende'], ['Santa hat', 'Gorro navideño'], ['Elf/1', 'Orejas de elfo'], ['Chicken', 'Gorro de gallina'], ['Cow', 'Gorro de vaca'], ['Deer', 'Gorro de venado'],
    ['Frog', 'Gorro de rana'], ...[['Red', 'roja'], ['Pink', 'rosa'], ['Purple', 'morada'], ['Blue', 'azul'], ['Green', 'verde']].map(([c, n]) => [`Butterfly/${c}`, `Mariposa ${n}`]),
  ],
  cara: [['', 'Nada'], ['n:lentes', 'Lentes'], ['n:sol', 'Lentes de sol'], ['n:pecas', 'Pecas'], ['n:rubor', 'Rubor'], ['Beard/Black', 'Barba'], ['pirate eye patch', 'Parche pirata']],
  cuerpo: [['', 'Nada'], ['n:bufanda', 'Bufanda'], ['n:mochila', 'Mochila']],
  colorAcc: ROPA_COLORES,
}
export const ORDEN = ['piel', 'ojos', 'colorOjos', 'peinado', 'extraPelo', 'colorPelo', 'ropa', 'colorRopa', 'colorDetalle', 'cabeza', 'cara', 'cuerpo', 'colorAcc']
export const TITULOS = {
  piel: 'Piel', ojos: 'Ojos', colorOjos: 'Color de ojos', peinado: 'Peinado', extraPelo: 'Extra de pelo', colorPelo: 'Color de pelo',
  ropa: 'Ropa', colorRopa: 'Color de ropa', colorDetalle: 'Color de detalle', cabeza: 'Cabeza', cara: 'Cara', cuerpo: 'Cuello y espalda', colorAcc: 'Color de accesorio',
}
// grupos del editor (pestañas)
export const GRUPOS = [['Cuerpo', ['piel', 'ojos', 'colorOjos']], ['Pelo', ['peinado', 'extraPelo', 'colorPelo']], ['Ropa', ['ropa', 'colorRopa', 'colorDetalle']], ['Accesorios', ['cabeza', 'cara', 'cuerpo', 'colorAcc']]]
export const COLOR = new Set(['piel', 'colorOjos', 'colorPelo', 'colorRopa', 'colorDetalle', 'colorAcc']) // se muestran como muestras de color
export const VALOR_INICIAL = { extraPelo: '', cabeza: '', cara: '', cuerpo: '' }
export const LIMITES = { nombre: 16, frase: 80 }
// solo letras latinas (con tildes y ñ), números y signos básicos: sin emojis, sin otros alfabetos que imitan letras (а cirílica)
export const PERMITIDOS = /^[\p{Script=Latin}\p{N} .,;:¡!¿?'"()\-…]*$/u

export const opcion = (k, v) => CATALOGO[k].find(([x]) => x === v)

// valida y limpia lo que llega (del formulario o de la red). Devuelve el personaje limpio o null si algo no vale.
export function valida(d) {
  if (!d || typeof d !== 'object') return null
  const out = {}
  for (const k of ORDEN) {
    const v = d[k] ?? VALOR_INICIAL[k]
    if (typeof v !== 'string' || !opcion(k, v)) return null
    out[k] = v
  }
  const nombre = limpiaTexto(d.nombre, LIMITES.nombre), frase = limpiaTexto(d.frase ?? '', LIMITES.frase)
  if (nombre.length < 2 || !PERMITIDOS.test(nombre) || !PERMITIDOS.test(frase)) return null
  const retoque = validaRetoque(d.retoque); if (retoque === null) return null
  return { ...out, nombre, frase, ...(retoque ? { retoque } : {}) }
}

// ---------- retoque del retrato pintado a mano (ver retoca.js) ----------
// Solo cambia el color de píxeles que ya existen en el retrato de 64×64 (el editor no deja pintar fuera del personaje
// ni sobre ojos y boca, que cambian con la expresión) y se aplica igual en las 15 expresiones. El servidor además lo
// pasa por la IA como imagen antes de publicarlo. Se guarda compacto: pal = colores «#rrggbb» y px = 3 letras por
// píxel (fila, columna e índice del color en pal).
export const RETOQUE = { colores: 24, pixeles: 1400 }
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
// devuelve el retoque limpio, undefined si no hay, o null si viene mal formado (y entonces se rechaza todo)
export function validaRetoque(r) {
  if (r == null) return undefined
  if (typeof r !== 'object' || !Array.isArray(r.pal) || typeof r.px !== 'string') return null
  if (r.pal.length > RETOQUE.colores || !r.pal.every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/.test(c))) return null
  if (r.px.length % 3 || r.px.length / 3 > RETOQUE.pixeles || !/^[A-Za-z0-9_-]*$/.test(r.px)) return null
  const vistos = new Set()
  for (let k = 0; k < r.px.length; k += 3) {
    const y = B64.indexOf(r.px[k]), x = B64.indexOf(r.px[k + 1]), c = B64.indexOf(r.px[k + 2]), i = y * 64 + x
    if (c >= r.pal.length || vistos.has(i)) return null
    vistos.add(i)
  }
  return vistos.size ? { pal: [...r.pal], px: r.px } : undefined
}
// retoque → Map(índice y*64+x → '#rrggbb')
export function leeRetoque(r) {
  const m = new Map(); if (!r) return m
  for (let k = 0; k < r.px.length; k += 3) m.set(B64.indexOf(r.px[k]) * 64 + B64.indexOf(r.px[k + 1]), r.pal[B64.indexOf(r.px[k + 2])])
  return m
}
// Map → retoque (o undefined si está vacío). Si hay más colores que el máximo, devuelve null.
export function armaRetoque(m) {
  if (!m.size) return undefined
  const pal = [...new Set(m.values())].map((c) => c.toLowerCase()); if (pal.length > RETOQUE.colores || m.size > RETOQUE.pixeles) return null
  let px = ''; for (const [i, c] of [...m].sort((a, b) => a[0] - b[0])) px += B64[i >> 6] + B64[i & 63] + B64[pal.indexOf(c.toLowerCase())]
  return { pal, px }
}
// sin saltos de línea ni caracteres de control, espacios juntos en uno solo
export function limpiaTexto(t, max) {
  if (typeof t !== 'string') return ''
  return t.normalize('NFC').replace(/[\p{C}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}
const uno = (L) => L[Math.floor(Math.random() * L.length)][0]
const de = (k, ids) => CATALOGO[k].filter(([v]) => ids.includes(v))
const sin = (k, ids) => CATALOGO[k].filter(([v]) => !ids.includes(v))
const PEINADO_CHICO = ['Standard', 'Sebastian', 'Josh'], PEINADO_CHICA = ['Lyria', 'Fawn', 'Silvermist', 'Iridessa']
const CABEZA_CHICA = ['n:mono', 'n:flor', 'n:corona', ...CATALOGO.cabeza.filter(([v]) => v.startsWith('Butterfly/')).map(([v]) => v)]
// tipo: 'chico' | 'chica' (sin tipo, se elige uno de los dos). Arma un personaje coherente: los chicos con ojos sencillos,
// cortes de chico, a veces barba y sin vestido ni flores; las chicas con pestañas y peinados largos o recogidos
export function alAzar(tipo = Math.random() < 0.5 ? 'chico' : 'chica') {
  const d = {}
  for (const k of ORDEN) d[k] = uno(CATALOGO[k])
  // que no salgan todos llenos de cosas: los extras y accesorios aparecen a veces
  for (const [k, p] of [['extraPelo', 0.5], ['cabeza', 0.45], ['cara', 0.6], ['cuerpo', 0.75]]) if (Math.random() < p) d[k] = ''
  if (Math.random() < 0.7) d.piel = uno(CATALOGO.piel.slice(0, 11)) // la mayoría, tonos de piel humanos
  if (tipo === 'chico') {
    d.ojos = 'Male'
    d.peinado = uno(de('peinado', PEINADO_CHICO))
    d.extraPelo = '' // los extras del pack (coletas, trenza, pelo largo…) los hacían ver como chicas
    d.ropa = uno(sin('ropa', ['vestido']))
    if (d.cabeza) d.cabeza = uno(sin('cabeza', ['', ...CABEZA_CHICA]))
    if (d.cara === 'n:rubor') d.cara = ''
    if (Math.random() < 0.3) d.cara = 'Beard/Black'
  } else {
    d.ojos = Math.random() < 0.85 ? 'Female' : 'Male'
    d.peinado = Math.random() < 0.85 ? uno(de('peinado', PEINADO_CHICA)) : uno(CATALOGO.peinado)
    if (d.cara === 'Beard/Black') d.cara = ''
  }
  return d
}
// lo que necesita el pueblo para armarlo: capas base del pack (en sus colores «neutros», para teñirlas) y las elecciones
export function aCapas(d) {
  const pack = (v) => (v && !v.startsWith('n:') ? v : undefined)
  return { piel: 1, ropa: 'Red', ojos: `${d.ojos}/Blue`, pelo: `${d.peinado}/Black`, acc: pack(d.cabeza), acc2: pack(d.cara), vecino: d }
}
