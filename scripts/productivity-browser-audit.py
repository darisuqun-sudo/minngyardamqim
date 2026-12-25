"""Isolated five-tool functional regression in Chromium, no provider/production traffic.
Run npm run build:vercel first; then CHROMIUM_EXECUTABLE=/tmp/chromium python scripts/productivity-browser-audit.py.
"""
import asyncio, functools, http.server, json, os, re, threading
from pathlib import Path
from playwright.async_api import async_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
from browser_release_headers import ReleaseHeaderHandler
class Handler(ReleaseHeaderHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0), functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
ORIGIN=f'http://127.0.0.1:{server.server_port}'
DATE='2026-12-23'
notes=[{'id':'note-a','title':'Note alpha fixture','content':'Alpha original','tags':[],'updatedAt':DATE},{'id':'note-b','title':'Note beta fixture','content':'Beta original','tags':[],'updatedAt':DATE}]
docs=[{'id':'doc-a','title':'Doc alpha fixture','content':'Alpha secret fixture 123','fileType':'text','tags':[],'uploadedAt':DATE,'sizeKb':1},{'id':'doc-b','title':'Doc beta fixture','content':'Beta special needle 456','fileType':'markdown','tags':[],'uploadedAt':DATE,'sizeKb':1}]
def ev(id,title,start,end,category):return {'id':id,'title':title,'startTime':start,'endTime':end,'date':DATE,'category':category,'color':'#123456','completed':False}
async def setup(browser,tool,seed=None,clipboard_fail=False):
    ctx=await browser.new_context(viewport={'width':1440,'height':960},accept_downloads=True)
    for key,value in {'app_lang':'en',**(seed or {})}.items():
        if key!='app_lang': value=json.dumps(value)
        await ctx.add_init_script(f"if(window===window.top && !localStorage.getItem({json.dumps(key)})) localStorage.setItem({json.dumps(key)}, {json.dumps(value)}); ")
    if clipboard_fail: await ctx.add_init_script("if(window===window.top) Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('fixture clipboard denied'))}})")
    async def intercept(route):
        url=route.request.url
        if url==ORIGIN+'/api/ai-tool':
            await asyncio.sleep(.7); await route.fulfill(status=200,json={'result':'ALPHA NOTE RESULT'});return
        if url==ORIGIN+'/api/chat':
            await asyncio.sleep(.7); await route.fulfill(status=200,json={'reply':'ALPHA DOC RESULT','modelUsed':'local-fixture'});return
        if url==ORIGIN+'/sw.js': await route.fulfill(status=503,body='');return
        if url.startswith(ORIGIN+'/api/'):await route.fulfill(status=503,json={'error':'offline fixture'});return
        if url.startswith(ORIGIN+'/'): await route.continue_();return
        await route.abort()
    await ctx.route('**/*',intercept)
    page=await ctx.new_page()
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    await page.goto(ORIGIN+'/#/tools/'+tool)
    ctx.set_default_timeout(7000)
    await page.locator('#'+{'productivity':'productivity-workspace-container','projects':'projects-hub-container','calendar':'calendar-view-container','knowledge':'knowledge-base-container','codingStudio':'coding-studio-view'}[tool]).wait_for()
    return ctx,page,errors
