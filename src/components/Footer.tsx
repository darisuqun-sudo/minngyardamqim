import React from 'react';
import { Shield, Cpu, Settings } from 'lucide-react';
import { AppLanguage, NavTab } from '../types';
import { privacyCopy } from '../data/privacyCopy';
import { TRANSLATIONS } from '../data/translations';

interface FooterProps {
  lang: AppLanguage;
  setActiveTab: (tab: NavTab) => void;
}

export const Footer: React.FC<FooterProps> = ({
  lang,
  setActiveTab,
}) => {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  return (
    <footer
      id="main-app-footer"
      className="w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 py-8 px-4 sm:px-6 lg:px-8 transition-colors duration-200 mt-auto"
    >
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-slate-500 dark:text-slate-400">
        {/* Left: Brand info */}
        <div className="flex items-center gap-3">
          <div className="workspace-brand-mark">
            <img className="workspace-brand-image" src="/assets/assistant-brand-book-03.webp" alt="" width={40} height={28} />
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-white">
              { { ug: 'مىڭ ياردەمچىم', en: 'My Assistant', tr: 'Asistanım', ar: 'مساعدي' }[lang] }
            </p>
          </div>
        </div>

        {/* Center: System badges */}
        <div className="flex flex-wrap items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Shield className="w-3.5 h-3.5 text-emerald-500" />
            <span>{t.localDataPrivacy}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Cpu className="w-3.5 h-3.5 text-indigo-500" />
            <span>{t.serverAiProxy}</span>
          </span>
        </div>

        {/* Right: Reset local sample data */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <a id="footer-privacy-link" href="/privacy.html" className="underline underline-offset-2 hover:text-slate-800 dark:hover:text-slate-100">{privacyCopy[lang].title}</a>
          <button onClick={()=>setActiveTab('settings')} className="text-slate-500 hover:text-slate-800 flex items-center gap-1">
            <Settings className="w-3 h-3"/>{lang==='ug'?'زاپاسلاش ۋە تەڭشەك':'Backup & Settings'}
          </button>
        </div>
      </div>
    </footer>
  );
};
