import { strFromU8, unzipSync } from 'fflate'
import { controlFrame } from './pose-check.ts'
import { checkedBrief, photoControl } from './portrait-brief.ts'
import { renderSkeleton, type PoseDocument } from './skeleton.ts'
import { matchingTemplateTags } from './template-kit.ts'
import type { Pack } from './packs.ts'
import type { Shot } from './stage.ts'
import { direction } from './direction.ts'

export type PoseGuide = { map: PoseDocument; prompt: string; credit: string }

export type GalleryTransfer = {
  guide: PoseGuide
  preview: HTMLImageElement | null
  template?: { id: string; work: Shot }
  current: () => boolean
  back: () => void
}

// Never forward an image supplied by a ZIP. Re-draw the skeleton from the
// detected coordinates, exactly as in the gallery. Keep attribution local.
export async function readPoseGuide(file: Blob): Promise<PoseGuide> {
  const invalid = '请选择从模板详情或真人动作参考中点「导出姿态包」保存的 ZIP。'
  if (!file.size || file.size > 4 * 1024 ** 2) throw Error(invalid)
  const keys = new Set(['prompt-zh.txt', 'openpose.json', 'ATTRIBUTION.txt', 'openpose.png'])
  try {
    const content = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (entry) => {
        if (!keys.delete(entry.name)) throw Error()
        if (entry.name === 'openpose.png') return false
        if (!entry.originalSize || entry.originalSize > 192 * 1024) throw Error()
        return true
      },
    })
    if (keys.size) throw Error()
    const text = (name: string) => checkedBrief(strFromU8(content[name]))
    const data = JSON.parse(text('openpose.json'))
    if (
      data.version !== 1.3 ||
      !Number.isSafeInteger(data.canvas_width) ||
      !Number.isSafeInteger(data.canvas_height)
    )
      throw Error()
    const map = photoControl(data)
    if (!map) throw Error()
    return { map, prompt: text('prompt-zh.txt'), credit: text('ATTRIBUTION.txt') }
  } catch {
    throw Error(invalid)
  }
}

export function fitGuide(map: PoseDocument, width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, width, height)
  const { w, h, x, y } = controlFrame(map, width, height)
  ctx.drawImage(renderSkeleton(map), x, y, w, h)
  return canvas
}
export function possiblePoseModel(name: string) {
  return (
    !!name &&
    !/depth|canny|lineart|line_art|scribble|normalbae|softedge|inpaint|qr_code|tile[_-]|ip[-_]?adapter/i.test(
      name,
    )
  )
}
export function checkGuideModel(name: string) {
  if (!possiblePoseModel(name))
    throw Error('姿态包需要匹配的 OpenPose 控制模型。请在「姿势控制」中选择，或移除姿态包。')
}

// Keep one framing and give the smaller CPU writer the actual picture
// details, without boilerplate instructions, comparisons or event names.
function poseKeywords(s: string) {
  // In a long caption details of the gaze can otherwise occupy the entire
  // English pose budget before the model reaches a supporting hand or leg.
  const clauses = s
    .split('\n')[0]
    .split(/[，。；]/)
    .map((v) => v.trim())
    .filter(Boolean)
  if (clauses.length < 6) return s
  const focus = clauses.filter(
    (x) =>
      /支撑|承重|支点|重心|贴冰|刀尖|鞋跟|撑在|托住|托着|托下|托腮|托起|抓住|扶住|搭在|平撑|折叠|屈膝|[腿膝]|跪|躺|坐|蹲|握|举|撑|持|迈|贴地/.test(
        x,
      ) && !/看不到|画外|不[明详]|不可见|无法|拍摄|镜头|机位/.test(x),
  )
  if (!focus.length) return s
  const top = [
    clauses[0],
    ...focus.filter((x) => /支撑|承重|支点|重心|贴冰|触地|轻触冰/.test(x)).slice(0, 3),
    ...focus.slice(0, 6),
    ...clauses.filter((x) => /[手臂腕肘]|指尖|手掌|[左右]脚/.test(x)).slice(0, 4),
  ]
  return [...new Set(top)]
    .slice(0, 10)
    .sort((a, b) => clauses.indexOf(a) - clauses.indexOf(b))
    .join('，')
    .replace(/下巴|下颏/g, '下巴 (chin)')
    .replace(/托腮/g, '托腮 (hand against cheek)')
}

