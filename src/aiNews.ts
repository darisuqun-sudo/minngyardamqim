export const AI_NEWS_MANIFEST = '/assets/ai-news/published.json';
export const articleHosts = {
  google: 'blog.google',
  openai: 'openai.com',
  huggingface: 'huggingface.co',
} as const;

export type NewsSource = keyof typeof articleHosts;
export type Article = {
  id: string; title: string; summary: string; why: string;
  source: NewsSource; href: string; sourceDate: string; publishedAt: string;
};
const exactKeys = ['id','title','summary','why','source','href','sourceDate','publishedAt'];
const isoDay = /^\d{4}-\d{2}-\d{2}$/;
const isoTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const plain = (x: unknown,limit: number): x is string => typeof x === 'string' && x.length<=limit && Boolean(x.trim()) && !/[<>]/.test(x);
const isObj = (x: unknown): x is Record<string,unknown> => Boolean(x && typeof x==='object' && !Array.isArray(x));
function isDate(x: unknown, pattern: RegExp): x is string {
  if(typeof x!=='string'||!pattern.test(x))return false;
  const t=Date.parse(x);
  return Number.isFinite(t)&&new Date(t).toISOString().slice(0,pattern===isoDay?10:19)===x.slice(0,pattern===isoDay?10:19);
}
function readArticle(value: unknown): Article {
  if(!isObj(value)||Object.keys(value).length!==exactKeys.length||!exactKeys.every(key=>Object.prototype.hasOwnProperty.call(value,key)))throw Error('Unexpected fields');
  const {id,title,summary,why,source,href,sourceDate,publishedAt}=value;
  if(!plain(id,70)||!/^news-[a-z0-9-]+$/.test(id)||!plain(title,170)||!plain(summary,1100)||!plain(why,550)
    ||!isDate(sourceDate,isoDay)||!isDate(publishedAt,isoTime)||sourceDate>publishedAt.slice(0,10)
    ||typeof source!=='string'||!Object.prototype.hasOwnProperty.call(articleHosts,source)||!plain(href,600))throw Error('Invalid article');
  const key=source as NewsSource, uri=new URL(href);
  if(uri.protocol!=='https:'||uri.hostname!==articleHosts[key]||uri.username||uri.password||uri.port||uri.hash||uri.search
    ||uri.pathname==='/'||(key==='huggingface'&&!uri.pathname.startsWith('/blog/')))throw Error('Invalid source');
  return {id,title,summary,why,source:key,href:uri.href,sourceDate,publishedAt};
}
export function readPublishedNews(value: unknown): Article[] {
  if(!isObj(value)||Object.keys(value).length!==2||value.version!==1||!Array.isArray(value.articles)||value.articles.length>31)throw Error('Invalid edition');
  const articles=value.articles.map(readArticle);
  if(new Set(articles.map(x=>x.id)).size!==articles.length||new Set(articles.map(x=>x.href.replace(/\/$/,''))).size!==articles.length)throw Error('Duplicate edition');
  return articles.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));
}

export type NewsDraft = Omit<Article, 'publishedAt'>;

export function readNewsDraft(value: unknown, archive: unknown, now = new Date()): NewsDraft {
  const keys = exactKeys.filter(key => key !== 'publishedAt');
  if (!isObj(value) || Object.keys(value).length !== keys.length || !keys.every(key => Object.prototype.hasOwnProperty.call(value, key))) {
    throw Error('Unexpected draft fields');
  }
  const stamp = now.toISOString().replace(/\.\d{3}Z$/, 'Z');
  const { publishedAt: _stamp, ...draft } = readArticle({ ...value, publishedAt: stamp });
  const normalize = (href: string) => href.replace(/\/+$/, '');
  if (readPublishedNews(archive).some(item => item.id === draft.id || normalize(item.href) === normalize(draft.href))) {
    throw Error('Draft matches a published article');
  }
  return draft;
}
