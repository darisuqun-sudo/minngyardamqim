import assert from 'node:assert/strict';
import {createHmac,randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {offlineFixtureEnv} from './offline-fixture-env.mjs';
import {feedbackLocations,feedbackCategories,validFeedback} from '../src/feedback.ts';
offlineFixtureEnv();
Object.assign(process.env,{APP_RUNTIME:'vercel-supabase',VERCEL:'1',VERCEL_ENV:'fixture',SUPABASE_URL:'http://127.0.0.1:43103',SUPABASE_SECRET_KEY:'sb_secret_local_fixture',VISITOR_IDENTITY_KEY:'a'.repeat(64),ADMIN_PASSWORD:'synthetic-password-for-fixture'});
const key=process.env.VISITOR_IDENTITY_KEY, native=globalThis.fetch;
const uid=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
const token=uid.map(id=>[Buffer.from('{"alg":"none"}').toString('base64url'),Buffer.from(JSON.stringify({session_id:id})).toString('base64url'),'fixture-signature'].join('.'));
const cookie=i=>'intil_visitor_session='+token[i];
const rows=new Map(),counts=new Map(),calls=[];
let adminActive=false,mode='normal';
const user=i=>({role:'authenticated',id:uid[i],email:createHmac('sha256',key).update('intil:visitor:fixture'+i).digest('hex').slice(0,48)+'@visitors.intil.invalid',app_metadata:{intil_username:'fixture'+i}});
globalThis.fetch=async(input,options)=>{
 const url=new URL(String(input));assert.equal(url.origin,process.env.SUPABASE_URL,'nonlocal provider forbidden');
 const headers=new Headers(options.headers),detail=options.body?JSON.parse(options.body):undefined;
 assert.equal(headers.get('apikey'),process.env.SUPABASE_SECRET_KEY);
 calls.push(url.pathname);
 if(url.pathname==='/auth/v1/user'){
   assert.equal(headers.has('sb-forwarded-for'),false);
   const i=token.indexOf(headers.get('authorization')?.slice(7));
   return i<0?Response.json({}, {status:401}):Response.json(user(i));
 }
 if(url.pathname==='/rest/v1/rpc/minng_submit_feedback'){
   assert.deepEqual(Object.keys(detail).sort(),['p_bucket','p_category','p_location','p_message','p_receipt']);
   assert.match(detail.p_bucket,/^[0-9a-f]{64}$/);assert.match(detail.p_receipt,/^[0-9a-f]{32}$/);
   assert.ok(!JSON.stringify(detail).includes('fixture0')&&!JSON.stringify(detail).includes(uid[0]));
   if(mode==='fail')return Response.json({}, {status:503});
   if(mode==='fake')return Response.json({kind:'accepted',receipt:'0'.repeat(32)});
   if(mode==='full')return Response.json({kind:'full'});
   const existing=rows.get(detail.p_receipt);
   const payload={receipt:detail.p_receipt,category:detail.p_category,location:detail.p_location,message:detail.p_message};
   if(existing)return Response.json(JSON.stringify(payload)===JSON.stringify(Object.fromEntries(Object.keys(payload).map(k=>[k,existing[k]])))?{kind:'accepted',receipt:detail.p_receipt}:{kind:'conflict'});
   if((counts.get(detail.p_bucket)||0)>=3)return Response.json({kind:'limited',retryAfter:123});
   counts.set(detail.p_bucket,(counts.get(detail.p_bucket)||0)+1);
   rows.set(detail.p_receipt,{...payload,created_at:'2026-12-27T00:00:00Z',reviewed:false});
   return Response.json({kind:'accepted',receipt:detail.p_receipt});
 }
 if(url.pathname==='/rest/v1/rpc/minng_take_login_attempt')return Response.json(0);
 if(url.pathname==='/rest/v1/minng_counters')return new Response(null,{status:204});
 if(url.pathname==='/rest/v1/rpc/minng_save_session'){adminActive=true;return Response.json(true);}
 if(url.pathname==='/rest/v1/rpc/minng_check_session')return Response.json(adminActive);
 if(url.pathname==='/rest/v1/minng_feedback'){
   if(options.method==='PATCH'){
     assert.deepEqual(detail,{reviewed:true});
     const row=rows.get(url.searchParams.get('receipt').slice(3));
     if(row)row.reviewed=true;return Response.json(row?[{receipt:row.receipt,reviewed:true}]:[]);
   }
   assert.equal(url.searchParams.get('select'),'receipt,category,location,message,created_at,reviewed');
   assert.equal(url.searchParams.get('limit'),'51');
   return Response.json([...rows.values()].slice(Number(url.searchParams.get('offset')),Number(url.searchParams.get('offset'))+51));
 }
 throw Error('Unexpected provider request '+url.pathname);
};
const {default:handler}=await import('../api/index.js');
const server=createServer(handler).listen(0,'127.0.0.1');await once(server,'listening');
const nonce=()=>randomBytes(16).toString('hex');
const payload={category:'instructions',location:'lesson-12',message:'Instructions unclear for the separate trial.'};
async function req(route,{method='GET',data,auth,attempt=nonce(),extra={}}={}){
 const headers={'X-Forwarded-Proto':'https',...extra};
 if(auth)headers.cookie=auth;
 if(data!==undefined){headers['Content-Type']='application/json';headers['X-Feedback-Attempt']=attempt;}
 const [path,query]=route.split('?');return native('http://127.0.0.1:'+server.address().port+'/api?__route='+path+(query?'&'+query:''),{method,headers,body:data!==undefined?JSON.stringify(data):undefined});
}
const submit=(data=payload,auth=cookie(0),attempt=nonce(),extra={})=>req('account/feedback',{method:'POST',data,auth,attempt,extra});
try{
 assert.ok(validFeedback(payload));
 const migration=readFileSync('supabase/migrations/202612270001_private_feedback.sql','utf8');
 const sqlLocations=[...migration.matchAll(/\b(?:location|p_location) (?:not )?in \(([^)]+)\)/g)].map(m=>[...m[1].matchAll(/'([^']+)'/g)].map(x=>x[1]));
 assert.equal(sqlLocations.length,2);sqlLocations.forEach(list=>assert.deepEqual(list,feedbackLocations));
 const client=readFileSync('public/assets/feedback-v1.js','utf8');
 for(const loc of feedbackLocations.filter(v=>v.startsWith('tool-')))assert.ok(client.includes("'"+loc.slice(5)+"'"));
 for(const cat of feedbackCategories)assert.ok(client.includes("'"+cat+"'"));
 const before=calls.length;
 assert.equal((await req('account/feedback/status')).status,200);
 assert.deepEqual(await(await req('account/feedback/status')).json(),{signedIn:false});
 assert.equal((await submit(payload,'')).status,401);
 assert.equal((await submit(payload,'minngyardamqim_admin='+nonce().repeat(2))).status,401);
 assert.equal((await submit(payload,cookie(0),nonce(),{origin:'https://other.invalid'})).status,403);
 assert.equal((await req('admin/feedback',{auth:cookie(0)})).status,401);
 assert.equal(calls.length,before,'guest/cross-origin/admin auth invoked no feedback store');
 assert.deepEqual(await(await req('account/feedback/status',{auth:cookie(0)})).json(),{signedIn:true});
 for(const data of [{...payload,extra:'private sentinel'},{...payload,location:'lesson-33'},{...payload,location:'lesson-12?token=bad'},{...payload,category:'bogus'},{...payload,message:'x'.repeat(1001)},{...payload,message:'Contact learner@example.invalid'},{...payload,message:'password = synthetic123'},{...payload,message:'key '+('AI'+'za'+'x'.repeat(35))},{...payload,message:'foo\u202e spoof message'}]){
   const n=calls.length;assert.equal((await submit(data)).status,400);assert.equal(calls.length,n);
 }
 assert.equal((await submit({...payload,message:'x'.repeat(9000)})).status,413);
 assert.equal((await submit(payload,cookie(0),'invalid')).status,400);
 assert.equal((await submit(payload,cookie(0),nonce(),{'Content-Encoding':'gzip'})).status,415);
 console.log('PASS feedback input validation, allowlist parity, guest/wrong cookie/CSRF and protected admin');
 const n=nonce();const first=await submit(payload,cookie(0),n);assert.equal(first.status,201);assert.equal(first.headers.get('cache-control'),'no-store');
 const receipt=await first.json();assert.deepEqual(Object.keys(receipt),['receipt']);assert.match(receipt.receipt,/^[a-f0-9]{32}$/);
 const replay=await submit(payload,cookie(0),n);assert.equal(replay.status,201);assert.deepEqual(await replay.json(),receipt);assert.equal(rows.size,1);
 assert.equal((await submit({...payload,message:'Updated synthetic text'},cookie(0),n)).status,409);
 mode='fail';assert.equal((await submit()).status,503);mode='fake';assert.equal((await submit()).status,503);mode='full';assert.equal((await submit()).status,503);mode='normal';assert.equal(rows.size,1);
 assert.equal((await submit({...payload,message:'<img src=x onerror=alert(1)> synthetic text'})).status,201);
 assert.equal((await submit({...payload,message:'Third synthetic report'})).status,201);
 const limited=await submit();assert.equal(limited.status,429);assert.equal(limited.headers.get('retry-after'),'123');
 assert.equal((await submit(payload,cookie(1))).status,201);assert.equal(counts.size,2);
 console.log('PASS feedback exact receipt only on persisted result, idempotent replay, conflict, failure and separate account throttles');
 const login=await req('admin/login',{method:'POST',data:{password:process.env.ADMIN_PASSWORD}});assert.equal(login.status,200);
 const admin=login.headers.get('set-cookie').split(';')[0];
 const state=await req('admin/feedback',{auth:admin});assert.equal(state.status,200);assert.equal(state.headers.get('cache-control'),'no-store');
 const {records,more}=await state.json();assert.equal(records.length,4);assert.equal(more,false);
 assert.ok(records.some(x=>x.message.includes('<img src=x')));
 assert.ok(records.every(x=>Object.keys(x).sort().join(',')==='category,created_at,location,message,receipt,reviewed'));
 assert.equal((await req('admin/feedback?page=41',{auth:admin})).status,400);
 const review={receipt:receipt.receipt,confirm:true};
 assert.equal((await req('admin/feedback/review',{method:'POST',data:review,auth:cookie(0)})).status,401);
 assert.equal((await req('admin/feedback/review',{method:'POST',data:{...review,confirm:false},auth:admin})).status,400);
 assert.equal((await req('admin/feedback/review',{method:'POST',data:review,auth:admin,extra:{origin:'https://other.invalid'}})).status,403);
 assert.equal((await req('admin/feedback/review',{method:'POST',data:review,auth:admin})).status,200);
 assert.equal(rows.get(receipt.receipt).reviewed,true);assert.equal(rows.size,4);
 process.env.VERCEL_ENV='preview';
 const m=calls.filter(x=>x.includes('minng_feedback')||x.includes('minng_submit_feedback')).length;
 assert.equal((await submit(payload,cookie(1))).status,503);
 assert.equal((await req('account/feedback/status',{auth:cookie(1)})).status,503);
 assert.equal((await req('admin/feedback',{auth:admin})).status,503);
 assert.equal((await req('admin/feedback/review',{method:'POST',data:review,auth:admin})).status,503);
 assert.equal(calls.filter(x=>x.includes('minng_feedback')||x.includes('minng_submit_feedback')).length,m);
 console.log('PASS private admin inbox and reviewed-only status, preview disabled even with configured store');
}finally{globalThis.fetch=native;await new Promise(resolve=>server.close(resolve));}
