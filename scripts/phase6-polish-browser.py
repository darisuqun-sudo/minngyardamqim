"""Brand parity and enforced public CSP exercised in Chromium, isolated loopback + mocked origins."""
import functools,http.server,json,os,threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
from browser_release_headers import ReleaseHeaderHandler,general
ROOT=Path(__file__).resolve().parents[1]
class Handler(ReleaseHeaderHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
  for lang,brand,width in [('ug','مىنىڭ ياردەمچىم',320),('en','My Assistant',1440),('tr','Asistanım',390),('ar','مساعدي',768)]:
   ctx=browser.new_context(viewport={'width':width,'height':850},reduced_motion='reduce',service_workers='block')
   ctx.add_init_script(f"if(window===window.top&&!localStorage.getItem('app_lang'))localStorage.setItem('app_lang',{json.dumps(lang)});")
   seen=[];errors=[];writes=[]
   def route(r):
    url=r.request.url;path=urlsplit(url).path
    if url.startswith('https://api.github.com/'):seen.append(url);return r.fulfill(json={'fixture':True},headers={'Access-Control-Allow-Origin':'*'})
    if url.startswith('https://www.youtube-nocookie.com/'):seen.append(url);return r.fulfill(content_type='text/html',body='<html><body>Fixture video only</body></html>')
    if not url.startswith(origin+'/'):seen.append(url);return r.abort()
    if r.request.method!='GET':writes.append(path);return r.abort()
    if path=='/assets/csp-fixture.js':return r.fulfill(content_type='text/javascript',body="window.__approvedScript=true;try{new Function('window.__unsafeEval=true')()}catch(e){window.__evalBlocked=true}")
    if path in ('/api/account/session','/api/account/vault'):return r.fulfill(json={'configured':False,'account':None})
    if path=='/api/site-config':return r.fulfill(json={'announcement':''})
    if path=='/api/health':return r.fulfill(json={'status':'ok','hasApiKey':False})
    if path.startswith('/api/'):return r.fulfill(status=503,json={'error':'fixture'})
    return r.continue_()
   ctx.route('**/*',route);pg=ctx.new_page();pg.on('pageerror',lambda e:errors.append(str(e)))
   res=pg.goto(origin+'/#/home');assert res.headers['content-security-policy']==general['Content-Security-Policy']
   expect(pg.locator('.workspace-header-brand')).to_contain_text(brand)
   expect(pg.locator('.studio-eyebrow')).to_have_text(brand)
   expect(pg.locator('#main-app-footer')).to_contain_text(brand)
   assert pg.title().startswith(brand+' | ')
   assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   assert pg.locator('.studio-welcome-chevron').evaluate("e=>getComputedStyle(e).transitionDuration")=='0s'
   if lang=='ug':
    manifest=pg.evaluate("fetch('/manifest.json').then(r=>r.json())");assert manifest['short_name']==brand and manifest['name'].startswith(brand)
    # Preference sync between tabs, no changes to course/account records.
    other=ctx.new_page();other.goto(origin+'/#/home')
    toggle=pg.locator('.studio-welcome-toggle');other_toggle=other.locator('.studio-welcome-toggle')
    expect(toggle).to_have_attribute('aria-expanded','true')
    expect(other_toggle).to_have_attribute('aria-expanded','true')
    toggle.click();expect(other_toggle).to_have_attribute('aria-expanded','false')
    other_toggle.click();expect(toggle).to_have_attribute('aria-expanded','true')
    other.close()
    # Browser enforcement is tested against inert synthetic destinations only.
    pg.evaluate("""()=>{
      window.__violations=[];
      document.addEventListener('securitypolicyviolation',e=>{if(e.disposition==='enforce')window.__violations.push(e.effectiveDirective)});
      fetch('https://blocked.invalid/probe').catch(()=>{});
      const inline=document.createElement('script');inline.textContent='window.__unsafeInline=true';document.body.append(inline);
      const remote=document.createElement('script');remote.src='https://blocked.invalid/script.js';document.body.append(remote);
      const handler=document.createElement('button');handler.setAttribute('onclick','window.__unsafeHandler=true');document.body.append(handler);handler.click();
      const allowed=document.createElement('script');allowed.src='/assets/csp-fixture.js';document.body.append(allowed);
      const frame=document.createElement('iframe');frame.src='https://blocked.invalid/frame';frame.name='fixture-frame';document.body.append(frame);
      const form=document.createElement('form');form.action='https://blocked.invalid/form';form.target='fixture-frame';document.body.append(form);form.submit();
    }""")
    pg.wait_for_function("()=>(['connect-src','frame-src','form-action'].every(x=>window.__violations.includes(x)))")
    pg.wait_for_function("()=>(['script-src-elem','script-src-attr','script-src'].every(x=>window.__violations.includes(x))&&window.__approvedScript&&window.__evalBlocked)")
    assert pg.evaluate('!window.__unsafeInline&&!window.__unsafeHandler&&!window.__unsafeEval')
    assert not any('blocked.invalid' in url for url in seen),seen
    # Approved embed and GitHub service origin still work, no real external traffic.
    assert pg.evaluate("fetch('https://api.github.com/fixture').then(r=>r.json()).then(r=>r.fixture)") is True
    pg.evaluate("""()=>{const frame=document.createElement('iframe');frame.id='fixture-allowed-video';frame.src='https://www.youtube-nocookie.com/embed/fixture';document.body.append(frame)}""")
    expect(pg.frame_locator('#fixture-allowed-video').get_by_text('Fixture video only')).to_be_visible()
   assert not writes,writes
   assert not errors,errors
   ctx.close();print(f'PASS phase 6 {lang}/{width}: exact brand, title, guide motion, real CSP; no live provider data',flush=True)
  browser.close()
finally:server.shutdown()
