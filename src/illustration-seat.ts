import type { Recipe } from './engine.ts'
import { visible } from './accents.ts'
import { ellipse, g, line, path, sides, type Leg } from './garment.ts'

const iron = '#183632',
  brass = '#daae72',
  timber = '#603627',
  ivory = '#ffedc6'
const mirror = (part: string) => part + g('scale(-1 1)', part)

function parkBench(floor: number, id: string, cast: boolean) {
  const rail = cast ? iron : '#633f2e'
  const wood = 'url(#' + id + 'wood)'
  const dark = 'url(#' + id + 'contact)'
  let out = ''
  // The rear feet recede on the ground plane. The two front feet land
  // on the same floor as the shoes and follow leg-length adjustments.
  for (const s of sides)
    out += g(
      `scale(${s} 1)`,
      line(`M127 167L123 271L136 ${floor - 28}`, rail, 8.3) +
        ellipse(135, floor - 27, 24, 4, dark) +
        line(
          `M118 283Q142 ${floor - 23} 107 ${floor - 5}L105 ${floor}H126Q128 ${floor - 11} 133 ${floor - 16}Q121 ${floor - 59} 132 278`,
          rail,
          8,
        ) +
        path(
          `M119 282L132 286Q128 ${floor - 53} 129 ${floor - 19}L118 ${floor - 13}Q128 ${floor - 24} 119 282Z`,
          rail,
        ) +
        line(`M130 288Q124 ${floor - 61} 129 ${floor - 23}M112 ${floor - 3}H123`, ivory, 1.33, 0.37) +
        ellipse(117, floor + 2, 30, 5.2, dark),
    )
  out += line('M-128 286H128M-134 306H134', rail, 5)
  for (let j = 0; j < 4; j++) {
    const y = 161 + j * 21.7
    const fillet = `M-141 ${y}H141q3 0 3 3v12q0 3 -3 3H-141q-3 0 -3 -3v-12q0 -3 3 -3Z`
    out +=
      path(fillet, wood, timber, 0.91) +
      line(`M-142 ${y + 1.8}H142`, ivory, 1.27, 0.53) +
      line(`M-139 ${y + 10}Q-41 ${y + 7} 0 ${y + 11}T142 ${y + 9}`, timber, 0.72, 0.33) +
      mirror(ellipse(126, y + 9, 2.45, 2.45, timber) + ellipse(125.65, y + 8.4, 1.8, 1.84, brass))
  }
  out +=
    path('M-137 245H137L152 276H-152Z', '#ce8754', timber, 1.15) +
    path('M-152 276H152V284Q149 288 146 288H-146Q-151 288 -152 284Z', wood, timber, 1.34) +
    line('M-151 276H151M-146 267H146M-141 257H141', timber, 1.86, 0.79) +
    line('M-151 278H151M-146 269H146M-141 259H141', ivory, 1.09, 0.74) +
    line('M-137 246H137', timber, 4.27, 0.39) +
    line('M-144 288H144', iron, 2.12, 0.79)
  if (cast) {
    const scroll =
      'M125 201C170 214 146 272 113 241C98 226 118 214 125 225Q130 233 121 234M148 223V263Q149 292 112 287'
    out += mirror(
      line(scroll, iron, 6.45) +
        line(scroll, '#cbd9b3', 1.13, 0.46) +
        path('M108 288C100 281 95 275 108 271C99 283 115 280 122 286Z', rail) +
        ellipse(120, 233, 3, 3, brass) +
        ellipse(127, 281, 2, 2, brass),
    )
  }
  return out + ellipse(0, 265, 98, 22, dark)
}

