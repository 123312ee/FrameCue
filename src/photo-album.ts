import { plates } from './photo-data.ts'
import { drawPhoto } from './photo-art.ts'
import { photoColors } from './photo-palette.ts'

export type PhotoRecipe = {
  id: string
  kind: 'light' | 'camera' | 'style'
  group: string
  name: string
  zh: string
  en: string
  keywords: string
  base: number
  swatch: string[]
}
const designs = new Map<string, string>()
export const photoRecipes: PhotoRecipe[] = plates.flatMap(({ kind, group, rows }) =>
  rows
    .trim()
    .split('\n')
    .map((row) => {
      const [number, name, base, swatch, design, keywords, zh, en] = row.trim().split('|')
      const id = { light: 'LT', camera: 'CA', style: 'ST' }[kind] + number
      if (designs.has(id) || !en) throw Error('摄影配方编号重复或字段缺失 ' + id)
      designs.set(id, design)
      return { id, name, kind, group, base: Number(base), keywords, zh, en, swatch: photoColors(swatch) }
    }),
)
const album = new Map(photoRecipes.map((card) => [card.id, card]))
export function photoSvg(id: string): string {
  const card = album.get(id)
  if (!card) throw Error('未知摄影配方 ' + id)
  return drawPhoto(card, designs.get(id)!)
}
