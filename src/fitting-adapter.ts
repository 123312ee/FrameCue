import {
  Camera,
  Scene,
  AmbientLight,
  DirectionalLight,
  HemisphereLight,
  WebGLRenderer,
  LoadingManager,
  Mesh,
  Texture,
  SkinnedMesh,
  Vector3,
  type Object3D,
  type Material,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Frame } from './stage.ts'
import type { AssetInfo } from './fitting-asset.ts'
import type { fittingChoice } from './fitting-plan.ts'
import { alignCamera, bindAvatar } from './fitting-rig.ts'
import { sceneCard, stageArt } from './shot-guide.ts'

type Choice = NonNullable<ReturnType<typeof fittingChoice>>

function releaseTree(scene: Object3D) {
  const textures = new Set<Texture>(),
    materials = new Set<Material>(),
    bitmaps = new Set<ImageBitmap>()
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return
    object.geometry.dispose()
    if (object instanceof SkinnedMesh) object.skeleton.dispose()
    for (const material of Array.isArray(object.material) ? object.material : [object.material])
      materials.add(material)
  })
  for (const m of materials) {
    for (const v of Object.values(m)) if (v instanceof Texture) textures.add(v)
    m.dispose()
  }
  for (const t of textures) {
    if (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap) bitmaps.add(t.image)
    t.dispose()
  }
  for (const b of bitmaps) b.close()
  scene.clear()
}

export async function loadAvatar(
  bytes: ArrayBuffer,
  info: AssetInfo,
  lost: () => void,
  stale: () => boolean,
) {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: 'low-power',
  })
  if (!gl) throw Error('浏览器未提供 WebGL 2')
  const urls = new Set<string>()
  const manager = new LoadingManager()
  // GLTFLoader may recover from a broken embedded image by returning a
  // material without its map. That must not silently pass a fitting check.
  let brokenMap = false
  manager.onError = () => {
    brokenMap = true
  }
  // URI fields are already disallowed by inspectGlb. Embedded images use
  // ephemeral object URLs internally in GLTFLoader; close them on error too.
  manager.setURLModifier((url) => {
    if (!url.startsWith('blob:')) throw Error('不允许从外部加载贴图')
    urls.add(url)
    return url
  })
  let active = true
  function loss(e: Event) {
    e.preventDefault()
    if (active) lost()
  }
  canvas.addEventListener('webglcontextlost', loss)
  const scene = new Scene(),
    camera = new Camera()
  let gpu: WebGLRenderer | undefined
  function dispose() {
    if (!active) return
    active = false
    canvas.removeEventListener('webglcontextlost', loss)
    releaseTree(scene)
    gpu?.dispose()
    if (!gl!.isContextLost()) gl!.getExtension('WEBGL_lose_context')?.loseContext()
    canvas.width = canvas.height = 1
  }
  try {
    const loader = new GLTFLoader(manager)
    const doc = await loader.parseAsync(bytes, '')
    scene.add(doc.scene)
    if (brokenMap) throw Error('内嵌贴图解码失败，请核对原始 GLB')
    if (stale() || !active || gl.isContextLost()) throw Error('试装已取消')
    const skin = bindAvatar(doc.scene, info)
    const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
    gpu = renderer
    renderer.setClearColor(0, 0)
    const sky = new HemisphereLight(0xf4faff, 0xd8c7b6, 1.23)
    const key = new DirectionalLight(0xfff1dc, 2.3)
    const edge = new DirectionalLight(0xe4f0ff, 1.1)
    scene.add(key, edge, sky, new AmbientLight(0xffffff, 0.32))
    let fitted = ''
    const draw = (f: Frame, choice: Choice, bg: HTMLCanvasElement | undefined, blink = 0) => {
      if (!active || gl.isContextLost()) throw Error('图形上下文已丢失')
      const g = f.guide()
      if (canvas.width !== g.w || canvas.height !== g.h) renderer.setSize(g.w, g.h, false)
      alignCamera(camera, g)
      // Changing only the lens, crop or blink must not rebind the clothing.
      const code =
        choice.id + JSON.stringify([choice.recipe.closet?.pieces, !!choice.recipe.rig?.mirror])
      if (code !== fitted) {
        skin.pose(g, choice)
        fitted = code
      }
      skin.gaze(g, camera.position, blink)
      const cloudy = choice.light === 4
      key.position.copy(new Vector3(cloudy ? 3.5 : -4, cloudy ? 7 : 4, 4))
      key.color.setHex(cloudy ? 0xe2eeff : 0xffe9ce)
      key.intensity = cloudy ? 1.25 : 2.32
      sky.intensity = cloudy ? 1.83 : 1.25
      edge.position.set(cloudy ? -3 : 5, 4, -3)
      edge.intensity = cloudy ? 0.6 : 1.1
      renderer.render(scene, camera)
      const error = gl.getError()
      if (error === gl.OUT_OF_MEMORY) throw Error('图形内存不足，请关闭其他大图')
      if (error !== gl.NO_ERROR || gl.isContextLost()) throw Error('显卡无法渲染该模型')
      // Composite immediately while the drawing buffer is still valid.
      return stageArt(canvas, f.work.recipe, bg, g)
    }
    let background: Promise<HTMLCanvasElement | undefined> | undefined
    return {
      info,
      dispose,
      async paint(f: Frame, choice: Choice, blink = 0) {
        // Only #001 is eligible. No source photo or face texture participates.
        background ??= sceneCard(f.work.recipe, f.pack).catch(() => undefined)
        const backdrop = await background
        if (!active) return
        return draw(f, choice, backdrop, blink)
      },
    }
  } catch (err) {
    dispose()
    throw err
  } finally {
    for (const url of urls) URL.revokeObjectURL(url)
  }
}
