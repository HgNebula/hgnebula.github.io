// Service worker de la DEMO EN VIVO de RigelTrace.
//
// Un service worker es un «proxy» que el navegador pone entre la página y la red. Aquí atrapa todo lo que va a …/web/
// (las páginas del panel, sus formularios, estilos y scripts) y a …/api/ (el receptor de errores). En vez de salir a
// Internet, se lo pasa a la página de la demo, que lo reenvía al Web Worker donde corre PHP 8.3 (WebAssembly).
//
//   panel (iframe) ──navegación/fetch──▶ service worker ──▶ página de la demo ──▶ worker (PHP 8.3 + SQLite) ──▶ respuesta
//
// El panel de RigelTrace es multipágina (cada clic carga otra página PHP), por eso PHP vive en la página de afuera, que no
// se recarga, y el panel se muestra dentro de un iframe.

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('message', (e) => {
  if (e.data === 'reclamar') e.waitUntil(self.clients.claim()) // tras una recarga forzada (Ctrl+F5) la página nace sin controlar
})

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  const alcance = new URL(self.registration.scope)
  if (url.origin !== alcance.origin) return
  const ruta = url.pathname.slice(alcance.pathname.length)
  if (!/^(web|api)\//.test(ruta)) return
  e.respondWith(atender(e, url, alcance))
})

/** La página de la demo (la de afuera) que tiene a PHP. Si hay varias abiertas, la que tiene el foco. */
async function paginaDemo(e) {
  const propia = e.clientId && (await self.clients.get(e.clientId))
  if (propia && propia.frameType === 'top-level' && !/\/(web|api)\//.test(new URL(propia.url).pathname)) return propia
  const todas = (await self.clients.matchAll({ type: 'window' }))
    .filter((c) => c.frameType === 'top-level' && !/\/(web|api)\//.test(new URL(c.url).pathname))
  return todas.find((c) => c.focused) || todas[0]
}

async function atender(e, url, alcance) {
  const cliente = await paginaDemo(e)
  if (!cliente) {
    // alguien abrió una página del panel suelta: se le manda a la demo completa
    if (e.request.mode === 'navigate') return Response.redirect(alcance.href, 302)
    return new Response('La demo necesita su página abierta', { status: 503 })
  }

  const metodo = e.request.method
  const cuerpo = metodo === 'GET' || metodo === 'HEAD' ? undefined : new Uint8Array(await e.request.arrayBuffer())
  const cabeceras = {}
  e.request.headers.forEach((v, k) => { if (k !== 'cookie') cabeceras[k] = v }) // las cookies las lleva php-wasm

  const canal = new MessageChannel()
  const respuesta = new Promise((ok) => (canal.port1.onmessage = (m) => ok(m.data)))
  const peticion = { url: '/' + url.pathname.slice(alcance.pathname.length) + url.search, method: metodo, headers: cabeceras, body: cuerpo }
  cliente.postMessage({ tipo: 'demo-php', peticion }, [canal.port2, ...(cuerpo ? [cuerpo.buffer] : [])])

  const r = await respuesta
  const destino = r.headers.location
  if (r.status >= 300 && r.status < 400 && destino) return Response.redirect(new URL(destino, url).href, r.status === 307 || r.status === 308 ? r.status : 302)
  const sinCuerpo = r.status === 204 || r.status === 304 || metodo === 'HEAD'
  const h = new Headers(r.headers)
  h.delete('set-cookie')
  return new Response(sinCuerpo ? null : r.body, { status: r.status, headers: h })
}
