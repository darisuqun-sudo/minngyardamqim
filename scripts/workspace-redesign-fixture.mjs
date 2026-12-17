import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OverviewDashboard } from '../src/components/OverviewDashboard.tsx';
import { SiteNavigation } from '../src/components/SiteNavigation.tsx';
import { readPublishedNews } from '../src/aiNews.ts';


const example = {id:'news-fixture',title:'سىناق خەۋىرى',summary:'مەنبەگە تايىنىدىغان قىسقا خۇلاسە.',why:'بۇ پەقەت سىناق.',source:'google',href:'https://blog.google/innovation-and-ai/example/',sourceDate:'2026-12-16',publishedAt:'2026-12-17T04:00:00Z'};
assert.equal(readPublishedNews({version:1,articles:[example]})[0].href,example.href);
for(const bad of [
 {...example,draft:true},
 {...example,href:'https://blog.google.evil.example/page'},
 {...example,sourceDate:'2026-02-31'},
 {...example,summary:'<img src=x>'},
 {...example,href:'https://blog.google/innovation-and-ai/example/?token=hidden'},
]) assert.throws(()=>readPublishedNews({version:1,articles:[bad]}));
assert.throws(()=>readPublishedNews({version:1,articles:[example,{...example,id:'news-fixture-2',href:example.href.slice(0,-1)}]}));
const editions = JSON.parse(await fs.readFile(new URL('../public/assets/ai-news/published.json',import.meta.url),'utf8'));
assert.doesNotThrow(()=>readPublishedNews(editions));

const noop = () => {};
const data = {
  setActiveTab: noop, onQuickAsk: noop, onSelectPillar: noop, onOpenMorningBriefing: noop,
  roadmapPhases: [{ tasks: [{ done: true }, { done: false }] }],
  tasks: [{ id: 'task', title: 'A saved task', completed: false }],
  notes: [{ id: 'note', title: 'A saved note', content: 'Do not expose the body on the dashboard.', tags: [] }],
};

for (const lang of ['ug', 'en', 'tr', 'ar']) {
  const html = renderToStaticMarkup(createElement(OverviewDashboard, { ...data, lang }));
  assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1);
  assert.match(html, /id="hero-quick-ai-input"/);
  assert.match(html, /id="hero-quick-ai-submit-btn"/);
  assert.doesNotMatch(html, /A saved task|A saved note|Do not expose the body|studio-today|metrics-overview-grid|blueprint-pillars-preview-section/);
  for (const section of ['ai-news','ai-videos','ai-library']) assert.ok(html.includes('id="'+section+'"'));
  assert.match(html, /href="\/ustaz\/learn"/);
  assert.match(html, /https:\/\/openai.com\/news\//);
  assert.match(html, /https:\/\/www.youtube.com\/watch\?v=JP7ITIXGpHk/);
  assert.match(html, /https:\/\/d2l.ai\//);
  assert.doesNotMatch(html, /<iframe/);
  const shortcuts=[...html.matchAll(/data-learning-tool="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(shortcuts,['assistant','codingStudio','webReader','knowledge']);
  const off=renderToStaticMarkup(createElement(OverviewDashboard,{...data,lang,modules:{codingStudio:false}}));
  assert.doesNotMatch(off,/data-learning-tool="codingStudio"/);
  const nav = renderToStaticMarkup(createElement(SiteNavigation, { lang, activeTab: 'dashboard', onSelectTab: noop }));
  assert.match(nav, /nav-group-0" aria-controls="nav-group-0-items" aria-expanded="true"/);
  assert.match(nav, /id="nav-tab-dashboard" type="button" aria-current="page"/);
}
const css = await fs.readFile(new URL('../src/workspace.css', import.meta.url), 'utf8');
assert.match(css, /@container \(width < 28rem\)/);
assert.match(css, /prefers-reduced-motion: reduce/);
assert.match(css, /focus-visible/);
console.log('PASS: AI home in four languages, focused shortcuts, separate resources, opt-in embeds, module visibility and responsive CSS gates.');
