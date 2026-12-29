import { svgIcon as icon } from './assets.ts'
import { galleryPanel } from './rig-gallery.ts'
import {
  digits,
  handNames,
  isArm,
  isLeg,
  isFinger,
  limits,
  sections,
  type Dial,
  type RigPart,
} from './rig-edits.ts'
export const names: Record<RigPart, string> = {
  face: '头与视线',
  body: '躯干',
  rightArm: '右臂',
  leftArm: '左臂',
  rightLeg: '右腿',
  leftLeg: '左腿',
}
const steps = ['肩', '肘', '腕', '髋', '膝', '踝']
export const markName = (part: RigPart, i: number) =>
  part === 'face' ? '脸部' : part === 'body' ? '骨盆' : names[part][0] + steps[i + (isLeg(part) ? 3 : 0)]
export const tabs = `<div class="rig-tabs" role="group" aria-label="三维编辑工具">
<button type="button" aria-pressed="true" data-rig="camera">${icon('aperture', 16)}机位与导出</button>
<button type="button" aria-pressed="false" data-rig="edit">${icon('pencil-ruler', 16)}编辑关节</button>
</div>`
export const handles = `<div class="rig-handles" hidden>
<svg xmlns="http://www.w3.org/2000/svg" aria-label="可拖动的人体关节"></svg></div>
<div class="rig-hint" hidden>拖动腕踝调位置 · 拖动肘膝调朝向 · 空白处旋转</div>
<div class="rig-inspect" role="group" aria-label="查看动作细节" hidden>
 <button type="button" data-rig="isolate" aria-pressed="false" title="放大所选部位，导出跟随新构图">${icon('scan', 16)}<span>特写</span></button>
 <button type="button" data-rig="guide" aria-pressed="true" title="切换关节标记，导出时自动隐藏">${icon('eye', 16)}<span>关节</span></button>
</div>`
const button = (action: string, label: string, symbol: string, tip: string, style = '') =>
  `<button type="button" data-rig="${action}" title="${tip}" aria-label="${tip}" class="${style}">${symbol ? icon(symbol, 16) : ''}${label}</button>`
export function rigControls() {
  return `<div class="rig-editor" hidden>
 <div class="rig-row">
 ${button('undo', '', 'undo-2', '撤销动作修改（Ctrl+Z）')}
 ${button('redo', '', 'redo-2', '重做动作修改（Ctrl+Y）')}
 ${button('mirror', '镜像', 'columns-2', '左右镜像整个动作')}
 ${button('apply', '应用动作', 'check', '应用动作到创作台', 'primary')}
 </div>
 ${galleryPanel}
 <div class="rig-manual">
 <div class="rig-section" role="group" aria-label="选择人体部位">
 ${sections.map((k) => `<button type="button" data-section="${k}" aria-pressed="false">${names[k]}</button>`).join('')}
 </div>
 <div class="rig-reading" aria-live="polite"></div>
 <div class="rig-controls"></div>
 <div class="rig-warning" role="status" hidden></div>
 <div class="rig-file">
 ${button('load', '导入动作', 'upload', '导入动作或单人 OpenPose JSON')}
 ${button('export', '保存动作', 'file-down', '下载动作文件，保留关节微调和手势')}
 ${button('all', '全部复原', 'rotate-ccw', '清除关节微调与镜像')}
 <input type="file" accept=".json,application/json" hidden data-rig-file>
 </div>
 <p class="rig-note">左右按人物本人区分。应用后用「我的方案」保存搭配，动作文件可复用于其他人物。</p>
 </div>
 </div>`
}
export type Control = Dial | 'bend'
export const range = (part: RigPart, key: Control) =>
  key === 'bend' ? [3, isArm(part) ? 148 : 151] : limits(part, key)
const unit = (key: Control) =>
  ['dx', 'dy', 'dz', 'shift', 'sink', 'sway', 'lift', 'ahead'].includes(key)
    ? 'cm'
    : key !== 'bend' && isFinger(key)
      ? '%'
      : '°'
