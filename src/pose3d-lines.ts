// Lightweight vector cutout for the regular composition board. The artist's
// maquette and COCO export share one camera. The orbit panel, separately, uses
// the complete depth-buffered surface rather than these simplified envelopes.
import type { Recipe } from './engine.ts'
import { lineView, type V } from './pose3d-rig.ts'
import { Sculpt, dim } from './pose3d-mesh.ts'
import { figure } from './pose3d-figure.ts'

function hull(points: V[]) {
  const sorted = points.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  function contour() {
    const edge: V[] = []
    for (const c of sorted) {
      while (edge.length >= 2) {
        const a = edge[edge.length - 2],
          b = edge[edge.length - 1]
        if ((b[0] - a[0]) * (c[1] - a[1]) > (b[1] - a[1]) * (c[0] - a[0])) break
        edge.pop()
      }
      edge.push(c)
    }
    return edge.slice(0, -1)
  }
  const lo = contour()
  sorted.reverse()
  return lo.concat(contour())
}

const hex = (value: number) => '#' + value.toString(16).padStart(6, '0')
const round = (n: number) => Math.round(n * 10) / 10

export function lineDrawing(recipe: Recipe, id: string): string | undefined {
  id = id.replace(/[^a-z0-9_-]/gi, '')
  const view = lineView(recipe)
  if (!view) return
  const { rig, w, h, project } = view
  const layers: { depth: number; path: string }[] = []
  const gradients = new Map<number, string>()
  function paint(color: number) {
    if (!gradients.has(color)) {
      const from = hex(dim(color, 0.8)),
        middle = hex(dim(color, 1.08)),
        end = hex(dim(color, 0.92))
      gradients.set(
        color,
        `<linearGradient id="${id}m${color}"><stop stop-color="${from}"/><stop offset=".37" stop-color="${middle}"/><stop offset="1" stop-color="${end}"/></linearGradient>`,
      )
    }
    return 'url(#' + id + 'm' + color + ')'
  }
  class Outline extends Sculpt {
    override readonly envelope = true
    override chain(...args: Parameters<Sculpt['chain']>) {
      const [a, b, c, upper, lower, color, hint, n] = args
      this.limb(a, b, upper, color, hint, n)
      this.ball(b, upper[upper.length - 1][1], color)
      this.limb(b, c, lower, color, hint, n)
    }
    override rings(...args: Parameters<Sculpt['rings']>) {
      const [rows, n, point, color] = args
      const steps = Math.min(n, 16)
      const sample = Array.from({ length: rows }, (_, i) =>
        Array.from({ length: steps }, (_, j) => project(point(i, (2 * Math.PI * j) / steps))),
      )
      const tint = (i: number) => (typeof color === 'number' ? color : color(i, 0))
      let begin = 0
      for (let i = 1; i < rows; i++) {
        if (i < rows - 1 && tint(i) === tint(i - 1)) continue
        const row = sample.slice(begin, i + 1).flat()
        const depth = row.reduce((total, p) => total + p[2], 0) / row.length
        const outline = hull(row)
        if (outline.length >= 3) {
          const points = outline.map(([x, y]) => round(x) + ',' + round(y)).join(' ')
          const fill = paint(tint(begin))
          layers.push({ depth, path: `<path d="M${points}Z" fill="${fill}"/>` })
        }
        begin = i
      }
    }
  }
  figure(new Outline(), rig, recipe)
  layers.sort((a, b) => a.depth - b.depth)
  return `<svg class="fashion" overflow="hidden" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="人物构图示意"><defs>${[...gradients.values()].join('')}</defs>${layers.map((layer) => layer.path).join('')}</svg>`
}
