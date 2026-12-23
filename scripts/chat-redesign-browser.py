"""Guest-only responsive chat layout regression. No live AI or private records."""
import argparse, functools, http.server, json, os, threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--screenshots', type=Path)
args = parser.parse_args()
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}'
stamp = '2026-12-23T00:00:00Z'
messages = [
    {'id':'u1','role':'user','content':'ئەسسالامۇئەلەيكۇم، سۈنئىي ئەقىلنى قانداق ئۆگىنىمەن؟','timestamp':'06:33 PM'},
    {'id':'a1','role':'model','content':'ۋەئەلەيكۇم ئەسسالام! سىزگە ياردەم بېرىمەن.\n\n**بىرىنچى قەدەم:** سۈنئىي ئەقىلنىڭ ئاساسلىرىنى ئۆگىنىش.\n\n- 1-دەرسنى ئوقۇڭ.\n- Python مەشىقى قىلىڭ.\n\nEach step is an opportunity to practice.', 'timestamp':'06:34 PM','modelUsed':'gemini-3.8-flash'},
    {'id':'u2','role':'user','content':'ماڭا Python دىن بىر مىسال بېرىڭ.','timestamp':'06:35 PM'},
    {'id':'a2','role':'model','content':'بۇ ئاددىي مىسالنى سىناپ بېقىڭ.\n\n```python\nfor i in range(3):\n    print(i)\n```', 'timestamp':'06:36 PM','modelUsed':'gemini-3.1-flash-lite'}
]
sessions = [{'id':'example-chat','title':'AI ئۆگىنىش مەشىقى','createdAt':stamp,'updatedAt':stamp,'personaId':'universal','messages':messages}]
def within(loc):
    return loc.evaluate('el=>{let b=el.getBoundingClientRect();return b.left>=-1&&b.right<=innerWidth+1&&b.top>=-1&&b.bottom<=innerHeight+1}')
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
        for lang,w,h,theme in [('ug',320,568,'light'),('ug',390,844,'light'),('ug',1440,900,'light'),('ug',1440,900,'dark'),('en',390,844,'dark'),('tr',390,844,'light'),('ar',390,844,'light')]:
            ctx=browser.new_context(viewport={'width':w,'height':h},service_workers='block',color_scheme=theme)
            values={'app_lang':lang,'app_theme_mode':theme,'app_chat_sessions':json.dumps(sessions),'app_active_session_id':'example-chat'}
            ctx.add_init_script('if(window===window.top){for(const [k,v] of Object.entries('+json.dumps(values)+'))if(!localStorage.getItem(k))localStorage.setItem(k,v)}')
            calls=[]
            def route(r):
                if not r.request.url.startswith(origin+'/'):return r.abort()
                path=urlsplit(r.request.url).path
                if not path.startswith('/api/'):return r.continue_()
                if path in ('/api/account/vault','/api/account/session'):return r.fulfill(json={'configured':False,'account':None})
                if path=='/api/site-config':return r.fulfill(json={'announcement':''})
                if path=='/api/health':return r.fulfill(json={'status':'ok','hasApiKey':True})
                if path=='/api/chat':
                    calls.append(r.request.post_data_json)
                    return r.fulfill(json={'reply':'Synthetic answer','modelUsed':'gemini-3.1-flash-lite'})
                return r.fulfill(status=503,json={'error':'offline fixture'})
            ctx.route('**/*',route);page=ctx.new_page();errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(origin+'/#/workspace')
            expect(page.locator('.chat-turn')).to_have_count(4)
            assert page.locator('html').evaluate("el=>el.classList.contains('dark')") == (theme=='dark')
            expect(page.locator('.chat-answer p').filter(has_text='Each step is an opportunity')).to_have_attribute('dir','auto')
            expect(page.locator('.chat-actual-model').first).to_have_text('gemini-3.8-flash')
            expect(page.locator('.chat-actual-model').last).to_have_text('gemini-3.1-flash-lite')
            for selector in ['#chat-user-input-textarea','#chat-attach-plus-btn','#open-gemini-model-selector-btn','[data-chat-mic]','.chat-form button[type=submit]','#chat-privacy-notice','#header-history-drawer-btn','#header-new-chat-btn']:
                el=page.locator(selector)
                expect(el).to_be_visible()
                assert within(el),(lang,w,selector,el.bounding_box())
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            assert page.locator('.chat-message-scroll').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            if args.screenshots and lang=='ug' and w in (390,1440):
                args.screenshots.mkdir(parents=True,exist_ok=True)
                page.evaluate('document.fonts.ready')
                page.locator('.chat-message-scroll').evaluate('el=>el.scrollTop=0')
                page.screenshot(path=str(args.screenshots/f'chat-{w}-{theme}.png'),animations='disabled')
            page.locator('#header-history-drawer-btn').click()
            dialog=page.locator('#chatgpt-drawer-panel');expect(dialog).to_be_visible()
            expect(dialog).to_contain_text('AI ئۆگىنىش مەشىقى')
            page.locator('#close-chatgpt-drawer-btn').press('Escape')
            expect(dialog).to_have_count(0)
            page.locator('#header-new-chat-btn').click()
            expect(page.locator('.chat-empty')).to_be_visible()
            starter=page.locator('.chat-starters button').first
            expect(starter).to_be_enabled()
            starter.click()
            draft=page.locator('#chat-user-input-textarea')
            expect(draft).not_to_have_value('')
            assert not calls,'Starter unexpectedly sent a message'
            if args.screenshots and lang=='ug' and w in (390,1440):
                draft.fill('')
                draft.blur()
                page.screenshot(path=str(args.screenshots/f'chat-empty-{w}-{theme}.png'),animations='disabled')
                starter.click()
            page.locator('.chat-form button[type=submit]').click()
            expect(page.get_by_text('Synthetic answer',exact=True)).to_be_visible()
            assert len(calls)==1 and not errors,errors
            # Previous conversation remains accessible after the new one.
            page.locator('#header-history-drawer-btn').click()
            expect(dialog).to_contain_text('AI ئۆگىنىش مەشىقى')
            ctx.close()
            print(f'PASS redesigned chat {lang}/{w}/{theme}',flush=True)
        browser.close()
finally:
    server.shutdown()
