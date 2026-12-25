import assert from 'node:assert/strict';
import {once} from 'node:events';
import {offlineFixtureEnv} from './offline-fixture-env.mjs';
import {chatRequestBody,canSendChatMessage} from '../src/utils/chatRequest.ts';
import {createVisitorAccounts} from '../server/visitorAccounts.ts';
import {createHmac} from 'node:crypto';
import express from 'express';
offlineFixtureEnv();
const nativeFetch=globalThis.fetch;
let calls=[], mode='ok';
globalThis.fetch=async(input,init)=>{
 const url=new URL(input instanceof Request?input.url:String(input));
 assert.equal(url.hostname,'generativelanguage.googleapis.com','no live provider');
 const model=url.pathname.match(/\/models\/([^:]+):generateContent$/)?.[1];assert.ok(model);
 calls.push({model,body:JSON.parse(init.body)});
 if(mode==='quota')return Response.json({error:{code:429,status:'RESOURCE_EXHAUSTED',message:'fixture quota'}},{status:429});
 return Response.json({modelVersion:model,candidates:[{content:{role:'model',parts:[{text:'Synthetic result'}]},finishReason:'STOP'}]});
};
const {app}=await import('../server.ts');
const server=app.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
async function post(path,body,status){const r=await nativeFetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.equal(r.status,status,await r.clone().text());return r.json()}
try{
 process.env.GEMINI_API_KEY='fixture-only-never-real';
 const before=calls.length;
 const invalid=[
 ['/api/code/generate',{prompt:[]}],['/api/code/generate',{prompt:'x'.repeat(16001)}],['/api/code/generate',{prompt:'valid',includeTests:'false'}],
 ['/api/code/debug',{code:{}}],['/api/code/debug',{code:'x',errorLog:'x'.repeat(16001)}],
 ['/api/code/explain',{code:'x'.repeat(64001)}],['/api/code/convert',{code:'x',fromLanguage:'a\nnew instruction'}],
 ['/api/code/sql-builder',{prompt:'valid',dbType:'any'}],['/api/code/regex',{prompt:'valid',testString:[]}],
 ['/api/analyze-doc',{title:'fixture',content:'x'.repeat(64001)}],['/api/analyze-web-article',{articleText:'x'.repeat(64001)}],
 ['/api/optimize-schedule',{date:'not date',tasks:[]}],['/api/optimize-schedule',{date:'2026-02-30',tasks:[{taskRef:0,title:'x',estimatedMinutes:30}]}],
 ['/api/optimize-schedule',{date:'2026-12-24',tasks:[{taskRef:0,title:'x',estimatedMinutes:30},{taskRef:0,title:'y',estimatedMinutes:30}]}],
 ['/api/generate-morning-briefing',{tasks:'wrong'}],['/api/text-to-speech',{text:'hello',voice:'unknown'}],['/api/text-to-speech',{text:'https://example.invalid'}],
 ['/api/chat',{messages:Array.from({length:41},()=>({role:'user',content:'x'}))}],
 ['/api/chat',{messages:[{role:'user',content:'x',attachments:[{mimeType:'text/html',base64Data:'dGVzdA=='}]}]}],
 ['/api/chat',{messages:[{role:'user',content:'x',attachments:[{mimeType:'image/png',base64Data:'not-base64'}]}]}],
 ['/api/chat',{messages:[{role:'user',content:'x',attachments:[null]}]}],
 ['/api/chat',{messages:[{role:'bogus',content:'x'}]}],
 ['/api/generate-plan',{projectIdea:'hello',model:'gemini-4-carbon'}],
 ['/api/ai-tool',{toolType:'summarize',input:'hello',model:'nonexistent'}]
 ];
 for(const [path,body] of invalid)await post(path,body,400);
 await post('/api/code/generate',{prompt:'x'.repeat(540000)},413);
 await post('/api/chat',{messages:[{role:'user',content:'x'.repeat(4_400_000)}]},413);
 assert.equal(calls.length,before,'invalid requests reach no provider');
 const response=await post('/api/generate-plan',{projectIdea:'fixture',model:'gemini-3.8-flash'},200);
 assert.equal(response.modelUsed,'gemini-3.8-flash');assert.equal(calls.at(-1).model,'gemini-3.8-flash');
 await post('/api/ai-tool',{toolType:'summarize',input:'fixture'},200);assert.equal(calls.at(-1).model,'gemini-3.1-flash-lite');
 mode='quota';const q=calls.length;await post('/api/generate-plan',{projectIdea:'fixture',model:'gemini-3.8-flash'},429);assert.equal(calls.length,q+1);
 mode='ok';const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j0c8AAAAASUVORK5CYII=';
 const a={id:'a',type:'image',name:'fixture.png',size:4,mimeType:'image/png',base64Data:png,dataUrl:'data:image/png;base64,'+png};
 const message={id:'m',role:'user',content:'fixture',timestamp:'now',attachments:[a]};
 const body=chatRequestBody([message],undefined,'gemini-3.1-flash-lite');
 assert.ok(body);assert.equal(JSON.parse(body).messages[0].attachments[0].dataUrl,undefined);
 assert.ok(canSendChatMessage('fixture',[a]));assert.equal(canSendChatMessage('x'.repeat(64001),[]),false);
 const old={...message,attachments:[{...a,base64Data:'A'.repeat(3_800_000)}]};
 assert.doesNotMatch(chatRequestBody([old,message],undefined,'gemini-3.1-flash-lite'),/A{100}/);
 await post('/api/chat',JSON.parse(body),200);
 assert.equal(calls.at(-1).body.contents[0].parts.find(x=>x.inlineData).inlineData.data,png);
 console.log('PASS independent audit: path-sized JSON, six coding endpoints, calendar/article/memo/chat inputs, MIME/base64, no duplicate inline Data URL, exact selected free model, no quota fallback and zero invalid provider calls.');
}finally{globalThis.fetch=nativeFetch;delete process.env.GEMINI_API_KEY;await new Promise(r=>server.close(r));}
// Mock auth provider and rate storage; never request or send a real email.
const oldEnv={...process.env};
process.env.SUPABASE_URL='https://fixture.supabase.co';
process.env.SUPABASE_SECRET_KEY='fixture-only';
process.env.VISITOR_IDENTITY_KEY='a'.repeat(64);
process.env.VISITOR_VERIFIED_EMAIL_ENABLED='1';
const buckets=[];
const expected=action=>createHmac('sha256',process.env.VISITOR_IDENTITY_KEY).update('intil:visitor:verify:'+action+':fake@example.invalid').digest('hex');
const store={configured:true,takeLoginAttempt:async bucket=>{buckets.push(bucket);return [expected('confirm'),expected('reset')].includes(bucket)?15:0}};
const auth=express();auth.use('/api/account',createVisitorAccounts(store));
const as=auth.listen(0,'127.0.0.1');await once(as,'listening');
let authCalls=0;globalThis.fetch=async()=>{authCalls++;throw Error('Never contact provider on limited email')};
try{
 for(const action of ['confirm','reset']){
  const r=await nativeFetch('http://127.0.0.1:'+as.address().port+'/api/account/'+action,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'fake@example.invalid',password:'fixture-password-123',code:'12345678'})});
  assert.equal(r.status,429,await r.clone().text());assert.equal(r.headers.get('retry-after'),'15');assert.equal(buckets.at(-1),expected(action));
 }
 assert.equal(authCalls,0);assert.ok(buckets.every(x=>/^[a-f0-9]{64}$/.test(x)));
 console.log('PASS independent audit: confirm/reset recipient cooldown uses separately scoped opaque HMAC buckets; no OTP provider call when limited.');
}finally{globalThis.fetch=nativeFetch;await new Promise(r=>as.close(r));for(const k of Object.keys(process.env))if(!(k in oldEnv))delete process.env[k];Object.assign(process.env,oldEnv);}
