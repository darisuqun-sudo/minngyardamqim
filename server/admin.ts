import {feedbackEnabled,feedbackReceiptPattern,validFeedbackRow} from '../src/feedback';
import { readAdminBackup, type AdminBackup, type AdminBackupPreview } from '../src/adminBackup';
import type { DurableAiReadiness } from './durableAiRate';
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Router, json, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import publishedNews from '../public/assets/ai-news/published.json';
import { NEWS_ARCHIVE_LIMIT, readNewsDraft, readPublishedNews, type Article, type NewsDraft } from '../src/aiNews';
import { historyEntries, isWithdrawn, readWithdrawals, WITHDRAWAL_LIMIT, type NewsWithdrawal } from './newsHistory';
import { readSettingsHistory, recordSettingsChange, settingsSnapshot, findRestoreSnapshot } from './settingsHistory';
import { validateAdminResourceDraft } from '../src/adminResourceDraft';
import { checkPublicResourceSource } from './adminSourceCheck';
import { emptyBotEvidence,readBotEvidence,mergeBotEvidence } from '../src/adminBotEvidence';
import publishedResources from '../public/assets/ai-resources/published.json';
import { readPublishedResources } from '../src/aiResourcesEditorial';
import { readEditorialBatch,readSavedBatches,readBatchItem,assertNoBatchDuplicates,existingIdentity,batchIdentity,BATCH_LIMIT,type SavedBatch } from '../src/adminEditorialBatch';
import { writeJsonAtomically } from './jsonFile';
import { authClientBucketIdentity, isAllowedAuthOrigin } from './authRequestSecurity';
import type { SupabaseStore } from './supabaseStore';
import {
  chatModels, defaultSiteConfig, managedModules,
  type AdminOverview, type PublicSiteConfig, type RequestEvent, type SiteConfig,
} from '../src/siteConfig';

const SESSION = 'minngyardamqim_admin';
const SESSION_MS = 8 * 60 * 60 * 1000;
const LOGIN_WINDOW = 15 * 60 * 1000;

