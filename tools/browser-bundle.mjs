import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { readFile } from 'node:fs/promises'

// Build without writing dist, so Windows releases can verify a clean application bundle.
export async function browserBundle() {
  const result = await build({
    entryPoints: ['src/app.ts'],
    format: 'iife',
    bundle: true,
    platform: 'browser',
    target: 'es2022',
    loader: { '.md': 'text', '.yaml': 'text' },
    write: false,
    minify: true,
    charset: 'utf8',
    // Compress only the bilingual catalogue data. Leave sources readable,
    // avoid a second HTTP request and keep file:// exports self-contained.
    plugins: [
      {
        name: 'gallery-data',
        setup(b) {
          b.onLoad({ filter: /[\\/]art[\\/].*\.json$/ }, async ({ path }) => {
            const data = await readFile(path)
            if (data.length < 10240) return
            const encoded = gzipSync(data, { level: 9 }).toString('base64')
            return {
              loader: 'js',
              resolveDir: process.cwd(),
              contents:
                "import {gunzipSync,strFromU8} from 'fflate';" +
                "import {decodeBytes} from './src/decode-bytes.ts';" +
                "const bytes=decodeBytes('" +
                encoded +
                "');" +
                'export default JSON.parse(strFromU8(gunzipSync(bytes)))',
            }
          })
        },
      },
    ],
    legalComments: 'inline',
  })
  return result.outputFiles[0].text
}
