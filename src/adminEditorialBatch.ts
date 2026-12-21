import { safeResourceDraftSource } from './adminResourceDraft';

export const batchKinds = ['news','book','video'] as const;
export const batchDifficulties = ['beginner','intermediate','advanced','general'] as const;
export type BatchKind = typeof batchKinds[number];
export type BatchItem = { id:string; kind:BatchKind; title:string; originalTitle:string; author:string; sourceDate:string; href:string; summary:string; why:string; lesson:number|null; difficulty:typeof batchDifficulties[number]; access:string; exercise:string; edition:string; isbn:string };
export type EditorialBatch = { version:1; batchId:string; items:BatchItem[] };
export type SavedBatch = { batch:EditorialBatch; approvedIds:string[] };
export type BatchState = {revision:number; batches:SavedBatch[]; enabled:boolean};
export const BATCH_LIMIT = 16;
export const BATCH_BYTES = 180*1024;
export const BATCH_STORE_BYTES = 1024*1024;
const itemFields=['id','kind','title','originalTitle','author','sourceDate','href','summary','why','lesson','difficulty','access','exercise','edition','isbn'];
const controls=/[<>\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/;
const ug=/[\u0600-\u06ff]/;
export const batchStorageBytes=(value:unknown)=>new TextEncoder().encode(JSON.stringify(value)).length;
const bytes=batchStorageBytes;
function strict(value:unknown,keys:string[]):Record<string,unknown>{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==keys.length||!keys.every(k=>Object.prototype.hasOwnProperty.call(value,k)))throw Error('Unexpected batch fields');
  return value as Record<string,unknown>;
}
const plain=(v:unknown,max:number,optional=false,uyghur=false):string=>{
  if(typeof v!=='string'||v!==v.trim()||v.length>max||controls.test(v)||(!optional&&!v)||(uyghur&&!ug.test(v)))throw Error('Invalid batch text');
  return v;
};
function date(v:unknown,now:Date):string{
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v||v>now.toISOString().slice(0,10))throw Error('Invalid source date');
  return v;
}
const canonicalHost=(s:string)=>s.toLowerCase().replace(/^www\./,'');
export function videoIdentity(href:string):string|undefined{
  const u=new URL(href), host=canonicalHost(u.hostname), path=u.pathname;
  const youtube=host==='youtu.be'?path.split('/')[1]:['youtube.com','m.youtube.com','youtube-nocookie.com'].includes(host)?(path==='/watch'?u.searchParams.get('v')??undefined:path.match(/^\/(?:shorts|live|embed)\/([^/]+)\/?$/)?.[1]):undefined;
  if(youtube&&/^[A-Za-z0-9_-]{11}$/.test(youtube))return 'youtube:'+youtube;
  if(['facebook.com','m.facebook.com','fb.watch'].includes(host)){
    const facebook=path.match(/\/(?:videos|reel)\/(\d+)\/?$/)?.[1]??(path.replace(/\/$/,'')==='/watch'?u.searchParams.get('v')??undefined:undefined);
    if(facebook&&/^\d{5,30}$/.test(facebook))return 'facebook:'+facebook;
    // Only stable source video IDs are accepted: share links and shortened redirectors are not proof.
  }
}
export function urlIdentity(href:string):string{
  const u=new URL(href);return `https://${canonicalHost(u.hostname)}${u.pathname.replace(/\/+$/,'')||'/'}`;
}
const textKey=(s:string)=>s.normalize('NFKC').toLocaleLowerCase('en-US').replace(/[\p{P}\p{Z}]/gu,'');
function bookKey(item:{originalTitle:string;author:string;edition?:string}):string {return 'book:'+textKey(item.originalTitle)+':'+textKey(item.author)+':'+textKey(item.edition??'');}
function isbnRaw(s:string){return s.replace(/[\s-]/g,'').toUpperCase();}
function isbnKey(s:string){const n=isbnRaw(s);if(!/^\d{9}[\dX]$/.test(n))return n;const base='978'+n.slice(0,9);return base+((10-[...base].reduce((a,c,i)=>a+Number(c)*(i%2?3:1),0)%10)%10);}
function validIsbn(s:string){const n=isbnRaw(s); if(/^\d{13}$/.test(n))return [...n].reduce((a,c,i)=>a+Number(c)*(i%2?3:1),0)%10===0;
  if(/^\d{9}[\dX]$/.test(n))return [...n].reduce((a,c,i)=>a+(c==='X'?10:Number(c))*(10-i),0)%11===0;return false;}
