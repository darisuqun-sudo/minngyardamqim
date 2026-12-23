import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import type { Request, RequestHandler } from 'express';
import type { SupabaseStore } from './supabaseStore';

// Only routes which can invoke Gemini. Read-only resources, account/admin
// endpoints, static course work, and disabled Python execution are not here.
type Category = 'text' | 'image' | 'audio';
const textRoutes = [
  'chat', 'generate-plan', 'ai-tool', 'analyze-doc', 'optimize-schedule',
  'finance-advisor', 'generate-flashcards', 'generate-mindmap', 'generate-standup',
  'run-prompt-template', 'generate-analytics-insights', 'analyze-web-article',
  'generate-okr-breakdown', 'generate-morning-briefing', 'code/generate',
  'code/debug', 'code/explain', 'code/convert', 'code/sql-builder', 'code/regex',
  'language-tutor/generate-lesson', 'language-tutor/check-grammar',
  'contract/generate', 'mindfulness/reflect-mood', 'image/enhance-prompt',
  'ustaz/tutor',
] as const;
const categories: ReadonlyMap<string, Category> = new Map<string, Category>([
  ...textRoutes.map(route => [`/api/${route}`, 'text'] as const),
  ['/api/image/generate', 'image'],
  ['/api/process-voice-memo', 'audio'],
  ['/api/transcribe-voice', 'audio'],
  ['/api/text-to-speech', 'audio'],
]);

export function aiRequestCategory(method: string, path: string): Category | undefined {
  if (method !== 'POST') return;
  return categories.get(path.toLowerCase().replace(/\/+$/, ''));
}

// Vercel overwrites x-forwarded-for on direct deployments to prevent IP
// spoofing. Do not enable this policy behind a different or custom proxy
// without a new trust review (https://vercel.com/docs/headers/request-headers).
// Never take user IDs, arbitrary forwarded headers, or cookies as identity.
function normalizedIp(raw: string | undefined): string | undefined {
  const ip = raw?.trim();
  if (!ip || ip.includes('%') || !isIP(ip)) return;
  if (isIP(ip) === 4) return ip;
  // Normalize textual IPv6 aliases (including IPv4-mapped IPv6). Bucket
  // native IPv6 by /64 so changing only interface addresses doesn't evade it.
  const normalized = new URL(`http://[${ip}]/`).hostname.slice(1, -1);
  if (normalized.startsWith('::ffff:')) {
    const parts = normalized.slice('::ffff:'.length).split(':').map(x => parseInt(x, 16));
    if (parts.length === 2) return `${parts[0] >> 8}.${parts[0] & 255}.${parts[1] >> 8}.${parts[1] & 255}`;
  }
  const [head, tail] = normalized.split('::');
  const a = head ? head.split(':') : [];
  const b = tail ? tail.split(':') : [];
  const expanded = tail === undefined ? a : [...a, ...Array(8 - a.length - b.length).fill('0'), ...b];
  return expanded.slice(0, 4).map(x => x.padStart(4, '0')).join(':') + '::/64';
}

export const durableAiLimits = Object.freeze({ text: 12, image: 3, audio: 8, daily: 1000 });

type QuotaStore = Pick<SupabaseStore, 'configured' | 'takeGeminiCall'>;
export type DurableAiOptions = {
  enabled: boolean;
  directVercel: boolean;
  identityKey?: string;
  storage?: QuotaStore;
  modelConfigured: () => boolean;
};

function clientBucket(req: Request, category: Category, identityKey: string): string | undefined {
  // This is used only on the explicitly enabled direct Vercel path. A missing,
  // malformed, or multi-hop/list header is not a new synthetic identity.
  const ip = normalizedIp(req.get('x-forwarded-for'));
  if (!ip) return;
  const digest = createHmac('sha256', identityKey)
    .update(`intil:gemini:quota:v1:${category}:${ip}`).digest('hex');
  return `${category}:${digest}`;
}

