"""Phase 3: browser-visible roadmap, tested only with synthetic local records."""
import functools,http.server,os,json,time,threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
from browser_release_headers import ReleaseHeaderHandler
ROOT=Path(__file__).resolve().parents[1]
class Handler(ReleaseHeaderHandler):
 def do_GET(self):
  path=self.path.split('?')[0]
  if path=='/ustaz/learn':self.path='/assets/ustaz/index.html'
  elif path=='/ustaz/projects':self.path='/assets/ustaz/projects.html'
  elif path=='/ustaz/progress-transfer.js':self.path='/assets/ustaz/progress-transfer.js'
  super().do_GET()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
key='ai-ustaz-pilot-v1';now=int(time.time()*1000);day=86400000
sample={'active':17,'done':[0,1,16,16,99],'best':{'0':75,'1':100,'16':0,'17':-1,'31':101},'drafts':{'0':'fixture practice','17':'work in progress','1':'  '},'project':[True,False,True],'review':[0,17,17],'spacing':{'0':{'startedAt':now-2*day,'dueAt':now-day,'step':0},'17':{'startedAt':now,'dueAt':now+day,'step':0}}}
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox'])
  for width,theme,progress in [(1440,'midnight',sample),(320,'sepia',sample),(390,'light',None),(768,'dark',{'active':31,'done':list(range(32))})]:
   ctx=browser.new_context(viewport={'width':width,'height':900},service_workers='block')
   ctx.add_init_script(f"""localStorage.setItem('app_lang','ug');localStorage.setItem('app_theme_mode',{json.dumps(theme)});
    if({json.dumps(progress)}&&!localStorage.getItem({json.dumps(key)}))localStorage.setItem({json.dumps(key)},JSON.stringify({json.dumps(progress)}));""")
   writes=[];external=[]
   def route(r):
    if not r.request.url.startswith(origin+'/'):external.append(r.request.url);return r.abort()
    path=urlsplit(r.request.url).path
    if r.request.method!='GET':writes.append(path);return r.abort()
    if not path.startswith('/api/'):return r.continue_()
    if path in ['/api/account/vault','/api/account/session']:return r.fulfill(json={'configured':False,'account':None})
    if path=='/api/site-config':return r.fulfill(json={'announcement':''})
    if path=='/api/health':return r.fulfill(json={'status':'ok','hasApiKey':False})
    return r.fulfill(status=503,json={'error':'fixture'})
   ctx.route('**/*',route);page=ctx.new_page()
   page.goto(origin+'/#/home')
   expect(page.locator('[data-learning-roadmap]')).to_be_visible()
   if progress:
    expect(page.locator('.studio-level-progress progress')).to_have_count(3)
    if progress is sample:
     assert page.locator('.studio-level-progress progress').evaluate_all('(xs)=>xs.map(x=>[x.value,x.max])')==[[2,16],[1,8],[0,8]]
     expect(page.locator('.studio-roadmap-stats')).to_contain_text('3 / 32')
     expect(page.locator('.studio-roadmap-stats')).to_contain_text('2 / 32')
   page.locator('[data-learning-roadmap]').click()
   expect(page).to_have_url(origin+'/ustaz/learn#learning-roadmap')
   expect(page.locator('#learning-roadmap')).to_be_visible()
   expect(page.locator('#learner-map')).to_have_attribute('open','')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),width
   assert page.locator('html').get_attribute('dir')=='rtl'
   if os.getenv('ROADMAP_SCREENSHOTS') and width in (1440,320):page.screenshot(path=f'/tmp/roadmap-{width}.png')
   stored=lambda:page.evaluate("(key)=>JSON.parse(localStorage.getItem(key))",key)
   original=stored()
   if progress is sample:
    assert page.locator('#learner-stats bdi').all_text_contents()==['3 / 32','2 / 32','3 / 32']
    expect(page.locator('[data-roadmap-track="2"]')).to_have_attribute('aria-pressed','true')
    expect(page.locator('[data-roadmap-lesson]')).to_have_count(8)
    expect(page.locator('#learner-actions')).to_contain_text('18-دەرس')
    expect(page.locator('#learner-actions')).to_contain_text('1 قايتىلاشنىڭ ۋاقتى كەلدى')
    page.locator('[data-roadmap-filter="tested"]').click()
    expect(page.locator('[data-roadmap-lesson]')).to_have_count(1)
    expect(page.locator('[data-roadmap-lesson="17"]')).to_contain_text('0/100')
    expect(page.locator('[data-roadmap-filter="tested"]')).to_be_focused()
    page.locator('[data-roadmap-filter="review"]').click()
    expect(page.locator('[data-roadmap-lesson]')).to_have_count(1)
    expect(page.locator('[data-roadmap-lesson="18"]')).to_be_visible()
    page.locator('[data-roadmap-lesson="18"] button').click()
    assert stored()==original,'Preview must not write the bookmark, score or drafts'
    page.locator('#learner-actions .learner-action').nth(1).locator('button').click()
    expect(page.locator('#spaced-review')).to_be_focused()
    assert stored()==original
    page.locator('#learner-actions .learner-action').first.locator('button').click()
    assert stored()['active']==17 and stored()['drafts']['17']=='work in progress'
    # Save one deliberate practice; independently reflected in stats, no quiz score generated.
    page.locator('#practice').fill('updated fixture practice')
    assert stored()['drafts']['17']=='updated fixture practice'
    assert '17' not in stored()['best']
    # Explicit four project links preserve study point; verify all four target headings.
    page.locator('#learner-project-map summary').click()
    expect(page.locator('[data-roadmap-project="16"]')).to_contain_text('2 / 3')
    for n,heading in [(16,'capstone-title'),(24,'document-lab-title'),(28,'engineering-lab-heading'),(32,'research-lab-heading')]:
     page.locator(f'[data-roadmap-project="{n}"] button').click()
     expect(page.locator('#'+heading)).to_be_focused()
     assert stored()['active']==17
     expect(page).to_have_url(origin+f'/ustaz/learn#lab-{n}')
    page.reload();expect(page.locator('#research-lab-heading')).to_be_focused();assert stored()['active']==17
    page.locator('#resume').click();expect(page.locator('#lesson h2')).to_contain_text('سېلىشتۇرما')
    assert stored()['active']==17
   elif progress is None:
    assert page.locator('#learner-stats bdi').all_text_contents()==['0 / 32','0 / 32','0 / 32']
    assert original is None
    expect(page.locator('[data-roadmap-track="0"]')).to_have_attribute('aria-pressed','true')
    page.locator('[data-roadmap-filter="tested"]').click();expect(page.locator('[data-roadmap-lesson]')).to_have_count(0)
    page.locator('[data-roadmap-track="4"]').click();expect(page.locator('[data-roadmap-lesson]')).to_have_count(0)
    page.locator('[data-roadmap-filter="all"]').click();expect(page.locator('[data-roadmap-lesson]')).to_have_count(4)
    page.locator('[data-roadmap-lesson="32"] button').click();assert stored() is None
    page.locator('#learner-actions .learner-action').first.locator('button').click()
    assert stored()['active']==0
    page.locator('#practice').fill('my first fixture practice')
    expect(page.locator('#learner-stats bdi').nth(1)).to_have_text('1 / 32')
    expect(page.locator('#learner-stats bdi').first).to_have_text('0 / 32')
    for group in page.locator('#lesson .choices').all():group.locator('button').first.click()
    page.locator('#lesson button#quiz-submit').last.click()
    expect(page.locator('#learner-stats bdi').nth(2)).to_have_text('1 / 32')
    expect(page.locator('#learner-stats bdi').first).to_have_text('1 / 32')
    assert stored()['done']==[0] and stored()['drafts']['0']=='my first fixture practice'
   else:
    assert page.locator('#learner-stats bdi').all_text_contents()==['32 / 32','0 / 32','0 / 32']
    expect(page.locator('#learner-actions .learner-action').first).to_contain_text('32 دەرس تاماملاندى')
    page.locator('#learner-actions .learner-action').first.locator('button').click();assert stored()==original
   if width<720:
    # In-page lesson menu replaces Android's native oversized select dialog.
    original=stored();menu=page.locator('#lesson-picker');summary=menu.locator('summary')
    expect(summary).to_be_visible();summary.focus();summary.press('Enter')
    expect(menu).to_have_attribute('open','')
    expect(menu.locator('[data-lesson-choice]')).to_have_count(32)
    assert menu.locator('.lesson-picker-list h3').all_text_contents()==['باشلانغۇچ','ئوتتۇرا','ئالىي']
    assert stored()==original,'opening menu must not change study location'
    first=menu.locator('[data-lesson-choice="1"]')
    expect(first).to_be_visible()
    assert first.evaluate("el=>getComputedStyle(el).fontFamily.includes('UKIJ Ekran Web')")
    assert first.evaluate("el=>getComputedStyle(el).fontSize")=='16px'
    assert first.locator('bdi').evaluate('el=>getComputedStyle(el).direction')=='ltr'
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    menu.locator('[data-lesson-choice="9"]').click()
    expect(menu).not_to_have_attribute('open','')
    assert stored()['active']==8 and stored()['drafts']==original['drafts']
    expect(page.locator('#lesson h2')).to_contain_text('Python')
    page.reload();assert stored()['active']==8
   assert not writes,writes
   assert not external,external
   ctx.close();print(f'PASS learning roadmap {width}px {theme}: actual scoped progress, filters, reviews, independent projects, preview and resume; no network writes',flush=True)
  browser.close()
finally:server.shutdown()
