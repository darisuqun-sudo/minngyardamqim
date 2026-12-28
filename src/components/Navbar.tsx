import React, { useState, useRef, useEffect } from 'react';
import { Check, ChevronDown, Moon, Monitor, Search, Settings, Sun } from 'lucide-react';
import { AppLanguage, NavTab, ThemeMode } from '../types';
import { TRANSLATIONS } from '../data/translations';

interface NavbarProps {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  setActiveTab: (tab: NavTab) => void;
  onOpenVoiceModal: () => void;
  onOpenCommandPalette?: () => void;
  inlineNavigation?: React.ReactNode;
}

export const Navbar: React.FC<NavbarProps> = ({
  lang,
  setLang,
  themeMode,
  setThemeMode,
  setActiveTab,
  onOpenVoiceModal,
  onOpenCommandPalette,
  inlineNavigation,
}) => {
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);

  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const mobileSettingsRef = useRef<HTMLDivElement>(null);
  const mobileSettingsButton = useRef<HTMLButtonElement>(null);

  const langRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef<HTMLDivElement>(null);
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const isRTL = lang === 'ug' || lang === 'ar';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (mobileSettingsRef.current && !mobileSettingsRef.current.contains(event.target as Node)) {
        setMobileSettingsOpen(false);
      }
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setLangDropdownOpen(false);
      }
      if (themeRef.current && !themeRef.current.contains(event.target as Node)) {
        setThemeDropdownOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (mobileSettingsOpen) {
        setMobileSettingsOpen(false);
        mobileSettingsButton.current?.focus();
      } else if (langDropdownOpen) {
        setLangDropdownOpen(false);
        document.getElementById('lang-selector-btn')?.focus();
      } else if (themeDropdownOpen) {
        setThemeDropdownOpen(false);
        document.getElementById('theme-toggle-btn')?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [langDropdownOpen, themeDropdownOpen, mobileSettingsOpen]);

  const languages: { code: AppLanguage; label: string; nativeName: string; flag: string }[] = [
    { code: 'ug', label: 'ئۇيغۇرچە', nativeName: 'Uyghur', flag: '🌙' },
    { code: 'tr', label: 'Türkçe', nativeName: 'Turkish', flag: '🇹🇷' },
    { code: 'ar', label: 'العربية', nativeName: 'Arabic', flag: '🇸🇦' },
    { code: 'en', label: 'English', nativeName: 'English', flag: '🌐' },
  ];

  const themeOptions: { id: ThemeMode; label: string; icon: any }[] = [
    { id: 'system', label: t.themeSystem, icon: Monitor },
    { id: 'light', label: t.themeLight, icon: Sun },
    { id: 'dark', label: t.themeDark, icon: Moon },
    { id: 'midnight', label: t.themeMidnight, icon: Moon },
    { id: 'oled', label: t.themeOled, icon: Moon },
    { id: 'sepia', label: t.themeSepia, icon: Sun },
  ];

  const brand = t.appName;
  const settingsLabel = { ug: 'تەڭشەك', en: 'Settings', tr: 'Ayarlar', ar: 'الإعدادات' }[lang];
  const searchLabel = { ug: 'ئىزدەش', en: 'Search', tr: 'Ara', ar: 'بحث' }[lang];
  const currentLangObj = languages.find((l) => l.code === lang) || languages[0];

  return (
    <header
      id="main-app-header"
      className="sticky top-0 z-50 w-full bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors duration-200"
    >
      <div className="w-full px-3 sm:px-6 lg:px-8">
        <div className={`workspace-header-row flex h-16 min-w-0 items-center justify-between gap-2 ${inlineNavigation ? "chat-inline-header" : ""}`}>
          {/* Brand Logo & Title */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('dashboard');
            }}
            dir={isRTL ? 'rtl' : 'ltr'}
            className="workspace-header-brand group flex min-w-0 items-center gap-2.5 text-start"
          >
            <div className="workspace-brand-mark">
              <img className="workspace-brand-image" src="/assets/assistant-brand-book-03.webp" alt="" width={40} height={28} />
            </div>
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="workspace-brand-title">{brand}</span>
              </div>
            </div>
          </button>

          {inlineNavigation && <div className="chat-inline-navigation">{inlineNavigation}</div>}

          {/* Action Buttons: Search/Command Palette + Voice AI + Language + Theme + Mobile Menu */}
          <div className="workspace-header-actions flex shrink-0 items-center gap-1 sm:gap-2">
            {/* Command Palette Trigger Button */}
            {onOpenCommandPalette && (
              <button
                id="command-palette-trigger-btn"
                onClick={onOpenCommandPalette}
                aria-label={searchLabel}
                dir={isRTL ? 'rtl' : 'ltr'}
                title="Ctrl+K"
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shadow-xs cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span className="workspace-header-search-label hidden md:inline text-[11px]">
                  {searchLabel}
                </span>
                <kbd className="hidden lg:inline-block text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 text-slate-500 border border-slate-300 dark:border-slate-700">
                  Ctrl K
                </kbd>
              </button>
            )}

            {/* Language Dropdown */}
            <div className="workspace-desktop-preference relative" ref={langRef}>
              <button
                id="lang-selector-btn"
                onClick={() => { setThemeDropdownOpen(false); setLangDropdownOpen(!langDropdownOpen); }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors shadow-xs"
                aria-label={t.switchLang}
                aria-expanded={langDropdownOpen}
                title={t.switchLang}
              >
                <span>{currentLangObj.flag}</span>
                <span className="hidden sm:inline">{currentLangObj.label}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {langDropdownOpen && (
                <div
                  className={`absolute mt-2 w-44 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-50 animate-in fade-in-50 zoom-in-95 ${
                    isRTL ? 'left-0' : 'right-0'
                  }`}
                >
                  {languages.map((l) => (
                    <button
                      key={l.code}
                      onClick={() => {
                        setLang(l.code);
                        setLangDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-start transition-colors ${
                        lang === l.code
                          ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 font-bold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50 font-medium'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>{l.flag}</span>
                        <div>
                          <p>{l.label}</p>
                          <p className="text-[10px] text-slate-400">{l.nativeName}</p>
                        </div>
                      </div>
                      {lang === l.code && <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Theme Mode Selector Dropdown */}
            <div className="workspace-desktop-preference relative" ref={themeRef}>
              <button
                id="theme-toggle-btn"
                onClick={() => { setLangDropdownOpen(false); setThemeDropdownOpen(!themeDropdownOpen); }}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors shadow-xs"
                aria-label={t.themeToggle}
                aria-expanded={themeDropdownOpen}
                title={t.themeToggle}
              >
                {themeMode === 'system' ? <Monitor className="w-4 h-4" /> : themeMode === 'light' || themeMode === 'sepia' ? (
                  <Sun className="w-4 h-4 text-amber-500" />
                ) : (
                  <Moon className="w-4 h-4 text-indigo-400" />
                )}
              </button>

              {themeDropdownOpen && (
                <div
                  className={`workspace-theme-menu absolute mt-2 w-52 rounded-2xl border shadow-xl p-1.5 z-50 ${isRTL ? 'left-0' : 'right-0'}`}
                >
                  {themeOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-theme-choice={opt.id}
                      aria-pressed={themeMode === opt.id}
                      onClick={() => {
                        setThemeMode(opt.id);
                        setThemeDropdownOpen(false);
                        document.getElementById('theme-toggle-btn')?.focus();
                      }}
                      className="workspace-theme-option rounded-xl text-xs"
                    >
                      <span className="workspace-theme-swatch" data-theme-swatch={opt.id} aria-hidden="true"/>
                      <span>{opt.label}</span>
                      {themeMode === opt.id && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              )}
            </div>


            <div className="workspace-mobile-settings" ref={mobileSettingsRef} dir={isRTL ? 'rtl' : 'ltr'}>
              <button type="button" ref={mobileSettingsButton} className="workspace-header-action"
                aria-label={settingsLabel} aria-expanded={mobileSettingsOpen} aria-controls="workspace-mobile-preferences"
                onClick={() => setMobileSettingsOpen(open => !open)}>
                <Settings size={19} aria-hidden="true" />
              </button>
              <div id="workspace-mobile-preferences" className="workspace-mobile-preferences" hidden={!mobileSettingsOpen}>
                {onOpenCommandPalette&&<button type="button" className="workspace-mobile-search" onClick={()=>{setMobileSettingsOpen(false);onOpenCommandPalette();}}><Search size={18} aria-hidden="true"/>{searchLabel}</button>}
                <label>
                  <span>{t.switchLang}</span>
                  <select value={lang} onChange={event => setLang(event.target.value as AppLanguage)}>
                    {languages.map(language => <option key={language.code} value={language.code}>{language.label}</option>)}
                  </select>
                </label>
                <label>
                  <span>{t.themeToggle}</span>
                  <select value={themeMode} onChange={event => setThemeMode(event.target.value as ThemeMode)}>
                    {themeOptions.map(theme => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
                  </select>
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>

    </header>
  );
};
