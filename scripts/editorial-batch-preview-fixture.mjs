import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {previewEditorialBatch} from './editorial-batch-preview.ts';
const seedNews=JSON.parse(await readFile(new URL('../public/assets/ai-news/published.json',import.meta.url),'utf8'));
const seedResources=JSON.parse(await readFile(new URL('../public/assets/ai-resources/published.json',import.meta.url),'utf8'));
const date='2026-12-21',now=new Date(date+'T12:00:00Z');
const common={title:'ئۇيغۇرچە مەنبە سىنىقى',originalTitle:'Editorial fixture',author:'Official author',sourceDate:date,summary:'ئۇيغۇرچە قىسقا چۈشەندۈرۈش',why:'بۇ ئۆگىنىشكە پايدىلىق',lesson:2,difficulty:'beginner',access:'ئەسلى مەنبەدىن كۆرۈڭ',edition:'',isbn:''};
const items=[
 {...common,id:'news-20261221-fixture-1',kind:'news',href:'https://www.anthropic.com/news/editorial-fixture',exercise:'',lesson:2},
 {...common,id:'video-20261221-fixture-1',kind:'video',href:'https://www.youtube.com/watch?v=Example_01a',exercise:'بىر مىسال يېزىڭ'},
 {...common,id:'video-20261221-fixture-2',kind:'video',href:'https://www.facebook.com/reel/123456789/',exercise:'بىر مىسال يېزىڭ'},
 {...common,id:'book-20261221-fixture-1',kind:'book',href:'https://www.manning.com/books/editorial-fixture',exercise:'بىرىنچى بۆلۈكنى ئوقۇڭ'},
];
const batch={version:1,batchId:'batch-20261221-fixture',items};
const baseline=JSON.stringify({seedNews,seedResources,batch});
const result=previewEditorialBatch(batch,seedNews,seedResources,seedNews,now);
assert.deepEqual(result.counts,{news:1,videos:2,books:1});assert.equal(result.publication,false);assert.equal(JSON.stringify({seedNews,seedResources,batch}),baseline);
assert.equal(result.news.articles.find(x=>x.id===items[0].id).title,items[0].title);
assert.equal(result.news.articles.find(x=>x.id===items[0].id).lesson,2);
assert.deepEqual(result.resources.videos[0].guide,[items[1].title,items[1].summary,items[1].why,items[1].exercise,items[1].access]);
assert.equal(result.resources.videos[1].source,items[2].href);assert.equal(result.resources.books[0].access,items[3].access);
assert.deepEqual(result.resources.translations,seedResources.translations);
assert.equal(previewEditorialBatch({...batch,items:[items[0]]},seedNews,seedResources,seedNews,now).counts.news,1);
assert.notEqual(previewEditorialBatch({...batch,items:[{...items[0],summary:'ئۆزگەرتىلدى'}]},seedNews,seedResources,seedNews,now).reviewHash,result.reviewHash);
assert.throws(()=>previewEditorialBatch({...batch,items:[{...items[1],href:'https://youtu.be/JP7ITIXGpHk'}]},seedNews,seedResources,seedNews,now),/Duplicate/);
assert.throws(()=>previewEditorialBatch({...batch,items:[{...items[3],href:'https://d2l.ai/'}]},seedNews,seedResources,seedNews,now),/Duplicate/);
assert.throws(()=>previewEditorialBatch({...batch,items:[{...items[0],href:seedNews.articles[0].href+'/'}]},seedNews,seedResources,seedNews,now),/Duplicate/);
assert.throws(()=>previewEditorialBatch({...batch,items:[{...items[0],href:'https://unrecognized.example.org/article'}]},seedNews,seedResources,seedNews,now),/not yet supported/);
console.log('PASS: selected batch preview, original Uyghur text and links, stable review digest, legacy content, external links, duplicate and unsupported source rejection, no writes or publication');
