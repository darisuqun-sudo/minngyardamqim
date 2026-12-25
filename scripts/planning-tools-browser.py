"""Isolated mock-provider browser audit. Usage: python scripts/planning-tools-browser.py [dist-dir]"""
from playwright.sync_api import sync_playwright
from datetime import date,timedelta
import functools,http.server,threading,json,pathlib,sys,os
dist=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'dist').resolve()
from browser_release_headers import ReleaseHeaderHandler
class Static(ReleaseHeaderHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=str(dist)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(server.server_port)
today=date.today().isoformat()
past=(date.today()-timedelta(days=2)).isoformat()
old=(date.today()-timedelta(days=8)).isoformat()
okr={'id':'fixture-goal','title':'Read 20 pages','objective':'Study','quarter':'Q4','category':'learning','keyResults':[{'id':'kr','title':'Pages read','currentValue':0,'targetValue':20,'unit':'pages','progressPercentage':0,'milestones':[{'id':'m','title':'Start reading','completed':False}]}],'status':'on-track','dueDate':today,'createdAt':today}
hist=[{'id':'history-'+str(i),'date':(date.today()-timedelta(days=2+i)).isoformat(),'mood':'good','energyLevel':4,'accomplished':[],'blockers':[],'tomorrowGoals':[],'reportMarkdown':'Previous report '+str(i),'motivationalQuote':'Fixture quote','userNotes':'','createdAt':past} for i in range(5)]
habits=[{'id':'h','title':'Fixture habit','frequency':'daily','streak':79,'bestStreak':79,'completedDates':[old],'category':'health','icon':'Heart','color':'#000000'}]
tasks=[{'id':'t1','title':'Recent task','completed':True,'createdAt':today,'completedAt':today,'estimatedMinutes':30,'priority':'medium','category':'dev'},{'id':'t2','title':'Old task','completed':False,'createdAt':old,'priority':'medium','category':'dev'}]
seed={'app_okr_goals':[okr],'app_standup_history':hist,'app_habits':habits,'app_tasks':tasks}
article={'originalTitle':'Fixture reader result','authors':'','readingTimeMin':2,'tldr':'Accurate excerpt summary','keyTakeaways':['Test insight'],'inDepthSummary':'Fixture in-depth result','actionItems':['Review fixture notes'],'translations':{'en':'English synopsis'},'tags':['test']}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'), headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
 c=b.new_context(viewport={'width':390,'height':900},service_workers='block',accept_downloads=True)
 c.add_init_script("localStorage.setItem('app_lang','en'); if(!localStorage.getItem('fixture_seed')){localStorage.setItem('fixture_seed','1'); for(const [k,v] of Object.entries("+json.dumps(seed)+"))localStorage.setItem(k,JSON.stringify(v));}")
 state={'reader':'malformed','plan':'success','audit':'failure','okr':'failure','standup':'failure'}
 requests=[]
 def route(r):
  u=r.request.url
  if not u.startswith(base):r.abort();return
  if '/api/' not in u:r.continue_();return
  name=u.split('/api/',1)[1]
  requests.append(name)
  if name=='account/session' or name=='account/vault':r.fulfill(status=200,json={'configured':False,'account':None})
  elif name=='analyze-web-article':
   if state['reader']=='malformed':r.fulfill(status=200,json={**article,'tags':[17]})
   elif state['reader']=='success':r.fulfill(status=200,json=article)
   else:r.fulfill(status=503,json={'error':'fixture failure'})
  elif name=='generate-plan' and state['plan']=='success':r.fulfill(status=200,json={'planMarkdown':'# Fixture plan\n\n- Step 1'})
  elif name=='generate-analytics-insights' and state['audit']=='success':r.fulfill(status=200,json={'productivityScore':35,'insightsMarkdown':'Fixture analysis','strengths':['test'],'opportunities':[],'recommendations':['review']})
  elif name=='generate-okr-breakdown' and state['okr']=='success':r.fulfill(status=200,json={'title':'New goal fixture','objective':'Read','dueDate':today,'keyResults':[{'title':'Read pages','targetValue':10,'unit':'pages','milestones':[{'title':'Start'}]}]})
  elif name=='generate-standup' and state['standup']=='success':r.fulfill(status=200,json={'reportMarkdown':"Today's test report",'motivationalQuote':'Fixture quote'})
  else:r.fulfill(status=503,json={'error':'fixture failure'})
 c.route('**/*',route);pg=c.new_page();err=[];pg.on('pageerror',lambda e:err.append(str(e)))
 def nav(n):
  pg.goto(base+'/#/tools/'+n,wait_until='domcontentloaded');pg.locator('main').wait_for();pg.wait_for_timeout(400)
  assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(n,'overflow',pg.evaluate('document.documentElement.scrollWidth'))
 def data(key):return pg.evaluate("JSON.parse(window.IntilAccountVault.storage.getItem('"+key+"')||'[]')")
 def visible(text):pg.get_by_text(text,exact=True).first.wait_for()
 # #11 reader: never accept malformed/failed AI output; valid result and transfers persist.
 nav('webReader')
 pg.locator('#web-article-url-input').fill('http://')
 pg.locator('#web-article-text').fill('Fixture article excerpt.')
 count=requests.count('analyze-web-article')
 pg.locator('#analyze-article-btn').click()
 pg.get_by_role('alert').wait_for()
 assert requests.count('analyze-web-article')==count
 pg.locator('#web-article-url-input').fill('https://example.invalid/source')
 pg.locator('#analyze-article-btn').click()
 pg.get_by_text('No article summary was generated. Please try again.',exact=True).wait_for()
 assert data('app_web_articles')==[]
 state['reader']='success'
 pg.locator('#analyze-article-btn').click()
 pg.get_by_role('heading',name='Fixture reader result').last.wait_for()
 visible('Author unknown')
 visible('English synopsis')
 pg.get_by_role('button',name='ug',exact=True).click()
 visible('Translation unavailable in this language.')
 pg.get_by_title('Save to Knowledge Vault').click()
 pg.get_by_role('button',name='Push to Tasks',exact=True).click()
 pg.wait_for_function("()=>(JSON.parse(window.IntilAccountVault.storage.getItem('app_knowledge_docs')).length===1)")
 assert any(x['title']=='Review fixture notes' for x in data('app_tasks'))
 assert data('app_knowledge_docs')[0]['sizeKb'] !=2.4
 pg.reload();pg.get_by_role('heading',name='Fixture reader result').last.wait_for()
 print('PASS #11 web reader: URL rejection, malformed response rejection, valid source/translation, save KB/task, reload',flush=True)
 # #12 blueprint: template can generate a plan, failed retry does not erase it, download.
 nav('blueprint')
 pg.get_by_role('button',name='Architecture Templates').click()
 pg.get_by_role('button',name='Generate with AI').click()
 assert pg.locator('form textarea').input_value()
 pg.locator('form button[type=submit]').click()
 pg.get_by_role('heading',name='Fixture plan',exact=True).wait_for()
 state['plan']='failure'
 pg.locator('form button[type=submit]').click()
 pg.get_by_role('alert').wait_for()
 pg.get_by_role('heading',name='Fixture plan',exact=True).wait_for()
 with pg.expect_download() as dl:pg.get_by_role('button',name='Markdown',exact=True).click()
 assert 'Fixture plan' in pathlib.Path(dl.value.path()).read_text()
 print('PASS #12 blueprint: template handoff, plan generation, failed retry preservation, Markdown download',flush=True)
 # #13 analytics: no inflated stale streak; date period selection and AI error/success.
 nav('analytics')
 visible('0 avg streak')
 pg.locator('#generate-ai-audit-btn').click();pg.get_by_role('alert').wait_for()
 state['audit']='success'
 pg.locator('#analytics-period-month-btn').click()
 pg.locator('#generate-ai-audit-btn').click();visible('Fixture analysis')
 print('PASS #13 analytics: recorded streak rather than stale counter, period switch, failure and mock success',flush=True)
 # #14 OKR: legacy milestone progress/status, actual numeric current value, uncheck doesn't overwrite actual, reload.
 nav('okrGoals')
 card=pg.locator('#okr-card-fixture-goal')
 card.get_by_text('Start reading').click()
 card.get_by_text('Completed',exact=True).wait_for();assert data('app_okr_goals')[0]['status']=='completed'
 field=card.get_by_role('spinbutton',name='Measured current value: Pages read')
 field.fill('7');field.press('Enter')
 card.get_by_text('35%',exact=True).first.wait_for();assert data('app_okr_goals')[0]['keyResults'][0]['currentValue']==7
 assert data('app_okr_goals')[0]['status']=='on-track'
 card.get_by_text('Start reading').click()
 assert data('app_okr_goals')[0]['keyResults'][0]['progressPercentage']==35
 # User changes a numeric field and immediately clicks a milestone, blurring
 # the input. Both edits must compose instead of replacing a stale goal.
 field.fill('9');card.get_by_text('Start reading').click()
 card.get_by_text('45%',exact=True).first.wait_for()
 pg.wait_for_function("()=>{const kr=JSON.parse(window.IntilAccountVault.storage.getItem('app_okr_goals'))[0].keyResults[0];return kr.currentValue===9 && kr.progressPercentage===45 && kr.milestones[0].completed}")
 pg.reload();card.get_by_text('45%',exact=True).first.wait_for()
 assert card.get_by_role('checkbox',name='Start reading').is_checked()
 pg.locator('#open-ai-okr-modal-btn').click();pg.locator('#okr-objective-input').fill('Read more');pg.locator('#submit-generate-okr-btn').click()
 pg.locator('body').get_by_text('AI result unavailable. Please try again.',exact=True).last.wait_for()
 state['okr']='success';pg.locator('#submit-generate-okr-btn').click();visible('New goal fixture')
 print('PASS #14 OKR: completion/reopen, measured actual and milestone separate, reload, provider failure/success',flush=True)
 # #15 standup: all history reachable, actual old date, honest failure preserves history, mock success saves current date.
 nav('standup');visible('Previous report 0')
 last=pg.get_by_role('button').filter(has_text=hist[4]['date']);last.click();visible('Previous report 4')
 assert pg.locator('main').get_by_text(hist[4]['date'],exact=True).count()>=2
 pg.get_by_role('button',name='Generate AI Standup').click();pg.get_by_role('alert').wait_for();visible('Previous report 4')
 state['standup']='success';pg.get_by_role('button',name='Generate AI Standup').click();visible("Today's test report")
 assert data('app_standup_history')[0]['date']==today
 pg.reload();visible("Today's test report")
 print('PASS #15 standup: historical date, fifth report accessible, failed retry preserves history, successful draft persists',flush=True)
 assert not err,err
 # All five routes at narrow and desktop widths, both requested language configurations.
 for width,lang in [(320,'ug'),(1440,'en')]:
  cc=b.new_context(viewport={'width':width,'height':900},service_workers='block')
  cc.add_init_script("localStorage.setItem('app_lang',"+json.dumps(lang)+")")
  cc.route('**/*',route);page=cc.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  for n in ['webReader','blueprint','analytics','okrGoals','standup']:
   page.goto(base+'/#/tools/'+n,wait_until='domcontentloaded');page.locator('main').wait_for();page.wait_for_timeout(400)
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(width,lang,n,'overflow')
  assert not errors,errors
  print(f'PASS five routes {width}px {lang}, no overflow or JS errors',flush=True);cc.close()
 b.close()
server.shutdown()
