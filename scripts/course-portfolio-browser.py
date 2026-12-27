"""Actual strict-CSP course route: private, explicit, local portfolio export."""
import functools,http.server,json,os,threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
from browser_release_headers import ReleaseHeaderHandler

ROOT=Path(__file__).resolve().parents[1]
KEY='ai-ustaz-pilot-v1'
SEED={'active':17,'done':[0,1],'best':{'0':75,'1':100},'drafts':{'0':'Selected code: print(42)\nResult: 42','1':'UNSELECTED-PRIVATE-WORK','2':'email: learner@example.invalid','8':'password = synthetic-value'},'project':[True,False,True],'review':[0]}
class Handler(ReleaseHeaderHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  path=urlsplit(self.path).path
  if path=='/ustaz/learn':self.path='/assets/ustaz/index.html'
  elif path.startswith('/ustaz/'):self.path='/assets'+path
  super().do_GET()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox'])
  for width in (1440,320,390):
   ctx=browser.new_context(viewport={'width':width,'height':850},service_workers='block',accept_downloads=True)
   ctx.add_init_script(f"if(!localStorage.getItem({json.dumps(KEY)}))localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(SEED))})")
   external=[];writes=[];errors=[]
   def intercept(route):
    request=route.request
    if request.url.startswith('blob:'):return route.continue_()
    if not request.url.startswith(origin+'/'):external.append(urlsplit(request.url).netloc);return route.abort()
    if request.method!='GET':writes.append(urlsplit(request.url).path);return route.abort()
    if urlsplit(request.url).path in ['/api/account/session','/api/account/vault']:return route.fulfill(json={'configured':False,'account':None})
    if urlsplit(request.url).path.startswith('/api/'):return route.fulfill(status=503,json={'error':'fixture'})
    return route.continue_()
   ctx.route('**/*',intercept)
   page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
   stored=lambda:page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',KEY)
   page.goto(f'{origin}/ustaz/learn#browse-4')
   # A previously inserted but untouched template must not count as practice.
   template=page.locator('#practice').get_attribute('placeholder')
   page.evaluate('([key,template])=>{const x=JSON.parse(localStorage.getItem(key));x.drafts[3]=template;localStorage.setItem(key,JSON.stringify(x))}',[KEY,template])
   page.goto(f'{origin}/ustaz/learn#learner-portfolio');page.reload()
   panel=page.locator('#learner-portfolio')
   expect(panel).to_have_attribute('open','')
   expect(panel.locator('[data-portfolio-lesson]')).to_have_count(32)
   expect(panel.locator('section.portfolio-track .portfolio-actions button')).to_have_count(4)
   expect(panel.locator('#portfolio-practice-1')).to_be_enabled()
   for n in (3,4,9):expect(panel.locator(f'#portfolio-practice-{n}')).to_be_disabled()
   before=stored()
   assert before['active']==17
   assert 'Selected code:' not in panel.inner_text()
   assert 'UNSELECTED-PRIVATE-WORK' not in panel.inner_text()
   expect(panel.locator('#portfolio-build')).to_be_disabled()
   expect(panel.locator('#portfolio-download')).to_be_disabled()
   panel.locator('#portfolio-practice-1').check()
   panel.locator('#portfolio-build').click()
   output=panel.locator('#portfolio-preview')
   expect(output).to_be_visible()
   value=output.input_value()
   assert 'Selected code: print(42)\nResult: 42' in value
   assert '75/100' not in value and '100/100' not in value
   assert 'UNSELECTED-PRIVATE-WORK' not in value and 'example.invalid' not in value and 'synthetic-value' not in value
   expect(panel.locator('#portfolio-download')).to_be_disabled()
   panel.locator('#portfolio-score-1').check();expect(output).to_be_hidden()
   panel.locator('#portfolio-project').check();panel.locator('#portfolio-build').click()
   value=output.input_value()
   assert '75/100' in value and '100/100' not in value and '2 / 3' in value
   assert 'مۇستەقىل' in value
   panel.locator('#portfolio-confirm').check()
   assert output.evaluate("el=>getComputedStyle(el).fontFamily.includes('UKIJ Ekran Web')")
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   if width==390 and os.getenv('PORTFOLIO_SCREENSHOT'):page.screenshot(path=os.environ['PORTFOLIO_SCREENSHOT'])
   with page.expect_download() as event:panel.locator('#portfolio-download').click()
   download=event.value
   assert download.suggested_filename=='intil-learning-portfolio.txt'
   assert Path(download.path()).read_text(encoding='utf8')==value
   assert stored()==before
   # A live edit clears the preview, selection and confirmation, rather than
   # letting an old snapshot download with new course data.
   panel.locator('[data-portfolio-lesson="1"] button').click()
   panel.locator('#portfolio-practice-1').check()
   panel.locator('#portfolio-build').click()
   panel.locator('#portfolio-confirm').check()
   expect(panel.locator('#portfolio-download')).to_be_enabled()
   page.locator('#practice').fill('new fixture evidence')
   expect(panel.locator('#portfolio-preview')).to_be_hidden()
   expect(panel.locator('#portfolio-download')).to_be_disabled()
   expect(panel.locator('#portfolio-practice-1')).not_to_be_checked()
   page.locator('#practice').fill(SEED['drafts']['0'])
   # A deliberate edit can normalize the existing state, but must never alter
   # the stored bookmark/score/completion or unrelated work.
   assert stored()['active']==before['active']
   assert stored()['best']==before['best'] and stored()['done']==before['done']
   before=stored()
   panel.locator('summary').first.click();expect(panel.locator('#portfolio-preview')).to_have_count(0)
   panel.locator('summary').first.click();expect(panel.locator('#portfolio-practice-1')).not_to_be_checked()
   for n,heading in [(16,'capstone-title'),(24,'document-lab-title'),(28,'engineering-lab-heading'),(32,'research-lab-heading')]:
    panel.locator('section.portfolio-track .portfolio-actions button').nth([16,24,28,32].index(n)).click()
    expect(page.locator('#'+heading)).to_be_focused();assert stored()==before
   assert not external and not writes and not errors,(external,writes,errors)
   ctx.close()
   print(f'PASS portfolio {width}px: 32 lessons, untouched template excluded, 4 projects, private text filtered, explicit score/checklist and exact download; no network writes',flush=True)
  # Signed-in vault reads only the current account, not guest or another account.
  ctx=browser.new_context(viewport={'width':390,'height':850},service_workers='block')
  ctx.add_init_script(f"if(!localStorage.getItem({json.dumps(KEY)}))localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(SEED))})")
  auth={'scope':'1','signed':True};writes=[];external=[]
  def account_route(route):
   request=route.request
   if not request.url.startswith(origin+'/'):external.append(urlsplit(request.url).netloc);return route.abort()
   if request.method!='GET':writes.append(request.method);return route.abort()
   path=urlsplit(request.url).path
   account={'username':'fixture'} if auth['signed'] else None
   if path=='/api/account/vault':return route.fulfill(json={'configured':True,'account':account,**({'vault':{'scope':auth['scope']*64,'key':'a'*64}} if account else {})})
   if path=='/api/account/session':return route.fulfill(json={'configured':True,'account':account})
   if path.startswith('/api/'):return route.fulfill(status=503,json={'error':'fixture'})
   return route.continue_()
  ctx.route('**/*',account_route)
  page=ctx.new_page();page.goto(origin+'/ustaz/learn#browse-1')
  page.wait_for_function("window.IntilAccountVault?.mode()==='account'")
  page.locator('#practice').fill('ACCOUNT-ONE-PRIVATE-EVIDENCE')
  assert page.evaluate("window.IntilAccountVault.storage.getItem('ai-ustaz-pilot-v1').includes('ACCOUNT-ONE-PRIVATE-EVIDENCE')")
  assert page.evaluate("localStorage.getItem('ai-ustaz-pilot-v1').includes('Selected code:')")
  page.evaluate("window.IntilAccountVault.flush()")
  page.locator('#learner-portfolio > summary').click()
  page.locator('#portfolio-practice-1').check()
  page.locator('#portfolio-build').click();assert 'ACCOUNT-ONE-PRIVATE-EVIDENCE' in page.locator('#portfolio-preview').input_value()
  assert 'Selected code:' not in page.locator('#portfolio-preview').input_value()
  assert page.evaluate("Object.values(localStorage).every(v=>!v.includes('ACCOUNT-ONE-PRIVATE-EVIDENCE'))")
  auth['scope']='2'
  page.reload()
  panel=page.locator('#learner-portfolio');expect(panel).to_be_visible();panel.locator('summary').first.click()
  # With no account-two evidence, all score and practice options remain unavailable.
  expect(panel.locator('#portfolio-practice-1')).to_be_disabled()
  expect(panel.locator('#portfolio-score-1')).to_be_disabled()
  expect(panel.locator('#portfolio-build')).to_be_disabled()
  assert 'ACCOUNT-ONE-PRIVATE-EVIDENCE' not in page.locator('body').inner_text()
  auth['scope']='1';page.reload();page.wait_for_function("window.IntilAccountVault?.mode()==='account'")
  panel.locator('summary').first.click();expect(panel.locator('#portfolio-practice-1')).to_be_enabled()
  expect(panel.locator('#portfolio-practice-1')).not_to_be_checked()
  expect(panel.locator('#portfolio-preview')).to_be_hidden()
  assert not writes and not external,(writes,external)
  ctx.close();print('PASS account vault portfolio isolation: guest separate, encrypted evidence persists by scope, different account empty, no preview or selection persisted',flush=True)
  browser.close()
finally:server.shutdown()
