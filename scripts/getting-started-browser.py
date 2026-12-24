"""Phase 5: exercise the optional start guide with synthetic guest data; no live AI."""
import functools,http.server,json,os,threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
from browser_release_headers import ReleaseHeaderHandler
ROOT=Path(__file__).resolve().parents[1]
class Handler(ReleaseHeaderHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  path=self.path.split('?')[0]
  if path=='/ustaz/learn':self.path='/assets/ustaz/index.html'
  elif path=='/ustaz/progress-transfer.js':self.path='/assets/ustaz/progress-transfer.js'
  super().do_GET()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
key='ai-ustaz-pilot-v1';pref='intil:getting-started:display:v1'
progress={'active':17,'done':[0,1,16],'best':{'0':95,'1':100},'drafts':{'17':'my previous practice'}}
session=[{'id':'fixture','title':'Prior chat','createdAt':'2026-12-23T00:00:00Z','updatedAt':'2026-12-23T00:00:00Z','messages':[{'id':'m1','role':'user','content':'Prior synthetic message','timestamp':'12:00'}]}]
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
  for lang,theme,width,returning in [('ug','sepia',320,False),('ug','midnight',1440,True),('en','light',390,False),('tr','dark',768,True),('ar','oled',390,False)]:
   context=browser.new_context(viewport={'width':width,'height':900},service_workers='block')
   seed={'app_lang':lang,'app_theme_mode':theme}
   if returning:seed.update({key:json.dumps(progress),'app_chat_sessions':json.dumps(session),'app_active_session_id':'fixture'})
   context.add_init_script("if(window===window.top){for(const [k,v] of Object.entries("+json.dumps(seed)+"))if(!localStorage.getItem(k))localStorage.setItem(k,v)}")
   writes=[];external=[];errors=[]
   def route(r):
    if not r.request.url.startswith(origin+'/'):external.append(r.request.url);return r.abort()
    path=urlsplit(r.request.url).path
    if r.request.method!='GET':writes.append(path);return r.abort()
    if not path.startswith('/api/'):return r.continue_()
    if path in ['/api/account/session','/api/account/vault']:return r.fulfill(json={'configured':False,'account':None})
    if path=='/api/site-config':return r.fulfill(json={'announcement':'','modules':{'codingStudio':False}})
    if path=='/api/health':return r.fulfill(json={'status':'ok','hasApiKey':False})
    return r.fulfill(status=503,json={'error':'fixture'})
   context.route('**/*',route);page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(origin+'/#/home')
   toggle=page.locator('.studio-welcome-toggle');panel=page.locator('#studio-welcome-content')
   expect(toggle).to_have_attribute('aria-expanded','false' if returning else 'true')
   assert page.locator('html').get_attribute('dir')==('rtl' if lang in ('ug','ar') else 'ltr')
   assert page.evaluate('localStorage.getItem('+json.dumps(pref)+')') is None
   if returning:
    expect(panel).to_be_hidden();toggle.focus();page.keyboard.press('Enter');expect(panel).to_be_visible()
   expect(panel.locator('article')).to_have_count(3)
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(lang,width)
   assert panel.locator('[data-start-path]').evaluate_all('(xs)=>xs.every(x=>x.getBoundingClientRect().height>=44-0.5)')
   expect(panel.locator('a[href="/privacy.html"]')).to_be_visible()
   if os.getenv('GUIDE_SCREENSHOTS') and lang=='ug':
    page.locator('.studio-welcome').screenshot(path=f'/tmp/intil-guide-{width}.png')
   toggle.focus();page.keyboard.press('Space');expect(toggle).to_have_attribute('aria-expanded','false');expect(toggle).to_be_focused();expect(panel).to_be_hidden()
   page.reload();expect(toggle).to_have_attribute('aria-expanded','false')
   toggle.click();expect(panel).to_be_visible()
   initial=page.evaluate('(k)=>localStorage.getItem(k)',key)
   panel.locator('[data-start-path=chat]').click();expect(page).to_have_url(origin+'/#/workspace');expect(page.locator('.chat-form')).to_be_visible()
   if returning:expect(page.get_by_text('Prior synthetic message',exact=True)).to_be_visible()
   page.goto(origin+'/#/home');expect(panel).to_be_visible()
   panel.locator('[data-start-path=tools]').click();expect(page).to_have_url(origin+'/#/tools')
   expect(page.locator('[data-tool-card]')).to_have_count(22)
   page.locator('[data-tool-card="productivity"]').click()
   expect(page.locator('#task-title')).to_be_visible()
   page.locator('#task-title').fill('First fixture task');page.locator('#task-minutes').fill('25');page.locator('form').first.locator('button[type=submit]').click()
   expect(page.locator('[data-task-id]').filter(has_text='First fixture task')).to_be_visible()
   page.goto(origin+'/#/home');expect(panel).to_be_visible()
   assert page.evaluate('(k)=>localStorage.getItem(k)',key)==initial
   assert page.evaluate('JSON.parse(localStorage.getItem("app_tasks")).some(x=>x.title==="First fixture task")')
   link=panel.locator('[data-start-path=learn]')
   expect(link).to_have_attribute('href','/ustaz/learn#lesson-18' if returning else '/ustaz/learn#lesson-1')
   link.click();expect(page).to_have_url(origin+('/ustaz/learn#lesson-18' if returning else '/ustaz/learn#lesson-1'))
   expect(page.locator('#lesson h2')).to_be_visible()
   if returning:expect(page.locator('#practice')).to_have_value('my previous practice')
   else:
    page.locator('#practice').fill('My first fixture exercise')
    page.wait_for_function("()=>(JSON.parse(localStorage.getItem('ai-ustaz-pilot-v1')).drafts[0]==='My first fixture exercise')")
   assert not writes,writes
   assert not external,external
   assert not errors,errors
   context.close()
   print(f'PASS start guide {lang}/{width}/{theme}: optional keyboard toggle, reload, local task, chat without send, exact learning path, privacy and progress',flush=True)
  browser.close()
finally:server.shutdown()
