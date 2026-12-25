import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { aiRequestCategory, durableAiLimits } from '../server/durableAiRate.ts';
import { defaultSiteConfig } from '../src/siteConfig.ts';

// Guard against omissions when an additional cost-bearing public model route
// is introduced. Only the explicitly disabled Python route is not chargeable.
const source = await readFile(new URL('../server.ts', import.meta.url), 'utf8');
for (const match of source.matchAll(/app\.post\("(\/api\/[^\"]+)"/g)) {
  assert.equal(Boolean(aiRequestCategory('POST', match[1])), match[1] !== '/api/code/run-python', match[1]);
}
assert.equal(aiRequestCategory('POST','/api/USTAZ/TUTOR/'),'text');
for (const route of ['/api/account/login','/api/admin/login','/api/admin/test-model','/api/site-config','/api/health','/api/code/run-python']) {
  assert.equal(aiRequestCategory('POST', route), undefined);
}
assert.equal(aiRequestCategory('GET','/api/chat'), undefined);

Object.assign(process.env, {
  VERCEL: '1', VERCEL_ENV: 'fixture', GEMINI_API_KEY: 'fixture-only-never-real',
  APP_RUNTIME: 'vercel-supabase', SUPABASE_URL: 'http://127.0.0.1:43103',
  SUPABASE_SECRET_KEY: 'sb_secret_fixture_local_only', VISITOR_IDENTITY_KEY: 'b'.repeat(64),
  ADMIN_PASSWORD: 'fixture-only-long-password', GEMINI_DURABLE_LIMITS:'1',
  CLOUDFLARE_AI_FREE_ONLY:'1',CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_WORKERS_AI_TOKEN:'fixture_only_never_real_token',
});
const nativeFetch = globalThis.fetch;
const rpcRequests = [];
let modelCalls=0, dayCount=0, minute=0, responseMode='normal', adminActive=false;
const perMinute = new Map();
globalThis.fetch = async (input, options) => {
  const url = new URL(String(input));
  if (url.origin === process.env.SUPABASE_URL) {
    assert.equal(new Headers(options?.headers).get('apikey'), process.env.SUPABASE_SECRET_KEY);
    const body = options?.body && JSON.parse(options.body);
    switch(url.pathname) {
      case '/rest/v1/minng_site_settings': return Response.json([{config:defaultSiteConfig}]);
      case '/rest/v1/rpc/minng_take_login_attempt': return Response.json(0);
      case '/rest/v1/minng_counters': return new Response(null,{status:204});
      case '/rest/v1/rpc/minng_save_session': adminActive=true; return Response.json(true);
      case '/rest/v1/rpc/minng_check_session': return Response.json(adminActive);
      case '/rest/v1/rpc/minng_take_gemini_call': {
        // Atomically shared fake backing store across both separate bundled
        // app instances. The real SQL uses a transaction advisory lock.
        assert.match(body.p_bucket,/^(text|audio|image):[0-9a-f]{64}$/);
        assert.equal(Object.keys(body).sort().join(','),'p_bucket,p_daily_limit,p_minute_limit');
        rpcRequests.push(body);
        if (responseMode==='unavailable') return Response.json({}, {status:503});
        if (responseMode==='malformed') return Response.json({kind:'minute',retryAfter:-1});
        if (body.p_minute_limit===0 && body.p_daily_limit===0) return Response.json({kind:'minute',retryAfter:33});
        assert.equal(body.p_daily_limit,durableAiLimits.daily);
        assert.equal(body.p_minute_limit,durableAiLimits[body.p_bucket.split(':')[0]]);
        const key=minute+':'+body.p_bucket, count=perMinute.get(key)??0;
        if(count>=body.p_minute_limit)return Response.json({kind:'minute',retryAfter:33});
        if(dayCount>=body.p_daily_limit)return Response.json({kind:'daily',retryAfter:1200});
        perMinute.set(key,count+1);dayCount++;
        return Response.json({kind:'allowed'});
      }
      default: throw new Error('Unexpected mocked storage path');
    }
  }
  // All provider traffic is intercepted. No real API calls can leave this fixture.
  if(url.hostname==='api.cloudflare.com'){
    modelCalls++;
    assert.equal(url.pathname,'/client/v4/accounts/'+'a'.repeat(32)+'/ai/run/@cf/black-forest-labs/flux-1-schnell');
    assert.equal(new Headers(options.headers).get('authorization'),'Bearer fixture_only_never_real_token');
    assert.equal(JSON.parse(options.body).steps,4);
    return Response.json({success:true,result:{image:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j0c8AAAAASUVORK5CYII='}});
  }
  if (url.hostname==='generativelanguage.googleapis.com') {
    modelCalls++;
    let parts=[{text:'بۇ سىناق جاۋابى ھەقىقىي مودېلغا ئۇلانمىدى.'}];
    if(url.pathname.includes('flash-image'))parts=[{inlineData:{mimeType:'image/png',data:'AAAA'}}];
    if(url.pathname.includes('tts'))parts=[{inlineData:{mimeType:'audio/L16;rate=24000',data:Buffer.from([0xb0,0x04,0x50,0xfb]).toString('base64')}}]; // non-silent PCM fixture
    return Response.json({candidates:[{content:{role:'model',parts},finishReason:'STOP'}]});
  }
  throw new Error('Unexpected external fetch blocked by fixture');
};
const servers=[];
async function instance(tag) {
  const {default:handler}=await import('../api/index.js?durable-fixture='+tag);
  const server=createServer(handler).listen(0,'127.0.0.1');
  servers.push(server);await once(server,'listening');return server.address().port;
}
function req(port, route, method='GET', body, headers={}) {
  return nativeFetch('http://127.0.0.1:'+port+'/api?__route='+encodeURIComponent(route), {
    method,headers:{'x-forwarded-proto':'https','x-forwarded-for':'203.0.113.5',...(body===undefined?{}:{'content-type':'application/json'}),...headers},
    body:body===undefined?undefined:JSON.stringify(body),
  });
}
const chat={messages:[{role:'user',content:'fixture'}]};
const image={prompt:'fixture'};
const audio={text:'fixture'};
try {
  const a=await instance('a'), b=await instance('b');
  const c0=modelCalls;
  const preflightCount=rpcRequests.length;
  for(const [header,status] of [
    [{'sec-fetch-site':'cross-site',origin:'https://other.example'},403],
    [{'sec-fetch-site':'same-site',origin:'https://sibling.example'},403],
    [{'content-type':'text/plain'},415],
    [{'content-encoding':'gzip'},415],
  ]){
    const response=await req(a,'chat','POST',chat,header);
    assert.equal(response.status,status);
    assert.equal(response.headers.get('cache-control'),'no-store');
  }
  assert.equal(rpcRequests.length,preflightCount,'invalid ingress does not consume shared quota');
  assert.equal(modelCalls,c0);
  for(let i=0;i<durableAiLimits.text;i++) {
    const result=await req(i%2?a:b,'chat','POST',chat,{'x-real-ip':`192.0.2.${i+1}`,'x-vercel-forwarded-for':`192.0.2.${i+1}`});
    assert.equal(result.status,200);assert.match(await result.text(),/سىناق/);
  }
  assert.equal(modelCalls,c0+durableAiLimits.text);
  assert.equal(new Set(rpcRequests.map(r=>r.p_bucket)).size,1,'untrusted headers cannot create identities');
  assert.ok(!rpcRequests[0].p_bucket.includes('203.0.113.5'));
  let blocked=await req(b,'CHAT/','POST',chat,{'x-real-ip':'192.0.2.99'});
  assert.equal(blocked.status,429);assert.equal(blocked.headers.get('retry-after'),'33');
  assert.equal(blocked.headers.get('cache-control'),'no-store');
  assert.equal((await blocked.json()).code,'SITE_AI_MINUTE_LIMIT');
  blocked=await req(a,'ustaz/tutor','POST',{lesson:1,mode:'example'});assert.equal(blocked.status,429);
  assert.equal(modelCalls,c0+durableAiLimits.text,'blocked alias/tutor never invokes model');

  for(let i=0;i<durableAiLimits.image;i++)assert.equal((await req(i%2?a:b,'image/generate','POST',image)).status,200);
  let cost=modelCalls;
  blocked=await req(b,'image/generate','POST',image);assert.equal(blocked.status,429);assert.equal(modelCalls,cost);
  assert.equal((await req(a,'text-to-speech','POST',audio)).status,200);
  assert.equal(modelCalls,cost+1);

  // Same IP through canonicalized mapped IPv6 cannot evade the minute gate.
  blocked=await req(a,'chat','POST',chat,{'x-forwarded-for':'::ffff:203.0.113.5'});assert.equal(blocked.status,429);
  const oldBucket=rpcRequests.at(-1).p_bucket;
  assert.equal(oldBucket,rpcRequests[0].p_bucket);
  const countBeforeMalformed=rpcRequests.length;cost=modelCalls;
  blocked=await req(a,'chat','POST',chat,{'x-forwarded-for':'192.0.2.1, 203.0.113.5'});assert.equal(blocked.status,503);assert.equal(blocked.headers.get('retry-after'),'30');
  assert.equal((await blocked.json()).code,'SITE_AI_LIMIT_UNAVAILABLE');
  assert.equal(rpcRequests.length,countBeforeMalformed);assert.equal(modelCalls,cost);

  // IPv6 privacy addresses in the same /64 share the quota identity.
  assert.equal((await req(a,'chat','POST',chat,{'x-forwarded-for':'2001:db8:abcd:1::1'})).status,200);const v6Bucket=rpcRequests.at(-1).p_bucket;
  assert.equal((await req(b,'chat','POST',chat,{'x-forwarded-for':'2001:0db8:abcd:0001:1000:0000:0000:0002'})).status,200);assert.equal(rpcRequests.at(-1).p_bucket,v6Bucket);

  minute++;
  assert.equal((await req(b,'chat','POST',chat)).status,200,'fresh minute permits calls');
  dayCount=durableAiLimits.daily;cost=modelCalls;
  blocked=await req(a,'image/generate','POST',image);assert.equal(blocked.status,429);assert.equal(blocked.headers.get('retry-after'),'1200');
  blocked=await req(b,'chat','POST',chat);assert.equal(blocked.status,429);assert.equal((await blocked.json()).code,'SITE_AI_DAILY_LIMIT');assert.equal(modelCalls,cost);
  const beforeReads=rpcRequests.length;
  for(const route of ['health','gemini/models','public-news','site-config','account/session','admin/session'])assert.equal((await req(a,route)).status,200);
  assert.equal((await req(a,'code/run-python','POST',{})).status,410);
  assert.equal(rpcRequests.length,beforeReads,'read-only and disabled features do not consume AI quota');

  dayCount=0;responseMode='unavailable';cost=modelCalls;
  blocked=await req(a,'chat','POST',chat);assert.equal(blocked.status,503);assert.equal(blocked.headers.get('retry-after'),'30');assert.equal(modelCalls,cost);
  responseMode='malformed';blocked=await req(b,'chat','POST',chat);assert.equal(blocked.status,503);assert.equal(modelCalls,cost);
  responseMode='normal';assert.equal((await req(a,'chat','POST',chat)).status,200,'recovered backing store immediately allows normal work');

  // Owner readiness is authenticated, explicit POST, zero cost, and private.
  const beforeProbe=rpcRequests.length;cost=modelCalls;
  assert.equal((await req(a,'admin/ai-guard-readiness','POST',{})).status,401);
  assert.equal(rpcRequests.length,beforeProbe);
  const login=await req(a,'admin/login','POST',{password:process.env.ADMIN_PASSWORD});assert.equal(login.status,200);
  const cookie=login.headers.get('set-cookie').split(';')[0];
  assert.equal((await req(a,'admin/ai-guard-readiness','POST',{unexpected:1},{cookie})).status,400);
  assert.equal((await req(a,'admin/ai-guard-readiness','POST',{},{cookie,origin:'https://wrong.example'})).status,403);
  let readiness=await req(a,'admin/ai-guard-readiness','POST',{},{cookie});assert.equal(readiness.status,200);assert.equal(readiness.headers.get('cache-control'),'no-store');
  assert.deepEqual(await readiness.json(),{enabled:true,ready:true,providerConfigured:true,limits:durableAiLimits,mode:'durable-enforced'});
  assert.equal(rpcRequests.at(-1).p_minute_limit,0);assert.equal(rpcRequests.at(-1).p_daily_limit,0);assert.equal(modelCalls,cost);
  responseMode='unavailable';readiness=await req(a,'admin/ai-guard-readiness','POST',{},{cookie});assert.equal((await readiness.json()).mode,'durable-unavailable');responseMode='normal';
  process.env.GEMINI_DURABLE_LIMITS='';const legacy=await instance('legacy');
  const beforeLegacy=rpcRequests.length;assert.equal((await req(legacy,'chat','POST',chat)).status,200);assert.equal(rpcRequests.length,beforeLegacy,'opt-in disabled preserves existing AI');
  readiness=await req(legacy,'admin/ai-guard-readiness','POST',{},{cookie});assert.equal((await readiness.json()).mode,'legacy-local');
  console.log('PASS: explicit phased durable AI guard across two built Vercel instances; category limits, shared day, hashed normalized trusted client identity, Retry-After, fail-closed only model routes, authenticated zero-unit probe, legacy safety, no real provider calls.');
}finally{
  globalThis.fetch=nativeFetch;
  await Promise.all(servers.map(s=>new Promise(resolve=>s.close(resolve))));
}