export function guideSource(value: string) {
  const text = checkedBrief(value)
  const parts = text.split(/\n\s*\n/)
  const last = parts.at(-1)!
  if (
    parts.length < 5 ||
    !/^(横幅|竖幅|方形)单人写真/.test(last) ||
    !last.includes('按人物自身区分左右')
  )
    return text
  // Drop only generated instructions. A hand-edited paragraph is retained.
  const source = parts
    .map((s) =>
      s
        .replace(
          '按人物自身区分左右，保留画面边界和遮挡。皮肤纹理自然，手指分明，光影和接触阴影一致。只出一张照片，画面无文字或界面。',
          '',
        )
        .replace('保留动作需要的支撑物和接触位置。衣物和背景按本次搭配，布料褶皱跟随关节弯曲。', ''),
    )
    .filter(Boolean)
  if (source.length !== 5) return text
  const [person, wardrobe, pose, scene, camera] = source
  return [
    'person ' + person,
    'wardrobe ' + wardrobe,
    'pose ' + poseKeywords(pose),
    'scene ' + scene.replace(/^[^。，]{1,30}(?:锦标赛|世锦赛|公开赛|电影节|发布会|首映礼)(?=.{2,})/, ''),
    'camera ' + camera,
  ].join('\n')
}

// Treat anatomical side and position in the frame as independent facts.
// Only translate explicit, complete clauses. Do not infer a mirror from
// facing direction, assign an unseen joint or rewrite a free-form source.
function keepDirections(tags: string, motion: string) {
  const side = (x: string) => (x === '左' ? 'left' : 'right')
  const fixed = new Map<string, string>()
  const add = (part: string, value: string) => {
    if (fixed.has(part) && fixed.get(part) !== value)
      throw Error('同一肢体出现了不同的方向或姿势。已保留原稿，请核对动作。')
    fixed.set(part, value)
  }
  for (const x of motion.split(/[，,。；;\n]/).map((t) => t.trim())) {
    const ext = x.match(
      /^([左右])(手臂|臂|腿)(?:从[肩身]后|沿(?:平台|地面|台面|床面|肩膀方向))?(?:水平|斜|横)?(?:伸[向到至]|[向往朝])画面([左右])([上下]?)(?:方|侧|边)?(?:斜|横|平)?(?:伸[出长直]?)?$/,
    )
    if (ext && x.includes('伸')) {
      const limb = side(ext[1]) + (ext[2] === '腿' ? ' leg' : ' arm')
      const vertical = ext[4] === '上' ? 'upper ' : ext[4] === '下' ? 'lower ' : ''
      add(limb, limb + ' reaching toward the ' + vertical + side(ext[3]) + ' of the frame')
    }
    const fold = x.match(/^([左右])腿(在身前)?折叠$/)
    if (fold) {
      const limb = side(fold[1]) + ' leg'
      add(limb, limb + ' folded' + (fold[2] ? ' in front' : ''))
    }
    const rest = x.match(
      /^(?:身体|躯干|上身)?由([左右])侧?臀(腿|部)?[和与]([左右])(?:手)?掌(?:共同|一同)?支撑$/,
    )
    if (rest)
      add(
        'support',
        'supported by ' +
          side(rest[1]) +
          ' hip' +
          (rest[2] === '腿' ? ' and thigh' : '') +
          ' and ' +
          side(rest[3]) +
          ' palm',
      )
  }
  if (!fixed.size) return tags
  const kept = tags.split(', ').filter((t) => {
    if (
      fixed.has('support') &&
      /^(?:body )?(?:supported by|resting on|supported on) (?:the )?(?:left|right) (?:hip|buttock|thigh|palm)/i.test(
        t,
      )
    )
      return false
    const m = t.match(
      /^(?:the |her )?(?:(left|right|both) )?(arms?|legs?)\b (?:is |are )?(?:fold|bend|bent|stretch|reach|extend|straight|cross|point)/i,
    )
    if (!m) return true
    const part = m[2].toLowerCase().replace(/s$/, '')
    const from = m[1]?.toLowerCase()
    if (from === 'left' || from === 'right') {
      if (fixed.has(from + ' ' + part)) return false
      // A different limb may be correct. Discard a duplicated direction
      // only if the source explicitly assigns it to the opposite limb.
      const other = fixed.get((from === 'left' ? 'right ' : 'left ') + part)
      const dest = t.match(/\b(left|right)(?: side)? of (?:the )?(?:frame|image|picture)\b/i)?.[1]
      return !dest || !other?.endsWith(dest.toLowerCase() + ' of the frame')
    }
    return !fixed.has('left ' + part) && !fixed.has('right ' + part)
  })
  kept.splice(1, 0, ...fixed.values())
  return kept.join(', ')
}

