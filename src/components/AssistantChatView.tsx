import { canSendChatMessage, CHAT_FILE_BYTES, supportedChatMedia } from '../utils/chatRequest';
import { boundedAttachmentText, CHAT_ATTACHMENT_COUNT, credentialAttachmentPath, containsLikelyCredential, skipProjectEntry } from '../utils/attachmentPolicy';
import { privacyCopy } from '../data/privacyCopy';
import { accountStorage } from '../accountVault';
import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Sparkles,
  Bot,
  User,
  Trash2,
  Download,
  Copy,
  Check,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Paperclip,
  Image as ImageIcon,
  FileText,
  X,
  Eye,
  Radio,
  FileCode,
  FileSpreadsheet,
  File,
  Maximize2,
  StopCircle,
  Play,
  SquareCode,
  LayoutTemplate,
  Plus,
  Search,
  Pin,
  PinOff,
  Edit3,
  MessageSquare,
  Clock,
  FileDown,
  FolderArchive,
  CheckCircle2,
  Menu,
  Folder,
  FolderGit2,
  SquarePen,
  MoreVertical,
  MoreHorizontal,
  ChevronDown,
  ChevronUp,
  AudioLines,
  SlidersHorizontal,
  Settings,
  Upload,
  Camera,
  HardDrive,
  FolderPlus,
  FolderOpen,
  FolderCheck,
  Video,
  Music,
  Archive,
  Zap,
  Ban,
  Loader2,
  Github,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { AppLanguage, ChatMessage, ChatAttachment, AssistantPersona, ChatSession, NoteItem } from '../types';
import { LOCALIZED_PERSONAS } from '../data/localizedData';
import { TRANSLATIONS } from '../data/translations';
import { LiveCanvasSandbox, CanvasDocument } from './LiveCanvasSandbox';
import { GitHubExportModal } from './GitHubExportModal';
import { ModelSelectorModal } from './ModelSelectorModal';
import { GoogleDriveModal } from './GoogleDriveModal';
import { getGeminiModelById, DEFAULT_GEMINI_MODEL_ID } from '../data/geminiModels';
import { GeminiSideDrawer } from './GeminiSideDrawer';
import {
  speakTextAi,
  speechPlaybackMessage,
  playReadyLabel,
  stopSpeakingAi,
  startVoiceRecorder,
  transcribeVoiceAudio,
  voiceInputErrorMessage,
  MAX_VOICE_SECONDS,
  type VoiceRecorder,
} from '../utils/aiVoiceService';
import { latinOrPinyinToUyghurArabic } from '../utils/UyghurScriptConverter';

const chatScreenCopy = {
  ug: { persona: 'ياردەمچى رولى', history: 'سۆھبەت تارىخى', newChat: 'يېڭى سۆھبەت', more: 'باشقا تاللاشلار', menu: 'سۆھبەت قوراللىرى', offline: 'مۇلازىمېتىرغا ئۇلانمىدى.', messages: 'سۆھبەت ئۇچۇرلىرى', greeting: 'سىزگە قانداق ياردەم بېرەي؟', composer: 'ئۇچۇرىڭىزنى يېزىڭ…' },
  en: { persona: 'Assistant role', history: 'Chat history', newChat: 'New chat', more: 'More options', menu: 'Chat tools', offline: 'The server is unavailable.', messages: 'Chat messages', greeting: 'How can I help?', composer: 'Write a message…' },
  tr: { persona: 'Asistan rolü', history: 'Sohbet geçmişi', newChat: 'Yeni sohbet', more: 'Diğer seçenekler', menu: 'Sohbet araçları', offline: 'Sunucuya bağlanılamadı.', messages: 'Sohbet mesajları', greeting: 'Nasıl yardımcı olabilirim?', composer: 'Bir mesaj yazın…' },
  ar: { persona: 'دور المساعد', history: 'سجل المحادثات', newChat: 'محادثة جديدة', more: 'المزيد من الخيارات', menu: 'أدوات المحادثة', offline: 'تعذر الاتصال بالخادم.', messages: 'رسائل المحادثة', greeting: 'كيف يمكنني مساعدتك؟', composer: 'اكتب رسالة…' },
} as const;

interface AssistantChatViewProps {
  lang: AppLanguage;
  messages: ChatMessage[];
  chatSessions?: ChatSession[];
  activeSessionId?: string;
  selectedModelId?: string;
  onSelectModel?: (modelId: string) => void;
  onSendMessage: (text: string, personaId: string, attachments?: ChatAttachment[], modelId?: string) => void;
  onCreateNewSession?: () => void;
  onSelectSession?: (sessionId: string) => void;
  onDeleteSession?: (sessionId: string) => void;
  onRenameSession?: (sessionId: string, newTitle: string) => void;
  onTogglePinSession?: (sessionId: string) => void;
  onClearAllSessions?: () => void;
  isLoading: boolean;
  onOpenVoiceModal?: () => void;
  notes?: NoteItem[];
  onSaveNote?: (note: NoteItem) => void;
  onDeleteNote?: (id:string)=>void;
}

