import {catalog} from './src/library.ts'
import {compose} from './src/stage.ts'
import {measureResult} from './src/vision.ts'
import {comparePose} from './src/pose-check.ts'
import {guideImages,canvasFor} from './src/shot-guide.ts'
import {localDraft} from './src/generation-draft.ts'
const pack=catalog(),saved=pack.recipeBook[429]
const recipe={...structuredClone(saved.recipe),basedOn:430,builtInBook:true,rich:true}
const f=compose({recipe,orbit:saved.orbit},pack,1024)
const map=f.guide().doc
window.computeGuide=async()=>{
 const render=await guideImages(recipe,pack,1024,f.guide())
 const png=(input)=>{
   const {ctx,c}=canvasFor(480,640)
   ctx.drawImage(input,0,0,480,640)
   return c.toDataURL('image/png').split(',')[1]
 }
 return {map,guide:png(render.pose),source:png(render.composition),draft:localDraft(f,'zh'),photo:f.text('zh').photo}
}
window.computePose=async(data)=>{
 const img=new Image()
 img.src='data:image/png;base64,'+data
 await img.decode()
 const people=await measureResult(img)
 return comparePose(map,people,img.naturalWidth,img.naturalHeight,'studio')
}
