"""Synthetic offline-first prompt course: complete all 24 interactive lessons, then test separate guest/A/B vaults, no actual provider."""
import functools,http.server,json,os,re,threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
from browser_release_headers import ReleaseHeaderHandler
ROOT=Path(__file__).resolve().parents[1]
KEY='intil-prompt-course-v1'
OLD='ai-ustaz-pilot-v1'
SEED='{"active":17,"done":[0,1],"best":{"0":75},"drafts":{"0":"OLD-COURSE-PRIVATE"}}'
answers=['10','20','10','20','01','12','20','01','12','10','01','12','10','01','12','01','20','01','10','01','12','01','12','12']
class Handler(ReleaseHeaderHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  path=urlsplit(self.path).path
  if path=='/prompt/learn':self.path='/assets/prompt/index.html'
  elif path=='/prompt/sw.js':self.path='/assets/prompt/sw.js'
  elif path=='/ustaz/learn':self.path='/assets/ustaz/index.html'
  elif path.startswith('/ustaz/'):self.path='/assets'+path
  super().do_GET()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
  ctx=browser.new_context(viewport={'width':390,'height':850},accept_downloads=True)
  mode={'account':None,'offline':False};unexpected=[];errors=[]
  def route(r):
   u=r.request.url
   if u.startswith('blob:'):return r.continue_()
   if not u.startswith(origin+'/'):unexpected.append(u);return r.abort()
   path=urlsplit(u).path
   if path=='/api/account/vault':
    if mode['offline']:return r.abort()
    a=mode['account']
    return r.fulfill(json={'configured':True,'account':{'username':a} if a else None,**({'vault':{'scope':('a' if a=='A' else 'b')*64,'key':('c' if a=='A' else 'd')*64}} if a else {})},headers={'Cache-Control':'no-store'})
   if path.startswith('/api/'):unexpected.append(path);return r.abort()
   return r.continue_()
  ctx.route('**/*',route)
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(origin+'/prompt/learn');expect(page.locator('#resume')).to_be_enabled()
  page.evaluate('(s)=>localStorage.setItem("ai-ustaz-pilot-v1",s)',SEED)
  expect(page.locator('#levels a')).to_have_count(24)
  for width,theme in [(320,'light'),(390,'dark'),(1440,'midnight'),(390,'oled'),(320,'sepia')]:
   page.set_viewport_size({'width':width,'height':850});page.locator('#theme').select_option(theme)
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
   assert page.locator('html').get_attribute('dir')=='rtl'
  page.locator('#resume').click();expect(page.locator('#lesson-label')).to_contain_text('1 / 24')
  page.locator('#grade').click();expect(page.locator('#notice')).to_contain_text('ئىككى')
  for i,key in enumerate(answers,1):
   expect(page.locator('#lesson-label')).to_contain_text(f'{i} / 24')
   page.locator('#draft').fill(f'Synthetic evidence lesson {i}')
   if i==24:
    page.locator('#evaluate').click();expect(page.locator('#capstone-score')).to_contain_text('6')
    for v,values in [('V1',['older','recent','recent','older','unknown','recent']),('V2',['recent','recent','unknown','older','conflict','blocked'])]:
     for j,item in enumerate(values):page.locator(f'#fixtures select[data-version={v}]').nth(j).select_option(item)
    page.locator('#evaluate').click();expect(page.locator('#capstone-score')).to_have_text('V1: 2/6 · V2: 6/6');expect(page.locator('#capstone-results')).to_contain_text('T1, T3, T5, T6')
    page.locator('#append-evidence').click();assert 'V2: 6/6' in page.locator('#draft').input_value()

   page.locator('#checks input').nth(0).check();page.locator('#checks input').nth(1).check()
   page.locator('#save').click();expect(page.locator('#notice')).to_have_text('مەشىق ساقلاندى.')
   if i==1:
    for q in range(2):page.locator(f'input[name=q{q}][value="{(int(key[q])+1)%3}"]').check()
    page.locator('#grade').click();expect(page.locator('#quiz-status')).to_contain_text('0 / 100')
    expect(page.locator('#complete')).to_be_disabled();page.locator('#retry').click()
   for q in range(2):page.locator(f'input[name=q{q}][value="{key[q]}"]').check()
   page.locator('#grade').click();expect(page.locator('#quiz-status')).to_contain_text('100 / 100')
   page.locator('#complete').click();expect(page.locator('#done')).to_have_text(f'{i}/24')
   if i<24:page.locator('#next').click()
  assert page.evaluate('(k)=>localStorage.getItem(k)',OLD)==SEED
  page.locator('#export-list input[value="24"]').check();page.locator('#preview').click()
  data=json.loads(page.locator('#preview-text').input_value());assert len(data['records'])==1 and data['records'][0]['lesson']==24 and 'bestQuiz' not in data['records'][0]
  page.locator('#export-consent').check()
  with page.expect_download() as dl:page.locator('#download').click()
  assert json.loads(Path(dl.value.path()).read_text())==data
  page.reload();expect(page.locator('#done')).to_have_text('24/24');expect(page.locator('#draft')).to_have_value(re.compile(r'Synthetic evidence lesson 24[\s\S]*V2: 6/6'))
  guest=page.evaluate('(k)=>localStorage.getItem(k)',KEY)
  page.wait_for_function('navigator.serviceWorker.controller !== null',timeout=20000)
  mode['offline']=True;ctx.set_offline(True);page.reload();expect(page.locator('#done')).to_have_text('24/24');ctx.set_offline(False);mode['offline']=False
  for a in ['A','B','A']:
   mode['account']=a;page.reload();expect(page.locator('#storage-note')).to_contain_text('شىفىرلىنىدۇ')
   # Switch identity by reloading before any hash navigation, so guest resume is not itself deliberately changed.
   expect(page.locator('#lesson')).to_be_visible();page.locator('#lesson-select').select_option('1');expect(page.locator('#lesson-label')).to_contain_text('1 / 24')
   if a=='A' and page.locator('#draft').input_value()=='A synthetic private course record':break
   expect(page.locator('#draft')).to_have_value('')
   page.locator('#draft').fill(a+' synthetic private course record');page.locator('#save').click();expect(page.locator('#notice')).to_have_text('مەشىق ساقلاندى.')
   guest_now=page.evaluate('(k)=>localStorage.getItem(k)',KEY)
   assert guest_now==guest, {'guest_before_resume':json.loads(guest)['resume'],'guest_after_resume':json.loads(guest_now)['resume']}
   raw=page.evaluate('(k)=>Object.entries(localStorage).filter(([n,v])=>n.startsWith("intil-vault-v1:")&&n.endsWith(k)).map(([n,v])=>v)',KEY)
   assert raw and all('synthetic private course record' not in v for v in raw)
  assert page.locator('#draft').input_value()=='A synthetic private course record'
  mode['offline']=True;ctx.set_offline(True);page.reload();expect(page.locator('#storage-note')).to_contain_text('قۇلۇپلانغان');expect(page.locator('#draft')).to_be_disabled();assert page.locator('#draft').input_value()==''
  assert not errors,errors
  assert not unexpected,unexpected
  print('PASS 24 interactive lessons and retry, 5 theme/320–1440 RTL layouts, explicit selected evidence download, old-course preservation, guest offline, encrypted A/B isolation and offline identity lock',flush=True)
  browser.close()
finally:server.shutdown()
