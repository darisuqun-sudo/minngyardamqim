import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { compareDraftText } from '../src/newsDraftDiff.ts';
import { AdminNewsChanges, AdminNewsReaderPreview } from '../src/components/AdminNewsReaderPreview.tsx';
import { NewsStory } from '../src/components/NewsStory.tsx';

const old = {id:'news-fixture',source:'openai',href:'https://openai.com/index/editorial-fixture',sourceDate:'2026-12-18',
  title:'سىناق خەۋىرى',summary:'بىرىنچى جۈملە. كونىسى قالمايدۇ. ئاخىرقى جۈملە؟',why:'ئۆزگەرمىدى.'};
const edit = {...old,summary:'بىرىنچى جۈملە. يېڭى جۈملە. ئاخىرقى جۈملە؟'};
assert.deepEqual(compareDraftText(old,edit),[{field:'summary',changes:[
  {kind:'removed',text:'كونىسى قالمايدۇ.'},{kind:'added',text:'يېڭى جۈملە.'},
]}]);
assert.deepEqual(compareDraftText(old,{...old,summary:old.summary.replaceAll('. ','.\n')}),[]);
assert.deepEqual(compareDraftText(old,old),[]);
assert.deepEqual(compareDraftText({...old,why:'تەكرار. تەكرار.'},{...old,why:'تەكرار.'}),[{field:'why',changes:[{kind:'removed',text:'تەكرار.'}]}]);
const diff = renderToStaticMarkup(createElement(AdminNewsChanges,{before:old,after:edit}));
assert.match(diff,/<del>كونىسى قالمايدۇ\.<\/del>/);
assert.match(diff,/<ins>يېڭى جۈملە\.<\/ins>/);
assert.doesNotMatch(diff,/بىرىنچى جۈملە|ئاخىرقى جۈملە|ئۆزگەرمىدى/);
assert.match(renderToStaticMarkup(createElement(AdminNewsChanges,{before:old,after:{...old,sourceDate:'2026-12-19'}})),/2026-12-19/);
assert.equal(renderToStaticMarkup(createElement(AdminNewsChanges,{after:old})),'');
const preview=renderToStaticMarkup(createElement(AdminNewsReaderPreview,{draft:edit,onDownload:()=>{throw Error('no render side effects')}}));
assert.match(preview,/data-reader-layout="phone"/);
assert.match(preview,/aria-pressed="true"/);
assert.match(preview,/<summary lang="ug" dir="rtl">سىناق خەۋىرى<\/summary>/);
assert.match(preview,/تېخى ئېلان قىلىنمىدى/);
assert.doesNotMatch(preview,/<iframe|<img|<form|بۇ تور بەتتە ئېلان قىلىنغان ۋاقىت/);
const publicStory=renderToStaticMarkup(createElement(NewsStory,{article:edit,open:true,publishedAt:'2026-12-19T00:00:00Z',
  labels:{why:'Why',source:'Source',sourceDate:'Date of source',publishedDate:'Published here'}}));
assert.match(publicStory,/<summary lang="ug" dir="rtl">سىناق خەۋىرى<\/summary>/);
assert.match(publicStory,/Published here: <time dateTime="2026-12-19T00:00:00Z"/);
console.log('PASS: reader structure shared with public story, preview is unpublished, and only changed sentences or metadata appear in the comparison.');
