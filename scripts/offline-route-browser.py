"""Verify all 23 tool routes remain offline-readable after the shell installs.
Serve only the built static files; API and provider traffic never succeeds.
"""
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright, expect
from browser_release_headers import ReleaseHeaderHandler

ROOT = Path(__file__).resolve().parents[1]

class Handler(ReleaseHeaderHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path.startswith('/ustaz/'):
            path=self.path.split('?')[0]
            self.path={'/ustaz/learn':'/assets/ustaz/index.html','/ustaz/projects':'/assets/ustaz/projects.html'}.get(path,'/assets'+path)
            return super().do_GET()
        if self.path.startswith('/api/'):
            self.send_response(503)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(b'{"error":"offline fixture"}')
        else:
            super().do_GET()

ROUTES = {
    '#/workspace': '#assistant-chat-container',
    '#/tools/blueprint': '#blueprint-view-container',
    '#/tools/calendar': '#calendar-view-container',
    '#/tools/knowledge': '#knowledge-base-container',
    '#/tools/projects': '#projects-hub-container',
    '#/tools/financeAndHabits': '#habits-finance-container',
    '#/tools/productivity': '#productivity-workspace-container',
    '#/tools/focus': '#focus-tools-container',
    '#/tools/standup': '#standup-main-container',
    '#/tools/promptlab': '#prompt-lab-container',
    '#/tools/voicememos': 'h1:has-text("AI Voice Memos & Transcriber")',
    '#/tools/okrGoals': 'h1:has-text("Smart OKRs & Goal Tracker")',
    '#/tools/mindfulness': 'h2:has-text("Mindfulness, Breathwork & Inner Calm")',
    '#/tools/codingStudio':'#coding-studio-view',
    '#/tools/imageStudio':'#image-studio-container',
    '#/tools/languageTutor':'h2:has-text("AI Language Learning & Grammar Tutor")',
    '#/tools/contractBuilder':'h2:has-text("Smart Contract & Document Builder")',
    '#/tools/webReader':'h1:has-text("Web Article & URL Reader Mode")',
    '#/tools/analytics':'h1:has-text("Weekly & Monthly Performance Analytics")',
    '#/tools/mindmap':'#mindmap-main-container',
    '#/tools/flashcards':'#flashcards-main-container',
    '#/tools/docExporter':'h1:has-text("Smart Doc Studio & Multi-Format Exporter")',
    '#/tools/cloudSync':'h2:has-text("Local Backup & Restore")',
    '#/tools/settings':'#settings-sync-container',
}

def main():
    server = http.server.ThreadingHTTPServer(
        ('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT / 'dist'))
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://localhost:{server.server_port}'
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path=os.environ.get('CHROMIUM_PATH') or os.environ.get('CHROMIUM_EXECUTABLE') or p.chromium.executable_path,
                args=['--no-sandbox']
            )
            ctx = browser.new_context()
            ctx.route('**/*', lambda route: route.continue_() if route.request.url.startswith(origin + '/') else route.abort())
            stamp = '2026-12-23T00:00:00.000Z'
            chat = [{'id': 'offline-history', 'title': 'Offline fixture history',
                     'createdAt': stamp, 'updatedAt': stamp, 'personaId': 'universal',
                     'messages': [{'id': 'offline-msg', 'role': 'user',
                                   'content': 'Offline fixture retained message', 'timestamp': stamp}]}]
            values = {'app_lang': 'en', 'app_chat_sessions': json.dumps(chat), 'app_active_session_id': 'offline-history'}
            ctx.add_init_script('if (window === window.top) { for (const [k,v] of Object.entries(' + json.dumps(values) +
                                ')) if (!localStorage.getItem(k)) localStorage.setItem(k,v) }')
            page = ctx.new_page()
            page.goto(origin + '/#/home')
            page.locator('#overview-dashboard-container').wait_for(timeout=15000)
            page.wait_for_function("()=>(navigator.serviceWorker.controller !== null)", timeout=30000)
            # Warm the independent lesson worker, without opening any tool route.
            course=ctx.new_page();course.goto(origin+'/ustaz/learn')
            expect(course.locator('#learning-roadmap')).to_be_visible(timeout=15000)
            course.wait_for_function("()=>(navigator.serviceWorker.controller?.scriptURL.endsWith('/ustaz/sw.js'))",timeout=30000)
            # No tool route was opened online. Start fresh documents offline.
            ctx.set_offline(True)
            # Chromium builds differ in whether a new offline context document
            # reports navigator.onLine=false. Keep actual network disabled and
            # deterministically exercise the explicit browser-offline UI branch.
            ctx.add_init_script("Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false})")
            offline = ctx.new_page()
            errors = []
            offline.on('pageerror', lambda error: errors.append(str(error)))
            offline.goto(origin + '/#/home')
            offline.locator('#overview-dashboard-container').wait_for(timeout=15000)
            for hash_, selector in ROUTES.items():
                offline.goto(origin + '/' + hash_)
                expect(offline.locator(selector).first).to_be_visible(timeout=12000)
                assert offline.get_by_text('This section could not open.', exact=False).count() == 0, hash_
                if hash_ == '#/workspace':
                    expect(offline.get_by_text('Offline fixture retained message', exact=True)).to_be_visible()
                    expect(offline.locator('[data-chat-connection=offline]')).to_be_visible()
                    offline.locator('#chat-user-input-textarea').fill('offline fixture prompt')
                    offline.locator('.chat-form button[type=submit]').click()
                    expect(offline.locator('[data-chat-error=true]')).to_contain_text('You are offline')
                    expect(offline.locator('[data-chat-error=true] .chat-actual-model')).to_have_count(0)
                else:expect(offline.locator('[data-workspace-offline]')).to_be_visible()
                if hash_=='#/tools/codingStudio':
                    offline.locator('[data-coding-tab="runner"]').click()
                    offline.locator('main textarea').fill('console.log(6*7);')
                    offline.locator('[data-runner-run]').click()
                    expect(offline.get_by_text('42',exact=True)).to_be_visible(timeout=10000)
                if hash_=='#/tools/productivity':
                    offline.locator('#task-title').fill('Offline fixture task')
                    offline.locator('form').filter(has=offline.locator('#task-title')).locator('button[type=submit]').click()
                    expect(offline.get_by_text('Offline fixture task',exact=True)).to_be_visible()
                    offline.reload()
                    expect(offline.get_by_text('Offline fixture task',exact=True)).to_be_visible()
            offline.goto(origin+'/#/tools');offline.locator('#command-palette-trigger-btn').click()
            dialog=offline.get_by_role('dialog');expect(dialog).to_be_visible()
            dialog.locator('input').fill('6');expect(dialog.locator('[data-discovery-result]')).to_have_count(2)
            offline.goto(origin+'/ustaz/learn#browse-18')
            expect(offline.locator('#lesson h2')).to_contain_text('سېلىشتۇرما')
            expect(offline.locator('#learning-roadmap')).to_be_visible()
            expect(offline.locator('#practice-workshop')).to_have_attribute('data-practice-lesson','18')
            offline.locator('#practice-template').click()
            expect(offline.locator('#practice')).to_be_focused()
            assert offline.locator('#practice').input_value()==offline.locator('#practice').get_attribute('placeholder')
            offline.locator('#practice').fill('offline course fixture')
            offline.locator('#lesson-done').click()
            assert offline.evaluate("JSON.parse(localStorage.getItem('ai-ustaz-pilot-v1')).done.includes(17)")
            offline.reload();expect(offline.locator('#practice')).to_have_value('offline course fixture')
            offline.locator('#learner-portfolio > summary').click()
            offline.locator('#portfolio-practice-18').check()
            offline.locator('#portfolio-build').click()
            assert 'offline course fixture' in offline.locator('#portfolio-preview').input_value()
            expect(offline.locator('#portfolio-download')).to_be_disabled()
            offline.goto(origin+'/ustaz/projects');expect(offline.locator('#source-run')).to_be_visible()
            cache_urls=page.evaluate("async()=> (await Promise.all((await caches.keys()).map(async k=>(await (await caches.open(k)).keys()).map(r=>r.url)))).flat()")
            assert not any('/api/' in url or '/yusuf' in url or 'SupabaseAdminView' in url or '/published.json' in url for url in cache_urls),cache_urls
            assert not errors, errors
            browser.close()
            print(f'PASS: offline cold tool navigation for {len(ROUTES)} public routes (23 tools and chat), offline search, course and notebook; private cache excluded')
    finally:
        server.shutdown()

if __name__ == '__main__':
    main()
