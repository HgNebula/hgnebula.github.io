// Compila la demo en vivo de ChineseWithOri y la copia a public/demos/chinesewithori/, desde donde GitHub Pages la publica.
// Es la MISMA app Android (Kotlin + Jetpack Compose) compilada a WebAssembly con Compose Multiplatform, con el contenido
// de ejemplo (nunca el de los libros). El módulo web vive en ChineseWithOri/web/.
//
// Uso:  npm run demo:chinesewithori
// Por defecto busca el repositorio en ../ChineseWithOri; otra ruta: CHINESEWITHORI=<ruta>.
// Necesita JAVA_HOME (el JDK de Android Studio sirve). Detalles: docs/DEMOS-EN-VIVO.md
import { execSync } from 'node:child_process'
import { cpSync, existsSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'

const repo = resolve(process.env.CHINESEWITHORI ?? '../ChineseWithOri')
const salida = resolve(repo, 'web/build/dist/wasmJs/productionExecutable')
const destino = resolve('public/demos/chinesewithori')

if (!existsSync(resolve(repo, 'web/build.gradle.kts'))) {
  console.error(`No encontré el módulo web de ChineseWithOri en ${repo}/web. Define CHINESEWITHORI.`)
  process.exit(1)
}
console.log(`Compilando la demo en ${repo}…`)
const gradlew = resolve(repo, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew') // ruta completa: cmd.exe puede no buscar en la carpeta actual
execSync(`"${gradlew}" -p web wasmJsBrowserDistribution --console=plain`, { cwd: repo, stdio: 'inherit' })
rmSync(destino, { recursive: true, force: true })
cpSync(salida, destino, { recursive: true, filter: (f) => !f.endsWith('.map') }) // sin el mapa de depuración
console.log(`Demo copiada a ${destino}`)
