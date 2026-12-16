import React, { useState, useRef, useEffect } from 'react';
import { Check, ChevronDown, Menu, Moon, Search, Sparkles, Sun, X } from 'lucide-react';
import { AppLanguage, NavTab, ThemeMode } from '../types';
import { TRANSLATIONS } from '../data/translations';

interface NavbarProps {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  mobileMenuOpen: boolean;
  toggleMobileMenu: () => void;
  setActiveTab: (tab: NavTab) => void;
  onOpenVoiceModal: () => void;
  onOpenCommandPalette?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  lang,
  setLang,
  themeMode,
  setThemeMode,
  mobileMenuOpen,
  toggleMobileMenu,
  setActiveTab,
  onOpenVoiceModal,
  onOpenCommandPalette,
}) => {
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);

  const langRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef<HTMLDivElement>(null);
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const isRTL = lang === 'ug' || lang === 'ar';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setLangDropdownOpen(false);
      }
      if (themeRef.current && !themeRef.current.contains(event.target as Node)) {
        setThemeDropdownOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (langDropdownOpen) {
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
  }, [langDropdownOpen, themeDropdownOpen]);

  const languages: { code: AppLanguage; label: string; nativeName: string; flag: string }[] = [
    { code: 'ug', label: 'ئۇيغۇرچە', nativeName: 'Uyghur', flag: '🌙' },
    { code: 'tr', label: 'Türkçe', nativeName: 'Turkish', flag: '🇹🇷' },
    { code: 'ar', label: 'العربية', nativeName: 'Arabic', flag: '🇸🇦' },
    { code: 'en', label: 'English', nativeName: 'English', flag: '🌐' },
  ];

  const themeOptions: { id: ThemeMode; label: string; icon: any }[] = [
    { id: 'light', label: t.themeLight, icon: Sun },
    { id: 'dark', label: t.themeDark, icon: Moon },
    { id: 'midnight', label: t.themeMidnight, icon: Moon },
    { id: 'oled', label: t.themeOled, icon: Moon },
    { id: 'sepia', label: t.themeSepia, icon: Sun },
  ];

  const brand = { ug: 'مىڭ ياردەمچىم', en: 'My Assistant', tr: 'Asistanım', ar: 'مساعدي' }[lang];
  const subtitle = { ug: 'خىزمەت بوشلۇقى', en: 'Workspace', tr: 'Çalışma alanı', ar: 'مساحة العمل' }[lang];
  const currentLangObj = languages.find((l) => l.code === lang) || languages[0];

  return (
    <header
      id="main-app-header"
      className="sticky top-0 z-50 w-full bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors duration-200"
    >
      <div className="w-full px-3 sm:px-6 lg:px-8">
        <div className="flex h-16 min-w-0 items-center justify-between gap-2">
          {/* Brand Logo & Title */}
          <button
            type="button"
            onClick={() => {
              if (mobileMenuOpen) toggleMobileMenu();
              setActiveTab('dashboard');
            }}
            className="group flex min-w-0 items-center gap-2.5 text-start"
          >
            <div className="workspace-brand-mark">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="workspace-brand-title">{brand}</span>
              </div>
              <p className="workspace-brand-caption hidden truncate sm:block">
                {subtitle}
              </p>
            </div>
          </button>

          {/* Action Buttons: Search/Command Palette + Voice AI + Language + Theme + Mobile Menu */}
          <div className="workspace-header-actions flex shrink-0 items-center gap-1 sm:gap-2">
            {/* Command Palette Trigger Button */}
            {onOpenCommandPalette && (
              <button
                id="command-palette-trigger-btn"
                onClick={onOpenCommandPalette}
                aria-label={{ ug: "ئىزدەش", en: "Search", tr: "Ara", ar: "بحث" }[lang]}
                title="Ctrl+K"
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shadow-xs cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span className="hidden md:inline text-[11px]">
                  {{ ug: 'ئىزدەش', en: 'Search', tr: 'Ara', ar: 'بحث' }[lang]}
                </span>
                <kbd className="hidden lg:inline-block text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 text-slate-500 border border-slate-300 dark:border-slate-700">
                  Ctrl K
                </kbd>
              </button>
            )}

            {/* Language Dropdown */}
            <div className="relative" ref={langRef}>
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
                      className={`w-full flex items-center justify-between px-3.5 py-2 text-xs text-left transition-colors ${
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
            <div className="relative" ref={themeRef}>
              <button
                id="theme-toggle-btn"
                onClick={() => { setLangDropdownOpen(false); setThemeDropdownOpen(!themeDropdownOpen); }}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors shadow-xs"
                aria-label={t.themeToggle}
                aria-expanded={themeDropdownOpen}
                title={t.themeToggle}
              >
                {themeMode === 'light' || themeMode === 'sepia' ? (
                  <Sun className="w-4 h-4 text-amber-500" />
                ) : (
                  <Moon className="w-4 h-4 text-indigo-400" />
                )}
              </button>

              {themeDropdownOpen && (
                <div
                  className={`absolute mt-2 w-48 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-50 animate-in fade-in-50 zoom-in-95 ${
                    isRTL ? 'left-0' : 'right-0'
                  }`}
                >
                  {themeOptions.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => {
                        setThemeMode(opt.id);
                        setThemeDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs transition-colors ${
                        themeMode === opt.id
                          ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 font-bold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {themeMode === opt.id && <Check className="w-3.5 h-3.5 text-indigo-500" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Mobile / Tablet Menu Toggle */}
            <button
              id="mobile-menu-toggle-btn"
              aria-label={{ ug: "تىزىملىك", en: "Menu", tr: "Menü", ar: "القائمة" }[lang] ?? "Menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="site-sidebar"
              onClick={toggleMobileMenu}
              className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

    </header>
  );
};
