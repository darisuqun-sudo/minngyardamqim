"""Strict-header offline tests. No actual API calls, rights claims, or user records."""
import functools,http.server,os,pathlib,threading
from playwright.sync_api import sync_playwright,expect
from browser_release_headers import ReleaseHeaderHandler
class Handler(ReleaseHeaderHandler):
    def log_message(self,*args): pass
root=pathlib.Path(__file__).resolve().parents[1]
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
mock="""window.translationRequests=[];const realFetch=window.fetch.bind(window);window.fetch=(input,init)=>{const url=input instanceof Request?input.url:String(input);if(!url.endsWith('/api/ai-tool'))return realFetch(input,init);return new Promise(resolve=>window.translationRequests.push({body:JSON.parse(init.body),signal:init.signal,respond:(data,status=200)=>resolve(new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}}))}));};"""
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
  for lang,width,theme in [('ug',320,'midnight'),('en',1440,'light'),('tr',390,'light'),('ar',390,'dark')]:
   ctx=browser.new_context(viewport={'width':width,'height':900},service_workers='block',accept_downloads=True)
   ctx.add_init_script(f"localStorage.setItem('app_lang','{lang}');localStorage.setItem('app_theme_mode','{theme}');"+mock)
   requests=[]
   def route(r):
    if not r.request.url.startswith(base+'/'):requests.append(r.request.url);return r.abort()
    if '/api/' not in r.request.url:return r.continue_()
    return r.fulfill(json={'configured':False,'account':None,'announcement':''})
   ctx.route('**/*',route)
   page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(base+'/#/resources/videos',wait_until='domcontentloaded')
   panel=page.locator('.translation-studio')
   expect(panel).to_be_visible()
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
   panel.locator('header button').click()
   expect(page.locator('#translation-prepare')).to_be_disabled()
   page.locator('#translation-kind').select_option('srt')
   page.locator('#translation-work-title').fill('Fixture')
   page.locator('#translation-author').fill('Fixture author')
   page.locator('input[type=file]').set_input_files({'name':'fixture.srt','mimeType':'text/plain','buffer':b'1\n00:00:01,000 --> 00:00:02,000\nFirst.\n\n2\n00:00:03,000 --> 00:00:04,000\nSecond.'})
   expect(page.locator('#translation-source')).to_have_value('1\n00:00:01,000 --> 00:00:02,000\nFirst.\n\n2\n00:00:03,000 --> 00:00:04,000\nSecond.')
   page.locator('#translation-rights').select_option('restricted')
   page.locator('#translation-consent').check()
   expect(page.locator('#translation-prepare')).to_be_disabled()
   page.locator('#translation-rights').select_option('owned')
   expect(page.locator('#translation-consent')).not_to_be_checked()
   page.locator('#translation-consent').check()
   page.locator('#translation-prepare').click()
   expect(page.locator('#translation-export')).to_be_disabled()
   expect(page.locator('.translation-timing')).to_have_text('00:00:01,000 --> 00:00:02,000')
   page.locator('#translation-ai').click()
   page.wait_for_function('window.translationRequests.length===1')
   assert page.evaluate('window.translationRequests[0].body')=={'toolType':'translate','targetLang':'Uyghur (ئۇيغۇرچە)','input':'First.'}
   page.evaluate("window.translationRequests[0].respond({result:'بىرىنچى.'})")
   expect(page.locator('#translation-draft')).to_have_value('بىرىنچى.')
   page.locator('#translation-review').check()
   page.locator('#translation-draft').fill('بىرىنچى بۆلەك.')
   expect(page.locator('#translation-review')).not_to_be_checked()
   page.locator('#translation-review').check()
   page.locator('#translation-unit').select_option('1')
   page.locator('#translation-ai').click()
   page.wait_for_function('window.translationRequests.length===2')
   page.evaluate("window.translationRequests[1].respond({error:'quota'},429)")
   expect(panel.locator('[role=alert]')).to_be_visible()
   page.locator('#translation-draft').fill('ئىككىنچى.')
   page.locator('#translation-review').check()
   expect(page.locator('#translation-export')).to_be_enabled()
   with page.expect_download() as d: page.locator('#translation-export').click()
   data=d.value.path().read_text()
   assert data=='1\n00:00:01,000 --> 00:00:02,000\nبىرىنچى بۆلەك.\n\n2\n00:00:03,000 --> 00:00:04,000\nئىككىنچى.\n',repr(data)
   with page.expect_download() as credits: page.locator('.translation-editor .translation-row button').filter(has_text={'ug':'مەنبە ۋە رۇخسەت ھۆججىتىنى چۈشۈرۈش','en':'Download source and rights credits','tr':'Kaynak ve hak belgesini indir','ar':'نزّل بيانات المصدر والحقوق'}[lang]).click()
   assert 'Fixture author' in credits.value.path().read_text()
   assert not requests,requests
   assert not errors,errors
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),(lang,width)
   # No text saved to local storage.
   assert not page.evaluate("Object.values(localStorage).some(v=>v.includes('بىرىنچى بۆلەك'))")
   ctx.close()
  browser.close()
 print('PASS: 4 locales, phone/desktop, strict CSP, rights gate, selected-only mocked AI, quota/manual fallback, exact SRT, no private persistence')
finally:server.shutdown()
