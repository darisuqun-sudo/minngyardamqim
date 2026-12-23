import assert from 'node:assert/strict';
import {fluxConfig,generateFluxImage,validFluxInput,fluxModel} from '../server/fluxImage.ts';
import {cropRect,safeRasterDataUrl} from '../src/utils/imageCrop.ts';

const env={CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_WORKERS_AI_TOKEN:'test_token_only_not_a_real_secret',CLOUDFLARE_AI_FREE_ONLY:'1'};
assert.equal(fluxConfig({}),undefined);
assert.equal(fluxConfig({...env,CLOUDFLARE_AI_FREE_ONLY:'0'}),undefined);
assert.equal(fluxConfig({...env,CLOUDFLARE_ACCOUNT_ID:'bad/id'}),undefined);
const cfg=fluxConfig(env);
assert.ok(cfg);
assert.ok(validFluxInput('a beautiful blue circle','digital-art','16:9'));
assert.ok(!validFluxInput('x'.repeat(1801),'digital-art','1:1'));
assert.ok(!validFluxInput('test','unknown','1:1'));
assert.ok(!validFluxInput('test','digital-art','2:2'));
const raster='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j0c8AAAAASUVORK5CYII=';
let calls=0;
const success=await generateFluxImage(cfg,'blue circle','digital-art','16:9',async(url,opts)=>{
 calls++;
 assert.equal(url,'https://api.cloudflare.com/client/v4/accounts/'+env.CLOUDFLARE_ACCOUNT_ID+'/ai/run/'+fluxModel);
 assert.equal(opts.redirect,'error');
 assert.ok(opts.signal);
 assert.equal(new Headers(opts.headers).get('authorization'),'Bearer '+env.CLOUDFLARE_WORKERS_AI_TOKEN);
 const payload=JSON.parse(opts.body);
 assert.equal(payload.steps,4);
 assert.deepEqual(Object.keys(payload).sort(),['prompt','steps']);
 assert.match(payload.prompt,/16:9 crop/);
 return Response.json({success:true,result:{image:raster}});
});
assert.equal(calls,1);
assert.equal(success.ok,true);assert.ok(safeRasterDataUrl(success.imageUrl));
for(const [status,code] of [[429,'image_quota'],[403,'image_provider_access'],[401,'image_provider_access'],[408,'image_timeout'],[500,'image_provider_error']]){
 const res=await generateFluxImage(cfg,'test','digital-art','1:1',async()=>new Response('provider private details secret',{status}));
 assert.deepEqual(res,{ok:false,status:status===429?429:status===401||status===403?503:status===408?504:502,code,providerStatus:status});
}
for(const response of [
 {success:false,result:{image:raster}},
 {success:true,result:{image:'AAAA'}},
 {success:true,result:{}},
 {success:true,result:{image:'data:image/svg+xml;base64,AAAA'}},
 {success:true,result:{image:'A'.repeat(3500004)}},
]){
 const res=await generateFluxImage(cfg,'test','digital-art','1:1',async()=>Response.json(response));
 assert.equal(res.ok,false);assert.equal(res.code,'image_invalid_response');
}
let badCalls=0;assert.equal((await generateFluxImage(cfg,'x'.repeat(1801),'digital-art','1:1',async()=>{badCalls++;throw Error('never')})).status,400);assert.equal(badCalls,0);
assert.deepEqual(cropRect(1024,1024,'16:9'),{x:0,y:224,width:1024,height:576});
assert.deepEqual(cropRect(1024,1024,'9:16'),{x:224,y:0,width:576,height:1024});
assert.deepEqual(cropRect(1024,1024,'4:3'),{x:0,y:128,width:1024,height:768});
assert.ok(!safeRasterDataUrl('javascript:alert(1)'));
console.log('PASS free-only FLUX config, fixed outbound model, one request, quota errors, raster validation and output framing.');

// Uyghur image prompts are translated before image inference, retaining the
// original description and the actual English description. No image request
// is spent on a failed or untranslated result.
const ug='مېھىرلىك كۆزلىرى چاقناپ تۇرغان، نېئون نۇرلار بىلەن بېزەلگەن ئاق ۋە خروم مېتاللىق سايبېرپانك ياردەمچى روبوت';
const english='A friendly cyberpunk assistant robot made of white and chrome metal, with glowing eyes and neon lights.';
let seen=[];
const translated=await generateFluxImage(cfg,ug,'cyberpunk','1:1',async(url,opts)=>{
 seen.push({url,body:JSON.parse(opts.body)});
 assert.equal(new Headers(opts.headers).get('authorization'),'Bearer '+env.CLOUDFLARE_WORKERS_AI_TOKEN);
 if(seen.length===1){
   assert.match(url,/\/ai\/run\/@cf\/qwen\/qwen3\.8-27b$/);
   assert.equal(seen[0].body.messages[1].content,ug);
   assert.equal(seen[0].body.store,false);
   assert.equal(seen[0].body.stream,false);
   return Response.json({success:true,result:{choices:[{message:{content:english},finish_reason:'stop'}]}});
 }
 assert.match(url,/\/ai\/run\/@cf\/black-forest-labs\/flux-1-schnell$/);
 assert.equal(seen[1].body.steps,4);
 assert.ok(seen[1].body.prompt.includes(english));
 assert.ok(!seen[1].body.prompt.includes(ug));
 return Response.json({success:true,result:{image:raster}});
});
assert.equal(seen.length,2);assert.equal(translated.ok,true);assert.equal(translated.revisedPrompt,english);
for(const [reply,status,code] of [
 [Response.json({success:true,result:{choices:[{message:{content:ug},finish_reason:'stop'}]}}),502,'image_translation_failed'],
 [Response.json({success:true,result:{response:'TRANSLATION_UNAVAILABLE'}}),502,'image_translation_failed'],
 [Response.json({success:true,result:{choices:[{message:{content:english},finish_reason:'length'}]}}),502,'image_translation_failed'],
 [Response.json({success:true,result:{response:'<think>guess</think>'+english}}),502,'image_translation_failed'],
 [new Response('private provider details',{status:429}),429,'image_quota'],
 [new Response('private provider details',{status:403}),503,'image_provider_access'],
]){
 let count=0;
 const result=await generateFluxImage(cfg,ug,'cyberpunk','1:1',async()=>{count++;return reply;});
 assert.equal(count,1);assert.deepEqual(result,{ok:false,status,code});
}
console.log('PASS Uyghur prompts translated before FLUX, English bypass, original retained, invalid or refused translation fails closed, and no wasted image call.');

const diagnostic=await generateFluxImage(cfg,'blue circle','digital-art','1:1',async()=>Response.json({errors:[{code:5007,message:'private provider data'}]},{status:400}));
assert.deepEqual(diagnostic,{ok:false,status:502,code:'image_provider_error',providerStatus:400,providerCode:5007});
assert.ok(!JSON.stringify(diagnostic).includes('private'));
console.log('PASS sanitized image-provider HTTP status and numeric diagnostic without private messages.');
