import { accountStorage, vault, backupRestoreMessage, restoreWorkspaceBackup, type BackupRestoreOutcome } from '../accountVault';
import React, { useState, useRef, useEffect } from 'react';
import {
  Cloud,
  Download,
  Upload,
  RefreshCw,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  History,
  FileJson,
  ShieldCheck,
  Server,
  FolderGit2,
  Trash2,
  Check,
  Copy,
  ExternalLink,
  Laptop,
} from 'lucide-react';
import { AppLanguage, CloudSyncSnapshot } from '../types';
import { collectLocalBackup, parseLocalBackup, maxLocalBackupBytes, type BackupEntries } from '../localWorkspaceBackup';

// Invalid history must not crash the screen or be silently replaced by a new snapshot.
function readSnapshotHistory(): { items: CloudSyncSnapshot[]; valid: boolean } {
  try {
    const raw = accountStorage.getItem('app_sync_snapshots');
    if (raw === null) return { items: [], valid: true };
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data) || !data.every(s => s && typeof s.id === 'string' && typeof s.timestamp === 'string' && Number.isFinite(s.dataSizeKb) && typeof s.rawJsonString === 'string' && s.itemCounts && ['tasks','sessions','events','notes','docs','habits'].every(k => Number.isFinite(s.itemCounts[k])))) return { items: [], valid: false };
    if (new Set(data.map(s=>s.id)).size !== data.length) return { items: [], valid: false };
    return { items: data, valid: true };
  } catch { return { items: [], valid: false }; }
}

const sectionLabels: Record<string,[string,string]> = {
  app_tasks:['ۋەزىپىلەر','Tasks'], app_notes:['خاتىرىلەر','Notes'], app_chat_sessions:['سۆھبەتلەر','Chat sessions'],
  app_calendar_events:['كالېندار خاتىرىلىرى','Calendar events'], app_knowledge_docs:['بىلىم ھۆججەتلىرى','Knowledge documents'],
  app_project_blueprints:['تۈر لايىھەلىرى','Project blueprints'], app_habits:['ئادەتلەر','Habits'],
  app_transactions:['مالىيە خاتىرىلىرى','Transactions'], app_budget_goals:['مالىيە نىشانلىرى','Budget goals'],
  app_flashcard_decks:['بىلىم كارتىلىرى','Flashcards'], app_mind_maps:['تەپەككۇر خەرىتىلىرى','Mind maps'],
  app_prompt_templates:['تەلەپ قېلىپلىرى','Prompt templates'], app_standup_history:['كۈندىلىك دوكلاتلار','Daily reports'],
  app_voice_memos:['ئاۋازلىق خاتىرىلەر','Voice memos'], app_okr_goals:['OKR نىشانلىرى','OKR goals'],
  app_web_articles:['تور ماقالىلىرى','Web articles'], app_roadmap_phases:['يول خەرىتىسى','Roadmap'],
  app_mindfulness_journal:['كەيپىيات خاتىرىلىرى','Mood journal'], app_morning_briefing:['ئەتىگەنلىك دوكلات','Morning briefing'],
  app_lang:['تىل تەڭشىكى','Language preference (this device)'], app_theme_mode:['كۆرۈنۈش تەڭشىكى','Theme preference (this device)'],
  gemini_selected_model:['مودېل تەڭشىكى','Model preference'], app_active_session_id:['ئاكتىپ سۆھبەت','Active chat'],
};
function sectionName(key:string,lang:AppLanguage) { return sectionLabels[key]?.[lang==='ug'?0:1] ?? key; }

interface CloudSyncViewProps {
  lang: AppLanguage;
  onOpenGoogleDriveModal?: () => void;
  onResetDefaults: () => Promise<BackupRestoreOutcome>;
}

