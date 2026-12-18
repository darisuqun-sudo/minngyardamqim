export type AdminResourceKind = 'video' | 'book';
export type AdminResourceDraft = {
  id: string;
  kind: AdminResourceKind;
  title: string;
  source: string;
  summary: string;
  lesson: number;
  license: string;
  updatedAt?: string;
};

export const resourceDraftLimits = { title: 170, source: 600, summary: 2000, license: 240 } as const;

export function safeResourceDraftSource(value: string): string | undefined {
  if (!value || value.length > resourceDraftLimits.source || /[\s<>\u0000-\u001f\u007f]/.test(value)) return;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/i.test(url.hostname) ||
        /\.(?:internal|invalid|localhost|local|test|example)$/i.test(url.hostname)) return;
    return url.href.length <= resourceDraftLimits.source ? url.href : undefined;
  } catch { return; }
}

export function validateAdminResourceDraft(raw: unknown): AdminResourceDraft | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
  const { id, kind, title, source, summary, lesson, license, updatedAt } = raw as Partial<AdminResourceDraft>;
  if ((kind !== 'video' && kind !== 'book') || typeof id !== 'string' ||
      !new RegExp('^resource-'+kind+'-[a-z0-9-]{1,56}$').test(id) ||
      !Number.isInteger(lesson) || lesson! < 1 || lesson! > 32) return;
  const fields = [title, summary, license];
  const maxima = [resourceDraftLimits.title, resourceDraftLimits.summary, resourceDraftLimits.license];
  if (!fields.every((value, index) => typeof value === 'string' && value.trim() &&
      value.trim().length <= maxima[index] && !/[<>\u0000-\u0008\u000b-\u001f\u007f]/.test(value))) return;
  if (typeof source !== 'string') return;
  const sourceUrl = safeResourceDraftSource(source.trim());
  if (!sourceUrl) return;
  if (updatedAt !== undefined && (typeof updatedAt !== 'string' ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(updatedAt) || !Number.isFinite(Date.parse(updatedAt)))) return;
  return { id, kind, title: title!.trim(), source: sourceUrl, summary: summary!.trim(), lesson: lesson!, license: license!.trim(),
    ...(updatedAt === undefined ? {} : { updatedAt }) };
}