function slider(part: RigPart, key: Control, label: string, hint = '') {
  const [min, max] = range(part, key)
  const attrs = `min="${min}" max="${max}" step="1"${hint ? ` title="${hint}"` : ''}`
  const name = '人物' + names[part] + ' · ' + label
  return `<div class="rig-slider">
   <label for="dial-${key}" title="${hint || label}">${label}</label>
   <input id="dial-${key}" type="range" ${attrs} aria-label="${name}" data-dial="${key}">
   <span><input type="number" inputmode="decimal" ${attrs} data-number="${key}" aria-label="${name}数值"><small>${unit(key)}</small></span>
 </div>`
}
export function controlsFor(part: RigPart, fine: boolean, closed: boolean) {
  const dial = (name: Control, label: string, hint = '') => slider(part, name, label, hint)
  const head = `<div class="rig-heading">
 <span>${names[part]} <small>· 相对原姿势</small></span>
 ${button('part', '复原此处', '', '只复原当前部位')}
 </div>`
  if (part === 'face')
    return (
      head +
      [
        dial('yaw', '左右转头', '正值向人物左侧转'),
        dial('tilt', '低头抬头', '正值低头，负值抬头'),
        dial('roll', '歪头', '正值向人物左肩偏'),
        closed
          ? '<div class="rig-note">该动作设为闭眼，视线不会显示。换用睁眼的头部样式后再调整。</div>'
          : '<h3>视线</h3>' +
            dial('gazeX', '左右看', '正值向人物左侧看') +
            dial('gazeY', '向上向下', '正值向上看，负值向下看'),
      ].join('')
    )
  if (part === 'body')
    return (
      head +
      [
        dial('yaw', '转身', '正值向人物左侧转'),
        dial('tilt', '前倾后仰', '正值前倾，负值后仰'),
        dial('roll', '腰部侧弯', '正值向人物左侧弯'),
        '<h3>骨盆与重心</h3>',
        dial('shift', '侧移', '正值移向人物左侧'),
        dial('sway', '前后移', '正值向前，负值向后'),
        dial('sink', '重心下沉'),
        dial('pelvis', '转胯'),
        dial('hipRoll', '高低胯'),
      ].join('')
    )
  const arm = isArm(part)
  const bank = `<div class="rig-bank" role="group" aria-label="调整方式">
 <button type="button" data-rig="position" aria-pressed="${!fine}">${arm ? '位置与手臂' : '位置与膝盖'}</button>
 <button type="button" data-rig="detail" aria-pressed="${fine}">${arm ? '手腕与手指' : '脚踝与脚尖'}</button></div>`
  const lock = arm
    ? ''
    : `<button class="rig-lock" type="button" aria-pressed="false" data-rig="lock">${icon('lock-keyhole', 14)}<span>锁定脚踝</span></button>`
  if (fine) {
    const rotations =
      dial('yaw', arm ? '旋转手掌' : '脚尖转向') +
      dial('tilt', arm ? '屈腕伸腕' : '脚尖俯仰', arm ? '正值向掌心弯曲' : '正值踮脚，负值抬脚尖') +
      dial('roll', arm ? '手腕侧偏' : '内外倾脚')
    if (!arm) return head + bank + lock + rotations
    return (
      head +
      bank +
      rotations +
      `<h3>手势</h3>
   <div class="rig-shapes" role="group" aria-label="手指形状">
    ${handNames.map((name, i) => `<button type="button" aria-pressed="false" data-shape="${i}">${name}</button>`).join('')}
   </div>
   <details class="rig-digits"><summary>逐指弯曲</summary><p>0% 伸直，100% 向掌心弯曲。</p>
    ${digits.map((k, i) => dial(k, ['拇指', '食指', '中指', '无名指', '小指'][i])).join('')}
    ${dial('splay', '手指张开', '正值扩大指间角度')}
    ${dial('thumbYaw', '拇指摆动', '正值向食指靠拢，负值向掌外张开')}
    ${dial('opposition', '拇指对掌', '正值向掌心转')}
    <label class="rig-touch">拇指指尖接触<select aria-label="拇指接触手指" data-touch>${['不接触', '食指', '中指', '无名指', '小指'].map((x, i) => `<option value="${i}">${x}</option>`).join('')}</select></label>
   </details>`
    )
  }
  const end = arm ? '腕' : '踝',
    pivot = arm ? '肘' : '膝'
  return (
    head +
    bank +
    lock +
    dial('dx', end + '部横移', '沿正面机位的水平轴移动') +
    dial('dy', end + '部高度', '正值向上，负值向下') +
    dial('dz', end + '部前后', '正值向前，负值向后') +
    dial('bend', '屈' + pivot + '角度', '实际弯曲角度，0° 为完全伸直') +
    dial('twist', pivot + '尖朝向', '绕肩腕或髋踝的连线旋转，保持末端位置') +
    (arm ? '<h3>肩膀</h3>' + dial('lift', '高低肩') + dial('ahead', '前送后收') : '')
  )
}
