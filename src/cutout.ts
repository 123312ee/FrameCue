import { saveData, safe, loadPhoto } from './assets.ts'
import { $, panel, dialog, toast, btn } from './ui.ts'
import { matte, separate, decode } from './vision.ts'
import { modelAt, setPicture, saveModel } from './model-photo.ts'

export function cutout(pose: string, night: boolean, title: string, refresh: () => void) {
  const ref = modelAt(pose, night)
  panel(
    '模特参考 · ' + title,
    '<div class="cuttools"><label class="btn">选择照片<input id="pickPhoto" type="file" accept="image/jpeg,image/png,image/webp,image/avif"></label>' +
      (ref?.origin ? '<button id="fixMatte">修整抠图</button>' : '') +
      (ref?.frame ? '<button id="getFrame">下载原景</button>' : '') +
      (ref?.link
        ? '<a target="_blank" referrerpolicy="no-referrer" rel="noopener noreferrer" href="' +
          safe(ref.link) +
          '">查看原帖 ↗</a>'
        : '') +
      (ref?.custom ? '<button id="unlink">移除绑定</button>' : '') +
      '</div>' +
      '<p id="cutInfo" class="caption">请使用有权使用的单人照片' +
      (night ? '，只选成年模特' : '') +
      '。抠图在本机完成，只替换视觉参考，不会改动姿势、人物或提示词。</p>' +
      '<div id="cutStage">' +
      (ref
        ? '<img alt="' + safe(ref.name) + '" src="' + safe(ref.url) + '">'
        : '上传 JPG、PNG、WebP 或 AVIF，最大 24 MB') +
      '</div>' +
      '<div id="brush" hidden><div class="cuttools"><button id="erase">擦除</button><button id="mend">恢复</button><button id="cutUndo">撤销笔画</button><button id="cutReset">重置</button>' +
      '<label>笔刷大小<input id="brushSize" type="range" min="5" max="100" value="24"></label></div>' +
      '<label><input type="checkbox" id="keepPicture"> 在此浏览器记住图片（本机保存，未加密）</label></div>',
    btn('close', '关闭') +
      '<button disabled id="getPng">透明 PNG</button><button disabled class="primary" id="bindPhoto">绑定到当前动作</button>',
    'cutDialog',
  )
  const input = $<HTMLInputElement>('#pickPhoto'),
    info = $('#cutInfo'),
    stage = $('#cutStage')
  const bind = $<HTMLButtonElement>('#bindPhoto'),
    save = $<HTMLButtonElement>('#getPng')
  const current = () => input.isConnected && dialog().open
  const finish = async (blob?: Blob) => {
    if (!current()) return
    try {
      await setPicture(pose, night, blob, $<HTMLInputElement>('#keepPicture').checked)
      if (!current()) return
      dialog().close()
      refresh()
      toast(blob ? '已绑定模特参考' : '已恢复原来的参考')
    } catch (e) {
      toast(e)
    }
  }
  if (ref && !ref.original) {
    save.disabled = false
    save.onclick = () => void saveModel(ref, pose).catch(toast)
    if (ref.frame) $('#getFrame').onclick = () => void saveModel(ref, pose, true).catch(toast)
  }
  if ($('#unlink')) $('#unlink').onclick = () => void finish()
  const fix = $<HTMLButtonElement>('#fixMatte')
  if (fix) fix.onclick = () => void edit()
  input.onchange = () => {
    if (input.files?.[0]) void edit(input.files[0])
  }
  async function edit(file?: File) {
    if (fix) fix.disabled = true
    const wasEditing = !$('#brush').hidden
    input.disabled = save.disabled = bind.disabled = true
    info.textContent = file ? '正在本机分离人物…' : '正在读取原景和抠图…'
    $('#brush').hidden = true
    try {
      let src: HTMLCanvasElement,
        base: HTMLCanvasElement,
        transparent = false
      if (file) {
        src = base = await decode(file)
        if (!current()) return
        const rgba = src.getContext('2d')!.getImageData(0, 0, src.width, src.height).data
        // Ignore a stray transparent pixel or thin export border on a real photo.
        let zeros = 0
        for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 10) zeros++
        transparent = zeros > src.width * src.height * 0.025
        if (!transparent) {
          try {
            const mask = await separate(src)
            if (mask.some((p) => p < 0.48)) base = matte(src, mask)
          } catch {
            /* The manual brush also works offline when the model is missing. */
          }
        }
      } else {
        if (!ref?.origin || !ref.frame) throw Error('没有找到可恢复的原景')
        const [background, subject] = await Promise.all([loadPhoto(ref.frame), loadPhoto(ref.url)])
        src = document.createElement('canvas')
        src.width = background.width
        src.height = background.height
        src.getContext('2d')!.drawImage(background, 0, 0)
        base = src.cloneNode() as HTMLCanvasElement
        base.getContext('2d')!.drawImage(subject, ...ref.origin)
      }
      const { width: w, height: h } = src
      if (!current()) return
      info.textContent =
        base !== src || transparent
          ? '检查发丝、手指和鞋底。拖动笔刷可以修正边缘。'
          : '未能自动分离，可手动擦除背景或换一张照片。'
      const c = src.cloneNode() as HTMLCanvasElement
      const ctx = c.getContext('2d', { willReadFrequently: true })!
      stage.replaceChildren(c)
      $('#brush').hidden = false
      const history: ImageData[] = []
      let erase = true,
        previous: [number, number] | undefined
      function tool(on: boolean) {
        erase = on
        $('#erase').setAttribute('aria-pressed', String(on))
        $('#mend').setAttribute('aria-pressed', String(!on))
      }
      function reset() {
        ctx.clearRect(0, 0, w, h)
        ctx.drawImage(base, 0, 0)
        history.length = 0
      }
      reset()
      tool(true)
      $('#erase').onclick = () => tool(true)
      $('#mend').onclick = () => tool(false)
      $('#cutReset').onclick = reset
      $('#cutUndo').onclick = () => {
        const snapshot = history.pop()
        if (snapshot) ctx.putImageData(snapshot, 0, 0)
      }
      const stroke = (e: PointerEvent) => {
        if (!c.hasPointerCapture(e.pointerId)) return
        const rect = c.getBoundingClientRect()
        const x = ((e.clientX - rect.left) * w) / rect.width,
          y = ((e.clientY - rect.top) * h) / rect.height
        const [a, b] = previous ?? [x, y]
        ctx.save()
        ctx.lineWidth = (Number($<HTMLInputElement>('#brushSize').value) * w) / rect.width
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(a, b)
        ctx.lineTo(x + 0.01, y + 0.01)
        if (erase) ctx.globalCompositeOperation = 'destination-out'
        else ctx.strokeStyle = ctx.createPattern(src, 'no-repeat')!
        ctx.stroke()
        ctx.restore()
        previous = [x, y]
      }
      c.onpointerdown = (e) => {
        if (!e.isPrimary || e.button !== 0) return
        if (history.length > 5) history.shift()
        history.push(ctx.getImageData(0, 0, w, h))
        previous = undefined
        c.setPointerCapture(e.pointerId)
        stroke(e)
      }
      c.onpointermove = stroke
      save.disabled = bind.disabled = false
      const png = (use: (blob: Blob) => void) =>
        c.toBlob((blob) => {
          if (current() && blob) use(blob)
          else if (current()) toast('无法导出照片')
        }, 'image/png')
      save.onclick = () => png((blob) => saveData(blob, 'image/png', 'FrameCue-Cutout.png'))
      bind.onclick = () => png((blob) => void finish(blob))
    } catch (e) {
      if (current()) {
        info.textContent = e instanceof Error ? e.message : '照片未加载'
        $('#brush').hidden = !wasEditing
        if (wasEditing) save.disabled = bind.disabled = false
      }
    } finally {
      input.disabled = false
      input.value = ''
      if (fix) fix.disabled = false
      if (ref && !ref.original) save.disabled = false
    }
  }
}
