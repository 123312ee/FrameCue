import { safe as esc, svgIcon as icon, sampleSource } from './assets.ts'
import { sample, btn, glyph } from './studio.ts'
import { presets } from './catalog.ts'
import { motionFor, describe, startDraft, propReview, type Draft } from './interpret.ts'
import { subjectHands, type Report, type Point } from './observations.ts'
import { decode, inspect } from './vision.ts'

export type ScanState = {
  canvas?: HTMLCanvasElement
  report?: Report
  d?: Draft
  busy: boolean
  title: string
  error: string
  progress: string
}
export const scan: ScanState = { busy: false, title: '', error: '', progress: '' }
export const aspect = () => (scan.canvas ? scan.canvas.width / scan.canvas.height : 1)
export const draftText = () =>
  scan.d?.description ?? (scan.report && scan.d ? describe(scan.report, scan.d) : '')
const bodyEdges = [
  [0, 7],
  [0, 8],
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
  [27, 31],
  [28, 32],
]
const fingerEdges = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  [0, 17],
]
function skeleton(row: Point[], edges: number[][], color: string, width: number) {
  const visible = (i: number) =>
    row[i].v > 0.55 && row[i].x >= 0 && row[i].x <= 1 && row[i].y >= 0 && row[i].y <= 1
  const coords = (i: number) => [row[i].x * 1000, row[i].y * 1000]
  const lines = edges
    .filter(([a, b]) => visible(a) && visible(b))
    .map(([a, b]) => `M${coords(a)}L${coords(b)}`)
    .join('')
  const dots = [...new Set(edges.flat())]
    .filter(visible)
    .map(
      (i) =>
        `<circle cx="${coords(i)[0]}" cy="${coords(i)[1]}" r="${width * 1.7}" fill="white" stroke="${color}"/>`,
    )
    .join('')
  return `<g stroke-width="${width}" fill="none"><path d="${lines}" stroke="#253855" opacity=".6" stroke-width="${width + 3}"/><path d="${lines}" stroke="${color}"/>${dots}</g>`
}
export function overlay() {
  const { report: t, d } = scan
  if (!t || !d) return ''
  let out = ''
  if (d.drawBoxes)
    out += t.boxes
      .map(({ box: [x, y, w, h], score }, i) =>
        d.enabled[i]
          ? `<div class="bbox b${i % 3}" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%"><span class="${x + w / 2 > 0.5 ? 'from-right' : ''} ${y > 0.13 ? 'above-box' : ''}"><b>${i + 1}</b><span>${esc(d.names[i].slice(0, 14))}</span><small>${Math.round(score * 100)}%</small></span></div>`
          : '',
      )
      .join('')
  if (d.drawPose)
    out += `<svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${t.poses[d.person] ? skeleton(t.poses[d.person], bodyEdges, '#66ffe0', 5) : ''}${subjectHands(
      t,
      d.person,
      d.aspect,
    )
      .hands.map((h) => skeleton(h, fingerEdges, '#ffd256', 2.5))
      .join('')}</svg>`
  return out
}
export async function analyze(input: File | number, render: () => void) {
  if (scan.busy) return
  scan.busy = true
  scan.error = ''
  scan.progress = '读取图片'
  scan.d = undefined
  scan.report = undefined
  scan.canvas = undefined
  scan.title =
    typeof input === 'number' ? presets[input]?.name || '桌面静物' : input.name || '粘贴的参考图'
  render()
  try {
    scan.canvas = typeof input === 'number' ? await sampleSource(input) : await decode(input)
    render()
    scan.report = await inspect(scan.canvas, (info) => {
      scan.progress = info
      const place = document.querySelector('#progress')
      if (place) place.textContent = info + '…'
    })
    scan.d = startDraft(scan.report, aspect())
  } catch (e) {
    scan.error = scan.canvas
      ? '本机模型加载失败。请检查网站的模型文件或改用离线版，再重新选择图片。'
      : e instanceof Error
        ? e.message
        : '图片读取失败'
  } finally {
    scan.busy = false
    render()
  }
}
function suggestions() {
  return `<div class="scan-samples">${[1, 2, 3, 4, 5, 6].map((i) => btn('sample/' + i, `<span>${sample(i)}</span>${presets[i]?.name || '桌面静物'}`, '', '', scan.busy ? 'disabled' : '')).join('')}</div>`
}
function candidates(t: Report, d: Draft) {
  const { gestures } = subjectHands(t, d.person, d.aspect)
  const row = (i: number) => {
    const b = t.boxes[i],
      n = Math.round(b.score * 100)
    return `<div class="found ${d.enabled[i] ? '' : 'omitted'}">
  <label><input type="checkbox" data-box="${i}" ${d.enabled[i] ? 'checked' : ''} aria-label="采用${esc(b.name)}"><b class="b${i % 3}">${i + 1}</b></label>
  <input aria-label="物品 ${i + 1} 的描述" class="rename" data-name="${i}" type="text" maxlength="100" value="${esc(d.names[i])}">
  <small>${esc(b.position)}${b.near && !t.poses.length ? ' · 近手' : ''}</small><em>${n}%</em></div>`
  }
  const high = t.boxes.map((a, i) => (a.score >= 0.5 ? row(i) : '')).join(''),
    low = t.boxes.map((a, i) => (a.score < 0.5 ? row(i) : '')).join('')
  const m = motionFor(t, d, aspect())
  return `<div class="scan-output">
 <div class="control-name"><h2>物品与位置</h2><small>可改名、加材质或取消勾选</small></div>
 <div class="found-list">${high || '<p class="muted detail">暂未识别出明确物品，可在下方自行补充。</p>'}</div>
 ${low ? `<details class="low"><summary>低置信候选 · ${t.boxes.filter((x) => x.score < 0.5).length} ${icon('chevron-down', 15)}</summary>${low}</details>` : ''}
 <section class="pose-analysis"><div class="control-name"><h2>动作与手势</h2>${t.poses.length > 1 ? `<select id="person" aria-label="动作主体">${t.poses.map((_, i) => `<option value="${i}" ${d.person === i ? 'selected' : ''}>人物 ${i + 1}</option>`).join('')}</select>` : ''}</div>
 <textarea id="movement" rows="3" maxlength="600" aria-label="动作与手势描述" placeholder="未检测到完整人体，可手动补充动作">${esc(d.motion)}</textarea>
 <div id="pose-notes" class="notes">${m?.notes.map(esc).join('。') || (!m ? '没有可靠的人体骨架。请以照片为准。' : '左右方向按观看者视角描述。')}</div>
 ${gestures.length ? `<label class="check-line"><input id="use-gesture" type="checkbox" ${d.gesture ? 'checked' : ''}>采用手势估计 · ${esc(gestures.join('、'))}</label>` : ''}
 ${m ? '<div id="scan-prop-review" hidden><label class="control-name" for="scan-prop">套用到创作台的道具</label><select id="scan-prop" aria-describedby="scan-prop-note" style="width:100%;max-width:100%"></select><p id="scan-prop-note" class="notes" aria-live="polite"></p></div>' : ''}
 ${m ? btn('transfer', '套用姿势到创作台', 'arrow-up-right', 'plain transfer') + btn('bones', '导出人物姿势骨架', 'person-standing', 'link small bone-link') : ''}</section>
 <section class="colortest"><label class="check-line"><input type="checkbox" id="use-color" ${d.color ? 'checked' : ''}>加入色调与明暗</label>
 <div class="hues">${t.palette.colors.map((c) => `<span><i style="background:${c.hex}"></i>${c.name}<small>${c.hex}</small></span>`).join('')}</div></section>
 <label class="extra"><span>补充细节</span><textarea rows="2" maxlength="600" id="additional" placeholder="如白瓷杯放在蓝色布面书上，杯口有浅色奶泡">${esc(d.extra)}</textarea></label>
 </div>`
}
export function scanner() {
  const { title, canvas: c, report: t, d, busy, error } = scan
  return `<main class="scan-page"><div class="scan-title"><div><h1>图像解析</h1><p>从参考图中提取物品、相对位置和动作，整理成可编辑的提示词。</p></div><span class="private">${icon('shield-check', 17)}图片只在本机处理</span></div>
 <div class="scan-grid ${t && d ? 'ready' : ''}"><section class="scan-left card">
 ${
   c
     ? `<div class="file-header"><strong>${esc(title)}</strong>${btn('choose', '换一张', 'image-up', 'link small', busy ? 'disabled' : '')}${glyph('clear-scan', '清除参考图', 'trash-2', busy ? 'disabled' : '')}</div>
 <div class="scan-stage" data-drop><div class="uploaded" style="--ar:${aspect()};aspect-ratio:${aspect()}"><div class="overlay">${overlay()}</div></div>
 ${busy ? `<span class="working"><span class="spinner"></span><span id="progress">${scan.progress}…</span></span>` : ''}</div>
 ${d ? `<div class="scan-toggles"><label class="check-line"><input id="draw-boxes" type="checkbox" ${d.drawBoxes ? 'checked' : ''}>物品框</label><label class="check-line"><input id="draw-pose" type="checkbox" ${d.drawPose ? 'checked' : ''}>人体与手部关键点</label></div>` : ''}`
     : `<div class="drop" data-drop><span class="drop-icon">${icon('images', 34)}</span><h2>拖入或粘贴一张图片</h2>
 <p>JPG、PNG、WebP 或 AVIF，最大 24 MB</p>${btn('choose', busy ? '读取中…' : '选择参考图', 'upload', 'primary', busy ? 'disabled' : '')}</div>`
 }
 ${error ? `<p role="alert" class="error">${esc(error)}</p>` : ''}
 <div class="scan-examples"><h3>试试示例</h3>${suggestions()}</div>
 ${d ? `<div class="scan-writing"><div class="control-name"><h2>图片提示词</h2>${glyph('scan-download', '保存图片提示词', 'download')}</div><textarea id="caption" aria-label="图片提示词" rows="6" maxlength="4000">${esc(draftText())}</textarea><p id="caption-edited" class="notes" ${d.description === null ? 'hidden' : ''}>手动稿已保留。更改标注不会改写此稿，点「重新整理」会替换手动文字。</p><div class="row gap">${btn('reset-caption', '重新整理', 'refresh-ccw', 'plain')}${btn('copy-scan', '复制提示词', 'copy', 'primary flex1')}</div></div>` : ''}
 </section><section class="scan-right card">${
   t && d
     ? candidates(t, d)
     : `<h2>解析内容</h2>
 ${[
   ['scan', '物品与位置', '识别常见物品并标出所在区域。补充颜色、材质和数量，去掉误判。'],
   ['person-standing', '动作与手势', '检查肩、肘、腕、膝和脚踝的相对位置。遮挡时只写可见部分。'],
   ['palette', '色调与明暗', '提取主要颜色，估计明暗对比与构图方向。'],
   ['file-pen-line', '可编辑的提示词', '确认结果后复制整段文字，或将动作带到创作台继续调整。'],
 ]
   .map(
     ([a, b, c]) =>
       `<div class="explain">${icon(a, 22)}<div><strong>${b}</strong><p>${c}</p></div></div>`,
   )
   .join(
     '',
   )}<small>首次使用会读取本站模型文件。物品支持 80 类，百分比是模型置信度。不会判断真实年龄、身份或品牌。</small>`
 }
 </section></div></main>`
}
function updatePropReview(t: Report, d: Draft) {
  const section = document.getElementById('scan-prop-review')
  const menu = document.querySelector<HTMLSelectElement>('#scan-prop')
  const note = document.getElementById('scan-prop-note')
  if (!section || !menu || !note) return
  const { options, chosen, suggested } = propReview(t, d, aspect())
  section.hidden = !options.length
  // Option's text parameter is literal. Renamed objects never become markup.
  const entries = options.map((o) => {
    const side = o.both ? '双腕' : o.left < o.right ? '画面左腕' : '画面右腕'
    const name = o.name.length > 12 ? o.name.slice(0, 12) + '…' : o.name
    const suffix = o.shared ? ' · 多人接近' : o.prop === 10 ? ' · 篮球示意' : ''
    return new Option(`${o.index + 1} · ${name} · ${side}${suffix}`, String(o.index))
  })
  menu.replaceChildren(new Option('只套用姿势，不带道具', '-1'), ...entries)
  menu.value = String(chosen?.index ?? -1)
  let reason = '可选择靠近当前人物手腕的物品。'
  if (d.propByPerson[d.person] === -1) reason = '已排除道具。'
  else if (chosen && d.propByPerson[d.person] !== undefined) reason = '已指定道具。'
  else if (suggested && chosen)
    reason = chosen.both ? '双腕都靠近同一物品，已预选。' : '手腕落在物品框内，已预选。'
  else if (options.some((o) => o.shared)) reason = '多人靠近同一物品，请确认归属。'
  else if (options.length > 1) reason = '多件物品靠近手腕，请选一件或留空。'
  else if (options[0]?.prop === 2) reason = '手腕靠近推测的伞轴位置，请确认。'
  note.textContent = reason + '靠近不能证明握持。请核对照片，握法仅用于创作台示意。'
}
export function mountScan() {
  const box = document.querySelector('.uploaded')
  if (!box || !scan.canvas) return
  box.prepend(scan.canvas)
  const { report, d } = scan
  if (!report || !d) return
  updatePropReview(report, d)
  document.getElementById('scan-prop')?.addEventListener('change', (event) => {
    d.propByPerson[d.person] = Number((event.currentTarget as HTMLSelectElement).value)
    updatePropReview(report, d)
  })
  document.getElementById('caption')?.addEventListener('input', () => {
    document.getElementById('caption-edited')?.removeAttribute('hidden')
  })
}
export function syncScan(clear = false) {
  const { d, report: t } = scan
  if (!d || !t) return
  if (!d.motionEdited) {
    const m = motionFor(t, d, aspect())
    d.motion = m?.features.join('，') || ''
    const field = document.querySelector<HTMLTextAreaElement>('#movement')
    if (field) field.value = d.motion
  }
  if (clear) {
    d.description = null
    document.getElementById('caption-edited')?.setAttribute('hidden', '')
  }
  updatePropReview(t, d)
  const area = document.querySelector<HTMLTextAreaElement>('#caption')
  if (area && d.description === null) area.value = draftText()
  const box = document.querySelector('.overlay')
  if (box) box.innerHTML = overlay()
}
