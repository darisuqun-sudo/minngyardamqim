import type { AppLanguage } from '../types';
import { chatFailureText, chatHttpFailureText } from './chatFailure';

export type ChatTransportResult={ok:true;reply:string;modelUsed:string}|{ok:false;message:string};
export const CHAT_CLIENT_TIMEOUT_MS=35000;
export async function requestChatReply(body:string,lang:AppLanguage,options:{fetcher?:typeof fetch;online?:boolean;timeoutMs?:number}={}):Promise<ChatTransportResult>{
 const online=options.online??(typeof navigator==='undefined'||navigator.onLine!==false);
 if(!online)return {ok:false,message:chatFailureText(lang,'CHAT_OFFLINE')};
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),options.timeoutMs??CHAT_CLIENT_TIMEOUT_MS);
 try{
  const response=await (options.fetcher??fetch)('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body,signal:controller.signal});
  if(!response.ok){
   const error=await response.json().catch(()=>({}));
   if(controller.signal.aborted)return {ok:false,message:chatFailureText(lang,'CHAT_TIMEOUT')};
   return {ok:false,message:chatHttpFailureText(lang,response.status,error?.code,response.headers.get('retry-after'),error?.providerStatus)};
  }
  let result:unknown;
  try{result=await response.json()}catch{
   return {ok:false,message:chatFailureText(lang,controller.signal.aborted?'CHAT_TIMEOUT':'CHAT_RESPONSE_INVALID')};
  }
  if(!result||typeof result!=='object')return {ok:false,message:chatFailureText(lang,'CHAT_RESPONSE_INVALID')};
  const {reply,modelUsed}=result as {reply?:unknown;modelUsed?:unknown};
  if(typeof reply!=='string'||!reply.trim()||typeof modelUsed!=='string'||!modelUsed.trim()||modelUsed.length>128)return {ok:false,message:chatFailureText(lang,'CHAT_RESPONSE_INVALID')};
  return {ok:true,reply,modelUsed};
 }catch{
  return {ok:false,message:chatFailureText(lang,controller.signal.aborted?'CHAT_TIMEOUT':'CHAT_NETWORK_ERROR')};
 }finally{clearTimeout(timer)}
}
