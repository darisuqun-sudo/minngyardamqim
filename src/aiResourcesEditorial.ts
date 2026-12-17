export const EDITORIAL_RESOURCE_MANIFEST='/assets/ai-resources/published.json';
export type PublishedVideo={
 id:string;title:string;author:string;guide:string[];lesson:number;
};
export type PublishedTranslation={
 id:string;title:string;work:string;author:string;source:string;license:'CC BY-SA 4.0';
 scope:string;paragraphs:string[];lesson:number;
};
export const EMPTY_EDITORIAL_RESOURCES={videos:[] as PublishedVideo[],translations:[] as PublishedTranslation[]};
const YT=/^[A-Za-z0-9_-]{11}$/;
const EDITION=/^[a-z0-9][a-z0-9-]{4,79}$/;
const UG=/[\u0600-\u06ff]/;
const D2L='d2l.ai';
function keys(value:unknown,k:string[]):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==k.length||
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
function relatedSource(v:unknown):string{
 const raw=text(v,230),u=new URL(raw);
 if(u.protocol!=='https:'||u.hostname!==D2L||u.port||u.username||u.password||u.search||
    !/^\/chapter_[a-z0-9_-]+\/[a-z0-9_-]+\.html$/.test(u.pathname)||
    (u.hash&&!/^#[a-z0-9-]+$/.test(u.hash)))throw Error('Unverified translation source');
 return u.href;
}
export function readPublishedResources(value:unknown):{videos:PublishedVideo[];translations:PublishedTranslation[]}{
 const m=keys(value,['version','videos','translations']);
 if(m.version!==1||!Array.isArray(m.videos)||!Array.isArray(m.translations)||m.videos.length>40||m.translations.length>40)throw Error('Bad editorial edition');
 const unique=new Set<string>();
 const pick=(id:string)=>{if(unique.has(id))throw Error('Duplicate learning resource');unique.add(id);return id};
 const videos=m.videos.map(v=>{
   const a=keys(v,['id','title','author','guide','lesson']),id=text(a.id,11);
   if(!YT.test(id))throw Error('Invalid video ID');
   return {id:pick(id),title:text(a.title,160),author:text(a.author,100),guide:lines(a.guide,8),lesson:lesson(a.lesson)};
 });
 const translations=m.translations.map(v=>{
   const a=keys(v,['id','title','work','author','source','license','scope','paragraphs','lesson']),id=text(a.id,80);
   if(!EDITION.test(id)||a.license!=='CC BY-SA 4.0')throw Error('Invalid translation ID or license');
   return {id:pick(id),title:text(a.title,150,true),work:text(a.work,120),author:text(a.author,230),source:relatedSource(a.source),license:a.license,scope:text(a.scope,240,true),paragraphs:lines(a.paragraphs,40),lesson:lesson(a.lesson)} as PublishedTranslation;
 });
 return {videos,translations};
}
