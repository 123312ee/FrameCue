import { saveData } from './assets.ts'
import { paintIcons } from './icons.ts'
import type { Recipe } from './engine.ts'
import { poseRig, type Rig } from './pose3d-rig.ts'
import { projectMesh, type Camera, type FrozenSensor } from './pose3d-render.ts'
import type { Mesh } from './pose3d-mesh.ts'
import { add, clamp, dot, mix, mul, type V } from './rig-vectors.ts'
import {
  isArm,
  isLeg,
  digits,
  fingerDials,
  mirrorEdits,
  otherPart,
  resetPart,
  setDials,
  sections,
  isFinger,
  curlOf,
  type Dials,
  type RigPart,
  type RigEdits,
} from './rig-edits.ts'
import { chain, dragVector, flexion, moveEnd, setFlexion, setPole } from './rig-solve.ts'
import { baseline, clearAdjustments, gestureFile, readGesture, withEdits } from './rig-import.ts'
import { controlsFor, markName, names, range, type Control } from './rig-controls.ts'
import { mountGallery } from './rig-gallery.ts'
import { selectedHand } from './rig-hand-presets.ts'

type Setup = {
  panel: HTMLElement
  canvas: HTMLCanvasElement
  stage: HTMLElement
  initial: Recipe
  signal: AbortSignal
  change: (current: Recipe, live: boolean, switched: boolean) => void
  apply?: (current: Recipe) => void
  isolate: (point?: V) => void
  notify: (message: string) => void
}
type Frame = ReturnType<typeof projectMesh>
type Drag = {
  pointer: number
  part: RigPart
  joint: number
  x: number
  y: number
  saved: Recipe
  position: V
  frame: Frame
  changed: boolean
}
const getPoint = (rig: Rig, part: RigPart, joint: number) => {
  if (part === 'body') return rig.root
  if (part === 'face') return add(rig.head, mul(rig.face[1], 8.7))
  return chain(rig, part)[joint]
}
const marks = sections.flatMap((part) =>
  (isArm(part) || isLeg(part) ? [0, 1, 2] : [0]).map((index) => ({ part, index })),
)

