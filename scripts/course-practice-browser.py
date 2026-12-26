"""Check the actual course route's 32 practice worksheets on desktop and mobile."""
import functools,http.server,json,os,threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
from browser_release_headers import ReleaseHeaderHandler

ROOT=Path(__file__).resolve().parents[1]
KEY='ai-ustaz-pilot-v1'
SEED={'active':17,'done':[0,1],'best':{'0':75,'1':100},'drafts':{'0':'existing practice note','1':'  '},'project':[True,False,True],'review':[0]}
class Handler(ReleaseHeaderHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  path=urlsplit(self.path).path
  if path=='/ustaz/learn':self.path='/assets/ustaz/index.html'
  elif path.startswith('/ustaz/'):self.path='/assets'+path
  super().do_GET()

server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox'])
  for width in (1440,320):
   ctx=browser.new_context(viewport={'width':width,'height':850},service_workers='block')
   ctx.add_init_script(f"if(!localStorage.getItem({json.dumps(KEY)}))localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(SEED))})")
   external=[];writes=[];errors=[]
   def intercept(route):
    request=route.request
    if not request.url.startswith(origin+'/'):external.append(urlsplit(request.url).netloc);return route.abort()
    if request.method!='GET':writes.append(urlsplit(request.url).path);return route.abort()
    if urlsplit(request.url).path in ['/api/account/session','/api/account/vault']:return route.fulfill(json={'configured':False,'account':None})
    if urlsplit(request.url).path.startswith('/api/'):return route.fulfill(status=503,json={'error':'fixture'})
    return route.continue_()
   ctx.route('**/*',intercept)
   page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
   stored=lambda:page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',KEY)
   worksheets=set();self_checks=set();templates=set()
   for n in range(1,33):
    page.goto(f'{origin}/ustaz/learn#browse-{n}')
    box=page.locator('#practice-workshop');answer=page.locator('#practice');button=page.locator('#practice-template')
    expect(box).to_have_attribute('data-practice-lesson',str(n))
    expect(box).to_be_visible();expect(answer).to_be_visible();expect(page.locator('#quiz-title')).to_be_visible()
    assert page.locator('html').get_attribute('dir')=='rtl'
    assert box.locator('ol li').count()==2
    worksheets.add(tuple(box.locator('ol li').all_text_contents()))
    templates.add(answer.get_attribute('placeholder'))
    check=box.locator('details');expect(check).not_to_have_attribute('open','')
    check.locator('summary').click();expect(check.locator('p')).to_be_visible();self_checks.add(check.locator('p').inner_text())
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(width,n)
    assert button.bounding_box()['height']>=44,(width,n)
    for code in box.locator('bdi').all():
     assert code.get_attribute('dir')=='ltr'
     assert code.evaluate("el=>getComputedStyle(el).direction")=='ltr'
    if n==9:expect(box.locator('bdi',has_text='09_first.py')).to_have_text('09_first.py')
    if n==14:
     expect(box.locator('details bdi',has_text='HTTP status is not 200')).to_have_text('HTTP status is not 200')
     expect(box.locator('details bdi',has_text='Expected an items list')).to_have_text('Expected an items list')
    if n==30:expect(box.locator('details bdi',has_text='0.2 × 10 + 0.8 × 30 = 26.0')).to_have_text('0.2 × 10 + 0.8 × 30 = 26.0')

    if n==1:
     expect(answer).to_have_value(SEED['drafts']['0']);expect(button).to_be_disabled()
    elif n==2:
     expect(answer).to_have_value(SEED['drafts']['1']);expect(button).to_be_disabled()
    else:
     expect(button).to_be_enabled()
     before=stored();button.click();expect(answer).to_be_focused();expect(button).to_be_disabled()
     assert answer.input_value()==answer.get_attribute('placeholder')
     assert stored()==before,(width,n,'unfilled template saved')
     if n==3:
      template=answer.input_value();answer.fill(template+'Synthetic observation')
      assert stored()['drafts']['2']==template+'Synthetic observation'
      page.reload();expect(answer).to_have_value(template+'Synthetic observation');expect(button).to_be_disabled()
      answer.fill(template);assert stored()['drafts']['2']==''
      assert page.locator('#learner-stats bdi').nth(1).inner_text()=='1 / 32'
    if n in (16,24,28,32):
     expect(page.locator('#'+{16:'capstone-title',24:'document-lab-title',28:'engineering-lab-heading',32:'research-lab-heading'}[n])).to_be_visible()
    assert stored()['active']==17
    assert stored()['best']==SEED['best'] and stored()['done']==SEED['done']
    assert stored()['review']==SEED['review'] and stored()['project']==SEED['project']
   assert len(worksheets)==len(self_checks)==len(templates)==32
   assert not external and not writes and not errors,(external,writes,errors)
   ctx.close()
   print(f'PASS 32 lesson worksheets at {width}px: unique steps, templates, self-checks, old notes, no fabricated progress, labs and quiz still present; no network writes',flush=True)
  browser.close()
finally:server.shutdown()
