import {catalog} from './src/library.ts'
import {templateShot,templateById} from './src/templates.ts'
import {localDraft} from './src/generation-draft.ts'
import {localTags} from './src/direction.ts'
import {currentCloset,changeColor,changeCloset,slotEdit} from './src/closet.ts'
import {change} from './src/engine.ts'
import {compose,startLens,savedCamera} from './src/stage.ts'
import {mirrorEdits} from './src/rig-edits.ts'
const pack=catalog(), ex=pack.examples.find(ex=>ex.publicInput===430)
const shots={}
function inspect(title,shot){
 const f=compose(shot,pack,560)
 shots[title]={}
 for(const lang of ['zh','en','sd']){
   let d=f.text(lang)
   shots[title][lang]={outfit:d.look.wardrobe,motion:d.motion,professional:d.positive,photo:d.photo??null,local:localDraft(f,lang).positive,...(lang==='sd'?{tags:localTags(d)}:{})}
 }
}
for(const [id,recipe] of [['#430',ex.recipe],...['N0008','N0009'].map(k=>[k,templateShot(templateById(k)).recipe])]){
 inspect(id,{recipe})
 const slot=id==='#430'?'dress':'bottom'
 const recolor=changeColor(recipe,slot,'#ff0000')
 inspect(id+' red',{recipe:recolor})
 inspect(id+' close',{recipe:change(recolor,{frame:3})})
 const c=currentCloset(recolor)
 inspect(id+' linen',{recipe:changeCloset(recolor,slotEdit(c,slot,{...c.pieces[slot],fabric:'linen'},true))})
 inspect(id+' mirror',{recipe:{...recipe,rig:mirrorEdits(recipe.rig)}})
 const initial=startLens(compose({recipe},pack,560))
 for(const yaw of [0,82,180]) inspect(id+' '+yaw,{recipe,orbit:savedCamera(recipe,{...initial,yaw})})
}
console.log(JSON.stringify(shots,null,2))
