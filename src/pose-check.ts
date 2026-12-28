import { saveData, safe, svgIcon as icon } from './assets.ts'
import { paintIcons } from './icons.ts'
import type { Language } from './engine.ts'
import type { Point } from './observations.ts'
import type { PoseDocument } from './skeleton.ts'
import { editPoints } from './pose-mark.ts'
import {
  type PoseDifference,
  type PoseDifferencePoint,
  type TargetPoint,
  type Corrections,
  positionTargets,
  poseDifference,
} from './pose-difference.ts'
import { inspectPosition } from './vision.ts'
import { sourceSize } from './shot-guide.ts'

type Check = {
  target: PoseDocument
  sketch: HTMLCanvasElement
  photo: HTMLCanvasElement
  cache: WeakMap<HTMLCanvasElement, Point[][]>
  title: string
  lang: Language
  label: string
  valid: () => boolean
}
const percent = (v: number) => (100 * v).toFixed(1) + '%'
const colors = ['#ed5424', '#087f88']
const side = ['right', 'left']
const jointNames = ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle']
const edges = [
  [2, 5],
  [2, 3],
  [3, 4],
  [5, 6],
  [6, 7],
  [2, 8],
  [5, 11],
  [8, 11],
  [8, 9],
  [9, 10],
  [11, 12],
  [12, 13],
]
function instruction(p: PoseDifferencePoint, lang: Language) {
  const x = Math.round(p.tx * 100) + '%',
    y = Math.round(p.ty * 100) + '%'
  if (lang === 'zh')
    return `保持画幅、服装和其他肢体不变。以画面左上角为起点，把人物自身的${p.name}放在距左边约 ${x} 画宽、距上边约 ${y} 画高的位置。保持关节弯曲自然。`
  const j = p.id - 2
  const part = side[Math.floor(j / 3) % 2] + ' ' + jointNames[(j >= 6 ? 3 : 0) + (j % 3)]
  return `Keep the framing, clothing and other limbs unchanged. Place the subject's own ${part} about ${x} of the way across the frame from the left edge and ${y} down from the top. Keep the limb relaxed with a natural bend.`
}

// Keep the native framing on both sides. A portrait and a landscape photo
// must never appear registered simply by stretching one to fit the other.
function paint(
  canvas: HTMLCanvasElement,
  image: HTMLCanvasElement,
  report: PoseDifference | undefined,
  mode: 'target' | 'result' | 'both',
  active?: number,
  targets?: TargetPoint[],
) {
  const scale = 1440 / Math.max(image.width, image.height)
  const w = (canvas.width = Math.max(1, Math.round(image.width * scale)))
  const h = (canvas.height = Math.max(1, Math.round(image.height * scale)))
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, w, h)
  if (!report) return
  const pts: TargetPoint[] = targets ?? report.points
  const byId = new Map(pts.map((p) => [p.id, p]))
  const size = Math.min(16, Math.max(7, Math.min(w, h) / 83))
  ctx.lineCap = 'round'
  const line = (a: number, b: number, c: number, d: number, stroke: string, width: number) => {
    ctx.beginPath()
    ctx.moveTo(a, b)
    ctx.lineTo(c, d)
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    ctx.stroke()
  }
  const dot = (x: number, y: number, r: number, fill: string, stroke: string, border: number) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
    ctx.strokeStyle = stroke
    ctx.lineWidth = border
    ctx.stroke()
  }
  for (const ref of mode === 'both' ? [true, false] : [mode === 'target']) {
    const color = colors[ref ? 0 : 1]
    const pos = (pt: TargetPoint) => {
      if (ref) return [pt.tx * w, pt.ty * h]
      const p = report.points.find((a) => a.id === pt.id)!
      return [p.x * w, p.y * h]
    }
    if (mode === 'both' && ref) ctx.setLineDash([size * 1.35, size * 0.9])
    for (const [a, b] of edges) {
      const s = byId.get(a),
        t = byId.get(b)
      if (!s || !t) continue
      const [x, y] = pos(s),
        [z, k] = pos(t)
      line(x, y, z, k, '#ffffffbf', size * 0.68)
      line(x, y, z, k, color, size * 0.38)
    }
    ctx.setLineDash([])
    for (const p of pts) {
      const [x, y] = pos(p)
      if (active === p.id) {
        dot(x, y, size * 2.22, color + '35', '#ffffff', size * 0.49)
        dot(x, y, size * 2.22, 'transparent', color, size * 0.25)
      }
      if (ref) dot(x, y, size, 'white', color, size * 0.52)
      else dot(x, y, size * 0.81, color, 'white', size * 0.34)
    }
  }
  if (mode === 'both') {
    const current = report.points.find((p) => p.id === active)
    if (current && current.error > 0.024) {
      const ax = current.x * w,
        ay = current.y * h,
        bx = current.tx * w,
        by = current.ty * h
      line(ax, ay, bx, by, 'white', size * 0.6)
      ctx.setLineDash([size * 0.75, size * 0.5])
      line(ax, ay, bx, by, '#243139', size * 0.28)
      ctx.setLineDash([])
    }
  }
}

