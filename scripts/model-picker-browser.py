"""Offline, guest-only browser regression for the compact Gemini model selector.

Run against the built dist directory. CHROMIUM_PATH may be set by the parent runner.
Supply --screenshots PATH to save synthetic UI previews. No real API requests or keys.
"""
import argparse
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--dist', type=Path, default=ROOT / 'dist')
parser.add_argument('--screenshots', type=Path)
args = parser.parse_args()

from browser_release_headers import ReleaseHeaderHandler
class Handler(ReleaseHeaderHandler):
    def log_message(self, *_args):
        pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(args.dist)))
threading.Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}'

layouts = [
    ('ug', 320, 568, 'Gemini مودېلىنى تاللاش', 'مۇلازىمېتىر ئاچقۇچى تەڭشەلگەن', 'رەسىم'),
    ('ug', 390, 844, 'Gemini مودېلىنى تاللاش', 'مۇلازىمېتىر ئاچقۇچى تەڭشەلگەن', 'رەسىم'),
    ('ug', 1440, 960, 'Gemini مودېلىنى تاللاش', 'مۇلازىمېتىر ئاچقۇچى تەڭشەلگەن', 'رەسىم'),
    ('en', 390, 844, 'Choose a Gemini model', 'Server key configured', 'Image'),
    ('tr', 390, 844, 'Gemini modeli seç', 'Sunucu anahtarı yapılandırıldı', 'Görsel'),
    ('ar', 390, 844, 'اختر نموذج Gemini', 'مفتاح الخادم مُعد', 'صور'),
]
ids = ['gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-pro-preview',
       'gemini-3.1-flash-lite-image', 'gemini-3.1-flash-image', 'gemini-3.5-transcribe']
configured = {'status': 'ok', 'hasApiKey': True}
unknown = {'status': 'ok', 'keyMasked': 'never-display-this-marker'}
state = {'health': (200, configured)}

def open_modal(page):
    opener = page.locator('#open-gemini-model-selector-btn')
    if not opener.is_visible():
        page.locator('details.chat-more summary').click()
    opener.click()
    dialog = page.get_by_role('dialog')
    expect(dialog).to_be_visible()
    return dialog

def create_context(browser, width, height, lang):
    context = browser.new_context(viewport={'width': width, 'height': height}, service_workers='block')
    context.add_init_script(f"if(window===window.top) localStorage.setItem('app_lang',{json.dumps(lang)});")
    requests, external = [], []
    def route(r):
        url = r.request.url
        if not url.startswith(origin + '/'):
            external.append(url)
            return r.abort()
        path = urlsplit(url).path
        if '/api/' not in path:
            return r.continue_()
        requests.append((path, r.request.method))
        if path == '/api/account/session' or path == '/api/account/vault':
            return r.fulfill(json={'configured': False, 'account': None})
        if path == '/api/site-config':
            return r.fulfill(json={'announcement': ''})
        if path == '/api/health':
            code, data = state['health']
            return r.fulfill(status=code, json=data)
        return r.fulfill(status=503, json={'error': 'Offline fixture'})
    context.route('**/*', route)
    page = context.new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(origin + '/#/workspace', wait_until='domcontentloaded')
    page.locator('details.chat-more summary').wait_for(state='visible')
    return context, page, requests, errors

def no_overflow(dialog):
    assert dialog.evaluate("""el => {
      const box=el.getBoundingClientRect();
      return box.left>=-1 && box.top>=-1 && box.right<=innerWidth+1 &&
        box.bottom<=innerHeight+1 && el.scrollWidth<=el.clientWidth+1 &&
        [...el.querySelectorAll('*')].every(child => {
          const b=child.getBoundingClientRect();
          return b.width===0 || (b.left>=box.left-1 && b.right<=box.right+1);
        });
    }"""), 'Dialog or its content exceeds available viewport width'

