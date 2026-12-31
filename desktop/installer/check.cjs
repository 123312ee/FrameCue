// The installer passes one local target folder. No network or shell calls.
const path = require('node:path')
const fs = require('node:fs')
const { createHash } = require('node:crypto')
const hashes = require('./hashes.json')
const dest = path.resolve(process.argv[2])
let verified = 0
for (const [name, expected] of Object.entries(hashes)) {
  const file = path.resolve(dest, name)
  if (!file.startsWith(dest + path.sep) || !fs.lstatSync(file).isFile()) {
    throw Error('Invalid file: ' + name)
  }
  const actual = createHash('sha256').update(fs.readFileSync(file)).digest('hex')
  if (actual !== expected) throw Error('SHA-256 mismatch: ' + name)
  verified++
}
if (verified !== 448) throw Error('Incomplete FrameCue installation')
console.log('SHA-256 OK / ' + verified + ' files')
