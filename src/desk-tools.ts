import { defaultLayout, surface, switchSurface, syncChrome } from './appearance.ts'
import { safe as esc, svgIcon as icon, saveData } from './assets.ts'
import {
  type Recipe,
  prompt,
  readRecipe,
  readSaved,
  exportSaved,
  snapshot,
  option,
  change,
  diff,
  problems,
  type Saved,
} from './engine.ts'
import { poseName } from './direction.ts'
import { paintIcons } from './icons.ts'
import { plate, type Workspace } from './studio.ts'
import { enrichTiles } from './shot-guide.ts'
import { traits, traitNames, readPortrait, type Trait, type Portrait } from './portrait.ts'
import {
  sceneControls,
  atmosphereKeys,
  readAtmosphere,
  type AtmosKey,
  type Atmosphere,
} from './setting.ts'
import { interpretIdea, fourIdeas, type Variation } from './compose.ts'
import { unsafeText } from './plan-options.ts'
import { isSelected } from './library.ts'
import { fields } from './catalog.ts'
import { selectEntry } from './packs.ts'
import { releaseStyle } from './styling.ts'

const make = (cmd: string, title: string, glyph = '', css = '', attrs = '') =>
  `<button type="button" data-fc="${cmd}" class="${css}" ${attrs}>${glyph ? icon(glyph, 17) : ''}${esc(title)}</button>`
const windowFor = (className: string, title: string, body: string) => {
  const dialog = document.createElement('dialog')
  dialog.className = 'fc-window ' + className
  dialog.setAttribute('aria-label', title)
  dialog.innerHTML =
    `<div class="fc-cap"><h2>${esc(title)}</h2>${make('exit', '关闭', 'x', 'fc-exit')}</div>` + body
  document.body.append(dialog)
  dialog.onclose = () => dialog.remove()
  dialog.querySelector<HTMLElement>('[data-fc=exit]')!.onclick = () => dialog.close()
  dialog.showModal()
  paintIcons()
  return dialog
}
const pick = (v: string, label: string, chosen = false) =>
  `<option value="${esc(v)}"${chosen ? ' selected' : ''}>${esc(label)}</option>`
const look = (r: Recipe, s: Workspace) => plate(r, 'diagram', 0, false, s.pack).markup
type Apply = (r: Recipe) => void
const trigger = (e: MouseEvent) =>
  ((e.target as Element).closest<HTMLElement>('button[data-fc]')?.dataset.fc || '').split('/')
