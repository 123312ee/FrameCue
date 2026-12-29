import { extraSupports } from './accents.ts'
import manifest from '../art/studio.json' with { type: 'json' }
import { actionParts, poses } from './catalog.ts'
import type { Recipe } from './engine.ts'

export type Context = {
  requires?: string[]
  provides?: string[]
  supportZh?: string
}

const builtIn = new Map<string, Context>()
for (const item of manifest.entries) {
  if (/^B[SM]\d+$/.test(item.code)) builtIn.set(item.code, item as Context)
}
export function need(r: Recipe): Context | undefined {
  // A card's base is only a sketch. A bed pose can share the seated geometry
  // of a chair pose without needing a chair, including in legacy packs.
  if (r.custom.pose) return r.custom.pose
  const p = r.parts
  const i = poses.findIndex((pose) => actionParts.every((k) => k === 'head' || pose.parts[k] === p[k]))
  if (i >= 0) return builtIn.get('BM' + String(i).padStart(2, '0'))

  // After a limb edit the prompt is assembled from parts. Infer only the
  // facilities still implied by those parts. Holding a racket alone is fine.
  const requires: string[] = []
  const labels: string[] = []
  function add(tag: string, label: string) {
    requires.push(tag)
    labels.push(label)
  }
  if (p.legs === 5 || p.legs === 6) add('seat', '可以坐稳的座位')
  if (p.legs === 7) add('bench', '宽敞的长凳或长椅')
  if (p.prop === 2) add('outside', '能撑开伞的户外空间')
  if (p.prop === 3 && (p.legs === 3 || p.left === 9 || p.right === 9)) add('court', '网球场或场边空地')
  return requires.length ? { requires, supportZh: labels.join('和') } : undefined
}
export function place(r: Recipe): Context | undefined {
  const scene = r.custom.scene || builtIn.get('BS' + r.parts.scene)
  const extra = extraSupports(r)
  if (r.custom.pose?.code.startsWith('FC2-E') && scene?.provides?.includes('bed'))
    return { ...scene, provides: [...new Set([...scene.provides, ...extra, 'seat'])] }
  if (!extra.length) return scene
  return { ...scene, provides: [...new Set([...(scene?.provides ?? []), ...extra])] }
}
export function supports(move?: Context, scene?: Context) {
  return !move?.requires?.length || move.requires.every((tag) => scene?.provides?.includes(tag))
}
export function compatible(r: Recipe) {
  return supports(need(r), place(r))
}
export function warning(r: Recipe) {
  const move = need(r)
  if (!move || supports(move, place(r))) return ''
  return (
    '这个动作需要' + (move.supportZh || '配套的场景设施') + '。当前场景没有标注，换场景或补上相应物品。'
  )
}
