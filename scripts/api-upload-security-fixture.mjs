import assert from 'node:assert/strict';
import {once} from 'node:events';
import {gzipSync} from 'node:zlib';
import {offlineFixtureEnv} from './offline-fixture-env.mjs';
import {credentialAttachmentPath,skipProjectEntry,boundedAttachmentText,containsLikelyCredential} from '../src/utils/attachmentPolicy.ts';
import {chatRequestBody,canSendChatMessage} from '../src/utils/chatRequest.ts';
import {matchesMediaSignature,validateAudioInput} from '../server/mediaValidation.ts';
import {aiRequestCategory} from '../server/durableAiRate.ts';
import {readFile} from 'node:fs/promises';

for(const name of ['.env','.envrc','project/.envrc.local','infra/terraform.tfstate.backup','infra/.terraform/config.json','.ENV.local','src/.env.production','project/.aws/config','C:\\repo\\.ssh\\config','api/private.pem','client_secret_prod.json','project/.git/config','id_ed25519','keys/test.p12','.npmrc','token.json'])assert.ok(credentialAttachmentPath(name),name);
for(const name of ['src/main.ts','readme.md','about.json','photo.png','audio.webm'])assert.equal(credentialAttachmentPath(name),false,name);
assert.ok(skipProjectEntry('app/node_modules/example.js'));assert.ok(skipProjectEntry('app/.git/config'));assert.equal(skipProjectEntry('app/src/index.ts'),false);
assert.ok(boundedAttachmentText('x'.repeat(70000)).startsWith('[Only an excerpt'));assert.equal(boundedAttachmentText('x'.repeat(70000)).length,60000);
const protectedAtt={id:'a',type:'file',name:'.env.local',mimeType:'text/plain',size:38,textContent:'SYNTHETIC_SECRET_NEVER_SEND'};
const msg={id:'m',role:'user',content:'fixture',timestamp:'now',attachments:[protectedAtt]};
const oldBody=chatRequestBody([msg],undefined,'gemini-3.1-flash-lite');
assert.ok(oldBody);assert.doesNotMatch(oldBody,/SYNTHETIC_SECRET_NEVER_SEND|\.env\.local/);assert.match(oldBody,/Protected file omitted/);
const providerCanaries=['sk'+'-proj-'+'x'.repeat(80),'sk'+'-ant-'+'x'.repeat(70),'AK'+'IA'+'X'.repeat(16),'xox'+'b-'+'x'.repeat(40),'sk'+'_live_'+'x'.repeat(30)];
for(const canary of providerCanaries){
 assert.ok(containsLikelyCredential(canary));
 const hidden=chatRequestBody([{...msg,attachments:[{...protectedAtt,name:'ordinary.txt',textContent:canary}]}],undefined,'gemini-3.1-flash-lite');
 assert.ok(hidden&&!hidden.includes(canary));assert.match(hidden,/Protected file omitted/);
}
assert.equal(containsLikelyCredential('Use YOUR_API_KEY and sk-example-placeholder in a guide'),false);
const image='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j0c8AAAAASUVORK5CYII=';
const invalid=Buffer.from('<html>synthetic</html>').toString('base64');
assert.equal(matchesMediaSignature(Buffer.from(image,'base64'),'image/png'),true);
assert.equal(matchesMediaSignature(Buffer.from(invalid,'base64'),'image/png'),false);
assert.equal(matchesMediaSignature(Buffer.from(image,'base64'),'image/jpeg'),false);
const wav=Buffer.alloc(46);wav.write('RIFF');wav.writeUInt32LE(38,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(2,40);
const audio=wav.toString('base64');
assert.ok(validateAudioInput(audio,'audio/wav').ok);assert.ok(!validateAudioInput('data:audio/webm;base64,'+audio,'audio/wav').ok);
assert.ok(!validateAudioInput(invalid,'audio/wav').ok);
assert.ok(!canSendChatMessage('text',Array.from({length:26},(_,i)=>({...protectedAtt,id:String(i),name:'safe.txt'}))));
offlineFixtureEnv();
const nativeFetch=globalThis.fetch;let calls=[];
globalThis.fetch=async(input,init)=>{
 const url=new URL(input instanceof Request?input.url:String(input));
 assert.equal(url.hostname,'generativelanguage.googleapis.com','No external provider access');
 calls.push(JSON.parse(init.body));
 return Response.json({candidates:[{content:{role:'model',parts:[{text:'fixture reply'}]},finishReason:'STOP'}]});
};
const {app}=await import('../server.ts');
const server=app.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
const chat={messages:[{role:'user',content:'valid'}]};
async function post(route,body,expected,headers={},raw=false){
 const res=await nativeFetch(base+route,{method:'POST',headers:{'content-type':'application/json',...headers},body:raw?body:JSON.stringify(body)});
 assert.equal(res.status,expected,await res.clone().text());assert.equal(res.headers.get('cache-control'),'no-store');return res.json();
}
try{
 process.env.GEMINI_API_KEY='fixture-only-never-real';
 const routes=[...String(await readFile(new URL('../server.ts',import.meta.url))).matchAll(/app\.post\("(\/api\/[^"]+)"/g)].map(m=>m[1]).filter(r=>aiRequestCategory('POST',r));routes.push('/api/ustaz/tutor');
 // Every cost-bearing route refuses cross-site/sibling browser requests before provider lookup.
 for(const route of routes)await post(route,{},403,{'sec-fetch-site':'cross-site',origin:'https://unrelated.example'});
 await post('/api/chat',chat,403,{'sec-fetch-site':'same-site',origin:'https://sibling.invalid'});
 await post('/api/chat',chat,415,{'content-type':'text/plain'});
 await post('/api/chat',gzipSync(JSON.stringify(chat)),415,{'content-encoding':'gzip'},true);
 await post('/api/chat','{invalid JSON',400,{},true);
 await post('/api/code/generate',{prompt:'x'.repeat(530000)},413);
 await post('/api/ustaz/tutor',{lesson:1,mode:'question',question:'x'.repeat(3100)},413);
 const withAttachment=(att)=>({messages:[{role:'user',content:'fixture',attachments:[att]}]});
 for(const att of [
    {type:'image',name:'fake.png',mimeType:'image/png',base64Data:invalid},
    {name:'fake.jpeg',mimeType:'image/jpeg',base64Data:image},
    {name:'test.svg',mimeType:'image/svg+xml',base64Data:invalid},
    {name:'.env.production',textContent:'SYNTHETIC_SECRET_NEVER_SEND',mimeType:'text/plain'},
    {name:'private.pem',textContent:'SYNTHETIC_SECRET_NEVER_SEND',mimeType:'text/plain'},
    {name:'fake.pdf',mimeType:'application/pdf',base64Data:image},
 ])await post('/api/chat',withAttachment(att),400);
 for(const canary of providerCanaries)await post('/api/chat',withAttachment({name:'ordinary.txt',textContent:canary,mimeType:'text/plain'}),400);
 await post('/api/chat',withAttachment({name:'.envrc',textContent:'synthetic config: do not send',mimeType:'text/plain'}),400);
 for(const route of ['/api/transcribe-voice','/api/process-voice-memo']){
  await post(route,{audioBase64:invalid,mimeType:'audio/wav',language:'ug'},400);
  await post(route,{audioBase64:'data:audio/webm;base64,'+audio,mimeType:'audio/wav',language:'ug'},400);
  await post(route,{audioBase64:audio,mimeType:'text/html',language:'ug'},415);
 }
 await post('/api/process-voice-memo',{audioBase64:invalid,mimeType:'audio/wav',rawTranscript:'fixture text',language:'ug'},400);
 assert.equal(calls.length,0,'invalid requests never reach provider');
 await post('/api/chat',withAttachment({name:'photo.png',mimeType:'image/png',base64Data:image}),200,{origin:base,'sec-fetch-site':'same-origin'});
 assert.ok(calls.at(-1).contents[0].parts.some(p=>p.inlineData?.data===image));
 await post('/api/chat',withAttachment({name:'notes.txt',mimeType:'text/plain',textContent:'safe fixture text'}),200);
 await post('/api/transcribe-voice',{audioBase64:audio,mimeType:'audio/wav',language:'en'},200);
 assert.equal(calls.at(-1).contents[0].parts[0].inlineData.data,audio);
 await post('/api/chat',JSON.parse(oldBody),200);
 assert.doesNotMatch(JSON.stringify(calls.at(-1)),/SYNTHETIC_SECRET_NEVER_SEND|\.env\.local/);
 console.log('PASS stage 3: '+routes.length+' route origin checks, uncompressed JSON/size bounds, media signature mismatch, both audio routes, secret-like file omission and valid media/text controls; no live provider traffic.');
} finally {globalThis.fetch=nativeFetch;delete process.env.GEMINI_API_KEY;await new Promise(r=>server.close(r));}
