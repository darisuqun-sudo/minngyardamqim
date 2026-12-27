import { feedbackEnabled, validFeedback, feedbackReceiptPattern } from '../src/feedback';
import { createHash, createHmac } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { isIP } from 'node:net';
import { Router, json, type Request, type RequestHandler, type Response } from 'express';
import { normalizeVisitorUsername, normalizeVisitorEmail, validateVisitorCredentials, validateVisitorEmailCredentials, type VisitorAccount } from '../src/visitorAccount';
import { createSupabaseStore, getSupabaseProjectUrl, type SupabaseStore } from './supabaseStore';
import { authClientBucketIdentity, isAllowedAuthOrigin } from './authRequestSecurity';

const visitorCookie = 'intil_visitor_session';

interface ProviderUser {
  id?: string;
  email?: string;
  email_confirmed_at?: string|null;
  role?: string;
  app_metadata?: { intil_username?: string; intil_visitor_email?: boolean };
}

interface ProviderReply extends ProviderUser {
  code?: string;
  error_code?: string;
  user?: ProviderUser;
  access_token?: string;
  expires_in?: number;
  session?: unknown;
}

function readToken(req: Request) {
  return req.headers.cookie?.match(/(?:^|;\s*)intil_visitor_session=([\w-]+\.[\w-]+\.[\w-]+)(?:;|$)/)?.[1];
}

