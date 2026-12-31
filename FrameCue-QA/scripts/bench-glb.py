"""Measure fixture only after first upload. Run via qa.py with two arguments (report path, run count)."""
import json,math,os,statistics,subprocess,sys,time,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url,filename,runs=sys.argv[1:4]
ms="performance.now()"
samples=[]
with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
    model=Path(td)/'rig.glb'
    subprocess.run(['node','tools/fitting-fixture.mjs',str(model)],check=True)
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    for i in range(int(runs)):
        p=b.new_page(viewport=dict(width=1440,height=900),device_scale_factor=1)
        p.set_default_timeout(60000)
        p.add_init_script("""(()=>{
           const orig=HTMLCanvasElement.prototype.getContext
           HTMLCanvasElement.prototype.getContext=function(type,...r){
             const v=orig.call(this,type,...r)
             if(type==='webgl2'&&v)window.device=v.getParameter(v.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL)
             return v
           }
        })()""")
        def act(s):
            p.locator('[data-act="'+s+'"]:visible').first.click()
        p.goto(url,wait_until='domcontentloaded')
        p.locator('#image canvas').wait_for()
        act('fitting')
        expect(p.locator('[data-fit-id]')).to_have_count(18)
        if not p.locator('#fitRights').is_visible():p.locator('.fit-upload summary').click()
        p.locator('#fitRights').check()
        p.evaluate("window.begin=performance.now()")
        p.locator('#fitFile').set_input_files(model)
        fixture=p.locator('#image canvas[data-viewer="fixture"]')
        fixture.wait_for()
        ready=p.evaluate('performance.now()-begin')
        renderer=p.evaluate('device')
        assert "SwiftShader"in renderer
        p.wait_for_timeout(650)
        box=p.locator('#paper').bounding_box()
        x=box['x']+box['width']*.3
        y=box['y']+box['height']*.48
        p.mouse.move(x,y)
        p.mouse.down()
        p.evaluate("""()=>{
            window.frames=[]
            window.sizes=[]
            const el=document.getElementById('image')
            window.observer=new MutationObserver(()=> {
              const c=el.querySelector('canvas[data-viewer=fixture]')
              if(c){frames.push(performance.now());sizes.push(c.height)}
            })
            window.observer.observe(el,{childList:true})
            window.t0=performance.now()
        }""")
        for k in range(1,37):
            p.mouse.move(x+box['width']*.4*k/36,y+box['height']*.033*math.sin(k*.2))
        stats=p.evaluate("""async()=>{
            await new Promise(requestAnimationFrame)
            observer.disconnect()
            window.lastFrame=document.querySelector('#image canvas')
            return {updates:frames.length,dragMs:performance.now()-t0,fps:frames.length*1000/(performance.now()-t0),dragHeights:[...new Set(sizes)]}
        }""")
        p.mouse.up()
        p.wait_for_function("document.querySelector('#image canvas[data-viewer=fixture]')&&lastFrame!==document.querySelector('#image canvas')")
        large=fixture.evaluate("el=>el.height")
        assert stats['updates']>0 and min(stats['dragHeights'])<large
        sample=dict(fixtureReadyMs=ready,settledHeight=large,**stats)
        samples.append(sample)
        print(i,sample,flush=True)
        p.close()
    result=dict(browser=b.version,dpr=1,viewport=[1440,900],renderer=renderer,samples=samples)
    result['median']={k:statistics.median(s[k]for s in samples)for k in ('fixtureReadyMs','fps','settledHeight')}
    Path(filename).write_text(json.dumps(result,indent=2))
    b.close()
