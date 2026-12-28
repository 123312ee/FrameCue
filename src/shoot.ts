import { stillInFrame } from './pose3d-still-view.ts'
import { activeAccents } from './accents.ts'
import profile from '../art/camera.json' with { type: 'json' }
import { type Recipe, type Extend, matchingPose, type TrialSettings } from './engine.ts'
import { sampleOrbit } from './sample-view.ts'
import { effectiveFrame, framedJoints, eyesOutOfView } from './drawing.ts'
import { catalog } from './library.ts'
import { identifyExample, type Pack } from './packs.ts'

export const capabilities = new Set(
  (typeof document === 'undefined'
    ? ''
    : (document.querySelector<HTMLMetaElement>('meta[name="framecue-render"]')?.content ?? '')
  )
    .split(' ')
    .filter(Boolean),
)
const installedCards =
  typeof document === 'undefined'
    ? null
    : new Set(
        (document.querySelector<HTMLMetaElement>('meta[name="framecue-cards"]')?.content ?? '')
          .split(' ')
          .filter(Boolean),
      )
export type Pass = keyof typeof profile.passes
export type ShotOptions = TrialSettings
export { profile }
export type CameraPlan = {
  text: string
  negative: string
  tokens: number
  omitted: string[]
  width: number
  height: number
  steps: number
  segments?: string[]
  lengths?: number[]
  portrait?: string
  portraitSteps?: number
}
export type Progress = {
  id: string
  state: string
  step: number
  reason?: string
  plan?: CameraPlan
  ms?: number
  ahead?: number
}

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
export type ShotData = ReturnType<typeof requestFor>['data']

export function numericSeed() {
  const bytes = new Uint32Array(1)
  crypto.getRandomValues(bytes)
  return bytes[0] & 0x7fffffff
}
const headers = { 'X-FrameCue': '1' }
// A missing or rejected task must not re-enter the connection retry loop.
export class ShotUnavailable extends Error {}
async function request(route: string, init: RequestInit = {}) {
  const response = await fetch('./api/shot' + route, {
    cache: 'no-store',
    mode: 'same-origin',
    ...init,
    headers: { ...headers, ...init.headers },
  })
  if (!response.ok) {
    const reason: { [status: number]: string } = {
      404: '这次试拍已过期，请回到创作台重新选择。',
      409: '这次试拍没有可取回的图片。',
      410: '这次试拍已过期，请回到创作台重新选择。',
      422: '这组图卡与生图服务的版本不一致，请刷新后再试。',
      429: '当前队列已满，请稍后再试。',
    }
    const message = reason[response.status] || '当前生图服务不可用，已保留你的方案。'
    if (response.status < 500 && ![408, 429].includes(response.status))
      throw new ShotUnavailable(message)
    throw new Error(message)
  }
  return response
}
function validate(data: Progress, expected?: string) {
  if (!/^[0-9a-f-]{36}$/.test(data.id) || (expected && data.id !== expected))
    throw new ShotUnavailable('生图服务返回的任务编号无效。')
  return data
}

// Keep the deadline active while downloading the body, not only its headers.
async function read<T>(
  path: string,
  signal: AbortSignal | undefined,
  consume: (response: Response) => Promise<T>,
) {
  const controller = new AbortController()
  const abort = () => controller.abort()
  if (signal?.aborted) abort()
  signal?.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(abort, 12000)
  try {
    return await consume(await request(path, { signal: controller.signal }))
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}
const pngStart = [137, 80, 78, 71, 13, 10, 26, 10]
const pngEnd = [0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]
async function matches(blob: Blob, signature: number[]) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  return signature.every((b, i) => bytes[i] === b)
}
export const api = {
  create: async (spec: ShotData): Promise<Progress> =>
    validate(
      await (
        await request('', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(spec),
        })
      ).json(),
    ),
  inspect: (id: string, signal?: AbortSignal) =>
    read('/' + id, signal, async (response) => validate(await response.json(), id)),
  clear: async (id: string) =>
    request('/' + id, { method: 'DELETE', keepalive: true }).catch(() => undefined),
  image: (id: string, signal?: AbortSignal) =>
    read('/' + id + '/image', signal, async (response) => {
      const blob = await response.blob()
      // A truncated PNG can have a plausible MIME type and byte count.
      if (
        blob.type !== 'image/png' ||
        blob.size > 2300000 ||
        blob.size < 32 ||
        !(await matches(blob.slice(0, pngStart.length), pngStart)) ||
        !(await matches(blob.slice(-pngEnd.length), pngEnd))
      )
        throw Error('图片传输不完整。')
      return blob
    }),
}
