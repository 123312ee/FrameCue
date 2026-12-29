// Vector primitives for the authored location plates. Palette slots are local
// one-character identifiers, resolved inside each standalone SVG after drawing.
const color = (v: string) => (v.length === 1 ? '@' + v : v)
const opacity = (a: number) => (a === 1 ? '' : ' opacity="' + a + '"')
export const path = (d: string, c = 'm', a = 1) =>
  '<path fill="' + color(c) + '" d="' + d + '"' + opacity(a) + '/>'
export const line = (d: string, c = 'i', width = 2, a = 1) =>
  '<path fill="none" stroke="' +
  color(c) +
  '" stroke-width="' +
  width +
  '" d="' +
  d +
  '"' +
  opacity(a) +
  '/>'
export const rect = (x: number, y: number, w: number, h: number, c = 'm', r = 0, a = 1) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="' +
  color(c) +
  '"' +
  (r ? ' rx="' + r + '"' : '') +
  opacity(a) +
  '/>'
export const ellipse = (x: number, y: number, w: number, h: number, c = 'l', a = 1) =>
  '<ellipse cx="' +
  x +
  '" cy="' +
  y +
  '" rx="' +
  w +
  '" ry="' +
  h +
  '" fill="' +
  color(c) +
  '"' +
  opacity(a) +
  '/>'
export const dot = (x: number, y: number, r: number, c = 'l', a = 1) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + color(c) + '"' + opacity(a) + '/>'
export const group = (matrix: string, inner: string, a = 1) =>
  '<g transform="' + matrix + '"' + opacity(a) + '>' + inner + '</g>'
export const at = (x: number, y: number, inner: string, z = 1, a = 1) =>
  group('translate(' + x + ' ' + y + ')' + (z !== 1 ? ' scale(' + z + ')' : ''), inner, a)
export const repeat = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join('')
export const shadow = (r = 52) => ellipse(3, 0, r, 5, 'i', 0.18)
export const ink = 'url(#ink)'
export const glass = 'url(#glass)'
export const halo = 'url(#halo)'
export const roof = 'url(#roof)'
export const wash = 'url(#wash)'
export const sea = 'url(#sea)'
export const sky = 'url(#sky)'
export const ground = 'url(#ground)'
export const spot = 'url(#spot)'
export const blend = 'url(#blend)'
export function series(seed: number) {
  let state = (seed * 9301 + 49297) % 233280
  return (max: number) => {
    state = (state * 9301 + 49297) % 233280
    return Math.floor((state / 233280) * max)
  }
}
