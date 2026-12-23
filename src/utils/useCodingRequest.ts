import { useEffect,useRef,useState } from 'react';
import { readToolResult } from './toolResults';
type State={signature:string;data:any;pending:boolean;error:boolean};
export function useCodingRequest(route:string,payload:Record<string,unknown>,active:boolean){
  const signature=JSON.stringify(payload);
  const controller=useRef<AbortController|null>(null);
  const [state,setState]=useState<State|null>(null);
  useEffect(()=>()=>{controller.current?.abort();controller.current=null;},[signature,active]);
  const run=async()=>{
    if(controller.current)return;
    if(signature.length>150000){setState({signature,data:null,pending:false,error:true});return;}
    const request=new AbortController();controller.current=request;
    setState({signature,data:null,pending:true,error:false});
    try{
      const res=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:signature,signal:request.signal});
      const data=await readToolResult(res,route);
      if(!request.signal.aborted&&controller.current===request)setState({signature,data,pending:false,error:false});
    }catch{
      if(!request.signal.aborted&&controller.current===request)setState({signature,data:null,pending:false,error:true});
    }finally{if(controller.current===request)controller.current=null;}
  };
  const current=state?.signature===signature;
  return {run,result:current?state.data:null,pending:Boolean(active&&current&&state.pending&&controller.current),error:Boolean(active&&current&&state.error)};
}
