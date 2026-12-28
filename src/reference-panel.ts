import { safe as esc, svgIcon as icon } from './assets.ts'
import { downloadReference, views } from './shisei.ts'
import { active, btn, packThumb } from './studio.ts'

export function anglePanel(code: string, title: string, initial = 0) {
  const choices = views(code)
  const choice = choices[initial]
  if (!choice) return ''
  return `<section class="reference" data-ref="${esc(code)}" data-view="${initial}">
 <div class="reference-frame" role="img" aria-label="${esc(title + ' · ' + choice.name)}">${packThumb(choice.art)}
 <span aria-live="polite" class="view-label">${choice.name}</span>
 ${btn('ref-save', icon('download', 16) + '<span>PNG</span>', '', 'save-reference', 'title="下载当前参考图" aria-label="下载当前视角 PNG"')}</div>
 ${
   choices.length > 1
     ? `<div role="group" class="ref-views" aria-label="切换参考图角度">
 ${choices.map(({ name, art }, index) => btn('ref-view/' + index, packThumb(art) + `<span>${name}</span>`, '', 'ref-angle', active(index === initial))).join('')}</div>`
     : ''
 }
 </section>`
}
export function switchView(panel: HTMLElement, index: number) {
  const choice = views(panel.dataset.ref ?? '')[index]
  if (!choice) return
  const frame = panel.querySelector<HTMLElement>('.reference-frame')!
  const tile = frame.querySelector('.pack-tile')!
  const label = frame.querySelector('.view-label')!
  const title = frame.getAttribute('aria-label')?.split(' · ')[0] ?? ''
  const box = document.createElement('template')
  box.innerHTML = packThumb(choice.art)
  tile.replaceWith(box.content)
  frame.setAttribute('aria-label', title + ' · ' + choice.name)
  label.textContent = choice.name
  panel.dataset.view = String(index)
  panel
    .querySelectorAll<HTMLButtonElement>('.ref-angle')
    .forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)))
}
export function bindReferencePanel(modal: HTMLDialogElement, notify: (s: string) => void) {
  modal.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    const target = event.target as HTMLElement
    const panel = target.closest<HTMLElement>('.reference')
    if (!panel || !target.closest('button.ref-angle')) return
    const buttons = panel.querySelectorAll<HTMLButtonElement>('button.ref-angle')
    const current = [...buttons].indexOf(target.closest('button')!)
    const n = buttons.length
    const index =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? n - 1
          : (current + (event.key === 'ArrowLeft' ? -1 : 1) + n) % n
    event.preventDefault()
    switchView(panel, index)
    buttons[index].focus()
  })
  modal.addEventListener('click', (event) => {
    const el = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-do^="ref-"]')
    const panel = el?.closest<HTMLElement>('.reference')
    if (!el || !panel) return
    event.stopPropagation()
    if (el.dataset.do === 'ref-save') {
      el.disabled = true
      downloadReference(panel.dataset.ref!, Number(panel.dataset.view))
        .catch(() => notify('当前浏览器无法保存这张参考图。'))
        .finally(() => {
          el.disabled = false
        })
      return
    }
    switchView(panel, Number(el.dataset.do!.split('/')[1]))
  })
}
