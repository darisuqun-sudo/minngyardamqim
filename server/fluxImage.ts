/** Fixed Cloudflare free-plan image backend. Never calls paid Gemini images or an arbitrary URL. */
export const fluxModel = '@cf/black-forest-labs/flux-1-schnell';
export const fluxPromptLimit = 1800;
export const fluxRatios = new Set(['1:1','16:9','9:16','4:3','3:2']);
const styles = new Set(['digital-art','photorealistic','logo','ui-design','anime','watercolor','cyberpunk','sketch']);
const maxResponseBytes=4_000_000;
const maxBase64=3_500_000;
type FluxConfig = {accountId:string; token:string};
export function fluxConfig(env: Record<string,string|undefined> = process.env): FluxConfig|undefined {
  const accountId=env.CLOUDFLARE_ACCOUNT_ID?.trim()??'';
  const token=env.CLOUDFLARE_WORKERS_AI_TOKEN?.trim()??'';
  // Operator must first verify the Workers Free account. The provider enforces
  // its free daily allocation. This flag is not a billing API verification.
  if(env.CLOUDFLARE_AI_FREE_ONLY!=='1'||!(/^[0-9a-f]{32}$/i.test(accountId))||!(/^[a-zA-Z0-9_-]{20,200}$/.test(token)))return;
  return {accountId,token};
}
export function validFluxInput(prompt:unknown, style:unknown, ratio:unknown): boolean {
  return typeof prompt==='string'&&Boolean(prompt.trim())&&prompt.length<=fluxPromptLimit
    &&typeof style==='string'&&styles.has(style)&&typeof ratio==='string'&&fluxRatios.has(ratio);
}
export type FluxErrorCode='image_not_configured'|'image_quota'|'image_provider_access'|'image_timeout'|'image_provider_error'|'image_invalid_response'|'image_invalid_request';
export type FluxResult={ok:true;imageUrl:string}|{ok:false;status:number;code:FluxErrorCode};
const failure=(status:number,code:FluxErrorCode):FluxResult=>({ok:false,status,code});
function imageMime(value:string):string|undefined {
  if(value.length>maxBase64||value.length<24||value.length%4!==0||!(/^[A-Za-z0-9+/]+={0,2}$/.test(value)))return;
  const b=Buffer.from(value,'base64');
  if(b.toString('base64')!==value)return;
  if(b[0]===0xff&&b[1]===0xd8&&b[2]===0xff&&b.at(-2)===0xff&&b.at(-1)===0xd9)return 'image/jpeg';
  if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&b.subarray(-8,-4).toString()==='IEND')return 'image/png';
  if(b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP'&&b.readUInt32LE(4)+8===b.length)return 'image/webp';
}
async function limitedJson(response:Response){
  const length=Number(response.headers.get('content-length'));
  if(Number.isFinite(length)&&length>maxResponseBytes)throw Error('Response too big');
  const reader=response.body?.getReader();if(!reader)throw Error('Empty response');
  let total=0;const chunks:Uint8Array[]=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;
    total+=value.length;if(total>maxResponseBytes){await reader.cancel();throw Error('Response too big');}chunks.push(value);
  }}finally{reader.releaseLock();}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export async function generateFluxImage(config:FluxConfig,prompt:string,style:string,ratio:string,fetcher:typeof fetch=fetch):Promise<FluxResult>{
  if(!validFluxInput(prompt,style,ratio))return failure(400,'image_invalid_request');
  const composed='Create a single image. Style: '+style+'. Keep important subjects centered for a '+ratio+' crop. Description: '+prompt.trim();
  if(composed.length>2048)return failure(400,'image_invalid_request');
  try {
    const response=await fetcher('https://api.cloudflare.com/client/v4/accounts/'+config.accountId+'/ai/run/'+fluxModel,{
      method:'POST',headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json',Accept:'application/json'},
      body:JSON.stringify({prompt:composed,steps:4}),redirect:'error',signal:AbortSignal.timeout(25000)
    });
    if(response.status===429)return failure(429,'image_quota');
    if(response.status===401||response.status===403)return failure(503,'image_provider_access');
    if(response.status===408||response.status===504)return failure(504,'image_timeout');
    if(!response.ok)return failure(502,'image_provider_error');
    let data:any;
    try{data=await limitedJson(response);}catch{return failure(502,'image_invalid_response');}
    if(data?.success!==true||typeof data.result?.image!=='string')return failure(502,'image_invalid_response');
    const mime=imageMime(data.result.image);
    if(!mime)return failure(502,'image_invalid_response');
    return {ok:true,imageUrl:'data:'+mime+';base64,'+data.result.image};
  }catch(error){
    const name=(error as {name?:string}|null)?.name;
    return name==='TimeoutError'||name==='AbortError'?failure(504,'image_timeout'):failure(502,'image_provider_error');
  }
}
