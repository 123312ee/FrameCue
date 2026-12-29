import { stillInFrame } from './pose3d-still-view.ts'
import { activeAccents } from './accents.ts'
import profile from '../art/camera.json' with { type: 'json' }
import { type Recipe, type Extend, matchingPose, type TrialSettings } from './engine.ts'
import { sampleOrbit } from './sample-view.ts'
import { effectiveFrame, framedJoints, eyesOutOfView } from './drawing.ts'
import { catalog } from './library.ts'
import { identifyExample, type Pack } from './packs.ts'

const installedCards =
  typeof document === 'undefined'
    ? null
    : new Set(
        (document.querySelector<HTMLMetaElement>('meta[name="framecue-cards"]')?.content ?? '')
          .split(' ')
          .filter(Boolean),
      )
export type ShotOptions = TrialSettings
export { profile }
const prefix = { face: 'BF', hair: 'BH', outfit: 'BW', scene: 'BS' }
const names = { face: '脸型', hair: '发型', outfit: '服装', pose: '动作', scene: '场景' }
export function shotView(r: Recipe) {
  const motion = r.custom.pose
  if (motion?.view === 'back') return 'back'
  // A hand or closed eyelids hide a gaze but leave the face in view. A
  // cropped-out face needs a different instruction even with pose control off.
  if (eyesOutOfView(r))
    return r.parts.angle === 3 || /^Q[PU]\d{3}$/.test(motion?.code || '') ? 'obscured' : 'hidden'
  return !motion?.headEdited && ['closed', 'occluded'].includes(motion?.view || '') ? 'hidden' : 'front'
}
export function requestFor(
  r: Recipe,
  settings: ShotOptions,
  trusted?: Pack,
  installed = installedCards,
) {
  const missed: string[] = []
  const fields = Object.keys(profile.ranges) as (keyof typeof profile.ranges)[]
  const parts = Object.fromEntries(fields.map((k) => [k, r.parts[k]]))
  parts.frame = effectiveFrame(r)
  const accents = activeAccents(r, parts.frame, stillInFrame(r))
  const pick = (kind: Extend) => {
    const current = r.custom[kind]
    if (current) {
      const same = (pack?: Pack) => {
        const known = (candidate?: { code: string; zh: string }) =>
          candidate?.code === current.code && candidate.zh === current.zh
        return (
          pack?.entries.some((it) => it.kind === kind && known(it.data)) ||
          pack?.examples.some((it) => known(it.recipe.custom[kind])) ||
          pack?.recipeBook?.some((it) => known(it.recipe.custom[kind]))
        )
      }
      // Do not send arbitrary strings or filenames from imported archives. The
      // server independently checks the codes against its installed vocabulary.
      if (
        same(catalog()) ||
        ((installed === null || installed.has(kind + ':' + current.code)) && same(trusted))
      )
        return current.code
      missed.push(names[kind])
    }
    if (kind === 'pose') {
      const i = matchingPose(r)
      return i < 0 ? null : 'BM' + String(i).padStart(2, '0')
    }
    return prefix[kind] + r.parts[kind]
  }
  const cards = {
    face: pick('face'),
    hair: pick('hair'),
    outfit: pick('outfit'),
    pose: pick('pose'),
    scene: pick('scene'),
  }
  // Preserve existing samples as the figure and crop algorithms evolve.
  // Only exact source settings can reuse the recorded pose.
  function recorded(pack?: Pack) {
    const ex = identifyExample(r, pack)
    const old = ex?.shot
    if (
      old?.pose &&
      old.seed === settings.seed &&
      old.pass === settings.pass &&
      old.adapt === settings.adapt &&
      ex?.shotJoints &&
      !missed.length &&
      !r.edit &&
      !r.note
    )
      return structuredClone(ex.shotJoints)
    return undefined
  }
  const featured = sampleOrbit(r, trusted || catalog())
  if (featured) parts.angle = 0
  const joints = settings.pose
    ? (recorded(catalog()) ??
      recorded(trusted) ??
      (featured?.points ?? framedJoints(r)).map(({ x, y, v }) =>
        v >= 0.55 && x >= 0 && x <= 1 && y >= 0 && y <= 1
          ? [Math.round(x * 10000), Math.round(y * 10000)]
          : null,
      ))
    : null
  return {
    missed,
    data: {
      cards,
      ...(accents ? { accents } : {}),
      parts,
      ratio: r.ratio,
      pass: settings.pass,
      seed: settings.seed,
      view: shotView(r),
      headEdit: !!r.custom.pose?.headEdited,
      adapt: settings.adapt,
      joints,
    },
  }
}
