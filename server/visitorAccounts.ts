import { createHash, createHmac } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { isIP } from 'node:net';
import { Router, json, type Request, type RequestHandler, type Response } from 'express';
import { normalizeVisitorUsername, validateVisitorCredentials, type VisitorAccount } from '../src/visitorAccount';
import { createSupabaseStore, getSupabaseProjectUrl, type SupabaseStore } from './supabaseStore';

const visitorCookie = 'intil_visitor_session';

interface ProviderUser {
  id?: string;
  email?: string;
  role?: string;
  app_metadata?: { intil_username?: string };
}

interface ProviderReply extends ProviderUser {
  code?: string;
  error_code?: string;
  user?: ProviderUser;
  access_token?: string;
  expires_in?: number;
}

function readToken(req: Request) {
  return req.headers.cookie?.match(/(?:^|;\s*)intil_visitor_session=([\w-]+\.[\w-]+\.[\w-]+)(?:;|$)/)?.[1];
}

function cookieOptions(req: Request) {
  return { httpOnly: true, secure: req.secure, sameSite: 'lax' as const, path: '/api/account' };
}

function hasScopedSession(token: string) {
  if (token.length > 3500) return false;
  try {
    // This is a scope guard only. Supabase still authenticates the bearer and resolves its session.
    const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    const id: unknown = claims?.session_id;
    return typeof id === 'string' && id !== '00000000-0000-0000-0000-000000000000'
      && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
  } catch {
    return false;
  }
}

function asyncRoute(handler: (req: Request, res: Response) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch((error) => {
      if (res.headersSent) return next(error);
      res.status(503).json({ code: 'unavailable' });
    });
  };
}

