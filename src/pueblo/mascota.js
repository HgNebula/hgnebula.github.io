// Mascota «Yo»: un solo personaje en pixel art (se dibuja con yo-dibujo.js y se convierte a una cuadrícula de 80 × 120 píxeles con paleta fija), que vive en el marco de «Mi equipo» (caminando en el sitio)
// y, al hacer scroll, salta a la esquina inferior, donde parpadea, escucha música, duerme y comenta lo que ves. Se puede arrastrar con el ratón.
import { dibuja, bola as dibujaBola, caja, velocidad, notas, zzz, estrellas, cuantiza, CW, CH, SUELO, PIX, GW, GH, SS } from './yo-dibujo.js'
import { hojaFR, recorte } from './ui.js'
import { blip, suena, efecto, audio } from './voz.js'
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches
const DICHOS = {
  inicio: ['¡Hola! Soy ORI, la versión pixelada de Darlan. Te acompaño en el recorrido.'],
  servicios: ['Aquí está lo que hago: webs, sistemas a medida y apps móviles.', '¿Tienes todo en hojas de Excel? De eso se encarga la tarjeta de en medio.'],
  proyectos: ['Aquí están los proyectos de Darlan. Toca una ficha de arriba y te cuento de qué trata.', 'Los que dicen «Demo en vivo» se abren en tu navegador, sin instalar nada. ¡Y adentro también estoy yo para guiarte!', 'Los de trabajo no muestran datos reales: por confidencialidad, las demos usan datos de ejemplo.'],
  'sobre-mi': ['Darlan es Ingeniero en Sistemas por la Universidad de Guayaquil.', 'Le gusta explicar las cosas sin tecnicismos.'],
  contacto: ['¿Hablamos? Responde por WhatsApp de 18:00 a 21:00, lunes a viernes.', 'La cotización es sin compromiso.'],
  tecnologias: ['¿Por qué todo parece un videojuego? ¡Porque me encantan! Así que armé mi portafolio como uno.', 'Estas son mis herramientas. Pasa el cursor por una casilla y te cuento dónde la uso.', 'Mi fuerte es .NET con Angular, pero también uso React, Spring Boot y PHP.', 'Con las flechas de abajo me giras. ¡Igual sigo caminando!', 'Las cintas debajo del libro cambian el clima del pueblo. ¡Ponle lluvia!', 'Los botones de abajo llevan a mi LinkedIn, GitHub, WhatsApp y correo.'],
}
// al elegir una ficha en Proyectos, o al tocarme mientras está a la vista, comento ese proyecto
const POR_PROYECTO = {
  saiphfield: ['SaiphField es para servicio técnico a domicilio: el técnico registra su llegada con foto y GPS, aunque no haya señal.', 'En SaiphField la ubicación se valida en el servidor, no en la app. Así nadie marca desde su casa.', 'SaiphField tiene 138 pruebas en el backend. Darlan duerme tranquilo gracias a eso.'],
  mintakarq: ['MintakaRQ reemplaza una hoja de cálculo por un sistema con roles: cada uno solo mueve lo que le toca.', 'Los mismos requerimientos de MintakaRQ se ven en tabla, Kanban, calendario y cronograma.', 'MintakaRQ tiene dos APIs, una en Spring Boot y otra en PHP. La demo usa la de PHP, corriendo en tu navegador.'],
  chinesewithori: ['¡ChineseWithOri! Ahí también salgo yo, enseñando chino. Darlan la usa todos los días.', 'En ChineseWithOri la app revisa cada trazo que dibujas con el dedo. ¡Ni el profe es tan estricto!', 'La demo de ChineseWithOri es la app Android de verdad, compilada para correr en el navegador.'],
  rigeltrace: ['RigelTrace nació porque nadie se enteraba de los errores de las apps hasta que alguien se quejaba.', 'En la demo de RigelTrace hay un teléfono de prueba: provoca un fallo y míralo llegar al panel.', 'RigelTrace agrupa los errores repetidos, así el equipo ve cuáles afectan a más gente.'],
  marcacion: ['Con esta app el personal de campo marca su llegada a cada lugar de trabajo, con foto y aunque no haya señal.', 'Esta no tiene demo: es del trabajo y por confidencialidad no se publica.'],
}
// recordatorio de la letra sencilla (solo mientras sigue la pixelada)
const TIP_LETRA = '¿Te cuesta leer esta letra pixelada? En el menú de arriba a la derecha puedes activar «Tipografía sencilla».'
const letraPixel = () => !document.documentElement.classList.contains('tipo-sencilla')
const TRAS_FOTO = ['Sí, el gorro y los lentes son los de verdad.', 'En persona soy un poquito más alto. Solo un poquito.', 'Hasta el bolso cruzado es el mismo, ¿viste?', 'Me tomé esa foto en el súper. ¡Por eso la luz!']
const AL_AZAR = ['¿Sabes por qué aparecí en una caja? Fue estrategia: los navegadores no dejan sonar nada hasta que tocas la página. Me escondí para que hicieras clic… ¡y así puedes oír mi voz! Ingenioso, ¿no?', 'El pueblo del fondo está armado por código, loseta por loseta. ¡Saluda a los vecinos!', 'Debajo del libro de «Mi equipo» hay cintas: cambian la estación, la hora y el clima del pueblo.', 'Si el fondo te distrae, usa el botón «Pausar fondo».', '¿Quieres verme caminar? Vuelve a «Mi equipo» y salto para allá.', 'Puedes agarrarme y llevarme a otro lado. ¡Prueba!', 'Haz clic en mí: a veces bailo, a veces te enseño una foto.', 'Si me sueltas encima de una ventana, me siento en ella. Si caigo junto a una esquina, me agarro.']
// girándolo en círculos: gritos a nivel máximo (en cualquier parte de la pantalla) y quejas tras el estrellón fuerte
const GRITOS = ['¡PARA YA!', '¡ME MAREOOO!', '¡BÁJAMEEE!', '¡¿QUIERES PARAR?!', '¡SOCORROOO!', '¡NO SOY UNA HÉLICE!', '¡YA BASTA, PORFA!', '¡QUE ALGUIEN ME AYUDE!']
const AY_FUERTE = ['Todo… me da… vueltas…', '¿Cuántos ORIs ves? Yo veo tres.', 'Creo que dejé el estómago allá arriba.', 'La próxima vez giras tú, ¿vale?', 'Nota mental: no dejarme agarrar por ti.']
// tras el estrellón máximo se cae toda la página: ORI se queja y lo arregla
const MIRA = ['Mira lo que hiciste… déjame arreglarlo.', '¡Se cayó todo! Tranquilo, yo lo arreglo.', '¿Ves? Por girarme tanto. A ver, lo arreglo…', 'Uy… mi portafolio. Dame un segundo.', 'Bueno… nada que un poco de magia no arregle.']
const LISTO = ['¡Ya está! Como nuevo.', 'Listo, todo en su sitio. ¡Ni se nota!', '¡Arreglado! Pero no me gires tanto, ¿eh?', 'Ya quedó. Aquí no pasó nada…', '¡Tarán! Todo vuelve a funcionar.']
const AY = ['¡Oye, ten cuidado!', '¡Oye, eso dolió!', '¡Auch! Todo me da vueltas…', '¡No soy una pelota, eh!', 'Uff… creo que vi estrellitas.']
const WII = ['¡Wiii! ¿Otra vez?', '¡Qué vueltas! Me encantó.', '¡Aterrizaje perfecto!']
// al cargar, ORI está encerrado en una caja: grita para que lo saquen (así el visitante hace clic y el navegador ya deja sonar su voz)
const DESDE_CAJA = ['¿¡Hola!?', '¿Hay alguien ahí?', '¡Ábreme, porfa!', '¡Sáquenme de aquí!', '¡Está oscuro aquí dentro!', '¡Toc, toc!', '¿Me escuchas?', '¡Un clic y salgo!', '¡Psst! ¡Aquí abajo!', '¡No es broma, ábreme!']
const GRACIAS = ['¡Gracias por sacarme! Ya me estaba quedando sin aire.', '¡Libre al fin! Gracias, de verdad.', '¡Uf! Pensé que nadie vendría. ¡Gracias!', '¡Gracias! Ahí dentro no había ni wifi.']
const SALI_SOLO = ['¡Uf! Tuve que salir solito. Bueno, ¡hola!', 'Nadie me abría, así que empujé la tapa. ¡Hola!']
const SALUDO = '¡Hola! Soy ORI, la versión de Darlan en dibujo. Te acompaño en el recorrido.'
// sentado o colgado de una ventana de la página ({t} = título de esa ventana)
const SENTADO = ['¡Qué buena vista desde aquí arriba!', 'Me siento un ratito sobre «{t}».', 'Desde aquí vigilo «{t}». Todo en orden.', 'Ojo, no muevas la página que me caigo.', 'Este marco es más cómodo de lo que parece.']
const CLIC_SENTADO = ['¿Me bajas? Bueno, no: aquí estoy bien.', 'Puedes agarrarme y llevarme a otra ventana.', 'Si caigo justo al lado de una esquina, me agarro con una mano.', 'Si haces scroll, voy montado en «{t}».']
const COLGADO = ['¡Uy! ¡Me agarré de la esquina justo a tiempo!', '¡Ayuda! ¡Me resbalo!', '¡No mires abajo, no mires abajo!', '¡Uf, por poco! Una mano basta… creo.']
const SUBE = ['¡Uf! Lo logré.', 'Escalada completada.', 'Nada mal para alguien de 80 píxeles.']
const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2)
const lerp = (a, b, t) => a + (b - a) * t
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const lim = (v, a, b) => Math.max(a, Math.min(b, v))

