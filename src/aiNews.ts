export const AI_NEWS_MANIFEST = '/assets/ai-news/published.json';
export const articleHosts = {
  google: 'blog.google',
  openai: 'openai.com',
  huggingface: 'huggingface.co',
  'google-research': 'research.google',
  deepmind: 'deepmind.google',
  anthropic: 'www.anthropic.com',
  microsoft: 'www.microsoft.com',
  meta: 'ai.meta.com',
  nvidia: 'developer.nvidia.com',
  stanford: 'news.stanford.edu',
  mit: 'news.mit.edu',
} as const;

// Bounded but large enough for a full year of four-day editorial batches.
// Never silently evict public items when this limit is reached.
export const NEWS_ARCHIVE_LIMIT = 1000;
export const newsSourceNames = { google:'Google AI', openai:'OpenAI News', huggingface:'Hugging Face Blog', 'google-research':'Google Research', deepmind:'Google DeepMind', anthropic:'Anthropic', microsoft:'Microsoft Research', meta:'Meta AI', nvidia:'NVIDIA Developer', stanford:'Stanford', mit:'MIT' } as const;

export type NewsSource = keyof typeof articleHosts;
export type Article = {
  id: string; title: string; summary: string; why: string;
  source: NewsSource; href: string; sourceDate: string; publishedAt: string; lesson?: number;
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
  if(!isObj(value)||!exactKeys.every(key=>Object.prototype.hasOwnProperty.call(value,key))||Object.keys(value).some(key=>!exactKeys.includes(key)&&key!=='lesson'))throw Error('Unexpected fields');
  const {id,title,summary,why,source,href,sourceDate,publishedAt,lesson}=value;
  if(!plain(id,70)||!/^news-[a-z0-9-]+$/.test(id)||!plain(title,170)||!plain(summary,1100)||!plain(why,550)
    ||!isDate(sourceDate,isoDay)||!isDate(publishedAt,isoTime)||sourceDate>publishedAt.slice(0,10)
    ||(lesson!==undefined&&(typeof lesson!=='number'||!Number.isInteger(lesson)||lesson<1||lesson>32))
    ||typeof source!=='string'||!Object.prototype.hasOwnProperty.call(articleHosts,source)||!plain(href,600))throw Error('Invalid article');
  const key=source as NewsSource, uri=new URL(href);
  const paths:Partial<Record<NewsSource,RegExp>>={
    huggingface:/^\/blog\/.+/, 'google-research':/^\/blog\/.+/, deepmind:/^\/blog\/.+/, anthropic:/^\/news\/.+/,
    microsoft:/^\/en-us\/research\/blog\/.+/, meta:/^\/blog\/.+/, nvidia:/^\/blog\/.+/, stanford:/^\/stories\/.+/, mit:/^\/20\d{2}\/.+/,
  };
  const checkPath=paths[key];
  if(uri.protocol!=='https:'||uri.hostname!==articleHosts[key]||uri.username||uri.password||uri.port||uri.hash||uri.search
    ||uri.pathname==='/'||(checkPath&&!checkPath.test(uri.pathname)))throw Error('Invalid source');
  return {id,title,summary,why,source:key,href:uri.href,sourceDate,publishedAt,...(lesson===undefined?{}:{lesson:lesson as number})};
}
export function readPublishedNews(value: unknown): Article[] {
  if(!isObj(value)||Object.keys(value).length!==2||value.version!==1||!Array.isArray(value.articles)||value.articles.length>NEWS_ARCHIVE_LIMIT)throw Error('Invalid edition');
  const articles=value.articles.map(readArticle);
  if(new Set(articles.map(x=>x.id)).size!==articles.length||new Set(articles.map(x=>x.href.replace(/\/+$/,''))).size!==articles.length)throw Error('Duplicate edition');
  return articles.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));
}

export type NewsDraft = Omit<Article, 'publishedAt'>;

export function readNewsDraft(value: unknown, archive: unknown, now = new Date()): NewsDraft {
  const keys = exactKeys.filter(key => key !== 'publishedAt');
  if (!isObj(value) || !keys.every(key => Object.prototype.hasOwnProperty.call(value, key)) || Object.keys(value).some(key => !keys.includes(key) && key !== 'lesson')) {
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
