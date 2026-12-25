"""Local-only browser regression for tools 16–20. Build with vite first; no real AI requests."""
import functools
import http.server
import json
import os
import pathlib
import threading
import urllib.parse
from playwright.sync_api import sync_playwright, expect

ROOT = pathlib.Path(__file__).resolve().parents[1]
DIST = pathlib.Path(os.getenv('INTIL_AUDIT_DIST', ROOT / 'dist'))
CHROMIUM = os.getenv('CHROMIUM_PATH', '/tmp/chromium')
from browser_release_headers import ReleaseHeaderHandler
class QuietHandler(ReleaseHeaderHandler):
    def log_message(self, *args): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(DIST)))
threading.Thread(target=server.serve_forever, daemon=True).start()
origin = 'http://127.0.0.1:' + str(server.server_address[1])
pages = ['mindmap', 'flashcards', 'financeAndHabits', 'focus', 'mindfulness']

def records(page, name):
    return page.evaluate("(name)=>JSON.parse(window.IntilAccountVault.storage.getItem(name) || '[]')",name)

def goto(page, path):
    page.goto(origin + '/#/tools/' + path)
    expect(page.locator('main')).to_be_visible()
    page.wait_for_timeout(350)

def click(page, name, exact=True):
    page.get_by_role('button',name=name, exact=exact).click()

def assert_no_overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), (page.url,page.evaluate('document.documentElement.scrollWidth - innerWidth'))

