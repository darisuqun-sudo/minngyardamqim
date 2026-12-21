export const EDITORIAL_RESOURCE_MANIFEST='/assets/ai-resources/published.json';
export const RESOURCE_ARCHIVE_LIMIT=1000;
export type PublishedVideo={
 id:string;title:string;author:string;guide:string[];lesson:number;source?:string;sourceDate?:string;
};
export type PublishedTranslation={
 id:string;title:string;work:string;author:string;source:string;license:'CC BY-SA 4.0';
 scope:string;paragraphs:string[];lesson:number;
};
// Book guides contain original study advice; this is not permission to reproduce a book.
export type PublishedBook={
 id:string;title:string;author:string;source:string;guide:string[];lesson:number;sourceDate:string;access:string;edition?:string;isbn?:string;
};
export const EMPTY_EDITORIAL_RESOURCES={videos:[] as PublishedVideo[],translations:[] as PublishedTranslation[],books:[] as PublishedBook[]};
const YT=/^[A-Za-z0-9_-]{11}$/;
const EDITION=/^[a-z0-9][a-z0-9-]{4,79}$/;
const UG=/[\u0600-\u06ff]/;
const D2L='d2l.ai';
const BOOK_HOSTS=new Set(['d2l.ai','deeplearningbook.org','www.deeplearningbook.org','statlearning.com','www.statlearning.com','mitpress.mit.edu','www.cambridge.org','www.manning.com','www.oreilly.com','link.springer.com','www.springer.com','press.princeton.edu','www.packtpub.com','www.routledge.com','www.wiley.com','arxiv.org','huyenchip.com']);
function keys(value:unknown,k:string[],optional:string[]=[]):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(x=>!k.includes(x)&&!optional.includes(x))||
    !k.every(x=>Object.prototype.hasOwnProperty.call(value,x)))throw Error('Unexpected resource fields');
 return value as Record<string,unknown>;
}
function text(value:unknown,max:number,uyghur=false):string{
 if(typeof value!=='string'||!value.trim()||value!==value.trim()||value.length>max||
    /[<>\u0000-\u001f\u007f]/.test(value)||(uyghur&&!UG.test(value)))throw Error('Invalid resource text');
 return value;
}
function lines(v:unknown,max:number):string[]{
 if(!Array.isArray(v)||v.length<2||v.length>max)throw Error('Invalid paragraphs');
 return v.map(s=>text(s,1100,true));
}
function lesson(v:unknown):number{
 if(typeof v!=='number'||!Number.isInteger(v)||v<1||v>32)throw Error('Invalid lesson');
 return v;
}
function day(v:unknown):string{
 const raw=text(v,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(raw))throw Error('Invalid resource date');
 const t=Date.parse(raw);if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==raw)throw Error('Invalid resource date');
 return raw;
}
function httpsSource(v:unknown):URL{
 const raw=text(v,600),u=new URL(raw);
 if(u.protocol!=='https:'||u.port||u.username||u.password||/[\s\\]/.test(raw))throw Error('Invalid resource source');
 return u;
}
function relatedSource(v:unknown):string{
 const u=httpsSource(v);
 if(u.hostname!==D2L||u.search||
    !/^\/chapter_[a-z0-9_-]+\/[a-z0-9_-]+\.html$/.test(u.pathname)||
    (u.hash&&!/^#[a-z0-9-]+$/.test(u.hash)))throw Error('Unverified translation source');
 return u.href;
}
function videoSource(v:unknown,id:string):string{
 const u=httpsSource(v);if(u.hash)throw Error('Unexpected video fragment');
 if(YT.test(id)){
  const p=u.hostname==='youtu.be'&&u.pathname==='/'+id&&!u.search;
  const q=['youtube.com','www.youtube.com'].includes(u.hostname)&&u.pathname==='/watch'&&u.searchParams.get('v')===id&&Array.from(u.searchParams.keys()).length===1;
  if(!p&&!q)throw Error('Video ID does not match link');
  return 'https://www.youtube.com/watch?v='+id;
 }
 const fb=/^facebook-(\d{5,30})$/.exec(id);if(!fb||!['facebook.com','www.facebook.com'].includes(u.hostname))throw Error('Unverified external video');
 const watch=/^\/watch\/?$/.test(u.pathname)&&u.searchParams.get('v')===fb[1]&&Array.from(u.searchParams.keys()).length===1;
 const page=new RegExp('^/(?:[a-zA-Z0-9._-]+/)?videos/'+fb[1]+'/?$').test(u.pathname)&&!u.search;
 const reel=u.pathname.replace(/\/+$/,'')==='/reel/'+fb[1]&&!u.search;
 if(!watch&&!page&&!reel)throw Error('External video ID does not match link');
 return u.href;
}
function bookSource(v:unknown):string{
 const u=httpsSource(v);if(!BOOK_HOSTS.has(u.hostname)||u.search||u.hash)throw Error('Unverified book source');
 return u.href;
}
export function readPublishedResources(value:unknown):typeof EMPTY_EDITORIAL_RESOURCES{
 const m=keys(value,['version','videos','translations'],['books']);
 if(m.version!==1||!Array.isArray(m.videos)||!Array.isArray(m.translations)||(m.books!==undefined&&!Array.isArray(m.books)))throw Error('Bad editorial edition');
 const booksRaw=(m.books??[]) as unknown[];
 if(m.videos.length>RESOURCE_ARCHIVE_LIMIT||m.translations.length>RESOURCE_ARCHIVE_LIMIT||booksRaw.length>RESOURCE_ARCHIVE_LIMIT)throw Error('Resource archive capacity exceeded');
 const unique=new Set<string>(),bookSources=new Set<string>(),bookIdentities=new Set<string>(),bookIsbns=new Set<string>();
 const pick=(id:string)=>{if(unique.has(id))throw Error('Duplicate learning resource');unique.add(id);return id};
 const videos:PublishedVideo[]=m.videos.map(v=>{
   const a=keys(v,['id','title','author','guide','lesson'],['source','sourceDate']),id=text(a.id,80);
   if(!YT.test(id)&&(a.source===undefined||!/^facebook-\d{5,30}$/.test(id)))throw Error('Invalid video ID');
   return {id:pick(id),title:text(a.title,160),author:text(a.author,100),guide:lines(a.guide,8),lesson:lesson(a.lesson),...(a.source===undefined?{}:{source:videoSource(a.source,id)}),...(a.sourceDate===undefined?{}:{sourceDate:day(a.sourceDate)})};
 });
 const translations=m.translations.map(v=>{
   const a=keys(v,['id','title','work','author','source','license','scope','paragraphs','lesson']),id=text(a.id,80);
   if(!EDITION.test(id)||a.license!=='CC BY-SA 4.0')throw Error('Invalid translation ID or license');
   return {id:pick(id),title:text(a.title,150,true),work:text(a.work,120),author:text(a.author,230),source:relatedSource(a.source),license:a.license,scope:text(a.scope,240,true),paragraphs:lines(a.paragraphs,40),lesson:lesson(a.lesson)} as PublishedTranslation;
 });
 const books:PublishedBook[]=booksRaw.map(v=>{
  const a=keys(v,['id','title','author','source','guide','lesson','sourceDate','access'],['edition','isbn']),id=text(a.id,80);
  if(!EDITION.test(id))throw Error('Invalid book ID');
  const title=text(a.title,180),author=text(a.author,230),source=bookSource(a.source),edition=a.edition===undefined?undefined:text(a.edition,100),isbn=a.isbn===undefined?undefined:text(a.isbn,24);
  const normalizedIsbn=isbn?.replace(/-/g,'').toUpperCase();
  if(normalizedIsbn&&!/^(?:\d{9}[\dX]|\d{13})$/.test(normalizedIsbn))throw Error('Invalid book ISBN');
  const key=source.replace(/\/+$/,''),identity=[title,author,edition??''].map(x=>x.trim().toLowerCase().replace(/\s+/g,' ')).join('|');
  if(bookSources.has(key)||bookIdentities.has(identity)||(normalizedIsbn&&bookIsbns.has(normalizedIsbn)))throw Error('Duplicate book');
  bookSources.add(key);bookIdentities.add(identity);if(normalizedIsbn)bookIsbns.add(normalizedIsbn);
  return {id:pick(id),title,author,source,guide:lines(a.guide,8),lesson:lesson(a.lesson),sourceDate:day(a.sourceDate),access:text(a.access,240,true),...(edition===undefined?{}:{edition}),...(isbn===undefined?{}:{isbn})};
 });
 return {videos,translations,books};
}