function getCasts() {
  try {
    return readSaved(JSON.parse(localStorage.getItem('framecue-cast-2') || 'null')).slice(0, 32)
  } catch {
    return []
  }
}
function saveCasts(list: Saved[]) {
  if (unsafeText(list)) throw Error('请清除密钥和隐藏字符后再保存。')
  localStorage.setItem('framecue-cast-2', exportSaved(list.slice(0, 32)))
}
function takePerson(src: Recipe, dst: Recipe) {
  const n = structuredClone(dst)
  for (const k of ['face', 'hair', 'build', 'mood'] as const) n.parts[k] = src.parts[k]
  for (const k of ['face', 'hair'] as const) {
    if (src.custom[k]) n.custom[k] = structuredClone(src.custom[k])
    else delete n.custom[k]
  }
  for (const k of ['makeup', 'build', 'mood'] as const) {
    releaseStyle(n, k)
    if (src.styling?.[k]) n.styling = { ...n.styling, [k]: src.styling[k] }
  }
  n.subject = src.subject
  n.portrait = structuredClone(src.portrait)
  delete n.edit
  delete n.script?.edits.person
  return n
}
function savedCast(s: Workspace, r: Recipe, name: string): Saved {
  // Keep only the selected person, even if the user started from a private look.
  const base = readRecipe({
    parts: Object.fromEntries(Object.keys(r.parts).map((k) => [k, 0])),
    ratio: 0,
  })
  return snapshot(takePerson(r, base), s.lang, name)
}
export function openDetails(s: Workspace, kind: 'portrait' | 'environment', apply: Apply) {
  const face = kind === 'portrait',
    base = structuredClone(s.recipe)
  let r = structuredClone(base),
    casts = getCasts()
  const dialog = windowFor(
    'fc-details',
    face ? '五官、妆发与身形' : '地点、光线与镜头',
    `
  <div class="fc-split">
   <section class="fc-form">
    <div class="fc-tabs"></div><div class="fc-choices"></div>
    <div class="fc-actions">${make('random', '随机细节', 'shuffle')}${make('clear', '清除细节', 'rotate-ccw')}${face ? make('save', '记住这个人物', 'bookmark-plus') : ''}</div>
    <p class="fc-status" role="status"></p>
   </section>
   <section class="fc-live"><div class="fc-art"></div><p></p><small>预览示意轮廓、姿势和部分颜色。皮肤、妆容和光学效果以提示词为准。</small></section>
  </div>
  <div class="fc-cap fc-end"><span>留空沿用搭配。已选细节会写进中英文提示词。</span>${make('apply', '应用到创作台', 'check', 'primary')}</div>`,
  )
  const $ = (q: string) => dialog.querySelector<HTMLElement>(q)!
  const choices = $('.fc-choices')
  const status = (s: string) => {
    $('.fc-status').textContent = s
  }
  const sections = face ? ['五官', '妆发', '比例', '我的人物'] : ['场景', '光线', '机位']
  let tab = 0,
    timer = 0
  function renderPreview() {
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      if (!dialog.open) return
      const p = prompt({ ...r, edit: undefined }, 'zh')
      $('.fc-live p').textContent = face
        ? p.blocks[0].text
        : p.blocks
            .slice(3, 5)
            .map((x) => x.text)
            .join('')
      $('.fc-art').innerHTML = look(r, s)
      enrichTiles(dialog, '.fc-art', [r], s.pack)
    }, 70)
  }
  function grid() {
    const choice = (k: string, name: string, items: string[], current?: number) =>
      `<label>${name}<select data-opt="${k}" aria-label="${name}">${pick('', '沿用原搭配', current == null)}${items.map((t, i) => pick(String(i), t, i === current)).join('')}</select></label>`
    $('.fc-tabs').innerHTML = sections
      .map((v, i) => make('tab/' + i, v, '', '', 'aria-pressed="' + (i === tab) + '"'))
      .join('')
    const area = face
      ? ([traitNames.slice(0, 6), traitNames.slice(6, 12), traitNames.slice(12)] as Trait[][])[tab]
      : undefined
    const group = face
      ? ''
      : (
          [
            ['time', 'weather'],
            ['source', 'fill'],
            ['lens', 'lensFocus', 'palette'],
          ] as AtmosKey[][]
        )[tab]
          .map((k) =>
            choice(
              k,
              sceneControls[k].name,
              sceneControls[k].values.map((x) => x[0]),
              r.environment?.[k],
            ),
          )
          .join('')
    const age = (r.subject || '').match(/(2[0-5])\s*岁/)?.[1]
    const castTools = `<div class="fc-cast"><label>人物名称<input type="text" maxlength="40" placeholder="例如，茶棕短发" value="${esc(option(r, 'face').name + ' · ' + option(r, 'hair').name)}"></label>${casts.map((item, i) => '<div><span>' + esc(item.title) + '</span>' + make('recall/' + i, '套用', 'user-round') + make('remove/' + i, '删除', 'trash-2') + '</div>').join('') || '<p>选择好细节后点下方「记住这个人物」，之后就能单独套用。</p>'}</div>`
    choices.innerHTML = face
      ? tab === 3
        ? castTools
        : (tab === 0
            ? '<label>成年年龄<select aria-label="成年年龄" data-age>' +
              pick('', '沿用人物设定', !age) +
              [20, 21, 22, 23, 24, 25]
                .map((a) => pick(String(a), a + ' 岁', String(a) === age))
                .join('') +
              '</select></label>'
            : '') +
          (area || []).map((k) => choice(k, traits[k].name, traits[k].words, r.portrait?.[k])).join('')
      : (tab === 0
          ? `<label class="fc-wide">地点<textarea maxlength="300" rows="2" data-place="location" placeholder="${esc(option(r, 'scene').zh)}">${esc(r.environment?.location || '')}</textarea></label>`
          : '') +
        group +
        (tab === 0
          ? `<label class="fc-wide">物品和相对位置<textarea maxlength="300" rows="3" data-place="objects" placeholder="窗台上立着一个玻璃瓶，身后是两把藤椅…">${esc(r.environment?.objects || '')}</textarea></label>`
          : '')
    paintIcons()
    renderPreview()
  }
  dialog.oninput = (e) => {
    const t = e.target as HTMLInputElement,
      k = t.dataset.opt
    if (t.hasAttribute('data-age'))
      r.subject = t.value ? '一位 ' + t.value + ' 岁的亚洲成年女性' : base.subject
    else if (k) {
      if (['waist', 'legs', 'height', 'shoulder'].includes(k)) releaseStyle(r, 'build')
      if (['makeup', 'lip'].includes(k)) releaseStyle(r, 'makeup')
      if (['lens', 'lensFocus'].includes(k)) releaseStyle(r, 'camera')
      if (k === 'palette') releaseStyle(r, 'style')
      if (['source', 'fill'].includes(k)) {
        releaseStyle(r, 'light')
        if (k === 'source' && r.accents?.light) delete r.accents.light
      }
      if (face) {
        const p: Portrait = { ...r.portrait }
        if (t.value === '') delete p[k as Trait]
        else p[k as Trait] = Number(t.value)
        r.portrait = readPortrait(p)
      } else {
        const a: Atmosphere = { ...r.environment }
        if (t.value === '') delete a[k as AtmosKey]
        else a[k as AtmosKey] = Number(t.value)
        r.environment = readAtmosphere(a)
      }
    } else if (t.dataset.place) {
      const a = { ...r.environment, [t.dataset.place]: t.value }
      try {
        r.environment = readAtmosphere(a)
        status('')
      } catch (e) {
        status((e as Error).message)
        return
      }
    } else return
    delete r.edit
    renderPreview()
  }
  dialog.onclick = (e) => {
    const [a, b] = trigger(e)
    try {
      if (a === 'tab') {
        tab = Number(b)
        grid()
      }
      if (a === 'random') {
        for (const k of face ? (['makeup', 'build'] as const) : (['light', 'camera', 'style'] as const))
          releaseStyle(r, k)
        if (face) {
          const m: Portrait = {}
          for (const k of traitNames)
            if (!['detail', 'height', 'waist', 'legs'].includes(k))
              m[k] = Math.floor(Math.random() * traits[k].words.length)
          r.portrait = m
        } else {
          const at: Atmosphere = { ...r.environment }
          for (const k of atmosphereKeys)
            at[k] = Math.floor(Math.random() * sceneControls[k].values.length)
          if ((at.time || 0) > 4) at.weather = [3, 4, 5, 6][Math.floor(Math.random() * 4)]
          r.environment = at
        }
        delete r.edit
        grid()
      }
      if (a === 'clear') {
        for (const k of face ? (['makeup', 'build'] as const) : (['light', 'camera', 'style'] as const))
          releaseStyle(r, k)
        if (face) {
          delete r.portrait
          r.subject = base.subject
        } else delete r.environment
        delete r.edit
        grid()
      }
      if (a === 'save') {
        if (tab !== 3) {
          tab = 3
          grid()
          $('.fc-cast input').focus()
          status('取个名字后再点「记住这个人物」。')
          return
        }
        const name = (dialog.querySelector<HTMLInputElement>('.fc-cast input')?.value || '').trim()
        if (!name) throw Error('请填写人物名称。')
        if (casts.some((v) => v.title === name)) throw Error('这个名字已使用，请换一个名字。')
        if (casts.length >= 32) throw Error('本机最多保留 32 个人物，请先整理。')
        const list = [savedCast(s, r, name), ...casts]
        saveCasts(list)
        casts = list
        grid()
        status('已记住「' + name + '」。')
      }
      if (a === 'recall') {
        r = takePerson(casts[Number(b)].recipe, r)
        grid()
        status('已预览人物，点击应用生效。')
      }
      if (a === 'remove') {
        const el = (e.target as Element).closest('button')!
        el.textContent = '确认删除'
        el.dataset.fc = 'confirm/' + b
      }
      if (a === 'confirm') {
        const list = casts.filter((_, i) => i !== Number(b))
        saveCasts(list)
        casts = list
        grid()
      }
      if (a === 'apply') {
        if (
          unsafeText(r) ||
          Array.from(dialog.querySelectorAll<HTMLTextAreaElement>('[data-place]')).some((el) =>
            unsafeText(el.value),
          )
        )
          throw Error('请先移除凭据或隐藏控制字符。')
        dialog.close()
        apply(r)
      }
    } catch (err) {
      status((err as Error).message)
    }
  }
  grid()
}
type DirectorOptions = {
  s: Workspace
  idea: string
  apply: Apply
  writer: (idea: string, r: Recipe) => void
}
export function openDirector({ s, idea, apply, writer }: DirectorOptions) {
  let list: Recipe[] = [],
    candidate: Recipe = s.recipe
  const root = windowFor(
    'fc-direct',
    '按想法试搭',
    `<div class="fc-briefbar">
 <textarea aria-label="试搭要求" maxlength="600" rows="2" placeholder="比如，海边散步，白色针织衫、浅蓝牛仔裤，手机随拍">${esc(idea)}</textarea>
 ${make('match', '匹配素材', 'wand-sparkles', 'dark')}${make('write', '用 AI 写成提示词', 'sparkles')}</div>
 <div class="fc-examples">${['海边散步，白衬衫和牛仔裤，手机全身照', '咖啡厅，双手捧杯，胶片半身照', '雨夜撑伞，卡其色风衣，电影感'].map((t, i) => make('example/' + i, t)).join('')}</div>
 <div class="fc-match" role="status"></div>
 <div class="fc-variants"><strong>以试搭为基础</strong>${(
   [
     ['wear', '换装'],
     ['move', '换动作'],
     ['place', '换场景'],
     ['personal', '偏好随机'],
     ['free', '自由随机'],
   ] as const
 )
   .map(([k, v]) => make('vary/' + k, v))
   .join('')}</div>
 <div class="fc-results"></div>
 <div class="fc-cap fc-end"><span>只采用匹配到的修改，锁定项不变。可在创作台撤销。</span>${make('save', '导出全部方案', 'download')}${make('apply', '采用试搭', 'check', 'primary')}</div>`,
  )
  const area = root.querySelector<HTMLTextAreaElement>('textarea')!
  const result = root.querySelector<HTMLElement>('.fc-results')!
  const info = root.querySelector<HTMLElement>('.fc-match')!
  const preview = () => {
    const rows = [candidate, ...list]
    result.innerHTML = rows
      .map((r, i) => {
        const name = option(r, 'outfit').name,
          scene = r.environment?.location || option(r, 'scene').name
        const issue = problems(r)
        const art = look(r, s)
        return `<article><div class="fc-art">${art}</div>
     <strong>${i ? '变化 ' + i : '试搭'} · ${esc(name)}</strong>
     <p>${esc(poseName(r))} · ${esc(scene)}</p>
     ${issue.length ? '<small>' + esc(issue[0].body) + '</small>' : ''}
     <div>${make('apply/' + i, '采用', 'check', i ? 'plain' : 'primary')}${make('detail/' + i, '看描述')}</div></article>`
      })
      .join('')
    result.classList.toggle('one', !list.length)
    if (!list.length) {
      const before = diff(s.recipe, candidate)
      const blocks = prompt({ ...candidate, edit: undefined }, 'zh').blocks
      result.insertAdjacentHTML(
        'beforeend',
        '<section><h3>' +
          (before.length ? '将改变 ' + esc(before.join('、')) : '当前搭配') +
          '</h3>' +
          blocks.map((x) => '<p><b>' + x.name + '</b>' + esc(x.text) + '</p>').join('') +
          '</section>',
      )
    }
    result.scrollTop = 0
    enrichTiles(root, '.fc-art', rows, s.pack)
    paintIcons()
  }
  const match = () => {
    try {
      const out = interpretIdea(s.recipe, area.value, s.locks, s.pack)
      candidate = out.recipe
      list = []
      info.textContent =
        (out.hits.length
          ? '匹配到 ' + out.hits.join(' · ')
          : '输入关键词来匹配单品、动作或场景，也可以直接选择下面的变化方式。') +
        (out.skipped.length ? '　已保留 ' + out.skipped.join('、') : '')
      preview()
      return true
    } catch (e) {
      info.textContent = (e as Error).message
      return false
    }
  }
  let latest = area.value
  root.onclick = (e) => {
    const [a, arg] = trigger(e)
    if (!a || a === 'exit') return
    if (a === 'example') {
      area.value = (e.target as HTMLElement).textContent || ''
    }
    if (a === 'match' || a === 'example' || area.value !== latest) {
      latest = area.value
      if (!match()) return
      if (a === 'apply' || a === 'detail' || a === 'save') {
        info.textContent += '　已更新，请核对后再采用。'
        return
      }
    }
    if (a === 'vary') {
      list = fourIdeas(candidate, arg as Variation, s.locks, s.pack, s.favorites)
      info.textContent = list.length
        ? '画面按相近轮廓预览。点击「看描述」可以检查具体材质与动作。'
        : '保留现有锁定项后没有可选变化。'
      root
        .querySelectorAll('[data-fc^="vary/"]')
        .forEach((el) =>
          el.setAttribute('aria-pressed', String(el.getAttribute('data-fc') === 'vary/' + arg)),
        )
      preview()
    }
    if (a === 'detail') {
      candidate = [candidate, ...list][Number(arg)]
      list = []
      preview()
    }
    if (a === 'apply') {
      root.close()
      apply([candidate, ...list][Number(arg || 0)])
    }
    if (a === 'save') {
      const batch = [candidate, ...list].map((r, i) =>
        snapshot(r, s.lang, '试搭 ' + (i + 1) + ' · ' + option(r, 'outfit').name, s.locks),
      )
      if (unsafeText(batch)) {
        info.textContent = '请移除密钥或隐藏字符。'
        return
      }
      saveData(exportSaved(batch), 'application/json', 'FrameCue-looks.json')
    }
    if (a === 'write') {
      root.close()
      writer(area.value, candidate)
    }
  }
  area.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault()
      latest = area.value
      match()
    }
  })
  match()
}