export function guideTags(fields: Record<string, string>, source = '') {
  const names = ['person', 'wardrobe', 'pose', 'scene', 'camera']
  const lines = names.map((k) => {
    const s = fields?.[k]?.trim() ?? ''
    // Do not keep a word truncated by the llama.cpp schema limit.
    const max = k === 'pose' ? 270 : 144
    return (s.length >= max && s.includes(',') ? s.slice(0, s.lastIndexOf(',')) : s).replace(
      /[,; .]+$/,
      '',
    )
  })
  if (source && /\p{Script=Han}/u.test(source)) {
    // A tiny model may invent a weight-bearing leg or confuse round eyes
    // with a round face. Drop unsupported extra tags, never flip sides.
    const clean = (s: string, keep: (tag: string) => boolean) =>
      s
        .split(/[,;]/)
        .map((x) => x.trim())
        .filter((x) => x && keep(x))
        .join(', ')
    lines[0] = clean(
      lines[0],
      (tag) => !/\bround(?:ed)? face\b/i.test(tag) || /圆(?:形|润的?)?脸/.test(source),
    )
    // Keep physical contacts when the small writer interprets 台面 as
    // furniture or confuses an elbow moving outward with a straight arm.
    const paragraphs = source.split(/\n\s*\n/)
    const motion =
      source.match(/^pose (.+)$/m)?.[1] ??
      (paragraphs.length >= 5 && paragraphs.at(-1)!.includes('按人物自身区分左右')
        ? paragraphs[2].split('\n')[0]
        : source)
    if (/平台/.test(motion) && !/桌|餐台|吧台|柜台|操作台|梳妆台/.test(source)) {
      lines[2] = lines[2].replace(/\btable(?:top| surface)?\b/gi, 'platform')
    }
    if (
      /肘(?:尖|部)?向(?:两旁|两侧|外)(?:撑|张)开/.test(motion) &&
      /叉腰|压在两侧腰间|双手扶腰/.test(motion)
    ) {
      lines[2] = lines[2].replace(
        /\barms (?:spread|stretched|extended)(?: out)?(?: to (?:the )?sides)?\b/gi,
        'elbows out',
      )
    }
    if (/鞋跟抬高|脚跟抬起|踮起脚跟/.test(motion) && /刀尖轻触|脚尖(?:轻触|点地|触地)/.test(motion)) {
      lines[2] = lines[2].replace(/\bfoot (?:lifted|raised)\b/gi, 'heel raised')
    }
    lines[2] = clean(lines[2], (tag) => {
      if (
        /^(?:standing|standing upright|seated|sitting)$/i.test(tag) &&
        /近景|特写|胸部以上|腰部以上/.test(source) &&
        !/站[开立姿在]|站着|坐[在姿于着]|侧坐|端坐|落座/.test(motion)
      )
        return false
      if (!/\b(?:weight|weight-bearing|weighted)\b/i.test(tag)) return true
      const side = tag.match(/\b(left|right)\b/i)?.[1]?.toLowerCase()
      if (!side) return /支撑|承重|重心|负重/.test(source)
      const limb = side === 'left' ? '左' : '右'
      return source
        .split(/[，。；\n]/)
        .some(
          (x) =>
            x.includes(limb) &&
            /(?:承重|重心|负重)/.test(x) &&
            !x.includes('画面' + limb) &&
            !/(?:不|没|未|无).{0,3}(?:承重|重心|负重)/.test(x),
        )
    })
    if (lines[2]) lines[2] = keepDirections(lines[2], motion)
    if (
      /托.{0,2}(?:下巴|下颏|腮)/.test(source) &&
      /\bneck\b/i.test(lines[2]) &&
      !/\b(?:chin|cheek|jaw)\b/i.test(lines[2])
    )
      throw Error('托腮位置可能被误译成颈部。已保留原稿，请核对手指接触点。')
  }
  if (
    !lines[0] ||
    !lines[2] ||
    lines.some((x) => /[^ -~]/.test(x)) ||
    (/(?:full[ -]?(?:body|length)|head to toe)/i.test(lines[4]) &&
      /(?:close[ -]?up|headshot|bust shot)/i.test(lines[4]))
  )
    throw Error('本机模型缺少人物或动作、混入其他语言或给出了冲突的景别。已保留原稿。')
  return checkedBrief(lines.filter(Boolean).join(', '))
}

