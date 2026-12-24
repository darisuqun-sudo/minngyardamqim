"""Synthetic admin-only backup workflow; no production sessions, files or API calls."""
import functools,http.server,json,os,threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
from browser_release_headers import ReleaseHeaderHandler
ROOT=Path(__file__).resolve().parents[1]
class Handler(ReleaseHeaderHandler):
 def do_GET(self):
  if urlsplit(self.path).path=='/yusuf':self.path='/index.html'
  super().do_GET()
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
config={'announcement':'Fixture','modules':{k:True for k in ['codingStudio','imageStudio','languageTutor','contractBuilder']},'defaultModel':'gemini-3.1-flash-lite','chatInstruction':''}
backup={'format':'intil-admin-backup','version':1,'exportedAt':'2026-01-02T00:00:00.000Z','settings':{'announcement':'Fixture','modules':config['modules']},'courses':[{'lesson':18,'title':'Test draft','example':'Test example'}],'resources':[],'news':[],'batches':[]}
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
  for width in [320,390,1440]:
   ctx=browser.new_context(viewport={'width':width,'height':850},accept_downloads=True,service_workers='block')
   ctx.add_init_script("localStorage.setItem('app_tasks','VISITOR-PRIVATE-FIXTURE')")
   state={'authenticated':False,'posts':[]}
   def route(r):
    if not r.request.url.startswith(origin+'/'):return r.abort()
    path=urlsplit(r.request.url).path
    if not path.startswith('/api/'):return r.continue_()
    assert path.startswith('/api/admin/'),path
    key=path.removeprefix('/api/admin/')
    if key=='session':return r.fulfill(json={'configured':True,'authenticated':state['authenticated']})
    if key=='login':state['authenticated']=True;return r.fulfill(json={'authenticated':True})
    if not state['authenticated']:return r.fulfill(status=401,json={})
    if key=='overview':return r.fulfill(json={'config':config,'hasGeminiKey':True,'uptimeSeconds':1,'requests':0,'serverErrors':0,'fallbackReplies':0,'activity':[]})
    if key=='editorial':return r.fulfill(json={'revision':0,'enabled':True,'approved':False,'draft':None,'lastPublished':None,'queue':[]})
    if key=='workspace':return r.fulfill(json={'courses':[],'resources':[]})
    if key=='batches':return r.fulfill(json={'revision':5,'batches':[],'enabled':True})
    if key=='settings/history':return r.fulfill(json={'revision':5,'entries':[]})
    if key=='backup':return r.fulfill(json=backup)
    if key=='backup/preview':
     body=r.request.post_data_json;state['posts'].append((key,body))
     return r.fulfill(json={'revision':5,'proof':'a'*64,'enabled':True,'settingsChanged':body['restoreSettings'],'settings':backup['settings'],'added':{'courses':1,'resources':0,'news':0,'batches':0}})
    if key=='backup/restore':
     body=r.request.post_data_json;state['posts'].append((key,body))
     assert body['confirm'] is True and body['revision']==5 and body['proof']=='a'*64 and body['backup']==backup
     return r.fulfill(json={'saved':True,'changed':True,'publication':False})
    if key=='logout':state['authenticated']=False;return r.fulfill(status=204,body='')
    return r.fulfill(status=503,json={})
   ctx.route('**/*',route);page=ctx.new_page();errors=[];page.on('pageerror',lambda error: errors.append(str(error)))
   page.goto(origin+'/yusuf',wait_until='domcontentloaded');expect(page.locator('input[type=password]')).to_be_visible()
   expect(page.locator('#admin-backup-panel')).to_have_count(0)
   page.locator('input[type=password]').fill('fixture-only')
   page.get_by_role('button',name='كىرىش',exact=True).click()
   page.get_by_role('button',name='باشقۇرۇش زاپاسلاش',exact=True).click()
   panel=page.locator('#admin-backup-panel');expect(panel).to_be_visible()
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
   with page.expect_download() as d:page.locator('#admin-backup-export').click()
   assert json.loads(Path(d.value.path()).read_text())==backup
   picker=page.locator('#admin-backup-file')
   picker.set_input_files({'name':'visitor.json','mimeType':'application/json','buffer':b'{"appId":"smart-assistant-build","data":{}}'})
   expect(panel.get_by_text('ھۆججەت ماس كەلمىدى.',exact=False)).to_be_visible()
   assert not state['posts']
   picker.set_input_files({'name':'admin.json','mimeType':'application/json','buffer':json.dumps(backup).encode()})
   panel.get_by_role('button',name='ئالدىن تەكشۈرۈش',exact=True).click();expect(page.locator('#admin-backup-preview')).to_be_visible()
   assert state['posts'][-1][1]['restoreSettings'] is False
   panel.get_by_role('checkbox').check();expect(page.locator('#admin-backup-preview')).to_have_count(0)
   panel.get_by_role('button',name='ئالدىن تەكشۈرۈش',exact=True).click();expect(page.locator('#admin-backup-preview')).to_be_visible()
   expect(panel.get_by_text('دىققەت:',exact=False)).to_be_visible()
   panel.get_by_role('button',name='بىكار قىلىش',exact=True).click();expect(page.locator('#admin-backup-preview')).to_have_count(0)
   assert not any(x[0]=='backup/restore' for x in state['posts'])
   picker.set_input_files({'name':'admin.json','mimeType':'application/json','buffer':json.dumps(backup).encode()})
   panel.get_by_role('button',name='ئالدىن تەكشۈرۈش',exact=True).click()
   page.locator('#admin-backup-confirm').click()
   expect(panel.get_by_text('مەزمۇن ساقلانغانلىقى جەزملەشتى.',exact=False)).to_be_visible()
   assert len([x for x in state['posts'] if x[0]=='backup/restore'])==1
   assert page.evaluate("localStorage.getItem('app_tasks')")=='VISITOR-PRIVATE-FIXTURE'
   assert not errors,errors
   page.get_by_role('button',name='چىقىش',exact=True).click();expect(page.locator('#admin-backup-panel')).to_have_count(0)
   ctx.close();print(f'PASS admin backup UI {width}px: login gate, download, personal file reject, preview invalidation, cancel, confirm, visitor storage unchanged',flush=True)
  browser.close()
finally:server.shutdown()
