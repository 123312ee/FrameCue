import { build } from 'esbuild'

const bundle = await build({
  bundle: true,
  write: false,
  minify: true,
  platform: 'browser',
  target: 'es2022',
  stdin: {
    resolveDir: process.cwd(),
    contents: `
    import {photoRecipes,photoSvg} from './src/photo-album.ts'
    document.body.style='margin:0;background:#fff;display:grid;grid-template-columns:repeat(10,122px);grid-auto-rows:110px'
    window.checkAlbum=async()=>{
      const cache=new Set()
      for(const card of photoRecipes){
        const svg=photoSvg(card.id)
        const root=new DOMParser().parseFromString(svg,'image/svg+xml')
        if(root.querySelector('parsererror'))throw Error('XML error '+card.id)
        const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}))
        try{
          const image=new Image()
          image.src=url
          await image.decode()
          if(image.naturalWidth!==480||image.naturalHeight!==360)throw Error('Wrong dimensions '+card.id)
          const canvas=document.createElement('canvas')
          canvas.width=120;canvas.height=90
          const ctx=canvas.getContext('2d')
          ctx.drawImage(image,0,0,120,90)
          const pixels=ctx.getImageData(0,0,120,90).data
          const colors=new Set()
          for(let n=0;n<pixels.length;n+=4){
            if(pixels[n+3]!==255)throw Error('Transparent thumbnail '+card.id)
            colors.add(pixels[n]*65536+pixels[n+1]*256+pixels[n+2])
          }
          if(colors.size<70)throw Error('Sparse thumbnail '+card.id)
          const png=canvas.toDataURL()
          if(cache.has(png))throw Error('Duplicate thumbnail '+card.id)
          cache.add(png)
          const wrap=document.createElement('div')
          const caption=document.createElement('span')
          caption.style='display:block;font:11px/16px sans-serif'
          caption.textContent=card.id+' '+card.name
          wrap.append(canvas,caption)
          document.body.append(wrap)
        }finally{URL.revokeObjectURL(url)}
      }
      return cache.size
    }
  `,
  },
})
process.stdout.write(bundle.outputFiles[0].text)
