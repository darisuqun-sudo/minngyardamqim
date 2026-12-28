"""Isolated browser verification of appearance, live OS changes and cross-route preferences."""
import functools,http.server,os,threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
from browser_release_headers import ReleaseHeaderHandler
ROOT=Path(__file__).resolve().parents[1]
class Handler(ReleaseHeaderHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  path=urlsplit(self.path).path
  if path=='/prompt/learn':self.path='/assets/prompt/index.html'
  elif path=='/ustaz/learn':self.path='/assets/ustaz/index.html'
  elif path=='/ustaz/projects':self.path='/assets/ustaz/projects.html'
  elif path.startswith('/ustaz/'):self.path='/assets'+path
  super().do_GET()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
def state(page,mode,scheme):
 expect(page.locator('html')).to_have_attribute('data-theme',mode)
 page.wait_for_function('(s)=>getComputedStyle(document.documentElement).colorScheme===s',arg=scheme)
def overflow(page):assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),page.url
def records(page):return page.evaluate("Object.fromEntries(Object.entries(localStorage).filter(([k])=>['ai-ustaz-pilot-v1','intil-prompt-course-v1','ustaz-project-notebook-v1'].includes(k)))")
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
  ctx=browser.new_context(viewport={'width':390,'height':850},color_scheme='light',service_workers='block')
  errors=[];posts=[]
  def route(r):
   if not r.request.url.startswith(origin+'/'):return r.abort()
   path=urlsplit(r.request.url).path
   if not path.startswith('/api/'):return r.continue_()
   if r.request.method!='GET':posts.append(path)
   if path in ['/api/account/vault','/api/account/session']:return r.fulfill(json={'configured':False,'account':None})
   if path=='/api/site-config':return r.fulfill(json={'announcement':''})
   if path=='/api/health':return r.fulfill(json={'status':'ok','hasApiKey':False})
   return r.fulfill(status=503,json={'error':'fixture'})
  ctx.route('**/*',route)
  main=ctx.new_page();main.on('pageerror',lambda e:errors.append(str(e)))
  main.goto(origin+'/#/tools/settings');expect(main.locator('#settings-sync-container')).to_be_visible()
  expect(main.locator('[data-theme-choice=system]').first).to_have_attribute('aria-pressed','true')
  state(main,'system','light')
  main.emulate_media(color_scheme='dark');state(main,'system','dark')
  main.emulate_media(color_scheme='light');state(main,'system','light')
  static=[]
  for path in ('/prompt/learn','/ustaz/learn','/ustaz/projects'):
   page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(origin+path)
   page.wait_for_function("window.IntilAccountVault?.mode()==='guest'")
   if path=='/prompt/learn':expect(page.locator('#resume')).to_be_enabled()
   if path=='/ustaz/learn':expect(page.locator('#learning-roadmap')).to_be_visible()
   picker=page.locator('[data-appearance-select]');expect(picker).to_be_visible();expect(picker).to_have_value('system')
   state(page,'system','light');page.emulate_media(color_scheme='dark');state(page,'system','dark');page.emulate_media(color_scheme='light');state(page,'system','light')
   for size in (320,390,1440):
    page.set_viewport_size({'width':size,'height':850});overflow(page)
   static.append(page)
  prompt,course,projects=static
  saved=records(main)
  # Same shared setting flows both ways without reload; manual mode ignores OS changes.
  prompt.locator('[data-appearance-select]').select_option('midnight')
  for page in [main,*static]:state(page,'midnight','dark')
  for page in static:
   expect(page.locator('[data-appearance-select]')).to_have_value('midnight')
   page.emulate_media(color_scheme='light');state(page,'midnight','dark')
  main.locator('#settings-sync-container [data-theme-choice=light]').click()
  for page in [main,*static]:state(page,'light','light')
  for mode,scheme in [('dark','dark'),('oled','dark'),('sepia','light'),('system','light')]:
   course.locator('[data-appearance-select]').select_option(mode)
   for page in [main,*static]:state(page,mode,scheme)
   for page in static:
    page.set_viewport_size({'width':320,'height':850});overflow(page)
  projects.locator('[data-appearance-select]').select_option('sepia')
  for page in [main,*static]:state(page,'sepia','light')
  prompt.reload();expect(prompt.locator('[data-appearance-select]')).to_have_value('sepia');state(prompt,'sepia','light')
  assert records(main)==saved,(saved,records(main))
  assert not posts,posts;assert not errors,errors
  ctx.close();browser.close()
  print('PASS six appearances, 3 learning routes + workspace, OS changes, cross-tab synchronization, reload, RTL 320/390/1440, private records unchanged',flush=True)
finally:server.shutdown()
