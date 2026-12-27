"""Five genuine local starter projects, strict-CSP UI, guest and offline downloads."""
import functools
import http.server
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from browser_release_headers import ReleaseHeaderHandler

ROOT = Path(__file__).resolve().parents[1]
FILES = ['01_clean', '02_evidence', '03_approval', '04_local_web', '05_evaluate']
LESSONS = [12, 21, 22, 27, 32]
KEY = 'ai-ustaz-pilot-v1'
SEED = {'active': 17, 'done': [0, 1], 'best': {'0': 75}, 'drafts': {'0': 'existing evidence'}, 'project': [True, False, True], 'review': [0]}


class Handler(ReleaseHeaderHandler):
    def log_message(self, *_args):
        pass

    def do_GET(self):
        path = urlsplit(self.path).path
        if path in ['/api/account/session','/api/account/vault']:
            body=b'{"configured":false,"account":null}'
            self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body);return
        if path == '/ustaz/learn':
            self.path = '/assets/ustaz/index.html'
        elif path == '/ustaz/projects':
            self.path = '/assets/ustaz/projects.html'
        elif path.startswith('/ustaz/'):
            self.path = '/assets' + path
        super().do_GET()


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}'


def starter_source(name):
    return (ROOT/'dist/assets/ustaz/starter'/f'{name}.py.txt').read_bytes()


