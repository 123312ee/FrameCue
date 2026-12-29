import { region } from './poseFrame.mjs'
import { edges, palette } from '../../src/skeleton.ts'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const body = [
  'nose',
  'left_eye_inner',
  'left_eye',
  'left_eye_outer',
  'right_eye_inner',
  'right_eye',
  'right_eye_outer',
  'left_ear',
  'right_ear',
  'mouth_left',
  'mouth_right',
  'left_shoulder',
  'right_shoulder',
  'left_elbow',
  'right_elbow',
  'left_wrist',
  'right_wrist',
  'left_pinky',
  'right_pinky',
  'left_index',
  'right_index',
  'left_thumb',
  'right_thumb',
  'left_hip',
  'right_hip',
  'left_knee',
  'right_knee',
  'left_ankle',
  'right_ankle',
  'left_heel',
  'right_heel',
  'left_foot_index',
  'right_foot_index',
]
const order = [0, -1, 12, 14, 16, 11, 13, 15, 24, 26, 28, 23, 25, 27, 5, 2, 8, 7]
const fingers = [
  'wrist',
  'thumb_cmc',
  'thumb_mcp',
  'thumb_ip',
  'thumb_tip',
  ...['index', 'middle', 'ring', 'pinky'].flatMap((k) =>
    ['mcp', 'pip', 'dip', 'tip'].map((j) => k + '_' + j),
  ),
]
const handEdges = Array.from({ length: 20 }, (_, i) => [i % 4 ? i : 0, i + 1])
const missing = (name, state, visibility = null) => ({
  name,
  state,
  x_px: null,
  y_px: null,
  x: null,
  y: null,
  confidence: null,
  visibility,
})
const dist = (p, q) => Math.hypot(p.x_px - q.x_px, p.y_px - q.y_px)
const valid = (p) => p?.x_px != null && p?.y_px != null
const round = (v, n = 3) => Number(v.toFixed(n))
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const oriName = [
  'unknown',
  'identity',
  'mirror-x',
  'rotate-180',
  'mirror-y',
  'transpose',
  'rotate-90-cw',
  'transverse',
  'rotate-270-cw',
]
export function coordinates(asset_id, detection, review = {}, wholeDoc) {
  const { width: W, height: H, sha256, exif_orientation: rawExif, samples, model } = detection
  // Some cameras write the undefined value 0. Both decoders display that as identity.
  const exif = Number.isInteger(rawExif) && rawExif >= 1 && rawExif <= 8 ? rawExif : 1
  const hidden = new Set(review.hide || [])
  const offscreen = new Set(review.outside || [])
  const rejected = new Set(review.reject || [])
  const threshold = 0.55
  const extra = review.whole
  const useWhole = extra != null
  if (useWhole && (wholeDoc?.sha256 !== sha256 || wholeDoc.width !== W || wholeDoc.height !== H))
    throw Error('Different photograph or missing second measurement')
  if (useWhole) {
    region(extra.region, W, H)
    if (
      !wholeDoc.samples.every(
        (view) => JSON.stringify(view.pose_region_px ?? null) === JSON.stringify(extra.region ?? null),
      )
    )
      throw Error('Wrong pose detection window')
  }
  // A SimCC score is a peak, not a calibrated confidence. Carry the actual score
  // separately. All out-of-frame, rejected and occluded coordinates stay null.
  function rtmw(name, index, t = 0, min = 2.6) {
    const input = wholeDoc.samples.find((a) => a.cw_quarter_turns === t)
    const raw = input?.points[index]
    if (!raw) throw Error('Missing whole-body measurement')
    const item = point(name, [raw[0], raw[1]], 'rtmw:' + t + ':' + index)
    const kept = item.state === 'visible' && !(raw[2] >= min) ? missing(name, 'not_detected') : item
    return { ...kept, simcc_peak: round(raw[2], 6) }
  }
  function point(name, p, source, confidenceRequired = false) {
    const meta = Number.isFinite(p?.[2]) ? round(p[2], 6) : null
    if (offscreen.has(name)) return missing(name, 'out_of_frame', meta)
    if (rejected.has(name)) return missing(name, 'not_detected', meta)
    if (hidden.has(name)) return missing(name, 'occluded', meta)
    if (!p || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return missing(name, 'not_detected')
    const x_px = round(p[0] * W),
      y_px = round(p[1] * H)
    if (x_px < 0 || y_px < 0 || x_px >= W || y_px >= H) return missing(name, 'out_of_frame', meta)
    if (confidenceRequired && (meta === null || meta < threshold))
      return missing(name, meta === null ? 'not_detected' : 'occluded', meta)
    return {
      name,
      x_px,
      y_px,
      x: round(x_px / W, 9),
      y: round(y_px / H, 9),
      state: 'visible',
      confidence: null,
      visibility: meta,
      from: source,
    }
  }
  const turn = review.turn ?? 0
  const sample = samples.find((k) => k.cw_quarter_turns === turn)
  if (!sample) throw Error('Missing detector view ' + turn)
  const crosswalk = [
    0, 65, 1, 68, 62, 2, 59, 3, 4, 77, 71, 5, 6, 7, 8, 9, 10, 111, 132, 99, 120, 95, 116, 11, 12, 13, 14,
    15, 16, 19, 22, 17, 20,
  ]
  const media = body.map((name, i) => {
    if (useWhole && (extra.all || extra.select?.includes(name)) && !extra.keep?.includes(name))
      return rtmw(name, extra.map?.[name] ?? crosswalk[i], extra.turns?.[name] ?? extra.turn ?? 0)
    const which = review.landmark_turns?.[name] ?? turn
    const idx = review.landmark_map?.[name] ?? i
    const view = samples.find((k) => k.cw_quarter_turns === which)
    const row = view?.body[review.body_index ?? 0]
    return point(name, row?.[idx], 'pose:' + which + ':' + idx, true)
  })
  for (const s of ['left', 'right']) {
    const hideChildren = (parent, children) => {
      const p = media[body.indexOf(s + '_' + parent)]
      if (valid(p)) return
      for (const c of children) {
        const i = body.indexOf(s + '_' + c)
        if (!valid(media[i])) continue
        media[i] = missing(media[i].name, p.state, media[i].visibility)
      }
    }
    hideChildren('wrist', ['index', 'thumb', 'pinky'])
    hideChildren('eye', ['eye_inner', 'eye_outer'])
    if (['occluded', 'out_of_frame'].includes(media[body.indexOf(s + '_ankle')].state))
      hideChildren('ankle', ['heel', 'foot_index'])
  }
  const [ls, rs] = [media[11], media[12]]
  const neck =
    valid(ls) && valid(rs) && !hidden.has('neck')
      ? {
          ...point(
            'neck',
            [(ls.x_px + rs.x_px) / (2 * W), (ls.y_px + rs.y_px) / (2 * H)],
            'shoulder_midpoint',
          ),
          state: 'derived',
        }
      : missing('neck', hidden.has('neck') ? 'occluded' : 'not_detected')
  const coco = order.map((i) => (i === -1 ? neck : media[i]))
  const shoulder = valid(ls) && valid(rs) ? dist(ls, rs) : 0
  const maxDist = Math.max(Math.min(W, H) * 0.055, Math.min(shoulder * 0.32, Math.max(W, H) * 0.075))
  const handInfo = {}
  const reserved = new Set()
  for (const [side, idx] of [
    ['left', 15],
    ['right', 16],
  ]) {
    const wrist = media[idx]
    let chosen = null,
      score = Infinity
    const select = review.hands?.[side]
    if (
      select !== false &&
      (valid(wrist) || extra?.partialHands?.includes(side)) &&
      extra?.hands?.includes(side)
    ) {
      const offset =
        (extra.swapHands ? (side === 'left' ? 'right' : 'left') : side) === 'left' ? 91 : 112
      const pts = fingers.map((n, i) =>
        rtmw(side + '_hand_' + n, offset + i, extra.handTurns?.[side] ?? extra.turn ?? 0, 3),
      )
      handInfo[side] = {
        association: 'rtmw_reviewed',
        handedness_label: null,
        handedness_score: null,
        points: pts,
      }
      continue
    }
    if (select !== false && (valid(wrist) || Array.isArray(select))) {
      for (const view of samples)
        for (const [i, hand] of view.hands.entries()) {
          if (Array.isArray(select) && (view.cw_quarter_turns !== select[0] || i !== select[1])) continue
          const k = view.cw_quarter_turns + ':' + i
          if (reserved.has(k)) continue
          const p = point('wrist', hand.points[0], k)
          if (!valid(p)) continue
          const d = valid(wrist) ? dist(p, wrist) : 0
          if (
            !select &&
            (d > maxDist ||
              Object.values(handInfo).some(
                (a) => valid(a.points[0]) && dist(a.points[0], p) < maxDist * 0.35,
              ))
          )
            continue
          if (score > d) {
            chosen = { hand, k }
            score = d
          }
        }
    }
    if (chosen) reserved.add(chosen.k)
    const points = fingers.map((n, i) => {
      const name = side + '_hand_' + n
      if (!chosen && !valid(wrist)) return missing(name, wrist.state)
      return point(name, chosen?.hand.points[i], chosen ? 'hand:' + chosen.k + ':' + i : null)
    })
    handInfo[side] = {
      association: chosen ? (select ? 'reviewed' : 'nearest_wrist') : null,
      handedness_label: chosen?.hand.classifier ?? null,
      handedness_score: chosen?.hand.handedness_score ?? null,
      points,
    }
  }
  // Score slots in the *compatibility* document are display weights. In particular
  // 1 for an observed hand is not a landmark probability. Raw confidence stays null.
  const flatten = (list) =>
    list.flatMap((p) => (valid(p) ? [p.x_px, p.y_px, p.visibility ?? 1] : [null, null, null]))
  const detail = useWhole
    ? {
        detector: wholeDoc.model,
        inputs: wholeDoc.samples.map(({ points, ...d }) => d),
        simcc_minimum: { joints: 2.6, hands: 3, face: 3.5 },
        face_order: 'COCO WholeBody 68, indices 23..90',
        face: Array.from({ length: 68 }, (_, i) =>
          extra.face === false || extra.hiddenFace?.includes(i)
            ? missing('face_' + i, 'occluded')
            : rtmw('face_' + i, i + 23, extra.faceTurn ?? extra.turn ?? 0, 3.5),
        ),
        feet: [
          'left_big_toe',
          'left_small_toe',
          'left_heel',
          'right_big_toe',
          'right_small_toe',
          'right_heel',
        ].map((n, i) => {
          const ankle = media[i < 3 ? 27 : 28]
          return valid(ankle)
            ? rtmw(n, i + 17, extra.turns?.[ankle.name] ?? extra.turn ?? 0)
            : missing(n, ankle.state)
        }),
      }
    : null
  const openpose = {
    version: 1.3,
    canvas_width: W,
    canvas_height: H,
    people: [
      {
        pose_keypoints_2d: flatten(coco),
        hand_left_keypoints_2d: flatten(handInfo.left.points),
        hand_right_keypoints_2d: flatten(handInfo.right.points),
        face_keypoints_2d: detail ? flatten(detail.face) : [],
      },
    ],
  }
  return {
    format: 'framecue-portrait/1',
    asset_id,
    original_sha256: sha256,
    width: W,
    height: H,
    exif_orientation: exif,
    ...(rawExif !== exif ? { source_exif_orientation: rawExif ?? null } : {}),
    orientation_transform: oriName[exif],
    frame: 'exif-upright',
    coordinates: {
      origin: 'top-left',
      x_axis: 'right',
      y_axis: 'down',
      unit: 'px',
      x: 'x_px/width',
      y: 'y_px/height',
    },
    model,
    visibility_threshold: threshold,
    detection_inputs: samples.map(({ cw_quarter_turns, input_width, input_height }) => ({
      cw_quarter_turns,
      input_width,
      input_height,
    })),
    observation:
      'Body visibility is MediaPipe visibility. Per-point confidence was not returned. Unknown coordinates and scores are null. Neck is the midpoint of two visible shoulders. OpenPose slots use visibility or a visible-point drawing weight, not hand confidence.',
    review_notes: review.note || '',
    skeleton: {
      format: 'COCO-18',
      order: coco.map((p) => p.name),
      edges,
      palette,
      hand_order: fingers,
      hand_edges: handEdges,
      hand_color: 'hsl(18*i 100% 50%)',
      hand_vertex: '#0000ff',
    },
    ...(detail ? { wholebody: detail } : {}),
    body: coco,
    mediapipe_33: media,
    hands: handInfo,
    openpose,
  }
}

export function checkedSource(row) {
  const data = readFileSync(row.path)
  const hash = digest(data)
  if (row.sha256 && row.sha256 !== hash) throw Error('Photo SHA-256 mismatch')
  if (row.sha1 && createHash('sha1').update(data).digest('hex') !== row.sha1)
    throw Error('Photo source digest mismatch')
  return { data, hash }
}