function cookieOptions(req: Request) {
  return { httpOnly: true, secure: req.secure || process.env.VERCEL === '1' || process.env.VERCEL === 'true' || process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/api/account' };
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

  const verifiedEmailEnabled=process.env.VISITOR_VERIFIED_EMAIL_ENABLED==='1';
  function providerAddress(username: string) {
    // Compatibility only: do not change the legacy non-deliverable identity.
    const id=createHmac('sha256',identityKey!).update(`intil:visitor:${username}`).digest('hex').slice(0,48);
    return `${id}@visitors.intil.invalid`;
  }
  const verifiedVisitorEmail=(user?:ProviderUser)=>{
    const email=user?.email;
    return user?.role==='authenticated'&&typeof email==='string'&&normalizeVisitorEmail(email)===email&&
      !email.endsWith('@visitors.intil.invalid')&&typeof user.email_confirmed_at==='string'&&
      Number.isFinite(Date.parse(user.email_confirmed_at))&&user.app_metadata?.intil_username===undefined;
  };
  function publicAccount(user?:ProviderUser):VisitorAccount|null{
    if(user?.role!=='authenticated')return null;
    if(user.app_metadata?.intil_visitor_email===true){
      return verifiedVisitorEmail(user)?{username:user.email!,email:user.email!}:null;
    }
    const username=user.app_metadata?.intil_username;
    if(typeof username!=='string'||username!==normalizeVisitorUsername(username)||user.email!==providerAddress(username))return null;
    return {username};
  }
  async function provider(path: string, req: Request, body?: object, token?: string, method = body ? 'POST' : 'GET',forwardIp=true) {
    const headers = new Headers({ apikey: secret!, 'User-Agent': 'intil-visitor-accounts' });
    if (body) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (forwardIp && req.ip && isIP(req.ip)) headers.set('Sb-Forwarded-For', req.ip);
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

  router.use((req, res, next) => {
    res.set('Cache-Control','no-store');
    if (!isAllowedAuthOrigin(req)) return res.status(403).json({ code: 'unavailable' });
    next();
  });

  router.get('/session', asyncRoute(async (req, res) => {
    const token = readToken(req);
    if (!configured || !token) return res.json({ configured, account: null });
    if(!hasScopedSession(token)){res.clearCookie(visitorCookie,cookieOptions(req));return res.json({configured,account:null});}
    const { response, result } = await provider('user', req, undefined, token);
    if (!response.ok && response.status !== 401 && response.status !== 403) throw new Error('Session check unavailable');
    const account = response.ok && result ? publicAccount(result) : null;
    if (!account) res.clearCookie(visitorCookie, cookieOptions(req));
    res.json({ configured, account });
  }));

  // This key opens data encrypted locally in the browser, never server-side
  // workspace contents. Bind it to the verified immutable auth user UUID.
  router.get('/vault', asyncRoute(async (req, res) => {
    res.set('Cache-Control','no-store');
    const token=readToken(req);
    if(!configured&&token)return res.status(503).json({code:'unavailable'});
    if(!configured||!token)return res.json({configured,account:null});
    if(!hasScopedSession(token)){res.clearCookie(visitorCookie,cookieOptions(req));return res.json({configured,account:null});}
    const {response,result}=await provider('user',req,undefined,token);
    if(!response.ok && response.status!==401 && response.status!==403)throw Error('Session unavailable');
    const account=response.ok&&result?publicAccount(result):null;
    if(!account){res.clearCookie(visitorCookie,cookieOptions(req));return res.json({configured,account:null})}
    const userId=result?.id;
    if(typeof userId!=='string'||userId==='00000000-0000-0000-0000-000000000000'||!(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(userId)))throw Error('Invalid auth identity');
    const derive=(purpose:string)=>createHmac('sha256',Buffer.from(identityKey!,'hex')).update('intil:vault:v1:'+purpose+':'+userId.toLowerCase()).digest('hex');
    return res.json({configured,account,vault:{scope:derive('scope'),key:derive('aes-gcm')}});
  }));

  // Do not read vault/workspace data for feedback. Only validate the existing
  // scoped visitor cookie with the provider; neither email nor IP is passed
  // to the feedback store, and the auth-provider call does not forward IP.
  async function feedbackIdentity(req:Request):Promise<string|undefined>{
    const token=readToken(req);
    if(!token||!hasScopedSession(token))return;
    const {response,result}=await provider('user',req,undefined,token,'GET',false);
    if(!response.ok&&response.status!==401&&response.status!==403)throw Error('Session unavailable');
    if(!response.ok||!result||!publicAccount(result))return;
    const id=result.id;
    if(typeof id!=='string'||id==='00000000-0000-0000-0000-000000000000'||!(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)))throw Error('Invalid auth identity');
    return id.toLowerCase();
  }
  router.get('/feedback/status',asyncRoute(async(req,res)=>{
    if(!feedbackEnabled()||!configured)return res.status(503).json({code:'unavailable'});
    return res.json({signedIn:Boolean(await feedbackIdentity(req))});
  }));
  router.post('/feedback',(req,res,next)=>{
    if(!feedbackEnabled()||!configured)return res.status(503).json({code:'unavailable'});
    if(!req.is('application/json')||!['','identity'].includes((req.get('content-encoding')??'').trim().toLowerCase()))
      return res.status(415).json({code:'invalid'});
    if(!readToken(req))return res.status(401).json({code:'sign_in_required'});
    next();
  },json({limit:'8kb',inflate:false}),asyncRoute(async(req,res)=>{
    const nonce=req.get('x-feedback-attempt');
    if(!validFeedback(req.body)||typeof nonce!=='string'||!/^[a-f0-9]{32}$/.test(nonce))
      return res.status(400).json({code:'invalid'});
    const id=await feedbackIdentity(req);
    if(!id)return res.status(401).json({code:'sign_in_required'});
    const keyed=(value:string)=>createHmac('sha256',Buffer.from(identityKey!,'hex')).update(value).digest('hex');
    // Daily pseudonym, not stored on the feedback row. The DB atomically
    // enforces 3/account and 100/site per UTC day independently of AI.
    const bucket=keyed('intil:feedback:account:'+id+':'+new Date().toISOString().slice(0,10));
    // Nonce remains unchanged on manual retry of the same preview. No user
    // identifier in the receipt, nor does the nonce grant access to records.
    const receipt=keyed('intil:feedback:receipt:'+nonce).slice(0,32);
    const {category,location,message}=req.body;
    const result=await storage.submitFeedback(receipt,bucket,category,location,message) as Record<string,unknown>;
    if(result?.kind==='accepted'&&result.receipt===receipt&&feedbackReceiptPattern.test(receipt))
      return res.status(201).json({receipt});
    if(result?.kind==='limited'&&Number.isInteger(result.retryAfter as number)&&(result.retryAfter as number)>0&&(result.retryAfter as number)<=86400)
      return res.set('Retry-After',String(result.retryAfter)).status(429).json({code:'rate_limited'});
    if(result?.kind==='full')return res.status(503).json({code:'inbox_full'});
    if(result?.kind==='conflict')return res.status(409).json({code:'conflict'});
    throw Error('Invalid feedback storage receipt');
  }));
  router.use(json({ limit: '2kb' }));

  const identityBucket=(action:string,identifier:string)=>createHmac('sha256',identityKey!).update(`intil:visitor:${action==='login'?'login-account':action==='confirm'||action==='reset'?'verify:'+action:'mail'}:${identifier}`).digest('hex');
  async function admit(req:Request,res:Response,action:string,email?:string){
    // Shared distributed IP throttling; mail sends also use a keyed opaque
    // per-address bucket so one recipient cannot be repeatedly targeted.
    const ip=authClientBucketIdentity(req);
    if(!ip){res.status(503).json({code:'unavailable'});return false;}
    const buckets=[createHash('sha256').update(`intil:visitor:${action}:${ip}`).digest('hex')];
    if(email)buckets.push(identityBucket(action,email));
    for(const bucket of buckets){
      const retry=await storage.takeLoginAttempt(bucket);
      if(!Number.isSafeInteger(retry)||retry<0)throw Error('Invalid rate guard');
      if(retry){res.setHeader('Retry-After',retry).status(429).json({code:'rate_limited'});return false}
    }
    return true;
  }
  function newEmail(raw:unknown){
    const email=typeof raw==='string'?normalizeVisitorEmail(raw):null;
    return email&&!email.endsWith('@visitors.intil.invalid')?email:null;
  }
  const validOtp=(token:unknown):token is string=>typeof token==='string'&&/^[0-9]{6,10}$/.test(token);
  const validToken=(token:unknown):token is string=>typeof token==='string'&&token.length<=3500&&/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token);
  function emailServiceReady(res:Response){
    if(configured&&verifiedEmailEnabled)return true;
    res.status(503).json({code:'email_unavailable'});return false;
  }
  function mailProviderResult(reply:Awaited<ReturnType<typeof provider>>,res:Response){
    if(reply.response.status===429){res.status(429).json({code:'rate_limited'});return false}
    if(reply.code==='weak_password'){res.status(400).json({code:'weak_password'});return false}
    if(!reply.response.ok){
      // Do not misrepresent SMTP failures or unexpected provider responses as delivery.
      res.status(503).json({code:'email_unavailable'});return false;
    }
    return true;
  }
  async function otpAccount(req:Request,email:string,otp:string,type:'email'|'recovery'){
    const verified=await provider('verify',req,{email,token:otp,type});
    const token=verified.result?.access_token;
    if(verified.response.status===429)return {code:'rate_limited' as const};
    if(verified.response.status>=500)throw Error('Verification unavailable');
    if(!verified.response.ok||!validToken(token)||!hasScopedSession(token))return {code:'invalid_code' as const};
    // Never trust claims from the request or decode an unverified JWT.
    const u=await provider('user',req,undefined,token);
    const user=u.result;
    if(u.response.status>=500)throw Error('Verification unavailable');
    if(!u.response.ok||!verifiedVisitorEmail(user)||user?.email!==email||typeof user.id!=='string'||!(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(user.id)))return {code:'invalid_code' as const};
    return {user,token};
  }
  async function markVerifiedVisitor(req:Request,user:ProviderUser,token:string){
    if(user.app_metadata?.intil_visitor_email===true)return;
    // Only after a provider-verified OTP establishes ownership, tag this UUID.
    // The admin update is scoped to one authenticated user.
    const mark=await provider('admin/users/'+encodeURIComponent(user.id!),req,{app_metadata:{intil_visitor_email:true}},undefined,'PUT');
    if(!mark.response.ok)throw Error('Visitor marker update failed');
    const check=await provider('user',req,undefined,token);
    if(!check.response.ok||check.result?.id!==user.id||publicAccount(check.result)?.email!==user.email)throw Error('Visitor marker not verified');
  }
  async function closeOtpSession(req:Request,token:string){
    try{await provider('logout?scope=local',req,undefined,token,'POST')}catch{/* temporary token is never returned */}
  }
  router.post('/register',asyncRoute(async(req,res)=>{
    if(!emailServiceReady(res))return;
    if(req.body?.username!==undefined)return res.status(400).json({code:'invalid_email'});
    const input=validateVisitorEmailCredentials(req.body?.email,req.body?.password,true);
    if('code' in input)return res.status(400).json({code:input.code});
    const email=newEmail(input.email);if(!email)return res.status(400).json({code:'invalid_email'});
    if(!await admit(req,res,'register',email))return;
    const created=await provider('signup',req,{email,password:input.password});
    if(!mailProviderResult(created,res))return;
    // A session at signup means provider confirmation is off. Fail closed.
    if(created.result?.access_token||created.result?.session)return res.status(503).json({code:'email_unavailable'});
    return res.status(202).json({confirmationRequired:true});
  }));
  router.post('/resend',asyncRoute(async(req,res)=>{
    if(!emailServiceReady(res))return;
    const email=newEmail(req.body?.email);if(!email)return res.status(400).json({code:'invalid_email'});
    if(!await admit(req,res,'resend',email))return;
    const sent=await provider('resend',req,{email,type:'signup'});
    if(!mailProviderResult(sent,res))return;
    return res.status(202).json({confirmationRequired:true});
  }));
  router.post('/confirm',asyncRoute(async(req,res)=>{
    if(!emailServiceReady(res))return;
    const email=newEmail(req.body?.email);if(!email||!validOtp(req.body?.code))return res.status(400).json({code:'invalid_code'});
    if(!await admit(req,res,'confirm',email))return;
    const proof=await otpAccount(req,email,req.body.code,'email');
    if('code' in proof)return res.status(proof.code==='rate_limited'?429:400).json({code:proof.code});
    try{await markVerifiedVisitor(req,proof.user,proof.token);return res.json({confirmed:true})}
    finally{await closeOtpSession(req,proof.token)}
  }));
  router.post('/recover',asyncRoute(async(req,res)=>{
    if(!emailServiceReady(res))return;
    const email=newEmail(req.body?.email);if(!email)return res.status(400).json({code:'invalid_email'});
    if(!await admit(req,res,'recover',email))return;
    const sent=await provider('recover',req,{email});
    if(!mailProviderResult(sent,res))return;
    return res.status(202).json({recoveryRequired:true});
  }));
  router.post('/reset',asyncRoute(async(req,res)=>{
    if(!emailServiceReady(res))return;
    const input=validateVisitorEmailCredentials(req.body?.email,req.body?.password,true);
    if('code' in input)return res.status(400).json({code:input.code});
    const email=newEmail(input.email);if(!email||!validOtp(req.body?.code))return res.status(400).json({code:'invalid_code'});
    if(!await admit(req,res,'reset',email))return;
    const proof=await otpAccount(req,email,req.body.code,'recovery');
    if('code' in proof)return res.status(proof.code==='rate_limited'?429:400).json({code:proof.code});
    try{
      const updated=await provider('user',req,{password:input.password},proof.token,'PUT');
      if(!updated.response.ok){
        // The recovery OTP was consumed by verification even if the password
        // update fails. Require a fresh recovery code, not a reused code.
        if(updated.code==='same_password')return res.status(400).json({code:'same_password'});
        if(updated.code==='weak_password')return res.status(400).json({code:'reset_weak_password'});
        return res.status(503).json({code:'reset_retry'});
      }
      // Verified recovery can also finish enrollment if a prior confirmation
      // marker update failed. It cannot enroll a legacy synthetic account.
      await markVerifiedVisitor(req,proof.user,proof.token);
      return res.json({reset:true});
    }finally{await closeOtpSession(req,proof.token)}
  }));
  router.post('/login',asyncRoute(async(req,res)=>{
    if(!configured)return res.status(503).json({code:'unavailable'});
    if(req.body?.email!==undefined&&req.body?.username!==undefined)return res.status(400).json({code:'invalid_input'});
    const legacy=req.body?.email===undefined&&req.body?.username!==undefined;
    const credentials=legacy?validateVisitorCredentials(req.body?.username,req.body?.password,false):validateVisitorEmailCredentials(req.body?.email,req.body?.password,false);
    if('code' in credentials)return res.status(400).json({code:credentials.code});
    const identifier='email' in credentials?newEmail(credentials.email):credentials.username;
    if(!identifier)return res.status(400).json({code:'invalid_email'});
    if(!await admit(req,res,'login',identifier))return;
    const email=legacy?providerAddress(identifier):identifier;
    const signedIn=await provider('token?grant_type=password',req,{email,password:credentials.password});
    if(signedIn.response.status===429)return res.status(429).json({code:'rate_limited'});
    if(signedIn.code==='email_not_confirmed')return res.status(401).json({code:'email_unconfirmed'});
    const {user,access_token:token,expires_in:expiresIn}=signedIn.result??{};
    const account=signedIn.response.ok?publicAccount(user):null;
    if(!account||account.username!==identifier||Boolean(account.email)===legacy||!validToken(token)||!hasScopedSession(token)||typeof expiresIn!=='number'||!Number.isSafeInteger(expiresIn)||expiresIn<=0){
      if(signedIn.response.ok&&validToken(token))await closeOtpSession(req,token);
      if(signedIn.code==='invalid_credentials'||signedIn.response.ok)return res.status(401).json({code:'invalid_credentials'});
      throw Error('Sign-in unavailable');
    }
    // Clear only the account-specific bucket after verified success. The IP
    // bucket remains bounded across attempts; an outage must not turn a
    // completed provider login into another password retry.
    try{await storage.clearLoginAttempts(identityBucket('login',identifier));}catch{/* expires at the normal 15-minute boundary */}
    res.cookie(visitorCookie,token,{...cookieOptions(req),maxAge:Math.min(expiresIn,3600)*1000});
    return res.json({configured,account});
  }));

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
