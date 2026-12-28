import atlas from '../art/angles.json' with { type: 'json' }
import { asset, loadPhoto, saveData } from './assets.ts'
import type { Entry, Visual } from './packs.ts'
import manifest from '../art/studio.json' with { type: 'json' }
import { cropRank } from './wardrobe.ts'
import type { Custom, Recipe } from './engine.ts'

/** Imported cards may reuse a public code. A card gets the bundled pose rig
 * only when both descriptions and the original crop identify the artwork. */
const lines = new Map<string, Custom>()
for (const row of manifest.entries)
  if (row.kind === 'pose' && /^Q[PU]\d{3}$/.test(row.code)) lines.set(row.code, row as Custom)

export function linePoseId(r: Recipe) {
  return lineMotionId(r.custom.pose)
}
export function lineMotionId(c?: Custom): string | undefined {
  if (!c) return
  const original = lines.get(c.code)
  if (
    original &&
    c.zh === original.zh &&
    c.en === original.en &&
    c.bodyZh === original.bodyZh &&
    c.bodyEn === original.bodyEn &&
    c.view === original.view &&
    c.shot === original.shot &&
    c.fixedShot === original.fixedShot
  )
    return c.code.slice(1)
  return undefined
}

/** A rig can always be cropped tighter. An upper-body reference cannot
 * imply a known lower body. Preserve non-rig pack authors' fixed crops. */
export function frameAllowed(c: Custom, frame: number) {
  if (c.shot === undefined) return true
  if (lineMotionId(c)) return cropRank[frame] <= cropRank[c.shot]
  return c.fixedShot ? frame === c.shot : cropRank[frame] >= cropRank[c.shot]
}

/** The index and sprite paths are bundled at build time. An imported card
 * cannot pass a URL to the viewer or silently substitute a different image. */

const pages: Record<string, Record<string, number>> = atlas
const viewLabels: Record<string, string> = {
  front: '正面',
  diag: '斜侧',
  side: '侧面',
  back: '背面',
  eye: '平视',
  above: '俯视',
  below: '仰视',
}
export type ViewRef = { name: string; key: string; art: Visual }
export function referenceCode(item: Entry): string | undefined {
  if (item.source === 'studio' && Object.hasOwn(pages, item.data.code)) return item.data.code
  return undefined
}
export function viewCount(code: string) {
  return Object.hasOwn(pages, code) ? Object.keys(pages[code]).length : 0
}
export function views(code: string): ViewRef[] {
  if (!Object.hasOwn(pages, code)) return []
  return Object.entries(pages[code]).map(([key, n]) => ({
    key,
    name: viewLabels[key],
    art: {
      cols: 4,
      rows: 4,
      index: n % 16,
      aspect: 0.75,
      get url() {
        return asset('assets/ref-' + Math.floor(n / 16) + '.webp')
      },
    },
  }))
}
export async function downloadReference(code: string, index: number) {
  const chosen = views(code)[index]
  if (!chosen) throw Error('当前视角不可用')
  const { cols, rows, index: i, url } = chosen.art
  const img = await loadPhoto(url)
  const canvas = document.createElement('canvas')
  const width = (canvas.width = img.naturalWidth / cols)
  const height = (canvas.height = img.naturalHeight / rows)
  const ctx = canvas.getContext('2d')
  if (!ctx || !width || !height) throw Error('无法导出当前参考图')
  ctx.drawImage(
    img,
    (i % cols) * width,
    Math.floor(i / cols) * height,
    width,
    height,
    0,
    0,
    width,
    height,
  )
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw Error('当前浏览器无法保存参考图')
  saveData(blob, 'image/png', 'FrameCue-' + code + '-' + chosen.key + '.png')
}
