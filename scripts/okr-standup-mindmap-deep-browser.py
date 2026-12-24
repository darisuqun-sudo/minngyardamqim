"""Synthetic-only deep regression for #14–16. No external calls, account data or live AI."""
import functools, http.server, json, os, pathlib, threading
from datetime import date,timedelta
from playwright.sync_api import sync_playwright, expect

ROOT=pathlib.Path(__file__).resolve().parents[1]
DIST=pathlib.Path(os.getenv('INTIL_AUDIT_DIST', ROOT/'dist'))
CHROMIUM=os.getenv('CHROMIUM_PATH','/tmp/chromium')
from browser_release_headers import ReleaseHeaderHandler
class QuietHandler(ReleaseHeaderHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(QuietHandler,directory=str(DIST)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin='http://127.0.0.1:'+str(server.server_address[1])
today=date.today().isoformat()
past=(date.today()-timedelta(days=1)).isoformat()
basegoal={'id':'legacy-okr','title':'Legacy goal','objective':'Retain legacy records','category':'learning','quarter':'Q4','dueDate':today,'createdAt':today,'status':'on-track','keyResults':[{'id':'legacy-kr','title':'Legacy result','currentValue':0,'targetValue':10,'unit':'pages','progressPercentage':0,'milestones':[{'id':'legacy-m','title':'Old milestone','completed':False}]}]}
seed={'app_okr_goals':[basegoal],'app_standup_history':[],'app_mind_maps':[],
      'app_tasks':[{'id':'today-task','title':'Finished today','completed':True,'completedAt':today,'createdAt':today,'category':'dev','priority':'medium'},
                   {'id':'old-task','title':'Finished yesterday','completed':True,'completedAt':past,'createdAt':past,'category':'dev','priority':'medium'},
                   {'id':'pending-task','title':'Pending fixture','completed':False,'createdAt':today,'category':'planning','priority':'low'}],
      'app_habits':[], 'app_events':[]}
# Fake transport deliberately ignores abort and returns late, proving the independent identity guard.
init="""
localStorage.setItem('app_lang','en');
if(!localStorage.getItem('deep_fixture_seed')) {
  localStorage.setItem('deep_fixture_seed','1');
  for(const [key,value] of Object.entries(SEED)) localStorage.setItem(key,JSON.stringify(value));
}
window.__deepMock=[];
const original=window.fetch.bind(window);
window.fetch=(input,init)=>{
  if(['/api/generate-okr-breakdown','/api/generate-standup','/api/generate-mindmap'].includes(String(input))) {
    return new Promise(resolve=>{window.__deepMock.push({
      path:String(input), signal:init.signal, body:JSON.parse(init.body),
      respond:(result)=>resolve(new Response(JSON.stringify(result),{status:200,headers:{'Content-Type':'application/json'}}))
    })});
  }
  return original(input,init);
}
""".replace('SEED',json.dumps(seed))

def route(r):
    if not r.request.url.startswith(origin+'/'): return r.abort()
    if '/api/account/session' in r.request.url or '/api/account/vault' in r.request.url:
        return r.fulfill(status=200,json={'configured':False,'account':None})
    if '/api/' in r.request.url: return r.fulfill(status=503,json={'error':'synthetic failure'})
    return r.continue_()

with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROMIUM,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'],headless=True)
    c=b.new_context(viewport={'width':390,'height':900},service_workers='block',accept_downloads=True)
    c.add_init_script(init);c.route('**/*',route)
    page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    def nav(tool):
        page.goto(origin+'/#/tools/'+tool)
        page.locator('main').wait_for()
    def store(key):
        return page.evaluate("(key)=>JSON.parse(window.IntilAccountVault.storage.getItem(key)||'[]')",key)
    def wait_count(key,count):
        page.wait_for_function("([key,count])=>JSON.parse(window.IntilAccountVault.storage.getItem(key)||'[]').length===count",arg=[key,count])
    def request(count):
        page.wait_for_function("(n)=>window.__deepMock.length===n",arg=count)
    def deliver(index,data):
        page.evaluate("([i,data])=>window.__deepMock[i].respond(data)",[index,data])
        page.wait_for_timeout(150)
    def aborted(index):
        assert page.evaluate("(index)=>window.__deepMock[index].signal.aborted",index),index
    def body(index):
        return page.evaluate("(index)=>window.__deepMock[index].body",index)
    def no_overflow():
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),page.evaluate("document.documentElement.scrollWidth")
    def okr(label,day=today):
        return {'title':label,'objective':'provider objective','dueDate':day,'keyResults':[{'title':'Read','targetValue':1,'unit':'books','milestones':[{'title':'Start'}]}]}

    # #14 no network manual goal, validates positive target and date.
    nav('okrGoals')
    page.get_by_role('button',name='Create goal manually').click()
    dlg=page.get_by_role('dialog')
    dlg.locator('#okr-objective-input').fill('Manual target')
    dlg.get_by_role('textbox',name='Key result').fill('Fraction')
    dlg.get_by_role('spinbutton',name='Target value').fill('0')
    dlg.get_by_role('textbox',name='Unit').fill('units')
    dlg.get_by_role('textbox',name='Milestone (optional)').fill('Practice fixture')
    dlg.get_by_role('button',name='Save goal').click();expect(dlg.get_by_role('alert')).to_be_visible()
    assert store('app_okr_goals')==[basegoal]
    dlg.get_by_role('spinbutton',name='Target value').fill('1')
    dlg.get_by_role('button',name='Save goal').click();wait_count('app_okr_goals',2)
    assert page.evaluate('window.__deepMock.length')==0
    item=store('app_okr_goals')[0];card=page.locator('#okr-card-'+item['id'])
    card.get_by_role('spinbutton',name='Measured current value: Fraction').fill('0.29')
    card.get_by_role('spinbutton',name='Measured current value: Fraction').press('Enter')
    expect(card.get_by_text('29%',exact=True).first).to_be_visible()
    transfer=card.get_by_title('Add to Tasks list')
    transfer.click()
    expect(transfer).to_be_disabled();wait_count('app_tasks',4)
    page.reload();expect(page.get_by_title('Add to Tasks list').first).to_be_visible()
    card=page.locator('#okr-card-'+item['id'])
    expect(card.get_by_title('Add to Tasks list')).to_be_disabled()
    assert len([x for x in store('app_tasks') if x.get('okrMilestoneSource')])==1
    card.get_by_title('Delete Goal').click();card.get_by_role('button',name='Cancel',exact=True).click()
    assert len(store('app_okr_goals'))==2
    card.get_by_title('Delete Goal').click();card.get_by_role('button',name='Confirm delete goal').click();wait_count('app_okr_goals',1)
    assert store('app_okr_goals')==[basegoal]

    page.locator('#open-ai-okr-modal-btn').click()
    page.locator('#okr-objective-input').fill('First stale request')
    page.locator('#submit-generate-okr-btn').click();request(1)
    page.locator('#okr-objective-input').fill('Correct second request');aborted(0)
    page.locator('#submit-generate-okr-btn').click();request(2)
    deliver(0,okr('Stale goal'));expect(page.locator('#submit-generate-okr-btn')).to_be_disabled()
    assert store('app_okr_goals')==[basegoal]
    assert body(1)['objective']=='Correct second request'
    deliver(1,okr('Invalid date','2026-02-31'));expect(page.get_by_role('dialog').get_by_role('alert')).to_be_visible()
    assert store('app_okr_goals')==[basegoal]
    page.locator('#submit-generate-okr-btn').click();request(3)
    page.get_by_role('dialog').get_by_role('button',name='Cancel').click();aborted(2)
    deliver(2,okr('Cancelled goal'));assert store('app_okr_goals')==[basegoal]
    page.locator('#open-ai-okr-modal-btn').click()
    page.locator('#okr-objective-input').fill('User objective')
    page.locator('#submit-generate-okr-btn').click();request(4)
    deliver(3,okr('Accepted goal'));wait_count('app_okr_goals',2)
    assert store('app_okr_goals')[0]['objective']=='User objective'
    no_overflow()
    print('PASS #14 manual goal offline/invalid input, decimal progress, idempotent task after reload, delete confirmation, stale/invalid/cancelled AI, correct snapshot',flush=True)

    # #15: local reports never call AI; historic same-day versions are retained.
    nav('standup')
    page.get_by_label('Personal Notes').fill('First private note')
    page.get_by_role('button',name='Tired',exact=True).click()
    page.get_by_role('button',name='Save local report').click();wait_count('app_standup_history',1)
    record=store('app_standup_history')[0]
    assert 'Finished today' in record['reportMarkdown'] and 'Finished yesterday' not in record['reportMarkdown']
    assert 'First private note' in record['reportMarkdown'] and record['mood']=='tired'
    assert page.evaluate('window.__deepMock.length')==4
    page.get_by_label('Personal Notes').fill('Second private note')
    page.get_by_role('button',name='Save local report').click();wait_count('app_standup_history',2)
    assert store('app_standup_history')[1]==record
    page.get_by_role('button',name='Generate AI Standup').click();request(5)
    page.get_by_label('Personal Notes').fill('AI edited note');aborted(4)
    deliver(4,{'reportMarkdown':'Cancelled report','motivationalQuote':'Fixture'});assert len(store('app_standup_history'))==2
    page.get_by_role('button',name='Generate AI Standup').click();request(6)
    assert body(5)['userNotes']=='AI edited note'
    assert body(5)['completedTasks']==['Finished today']
    deliver(5,{'reportMarkdown':'Bogus','motivationalQuote':{'malformed':True}})
    expect(page.get_by_role('alert')).to_be_visible();assert len(store('app_standup_history'))==2
    page.get_by_role('button',name='Generate AI Standup').click();request(7)
    deliver(6,{'reportMarkdown':'Current synthetic report','motivationalQuote':'Fixture quote'})
    wait_count('app_standup_history',3)
    assert len({v['id'] for v in store('app_standup_history')})==3
    page.reload();expect(page.get_by_text('Current synthetic report',exact=True)).to_be_visible()
    assert store('app_standup_history')[-1]==record
    print('PASS #15 factual local path (no AI request), same-day versions retained/reload, late aborted AI/invalid response, explicit fresh snapshot',flush=True)

    # #16 map editing remains stable across state changes; map choice/input cancellation.
    nav('mindmap')
    topic=page.get_by_role('textbox',name='Map topic')
    topic.fill('Manual tree');page.get_by_role('button',name='Create blank map').click();wait_count('app_mind_maps',1)
    page.get_by_role('button',name='Add child node').first.click()
    page.get_by_role('button',name='Edit node').nth(1).click()
    page.get_by_label('Node label').fill('ئۆگــــىنىش')
    page.get_by_label('Node description').fill('Private description')
    # Updating a distinct top-level state used to remount all nested nodes.
    page.get_by_title('Zoom In').click()
    expect(page.get_by_label('Node label')).to_have_value('ئۆگــــىنىش')
    expect(page.get_by_label('Node description')).to_have_value('Private description')
    page.get_by_role('button',name='Save node').click()
    page.get_by_role('button',name='Collapse branches').click()
    expect(page.get_by_text('ئۆگــــىنىش',exact=True)).not_to_be_visible()
    page.get_by_label('Filter nodes').fill('  ئۆگىنىش  ')
    expect(page.get_by_text('Matching nodes: 1',exact=True)).to_be_visible()
    expect(page.get_by_text('ئۆگــــىنىش',exact=True)).to_be_visible()
    page.get_by_label('Filter nodes').fill('')
    page.get_by_role('button',name='Expand branches').click()
    page.get_by_role('button',name='Delete node').click()
    page.get_by_role('button',name='Cancel delete').click()
    assert len(store('app_mind_maps')[0]['root']['children'])==1
    with page.expect_download() as dl: page.get_by_role('button',name='Export MD').click()
    assert 'Private description' in pathlib.Path(dl.value.path()).read_text()
    topic.fill('Stale map');topic.press('Enter');request(1)
    topic.fill('Fresh map');aborted(0);topic.press('Enter');request(2)
    deliver(0,{'root':{'id':'x','label':'Stale root'}})
    assert len(store('app_mind_maps'))==1
    deliver(1,{'root':{'id':'duplicated','label':'Test map','children':[{'id':'duplicated','label':'Child one'},{'id':'duplicated','label':'Child two'}]}})
    wait_count('app_mind_maps',2)
    result=store('app_mind_maps')[0]
    assert result['topic']=='Fresh map'
    assert len({result['root']['id'],*[n['id'] for n in result['root']['children']]})==3
    topic.fill('Discard after selecting other');topic.press('Enter');request(3)
    page.get_by_role('button',name='Manual tree').click();aborted(2)
    deliver(2,{'root':{'id':'x','label':'Discarded root'}})
    assert len(store('app_mind_maps'))==2
    # Whole map/branch deletion explicit. Existing unrelated map remains.
    page.get_by_role('button',name='Delete node').click();page.get_by_role('button',name='Confirm delete node').click()
    page.wait_for_function("()=>(JSON.parse(window.IntilAccountVault.storage.getItem('app_mind_maps')).find(x=>x.title==='Manual tree').root.children.length===0)")
    page.reload();assert len(store('app_mind_maps'))==2
    print('PASS #16 manual map and descriptions, parent rerender edit retention, normalized collapsed search, export, stale topic/map requests, unique IDs, deletion/reload',flush=True)
    assert not errors,errors
    # 320px populated, RTL and modal layout; no external requests or page errors.
    page.set_viewport_size({'width':1440,'height':900})
    page.locator('#lang-selector-btn').click();page.get_by_role('button',name='ئۇيغۇرچە Uyghur').click()
    page.set_viewport_size({'width':320,'height':780})
    nav('okrGoals');page.locator('#open-ai-okr-modal-btn').click()
    no_overflow()
    expect(page.get_by_role('dialog')).to_be_visible()
    assert page.get_by_role('dialog').evaluate("(el)=>el.scrollHeight>=el.clientHeight")
    page.keyboard.press('Escape')
    nav('standup');expect(page.locator('#standup-main-container')).to_be_visible();no_overflow()
    nav('mindmap');expect(page.locator('#mindmap-main-container')).to_be_visible();no_overflow()
    assert page.locator('#mindmap-main-container').get_attribute('dir')=='rtl'
    assert not errors,errors
    print('PASS #14–16 populated 320px RTL and mobile modal, no JS errors',flush=True)
    c.close();b.close()
server.shutdown()
