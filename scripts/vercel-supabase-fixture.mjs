import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { defaultSiteConfig, isSiteTabEnabled } from '../src/siteConfig.ts';
import { createSupabaseStore } from '../server/supabaseStore.ts';

import {offlineFixtureEnv} from './offline-fixture-env.mjs';
offlineFixtureEnv();
Object.assign(process.env, {
  VERCEL: '1', VERCEL_ENV: 'fixture', GEMINI_API_KEY: '', APP_RUNTIME: 'vercel-supabase', SUPABASE_URL: 'http://127.0.0.1:43103',
  SUPABASE_SECRET_KEY: 'sb_secret_local_fixture', VISITOR_IDENTITY_KEY: 'a'.repeat(64),
  ADMIN_PASSWORD: 'fixture-password-local-only',
});
const localFixtureUrl = process.env.SUPABASE_URL;
const approvedProjectRef = 'trghtfmqycuyiedaxkpp';
assert.equal(createSupabaseStore(approvedProjectRef).configured, false);
await assert.rejects(createSupabaseStore(approvedProjectRef).readConfig(), /not configured/);
process.env.SUPABASE_URL = 'https://' + approvedProjectRef + '.supabase.co';
assert.equal(createSupabaseStore(approvedProjectRef).configured, true);
process.env.SUPABASE_URL = localFixtureUrl;

