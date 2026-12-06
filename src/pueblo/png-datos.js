// Píxeles de un PNG sin pasar por canvas. Algunos navegadores (Brave, Firefox con protección contra rastreo, ciertas
// extensiones) meten ruido al leer un canvas (getImageData / toDataURL) para evitar el «fingerprinting»: unos pocos
// píxeles cambian un poquito de color. Como los tintes del pack buscan colores exactos, esos píxeles se quedaban sin
// teñir (puntos rubios en pelo azul) y además distintos entre expresiones (no se podían retocar). Aquí el PNG se
// descarga y se decodifica a mano, y el resultado se arma en arreglos: nadie lee del canvas.
const cache = new Map()
const enc = (s) => s.replace(/,/g, '').split('/').map(encodeURIComponent).join('/')

// url ya codificada → ImageData (o null si no existe)
export function pixelesPNG(url) {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => (b ? decodifica(new Uint8Array(b)) : null)).catch((e) => { console.warn('No cargó', url, e); return null }))
  return cache.get(url)
}
export const pixelesRuta = (base, ruta) => pixelesPNG(base + enc(ruta))

async function decodifica(b) {
  if (b[0] !== 137 || b[1] !== 80) throw new Error('no es png')
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let p = 8, w, h, bd, ct, pal = [], trns = [], idat = []
  while (p < b.length) {
    const len = v.getUint32(p), t = String.fromCharCode(...b.subarray(p + 4, p + 8)), d = b.subarray(p + 8, p + 8 + len)
    if (t === 'IHDR') { w = v.getUint32(p + 8); h = v.getUint32(p + 12); bd = d[8]; ct = d[9]; if (d[12]) throw new Error('entrelazado') }
    else if (t === 'PLTE') for (let i = 0; i < d.length; i += 3) pal.push([d[i], d[i + 1], d[i + 2]])
    else if (t === 'tRNS') trns = [...d]
    else if (t === 'IDAT') idat.push(d)
    p += 12 + len
  }
  const raw = new Uint8Array(await new Response(new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
  const canales = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct]
  if (!canales || (bd !== 8 && !(ct === 3 && [1, 2, 4].includes(bd)))) throw new Error('formato png ' + ct + '/' + bd)
  const bitsPx = canales * bd, st = Math.ceil(w * bitsPx / 8), bpp = Math.max(1, bitsPx >> 3)
  const out = new ImageData(w, h), o = out.data, prev = new Uint8Array(st), cur = new Uint8Array(st)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (st + 1)]; cur.set(raw.subarray(y * (st + 1) + 1, (y + 1) * (st + 1)))
    for (let i = 0; i < st; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, u = prev[i], c = i >= bpp ? prev[i - bpp] : 0
      let x = cur[i]
      if (f === 1) x += a; else if (f === 2) x += u; else if (f === 3) x += (a + u) >> 1
      else if (f === 4) { const q = a + u - c, pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c); x += pa <= pb && pa <= pc ? a : pb <= pc ? u : c }
      cur[i] = x & 255
    }
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4
      if (ct === 6) o.set(cur.subarray(x * 4, x * 4 + 4), k)
      else if (ct === 2) { o.set(cur.subarray(x * 3, x * 3 + 3), k); o[k + 3] = 255 }
      else if (ct === 4) { o[k] = o[k + 1] = o[k + 2] = cur[x * 2]; o[k + 3] = cur[x * 2 + 1] }
      else if (ct === 0) { o[k] = o[k + 1] = o[k + 2] = cur[x]; o[k + 3] = 255 }
      else { const n = bd === 8 ? cur[x] : (cur[(x * bd) >> 3] >> (8 - bd - ((x * bd) & 7))) & ((1 << bd) - 1); const c = pal[n] || [0, 0, 0]; o[k] = c[0]; o[k + 1] = c[1]; o[k + 2] = c[2]; o[k + 3] = trns[n] ?? 255 }
    }
    prev.set(cur)
  }
  return out
}

// ImageData → data URL PNG (RGBA, sin filtros), también sin canvas
export async function aPNG(D) {
  const { width: w, height: h, data } = D, st = w * 4 + 1, crudo = new Uint8Array(st * h)
  for (let y = 0; y < h; y++) crudo.set(data.subarray(y * w * 4, (y + 1) * w * 4), y * st + 1)
  const z = new Uint8Array(await new Response(new Blob([crudo]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())
  const ihdr = new Uint8Array(13), v = new DataView(ihdr.buffer); v.setUint32(0, w); v.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 6
  const partes = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ihdr), trozo('IDAT', z), trozo('IEND', new Uint8Array())]
  let s = ''; for (const p of partes) for (let i = 0; i < p.length; i += 0x8000) s += String.fromCharCode(...p.subarray(i, i + 0x8000))
  return 'data:image/png;base64,' + btoa(s)
}
function trozo(tipo, datos) {
  const out = new Uint8Array(12 + datos.length), v = new DataView(out.buffer)
  v.setUint32(0, datos.length); out.set([...tipo].map((c) => c.charCodeAt(0)), 4); out.set(datos, 8)
  v.setUint32(8 + datos.length, crc(out.subarray(4, 8 + datos.length)))
  return out
}
let TABLA = null
function crc(b) {
  if (!TABLA) { TABLA = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; TABLA[n] = c >>> 0 } }
  let c = 0xffffffff; for (const x of b) c = TABLA[(c ^ x) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

// pega src sobre dst (mezcla normal con su transparencia), desplazado ox, oy
export function sobre(dst, src, ox = 0, oy = 0) {
  const a = dst.data, b = src.data, W = dst.width
  for (let y = 0; y < src.height; y++) {
    const ty = y + oy; if (ty < 0 || ty >= dst.height) continue
    for (let x = 0; x < src.width; x++) {
      const tx = x + ox; if (tx < 0 || tx >= W) continue
      const s = (y * src.width + x) * 4, al = b[s + 3]; if (!al) continue
      const t = (ty * W + tx) * 4
      if (al === 255) { a[t] = b[s]; a[t + 1] = b[s + 1]; a[t + 2] = b[s + 2]; a[t + 3] = 255; continue }
      const fa = al / 255, da = a[t + 3] / 255, oa = fa + da * (1 - fa)
      for (let c = 0; c < 3; c++) a[t + c] = Math.round((b[s + c] * fa + a[t + c] * da * (1 - fa)) / oa)
      a[t + 3] = Math.round(oa * 255)
    }
  }
}
// recorte (x, y, w, h) de un ImageData
export function recorta(D, x0, y0, w, h) {
  const out = new ImageData(w, h)
  for (let y = 0; y < h; y++) {
    if (y0 + y >= D.height) break
    const ancho = Math.max(0, Math.min(w, D.width - x0))
    out.data.set(D.data.subarray(((y0 + y) * D.width + x0) * 4, ((y0 + y) * D.width + x0 + ancho) * 4), y * w * 4)
  }
  return out
}
