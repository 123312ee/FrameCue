import { linePoseId } from './shisei.ts'
import { safe as esc, svgIcon as icon } from './assets.ts'
import { fields, partNames, type Parts } from './catalog.ts'
import { body } from './dialogs.ts'
import { change, problems, reviewNotes, option, prompt, type Lock, type Recipe } from './engine.ts'
import { outfitColors } from './drawing.ts'
import { need } from './support.ts'
import { shoeIcon, sockIcon } from './finishing.ts'
import { active, btn, glyph, plate, type Workspace } from './studio.ts'
import { mixes, type Batch, type Token } from './mix.ts'
import { fabricRule, swatch, wider, type Detail } from './wardrobe.ts'

export type StyleTab = 'fabric' | 'shoes'
export type Fitting = { parts: Parts; tab: StyleTab; locks: Set<Lock> }
export const items = { fabric: ['fabric', 'cover', 'panel'], shoes: ['hosiery', 'shoes'] } as const
export function fitRecipe(r: Recipe, fit: Fitting) {
  const { parts: p, locks } = fit
  const changed = ['shoes', 'hosiery'].some((k) => p[k as Detail] !== r.parts[k as Detail])
  let frame = r.parts.frame
  if (changed && !locks.has('frame') && (!r.custom.pose?.fixedShot || linePoseId(r)?.startsWith('P'))) {
    if (p.shoes || [8, 9, 10].includes(p.hosiery)) frame = 1
    else if (p.hosiery && p.hosiery !== 11) frame = wider(frame, 2)
  }
  return change(r, {
    ...Object.fromEntries([...items.fabric, ...items.shoes].map((k) => [k, p[k]])),
    frame,
  })
}

function choices(fit: Fitting, k: Detail) {
  const locked = fit.locks.has(k)
  return `<section class="finish-set ${k}">
 <div class="control-name"><div>${partNames[k]}${glyph('fit-lock/' + k, (locked ? '随机时允许更换' : '随机时保留') + partNames[k], locked ? 'lock-keyhole' : 'lock-keyhole-open', 'lock ' + (locked ? 'locked' : ''))}</div></div>
 <div class="finish-grid">${fields[k]
   .map((c, i) => {
     const art =
       k === 'shoes'
         ? shoeIcon(i)
         : k === 'hosiery'
           ? sockIcon(i)
           : k === 'fabric'
             ? '<i class="weave weave-' + i + '"></i>'
             : k === 'cover'
               ? '<i class="lining lining-' + i + '"></i>'
               : ''
     const on = fit.parts[k] === i
     return btn(
       'finish/' + k + '/' + i,
       art + '<span>' + c.name + '</span>' + (on ? '<b>' + icon('check', 12) + '</b>' : ''),
       '',
       'finish-choice',
       active(on) + ' title="' + esc(c.zh) + '"',
     )
   })
   .join('')}</div>
 </section>`
}

