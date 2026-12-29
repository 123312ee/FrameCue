import { svgIcon, safe } from './assets.ts'
import { paintIcons } from './icons.ts'

// Navigation only. A search result can open an editor, never apply changes,
// send a request to a generator, or execute arbitrary user input.
const destinations = [
  [
    'closet',
    'shirt',
    '单品混搭',
    '穿搭',
    '换衣服 衣柜 服装 衣橱 搭配 上衣 下装 裤子 裙子 外套 袜子 closet outfit clothes',
  ],
  [
    'pose3d/edit',
    'person-standing',
    '调整关节',
    '动作',
    '改动作 自由姿势 摆姿 调手势 改手势 手臂 手指 腿部 骨骼 rig',
  ],
  [
    'writer',
    'wand-sparkles',
    '提示词工坊',
    '写作',
    '提示词扩写 编辑分段 改写 润色 文案 正向 负面 prompt writer',
  ],
  [
    'writer/caption',
    'scan-line',
    '参考图反推',
    '写作',
    '图片反推 看图写词 描述图片 识图 反推提示词 caption image to prompt',
  ],
  ['pose3d', 'box', '3D 动作预览', '动作', '旋转环绕 角度 机位 导出骨架 深度图 openpose pose'],
  ['produce/open', 'layers-3', '出图准备', '出图', '下载出图包 控制图 材质 板式'],
  [
    'comfy',
    'aperture',
    '本地生图',
    '出图',
    'ComfyUI 文生图 图生图 局部重绘 生成图片 历史图片 蒙版 导出工作流',
  ],
  [
    'portrait',
    'user-round',
    '五官、妆发与身形',
    '外形',
    '脸型 人物 模特 肤色 年龄 身材 眼睛 头发 发型 表情 发色 角色 portrait face',
  ],
  ['style-gallery/makeup', 'swatch-book', '妆容细节', '外形', '化妆 彩妆 唇色 makeup'],
  ['closet/shoes', 'footprints', '换鞋', '穿搭', '更换鞋子 换双鞋 鞋履 靴子 高跟鞋 shoes'],
  [
    'style-panel/fabric',
    'swatch-book',
    '面料与透度',
    '穿搭',
    '材质 布料 质感 透明度 透明 蕾丝 丝绸 纹理 fabric',
  ],
  [
    'environment',
    'mountain-snow',
    '地点、光线与镜头',
    '场景',
    '时间 换背景 场地 天气 场景 光照 光影 灯光 环境 scene light',
  ],
  ['section/4', 'aperture', '画面与比例', '画面', '长宽比 构图 画幅 画风 aspect ratio'],
  ['recommend/open', 'wand-sparkles', '智能搭配', '灵感', '组合 个性化推荐 推荐方案'],
  ['mix', 'dices', '批量搭配', '灵感', '批量生成 灵感 随机组合 变化'],
  ['quick-book', 'book-open', '搭配册', '素材', '样片 示例 编号 成套 lookbook'],
  ['extras/all', 'images', '素材库', '素材', '图卡 收藏 导入 gallery'],
  ['library', 'folder-heart', '我的方案', '存储', '保存过的方案 打开方案 存档 恢复 导入 JSON'],
  ['plan/open', 'sparkles', '千问生图', '出图', 'Qwen 云端'],
  [
    'preferences',
    'sliders-horizontal',
    '工作台设置',
    '系统',
    '浅色 深色 暗色 明亮 经典 清透 外观 主题 布局 宽度 本机检测 硬件 显存 快捷键 settings dark',
  ],
  ['help', 'circle-help', '上手指南', '帮助', '新手 入门 使用说明 帮助 help'],
] as const

const normalize = (s: string) => s.normalize('NFKC').trim().toLowerCase()
export function findTools(search: string) {
  const tokens = normalize(search).split(/\s+/)
  return destinations.filter(([, , title, group, aliases]) => {
    const hay = normalize([title, group, aliases].join(' '))
    return tokens.every((t) => hay.includes(t))
  })
}
export function searchButton() {
  const mac = typeof navigator !== 'undefined' && /Mac|iPad|iPhone/.test(navigator.platform)
  const key = mac ? '⌘ K' : 'Ctrl K'
  return `<button type="button" class="tool-finder" data-do="find-tool" aria-label="查找工具" aria-keyshortcuts="Control+k Meta+k" title="查找工具 · ${key}" aria-haspopup="dialog">${svgIcon('search', 16)}<kbd>${key}</kbd></button>`
}

export function openToolSearch(run: (command: string) => void) {
  if (document.querySelector('dialog[open]')) return
  const sheet = document.createElement('dialog')
  sheet.className = 'fc-finder'
  sheet.setAttribute('aria-label', '查找工具')
  sheet.innerHTML = `<div class="finder-entry">${svgIcon('search', 22)}
 <input type="text" role="combobox" aria-label="查找工具" aria-controls="tool-list" aria-expanded="true" aria-autocomplete="list" autofocus autocomplete="off" spellcheck="false" maxlength="80" placeholder="查找工具，比如换鞋、调手势…">
 <button type="button" aria-label="关闭搜索">${svgIcon('x', 16)}</button></div>
 <div role="listbox" id="tool-list" aria-label="可用工具"></div>
 <div class="finder-help"><span aria-live="polite"></span><span>↑ ↓ 选择　↵ 打开　Esc 关闭</span></div>`
  document.body.append(sheet)
  const input = sheet.querySelector('input')!
  const list = sheet.querySelector<HTMLElement>('#tool-list')!
  const status = sheet.querySelector<HTMLElement>('[aria-live]')!
  let results = findTools(''),
    selected = -1
  function choose(index: number) {
    if (!results.length || index === selected) return
    list.children[selected]?.setAttribute('aria-selected', 'false')
    selected = (index + results.length) % results.length
    const node = list.children[selected]
    node.setAttribute('aria-selected', 'true')
    input.setAttribute('aria-activedescendant', node.id)
    node.scrollIntoView({ block: 'nearest' })
  }
  function refresh() {
    results = findTools(input.value)
    selected = -1
    input.removeAttribute('aria-activedescendant')
    list.innerHTML = results
      .map(
        ([, icon, title, group], i) =>
          `<div role="option" id="tool-choice-${i}" aria-selected="false" data-choice="${i}"><span>${svgIcon(icon, 18)}</span><strong>${safe(title)}</strong><small>${safe(group)}</small>${svgIcon('arrow-up-right', 16)}</div>`,
      )
      .join('')
    paintIcons()
    status.textContent = results.length ? `${results.length} 个工具` : '没有匹配的工具'
    list.hidden = results.length === 0
    list.scrollTop = 0
    choose(0)
  }
  function open(i: number) {
    const item = results[i]
    if (!item) return
    sheet.close()
    run(item[0])
  }
  input.oninput = refresh
  input.onkeydown = (e) => {
    if (e.isComposing || e.keyCode === 229) return
    if (e.key === 'Enter') {
      e.preventDefault()
      open(selected)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      choose(selected + (e.key === 'ArrowDown' ? 1 : -1))
    }
  }
  sheet.onclick = (e) => {
    const target = e.target as Element
    const pick = target.closest<HTMLElement>('[data-choice]')
    if (pick) open(Number(pick.dataset.choice))
    else if (target === sheet || target.closest('button')) sheet.close()
    else input.focus()
  }
  sheet.onclose = () => sheet.remove()
  sheet.showModal()
  refresh()
}
