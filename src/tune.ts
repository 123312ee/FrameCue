import { fields, partNames } from './catalog.ts'
import { type Recipe } from './engine.ts'
import { poseRig } from './pose3d-rig.ts'
import { chain, flexion, setFlexion } from './rig-solve.ts'
import { baseline, withEdits } from './rig-import.ts'
import {
  type Dial,
  type RigPart,
  dials,
  limits,
  setDials,
  isLeg,
  isArm,
  isFinger,
  curlOf,
  handNames,
  fingerDials,
} from './rig-edits.ts'
import { regionNames } from './mixes.ts'
import { select, btn, mini, panel, $ } from './ui.ts'
import {
  pieceOptions,
  type OptionKey,
  designFor,
  type Piece,
  currentCloset,
  type ClosetSlot,
} from './closet.ts'
import { piecePreview, texturePreview } from './closet-art.ts'
import { closetMaterials, palette } from './closet-materials.ts'
import { safe } from './assets.ts'
const labels: Record<Dial | string, string> = {
  dx: '左右',
  dy: '高低',
  dz: '前后',
  twist: '关节转向',
  yaw: '左右转动',
  tilt: '前倾后仰',
  roll: '侧倾',
  gazeX: '视线左右',
  gazeY: '视线上下',
  shift: '横移重心',
  sink: '重心下沉',
  sway: '躯干前后',
  pelvis: '转胯',
  hipRoll: '胯部倾斜',
  lift: '抬肩',
  ahead: '肩部前后',
  locked: '脚踝固定',
  shape: '手势',
  thumb: '拇指',
  index: '食指',
  middle: '中指',
  ring: '无名指',
  little: '小指',
  splay: '指缝',
  thumbYaw: '拇指方向',
  opposition: '拇指内收',
  touch: '拇指接触',
  bend: '弯曲角度',
}
export function jointControls(r: Recipe, part: RigPart, pins: boolean) {
  const d = r.rig?.[part] ?? {}
  const mirrored = !!r.rig?.mirror !== (r.custom.pose?.view === 'back')
  const field =
    part === 'face'
      ? 'head'
      : part === 'body'
        ? 'torso'
        : isLeg(part)
          ? 'legs'
          : (part === 'rightArm') !== mirrored
            ? 'left'
            : 'right'
  const limb = isLeg(part) || isArm(part)
  const slider = (axis: string, lo: number, hi: number, value: number) =>
    '<label class="slider"><span>' +
    labels[axis] +
    '</span><input type="range" aria-label="' +
    labels[axis] +
    '" data-dial="' +
    axis +
    '" min="' +
    lo +
    '" max="' +
    hi +
    '" value="' +
    Math.round(value) +
    '"><output>' +
    Math.round(value) +
    '</output></label>'
  const controls = dials[part].map((key) => {
    if (key === 'locked')
      return btn('foot', d.locked ? '解锁脚踝' : '固定脚踝', d.locked ? 'Lock' : 'LockOpen', 'plain')
    if (key === 'shape') return select('dial:shape', '手势', handNames, d.shape ?? 0)
    if (key === 'touch')
      return select('dial:touch', '拇指接触', ['无', '食指', '中指', '无名指', '小指'], d.touch ?? 0)
    const v = isFinger(key) ? curlOf(d, key as 'index') : (d[key] ?? 0)
    const [lo, hi] = limits(part, key)
    return slider(key, lo, hi, v)
  })
  const bend = limb ? slider('bend', 3, isArm(part) ? 148 : 151, flexion(chain(poseRig(r), part))) : ''
  return (
    '<div class="controls tune"><div class="line">' +
    select('joint', '调整部位', regionNames, part) +
    mini('mirror', '镜像全身', 'FlipHorizontal2') +
    '</div>' +
    btn(
      'pins',
      pins ? '隐藏画面上的拖动点' : '在画面上拖动关节',
      'Move3D',
      pins ? 'subtle' : 'secondary',
    ) +
    '<p class="caption">左右按人物自身区分。拖动腕踝调整位置，拖动肘膝改变弯曲方向。</p>' +
    select(
      'part:' + field,
      partNames[field],
      fields[field].map((v) => v.name),
      r.parts[field],
    ) +
    bend +
    controls.join('') +
    '<div class="line">' +
    btn('resetPart', '还原部位', 'RotateCcw', 'plain') +
    btn('clearPose', '清除微调', undefined, 'plain') +
    '</div></div>'
  )
}
export function tune(r: Recipe, part: RigPart, axis: Dial | 'bend', v: number) {
  if (isLeg(part) && r.rig?.[part]?.locked && axis !== 'locked') throw Error('请先解锁脚踝')
  if (axis === 'bend') {
    if (!isArm(part) && !isLeg(part)) return r
    return withEdits(r, setFlexion(r.rig, part, chain(poseRig(r), part), baseline(r, part), v))
  }
  const clear = axis === 'shape' ? Object.fromEntries(fingerDials.map((k) => [k, undefined])) : {}
  return withEdits(r, setDials(r.rig, part, { ...clear, [axis]: v }))
}
const properties: Record<OptionKey, string> = {
  fit: '版型',
  neck: '领口',
  sleeve: '袖型',
  length: '长度',
  pattern: '图案',
  sheen: '光泽',
  style: '风格',
  wear: '穿法',
  hem: '边缘',
}
const materialNames = Object.fromEntries(closetMaterials.map((x) => [x.id, x.name]))
export function editPiece(r: Recipe, k: ClosetSlot) {
  const c = currentCloset(r)
  if (c.locks.includes(k)) throw Error('请先解锁这件单品')
  const p = c.pieces[k]!
  const d = designFor(p)
  const rows: OptionKey[] = ['pattern', 'sheen', 'style', 'hem']
  if (['top', 'bottom', 'dress', 'outer'].includes(k)) rows.unshift('fit', 'length')
  if (k === 'top' || k === 'outer' || k === 'dress') rows.unshift('neck', 'sleeve')
  if (k === 'top' || k === 'outer') rows.unshift('wear')
  panel(
    d.name,
    '<div id="sample"></div><div id="piece-form" class="controls">' +
      '<label class="color">颜色 <input aria-label="自定义颜色" data-key="color" type="color" value="' +
      p.color +
      '"></label>' +
      '<div class="colors">' +
      palette
        .map(
          ([color, name]) =>
            '<button data-act="dye:' +
            color +
            '" style="background:' +
            color +
            '" title="' +
            name +
            '" aria-label="' +
            name +
            '"></button>',
        )
        .join('') +
      '</div>' +
      select('fabric', '面料', materialNames, p.fabric) +
      rows
        .map((key) =>
          select(
            key,
            properties[key],
            {
              '': '沿用原款',
              ...Object.fromEntries(Object.entries(pieceOptions[key]).map(([k, v]) => [k, v[0]])),
            },
            p[key] ?? '',
          ),
        )
        .join('') +
      '<label class="slider"><span>外层不透明度</span><input type="range" min="5" max="100" data-key="opacity" value="' +
      (p.opacity ?? 100) +
      '"><output>' +
      (p.opacity ?? 100) +
      '</output></label>' +
      '<label>额外细节<input type="text" data-key="note" maxlength="160" placeholder="如袖口向上卷两折" value="' +
      safe(p.note) +
      '"></label></div>',
    btn('close', '取消') + btn('put:' + k, '应用修改', 'Check', 'primary'),
    'editor',
  )
  const form = $('#piece-form')
  function update() {
    const piece: Piece = { ...p }
    for (const el of form.querySelectorAll<HTMLInputElement>('[data-key]')) {
      const key = el.dataset.key as keyof Piece
      if (el.value) Object.assign(piece, { [key]: key === 'opacity' ? Number(el.value) : el.value })
      else delete piece[key]
    }
    if (piece.opacity === 100) delete piece.opacity
    form.querySelector('output')!.textContent = String(piece.opacity ?? 100)
    $('#sample').innerHTML = piecePreview(piece) + texturePreview(piece)
    return piece
  }
  update()
  form.oninput = update
  return update
}
