import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

// Dos páginas: index.html (portafolio simple, rápido y indexable) y stelario.html (observatorio 3D).
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        clasico: resolve(__dirname, 'clasico.html'),
        nivel: resolve(__dirname, 'nivel.html'),
        stelario: resolve(__dirname, 'stelario.html'),
        fondo: resolve(__dirname, 'fondo.html'),
      },
    },
  },
})
