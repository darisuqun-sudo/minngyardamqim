from playwright.sync_api import sync_playwright,expect
import threading,os,json
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from browser_release_headers import ReleaseHeaderHandler
class Quiet(ReleaseHeaderHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path('dist').resolve())))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin='http://127.0.0.1:'+str(server.server_port)
long='ئۇيغۇرچەمەزمۇن'*80
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
 for width,lang in [(320,'ug'),(390,'ug'),(1440,'en')]:
  c=b.new_context(viewport={'width':width,'height':900},service_workers='block')
  c.add_init_script("localStorage.setItem('app_lang',"+json.dumps(lang)+");")
  def route(r):
   u=r.request.url
   if not u.startswith(origin+'/'): return r.abort()
   if not '/api/' in u:return r.continue_()
   if '/api/account/vault' in u:return r.fulfill(json={'configured':False,'account':None})
   if '/api/site-config' in u:return r.fulfill(json={'announcement':''})
   if '/api/contract/generate' in u:return r.fulfill(json={'title':long[:150],'documentMarkdown':long,'summary':long[:160],'legalTips':['Review']})
   if '/api/run-prompt-template' in u:return r.fulfill(json={'result':long})
   if '/api/process-voice-memo' in u:return r.fulfill(json={'title':long[:120],'transcript':'Fixture','summary':long,'actionItems':[long[:300]],'tags':['test'],'category':'learning'})
   return r.fulfill(status=503,json={'error':'fixture'})
  c.route('**/*',route)
  page=c.new_page(); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
  def go(name): page.goto(origin+'/#/tools/'+name);expect(page.locator('main')).to_be_visible()
  def overflow(name):
   page.wait_for_timeout(100)
   widths=page.evaluate('[document.documentElement.scrollWidth,innerWidth]')
   if widths[0]>widths[1]+2:
    print(page.evaluate("""()=>Array.from(document.querySelectorAll('main *')).map(e=>({tag:e.tagName,x:e.getBoundingClientRect().x,w:e.getBoundingClientRect().width,scroll:e.scrollWidth,cl:e.className?.baseVal||e.className,ow:getComputedStyle(e).overflowWrap,txt:e.textContent.slice(0,30)})).filter(e=>e.w>innerWidth||e.x < -3||e.x+e.w>innerWidth+3||e.scroll>innerWidth+50).sort((a,b)=>b.scroll-a.scroll).slice(0,15)"""))
   assert widths[0]<=widths[1]+2,(width,name,widths)
  go('contractBuilder'); page.get_by_role('button',name='پۈتۈكنى تۈزۈش (AI Contract Builder)' if lang=='ug' else 'Generate Official Document').click();expect(page.get_by_text(long,exact=True)).to_be_visible();overflow('contract')
  go('promptlab');page.locator('main textarea').fill('code');page.get_by_role('button',name='ئىجرا قىلىش (Run)' if lang=='ug' else 'Run',exact=True).click();expect(page.get_by_text(long,exact=True)).to_be_visible();overflow('prompt')
  page.get_by_role('button',name='يېڭى قېلىپ قۇرۇش' if lang=='ug' else 'Create Template').click();expect(page.get_by_role('dialog')).to_be_visible();overflow('prompt modal')
  go('voicememos'); page.get_by_role('textbox',name='تېز خاتىرە' if lang=='ug' else 'Quick note').fill('Audit note');page.get_by_role('button',name='AI تەھلىلى' if lang=='ug' else 'Process with AI',exact=True).click();expect(page.get_by_text(long,exact=True).last).to_be_visible();overflow('voice');assert not errors,errors
  print('PASS populated #8–10 and modal',width,lang,flush=True)
  c.close()
 b.close()
server.shutdown()
