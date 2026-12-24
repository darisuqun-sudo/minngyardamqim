"""Tool 5: eight tabs, mock AI lifecycle, genuine worker/regex, safe HTML and downloads."""
import functools,http.server,json,os,threading,subprocess,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from browser_release_headers import ReleaseHeaderHandler
ROOT=Path(__file__).resolve().parents[1]
class Quiet(ReleaseHeaderHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
def setup(browser,lang='en',width=1440):
    ctx=browser.new_context(viewport={'width':width,'height':900},service_workers='allow',accept_downloads=True)
    ctx.add_init_script(f"if(window===window.top)localStorage.setItem('app_lang','{lang}')")
    calls=[];held=[];leaks=[];mode={'value':'good'}
    def route(r):
        if not r.request.url.startswith(origin+'/'):
            leaks.append(r.request.url);return r.abort()
        if r.request.url==origin+'/assets/isolated-runner-v1.html' and mode.get('runner_unsandboxed'):
            # Deliberately omit the sandbox header. The real parent must refuse
            # a same-origin ready message and never send any snippet.
            return r.fulfill(content_type='text/html',body="""<script>
                addEventListener('message',()=>{parent.__unsandboxedReceived=true});
                parent.postMessage({kind:'minng-runner-ready'},location.origin);
            </script>""")
        if r.request.url.startswith(origin+'/api/code/'):
            endpoint=r.request.url.split('/api/code/')[1];payload=r.request.post_data_json;calls.append((endpoint,payload))
            if endpoint=='generate':
                result={'title':'Draft fixture','code':'console.log(7);','language':payload.get('language','javascript'),'explanation':'Fixture explanation','timeComplexity':'O(1)','spaceComplexity':'O(1)','testCases':'console.assert(3+4===7);','bestPractices':['Review tests']}
            elif endpoint=='debug':result={'rootCause':'Fixture bug','fixedCode':'print(42)','changesSummary':['Fix stated issue'],'preventionTips':['Test locally']}
            elif endpoint=='explain':result={'summary':'Fixture explanation','lineByLine':[{'section':'line 1','explanation':'fixture'}],'dataStructuresAndPatterns':[],'suggestedImprovements':[],'timeAndSpaceComplexity':'O(1)'}
            elif endpoint=='convert':result={'convertedCode':'const n=2;','explanation':'Converted fixture','caveatsAndDifferences':['Review'], 'bestPractices':['Test']}
            elif endpoint=='sql-builder':result={'schemaSql':'CREATE TABLE example(id INT);','erdSummary':'One table','sampleQueries':[{'queryTitle':'Select','sql':'SELECT * FROM example;'}],'performanceTips':['Test']}
            elif endpoint=='regex':result={'pattern':'\\d+','flags':'','explanation':'Digits','tokenBreakdown':[{'token':'\\d','meaning':'digit'}],'sampleMatches':['12'],'sampleNonMatches':['x']}
            else:return r.fulfill(status=503,json={'error':'offline'})
            if mode['value']=='hold':held.append((r,result));return
            if mode['value']=='fail':return r.fulfill(status=503,json={'error':'offline'})
            return r.fulfill(json=result)
        if r.request.url.startswith(origin+'/api/'):return r.fulfill(status=503,json={'error':'offline'})
        if r.request.url==origin+'/sw.js':return r.fulfill(status=503,body='')
        return r.continue_()
    ctx.route('**/*',route)
    p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(origin+'/#/tools/codingStudio');expect(p.locator('#coding-studio-view')).to_be_visible()
    return ctx,p,errors,calls,held,mode,leaks
def tab(p,x):p.locator('[data-coding-tab="'+x+'"]').click()
try:
 with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or playwright.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx,p,errors,calls,held,mode,leaks=setup(browser)
    # AI result cannot attach to edited input.
    editor=p.locator('main textarea').first;editor.fill('Draft first input')
    mode['value']='hold';p.get_by_role('button',name='Generate Code Draft').click();p.wait_for_timeout(200)
    editor.fill('Draft second input')
    for r,result in held:
        try:r.fulfill(json=result)
        except Exception:pass
    held.clear();expect(p.get_by_text('Draft fixture',exact=True)).to_have_count(0)
    mode['value']='good';p.locator('main select').first.select_option('javascript');p.get_by_role('button',name='Generate Code Draft').click()
    expect(p.get_by_text('console.log(7);',exact=True)).to_be_visible()
    expect(p.get_by_text('console.assert(3+4===7);',exact=True)).to_be_visible()
    assert calls[-1][1]['prompt']=='Draft second input'
    with p.expect_download() as d:p.get_by_title('Download code').first.click()
    assert d.value.suggested_filename.endswith('.js') and Path(d.value.path()).read_text()=='console.log(7);'
    p.get_by_title('Open in runner').click();expect(p.locator('main textarea')).to_have_value('console.log(7);')
    p.locator('[data-runner-run]').click();expect(p.get_by_text('7',exact=True)).to_be_visible()
    p.get_by_role('button',name='Save to Notes').click()
    p.wait_for_function("()=>(JSON.parse(localStorage.getItem('app_notes')||'[]').some(n=>n.content==='console.log(7);'))")
    # Real isolated execution: bounded infinite loop, local page remains responsive.
    editor=p.locator('main textarea');editor.fill('while(true){}');p.locator('[data-runner-run]').click()
    expect(p.get_by_text('Execution timed out',exact=False)).to_be_visible(timeout=9000)
    editor.fill('console.log(6*7);');p.locator('[data-runner-run]').click();expect(p.get_by_text('42',exact=True)).to_be_visible()
    editor.fill('while(true){}');p.locator('[data-runner-run]').click();p.get_by_role('button',name='Stop',exact=True).click()
    expect(p.locator('[data-runner-run]')).to_be_enabled()
    editor.fill('console.log(typeof document); return fetch("https://invalid.example/blocked").then(()=> "unexpected").catch(()=> "blocked");')
    p.locator('[data-runner-run]').click();expect(p.get_by_text('blocked',exact=True)).to_be_visible()
    expect(p.get_by_text('undefined',exact=True)).to_be_visible()
    assert not any('invalid.example' in url for url in leaks),leaks
    editor.fill('console.log(typeof document); try { indexedDB.open("runner-fixture"); console.log("unexpected storage") } catch(e) { console.log("opaque storage") } return fetch('+json.dumps(origin+'/api/runner-fixture')+').then(()=> "unexpected network").catch(()=> "blocked same origin");')
    p.locator('[data-runner-run]').click();expect(p.get_by_text('blocked same origin',exact=True)).to_be_visible()
    expect(p.get_by_text('opaque storage',exact=True)).to_be_visible()
    assert not p.locator('iframe[src="/assets/isolated-runner-v1.html"]').count()
    mode['runner_unsandboxed']=True
    editor.fill('console.log("must not reach unsandboxed document");')
    p.locator('[data-runner-run]').click()
    expect(p.get_by_text('Execution timed out or the sandbox did not respond.',exact=False)).to_be_visible(timeout=9000)
    assert not p.evaluate('Boolean(window.__unsandboxedReceived)')
    mode['runner_unsandboxed']=False


    # Python is explicitly local-only; the JS draft persists across language switching.
    p.get_by_role('button',name='🐍 Python').click();expect(p.locator('[data-runner-run]')).to_be_disabled()
    expect(p.locator('[data-python-local-only]')).to_be_visible()
    p.get_by_role('button',name='🌐 HTML/Web').click()
    editor.fill('<h1>Static test</h1><script>document.body.innerHTML="BAD";fetch("https://invalid.example/script")</script><img src="https://invalid.example/remote"><meta http-equiv="refresh" content="0;url=https://invalid.example/nav"><a href="https://invalid.example/link">link</a>')
    expect(p.frame_locator('iframe[title="Live Web Sandbox"]').get_by_text('Static test')).to_have_count(0)
    p.locator('[data-runner-run]').click()
    frame=p.frame_locator('iframe[title="Live Web Sandbox"]');expect(frame.get_by_role('heading',name='Static test')).to_be_visible()
    expect(frame.get_by_text('BAD',exact=True)).to_have_count(0);expect(frame.locator('img')).not_to_have_attribute('src','https://invalid.example/remote')
    assert not any('invalid.example' in url for url in leaks),leaks
    # Other AI tabs are independent and actually receive selected inputs.
    tab(p,'debug');p.locator('[data-coding-request=debug]').click();expect(p.get_by_text('print(42)',exact=True)).to_be_visible()
    tab(p,'explain');p.get_by_label('Explain language').select_option('python')
    p.get_by_role('button',name='Explain Step-by-Step',exact=True).click();expect(p.get_by_text('Fixture explanation',exact=True)).to_be_visible()
    assert calls[-1][1]['language']=='python'
    tab(p,'convert');p.locator('[data-coding-request=convert]').click();expect(p.get_by_text('const n=2;',exact=True)).to_be_visible()
    tab(p,'database');p.locator('[data-coding-request=database]').click();expect(p.get_by_text('CREATE TABLE example(id INT);',exact=True)).to_be_visible()
    tab(p,'regex')
    p.get_by_label('Regex pattern',exact=True).fill('\\d+')
    p.get_by_label('Flags',exact=True).fill('g')
    p.locator('main textarea').nth(1).fill('a12 b34')
    p.locator('[data-regex-test]').click();expect(p.locator('[data-regex-output]')).to_be_visible()
    assert json.loads(p.locator('[data-regex-output]').inner_text())==[{'index':1,'text':'12'},{'index':5,'text':'34'}]
    p.get_by_label('Regex pattern',exact=True).fill('[');p.locator('[data-regex-test]').click();expect(p.locator('[data-regex-output]')).to_contain_text('Invalid regular expression')
    p.get_by_label('Regex pattern',exact=True).fill('(a+)+$');p.locator('main textarea').nth(1).fill('a'*30+'!')
    p.locator('[data-regex-test]').click();expect(p.locator('[data-regex-output]')).to_be_visible(timeout=9000);assert 'timed out' in p.locator('[data-regex-output]').inner_text() or p.locator('[data-regex-output]').inner_text()=='[]'
    p.locator('[data-coding-request=regex]').click()
    p.get_by_role('button',name='Use generated pattern').click()
    expect(p.get_by_label('Flags',exact=True)).to_have_value('')
    tab(p,'templates');expect(p.get_by_text('Python: Word Count',exact=True)).to_be_visible()
    expect(p.get_by_text('Python 3.12 AI Voice Scribe',exact=True)).to_have_count(0)
    template=p.get_by_text('Python: Word Count',exact=True).locator('xpath=../..')
    with p.expect_download() as d:template.get_by_role('button',name='Download code').click()
    result=subprocess.run([sys.executable,str(d.value.path())],capture_output=True,text=True)
    assert result.returncode==0 and result.stdout.strip()=='2',result.stderr
    assert not errors,errors;ctx.close()
    for lang,width in [('ug',320),('ug',390),('ar',390),('tr',390)]:
       ctx,p,errors,*_=setup(browser,lang,width)
       for key in ['generate','runner','regex','templates']:
          tab(p,key)
          assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+2'),(lang,width,key)
       assert not errors,errors;ctx.close()
    browser.close()
 print('PASS coding deep: stale AI, 8 tabs, drafts/test download, notes, worker result and timeout/stop/no network, Python local, explicit static HTML, real Regex, four responsive locales')
finally:server.shutdown()
