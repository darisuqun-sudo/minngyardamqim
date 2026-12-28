"""Verify the repaired Midnight theme via the actual desktop/mobile controls."""
import functools,http.server,json,os,threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
from browser_release_headers import ReleaseHeaderHandler
class Quiet(ReleaseHeaderHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
tools=['productivity','projects','calendar','knowledge','codingStudio','imageStudio','languageTutor','contractBuilder','promptlab','voicememos','webReader','blueprint','analytics','okrGoals','standup','mindmap','flashcards','financeAndHabits','focus','mindfulness','docExporter','cloudSync','settings']
def color(page,selector,prop='backgroundColor'):
 return page.locator(selector).first.evaluate('(el,prop)=>getComputedStyle(el)[prop]',prop)
def assert_midnight(page):
 expect(page.locator('html')).to_have_class('dark theme-midnight')
 page.wait_for_function("()=>(getComputedStyle(document.querySelector('.workspace-shell')).backgroundColor==='rgb(16, 22, 35)')")
 assert page.locator('.workspace-shell').evaluate("e=>getComputedStyle(e).getPropertyValue('--workspace-accent').trim()")=='#9dc6ff'
 assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--color-slate-900').trim()")=='#182236'
def no_overflow(page):
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2'), page.url
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
  for lang,width in [('ug',1440),('ug',320),('en',1100),('tr',390),('ar',1100)]:
   ctx=browser.new_context(viewport={'width':width,'height':900},service_workers='block')
   ctx.add_init_script(f"if(!localStorage.getItem('app_lang'))localStorage.setItem('app_lang',{json.dumps(lang)});if(!localStorage.getItem('app_theme_mode'))localStorage.setItem('app_theme_mode','dark');")
   calls=[]
   def route(r):
    if not r.request.url.startswith(origin+'/'):return r.abort()
    path=urlsplit(r.request.url).path
    if not path.startswith('/api/'):return r.continue_()
    if r.request.method!='GET':calls.append(path)
    if path in ['/api/account/vault','/api/account/session']:return r.fulfill(json={'configured':False,'account':None})
    if path=='/api/site-config':return r.fulfill(json={'announcement':''})
    if path=='/api/health':return r.fulfill(json={'status':'ok','hasApiKey':False})
    return r.fulfill(status=503,json={'error':'fixture'})
   ctx.route('**/*',route)
   page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(origin+'/#/tools');expect(page.locator('[data-tool-card]')).to_have_count(23)
   page.wait_for_function("()=>(getComputedStyle(document.querySelector('.workspace-shell')).backgroundColor==='rgb(20, 30, 27)')")
   if width>=768:
    page.locator('#theme-toggle-btn').click();expect(page.locator('.workspace-theme-menu [data-theme-swatch]')).to_have_count(6)
    expect(page.locator('.workspace-theme-menu [data-theme-choice=dark]')).to_have_attribute('aria-pressed','true')
    page.locator('.workspace-theme-menu [data-theme-choice=midnight]').click()
    expect(page.locator('#theme-toggle-btn')).to_be_focused()
   else:
    page.locator('.workspace-mobile-settings > button').click()
    theme=page.locator('#workspace-mobile-preferences select').nth(1)
    expect(theme.locator('option')).to_have_count(6)
    theme.select_option('midnight')
    page.keyboard.press('Escape')
   assert_midnight(page)
   assert color(page,'.tool-catalog-card')=='rgb(24, 34, 54)'
   assert color(page,'.tool-catalog-card h3','color')=='rgb(233, 239, 250)'
   assert color(page,'.tool-catalog-card p','color')=='rgb(181, 194, 215)'
   no_overflow(page)
   if os.getenv('MIDNIGHT_SCREENSHOTS') and lang=='ug':
    page.screenshot(path=f'/tmp/intil-midnight-tools-{width}.png')
   page.reload();expect(page.locator('[data-tool-card]')).to_have_count(23);assert_midnight(page)
   for hash,selector in [('#/home','.studio-hero'),('#/workspace','.chat-form'),('#/resources/news','.ai-resource-hub')]:
    page.goto(origin+'/'+hash);expect(page.locator(selector).first).to_be_visible();assert_midnight(page);no_overflow(page)
    if os.getenv('MIDNIGHT_SCREENSHOTS') and lang=='ug' and hash=='#/home':
     page.screenshot(path=f'/tmp/intil-midnight-home-{width}.png')
   if lang=='ug':
    for tool in tools:
     page.goto(origin+'/?navy='+tool+'#/tools/'+tool)
     expect(page.locator('.split-tool-back')).to_be_visible()
     expect(page.locator('main h1,main h2').first).to_be_visible()
     assert_midnight(page);no_overflow(page)
    print(f'PASS Midnight all {len(tools)} tool views at {width}px',flush=True)
   page.goto(origin+'/#/tools/settings');expect(page.locator('#settings-sync-container')).to_be_visible()
   expect(page.locator('#settings-sync-container [data-theme-choice=midnight]')).to_have_attribute('aria-pressed','true')
   for mode,expected in [('light','rgb(243, 245, 242)'),('sepia','rgb(243, 234, 215)'),('oled','rgb(0, 0, 0)'),('dark','rgb(20, 30, 27)'),('midnight','rgb(16, 22, 35)')]:
    page.locator(f'#settings-sync-container [data-theme-choice={mode}]').click()
    page.wait_for_function("expected=>getComputedStyle(document.querySelector('.workspace-shell')).backgroundColor===expected",arg=expected)
   assert not calls,calls
   assert not errors,errors
   ctx.close()
   print(f'PASS Midnight {lang} {width}px: setting controls, saved preference, home/chat/archive/tools, six themes',flush=True)
  browser.close()
finally:server.shutdown()
