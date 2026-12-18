import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Router, json, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import publishedNews from '../public/assets/ai-news/published.json';
import { readNewsDraft, readPublishedNews, type Article } from '../src/aiNews';
import { writeJsonAtomically } from './jsonFile';
import type { SupabaseStore } from './supabaseStore';
import {
  chatModels, defaultSiteConfig, managedModules,
  type AdminOverview, type PublicSiteConfig, type RequestEvent, type SiteConfig,
} from '../src/siteConfig';

const SESSION = 'minngyardamqim_admin';
const SESSION_MS = 8 * 60 * 60 * 1000;
const LOGIN_WINDOW = 15 * 60 * 1000;

function validConfig(input: unknown): input is SiteConfig {
  if (!input || typeof input !== 'object') return false;
  const { announcement, modules, defaultModel, chatInstruction } = input as SiteConfig;
  return typeof announcement === 'string' && announcement.length <= 500
    && typeof chatInstruction === 'string' && chatInstruction.length <= 4000
    && chatModels.some(({ id }) => id === defaultModel)
    && !!modules && typeof modules === 'object' && managedModules.every((key) => typeof modules[key] === 'boolean');
}

function normalizeConfig(input: SiteConfig, checkDraft = false, existing?: SiteConfig['editorialDraft']): SiteConfig {
  let editorialDraft: SiteConfig['editorialDraft'];
  if (input.editorialDraft !== undefined) {
    try {
      editorialDraft = readNewsDraft(input.editorialDraft, { version: 1, articles: [] });
      if (checkDraft && JSON.stringify(editorialDraft) !== JSON.stringify(existing)) {
        editorialDraft = readNewsDraft(editorialDraft, publishedNews);
      }
    }
    catch (error) { if (checkDraft) throw error; }
  }
  return {
    announcement: input.announcement.trim(),
    ...(editorialDraft ? { editorialDraft } : {}),
    defaultModel: input.defaultModel,
    chatInstruction: input.chatInstruction.trim(),
    modules: {
      codingStudio: input.modules.codingStudio,
      imageStudio: input.modules.imageStudio,
      languageTutor: input.modules.languageTutor,
      contractBuilder: input.modules.contractBuilder,
    },
  };
}

function readConfig(file: string): SiteConfig {
  try {
    const input: unknown = JSON.parse(readFileSync(file, 'utf8'));
    if (!validConfig(input)) throw new Error('Invalid site settings file');
    return normalizeConfig(input);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return defaultSiteConfig;
    throw error;
  }
}

function passwordDigest(password: string) {
  return createHash('sha256').update(password).digest();
}

function sessionId(req: Request): string | undefined {
  return req.headers.cookie?.match(/(?:^|;\s*)minngyardamqim_admin=([a-f0-9]{64})(?:;|$)/)?.[1];
}

function storageRoute(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    void handler(req, res, next).catch((error) => {
      if (res.headersSent) return next(error);
      res.status(503).json({ error: 'Administrator storage is temporarily unavailable' });
    });
  };
}

