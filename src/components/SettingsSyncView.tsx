import React from 'react';
import { Settings, Moon, CheckCircle2, Globe } from 'lucide-react';
import { AppLanguage, ThemeMode } from '../types';
import { TRANSLATIONS } from '../data/translations';

interface SettingsSyncViewProps {
  lang: AppLanguage;
  onSelectLang: (lang: AppLanguage) => void;
  themeMode: ThemeMode;
  onSelectTheme: (theme: ThemeMode) => void;
}

export const SettingsSyncView: React.FC<SettingsSyncViewProps> = ({
  lang,
  onSelectLang,
  themeMode,
  onSelectTheme,
}) => {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const themes: { id: ThemeMode; label: string; desc: string; bg: string }[] = [
    {
      id: 'system',
      label: t.themeSystem,
      desc: {ug:'ئۈسكۈنىنىڭ كۈندۈز ۋە كېچە ھالىتىگە ئاپتوماتىك ماسلىشىدۇ',en:'Automatically follows the device light or dark setting',tr:'Cihazın açık veya koyu ayarını otomatik izler',ar:'يتبع إعداد المظهر الفاتح أو الداكن للجهاز تلقائيًا'}[lang],
      bg: 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-slate-100',
    },
    {
      id: 'light',
      label: t.themeLight,
      desc: {ug:'يورۇق، ئېنىق كۆرۈنۈش',en:'Light, clear interface',tr:'Açık ve net arayüz',ar:'واجهة فاتحة وواضحة'}[lang],
      bg: 'bg-white border-slate-200 text-slate-900',
    },
    {
      id: 'dark',
      label: t.themeDark,
      desc: {ug:'يۇمشاق قاراڭغۇ كۆرۈنۈش',en:'Balanced dark appearance',tr:'Dengeli koyu görünüm',ar:'مظهر داكن متوازن'}[lang],
      bg: 'bg-[#1c2a26] border-[#40574d] text-[#e7f0eb]',
    },
    {
      id: 'midnight',
      label: t.themeMidnight,
      desc: {ug:'قېنىق كۆك رەڭلىك كۆرۈنۈش',en:'Deep navy with blue accents',tr:'Koyu lacivert palet',ar:'لوحة ألوان نيليّة داكنة'}[lang],
      bg: 'bg-[#101623] border-[#3e4e66] text-[#e9effa]',
    },
    {
      id: 'oled',
      label: t.themeOled,
      desc: {ug:'ساپ قارا ئارقا كۆرۈنۈش',en:'Pure black background',tr:'Saf siyah arka plan',ar:'خلفية سوداء خالصة'}[lang],
      bg: 'bg-black border-neutral-800 text-white',
    },
    {
      id: 'sepia',
      label: t.themeSepia,
      desc: {ug:'ئىللىق قەغەز رەڭلىك كۆرۈنۈش',en:'Warm paper-toned palette',tr:'Sıcak kâğıt tonları',ar:'ألوان ورقية دافئة'}[lang],
      bg: 'bg-[#fff8e9] border-[#d1c0a1] text-[#403322]',
    },
  ];

  return (
    <div id="settings-sync-container" className="space-y-8 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {{ug:'كۆرۈنۈش ۋە تىل تەڭشىكى',en:'Appearance & language',tr:'Görünüm ve dil',ar:'المظهر واللغة'}[lang]}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {{ug:'ئۆزىڭىزگە ماس رەڭ ۋە تىلنى تاللاڭ.',en:'Choose your preferred theme and language.',tr:'Tercih ettiğiniz temayı ve dili seçin.',ar:'اختر المظهر واللغة المفضلين لديك.'}[lang]}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{{ug:'بۇ ئىككى تەڭشەك بۇ تور كۆرگۈچكە تەۋە؛ شەخسىي خاتىرىلەرگە تەسىر كۆرسەتمەيدۇ.',en:'These two preferences belong to this browser; they do not change private workspace records.',tr:'Bu iki tercih bu tarayıcıya aittir; kişisel kayıtları değiştirmez.',ar:'يخص هذان التفضيلان هذا المتصفح ولا يغيران سجلات مساحة العمل الخاصة.'}[lang]}</p>
        </div>

      </div>

      {/* Theme Modes Selector */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Moon className="w-4 h-4 text-indigo-500" />
            <span>{t.themeToggle}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {{ug:'ئۆزىڭىزگە راھەت بولغان رەڭ ھالىتىنى تاللاڭ.',en:'Choose a color theme you are comfortable with.',tr:'Rahat ettiğiniz renk temasını seçin.',ar:'اختر سمة ألوان مريحة لك.'}[lang]}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
          {themes.map((th) => {
            const isSelected = themeMode === th.id;
            return (
              <button
                key={th.id}
                data-theme-choice={th.id}
                aria-pressed={isSelected}
                onClick={() => onSelectTheme(th.id)}
                className={`p-4 rounded-2xl border text-start transition-all ${th.bg} ${
                  isSelected
                    ? 'ring-2 ring-indigo-500 scale-[1.02] shadow-md'
                    : 'opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs">{th.label}</span>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-indigo-400" />}
                </div>
                <p className="text-[11px] opacity-75 mt-1 leading-snug">{th.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Language Selection */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-indigo-500" />
            <span>{t.switchLang}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {{ug:'تىلغا ماس يېزىق يۆنىلىشى ئاپتوماتىك ئۆزگىرىدۇ.',en:'Text direction changes automatically with the selected language.',tr:'Yazı yönü seçilen dile göre otomatik değişir.',ar:'يتغير اتجاه الكتابة تلقائيًا حسب اللغة المختارة.'}[lang]}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          {[
            { id: 'ug' as AppLanguage, name: 'ئۇيغۇرچە (Uyghur)', dir: 'RTL' },
            { id: 'tr' as AppLanguage, name: 'Türkçe (Turkish)', dir: 'LTR' },
            { id: 'ar' as AppLanguage, name: 'العربية (Arabic)', dir: 'RTL' },
            { id: 'en' as AppLanguage, name: 'English', dir: 'LTR' },
          ].map((l) => (
            <button
              key={l.id}
              aria-pressed={lang === l.id}
              onClick={() => onSelectLang(l.id)}
              className={`p-3.5 rounded-2xl border text-center transition-all ${
                lang === l.id
                  ? 'bg-indigo-600 border-indigo-600 text-white font-bold shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
              }`}
            >
              <span className="text-xs block">{l.name}</span>
              <span className="text-[9px] opacity-70 uppercase font-mono">{l.dir}</span>
            </button>
          ))}
        </div>
      </div>

    </div>
  );
};
