"""Offline privacy notices, local page, and attachment consent (synthetic files only)."""
import functools
import http.server
import os
import re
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
            picker.set_input_files([
                {'name':'.env.local','mimeType':'text/plain','buffer':b'FAKE_TOKEN=SYNTHETIC_SECRET_NEVER_SEND'},
                {'name':'.envrc','mimeType':'text/plain','buffer':b'fixture-only'},
                {'name':'ordinary-secret.txt','mimeType':'text/plain','buffer':b'sk'+b'-proj-'+b'x'*80},
                {'name':'fixture-one.txt','mimeType':'text/plain','buffer':b'public example only'},
            ])
            expect(page.locator('[role=status]').filter(has_text=({'en':'Files likely to contain credentials','ug':'مەخپىي ئاچقۇچ','tr':'Kimlik bilgisi','ar':'الملفات التي قد تحتوي'})[lang])).to_be_visible()
            assert page.get_by_text('.env.local', exact=True).count() == 0
            assert page.get_by_text('.envrc', exact=True).count() == 0
            assert page.get_by_text('ordinary-secret.txt', exact=True).count() == 0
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
            assert 'SYNTHETIC_SECRET_NEVER_SEND' not in str(calls)
            assert '.env.local' not in str(calls)
            assert '.envrc' not in str(calls) and 'ordinary-secret.txt' not in str(calls)
            assert ('sk'+'-proj-'+'x'*80) not in str(calls)
            expect(consent).to_have_count(0)
            draft.fill('No attachment')
            expect(send).to_be_enabled()
            if lang == 'en':
                # Synthetic directory handles exercise the modern scanner before getFile.
                page.evaluate('''() => {
                    window.__credentialReads=0; window.__protectedDirReads=0;
                    window.showDirectoryPicker=async()=>({name:'test-project',async *values(){
                        yield {name:'.env.production',kind:'file',async getFile(){window.__credentialReads++;return new File(['SYNTHETIC_SECRET_NEVER_SEND'],'.env.production',{type:'text/plain'})}};
                        yield {name:'.envrc',kind:'file',async getFile(){window.__credentialReads++;return new File(['SYNTHETIC_SECRET_NEVER_SEND'],'.envrc',{type:'text/plain'})}};
                        yield {name:'.ssh',kind:'directory',async *values(){window.__protectedDirReads++;yield {name:'id_ed25519',kind:'file',async getFile(){window.__credentialReads++;return new File(['SYNTHETIC_SECRET_NEVER_SEND'],'id_ed25519')}}}};
                        yield {name:'safe.ts',kind:'file',async getFile(){return new File(['export const example=42;'],'safe.ts',{type:'text/plain'})}};
                    }});
                }''')
                page.locator('#chat-attach-plus-btn').click()
                page.get_by_role('button',name=re.compile(r"^Open Folder")).click()
                expect(page.get_by_text('safe.ts',exact=True)).to_be_visible()
                assert page.evaluate('window.__credentialReads===0 && window.__protectedDirReads===0')
                expect(consent).not_to_be_checked()
                consent.check();send.click()
                page.wait_for_function("() => document.querySelectorAll('.chat-turn').length>=4")
                assert len(calls)==2 and len(calls[-1]['messages'][-1]['attachments'])==1
                assert calls[-1]['messages'][-1]['attachments'][0]['name']=='safe.ts'
                assert 'SYNTHETIC_SECRET_NEVER_SEND' not in str(calls)
                # Repeated direct selections are bounded before transmission.
                draft.fill('Count limit fixture')
                picker.set_input_files([{'name':f'file-{i}.txt','mimeType':'text/plain','buffer':b'fixture only'} for i in range(26)])
                expect(page.get_by_text('Attachment count or request size limit reached.',exact=False)).to_be_visible()
                expect(page.get_by_text('file-24.txt',exact=True)).to_be_visible()
                assert page.get_by_text('file-25.txt',exact=True).count()==0
                assert len(calls)==2
            ctx.close()
            print(f'PASS privacy page, notice and file consent {lang}/{width}')
        browser.close()
finally:
    server.shutdown()
