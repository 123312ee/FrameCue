/** Only own, trusted assets can be looked up here; uploaded files never become URL requests. */
const cache = new Map<string, string>()
const bundled =
  typeof document === 'undefined'
    ? []
    : Array.from(document.querySelectorAll<HTMLScriptElement>('script[data-pack]'))
const raw = new Map(bundled.map((e) => [e.dataset.pack!, e]))
export const standalone = raw.size > 0
export function asset(path: string): string {
  if (cache.has(path)) return cache.get(path)!
  const entry = raw.get(path)
  if (!entry) return './' + path
  const chunks: Uint8Array<ArrayBuffer>[] = []
  const text = entry.textContent || ''
  for (let i = 0; i < text.length; i += 65536) {
    const bin = atob(text.slice(i, i + 65536)),
      bytes = new Uint8Array(bin.length)
    for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j)
    chunks.push(bytes)
  }
  const mime = path.endsWith('.zip')
    ? 'application/zip'
    : path.endsWith('.js')
      ? 'text/javascript'
      : path.endsWith('.wasm')
        ? 'application/wasm'
        : path.endsWith('.png')
          ? 'image/png'
          : path.endsWith('.jpg') || path.endsWith('.jpeg')
            ? 'image/jpeg'
            : path.endsWith('.webp')
              ? 'image/webp'
              : 'application/octet-stream'
  const url = URL.createObjectURL(new Blob(chunks, { type: mime }))
  entry.remove()
  raw.delete(path)
  cache.set(path, url)
  return url
}
export function loadPhoto(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('无法读取这张图片，请换用 JPEG、PNG 或 WebP。'))
    img.src = url
  })
}
export function picture(name: string) {
  return asset('assets/' + name + '.png')
}
export function safe(v: unknown) {
  return String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
export function svgIcon(name: string, size = 18) {
  return `<i data-lucide="${name}" aria-hidden="true" width="${size}" height="${size}"></i>`
}
export function saveData(data: BlobPart, mime: string, name: string) {
  const url = URL.createObjectURL(new Blob([data], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export type Tile = { url: string; cols: number; rows: number; index: number }
export function tileStyle(t: Tile) {
  const x = t.index % t.cols,
    y = Math.floor(t.index / t.cols)
  return `background-image:url('${t.url}');background-size:${t.cols * 100}% ${t.rows * 100}%;background-position:${(x * 100) / Math.max(1, t.cols - 1)}% ${(y * 100) / Math.max(1, t.rows - 1)}%`
}
export function cell(n: string, id: number): Tile {
  return { url: picture(n), cols: 3, rows: 2, index: id }
}
export async function sampleSource(id: number): Promise<HTMLCanvasElement> {
  const coast = id === 0,
    img = await loadPhoto(picture(coast ? 'coast' : 'stories'))
  const w = coast ? img.naturalWidth : img.naturalWidth / 3,
    h = coast ? img.naturalHeight : img.naturalHeight / 2
  const cn = document.createElement('canvas'),
    q = Math.min(1, 1280 / Math.max(w, h))
  cn.width = Math.round(w * q)
  cn.height = Math.round(h * q)
  cn.getContext('2d')!.drawImage(
    img,
    coast ? 0 : ((id - 1) % 3) * w,
    coast ? 0 : Math.floor((id - 1) / 3) * h,
    w,
    h,
    0,
    0,
    cn.width,
    cn.height,
  )
  return cn
}
