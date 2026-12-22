import { accountStorage, vault } from '../accountVault';
import React, { useState, useEffect } from 'react';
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
import { applyLocalBackup, collectLocalBackup, parseLocalBackup, maxLocalBackupBytes, type BackupEntries } from '../localWorkspaceBackup';

interface CloudSyncViewProps {
  lang: AppLanguage;
  onOpenGoogleDriveModal?: () => void;
}

export const CloudSyncView: React.FC<CloudSyncViewProps> = ({
  lang,
  onOpenGoogleDriveModal,
}) => {
  const isRTL = lang === 'ug' || lang === 'ar';

  const [snapshots, setSnapshots] = useState<CloudSyncSnapshot[]>(() => {
    const saved = accountStorage.getItem('app_sync_snapshots');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return [];
  });

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<BackupEntries | null>(null);

  // WebDAV state
  const [webdavUrl, setWebdavUrl] = useState<string>(() => accountStorage.getItem('app_webdav_url') || '');
  const [webdavUser, setWebdavUser] = useState<string>(() => accountStorage.getItem('app_webdav_user') || '');
  const [webdavStatus, setWebdavStatus] = useState(false);

  const handleCreateSnapshot = () => {
    setIsExporting(true);
    let fullState: ReturnType<typeof collectLocalBackup>;
    try { fullState = collectLocalBackup(accountStorage); } catch {
      setImportStatus(lang === 'ug' ? 'زاپاسلاش مۇۋەپپەقىيەتلىك بولمىدى؛ سانلىق مەلۇمات ئۆزگەرمىدى.' : 'Backup could not be created. Existing data is unchanged.');
      setIsExporting(false); return;
    }
    const jsonStr = JSON.stringify(fullState, null, 2);
    const sizeKb = Math.round(new Blob([jsonStr]).size / 1024);

    const tasksCount = Array.isArray(fullState.data.app_tasks) ? fullState.data.app_tasks.length : 0;
    const sessionsCount = Array.isArray(fullState.data.app_chat_sessions) ? fullState.data.app_chat_sessions.length : 0;
    const eventsCount = Array.isArray(fullState.data.app_calendar_events) ? fullState.data.app_calendar_events.length : 0;
    const notesCount = Array.isArray(fullState.data.app_notes) ? fullState.data.app_notes.length : 0;
    const docsCount = Array.isArray(fullState.data.app_knowledge_docs) ? fullState.data.app_knowledge_docs.length : 0;
    const habitsCount = Array.isArray(fullState.data.app_habits) ? fullState.data.app_habits.length : 0;

    const newSnapshot: CloudSyncSnapshot = {
      id: `snapshot-${Date.now()}`,
      timestamp: new Date().toISOString(),
      deviceLabel: navigator.userAgent.includes('Mobile') ? 'Mobile Device' : 'Desktop Browser',
      version: '3.0',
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

    const nextSnapshots = [newSnapshot, ...snapshots.slice(0, 9)];
    try {
      accountStorage.setItem('app_sync_snapshots', JSON.stringify(nextSnapshots));
      setSnapshots(nextSnapshots);
    } catch {
      setImportStatus(lang === 'ug' ? 'يەرلىك نۇسخا تىزىملىكىگە ساقلىغىلى بولمىدى؛ JSON ھۆججىتىنى چۈشۈرۈۋېلىڭ.' : 'Local snapshot storage is full; keep the downloaded JSON file.');
    }

    // Trigger file download
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SmartAI_Full_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);

    setTimeout(() => setIsExporting(false), 500);
  };

  const handleRestoreFromSnapshot = (rawJson: string) => {
    setPendingRestore(null); setImportStatus(null);
    try { setPendingRestore(parseLocalBackup(rawJson)); }
    catch { setImportStatus(lang === 'ug' ? 'زاپاس ھۆججەت ماس كەلمىدى؛ مەلۇمات ئۆزگەرمىدى.' : 'Invalid backup. No data was changed.'); }
  };
  const confirmRestore = () => {
    if (!pendingRestore) return;
    try {
      applyLocalBackup(accountStorage, pendingRestore);
      setPendingRestore(null);
      void vault().reload();
    } catch {
      setImportStatus(lang === 'ug' ? 'ئەسلىگە كەلتۈرۈش مەغلۇپ بولدى. ساقلاش بوشلۇقىنى تەكشۈرۈڭ.' : 'Restore failed. Check browser storage before retrying.');
      setPendingRestore(null);
    }
  };
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    setPendingRestore(null);
    if (file.size > maxLocalBackupBytes) {
      setImportStatus(lang === 'ug' ? 'زاپاس ھۆججەت بەك چوڭ.' : 'Backup file is too large.');
      return;
    }
    try { handleRestoreFromSnapshot(await file.text()); }
    catch { setImportStatus(lang === 'ug' ? 'ھۆججەت ئوقۇلمىدى.' : 'Could not read backup file.'); }
  };

  const handleDeleteSnapshot = (id: string) => {
    const next = snapshots.filter((s) => s.id !== id);
    setSnapshots(next);
    accountStorage.setItem('app_sync_snapshots', JSON.stringify(next));
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-indigo-700 via-blue-700 to-sky-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-blue-500/10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold mb-3">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-300" />
              <span>{lang === 'ug' ? 'سانلىق مەلۇمات مۇستەقىللىقى & زاپاسلاش' : 'Data Sovereignty & Local-First Sync'}</span>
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
              disabled={isExporting}
              className="px-5 py-3 rounded-2xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs sm:text-sm shadow-lg shadow-black/10 flex items-center gap-2 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4 text-indigo-600" />
              <span>{lang === 'ug' ? 'تولۇق زاپاسلاش (Full Backup .json)' : 'Create Backup'}</span>
            </button>

            {onOpenGoogleDriveModal && (
              <button
                onClick={onOpenGoogleDriveModal}
                className="px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm border border-white/20 flex items-center gap-2 transition-all cursor-pointer"
              >
                <Cloud className="w-4 h-4 text-sky-300" />
                <span>Google Drive</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {importStatus && (
        <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs sm:text-sm font-semibold text-indigo-900 dark:text-indigo-200 flex items-center justify-between">
          <span>{importStatus}</span>
          <button onClick={() => setImportStatus(null)} className="text-slate-400 hover:text-slate-600">×</button>
        </div>
      )}

      {pendingRestore && <section role="alert" className="rounded-xl border border-amber-300 bg-amber-50 text-slate-900 p-4 space-y-3">
        <p>{lang === 'ug' ? pendingRestore.length + ' بۆلەك تەكشۈرۈلدى. تەستىقلىسىڭىز بۇ بۆلەكلەرنىڭ مەۋجۇت خاتىرىلىرى ئالماشتۇرۇلىدۇ؛ باشقا بۆلەكلەر ساقلىنىدۇ.' : pendingRestore.length + ' sections validated. Confirm to replace only these sections; omitted sections are preserved.'}</p>
        <div className="flex gap-3"><button className="rounded-lg bg-indigo-700 text-white px-4 py-2" onClick={confirmRestore}>{lang === 'ug' ? 'ئەسلىگە كەلتۈرۈشنى تەستىقلاش' : 'Confirm restore'}</button>
        <button className="rounded-lg border border-slate-400 px-4 py-2" onClick={() => setPendingRestore(null)}>{lang === 'ug' ? 'بىكار قىلىش' : 'Cancel'}</button></div>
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
                {lang === 'ug' ? '.json ھۆججىتىنى سۆرەپ كىرىڭ ياكى چېكىپ تاللاڭ' : 'Click to select or drag .json backup'}
              </span>
              <span className="text-[10px] text-slate-400">JSON Full State Format</span>
              <input
                type="file"
                accept=".json"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          {/* WebDAV / Cloud Storage Configuration */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Server className="w-4 h-4 text-sky-600" />
                <span>WebDAV / NextCloud Bridge</span>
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
                  onChange={(e) => {
                    setWebdavUrl(e.target.value);
                    accountStorage.setItem('app_webdav_url', e.target.value);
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
                  onChange={(e) => {
                    setWebdavUser(e.target.value);
                    accountStorage.setItem('app_webdav_user', e.target.value);
                  }}
                  placeholder="your_user_id"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <button
                onClick={() => {
                  setWebdavStatus(true);
                }}
                className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 text-xs font-bold transition-colors cursor-pointer"
              >
                {webdavStatus ? (lang === 'ug' ? 'تەڭشەك ساقلاندى؛ ئۇلىنىش سىنالمىدى' : 'Settings saved; connection not tested') : (lang === 'ug' ? 'ئۇلىنىشنى ساقلاش' : 'Save Connection')}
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
                      onClick={() => handleRestoreFromSnapshot(snap.rawJsonString)}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                    >
                      {lang === 'ug' ? 'ئەسلىگە كەلتۈرۈش' : 'Restore'}
                    </button>
                    <button
                      onClick={() => handleDeleteSnapshot(snap.id)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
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
    </div>
  );
};
