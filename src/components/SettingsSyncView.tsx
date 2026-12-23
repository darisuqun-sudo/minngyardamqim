import { backupRestoreMessage, type BackupRestoreOutcome } from '../accountVault';
import { parseLocalBackup, maxLocalBackupBytes } from '../localWorkspaceBackup';
import React, { useRef, useState } from 'react';
import {
  Settings,
  Moon,
  Sun,
  ShieldCheck,
  Download,
  Upload,
  RotateCcw,
  Sparkles,
  Database,
  Cloud,
  CheckCircle2,
  Volume2,
  Globe,
  Sliders,
} from 'lucide-react';
import { AppLanguage, ThemeMode } from '../types';
import { TRANSLATIONS } from '../data/translations';

interface SettingsSyncViewProps {
  lang: AppLanguage;
  onSelectLang: (lang: AppLanguage) => void;
  themeMode: ThemeMode;
  onSelectTheme: (theme: ThemeMode) => void;
  onExportAllData: () => boolean;
  onImportAllData: (jsonData: unknown) => Promise<BackupRestoreOutcome>;
  onResetDefaults: () => Promise<BackupRestoreOutcome>;
}

export const SettingsSyncView: React.FC<SettingsSyncViewProps> = ({
  lang,
  onSelectLang,
  themeMode,
  onSelectTheme,
  onExportAllData,
  onImportAllData,
  onResetDefaults,
}) => {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importSuccess, setImportSuccess] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busy,setBusy] = useState(false);
  const uploadSequence=useRef(0);
  const [pendingBackup,setPendingBackup]=useState<{raw:string,count:number}|null>(null);

  const importFailure = {ug:'زاپاس ھۆججىتى ماس كەلمىدى ياكى ساقلاش مەغلۇپ بولدى.',en:'Backup could not be validated or saved.',tr:'Yedek doğrulanamadı veya kaydedilemedi.',ar:'تعذّر التحقق من النسخة الاحتياطية أو حفظها.'}[lang];
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file=e.target.files?.[0]; e.target.value='';
    if(!file || busy)return;
    const seq=++uploadSequence.current;
    setPendingBackup(null); setImportError(null); setImportSuccess(false);
    try {
      if(file.size>maxLocalBackupBytes)throw Error('Too large');
      const raw=await file.text();const entries=parseLocalBackup(raw);
      if(seq===uploadSequence.current)setPendingBackup({raw,count:entries.length});
    } catch {if(seq===uploadSequence.current)setImportError(importFailure);}
  };
  const confirmImport=async()=>{
    if(!pendingBackup || busy)return;
    setBusy(true);setImportError(null);
    try {
      const outcome = await onImportAllData(JSON.parse(pendingBackup.raw));
      setImportSuccess(outcome === 'saved-refresh-required');
      if(outcome !== 'saved-refresh-required')setImportError(backupRestoreMessage(outcome,lang));
      setPendingBackup(null);
    } catch {setImportError(backupRestoreMessage('rejected',lang));setPendingBackup(null);}
    finally {setBusy(false);}
  };

  const themes: { id: ThemeMode; label: string; desc: string; bg: string }[] = [
    {
      id: 'light',
      label: t.themeLight,
      desc: 'Clean, high-contrast daytime interface',
      bg: 'bg-white border-slate-200 text-slate-900',
    },
    {
      id: 'dark',
      label: t.themeDark,
      desc: 'Balanced slate dark mode for evening work',
      bg: 'bg-slate-900 border-slate-700 text-slate-100',
    },
    {
      id: 'midnight',
      label: t.themeMidnight,
      desc: 'Deep indigo & slate palette with high contrast',
      bg: 'bg-[#0b0f19] border-indigo-900 text-indigo-100',
    },
    {
      id: 'oled',
      label: t.themeOled,
      desc: 'Pitch black #000000 saving battery on OLED screens',
      bg: 'bg-black border-neutral-800 text-white',
    },
    {
      id: 'sepia',
      label: t.themeSepia,
      desc: 'Warm paper amber mode to prevent eye fatigue',
      bg: 'bg-[#f7f1e5] border-[#d8cbb8] text-[#382c20]',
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
              {t.dataSettingsTitle}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {t.dataSettingsDesc}
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold border border-emerald-200 dark:border-emerald-800">
          <ShieldCheck className="w-4 h-4" />
          <span>{t.activeAndSecure}</span>
        </div>
      </div>

      {/* Theme Modes Selector */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Moon className="w-4 h-4 text-indigo-500" />
            <span>{t.themeToggle} & Visual Atmospheres</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Select your preferred night mode or daytime contrast setting.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
          {themes.map((th) => {
            const isSelected = themeMode === th.id;
            return (
              <button
                key={th.id}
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
            Native multilingual UI with automatic RTL (Right-to-Left) typography alignment.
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

      {/* Data Backup, Export & Restore */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="space-y-1">
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-indigo-500" />
            <span>Full Data Sovereign Backup & Restore</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang==='ug'?'يەرلىك خاتىرىلەر بۇ تور كۆرگۈچتە ساقلىنىدۇ؛ ھېساباتقا ئاپتوماتىك ماس قەدەملەنمەيدۇ. بۇ JSON ھۆججىتىنى بىخەتەر ساقلاڭ.':'Workspace records are stored in this browser, not automatically synced to your account. Keep the local JSON file private.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            disabled={busy} onClick={()=>{setImportError(null);if(!onExportAllData())setImportError(importFailure);}}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-sm transition-all"
          >
            <Download className="w-4 h-4" />
            <span>{t.exportFullBackup}</span>
          </button>

          <button
            disabled={busy} onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-all border border-slate-200 dark:border-slate-700"
          >
            <Upload className="w-4 h-4" />
            <span>{t.importBackup}</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".json"
            className="hidden"
          />

          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                disabled={busy} onClick={async () => {
                  if(busy)return;setBusy(true);setConfirmReset(false);setImportError(null);setImportSuccess(false);
                  try {
                    const outcome = await onResetDefaults();
                    setImportSuccess(outcome === 'saved-refresh-required');
                    if(outcome !== 'saved-refresh-required')setImportError(backupRestoreMessage(outcome,lang));
                  } catch {setImportError(backupRestoreMessage('rejected',lang));} finally {setBusy(false);}
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 text-white hover:bg-red-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>{lang === 'ug' ? 'خاتىرىلەرنى تازىلاشنى تەستىقلاڭ' : 'Confirm clear workspace'}</span>
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>{lang === 'ug' ? 'بىكار قىلىش' : 'Cancel'}</span>
              </button>
            </div>
          ) : (
            <button
              disabled={busy} onClick={() => setConfirmReset(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{lang==='ug'?'يەرلىك خىزمەت خاتىرىلىرىنى تازىلاش':'Clear local workspace'}</span>
            </button>
          )}
        </div>

        {confirmReset && <p role="alert" className="text-sm text-red-700 bg-red-50 rounded-lg p-3">{lang==='ug'?'ئاۋۋال زاپاس نۇسخا ئېلىڭ. بۇ مەشغۇلات يەرلىك ۋەزىپە، خاتىرە، كالېندار، سۆھبەت، ئادەت، كارتا ۋە باشقا خىزمەت خاتىرىلىرىنى تازىلايدۇ؛ دەرس نومۇرى ۋە ھېسابات ئۆزگەرمەيدۇ.':'Download a backup first. Clearing replaces local tasks, notes, calendar, chats, habits, cards and other workspace records; course progress and account stay unchanged.'}</p>}
        {pendingBackup && <section role="alert" className="p-3 border border-amber-300 bg-amber-50 text-slate-900 rounded-xl space-y-2">
          <p>{lang==='ug'?pendingBackup.count+' بۆلەك تەكشۈرۈلدى. تەستىقلىسىڭىز شۇ بۆلەكلەر ئالماشتۇرۇلىدۇ.':pendingBackup.count+' sections validated. Confirm to replace only those sections.'}</p>
          <button onClick={confirmImport} disabled={busy} className="px-3 py-2 rounded-lg bg-indigo-700 text-white">{lang==='ug'?'ئەسلىگە كەلتۈرۈشنى تەستىقلاش':'Confirm restore'}</button>
          <button onClick={()=>{++uploadSequence.current;setPendingBackup(null);}} disabled={busy} className="mx-2 px-3 py-2 border rounded-lg">{lang==='ug'?'بىكار قىلىش':'Cancel'}</button>
        </section>}
        {importSuccess && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 font-semibold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4" />
            <span>{backupRestoreMessage('saved-refresh-required',lang)}</span>
          </div>
        )}

        {importError && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 font-semibold flex items-center gap-2 animate-in fade-in">
            <span>{importError}</span>
          </div>
        )}
      </div>
    </div>
  );
};
