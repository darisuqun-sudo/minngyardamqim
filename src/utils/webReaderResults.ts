import type { WebArticleSummary } from '../types';
type ArticleResult = Pick<WebArticleSummary, 'originalTitle' | 'authors' | 'readingTimeMin' | 'tldr' | 'keyTakeaways' | 'inDepthSummary' | 'actionItems' | 'translations' | 'tags'>;
const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonempty = (v: unknown): v is string => typeof v === 'string' && !!v.trim();
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every(nonempty);
// Optional arrays may be omitted or contain blank model-generated strings;
// keep meaningful text, but never coerce arbitrary JSON into a directive/tag.
function optionalList(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string')) {
    throw new Error('Invalid optional article field');
  }
  return value.map(item => item.trim()).filter(Boolean);
}

function readingTime(value: unknown, excerpt?: string): number {
  const parsed = typeof value === 'number' ? value
    : typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value.trim()) ? Number(value.trim())
    : value == null ? 0 : NaN;
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  if (parsed !== 0 || !excerpt?.trim()) throw new Error('Invalid article reading time');
  // A transparent rough estimate for the excerpt actually supplied, at 200
  // whitespace-delimited words/minute; round upward to a minimum 1 minute.
  const words = excerpt.trim().split(/\s+/).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function requireArticleResult(value: unknown, excerpt?: string): ArticleResult {
  if (!object(value) || 'error' in value || !nonempty(value.originalTitle) ||
      (value.authors !== undefined && value.authors !== null && typeof value.authors !== 'string') ||
      !nonempty(value.tldr) || !nonempty(value.inDepthSummary) ||
      !strings(value.keyTakeaways) ||
      !object(value.translations)) throw new Error('Invalid article analysis');
  const translations: ArticleResult['translations'] = {};
  for (const language of ['ug', 'en', 'tr', 'ar'] as const) {
    const translated = value.translations[language];
    if (translated !== undefined && translated !== null && typeof translated !== 'string') throw new Error('Invalid translation');
    if (nonempty(translated)) translations[language] = translated;
  }
  return { originalTitle: value.originalTitle, authors: nonempty(value.authors) ? value.authors : undefined,
    readingTimeMin: readingTime(value.readingTimeMin, excerpt), tldr: value.tldr, keyTakeaways: value.keyTakeaways,
    inDepthSummary: value.inDepthSummary, actionItems: optionalList(value.actionItems), tags: optionalList(value.tags), translations };
}
