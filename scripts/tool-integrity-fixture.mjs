import assert from 'node:assert/strict';
import {offlineFixtureEnv,blockNonlocalFixtureFetch} from './offline-fixture-env.mjs';
import { collectLocalBackup, parseLocalBackup, applyLocalBackup } from '../src/localWorkspaceBackup.ts';
import { requireToolResult, validToolResult } from '../src/utils/toolResults.ts';

const task = {id:'t',title:'Original',completed:false};
const map = new Map([['app_tasks',JSON.stringify([task])],['app_project_blueprints','[]'],['app_standup_history','[]'],['app_roadmap_phases','[]'],['app_lang','ug'],['admin_pin','private'],['app_sync_snapshots','[]']]);
const storage = {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
const payload = collectLocalBackup(storage);
assert.deepEqual(Object.keys(payload.data).sort(), ['app_tasks','app_project_blueprints','app_standup_history','app_roadmap_phases','app_lang'].sort());
const envelope = (data,version='3.1')=>JSON.stringify({appId:'smart-assistant-build',version,data});
const previous=JSON.stringify([...map]);
for(const bad of [
  '{"data":{"app_tasks":[]}}',
  envelope({app_tasks:[],admin_pin:'x'}),
  envelope({app_tasks:[null]}),
  envelope({app_lang:'unknown'}),
  envelope({app_blueprints:[]}),
  envelope({app_blueprints:[],app_project_blueprints:[]},'3.0'),
  envelope({app_tasks:[],unknown:'test'}),
]) assert.throws(()=>parseLocalBackup(bad));
assert.equal(JSON.stringify([...map]),previous);
assert.deepEqual(parseLocalBackup(envelope({app_blueprints:[],app_standup_records:[]},'3.0')),[['app_project_blueprints','[]'],['app_standup_history','[]']]);
const newTask={...task,title:'Restored'};
const entries=parseLocalBackup(envelope({app_tasks:[newTask],app_lang:'en'}));
assert.equal(JSON.stringify([...map]),previous);
applyLocalBackup(storage,entries);
assert.equal(JSON.parse(map.get('app_tasks'))[0].title,'Restored');
assert.equal(map.get('admin_pin'),'private');
assert.equal(map.get('app_standup_history'),'[]');
const rollback = new Map(map);
let failOnce=true;
const quotaStorage={getItem:k=>rollback.get(k)??null,removeItem:k=>rollback.delete(k),setItem:(k,v)=>{if(k==='app_lang'&&failOnce){failOnce=false;throw Error('quota');}rollback.set(k,v)}};
assert.throws(()=>applyLocalBackup(quotaStorage,parseLocalBackup(envelope({app_tasks:[],app_lang:'tr'}))));
assert.deepEqual([...rollback],[...map]);
const sampleResults = {
 'generate-okr-breakdown':{title:'Goal',objective:'Learn',dueDate:'2027-02-01',keyResults:[{title:'Read',targetValue:2,unit:'books',milestones:[{title:'Chapter'}]}]},
 'generate-flashcards':{deckTitle:'Topic',cards:[{front:'Q',back:'A'}],quizzes:[{question:'Q?',options:['A','B'],correctIndex:0,explanation:'Because'}]},
 'process-voice-memo':{title:'Note',transcript:'Text',summary:'Summary',actionItems:[],tags:[],category:'personal'},
 'generate-mindmap':{root:{id:'root',label:'Topic'}},
 'code/generate':{title:'Add',code:'console.log(5)',explanation:'Adds',timeComplexity:'O(1)',spaceComplexity:'O(1)',bestPractices:[]},
 'code/debug':{fixedCode:'print(5)',rootCause:'Typo',changesSummary:[],preventionTips:[]},
 'code/explain':{summary:'Print',lineByLine:[],dataStructuresAndPatterns:[],suggestedImprovements:[],timeAndSpaceComplexity:'O(1)'},
 'code/convert':{convertedCode:'print(5)',explanation:'Converted',caveatsAndDifferences:[]},
 'code/sql-builder':{schemaSql:'CREATE TABLE t (id int);',erdSummary:'One table',sampleQueries:[],performanceTips:[]},
 'code/regex':{pattern:'a',flags:'g',explanation:'Letter a',tokenBreakdown:[],sampleMatches:[],sampleNonMatches:[]},
 'language-tutor/generate-lesson':{topicTitle:'Greeting',dailyWords:[{id:'w1',word:'Hi',phonetic:'hai',translation:'Hello',partOfSpeech:'interj',exampleSentence:'Hi!',exampleTranslation:'Hello!'},{id:'w2',word:'Bye',phonetic:'bai',translation:'Goodbye',partOfSpeech:'interj',exampleSentence:'Bye!',exampleTranslation:'Goodbye!'}],dialogue:{title:'Meet',scenario:'Class',turns:[{role:'speakerA',speakerName:'A',text:'Hi',translation:'Hello'},{role:'speakerB',speakerName:'B',text:'Bye',translation:'Goodbye'}]},grammarTip:{title:'Greeting',rule:'Hello',goodExample:'Hi',badExample:'',explanation:'Use Hi'}},
 'language-tutor/check-grammar':{correctedText:'Hi.',hasErrors:false,score:100,explanations:[],tips:[]},
 'contract/generate':{title:'Draft',documentMarkdown:'# Draft',summary:'Draft',legalTips:[]},
 'run-prompt-template':{result:'Answer'},'ai-tool':{result:'Answer'},'generate-plan':{planMarkdown:'# Plan'},'finance-advisor':{advice:'Budget advice'},
 'optimize-schedule':{schedule:[{id:'evt',title:'Study',startTime:'09:00',endTime:'10:00',date:'2026-12-22',category:'study',color:'#123456'}]},
 'mindfulness/reflect-mood':{empathyMessage:'Reflect',mindfulQuote:'Breathe',actionableAdvice:'Take a breath'},
 'image/enhance-prompt':{enhancedPromptEn:'Blue circle',enhancedPromptUg:'كۆك چەمبەر',suggestedTags:['blue']},
};
sampleResults['language-tutor/generate-lesson'].grammarTip.badExample='Hi hi';
for(const [name,result] of Object.entries(sampleResults)){
 assert.ok(validToolResult(name,result),name);
 assert.throws(()=>requireToolResult(name,{}));
 assert.throws(()=>requireToolResult(name,{...result,error:'failed'}));
}
assert.ok(!validToolResult('generate-flashcards',{deckTitle:'Empty',cards:[],quizzes:[]}));
assert.ok(!validToolResult('generate-okr-breakdown',{title:'Goal',objective:'Learn',dueDate:'2027-02-01',keyResults:[{title:'Read',targetValue:0,unit:'books',milestones:[]}]}));
offlineFixtureEnv();
blockNonlocalFixtureFetch();
const {app}=await import('../server.ts');
const server=app.listen(0,'127.0.0.1');
try {
 await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});
 const base='http://127.0.0.1:'+server.address().port;
 for(const name of Object.keys(sampleResults)){
  const response=await fetch(base+'/api/'+name,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({rawTranscript:'A real typed note',topic:'Test',prompt:'Test',projectIdea:'Test',objective:'Test',input:'Test',filledPrompt:'Test',toolType:'summarize',code:'console.log(5)',text:'Hi',transactions:[],budgetGoals:[]})});
  const result=await response.json();
  assert.ok(!response.ok, name+' unexpectedly returned '+response.status);
  assert.equal(typeof result.error,'string',name);
  assert.ok(!validToolResult(name,result),name+' false success');
 }
} finally {server.close();}
console.log('PASS local backup allowlist, legacy migration, validation, rollback, and 20 real endpoint failures without fake output.');
