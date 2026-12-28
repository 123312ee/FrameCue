// One list for ZIPs, standalone copies and the optional local server.
export function imageFiles(manifest) {
  const paths = new Set()
  function add(file) {
    if (
      typeof file !== 'string' ||
      !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(png|webp|jpg|jpeg)$/.test(file)
    )
      throw Error('Unsupported image')
    paths.add(file)
  }
  for (const card of manifest.entries) add(card.file)
  for (const example of manifest.examples || []) {
    add(example.file)
    if (example.comparison) add(example.comparison.file)
  }
  return paths
}
