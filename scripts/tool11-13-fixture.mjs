import assert from 'node:assert/strict';
import { once } from 'node:events';
import { offlineFixtureEnv } from './offline-fixture-env.mjs';
import { summarizeAnalyticsRecords } from '../src/utils/analyticsRecords.ts';
import { analyticsAuditMetrics } from '../src/utils/analyticsAudit.ts';

const mondayToFriday = ['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18'];
const today = new Date(2026, 11, 20, 12);
const tasks = [{createdAt:'2026-12-20',category:'dev',completed:true,estimatedMinutes:10}];
const habits = [{frequency:'weekdays',completedDates:[...mondayToFriday,'2026-12-19','2026-12-19']}];
const transactions = [{date:'2026-12-20',type:'income',amount:0.1},{date:'2026-12-20',type:'income',amount:0.2},{date:'2026-12-20',type:'income',amount:-10}];
const result = summarizeAnalyticsRecords(tasks,habits,transactions,[{date:'2026-12-20'},{date:'2026-12-20'}],'week',today);
assert.equal(result.expectedHabitDays,5);
assert.equal(result.recordedHabitDays,5);
assert.equal(result.habitConsistency,100);
assert.equal(result.standupCount,1);
assert.equal(result.totalIncome,0.3);
assert.equal(result.productivityScore,100);
assert.equal(summarizeAnalyticsRecords(tasks,[],[],[],'week',today).productivityScore,100);
assert.deepEqual(analyticsAuditMetrics({totalTasks:3,totalIncome:55,note:'secret',nested:{task:'secret'},focusTimeMeasured:true},false),{focusTimeMeasured:false,totalTasks:3});
assert.deepEqual(analyticsAuditMetrics({totalTasks:'3',totalIncome:55,totalExpense:0,habitConsistency:101},true),{focusTimeMeasured:false,totalIncome:55,totalExpense:0});
assert.deepEqual(analyticsAuditMetrics({totalIncome:55},'true'),{focusTimeMeasured:false});

offlineFixtureEnv();
const nativeFetch=globalThis.fetch;
let prompts=[],responseText='# Synthetic plan';
globalThis.fetch=async(input,init)=>{
  const url = new URL(input instanceof Request?input.url:String(input));
  assert.equal(url.hostname,'generativelanguage.googleapis.com','no non-provider or live request');
  assert.match(url.pathname,/:generateContent$/);
  const payload=JSON.parse(init.body);
  prompts.push(payload.contents[0].parts[0].text);
  return Response.json({candidates:[{content:{role:'model',parts:[{text:responseText}]},finishReason:'STOP'}]});
};
const {app}=await import('../server.ts');
const server=app.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const post=async(route,data,status)=>{
  const res=await nativeFetch(base+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
  assert.equal(res.status,status,await res.clone().text());return res.json();
};
try {
  process.env.GEMINI_API_KEY='fixture-only-never-real';
  for(const [lang,expected] of [['ug','Uyghur'],['Uyghur (ئۇيغۇرچە)','Uyghur'],['ar','Arabic'],['tr','Turkish'],['en','English']]){
    const before=prompts.length;
    const result=await post('/api/generate-plan',{projectIdea:'A fixture project',language:lang,targetPlatform:'Web'},200);
    assert.equal(result.planMarkdown,responseText);assert.equal(prompts.length,before+1);
    assert.ok(prompts.at(-1).includes('Write the response entirely in '+expected));
  }
  for (const idea of [null,' ','x'.repeat(6001),{}]) {
    const before=prompts.length;
    await post('/api/generate-plan',{projectIdea:idea},400);
    assert.equal(prompts.length,before);
  }
  responseText=JSON.stringify({productivityScore:42,insightsMarkdown:'Synthetic report',strengths:[],opportunities:[],recommendations:[]});
  for (const includeFinance of [false,true]) {
    await post('/api/generate-analytics-insights',{period:'week',language:'ug',includeFinance,metrics:{totalTasks:3,totalIncome:55,secretNote:'never-forward',nested:{task:'never-forward'},focusTimeMeasured:true}},200);
    const prompt=prompts.at(-1);assert.match(prompt,/"totalTasks": 3/);
    assert.doesNotMatch(prompt,/never-forward/);
    assert.match(prompt,/"focusTimeMeasured": false/);
    assert.equal(prompt.includes('"totalIncome": 55'),includeFinance);
  }
  console.log('PASS tools 11–13: mocked server plan locale + limits; aggregate-only analytics and explicit financial opt-in; exact decimal totals, expected weekday habit days, standup-date dedupe, no missing-tool score penalty.');
} finally { globalThis.fetch=nativeFetch;delete process.env.GEMINI_API_KEY;await new Promise(resolve=>server.close(resolve));}
