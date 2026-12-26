from playwright.sync_api import sync_playwright
import json, pathlib, threading, functools, http.server, re, os, sys
dist=pathlib.Path(sys.argv[1]).resolve() if len(sys.argv)>1 else pathlib.Path(__file__).resolve().parents[1]/'dist'
from browser_release_headers import ReleaseHeaderHandler
class H(ReleaseHeaderHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(dist)))
threading.Thread(target=server.serve_forever,daemon=True).start(); origin=f'http://127.0.0.1:{server.server_port}'
routes=['productivity','projects','calendar','knowledge','codingStudio','imageStudio','languageTutor','contractBuilder','promptlab','voicememos','webReader','blueprint','analytics','okrGoals','standup','mindmap','flashcards','financeAndHabits','focus','mindfulness','docExporter','cloudSync','settings']
seed={'app_lang':'en','app_tasks':json.dumps([{'id':'fixture-task','title':'PRIVATE-TASK-FIXTURE','completed':False,'category':'planning','priority':'medium','createdAt':'2026-12-23T00:00:00Z','subtasks':[]}]),'app_knowledge_docs':json.dumps([{'id':'fixture-doc','title':'MANUAL-KNOWLEDGE-DOC','fileType':'text','content':'PRIVATE-ORIGINAL-DOC','tags':['fixture'],'uploadedAt':'2026-12-23T00:00:00Z','sizeKb':1}]),'app_standup_history':'[]','app_project_blueprints':json.dumps([{'id':'fixture-blueprint','title':'REAL-BLUEPRINT','description':'Actual plan','category':'web','techStack':['Python'],'status':'planned','files':[{'path':'example.py','content':'PRIVATE-CODE-CONTENT','language':'python'}]}]),'app_theme_mode':'light'}
backup={'version':'3.1','appId':'smart-assistant-build','data':{'app_tasks':[{**json.loads(seed['app_tasks'])[0],'title':'RESTORED-TASK'}]}}

def ctx(b,width=390,lang='en',account=False,extra=None):
 c=b.new_context(viewport={'width':width,'height':900},accept_downloads=True,service_workers='block',timezone_id='Europe/Istanbul')
 seeded={**seed,'app_lang':lang,**(extra or {})}
 c.add_init_script("if(!sessionStorage.getItem('fixture-started')){let rows="+json.dumps(seeded,ensure_ascii=False)+";for (const [k,v] of Object.entries(rows))localStorage.setItem(k,v);sessionStorage.setItem('fixture-started','1');}")
 def intercept(r):
  u=r.request.url
  if '/api/account/vault' in u:r.fulfill(status=200,json={'configured':True,'account':{'username':'fixture'},'vault':{'scope':'1'*64,'key':'a'*64}} if account else {'configured':True,'account':None})
  elif '/api/account/session' in u:r.fulfill(status=200,json={'configured':True,'account':{'username':'fixture'} if account else None})
  elif '/api/' in u:r.fulfill(status=503,json={'error':'offline fixture only'})
  elif u.startswith(origin):r.continue_()
  else:r.abort()
 c.route('**/*',intercept);return c

def go(page,r):
 page.goto(origin+'/#/tools/'+r,wait_until='domcontentloaded');page.locator('main').wait_for();page.wait_for_timeout(180)

