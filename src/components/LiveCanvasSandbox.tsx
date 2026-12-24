import { staticHtmlPreview } from '../utils/codingStudioSafety';
import { runIsolatedJavaScript } from '../utils/isolatedRunner';
import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  RotateCw,
  Copy,
  Check,
  Download,
  Printer,
  Maximize2,
  Minimize2,
  Smartphone,
  Tablet,
  Monitor,
  Code2,
  Eye,
  FileText,
  Terminal,
  ExternalLink,
  X,
  Github,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { AppLanguage } from '../types';
import { GitHubExportModal } from './GitHubExportModal';

export interface CanvasDocument {
  id: string;
  title: string;
  language: string;
  code: string;
  type: 'web' | 'markdown' | 'code' | 'json';
  updatedAt: string;
}

interface LiveCanvasSandboxProps {
  lang: AppLanguage;
  activeDoc: CanvasDocument | null;
  onUpdateDoc: (updatedDoc: CanvasDocument) => void;
  onClose?: () => void;
}

type DeviceMode = 'desktop' | 'tablet' | 'mobile';
type CanvasTab = 'preview' | 'code' | 'console';

export const LiveCanvasSandbox: React.FC<LiveCanvasSandboxProps> = ({
  lang,
  activeDoc,
  onUpdateDoc,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<CanvasTab>('preview');
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('desktop');
  const [isLandscape, setIsLandscape] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [executionOutput, setExecutionOutput] = useState<string | null>(null);
  const [isGitHubModalOpen, setIsGitHubModalOpen] = useState<boolean>(false);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const isRTL = lang === 'ug' || lang === 'ar';

  const doc = activeDoc || {
    id: 'default',
    title: lang === 'ug' ? 'نەق مەيدان لايىھە تاختىسى' : 'Live Interactive Canvas',
    language: 'html',
    code: `<!doctype html><html><head><style>body{font:16px sans-serif;background:#eef2ff;color:#172554;padding:32px}main{max-width:480px;margin:40px auto;padding:24px;background:white;border-radius:16px;text-align:center}h2{color:#4338ca}</style></head><body><main><h2>Live Canvas Workspace</h2><p>HTML / CSS preview</p><p>Scripts and network access are disabled.</p></main></body></html>`,
    type: 'web',
    updatedAt: new Date().toLocaleTimeString(),
  };

  // Determine doc type automatically if not set
  const detectedType = ((): 'web' | 'markdown' | 'code' | 'json' => {
    const l = doc.language.toLowerCase();
    if (['html', 'htm', 'react', 'jsx', 'tsx', 'svg', 'vue'].includes(l)) return 'web';
    if (['md', 'markdown'].includes(l)) return 'markdown';
    if (['json'].includes(l)) return 'json';
    return 'code';
  })();

  // Reconstruct inert HTML using the same tested preview boundary as Coding Studio.
  // Framework/source code is preserved for download or local execution, never auto-run.
  const staticWeb = ['html','htm'].includes(doc.language.toLowerCase());
  const previewNotice = {
    ug:'HTML/CSS كۆرۈنۈشىلا؛ JavaScript ۋە تورغا ئۇلىنىش چەكلەنگەن. React/Vue كودىنى چۈشۈرۈپ يەرلىكتە سىناڭ.',
    en:'Static HTML/CSS only; scripts and network access are disabled. Download React/Vue source to test locally.',
    tr:'Yalnızca statik HTML/CSS; betikler ve ağ erişimi kapalı. React/Vue kodunu yerelde deneyin.',
    ar:'معاينة HTML/CSS ثابتة فقط، دون تشغيل النصوص البرمجية أو الاتصال بالشبكة. نزّل كود React/Vue لاختباره محليًا.'
  }[lang];
  const [previewError,setPreviewError]=useState('');
  const reloadSandbox=()=>{
    if(!iframeRef.current||!staticWeb)return;
    try{iframeRef.current.srcdoc=staticHtmlPreview(doc.code);setPreviewError('');}
    catch{iframeRef.current.srcdoc='';setPreviewError(lang==='ug'?'كۆرۈنۈش 64,000 ھەرپ بىلەن چەكلىنىدۇ. ھۆججەتنى چۈشۈرۈڭ.':'Preview is limited to 64,000 characters. Download source.');}
  };
  useEffect(()=>{reloadSandbox();},[doc.code,doc.language,activeTab]);

  const handleExecuteCode = async () => {
    setIsExecuting(true);
    setExecutionOutput(null);
    try {
      const language = doc.language.toLowerCase();
      if (language === 'javascript' || language === 'js') {
        const result = await runIsolatedJavaScript(doc.code);
        setExecutionOutput([...result.logs, result.output, result.error].filter(Boolean).join('\n')
          || (lang === 'ug' ? 'چىقىرىش نەتىجىسى يوق.' : 'No output.'));
      } else if (language === 'json') {
        setExecutionOutput(JSON.stringify(JSON.parse(doc.code), null, 2));
      } else {
        setExecutionOutput(lang === 'ug' ? 'بۇ تىلنى بۇ يەردە ئىجرا قىلغىلى بولمايدۇ.' : 'Execution is unavailable for this language.');
      }
    } catch (error) {
      setExecutionOutput(error instanceof Error ? error.message : String(error));
    } finally {
      setIsExecuting(false);
    }
  };

  const handleCopy = () => {
    void navigator.clipboard.writeText(doc.code).then(()=>{setCopied(true);setTimeout(()=>setCopied(false),2000);}).catch(()=>setCopied(false));
  };

  const handleDownload = () => {
    let extension = '.txt';
    const l = doc.language.toLowerCase();
    if (l === 'html') extension = '.html';
    else if (l === 'react' || l === 'tsx') extension = '.tsx';
    else if (l === 'jsx') extension = '.jsx';
    else if (l === 'javascript' || l === 'js') extension = '.js';
    else if (l === 'python' || l === 'py') extension = '.py';
    else if (l === 'markdown' || l === 'md') extension = '.md';
    else if (l === 'json') extension = '.json';
    else if (l === 'css') extension = '.css';
    else if (l === 'sql') extension = '.sql';

    const cleanTitle = (doc.title || 'workspace-export').replace(/[^a-zA-Z0-9_\u0600-\u06FF-]/g, '_');
    const blob = new Blob([doc.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cleanTitle}${extension}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Dimensions for device viewport frames
  const getDeviceContainerStyle = () => {
    if (deviceMode === 'mobile') {
      return isLandscape
        ? { width: '680px', height: '380px', maxWidth: '100%' }
        : { width: '380px', height: '100%', maxHeight: '720px', maxWidth: '100%' };
    }
    if (deviceMode === 'tablet') {
      return isLandscape
        ? { width: '900px', height: '100%', maxHeight: '620px', maxWidth: '100%' }
        : { width: '768px', height: '100%', maxHeight: '760px', maxWidth: '100%' };
    }
    return { width: '100%', height: '100%' };
  };

  return (
    <div
      id="live-canvas-sandbox-root"
      className={`flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm overflow-hidden transition-all ${
        isFullscreen
          ? 'fixed inset-2 sm:inset-4 z-50 shadow-2xl h-[calc(100vh-1rem)] sm:h-[calc(100vh-2rem)]'
          : 'h-full min-h-[620px] w-full'
      }`}
    >
      {/* Top Header Bar - Google AI Studio Style */}
      <div className="px-3 sm:px-4 py-2 bg-slate-50/95 dark:bg-slate-800/95 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap select-none">
        {/* Left Side: View Mode Tabs (Preview / Code / Console) */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center bg-slate-200/80 dark:bg-slate-950 p-1 rounded-xl border border-slate-300/40 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'preview'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{lang === 'ug' ? 'كۆرۈش (Preview)' : 'Preview'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('code')}
              className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'code'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{lang === 'ug' ? 'كود (Code)' : 'Code'}</span>
            </button>

            {detectedType === 'web' && (
              <button
                type="button"
                onClick={() => setActiveTab('console')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer relative ${
                  activeTab === 'console'
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Console</span>
                {logs.length > 0 && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Center: Device Viewport Bar & Address (Google AI Studio Bar) */}
        {detectedType === 'web' && activeTab === 'preview' && (
          <div className="flex items-center gap-1.5 bg-slate-200/80 dark:bg-slate-950 px-2 py-1 rounded-xl border border-slate-300/40 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
            {/* Viewport switch: Desktop, Tablet, Mobile */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setDeviceMode('desktop')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  deviceMode === 'desktop'
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
                title={lang === 'ug' ? 'كومپيۇتېر نۇسخىسى (Desktop)' : 'Desktop View'}
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDeviceMode('tablet')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  deviceMode === 'tablet'
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
                title={lang === 'ug' ? 'تاب (تاختا كومپيۇتېر 768px)' : 'Tablet View (768px)'}
              >
                <Tablet className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDeviceMode('mobile')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  deviceMode === 'mobile'
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
                title={lang === 'ug' ? 'تېلېفون نۇسخىسى (Mobile 375px)' : 'Mobile View (375px)'}
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
            </div>

            <span className="text-slate-400 dark:text-slate-600">|</span>

            {/* Address Bar Simulation */}
            <div className="px-2 py-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 select-all">
              /
            </div>

            <span className="text-slate-400 dark:text-slate-600">|</span>

            {/* Reload button */}
            <button
              type="button"
              onClick={reloadSandbox}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title={lang === 'ug' ? 'قايتا يېڭىلاش' : 'Reload'}
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>

            {/* Orientation toggle (portrait / landscape for phone & tablet) */}
            {deviceMode !== 'desktop' && (
              <button
                type="button"
                onClick={() => setIsLandscape(!isLandscape)}
                className={`p-1 rounded-lg transition-colors cursor-pointer ${
                  isLandscape ? 'bg-indigo-100 dark:bg-indigo-900 text-indigo-600' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
                title={lang === 'ug' ? 'توغرىسىغا / بويىغا ئايلاندۇرۇش' : 'Rotate Orientation'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Fullscreen button */}
            <button
              type="button"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="p-1 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}

        {/* Right Side: GitHub, Copy, Download, Close */}
        <div className="flex items-center gap-1.5">
          {/* GitHub Push Button */}
          <button
            type="button"
            onClick={() => setIsGitHubModalOpen(true)}
            className="px-2.5 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer border border-slate-700/60"
            title={lang === 'ug' ? 'گىتخوپقا (GitHub) يۈكلەش' : 'Push to GitHub'}
          >
            <Github className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden md:inline">{lang === 'ug' ? 'GitHub قا يۈكلەش' : 'GitHub'}</span>
          </button>

          {/* Copy Code */}
          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={lang === 'ug' ? 'نۇسخىلاش' : 'Copy'}
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
          </button>

          {/* Download */}
          <button
            type="button"
            onClick={handleDownload}
            className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={lang === 'ug' ? 'ھۆججەت چۈشۈرۈش' : 'Download File'}
          >
            <Download className="w-4 h-4" />
          </button>

          {/* Close */}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer ml-1"
              title={lang === 'ug' ? 'تاقاش' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Canvas Body Area */}
      <div className="flex-1 min-h-0 bg-slate-100/80 dark:bg-slate-950 overflow-hidden relative flex flex-col">
        {/* 1. PREVIEW TAB */}
        {activeTab === 'preview' && (
          <div className="w-full h-full flex items-center justify-center p-2 sm:p-4 overflow-auto">
            {detectedType === 'web' ? (
              <div
                style={getDeviceContainerStyle()}
                className={`bg-white dark:bg-slate-900 flex flex-col transition-all overflow-hidden ${
                  deviceMode === 'mobile'
                    ? 'rounded-[36px] border-8 border-slate-800 dark:border-slate-700 shadow-2xl relative'
                    : deviceMode === 'tablet'
                    ? 'rounded-[28px] border-8 border-slate-800 dark:border-slate-700 shadow-2xl'
                    : 'w-full h-full rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Mobile Device Speaker Notch */}
                {deviceMode === 'mobile' && !isLandscape && (
                  <div className="w-full flex justify-center pt-2 pb-1 bg-slate-900 shrink-0">
                    <div className="w-20 h-3.5 bg-slate-800 rounded-full flex items-center justify-center">
                      <div className="w-2.5 h-2.5 rounded-full bg-slate-700 mr-1.5" />
                      <div className="w-6 h-1 rounded-full bg-slate-700" />
                    </div>
                  </div>
                )}

                <p className="p-2 text-xs text-slate-600 dark:text-slate-300" data-canvas-static-notice>{previewNotice}</p>
                {previewError && <p role="alert" className="p-2 text-red-600">{previewError}</p>}
                {staticWeb ? <iframe ref={iframeRef} title="Canvas Web Sandbox" sandbox="" referrerPolicy="no-referrer" className="w-full flex-1 border-none bg-white" /> : <pre className="p-4 text-xs overflow-auto whitespace-pre-wrap">{doc.code}</pre>}

                {/* Mobile Device Home Bar */}
                {deviceMode === 'mobile' && !isLandscape && (
                  <div className="w-full flex justify-center py-1.5 bg-slate-900 shrink-0">
                    <div className="w-24 h-1 bg-slate-600 rounded-full" />
                  </div>
                )}
              </div>
            ) : detectedType === 'markdown' ? (
              <div className="w-full h-full max-w-4xl mx-auto bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 dark:border-slate-800 overflow-y-auto">
                <div className="prose dark:prose-invert max-w-none text-slate-900 dark:text-slate-100">
                  <ReactMarkdown components={{img:({alt})=><span>{alt || "Image"}</span>}}>{doc.code}</ReactMarkdown>
                </div>
              </div>
            ) : (
              /* Code / Script Execution Playground */
              <div className="w-full h-full max-w-4xl mx-auto flex flex-col bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="p-3 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-indigo-500" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {doc.language.toUpperCase()} Interactive Runner
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleExecuteCode}
                    disabled={isExecuting}
                    className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-indigo-600/20 disabled:opacity-40 transition-all cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{isExecuting ? 'Running...' : (lang === 'ug' ? 'ئىجرا قىلىش' : 'Run Script')}</span>
                  </button>
                </div>

                <div className="flex-1 p-4 font-mono text-xs overflow-y-auto bg-slate-950 text-slate-200">
                  <pre className="whitespace-pre-wrap leading-relaxed">{doc.code}</pre>
                </div>

                {executionOutput && (
                  <div className="p-4 bg-slate-900 border-t border-slate-800 font-mono text-xs text-emerald-400 max-h-48 overflow-y-auto">
                    <div className="flex items-center justify-between pb-1 border-b border-slate-800 mb-2 text-slate-400 text-[10px]">
                      <span>EXECUTION RESULT</span>
                      <button
                        type="button"
                        onClick={() => setExecutionOutput(null)}
                        className="hover:text-white"
                      >
                        Clear
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap">{executionOutput}</pre>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 2. CODE EDITOR TAB */}
        {activeTab === 'code' && (
          <div className="w-full h-full flex flex-col bg-slate-950 text-slate-100">
            <div className="p-2.5 px-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold uppercase text-indigo-400">{doc.language}</span>
                <span>•</span>
                <span>{doc.code.split('\n').length} lines</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>{lang === 'ug' ? 'ئىجرا قىلىپ كۆرۈش' : 'Run Preview'}</span>
                </button>
              </div>
            </div>
            <textarea
              value={doc.code}
              onChange={(e) => {
                onUpdateDoc({
                  ...doc,
                  code: e.target.value,
                  updatedAt: new Date().toLocaleTimeString(),
                });
              }}
              spellCheck={false}
              className="flex-1 w-full p-4 font-mono text-xs sm:text-sm bg-slate-950 text-slate-200 resize-none focus:outline-hidden leading-relaxed"
            />
          </div>
        )}

        {/* 3. CONSOLE LOGS TAB */}
        {activeTab === 'console' && (
          <div className="w-full h-full flex flex-col bg-slate-950 text-slate-200 font-mono text-xs">
            <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <span className="font-bold">Sandbox Console Output</span>
              </div>
              <button
                type="button"
                onClick={() => setLogs([])}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 transition-colors cursor-pointer"
              >
                Clear Logs
              </button>
            </div>
            <div className="flex-1 p-4 overflow-y-auto space-y-1.5">
              {logs.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-600">
                  Static previews do not execute scripts. Use the separate local JavaScript runner to test logic.
                </div>
              ) : (
                logs.map((log, index) => (
                  <div
                    key={index}
                    className="p-1.5 rounded bg-slate-900/60 border border-slate-800/80 leading-relaxed"
                  >
                    {log}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* GitHub Push Modal */}
      <GitHubExportModal
        isOpen={isGitHubModalOpen}
        onClose={() => setIsGitHubModalOpen(false)}
        code={doc.code}
        language={doc.language}
        suggestedFilename={doc.title}
        lang={lang}
      />
    </div>
  );
};
