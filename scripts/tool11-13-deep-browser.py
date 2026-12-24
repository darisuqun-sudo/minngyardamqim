"""Real UI regressions for Web Reader, Blueprint, Analytics using synthetic payloads only."""
import functools, http.server, json, os, pathlib, sys, threading
from datetime import date
from playwright.sync_api import sync_playwright, expect

dist = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'dist').resolve()
from browser_release_headers import ReleaseHeaderHandler
class Static(ReleaseHeaderHandler):
    def log_message(self, *_args): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Static, directory=str(dist)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:'+str(server.server_port)
seed = {'app_tasks':[{'id':'fixture-task','title':'private-task-title','completed':True,'priority':'medium','category':'dev','createdAt':date.today().isoformat(),'estimatedMinutes':30}],
        'app_transactions':[{'id':'income1','title':'private-transaction-title','type':'income','amount':0.10,'date':date.today().isoformat(),'category':'salary'},{'id':'income2','title':'private-transaction-title2','type':'income','amount':0.20,'date':date.today().isoformat(),'category':'salary'}]}
mock = r"""
if(!localStorage.getItem('fixture_1113')) {
  localStorage.setItem('fixture_1113','1');
  localStorage.setItem('app_lang','en');
  for (const [k,v] of Object.entries(SEED)) localStorage.setItem(k,JSON.stringify(v));
}
window.deepCalls = [];
const originalFetch=window.fetch.bind(window);
window.fetch=(input,init)=>{
  const url=input instanceof Request?input.url:String(input);
  if (!/\/api\/(analyze-web-article|generate-plan|generate-analytics-insights)$/.test(url)) return originalFetch(input,init);
  return new Promise(resolve => {
    window.deepCalls.push({route:url.split('/api/')[1],data:JSON.parse(init.body),signal:init.signal,
      response:(payload,status=200)=>resolve(new Response(JSON.stringify(payload),{status,headers:{'content-type':'application/json'}}))});
  });
}
""".replace('SEED',json.dumps(seed))
def article(title):
    return {'originalTitle':title,'readingTimeMin':1,'tldr':'Synthetic excerpt','keyTakeaways':['Synthetic reader insight'],'inDepthSummary':'Fixture text','actionItems':['Review test'],'translations':{'ar':'ملخص'},'tags':['Tag one']}
