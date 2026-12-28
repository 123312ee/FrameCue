import { safe as esc, svgIcon as icon } from './assets.ts'
import {
  type Recipe,
  type Saved,
  type Lock,
  type Language,
  snapshot,
  titleFor,
  option,
} from './engine.ts'
import { type Pack } from './packs.ts'
import { fields, ratios } from './catalog.ts'
import { body } from './dialogs.ts'
import { effectiveFrame } from './drawing.ts'
import { enrichStage } from './shot-guide.ts'
import { pinTicket, resumeTicket, forgetTicket } from './pending.ts'
import { btn, active, glyph, plate, type Workspace } from './studio.ts'
import {
  api,
  profile,
  requestFor,
  shotView,
  capabilities,
  numericSeed,
  ShotUnavailable,
  type ShotOptions,
  type Progress,
  type ShotData,
  type CameraPlan,
} from './shoot.ts'

type Job = {
  recipe: Recipe
  language?: Language
  locks?: Lock[]
  key: string
  pinned?: boolean
  detached?: boolean
  cleared?: boolean
  retryable?: boolean
  retryCount?: number
  interrupt?: () => void
  options: ShotOptions
  status: Progress
  started: number
  skipped: string[]
  stopped?: boolean
}
type Print = Job & { url: string; status: Progress & { plan: CameraPlan } }
type Actions = {
  modal: HTMLDialogElement
  studio: Workspace
  show: (html: string) => void
  close: () => void
  save: (item: Saved) => Promise<void>
  notice: (message: string) => void
  apply: (r: Recipe, record?: boolean, lang?: Language, locks?: Lock[]) => void
  copy: (text: string) => Promise<void>
}
const caption: Record<string, string> = {
  mood: '表情',
  light: '光线',
  shoes: '鞋款',
  hosiery: '袜装',
  angle: '机位',
  face: '脸型',
  hair: '发型',
  body: '身形',
  style: '风格',
}
const elapsed = (ms: number) => Math.max(0, ms / 1000).toFixed(ms >= 10000 ? 0 : 1) + ' 秒'
const maxReads = 7
function failure(s: Progress) {
  switch (s.state) {
    case 'blocked':
      return '未通过成图检查，图片未保存。请改用有完整内衬的日常服装或其他合适的构图。'
    case 'invalid':
      return '选项和模型版本不一致，请刷新页面再试。'
    case 'expired':
      return '这次试拍已过期。可以带回搭配和种子重新调整。'
    case 'stopping':
    case 'cancelled':
      return '这次试拍已取消，搭配和种子仍可带回。'
    case 'failed':
      if (s.reason === 'startup_timeout')
        return '模型预热超过 10 分钟。请检查模型文件和可用内存，重启生图服务。'
      if (s.reason === 'render_timeout') return '本次生图超过 12 分钟。建议选择快速试拍或关闭跟随构图。'
      if (s.reason === 'worker_stopped') return '前一任务超时，生图服务已退出。请重启服务后再试。'
      return '试拍未完成。保留了全部选项，请检查模型服务。'
    default:
      return ''
  }
}
const label = (s: Progress) => {
  switch (s.state) {
    case 'queued':
      return '正在排队' + (s.ahead ? ' · 前面 ' + s.ahead + ' 组' : '')
    case 'loading':
      return '正在加载模型'
    case 'sampling':
      if (s.plan?.portraitSteps && s.step > s.plan.steps)
        return '细化面部 · ' + (s.step - s.plan.steps) + ' / ' + s.plan.portraitSteps
      return '绘制中 · ' + s.step + ' / ' + (s.plan?.steps ?? '–')
    case 'checking':
      return '正在检查成图'
    case 'done':
      return '正在取回图片'
    case 'reconnecting':
      return '正在恢复连接'
    default:
      return '准备构图'
  }
}
function preferences(o: ShotOptions, r: Recipe, busy: boolean, draft: string) {
  const seed = busy ? (o.seed === -1 ? '' : String(o.seed)) : draft
  const disabled = busy ? 'disabled' : ''
  // A valid facial region is checked by the worker once the job starts.
  const local =
    o.pose &&
    effectiveFrame(r) === 1 &&
    r.parts.style !== 4 &&
    r.parts.torso !== 5 &&
    shotView(r) === 'front'
  const toggle = (action: string, name: string, value: boolean, tip: string) =>
    btn(
      'shot/' + action,
      `<span>${name}</span><small>${tip}</small><i aria-hidden="true"></i>`,
      '',
      'shot-toggle',
      active(value) + ' ' + disabled,
    )
  return `<fieldset class="shot-settings" ${disabled}><legend>出图方式</legend><div class="shot-quality">
 ${(['quick', 'fine'] as const)
   .map((p) => {
     const mode = profile.passes[p]
     return btn(
       'shot/' + p,
       `<b>${p === 'quick' ? '快速试拍' : '精细成图'}</b><small>${mode.sizes[r.ratio].join('×')} · ${mode.steps} 步${local ? ' 最多+' + mode.portraitSteps : ''}</small>`,
       '',
       'quality',
       active(o.pass === p) + ' ' + disabled,
     )
   })
   .join('')}</div>
 ${capabilities.has('pose') ? toggle('pose', '跟随构图', o.pose, effectiveFrame(r) === 1 ? '引导全身姿势，正脸可局部细化' : '按示意图约束关节，耗时更长') : ''}
 ${capabilities.has('adapter') ? toggle('adapt', '服装适配', o.adapt, '使用原创服装图卡训练的参数') : ''}
 <label class="shot-seed">种子<input id="shot-seed" inputmode="numeric" pattern="[0-9]*" maxlength="10" placeholder="随机" value="${esc(seed)}" autocomplete="off" aria-label="图片种子，留空随机"></label>
 ${glyph('shot/roll', '换一个随机种子', 'dices', 'shot-roll')}
 </fieldset>`
}
function hints(r: Recipe, missed: string[]) {
  const customized = r.note || r.propName || r.subject || r.edit
  return `${missed.length ? `<p class="shot-caveat">自带模型不认识这些导入项，试拍会使用相近的基础款 · ${esc(missed.join('、'))}</p>` : ''}
 ${customized ? '<p class="shot-caveat">仅使用图卡参数，人物为 22 岁亚洲成年女性。自填人物、补充、手改稿和物品名称均不参与试拍。</p>' : ''}`
}
function summary(r: Recipe) {
  const labels = [
    option(r, 'face').name,
    fields.build[r.parts.build].name,
    option(r, 'outfit').name,
    option(r, 'scene').name,
  ]
  return `<div class="shot-summary"><strong>${esc(labels[2])} · ${esc(labels[3])}</strong><small>${esc([labels[0], labels[1], r.custom.pose?.name, fields.frame[effectiveFrame(r)].name, ratios[r.ratio]].filter(Boolean).join(' · '))}</small></div>`
}
function receipt(entry: Print) {
  const { plan, ms } = entry.status
  const o = entry.options
  return `<div class="shot-receipt"><h3>${icon('check', 17)} 已生成</h3>
 <dl><dt>尺寸</dt><dd>${plan.width} × ${plan.height} · ${o.pass === 'fine' ? '精细' : '快速'}</dd>
 <dt>模型用时</dt><dd>${elapsed(ms ?? 0)} · ${plan.steps} 步${plan.portraitSteps ? ' + 局部 ' + plan.portraitSteps + ' 步' : ''}</dd>
 <dt>种子</dt><dd>${o.seed}</dd>
 <dt>控制项</dt><dd>${[o.pose ? '跟随构图' : '自由构图', o.adapt ? '服装适配' : '基础模型'].join(' · ')}</dd></dl></div>
 <details class="shot-words"><summary>模型读取的提示词 ${icon('chevron-down', 15)}</summary>
 <p lang="en">${esc(plan.text)}</p>
 ${(plan.segments?.length ?? 1) > 1 ? '<small>长提示词按内容分段编码，共同用于这张图片。</small>' : ''}
 ${plan.portrait ? `<small>面部细化</small><p lang="en">${esc(plan.portrait)}</p>` : ''}
 ${plan.omitted.length ? `<small>受长度限制，本次省略了${esc(plan.omitted.map((s) => caption[s] || s).join('、'))}。</small>` : ''}
 ${btn('shot/copy', '复制模型提示词', 'copy', 'link tiny')}</details>
 <div class="shot-subactions">${btn('shot/restore', '用这组参数', 'rotate-ccw', 'plain minor')}${btn('shot/save', '存为方案', 'bookmark-plus', 'link small')}${btn('shot/delete', '移除', 'trash-2', 'link small')}</div>`
}
export function createCamera({ studio: s, modal, show, close, save, notice, apply, copy }: Actions) {
  const enabled = capabilities.has('photo')
  const history: Print[] = []
  const settings: ShotOptions = {
    pass: 'quick',
    seed: -1,
    pose: false,
    adapt: capabilities.has('adapter'),
  }
  let trusted: Pack | undefined
  let running: Job | undefined, selected: Print | undefined, failed: Job | undefined
  let poseChoice: boolean | undefined
  let draft = ''
  let error = '',
    fresh = false,
    compare = false
  const open = () => modal.open && !!modal.querySelector('.camera-window')
  function badge() {
    document.querySelectorAll<HTMLElement>('[data-shot-label]').forEach((el) => {
      el.textContent = running
        ? '生成中'
        : failed?.retryable
          ? '恢复试拍'
          : fresh
            ? failed
              ? '查看原因'
              : '看成图'
            : '内置试拍'
      el.closest('button')?.classList.toggle('processing', !!running)
    })
  }
  function draw() {
    const target = selected || running || failed
    const r = target?.recipe || s.recipe
    if (!target) settings.pose = poseChoice ?? (capabilities.has('pose') && effectiveFrame(r) === 1)
    const setup = target?.options || settings
    const preview = plate(r, 'diagram', 0, false, s.pack)
    const used = target?.skipped || requestFor(r, settings, trusted).missed
    const shown = selected && !compare
    const id = shown ? 'AI 成图' : '构图示意'
    const label = running ? '正在生图' : selected ? '试拍结果' : failed ? '试拍未完成' : '内置试拍'
    const result = selected
    const paused = !!failed?.retryable
    const waitingForImage = failed?.status.state === 'done'
    const disabled = running || paused ? 'disabled' : ''
    const save = result
      ? `<a href="${esc(result.url)}" download="FrameCue-${result.options.seed}.png" class="primary save-print">${icon('download', 17)}保存 PNG</a>`
      : ''
    const film = history.length
      ? `<div class="shot-history"><div class="shot-h-label"><span>本页试拍 · ${history.length}/8</span>${btn('shot/new', '当前搭配', 'plus', 'link small', disabled)}</div><div class="shot-strip">${history.map((item, i) => btn('shot/select/' + i, `<img alt="" src="${esc(item.url)}">`, '', 'shot-past', active(item === selected) + ` aria-label="查看${esc(titleFor(item.recipe))}，种子 ${item.options.seed}" ${disabled}`)).join('')}</div></div>`
      : ''
    const actions = running
      ? btn('close', '后台绘制', 'arrow-left', 'plain') + btn('shot/cancel', '取消生成', 'x', 'dark')
      : paused
        ? btn('shot/discard', waitingForImage ? '放弃取图' : '取消生成', 'x', 'plain') +
          btn('shot/resume', waitingForImage ? '重新取图' : '恢复连接', 'refresh-ccw', 'primary')
        : failed
          ? btn('shot/new', '当前搭配', 'arrow-left', 'plain') +
            btn('shot/recover', '调整这套搭配', 'pencil-line', 'primary')
          : selected
            ? btn('shot/again', '换个种子', 'refresh-ccw', 'plain') + save
            : btn('shot/run', '开始生成', 'sparkles', 'primary')
    const view = `<div class="shot-content"><div class="shot-layout">
   <div class="shot-view">
   <div class="shot-mat ${shown ? 'has-print' : ''}">${shown ? `<img class="shot-output" src="${esc(result!.url)}" alt="AI 生图 · ${esc(titleFor(r))}">` : preview.markup}
    <div class="shot-badges"><span>${icon(shown ? 'image' : 'pencil-ruler', 14)}${id}</span>${result ? btn('shot/compare', compare ? '看成图' : '对照构图', 'columns-2', 'shot-compare', active(compare)) : ''}</div>
    ${running ? `<div class="shot-progress" role="status"><div><strong data-shot-step></strong><span data-shot-time></span></div><progress aria-label="生成进度" max="100"></progress></div>` : ''}
   </div>
   ${film}</div>
   <div class="shot-config">
   ${summary(r)}${hints(r, used)}
   ${error ? `<div class="shot-alert" role="alert">${icon('triangle-alert', 17)}<span>${esc(error)}</span></div>` : ''}
   ${result ? receipt(result) : preferences(setup, r, !!running || !!failed, draft)}
   <p class="shot-privacy">${icon('shield-check', 15)}<span>${running ? '可关弹窗继续选款。允许浏览器临时存储时，刷新当前标签页可继续查看进度。请保留本页。' : result ? '本页保留最近 8 张。存为方案会记住搭配和种子，图片请另存 PNG 或长按保存。' : '只向当前工作台发送图卡编号、选项和可选的示意关节点。照片和自填文字留在浏览器。小模型可能画错脸、手和衣料。'}</span></p>
   </div></div></div><div class="shot-actions">${!running && !failed && !result ? btn('plan/open', '用千问', 'sparkles', 'link small plan-jump', 'title="使用百炼 Token Plan"') : ''}${actions}</div>`
    const before = modal.querySelector('.shot-content')?.scrollTop ?? 0
    const focused = document.activeElement?.getAttribute('data-do')
    show(body(label, view, 'camera-window'))
    if (!shown) enrichStage(modal, r, false, s.pack)
    const after = modal.querySelector('.shot-content')!
    if (!result) after.scrollTop = before
    if (focused)
      modal
        .querySelector<HTMLButtonElement>(`button[data-do="${CSS.escape(focused)}"]`)
        ?.focus({ preventScroll: true })
    if (running) sync()
  }
  function sync() {
    if (!running || !open()) return
    const { status, started, options } = running
    const txt = modal.querySelector('[data-shot-step]')!
    const message = running.retryCount
      ? (status.state === 'done' ? '重新取图' : '恢复连接') +
        ' · ' +
        running.retryCount +
        ' / ' +
        maxReads
      : label(status)
    if (txt.textContent !== message) txt.textContent = message
    modal.querySelector('[data-shot-time]')!.textContent = elapsed(performance.now() - started)
    const bar = modal.querySelector('progress')!
    if (status.state === 'sampling')
      bar.value =
        8 + (status.step / (profile.passes[options.pass].steps + (status.plan?.portraitSteps ?? 0))) * 76
    else if (status.state === 'checking' || status.state === 'done') bar.value = 94
    else bar.removeAttribute('value')
  }
  function discard(job: Job) {
    job.stopped = true
    job.interrupt?.()
    if (!job.status.id || job.cleared) return
    forgetTicket(job.status.id)
    if (!failure(job.status)) void api.clear(job.status.id)
    job.cleared = true
  }
  function halt() {
    const job = running
    if (!job) return
    discard(job)
    running = undefined
    badge()
  }
  // A ticket can outlive the server configuration that produced it. Leave the
  // receipt intact and normalize only the controls used for a subsequent shot.
  function supported(o: ShotOptions) {
    return {
      ...o,
      pose: o.pose && capabilities.has('pose'),
      adapt: o.adapt && capabilities.has('adapter'),
    }
  }
  function setOptions(o: ShotOptions) {
    Object.assign(settings, supported(o))
    poseChoice = settings.pose
    draft = settings.seed < 0 ? '' : String(settings.seed)
    return settings.pose !== o.pose || settings.adapt !== o.adapt
  }
  async function run(r: Recipe, settingsForShot: ShotOptions, previous?: Job) {
    if (running) return
    compare = false
    error = ''
    const options = supported(settingsForShot)
    if (options.seed < 0) options.seed = numericSeed()
    const { data, missed } = requestFor(r, options, trusted)
    const key = JSON.stringify(data)
    const { recipe, language, locks } = snapshot(
      r,
      previous?.language ?? s.lang,
      titleFor(r),
      previous?.locks ?? s.locks,
    )
    const prior = history.find((entry) => entry.key === key)
    if (prior) {
      // Only pixels and model parameters are shared. Keep the current local notes,
      // edits and import references when reusing an identical rendering.
      prior.recipe = recipe
      prior.language = language
      prior.locks = locks
      prior.skipped = missed
      history.splice(history.indexOf(prior), 1)
      history.unshift(prior)
      selected = prior
      draw()
      notice('已显示相同参数和种子的本页试拍')
      return
    }
    selected = undefined
    const job: Job = {
      recipe,
      language,
      locks,
      key,
      options,
      skipped: missed,
      started: performance.now(),
      status: { id: '', state: 'starting', step: 0 },
    }
    running = job
    draw()
    badge()
    return watch(job, data)
  }
  function pause(job: Job, ms: number) {
    return new Promise<void>((resolve) => {
      const finish = () => {
        job.interrupt = undefined
        resolve()
      }
      const timer = window.setTimeout(finish, ms)
      job.interrupt = () => {
        window.clearTimeout(timer)
        finish()
      }
    })
  }
  // A retry reads the same task. A finished image never goes through POST or
  // the renderer again, even after a manual resume.
  async function retrieve<T>(job: Job, get: (signal: AbortSignal) => Promise<T>) {
    for (let attempt = 1; !job.stopped && running === job; attempt++) {
      const controller = new AbortController()
      job.interrupt = () => controller.abort()
      try {
        const result = await get(controller.signal)
        job.retryCount = undefined
        return result
      } catch (cause) {
        if (job.stopped || cause instanceof ShotUnavailable) throw cause
        if (attempt >= maxReads) {
          job.retryable = true
          throw Error(
            job.status.state === 'done'
              ? '图片已生成，连续 7 次未能取回。可在网络恢复后重新取图，服务只短暂保留成图。'
              : '连续 7 次未能连接。可恢复连接查看原任务，也可取消生成。',
          )
        }
        job.retryCount = attempt
        sync()
      } finally {
        job.interrupt = undefined
      }
      await pause(job, Math.min(800 * 2 ** (attempt - 1), 10000))
    }
    return undefined
  }
  async function watch(job: Job, data?: ShotData) {
    let received = false
    try {
      if (data) {
        job.status = await api.create(data)
        if (!job.stopped && running === job) {
          const { recipe, key, options, skipped } = job
          job.pinned = pinTicket({
            recipe,
            language: job.language,
            locks: job.locks,
            key,
            options,
            skipped,
            id: job.status.id,
            since: Date.now(),
          })
        }
      }
      for (;;) {
        if (job.stopped || running !== job) return
        const status = job.status
        sync()
        const problem = failure(status)
        if (problem) {
          error = problem
          break
        }
        if (status.state === 'done') {
          if (!status.plan) throw Error('缺少成图参数，已保留当前搭配。')
          const blob = await retrieve(job, (signal) => api.image(status.id, signal))
          if (!blob || job.stopped || running !== job) return
          const entry: Print = {
            ...job,
            status: { ...status, plan: status.plan },
            url: URL.createObjectURL(blob),
          }
          history.unshift(entry)
          if (history.length > 8) URL.revokeObjectURL(history.pop()!.url)
          selected = entry
          received = true
          break
        }
        await pause(job, 800)
        const update = await retrieve(job, (signal) => api.inspect(status.id, signal))
        if (!update || job.stopped || running !== job) return
        job.status = update
      }
    } catch (cause) {
      if (!job.stopped && running === job)
        error =
          cause instanceof Error && /[\u3400-\u9fff]/u.test(cause.message)
            ? cause.message
            : '与生图服务的连接中断。已保留搭配，请检查网络。'
    } finally {
      if (job.status.id && !job.detached && !job.retryable) {
        // A cancellation may have preceded the POST response and its ID.
        if (job.stopped) discard(job)
        else {
          forgetTicket(job.status.id)
          if (received) void api.clear(job.status.id)
        }
      }
      if (running === job) {
        running = undefined
        failed = error ? job : undefined
        if (open()) draw()
        else {
          fresh = !!selected || !!failed
          notice(error || '试拍完成，点「看成图」查看')
        }
        badge()
      }
    }
  }
  function readSeed() {
    const field = modal.querySelector<HTMLInputElement>('#shot-seed')
    if (!field) return true
    const value = field.value.trim()
    if (value !== '' && (!/^\d{1,10}$/.test(value) || Number(value) > 2147483647)) {
      field.focus()
      notice('种子请填 0 到 2147483647 的整数，留空则随机')
      return false
    }
    draft = value
    settings.seed = value === '' ? -1 : Number(value)
    return true
  }
  async function act(command: string, arg?: string) {
    if (!enabled) return
    if (command === 'open') {
      if (running) selected = undefined
      else if (!fresh && selected && JSON.stringify(selected.recipe) !== JSON.stringify(s.recipe))
        selected = undefined
      fresh = false
      compare = false
      badge()
      draw()
      return
    }
    if (!open()) return
    if (command === 'cancel') {
      halt()
      error = ''
      draw()
      notice('本次生成已取消')
      return
    }
    if (running) return
    if (failed?.retryable) {
      const job = failed
      if (command === 'resume') {
        failed = undefined
        error = ''
        job.retryable = false
        job.retryCount = undefined
        running = job
        draw()
        badge()
        return watch(job)
      }
      if (command === 'discard') {
        discard(job)
        failed = undefined
        error = ''
        draw()
        badge()
        notice(
          job.status.state === 'done'
            ? '已放弃取图，已清除本页的恢复记录'
            : '已请求取消，已清除本页的恢复记录',
        )
      }
      return
    }
    if (failed) {
      if (command === 'recover') {
        const previous = failed
        failed = undefined
        error = ''
        const seed = previous.status.state === 'blocked' ? -1 : previous.options.seed
        const changed = setOptions({ ...previous.options, seed })
        apply(structuredClone(previous.recipe), true, previous.language, previous.locks)
        close()
        notice(
          changed
            ? '已带回上次搭配。当前模型未安装的控制项已关闭。'
            : '已带回上次搭配，可调整服装和构图',
        )
        return
      }
      if (!['new', 'select'].includes(command)) return
      failed = undefined
    }
    if (!['roll', 'select', 'new'].includes(command) && !readSeed()) return
    error = ''
    if (command === 'run') return run(s.recipe, { ...settings })
    if (command === 'again' && selected)
      return run(selected.recipe, { ...selected.options, seed: -1 }, selected)
    if (command === 'copy' && selected) return copy(selected.status.plan.text)
    if (command === 'save' && selected) {
      const title = ('试拍 ' + selected.options.seed + ' · ' + titleFor(selected.recipe)).slice(0, 50)
      return save({
        title,
        recipe: structuredClone(selected.recipe),
        language: selected.language,
        locks: selected.locks,
        shot: { ...selected.options },
      })
    }
    if (command === 'restore' && selected) {
      const r = structuredClone(selected.recipe),
        { language, locks } = selected
      const changed = setOptions(selected.options)
      selected = undefined
      compare = false
      apply(r, true, language, locks)
      draw()
      notice(
        changed
          ? '已带回搭配并固定种子。当前模型未安装的控制项已关闭。'
          : '已带回搭配并固定种子，可修改后再试拍',
      )
      return
    }
    compare = command === 'compare' ? !compare : false
    if (command === 'select') selected = history[Number(arg)]
    if (command === 'new') selected = undefined
    if (command === 'roll') draft = String((settings.seed = numericSeed()))
    if (command === 'quick' || command === 'fine') settings.pass = command
    if (command === 'adapt') settings.adapt = !settings.adapt
    if (command === 'pose') poseChoice = settings.pose = !settings.pose
    if (command === 'delete' && selected) {
      history.splice(history.indexOf(selected), 1)
      URL.revokeObjectURL(selected.url)
      selected = history[0]
    }
    draw()
  }
  if (enabled) {
    window.addEventListener('pagehide', (event) => {
      if (!running || event.persisted) return
      if (!running.pinned) return halt()
      running.detached = true
      running.stopped = true
      running.interrupt?.()
      running = undefined
    })
    const ticket = resumeTicket()
    if (ticket) {
      const { id, since, recipe, options, key, skipped } = ticket
      running = {
        recipe,
        language: ticket.language,
        locks: ticket.locks,
        key,
        options,
        skipped,
        pinned: true,
        started: performance.now() - Math.max(0, Date.now() - since),
        status: { id, state: 'reconnecting', step: 0 },
      }
      void watch(running)
    }
    modal.addEventListener('input', (e) => {
      const field = e.target as HTMLInputElement
      if (field.id === 'shot-seed') draft = field.value
    })
    modal.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.target as Element).id === 'shot-seed') {
        e.preventDefault()
        void act('run')
      }
    })
  }
  function recall(o: ShotOptions) {
    if (!enabled) return '已载入搭配。此版本未启用生图服务。'
    const changed = setOptions(o)
    if (!running && !failed?.retryable) {
      selected = undefined
      failed = undefined
      error = ''
      fresh = false
      badge()
    }
    if (changed) return '已恢复种子。当前模型未安装的控制项已关闭。'
    return '已载入搭配与试拍参数，种子 ' + draft
  }
  return {
    act,
    badge,
    recall,
    preload: (pack: Pack) => {
      if (capabilities.has('custom')) trusted = pack
    },
  }
}
