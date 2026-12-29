// Browser fixture on stdout. All image loading and canvas reads are local.
import { build } from 'esbuild'
const fixture = await build({
  bundle: true,
  write: false,
  minify: true,
  platform: 'browser',
  target: 'es2022',
  stdin: {
    resolveDir: process.cwd(),
    contents: `
    import {placeEntries, withPlaces} from './src/places.ts'
    import {catalog} from './src/library.ts'
    import {sceneCard} from './src/shot-guide.ts'
    import {fromPreset} from './src/engine.ts'
    import {selectEntry} from './src/packs.ts'
    const pack=withPlaces(catalog())
    document.body.style="margin:0;background:white;display:grid;grid-template-columns:repeat(10,110px);grid-auto-rows:168px"
    window.decodePlates=async ()=>{
      for (const e of placeEntries){
        const r=selectEntry(fromPreset(0),e)
        const c=await sceneCard(r,pack)
        if(!c || c.width*4 !== c.height*3)throw Error('Invalid ratio '+e.data.code)
        const img=document.createElement('canvas')
        img.height=144;img.width=108
        const g=img.getContext('2d')
        g.drawImage(c,0,0,108,144)
        const rgba=g.getImageData(0,0,108,144).data
        const ink=new Set()
        for(let i=0;i<rgba.length;i+=4){
          if(rgba[i+3]!==255)throw Error('Transparent background '+e.data.code)
          ink.add(rgba[i] * 65536+rgba[i+1]*256+rgba[i+2])
        }
        if(ink.size<100||!img.toDataURL().startsWith('data:image/png'))throw Error('Incomplete canvas '+e.data.code)
        const div=document.createElement('div')
        const cap=document.createElement('span')
        cap.textContent=e.data.code+' '+e.data.name;cap.style='display:block;font:10px/14px sans-serif'
        div.append(img,cap);document.body.append(div)
        c.width=c.height=0
      }
      return placeEntries.length
    }
  `,
  },
})
process.stdout.write(fixture.outputFiles[0].text)
