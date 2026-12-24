import { useState, useRef, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Bot, House, Layers, Search, X } from 'lucide-react';
import { directoryCopy, toolDescriptions } from '../data/toolDirectoryCopy';
import { toolMatches, toolOrdinal, type ToolId } from '../data/discoverySearch';
import { privacyCopy } from '../data/privacyCopy';
import type { AppLanguage, NavTab } from '../types';
import { toolPages, workspaceHash } from '../workspaceRoutes';
import { getNavigationGroups, navigationLabels } from './SiteNavigation';
import type { PublicSiteConfig } from '../siteConfig';

export const workspacePages = [
  { id: 'dashboard', icon: House, labels: { ug:'باش بەت', en:'Home', tr:'Ana sayfa', ar:'الرئيسية' } },
  { id: 'assistant', icon: Bot, labels: { ug:'سۆھبەت', en:'Chat', tr:'Sohbet', ar:'المحادثة' } },
  { id: 'tools', icon: Layers, labels: { ug:'قوراللار', en:'Tools', tr:'Araçlar', ar:'الأدوات' } },
] as const;

export const splitCopy = {
  ug:{ nav:'ئاساسىي يولباشلاش', tools:'قوراللار', toolsDesc:'كېرەكلىك قورالنى تېپىڭ ۋە بىۋاسىتە ئېچىڭ.', search:'قورال ئىزدەش', none:'ماس قورال تېپىلمىدى.', back:'قوراللارغا قايتىش' },
  en:{ nav:'Main navigation', tools:'Tools', toolsDesc:'Find a tool and open it right here.', search:'Search tools', none:'No matching tools.', back:'Back to tools' },
  tr:{ nav:'Ana gezinme', tools:'Araçlar', toolsDesc:'İhtiyacınız olan aracı bulun ve açın.', search:'Araç ara', none:'Eşleşen araç yok.', back:'Araçlara dön' },
  ar:{ nav:'التنقل الرئيسي', tools:'الأدوات', toolsDesc:'اعثر على أداتك وافتحها من هنا.', search:'البحث في الأدوات', none:'لم يتم العثور على أدوات.', back:'العودة إلى الأدوات' },
} as const;

export function ThreePageNavigation({lang, active, navigate, account}: {lang: AppLanguage;active: NavTab;navigate:(tab: NavTab)=>void;account?:ReactNode}) {
  const current = active === 'resourceArchive' ? 'dashboard' : active === 'dashboard' || active === 'assistant' ? active : 'tools';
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

export function ToolDirectory({lang,modules,navigate}:{lang:AppLanguage;modules?:PublicSiteConfig['modules']; navigate:(tab:NavTab)=>void}) {
  const c=splitCopy[lang], copy=directoryCopy[lang];
  const [query,setQuery]=useState('');
  const [selected,setSelected]=useState<number | null>(null);
  const searchRef=useRef<HTMLInputElement>(null);
  const validTools=new Set<NavTab>(toolPages);
  const groups=getNavigationGroups(lang,modules).map(group=>group.filter(item=>validTools.has(item.id)).map(item=>({
    ...item, description:toolDescriptions[item.id as typeof toolPages[number]][lang],
  })));
  const matching=groups.map((group,i)=>group.filter(item=>toolMatches(item.id as ToolId,query,item.label,item.description,navigationLabels[lang].groups[i])));
  const visible=matching.map((group,i)=>selected===null||selected===i?group:[]);
  const total=groups.reduce((sum,group)=>sum+group.length,0);
  const count=visible.reduce((sum,group)=>sum+group.length,0);
  const allCount=matching.reduce((sum,group)=>sum+group.length,0);
  const Arrow=lang==='ug'||lang==='ar'?ArrowLeft:ArrowRight;
  return <div className="split-page tool-catalog">
    <header className="split-page-heading tool-catalog-heading">
      <div><div className="tool-catalog-eyebrow"><Layers size={18} aria-hidden="true"/><bdi>{total}</bdi> {copy.count}</div>
        <h1>{c.tools}</h1><p>{c.toolsDesc}</p></div>
      <div className="tool-catalog-search" role="search">
        <Search size={20} aria-hidden="true"/>
        <input ref={searchRef} type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label={c.search} placeholder={c.search}/>
        {query && <button type="button" aria-label={copy.clear} onClick={()=>{setQuery('');searchRef.current?.focus();}}><X size={18} aria-hidden="true"/></button>}
      </div>
    </header>
    <p className="tool-catalog-privacy text-xs leading-relaxed" id="tools-privacy-notice">{privacyCopy[lang].tools} <a className="underline underline-offset-2" href="/privacy.html" target="_blank" rel="noopener noreferrer">{privacyCopy[lang].title}</a></p>
    <div className="tool-catalog-layout">
      <aside className="tool-catalog-categories" aria-label={copy.browse}>
        <h2>{copy.browse}</h2>
        <div className="tool-catalog-filters" role="group" aria-label={copy.browse}>
          <button type="button" aria-pressed={selected===null} onClick={()=>setSelected(null)}><span>{copy.all}</span><bdi>{allCount}</bdi></button>
          {groups.map((group,i)=>group.length>0&&<button key={i} type="button" data-tool-category={i} aria-pressed={selected===i} onClick={()=>setSelected(i)}>
            <span>{navigationLabels[lang].groups[i]}</span><bdi>{matching[i].length}</bdi>
          </button>)}
        </div>
      </aside>
      <div className="tool-catalog-results">
        <p className="tool-catalog-count" role="status" aria-live="polite"><bdi>{count}</bdi> {copy.count}</p>
        {count===0 && <div className="tool-catalog-empty"><Search size={26} aria-hidden="true"/><p>{c.none}</p><button type="button" onClick={()=>{setQuery('');setSelected(null);searchRef.current?.focus();}}>{copy.reset}</button></div>}
        {visible.map((items,i)=>items.length>0 && <section key={i} className="split-directory-group" aria-labelledby={`split-category-${i}`}>
          <h2 id={`split-category-${i}`}>{navigationLabels[lang].groups[i]}</h2>
          <div className="tool-catalog-grid">{items.map(({id,label,description,icon:Icon})=><a href={workspaceHash(id)} key={id} data-tool-card={id} data-tone={toolPages.indexOf(id as typeof toolPages[number])%6}
            className="tool-catalog-card" onClick={e=>{if(e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();navigate(id);}}}>
              <span className="tool-catalog-icon"><Icon size={25} aria-hidden="true"/></span>
              <h3><bdi className="tool-number">#{toolOrdinal(id as ToolId)}</bdi> {label}</h3><p>{description}</p>
              <span className="tool-catalog-action">{copy.open}<span><Arrow size={18} aria-hidden="true"/></span></span>
            </a>)}</div>
        </section>)}
      </div>
    </div>
  </div>;
}
