import { exportSaved, maxSaved, maxBackupMiB, readSaved, type Saved } from './engine.ts'

/** Each update reads the newest snapshot inside an origin-wide critical section.
 * A quota failure keeps the complete new set available for export. Never write
 * over a newer snapshot or an unrecognized file from a different app version. */
export class LocalList<T> {
  private cache: T[] = []
  private snapshot: string | null = null
  private blocked = false
  temporary = false
  readonly key: string
  private decode: (input: unknown) => T[]
  private encode: (items: T[]) => string
  private area: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  constructor(
    key: string,
    decode: (input: unknown) => T[],
    encode: (items: T[]) => string,
    area: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = () => localStorage,
  ) {
    this.key = key
    this.decode = decode
    this.encode = encode
    this.area = area
  }
  read(): T[] {
    if (this.temporary) return this.cache
    try {
      const raw = this.area().getItem(this.key)
      if (raw !== this.snapshot) {
        const parsed = raw === null ? [] : this.decode(JSON.parse(raw))
        this.cache = parsed
        this.snapshot = raw
      }
      this.blocked = false
    } catch {
      this.blocked = true
    }
    return this.cache
  }
  async update(edit: (current: T[]) => T[]): Promise<T[]> {
    const run = () => {
      const next = edit(this.read())
      const raw = next.length ? this.encode(next) : null
      this.cache = next
      try {
        const store = this.area()
        if (this.blocked || store.getItem(this.key) !== this.snapshot) {
          this.temporary = true
          return this.cache
        }
        if (raw !== null) store.setItem(this.key, raw)
        else store.removeItem(this.key)
        this.snapshot = raw
        this.temporary = false
      } catch {
        this.temporary = true
      }
      return this.cache
    }
    if (typeof window !== 'undefined' && navigator.locks) {
      // Some file origins expose the API but reject lock requests.
      let entered = false
      try {
        return await navigator.locks.request(this.key, () => {
          entered = true
          return run()
        })
      } catch (error) {
        if (entered) throw error
      }
    }
    return run()
  }
}

export const recipes = new LocalList<Saved>('framecue.saved.1', readSaved, (items) => {
  if (items.length > maxSaved) throw Error(`最多保存 ${maxSaved} 套。请先备份并整理已有方案。`)
  const raw = exportSaved(items)
  if (new Blob([raw]).size > maxBackupMiB * 1024 * 1024)
    throw Error(`合并后超过 ${maxBackupMiB} MiB，请先分批备份。`)
  return raw
})
export const hearts = new LocalList<string>(
  'framecue.favorites.1',
  (input) => {
    if (!Array.isArray(input)) throw Error('收藏格式无效')
    return input.filter((v): v is string => typeof v === 'string').slice(0, 5000)
  },
  (data) => {
    if (data.length > 5000) throw Error('收藏已满，请先整理已有图卡。')
    return JSON.stringify(data)
  },
)

/** Dialog indexes refer to the view that was opened, never to another tab's new order. */
export function removeSaved(items: Saved[], target: Saved) {
  const canonical = (item: Saved) =>
    JSON.stringify(readSaved({ format: 'framecue/1', items: [item] })[0])
  const value = canonical(target)
  const index = items.findIndex(
    (x) => x === target || (x.title === target.title && canonical(x) === value),
  )
  if (index === -1) throw Error('这套方案已在其他页面移除，列表已更新。')
  return items.filter((_, i) => i !== index)
}
