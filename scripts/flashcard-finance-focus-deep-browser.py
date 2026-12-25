"""Local-only browser regression for tools 17–19; no real providers, no private records."""
import functools, http.server, json, os, pathlib, threading, urllib.parse
from playwright.sync_api import sync_playwright, expect, Error

ROOT=pathlib.Path(__file__).resolve().parents[1]
DIST=pathlib.Path(os.getenv('INTIL_AUDIT_DIST',ROOT/'dist'))
CHROMIUM=os.environ.get('CHROMIUM_PATH','/tmp/chromium')
from browser_release_headers import ReleaseHeaderHandler
class Quiet(ReleaseHeaderHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(DIST)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_address[1]}'

def stored(page,key):
    return page.evaluate("(key)=>JSON.parse(window.IntilAccountVault.storage.getItem(key)||'[]')",key)
def goto(page,slug):
    page.goto(origin+'/#/tools/'+slug)
    expect(page.locator('main')).to_be_visible()
    page.wait_for_timeout(250)
def btn(page,label):
    return page.get_by_role('button',name=label,exact=True)
def click(page,label):
    btn(page,label).click()
def no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
def flush_late(route,data,page):
    try: route.fulfill(status=200,json=data)
    except Error: pass  # An aborted fetch may have released the route.
    page.wait_for_timeout(220)

deck={'deckTitle':'Fixture deck','cards':[{'front':'Fixture Q','back':'Fixture A'}],'quizzes':[{'question':'2+2?','options':['4','5'],'correctIndex':0,'explanation':'Arithmetic.'}]}
advice={'advice':'Fresh budget summary','actionableTips':['Budget tip']}
focus={'result':'Fresh synthetic AI result'}

