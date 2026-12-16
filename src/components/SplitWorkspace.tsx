import { useState, type ReactNode } from 'react';
import { Bot, CalendarDays, ClipboardList, FolderKanban, House, Layers, NotebookPen, Search, Check } from 'lucide-react';
import type { AppLanguage, NavTab, NoteItem, TaskItem } from '../types';
import { workspaceHash } from '../workspaceRoutes';
import { getNavigationGroups, navigationLabels } from './SiteNavigation';
import type { PublicSiteConfig } from '../siteConfig';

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

export function SplitWorkspace({ lang, tasks, notes, navigate, toggleTask, children }: {
  lang: AppLanguage; tasks: TaskItem[]; notes: NoteItem[];
  navigate:(tab:NavTab)=>void; toggleTask:(id:string)=>void; children:ReactNode;
}) {
  const c=splitCopy[lang];
  const [panel,setPanel]=useState<'chat'|'work'>('chat');
  const openTasks=tasks.filter(t=>!t.completed);
  const recentNotes=[...notes].sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0,4);
  return <div className="split-page" data-mobile-pane={panel}>
    <header className="split-page-heading"><div><h1>{c.heading}</h1><p>{c.desc}</p></div></header>
    <div role="group" aria-label={workspacePages[1].labels[lang]} className="split-mobile-views">
      <button type="button" aria-pressed={panel==='chat'} aria-controls="split-chat-panel" onClick={()=>setPanel('chat')}><Bot size={17} aria-hidden="true"/>{c.chat}</button>
      <button type="button" aria-pressed={panel==='work'} aria-controls="split-work-panel" onClick={()=>setPanel('work')}><ClipboardList size={17} aria-hidden="true"/>{c.work}</button>
    </div>
    <div className="split-columns">
      <section id="split-chat-panel" aria-label={c.chat} className="split-chat-pane">{children}</section>
      <aside id="split-work-panel" aria-label={c.work} className="split-work-pane">
        <section className="split-card" aria-labelledby="split-tasks-title">
          <div className="split-card-heading"><h2 id="split-tasks-title"><ClipboardList size={18} aria-hidden="true"/>{c.tasks}<span aria-label={String(openTasks.length)}>{openTasks.length}</span></h2>
            <button type="button" className="studio-text-button" onClick={()=>navigate('productivity')}>{c.all}</button></div>
          {openTasks.length ? <ul className="split-list">{openTasks.slice(0,5).map(task=><li key={task.id}>
            <button type="button" className="split-task" role="checkbox" aria-checked={false} onClick={()=>toggleTask(task.id)}><span className="split-check"><Check size={12} aria-hidden="true"/></span><span dir="auto">{task.title}</span></button>
          </li>)}</ul> : <p className="split-empty">{c.emptyTasks}</p>}
        </section>
        <section className="split-card" aria-labelledby="split-notes-title">
          <div className="split-card-heading"><h2 id="split-notes-title"><NotebookPen size={18} aria-hidden="true"/>{c.notes}</h2>
            <button type="button" className="studio-text-button" onClick={()=>navigate('productivity')}>{c.all}</button></div>
          {recentNotes.length ? <ul className="split-list">{recentNotes.map(note=><li key={note.id}>
            <button type="button" className="split-note" onClick={()=>navigate('productivity')}><span dir="auto">{note.title}</span></button>
          </li>)}</ul> : <p className="split-empty">{c.emptyNotes}</p>}
        </section>
        <div className="split-work-actions">
          <button type="button" onClick={()=>navigate('projects')}><FolderKanban aria-hidden="true" size={18}/>{c.projects}</button>
          <button type="button" onClick={()=>navigate('calendar')}><CalendarDays aria-hidden="true" size={18}/>{c.calendar}</button>
        </div>
      </aside>
    </div>
  </div>;
}

export function ToolDirectory({lang,modules,navigate}:{lang:AppLanguage;modules?:PublicSiteConfig['modules']; navigate:(tab:NavTab)=>void}) {
  const c=splitCopy[lang];
  const [query,setQuery]=useState('');
  const filter=query.trim().toLowerCase();
  const groups=getNavigationGroups(lang,modules).map(group=>group.filter(item=>item.id!=='dashboard'&&item.id!=='assistant'&&item.label.toLowerCase().includes(filter)));
  return <div className="split-page">
    <header className="split-page-heading"><div><h1>{c.tools}</h1><p>{c.toolsDesc}</p></div>
      <label className="split-search"><Search size={18} aria-hidden="true"/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label={c.search} placeholder={c.search}/></label>
    </header>
    {groups.every(items=>!items.length) && <p className="split-empty" role="status">{c.none}</p>}
    {groups.map((items,i)=>items.length>0 && <section key={i} className="split-directory-group" aria-labelledby={`split-category-${i}`}>
      <h2 id={`split-category-${i}`}>{navigationLabels[lang].groups[i]}</h2>
      <div className="split-directory">{items.map(({id,label,icon:Icon})=><a href={workspaceHash(id)} key={id}
        onClick={e=>{if(e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();navigate(id);}}}><span><Icon size={20} aria-hidden="true"/></span>{label}</a>)}</div>
    </section>)}
  </div>;
}