def upload(page,raw):page.locator('input[type=file]').set_input_files({'name':'fixture.json','mimeType':'application/json','buffer':json.dumps(raw).encode()})
def saved(page,key):return page.evaluate('(key)=>window.IntilAccountVault.storage.getItem(key)',key)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
 c=ctx(b,1440,'en');page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 go(page,'docExporter');preview=page.locator('#intil-doc-print');preview.wait_for();assert '100%' not in preview.inner_text()
 page.get_by_role('button',name=re.compile('Daily Standup Summary')).click();assert 'No saved records yet' in preview.inner_text();assert 'great' not in preview.inner_text()
 page.get_by_role('button',name=re.compile('Architecture Blueprint')).click();assert 'REAL-BLUEPRINT' in preview.inner_text() and 'Python' in preview.inner_text() and 'Gemini 3.7 Flash' not in preview.inner_text()
 page.get_by_role('button',name=re.compile('Knowledge Vault Archive')).click();assert 'MANUAL-KNOWLEDGE-DOC' in preview.inner_text();assert 'undefined' not in preview.inner_text()
 page.get_by_role('button',name='Raw JSON (.json)').click();j=json.loads(preview.inner_text());assert set(j)=={'template','exportDate','knowledgeDocs'};assert 'PRIVATE-TASK-FIXTURE' not in preview.inner_text() and 'PRIVATE-ORIGINAL-DOC' in preview.inner_text()
 with page.expect_download() as d:page.locator('#download-doc-btn').click()
 assert d.value.suggested_filename.endswith('.json') and json.loads(pathlib.Path(d.value.path()).read_text())==j
 page.get_by_role('button',name='Plain Text (.txt)').click()
 with page.expect_download() as d:page.locator('#download-doc-btn').click()
 assert d.value.suggested_filename.endswith('.txt') and 'MANUAL-KNOWLEDGE-DOC' in pathlib.Path(d.value.path()).read_text()
 page.evaluate('()=>{window.__printed=0; window.print=()=>window.__printed++; Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:()=>Promise.reject(Error("denied"))}})}')
 page.get_by_role('button',name='Printable PDF').click();page.locator('#download-doc-btn').click();assert page.evaluate('window.__printed')==1
 page.locator('#copy-doc-content-btn').click();page.get_by_text('Copy failed; download the file instead.').wait_for()
 print_root=page.locator('#intil-print-root');assert not print_root.is_visible();assert print_root.text_content()==preview.text_content()
 # Add an intentionally unrelated body child (e.g. a portal/sidebar) and verify
 # it cannot leak into the print layout. Test actual print media, not :has CSS.
 page.evaluate("()=>{const el=document.createElement('div');el.id='private-print-fixture';el.textContent='UNRELATED-PRIVATE-DATA';document.body.append(el)}")
 page.emulate_media(media='print');assert print_root.is_visible() and not preview.is_visible() and not page.locator('#download-doc-btn').is_visible() and not page.locator('#private-print-fixture').is_visible()
 printed=page.locator('body').inner_text();assert 'PRIVATE-ORIGINAL-DOC' in printed and 'PRIVATE-TASK-FIXTURE' not in printed and 'UNRELATED-PRIVATE-DATA' not in printed
 assert page.evaluate("Array.from(document.body.children).filter(e=>getComputedStyle(e).display!=='none').map(e=>e.id)")==['intil-print-root']
 page.emulate_media(media='screen');assert preview.is_visible() and not print_root.is_visible();page.evaluate("document.getElementById('private-print-fixture').remove()")
 print('PASS #21: honest empty report, real blueprint, optional knowledge sections, scoped exact JSON and text download, PDF print action (only selected document body, no :has selector), clipboard denial',flush=True)
 go(page,'cloudSync');page.get_by_role('button',name='Create Backup').wait_for()
 with page.expect_download() as d:page.get_by_role('button',name='Create Backup').click()
 exported=json.loads(pathlib.Path(d.value.path()).read_text());assert exported['data']['app_tasks'][0]['title']=='PRIVATE-TASK-FIXTURE';assert 'app_sync_snapshots' not in exported['data']
 page.get_by_text('1 snapshots',exact=True).wait_for();upload(page,{'bad':True});page.get_by_text('Invalid backup. No data was changed.').wait_for();assert 'PRIVATE-TASK-FIXTURE' in saved(page,'app_tasks')
 upload(page,backup);page.get_by_role('button',name='Confirm restore').wait_for();assert 'PRIVATE-TASK-FIXTURE' in saved(page,'app_tasks');page.get_by_role('button',name='Cancel',exact=True).click();assert 'PRIVATE-TASK-FIXTURE' in saved(page,'app_tasks')
 upload(page,backup);page.get_by_role('button',name='Confirm restore').click();page.wait_for_function("()=>(window.IntilAccountVault?.mode()==='guest' && JSON.parse(window.IntilAccountVault.storage.getItem('app_tasks'))[0].title==='RESTORED-TASK')");assert 'MANUAL-KNOWLEDGE-DOC' in saved(page,'app_knowledge_docs')
 page.get_by_placeholder('https://nextcloud.example.com/remote.php/dav/files/user/').fill('https://example.invalid/dav');page.get_by_placeholder('your_user_id').fill('fixture-user');assert saved(page,'app_webdav_url') in [None,''];page.get_by_role('button',name='Save settings only').click();page.get_by_text('Settings saved; connection not tested').wait_for();assert saved(page,'app_webdav_url')=='https://example.invalid/dav'
 page.get_by_title('Delete',exact=True).click();page.get_by_role('button',name='Cancel',exact=True).click();page.get_by_text('1 snapshots',exact=True).wait_for();page.get_by_title('Delete',exact=True).click();page.get_by_role('button',name='Confirm delete snapshot').click();page.get_by_text('0 snapshots',exact=True).wait_for();print('PASS #22: download, validated preview/reject/cancel, partial restore preserves omitted data, explicit settings save without fake connection, delete snapshot',flush=True)
 go(page,'settings');page.locator('#settings-sync-container').wait_for();assert not page.locator('input[type=file]').count();assert not page.get_by_role('button',name='Clear local workspace').count();assert page.locator('#footer-privacy-link').is_visible();assert not page.get_by_role('button',name='Backup & Settings').count()
 go(page,'cloudSync');page.locator('#private-workspace-reset').wait_for();page.get_by_role('button',name='Clear local workspace').click();page.get_by_role('button',name='Cancel',exact=True).click();assert 'RESTORED-TASK' in saved(page,'app_tasks')
 page.get_by_role('button',name='Clear local workspace').click();page.get_by_role('button',name='Confirm clear workspace').click();page.wait_for_function("()=>(window.IntilAccountVault?.mode()==='guest' && JSON.parse(window.IntilAccountVault.storage.getItem('app_tasks')).length===0)")
 assert saved(page,'app_webdav_url')=='https://example.invalid/dav';upload(page,backup);page.get_by_role('button',name='Confirm restore').wait_for();page.get_by_role('button',name='Confirm restore').click();page.wait_for_function("()=>(window.IntilAccountVault?.mode()==='guest' && JSON.parse(window.IntilAccountVault.storage.getItem('app_tasks'))[0].title==='RESTORED-TASK')")
 print('PASS #23 settings duplicate removed and privacy link retained; #22 explicit reset cancellation and confirmation, unrelated WebDAV preserved, restored validated data',flush=True)
 assert not errors,errors;c.close()
 c=ctx(b,390,'en',extra={'app_sync_snapshots':'null'});page=c.new_page();go(page,'cloudSync');page.get_by_text('Old snapshot history could not be read.',exact=False).wait_for();assert saved(page,'app_sync_snapshots')=='null'
 with page.expect_download():page.get_by_role('button',name='Create Backup').click()
 assert saved(page,'app_sync_snapshots')=='null';c.close();print('PASS #22 malformed legacy history preserved without preventing new file export',flush=True)
 # Signed-in synthetic account: restore with staged ciphertext and account-local isolation.
 c=ctx(b,390,'en',account=True);page=c.new_page();page.goto(origin+'/#/tools/cloudSync');assert page.get_by_role('button',name='ئايرىم يېڭى ھېسابات / Keep separate').count()==0;page.locator('#private-workspace-reset').wait_for();upload(page,backup);page.get_by_role('button',name='Confirm restore').click();page.wait_for_function("()=>(window.IntilAccountVault?.mode()==='account' && JSON.parse(window.IntilAccountVault.storage.getItem('app_tasks'))[0].title==='RESTORED-TASK')");page.locator('#private-workspace-reset').wait_for();assert page.evaluate("!JSON.stringify(Object.entries(localStorage)).includes('RESTORED-TASK')");assert page.evaluate("localStorage.getItem('app_tasks').includes('PRIVATE-TASK-FIXTURE')");c.close();print('PASS #22 signed-in UI backup restore encrypts selected state and preserves guest data',flush=True)
 # Simulate a browser that cannot refresh (HTTP 204 navigation keeps the current page).
 # The selected records are already committed, the old workspace is inert, and
 # the notice offers a manual refresh rather than saying restoration failed.
 c=ctx(b,390,'en');page=c.new_page();go(page,'cloudSync');page.locator('#private-workspace-reset').wait_for()
 def block_refresh(r):
  if r.request.is_navigation_request():r.fulfill(status=204,body='')
  else:r.fallback()
 page.route(origin+'/',block_refresh)
 upload(page,backup);page.get_by_role('button',name='Confirm restore').click()
 notice=page.get_by_role('alertdialog');notice.get_by_text('Selected changes were saved locally.',exact=False).wait_for()
 assert 'RESTORED-TASK' in saved(page,'app_tasks')
 assert page.evaluate("()=>{try{window.IntilAccountVault.storage.setItem('app_tasks','[]');return false}catch{return true}}")
 assert 'RESTORED-TASK' in saved(page,'app_tasks')
 page.unroute(origin+'/',block_refresh)
 with page.expect_navigation(wait_until='domcontentloaded'):notice.get_by_role('button',name=re.compile('Refresh workspace')).click()
 page.locator('#private-workspace-reset').wait_for();assert 'RESTORED-TASK' in saved(page,'app_tasks')
 c.close();print('PASS #22 committed restore survives blocked refresh, stale edits are blocked, manual refresh reads committed data',flush=True)

 # Force mid-write quota plus failed rollback; the private backup tool must
 # expose an uncertainty notice rather than a generic failure. Keep test
 # records separate from the real browser and preserve the original backup.
 for route_name in ['cloudSync']:
  c=ctx(b,390,'en');page=c.new_page();go(page,route_name)
  two_sections=json.loads(json.dumps(backup));two_sections['data']['app_knowledge_docs']=[]
  upload(page,two_sections);page.get_by_role('button',name='Confirm restore').wait_for()
  page.evaluate("""()=>{const write=Storage.prototype.setItem;let writes=0;Storage.prototype.setItem=function(k,v){if((k==='app_tasks'||k==='app_knowledge_docs')&&writes++>=1)throw Error('fixture write and rollback failure');return write.call(this,k,v)}}""")
  page.get_by_role('button',name='Confirm restore').click()
  notice=page.get_by_role('alertdialog');notice.get_by_text('Restore rollback could not be confirmed.',exact=False).wait_for()
  assert 'RESTORED-TASK' in saved(page,'app_tasks') and 'MANUAL-KNOWLEDGE-DOC' in saved(page,'app_knowledge_docs')
  assert page.evaluate("()=>{try{window.IntilAccountVault.storage.setItem('app_tasks','[]');return false}catch{return true}}")
  c.close()
 print('PASS #22/#23 partial rollback uncertainty is stated, private backup tool freezes further edits',flush=True)
 for width,lang in [(320,'ug'),(390,'ug'),(1440,'en')]:
  c=ctx(b,width,lang);page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  for nav in routes:
   go(page,nav);page.wait_for_timeout(180);assert page.locator('main').inner_text().strip(),(width,nav,'blank');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),(width,nav,'overflow')
  assert not errors,(width,errors);c.close();print(f'PASS 23 routes {width}px {lang} no blank/crash/horizontal overflow',flush=True)
 b.close()