export function createSiteAdmin(options: {
  hasGeminiKey: () => boolean;
  testModel: (model: string) => Promise<void>;
  storage?: SupabaseStore;
}) {
  const router = Router();
  const storage = options.storage;
  const dataFile = resolve(process.env.ADMIN_DATA_FILE || '.runtime/site-settings.json');
  const password = process.env.ADMIN_PASSWORD || '';
  const hostedFunction = process.env.VERCEL === '1' || process.env.VERCEL === 'true';
  const adminDigest = (!hostedFunction || !!storage) && (!storage || storage.configured) && password.length >= 16 && password.length <= 256 ? passwordDigest(password) : null;
  let config = hostedFunction || storage ? defaultSiteConfig : readConfig(dataFile);
  const sessions = new Map<string, number>();
  const loginAttempts = new Map<string, { count: number; until: number }>();
  const activity: RequestEvent[] = [];
  const context = new AsyncLocalStorage<{ config?: Promise<SiteConfig> }>();
  const started = Date.now();
  let requests = 0;
  let serverErrors = 0;
  let fallbackReplies = 0;

  type StoredConfig = SiteConfig & {
    rowRevision?: number; draftRevision?: number; approvalRevision?: number;
    hostedNews?: Article[]; lastPublished?: { revision: number; id: string };
  };

  async function readStored() {
    const raw = await storage!.readConfig();
    if (raw === undefined) return { value: defaultSiteConfig as StoredConfig, row: undefined };
    if (!validConfig(raw)) throw Error('Invalid hosted settings');
    const value = raw as StoredConfig;
    const row = value.rowRevision ?? null;
    const counter = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n > 0;
    if ((row !== null && !counter(row))
      || (value.draftRevision !== undefined && !counter(value.draftRevision))
      || (value.approvalRevision !== undefined && !counter(value.approvalRevision))) throw Error('Invalid editorial revision');
    return { value, row };
  }

  async function writeStored(row: number | null | undefined, value: StoredConfig) {
    return storage!.compareSettings(row, { ...value, rowRevision: (row ?? 0) + 1 });
  }

  function archive(value?: StoredConfig) {
    const checkedSeed = readPublishedNews(publishedNews);
    const hosted = readPublishedNews({version: 1, articles: value?.hostedNews ?? []});
    const sourceKey = (href: string) => href.replace(/\/+$/, '');
    const usedIds = new Set(checkedSeed.map(item => item.id));
    const usedUrls = new Set(checkedSeed.map(item => sourceKey(item.href)));
    const merged = [...checkedSeed];
    for (const article of hosted) {
      const key = sourceKey(article.href);
      if (usedIds.has(article.id) || usedUrls.has(key)) continue;
      usedIds.add(article.id); usedUrls.add(key); merged.push(article);
    }
    return { version: 1 as const, articles: merged.sort((a,b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 31) };
  }

  const publicNews = async () => archive(storage ? (await readStored()).value : undefined);

  function editorialState(value: StoredConfig) {
    const draft = normalizeConfig(value).editorialDraft;
    const revision = draft ? value.draftRevision ?? 1 : 0;
    return {
      revision,
      enabled: !hostedFunction || process.env.VERCEL_ENV !== 'preview',
      approved: !!draft && revision === value.approvalRevision,
      draft: draft ?? null,
      lastPublished: value.lastPublished?.id ?? null,
    };
  }

  async function loadHostedConfig(): Promise<SiteConfig> {
    const value = await storage!.readConfig();
    if (value === undefined) return defaultSiteConfig;
    if (!validConfig(value)) throw new Error('Invalid hosted settings');
    return normalizeConfig(value);
  }

  async function getConfig(): Promise<SiteConfig> {
    if (!storage) return config;
    const request = context.getStore();
    return request ? (request.config ??= loadHostedConfig()) : loadHostedConfig();
  }

  const withConfig: RequestHandler = (_req, _res, next) => {
    if (storage) context.run({}, next);
    else next();
  };

  async function publicConfig(): Promise<PublicSiteConfig> {
    const config = await getConfig();
    return { announcement: config.announcement, modules: config.modules, defaultModel: config.defaultModel };
  }

  function tokenDigest(token: string) {
    return createHmac('sha256', adminDigest!).update(token).digest('hex');
  }

  async function authenticated(req: Request) {
    const id = sessionId(req);
    if (!id || !adminDigest) return false;
    return storage ? await storage.authenticateSession(tokenDigest(id)) === true : (sessions.get(id) ?? 0) > Date.now();
  }

  function cookieOptions() {
    return { httpOnly: true, secure: Boolean(storage) || process.env.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/api/admin' };
  }

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.use(json({ limit: '16kb' }));
  router.get('/session', storageRoute(async (req, res) => res.json({ configured: !!adminDigest, authenticated: await authenticated(req) })));

  router.use((req, res, next) => {
    const origin = req.get('origin');
    if (req.method !== 'GET' && (req.get('sec-fetch-site') === 'cross-site'
      || (origin && origin !== `${req.protocol}://${req.get('host')}`))) {
      return res.status(403).json({ error: 'Request origin is not allowed' });
    }
    next();
  });

  router.post('/login', storageRoute(async (req, res) => {
    if (!adminDigest) return res.status(503).json({ error: 'Admin access is not configured' });
    const now = Date.now();
    for (const [key, value] of loginAttempts) if (value.until <= now) loginAttempts.delete(key);
    for (const [id, expires] of sessions) if (expires <= now) sessions.delete(id);
    const ip = req.ip || 'unknown';
    const bucket = createHash('sha256').update(ip).digest('hex');
    const attempt = loginAttempts.get(ip) ?? { count: 0, until: now + LOGIN_WINDOW };
    const retryAfter = storage ? await storage.takeLoginAttempt(bucket)
      : (attempt.count >= 5 || (loginAttempts.size >= 2000 && !loginAttempts.has(ip)))
        ? Math.max(1, Math.ceil((attempt.until - now) / 1000)) : 0;
    if (!Number.isSafeInteger(retryAfter) || retryAfter < 0) throw new Error('Invalid sign-in retry window');
    if (retryAfter > 0) {
      res.setHeader('Retry-After', retryAfter);
      return res.status(429).json({ error: 'Too many sign-in attempts' });
    }
    const input: unknown = req.body?.password;
    if (typeof input !== 'string' || input.length > 256 || !timingSafeEqual(adminDigest, passwordDigest(input))) {
      if (!storage) {
        attempt.count++;
        loginAttempts.set(ip, attempt);
      }
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const previous = sessionId(req);
    const token = randomBytes(32).toString('hex');
    if (storage) {
      await storage.clearLoginAttempts(bucket);
      if (await storage.saveSession(tokenDigest(token), previous ? tokenDigest(previous) : null) !== true) {
        return res.status(503).json({ error: 'Session capacity reached' });
      }
    } else {
      loginAttempts.delete(ip);
      if (previous) sessions.delete(previous);
      if (sessions.size >= 1000) return res.status(503).json({ error: 'Session capacity reached' });
      sessions.set(token, now + SESSION_MS);
    }
    res.cookie(SESSION, token, { ...cookieOptions(), maxAge: SESSION_MS });
    res.json({ authenticated: true });
  }));

  router.use(storageRoute(async (req, res, next) => {
    if (!await authenticated(req)) return res.status(401).json({ error: 'Administrator session required' });
    next();
  }));

  router.post('/logout', storageRoute(async (req, res) => {
    const id = sessionId(req);
    if (id && storage) await storage.deleteSession(tokenDigest(id));
    else if (id) sessions.delete(id);
    res.clearCookie(SESSION, cookieOptions());
    res.sendStatus(204);
  }));

  router.get('/overview', storageRoute(async (_req, res) => {
    const overview: AdminOverview = {
      config: await getConfig(),
      hasGeminiKey: options.hasGeminiKey(),
      uptimeSeconds: Math.floor((Date.now() - started) / 1000),
      requests,
      serverErrors,
      fallbackReplies,
      activity,
    };
    res.json(overview);
  }));

  router.put('/config', storageRoute(async (req, res) => {
    if (!validConfig(req.body)) return res.status(400).json({ error: 'Invalid site settings' });
    const durable = storage ? await readStored() : { value: config as StoredConfig, row: undefined };
    const previous = normalizeConfig(durable.value);
    if (req.body.editorialDraft !== undefined && hostedFunction && process.env.VERCEL_ENV === 'preview'
      && JSON.stringify(req.body.editorialDraft) !== JSON.stringify(previous.editorialDraft)) {
      return res.status(403).json({ error: 'Preview editorial writes are disabled' });
    }
    let nextConfig: SiteConfig;
    try {
      nextConfig = normalizeConfig({ ...req.body, editorialDraft: req.body.editorialDraft ?? previous.editorialDraft });
      if (req.body.editorialDraft !== undefined) {
        nextConfig.editorialDraft = readNewsDraft(req.body.editorialDraft, { version: 1, articles: [] });
      }
      if (nextConfig.editorialDraft && JSON.stringify(nextConfig.editorialDraft) !== JSON.stringify(previous.editorialDraft)) {
        readNewsDraft(nextConfig.editorialDraft, archive(durable.value));
      }
    } catch { return res.status(400).json({ error: 'Invalid or duplicate news draft' }); }
    const changed = JSON.stringify(previous.editorialDraft) !== JSON.stringify(nextConfig.editorialDraft);
    if (storage) {
      const progress = changed ? {
        draftRevision: Math.max(durable.value.draftRevision ?? 0, editorialState(durable.value).revision) + 1,
        approvalRevision: undefined,
      } : {};
      const saved = await writeStored(durable.row, { ...durable.value, ...nextConfig, ...progress });
      if (!saved) return res.status(409).json({ error: 'Settings changed; refresh and try again' });
    } else {
      writeJsonAtomically(dataFile, nextConfig);
      config = nextConfig;
    }
    res.json(nextConfig);
  }));

  router.get('/editorial', storageRoute(async (_req, res) => {
    if (!storage) return res.status(503).json({ error: 'Hosted editorial storage required' });
    res.json(editorialState((await readStored()).value));
  }));

  router.post('/editorial/:action', storageRoute(async (req, res) => {
    if (!storage) return res.status(503).json({ error: 'Hosted editorial storage required' });
    if (hostedFunction && process.env.VERCEL_ENV === 'preview') return res.status(403).json({ error: 'Preview editorial writes are disabled' });
    const action = req.params.action;
    const revision = req.body?.revision;
    if (!Number.isSafeInteger(revision) || revision < 1 || !['approve', 'publish'].includes(action)
      || (action === 'publish' && req.body?.destination !== 'website')) {
      return res.status(400).json({ error: 'Invalid editorial action' });
    }
    const { row, value } = await readStored();
    const current = editorialState(value);
    if (action === 'publish' && !current.draft && value.lastPublished?.revision === revision) {
      return res.json(current);
    }
    if (!current.draft || current.revision !== revision || (action === 'publish' && !current.approved)) {
      return res.status(409).json({ error: 'Draft changed or lacks approval' });
    }
    let candidate;
    const published = archive(value);
    try { candidate = readNewsDraft(current.draft, published); }
    catch { return res.status(409).json({ error: 'Draft conflicts with an existing publication' }); }
    const next = { ...value };
    if (action === 'approve') {
      if (current.approved) return res.json(current);
      next.draftRevision = revision;
      next.approvalRevision = revision;
    } else {
      if (published.articles.length >= 31 || (value.hostedNews?.length ?? 0) >= 31) {
        return res.status(409).json({ error: 'Public archive is full' });
      }
      const publishedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
      next.hostedNews = [...(value.hostedNews ?? []), { ...candidate, publishedAt }];
      next.lastPublished = { revision, id: candidate.id };
      next.draftRevision = revision;
      delete next.editorialDraft;
      delete next.approvalRevision;
    }
    if (!(await writeStored(row, next))) return res.status(409).json({ error: 'Draft changed; refresh and try again' });
    res.json(editorialState(next));
  }));

  router.post('/test-model', async (req, res) => {
    const model: unknown = req.body?.model;
    if (!chatModels.some(({ id }) => id === model)) return res.status(400).json({ error: 'Unknown text model' });
    if (!options.hasGeminiKey()) return res.status(503).json({ error: 'Gemini API key is not configured' });
    const start = Date.now();
    try {
      await options.testModel(model as string);
      res.json({ durationMs: Date.now() - start });
    } catch {
      res.status(502).json({ error: 'Gemini model check failed' });
    }
  });

  const moduleForRoute = [
    ['/api/code/', 'codingStudio'],
    ['/api/image/', 'imageStudio'],
    ['/api/language-tutor/', 'languageTutor'],
    ['/api/contract/', 'contractBuilder'],
  ] as const;

  function observe(req: Request, res: Response) {
    const route = req.path;
    if (!route.startsWith('/api/') || route.startsWith('/api/admin/') || req.method === 'GET') return;
    const start = Date.now();
    res.on('finish', () => {
      // Ignore unknown paths. Only store registered paths and response metadata.
      if (res.statusCode === 404 || (!req.route && res.statusCode !== 503)) return;
      const matchedRoute = req.route?.path ?? moduleForRoute.find(([prefix]) => route.startsWith(prefix))?.[0];
      if (typeof matchedRoute !== 'string' || matchedRoute === '/api/*') return;
      requests++;
      if (res.statusCode >= 500) serverErrors++;
      if (res.locals.geminiFallback) fallbackReplies++;
      activity.unshift({ route: matchedRoute, time: new Date().toISOString(), status: res.statusCode, durationMs: Date.now() - start });
      if (activity.length > 50) activity.pop();
    });
  }

  async function isModuleDisabled(route: string) {
    const match = moduleForRoute.find(([prefix]) => route.startsWith(prefix));
    return !!match && !(await getConfig()).modules[match[1]];
  }

  return { router, publicConfig, publicNews, getConfig, isModuleDisabled, observe, withConfig };
}
