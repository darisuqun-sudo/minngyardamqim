import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import ts from 'typescript';
import {uiText} from '../src/data/interfaceCopy.ts';
import {visitorAccountText} from '../src/data/visitorAccountCopy.ts';
import {requestChatReply} from '../src/utils/chatTransport.ts';
import {chatFailureText} from '../src/utils/chatFailure.ts';
import {chatProviderFailure} from '../server/providerSafety.ts';

assert.deepEqual(chatProviderFailure(Error('secret'),true),{status:504,code:'CHAT_TIMEOUT',providerStatus:undefined});
assert.deepEqual(chatProviderFailure({status:504},false),{status:504,code:'CHAT_TIMEOUT',providerStatus:504});
assert.deepEqual(chatProviderFailure({status:429},true),{status:429,code:'CHAT_MODEL_QUOTA',providerStatus:429});
// Every existing account label, notice and mapped error retains its exact translation.
const source=ts.createSourceFile('VisitorAccountControl.tsx',await readFile('src/components/VisitorAccountControl.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const labels=new Set();const walk=node=>{if(ts.isStringLiteral(node))labels.add(node.text);ts.forEachChild(node,walk)};walk(source);
for(const label of labels)for(const lang of ['ug','en','tr','ar'])assert.equal(visitorAccountText(lang,label),uiText(lang,label),lang+': '+label);
const html=await readFile('dist/index.html','utf8');
const main=html.match(/src="(\/assets\/index-[^"]+\.js)"/)[1];
const mainBytes=await readFile('dist'+main);const raw=mainBytes.length,gzip=gzipSync(mainBytes).length;
// Baseline measured using the same Vite build and gzip defaults (673249 / 218609).
assert.ok(raw<580000,raw);assert.ok(gzip<185000,gzip);
console.log('PASS: initial entry size reduced from 673249 / 218609 gzip bytes to',raw,'/',gzip,'gzip bytes; account translations unchanged.');

let calls=0;const transport=(response)=>async(url,options)=>{calls++;assert.equal(url,'/api/chat');assert.equal(options.method,'POST');assert.equal(options.cache,'no-store');assert.ok(options.signal);return response;};
let result=await requestChatReply('{}','en',{online:false,fetcher:transport(Response.json({}))});
assert.equal(calls,0);assert.equal(result.message,chatFailureText('en','CHAT_OFFLINE'));
result=await requestChatReply('{}','en',{online:true,fetcher:transport(Response.json({code:'CHAT_MODEL_QUOTA',providerStatus:429,error:'SECRET'},{status:429,headers:{'Retry-After':'33'}}))});
assert.equal(calls,1);assert.match(result.message,/HTTP 429/);assert.match(result.message,/33 seconds/);assert.doesNotMatch(result.message,/SECRET/);
result=await requestChatReply('{}','en',{online:true,fetcher:transport(new Response('<html>gateway sensitive string</html>',{status:503}))});
assert.equal(result.message,chatFailureText('en','CHAT_SITE_UNAVAILABLE'));assert.doesNotMatch(result.message,/sensitive/);
result=await requestChatReply('{}','en',{online:true,fetcher:transport(Response.json({reply:'',modelUsed:'gemini-3.1-flash-lite'}))});
assert.equal(result.message,chatFailureText('en','CHAT_RESPONSE_INVALID'));
result=await requestChatReply('{}','en',{online:true,fetcher:async()=>{throw Error('network secret')}});
assert.equal(result.message,chatFailureText('en','CHAT_NETWORK_ERROR'));
result=await requestChatReply('{}','en',{online:true,timeoutMs:10,fetcher:async(_,options)=>new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(Error('timeout')),{once:true}))});
assert.equal(result.message,chatFailureText('en','CHAT_TIMEOUT'));
result=await requestChatReply('{}','en',{online:true,fetcher:transport(Response.json({reply:'fixture',modelUsed:'gemini-3.1-flash-lite'}))});
assert.deepEqual(result,{ok:true,reply:'fixture',modelUsed:'gemini-3.1-flash-lite'});assert.equal(calls,4);
console.log('PASS: offline sends zero requests, gateway/quota/network/timeout/invalid response distinguish, one explicit model request, no raw errors.');
