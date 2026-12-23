import React from 'react';
import type { AppLanguage } from '../types';
import { privacyCopy } from '../data/privacyCopy';

export const Footer: React.FC<{lang: AppLanguage}> = ({ lang }) => (
  <footer id="main-app-footer" className="w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 py-4 px-4 mt-auto">
    <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
      <span className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
        <img className="rounded-lg" src="/assets/assistant-brand-book-03.webp" alt="" width={32} height={26} />
        {{ ug: 'مىنىڭ ياردەمچىم', en: 'My Assistant', tr: 'Asistanım', ar: 'مساعدي' }[lang]}
      </span>
      <a id="footer-privacy-link" href="/privacy.html" className="underline underline-offset-2 hover:text-slate-800 dark:hover:text-slate-100">{privacyCopy[lang].title}</a>
    </div>
  </footer>
);
