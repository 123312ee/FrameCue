import { planLens, hasContact, planIntact } from './plan-card.ts'
import { adaptCue } from './plan-context.ts'
import type { Frame } from './stage.ts'
import type { Language } from './engine.ts'

// These short phrases refer exclusively to the authored hand contacts. Any
// manual pose, prop, lens or anchoring garment change must pass the checks
// below before the shortcut is offered. The regular draft remains editable.
const focus = [
  'reading an open hardcover book on her lap, seated sideways on the sofa edge, looking down, right palm under the book, left fingers lifting a page',
  'sitting on the bed edge, bending over her raised right knee, left palm under shin, right fingers fastening the heel strap',
  'back to camera, drawing two curtains apart, raised right hand, lower left hand, staggered feet',
  'climbing pool steps, right hand gripping railing, left foot on higher step, looking down',
  'walking downstairs, left hand on railing, right fingers lifting skirt to clear the step',
  'sitting on a stool, bending forward to tie her left sneaker on a low footrest, one shoelace in each hand',
  'walking along shore, left heel landing, right arm forward, head turned slightly right',
  'putting on an overshirt, left arm inside sleeve, right hand lifting loose fabric to shoulder',
  'left hand gathering wet hair at nape toward right shoulder, right hand wrapping ends in towel',
  'looking out the window, left hand on window frame, tucking hair behind right ear with right index finger',
  'turning right, skirt swinging outward, arms open, left heel lifted',
  'looking back over left shoulder, right hand on open car door frame, carrying a bag in left hand',
  'dancing, bent right knee, left hand lifting left skirt edge, right arm extended sideways',
  'looking down, right thumb and index finger adjusting left cufflink',
  'looking back over right shoulder, right hand holding hat brim at temple',
  'walking, left fingers straightening right lapel, bag in right hand, left heel landing first',
  'looking left, right hand holding microphone below chin, left arm relaxed',
]

export function actionDraft(f: Frame, lang: Language) {
  const { recipe: r } = f.work,
    o = f.view
  if (!o || r.edit || lang === 'en') return
  const p = planIntact(r),
    lens = planLens(r, o)
  if (!p || !lens || !hasContact(r, p) || !focus[p.id - 1]) return
  const draft = f.text('sd')
  const parts = (name: string) =>
    (draft.blocks.find((b) => b.name === name)?.text ?? '').split(/,\s*/).filter(Boolean)
  const [subject, ...traits] = parts('人物')
  const garments = parts('服饰').map((tag) => tag.split(' in ')[0])
  const [setting] = parts('环境')
  const [angle] = lens.lensTags.split(',')
  const crop =
    lens.crop === 'none'
      ? 'full length'
      : lens.crop === 'shoes'
        ? 'shoulders to soles, head outside frame'
        : 'head to just below knees'
  const action = adaptCue(focus[p.id - 1], p.id, p.scene, r, o.guide.rig)
  const hair = o.head
    ? traits.find((t) => /\b(bob|hair|ponytail|braid|bun|waves)\b/i.test(t))
    : undefined
  // Keep the contact, main garment colours and composition together at the
  // beginning. Never truncate a user's extra instructions or rewrite them.
  return [
    'candid ' + crop + ' photo',
    angle,
    subject,
    '(' + action + ':1.2)',
    garments.join(', '),
    hair,
    setting,
    ...parts('补充'),
  ]
    .filter(Boolean)
    .join(', ')
}
