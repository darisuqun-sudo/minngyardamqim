import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, Clock, Plus, Sparkles, CheckCircle2, Trash2, Download, ChevronLeft, ChevronRight, FileEdit } from 'lucide-react';
import { localDay } from '../utils/workspaceDates';
import { calendarIcs } from '../utils/calendarExport';
import { findFreeCalendarSlot } from '../utils/calendarSlots';
import { calendarCategories, calendarOverlaps, linkScheduleProposal, scheduledTask, shiftCalendarDay, taskCalendarDuration, validCalendarTime, validateScheduleProposal } from '../utils/calendarWorkflow';
import { validTaskDate, workspaceItemId } from '../utils/taskManagement';
import { readToolResult, toolFailure } from '../utils/toolResults';
import type { AppLanguage, CalendarEvent, TaskItem } from '../types';
import { TRANSLATIONS } from '../data/translations';

interface CalendarViewProps {
  lang: AppLanguage;
  events: CalendarEvent[];
  tasks: TaskItem[];
  onAddEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  onToggleEvent: (id: string) => void;
  onDeleteEvent: (id: string) => void;
  onBulkSetEvents: (events: React.SetStateAction<CalendarEvent[]>) => void;
}
type Draft = Omit<CalendarEvent,'id'>;
const ui = {
 ug:{all:'ھەممىسى',work:'خىزمەت',code:'كود',meeting:'يىغىن',study:'ئۆگىنىش',personal:'شەخسىي',health:'ساغلاملىق',prev:'ئالدىنقى كۈن',next:'كېيىنكى كۈن',date:'كۈن تاللاش',agenda:'كۈنتەرتىپ',hours:'24 سائەت',empty:'بۇ كۈندە تاللانغان پىلان يوق.',edit:'تەھرىرلەش',save:'ساقلاش',cancel:'بىكار قىلىش',remove:'ئۆچۈرۈش',confirm:'ئۆچۈرۈشنى جەزملەشتۈرۈش',done:'تاماملاش',reopen:'قايتا ئېچىش',note:'خاتىرە',color:'رەڭ',placeholder:'مەسىلەن: كود تەكشۈرۈش يىغىنى',invalid:'نام، كۈن ۋە ۋاقىتنى توغرا كىرگۈزۈڭ. ئاخىرلىشىش ۋاقتى باشلىنىش ۋاقتىدىن كېيىن بولسۇن.',overlap:'بۇ ۋاقىت باشقا پىلان بىلەن توقۇنۇشتى.',override:'توقۇنۇش بولسىمۇ ساقلاش',tasks:'ۋەزىپىلەرنى ۋاقىتقا تىزىش',local:'تاللانغان كۈنگە بوش ۋاقىت تېپىپ قوشىدۇ (09:00 دىن 18:00 غىچە باشلىنىش).',scheduled:'بۇ كۈنگە تىزىلغان',schedule:'ۋاقىتقا تىزىش',slot:'مۇۋاپىق بوش ۋاقىت تېپىلمىدى.',preview:'AI تەكلىپى (تېخى ساقلانمىدى)',apply:'پىلاننى قوشۇش',invalidAi:'AI پىلانىنىڭ ۋاقتى ياكى فورماتى خاتا، ھېچنېمە قوشۇلمىدى.',privacy:'AI غا ۋەزىپە نامى، مۇھىملىق دەرىجىسى، مۆلچەر ۋاقىت ۋە ئىگىلەنگەن ۋاقىت ئارىلىقى يوللىنىدۇ. مەخپىي مەزمۇن يوللىماڭ.',exportDay:'تاللانغان كۈننى چىقىرىش (.ics)',exportAll:'بارلىق پىلانلارنى چىقىرىش (.ics)',exportError:'ھۆججەت چۈشۈرۈلمىدى.',min:'مىنۇت'},
 en:{all:'All',work:'Work',code:'Code',meeting:'Meeting',study:'Study',personal:'Personal',health:'Health',prev:'Previous day',next:'Next day',date:'Select date',agenda:'Agenda',hours:'24 hours',empty:'No matching events on this day.',edit:'Edit',save:'Save changes',cancel:'Cancel',remove:'Delete',confirm:'Confirm delete',done:'Complete',reopen:'Reopen',note:'Description / Note',color:'Color',placeholder:'e.g. Code review session...',invalid:'Enter a title and valid date. End time must be after start time.',overlap:'This time overlaps another event.',override:'Save despite overlap',tasks:'Schedule tasks',local:'Finds a free slot on the selected day (starts between 09:00 and 18:00).',scheduled:'Scheduled for this day',schedule:'Schedule',slot:'No free time block fits this task.',preview:'AI proposal (not saved)',apply:'Add proposed events',invalidAi:'Proposal contains an invalid or overlapping block. Nothing was added.',privacy:'AI receives task titles, priorities, durations and busy time ranges. Avoid confidential information.',exportDay:'Export selected day (.ics)',exportAll:'Export all events (.ics)',exportError:'Download failed.',min:'min'},
 tr:{all:'Tümü',work:'İş',code:'Kod',meeting:'Toplantı',study:'Öğrenme',personal:'Kişisel',health:'Sağlık',prev:'Önceki gün',next:'Sonraki gün',date:'Tarih seç',agenda:'Gündem',hours:'24 saat',empty:'Bu gün için eşleşen etkinlik yok.',edit:'Düzenle',save:'Değişiklikleri kaydet',cancel:'İptal',remove:'Sil',confirm:'Silmeyi onayla',done:'Tamamla',reopen:'Yeniden aç',note:'Açıklama / Not',color:'Renk',placeholder:'Örn. kod inceleme',invalid:'Geçerli başlık, tarih ve saat girin. Bitiş başlangıçtan sonra olmalı.',overlap:'Bu saat başka bir etkinlikle çakışıyor.',override:'Çakışmaya rağmen kaydet',tasks:'Görevleri zamanla',local:'Seçili günde boş zaman bulur (başlangıç 09:00–18:00).',scheduled:'Bu gün için planlandı',schedule:'Zamanla',slot:'Uygun boş zaman bulunamadı.',preview:'AI önerisi (kaydedilmedi)',apply:'Önerilen etkinlikleri ekle',invalidAi:'Öneri geçersiz veya çakışıyor. Hiçbir şey eklenmedi.',privacy:'AI görev başlıklarını, öncelikleri, süreleri ve dolu saatleri alır. Gizli bilgi göndermeyin.',exportDay:'Seçili günü dışa aktar (.ics)',exportAll:'Tüm etkinlikleri dışa aktar (.ics)',exportError:'İndirme başarısız.',min:'dk'},
 ar:{all:'الكل',work:'عمل',code:'برمجة',meeting:'اجتماع',study:'دراسة',personal:'شخصي',health:'صحة',prev:'اليوم السابق',next:'اليوم التالي',date:'اختر التاريخ',agenda:'جدول',hours:'24 ساعة',empty:'لا توجد أحداث مطابقة في هذا اليوم.',edit:'تعديل',save:'حفظ التغييرات',cancel:'إلغاء',remove:'حذف',confirm:'تأكيد الحذف',done:'إكمال',reopen:'إعادة فتح',note:'وصف / ملاحظة',color:'لون',placeholder:'مثال: مراجعة الكود',invalid:'أدخل عنواناً وتاريخاً ووقتاً صحيحاً. يجب أن تكون النهاية بعد البداية.',overlap:'يتداخل هذا الوقت مع حدث آخر.',override:'حفظ رغم التداخل',tasks:'جدولة المهام',local:'يبحث عن وقت فارغ في اليوم المختار (البداية 09:00–18:00).',scheduled:'مجدولة لهذا اليوم',schedule:'جدولة',slot:'لا يوجد وقت فارغ مناسب.',preview:'اقتراح AI (غير محفوظ)',apply:'إضافة الأحداث المقترحة',invalidAi:'الاقتراح غير صالح أو متداخل. لم تتم إضافة شيء.',privacy:'يتلقى AI عناوين المهام وأولوياتها ومددها والأوقات المشغولة. تجنب المعلومات السرية.',exportDay:'تصدير اليوم المحدد (.ics)',exportAll:'تصدير كل الأحداث (.ics)',exportError:'تعذر التنزيل.',min:'دقيقة'}
};
const colors=['#6366f1','#10b981','#f59e0b','#ec4899','#8b5cf6','#3b82f6'];
const field='w-full min-w-0 mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm';
const button='min-h-10 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm';
const card='rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4';
const formDraft=(date:string):Draft=>({title:'',date,startTime:'09:00',endTime:'10:00',category:'work',color:'#6366f1',description:'',completed:false});
export const CalendarView:React.FC<CalendarViewProps> = ({lang,events,tasks,onToggleEvent,onDeleteEvent,onBulkSetEvents})=>{
  const t=TRANSLATIONS[lang]||TRANSLATIONS.en, c=ui[lang]||ui.en;
  const rtl=lang==='ug'||lang==='ar';
  const compact = {
    ug:{title:'ئەقلىي كالېندار',ai:'AI پىلان',day:'كۈن (.ics)',all:'ھەممىسى (.ics)'},
    en:{title:'Smart Calendar',ai:'AI plan',day:'Day (.ics)',all:'All (.ics)'},
    tr:{title:'Akıllı Takvim',ai:'AI planı',day:'Gün (.ics)',all:'Tümü (.ics)'},
    ar:{title:'تقويم ذكي',ai:'خطة AI',day:'اليوم (.ics)',all:'الكل (.ics)'}
  }[lang];
  const [selectedDate,setSelectedDate]=useState(()=>localDay());
  const [filter,setFilter]=useState<string>('all');
  const [allHours,setAllHours]=useState(false);
  const [draft,setDraft]=useState<Draft|null>(null);
  const [editingId,setEditingId]=useState<string|null>(null);
  const [deleteId,setDeleteId]=useState<string|null>(null);
  const [formError,setFormError]=useState('');
  const [allowOverlap,setAllowOverlap]=useState(false);
  const [notice,setNotice]=useState('');
  const [proposal,setProposal]=useState<Draft[]|null>(null);
  const [loading,setLoading]=useState(false);
  const request=useRef<AbortController|null>(null);
  const active=useRef(true);
  const dayEvents=events.filter(e=>e.date===selectedDate);
  const sorted=dayEvents.filter(e=>filter==='all'||e.category===filter).sort((a,b)=>String(a.startTime||'').localeCompare(String(b.startTime||''))||String(a.title||'').localeCompare(String(b.title||'')));
  const pending=tasks.filter(t=>!t.completed);
  const unscheduled=pending.filter(t=>!scheduledTask(events,t,selectedDate));
  const signature=JSON.stringify([selectedDate,lang,events,tasks]);
  const lastSignature=useRef(signature);
  // Cancel on input/context change and component unmount; late responses cannot save events.
  useEffect(()=>{active.current=true;return()=>{active.current=false;request.current?.abort();};},[]);
  useEffect(()=>{
    if(lastSignature.current!==signature){
      request.current?.abort();request.current=null;setLoading(false);setProposal(null);lastSignature.current=signature;
    }
  },[signature]);
  const changeDate=(value:string)=>{if(!validTaskDate(value))return;request.current?.abort();request.current=null;setLoading(false);setProposal(null);setNotice('');setDeleteId(null);setSelectedDate(value);};
  const openForm=(event?:CalendarEvent)=>{
    setFormError('');setAllowOverlap(false);setDeleteId(null);
    if(event){const {id,...values}=event;setEditingId(id);setDraft(values);}
    else {setEditingId(null);setDraft(formDraft(selectedDate));}
  };
  const updateDraft=(change:Partial<Draft>)=>{setDraft(d=>d?{...d,...change}:d);setFormError('');setAllowOverlap(false);};
  const submit=(e:React.FormEvent)=>{
    e.preventDefault();if(!draft)return;
    if(!draft.title.trim()||!validCalendarTime(draft)){setFormError(c.invalid);return;}
    if(calendarOverlaps(events,draft,editingId??undefined)&&!allowOverlap){setFormError(c.overlap);return;}
    const value={...draft,title:draft.title.trim()};
    const id=editingId||workspaceItemId('evt');
    onBulkSetEvents(prev=>{
      if(calendarOverlaps(prev,value,editingId??undefined)&&!allowOverlap)return prev;
      if(editingId)return prev.map(old=>old.id===editingId?{...old,...value,id:editingId}:old);
      return [{...value,id},...prev];
    });
    setDraft(null);setFormError('');setNotice('');
    if(value.date!==selectedDate)changeDate(value.date);
  };
  const quickSchedule=(task:TaskItem)=>{
    if(scheduledTask(events,task,selectedDate))return;
    const duration=taskCalendarDuration(task), slot=findFreeCalendarSlot(events,selectedDate,duration);
    if(!slot){setNotice(c.slot);return;}
    const category:CalendarEvent['category']=task.category==='dev'?'code':task.category==='personal'?'personal':'work';
    const id=workspaceItemId('evt'), date=selectedDate;
    onBulkSetEvents(prev=>{
      if(scheduledTask(prev,task,date))return prev;
      const free=findFreeCalendarSlot(prev,date,duration);if(!free)return prev;
      return [{id,sourceTaskId:task.id,title:task.title,date,...free,category,color:task.priority==='high'?'#ef4444':task.priority==='medium'?'#f59e0b':'#6366f1',completed:false},...prev];
    });
    setNotice('');
  };
  const optimize=async()=>{
    if(request.current||!unscheduled.length)return;
    setNotice('');setProposal(null);setLoading(true);
    const controller=new AbortController();request.current=controller;
    const candidates=unscheduled.slice(0,40);
    try{
      const response=await fetch('/api/optimize-schedule',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
        body:JSON.stringify({date:selectedDate,language:lang,tasks:candidates.map((task,taskRef)=>({taskRef,title:task.title,estimatedMinutes:taskCalendarDuration(task),priority:task.priority})),
          busy:dayEvents.filter(validCalendarTime).map(({startTime,endTime})=>({startTime,endTime}))})});
      const data=await readToolResult(response,'optimize-schedule');
      if(controller.signal.aborted||request.current!==controller||!active.current)return;
      const next=linkScheduleProposal(data.schedule,events,selectedDate,candidates);
      if(!next){setNotice(c.invalidAi);return;}
      setProposal(next);
    }catch{if(!controller.signal.aborted&&request.current===controller&&active.current)setNotice(toolFailure[lang]);}
    finally{if(request.current===controller&&active.current){request.current=null;setLoading(false);}}
  };
  const applyProposal=()=>{
    if(!proposal)return;
    const valid=validateScheduleProposal(proposal,events,selectedDate);
    if(!valid){setNotice(c.invalidAi);setProposal(null);return;}
    const additions=valid.map((value,i)=>({...value,sourceTaskId:proposal[i].sourceTaskId,id:workspaceItemId('evt')}));
    onBulkSetEvents(prev=>validateScheduleProposal(additions,prev,selectedDate)&&additions.every(value=>{
      const task=tasks.find(t=>t.id===value.sourceTaskId);return task&&!task.completed&&!scheduledTask(prev,task,selectedDate);
    })?[...prev,...additions]:prev);
    setProposal(null);setNotice('');
  };
  const exportIcs=(all:boolean)=>{
    try{
      const blob=new Blob([calendarIcs(all?events:dayEvents)],{type:'text/calendar;charset=utf-8'});
      const url=URL.createObjectURL(blob), link=document.createElement('a');
      link.href=url;link.download=all?'schedule-all.ics':'schedule-'+selectedDate+'.ics';document.body.appendChild(link);
      try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    }catch{setNotice(c.exportError);}
  };
  const eventRow=(event:CalendarEvent)=> <article key={event.id} data-calendar-event={event.id} className="rounded-xl p-3 border border-slate-200 dark:border-slate-700 border-s-4 bg-slate-50 dark:bg-slate-800/60" style={{borderInlineStartColor:event.color}}>
    <div className="flex flex-wrap justify-between items-start gap-2">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-2"><bdi className="text-xs font-mono text-indigo-600 dark:text-indigo-300">{event.startTime} – {event.endTime}</bdi><span className="text-xs text-slate-500">{c[event.category]||event.category}</span></div>
        <p dir="auto" className={`text-sm font-semibold break-words ${event.completed?'line-through text-slate-500':''}`}>{event.title}</p>
        {event.description&&<p dir="auto" className="text-xs whitespace-pre-wrap break-words text-slate-500 dark:text-slate-400">{event.description}</p>}
      </div>
      <div className="flex gap-1">
        <button title={event.completed?c.reopen:c.done} aria-label={(event.completed?c.reopen:c.done)+': '+event.title} aria-pressed={!!event.completed} onClick={()=>onToggleEvent(event.id)} className={button+' px-2 '+(event.completed?'text-emerald-600':'')}><CheckCircle2 size={16}/></button>
        <button title={c.edit} aria-label={c.edit+': '+event.title} onClick={()=>openForm(event)} className={button+' px-2'}><FileEdit size={16}/></button>
        <button title={c.remove} aria-label={c.remove+': '+event.title} onClick={()=>setDeleteId(event.id)} className={button+' px-2 text-red-600'}><Trash2 size={16}/></button>
      </div>
    </div>
    {deleteId===event.id&&<div className="mt-2 flex gap-2 flex-wrap"><button data-confirm-calendar-delete className="rounded-lg px-3 py-2 bg-red-700 text-white" onClick={()=>{onDeleteEvent(event.id);setDeleteId(null);}}>{c.confirm}</button><button className={button} onClick={()=>setDeleteId(null)}>{c.cancel}</button></div>}
  </article>;
  return <div id="calendar-view-container" className="space-y-4 min-w-0 pb-12">
    <header className={card+' flex flex-wrap justify-between gap-3 items-center'}>
      <div className="min-w-0"><h1 className="text-lg sm:text-xl font-bold flex gap-2 items-center"><CalendarDays className="text-indigo-600 shrink-0"/><span className="sm:hidden">{compact.title}</span><span className="hidden sm:inline">{t.calendarTitle}</span></h1><p className="text-sm text-slate-500">{t.calendarDesc}</p></div>
      <div className="w-full sm:w-auto grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
        <button id="add-calendar-event-btn" className="min-h-10 rounded-xl px-2 sm:px-3 bg-indigo-600 text-white flex gap-1.5 items-center justify-center text-sm" onClick={()=>openForm()}><Plus size={16}/>{t.addEvent}</button>
        <button id="ai-optimize-schedule-btn" aria-label={loading?t.optimizingSchedule:t.aiOptimizeSchedule} className={button+' flex gap-1.5 items-center justify-center disabled:opacity-50'} disabled={loading||!unscheduled.length} onClick={optimize}><Sparkles size={16}/><span className='hidden sm:inline'>{loading?t.optimizingSchedule:t.aiOptimizeSchedule}</span><span className='sm:hidden'>{loading?'…':compact.ai}</span></button>
        <button title="Export .ics" aria-label={c.exportDay} className={button+' flex gap-1.5 items-center justify-center'} disabled={!dayEvents.some(validCalendarTime)} onClick={()=>exportIcs(false)}><Download size={16}/><span className='hidden sm:inline'>{c.exportDay}</span><span className='sm:hidden'>{compact.day}</span></button>
        <button aria-label={c.exportAll} className={button} disabled={!events.some(validCalendarTime)} onClick={()=>exportIcs(true)}><span className="hidden sm:inline">{c.exportAll}</span><span className="sm:hidden">{compact.all}</span></button>
      </div>
    </header>
    <p className="text-xs text-slate-500">{c.privacy}</p>
    {notice&&<p role="alert" className="p-3 rounded-xl bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200">{notice}</p>}
    <section className={card+' flex flex-wrap justify-between items-center gap-3'}>
      <div className="flex flex-wrap gap-2 items-center">
        <button aria-label={c.prev} title={c.prev} className={button+' px-2'} onClick={()=>changeDate(shiftCalendarDay(selectedDate,-1))}>{rtl?<ChevronRight size={16}/>:<ChevronLeft size={16}/>}</button>
        <input type="date" aria-label={c.date} value={selectedDate} onChange={e=>changeDate(e.target.value)} className="min-w-0 max-w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 text-sm"/>
        <button aria-label={c.next} title={c.next} className={button+' px-2'} onClick={()=>changeDate(shiftCalendarDay(selectedDate,1))}>{rtl?<ChevronLeft size={16}/>:<ChevronRight size={16}/>}</button>
        <button className={button} onClick={()=>changeDate(localDay())}>{t.today}</button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(['all',...calendarCategories] as const).map(cat=><button key={cat} aria-pressed={filter===cat} onClick={()=>setFilter(cat)} className={'px-2.5 py-2 rounded-xl text-xs '+(filter===cat?'bg-indigo-600 text-white':'bg-slate-100 dark:bg-slate-800')}>{c[cat]}</button>)}
      </div>
    </section>
    {proposal&&<section data-calendar-proposal className={card+' space-y-2'}>
      <h2 className="font-semibold">{c.preview}</h2>
      {proposal.map((e,i)=><div key={i} className="text-sm flex flex-wrap gap-2"><bdi>{e.startTime} – {e.endTime}</bdi><span>{e.title}</span><span className="text-xs text-slate-500">{c[e.category]}</span>{e.description&&<p className="basis-full text-xs text-slate-500 break-words">{e.description}</p>}</div>)}
      <div className="flex gap-2"><button className="px-3 py-2 rounded-xl bg-indigo-600 text-white" onClick={applyProposal}>{c.apply}</button><button className={button} onClick={()=>setProposal(null)}>{c.cancel}</button></div>
    </section>}
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-w-0">
      <section className={card+' lg:col-span-2 min-w-0 space-y-3'}>
        <div className="flex flex-wrap gap-2 justify-between items-center"><h2 className="font-bold flex items-center gap-2"><Clock size={17}/>{c.agenda} <bdi>{selectedDate}</bdi></h2>
          <div className="flex gap-1"><button className={button} aria-pressed={!allHours} onClick={()=>setAllHours(false)}>{c.agenda}</button><button className={button} aria-pressed={allHours} onClick={()=>setAllHours(true)}>{c.hours}</button></div></div>
        {!allHours?(sorted.length?sorted.map(eventRow):<p className="text-sm text-slate-500 py-8 text-center">{c.empty}</p>):Array.from({length:24},(_,hour)=>{
          const time=String(hour).padStart(2,'0')+':00';
          return <div key={hour} className="flex gap-2 border-t border-slate-100 dark:border-slate-800 pt-2 min-h-10"><bdi className="w-12 text-xs text-slate-500 font-mono">{time}</bdi><div className="flex-1 min-w-0 space-y-2">{sorted.filter(e=>String(e.startTime||'').slice(0,2)===time.slice(0,2)).map(eventRow)}</div></div>;
        })}
      </section>
      <section className={card+' space-y-3 min-w-0'}>
        <h2 className="font-semibold">{c.tasks} <bdi>({unscheduled.length})</bdi></h2><p className="text-xs text-slate-500">{c.local}</p>
        {pending.length===0&&<p className="text-xs text-slate-500">{c.empty}</p>}
        {pending.map(task=><div key={task.id} data-calendar-task={task.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2"><div className="min-w-0 flex-1"><p className="text-sm break-words" dir="auto">{task.title}</p><bdi className="text-xs text-slate-500">{taskCalendarDuration(task)} {c.min}</bdi></div>
          <button className={button+' text-indigo-600 dark:text-indigo-300 disabled:text-slate-400'} disabled={scheduledTask(events,task,selectedDate)} onClick={()=>quickSchedule(task)}>{scheduledTask(events,task,selectedDate)?c.scheduled:c.schedule}</button></div>)}
      </section>
    </div>
    {draft&&<div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60"><div role="dialog" aria-label={editingId?c.edit:t.addEvent} aria-modal="true" className={card+' w-full max-w-md max-h-[90dvh] overflow-y-auto space-y-3'}><h2 className="font-bold">{editingId?c.edit:t.addEvent}</h2>
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-sm">{t.eventTitle}<input id="calendar-event-title" required dir="auto" value={draft.title} onChange={e=>updateDraft({title:e.target.value})} placeholder={c.placeholder} className={field}/></label>
        <label className="block text-sm">{c.date}<input id="calendar-event-date" type="date" required value={draft.date} onChange={e=>updateDraft({date:e.target.value})} className={field}/></label>
        <div className="grid grid-cols-2 gap-2"><label className="text-sm min-w-0">{t.eventStartTime}<input required type="time" value={draft.startTime} onChange={e=>updateDraft({startTime:e.target.value})} className={field}/></label><label className="text-sm min-w-0">{t.eventEndTime}<input required type="time" value={draft.endTime} onChange={e=>updateDraft({endTime:e.target.value})} className={field}/></label></div>
        <label className="block text-sm">{t.eventCategory}<select value={draft.category} onChange={e=>updateDraft({category:e.target.value as CalendarEvent['category']})} className={field}>{calendarCategories.map(cat=><option key={cat} value={cat}>{c[cat]}</option>)}</select></label>
        <div><p className="text-sm">{c.color}</p><div className="flex flex-wrap gap-2 mt-2">{colors.map(color=><button type="button" key={color} aria-label={c.color+' '+color} aria-pressed={draft.color===color} onClick={()=>updateDraft({color})} style={{backgroundColor:color}} className={'w-8 h-8 rounded-full '+(draft.color===color?'ring-2 ring-offset-2 ring-indigo-500':'')}/>)}</div></div>
        <label className="block text-sm">{c.note}<textarea rows={3} dir="auto" value={draft.description||''} onChange={e=>updateDraft({description:e.target.value})} className={field}/></label>
        {formError&&<p role="alert" className="text-red-700 dark:text-red-300 text-sm">{formError}</p>}
        {validCalendarTime(draft)&&calendarOverlaps(events,draft,editingId??undefined)&&<label className="flex items-center gap-2 text-sm"><input id="calendar-overlap-confirm" type="checkbox" checked={allowOverlap} onChange={e=>setAllowOverlap(e.target.checked)}/>{c.override}</label>}
        <div className="flex gap-2 justify-end"><button type="button" className={button} onClick={()=>setDraft(null)}>{c.cancel}</button><button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white">{editingId?c.save:t.addEvent}</button></div>
      </form></div></div>}
  </div>;
};
