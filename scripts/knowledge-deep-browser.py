"""Tool 4: local file/save, edit, retrieval, explicit AI, source validation, lifecycle."""
import functools,http.server,json,os,threading
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
from browser_release_headers import ReleaseHeaderHandler
class Quiet(ReleaseHeaderHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
def doc(id,title,content,**extras):
    return {'id':id,'title':title,'content':content,'fileType':'text','tags':['fixture'],'uploadedAt':'2026-12-23','sizeKb':1,**extras}
long='Unrelated confidential placeholder.\n'+('ordinary filler '*550)+'\nسۈنئىي ئەقىل Python 2026\nTAIL_SECRET_NOT_IN_EXCERPT'
docs=[doc('alpha','Long fixture',long),doc('beta','Old custom document','User preserved content',summary='Previously stored summary',pinned=True)]
def stored(p):return p.evaluate("JSON.parse(localStorage.getItem('app_knowledge_docs')||'[]')")
def setup(browser,lang='en',width=1440):
    ctx=browser.new_context(viewport={'width':width,'height':900},accept_downloads=True,service_workers='block')
    values={'app_lang':lang,'app_knowledge_docs':json.dumps(docs,ensure_ascii=False)}
    ctx.add_init_script('if(window===window.top){for(const [k,v] of Object.entries('+json.dumps(values)+'))if(!localStorage.getItem(k))localStorage.setItem(k,v)}')
    ctx.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('fixture denied'))}})")
    mode={'value':'good'};requests=[];held=[]
    def route(r):
        if not r.request.url.startswith(origin+'/'):return r.abort()
        if r.request.url==origin+'/api/analyze-doc':
            body=r.request.post_data_json;requests.append(body)
            if body.get('mode')=='question':
                result={'answer':'Synthetic supported response','lines':[body['evidence'][0]['line']],'insufficient':False}
                if mode['value']=='bad':result['lines']=[99999]
                if mode['value']=='insufficient':result={'answer':'Unsupported speculative material','lines':[],'insufficient':True}
                if mode['value']=='stale':held.append((r,result));return
            else:
                result={'summary':'Synthetic excerpt summary','insights':['Excerpt insight'],'suggestedTags':['analysis'],'analyzedChars':len(body['content'])}
                if mode['value']=='bad':result['analyzedChars']=0
                if mode['value']=='stale':held.append((r,result));return
            if mode['value']=='offline':return r.fulfill(status=503,json={'error':'offline'})
            return r.fulfill(json=result)
        if '/api/' in r.request.url:return r.fulfill(status=503,json={'error':'offline'})
        return r.continue_()
    ctx.route('**/*',route)
    p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(origin+'/#/tools/knowledge');expect(p.locator('#knowledge-base-container')).to_be_visible()
    return ctx,p,errors,requests,mode,held
