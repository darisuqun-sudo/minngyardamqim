import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {webcrypto,createHmac} from 'node:crypto';
import express from 'express';
import {once} from 'node:events';
import {offlineFixtureEnv} from './offline-fixture-env.mjs';
import {createVisitorAccounts} from '../server/visitorAccounts.ts';
import {normalizeVisitorUsername,validateVisitorCredentials,normalizeVisitorEmail,validateVisitorEmailCredentials} from '../src/visitorAccount.ts';
offlineFixtureEnv();
const fakeSecret='a'.repeat(64);
Object.assign(process.env,{SUPABASE_URL:'http://127.0.0.1:43103',SUPABASE_SECRET_KEY:'sb_secret_local_fixture',VISITOR_IDENTITY_KEY:fakeSecret,VISITOR_VERIFIED_EMAIL_ENABLED:'1'});
const fixtureToken=n=>'x.'+Buffer.from(JSON.stringify({session_id:'11111111-1111-4111-8111-'+String(n).padStart(12,'0')})).toString('base64url')+'.sig';
const tokens=[fixtureToken(1),fixtureToken(2),fixtureToken(3),fixtureToken(4)];
const username='fixturevisitor';
const email=createHmac('sha256',fakeSecret).update('intil:visitor:'+username).digest('hex').slice(0,48)+'@visitors.intil.invalid';
const providerUser=(id)=>({id,role:'authenticated',email,app_metadata:{intil_username:username}});
const users=[providerUser('11111111-1111-4111-8111-111111111111'),providerUser('22222222-2222-4222-8222-222222222222')];
const original=globalThis.fetch;
let providerCalls=0;
const extraUsers=new Map(),extraTokens=new Map(),passwords=new Map(),pendingEmail=new Set(),pendingRecovery=new Set();
let nextToken=0,autoConfirm=false;
const oldPattern=/^[\p{L}\p{Nd}][\p{L}\p{M}\p{Nd}._-]{2,29}$/u;
for(const input of ['Reader01','ئۆگەنگۈچى','Öğrenci','abc_1','a.b-c']){
 const old=input.trim().toLowerCase().normalize('NFC');assert.ok(oldPattern.test(old));assert.equal(normalizeVisitorUsername(input),old);
}
for(const email of ['Reader+one@Example.invalid','a@b.co','  reader@example.invalid  '])assert.equal(normalizeVisitorEmail(email),email.trim().toLowerCase());
for(const email of ['reader','@example.invalid','two@@example.invalid','a@b','a..b@example.invalid','a@-b.co','a b@example.invalid'])assert.equal(normalizeVisitorEmail(email),null);
assert.equal(validateVisitorCredentials('a','short',true).code,'password_too_short');
assert.equal(validateVisitorEmailCredentials('reader@example.invalid','short',true).code,'password_too_short');
const issue=user=>{const token=fixtureToken(100+(++nextToken));extraTokens.set(token,user);return {user,access_token:token,expires_in:3600}};
globalThis.fetch=async(input,options)=>{
 const url=new URL(String(input));assert.equal(url.origin,'http://127.0.0.1:43103');
 providerCalls++;
 const headers=new Headers(options.headers), token=headers.get('authorization')?.slice(7);
 const body=options.body?JSON.parse(options.body):null,method=options.method||'GET';
 const p=url.pathname;
 if(p==='/auth/v1/signup'){
   assert.ok(body.email.includes('@')&&!body.email.endsWith('@visitors.intil.invalid'));
   if(extraUsers.has(body.email))return Response.json({id:'fake',identities:[]});
   const user={id:'33333333-3333-4333-8333-'+String(extraUsers.size+1).padStart(12,'0'),role:'authenticated',email:body.email,email_confirmed_at:autoConfirm?new Date().toISOString():null,app_metadata:{provider:'email'}};
   extraUsers.set(body.email,user);passwords.set(body.email,body.password);pendingEmail.add(body.email);
   return Response.json(autoConfirm?issue(user):user);
 }
 if(p==='/auth/v1/resend'){assert.equal(body.type,'signup');if(extraUsers.has(body.email))pendingEmail.add(body.email);return Response.json({})}
 if(p==='/auth/v1/recover'){if(extraUsers.has(body.email))pendingRecovery.add(body.email);return Response.json({})}
 if(p==='/auth/v1/verify'){
   const user=extraUsers.get(body.email);
   const pending=body.type==='recovery'?pendingRecovery:pendingEmail;
   const good=body.type==='recovery'?'65432109':'12345678';
   if(!user||!pending.has(body.email)||body.token!==good)return Response.json({code:'otp_expired'},{status:400});
   pending.delete(body.email);user.email_confirmed_at=new Date().toISOString();
   return Response.json(issue(user));
 }
 if(p.startsWith('/auth/v1/admin/users/')&&method==='PUT'){
   const id=p.split('/').at(-1),user=[...extraUsers.values()].find(u=>u.id===id);
   assert.ok(user&&user.email_confirmed_at);assert.deepEqual(body,{app_metadata:{intil_visitor_email:true}});
   user.app_metadata={...user.app_metadata,...body.app_metadata};return Response.json(user);
 }
 if(p==='/auth/v1/token'){
   const user=extraUsers.get(body.email);
   if(!user){
     const legacy=users.find(u=>u.email===body.email);
     return legacy?Response.json({user:legacy,access_token:tokens[0],expires_in:3600}):Response.json({code:'invalid_credentials'},{status:400});
   }
   if(passwords.get(body.email)!==body.password)return Response.json({code:'invalid_credentials'},{status:400});
   if(!user.email_confirmed_at)return Response.json({code:'email_not_confirmed'},{status:400});
   return Response.json(issue(user));
 }
 if(p==='/auth/v1/logout'){extraTokens.delete(token);return new Response(null,{status:204})}
 assert.equal(p,'/auth/v1/user');
 if(extraTokens.has(token)){
   const user=extraTokens.get(token);
   if(method==='PUT'){if(passwords.get(user.email)===body.password)return Response.json({error_code:'same_password'},{status:422});if(body.password==='weak-fixture-password')return Response.json({error_code:'weak_password'},{status:422});passwords.set(user.email,body.password);return Response.json(user)}
   return Response.json(user);
 }
 const idx=tokens.indexOf(token);
 return idx===0||idx===1?Response.json(users[idx]):idx===2?Response.json({}, {status:401}):Response.json({...users[0],role:'service_role'});
};
const admitted=[],cleared=[];
const app=express();app.use('/api/account',createVisitorAccounts({configured:true,takeLoginAttempt:async b=>{admitted.push(b);return 0},clearLoginAttempts:async b=>{cleared.push(b)}}));
const server=app.listen(0,'127.0.0.1');await once(server,'listening');
let A,B;
try{
 const url='http://127.0.0.1:'+server.address().port+'/api/account/vault';
 const get=(token,headers={})=>original(url,{headers:{...(token?{cookie:'intil_visitor_session='+token}:{}),...headers}});
 const guest=await (await get()).json();assert.deepEqual(guest,{configured:true,account:null});assert.equal(providerCalls,0);
 const first=await get(tokens[0]);assert.equal(first.status,200);assert.equal(first.headers.get('cache-control'),'no-store');A=await first.json();
 B=await (await get(tokens[1])).json();
 assert.equal(A.account.username,B.account.username);
 assert.notEqual(A.vault.scope,B.vault.scope);assert.notEqual(A.vault.key,B.vault.key);
 assert.match(A.vault.key,/^[a-f0-9]{64}$/);assert.notEqual(A.vault.key,A.vault.scope);
 assert.deepEqual((await (await get(tokens[0])).json()).vault,A.vault);
 assert.equal((await (await get(tokens[2])).json()).account,null);
 assert.equal((await (await get(tokens[3])).json()).account,null);
 const count=providerCalls;
 const unscoped='x.'+Buffer.from(JSON.stringify({session_id:'00000000-0000-0000-0000-000000000000'})).toString('base64url')+'.sig';
 for (const endpoint of ['vault','session']){
   const unscopedReply=await original(url.replace('/vault','/'+endpoint),{headers:{cookie:'intil_visitor_session='+unscoped}});
   assert.equal((await unscopedReply.json()).account,null);assert.equal(unscopedReply.headers.get('cache-control'),'no-store');
   assert.match(unscopedReply.headers.get('set-cookie'),/HttpOnly/i);
   for(const hdr of [{'sec-fetch-site':'same-site'},{'sec-fetch-site':'cross-site'},{origin:'https://not-the-site.invalid'}]){
      const r=await original(url.replace('/vault','/'+endpoint),{headers:{cookie:'intil_visitor_session='+tokens[0],...hdr}});assert.equal(r.status,403);
      assert.equal(r.headers.get('cache-control'),'no-store');
   }
 }
 assert.equal(providerCalls,count);

 assert.equal((await get(tokens[0],{'sec-fetch-site':'cross-site'})).status,403);assert.equal(providerCalls,count);
 assert.equal((await get(tokens[0],{origin:'https://not-the-site.invalid'})).status,403);
 const post=(route,body)=>original(url.replace('/vault','/'+route),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const addr='reader+one@example.invalid',pw='fixture-password-only';
 const reg=await post('register',{email:addr,password:pw});assert.equal(reg.status,202);assert.equal(reg.headers.get('set-cookie'),null);assert.equal((await reg.json()).confirmationRequired,true);
 assert.equal((await post('login',{email:addr,password:pw})).status,401);
 assert.equal((await post('confirm',{email:addr,code:'00000000'})).status,400);
 assert.equal((await post('resend',{email:addr})).status,202);
 const confirmation=await post('confirm',{email:addr,code:'12345678'});assert.equal(confirmation.status,200);assert.equal(confirmation.headers.get('set-cookie'),null);assert.equal((await confirmation.json()).confirmed,true);
 assert.equal((await post('confirm',{email:addr,code:'12345678'})).status,400);
 const login=await post('login',{email:addr,password:pw});assert.equal(login.status,200);assert.equal((await login.json()).account.email,addr);
 const cookie=login.headers.get('set-cookie').split(';')[0];
 const newVault=await (await original(url,{headers:{cookie}})).json();assert.equal(newVault.account.email,addr);assert.notEqual(newVault.vault.key,A.vault.key);
 assert.equal((await post('recover',{email:addr})).status,202);
 assert.equal((await post('reset',{email:addr,code:'00000000',password:'new-fixture-password'})).status,400);
 const reusedPassword=await post('reset',{email:addr,code:'65432109',password:pw});assert.equal(reusedPassword.status,400);assert.equal((await reusedPassword.json()).code,'same_password');assert.equal(reusedPassword.headers.get('set-cookie'),null);
 assert.equal((await post('reset',{email:addr,code:'65432109',password:'new-fixture-password'})).status,400);
 assert.equal((await post('recover',{email:addr})).status,202);
 const weak=await post('reset',{email:addr,code:'65432109',password:'weak-fixture-password'});assert.equal(weak.status,400);assert.equal((await weak.json()).code,'reset_weak_password');assert.equal(weak.headers.get('set-cookie'),null);
 assert.equal((await post('recover',{email:addr})).status,202);
 const reset=await post('reset',{email:addr,code:'65432109',password:'new-fixture-password'});assert.equal(reset.status,200);assert.equal(reset.headers.get('set-cookie'),null);
 assert.equal((await post('login',{email:addr,password:pw})).status,401);
 const afterReset=await post('login',{email:addr,password:'new-fixture-password'});assert.equal(afterReset.status,200);
 const afterVault=await (await original(url,{headers:{cookie:afterReset.headers.get('set-cookie').split(';')[0]}})).json();assert.deepEqual(afterVault.vault,newVault.vault);
 // A misconfigured provider that auto-confirms cannot issue a visitor session.
 autoConfirm=true;const unsafe='autoconfirm@example.invalid';
 assert.equal((await post('register',{email:unsafe,password:pw})).status,503);
 assert.equal((await post('login',{email:unsafe,password:pw})).status,401);autoConfirm=false;
 const oldLogin=await post('login',{username,password:pw});assert.equal(oldLogin.status,200);assert.equal((await oldLogin.json()).account.username,username);
 assert.ok(cleared.includes(createHmac('sha256',fakeSecret).update('intil:visitor:login-account:'+username).digest('hex')));
 assert.ok(admitted.includes(cleared.at(-1)));
 assert.equal(validateVisitorEmailCredentials(addr,'12345678901234',true).code,'password_too_short');
 assert.equal(validateVisitorEmailCredentials(addr,'123456789012345',true).password,'123456789012345');
 assert.equal(validateVisitorEmailCredentials(addr,'old-pass',false).password,'old-pass');
 const oldVault=await original(url,{headers:{cookie:oldLogin.headers.get('set-cookie').split(';')[0]}});assert.deepEqual((await oldVault.json()).vault,A.vault);
 const callsBefore=providerCalls;
 assert.equal((await post('register',{username:'newlegacy',password:pw})).status,400);
 assert.equal((await post('register',{email:addr,password:'short'})).status,400);
 assert.equal((await post('register',{email:'bad address',password:pw})).status,400);
 assert.equal((await post('login',{email:addr,username,password:pw})).status,400);
 assert.equal(providerCalls,callsBefore);
 // With SMTP readiness disabled, never initiate a signup or mail operation.
 const previous=process.env.VISITOR_VERIFIED_EMAIL_ENABLED;process.env.VISITOR_VERIFIED_EMAIL_ENABLED='';
 const pausedApp=express();pausedApp.use('/api/account',createVisitorAccounts({configured:true,takeLoginAttempt:async()=>0,clearLoginAttempts:async()=>{}}));
 const paused=pausedApp.listen(0,'127.0.0.1');await once(paused,'listening');
 try{
   const before=providerCalls;
   for(const endpoint of ['register','resend','recover','confirm','reset']){
     const response=await original('http://127.0.0.1:'+paused.address().port+'/api/account/'+endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:addr,password:pw,code:'12345678'})});
     assert.equal(response.status,503);assert.equal((await response.json()).code,'email_unavailable');
   }
   assert.equal(providerCalls,before);
 }finally{paused.closeAllConnections();paused.close();process.env.VISITOR_VERIFIED_EMAIL_ENABLED=previous}
 console.log('PASS verified email signup/eight-digit OTP/login/recovery/reset with no cookie before password login, invalid/reused codes, auto-confirm rejection, old UUID and vault preserved.');
}finally{server.closeAllConnections();server.close();globalThis.fetch=original}
const source=await readFile('public/assets/account-vault-v5.js','utf8');
const backing=new Map([['app_tasks','[{"id":"legacy","title":"old guest"}]'],['ming_github_token','private-guest-test-token']]);
let quota=false,quotaAfter=null,oneShotAfter=null,writes=0;
async function boot(reply,db=backing,onReload=()=>{}){
 let reloads=0;
 const w={crypto:webcrypto,TextEncoder,TextDecoder,location:{hostname:'example.test',protocol:'https:',pathname:'/',reload(){reloads++;onReload()}},btoa,atob,
  localStorage:{getItem:k=>db.get(k)??null,setItem(k,v){if(k.startsWith('intil-vault-v1:')&&oneShotAfter!==null&&writes++>=oneShotAfter){oneShotAfter=null;throw Error('quota once')}if(k.startsWith('intil-vault-v1:')&&(quota||(quotaAfter!==null&&writes++>=quotaAfter)))throw Error('quota');db.set(k,v)},removeItem:k=>db.delete(k)},
  fetch:async()=>{if(reply==='offline')throw Error('offline');return Response.json(reply)},
  setTimeout,clearTimeout,setInterval(){},addEventListener(){}};
 vm.runInNewContext(source,{window:w,TextEncoder,TextDecoder,AbortController});
 await w.IntilAccountVault.ready;
 return w.IntilAccountVault;
}
const a=await boot(A);assert.equal(a.mode(),'account');assert.equal(a.storage.getItem('app_tasks'),null);
const names=['app_tasks','app_notes','app_chat_sessions','app_calendar_events','app_knowledge_docs','app_project_blueprints','app_habits','app_transactions','app_budget_goals','app_flashcard_decks','app_mind_maps','app_prompt_templates','app_standup_history','app_voice_memos','app_okr_goals','app_web_articles','app_mindfulness_journal','app_morning_briefing','app_sync_snapshots','ai_smart_image_history','gemini_user_projects','gemini_saved_images','ai-ustaz-pilot-v1','ustaz-project-notebook-v1','intil-prompt-course-v1','ming_github_token'];
for(const name of names)a.storage.setItem(name,'A private '+name);
assert.ok(await a.flush());
assert.equal(backing.get('app_tasks'),'[{"id":"legacy","title":"old guest"}]');
assert.doesNotMatch(JSON.stringify([...backing]),/A private/);assert.ok(!JSON.stringify([...backing]).includes(A.vault.key));
const a2=await boot(A);for(const name of names)assert.equal(a2.storage.getItem(name),'A private '+name);
const b=await boot(B);for(const name of names)assert.equal(b.storage.getItem(name),null);
b.storage.setItem('app_tasks','B private');assert.ok(await b.flush());assert.equal((await boot(A)).storage.getItem('app_tasks'),'A private app_tasks');
const guest=await boot({configured:true,account:null});assert.equal(guest.mode(),'guest');assert.equal(guest.storage.getItem('app_tasks'),backing.get('app_tasks'));
assert.equal(backing.has('ming_github_token'),false);
const guestDisk=new Map([['ming_github_token','legacy plaintext fixture'],['app_tasks','[]']]);
const guestTab=await boot({configured:true,account:null},guestDisk);
assert.equal(guestTab.storage.getItem('ming_github_token'),null);assert.equal(guestDisk.has('ming_github_token'),false);
guestTab.storage.setItem('ming_github_token','synthetic tab only');assert.equal(guestTab.storage.getItem('ming_github_token'),'synthetic tab only');
assert.equal(guestDisk.has('ming_github_token'),false);assert.equal((await boot({configured:true,account:null},guestDisk)).storage.getItem('ming_github_token'),null);
assert.equal(guestDisk.get('app_tasks'),'[]');guestTab.storage.removeItem('ming_github_token');assert.equal(guestTab.storage.getItem('ming_github_token'),null);
console.log('PASS guest GitHub authorization is memory-only, legacy plaintext removed, ordinary records preserved and no crossover on reload');
await boot(A);
assert.equal((await boot('offline')).mode(),'locked');
const key='intil-vault-v1:'+A.vault.scope+':app_tasks';
const saved=backing.get(key);const packet=JSON.parse(saved);packet.ct=(packet.ct[0]==='A'?'B':'A')+packet.ct.slice(1);backing.set(key,JSON.stringify(packet));
assert.equal((await boot(A)).mode(),'locked');assert.equal(backing.get(key),JSON.stringify(packet));backing.set(key,saved);
const bKey='intil-vault-v1:'+B.vault.scope+':app_tasks';const bSaved=backing.get(bKey);backing.set(bKey,saved);assert.equal((await boot(B)).mode(),'locked');backing.set(bKey,bSaved);
const old=await boot(A),other=await boot(A);other.storage.setItem('app_tasks','newer tab');assert.ok(await other.flush());
old.storage.setItem('app_tasks','stale tab');assert.equal(await old.flush(),false);assert.equal((await boot(A)).storage.getItem('app_tasks'),'newer tab');
const q=await boot(A);quota=true;q.storage.setItem('app_notes','unsaved');assert.equal(await q.flush(),false);quota=false;assert.equal(await q.flush(),true);assert.equal((await boot(A)).storage.getItem('app_notes'),'unsaved');
const local=new Map([['app_tasks','[{"id":"legacy"}]'],['ming_github_token','never copy'],['ai-ustaz-pilot-v1','{"done":[1]}']]);
const migrating=await boot(A,local);assert.equal(migrating.legacyCount(),2);assert.ok(await migrating.copyLegacy());
assert.equal(migrating.storage.getItem('app_tasks'),local.get('app_tasks'));assert.equal(migrating.storage.getItem('ming_github_token'),null);assert.equal(migrating.storage.getItem('ai-ustaz-pilot-v1'),'{"done":[1]}');assert.equal(local.has('ming_github_token'),false);
const archive=await (await boot(A)).exportEncrypted();
assert.doesNotMatch(archive,/A private|newer tab|unsaved/);assert.ok(!archive.includes(A.vault.key));
assert.ok(!archive.includes('ming_github_token'));
const restoredDisk=new Map(),restored=await boot(A,restoredDisk);
assert.ok(await restored.restoreEncrypted(archive));
assert.equal(restored.storage.getItem('app_tasks'),'newer tab');
assert.equal(restored.storage.getItem('ming_github_token'),null);
assert.equal(restored.storage.getItem('ai-ustaz-pilot-v1'),'A private ai-ustaz-pilot-v1');
await assert.rejects(restored.restoreEncrypted(archive),/empty/);
const wrong=await boot(B,new Map());await assert.rejects(wrong.restoreEncrypted(archive),/another account/);
const corrupted=JSON.parse(archive);const firstPacket=JSON.parse(corrupted.records[0][1]);firstPacket.ct=(firstPacket.ct[0]==='A'?'B':'A')+firstPacket.ct.slice(1);corrupted.records[0][1]=JSON.stringify(firstPacket);
const tamperDisk=new Map(),tamper=await boot(A,tamperDisk);await assert.rejects(tamper.restoreEncrypted(JSON.stringify(corrupted)));assert.ok(![...tamperDisk.keys()].some(k=>k.startsWith('intil-vault-v1:')));
const fullDisk=new Map(),full=await boot(A,fullDisk);quotaAfter=2;writes=0;await assert.rejects(full.restoreEncrypted(archive));quotaAfter=null;assert.ok(writes>=3);assert.ok(![...fullDisk.keys()].some(k=>k.startsWith('intil-vault-v1:')));
console.log('PASS same-account portable encrypted backup + restore, excluded credentials, wrong account/tamper/quota rejection and no overwrite.');
console.log('PASS account vault: verified auth UUID, origin checks, no-store, unauthenticated denial, AES-GCM ciphertext, 25 private keys, distinct accounts and guest, reload, tamper and cross-account rejection, quota and stale writes, explicit legacy copy without credentials.');

