import assert from 'node:assert/strict';
import { isWorkspaceBackup } from '../src/workspaceStorage.ts';
import { collectLocalBackup,parseLocalBackup } from '../src/localWorkspaceBackup.ts';
import * as advanced from '../src/data/advancedData.ts';
import * as extended from '../src/data/extendedData.ts';
import {ROADMAP_PHASES,INITIAL_TASKS,INITIAL_NOTES} from '../src/data/blueprintData.ts';
const envelope=(data,version='3.1')=>JSON.stringify({appId:'smart-assistant-build',version,data});
// The old starter data still used by real saved workspaces and the reset
// action must continue to parse. This does not hydrate or touch user data.
const compatible={
 app_tasks:INITIAL_TASKS,app_notes:INITIAL_NOTES,app_calendar_events:advanced.INITIAL_CALENDAR_EVENTS,
 app_knowledge_docs:advanced.INITIAL_KNOWLEDGE_DOCS,app_project_blueprints:advanced.INITIAL_PROJECT_BLUEPRINTS,
 app_habits:advanced.INITIAL_HABITS,app_transactions:advanced.INITIAL_TRANSACTIONS,app_budget_goals:advanced.INITIAL_BUDGET_GOALS,
 app_roadmap_phases:ROADMAP_PHASES,app_flashcard_decks:extended.INITIAL_FLASHCARD_DECKS,
 app_mind_maps:extended.INITIAL_MIND_MAPS,app_prompt_templates:extended.INITIAL_PROMPT_TEMPLATES,
 app_standup_history:extended.INITIAL_STANDUP_RECORDS,app_voice_memos:extended.INITIAL_VOICE_MEMOS,
 app_okr_goals:extended.INITIAL_OKR_GOALS,app_web_articles:extended.INITIAL_WEB_ARTICLES,
 app_morning_briefing:extended.INITIAL_MORNING_BRIEFING,
};
for(const [key,value] of Object.entries(compatible)) assert.doesNotThrow(()=>parseLocalBackup(envelope({[key]:value})),key);
const source={getItem:key=>Object.hasOwn(compatible,key)?JSON.stringify(compatible[key]):null};
assert.deepEqual(collectLocalBackup(source).data,Object.assign(Object.create(null),compatible));
assert.doesNotThrow(()=>parseLocalBackup(JSON.stringify({version:'3.5.0',tasks:[{id:'legacy',title:'Old task',completed:false}],blueprints:[],standupHistory:[]})));
const bad = [
 {app_mind_maps:[{id:'m1',title:'Map',topic:'Map',root:{id:'root',label:42}}]},
 {app_mind_maps:[{id:'m1',title:'Map',topic:'Map',root:{id:'root',label:'Root',children:[{id:'root',label:'Dup'}]}}]},
 {app_mind_maps:[{id:'m1',title:'Map',topic:'Map',root:{id:'root',label:'Root',children:{oops:true}}}]},
 {app_tasks:[{id:'same',title:'One',completed:false},{id:'same',title:'Two',completed:true}]},
 {app_tasks:[{id:'task',title:'Parent',completed:false,subtasks:[{id:'sub',title:{bad:true},done:false}]}]},
 {app_knowledge_docs:[{id:'doc',title:'Test',content:'text',tags:[],fileType:'text',keyInsights:[{}]}]},
 {app_knowledge_docs:[{id:'doc',title:'Test',content:'text',tags:[]}]},
 {app_project_blueprints:[{id:'b',title:'Blueprint',category:'web',status:'planned',description:'test',techStack:['Node'],files:[{path:'app',language:'js'}]}]},
 {app_flashcard_decks:[{id:'deck',title:'Cards',category:'test',description:'test',cards:[{id:'c',front:'Q',back:123}]}]},
 {app_flashcard_decks:[{id:'deck',title:'Cards',category:'test',description:'test',cards:[],quizzes:[{id:'q',question:'Q',options:['A','B'],correctIndex:2,explanation:'test'}]}]},
 {app_okr_goals:[{id:'o',title:'OKR',objective:'Goal',quarter:'Q1',status:'on-track',category:'project',keyResults:[{id:'r',title:'Result',unit:'items',currentValue:0,targetValue:1,progressPercentage:0,milestones:[{id:'m',title:'Milestone',completed:'false'}]}]}]},
 {app_prompt_templates:[{id:'p',title:'Prompt',description:'test',category:'custom',icon:'Code',userPromptTemplate:'{{topic}}',variables:[{name:'topic',label:123,placeholder:'topic'}]}]},
 {app_voice_memos:[{id:'m',title:'Memo',transcript:'test',summary:'test',category:'meeting',createdAt:'now',durationSec:3,tags:[],actionItems:[],audioDataUrl:'https://example.invalid/unsafe-audio'}]},
 {app_chat_sessions:[{id:'s1',title:'Chat',createdAt:'now',updatedAt:'now',messages:[{id:'m1',role:'user',content:'Test',timestamp:'now',attachments:[{id:'a',name:'Image',mimeType:'image/png',type:'image',size:10,dataUrl:'https://example.invalid/privacy-pixel'}]}]}]},
 {app_chat_sessions:[{id:'s1',title:'Chat',createdAt:'now',updatedAt:'now',messages:[{id:'m1',role:'user',content:'Test',timestamp:'now',attachments:[{id:'a',name:'File',mimeType:'application/google-drive',type:'file',size:10,driveUrl:'javascript:alert(1)'}]}]}]},
];
let root={id:'leaf',label:'Leaf'};
for(let i=0;i<130;i++)root={id:'node-'+i,label:'Nested',children:[root]};
bad.push({app_mind_maps:[{id:'m',title:'Map',topic:'Map',root}]});
for(const data of bad)assert.throws(()=>parseLocalBackup(envelope(data)),Object.keys(data)[0]);
assert.throws(()=>parseLocalBackup(envelope({app_notes:[{id:'note',title:'Large',content:'ä'.repeat(4*1024*1024),tags:[]}]})));
assert.ok(!isWorkspaceBackup({tasks:[],unknown:[]}));
assert.doesNotThrow(()=>parseLocalBackup(envelope({app_chat_sessions:[{id:'s',title:'Chat',createdAt:'now',updatedAt:'now',messages:[{id:'msg',role:'user',content:'Test',timestamp:'now',attachments:[{id:'a',name:'Image',mimeType:'image/png',type:'image',size:4,dataUrl:'data:image/png;base64,AAAA'}]}]}]})));
console.log('PASS 17 legacy/current starter sections and roundtrip; reject malformed nested/deep/duplicate records, network media and unsafe links, over-limit UTF8 sections before restore.');