with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROMIUM,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
    c=b.new_context(viewport={'width':390,'height':900},service_workers='block')
    c.add_init_script("localStorage.setItem('app_lang','en')")
    held={};requests=[];hold=set()
    def dispatch(r):
        if not r.request.url.startswith(origin+'/'):return r.abort()
        path=urllib.parse.urlparse(r.request.url).path
        if path in ('/api/account/vault','/api/account/session'):return r.fulfill(status=200,json={'configured':True,'account':None})
        if not path.startswith('/api/'):return r.continue_()
        name=path.removeprefix('/api/')
        requests.append((name,r.request.post_data_json))
        if name in hold:held[name]=r;return
        return r.fulfill(status=200,json={'generate-flashcards':deck,'finance-advisor':advice,'ai-tool':focus}.get(name,{'error':'synthetic offline'}))
    c.route('**/*',dispatch);page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    # #17 cancel an in-flight deck, verify no creation; change topic while pending.
    goto(page,'flashcards')
    before=stored(page,'app_flashcard_decks')
    hold.add('generate-flashcards');click(page,'Generate AI Deck')
    topic=page.get_by_label('Topic or Subject:')
    topic.fill('Cancel this synthetic deck');click(page,'Generate')
    page.wait_for_timeout(200);assert 'generate-flashcards' in held
    click(page,'Cancel');flush_late(held.pop('generate-flashcards'),deck,page)
    assert stored(page,'app_flashcard_decks')==before
    click(page,'Generate AI Deck');topic.fill('Old topic');click(page,'Generate')
    page.wait_for_timeout(200);assert 'generate-flashcards' in held
    topic.fill('New topic');flush_late(held.pop('generate-flashcards'),deck,page)
    expect(topic).to_have_value('New topic')
    assert stored(page,'app_flashcard_decks')==before
    hold.clear();click(page,'Generate');expect(btn(page,'Fixture deck 1')).to_be_visible()
    assert len(stored(page,'app_flashcard_decks'))==len(before)+1
    assert requests[-1][1]['topic']=='New topic'
    page.reload();expect(btn(page,'Fixture deck 1')).to_be_visible()
    click(page,'Delete deck');click(page,'Cancel')
    assert len(stored(page,'app_flashcard_decks'))==len(before)+1
    click(page,'Delete deck');click(page,'Confirm delete deck')
    assert stored(page,'app_flashcard_decks')==before
    print('PASS #17 abandoned and superseded generation cannot save, fresh request saves and reload persists, guarded deletion',flush=True)
    # #18 no accidental finance data exposure, exact decimal sum, stale analysis and delete confirmation.
    goto(page,'financeAndHabits');click(page,'💰 Budget & Cash Flow')
    expect(btn(page,'AI Wealth & Budget Coach')).to_be_disabled()
    def add_tx(title,amount,note=''):
        click(page,'Log Transaction')
        page.get_by_label('Description / Title').fill(title)
        page.get_by_label('Amount ($)').fill(amount)
        page.get_by_label('Note (optional)').fill(note)
        click(page,'Save Transaction');expect(page.get_by_text(title,exact=True)).to_be_visible()
    add_tx('private paycheck alias','0.10','private medical details')
    add_tx('private supplier identity','0.20')
    expect(page.get_by_text('$0.30',exact=True)).to_be_visible()
    click(page,'Add budget')
    page.get_by_label('Category',exact=True).select_option('software')
    page.get_by_label('Monthly limit ($)').fill('0.001')
    click(page,'Save budget');expect(page.get_by_role('alert')).to_contain_text('Enter a valid amount')
    page.get_by_label('Monthly limit ($)').fill('0.25');click(page,'Save budget')
    goal=page.locator('[data-budget-goal]')
    expect(goal.get_by_text('$0.30 / $0.25',exact=True)).to_be_visible()
    expect(goal.get_by_text('Over budget: $0.05',exact=True)).to_be_visible()
    click(page,'Edit budget: software');page.get_by_label('Monthly limit ($)').fill('0.50');click(page,'Save budget')
    expect(goal.get_by_text('Remaining: $0.20',exact=True)).to_be_visible()
    click(page,'Add budget');page.get_by_label('Category',exact=True).select_option('software')
    page.get_by_label('Monthly limit ($)').fill('1');click(page,'Save budget');expect(page.get_by_role('alert')).to_contain_text('already exists')
    click(page,'Cancel')
    assert len(stored(page,'app_budget_goals'))==1
    hold.add('finance-advisor');click(page,'AI Wealth & Budget Coach')
    page.wait_for_timeout(200);assert 'finance-advisor' in held
    payload=requests[-1][1];assert payload['transactions']==[{'category':'software','type':'expense','amount':'0.30'}],payload
    assert 'private' not in json.dumps(payload).lower()
    assert payload['budgetGoals'][0]['spent']=='0.30' and payload['budgetGoals'][0]['monthlyLimit']=='0.50'
    assert 'id' not in payload['budgetGoals'][0]
    assert all(set(row)=={'category','type','amount'} for row in payload['transactions'])
    add_tx('new record','0.01');flush_late(held.pop('finance-advisor'),advice,page)
    expect(page.get_by_text(advice['advice'],exact=True)).not_to_be_visible()
    hold.clear();click(page,'AI Wealth & Budget Coach');expect(page.get_by_text(advice['advice'],exact=True)).to_be_visible()
    click(page,'Delete: new record');click(page,'Cancel')
    expect(page.get_by_text('new record',exact=True)).to_be_visible()
    click(page,'Delete: new record');click(page,'Confirm delete')
    expect(page.get_by_text('new record',exact=True)).not_to_be_visible()
    expect(page.get_by_text(advice['advice'],exact=True)).not_to_be_visible()
    page.reload();click(page,'💰 Budget & Cash Flow')
    assert len(stored(page,'app_transactions'))==2
    expect(page.get_by_text('$0.30',exact=True)).to_be_visible()
    expect(page.locator('[data-budget-goal]').get_by_text('Remaining: $0.20',exact=True)).to_be_visible()
    click(page,'Delete: Monthly budgets software');click(page,'Cancel');assert len(stored(page,'app_budget_goals'))==1
    click(page,'Delete: Monthly budgets software');click(page,'Confirm delete')
    assert stored(page,'app_budget_goals')==[] and len(stored(page,'app_transactions'))==2
    print('PASS #18 cents, local persistence, explicit data scope and sanitized only aggregate payload, stale response suppression, monthly budget CRUD/duplicate/validation, separate guarded deletion',flush=True)
    # #19 no late result after cancellation, exact note content and path; repeated subsecond pause.
    goto(page,'focus');input=page.get_by_label('AI tool input');input.fill('Old private fixture')
    hold.add('ai-tool');click(page,'Process with AI');page.wait_for_timeout(200);assert 'ai-tool' in held
    click(page,'Cancel request');input.fill('New synthetic request')
    flush_late(held.pop('ai-tool'),focus,page)
    expect(page.get_by_text(focus['result'],exact=True)).not_to_be_visible()
    hold.clear();click(page,'Process with AI');expect(page.get_by_text(focus['result'],exact=True)).to_be_visible()
    click(page,'Save to Notes')
    page.wait_for_timeout(250)
    note=stored(page,'app_notes')[0]
    assert 'New synthetic request' in note['content'] and focus['result'] in note['content']
    assert 'Old private fixture' not in note['content']
    goto(page,'focus');page.clock.install();click(page,'Start Focus')
    for _ in range(3):
        page.clock.run_for(400);click(page,'Pause');click(page,'Start Focus')
    expect(page.get_by_text('24:59',exact=True)).to_be_visible()
    page.clock.fast_forward(1_499_000)
    expect(page.get_by_text('05:00',exact=True)).to_be_visible()
    expect(page.get_by_text('1 🎯',exact=True)).to_be_visible()
    assert not errors,errors
    print('PASS #19 cancellation, clean note saved under current input, fractional pause/resume and completion counted once',flush=True)
    c.close()
    c=b.new_context(viewport={'width':320,'height':800},service_workers='block')
    c.add_init_script("localStorage.setItem('app_lang','ug')")
    c.route('**/*',dispatch);page=c.new_page()
    for slug in ('flashcards','financeAndHabits','focus'):
        goto(page,slug);no_overflow(page)
    goto(page,'flashcards')
    click(page,'AI كارتىسى ھاسىللاش');expect(page.get_by_role('dialog')).to_be_visible();no_overflow(page);click(page,'بىكار قىلىش')
    goto(page,'financeAndHabits')
    click(page,'💰 پۇل-مۇئامىلە ۋە خامچوت');click(page,'كىرىم/چىقىم قوشۇش')
    expect(page.get_by_label('سومما ($)')).to_be_visible()
    expect(page.get_by_role('dialog')).to_be_visible();no_overflow(page)
    print('PASS 320px Uyghur RTL route and form/modal checks',flush=True)
    c.close();b.close()
server.shutdown()
