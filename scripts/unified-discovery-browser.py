"""Unified search across public manifests and local tools; synthetic personal data only."""
import functools,http.server,os,json,threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
from browser_release_headers import ReleaseHeaderHandler
class Handler(ReleaseHeaderHandler):
 def do_GET(self):
  if self.path.split('?')[0]=='/ustaz/learn':self.path='/assets/ustaz/index.html'
  elif self.path.startswith('/ustaz/progress-transfer.js'):self.path='/assets/ustaz/progress-transfer.js'
  super().do_GET()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
news=json.loads((ROOT/'public/assets/ai-news/published.json').read_text())['articles'][0]
published=json.loads((ROOT/'public/assets/ai-resources/published.json').read_text())
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox'])
  for lang,width,theme,hidden in [('ug',1440,'midnight',False),('ug',320,'sepia',False),('en',768,'light',True),('ar',390,'dark',False),('tr',390,'oled',False)]:
   ctx=browser.new_context(viewport={'width':width,'height':850},service_workers='block')
   ctx.add_init_script(f"""localStorage.setItem('app_lang',{json.dumps(lang)});localStorage.setItem('app_theme_mode',{json.dumps(theme)});
   if(!localStorage.getItem('ai-ustaz-pilot-v1'))localStorage.setItem('ai-ustaz-pilot-v1',JSON.stringify({{active:17,done:[0],best:{{0:75}},drafts:{{17:'fixture draft'}}}}));""")
   posts=[];external=[]
   def route(r):
    if not r.request.url.startswith(origin+'/'):external.append(r.request.url);return r.abort()
    path=urlsplit(r.request.url).path
    if r.request.method!='GET':posts.append(path)
    if not path.startswith('/api/'):return r.continue_()
    if path in ['/api/account/vault','/api/account/session']:return r.fulfill(json={'configured':False,'account':None})
    if path=='/api/site-config':return r.fulfill(json={'announcement':'','modules':{'imageStudio':not hidden,'codingStudio':True,'languageTutor':True,'contractBuilder':True}})
    if path=='/api/health':return r.fulfill(json={'status':'ok','hasApiKey':False})
    return r.fulfill(status=503,json={'error':'fixture'})
   ctx.route('**/*',route)
   page=ctx.new_page()
   page.goto(origin+'/#/tools')
   expect(page.locator('[data-tool-card]')).to_have_count(22 if hidden else 23)
   if hidden:
    tool_search=page.locator('.tool-catalog-search input')
    tool_search.fill('#6');expect(page.locator('[data-tool-card]')).to_have_count(0)
    tool_search.fill('#7');expect(page.locator('[data-tool-card="languageTutor"]')).to_be_visible()
   page.locator('#command-palette-trigger-btn').click()
   dialog=page.get_by_role('dialog');search=dialog.locator('input')
   expect(dialog).to_be_visible();expect(search).to_be_focused()
   assert dialog.evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'),(lang,width)
   search.fill('6')
   expect(dialog.locator('[data-discovery-result]')).to_have_count(1 if hidden else 2)
   expect(dialog.locator('[data-discovery-result="lesson-6"]')).to_be_visible()
   if not hidden:
    expect(dialog.locator('[data-discovery-result="nav-imageStudio"]')).to_be_visible()
    search.fill('٦-قورال');expect(dialog.locator('[data-discovery-result]')).to_have_count(1)
    search.fill('FLUX');expect(dialog.locator('[data-discovery-result="nav-imageStudio"]')).to_be_visible()
   search.fill('Language Tutor');expect(dialog.locator('[data-discovery-result="nav-languageTutor"]')).to_be_visible()
   search.fill('knowledge base');expect(dialog.locator('[data-discovery-result="nav-knowledge"]')).to_be_visible()
   search.fill('#22');expect(dialog.locator('[data-discovery-result="nav-cloudSync"]')).to_be_visible()
   search.fill('lesson 6');expect(dialog.locator('[data-discovery-result]')).to_have_count(1)
   search.fill('no-such-result-xyz');expect(dialog.locator('[data-discovery-result]')).to_have_count(0)
   dialog.locator('.discovery-input button').click();expect(search).to_be_focused()
   search.fill(news['title']);result=dialog.locator('[data-discovery-result="news:'+news['id']+'"]');expect(result).to_be_visible()
   result.click();expect(page.locator('[data-resource-mode="archive"]')).to_be_visible();expect(page.locator('#ai-news ul.ai-news-item, #ai-news li.ai-news-item')).to_have_count(1)
   assert page.url.endswith('?item='+news['id'])
   expect(page.locator('#ai-news')).to_contain_text(news['title'])
   page.locator('.ai-archive-search button').click();expect(page.locator('.ai-archive-search input')).to_be_focused()
   page.locator('#command-palette-trigger-btn').click();search.fill('Dive into Deep Learning')
   dialog.locator('[data-discovery-result="books:https://d2l.ai/"]').click()
   expect(page.locator('#ai-library')).to_be_visible()
   expect(page.locator('#ai-library li')).to_have_count(4) # one book and its three guide steps
   expect(page.locator('#ai-library')).to_contain_text('Dive into Deep Learning')
   page.locator('#command-palette-trigger-btn').click();search.fill('CS50P')
   dialog.locator('[data-discovery-result="videos:JP7ITIXGpHk"]').click()
   expect(page.locator('#ai-videos')).to_be_visible();expect(page.locator('#ai-videos')).to_contain_text('CS50P')
   expect(page.locator('iframe')).to_have_count(0)
   page.locator('#command-palette-trigger-btn').click();search.fill('lesson 6');search.press('Enter')
   expect(page).to_have_url(origin+'/ustaz/learn#browse-6')
   expect(page.locator('#lesson h2')).to_contain_text('ماشىنا ئۆگىنىشى')
   assert page.evaluate("JSON.parse(localStorage.getItem('ai-ustaz-pilot-v1')).active")==17
   page.locator('#resume').click()
   assert page.evaluate("JSON.parse(localStorage.getItem('ai-ustaz-pilot-v1')).active")==17
   page.goto(origin+'/#/workspace')
   if width<768:
    page.locator('.workspace-mobile-settings > button').click()
    page.locator('.workspace-mobile-search').click()
   else:
    expect(page.locator('#command-palette-trigger-btn')).to_be_visible()
    page.locator('#command-palette-trigger-btn').click()
    expect(dialog).to_be_visible()
    page.keyboard.press('Control+k');expect(dialog).to_have_count(0)
    page.keyboard.press('Control+k')
   expect(dialog).to_be_visible();search.fill('6');dialog.locator('[data-discovery-filter="lesson"]').click()
   expect(dialog.locator('[data-discovery-result]')).to_have_count(1)
   dialog.locator('input').press('Escape');expect(dialog).to_have_count(0)
   if width<768:expect(page.locator('.workspace-mobile-settings > button')).to_be_focused()
   assert not posts,posts
   assert not [url for url in external if 'youtube' in url],external
   ctx.close();print(f'PASS discovery {lang} {width}px {theme}: exact numbering, public archive links, bookmark, keyboard, no POST or video embed',flush=True)
  browser.close()
finally:server.shutdown()