// Make the annotated proof reproducible without changing the photo on file.
// Export the active view explicitly. It never becomes a generation reference.
function proofCanvas(
  c: Check,
  report: PoseDifference,
  focus: number | undefined,
  images: HTMLCanvasElement[],
  source: string,
) {
  const horizontal = images.every((pic) => pic.width > pic.height * 1.05)
  const stack = horizontal && images.length === 2
  const stageWidth = stack
    ? Math.max(...images.map((pic) => pic.width))
    : images.reduce((sum, pic) => sum + pic.width, 0) + (images.length - 1) * 16
  const stageHeight = stack
    ? images.reduce((sum, pic) => sum + pic.height, 0) + 16
    : Math.max(...images.map((pic) => pic.height))
  const out = document.createElement('canvas')
  out.width = Math.max(940, stageWidth) + 80
  out.height = stageHeight + 246
  const ctx = out.getContext('2d')!
  ctx.fillStyle = '#f8f8f6'
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.fillStyle = '#242527'
  ctx.font = '600 32px sans-serif'
  ctx.fillText('动作校对    /    ' + c.title, 40, 54, out.width - 80)
  ctx.font = 'bold 24px sans-serif'
  ctx.fillStyle = '#c94317'
  ctx.fillText('○  组合预览', 40, 104)
  ctx.fillStyle = '#087981'
  ctx.fillText('●  ' + c.label, 255, 104)
  ctx.font = '23px sans-serif'
  ctx.fillStyle = '#434343'
  ctx.textAlign = 'right'
  ctx.fillText(
    '关节 ' +
      report.points.length +
      ' / ' +
      report.available +
      '     偏移中位数 ' +
      percent(report.median!),
    out.width - 40,
    104,
    out.width - 510,
  )
  let x = (out.width - stageWidth) / 2,
    y = 135
  for (const image of images) {
    ctx.drawImage(
      image,
      stack ? (out.width - image.width) / 2 : x,
      stack ? y : y + (stageHeight - image.height) / 2,
    )
    if (stack) y += image.height + 16
    else x += image.width + 16
  }
  ctx.textAlign = 'left'
  const pt = report.points.find((p) => p.id === focus)
  if (pt)
    ctx.fillText(
      `${pt.name}   ·   偏移 ${percent(pt.error)}     目标在左起 ${percent(pt.tx)}，上起 ${percent(pt.ty)}`,
      40,
      out.height - 62,
      out.width - 80,
    )
  ctx.fillStyle = '#66686b'
  ctx.font = '20px sans-serif'
  ctx.fillText(
    'FrameCue   /   ' + source + '   ·   按长边归一，左右以人物自身为准。请复核遮挡。',
    40,
    out.height - 24,
    out.width - 80,
  )
  return out
}

function layout(c: Check) {
  return `<section class="popup align-box">
    <header class="pop-head">
      <h2 id="align-title">${icon('scan-line', 20)}校对动作</h2>
      <span>${safe(c.title)}</span>
      <button type="button" data-align="save" class="plain minor" disabled>${icon('download', 16)}下载校对图</button>
      <button type="button" class="icon" data-align="close" autofocus aria-label="返回出图准备" title="返回出图准备">${icon('x')}</button>
    </header>
    <div class="align-main">
      <div class="align-stage">
        <div class="align-nav">
          <div class="align-legend"><span>组合预览</span><span>${safe(c.label)}</span></div>
          <div class="align-toggle" role="group" aria-label="预览方式"><button type="button" data-align="pair" aria-pressed="true">并排</button><button type="button" data-align="overlay" aria-pressed="false" disabled>叠加</button></div>
        </div>
        <div class="align-plots">
          <canvas role="img" aria-label="预览姿势与目标关节" data-image="target"></canvas>
          <canvas role="img" aria-label="成图与检测到的关节" data-image="photo"></canvas>
        </div>
        <div class="align-below"><div class="align-persons"></div><span class="align-tip">仅在本机分析，不上传照片。</span></div>
      </div>
      <aside class="align-side"><div class="align-loading" role="status"><strong>正在定位关节…</strong>首次需要读取本地姿势模型。可以随时返回。</div></aside>
    </div></section>`
}

