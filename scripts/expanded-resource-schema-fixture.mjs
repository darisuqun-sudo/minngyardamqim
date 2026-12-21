import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readPublishedNews, readNewsDraft, NEWS_ARCHIVE_LIMIT, articleHosts, newsSourceNames } from '../src/aiNews.ts';
import { sourceCheckTarget } from '../src/adminContentReview.ts';
import { readPublishedResources, RESOURCE_ARCHIVE_LIMIT } from '../src/aiResourcesEditorial.ts';
const news=JSON.parse(await readFile(new URL('../public/assets/ai-news/published.json',import.meta.url),'utf8'));
const resources=JSON.parse(await readFile(new URL('../public/assets/ai-resources/published.json',import.meta.url),'utf8'));
assert.equal(readPublishedNews(news).length,news.articles.length);
assert.equal(readPublishedResources(resources).books.length,resources.books?.length??0);
assert.equal(readPublishedResources({version:1,videos:resources.videos,translations:resources.translations}).books.length,0);
assert.deepEqual(Object.keys(articleHosts).sort(),Object.keys(newsSourceNames).sort());
const article={id:'news-expanded-example',title:'يېڭى مەنبە سىنىقى',summary:'سىناق ئۇچۇرى',why:'سىناق سەۋەبى',source:'anthropic',href:'https://www.anthropic.com/news/fixture/',sourceDate:'2026-12-18',publishedAt:'2026-12-20T10:00:00Z',lesson:4};
assert.deepEqual(readPublishedNews({version:1,articles:[article]})[0],article);
assert.deepEqual(sourceCheckTarget(article.href),{href:article.href,method:'HEAD'});
for(const u of ['https://www.anthropic.com/news/fixture?token=secret','https://www.anthropic.com/account','https://www.anthropic.com.evil.net/news/fixture','https://www.anthropic.com/news/%2e%2e/account'])assert.equal(sourceCheckTarget(u),undefined);
for(const a of [{...article,href:'https://www.anthropic.com.evil.net/news/fixture/'},{...article,href:'https://www.anthropic.com/account'},{...article,href:'https://www.anthropic.com/news/fixture/?x=secret'},{...article,lesson:33},{...article,lesson:'2'}])assert.throws(()=>readPublishedNews({version:1,articles:[a]}));
assert.throws(()=>readPublishedNews({version:1,articles:[article,{...article,id:'news-second',href:article.href+'/' }]}));
const {publishedAt,...draft}=article;assert.deepEqual(readNewsDraft(draft,{version:1,articles:[]},new Date(publishedAt)),draft);
const archive=Array.from({length:NEWS_ARCHIVE_LIMIT},(_,i)=>({...article,id:'news-fixture-'+i,href:'https://www.anthropic.com/news/fixture-'+i}));
assert.equal(readPublishedNews({version:1,articles:archive}).length,NEWS_ARCHIVE_LIMIT);
assert.throws(()=>readPublishedNews({version:1,articles:[...archive,article]}),/Invalid edition/);
const book={id:'book-fixture-1',title:'Fixture book',author:'Example author',source:'https://www.manning.com/books/fixture',guide:['سىناق مەزمۇنى','سىناق مەشىقى'],lesson:2,sourceDate:'2026-12-19',access:'ئەسلى مەنبەدىن ئوقۇڭ',edition:'2nd edition',isbn:'978-1234567890'};
const fb={id:'facebook-123456789',title:'Fixture Facebook',author:'Official fixture',guide:['سىناق چۈشەندۈرۈشى','مەشىق'],lesson:3,source:'https://www.facebook.com/official/videos/123456789/',sourceDate:'2026-12-18'};
const yt={id:'Example_01a',title:'Fixture YouTube',author:'Official fixture',guide:['سىناق چۈشەندۈرۈشى','مەشىق'],lesson:3,source:'https://youtu.be/Example_01a',sourceDate:'2026-12-19'};
const expanded={version:1,videos:[fb,yt],translations:[],books:[book]};
const parsed=readPublishedResources(expanded);assert.equal(parsed.videos[0].source,fb.source);assert.equal(parsed.videos[1].source,'https://www.youtube.com/watch?v=Example_01a');assert.deepEqual(parsed.books,[book]);
assert.equal(readPublishedResources({...expanded,videos:[{...fb,source:'https://www.facebook.com/reel/123456789/'}]}).videos[0].source,'https://www.facebook.com/reel/123456789/');
for(const invalid of [
 {...expanded,books:[{...book,source:'https://www.manning.com.evil.net/books/fixture'}]},
 {...expanded,books:[{...book,source:'https://www.manning.com/books/fixture?token=secret'}]},
 {...expanded,books:[{...book,sourceDate:'2026-02-31'}]},
 {...expanded,books:[{...book,access:'not verified'}]},
 {...expanded,books:[book,{...book,id:'book-fixture-2',source:book.source+'/'}]},
 {...expanded,books:[book,{...book,id:'book-fixture-2',source:'https://www.manning.com/books/another',isbn:'9781234567890'}]},
 {...expanded,videos:[{...fb,source:'https://www.facebook.com/watch/?v=123456780'}]},
 {...expanded,videos:[{...fb,source:'https://www.facebook.com/official/videos/123456789/?secret=abc'}]},
 {...expanded,videos:[{...yt,source:'https://youtu.be/BadVideoID1'}]},
 {...expanded,videos:[{...fb,source:'https://evil.net/videos/123456789/'}]},
 {...expanded,videos:[{...fb,source:undefined}]},
])assert.throws(()=>readPublishedResources(invalid));
const manyBooks=Array.from({length:RESOURCE_ARCHIVE_LIMIT},(_,i)=>({...book,id:'book-fixture-'+i,title:'Book '+i,source:'https://www.manning.com/books/fixture-'+i,isbn:undefined}));
assert.equal(readPublishedResources({...expanded,books:manyBooks}).books.length,RESOURCE_ARCHIVE_LIMIT);
assert.throws(()=>readPublishedResources({...expanded,books:[...manyBooks,book]}));
console.log('PASS: backward-compatible manifests, expanded official news sources, 1000-item archival limits, optional lesson/date, secure outbound-only Facebook links, original book guides, duplicate and malformed source checks');
