import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFile } from 'node:fs/promises';
import { SplitWorkspace, ThreePageNavigation, ToolDirectory } from '../src/components/SplitWorkspace.tsx';
import { OverviewDashboard } from '../src/components/OverviewDashboard.tsx';
import { tabFromHash, toolPages, workspaceHash } from '../src/workspaceRoutes.ts';

assert.equal(tabFromHash(''), 'dashboard');
assert.equal(tabFromHash('#/anything'), null);
assert.equal(tabFromHash('#/tools/assistant'), null);
for (const id of ['dashboard','assistant','tools',...toolPages]) assert.equal(tabFromHash(workspaceHash(id)),id);
assert.equal(workspaceHash('codeStudio'),'#/tools/codingStudio');
const noop=()=>{};
const css=await readFile(new URL('../src/workspace.css',import.meta.url),'utf8');
assert.match(css, /data-mobile-pane=chat.*split-work-pane/s);
assert.match(css, /data-mobile-pane=work.*split-chat-pane/s);
for(const lang of ['ug','en','tr','ar']) {
 const home=renderToStaticMarkup(createElement(OverviewDashboard,{lang,setActiveTab:noop,roadmapPhases:[],tasks:[],notes:[],onQuickAsk:noop,onSelectPillar:noop}));
 assert.match(home, /aria-labelledby="studio-learning-title"/);
 for(const level of ['beginner','intermediate','advanced']) assert.ok(home.includes('/ustaz/learn#level-'+level));
 if(lang==='ug')assert.equal((home.match(/<span>پىلاندا<\/span>/g)||[]).length,0);

 assert.match(home, /href="\/ustaz\/learn"/);
 const nav=renderToStaticMarkup(createElement(ThreePageNavigation,{lang,active:'imageStudio',navigate:noop}));
 assert.equal((nav.match(/<a /g)||[]).length,3);
 assert.match(nav, /href="#\/tools" aria-current="page"/);
 const split=renderToStaticMarkup(createElement(SplitWorkspace,{lang,navigate:noop,toggleTask:noop,
  tasks:[{id:'active',title:'Still open',completed:false},{id:'done',title:'Already completed',completed:true}],
  notes:[{id:'one',title:'Saved note title',content:'PRIVATE NOTE BODY'}]},createElement('div',null,'Real chat slot')));
 for(const text of ['split-chat-panel','split-work-panel','Real chat slot','Still open','Saved note title','role="checkbox"']) assert.ok(split.includes(text));
 assert.doesNotMatch(split,/PRIVATE NOTE BODY|Already completed/);
 const tools=renderToStaticMarkup(createElement(ToolDirectory,{lang,navigate:noop,modules:{imageStudio:false}}));
 assert.doesNotMatch(tools, /#\/tools\/imageStudio/);
 assert.match(tools, /#\/tools\/projects/);
}
console.log('PASS: 3 top-level pages, all tool aliases/links, mobile panes, real task/note data and module visibility in 4 languages.');
