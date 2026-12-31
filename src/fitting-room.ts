import { $, btn, panel, dialog, toast } from './ui.ts'
import { safe, saveData } from './assets.ts'
import { fields } from './catalog.ts'
import { snapshot, exportSaved, fromPreset, type Recipe } from './engine.ts'
import { currentCloset } from './closet.ts'
import { hasLockedAnkle, mirrorEdits } from './rig-edits.ts'
import type { Frame, Shot } from './stage.ts'
import { visibleShots } from './visible-shots.ts'
import { anchorFor } from './editing-view.ts'
import { fittingPlan, fittingChoice } from './fitting-plan.ts'
import { inspectGlb, maxGlbBytes } from './fitting-asset.ts'
import { fixed, type Studio } from './workspace.ts'
import type { Zone } from './mixes.ts'
import { sameData } from './same-data.ts'
import type { loadAvatar } from './fitting-adapter.ts'

type Avatar = Awaited<ReturnType<typeof loadAvatar>>
type Options = ReturnType<typeof fittingPlan>
type Row = Options[number]
type Action = (work?: Shot, blink?: boolean) => void
const outfits = { A: '开衫叠穿', B: '哑光棉上衣', C: '缎面上衣' }
const motion = { AA01: '放松站立', BM00: '拢发插袋', BM08: '侧身回望' }
const status = (a: Avatar) => (a.info.fixture ? '工程夹具 · 非写实' : '本机试装 · 写实待验')
const label = (p: Row) => [outfits[p.outfit], motion[p.pose], fields.light[p.light].name].join(' · ')
const message = (e: unknown) =>
  e instanceof Error && !(e instanceof TypeError || e instanceof SyntaxError)
    ? e.message.slice(0, 110)
    : '模型文件不完整或格式不匹配'
