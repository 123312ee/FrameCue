import type { Pack } from './packs.ts'
import { templateShot, type Template } from './templates.ts'
import { compose, type Frame } from './stage.ts'

// The detail, downloadable guides and editor replay the same portable shot.
// Only the raster size differs. The guide never overrides a different rig.
export function correctedTemplateFrame(t: Template, pack: Pack, edge = 1024): Frame {
  return compose(templateShot(t), pack, edge, true)
}
