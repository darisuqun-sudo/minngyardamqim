export type RunnerResult = { logs: string[]; output: string; error: string };
const fail=(error:string):RunnerResult=>({logs:[],output:'',error});
const literal=(value:string)=>JSON.stringify(value).replace(/</g,'\\u003c');

/** Run short, synchronous/Promise-returning learning snippets in a disposable worker
 * owned by an opaque-origin iframe. Never evaluate user code in the parent or frame UI.
 * No network or DOM access; timeout terminates the worker (including busy loops). */
export function runIsolatedJavaScript(code:string,signal?:AbortSignal):Promise<RunnerResult>{
  if(code.length>64_000)return Promise.resolve(fail('Code is too long (64,000 characters).'));
  if(signal?.aborted)return Promise.resolve(fail('Execution cancelled.'));
  return new Promise(resolve=>{
    const iframe=document.createElement('iframe');
    iframe.hidden=true;iframe.setAttribute('sandbox','allow-scripts');
    let settled=false;
    const finish=(result:RunnerResult)=>{
      if(settled)return;settled=true;
      window.removeEventListener('message',received);clearTimeout(timer);
      signal?.removeEventListener('abort',cancel);iframe.remove();resolve(result);
    };
    const cancel=()=>finish(fail('Execution cancelled.'));
    const received=(event:MessageEvent)=>{
      if(event.source!==iframe.contentWindow||event.origin!=='null'||event.data?.kind!=='minng-runner-result')return;
      const {logs,output,error}=event.data;
      if(!Array.isArray(logs)||logs.length>100||!logs.every(log=>typeof log==='string')||typeof output!=='string'||typeof error!=='string')return;
      finish({logs:logs.map(log=>log.slice(0,2000)),output:output.slice(0,8000),error:error.slice(0,2000)});
    };
    const timer=setTimeout(()=>finish(fail('Execution timed out or the sandbox did not respond.')),5000);
    signal?.addEventListener('abort',cancel,{once:true});
    window.addEventListener('message',received);
    const workerSource=`
const logs=[];
const string=(value)=>{try{const s=typeof value==='object'?JSON.stringify(value):String(value);return String(s).slice(0,8000)}catch{return '[unprintable]'}};
const capture=(...args)=>{if(logs.length<100)logs.push(args.map(string).join(' ').slice(0,2000))};
const log=Object.freeze({log:capture,warn:capture,error:capture,info:capture});
(async()=>{let output='',error='';try{const value=await new Function('console',${literal(code)})(log);if(value!==undefined)output=string(value)}catch(e){error=string(e?.message??e)}
postMessage({logs,output,error})})();
`;
    iframe.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; worker-src blob:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'">
<script>
let worker, url, timer, done=false;
function finish(result){if(done)return;done=true;clearTimeout(timer);worker?.terminate();if(url)URL.revokeObjectURL(url);parent.postMessage({kind:'minng-runner-result',...result},'*')}
try{
 url=URL.createObjectURL(new Blob([${literal(workerSource)}],{type:'text/javascript'}));
 worker=new Worker(url);
 worker.onmessage=e=>{const v=e.data;if(v&&Array.isArray(v.logs)&&v.logs.length<=100&&v.logs.every(x=>typeof x==='string')&&typeof v.output==='string'&&typeof v.error==='string')finish(v)};
 worker.onerror=()=>finish({logs:[],output:'',error:'JavaScript worker failed.'});
 timer=setTimeout(()=>finish({logs:[],output:'',error:'Execution timed out (4 seconds).'}),4000);
}catch(e){finish({logs:[],output:'',error:'Sandbox unavailable: '+String(e?.message||e)})}
</script>`;
    document.body.appendChild(iframe);
  });
}
