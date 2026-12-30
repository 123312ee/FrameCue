import type { ShotSettings } from '../tools/comfy-flow.mjs'

type Status = 'done' | 'failed' | 'cancelled'
type Run = {
  startedAt: string
  endedAt: string
  status: Status
  elapsedMs: number
  queuedMs: number
  resumed: boolean
  width: number
  height: number
  mode: 'text' | 'image'
  guide: 'pose' | 'depth' | 'none'
  steps: number
}

// In-memory, per editor. Only store these scalar measurements. Never include
// any prompt text, file paths, hardware identifiers, seeds or backend errors.
const histories = new WeakMap<object, Run[]>()
export function performanceReport(scope: object) {
  return { format: 'framecue-perf/1', runs: histories.get(scope)?.slice() ?? [] }
}
export function measureRun(scope: object, shot: ShotSettings, clock = () => Date.now()) {
  const { width, height, steps } = shot
  const mode = shot.mode === 'image' ? 'image' : 'text'
  const guide = shot.control && (shot.guide === 'pose' || shot.guide === 'depth') ? shot.guide : 'none'
  const start = clock()
  let queuedMs = 0,
    waiting: number | undefined,
    resumed = false,
    entry: Run | undefined
  function endWait(now: number) {
    if (waiting !== undefined) queuedMs += Math.max(0, now - waiting)
    waiting = undefined
  }
  return {
    observe(phase: string) {
      if (phase === 'pending') waiting ??= clock()
      else endWait(clock())
    },
    pause() {
      endWait(clock())
    },
    resume() {
      resumed = true
    },
    finish(status: Status) {
      if (entry) return entry
      const end = clock()
      endWait(end)
      entry = {
        startedAt: new Date(start).toISOString(),
        endedAt: new Date(end).toISOString(),
        status,
        elapsedMs: Math.max(0, end - start),
        queuedMs,
        resumed,
        width,
        height,
        steps,
        mode,
        guide,
      }
      const history = histories.get(scope) ?? []
      history.push(entry)
      if (history.length > 50) history.shift()
      histories.set(scope, history)
      return entry
    },
  }
}
export function runSummary(run: Run) {
  const seconds = (time: number) => (time / 1000).toFixed(1) + ' 秒'
  return (
    '本次用时 ' +
    seconds(run.elapsedMs) +
    (run.queuedMs ? '，含观察到的排队 ' + seconds(run.queuedMs) : '') +
    (run.resumed ? '，包含中途离开窗口的时间' : '')
  )
}
