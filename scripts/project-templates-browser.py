"""Tool 2: actual downloads, clipboard races, local starter UI, and 4-locale layout."""
import functools, http.server, json, os, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
from browser_release_headers import ReleaseHeaderHandler
class Quiet(ReleaseHeaderHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
def route(r):
    if not r.request.url.startswith(origin+'/'): return r.abort()
    if r.request.url.startswith(origin+'/api/'):return r.fulfill(status=503,json={'error':'offline fixture'})
    return r.continue_()
def open_page(browser,lang='en',width=1440,seed=None,clipboard=False):
    ctx=browser.new_context(viewport={'width':width,'height':900},accept_downloads=True,service_workers='block')
    vals={'app_lang':lang}
    if seed is not None:vals['app_project_blueprints']=json.dumps(seed)
    ctx.add_init_script('if(window===window.top){for(const [k,v] of Object.entries('+json.dumps(vals)+'))if(!localStorage.getItem(k))localStorage.setItem(k,v)}')
    if clipboard:ctx.add_init_script('Object.defineProperty(navigator,"clipboard",{value:{writeText:content=>new Promise((resolve,reject)=>{window.finishCopy=resolve;window.failCopy=reject;window.copiedContent=content})}})')
    ctx.route('**/*',route);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(origin+'/#/tools/projects');expect(page.locator('#projects-hub-container')).to_be_visible()
    return ctx,page,errors
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
        ctx,page,errors=open_page(browser,clipboard=True)
        expect(page.locator('[data-project-id="proj-1"]')).to_have_attribute('aria-pressed','true')
        selector=page.locator('[data-project-file="server.ts"]');selector.click()
        code=page.locator('main pre').inner_text()
        assert 'createServer' in code and '127.0.0.1' in code
        with page.expect_download() as d:page.get_by_role('button',name='Download file',exact=True).click()
        file=d.value;assert file.suggested_filename=='server.ts';assert Path(file.path()).read_text().strip()==code.strip()
        page.get_by_role('button',name='Copy',exact=True).click();page.wait_for_function("()=>(Boolean(window.finishCopy))")
        assert page.evaluate('window.copiedContent').strip()==code.strip()
        page.locator('[data-project-id="proj-2"]').click();page.evaluate('window.failCopy(new Error("late clipboard rejection"))')
        page.wait_for_timeout(100);expect(page.get_by_text('Code was not copied',exact=False)).to_have_count(0)
        page.locator('[data-project-file="src/lib/rag.ts"]').click()
        expect(page.locator('main pre')).to_contain_text('queryDocument')
        page.get_by_role('button',name='Copy',exact=True).click();page.evaluate('window.finishCopy()')
        expect(page.get_by_role('button',name='Copied',exact=True)).to_be_visible()
        page.locator('[data-project-id="proj-1"]').click()
        expect(page.get_by_role('button',name='Copy',exact=True)).to_be_visible()
        with page.expect_download() as d: page.get_by_role('button',name='Download code bundle (JSON)',exact=True).click()
        bundle=json.loads(Path(d.value.path()).read_text());assert bundle['id']=='proj-1'
        html=next(f['content'] for f in bundle['files'] if f['path']=='index.html')
        demo=ctx.new_page();demo.set_content(html);demo.locator('#text').fill('سۈنئىي ئەقىل Python')
        demo.locator('#count').click();expect(demo.locator('#result')).to_have_text('3')
        demo.locator('#text').fill('   ');demo.locator('#count').click();expect(demo.locator('#result')).to_have_text('0')
        assert not errors,errors
        ctx.close()
        custom={'id':'custom-project','title':'Personal custom project','description':'Keep unchanged','category':'web','techStack':['HTML'],'status':'planned','files':[{'path':'private-example.txt','language':'text','content':'Private fixture - retain'}]}
        ctx,page,errors=open_page(browser,seed=[custom])
        expect(page.locator('main pre')).to_have_text('Private fixture - retain')
        page.reload();expect(page.locator('main pre')).to_have_text('Private fixture - retain')
        assert page.evaluate("JSON.parse(localStorage.getItem('app_project_blueprints'))")==[custom]
        assert not errors,errors;ctx.close()
        ctx,page,errors=open_page(browser,seed=[])
        expect(page.get_by_role('button',name='Download code bundle (JSON)',exact=True)).to_be_disabled()
        expect(page.get_by_text('No project templates.',exact=True)).to_be_visible()
        assert not errors,errors;ctx.close()
        for lang,width in [('ug',320),('ug',390),('tr',390),('ar',390),('en',1440)]:
            ctx,page,errors=open_page(browser,lang,width)
            page.locator('[data-project-file="server.ts"]').click()
            assert page.locator('main pre').evaluate("(e)=>getComputedStyle(e).direction")=='ltr'
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 2"),(lang,width)
            expect(page.locator('[data-project-file="server.ts"]')).to_have_attribute('aria-pressed','true')
            assert not errors,errors;ctx.close()
        browser.close()
    print('PASS: project files, exact JSON, starter UI, clipboard race, saved project, empty state, 5 locale/width checks')
finally:server.shutdown()
