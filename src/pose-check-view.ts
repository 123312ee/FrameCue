import { saveData } from './assets.ts'
import { photoDigest } from './portrait-fetch.ts'
import { comparePose, detectorDifferences, independentPose, type ReferenceKind } from './pose-check.ts'
import type { PoseDocument } from './skeleton.ts'
import { measureResult } from './vision.ts'

// Use this submission's own pixels, never a fresh render or the source photo.
export function compareInput(root: HTMLElement, png: string, label: string) {
  const stage = root.querySelector<HTMLElement>('.result-stage')!
  const wrap = document.createElement('div')
  stage.before(wrap)
  wrap.className = 'compare-output'
  wrap.innerHTML =
    '<div class="segment" role="group" aria-label="对照输入与成图">' +
    ['成图', '并排', '滑动对比']
      .map((name, i) => '<button type="button" data-output="' + i + '">' + name + '</button>')
      .join('') +
    '</div>' +
    '<div class="result-pair"><img alt=""></div>' +
    '<input type="range" min="0" max="100" value="50" aria-label="输入图和成图分界线">' +
    '<small></small>'
  const pair = wrap.querySelector<HTMLElement>('.result-pair')!,
    original = pair.querySelector('img')!,
    slider = wrap.querySelector('input')!,
    caption = wrap.querySelector('small')!,
    buttons = wrap.querySelectorAll('button')
  pair.append(stage)
  original.src = 'data:image/png;base64,' + png
  original.alt = '本次提交的' + label
  const adjust = () => {
    pair.style.setProperty('--reveal', slider.value + '%')
    slider.setAttribute('aria-valuetext', label + '占 ' + slider.value + '%')
  }
  slider.oninput = adjust
  adjust()
  const show = (index: number) => {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)))
    pair.classList.toggle('beside', index === 1)
    pair.classList.toggle('reveal', index === 2)
    slider.hidden = index !== 2
    caption.hidden = original.hidden = !index
    caption.textContent =
      '左侧为提交的' + label + '，右侧为成图。' + (index === 2 ? '拖动滑块查看重叠处。' : '')
  }
  buttons.forEach((b, i) => (b.onclick = () => show(i)))
  show(0)
}
const reviewLabels = [
  '人物一致性',
  '眼神',
  '衣料与质感',
  '手指与手腕',
  '服装与鞋子',
  '重心与支撑',
  '道具接触',
]
type Metrics = ReturnType<typeof comparePose>
type Checked = Metrics & {
  output_sha256: string
  independent_rtmw?: Metrics
  detector_differences?: ReturnType<typeof detectorDifferences>
}
function manualReview(root: HTMLElement) {
  const download = root.querySelector<HTMLButtonElement>('#poseReport')!
  const notes = document.createElement('details')
  notes.className = 'manual-review'
  notes.innerHTML =
    '<summary>标记待改细节</summary><div>' +
    reviewLabels
      .map((t, i) => '<label><input type="checkbox" value="' + i + '">' + t + '</label>')
      .join('') +
    '</div><small>勾选仍要修改的部位。仅随当前报告导出，未勾选的项目不代表通过。</small>'
  download.closest('.pose-metrics')!.after(notes)
  const flags = () =>
    Array.from(
      notes.querySelectorAll<HTMLInputElement>('input:checked'),
      (b) => reviewLabels[Number(b.value)],
    )
  let metrics: Checked | undefined
  const sync = () => {
    download.hidden = !metrics && !flags().length
    download.textContent = metrics ? '下载关节对照 JSON' : '下载待改项 JSON'
  }
  notes.onchange = sync
  download.onclick = () => {
    const flagged = flags()
    const report = { ...metrics, ...(flagged.length ? { manual_review: { flagged } } : {}) }
    saveData(
      JSON.stringify(report, null, 2),
      'application/json',
      metrics ? 'FrameCue-pose-check.json' : 'FrameCue-review.json',
    )
  }
  return (out: Checked) => {
    metrics = out
    sync()
  }
}
export function checkPanel(hasPose: boolean) {
  return (
    '<div class="pose-metrics">' +
    (hasPose ? '<button type="button" class="secondary" id="poseCheck">核对生成姿态</button>' : '') +
    '<button type="button" class="plain" id="poseReport" hidden>下载待改项 JSON</button>' +
    '<span role="status">' +
    (hasPose
      ? '在本机对照肩、肘、腕、髋、膝和踝，不会上传图片。'
      : '本次没有可比较的骨架，可在下方手动标记。') +
    '</span></div>'
  )
}

const referenceLabels = { studio: '工作台', photo: '写真', template: '模板', import: '导入' }

