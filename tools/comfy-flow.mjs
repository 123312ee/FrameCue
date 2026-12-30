// Shared, pure ComfyUI API compiler. The server never executes a graph sent by a browser.
// An import is reduced to the editable fields here before the user can submit it.
const records = (o) => typeof o === 'object' && o !== null && !Array.isArray(o)
const allowed = (a, n) => a.includes(n)
const between = (n, a, b) => Number.isFinite(n) && n >= a && n <= b
const integer = (n, a, b) => Number.isSafeInteger(n) && between(n, a, b)
export const samplers = [
  'euler',
  'euler_ancestral',
  'dpmpp_2m',
  'dpmpp_2m_sde',
  'dpmpp_sde',
  'dpmpp_3m_sde',
  'heun',
  'lcm',
  'ddim',
  'uni_pc',
]
export const schedules = [
  'normal',
  'karras',
  'simple',
  'exponential',
  'sgm_uniform',
  'ddim_uniform',
  'beta',
]
export const maxPixels = 1024 * 1024
const fieldDefaults = {
  positive: '',
  negative: '',
  mode: 'text',
  checkpoint: '',
  width: 768,
  height: 1024,
  seed: 0,
  steps: 24,
  cfg: 6,
  sampler: 'dpmpp_2m',
  scheduler: 'karras',
  denoise: 0.62,
  tiled: true,
  vae: '',
  lora: '',
  loraWeight: 0.75,
  control: '',
  guide: 'pose',
  strength: 0.75,
  controlEnd: 0.85,
  upscale: '',
}
const kitCheckpoint = 'realistic_vision_v6.0_nv_b1_fp16.safetensors'
const basename = (name) => name.split(/[\\/]/).pop().toLowerCase()
// Portable model directories expose their files at the root of each category.
// Generic Diffusers basenames under a user directory may belong to another model.
export function kitModels(models) {
  const named = (list, name, portable) => {
    const exact = list.find((m) => m.toLowerCase() === name)
    if (exact) return exact
    const matches = list.filter((m) => basename(m) === name)
    if (matches.length === 1) return matches[0]
    return list.find((m) => m.toLowerCase() === portable) || ''
  }
  const checkpoint = named(models.checkpoint, kitCheckpoint)
  if (!checkpoint) return
  const vae = named(models.vae, 'framecue-vae.safetensors', 'diffusion_pytorch_model.safetensors')
  const lora =
    vae && named(models.lora, 'framecue-lcm15.safetensors', 'pytorch_lora_weights.safetensors')
  return { checkpoint, vae, lora }
}
// Use only the known SD 1.5 kit and an unambiguous matching pose control.
// A user-selected XL model or an unrelated ControlNet is left alone.
export function previewPoseModel(models, checkpoint) {
  const kit = kitModels(models)
  if (!kit || checkpoint !== kit.checkpoint) return ''
  const candidates = Array.isArray(models.control) ? models.control : []
  const names = [
    'framecue-openpose.safetensors',
    'control_v11p_sd15_openpose_fp16.safetensors',
    'control_v11p_sd15_openpose.safetensors',
    'diffusion_pytorch_model.fp16.safetensors',
  ]
  for (const name of names) {
    const list = candidates.filter((f) => f.toLowerCase() === name)
    if (list.length === 1) return list[0]
  }
  return ''
}
export function lcmPreset(models, ratio) {
  const kit = kitModels(models)
  if (!kit?.vae || !kit.lora) return
  const [width, height] = presetSize(ratio, 'sd15')
  return {
    ...kit,
    width,
    height,
    loraWeight: 1,
    steps: 6,
    cfg: 1.5,
    sampler: 'lcm',
    scheduler: 'sgm_uniform',
    tiled: false,
  }
}
export function shotSettings(overrides = {}) {
  return { ...fieldDefaults, ...overrides }
}
// The source latent dimensions stay exact multiples of 8. Never silently round a user's input.
export function presetSize(ratio, kind) {
  if (!Number.isFinite(ratio) || ratio <= 0) ratio = 0.75
  ratio = Math.min(2, Math.max(0.5, ratio))
  const long =
    kind === 'sd15'
      ? ratio === 1
        ? 512
        : 640
      : kind === 'draft'
        ? 768
        : kind === 'detail'
          ? ratio === 1
            ? 1024
            : 1216
          : 1024
  const w = ratio >= 1 ? long : long * ratio,
    h = ratio >= 1 ? long / ratio : long
  const cap = Math.min(1, Math.sqrt(maxPixels / (w * h)))
  return [Math.floor((w * cap) / 8) * 8, Math.floor((h * cap) / 8) * 8]
}
export const safeModel = (name) =>
  typeof name === 'string' &&
  name.length > 0 &&
  name.length <= 360 &&
  !/[\x00-\x1f\x7f:*?"<>|]/u.test(name) &&
  name.split(/[\\/]/).every((part) => part && !/^[. ]+$/.test(part) && !/[. ]$/.test(part))
const safeText = (t) =>
  typeof t === 'string' &&
  !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ud800-\udfff\ufeff]/u.test(
    t,
  ) &&
  !/sk-(?:sp-|[A-Za-z0-9_-]{12,})|Authorization\s*:\s*Bearer|Bearer\s+\S{6,}|(?:api[_-]?key|access[_-]?token)\s*[=:]/i.test(
    t,
  )
