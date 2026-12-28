// Original joint plans matched by eye to the primary views of the CC0 Shisei
// cards in the studio pack. These are modelling decisions, not motion capture.
// Separate body, gaze and orbit angles keep e.g. a profile an actual profile
// when the camera moves. Hand edits invalidate the trusted line-card ID.
export type Gesture =
  | 'down'
  | 'waist'
  | 'ear'
  | 'cheek'
  | 'shoulder'
  | 'out'
  | 'up'
  | 'back'
  | 'support'
  | 'floor'
  | 'thigh'
  | 'knee'
  | 'shin'
  | 'ankle'
  | 'wrap'
  | 'lap'
  | 'toes'
  | 'high'
  | 'crown'
  | 'nape'
  | 'summit'
  | 'forehead'
  | 'chest'
  | 'brace-arm'
  | 'rest'
  | 'reach'
  | 'arch'
  | 'ground'
  | 'pillow'
  | 'sphinx'
  | 'chin'
  | 'prone'
  | 'supine'
  | 'loose'
  | 'elbow'
  | 'belly'
  | 'fold-arm'
  | 'drape'
  | 'heart'
  | 'overheart'
  | 'tiny'
  | 'peace'
  | 'reverse'
  | 'fist'
  | 'bunny'
  | 'paw'
  | 'claw'
  | 'one'
  | 'open'
  | 'flower'
  | 'poke'
  | 'prayer'
  | 'plead'
  | 'frame'
  | 'vase'
  | 'clap'
  | 'ears'
  | 'call'
  | 'wipe'
  | 'curtain'
  | 'tie'
  | 'salute'
  | 'point'
  | 'cover'
  | 'half'
  | 'peek'
  | 'collar'

type Base =
  | 'one-up'
  | 'other-up'
  | 'tuck'
  | 'extend'
  | 'sit'
  | 'high-legs'
  | 'stand'
  | 'tilt'
  | 'brace'
  | 'feet-in'
  | 'wide'
  | 'cross'
  | 'ankle-sit'
  | 'toe'
  | 'tall'
  | 'half'
  | 'fold'
  | 'w'
  | 'both-up'
  | 'cross-sit'
  | 'belly'
  | 'face-down'
  | 'side'
  | 'side-knee'
  | 'sleep'
  | 'side-long'
  | 'fold-side'
  | 'draped'
  | 'back'
  | 'lift'
  | 'squat'
  | 'squat-wide'
  | 'tip'
  | 'tight'
  | 'balance'

type Angles = [yaw: number, tilt?: number, roll?: number]
function plan(
  base: Base,
  left: Gesture,
  right: Gesture,
  spine: Angles = [0],
  face: Angles = [0],
  orbit: Angles = [0],
) {
  return { base, left, right, spine, face, orbit }
}
export type Plan = ReturnType<typeof plan>

