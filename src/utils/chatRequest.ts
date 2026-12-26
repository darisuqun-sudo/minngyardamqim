import type { ChatMessage, ChatAttachment } from '../types';
import { boundedAttachmentText, credentialAttachmentPath, containsLikelyCredential } from './attachmentPolicy';

export const CHAT_JSON_BYTES = 4*1024*1024;
export const CHAT_FILE_BYTES = 2_600_000;
const mimes = new Set(['image/png','image/jpeg','image/webp','image/heic','image/heif','application/pdf','audio/webm','audio/ogg','audio/m4a','audio/mp4','audio/mpeg','audio/mp3','audio/wav','audio/aac','audio/flac','audio/opus','audio/aiff','video/mp4','video/webm','video/mpeg','video/quicktime','video/x-msvideo','video/x-flv','video/3gpp']);
export const supportedChatMedia=(mime:unknown):boolean=>typeof mime==='string'&&mimes.has(mime.toLowerCase().split(';')[0].trim());

function projectAttachment(a:ChatAttachment){
  if(credentialAttachmentPath(a.name)||containsLikelyCredential(a.name)||containsLikelyCredential(a.textContent||''))return {name:'[Protected file omitted]',mimeType:'text/plain',type:'file' as const,textContent:'[Credential-like attachment was not supplied.]',base64Data:undefined};
  const name=a.name.slice(0,300);
  const mimeType=a.mimeType.slice(0,120);
  const allowed=!!a.base64Data&&a.base64Data.length<=3_750_000&&supportedChatMedia(mimeType);
  const original=a.textContent||'';
  const textContent=original.length>60000
    ? boundedAttachmentText(original)
    : original || (!allowed?'[Attachment content is unavailable. Only its file name is supplied.]':undefined);
  return {name,mimeType,type:a.type,textContent,...(allowed?{base64Data:a.base64Data}:{})};
}
export function projectChatMessage(m:Pick<ChatMessage,'role'|'content'|'attachments'>){
  return {role:m.role,content:m.content,attachments:m.attachments?.map(projectAttachment)};
}
type Projected = ReturnType<typeof projectChatMessage>;
function fits(messages:Projected[],persona:string|undefined,model:string|undefined){
  let text=0,binary=0,count=0;
  for(const m of messages){
    if(m.content.length>64000||(m.attachments?.length??0)>25)return false;
    text+=m.content.length;
    for(const a of m.attachments??[]){count++;text+=a.textContent?.length??0;binary+=a.base64Data?.length??0;}
  }
  return text<=240000&&binary<=3_750_000&&count<=40&&new TextEncoder().encode(JSON.stringify({messages,persona,model})).length<=CHAT_JSON_BYTES;
}
export function canSendChatMessage(content:string,attachments:ChatAttachment[]){
  return fits([projectChatMessage({role:'user',content,attachments})],undefined,undefined);
}
export function chatRequestBody(history:ChatMessage[],persona:string|undefined,model:string){
  // The original records stay local. Use the newest contiguous bounded segment,
  // just as the former request used only the newest eight messages.
  let messages=history.slice(-8).map(projectChatMessage);
  while(messages.length>1&&!fits(messages,persona,model))messages=messages.slice(1);
  if(!messages.length||!fits(messages,persona,model))return null;
  return JSON.stringify({messages,persona,model});
}
