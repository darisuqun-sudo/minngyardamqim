"""Fresh, signed-in and populated account entry: never block on migration.
Synthetic accounts and local HTTP only; all provider routes mocked."""
import functools,http.server,threading,os,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_release_headers import ReleaseHeaderHandler
ROOT=Path(__file__).resolve().parents[1]
class H(ReleaseHeaderHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
task={'id':'fixture','title':'GUEST-OWNED-FIXTURE','completed':False,'category':'planning','priority':'medium','createdAt':'2026-12-26T00:00:00Z','subtasks':[]}
labels={'ug':('ئۆز يەرلىك خاتىرىلىرىمنى كۆچۈرۈش','شىفىرلىق زاپاسنى ئەسلىگە كەلتۈرۈش'),'en':('Copy my local records','Restore encrypted backup'),'tr':('Yerel kayıtlarımı kopyala','Şifreli yedeği geri yükle'),'ar':('نسخ سجلاتي المحلية','استعادة النسخة الاحتياطية المشفرة')}
def setup(b,lang,width,scope='1',signed=True):
 c=b.new_context(viewport={'width':width,'height':850},service_workers='block')
 c.add_init_script("if(!sessionStorage.getItem('initialized')){localStorage.setItem('app_lang',"+json.dumps(lang)+");localStorage.setItem('app_tasks',"+json.dumps(json.dumps([task]))+");localStorage.setItem('ming_github_token','synthetic-old-credential');sessionStorage.setItem('initialized','1')}")
 state={'signed':signed}
 def route(r):
  if not r.request.url.startswith(origin+'/'):return r.abort()
  path=r.request.url.split('?')[0].removeprefix(origin)
  account={'username':'fixture'} if state['signed'] else None
  if path=='/api/account/vault':return r.fulfill(json={'configured':True,'account':account,**({'vault':{'scope':scope*64,'key':'a'*64}} if account else {})})
  if path=='/api/account/session':return r.fulfill(json={'configured':True,'account':account})
  if path=='/api/account/login':
   assert r.request.method=='POST';state['signed']=True
   return r.fulfill(json={'configured':True,'account':{'username':'fixture'}})
  if path.startswith('/api/'):return r.fulfill(status=503,json={'error':'offline fixture'})
  return r.continue_()
 c.route('**/*',route);return c
def go(c,route='/#/home'):
 p=c.new_page();p.goto(origin+route,wait_until='domcontentloaded');expect(p.locator('#visitor-account-button')).to_be_visible(timeout=15000);return p
def no_popup(p):
 assert p.get_by_text('Encrypted account workspace',exact=False).count()==0
 assert p.get_by_text('Keep separate',exact=False).count()==0
 assert p.evaluate("window.IntilAccountVault.mode()==='account'")
 assert p.evaluate("window.IntilAccountVault.canTransfer()")
 assert p.evaluate("window.IntilAccountVault.storage.getItem('app_tasks')===null")
 assert p.evaluate("localStorage.getItem('app_tasks').includes('GUEST-OWNED-FIXTURE')")
 assert p.evaluate("localStorage.getItem('ming_github_token')===null")
def open_account(p):
 p.locator('#visitor-account-button').click()
 expect(p.locator('#visitor-account-dialog')).to_be_visible()
 expect(p.locator('#visitor-restore-encrypted-backup')).to_be_visible(timeout=15000)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or pw.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
  archive=None
  for lang,width in [('ug',390),('en',1440),('tr',390),('ar',320)]:
   c=setup(b,lang,width);p=go(c);no_popup(p);open_account(p)
   expect(p.locator('#visitor-copy-local-records')).to_have_text(labels[lang][0])
   expect(p.locator('#visitor-restore-encrypted-backup')).to_have_text(labels[lang][1])
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   if lang=='en':
    p.once('dialog',lambda d:d.dismiss());p.locator('#visitor-copy-local-records').click();assert p.evaluate('window.IntilAccountVault.canTransfer()')
    p.once('dialog',lambda d:d.accept())
    with p.expect_navigation(wait_until='domcontentloaded'):p.locator('#visitor-copy-local-records').click()
    expect(p.locator('#visitor-account-button')).to_be_visible(timeout=15000)
    p.wait_for_function("window.IntilAccountVault.storage.getItem('app_tasks')?.includes('GUEST-OWNED-FIXTURE')")
    assert not p.evaluate('window.IntilAccountVault.canTransfer()')
    assert p.evaluate("!JSON.stringify([...Object.entries(localStorage)].filter(([k])=>k.startsWith('intil-vault-v1:'))).includes('GUEST-OWNED-FIXTURE')")
    assert p.evaluate("window.IntilAccountVault.storage.getItem('ming_github_token')===null && localStorage.getItem('app_tasks').includes('GUEST-OWNED-FIXTURE')")
    archive=p.evaluate('window.IntilAccountVault.exportEncrypted()');assert archive
    p.locator('#visitor-account-button').click();expect(p.locator('#visitor-account-dialog')).to_be_visible()
    assert p.locator('#visitor-restore-encrypted-backup').count()==0
   c.close();print('PASS non-blocking account entry, optional localized transfers, guest isolation',lang,width,flush=True)
  # Wrong account archive is rejected, while same account can restore explicitly.
  for scope in ['2','1']:
   c=setup(b,'en',390,scope);p=go(c);no_popup(p);open_account(p)
   with p.expect_file_chooser() as fc:p.locator('#visitor-restore-encrypted-backup').click()
   p.once('dialog',lambda d:d.accept())
   if scope=='1':
    with p.expect_navigation(wait_until='domcontentloaded'):fc.value.set_files({'name':'fixture.json','mimeType':'application/json','buffer':archive.encode()})
    expect(p.locator('#visitor-account-button')).to_be_visible(timeout=15000)
    p.wait_for_function("window.IntilAccountVault.storage.getItem('app_tasks')?.includes('GUEST-OWNED-FIXTURE')")
   else:
    fc.value.set_files({'name':'fixture.json','mimeType':'application/json','buffer':archive.encode()})
    expect(p.get_by_text('Transfer rejected.',exact=False)).to_be_visible(timeout=15000)
    assert p.evaluate("window.IntilAccountVault.storage.getItem('app_tasks')===null")
   c.close()
  print('PASS explicit encrypted restore same account and wrong-account rejection; no automatic copy',flush=True)
  # Exercise an actual mocked login transition, not just a pre-authenticated page.
  c=setup(b,'en',390,signed=False);p=go(c)
  p.locator('#visitor-account-button').click()
  expect(p.locator('#visitor-username')).to_be_visible(timeout=15000)
  p.locator('#visitor-username').fill('fixture@example.invalid')
  p.locator('#visitor-password').fill('synthetic-password-1')
  with p.expect_navigation(wait_until='domcontentloaded'):p.locator('#visitor-account-dialog form button[type=submit]').click()
  expect(p.locator('#visitor-account-button')).to_be_visible(timeout=15000)
  no_popup(p);p.goto(origin+'/#/tools/productivity')
  p.locator('#task-title').fill('New signed-in task');p.locator('#task-minutes').fill('30');p.get_by_role('button',name='Add Task',exact=True).click()
  p.wait_for_function("window.IntilAccountVault.storage.getItem('app_tasks')?.includes('New signed-in task')")
  assert not p.evaluate('window.IntilAccountVault.canTransfer()')
  assert p.evaluate("localStorage.getItem('app_tasks').includes('GUEST-OWNED-FIXTURE')&&!localStorage.getItem('app_tasks').includes('New signed-in task')")
  c.close();print('PASS login transition opens directly; first user edit persists encrypted; transfer closes when nonempty',flush=True)
  for path in ['/assets/ustaz/index.html#browse-1','/assets/ustaz/projects.html']:
   c=setup(b,'ug',390);p=c.new_page();p.goto(origin+path)
   p.wait_for_function("window.IntilAccountVault?.mode()==='account'")
   assert p.get_by_text('Encrypted account workspace',exact=False).count()==0
   assert p.get_by_text('Keep separate',exact=False).count()==0
   c.close()
  print('PASS standalone course and project open without compulsory migration',flush=True)
  b.close()
finally:server.shutdown()
