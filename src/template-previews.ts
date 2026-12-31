import { visibleShots } from './visible-shots.ts'
import { fields } from './catalog.ts'
import { safe } from './assets.ts'
import type { Template } from './templates.ts'
import { templateShot } from './templates.ts'
import { shotPair } from './capsule-links.ts'
import { compose, paint, startLens, rotate, type Shot } from './stage.ts'
import type { Pack } from './packs.ts'
import type { Studio } from './workspace.ts'
import { pictureVersion } from './model-photo.ts'

// The cache never stores a custom photograph. It belongs to one open gallery.
// Controls, saved state and full-resolution exports never sample these canvases.
export function thumbnailKey(t: Template, revision: number) {
  return JSON.stringify([
    'fc-look-2',
    t.night,
    revision,
    t.id,
    t.index,
    t.cast,
    t.variation,
    t.pose.id,
    t.pose.parts,
    t.clothing.map((d) => [d.id, d.color, d.fabric]),
    t.scene.data.code,
    t.setting,
    t.style,
    t.ratio,
    t.lens,
    t.lensFocus,
    t.fill,
    t.palette,
  ])
}

export function previewList(list: HTMLElement, pack: Pack) {
  const queue = visibleShots(list, pack)
  return {
    close: queue.close,
    show(templates: Template[]) {
      const revision = pictureVersion()
      queue.show(
        templates.map((t) => ({
          id: t.id,
          title: t.title,
          key: thumbnailKey(t, revision),
          edge: templates.length === 1 ? 460 : 320,
          get: () => templateShot(t),
        })),
      )
    },
  }
}

export function comparisonShots(t: Template, app: Studio) {
  const pair = shotPair(t, app.work, app.locks, app.pack)
  const target = pair?.template ?? templateShot(t, app.work, app.locks, 'all', app.pack)
  const active = compose(target, app.pack, 260, true)
  const turn = rotate(target, startLens(active), -0.175, 0)
  const options: { name: string; work: Shot }[] = []
  if (pair) options.push({ name: '原造型', work: pair.original })
  options.push({ name: '模板套用', work: target })
  if (!app.locks.has('pose')) options.push({ name: '环绕 35°', work: turn })
  return { options, pair }
}
export function comparePanel(t: Template, app: Studio) {
  try {
    const { options, pair } = comparisonShots(t, app)
    const shots = options.map(({ name, work }) => {
      const frame = compose(work, app.pack, 392)
      const lens = startLens(frame)
      const look = frame.text('zh').look
      const lamp = fields.light[work.recipe.parts.light]?.name ?? '场景光'
      const info = [look.hair ?? '头部画外', lamp].filter(Boolean).join(' · ')
      const angle = Math.round(lens.yaw) + '° / ' + Math.round(lens.pitch) + '°'
      return { name, work, frame, info, angle }
    })
    const note = app.locks.has('pose')
      ? '已锁定动作和机位'
      : pair
        ? pair.row.look.name +
          ' · ' +
          (pair.changes.length ? pair.changes.join('、') + '有差异' : '锁定后搭配一致')
        : '同一搭配，水平环绕 35°'
    const buttons = shots
      .map(
        ({ name, angle, info }, i) =>
          '<button data-t="viewShot:' +
          i +
          '" title="应用' +
          name +
          '"><span></span><b>' +
          name +
          '</b><small>' +
          safe(angle) +
          '</small><small>' +
          safe(info) +
          '</small></button>',
      )
      .join('')
    return {
      html:
        '<div class="view-compare"><strong>套用预演 · ' +
        safe(note) +
        '</strong><div>' +
        buttons +
        '</div><small>继承当前锁定项，点一幅使用该构图。</small></div>',
      shots,
    }
  } catch (e) {
    return {
      html: '<p class="tnote">' + safe(e instanceof Error ? e.message : '请检查当前锁定项') + '</p>',
      shots: [],
    }
  }
}
export function drawComparisons(el: HTMLElement, comparison: ReturnType<typeof comparePanel>) {
  const slots = el.querySelectorAll<HTMLElement>('.view-compare button > span')
  requestAnimationFrame(async () => {
    for (const [i, { frame }] of comparison.shots.entries()) {
      const slot = slots[i]
      if (!slot?.isConnected) return
      try {
        const c = await paint(frame, 'model', false, true)
        if (slot.isConnected && c) slot.replaceChildren(c)
      } catch {
        slot.textContent = '暂无法预览'
      }
    }
  })
}
