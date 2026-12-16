import { Shield } from 'lucide-react';
import type { AppLanguage, NavTab } from '../types';
const labels = {
  ug:['مىڭ ياردەمچىم','سانلىق مەلۇمات ۋە زاپاسلاش'],
  en:['My Assistant','Data and backup'],
  tr:['Asistanım','Veriler ve yedekleme'],
  ar:['مساعدي','البيانات والنسخ الاحتياطي'],
} as const;

export function Footer({lang,setActiveTab}:{lang:AppLanguage;setActiveTab:(tab:NavTab)=>void}) {
  const [brand,backup]=labels[lang];
  return <footer id="main-app-footer" className="core-footer">
    <span>{brand}</span><button type="button" className="studio-text-button" onClick={()=>setActiveTab('settings')}><Shield size={15} aria-hidden="true"/>{backup}</button>
  </footer>;
}