// Plain backup import must stage encrypted packets, preserve omitted sections,
// reject credential keys and roll back if the second write runs out of space.
const txDisk=new Map(),tx=await boot(A,txDisk);
tx.storage.setItem('app_tasks','[{"id":"old"}]');tx.storage.setItem('app_notes','[{"id":"original-note"}]');tx.storage.setItem('app_calendar_events','[]');assert.ok(await tx.flush());
const oldDisk=new Map(txDisk);
oneShotAfter=1;writes=0;await assert.rejects(tx.replaceBackupEntries([['app_tasks','[{"id":"new"}]'],['app_notes','[]']]));oneShotAfter=null;
assert.deepEqual([...txDisk],[...oldDisk]);assert.equal(tx.storage.getItem('app_tasks'),'[{"id":"old"}]');assert.equal(tx.storage.getItem('app_notes'),'[{"id":"original-note"}]');
await assert.rejects(tx.replaceBackupEntries([['ming_github_token','not allowed']]));assert.deepEqual([...txDisk],[...oldDisk]);
assert.ok(await tx.replaceBackupEntries([['app_tasks','[{"id":"restored"}]'],['app_theme_mode','dark']]));
assert.equal(tx.storage.getItem('app_calendar_events'),'[]');assert.equal(tx.storage.getItem('app_notes'),'[{"id":"original-note"}]');
const txAgain=await boot(A,txDisk);assert.equal(txAgain.storage.getItem('app_tasks'),'[{"id":"restored"}]');assert.equal(txAgain.storage.getItem('app_theme_mode'),'dark');assert.doesNotMatch(JSON.stringify([...txDisk]),/restored|original-note/);
const txGuest=await boot({configured:true,account:null},new Map());assert.ok(await txGuest.replaceBackupEntries([['app_tasks','[]']]));assert.equal(txGuest.storage.getItem('app_tasks'),'[]');
console.log('PASS transactional plaintext backup restore: staged encryption, rollback on mid-write quota exception, credential rejection, omitted sections, guest mode.');

