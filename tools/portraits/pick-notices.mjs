// Keep attribution next to the bundled preview data even when no original
// packs have been installed. This block is also embedded in the offline app.
const start = '<!-- portrait previews -->'
const end = '<!-- /portrait previews -->'
const esc = (value) =>
  value
    .replace(/[\\|\[\]]/gu, '\\$&')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/\s+/gu, ' ')
function link(title, url) {
  if (!/^https:\/\/[^\s<>]+$/u.test(url)) throw Error('Invalid attribution URL')
  return '[' + esc(title) + '](<' + url + '>)'
}
export function withPortraitNotices(source, tiles) {
  const table = [
    start,
    '### Portrait preview credits · 真人预览署名',
    '',
    'The photographs in `art/portrait-picks.json` keep the licenses below. Each thumbnail was oriented for display, reduced to fit 440 × 520 px without cropping and encoded as WebP. Each derivative is offered under the same terms as its source. The software license does not replace those terms. Photographers and subjects do not endorse the project.',
    '',
    '仅作普通摄影参考。下方编号链接到出处。缩略图按原方向显示、等比缩小并转为 WebP，逐张沿用原许可。人物肖像等其他权利另行确认。',
    '',
    '| Source | Credit | License | Notes |',
    '| --- | --- | --- | --- |',
    ...tiles.map(
      ({ id, page, author, license, license_url, attribution, provider_url, permission_note }) =>
        '| ' +
        link(id, page) +
        ' | ' +
        (provider_url ? link(author, provider_url) : esc(author)) +
        ' | ' +
        link(license, license_url) +
        ' | ' +
        [attribution, permission_note].filter(Boolean).map(esc).join(' · ') +
        ' |',
    ),
    end,
  ].join('\n')
  if (!source.includes(start) && !source.includes(end)) return source.trimEnd() + '\n\n' + table + '\n'
  const from = source.indexOf(start)
  const to = source.indexOf(end)
  if (from < 0 || to < from || from !== source.lastIndexOf(start) || to !== source.lastIndexOf(end))
    throw Error('Ambiguous preview credits in NOTICE.md')
  return source.slice(0, from) + table + source.slice(to + end.length)
}
