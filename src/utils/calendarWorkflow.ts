import type { CalendarEvent, TaskItem } from '../types';
import { validTaskDate } from './taskManagement';
import { validTime } from './toolResults';

export const calendarCategories = ['work','code','meeting','study','personal','health'] as const;
export function shiftCalendarDay(date: string, delta: number): string {
  if (!validTaskDate(date)) return date;
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + delta);
  return value.toISOString().slice(0,10);
}
export function validCalendarTime(event: Pick<CalendarEvent,'date'|'startTime'|'endTime'>) {
  return validTaskDate(event.date) && validTime(event.startTime) && validTime(event.endTime) && event.startTime < event.endTime;
}
export function calendarOverlaps(events: CalendarEvent[], candidate: Pick<CalendarEvent,'date'|'startTime'|'endTime'>, ignoreId?: string) {
  return events.some(e=>e.id !== ignoreId && e.date===candidate.date && validCalendarTime(e) &&
    e.startTime < candidate.endTime && candidate.startTime < e.endTime);
}
export function scheduledTask(events: CalendarEvent[], task: TaskItem, date: string) {
  return events.some(e=>e.date===date && (e.sourceTaskId === task.id ||
    (!e.sourceTaskId && e.title===task.title && typeof e.description==='string' && e.description.startsWith('Scheduled from task ('))));
}
export function taskCalendarDuration(task: TaskItem): number {
  return task.estimatedMinutes === undefined ? 60 : task.estimatedMinutes;
}
export function validateScheduleProposal(rows: unknown, events: CalendarEvent[], date: string): Omit<CalendarEvent,'id'>[] | null {
  if (!Array.isArray(rows) || rows.length===0 || rows.length>40 || !validTaskDate(date)) return null;
  const proposed: CalendarEvent[]=[];
  for(const row of rows){
    if(!row || typeof row!=='object' || typeof row.title!=='string'||!row.title.trim()||row.title.length>250||
      row.date!==date||!validCalendarTime(row)||!calendarCategories.includes(row.category)||
      typeof row.color!=='string'||!/^#[0-9a-f]{6}$/i.test(row.color)||
      (row.description!==undefined&&(typeof row.description!=='string'||row.description.length>2000))) return null;
    if(calendarOverlaps([...events,...proposed],row))return null;
    proposed.push({id:'proposal-'+proposed.length,title:row.title.trim(),date,startTime:row.startTime,endTime:row.endTime,
      category:row.category,color:row.color,description:row.description||'',completed:false});
  }
  return proposed.sort((a,b)=>a.startTime.localeCompare(b.startTime)).map(({id,...event})=>event);
}

/** A provider proposal may only schedule the supplied tasks, with exact durations.
 * Ref numbers are request-local; real stored task IDs never leave the browser.
 */
export function linkScheduleProposal(rows: unknown, events: CalendarEvent[], date: string, tasks: TaskItem[]): Omit<CalendarEvent,'id'>[] | null {
  if(!Array.isArray(rows))return null;
  const used=new Set<number>();
  const linked: CalendarEvent[]=[];
  for(const row of rows){
    const ref=row?.taskRef;
    const task=Number.isInteger(ref)?tasks[ref]:undefined;
    if(!task||used.has(ref)||scheduledTask(events,task,date)||row.title!==task.title||
      !validTime(row.startTime)||!validTime(row.endTime))return null;
    const minute=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3));
    if(minute(row.endTime)-minute(row.startTime)!==taskCalendarDuration(task))return null;
    const checked=validateScheduleProposal([row],[...events,...linked],date);
    if(!checked)return null;
    used.add(ref);
    linked.push({...checked[0],id:'proposal-'+ref,sourceTaskId:task.id});
  }
  return linked.length?linked.sort((a,b)=>a.startTime.localeCompare(b.startTime)).map(({id,...event})=>event):null;
}
