import assert from 'node:assert/strict';
import { boundedCreationText, validContractInput, validPromptInput, fillPrompt, promptPlaceholderNames, MEMO_TEXT_LIMIT, PROMPT_TEXT_LIMIT, readablePromptTemplate, readableVoiceMemo } from '../src/utils/creationToolInputs.ts';
import { offlineFixtureEnv, blockNonlocalFixtureFetch } from './offline-fixture-env.mjs';

const contract={type:'job',title:'Fixture employment draft',parties:{partyA:'Example A',partyB:''},keyTerms:'Use placeholders for missing details.',language:'en'};
assert.equal(validContractInput(contract),true);
for(const input of [{...contract,title:'   '},{...contract,type:'unknown'},{...contract,parties:null},{...contract,language:'bad'},{...contract,keyTerms:'x'.repeat(12001)},{...contract,parties:{partyA:{},partyB:''}}]) assert.equal(validContractInput(input),false);
const vars=[{name:'constructor',label:'literal',type:'text'},{name:'code',label:'code',defaultValue:'$& {{constructor}}',type:'text'}];
assert.deepEqual(promptPlaceholderNames('{{ constructor }} and {{code}} {{constructor}}'),['constructor','code']);
assert.deepEqual(fillPrompt('{{constructor}} {{code}}',vars,{}),{filled:'{{constructor}} $& {{constructor}}',missing:['constructor']});
assert.deepEqual(fillPrompt('{{constructor}} {{code}}',vars,{constructor:'literal {{code}}'}),{filled:'literal {{code}} $& {{constructor}}',missing:[]});
assert.equal(validPromptInput({filledPrompt:'Test',systemPrompt:'',language:'ug'}),true);
assert.equal(validPromptInput({filledPrompt:'x'.repeat(PROMPT_TEXT_LIMIT+1),systemPrompt:'',language:'ug'}),false);
assert.equal(boundedCreationText(' ',MEMO_TEXT_LIMIT),false);

assert.equal(readablePromptTemplate(null),false);
assert.equal(readablePromptTemplate({id:'legacy',variables:[]}),false);
assert.equal(readableVoiceMemo({id:'legacy',tags:[],actionItems:[]}),false);
offlineFixtureEnv();blockNonlocalFixtureFetch();
const {app} = await import('../server.ts');
const server=app.listen(0,'127.0.0.1');
try {
  await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});
  const base='http://127.0.0.1:'+server.address().port+'/api/';
  const requests=[
    ['contract/generate',{...contract,parties:'invalid'}],
    ['contract/generate',{...contract,title:''}],
    ['run-prompt-template',{filledPrompt:' ',systemPrompt:'',language:'en'}],
    ['run-prompt-template',{filledPrompt:'ok',systemPrompt:[],language:'ug'}],
    ['process-voice-memo',{rawTranscript:{not:'text'},language:'en'}],
    ['process-voice-memo',{rawTranscript:'x'.repeat(MEMO_TEXT_LIMIT+1),language:'en'}],
    ['process-voice-memo',{rawTranscript:'hello',language:'bad'}],
    ['process-voice-memo',{rawTranscript:'  ',language:'en'}],
  ];
  for(const [route,body] of requests){
    const result=await fetch(base+route,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
    assert.equal(result.status,400,route); assert.equal(typeof (await result.json()).error,'string');
  }
}finally{server.close()}
console.log('PASS contract/prompt/memo request bounds, literal placeholders/prototype keys, malformed input rejection without provider calls.');
