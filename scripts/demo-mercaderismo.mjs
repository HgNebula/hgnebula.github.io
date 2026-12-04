// Compila la demo en vivo de Mercaderismo (build `demo` de Angular: API simulada con SQLite en WebAssembly)
// y la copia a public/demos/mercaderismo/, desde donde GitHub Pages la publica junto con el portafolio.
//
// Uso:  npm run demo:mercaderismo
// Por defecto busca el repositorio en ../mercaderismo-dotnet; otra ruta: MERCADERISMO_WEB=<ruta a la carpeta web>.
// Detalles y conceptos: docs/DEMOS-EN-VIVO.md
import { execSync } from 'node:child_process'
import { cpSync, existsSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

const web = resolve(process.env.MERCADERISMO_WEB ?? '../mercaderismo-dotnet/web')
const salida = resolve(web, 'dist/demo/browser')
const destino = resolve('public/demos/mercaderismo')

if (!existsSync(resolve(web, 'angular.json'))) {
  console.error(`No encontré el frontend de Mercaderismo en ${web}. Define MERCADERISMO_WEB.`)
  process.exit(1)
}
console.log(`Compilando la demo en ${web}…`)
execSync('npx ng build --configuration demo', { cwd: web, stdio: 'inherit' })
rmSync(destino, { recursive: true, force: true })
cpSync(salida, destino, { recursive: true })
console.log(`Demo copiada a ${destino}`)
