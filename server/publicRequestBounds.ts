import { credentialAttachmentPath, containsLikelyCredential } from "../src/utils/attachmentPolicy";
import {validateMediaBase64} from "./mediaValidation";
export const PUBLIC_JSON_LIMIT = '512kb';
export const MEDIA_JSON_LIMIT = '4mb';
const mediaRoutes = new Set(['/api/chat','/api/transcribe-voice','/api/process-voice-memo']);
export const publicJsonLimit = (path: string) => mediaRoutes.has(path.toLowerCase().replace(/\/+$/, '')) ? MEDIA_JSON_LIMIT : PUBLIC_JSON_LIMIT;
export const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const bounded = (v: unknown, max: number, required = true): v is string =>
  typeof v === 'string' && v.length <= max && (!required || v.trim().length > 0);
const optional = (obj: Record<string,unknown>, key: string, max: number) => obj[key] === undefined || bounded(obj[key], max, false);
const enumValue = (v: unknown, values: string[]) => v === undefined || (typeof v === 'string' && values.includes(v));
const lang = (v: unknown) => enumValue(v, ['ug','en','ar','tr']);
const option = (v: unknown) => v === undefined || (typeof v === 'string' && /^[a-z0-9+#._ -]{1,48}$/i.test(v));
const booleanOption = (v: unknown) => v === undefined || typeof v === 'boolean';

export function validCodeRequest(route: string, v: unknown): boolean {
  if (!record(v) || !lang(v.targetLang)) return false;
  const prompt = bounded(v.prompt, 16000);
  const code = bounded(v.code, 64000);
  switch (route) {
    case 'generate': return prompt && option(v.language) && option(v.framework) && enumValue(v.complexity,['beginner','intermediate','advanced']) && booleanOption(v.includeTests) && booleanOption(v.includeTypes);
    case 'debug': return code && option(v.language) && optional(v,'errorLog',16000) && (v.framework === '' || option(v.framework));
    case 'explain': return code && option(v.language);
    case 'convert': return code && option(v.fromLanguage) && option(v.toLanguage);
    case 'sql-builder': return prompt && enumValue(v.dbType,['postgresql','mysql','sqlite','mongodb']);
    case 'regex': return prompt && optional(v,'testString',16000);
    default: return false;
  }
}
const date = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v+'T00:00:00Z')) && new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const time = (v: unknown): v is string => typeof v === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
export function scheduleInput(v:unknown) {
  if (!record(v)||!date(v.date)||!lang(v.language)||!Array.isArray(v.tasks)||v.tasks.length<1||v.tasks.length>40||
      (v.busy!==undefined&&(!Array.isArray(v.busy)||v.busy.length>256))) return null;
  const refs=new Set<number>();
  if(!v.tasks.every(t=>record(t)&&Number.isSafeInteger(t.taskRef)&&Number(t.taskRef)>=0&&Number(t.taskRef)<40&&!refs.has(Number(t.taskRef))&&refs.add(Number(t.taskRef))&&bounded(t.title,500)&&Number.isSafeInteger(t.estimatedMinutes)&&Number(t.estimatedMinutes)>0&&Number(t.estimatedMinutes)<=1440&&enumValue(t.priority,['low','medium','high'])))return null;
  const busy=v.busy??[];
  if(!Array.isArray(busy)||!busy.every(t=>record(t)&&time(t.startTime)&&time(t.endTime)&&t.startTime<t.endTime))return null;
  return {date:v.date,language:v.language,tasks:v.tasks.map(t=>({taskRef:t.taskRef,title:t.title,estimatedMinutes:t.estimatedMinutes,priority:t.priority})),busy:busy.map(t=>({startTime:t.startTime,endTime:t.endTime}))};
}
export function briefingInput(v:unknown) {
  if(!record(v)||!lang(v.language))return null;
  const select=(input:unknown,limit:number,fields:string[])=>{
    if(input===undefined)return [];
    if(!Array.isArray(input)||input.length>1000||!input.every(t=>record(t)&&bounded(t.title,500)))return null;
    return input.slice(0,limit).map(t=>Object.fromEntries(fields.filter(k=>typeof t[k]==='string'&&t[k].length<=500||typeof t[k]==='boolean'||typeof t[k]==='number'&&Number.isFinite(t[k])).map(k=>[k,t[k]])));
  };
  const tasks=select(v.tasks,10,['title','completed','priority','estimatedMinutes','category']);
  const events=select(v.events,5,['title','date','startTime','endTime','category']);
  const habits=select(v.habits,5,['title','frequency','category']);
  return tasks&&events&&habits?{tasks,events,habits,language:v.language}:null;
}
export function validChatRequest(v:unknown): boolean {
  if(!record(v)||!Array.isArray(v.messages)||v.messages.length<1||v.messages.length>40||!optional(v,'systemInstruction',4000)||!optional(v,'persona',64))return false;
  let totalText=0, totalBinary=0, totalAttachments=0;
  for(const m of v.messages){
    if(!record(m)||(m.role!=='user'&&m.role!=='model')||!bounded(m.content,64000,false))return false;
    totalText+=m.content.length;
    if(m.attachments===undefined)continue;
    if(!Array.isArray(m.attachments)||m.attachments.length>25)return false;
    for(const a of m.attachments){
      if(!record(a)||++totalAttachments>40||!optional(a,'name',300)||!optional(a,'type',32)||!optional(a,'mimeType',120)||!optional(a,'textContent',60000))return false;
      if(typeof a.name==='string'&&(credentialAttachmentPath(a.name)||containsLikelyCredential(a.name)))return false;
      if(typeof a.textContent==='string'&&containsLikelyCredential(a.textContent))return false;
      totalText+=typeof a.textContent==='string'?a.textContent.length:0;
      if(a.base64Data!==undefined){
        if(typeof a.base64Data!=='string'||totalBinary+a.base64Data.length>3_750_000||!validateMediaBase64(a.base64Data,a.mimeType))return false;
        totalBinary+=a.base64Data.length;
      }
    }
  }
  return totalText<=240000&&totalBinary<=3_750_000&&v.messages.some(m=>m.role==='user'&&(m.content.trim()||m.attachments?.some((a:any)=>a.textContent?.trim()||a.base64Data)));
}
