// Coordinates refer to the full, EXIF-upright photograph even when the pose model
// sees only part of the frame. Edges of a detection window are half-open.
export function region(box, W, H) {
  if (box == null) return { left: 0, top: 0, width: W, height: H }
  if (!Array.isArray(box) || box.length !== 4 || !box.every(Number.isSafeInteger))
    throw Error('Expected [left, top, width, height] in displayed pixels')
  const [left, top, width, height] = box
  if (left < 0 || top < 0 || width <= 0 || height <= 0 || left + width > W || top + height > H)
    throw Error('Detection window outside original frame')
  return { left, top, width, height }
}
export function poseFilename(hash, box) {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw Error('Bad original digest')
  if (box == null) return hash + '.json'
  region(box, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)
  return hash + '-' + box.join('-') + '.json'
}
export function toOriginal(x, y, t, crop, W, H) {
  const [u, v] = [
    [x, y],
    [y, 1 - x],
    [1 - x, 1 - y],
    [1 - y, x],
  ][t]
  return [(crop.left + u * crop.width) / W, (crop.top + v * crop.height) / H]
}
