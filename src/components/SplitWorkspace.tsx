import { useState, type ReactNode } from 'react';
import { Bot, House, Layers, Search } from 'lucide-react';
import { privacyCopy } from '../data/privacyCopy';
import type { AppLanguage, NavTab } from '../types';
import { workspaceHash } from '../workspaceRoutes';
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
  const c=splitCopy[lang];
  const [query,setQuery]=useState('');
  const filter=query.trim().toLowerCase();
  const groups=getNavigationGroups(lang,modules).map(group=>group.filter(item=>item.id!=='dashboard'&&item.id!=='assistant'&&item.label.toLowerCase().includes(filter)));
  return <div className="split-page">
    <header className="split-page-heading"><div><h1>{c.tools}</h1><p>{c.toolsDesc}</p></div>
      <label className="split-search">
        <input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label={c.search}/>
        {!query && <span className="split-search-hint" aria-hidden="true"><Search size={18}/><span>{c.search}</span></span>}
      </label>
    </header>
    <p className="text-xs text-[var(--workspace-muted)] leading-relaxed" id="tools-privacy-notice">{privacyCopy[lang].tools} <a className="underline underline-offset-2" href="/privacy.html" target="_blank" rel="noopener noreferrer">{privacyCopy[lang].title}</a></p>
    {groups.every(items=>!items.length) && <p className="split-empty" role="status">{c.none}</p>}
    {groups.map((items,i)=>items.length>0 && <section key={i} className="split-directory-group" aria-labelledby={`split-category-${i}`}>
      <h2 id={`split-category-${i}`}>{navigationLabels[lang].groups[i]}</h2>
      <div className="split-directory">{items.map(({id,label,icon:Icon})=><a href={workspaceHash(id)} key={id}
        onClick={e=>{if(e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();navigate(id);}}}><span><Icon size={20} aria-hidden="true"/></span>{label}</a>)}</div>
    </section>)}
  </div>;
}
