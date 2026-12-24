"""Tool catalogue: four locales, responsive themes, routing, filter/search and module visibility."""
import functools, http.server, os, threading, json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox'])
  for lang,width,theme in [('ug',1440,'sepia'),('ug',320,'dark'),('en',768,'light'),('tr',390,'oled'),('ar',1280,'dark')]:
   ctx=browser.new_context(viewport={'width':width,'height':900},service_workers='block')
   ctx.add_init_script(f"localStorage.setItem('app_lang',{json.dumps(lang)});localStorage.setItem('app_theme_mode',{json.dumps(theme)})")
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
   page=ctx.new_page()
   page.goto(origin+'/#/tools')
   cards=page.locator('[data-tool-card]')
   expect(cards).to_have_count(23)
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(lang,width)
   assert page.locator('html').get_attribute('dir')==('rtl' if lang in ['ug','ar'] else 'ltr')
   expect(page.locator('#tools-privacy-notice')).to_be_visible()
   assert cards.evaluate_all('(items)=>items.every(a=>a.querySelector("h3").textContent.trim() && a.querySelector("p").textContent.trim() && a.getAttribute("href")==="#/tools/"+a.dataset.toolCard)')
   if os.getenv('TOOL_CATALOG_SCREENSHOTS') and lang=='ug' and width==1440:
    page.screenshot(path='/tmp/intil-tools-desktop.png')
   if os.getenv('TOOL_CATALOG_SCREENSHOTS') and lang=='ug' and width==320:
    page.screenshot(path='/tmp/intil-tools-mobile.png')
   page.locator('[data-tool-category="1"]').click()
   expect(cards).to_have_count(7)
   expect(page.locator('[data-tool-category="1"]')).to_have_attribute('aria-pressed','true')
   page.locator('.tool-catalog-filters button').first.click()
   search=page.locator('.tool-catalog-search input')
   first_label=cards.first.locator('h3').inner_text()
   search.fill(first_label[:1]+'ـ'+first_label[1:] if lang in ['ug','ar'] else first_label)
   assert 0<cards.count()<23
   expect(page.locator('[data-tool-card="productivity"]')).to_be_visible()
   page.locator('.tool-catalog-search button').click()
   expect(cards).to_have_count(23)
   expect(search).to_be_focused()
   for query,tool in [('6','imageStudio'),('#6','imageStudio'),('6-قورال','imageStudio'),('٦-قورال','imageStudio'),('۶','imageStudio'),('FLUX','imageStudio'),('Language Tutor','languageTutor'),('voice memo','voicememos'),('#22','cloudSync'),('knowledge base','knowledge')]:
    search.fill(query)
    expect(cards).to_have_count(1)
    expect(cards.first).to_have_attribute('data-tool-card',tool)
   search.fill('codingStudio')
   expect(cards).to_have_count(1)
   expect(cards.first).to_have_attribute('data-tool-card','codingStudio')
   search.fill('zzzz-no-such-tool')
   expect(cards).to_have_count(0)
   expect(page.locator('.tool-catalog-empty')).to_be_visible()
   page.locator('.tool-catalog-empty button').click()
   expect(cards).to_have_count(23)
   expect(search).to_be_focused()
   search.fill('calendar')
   expect(cards).to_have_count(1)
   cards.first.focus()
   cards.first.press('Enter')
   expect(page).to_have_url(origin+'/#/tools/calendar')
   expect(page.locator('#calendar-view-container')).to_be_visible()
   page.locator('.split-tool-back button').click()
   expect(cards).to_have_count(23)
   assert not calls,calls
   ctx.close()
   print(f'PASS catalogue {lang} {width}px {theme}: filters, search, keyboard navigation, back, no horizontal overflow or AI call',flush=True)
  browser.close()
finally:
 server.shutdown()