export function fittingRoom(refresh: () => void) {
  let serial = 0,
    pending = false,
    issue = ''
  let current: Avatar | undefined
  let stopCards: (() => void) | undefined
  let refreshPanel: (() => void) | undefined
  function release(reason = '') {
    serial++
    pending = false
    issue = reason
    current?.dispose()
    current = undefined
    if (reason) refreshPanel?.()
  }
  function close() {
    stopCards?.()
    release()
  }
  window.addEventListener('pagehide', (event) => {
    const unloaded = pending || !!current
    if (stopCards && $('#fitChoices') && dialog().open) dialog().close()
    close()
    if (event.persisted && unloaded) issue = '模型已卸载，请重新载入'
  })
  // A page restored from the back-forward cache retains its DOM and canvas
  // pixels even though the previous GPU resources have been released.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refresh()
  })
  const reason = (r: Recipe) => {
    if (pending) return '正在检查模型'
    if (!current) return issue
    const choice = fittingChoice(r)
    if (!choice) return '仅支持 #001 的指定人物、服装、动作和光线'
    if (!current.info.combinations.includes(choice.id)) return '模型缺少此服装、动作或光线'
    return ''
  }
  function hint(r: Recipe) {
    const why = reason(r)
    return why ? '构图预览 · ' + why : current ? status(current) : ''
  }
  async function load(file: File) {
    release()
    pending = true
    const token = serial
    const stale = () => token !== serial
    try {
      if (file.size > maxGlbBytes) throw Error('请使用 64 MiB 以内的 GLB')
      if (!/\.glb$/i.test(file.name)) throw Error('只接受单个自含 GLB')
      const bytes = await file.arrayBuffer()
      if (stale()) return
      const info = inspectGlb(bytes)
      const { loadAvatar } = await import('./fitting-adapter.ts')
      if (stale()) return
      const avatar = await loadAvatar(
        bytes,
        info,
        () => {
          if (stale()) return
          release('图形上下文已丢失，请重新载入')
          refresh()
        },
        stale,
      )
      if (stale()) {
        avatar.dispose()
        return
      }
      current = avatar
    } catch (e) {
      if (!stale()) issue = message(e)
    } finally {
      if (!stale()) pending = false
    }
  }
  async function preview(f: Frame, blink: number) {
    const model = current
    if (!model) return
    const choice = fittingChoice(f.work.recipe)
    if (!choice || !model.info.combinations.includes(choice.id)) return
    try {
      const canvas = await model.paint(f, choice, blink)
      if (!canvas || current !== model) return
      canvas.dataset.viewer = model.info.fixture ? 'fixture' : 'local'
      return canvas
    } catch (e) {
      if (current === model) release(message(e))
      return
    }
  }
  function show(app: Studio, onChoose: Action) {
    if (app.night) return
    stopCards?.()
    const plans = fittingPlan()
    const selected = fittingChoice(app.r)
    const info = current?.info
    const first = selected?.id
    const active = !!current && !reason(app.r)
    const makeCell = (row: Row) =>
      '<button type="button" data-fit-id="' +
      row.id +
      '" aria-pressed="' +
      (row.id === first) +
      '" title="' +
      safe(label(row)) +
      '"><span class="fit-card" data-thumbnail="' +
      row.id +
      '"></span><b>' +
      row.outfit +
      ' · ' +
      motion[row.pose] +
      '</b><small>' +
      safe(fields.light[row.light].name) +
      '</small></button>'
    const statusText = current
      ? status(current) + ' · ' + info!.combinations.length + ' 个可试组合'
      : '写实样例待验'
    panel(
      '海边针织开衫 · 试装对照',
      '<div class="fit-intro"><div><strong>#001 &nbsp; ' +
        safe(statusText) +
        '</strong>' +
        '<p class="caption">三种穿搭、三个动作、两种光线。下方为可编辑的构图计划，只有开衫拢发的初始光线配有样片。</p></div>' +
        '<button type="button" id="fitExport" class="secondary">导出 18 组方案</button></div>' +
        '<div class="fit-upload"><p id="fitState" role="status">' +
        safe(
          reason(app.r) ||
            (info
              ? info.model + ' · ' + info.author + ' · ' + info.license + ' · ' + info.joints + ' 关节'
              : '构图预览可直接使用。可选载入适配 #001 的授权角色。'),
        ) +
        '</p>' +
        '<details ' +
        (issue ? 'open' : '') +
        '><summary>本机 GLB 与缺件检查</summary>' +
        '<p class="caption">当前只接受按 #001 规范制作的自含 GLB。需要 53 关节、独立手掌与拇指、眼睑、发型、鞋、牛仔裤和对应上衣蒙皮。上限 64 MiB，需 WebGL 2。文件仅当前会话可用，不会进入方案、控制图或生图请求。</p>' +
        '<label><input id="fitRights" type="checkbox"> 我确认这是有本机使用许可的成年角色或项目工程夹具</label>' +
        '<div class="fit-commands"><input id="fitFile" type="file" accept=".glb,model/gltf-binary" aria-label="选择本机 GLB" disabled>' +
        (current ? '<button class="plain" id="fitRemove">卸载本机模型</button>' : '') +
        '</div></details>' +
        (active
          ? '<div class="fit-commands"><button class="plain" id="fitShow">查看本机试装</button><button class="plain" id="fitBlink">检查眨眼</button></div>'
          : '') +
        '</div>' +
        '<p class="fit-legend"><span>A　罗纹开衫与内搭</span><span>B　哑光棉上衣</span><span>C　缎面上衣</span></p>' +
        '<div id="fitChoices">' +
        plans.map(makeCell).join('') +
        '</div>',
      btn('close', '返回工作台', 'ChevronLeft', 'secondary'),
      'wide fitting-sheet',
    )
    const file = $<HTMLInputElement>('#fitFile')
    const state = $('#fitState')
    const d = dialog(),
      list = $('#fitChoices')
    let dead = false
    const live = () => !dead && list.isConnected && d.open
    const cards = visibleShots(list, app.pack, 18)
    cards.show(
      plans.map((row) => ({
        id: row.id,
        key: 'plan-' + row.id,
        title: label(row),
        edge: 344,
        plan: true,
        get: () => ({ recipe: row.recipe }),
      })),
    )
    const stop = () => {
      cards.close()
      dead = true
      if (pending) release()
      if (stopCards === stop) {
        stopCards = undefined
        refreshPanel = undefined
      }
      d.removeEventListener('close', stop)
    }
    stopCards = stop
    refreshPanel = () => {
      if (live()) show(app, onChoose)
    }
    d.addEventListener('close', stop, { once: true })
    const exit = () => {
      stop()
      d.close()
    }
    file.onchange = async () => {
      const item = file.files?.[0]
      if (!item || file.disabled || !live()) return
      state.textContent = '正在本机检查模型与蒙皮…'
      file.disabled = true
      $('#fitRights').setAttribute('disabled', '')
      $('#fitShow')?.parentElement?.remove()
      $('#fitRemove')?.remove()
      await load(item)
      if (!live()) {
        refresh()
        return
      }
      if (current && !reason(app.r) && !['bones', 'depth'].includes($('#label').dataset.view ?? '')) {
        exit()
        onChoose()
        return
      }
      refresh()
      show(app, onChoose)
    }
    $<HTMLInputElement>('#fitRights').onchange = (e) => {
      file.disabled = !(e.target as HTMLInputElement).checked
    }
    const remove = $('#fitRemove')
    if (remove)
      remove.onclick = () => {
        release()
        refresh()
        show(app, onChoose)
      }
    if (active) {
      $('#fitShow').onclick = () => {
        exit()
        onChoose()
      }
      $('#fitBlink').onclick = () => {
        exit()
        onChoose(undefined, true)
      }
    }
    $('#fitExport').onclick = () => {
      const data = plans.map((p) => snapshot(p.recipe, app.lang, p.id + ' ' + label(p), new Set()))
      saveData(exportSaved(data), 'application/json', 'FrameCue-001-plan.json')
    }
    list.onclick = (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-fit-id]')?.dataset.fitId
      const row = plans.find((p) => p.id === id)
      if (!row) return
      try {
        const shot = planShot(row, app)
        exit()
        onChoose(shot)
      } catch (error) {
        toast(error)
      }
    }
  }
  return {
    show,
    preview,
    hint,
    close,
    changed() {
      if (pending) release('加载期间方案已更换，请重新选择模型')
    },
  }
}

