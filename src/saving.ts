import { readSaved, type Saved } from './engine.ts'
import { unsafeText } from './plan-options.ts'

export const savingKey = 'framecue.saving.1'
type StorageArea = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

// The save button is synchronous, but the cross-tab Web Lock is not. A reload
// between the two must not lose the user's explicit save. Keep only new saves
// in this tab while that lock is pending, never imports, deletions or images.
export class Saving {
  private pending: Saved[] = []
  private area: () => StorageArea
  constructor(area: () => StorageArea = () => sessionStorage) {
    this.area = area
    try {
      const raw = area().getItem(savingKey)
      if (raw && raw.length <= 1_000_000) {
        this.pending = readSaved(JSON.parse(raw)).filter((x) => !unsafeText(x))
      }
    } catch {
      /* Blocked storage or an unknown file cannot break startup. */
    }
  }
  private sync() {
    try {
      const storage = this.area()
      if (this.pending.length)
        storage.setItem(savingKey, JSON.stringify({ format: 'framecue/1', items: this.pending }))
      else storage.removeItem(savingKey)
    } catch {
      /* The main save still proceeds without a reload receipt. */
    }
  }
  begin(input: Saved) {
    const [item] = readSaved({ format: 'framecue/1', items: [input] })
    if (unsafeText(input)) throw Error('内容疑似含有密钥或控制字符，请先检查。')
    this.pending.push(item)
    this.sync()
    return item
  }
  get interrupted() {
    return this.pending.slice()
  }
  forget(item: Saved) {
    this.done(this.pending.filter((x) => includesSaved([x], item)))
  }
  done(items: Saved[]) {
    this.pending = this.pending.filter((entry) => !items.includes(entry))
    this.sync()
  }
}

// A completed write and an interrupted cleanup must not create a second copy.
// Include the title, language, locks and generation settings in the comparison.
export function includesSaved(items: Saved[], item: Saved) {
  const canonical = JSON.stringify(readSaved({ format: 'framecue/1', items: [item] })[0])
  return items.some(
    (other) =>
      other.title === item.title &&
      JSON.stringify(readSaved({ format: 'framecue/1', items: [other] })[0]) === canonical,
  )
}
export function addSaved(items: Saved[], item: Saved) {
  return includesSaved(items, item) ? items : [item, ...items]
}
