import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const src=name=>import(pathToFileURL(resolve('src',name+'.ts')))
const {readSaved,exportSaved}=await src('engine')
const {fittingChoice}=await src('fitting-plan')
const {cameraGuide}=await src('shot-guide')
const get=name=>JSON.parse(readFileSync(new URL('./'+name,import.meta.url),'utf8'))
const plan=readSaved(get('FrameCue-18.json'))
const matrix=get('mapping.json')
assert.equal(plan.length,18)
assert.equal(matrix.combinations.length,18)
const check=new Set()
const facts=[]
for(const row of plan){
 const p=fittingChoice(row.recipe)
 const id=row.title.split(' ')[0]
 assert.equal(p.id,id)
 assert(!check.has(id));check.add(id)
 const data=matrix.combinations.find(x=>x.key===id)
 assert.equal(p.outfit,data.look)
 assert.equal(p.light,data.light)
 assert.equal(p.pose,data.action)
 const r=readSaved(JSON.parse(exportSaved([row])))[0]
 const {doc}=cameraGuide(r.recipe,1024)
 const pts=doc.people[0].pose_keypoints_2d
 assert.equal(pts.length,54)
 assert.deepEqual(data.projectedBody.canvas,[doc.canvas_width,doc.canvas_height])
 for(const [name,q]of Object.entries(data.projectedBody.xy)){
  const i={Rshoulder:2,Relbow:3,Rwrist:4,Lshoulder:5,Lelbow:6,Lwrist:7,Rhip:8,Rknee:9,Rankle:10,Lhip:11,Lknee:12,Lankle:13}[name]
  assert.deepEqual(pts.slice(i*3,i*3+3),q,id+' '+name)
 }
 const sha=createHash('sha256').update(JSON.stringify(pts)).digest('hex')
 assert.equal(data.projectedBody.body2dSha256,sha,id+' 18 joints')
 facts.push({id,sha})
}
console.log('18 independent recipes imported and re-exported, 18 projection digests checked')
console.log(JSON.stringify(facts,null,2))

