import { AI_NEWS_MANIFEST, newsSourceNames, readPublishedNews } from '../aiNews';
import { EDITORIAL_RESOURCE_MANIFEST, EMPTY_EDITORIAL_RESOURCES, readPublishedResources } from '../aiResourcesEditorial';
import { resourceArchiveHash, type ResourceCategory } from '../workspaceRoutes';
import { videos, books } from './publicResourceCatalog';
import { lessonDiscovery } from './lessonDiscovery';
import { courseLink, courseTopics } from '../ustazProgress';
export type DiscoveryEntry = {id:string; kind:'lesson'|ResourceCategory;title:string;subtitle:string;fields:string[];href:string;number?:number};
const aliases = [
 'artificial intelligence AI machine learning','large language models LLM prompt','verification human approval','Python news filtering','JSON API HTTP',
 'machine learning model evaluation accuracy','RAG retrieval augmented generation','agent human approval workflow','Python variables print',
 'Python JSON Unicode','Python functions filtering','deduplication duplicate news','Git version control','API response validation HTTP',
 'input validation testing','news draft capstone','data preparation train test split','evaluation metrics errors','document chunking',
 'retrieval evidence search','source conflicts citations','agent state limits','assistant evaluation safety','document assistant capstone RAG',
 'service contract health endpoint','latency cost errors monitoring','canary rollout rollback','release decision','research question hypothesis',
 'keyword vector search embeddings','independent evaluation reproducibility','Uyghur retrieval research experiment',
];
export const lessonEntries:DiscoveryEntry[]=lessonDiscovery.map((lesson,i)=>({
 id:'lesson-'+(i+1),kind:'lesson',title:lesson.title,subtitle:lesson.goal,fields:[courseTopics[i],aliases[i]],href:courseLink(i,'browse'),number:i+1
}));
const entry=(kind:ResourceCategory,id:string,title:string,subtitle:string,fields:string[]):DiscoveryEntry=>({
 id:kind+':'+id,kind,title,subtitle,fields,href:resourceArchiveHash(kind,id)
});
export const baseResourceEntries=():DiscoveryEntry[]=>[
 ...videos.map(v=>entry('videos',v.id,v.title,v.author,v.guide)),
 ...books.map(b=>entry('books',b.href,b.title,b.author,b.guide)),
];
async function readManifest<T>(path:string,parse:(raw:unknown)=>T,signal:AbortSignal) {
 const response=await fetch(path,{cache:'no-store',credentials:'omit',signal});
 if(!response.ok||!(response.headers.get('content-type')||'').includes('json'))throw Error('Manifest unavailable');
 return parse(await response.json());
}
// No search query or personal record is passed to either public manifest request.
export async function loadPublicDiscovery(signal:AbortSignal) {
 const [news,editorial]=await Promise.allSettled([
  readManifest(AI_NEWS_MANIFEST,readPublishedNews,signal),
  readManifest(EDITORIAL_RESOURCE_MANIFEST,readPublishedResources,signal),
 ]);
 const records=editorial.status==='fulfilled'?editorial.value:EMPTY_EDITORIAL_RESOURCES;
 const entries=[
  ...(news.status==='fulfilled'?news.value.map(a=>entry('news',a.id,a.title,newsSourceNames[a.source],[a.summary,a.why,a.sourceDate])):[]),
  ...records.videos.filter(v=>!videos.some(base=>base.id===v.id)).map(v=>entry('videos',v.id,v.title,v.author,v.guide)),
  ...records.books.map(b=>entry('books',b.id,b.title,b.author,[...b.guide,b.isbn??'',b.edition??''])),
  ...records.translations.map(b=>entry('books',b.id,b.title,b.author,[b.work,b.scope,...b.paragraphs])),
  ...baseResourceEntries(),
 ];
 return {entries,partial:news.status==='rejected'||editorial.status==='rejected'};
}