export const guidePanel =
  '<div class="guide-file">' +
  '<input type="file" accept=".zip,application/zip" id="guideFile" hidden>' +
  '<button type="button" class="quiet" id="guideLoad">选用姿态包</button>' +
  '<small id="guideStatus" role="status">可载入模板详情或真人动作参考导出的姿态 ZIP。</small>' +
  '<div id="guideInfo" hidden><div class="line"><button type="button" class="quiet" id="guideTranslate">本机转英文标签</button>' +
  '<button type="button" class="plain" id="guideRemove">移除姿态包</button></div>' +
  '<small>只使用重绘骨架和下方文字。SD 1.5 建议用英文。移除会还原选包前的稿件。</small></div></div>' +
  '<details id="guideCompare" hidden><summary></summary><p tabindex="0"></p></details>'

// Keep the pre-import camera, text and 3D controls intact for a one-click
// return. The photo package exists only while this configuration is open.
export function bindPoseGuide(
  root: HTMLElement,
  nominal: number,
  sizes: (aspect: number) => string[],
  defaultModel: () => string,
  translate: (text: string, signal: AbortSignal) => Promise<string>,
  pack: Pack,
  gallery?: GalleryTransfer,
) {
  const at = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const pick = (name: string) => at<HTMLSelectElement>('[data-key="' + name + '"]')
  const input = at<HTMLInputElement>('#guideFile'),
    pos = at<HTMLTextAreaElement>('#pos'),
    neg = at<HTMLTextAreaElement>('#neg')
  const defaults = { positive: pos.value, negative: neg.value }
  let guideDraft: { positive: string; negative: string; tags?: string } | undefined
  const load = at<HTMLButtonElement>('#guideLoad'),
    status = at('#guideStatus'),
    alt = at('#guideInfo')
  const convert = at<HTMLButtonElement>('#guideTranslate')
  const source = pick('source'),
    guide = pick('guide'),
    control = pick('control')
  const initial = status.textContent
  const notice = at('#textOrigin')
  const labels = (aspect: number) => {
    const names = sizes(aspect)
    ;[...pick('quality').options].forEach((option, i) => (option.textContent = names[i]))
  }
  let active: PoseGuide | undefined,
    restore: (() => void) | undefined,
    working = false
  let cancel: AbortController | undefined
  let zh = ''
  let saved: { original: string; translated: string; template?: boolean } | undefined
  const reference = at<HTMLDetailsElement>('#guideCompare')
  function updateLabel() {
    const other = zh || (saved?.original === pos.value ? saved.translated : '')
    reference.hidden = !other
    if (!other) reference.open = false
    reference.querySelector('summary')!.textContent =
      (zh ? '对照转换前的文字' : '对照英文稿') + ' · 仅供查看'
    const text = reference.querySelector('p')!
    if (text.textContent !== other) {
      text.textContent = other
      text.scrollTop = 0
    }
    if (!convert.disabled)
      convert.textContent = zh
        ? '恢复转换前的文字'
        : saved?.original === pos.value
          ? saved.template
            ? '用模板英文标签'
            : '取回英文稿'
          : '本机转英文标签'
  }
  pos.addEventListener('input', updateLabel)
  load.onclick = () => input.click()
  input.onchange = async () => {
    const file = input.files?.[0]
    input.value = ''
    if (!file || working || active) return
    working = load.disabled = true
    try {
      const ref = await readPoseGuide(file)
      if (root.isConnected) install(ref)
    } catch (err) {
      if (root.isConnected) status.textContent = err instanceof Error ? err.message : '姿态包不可用'
    } finally {
      load.disabled = working = false
    }
  }
  function install(ref: PoseGuide) {
    const preview = renderSkeleton(ref.map)
    preview.setAttribute('aria-label', '从姿态包关键点重绘的控制图')
    const pair = document.createElement('div')
    pair.className = 'guide-pair'
    const show = (canvas: HTMLCanvasElement, title: string) => {
      const figure = document.createElement('figure')
      const caption = document.createElement('figcaption')
      caption.textContent = title
      figure.append(canvas, caption)
      pair.append(figure)
    }
    const original = ref === gallery?.guide ? gallery.preview : null
    if (original?.complete && original.naturalWidth && original.naturalHeight) {
      const photo = document.createElement('canvas')
      const scale = Math.min(1, 640 / Math.max(original.naturalWidth, original.naturalHeight))
      photo.width = Math.max(1, Math.round(original.naturalWidth * scale))
      photo.height = Math.max(1, Math.round(original.naturalHeight * scale))
      photo.getContext('2d')!.drawImage(original, 0, 0, photo.width, photo.height)
      photo.setAttribute('aria-label', '仅在此页对照的原片')
      show(photo, '原片 · 仅供对照')
    }
    show(preview, '发送给模型的骨架')
    const template = ref === gallery?.guide ? gallery.template : undefined
    const oldNegative = neg.value
    const old = [source.value, guide.value, control.value, pos.value, pick('checkpoint').value]
    restore = () => {
      cancel?.abort()
      pair.remove()
      source.value = old[0]
      guide.value = old[1]
      control.value = pick('checkpoint').value === old[4] ? old[2] : defaultModel()
      source.disabled = guide.disabled = false
      pos.value = old[3]
      if (template) neg.value = oldNegative
      guideDraft = undefined
      labels(nominal)
      load.hidden = false
      alt.hidden = true
      notice.hidden = false
      status.textContent = initial
      convert.disabled = false
      zh = ''
      saved = undefined
      updateLabel()
      active = restore = undefined
    }
    active = ref
    alt.before(pair)
    alt.hidden = false
    load.hidden = notice.hidden = true
    const tags = matchingTemplateTags(ref, pack)
    status.textContent =
      (tags ? '模板投影' : '姿态控制') +
      ' · ' +
      ref.map.canvas_width +
      ' × ' +
      ref.map.canvas_height +
      ' · 文生图 + OpenPose'
    source.value = 'text'
    guide.value = 'pose'
    source.disabled = guide.disabled = true
    control.value = defaultModel() || control.value
    pos.value = ref.prompt
    // A direct template trial must not send the studio's manual negative prompt.
    if (template) neg.value = direction(template.work.recipe, 'sd', false).negative
    guideDraft = { positive: pos.value, negative: neg.value, tags }
    if (tags) saved = { original: ref.prompt, translated: tags, template: true }
    updateLabel()
    labels(ref.map.canvas_width / ref.map.canvas_height)
  }
  if (gallery) {
    install(gallery.guide)
    root.closest('dialog')!.querySelector<HTMLButtonElement>('#guideBack')!.onclick = () => {
      cancel?.abort()
      gallery.back()
    }
  }
  at('#guideRemove').onclick = () => restore?.()
  convert.onclick = async () => {
    if (!active) return
    if (zh) {
      saved = pos.value.trim() ? { original: zh, translated: pos.value } : undefined
      pos.value = zh
      zh = ''
      status.textContent = saved ? '已恢复原稿，本次编辑的英文稿可直接取回。' : '已恢复原稿。'
      updateLabel()
      return
    }
    if (saved?.original === pos.value) {
      zh = saved.original
      pos.value = saved.translated
      status.textContent = saved.template
        ? '已使用本套模板的 SD 英文标签，无需写词模型。'
        : '已取回英文稿，未重新调用模型。'
      updateLabel()
      return
    }
    const ref = active,
      raw = pos.value,
      modal = root.closest('dialog')!
    const controller = (cancel = new AbortController())
    const stop = () => controller.abort()
    modal.addEventListener('close', stop, { once: true })
    convert.disabled = true
    convert.textContent = '正在转换…'
    try {
      const next = checkedBrief(await translate(checkedBrief(raw), controller.signal))
      if (!root.isConnected || active !== ref || controller.signal.aborted) return
      if (pos.value !== raw) throw Error('文字已变更，保留你的新稿。')
      zh = raw
      pos.value = next
      status.textContent = '已转成英文标签，请核对左右、颜色和支撑位置。'
    } catch (err) {
      if (root.isConnected && !controller.signal.aborted)
        status.textContent = err instanceof Error ? err.message : '未能转换，请先启动本机写词服务。'
    } finally {
      modal.removeEventListener('close', stop)
      if (active === ref) {
        convert.disabled = false
        updateLabel()
      }
    }
  }
  return () => {
    if (working || convert.disabled) throw Error('请等姿态包或文字处理完毕。')
    if (active) checkGuideModel(control.value)
    const draft = guideDraft ?? defaults
    const promptEdited =
      neg.value !== draft.negative || (pos.value !== draft.positive && pos.value !== guideDraft?.tags)
    return { ref: active, promptEdited }
  }
}