function chair(floor: number, id: string, description: string) {
  const wood = `url(#${id}wood)`,
    contact = `url(#${id}contact)`
  const light = /白木|松木|枫木|白色/.test(description)
  const frame = light ? '#b48a5e' : timber
  const sofa = /沙发|贵妃|软包床|豆袋|罗汉床|俱乐部椅/.test(description)
  const short = /鼓墩|凳|箱|方台/.test(description)
  const cushion = /墨绿/.test(description)
    ? '#245a4b'
    : /藕粉/.test(description)
      ? '#be888b'
      : /芥黄/.test(description)
        ? '#b47a29'
        : /奶油/.test(description)
          ? '#d7c1a8'
          : '#999693'
  let scene = mirror(
    line(`M60 271L70 ${floor - 3}M57 270L49 ${floor - 27}`, frame, 7.65) +
      line(`M58 274L68 ${floor - 5}`, ivory, 0.96, 0.55) +
      ellipse(69, floor - 1, 19, 4, contact),
  )
  if (!short && !sofa) {
    scene += mirror(line('M59 273L63 166', frame, 7.88) + ellipse(63, 163, 4.5, 4.5, brass))
    for (let x = -48; x <= 48; x += 16) scene += line(`M${x} 180L${x * 0.92} 258`, frame, 4.12)
    scene +=
      path('M-66 168Q0 150 66 168L64 187Q0 169 -64 187Z', wood, frame, 1) +
      line('M-60 169Q0 154 60 169', ivory, 0.98, 0.71)
  }
  if (sofa) {
    scene +=
      path(
        `M-123 291V193Q-123 171 -95 171H95Q123 171 123 193V291L132 ${floor - 19}H-132Z`,
        cushion,
        frame,
        1.3,
      ) +
      line(`M-118 227V190Q-118 177 -101 177H103Q117 177 117 190V227M-116 285H116`, ivory, 1.62, 0.68) +
      mirror(
        path(`M112 ${floor - 22}L105 251C105 215 144 215 144 251V${floor - 22}Z`, cushion, frame, 0.89) +
          line('M114 247Q124 225 137 246', ivory, 1.73, 0.76),
      )
  }
  return (
    scene +
    path('M-63 247H63L78 269H-78Z', light ? ivory : sofa ? cushion : wood, frame, 0.8) +
    path('M-79 268H79Q81 283 70 284H-70Q-81 283 -79 268Z', sofa ? cushion : wood, frame, 1) +
    line('M-76 269H76', ivory, 1.06, 0.82) +
    ellipse(0, 264, 78, 15, contact)
  )
}

export function setPiece(r: Recipe, id: string, seated: boolean, feet: Leg[]) {
  const p = r.parts
  const floor = Math.max(...feet.map(({ ankle }) => ankle[1])) + 19
  const support = visible(r, 'furniture')
  const description = support?.name ?? ''
  const bench = support ? support.provides?.includes('bench') : p.legs === 7
  const dark = p.scene === 5 ? '#592322' : '#6d4934'
  const light = p.scene === 5 ? '#bd4634' : '#b9987b'
  let defs = `<radialGradient id="${id}contact"><stop stop-color="#151224" stop-opacity=".65"/><stop offset=".62" stop-color="#140f1c" stop-opacity=".35"/><stop offset="1" stop-color="#211c22" stop-opacity="0"/></radialGradient>`
  const shadow = `url(#${id}contact)`
  let layer = ellipse(0, floor, seated ? 165 : 99, 13, shadow, 0.65)
  for (const {
    ankle: [x, y],
  } of feet) {
    const h = Math.max(0, floor - y - 19)
    layer += ellipse(x, floor, 34 + h * 0.12, 5 + h * 0.08, shadow, Math.max(0.14, 1 - h * 0.031))
  }
  if (seated) {
    defs += `<linearGradient id="${id}wood" x2="0" y2="1"><stop stop-color="#e6a665"/><stop offset=".14" stop-color="#ae6c43"/><stop offset=".79" stop-color="#8e4d2d"/><stop offset="1" stop-color="#5e352a"/></linearGradient>`
    layer += `<g data-seat="${bench ? 'bench' : 'chair'}">${
      bench ? parkBench(floor, id, /铁艺/.test(description) || !support) : chair(floor, id, description)
    }</g>`
  }
  if (p.torso === 3) {
    defs += `<linearGradient id="${id}column"><stop stop-color="${dark}"/><stop offset=".37" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient>`
    const paint = `url(#${id}column)`
    layer +=
      path(`M-141 -88H-75V${floor}H-141Z`, paint) +
      path(
        `M-148 ${floor - 43}H-69V${floor + 4}Q-107 ${floor + 11} -148 ${floor + 4}Z`,
        paint,
        dark,
        0.73,
      ) +
      line(`M-129 -75V${floor - 45}M-147 ${floor - 42}H-70M-146 ${floor - 34}H-70`, ivory, 1.13, 0.54)
  }
  return { defs, layer }
}