def audit(value):
    return {'productivityScore':51,'strengths':[],'opportunities':[],'recommendations':['Fixture action'],'insightsMarkdown':value}
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
        ctx=browser.new_context(viewport={'width':390,'height':900},service_workers='block')
        ctx.add_init_script(mock)
        external=[]
        def route(r):
            url=r.request.url
            if not url.startswith(base+'/'):
                external.append(url);return r.abort()
            if '/api/' not in url: return r.continue_()
            if url.endswith('/api/account/session') or url.endswith('/api/account/vault'):return r.fulfill(json={'configured':False,'account':None})
            if url.endswith('/api/site-config'):return r.fulfill(json={'announcement':''})
            return r.fulfill(status=503,json={'error':'Offline fixture'})
        ctx.route('**/*',route)
        page=ctx.new_page();errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
        page.set_default_timeout(8000)
        def nav(name):
            page.goto(base+'/#/tools/'+name,wait_until='domcontentloaded')
            page.locator('main').wait_for()
        def count(): return page.evaluate('window.deepCalls.length')
        def call(index):
            page.wait_for_function('(i)=>window.deepCalls.length>i',arg=index)
            return page.evaluate('(i)=>window.deepCalls[i].data',index)
        def respond(index,payload,status=200):
            page.evaluate('([i,payload,status])=>window.deepCalls[i].response(payload,status)',[index,payload,status])
            page.wait_for_timeout(100)
        def cancelled(index):
            page.wait_for_function('(i)=>window.deepCalls[i].signal.aborted',arg=index)
        def stored(key):
            return page.evaluate("(key)=>JSON.parse(window.IntilAccountVault.storage.getItem(key)||'[]')",key)
        def no_overflow():
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        # 11: embedded credentials are not accepted, local source URL is never sent.
        nav('webReader'); source=page.locator('#web-article-url-input');text=page.locator('#web-article-text')
        source.fill('https://user:secret@example.invalid/private');text.fill('Synthetic pasted excerpt')
        page.locator('#analyze-article-btn').click();page.get_by_role('alert').wait_for()
        assert count()==0
        source.fill('https://example.invalid/source?private-reference=local')
        page.locator('#analyze-article-btn').click()
        request=call(0)
        assert request=={'articleText':'Synthetic pasted excerpt','language':'en'},request
        respond(0,article('First article'))
        page.get_by_role('heading',name='First article').last.wait_for()
        assert stored('app_web_articles')[0]['url'].endswith('private-reference=local')
        page.get_by_title('Save to Knowledge Vault').click()
        expect(page.get_by_title('Save to Knowledge Vault')).to_be_disabled()
        assert len(stored('app_knowledge_docs'))==1
        page.get_by_role('button',name='Push to Tasks',exact=True).click()
        expect(page.get_by_role('button',name='Added!',exact=True)).to_be_disabled()
        text.fill('Another synthetic excerpt');page.locator('#analyze-article-btn').click()
        call(1);respond(1,article('Second article'))
        page.get_by_role('heading',name='Second article').last.wait_for()
        first=page.get_by_role('button').filter(has_text='First article')
        first.focus();first.press('Enter');expect(first).to_have_attribute('aria-pressed','true')
        page.get_by_role('button',name='ar',exact=True).click()
        expect(page.get_by_text('ملخص',exact=True)).to_have_attribute('dir','rtl')
        page.get_by_role('button',name='Delete article').click()
        expect(page.get_by_role('heading',name='Second article').last).to_be_visible()
        assert [item['originalTitle'] for item in stored('app_web_articles')]==['Second article']
        no_overflow()
        print('PASS #11 local-only source, credential rejection, keyboard selection, transfer double-click protection, RTL synopsis and deletion fallback',flush=True)
        # 12: actual roadmap toggle persisted across reload, never display old AI response after edit.
        nav('blueprint');page.get_by_role('button',name='Phase Roadmap',exact=False).click()
        checkbox=page.get_by_role('checkbox').first
        expect(checkbox).to_be_checked()
        checkbox.focus();checkbox.press('Space');expect(checkbox).not_to_be_checked()
        assert stored('app_roadmap_phases')[0]['tasks'][0]['done'] is False
        page.reload();page.get_by_role('button',name='Phase Roadmap',exact=False).click()
        expect(page.get_by_role('checkbox').first).not_to_be_checked()
        page.get_by_role('button',name='Architecture Templates').click()
        page.get_by_role('button',name='Generate with AI').click()
        idea=page.locator('#blueprint-project-idea');submit=page.locator('form button[type=submit]')
        idea.fill('First idea');submit.click()
        assert call(0)['language']=='en'
        idea.fill('Second idea');cancelled(0);submit.click()
        assert call(1)['projectIdea']=='Second idea'
        respond(0,{'planMarkdown':'# Stale plan'});expect(submit).to_be_disabled()
        respond(1,{'planMarkdown':'# Current plan\n\n![Remote tracker](https://example.invalid/track.gif)'})
        expect(page.get_by_role('heading',name='Current plan')).to_be_visible()
        assert not any('track.gif' in url for url in external)
        assert not page.locator('main').get_by_role('heading',name='Stale plan').count()
        submit.click();call(2);respond(2,{'error':'fixture failure'},503)
        expect(page.get_by_role('heading',name='Current plan')).to_be_visible()
        page.locator('#blueprint-target-platform').select_option('Desktop Application')
        expect(page.get_by_role('heading',name='Current plan')).to_have_count(0)
        submit.click();call(3)
        page.set_viewport_size({'width':1280,'height':900})
        page.locator('#lang-selector-btn').click();page.get_by_text('Uyghur',exact=True).click();cancelled(3)
        respond(3,{'planMarkdown':'# Old-language plan'})
        submit.click();assert call(4)['language']=='ug'
        respond(4,{'planMarkdown':'# يېڭى پىلان'});page.get_by_role('heading',name='يېڭى پىلان').wait_for()
        no_overflow()
        page.locator('#lang-selector-btn').click();page.locator('#lang-selector-btn').locator('..').get_by_role('button').filter(has_text='English').click()
        page.set_viewport_size({'width':390,'height':900})
        print('PASS #12 roadmap visual and saved progress, keyboard, stale input/language abort, exact locale, remote-image suppression, same-input retry retention',flush=True)
        # 13: default privacy, explicit aggregate opt-in, stale period or finance response ignored.
        nav('analytics');page.reload();button=page.locator('#generate-ai-audit-btn')
        button.click();data=call(0)
        assert data['includeFinance'] is False and 'totalIncome' not in data['metrics']
        assert 'private-task-title' not in json.dumps(data)
        page.locator('#analytics-period-month-btn').click();cancelled(0)
        button.click();assert call(1)['period']=='month'
        respond(0,audit('Stale week report'));expect(button).to_be_disabled()
        respond(1,audit('Current month report'));page.get_by_text('Current month report',exact=True).wait_for()
        opt=page.get_by_role('checkbox',name='Include total income and expense in the AI audit')
        opt.check();expect(page.get_by_text('Current month report',exact=True)).to_have_count(0)
        button.click();data=call(2);assert data['includeFinance'] is True and data['metrics']['totalIncome']==0.3
        assert 'private-transaction-title' not in json.dumps(data)
        opt.uncheck();cancelled(2);respond(2,audit('Stale financial report'))
        expect(page.get_by_text('Stale financial report',exact=True)).to_have_count(0)
        button.click();call(3);respond(3,audit('Fresh report'));page.get_by_text('Fresh report',exact=True).wait_for()
        button.click();call(4);respond(4,{'error':'fixture failure'},503)
        page.get_by_role('alert').wait_for();expect(page.get_by_text('Fresh report',exact=True)).to_be_visible()
        no_overflow()
        assert not errors, errors
        print('PASS #13 opt-in exact financial totals, summary-only request, stale period/opt-in cancellation, same-snapshot retry retention, responsive layout',flush=True)
        browser.close()
finally:
    server.shutdown()
