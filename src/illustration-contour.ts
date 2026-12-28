/** A continuous two-bone silhouette in the upper segment's local frame.
 * The inside of a bent joint meets at the intersection of the two tangents.
 * The outside turns around the joint, so a knee or elbow has no ball seam. */
import type { V } from './garment.ts'

export function contour(
  a: V,
  b: V,
  c: V,
  widths: [number, number, number],
  fullness: [number, number],
  roundEnd = false,
) {
  const [r, m, n] = widths
  const [u, v] = fullness
  const x = b[0] - a[0],
    y = b[1] - a[1],
    dx = c[0] - b[0],
    dy = c[1] - b[1]
  const len = Math.max(0.01, Math.hypot(x, y)),
    span = Math.max(0.01, Math.hypot(dx, dy))
  const rad = Math.atan2(x * dy - y * dx, x * dx + y * dy)
  const sn = Math.sin(rad),
    cs = Math.cos(rad)
  const turn = Number(((rad * 180) / Math.PI).toFixed(3))
  const point = (x: number, y: number) => Number(x.toFixed(2)) + ',' + Number(y.toFixed(2))
  const fore = (x: number, y: number) => point(x * cs - y * sn, len + x * sn + y * cs)
  const ease = Math.min(m * 0.6, len * 0.13, span * 0.14)
  const corner = (s: number) => {
    const t = s * m
    const inset = Math.min(Math.max(-t * Math.tan(rad * 0.5), 0), Math.min(len, span) * 0.43)
    const reach = Math.min(span * 0.68, inset + ease)
    const at = point(t, len - ease - inset)
    const after = fore(t, reach)
    // 4/3 tan(θ/4) interpolates a circular arc. For an inside bend the
    // two tangents intersect before the joint and only need rounding.
    const handle = (s * sn > 0 ? (4 / 3) * m * Math.tan(Math.abs(rad) * 0.25) : 0) + ease * 0.63
    return {
      top: point(r * s, 0),
      reach,
      first: point((r + u * 0.87) * s, len * 0.27),
      second: point((m + u) * s, Math.min(len * 0.58, len - inset - ease)),
      at,
      p: point(t, len - ease - inset + handle),
      q: fore(t, reach - handle),
      after,
    }
  }
  const l = corner(-1),
    h = corner(1)
  const outside = `M${l.top}C${l.first} ${l.second} ${l.at}C${l.p} ${l.q} ${l.after}`
  const inside = `C${h.q} ${h.p} ${h.at}C${h.second} ${h.first} ${h.top}C${point(r, -r * 1.33)} ${point(-r, -r * 1.33)} ${l.top}Z`
  const tip = (p: typeof point) =>
    `C${p(-m - v, Math.max(l.reach, span * 0.27))} ${p(-n - v * 0.04, Math.max(l.reach, span * 0.65))} ${p(-n, span)}` +
    (roundEnd
      ? `C${p(-n, span + n * 1.2)} ${p(n, span + n * 1.2)} ${p(n, span)}`
      : `Q${p(0, span + 2.5)} ${p(n, span)}`) +
    `C${p(n + v * 0.04, Math.max(h.reach, span * 0.65))} ${p(m + v, Math.max(h.reach, span * 0.27))} ${p(m, h.reach)}`
  const outline = outside + tip(fore) + inside
  // Only rotate the grain of a patterned textile at a bend. Its opaque
  // underpainting remains continuous and follows the very same silhouette.
  const panels = () => ({
    upper: outside + `Q0 ${len} ${h.after}` + inside,
    lower: `M${point(-m, l.reach)}${tip(point)}Q0 0 ${point(-m, l.reach)}Z`,
  })
  const joint = `translate(0 ${len}) rotate(${turn})`
  const cuff = `translate(${fore(0, span)}) rotate(${turn})`
  const crease = (t: number) => {
    const distance = Math.min(ease + Math.abs(m * t * Math.tan(0.5 * rad)), span * 0.48, len * 0.48)
    return `M${point(r * t, 1)}Q${point((r + m + u) * 0.5 * t, len * 0.44)} ${point(m * t, len - distance)}Q${point(m * t, len)} ${fore(m * t, distance)}Q${fore((m + n + v) * 0.5 * t, span * 0.55)} ${fore(n * t, span - 2)}`
  }
  return { outline, joint, cuff, len, span, turn, crease, panels }
}
