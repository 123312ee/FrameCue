import { asset, saveData, safe as esc, svgIcon as icon } from './assets.ts'
import { btn, active, type Workspace } from './studio.ts'
import { direction, shotChecks } from './direction.ts'
import { renderSegments } from './segment-images.ts'
import { paintIcons } from './icons.ts'
import { readResultImage } from './result-image.ts'
import { cardCanvas, renderComparison } from './shot-guide.ts'
import { productionImages, productionZip, toPNG, type Files } from './production-assets.ts'
import { snapshot, type Language, type Recipe, type Saved } from './engine.ts'
import { saveView } from './saved-view.ts'
import { replayOrbit, sampleOrbit } from './sample-view.ts'
import { orbitFrame, type Orbit } from './orbit-shot.ts'
import { comparisonPanel, inspectPair, type Compared } from './compare-detail.ts'
import { unsafeText } from './plan-options.ts'
import { clipDraft } from './clip.ts'
import { readParagraphs } from './brief.ts'
import { openPoseCheck } from './pose-check.ts'
import type { Point } from './observations.ts'

export type CameraOptions = Pick<Saved, 'language' | 'locks'> & {
  references: boolean
  compareTo?: Recipe
}

type Host = {
  generate: (opts: import('./comfy.ts').ComfyOptions) => void
  modal: HTMLDialogElement
  state: Workspace
  open: (html: string) => void
  notify: (message: string) => void
  save: (item: Saved) => Promise<boolean>
  copy: (text: string, message: string, valid: () => boolean) => Promise<unknown>
}
const tabs = {
  sample: '参考成片',
  composition: '组合预览',
  compare: '成片对照',
  sheet: '选款板',
  pose: '姿势骨架',
  matte: '深度图',
} as const
type Tab = keyof typeof tabs
const hints: Record<Tab, string> = {
  sample: '当前预设的参考样片，放大可查看细节。重新生成时会有差异。',
  compare: '左边是当前预览，右边是参考成片。核对手脚位置、服装剪裁与取景。',
  composition: '按选项绘制的人台。光影、衣物和遮挡为近似示意。',
  sheet: '给支持参考图的模型使用。选款图与动作、光线各自独立。',
  pose: 'OpenPose 控制图。与深度图共用相同画幅和关节投影。',
  matte: '近处亮、远处暗。用于接受相对深度的工作流。',
}
const names: Record<Tab, string> = {
  sample: 'sample',
  composition: 'composition',
  compare: 'comparison',
  sheet: '01-reference',
  pose: '02-pose',
  matte: '03-depth',
}
const languages: Language[] = ['zh', 'en', 'sd']
const langName: Record<Language, string> = { zh: '中文', en: 'English', sd: 'SD 标签' }

/** Working copies never modify the open recipe or the inspector's language.
 * Keep the canvas, the text and the export tied to a single snapshot. */
