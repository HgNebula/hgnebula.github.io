// Compila la demo en vivo de MintakaRQ (frontend React en modo "demo": la API PHP real corre en el navegador con PHP 8.3
// compilado a WebAssembly y una base SQLite) y la copia a public/demos/mintakarq/, desde donde GitHub Pages la publica.
//
// Uso:  npm run demo:mintakarq
// Por defecto busca el repositorio en ../mintaka-rq-portafolio; otra ruta: MINTAKA_FRONTEND=<ruta a la carpeta frontend>.
// Detalles y conceptos: docs/DEMOS-EN-VIVO.md
import { execSync } from 'node:child_process'
import { cpSync, existsSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

const frontend = resolve(process.env.MINTAKA_FRONTEND ?? '../mintaka-rq-portafolio/frontend')
const salida = resolve(frontend, 'dist-demo')
const destino = resolve('public/demos/mintakarq')

if (!existsSync(resolve(frontend, 'src/demo/php-worker.ts'))) {
  console.error(`No encontré el frontend de MintakaRQ (con la demo) en ${frontend}. Define MINTAKA_FRONTEND.`)
  process.exit(1)
}
console.log(`Compilando la demo en ${frontend}…`)
execSync('npm run build:demo', { cwd: frontend, stdio: 'inherit' })
rmSync(destino, { recursive: true, force: true })
cpSync(salida, destino, { recursive: true })
console.log(`Demo copiada a ${destino}`)
