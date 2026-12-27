import type { FeedbackRow } from '../src/feedback';
import type { SiteConfig } from '../src/siteConfig';

type QuotaOutcome =
  | { kind: 'allowed' }
  | { kind: 'minute' | 'daily'; retryAfter: number };

export function getSupabaseProjectUrl() {
  try {
    const url = new URL(process.env.SUPABASE_URL?.trim() ?? '');
    const hosted = url.protocol === 'https:' && /^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname) && !url.port;
    const loopback = url.protocol === 'http:' && url.hostname === '127.0.0.1';
    if ((hosted || loopback) && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash) {
      return url;
    }
  } catch {
    // Health can report missing configuration while static pages remain available.
  }
  return undefined;
}

export function createSupabaseStore(expectedProjectRef?: string) {
  const projectUrl = getSupabaseProjectUrl();
  const api = projectUrl && new URL('/rest/v1/', projectUrl);
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  const projectMatches = expectedProjectRef === undefined
    || projectUrl?.hostname === expectedProjectRef + '.supabase.co';
  const configured = Boolean(api && projectMatches && secret?.startsWith('sb_secret_'));

  async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
    if (!configured || !api || !secret) throw new Error('Supabase storage is not configured');
    const headers = new Headers(options.headers);
    headers.set('apikey', secret);
    headers.set('User-Agent', 'minngyardamqim-server');
    if (options.body) headers.set('Content-Type', 'application/json');
    const response = await fetch(new URL(path, api), {
      ...options,
      headers,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) throw new Error('Supabase storage request failed');
    const body = await response.text();
    return body ? JSON.parse(body) as T : undefined as T;
  }

  const readConfig = async () => {
    const rows = await request<{ config: unknown }[]>('minng_site_settings?id=eq.true&select=config');
    return rows[0]?.config;
  };

  async function compareSettings(revision: number | null | undefined, config: unknown) {
    const rows = revision === undefined
      ? await request<unknown[]>('minng_site_settings?on_conflict=id', {
        method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
        body: JSON.stringify({ id: true, config }),
      })
      : await request<unknown[]>('minng_site_settings?id=eq.true&' + new URLSearchParams({
        'config->>rowRevision': revision === null ? 'is.null' : 'eq.' + revision,
      }), {
        method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ config }),
      });
    return Array.isArray(rows) && rows.length === 1;
  }

  const rpc = <T>(name: string, input: unknown) => request<T>(`rpc/${name}`, {
    method: 'POST',
    body: JSON.stringify(input),
  });

  return {
    configured,
    readConfig,
    compareSettings,
    authenticateSession: (token: string) => rpc<boolean>('minng_check_session', { p_token: token }),
    saveSession: (token: string, previous: string | null) => rpc<boolean>('minng_save_session', { p_token: token, p_previous: previous }),
    deleteSession: (token: string) => request<void>(`minng_admin_sessions?token_digest=eq.${encodeURIComponent(token)}`, { method: 'DELETE' }),
    takeLoginAttempt: (bucket: string) => rpc<number>('minng_take_login_attempt', { p_bucket: bucket }),
    clearLoginAttempts: (bucket: string) => request<void>(`minng_counters?counter_key=eq.${encodeURIComponent(`login:${bucket}`)}`, { method: 'DELETE' }),
    submitFeedback: (receipt:string,bucket:string,category:string,location:string,message:string) =>
      rpc<unknown>('minng_submit_feedback',{p_receipt:receipt,p_bucket:bucket,p_category:category,p_location:location,p_message:message}),
    listFeedback: (offset:number) => request<FeedbackRow[]>(
      'minng_feedback?select=receipt,category,location,message,created_at,reviewed&order=created_at.desc,receipt.desc&limit=51&offset='+offset),
    markFeedbackReviewed: (receipt:string) => request<{receipt:string;reviewed:boolean}[]>(
      'minng_feedback?receipt=eq.'+encodeURIComponent(receipt)+'&select=receipt,reviewed',
      {method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({reviewed:true})}),
    takeGeminiCall: (bucket: string, minuteLimit: number, dailyLimit: number) => rpc<QuotaOutcome>('minng_take_gemini_call', {
      p_bucket: bucket,
      p_minute_limit: minuteLimit,
      p_daily_limit: dailyLimit,
    }),
  };
}

export type SupabaseStore = ReturnType<typeof createSupabaseStore>;