export function styling(s: Workspace, fit: Fitting) {
  const r = fitRecipe(s.recipe, fit)
  const p = r.parts,
    t = fit.tab,
    rule = fabricRule(p)
  const c = option(r, 'outfit')
  const text = prompt({ ...r, edit: undefined }, s.lang).blocks[1].text
  const sub =
    t === 'fabric'
      ? rule.active
        ? [
            fields.fabric[rule.fabric].name,
            fields.cover[rule.cover].name,
            rule.panel ? fields.panel[rule.panel].name : '',
          ]
            .filter(Boolean)
            .join(' · ')
        : '保留原面料和剪裁'
      : [p.hosiery ? fields.hosiery[p.hosiery].name : '', p.shoes ? fields.shoes[p.shoes].name : '']
          .filter(Boolean)
          .join(' · ') || '沿用原鞋袜'
  const warnings = [
    ...problems(r)
      .filter((x) => /鞋|袜|靴/.test(x.title + x.body))
      .map((x) => x.body),
    ...reviewNotes(r).filter((x) => /透|拼接|鞋|袜|靴|内衬/.test(x)),
  ].filter((x, i, a) => a.indexOf(x) === i)
  const auto =
    p.frame !== s.recipe.parts.frame
      ? '应用时会切换到' + fields.frame[p.frame].name + '取景，保留鞋袜细节。'
      : ''
  const mat = swatch(p, r.custom.outfit?.swatch || outfitColors[p.outfit], 'preview')
  const footwear = `<div class="pair-mini">${sockIcon(p.hosiery)}${shoeIcon(p.shoes)}</div>`
  const tip =
    t === 'fabric'
      ? '织物小样展示光泽和叠层，轮廓小图标出内衬与拼接位置。换料默认加完整内衬，局部拼接默认在侧腰。'
      : '鞋袜按取景范围写入提示词。如果锁定了景别，画面外的细节会被略去。'
  return body(
    '穿搭细节',
    `<div class="fit-tabs seg">${btn('fit-tab/fabric', '面料与透度', 'swatch-book', '', active(t === 'fabric'))}${btn('fit-tab/shoes', '鞋履与袜装', 'footprints', '', active(t === 'shoes'))}</div>
 <div class="pop-text fit-main">
 <aside class="fit-summary">
 <div class="fit-preview">${t === 'fabric' ? mat : footwear}</div>
 <div class="fit-details" aria-live="polite"><small>${esc(c.name)} · ${fields.frame[p.frame].name}</small><h3>${sub}</h3>
 <p class="fit-wording">${esc(text)}</p>
 ${auto ? '<p class="advice">' + auto + '</p>' : ''}${warnings.map((w) => '<p class="advice">' + esc(w) + '</p>').join('')}</div>
 </aside>
 <div class="fit-sets">${items[t].map((k) => choices(fit, k)).join('')}<p class="fit-tip">${tip}</p></div>
 </div>
 <div class="dialog-foot">${btn('reset-style', t === 'fabric' ? '恢复原面料' : '恢复原鞋袜', 'rotate-ccw', 'link small')}<span class="flex1"></span>${btn('close', '取消', '', 'plain')}${btn('apply-style', '应用搭配', 'check', 'primary')}</div>`,
    'fit-dialog',
  )
}