function sourceLabel(report: PoseDifference, marks?: Corrections) {
  const marked = report.points.filter((p) => marks?.has(p.id)).length
  const skipped = Array.from(marks?.values() ?? []).filter((v) => v === null).length
  return `自动 ${report.points.length - marked} · 手动 ${marked}${skipped ? ' · 跳过 ' + skipped : ''}`
}
function reportView(report: PoseDifference, totalPeople: number, marks?: Corrections, failed = false) {
  const { points, median, available, aspectMismatch } = report
  const visible = points.length
  const ok = median !== null
  const note = aspectMismatch
    ? '两图画幅相差超过 3%。请先用同样的比例出图，再核对位置。'
    : available < 4
      ? '预览中可见的身体关节少于 4 个。请选择更完整的景别。'
      : !visible
        ? totalPeople
          ? '两图中没有可同时确认的关节。可以试试更完整的人像。'
          : failed
            ? '暂时无法定位关节。请手动标点，或检查浏览器的 WebGL 与模型文件。'
            : '未找到清晰的人物。可以手动标点，或换一张手脚可见的成图。'
        : !ok
          ? '可对照的关节少于 4 个，暂不计算整体偏移。'
          : ''
  const sorted = [...points].sort((a, b) => b.error - a.error)
  return `<section class="align-overview" role="status">
    <div><span>可核对关节</span><strong>${visible}<small> / ${available}</small></strong></div>
    <div><span>偏移中位数</span><strong>${ok ? percent(median!) : '—'}</strong></div>
    </section>
    <p class="align-note${note ? ' caution' : ''}">${note || '按画面长边计算偏移，数值越小表示位置越接近。左右以人物自身为准。'}</p>
    ${!aspectMismatch && available >= 4 ? `<div class="align-edit"><span>${sourceLabel(report, marks)}</span><button type="button" class="plain minor" data-align="edit">手动标点</button></div>` : ''}
    ${
      ok
        ? `<section class="align-detail" aria-live="polite"></section>
    <div class="align-key">选择关节高亮查看<span>偏移量</span></div><div class="align-joints" role="group" aria-label="按关节查看偏移">${sorted
      .map(
        (p) => `<button type="button" data-point="${p.id}" aria-pressed="false">
        <span>${p.name}${marks?.has(p.id) ? '<i class="marked" aria-label="手动标记">*</i>' : ''}</span><i><b style="width:${(Math.min(p.error / 0.15, 1) * 100).toFixed(1)}%"></b></i><span>${percent(p.error)}</span></button>`,
      )
      .join('')}</div>`
        : ''
    }
    <p class="align-limit">自动估计可能受遮挡影响。低置信度点不参与计算。这里只核对二维位置，不判断手指、面料和脸部。</p>`
}

function detail(p: PoseDifferencePoint, lang: Language) {
  const offsets = [
    Math.abs(p.dx) < 0.005 ? '' : `向${p.dx > 0 ? '左' : '右'}移 ${percent(Math.abs(p.dx))} 画宽`,
    Math.abs(p.dy) < 0.005 ? '' : `向${p.dy > 0 ? '上' : '下'}移 ${percent(Math.abs(p.dy))} 画高`,
  ]
    .filter(Boolean)
    .join('，')
  return `<div><strong>${p.name}</strong><span>目标在左起 ${percent(p.tx)}，上起 ${percent(p.ty)}</span></div>
    <p>${offsets ? '成图中的点可' + offsets + '。' : '已很接近预览位置。'}</p>
    <button type="button" class="plain minor" data-align="copy">${icon('copy', 15)}复制${lang === 'zh' ? '' : '英文'}修正词</button>
    <textarea class="align-prompt" aria-label="可手动复制的修正词" readonly hidden>${safe(instruction(p, lang))}</textarea>`
}

