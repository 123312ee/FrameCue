import { frameSize } from './saved-view.ts'
import { safe, saveData, svgIcon as icon } from './assets.ts'
import { angles, poses, fields, ratios } from './catalog.ts'
import { matchingPose, option, type Recipe } from './engine.ts'
import { clamp, highPitch, initialOrbit } from './pose3d-rig.ts'
import { drapeWarning } from './pose3d-clothes.ts'
import { camera, cameraJoints, painter } from './pose3d-render.ts'
import { poseDocument, renderSkeleton } from './skeleton.ts'
import { poseScene } from './pose3d-scene.ts'
import { linePoseId } from './shisei.ts'
import { captureOrbit, type Orbit, type ViewSettings } from './orbit-shot.ts'

const yawStops = [
  [-90, '左侧'],
  [0, '正面'],
  [45, '斜侧'],
  [90, '右侧'],
  [180, '背面'],
] as const
const pitchStops = [
  [-11, '仰拍'],
  [0, '平视'],
  [21, '俯拍'],
  [90, '顶视'],
] as const
const group = (axis: string, items: ReadonlyArray<readonly [number, string]>) => `
<div class="pose-stops">${items.map(([n, t]) => `<button type="button" data-orbit="${axis}" value="${n}" aria-pressed="false">${axis === 'yaw' ? '<canvas width="116" height="156" aria-hidden="true"></canvas>' : ''}${t}</button>`).join('')}</div>`

function control(name: string, label: string, min: number, max: number) {
  return `<label class="pose-slider">
    <span>${label}</span><input type="range" min="${min}" max="${max}" data-view="${name}" aria-label="${label}">
    <span data-value="${name}"></span>
  </label>`
}
export function pose3dPanel(recipe: Recipe, preview = false, storedFrame = false) {
  const pose = recipe.custom.pose
  const title = pose?.name || poses[matchingPose(recipe)]?.name || '自由组合'
  const line = linePoseId(recipe)
  const note =
    drapeWarning(recipe) ||
    (line?.startsWith('U')
      ? '半身手势卡，下半身为示意。'
      : pose && !line
        ? '动作、支点和道具为示意。'
        : '服装与手势为示意。')
  const detail = [fields.build[recipe.parts.build].name, option(recipe, 'outfit').name]
  if (recipe.parts.prop) detail.push(fields.prop[recipe.parts.prop].name)
  return `<section class="popup pose-panel" aria-labelledby="pose-title">
  <div class="pop-head">
    ${preview ? `<button type="button" class="icon preview-return" data-do="pose-return" aria-label="返回上一步">${icon('arrow-left', 20)}</button>` : ''}
    <h2 id="pose-title">3D 动作预览</h2>
    <button type="button" class="primary minor pose-handoff" data-orbit="prepare" title="保留当前机位、平移和裁切，准备提示词和控制图" aria-label="按此视角出图">${icon('layers-3', 16)}<span>按此视角</span>出图</button>
    <button type="button" class="plain minor" data-orbit="reset">${icon('rotate-ccw', 15)}复位</button>
    <button type="button" class="icon" aria-label="关闭弹窗" data-do="close">${icon('x', 21)}</button>
  </div>
  <div class="pose-workspace">
    <div class="pose-stage">
      <canvas tabindex="0" autofocus aria-label="三维动作 · ${safe(title)}" aria-describedby="pose-keys">当前浏览器不支持画布。</canvas>
      <div class="pose-title"><strong>${safe(title)}</strong><span>${safe(detail.join(' · '))}</span></div>
      <div class="pose-hint" id="pose-keys">拖动旋转 · 双指或滚轮缩放<span> · 方向键转动，按住 Shift 平移，Home 复位</span></div>
      <div class="pose-legend" hidden><b>人物右侧</b><b>人物左侧</b></div>
      <div class="pose-depth-key" hidden>远<span aria-hidden="true"></span>近</div>
      <p class="pose-error" role="alert" hidden></p>
    </div>
    <div class="pose-tools">
      <div class="pose-mode">
        <button type="button" data-orbit="upper" aria-pressed="false" title="聚焦上半身">${icon('user-round', 16)}上身</button>
        <button type="button" data-orbit="move" aria-pressed="false">${icon('expand', 16)}平移</button>
        <button type="button" data-orbit="bones" aria-pressed="false">${icon('person-standing', 17)}骨架</button>
        <button type="button" data-orbit="depth" aria-pressed="false" title="显示相对深度图，越近越亮。可用下方导出按钮保存 PNG">${icon('layers-3', 16)}深度</button>
      </div>
      <div class="pose-format" role="group" aria-label="预览与导出画幅">
        <span>画幅</span>
        <div class="pose-stops">
          ${storedFrame ? '<button type="button" data-orbit="format" value="stored" aria-pressed="false" title="使用保存时的画幅">原画幅</button>' : ''}
          <button type="button" data-orbit="format" value="viewport" aria-pressed="true">当前视窗</button>
          <button type="button" data-orbit="format" value="selected" aria-pressed="false" title="预览和导出使用所选画幅">跟随 ${ratios[recipe.ratio]}</button>
        </div>
      </div>
      <div>${control('yaw', '环绕', -180, 180)}${group('yaw', yawStops)}</div>
      <div>${control('pitch', '俯仰', -40, 90)}${group('pitch', pitchStops)}</div>
      ${control('zoom', '缩放', 55, 300)}
      <div class="pose-data" role="group" aria-label="当前视角的 OpenPose 文件">
        <div class="pose-size"><span>导出 · 长边 1800 px</span><output aria-label="导出尺寸" aria-live="polite"></output></div>
        <button type="button" class="plain minor" data-orbit="joints" title="导出当前视角的 OpenPose COCO-18 关键点">${icon('file-json', 16)}关节 JSON</button>
        <button type="button" class="plain minor" data-orbit="map" title="导出当前视角的 OpenPose 控制图">${icon('person-standing', 16)}骨架 PNG</button>
      </div>
      <div class="pose-actions">
        <button type="button" class="primary" data-orbit="save">${icon('download')}<span>导出当前视角 PNG</span></button>
        ${preview ? `<button type="button" class="plain" data-do="pose-return">返回搭配</button>` : pose?.fixedAngle ? '' : `<button type="button" class="plain" data-apply></button>`}
        <p>${note}${preview ? '旋转和导出不改变创作台。' : pose?.fixedAngle ? '此卡机位已固定。' : '「按此视角出图」保留角度与裁切，不改原方案。'}</p>
      </div>
    </div>
  </div></section>`
}