export function inspiration(s: Workspace, b: Batch) {
  const modes = (Object.keys(mixes) as Array<keyof typeof mixes>).filter(
    (t) => t !== 'personal' || s.pack?.addon?.looks.length,
  )
  const pages = Math.ceil(b.total / 6),
    any = b.list.length > 0
  const requirement = b.mode === 'scene' ? need(s.recipe)?.supportZh : ''
  const details =
    b.mode === 'scene' && s.locks.has('scene')
      ? '场景已锁定，先在创作台解锁场景。'
      : requirement
        ? '这个动作需要' + requirement + '。没有其他合适的场景，已保留原方案。可以改选整组搭配。'
        : '已跳过与当前相同或有冲突的组合。可以试试其他分类，或返回创作台调整锁定项。'
  const modeTip =
    b.mode === 'all' || b.mode === 'personal' || b.mode === 'indoor'
      ? '保留人物外形和锁定项，按图卡搭配服装、动作与场景。'
      : '保留人物和其他选择，按需要同步取景、光线或道具。'
  return body(
    '灵感搭配',
    `<div class="mix-head"><div class="mix-choices">${modes.map((t) => btn('mix-mode/' + t, mixes[t], '', 'micro', active(t === b.mode))).join('')}</div>
 <div class="mix-seed"><form data-form="seed"><label for="seed">灵感批次</label><input id="seed" name="name" maxlength="32" inputmode="text" autocomplete="off" value="${esc(b.seed)}"><button type="submit" class="link tiny">重现</button></form>${btn('reroll', '换一批', 'dices', 'plain minor')}</div>
 <p>${requirement && any ? '这个动作需要' + esc(requirement) + '，下方只列出能匹配的场景。' : modeTip} 同一设置下可重现这批灵感。${btn('quick-book', '按编号查搭配册', '', 'link tiny')}</p></div>
 <div class="pop-text mix-scroll">
 ${
   any
     ? `<div class="mix-board">${b.list
         .map((n, i) => {
           const fields = [
             option(n, 'outfit').name,
             n.custom.pose?.name || '基础动作',
             option(n, 'scene').name,
           ]
           const desc = fields
             .filter((_, i) => i !== (b.mode === 'scene' ? 2 : b.mode === 'pose' ? 1 : 0))
             .join(' · ')
           return `<div class="mix-item">${btn(
             'mix-view/' + i,
             `<div class="mix-image">${plate(n, 'diagram', 0, false, s.pack).markup}<b>本批 · ${i + 1 + b.page * 6}</b></div>
    <strong>${esc(fields[b.mode === 'scene' ? 2 : b.mode === 'pose' ? 1 : 0])}</strong><small>${esc(desc)}</small>`,
             '',
             'mix-art',
           )}<div>${btn('mix-view/' + i, '查看', '', 'link tiny') + btn('mix-use/' + i, '采用', 'check', 'link tiny')}</div></div>`
         })
         .join('')}</div>`
     : `<div class="no-results">${icon('list-filter', 31)}<h3>没有合适的组合</h3><p>${esc(details)}</p>${btn('close', '返回创作台', 'arrow-left', 'plain minor')}</div>`
 }
 </div>
 <div class="dialog-foot mix-foot"><div class="pagers">${btn('mix-page/' + (b.page - 1), '', 'chevron-left', 'icon', 'aria-label="上一组"' + (!b.page ? ' disabled' : ''))}<span>${any ? b.page + 1 : 0} / ${pages}</span>${btn('mix-page/' + (b.page + 1), '', 'chevron-right', 'icon', 'aria-label="下一组"' + (b.page + 1 >= pages ? ' disabled' : ''))}</div><span class="flex1"></span>${any ? btn('mix-json', '方案 JSON', 'file-json', 'plain minor') + btn('mix-txt', '导出本页', 'download', 'primary minor') : ''}</div>`,
    'mix-dialog',
  )
}
export function candidate(s: Workspace, b: Batch, i: number) {
  const r = b.list[i]
  return body(
    '本批灵感 · 第 ' + (1 + b.page * 6 + i) + ' 套',
    `<div class="pop-text"><div class="duo-art">${plate(r, 'diagram', 0, false, s.pack).markup}</div><p>${esc(prompt(r, s.lang).positive)}</p></div>
 <div class="dialog-foot">${btn('mix-back', '返回', 'arrow-left', 'plain') + btn('mix-copy/' + i, '复制', 'copy', 'plain') + btn('mix-use/' + i, '采用搭配', 'check', 'primary flex1')}</div>`,
    'mix-detail',
  )
}

export function tagTools(tags: Token[], dirty = false) {
  if (dirty) return btn('read-tags', '按当前文字拆分标签', 'tag', 'link small')
  const duplicates = tags.some((t) => t.duplicate && t.active)
  return `<div class="shelf-row"><small>勾选保留的标签，用 − 和 + 调整权重</small>${duplicates ? btn('tag-dedupe', '去除重复标签', '', 'link tiny') : ''}</div>
 <div class="token-list">${tags
   .map(
     (t, i) => `<div class="token-row ${t.active ? '' : 'off'}">
 ${btn('tag-toggle/' + i, esc(t.text), t.active ? 'check' : 'circle-minus', 'tag-name', active(t.active))}${t.duplicate ? '<small>重复</small>' : ''}
 ${btn('tag-dec/' + i, '−', '', 'icon', 'aria-label="降低权重" ' + (t.weight <= 0.1 || !t.active ? 'disabled' : ''))}
 <span>${t.weight.toFixed(1)}</span>
 ${btn('tag-inc/' + i, '+', '', 'icon', 'aria-label="提高权重" ' + (t.weight >= 2 || !t.active ? 'disabled' : ''))}</div>`,
   )
   .join('')}</div>`
}
