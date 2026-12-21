// solo la ruta del pack (sin el resto de granja.js) para páginas de prueba y módulos que no deben arrancar el pueblo
const enc = (s) => s.replace(/,/g, '').split('/').map(encodeURIComponent).join('/')
export const PACK = '/pueblo/farm/'
