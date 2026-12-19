import React from 'react';
import { Shield, Cpu, RefreshCw, LockKeyhole } from 'lucide-react';
import { AppLanguage, NavTab } from '../types';
import { TRANSLATIONS } from '../data/translations';
import { uiText } from '../data/interfaceCopy';

interface FooterProps {
  lang: AppLanguage;
  setActiveTab: (tab: NavTab) => void;
  onResetAllData: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  lang,
  setActiveTab,
  onResetAllData,
}) => {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const [confirmingReset, setConfirmingReset] = React.useState(false);

  const handleReset = () => {
    if (!confirmingReset) {
      setConfirmingReset(true);
      return;
    }
    setConfirmingReset(false);
    onResetAllData();
  };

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
            <p className="text-[11px] text-slate-400">
              { { ug: 'شەخسىي خىزمەت بوشلۇقى', en: 'Personal workspace', tr: 'Kişisel çalışma alanı', ar: 'مساحة عمل شخصية' }[lang] }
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

        {/* Right: Reset & Quick link */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <a href="/admin" className="inline-flex min-h-8 items-center gap-1.5 font-medium underline-offset-4 hover:underline focus-visible:underline">
            <LockKeyhole className="size-3.5 shrink-0" aria-hidden="true" />
            {uiText(lang, 'Administrator sign-in')}
          </a>
          {confirmingReset ? (
            <div className="flex items-center gap-2">
              <button
                onClick={handleReset}
                className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                {lang === 'ug' ? 'جەزملەشتۈرۈش' : 'Confirm Reset'}
              </button>
              <button
                onClick={() => setConfirmingReset(false)}
                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                {lang === 'ug' ? 'بىكار قىلىش' : 'Cancel'}
              </button>
            </div>
          ) : (
            <button
              onClick={handleReset}
              className="text-slate-400 hover:text-red-500 transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="Reset data"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{t.resetSampleData}</span>
            </button>
          )}
        </div>
      </div>
    </footer>
  );
};
