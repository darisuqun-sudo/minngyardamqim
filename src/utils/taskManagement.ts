import type { TaskItem } from '../types';
import { localDay } from './workspaceDates';

export type TaskEdit = Pick<TaskItem,'title'|'category'|'priority'|'dueDate'|'estimatedMinutes'|'recurring'|'repeatEnabled'>;
export function validTaskDate(s:string | undefined): boolean {
  if(!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d=new Date(s+'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10)===s;
}
export function workspaceItemId(prefix:string) {
  return prefix+'-'+(typeof crypto!=='undefined' && typeof crypto.randomUUID==='function'
    ? crypto.randomUUID() : Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
}
export function nextTaskDay(task:TaskItem,today:string):string|undefined {
  if(!task.repeatEnabled || !task.recurring || task.recurring==='none' || !validTaskDate(today))return;
  const base= validTaskDate(task.dueDate) && task.dueDate!>today ? task.dueDate! : today;
  const date=new Date(base+'T00:00:00Z');
  const day=task.repeatAnchorDay && task.repeatAnchorDay>=1 && task.repeatAnchorDay<=31
    ? task.repeatAnchorDay : validTaskDate(task.dueDate) ? Number(task.dueDate!.slice(-2)) : date.getUTCDate();
  if(task.recurring==='monthly') {
    const year=date.getUTCFullYear(), month=date.getUTCMonth()+1;
    const last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
    date.setUTCDate(1);date.setUTCMonth(month);date.setUTCDate(Math.min(day,last));
  }else{
    date.setUTCDate(date.getUTCDate()+(task.recurring==='weekly'?7:1));
    if(task.recurring==='weekdays')while([0,6].includes(date.getUTCDay()))date.setUTCDate(date.getUTCDate()+1);
  }
  return date.toISOString().slice(0,10);
}
export function toggleTaskWithRepeat(items:TaskItem[],id:string,now=new Date()):TaskItem[] {
  const task=items.find(t=>t.id===id); if(!task)return items;
  const updated=items.map(t=>t.id===id?{...t,completed:!t.completed,completedAt:t.completed?undefined:now.toISOString()}:t);
  if(task.completed || items.some(t=>t.repeatFromTaskId===task.id))return updated;
  const dueDate=nextTaskDay(task,localDay(now));if(!dueDate)return updated;
  const series=task.repeatSeriesId||task.id;
  const nextId='repeat-'+series+'-'+dueDate;
  if(items.some(t=>t.id===nextId))return updated;
  const anchor=task.repeatAnchorDay||(validTaskDate(task.dueDate)?Number(task.dueDate!.slice(-2)):now.getDate());
  return [{...task,id:nextId,createdAt:now.toISOString(),dueDate,completed:false,completedAt:undefined,
    repeatSeriesId:series,repeatFromTaskId:task.id,repeatAnchorDay:anchor,
    subtasks:(task.subtasks||[]).map((s,i)=>({...s,id:nextId+'-sub-'+i,done:false}))},...updated];
}
