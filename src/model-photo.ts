import { asset, loadPhoto, safe, saveData } from './assets.ts'
import type { Recipe } from './engine.ts'
import type { Pack } from './packs.ts'
import { sceneCard } from './shot-guide.ts'
import editorials from '../art/editorials.json' with { type: 'json' }

// A private build can add an index of local WebP references. No arbitrary URLs
// from recipes, local storage or imported card packs ever enter this registry.
type Still = {
  id: string
  post?: string
  via?: string
  frame?: boolean
  origin?: [number, number]
  prefer?: boolean
  original?: boolean
  near?: boolean
  label?: string
}
const index: Record<string, Still> =
  typeof document === 'undefined'
    ? {}
    : JSON.parse(document.getElementById('model-book')?.textContent || '{}')
const defaultPictures = new Map(editorials.map((row) => [row.pose, row.via]))
const local = new Map<string, string>()
let revision = 0
export const pictureVersion = () => revision
const scope = (night: boolean) => (night ? 'private' : 'regular')
const key = (pose: string, night: boolean) => scope(night) + '/' + pose

export function photoKey(r: Recipe) {
  const p = r.parts
  const code = r.custom.pose?.code
  return code?.startsWith('FC2-')
    ? code.slice(4)
    : code
      ? 'card-' + code
      : 'pose-' + [p.head, p.torso, p.legs, p.left, p.right, p.prop].join('-')
}
export function modelAt(pose: string, night: boolean) {
  const custom = local.get(key(pose, night))
  if (custom) return { url: custom, name: '我的参考', custom: true }
  const ref = index[pose]
  if (!ref || !/^[a-zA-Z0-9-]{2,28}$/.test(ref.id) || (!night && /^(E|portrait)/.test(pose))) return
  const link =
    (ref.post && defaultPictures.get(ref.post)) ||
    (ref.via && /^https:\/\/(?:x\.com\/[\w]+\/status|t\.me\/[\w]+)\/\d+$/.test(ref.via)
      ? ref.via
      : undefined)
  const name = ref.near ? '同类动作' : link ? '原帖参考' : 'AI 样片'
  return {
    url: asset('assets/fig-' + ref.id + '.webp'),
    sourceId: ref.id,
    approximate: !!ref.near,
    name,
    custom: false,
    link,
    original: !!ref.original,
    label: ref.label,
    prefer: ref.prefer,
    origin: ref.origin,
    frame: ref.frame ? asset('assets/fig-' + ref.id + '-frame.webp') : undefined,
  }
}
export type Model = NonNullable<ReturnType<typeof modelAt>>
export function photoThumb(pose: string, night: boolean, raw?: boolean) {
  const ref = modelAt(pose, night)
  if (!ref) return ''
  const frame = ref.frame && (raw ?? ref.prefer)
  const label = ref.name + (frame || ref.original ? ' · 原景' : ' · 抠图')
  return (
    '<span class="tile figure human' +
    (frame || ref.original ? ' intact' : '') +
    '"><img loading="lazy" src="' +
    safe(frame ? ref.frame! : ref.url) +
    '" alt="' +
    safe(label) +
    '">' +
    (ref.name === '同类动作'
      ? '<small>同类</small>'
      : ref.custom
        ? '<small>我的</small>'
        : ref.link
          ? '<small>原帖</small>'
          : '') +
    '</span>'
  )
}
/** Export the unscaled transparent asset, never the preview canvas or its background. */
export async function saveModel(ref: Model, id: string, original = false) {
  const name = 'FrameCue-' + id.replace(/[^a-z0-9_-]/gi, '')
  if (original && ref.frame) {
    const a = document.createElement('a')
    a.href = ref.frame
    a.download = name + '-original.webp'
    a.click()
    return
  }
  saveData(await transparentPng(ref), 'image/png', name + '-cutout.png')
}
export async function transparentPng(ref: Model) {
  const image = await loadPhoto(ref.url)
  const c = document.createElement('canvas')
  c.width = image.naturalWidth
  c.height = image.naturalHeight
  c.getContext('2d')!.drawImage(image, 0, 0)
  const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/png'))
  if (!blob) throw Error('无法导出人物图片')
  return blob
}
export async function drawModel(ref: Model, r: Recipe, pack: Pack, scene: boolean) {
  const [image, backdrop] = await Promise.all([
    loadPhoto(ref.url),
    scene && !ref.original ? sceneCard(r, pack).catch(() => undefined) : undefined,
  ])
  const c = document.createElement('canvas')
  const ratio = Number(document.getElementById('paper')?.style.getPropertyValue('--ar')) || 0.75
  c.width = Math.round(1360 * Math.min(1, ratio))
  c.height = Math.round(c.width / ratio)
  const { width: w, height: h } = c
  const g = c.getContext('2d')!
  const grad = g.createLinearGradient(0, 0, w, h)
  const dark = document.documentElement.classList.contains('dark')
  grad.addColorStop(0, dark ? '#60585b' : '#f8f5ef')
  grad.addColorStop(1, dark ? '#2a282e' : '#ddd6ce')
  g.fillStyle = grad
  g.fillRect(0, 0, w, h)
  const bg = ref.original ? image : backdrop
  if (bg) {
    const scale = 1.12 * Math.max(w / bg.width, h / bg.height)
    g.filter = ref.original ? 'blur(28px) brightness(.8)' : 'blur(8px) saturate(.86)'
    g.drawImage(
      bg,
      (w - bg.width * scale) / 2,
      (h - bg.height * scale) / 2,
      bg.width * scale,
      bg.height * scale,
    )
    g.filter = 'none'
  }
  const k = Math.min(w / image.width, h / image.height) * (ref.original ? 1 : 0.944)
  const iw = image.width * k,
    ih = image.height * k
  if (!ref.original) {
    g.shadowColor = '#452e241e'
    g.shadowOffsetY = 9
    g.shadowBlur = 26
  }
  g.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih)
  return c
}

// Pictures stay separate from recipe JSON, prompt archives and local model requests.
function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('framecue-pictures', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('stills')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
function put(name: string, blob?: Blob) {
  revision++
  const before = local.get(name)
  if (before) URL.revokeObjectURL(before)
  if (blob) local.set(name, URL.createObjectURL(blob))
  else local.delete(name)
}
export async function loadPictures(night: boolean) {
  const db = await database()
  const prefix = scope(night) + '/'
  return new Promise<boolean>((resolve, reject) => {
    const tx = db.transaction('stills')
    const req = tx.objectStore('stills').openCursor(IDBKeyRange.bound(prefix, prefix + '\uffff'))
    let found = false
    req.onsuccess = () => {
      const cursor = req.result
      if (!cursor) return
      if (
        cursor.value instanceof Blob &&
        cursor.value.type === 'image/png' &&
        !local.has(String(cursor.key))
      ) {
        put(String(cursor.key), cursor.value)
        found = true
      }
      cursor.continue()
    }
    tx.oncomplete = () => resolve(found)
    tx.onabort = () => reject(tx.error)
    db.close()
  })
}
export async function setPicture(pose: string, night: boolean, blob?: Blob, remember = false) {
  const name = key(pose, night)
  const db = await database().catch(() => undefined)
  if (db)
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('stills', 'readwrite')
      const records = tx.objectStore('stills')
      if (remember && blob) records.put(blob, name)
      else records.delete(name)
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(Error('图片未保存，请检查浏览器可用空间'))
      db.close()
    })
  else if (remember || !blob) throw Error('此浏览器禁用了本地存储')
  put(name, blob)
}
