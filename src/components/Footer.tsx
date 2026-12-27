import React from 'react';
import {toolPages} from '../workspaceRoutes';
import type { NavTab, AppLanguage } from '../types';
import { TRANSLATIONS } from '../data/translations';
import { privacyCopy } from '../data/privacyCopy';

export const Footer: React.FC<{lang: AppLanguage;tab?:NavTab}> = ({ lang,tab }) => (
  <footer id="main-app-footer" className="w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 py-4 px-4 mt-auto">
    <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
      <span className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
        <img className="rounded-lg" src="/assets/assistant-brand-book-03.webp" alt="" width={32} height={26} />
        {TRANSLATIONS[lang].appName}
      </span>
      {location.hostname!=='appassets.androidplatform.net'&&location.protocol!=='file:'&&
       <a id="footer-feedback-link" referrerPolicy="no-referrer" target="_blank" rel="noopener noreferrer"
          href={'/feedback.html#'+lang+':'+(toolPages.includes(tab as typeof toolPages[number])?'tool-'+tab:tab==='dashboard'?'home':tab==='resourceArchive'?'resources':tab==='tools'?'tools':'general')}
          className="underline underline-offset-2 hover:text-slate-800 dark:hover:text-slate-100">{({ug:'شەخسىي پىكىر-تەكلىپ',en:'Private feedback',tr:'Özel geri bildirim',ar:'ملاحظات خاصة'})[lang]}</a>}
      <a id="footer-privacy-link" href="/privacy.html" className="underline underline-offset-2 hover:text-slate-800 dark:hover:text-slate-100">{privacyCopy[lang].title}</a>
    </div>
  </footer>
);
