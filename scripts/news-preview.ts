import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { NEWS_ARCHIVE_LIMIT, readPublishedNews, type Article } from '../src/aiNews.ts';

type Draft = Omit<Article, 'publishedAt'>;
const draftKeys = ['id', 'title', 'summary', 'why', 'source', 'href', 'sourceDate'] as const;

export function checkNewsArchive(value: unknown, now = new Date()): Article[] {
  const articles = readPublishedNews(value);
  for (const article of articles) {
    if (Date.parse(article.publishedAt) > now.getTime()) throw new Error('Public archive contains a future publication');
  }
  return articles;
}

export function previewNewsDraft(value: unknown, archive: unknown, now = new Date()) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)
    || !draftKeys.every(key => Object.hasOwn(value, key)) || Object.keys(value).some(key => !(draftKeys as readonly string[]).includes(key) && key !== 'lesson')) {
    throw new Error('Review draft fields must be exact, with no publication timestamp or extra metadata');
  }
  const published = checkNewsArchive(archive, now);
  const stamp = now.toISOString().replace(/\.\d{3}Z$/, 'Z');
  const [valid] = readPublishedNews({ version: 1, articles: [{ ...(value as Draft), publishedAt: stamp }] });
  const { publishedAt: _previewTime, ...draft } = valid;
  const key = (href: string) => new URL(href).href.replace(/\/+$/, '');
  if (published.some(article => article.id === draft.id || key(article.href) === key(draft.href))) {
    throw new Error('Draft already published: matching identifier or source URL');
  }
  if (published.length >= NEWS_ARCHIVE_LIMIT) throw new Error('Archive is full; prepare retention separately before publishing');
  const reviewHash = createHash('sha256').update(JSON.stringify(draft)).digest('hex');
  return { publication: false, reviewHash, archiveCount: published.length, draft };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 3) throw new Error('Usage: npm run news:preview -- path/to/draft.json');
    const draft = JSON.parse(await readFile(process.argv[2], 'utf8')) as unknown;
    const archive = JSON.parse(await readFile(new URL('../public/assets/ai-news/published.json', import.meta.url), 'utf8')) as unknown;
    console.log(JSON.stringify(previewNewsDraft(draft, archive), null, 2));
  } catch (error) {
    console.error('News preview failed:', error instanceof Error ? error.message : 'Unknown error');
    process.exitCode = 1;
  }
}
