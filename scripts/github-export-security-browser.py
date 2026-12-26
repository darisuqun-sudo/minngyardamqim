"""Exercise GitHub export on a disposable guest browser, with every API mocked."""
import functools, http.server, json, os, threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from browser_release_headers import ReleaseHeaderHandler
ROOT=Path(__file__).resolve().parents[1]
class Handler(ReleaseHeaderHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
canary='AQ'+'.'+'x'*40
token='mock-tab-authorization-only'
messages=[{'id':'u','role':'user','content':'Show code','timestamp':'now'},{'id':'a','role':'model','content':'```python\nprint("hello")\n```\n\n```python\nKEY = "'+canary+'"\n```','timestamp':'now','modelUsed':'gemini-3.1-flash-lite'}]
sessions=[{'id':'gh-fixture','title':'GitHub fixture','createdAt':'2026-12-24T00:00:00Z','updatedAt':'2026-12-24T00:00:00Z','personaId':'universal','messages':messages}]
repos=[{'id':1,'name':'demo','full_name':'owner/demo','private':False,'html_url':'https://github.com/owner/demo','default_branch':'main'},{'id':2,'name':'demo','full_name':'team/demo','private':True,'html_url':'https://github.com/team/demo','default_branch':'main'}]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or pw.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
  ctx=b.new_context(viewport={'width':1440,'height':900},service_workers='block')
  values={'app_lang':'en','app_chat_sessions':json.dumps(sessions),'app_active_session_id':'gh-fixture','ming_github_token':'synthetic legacy plain token'}
  ctx.add_init_script('if(window===window.top&&!sessionStorage.getItem("fixture-seeded")){sessionStorage.setItem("fixture-seeded","1");for(const [k,v] of Object.entries('+json.dumps(values)+'))localStorage.setItem(k,v)}')
  calls=[]
  def route(r):
   u=urlsplit(r.request.url)
   if u.scheme=='https' and u.netloc=='api.github.com':
    hdr={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,accept,content-type,x-github-api-version','access-control-allow-methods':'GET,POST,PUT,OPTIONS'}
    if r.request.method=='OPTIONS':return r.fulfill(status=204,headers=hdr)
    calls.append((r.request.method,u.path))
    if u.path=='/user':return r.fulfill(headers=hdr,json={'id':1,'login':'owner','name':'Synthetic User','avatar_url':origin+'/assets/ustaz/icon-192.png','html_url':'https://github.com/owner','public_repos':2})
    if u.path=='/user/repos':return r.fulfill(headers=hdr,json=repos)
    if u.path.startswith('/repos/'):
     if r.request.method=='GET':return r.fulfill(status=404,headers=hdr,json={'message':'not found'})
     if r.request.method=='PUT':return r.fulfill(headers=hdr,json={'content':{'html_url':'https://github.com/team/demo/blob/main/python-snippet.py'},'commit':{'sha':'fixture'}})
    return r.fulfill(status=400,headers=hdr,json={})
   if not r.request.url.startswith(origin+'/'):return r.abort()
   if u.path.startswith('/api/'):
    if u.path in ('/api/account/vault','/api/account/session'):return r.fulfill(json={'configured':False,'account':None})
    return r.fulfill(json={'status':'ok','hasApiKey':True})
   return r.continue_()
  ctx.route('**/*',route)
  p=ctx.new_page();p.goto(origin+'/#/workspace')
  expect(p.get_by_title('Push to GitHub')).to_have_count(2)
  assert p.evaluate("localStorage.getItem('ming_github_token')===null")
  p.get_by_title('Push to GitHub').last.click()
  expect(p.get_by_text('Guest authorization stays in this tab only',exact=False)).to_be_visible()
  p.get_by_placeholder('ghp_xxxxxxxxxxxxxxxxxxxx').fill(token)
  p.get_by_role('button',name='Connect to GitHub').click()
  combo=p.locator('select').filter(has=p.locator('option[value="team/demo"]'))
  expect(combo).to_be_visible();expect(combo).to_have_value('')
  assert p.evaluate("localStorage.getItem('ming_github_token')===null")
  p.get_by_role('button',name='Create New Repo').click()
  expect(p.get_by_text('Private Repository',exact=True)).to_be_visible()
  expect(p.get_by_label('Private Repository')).to_be_checked()
  p.get_by_role('button',name='Select Existing').click()
  combo.select_option('team/demo')
  before=len(calls);p.get_by_role('button',name='Commit & Push to team/demo').click()
  expect(p.get_by_text('Export blocked for your security.',exact=False)).to_be_visible();assert len(calls)==before
  p.reload();expect(p.get_by_title('Push to GitHub')).to_have_count(2)
  p.get_by_title('Push to GitHub').first.click()
  expect(p.get_by_role('button',name='Connect to GitHub')).to_be_visible()
  p.get_by_placeholder('ghp_xxxxxxxxxxxxxxxxxxxx').fill(token)
  p.get_by_role('button',name='Connect to GitHub').click()
  expect(combo).to_be_visible();combo.select_option('team/demo')
  p.get_by_role('button',name='Commit & Push to team/demo').click()
  expect(p.get_by_text('Successfully pushed to GitHub!',exact=False)).to_be_visible()
  assert [path for method,path in calls if method=='PUT']==['/repos/team/demo/contents/python-snippet.py']
  assert p.evaluate("localStorage.getItem('ming_github_token')===null")
  ctx.close();b.close()
  print('PASS guest GitHub credential cleared and kept only in memory; private default; explicit full-name selection; protected export makes zero requests; mocked correct-repository commit')
finally:server.shutdown()
