import type { CalendarEvent } from '../types';
import { validCalendarTime } from './calendarWorkflow';
import { validTaskDate } from './taskManagement';

const minutes = (time: string) => Number(time.slice(0,2))*60 + Number(time.slice(3));
const clock = (value: number) => `${String(Math.floor(value/60)).padStart(2,'0')}:${String(value%60).padStart(2,'0')}`;

/** Search the whole selected day, not the visible category filter. */
export function findFreeCalendarSlot(events: CalendarEvent[], date: string, duration: number) {
  if (!validTaskDate(date) || !Number.isSafeInteger(duration) || duration < 1 || duration > 480) return null;
  const occupied = events.filter(e => e.date===date && validCalendarTime(e))
    .map(e=>[minutes(e.startTime),minutes(e.endTime)] as const).sort((a,b)=>a[0]-b[0]);
  let start=9*60;
  for (const [from,to] of occupied) {
    if (to<=start) continue;
    if (start+duration<=from) break;
    if (start<to) start=to;
  }
  if (start>18*60 || start+duration>23*60+59) return null;
  return {startTime:clock(start), endTime:clock(start+duration)};
}