with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROMIUM, headless=True, args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
    requests=[]; fails=set()
    def route(r):
        u=urllib.parse.urlparse(r.request.url)
        if not r.request.url.startswith(origin+'/'):
            return r.abort()
        path=u.path
        if path in ('/api/account/vault','/api/account/session'):
            return r.fulfill(status=200,json={'configured':True,'account':None})
        if not path.startswith('/api/'):
            return r.continue_()
        name=path.removeprefix('/api/')
        requests.append(name)
        if name in fails: return r.fulfill(status=503,json={'error':'offline fixture'})
        data={
            'generate-mindmap':{'root':{'id':'dup','label':'Mock map','children':[{'id':'dup','label':'First branch','description':{'malformed':True}},{'id':'dup','label':'Second branch'}]}},
            'generate-flashcards':{'deckTitle':'Mock quiz deck','cards':[{'front':'Mock question','back':'Mock answer','hint':{'malformed':True},'difficulty':'not valid'}],'quizzes':[{'question':'What is 2+2?','options':['4','5'],'correctIndex':0,'explanation':'Two plus two equals four.'}]},
            'ai-tool':{'result':'Fixture result for the submitted input'},
            'finance-advisor':{'advice':'Mock advice','actionableTips':['Mock tip']},
            'mindfulness/reflect-mood':{'empathyMessage':'Fixture reflection','mindfulQuote':'One step at a time','actionableAdvice':'Take a breath'},
        }
        if name in data: return r.fulfill(status=200,json=data[name])
        return r.fulfill(status=503,json={'error':'offline fixture'})
    for width,lang in [(320,'ug'),(390,'en'),(1440,'en')]:
        c=b.new_context(viewport={'width':width,'height':900},accept_downloads=True,service_workers='block')
        c.add_init_script("localStorage.setItem('app_lang',"+json.dumps(lang)+")")
        c.route('**/*',route)
        page=c.new_page(); errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        for key in pages:
            goto(page,key)
            assert_no_overflow(page)
        assert not errors, (width,errors)
        print(f'PASS {width}px {lang}: all five tools render without page errors/overflow',flush=True)
        c.close()
    c=b.new_context(viewport={'width':390,'height':900},accept_downloads=True,service_workers='block')
    c.add_init_script("""localStorage.setItem('app_lang','en');window.__audio={started:0,stopped:0,closed:0};
      const AC=window.AudioContext; if(AC){const create=AC.prototype.createBufferSource,close=AC.prototype.close;
      AC.prototype.createBufferSource=function(){const n=create.call(this),start=n.start,stop=n.stop;n.start=function(...a){window.__audio.started++;return start.apply(this,a)};n.stop=function(...a){window.__audio.stopped++;return stop.apply(this,a)};return n};
      AC.prototype.close=function(){window.__audio.closed++;return close.call(this)}}""")
    c.route('**/*',route)
    page=c.new_page(); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
    # Mind Map
    goto(page,'mindmap')
    topic=page.get_by_placeholder('Enter a topic to generate an AI mind map structure...')
    topic.fill('Manual root'); click(page,'Create blank map')
    page.get_by_role('button',name='Add child node').first.click()
    expect(page.get_by_text('New Sub-topic',exact=True)).to_be_visible()
    page.get_by_role('button',name='Edit node').first.click()
    page.locator('#mindmap-main-container input[autofocus]').count() # use focused input instead
    page.locator('input:focus').fill('Renamed root');page.locator('input:focus').press('Enter')
    expect(page.get_by_role('button',name='Renamed root')).to_be_visible()
    page.get_by_role('button',name='Edit node').nth(1).click()
    page.locator('input:focus').fill('Needle branch');page.locator('input:focus').press('Enter')
    click(page,'Collapse branches')
    expect(page.get_by_text('Needle branch',exact=True)).not_to_be_visible()
    page.get_by_placeholder('Filter nodes...').fill('Needle')
    expect(page.get_by_text('Needle branch',exact=True)).to_be_visible()
    page.get_by_placeholder('Filter nodes...').fill('')
    for _ in range(4):page.get_by_title('Zoom In').click()
    assert_no_overflow(page)
    with page.expect_download() as dl:click(page,'Export MD')
    assert 'Renamed root' in pathlib.Path(dl.value.path()).read_text() and 'Needle branch' in pathlib.Path(dl.value.path()).read_text()
    topic.fill('mock');topic.press('Enter')
    expect(page.get_by_role('button',name='Mock map')).to_be_visible()
    page.get_by_role('button',name='Edit node').nth(1).click()
    page.locator('input:focus').fill('Changed only first');page.locator('input:focus').press('Enter')
    expect(page.get_by_text('Second branch',exact=True)).to_be_visible()
    stored=records(page,'app_mind_maps')
    mock=next(x for x in stored if x['title']=='Mock map')
    assert len({mock['root']['id'],*(n['id'] for n in mock['root']['children'])})==3
    assert [n['label'] for n in mock['root']['children']]==['Changed only first','Second branch']
    fails.add('generate-mindmap'); topic.fill('offline');topic.press('Enter')
    expect(page.get_by_role('alert')).to_be_visible()
    assert len(records(page,'app_mind_maps'))==len(stored)
    fails.clear()
    print('PASS #16 create, rename, add branch, collapsed search, zoom, export, duplicate AI ID isolation, honest failure',flush=True)
    # Flashcards
    goto(page,'flashcards')
    click(page,'Create manual deck')
    page.get_by_label('Deck name').fill('Manual audit deck');page.get_by_label('Question',exact=True).fill('Manual Q');page.get_by_label('Answer',exact=True).fill('Manual A')
    click(page,'Save card')
    expect(page.get_by_text('Manual Q',exact=True)).to_be_visible()
    click(page,'Flip Card');expect(page.get_by_text('Manual A',exact=True)).to_be_visible()
    click(page,'🟢 Easy')
    assert next(d for d in records(page,'app_flashcard_decks') if d['title']=='Manual audit deck')['cards'][0]['repetitionCount']==1
    click(page,'Edit card');page.get_by_label('Answer',exact=True).fill('Edited A');click(page,'Save card')
    click(page,'Flip Card');expect(page.get_by_text('Edited A',exact=True)).to_be_visible()
    click(page,'Generate AI Deck')
    page.get_by_placeholder('e.g. Next.js 15 Server Actions, Clean Architecture...').fill('Test quiz')
    click(page,'Generate')
    expect(page.get_by_role('button',name='Mock quiz deck 1')).to_be_visible()
    generated=next(d for d in records(page,'app_flashcard_decks') if d['title']=='Mock quiz deck')
    assert generated['cards'][0].get('hint') is None and generated['cards'][0]['difficulty']=='medium'
    click(page,'🎯 Quiz Mode');page.get_by_role('button',name='4',exact=True).click();click(page,'Submit Answer')
    expect(page.get_by_text('Score: 1 / 1',exact=True)).to_be_visible()
    click(page,'Restart quiz')
    expect(page.get_by_text('Score: 0 / 1',exact=True)).to_be_visible()
    page.get_by_role('button',name='4',exact=True).click();click(page,'Submit Answer')
    expect(page.get_by_text('Score: 1 / 1',exact=True)).to_be_visible()
    page.get_by_role('button',name='Manual audit deck 1').click()
    expect(page.get_by_text('Manual Q',exact=True)).to_be_visible()
    page.get_by_role('button',name='Mock quiz deck 1').click();click(page,'🎯 Quiz Mode')
    expect(page.get_by_text('Score: 0 / 1',exact=True)).to_be_visible()
    print('PASS #17 manual create/flip/rate/edit, quiz restart and deck-switch isolation',flush=True)
    # Habits + finance
    goto(page,'financeAndHabits')
    click(page,'Add Habit');page.get_by_placeholder('e.g. Read 20 pages of architecture docs...').fill('Audit habit')
    page.locator('form').get_by_role('button',name='Add Habit').click()
    expect(page.get_by_text('Audit habit',exact=True)).to_be_visible()
    click(page,'Mark Done');expect(page.get_by_role('button',name='Done Today')).to_be_visible()
    assert records(page,'app_habits')[0]['streak']==1
    click(page,'Done Today');assert records(page,'app_habits')[0]['streak']==0
    click(page,'💰 Budget & Cash Flow')
    click(page,'Log Transaction');page.get_by_placeholder('e.g. Freelance project milestone 1').fill('Quarter-cent audit')
    amount_field=page.get_by_label('Amount ($)',exact=True)
    before=records(page,'app_transactions')
    for invalid in ['', '0', '0.001', '1.234', '-5', 'abc', '1e3', '900719925474099100']:
        amount_field.fill(invalid)
        click(page,'Save Transaction')
        expect(page.get_by_role('alert')).to_contain_text('Enter a valid amount')
        expect(amount_field).to_have_value(invalid)
        expect(amount_field).to_have_attribute('aria-invalid','true')
        assert records(page,'app_transactions')==before
    amount_field.fill('0.25')
    expect(page.get_by_role('alert')).not_to_be_visible()
    title_field=page.get_by_label('Description / Title',exact=True)
    title_field.fill(' ')
    click(page,'Save Transaction')
    expect(page.get_by_role('alert')).to_have_text('Enter a transaction title.')
    assert records(page,'app_transactions')==before
    title_field.fill('Quarter-cent audit')
    click(page,'Save Transaction')
    expect(page.get_by_text('Quarter-cent audit',exact=True)).to_be_visible()
    assert records(page,'app_transactions')[0]['amount']==0.25
    click(page,'Log Transaction')
    title_field.fill('Decimal comma audit')
    amount_field.fill('0,01')
    click(page,'Save Transaction')
    expect(page.get_by_text('Decimal comma audit',exact=True)).to_be_visible()
    assert records(page,'app_transactions')[0]['amount']==0.01
    click(page,'AI Wealth & Budget Coach');expect(page.get_by_text('Mock advice',exact=True)).to_be_visible()
    fails.add('finance-advisor');click(page,'AI Wealth & Budget Coach')
    expect(page.get_by_role('alert')).to_be_visible();expect(page.get_by_text('Mock advice',exact=True)).not_to_be_visible()
    fails.clear()
    print('PASS #18 habit add/done/undo, invalid amount/title messages with input retained, exact cents, stale AI advice cleared on failure',flush=True)
    # Focus timers and AI
    goto(page,'focus'); click(page,'Start Focus')
    page.wait_for_timeout(1200)
    expect(page.get_by_text('24:59',exact=True)).to_be_visible()
    click(page,'Pause');remaining=page.locator('main').get_by_text('24:59',exact=True)
    page.wait_for_timeout(1000);expect(remaining).to_be_visible()
    page.get_by_title('Reset Timer').click();expect(page.get_by_text('25:00',exact=True)).to_be_visible()
    task=page.locator('main textarea');task.fill('Audit original input');click(page,'Process with AI')
    expect(page.get_by_text('Fixture result for the submitted input')).to_be_visible()
    task.fill('Changed input');expect(page.get_by_text('Fixture result for the submitted input')).not_to_be_visible()
    fails.add('ai-tool');click(page,'Process with AI');expect(page.get_by_role('alert')).to_be_visible();fails.clear()
    print('PASS #19 timer start/pause/reset, mocked AI, stale output cleared, honest AI failure',flush=True)
    # Mindfulness
    goto(page,'mindfulness');click(page,'Nature Sounds');click(page,'Play Rain');expect(page.get_by_role('button',name='Stop',exact=True)).to_be_visible()
    before=page.evaluate('window.__audio.stopped');click(page,'Mood Journal');assert page.evaluate('window.__audio.stopped')>before
    page.get_by_label('Mood tag').select_option('stressed')
    page.get_by_placeholder('Write freely...').fill('Private local audit note')
    before=requests.count('mindfulness/reflect-mood');click(page,'Save journal without AI')
    expect(page.get_by_text('"Private local audit note"',exact=True)).to_be_visible();assert requests.count('mindfulness/reflect-mood')==before
    row=records(page,'app_mindfulness_journal')[0];assert row['moodTag']=='stressed' and row['reflectionText']=='Private local audit note'
    fails.add('mindfulness/reflect-mood');page.get_by_placeholder('Write freely...').fill('Offline audit note')
    click(page,'Save & get AI reflection');expect(page.get_by_role('alert')).to_be_visible();expect(page.get_by_text('"Offline audit note"',exact=True)).to_be_visible()
    fails.clear();page.get_by_placeholder('Write freely...').fill('AI audit note')
    click(page,'Save & get AI reflection');expect(page.get_by_text('Fixture reflection')).to_be_visible()
    page.reload();expect(page.locator('main')).to_be_visible();click(page,'Mood Journal')
    expect(page.get_by_text('"Private local audit note"',exact=True)).to_be_visible()
    expect(page.get_by_text('"Offline audit note"',exact=True)).to_be_visible()
    expect(page.get_by_text('Fixture reflection')).to_be_visible()
    click(page,'Nature Sounds');click(page,'Play Rain')
    before=page.evaluate('window.__audio.closed');goto(page,'focus')
    assert page.evaluate('window.__audio.closed')>before
    assert not errors,errors
    print('PASS #20 local-only journal/offline AI failure/success/persistence, mood tag, stop sound on tab/unmount',flush=True)
    c.close()
    # A separate context and virtual clock let us test background timer throttling
    # and a complete breathing cycle without waiting 25 real minutes.
    c=b.new_context(viewport={'width':390,'height':900},service_workers='block')
    c.add_init_script("localStorage.setItem('app_lang','en')")
    c.route('**/*', route); page=c.new_page()
    goto(page,'focus');page.clock.install();click(page,'Start Focus')
    page.clock.fast_forward(60_000);expect(page.get_by_text('24:00',exact=True)).to_be_visible()
    page.clock.fast_forward(1_440_000);expect(page.get_by_text('05:00',exact=True)).to_be_visible()
    expect(page.get_by_text('1 🎯',exact=True)).to_be_visible()
    print('PASS #19 deadline survives browser throttling, focus complete counts one session exactly',flush=True)
    goto(page,'mindfulness');page.get_by_role('button',name='5-5 Coherence Breathing',exact=False).click()
    click(page,'Start Session')
    for _ in range(5):page.clock.run_for(1000);page.wait_for_timeout(80)
    expect(page.get_by_text('Exhale',exact=True)).to_be_visible()
    for _ in range(5):page.clock.run_for(1000);page.wait_for_timeout(80)
    expect(page.get_by_text('Inhale',exact=True)).to_be_visible()
    expect(page.get_by_text('Completed Cycles:',exact=True).locator('..').get_by_text('1',exact=True)).to_be_visible()
    click(page,'Pause');expect(page.get_by_role('button',name='Start Session')).to_be_visible()
    print('PASS #20 balance breathing 5–5, one full completed cycle, pause',flush=True)
    c.close();b.close()
server.shutdown()
