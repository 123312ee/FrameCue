"""Run in the unmodified source directory against a local QA instance of the project; no network except that server."""
import hashlib, sys, json, os, base64, subprocess
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

base, folder = sys.argv[1:3]
f=Path(folder)
tool=Path(__file__).with_name('metrics430.ts')
out=f/'measure'
out.mkdir(exist_ok=True)
def sha(b):return hashlib.sha256(b).hexdigest()
program="""import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
const result=await build({stdin:{loader:'ts',contents:readFileSync(process.argv[1],'utf8'),resolveDir:process.cwd()},write:false,bundle:true,minify:true,platform:'browser',format:'iife',target:'es2022',loader:{'.md':'text','.yaml':'text'}})
process.stdout.write(result.outputFiles[0].contents)"""
js=subprocess.check_output(['node','--input-type=module','-e',program,str(tool)])
def save(path,data):path.write_text(json.dumps(data,indent=2,ensure_ascii=False))
with sync_playwright()as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--disable-dev-shm-usage'])
 p=browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=1,service_workers='block')
 failures=[]
 def handler(r):
  if r.request.url.startswith(('blob:','data:')):return r.continue_()
  if urlsplit(r.request.url).netloc!=urlsplit(base).netloc:
   failures.append('external resource blocked');return r.abort()
  if r.request.url.endswith('/app.js'):return r.fulfill(content_type='text/javascript',body=js)
  return r.continue_()
 p.route("**/*",handler)
 p.on('pageerror',lambda e:failures.append(str(e)[:200]))
 try:
  p.goto(base,timeout=60000)
  p.wait_for_function('typeof window.computeGuide==="function"',timeout=40000)
  data=p.evaluate('computeGuide()')
  check={'browser':browser.version,'wasmModelSHA256':sha(Path('dist/vision/pose.task').read_bytes()),'guide':{},'draft':data['draft'],'photo':data['photo']}
  for k in ('guide','source'):
   buf=base64.b64decode(data[k])
   check['guide'][k]=sha(buf)
   assert buf==(f/('A-'+k+'.png')).read_bytes(),(k,'input changed')
  assert data['draft']['positive']==json.loads((f/'results/43011-B.json').read_text())['shot']['positive']
  save(out/'control.json',data['map'])
  print('identical guide, source and B draft',flush=True)
  for file in sorted((f/'results').glob('*.png')):
   record=out/(file.stem+'.json')
   buf=file.read_bytes()
   if record.exists()and not '--refresh' in sys.argv:
    old=json.loads(record.read_text())
    if old.get('output_sha256')==sha(buf)and old.get('points'):continue
   try:
    res=p.evaluate('data=>computePose(data)',base64.b64encode(buf).decode())
    print(file.stem,'within 5%',res['within_5pct'],'of',len(res['points']),'median',res['median_px'],'flip',res['direction_conflict'],flush=True)
   except Exception as err:
    res={'error':str(err).splitlines()[0][:180]}
    print('cannot measure',file.name,res,flush=True)
   save(record,dict(res,output_sha256=sha(buf)))
  check['errors']=failures
  save(out/'check.json',check)
  assert not failures,failures
 finally:browser.close()
