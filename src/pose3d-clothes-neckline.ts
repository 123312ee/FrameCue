import { dim, type Sculpt, tau } from './pose3d-mesh.ts'
import { len, sub, type V } from './pose3d-rig.ts'

type Surface = (height: number, angle: number, extra?: number) => V
const cut =
  /\bv\s*[-‐‑]?\s*(?:形|型|字(?:形|型)?)?\s*领|领(?:口|缘|边)?\s*(?:裁成|开成|呈|为|是|做成)\s*v\s*(?:形|型|字)?|\bv[\s‐‑-]*(?:shaped[\s‐‑-]*)?neck(?:line)?\b/i
const fan = /扇(?:形|贝)(?:状|形)?(?:细|蕾丝|小|波浪)?(?:花边|边|饰边|滚边)|波浪花边|scallop(?:s|ed)?/i

function edging(text: string, top: number) {
  if (/莓色|莓红|酒红|berry|burgundy/i.test(text)) return 0x712944
  if (/奶油|米白|象牙|白色|ivory|cream|white/i.test(text)) return 0xfcecd4
  if (/黑色|黑边|black/i.test(text)) return 0x30232e
  if (/金色|金线|gold/i.test(text)) return 0xd3a563
  return dim(top, 0.71)
}

export function readNeck(zh: string, en: string, top: number) {
  if (!/[vｖ]/i.test(zh) && !/[vｖ]/i.test(en)) return
  const clauses = [zh, en]
    .join('，')
    .normalize('NFKC')
    .split(/[，,。；;]/)
    .map((s) => s.split(/后领|背部|后背|背面|后片|back[\s-]+(?:v|neck)/i)[0])
  const front = clauses.find((s) => cut.test(s))
  if (!front) return
  const trim = clauses
    .map((s) => s.split(/裙摆|裙边|下摆|袖口|腰带|hemline|skirt hem|cuff/i)[0])
    .find((s) => fan.test(s) && /领|neck/i.test(s))
  return {
    point: /浅\s*v|shallow[\s-]*v/i.test(front) ? 39.5 : 37.3,
    angle: /窄\s*v|narrow[\s-]*v/i.test(front) ? Math.PI / 6 : Math.PI / 4,
    scallop: trim ? edging(trim, top) : undefined,
  }
}

// Both straps start at the end of a straight, unbroken V. The armhole
// returns to the height of the back edge without a step at the side seam.
export function slipHeight(t: number, style: NonNullable<ReturnType<typeof readNeck>>) {
  const q = Math.abs(Math.sin(t)) ** 0.9
  const peak = Math.sin(style.angle) ** 0.9
  if (q <= peak) return style.point + ((44.08 - style.point) * q) / peak
  return 44.08 - ((44.08 - 41.4) * (q - peak)) / (1 - peak)
}

export function scallopTrim(m: Sculpt, surface: Surface, height: (t: number) => number, color: number) {
  // Place the fans by distance along the seam rather than by angle. This
  // keeps their pitch even over the front point, underarms and back.
  const count = 32
  const n = count * 7
  const distance = [0]
  let last = surface(height(0), 0, 0.44)
  for (let j = 1; j <= n; j++) {
    const t = (j * tau) / n,
      p = surface(height(t), t, 0.44)
    distance.push(distance[j - 1] + len(sub(p, last)))
    last = p
  }
  const tones = [dim(color, 0.86), dim(color, 1.2), color, dim(color, 1.12)]
  m.rings(
    5,
    n,
    (i, t) => {
      const q = distance[Math.round((n * t) / tau)] / distance[n]
      const lobe = Math.abs(Math.sin(Math.PI * count * q)) ** 0.72
      const drop = [0.53 + 1.16 * lobe, 0.47 + 1.1 * lobe, 0.3 + 0.86 * lobe, 0.23, 0.06][i]
      return surface(height(t) - drop, t, [0.24, 0.51, 0.54, 0.53, 0.35][i])
    },
    (i) => tones[Math.min(3, i)],
  )
}
