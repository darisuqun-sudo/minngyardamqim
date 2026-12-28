import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Search, X, ArrowLeft, ArrowRight, BookOpen, Newspaper, PlayCircle, LibraryBig, Sparkles, Mic, Sun, Moon, Monitor, CheckSquare, FileText, Calendar, FolderGit2, type LucideIcon } from 'lucide-react';
import type { AppLanguage, NavTab, ThemeMode, TaskItem, NoteItem, CalendarEvent, KnowledgeDoc, ProjectBlueprint } from '../types';
import { TRANSLATIONS } from '../data/translations';
import { getNavigationGroups, navigationLabels } from './SiteNavigation';
import type { PublicSiteConfig } from '../siteConfig';
import { toolPages } from '../workspaceRoutes';
import { toolDescriptions } from '../data/toolDirectoryCopy';
import { matchesDiscovery, normalizeSearch, numberedQuery, toolMatches, toolOrdinal, type ToolId } from '../data/discoverySearch';
import { baseResourceEntries, lessonEntries, loadPublicDiscovery, type DiscoveryEntry } from '../data/publicDiscovery';

const labels={
 ug:{title:'بىرلەشمە ئىزدەش',placeholder:'قورال، دەرس، خەۋەر، كىتاب ياكى سىن ئىزدەڭ…',all:'ھەممىسى',tool:'قورال',lesson:'دەرس',news:'خەۋەر',books:'كىتاب',videos:'سىن',local:'شەخسىي ۋە تەڭشەك',nav:'يولباشلاش',none:'ماس مەزمۇن تېپىلمىدى.',loading:'ئاممىۋى مەنبەلەر يۈكلىنىۋاتىدۇ…',partial:'بەزى مەنبەلەر يۈكلەنمىدى. قايتا سىناڭ.',retry:'قايتا سىناش',close:'تاقاش',clear:'تازىلاش',more:'يەنە كۆرسىتىش',count:'نەتىجە',hint:'ئىزدەش بۇ ئۈسكۈنىدىلا بولىدۇ. دەرسنى كۆرۈش ئوقۇش ئورنىڭىزنى ئۆزگەرتمەيدۇ.',voice:'ئاۋازلىق ياردەمچىنى ئېچىش'},
 en:{title:'Unified search',placeholder:'Search tools, lessons, news, books or videos…',all:'All',tool:'Tool',lesson:'Lesson',news:'News',books:'Books',videos:'Videos',local:'Personal & settings',nav:'Navigation',none:'No matching results.',loading:'Loading public resources…',partial:'Some resources could not load. Try again.',retry:'Retry',close:'Close',clear:'Clear',more:'Show more',count:'results',hint:'Search stays on this device. Previewing a lesson does not change your study bookmark.',voice:'Open voice assistant'},
 tr:{title:'Birleşik arama',placeholder:'Araç, ders, haber, kitap veya video ara…',all:'Tümü',tool:'Araç',lesson:'Ders',news:'Haber',books:'Kitap',videos:'Video',local:'Kişisel ve ayarlar',nav:'Gezinme',none:'Eşleşen sonuç yok.',loading:'Herkese açık kaynaklar yükleniyor…',partial:'Bazı kaynaklar yüklenemedi. Tekrar deneyin.',retry:'Tekrar dene',close:'Kapat',clear:'Temizle',more:'Daha fazla göster',count:'sonuç',hint:'Arama bu cihazda kalır. Dersi önizlemek çalışma yerinizi değiştirmez.',voice:'Sesli asistanı aç'},
 ar:{title:'البحث الموحد',placeholder:'ابحث عن الأدوات أو الدروس أو الأخبار أو الكتب أو الفيديو…',all:'الكل',tool:'أداة',lesson:'درس',news:'أخبار',books:'كتب',videos:'فيديو',local:'شخصي وإعدادات',nav:'التنقل',none:'لا توجد نتائج مطابقة.',loading:'جارٍ تحميل المصادر العامة…',partial:'تعذّر تحميل بعض المصادر. حاول مجددًا.',retry:'إعادة المحاولة',close:'إغلاق',clear:'مسح',more:'عرض المزيد',count:'نتيجة',hint:'يبقى البحث على هذا الجهاز. معاينة الدرس لا تغيّر موضع الدراسة المحفوظ.',voice:'افتح المساعد الصوتي'},
} as const;
type Kind='tool'|'lesson'|'news'|'books'|'videos'|'local'|'nav';
const categories=['all','tool','lesson','news','books','videos','local'] as const;
type Filter=typeof categories[number];
type Item={id:string;kind:Kind;title:string;subtitle?:string;fields?:string[];number?:number;toolId?:ToolId;icon:LucideIcon;action:()=>void};
interface Props {
 isOpen:boolean;onClose:()=>void;lang:AppLanguage;setLang:(lang:AppLanguage)=>void;themeMode:ThemeMode;setThemeMode:(mode:ThemeMode)=>void;
 activeTab:NavTab;setActiveTab:(tab:NavTab)=>void;onOpenVoiceModal:()=>void;tasks:TaskItem[];notes:NoteItem[];events:CalendarEvent[];docs:KnowledgeDoc[];blueprints:ProjectBlueprint[];
 modules?:PublicSiteConfig['modules'];
}
export function CommandPaletteModal(props:Props) {
 return props.isOpen?<OpenDiscovery {...props}/>:null;
}
function OpenDiscovery(props:Props) {
 const {isOpen,onClose,lang,setLang,setThemeMode,setActiveTab,onOpenVoiceModal,tasks,notes,events,docs,blueprints,modules}=props;
 const [query,setQuery]=useState(''),[filter,setFilter]=useState<Filter>('all'),[selected,setSelected]=useState(0),[limit,setLimit]=useState(14);
 const [resources,setResources]=useState(baseResourceEntries),[loadState,setLoadState]=useState<'loading'|'ready'|'partial'>('loading'),[attempt,setAttempt]=useState(0);
 const input=useRef<HTMLInputElement>(null),dialog=useRef<HTMLDivElement>(null),previousFocus=useRef<HTMLElement|null>(null);
 const l=labels[lang],t=TRANSLATIONS[lang],Arrow=lang==='ug'||lang==='ar'?ArrowLeft:ArrowRight;
 useEffect(()=>{
  if(!isOpen)return;
  previousFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  setQuery('');setFilter('all');setSelected(0);setLimit(14);input.current?.focus();
  return()=>{const previous=previousFocus.current;if(previous?.isConnected&&previous!==document.body&&previous!==document.documentElement&&previous.getClientRects().length)previous.focus();else {const trigger=document.getElementById('command-palette-trigger-btn');if(trigger?.getClientRects().length)trigger.focus();else document.querySelector<HTMLButtonElement>('.workspace-mobile-settings > button')?.focus();}};
 },[isOpen]);
 useEffect(()=>{
  if(!isOpen)return;
  const controller=new AbortController();let current=true;
  setResources(baseResourceEntries());setLoadState('loading');
  const timer=window.setTimeout(()=>controller.abort(),8000);
  loadPublicDiscovery(controller.signal).then(result=>{if(current){setResources(result.entries);setLoadState(result.partial?'partial':'ready');}}).catch(()=>{if(current)setLoadState('partial');}).finally(()=>window.clearTimeout(timer));
  return()=>{current=false;window.clearTimeout(timer);controller.abort();};
 },[isOpen,attempt]);
 const navigate=(tab:NavTab)=>()=>{setActiveTab(tab);onClose();};
 const openEntry=(entry:DiscoveryEntry):Item=>({ ...entry,icon:{lesson:BookOpen,news:Newspaper,books:LibraryBig,videos:PlayCircle}[entry.kind],action:()=>{
  onClose();if(entry.kind==='lesson'){window.location.assign(entry.href);}else{window.location.hash=entry.href;}
 }});
 const items:Item[]=[
  ...getNavigationGroups(lang,modules).flatMap((group,i)=>group.map(item=>{
   const id=toolPages.find(key=>key===item.id);
   return {id:'nav-'+item.id,title:item.label,kind:id?'tool' as const:'nav' as const,icon:item.icon,action:navigate(item.id),...(id?{number:toolOrdinal(id),toolId:id,subtitle:toolDescriptions[id][lang],fields:[navigationLabels[lang].groups[i]]}:{})};
  })),
  ...lessonEntries.map(openEntry),...resources.map(openEntry),
  {id:'voice',kind:'local',title:l.voice,icon:Mic,action:()=>{onClose();onOpenVoiceModal();}},
  ...(['system','light','dark','midnight','oled','sepia'] as const).map((mode,i)=>({id:'theme-'+mode,kind:'local' as const,title:[t.themeSystem,t.themeLight,t.themeDark,t.themeMidnight,t.themeOled,t.themeSepia][i],icon:mode==='system'?Monitor:mode==='light'||mode==='sepia'?Sun:Moon,action:()=>{setThemeMode(mode);onClose();}})),
  ...(['ug','tr','en','ar'] as const).map((language,i)=>({id:'lang-'+language,kind:'local' as const,title:['ئۇيغۇرچە (Uyghur)','Türkçe','English','العربية'][i],icon:Sparkles,action:()=>{setLang(language);onClose();}})),
  ...tasks.map(record=>({id:'task-'+record.id,kind:'local' as const,title:record.title,subtitle:t.tasksAndNotes,icon:CheckSquare,action:navigate('productivity')})),
  ...notes.map(record=>({id:'note-'+record.id,kind:'local' as const,title:record.title,subtitle:t.tasksAndNotes,icon:FileText,action:navigate('productivity')})),
  ...docs.map(record=>({id:'doc-'+record.id,kind:'local' as const,title:record.title,subtitle:t.knowledge,icon:BookOpen,action:navigate('knowledge')})),
  ...events.map(record=>({id:'event-'+record.id,kind:'local' as const,title:record.title,subtitle:record.date+' '+record.startTime,icon:Calendar,action:navigate('calendar')})),
  ...blueprints.map(record=>({id:'bp-'+record.id,kind:'local' as const,title:record.title,subtitle:t.projects,icon:FolderGit2,action:navigate('projects')})),
 ];
 const n=numberedQuery(query),normalized=normalizeSearch(query);
 const matches=items.filter(item=>{
  if(n)return item.number===n.number&&(item.kind==='lesson'||item.kind==='tool')&&(n.kind==='both'||item.kind===n.kind);
  if(item.toolId)return toolMatches(item.toolId,query,item.title,...item.fields??[]);
  return matchesDiscovery(query,[item.title,item.subtitle,...item.fields??[],l[item.kind],item.id]);
 });
 // Preserve category order on ties; prioritize a matching title over a long description.
 if(normalized&&!n)matches.sort((a,b)=>Number(normalizeSearch(b.title).includes(normalized))-Number(normalizeSearch(a.title).includes(normalized)));
 const scoped=matches.filter(item=>filter==='all'||item.kind===filter);
 const displayed=scoped.slice(0,limit);
 const active=Math.min(selected,Math.max(0,displayed.length-1));
 function reset(next:string){setQuery(next);setSelected(0);setLimit(60);}
 useEffect(()=>{if(isOpen)document.getElementById('search-result-'+active)?.scrollIntoView({block:'nearest'});},[isOpen,active]);
 if(!isOpen)return null;
 function keyDown(e:KeyboardEvent){
  if(e.key==='Escape'){e.preventDefault();onClose();}
  if(e.key==='Tab'){
   const nodes=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input, a[href]')??[]).filter(el=>el.getClientRects().length&&el.tabIndex>=0);
   if(e.shiftKey&&document.activeElement===nodes[0]){e.preventDefault();nodes.at(-1)?.focus();}
   else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0]?.focus();}
  }
  if(e.target!==input.current||e.nativeEvent.isComposing)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setSelected(displayed.length?(active+(e.key==='ArrowDown'?1:-1)+displayed.length)%displayed.length:0);}
  if(e.key==='Enter'){e.preventDefault();displayed[active]?.action();}
 }
 return <div id="command-palette-backdrop" className="discovery-backdrop" onClick={onClose}>
  <div ref={dialog} role="dialog" aria-modal="true" aria-label={l.title} className="discovery-dialog" onClick={e=>e.stopPropagation()} onKeyDown={keyDown}>
   <div className="discovery-heading"><strong>{l.title}</strong><button type="button" aria-label={l.close} onClick={onClose}><X size={20}/></button></div>
   <div className="discovery-input"><Search size={20} aria-hidden="true"/><input ref={input} type="search" aria-label={l.title} value={query} maxLength={200} placeholder={l.placeholder} onChange={e=>reset(e.target.value)}/>{query&&<button type="button" aria-label={l.clear} onClick={()=>{reset('');input.current?.focus();}}><X size={18}/></button>}</div>
   <div role="group" aria-label={l.title} className="discovery-filters">{categories.map(category=><button key={category} type="button" data-discovery-filter={category} aria-pressed={filter===category} onClick={()=>{setFilter(category);setSelected(0);setLimit(60);}}>{l[category]} <bdi>{category==='all'?matches.length:matches.filter(item=>item.kind===category).length}</bdi></button>)}</div>
   <div className="discovery-results" aria-label={l.count}>
    <p role="status" className="discovery-status"><bdi>{scoped.length}</bdi> {l.count}{loadState==='loading'?' · '+l.loading:''}</p>
    {loadState==='partial'&&<div role="status" className="discovery-status">{l.partial} <button type="button" onClick={()=>setAttempt(i=>i+1)}>{l.retry}</button></div>}
    {displayed.length===0&&<p className="discovery-status">{l.none}</p>}
    {displayed.map((item,i)=><button key={item.id} id={'search-result-'+i} data-discovery-result={item.id} type="button" className="discovery-result" data-selected={active===i} onClick={item.action} onMouseEnter={()=>setSelected(i)} onFocus={()=>setSelected(i)}>
     <item.icon size={20} aria-hidden="true"/><span className="discovery-result-text"><strong><bdi>{item.title}</bdi></strong>{item.subtitle&&<small><bdi>{item.subtitle}</bdi></small>}</span><span className="discovery-kind">{l[item.kind]} {item.number!==undefined&&<bdi>#{item.number}</bdi>}</span><Arrow size={16} aria-hidden="true"/>
    </button>)}
    {displayed.length<scoped.length&&<button type="button" className="discovery-more" onClick={()=>{setLimit(x=>x+60);}}>{l.more}</button>}
   </div>
   <p className="discovery-hint">{l.hint}</p>
  </div>
 </div>;
}
