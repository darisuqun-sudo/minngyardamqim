import assert from 'node:assert/strict';
import {once} from 'node:events';
import {offlineFixtureEnv} from './offline-fixture-env.mjs';
import {DEFAULT_GEMINI_MODEL_ID} from '../src/data/geminiModels.ts';
offlineFixtureEnv();
const nativeFetch=globalThis.fetch;
let responseModel,mode='valid',calls=0;
globalThis.fetch=async(input,init)=>{
  const url=new URL(input instanceof Request?input.url:String(input));
  assert.equal(url.hostname,'generativelanguage.googleapis.com','no live requests');
  assert.equal(url.pathname.match(/\/models\/([^:]+):generateContent$/)?.[1],DEFAULT_GEMINI_MODEL_ID);
  calls++;
  const body=JSON.parse(init.body);
  assert.match(body.systemInstruction.parts[0].text,/Never invent execution, test success/);
  assert.equal(body.generationConfig.maxOutputTokens,8192);
  if(mode==='quota')return Response.json({error:{code:429,status:'RESOURCE_EXHAUSTED',message:'fixture limit'}},{status:429});
  return Response.json({candidates:[{content:{role:'model',parts:[{text:JSON.stringify(mode==='invalid'?{}:responseModel)}]},finishReason:'STOP'}]});
};
const {app}=await import('../server.ts');
const server=app.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
const cases={
 generate:[{prompt:'Add 2',language:'javascript'},{title:'Draft',code:'return 2;',language:'javascript',explanation:'Draft',timeComplexity:'O(1)',spaceComplexity:'O(1)',bestPractices:['test']}],
 debug:[{code:'bad',language:'python'},{fixedCode:'print(2)',rootCause:'Example',changesSummary:['fix'],preventionTips:['test']}],
 explain:[{code:'return 2',language:'javascript'},{summary:'Example',lineByLine:[{section:'line',explanation:'example'}],dataStructuresAndPatterns:[],suggestedImprovements:[],timeAndSpaceComplexity:'O(1)'}],
 convert:[{code:'print(2)',fromLanguage:'python',toLanguage:'javascript'},{convertedCode:'console.log(2)',explanation:'Example',caveatsAndDifferences:[],bestPractices:['test']}],
 'sql-builder':[{prompt:'Small table',dbType:'sqlite'},{schemaSql:'CREATE TABLE sample(id INT);',erdSummary:'Example',sampleQueries:[{queryTitle:'All',sql:'SELECT * FROM sample'}],performanceTips:['test']}],
 regex:[{prompt:'Digits',testString:'12'},{pattern:'\\d+',flags:'',explanation:'Digits',tokenBreakdown:[],sampleMatches:['12'],sampleNonMatches:['x']}]
};
async function post(path,body,status){const r=await nativeFetch(base+'/api/code/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const data=await r.json();assert.equal(r.status,status,JSON.stringify(data));return data}
try{
 await post('generate',cases.generate[0],503);assert.equal(calls,0);
 process.env.GEMINI_API_KEY='fixture-only-never-real';
 for(const [route,[body,expected]] of Object.entries(cases)){
   responseModel=expected;mode='valid';const before=calls;
   assert.deepEqual(await post(route,body,200),expected);assert.equal(calls,before+1);
   mode='invalid';await post(route,body,502);
   mode='quota';const quota=calls;await post(route,body,429);assert.equal(calls,quota+1);
 }
 await post('run-python',{code:'print(1)'},410);
 console.log('PASS coding API: all six draft routes, exact free model, invalid results, quota without retry, server Python stays disabled.');
}finally{globalThis.fetch=nativeFetch;delete process.env.GEMINI_API_KEY;await new Promise(resolve=>server.close(resolve));}
