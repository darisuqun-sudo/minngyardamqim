import { sourceCheckTarget, type SourceReachability } from '../src/adminContentReview';

export async function checkPublicResourceSource(raw:string, request:typeof fetch=fetch):Promise<SourceReachability> {
  const target=sourceCheckTarget(raw);
  if(!target)return 'manual';
  try {
    // Never follow redirects, transfer draft contents, credentials, cookies, or response bodies.
    const response=await request(target.href,{method:target.method,redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(5000)});
    if(response.body)void response.body.cancel().catch(()=>{});
    if(response.status===404||response.status===410)return 'missing';
    if(response.ok)return 'reachable';
    return 'unknown';
  } catch{return 'unknown';}
}
