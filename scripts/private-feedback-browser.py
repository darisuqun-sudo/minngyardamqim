"""Actual course -> starter -> synthetic evidence -> portfolio -> feedback flow.
API calls are intercepted and only synthetic records are used; backend/storage
authorization and atomicity are exercised separately by API and SQL fixtures."""
import functools,http.server,json,os,subprocess,sys,tempfile,threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
from browser_release_headers import ReleaseHeaderHandler
ROOT=Path(__file__).resolve().parents[1]
KEY='ai-ustaz-pilot-v1'
SEED={'active':17,'done':[0,1],'best':{'0':75,'1':100},'drafts':{'0':'PRIVATE-OTHER-DRAFT-SENTINEL'},'project':[True,False,True],'review':[0]}
CONFIG={'announcement':'Fixture','modules':{k:True for k in ['codingStudio','imageStudio','languageTutor','contractBuilder']},'defaultModel':'gemini-3.1-flash-lite','chatInstruction':''}
class Handler(ReleaseHeaderHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  path=urlsplit(self.path).path
  if path=='/ustaz/learn':self.path='/assets/ustaz/index.html'
  elif path=='/ustaz/projects':self.path='/assets/ustaz/projects.html'
  elif path=='/yusuf':self.path='/index.html'
  elif path.startswith('/ustaz/'):self.path='/assets'+path
  super().do_GET()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
try:
 with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
  tmp=Path(tmp)
  original=(ROOT/'dist/assets/ustaz/starter/01_clean.py.txt').read_text()
  (tmp/'01_clean.py').write_text(original)
  def run(name,*args):
   return subprocess.run([sys.executable,str(tmp/name),*args],cwd=tmp,capture_output=True,text=True,check=True,timeout=10)
  assert json.loads(run('01_clean.py').stdout)=={'lessons':2,'minutes':35,'rejected':1}
  assert 'Ran 3 tests' in run('01_clean.py','--test').stderr
  trial=original.replace('    {"lesson": 3, "minutes": -4},','    {"lesson": 3, "minutes": -4},\n    {"lesson": 2, "minutes": 40},\n    {"lesson": 4, "minutes": 0},')
  (tmp/'01_clean_trial.py').write_text(trial)
  result=json.loads(run('01_clean_trial.py').stdout)
  assert result=={'lessons':2,'minutes':35,'rejected':2}
  assert 'Ran 3 tests' in run('01_clean.py','--test').stderr
  print('PASS baseline and separate-copy trial: 2 lessons, 35 minutes, 2 rejected; original tests still green',flush=True)
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
  for lang,width,scheme in [('ug',320,'dark'),('en',1440,'light'),('tr',390,'light'),('ar',390,'dark')]:
   ctx=browser.new_context(viewport={'width':width,'height':850},color_scheme=scheme,service_workers='block',accept_downloads=True)
   ctx.add_init_script(f"if(!localStorage.getItem({json.dumps(KEY)}))localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(SEED))})")
   state={'signed':False,'admin':False,'posts':[],'rows':{},'review':[],'mode':'unknown'}
   errors=[];external=[]
   def route(r):
    req=r.request
    if req.url.startswith('blob:'):return r.continue_()
    if not req.url.startswith(origin+'/'):external.append(req.url);return r.abort()
    path=urlsplit(req.url).path
    if not path.startswith('/api/'):return r.continue_()
    if path in ['/api/account/session','/api/account/vault']:return r.fulfill(json={'configured':False,'account':None})
    if path=='/api/account/feedback/status':return r.fulfill(json={'signedIn':state['signed']})
    if path=='/api/account/feedback':
     body=req.post_data_json
     assert body=={'category':'instructions','location':'lesson-12','message':'Instructions unclear: <img src=x onerror=alert(1)> synthetic test.'}
     assert not req.headers.get('referer'),req.headers
     attempt=req.headers['x-feedback-attempt'];state['posts'].append(attempt)
     if not state['signed']:return r.fulfill(status=401,json={'code':'sign_in_required'})
     if state['mode']=='fake':return r.fulfill(status=201,json={'receipt':'invalid'})
     receipt='ab'*16
     state['rows'][attempt]={'receipt':receipt,'category':body['category'],'location':body['location'],'message':body['message'],'created_at':'2026-12-27T00:00:00Z','reviewed':False}
     if state['mode']=='unknown':return r.fulfill(status=503,json={'code':'unavailable'})
     return r.fulfill(status=201,json={'receipt':receipt})
    if path=='/api/site-config':return r.fulfill(json={'announcement':''})
    if path=='/api/admin/session':return r.fulfill(json={'configured':True,'authenticated':state['admin']})
    if path=='/api/admin/login':state['admin']=True;return r.fulfill(json={'authenticated':True})
    if path=='/api/admin/logout':state['admin']=False;return r.fulfill(status=204,body='')
    if path.startswith('/api/admin/') and not state['admin']:return r.fulfill(status=401,json={})
    if path=='/api/admin/overview':return r.fulfill(json={'config':CONFIG,'hasGeminiKey':False,'uptimeSeconds':1,'requests':0,'serverErrors':0,'fallbackReplies':0,'activity':[]})
    if path=='/api/admin/feedback':return r.fulfill(json={'records':list(state['rows'].values()),'more':False})
    if path=='/api/admin/feedback/review':
     body=req.post_data_json;assert body=={'receipt':'ab'*16,'confirm':True};state['review'].append(body)
     for row in state['rows'].values():row['reviewed']=True
     return r.fulfill(json={'receipt':'ab'*16,'reviewed':True})
    if path=='/api/admin/editorial':return r.fulfill(json={'revision':0,'enabled':True,'approved':False,'draft':None,'lastPublished':None,'queue':[]})
    if path=='/api/admin/workspace':return r.fulfill(json={'courses':[],'resources':[]})
    if path=='/api/admin/batches':return r.fulfill(json={'revision':0,'batches':[],'enabled':True})
    if path=='/api/admin/settings/history':return r.fulfill(json={'revision':0,'entries':[]})
    return r.fulfill(status=503,json={})
   ctx.route('**/*',route)
   page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
   if lang=='ug':
    page.goto(origin+'/ustaz/projects#starter-projects')
    card=page.locator('#starter-1');card.locator('summary').click()
    assert '01_clean_trial.py' in card.inner_text()
    with page.expect_download() as d:card.locator('.download').click()
    assert Path(d.value.path()).read_text()==original
    card.locator('a[href="/ustaz/learn#practice-preview-12"]').click()
    expect(page.locator('#practice-workshop')).to_have_attribute('data-practice-lesson','12')
    before=page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',KEY)
    evidence='Trial output: '+json.dumps(result)+'\nFirst valid row wins.'
    page.locator('#practice').fill(evidence)
    after=page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',KEY)
    assert after['active']==before['active']==17 and after['done']==before['done'] and after['best']==before['best']
    assert after['drafts']['11']==evidence and after['drafts']['0']==SEED['drafts']['0']
    panel=page.locator('#learner-portfolio');panel.locator('summary').first.click()
    panel.locator('#portfolio-practice-12').check();panel.locator('#portfolio-build').click()
    output=panel.locator('#portfolio-preview').input_value()
    assert evidence in output and 'PRIVATE-OTHER-DRAFT-SENTINEL' not in output and '75/100' not in output and '100/100' not in output
    panel.locator('#portfolio-confirm').check()
    with page.expect_download() as d:panel.locator('#portfolio-download').click()
    assert Path(d.value.path()).read_text()==output
    assert page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',KEY)==after
    ctx.set_offline(True);page.wait_for_function('navigator.onLine===false')
    link=page.locator('a[href="/feedback.html#ug:lesson-12"]')
    link.click();expect(page.locator('.lesson-jumps [role=status]')).to_contain_text('تور يوق')
    ctx.set_offline(False);page.wait_for_function('navigator.onLine===true')
    with page.expect_popup() as pop:link.click()
    form=pop.value;form.wait_for_load_state();form.on('pageerror',lambda e:errors.append(str(e)))
    expect(form.locator('#location')).to_have_value('lesson-12')
   else:
    # Direct page language, no query or unvalidated route copying.
    page.goto(origin+'/feedback.html?private=PRIVATE-OTHER-DRAFT-SENTINEL#'+lang+':lesson-12');form=page
   expect(form.locator('html')).to_have_attribute('lang',lang)
   expect(form.locator('html')).to_have_attribute('dir','rtl' if lang in ('ug','ar') else 'ltr')
   assert form.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   assert form.locator('#message').bounding_box()['height']>=44
   expect(form.locator('#category option')).to_have_count(5);expect(form.locator('#location option')).to_have_count(62)
   form.locator('#message').fill('password = synthetic-value')
   form.locator('#preview').click();expect(form.locator('#review')).to_be_hidden()
   msg='Instructions unclear: <img src=x onerror=alert(1)> synthetic test.'
   form.locator('#message').fill(msg);form.locator('#preview').click()
   expect(form.locator('#review')).to_be_visible();expect(form.locator('#preview-message')).to_have_text(msg)
   assert form.locator('#preview-message img').count()==0
   expect(form.locator('#send')).to_be_disabled();form.locator('#confirm').check();expect(form.locator('#send')).to_be_disabled()
   assert not state['posts']
   state['signed']=True;form.locator('#recheck').click();expect(form.locator('#send')).to_be_enabled()
   ctx.set_offline(True);form.wait_for_function('navigator.onLine===false');form.locator('#send').click();expect(form.locator('#receipt')).to_be_hidden();assert not state['posts']
   ctx.set_offline(False);form.wait_for_function('navigator.onLine===true');form.locator('#send').click();expect(form.locator('#receipt')).to_be_hidden()
   form.wait_for_function("document.querySelector('#send').disabled===false")
   assert len(state['posts'])==1 and len(state['rows'])==1
   state['mode']='fake';form.locator('#send').click();form.wait_for_function("document.querySelector('#send').disabled===false");expect(form.locator('#receipt')).to_be_hidden()
   state['mode']='normal';form.locator('#send').click();expect(form.locator('#receipt')).to_be_visible()
   assert form.locator('#receipt-value').inner_text()=='ab'*16 and len(set(state['posts']))==1 and len(state['rows'])==1
   assert 'PRIVATE-OTHER' not in form.locator('#receipt').inner_text()
   if lang=='ug':assert page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',KEY)==after
   admin=ctx.new_page();admin.on('pageerror',lambda e:errors.append(str(e)))
   admin.goto(origin+'/yusuf');expect(admin.locator('input[type=password]')).to_be_visible();assert admin.locator('#feedback-inbox-title').count()==0
   admin.locator('input[type=password]').fill('synthetic');admin.get_by_role('button',name='كىرىش',exact=True).click()
   admin.get_by_role('button',name='پىكىر-تەكلىپ',exact=True).click();expect(admin.locator('.admin-feedback-message')).to_have_text(msg)
   assert admin.locator('.admin-feedback-message img').count()==0
   assert admin.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
   admin.locator('.admin-feedback-record button').click();expect(admin.locator('.admin-feedback-record [role=status]')).to_contain_text('كۆرۈپ چىقىلدى')
   assert len(state['review'])==1 and len(state['rows'])==1
   admin.get_by_role('button',name='چىقىش',exact=True).click();expect(admin.locator('#feedback-inbox-title')).to_have_count(0)
   assert not external and not errors,(external,errors)
   ctx.close();print(f'PASS private feedback {lang} {width}px {scheme}: exact preview, guest/consent, offline/manual retry, valid receipt, XSS-safe admin render & review',flush=True)
  browser.close()
finally:server.shutdown()
