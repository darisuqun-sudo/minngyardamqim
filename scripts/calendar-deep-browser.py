"""Tool 3: local calendar workflows and mocked AI proposals; no real provider."""
import functools,http.server,json,os,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
from browser_release_headers import ReleaseHeaderHandler
class Quiet(ReleaseHeaderHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
date='2026-12-23'
def event(id,title,start,end,day=date,category='health'):
    return {'id':id,'title':title,'startTime':start,'endTime':end,'date':day,'category':category,'color':'#123456','completed':False,'description':'Existing secret appointment note'}
def task(id,title,min=60):
    return {'id':id,'title':title,'completed':False,'priority':'medium','category':'dev','estimatedMinutes':min,'createdAt':date+'T00:00:00Z','subtasks':[{'id':'private-step','title':'private detail','done':False}]}
events=[event('late','Late event','23:00','23:45'),event('busy','Hidden busy window','09:00','11:30'),event('early','Early event','07:00','07:30'),event('tomorrow','Other date','08:00','09:00','2026-12-24')]
tasks=[task('t1','Local task'),task('t2','AI task'),task('t3','Extra task')]
def storage(p):return p.evaluate("JSON.parse(localStorage.getItem('app_calendar_events')||'[]')")
def setup(browser,locale='en',width=1440):
    ctx=browser.new_context(viewport={'width':width,'height':900},accept_downloads=True,service_workers='block')
    seed={'app_lang':locale,'app_calendar_events':json.dumps(events),'app_tasks':json.dumps(tasks)}
    ctx.add_init_script('if(window===window.top){for(const [k,v] of Object.entries('+json.dumps(seed)+'))if(!localStorage.getItem(k))localStorage.setItem(k,v)}')
    requests=[];mode={'value':'valid'}
    held=[]
    def mock(r):
        if not r.request.url.startswith(origin+'/'):return r.abort()
        if r.request.url==origin+'/api/optimize-schedule':
            payload=r.request.post_data_json;requests.append(payload)
            target=payload['tasks'][0];start='13:00' if mode['value']!='conflict' else '09:15'
            proposal={'taskRef':target['taskRef'],'title':target['title'],'date':payload['date'],'startTime':start,'endTime':'14:00' if start=='13:00' else '10:15','category':'code','color':'#123456','description':'Proposed focus time'}
            if mode['value']=='stale':held.append((r,proposal));return
            if mode['value']=='invalid':proposal['title']='invented'
            return r.fulfill(json={'schedule':[proposal]})
        if '/api/' in r.request.url:return r.fulfill(status=503,json={'error':'offline'})
        return r.continue_()
    ctx.route('**/*',mock)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(origin+'/#/tools/calendar')
    expect(page.locator('#calendar-view-container')).to_be_visible()
    page.locator('main input[type=date]').fill(date)
    return ctx,page,errors,requests,mode,held
try:
 with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or playwright.chromium.executable_path,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx,p,errors,requests,mode,held=setup(browser)
    rows=p.locator('[data-calendar-event]');expect(rows).to_have_count(3)
    assert [r.get_attribute('data-calendar-event') for r in rows.all()]==['early','busy','late']
    p.get_by_role('button',name='24 hours',exact=True).click();expect(rows).to_have_count(3)
    p.get_by_role('button',name='Agenda',exact=True).click()
    p.get_by_role('button',name='Personal',exact=True).click()
    p.locator('[data-calendar-task="t1"]').get_by_role('button',name='Schedule',exact=True).click()
    p.wait_for_function("()=>(JSON.parse(localStorage.getItem('app_calendar_events')).some(e=>e.sourceTaskId==='t1'))")
    scheduled=next(e for e in storage(p) if e.get('sourceTaskId')=='t1');assert (scheduled['startTime'],scheduled['endTime'])==('11:30','12:30')
    expect(p.locator('[data-calendar-task="t1"]').get_by_role('button')).to_be_disabled()
    p.get_by_role('button',name='All',exact=True).click()
    # Manual edit, deliberate overlap check, same ID retained.
    p.locator('[data-calendar-event="late"]').get_by_role('button',name='Edit: Late event').click()
    p.locator('#calendar-event-title').fill('Late revised')
    p.locator('form input[type=time]').nth(0).fill('10:00');p.locator('form input[type=time]').nth(1).fill('10:30')
    p.get_by_role('button',name='Save changes',exact=True).click()
    expect(p.get_by_role('alert')).to_contain_text('overlaps')
    assert next(e for e in storage(p) if e['id']=='late')['title']=='Late event'
    p.locator('#calendar-overlap-confirm').check();p.get_by_role('button',name='Save changes',exact=True).click()
    expect(p.get_by_text('Late revised',exact=True)).to_be_visible()
    assert next(e for e in storage(p) if e['id']=='late')['startTime']=='10:00'
    row=p.locator('[data-calendar-event="late"]');row.get_by_role('button',name='Complete: Late revised').click()
    expect(row.get_by_role('button',name='Reopen: Late revised')).to_have_attribute('aria-pressed','true')
    row.get_by_role('button',name='Delete: Late revised').click();expect(row.locator('[data-confirm-calendar-delete]')).to_be_visible()
    assert any(e['id']=='late' for e in storage(p))
    row.get_by_role('button',name='Cancel',exact=True).click()
    row.get_by_role('button',name='Delete: Late revised').click();row.locator('[data-confirm-calendar-delete]').click()
    expect(row).to_have_count(0)
    # AI conflicts or invented task do not write. Valid proposal requires explicit approval.
    before=storage(p)
    mode['value']='conflict';p.locator('#ai-optimize-schedule-btn').click();expect(p.get_by_role('alert')).to_contain_text('overlapping');assert storage(p)==before
    mode['value']='invalid';p.locator('#ai-optimize-schedule-btn').click();expect(p.get_by_role('alert')).to_contain_text('invalid');assert storage(p)==before
    mode['value']='valid';p.locator('#ai-optimize-schedule-btn').click();proposal=p.locator('[data-calendar-proposal]');expect(proposal).to_be_visible()
    assert storage(p)==before
    assert all('id' not in task and 'subtasks' not in task for task in requests[-1]['tasks'])
    assert all(set(e)=={'startTime','endTime'} for e in requests[-1]['busy'])
    assert 'Existing secret appointment note' not in json.dumps(requests[-1])
    proposal.get_by_role('button',name='Add proposed events').click()
    p.wait_for_function("()=>(JSON.parse(localStorage.getItem('app_calendar_events')).some(e=>e.sourceTaskId==='t2'))")
    expect(p.locator('[data-calendar-task="t2"]').get_by_role('button')).to_be_disabled()
    # Stale date request aborted; never applies even if response arrives.
    mode['value']='stale';p.locator('#ai-optimize-schedule-btn').click()
    p.wait_for_timeout(250)
    p.get_by_role('button',name='Next day').click()
    expect(p.locator('main input[type=date]')).to_have_value('2026-12-24')
    for r,answer in held:
        try:r.fulfill(json={'schedule':[answer]})
        except Exception:pass
    p.wait_for_timeout(150);expect(proposal).to_have_count(0)
    assert not any(e.get('sourceTaskId')=='t3' for e in storage(p))
    # Export selected date rather than silently exporting other days; all export remains explicit.
    with p.expect_download() as d:p.get_by_role('button',name='Export selected day (.ics)').click()
    content=Path(d.value.path()).read_text();assert 'SUMMARY:Other date' in content and 'SUMMARY:Early event' not in content
    with p.expect_download() as d:p.get_by_role('button',name='Export all events (.ics)').click()
    content=Path(d.value.path()).read_text();assert 'SUMMARY:Other date' in content and 'SUMMARY:Early event' in content
    p.get_by_role('button',name='Previous day').click();p.reload()
    p.locator('main input[type=date]').fill(date)
    expect(p.get_by_text('Local task',exact=True).first).to_be_visible()
    assert any(e.get('sourceTaskId')=='t2' for e in storage(p))
    assert not errors,errors;ctx.close()
    for lang,width in [('ug',320),('ug',390),('ar',390),('tr',390)]:
        ctx,p,errors,*_=setup(browser,lang,width)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),(lang,width)
        p.locator('#add-calendar-event-btn').click();expect(p.get_by_role('dialog')).to_be_visible()
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),(lang,width)
        assert not errors,errors;ctx.close()
    browser.close()
 print('PASS calendar deep: chronology, edit, explicit overlap, safe deletion, task dedupe, linked AI preview, conflict rejection, stale date, private minimized payload, day/all export, reload, four locale widths')
finally:server.shutdown()
