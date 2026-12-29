import { pieceText, type Piece, type ClosetSlot } from './closet.ts'
import { fabric } from './closet-materials.ts'
import { weaveTypes as w } from './pose3d-clothes-texture.ts'
import type { Recipe } from './engine.ts'

const motifs: Record<string, number> = {
  plain: w.plain,
  stripe: w.pin,
  line: w.stripe,
  check: w.check,
  dot: w.dots,
  petal: w.bloom,
  water: w.moire,
  twill: w.chevron,
  net: w.mesh,
  quilt: w.quilt,
  rope: w.cables,
  stars: w.stars,
}
const textiles: Record<string, number> = {
  ...motifs,
  stripe: w.stripe,
  pin: w.pin,
  soft: w.wool,
  linen: w.linen,
  gloss: w.silk,
  silk: w.silk,
  rib: w.rib,
  twill: w.twill,
  metal: w.patent,
}
const named: Record<string, number> = {
  lace: w.lace,
  guipure: w.lace,
  chantilly: w.lace,
  chiffon: w.chiffon,
  voile: w.veil,
  organza: w.organza,
  gauze: w.veil,
  tulle: w.veil,
  denim: w.denim,
  selvedge: w.denim,
  herringbone: w.chevron,
  patent: w.patent,
  nappa: w.sheen,
  leather: w.sheen,
}
// The authored motif has priority over the fabric's default weave. The
// shader never makes a lining transparent. On an open jacket its base tint
// can mix with the fully clothed layer underneath.
export function pieceWeave(p?: Piece) {
  if (!p) return
  if (p.pattern) return motifs[p.pattern]
  if (p.sheen === 'polished') return w.patent
  if (p.sheen === 'iridescent') return w.silk
  const kind = named[p.fabric] ?? textiles[fabric(p.fabric).weave] ?? w.plain
  return p.sheen === 'matte' && [w.silk as number, w.patent, w.sheen].includes(kind) ? w.plain : kind
}
export function layerStack({ closet: c }: Recipe) {
  if (!c) return
  const stack = (slots: ClosetSlot[]) =>
    c.order.flatMap((k) => (slots.includes(k) && c.pieces[k] ? [c.pieces[k]!] : []))
  const uppers = stack(['top', 'dress', 'outer'])
  const upper = uppers.at(-1),
    inner = uppers.at(-2)
  const lower = stack(['bottom', 'dress']).at(-1)
  const outer = upper === c.pieces.outer && upper
  const gap = !!outer && !!inner && outer.wear !== 'closed'
  const describe = (p?: Piece) => (p ? pieceText(p, 'zh', 1) : '')
  const hem = lower?.length
    ? {
        crop: 0.46,
        hip: 0.39,
        thigh: 0.56,
        mini: 0.71,
        knee: 0.99,
        midi: 1.43,
        ankle: 1.86,
        floor: 2.02,
      }[lower.length]
    : undefined
  return {
    upper,
    lower,
    inner,
    outer,
    gap,
    upperText: describe(upper),
    lowerText: describe(lower),
    hem,
    upperWeave: pieceWeave(upper),
    lowerWeave: pieceWeave(lower),
    innerWeave: pieceWeave(inner),
  }
}