try:
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
        tmp = Path(tmp)
        for name, count in zip(FILES, [3, 3, 3, 2, 3]):
            (tmp/f'{name}.py').write_bytes(starter_source(name))
            run = subprocess.run([sys.executable, str(tmp/f'{name}.py'), '--test'], cwd=tmp, capture_output=True, text=True, check=True, timeout=15)
            assert f'Ran {count} tests' in run.stderr and 'OK' in run.stderr
            demo = subprocess.run([sys.executable, str(tmp/f'{name}.py')], cwd=tmp, capture_output=True, text=True, check=True, timeout=15).stdout
            if name == '01_clean':
                assert json.loads(demo) == {'lessons': 2, 'minutes': 35, 'rejected': 1}
            elif name == '02_evidence':
                assert demo.splitlines() == ["library {'status': 'supported', 'sources': [(1, 'The library opens at 09:00.')]}", "cafe {'status': 'missing', 'sources': []}"]
            elif name == '03_approval':
                assert demo.splitlines() == ['blocked', 'local receipt', 'already simulated']
            elif name == '05_evaluate':
                assert demo.splitlines() == ["exact 5/8 [(' Python ', 'python', None), ('RAG', 'rag', None), ('Agent', 'agent', None)]", 'normalized 8/8 []']
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or p.chromium.executable_path, args=['--no-sandbox'])
        # Exercise the actual local Python server entry point, not just reply().
        proc = subprocess.Popen([sys.executable, str(tmp/'04_local_web.py'), '--serve'], cwd=tmp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        try:
            import time
            import urllib.request
            for attempt in range(30):
                if proc.poll() is not None:
                    raise AssertionError(proc.stderr.read())
                try:
                    with urllib.request.urlopen('http://127.0.0.1:8765/', timeout=1) as response:
                        assert response.status == 200
                        assert response.headers['Content-Security-Policy'].startswith("default-src 'none'")
                    break
                except OSError:
                    time.sleep(.1)
            else:
                raise AssertionError('local demo server not ready')
            page = browser.new_page()
            page.goto('http://127.0.0.1:8765/')
            expect(page.locator('h1')).to_have_text('قائىدە ئۈلگىسى (ھەقىقىي AI مودېلى ئەمەس)')
            assert page.locator('html').get_attribute('dir')=='rtl'
            expect(page.locator('p')).to_have_text('Enter a topic.')
            for topic, answer in [('Python','Practice a list.'),('RAG','Check a source.'),('unknown','No matching rule.'),('<script>','No matching rule.')]:
                page.locator('input').fill(topic)
                page.locator('button').click()
                expect(page.locator('p')).to_have_text(answer)
                expect(page.locator('script')).to_have_count(0)
            page.goto('http://127.0.0.1:8765/?topic='+('a'*121))
            expect(page.locator('p')).to_have_text('Topic too long.')
            page.close()
        finally:
            proc.terminate()
            proc.wait(timeout=5)

        for width, scheme in [(1440, 'light'), (320, 'dark'), (390, 'light')]:
            ctx = browser.new_context(viewport={'width': width, 'height': 850}, color_scheme=scheme, service_workers='block', accept_downloads=True)
            ctx.add_init_script(f"if(!localStorage.getItem({json.dumps(KEY)}))localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(SEED))})")
            errors, external, writes = [], [], []
            def intercept(route):
                req = route.request
                if req.url.startswith('blob:'):
                    return route.continue_()
                if not req.url.startswith(origin+'/'):
                    external.append(req.url)
                    return route.abort()
                if req.method != 'GET':
                    writes.append(req.url)
                    return route.abort()
                if urlsplit(req.url).path.startswith('/api/'):
                    return route.fulfill(json={'configured':False,'account':None})
                return route.continue_()
            ctx.route('**/*', intercept)
            page = ctx.new_page()
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(origin+'/ustaz/learn#browse-1')
            before = page.evaluate('(key)=>localStorage.getItem(key)', KEY)
            page.locator('#starter-project-center').click()
            expect(page.locator('#starter-projects')).to_be_visible()
            expect(page.locator('.starter-card')).to_have_count(5)
            assert page.locator('html').get_attribute('dir') == 'rtl'
            assert page.locator('main').evaluate("el=>getComputedStyle(el).fontFamily.includes('UKIJ Ekran Web')")
            if scheme == 'dark':
                assert page.locator('html').evaluate("el=>getComputedStyle(el).colorScheme") == 'dark'
            for i, (name, lesson) in enumerate(zip(FILES, LESSONS), 1):
                card = page.locator(f'#starter-{i}')
                card.locator('summary').click()
                expect(card).to_have_attribute('open', '')
                expect(card.locator('ol li')).to_have_count(3)
                expect(card.locator(f'a[href="/ustaz/learn#practice-preview-{lesson}"]')).to_be_visible()
                expect(card.locator('a[href="/ustaz/learn#learner-portfolio"]')).to_be_visible()
                assert card.locator('.download').bounding_box()['height'] >= 44
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
                with page.expect_download() as event:
                    card.locator('.download').click()
                download = event.value
                assert download.suggested_filename == f'{name}.py'
                assert Path(download.path()).read_bytes() == starter_source(name)
                # Follow the lesson-practice link, confirm exact target (and no progress mutation).
                card.locator(f'a[href="/ustaz/learn#practice-preview-{lesson}"]').click()
                expect(page.locator('#practice-workshop')).to_have_attribute('data-practice-lesson',str(lesson))
                expect(page.locator('#practice')).to_be_focused()
                assert page.evaluate('(key)=>localStorage.getItem(key)', KEY) == before
                page.locator('#starter-project-center').click()
                expect(page.locator('#starter-projects')).to_be_visible()
            page.locator('header a[href="#notebook-title"]').click()
            expect(page.locator('#notebook-title')).to_be_visible()
            page.locator('#source-run').click()
            assert page.locator('#source-result').inner_text()
            page.goto(origin+'/ustaz/learn#browse-1')
            assert page.evaluate('(key)=>localStorage.getItem(key)', KEY) == before
            assert not external and not writes and not errors, (external,writes,errors)
            ctx.close()
            print(f'PASS 5 starter UI downloads at {width}px ({scheme}); same bytes, notebook works, no learner progress change or external writes', flush=True)

        # Signed-in notebook and guest isolation: downloads never modify the vault.
        ctx = browser.new_context(accept_downloads=True, service_workers='block')
        auth = {'scope': '1'}
        def account_route(route):
            req=route.request
            if req.url.startswith('blob:'):
                return route.continue_()
            assert req.url.startswith(origin+'/') and req.method=='GET'
            path=urlsplit(req.url).path
            if path=='/api/account/vault':
                return route.fulfill(json={'configured':True,'account':{'username':'fixture'},'vault':{'scope':auth['scope']*64,'key':'a'*64}})
            if path=='/api/account/session':
                return route.fulfill(json={'configured':True,'account':{'username':'fixture'}})
            if path.startswith('/api/'):
                return route.fulfill(status=503,json={'error':'fixture'})
            return route.continue_()
        ctx.route('**/*',account_route)
        page=ctx.new_page()
        page.goto(origin+'/ustaz/projects')
        page.wait_for_function("window.IntilAccountVault?.mode()==='account'")
        page.locator('#notes').fill('ACCOUNT-ONE-SYNTHETIC-NOTE')
        page.evaluate("window.IntilAccountVault.flush()")
        before=page.evaluate("window.IntilAccountVault.storage.getItem('ustaz-project-notebook-v1')")
        page.locator('#starter-1 summary').click()
        with page.expect_download() as event:
            page.locator('#starter-1 .download').click()
        assert Path(event.value.path()).read_bytes()==starter_source(FILES[0])
        assert page.evaluate("window.IntilAccountVault.storage.getItem('ustaz-project-notebook-v1')")==before
        assert page.evaluate("Object.values(localStorage).every(v=>!v.includes('ACCOUNT-ONE-SYNTHETIC-NOTE'))")
        page.reload()
        expect(page.locator('#notes')).to_have_value('ACCOUNT-ONE-SYNTHETIC-NOTE')
        auth['scope']='2';page.reload()
        page.wait_for_function("window.IntilAccountVault?.mode()==='account'")
        expect(page.locator('#notes')).to_have_value('')
        auth['scope']='1';page.reload()
        expect(page.locator('#notes')).to_have_value('ACCOUNT-ONE-SYNTHETIC-NOTE')
        ctx.close()
        print('PASS encrypted notebook persists; new starter download does not change data or expose another account', flush=True)

        ctx = browser.new_context(accept_downloads=True)
        page = ctx.new_page()
        # Course registers the SW on localhost (or HTTPS), as in production.
        page.goto(origin.replace('127.0.0.1','localhost')+'/ustaz/learn#browse-1')
        page.wait_for_function('() => navigator.serviceWorker.controller !== null', timeout=30000)
        page.wait_for_function("async () => (await caches.keys()).includes('ustaz-learning-v36')")
        ctx.set_offline(True)
        page.locator('#starter-project-center').click()
        expect(page.locator('#starter-projects')).to_be_visible()
        for i, name in enumerate(FILES, 1):
            card=page.locator(f'#starter-{i}')
            card.locator('summary').click()
            with page.expect_download() as event:
                card.locator('.download').click()
            assert event.value.suggested_filename == f'{name}.py'
            assert Path(event.value.path()).read_bytes() == starter_source(name)
        ctx.close()
        browser.close()
        print('PASS offline starter files and 14 local Python tests; actual loopback web app and failure responses', flush=True)
finally:
    server.shutdown()
