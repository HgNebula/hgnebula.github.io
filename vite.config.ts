import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

// En desarrollo, /demos/<proyecto>/ sirve el index.html de public/demos/<proyecto>/ (como hace GitHub Pages con las carpetas).
// Sin esto Vite devolvería el portafolio al recargar una demo (Angular deja la URL como /demos/<proyecto>/#/...).
const demosEnDesarrollo = (): Plugin => ({
  name: 'demos-en-desarrollo',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const ruta = req.url?.split(/[?#]/)[0] ?? ''
      if (/^\/demos\/[\w-]+\/$/.test(ruta)) req.url = ruta + 'index.html'
      next()
    })
  },
})

// Dos páginas: index.html (el pueblo, portafolio principal) y revisar.html (moderación de los vecinos que crean los visitantes).
export default defineConfig({
  plugins: [demosEnDesarrollo()],
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        revisar: resolve(__dirname, 'revisar.html'),
      },
    },
  },
})
