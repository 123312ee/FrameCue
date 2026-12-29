import type { ShotSettings, ComfyModels } from '../tools/comfy-flow.mjs'
import type { Recipe } from './engine.ts'

export type ComfyInfo = {
  models: ComfyModels
  port: number
  version: string
  device: string
  deviceType: string
  torch: string
  total: number
  free: number
}
export type Request = {
  title: string
  recipe: Recipe
  shot: ShotSettings
  source?: Blob
  guide?: Blob
  remember: boolean
  release: boolean
}
type Phase =
  | 'waiting'
  | 'sending'
  | 'pending'
  | 'checking'
  | 'running'
  | 'receiving'
  | 'done'
  | 'failed'
  | 'cancelled'
export type Job = Request & {
  key: string
  token?: string
  image?: Blob
  name?: string
  phase: Phase
  progress?: { current: number; total: number }
  note?: string
  started: number
  created: number
  end?: number
}
export const phaseLabel: Record<Phase, string> = {
  waiting: '待提交',
  sending: '正在提交',
  pending: '引擎排队',
  checking: '等待引擎',
  running: '生成中',
  receiving: '取回图片',
  done: '已完成',
  failed: '未完成',
  cancelled: '已取消',
}
export function finished(j: Job) {
  return j.phase === 'done' || j.phase === 'failed' || j.phase === 'cancelled'
}
export function explain(e: unknown) {
  return e instanceof Error ? e.message : '本机服务暂时无法使用。'
}
async function api<T>(action: string, body: unknown): Promise<T> {
  if (location.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname))
    throw Error('请在 Windows 本机启动工作台。当前页面仍可编辑和导出 API 工作流。')
  let r: Response
  try {
    r = await fetch('/api/comfy/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-FrameCue-Comfy': '1' },
      body: JSON.stringify(body),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(action === 'run' ? 210000 : 32000),
    })
  } catch {
    throw Error(
      action === 'run'
        ? '提交暂时失去响应。请先查看 ComfyUI 队列，避免重复提交。'
        : '无法连接本机工作台，请检查启动窗口。',
    )
  }
  if (!r.ok) {
    const detail = await r.json().catch(() => null)
    throw Error(
      typeof detail?.error === 'string' ? detail.error : '请使用带 ComfyUI 本机接口的 FrameCue 版本。',
    )
  }
  if (action === 'output' && r.headers.get('Content-Type') === 'image/png') return (await r.blob()) as T
  if (!r.headers.get('Content-Type')?.includes('application/json'))
    throw Error('本机服务响应格式异常。请检查启动窗口。')
  return await r.json()
}
export const getComfyInfo = () => api<ComfyInfo>('config', {})
const localImage = (data?: Blob) =>
  new Promise<string>((ok, no) => {
    if (!data) return ok('')
    const reader = new FileReader()
    reader.onload = () => ok(String(reader.result).split(',')[1])
    reader.onerror = () => no(Error('参考图读取失败。'))
    reader.readAsDataURL(data)
  })
const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