export function bindComparison(
  root: HTMLElement,
  map: PoseDocument | undefined,
  kind: ReferenceKind,
  blob: Blob,
) {
  const report = manualReview(root)
  if (!map) return
  const original = root.querySelector<HTMLImageElement>('.result')!
  const status = root.querySelector<HTMLElement>('.pose-metrics span')!
  const start = root.querySelector<HTMLButtonElement>('#poseCheck')!
  const overlay = root.querySelector<HTMLCanvasElement>('.result-stage canvas')!
  const extra = document.createElement('div')
  extra.className = 'extra-pose'
  extra.innerHTML =
    '<button type="button" class="plain">导入 RTMW 复测</button><input type="file" accept=".json,application/json" hidden aria-label="选择 RTMW 复测文件"><small role="status">可选，需用源码工具测量本次保存的成图。只在本机核对文件。</small>'
  root.querySelector('.manual-review')!.append(extra)
  const file = extra.querySelector('input')!,
    pick = extra.querySelector('button')!,
    feedback = extra.querySelector('small')!
  const change = document.createElement('button')
  change.type = 'button'
  change.className = 'plain'
  change.hidden = true
  start.after(change)
  let primary: Metrics | undefined,
    secondary: Metrics | undefined,
    digest = ''
  const current = () => original.isConnected && !!root.closest('dialog')?.open
  const prepare = async () => {
    await original.decode()
    if (!digest) digest = await photoDigest(blob)
  }
  const show = (out: Metrics) => {
    const w = out.width,
      h = out.height

    overlay.width = w
    overlay.height = h
    const p = overlay.getContext('2d')!,
      k = Math.max(1, Math.min(w, h) / 450)
    p.lineWidth = 2 * k
    p.shadowColor = '#000'
    p.shadowBlur = 3 * k
    for (const {
      target: [x, y],
      observed: [u, v],
      short_edge_fraction: d,
    } of out.points) {
      p.strokeStyle = p.fillStyle = d < 0.05 ? '#41ece4' : '#ffb44b'
      p.beginPath()
      p.moveTo(x, y)
      p.lineTo(u, v)
      p.stroke()
      p.beginPath()
      p.arc(u, v, 3.2 * k, 0, Math.PI * 2)
      p.fill()
      p.strokeStyle = 'white'
      p.beginPath()
      p.arc(x, y, 6 * k, 0, Math.PI * 2)
      p.stroke()
    }
    const worst = out.points
      .slice(0, 2)
      .map((i) => i.name + ' ' + i.distance_px.toFixed(1) + ' px')
      .join('、')
    const missed = out.excluded
      .map(
        (e) =>
          e.name +
          '（' +
          (e.reason === 'reference'
            ? '参考点不可用'
            : e.reason === 'detection'
              ? '成图未可靠检出'
              : '两图均不可用') +
          '）',
      )
      .join('、')
    const delta = primary && secondary ? detectorDifferences(primary, secondary) : undefined
    const disputed = delta?.points.filter((q) => q.distance_px >= delta.tolerance_px) ?? []
    const hint = !delta
      ? ''
      : !delta.points.length
        ? '两次检测没有共同可比的点，请直接看原图。'
        : disputed.length
          ? '两次检测有 ' +
            disputed.length +
            ' 个关节相差至少短边的 5%，其中' +
            disputed
              .slice(0, 2)
              .map((q) => q.name + '相差 ' + q.distance_px.toFixed(1) + ' px')
              .join('、') +
            '。请先看原图核对落点。'
          : ''
    status.classList.toggle('pose-warning', !!out.direction_conflict || !!hint)
    status.textContent =
      (out.direction_conflict
        ? '方向冲突。成图检测的肩到踝方向与参考明显相反，可能是裁切误识别或实际姿势改变。请并排核对，暂不按偏移判断动作。原始点位仍可下载。'
        : out.points.length < 4
          ? '可比较的关节很少，请结合画面核对。'
          : '') +
      out.detector +
      ' · ' +
      referenceLabels[kind] +
      '骨架 · ' +
      '共 ' +
      out.points.length +
      ' / 12 个关节可比，' +
      (out.direction_conflict
        ? '请检查肩、踝与头部裁切。'
        : out.within_5pct + ' 个偏差小于画面短边的 5%。偏差最大的是' + worst + '。') +
      hint +
      (missed ? '未计入的有' + missed + '。' : '') +
      '白圈为参考位置，实心点为成图估计值，橙色需复核。检测可能有误，手指、衣料和道具接触请另行核对。'
    start.textContent = '隐藏对照'
    change.hidden = !(primary && secondary)
    change.textContent = out === primary ? '查看 RTMW' : '查看 MediaPipe'
    change.onclick = () => show((out === primary ? secondary : primary)!)
    overlay.hidden = false
    report({
      ...(primary ?? secondary!),
      output_sha256: digest,
      ...(primary && secondary ? { independent_rtmw: secondary, detector_differences: delta } : {}),
    })
  }
  const detect = async () => {
    await prepare()
    const people = await measureResult(original)
    if (!current()) return
    primary = comparePose(map, people, original.naturalWidth, original.naturalHeight, kind)
    show(primary)
  }
  const busy = (state: boolean) => {
    start.disabled = pick.disabled = change.disabled = state
  }
  start.onclick = async () => {
    if (primary || secondary) {
      overlay.hidden = !overlay.hidden
      start.textContent = overlay.hidden ? '显示对照' : '隐藏对照'
      return
    }
    busy(true)
    status.textContent = '正在本机检测可见关节…'
    try {
      await detect()
    } catch (e) {
      status.textContent = e instanceof Error ? e.message : '姿势检测失败，请检查本机模型。'
    } finally {
      busy(false)
    }
  }
  pick.onclick = () => file.click()
  file.onchange = async () => {
    const json = file.files?.[0]
    file.value = ''
    if (!json || pick.disabled) return
    busy(true)
    feedback.textContent = '核对文件和成图…'
    try {
      if (json.size > 1024 * 1024) throw Error('请选择单张成图的 RTMW JSON。')
      await prepare()
      const next = independentPose(
        map,
        await json.text(),
        digest,
        original.naturalWidth,
        original.naturalHeight,
        kind,
      )
      if (!current()) return
      if (!primary) {
        try {
          await detect()
        } catch {
          /* A single-subject model may still return a view. */
        }
      }
      if (!current()) return
      secondary = next
      show(next)
      feedback.textContent = primary
        ? '已核对同一成图，可切换两次测量。报告保留两组数据。'
        : 'MediaPipe 无法完成对照。仅列本次 RTMW 复测。'
      status.scrollIntoView({ block: 'nearest' })
    } catch (e) {
      feedback.textContent =
        e instanceof SyntaxError ? '无法读取 JSON。' : e instanceof Error ? e.message : '文件读取失败。'
    } finally {
      busy(false)
    }
  }
}
