export type BotTrigger='scheduled'|'manual'|'unknown';
export type BotOutcome='draft_created'|'no_qualifying_story'|'partial'|'failed'|'unknown';
export type BotDelivery='yes'|'no'|'unknown';
export type BotSource='legacy_sqlite_log'|'worker_execution_log';
export type BotRun={
  run_date:string; observed_at:string; started_at:string|null; finished_at:string|null;
  trigger:BotTrigger; outcome:BotOutcome; private_delivery:BotDelivery; source:BotSource;
};
export type BotEvidence={version:1;records:BotRun[]};
export const emptyBotEvidence:BotEvidence={version:1,records:[]};
export const botEvidenceLimit=31;
const fields=['run_date','observed_at','started_at','finished_at','trigger','outcome','private_delivery','source'];
const day=/^\d{4}-\d{2}-\d{2}$/;
const stamp=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|\+03:00)$/;
function validDay(raw:unknown):raw is string{
  return typeof raw==='string'&&day.test(raw)&&Number.isFinite(Date.parse(raw))&&new Date(raw).toISOString().slice(0,10)===raw;
}
function validStamp(raw:unknown):raw is string {
  if(typeof raw!=='string'||!stamp.test(raw)||!validDay(raw.slice(0,10)))return false;
  if(Number(raw.slice(11,13))>23||Number(raw.slice(14,16))>59||Number(raw.slice(17,19))>59)return false;
  return Number.isFinite(Date.parse(raw));
}
function exact(value:unknown,keys:string[]):value is Record<string,unknown>{
  return value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(value,k));
}
export function istanbulDay(value:Date=new Date()):string {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(value);
  const get=(type:string)=>parts.find(p=>p.type===type)?.value??'';
  return [get('year'),get('month'),get('day')].join('-');
}
export function readBotEvidence(value:unknown,now=new Date()):BotEvidence {
  if(!exact(value,['version','records'])||value.version!==1||!Array.isArray(value.records)||value.records.length>botEvidenceLimit)throw Error('Invalid bot evidence');
  const used=new Set<string>();
  const records=value.records.map((row):BotRun=>{
    if(!exact(row,fields))throw Error('Unexpected bot evidence fields');
    const {run_date,observed_at,started_at,finished_at,trigger,outcome,private_delivery,source}=row;
    if(!validDay(run_date)||used.has(run_date)||!validStamp(observed_at)||Date.parse(observed_at)>now.getTime()+60_000||
      run_date>istanbulDay(new Date(observed_at))||(started_at!==null&&!validStamp(started_at))||(finished_at!==null&&!validStamp(finished_at))||
      typeof trigger!=='string'||!['scheduled','manual','unknown'].includes(trigger)||typeof outcome!=='string'||!['draft_created','no_qualifying_story','partial','failed','unknown'].includes(outcome)||
      typeof private_delivery!=='string'||!['yes','no','unknown'].includes(private_delivery)||typeof source!=='string'||!['legacy_sqlite_log','worker_execution_log'].includes(source))throw Error('Invalid bot record');
    if(source==='legacy_sqlite_log'&&trigger!=='unknown')throw Error('Legacy trigger is unproven');
    if(trigger!=='unknown'&&started_at===null)throw Error('No trigger timestamp');
    const start=typeof started_at==='string'?Date.parse(started_at):null;
    const finish=typeof finished_at==='string'?Date.parse(finished_at):null;
    const observed=Date.parse(observed_at);
    if(start!==null&&(start>observed||istanbulDay(new Date(start))!==run_date)||
      finish!==null&&(finish>observed||istanbulDay(new Date(finish))<run_date||(start!==null&&finish<start)))throw Error('Inconsistent timestamps');
    if(outcome==='no_qualifying_story'&&(finished_at===null||private_delivery!=='no'))throw Error('Unproven empty result');
    if(private_delivery==='yes'&&outcome!=='draft_created'&&outcome!=='partial')throw Error('Unproven receipt outcome');
    used.add(run_date);
    return {run_date,observed_at,started_at:started_at as string|null,finished_at:finished_at as string|null,
      trigger:trigger as BotTrigger,outcome:outcome as BotOutcome,private_delivery:private_delivery as BotDelivery,source:source as BotSource};
  });
  return {version:1,records:records.sort((a,b)=>b.run_date.localeCompare(a.run_date))};
}
export function mergeBotEvidence(current:BotEvidence,incoming:BotEvidence):BotEvidence{
  const byDate=new Map(current.records.map(row=>[row.run_date,row]));
  for(const row of incoming.records){
    const old=byDate.get(row.run_date);
    if(old&&Date.parse(row.observed_at)<Date.parse(old.observed_at))throw Error('Older bot snapshot');
    if(old&&Date.parse(row.observed_at)===Date.parse(old.observed_at)&&JSON.stringify(row)!==JSON.stringify(old))throw Error('Conflicting bot snapshot');
    byDate.set(row.run_date,row);
  }
  return {version:1,records:[...byDate.values()].sort((a,b)=>b.run_date.localeCompare(a.run_date)).slice(0,botEvidenceLimit)};
}
