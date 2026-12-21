import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { articleHosts, readPublishedNews, type Article, type NewsSource } from '../src/aiNews.ts';
import { readPublishedResources, type PublishedBook, type PublishedVideo } from '../src/aiResourcesEditorial.ts';
import { assertNoBatchDuplicates, existingIdentity, readEditorialBatch, videoIdentity } from '../src/adminEditorialBatch.ts';

const builtinVideos=['LPZh9BOjkQs','JP7ITIXGpHk','aircAruvnKk'];
const builtinBooks=[
 {href:'https://www.statlearning.com/',originalTitle:'An Introduction to Statistical Learning',author:'James, Witten, Hastie, Tibshirani & Taylor (Python edition)'},
 {href:'https://d2l.ai/',originalTitle:'Dive into Deep Learning',author:'Aston Zhang et al.'},
 {href:'https://www.deeplearningbook.org/',originalTitle:'Deep Learning',author:'Ian Goodfellow, Yoshua Bengio & Aaron Courville'},
];
/** Preview only. Inputs are the exact owner-approved export, checked-in seed manifests and current live news baseline. No production writes. */
export function previewEditorialBatch(raw:unknown,seedNews:unknown,seedResources:unknown,liveNews:unknown,now=new Date()){
 const batch=readEditorialBatch(raw,now),seed=readPublishedNews(seedNews),live=readPublishedNews(liveNews),r=readPublishedResources(seedResources);
 // Include seed and live records, plus the original learning resources not yet in a manifest.
 const reserved=new Set<string>([
  ...seed.flatMap(a=>existingIdentity({id:a.id,href:a.href})), ...live.flatMap(a=>existingIdentity({id:a.id,href:a.href})),
  ...builtinVideos.flatMap(id=>existingIdentity({videoId:id})),...builtinBooks.flatMap(b=>existingIdentity(b)),
  ...r.videos.flatMap(v=>existingIdentity({id:v.id,...(v.source?{href:v.source}:{videoId:v.id})})),
  ...r.translations.flatMap(v=>existingIdentity({id:v.id,href:v.source})),
  ...r.books.flatMap(b=>existingIdentity({id:b.id,href:b.source,originalTitle:b.title,author:b.author,edition:b.edition,isbn:b.isbn})),
 ]);
 assertNoBatchDuplicates(batch.items,reserved);
 const news:Article[]=[],videos:PublishedVideo[]=[],books:PublishedBook[]=[];
 const stamp=now.toISOString().replace(/\.\d{3}Z$/,'Z');
 for(const item of batch.items){
  try{
   if(item.kind==='news'){
    const host=new URL(item.href).hostname;
    const source=(Object.keys(articleHosts) as NewsSource[]).find(k=>articleHosts[k]===host);
    if(!source)throw Error('Official news source is not yet supported');
    const article:Article={id:item.id,title:item.title,summary:item.summary,why:item.why,source,href:item.href,sourceDate:item.sourceDate,publishedAt:stamp,...(item.lesson===null?{}:{lesson:item.lesson})};
    readPublishedNews({version:1,articles:[article]});news.push(article);
   }else if(item.kind==='video'){
    const key=videoIdentity(item.href);if(!key)throw Error('Video identity not verified');
    const [kind,id]=key.split(':');if(!id||item.lesson===null)throw Error('Missing video data');
    const video:PublishedVideo={id:kind==='youtube'?id:'facebook-'+id,title:item.originalTitle,author:item.author,source:kind==='youtube'?'https://www.youtube.com/watch?v='+id:item.href,sourceDate:item.sourceDate,lesson:item.lesson,guide:[item.title,item.summary,item.why,item.exercise,item.access]};
    readPublishedResources({version:1,videos:[video],translations:[]});videos.push(video);
   }else{
    if(item.lesson===null)throw Error('Missing book lesson');
    const book:PublishedBook={id:item.id,title:item.originalTitle,author:item.author,source:item.href,sourceDate:item.sourceDate,lesson:item.lesson,access:item.access,guide:[item.title,item.summary,item.why,item.exercise],...(item.edition?{edition:item.edition}:{}),...(item.isbn?{isbn:item.isbn}:{})};
    readPublishedResources({version:1,videos:[],translations:[],books:[book]});books.push(book);
   }
  }catch(error){throw Error(item.id+': '+(error instanceof Error?error.message:'Invalid item'));}
 }
 // Validate both the seed and the current public baseline before returning an immutable preview.
 readPublishedNews({version:1,articles:[...news,...live]});
 const nextNews={version:1,articles:readPublishedNews({version:1,articles:[...news,...seed]})};
 const allResources=readPublishedResources({version:1,videos:[...videos,...r.videos],translations:r.translations,books:[...books,...r.books]});
 return {publication:false,batchId:batch.batchId,reviewHash:createHash('sha256').update(JSON.stringify(batch)).digest('hex'),counts:{news:news.length,videos:videos.length,books:books.length},news:nextNews,resources:{version:1,...allResources}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length!==4)throw Error('Usage: npm run editorial:preview -- exact-approved-batch.json current-live-news.json');
  const read=async(path:string|URL)=>JSON.parse(await readFile(path,'utf8')) as unknown;
  console.log(JSON.stringify(previewEditorialBatch(await read(process.argv[2]),await read(new URL('../public/assets/ai-news/published.json',import.meta.url)),await read(new URL('../public/assets/ai-resources/published.json',import.meta.url)),await read(process.argv[3])),null,2));
 }catch(error){console.error('Batch preview failed:',error instanceof Error?error.message:'Unknown error');process.exitCode=1;}
}
