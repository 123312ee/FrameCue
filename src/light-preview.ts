// Screen-space lighting for the human-readable composition. The selection
// board, skeleton and depth images remain ungraded conditioning references.
import type { Recipe } from './engine.ts'
import { selected } from './accents.ts'
type Treatment = {
  base: string
  fill: string
  key: string
  x: number
  y: number
  amount: number
  rim?: string
  effect?:
    | 'window'
    | 'leaves'
    | 'slats'
    | 'water'
    | 'split'
    | 'sparkles'
    | 'bokeh'
    | 'haze'
    | 'beam'
    | 'silhouette'
    | 'lamps'
}
function light(
  base: string,
  fill: string,
  key: string,
  x: number,
  y: number,
  amount: number,
  rim?: string,
  effect?: Treatment['effect'],
): Treatment {
  return { base, fill, key, x, y, amount, rim, effect }
}
const daylight = light('#38251d0d', '#5124190a', '#ffe8b4', 0, 0.08, 0.22)
const soft = light('#13213714', '#44638b0c', '#f5f6ff', -0.13, 0.3, 0.36)
const evening = light('#0b154765', '#123b7744', '#ffd090', 0.96, 0.32, 0.47, '#ffc374')
const afternoon = light('#20133412', '#38201810', '#ffe2a3', 0.22, -0.1, 0.34, '#ffd79e')
const cloudy = light('#dfe8f224', '#c7d8ee10', '#edf6ff', 0.57, -0.2, 0.16)
const garden = light('#4a26051a', '#55361814', '#ffe4ac', 0.82, 0.15, 0.31, '#ffdf97', 'leaves')
const normal = [daylight, soft, evening, afternoon, cloudy, garden]
// Independent presets track the specific direction and colour of each
// reference. Positions are fractions of the picture, including off-screen lamps.
const set: Record<string, Treatment> = {
  XL001: light('#314b7575', '#1b365939', '#c6e5ff', 0.58, 0.66, 0.37),
  XL002: light('#24375130', '#132b461d', '#ffd280', -0.07, 0.48, 0.51, '#ffc570'),
  XL003: daylight,
  XL004: light('#3b292410', '#36211615', '#fff6da', 0.5, -0.07, 0.45, '#fff8cf'),
  XL005: afternoon,
  XL007: light('#62312c2b', '#572e2422', '#ffc064', 0.64, 0.26, 0.68, '#ffd07b', 'haze'),
  XL008: light('#62477644', '#68406c2b', '#ffa791', 0.52, 0.37, 0.55, '#ffbf9f'),
  XL009: evening,
  XL010: light('#020d3dab', '#0d286f7d', '#9bbdff', 0.13, 0.05, 0.5, '#cadcff'),
  XL011: cloudy,
  XL012: light('#15254b68', '#1d2f5024', '#d7edff', 0.12, 0.05, 0.4, '#eefaff', 'beam'),
  XL013: soft,
  XL014: light('#492c221b', '#68422320', '#fff0c1', -0.03, 0.14, 0.48, '#ffe1ba', 'window'),
  XL015: light('#47332527', '#49284315', '#ffe9bd', 0.17, 0.16, 0.43, undefined, 'slats'),
  XL016: light('#fae9dd29', '#fff3e710', '#fff9f6', 0.73, 0.24, 0.55, '#fff9f5', 'haze'),
  XL017: light('#13173140', '#24304510', '#fafafa', 0.5, 0.06, 0.57),
  XL018: light('#0c162758', '#0c172632', '#ffeecf', 0.06, 0.4, 0.6, '#ffefd6'),
  XL019: light('#23324224', '#3a577d12', '#e5edff', 0.13, 0.89, 0.2),
  XL020: garden,
  XL021: light('#ccdef03f', '#e1f2fc13', '#e5f6ff', 0.51, 1, 0.53, '#edfaff'),
  XL022: light('#128ba817', '#0baaba16', '#e9ffff', 0.15, 0.04, 0.26, '#fff2ad', 'water'),
  XL023: light('#100e22a6', '#24304255', '#fffce2', 0.5, 0.34, 0.85, '#fffde6', 'haze'),
  XL024: light('#24102491', '#2a142143', '#ffad58', 0.12, 0.68, 0.65, '#ffb077'),
  XL025: light('#bdcff022', '#4992af12', '#dceeff', 0.5, 0.11, 0.37),
  XL026: light('#1d0a18c5', '#38171373', '#ff922d', 0.74, 0.72, 0.67, '#ffa044'),
  XL027: light('#0b103aab', '#290d4844', '#ff6a1e', 0.16, 0.95, 0.75, '#ff7738'),
  XL028: light('#0d0728a3', '#24103c63', '#ff207e', 0, 0.34, 0.7, '#05dfff', 'split'),
  XL029: light('#1c1435a4', '#38142d48', '#ffb541', 0.64, 0.03, 0.61, '#ffb361'),
  XL030: light('#040a2db5', '#07193b6a', '#ccf4ff', 0.52, 0.7, 0.71),
  XL031: light('#2508297a', '#4b142b29', '#ffdd98', 0.8, 0.23, 0.34, '#ffe59e', 'bokeh'),
  XL032: light('#06122d91', '#0c1c363d', '#fff5df', 0.18, 0.69, 0.64, '#fffbe4', 'lamps'),
  XL033: light('#04061ad4', '#1622434d', '#f3f7ff', 0.15, 0.02, 0.55, '#ffffff', 'beam'),
  XL034: light('#20173565', '#30192a38', '#ffb862', 0.05, 0.37, 0.47, '#67aeff', 'split'),
  XL035: light('#ffd7b812', '#ffe6d610', '#fff3df', 0.47, 0.29, 0.27),
  XL036: light('#3e271c12', '#4e2c240b', '#fff1d9', 0.5, 0.08, 0.25),
  XL037: light('#3b20442e', '#2c151f11', '#fff0e8', 0.13, 0.22, 0.41),
  XL038: light('#2011186f', '#28101932', '#ffd39a', 0.08, 0.08, 0.48),
  XL041: light('#18152f87', '#331e2238', '#fffeee', 0.5, 0, 0.65),
  XL043: light('#e1ddd642', '#f8ead516', '#fffdf6', 0.46, 0.22, 0.29),
  XL044: light('#22162b3c', '#41345017', '#ffe4cd', 0.17, 0.16, 0.37, '#d4edff'),
  XL045: light('#fffaf780', '#fffbf21a', '#fffefa', 0.5, 0.41, 0.65, '#fff9f6'),
  XL046: light('#080710da', '#0f0a2377', '#eee9df', 0.03, 0.32, 0.51, '#ffffff'),
  XL047: light('#b7d7e069', '#161828fc', '#fffaf2', 0.48, 0.43, 0.86, undefined, 'silhouette'),
  XL048: light('#03152599', '#1223324f', '#ff812f', 0.12, 0.44, 0.6, '#22dacf', 'split'),
  XL050: light('#1f1580a9', '#2a127652', '#b586ff', 0.52, 0.04, 0.63, '#aa75fd'),
  XL051: light('#31251445', '#36261218', '#ffdc9f', 0.14, 0.03, 0.3, '#fff7e5', 'beam'),
  XL052: light('#f8e8c92e', '#43547a0c', '#fff5dc', 0.54, 0.24, 0.53, '#fff1cf', 'haze'),
  XL053: light('#421a142e', '#5a332621', '#ffb86d', 0, 0.32, 0.51, undefined, 'window'),
  XL054: light('#49311c2b', '#5f43211c', '#ffcb78', 0.09, 0.19, 0.46, '#ffe49a', 'leaves'),
  XL055: light('#1c094bad', '#23327254', '#ed57ff', 0.3, 0.05, 0.42, '#81b4ff', 'sparkles'),
}
export function exposure(r: Recipe) {
  const source = selected(r, 'light')
  return (source && set[source.code]) || normal[r.parts.light] || daylight
}
type Context = CanvasRenderingContext2D
function fill(ctx: Context, paint: string | CanvasGradient, alpha = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = paint
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.restore()
}
function glow(ctx: Context, x: number, y: number, r: number, color: string, alpha: number) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r)
  glow.addColorStop(0, color)
  glow.addColorStop(1, color + '00')
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = glow
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
  ctx.restore()
}
export function lightBackdrop(ctx: Context, t: Treatment, shoulder: [number, number]) {
  const { width: w, height: h } = ctx.canvas
  fill(ctx, t.base)
  const halo = t.effect === 'haze'
  const x = halo ? 0.65 * shoulder[0] + 0.35 * w * t.x : w * t.x
  const y = halo ? 0.65 * shoulder[1] + 0.35 * h * t.y : h * t.y
  const dim = Math.max(w, h)
  glow(ctx, x, y, dim * (halo ? 0.58 : 0.8), t.key, t.amount)
  if (halo) glow(ctx, x, y, 0.24 * dim, t.key, t.amount * 0.76)
  if (t.rim && t.effect === 'split') glow(ctx, w, h * 0.5, 0.82 * dim, t.rim, 0.59)
  if (t.effect === 'lamps')
    for (const i of [0.15, 0.85]) glow(ctx, w * i, h * 0.7, 0.21 * dim, '#fffbd9', 0.76)
  if (t.effect === 'beam') {
    ctx.save()
    ctx.fillStyle = t.key
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = i === 0 ? 0.16 : 0.05
      const a = w * (t.x + i * 0.16)
      ctx.beginPath()
      ctx.moveTo(a, 0)
      ctx.lineTo(a + w * 0.09, 0)
      ctx.lineTo(a + w * 0.68, h)
      ctx.lineTo(a + w * 0.2, h)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }
}
export function lightSubject(ctx: Context, actor: HTMLCanvasElement, t: Treatment) {
  const { width: w, height: h } = actor
  const dx = t.effect === 'split' ? 1 : t.x > 0.5 ? -1 : 1
  ctx.save()
  ctx.shadowColor = t.rim ? t.rim + '75' : 'rgba(25,15,10,0.16)'
  ctx.shadowBlur = w * (t.rim ? 0.014 : 0.021)
  ctx.shadowOffsetY = w * (t.rim ? -0.003 : 0.006)
  ctx.shadowOffsetX = t.rim ? dx * w * 0.003 : 0
  ctx.drawImage(actor, 0, 0)
  ctx.restore()
  // Tint the cutout on a separate surface. Keep the standalone POSE panel
  // neutral, including when the chosen art direction is a dark silhouette.
  const plane = document.createElement('canvas')
  plane.width = w
  plane.height = h
  const paint = plane.getContext('2d')
  if (!paint) return
  paint.drawImage(actor, 0, 0)
  paint.globalCompositeOperation = 'source-atop'
  fill(paint, t.fill)
  if (t.effect !== 'silhouette') {
    const split = t.effect === 'split'
    const lamp = paint.createLinearGradient(t.x * w, t.y * h, (1 - t.x) * w, (1 - t.y) * h)
    lamp.addColorStop(0, t.key)
    lamp.addColorStop(0.53, t.key + '00')
    lamp.addColorStop(1, split ? t.rim! : '#10183222')
    fill(paint, lamp, split ? 0.65 : Math.min(t.effect === 'haze' ? 0.15 : 0.36, t.amount * 0.54))
  }
  ctx.drawImage(plane, 0, 0)
  plane.width = plane.height = 1
}
function pattern(ctx: Context, t: Treatment) {
  const { width: w, height: h } = ctx.canvas
  let seed = 1942
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  ctx.save()
  if (t.effect === 'leaves') {
    for (let i = 0; i < 62; i++) {
      const x = rand() * w,
        y = rand() * h
      if (Math.abs(x / w - 0.5) < 0.28 && y / h < 0.54) continue
      glow(
        ctx,
        x,
        y,
        (0.035 + rand() * 0.13) * w,
        rand() > 0.54 ? t.key : '#261919',
        0.17 + rand() * 0.16,
      )
    }
  } else if (t.effect === 'water') {
    ctx.lineWidth = Math.max(1, w * 0.002)
    ctx.strokeStyle = '#ccffff25'
    for (let i = 0; i < 24; i++) {
      ctx.beginPath()
      ctx.moveTo(0, (i * h) / 22)
      for (let j = 0; j < 5; j++)
        ctx.quadraticCurveTo(
          ((j + 0.5) * w) / 5,
          ((i + rand() * 2) * h) / 22,
          ((j + 1) * w) / 5,
          ((i - rand()) * h) / 22,
        )
      ctx.stroke()
    }
  } else if (t.effect === 'slats' || t.effect === 'window') {
    ctx.rotate(-0.24)
    ctx.fillStyle = '#1618262e'
    const step = t.effect === 'slats' ? w * 0.065 : w * 0.42
    for (let y = 0; y < h + w; y += step)
      ctx.fillRect(-w, y, w * 3, t.effect === 'slats' ? step * 0.43 : step * 0.095)
    if (t.effect === 'window') for (let x = -w; x < w; x += step) ctx.fillRect(x, 0, step * 0.085, w + h)
  } else if (t.effect === 'bokeh' || t.effect === 'sparkles') {
    const party = t.effect === 'sparkles'
    for (let i = 0; i < (party ? 110 : 33); i++) {
      const x = w * rand(),
        y = h * rand()
      if (!party && Math.abs(x / w - 0.5) < 0.3) continue
      const color = party ? ['#ffb7ef', '#cbe5ff', '#fff6f2'][i % 3] : '#ffe3a7'
      const rad = w * (0.002 + rand() * (party ? 0.011 : 0.029))
      glow(ctx, x, y, rad * 2, color, 0.24)
      ctx.fillStyle = color + (party ? '63' : 'a8')
      ctx.beginPath()
      ctx.arc(x, y, rad, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}
export function finishPicture(ctx: Context, t: Treatment, style: number) {
  pattern(ctx, t)
  ctx.save()
  if (style === 5) {
    ctx.globalCompositeOperation = 'saturation'
    fill(ctx, '#000')
  } else if (style === 4) {
    fill(ctx, '#fffbef29')
    ctx.fillStyle = '#fff2'
    for (let i = 0; i < ctx.canvas.height; i += 5) ctx.fillRect(0, i, ctx.canvas.width, 1)
  } else if (style === 1) {
    ctx.globalCompositeOperation = 'soft-light'
    fill(ctx, '#faab66', 0.34)
    ctx.globalCompositeOperation = 'source-over'
    fill(ctx, '#dec2ab', 0.09)
  } else if (style === 2) {
    ctx.globalCompositeOperation = 'overlay'
    fill(ctx, '#103550', 0.38)
  } else if (style === 3) {
    ctx.globalCompositeOperation = 'soft-light'
    fill(ctx, '#d6cac2', 0.23)
  }
  ctx.restore()
}
