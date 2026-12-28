// Footwear paths use ankle-local coordinates. A left foot is mirrored by the caller.
const ink = '#39353a'
const cream = '#fff9e9'
const gold = '#dbb16b'

function panel(d: string, fill: string, stroke = ink, width = 0.82): string {
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
}
function stitch(d: string, color: string, width = 0.8): string {
  return panel(d, 'none', color, width)
}
function spot(x: number, y: number, r: number, fill: string): string {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
}
function group(items: string, transform = ''): string {
  return `<g transform="${transform}" stroke-linecap="round" stroke-linejoin="round">${items}</g>`
}
function icon(content: string): string {
  return `<svg class="finish-art" viewBox="0 0 82 65" aria-hidden="true">${group(content)}</svg>`
}
function inheritIcon(): string {
  return icon(
    '<circle cx="41" cy="32" r="21" fill="none" stroke="#a59d90" stroke-dasharray="4 5" stroke-width="2.2"/>' +
      stitch('M33 32H49', '#877f75', 2.6),
  )
}

const rubber =
  panel('M-11 12Q6 15 30 12V16Q28 20 -11 18Z', '#e1dfda', '#837f7a') +
  stitch('M-9 15Q11 17 28 15', cream)
const laces = 'M7 0L3 4M11 2L7 6M15 4L11 8M19 6L15 10'
const heel = panel('M-10 11H3V19H-10Z', '#413439')
const bootToe = 'L10 0Q11 5 24 8Q32 9 29 15H11L1 11H-11'
const bootHeel = panel('M-11 8L0 9Q14 16 29 13V18H11L1 13V19H-11Z', '#422c26')
function boot(tall: boolean): string {
  const top = tall ? -38 : -13
  return (
    bootHeel +
    panel(`M-11 ${top}Q1 ${top + 3} 12 ${top} ${bootToe}Z`, '#784a35', '#452b24') +
    stitch(`M-8 ${top + 3}L-8 7L2 8Q12 13 24 12`, '#a36c4c', 1.6) +
    stitch(`M-10 ${top + 4}Q1 ${top + 7} 11 ${top + 4}M-10 -3Q0 1 10 -2`, '#482f29') +
    stitch(`M6 ${top + 6}L5 -6`, '#c48960', 1.7) +
    stitch('M-10 0Q0 4 10 1', '#573427', 2) +
    panel('M2 0H7V3H2Z', 'none', gold, 1.1)
  )
}