try:
    with sync_playwright() as p:
        chromium = os.environ.get('CHROMIUM_PATH') or os.environ.get('CHROMIUM_EXECUTABLE') or p.chromium.executable_path
        browser = p.chromium.launch(executable_path=chromium, headless=True,
                                    args=['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-zygote'])
        for lang, width, height, title, key_label, query in layouts:
            state['health'] = (200, configured)
            context, page, requests, errors = create_context(browser, width, height, lang)
            dialog = open_modal(page)
            expect(dialog.get_by_role('heading', name=title)).to_be_visible()
            expect(dialog.locator('#gemini-key-status')).to_have_count(0)
            expect(dialog.locator('#gemini-model-search')).to_have_count(0)
            expect(dialog.locator('footer')).to_have_count(0)
            expect(dialog.get_by_role('link', name='Google AI Studio')).to_have_count(0)
            assert key_label not in dialog.inner_text()
            assert dialog.locator('#gemini-search-toggle').get_attribute('aria-expanded') == 'false'
            assert page.locator('#gemini-model-selector-modal').get_attribute('dir') == ('rtl' if lang in ['ug', 'ar'] else 'ltr')
            expect(dialog.locator('button[id^="model-card-"]')).to_have_count(7)
            assert len(dialog.inner_text()) < 850
            assert not dialog.locator('input[type=password]').count()
            assert '100%' not in dialog.inner_text()
            assert 'RPM' not in dialog.inner_text()
            assert 'keyMasked' not in dialog.inner_text()
            assert 'Mock mode' not in dialog.inner_text()
            expect(dialog.locator(f'[id="model-card-{ids[0]}"]')).to_have_attribute('aria-pressed', 'true')
            no_overflow(dialog)
            if args.screenshots and lang == 'ug' and width in (390, 1440):
                args.screenshots.mkdir(parents=True, exist_ok=True)
                page.evaluate("document.fonts.ready")
                page.screenshot(path=str(args.screenshots / f'gemini-picker-{width}.png'), animations='disabled')
            # Search by locale; exact IDs and model names also work.
            dialog.locator('#gemini-search-toggle').click()
            search = dialog.locator('#gemini-model-search')
            expect(search).to_be_focused()
            no_overflow(dialog)
            search.fill(query)
            expect(dialog.locator('button[id^="model-card-"][data-access="specialized"]')).to_have_count(5)
            assert not dialog.locator('button[id^="model-card-"][data-access="specialized"]:enabled').count()
            search.fill('zzzz-not-a-real-model')
            expect(dialog.locator('button[id^="model-card-"]')).to_have_count(0)
            search.fill('Pro Preview')
            expect(dialog.locator(f'[id="model-card-{ids[2]}"]')).to_be_disabled()
            expect(dialog.locator('button[id^="model-card-"]')).to_have_count(1)
            search.fill('')
            dialog.locator('#model-filter-free').click()
            expect(dialog.locator('button[id^="model-card-"]')).to_have_count(7)
            dialog.locator('#model-filter-text').click()
            expect(dialog.locator('button[id^="model-card-"]')).to_have_count(10)
            dialog.locator('#model-filter-multimodal').click()
            expect(dialog.locator('button[id^="model-card-"]')).to_have_count(17)
            dialog.locator('#model-filter-all').click()
            search.fill('Pro Preview')
            dialog.locator('#gemini-search-toggle').click()
            expect(search).to_have_count(0)
            expect(dialog.locator('button[id^="model-card-"]')).to_have_count(7)
            expect(dialog.locator('#gemini-search-toggle')).to_be_focused()
            dialog.locator('#gemini-other-models').click()
            expect(dialog.locator('button[id^="model-card-"]')).to_have_count(27)
            expect(dialog.get_by_role('link', name='Google AI Studio')).to_have_count(1)
            for mid in ['gemini-4-carbon', 'gemini-4-neon', 'gemini-3.1-pro-preview', 'gemini-live-1', 'gemini-nano-banana-3', 'gemini-transcribe-1']:
                expect(dialog.locator(f'[id="model-card-{mid}"]')).to_be_disabled()
            for mid in ['gemini-helium','gemini-4-hydrogen','gemini-3.5-flash-lite','gemini-3.6-flash']:
                expect(dialog.locator(f'[id="model-card-{mid}"]')).to_be_enabled()
            dialog.locator('#gemini-other-models').click()
            expect(dialog.get_by_role('link', name='Google AI Studio')).to_have_count(0)
            dialog.locator(f'[id="model-card-{ids[1]}"]').click()
            expect(dialog).to_have_count(0)
            assert page.evaluate("localStorage.getItem('gemini_selected_model')") == ids[1]
            dialog = open_modal(page)
            assert dialog.locator(f'[id="model-card-{ids[1]}"]').get_attribute('aria-pressed') == 'true'
            page.keyboard.press('Escape')
            expect(dialog).to_have_count(0)
            for response in [(200, {'status': 'ok', 'hasApiKey': False}),
                             (503, {'error':'offline'}), (200, unknown)]:
                state['health'] = response
                dialog = open_modal(page)
                expect(dialog.locator('#gemini-key-status')).to_have_count(0)
                expect(dialog.locator('#gemini-model-search')).to_have_count(0)
                expect(dialog.locator('button[id^="model-card-"]')).to_have_count(7)
                assert 'never-display-this-marker' not in dialog.inner_text()
                assert not dialog.locator('input[type=password]').count()
                dialog.locator('#close-model-selector-btn').click()
                expect(dialog).to_have_count(0)
            assert not [x for x in requests if x[1] != 'GET'], requests
            assert not [x for x in requests if x[0] in ('/api/gemini/status', '/api/gemini/key')], requests
            assert not errors, errors
            context.close()
            print(f'PASS Gemini picker {lang} {width}px: compact default, optional filters, locale search, selection & no secret input', flush=True)
        browser.close()
finally:
    server.shutdown()
