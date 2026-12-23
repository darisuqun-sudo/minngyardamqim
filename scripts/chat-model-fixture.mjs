import assert from 'node:assert/strict';
import { once } from 'node:events';
import { offlineFixtureEnv } from './offline-fixture-env.mjs';
import { GEMINI_MODELS, DEFAULT_GEMINI_MODEL_ID, selectableChatModels, normalizeSavedChatModel } from '../src/data/geminiModels.ts';
import { chatModels, defaultChatModel } from '../src/siteConfig.ts';
import { parseLocalBackup } from '../src/localWorkspaceBackup.ts';

offlineFixtureEnv();
assert.equal(defaultChatModel, DEFAULT_GEMINI_MODEL_ID);
assert.deepEqual(chatModels.map(x=>x.id), selectableChatModels.map(x=>x.id));
assert.equal(normalizeSavedChatModel('gemini-helium'), 'gemini-helium');
assert.equal(normalizeSavedChatModel('gemini-4-carbon'), defaultChatModel);
assert.deepEqual(parseLocalBackup(JSON.stringify({appId:'smart-assistant-build',version:'3.1',data:{gemini_selected_model:'gemini-3.1-pro-preview'}})),[['gemini_selected_model',defaultChatModel]]);
const nativeFetch=globalThis.fetch;
let calls=[], mode='ok', reported;
globalThis.fetch=async (input,init)=>{
  const url=new URL(input instanceof Request?input.url:String(input));
  assert.equal(url.hostname,'generativelanguage.googleapis.com','no live calls');
  const model=url.pathname.match(/\/models\/([^:]+):generateContent$/)?.[1];
  assert.ok(model);calls.push(model);
  if(mode==='quota') return Response.json({error:{code:429,status:'RESOURCE_EXHAUSTED',message:'quota'}},{status:429});
  if(mode==='down') return Response.json({error:{code:503,status:'UNAVAILABLE',message:'down'}},{status:503});
  if(mode==='missing') return Response.json({error:{code:404,status:'NOT_FOUND',message:'unavailable'}},{status:404});
  return Response.json({candidates:[{content:{role:'model',parts:[{text:'fixture exact model reply'}]},finishReason:'STOP'}],...(reported?{modelVersion:reported}:{})});
};
const {app}=await import('../server.ts');
const server=app.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const request=async (model, status)=>{
  const body={messages:[{role:'user',content:'fixture'}], ...(model!==undefined?{model}:{})};
  const response=await nativeFetch(base+'/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();
  assert.equal(response.status,status,JSON.stringify(data));
  return data;
};
try {
  const catalog=await (await nativeFetch(base+'/api/gemini/models')).json();
  assert.deepEqual(catalog.activeModels.filter(x=>x.selectable).map(x=>x.id),selectableChatModels.map(x=>x.id));
  assert.equal(catalog.defaultModel,defaultChatModel);
  process.env.GEMINI_API_KEY='fixture-only-never-real';
  for(const model of [...GEMINI_MODELS.filter(x=>x.chatAvailability!=='free').map(x=>x.id),'gemini-4-argon','gemini-flash-latest','anything','',{},null]) {
    const before=calls.length;
    const result=await request(model,400);assert.equal(result.code,'CHAT_MODEL_DISABLED');assert.equal(calls.length,before);
  }
  for(const model of selectableChatModels) {
    const before=calls.length, result=await request(model.id,200);
    assert.deepEqual(calls.slice(before),[model.id]);assert.equal(result.modelRequested,model.id);assert.equal(result.modelUsed,model.id);
  }
  reported='gemini-3.8-flash-20261212';const result=await request('gemini-3.8-flash',200);
  assert.equal(result.modelUsed,reported);assert.equal(result.modelRequested,'gemini-3.8-flash');
  reported=undefined;
  const defaultReply=await request(undefined,200);assert.equal(defaultReply.modelRequested,defaultChatModel);
  for(const [failure,status,code] of [['down',503,'CHAT_MODEL_UNAVAILABLE'],['quota',429,'CHAT_MODEL_QUOTA'],['missing',503,'CHAT_MODEL_UNAVAILABLE']]) {
    mode=failure;const before=calls.length;const error=await request('gemini-3.8-flash',status);
    assert.equal(error.code,code);assert.equal(error.modelRequested,'gemini-3.8-flash');
    assert.deepEqual(calls.slice(before),['gemini-3.8-flash'],'never silently retry or switch to Lite');
    assert.equal(error.reply,undefined);
  }
  console.log('PASS explicit chat model allowlist, free model selection and actual version, blocked paid/media/unknown IDs, default preference, legacy backup, no provider retry or model substitution.');
} finally {globalThis.fetch=nativeFetch;delete process.env.GEMINI_API_KEY;await new Promise(resolve=>server.close(resolve));}
