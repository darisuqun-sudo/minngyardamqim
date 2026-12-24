"""Real UI failure states; synthetic endpoints, never a provider request."""
import functools,http.server,json,os,threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox'])
  ctx=browser.new_context(viewport={'width':390,'height':844},service_workers='block')
  ctx.add_init_script("localStorage.setItem('app_lang','en');")
  calls=[];health=[];mode=['gateway']
  def route(r):
   if not r.request.url.startswith(origin+'/'):return r.abort()
   path=urlsplit(r.request.url).path
   if not path.startswith('/api/'):return r.continue_()
   if path in ['/api/account/vault','/api/account/session']:return r.fulfill(json={'configured':False,'account':None})
   if path=='/api/site-config':return r.fulfill(json={'announcement':''})
   if path=='/api/health':
    health.append(path);return r.fulfill(json={'status':'ok','hasApiKey':True})
   if path=='/api/chat':
    calls.append(r.request.post_data_json)
    if mode[0]=='gateway':return r.fulfill(status=503,content_type='text/html',body='<h1>private-gateway-debug</h1>')
    if mode[0]=='quota':return r.fulfill(status=429,json={'code':'CHAT_MODEL_QUOTA','providerStatus':429,'error':'private-raw'},headers={'Retry-After':'27'})
    if mode[0]=='network':return r.abort('failed')
    if mode[0]=='invalid':return r.fulfill(json={'reply':'','modelUsed':'gemini-3.1-flash-lite'})
    return r.fulfill(json={'reply':'Synthetic success','modelUsed':'gemini-3.1-flash-lite'})
   return r.fulfill(status=503,json={'error':'fixture'})
  ctx.route('**/*',route);page=ctx.new_page();page.goto(origin+'/#/workspace')
  draft=page.locator('#chat-user-input-textarea');expect(draft).to_be_visible()
  def send(text):
   draft.fill(text);page.locator('.chat-form button[type=submit]').click()
  for i,(state,expected) in enumerate([('gateway','website’s AI service is temporarily unavailable'),('quota','HTTP 429'),('network','connection to the website failed'),('invalid','did not return a usable answer')]):
   mode[0]=state;send('fixture prompt '+str(i))
   errors=page.locator('[data-chat-error=true]')
   expect(errors).to_have_count(i+1);expect(errors.last).to_contain_text(expected)
   expect(errors.last.locator('.chat-actual-model')).to_have_count(0)
   expect(errors.last.get_by_label('Read message aloud')).to_have_count(0)
   expect(page.get_by_text('fixture prompt '+str(i),exact=True)).to_be_visible()
   assert len(calls)==i+1
  expect(page.get_by_text('27 seconds',exact=False)).to_be_visible()
  assert 'private-gateway-debug' not in page.locator('#assistant-chat-container').inner_text()
  assert 'private-raw' not in page.locator('#assistant-chat-container').inner_text()
  ctx.set_offline(True)
  # Keep genuine network emulation but avoid Chromium/version variance in
  # its advisory online signal; network failure while online was tested above.
  page.evaluate("Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false});window.dispatchEvent(new Event('offline'))")
  expect(page.locator('[data-chat-connection=offline]')).to_be_visible()
  send('offline fixture prompt');expect(errors).to_have_count(5);expect(errors.last).to_contain_text('You are offline');assert len(calls)==4
  ctx.set_offline(False);mode[0]='success'
  page.evaluate("Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true});window.dispatchEvent(new Event('online'))")
  expect(page.locator('[data-chat-connection=offline]')).to_have_count(0)
  send('manual retry fixture');expect(page.get_by_text('Synthetic success',exact=True)).to_be_visible()
  assert len(calls)==5
  assert calls[-1]['model']=='gemini-3.1-flash-lite'
  assert not any('No AI answer' in str(call) for call in calls)
  ctx.close();browser.close()
  print('PASS mobile chat: gateway, provider quota, network failure, invalid reply, offline no POST, manual recovery, no raw errors or model substitution',flush=True)
finally:server.shutdown()
