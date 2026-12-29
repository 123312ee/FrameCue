/** Opt-in local reference archive. The default build never scans private/. */
import { readFile, copyFile } from 'node:fs/promises'
import { join } from 'node:path'
export async function attachReferences(html, dist, folder = 'private/reference-book') {
  const index = JSON.parse(await readFile(join(folder, 'index.json'), 'utf8'))
  const paths = new Set()
  for (const [pose, row] of Object.entries(index)) {
    if (
      !/^(?:[A-Z][A-Z0-9]\d\d|portrait[012])$/.test(pose) ||
      !row ||
      !/^[A-Za-z0-9-]{2,28}$/.test(row.id)
    )
      throw Error('Invalid portrait or gesture entry ' + pose)
    if (
      row.origin &&
      (!Array.isArray(row.origin) ||
        row.origin.length !== 2 ||
        row.origin.some((n) => !Number.isInteger(n) || n < 0 || n > 4096))
    )
      throw Error('Invalid crop offset ' + pose)
    if (row.via && !/^https:\/\/(?:x\.com\/\w+\/status|t\.me\/\w+)\/\d+$/.test(row.via))
      throw Error('Invalid photo source ' + pose)
    paths.add(row.id)
    if (row.frame) paths.add(row.id + '-frame')
  }
  for (const id of paths) {
    const name = 'fig-' + id + '.webp'
    await copyFile(join(folder, name), join(dist, 'assets', name))
  }
  await copyFile(join(folder, 'photo-credits.txt'), join(dist, 'photo-credits.txt'))
  const json = JSON.stringify(index).replaceAll('<', '\\u003c')
  const anchor = '<script src="./app.js"'
  if (!html.includes(anchor)) throw Error('Missing application entry')
  return html.replace(
    anchor,
    () => '<script type="application/json" id="model-book">' + json + '</script>\n' + anchor,
  )
}
