import { readPublishedNews, type Article } from '../src/aiNews';

export const WITHDRAWAL_LIMIT = 512;
export type NewsWithdrawal = { article: Article; withdrawnAt: string };
export type NewsHistoryEntry = { article: Article; status: 'published' | 'withdrawn'; withdrawnAt?: string };
const key = (href: string) => href.replace(/\/+$/, '');

export function readWithdrawals(input: unknown): NewsWithdrawal[] {
  if (input === undefined) return [];
  if (!Array.isArray(input) || input.length > WITHDRAWAL_LIMIT) throw Error('Invalid withdrawal history');
  const entries = input.map(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)
      || Object.keys(value).length !== 2 || typeof value.withdrawnAt !== 'string') throw Error('Invalid withdrawal history');
    const [article] = readPublishedNews({ version: 1, articles: [value.article] });
    const timestamp = Date.parse(value.withdrawnAt);
    if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().replace(/\.\d{3}Z$/, 'Z') !== value.withdrawnAt
      || value.withdrawnAt < article.publishedAt) throw Error('Invalid withdrawal timestamp');
    return { article, withdrawnAt: value.withdrawnAt };
  });
  const ids = new Set<string>(), urls = new Set<string>();
  for (const { article } of entries) {
    if (ids.has(article.id) || urls.has(key(article.href))) throw Error('Duplicate withdrawal history');
    ids.add(article.id); urls.add(key(article.href));
  }
  return entries;
}
export function isWithdrawn(candidate: Pick<Article, 'id' | 'href'>, withdrawals: NewsWithdrawal[]) {
  return withdrawals.some(({article}) => article.id === candidate.id || key(article.href) === key(candidate.href));
}
export function historyEntries(published: Article[], withdrawals: NewsWithdrawal[]): NewsHistoryEntry[] {
  const entries: NewsHistoryEntry[] = [
    ...published.map(article => ({ article, status: 'published' as const })),
    ...withdrawals.map(({ article, withdrawnAt }) => ({ article, withdrawnAt, status: 'withdrawn' as const })),
  ];
  return entries.sort((a,b) => (b.withdrawnAt ?? b.article.publishedAt).localeCompare(a.withdrawnAt ?? a.article.publishedAt)
    || a.article.id.localeCompare(b.article.id));
}
