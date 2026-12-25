import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {once} from 'node:events';
import express from 'express';
import {offlineFixtureEnv} from './offline-fixture-env.mjs';
import {authClientBucketIdentity,isAllowedAuthOrigin} from '../server/authRequestSecurity.ts';
import {createVisitorAccounts} from '../server/visitorAccounts.ts';
import {createSiteAdmin} from '../server/admin.ts';
offlineFixtureEnv();
Object.assign(process.env,{VERCEL:'1',VERCEL_ENV:'production',SUPABASE_URL:'http://127.0.0.1:43103',SUPABASE_SECRET_KEY:'sb_secret_fixture_only',VISITOR_IDENTITY_KEY:'cd'.repeat(32)});
const fake=(headers={},ip='127.0.0.1')=>({get:key=>headers[key],ip,protocol:'https'});
assert.equal(authClientBucketIdentity(fake({'x-forwarded-for':'::ffff:192.0.2.1'})),'192.0.2.1');
assert.equal(authClientBucketIdentity(fake({'x-forwarded-for':'2001:db8:0:1::123'})),authClientBucketIdentity(fake({'x-forwarded-for':'2001:0db8:0000:0001::999'})));
assert.notEqual(authClientBucketIdentity(fake({'x-forwarded-for':'2001:db8:0:1::123'})),authClientBucketIdentity(fake({'x-forwarded-for':'2001:db8:0:2::123'})));
for(const val of [undefined,'bad','192.0.2.1, 192.0.2.2','fe80::1%eth0'])assert.equal(authClientBucketIdentity(fake({'x-forwarded-for':val})),undefined);
assert.equal(isAllowedAuthOrigin(fake({host:'intil.example.invalid','sec-fetch-site':'same-origin',origin:'https://intil.example.invalid'})),true);
for(const headers of [{host:'intil.example.invalid','sec-fetch-site':'same-site'},{host:'intil.example.invalid','sec-fetch-site':'cross-site'},{host:'intil.example.invalid',origin:'https://other.example.invalid'}])assert.equal(isAllowedAuthOrigin(fake(headers)),false);
const account='fixture@example.invalid', key=process.env.VISITOR_IDENTITY_KEY;
const bucket=createHmac('sha256',key).update('intil:visitor:login-account:'+account).digest('hex');
let accountAttempts=0,providerCalls=0;
const buckets=[];
const storage={configured:true,takeLoginAttempt:async b=>{buckets.push(b);if(b===bucket)return accountAttempts++>=5?900:0;return 0},clearLoginAttempts:async()=>{}};
const native=globalThis.fetch;
globalThis.fetch=async (u,o)=>{assert.equal(new URL(u).origin,process.env.SUPABASE_URL);providerCalls++;return Response.json({code:'invalid_credentials'},{status:400})};
const adminPassword='private-fixture-admin-password';
process.env.ADMIN_PASSWORD=adminPassword;
const sessions=new Set(),adminAttempts=new Map();
let adminChecks=0;
const adminStore={configured:true,authenticateSession:async digest=>{adminChecks++;assert.match(digest,/^[a-f0-9]{64}$/);return sessions.has(digest)},saveSession:async(digest,prev)=>{if(prev)sessions.delete(prev);sessions.add(digest);return true},deleteSession:async digest=>sessions.delete(digest),takeLoginAttempt:async b=>{const n=adminAttempts.get(b)||0;if(n>=5)return 900;adminAttempts.set(b,n+1);return 0},clearLoginAttempts:async b=>adminAttempts.delete(b)};
const app=express();
app.use('/api/account',createVisitorAccounts(storage));
app.use('/api/admin',createSiteAdmin({storage:adminStore,hasGeminiKey:()=>false,testModel:async()=>{throw Error('not used')}}).router);
const server=app.listen(0,'127.0.0.1');await once(server,'listening');
try{
 const url='http://127.0.0.1:'+server.address().port+'/api/account/login';
 const login=(email,ip,extra={})=>native(url,{method:'POST',headers:{'content-type':'application/json','x-forwarded-for':ip,...extra},body:JSON.stringify({email,password:'bad-password'})});
 const invalid=await login(account,'192.0.2.1, 192.0.2.2');assert.equal(invalid.status,503);assert.equal(providerCalls,0);
 const cross=await login(account,'192.0.2.1',{'sec-fetch-site':'same-site'});assert.equal(cross.status,403);assert.equal(providerCalls,0);
 for(let i=1;i<=5;i++)assert.equal((await login(i%2?account:'FIXTURE@EXAMPLE.INVALID','192.0.2.'+i)).status,401);
 const blocked=await login(account,'192.0.2.6');assert.equal(blocked.status,429);assert.equal(blocked.headers.get('retry-after'),'900');assert.equal(providerCalls,5);
 assert.equal((await login('other@example.invalid','192.0.2.7')).status,401);assert.equal(providerCalls,6);
 assert.ok(buckets.every(b=>/^[a-f0-9]{64}$/.test(b)));assert.equal(buckets.filter(b=>b===bucket).length,6);
 const admin=async(route,method='GET',body,cookie,headers={})=>native(url.replace('/account/login','/admin/'+route),{method,headers:{'x-forwarded-for':'198.51.100.1',...headers,...(cookie?{cookie}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const session=async cookie=>(await (await admin('session','GET',undefined,cookie)).json()).authenticated;
 for(const route of ['overview','workspace','editorial','editorial/history','backup','bot-evidence','batches','settings/history']){
   const r=await admin(route);assert.equal(r.status,401);assert.equal(r.headers.get('cache-control'),'no-store');
 }
 for(const route of ['config','workspace','logout','test-model','ai-guard-readiness','source-check','bot-evidence','batches','settings/restore','backup/preview','backup/restore','editorial/queue','editorial/withdraw','editorial/approve','editorial/publish']){
   const r=await admin(route,['config','workspace'].includes(route)?'PUT':'POST',{});assert.equal(r.status,401,route);
 }
 assert.equal(await session('intil_visitor_session=not-admin'),false);assert.equal(adminChecks,0);
 for(let i=1;i<=5;i++)assert.equal((await admin('login','POST',{password:'incorrect'},undefined,{'x-forwarded-for':'2001:db8:1:1::'+i})).status,401);
 assert.equal((await admin('login','POST',{password:adminPassword},undefined,{'x-forwarded-for':'2001:db8:1:1::7'})).status,429);
 const signed=await admin('login','POST',{password:adminPassword});assert.equal(signed.status,200);
 const cookie=signed.headers.get('set-cookie');assert.match(cookie,/HttpOnly/i);assert.match(cookie,/Secure/i);assert.match(cookie,/SameSite=Strict/i);assert.match(cookie,/Path=\/api\/admin/i);
 const first=cookie.split(';')[0], token=first.split('=')[1];assert.match(token,/^[a-f0-9]{64}$/);
 const expectedDigest=createHmac('sha256',createHash('sha256').update(adminPassword).digest()).update(token).digest('hex');
 assert.ok(sessions.has(expectedDigest));assert.ok(!sessions.has(token));assert.ok(await session(first));
 assert.equal(await session('minngyardamqim_admin='+'1'.repeat(64)),false);
 const crossReads=adminChecks;assert.equal((await admin('session','GET',undefined,first,{'sec-fetch-site':'same-site'})).status,403);assert.equal(adminChecks,crossReads);
 const again=await admin('login','POST',{password:adminPassword},first);assert.equal(again.status,200);
 const second=again.headers.get('set-cookie').split(';')[0];assert.notEqual(first,second);assert.equal(await session(first),false);assert.equal(await session(second),true);
 assert.equal((await admin('logout','POST',undefined,second)).status,204);assert.equal(await session(second),false);
 console.log('PASS administrator route matrix, secure scoped cookie, digest-bound session rotation, logout invalidation, IPv6 rate limit and pre-storage origin rejection');
 console.log('PASS account access: direct client IP validation, IPv6 normalization, exact origin, distributed per-account cooldown across clients, unrelated account unaffected, no provider request after rejection');
}finally{globalThis.fetch=native;server.closeAllConnections();server.close()}
