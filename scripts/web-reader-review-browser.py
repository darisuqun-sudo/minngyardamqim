"""Offline Antigravity Web Reader regressions: python scripts/web-reader-review-browser.py [dist-dir].

The browser intercept deliberately delivers deferred responses even after AbortController
cancellation, proving both actual signal cancellation and the stale-response guards.
No real account, provider or external endpoint is used.
"""
import functools
import http.server
import json
import os
import pathlib
import sys
import threading
from playwright.sync_api import sync_playwright, expect

dist = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'dist').resolve()


from browser_release_headers import ReleaseHeaderHandler
class Static(ReleaseHeaderHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(
    ('127.0.0.1', 0), functools.partial(Static, directory=str(dist))
)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:' + str(server.server_port)

# Mock the browser API layer to simulate a response racing with client abort.
# Fake article responses are independent of the application's own controller.
mock = """
localStorage.setItem('app_lang', 'en');
window.readerRequests = [];
const realFetch = window.fetch.bind(window);
window.fetch = function(input, init) {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.endsWith('/api/analyze-web-article')) return realFetch(input, init);
    return new Promise(resolve => {
        window.readerRequests.push({
            data: JSON.parse(init.body), signal: init.signal,
            respond: (data, status = 200) => resolve(new Response(JSON.stringify(data), {
                status, headers: {'Content-Type': 'application/json'}
            }))
        });
    });
};
"""


def article(title, **overrides):
    return {
        'originalTitle': title, 'authors': '', 'readingTimeMin': 2,
        'tldr': 'Synthetic excerpt summary.', 'keyTakeaways': ['Synthetic insight'],
        'inDepthSummary': 'Synthetic in-depth summary.',
        'actionItems': ['Review', '', '  '], 'translations': {'en': 'Synthetic synopsis'},
        'tags': ['', ' Study '], **overrides
    }


try:
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/tmp/chromium'),
            headless=True,
            args=['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-zygote']
        )
        ctx = browser.new_context(
            viewport={'width': 1280, 'height': 900}, service_workers='block'
        )
        ctx.add_init_script(mock)

        def route(r):
            url = r.request.url
            if not url.startswith(base + '/'):
                return r.abort()
            if '/api/' not in url:
                return r.continue_()
            if url.endswith('/api/account/session') or url.endswith('/api/account/vault'):
                return r.fulfill(json={'configured': False, 'account': None})
            if url.endswith('/api/site-config'):
                return r.fulfill(json={'announcement': ''})
            return r.fulfill(status=503, json={'error': 'Offline fixture'})

        ctx.route('**/*', route)
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(8000)
        page.goto(base + '/#/tools/webReader', wait_until='domcontentloaded')
        excerpt = page.locator('#web-article-text')
        source = page.locator('#web-article-url-input')
        analyze = page.locator('#analyze-article-btn')

        def records(key='app_web_articles'):
            return page.evaluate(
                "(key) => JSON.parse(window.IntilAccountVault.storage.getItem(key) || '[]')",
                key
            )

        def begin(index):
            analyze.click()
            page.wait_for_function("(i) => window.readerRequests.length === i + 1", arg=index)
            assert page.evaluate(
                "(i) => window.readerRequests[i].signal instanceof AbortSignal", index
            ), 'missing AbortController signal'

        def abort_check(index):
            page.wait_for_function("(i) => window.readerRequests[i].signal.aborted", arg=index)

        def release(index, result, status=200):
            page.evaluate(
                "([i, result, status]) => window.readerRequests[i].respond(result, status)",
                [index, result, status]
            )
            # Allow decoded Promise/microtask and React commit to run. The stale
            # response is intentionally not rejected by the simulated transport.
            page.wait_for_timeout(100)

        # A text edit followed immediately by a new request must cancel the old
        # one, preserve new input, and leave the new request's spinner intact.
        source.fill('https://example.invalid/old')
        excerpt.fill('Old synthetic excerpt.')
        begin(0)
        excerpt.fill('New synthetic excerpt.')
        abort_check(0)
        source.fill('https://example.invalid/new')
        begin(1)
        release(0, article('Stale old title'))
        expect(analyze).to_be_disabled()
        expect(excerpt).to_have_value('New synthetic excerpt.')
        expect(source).to_have_value('https://example.invalid/new')
        assert not records(), 'stale response unexpectedly persisted'
        release(1, article('Current title', readingTimeMin='5'))
        page.get_by_role('heading', name='Current title').last.wait_for()
        page.wait_for_function("()=>(JSON.parse(window.IntilAccountVault.storage.getItem('app_web_articles') || '[]').length === 1)")
        current = records()[0]
        assert current['readingTimeMin'] == 5
        assert current['url'] == 'https://example.invalid/new'
        assert current['actionItems'] == ['Review'] and current['tags'] == ['Study']

        # Exported knowledge size is a rounded UTF-8 byte size, not a hardcoded
        # number, and exported reading time is labeled approximate.
        page.get_by_title('Save to Knowledge Vault').click()
        page.wait_for_function("()=>(JSON.parse(window.IntilAccountVault.storage.getItem('app_knowledge_docs') || '[]').length === 1)")
        doc = records('app_knowledge_docs')[0]
        assert doc['sizeKb'] == round(len(doc['content'].encode('utf-8')) / 1024, 1), doc['sizeKb']
        assert 'تەخمىنىي ئوقۇش ۋاقتى' in doc['content']

        # A source URL edit on its own also invalidates an in-flight request.
        source.fill('https://example.invalid/before')
        excerpt.fill('Source cancellation example.')
        begin(2)
        source.fill('https://example.invalid/after')
        abort_check(2)
        release(2, article('Stale source title'), 503)
        expect(source).to_have_value('https://example.invalid/after')
        expect(page.locator('main [role=alert]')).to_have_count(0)
        assert len(records()) == 1

        # Language change cancels pending work; a response in the previous
        # language must not overwrite the visible/local article library.
        begin(3)
        page.locator('#lang-selector-btn').click()
        page.get_by_text('Uyghur', exact=True).click()
        abort_check(3)
        release(3, article('Stale language title'))
        expect(excerpt).to_have_value('Source cancellation example.')
        assert len(records()) == 1
        page.locator('#lang-selector-btn').click()
        page.locator('#lang-selector-btn').locator('..').get_by_role('button').filter(has_text='English').click()

        # A zero model reading-time estimate is derived from the actual excerpt.
        excerpt.fill('word ' * 401)
        begin(4)
        release(4, article('Estimate title', readingTimeMin=0, actionItems=None, tags=[]))
        page.get_by_role('heading', name='Estimate title').last.wait_for()
        page.wait_for_function("()=>(JSON.parse(window.IntilAccountVault.storage.getItem('app_web_articles') || '[]').length === 2)")
        assert records()[0]['readingTimeMin'] == 3
        assert records()[0]['actionItems'] == []
        assert records()[0]['keyTakeaways'] == ['Synthetic insight']

        # Leaving the tool aborts, prevents saving a stale article, and does
        # not cause errors when the late transport response eventually arrives.
        excerpt.fill('Unmount cancellation.')
        begin(5)
        page.goto(base + '/#/tools', wait_until='domcontentloaded')
        abort_check(5)
        release(5, article('Stale unmounted title'))
        assert len(records()) == 2
        page.goto(base + '/#/tools/webReader', wait_until='domcontentloaded')
        expect(page.get_by_role('heading', name='Estimate title').last).to_be_visible()
        assert all('Stale' not in r['originalTitle'] for r in records())
        assert not errors, errors
        browser.close()
        print('PASS Web Reader: numeric string, zero estimate, optional blanks, UTF-8 rounding, input/source/language/unmount cancellation and stale-result guard.')
finally:
    server.shutdown()
