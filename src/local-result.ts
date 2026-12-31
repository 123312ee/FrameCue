import type { GalleryTransfer, PoseGuide } from './local-pose.ts'
import type { Shot } from './stage.ts'

type Source = {
  origin: 'studio' | 'template' | 'portrait' | 'import'
  templateId?: string
  work?: Shot
  promptEdited: boolean
}
export type LocalResult = Source & {
  blob: Blob
  createdAt: number
  width: number
  height: number
}

// Capture the plan now. A resumed job can finish after the user changes
// the studio. The transfer itself (preview, callbacks, etc.) stays in the form.
export function resultSource(
  work: Shot,
  ref: PoseGuide | undefined,
  gallery: GalleryTransfer | undefined,
  promptEdited: boolean,
): Source {
  if (!ref) return { origin: 'studio', work: structuredClone(work), promptEdited }
  // A replacement ZIP can have identical credits without being the same input.
  if (ref !== gallery?.guide) return { origin: 'import', promptEdited }
  if (!gallery.template) return { origin: 'portrait', promptEdited }
  return {
    origin: 'template',
    templateId: gallery.template.id,
    work: structuredClone(gallery.template.work),
    promptEdited,
  }
}