export const AssistantChatView: React.FC<AssistantChatViewProps> = ({
  lang,
  messages,
  chatSessions = [],
  activeSessionId,
  selectedModelId,
  onSelectModel,
  onSendMessage,
  onCreateNewSession,
  onSelectSession,
  onDeleteSession,
  onRenameSession,
  onTogglePinSession,
  onClearAllSessions,
  isLoading,
  onOpenVoiceModal,
  notes,
  onSaveNote,
  onDeleteNote,
}) => {
  const isRTL = lang === 'ug' || lang === 'ar';
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  const [input, setInput] = useState('');
  const chatCopy = chatScreenCopy[lang];
  const [personaOverride, setPersonaOverride] = useState<{sessionId?: string; id: string}>();
  const requestedPersona = personaOverride?.sessionId === activeSessionId
    ? personaOverride?.id : chatSessions.find(s => s.id === activeSessionId)?.personaId;
  const selectedPersonaId = LOCALIZED_PERSONAS.find(p => p.id === requestedPersona)?.id ?? LOCALIZED_PERSONAS[0].id;
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [speakingMsgIdx, setSpeakingMsgIdx] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [attachmentNotice,setAttachmentNotice]=useState<{protected?:boolean;limited?:boolean}>({});
  const attachmentReadBusy=useRef(false);
  const currentAttachmentSession=useRef(activeSessionId);
  currentAttachmentSession.current=activeSessionId;
  const warnAttachment=(kind:'protected'|'limited')=>setAttachmentNotice(prev=>({...prev,[kind]:true}));
  const privacy = privacyCopy[lang];
  // Bind approval to the exact file list: adding or removing files requires re-confirmation.
  const attachmentKey = JSON.stringify(attachments.map(file => file.id));
  const [approvedAttachmentKey, setApprovedAttachmentKey] = useState<string | null>(null);
  const attachmentsApproved = attachments.length === 0 || approvedAttachmentKey === attachmentKey;
  useEffect(() => { setApprovedAttachmentKey(null); }, [attachmentKey, activeSessionId]);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [previewImageModal, setPreviewImageModal] = useState<string | null>(null);

  // Gemini Model Selector State
  const [isModelSelectorOpen, setIsModelSelectorOpen] = useState(false);
  const activeModelId = selectedModelId || DEFAULT_GEMINI_MODEL_ID;
  const currentModelInfo = getGeminiModelById(activeModelId);

  // Check only website reachability/configuration, never probe a paid AI model.
  const [connection,setConnection]=useState<'checking'|'ready'|'offline'|'unreachable'|'unconfigured'>('checking');
  useEffect(()=>{
    let active=true;let request:AbortController|undefined;let timer:number|undefined;
    const isOffline=()=>navigator.onLine===false;
    const check=async()=>{
      if(document.visibilityState==='hidden'||request)return;
      if(isOffline()){setConnection('offline');return;}
      const controller=new AbortController();request=controller;
      const deadline=window.setTimeout(()=>controller.abort(),5000);
      try{
        const response=await fetch('/api/health',{cache:'no-store',signal:controller.signal});
        const data=response.ok?await response.json():null;
        if(active&&request===controller&&!controller.signal.aborted)setConnection(data?.status==='ok'?(data.hasApiKey===false?'unconfigured':'ready'):'unreachable');
      }catch{if(active&&request===controller)setConnection(isOffline()?'offline':'unreachable');}
      finally{window.clearTimeout(deadline);if(request===controller)request=undefined;}
    };
    const disconnect=()=>{request?.abort();request=undefined;setConnection('offline');};
    const reconnect=()=>void check();
    const visibility=()=>{if(document.visibilityState==='visible')void check();};
    void check();timer=window.setInterval(check,60000);
    window.addEventListener('online',reconnect);window.addEventListener('offline',disconnect);document.addEventListener('visibilitychange',visibility);
    return()=>{active=false;request?.abort();window.clearInterval(timer);window.removeEventListener('online',reconnect);window.removeEventListener('offline',disconnect);document.removeEventListener('visibilitychange',visibility);};
  },[]);

  // Attachment Menu (+) & Google Drive State
  const [isAttachMenuOpen, setIsAttachMenuOpen] = useState(false);
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const attachMenuRef = useRef<HTMLDivElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Gemini Side Drawer State (matching user's photo: 3-line menu button -> Gemini menu)
  const [isGeminiDrawerOpen, setIsGeminiDrawerOpen] = useState(false);

  // Workspace / Project Selector State
  // The 6 initial dummy items (tor, ئەقلىي ياردەمچى, qutluq-bazaar-server, qutluq-bazaar 8-19, brave-goodall, يېڭى) are removed per user request.
  const REMOVED_PROJECT_NAMES = new Set([
    'tor',
    'ئەقلىي ياردەمچى',
    'qutluq-bazaar-server',
    'qutluq-bazaar 8-19',
    'brave-goodall',
    'يېڭى',
    'yengi',
  ]);

  const [userProjects, setUserProjects] = useState<string[]>(() => {
    try {
      const saved = accountStorage.getItem('gemini_user_projects');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter((p) => typeof p === 'string' && !REMOVED_PROJECT_NAMES.has(p));
          return cleaned;
        }
      }
    } catch (e) {
      // ignore
    }
    return [];
  });

  const [selectedProject, setSelectedProject] = useState<string>(() => {
    const saved = accountStorage.getItem('gemini_selected_project');
    if (saved && !REMOVED_PROJECT_NAMES.has(saved) && saved !== 'No Project') {
      return saved;
    }
    return 'No Project';
  });

  const [isProjectMenuOpen, setIsProjectMenuOpen] = useState(false);
  const [projectSearchQuery, setProjectSearchQuery] = useState('');
  const [isCreatingNewFolder, setIsCreatingNewFolder] = useState(false);
  const [newFolderNameInput, setNewFolderNameInput] = useState('');
  const projectMenuRef = useRef<HTMLDivElement>(null);
  const projectSearchInputRef = useRef<HTMLInputElement>(null);
  const projectFolderInputRef = useRef<HTMLInputElement>(null);
  const projectFilesInputRef = useRef<HTMLInputElement>(null);

  const handleSelectProject = (projectName: string) => {
    setSelectedProject(projectName);
    accountStorage.setItem('gemini_selected_project', projectName);
    setIsProjectMenuOpen(false);
    setProjectSearchQuery('');
    setIsCreatingNewFolder(false);
  };

  const handleDeleteProject = (projectName: string) => {
    const updated = userProjects.filter((p) => p !== projectName);
    setUserProjects(updated);
    accountStorage.setItem('gemini_user_projects', JSON.stringify(updated));
    if (selectedProject === projectName) {
      handleSelectProject('No Project');
    }
  };

  const handleAddNewFolder = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (!userProjects.includes(trimmed)) {
      const updated = [trimmed, ...userProjects];
      setUserProjects(updated);
      accountStorage.setItem('gemini_user_projects', JSON.stringify(updated));
    }
    handleSelectProject(trimmed);
    setNewFolderNameInput('');
    setIsCreatingNewFolder(false);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        attachMenuRef.current &&
        !attachMenuRef.current.contains(e.target as Node)
      ) {
        setIsAttachMenuOpen(false);
      }
      if (
        projectMenuRef.current &&
        !projectMenuRef.current.contains(e.target as Node)
      ) {
        setIsProjectMenuOpen(false);
        setIsCreatingNewFolder(false);
      }
    };
    if (isAttachMenuOpen || isProjectMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isAttachMenuOpen, isProjectMenuOpen]);

  // Chat History & Session Management State
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  useEffect(() => {
    if (!isHistoryOpen) return;
    document.getElementById('close-chatgpt-drawer-btn')?.focus();
  }, [isHistoryOpen]);
  const [searchHistory, setSearchHistory] = useState('');
  const [isDrawerSearchActive, setIsDrawerSearchActive] = useState(false);
  const [showAllRecent, setShowAllRecent] = useState(false);
  const [activeItemMenuId, setActiveItemMenuId] = useState<string | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [autoTTS, setAutoTTS] = useState<boolean>(() => {
    return accountStorage.getItem('assistant_auto_tts') === 'true';
  });
  const [isCanvasOpen, setIsCanvasOpen] = useState<boolean>(false);
  const [canvasDoc, setCanvasDoc] = useState<CanvasDocument | null>(null);
  const [gitHubExportData, setGitHubExportData] = useState<{ code: string; language: string; filename: string } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<any>(null);

  const [isTranscribingVoice, setIsTranscribingVoice] = useState(false);
  const [isStartingVoice, setIsStartingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [chatInputError,setChatInputError]=useState(false);
  const voiceRecorderRef = useRef<VoiceRecorder | null>(null);
  const voiceOperationRef = useRef<AbortController | null>(null);
  const voiceStageRef = useRef<'idle'|'starting'|'recording'|'transcribing'>('idle');
  const activeTtsStopRef = useRef<(() => void) | null>(null);
  const ttsGenerationRef=useRef(0);
  const [readyTts,setReadyTts]=useState<{idx:number;play:()=>void}|null>(null);

  const filteredSessions = chatSessions.filter((s) => {
    if (!searchHistory.trim()) return true;
    const q = searchHistory.toLowerCase();
    const matchTitle = s.title.toLowerCase().includes(q);
    const matchContent = s.messages.some((m) => m.content.toLowerCase().includes(q));
    return matchTitle || matchContent;
  });

  const pinnedSessions = filteredSessions.filter((s) => s.pinned);
  const unpinnedSessions = filteredSessions.filter((s) => !s.pinned);

  // Helper to open any code block in the Live Canvas
  const handleOpenInCanvas = (code: string, language: string, title?: string) => {
    const cleanLang = (language || 'html').replace(/^language-/, '').toLowerCase();
    let docType: 'web' | 'markdown' | 'code' | 'json' = 'code';
    if (['html', 'htm', 'react', 'jsx', 'tsx', 'svg', 'vue'].includes(cleanLang)) {
      docType = 'web';
    } else if (['md', 'markdown'].includes(cleanLang)) {
      docType = 'markdown';
    } else if (['json'].includes(cleanLang)) {
      docType = 'json';
    }

    setCanvasDoc({
      id: `doc-${Date.now()}`,
      title: title || `${cleanLang.toUpperCase()} ${lang === 'ug' ? 'پروگراممىسى' : 'Snippet'}`,
      language: cleanLang,
      code: code.trim(),
      type: docType,
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    setIsCanvasOpen(true);
  };

  const handleStartRename = (session: ChatSession, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingSessionId(session.id);
    setEditingTitle(session.title);
  };

  const handleSaveRename = (sessionId: string, e?: React.FormEvent | React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (editingTitle.trim() && onRenameSession) {
      onRenameSession(sessionId, editingTitle.trim());
    }
    setEditingSessionId(null);
    setEditingTitle('');
  };

  const handleCancelRename = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingSessionId(null);
    setEditingTitle('');
  };

  const handleExportAllSessionsJSON = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      totalSessions: chatSessions.length,
      sessions: chatSessions,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `All-AI-Chat-History-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatSessionTime = (iso: string) => {
    try {
      const d = new Date(iso);
      const now = new Date();
      const isToday = d.toDateString() === now.toDateString();
      if (isToday) {
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  const renderSessionCard = (session: ChatSession) => {
    const isActive = session.id === activeSessionId;
    const isEditing = editingSessionId === session.id;
    const isConfirmingDelete = confirmDeleteId === session.id;
    const lastMsg = session.messages[session.messages.length - 1];
    const previewText = lastMsg ? lastMsg.content.slice(0, 75) : '';

    return (
      <div
        key={session.id}
        onClick={() => {
          if (!isEditing && onSelectSession) {
            onSelectSession(session.id);
            setIsHistoryOpen(false);
          }
        }}
        className={`group p-3 rounded-2xl border transition-all cursor-pointer relative ${
          isActive
            ? 'bg-indigo-50/90 dark:bg-indigo-950/60 border-indigo-500/80 shadow-xs ring-1 ring-indigo-500/50'
            : 'bg-white dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800'
        }`}
      >
        {/* Editing Inline Form */}
        {isEditing ? (
          <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
            <input
              type="text"
              autoFocus
              value={editingTitle}
              onChange={(e) => setEditingTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveRename(session.id, e);
                if (e.key === 'Escape') handleCancelRename();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-slate-900 border border-indigo-500 focus:outline-none text-slate-900 dark:text-slate-100 font-semibold"
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={(e) => handleCancelRename(e)}
                className="px-2 py-1 rounded-md text-[11px] text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                {lang === 'ug' ? 'بىكار قىلىش' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={(e) => handleSaveRename(session.id, e)}
                className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-indigo-600 text-white hover:bg-indigo-500 flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3 h-3" />
                <span>{lang === 'ug' ? 'ساقلاش' : 'Save'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            {/* Title & Active / Pin Status */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                {isActive && (
                  <span className="w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400 shrink-0" />
                )}
                <h4
                  className={`text-xs sm:text-sm font-semibold truncate ${
                    isActive
                      ? 'text-indigo-950 dark:text-indigo-200'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                  title={session.title}
                >
                  {session.title}
                </h4>
              </div>

              {/* Action Buttons */}
              <div
                className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Pin/Unpin */}
                {onTogglePinSession && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePinSession(session.id);
                    }}
                    className={`p-1 rounded-md transition-colors cursor-pointer ${
                      session.pinned
                        ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                    title={
                      session.pinned
                        ? lang === 'ug'
                          ? 'سانجىشنى بىكار قىلىش'
                          : 'Unpin'
                        : lang === 'ug'
                        ? 'مۇھىم دەپ سانجىش'
                        : 'Pin'
                    }
                  >
                    {session.pinned ? (
                      <PinOff className="w-3.5 h-3.5" />
                    ) : (
                      <Pin className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}

                {/* Rename */}
                {onRenameSession && (
                  <button
                    onClick={(e) => handleStartRename(session, e)}
                    className="p-1 rounded-md text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors cursor-pointer"
                    title={lang === 'ug' ? 'تېمىسىنى ئۆزگەرتىش' : 'Rename'}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}

                {/* Delete */}
                {onDeleteSession && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDeleteId(session.id);
                    }}
                    className="p-1 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                    title={lang === 'ug' ? 'سۆھبەتنى ئۆچۈرۈش' : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Message Preview Snippet */}
            {previewText && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 break-words">
                {previewText}
              </p>
            )}

            {/* Footer Row: Timestamp & Message Count */}
            <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500 pt-1">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatSessionTime(session.updatedAt || session.createdAt)}
              </span>

              <span className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700/60 font-medium">
                {session.messages.length}{' '}
                {lang === 'ug'
                  ? 'ئالماشتۇرۇش'
                  : lang === 'tr'
                  ? 'mesaj'
                  : lang === 'ar'
                  ? 'رسالة'
                  : 'msgs'}
              </span>
            </div>

            {/* Inline Confirm Delete Confirmation */}
            {isConfirmingDelete && (
              <div
                className="mt-2 p-2 rounded-xl bg-red-50 dark:bg-red-950/80 border border-red-200 dark:border-red-900/60 flex items-center justify-between gap-2 animate-in fade-in duration-150"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="text-[11px] font-medium text-red-700 dark:text-red-300">
                  {lang === 'ug' ? 'ئۆچۈرەمسىز؟' : 'Delete chat?'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDeleteId(null);
                    }}
                    className="px-2 py-0.5 rounded text-[10px] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {lang === 'ug' ? 'ياق' : 'No'}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onDeleteSession) onDeleteSession(session.id);
                      setConfirmDeleteId(null);
                    }}
                    className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-600 text-white hover:bg-red-500 cursor-pointer"
                  >
                    {lang === 'ug' ? 'ھەئە' : 'Yes'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // Auto-scroll to bottom of messages
  useEffect(() => {
    const scroller = messagesEndRef.current?.parentElement;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }, [messages, isLoading, attachments]);

  // Adjust textarea height dynamically (grow down, never sideways)
  const adjustTextareaHeight = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const scrollH = textareaRef.current.scrollHeight;
      const targetH = Math.min(Math.max(scrollH, 44), 220);
      textareaRef.current.style.height = `${targetH}px`;
    }
  };

  useEffect(() => {
    adjustTextareaHeight();
  }, [input]);

  // Auto-speak new assistant message if autoTTS is enabled
  useEffect(() => {
    if (autoTTS && !isLoading && messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg.role === 'model' && lastMsg.content) {
        handleSpeakMessage(lastMsg.content, messages.length - 1);
      }
    }
  }, [messages, isLoading, autoTTS]);

  const cancelVoice = (updateUi = true) => {
    voiceOperationRef.current?.abort();
    voiceOperationRef.current = null;
    voiceRecorderRef.current?.cancel();
    voiceRecorderRef.current = null;
    voiceStageRef.current = 'idle';
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    if(updateUi){setIsStartingVoice(false);setIsRecording(false);setIsTranscribingVoice(false);setRecordingSeconds(0);setVoiceError('');}
  };
  // A recording belongs only to its original session and language.
  useEffect(()=>{
    cancelVoice();
    setReadyTts(null);setSpeakingMsgIdx(null);
    return ()=>{cancelVoice(false);ttsGenerationRef.current++;activeTtsStopRef.current=null;stopSpeakingAi();};
  },[activeSessionId,lang]);
  useEffect(() => () => {
    if (activeTtsStopRef.current) activeTtsStopRef.current();
    stopSpeakingAi();
  }, []);

  const startRecordingSession = async () => {
    if(voiceStageRef.current!=='idle')return;
    const controller=new AbortController();
    voiceOperationRef.current=controller;
    voiceStageRef.current='starting';
    setIsStartingVoice(true);setVoiceError('');
    try {
      if (activeTtsStopRef.current) {activeTtsStopRef.current();activeTtsStopRef.current=null;}
      ttsGenerationRef.current++;stopSpeakingAi();setReadyTts(null);setSpeakingMsgIdx(null);
      const recorder=await startVoiceRecorder({signal:controller.signal,onError:error=>{
        if(voiceOperationRef.current!==controller)return;
        cancelVoice();setVoiceError(voiceInputErrorMessage(error,lang));
      }});
      if(voiceOperationRef.current!==controller||controller.signal.aborted){recorder.cancel();return;}
      voiceRecorderRef.current=recorder;
      voiceStageRef.current='recording';
      setIsStartingVoice(false);setIsRecording(true);setRecordingSeconds(0);
      let seconds=0;
      timerRef.current=setInterval(()=>{
        seconds++;setRecordingSeconds(seconds);
        if(seconds>=MAX_VOICE_SECONDS)void stopRecordingSession();
      },1000);
    } catch (error) {
      if(voiceOperationRef.current!==controller)return;
      cancelVoice();setVoiceError(voiceInputErrorMessage(error,lang));
    }
  };

  const stopRecordingSession = async () => {
    const recorder=voiceRecorderRef.current;
    const controller=voiceOperationRef.current;
    if(!recorder||!controller||voiceStageRef.current!=='recording')return;
    voiceStageRef.current='transcribing';
    if(timerRef.current)clearInterval(timerRef.current);timerRef.current=null;
    setIsRecording(false);setIsTranscribingVoice(true);
    try{
      const {base64,mimeType}=await recorder.stop();
      if(voiceOperationRef.current!==controller||controller.signal.aborted)return;
      const transcribedText=await transcribeVoiceAudio(base64,mimeType,lang,controller.signal);
      if(voiceOperationRef.current!==controller||controller.signal.aborted)return;
      setInput(prev=>prev.trim()?prev.trim()+' '+transcribedText:transcribedText);
      textareaRef.current?.focus();
    }catch(error){
      if(voiceOperationRef.current!==controller||controller.signal.aborted)return;
      setVoiceError(voiceInputErrorMessage(error,lang,'transcription'));
    }finally{
      if(voiceOperationRef.current===controller){
        voiceOperationRef.current=null;voiceRecorderRef.current=null;voiceStageRef.current='idle';
        setIsTranscribingVoice(false);setRecordingSeconds(0);
      }
    }
  };

  const toggleRecording = () => {
    if(voiceStageRef.current==='recording')void stopRecordingSession();
    else if(voiceStageRef.current==='idle')void startRecordingSession();
  };

  // Text-To-Speech with natural Gemini AI voice and Uyghur pronunciation
  const handleSpeakMessage = async (text: string, idx: number) => {
    if (speakingMsgIdx === idx) {
      if (activeTtsStopRef.current) {
        activeTtsStopRef.current();
        activeTtsStopRef.current = null;
      }
      ttsGenerationRef.current++;stopSpeakingAi();
      setReadyTts(null);setSpeakingMsgIdx(null);
      return;
    }

    if (activeTtsStopRef.current) {
      activeTtsStopRef.current();
      activeTtsStopRef.current = null;
    }
    stopSpeakingAi();

    const generation=++ttsGenerationRef.current;
    const active=()=>ttsGenerationRef.current===generation;
    setReadyTts(null);setVoiceError('');
    const playbackError = {ug:'ئاۋازلىق ئوقۇشنى قويغىلى بولمىدى. كېيىن قايتا سىناڭ؛ تېكىستلىك جاۋاب ساقلىنىدۇ.',en:'Read-aloud audio is unavailable. Try again later; the written answer is unchanged.',tr:'Sesli okuma kullanılamıyor. Daha sonra tekrar deneyin.',ar:'تعذر تشغيل القراءة الصوتية. حاول مرة أخرى لاحقًا.'}[lang];
    try {
      const stopFn = await speakTextAi(text, lang, {
        voice:'Algieba',
        onStart: () => {if(active()){setReadyTts(null);setSpeakingMsgIdx(idx);}},
        onEnd: () => {if(active()){setReadyTts(null);setSpeakingMsgIdx(null);}},
        onPlaybackRequired: play => {if(active()){setSpeakingMsgIdx(null);setReadyTts({idx,play});}},
        onError: error => {if(active()){setReadyTts(null);setSpeakingMsgIdx(null);setVoiceError(speechPlaybackMessage(error,lang,playbackError));}},
      });
      if(active())activeTtsStopRef.current = stopFn;
    } catch (err) {
      console.error('Speech error:', err);
      if(active()){setReadyTts(null);setSpeakingMsgIdx(null);setVoiceError(playbackError);}
    }
  };

  // File Upload Handlers (Multimodal: Images, Video, Audio, Archives, Code & Docs)
  const handleFiles = async (files: FileList | File[]) => {
    if(attachmentReadBusy.current){warnAttachment('limited');return;}
    attachmentReadBusy.current=true;
    const session=activeSessionId;
    const newAttachments: ChatAttachment[] = [];
    // Inputs are reset by their change handlers; snapshot only the bounded candidate list.
    const scanTruncated=files.length>500;
    const candidates=Array.from({length:Math.min(files.length,500)},(_,index)=>files[index]);
    let limited=false,protectedFile=false;
    const append=(attachment:ChatAttachment)=>{
      if(credentialAttachmentPath(attachment.name)||containsLikelyCredential(attachment.name)||containsLikelyCredential(attachment.textContent||'')){protectedFile=true;return;}
      if(!canSendChatMessage(input,[...attachments,...newAttachments,attachment])){limited=true;return;}
      newAttachments.push(attachment);
    };
    try {
    // Do not create a giant array or read everything before applying the budget.
    for(const file of candidates){
      if(limited||currentAttachmentSession.current!==session||attachments.length+newAttachments.length>=CHAT_ATTACHMENT_COUNT){limited=true;break;}
      if(credentialAttachmentPath(file.webkitRelativePath||file.name)){protectedFile=true;continue;}
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const isImg =
        file.type.startsWith('image/') ||
        ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp', 'ico', 'tiff'].includes(ext);

      const isVideo =
        file.type.startsWith('video/') ||
        ['mp4', 'webm', 'mkv', 'avi', 'mov', 'flv', 'wmv', 'm4v', '3gp'].includes(ext);

      const isAudio =
        file.type.startsWith('audio/') ||
        ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'wma', 'opus'].includes(ext);

      const isArchive =
        ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'iso', 'xz'].includes(ext) ||
        file.type.includes('zip') ||
        file.type.includes('compressed') ||
        file.type.includes('tar');

      const isPdf = file.type === 'application/pdf' || ext === 'pdf';

      const isText =
        file.type.startsWith('text/') ||
        [
          'txt', 'md', 'markdown', 'json', 'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs',
          'py', 'html', 'htm', 'css', 'scss', 'sass', 'less', 'sql', 'csv', 'tsv',
          'xml', 'yaml', 'yml', 'env', 'sh', 'bash', 'ps1', 'bat', 'cmd', 'c',
          'cpp', 'h', 'hpp', 'cs', 'java', 'go', 'rs', 'php', 'rb', 'swift', 'kt',
          'dart', 'toml', 'ini', 'cfg', 'conf', 'log', 'gitignore', 'dockerfile'
        ].includes(ext);

      let mimeType = file.type;
      if (!mimeType || mimeType === 'application/octet-stream') {
        if (isImg) mimeType = `image/${ext === 'jpg' ? 'jpeg' : (ext === 'svg' ? 'svg+xml' : ext)}`;
        else if (isVideo) mimeType = `video/${ext === 'mov' ? 'quicktime' : ext}`;
        else if (isAudio) mimeType = `audio/${ext === 'mp3' ? 'mpeg' : ext}`;
        else if (isArchive) mimeType = ext === 'zip' ? 'application/zip' : 'application/x-zip-compressed';
        else if (isPdf) mimeType = 'application/pdf';
        else if (isText) mimeType = ext === 'json' ? 'application/json' : 'text/plain';
        else mimeType = 'application/octet-stream';
      }

      let attachmentType: 'image' | 'video' | 'audio' | 'archive' | 'file' = 'file';
      if (isImg) attachmentType = 'image';
      else if (isVideo) attachmentType = 'video';
      else if (isAudio) attachmentType = 'audio';
      else if (isArchive) attachmentType = 'archive';

      // 1. Text or code files: Read text content so AI can understand code & docs
      if (isText && file.size < 2 * 1024 * 1024) {
        try {
          const textContent = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve((reader.result as string) || '');
            reader.onerror = () => resolve('');
            reader.readAsText(file.slice(0,240_000));
          });
          append({
            id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            name: file.name,
            type: 'file',
            mimeType,
            size: file.size,
            textContent: textContent ? boundedAttachmentText((file.size>240_000?'[Only an excerpt of this attachment is supplied.]\n':'')+textContent) : '[Attachment text is unavailable.]',
          });
          continue;
        } catch {
          // fall through to dataUrl
        }
      }

      // 2. Only supported media within the actual request budget. Other files retain metadata.
      if (file.size <= CHAT_FILE_BYTES && supportedChatMedia(mimeType)) {
        try {
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve((reader.result as string) || '');
            reader.onerror = () => resolve('');
            reader.readAsDataURL(file);
          });
          const base64Data = dataUrl.split(',')[1] || '';
          if(!base64Data)throw Error('Unreadable file');

          append({
            id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            name: file.name,
            type: attachmentType,
            mimeType,
            size: file.size,
            dataUrl,
            base64Data,
          });
        } catch (err) {
          console.warn('Cannot read attachment');
          append({
            id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            name: file.name,
            type: attachmentType,
            mimeType,
            size: file.size,
          });
        }
      } else {
        // Large file indicator
        append({
          id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          name: file.name,
          type: attachmentType,
          mimeType,
          size: file.size,
          textContent: '[Attachment content unavailable: unsupported format or file exceeds 2.6 MB. Only its name is supplied.]',
        });
      }
    }

    if(currentAttachmentSession.current===session){
      // A simultaneous attachment action cannot overrun the count or request budget.
      setAttachments(prev=>{
        const result=[...prev];
        for(const attachment of newAttachments){
          if(result.length<CHAT_ATTACHMENT_COUNT&&canSendChatMessage(input,[...result,attachment]))result.push(attachment);
        }
        return result;
      });
      if(protectedFile)warnAttachment('protected');
      if(limited||scanTruncated)warnAttachment('limited');
    }
    } finally {attachmentReadBusy.current=false;}
  };

  // Folder & Directory Picker (Handles unzipped folders & project directories)
  const handleOpenProjectDirectory = async () => {
    setIsProjectMenuOpen(false);
    setIsAttachMenuOpen(false);

    // Method 1: Modern File System Access API
    if (typeof window !== 'undefined' && typeof (window as any).showDirectoryPicker === 'function') {
      try {
        const dirHandle = await (window as any).showDirectoryPicker({
          mode: 'read',
        });
        if (!dirHandle) return;
        if(credentialAttachmentPath(dirHandle.name+'/placeholder')){warnAttachment('protected');return;}

        const folderName = dirHandle.name;
        if (folderName) {
          if (!userProjects.includes(folderName)) {
            const updated = [folderName, ...userProjects];
            setUserProjects(updated);
            accountStorage.setItem('gemini_user_projects', JSON.stringify(updated));
          }
          handleSelectProject(folderName);
        }

        const collectedFiles: File[] = [];
        const MAX_FILES = CHAT_ATTACHMENT_COUNT;
        let inspected=0,projectProtected=false,projectLimited=false;
        const scanDir = async (handle: any, currentPath = '', depth = 0) => {
          if (depth > 4 || collectedFiles.length >= MAX_FILES || inspected>=2000){projectLimited=true;return;}
          for await (const entry of handle.values()) {
            if (collectedFiles.length >= MAX_FILES || inspected++>=2000){projectLimited=true;break;}
            const name=entry.name;
            const rel=currentPath?`${currentPath}/${name}`:name;
            if(credentialAttachmentPath(rel+(entry.kind==='directory'?'/placeholder':''))){projectProtected=true;continue;}
            if(skipProjectEntry(rel))continue;
            if (entry.kind === 'file') {
              try {
                const file = await entry.getFile();
                const rel = currentPath ? `${currentPath}/${name}` : name;
                Object.defineProperty(file, 'webkitRelativePath', {
                  value: rel,
                  writable: true,
                  configurable: true,
                });
                collectedFiles.push(file);
              } catch (err) {
                console.warn('Could not read directory attachment');
              }
            } else if (entry.kind === 'directory') {
              await scanDir(entry, currentPath ? `${currentPath}/${name}` : name, depth + 1);
            }
          }
        };

        await scanDir(dirHandle);

        if (collectedFiles.length > 0) await handleFiles(collectedFiles);
        if(projectProtected)warnAttachment('protected');
        if(projectLimited)warnAttachment('limited');
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return; // User cancelled
        console.warn('Directory picker unavailable, trying file input fallback');
      }
    }

    // Method 2: Fallback to input with webkitdirectory
    if (projectFolderInputRef.current) {
      projectFolderInputRef.current.click();
    }
  };

  const handleProjectDirectorySelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const fileList = files;

    const first = fileList[0];
    const relPath = (first as any).webkitRelativePath || '';
    let folderName = 'Project';
    if (relPath.includes('/')) {
      folderName = relPath.split('/')[0];
    } else if (first.name) {
      folderName = first.name.replace(/\.[^/.]+$/, '');
    }

    if (folderName && !userProjects.includes(folderName)) {
      const updated = [folderName, ...userProjects];
      setUserProjects(updated);
      accountStorage.setItem('gemini_user_projects', JSON.stringify(updated));
    }
    handleSelectProject(folderName);

    const relevantFiles: File[]=[];
    let protectedFile=false,limited=false;
    for(let i=0;i<Math.min(fileList.length,2000);i++){
      const file=fileList[i],path=file.webkitRelativePath||file.name;
      if(credentialAttachmentPath(path)){protectedFile=true;continue;}
      if(skipProjectEntry(path))continue;
      if(relevantFiles.length>=CHAT_ATTACHMENT_COUNT){limited=true;break;}
      relevantFiles.push(file);
    }
    await handleFiles(relevantFiles);
    if(protectedFile)warnAttachment('protected');
    if(limited||fileList.length>2000)warnAttachment('limited');
    e.target.value = '';
  };

  const handleUniversalFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const fileList = files;

    const first = fileList[0];
    const projName = first.name.replace(/\.[^/.]+$/, '') || first.name;
    if (projName && !userProjects.includes(projName)) {
      const updated = [projName, ...userProjects];
      setUserProjects(updated);
      accountStorage.setItem('gemini_user_projects', JSON.stringify(updated));
    }
    handleSelectProject(projName);

    await handleFiles(fileList);
    e.target.value = '';
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
    setChatInputError(false);
  };

  // Submit Handler
  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if ((!input.trim() && attachments.length === 0) || isLoading || voiceStageRef.current!=='idle' || !attachmentsApproved) return;

    const rawText = input.trim();
    const finalPromptText = lang === 'ug' && rawText && !/[\u0600-\u06ff]/.test(rawText)
      ? latinOrPinyinToUyghurArabic(rawText)
      : rawText;

    if(!canSendChatMessage(finalPromptText,attachments)){setChatInputError(true);return;}
    setChatInputError(false);
    onSendMessage(
      finalPromptText || (attachments.length > 0 ? (lang === 'ug' ? 'قوشۇلغان ھۆججەت / رەسىمنى تەھلىل قىلىپ بەر' : 'Please analyze the attached file/image.') : ''),
      selectedPersonaId,
      attachments.length > 0 ? attachments : undefined,
      activeModelId
    );

    setInput('');
    setAttachments([]);
    setAttachmentNotice({});
    if (textareaRef.current) {
      textareaRef.current.style.height = '44px';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // Robust clipboard copy with fallback
  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    let success = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        success = true;
      } catch (err) {
        console.warn('Clipboard writeText failed, using fallback:', err);
      }
    }

    if (!success) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.top = '0';
        textarea.style.left = '0';
        textarea.style.width = '2em';
        textarea.style.height = '2em';
        textarea.style.padding = '0';
        textarea.style.border = 'none';
        textarea.style.outline = 'none';
        textarea.style.boxShadow = 'none';
        textarea.style.background = 'transparent';
        textarea.setAttribute('readonly', '');
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, textarea.value.length);
        success = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch (err) {
        console.error('Fallback execCommand copy failed:', err);
      }
    }
    return success;
  };

  const handleCopy = async (text: string, idx: number) => {
    await copyTextToClipboard(text);
    setCopiedIndex(idx);
    setTimeout(() => {
      setCopiedIndex((current) => (current === idx ? null : current));
    }, 2000);
  };

  const handleExportChat = () => {
    const formatted = messages
      .map(
        (m) =>
          `### ${m.role === 'user' ? 'User' : 'AI Assistant'} (${m.timestamp}):\n\n${m.content}\n`
      )
      .join('\n---\n\n');
    const blob = new Blob([formatted], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Assistant-Chat-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getFileIcon = (att: ChatAttachment) => {
    if (att.mimeType === 'application/google-drive' || att.driveUrl) {
      return <HardDrive className="w-4 h-4 text-emerald-500" />;
    }
    const ext = att.name.split('.').pop()?.toLowerCase() || '';
    if (att.type === 'image' || att.mimeType?.startsWith('image/')) {
      return <ImageIcon className="w-4 h-4 text-emerald-500" />;
    }
    if (
      att.type === 'video' ||
      att.mimeType?.startsWith('video/') ||
      ['mp4', 'webm', 'mkv', 'avi', 'mov', 'flv', 'wmv', 'm4v', '3gp'].includes(ext)
    ) {
      return <Video className="w-4 h-4 text-purple-500" />;
    }
    if (
      att.type === 'audio' ||
      att.mimeType?.startsWith('audio/') ||
      ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'wma'].includes(ext)
    ) {
      return <Music className="w-4 h-4 text-amber-500" />;
    }
    if (
      att.type === 'archive' ||
      ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'iso'].includes(ext) ||
      att.mimeType?.includes('zip') ||
      att.mimeType?.includes('compressed')
    ) {
      return <Archive className="w-4 h-4 text-amber-600" />;
    }
    if (att.name.endsWith('.pdf') || att.mimeType === 'application/pdf') {
      return <FileText className="w-4 h-4 text-rose-500" />;
    }
    if (
      [
        'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'py', 'json', 'sql', 'html',
        'htm', 'css', 'scss', 'sass', 'php', 'java', 'cpp', 'c', 'h', 'cs',
        'go', 'rs', 'swift', 'kt', 'dart', 'sh', 'bat', 'yml', 'yaml', 'xml', 'md'
      ].includes(ext)
    ) {
      return <FileCode className="w-4 h-4 text-indigo-500" />;
    }
    if (['csv', 'xlsx', 'xls'].includes(ext)) {
      return <FileSpreadsheet className="w-4 h-4 text-emerald-600" />;
    }
    return <File className="w-4 h-4 text-blue-500" />;
  };

  return (
    <div id="assistant-chat-container" className="chat-screen">
      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="*/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />



      {/* Chat and on-demand code preview */}
      <div className="chat-layout">
        {/* Main Chat Stream Container with Drag & Drop */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDraggingOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingOver(false);
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              handleFiles(e.dataTransfer.files);
            }
          }}
          className={`chat-window relative flex flex-col border-0 ${isDraggingOver ? 'ring-2 ring-inset ring-indigo-500' : ''}`}
        >
        <header className="chat-toolbar">
          <label className="chat-persona">
            <span className="sr-only">{chatCopy.persona}</span>
            <select value={selectedPersonaId} onChange={e => setPersonaOverride({sessionId: activeSessionId, id: e.target.value})}>
              {LOCALIZED_PERSONAS.map(persona => <option key={persona.id} value={persona.id}>
                {persona.name[lang] || persona.name.en}
              </option>)}
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </label>
          <div className="chat-toolbar-actions">
            <button type="button" id="header-history-drawer-btn" title={chatCopy.history} aria-label={chatCopy.history}
              onClick={() => setIsHistoryOpen(true)}><Clock size={18} aria-hidden="true" /><span>{chatCopy.history}</span></button>
            <button type="button" id="header-new-chat-btn" title={chatCopy.newChat} aria-label={chatCopy.newChat}
              onClick={() => {
                onCreateNewSession?.();
                setInput('');
                setAttachments([]);
              }}><SquarePen size={18} aria-hidden="true" /><span>{chatCopy.newChat}</span></button>
            <details className="chat-more" onKeyDown={e => {
              if (e.key !== 'Escape' || !e.currentTarget.open) return;
              e.currentTarget.open = false;
              e.currentTarget.querySelector('summary')?.focus();
            }}>
              <summary title={chatCopy.more} aria-label={chatCopy.more}><MoreHorizontal size={20} aria-hidden="true" /></summary>
              <div className="chat-more-actions" onClick={e => {
                const button = (e.target as HTMLElement).closest('button');
                if (!button || button.closest('[data-chat-project]')) return;
                const details = e.currentTarget.closest('details');
                if (details) {
                  details.open = false;
                  details.querySelector('summary')?.focus();
                }
              }}>
                <button type="button" onClick={() => setIsGeminiDrawerOpen(true)} className="chat-more-menu-button">
                  <Menu size={16} aria-hidden="true" />{chatCopy.menu}
                </button>
                            {/* Voice Mode */}
            {onOpenVoiceModal && (
              <button
                type="button"
                onClick={onOpenVoiceModal}
                className="px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer border border-indigo-100 dark:border-indigo-900/50"
                title={lang === 'ug' ? 'ئاۋازلىق پاراڭلىشىش ھالىتى' : 'Live Voice Mode'}
              >
                <Radio className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                <span>
                  {lang === 'ug' ? 'ئاۋازلىق پاراڭ' : lang === 'tr' ? 'Sesli Sohbet' : lang === 'ar' ? 'محادثة صوتية' : 'Voice Mode'}
                </span>
              </button>
            )}

            {/* Auto-TTS Mode Toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !autoTTS;
                setAutoTTS(next);
                accountStorage.setItem('assistant_auto_tts', String(next));
                if (!next) {
                  stopSpeakingAi();
                  setSpeakingMsgIdx(null);
                }
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border ${
                autoTTS
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-200/60 dark:border-slate-700/60'
              }`}
              title={
                lang === 'ug'
                  ? 'ئاپتوماتىك ئاۋاز چىقىرىپ ئوقۇش (Auto-Speech)'
                  : 'Auto Speech Response'
              }
            >
              {autoTTS ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-pulse" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span>
                {autoTTS
                  ? lang === 'ug'
                    ? 'ئاپتوماتىك ئاۋاز'
                    : 'Auto-Voice'
                  : lang === 'ug'
                  ? 'ئاۋازسىز'
                  : 'Voice Off'}
              </span>
            </button>

            {/* Export Chat */}
            <button
              type="button"
              onClick={handleExportChat}
              disabled={messages.length === 0}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 disabled:opacity-40 transition-colors cursor-pointer"
              title={t.exportChat}
            >
              <Download className="w-4 h-4" />
            </button>


                <div data-chat-project>              <div className="relative" ref={projectMenuRef}>
                <button
                  id="chat-select-project-btn"
                  type="button"
                  onClick={() => {
                    setIsProjectMenuOpen(!isProjectMenuOpen);
                    setTimeout(() => projectSearchInputRef.current?.focus(), 50);
                  }}
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors cursor-pointer"
                  title="Select Project"
                >
                  <Folder className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                  <span className="font-medium max-w-[150px] truncate">
                    {selectedProject && selectedProject !== 'No Project'
                      ? selectedProject
                      : lang === 'ug'
                      ? 'تۈر تاللاش'
                      : 'Select Project'}
                  </span>
                  <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${isProjectMenuOpen ? 'rotate-180 text-indigo-500' : ''}`} />
                </button>

                {/* Dropdown Popover matching photo_2026-09-12_10-59-50 (2).jpg */}
                {isProjectMenuOpen && (
                  <div
                    id="chat-select-project-popover"
                    className={`mt-1 w-full p-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl backdrop-blur-md space-y-1 animate-in fade-in zoom-in-95 duration-150`}
                    style={{ direction: isRTL ? 'rtl' : 'ltr' }}
                  >
                    {/* Top Label: Select Project Ctrl+: */}
                    <div className="px-2 py-1 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 font-medium select-none">
                      <span>{lang === 'ug' ? 'تۈر تاللاش' : 'Select Project'}</span>
                      <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                        Ctrl+:
                      </span>
                    </div>

                    {/* Search Input Box */}
                    <div className="p-0.5">
                      <div className="relative flex items-center">
                        <Search className={`w-3.5 h-3.5 absolute ${isRTL ? 'right-2.5' : 'left-2.5'} text-slate-400 pointer-events-none`} />
                        <input
                          ref={projectSearchInputRef}
                          type="text"
                          value={projectSearchQuery}
                          onChange={(e) => setProjectSearchQuery(e.target.value)}
                          placeholder={lang === 'ug' ? 'ئىزدەش...' : 'Search...'}
                          className={`w-full ${isRTL ? 'pr-8 pl-7 text-right' : 'pl-8 pr-7 text-left'} py-1.5 text-xs rounded-lg bg-slate-100/90 dark:bg-slate-800/90 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-300 dark:focus:ring-slate-600 border border-transparent`}
                        />
                        {projectSearchQuery && (
                          <button
                            type="button"
                            onClick={() => setProjectSearchQuery('')}
                            className={`absolute ${isRTL ? 'left-2' : 'right-2'} text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Filtered Project & Folder Items List (6 dummy projects removed) */}
                    {userProjects.length > 0 && (
                      <div className="max-h-52 overflow-y-auto space-y-0.5 py-0.5 border-b border-slate-100 dark:border-slate-800/80">
                        {userProjects
                          .filter((p) =>
                            p.toLowerCase().includes(projectSearchQuery.toLowerCase())
                          )
                          .map((proj) => {
                            const isSelected = selectedProject === proj;
                            return (
                              <div
                                key={proj}
                                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-slate-100 dark:bg-slate-800 font-semibold text-slate-900 dark:text-white'
                                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => handleSelectProject(proj)}
                                  className="flex items-center gap-2 min-w-0 flex-1 text-inherit"
                                >
                                  <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span className="truncate">{proj}</span>
                                </button>
                                <div className="flex items-center gap-1 shrink-0">
                                  {isSelected && (
                                    <Check className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                                  )}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteProject(proj);
                                    }}
                                    className="p-0.5 rounded text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                                    title={lang === 'ug' ? 'ئۆچۈرۈش' : 'Delete'}
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}

                    {/* Bottom Actions List Matching Screenshot (Retained items below 'يېڭى') */}
                    <div className="pt-0.5 space-y-0.5">
                      {/* New folder */}
                      {isCreatingNewFolder ? (
                        <div className="p-1.5 bg-slate-50 dark:bg-slate-800/50 rounded-lg space-y-1.5">
                          <input
                            type="text"
                            value={newFolderNameInput}
                            onChange={(e) => setNewFolderNameInput(e.target.value)}
                            placeholder={lang === 'ug' ? 'قىسقۇچ نامى...' : 'Folder name...'}
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddNewFolder(newFolderNameInput);
                              } else if (e.key === 'Escape') {
                                setIsCreatingNewFolder(false);
                              }
                            }}
                            className="w-full px-2 py-1 text-xs rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-900 dark:text-white"
                          />
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setIsCreatingNewFolder(false)}
                              className="px-2 py-0.5 text-[11px] rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                              {lang === 'ug' ? 'بىكار قىلىش' : 'Cancel'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAddNewFolder(newFolderNameInput)}
                              className="px-2 py-0.5 text-[11px] font-medium rounded bg-indigo-600 text-white hover:bg-indigo-500 cursor-pointer"
                            >
                              {lang === 'ug' ? 'قۇرۇش' : 'Create'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsCreatingNewFolder(true)}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
                        >
                          <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>New folder</span>
                        </button>
                      )}

                      {/* New Project */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onCreateNewSession) {
                            onCreateNewSession();
                          }
                          const newProj = `project-${Math.floor(1000 + Math.random() * 9000)}`;
                          handleAddNewFolder(newProj);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
                      >
                        <FolderPlus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>New Project</span>
                      </button>

                      {/* Quick Start */}
                      <button
                        type="button"
                        onClick={() => {
                          if (onCreateNewSession) {
                            onCreateNewSession();
                          }
                          handleSelectProject('Quick Start');
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
                      >
                        <Zap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>Quick Start</span>
                      </button>

                      {/* Open Unzipped Folder / Project Directory (ھۆججەت قىسقۇچ ئېچىش) */}
                      <button
                        type="button"
                        onClick={handleOpenProjectDirectory}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 cursor-pointer transition-colors font-medium text-start"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <FolderOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span className="truncate">
                            {lang === 'ug' ? 'ھۆججەت قىسقۇچ ئېچىش (يېشىلگەن ZIP)' : 'Open Folder / Unzipped Project...'}
                          </span>
                        </div>
                        <span className="text-[9px] px-1 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/60 font-semibold shrink-0">
                          Folder
                        </span>
                      </button>

                      {/* Select Any Files (رەسىم، سىن، ئاۋاز، ZIP، بارلىق ھۆججەتلەر) */}
                      <button
                        type="button"
                        onClick={() => projectFilesInputRef.current?.click()}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 cursor-pointer transition-colors font-medium text-start"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <Upload className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span className="truncate">
                            {lang === 'ug' ? 'ھەرقانداق ھۆججەت تاللاش (سىن، ئاۋاز، رەسىم، ZIP...)' : 'Open Any Files (Media, Audio, ZIP...)'}
                          </span>
                        </div>
                        <span className="text-[9px] px-1 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 font-semibold shrink-0">
                          All Files
                        </span>
                      </button>

                      {/* No Project */}
                      <button
                        type="button"
                        onClick={() => handleSelectProject('No Project')}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer transition-colors"
                      >
                        <Ban className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>No Project</span>
                      </button>
                    </div>

                    {/* Hidden Native Directory Input (with webkitdirectory for folders) */}
                    <input
                      ref={projectFolderInputRef}
                      type="file"
                      // @ts-ignore
                      webkitdirectory=""
                      multiple
                      onChange={handleProjectDirectorySelected}
                      className="hidden"
                    />

                    {/* Hidden Native Universal File Input (accept all file types) */}
                    <input
                      ref={projectFilesInputRef}
                      type="file"
                      multiple
                      accept="*/*"
                      onChange={handleUniversalFilesSelected}
                      className="hidden"
                    />
                  </div>
                )}
              </div>