// Fit the actual output rectangle inside the stage. Its matte is outside
// the canvas, so all three exports use the same picture area as the preview.
export function poseViewport(
  width: number,
  height: number,
  ratio?: number,
  fixed?: ViewSettings['size'],
) {
  const selected = ratio !== undefined
  const [a, b] = selected
    ? ratios[ratio].split(':').map(Number)
    : [Math.max(width, 1), Math.max(height, 1)]
  const { w, h } = fixed ?? frameSize(a, b)
  const fit = Math.min(Math.max(1, width - 14) / w, Math.max(1, height - 14) / h)
  return {
    w,
    h,
    screenW: selected || fixed ? w * fit : width,
    screenH: selected || fixed ? h * fit : height,
  }
}

const normalize = (degrees: number) =>
  degrees >= -180 && degrees <= 180 ? degrees : 180 - ((((180 - degrees) % 360) + 360) % 360)
export function closestAngle(pitch: number, level = 0) {
  const high = highPitch(level)
  return pitch > (90 + high) / 2 ? 3 : pitch >= (level + high) / 2 ? 1 : pitch < -5.5 ? 2 : 0
}
export function mountPose3d(
  modal: HTMLDialogElement,
  recipe: Recipe,
  notify: (s: string) => void,
  prepare: (o: Orbit) => void,
  restored?: ViewSettings,
) {
  const panel = modal.querySelector<HTMLElement>('.pose-panel')!
  const stage = panel.querySelector<HTMLElement>('.pose-stage')!
  const size = panel.querySelector<HTMLOutputElement>('.pose-size output')!
  const canvas = panel.querySelector<HTMLCanvasElement>('.pose-stage canvas')!
  const legend = panel.querySelector<HTMLElement>('.pose-legend')!
  const depthKey = panel.querySelector<HTMLElement>('.pose-depth-key')!
  const downloadLabel = panel.querySelector<HTMLElement>('[data-orbit="save"] span')!
  const hint = panel.querySelector<HTMLElement>('.pose-hint')!
  const apply = panel.querySelector<HTMLButtonElement>('[data-apply]')
  const inputs = Array.from(panel.querySelectorAll<HTMLInputElement>('[data-view]'))
  const buttons = Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-orbit]'))
  const { mesh, rig } = poseScene(recipe)
  const start = initialOrbit(rig, recipe.parts.angle)
  const level = initialOrbit(rig, 0).pitch
  const presetPitch = (b: HTMLButtonElement) => initialOrbit(rig, closestAngle(Number(b.value))).pitch
  for (const b of buttons)
    if (b.dataset.orbit === 'pitch') b.title = b.textContent + ' · ' + presetPitch(b) + '°'
  const startView = () => camera(start.yaw, start.pitch, rig.id?.startsWith('U'))
  let view = restored ? { ...restored.view } : startView()
  let follow = restored?.follow ?? false
  let fixed = restored?.size
  let box = poseViewport(stage.clientWidth, stage.clientHeight)
  function layout() {
    box = poseViewport(stage.clientWidth, stage.clientHeight, follow ? recipe.ratio : undefined, fixed)
    const framed = follow || !!fixed
    stage.classList.toggle('framed', framed)
    canvas.style.width = framed ? box.screenW + 'px' : ''
    canvas.style.height = framed ? box.screenH + 'px' : ''
    const text = box.w + ' × ' + box.h + ' px'
    if (size.value !== text) size.value = text
  }
  let bones = restored?.bones ?? false,
    depth = restored?.depth ?? false,
    move = restored?.move ?? false,
    frame = 0,
    settle = 0,
    fast = false,
    disposed = false,
    broken = false
  const cancel = new AbortController()
  const opts = { signal: cancel.signal }
  const pointers = new Map<number, { x: number; y: number }>()

  function problem() {
    broken = true
    const message = panel.querySelector<HTMLElement>('.pose-error')!
    message.textContent = '无法创建三维画布。请在支持 Canvas 的浏览器中重试。'
    message.hidden = false
    buttons.forEach((b) => (b.disabled = true))
    inputs.forEach((input) => (input.disabled = true))
    if (apply) apply.disabled = true
  }
  let paint: ReturnType<typeof painter>
  try {
    paint = painter(mesh, rig)
  } catch {
    problem()
    return () => cancel.abort()
  }
  function render() {
    frame = 0
    if (disposed || broken) return
    const { screenW: w, screenH: h } = box
    if (!w || !h) return
    // Fast drag frames, followed by a clean antialiased still. Bound pixel and
    // depth-buffer allocation even with high-DPI monitors or browser zoom.
    const k = fast
      ? Math.min(1, 510 / Math.max(w, h))
      : Math.min(Math.max(1, window.devicePixelRatio || 1), 1320 / Math.max(w, h))
    const width = Math.max(1, Math.round(k * w)),
      height = Math.max(1, Math.round(k * h))
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    try {
      paint(canvas, view, bones, !fast, depth)
    } catch {
      problem()
    }
  }

  function update(interactive = false) {
    if (broken || disposed) return
    view.yaw = normalize(view.yaw)
    view.pitch = clamp(view.pitch, -40, 90)
    view.zoom = clamp(view.zoom, 0.55, 3)
    view.panX = clamp(view.panX, -0.45, 0.45)
    view.panY = clamp(view.panY, -0.45, 0.45)
    inputs.forEach((el) => {
      const key = el.dataset.view as 'yaw' | 'pitch' | 'zoom'
      const val = Math.round(view[key] * (key === 'zoom' ? 100 : 1))
      el.value = String(val)
      el.style.setProperty(
        '--value',
        ((val - Number(el.min)) / (Number(el.max) - Number(el.min))) * 100 + '%',
      )
      const label = val + (key === 'zoom' ? '%' : '°')
      panel.querySelector('[data-value="' + key + '"]')!.textContent = label
      el.setAttribute('aria-valuetext', label)
    })
    const angle = closestAngle(view.pitch, level)
    for (const b of buttons) {
      const k = b.dataset.orbit
      if (k === 'yaw' || k === 'pitch')
        b.setAttribute(
          'aria-pressed',
          String(
            k === 'yaw'
              ? Math.round(view.yaw) === Number(b.value)
              : angle === closestAngle(Number(b.value)),
          ),
        )
      if (k === 'format')
        b.setAttribute(
          'aria-pressed',
          String(b.value === (fixed ? 'stored' : follow ? 'selected' : 'viewport')),
        )
      if (k === 'depth') b.setAttribute('aria-pressed', String(depth))
      if (k === 'upper') b.setAttribute('aria-pressed', String(view.upper))
      if (k === 'move' || k === 'bones')
        b.setAttribute('aria-pressed', String(k === 'move' ? move : bones))
    }
    stage.classList.toggle('moving', move)
    legend.hidden = !bones
    depthKey.hidden = !depth
    const label = depth ? '导出深度图 PNG' : '导出当前视角 PNG'
    if (downloadLabel.textContent !== label) downloadLabel.textContent = label
    hint.hidden =
      depth ||
      follow ||
      fixed !== undefined ||
      bones ||
      move ||
      view.zoom > 1.04 ||
      (canvas.clientHeight < 360 && (view.yaw !== start.yaw || view.pitch !== start.pitch))
    if (apply) {
      apply.dataset.do = 'pose-angle/' + angle
      apply.disabled = recipe.parts.angle === angle
      apply.textContent = (apply.disabled ? '当前机位 · ' : '应用机位 · ') + angles[angle].name
    }
    clearTimeout(settle)
    fast = interactive
    if (fast) settle = window.setTimeout(() => update(false), 145)
    if (!frame) frame = requestAnimationFrame(render)
  }

  function reset() {
    view = startView()
    move = bones = depth = false
    update()
  }
  function save(kind: 'joints' | 'map' | 'save') {
    try {
      const { w, h } = box
      const depthShot = depth && kind === 'save'
      let image: HTMLCanvasElement
      if (kind === 'save') {
        image = document.createElement('canvas')
        image.width = w
        image.height = h
        if (!paint(image, view, bones, !depthShot && !bones, depthShot))
          return notify('当前深度图中没有人台。请先复位或缩小视图。')
      } else {
        const points = cameraJoints(mesh, rig, view, w, h)
        if (!points.some((p) => p.v)) return notify('画面中没有可用的关节。请先复位或缩小视图。')
        const doc = poseDocument(points, w, h)
        if (kind === 'joints')
          return saveData(JSON.stringify(doc, null, 2), 'application/json', 'FrameCue-pose-3d.json')
        image = renderSkeleton(doc)
      }
      image.toBlob((blob) => {
        if (disposed) return
        if (blob)
          saveData(
            blob,
            'image/png',
            kind === 'map'
              ? 'FrameCue-openpose-3d.png'
              : depthShot
                ? 'FrameCue-depth-3d.png'
                : 'FrameCue-pose-3d.png',
          )
        else notify('浏览器无法导出这张 PNG。')
      }, 'image/png')
    } catch {
      notify('无法导出当前视角，请关闭其他大图后再试。')
    }
  }
  panel.addEventListener(
    'click',
    (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button[data-orbit]')
      if (!button || button.disabled) return
      switch (button.dataset.orbit) {
        case 'prepare': {
          const shot = captureOrbit(
            recipe,
            mesh,
            rig,
            { view, follow, bones, depth, move, ...(fixed ? { size: fixed } : {}) },
            box.w,
            box.h,
          )
          if (!shot) return notify('当前视窗里没有可用关节。请缩小画面或复位后再试。')
          prepare(shot)
          return
        }
        case 'reset':
          return reset()
        case 'yaw':
          view.yaw = Number(button.value)
          break
        case 'pitch':
          view.pitch = presetPitch(button)
          break
        case 'joints':
        case 'map':
        case 'save':
          return save(button.dataset.orbit)
        case 'format':
          follow = button.value === 'selected'
          fixed = button.value === 'stored' ? restored?.size : undefined
          layout()
          break
        case 'upper':
          view.upper = !view.upper
          view.zoom = 1
          view.panX = view.panY = 0
          break
        case 'depth':
          depth = !depth
          bones = false
          break
        case 'bones':
          bones = !bones
          depth = false
          break
        case 'move':
          move = !move
          break
      }
      update()
    },
    opts,
  )
  inputs.forEach((el) =>
    el.addEventListener(
      'input',
      () => {
        const key = el.dataset.view as 'yaw' | 'pitch' | 'zoom'
        view[key] = Number(el.value) / (key === 'zoom' ? 100 : 1)
        update(true)
      },
      opts,
    ),
  )

  function pan(dx: number, dy: number) {
    view.panX += dx / box.screenW
    view.panY += dy / box.screenH
  }
  stage.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || pointers.size >= 2) return
      canvas.classList.remove('keyboard')
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      stage.setPointerCapture(e.pointerId)
      stage.classList.add('dragging')
      canvas.focus({ preventScroll: true })
    },
    opts,
  )
  stage.addEventListener(
    'pointermove',
    (e) => {
      const from = pointers.get(e.pointerId)
      if (!from) return
      const x = e.clientX,
        y = e.clientY,
        dx = x - from.x,
        dy = y - from.y
      const other = Array.from(pointers.values()).find((p) => p !== from)
      if (other) {
        const old = Math.hypot(from.x - other.x, from.y - other.y)
        if (old > 5) view.zoom *= Math.hypot(x - other.x, y - other.y) / old
        pan(dx / 2, dy / 2)
      } else if (e.shiftKey || move) pan(dx, dy)
      else {
        view.yaw -= (dx * 270) / box.screenW
        view.pitch += (dy * 126) / box.screenH
      }
      pointers.set(e.pointerId, { x, y })
      update(true)
    },
    opts,
  )
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    stage.addEventListener(
      event,
      (e) => {
        if (pointers.delete(e.pointerId) && !pointers.size) {
          stage.classList.remove('dragging')
          update()
        }
      },
      opts,
    )
  }
  stage.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) return
      e.preventDefault()
      view.zoom *= Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 16 : 1), -140, 140) * 0.0019)
      update(true)
    },
    { ...opts, passive: false },
  )
  canvas.addEventListener(
    'keydown',
    (e) => {
      canvas.classList.add('keyboard')
      if (e.ctrlKey || e.metaKey || e.altKey) return
      switch (e.key) {
        case 'ArrowLeft':
        case 'ArrowRight': {
          const d = e.key === 'ArrowLeft' ? -1 : 1
          if (e.shiftKey || move) pan(15 * d, 0)
          else view.yaw += 10 * d
          break
        }
        case 'ArrowUp':
        case 'ArrowDown': {
          const d = e.key === 'ArrowUp' ? 1 : -1
          if (e.shiftKey || move) pan(0, -15 * d)
          else view.pitch += 5 * d
          break
        }
        case '+':
        case '=':
          view.zoom += 0.1
          break
        case '-':
          view.zoom -= 0.1
          break
        case 'Home':
        case '0':
          e.preventDefault()
          return reset()
        default:
          return
      }
      e.preventDefault()
      update(true)
    },
    opts,
  )

  // Small orientation thumbnails use the same geometry as the live surface.
  // Draw at most one per animation frame so gestures stay responsive on phones.
  const mini = Array.from(panel.querySelectorAll<HTMLCanvasElement>('[data-orbit="yaw"] canvas'))
  let next = 0,
    preview = 0
  const minis = () => {
    if (disposed || broken || next >= mini.length) return
    if (!pointers.size && !fast && mini[next].clientWidth) {
      const target = mini[next++]
      try {
        paint(target, camera(Number(target.parentElement!.getAttribute('value')), 6), false, true)
      } catch {
        return
      }
    }
    if (next < mini.length && mini[next].clientWidth) preview = requestAnimationFrame(minis)
  }
  const resize = new ResizeObserver(() => {
    layout()
    update()
    if (preview) cancelAnimationFrame(preview)
    preview = requestAnimationFrame(minis)
  })
  resize.observe(stage)
  layout()
  update()
  return () => {
    disposed = true
    cancel.abort()
    resize.disconnect()
    if (frame) cancelAnimationFrame(frame)
    if (preview) cancelAnimationFrame(preview)
    clearTimeout(settle)
    pointers.clear()
    canvas.width = canvas.height = 1
  }
}
