import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Bot, CalendarDays, ClipboardList, FolderKanban, House, Layers, NotebookPen, Check, Plus, Settings2 } from 'lucide-react';
import type { AppLanguage, NavTab, NoteItem, TaskItem } from '../types';
import { workspaceHash } from '../workspaceRoutes';


export const workspacePages = [
  { id: 'dashboard', icon: House, labels: { ug:'باش بەت', en:'Home', tr:'Ana sayfa', ar:'الرئيسية' } },
  { id: 'assistant', icon: Bot, labels: { ug:'خىزمەت بوشلۇقى', en:'Workspace', tr:'Çalışma alanı', ar:'مساحة العمل' } },
  { id: 'tools', icon: Layers, labels: { ug:'قوراللار', en:'Tools', tr:'Araçlar', ar:'الأدوات' } },
] as const;

export const splitCopy = {
  ug:{ nav:'ئاساسىي يولباشلاش', heading:'سۆھبەت ۋە خىزمەت بىر يەردە', desc:'سۈنئىي ئەقىل بىلەن سۆھبەتلىشىۋېتىپ، ۋەزىپە ۋە خاتىرىلىرىڭىزنى كۆرۈڭ.', chat:'سۆھبەت', work:'خىزمەت', tasks:'ۋەزىپىلەر', notes:'خاتىرىلەر', all:'ھەممىسى', emptyTasks:'ئېچىق ۋەزىپە يوق.', emptyNotes:'تېخى خاتىرە يوق.', projects:'تۈرلەر', calendar:'كالىندار', tools:'قوراللار', toolsDesc:'كېرەكلىك قورالنى تېپىڭ ۋە بىۋاسىتە ئېچىڭ.', search:'قورال ئىزدەش', none:'ماس قورال تېپىلمىدى.', back:'قوراللارغا قايتىش' },
  en:{ nav:'Main navigation', heading:'Chat and work, side by side', desc:'Talk with your AI assistant without losing sight of your tasks and notes.', chat:'Chat', work:'Work', tasks:'Tasks', notes:'Notes', all:'View all', emptyTasks:'No open tasks.', emptyNotes:'No notes yet.', projects:'Projects', calendar:'Calendar', tools:'Tools', toolsDesc:'Find a tool and open it right here.', search:'Search tools', none:'No matching tools.', back:'Back to tools' },
  tr:{ nav:'Ana gezinme', heading:'Sohbet ve iş yan yana', desc:'Yapay zekâ ile konuşurken görevlerinizi ve notlarınızı görün.', chat:'Sohbet', work:'İşler', tasks:'Görevler', notes:'Notlar', all:'Tümünü gör', emptyTasks:'Açık görev yok.', emptyNotes:'Henüz not yok.', projects:'Projeler', calendar:'Takvim', tools:'Araçlar', toolsDesc:'İhtiyacınız olan aracı bulun ve açın.', search:'Araç ara', none:'Eşleşen araç yok.', back:'Araçlara dön' },
  ar:{ nav:'التنقل الرئيسي', heading:'المحادثة والعمل جنبًا إلى جنب', desc:'تحدث مع مساعدك الذكي مع إبقاء مهامك وملاحظاتك أمامك.', chat:'المحادثة', work:'العمل', tasks:'المهام', notes:'الملاحظات', all:'عرض الكل', emptyTasks:'لا توجد مهام مفتوحة.', emptyNotes:'لا توجد ملاحظات بعد.', projects:'المشاريع', calendar:'التقويم', tools:'الأدوات', toolsDesc:'اعثر على أداتك وافتحها من هنا.', search:'البحث في الأدوات', none:'لم يتم العثور على أدوات.', back:'العودة إلى الأدوات' },
} as const;

export function ThreePageNavigation({lang, active, navigate, account}: {lang: AppLanguage;active: NavTab;navigate:(tab: NavTab)=>void;account?:ReactNode}) {
  const current = active === 'dashboard' || active === 'assistant' ? active : 'tools';
  return <div className="split-topbar">
    <nav aria-label={splitCopy[lang].nav} className="split-nav">
      {workspacePages.map(({id,icon:Icon,labels}) => <a key={id} href={workspaceHash(id)}
        aria-current={current === id ? 'page' : undefined}
        onClick={e => { if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) { e.preventDefault(); navigate(id); } }}>
        <Icon aria-hidden="true" size={18}/><span>{labels[lang]}</span>
      </a>)}
    </nav>
    {account && <div className="split-account">{account}</div>}
  </div>;
}