// Keep linked controls opt-in. A manual scene choice never changes an
// unrelated look or pose even if the selected scene suggests a support.
export function stepSelection(s: Workspace, direction: number) {
  const k = (['face', 'outfit', 'pose', 'scene', 'style'] as const)[s.section]
  if (k === 'style')
    return change(s.recipe, {
      style: (s.recipe.parts.style + direction + fields.style.length) % fields.style.length,
    })
  const choices = s.pack?.entries.filter((x) => x.kind === k) || []
  if (!choices.length) return s.recipe
  const index = choices.findIndex((x) => isSelected(s.recipe, x))
  const item = choices[(Math.max(index, 0) + direction + choices.length) % choices.length]
  return selectEntry(s.recipe, item, new Set(k === 'scene' ? ['light'] : []))
}

const prefs = 'framecue-desk-preferences-2'
const cleanWidth = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(23, Math.min(34, Math.round(v))) : 28
export function configureDesk(value?: { left: number; right: number; theme: string }) {
  const layout = defaultLayout(surface())
  const key = surface() === 'glass' ? prefs + '-glass' : prefs
  let config = { ...layout, theme: 'light' }
  try {
    const v = value || JSON.parse(localStorage.getItem(key) || '{}')
    config = {
      left: cleanWidth(v.left ?? layout.left),
      right: cleanWidth(v.right ?? layout.right),
      theme: v.theme === 'dark' ? 'dark' : 'light',
    }
    if (value) localStorage.setItem(key, JSON.stringify(config))
  } catch {
    /* tab-only settings */
  }
  const host = document.documentElement
  host.dataset.theme = config.theme
  syncChrome(config.theme)
  host.style.setProperty('--fc-left', config.left + 'fr')
  host.style.setProperty('--fc-right', config.right + 'fr')
  host.style.setProperty('--fc-mid', 100 - config.left - config.right + 'fr')
  return config
}
export function openSettings() {
  let prefs = configureDesk()
  const win = windowFor(
    'fc-settings',
    '工作台设置与本机检查',
    `<div class="fc-settings-content">
 <div class="fc-srow"><strong>界面风格</strong><div class="fc-tabs surface-choices">${make('classic', '经典')}${make('glass', '清透')}</div></div>
 <div class="fc-srow"><strong>工作台外观</strong><div class="fc-tabs">${make('light', '浅色')}${make('dark', '深色')}</div></div>
 <p>桌面宽度达到 1200 像素时可调整三栏比例。预览会自动使用中间的空间。</p>
 <label>素材面板<input type="range" min="23" max="34" aria-label="素材面板宽度" data-size="left"><output></output></label>
 <label>提示词面板<input type="range" min="23" max="34" aria-label="提示词面板宽度" data-size="right"><output></output></label>
 <div class="fc-srow"><strong>本机模型</strong>${make('test', '重新检测', 'refresh-ccw')}</div>
 <div class="fc-diagnosis" role="status"></div>
 <p>在 Windows 完整版用 Full.cmd 启动。ComfyUI 使用本机显卡，提示词和读图默认使用 CPU。模型路径和端口由启动配置管理。</p>
 <h3>键盘与存储</h3><p>Ctrl + S 保存　　Ctrl + Z 撤销　　Ctrl + Y 重做　　Ctrl + Enter 打开提示词工坊<span class="surface-extra">　Ctrl + K 查找工具</span></p>
 <p>在浏览器本地暂存最近一次修改的搭配。将「我的方案」导出为 JSON 可迁移到其他设备。参考图只在本次编辑中保留。</p>
 <div class="fc-actions">${make('reset', '恢复布局', 'rotate-ccw')}${make('done', '完成', 'check', 'primary')}</div>
 </div>`,
  )
  const refresh = () => {
    configureDesk(prefs)
    win.querySelectorAll<HTMLInputElement>('[data-size]').forEach((el) => {
      el.value = String(prefs[el.dataset.size as 'left' | 'right'])
      el.nextElementSibling!.textContent = el.value + '%'
    })
    win
      .querySelectorAll<HTMLButtonElement>('.fc-tabs button')
      .forEach((el) =>
        el.setAttribute(
          'aria-pressed',
          String((el.closest('.surface-choices') ? surface() : prefs.theme) === el.dataset.fc),
        ),
      )
  }
  let seq = 0
  const check = async () => {
    const n = ++seq
    const report = win.querySelector<HTMLElement>('.fc-diagnosis')!
    report.textContent = '正在检测本机组件，不会打开模型或生成图片。'
    if (
      location.protocol !== 'http:' ||
      !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
    ) {
      report.textContent = '当前为静态或云端工作台。本机 AI 检测只在电脑启动的本地版本中运行。'
      return
    }
    const [writer, comfy] = await Promise.all([
      fetch('/api/writer/status', { signal: AbortSignal.timeout(7000) })
        .then((r) => r.json())
        .catch(() => null),
      fetch('/api/comfy/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-framecue-comfy': '1' },
        body: '{}',
        signal: AbortSignal.timeout(12000),
      })
        .then((r) => r.json())
        .catch(() => null),
    ])
    if (seq !== n || !win.open) return
    const entries = [
      [
        '提示词',
        writer?.ready
          ? writer.model +
            ' · ' +
            (writer.loaded ? '运行中' : writer.external ? '外接本机服务' : '按需载入')
          : '未配置',
      ],
      [
        '图片理解',
        writer?.ready && writer.external
          ? '取决于外接模型'
          : writer?.vision
            ? '视觉组件就绪'
            : '未检测到模型组件',
      ],
      [
        '绘图引擎',
        comfy?.models
          ? 'ComfyUI ' + comfy.version + ' · ' + comfy.models.checkpoint.length + ' 个检查点'
          : comfy?.error || '未启动',
      ],
      ['硬件', comfy?.models ? comfy.device + ' · PyTorch ' + comfy.torch : '尚未检测'],
    ]
    if (comfy?.models && comfy.deviceType === 'cuda' && comfy.total)
      entries.push([
        '显存',
        Math.round(comfy.free / 2 ** 20) + ' / ' + Math.round(comfy.total / 2 ** 20) + ' MiB 可用',
      ])
    report.innerHTML = entries
      .map(([key, val]) => '<div><strong>' + esc(key) + '</strong><span>' + esc(val) + '</span></div>')
      .join('')
  }
  win.oninput = (e) => {
    const el = e.target as HTMLInputElement
    if (el.dataset.size) {
      prefs[el.dataset.size as 'left' | 'right'] = +el.value
      refresh()
    }
  }
  win.onclick = (e) => {
    const [code] = trigger(e)
    if (code === 'classic' || code === 'glass') {
      switchSurface(code)
      prefs = configureDesk()
    }
    if (code === 'reset') prefs = { ...defaultLayout(surface()), theme: 'light' }
    if (code === 'dark' || code === 'light') prefs.theme = code
    if (code === 'test') void check()
    if (code === 'done') win.close()
    refresh()
  }
  refresh()
  void check()
}