async function iniciar() {
  const cont = document.getElementById('yo'), ancla = document.getElementById('yo-ancla'); if (!cont || !ancla) return
  const lienzo = cont.querySelector('canvas'), cx = lienzo.getContext('2d'), burbuja = cont.querySelector('.burbuja'), texto = burbuja.querySelector('span')
  const grande = document.createElement('canvas'); grande.width = GW * SS; grande.height = GH * SS
  lienzo.width = GW; lienzo.height = GH; cx.imageSmoothingEnabled = false
  const gg = grande.getContext('2d', { willReadFrequently: true }), salida = cx.createImageData(GW, GH)
  const raton = { x: -1, y: -1, t: 0 }
  // pupilas hacia el cursor: vector desde la cabeza, más marcado si está cerca
  const miraHacia = () => {
    if (raton.t === 0 || performance.now() - raton.t > 6000) return [0, 0]
    const hx = pos.x + (CW / 2) * pos.s, hy = pos.y + 88 * pos.s, dx = raton.x - hx, dy = raton.y - hy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 90)
    return [(dx / d) * k, (dy / d) * k]
  }
  // el dibujo (vector grande + cuantizar a píxeles) es lo más caro: basta con ~30 cuadros por segundo; la posición sí se mueve en cada cuadro
  let ultimaPinta = 0
  const pinta = (pose, extra) => {
    const t = performance.now(); if (t - ultimaPinta < 30) return; ultimaPinta = t
    if (pose.cajaSola) caja(gg, t, pose.cajaSola)
    else if (pose.bola) { dibujaBola(gg, pose.ang, pose.ax, pose.ay); if (pose.vel) velocidad(gg, t, pose.vel, pose.vx, pose.vy) }
    else dibuja(gg, { mira: miraHacia(), ...pose, sombra: 0 })
    if (pose.cajaBase) caja(gg, t, { ...pose.cajaBase, limpia: false })
    if (extra === 'notas') notas(gg, performance.now()); else if (extra === 'zzz') zzz(gg, performance.now()); else if (extra === 'estrellas') estrellas(gg, performance.now())
    cuantiza(grande, salida); cx.putImageData(salida, 0, 0)
    // sombra en el suelo, también por píxeles (elipse que se encoge si salta)
    if (pose.bola || pose.sinSombra || pose.cajaSola) return
    const k = 1 - Math.min(0.5, (pose.alto || 0) / 120); cx.fillStyle = 'rgba(20,14,10,.3)'
    const rx = Math.round(30 / PIX * k), cyy = Math.round((SUELO + 1) / PIX); for (let y = -2; y <= 2; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / 2.6) ** 2))); if (w > 0) cx.fillRect(GW / 2 - w, cyy + y, w * 2, 1) }
  }

  // ---------- posiciones ----------
  const escRincon = () => (innerWidth < 600 || innerHeight < 500 ? 1 : 4 / 3) // en el celular ocupa menos esquina
  let casaX = null // donde el usuario la soltó (null = esquina por defecto)
  const limiteX = (x, s) => lim(x, 0, innerWidth - CW * s)
  const rincon = () => { const s = escRincon(); return { x: limiteX(casaX ?? (innerWidth >= 761 ? 6 : -6), s), y: innerHeight - (CH - 6) * s, s } }
  const enAncla = () => {
    const L = window.__libro3d?.estado() // libro en 3D: se para en la página con el mismo giro, no sobre su rectángulo
    if (!L) { const r = ancla.getBoundingClientRect(); return { x: r.left, y: r.top, s: r.width / CW } }
    let x = L.x, y = L.y; for (let n = ancla; n && n !== L.libro; n = n.offsetParent) { x += n.offsetLeft + (n.offsetParent?.clientLeft || 0); y += n.offsetTop + (n.offsetParent?.clientTop || 0) } // offsetLeft no cuenta el borde (el marco) de la hoja
    return { x, y, s: ancla.offsetWidth / CW, giro: L }
  }
  const meta = (d) => (d === 'ancla' ? enAncla() : rincon())
  let modo = 'rincon', pos = rincon(), vj = null, vistaDock = 'abajo', arrastre = null, caida = null, bola = null, percha = null
  const aplica = () => {
    const g = modo === 'ancla' && pos.giro
    cont.style.transformOrigin = g ? '0 0' : ''
    cont.style.transform = g
      ? g.enHoja(pos.x, pos.y)
      : `translate3d(${Math.round(pos.x)}px,${Math.round(pos.y)}px,0)`
    lienzo.style.width = Math.round(CW * pos.s) + "px"; lienzo.style.height = Math.round(CH * pos.s) + "px"
    cont.classList.toggle('viaja', modo === 'viaje' || !!arrastre || !!caida || !!bola)
    cont.classList.toggle('en-libro', modo === 'ancla')
    acomodaBurbuja()
  }
  // el globo sale a la derecha; si no cabe, a la izquierda; y se corre lo necesario para no salirse por arriba ni por los lados
  const acomodaBurbuja = () => {
    if (!burbuja.classList.contains('ver')) return
    const w = burbuja.offsetWidth, cw = CW * pos.s, M = 6
    const cabeDer = pos.x + cw + w <= innerWidth - M, cabeIzq = pos.x - w >= M
    cont.classList.toggle('burbuja-izq', !cabeDer && (cabeIzq || pos.x + cw / 2 > innerWidth / 2))
    const x = pos.x + burbuja.offsetLeft, y = pos.y + burbuja.offsetTop // posición sin el corrimiento (offset* ignora translate)
    const dx = Math.max(M - x, Math.min(0, innerWidth - M - w - x)), dy = Math.max(0, 96 - y) // 96: debajo del nombre, el reloj y la barra de navegación
    burbuja.style.translate = dx || dy ? `${Math.round(dx)}px ${Math.round(dy)}px` : ''
    // la colita apunta a la cabeza: se desliza por el borde del globo, se voltea según el lado y, si el globo quedó más abajo que la cabeza, sale por arriba
    const caX = pos.x + cw / 2, caY = pos.y + 60 * pos.s, izq = x + dx + burbuja.clientLeft, ancho = burbuja.clientWidth
    const colaW = burbuja.clientLeft * 0.625 // la colita mide 10/16 del borde del marco
    const cx = Math.max(4, Math.min(ancho - colaW - 4, caX - izq - colaW / 2))
    const s = burbuja.style; s.setProperty('--cola-x', Math.round(cx) + 'px')
    s.setProperty('--cola-sx', caX > izq + cx + colaW / 2 ? -1 : 1) // el dibujo apunta hacia abajo a la izquierda
    burbuja.classList.toggle('cola-arriba', y + dy > caY - 10)
  }

  // ---------- comportamiento en la esquina ----------
  // act: quieto | habla | saluda | salta | musica | duerme
  let act = 'quieto', actT = 0, ocupado = false, ultimaActividad = Date.now(), ciclo = 0, cola = 0, ultimaCharla = 0, guiño = 0
  const pon = (a) => { act = a; actT = performance.now() }
  // tras estrellarse o aterrizar no se va volando al marco (p. ej. en Proyectos) hasta terminar lo que sigue: mareo, queja, arreglo
  let quedate = 0
  const reten = (ms) => { quedate = Math.max(quedate, performance.now() + ms) }
  let enCaja = false
  const puedeActuar = () => (modo === 'rincon' || modo === 'ancla') && !arrastre && !caida && !bola && !enCaja
  let fotoVista = false, clics = 0, toques = []
  const oculta = () => burbuja.classList.remove('ver', 'escribe')
  ;(async function parpadeo() { for (;;) { await espera(2400 + Math.random() * 2600); if (act !== 'quieto' || modo !== 'rincon') continue; guiño = Math.random() < 0.25 ? 2 : 1; await espera(guiño === 2 ? 420 : 150); guiño = 0 } })()

  // frases que aparecen de golpe (sin efecto de escritura): igual suenan letra por letra
  const dice = (t, tono = 'normal') => [...t].filter(suena).forEach((_, i) => setTimeout(() => blip(tono), i * 40))
  // globo como en los diálogos del juego: al tocarlo mientras escribe se completa la frase; ya completa (con la flechita ▼), se cierra
  const LEE = 5000 // lo que queda a la vista una frase ya escrita
  let adelanta = null, completa = false, dueno = 0
  const corta = (mio) => { if (dueno === mio) oculta() } // interrumpido: cierra el globo si todavía es suyo
  const pausa = (ms) => new Promise((r) => { const t = setTimeout(fin, ms); function fin() { clearTimeout(t); if (adelanta === fin) adelanta = null; r() } adelanta = fin })
  const flecha = document.createElement('i'); flecha.className = 'sigue'; flecha.setAttribute('aria-hidden', 'true'); burbuja.append(flecha)
  burbuja.addEventListener('click', (e) => { e.stopPropagation(); if (burbuja.classList.contains('escribe')) completa = true; else adelanta?.() })
  async function habla(msg, { saluda = false, ms = 36, como = null } = {}) {
    if (!puedeActuar()) return
    const mio = ++ciclo; dueno = mio; ocupado = true; pon(como || (saluda ? 'saluda' : 'habla')); completa = false
    texto.textContent = ''; burbuja.classList.remove('zzz'); burbuja.classList.add('ver', 'escribe')
    const tono = como === 'enojado' ? 'enojado' : saluda ? 'feliz' : 'normal' // la voz cambia con el ánimo
    for (let i = 0; i < msg.length && mio === ciclo; i++) { texto.textContent = msg.slice(0, i + 1); if (calmo || completa) { texto.textContent = msg; if (calmo) blip(tono); break } if (suena(msg[i])) blip(tono); await espera(ms) }
    burbuja.classList.remove('escribe')
    if (mio !== ciclo) return corta(mio)
    pon('quieto'); await pausa(LEE); if (mio !== ciclo) return corta(mio)
    oculta(); ocupado = false
  }
  async function salta() {
    if (calmo || !puedeActuar()) return
    const mio = ++ciclo; ocupado = true; pon('salta'); await espera(900); if (mio === ciclo) { ocupado = false; pon('quieto') }
  }
  async function musica(ms = 10000) {
    if (!puedeActuar()) return
    const mio = ++ciclo; dueno = mio; ocupado = true; pon('musica'); texto.textContent = '♪ ♫ ♪'; burbuja.classList.remove('zzz', 'escribe'); burbuja.classList.add('ver')
    await pausa(ms); if (mio !== ciclo) return corta(mio)
    oculta(); ocupado = false; pon('quieto')
  }
  async function baila(ms = 4200) {
    if (!puedeActuar()) return
    const mio = ++ciclo; dueno = mio; ocupado = true; pon('baila'); texto.textContent = '¡Pasito tun tun!'; dice(texto.textContent, 'feliz'); burbuja.classList.remove('zzz', 'escribe'); burbuja.classList.add('ver')
    await pausa(Math.min(ms, LEE)); if (mio !== ciclo) return corta(mio)
    oculta(); ocupado = false; pon('quieto')
  }
  async function cosquillas() {
    if (!puedeActuar()) return
    const mio = ++ciclo; dueno = mio; ocupado = true; pon('risa'); texto.textContent = '¡Jajaja! ¡Cosquillas no!'; dice(texto.textContent, 'feliz'); burbuja.classList.remove('zzz', 'escribe'); burbuja.classList.add('ver')
    await pausa(2200); if (mio !== ciclo) return corta(mio)
    oculta(); ocupado = false; pon('quieto')
  }
  // la foto: saca el teléfono, flash y muestra la foto real en una tarjeta con forma de teléfono
  const tarjeta = document.createElement('figure'); tarjeta.className = 'foto-yo'; tarjeta.hidden = true
  tarjeta.innerHTML = '<div class="fy-movil"><img src="/pueblo/yo-real.jpg" width="405" height="900" alt="Foto real de Darlan: gorro rojo, lentes, buzo negro, bolso cruzado y short gris, las mismas prendas que su versión en pixel art." loading="lazy" decoding="async"></div><figcaption><b>Este es mi yo real.</b> ¿Me parezco?</figcaption><button type="button" class="fy-cerrar" aria-label="Cerrar la foto">✕</button>'
  document.body.append(tarjeta)
  const destello = document.createElement('div'); destello.className = 'destello'; document.body.append(destello)
  let tFoto = 0, finFoto = null // finFoto: termina la espera de la foto (al cerrarla con ✕, ORI no se queda posando)
  const cierraFoto = () => { clearTimeout(tFoto); finFoto?.(); finFoto = null; tarjeta.classList.remove('ver'); setTimeout(() => { if (!tarjeta.classList.contains('ver')) tarjeta.hidden = true }, 300) }
  tarjeta.querySelector('.fy-cerrar').addEventListener('click', cierraFoto)
  const colocaFoto = () => {
    const w = innerWidth < 600 ? 150 : 190, h = w * 2.22 + 110, cw = CW * pos.s
    let x = pos.x + cw * 0.78, y = pos.y - 40
    if (x + w > innerWidth - 10) x = pos.x - w + cw * 0.2
    x = lim(x, 8, innerWidth - w - 8); y = lim(y, 70, innerHeight - h - 10)
    tarjeta.style.setProperty('--w', w + 'px'); tarjeta.style.left = Math.round(x) + 'px'; tarjeta.style.top = Math.round(y) + 'px'
    tarjeta.style.setProperty('--ox', Math.round(pos.x + cw / 2 - x) + 'px'); tarjeta.style.setProperty('--oy', Math.round(pos.y + 70 * pos.s - y) + 'px')
  }
  async function foto() {
    if (!puedeActuar()) return
    const mio = ++ciclo; dueno = mio; ocupado = true; fotoVista = true; cierraFoto(); pon('foto')
    texto.textContent = 'Espera… te muestro algo.'; dice(texto.textContent); burbuja.classList.remove('zzz'); burbuja.classList.add('ver')
    await espera(1500); if (mio !== ciclo) return corta(mio)
    if (!calmo) { destello.classList.remove('va'); void destello.offsetWidth; destello.classList.add('va') }
    await espera(250); if (mio !== ciclo) return
    oculta(); colocaFoto(); tarjeta.hidden = false; void tarjeta.offsetWidth; tarjeta.classList.add('ver')
    tFoto = setTimeout(cierraFoto, 10000)
    await new Promise((r) => { finFoto = r }); await espera(200); if (mio !== ciclo) return
    pon('quieto'); ocupado = false; habla(TRAS_FOTO[Math.floor(Math.random() * TRAS_FOTO.length)])
  }
  // ---------- caricias: agitar el cursor encima → salta y le sale un globito (corazón o sonrisa, alternando) ----------
  let globos = null, tipoGlobo = 0, ultCaricia = 0
  hojaFR('speech bubble, emojis, reaction.png').then((h) => {
    const c = (x, y) => recorte(h, x * 16, y * 16, 16, 16, 3).toDataURL()
    globos = [[c(4, 12), c(0, 13), c(4, 13)], [c(0, 7), c(5, 8), c(6, 9), c(1, 9)]]
  }).catch(() => {})
  function globo() {
    if (!globos) return
    const lista = globos[tipoGlobo++ % 2], i = document.createElement('img')
    i.src = lista[Math.floor(Math.random() * lista.length)]; i.className = 'reaccion'; i.alt = ''
    i.style.left = Math.round((CW / 2) * pos.s) + 'px'; i.style.top = Math.round(8 * pos.s) + 'px'
    cont.append(i); i.addEventListener('animationend', () => i.remove())
  }
  async function caricia() {
    if (Date.now() - ultCaricia < 1400 || !puedeActuar() || act === 'foto') return
    ultCaricia = Date.now(); despierta(); ultimaActividad = Date.now()
    globo(); salta()
  }
  let roce = { x: 0, dir: 0, giros: [] }
  lienzo.addEventListener('pointermove', (e) => {
    if (arrastre || e.buttons || e.pointerType === 'touch') return
    const dx = e.clientX - roce.x; roce.x = e.clientX
    if (Math.abs(dx) < 3) return
    const dir = Math.sign(dx), ahora = Date.now()
    if (roce.dir && dir !== roce.dir) roce.giros = [...roce.giros.filter((t) => ahora - t < 1100), ahora]
    roce.dir = dir
    if (roce.giros.length >= 4) { roce.giros = []; caricia() }
  })

  // ---------- se estrelló contra el suelo: aplastado, estrellitas y enojado ----------
  async function estrellado(nivel = 0) {
    if (caido) return arreglaTodo()
    reten(1500 + nivel * 600 + 5000)
    const mio = ++ciclo; ocupado = true; pon('estrellado'); oculta()
    await espera(1500 + nivel * 600); if (mio !== ciclo) return
    const l = nivel >= 2 ? AY_FUERTE : AY
    ocupado = false; habla(l[Math.floor(Math.random() * l.length)], { como: 'enojado' })
  }
  // se queda mareado, se queja, levanta los brazos y todo vuelve a su sitio (la página se arregla aunque lo interrumpan)
  async function arreglaTodo() {
    const mio = ++ciclo; ocupado = true; pon('estrellado'); oculta()
    await espera(3400)
    const m = elige(MIRA); let paso = mio
    if (mio === ciclo) { ocupado = false; habla(m, { como: 'enojado' }); paso = ciclo }
    await espera(m.length * 36 + 1700)
    const libre = paso === ciclo && !arrastre && !bola && !caida
    let mio2 = 0; if (libre) { mio2 = ++ciclo; ocupado = true; pon('arregla'); oculta() }
    await reconstruye()
    reten(5000); if (libre && mio2 === ciclo) { ocupado = false; habla(elige(LISTO), { saluda: true }) }
  }
  async function aterriza() {
    reten(2600); const mio = ++ciclo; ocupado = true; pon('aterriza')
    await espera(600); if (mio !== ciclo) return
    ocupado = false; pon('quieto')
    if (Math.random() < 0.6) habla(WII[Math.floor(Math.random() * WII.length)], { saluda: true })
  }
  function duerme() { if (ocupado || act === 'duerme' || modo !== 'rincon' || arrastre) return; pon('duerme'); oculta() }
  function despierta() { ultimaActividad = Date.now(); if (act === 'duerme') { pon('quieto'); habla('¡Ah! Estaba descansando un momento.') } }

  const elige = (l) => l[Math.floor(Math.random() * l.length)]

  // solo en desarrollo (npm run dev): window.__yo para probar sin arrastrarlo 20 veces; no entra en el build
  if (import.meta.env?.DEV) window.__yo = { habla: (t) => habla(t), casa: (x) => { casaX = x }, sienta: (el, x) => sentarse(el, x), estado: () => ({ act, modo, ocupado, percha: percha?.tipo || null, arrastre: !!arrastre, pos: [Math.round(pos.x), Math.round(pos.y)], bola: !!bola, caida: !!caida, burbuja: burbuja.classList.contains('ver') ? texto.textContent : '' }) }

  // ---------- ventanas de la página: se sienta en el borde de arriba, se cuelga si llega rápido y va montado al hacer scroll ----------
  const SUPERFICIES = 'main .marco, main .cinta'
  function buscaBorde(x, piesAntes, piesAhora) { // la ventana cuyo borde de arriba cruzan los pies al bajar (null si ninguna)
    if (piesAhora <= piesAntes) return null
    for (const el of document.querySelectorAll(SUPERFICIES)) {
      const r = el.getBoundingClientRect()
      if (r.width < 90 || r.top < 60 || r.top > innerHeight - 40 || x < r.left + 14 || x > r.right - 14) continue
      if (piesAntes <= r.top + 2 && piesAhora >= r.top) return el
    }
    return null
  }
  const titulo = (el) => {
    if (el.closest('#inicio')) return 'la portada'
    const t = (el.matches('.cinta') ? el.textContent : el.querySelector('h1,h2,h3')?.textContent || el.closest('section')?.querySelector('.cinta')?.textContent || 'esta ventana').trim().replace(/\s+/g, ' ')
    return t.length > 36 ? t.slice(0, 35) + '…' : t
  }
  const fraseDe = (f, el) => f.replace('{t}', titulo(el))
  // esquina cercana: las manos (y ≈ 100 del lienzo) cruzan el borde de arriba con el cuerpo justo afuera de la ventana
  function buscaEsquina(cx, manoAntes, manoAhora) {
    if (manoAhora <= manoAntes) return null
    const todas = [...document.querySelectorAll(SUPERFICIES)].map((el) => [el, el.getBoundingClientRect()])
    // no se cuelga de una esquina si al lado hay otra ventana donde quedaría el cuerpo (p. ej. tarjetas pegadas en fila)
    const libre = (x, y) => !todas.some(([, q]) => x > q.left && x < q.right && y > q.top - 10 && y < q.bottom)
    for (const [el, r] of todas) {
      if (r.width < 90 || r.top < 60 || r.top > innerHeight - 40 || !(manoAntes <= r.top + 2 && manoAhora >= r.top)) continue
      if (cx > r.left - 52 && cx < r.left + 14 && libre(r.left - 45, r.top + 30)) return { el, lado: 'izq' } // cuelga a la izquierda de la ventana
      if (cx > r.right - 14 && cx < r.right + 52 && libre(r.right + 45, r.top + 30)) return { el, lado: 'der' }
    }
    return null
  }
  const miraLado = (cx) => (cx < innerWidth / 2 ? 'der' : 'izq') // sentado de perfil, mirando hacia el centro de la pantalla
  function sentarse(el, x) {
    percha = { el, dx: x - el.getBoundingClientRect().left, tipo: 'sentado', t0: performance.now(), mira: miraLado(x) }
    ++ciclo; ocupado = false; pon('quieto'); despierta()
    setTimeout(() => { if (percha?.el === el && percha.tipo === 'sentado' && !ocupado) habla(fraseDe(elige(SENTADO), el)) }, 450)
  }
  function colgarse(el, lado) {
    percha = { el, lado, dx: 0, tipo: 'colgado', t0: performance.now(), dura: 3800 + Math.random() * 2400 }
    ++ciclo; ocupado = false; pon('quieto'); despierta(); habla(elige(COLGADO), { ms: 28 })
  }
  function soltarPercha() { percha = null; ++ciclo; ocupado = true; oculta(); caida = { vy: 0, aterrizado: 0, dura: true } } // se cae desde donde está
  // mano que sostiene (brazo a 2.6 rad, estirado ×1.9, cuerpo inclinado 0.1): en el lienzo queda en x ≈ 60 ± 39, y ≈ 81
  const MANO = { x: 39, y: 81 }
  function perchaFrame(ahora, resp = 0) {
    const p = percha, r = p.el.getBoundingClientRect(), s = escRincon(), t = ahora - p.t0
    // la ventana se fue de la pantalla (scroll) o se ocultó: se cae
    if (!(r.width > 0 && r.top > 44 && r.top < innerHeight - 24)) { soltarPercha(); return pinta({ aire: 1, alto: 2, brazoI: 2.4, brazoD: 2.4, ojos: 'asombro', boca: 'o' }) }
    const alterna = Math.floor(ahora / 150) % 2, hablando = act === 'habla'
    // colgado de una esquina con una mano (la del lado de la ventana); la otra mano y las piernas se balancean
    const colgadoEn = () => ({ x: p.lado === 'izq' ? r.left - (CW / 2 + MANO.x) * s + 5 : r.right - (CW / 2 - MANO.x) * s - 5, y: r.top - MANO.y * s + 4, s }) // la mano tapa el borde
    const poseColgado = (u = 0) => {
      const arriba = 2.6, aleja = p.lado === 'izq' ? 0.1 : -0.1, suelto = 0.25 + (calmo ? 0 : Math.sin(ahora / 300) * 0.35)
      return { cuelga: 1, aire: 0.7, alto: 2, sinSombra: 1, brazoD: p.lado === 'izq' ? arriba : suelto, brazoI: p.lado === 'izq' ? suelto : arriba, estiraD: p.lado === 'izq' ? 1.9 : 1, estiraI: p.lado === 'izq' ? 1 : 1.9, agacha: u,
        incl: aleja + (calmo ? 0 : Math.sin(ahora / 420) * 0.05), // cuelga apartado de la ventana y se mece cab: Math.sin(ahora / 500) * 0.06, golpe: calmo ? 0 : Math.max(0, Math.sin(ahora / 210)),
        ojos: u ? 'enojado' : !hablando && Math.floor(ahora / 900) % 4 === 0 ? 'cerrados' : 'asombro', boca: hablando && alterna ? 'abierta' : 'o' }
    }
    if (p.tipo === 'colgado') {
      pos = colgadoEn()
      if (t > p.dura) { if (Math.random() < 0.6) { p.tipo = 'sube'; p.t0 = ahora; oculta() } else soltarPercha() } // trepa o se suelta
      return pinta(poseColgado())
    }
    const sentadoEn = (cx) => ({ x: cx - (CW / 2) * s, y: r.top - (SUELO - 2) * s, s }) // asiento y pies sobre el borde
    if (p.tipo === 'sube') { // trepa por la esquina y se sienta cerca de ella
      const u = ease(lim(t / 600, 0, 1)), cx = p.lado === 'izq' ? r.left + 34 : r.right - 34, a = colgadoEn(), b = sentadoEn(cx)
      pos = { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - Math.sin(Math.PI * u) * 18, s }
      if (u >= 1) { percha = { el: p.el, dx: cx - r.left, tipo: 'sentado', t0: ahora, mira: p.lado === 'izq' ? 'der' : 'izq' }; habla(elige(SUBE), { saluda: true }) }
      return pinta(u < 0.5 ? poseColgado(u * 1.6) : { aire: 1, alto: 2, brazoI: 2.2, brazoD: 2.2, sinSombra: 1, ojos: 'feliz', boca: 'abierta' })
    }
    // sentado de perfil, rodillas arriba, abrazándolas; mueve un pie de vez en cuando
    const cx = lim(r.left + p.dx, r.left + 14, r.right - 14)
    pos = sentadoEn(cx)
    const base = { vista: p.mira, sentado: 1, rodillas: 1, sinSombra: 1, brazoI: 1.3, brazoD: 1.45, patea: calmo ? 0 : ahora / 260, bob: resp * 0.5 }
    if (hablando) return pinta({ ...base, boca: alterna ? 'abierta' : 'ninguna', cab: Math.sin(ahora / 400) * 0.05 })
    if (act === 'saluda') return pinta({ ...base, boca: alterna ? 'abierta' : 'sonrisa', ojos: 'feliz', brazoD: 2.6 + Math.sin(ahora / 110) * 0.4 })
    if (act === 'enojado') return pinta({ ...base, ojos: 'enojado', boca: alterna ? 'abierta' : 'o' })
    if (act === 'duerme') return pinta({ ...base, patea: 0, ojos: 'dormido', boca: 'o', cab: 0.25 + Math.sin(ahora / 1400) * 0.04 }, 'zzz')
    if (act === 'musica') return pinta({ ...base, ojos: 'cerrados', boca: 'sonrisa', cab: calmo ? 0 : Math.sin(ahora / 260) * 0.12, patea: calmo ? 0 : ahora / 130 }, 'notas')
    if (act === 'risa') return pinta({ ...base, ojos: 'feliz', boca: 'abierta', cab: Math.sin(ahora / 70) * 0.08 })
    return pinta({ ...base, ojos: guiño === 1 ? 'cerrados' : guiño === 2 ? 'guiño' : 'abiertos', boca: 'ninguna' })
  }

  // ---------- viajes entre el marco y la esquina ----------
  function viaja(dest) {
    if (act === 'foto') cierraFoto()
    ++ciclo; ocupado = false; pon('quieto'); oculta(); burbuja.classList.remove('zzz'); caida = null; percha = null
    if (calmo) { modo = dest; pos = meta(dest); vj = null; return }
    const to = meta(dest), dist = Math.hypot(to.x - pos.x, to.y - pos.y), vuelo = Math.min(950, Math.max(520, 400 + dist * 0.45))
    vj = { t0: performance.now(), dest, from: { ...pos }, vuelo, arco: Math.min(160, 50 + dist * 0.12) }
    modo = 'viaje'
  }
  // se acomoda en el marco cuando el hueco del personaje está cerca del centro de la pantalla y sale antes de desaparecer por un borde
  const quiere = () => {
    if (window.__libro3d?.cerrado?.()) return false // el libro aún está cerrado (o abriéndose): espera en su rincón
    const r = ancla.getBoundingClientRect(), vh = innerHeight, cy = (r.top + r.bottom) / 2
    const dentro = modo === 'ancla' || (modo === 'viaje' && vj.dest === 'ancla')
    return dentro ? (cy > vh * 0.12 && cy < vh * 0.9) : (cy > vh * 0.3 && cy < vh * 0.7)
  }
  addEventListener('yo-vista', (e) => { vistaDock = e.detail })
  // si el visitante pone la música de fondo, la mascota se pone a escucharla
  addEventListener('musica', (e) => { if (e.detail && puedeActuar() && act !== 'foto') { musica(9000) } })

  // ---------- tocar el fondo (el pueblo): ORI comenta según la hora, el clima y la estación, o habla de pixel art y videojuegos ----------
  const SOBRE_JUEGOS = [
    'Me encanta el pixel art. Todavía estoy aprendiendo con Aseprite, pero cada día me sale un poquito mejor.',
    'Algún día me gustaría desarrollar mis propios videojuegos. Este pueblo es mi primer paso.',
    'Este pueblo lo armé con un pack de pixel art y mucho código. Pronto quiero diseñar mis propios mapas.',
    'En Aseprite empiezo por personajes pequeños: unos pocos píxeles bien puestos dicen mucho.',
    '¿Sabías que puedes caminar por este pueblo? Dale a «Modo jugar» y explora.',
    'Aprender a hacer juegos es como este pueblo: se construye loseta por loseta.',
  ]
  const DEL_MOMENTO = () => {
    const G = window.__granja; if (!G) return []
    const noche = G.esNoche(), lluvia = G.vivo.lluvia > 0.5, invierno = Math.round(G.vivo.est) === 3, h = G.vivo.h
    if (lluvia && invierno) return ['¡Está nevando! En Guayaquil nunca nieva, así que aquí la disfruto.', 'Con esta nevada todos se quedan en casa, calentitos.']
    if (lluvia) return ['Está lloviendo: los vecinos corren a sus casas.', 'Me gusta el sonido de la lluvia mientras programo.']
    if (noche) return ['Ya es de noche: el pueblo duerme. Shh…', 'De noche se encienden los faroles. Es mi hora favorita para programar.', 'Todos se fueron a dormir. Yo también debería… pero una línea más de código.']
    if (h > 0.7) return ['Está atardeciendo. Pronto los vecinos vuelven a casa.', 'Me encantan estos colores del atardecer en pixel art.']
    if (h < 0.33) return ['¡Buenos días! El pueblo recién se está despertando.', 'Temprano los granjeros ya están regando los cultivos.']
    return ['Qué buen día hace en el pueblo. Cada vecino tiene su rutina.', 'Mira la parcela: los cultivos crecen con las estaciones.', invierno ? 'Invierno en el pueblo: hasta los árboles se visten de blanco.' : 'Si te fijas bien, hay ranitas en las hojas del lago.']
  }
  // ---------- ¿se va? si el ratón sale por arriba de la ventana (hacia las pestañas o la X), ORI se despide y recuerda el contacto ----------
  const SE_VA = [
    '¿Ya te vas? No olvides contactarme o conectar conmigo en LinkedIn.',
    '¡Espera! Si te gustó lo que viste, escríbeme por WhatsApp. La cotización es sin compromiso.',
    '¿Tan pronto? Antes de irte, conectemos en LinkedIn. ¡Me encantaría!',
    'Gracias por la visita. Si necesitas una web o un sistema, ya sabes dónde encontrarme.',
    '¡Chao! Si te gustó el pueblo, una estrellita en GitHub me ayudaría muchísimo.',
  ]
  let ultSalida = 0, salidas = 0, dichoSalida = ''
  document.addEventListener('mouseout', (e) => {
    if (e.relatedTarget || e.clientY > 10 || !matchMedia('(pointer: fine)').matches) return // solo ratón y solo por el borde de arriba
    if (document.documentElement.classList.contains('jugando') || arrastre) return
    const ahora = Date.now(); if (ahora - ultSalida < 15000 || salidas >= 5 || !puedeActuar() || act === 'foto') return
    ultSalida = ahora; salidas++
    dichoSalida = elige(SE_VA.filter((f) => f !== dichoSalida)); habla(dichoSalida, { saluda: true })
  })
  // ---------- al llegar al final del portafolio: pide una estrella para el repositorio (una vez por visita) ----------
  const ESTRELLA = 'Si te gusta mi portafolio, ayúdame dándole una estrella a mi repositorio en GitHub. ¡Te lo agradecería un montón!'
  let pidioEstrella = false
  const alFinal = () => scrollY + innerHeight >= document.documentElement.scrollHeight - 60
  const revisaFinal = () => {
    if (pidioEstrella || !alFinal() || ocupado || modo !== 'rincon' || document.documentElement.classList.contains('jugando')) return
    pidioEstrella = true; habla(ESTRELLA, { saluda: true })
  }
  addEventListener('scroll', () => { if (!pidioEstrella) setTimeout(revisaFinal, 1200) }, { passive: true })
  setInterval(() => { if (!pidioEstrella) revisaFinal() }, 2000) // si al llegar abajo estaba hablando, lo dice apenas termine

  // ---------- cursor quieto encima de ORI: al rato pregunta qué pasa ----------
  const MIRADO = ['¿Pasa algo?', '¿Qué miras? ¿Tengo algo en la cara?', 'Ese cursor me hace cosquillas…', 'Si me agarras, puedes lanzarme. ¡Me encanta volar!', '¿Necesitas ayuda con algo?', 'Sigo aquí, eh. No me he ido.', 'Te estoy viendo, ¿eh?']
  let tMirado = 0, ultMirado = 0, dichoMirado = '', yaMirado = false, encima = false // yaMirado: ya habló en esta posada del cursor
  const quietoEncima = () => {
    if (yaMirado || !encima) return
    const ahora = Date.now(); if (ahora - ultMirado < 5000 || ocupado || !puedeActuar() || act === 'foto' || act === 'duerme') { tMirado = setTimeout(quietoEncima, 700); return } // ocupado: lo intenta de nuevo mientras siga encima
    ultMirado = ahora; yaMirado = true; dichoMirado = elige(MIRADO.filter((f) => f !== dichoMirado)); habla(dichoMirado)
  }
  lienzo.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; encima = true; clearTimeout(tMirado); tMirado = setTimeout(quietoEncima, 1800) })
  lienzo.addEventListener('pointerleave', () => { clearTimeout(tMirado); yaMirado = false; encima = false })
  lienzo.addEventListener('pointerdown', () => clearTimeout(tMirado))

  let ultFondo = 0, dichoFondo = ''
  // es fondo si no se tocó nada de la página: textos, tarjetas, botones, menús ni la propia mascota
  const NO_FONDO = 'a,button,input,select,textarea,label,summary,.marco,.yo,.foto-yo,.cab,.botones-fijos,.panel-sonido,.menu-movil,.dialogo,.carrusel,figure,p,h1,h2,h3,li,img,canvas:not(#mundo)'
  addEventListener('click', (e) => {
    if (e.target.closest?.(NO_FONDO) || document.documentElement.classList.contains('jugando')) return
    if (String(getSelection?.() || '').trim()) return // estaba seleccionando texto
    const ahora = Date.now(); if (ahora - ultFondo < 4000 || ocupado || !puedeActuar() || act === 'foto') return
    ultFondo = ahora
    const lista = (Math.random() < 0.5 ? DEL_MOMENTO() : SOBRE_JUEGOS).filter((f) => f !== dichoFondo)
    if (!lista.length) return
    dichoFondo = elige(lista); habla(dichoFondo)
  })

  // ---------- arrastrar con el ratón ----------
  let mov = 0
  lienzo.style.touchAction = 'none'
  lienzo.addEventListener('pointerdown', (e) => {
    if (enCaja) { e.preventDefault(); mov = 99; abreCaja(); return }
    if (modo !== 'rincon' || e.button > 0 || act === 'foto') return
    e.preventDefault(); try { lienzo.setPointerCapture(e.pointerId) } catch {} document.documentElement.classList.add('agarrando'); despierta(); ++ciclo; ocupado = true; oculta(); caida = null
    quedate = 0; bola = null; percha = null; arrastre = { id: e.pointerId, px: e.clientX, py: e.clientY, vx: 0, vy: 0, t: performance.now(), t0: performance.now(), inc: 0, hist: [[e.clientX, e.clientY, performance.now()]], carga: 0, nivel: 0, gx: e.clientX, gy: e.clientY, dir: null, curva: 0, ultGiro: 0, vuelta: 0, ang: 0, sentido: 1, grito: 0 }; mov = 0
  })
  lienzo.addEventListener('pointermove', (e) => {
    if (!arrastre || e.pointerId !== arrastre.id) return
    const ahora = performance.now(), dt = Math.max(1, ahora - arrastre.t)
    arrastre.vx = lerp(arrastre.vx, (e.clientX - arrastre.px) / dt, 0.35); arrastre.vy = lerp(arrastre.vy, (e.clientY - arrastre.py) / dt, 0.35); mov += Math.abs(e.clientX - arrastre.px) + Math.abs(e.clientY - arrastre.py)
    arrastre.px = e.clientX; arrastre.py = e.clientY; arrastre.t = ahora
    arrastre.hist.push([e.clientX, e.clientY, ahora]); while (arrastre.hist.length > 2 && ahora - arrastre.hist[0][2] > 110) arrastre.hist.shift()
    if (!calmo) mideGiro(arrastre, e.clientX, e.clientY, ahora)
  })
  // ---------- girarlo en círculos ----------
  // se mide cuánto gira la dirección del cursor entre tramos: si sigue girando hacia el mismo lado y rápido, son vueltas
  // carga 0..1 (≈1/15 por vuelta); niveles: 1 bajo, 2 medio, 3 máximo
  const NIVELES = [0.08, 0.45, 0.85], POR_VUELTA = 1 / 15
  const nivelDe = (c) => (c >= NIVELES[2] ? 3 : c >= NIVELES[1] ? 2 : c >= NIVELES[0] ? 1 : 0)
  function mideGiro(a, x, y, ahora) {
    const dx = x - a.gx, dy = y - a.gy, largo = Math.hypot(dx, dy); if (largo < 5) return
    const dir = Math.atan2(dy, dx), vel = largo / Math.max(1, ahora - (a.gt || ahora - 16)); a.gx = x; a.gy = y; a.gt = ahora
    if (a.dir !== null) {
      let d = dir - a.dir; d = ((d + Math.PI * 3) % (Math.PI * 2)) - Math.PI // -π..π
      a.curva = lerp(a.curva, d, 0.3)
      if (Math.abs(d) < 1.3 && Math.abs(a.curva) > 0.06 && Math.sign(d) === Math.sign(a.curva) && vel > 0.35) {
        a.carga = Math.min(1, a.carga + (Math.abs(d) / (Math.PI * 2)) * POR_VUELTA * Math.min(1.6, vel / 0.8))
        a.ultGiro = ahora; a.sentido = Math.sign(d); a.vuelta += Math.abs(d)
        if (a.vuelta > Math.PI) { a.vuelta = 0; efecto('giro', Math.max(1, a.nivel)) } // «fiuu» cada media vuelta
      }
    }
    a.dir = dir
  }
  const girando = (a, ahora) => a.carga > 0.03 && (ahora - a.ultGiro < 300 || a.nivel > 0)
  // burbuja especial del nivel máximo: sale en cualquier parte de la pantalla, no en ORI (está girando)
  let gritos = 0
  function grito(txt = GRITOS[Math.floor(Math.random() * GRITOS.length)]) {
    if (gritos >= 3) return
    const el = document.createElement('div'); el.className = 'grito'; el.setAttribute('aria-hidden', 'true'); el.textContent = txt
    el.style.left = Math.round(innerWidth * (0.08 + Math.random() * 0.6)) + 'px'; el.style.top = Math.round(innerHeight * (0.14 + Math.random() * 0.58)) + 'px'
    el.style.setProperty('--rot', (Math.random() * 14 - 7).toFixed(1) + 'deg')
    document.body.append(el); gritos++
    ;[...txt].filter(suena).forEach((_, i) => setTimeout(() => blip('enojado'), i * 35))
    setTimeout(() => { el.classList.add('va'); setTimeout(() => { el.remove(); gritos-- }, 300) }, 1500)
  }
  // ---------- se cae toda la página (nivel máximo) ----------
  // piezas: lo visible de la barra de arriba, los botones fijos y cada sección; lo muy grande cae entero y además suelta sus partes
  let caido = null
  function derrumba() {
    if (caido || calmo) return
    const V = innerWidth * innerHeight, piezas = []
    const visible = (r) => r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
    const suelta = (el, prof, extra) => {
      const r = el.getBoundingClientRect(); if (!visible(r) || getComputedStyle(el).visibility === 'hidden') return
      const caeY = innerHeight - r.top + 40 + Math.random() * 120, dx = (Math.random() * 2 - 1) * 120, rot = (Math.random() * 2 - 1) * (prof ? 70 : 28)
      const fin = { transform: `translate(${dx.toFixed(0)}px,${caeY.toFixed(0)}px) rotate(${rot.toFixed(0)}deg)` }
      const tiembla = { transform: `translate(${(dx * 0.03).toFixed(1)}px,-6px) rotate(${(rot * 0.08).toFixed(1)}deg)`, offset: 0.18 }
      const anim = el.animate([{ transform: 'none' }, tiembla, fin], { duration: 900 + Math.random() * 600, delay: extra + Math.random() * 450, easing: 'cubic-bezier(.6,0,1,.5)', fill: 'forwards' })
      piezas.push({ el, anim, fin })
      if (prof < 2 && r.width * r.height > V * 0.12) for (const h of el.children) suelta(h, prof + 1, extra + 150)
    }
    for (const el of document.querySelectorAll('.cab > *, .botones-fijos > *, main .escena > *, .pie > *')) suelta(el, 0, 250)
    const y = scrollY, fija = () => scrollTo(0, y); addEventListener('scroll', fija)
    caido = { piezas, fija, seguro: setTimeout(() => reconstruye(), 25000) }
    setTimeout(() => efecto('derrumbe'), 300)
  }
  async function reconstruye() {
    if (!caido || caido.va) return; caido.va = true; clearTimeout(caido.seguro)
    efecto('arregla')
    const vuelos = caido.piezas.map(({ el, anim, fin }, i) => {
      const v = el.animate([fin, { transform: 'translateY(-10px) rotate(0deg)', offset: 0.8 }, { transform: 'none' }], { duration: 750, delay: (caido.piezas.length - i) * 18 + Math.random() * 200, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' })
      return v.finished.catch(() => {}).then(() => { anim.cancel(); v.cancel() })
    })
    await Promise.all(vuelos)
    removeEventListener('scroll', caido.fija); caido = null
  }
  // estrellón fuerte: tiembla la página y sale una nube de polvo en el suelo
  // la página (contenido y barra de arriba) se mueve como un solo bloque; se cancela el movimiento anterior para no acumularlos
  let sacudida = []
  const muevePagina = (frames, ms) => { sacudida.forEach((a) => a.cancel()); sacudida = [...document.querySelectorAll('main, .cab')].map((el) => el.animate(frames, { duration: ms, easing: 'linear' })) }
  // nivel máximo: cada rebote empuja la página hacia donde chocó (esquina de abajo a la derecha → se va hacia allá) y vuelve con resorte
  let ultEmpuje = 0
  function empuja(x, y, fuerza = 1) {
    if (calmo) return
    const ahora = performance.now(); if (ahora - ultEmpuje < 70) return; ultEmpuje = ahora
    let dx = (x - innerWidth / 2) / (innerWidth / 2), dy = (y - innerHeight / 2) / (innerHeight / 2)
    const m = Math.hypot(dx, dy) || 1, k = 16 + 14 * Math.min(1, fuerza); dx = (dx / m) * k; dy = (dy / m) * k
    const p = (f, r = 0) => ({ transform: `translate(${(dx * f).toFixed(1)}px,${(dy * f).toFixed(1)}px) rotate(${(r * Math.sign(dx || 1)).toFixed(2)}deg)` })
    muevePagina([p(0), p(1, 0.6), p(-0.45, -0.25), p(0.2, 0.1), p(-0.08), p(0)], 420)
  }
  function impacto(nivel, x, y) {
    if (calmo) return
    if (nivel === 3) { // ¡PUM! temblor exagerado de todo que se va calmando
      const f = []; for (let i = 0; i <= 16; i++) { const d = Math.pow(1 - i / 16, 1.6) * 30, sx = i % 2 ? 1 : -1; f.push({ transform: `translate(${(sx * d * (0.6 + Math.random() * 0.4)).toFixed(1)}px,${((i % 4 < 2 ? 1 : -1) * d * 0.8).toFixed(1)}px) rotate(${(sx * d * 0.05).toFixed(2)}deg)` }) }
      f[0] = { transform: 'translate(0,34px)' }; f[f.length - 1] = { transform: 'none' }; muevePagina(f, 1100); derrumba()
    } else { const k = nivel * 3; muevePagina([{ transform: 'none' }, { transform: `translate(${k}px,${-k}px)` }, { transform: `translate(${-k}px,${k * 0.6}px)` }, { transform: `translate(${k * 0.5}px,0)` }, { transform: 'none' }], 260 + nivel * 90) }
    const p = document.createElement('div'); p.className = 'polvo n' + nivel; p.style.left = Math.round(x) + 'px'; p.style.top = Math.round(y) + 'px'
    document.body.append(p); setTimeout(() => p.remove(), 700)
  }
  const suelta = (e) => {
    if (!arrastre || e.pointerId !== arrastre.id) return
    document.documentElement.classList.remove('agarrando')
    // velocidad real de los últimos ~100 ms (si se detuvo antes de soltar, no hay lanzamiento)
    const h = arrastre.hist, a0 = h[0], a1 = h[h.length - 1], dtl = Math.max(8, a1[2] - a0[2])
    const vx = (a1[0] - a0[0]) / dtl, vy = (a1[1] - a0[1]) / dtl, quieta = performance.now() - arrastre.t > 90
    const g = arrastre, n = calmo ? 0 : g.nivel, angG = g.ang
    casaX = limiteX(pos.x, pos.s); arrastre = null; cont.classList.remove('giro-1', 'giro-2', 'giro-3')
    const v = Math.hypot(vx, vy), lanzado = (!quieta && v > 0.7 && !calmo) || n > 0
    if (lanzado) { // ¡lanzado! se hace bola y rebota por la pantalla
      const r = 29 * pos.s
      // con giro: sale en la dirección en que iba el cursor (o la tangente de la vuelta) y mucho más rápido
      let ux = vx, uy = vy
      if (n && (quieta || v < 0.3)) { ux = Math.cos(g.dir ?? -Math.PI / 2); uy = Math.sin(g.dir ?? -Math.PI / 2) }
      const m = Math.hypot(ux, uy) || 1, rap = n === 3 ? 4.8 : n === 2 ? 3.4 : n === 1 ? Math.max(1.8, v * 1.35) : v
      const bvx = n ? (ux / m) * rap : vx, bvy = n ? (uy / m) * rap : vy, top = n ? 6 : 4
      bola = { x: pos.x + (CW / 2) * pos.s, y: pos.y + (SUELO - 31) * pos.s, vx: lim(bvx, -top, top), vy: lim(bvy, -top, top), r, ang: angG, ax: 1, ay: 1, v0: n ? rap : v, golpes: 0,
        nivel: n, vida: n === 3 ? 6000 : n === 2 ? 3500 : 0, giro: n ? g.sentido * (0.012 + n * 0.01) : 0 }
      pon('bola'); oculta()
      if (n) { efecto('lanzaFuerte', n); if (n === 3) grito('¡AAAAAAH!') } else efecto('lanza', v / 3)
      return
    }
    if (pos.y < rincon().y - 2) caida = { vy: 0, aterrizado: 0 }; else { ocupado = false; pon('quieto') }
  }
  lienzo.addEventListener('pointerup', suelta); lienzo.addEventListener('pointercancel', suelta)
  // si el arrastre se corta sin «soltar» (Win+Shift+S, Alt+Tab, cambiar de pestaña…), lo suelta igual y cae suave, sin lanzarlo
  const sueltaYa = () => { if (arrastre) { arrastre.t = 0; arrastre.nivel = 0; suelta({ pointerId: arrastre.id }) } }
  lienzo.addEventListener('lostpointercapture', (e) => { if (arrastre && e.pointerId === arrastre.id) sueltaYa() })
  addEventListener('blur', sueltaYa); document.addEventListener('visibilitychange', () => { if (document.hidden) sueltaYa() })

  // pose según la acción en curso (en el libro y en la esquina)
  function poseAccion(ahora, resp) {
    if (enCaja) { // se sacude a ratos, como si algo empujara desde dentro
      const f = ahora % 1500, k = calmo ? 0 : f < 480 ? 1 : 0
      return pinta({ cajaSola: { sacude: k * Math.sin(ahora / 32) * 0.07, salto: k * Math.abs(Math.sin(f / 480 * Math.PI * 2)) * 4 } })
    }
    if (act === 'abreCaja') { const u = lim((ahora - actT) / 380, 0, 1); return pinta({ cajaSola: { sacude: Math.sin(ahora / 22) * 0.1 * (1 - u), tapa: u } }) }
    if (act === 'saleCaja') {
      const t = ahora - actT, p = lim(t / 650, 0, 1), base = { soloBase: true, alfa: 1 - lim(t / 900, 0, 1) }
      if (t < 650) return pinta({ alto: Math.sin(Math.PI * p) * 46, aire: 1, brazoI: 2.6, brazoD: 2.6, ojos: 'feliz', boca: 'abierta', cajaBase: base })
      return pinta({ agacha: Math.max(0, 0.9 - (t - 650) / 200), ojos: 'feliz', boca: 'sonrisa', cajaBase: base })
    }
    const t = ahora - actT, ojo = guiño === 1 ? 'cerrados' : guiño === 2 ? 'guiño' : 'abiertos'
    if (act === 'habla') return pinta({ bob: resp, boca: Math.floor(ahora / 150) % 2 ? 'abierta' : 'ninguna', cab: Math.sin(ahora / 400) * 0.05 })
    if (act === 'saluda') return pinta({ bob: resp, boca: Math.floor(ahora / 150) % 2 ? 'abierta' : 'sonrisa', ojos: 'feliz', brazoD: 2.5 + Math.sin(ahora / 110) * 0.45, cab: 0.06 })
    if (act === 'salta') {
      let o
      if (t < 140) o = { agacha: t / 140, ojos: 'feliz' }
      else if (t < 690) { const p = (t - 140) / 550; o = { alto: Math.sin(Math.PI * p) * 36, aire: 1, brazoI: 2.5, brazoD: 2.5, ojos: 'feliz', boca: 'abierta' } }
      else o = { agacha: Math.max(0, 0.9 - (t - 690) / 160), ojos: 'feliz', boca: 'sonrisa' }
      return pinta(o)
    }
    if (act === 'musica') { // con los audífonos: ojos cerrados, cabeza al ritmo y golpecito con el pie
      const b = Math.sin(ahora / 260)
      return pinta({ bob: resp, ojos: Math.floor(ahora / 3000) % 3 === 2 ? 'feliz' : 'cerrados', boca: 'sonrisa', cab: calmo ? 0 : b * 0.12, golpe: calmo ? 0 : Math.max(0, Math.sin(ahora / 130)), brazoI: calmo ? 0 : 0.18 + b * 0.18, brazoD: calmo ? 0 : 0.18 - b * 0.18 }, 'notas')
    }
    if (act === 'baila') {
      const b = Math.sin(ahora / 170)
      return pinta({ alto: calmo ? 0 : Math.abs(b) * 7, aire: Math.abs(b) * 0.4, brazoI: 0.3 + Math.max(0, b) * 2.4, brazoD: 0.3 + Math.max(0, -b) * 2.4, ojos: 'feliz', boca: 'abierta', cab: b * 0.1, incl: calmo ? 0 : b * 0.08 }, 'notas')
    }
    if (act === 'risa') return pinta({ bob: resp, ojos: 'feliz', boca: 'abierta', incl: calmo ? 0 : Math.sin(ahora / 45) * 0.06, cab: Math.sin(ahora / 70) * 0.08, brazoI: 0.6, brazoD: 0.6 })
    if (act === 'foto') { // sube el teléfono al pecho (como en la foto real), lo sostiene y lo baja contento
      const sube = ease(lim(t / 450, 0, 1)), baja = ease(lim((t - 1750) / 350, 0, 1))
      if (t < 1750) return pinta({ bob: resp * 0.5, objeto: 'movil', brazoD: -1.69 * sube, ojos: t > 1100 && t < 1350 ? 'cerrados' : 'abiertos', boca: 'sonrisa' })
      return pinta({ bob: resp, objeto: baja < 1 ? 'movil' : null, brazoD: -1.69 * (1 - baja) + (baja >= 1 ? 1.2 + Math.sin(ahora / 300) * 0.15 : 0), ojos: 'feliz', boca: 'sonrisa', cab: 0.05 })
    }
    if (act === 'estrellado') { // aplastado contra el suelo, luego sentado y mareado
      if (t < 380) return pinta({ agacha: 2.6 - (t / 380) * 0.8, ojos: 'mareado', boca: 'o', brazoI: 1.2, brazoD: 1.2 }, 'estrellas')
      const u = ease(lim((t - 380) / 300, 0, 1))
      return pinta({ sentado: u, ojos: 'mareado', boca: 'o', cab: Math.sin(ahora / 200) * 0.12, incl: Math.sin(ahora / 260) * 0.05 }, 'estrellas')
    }
    if (act === 'enojado') return pinta({ bob: resp, ojos: 'enojado', boca: Math.floor(ahora / 150) % 2 ? 'abierta' : 'o', brazoI: -0.45, brazoD: -0.45, cab: Math.sin(ahora / 90) * 0.04 }, 'estrellas')
    if (act === 'arregla') { const b = Math.sin(ahora / 110); return pinta({ bob: resp, ojos: 'feliz', boca: 'sonrisa', brazoI: 2.6 + b * 0.35, brazoD: 2.6 - b * 0.35, cab: b * 0.05, alto: Math.abs(b) * 3 }, 'estrellas') }
    if (act === 'aterriza') { const u = lim(t / 600, 0, 1); return pinta({ agacha: (1 - u) * 1.1, ojos: 'feliz', boca: 'sonrisa', brazoI: 2.2 * (1 - u), brazoD: 2.2 * (1 - u) }) }
    if (act === 'duerme') { const u = lim(t / 700, 0, 1), hondo = lim((t - 9000) / 6000, 0, 1); return pinta({ sentado: ease(u), ojos: 'dormido', boca: 'o', bob: resp * 0.6, cab: 0.1 + hondo * 0.22 + Math.sin(ahora / 1400) * 0.04 }, 'zzz') }
    return pinta({ bob: resp, ojos: ojo, boca: 'ninguna' })
  }

  // ---------- bucle de animación ----------
  let anterior = performance.now()
  const frame = (ahora) => {
    const dtf = Math.min(50, ahora - anterior); anterior = ahora
    if (!arrastre && !bola && !percha && !caido && !enCaja && ahora >= quedate) {
      const q = quiere()
      if (modo === 'rincon' && q) viaja('ancla')
      else if (modo === 'ancla' && !q) viaja('rincon')
      else if (modo === 'viaje' && vj && (vj.dest === 'ancla') !== q) viaja(q ? 'ancla' : 'rincon')
    }
    const resp = calmo ? 0 : Math.sin(ahora / 640)

    if (modo === 'ancla') {
      pos = enAncla()
      if (act !== 'quieto' && act !== 'duerme') poseAccion(ahora, resp) // de frente mientras hace algo
      else pinta({ vista: vistaDock, anda: calmo ? 0 : 1, fase: ahora / 125, bob: 0 })
    } else if (modo === 'rincon') {
      if (arrastre && arrastre.carga > 0.01) { // se recalcula el nivel: si deja de girar, la carga baja poco a poco
        const a = arrastre
        if (ahora - a.ultGiro > 250) a.carga = Math.max(0, a.carga - dtf * 0.00015)
        const n = nivelDe(a.carga)
        if (n > a.nivel) { efecto('nivel', n); if (n === 3) { grito(); a.grito = ahora } }
        a.nivel = n; for (let k = 1; k <= 3; k++) cont.classList.toggle('giro-' + k, n === k)
        if (n === 3 && ahora - a.grito > 1700 + Math.random() * 600) { grito(); a.grito = ahora }
      }
      if (arrastre && girando(arrastre, ahora)) { // girándolo: es una bola que da vueltas, con el efecto de velocidad de su nivel
        const a = arrastre, s = pos.s
        a.ang += a.sentido * (0.008 + a.carga * 0.035) * dtf
        pos = { x: lim(a.px - (CW / 2) * s, -(CW / 2 - 29) * s, innerWidth - (CW / 2 + 29) * s), y: lim(a.py - (SUELO - 31) * s, -(SUELO - 60) * s, innerHeight - (CH - 6) * s), s }
        pinta({ bola: 1, ang: a.ang, ax: 1, ay: 1, vel: a.nivel })
      } else if (arrastre) {
        arrastre.vx *= 0.94
        pos = { x: limiteX(arrastre.px - CW * pos.s / 2, pos.s), y: lim(arrastre.py - 26 * pos.s, -20, innerHeight - (CH - 6) * pos.s), s: pos.s }
        const movido = Math.abs(arrastre.vx) > 0.2
        pinta({ cuelga: 1, brazoI: 2.7 + Math.sin(ahora / 120) * 0.12, brazoD: 2.7 - Math.sin(ahora / 120) * 0.12, aire: 0.5, alto: 2, incl: lim(arrastre.vx * 0.32, -0.5, 0.5) + Math.sin(ahora / 260) * 0.04,
          ojos: movido ? 'feliz' : 'asombro', boca: movido ? 'abierta' : 'o', cab: lim(arrastre.vx * 0.1, -0.2, 0.2) })
      } else if (bola) {
        const b = bola, s = pos.s, suelo = rincon().y + (SUELO - 31) * s, dt = dtf
        // nivel medio o máximo: mientras le dura la «vida» rebota casi sin perder fuerza y no se agarra de nada
        const loco = b.vida > 0, rest = loco ? (b.nivel === 3 ? 0.97 : 0.93) : 0.72, aplasta = b.nivel === 3 ? 0.62 : b.nivel === 2 ? 0.7 : 0.75
        const rebota = (f) => { if (b.nivel >= 2) efecto('reboteFuerte', b.nivel); else efecto('rebote', f); if (b.nivel === 3 && loco) empuja(b.x, b.y, f) }
        if (loco) b.vida -= dt
        b.vy += 0.0026 * dt; b.x += b.vx * dt; b.y += b.vy * dt
        b.ax += (1 - b.ax) * Math.min(1, dt / 70); b.ay += (1 - b.ay) * Math.min(1, dt / 70)
        if (b.x < b.r) { b.x = b.r; if (Math.abs(b.vx) > 0.12) rebota(Math.hypot(b.vx, b.vy) / 2.5); b.vx = Math.abs(b.vx) * rest; b.ax = aplasta; b.ay = 2 - aplasta; b.giro = -b.giro }
        if (b.x > innerWidth - b.r) { b.x = innerWidth - b.r; if (Math.abs(b.vx) > 0.12) rebota(Math.hypot(b.vx, b.vy) / 2.5); b.vx = -Math.abs(b.vx) * rest; b.ax = aplasta; b.ay = 2 - aplasta; b.giro = -b.giro }
        if (b.y < b.r + 4) { b.y = b.r + 4; if (Math.abs(b.vy) > 0.12) rebota(Math.hypot(b.vx, b.vy) / 2.5); b.vy = Math.abs(b.vy) * (loco ? rest : 0.6) }
        let fin = null, borde = null, esq = null
        const mano = b.y - (SUELO - 31 - MANO.y) * s // altura de las manos si estuviera colgando
        const agarra = !(b.nivel >= 2) // en nivel medio o máximo ni se sienta ni se cuelga: solo rebota
        if (agarra && b.vy > 0 && (borde = buscaBorde(b.x, b.y + b.r - b.vy * dt, b.y + b.r))) fin = 'percha' // cae sobre una ventana: se sienta
        else if (agarra && b.vy > 0 && (esq = buscaEsquina(b.x, mano - b.vy * dt, mano))) fin = 'esquina' // pasa junto a una esquina: se agarra
        else if (b.y >= suelo) {
          b.y = suelo
          const golpe = b.vy
          if (loco) { // sigue rebotando por toda la pantalla: sube con fuerza y, si va muy derecho, se le da impulso de lado
            rebota(golpe / 1.6); b.vy = -Math.max(golpe * rest, b.nivel === 3 ? 1.9 : 1.5); b.ax = 2 - aplasta; b.ay = aplasta; b.golpes++
            if (Math.abs(b.vx) < 0.7) b.vx = (b.vx >= 0 ? 1 : -1) * (0.8 + Math.random() * (b.nivel === 3 ? 1.4 : 0.8))
          }
          else if (b.nivel >= 2 && golpe > 0.4) fin = 'estrellado' // se le acabó el impulso: el siguiente golpe contra el suelo es el estrellón
          else if (b.golpes === 0 && (golpe > 1.6 || b.v0 > 2.4)) fin = 'estrellado' // primer golpe muy fuerte
          else if (golpe > 0.22) { rebota(golpe / 1.6); b.vy = -golpe * 0.52; b.vx *= 0.8; b.ax = 1.25; b.ay = 0.72; b.golpes++ }
          else { b.vy = 0; b.vx *= Math.max(0, 1 - 0.004 * dt); if (Math.abs(b.vx) < 0.06) fin = 'aterriza' }
        }
        b.ang += (b.vx >= 0 ? 1 : -1) * Math.max(Math.abs(b.vx), Math.hypot(b.vx, b.vy) * 0.6) * dt / b.r + b.giro * dt; b.giro *= Math.max(0, 1 - dt * 0.0006)
        pos = { x: b.x - (CW / 2) * s, y: b.y - (SUELO - 31) * s, s }
        if (fin === 'percha' || fin === 'esquina') { efecto('agarra'); bola = null; if (fin === 'percha') sentarse(borde, b.x); else colgarse(esq.el, esq.lado); perchaFrame(ahora, resp) }
        else if (fin) { bola = null; casaX = limiteX(pos.x, s); pos = { ...rincon() }; if (fin === 'estrellado') { if (b.nivel) { efecto('golpeFuerte', b.nivel); if (b.nivel >= 2) impacto(b.nivel, b.x, suelo + b.r) } else efecto('golpe'); estrellado(b.nivel) } else { efecto('aterriza', 0.5); aterriza() } poseAccion(ahora, resp) }
        else pinta({ bola: 1, ang: b.ang, ax: b.ax, ay: b.ay, vel: b.vida > 0 ? b.nivel : b.nivel && Math.hypot(b.vx, b.vy) > 1 ? 1 : 0, vx: b.vx, vy: b.vy })
      } else if (percha) {
        perchaFrame(ahora, resp)
      } else if (caida) {
        const suelo = rincon().y
        if (caida.aterrizado) { pos = { ...rincon(), x: limiteX(pos.x, pos.s) }; const u = lim((ahora - caida.aterrizado) / 220, 0, 1); pinta({ agacha: 1 - u * 0.6, ojos: 'feliz', boca: 'sonrisa' }); if (u >= 1) { caida = null; ocupado = false; pon('quieto') } }
        else {
          const s = pos.s, cx = pos.x + (CW / 2) * s, antes = pos.y + SUELO * s
          caida.vy += 0.0022 * dtf; pos.y += caida.vy * dtf
          const borde = buscaBorde(cx, antes, pos.y + SUELO * s), esq = !borde && buscaEsquina(cx, antes - (SUELO - MANO.y) * s, pos.y + MANO.y * s)
          if (borde || esq) { caida = null; if (borde) sentarse(borde, cx); else colgarse(esq.el, esq.lado); perchaFrame(ahora, resp) }
          else {
            pinta({ aire: 1, alto: 2, brazoI: 2.4, brazoD: 2.4, ojos: 'asombro', boca: 'o' })
            if (pos.y >= suelo) { pos.y = suelo; if (caida.dura && caida.vy > 0.9) { caida = null; casaX = limiteX(pos.x, s); efecto('golpe'); estrellado() } else { efecto('aterriza', Math.min(1, caida.vy)); caida.aterrizado = ahora } } // de muy alto (se soltó de una ventana): se estrella
          }
        }
      } else {
        pos = rincon(); poseAccion(ahora, resp)
      }
    } else if (modo === 'viaje') {
      const dt = ahora - vj.t0, A = 120, C = 170, to = meta(vj.dest)
      if (dt < A) { pos = { ...vj.from }; pinta({ agacha: dt / A, ojos: 'feliz' }) }
      else if (dt < A + vj.vuelo) {
        const p = (dt - A) / vj.vuelo, e = ease(p)
        pos = { x: lerp(vj.from.x, to.x, e), y: lerp(vj.from.y, to.y, e) - Math.sin(Math.PI * p) * vj.arco, s: lerp(vj.from.s, to.s, e) }
        pinta({ aire: 1, alto: 2, brazoI: 2.2, brazoD: 2.2, ojos: 'feliz', boca: 'abierta' })
      } else if (dt < A + vj.vuelo + C) { pos = { ...to }; pinta({ agacha: 0.8 - ((dt - A - vj.vuelo) / C) * 0.5, ojos: 'feliz', boca: 'sonrisa' }) }
      else { modo = vj.dest; vj = null; pos = meta(modo); pon('quieto') }
    }
    aplica(); cont.style.visibility = 'visible'
    requestAnimationFrame(frame)
  }

  // ---------- comentarios por sección ----------
  const sec = [...document.querySelectorAll('main section[id]')], vistas = new Set()
  let actual = '', tipDicho = false
  // lo que ORI sabe del proyecto elegido (solo mientras la sección Proyectos está a la vista)
  const delProyecto = () => (actual === 'proyectos' && POR_PROYECTO[window.__proyectoActual?.()]) || []
  const vuelta = {}
  const siguienteDe = (id) => { const l = POR_PROYECTO[id]; if (!l) return ''; const i = vuelta[id] = ((vuelta[id] ?? -1) + 1) % l.length; return l[i] }
  addEventListener('proyecto:elegido', (e) => { const t = siguienteDe(e.detail.id); if (t && puedeActuar()) { ultimaCharla = Date.now(); despierta(); habla(t) } })
  const mira = () => {
    const mid = innerHeight * 0.45; let id = ''
    for (const s of sec) { const r = s.getBoundingClientRect(); if (r.top < mid && r.bottom > mid) id = s.id }
    if (id && id !== actual) { actual = id; if (!vistas.has(id) && DICHOS[id] && Date.now() - ultimaCharla > 5000 && !ocupado && modo === 'rincon') { vistas.add(id); ultimaCharla = Date.now(); habla(DICHOS[id][0]) } }
  }
  let pend = false
  addEventListener('scroll', () => { despierta(); if (!pend) { pend = true; setTimeout(() => { pend = false; mira() }, 350) } }, { passive: true })
  addEventListener('pointermove', (e) => { raton.x = e.clientX; raton.y = e.clientY; raton.t = performance.now(); if (act === 'duerme') despierta(); ultimaActividad = Date.now() }, { passive: true })
  lienzo.addEventListener('click', async () => {
    if (!(modo === 'rincon' || modo === 'ancla') || mov > 6) { mov = 0; return }
    if (act === 'foto') return // deja terminar la foto
    despierta()
    // tres clics seguidos = cosquillas
    const ahora = Date.now(); toques = [...toques.filter((x) => ahora - x < 1300), ahora]
    if (toques.length >= 3) { toques = []; cosquillas(); return }
    if (percha) { if (percha.tipo === 'sentado') habla(fraseDe(elige([...CLIC_SENTADO, ...SENTADO]), percha.el)); return } // en una ventana solo conversa
    clics++
    const enLibro = modo === 'ancla', propias = enLibro ? DICHOS.tecnologias : [...(DICHOS[actual] ?? []).slice(1), ...delProyecto(), ...AL_AZAR, ...(letraPixel() ? [TIP_LETRA] : [])]
    const m = propias[Math.floor(Math.random() * propias.length)]
    if (clics === 2 && !fotoVista) { foto(); return } // la segunda vez siempre enseña la foto
    const r = Math.random()
    if (r < 0.2) foto()
    else if (r < 0.34) musica()
    else if (r < 0.5) baila()
    else { salta(); await espera(800); habla(m) }
  })
  setInterval(() => {
    if (modo !== 'rincon' || arrastre || caida || bola) return
    const quieto = Date.now() - ultimaActividad
    if (!ocupado && act !== 'duerme' && quieto > 60000) duerme()
    else if (!ocupado && act !== 'duerme' && quieto > 14000 && Date.now() - ultimaCharla > 20000) { ultimaCharla = Date.now(); if (cola++ % 2 === 0) musica(22000); else if (letraPixel() && !tipDicho) { tipDicho = true; habla(TIP_LETRA) } else if (delProyecto().length) habla(siguienteDe(window.__proyectoActual?.())); else habla(AL_AZAR[Math.floor(cola / 2) % AL_AZAR.length]) }
  }, 4000)

  // ---------- arranque ----------
  if (quiere()) { modo = 'ancla'; pos = enAncla() }
  cont.hidden = false; requestAnimationFrame(frame)
  // el navegador no deja sonar nada antes del primer clic, toque o tecla (en cualquier parte de la página):
  // mientras tanto ORI da saltitos con una flecha encima para que lo toquen, y saluda con voz justo después de ese gesto
  // ORI arranca dentro de una caja en la esquina, con una flecha encima, gritando que lo saquen. Al hacerle clic sale de un salto y da las gracias.
  // (si el visitante hace clic en otra parte, sus gritos ya suenan; si igual no abre, a los 25 s sale solo)
  const toca = document.createElement('i'); toca.className = 'toca'; toca.setAttribute('aria-hidden', 'true'); cont.append(toca)
  let gritaT = 0, solo = 0, ultimoDicho = ''
  const vivos = new Set()
  const jugando = () => document.documentElement.classList.contains('jugando')
  // en «Modo jugar» ORI no se ve: la caja se queda callada (sin burbujas ni voz) hasta volver al portafolio
  new MutationObserver(() => { if (jugando()) for (const el of vivos) { el.remove(); vivos.delete(el) } }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  function gritaCaja() {
    if (!enCaja || modo !== 'rincon' || document.hidden || jugando()) return
    let txt; do txt = elige(DESDE_CAJA); while (txt === ultimoDicho); ultimoDicho = txt
    const el = document.createElement('div'); el.className = 'grito-caja'; el.setAttribute('aria-hidden', 'true')
    const sp = document.createElement('span'); sp.textContent = txt; el.append(sp)
    el.style.setProperty('--rot', (Math.random() * 14 - 7).toFixed(1) + 'deg'); document.body.append(el); vivos.add(el)
    const s = pos.s, w = el.offsetWidth, h = el.offsetHeight
    el.style.left = Math.round(lim(pos.x + CW * s * (0.55 + Math.random() * 0.25), 4, innerWidth - w - 4)) + 'px'
    el.style.top = Math.round(lim(pos.y + CH * s * 0.42 - h - Math.random() * 50, 4, innerHeight - h - 4)) + 'px'
    if (audio()) [...txt].filter(suena).forEach((_, i) => setTimeout(() => blip('normal'), i * 45))
    setTimeout(() => { el.classList.add('va'); setTimeout(() => { el.remove(); vivos.delete(el) }, 260) }, 1700)
  }
  async function abreCaja(sinAyuda = false) {
    if (!enCaja) return
    enCaja = false; clearTimeout(gritaT); clearTimeout(solo); cont.classList.remove('llama', 'en-caja'); for (const el of vivos) el.classList.add('va')
    ++ciclo; ocupado = true; pon('abreCaja'); oculta()
    const conSonido = (fn, n = 0) => { if (audio()) fn(); else if (n < 12) setTimeout(() => conSonido(fn, n + 1), 40) } // el audio se activa con este mismo clic, unos ms después
    conSonido(() => efecto('abre'))
    await espera(380); pon('saleCaja'); await espera(900)
    ocupado = false; pon('quieto'); ultimaCharla = Date.now(); vistas.add('inicio') // el saludo de la caja reemplaza al de la sección Inicio
    await habla(elige(sinAyuda ? SALI_SOLO : GRACIAS), { saluda: true })
    if (!sinAyuda && puedeActuar() && !ocupado) habla(SALUDO, { saluda: true })
  }
  // otras partes de la página pueden pedirle que diga algo (p. ej. el creador de vecinos al guardar)
  addEventListener('ori:di', (e) => habla(e.detail.texto, { saluda: !!e.detail.feliz }))
  if (modo === 'rincon') {
    enCaja = true; ocupado = true; cont.classList.add('llama', 'en-caja')
    let n = 0
    const ciclo2 = () => { gritaCaja(); n++; gritaT = setTimeout(ciclo2, n < 14 ? 2300 : 5000) }
    gritaT = setTimeout(ciclo2, 900)
    const saleSolo = () => { if (!enCaja) return; if (jugando()) { solo = setTimeout(saleSolo, 3000); return } abreCaja(true) } // jugando: espera a que vuelva
    addEventListener('audio-listo', () => { if (enCaja) solo = setTimeout(saleSolo, 25000) }, { once: true })
  }
}
if (!window.__sinMascota) iniciar().catch((e) => console.warn('Mascota no disponible', e))