</div>
              </div>
            </details>
          </div>
        </header>
        {(connection==='offline'||connection==='unreachable'||connection==='unconfigured') && <p className="chat-connection" role="status" data-chat-connection={connection}>{connection==='offline'?({ug:'تورسىز ھالەت · AI جاۋابى ئۈچۈن تور كېرەك.',en:'Offline · AI replies require an internet connection.',tr:'Çevrimdışı · AI yanıtları internet gerektirir.',ar:'غير متصل · تتطلب إجابات الذكاء الاصطناعي اتصالًا بالإنترنت.'}[lang]):connection==='unconfigured'?({ug:'تور بېكىتىنىڭ AI مۇلازىمىتى تەڭشەلمىگەن.',en:'The website’s AI service is not configured.',tr:'Sitenin yapay zekâ hizmeti yapılandırılmamış.',ar:'خدمة الذكاء الاصطناعي بالموقع غير مهيأة.'}[lang]):chatCopy.offline}</p>}

        {/* Drag & Drop Visual Overlay */}
        {isDraggingOver && (
          <div className="absolute inset-0 z-30 bg-indigo-600/10 dark:bg-indigo-900/30 backdrop-blur-xs flex flex-col items-center justify-center border-2 border-dashed border-indigo-500 rounded-3xl pointer-events-none p-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg mb-3 animate-bounce">
              <Paperclip className="w-8 h-8" />
            </div>
            <h4 className="text-base font-bold text-indigo-950 dark:text-indigo-200">
              {lang === 'ug'
                ? 'رەسىم ياكى ھۆججەتنى بۇ يەرگە تاشلاڭ'
                : lang === 'tr'
                ? 'Resim veya Belgeleri Buraya Bırakın'
                : lang === 'ar'
                ? 'أفلت الصور أو الملفات هنا'
                : 'Drop Images or Files Here'}
            </h4>
            <p className="text-xs text-indigo-700 dark:text-indigo-300 mt-1">
              PNG, JPG, PDF, Code, Markdown, JSON & TXT
            </p>
          </div>
        )}

        <div className="chat-message-scroll" role="region" aria-label={chatCopy.messages} tabIndex={0}>
          <div className="chat-message-content">
          {!messages.length ? (
            <div className="chat-empty">
              <div className="chat-welcome-mark"><img src="/assets/assistant-brand-book-03.webp" alt="" width={56} height={56} /></div>
              <h1>{chatCopy.greeting}</h1>
              <div className="chat-starters" aria-label={chatCopy.greeting}>
                {([
                  [FileText, {ug:'تېكىست يېزىشقا ياردەم بەر',en:'Help me write',tr:'Yazmama yardım et',ar:'ساعدني في الكتابة'}],
                  [Sparkles, {ug:'بىر تېمىنى چۈشەندۈر',en:'Explain a topic',tr:'Bir konuyu açıkla',ar:'اشرح موضوعًا'}],
                  [FileCode, {ug:'كود يېزىشنى ئۆگەت',en:'Teach me to code',tr:'Kod yazmayı öğret',ar:'علّمني البرمجة'}],
                ] as const).map(([Icon, labels]) => <button key={labels.en} type="button" disabled={Boolean(input.trim()) || isLoading || isRecording || isTranscribingVoice} onClick={() => { setInput(labels[lang]); textareaRef.current?.focus(); }}>
                  <Icon size={17} aria-hidden="true"/><span>{labels[lang]}</span>
                </button>)}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const isError = !isUser&&msg.id.startsWith('msg-err-');
              return (
                <div
                  key={msg.id || idx}
                  className={`chat-turn ${isUser ? 'chat-turn-user' : 'chat-turn-assistant'}${isError?' chat-turn-error':''}`}
                  data-chat-error={isError||undefined}
                  aria-label={isUser ? ({ug:'سىز',en:'You',tr:'Siz',ar:'أنت'}[lang]) : ({ug:'ياردەمچى',en:'Assistant',tr:'Asistan',ar:'المساعد'}[lang])}
                >
                  {!isUser && <div className="chat-assistant-mark" aria-hidden="true"><img src="/assets/assistant-brand-book-03.webp" alt="" width={36} height={36} /></div>}
                  <div className="chat-turn-body">
                    {!isUser && <p className="chat-assistant-label">{t.appName}</p>}
                    {/* Render message attachments if present */}
                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-0.5 pb-1">
                        {msg.attachments.map((att) => {
                          if (att.type === 'image' && att.dataUrl) {
                            return (
                              <div
                                key={att.id}
                                onClick={() => setPreviewImageModal(att.dataUrl!)}
                                className="relative rounded-xl overflow-hidden border border-white/20 dark:border-slate-700 group cursor-pointer"
                              >
                                <img
                                  src={att.dataUrl}
                                  alt={att.name}
                                  className="w-24 h-24 sm:w-32 sm:h-32 object-cover rounded-xl group-hover:scale-105 transition-transform"
                                />
                                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                  <Maximize2 className="w-4 h-4 text-white" />
                                </div>
                              </div>
                            );
                          }

                          if (att.type === 'video' && att.dataUrl) {
                            return (
                              <div
                                key={att.id}
                                className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-black/5 dark:bg-black/30 p-1.5 max-w-xs"
                              >
                                <video
                                  controls
                                  src={att.dataUrl}
                                  className="max-h-48 rounded-lg w-full object-contain"
                                />
                                <div className="flex items-center justify-between px-1 pt-1 text-[10px] text-slate-500 dark:text-slate-400">
                                  <span className="truncate max-w-[150px] font-medium">{att.name}</span>
                                  <span>{formatFileSize(att.size)}</span>
                                </div>
                              </div>
                            );
                          }

                          if (att.type === 'audio' && att.dataUrl) {
                            return (
                              <div
                                key={att.id}
                                className="flex flex-col gap-1 p-2 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 min-w-[220px]"
                              >
                                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                                  <Music className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  <span className="truncate max-w-[180px]">{att.name}</span>
                                </div>
                                <audio controls src={att.dataUrl} className="h-8 w-full" />
                                <div className="text-[10px] text-amber-700/70 dark:text-amber-400/70 text-right">
                                  {formatFileSize(att.size)}
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div
                              key={att.id}
                              onClick={() => {
                                if (att.driveUrl) {
                                  const link = document.createElement('a');
                                  link.href = att.driveUrl;
                                  link.target = '_blank';
                                  link.rel = 'noopener noreferrer';
                                  link.click();
                                }
                              }}
                              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs transition-all ${
                                att.driveUrl ? 'cursor-pointer hover:scale-[1.02]' : ''
                              } ${
                                isUser
                                  ? 'bg-indigo-700/80 text-white border border-indigo-400/40'
                                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {getFileIcon(att)}
                              <span className="font-medium truncate max-w-[140px]">
                                {att.name}
                              </span>
                              {att.driveUrl ? (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/30 text-emerald-200 border border-emerald-400/30">
                                  Drive
                                </span>
                              ) : att.type === 'archive' ? (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300">
                                  ZIP
                                </span>
                              ) : (
                                <span className="text-[10px] opacity-70">
                                  {formatFileSize(att.size)}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {isError ? <p className="chat-error-text" role="alert" dir="auto">{msg.content}</p> : !isUser ? (
                      <div className="chat-answer prose dark:prose-invert max-w-none break-words overflow-x-auto">
                        <ReactMarkdown
                          components={{
                            p: ({node, ...props}) => <p dir="auto" {...props} />,
                            ul: ({node, ...props}) => <ul dir="auto" {...props} />,
                            ol: ({node, ...props}) => <ol dir="auto" {...props} />,
                            h1: ({node, ...props}) => <h1 dir="auto" {...props} />,
                            h2: ({node, ...props}) => <h2 dir="auto" {...props} />,
                            h3: ({node, ...props}) => <h3 dir="auto" {...props} />,
                            code({ node, inline, className, children, ...props }: any) {
                              const match = /language-(\w+)/.exec(className || '');
                              const codeContent = String(children).replace(/\n$/, '');
                              const langType = match ? match[1] : '';

                              if (!inline && (match || codeContent.includes('\n'))) {
                                return (
                                  <div className="my-3 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700/80 bg-slate-950 text-slate-100 shadow-sm not-prose">
                                    {/* Header Bar */}
                                    <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 text-xs">
                                      <span className="font-mono font-bold uppercase text-indigo-400 text-[11px] px-2 py-0.5 rounded bg-slate-800 border border-slate-700/60">
                                        {langType || 'CODE'}
                                      </span>
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          onClick={() =>
                                            handleOpenInCanvas(
                                              codeContent,
                                              langType || 'html',
                                              `${(langType || 'Code').toUpperCase()} Snippet`
                                            )
                                          }
                                          className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium flex items-center gap-1 text-[11px] shadow-xs cursor-pointer transition-colors"
                                          title={
                                            lang === 'ug'
                                              ? 'خىزمەت تاختىسىدا ئېچىپ كۆرۈش'
                                              : 'Open & Run in Live Canvas'
                                          }
                                        >
                                          <Play className="w-3 h-3 fill-current" />
                                          <span>
                                            {lang === 'ug'
                                              ? 'ئىجرا قىلىش'
                                              : lang === 'tr'
                                              ? 'Tuvalde Çalıştır'
                                              : lang === 'ar'
                                              ? 'تشغيل في اللوحة'
                                              : 'Run in Canvas'}
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setGitHubExportData({
                                              code: codeContent,
                                              language: langType || 'text',
                                              filename: `${(langType || 'code').toLowerCase()}-snippet`,
                                            })
                                          }
                                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-medium flex items-center gap-1 text-[11px] border border-slate-700/80 shadow-2xs cursor-pointer transition-colors"
                                          title={lang === 'ug' ? 'گىتخوپقا (GitHub) يۈكلەش' : 'Push to GitHub'}
                                        >
                                          <Github className="w-3 h-3 text-emerald-400" />
                                          <span>{lang === 'ug' ? 'GitHub' : 'GitHub'}</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            await copyTextToClipboard(codeContent);
                                            handleCopy(codeContent, -99);
                                          }}
                                          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                                          title={lang === 'ug' ? 'كودنى نۇسخىلاش' : 'Copy Code'}
                                        >
                                          <Copy className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                    {/* Code Body */}
                                    <pre dir="ltr" className="p-3.5 overflow-x-auto text-xs font-mono leading-relaxed bg-slate-950 text-slate-200">
                                      <code>{codeContent}</code>
                                    </pre>
                                  </div>
                                );
                              }

                              return (
                                <code
                                  className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 font-mono text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold"
                                  {...props}
                                >
                                  {children}
                                </code>
                              );
                            },
                          }}
                        >
                          {msg.content}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      <p dir="auto" className="chat-user-text text-start whitespace-pre-wrap break-words">{msg.content}</p>
                    )}

                    <div
                      className="chat-turn-meta">
                      <div className="chat-turn-meta-info">
                        <bdi>{msg.timestamp}</bdi>
                        {isError && <span className="chat-error-label">{({ug:'جاۋاب كەلمىدى',en:'No AI answer',tr:'AI yanıtı yok',ar:'لا يوجد جواب AI'}[lang])}</span>}
                        {!isUser && !isError && (
                          <button
                            type="button"
                            onClick={() => setIsModelSelectorOpen(true)}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60 cursor-pointer hover:bg-indigo-100 transition-colors"
                            title={lang === 'ug' ? 'مودېلنى ئالماشتۇرۇش' : 'Switch model'}
                          >
                            <Sparkles className="w-2.5 h-2.5 text-indigo-500" />
                            <bdi className="chat-actual-model" dir="ltr">{msg.modelUsed || ({ug:'مودېل نامەلۇم',en:'Model unknown',tr:'Model bilinmiyor',ar:'النموذج غير معروف'}[lang])}</bdi>
                          </button>
                        )}
                      </div>
                      {!isUser && !isError && (
                        <div className="flex items-center gap-1">
                          {/* Read Aloud Button (Icon-Only) */}
                          <button
                            type="button"
                            onClick={() => readyTts?.idx===idx ? readyTts.play() : handleSpeakMessage(msg.content, idx)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-center ${
                              speakingMsgIdx === idx
                                ? 'bg-red-100 dark:bg-red-950/70 text-red-600 dark:text-red-400 ring-1 ring-red-400'
                                : 'hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                            }`}
                            title={
                              speakingMsgIdx === idx
                                ? lang === 'ug'
                                  ? 'ئاۋازنى توختىتىش'
                                  : t.stopSpeaking
                                : lang === 'ug'
                                ? 'ئاۋاز چىقىرىپ ئوقۇش'
                                : t.speakResponse
                            }
                            aria-label={
                              speakingMsgIdx === idx
                                ? lang === 'ug'
                                  ? 'ئاۋازنى توختىتىش'
                                  : 'Stop speaking'
                                : lang === 'ug'
                                ? 'ئاۋاز چىقىرىپ ئوقۇش'
                                : 'Read message aloud'
                            }
                          >
                            {speakingMsgIdx === idx ? (
                              <VolumeX className="w-3.5 h-3.5 text-red-500 animate-pulse" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {/* Copy Button (Icon-Only) */}
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.content, idx)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer flex items-center justify-center ${
                              copiedIndex === idx
                                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-400'
                                : 'hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                            }`}
                            title={
                              copiedIndex === idx
                                ? lang === 'ug'
                                  ? 'كۆچۈرۈلدى'
                                  : t.saved
                                : lang === 'ug'
                                ? 'تېكىستنى نۇسخىلاش'
                                : lang === 'tr'
                                ? 'Metni Kopyala'
                                : lang === 'ar'
                                ? 'نسخ النص'
                                : 'Copy Text'
                            }
                            aria-label={
                              copiedIndex === idx
                                ? lang === 'ug'
                                  ? 'كۆچۈرۈلدى'
                                  : 'Copied'
                                : lang === 'ug'
                                ? 'تېكىستنى نۇسخىلاش'
                                : 'Copy text'
                            }
                          >
                            {copiedIndex === idx ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {isLoading && (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-slate-200 dark:border-slate-700 animate-pulse">
                <Bot className="w-4 h-4" />
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-indigo-600 animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-indigo-600 animate-bounce [animation-delay:0.2s]" />
                <span className="w-2 h-2 rounded-full bg-indigo-600 animate-bounce [animation-delay:0.4s]" />
                <span>{t.generatingResponse}</span>
              </div>
            </div>
          )}
          </div>
          <div ref={messagesEndRef} />
        </div>

        {/* Attachment Previews Bar (Above Input) */}
        {attachments.length > 0 && (
          <div className="shrink-0 min-w-0 px-3 py-1 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-700/80 flex flex-nowrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 overflow-x-auto max-w-full py-0.5">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="relative group flex items-center gap-2 p-1.5 pr-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xs flex-shrink-0"
                >
                  {att.type === 'image' && att.dataUrl ? (
                    <img
                      src={att.dataUrl}
                      alt={att.name}
                      className="w-8 h-8 object-cover rounded-lg"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                      {getFileIcon(att)}
                    </div>
                  )}
                  <div className="text-start">
                    <div className="flex items-center gap-1">
                      <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[120px]">
                        {att.name}
                      </p>
                      {att.type === 'video' && (
                        <span className="text-[9px] px-1 py-0.5 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-300 font-bold">
                          Video
                        </span>
                      )}
                      {att.type === 'audio' && (
                        <span className="text-[9px] px-1 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 font-bold">
                          Audio
                        </span>
                      )}
                      {att.type === 'archive' && (
                        <span className="text-[9px] px-1 py-0.5 rounded bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-300 font-bold">
                          ZIP
                        </span>
                      )}
                    </div>
                    <p className="text-[9px] text-slate-400">{formatFileSize(att.size)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveAttachment(att.id)}
                    className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 hover:bg-red-500 hover:text-white text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                    title="Remove"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>

            {/* Quick Actions for OCR & Multimodal Analysis */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {attachments.some(a => a.name.endsWith('.pdf') || a.name.endsWith('.doc') || a.name.endsWith('.docx') || a.name.endsWith('.txt') || a.name.endsWith('.md')) && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setInput(
                        lang === 'ug'
                          ? 'بۇ ھۆججەتنىڭ مەزمۇنىنى بەتلەر بويىچە سۈزۈك خۇلاسىلەپ، قايسى بەتتە نېمىلەر ئوتتۇرىغا قويۇلغانلىقىنى ئېنىق كۆرسىتىپ بەر.'
                          : 'Summarize this document page-by-page with verifiable section references.'
                      );
                      textareaRef.current?.focus();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold flex items-center gap-1 border border-emerald-200 dark:border-emerald-800 transition-colors cursor-pointer"
                  >
                    <span>📑</span>
                    <span>{lang === 'ug' ? 'بەتلەر بويىچە خۇلاسىلەش' : 'Page-by-Page Summary'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInput(
                        lang === 'ug'
                          ? 'ھۆججەتتىكى ئەڭ مۇھىم يادرولۇق نۇقتىلارنى، ھەربىرىنىڭ دەلىلى ۋە نەقىلىنى بەت نومۇرى بىلەن تەمىنلە.'
                          : 'Extract key findings and recommendations with exact page and section citations.'
                      );
                      textareaRef.current?.focus();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/60 dark:hover:bg-purple-900 text-purple-700 dark:text-purple-300 text-[11px] font-semibold flex items-center gap-1 border border-purple-200 dark:border-purple-800 transition-colors cursor-pointer"
                  >
                    <span>🎯</span>
                    <span>{lang === 'ug' ? 'نۇقتىلار ۋە دەلىللەر' : 'Key Findings & Citations'}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setInput(
                    lang === 'ug'
                      ? 'بۇ رەسىم/ھۆججەتتىكى بارلىق يېزىقلارنى ئېنىق قۇر بويىچە ئوقۇپ، تېكىستىنى (OCR) ئاجرىتىپ بەر.'
                      : lang === 'tr'
                      ? 'Bu görseldeki tüm metinleri satır satır OCR ile çıkart ve aktar.'
                      : lang === 'ar'
                      ? 'استخرج جميع النصوص المكتوبة في هذه الصورة سطرًا بسطر بدقة (OCR).'
                      : 'Please extract all text and handwriting from this image/document verbatim (OCR).'
                  );
                  textareaRef.current?.focus();
                }}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold flex items-center gap-1 border border-indigo-200 dark:border-indigo-800 transition-colors cursor-pointer"
              >
                <span>📝</span>
                <span>{lang === 'ug' ? 'تېكىستنى ئوقۇش (OCR)' : 'OCR Extract'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setInput(
                    lang === 'ug'
                      ? 'بۇ رەسىمدىكى ياكى ھۆججەتتىكى مەزمۇننى ئۇيغۇرچىغا راۋان تەرجىمە قىلىپ، تەپسىلىي چۈشەندۈرۈپ بەر.'
                      : lang === 'tr'
                      ? 'Bu görseldeki içeriği tercüme et ve detaylı açıkla.'
                      : lang === 'ar'
                      ? 'ترجم محتوى هذه الصورة واشرحها بالتفصيل.'
                      : 'Translate and explain the content of this image/document.'
                  );
                  textareaRef.current?.focus();
                }}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold flex items-center gap-1 border border-indigo-200 dark:border-indigo-800 transition-colors cursor-pointer"
              >
                <span>🌐</span>
                <span>{lang === 'ug' ? 'تەرجىمە قىلىش' : 'Translate'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setInput(
                    lang === 'ug'
                      ? 'بۇ كود ياكى سۈرەتنى چوڭقۇر تەھلىل قىلىپ، كەمچىلىكلىرىنى تۈزىتىپ لايىھەلەپ بەر.'
                      : lang === 'tr'
                      ? 'Bu içeriği veya kodu derinlemesine analiz et ve optimize et.'
                      : lang === 'ar'
                      ? 'حلل هذا المحتوى أو الكود البرمجي بعمق وقدم مقترحات لتحسينه.'
                      : 'Deeply analyze this content/code and provide architectural feedback.'
                  );
                  textareaRef.current?.focus();
                }}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold flex items-center gap-1 border border-indigo-200 dark:border-indigo-800 transition-colors cursor-pointer"
              >
                <span>🔍</span>
                <span>{lang === 'ug' ? 'چوڭقۇر تەھلىل' : 'Analyze'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Live Audio Recording Status Indicator */}
        {readyTts && <div role="status" className="mx-3 mt-2 flex justify-center"><button type="button" onClick={readyTts.play} className="min-h-11 rounded-xl border border-current px-4 py-2 text-sm font-semibold">{playReadyLabel(lang)}</button></div>}
        {voiceError && <p role="alert" className="mx-3 mt-2 text-xs text-red-700 dark:text-red-300">{voiceError}</p>}
        {isStartingVoice && <p role="status" className="mx-3 mt-2 text-xs"><span>{lang==='ug'?'مىكروفون تەييارلىنىۋاتىدۇ…':'Opening microphone…'}</span> <button type="button" onClick={()=>cancelVoice()} className="underline">{lang==='ug'?'بىكار قىلىش':'Cancel'}</button></p>}
        {isRecording && (
          <div className="px-4 py-2 bg-rose-50 dark:bg-rose-950/40 border-t border-rose-200 dark:border-rose-900/50 flex items-center justify-between text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping" />
              <span className="font-semibold">
                {lang === 'ug'
                  ? 'ئاۋازىڭىز قوبۇل قىلىنىۋاتىدۇ...'
                  : lang === 'tr'
                  ? 'Ses kaydediliyor ve dinleniyor...'
                  : lang === 'ar'
                  ? 'جاري الاستماع وتسجيل الصوت...'
                  : 'Listening to your voice...'}
              </span>
              <span className="font-mono text-[11px] bg-rose-200/60 dark:bg-rose-900/60 px-2 py-0.5 rounded-md">
                {Math.floor(recordingSeconds / 60)
                  .toString()
                  .padStart(2, '0')}
                :{(recordingSeconds % 60).toString().padStart(2, '0')}
              </span>
            </div>
            <button
              type="button"
              onClick={stopRecordingSession}
              className="flex items-center gap-1 text-rose-700 dark:text-rose-300 hover:text-rose-900 font-bold cursor-pointer"
            >
              <StopCircle className="w-4 h-4" />
              <span>{lang === 'ug' ? 'تاماملاش' : 'Done'}</span>
            </button>
            <button type="button" onClick={()=>cancelVoice()} className="underline">{lang==='ug'?'بىكار قىلىش':'Cancel'}</button>
          </div>
        )}

        {/* Live Audio Transcribing Indicator */}
        {isTranscribingVoice && (
          <div className="px-4 py-2 bg-indigo-50 dark:bg-indigo-950/40 border-t border-indigo-200 dark:border-indigo-900/50 flex items-center gap-2 text-xs text-indigo-700 dark:text-indigo-300 animate-pulse">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
            <span className="font-medium">
              {lang === 'ug'
                ? 'سۈنئىي ئەقىل ئاۋازىڭىزنى ئۇيغۇرچە تېكىستكە ئايلاندۇرۇۋاتىدۇ...'
                : 'Transcribing speech with Gemini...'
              }
            </span>
            <button type="button" onClick={()=>cancelVoice()} className="underline">{lang==='ug'?'بىكار قىلىش':'Cancel'}</button>
          </div>
        )}

        {attachments.length > 0 && (
          <div className="shrink-0 px-3 py-1.5 text-xs leading-relaxed bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border-t border-amber-200 dark:border-amber-900" id="chat-attachment-warning">
            <p>{privacy.attachment}</p>
            <p>{({ug:'ھەر بىر مېدىيا ھۆججىتى 2.6 MB؛ ماس كەلمىگەن ھۆججەتتىن پەقەت نامى، ئۇزۇن تېكىستتىن قىسقارتىلغان ئۈزۈندە يوللىنىدۇ.',en:'Media limit: 2.6 MB per file. Unsupported files supply only a name; long text files supply an excerpt.',tr:'Dosya başına medya sınırı 2,6 MB. Desteklenmeyen dosyalarda yalnızca ad, uzun metinlerde alıntı gönderilir.',ar:'حد الوسائط 2.6 ميغابايت لكل ملف. تُرسل أسماء الملفات غير المدعومة فقط ومقتطفات النصوص الطويلة.'})[lang]}</p>
            <label className="flex items-start gap-2 cursor-pointer mt-1">
              <input type="checkbox" id="chat-attachment-consent" className="shrink-0 mt-1 size-4" checked={attachmentsApproved} onChange={event=>setApprovedAttachmentKey(event.target.checked ? attachmentKey : null)} />
              <span>{privacy.confirm}</span>
            </label>
          </div>
        )}
        {(attachmentNotice.protected||attachmentNotice.limited)&&<div role="status" className="px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
          {attachmentNotice.protected&&<p>{({ug:'مەخپىي ئاچقۇچ ياكى پارول بولۇشى مۇمكىن ھۆججەتلەر قوشۇلمىدى. ئۇلارنى AI غا يوللىماڭ.',en:'Files likely to contain credentials were not attached. Do not send secrets to AI.',tr:'Kimlik bilgisi içerebilecek dosyalar eklenmedi. Gizli bilgileri yapay zekâya göndermeyin.',ar:'لم تُرفق الملفات التي قد تحتوي على بيانات اعتماد. لا ترسل الأسرار إلى الذكاء الاصطناعي.'})[lang]}</p>}
          {attachmentNotice.limited&&<p>{({ug:'ھۆججەت سانى ياكى يوللاش ھەجىمى چېكىگە يەتتى. قالغىنىنى ئايرىم يوللاڭ.',en:'Attachment count or request size limit reached. Send remaining files separately.',tr:'Ek sayısı veya istek boyutu sınırına ulaşıldı. Kalan dosyaları ayrı gönderin.',ar:'تم بلوغ حد عدد المرفقات أو حجم الطلب. أرسل الملفات المتبقية منفصلة.'})[lang]}</p>}
          <button type="button" className="underline" onClick={()=>setAttachmentNotice({})}>{({ug:'تاقاش',en:'Dismiss',tr:'Kapat',ar:'إغلاق'})[lang]}</button>
        </div>}
        {chatInputError&&<p role="alert" className="px-3 py-2 text-xs text-red-600">{({ug:'ئۇچۇر ياكى قوشۇمچە ھۆججەت بەك چوڭ. كىچىكرەك بۆلۈپ يوللاڭ.',en:'Message or attachments are too large. Split them into smaller requests.',tr:'Mesaj veya ekler çok büyük. Daha küçük parçalara bölün.',ar:'الرسالة أو المرفقات كبيرة جدًا. قسّمها إلى أجزاء أصغر.'})[lang]}</p>}
        {/* Bottom Input Area Styled Exactly Matching User Photo */}
        <div className="chat-composer">
          <form
            onSubmit={handleSubmit}
            className="chat-form"
          >
            {/* Main Textarea with RTL format for Uyghur script */}
            <div className="relative">
              <textarea
                ref={textareaRef}
                id="chat-user-input-textarea"
                rows={1}
                value={input}
                dir={input ? 'auto' : isRTL ? 'rtl' : 'ltr'}
                aria-label={chatCopy.composer}
                aria-describedby="chat-privacy-notice"
                onChange={(e) => {setInput(e.target.value);setChatInputError(false);}}
                onKeyDown={handleKeyDown}
                placeholder={isRecording ? t.voiceInputListening : chatCopy.composer}
                className="chat-textarea"
              />

              {/* Quick Uyghur Transliteration Helper when Latin phonetics detected in input */}
              {lang === 'ug' && /[a-zA-Z]/.test(input) && (
                <div className="flex items-center justify-end pt-1 pb-0.5">
                  <button
                    type="button"
                    onClick={() => setInput(latinOrPinyinToUyghurArabic(input))}
                    className="text-xs px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700 flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs font-medium"
                    title="لاتىن/پىنيىن فونېتىكىسىنى ئۇيغۇر ئەرەب يېزىقىغا ئايلاندۇرۇش"
                  >
                    <span>ياخشىمۇسىز ➔ ياخشىمۇسىز (ئۇيغۇرچە يېزىققا ئايلاندۇرۇش)</span>
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Controls Row Matching User Photo */}
            <div className="chat-composer-controls">
              {/* Left Group: (+) and [Gemini 3.7 Flash Medium v] and [📁 Local v] */}
              <div className="chat-composer-leading">
                {/* 1. Circular (+) Button with Floating Upward Popover */}
                <div className="relative" ref={attachMenuRef}>
                  <button
                    id="chat-attach-plus-btn"
                    type="button"
                    onClick={() => setIsAttachMenuOpen(!isAttachMenuOpen)}
                    className={`w-7 h-7 rounded-lg transition-all cursor-pointer flex items-center justify-center border shadow-xs ${
                      isAttachMenuOpen
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 rotate-45 border-slate-900 dark:border-white'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700'
                    }`}
                    title={lang === 'ug' ? 'Drive، ھۆججەت ياكى كامېرا قوشۇش (+)' : 'Attach Drive, Files or Camera (+)'}
                  >
                    <Plus className="w-4 h-4 transition-transform" />
                  </button>

                  {/* Popover Menu Opening Upwards Above (+) Button (Positioned safely inside container) */}
                  {isAttachMenuOpen && (
                    <div
                      id="chat-attach-popover-menu"
                      className={`absolute bottom-full mb-2 ${isRTL ? 'right-0' : 'left-0'} z-50 w-60 sm:w-64 max-w-[calc(100vw-2rem)] p-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl backdrop-blur-md space-y-1 animate-in fade-in zoom-in-95 duration-150`}
                      style={{ direction: isRTL ? 'rtl' : 'ltr' }}
                    >
                      {/* Drive */}
                      <button
                        id="attach-menu-drive-btn"
                        type="button"
                        onClick={() => {
                          setIsAttachMenuOpen(false);
                          setIsDriveModalOpen(true);
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-emerald-50/80 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer text-inherit group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                          <HardDrive className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                              Drive
                            </span>
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold px-1.5 py-0.5 rounded bg-emerald-100/70 dark:bg-emerald-950/80">
                              Google
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block whitespace-nowrap">
                            {lang === 'ug' ? 'گۇگېل دىرايۋ ھۆججىتى' : 'Cloud Docs & Sheets'}
                          </span>
                        </div>
                      </button>

                      {/* Open Unzipped Folder / Project */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachMenuOpen(false);
                          handleOpenProjectDirectory();
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-amber-50/80 dark:hover:bg-amber-950/40 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer text-inherit group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                          <FolderOpen className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                              {lang === 'ug' ? 'ھۆججەت قىسقۇچىنى تاللاش' : 'Open Folder'}
                            </span>
                            <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold px-1.5 py-0.5 rounded bg-amber-100/70 dark:bg-amber-950/80">
                              Folder
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block whitespace-nowrap">
                            {lang === 'ug' ? 'يېشىلگەن ZIP ياكى تۈر قىسقۇچى' : 'Unzipped Folder or Project'}
                          </span>
                        </div>
                      </button>

                      {/* Upload Files */}
                      <button
                        id="attach-menu-upload-btn"
                        type="button"
                        onClick={() => {
                          setIsAttachMenuOpen(false);
                          fileInputRef.current?.click();
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-indigo-50/80 dark:hover:bg-indigo-950/40 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer text-inherit group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                          <Upload className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                              {lang === 'ug' ? 'ھەرقانداق ھۆججەت يوللاش' : 'Upload Any Files'}
                            </span>
                            <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold px-1.5 py-0.5 rounded bg-indigo-100/70 dark:bg-indigo-950/80">
                              All Files
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block whitespace-nowrap">
                            {lang === 'ug' ? 'رەسىم، سىن، ئاۋاز، ZIP، كود قاتارلىقلار' : 'Images, Video, Audio, ZIP & Docs'}
                          </span>
                        </div>
                      </button>

                      {/* Camera */}
                      <button
                        id="attach-menu-camera-btn"
                        type="button"
                        onClick={() => {
                          setIsAttachMenuOpen(false);
                          if (cameraInputRef.current) {
                            cameraInputRef.current.click();
                          } else {
                            imageInputRef.current?.click();
                          }
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-blue-50/80 dark:hover:bg-blue-950/40 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer text-inherit group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                          <Camera className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                              Camera
                            </span>
                            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold px-1.5 py-0.5 rounded bg-blue-100/70 dark:bg-blue-950/80">
                              Photo
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block whitespace-nowrap">
                            {lang === 'ug' ? 'كامېرا ياكى رەسىم تاللاش' : 'Take Photo / Image'}
                          </span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
                <button id="open-gemini-model-selector-btn" type="button" className="chat-model-choice"
                  onClick={() => setIsModelSelectorOpen(true)}
                  title={currentModelInfo.name} aria-label={({ug:'Gemini مودېلىنى تاللاش',en:'Select Gemini model',tr:'Gemini modeli seç',ar:'اختر نموذج Gemini'}[lang]) + ': ' + currentModelInfo.name}>
                  <Sparkles size={15} aria-hidden="true" />
                  <bdi dir="ltr">{currentModelInfo.name}</bdi>
                  <ChevronDown size={14} aria-hidden="true" />
                </button>
              </div>

              {/* Voice Dictation & Send Button */}
              <div className="chat-composer-trailing">
                {/* Voice Recording Button */}
                <button
                  type="button"
                  data-chat-mic
                  onClick={toggleRecording}
                  disabled={isTranscribingVoice||isStartingVoice}
                  aria-label={isRecording?t.voiceInputStop:t.voiceInputStart}
                  className={`w-7 h-7 rounded-lg transition-all cursor-pointer flex items-center justify-center border shadow-xs ${
                    isRecording
                      ? 'bg-rose-600 text-white animate-pulse shadow-md shadow-rose-600/30 ring-2 ring-rose-400 border-rose-600'
                      : isTranscribingVoice
                      ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-600 border-indigo-200 dark:border-indigo-800'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950 hover:text-rose-600 border-slate-200 dark:border-slate-700'
                  }`}
                  title={
                    isRecording
                      ? t.voiceInputStop
                      : isTranscribingVoice
                      ? lang === 'ug'
                        ? 'ئاۋازنى تېكىستكە ئايلاندۇرۇۋاتىدۇ...'
                        : 'Transcribing voice...'
                      : t.voiceInputStart
                  }
                >
                  {isTranscribingVoice||isStartingVoice ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isRecording ? (
                    <Mic className="w-3.5 h-3.5" />
                  ) : (
                    <Mic className="w-3.5 h-3.5" />
                  )}
                </button>

                {/* Send Button */}
                <button
                  type="submit"
                  disabled={(!input.trim() && attachments.length === 0) || isLoading || isStartingVoice || isRecording || isTranscribingVoice || !attachmentsApproved}
                  className="chat-send-button"
                  aria-label={t.sendBtn} title={t.sendBtn}
                >
                  <Send size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
          </form>
            <p id="chat-privacy-notice" className="chat-privacy-footnote">
              {privacy.chat} <a className="underline underline-offset-2" href="/privacy.html" target="_blank" rel="noopener noreferrer">{privacy.details}</a> {' '}{location.hostname!=='appassets.androidplatform.net'&&location.protocol!=='file:'&&<a id="chat-feedback-link" className="underline underline-offset-2" href={'/feedback.html#'+lang+':chat'} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{({ug:'شەخسىي پىكىر-تەكلىپ',en:'Private feedback',tr:'Özel geri bildirim',ar:'ملاحظات خاصة'})[lang]}</a>}
            </p>
        </div>
      </div>

      {/* Live Canvas Workspace in Split Mode (Google AI Studio style) */}
      {isCanvasOpen && (
        <div className="chat-canvas">
          <LiveCanvasSandbox
            lang={lang}
            activeDoc={canvasDoc}
            onUpdateDoc={(updated) => setCanvasDoc(updated)}
            onClose={() => setIsCanvasOpen(false)}
          />
        </div>
      )}
    </div>

      {/* GitHub Export & Push Modal */}
      {gitHubExportData && (
        <GitHubExportModal
          isOpen={Boolean(gitHubExportData)}
          onClose={() => setGitHubExportData(null)}
          code={gitHubExportData.code}
          language={gitHubExportData.language}
          suggestedFilename={gitHubExportData.filename}
          lang={lang}
        />
      )}

      {/* Image Lightbox Modal */}
      {previewImageModal && (
        <div
          onClick={() => setPreviewImageModal(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
        >
          <div className="relative max-w-4xl max-h-[90vh] overflow-hidden rounded-2xl">
            <img
              src={previewImageModal}
              alt="Enlarged preview"
              className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl"
            />
            <button
              onClick={() => setPreviewImageModal(null)}
              className="absolute top-3 right-3 p-2 rounded-full bg-black/60 text-white hover:bg-black/90 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* ChatGPT-Style Side Navigation Drawer Modal (Matching Screenshot) */}
      {isHistoryOpen && (
        <div
          id="chatgpt-drawer-overlay"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end transition-opacity duration-300"
          onClick={() => {
            setIsHistoryOpen(false);
            setConfirmDeleteId(null);
            setEditingSessionId(null);
            setActiveItemMenuId(null);
          }}
        >
          <div
            id="chatgpt-drawer-panel" role="dialog" aria-modal="true" aria-labelledby="chat-history-title"
            onKeyDown={e => {
              if (e.key === 'Escape' && !editingSessionId && !confirmDeleteId && !isModelSelectorOpen) {
                e.stopPropagation(); setIsHistoryOpen(false); setActiveItemMenuId(null);
                document.getElementById('header-history-drawer-btn')?.focus();
              }
              if (e.key === 'Tab' && !isModelSelectorOpen) {
                const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), [tabindex="0"]')).filter(el => el.getClientRects().length && el.tabIndex >= 0);
                const first = items[0], last = items[items.length - 1];
                if (first && last && ((e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last))) {
                  e.preventDefault(); (e.shiftKey ? last : first).focus();
                }
              }
            }}
            className="w-full max-w-[320px] sm:max-w-[360px] h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col text-slate-900 dark:text-slate-100 animate-in slide-in-from-right duration-200"
            onClick={(e) => e.stopPropagation()}
            style={{ direction: isRTL ? 'rtl' : 'ltr' }}
          >
            {/* 1. Header Bar (Matching ChatGPT Screenshot Top) */}
            <div className="p-3.5 sm:p-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 bg-white dark:bg-slate-900 shrink-0">
              {/* Search Toggle Icon */}
              <button
                id="drawer-search-toggle-btn"
                onClick={() => setIsDrawerSearchActive(!isDrawerSearchActive)}
                className={`p-2 rounded-full transition-colors cursor-pointer ${
                  isDrawerSearchActive
                    ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title={lang === 'ug' ? 'ئىزدەش' : 'Search'}
              >
                <Search className="w-4 h-4" />
              </button>

              <div className="text-center flex-1 min-w-0">
                <h2 id="chat-history-title" className="font-bold text-base">{chatCopy.history}</h2>
              </div>

              {/* Projects Folder & Close Button */}
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    const pinned = chatSessions.find((s) => s.pinned);
                    if (pinned && onSelectSession) {
                      onSelectSession(pinned.id);
                      setIsHistoryOpen(false);
                    }
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title={lang === 'ug' ? 'تۈرلەر' : 'Projects'}
                >
                  <Folder className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden xs:inline">
                    {lang === 'ug'
                      ? 'تۈرلەر'
                      : lang === 'ar'
                      ? 'المشاريع'
                      : 'Projects'}
                  </span>
                </button>

                <button
                  id="close-chatgpt-drawer-btn"
                  onClick={() => {
                    setIsHistoryOpen(false);
                    setConfirmDeleteId(null);
                    setEditingSessionId(null);
                    setActiveItemMenuId(null);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title={lang === "ug" ? "تاقاش" : "Close"} aria-label={lang === "ug" ? "تاقاش" : "Close"}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 2. Expandable Search Bar (When Search Icon Clicked) */}
            {(isDrawerSearchActive || searchHistory) && (
              <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 animate-in fade-in slide-in-from-top-2 duration-150 shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 left-3 pointer-events-none" />
                  <input
                    type="text"
                    autoFocus
                    value={searchHistory}
                    onChange={(e) => setSearchHistory(e.target.value)}
                    placeholder={
                      lang === 'ug'
                        ? 'سۆھبەتلەرنى ئىزدەش...'
                        : lang === 'tr'
                        ? 'Sohbetlerde ara...'
                        : lang === 'ar'
                        ? 'البحث في المحادثات...'
                        : 'Search chats...'
                    }
                    className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  {searchHistory && (
                    <button
                      onClick={() => setSearchHistory('')}
                      className="absolute top-1/2 -translate-y-1/2 right-2 text-slate-400 hover:text-slate-600 p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 3. Active Gemini Model Switcher Card in Drawer */}
            <div className="px-3 pt-2 shrink-0">
              <button type="button"
                onClick={() => setIsModelSelectorOpen(true)}
                className="w-full text-start p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/80 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all cursor-pointer flex items-center justify-between gap-2 shadow-xs group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-xl bg-indigo-600 text-white shrink-0 group-hover:scale-105 transition-transform">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {currentModelInfo.name}
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-indigo-100 dark:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 shrink-0">
                        {lang === 'ug' ? currentModelInfo.badgeUg : currentModelInfo.badgeEn}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {lang === 'ug' ? 'مودېلنى ئالماشتۇرۇش ئۈچۈن چېكىڭ' : 'Click to select model'}
                    </p>
                  </div>
                </div>

                <ChevronDown className="w-4 h-4 text-indigo-500 shrink-0 group-hover:translate-y-0.5 transition-transform" />
              </button>
            </div>

            {/* 4. Conversation Stream List (Matching Screenshot Sections) */}
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
              {/* Section A: Pinned Conversations ("مۇقىملاشتۇرۇلغان / مثبت") */}
              {pinnedSessions.length > 0 && (
                <div className="space-y-1">
                  <div className="px-2 py-1 text-[12px] font-normal text-slate-400 dark:text-slate-500">
                    {lang === 'ug'
                      ? 'مۇقىملاشتۇرۇلغان'
                      : lang === 'ar'
                      ? 'مثبت'
                      : lang === 'tr'
                      ? 'Sabitlenenler'
                      : 'Pinned'}
                  </div>
                  <div className="space-y-0.5">
                    {pinnedSessions.map((session) => {
                      const isActive = session.id === activeSessionId;
                      const isEditing = editingSessionId === session.id;
                      const isMenuOpen = activeItemMenuId === session.id;

                      if (isEditing) {
                        return (
                          <div
                            key={session.id}
                            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 space-y-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              autoFocus
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveRename(session.id, e);
                                if (e.key === 'Escape') handleCancelRename();
                              }}
                              className="w-full px-2 py-1 rounded-lg text-xs bg-white dark:bg-slate-900 border border-indigo-500 focus:outline-none"
                            />
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={handleCancelRename}
                                className="px-2 py-0.5 text-[10px] text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 rounded"
                              >
                                {lang === 'ug' ? 'بىكار قىلىش' : 'Cancel'}
                              </button>
                              <button
                                onClick={(e) => handleSaveRename(session.id, e)}
                                className="px-2 py-0.5 text-[10px] font-bold bg-indigo-600 text-white rounded"
                              >
                                {lang === 'ug' ? 'ساقلاش' : 'Save'}
                              </button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={session.id}
                          onClick={() => {
                            if (onSelectSession) {
                              onSelectSession(session.id);
                              setIsHistoryOpen(false);
                            }
                          }}
                          className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer relative ${
                            isActive
                              ? 'bg-slate-100 dark:bg-slate-800 font-semibold text-slate-900 dark:text-slate-100'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <Folder className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
                            <span className="truncate text-[13px]">{session.title}</span>
                          </div>

                          {/* 3-Dots Quick Menu */}
                          <div
                            className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveItemMenuId(isMenuOpen ? null : session.id);
                              }}
                              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                              title="Options"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Quick Options Popup */}
                          {isMenuOpen && (
                            <div
                              className="absolute right-2 top-8 z-30 w-36 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl text-xs"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {onTogglePinSession && (
                                <button
                                  onClick={() => {
                                    onTogglePinSession(session.id);
                                    setActiveItemMenuId(null);
                                  }}
                                  className="w-full text-start px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2"
                                >
                                  <PinOff className="w-3 h-3 text-amber-500" />
                                  <span>{lang === 'ug' ? 'سانجىشنى بىكار قىلىش' : 'Unpin'}</span>
                                </button>
                              )}
                              {onRenameSession && (
                                <button
                                  onClick={(e) => {
                                    handleStartRename(session, e);
                                    setActiveItemMenuId(null);
                                  }}
                                  className="w-full text-start px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2"
                                >
                                  <Edit3 className="w-3 h-3 text-indigo-500" />
                                  <span>{lang === 'ug' ? 'تېمىنى ئۆزگەرتىش' : 'Rename'}</span>
                                </button>
                              )}
                              {onDeleteSession && (
                                <button
                                  onClick={() => {
                                    if (onDeleteSession) onDeleteSession(session.id);
                                    setActiveItemMenuId(null);
                                  }}
                                  className="w-full text-start px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 flex items-center gap-2"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>{lang === 'ug' ? 'ئۆچۈرۈش' : 'Delete'}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Section B: Recent Conversations ("ئەڭ يېڭى سۆھبەتلەر / المحادثات الأخيرة") */}
              <div className="space-y-1">
                <div className="px-2 py-1 text-[12px] font-normal text-slate-400 dark:text-slate-500">
                  {lang === 'ug'
                    ? 'ئەڭ يېڭى سۆھبەتلەر'
                    : lang === 'ar'
                    ? 'المحادثات الأخيرة'
                    : lang === 'tr'
                    ? 'Son Sohbetler'
                    : 'Recent Conversations'}
                </div>

                {unpinnedSessions.length === 0 && pinnedSessions.length === 0 ? (
                  <div className="text-center py-8 px-2 space-y-1">
                    <p className="text-xs text-slate-400 font-medium">
                      {lang === 'ug' ? 'پاراڭ يوق' : 'No chats found'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    {(showAllRecent ? unpinnedSessions : unpinnedSessions.slice(0, 8)).map(
                      (session) => {
                        const isActive = session.id === activeSessionId;
                        const isEditing = editingSessionId === session.id;
                        const isMenuOpen = activeItemMenuId === session.id;

                        if (isEditing) {
                          return (
                            <div
                              key={session.id}
                              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 space-y-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="text"
                                autoFocus
                                value={editingTitle}
                                onChange={(e) => setEditingTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveRename(session.id, e);
                                  if (e.key === 'Escape') handleCancelRename();
                                }}
                                className="w-full px-2 py-1 rounded-lg text-xs bg-white dark:bg-slate-900 border border-indigo-500 focus:outline-none"
                              />
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={handleCancelRename}
                                  className="px-2 py-0.5 text-[10px] text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 rounded"
                                >
                                  {lang === 'ug' ? 'بىكار قىلىش' : 'Cancel'}
                                </button>
                                <button
                                  onClick={(e) => handleSaveRename(session.id, e)}
                                  className="px-2 py-0.5 text-[10px] font-bold bg-indigo-600 text-white rounded"
                                >
                                  {lang === 'ug' ? 'ساقلاش' : 'Save'}
                                </button>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={session.id}
                            onClick={() => {
                              if (onSelectSession) {
                                onSelectSession(session.id);
                                setIsHistoryOpen(false);
                              }
                            }}
                            className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer relative ${
                              isActive
                                ? 'bg-slate-100 dark:bg-slate-800 font-semibold text-slate-900 dark:text-slate-100'
                                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            <span className="truncate text-[13px]">{session.title}</span>

                            {/* 3-Dots Quick Menu */}
                            <div
                              className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveItemMenuId(isMenuOpen ? null : session.id);
                                }}
                                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                title="Options"
                              >
                                <MoreHorizontal className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Quick Options Popup */}
                            {isMenuOpen && (
                              <div
                                className="absolute right-2 top-8 z-30 w-36 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl text-xs"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {onTogglePinSession && (
                                  <button
                                    onClick={() => {
                                      onTogglePinSession(session.id);
                                      setActiveItemMenuId(null);
                                    }}
                                    className="w-full text-start px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2"
                                  >
                                    <Pin className="w-3 h-3 text-amber-500" />
                                    <span>
                                      {lang === 'ug' ? 'مۇھىم دەپ سانجىش' : 'Pin to top'}
                                    </span>
                                  </button>
                                )}
                                {onRenameSession && (
                                  <button
                                    onClick={(e) => {
                                      handleStartRename(session, e);
                                      setActiveItemMenuId(null);
                                    }}
                                    className="w-full text-start px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2"
                                  >
                                    <Edit3 className="w-3 h-3 text-indigo-500" />
                                    <span>{lang === 'ug' ? 'تېمىنى ئۆزگەرتىش' : 'Rename'}</span>
                                  </button>
                                )}
                                {onDeleteSession && (
                                  <button
                                    onClick={() => {
                                      if (onDeleteSession) onDeleteSession(session.id);
                                      setActiveItemMenuId(null);
                                    }}
                                    className="w-full text-start px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 flex items-center gap-2"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>{lang === 'ug' ? 'ئۆچۈرۈش' : 'Delete'}</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      }
                    )}

                    {/* View All / Expand Toggle */}
                    {unpinnedSessions.length > 8 && (
                      <button
                        onClick={() => setShowAllRecent(!showAllRecent)}
                        className="w-full text-start px-3 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center justify-between cursor-pointer"
                      >
                        <span>
                          {showAllRecent
                            ? lang === 'ug'
                              ? 'ئاز كۆرسىتىش...'
                              : 'Show Less...'
                            : lang === 'ug'
                            ? 'ھەممىسىنى كۆرسىتىش...'
                            : lang === 'ar'
                            ? 'عرض الكل...'
                            : 'View All...'}
                        </span>
                        {showAllRecent ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 4. Bottom Floating Action Bar (Matching Screenshot Bottom Pill & Voice Circle) */}
            <div className="p-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
              {/* Blue Pill: "الدردشة / يېڭى پاراڭ" */}
              {onCreateNewSession && (
                <button
                  id="chatgpt-drawer-new-chat-pill"
                  onClick={() => {
                    onCreateNewSession();
                    setIsHistoryOpen(false);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer active:scale-98"
                >
                  <SquarePen className="w-4 h-4" />
                  <span>
                    {lang === 'ug'
                      ? 'يېڭى پاراڭ'
                      : lang === 'ar'
                      ? 'الدردشة'
                      : lang === 'tr'
                      ? 'Yeni Sohbet'
                      : 'New Chat'}
                  </span>
                </button>
              )}

              {/* Circular Voice AI Button */}
              {onOpenVoiceModal && (
                <button
                  id="chatgpt-drawer-voice-btn"
                  onClick={() => {
                    setIsHistoryOpen(false);
                    onOpenVoiceModal();
                  }}
                  className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 flex items-center justify-center transition-all cursor-pointer shrink-0"
                  title="Voice AI"
                >
                  <AudioLines className="w-4 h-4 text-slate-700 dark:text-slate-200" />
                </button>
              )}

              {/* Quick Clear All or Export Menu */}
              <button
                onClick={handleExportAllSessionsJSON}
                className="p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                title={lang === 'ug' ? 'ئېكسپورت (JSON)' : 'Export JSON'}
              >
                <FileDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gemini Model Selector Modal */}
      <ModelSelectorModal
        isOpen={isModelSelectorOpen}
        onClose={() => setIsModelSelectorOpen(false)}
        selectedModelId={activeModelId}
        onSelectModel={(modelId) => {
          if (onSelectModel) {
            onSelectModel(modelId);
          }
        }}
        lang={lang}
      />

      {/* Google Drive Modal */}
      <GoogleDriveModal
        isOpen={isDriveModalOpen}
        onClose={() => setIsDriveModalOpen(false)}
        onAttachDriveFile={(att) => {if(attachmentReadBusy.current||attachments.length>=CHAT_ATTACHMENT_COUNT||!canSendChatMessage(input,[...attachments,att])){warnAttachment('limited');return;}if(credentialAttachmentPath(att.name)||containsLikelyCredential(att.name)||containsLikelyCredential(att.textContent||'')){warnAttachment('protected');return;}setAttachments(prev=>canSendChatMessage(input,[...prev,att])?[...prev,att]:prev);}}
        lang={lang}
      />

      {/* Gemini Side Drawer matching photo_2026-09-12_12-00-20.jpg */}
      <GeminiSideDrawer
        isOpen={isGeminiDrawerOpen}
        onClose={() => setIsGeminiDrawerOpen(false)}
        lang={lang}
        chatSessions={chatSessions}
        currentMessages={messages}
        notes={notes}
        onSaveNote={onSaveNote}
        onDeleteNote={onDeleteNote}
        onNewChat={() => {
          if (onCreateNewSession) {
            onCreateNewSession();
          }
          setInput('');
        }}
        onSelectSession={onSelectSession}
        onInsertTextIntoChat={(text) => setInput((prev) => (prev ? `${prev}\n${text}` : text))}
      />
    </div>
  );
};