export function createVisitorAccounts(storage: SupabaseStore = createSupabaseStore()) {
  const router = Router();
  const project = getSupabaseProjectUrl();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();
  const identityKey = process.env.VISITOR_IDENTITY_KEY?.trim();
  const configured = Boolean(storage.configured && project && /^[a-f0-9]{64}$/i.test(identityKey ?? ''));

  function providerAddress(username: string) {
    // Supabase receives a non-deliverable identifier. Visitors use only their username.
    const id = createHmac('sha256', identityKey!).update(`intil:visitor:${username}`).digest('hex').slice(0, 48);
    return `${id}@visitors.intil.invalid`;
  }

  function publicAccount(user?: ProviderUser): VisitorAccount | null {
    const username = user?.app_metadata?.intil_username;
    if (user?.role !== 'authenticated' || typeof username !== 'string' || !username
      || username !== normalizeVisitorUsername(username) || user.email !== providerAddress(username)) return null;
    return { username };
  }

  async function provider(path: string, req: Request, body?: object, token?: string, method = body ? 'POST' : 'GET') {
    const headers = new Headers({ apikey: secret!, 'User-Agent': 'intil-visitor-accounts' });
    if (body) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (req.ip && isIP(req.ip)) headers.set('Sb-Forwarded-For', req.ip);
    const response = await fetch(new URL(`/auth/v1/${path}`, project), {
      method, headers, body: body && JSON.stringify(body),
      redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(7000),
    }).catch((error: unknown) => {
      console.warn('Visitor authentication provider request failed', { endpoint: path });
      throw error;
    });
    const result = await response.json().catch(() => null) as ProviderReply | null;
    return { response, result, code: result?.error_code ?? result?.code };
  }

  router.get('/session', asyncRoute(async (req, res) => {
    const token = readToken(req);
    if (!configured || !token) return res.json({ configured, account: null });
    const { response, result } = await provider('user', req, undefined, token);
    if (!response.ok && response.status !== 401 && response.status !== 403) throw new Error('Session check unavailable');
    const account = response.ok && result ? publicAccount(result) : null;
    if (!account) res.clearCookie(visitorCookie, cookieOptions(req));
    res.json({ configured, account });
  }));

  router.use((req, res, next) => {
    const origin = req.get('origin');
    if (req.get('sec-fetch-site') === 'cross-site' || (origin && origin !== `${req.protocol}://${req.get('host')}`)) {
      return res.status(403).json({ code: 'unavailable' });
    }
    next();
  });
  // This key opens data encrypted locally in the browser, never server-side
  // workspace contents. Bind it to the verified immutable auth user UUID.
  router.get('/vault', asyncRoute(async (req, res) => {
    res.set('Cache-Control','no-store');
    const token=readToken(req);
    if(!configured&&token)return res.status(503).json({code:'unavailable'});
    if(!configured||!token)return res.json({configured,account:null});
    const {response,result}=await provider('user',req,undefined,token);
    if(!response.ok && response.status!==401 && response.status!==403)throw Error('Session unavailable');
    const account=response.ok&&result?publicAccount(result):null;
    if(!account){res.clearCookie(visitorCookie,cookieOptions(req));return res.json({configured,account:null})}
    const userId=result?.id;
    if(typeof userId!=='string'||userId==='00000000-0000-0000-0000-000000000000'||!(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(userId)))throw Error('Invalid auth identity');
    const derive=(purpose:string)=>createHmac('sha256',Buffer.from(identityKey!,'hex')).update('intil:vault:v1:'+purpose+':'+userId.toLowerCase()).digest('hex');
    return res.json({configured,account,vault:{scope:derive('scope'),key:derive('aes-gcm')}});
  }));

  router.use(json({ limit: '2kb' }));

  for (const action of ['register', 'login'] as const) {
    router.post(`/${action}`, asyncRoute(async (req, res) => {
      if (!configured) return res.status(503).json({ code: 'unavailable' });
      const registering = action === 'register';
      const credentials = validateVisitorCredentials(req.body?.username, req.body?.password, registering);
      if ('code' in credentials) return res.status(400).json({ code: credentials.code });
      const { username, password } = credentials;
      const bucket = createHash('sha256').update(`intil:visitor:${action}:${req.ip || 'unknown'}`).digest('hex');
      const retry = await storage.takeLoginAttempt(bucket).catch((error: unknown) => {
        console.warn('Visitor account attempt limit unavailable');
        throw error;
      });
      if (!Number.isSafeInteger(retry) || retry < 0) throw new Error('Invalid rate limit response');
      if (retry) return res.setHeader('Retry-After', retry).status(429).json({ code: 'rate_limited' });
      const email = providerAddress(username);
      if (registering) {
        const created = await provider('admin/users', req, {
          email, password, email_confirm: true, app_metadata: { intil_username: username },
        });
        if (created.code === 'email_exists' || created.code === 'user_already_exists') return res.status(409).json({ code: 'username_taken' });
        if (created.code === 'weak_password') return res.status(400).json({ code: 'weak_password' });
        if (created.response.status === 429) return res.status(429).json({ code: 'rate_limited' });
        if (!created.response.ok) {
          console.warn('Visitor account provider rejected registration', {
            status: created.response.status,
            code: /^[a-z_]{1,50}$/.test(created.code ?? '') ? created.code : undefined,
          });
          throw new Error('Account creation unavailable');
        }
      }
      const signedIn = await provider('token?grant_type=password', req, { email, password }).catch((error: unknown) => {
        if (!registering) throw error;
        return null;
      });
      const { user, access_token: token, expires_in: expiresIn } = signedIn?.result ?? {};
      const account = signedIn?.response.ok ? publicAccount(user) : null;
      if (!account || account.username !== username || typeof token !== 'string' || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)
        || token.length > 3500 || typeof expiresIn !== 'number' || !Number.isSafeInteger(expiresIn) || expiresIn <= 0) {
        if (registering) return res.status(201).json({ configured, account: null });
        if (signedIn?.response.status === 429) return res.status(429).json({ code: 'rate_limited' });
        if (signedIn?.code === 'invalid_credentials') return res.status(401).json({ code: 'invalid_credentials' });
        throw new Error('Sign-in unavailable');
      }
      res.cookie(visitorCookie, token, { ...cookieOptions(req), maxAge: Math.min(expiresIn, 3600) * 1000 });
      res.status(registering ? 201 : 200).json({ configured, account });
    }));
  }

  router.post('/logout', asyncRoute(async (req, res) => {
    const token = readToken(req);
    if (!configured || !token || !hasScopedSession(token)) {
      return res.status(configured ? 409 : 503).json({ code: 'logout_unconfirmed' });
    }

    try {
      const { response, code } = await provider('logout?scope=local', req, undefined, token, 'POST');
      const sessionMissing = (response.status === 401 || response.status === 403) && code === 'session_not_found';
      if (response.status === 204 || sessionMissing) {
        return res.clearCookie(visitorCookie, cookieOptions(req)).sendStatus(204);
      }
      if (response.status >= 400 && response.status < 500 && response.status !== 429) {
        return res.status(409).json({ code: 'logout_unconfirmed' });
      }
    } catch {
      // Preserve the cookie for retry when the provider outcome is uncertain.
    }
    return res.status(503).json({ code: 'logout_unconfirmed' });
  }));

  return router;
}
