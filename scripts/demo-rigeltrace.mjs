// Compila la demo en vivo de RigelTrace y la copia a public/demos/rigeltrace/, desde donde GitHub Pages la publica.
// Es el panel PHP REAL de RigelTrace (web/) y su receptor de errores (api/), ejecutados en el navegador con PHP 8.3
// compilado a WebAssembly y una base SQLite, más un «teléfono de prueba» que envía reportes como la librería Android.
// El módulo de la demo vive en RigelTrace/demo/ (repositorio privado). Al compilar se cambian los nombres de clientes
// por nombres ficticios, y la compilación falla si queda alguno (demo/revisar-nombres.mjs).
//
// Uso:  npm run demo:rigeltrace
// Por defecto busca el repositorio en ../RigelTrace; otra ruta: RIGELTRACE=<ruta>. Detalles: docs/DEMOS-EN-VIVO.md
import { execSync } from 'node:child_process'
import { cpSync, existsSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

const repo = resolve(process.env.RIGELTRACE ?? '../RigelTrace')
const demo = resolve(repo, 'demo')
const destino = resolve('public/demos/rigeltrace')

if (!existsSync(resolve(demo, 'src/php-worker.js'))) {
  console.error(`No encontré la demo de RigelTrace en ${demo}. Define RIGELTRACE.`)
  process.exit(1)
}
console.log(`Compilando la demo en ${demo}…`)
if (!existsSync(resolve(demo, 'node_modules'))) execSync('npm install', { cwd: demo, stdio: 'inherit' })
execSync('npm run build', { cwd: demo, stdio: 'inherit' }) // incluye la revisión de nombres
rmSync(destino, { recursive: true, force: true })
cpSync(resolve(demo, 'dist'), destino, { recursive: true })
console.log(`Demo copiada a ${destino}`)