let config = { ...defaultSiteConfig, announcement: 'fixture-public', chatInstruction: 'fixture-private' };
let visitor;
// Generate a non-authenticating JWT shape for the local mocked provider.
// No hardcoded token-like string is present in the git tree.
const fixtureSessionToken = [
  Buffer.from(JSON.stringify({alg:'none',typ:'JWT'})).toString('base64url'),
  Buffer.from(JSON.stringify({session_id:'11111111-1111-4111-8111-111111111111',sub:'synthetic-visitor'})).toString('base64url'),
  'fixture-signature-not-valid',
].join('.');
let adminActive = false;
let storageAvailable = true;
let sourceChecks=0;
const reads = [];
const fetchLocal = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  const url = new URL(String(input));
  if(url.href==='https://openai.com/index/source-check-fixture'){
    sourceChecks++;
    assert.equal(options.method,'HEAD'); assert.equal(options.redirect,'manual'); assert.equal(options.credentials,'omit');
    assert.equal(options.headers,undefined);
    return new Response(null,{status:404});
  }
  assert.equal(url.origin, process.env.SUPABASE_URL);
  assert.equal(new Headers(options.headers).get('apikey'), process.env.SUPABASE_SECRET_KEY);
  const method = options.method ?? 'GET';
  const detail = options.body && JSON.parse(options.body);
  switch (url.pathname) {
    case '/rest/v1/minng_site_settings':
      if (method === 'POST') {
        if (config !== undefined) return Response.json([]);
        config = detail.config;
        return Response.json([{id:true, config}]);
      }
      if (method === 'PATCH') {
        const expected = config?.rowRevision === undefined ? 'is.null' : 'eq.' + config.rowRevision;
        if (url.searchParams.get('config->>rowRevision') !== expected) return Response.json([]);
        config = detail.config;
        return Response.json([{id:true, config}]);
      }
      reads.push(method);
      return Response.json(storageAvailable ? (config === undefined ? [] : [{ config }]) : {}, { status: storageAvailable ? 200 : 503 });
    case '/rest/v1/rpc/minng_take_login_attempt': return Response.json(0);
    case '/rest/v1/minng_counters': return new Response(null, { status: 204 });
    case '/rest/v1/rpc/minng_save_session': adminActive = true; return Response.json(true);
    case '/rest/v1/rpc/minng_check_session': return Response.json(adminActive);
    case '/rest/v1/minng_admin_sessions': adminActive = false; return new Response(null, { status: 204 });
    case '/auth/v1/admin/users':
      visitor = { role: 'authenticated', email: detail.email, app_metadata: detail.app_metadata };
      return Response.json({}, { status: 201 });
    case '/auth/v1/token':
      assert.equal(detail.email, visitor.email);
      return Response.json({ user: visitor, access_token: fixtureSessionToken, expires_in: 3600 });
    case '/auth/v1/user': return Response.json(visitor);
    case '/auth/v1/logout':
      assert.equal(url.searchParams.get('scope'), 'local');
      return new Response(null, { status: 204 });
    default: throw new Error('Unexpected provider resource');
  }
};
const { default: handler } = await import('../api/index.js');
const app = createServer(handler).listen(0, '127.0.0.1');
await once(app, 'listening');
async function req(route, method = 'GET', body, cookie) {
  const headers = { 'x-forwarded-proto': 'https' };
  if (body) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  return fetchLocal('http://127.0.0.1:' + app.address().port + '/api?__route=' + route, {
    method, headers, body: body && JSON.stringify(body),
  });
}
function cookieFrom(res) {
  const cookie = res.headers.get('set-cookie');
  assert.ok(cookie);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /Secure/i);
  return cookie.split(';')[0];
}
try {
  const response = await req('site-config');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const publicConfig = await response.json();
  assert.equal(publicConfig.announcement, 'fixture-public');
  assert.equal('chatInstruction' in publicConfig, false);
  assert.deepEqual(reads, ['GET']);
  const knownConfig = config;
  config = undefined;
  const seedArchive = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../public/assets/ai-news/published.json', import.meta.url), 'utf8'));
  const initialResponse = await req('public-news');
  assert.equal(initialResponse.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await initialResponse.json(), seedArchive);
  config = knownConfig;

  storageAvailable = false;
  assert.equal((await req('site-config')).status, 503);
  storageAvailable = true;
  assert.equal((await req('admin/overview')).status, 401);
  assert.equal((await req('admin/source-check','POST',{source:'https://openai.com/index/source-check-fixture'})).status,401);
  assert.equal((await req('admin/bot-evidence')).status,401);
  const signedIn = await req('admin/login', 'POST', { password: process.env.ADMIN_PASSWORD });
  assert.equal(signedIn.status, 200);
  const admin = cookieFrom(signedIn);
  assert.equal((await req('admin/overview', 'GET', undefined, admin)).status, 200);
  const beforeCheck=JSON.stringify(config);
  assert.deepEqual(await (await req('admin/source-check','POST',{source:'https://example.org/book'},admin)).json(),{status:'manual'});
  assert.equal(sourceChecks,0);
  const checked=await req('admin/source-check','POST',{source:'https://openai.com/index/source-check-fixture'},admin);
  assert.equal(checked.status,200);assert.equal(checked.headers.get('cache-control'),'no-store');
  assert.deepEqual(await checked.json(),{status:'missing'});
  assert.equal(sourceChecks,1);assert.equal(JSON.stringify(config),beforeCheck);
  const evidence=await (await req('admin/bot-evidence','GET',undefined,admin)).json();
  assert.deepEqual(evidence.report,{version:1,records:[]});
  const report={version:1,records:[{run_date:'2026-01-01',observed_at:'2026-01-01T08:20:00+03:00',started_at:'2026-01-01T08:00:00+03:00',finished_at:null,trigger:'unknown',outcome:'draft_created',private_delivery:'yes',source:'legacy_sqlite_log'}]};
  assert.equal((await req('admin/bot-evidence','POST',{revision:evidence.revision,report,confirm:true})).status,401);
  assert.equal((await req('admin/bot-evidence','POST',{revision:evidence.revision,report,confirm:false},admin)).status,400);
  process.env.VERCEL_ENV='preview';
  assert.equal((await req('admin/bot-evidence','POST',{revision:evidence.revision,report,confirm:true},admin)).status,403);
  process.env.VERCEL_ENV='fixture';
  const importResult=await req('admin/bot-evidence','POST',{revision:evidence.revision,report,confirm:true},admin);
  assert.equal(importResult.status,200);
  const imported=await importResult.json();assert.deepEqual(imported.report,report);
  assert.equal((await req('admin/bot-evidence','POST',{revision:evidence.revision,report,confirm:true},admin)).status,409);
  assert.deepEqual((await (await req('admin/bot-evidence','GET',undefined,admin)).json()).report,report);
  assert.equal('botEvidence' in (await (await req('site-config')).json()),false);
  assert.equal('botEvidence' in (await (await req('admin/overview','GET',undefined,admin)).json()).config,false);
  assert.equal('botEvidence' in (await (await req('public-news')).json()),false);


  assert.equal((await req('admin/config', 'PUT', { ...config, announcement: 'fixture-updated' }, admin)).status, 200);
  assert.equal((await (await req('site-config')).json()).announcement, 'fixture-updated');
  const editorialDraft = { id: 'news-private-fixture', source: 'openai',
    sourceDate: '2026-01-01', href: 'https://openai.com/index/private-fixture',
    title: 'شەخسىي سىناق', summary: 'پەقەت سىناق ئۈچۈن', why: 'بۇ ئاممىۋى خەۋەر ئەمەس' };
  assert.equal((await req('admin/config', 'PUT', { ...config, editorialDraft }, admin)).status, 200);
  assert.deepEqual((await (await req('admin/overview', 'GET', undefined, admin)).json()).config.editorialDraft, editorialDraft);
  assert.equal('editorialDraft' in await (await req('site-config')).json(), false);
  assert.equal((await req('admin/config', 'PUT', { ...config, editorialDraft })).status, 401);
  assert.equal((await req('admin/config', 'PUT', { ...config, editorialDraft: { ...editorialDraft, publishedAt: '2026-02-02T00:00:00Z' } }, admin)).status, 400);
  assert.equal((await req('admin/config', 'PUT', { ...config, editorialDraft: { ...editorialDraft, href: 'https://example.com/foreign' } }, admin)).status, 400);
  const seeded = seedArchive.articles[0];
  const { publishedAt: ignored, ...duplicateDraft } = seeded;
  assert.equal((await req('admin/config', 'PUT', { ...config, editorialDraft: duplicateDraft }, admin)).status, 400);
  assert.equal(config.editorialDraft.id, editorialDraft.id);

  assert.equal((await req('admin/config', 'PUT', config)).status, 401);
  const disabled = { ...config, modules: { ...config.modules, codingStudio: false, languageTutor: false, imageStudio: false, contractBuilder: false } };
  assert.equal((await req('admin/config', 'PUT', disabled, admin)).status, 200);
  const saved = await (await req('site-config')).json();
  assert.equal(saved.modules.codingStudio, false);
  assert.equal(saved.modules.languageTutor, false);
  assert.equal(isSiteTabEnabled('codeStudio', saved.modules), false);
  assert.equal(isSiteTabEnabled('productivity', saved.modules), true);
  const disabledCode = await req('CODE/generate', 'POST', {});
  assert.equal(disabledCode.status, 503);
  assert.equal((await disabledCode.json()).error, 'This module is temporarily unavailable');
  for (const route of ['language-tutor/generate-lesson', 'image/generate', 'contract/generate']) {
    assert.equal((await req(route, 'POST', {})).status, 503);
  }
  assert.equal((await req('admin/config', 'PUT', defaultSiteConfig, admin)).status, 200);
  assert.equal((await (await req('site-config')).json()).announcement, '');
  const enabledLesson = await req('language-tutor/generate-lesson', 'POST', {});
  assert.notEqual((await enabledLesson.json()).error, 'This module is temporarily unavailable');
  const initialArchive = await (await req('public-news')).json();
  assert.equal(initialArchive.articles.some(item => item.id === editorialDraft.id), false);
  assert.equal((await req('admin/editorial')).status, 401);
  const editorial = await (await req('admin/editorial', 'GET', undefined, admin)).json();
  assert.equal(editorial.approved, false);
  assert.deepEqual(editorial.draft, editorialDraft);
  const approve = (revision, cookie=admin) => req('admin/editorial/approve', 'POST', { revision }, cookie);
  const publish = (revision, destination='website', cookie=admin) => req('admin/editorial/publish', 'POST', { revision, destination }, cookie);
  const statusAfter = async () => (await (await req('admin/editorial', 'GET', undefined, admin)).json());
  assert.equal((await approve(editorial.revision,'')).status,401);
  assert.equal((await publish(editorial.revision)).status,409);
  assert.equal((await approve(editorial.revision)).status,200);
  assert.deepEqual(await (await req('public-news')).json(),initialArchive);
  const newDraft={...editorialDraft, summary:'updated fixture only'};
  assert.equal((await req('admin/config','PUT',{...config,editorialDraft:newDraft},admin)).status,200);
  const edited=await statusAfter();
  assert.equal(edited.approved,false);
  assert(edited.revision>editorial.revision);
  assert.equal((await publish(editorial.revision)).status,409);
  assert.equal((await approve(edited.revision)).status,200);
  assert.equal((await publish(edited.revision,'telegram')).status,400);
  const concurrent=await Promise.all([publish(edited.revision),publish(edited.revision)]);
  assert(concurrent.some(x=>x.status===200));
  assert(concurrent.every(x=>x.status===200||x.status===409));
  assert.equal((await publish(edited.revision)).status,200);
  const published=await (await req('public-news')).json();
  const live=published.articles.find(x=>x.id===editorialDraft.id);
  assert.equal(published.articles.filter(x=>x.id===editorialDraft.id).length,1);
  assert.deepEqual(Object.keys(live).sort(), [...Object.keys(newDraft),'publishedAt'].sort());
  assert.equal(live.summary,newDraft.summary);
  assert.deepEqual(initialArchive.articles,published.articles.filter(x=>x.id!==editorialDraft.id));
  assert.equal((await statusAfter()).draft,null);
  assert.equal((await req('admin/config','PUT',{...config,editorialDraft:{...newDraft,id:'news-other-id',href:newDraft.href+'/'}},admin)).status,400);
  assert.equal('hostedNews' in (await (await req('site-config')).json()),false);
  const historyPath = 'admin/editorial/history';
  const history = async () => (await (await req(historyPath,'GET',undefined,admin)).json()).entries;
  const withdraw = (article,destination='website',cookie=admin) => req('admin/editorial/withdraw','POST',{article,destination},cookie);
  assert.equal((await req(historyPath)).status,401);
  assert.equal((await withdraw(live,'website','')).status,401);
  assert.equal((await withdraw(live,'telegram')).status,400);
  assert.equal((await withdraw({...live,summary:'different revision'})).status,409);
  assert.equal((await history()).find(x=>x.article.id===live.id).status,'published');
  const withdrawn = await Promise.all([withdraw(live),withdraw(live)]);
  assert(withdrawn.some(x=>x.status===200));
  assert(withdrawn.every(x=>x.status===200||x.status===409));
  assert.equal((await withdraw(live)).status,200);
  const trail = (await history()).filter(x=>x.article.id===live.id);
  assert.equal(trail.length,1);
  assert.equal(trail[0].status,'withdrawn');
  assert.deepEqual(trail[0].article,live);
  assert.match(trail[0].withdrawnAt,/Z$/);
  assert.deepEqual(await (await req('public-news')).json(),initialArchive);
  assert.equal((await publish(edited.revision)).status,409);
  assert.equal((await req('admin/config','PUT',{...config,editorialDraft:{...newDraft,id:'news-retry-withdrawn',href:newDraft.href+'/'}},admin)).status,400);
  assert.equal('newsWithdrawals' in await (await req('site-config')).json(),false);
  const legacy = initialArchive.articles[0];
  assert.equal((await withdraw(legacy)).status,200);
  assert.deepEqual((await (await req('public-news')).json()).articles,initialArchive.articles.slice(1));
  assert.equal((await history()).find(x=>x.article.id===legacy.id).status,'withdrawn');
  const safeDraft = (number) => ({...editorialDraft, id:'news-private-queue-'+number, href:'https://openai.com/index/private-queue-'+number});
  const queue = (action, revision, id) => req('admin/editorial/queue','POST',{action,revision,id},admin);
  assert.equal((await req('admin/config','PUT',{...config,editorialDraft:safeDraft(1),editorialExpectedRevision:0},admin)).status,200);
  const firstQueued = await statusAfter();
  assert.equal((await approve(firstQueued.revision)).status,200);
  assert.equal((await queue('new',firstQueued.revision)).status,200);
  assert.equal((await statusAfter()).queue[0].approved,true);
  assert.equal((await req('admin/config','PUT',{...config,editorialDraft:safeDraft(1),editorialExpectedRevision:0},admin)).status,400);
  assert.equal((await req('admin/config','PUT',{...config,editorialDraft:safeDraft(2),editorialExpectedRevision:0},admin)).status,200);
  const queuedSecond=await statusAfter();
  assert.equal((await queue('select',0,safeDraft(1).id)).status,409);
  assert.equal((await queue('select',queuedSecond.revision,safeDraft(1).id)).status,200);
  const activeFirst=await statusAfter();
  assert.equal(activeFirst.draft.id,safeDraft(1).id);
  assert.equal(activeFirst.revision,firstQueued.revision);
  assert.equal(activeFirst.queue[0].draft.id,safeDraft(2).id);
  assert.equal(activeFirst.approved,true);
  assert.equal((await req('admin/workspace')).status,401);
  const courseDraft={lesson:3,title:'تەھرىر سىنىقى',example:'شەخسىي مىسال'};
  const resourceDraft={lesson:3,kind:'video',id:'resource-video-fixture',title:'سىن لايىھىسى',
    source:'https://www.youtube.com/watch?v=example',summary:'شەخسىي خۇلاسە',license:'Not yet reviewed'};
  assert.equal((await req('admin/workspace','PUT',{kind:'course',draft:{...courseDraft,lesson:33}},admin)).status,400);
  assert.equal((await req('admin/workspace','PUT',{kind:'course',draft:courseDraft},admin)).status,200);
  assert.equal((await req('admin/workspace','PUT',{kind:'resource',draft:{...resourceDraft,source:'https://test.local/video'}},admin)).status,400);
  assert.equal((await req('admin/workspace','PUT',{kind:'resource',draft:resourceDraft},admin)).status,200);
  const privateWorkspace=await (await req('admin/workspace','GET',undefined,admin)).json();
  assert.equal(privateWorkspace.courses[0].title,courseDraft.title);
  assert.equal(privateWorkspace.resources[0].title,resourceDraft.title);
  const audit=await (await req('admin/settings/history','GET',undefined,admin)).json();
  assert(audit.entries.length>0);
  const undo=audit.entries[0];
  assert.deepEqual(Object.keys(undo.before).sort(),['announcement','modules']);
  assert.equal((await req('admin/settings/restore','POST',{revision:audit.revision-1,id:undo.id},admin)).status,409);
  assert.equal((await req('admin/settings/restore','POST',{revision:audit.revision,id:undo.id},admin)).status,200);
  const currentAudit=await (await req('admin/settings/history','GET',undefined,admin)).json();
  assert.equal(currentAudit.entries[0].kind,'restore');
  assert.equal((await (await req('site-config')).json()).announcement,undo.before.announcement);
  assert.equal((await statusAfter()).draft.id,safeDraft(1).id);
  assert.equal((await (await req('admin/workspace','GET',undefined,admin)).json()).courses.length,1);
  const publicCombined=JSON.stringify(await (await req('site-config')).json())+JSON.stringify(await (await req('public-news')).json());
  // Public articles may legitimately discuss personal privacy. Check the actual private fixture values and structural keys, not a generic word.
  for (const marker of [editorialDraft.id, editorialDraft.title, editorialDraft.summary, editorialDraft.why, editorialDraft.href,
    safeDraft(1).id, safeDraft(2).id, safeDraft(1).href, safeDraft(2).href, courseDraft.title, courseDraft.example,
    resourceDraft.id, resourceDraft.title, resourceDraft.summary, resourceDraft.source, resourceDraft.license]) {
    assert.ok(!publicCombined.includes(marker), 'Private fixture value leaked into a public response');
  }
  assert.doesNotMatch(publicCombined,/\"(?:editorialDraft|settingsHistory|courseDrafts|resourceDrafts|queuedNews)\"\s*:/);


  storageAvailable=false;
  assert.equal((await req('public-news')).status,503);
  storageAvailable=true;
  assert.equal((await req('admin/logout', 'POST', undefined, admin)).status, 204);
  assert.equal((await req('admin/overview', 'GET', undefined, admin)).status, 401);
  // A synthetic existing legacy visitor keeps the original username identity.
  const account={username:'fixturevisitor',password:'fixture-password-only'};
  const address=createHmac('sha256',process.env.VISITOR_IDENTITY_KEY).update('intil:visitor:'+account.username).digest('hex').slice(0,48)+'@visitors.intil.invalid';
  visitor={role:'authenticated',email:address,app_metadata:{intil_username:account.username}};
  const registered=await req('account/login','POST',account);
  assert.equal(registered.status,200);
  const visitorSession=cookieFrom(registered);
  assert.equal((await (await req('account/session','GET',undefined,visitorSession)).json()).account.username,account.username);
  const visitorLogin=await req('account/login','POST',account);
  assert.equal(visitorLogin.status,200);
  assert.equal((await (await req('admin/session', 'GET', undefined, visitorSession)).json()).authenticated, false);
  for (const path of ['overview', 'workspace', 'settings/history', 'editorial', 'editorial/history']) {
    assert.equal((await req('admin/' + path, 'GET', undefined, visitorSession)).status, 401);
  }
  assert.equal((await req('admin/config', 'PUT', defaultSiteConfig, visitorSession)).status, 401);
  const administratorLogin = await req('admin/login', 'POST', { password: process.env.ADMIN_PASSWORD });
  assert.equal(administratorLogin.status, 200);
  const administratorSession = cookieFrom(administratorLogin);
  assert.notEqual(administratorSession.split('=')[0], visitorSession.split('=')[0]);
  assert.equal((await (await req('account/session', 'GET', undefined, administratorSession)).json()).account, null);
  assert.equal((await req('admin/overview', 'GET', undefined, visitorSession)).status, 401);
  assert.equal((await req('admin/overview', 'GET', undefined, visitorSession + '; ' + administratorSession)).status, 200);
  assert.equal((await req('admin/logout', 'POST', undefined, administratorSession)).status, 204);
  assert.equal((await req('account/logout', 'POST', undefined, visitorSession)).status, 204);
  console.log('PASS: Vercel rewrite, empty-row archive seed, editorial approve/edit/publish/CAS and private projection, announcement publish and clear, module access controls, public config redaction, outage handling, admin authorization and session, visitor registration, login, session, local-scope logout (fixtures).');
} finally {
  app.closeAllConnections();
  app.close();
}