export function planShot(row: Row, app: Studio): Shot {
  const r = structuredClone(row.recipe)
  if (app.r.rig?.mirror) r.rig = mirrorEdits(r.rig)
  const keepLens = app.locks.has('pose') || !!fittingChoice(app.r)
  if (keepLens) {
    r.ratio = app.r.ratio
    r.parts.frame = app.r.parts.frame
    r.parts.angle = app.r.parts.angle
    if (app.r.styling?.camera) r.styling = { camera: app.r.styling.camera }
    for (const key of ['lens', 'lensFocus'] as const) {
      const value = app.r.environment?.[key]
      if (value !== undefined) (r.environment ??= {})[key] = value
    }
  }
  const prev = currentCloset(app.r),
    after = currentCloset(r)
  // Use the editor's lock groups. The comparison panel splits camera from
  // pose and groups e.g. light cards with accessories for display.
  const blocked = (zone: Zone, extras: (x: Recipe) => unknown) =>
    app.locks.has(zone) &&
    ([...fixed(new Set([zone]))].some((key) => key !== 'ratio' && app.r.parts[key] !== r.parts[key]) ||
      !sameData(extras(app.r), extras(r)))
  if (hasLockedAnkle(app.r) || blocked('pose', (x) => [x.custom.pose, x.propName, x.rig]))
    throw Error('请先解锁动作或脚踝')
  if (
    blocked('face', (x) => [
      x.subject,
      x.portrait,
      x.custom.face,
      x.custom.hair,
      x.styling?.makeup,
      x.styling?.mood,
      x.styling?.build,
    ])
  )
    throw Error('试装计划会使用 #001 人物，请先解锁人物')
  if (
    blocked('scene', (x) => [
      x.custom.scene,
      x.environment,
      x.styling?.light,
      x.styling?.style,
      x.accents?.light,
      x.accents?.prop,
      x.accents?.furniture,
    ])
  )
    throw Error('请先解锁场景和光线')
  const layers = (c: typeof prev) => c.order.filter((slot) => c.pieces[slot])
  if (
    blocked('outfit', (x) => [
      x.accents?.accessory,
      x.custom.outfit?.code === 'fc-mix' ? undefined : x.custom.outfit,
    ]) ||
    (app.locks.has('outfit') &&
      (!sameData(prev.pieces, after.pieces) || !sameData(layers(prev), layers(after))))
  )
    throw Error('请先解锁穿搭')
  if (prev.locks.some((k) => !sameData(prev.pieces[k], after.pieces[k])))
    throw Error('有单品已锁定，请在已穿中解锁')
  if (prev.locks.length) r.closet = { ...after, locks: prev.locks }
  const reference = anchorFor({ recipe: fromPreset(0) }, app.pack)
  return {
    recipe: r,
    reference,
    orbit: keepLens ? app.work.orbit : undefined,
  }
}
