import { managedModules, type SiteConfig } from './siteConfig';
import { readNewsDraft, type NewsDraft } from './aiNews';
import { validateAdminResourceDraft, type AdminResourceDraft } from './adminResourceDraft';
import type { AdminCourseDraft } from './adminCourseCatalog';
import { readSavedBatches, type EditorialBatch } from './adminEditorialBatch';

export const ADMIN_BACKUP_BYTES = 1536 * 1024;
export type AdminBackupSettings = Pick<SiteConfig, 'announcement'|'modules'>;
export type AdminBackup = { format:'intil-admin-backup'; version:1; exportedAt:string; settings:AdminBackupSettings;
  courses:AdminCourseDraft[]; resources:AdminResourceDraft[]; news:NewsDraft[]; batches:EditorialBatch[] };
export type AdminBackupPreview = {revision:number; proof:string; enabled:boolean; settingsChanged:boolean; settings:AdminBackupSettings;
  added:{courses:number;resources:number;news:number;batches:number}};

const obj=(x:unknown): x is Record<string,unknown>=>Boolean(x&&typeof x==='object'&&!Array.isArray(x));
function exact(x:unknown,keys:string[]):Record<string,unknown>{
  if(!obj(x)||Object.keys(x).length!==keys.length||!keys.every(k=>Object.prototype.hasOwnProperty.call(x,k)))throw Error('Invalid backup fields');
  return x;
}
const safeText=(x:unknown,max:number):x is string=>typeof x==='string'&&x===x.trim()&&x.length>0&&x.length<=max&&!/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(x);
const time=(x:unknown):x is string=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
function list<T>(x:unknown,max:number,read:(v:unknown)=>T,key:(v:T)=>unknown):T[]{
  if(!Array.isArray(x)||x.length>max)throw Error('Invalid backup list');
  const rows=x.map(read);if(new Set(rows.map(key)).size!==rows.length)throw Error('Duplicate backup records');return rows;
}
function readCourse(raw:unknown):AdminCourseDraft{
  if(!obj(raw)||!Object.keys(raw).every(k=>['lesson','title','example','updatedAt'].includes(k))||
    !Number.isInteger(raw.lesson)||Number(raw.lesson)<1||Number(raw.lesson)>32||!safeText(raw.title,180)||!safeText(raw.example,4000)||
    (raw.updatedAt!==undefined&&!time(raw.updatedAt)))throw Error('Invalid lesson draft');
  return {lesson:Number(raw.lesson),title:raw.title,example:raw.example,...(raw.updatedAt?{updatedAt:raw.updatedAt as string}:{})};
}
function readResource(raw:unknown):AdminResourceDraft{
  if(!obj(raw)||!Object.keys(raw).every(k=>['id','kind','title','source','summary','lesson','license','updatedAt'].includes(k)))throw Error('Invalid resource fields');
  const data=validateAdminResourceDraft(raw);if(!data)throw Error('Invalid resource draft');return data;
}
export function readAdminBackup(input:unknown):AdminBackup{
  if(new TextEncoder().encode(JSON.stringify(input)).length>ADMIN_BACKUP_BYTES)throw Error('Backup too large');
  const row=exact(input,['format','version','exportedAt','settings','courses','resources','news','batches']);
  if(row.format!=='intil-admin-backup'||row.version!==1||!time(row.exportedAt))throw Error('Unsupported backup');
  const settings=exact(row.settings,['announcement','modules']), modules=exact(settings.modules,[...managedModules]);
  if(typeof settings.announcement!=='string'||settings.announcement.length>500||!managedModules.every(k=>typeof modules[k]==='boolean'))throw Error('Invalid settings');
  if(!Array.isArray(row.batches))throw Error('Invalid batches');
  const batches=readSavedBatches(row.batches.map(batch=>({batch,approvedIds:[]}))).map(x=>x.batch);
  return {format:'intil-admin-backup',version:1,exportedAt:row.exportedAt,settings:{
    announcement:settings.announcement.trim(),modules:Object.fromEntries(managedModules.map(k=>[k,modules[k]])) as SiteConfig['modules']},
    courses:list(row.courses,32,readCourse,x=>x.lesson),
    resources:list(row.resources,16,readResource,x=>x.id),
    news:list(row.news,8,x=>readNewsDraft(x,{version:1,articles:[]}),x=>x.id),batches};
}
