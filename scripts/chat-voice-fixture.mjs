import assert from 'node:assert/strict';
import {once} from 'node:events';
import {offlineFixtureEnv} from './offline-fixture-env.mjs';

offlineFixtureEnv();
const nativeFetch=globalThis.fetch;
const calls=[];
let mode='success';
const ttsCalls=[];
const pcm=Buffer.alloc(80);
for(let i=0;i<pcm.length;i+=2)pcm.writeInt16LE(i%4===0?1200:-1200,i);
function wav(samples) {
  const h=Buffer.alloc(44);h.write('RIFF',0);h.writeUInt32LE(36+samples.length,4);h.write('WAVEfmt ',8);
  h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(24000,24);
  h.writeUInt32LE(48000,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(samples.length,40);
  return Buffer.concat([h,samples]);
}
// Tiny synthetic silent containers; the provider response is mocked.
const audio='GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwEAAAAAAAIeEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggFATbuMU6uEHFO7a1OsggII7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAWwAAAAAAABZUrmvlrgEAAAAAAABc14EBc8WI4J3P/x+gSV2cgQAitZyDdW5kiIEAhoZBX09QVVNWqoNjLqBWu4QExLQAg4EC4ZGfgQG1iEDXcAAAAAAAYmSBEGOik09wdXNIZWFkAQE4AcBdAAAAAAASVMNn/HNzn2PAgGfImUWjh0VOQ09ERVJEh4xMYXZmNjEuNy4xMDNzc9djwItjxYjgnc//H6BJXWfIokWjh0VOQ09ERVJEh5VMYXZjNjEuMTkuMTAxIGxpYm9wdXNnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAwLjEwODAwMDAwMAAfQ7Z1wueBAKOHgQAAgNj//qOHgQAVgNj//qOHgQApgNj//qOHgQA9gNj//qOHgQBRgNj//qCQoYeBAGUA2P/+daKEAM3+YBxTu2uRu4+zgQC3iveBAfGCAcHwgQM=';
const mp4Audio='AAAAHGZ0eXBNNEEgAAACAE00QSBpc29taXNvMgAAAwptb292AAAAbG12aGQAAAAAAAAAAAAAAAAAAAPoAAAAZAABAAABAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAACNXRyYWsAAABcdGtoZAAAAAMAAAAAAAAAAAAAAAEAAAAAAAAAZAAAAAAAAAAAAAAAAQEAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAACRlZHRzAAAAHGVsc3QAAAAAAAAAAQAAAGQAAAQAAAEAAAAAAa1tZGlhAAAAIG1kaGQAAAAAAAAAAAAAAAAAAF3AAAANYFXEAAAAAAAtaGRscgAAAAAAAAAAc291bgAAAAAAAAAAAAAAAFNvdW5kSGFuZGxlcgAAAAFYbWluZgAAABBzbWhkAAAAAAAAAAAAAAAkZGluZgAAABxkcmVmAAAAAAAAAAEAAAAMdXJsIAAAAAEAAAEcc3RibAAAAGpzdHNkAAAAAAAAAAEAAABabXA0YQAAAAAAAAABAAAAAAAAAAAAAQAQAAAAAF3AAAAAAAA2ZXNkcwAAAAADgICAJQABAASAgIAXQBUAAAAAAQ2IAAAHOgWAgIAFEwhW5QAGgICAAQIAAAAgc3R0cwAAAAAAAAACAAAAAwAABAAAAAABAAABYAAAABxzdHNjAAAAAAAAAAEAAAABAAAABAAAAAEAAAAkc3RzegAAAAAAAAAAAAAABAAAABUAAAAEAAAABAAAAAQAAAAUc3RjbwAAAAAAAAABAAADNgAAABpzZ3BkAQAAAHJvbGwAAAACAAAAAf//AAAAHHNiZ3AAAAAAcm9sbAAAAAEAAAAEAAAAAQAAAGF1ZHRhAAAAWW1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALGlsc3QAAAAkqXRvbwAAABxkYXRhAAAAAQAAAABMYXZmNjEuNy4xMDMAAAAIZnJlZQAAACltZGF03gIATGF2YzYxLjE5LjEwMQACMEAOARggBwEYIAcBGCAH';
globalThis.fetch=async (input,init)=>{
  const url=new URL(input instanceof Request?input.url:String(input));
  if(url.hostname!=='generativelanguage.googleapis.com')throw new Error('Non-fixture provider traffic blocked.');
  const data=init?.body?JSON.parse(init.body):await input.clone().json();
  if(url.pathname.includes('flash-tts')){
    ttsCalls.push(url.pathname);
    assert.match(url.pathname,/gemini-3.8-flash-tts/);
    assert.equal(data.contents[0].parts[0].text,'ئۇيغۇرچە ئاۋاز سىنىقى');
    assert.deepEqual(data.generationConfig.responseModalities,['AUDIO']);
    assert.equal(data.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,'Algieba');
    if(mode==='tts-quota')return Response.json({error:{code:429,status:'RESOURCE_EXHAUSTED',message:'fixture quota'}},{status:429});
    if(mode==='tts-timeout')return Response.json({error:{code:504,status:'DEADLINE_EXCEEDED',message:'fixture timeout'}},{status:504});
    if(mode==='tts-unavailable')return Response.json({error:{code:503,status:'UNAVAILABLE',message:'fixture unavailable'}},{status:503});
    const bytes=mode==='tts-raw'?pcm:mode==='tts-silent'?wav(Buffer.alloc(80)):mode==='tts-invalid'?Buffer.from('not audio'):wav(pcm);
    return Response.json({candidates:[{content:{role:'model',parts:[{inlineData:{mimeType:mode==='tts-raw'?'audio/L16;rate=24000':'audio/wav',data:bytes.toString('base64')}}]},finishReason:'STOP'}]});
  }
  const inline=data.contents.flatMap(c=>c.parts||[]).find(p=>p.inlineData)?.inlineData;
  assert.equal(inline.data,mode==='mp4'?mp4Audio:audio,'provider receives exact base64 bytes, not a data URI');
  assert.equal(inline.mimeType,mode==='mp4'?'audio/m4a':'audio/webm');
  calls.push(url.pathname);
  if(mode==='quota')return Response.json({error:{code:429,status:'RESOURCE_EXHAUSTED',message:'fixture quota'}},{status:429});
  if(mode==='bad')return Response.json({error:{code:400,status:'INVALID_ARGUMENT',message:'fixture bad'}},{status:400});
  if(mode==='fallback' && url.pathname.includes('gemini-3.1-flash-lite'))return Response.json({error:{code:404,status:'NOT_FOUND',message:'fixture unavailable'}},{status:404});
  if(mode==='empty')return Response.json({candidates:[{content:{role:'model',parts:[{text:'[NO_SPEECH]'}]},finishReason:'STOP'}]});
  return Response.json({candidates:[{content:{role:'model',parts:[{text:'ئەسسالامۇ ئەلەيكۇم Gemini'}]},finishReason:'STOP'}]});
};
const {app}=await import('../server.ts');
const server=app.listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
async function post(body,status,code){
  const result=await nativeFetch(base+'/api/transcribe-voice',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  const data=await result.json();assert.equal(result.status,status,JSON.stringify(data));if(code)assert.equal(data.code,code);return data;
}
const valid={audioBase64:audio,mimeType:'audio/webm;codecs=opus',language:'ug'};
try{
  await post(valid,503,'VOICE_NOT_CONFIGURED');
  for(const body of [{},{...valid,audioBase64:{}},{...valid,audioBase64:'garbage!'},{...valid,language:'x'},{...valid,audioBase64:'AAAA='}])await post(body,400,'INVALID_AUDIO');
  await post({...valid,mimeType:'text/html'},415,'UNSUPPORTED_AUDIO');
  await post({...valid,audioBase64:'A'.repeat(3_750_004)},413,'AUDIO_TOO_LARGE');
  assert.equal(calls.length,0);
  process.env.GEMINI_API_KEY='fixture-only-never-real';
  const first=await post(valid,200);
  assert.equal(first.transcript,'ئەسسالامۇ ئەلەيكۇم Gemini','real mixed script retained');
  assert.equal(calls.length,1);
  await post({...valid,audioBase64:'data:audio/webm;codecs=opus;base64,'+audio},200);
  mode='mp4';await post({...valid,audioBase64:mp4Audio,mimeType:'audio/mp4'},200);
  assert.equal(calls.length,3);
  mode='empty';await post(valid,422,'NO_SPEECH');assert.equal(calls.length,4);
  mode='quota';await post(valid,429,'VOICE_RATE_LIMIT');assert.equal(calls.length,5,'no hidden SDK retry or model retry on quota');
  mode='bad';await post(valid,502,'TRANSCRIPTION_FAILED');assert.equal(calls.length,6,'invalid request does not retry');
  mode='fallback';await post(valid,200);assert.equal(calls.length,8,'explicit unavailable model permits one fallback');
  assert.match(calls.at(-1),/gemini-flash-latest/);
  async function speech(status){
    const response=await nativeFetch(base+'/api/text-to-speech',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:'ئۇيغۇرچە ئاۋاز سىنىقى',language:'ug',voice:'Algieba'})});
    const data=await response.json();assert.equal(response.status,status,JSON.stringify(data));return data;
  }
  mode='tts-wav';const rendered=await speech(200);assert.deepEqual(Buffer.from(rendered.audioBase64,'base64'),wav(pcm),'WAV passed through without double RIFF header');
  mode='tts-raw';const raw=await speech(200);assert.deepEqual(Buffer.from(raw.audioBase64,'base64'),wav(pcm));
  mode='tts-silent';assert.equal((await speech(502)).code,'TTS_INVALID_AUDIO');
  mode='tts-invalid';assert.equal((await speech(502)).code,'TTS_INVALID_AUDIO');
  mode='tts-quota';assert.equal((await speech(429)).code,'TTS_RATE_LIMIT');assert.equal(ttsCalls.length,5,'no hidden retries on TTS quota');
  mode='tts-timeout';assert.equal((await speech(504)).code,'TTS_TIMEOUT');
  mode='tts-unavailable';assert.equal((await speech(502)).code,'TTS_UNAVAILABLE');assert.equal(ttsCalls.length,7,'no retry for unavailable or timeout');
  console.log('PASS TTS: documented current Uyghur-capable model, exact WAV and raw PCM compatibility, silent/invalid output rejected, bounded quota failure.');
  console.log('PASS voice endpoint: no-provider, type/size/MIME validation, codec-bearing data URI compatibility, exact raw audio bytes, M4A, mixed script, honest no speech/error, no quota retry, bounded fallback.');
}finally{globalThis.fetch=nativeFetch;delete process.env.GEMINI_API_KEY;await new Promise(resolve=>server.close(resolve));}
