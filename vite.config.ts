import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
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

// Dos páginas: index.html (portafolio simple, rápido y indexable) y stelario.html (observatorio 3D).
export default defineConfig({
  plugins: [react(), demosEnDesarrollo()],
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        clasico: resolve(__dirname, 'clasico.html'),
        nivel: resolve(__dirname, 'nivel.html'),
        stelario: resolve(__dirname, 'stelario.html'),
        fondo: resolve(__dirname, 'fondo.html'),
        revisar: resolve(__dirname, 'revisar.html'),
      },
    },
  },
})