/** Empty output leaves the original shoe available as a fallback. */
export function shoeAtAnkle(id: number): string {
  let art: string
  switch (id) {
    case 1:
      art =
        panel('M-10 -3Q0 2 6 -5L17 4Q33 6 30 14Q17 17 -11 14Z', '#faf5e8', '#857e73') +
        panel('M-10 -2L-6 1 -4 13H-10Z', '#c3c3b9', 'none') +
        stitch('M-5 4L-1 12H16Q16 7 22 6M3 -1L18 7', '#aaa79b') +
        stitch(laces, '#aa9f8e', 2.1) +
        stitch(laces, cream, 1.25) +
        rubber
      break
    case 2:
      art =
        heel +
        panel('M-10 -1Q-5 1 -2 6Q6 12 15 5C24 3 32 9 29 14Q26 18 12 16L0 13H-11Z', '#22232a') +
        panel('M-2 8L3 -2Q5 -3 7 0L2 10Z', '#23242b') +
        panel('M0 2H5V5H0Z', 'none', gold, 0.95) +
        stitch('M-8 2L-7 8M17 8Q23 6 26 10', '#a2a6b1', 1.35) +
        stitch('M10 14H26', '#51545b') +
        panel('M14 8Q22 3 28 10Q21 7 14 8Z', '#535364', 'none') +
        stitch('M18 7Q22 6 25 8M-7 5L-7 7', '#f5e9d1', 0.73) +
        stitch('M-9 12L-4 12M12 15L25 15', '#14141c', 1.28)
      break
    case 3:
      art =
        panel('M-10 7Q-4 8 1 11Q9 13 17 7Q28 6 30 14Q29 20 -10 18Q-12 11 -10 7Z', '#dfbf93', '#825c42') +
        stitch('M-9 16Q11 18 29 15', '#8e6748', 1.4) +
        stitch('M-8 10Q9 16 18 9L26 11', '#fff1c8') +
        panel('M16 8C6 4 10 -3 16 6C22 -3 27 4 16 8Z', '#fbe3bf', '#9c704d') +
        spot(16, 7, 1.35, '#926547')
      break
    case 4:
      art =
        panel(
          'M-10 -2Q-4 -1 2 6Q7 11 14 7L30 17Q23 20 13 18C5 15 1 6 -6 7L-8 19H-10L-11 3Z',
          '#232128',
        ) +
        stitch('M-8 1Q-2 0 5 10M14 10L24 15', '#777683', 1.15) +
        stitch('M-11 18H-7M13 18H27', '#121317', 1.2)
      break
    case 5:
      art =
        panel(
          'M-11 4L-4 6Q5 12 14 6L28 9 29 17Q16 19 10 15L-4 10 -7 18H-10L-9 10Z',
          '#833347',
          '#572336',
        ) +
        stitch('M-10 6L-11 -1Q-9 -4 -5 -1L11 9', '#88344d', 2.05) +
        panel('M-6 -1L-2 1 -4 4 -8 2Z', 'none', gold) +
        stitch('M16 8L26 11V14', '#ce7382')
      break
    case 6:
      art =
        heel +
        panel('M-11 1L-6 1Q1 7 7 1L13 -1 18 6Q32 6 29 15Q24 17 12 16L0 14H-11Z', '#ae6535', '#653924') +
        stitch('M-9 12Q16 17 28 14', '#583321', 1.35) +
        stitch('M-7 3L-4 11M14 10Q17 5 26 10', '#e5a974') +
        panel('M3 3L14 1 16 6 5 9Z', '#8a492d', '#653924') +
        panel('M6 4L13 3 14 6 7 7Z', 'none', gold, 1.45) +
        stitch('M17 9Q26 8 26 11Q22 14 15 12', '#e7b67c', 0.67) +
        stitch('M6 4L10 3.5M-7 12L-3 13', '#ffefbe', 0.91)
      break
    case 7:
      art =
        panel('M-11 -11L9 -10 10 1Q13 4 24 7Q31 8 29 14L12 16 1 13H-11Z', '#33333c') +
        panel('M-12 12Q2 11 12 14L30 12V17L27 19H12L0 16 -1 19H-12Z', '#202027') +
        stitch('M-8 -7H5M-7 -4V8L-2 11M19 8L26 10', '#6c6d79', 1.35) +
        stitch('M-8 18V16M-4 18V16M14 18V16M19 18V16M24 18V16', '#85818a', 1) +
        stitch('M2 -6H9M2 -2H9M2 2L11 1M5 6L13 4', '#aaaab3')
      for (const y of [-6, -2, 2, 6]) art += spot(y === 6 ? 5 : 2, y, 1.2, '#dac7a4')
      break
    case 8:
      art = boot(false)
      break
    case 9:
      art =
        panel('M-11 9Q6 16 28 12L30 15Q18 19 -4 14L-6 18H-11Z', '#bd9358', '#836238') +
        stitch('M-10 8L-10 -2Q-3 -6 5 -2L4 1H-10M-6 1L11 13M20 13L9 4M12 13L21 6', '#967143', 3.2) +
        stitch('M-10 8L-10 -2Q-3 -6 5 -2L4 1H-10M-6 1L11 13M20 13L9 4M12 13L21 6', '#f2d698', 1.8) +
        spot(2, -1, 1.4, '#fff3cd')
      break
    case 10:
      art =
        panel('M-10 -10Q2 -5 8 -10L11 -1Q18 5 24 6L29 13L-11 14Z', '#2e4664') +
        panel('M17 13Q16 6 21 5Q30 6 30 13Z', cream, '#7c827a') +
        stitch('M-7 -6L-6 10H12', '#8c9bac') +
        stitch('M0 -5H8M0 -1H10M2 3L12 2M4 7L15 4M9 10L17 6', cream, 1.5) +
        rubber +
        stitch('M-10 15Q5 17 29 14', '#364961')
      break
    case 11:
      art =
        panel('M-12 12Q-8 9 13 10L29 12 28 17Q8 20 -12 17Z', '#ebc49b', '#ab8058') +
        panel('M1 12L5 0Q13 -3 24 5Q32 9 29 14L2 15Z', '#f1c699', '#bc8b62') +
        stitch('M6 1L19 14M13 1L26 13M8 13L17 3M16 13L23 6M22 13L27 9', '#ca9167') +
        stitch('M3 13L6 1M5 14H27', '#fff0d5', 2.1)
      break
    case 12:
      art =
        panel('M-11 -4Q-4 3 6 -5L15 2 24 6Q31 7 29 15L-12 13Z', '#94bace', '#45667c') +
        panel('M-11 1L-1 10 7 4 16 9 28 9 29 14H-11Z', '#517692', '#45667c') +
        stitch('M-9 -1L-3 9M1 9L9 4M10 5L17 11M18 10L24 7', cream, 2.4) +
        panel('M-12 10Q14 17 30 10L29 15Q26 20 -12 18Z', '#f7f5f0', '#566977') +
        stitch('M-9 14L0 15M5 16H13', '#82b4c8', 2.2) +
        stitch(laces, cream, 1.1)
      break
    default:
      return ''
  }
  return group(art)
}