try:
 with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or playwright.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx,p,errors,requests,mode,held=setup(browser)
    # Existing records unchanged, pin order and search body.
    expect(p.locator('[data-knowledge-doc]').first).to_have_attribute('data-knowledge-doc','beta')
    p.get_by_placeholder('Search knowledge vault...').fill('TAIL_SECRET_NOT_IN_EXCERPT')
    expect(p.locator('[data-knowledge-doc="alpha"]')).to_be_visible()
    expect(p.locator('[data-knowledge-doc="beta"]')).to_have_count(0)
    p.get_by_placeholder('Search knowledge vault...').fill('')
    p.locator('[data-knowledge-doc="alpha"]').click()
    q=p.get_by_placeholder('Ask a question grounded in this document...')
    q.fill('nonexistentword');p.get_by_role('button',name='Search sources',exact=True).click()
    expect(p.get_by_text('No keyword-matching source lines.',exact=False)).to_be_visible()
    assert not requests
    q.fill('سۈنــــئىي ئەقىل Python');p.get_by_role('button',name='Search sources',exact=True).click()
    expect(p.locator('[data-source-line="3"]')).to_contain_text('سۈنئىي ئەقىل Python 2026')
    assert not requests
    mode['value']='bad';p.locator('[data-knowledge-ask]').click();expect(p.get_by_text('AI result unavailable or invalid source references.',exact=False)).to_be_visible()
    expect(p.locator('[data-knowledge-answer]')).to_have_count(0)
    assert 'TAIL_SECRET' not in json.dumps(requests[-1]) and 'Unrelated confidential' not in json.dumps(requests[-1])
    mode['value']='insufficient';p.locator('[data-knowledge-ask]').click();expect(p.locator('[data-knowledge-answer]')).to_contain_text('do not support an answer')
    expect(p.get_by_text('Unsupported speculative material',exact=True)).to_have_count(0)
    mode['value']='good';p.locator('[data-knowledge-ask]').click();expect(p.locator('[data-knowledge-answer]')).to_contain_text('Synthetic supported response')
    expect(p.locator('[data-knowledge-answer]')).to_contain_text('Line 3')
    # Old request cannot change current document or publish answer after switching.
    mode['value']='stale';p.locator('[data-knowledge-ask]').click();p.wait_for_timeout(200);p.locator('[data-knowledge-doc="beta"]').click()
    for r,answer in held:
        try:r.fulfill(json=answer)
        except Exception:pass
    held.clear();expect(p.locator('[data-knowledge-answer]')).to_have_count(0)
    p.locator('[data-knowledge-doc="alpha"]').click()
    mode['value']='good';p.locator('[data-analyze-knowledge]').click()
    expect(p.get_by_text('Synthetic excerpt summary',exact=True).last).to_be_visible()
    assert len(requests[-1]['content'])==8000 and 'TAIL_SECRET' not in requests[-1]['content']
    assert next(d for d in stored(p) if d['id']=='alpha')['analyzedChars']==8000
    # Edit clears stale summary, preserves identity and exact saved text.
    p.get_by_title('Edit',exact=True).click()
    form=p.get_by_role('dialog')
    form.get_by_label('Document Title').fill('Revised fixture')
    form.get_by_label('Content',exact=True).fill('Updated content only')
    form.get_by_role('button',name='Save document').click()
    p.wait_for_function("()=>(JSON.parse(localStorage.getItem('app_knowledge_docs')).some(d=>d.id==='alpha'&&d.title==='Revised fixture'&&!d.summary))")
    p.get_by_title('Copy Content').click();expect(p.get_by_text('Action failed. Try again.')).to_be_visible()
    # Import stays local even with provider failure; no request until explicit analysis.
    before=len(requests);p.get_by_role('button',name='Add Document or Text').click()
    file=p.locator('[data-knowledge-file]')
    file.set_input_files({'name':'bad.pdf','mimeType':'application/pdf','buffer':b'%PDF-1.7'})
    expect(p.get_by_role('alert')).to_contain_text('Unsupported')
    file.set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{"bad":}'})
    expect(p.get_by_role('alert')).to_contain_text('Invalid JSON')
    file.set_input_files({'name':'sample.py','mimeType':'text/plain','buffer':"print('ئۇيغۇرچە')\n".encode()})
    expect(p.get_by_role('dialog').get_by_label('Content',exact=True)).to_have_value("print('ئۇيغۇرچە')\n")
    p.get_by_role('dialog').get_by_role('button',name='Save document').click()
    expect(p.locator('main pre')).to_contain_text("print('ئۇيغۇرچە')")
    assert len(requests)==before
    with p.expect_download() as d:p.get_by_title('Download document').click()
    assert d.value.suggested_filename=='sample.py' and Path(d.value.path()).read_text()=="print('ئۇيغۇرچە')\n"
    mode['value']='offline';p.locator('[data-analyze-knowledge]').click();expect(p.get_by_text('AI result unavailable or invalid source references.',exact=False)).to_be_visible()
    assert any(d['title']=='sample' for d in stored(p))
    p.get_by_title('Delete Document').click();expect(p.locator('[data-confirm-knowledge-delete]')).to_be_visible()
    assert any(d['title']=='sample' for d in stored(p))
    p.get_by_role('button',name='Cancel',exact=True).click();p.reload()
    expect(p.locator('[data-knowledge-doc]').filter(has_text='sample')).to_be_visible()
    assert next(d for d in stored(p) if d['id']=='beta')==docs[1]
    assert not errors,errors;ctx.close()
    for lang,width in [('ug',320),('ug',390),('ar',390),('tr',390)]:
        ctx,p,errors,*_=setup(browser,lang,width)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),(lang,width)
        p.locator('#upload-doc-modal-btn').click();expect(p.get_by_role('dialog')).to_be_visible()
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),(lang,width)
        assert not errors,errors;ctx.close()
    browser.close()
 print('PASS knowledge deep: local save and exact source lines, minimal AI scope and references, stale request, edit, file validation, copy error, download, offline analysis, delete confirmation/persistence, 4 locale widths')
finally:server.shutdown()