const workflow = {
  ug:{ addTask:'ۋەزىپە قوشۇش', addNote:'خاتىرە قوشۇش', title:'ماۋزۇ', body:'خاتىرە مەزمۇنى', save:'ساقلاش', cancel:'بىكار قىلىش', added:'ساقلاندى.', taskMade:'ۋەزىپە تاماملاندى.', undo:'قايتۇرۇش', organizer:'ۋەزىپە ۋە خاتىرە', settings:'تەڭشەك ۋە زاپاسلاش', organizeDesc:'ۋەزىپىلەرنى تەرتىپلەپ، خاتىرىلەرنى ساقلاڭ.', projectsDesc:'تۈر ۋە پىلانلىرىڭىزنى باشقۇرۇڭ.', calendarDesc:'ۋاقىت ۋە ئۇچرىشىشلارنى رەتلەڭ.', backupDesc:'ساقلانمىلىرىڭىزنى چىقىرىڭ ياكى ئەسلىگە كەلتۈرۈڭ.' },
  en:{ addTask:'Add task', addNote:'New note', title:'Title', body:'Note body', save:'Save', cancel:'Cancel', added:'Saved.', taskMade:'Task completed.', undo:'Undo', organizer:'Tasks and notes', settings:'Settings and backup', organizeDesc:'Organize tasks and keep useful notes.', projectsDesc:'Manage your projects and plans.', calendarDesc:'Schedule time and appointments.', backupDesc:'Export or restore your saved data.' },
  tr:{ addTask:'Görev ekle', addNote:'Yeni not', title:'Başlık', body:'Not içeriği', save:'Kaydet', cancel:'İptal', added:'Kaydedildi.', taskMade:'Görev tamamlandı.', undo:'Geri al', organizer:'Görevler ve notlar', settings:'Ayarlar ve yedekleme', organizeDesc:'Görev ve notlarınızı düzenleyin.', projectsDesc:'Projelerinizi ve planlarınızı yönetin.', calendarDesc:'Zamanınızı ve randevularınızı planlayın.', backupDesc:'Verilerinizi dışa aktarın veya geri yükleyin.' },
  ar:{ addTask:'أضف مهمة', addNote:'ملاحظة جديدة', title:'العنوان', body:'نص الملاحظة', save:'حفظ', cancel:'إلغاء', added:'تم الحفظ.', taskMade:'اكتملت المهمة.', undo:'تراجع', organizer:'المهام والملاحظات', settings:'الإعدادات والنسخ الاحتياطي', organizeDesc:'نظّم مهامك واحفظ ملاحظاتك.', projectsDesc:'أدر مشاريعك وخططك.', calendarDesc:'نظّم وقتك ومواعيدك.', backupDesc:'صدّر بياناتك أو استعدها.' },
} as const;
type Draft = { title: string };
type DraftMode = 'task' | 'note' | null;