export async function openPoseCheck(c: Check) {
  const d = document.createElement('dialog')
  d.className = 'align-dialog'
  d.setAttribute('aria-labelledby', 'align-title')
  d.innerHTML = layout(c)
  const one = <T extends HTMLElement = HTMLElement>(q: string) => d.querySelector<T>(q)!
  const btn = (n: string) => one<HTMLButtonElement>('[data-align="' + n + '"]')
  const left = one<HTMLCanvasElement>('[data-image=target]'),
    right = one<HTMLCanvasElement>('[data-image=photo]')
  const plots = one('.align-plots')
  const panel = one('.align-side')
  let overlay = false
  let active: number | undefined
  let report: PoseDifference | undefined
  let people: Point[][] = []
  let person = 0
  let failed = false
  const corrections = new Map<number, Corrections>()
  const targets = positionTargets(c.target)
  const size = sourceSize(c.photo)
  let editing: ReturnType<typeof editPoints> | undefined
  const current = () => d.isConnected && d.open && c.valid()
  const draw = () => {
    plots.classList.toggle('single', overlay)
    left.hidden = overlay
    btn('overlay').setAttribute('aria-pressed', String(overlay))
    btn('pair').setAttribute('aria-pressed', String(!overlay))
    if (!overlay) paint(left, c.sketch, report, 'target', active)
    paint(right, c.photo, report, overlay ? 'both' : 'result', active)
  }
  const focus = (id?: number) => {
    active = id
    draw()
    const point = report?.points.find((p) => p.id === active)
    if (!point || !one('.align-detail')) return
    panel
      .querySelectorAll<HTMLElement>('[data-point]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.point === String(active))))
    one('.align-detail').innerHTML = detail(point, c.lang)
    paintIcons()
  }
  const select = (id: number) => {
    person = id
    const marks = corrections.get(person)
    report = poseDifference(c.target, people[id] ?? [], size.width, size.height, marks)
    panel.innerHTML = reportView(report, people.length, marks, failed)
    panel.scrollTop = 0
    const viable = report.median !== null
    if (!viable) overlay = false
    plots.classList.toggle('active', viable)
    btn('overlay').disabled = btn('save').disabled = !viable
    if (people.length > 1)
      one('.align-persons').innerHTML = people
        .map(
          (_, i) =>
            `<button type="button" class="plain minor" data-person="${i}" aria-pressed="${i === id}">人物 ${i + 1}</button>`,
        )
        .join('')
    one('.align-tip').textContent = !viable
      ? '可并排目测。照片和检测结果仅留在本页。'
      : people.length > 1
        ? '请先核对选中的人。'
        : '点选关节查看位置。两图保留原构图。'
    focus(viable ? [...report.points].sort((a, b) => b.error - a.error)[0]?.id : undefined)
  }
  const edit = () => {
    const marks = corrections.get(person) ?? new Map()
    const oldOverlay = overlay
    const oldHeading = btn('close').getAttribute('aria-label')!
    const enableEdit = (on: boolean) => {
      btn('close').title = on ? '取消标点' : oldHeading
      btn('close').setAttribute('aria-label', btn('close').title)
      d.classList.toggle('marking', on)
      one('.align-toggle').hidden = on
      one('.align-persons').hidden = on
      btn('save').disabled = on
    }
    enableEdit(true)
    overlay = false
    draw()
    editing = editPoints(panel, {
      targets,
      initial: marks,
      active,
      show: (next, id) => {
        const currentReport = poseDifference(
          c.target,
          people[person] ?? [],
          size.width,
          size.height,
          next,
        )
        paint(left, c.sketch, currentReport, 'target', id, targets)
        paint(right, c.photo, currentReport, 'result', id)
        one('.align-tip').textContent =
          '在右图点击人物的' + targets.find((p) => p.id === id)!.name + '，或输入百分比坐标。'
        return currentReport
      },
      done: (marks) => {
        editing = undefined
        enableEdit(false)
        if (marks) corrections.set(person, marks)
        overlay = oldOverlay
        select(person)
        btn('edit')?.focus({ preventScroll: true })
      },
    })
  }
  const clickPoint = (ev: MouseEvent, canvas: HTMLCanvasElement) => {
    if (editing) {
      const box = canvas.getBoundingClientRect()
      const x = ev.clientX - box.left,
        y = ev.clientY - box.top
      if (canvas === left) {
        const near = targets
          .map((p) => ({ id: p.id, d: Math.hypot(p.tx * box.width - x, p.ty * box.height - y) }))
          .sort((a, b) => a.d - b.d)[0]
        if (near?.d <= 26) editing.choose(near.id)
      } else if (x >= 0 && y >= 0 && x <= box.width && y <= box.height)
        editing.place({ x: x / box.width, y: y / box.height })
      return
    }
    if (!report || report.median === null) return
    const box = canvas.getBoundingClientRect()
    const x = ev.clientX - box.left,
      y = ev.clientY - box.top
    let best = 26,
      found: PoseDifferencePoint | undefined
    for (const p of report.points) {
      const dist = (a: number, b: number) => Math.hypot(a * box.width - x, b * box.height - y)
      const delta =
        canvas === left
          ? dist(p.tx, p.ty)
          : Math.min(dist(p.x, p.y), overlay ? dist(p.tx, p.ty) : Infinity)
      if (delta < best) {
        best = delta
        found = p
      }
    }
    if (found) {
      focus(found.id)
      one('.align-detail')?.scrollIntoView({ block: 'nearest' })
    }
  }
  left.onclick = (e) => clickPoint(e, left)
  right.onclick = (e) => clickPoint(e, right)
  d.onclick = async (e) => {
    if (e.target === d) {
      if (editing) return editing.cancel()
      d.close()
      return
    }
    const b = (e.target as Element).closest<HTMLButtonElement>('button')
    if (!b || b.disabled) return
    const { align, point, person: which } = b.dataset
    if (align === 'close') {
      if (editing) return editing.cancel()
      d.close()
    }
    if (align === 'edit' && report && !editing) {
      edit()
      return
    }
    if (align === 'overlay' || align === 'pair') {
      overlay = align === 'overlay'
      draw()
    }
    if (point) {
      focus(Number(point))
      if (e.detail) one('.align-detail')?.scrollIntoView({ block: 'nearest' })
    }
    if (align === 'save' && !editing && report?.median != null) {
      b.disabled = true
      const suffix = overlay ? 'overlay' : 'pair'
      try {
        const output = proofCanvas(
          c,
          report,
          active,
          overlay ? [right] : [left, right],
          sourceLabel(report, corrections.get(person)),
        )
        const data = await new Promise<Blob | null>((f) => output.toBlob(f, 'image/png'))
        if (!data) throw Error()
        if (current()) saveData(data, 'image/png', 'FrameCue-check-' + suffix + '.png')
      } catch {
        if (current()) one('.align-tip').textContent = '校对图暂时无法保存，请稍后再试。'
      } finally {
        if (current()) b.disabled = !!editing || !report || report.median === null
      }
    }
    if (which) {
      select(Number(which))
      one('[data-person="' + which + '"]')?.focus({ preventScroll: true })
    }
    if (align === 'copy') {
      const field = one<HTMLTextAreaElement>('.align-prompt')
      try {
        await navigator.clipboard.writeText(field.value)
        if (b.isConnected) b.textContent = '已复制修正词'
      } catch {
        if (!b.isConnected) return
        field.hidden = false
        field.focus()
        field.select()
        b.textContent = '请手动复制'
      }
    }
  }
  d.oncancel = (e) => {
    if (editing) {
      e.preventDefault()
      editing.cancel()
    }
  }
  d.onclose = () => d.remove()
  d.ondragover = d.ondrop = (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }
  d.onpaste = (e) => e.stopPropagation()
  document.body.append(d)
  d.showModal()
  paintIcons()
  try {
    draw()
    // A missing crop or incompatible aspect ratio cannot be rectified by
    // invoking a heavier model. Keep the unmodified pair for visual review.
    const basic = poseDifference(c.target, [], size.width, size.height)
    if (basic.aspectMismatch || basic.available < 4) {
      select(0)
      return
    }
    const known = c.cache.get(c.photo)
    people = known ?? (await inspectPosition(c.photo, current))
    if (!current()) return
    if (!known) c.cache.set(c.photo, people)
    select(0)
  } catch {
    if (current()) {
      failed = true
      select(0)
    }
  }
}
