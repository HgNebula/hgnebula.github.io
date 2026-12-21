// Compila la demo en vivo de SaiphField (build `demo` de Angular: API simulada con SQLite en WebAssembly)
// y la copia a public/demos/saiphfield/, desde donde GitHub Pages la publica junto con el portafolio.
//
// Uso:  npm run demo:saiphfield
// Por defecto busca el repositorio en ../saiphfield; otra ruta: SAIPHFIELD_WEB=<ruta a la carpeta web>.
// Detalles y conceptos: docs/DEMOS-EN-VIVO.md
import { execSync } from 'node:child_process'
import { cpSync, existsSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

const web = resolve(process.env.SAIPHFIELD_WEB ?? '../saiphfield/web')
const salida = resolve(web, 'dist/demo/browser')
const destino = resolve('public/demos/saiphfield')

if (!existsSync(resolve(web, 'angular.json'))) {
  console.error(`No encontré el frontend de SaiphField en ${web}. Define SAIPHFIELD_WEB.`)
  process.exit(1)
}
console.log(`Compilando la demo en ${web}…`)
execSync('npx ng build --configuration demo', { cwd: web, stdio: 'inherit' })
rmSync(destino, { recursive: true, force: true })
cpSync(salida, destino, { recursive: true })
console.log(`Demo copiada a ${destino}`)
