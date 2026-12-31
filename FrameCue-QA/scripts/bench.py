"""Linux headless benchmark of real, completed repaints. No model, web requests only to the supplied static site."""
import sys, time, platform, statistics, json, math,os
from pathlib import Path
from playwright.sync_api import sync_playwright
url,filename = sys.argv[1:3]
runs = int(sys.argv[3]) if len(sys.argv)>3 else 3
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--disable-dev-shm-usage'])
    samples=[]
    result=dict(system=platform.platform(),browser=b.version,viewport=[1440,900],dpr=1,samples=samples,renderer='CPU procedural canvas')
    for i in range(runs):
        p=b.new_page(viewport=dict(width=1440,height=900),device_scale_factor=1)
        p.set_default_timeout(60000)
        p.add_init_script("""new MutationObserver(function(records,ob){
          if(document.querySelector('#image canvas')&&document.querySelector('[data-act="mode:model"]')&&document.querySelector('#promptBody')?.innerText.length){
             window.firstReady=performance.now();ob.disconnect()
          }
        }).observe(document,{childList:true,subtree:true})""")
        p.goto(url,wait_until='domcontentloaded')
        p.wait_for_function('!!window.firstReady')
        first=p.evaluate('window.firstReady')
        p.wait_for_timeout(450)
        p.locator('[data-act="mode:model"]').click()
        p.locator('#image canvas[aria-label*="3D"]').wait_for()
        p.locator('#tabs [data-act="zone:outfit"]').click()
        p.locator('[data-act="sub:piece"]').click()
        p.wait_for_timeout(200)
        ts=p.evaluate("""async()=>{
            const t=performance.now(),times=[], ids=[]
            for(let i=0;i<10;i++) {
              const prior=document.querySelector('#image canvas')
              const button=document.querySelector('#grid [data-act="pick:'+i+'"]')
              const when=performance.now()
              button.click()
              while(document.querySelector('#image canvas')===prior)await new Promise(requestAnimationFrame)
              await new Promise(requestAnimationFrame)
              const id=JSON.parse(localStorage.getItem('framecue.core.v1.draft')).items[0].recipe.closet.pieces.top.id
              ids.push(id)
              times.push(performance.now()-when)
            }
            return {elapsed:performance.now()-t, ids, times}
        }""")
        assert len(set(ts['ids']))==10,ts
        p.locator('[data-act="sample:0"]').click()
        p.locator('[data-act="mode:model"]').click()
        p.locator('#image canvas[aria-label*="3D"]').wait_for()
        p.wait_for_timeout(350)
        box=p.locator('#paper').bounding_box()
        x=box['x']+box['width']*.3
        y=box['y']+box['height']*.48
        p.mouse.move(x,y)
        p.mouse.down()
        p.evaluate("""()=>{
            window.frames=[]
            const el=document.getElementById('image')
            window.observer=new MutationObserver(()=> {
              if(el.querySelector('canvas')) frames.push(performance.now())
            })
            window.observer.observe(el,{childList:true})
            window.t0=performance.now()
        }""")
        for k in range(1,37):
            p.mouse.move(x+box['width']*.4*k/36,y+box['height']*.033*math.sin(k*.2))
        stats=p.evaluate("""async()=>{
            await new Promise(requestAnimationFrame)
            observer.disconnect()
            return {updates:frames.length,dragMs:performance.now()-t0,fps:frames.length*1000/(performance.now()-t0)}
        }""")
        p.mouse.up()
        assert stats['updates']>0
        sample=dict(first=first,changes=ts,**stats)
        print(i,round(first),round(ts['elapsed']),stats,flush=True)
        samples.append(sample)
        p.wait_for_timeout(450)
        p.close()
    result['median']=dict(readyMs=statistics.median(s['first'] for s in samples),
         tenTopMs=statistics.median(s['changes']['elapsed'] for s in samples),fps=statistics.median(s['fps'] for s in samples))
    Path(filename).write_text(json.dumps(result,indent=2))
    b.close()