export function mountRigEditor({
  panel,
  canvas,
  stage,
  signal,
  initial,
  change,
  apply,
  notify,
  isolate,
}: Setup) {
  const opts = { signal }
  const tools = panel.querySelector<HTMLElement>('.pose-tools')!
  const el = panel.querySelector<HTMLElement>('.rig-editor')!
  const camera = panel.querySelector<HTMLElement>('.rig-camera')!
  const controls = el.querySelector<HTMLElement>('.rig-controls')!
  const readout = el.querySelector<HTMLElement>('.rig-reading')!
  const status = el.querySelector<HTMLElement>('.rig-warning')!
  const overlay = stage.querySelector<HTMLElement>('.rig-handles')!
  const hint = stage.querySelector<HTMLElement>('.rig-hint')!
  const inspect = stage.querySelector<HTMLElement>('.rig-inspect')!
  const svg = overlay.querySelector('svg')!
  const load = el.querySelector<HTMLInputElement>('[data-rig-file]')!
  const tool = (key: string) => panel.querySelector<HTMLButtonElement>(`button[data-rig="${key}"]`)!
  const undo: Recipe[] = [],
    redo: Recipe[] = []
  let current = initial,
    active = false,
    part: RigPart = 'leftArm',
    fine = false
  let historyField: Control | undefined
  let geometry: Frame | undefined, frozen: FrozenSensor | undefined
  let drag: Drag | undefined,
    lastRig = poseRig(initial),
    notice = ''
  let selection = 'leftArm/2'
  let guides = true,
    focused = false
  let previousGuides: boolean | undefined
  let fileEpoch = 0
  const dirty = () => current !== initial
  const selected = () => current.rig?.[part] || {}
  const closed = () => current.custom.pose?.view === 'closed' && !current.custom.pose.headEdited
  const locked = () => !!selected().locked
  const applyCurrent = () => apply?.(current)
  const gallery = mountGallery({
    el,
    signal,
    current: () => current,
    part: () => part,
    change: (recipe) => update(recipe, true),
    mode: (shelf, side) => {
      if (shelf) {
        if (previousGuides === undefined) {
          previousGuides = guides
          guides = false
        }
        if (side) {
          selection = side + '/2'
          choose(side, true)
          if (focused) inspectPart()
        } else if (focused) {
          focused = false
          inspectPart()
        }
      } else {
        guides = previousGuides ?? guides
        previousGuides = undefined
        choose(part, fine)
      }
      showTools()
    },
  })
  function showTools() {
    inspect.hidden = !active
    overlay.hidden = hint.hidden = !active || !guides
    tool('guide').setAttribute('aria-pressed', String(guides))
    tool('isolate').setAttribute('aria-pressed', String(focused))
    tool('isolate').querySelector('span')!.textContent = focused ? '原景' : '特写'
  }
  function resetFocus() {
    focused = false
    showTools()
  }
  function inspectPart() {
    const point =
      part === 'face'
        ? lastRig.head
        : part === 'body'
          ? mix(lastRig.collar, lastRig.root)
          : isArm(part)
            ? lastRig.arms[part === 'leftArm' ? 1 : 0].palm
            : chain(lastRig, part)[2]
    isolate(focused ? point : undefined)
    showTools()
  }
  function message(text = '') {
    notice = text
    status.textContent = [notice, ...(lastRig.cautions || [])].filter(Boolean).join(' ')
    status.hidden = !status.textContent
  }
  function read(key: Control) {
    if (key === 'bend') return isArm(part) || isLeg(part) ? flexion(chain(lastRig, part)) : 0
    if (isFinger(key)) return curlOf(selected(), key as (typeof digits)[number])
    return selected()[key] || 0
  }
  function refresh() {
    gallery.refresh()
    const touch = controls.querySelector<HTMLSelectElement>('[data-touch]')
    if (touch) touch.value = String(selected().touch || 0)
    tool('undo').disabled = undo.length === 0
    tool('redo').disabled = redo.length === 0
    tool('part').disabled = !current.rig?.[part]
    tool('all').disabled = !current.rig
    tool('apply').disabled =
      !apply || (!dirty() && !current.rig && !panel.querySelector('[data-do="pose-return"]'))
    tool('mirror').setAttribute('aria-pressed', String(!!current.rig?.mirror))
    for (const button of el.querySelectorAll<HTMLButtonElement>('[data-section]')) {
      const key = button.dataset.section as RigPart
      button.setAttribute('aria-pressed', String(key === part))
      button.classList.toggle('changed', !!current.rig?.[key])
    }
    for (const button of el.querySelectorAll<HTMLButtonElement>('[data-shape]')) {
      const d = selected()
      const checked =
        Number(button.dataset.shape) === (d.shape || 0) && !fingerDials.some((f) => d[f] !== undefined)
      button.setAttribute('aria-pressed', String(checked))
    }
    const lock = tool('lock')
    if (lock) {
      lock.setAttribute('aria-pressed', String(locked()))
      lock.querySelector('span')!.textContent = locked() ? '脚踝已锁定 · 解锁' : '锁定脚踝位置'
    }
    for (const slider of controls.querySelectorAll<HTMLInputElement>('input[data-dial]')) {
      const key = slider.dataset.dial as Control
      const number = controls.querySelector<HTMLInputElement>(`[data-number="${key}"]`)!
      const value = Math.round(read(key))
      slider.value = String(value)
      if (document.activeElement !== number) number.value = String(value)
      slider.disabled = number.disabled = locked() && key !== 'twist'
      const [min, max] = range(part, key)
      slider.style.setProperty('--value', clamp((value - min) / (max - min), 0, 1) * 100 + '%')
    }
    const info =
      isArm(part) || isLeg(part)
        ? (isArm(part) ? '屈肘 ' : '屈膝 ') + Math.round(flexion(chain(lastRig, part))) + '°'
        : part === 'face'
          ? '头部与目光分开调整'
          : '重心与肩线分开调整'
    const preset = isArm(part) ? selectedHand(selected()) : undefined
    readout.textContent = '人物' + names[part] + ' · ' + info + (preset ? ' · ' + preset.name : '')
    panel.classList.toggle('rig-modified', dirty())
    message(notice)
  }
  function choose(next: RigPart, showFine = false) {
    part = next
    fine = showFine
    historyField = undefined
    controls.innerHTML = controlsFor(part, fine, closed())
    paintIcons()
    refresh()
    tools.scrollTop = 0
    if (geometry) draw(geometry, lastRig)
  }
  function switchMode(edit: boolean) {
    if (active === edit) return
    active = edit
    camera.hidden = active
    el.hidden = !active
    showTools()
    panel.classList.toggle('rig-on', active)
    tool('camera').setAttribute('aria-pressed', String(!active))
    tool('edit').setAttribute('aria-pressed', String(active))
    tools.scrollTop = 0
    geometry = undefined
    historyField = undefined
    if (active) {
      choose(part, fine)
      if (gallery.active) gallery.render()
    } else gallery.cancel()
    change(current, false, true)
  }
  function update(next: Recipe, record: boolean, live = false) {
    const wasClosed = closed()
    if (record) {
      undo.push(current)
      if (undo.length > 75) undo.shift()
      redo.length = 0
    }
    current = next
    notice = ''
    lastRig = poseRig(next)
    if (wasClosed !== closed() && part === 'face') choose(part, fine)
    else refresh()
    if (geometry && drag) draw(geometry, lastRig)
    change(current, live, false)
  }
  function changeEdits(edits: RigEdits | undefined, record = true, live = false) {
    if (JSON.stringify(current.rig) !== JSON.stringify(edits))
      update(edits ? withEdits(current, edits) : clearAdjustments(current), record, live)
  }
  function step(again = false) {
    const from = again ? redo : undo,
      to = again ? undo : redo
    const target = from.pop()
    if (!target) return
    to.push(current)
    historyField = undefined
    const reflected = !!target.rig?.mirror !== !!current.rig?.mirror
    update(target, false)
    if (reflected && otherPart[part] !== part) {
      selection = otherPart[part] + '/' + selection.split('/')[1]
      choose(otherPart[part], fine)
      if (focused) inspectPart()
    }
  }
  function dial(key: Control, value: number, live: boolean) {
    if (!Number.isFinite(value) || (locked() && key !== 'twist')) return
    const [low, high] = range(part, key)
    value = clamp(value, low, high)
    const ed =
      key === 'bend'
        ? isArm(part) || isLeg(part)
          ? setFlexion(current.rig, part, chain(lastRig, part), baseline(current, part), value)
          : current.rig
        : setDials(current.rig, part, { [key]: value })
    changeEdits(ed, key !== historyField, live)
    historyField = key
  }
  controls.addEventListener(
    'input',
    (e) => {
      const input = e.target as HTMLInputElement
      const key = input.dataset.dial as Control
      if (key) dial(key, input.valueAsNumber, true)
    },
    opts,
  )
  controls.addEventListener(
    'change',
    (e) => {
      const input = e.target as HTMLInputElement
      if (input.hasAttribute('data-touch')) return dial('touch', Number(input.value), false)
      const key = input.dataset.number as Control
      if (key) {
        dial(key, input.valueAsNumber, false)
        input.value = String(Math.round(read(key)))
      }
      historyField = undefined
      change(current, false, false)
    },
    opts,
  )
  controls.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Enter' && (e.target as HTMLInputElement).dataset.number) {
        e.preventDefault()
        ;(e.target as HTMLInputElement).blur()
      }
    },
    opts,
  )
  panel.addEventListener(
    'keydown',
    (e) => {
      if (
        !active ||
        drag ||
        !(e.metaKey || e.ctrlKey) ||
        ['number', 'search'].includes((e.target as HTMLInputElement).type)
      )
        return
      const k = e.key.toLowerCase()
      if (k !== 'z' && k !== 'y') return
      e.preventDefault()
      step(k === 'y' || e.shiftKey)
    },
    opts,
  )
  panel.addEventListener(
    'click',
    (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>('button')
      if (!b || b.disabled || drag) return
      historyField = undefined
      if (b.dataset.section) {
        const key = b.dataset.section as RigPart
        selection = key + '/' + (isArm(key) || isLeg(key) ? 2 : 0)
        choose(key)
        if (focused) inspectPart()
        return
      }
      if (b.dataset.shape) {
        const d: Dials = { shape: Number(b.dataset.shape) }
        for (const k of fingerDials) d[k] = undefined
        return changeEdits(setDials(current.rig, part, d))
      }
      switch (b.dataset.rig) {
        case 'edit':
          return switchMode(true)
        case 'camera':
          return switchMode(false)
        case 'isolate':
          focused = !focused
          return inspectPart()
        case 'guide':
          guides = !guides
          return showTools()
        case 'detail':
          return choose(part, true)
        case 'position':
          return choose(part)
        case 'apply':
          return applyCurrent()
        case 'undo':
          return step()
        case 'redo':
          return step(true)
        case 'mirror':
          selection = otherPart[part] + '/' + selection.split('/')[1]
          changeEdits(mirrorEdits(current.rig))
          choose(otherPart[part], fine)
          if (focused) inspectPart()
          return
        case 'lock': {
          if (!isLeg(part)) return
          const key = part
          const next = locked()
            ? current.rig
            : moveEnd(current.rig, key, baseline(current, key), chain(lastRig, key)[2])
          return changeEdits(setDials(next, key, { locked: locked() ? 0 : 1 }))
        }
        case 'part':
          return changeEdits(resetPart(current.rig, part))
        case 'all':
          return changeEdits(undefined)
        case 'load':
          load.value = ''
          return load.click()
        case 'export':
          try {
            saveData(gestureFile(current), 'application/json', 'FrameCue-gesture.json')
          } catch (error) {
            message(error instanceof Error ? error.message : '无法保存动作。')
          }
          return
      }
    },
    opts,
  )
  async function importFile(f: File) {
    const epoch = ++fileEpoch,
      base = current
    try {
      if (f.size > 256 * 1024) throw Error('请选择小于 256 KB 的动作文件。')
      const data = JSON.parse(await f.text())
      if (signal.aborted || epoch !== fileEpoch || current !== base) return
      const result = readGesture(current, data)
      update(result.recipe, true)
      message(
        result.estimated
          ? '已用可见肢体估算动作。深度沿用原姿势的朝向，请侧看确认。'
          : '已载入动作，人物与搭配保持不变。',
      )
    } catch (error) {
      if (signal.aborted || epoch !== fileEpoch) return
      message(
        error instanceof SyntaxError
          ? '文件不是有效的 JSON。'
          : error instanceof Error
            ? error.message
            : '无法读取动作。',
      )
    }
  }
  load.addEventListener(
    'change',
    () => {
      const f = load.files?.[0]
      if (f) void importFile(f)
    },
    opts,
  )
  panel.addEventListener(
    'drop',
    (e) => {
      const f = e.dataTransfer?.files[0]
      if (!active || !f || !f.name.toLowerCase().endsWith('.json')) return
      e.stopPropagation()
      e.preventDefault()
      document.body.classList.remove('dragging')
      void importFile(f)
    },
    opts,
  )

  function draw(pr: Frame, r: Rig) {
    const coords = (p: V) =>
      pr
        .project(p)
        .slice(0, 2)
        .map((x) => x.toFixed(2))
        .join(' ')
    const lines = sections
      .map((k) => {
        const points = isArm(k)
          ? [r.collar, ...chain(r, k)]
          : isLeg(k)
            ? [r.root, ...chain(r, k)]
            : k === 'body'
              ? [r.root, r.collar]
              : []
        return points.length
          ? `<path class="${k === part ? 'focus' : ''}" d="M${points.map(coords).join('L')}"/>`
          : ''
      })
      .join('')
    const dots = marks.map(({ part: key, index }) => {
      const id = key + '/' + index
      const active = id === selection
      const name = markName(key, index)
      const side = key.startsWith('left') ? 'left' : key.startsWith('right') ? 'right' : 'center'
      const pinned = index === 2 && r.edits?.[key]?.locked
      return `<g transform="translate(${coords(getPoint(r, key, index))})" class="joint-${side} ${active ? 'picked' : ''} ${pinned ? 'pinned' : ''}" data-joint="${id}" aria-label="人物${name}"><title>${name}${pinned ? ' · 脚踝已锁定' : ''}</title>
       <circle class="hit" r="12"></circle><circle class="dot" r="${index === 2 || active ? 6.5 : 4.5}"></circle>
       ${active ? '<circle class="ring" r="10"></circle>' : ''}
       ${pinned ? '<rect x="-2" y="-2" width="4" height="4" fill="white"/>' : ''}
      </g>`
    })
    svg.innerHTML = lines + dots.join('')
  }
  function redraw(mesh: Mesh, r: Rig, view: Camera) {
    // During a drag update() already draws the handles with the frozen
    // projection, so reprojecting the entire mesh here would do it twice.
    if (!active || drag) return
    const { width: w, height: h } = canvas.getBoundingClientRect()
    if (!w || !h) return
    overlay.style.width = w + 'px'
    overlay.style.height = h + 'px'
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
    geometry = projectMesh(mesh, r, view, w, h, frozen)
    draw(geometry, r)
  }
  function start(e: PointerEvent) {
    if (inspect.contains(e.target as Node)) return true
    if (!active || !geometry || e.button !== 0) return false
    if (drag) return true
    const marker = (e.target as Element).closest<SVGGElement>('[data-joint]')
    if (!marker) return false
    if (gallery.active) gallery.show()
    const [key, no] = marker.dataset.joint!.split('/')
    const joint = Number(no),
      selectedPart = isLeg(key as RigPart) && joint === 0 ? 'body' : (key as RigPart)
    selection = marker.dataset.joint!
    if (selectedPart !== part || (fine && joint !== 2)) choose(selectedPart)
    if (locked() && joint === 2) {
      notify('请先在面板中解锁这只脚。')
      return true
    }
    e.preventDefault()
    const position = getPoint(lastRig, part, joint)
    const [x, y] = geometry.project(lastRig.root)
    const rect = canvas.getBoundingClientRect()
    frozen = {
      root: lastRig.root,
      x: x / rect.width,
      y: y / rect.height,
      scale: geometry.scale / rect.height,
    }
    drag = {
      pointer: e.pointerId,
      part,
      joint,
      x: e.clientX,
      y: e.clientY,
      saved: current,
      position,
      frame: geometry,
      changed: false,
    }
    stage.setPointerCapture(e.pointerId)
    stage.classList.add('rig-drag')
    canvas.focus({ preventScroll: true })
    hint.textContent =
      '人物' + markName(part, joint) + (joint === 1 ? ' · 围绕手腕或脚踝旋转' : ' · 松开查看精细模型')
    draw(geometry, lastRig)
    return true
  }
  function move(e: PointerEvent) {
    if (!drag || drag.pointer !== e.pointerId) return false
    const { frame, position, x, y, part: key, joint, saved } = drag
    const dx = e.clientX - x,
      dy = e.clientY - y
    if (!drag.changed && Math.hypot(dx, dy) < 2) return true
    const scale = frame.scale * frame.project(position)[2]
    const [u, v] = frame.basis
    const delta = dragVector(u, v, dx, dy, scale)
    const target = add(position, delta)
    const r = poseRig(saved)
    const d = saved.rig?.[key] || {}
    let ed = saved.rig
    if (key === 'face')
      ed = setDials(ed, key, { yaw: (d.yaw || 0) + dx * 0.65, tilt: (d.tilt || 0) + dy * 0.6 })
    else if (key === 'body') {
      const q = ed?.body || {}
      ed = setDials(ed, 'body', {
        shift: (q.shift || 0) + delta[0],
        sink: (q.sink || 0) - delta[1],
        sway: (q.sway || 0) + delta[2],
      })
    } else if (joint === 2) ed = moveEnd(ed, key, baseline(saved, key), target)
    else if (joint === 1) ed = setPole(ed, key, chain(r, key), target)
    else if (isArm(key))
      ed = setDials(ed, key, {
        lift: (d.lift || 0) + dot(delta, r.body[1]),
        ahead: (d.ahead || 0) + dot(delta, r.body[2]),
      })
    const before = current
    changeEdits(ed, !drag.changed, true)
    if (before !== current) drag.changed = true
    return true
  }
  function end(e: PointerEvent) {
    if (!drag || drag.pointer !== e.pointerId) return false
    if (e.type === 'pointercancel' && drag.changed) step()
    frozen = undefined
    drag = undefined
    stage.classList.remove('rig-drag')
    hint.textContent = '拖动腕踝调位置 · 拖动肘膝调朝向 · 空白处旋转'
    change(current, false, false)
    return true
  }
  return {
    start,
    move,
    end,
    redraw,
    resetFocus,
    get editing() {
      return active
    },
    get sensor() {
      return frozen
    },
    get changed() {
      return dirty()
    },
  }
}