export function batchIdentity(item:BatchItem):string[]{
  const video=item.kind==='video'?videoIdentity(item.href):undefined;
  const base=['id:'+item.id,video??'url:'+urlIdentity(item.href)];
  if(item.kind==='book') {base.push(bookKey(item));if(item.isbn)base.push('isbn:'+isbnKey(item.isbn));}
  return base;
}
export function existingIdentity(item:{id?:string;href?:string;videoId?:string;originalTitle?:string;author?:string;edition?:string;isbn?:string}):string[]{
  const ids:string[]=[];if(item.id)ids.push('id:'+item.id);
  if(item.href)ids.push(videoIdentity(item.href)??'url:'+urlIdentity(item.href));
  if(item.videoId)ids.push('youtube:'+item.videoId);
  if(item.originalTitle&&item.author)ids.push(bookKey({originalTitle:item.originalTitle,author:item.author,edition:item.edition}));
  if(item.isbn)ids.push('isbn:'+isbnKey(item.isbn));return ids;
}
export function assertNoBatchDuplicates(items:BatchItem[],reserved:Iterable<string>=[]){
  const used=new Set(reserved);for(const item of items)for(const key of batchIdentity(item)){if(used.has(key))throw Error('Duplicate batch resource');used.add(key);}
}
export function readBatchItem(value:unknown,now=new Date()):BatchItem{
  const row=strict(value,itemFields),kind=row.kind as BatchKind,difficulty=row.difficulty as BatchItem['difficulty'];
  if(!batchKinds.includes(kind)||!batchDifficulties.includes(difficulty))throw Error('Invalid batch category');
  const id=plain(row.id,100);if(!new RegExp('^'+kind+'-\\d{8}-[a-z0-9]+(?:-[a-z0-9]+)*$').test(id))throw Error('Invalid stable ID');
  const href=plain(row.href,600);if(!safeResourceDraftSource(href)||(kind==='news'&&new URL(href).pathname==='/')||/%(?:0[0-9a-f]|1[0-9a-f]|7f)/i.test(href))throw Error('Invalid source URL');
  if(kind==='video'&&!videoIdentity(href))throw Error('Video must use a stable original watch URL');
  const lesson=row.lesson;if(lesson!==null&&(!Number.isInteger(lesson)||Number(lesson)<1||Number(lesson)>32))throw Error('Invalid lesson');
  if(kind!=='news'&&lesson===null)throw Error('Video/book lesson required');
  const edition=plain(row.edition,80,true),isbn=plain(row.isbn,24,true),exercise=plain(row.exercise,800,kind==='news');
  if(kind!=='book'&&(edition||isbn)||isbn&&!validIsbn(isbn))throw Error('Invalid book metadata');
  return {id,kind,title:plain(row.title,170,false,true),originalTitle:plain(row.originalTitle,230),author:plain(row.author,230),sourceDate:date(row.sourceDate,now),href,
    summary:plain(row.summary,1100,false,true),why:plain(row.why,550,false,true),lesson:lesson as number|null,difficulty,access:plain(row.access,240),exercise,edition,isbn};
}
export function readEditorialBatch(raw:unknown,now=new Date()):EditorialBatch{
  const row=strict(raw,['version','batchId','items']);const batchId=plain(row.batchId,90);
  if(row.version!==1||!/^batch-\d{8}-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(batchId)||!Array.isArray(row.items)||row.items.length<1||row.items.length>30||bytes(raw)>BATCH_BYTES)throw Error('Invalid batch');
  const items=row.items.map(x=>readBatchItem(x,now));if(batchKinds.some(kind=>items.filter(x=>x.kind===kind).length>10))throw Error('Category exceeds ten');
  assertNoBatchDuplicates(items);return {version:1,batchId,items};
}
export function readSavedBatches(raw:unknown,now=new Date()):SavedBatch[]{
  if(raw===undefined)return [];
  if(!Array.isArray(raw)||raw.length>BATCH_LIMIT||bytes(raw)>BATCH_STORE_BYTES)throw Error('Invalid saved batches');
  const saved=raw.map(v=>{const r=strict(v,['batch','approvedIds']),batch=readEditorialBatch(r.batch,now),approvedIds=r.approvedIds;
    if(!Array.isArray(approvedIds)||new Set(approvedIds).size!==approvedIds.length||approvedIds.some(id=>!batch.items.some(x=>x.id===id)))throw Error('Invalid approval');
    return {batch,approvedIds:approvedIds as string[]};});
  if(new Set(saved.map(x=>x.batch.batchId)).size!==saved.length)throw Error('Duplicate batches');assertNoBatchDuplicates(saved.flatMap(x=>x.batch.items));return saved;
}
