import { type Article, type NewsDraft } from './aiNews';
import { safeResourceDraftSource, type AdminResourceDraft } from './adminResourceDraft';

export type ReviewStatus = 'pass'|'issue'|'unknown';
export type SourceReachability = 'reachable'|'missing'|'unknown'|'manual';
export type ReviewRow = {
  key:string; kind:'news'|'book'|'video'; title:string; source:string;
  sourceValid:boolean; duplicate?:ReviewStatus; lesson?:ReviewStatus; lessonNumber?:number;
  rights?:'missing'|'noted'|'unverified';
};

const videoId = /^[A-Za-z0-9_-]{11}$/;
export function canonicalVideoId(raw:string):string|undefined {
  const source=safeResourceDraftSource(raw);
  if (!source) return;
  const u=new URL(source);
  const id=u.hostname==='youtu.be' ? u.pathname.slice(1) :
    ['youtube.com','www.youtube.com'].includes(u.hostname) && u.pathname==='/watch' ? u.searchParams.get('v') : null;
  return id && videoId.test(id) ? id : undefined;
}

// An exact-domain, path-restricted public target. Unrecognized sources always require a manual check.
export function sourceCheckTarget(raw:string): {href:string;method:'HEAD'|'GET'}|undefined {
  const source=safeResourceDraftSource(raw);
  if(!source)return;
  const u=new URL(source);
  const id=canonicalVideoId(source);
  if(id)return {href:'https://www.youtube.com/oembed?url='+encodeURIComponent('https://www.youtube.com/watch?v='+id)+'&format=json',method:'GET'};
  if(u.search || /%|\\/.test(u.pathname))return;
  const allowed =
    (u.hostname==='openai.com' && /^\/index\/[A-Za-z0-9_-]+\/?$/.test(u.pathname)) ||
    (u.hostname==='blog.google' && /^\/innovation-and-ai\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\/?$/.test(u.pathname)) ||
    (u.hostname==='huggingface.co' && /^\/blog\/(?:[A-Za-z0-9_-]+\/)?[A-Za-z0-9_-]+\/?$/.test(u.pathname)) ||
    (u.hostname==='research.google' && /^\/blog\/[A-Za-z0-9_-]+\/?$/.test(u.pathname)) ||
    (u.hostname==='deepmind.google' && /^\/blog\/[A-Za-z0-9_-]+\/?$/.test(u.pathname)) ||
    (u.hostname==='www.anthropic.com' && /^\/news\/[A-Za-z0-9_-]+\/?$/.test(u.pathname)) ||
    (u.hostname==='www.microsoft.com' && /^\/en-us\/research\/blog\/[A-Za-z0-9_-]+\/?$/.test(u.pathname)) ||
    (u.hostname==='ai.meta.com' && /^\/blog\/[A-Za-z0-9_-]+\/?$/.test(u.pathname)) ||
    (u.hostname==='developer.nvidia.com' && /^\/blog\/[A-Za-z0-9_-]+\/?$/.test(u.pathname)) ||
    (u.hostname==='news.stanford.edu' && /^\/stories\/20[0-9]{2}\/[0-9]{2}\/[A-Za-z0-9_-]+\/?$/.test(u.pathname)) ||
    (u.hostname==='news.mit.edu' && /^\/20[0-9]{2}\/[A-Za-z0-9_-]+\/?$/.test(u.pathname)) ||
    (u.hostname==='d2l.ai' && /^\/chapter_[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.html$/.test(u.pathname));
  if (!allowed)return;
  u.hash='';
  return {href:u.href,method:'HEAD'};
}

function newsKey(raw:string):string|undefined {
  const source=safeResourceDraftSource(raw);
  if(!source)return;
  const u=new URL(source);
  return u.origin+u.pathname.replace(/\/+$/,'');
}
function duplicate(a:NewsDraft,b:NewsDraft) {
  const key=newsKey(a.href);
  return a.id===b.id || (key!==undefined && key===newsKey(b.href));
}

export function reviewRows(news:readonly NewsDraft[], resources:readonly AdminResourceDraft[], archive:readonly Article[]|undefined, publishedVideoIds:readonly string[]|undefined):ReviewRow[] {
  return [
    ...news.map((draft,i):ReviewRow=>({
      key:'news:'+i+':'+draft.id,kind:'news',title:draft.title,source:draft.href,sourceValid:Boolean(safeResourceDraftSource(draft.href)),
      duplicate: news.some((other,j)=>i!==j&&duplicate(draft,other)) || archive?.some(other=>duplicate(draft,other)) ? 'issue' : archive ? 'pass' : 'unknown',
    })),
    ...resources.map((draft,i):ReviewRow=>{
      const id=canonicalVideoId(draft.source);
      const sameVideo=draft.kind==='video' && id!==undefined;
      const duplicateVideo=sameVideo && (publishedVideoIds?.includes(id) || resources.some((other,j)=>i!==j&&other.kind==='video'&&canonicalVideoId(other.source)===id));
      const note=draft.license.trim();
      const unverified=/تەكشۈرۈلمى|نامەلۇم|unknown|unverified|pending|not checked|belirsiz/i.test(note);
      return {key:draft.kind+':'+draft.id,kind:draft.kind,title:draft.title,source:draft.source,
        sourceValid:Boolean(safeResourceDraftSource(draft.source)),
        lesson:Number.isInteger(draft.lesson)&&draft.lesson>=1&&draft.lesson<=32?'pass':'issue',lessonNumber:draft.lesson,
        ...(draft.kind==='book'?{rights:!note?'missing':unverified?'unverified':'noted'} as const:
          {duplicate:duplicateVideo?'issue':sameVideo&&publishedVideoIds?'pass':'unknown'} as const)};
    }),
  ];
}
