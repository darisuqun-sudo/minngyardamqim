export type RunnerResult = { logs: string[]; output: string; error: string };
const fail=(error:string):RunnerResult=>({logs:[],output:'',error});

/** Run short learning snippets in a disposable worker inside a separately
 * served, CSP-constrained opaque-origin frame. No evaluation in the parent.
 * Only this fixed frame may receive the selected snippet, never the network. */
export function runIsolatedJavaScript(code:string,signal?:AbortSignal):Promise<RunnerResult>{
  if(code.length>64_000)return Promise.resolve(fail('Code is too long (64,000 characters).'));
  if(signal?.aborted)return Promise.resolve(fail('Execution cancelled.'));
  return new Promise(resolve=>{
    const iframe=document.createElement('iframe');
    // Let the same-origin service worker handle navigation while offline.
    // The runner response itself enforces CSP sandbox allow-scripts; an
    // unsandboxed document can never pass the opaque-origin handshake.
    iframe.hidden=true;
    iframe.referrerPolicy='no-referrer';
    iframe.src='/assets/isolated-runner-v1.html';
    let settled=false,started=false;
    const finish=(result:RunnerResult)=>{
      if(settled)return;settled=true;
      window.removeEventListener('message',received);clearTimeout(timer);
      signal?.removeEventListener('abort',cancel);iframe.remove();resolve(result);
    };
    const cancel=()=>finish(fail('Execution cancelled.'));
    const received=(event:MessageEvent)=>{
      if(event.source!==iframe.contentWindow||event.origin!=='null')return;
      if(event.data?.kind==='minng-runner-ready'&&!started){
        started=true;
        // Also constrain any later navigation of this already opaque frame.
        iframe.setAttribute('sandbox','allow-scripts');
        iframe.contentWindow?.postMessage({kind:'minng-runner-start',code},'*');
        return;
      }
      if(!started||event.data?.kind!=='minng-runner-result')return;
      const {logs,output,error}=event.data;
      if(!Array.isArray(logs)||logs.length>100||!logs.every(log=>typeof log==='string')||typeof output!=='string'||typeof error!=='string')return;
      finish({logs:logs.map(log=>log.slice(0,2000)),output:output.slice(0,8000),error:error.slice(0,2000)});
    };
    const timer=setTimeout(()=>finish(fail('Execution timed out or the sandbox did not respond.')),6000);
    signal?.addEventListener('abort',cancel,{once:true});
    window.addEventListener('message',received);
    document.body.appendChild(iframe);
  });
}
