import { ratios } from './catalog.ts'
import { direction, localTags } from './direction.ts'
import type { Language } from './engine.ts'
import { imageText, pixels } from './plan-options.ts'
import { frameSize } from './saved-view.ts'
import type { Frame } from './stage.ts'

/** Use the saved camera grid, not a downscaled (and rounded) preview canvas. */
export function imageDraft(f: Frame, lang: Language) {
  const { recipe, orbit } = f.work
  let index = recipe.ratio
  let notice = ''
  if (orbit && !orbit.follow) {
    const { width, height } = orbit
    // Minimize the fraction of the original frame lost to a centered crop.
    let best = 0
    for (const [i, label] of ratios.entries()) {
      const [a, b] = label.split(':').map(Number)
      const scale = (width * b) / (height * a)
      const retained = Math.min(scale, 1 / scale)
      if (retained > best) {
        index = i
        best = retained
      }
    }
    const [a, b] = ratios[index].split(':').map(Number)
    const { w, h } = frameSize(a, b)
    notice = `自由机位为 ${width} × ${height} 像素。`
    notice +=
      w === width && h === height
        ? `按机位画幅 ${ratios[index]} 输出。`
        : `已选最接近的可用画幅 ${ratios[index]}，画面边缘可能变化。`
    if (recipe.edit?.lang === lang) notice += '手改稿保留原文，请核对其中的画幅。'
  }
  // Change only the generated camera cue. Never replace numbers in a user's note or edit.
  const text =
    f.view && f.view.ratio !== ratios[index] && recipe.edit?.lang !== lang
      ? direction(recipe, lang, false, { ...f.view, ratio: ratios[index] })
      : f.text(lang)
  return {
    sizes: [pixels(index, false), pixels(index, true)],
    prompt: imageText(text.positive, text.negative, lang),
    notice,
  }
}

export function localDraft(f: Frame, lang: Language) {
  const { recipe } = f.work
  if (lang === 'en' || recipe.edit?.lang === lang) {
    const { positive, negative, edited } = f.text(lang)
    return { positive, negative, notice: edited ? '使用当前语言的手改稿。' : '使用当前英文提示词。' }
  }
  // The visible Chinese draft can coexist with a manual SD draft. Generate
  // automatic tags from the same pose and camera without borrowing that edit.
  const hidden =
    lang !== 'sd' &&
    (recipe.edit?.lang === 'sd' ||
      (recipe.script?.lang === 'sd' && Object.keys(recipe.script.edits).length > 0))
  const text = hidden
    ? direction({ ...recipe, edit: undefined, script: undefined }, 'sd', false, f.view)
    : f.text('sd')
  return {
    positive: localTags(text),
    negative: text.negative,
    notice: text.editedSection
      ? '沿用当前 SD 分段稿，保留手改内容与顺序。'
      : '已按当前搭配重组 SD 英文标签，优先描述服饰与手部动作。' +
        (hidden ? '已保留原 SD 手改稿，本次未使用。' : ''),
  }
}