export function SplitWorkspace({ lang, tasks, notes, navigate, toggleTask, addTask, saveNote, draft, children }: {
  lang: AppLanguage; tasks: TaskItem[]; notes: NoteItem[];
  navigate:(tab:NavTab)=>void; toggleTask:(id:string)=>void;
  addTask:(task:Omit<TaskItem,'id'|'createdAt'>)=>void;saveNote:(note:NoteItem)=>void;draft?:Draft|null;children:ReactNode;
}) {
  const c=splitCopy[lang], w=workflow[lang];
  const [panel,setPanel]=useState<'chat'|'work'>('chat');
  const [mode,setMode]=useState<DraftMode>(null);
  const [title,setTitle]=useState('');
  const [body,setBody]=useState('');
  const [status,setStatus]=useState('');
  const [undoId,setUndoId]=useState<string|null>(null);
  const field=useRef<HTMLInputElement>(null);
  const lastDraft=useRef<Draft|null>(null);
  const openTasks=tasks.filter(t=>!t.completed);
  const recentNotes=[...notes].sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0,3);
  useEffect(()=>{
    if (!draft || draft===lastDraft.current) return;
    lastDraft.current=draft;
    setPanel('work'); setMode('task'); setTitle(draft.title); setBody('');
  },[draft]);
  useEffect(()=>{ if(mode && panel==='work')field.current?.focus(); },[mode,panel]);
  function begin(next:DraftMode){setStatus('');setMode(next);setTitle('');setBody('');setPanel('work');}
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const value=title.trim();if(!value||!mode)return;
    if(mode==='task')addTask({title:value,category:'planning',priority:'medium',completed:false});
    else saveNote({id:crypto.randomUUID(),title:value,content:body.trim(),tags:[],updatedAt:new Date().toISOString()});
    setMode(null);setTitle('');setBody('');setUndoId(null);setStatus(w.added);
  }
  return <div className="split-page" data-mobile-pane={panel}>
    <header className="split-page-heading"><div><h1>{c.heading}</h1><p>{c.desc}</p></div></header>
    <div role="group" aria-label={workspacePages[1].labels[lang]} className="split-mobile-views">
      <button type="button" aria-pressed={panel==='chat'} aria-controls="split-chat-panel" onClick={()=>setPanel('chat')}><Bot size={17} aria-hidden="true"/>{c.chat}</button>
      <button type="button" aria-pressed={panel==='work'} aria-controls="split-work-panel" onClick={()=>setPanel('work')}><ClipboardList size={17} aria-hidden="true"/>{c.work}</button>
    </div>
    <div className="split-columns">
      <section id="split-chat-panel" aria-label={c.chat} className="split-chat-pane">{children}</section>
      <aside id="split-work-panel" aria-label={c.work} className="split-work-pane">
        <div className="split-work-actions core-work-actions">
          <button type="button" onClick={()=>begin('task')}><Plus aria-hidden="true" size={17}/>{w.addTask}</button>
          <button type="button" onClick={()=>begin('note')}><NotebookPen aria-hidden="true" size={17}/>{w.addNote}</button>
        </div>
        {mode && <form className="split-card core-capture" onSubmit={submit}>
          <h2>{mode==='task'?w.addTask:w.addNote}</h2>
          <label htmlFor="core-draft-title">{w.title}</label>
          <input ref={field} id="core-draft-title" required maxLength={120} dir="auto" value={title} onChange={e=>setTitle(e.target.value)}/>
          {mode==='note' && <><label htmlFor="core-note-body">{w.body}</label><textarea id="core-note-body" dir="auto" rows={3} value={body} onChange={e=>setBody(e.target.value)}/></>}
          <div><button className="core-save" type="submit" disabled={!title.trim()}>{w.save}</button>
          <button className="studio-text-button" type="button" onClick={()=>setMode(null)}>{w.cancel}</button></div>
        </form>}
        <div className="core-notice" role="status">{status}{undoId&&<button type="button" onClick={()=>{toggleTask(undoId);setUndoId(null);setStatus('');}}>{w.undo}</button>}</div>
        <section className="split-card" aria-labelledby="split-tasks-title">
          <div className="split-card-heading"><h2 id="split-tasks-title"><ClipboardList size={18} aria-hidden="true"/>{c.tasks}<span>{openTasks.length}</span></h2>
            <button type="button" className="studio-text-button" onClick={()=>navigate('productivity')}>{c.all}</button></div>
          {openTasks.length ? <ul className="split-list">{openTasks.slice(0,5).map(task=><li key={task.id}>
            <button type="button" className="split-task" role="checkbox" aria-checked={false} onClick={()=>{toggleTask(task.id);setUndoId(task.id);setStatus(w.taskMade);}}><span className="split-check"><Check size={12} aria-hidden="true"/></span><span dir="auto">{task.title}</span></button>
          </li>)}</ul> : <p className="split-empty">{c.emptyTasks}</p>}
        </section>
        <section className="split-card" aria-labelledby="split-notes-title">
          <div className="split-card-heading"><h2 id="split-notes-title"><NotebookPen size={18} aria-hidden="true"/>{c.notes}</h2>
            <button type="button" className="studio-text-button" onClick={()=>navigate('productivity')}>{c.all}</button></div>
          {recentNotes.length ? <ul className="split-list">{recentNotes.map(note=><li key={note.id}>
            <button type="button" className="split-note" onClick={()=>navigate('productivity')}><span dir="auto">{note.title}</span></button>
          </li>)}</ul> : <p className="split-empty">{c.emptyNotes}</p>}
        </section>
      </aside>
    </div>
  </div>;
}

export function ToolDirectory({lang,navigate}:{lang:AppLanguage;navigate:(tab:NavTab)=>void}) {
  const c=splitCopy[lang], w=workflow[lang];
  const primary=[
    {id:'productivity',label:w.organizer,desc:w.organizeDesc,icon:ClipboardList},
    {id:'projects',label:c.projects,desc:w.projectsDesc,icon:FolderKanban},
    {id:'calendar',label:c.calendar,desc:w.calendarDesc,icon:CalendarDays},
  ] as const;
  return <div className="split-page core-tool-page">
    <header className="split-page-heading"><div><h1>{c.tools}</h1></div></header>
    <div className="core-directory">{primary.map(({id,label,desc,icon:Icon})=><a className="studio-shortcut" href={workspaceHash(id)} key={id}
        onClick={e=>{if(e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();navigate(id);}}}>
      <span className="studio-icon"><Icon size={20} aria-hidden="true"/></span><span className="studio-shortcut-copy"><strong>{label}</strong><span>{desc}</span></span>
    </a>)}</div>
    <a className="core-backup-link" href={workspaceHash('settings')} onClick={e=>{if(e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();navigate('settings');}}}>
      <Settings2 size={19} aria-hidden="true"/><span><strong>{w.settings}</strong><small>{w.backupDesc}</small></span>
    </a>
  </div>;
}