const cards: Record<string, Plan> = {
  P001: plan('one-up', 'support', 'support', [-12, -11, -6], [9, -9, -14], [15, 10]),
  P002: plan('tuck', 'support', 'lap', [4, -3, -4], [0, 0, 3], [9, 10]),
  P003: plan('extend', 'support', 'support', [0, -13, -1], [3, -10], [-47, 10]),
  P004: plan('tuck', 'lap', 'lap', [10, 3], [0], [27, 12]),
  P005: plan('other-up', 'ear', 'support', [9, -6, 6], [-8, -2, -12], [17, 9]),
  P006: plan('extend', 'waist', 'support', [22, -3, 5], [37], [48, 11]),
  P007: plan('belly', 'sphinx', 'sphinx', [0, 64], [-18, 4], [38, 12]),
  P008: plan('both-up', 'nape', 'nape', [0, -4], [0], [0, 14]),
  P009: plan('extend', 'thigh', 'brace-arm', [18, -29, 39], [14, -3, 6], [54, 9]),
  P010: plan('sit', 'ankle', 'shin', [0, 28], [0, 17, -5], [0, 17]),
  P011: plan('sit', 'nape', 'nape', [0, -4], [0, -6], [0, 21]),
  P012: plan('one-up', 'lap', 'cheek', [-13, -2, 6], [0, -2, 15], [17, 9]),
  P013: plan('high-legs', 'support', 'support', [0, -24], [1, -6], [-49, 7]),
  P014: plan('ankle-sit', 'wrap', 'wrap', [-7, 28, 2], [28, 8, -8], [48, 15]),
  P015: plan('tilt', 'waist', 'down', [9, -2, -4], [16, -3, 5]),
  P016: plan('feet-in', 'crown', 'crown', [0, -2]),
  P017: plan('feet-in', 'down', 'down', [-6, 2, 2], [-16], [19, 2]),
  P018: plan('feet-in', 'waist', 'waist'),
  P019: plan('feet-in', 'summit', 'summit', [0, -2], [0, -7]),
  P020: plan('tilt', 'nape', 'waist', [-13, 1, 5], [7, -3, -9], [-8, 3]),
  P021: plan('stand', 'high', 'thigh', [4, 0, -5], [4, 0, 12]),
  P022: plan('feet-in', 'back', 'back', [0, -5], [0, -4]),
  P024: plan('cross', 'forehead', 'waist', [0, -4, 1], [0, -4, -5]),
  P025: plan('wide', 'waist', 'waist'),
  P026: plan('cross', 'arch', 'waist', [6, 0, -8], [-4, -5, -8]),
  P027: plan('cross', 'nape', 'nape', [1, -3, 0], [0, 2]),
  P029: plan('cross', 'forehead', 'reach', [13, -1, -6], [4, 0, -4], [25, 0]),
  P030: plan('toe', 'high', 'high', [0, -3], [0, -7]),
  P031: plan('tall', 'thigh', 'thigh', [0, 2], [2, -3], [48, 6]),
  P032: plan('tall', 'nape', 'nape'),
  P033: plan('half', 'knee', 'down', [0, 5], [0, 2], [5, 9]),
  P034: plan('tall', 'loose', 'loose', [0, -38], [0, -51], [71, 9]),
  P035: plan('tall', 'up', 'up', [0, -4], [0, -6]),
  P036: plan('tall', 'forehead', 'waist', [12, 0, -3], [20, 0, -4], [35, 9]),
  P037: plan('half', 'knee', 'down', [14, 14, 1], [23, -11], [32, 9]),
  P039: plan('fold', 'thigh', 'thigh', [0, -6], [0, -9], [0, 12]),
  P040: plan('tall', 'arch', 'waist', [10, 0, -5], [13, -1], [43, 8]),
  P041: plan('fold-side', 'thigh', 'thigh', [0, 5], [0], [0, 19]),
  P042: plan('w', 'floor', 'floor', [0, 46], [0, 53], [0, 27]),
  P043: plan('both-up', 'nape', 'nape', [0, -2], [0, -3], [0, 8]),
  P044: plan('both-up', 'support', 'support', [0, -3], [0], [0, 12]),
  P045: plan('draped', 'support', 'knee', [-11, -6, -3], [-2, -1, -12], [-30, 9]),
  P046: plan('one-up', 'support', 'cheek', [12, -4, -6], [2, 0, -14], [5, 10]),
  P047: plan('draped', 'support', 'high', [-15, -4, -6], [2, -6], [-24, 12]),
  P048: plan('cross-sit', 'chin', 'knee', [0, -2], [0, 0, -6], [0, 12]),
  P049: plan('back', 'supine', 'supine', [0, -90], [0, -90], [0, 26]),
  P050: plan('side-knee', 'elbow', 'belly', [0, 0, -67], [0, 1, -47], [0, 9]),
  P051: plan('face-down', 'prone', 'prone', [0, 81], [0, 46, 8], [-40, 23]),
  P053: plan('side', 'pillow', 'belly', [0, 0, -89], [0, 0, -84], [0, 7]),
  P054: plan('lift', 'rest', 'rest', [0, -90], [0, -90], [180, 24]),
  P055: plan('side-long', 'ground', 'belly', [0, 0, -89], [0, 0, -87], [0, 12]),
  P056: plan('sleep', 'fold-arm', 'fold-arm', [0, 89], [-72, 12, 79], [-84, 16]),
  P058: plan('squat-wide', 'knee', 'knee', [0, 7], [0, 1], [0, 10]),
  P059: plan('squat', 'floor', 'knee', [-16, 41, -15], [-7, 2], [-28, 10]),
  P060: plan('tight', 'drape', 'cheek', [0, 15, 2], [0, 1, 7], [0, 9]),
  P061: plan('squat-wide', 'forehead', 'knee', [0, 8], [0, 2, -8], [0, 12]),
  P062: plan('tip', 'toes', 'toes', [0, 54], [0, 11], [0, 12]),
  P063: plan('squat', 'waist', 'waist', [13, 23], [31, 7], [-34, 10]),
  P064: plan('brace', 'knee', 'knee', [-2, 61, 7], [-7, 32, -12], [-11, 5]),
  P065: plan('feet-in', 'shin', 'shin', [0, 77], [0, 91], [0, 4]),
  P066: plan('feet-in', 'loose', 'waist', [0, 18, -9], [0, 15, -11]),
  P067: plan('feet-in', 'thigh', 'thigh', [0, 48, 10], [0, 36, 6]),
  P068: plan('stand', 'loose', 'loose', [0, 77], [0, 88]),
  P069: plan('balance', 'loose', 'loose', [0, 81], [0, 91]),
  P070: plan('stand', 'loose', 'loose', [0, -39], [0, -65], [-87, 2]),
  P072: plan('feet-in', 'up', 'up', [0, -34], [0, -52], [87, 2]),
  P073: plan('cross', 'out', 'out', [18, 0, 0], [49], [49, 3]),
  P074: plan('tall', 'waist', 'down', [-8, -1, -3], [-14], [23, 6]),
  P075: plan('extend', 'lap', 'support', [8, -3, -4], [20], [43, 10]),

  U001: plan('stand', 'heart', 'heart'),
  U002: plan('stand', 'overheart', 'overheart'),
  U003: plan('stand', 'tiny', 'down', [-8], [0, 2, -8]),
  U004: plan('stand', 'peace', 'peace'),
  U005: plan('stand', 'down', 'reverse', [-4], [0, 1, -4]),
  U006: plan('stand', 'fist', 'down', [0, 1, -5], [0, 1, -17]),
  U007: plan('stand', 'bunny', 'bunny'),
  U008: plan('stand', 'paw', 'paw'),
  U009: plan('stand', 'claw', 'claw'),
  U010: plan('stand', 'one', 'down', [3], [0, 2, -7]),
  U011: plan('stand', 'down', 'ear', [-10, 4, 9], [-4, 1, 16]),
  U012: plan('stand', 'open', 'down', [10], [1]),
  U013: plan('stand', 'flower', 'flower'),
  U014: plan('stand', 'down', 'poke', [4, 0, -4], [0, 1, -23]),
  U015: plan('stand', 'prayer', 'prayer'),
  U016: plan('stand', 'plead', 'plead', [0, 0, 3], [0, 1, 13]),
  U017: plan('stand', 'shoulder', 'shoulder', [0, 4], [0, 6]),
  U018: plan('stand', 'frame', 'frame'),
  U019: plan('stand', 'nape', 'down'),
  U020: plan('stand', 'cheek', 'cheek'),
  U021: plan('stand', 'salute', 'down', [-4], [0, -1]),
  U022: plan('stand', 'point', 'down', [10]),
  U023: plan('stand', 'out', 'cover'),
  U024: plan('stand', 'chest', 'half', [0, 0, -3], [0, 0, -7]),
  U025: plan('stand', 'peek', 'peek'),
  U035: plan('stand', 'collar', 'collar'),
  U040: plan('other-up', 'chin', 'lap', [0, 7, -6], [3, 7, 16]),
}
export function linePlan(id: string | undefined): Plan | undefined {
  return id && Object.hasOwn(cards, id) ? cards[id] : undefined
}
