"""Verify formerly eager routes remain offline-readable after the shell installs.
Serve only the built static files; API and provider traffic never succeeds.
"""
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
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
}

def main():
    server = http.server.ThreadingHTTPServer(
        ('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT / 'dist'))
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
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
            page.wait_for_function('navigator.serviceWorker.controller !== null', timeout=30000)
            # No tool route was opened online. Start a new document offline and
            # verify all 13 formerly bundled pages can mount using the cache.
            ctx.set_offline(True)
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
            assert not errors, errors
            browser.close()
            print(f'PASS: offline cold tool navigation for {len(ROUTES)} formerly eager routes, including retained local chat history')
    finally:
        server.shutdown()

if __name__ == '__main__':
    main()