async def test_productivity(browser):
    ctx,p,errors=await setup(browser,'productivity',{'app_notes':notes})
    try:
        await p.get_by_placeholder('e.g. Complete mobile UI system design...').fill('Fixture Task')
        await p.get_by_role('button',name='Add Task').click(); await expect(p.get_by_text('Fixture Task',exact=True)).to_be_visible()
        await p.get_by_text('Fixture Task',exact=True).locator('xpath=../..').locator('button').first.click()
        assert await p.evaluate("JSON.parse(localStorage.getItem('app_tasks'))[0].completed")
        await p.get_by_role('button',name=re.compile(r'Notes \(')).click()
        await p.get_by_text('Note alpha fixture',exact=True).click()
        await p.get_by_role('button',name='AI Summarize').click()
        await p.get_by_text('Note beta fixture',exact=True).click()
        await p.wait_for_timeout(900)
        await expect(p.get_by_placeholder('Write your notes in Markdown format...')).to_have_value('Beta original')
        await p.get_by_title('Delete Note').click()
        await p.locator('[data-confirm-note-delete]').click()
        await expect(p.get_by_placeholder('Note Title...')).to_have_value('Note alpha fixture')
        await p.get_by_role('button',name='Save',exact=True).click()
        assert [n['id'] for n in await p.evaluate("JSON.parse(localStorage.getItem('app_notes'))")]==['note-a']
        await p.get_by_title('New Note').click()
        await p.get_by_placeholder('Note Title...').fill('Fresh note fixture')
        await p.get_by_placeholder('Write your notes in Markdown format...').fill('Retained content')
        await p.get_by_role('button',name='Save',exact=True).click()
        await p.reload();await p.get_by_role('button',name=re.compile(r'Notes \(')).click();await expect(p.get_by_text('Fresh note fixture',exact=True)).to_be_visible()
        assert not errors,errors
    finally:await ctx.close()
async def test_projects(browser):
    ctx,p,errors=await setup(browser,'projects',clipboard_fail=True)
    try:
        await p.get_by_role('button',name='server.ts',exact=True).click()
        code=await p.locator('main pre').inner_text(); assert len(code)>30
        async with p.expect_download() as d:
            await p.get_by_role('button',name='Download code bundle (JSON)').click()
        payload=json.loads(Path(await (await d.value).path()).read_text());assert any(f['path']=='server.ts' and f['content'].strip()==code.strip() for f in payload['files'])
        await p.get_by_role('button',name='Copy',exact=True).click()
        await expect(p.get_by_role('alert')).to_contain_text('Code was not copied')
        assert await p.get_by_role('button',name='Copied',exact=True).count()==0
        assert not errors,errors
    finally:await ctx.close()
async def test_calendar(browser):
    task={'id':'task-1','title':'Schedule fixture task','completed':False,'priority':'medium','category':'dev','estimatedMinutes':60,'createdAt':DATE+'T00:00:00Z','subtasks':[]}
    events=[ev('early','Early fixture','07:00','07:30','personal'),ev('late','Late fixture','23:00','23:45','personal'),ev('blocked','Blocked fixture','08:30','11:30','health')]
    ctx,p,errors=await setup(browser,'calendar',{'app_calendar_events':events,'app_tasks':[task,{**task,'id':'task-2','title':'Another task'}]})
    try:
        await p.locator('main input[type=date]').fill(DATE)
        await expect(p.get_by_text('Early fixture',exact=True)).to_be_visible(); await expect(p.get_by_text('Late fixture',exact=True)).to_be_visible()
        await p.get_by_role('button',name='Personal',exact=True).click()
        await p.get_by_role('button',name='Schedule',exact=True).first.click()
        await p.get_by_role('button',name='All',exact=True).click()
        data=await p.evaluate("JSON.parse(localStorage.getItem('app_calendar_events'))")
        scheduled=next(e for e in data if e['title']==task['title']); assert (scheduled['startTime'],scheduled['endTime'])==('11:30','12:30'),scheduled
        await p.locator('#add-calendar-event-btn').click(); await p.get_by_placeholder('e.g. Code review session...').fill('Health fixture')
        await p.locator('input[type=time]').nth(0).fill('12:10'); await p.locator('input[type=time]').nth(1).fill('11:00');await p.locator('form:visible').get_by_role('button',name='Add Event',exact=True).click()
        await expect(p.get_by_role('alert')).to_contain_text('End time')
        await p.locator('input[type=time]').nth(1).fill('13:00');await p.locator('form:visible select').select_option('health');await p.locator('#calendar-overlap-confirm').check();await p.locator('form:visible').get_by_role('button',name='Add Event',exact=True).click();await expect(p.get_by_text('Health fixture',exact=True)).to_be_visible()
        async with p.expect_download() as d:await p.get_by_title('Export .ics').click()
        content=Path(await (await d.value).path()).read_text();assert 'SUMMARY:Early fixture' in content and 'SUMMARY:Late fixture' in content and 'SUMMARY:Health fixture' in content
        await p.locator('#ai-optimize-schedule-btn').click();await expect(p.get_by_role('alert')).to_be_visible()
        assert not errors,errors
    finally:await ctx.close()