export function shoeIcon(id: number): string {
  const shoe = id === 8 ? boot(true) : shoeAtAnkle(id)
  if (!shoe) return inheritIcon()
  const scale = id === 8 ? 1.01 : 1.57
  const y = id === 8 ? 42 : id === 7 || id === 10 ? 26 : id === 3 || id === 11 ? 20 : 22
  return icon(
    '<ellipse cx="41" cy="54" rx="30" ry="2.8" fill="#76573c" opacity=".12"/>' +
      group(shoe, `translate(${41 - 9 * scale} ${y}) scale(${scale})`),
  )
}

// The fine knits include the warmth of the underlying skin in the drawing.
const tights = ['', '#665c5e', '#f3e9d5', '#42414b', '#bc8d72', '#766769', '#55505b', '#702f43']
export function hosieryColor(id: number): string {
  return Number.isInteger(id) ? tights[id] || '' : ''
}

/** The boot foot is ankle-local, while the shaft follows the lower leg.
 * Separating them keeps a lifted heel from twisting the shaft off the calf. */
export function bootShaft(len: number, scale: number) {
  const w = 14.6 * scale
  const h = len * 0.12
  return (
    panel(
      `M${-w} ${h}Q0 ${h + 3} ${w} ${h}C${w + 2} ${len * 0.32} 9.6 ${len * 0.7} 11 ${len}H-11C-8.7 ${len * 0.74} ${-w - 3} ${len * 0.36} ${-w} ${h}Z`,
      '#784a35',
      '#452b24',
    ) +
    stitch(
      `M${-w} ${h + 4}Q0 ${h + 8} ${w} ${h + 4}M${-w + 0.2} ${h + 10}Q0 ${h + 14} ${w - 0.2} ${h + 10}`,
      '#492c23',
      1.67,
    ) +
    panel(
      `M${-w + 2} ${h + 12}L${-w + 7} ${h + 13}Q-4 ${len * 0.74} -7 ${len - 9}Z`,
      '#91593b',
      'none',
    ) +
    stitch(
      `M${w - 3} ${h + 12}L7 ${len - 9}M-9 ${len - 21}Q-1 ${len - 18} 8 ${len - 20}`,
      '#c3895e',
      0.97,
    ) +
    panel(`M${w - 7} ${h + 4}h6v7h-6Z`, 'none', gold, 1)
  )
}

