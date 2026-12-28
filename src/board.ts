import { stillInFrame } from './pose3d-still-view.ts'
import { accentKinds, visible } from './accents.ts'
import { views } from './shisei.ts'
import { safe as esc, cell, tileStyle } from './assets.ts'
import { fields, ratios, poses } from './catalog.ts'
import { matchingPose, option, type Recipe, type Extend } from './engine.ts'
import { effectiveFrame, propIcon, outfitColors, thumbnail } from './drawing.ts'
import { sockIcon, shoeIcon } from './finishing.ts'
import type { Pack, Visual } from './packs.ts'
import { swatch, fabricRule } from './wardrobe.ts'

// This view keeps the selected artwork separate from the pose mannequin.
// Matching the caption as well as the ID prevents cross-pack substitutions.
export function visualFor(r: Recipe, kind: Extend, pack?: Pack) {
  const custom = r.custom[kind]
  if (custom)
    return pack?.entries.find(
      (e) => e.kind === kind && e.data.code === custom.code && e.data.zh === custom.zh,
    )?.visual
  const id = kind === 'pose' ? matchingPose(r) : r.parts[kind]
  return pack?.entries.find((e) => e.kind === kind && e.builtin && e.base === id)?.visual
}
export function fittedTile(t: Visual, fill = false) {
  return `<span class="board-tile ${fill ? 'fill' : ''}" style="--t:${t.aspect};aspect-ratio:${t.aspect};${tileStyle(t)}"></span>`
}
let serial = 0
export function trimArt(r: Recipe, withSet = false, still = withSet && stillInFrame(r)) {
  const p = r.parts,
    rule = fabricRule(p)
  const chips: string[] = []
  const add = (art: string, name: string) =>
    chips.push(`<div class="trim"><div>${art}</div><small>${esc(name)}</small></div>`)
  if (rule.active)
    add(
      swatch(p, r.custom.outfit?.swatch || outfitColors[p.outfit], 'flat' + serial++),
      fields.fabric[rule.fabric].name,
    )
  if (p.hosiery) add(sockIcon(p.hosiery), fields.hosiery[p.hosiery].name)
  if (p.shoes) add(shoeIcon(p.shoes), fields.shoes[p.shoes].name)
  if (p.prop && !r.custom.pose) add(propIcon(p.prop), r.propName || fields.prop[p.prop].name)
  if (withSet)
    for (const kind of accentKinds) {
      const x = visible(r, kind, effectiveFrame(r), still)
      if (!x) continue
      const art = views(x.code)[0]?.art
      if (art) add(fittedTile(art), x.name)
    }
  return chips.join('')
}
export function board(r: Recipe, pack?: Pack) {
  const p = r.parts
  const pic = (kind: Extend, caption: string) => {
    const original = visualFor(r, kind, pack)
    const title =
      kind === 'pose'
        ? r.custom.pose?.name || poses[matchingPose(r)]?.name || '分部调整'
        : option(r, kind).name
    const art = original
      ? fittedTile(original, kind === 'scene' || (kind === 'face' && original.aspect < 1.1))
      : kind === 'pose'
        ? thumbnail(p)
        : fittedTile(
            {
              ...cell(kind === 'scene' ? 'scenes' : kind === 'outfit' ? 'clothes' : 'faces', p[kind]),
              aspect: 1,
            },
            kind !== 'outfit',
          )
    return `<div class="board-piece b-${kind}"><div class="board-img">${art}</div>
   <div class="board-text"><small>${!original && r.custom[kind] ? '相近' + caption : caption}</small><b>${esc(title)}</b></div></div>`
  }
  const still = stillInFrame(r)
  const trims = trimArt(r, true, still)
  const hair = option(r, 'hair').name
  const shape = fields.build[p.build].name
  const names = [option(r, 'face').name, hair, shape, option(r, 'outfit').name, option(r, 'scene').name]
  const rule = fabricRule(p)
  const visibleSet = accentKinds.flatMap(
    (kind) => visible(r, kind, effectiveFrame(r), still)?.name ?? [],
  )
  names.push(...visibleSet)
  return `<div class="plate board"  style="--ar:0.8;aspect-ratio:4/5" role="img" aria-label="搭配板 · ${esc(names.join(' · '))}">
 <div class="board-page"><div class="board-head"><strong>FrameCue</strong><span>${[ratios[r.ratio], fields.frame[effectiveFrame(r)].name, fields.style[p.style].name].join('　')}</span></div>
 <div class="board-cells">${pic('face', '外形 · ' + shape)}${pic('outfit', '穿搭')}${pic('scene', '场景')}${pic('pose', '动作')}</div>
 <div class="board-foot" style="--trim-count:${trims.match(/class="trim"/g)?.length || 1}"><div class="b-info"><b>${esc(hair)} · ${fields.mood[p.mood].name}</b>
 <small>${esc(rule.active ? [fields.cover[rule.cover].name, rule.panel ? fields.panel[rule.panel].name : ''].filter(Boolean).join(' · ') : (visible(r, 'light')?.name ?? fields.light[p.light].name))}</small></div>${trims}</div>
 </div></div>`
}