function retryAfter(input: unknown, upperBound: number): number | undefined {
  if (typeof input === 'number' && Number.isSafeInteger(input) && input >= 1 && input <= upperBound) return input;
}


export type DurableAiReadiness = {
  enabled: boolean;
  ready: boolean;
  providerConfigured: boolean;
  limits: typeof durableAiLimits;
  mode: 'legacy-local' | 'durable-enforced' | 'durable-unavailable' | 'no-provider';
};

/** Explicit administrator preflight. Uses zero limits on a separate synthetic
 * bucket to exercise the RPC without consuming a quota unit or calling Gemini.
 * The SQL may remove expired Gemini counters as normal housekeeping. */
export async function probeDurableAiRate(options: DurableAiOptions, req: Request): Promise<DurableAiReadiness> {
  const providerConfigured = options.modelConfigured();
  let ready = false;
  if (options.directVercel && options.storage?.configured && /^[a-f0-9]{64}$/i.test(options.identityKey ?? '')
      && normalizedIp(req.get('x-forwarded-for'))) {
    try {
      const digest = createHmac('sha256', options.identityKey!).update('intil:gemini:quota:readiness:v1').digest('hex');
      const outcome = await options.storage.takeGeminiCall(`text:${digest}`, 0, 0);
      ready = Boolean(outcome && outcome.kind === 'minute' && Object.keys(outcome).length === 2 && retryAfter(outcome.retryAfter, 60));
    } catch { /* unready, no provider or secret details */ }
  }
  return {
    enabled: options.enabled, ready, providerConfigured, limits: durableAiLimits,
    mode: !providerConfigured ? 'no-provider' : !options.enabled ? 'legacy-local' : ready ? 'durable-enforced' : 'durable-unavailable',
  };
}

/** Counts admitted cost-bearing requests, before parsing the body / invoking
 * the model. The existing service-role-only SQL RPC atomically enforces the
 * per-category client minute and shared UTC-day limits across instances.
 * One request can internally invoke multiple fallback model attempts; this is
 * an abuse guard, not token accounting or a guarantee of a monetary budget.
 */
export function createDurableAiRateGuard(options: DurableAiOptions): RequestHandler {
  return async (req, res, next) => {
    const category = aiRequestCategory(req.method, req.path);
    // Preserve local/offline behavior when no provider is configured (no model cost).
    if (!options.enabled || !category || !options.modelConfigured()) return next();
    res.set('Cache-Control', 'no-store');
    const unavailable = () => res.set('Retry-After', '30').status(503).json({ error: 'AI service temporarily unavailable. Please try again later.', code: 'SITE_AI_LIMIT_UNAVAILABLE' });
    if (!options.directVercel || !options.storage?.configured || !/^[a-f0-9]{64}$/i.test(options.identityKey ?? '')) return unavailable();
    const bucket = clientBucket(req, category, options.identityKey!);
    if (!bucket) return unavailable();
    try {
      const outcome: unknown = await options.storage.takeGeminiCall(bucket, durableAiLimits[category], durableAiLimits.daily);
      if (!outcome || typeof outcome !== 'object' || Array.isArray(outcome)) return unavailable();
      const result = outcome as { kind?: unknown; retryAfter?: unknown };
      if (result.kind === 'allowed' && Object.keys(result).length === 1) return next();
      if (result.kind === 'minute' || result.kind === 'daily') {
        const retry = Object.keys(result).length === 2 && retryAfter(result.retryAfter, result.kind === 'minute' ? 60 : 86400);
        if (retry) return res.set('Retry-After', String(retry)).status(429).json({ error: 'AI request limit reached. Please try again later.', code: result.kind === 'minute' ? 'SITE_AI_MINUTE_LIMIT' : 'SITE_AI_DAILY_LIMIT' });
      }
      return unavailable();
    } catch {
      // Never expose provider errors, client IP, prompts or secret material.
      return unavailable();
    }
  };
}
