declare module '*comfy-flow.mjs' {
  export type ShotSettings = {
    positive: string
    negative: string
    mode: 'text' | 'image' | 'inpaint'
    checkpoint: string
    width: number
    height: number
    seed: number
    steps: number
    cfg: number
    sampler: string
    scheduler: string
    denoise: number
    tiled: boolean
    vae: string
    lora: string
    loraWeight: number
    control: string
    guide: 'pose' | 'depth' | 'file'
    strength: number
    controlEnd: number
    upscale: string
  }
  export type ComfyModels = Record<'checkpoint' | 'vae' | 'lora' | 'control' | 'upscale', string[]>
  export type ComfyGraph = Record<string, { class_type: string; inputs: Record<string, unknown> }>
  export const samplers: string[]
  export const schedules: string[]
  export const maxPixels: number
  export function presetSize(
    ratio: number,
    kind: 'sd15' | 'draft' | 'normal' | 'detail',
  ): [number, number]
  export function kitModels(
    models: ComfyModels,
  ): Pick<ShotSettings, 'checkpoint' | 'vae' | 'lora'> | undefined
  export function previewPoseModel(models: ComfyModels, checkpoint: string): string
  export function lcmPreset(models: ComfyModels, ratio: number): Partial<ShotSettings> | undefined
  export function shotSettings(overrides?: Partial<ShotSettings>): ShotSettings
  export function checkShot(value: unknown, models?: ComfyModels): ShotSettings
  export function workflow(
    options: ShotSettings,
    files?: { source?: string; guide?: string },
    suffix?: string,
  ): ComfyGraph
  export function importWorkflow(data: unknown): ShotSettings
}
