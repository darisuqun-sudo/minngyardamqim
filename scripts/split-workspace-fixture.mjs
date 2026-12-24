import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFile } from 'node:fs/promises';
import { ThreePageNavigation, ToolDirectory } from '../src/components/SplitWorkspace.tsx';
import { OverviewDashboard } from '../src/components/OverviewDashboard.tsx';
import { tabFromHash, toolPages, workspaceHash } from '../src/workspaceRoutes.ts';

assert.equal(tabFromHash(''), 'dashboard');
assert.equal(tabFromHash('#/anything'), null);
assert.equal(tabFromHash('#/tools/assistant'), null);
for (const id of ['dashboard','assistant','tools',...toolPages]) assert.equal(tabFromHash(workspaceHash(id)),id);
assert.equal(workspaceHash('codeStudio'),'#/tools/codingStudio');
// Visitor account text renders at startup in browsers older than Object.hasOwn.
const { VisitorAccountControl } = await import('../src/components/VisitorAccountControl.tsx');
const nativeHasOwn = Object.hasOwn;
try {
  delete Object.hasOwn;
  const account = renderToStaticMarkup(createElement(VisitorAccountControl,{lang:'ug'}));
  assert.match(account,/id="visitor-account-button"/);
} finally {
  Object.hasOwn = nativeHasOwn;
}
const noop=()=>{};
const css=await readFile(new URL('../src/workspace.css',import.meta.url),'utf8');
assert.match(css, /block-size: var\(--chat-viewport, 100dvh\)/);
assert.doesNotMatch(css, /split-work-pane|split-mobile-views/);
const chat = await readFile(new URL('../src/components/AssistantChatView.tsx', import.meta.url),'utf8');
assert.match(chat, /<select value=\{selectedPersonaId\}/);
assert.match(chat, /onSendMessage\([\s\S]*?selectedPersonaId,/);
assert.doesNotMatch(chat, /data-split-chat-window|Split Workspace Canvas|Execution Environment: Local/);
for(const lang of ['ug','en','tr','ar']) {
 const home=renderToStaticMarkup(createElement(OverviewDashboard,{lang,setActiveTab:noop,roadmapPhases:[],tasks:[],notes:[],onQuickAsk:noop,onSelectPillar:noop}));
 assert.match(home, /aria-labelledby="studio-learning-title"/);
 for(const level of ['beginner','intermediate','advanced']) assert.ok(home.includes('/ustaz/learn#level-'+level));
 if(lang==='ug')assert.equal((home.match(/<span>پىلاندا<\/span>/g)||[]).length,0);

 assert.match(home, /href="\/ustaz\/learn"/);
 const nav=renderToStaticMarkup(createElement(ThreePageNavigation,{lang,active:'imageStudio',navigate:noop}));
 assert.equal((nav.match(/<a /g)||[]).length,3);
 assert.match(nav, /href="#\/tools" aria-current="page"/);
 const chatNav=renderToStaticMarkup(createElement(ThreePageNavigation,{lang,active:'assistant',navigate:noop}));
 assert.match(chatNav, /href="#\/workspace" aria-current="page"/);
 const tools=renderToStaticMarkup(createElement(ToolDirectory,{lang,navigate:noop,modules:{imageStudio:false}}));
 assert.doesNotMatch(tools, /#\/tools\/imageStudio/);
 assert.match(tools, /#\/tools\/projects/);
 const allTools=renderToStaticMarkup(createElement(ToolDirectory,{lang,navigate:noop}));
 assert.equal((allTools.match(/data-tool-card=/g)||[]).length,23);
 assert.equal((tools.match(/data-tool-card=/g)||[]).length,22);
 for(const tool of toolPages) assert.equal((allTools.match(new RegExp('data-tool-card="'+tool+'"','g'))||[]).length,1);
 assert.match(allTools,/id="tools-privacy-notice"/);
 assert.equal((allTools.match(/data-tool-category=/g)||[]).length,4);
}
console.log('PASS: 3 top-level pages, all tool aliases/links, focused chat layout, preserved tool routes and module visibility in 4 languages.');
