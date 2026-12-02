// Corta las hojas del pack de GUI (tiny RPG · Mana Soul, CC0) en imágenes sueltas para usarlas como marcos con CSS (border-image).
const GUI = './pueblo/gui/'
const cargar = (u) => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = u })
const trozo = (img, x, y, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h); return `url(${c.toDataURL()})` }
const raiz = document.documentElement.style
async function montar() {
try {
  const [boton, cab, casilla, retrato, pluma] = await Promise.all([cargar(GUI + '20250421manaSoulButtonA-Sheet.png'), cargar(GUI + '20250420manaSoulHeaderB-Sheet.png'), cargar(GUI + '20250423emptyFrame-Sheet.png'), cargar(GUI + '20250425portraitFrame-Sheet.png'), cargar(GUI + '20250422mouseBig-Sheet.png')])
  raiz.setProperty('--btn', trozo(boton, 0, 0, 96, 22)); raiz.setProperty('--btn-h', trozo(boton, 96, 0, 96, 22)); raiz.setProperty('--btn-p', trozo(boton, 192, 0, 96, 22))
  raiz.setProperty('--cab', trozo(cab, 0, 0, 96, 22))
  // cursor de pluma (23×23 por cuadro, ampliado ×2 sin suavizar)
  const cursor = (n) => { const c = document.createElement('canvas'); c.width = c.height = 46; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(pluma, n * 23, 0, 23, 23, 0, 0, 46, 46); return `url(${c.toDataURL()})` }
  raiz.setProperty('--cur', cursor(0)); raiz.setProperty('--cur-h', cursor(1)); raiz.setProperty('--cur-p', cursor(2))
  raiz.setProperty('--casilla', trozo(casilla, 0, 0, 32, 32)); raiz.setProperty('--casilla-h', trozo(casilla, 32, 0, 32, 32)); raiz.setProperty('--casilla-s', trozo(casilla, 128, 0, 32, 32)); raiz.setProperty('--retrato', trozo(retrato, 0, 0, 48, 72))
  for (const [k, n] of [['a', 'A']]) raiz.setProperty('--panel-' + k, `url(${new URL(GUI, document.baseURI).href}20250420manaSoul9Slices${n}-Sheet.png)`)
} catch (e) { console.warn('GUI no disponible', e) }
document.documentElement.classList.add('gui-lista')
}
montar()

const y = Number(new URLSearchParams(location.search).get("y")); if (y) setTimeout(() => scrollTo(0, y), 50)
