import type { CalendarEvent } from '../types';
import { validTime } from './toolResults';
const escapeText=(v:unknown)=>String(v??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
function fold(line:string){
  let size=0, out='';
  const encoder=new TextEncoder();
  for(const ch of line){
    const n=encoder.encode(ch).length;
    if(size+n>75){out+='\r\n ';size=1;}
    out+=ch;size+=n;
  }
  return out;
}
export function calendarIcs(events:CalendarEvent[], now=new Date()){
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Smart Assistant & Planner//EN','CALSCALE:GREGORIAN'];
  const stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  for(const evt of events){
    // Skip malformed legacy entries rather than generating an invalid event.
    if(!/^\d{4}-\d{2}-\d{2}$/.test(evt.date)||!validTime(evt.startTime)||!validTime(evt.endTime)||evt.startTime>=evt.endTime)continue;
    const d=evt.date.replace(/-/g,'');
    lines.push('BEGIN:VEVENT','UID:'+escapeText(evt.id)+'@intil.umutwar.com','DTSTAMP:'+stamp,
      'DTSTART:'+d+'T'+evt.startTime.replace(':','')+'00','DTEND:'+d+'T'+evt.endTime.replace(':','')+'00',
      'SUMMARY:'+escapeText(evt.title),'DESCRIPTION:'+escapeText(evt.description),'STATUS:CONFIRMED','END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n')+'\r\n';
}
