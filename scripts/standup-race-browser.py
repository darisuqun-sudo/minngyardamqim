"""Mock-only browser regression: standup results cannot overwrite history or save after cancellation."""
import functools
import http.server
import json
import os
import pathlib
import threading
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

history = [
    {'id': 'past-one', 'date': '2024-01-02', 'mood': 'good', 'energyLevel': 4,
     'accomplished': [], 'blockers': [], 'tomorrowGoals': [],
     'reportMarkdown': 'First historical report', 'motivationalQuote': 'Old quote',
     'userNotes': '', 'createdAt': '2024-01-02T12:00:00.000Z'},
    {'id': 'past-two', 'date': '2024-01-01', 'mood': 'neutral', 'energyLevel': 3,
     'accomplished': [], 'blockers': [], 'tomorrowGoals': [],
     'reportMarkdown': 'Second historical report', 'motivationalQuote': 'Older quote',
     'userNotes': '', 'createdAt': '2024-01-01T12:00:00.000Z'}
]

# Ignore cancellation in the fake transport deliberately; assert both the
# AbortSignal and the independent identity guard against a late response.
seed = """
localStorage.setItem('app_lang','en');
localStorage.setItem('app_standup_history', JSON.stringify(%s));
window.__standupMock = [];
const originalFetch = window.fetch.bind(window);
window.fetch = (input, init) => {
  if (String(input) === '/api/generate-standup') {
    return new Promise(resolve => {
      window.__standupMock.push({
        signal: init.signal,
        body: JSON.parse(init.body),
        respond: (label) => resolve(new Response(JSON.stringify({reportMarkdown: label, motivationalQuote:'Mock quote'}), {status:200,headers:{'Content-Type':'application/json'}}))
      });
    });
  }
  return originalFetch(input, init);
};
""" % json.dumps(history)

def stored(page):
    return page.evaluate("JSON.parse(window.IntilAccountVault.storage.getItem('app_standup_history')||'[]')")

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROMIUM, headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
    c = b.new_context(viewport={'width':1440,'height':900},service_workers='block')
    c.add_init_script(seed)
    def route(r):
        url = r.request.url
        if not url.startswith(origin+'/'):
            return r.abort()
        if '/api/account/session' in url or '/api/account/vault' in url:
            return r.fulfill(status=200,json={'configured':False,'account':None})
        if '/api/' in url:
            return r.fulfill(status=503,json={'error':'offline test'})
        return r.continue_()
    c.route('**/*', route)
    page = c.new_page()
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(origin+'/#/tools/standup')
    expect(page.get_by_text('First historical report',exact=True)).to_be_visible()
    generate = page.get_by_role('button',name='Generate AI Standup')
    def start(count):
        generate.click()
        page.wait_for_function('(n)=>window.__standupMock.length===n',arg=count)
    def cancelled(index):
        assert page.evaluate('(i)=>window.__standupMock[i].signal.aborted',index)
    def deliver(index,label):
        page.evaluate('([i,label])=>{window.__standupMock[i].respond(label);}',[index,label])
        # Drain the response parsing/persistence tasks in the fake transport.
        page.wait_for_timeout(200)

    start(1)
    page.get_by_role('button').filter(has_text=history[1]['date']).click()
    expect(page.get_by_text('Second historical report',exact=True)).to_be_visible()
    cancelled(0)
    # A fresh generation is allowed while the previous transport is still
    # pending; its spinner must not be cleared by the old response.
    start(2)
    deliver(0,'Cancelled historical report')
    expect(page.get_by_text('Second historical report',exact=True)).to_be_visible()
    expect(page.get_by_role('button',name='Analyzing...')).to_be_disabled()
    assert stored(page)==history
    deliver(1,'Fresh current-day report')
    expect(page.get_by_text('Fresh current-day report',exact=True)).to_be_visible()
    page.wait_for_function("()=>(JSON.parse(window.IntilAccountVault.storage.getItem('app_standup_history'))[0].reportMarkdown==='Fresh current-day report')")
    records = stored(page)
    assert len(records)==3 and records[1:]==history
    assert records[0]['date']==page.evaluate('new Date().toLocaleDateString("sv-SE")')

    start(3)
    page.locator('#lang-selector-btn').click()
    page.get_by_role('button',name='Türkçe Turkish').click()
    expect(page.get_by_text('📋 Günlük Standup & Akşam Değerlendirmesi',exact=True)).to_be_visible()
    cancelled(2)
    deliver(2,'Cancelled language report')
    expect(page.get_by_text('Fresh current-day report',exact=True)).to_be_visible()
    assert stored(page)==records
    page.locator('#lang-selector-btn').click()
    page.get_by_role('button',name='English English').click()

    start(4)
    page.goto(origin+'/#/tools/financeAndHabits')
    expect(page.locator('#habits-finance-container')).to_be_visible()
    cancelled(3)
    deliver(3,'Cancelled unmounted report')
    assert stored(page)==records
    page.goto(origin+'/#/tools/standup')
    expect(page.get_by_text('Fresh current-day report',exact=True)).to_be_visible()
    assert not errors, errors
    print('PASS #15 standup: abort/guard on history, language, unmount; old response cannot clobber new spinner/report; current-day record persists',flush=True)
    c.close()
    b.close()
server.shutdown()