async def test_knowledge(browser):
    ctx,p,errors=await setup(browser,'knowledge',{'app_knowledge_docs':docs})
    try:
        await p.get_by_placeholder('Search knowledge vault...').fill('special needle')
        await expect(p.locator('[data-knowledge-doc="doc-b"]')).to_be_visible()
        await p.get_by_placeholder('Search knowledge vault...').fill('')
        await p.locator('[data-knowledge-doc="doc-a"]').click()
        await p.get_by_placeholder('Ask a question grounded in this document...').fill('Alpha secret')
        await p.get_by_role('button',name='Search sources',exact=True).click()
        await expect(p.locator('[data-source-line]')).to_contain_text('Alpha secret fixture 123')
        await p.locator('[data-knowledge-ask]').click()
        await p.locator('[data-knowledge-doc="doc-b"]').click()
        await expect(p.get_by_placeholder('Ask a question grounded in this document...')).to_have_value('')
        await expect(p.locator('[data-source-line]')).to_have_count(0)
        await p.get_by_role('button',name='Add Document or Text').click();await p.get_by_placeholder('e.g. Architecture Principles & DB Schema').fill('Offline fixture document');await p.get_by_placeholder('Paste or write your document content here...').fill('ئۇيغۇرچە offline content');await p.get_by_role('button',name='Save document').click()
        await expect(p.locator('main pre')).to_contain_text('ئۇيغۇرچە offline content')
        assert any(x['content']=='ئۇيغۇرچە offline content' for x in await p.evaluate("JSON.parse(localStorage.getItem('app_knowledge_docs'))"))
        assert not errors,errors
    finally:await ctx.close()
async def test_coding(browser):
    ctx,p,errors=await setup(browser,'codingStudio')
    try:
        await p.locator('main textarea').fill('Generate a sample arithmetic function');await p.get_by_role('button',name='Generate Code Draft').click();await expect(p.get_by_role('alert')).to_be_visible()
        await p.get_by_role('button',name='▶️ Live JS Runner').click()
        editor=p.locator('main textarea');await editor.fill('console.log(2+3);')
        await p.get_by_role('button',name='Execute JAVASCRIPT Instantly').click(); await expect(p.get_by_text('5',exact=True)).to_be_visible()
        await p.get_by_role('button',name='🐍 Python',exact=True).click();await expect(p.locator('[data-runner-run]')).to_be_disabled();await expect(p.locator('[data-python-local-only]')).to_be_visible()
        await p.get_by_role('button',name=re.compile(r'⚡ JS')).click();await expect(editor).to_have_value('console.log(2+3);')
        await p.get_by_role('button',name='🌐 HTML/Web').click();await editor.fill('<h1>Test live HTML</h1>');await p.locator('[data-runner-run]').click();await expect(p.frame_locator('iframe[title="Live Web Sandbox"]').get_by_text('Test live HTML')).to_be_visible()
        await p.get_by_role('button',name=re.compile(r'⚡ JS')).click();await expect(editor).to_have_value('console.log(2+3);')
        assert not errors,errors
    finally:await ctx.close()
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
        failed=0
        for test in (test_productivity,test_projects,test_calendar,test_knowledge,test_coding):
            try: await test(b); print('PASS',test.__name__,flush=True)
            except Exception as e: failed+=1;print('FAIL',test.__name__,str(e),flush=True)
        await b.close()
        assert not failed,f'{failed} tools failed'
if __name__=='__main__':
    try: asyncio.run(main())
    finally:server.shutdown()