export function createProduction(h: Host) {
  let action: (cmd: string, arg?: string) => Promise<void> = async () => {}
  const open = async (
    recipe: Recipe,
    orbit?: Orbit,
    back?: (next?: CameraOptions) => void,
    compare = false,
    language = h.state.lang,
    options?: CameraOptions,
  ) => {
    const r = structuredClone(recipe)
    const locks = options ? options.locks : recipe === h.state.recipe ? [...h.state.locks] : undefined
    const pack = h.state.pack
    const from3d = Boolean(orbit)
    orbit ??= sampleOrbit(r, pack)
    let selectedPart = 'all'
    let lang = language,
      refs = options?.references ?? true,
      busy = false,
      zoom = false
    const starter = direction(r, lang, refs, orbit)
    const checks = shotChecks(r, orbit)
    const title = starter.look.outfit + ' · ' + starter.look.pose
    const context = orbit
      ? [starter.ratio, orbit.lens, orbit.crop].join(' · ')
      : [starter.ratio, starter.look.frame, starter.look.angle].join(' · ')
    const promptHeader = `<div class="prod-switch" role="group" aria-label="生图指令类型">
      ${btn('produce/refs/on', '配合参考图', 'images', '', active(true))}
      ${btn('produce/refs/off', '纯文字', '', '', active(false))}
    </div>`
    h.open(`<section class="popup prod-panel${back ? ' is-orbit' : ''}" aria-labelledby="prod-title">
      <div class="pop-head prod-header">
        ${back ? btn('produce/back', '', 'arrow-left', 'icon prod-back', from3d ? 'aria-label="返回三维视角" title="返回三维视角"' : 'aria-label="返回搭配详情" title="返回搭配详情"') : ''}
        <h2 id="prod-title">${icon('layers-3', 20)}出图准备</h2>
        <span title="${esc(title)}">${esc(title)}</span>
        <input class="prod-file" type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="选择本地成图">
        ${btn('produce/upload', '对照我的成图', 'images', 'plain prod-import', 'disabled title="打开、粘贴或拖入本地成图。关闭时清除，不会上传"')}
        ${btn('close', '', 'x', 'icon', 'aria-label="关闭出图准备" autofocus')}
      </div>
      <div class="prod-layout">
        <section class="prod-stage" aria-label="核对预览">
          <div class="prod-meta"><strong>${esc(context)}</strong><span></span>
          ${btn('produce/zoom', '', 'maximize-2', 'icon', 'disabled aria-label="放大查看" title="放大查看"')}
          ${btn('produce/check', '校对动作', 'scan-line', 'plain minor prod-check', 'hidden title="仅在本机检测成图的关节位置"')}
          ${btn('produce/picture', '下载此图', 'download', 'plain minor', 'disabled')}</div>
          <div class="prod-art" aria-busy="true"><div class="prod-loading" role="status">正在绘制预览…</div></div>
          <div class="prod-inspect" role="group" aria-label="同步放大对照" hidden></div>
          <small class="prod-caption"></small>
          <div class="prod-rail" role="group" aria-label="选择预览"></div>
        </section>
        <section class="prod-controls" aria-label="导出生图指令">
          <div class="prod-top">
            ${promptHeader}
            <div class="prod-langs" role="group" aria-label="指令语言">${languages.map((l) => btn('produce/lang/' + l, langName[l], '', '', active(lang === l))).join('')}</div>
          </div>
          <div class="prod-sections" role="group" aria-label="按段查看和复制指令"></div>
          <div class="prod-read" tabindex="0" aria-label="检查指令与面料细节"></div>
          <div class="prod-foot">
            <p class="prod-note"></p>
            <div>${btn('produce/copy', '复制指令', 'copy', 'plain')}${btn('produce/zip', '下载出图包', 'archive', 'plain', 'disabled')}${btn('produce/comfy', '本地生图', 'aperture', 'primary', 'disabled title="沿用这个视角、骨架和深度图，打开 ComfyUI"')}</div>
          </div>
        </section>
      </div>
    </section>`)
    const panel = h.modal.querySelector<HTMLElement>('.prod-panel')!
    const $ = <T extends HTMLElement = HTMLElement>(q: string) => panel.querySelector<T>(q)!
    const control = (key: string) => $<HTMLButtonElement>('[data-do="produce/' + key + '"]')
    const current = () => panel.isConnected && h.modal.open
    const rail = $('.prod-rail'),
      art = $('.prod-art')
    let savingView = false
    const saved = new Set<string>()
    const saveKey = () => lang + ':' + refs
    function saveLabel() {
      const button = control('save-orbit')
      if (!button) return
      const done = saved.has(saveKey())
      button.disabled = savingView || done
      button.setAttribute('aria-busy', String(savingView))
      button.lastChild!.textContent = savingView ? '保存中…' : done ? '已存机位' : '保存机位'
    }
    let files: Files | undefined,
      tab: Tab = 'composition'
    let rendered = false,
      imported: Compared = false,
      reading = false
    function enable() {
      saveLabel()
      control('zip').disabled = busy || (refs && !files?.sheet)
      control('comfy').disabled = busy || !files
      control('picture').disabled = busy || !files
      control('zoom').disabled = !files
      control('upload').disabled = !files || reading
      control('check').disabled = !files || reading
      control('zip').setAttribute('aria-busy', String(busy))
      control('zip').lastChild!.textContent = busy ? '正在打包…' : refs ? '下载出图包' : '下载文字包'
    }
    // Let a planner extract one useful instruction without changing either
    // the current recipe or the full text in an exported bundle.
    function sections(dir: ReturnType<typeof direction>) {
      const parts = [{ id: 'all', label: '全文', text: dir.positive }]
      if (!dir.edited) {
        const d = dir.look
        const textile = dir.material.label.includes(' · ')
          ? d.fabric
          : dir.material.label + (dir.lang === 'en' ? '. ' : '。') + d.fabric
        const fields = [
          ['subject', '人物', d.character],
          ['outfit', '服饰', d.wardrobe],
          ['motion', '动作', d.action],
          ['fabric', '面料', lang === 'sd' || r.accents?.light === 'XL047' ? '' : textile],
          ['scene', '环境', d.setting],
          ['camera', '镜头', d.camera],
        ]
        for (const [id, label, text] of fields) if (text) parts.push({ id, label, text })
      }
      return parts
    }
    function segmentRefs() {
      const node = $('.prod-pieces')
      renderSegments(node, selectedPart, files, async (pic, label) => {
        try {
          const blob = await toPNG(pic)
          if (current() && node.isConnected) saveData(blob, 'image/png', 'FrameCue-' + label + '.png')
        } catch (e) {
          if (current()) h.notify((e as Error).message)
        }
      })
    }
    function summary() {
      const dir = direction(r, lang, refs, orbit)
      for (const l of languages) control('lang/' + l).setAttribute('aria-pressed', String(lang === l))
      control('refs/on').setAttribute('aria-pressed', String(refs))
      control('refs/off').setAttribute('aria-pressed', String(!refs))
      const warn = [...checks]
      if (dir.edited) warn.unshift('保留了你的手改稿。预览仍按选项绘制，请核对文字与参考图。')
      else if (r.edit) warn.unshift('当前语言显示参数稿。另一个语言下的手改稿仍然保留。')
      if (files?.missing.length && refs) warn.push('部分原图不可用，选款板已省略对应项。')
      const parts = sections(dir)
      const part = parts.find((x) => x.id === selectedPart) ?? parts[0]
      selectedPart = part.id
      const partial = selectedPart !== 'all'
      const strip = $('.prod-sections')
      strip.innerHTML =
        parts.length === 1
          ? ''
          : parts.map((x) => btn('produce/part/' + x.id, x.label, '', '', active(x === part))).join('')
      control('copy').lastChild!.textContent = partial ? '复制' + part.label : '复制指令'
      const intro = partial
        ? part.label + '片段'
        : lang === 'sd'
          ? '正向标签'
          : dir.edited
            ? '手改稿'
            : '完整指令'
      $('.prod-read').innerHTML =
        `${warn.length ? '<div class="prod-alert">' + warn.map((t) => '<p>' + esc(t) + '</p>').join('') + '</div>' : ''}
        ${orbit ? `<div class="prod-lens"><strong>${icon('box', 16)}${from3d ? '沿用 3D 视角' : '样片 3D 视角'}</strong>${btn('produce/save-orbit', '保存机位', 'bookmark-plus', 'link small', 'title="将搭配、机位和指令选项存入我的方案，图片请另存"')}<span>环绕 ${Math.round(orbit.settings.view.yaw)}°　俯仰 ${orbit.lift}°　缩放 ${Math.round(orbit.settings.view.zoom * 100)}%</span></div>` : ''}
        ${partial || r.accents?.light === 'XL047' || dir.edited || lang === 'sd' ? '' : `<div class="prod-fabric"><strong>${icon('swatch-book', 17)}${esc(dir.material.label)}</strong><p>${esc(dir.material.text)}</p></div>`}
        <div class="prod-line"><b>${intro}</b><small>${Array.from(part.text).length} 字符</small></div>
        <p class="prod-positive" lang="${lang === 'zh' ? 'zh' : 'en'}">${esc(part.text)}</p>
        <div class="prod-pieces"></div>
        <details class="prod-negative"><summary>可选负面词 ${icon('chevron-down', 16)}</summary>
        <p>${esc(dir.negative)}</p>${btn('produce/negative', '复制负面词', 'copy', 'link small')}</details>`
      $('.prod-note').textContent = partial
        ? '仅复制所选片段。下载包仍保留完整指令。'
        : refs
          ? '包含指令、选款板、姿势和深度文件。只下载到本机。'
          : '只含当前语言的正向词、负面词和拍摄参数。'
      segmentRefs()
      paintIcons()
      $('.prod-read').scrollTop = 0
      enable()
    }
    const measured = new WeakMap<HTMLCanvasElement, Point[][]>()
    let baseline: HTMLCanvasElement | undefined
    let trial: HTMLCanvasElement | undefined
    const tabName = (key: Tab) =>
      key === 'compare' && imported === 'original' ? '同机位对照' : tabs[key]
    let importedImage: HTMLCanvasElement | undefined
    let stopDetail: (() => void) | undefined
    function inspect() {
      stopDetail?.()
      stopDetail = undefined
      const result = importedImage || files?.sample
      control('check').hidden =
        !(tab === 'compare' && result && imported !== 'original') && !(tab === 'sample' && files?.sample)
      if (zoom && tab === 'compare' && files?.compare && result) {
        stopDetail = inspectPair(
          $('.prod-inspect'),
          files.compare,
          files.composition,
          result,
          imported,
          files.doc,
          control('picture'),
        )
        $('.prod-caption').textContent =
          '选择部位同步放大，拖动或用方向键移动。两图按相对位置对照，未做自动对齐。'
      } else {
        $('.prod-caption').textContent =
          tab === 'compare' && imported
            ? '左侧为当前预览，右侧为本地成图。关闭时清除，不会上传或加入出图包。'
            : hints[tab]
      }
      const caption = $('.prod-caption')
      const id = files?.publicInput
      if (tab === 'compare' && imported === 'original' && !zoom)
        caption.textContent = '左为当前搭配，右为原方案。机位参数相同，人物大小随动作和道具调整。'
      else if (tab === 'compare' && imported === 'trial' && !zoom)
        caption.textContent = '右图为本地试拍，花束缺失，鞋型改变。试拍只读选款参数。'
      else if (tab === 'compare' && !zoom && !imported && id !== 430)
        caption.textContent += ' 放大可对照局部。'
      if (!zoom && id === 430 && !imported && (tab === 'sample' || tab === 'compare')) {
        caption.textContent =
          tab === 'sample'
            ? 'ChatGPT 成片。可切换到同一搭配的本地试拍。'
            : '右图为 ChatGPT 成片。放大看花束和纱袖。'
        caption.insertAdjacentHTML('beforeend', btn('produce/trial', '看本地试拍', '', 'prod-original'))
      }
      if (!zoom && imported !== 'original' && tab === 'compare' && baseline)
        caption.insertAdjacentHTML(
          'beforeend',
          btn('produce/baseline', '恢复同机位对照', '', 'prod-original'),
        )
      if (!zoom && imported && tab === 'compare' && files?.sample)
        caption.insertAdjacentHTML(
          'beforeend',
          btn('produce/revert', '恢复参考对照', '', 'prod-original'),
        )
      if (id && !zoom && (tab === 'sample' || (tab === 'compare' && !imported))) {
        const a = document.createElement('a')
        a.href = asset('assets/guide-' + id + '.zip')
        a.download = 'FrameCue-' + id + '.zip'
        a.className = 'prod-original'
        a.textContent = '下载实测原包'
        a.title = '这张样片当时使用的中文指令和参考图。当前设置请用右侧的下载按钮。'
        caption.append(' ', a)
      }
    }
    function switchView(which: Tab) {
      const pic = files?.[which]
      if (!pic) return
      tab = which
      art.classList.toggle('is-map', tab === 'pose' || tab === 'matte')
      pic.setAttribute('role', 'img')
      pic.setAttribute('aria-label', tabName(which) + ' · ' + title)
      art.replaceChildren(pic)
      inspect()
      $('.prod-meta span').textContent = pic.width + ' × ' + pic.height
      rail
        .querySelectorAll('button')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.do === 'produce/view/' + tab)))
      const selected = control('view/' + tab)
      if (
        selected.offsetLeft < rail.scrollLeft ||
        selected.offsetLeft + selected.offsetWidth > rail.scrollLeft + rail.clientWidth
      )
        rail.scrollLeft = selected.offsetLeft - (rail.clientWidth - selected.offsetWidth) / 2
      art.setAttribute('aria-busy', 'false')
      enable()
    }
    function tabsReady(data: Files, show?: Tab) {
      files = data
      const available = (Object.keys(tabs) as Tab[]).filter((k) => data[k])
      rail.innerHTML = available
        .map((k) =>
          btn(
            'produce/view/' + k,
            '<canvas width="132" height="102" aria-hidden="true"></canvas><span>' +
              tabName(k) +
              '</span>',
            '',
            'prod-tile',
            active(false),
          ),
        )
        .join('')
      for (const k of available) {
        const c = control('view/' + k).querySelector('canvas')!
        const pic = data[k]!
        const factor = Math.min(c.width / pic.width, c.height / pic.height)
        const w = pic.width * factor,
          a = pic.height * factor
        const ctx = c.getContext('2d')
        if (ctx) {
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(pic, (c.width - w) / 2, (c.height - a) / 2, w, a)
        }
      }
      switchView(show ?? (data.sample ? 'sample' : 'composition'))
      if (!data.sheet) refs = false
      if (!rendered && (data.missing.length || !data.sheet)) summary()
      if (!rendered && selectedPart !== 'all') segmentRefs()
      rendered = true
    }
    // A comparison changes only the right image. It must never replace
    // the user's sample, recipe, references, or exportable controls.
    function pair(image: HTMLCanvasElement, source: Compared) {
      if (!current() || !files) return
      files.compare = comparisonPanel(files.composition, image, source)
      importedImage = source ? image : undefined
      imported = source
      tabsReady(files, 'compare')
      control('upload').lastChild!.textContent = source === true ? '更换成图' : '对照我的成图'
      control(zoom ? 'zoom' : 'view/compare').focus({ preventScroll: true })
    }
    const picker = $<HTMLInputElement>('.prod-file')
    async function importFile(file?: File) {
      if (!current() || !file || reading) return
      if (!files) {
        h.notify('请在预览显示后再对照。')
        return
      }
      reading = true
      enable()
      let url = ''
      try {
        const input = await readResultImage(file)
        url = input.url
        if (!current()) return
        const actual = await cardCanvas({
          url,
          cols: 1,
          rows: 1,
          index: 0,
          aspect: input.width / input.height,
        })
        if (!current()) return
        pair(actual, true)
      } catch (e) {
        if (current()) h.notify((e as Error).message)
      } finally {
        if (url) URL.revokeObjectURL(url)
        reading = false
        if (current()) enable()
      }
    }
    picker.onchange = () => {
      const file = picker.files?.[0]
      picker.value = ''
      void importFile(file)
    }
    panel.ondragover = (e) => {
      if (!e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      e.stopPropagation()
      panel.classList.add('is-drop')
    }
    panel.ondragleave = (e) => {
      if (!(e.relatedTarget instanceof Node) || !panel.contains(e.relatedTarget))
        panel.classList.remove('is-drop')
    }
    panel.ondrop = (e) => {
      e.stopPropagation()
      e.preventDefault()
      panel.classList.remove('is-drop')
      document.body.classList.remove('dragging')
      void importFile(e.dataTransfer?.files[0])
    }
    panel.onpaste = (e) => {
      const file = Array.from(e.clipboardData?.files || []).find((f) => f.type.startsWith('image/'))
      if (file) {
        e.preventDefault()
        e.stopPropagation()
        void importFile(file)
      }
    }
    action = async (cmd, arg) => {
      if (!current()) return
      if (cmd === 'save-orbit' && orbit && !savingView) {
        const key = saveKey()
        if (saved.has(key)) return
        const name = '3D · ' + Math.round(orbit.settings.view.yaw) + '° · ' + title
        const item = snapshot(r, lang, name, locks)
        item.orbit = saveView(orbit, refs)
        savingView = true
        saveLabel()
        try {
          if (await h.save(item)) saved.add(key)
        } finally {
          savingView = false
          if (current()) saveLabel()
        }
        return
      }
      if (cmd === 'back' && back) {
        back(orbit ? { ...options, locks, language: lang, references: refs } : undefined)
        return
      }
      if (cmd === 'baseline' && baseline && !reading) {
        pair(baseline, 'original')
        return
      }
      if (cmd === 'revert' && files?.sample && !reading) {
        pair(files.sample, false)
        return
      }
      if (cmd === 'trial' && files?.publicInput === 430 && !reading && !imported) {
        reading = true
        enable()
        try {
          trial ??= await cardCanvas({
            url: asset('assets/trial-flowers.png'),
            cols: 1,
            rows: 1,
            index: 0,
            aspect: 3 / 4,
          })
          if (current() && (tab === 'sample' || tab === 'compare') && !zoom) pair(trial, 'trial')
        } catch {
          if (current()) h.notify('试拍图未能载入，参考成片仍可查看。')
        } finally {
          reading = false
          if (current()) enable()
        }
        return
      }
      if (cmd === 'check' && files && !reading) {
        const result =
          tab === 'sample'
            ? files.sample
            : tab === 'compare' && imported !== 'original'
              ? importedImage || files.sample
              : undefined
        if (result)
          void openPoseCheck({
            target: files.doc,
            sketch: files.composition,
            photo: result,
            cache: measured,
            label:
              tab === 'sample' || !imported
                ? '参考成片'
                : imported === 'trial'
                  ? '本地试拍'
                  : '我的成图',
            lang,
            title,
            valid: current,
          })
        return
      }
      if (cmd === 'upload') {
        picker.click()
        return
      }
      if (cmd === 'view' && arg && Object.hasOwn(tabs, arg)) {
        switchView(arg as Tab)
        return
      }
      if (cmd === 'zoom') {
        zoom = !zoom
        panel.classList.toggle('prod-zoom', zoom)
        inspect()
        control('zoom').title = zoom ? '收起大图' : '放大查看'
        control('zoom').setAttribute('aria-label', control('zoom').title)
        control('zoom').setAttribute('aria-pressed', String(zoom))
        return
      }
      if (cmd === 'part' && arg) {
        selectedPart = arg
        summary()
        control('part/' + selectedPart)?.focus({ preventScroll: true })
        return
      }
      if (cmd === 'lang' && languages.includes(arg as Language)) {
        lang = arg as Language
        summary()
        return
      }
      if (cmd === 'refs') {
        if (arg === 'on' && rendered && !files?.sheet)
          return h.notify('未能读取参考图，请先下载文字包。')
        selectedPart = 'all'
        refs = arg === 'on'
        summary()
        return
      }
      if (cmd === 'comfy' && files) {
        const sd = direction(r, r.edit?.lang ?? 'sd', false, orbit)
        const trimmed = clipDraft(readParagraphs(sd.blocks), r.note)
        const positive = sd.edited
          ? sd.positive
          : [trimmed.camera, trimmed.person, trimmed.scene, trimmed.wardrobe, trimmed.pose, r.note]
              .filter(Boolean)
              .join(', ')
        h.generate({
          recipe: r,
          pack,
          positive,
          negative: sd.negative,
          guide: orbit?.guide,
          pose: files.doc,
          preview: files.composition,
          depth: files.matte,
        })
        return
      }
      const dir = direction(r, lang, refs, orbit)
      if (cmd === 'copy' || cmd === 'negative') {
        const part = sections(dir).find((x) => x.id === selectedPart)
        const value = cmd === 'copy' ? (part?.text ?? dir.positive) : dir.negative
        if (unsafeText(value)) return h.notify('请先从提示词中移除密钥或控制字符。')
        await h.copy(
          value,
          cmd === 'copy'
            ? part && part.id !== 'all'
              ? '已复制' + part.label + '片段'
              : '已复制当前生图指令'
            : '已复制负面词',
          current,
        )
        return
      }
      if (busy) return
      busy = true
      enable()
      try {
        if (cmd === 'picture' && files?.[tab]) {
          const selected = tab
          const crop = art.querySelector<HTMLCanvasElement>('canvas.is-cropped')
          const suffix =
            (selected === 'compare' && imported === 'original' ? '-same-view' : '') +
            (selected === 'compare' && imported === 'trial' ? '-trial-28471' : '') +
            (crop ? '-detail' : '')
          const b = await toPNG(crop ?? files[tab]!)
          if (current()) saveData(b, 'image/png', 'FrameCue-' + names[selected] + suffix + '.png')
        } else if (cmd === 'zip') {
          const code = lang,
            useImages = refs
          const out = await productionZip(r, code, useImages, files, orbit)
          if (current())
            saveData(
              new Uint8Array(out),
              'application/zip',
              'FrameCue-' + (useImages ? 'shot' : 'text') + '-' + code + '.zip',
            )
        }
      } catch (e) {
        if (current()) h.notify((e as Error).message)
      } finally {
        busy = false
        if (current()) enable()
      }
    }
    summary()
    // Yield one actual paint before decoding an imported sprite or drawing a new surface.
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )
    if (!current()) return
    try {
      const data = await productionImages(r, pack, 1500, orbit)
      if (!current()) return
      // Reproject the other recipe through this camera. Never label a
      // simulated wardrobe as a photograph or include it in the ZIP.
      if (orbit && options?.compareTo) {
        try {
          const other = options.compareTo
          const baselineView = replayOrbit(other, saveView(orbit, refs))
          if (!baselineView) throw Error()
          baseline = await renderComparison(orbitFrame(other, baselineView), baselineView.guide, pack)
          if (!current()) return
          data.compare = comparisonPanel(data.composition, baseline, 'original')
          imported = 'original'
          importedImage = baseline
        } catch {
          if (!current()) return
          h.notify('这个机位下原方案不可见，仅显示当前搭配。')
        }
      }
      tabsReady(data, (baseline || compare) && data.compare ? 'compare' : undefined)
    } catch {
      if (!current()) return
      art.innerHTML = '<p class="prod-loading" role="status">预览未能加载，仍可使用文字指令。</p>'
      art.setAttribute('aria-busy', 'false')
      rendered = true
      refs = false
      summary()
    }
  }
  return {
    fromBook: (r: Recipe, lang: Language, back: () => void) => open(r, undefined, back, true, lang),
    fromOrbit: (
      r: Recipe,
      orbit: Orbit,
      back: (next?: CameraOptions) => void,
      options?: CameraOptions,
    ) => open(r, orbit, back, false, options?.language ?? h.state.lang, options),
    act: async (cmd: string, arg?: string) => (cmd === 'open' ? open(h.state.recipe) : action(cmd, arg)),
    release: () => {
      action = async () => {}
    },
  }
}
