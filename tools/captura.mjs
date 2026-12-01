// Captura de pantalla de la página con Edge/Chrome sin ventana, esperando tiempo real (los modelos 3D tardan en cargar).
// Uso: node --experimental-websocket tools/captura.mjs <url> <salida.png> [segundos=20] [ancho=1400] [alto=850] [x,y para hacer clic antes]
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [url, salida, seg = '20', ancho = '1400', alto = '850', clic] = process.argv.slice(2)
if (!url || !salida) { console.error('Uso: captura.mjs <url> <salida.png> [segundos] [ancho] [alto] [x,y]'); process.exit(2) }
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe']
const perfil = mkdtempSync(join(tmpdir(), 'stelario-edge-'))
const puerto = 9300 + Math.floor(Math.random() * 500)
let proc
for (const ruta of EDGE) {
  try {
    proc = spawn(ruta, ['--headless=new', `--remote-debugging-port=${puerto}`, `--user-data-dir=${perfil}`, `--window-size=${ancho},${alto}`,
      '--no-first-run', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
    await new Promise((res, rej) => { proc.once('error', rej); setTimeout(res, 800) })
    break
  } catch { proc = null }
}
if (!proc) { console.error('No se encontró Edge/Chrome'); process.exit(2) }
const cerrar = () => { try { proc.kill() } catch {} ; try { rmSync(perfil, { recursive: true, force: true }) } catch {} }
process.on('exit', cerrar)

let ws
for (let i = 0; i < 40 && !ws; i++) {
  try {
    const pestanas = await (await fetch(`http://127.0.0.1:${puerto}/json`)).json()
    const p = pestanas.find((x) => x.type === 'page')
    if (p) ws = new WebSocket(p.webSocketDebuggerUrl)
  } catch { await dormir(250) }
}
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })

let idMsg = 0
const pendientes = new Map()
const consola = []
ws.onmessage = (m) => {
  const d = JSON.parse(m.data)
  if (d.id && pendientes.has(d.id)) { const { res, rej } = pendientes.get(d.id); pendientes.delete(d.id); d.error ? rej(new Error(d.error.message)) : res(d.result) }
  else if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(d.params.type)) consola.push(d.params.type + ': ' + d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300))
  else if (d.method === 'Runtime.exceptionThrown') consola.push('excepción: ' + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 300))
  else if (d.method === 'Network.responseReceived' && d.params.response.status >= 400) consola.push(`HTTP ${d.params.response.status} ${d.params.response.url}`)
}
const enviar = (method, params = {}) => new Promise((res, rej) => { const id = ++idMsg; pendientes.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })) })

await enviar('Runtime.enable'); await enviar('Network.enable'); await enviar('Page.enable')
await enviar('Emulation.setDeviceMetricsOverride', { width: +ancho, height: +alto, deviceScaleFactor: 1, mobile: +ancho < 700 })
await enviar('Page.navigate', { url })
await dormir(+seg * 1000)
if (clic) {
  const [x, y] = clic.split(',').map(Number)
  await enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
  await dormir(600)
  await enviar('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
  await enviar('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
  await dormir(4000)
}
const shot = await enviar('Page.captureScreenshot', { format: 'png' })
writeFileSync(salida, Buffer.from(shot.data, 'base64'))
console.log('captura:', salida)
console.log(consola.length ? 'consola:\n  ' + [...new Set(consola)].join('\n  ') : 'consola: sin errores')
ws.close()
cerrar()
process.exit(0)
