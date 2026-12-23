import assert from 'node:assert/strict';
import {commitImageGallery} from '../src/utils/imageGalleryCommit.ts';
function adapter(raw='old'){
 let value=raw,scope='account-A',writes=0,calls=0,failSet=false,flushes=[true],changeScope=false;
 return {store:{
   getItem:()=>value,
   setItem:(_,next)=>{if(failSet)throw Error('quota');writes++;value=next;},
   removeItem:()=>{writes++;value=null;},
   flush:async()=>{calls++;if(changeScope)scope='account-B';return flushes.shift()??false;},
   scope:()=>scope
 },value:()=>value,writes:()=>writes,calls:()=>calls,quota:()=>{failSet=true;},flush:(...values)=>{flushes=values;},switchOnFlush:()=>{changeScope=true;}};
}
let a=adapter();
assert.equal(await commitImageGallery(a.store,'account-A','old','new'),'saved');assert.equal(a.value(),'new');
a=adapter();a.quota();assert.equal(await commitImageGallery(a.store,'account-A','old','new'),'unchanged');assert.equal(a.value(),'old');
a=adapter();a.flush(false,true);assert.equal(await commitImageGallery(a.store,'account-A','old','new'),'unchanged');assert.equal(a.value(),'old');assert.equal(a.writes(),2);
a=adapter();a.flush(false,false);assert.equal(await commitImageGallery(a.store,'account-A','old','new'),'uncertain');
a=adapter('other');assert.equal(await commitImageGallery(a.store,'account-A','old','new'),'conflict');assert.equal(a.value(),'other');assert.equal(a.writes(),0);
a=adapter();a.switchOnFlush();assert.equal(await commitImageGallery(a.store,'account-A','old','new'),'uncertain');assert.equal(a.writes(),1);
a=adapter(null);a.flush(false,true);assert.equal(await commitImageGallery(a.store,'account-A',null,'new'),'unchanged');assert.equal(a.value(),null);
console.log('PASS gallery persistence: confirmed flush, quota, rollback, uncertain result, concurrent record and account scope protection.');
// Actual enhancement route, with no live provider or real key.
const {offlineFixtureEnv}=await import('./offline-fixture-env.mjs');
const {once}=await import('node:events');
const {DEFAULT_GEMINI_MODEL_ID}=await import('../src/data/geminiModels.ts');
offlineFixtureEnv();
const nativeFetch=globalThis.fetch;let calls=0,mode='good';
globalThis.fetch=async(input,init)=>{
 const url=new URL(input instanceof Request?input.url:String(input));assert.equal(url.hostname,'generativelanguage.googleapis.com');
 assert.equal(url.pathname.match(/\/models\/([^:]+):generateContent$/)?.[1],DEFAULT_GEMINI_MODEL_ID);calls++;
 const body=JSON.parse(init.body);assert.match(body.systemInstruction.parts[0].text,/draft prompt suggestion only/);
 if(mode==='quota')return Response.json({error:{code:429,status:'RESOURCE_EXHAUSTED',message:'fixture'}},{status:429});
 const result=mode==='bad'?{enhancedPromptEn:'x'.repeat(1801),enhancedPromptUg:'text',suggestedTags:[]}:{enhancedPromptEn:'Blue circle with gentle lighting',enhancedPromptUg:'كۆك چەمبەر',suggestedTags:['art']};
 return Response.json({candidates:[{content:{role:'model',parts:[{text:JSON.stringify(result)}]},finishReason:'STOP'}]});
};
const {app}=await import('../server.ts');const server=app.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const body={prompt:'Blue circle',style:'digital-art',language:'ug'};
async function post(payload,status){const r=await nativeFetch(base+'/api/image/enhance-prompt',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});const data=await r.json();assert.equal(r.status,status,JSON.stringify(data));return data}
try{
 await post(body,503);assert.equal(calls,0);
 process.env.GEMINI_API_KEY='fixture-only-never-real';await post({...body,style:'unknown'},400);assert.equal(calls,0);
 const answer=await post(body,200);assert.equal(answer.enhancedPromptEn,'Blue circle with gentle lighting');
 mode='bad';await post(body,503); // oversized suggestion rejected
 mode='quota';const before=calls;await post(body,429);assert.equal(calls,before+1);
 console.log('PASS image prompt enhancement: actual route, bounded draft, exact free model, quota with no second request.');
}finally{globalThis.fetch=nativeFetch;delete process.env.GEMINI_API_KEY;await new Promise(resolve=>server.close(resolve));}
