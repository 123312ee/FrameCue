import { readFile } from 'node:fs/promises'

export async function notices() {
  const notices = (
    await Promise.all(
      [
        'LICENSE',
        'NOTICE.md',
        'licenses/Apache-2.0.txt',
        'licenses/Lucide.txt',
        'licenses/Fflate.txt',
        'licenses/Three.txt',
        'licenses/OpenAI-CLIP.txt',
        'licenses/Scenes.md',
        'licenses/Scenes.json',
        'licenses/Shisei-CC0.txt',
        'licenses/Shisei.json',
      ].map((n) => readFile(new URL('../' + n, import.meta.url), 'utf8')),
    )
  ).join('\n\n')
  return (
    '<script type="text/plain" id="notices">' +
    notices.replaceAll('</script', '<\\/script') +
    '</script>'
  )
}
