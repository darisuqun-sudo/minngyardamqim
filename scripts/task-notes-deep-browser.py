"""Tool 1 standalone workflow. Pure synthetic guest state and mocked APIs."""
import functools,http.server,json,os,re,threading
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
from browser_release_headers import ReleaseHeaderHandler
class Quiet(ReleaseHeaderHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
session=[{'id':'test-session','title':'Fixture conversation','createdAt':'2026-12-23T00:00:00Z','updatedAt':'2026-12-23T00:00:00Z','messages':[{'id':'m1','role':'user','content':'Synthetic chat before edit','timestamp':'12:00'}]}]
def seed(ctx,lang='en',chat=False):
    values={'app_lang':lang}
    if chat:values.update({'app_chat_sessions':json.dumps(session),'app_active_session_id':'test-session'})
    ctx.add_init_script('if(window===window.top){for(const [k,v] of Object.entries('+json.dumps(values)+'))if(!localStorage.getItem(k))localStorage.setItem(k,v)}')
def route(r):
    if not r.request.url.startswith(origin+'/'):return r.abort()
    path=urlsplit(r.request.url).path
    if not path.startswith('/api/'):return r.continue_()
    if path in ['/api/account/session','/api/account/vault']:return r.fulfill(json={'configured':False,'account':None})
    if path=='/api/site-config':return r.fulfill(json={'announcement':''})
    if path=='/api/health':return r.fulfill(json={'status':'ok','hasApiKey':True})
    if path=='/api/chat':return r.fulfill(json={'reply':'Synthetic chat after edit','modelUsed':'fixture'})
    if path=='/api/ai-tool':
        body=r.request.post_data_json
        return r.fulfill(json={'result':'1. Step alpha\n2. Step beta\n3. Step alpha'} if body['toolType']=='breakdown-task' else {'result':'Synthetic summary'})
    return r.fulfill(status=503,json={'error':'offline fixture'})
def storage(page,key):return page.evaluate('(key)=>JSON.parse(localStorage.getItem(key)||"[]")',key)
def wait_data(page,key,expression):page.wait_for_function('(key)=>{const rows=JSON.parse(localStorage.getItem(key)||"[]");return '+expression+'}',arg=key)
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or p.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
        ctx=browser.new_context(viewport={'width':1440,'height':900},timezone_id='Europe/Istanbul',service_workers='block')
        seed(ctx,chat=True);ctx.route('**/*',route);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(origin+'/#/tools/productivity')
        create=page.get_by_role('button',name='Add Task',exact=True)
        page.locator('#task-title').fill('Weekly study task');page.locator('#task-minutes').fill('2');create.click()
        expect(page.get_by_role('alert').filter(has_text='5–480')).to_be_visible();assert not storage(page,'app_tasks')
        page.locator('#task-minutes').fill('45');page.locator('#task-due-date').fill('2026-12-25');page.locator('#task-priority').select_option('high')
        page.locator('#task-repeat').select_option('weekly');expect(page.locator('#task-repeat-enabled')).to_be_checked();create.click()
        card=page.locator('[data-task-id]').filter(has_text='Weekly study task');expect(card).to_be_visible()
        task=storage(page,'app_tasks')[0];assert task['dueDate']=='2026-12-25' and task['estimatedMinutes']==45 and task['repeatEnabled']
        id=task['id']
        card.get_by_role('button',name='Edit: Weekly study task').click();page.locator('#task-title').fill('Revised study')
        page.locator('#task-minutes').fill('55');page.get_by_role('button',name='Save changes').click()
        card=page.locator('[data-task-id="'+id+'"]');expect(card.get_by_text('Revised study',exact=True)).to_be_visible()
        wait_data(page,'app_tasks','rows.length===1&&rows[0].title==="Revised study"&&rows[0].estimatedMinutes===55')
        card.get_by_role('button',name='Manual step').click();card.get_by_role('textbox',name='Manual step').fill('Read offline')
        card.get_by_role('button',name='Add',exact=True).click();expect(card.get_by_text('Read offline',exact=True)).to_be_visible()
        card.get_by_role('button',name='Read offline',exact=True).click();expect(card.get_by_role('button',name='Read offline',exact=True)).to_have_attribute('aria-pressed','true')
        card.get_by_role('button',name='AI Steps',exact=True).click()
        expect(card.get_by_text('Step alpha',exact=True)).to_have_count(1)
        expect(card.get_by_text('Step beta',exact=True)).to_be_visible()
        page.locator('#task-search').fill('Step beta');expect(card).to_be_visible()
        page.locator('#task-search').fill('no matching task');expect(card).to_have_count(0);page.locator('#task-search').fill('')
        card.get_by_role('button',name='Complete: Revised study').click()
        wait_data(page,'app_tasks','rows.length===2&&rows.some(t=>t.completed)&&rows.some(t=>!t.completed&&t.repeatFromTaskId)')
        tasks=storage(page,'app_tasks');next_task=next(t for t in tasks if t['id']!=id);assert all(not s['done'] for s in next_task['subtasks'])
        card.get_by_role('button',name='Reopen: Revised study').click();card.get_by_role('button',name='Complete: Revised study').click()
        assert len(storage(page,'app_tasks'))==2
        page.locator('#task-status-filter').select_option('done');expect(page.locator('[data-task-id]')).to_have_count(1)
        page.locator('#task-status-filter').select_option('all');expect(page.locator('[data-task-id]')).to_have_count(2)
        card.get_by_title('Delete Task').click();expect(card.locator('[data-confirm-task-delete]')).to_be_visible();assert len(storage(page,'app_tasks'))==2
        card.get_by_role('button',name='Cancel',exact=True).click();assert len(storage(page,'app_tasks'))==2
        card.get_by_title('Delete Task').click();card.locator('[data-confirm-task-delete]').click()
        wait_data(page,'app_tasks','rows.length===1')
        page.reload();expect(page.locator('[data-task-id="'+next_task['id']+'"]')).to_be_visible()
        page.get_by_role('button',name=re.compile(r'Notes \(')).click()
        page.get_by_text('Fixture conversation',exact=True).click();title=page.get_by_placeholder('Note Title...');content=page.get_by_placeholder('Write your notes in Markdown format...')
        title.fill('My edited transcript');content.fill('Independent private note');wait_data(page,'app_notes','rows.some(n=>n.title==="My edited transcript"&&n.content==="Independent private note"&&n.isChatSync===false)')
        page.get_by_role('button',name='Pin note').click();wait_data(page,'app_notes','rows.some(n=>n.title==="My edited transcript"&&n.pinned)')
        # New chat activity cannot overwrite the detached note.
        page.goto(origin+'/#/workspace');page.locator('#chat-user-input-textarea').fill('Synthetic follow up')
        page.locator('.chat-form button[type=submit]').click();expect(page.get_by_text('Synthetic chat after edit',exact=True)).to_be_visible()
        page.goto(origin+'/#/tools/productivity');page.get_by_role('button',name=re.compile(r'Notes \(')).click()
        page.get_by_text('My edited transcript',exact=True).click();expect(content).to_have_value('Independent private note')
        page.get_by_title('Delete Note').click();expect(page.locator('[data-confirm-note-delete]')).to_be_visible()
        page.locator('[data-confirm-note-delete]').click()
        wait_data(page,'app_notes','!rows.some(n=>n.id==="nb-chat-test-session")')
        page.reload();page.get_by_role('button',name=re.compile(r'Notes \(')).click()
        expect(page.get_by_text('My edited transcript',exact=True)).to_have_count(0)
        assert storage(page,'app_chat_sessions')[0]['notesSyncDisabled'] is True
        page.get_by_title('New Note').click();title.fill('Manual local note');content.fill('Autosaved without clicking Save')
        wait_data(page,'app_notes','rows.some(n=>n.title==="Manual local note"&&n.content==="Autosaved without clicking Save")')
        page.reload();page.get_by_role('button',name=re.compile(r'Notes \(')).click();page.get_by_text('Manual local note',exact=True).click()
        expect(content).to_have_value('Autosaved without clicking Save')
        # Drawer note operations share the same App state rather than a competing storage writer.
        page.goto(origin+'/#/workspace')
        page.locator('details.chat-more summary').click()
        page.get_by_role('button',name='Chat tools',exact=True).click()
        drawer=page.locator('#gemini-side-drawer-panel');expect(drawer).to_be_visible()
        expect(drawer.get_by_text('Manual local note',exact=True)).to_be_visible()
        page.locator('#gemini-menu-new-notebook-btn').click()
        drawer.get_by_placeholder('Notebook title...').fill('Drawer fixture note')
        drawer.get_by_placeholder('Write your notes...').fill('Shared note content')
        drawer.get_by_role('button',name='Save',exact=True).click()
        wait_data(page,'app_notes','rows.some(n=>n.title==="Drawer fixture note")')
        drawer.get_by_text('Drawer fixture note',exact=True).click()
        drawer.locator('textarea').fill('Edited through the drawer')
        wait_data(page,'app_notes','rows.some(n=>n.title==="Drawer fixture note"&&n.content==="Edited through the drawer")')
        page.locator('#gemini-drawer-close-btn').click()
        page.goto(origin+'/#/tools/productivity');page.locator('[data-productivity-tab=notes]').click()
        page.get_by_text('Drawer fixture note',exact=True).click();expect(content).to_have_value('Edited through the drawer')
        assert not errors,errors;ctx.close()
        print('PASS tool 1: edit, due date, repeat, filters, manual/AI subtasks, dedupe, delete confirmation, reload, note autosave/pin, detached chat note and persistent suppression.')
        for locale,width,height in [('ug',320,568),('ug',390,844),('tr',390,844),('ar',390,844)]:
            ctx=browser.new_context(viewport={'width':width,'height':height},service_workers='block')
            seed(ctx,locale);ctx.route('**/*',route);pg=ctx.new_page()
            pg.goto(origin+'/#/tools/productivity');expect(pg.locator('#task-title')).to_be_visible()
            assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(locale,width)
            pg.locator('#task-title').fill('ئۇيغۇرچە Python ۋەزىپە');pg.locator('#task-minutes').fill('25')
            pg.locator('form').first.locator('button[type=submit]').click()
            expect(pg.locator('[data-task-id]')).to_have_count(1)
            expect(pg.locator('[data-task-progress]')).to_have_text('0 / 1 (0%)')
            expect(pg.locator('[data-task-progress]')).to_have_attribute('dir','ltr')
            if locale=='ug':
                card=pg.locator('[data-task-id]')
                expect(card.get_by_text('پىلانلاش',exact=True)).to_be_visible()
                expect(card.get_by_text('ئوتتۇرا',exact=True)).to_be_visible()
                expect(card.get_by_text('Medium',exact=False)).to_have_count(0)
            assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(locale,width)
            # Notes tab then create/edit content on phone.
            pg.locator('[data-productivity-tab=notes]').click()
            pg.locator('[data-new-note]').click()
            expect(pg.locator('textarea')).to_be_visible()
            pg.locator('textarea').fill('ئۇيغۇرچە خاتىرە ۋە English sample')
            pg.wait_for_function("()=>(JSON.parse(localStorage.getItem(\"app_notes\")||\"[]\").some(n=>n.content.includes(\"English sample\")))")
            assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(locale,width)
            ctx.close();print(f'PASS tool 1 responsive {locale}/{width}',flush=True)
        browser.close()
finally:server.shutdown()
