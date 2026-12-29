import {
  createElement,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Copy,
  Download,
  FileDown,
  FolderOpen,
  Heart,
  Image,
  Layers,
  Lock,
  LockOpen,
  Maximize,
  Minimize,
  Moon,
  Move3D,
  PenLine,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Search,
  Shirt,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  Upload,
  UserRound,
  WandSparkles,
  X,
  Aperture,
  Camera,
  PersonStanding,
  FlipHorizontal2,
  Minus,
} from 'lucide'
import { safe } from './assets.ts'
const icons = {
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Copy,
  Download,
  FileDown,
  FolderOpen,
  Heart,
  Image,
  Layers,
  Lock,
  LockOpen,
  Maximize,
  Minimize,
  Moon,
  Move3D,
  PenLine,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Search,
  Shirt,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  Upload,
  UserRound,
  WandSparkles,
  X,
  Aperture,
  Camera,
  PersonStanding,
  FlipHorizontal2,
  Minus,
}
export type Icon = keyof typeof icons
const markup = new Map<string, string>()
export function icon(k: Icon, n = 17) {
  const key = k + n
  if (!markup.has(key))
    markup.set(
      key,
      createElement(icons[k], { width: n, height: n, 'stroke-width': 1.8, 'aria-hidden': 'true' })
        .outerHTML,
    )
  return markup.get(key)!
}
export const $ = <T extends HTMLElement = HTMLElement>(css: string) => document.querySelector<T>(css)!
export const dialog = () => $<HTMLDialogElement>('#modal')
export function btn(action: string, title: string, i?: Icon, cls = '', show = true, extra = '') {
  return (
    '<button type="button" data-act="' +
    safe(action) +
    '" aria-label="' +
    safe(title) +
    '" title="' +
    safe(title) +
    '" class="' +
    cls +
    '" ' +
    extra +
    '>' +
    (i ? icon(i) : '') +
    (show ? '<span>' + safe(title) + '</span>' : '') +
    '</button>'
  )
}
export const mini = (a: string, t: string, i: Icon, c = '', extra = '') =>
  btn(a, t, i, 'mini ' + c, false, extra)
export function select(
  id: string,
  title: string,
  options: Record<string, string> | readonly string[],
  value: string | number,
  cls = '',
) {
  return (
    '<label class="choose ' +
    cls +
    '"><span>' +
    safe(title) +
    '</span><select aria-label="' +
    safe(title) +
    '" data-key="' +
    safe(id) +
    '">' +
    Object.entries(options)
      .map(
        ([k, label]) =>
          '<option value="' +
          safe(k) +
          '"' +
          (String(value) === k ? ' selected' : '') +
          '>' +
          safe(label) +
          '</option>',
      )
      .join('') +
    '</select>' +
    icon('ChevronDown', 14) +
    '</label>'
  )
}
export const segment = (id: string, options: Record<string, string>, active: string, extra = '') =>
  '<div class="segment ' +
  extra +
  '">' +
  Object.entries(options)
    .map(([k, v]) => btn(id + ':' + k, v, undefined, '', true, 'aria-pressed="' + (k === active) + '"'))
    .join('') +
  '</div>'
export function panel(title: string, content: string, footer = '', cls = '') {
  const d = dialog()
  d.className = cls
  d.innerHTML =
    '<header><h2>' +
    safe(title) +
    '</h2>' +
    mini('close', '关闭', 'X') +
    '</header><section>' +
    content +
    '</section>' +
    (footer ? '<footer>' + footer + '</footer>' : '')
  if (!d.open) d.showModal()
  else d.querySelector('section')!.scrollTop = 0
}
let token: number
export function toast(s: unknown, ms = 2400) {
  const el = $('#snack')
  el.hidden = false
  if (el.showPopover) {
    el.popover = 'manual'
    el.hidePopover()
    el.showPopover()
  }
  el.textContent = s instanceof Error ? s.message : String(s)
  clearTimeout(token)
  token = window.setTimeout(() => {
    if (el.popover) el.hidePopover()
    el.hidden = true
  }, ms)
}
export async function copy(t: string) {
  try {
    await navigator.clipboard.writeText(t)
  } catch {
    const area = document.createElement('textarea')
    area.value = t
    ;(dialog().open ? dialog() : document.body).append(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    if (!ok) {
      panel('请手动复制', '<textarea rows="12">' + safe(t) + '</textarea>')
      return
    }
  }
  toast('已复制到剪贴板')
}
