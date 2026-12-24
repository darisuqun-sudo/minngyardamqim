import { financeCategories, usdFromCents } from './financeSummary';

const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const bounded = (v: unknown, max: number, optional=false): v is string => typeof v === 'string' && v.length <= max && (optional || !!v.trim());
const languages = ['ug','tr','ar','en'];
const categorySet = new Set<string>(financeCategories);
const category = (v:unknown) => typeof v === 'string' && categorySet.has(v) ? v : 'other';
function safeCents(value:unknown):bigint|null {
  const s=typeof value==='number'&&Number.isFinite(value)?String(value):value;
  if(typeof s!=='string'||!/^\d{1,24}(?:\.\d{1,2})?$/.test(s))return null;
  const [whole,fraction='']=s.split('.');
  return BigInt(whole+fraction.padEnd(2,'0'));
}
/** Project even old clients' individual ledger records into category totals;
 * never relay arbitrary transaction labels, notes, dates or IDs to a provider. */
export function financeProviderInput(input:unknown) {
  if(!object(input)||!Array.isArray(input.transactions)||input.transactions.length>2000||
      !Array.isArray(input.budgetGoals)||input.budgetGoals.length>30||
      (input.language!==undefined&&!languages.includes(input.language as string)))return null;
  const totals=new Map<string,{category:string;type:'income'|'expense';cents:bigint}>();
  for(const row of input.transactions) {
    if(!object(row)||!['income','expense'].includes(row.type as string))return null;
    const cents=safeCents(row.amount);if(cents===null||cents===0n)return null;
    const type=row.type as 'income'|'expense', cat=category(row.category), key=type+':'+cat;
    const existing=totals.get(key);
    if(existing)existing.cents+=cents;else totals.set(key,{category:cat,type,cents});
  }
  if(!totals.size)return null;
  const goals=[];
  const seen=new Set<string>();
  for(const row of input.budgetGoals) {
    if(!object(row))return null;
    // Legacy custom categories could be personally identifying, keep local.
    if(typeof row.category!=='string'||!categorySet.has(row.category))continue;
    if(seen.has(row.category))return null;
    seen.add(row.category);
    const limit=safeCents(row.monthlyLimit);
    if(limit===null||limit===0n)return null;
    const goal:{category:string;monthlyLimit:string;spent?:string;period?:string}={category:row.category,monthlyLimit:usdFromCents(limit)};
    // Only explicit aggregate period and spending amounts from current clients.
    if(typeof row.period==='string'&&/^\d{4}-(?:0[1-9]|1[0-2])$/.test(row.period)) {
      const spent=safeCents(row.spent);if(spent===null)return null;
      goal.period=row.period;goal.spent=usdFromCents(spent);
    }
    goals.push(goal);
  }
  return {transactions:Array.from(totals.values(),r=>({category:r.category,type:r.type,amount:usdFromCents(r.cents)})),budgetGoals:goals,language:input.language||'ug'};
}
export function validFlashcardRequest(input:unknown):boolean {
  if(!object(input))return false;
  const count=input.count??5;
  return bounded(input.topic,500) && (input.sourceContent===undefined||bounded(input.sourceContent,5000,true)) &&
    Number.isInteger(count)&&Number(count)>=1&&Number(count)<=12 && (input.language===undefined||languages.includes(input.language as string));
}
const translationTargets=['Uyghur (ئۇيغۇرچە)','Türkçe (Turkish)','Turkish (Türkçe)','Arabic (العربية)','English','Chinese (中文)'];
export function validQuickToolRequest(input:unknown):boolean {
  if(!object(input)||!['breakdown-task','translate','summarize','code-helper'].includes(input.toolType as string)||!bounded(input.input,32000))return false;
  return input.toolType!=='translate'||input.targetLang===undefined||translationTargets.includes(input.targetLang as string);
}
export function validMoodRequest(input:unknown):boolean {
  if(!object(input))return false;
  const mood=input.mood??'calm',level=input.moodLevel??4,reflection=input.reflectionText??'',gratitude=input.gratitudeNotes??[],language=input.language??'ug';
  return ['calm','energized','tired','stressed','focused','grateful'].includes(mood as string)&&Number.isInteger(level)&&Number(level)>=1&&Number(level)<=5&&
    bounded(reflection,16000,true)&&Array.isArray(gratitude)&&gratitude.length<=10&&gratitude.every(v=>bounded(v,1000,true))&&languages.includes(language as string);
}
