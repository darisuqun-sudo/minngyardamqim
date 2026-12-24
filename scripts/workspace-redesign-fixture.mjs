import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OverviewDashboard } from '../src/components/OverviewDashboard.tsx';
import { SiteNavigation } from '../src/components/SiteNavigation.tsx';
import { readPublishedResources } from '../src/aiResourcesEditorial.ts';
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

const editorial = JSON.parse(await fs.readFile(new URL('../public/assets/ai-resources/published.json',import.meta.url),'utf8'));
assert.doesNotThrow(()=>readPublishedResources(editorial));
const clip={id:'Example_01a',title:'Test video',author:'Test owner',guide:['قەدەم بىرىنچى','قەدەم ئىككىنچى'],lesson:17};
const tr={id:'demo-translation',title:'سىناق تەرجىمە',work:'Fixture',author:'Fixture author',
 source:'https://d2l.ai/chapter_linear-regression/generalization.html#validation-sets',
 license:'CC BY-SA 4.0',scope:'سىناق بۆلىكى',paragraphs:['تېكىست بىرىنچى','تېكىست ئىككىنچى'],lesson:17};
const resourceCase={version:1,videos:[clip],translations:[tr]};
assert.deepEqual(readPublishedResources(resourceCase),{videos:[clip],translations:[tr],books:[]});
for(const v of [
 {...resourceCase,videos:[clip,clip]},
 {...resourceCase,videos:[{...clip,id:'wrong/path!'}]},
 {...resourceCase,videos:[{...clip,draft:true}]},
 {...resourceCase,translations:[{...tr,source:'https://d2l.ai.evil.invalid/chapter_fake/data.html'}]},
 {...resourceCase,translations:[{...tr,license:'CC BY-NC-ND 4.0'}]},
 {...resourceCase,translations:[{...tr,paragraphs:['<b>تەرجىمە</b>','ئەسلى تېكىست']}]},
]) assert.throws(()=>readPublishedResources(v));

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
  for (const section of ['ai-news','ai-videos','ai-library']) {
    assert.ok(html.includes('id="'+section+'"'));
    assert.ok(html.includes('aria-controls="'+section+'"'));
  }
  assert.match(html, /class="ai-resource-count"/);
  assert.match(html,/aria-controls="ai-news" aria-pressed="true"/);
  assert.match(html,/aria-controls="ai-videos" aria-pressed="false"/);
  assert.match(html,/id="ai-videos"[^>]* hidden=""/);
  assert.match(html,/id="ai-library"[^>]* hidden=""/);
  assert.doesNotMatch(html,/id="ai-news"[^>]* hidden=""/);
  assert.match(html,/<ul data-expanded="false">/);
  assert.match(html,/class="ai-book-kind"/);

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

const { readCourseProgress, courseLink } = await import('../src/ustazProgress.ts');
assert.equal(readCourseProgress(null),undefined);
assert.deepEqual(readCourseProgress({active:3,done:[0,6],review:[6,1],best:{1:75}}),{current:3,resume:3,needsReview:6,completed:2,dueCount:0,nextReview:undefined,levels:[{done:2,total:16},{done:0,total:8},{done:0,total:8}],tested:1,practiced:0,score:undefined});
assert.equal(courseLink(1,'practice'),'/ustaz/learn#practice-2');

const dayMs = 86_400_000, start = 1_700_000_000_000;
const scheduled = { active:0,done:[0],spacing:{ 0:{startedAt:start,dueAt:start+dayMs,step:0}, 1:{startedAt:start,dueAt:start+3*dayMs,step:1}, 8:{startedAt:start,dueAt:start+dayMs,step:0} } };
assert.equal(readCourseProgress(scheduled,start).dueCount,0);
assert.equal(readCourseProgress(scheduled,start+dayMs).dueCount,2);
assert.equal(readCourseProgress(scheduled,start+4*dayMs).dueCount,3);
assert.equal(readCourseProgress(scheduled,start).nextReview.lesson,0);
assert.equal(courseLink(0,'spaced'),'/ustaz/learn#spaced-1');

assert.equal(readCourseProgress({active:17,done:[0],best:{0:100}}).resume,17);
assert.equal(readCourseProgress({active:25,done:[25]}).resume,26);
assert.equal(readCourseProgress({active:27,done:[27]}).resume,0);
assert.equal(readCourseProgress({active:17,done:Array.from({length:32},(_,i)=>i)}).resume,undefined);
