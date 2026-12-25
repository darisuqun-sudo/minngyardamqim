"""Tools 20–23 deep regressions, isolated guest/fixture-only API and storage.
Run with a built dist and CHROMIUM_PATH set; no external requests or real data.
"""
import functools, http.server, json, os, pathlib, threading, urllib.parse
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
DIST=pathlib.Path(os.getenv('INTIL_AUDIT_DIST', ROOT/'dist'))
from browser_release_headers import ReleaseHeaderHandler
class H(ReleaseHeaderHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(DIST)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
task={'id':'fixture-task','title':'UNRELATED-PRIVATE-TASK','completed':False,'category':'planning','priority':'medium','createdAt':'2026-12-24T00:00:00Z','subtasks':[]}
doc={'id':'fixture-doc','title':'SELECTED-DOC','fileType':'text','content':'Selected original '+('longtoken'*180),'tags':[],'uploadedAt':'2026-12-24T00:00:00Z','sizeKb':1,'unexpectedPrivateField':'NOT-IN-EXPORT'}
journal_row={'id':'existing-journal','timestamp':'2026-12-24T00:00:00Z','dateStr':'2026-12-24','moodLevel':3,'moodTag':'calm','gratitudeNotes':[],'reflectionText':'Concurrent fixture','aiEmpathyMessage':''}
seed={'app_lang':'en','app_theme_mode':'light','app_tasks':json.dumps([task]),'app_knowledge_docs':json.dumps([doc])}
def context(b,extra=None,lang='en',width=390):
    c=b.new_context(viewport={'width':width,'height':900},service_workers='block',accept_downloads=True)
    rows={**seed,'app_lang':lang,**(extra or {})}
    c.add_init_script("if(!sessionStorage.getItem('deep-fixture')){for(const [k,v] of Object.entries("+json.dumps(rows,ensure_ascii=False)+")) localStorage.setItem(k,v);sessionStorage.setItem('deep-fixture','1');}")
    def handle(r):
        if not r.request.url.startswith(origin+'/'): return r.abort()
        path=urllib.parse.urlparse(r.request.url).path
        if path in ('/api/account/vault','/api/account/session'): return r.fulfill(status=200,json={'configured':True,'account':None})
        if path.startswith('/api/'): return r.fulfill(status=503,json={'error':'offline fixture'})
        return r.continue_()
    c.route('**/*',handle)
    return c
def go(page,route):
    page.goto(origin+'/#/tools/'+route);expect(page.locator('main')).to_be_visible()
def button(page,name): return page.get_by_role('button',name=name,exact=True)
def saved(page,key): return page.evaluate('(key)=>window.IntilAccountVault.storage.getItem(key)',key)
def upload(page,data):
    page.get_by_label('Backup JSON file').set_input_files({'name':'fixture.json','mimeType':'application/json','buffer':json.dumps({'version':'3.1','appId':'smart-assistant-build','data':data}).encode()})
def no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2'), page.url
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
    c=context(b,extra={'app_mindfulness_journal':'[null]'})
    page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    go(page,'mindfulness');button(page,'Mood Journal').click()
    expect(page.get_by_text('Existing journal records could not be read; they have not been overwritten.')).to_be_visible()
    expect(button(page,'Save journal without AI')).to_be_disabled()
    expect(button(page,'Save & get AI reflection')).to_be_disabled()
    assert saved(page,'app_mindfulness_journal')=='[null]';assert not errors,errors
    c.close();print('PASS #20 malformed legacy journal remains untouched, no crash or unsafe save',flush=True)
    c=context(b);page=c.new_page();go(page,'mindfulness');button(page,'Mood Journal').click()
    # A failed vault flush must not trigger the optional private-text network
    # request, and the user retains their input rather than being told it saved.
    page.evaluate("""()=>{ const v=window.IntilAccountVault;v.flush=async()=>false;
      window.fixtureCalls=0;const request=window.fetch;window.fetch=(u,o)=>String(u).includes('reflect-mood')?(window.fixtureCalls++,Promise.reject(Error('unexpected'))):request(u,o);}""")
    page.get_by_label('Personal reflection').fill('Unconfirmed local fixture')
    button(page,'Save & get AI reflection').click()
    expect(page.get_by_text('Journal save was not confirmed.',exact=False)).to_be_visible()
    expect(page.get_by_label('Personal reflection')).to_have_value('Unconfirmed local fixture')
    assert page.evaluate('fixtureCalls')==0
    expect(button(page,'Save journal without AI')).to_be_disabled();c.close()
    print('PASS #20 failed durable journal save retains draft and blocks AI transmission',flush=True)

    c=context(b);page=c.new_page();go(page,'mindfulness');button(page,'Mood Journal').click()
    page.evaluate("""()=>{const real=window.fetch;window.fetch=(u,o)=>String(u).includes('reflect-mood')?new Promise((resolve,reject)=>{window.fixtureResolve=resolve;o.signal?.addEventListener('abort',()=>reject(Error('aborted')),{once:true})}):real(u,o)}""")
    page.get_by_label('Personal reflection').fill('Waiting fixture')
    button(page,'Save & get AI reflection').click()
    page.wait_for_function("()=>(typeof window.fixtureResolve===\"function\")")
    expect(button(page,'Save journal without AI')).to_be_disabled()
    page.evaluate("(row)=>{const s=window.IntilAccountVault.storage;const rows=JSON.parse(s.getItem('app_mindfulness_journal'));s.setItem('app_mindfulness_journal',JSON.stringify([row,...rows]));}",journal_row)
    page.evaluate("""()=>window.fixtureResolve(new Response(JSON.stringify({empathyMessage:'Fixture AI',mindfulQuote:'One day',actionableAdvice:'Rest'}),{status:200,headers:{'Content-Type':'application/json'}}))""")
    expect(page.get_by_text('Fixture AI',exact=False)).to_be_visible()
    assert [r['reflectionText'] for r in json.loads(saved(page,'app_mindfulness_journal'))]==['Concurrent fixture','Waiting fixture']
    page.get_by_label('Personal reflection').fill('Leaving fixture')
    page.evaluate('window.fixtureResolve=null')
    button(page,'Save & get AI reflection').click();page.wait_for_function("()=>(typeof window.fixtureResolve===\"function\")")
    go(page,'settings');expect(page.locator('#settings-sync-container')).to_be_visible()
    go(page,'mindfulness');button(page,'Mood Journal').click()
    assert json.loads(saved(page,'app_mindfulness_journal'))[0]['reflectionText']=='Leaving fixture'
    assert not json.loads(saved(page,'app_mindfulness_journal'))[0]['aiEmpathyMessage']
    c.close();print('PASS #20 late AI reflection merges current journal; leaving aborts AI without deleting original entry',flush=True)

    c=context(b,width=320);page=c.new_page();go(page,'docExporter');expect(page.locator('#intil-doc-print')).to_be_visible()
    page.get_by_role('button',name='Knowledge Vault Archive',exact=False).click()
    button(page,'Raw JSON (.json)').click()
    json_text=page.locator('#intil-doc-print').inner_text()
    assert 'NOT-IN-EXPORT' not in json_text and 'UNRELATED-PRIVATE-TASK' not in json_text and 'SELECTED-DOC' in json_text
    no_overflow(page)
    page.evaluate("""()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>new Promise(resolve=>window.fixtureCopy=resolve)}})""")
    page.locator('#copy-doc-content-btn').click();page.wait_for_function("()=>(typeof window.fixtureCopy===\"function\")")
    button(page,'Plain Text (.txt)').click();page.evaluate('window.fixtureCopy()')
    expect(page.get_by_role('button',name='Copied!')).to_have_count(0)
    with page.expect_download() as d:page.locator('#download-doc-btn').click()
    assert pathlib.Path(d.value.path()).read_text()==page.locator('#intil-doc-print').text_content()
    page.emulate_media(media='print')
    assert page.evaluate("Array.from(document.body.children).filter(e=>getComputedStyle(e).display!=='none').map(e=>e.id)")==['intil-print-root']
    assert 'UNRELATED-PRIVATE-TASK' not in page.locator('body').inner_text()
    c.close();print('PASS #21 selected JSON allowlist, long-text mobile wrap, stale clipboard result blocked, exact download and print isolation',flush=True)

    c=context(b);page=c.new_page();go(page,'cloudSync')
    expect(page.get_by_text('The downloaded JSON file is not encrypted',exact=False)).to_be_visible()
    drive=page.get_by_role('link',name='Open Drive (manual upload)');expect(drive).to_have_attribute('href','https://drive.google.com/');expect(drive).to_have_attribute('rel','noopener noreferrer')
    with page.expect_download() as d:button(page,'Create Backup').click()
    assert json.loads(pathlib.Path(d.value.path()).read_text())['data']['app_tasks'][0]['title']==task['title']
    expect(page.get_by_text('1 snapshots',exact=True)).to_be_visible()
    page.get_by_title('Delete',exact=True).click();button(page,'Cancel').click()
    expect(page.get_by_text('1 snapshots',exact=True)).to_be_visible()
    # Delay confirmation and try another action before resolve. The history
    # controls must be disabled rather than reading a stale snapshot array.
    page.evaluate("""()=>{const v=window.IntilAccountVault,real=v.flush;v.flush=()=>new Promise(resolve=>window.fixtureFlush=()=>{v.flush=real;resolve(true)})}""")
    page.get_by_title('Delete',exact=True).click();button(page,'Confirm delete snapshot').click()
    page.wait_for_function("()=>(typeof window.fixtureFlush===\"function\")")
    expect(button(page,'Create Backup')).to_be_disabled()
    expect(button(page,'Clear local workspace')).to_be_disabled()
    page.evaluate('window.fixtureFlush()')
    expect(page.get_by_text('0 snapshots',exact=True)).to_be_visible()
    assert json.loads(saved(page,'app_sync_snapshots'))==[] and json.loads(saved(page,'app_tasks'))[0]['title']==task['title']
    # Section names appear in the restore preview, before any modification.
    upload(page,{'app_tasks':[{**task,'title':'NEW TASK'}],'app_lang':'en'})
    expect(page.get_by_role('alert').get_by_text('Tasks',exact=True)).to_be_visible()
    expect(page.get_by_role('alert').get_by_text('Language preference (this device)',exact=True)).to_be_visible()
    button(page,'Cancel').click();assert json.loads(saved(page,'app_tasks'))[0]['title']==task['title']
    # An individually over-limit section cannot enter a confirmation that the
    # vault would later reject. Keep the test in a synthetic browser.
    upload(page,{'app_knowledge_docs':[{**doc,'content':'x'*(8*1024*1024)}]})
    expect(page.get_by_text('Invalid backup. No data was changed.')).to_be_visible()
    expect(button(page,'Confirm restore')).to_have_count(0)
    page.get_by_placeholder('https://nextcloud.example.com/remote.php/dav/files/user/').fill('https://fixture:fake@example.invalid/dav')
    page.get_by_placeholder('your_user_id').fill('fixture')
    button(page,'Save settings only').click();expect(page.get_by_text('Settings could not be saved.',exact=False)).to_be_visible()
    assert saved(page,'app_webdav_url') in (None,'')
    c.close();print('PASS #22 plaintext warning, snapshot cancel/confirmed serialized delete, named restore preview, over-limit rejection and embedded credential rejection',flush=True)

    c=context(b);page=c.new_page();go(page,'settings');expect(page.locator('#settings-sync-container')).to_be_visible()
    page.get_by_role('button',name='Dark Mode',exact=False).click()
    assert page.locator('html').evaluate("(e)=>e.classList.contains('dark')")
    page.get_by_role('button',name='ئۇيغۇرچە (Uyghur)',exact=False).click()
    expect(page.locator('html')).to_have_attribute('dir','rtl')
    expect(page.get_by_text('كۆرۈنۈش ۋە تىل تەڭشىكى')).to_be_visible()
    page.reload();expect(page.locator('#settings-sync-container')).to_be_visible()
    assert saved(page,'app_lang')=='ug' and saved(page,'app_theme_mode')=='dark'
    assert json.loads(saved(page,'app_tasks'))[0]['title']==task['title']
    assert page.locator('#settings-sync-container').locator('button[aria-pressed=true]').count()==2
    no_overflow(page)
    c.close(); print('PASS #23 selected language/theme controls, RTL and reload persistence without private record mutation',flush=True)
    b.close()
server.shutdown()
