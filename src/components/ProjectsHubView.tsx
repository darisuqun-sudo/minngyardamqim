import React, { useEffect, useRef, useState } from 'react';
import {
  FolderGit2,
  FileCode,
  Download,
  Copy,
  CheckCircle2,
  Code2,
} from 'lucide-react';
import { AppLanguage, ProjectBlueprint } from '../types';
import { TRANSLATIONS } from '../data/translations';

interface ProjectsHubViewProps {
  lang: AppLanguage;
  blueprints: ProjectBlueprint[];
}

export const ProjectsHubView: React.FC<ProjectsHubViewProps> = ({
  lang,
  blueprints,
}) => {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const copy = {
    ug: { intro:'ئىشلەشنى ئۆگىنىدىغان تەييار كود قېلىپلىرى. بۇ قورال كودنى ئىجرا قىلمايدۇ؛ README دىكى باسقۇچلارنى ئىشلىتىڭ.', stack:'تېخنىكىلار', copy:'كۆچۈرۈش', copied:'كۆچۈرۈلدى', file:'ھۆججەتنى چۈشۈرۈش', empty:'تۈر قېلىپى يوق.', noFiles:'بۇ تۈردە ھۆججەت يوق.', failed:'ھۆججەت چۈشۈرۈلمىدى. قايتا سىناڭ.', readOnly:'قېلىپنى كۆرۈش (تەھرىرلەش ئۈچۈن چۈشۈرۈڭ)' },
    en: { intro:'Starter code templates for learning. Code is not executed here; follow the README steps locally.', stack:'Tech Stack', copy:'Copy', copied:'Copied', file:'Download file', empty:'No project templates.', noFiles:'This project has no files.', failed:'Download failed. Try again.', readOnly:'Read-only template (download to edit)' },
    tr: { intro:'Öğrenmek için başlangıç şablonları. Kod burada çalıştırılmaz; README adımlarını yerelde uygulayın.', stack:'Teknolojiler', copy:'Kopyala', copied:'Kopyalandı', file:'Dosyayı indir', empty:'Proje şablonu yok.', noFiles:'Bu projede dosya yok.', failed:'İndirme başarısız. Tekrar deneyin.', readOnly:'Salt okunur şablon (düzenlemek için indirin)' },
    ar: { intro:'قوالب برمجية للتعلم. لا يُنفذ الكود هنا؛ اتبع خطوات README محلياً.', stack:'التقنيات', copy:'نسخ', copied:'تم النسخ', file:'تنزيل الملف', empty:'لا توجد قوالب مشاريع.', noFiles:'لا توجد ملفات في هذا المشروع.', failed:'تعذر التنزيل. حاول مجدداً.', readOnly:'قالب للقراءة فقط (نزّله للتعديل)' },
  }[lang];

  const [selectedProjectId, setSelectedProjectId] = useState<string>(blueprints[0]?.id || '');
  const [selectedFileIdx, setSelectedFileIdx] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const operation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const currentProject = blueprints.find(p => p.id === selectedProjectId) || blueprints[0];
  const currentFile = currentProject?.files[selectedFileIdx] || currentProject?.files[0];
  const resetStatus = () => {
    operation.current++;
    clearTimeout(timer.current);
    setCopied(false); setCopyError(false); setDownloadError(false);
  };
  useEffect(() => () => {
    operation.current++;
    clearTimeout(timer.current);
  }, [currentProject?.id, currentFile?.path, currentFile?.content]);
  const handleCopyCode = async () => {
    if (!currentFile) return;
    resetStatus();
    const request = operation.current;
    try {
      await navigator.clipboard.writeText(currentFile.content);
      if (request !== operation.current) return;
      setCopied(true);
      timer.current = setTimeout(() => {
        if (request === operation.current) setCopied(false);
      }, 2000);
    } catch {
      if (request === operation.current) setCopyError(true);
    }
  };
  const download = (content: string, name: string, type: string) => {
    setDownloadError(false);
    const safeName = name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '-').trim() || 'file.txt';
    let url: string | undefined;
    try {
      url = URL.createObjectURL(new Blob([content], { type }));
      const link = document.createElement('a');
      link.href = url;
      link.download = safeName;
      document.body.appendChild(link);
      try { link.click(); } finally { link.remove(); }
    } catch { setDownloadError(true); }
    finally {
      if (url) { const savedUrl = url; setTimeout(() => URL.revokeObjectURL(savedUrl), 1000); }
    }
  };
  const handleDownloadProject = () => {
    if (!currentProject) return;
    download(JSON.stringify(currentProject, null, 2), currentProject.id + '-project.json', 'application/json');
  };
  const handleDownloadFile = () => {
    if (!currentFile) return;
    const name = currentFile.path.split(/[\\/]/).pop() || 'file.txt';
    download(currentFile.content, name, 'text/plain;charset=utf-8');
  };

  return (
    <div id="projects-hub-container" className="space-y-6 pb-12 min-w-0">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <FolderGit2 className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {t.projectsTitle}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {t.projectsDesc}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            disabled={!currentProject}
            onClick={handleDownloadProject}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-sm transition-all"
          >
            <Download className="w-4 h-4" />
            <span>{t.exportGithubZip}</span>
          </button>
        </div>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">{copy.intro}</p>
      {copyError && <p role="alert" className="text-red-700 bg-red-50 rounded-lg p-3">{{ug:"كود كۆچۈرۈلمىدى. قايتا سىناڭ ياكى كودنى قولدا تاللاڭ.",en:"Code was not copied. Try again or select the code manually.",tr:"Kod kopyalanamadı. Tekrar deneyin veya kodu elle seçin.",ar:"لم يتم نسخ الرمز. أعد المحاولة أو حدده يدوياً."}[lang]}</p>}
      {downloadError && <p role="alert" className="text-red-700 bg-red-50 rounded-lg p-3">{copy.failed}</p>}
      {!currentProject && <p role="status">{copy.empty}</p>}
      {/* Projects Navigation Tabs */}
      <div className="flex gap-2 max-w-full overflow-x-auto pb-1">
        {blueprints.map((p) => {
          const isSelected = p.id === currentProject?.id;
          return (
            <button
              key={p.id}
              aria-pressed={isSelected}
              data-project-id={p.id}
              onClick={() => {
                resetStatus();
                setSelectedProjectId(p.id);
                setSelectedFileIdx(0);
              }}
              className={`px-4 py-2.5 rounded-2xl text-xs font-semibold whitespace-nowrap transition-all border flex items-center gap-2 ${
                isSelected
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
              }`}
            >
              <Code2 className="w-4 h-4" />
              <span>{p.title}</span>
            </button>
          );
        })}
      </div>

      {/* Main Two-Column Code Workspace */}
      {currentProject && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 min-w-0">
          {/* File Tree & Metadata */}
          <div className="lg:col-span-1 min-w-0 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div>
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 font-bold">
                {currentProject.category}
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white mt-2">
                {currentProject.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {currentProject.description}
              </p>
            </div>

            {/* Tech Stack Chips */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">
                {copy.stack}
              </span>
              <div className="flex flex-wrap gap-1">
                {currentProject.techStack.map((tech) => (
                  <span
                    key={tech}
                    className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            {/* File Directory List */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">
                {t.filesStructure}
              </span>

              <div className="space-y-1">
                {currentProject.files.map((f, idx) => (
                  <button
                    key={f.path}
                    aria-pressed={currentFile === f}
                    data-project-file={f.path}
                    onClick={() => {resetStatus(); setSelectedFileIdx(idx);}}
                    className={`w-full text-start p-2 rounded-xl text-xs font-mono flex items-center gap-2 transition-all ${
                      currentFile === f
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <FileCode className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span dir="ltr" className="truncate">{f.path}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Code Viewer & Sandbox */}
          <div className="lg:col-span-3 min-w-0 rounded-3xl bg-slate-950 text-slate-100 border border-slate-800 overflow-hidden flex flex-col shadow-xl">
            {/* Editor Toolbar */}
            <div className="flex flex-wrap gap-2 items-center justify-between px-3 sm:px-5 py-3.5 bg-slate-900 border-b border-slate-800 text-xs">
              <div className="flex items-center gap-2 min-w-0" dir="ltr">
                <div className="hidden sm:flex gap-1.5 mr-2">
                  <div className="w-3 h-3 rounded-full bg-red-500/80" />
                  <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                  <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
                </div>
                <span className="font-mono text-slate-300 font-semibold break-all">
                  {currentFile?.path || copy.noFiles}
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono uppercase">
                  {currentFile?.language || ''}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
              <button disabled={!currentFile} onClick={handleDownloadFile} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 text-xs disabled:opacity-50"><Download className="w-3.5 h-3.5" />{copy.file}</button>
              <button
                disabled={!currentFile}
                onClick={handleCopyCode}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors"
              >
                {copied ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{copy.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                    <span>{copy.copy}</span>
                  </>
                )}
              </button>
              </div>
            </div>

            {/* Code Content */}
            <p className="text-xs px-3 pt-2 text-slate-400">{copy.readOnly}</p>
            <div dir="ltr" className="flex-1 min-w-0 p-3 sm:p-5 overflow-auto font-mono text-xs leading-relaxed text-emerald-300/90 bg-slate-950/90">
              <pre className="whitespace-pre text-left" tabIndex={0}>{currentFile?.content || copy.noFiles}</pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