function tightsArt(id: number, color: string): string {
  const border = ['', '#493d3c', '#988772', '#2c2e39', '#835a46', '#483939', '#35323b', '#421c2d'][id]
  const waist =
    panel('M24 5Q41 8 58 5L59 20Q41 17 23 20Z', color, border, 1.2) +
    stitch('M24 9Q41 12 58 9', border, 2.1) +
    stitch('M25 7Q41 10 57 7', cream, 0.72)
  let leg = panel(
    'M23 14L22 34Q21 40 22 50L12 54Q7 58 14 60L29 58Q34 57 33 52L36 36 41 19V14',
    color,
    border,
    1.35,
  )
  leg += stitch('M23 50Q25 54 33 52M19 52L22 58', border, 1.1)
  if (id === 1 || id === 4 || id === 7) {
    leg += panel(
      'M26 15L25 35 25 49 28 49 29 36 32 15Z',
      id === 7 ? '#9d4961' : id === 4 ? '#dcae8f' : '#84787a',
      'none',
    )
    leg += stitch('M23 20L39 22', border, 2.3)
  }
  if (id === 2) {
    for (const x of [25, 29, 33, 37]) {
      const mid = 22 + (x - 23) * 0.84
      leg += stitch(`M${x} 16L${mid} 35L${mid - 1.8} 50`, '#bcae92', 1)
    }
  }
  if (id === 5) {
    for (let i = 0; i < 7; i++) {
      const x = 24
      for (let j = 0; j < (i < 2 ? 3 : 2); j++)
        leg += spot(x + j * 5.6 + (i % 2) * 1.4, 17 + i * 5.25, 1.15, '#2c2225')
    }
  }
  if (id === 6) {
    leg += stitch('M27 49Q22 43 27 38T27 27Q23 23 28 16', '#d3bec4', 1.25)
    for (const y of [21, 32, 43]) {
      leg += panel(`M27 ${y}q-7 -2 -4 -5q5 1 4 5M27 ${y}q1 -5 6 -4q0 5 -6 4`, '#c0acb6', 'none')
      leg += spot(27, y, 1.5, '#e5d6ce')
    }
  }
  return waist + leg + group(leg, 'translate(82 0) scale(-1 1)')
}

function shortSock(id: number): string {
  const y = id === 9 ? 8 : 21
  const fill = id === 9 ? '#c2c2c4' : id === 8 ? '#f4ead2' : '#fcfbf8'
  const edge = id === 9 ? '#767480' : id === 8 ? '#ac946c' : '#8794a3'
  let sock = panel(`M27 ${y}H47V45Q47 52 41 53L18 58Q10 59 9 53Q8 49 14 46L27 39Z`, fill, edge, 1.55)
  sock +=
    panel(
      'M28 47L45 40V47Q45 51 41 51Z',
      id === 9 ? '#a5a6ab' : id === 8 ? '#e1cea8' : '#dde4ed',
      'none',
    ) + stitch('M17 46Q23 49 22 56M31 39L44 50', edge, 1)
  if (id === 8) {
    sock += stitch('M28 27H46', '#c5ab78', 2)
    for (const x of [27, 32, 37, 42]) sock += panel(`M${x} 22v-4q2.5 -6 5 0v4Z`, cream, edge, 1)
  } else if (id === 9) {
    for (const x of [30, 33, 36, 39, 42, 45]) sock += stitch(`M${x} 15V38`, '#8f929c', 1)
    sock += stitch('M28 13H46', edge, 2.2)
  } else sock += stitch('M28 25H46M28 30H46', '#254661', 2.7)
  return sock
}

export function sockIcon(id: number): string {
  const color = hosieryColor(id)
  if (color) return icon(tightsArt(id, color))
  if (id === 11) {
    return icon(
      '<circle cx="41" cy="32" r="26" fill="#fcf6ed" stroke="#c8ad98" stroke-width="1.5"/>' +
        group(shortSock(10), 'translate(19 3) scale(.72)') +
        stitch('M24 14L58 50', cream, 6) +
        stitch('M24 14L58 50', '#a87356', 3),
    )
  }
  if (id !== 8 && id !== 9 && id !== 10) return inheritIcon()
  const sock = shortSock(id)
  return icon(
    group(sock, 'translate(25 -4) rotate(-6 34 33)') + group(sock, 'translate(1 1) rotate(6 34 33)'),
  )
}
