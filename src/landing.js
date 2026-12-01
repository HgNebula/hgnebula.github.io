// Fondo de estrellas y tecnologias orbitando. Los logos vienen de "simple-icons" (licencia CC0); solo se incluyen los usados.
import {
  siReact, siTypescript, siJavascript, siSpringboot, siOpenjdk, siPhp, siMysql,
  siAndroid, siExpo, siTailwindcss, siGit, siSqlite, siDotnet, siAngular, siDocker, siGithubactions,
} from 'simple-icons'

// Del anillo interior al exterior. [icono, nombre]
const anillos = [
  [[siReact, 'React'], [siTypescript, 'TypeScript'], [siJavascript, 'JavaScript'], [siAngular, 'Angular']],
  [[siSpringboot, 'Spring Boot'], [siOpenjdk, 'Java'], [siDotnet, '.NET'], [siPhp, 'PHP'], [siMysql, 'MySQL']],
  [[siAndroid, 'Android'], [siExpo, 'Expo'], [siTailwindcss, 'Tailwind CSS'], [siGit, 'Git'], [siSqlite, 'SQLite'], [siDocker, 'Docker'], [siGithubactions, 'GitHub Actions']],
]

const orbita = document.querySelector('.orbita')
if (orbita) {
  const NS = 'http://www.w3.org/2000/svg'
  anillos.forEach((lista, i) => {
    const anillo = document.createElement('div')
    anillo.className = `anillo a${i + 1}`
    lista.forEach(([icono, nombre], j) => {
      const ang = (360 / lista.length) * j + i * 24
      const pos = document.createElement('span')
      pos.className = 'pos'
      pos.style.setProperty('--ang', `${ang}deg`)
      const ficha = document.createElement('span')
      ficha.className = 'ficha'
      ficha.title = nombre
      ficha.style.setProperty('--marca', `#${icono.hex === '000000' || icono.hex === '1C2024' || icono.hex === '181717' || icono.hex === '0F0F11' ? 'b9c7ff' : icono.hex}`)
      const svg = document.createElementNS(NS, 'svg')
      svg.setAttribute('viewBox', '0 0 24 24')
      svg.setAttribute('aria-hidden', 'true')
      const path = document.createElementNS(NS, 'path')
      path.setAttribute('d', icono.path)
      svg.appendChild(path)
      ficha.appendChild(svg)
      pos.appendChild(ficha)
      anillo.appendChild(pos)
    })
    orbita.appendChild(anillo)
  })
}

// Estrellas: una capa fija y otra que titila, hechas con sombras de un punto (sin canvas, sin imagenes).
function capa(clase, cantidad) {
  const sombras = []
  for (let n = 0; n < cantidad; n++) {
    const x = (Math.random() * 100).toFixed(1)
    const y = (Math.random() * 100).toFixed(1)
    const t = Math.random() < 0.12 ? 1 : 0
    const o = (0.35 + Math.random() * 0.6).toFixed(2)
    sombras.push(`${x}vw ${y}vh 0 ${t}px rgba(255,255,255,${o})`)
  }
  const el = document.createElement('div')
  el.className = clase
  el.setAttribute('aria-hidden', 'true')
  el.style.boxShadow = sombras.join(',')
  document.querySelector('.cielo')?.appendChild(el)
}
capa('estrellas e1', 110)
capa('estrellas e2', 45)
