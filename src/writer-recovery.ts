import { readWorkshop, type Workshop } from './brief.ts'
import { targets } from './targets.ts'
import { unsafeText } from './plan-options.ts'

// Scope drafts to this tab and this source composition. The lookup key is
// only for separating recipes; it must never contain a photo, filename or key.
function lookup(source: string) {
  let value = 2166136261
  for (let i = 0; i < source.length; i++) value = Math.imul(value ^ source.charCodeAt(i), 16777619)
  return source.length + '-' + (value >>> 0)
}
const storageKey = 'framecue-writer-recovery-v1'
type Row = { source: string; sheet: Workshop }
function valid(value: unknown) {
  const s = readWorkshop(value)
  if (
    !Object.hasOwn(targets, s.id) ||
    unsafeText(s) ||
    /(?:data:(?:image|application)\/|base64,)/i.test(JSON.stringify(s))
  )
    throw Error('跳过非文本草稿')
  return s
}

export function recoverable(source: string, getStore = () => sessionStorage) {
  const id = lookup(source)
  function rows() {
    try {
      const data = JSON.parse(getStore().getItem(storageKey) || '[]')
      if (!Array.isArray(data)) return []
      return data.slice(0, 5).flatMap((r): Row[] => {
        try {
          if (!/^\d+-\d+$/.test(r?.source) || typeof r.source !== 'string') return []
          return [{ source: r.source, sheet: valid(r.sheet) }]
        } catch {
          return []
        }
      })
    } catch {
      return []
    }
  }
  function write(newest?: Workshop) {
    try {
      const all = rows().filter((e) => e.source !== id)
      if (newest) all.unshift({ source: id, sheet: valid(newest) })
      if (all.length) getStore().setItem(storageKey, JSON.stringify(all.slice(0, 5)))
      else getStore().removeItem(storageKey)
      return true
    } catch {
      return false
    }
  }
  return {
    read: () => rows().find((r) => r.source === id)?.sheet,
    save: (sheet: Workshop) => write(sheet),
    forget: () => write(),
  }
}
