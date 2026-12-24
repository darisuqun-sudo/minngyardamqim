"""User-entry Canvas regression: no network or script execution, source retained."""
import functools, http.server, json, os, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from browser_release_headers import ReleaseHeaderHandler
ROOT=Path(__file__).resolve().parents[1]
class Handler(ReleaseHeaderHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
html='<h1>Safe fixture heading</h1><script>document.body.setAttribute("data-ran","yes"); fetch("https://example.invalid/probe")</script><img src="https://example.invalid/pixel" onerror="document.body.setAttribute(\'data-ran\',\'yes\')"><button onclick="document.body.setAttribute(\'data-ran\',\'yes\')">Inert button</button>'
react='function App(){ return <h1>React fixture source</h1>; }'
messages=[{'id':'u','role':'user','content':'Show example code','timestamp':'now'},{'id':'a','role':'model','content':'```html\n'+html+'\n```\n\n```jsx\n'+react+'\n```','timestamp':'now','modelUsed':'gemini-3.1-flash-lite'}]
sessions=[{'id':'canvas-fixture','title':'Canvas fixture','createdAt':'2026-12-24T00:00:00Z','updatedAt':'2026-12-24T00:00:00Z','personaId':'universal','messages':messages}]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or pw.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
  ctx=b.new_context(viewport={'width':1440,'height':900})
  values={'app_lang':'en','app_chat_sessions':json.dumps(sessions),'app_active_session_id':'canvas-fixture'}
  ctx.add_init_script('if(window===window.top){for(const [k,v] of Object.entries('+json.dumps(values)+'))if(!localStorage.getItem(k))localStorage.setItem(k,v)}')
  external=[]
  def route(r):
   if not r.request.url.startswith(origin+'/'):
    external.append(r.request.url);return r.abort()
   if r.request.url.endswith('/sw.js'):return r.fulfill(status=503,body='')
   if '/api/' in r.request.url:return r.fulfill(json={'configured':False,'account':None,'status':'ok'})
   return r.continue_()
  ctx.route('**/*',route)
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(origin+'/#/workspace')
  expect(p.get_by_title('Open & Run in Live Canvas')).to_have_count(2)
  persona=p.locator('.chat-persona select')
  assert persona.evaluate('el=>getComputedStyle(el).appearance')=='none'
  assert persona.evaluate('el=>getComputedStyle(el).backgroundImage')=='none'
  p.get_by_title('Open & Run in Live Canvas').first.click()
  expect(p.locator('[data-canvas-static-notice]')).to_contain_text('scripts and network access are disabled')
  f=p.locator('iframe[title="Canvas Web Sandbox"]');expect(f).to_have_attribute('sandbox','')
  frame=p.frame_locator('iframe[title="Canvas Web Sandbox"]')
  expect(frame.get_by_text('Safe fixture heading')).to_be_visible()
  frame.get_by_text('Inert button').click()
  assert frame.locator('body').get_attribute('data-ran') is None
  assert frame.locator('script').count()==0 and frame.locator('img[src]').count()==0
  assert not any('example.invalid' in u or 'unpkg.com' in u or 'cdn.tailwindcss.com' in u for u in external),external
  p.get_by_title('Close',exact=True).click()
  p.get_by_title('Open & Run in Live Canvas').last.click()
  expect(p.locator('[data-canvas-static-notice]')).to_contain_text('Download React/Vue')
  expect(p.locator('pre').filter(has_text='React fixture source').last).to_be_visible()
  expect(p.locator('iframe[title="Canvas Web Sandbox"]')).to_have_count(0)
  assert not errors,errors
  b.close()
  print('PASS chat Canvas static rendering, sandbox scripts/forms/network blocked; React source kept and double caret eliminated')
finally:server.shutdown()
