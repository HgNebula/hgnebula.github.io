// Dirección de la API del pueblo (Cloudflare Worker, carpeta pueblo-api): en local, el «wrangler dev» de esta máquina
// (en local se puede probar con otra instancia: ?api=http://127.0.0.1:8790)
export const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname)
const otra = LOCAL && new URLSearchParams(location.search).get('api')
export const API = LOCAL ? (/^http:\/\/127\.0\.0\.1:\d+$/.test(otra || '') ? otra : 'http://127.0.0.1:8787') : 'https://pueblo-api.hgnebula.workers.dev'
