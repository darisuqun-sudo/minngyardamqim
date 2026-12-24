"""Offline privacy notices, local page, and attachment consent (synthetic files only)."""
import functools
import http.server
import os
from pathlib import Path
import threading
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from browser_release_headers import ReleaseHeaderHandler

ROOT = Path(__file__).resolve().parents[1]
DIST = Path(os.getenv('INTIL_AUDIT_DIST', ROOT / 'dist'))
assert (DIST / 'privacy.html').is_file(), 'Build first'
index = (DIST / 'index.html').read_text()
assert 'ئۇيغۇرچە AI ئۆگىنىش ۋە قوراللار' in index
assert 'rel="canonical" href="https://intil.umutwar.com/"' in index
robots = (DIST / 'robots.txt').read_text()
assert all('Disallow: '+path in robots for path in ['/api/', '/yusuf', '/admin', '/ustaz/projects'])
sitemap = (DIST / 'sitemap.xml').read_text()
assert all(path in sitemap for path in ['https://intil.umutwar.com/','https://intil.umutwar.com/ustaz/learn','https://intil.umutwar.com/privacy.html'])
assert '/yusuf' not in sitemap and '/admin' not in sitemap and '/ustaz/projects' not in sitemap
print('PASS public metadata and sitemap; private/admin routes excluded')
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(ReleaseHeaderHandler, directory=str(DIST)))
threading.Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as p:
        executable = os.getenv('CHROMIUM_PATH') or os.getenv('CHROMIUM_EXECUTABLE') or p.chromium.executable_path
        browser = p.chromium.launch(executable_path=executable, args=['--no-sandbox'])
        for lang, width in [('ug',320), ('en',390), ('tr',1440), ('ar',390)]:
            ctx = browser.new_context(viewport={'width':width,'height':850}, service_workers='block')
            ctx.add_init_script(f"localStorage.setItem('app_lang','{lang}')")
            calls = []
            def route(r):
                if not r.request.url.startswith(origin + '/'): return r.abort()
                path = urlsplit(r.request.url).path
                if not path.startswith('/api/'): return r.continue_()
                if path in ['/api/account/vault', '/api/account/session']: return r.fulfill(json={'configured':False,'account':None})
                if path == '/api/site-config': return r.fulfill(json={'announcement':''})
                if path == '/api/health': return r.fulfill(json={'status':'ok','hasApiKey':False})
                if path == '/api/chat':
                    calls.append(r.request.post_data_json)
                    return r.fulfill(json={'reply':'Synthetic answer','modelUsed':'fixture'})
                return r.fulfill(status=503,json={'error':'offline fixture'})
            ctx.route('**/*', route)
            page = ctx.new_page()
            page.goto(origin+'/#/home')
            expect(page.locator('#footer-privacy-link')).to_have_attribute('href','/privacy.html')
            page.goto(origin+'/#/tools')
            expect(page.locator('#tools-privacy-notice')).to_be_visible()
            page.goto(origin+'/privacy.html')
            expect(page.locator('html')).to_have_attribute('lang','ug')
            expect(page.locator('a[href="https://aistudio.google.com/docs/terms#data-use-unpaid"]')).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), 'privacy page horizontal overflow'
            page.goto(origin+'/#/workspace')
            notice = page.locator('#chat-privacy-notice')
            expect(notice).to_be_visible()
            draft = page.locator('#chat-user-input-textarea')
            picker = page.locator('#assistant-chat-container > input[type=file]').first
            send = page.locator('.chat-form button[type=submit]')
            draft.fill('Synthetic file for testing')
            picker.set_input_files({'name':'fixture-one.txt','mimeType':'text/plain','buffer':b'public example only'})
            consent = page.locator('#chat-attachment-consent')
            expect(consent).to_be_visible()
            expect(consent).not_to_be_checked()
            expect(send).to_be_disabled()
            draft.press('Enter')
            assert not calls, 'Enter bypassed attachment consent'
            consent.check()
            expect(send).to_be_enabled()
            picker.set_input_files({'name':'fixture-two.txt','mimeType':'text/plain','buffer':b'public example two'})
            expect(consent).not_to_be_checked()
            expect(send).to_be_disabled()
            consent.check()
            send.click()
            page.wait_for_function("()=>(document.body.innerText.includes('Synthetic answer'))")
            assert len(calls) == 1 and len(calls[0]['messages'][-1]['attachments']) == 2
            expect(consent).to_have_count(0)
            draft.fill('No attachment')
            expect(send).to_be_enabled()
            ctx.close()
            print(f'PASS privacy page, notice and file consent {lang}/{width}')
        browser.close()
finally:
    server.shutdown()
