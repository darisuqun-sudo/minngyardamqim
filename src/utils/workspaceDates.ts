import type { HabitItem } from '../types';
export function localDay(now=new Date()) {
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
}
export function storedLocalDay(value: string | undefined) {
  if(!value)return '';
  if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
  const d=new Date(value);
  return Number.isFinite(d.getTime())?localDay(d):'';
}
function dayIndex(s:string){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;
  const t=Date.parse(s+'T00:00:00Z');
  return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s?t/86400000:NaN;
}
export function recordedHabitStreak(dates: string[], today: string, frequency: HabitItem['frequency']){
  const end=dayIndex(today);
  const expected=(n:number)=>frequency!=='weekdays'||![0,6].includes(new Date(n*86400000).getUTCDay());
  const values=[...new Set(dates.map(dayIndex).filter(x=>Number.isFinite(x)&&x<=end&&expected(x)))].sort((a,b)=>a-b);
  const previous=(n:number)=>{do{n--}while(!expected(n));return n;};
  let best=0,run=0,last:number|undefined;
  for(const n of values){
    run=last!==undefined&&previous(n)===last?run+1:1;best=Math.max(best,run);last=n;
  }
  let recent=end;while(!expected(recent))recent--;
  return {streak:last===recent||last===previous(recent)?run:0,bestStreak:best};
}