export function checkShot(x, models) {
  if (
    !records(x) ||
    Object.keys(x).length !== Object.keys(fieldDefaults).length ||
    Object.keys(x).some((k) => !Object.hasOwn(fieldDefaults, k))
  )
    throw Error('配方字段不完整或包含未知参数。')
  if (!safeText(x.positive) || !safeText(x.negative)) throw Error('请删除提示词里的凭据或隐藏控制字符。')
  if (!x.positive.trim() || x.positive.length > 12000 || x.negative.length > 6000)
    throw Error('请写入正向提示词。正向最多 12000 字，负向最多 6000 字。')
  if (
    !['text', 'image', 'inpaint'].includes(x.mode) ||
    !['pose', 'depth', 'file'].includes(x.guide) ||
    typeof x.tiled !== 'boolean'
  )
    throw Error('生成或引导方式无效。')
  if (!allowed(samplers, x.sampler) || !allowed(schedules, x.scheduler))
    throw Error('请选择支持的采样器和调度器。')
  if (
    !integer(x.width, 256, 1536) ||
    !integer(x.height, 256, 1536) ||
    x.width % 8 ||
    x.height % 8 ||
    x.width * x.height > maxPixels
  )
    throw Error('宽高需为 256 至 1536 之间的 8 的倍数。8 GB 预设单张最多 1,048,576 像素。')
  if (!integer(x.seed, 0, Number.MAX_SAFE_INTEGER))
    throw Error('种子需为 0 至 9007199254740991 的整数，留空可随机。')
  if (!integer(x.steps, 1, 80) || !between(x.cfg, 0, 25) || !between(x.denoise, 0.01, 1))
    throw Error('步数应为 1 至 80，CFG 为 0 至 25，重绘强度为 0.01 至 1。')
  if (!between(x.loraWeight, -2, 2) || !between(x.strength, 0.01, 2) || !between(x.controlEnd, 0.05, 1))
    throw Error('LoRA 或 ControlNet 权重、结束时间超出范围。')
  for (const [field, label] of [
    ['checkpoint', '基础模型'],
    ['vae', 'VAE'],
    ['control', 'ControlNet'],
    ['lora', 'LoRA'],
    ['upscale', '放大模型'],
  ]) {
    if (field !== 'checkpoint' && x[field] === '') continue
    if (!safeModel(x[field])) throw Error('请选择有效的' + label + '文件。')
    if (models && !models[field]?.includes(x[field]))
      throw Error('本机未找到所选' + label + '。请刷新模型列表并重新选择。')
  }
  if (basename(x.checkpoint) === kitCheckpoint && !x.vae)
    throw Error(
      '此 Realistic Vision 模型需要外置 VAE。请在「采样与权重」选择配套 VAE，或改用含 VAE 的基础模型。便携版可运行 Download-Models.cmd 补齐。',
    )
  if (
    x.guide === 'depth' &&
    /^(framecue-openpose|control_v11p_sd15_openpose(?:_fp16)?)\.safetensors$/.test(basename(x.control))
  )
    throw Error('OpenPose 需要骨架图。请将「控制图」切回骨架图，或选择对应的深度控制模型。')
  return x
}
const tile = { tile_size: 512, overlap: 64, temporal_size: 64, temporal_overlap: 8 }
const checkedName = (n) => {
  if (!/^framecue-[a-z\d-]+\.png$/.test(n) || n.length > 100) throw Error('未找到对应的本地参考图。')
  return n
}
// Pure API graph. Stable node IDs help compare exported workflows and the last generation.
export function workflow(x, files = {}, suffix = '') {
  checkShot(x)
  if (!/^[a-z\d-]{0,48}$/.test(suffix)) throw Error('生成编号无效。')
  const g = {}
  function node(id, class_type, inputs) {
    g[id] = { class_type, inputs }
    return [id, 0]
  }
  const base = node('1', 'CheckpointLoaderSimple', { ckpt_name: x.checkpoint })
  const model = x.lora
    ? node('2', 'LoraLoader', {
        model: base,
        clip: ['1', 1],
        lora_name: x.lora,
        strength_model: x.loraWeight,
        strength_clip: x.loraWeight,
      })
    : base
  const clip = [model[0], 1]
  const vae = x.vae ? node('3', 'VAELoader', { vae_name: x.vae }) : ['1', 2]
  let positive = node('4', 'CLIPTextEncode', { text: x.positive, clip })
  let negative = node('5', 'CLIPTextEncode', { text: x.negative, clip })
  if (x.control) {
    const image = node('6', 'LoadImage', { image: checkedName(files.guide || 'framecue-guide.png') })
    const control_net = node('7', 'ControlNetLoader', { control_net_name: x.control })
    positive = node('8', 'ControlNetApplyAdvanced', {
      positive,
      negative,
      control_net,
      image,
      strength: x.strength,
      start_percent: 0,
      end_percent: x.controlEnd,
      vae,
    })
    negative = ['8', 1]
  }
  let latent_image
  if (x.mode === 'text')
    latent_image = node('9', 'EmptyLatentImage', { width: x.width, height: x.height, batch_size: 1 })
  else {
    const image = node('10', 'LoadImage', { image: checkedName(files.source || 'framecue-source.png') })
    // Files are center-cropped to the target size before upload. Keep these
    // dimensions explicit so an exported graph also captures the framing.
    const pixels = node('11', 'ImageScale', {
      image,
      upscale_method: 'lanczos',
      width: x.width,
      height: x.height,
      crop: 'center',
    })
    if (x.mode === 'inpaint') {
      latent_image = node('12', 'VAEEncodeForInpaint', { pixels, vae, mask: ['10', 1], grow_mask_by: 6 })
    } else
      latent_image = node('12', x.tiled ? 'VAEEncodeTiled' : 'VAEEncode', {
        pixels,
        vae,
        ...(x.tiled ? tile : {}),
      })
  }
  const samples = node('13', 'KSampler', {
    model,
    positive,
    negative,
    latent_image,
    seed: x.seed,
    steps: x.steps,
    cfg: x.cfg,
    sampler_name: x.sampler,
    scheduler: x.scheduler,
    denoise: x.mode === 'text' ? 1 : x.denoise,
  })
  let images = node('14', x.tiled ? 'VAEDecodeTiled' : 'VAEDecode', {
    samples,
    vae,
    ...(x.tiled ? tile : {}),
  })
  if (x.mode === 'inpaint')
    images = node('15', 'ImageCompositeMasked', {
      destination: ['11', 0],
      source: images,
      x: 0,
      y: 0,
      resize_source: false,
      mask: ['10', 1],
    })
  if (x.upscale) {
    const upscale_model = node('16', 'UpscaleModelLoader', { model_name: x.upscale })
    const image = node('17', 'ImageUpscaleWithModel', { upscale_model, image: images })
    images = node('18', 'ImageScale', {
      image,
      upscale_method: 'lanczos',
      width: x.width * 2,
      height: x.height * 2,
      crop: 'disabled',
    })
  }
  node('19', 'SaveImage', {
    images,
    filename_prefix: 'FrameCue/FrameCue' + (suffix ? '-' + suffix : ''),
  })
  return g
}
const supported = new Set([
  'CheckpointLoaderSimple',
  'LoraLoader',
  'VAELoader',
  'CLIPTextEncode',
  'LoadImage',
  'ControlNetLoader',
  'ControlNetApplyAdvanced',
  'EmptyLatentImage',
  'ImageScale',
  'VAEEncodeTiled',
  'VAEEncodeForInpaint',
  'VAEEncode',
  'KSampler',
  'VAEDecodeTiled',
  'VAEDecode',
  'ImageCompositeMasked',
  'UpscaleModelLoader',
  'ImageUpscaleWithModel',
  'SaveImage',
  'PreviewImage',
])
// Extract scalar settings from one compatible pipeline, never links, paths to
// inputs, output prefixes, plugin arguments or code. A human reviews before use.
export function importWorkflow(data) {
  const graph = records(data?.prompt) ? data.prompt : data
  if (
    !records(graph) ||
    Object.keys(graph).length > 32 ||
    Object.keys(graph).length === 0 ||
    Object.keys(graph).some((id) => !/^\d{1,9}$/.test(id))
  )
    throw Error('请选择 ComfyUI 的 API 格式工作流 JSON，不支持节点画布文件。')
  const nodes = Object.values(graph)
  for (const n of nodes)
    if (!records(n) || !records(n.inputs) || !supported.has(n.class_type))
      throw Error('此工作流含有不支持的节点。请在 ComfyUI 中打开，或导入基础单模型 API 工作流。')
  function find(k, required = false) {
    const selected = nodes.filter((n) => n.class_type === k)
    if (selected.length > 1 || (!selected.length && required))
      throw Error('只支持一个基础模型和单阶段采样。')
    return selected[0]?.inputs
  }
  const sampler = find('KSampler', true),
    loader = find('CheckpointLoaderSimple', true),
    control = find('ControlNetApplyAdvanced')
  const textNode = (link) => {
    if (
      !Array.isArray(link) ||
      !Object.hasOwn(graph, link[0]) ||
      graph[link[0]].class_type !== 'CLIPTextEncode'
    )
      throw Error('无法识别工作流的提示词节点。')
    return graph[link[0]].inputs.text
  }
  const empty = find('EmptyLatentImage'),
    size =
      empty || nodes.find((n) => n.class_type === 'ImageScale' && n.inputs.crop === 'center')?.inputs
  const mode = empty ? 'text' : find('VAEEncodeForInpaint') ? 'inpaint' : 'image'
  if (!size || (empty && empty.batch_size !== 1)) throw Error('只支持单张且明确标记尺寸的工作流。')
  if (mode === 'text' && sampler.denoise !== 1) throw Error('文生图的重绘强度需为 1。')
  const lora = find('LoraLoader'),
    ctl = find('ControlNetLoader'),
    up = find('UpscaleModelLoader')
  if (
    (lora && lora.strength_model !== lora.strength_clip) ||
    (control && control.start_percent !== 0) ||
    !!control !== !!ctl
  )
    throw Error('此工作流使用了不支持的控制参数。')
  return checkShot(
    shotSettings({
      positive: textNode((control || sampler).positive),
      negative: textNode((control || sampler).negative),
      mode,
      checkpoint: loader.ckpt_name,
      width: size.width,
      height: size.height,
      seed: sampler.seed,
      steps: sampler.steps,
      cfg: sampler.cfg,
      sampler: sampler.sampler_name,
      scheduler: sampler.scheduler,
      ...(mode === 'text' ? {} : { denoise: sampler.denoise }),
      tiled: !!find('VAEDecodeTiled'),
      vae: find('VAELoader')?.vae_name ?? '',
      lora: lora?.lora_name ?? '',
      ...(lora ? { loraWeight: lora.strength_model } : {}),
      control: ctl?.control_net_name ?? '',
      ...(control ? { guide: 'file', strength: control.strength, controlEnd: control.end_percent } : {}),
      upscale: up?.model_name ?? '',
    }),
  )
}