export const CloudSyncView: React.FC<CloudSyncViewProps> = ({
  lang,
  onResetDefaults,
}) => {
  const isRTL = lang === 'ug' || lang === 'ar';

  const [history] = useState(readSnapshotHistory);
  const [snapshots, setSnapshots] = useState(history.items);
  const [isExporting, setIsExporting] = useState(false);
  const operation = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [historyLocked, setHistoryLocked] = useState(false);
  const [readingFile, setReadingFile] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<BackupEntries | null>(null);
  const uploadSequence = useRef(0);
  useEffect(()=>()=>{++uploadSequence.current;},[]);
  const [confirmReset, setConfirmReset] = useState(false);

  // WebDAV state
  const [webdavUrl, setWebdavUrl] = useState<string>(() => accountStorage.getItem('app_webdav_url') || '');
  const [webdavUser, setWebdavUser] = useState<string>(() => accountStorage.getItem('app_webdav_user') || '');
  const [webdavStatus, setWebdavStatus] = useState(false);

  const busy = isExporting || restoring || isSaving;
  // One synchronous lock spans click handlers and awaited saves. React state
  // alone cannot prevent rapid clicks from applying two stale history edits.
  const begin = () => { if (operation.current) return false; operation.current = true; return true; };
  const end = () => { operation.current = false; };
  const handleCreateSnapshot = async () => {
    if (!begin()) return;
    setIsExporting(true); setImportStatus(null);
    let fullState: ReturnType<typeof collectLocalBackup>;
    try { fullState = collectLocalBackup(accountStorage); } catch {
      setImportStatus(lang === 'ug' ? 'زاپاسلاش مۇۋەپپەقىيەتلىك بولمىدى؛ سانلىق مەلۇمات ئۆزگەرمىدى.' : 'Backup could not be created. Existing data is unchanged.');
      setIsExporting(false); end(); return;
    }
    // Keep the exact compact JSON validated by collectLocalBackup; pretty-printing
    // can expand a valid near-limit archive beyond its own import size limit.
    const jsonStr = JSON.stringify(fullState);
    const sizeKb = Math.round(new Blob([jsonStr]).size / 1024);

    const tasksCount = Array.isArray(fullState.data.app_tasks) ? fullState.data.app_tasks.length : 0;
    const sessionsCount = Array.isArray(fullState.data.app_chat_sessions) ? fullState.data.app_chat_sessions.length : 0;
    const eventsCount = Array.isArray(fullState.data.app_calendar_events) ? fullState.data.app_calendar_events.length : 0;
    const notesCount = Array.isArray(fullState.data.app_notes) ? fullState.data.app_notes.length : 0;
    const docsCount = Array.isArray(fullState.data.app_knowledge_docs) ? fullState.data.app_knowledge_docs.length : 0;
    const habitsCount = Array.isArray(fullState.data.app_habits) ? fullState.data.app_habits.length : 0;

    const newSnapshot: CloudSyncSnapshot = {
      id: `snapshot-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`,
      timestamp: new Date().toISOString(),
      deviceLabel: navigator.userAgent.includes('Mobile') ? 'Mobile Device' : 'Desktop Browser',
      version: '3.1',
      dataSizeKb: sizeKb,
      itemCounts: {
        tasks: tasksCount,
        sessions: sessionsCount,
        events: eventsCount,
        notes: notesCount,
        docs: docsCount,
        habits: habitsCount,
      },
      rawJsonString: jsonStr,
    };

    let historyWritten = false;
    try {
      const current = readSnapshotHistory();
      if (historyLocked || !current.valid || current.items.length >= 10) throw Error('History unavailable or full');
      const nextSnapshots = [newSnapshot, ...current.items];
      accountStorage.setItem('app_sync_snapshots', JSON.stringify(nextSnapshots));
      historyWritten = true;
      if (!await vault().flush()) throw Error('Snapshot save not confirmed');
      setSnapshots(nextSnapshots);
    } catch {
      // A successful in-memory write followed by failed disk confirmation is
      // uncertain. Freeze history mutations rather than overwrite stale rows.
      if (historyWritten) setHistoryLocked(true);
      setImportStatus(lang === 'ug' ? 'يەرلىك نۇسخا تىزىملىكىگە ساقلاش جەزملەشمىدى؛ بۇرۇنقى نۇسخىلارنى ئۆچۈرمىدۇق. چۈشۈرۈلگەن JSON ھۆججىتىنى ساقلاڭ.' : 'Local snapshot save was not confirmed (history unavailable or full). Keep the downloaded JSON file; older snapshots were not removed.');
    }

    // Trigger file download without leaving the tool locked if the browser
    // does not support downloads or cannot allocate a Blob URL.
    let url: string | null = null;
    try {
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SmartAI_Full_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(a);
      try { a.click(); } finally { a.remove(); }
    } catch {
      setImportStatus(lang==='ug'?'ھۆججەتنى چۈشۈرۈش مەغلۇپ بولدى؛ زاپاس ھالىتىنى تەكشۈرۈڭ.':'Download could not start; inspect the snapshot history before leaving.');
    } finally {
      if (url) { const release = url; setTimeout(() => URL.revokeObjectURL(release), 1000); }
      setIsExporting(false); end();
    }
  };

  const handleRestoreFromSnapshot = (rawJson: string) => {
    setPendingRestore(null); setImportStatus(null); setConfirmReset(false); setConfirmDelete(null);
    try { setPendingRestore(parseLocalBackup(rawJson)); }
    catch { setImportStatus(lang === 'ug' ? 'زاپاس ھۆججەت ماس كەلمىدى؛ مەلۇمات ئۆزگەرمىدى.' : 'Invalid backup. No data was changed.'); }
  };
  const confirmRestore = async () => {
    if (!pendingRestore || readingFile || !begin()) return;
    ++uploadSequence.current; setRestoring(true);
    try {
      const outcome = await restoreWorkspaceBackup(pendingRestore);
      setImportStatus(backupRestoreMessage(outcome, lang));
    } finally { setPendingRestore(null); setRestoring(false); end(); }
  };
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file || operation.current) return;
    const seq = ++uploadSequence.current;
    setPendingRestore(null); setImportStatus(null); setConfirmReset(false); setConfirmDelete(null); setReadingFile(false);
    if (file.size > maxLocalBackupBytes) {
      setImportStatus(lang === 'ug' ? 'زاپاس ھۆججەت بەك چوڭ.' : 'Backup file is too large.');
      return;
    }
    setReadingFile(true);
    try { const raw = await file.text(); if (seq === uploadSequence.current) handleRestoreFromSnapshot(raw); }
    catch { if (seq === uploadSequence.current) setImportStatus(lang === 'ug' ? 'ھۆججەت ئوقۇلمىدى.' : 'Could not read backup file.'); }
    finally { if (seq === uploadSequence.current) setReadingFile(false); }
  };

  const handleDeleteSnapshot = async (id: string) => {
    if (confirmDelete !== id || historyLocked || !begin()) return;
    setIsSaving(true); setConfirmDelete(null); setImportStatus(null);
    let written = false;
    try {
      const current = readSnapshotHistory();
      if (!current.valid || !current.items.some(s=>s.id===id)) throw Error('History changed');
      const next = current.items.filter(s => s.id !== id);
      accountStorage.setItem('app_sync_snapshots', JSON.stringify(next)); written = true;
      if (!await vault().flush()) throw Error('Save not confirmed');
      setSnapshots(next);
    } catch {
      if (written) setHistoryLocked(true);
      setImportStatus(lang === 'ug' ? 'ئۆچۈرۈش جەزملەشمىدى.' : 'Snapshot deletion could not be confirmed.');
    } finally { setIsSaving(false); end(); }
  };
  const saveWebdavSettings = async () => {
    if (!begin()) return;
    setIsSaving(true); setWebdavStatus(false); setImportStatus(null);
    let firstWritten=false;
    try {
      const url = webdavUrl.trim();
      if (url) {
        const endpoint = new URL(url);
        if (!['https:', 'http:'].includes(endpoint.protocol) || endpoint.username || endpoint.password) throw Error('Invalid URL');
      }
      accountStorage.setItem('app_webdav_url', url); firstWritten=true;
      accountStorage.setItem('app_webdav_user', webdavUser.trim());
      if (!await vault().flush()) throw Error('Save not confirmed'); setWebdavStatus(true);
    } catch {
      setImportStatus(firstWritten
        ? (lang==='ug'?'تەڭشەك ساقلاش جەزملەشمىدى؛ بەزى قىممەتلەر ئۆزگەرگەن بولۇشى مۇمكىن. قايتا سىناشتىن بۇرۇن تەكشۈرۈڭ.':'Settings save was not confirmed. Some settings may have changed; inspect them before retrying.')
        : (lang === 'ug' ? 'تەڭشەكنى ساقلىغىلى بولمىدى.' : 'Settings could not be saved. Check the URL (no embedded credentials) and storage.'));
    }
    finally { setIsSaving(false); end(); }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-indigo-700 via-blue-700 to-sky-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-blue-500/10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold mb-3">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-300" />
              <span>{lang === 'ug' ? 'سانلىق مەلۇمات مۇستەقىللىقى ۋە زاپاسلاش' : 'Data Sovereignty & Local-First Sync'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {lang === 'ug' ? '☁️ يەرلىك زاپاسلاش ۋە ئەسلىگە كەلتۈرۈش' : 'Local Backup & Restore'}
            </h2>
            <p className="mt-2 text-sm text-sky-100 max-w-2xl leading-relaxed">
              {lang === 'ug'
                ? 'قورال خاتىرىلىرى، سۆھبەت، پىلان، كۈندىلىك خاتىرە ۋە تاللانغان تەڭشەكلەرنى JSON ھۆججىتىگە ساقلاڭ. بۇ ساندان، رەسىم ئامبىرى، پارول ياكى بۇلۇت نۇسخىسى ئەمەس.'
                : 'Export local workspace records, chats, journal and selected preferences to a private JSON file. This is not a database, image gallery, credential or cloud backup.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleCreateSnapshot}
              disabled={busy || readingFile || Boolean(pendingRestore) || Boolean(confirmDelete) || confirmReset}
              className="px-5 py-3 rounded-2xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs sm:text-sm shadow-lg shadow-black/10 flex items-center gap-2 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4 text-indigo-600" />
              <span>{lang === 'ug' ? 'تولۇق زاپاسلاش (Full Backup .json)' : 'Create Backup'}</span>
            </button>

            <a
              href="https://drive.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm border border-white/20 flex items-center gap-2 transition-all"
            >
              <Cloud className="w-4 h-4 text-sky-300" />
              <span>{lang==='ug'?'Google Drive (قولدا يۈكلەش)':'Open Drive (manual upload)'}</span>
            </a>
          </div>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-sky-100">{lang==='ug'?'چۈشۈرۈلگەن JSON ھۆججىتى شىفىرلانمىغان؛ شەخسىي مەزمۇن بار. پەقەت بىخەتەر ئورۇندا ساقلاڭ ۋە باشقىلارغا يوللىماڭ. Drive ئۇلىنىشى پەقەت بېكەتنى ئاچىدۇ؛ ھۆججەت ئاپتوماتىك يوللانمايدۇ.':'The downloaded JSON file is not encrypted and may contain private records. Store it securely; do not share it. The Drive link opens the site only; no file is uploaded automatically.'}</p>
      </div>

      {historyLocked && <p role="alert" className="p-4 rounded-xl bg-amber-50 text-amber-900">{lang==='ug'?'نۇسخا تىزىملىكىنى ساقلاش جەزملەشمىدى. ھۆججەتنى ساقلاڭ، بەتنى يېڭىلاپ خاتىرىلەرنى تەكشۈرۈڭ.':'Snapshot history save was not confirmed. Keep the file and refresh to inspect saved records before changing the history again.'}</p>}
      {!history.valid && <p role="alert" className="p-4 rounded-xl bg-amber-50 text-amber-900">{lang === 'ug' ? 'كونا نۇسخا تىزىملىكىنى ئوقۇغىلى بولمىدى؛ ئەسلى نۇسخا ساق، يېڭى ھۆججەتنى چۈشۈرەلەيسىز.' : 'Old snapshot history could not be read. It has not been replaced; you can still download a new backup.'}</p>}
      {importStatus && (
        <div role="status" className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs sm:text-sm font-semibold text-indigo-900 dark:text-indigo-200 flex items-center justify-between">
          <span>{importStatus}</span>
          <button aria-label={lang==='ug'?'ئۇقتۇرۇشنى تاقاش':'Dismiss notice'} onClick={() => setImportStatus(null)} className="text-slate-400 hover:text-slate-600">×</button>
        </div>
      )}

      {pendingRestore && <section role="alert" className="rounded-xl border border-amber-300 bg-amber-50 text-slate-900 p-4 space-y-3">
        <p>{lang === 'ug' ? pendingRestore.length + ' بۆلەك تەكشۈرۈلدى. تەستىقلىسىڭىز بۇ بۆلەكلەرنىڭ مەۋجۇت خاتىرىلىرى ئالماشتۇرۇلىدۇ؛ باشقا بۆلەكلەر ساقلىنىدۇ.' : pendingRestore.length + ' sections validated. Confirm to replace only these sections; omitted sections are preserved.'}</p>
        <ul className="list-disc list-inside text-sm break-words">{pendingRestore.map(([key])=><li key={key}>{sectionName(key,lang)}</li>)}</ul>
        <div className="flex flex-wrap gap-3"><button className="rounded-lg bg-indigo-700 text-white px-4 py-2" onClick={confirmRestore} disabled={busy || readingFile}>{lang === 'ug' ? 'ئەسلىگە كەلتۈرۈشنى تەستىقلاش' : 'Confirm restore'}</button>
        <button className="rounded-lg border border-slate-400 px-4 py-2" onClick={() => { ++uploadSequence.current; setPendingRestore(null); setReadingFile(false); }} disabled={busy}>{lang === 'ug' ? 'بىكار قىلىش' : 'Cancel'}</button></div>
      </section>}
      {/* Main Grid: Backup Actions & WebDAV Bridge */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Quick Backup & Restore Cards */}
        <div className="lg:col-span-5 space-y-6">
          {/* Restore from File Box */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Upload className="w-4 h-4 text-indigo-600" />
              <span>{lang === 'ug' ? 'ھۆججەتتىن ئەسلىگە كەلتۈرۈش' : 'Restore from Backup File'}</span>
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              {lang === 'ug'
                ? 'زاپاس JSON ھۆججىتىنى تاللاڭ، تەكشۈرگەندىن كېيىن ئۆزىڭىز تەستىقلاڭ.'
                : 'Select a backup JSON file. Review it and confirm before replacing any saved sections.'}
            </p>

            <label className="border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 rounded-2xl p-6 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors bg-slate-50 dark:bg-slate-800/40">
              <FileJson className="w-8 h-8 text-indigo-500 stroke-1" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {lang === 'ug' ? '.json ھۆججىتىنى چېكىپ تاللاڭ' : 'Select .json backup'}
              </span>
              <span className="text-[10px] text-slate-400">JSON Full State Format</span>
              <input
                type="file"
                accept=".json,application/json"
                aria-label={lang==='ug'?'زاپاس JSON ھۆججىتى':'Backup JSON file'}
                disabled={busy || Boolean(confirmDelete) || confirmReset}
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          {/* WebDAV / Cloud Storage Configuration */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Server className="w-4 h-4 text-sky-600" />
                <span>WebDAV / NextCloud {lang === 'ug' ? 'تەڭشىكى' : 'settings only'}</span>
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">
                Optional
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Server Endpoint URL:</label>
                <input
                  type="text"
                  value={webdavUrl}
                  disabled={isSaving}
                  onChange={(e) => {
                    setWebdavUrl(e.target.value);
                    setWebdavStatus(false);
                  }}
                  placeholder="https://nextcloud.example.com/remote.php/dav/files/user/"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Account / Username:</label>
                <input
                  type="text"
                  value={webdavUser}
                  disabled={isSaving}
                  onChange={(e) => {
                    setWebdavUser(e.target.value);
                    setWebdavStatus(false);
                  }}
                  placeholder="your_user_id"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <button
                onClick={saveWebdavSettings}
                disabled={busy || readingFile || Boolean(pendingRestore) || Boolean(confirmDelete) || confirmReset}
                className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 text-xs font-bold transition-colors cursor-pointer"
              >
                {webdavStatus ? (lang === 'ug' ? 'تەڭشەك ساقلاندى؛ ئۇلىنىش سىنالمىدى' : 'Settings saved; connection not tested') : (lang === 'ug' ? 'تەڭشەكنى ساقلاش' : 'Save settings only')}
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Snapshots History Timeline */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-4 h-4 text-indigo-600" />
              <span>{lang === 'ug' ? 'يەرلىك نۇسخا تىزىملىكى (Snapshots History)' : 'Local Snapshots Timeline'}</span>
            </h3>
            <span className="text-xs text-slate-500 font-medium">
              {snapshots.length} {lang === 'ug' ? 'نۇسخا' : 'snapshots'}
            </span>
          </div>

          {snapshots.length > 0 ? (
            <div className="space-y-3 max-h-[500px] overflow-y-auto">
              {snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-indigo-300 transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {new Date(snap.timestamp).toLocaleString()}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                        {snap.dataSizeKb} KB
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                      <span>Tasks: {snap.itemCounts.tasks}</span>
                      <span>Chats: {snap.itemCounts.sessions}</span>
                      <span>Events: {snap.itemCounts.events}</span>
                      <span>Notes: {snap.itemCounts.notes}</span>
                      <span>Docs: {snap.itemCounts.docs}</span>
                      <span>Habits: {snap.itemCounts.habits}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <button
                      onClick={() => { ++uploadSequence.current; setReadingFile(false); handleRestoreFromSnapshot(snap.rawJsonString); }} disabled={busy || Boolean(confirmDelete) || confirmReset}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                    >
                      {lang === 'ug' ? 'ئەسلىگە كەلتۈرۈش' : 'Restore'}
                    </button>
                    <button
                      onClick={() => { setConfirmDelete(snap.id); setPendingRestore(null); setConfirmReset(false); }}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      title="Delete" aria-label={lang==='ug'?'نۇسخىنى ئۆچۈرۈش':'Delete snapshot'} disabled={busy || readingFile || historyLocked || Boolean(pendingRestore) || Boolean(confirmDelete) || confirmReset}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {confirmDelete === snap.id && <div role="alert" className="space-y-2 text-red-700 dark:text-red-300">
                    <p>{lang==='ug'?'بۇ يەرلىك نۇسخىنى ئۆچۈرەمسىز؟ ئەسلى خاتىرىلەر ۋە چۈشۈرۈلگەن ھۆججەتلەر ئۆچمەيدۇ.':'Delete this local snapshot? Workspace records and downloaded files are not removed.'}</p>
                    <div className="flex flex-wrap gap-2">
                      <button className="px-3 py-2 rounded-lg bg-red-700 text-white" disabled={busy} onClick={()=>void handleDeleteSnapshot(snap.id)}>{lang==='ug'?'ئۆچۈرۈشنى تەستىقلاش':'Confirm delete snapshot'}</button>
                      <button className="px-3 py-2 rounded-lg border" disabled={busy} onClick={()=>setConfirmDelete(null)}>{lang==='ug'?'بىكار قىلىش':'Cancel'}</button>
                    </div>
                  </div>}
                </div>
              ))}
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-400">
              <HardDrive className="w-12 h-12 stroke-1 mb-2 text-slate-300 dark:text-slate-600" />
              <p className="text-xs">
                {lang === 'ug'
                  ? 'ھازىرچە نۇسخا تېخى يوق. «تولۇق زاپاسلاش» نى باسسىڭىز، ئاپتوماتىك نۇسخا خاتىرىسى ساقلىنىدۇ.'
                  : 'No snapshots recorded yet. Hit Create Backup to save state.'}
              </p>
            </div>
          )}
        </div>
      </div>
      <section id="private-workspace-reset" className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
        <h3 className="font-semibold text-sm">{{ug:'شەخسىي خاتىرىلەرنى تازىلاش', en:'Clear local workspace', tr:'Kişisel çalışma alanını temizle', ar:'مسح مساحة العمل الشخصية'}[lang]}</h3>
        {!confirmReset ? <button disabled={busy || readingFile || Boolean(pendingRestore) || Boolean(confirmDelete)} onClick={()=>setConfirmReset(true)} className="rounded-lg px-3 py-2 text-xs text-red-700 dark:text-red-300 border border-red-200">{{ug:'يەرلىك خىزمەت خاتىرىلىرىنى تازىلاش',en:'Clear local workspace',tr:'Kayıtları temizle',ar:'مسح السجلات'}[lang]}</button> :
          <div role="alert" className="space-y-2 text-sm text-red-700 dark:text-red-300">
            <p>{{ug:'ئاۋۋال زاپاس نۇسخا ئېلىڭ. پەقەت ئۆزىڭىزنىڭ خىزمەت خاتىرىلىرى تازىلىنىدۇ؛ دەرس نومۇرى، ھېسابات ۋە زاپاس نۇسخىلار ساقلىنىدۇ.',en:'Download a backup first. This clears your workspace records only; course progress, account and backups are preserved.',tr:'Önce yedek indirin. Yalnızca kendi çalışma kayıtlarınız silinir; ders ilerlemesi, hesap ve yedekler korunur.',ar:'نزّل نسخة احتياطية أولاً. تُمسح سجلات عملك فقط وتبقى الحسابات والتقدم الدراسي والنسخ الاحتياطية.'}[lang]}</p>
            <div className="flex flex-wrap gap-2">
              <button disabled={busy || readingFile || Boolean(pendingRestore) || Boolean(confirmDelete)} className="px-3 py-2 rounded-lg bg-red-700 text-white"
                onClick={async()=>{if(!begin())return; ++uploadSequence.current;setRestoring(true);setConfirmReset(false);try{setImportStatus(backupRestoreMessage(await onResetDefaults(),lang));}catch{setImportStatus(backupRestoreMessage('rejected',lang));}finally{setRestoring(false);end();}}}>
                {{ug:'تازىلاشنى تەستىقلاش',en:'Confirm clear workspace',tr:'Temizlemeyi onayla',ar:'تأكيد المسح'}[lang]}</button>
              <button onClick={()=>setConfirmReset(false)} className="px-3 py-2 rounded-lg border">{{ug:'بىكار قىلىش',en:'Cancel',tr:'İptal',ar:'إلغاء'}[lang]}</button>
            </div>
          </div>}
      </section>
    </div>
  );
};
