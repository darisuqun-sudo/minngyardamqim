import { useState, type FormEvent } from 'react';
import { Bot, ClipboardList, FolderKanban, NotebookPen, Sparkles } from 'lucide-react';
import type { AppLanguage, NavTab, TaskItem, NoteItem } from '../types';

const words = {
  ug:{brand:'مىڭ ياردەمچىم',title:'پىكىردىن ئەمەلىيەتكە',desc:'سۈنئىي ئەقىلدىن سوراڭ، جاۋابنى ۋەزىپىگە ئايلاندۇرۇڭ، تۈرلىرىڭىزنى ئىلگىرى سۈرۈڭ.',prompt:'بۈگۈن نېمىگە ياردەم كېرەك؟',ask:'سوراش',start:'خىزمەتنى باشلاش',chat:'سۆھبەت',tasks:'ۋەزىپە ۋە خاتىرە',projects:'تۈرلەر',open:'تاماملانمىغان ۋەزىپە',notes:'ساقلانغان خاتىرە'},
  en:{brand:'My Assistant',title:'Take ideas into action.',desc:'Ask your assistant, turn replies into tasks, and move projects forward.',prompt:'What can I help you with today?',ask:'Ask AI',start:'Get to work',chat:'Chat',tasks:'Tasks and notes',projects:'Projects',open:'Open tasks',notes:'Saved notes'},
  tr:{brand:'Asistanım',title:'Fikirleri işe dönüştürün.',desc:'Asistanınıza sorun, yanıtları göreve dönüştürün ve projelerinizi ilerletin.',prompt:'Bugün neye yardım edebilirim?',ask:'Sor',start:'İşe başlayın',chat:'Sohbet',tasks:'Görevler ve notlar',projects:'Projeler',open:'Açık görev',notes:'Kayıtlı not'},
  ar:{brand:'مساعدي',title:'حوّل الأفكار إلى عمل.',desc:'اسأل مساعدك، وحوّل الردود إلى مهام، وتابع مشاريعك.',prompt:'كيف يمكنني مساعدتك اليوم؟',ask:'اسأل',start:'ابدأ العمل',chat:'المحادثة',tasks:'المهام والملاحظات',projects:'المشاريع',open:'مهام مفتوحة',notes:'ملاحظات محفوظة'},
} as const;

export function OverviewDashboard({lang, setActiveTab, tasks, notes, onQuickAsk}:{
 lang:AppLanguage;setActiveTab:(tab:NavTab)=>void;tasks:TaskItem[];notes:NoteItem[];onQuickAsk:(prompt:string)=>void;
}) {
 const t=words[lang], [prompt,setPrompt]=useState('');
 function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const value=prompt.trim();if(value){onQuickAsk(value);setPrompt('');}}
 return <div className="studio-dashboard" id="overview-dashboard-container">
   <section className="studio-hero core-hero" aria-labelledby="studio-hero-title">
     <div className="studio-hero-copy"><p className="studio-eyebrow"><Sparkles size={16} aria-hidden="true"/>{t.brand}</p>
       <h1 id="studio-hero-title">{t.title}</h1><p className="studio-hero-description">{t.desc}</p>
       <form className="studio-prompt" onSubmit={submit}><Sparkles size={19} className="studio-prompt-icon" aria-hidden="true"/>
         <input id="hero-quick-ai-input" aria-label={t.prompt} placeholder={t.prompt} value={prompt} onChange={e=>setPrompt(e.target.value)}/>
         <button type="submit" id="hero-quick-ai-submit-btn" disabled={!prompt.trim()}>{t.ask}</button>
       </form>
     </div>
     <div className="core-hero-stats" aria-label={t.start}>
       <div><ClipboardList size={20} aria-hidden="true"/><span>{t.open}</span><strong>{tasks.filter(task=>!task.completed).length}</strong></div>
       <div><NotebookPen size={20} aria-hidden="true"/><span>{t.notes}</span><strong>{notes.length}</strong></div>
     </div>
   </section>
   <section aria-labelledby="core-shortcuts-title">
     <div className="studio-section-head"><h2 id="core-shortcuts-title">{t.start}</h2></div>
     <div className="core-shortcuts">
       {([{id:'assistant',label:t.chat,Icon:Bot},{id:'productivity',label:t.tasks,Icon:ClipboardList},{id:'projects',label:t.projects,Icon:FolderKanban}] as const).map(({id,label,Icon})=>
         <button className="studio-shortcut" key={id} onClick={()=>setActiveTab(id)} type="button"><span className="studio-icon"><Icon size={20} aria-hidden="true"/></span><strong>{label}</strong></button>)}
     </div>
   </section>
 </div>;
}