// The user-facing restore path commits and freezes writes BEFORE requesting
// a refresh. A refresh that throws or is blocked is not a failed restore.
const committedDisk=new Map();let reloadAttempts=0;
const committed=await boot(A,committedDisk,()=>{reloadAttempts++;throw Error('navigation blocked')});
committed.storage.setItem('app_tasks','[{"id":"old-task"}]');
committed.storage.setItem('app_notes','[{"id":"keep-note"}]');
assert.ok(await committed.flush());
assert.equal(await committed.restoreBackupEntries([['app_tasks','[{"id":"saved-task"}]']]),'saved-refresh-required');
assert.equal(reloadAttempts,1);
assert.equal(committed.storage.getItem('app_tasks'),'[{"id":"saved-task"}]');
assert.throws(()=>committed.storage.setItem('app_tasks','[{"id":"stale-ui"}]'),/restore in progress/);
assert.throws(()=>committed.storage.removeItem('app_tasks'),/restore in progress/);
assert.equal(await committed.flush(),false);
assert.equal(await committed.reload(),false);
assert.equal(reloadAttempts,1);
assert.equal(await committed.restoreBackupEntries([['app_tasks','[]']]),'rejected');
const committedAgain=await boot(A,committedDisk);
assert.equal(committedAgain.storage.getItem('app_tasks'),'[{"id":"saved-task"}]');
assert.equal(committedAgain.storage.getItem('app_notes'),'[{"id":"keep-note"}]');

