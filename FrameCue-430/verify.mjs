// Run from a checked-out FrameCue source root. This script reads only files in this bundle.
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const { workflow, importWorkflow,checkShot }=await import(pathToFileURL(resolve('tools/comfy-flow.mjs')))
const file=name=>new URL(name,import.meta.url)
const read=name=>readFileSync(file(name))
const js=name=>JSON.parse(read(name))
const sha=name=>createHash('sha256').update(read(name)).digest('hex')
const build=process.argv.includes('--write')
const def=js('models.json'), shotNames={checkpoint:'checkpoints',control:'controlnet',lora:'loras',vae:'vae'}
const guide='framecue-430-guide.png', normal='framecue-430-composition.png', gray='framecue-430-neutral.png'
const ref=js('measure/check.json')
assert.equal(ref.guide.guide,sha('input/'+guide))
assert.equal(ref.guide.source,sha('input/'+normal))
assert.notEqual(ref.guide.source,sha('input/'+gray))
const arms=process.argv.includes('--initial')?'ABC':'ABCDE'
let fixed
for(const seed of [43011,43029,43061]){
 const cases={}
 for(const letter of arms){
  const tag=seed+'-'+letter, record=js('results/'+tag+'.json'),shot=record.shot
  assert.equal(record.phase,'done')
  assert.equal(record.tag,tag)
  assert.equal(shot.seed,seed)
  checkShot(shot)
  const source=letter==='C'?gray:normal
  assert.equal(record.guideSHA256,sha('input/'+guide))
  assert.equal(record.sourceSHA256,sha('input/'+source))
  assert.equal(record.imageSHA256,sha('results/'+tag+'.png'))
  for(const [k,v] of Object.entries(shotNames))assert.equal(shot[k],def[v].file)
  const measurement=js('measure/'+tag+'.json')
  assert.equal(measurement.output_sha256,record.imageSHA256)
  assert.equal(measurement.points.length+measurement.excluded.length,12)
  assert.equal(measurement.points.filter(p=>p.distance_px<=24).length,measurement.within_5pct)
  const graph=workflow(shot,{guide,source},tag.toLowerCase())
  const name='api/'+tag+'.json'
  if(build)writeFileSync(file(name),JSON.stringify(graph,null,2)+'\n')
  assert.deepEqual(js(name),graph)
  // Standalone imports ask for the control file again rather than silently
  // using the current scene. All actual generation fields must round-trip.
  assert.deepEqual(importWorkflow(js(name)),{...shot,guide:'file'})
  const {positive,seed:s,denoise,...constant}=shot
  fixed??=constant
  assert.deepEqual(constant,fixed)
  assert.equal(denoise,letter==='E'?0.45:0.62)
  assert.equal(shot.width,480);assert.equal(shot.height,640)
  cases[letter]=shot
 }
 const {A,B,C,D,E}=cases
 assert.deepEqual(B,C)
 assert.deepEqual({...A,positive:B.positive},B)
 assert.equal(B.positive,ref.draft.positive)
 assert.notEqual(A.positive,B.positive)
 assert.deepEqual(A.positive.split(', ').sort(),B.positive.split(', ').sort())
 const bucket='flower stall, bouquets in metal buckets'
 const grip='frame left hand gripping the kraft-paper bouquet at its tie'
 assert(A.positive.includes(bucket+', '+grip))
 assert.equal(A.positive.replace(bucket+', ',''),B.positive.replace(bucket+', ',''))
 assert(B.positive.indexOf(grip)<B.positive.indexOf(bucket))
 if(D){
  assert.deepEqual({...B,positive:B.positive.replace(grip,'frame left hand holding a bouquet of orange and white flowers wrapped in brown paper by the tied stems')},D)
  assert.deepEqual({...D,denoise:.45},E)
 }
 console.log(seed,arms,'verified input / image hashes, MediaPipe counts, controls, workflow JSON and pairwise changes')
}