// IndexedDB holds blobs without base64 inflation. The last twelve completed
// jobs are scoped to this origin. Queue entries never auto-submit after refresh.
const keep = 12
function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('framecue-comfy-v1', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('history', { keyPath: 'key' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(Error('本机历史记录被其他标签页占用。'))
  })
}
async function history(op: 'get' | 'put' | 'delete', job?: Job): Promise<Job[]> {
  const db = await openDb()
  try {
    return await new Promise<Job[]>((resolve, reject) => {
      const tx = db.transaction('history', op === 'get' ? 'readonly' : 'readwrite'),
        s = tx.objectStore('history')
      let jobs: Job[] = []
      tx.oncomplete = () => resolve(jobs)
      tx.onerror = tx.onabort = () => reject(tx.error)
      if (op === 'delete' && job) s.delete(job.key)
      if (op === 'put' && job) {
        s.put(job)
        const keys = s.getAllKeys()
        keys.onsuccess = () => {
          for (const k of keys.result.slice(0, -keep)) s.delete(k)
        }
      }
      if (op === 'get') {
        const all = s.getAll()
        all.onsuccess = () => {
          jobs = all.result.reverse()
        }
      }
    })
  } finally {
    db.close()
  }
}
export class ComfyQueue {
  jobs: Job[] = []
  paused = false
  active?: Job
  cancelInFlight = false
  warning = ''
  loaded?: Promise<void>
  changed = () => {}
  beforeUnload = (e: BeforeUnloadEvent) => {
    if (this.active || this.jobs.some((j) => j.phase === 'waiting')) {
      e.preventDefault()
      e.returnValue = true
    }
  }
  load() {
    if (!this.loaded)
      this.loaded = history('get')
        .then((jobs) => {
          this.jobs.push(
            ...jobs.filter(
              (j) =>
                j.phase === 'done' &&
                j.image instanceof Blob &&
                typeof j.key === 'string' &&
                !this.jobs.some((x) => x.key === j.key),
            ),
          )
          this.changed()
        })
        .catch(() => {
          this.warning = '本机历史不可用。请在离开前下载成图和配方。'
          this.changed()
        })
    return this.loaded
  }
  async forget(j: Job) {
    if (!finished(j)) return
    if (j.remember && j.image) {
      try {
        await history('delete', j)
      } catch {
        this.warning = '未能从浏览器删除记录。请检查网站存储权限。'
        this.changed()
        return
      }
    }
    this.jobs = this.jobs.filter((x) => x !== j)
    this.changed()
  }
  pending() {
    return this.jobs.filter((j) => !finished(j))
  }
  add(request: Request, count: number) {
    if (this.pending().length + count > 12) throw Error('最多保留 12 个待生成任务。请等待一批完成。')
    const now = Date.now()
    const added = Array.from(
      { length: count },
      (_, i): Job => ({
        ...request,
        shot: { ...request.shot, seed: request.shot.seed + i },
        key: now + '-' + i + '-' + crypto.randomUUID(),
        phase: 'waiting',
        created: now + i,
        started: 0,
      }),
    )
    this.jobs.unshift(...added)
    window.addEventListener('beforeunload', this.beforeUnload)
    this.changed()
    void this.pump()
    return added[0]
  }
  togglePause() {
    this.paused = !this.paused
    this.changed()
    if (!this.paused) void this.pump()
  }
  async cancel(j: Job) {
    if (j.phase === 'waiting') {
      j.phase = 'cancelled'
      j.end = Date.now()
      if (!this.pending().length) window.removeEventListener('beforeunload', this.beforeUnload)
      this.changed()
      return
    }
    if (j !== this.active || !j.token || finished(j) || this.cancelInFlight) return
    this.cancelInFlight = true
    this.changed()
    try {
      const reply = await api<{ cancelled: boolean; legacy: boolean }>('cancel', { token: j.token })
      if (!finished(j)) {
        if (reply.cancelled) {
          j.phase = 'cancelled'
          j.note = '已发送指定任务的取消请求。'
        } else
          j.note = reply.legacy
            ? '此引擎不支持单独停止运行中的任务。请在 ComfyUI 窗口中核对后停止。'
            : '任务状态已变化，等待确认结果。'
      }
    } catch (e) {
      if (!finished(j)) j.note = explain(e)
    } finally {
      this.cancelInFlight = false
      this.changed()
    }
  }
  async run(j: Job) {
    const { shot } = j
    j.started = Date.now()
    j.phase = 'sending'
    this.changed()
    const raw = await api<{ token: string }>('run', {
      shot,
      source: await localImage(j.source),
      guide: await localImage(j.guide),
    })
    j.token = raw.token
    j.phase = 'pending'
    this.changed()
    let retry = 0
    while (!finished(j)) {
      if (Date.now() - j.started > 2 * 60 * 60 * 1000)
        throw Error('等待超过两小时。请在 ComfyUI 的输出目录中查看结果。')
      await delay(950 + retry * 1200)
      if (finished(j)) break
      let state: {
        phase: 'running' | 'checking' | 'pending' | 'done' | 'failed' | 'cancelled'
        error?: string
        name?: string
        ahead?: number
        progress?: { current: number; total: number }
      }
      try {
        state = await api('track', { token: j.token })
        if (retry > 0) j.note = ''
        retry = 0
      } catch (e) {
        if (++retry > 3) throw e
        j.note = '连接暂时中断，正在重试 ' + retry + ' / 3'
        this.changed()
        continue
      }
      if (finished(j)) break
      j.progress = state.progress
      if (state.phase === 'failed') throw Error(state.error || '本次任务未完成。')
      if (state.phase === 'done') {
        j.phase = 'receiving'
        this.changed()
        j.name = state.name
        j.image = await api<Blob>('output', { token: j.token })
        j.phase = 'done'
        j.end = Date.now()
        j.note = ''
        if (j.remember) {
          try {
            await history('put', j)
          } catch {
            this.warning = '无法保存本机历史，请立即下载成图和配方。'
          }
        }
      } else {
        j.phase = state.phase
        if (state.ahead) j.note = '前面有 ' + state.ahead + ' 项任务。'
        else if (j.note?.startsWith('前面有 ')) j.note = ''
      }
      this.changed()
    }
  }
  async pump() {
    if (this.active || this.paused) return
    const next = this.jobs.filter((j) => j.phase === 'waiting').sort((a, b) => a.created - b.created)[0]
    if (!next) return
    this.active = next
    try {
      await this.run(next)
    } catch (e) {
      if (!finished(next)) {
        next.phase = 'failed'
        next.note = explain(e)
        if (this.jobs.some((j) => j.phase === 'waiting')) this.paused = true
      }
    } finally {
      next.end ??= Date.now()
      if (next.token && next.release && (this.paused || this.pending().length === 0)) {
        try {
          const result = await api<{ released: boolean }>('release', { token: next.token })
          if (!result.released) next.note = (next.note || '') + ' 引擎仍有任务，暂未卸载模型。'
        } catch {
          next.note = (next.note || '') + ' 未能确认显存释放。'
        }
      }
      this.active = undefined
      if (!this.pending().length) window.removeEventListener('beforeunload', this.beforeUnload)
      // Bound object URLs and JS-held blobs even for long sessions.
      const past = this.jobs.filter(finished)
      const stale = new Set(past.slice(keep))
      this.jobs = this.jobs.filter((j) => !stale.has(j))
      this.changed()
      void this.pump()
    }
  }
}