// A rejected/fully rolled-back transaction can safely continue editing.
oneShotAfter=1;writes=0;
assert.equal(await committedAgain.restoreBackupEntries([['app_tasks','[]'],['app_notes','[]']]),'rejected');
oneShotAfter=null;
assert.equal(committedAgain.storage.getItem('app_tasks'),'[{"id":"saved-task"}]');
committedAgain.storage.setItem('app_tasks','[{"id":"edited-after-rejection"}]');assert.ok(await committedAgain.flush());

// Persistent failure after first write also prevents rollback. Distinguish
// uncertainty and block the old in-memory state, including on account switch.
const uncertainDisk=new Map();let uncertainReloads=0;
const uncertain=await boot(A,uncertainDisk,()=>uncertainReloads++);
uncertain.storage.setItem('app_tasks','[{"id":"prior-task"}]');
uncertain.storage.setItem('app_notes','[{"id":"prior-note"}]');assert.ok(await uncertain.flush());
quotaAfter=1;writes=0;
assert.equal(await uncertain.restoreBackupEntries([['app_tasks','[{"id":"partially-saved"}]'],['app_notes','[]']]),'rollback-uncertain');
quotaAfter=null;
assert.equal(uncertainReloads,0);
assert.throws(()=>uncertain.storage.setItem('app_tasks','[]'),/restore in progress/);
assert.equal(await uncertain.flush(),false);
await uncertain.sessionChanged();
assert.equal(uncertain.mode(),'locked');assert.equal(uncertain.account(),null);assert.equal(uncertainReloads,0);
assert.throws(()=>uncertain.storage.getItem('app_tasks'),/locked/);
const inspected=await boot(A,uncertainDisk);
assert.equal(inspected.storage.getItem('app_tasks'),'[{"id":"partially-saved"}]');
assert.equal(inspected.storage.getItem('app_notes'),'[{"id":"prior-note"}]');

// If an unrelated dirty key fails its PRE-commit flush, no replacement starts.
const preDisk=new Map(),pre=await boot(A,preDisk);
pre.storage.setItem('app_tasks','[{"id":"retained"}]');assert.ok(await pre.flush());
quota=true;pre.storage.setItem('app_notes','[{"id":"pending"}]');
assert.equal(await pre.restoreBackupEntries([['app_tasks','[]']]),'rejected');
assert.equal(pre.storage.getItem('app_tasks'),'[{"id":"retained"}]');
quota=false;assert.ok(await pre.flush());
console.log('PASS restore status: blocked refresh remains committed, stale writes and flush blocked, successful rollback can retry, uncertain rollback locks account switch and preserves plaintext isolation, preflight flush failure rejects before restore.');
