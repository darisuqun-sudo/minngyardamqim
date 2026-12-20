import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {reviewRows,sourceCheckTarget,canonicalVideoId} from '../src/adminContentReview.ts';
import {checkPublicResourceSource} from '../server/adminSourceCheck.ts';
import {AdminContentChecklist} from '../src/components/AdminContentChecklist.tsx';

const draft={id:'news-test-checklist',title:'خەۋەر',summary:'مەزمۇن',why:'مۇھىم',source:'google',sourceDate:'2026-12-18',href:'https://blog.google/innovation-and-ai/model/story/'};
const book={id:'resource-book-one',kind:'book',title:'كىتاب',source:'https://d2l.ai/chapter_linear-regression/generalization.html#validation-sets',summary:'تەرجىمە',lesson:17,license:'CC BY-SA 4.0'};
const video={id:'resource-video-one',kind:'video',title:'سىن',source:'https://youtu.be/j2OwxOGwadU',summary:'مەشىق',lesson:0,license:'unknown'};
const rows=reviewRows([draft],[book,video],[{...draft,id:'news-other',href:draft.href.slice(0,-1),publishedAt:'2026-12-18T00:00:00Z'}],['j2OwxOGwadU']);
assert.equal(rows[0].duplicate,'issue');assert.equal(rows[1].rights,'noted');assert.equal(rows[1].lesson,'pass');assert.equal(rows[2].lesson,'issue');assert.equal(rows[2].duplicate,'issue');
assert.equal(reviewRows([draft],[],undefined,undefined)[0].duplicate,'unknown');
assert.equal(reviewRows([draft,{...draft,id:'news-other'}],[],[],[])[0].duplicate,'issue');
assert.equal(reviewRows([],[{...book,license:'تېخى تەكشۈرۈلمىدى'}],[],[])[0].rights,'unverified');
assert.equal(reviewRows([],[{...book,license:''}],[],[])[0].rights,'missing');
assert.equal(canonicalVideoId('https://www.youtube.com/watch?v=j2OwxOGwadU&foo=bar'),'j2OwxOGwadU');
assert.equal(sourceCheckTarget(book.source).href,book.source.split('#')[0]);
for(const url of ['https://localhost/index/test','https://127.0.0.1/index/test','https://openai.com.attacker.net/index/test','https://openai.com/api/test','https://openai.com/index/test?secret=1','https://openai.com/index/%2f%2fevil','https://user@openai.com/index/test','https://openai.com:8443/index/test','https://example.org/book']) {
  assert.equal(sourceCheckTarget(url),undefined,url);
  assert.equal(await checkPublicResourceSource(url,()=>{throw Error('must not fetch')}),'manual');
}
for(const [status,expected] of [[200,'reachable'],[404,'missing'],[410,'missing'],[403,'unknown'],[302,'unknown'],[429,'unknown'],[500,'unknown']]){
  let calls=0;
  assert.equal(await checkPublicResourceSource(draft.href,async (url,opts)=>{
    calls++; assert.equal(url,draft.href);assert.equal(opts.redirect,'manual');assert.equal(opts.method,'HEAD');assert.equal(opts.credentials,'omit');assert.equal(opts.body,undefined);assert.equal(opts.headers,undefined);
    return new Response(null,{status});
  }),expected);
  assert.equal(calls,1);
}
assert.equal(await checkPublicResourceSource(draft.href,async()=>{throw Error('network')}),'unknown');
const html=renderToStaticMarkup(createElement(AdminContentChecklist,{rows,newsLoaded:true,resourcesLoaded:true,onOpen:()=>{},onCheck:()=>{throw Error('mount must not check')}}));
assert.match(html,/ئوخشاش مەزمۇن تېپىلدى/);assert.match(html,/ئىجازەتنامىنى قولدا تەكشۈرۈڭ/);assert.match(html,/1–32 ئارىسىدىن دەرس تاللاڭ/);assert.match(html,/ئېچىلىشى تېخى تەكشۈرۈلمىدى/);
assert.doesNotMatch(html,/<iframe|<form/);
console.log('PASS content checklist duplicate normalization, missing rights/lesson, explicit safe probes, no redirects or arbitrary hosts, unknown statuses, read-only markup');
