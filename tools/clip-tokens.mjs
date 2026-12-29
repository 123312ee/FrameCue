// Regenerate just the CLIP BPE merges, without any model weights.
// node tools/clip-tokens.mjs /path/to/CLIP/clip/bpe_simple_vocab_16e6.txt.gz
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { gunzipSync, deflateRawSync } from 'node:zlib'
const words = gunzipSync(await readFile(process.argv[2]))
  .toString('utf8')
  .split('\n')
const bpe = words.slice(1, 48895).join('\n') + '\n'
if (
  createHash('sha256').update(bpe).digest('hex') !==
  'd308b7377a8ceaa9707a21614fe8c831b9196e197b7aeb69833359362907af02'
)
  throw Error('Unexpected CLIP merges')
await writeFile(
  new URL('../art/clip-merges.json', import.meta.url),
  JSON.stringify(deflateRawSync(bpe, { level: 9 }).toString('base64')) + '\n',
)
