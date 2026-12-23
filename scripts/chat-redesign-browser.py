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
        for lang,w,h,theme in [('ug',320,568,'light'),('ug',390,844,'light'),('ug',1100,800,'light'),('ug',1440,900,'light'),('ug',1600,900,'sepia'),('ug',1440,900,'dark'),('en',1100,800,'light'),('tr',1100,800,'light'),('ar',1100,800,'light'),('en',390,844,'dark'),('tr',390,844,'light'),('ar',390,844,'light')]:
            ctx=browser.new_context(viewport={'width':w,'height':h},service_workers='block',color_scheme='dark' if theme=='dark' else 'light')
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
            # Three existing site links and the account control appear once,
            # integrated in the wide chat header but at the bottom on phones.
            expect(page.locator('.split-topbar')).to_have_count(1)
            expect(page.locator('.split-nav a')).to_have_count(3)
            expect(page.locator('#visitor-account-button')).to_have_count(1)
            if w >= 1100:
                expect(page.locator('#main-app-header .chat-inline-navigation .split-topbar')).to_be_visible()
                header=page.locator('#main-app-header').bounding_box()
                toolbar=page.locator('.chat-toolbar').bounding_box()
                assert toolbar['y'] <= header['y']+header['height']+1, (header, toolbar)
                assert header['height']+toolbar['height'] <= 120, (header, toolbar)
                boxes=[page.locator(sel).bounding_box() for sel in ['.workspace-header-brand','.chat-inline-navigation','.workspace-header-actions']]
                for i, a in enumerate(boxes):
                    for b in boxes[i+1:]:
                        assert a['x']+a['width']<=b['x']+1 or b['x']+b['width']<=a['x']+1, (lang,w,boxes)
                for selector in ['.split-nav a[href="#/home"]','.split-nav a[href="#/workspace"]','.split-nav a[href="#/tools"]','#visitor-account-button','#command-palette-trigger-btn','#lang-selector-btn','#theme-toggle-btn']:
                    expect(page.locator(selector)).to_be_visible()
                    assert within(page.locator(selector)), (lang,w,selector)
                if w==1440 and theme=='light':
                    page.locator('#visitor-account-button').click()
                    expect(page.locator('#visitor-account-dialog')).to_be_visible()
                    page.locator('#visitor-account-dialog').press('Escape')
                    expect(page.locator('#visitor-account-dialog')).not_to_be_visible()
                    draft=page.locator('#chat-user-input-textarea')
                    draft.fill('Resize draft fixture')
                    page.set_viewport_size({'width':390,'height':844})
                    expect(page.locator('#main-app-header .split-topbar')).to_have_count(0)
                    expect(page.locator('.split-topbar')).to_be_visible()
                    expect(draft).to_have_value('Resize draft fixture')
                    page.set_viewport_size({'width':w,'height':h})
                    expect(page.locator('#main-app-header .split-topbar')).to_be_visible()
                    expect(draft).to_have_value('Resize draft fixture')
                    draft.fill('')
            elif w<768:
                expect(page.locator('#main-app-header .split-topbar')).to_have_count(0)
                bar=page.locator('.split-topbar').bounding_box()
                assert bar['y']+bar['height'] >= h-2, bar

            if args.screenshots and lang=='ug' and w in (390,1100,1440,1600):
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
            if args.screenshots and lang=='ug' and w in (390,1100,1440,1600):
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