function validConfig(input: unknown, legacyRead = false): input is SiteConfig {
  if (!input || typeof input !== 'object') return false;
  const { announcement, modules, defaultModel, chatInstruction } = input as SiteConfig;
  return typeof announcement === 'string' && announcement.length <= 500
    && typeof chatInstruction === 'string' && chatInstruction.length <= 4000
    && (chatModels.some(({ id }) => id === defaultModel) || (legacyRead && defaultModel === 'gemini-3.1-pro-preview'))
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
    defaultModel: chatModels.some(({ id }) => id === input.defaultModel) ? input.defaultModel : defaultSiteConfig.defaultModel,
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
    if (!validConfig(input, true)) throw new Error('Invalid site settings file');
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
  probeAiGuard?: (req: Request) => Promise<DurableAiReadiness>;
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

  const QUEUE_LIMIT = 8;
  type QueuedDraft = { draft: NewsDraft; revision: number; approved: boolean };
  type StoredConfig = SiteConfig & {
    rowRevision?: number; draftRevision?: number; approvalRevision?: number;
    hostedNews?: Article[]; lastPublished?: { revision: number; id: string };
    newsWithdrawals?: NewsWithdrawal[];
    queuedNews?: QueuedDraft[];
    courseDrafts?: unknown;
    resourceDrafts?: unknown;
    settingsHistory?: unknown;
    botEvidence?: unknown;
    editorialBatches?: unknown;
  };

  async function readStored() {
    const raw = await storage!.readConfig();
    if (raw === undefined) return { value: defaultSiteConfig as StoredConfig, row: undefined };
    if (!validConfig(raw, true)) throw Error('Invalid hosted settings');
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
    const withdrawals = readWithdrawals(value?.newsWithdrawals);
    const checkedSeed = readPublishedNews(publishedNews).filter(article => !isWithdrawn(article, withdrawals));
    const hosted = readPublishedNews({version: 1, articles: value?.hostedNews ?? []});
    const sourceKey = (href: string) => href.replace(/\/+$/, '');
    const usedIds = new Set(checkedSeed.map(item => item.id));
    const usedUrls = new Set(checkedSeed.map(item => sourceKey(item.href)));
    const merged = [...checkedSeed];
    for (const article of hosted) {
      const key = sourceKey(article.href);
      if (usedIds.has(article.id) || usedUrls.has(key) || isWithdrawn(article, withdrawals)) continue;
      usedIds.add(article.id); usedUrls.add(key); merged.push(article);
    }
    return { version: 1 as const, articles: merged.sort((a,b) => b.publishedAt.localeCompare(a.publishedAt)) };
  }

  const publicNews = async () => archive(storage ? (await readStored()).value : undefined);

  function queuedNews(value: StoredConfig): QueuedDraft[] {
    if (value.queuedNews === undefined) return [];
    if (!Array.isArray(value.queuedNews) || value.queuedNews.length > QUEUE_LIMIT) throw Error('Invalid private queue');
    const entries = value.queuedNews.map(item => {
      if (!item || !Number.isSafeInteger(item.revision) || item.revision < 1 || typeof item.approved !== 'boolean') throw Error('Invalid private queue item');
      return { draft: readNewsDraft(item.draft, { version: 1, articles: [] }), revision:item.revision, approved:item.approved };
    });
    if (new Set(entries.map(item => item.draft.id)).size !== entries.length) throw Error('Duplicate private queue');
    return entries;
  }
  function editorialState(value: StoredConfig) {
    const draft = normalizeConfig(value).editorialDraft;
    const revision = draft ? value.draftRevision ?? 1 : 0;
    return {
      revision,
      enabled: !hostedFunction || process.env.VERCEL_ENV !== 'preview',
      approved: !!draft && revision === value.approvalRevision,
      draft: draft ?? null,
      lastPublished: value.lastPublished?.id ?? null,
      queue: queuedNews(value),
      queueLimit: QUEUE_LIMIT,
    };
  }

  async function loadHostedConfig(): Promise<SiteConfig> {
    const value = await storage!.readConfig();
    if (value === undefined) return defaultSiteConfig;
    if (!validConfig(value, true)) throw new Error('Invalid hosted settings');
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
  const smallJson = json({ limit: '16kb' });
  // Reject cross-origin credentialed requests before parsing bodies or querying storage.
  router.use((req,res,next)=>{
    if(!isAllowedAuthOrigin(req))return res.status(403).json({error:'Request origin is not allowed'});
    next();
  });
  router.get('/session', storageRoute(async (req, res) => res.json({ configured: !!adminDigest, authenticated: await authenticated(req) })));

  router.post('/login', smallJson, storageRoute(async (req, res) => {
    if (!adminDigest) return res.status(503).json({ error: 'Admin access is not configured' });
    const now = Date.now();
    for (const [key, value] of loginAttempts) if (value.until <= now) loginAttempts.delete(key);
    for (const [id, expires] of sessions) if (expires <= now) sessions.delete(id);
    const ip = authClientBucketIdentity(req);
    if (!ip) return res.status(503).json({error:'Sign-in temporarily unavailable'});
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

  // A separate, write-only capability for the private Telegram editorial worker.
  // It cannot authenticate as an administrator, read records, modify existing
  // drafts, or publish. Disabling the key disables this endpoint immediately.
  router.post('/telegram-approved-batch', (req,res,next) => {
    res.set('Cache-Control','no-store');
    const key=process.env.TELEGRAM_EDITORIAL_IMPORT_KEY??'';
    if(process.env.VERCEL_ENV!=='production' && process.env.VERCEL_ENV!=='fixture')
      return res.status(404).json({error:'Unavailable'});
    if(!/^[a-f0-9]{64}$/.test(key))return res.status(404).json({error:'Unavailable'});
    const authorization=req.get('authorization')??'';
    const supplied=authorization.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    if(!supplied||!timingSafeEqual(passwordDigest(key),passwordDigest(supplied)))
      return res.status(401).json({error:'Import authorization required'});
    if(req.get('origin')||req.get('cookie')||!req.is('application/json'))
      return res.status(403).json({error:'Machine-only import'});
    next();
  },json({limit:'192kb'}),storageRoute(async(req,res)=>{
    if(!storage?.configured)return res.status(503).json({error:'Private storage unavailable'});
    let batch;
    try{batch=readEditorialBatch(req.body);}catch{return res.status(400).json({error:'Invalid approved batch'});}
    const {value,row}=await readStored();
    const current=readSavedBatches(value.editorialBatches);
    const matching=current.find(x=>x.batch.batchId===batch.batchId);
    const ids=batch.items.map(i=>i.id);
    // Same exact payload is retry-safe, even after publication. An edit or
    // changed selection is a conflict, not permission to replace a draft.
    if(matching){
      if(JSON.stringify(matching.batch)!==JSON.stringify(batch)||JSON.stringify(matching.approvedIds)!==JSON.stringify(ids))
        return res.status(409).json({error:'Conflicting batch; manual review required'});
      return res.json({batchId:batch.batchId,accepted:ids.length,publication:false});
    }
    if(current.length>=BATCH_LIMIT)return res.status(409).json({error:'Private batch capacity reached'});
    try{assertNoBatchDuplicates(batch.items,[...batchReservations(value),...current.flatMap(x=>x.batch.items.flatMap(batchIdentity))]);}
    catch{return res.status(409).json({error:'Duplicate resource; manual review required'});}
    let batches;
    try{batches=readSavedBatches([{batch,approvedIds:ids},...current]);}
    catch{return res.status(409).json({error:'Private batch capacity reached'});}
    if(!await writeStored(row,{...value,editorialBatches:batches}))
      return res.status(409).json({error:'Concurrent update; retry exact batch'});
    return res.json({batchId:batch.batchId,accepted:ids.length,publication:false});
  }));

  router.use(storageRoute(async (req, res, next) => {
    if (!await authenticated(req)) return res.status(401).json({ error: 'Administrator session required' });
    next();
  }));

  // Parse protected bodies only after authorization. The three explicitly
  // larger routes retain their own bounded parsers; machine import has its
  // own bearer check and parser above (not the 16 KiB admin form limit).
  router.use((req,res,next)=>['/batches','/backup/preview','/backup/restore'].includes(req.path.toLowerCase().replace(/\/+$/,''))&&req.method==='POST'?next():smallJson(req,res,next));

  // Separate private inbox. Never returned from overview, public configuration,
  // news exports, or admin backups. Preview cannot read or modify feedback.
  router.get('/feedback',storageRoute(async(req,res)=>{
    if(!storage?.configured||!feedbackEnabled())return res.status(503).json({error:'Feedback unavailable'});
    const raw=req.query.page??'1';
    if(typeof raw!=='string'||!/^([1-9]|[1-3][0-9]|40)$/.test(raw))return res.status(400).json({error:'Invalid page'});
    const rows=await storage.listFeedback((Number(raw)-1)*50);
    if(!Array.isArray(rows)||rows.length>51||!rows.every(validFeedbackRow))throw Error('Invalid feedback rows');
    return res.json({records:rows.slice(0,50).map(({receipt,category,location,message,created_at,reviewed})=>({receipt,category,location,message,created_at,reviewed})),more:rows.length>50});
  }));
  router.post('/feedback/review',storageRoute(async(req,res)=>{
    if(!storage?.configured||!feedbackEnabled())return res.status(503).json({error:'Feedback unavailable'});
    if(!req.body||Object.keys(req.body).length!==2||req.body.confirm!==true||
      typeof req.body.receipt!=='string'||!feedbackReceiptPattern.test(req.body.receipt))
      return res.status(400).json({error:'Invalid feedback review'});
    const rows=await storage.markFeedbackReviewed(req.body.receipt);
    if(!Array.isArray(rows)||rows.length>1)throw Error('Invalid feedback review result');
    if(!rows.length)return res.status(404).json({error:'Feedback not found'});
    if(rows[0].receipt!==req.body.receipt||rows[0].reviewed!==true)throw Error('Invalid feedback review result');
    return res.json({receipt:rows[0].receipt,reviewed:true});
  }));
  router.post('/logout', storageRoute(async (req, res) => {
    const id = sessionId(req);
    if (id && storage) await storage.deleteSession(tokenDigest(id));
    else if (id) sessions.delete(id);
    res.clearCookie(SESSION, cookieOptions());
    res.sendStatus(204);
  }));

  // Explicit authenticated preflight; zero-limit counter probe, no Gemini call.
  router.post('/ai-guard-readiness', storageRoute(async (req, res) => {
    if (!req.is('application/json') || !req.body || typeof req.body !== 'object' || Array.isArray(req.body) || Object.keys(req.body).length !== 0) {
      return res.status(400).json({ error: 'Invalid readiness request' });
    }
    if (!options.probeAiGuard) return res.status(503).json({ error: 'AI guard readiness is unavailable' });
    res.json(await options.probeAiGuard(req));
  }));

  // Explicit admin-only source checks are read-only; never follow arbitrary or redirected URLs.
  router.post('/source-check', async (req,res) => {
    const source=req.body?.source;
    if(typeof source!=='string'||source.length>600||Object.keys(req.body??{}).length!==1)
      return res.status(400).json({error:'Invalid source check'});
    res.json({status:await checkPublicResourceSource(source)});
  });

  router.get('/bot-evidence', storageRoute(async (_req,res)=>{
    if(!storage)return res.status(503).json({error:'Hosted bot evidence storage required'});
    const {value,row}=await readStored();
    const report=value.botEvidence===undefined?emptyBotEvidence:readBotEvidence(value.botEvidence);
    res.json({revision:row??0,report});
  }));
  router.post('/bot-evidence', storageRoute(async (req,res)=>{
    if(!storage)return res.status(503).json({error:'Hosted bot evidence storage required'});
    if(hostedFunction&&process.env.VERCEL_ENV==='preview')return res.status(403).json({error:'Preview evidence writes are disabled'});
    if(req.body?.confirm!==true||!Number.isSafeInteger(req.body?.revision)||Object.keys(req.body??{}).length!==3)
      return res.status(400).json({error:'Explicit evidence import confirmation required'});
    let incoming;
    try{incoming=readBotEvidence(req.body.report);if(!incoming.records.length)throw Error('Empty evidence');}
    catch{return res.status(400).json({error:'Invalid bot evidence report'});}
    const {value,row}=await readStored();
    if(req.body.revision!==(row??0))return res.status(409).json({error:'Evidence changed; reload'});
    const current=value.botEvidence===undefined?emptyBotEvidence:readBotEvidence(value.botEvidence);
    let report;
    try{report=mergeBotEvidence(current,incoming);}catch{return res.status(409).json({error:'Older or conflicting evidence'});}
    if(JSON.stringify(report)===JSON.stringify(current))return res.json({revision:row??0,report});
    if(!await writeStored(row,{...value,botEvidence:report}))return res.status(409).json({error:'Evidence changed; reload'});
    res.json({revision:(row??0)+1,report});
  }));

  function batchReservations(value:StoredConfig):string[] {
    const reserved = new Set<string>();
    const add = (item:Parameters<typeof existingIdentity>[0])=>existingIdentity(item).forEach(key=>reserved.add(key));
    // Include the raw seed/hosted history and withdrawals, not just the window shown publicly.
    const news = [...readPublishedNews(publishedNews), ...readPublishedNews({version:1, articles:value.hostedNews??[]}),
      ...readWithdrawals(value.newsWithdrawals).map(x=>x.article), ...queuedNews(value).map(x=>x.draft)];
    const active = normalizeConfig(value).editorialDraft;
    if(active)news.push(active);
    news.forEach(x=>add({id:x.id,href:x.href}));
    const resources=readPublishedResources(publishedResources);
    for(const v of resources.videos as ((typeof resources.videos)[number]&{source?:string})[])add(v.source?{href:v.source,videoId:/^[A-Za-z0-9_-]{11}$/.test(v.id)?v.id:undefined}:{videoId:v.id});
    const addedBooks=(resources as typeof resources&{books?:{id:string;title:string;author:string;source:string;edition?:string;isbn?:string}[]}).books??[];
    for(const book of addedBooks)add({id:book.id,href:book.source,originalTitle:book.title,author:book.author,edition:book.edition,isbn:book.isbn});
    for(const book of resources.translations)add({id:book.id,href:book.source,originalTitle:book.work,author:book.author});
    // Legacy homepage resources have no manifest record; they still participate in duplicate prevention.
    for(const id of ['LPZh9BOjkQs','JP7ITIXGpHk','aircAruvnKk'])add({videoId:id});
    for(const book of [
      {href:'https://www.statlearning.com/',originalTitle:'An Introduction to Statistical Learning',author:'James, Witten, Hastie, Tibshirani & Taylor (Python edition)'},
      {href:'https://d2l.ai/',originalTitle:'Dive into Deep Learning',author:'Aston Zhang et al.'},
      {href:'https://www.deeplearningbook.org/',originalTitle:'Deep Learning',author:'Ian Goodfellow, Yoshua Bengio & Aaron Courville'}])add(book);
    if(value.resourceDrafts!==undefined){
      if(!Array.isArray(value.resourceDrafts))throw Error('Invalid legacy resources');
      for(const raw of value.resourceDrafts){const item=validateAdminResourceDraft(raw);if(!item)throw Error('Invalid legacy resource');add({id:item.id,href:item.source});}
    }
    return [...reserved];
  }
  const batchEnabled=()=>!hostedFunction||process.env.VERCEL_ENV!=='preview';
  router.get('/batches',storageRoute(async(_req,res)=>{
    if(!storage)return res.status(503).json({error:'Hosted editorial storage required'});
    const {value,row}=await readStored();
    res.json({revision:row??0,batches:readSavedBatches(value.editorialBatches),enabled:batchEnabled()});
  }));
  router.post('/batches',json({limit:'192kb'}),storageRoute(async(req,res)=>{
    if(!storage)return res.status(503).json({error:'Hosted editorial storage required'});
    if(!batchEnabled())return res.status(403).json({error:'Preview editorial writes are disabled'});
    const body=req.body;
    if(!body||typeof body!=='object'||Array.isArray(body)||body.confirm!==true||!Number.isSafeInteger(body.revision)||body.revision<0)
      return res.status(400).json({error:'Explicit batch confirmation and revision required'});
    const fields:Record<string,string[]>={import:['action','confirm','revision','batch'],approve:['action','confirm','revision','batchId','ids'],edit:['action','confirm','revision','batchId','item']};
    const keys=typeof body.action==='string'&&Object.prototype.hasOwnProperty.call(fields,body.action)?fields[body.action]:undefined;
    if(!keys||Object.keys(body).length!==keys.length||!keys.every(k=>Object.prototype.hasOwnProperty.call(body,k)))return res.status(400).json({error:'Invalid batch action'});
    const {value,row}=await readStored();
    if(body.revision!==(row??0))return res.status(409).json({error:'Batch changed; reload and review again'});
    const current=readSavedBatches(value.editorialBatches);
    let batches:SavedBatch[];
    if(body.action==='import'){
      let batch;try{batch=readEditorialBatch(body.batch);}catch{return res.status(400).json({error:'Invalid batch'});}
      if(current.length>=BATCH_LIMIT||current.some(x=>x.batch.batchId===batch.batchId))return res.status(409).json({error:'Batch already exists or catalog capacity reached'});
      try{assertNoBatchDuplicates(batch.items,[...batchReservations(value),...current.flatMap(x=>x.batch.items.flatMap(batchIdentity))]);}
      catch{return res.status(409).json({error:'Batch conflicts with an existing draft or published resource'});}
      batches=[{batch,approvedIds:[]},...current];
    } else {
      const target=current.find(x=>x.batch.batchId===body.batchId);
      if(!target)return res.status(409).json({error:'Batch not found'});
      if(body.action==='approve'){
        if(!Array.isArray(body.ids)||!body.ids.length||body.ids.length>30||new Set(body.ids).size!==body.ids.length||body.ids.some((id:unknown)=>!target.batch.items.some(x=>x.id===id)))return res.status(400).json({error:'Invalid selected draft IDs'});
        const selected=target.batch.items.filter(x=>body.ids.includes(x.id));
        try{assertNoBatchDuplicates(selected,batchReservations(value));}catch{return res.status(409).json({error:'Selected draft conflicts with an existing draft or publication'});}
        const approved=new Set([...target.approvedIds,...body.ids]);
        batches=current.map(x=>x===target?{...x,approvedIds:x.batch.items.filter(i=>approved.has(i.id)).map(i=>i.id)}:x);
      } else {
        let item;try{item=readBatchItem(body.item);}catch{return res.status(400).json({error:'Invalid edited draft'});}
        const previous=target.batch.items.find(x=>x.id===item.id);
        if(!previous||previous.kind!==item.kind)return res.status(409).json({error:'Stable draft ID or category changed'});
        try{assertNoBatchDuplicates([item],[...batchReservations(value),...current.flatMap(x=>x.batch.items.filter(i=>i.id!==item.id).flatMap(batchIdentity))]);}
        catch{return res.status(409).json({error:'Edited draft conflicts with an existing draft or publication'});}
        const changed=JSON.stringify(item)!==JSON.stringify(previous);
        batches=current.map(x=>x===target?{batch:{...x.batch,items:x.batch.items.map(i=>i.id===item.id?item:i)},approvedIds:changed?x.approvedIds.filter(id=>id!==item.id):x.approvedIds}:x);
      }
    }
    try{batches=readSavedBatches(batches);}catch{return res.status(409).json({error:'Batch catalog capacity or validation exceeded'});}
    if(JSON.stringify(batches)===JSON.stringify(current))return res.json({revision:row??0,batches,enabled:true});
    if(!await writeStored(row,{...value,editorialBatches:batches}))return res.status(409).json({error:'Batch changed; reload and review again'});
    res.json({revision:(row??0)+1,batches,enabled:true});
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
    const current = editorialState(durable.value);
    const { settingsExpectedRevision, editorialExpectedRevision } = req.body as SiteConfig & {settingsExpectedRevision?:unknown;editorialExpectedRevision?:unknown};
    if (settingsExpectedRevision !== undefined && settingsExpectedRevision !== (durable.row ?? 0)) {
      return res.status(409).json({error:'Settings changed; refresh before saving'});
    }
    if (editorialExpectedRevision !== undefined && editorialExpectedRevision !== current.revision) {
      return res.status(409).json({ error: 'Draft was replaced; refresh before saving' });
    }
    if (req.body.editorialDraft !== undefined && hostedFunction && process.env.VERCEL_ENV === 'preview'
      && JSON.stringify(req.body.editorialDraft) !== JSON.stringify(previous.editorialDraft)) {
      return res.status(403).json({ error: 'Preview editorial writes are disabled' });
    }
    let nextConfig: SiteConfig;
    try {
      nextConfig = normalizeConfig({ ...req.body, ...(editorialExpectedRevision !== undefined ? previous : {}), editorialDraft: req.body.editorialDraft ?? previous.editorialDraft });
      if (req.body.editorialDraft !== undefined) {
        nextConfig.editorialDraft = readNewsDraft(req.body.editorialDraft, { version: 1, articles: [] });
      }
      if (nextConfig.editorialDraft && JSON.stringify(nextConfig.editorialDraft) !== JSON.stringify(previous.editorialDraft)) {
        readNewsDraft(nextConfig.editorialDraft, { version: 1,
          articles: archive(durable.value).articles });
        const draft = nextConfig.editorialDraft;
        const key = (href: string) => href.replace(/\/+$/, '');
        if (current.queue.some(entry => entry.draft.id === draft.id || key(entry.draft.href) === key(draft.href))
          || (!current.draft && current.queue.length >= QUEUE_LIMIT)) throw Error('Draft queue conflict');
        if (isWithdrawn(nextConfig.editorialDraft, readWithdrawals(durable.value.newsWithdrawals))) {
          throw Error('Draft has already been withdrawn');
        }
      }
    } catch { return res.status(400).json({ error: 'Invalid or duplicate news draft' }); }
    const changed = JSON.stringify(previous.editorialDraft) !== JSON.stringify(nextConfig.editorialDraft);
    if (storage) {
      const progress = changed ? {
        draftRevision: Math.max(durable.row ?? 0, durable.value.draftRevision ?? 0, current.revision, ...current.queue.map(x=>x.revision)) + 1,
        approvalRevision: undefined,
      } : {};
      const previousSettings = settingsSnapshot(durable.value);
      const nextSettings = settingsSnapshot(nextConfig);
      if (hostedFunction && process.env.VERCEL_ENV === 'preview' && JSON.stringify(previousSettings) !== JSON.stringify(nextSettings)) {
        return res.status(403).json({error:'Preview settings writes are disabled'});
      }
      const history = recordSettingsChange(readSettingsHistory(durable.value.settingsHistory), previousSettings, nextSettings,
        {id:randomUUID(),at:new Date().toISOString(),kind:'save'});
      const saved = await writeStored(durable.row, { ...durable.value, ...nextConfig, ...progress, settingsHistory:history });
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

  router.get('/settings/history', storageRoute(async (_req,res)=>{
    if (!storage) return res.status(503).json({error:'Hosted settings storage required'});
    const { value, row } = await readStored();
    res.json({revision:row??0, entries:readSettingsHistory(value.settingsHistory)});
  }));
  router.post('/settings/restore', storageRoute(async (req,res)=>{
    if (!storage) return res.status(503).json({error:'Hosted settings storage required'});
    if (hostedFunction && process.env.VERCEL_ENV === 'preview') return res.status(403).json({ error: 'Preview settings writes are disabled' });
    const { id, revision } = req.body ?? {};
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(id) || !Number.isSafeInteger(revision) || revision<0)
      return res.status(400).json({error:'Invalid settings restore'});
    const { value,row } = await readStored();
    const history = readSettingsHistory(value.settingsHistory);
    if (revision!==(row??0)) return res.status(409).json({error:'Settings changed; refresh before restoring'});
    const target = findRestoreSnapshot(history,id);
    if (!target) return res.status(409).json({error:'Settings history entry unavailable'});
    const before = settingsSnapshot(value);
    if (JSON.stringify(before)===JSON.stringify(target)) return res.json({revision,entries:history,config:normalizeConfig(value)});
    const entries = recordSettingsChange(history,before,target,{id:randomUUID(),at:new Date().toISOString(),kind:'restore',restoredFrom:id});
    const next = {...value,...target,settingsHistory:entries};
    if (!await writeStored(row,next)) return res.status(409).json({error:'Settings changed; refresh before restoring'});
    res.json({revision:revision+1,entries,config:normalizeConfig(next)});
  }));

  function adminWorkspace(value: StoredConfig) {
    const courses = Array.isArray(value.courseDrafts) ? value.courseDrafts : [];
    const resources = Array.isArray(value.resourceDrafts) ? value.resourceDrafts : [];
    return { courses, resources };
  }
  // Only administrator-owned settings and drafts. Never serialize the stored row, auth
  // secrets, visitor vault, activity logs, public archive or approval state.
  function backupFrom(value:StoredConfig):AdminBackup {
    const current=editorialState(value);
    if((value.editorialDraft!==undefined&&!current.draft)||
      (value.courseDrafts!==undefined&&!Array.isArray(value.courseDrafts))||
      (value.resourceDrafts!==undefined&&!Array.isArray(value.resourceDrafts)))throw Error('Invalid stored drafts');
    const workspace=adminWorkspace(value);
    return readAdminBackup({format:'intil-admin-backup',version:1,exportedAt:new Date().toISOString(),
      settings:settingsSnapshot(value),courses:workspace.courses,resources:workspace.resources,
      news:[...(current.draft?[current.draft]:[]),...current.queue.map(x=>x.draft)],
      batches:readSavedBatches(value.editorialBatches).map(x=>x.batch)});
  }
  const backupEnabled=()=>!hostedFunction||process.env.VERCEL_ENV!=='preview';
  router.get('/backup',storageRoute(async(_req,res)=>{
    if(!storage)return res.status(503).json({error:'Hosted admin storage required'});
    const {value}=await readStored();
    res.json(backupFrom(value));
  }));
  // Plan a single atomic merge. Conflict => no write; no deletion, no publishing,
  // no restoring approval flags or revision counters from files.
  function planBackup(value:StoredConfig,row:number|null|undefined,backup:AdminBackup,restoreSettings:boolean) {
    const current=backupFrom(value), next:StoredConfig={...value};
    const added={courses:0,resources:0,news:0,batches:0};
    const content=(x:{updatedAt?:string})=>{const {updatedAt:_ignored,...fields}=x;return JSON.stringify(fields);};
    const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
    const merge=<T,>(existing:T[],incoming:T[],key:(x:T)=>unknown,same:(a:T,b:T)=>boolean,limit:number)=>{
      const result=[...existing];
      for(const item of incoming){
        const old=result.find(other=>key(other)===key(item));
        if(old){if(!same(old,item))throw Error('Conflicting draft');continue;}
        result.push(item);
      }
      if(result.length>limit)throw Error('Capacity exceeded');return result;
    };
    const courses=merge(current.courses,backup.courses,x=>x.lesson,(a,b)=>content(a)===content(b),32);
    added.courses=courses.length-current.courses.length;
    if(added.courses)next.courseDrafts=courses.sort((a,b)=>a.lesson-b.lesson);
    const resources=merge(current.resources,backup.resources,x=>x.id,(a,b)=>content(a)===content(b),16);
    added.resources=resources.length-current.resources.length;
    if(added.resources)next.resourceDrafts=resources;
    const news=merge<NewsDraft>(current.news,backup.news,x=>x.id,equal,QUEUE_LIMIT);
    added.news=news.length-current.news.length;
    const occupied=new Set(batchReservations(next));
    for(const item of readSavedBatches(value.editorialBatches))for(const key of item.batch.items.flatMap(batchIdentity))occupied.add(key);
    const state=editorialState(value);
    let newRevision=Math.max(row??0,value.draftRevision??0,state.revision,...state.queue.map(x=>x.revision));
    const queue=[...state.queue];
    for(const item of news.slice(current.news.length)){
      readNewsDraft(item,archive(value));
      if(isWithdrawn(item,readWithdrawals(value.newsWithdrawals)))throw Error('Withdrawn article');
      const identities=existingIdentity({id:item.id,href:item.href});
      if(identities.some(key=>occupied.has(key)))throw Error('Duplicate news source');
      identities.forEach(key=>occupied.add(key));
      const revision=++newRevision;
      if(!next.editorialDraft){next.editorialDraft=item;next.draftRevision=revision;delete next.approvalRevision;}
      else queue.push({draft:item,revision,approved:false});
    }
    if(added.news)next.queuedNews=queue;
    const batches=merge<AdminBackup['batches'][number]>(current.batches,backup.batches,x=>x.batchId,equal,BATCH_LIMIT);
    added.batches=batches.length-current.batches.length;
    const newBatches=batches.slice(current.batches.length);
    assertNoBatchDuplicates(newBatches.flatMap(x=>x.items),occupied);
    if(added.batches)next.editorialBatches=readSavedBatches([...readSavedBatches(value.editorialBatches),...newBatches.map(batch=>({batch,approvedIds:[]}))]);
    const settingsChanged=restoreSettings&&!equal(current.settings,backup.settings);
    if(settingsChanged){
      Object.assign(next,backup.settings);
      next.settingsHistory=recordSettingsChange(readSettingsHistory(value.settingsHistory),current.settings,backup.settings,{id:randomUUID(),at:new Date().toISOString(),kind:'save'});
    }
    const proof=tokenDigest(JSON.stringify({backup,restoreSettings,revision:row??0}));
    const preview:AdminBackupPreview={revision:row??0,proof,enabled:backupEnabled(),settingsChanged,settings:backup.settings,added};
    return {next,preview,changed:settingsChanged||Object.values(added).some(n=>n>0)};
  }
  const backupJson=json({limit:'2mb'});
  router.post('/backup/preview',backupJson,storageRoute(async(req,res)=>{
    if(!storage)return res.status(503).json({error:'Hosted admin storage required'});
    if(typeof req.body?.restoreSettings!=='boolean'||Object.keys(req.body??{}).length!==2)return res.status(400).json({error:'Invalid backup preview'});
    let backup;try{backup=readAdminBackup(req.body.backup);}catch{return res.status(400).json({error:'Invalid backup'});}
    const {value,row}=await readStored();
    try{res.json(planBackup(value,row,backup,req.body.restoreSettings).preview);}
    catch{return res.status(409).json({error:'Backup conflicts with current records or capacity'});}
  }));
  router.post('/backup/restore',backupJson,storageRoute(async(req,res)=>{
    if(!storage)return res.status(503).json({error:'Hosted admin storage required'});
    if(!backupEnabled())return res.status(403).json({error:'Preview writes disabled'});
    const body=req.body;
    if(body?.confirm!==true||typeof body.restoreSettings!=='boolean'||!Number.isSafeInteger(body.revision)||body.revision<0||typeof body.proof!=='string'||! /^[a-f0-9]{64}$/.test(body.proof)||Object.keys(body).length!==5)
      return res.status(400).json({error:'Explicit confirmation and revision required'});
    let backup;try{backup=readAdminBackup(body.backup);}catch{return res.status(400).json({error:'Invalid backup'});}
    const {value,row}=await readStored();
    if(body.revision!==(row??0))return res.status(409).json({error:'Records changed; review again'});
    let plan;try{plan=planBackup(value,row,backup,body.restoreSettings);}catch{return res.status(409).json({error:'Backup conflicts with current records or capacity'});}
    if(!timingSafeEqual(Buffer.from(body.proof,'hex'),Buffer.from(plan.preview.proof,'hex')))return res.status(409).json({error:'Backup preview differs; review again'});
    if(plan.changed&&!await writeStored(row,plan.next))return res.status(409).json({error:'Records changed; review again'});
    res.json({saved:true,changed:plan.changed,publication:false});
  }));

  const cleanText = (raw: unknown, limit: number): raw is string =>
    typeof raw === 'string' && raw === raw.trim() && raw.length > 0 && raw.length <= limit && !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw);
  const validLesson = (number: unknown): number is number => typeof number === 'number' && Number.isInteger(number) && number >= 1 && number <= 32;
  router.get('/workspace', storageRoute(async (_req, res) => {
    if (!storage) return res.status(503).json({ error: 'Hosted editorial storage required' });
    const { value } = await readStored();
    res.json(adminWorkspace(value));
  }));
  router.put('/workspace', storageRoute(async (req, res) => {
    if (!storage) return res.status(503).json({ error: 'Hosted editorial storage required' });
    if (hostedFunction && process.env.VERCEL_ENV === 'preview') return res.status(403).json({ error: 'Preview editorial writes are disabled' });
    const { kind, draft } = req.body ?? {};
    if (!draft || typeof draft !== 'object' || Array.isArray(draft) || !validLesson(draft.lesson)
      || !cleanText(draft.title, 180)) return res.status(400).json({ error: 'Invalid private draft' });
    const { row, value } = await readStored();
    const data = adminWorkspace(value);
    const updatedAt = new Date().toISOString();
    let next = { ...value };
    if (kind === 'course' && cleanText(draft.example, 4000)) {
      next = { ...next, courseDrafts: [
        ...data.courses.filter(x=>x.lesson!==draft.lesson),
        { lesson:draft.lesson, title:draft.title, example:draft.example, updatedAt },
      ].sort((a,b)=>a.lesson-b.lesson) };
    } else if (kind === 'resource') {
      const clean = validateAdminResourceDraft(draft);
      if (!clean) return res.status(400).json({error:'Invalid original source or private resource'});
      const others = data.resources.filter(item=>item.id!==clean.id);
      if (others.length >= 16 || data.resources.some(item=>item.id===clean.id&&item.kind!==clean.kind))
        return res.status(409).json({error:'Private resource catalog is full or ID belongs to another type'});
      next = {...next,resourceDrafts:[...others,{...clean,updatedAt}]};
    } else return res.status(400).json({ error: 'Invalid private draft' });
    if (!await writeStored(row,next)) return res.status(409).json({ error: 'Private workspace changed; refresh and try again' });
    res.json(adminWorkspace(next));
  }));

  router.post('/editorial/queue', storageRoute(async (req, res) => {
    if (!storage) return res.status(503).json({ error: 'Hosted editorial storage required' });
    if (hostedFunction && process.env.VERCEL_ENV === 'preview') return res.status(403).json({ error: 'Preview editorial writes are disabled' });
    const { action, id, revision } = req.body ?? {};
    if (!['new','select'].includes(action) || !Number.isSafeInteger(revision) || revision < 0
      || (action === 'select' && (typeof id !== 'string' || !/^news-[a-z0-9-]{1,65}$/.test(id)))) {
      return res.status(400).json({ error: 'Invalid queue action' });
    }
    const { row, value } = await readStored();
    const state = editorialState(value);
    if (state.revision !== revision) return res.status(409).json({ error: 'Draft changed; refresh and review again' });
    const queue = [...state.queue];
    const selected = action === 'select' ? queue.findIndex(item => item.draft.id === id) : -1;
    if (action === 'select' && selected < 0) return res.status(409).json({ error: 'Draft is no longer in the queue' });
    if (action === 'new' && !state.draft) return res.json(state);
    if (action === 'new' && queue.length + Number(Boolean(state.draft)) >= QUEUE_LIMIT)
      return res.status(409).json({ error: 'Private draft queue is full' });
    const next = { ...value };
    const item = selected >= 0 ? queue.splice(selected, 1)[0] : undefined;
    if (state.draft) queue.push({draft:state.draft,revision:state.revision,approved:state.approved});
    next.queuedNews = queue;
    if (item) {
      next.editorialDraft = item.draft;
      next.draftRevision = item.revision;
      next.approvalRevision = item.approved ? item.revision : undefined;
    } else {
      delete next.editorialDraft;
      delete next.approvalRevision;
    }
    if (!await writeStored(row, next)) return res.status(409).json({ error: 'Draft changed; refresh and review again' });
    res.json(editorialState(next));
  }));

  router.get('/editorial/history', storageRoute(async (_req, res) => {
    if (!storage) return res.status(503).json({ error: 'Hosted editorial storage required' });
    const { value } = await readStored();
    res.json({ entries: historyEntries(archive(value).articles, readWithdrawals(value.newsWithdrawals)) });
  }));

  router.post('/editorial/withdraw', storageRoute(async (req, res) => {
    if (!storage) return res.status(503).json({ error: 'Hosted editorial storage required' });
    if (hostedFunction && process.env.VERCEL_ENV === 'preview') return res.status(403).json({ error: 'Preview editorial writes are disabled' });
    if (req.body?.destination !== 'website') return res.status(400).json({ error: 'Invalid editorial destination' });
    let expected: Article;
    try { [expected] = readPublishedNews({ version: 1, articles: [req.body.article] }); }
    catch { return res.status(400).json({ error: 'Invalid expected article' }); }
    const { row, value } = await readStored();
    const withdrawn = readWithdrawals(value.newsWithdrawals);
    const existing = withdrawn.find(item => item.article.id === expected.id);
    const equal = (article: Article) => JSON.stringify(article) === JSON.stringify(expected);
    if (existing && equal(existing.article)) return res.json(historyEntries([], [existing])[0]);
    const target = archive(value).articles.find(item => item.id === expected.id);
    if (!target || !equal(target)) return res.status(409).json({ error: 'Publication changed; refresh and review again' });
    if (withdrawn.length >= WITHDRAWAL_LIMIT) return res.status(409).json({ error: 'Withdrawal history capacity reached' });
    const timestamp = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    if (timestamp < target.publishedAt) return res.status(409).json({ error: 'Invalid withdrawal time' });
    const record = { article: target, withdrawnAt: timestamp };
    const next = {
      ...value,
      hostedNews: (value.hostedNews ?? []).filter(item => !isWithdrawn(item, [record])),
      newsWithdrawals: [...withdrawn, record],
    };
    if (!await writeStored(row, next)) return res.status(409).json({ error: 'Publication changed; refresh and review again' });
    res.json(historyEntries([], [record])[0]);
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
      if (!archive(value).articles.some(item => item.id === value.lastPublished?.id)) {
        return res.status(409).json({ error: 'Publication is no longer live' });
      }
      return res.json(current);
    }
    if (!current.draft || current.revision !== revision || (action === 'publish' && !current.approved)) {
      return res.status(409).json({ error: 'Draft changed or lacks approval' });
    }
    let candidate;
    const published = archive(value);
    try { candidate = readNewsDraft(current.draft, published); }
    catch { return res.status(409).json({ error: 'Draft conflicts with an existing publication' }); }
    if (isWithdrawn(candidate, readWithdrawals(value.newsWithdrawals))) {
      return res.status(409).json({ error: 'Draft conflicts with a withdrawn publication' });
    }
    const next = { ...value };
    if (action === 'approve') {
      if (current.approved) return res.json(current);
      next.draftRevision = revision;
      next.approvalRevision = revision;
    } else {
      if (published.articles.length >= NEWS_ARCHIVE_LIMIT || (value.hostedNews?.length ?? 0) >= NEWS_ARCHIVE_LIMIT) {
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
