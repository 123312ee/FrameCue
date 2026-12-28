import { packFolder } from './folder.mjs'

const [destination, album, ...extra] = process.argv.slice(2)
if (extra.length) throw Error('Choose only one optional album ZIP.')
const groups = await packFolder(destination, album)
console.log('Wrote', groups, 'resource groups.', album ? 'Keep your album private.' : 'Public edition.')
