import plates from '../art/lighting.json' with { type: 'json' }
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
export const photoRecipes: PhotoRecipe[] = plates.flatMap(([kind, group, rows]) => {
  if (
    (kind !== 'light' && kind !== 'camera' && kind !== 'style') ||
    typeof group !== 'string' ||
    !Array.isArray(rows)
  )
    throw Error('摄影分组错误')
  return rows.map((row) => {
    const [number, name, base, swatch, design, keywords, zh, en] = row.trim().split('|')
    const id = { light: 'LT', camera: 'CA', style: 'ST' }[kind] + number
    if (designs.has(id) || !en) throw Error('摄影配方编号重复或字段缺失 ' + id)
    designs.set(id, design)
    return { id, name, kind, group, base: Number(base), keywords, zh, en, swatch: photoColors(swatch) }
  })
})
