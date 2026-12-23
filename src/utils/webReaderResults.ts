import type { WebArticleSummary } from '../types';
type ArticleResult = Pick<WebArticleSummary, 'originalTitle' | 'authors' | 'readingTimeMin' | 'tldr' | 'keyTakeaways' | 'inDepthSummary' | 'actionItems' | 'translations' | 'tags'>;
const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonempty = (v: unknown): v is string => typeof v === 'string' && !!v.trim();
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every(nonempty);
export function requireArticleResult(value: unknown): ArticleResult {
  if (!object(value) || 'error' in value || !nonempty(value.originalTitle) ||
      (value.authors !== undefined && value.authors !== null && typeof value.authors !== 'string') ||
      typeof value.readingTimeMin !== 'number' || !Number.isFinite(value.readingTimeMin) || value.readingTimeMin <= 0 ||
      !nonempty(value.tldr) || !nonempty(value.inDepthSummary) ||
      !strings(value.keyTakeaways) || !strings(value.actionItems) || !strings(value.tags) ||
      !object(value.translations)) throw new Error('Invalid article analysis');
  const translations: ArticleResult['translations'] = {};
  for (const language of ['ug', 'en', 'tr', 'ar'] as const) {
    const translated = value.translations[language];
    if (translated !== undefined && translated !== null && typeof translated !== 'string') throw new Error('Invalid translation');
    if (nonempty(translated)) translations[language] = translated;
  }
  return { originalTitle: value.originalTitle, authors: nonempty(value.authors) ? value.authors : undefined,
    readingTimeMin: value.readingTimeMin, tldr: value.tldr, keyTakeaways: value.keyTakeaways,
    inDepthSummary: value.inDepthSummary, actionItems: value.actionItems, tags: value.tags, translations };
}
