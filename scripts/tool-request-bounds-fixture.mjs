import assert from 'node:assert/strict';
import { once } from 'node:events';
import { offlineFixtureEnv } from './offline-fixture-env.mjs';
import { financeProviderInput, validFlashcardRequest, validQuickToolRequest, validMoodRequest } from '../src/utils/toolRequestBounds.ts';
import { validToolResult } from '../src/utils/toolResults.ts';
const legacy = {transactions:[{type:'expense',category:'food',amount:0.10,title:'PRIVATE ORIGINAL LABEL',note:'PRIVATE ORIGINAL NOTE',date:'2026-12-22',id:'PRIVATE ID'},
 {type:'expense',category:'food',amount:0.20},{type:'income',category:'private custom label',amount:'20.00'}],
 budgetGoals:[{category:'food',monthlyLimit:'100.00',spent:'0.30',period:'2026-12',id:'PRIVATE ID'},{category:'private custom label',monthlyLimit:10,spent:1}],
 language:'ug'};
const projected=financeProviderInput(legacy);
assert.deepEqual(projected.transactions,[{category:'food',type:'expense',amount:'0.30'},{category:'other',type:'income',amount:'20.00'}]);
assert.deepEqual(projected.budgetGoals,[{category:'food',monthlyLimit:'100.00',spent:'0.30',period:'2026-12'}]);
assert.doesNotMatch(JSON.stringify(projected),/PRIVATE|custom label|2026-12-22/);
assert.equal(financeProviderInput({...legacy,transactions:[{type:'expense',category:'food',amount:-100}]}),null);
assert.deepEqual(financeProviderInput({...legacy,budgetGoals:[{category:'food',monthlyLimit:100,spent:80}]}).budgetGoals,[{category:'food',monthlyLimit:'100.00'}]);
assert.ok(validFlashcardRequest({topic:'A class',count:6,language:'ug'}));
assert.ok(!validFlashcardRequest({topic:'A class',count:1000}));
assert.ok(!validFlashcardRequest({topic:{}}));
assert.ok(!validQuickToolRequest({toolType:'unknown',input:'Test'}));
assert.ok(!validQuickToolRequest({toolType:'translate',input:'Test',targetLang:'unapproved'}));
assert.ok(validQuickToolRequest({toolType:'translate',input:'Test',targetLang:'Ug'} )===false);
assert.ok(validQuickToolRequest({toolType:'translate',input:'Test',targetLang:'Uyghur (ئۇيغۇرچە)'}));
assert.ok(!validMoodRequest({mood:'calm',moodLevel:0,reflectionText:'Hi'}));
assert.ok(validMoodRequest({mood:'calm',moodLevel:4,reflectionText:'Hi',gratitudeNotes:['A']}));
const card={deckTitle:'Set',cards:[{front:'Q',back:'A'}],quizzes:[{question:'Q?',options:['A','B'],correctIndex:0,explanation:'Reason'}]};
assert.ok(validToolResult('generate-flashcards',card));
// Optional malformed hint values are discarded by the client, not a reason
// to discard otherwise valid cards. Only bound usable string hints here.
assert.ok(validToolResult('generate-flashcards',{...card,cards:[{...card.cards[0],hint:{malformed:true}}]}));
assert.ok(!validToolResult('generate-flashcards',{...card,cards:[{...card.cards[0],hint:'x'.repeat(501)}]}));
assert.ok(!validToolResult('generate-flashcards',{...card,cards:Array(13).fill(card.cards[0])}));
assert.ok(!validToolResult('generate-flashcards',{...card,quizzes:[{...card.quizzes[0],options:['A',' a ']}]}));
// Actual Express route, fake provider (never an external API call).
offlineFixtureEnv();
const nativeFetch=globalThis.fetch;let prompts=[],responseText='Synthetic general budgeting text';
globalThis.fetch=async(input,init)=>{
 const url=new URL(input instanceof Request?input.url:String(input));
 assert.equal(url.hostname,'generativelanguage.googleapis.com');assert.match(url.pathname,/:generateContent$/);
 const payload=JSON.parse(init.body);prompts.push(payload.contents[0].parts[0].text);
 return Response.json({candidates:[{content:{role:'model',parts:[{text:responseText}]},finishReason:'STOP'}]});
};
const {app}=await import('../server.ts');
const server=app.listen(0,'127.0.0.1');await once(server,'listening');
const post=async(path,body,status)=>{const r=await nativeFetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.equal(r.status,status,await r.clone().text()); return r.json();};
try {
 process.env.GEMINI_API_KEY='fixture-only-never-real';
 await post('finance-advisor',legacy,200);
 assert.match(prompts.at(-1),/"amount":"0.30"/);
 assert.doesNotMatch(prompts.at(-1),/PRIVATE|custom label|2026-12-22/);
 const invalid=[['finance-advisor',{...legacy,transactions:[{category:'food',type:'expense',amount:'oops'}]}],['generate-flashcards',{topic:'Text',count:200}],['ai-tool',{toolType:'summarize',input:'x'.repeat(32001)}],['mindfulness/reflect-mood',{mood:'calm',moodLevel:10}]];
 for(const [path,body] of invalid){const before=prompts.length;await post(path,body,400);assert.equal(prompts.length,before);}
 responseText=JSON.stringify(card);await post('generate-flashcards',{topic:'A lesson',count:2,language:'ug'},200);
 responseText='General text';await post('ai-tool',{toolType:'summarize',input:'Synthetic paragraph'},200);
 responseText=JSON.stringify({empathyMessage:'Kindness',mindfulQuote:'Pause',actionableAdvice:'Take a break'});
 await post('mindfulness/reflect-mood',{mood:'calm',moodLevel:4,gratitudeNotes:['A'],reflectionText:'Synthetic entry',language:'ug'},200);
 console.log('PASS finance provider boundary drops individual details even for legacy clients; flashcard, quick tool and reflection bounds reject oversized/invalid inputs before mocked AI.');
} finally {globalThis.fetch=nativeFetch;delete process.env.GEMINI_API_KEY;await new Promise(resolve=>server.close(resolve));}
