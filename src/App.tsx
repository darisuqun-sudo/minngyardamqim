import { TRANSLATIONS } from './data/translations';
import { upgradeProjectTemplates } from './data/projectTemplates';
import { chatRequestBody } from './utils/chatRequest';
import { chatFailureText } from './utils/chatFailure';
import { requestChatReply } from './utils/chatTransport';
import { DEFAULT_GEMINI_MODEL_ID, isSelectableChatModel, normalizeSavedChatModel } from './data/geminiModels';
import { accountStorage, vault, restoreWorkspaceBackup, type BackupRestoreOutcome } from './accountVault';
import { localDay, recordedHabitStreak } from './utils/workspaceDates';
import { toggleTaskWithRepeat, workspaceItemId, validTaskDate, type TaskEdit } from './utils/taskManagement';
import { ModuleErrorBoundary } from './components/ModuleErrorBoundary';
import React, { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react';
import {
  AppLanguage,
  NavTab,
  ChatMessage,
  ChatSession,
  ChatAttachment,
  RoadmapPhase,
  TaskItem,
  NoteItem,
  ThemeMode,
  CalendarEvent,
  KnowledgeDoc,
  ProjectBlueprint,
  HabitItem,
  FinanceTransaction,
  BudgetGoal,
  FlashcardDeck,
  MindMapItem,
  PromptTemplate,
  DailyStandupRecord,
  VoiceMemo,
  OKRGoal,
  WebArticleSummary,
  MorningBriefing,
} from './types';
import {
  ROADMAP_PHASES,
  INITIAL_TASKS,
  INITIAL_NOTES,
} from './data/blueprintData';
import {
  INITIAL_CALENDAR_EVENTS,
  INITIAL_KNOWLEDGE_DOCS,
  INITIAL_PROJECT_BLUEPRINTS,
  INITIAL_HABITS,
  INITIAL_TRANSACTIONS,
  INITIAL_BUDGET_GOALS,
} from './data/advancedData';
import {
  INITIAL_FLASHCARD_DECKS,
  INITIAL_MIND_MAPS,
  INITIAL_PROMPT_TEMPLATES,
  INITIAL_STANDUP_RECORDS,
  INITIAL_VOICE_MEMOS,
  INITIAL_OKR_GOALS,
  INITIAL_WEB_ARTICLES,
  INITIAL_MORNING_BRIEFING,
} from './data/extendedData';
import { Navbar } from './components/Navbar';
import { ThreePageNavigation, ToolDirectory, splitCopy } from './components/SplitWorkspace';
import { tabFromHash, workspaceHash } from './workspaceRoutes';
import { isChatMessage, recoverChatSessions, workspaceLanguage, workspaceTheme } from './workspaceStorage';
import { parseLocalBackup } from './localWorkspaceBackup';
import { OverviewDashboard } from './components/OverviewDashboard';
import { AiResources } from './components/AiResources';
import { Footer } from './components/Footer';

import { VisitorAccountControl } from "./components/VisitorAccountControl";

import { isSiteTabEnabled, type PublicSiteConfig } from "./siteConfig";

const VoiceAssistantModal = lazy(() => import('./components/VoiceAssistantModal').then(module => ({default:module.VoiceAssistantModal})));
const MorningBriefingModal = lazy(() => import('./components/MorningBriefingModal').then(module => ({default:module.MorningBriefingModal})));
const GoogleDriveModal = lazy(() => import('./components/GoogleDriveModal').then(module => ({default:module.GoogleDriveModal})));
const CommandPaletteModal = lazy(() => import('./components/CommandPaletteModal').then(module => ({default:module.CommandPaletteModal})));
const BlueprintView = lazy(() => import('./components/BlueprintView').then((module) => ({ default: module.BlueprintView })));
const AssistantChatView = lazy(() => import('./components/AssistantChatView').then((module) => ({ default: module.AssistantChatView })));
const CalendarView = lazy(() => import('./components/CalendarView').then((module) => ({ default: module.CalendarView })));
const KnowledgeBaseView = lazy(() => import('./components/KnowledgeBaseView').then((module) => ({ default: module.KnowledgeBaseView })));
const ProjectsHubView = lazy(() => import('./components/ProjectsHubView').then((module) => ({ default: module.ProjectsHubView })));
const HabitsAndFinanceView = lazy(() => import('./components/HabitsAndFinanceView').then((module) => ({ default: module.HabitsAndFinanceView })));
const ProductivityView = lazy(() => import('./components/ProductivityView').then((module) => ({ default: module.ProductivityView })));
const FocusToolsView = lazy(() => import('./components/FocusToolsView').then((module) => ({ default: module.FocusToolsView })));
const DailyStandupView = lazy(() => import('./components/DailyStandupView').then((module) => ({ default: module.DailyStandupView })));
const PromptLabView = lazy(() => import('./components/PromptLabView').then((module) => ({ default: module.PromptLabView })));
const VoiceMemosView = lazy(() => import('./components/VoiceMemosView').then((module) => ({ default: module.VoiceMemosView })));
const OKRGoalsView = lazy(() => import('./components/OKRGoalsView').then((module) => ({ default: module.OKRGoalsView })));
const MindfulnessView = lazy(() => import('./components/MindfulnessView').then((module) => ({ default: module.MindfulnessView })));
const AnalyticsView = lazy(() => import('./components/AnalyticsView').then((module) => ({ default: module.AnalyticsView })));
const ImageStudioView = lazy(() => import('./components/ImageStudioView').then((module) => ({ default: module.ImageStudioView })));
const SettingsSyncView = lazy(() => import('./components/SettingsSyncView').then((module) => ({ default: module.SettingsSyncView })));
const CodingStudioView = lazy(() => import('./components/CodingStudioView').then((module) => ({ default: module.CodingStudioView })));
const WebReaderView = lazy(() => import('./components/WebReaderView').then((module) => ({ default: module.WebReaderView })));
const DocExporterView = lazy(() => import('./components/DocExporterView').then((module) => ({ default: module.DocExporterView })));
const FlashcardsView = lazy(() => import('./components/FlashcardsView').then((module) => ({ default: module.FlashcardsView })));
const MindMapView = lazy(() => import('./components/MindMapView').then((module) => ({ default: module.MindMapView })));
const LanguageTutorView = lazy(() => import('./components/LanguageTutorView').then((module) => ({ default: module.LanguageTutorView })));
const ContractBuilderView = lazy(() => import('./components/ContractBuilderView').then((module) => ({ default: module.ContractBuilderView })));
const SupabaseAdminView = lazy(() => import('./components/SupabaseAdminView').then(module => ({ default: module.SupabaseAdminView })));
const CloudSyncView = lazy(() => import('./components/CloudSyncView').then((module) => ({ default: module.CloudSyncView })));

const appStorage = {
  getItem(key: string): string | null {
    try { return accountStorage.getItem(key); } catch { return null; }
  },
  setItem(key: string, value: string) {
    try { accountStorage.setItem(key, value); } catch { /* Storage is best-effort in restricted browsers. */ }
  },
};

function emptyBriefing(): MorningBriefing {
  return {date:'',greeting:'',weatherOrVibe:'',dailyWisdomQuote:'',top3Priorities:[],calendarSummary:'',aiEnergyRecommendation:'',generatedAt:''};
}

export default function App() {
  return /^\/yusuf\/?$/.test(window.location.pathname) ? <Suspense fallback={<p dir="rtl" lang="ug" role="status">باشقۇرۇش بېتى يۈكلىنىۋاتىدۇ…</p>}><SupabaseAdminView /></Suspense> : <WorkspaceApp />;
}

function OfflineNotice({lang}:{lang:AppLanguage}){
  const [offline,setOffline]=useState(()=>typeof navigator!=='undefined'&&navigator.onLine===false);
  useEffect(()=>{const update=()=>setOffline(navigator.onLine===false);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
  if(!offline)return null;
  return <p className="workspace-offline-notice" role="status" data-workspace-offline>{({ug:'تورسىز ھالەت · ساقلانغان دەرس ۋە يەرلىك قوراللارنى ئىشلىتىڭ. AI ۋە ھېساباتنى دەلىللەش ئۈچۈن تور كېرەك.',en:'Offline · Use cached lessons and local tools. AI and account verification require a connection.',tr:'Çevrimdışı · Önbellekteki dersleri ve yerel araçları kullanın. AI ve hesap doğrulaması bağlantı gerektirir.',ar:'غير متصل · استخدم الدروس المحفوظة والأدوات المحلية. يتطلب AI والتحقق من الحساب اتصالًا.'}[lang])}</p>;
}
function ModalLoading({lang,onClose}:{lang:AppLanguage;onClose:()=>void}){
 return <div className="discovery-backdrop" onClick={onClose}><div className="discovery-dialog" role="status"><div className="discovery-heading"><span>{({ug:'يۈكلىنىۋاتىدۇ…',en:'Loading…',tr:'Yükleniyor…',ar:'جارٍ التحميل…'}[lang])}</span><button onClick={onClose}>{({ug:'تاقاش',en:'Close',tr:'Kapat',ar:'إغلاق'}[lang])}</button></div></div></div>;
}

function WorkspaceApp() {
  const [siteConfig, setSiteConfig] = useState<PublicSiteConfig>();
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/site-config', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const config = await response.json() as PublicSiteConfig;
        if (!controller.signal.aborted && typeof config.announcement === 'string') {
          setSiteConfig(config);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  // App Language State
  const [lang, setLang] = useState<AppLanguage>(() => {
    const saved = appStorage.getItem('app_lang');
    return workspaceLanguage(saved);
  });

  // App Theme Mode State (light, dark, midnight, oled, sepia)
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = appStorage.getItem('app_theme_mode');
    return workspaceTheme(saved);
  });

  const [requestedTab, setRequestedTab] = useState<NavTab>(() => tabFromHash(window.location.hash) ?? 'dashboard');
  const [moduleUnavailable, setModuleUnavailable] = useState(false);
  const activeTab = isSiteTabEnabled(requestedTab, siteConfig?.modules) ? requestedTab : 'tools';
  // Move the single existing navigation (including account dialog) into the
  // desktop chat title bar. Keep the phone's existing bottom navigation.
  const [wideChatHeader,setWideChatHeader] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 1100px)').matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query=window.matchMedia('(min-width: 1100px)');
    const update=()=>setWideChatHeader(query.matches);
    update();
    if (query.addEventListener) {
      query.addEventListener('change',update);
      return ()=>query.removeEventListener('change',update);
    }
    query.addListener(update);
    return ()=>query.removeListener(update);
  }, []);
  const inlineChatNav = activeTab === 'assistant' && wideChatHeader;

  const chatShellRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (activeTab !== 'assistant') return;
    const viewport = window.visualViewport;
    const shell = chatShellRef.current;
    if (!viewport || !shell) return;
    const fitChat = () => {
      if (viewport.scale !== 1) {
        shell.style.removeProperty('--chat-viewport');
        delete shell.dataset.chatKeyboard;
        return;
      }
      shell.style.setProperty('--chat-viewport', viewport.height + 'px');
      shell.dataset.chatKeyboard = String(window.innerHeight - viewport.height > 120);
    };
    fitChat();
    viewport.addEventListener('resize', fitChat);
    window.addEventListener('resize', fitChat);
    return () => {
      viewport.removeEventListener('resize', fitChat);
      window.removeEventListener('resize', fitChat);
      shell.style.removeProperty('--chat-viewport');
      delete shell.dataset.chatKeyboard;
    };
  }, [activeTab]);
  useEffect(() => {
    const syncRoute = () => {
      setRequestedTab(tabFromHash(window.location.hash) ?? 'dashboard');
      setModuleUnavailable(false);
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => { window.removeEventListener('hashchange', syncRoute); window.removeEventListener('popstate', syncRoute); };
  }, []);
  const setActiveTab = (tab: NavTab) => {
    const enabled = isSiteTabEnabled(tab, siteConfig?.modules);
    setModuleUnavailable(!enabled);
    if (enabled) {
      const hash = workspaceHash(tab);
      if (window.location.hash !== hash && (window.location.hash || tab !== 'dashboard')) window.history.pushState(null, '', hash);
      if (activeTab !== tab) window.scrollTo({ top: 0, behavior: 'instant' });
      setRequestedTab(tabFromHash(hash) ?? tab);
    }
  };
  const [selectedPillarId, setSelectedPillarId] = useState<string>('frontend-ui');
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState<boolean>(false);
  const [voiceOpened,setVoiceOpened]=useState(false);
  const [briefingOpened,setBriefingOpened]=useState(false);
  const [driveOpened,setDriveOpened]=useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [isGoogleDriveModalOpen, setIsGoogleDriveModalOpen] = useState<boolean>(false);

  // Chat Sessions and active session state
  const [chatSessions, setChatSessions] = useState<ChatSession[]>(() => {
    const savedSessions = appStorage.getItem('app_chat_sessions');
    if (savedSessions) {
      try {
        const parsed = recoverChatSessions(JSON.parse(savedSessions));
        if (parsed.length > 0) return parsed;
      } catch (e) {}
    }
    // Backward compatibility with previous single chat messages
    const oldSavedMsgs = appStorage.getItem('app_chat_messages');
    if (oldSavedMsgs) {
      try {
        const value = JSON.parse(oldSavedMsgs);
        const parsedMsgs = Array.isArray(value) ? value.filter(isChatMessage) : [];
        if (Array.isArray(parsedMsgs) && parsedMsgs.length > 0) {
          return [
            {
              id: 'session-legacy-1',
              title: 'ئىلگىرىكى سۆھبەت',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              messages: parsedMsgs,
              personaId: 'universal',
            },
          ];
        }
      } catch (e) {}
    }
    const now = new Date().toISOString();
    return [{id: 'session-main', title: ({ug:'سۆھبەت', en:'New Chat', tr:'Yeni Sohbet', ar:'محادثة جديدة'})[lang], createdAt: now, updatedAt: now, messages: [], personaId: 'universal'}];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const savedActiveId = appStorage.getItem('app_active_session_id');
    return savedActiveId || 'session-main';
  });

  const activeChatSession =
    chatSessions.find((s) => s.id === activeSessionId) ||
    chatSessions[0] || {
      id: 'session-fallback',
      title: 'سۆھبەت',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
      personaId: 'universal',
    };

  const messages = useMemo(() => activeChatSession.messages.filter(
    m => !(m.role === 'model' && /^msg-welcome(?:-\d+)?$/.test(m.id ?? '')),
  ), [activeChatSession.messages]);
  const [isLoadingChat, setIsLoadingChat] = useState<boolean>(false);
  const chatInFlight=useRef(false);

  // Selected Gemini Model (Persisted)
  const [selectedGeminiModel, setSelectedGeminiModel] = useState<string>(() => {
    try { return normalizeSavedChatModel(appStorage.getItem('gemini_selected_model')); }
    catch { return DEFAULT_GEMINI_MODEL_ID; }
  });

  const handleSelectGeminiModel = (modelId: string) => {
    if (!isSelectableChatModel(modelId)) return;
    setSelectedGeminiModel(modelId);
    try { appStorage.setItem('gemini_selected_model', modelId); } catch {}
  };

  // Roadmap phases
  const [roadmapPhases, setRoadmapPhases] = useState<RoadmapPhase[]>(() => {
    const saved = appStorage.getItem('app_roadmap_phases');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return ROADMAP_PHASES;
  });

  // Tasks state
  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    const saved = appStorage.getItem('app_tasks');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Notes state
  const [notes, setNotes] = useState<NoteItem[]>(() => {
    const saved = appStorage.getItem('app_notes');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Calendar Events
  const [events, setEvents] = useState<CalendarEvent[]>(() => {
    const saved = appStorage.getItem('app_calendar_events');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Knowledge Documents
  const [docs, setDocs] = useState<KnowledgeDoc[]>(() => {
    const saved = appStorage.getItem('app_knowledge_docs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Project Blueprints
  const [blueprints] = useState<ProjectBlueprint[]>(() => {
    const saved = appStorage.getItem('app_project_blueprints');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return upgradeProjectTemplates(parsed);
      } catch (e) {}
    }
    return INITIAL_PROJECT_BLUEPRINTS;
  });

  // Habits
  const [habits, setHabits] = useState<HabitItem[]>(() => {
    const saved = appStorage.getItem('app_habits');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Finance Transactions
  const [transactions, setTransactions] = useState<FinanceTransaction[]>(() => {
    const saved = appStorage.getItem('app_transactions');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Budget Goals
  const [budgetGoals, setBudgetGoals] = useState<BudgetGoal[]>(() => {
    const saved = appStorage.getItem('app_budget_goals');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Flashcards & Quiz Decks
  const [flashcardDecks, setFlashcardDecks] = useState<FlashcardDeck[]>(() => {
    const saved = appStorage.getItem('app_flashcard_decks');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return INITIAL_FLASHCARD_DECKS;
  });

  // Mind Maps
  const [mindMaps, setMindMaps] = useState<MindMapItem[]>(() => {
    const saved = appStorage.getItem('app_mind_maps');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Prompt Lab Templates
  const [promptTemplates, setPromptTemplates] = useState<PromptTemplate[]>(() => {
    const saved = appStorage.getItem('app_prompt_templates');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return INITIAL_PROMPT_TEMPLATES;
  });

  // Standup Records
  const [standupHistory, setStandupHistory] = useState<DailyStandupRecord[]>(() => {
    const saved = appStorage.getItem('app_standup_history');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Voice Memos
  const [voiceMemos, setVoiceMemos] = useState<VoiceMemo[]>(() => {
    const saved = appStorage.getItem('app_voice_memos');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // OKR Goals
  const [okrGoals, setOkrGoals] = useState<OKRGoal[]>(() => {
    const saved = appStorage.getItem('app_okr_goals');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Web Reader Articles
  const [webArticles, setWebArticles] = useState<WebArticleSummary[]>(() => {
    const saved = appStorage.getItem('app_web_articles');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Morning Briefing
  const [morningBriefing, setMorningBriefing] = useState<MorningBriefing>(() => {
    const saved = appStorage.getItem('app_morning_briefing');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          && Object.keys(INITIAL_MORNING_BRIEFING).every((key) => key in parsed)) return parsed;
      } catch (e) {}
    }
    return emptyBriefing();
  });
  const [isMorningBriefingOpen, setIsMorningBriefingOpen] = useState<boolean>(false);

  // Global Keyboard Shortcut for Command Palette (Ctrl+K or Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Synchronize document direction and theme classes
  useEffect(() => {
    appStorage.setItem('app_lang', lang);
    document.documentElement.dir = (lang === 'ug' || lang === 'ar') ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    const titleSuffix = {ug:'ئۇيغۇرچە AI ئۆگىنىش ۋە قوراللار',en:'AI learning in Uyghur and tools',tr:'Uygurca yapay zekâ eğitimi ve araçlar',ar:'تعلّم الذكاء الاصطناعي بالأويغورية والأدوات'}[lang];
    document.title = TRANSLATIONS[lang].appName + ' | ' + titleSuffix;
  }, [lang]);

  useEffect(() => {
    try { appStorage.setItem('app_theme_mode', themeMode); } catch { /* appearance can still change in this tab */ }
    const root = document.documentElement;
    const media = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    function apply() {
      root.classList.remove('dark','theme-midnight','theme-oled','theme-sepia');
      const resolved = themeMode === 'system' ? (media?.matches ? 'dark' : 'light') : themeMode;
      root.dataset.theme = themeMode;
      if (resolved === 'dark') root.classList.add('dark');
      else if (resolved === 'midnight') root.classList.add('dark','theme-midnight');
      else if (resolved === 'oled') root.classList.add('dark','theme-oled');
      else if (resolved === 'sepia') root.classList.add('theme-sepia');
      const bar=document.querySelector('meta[name="theme-color"]');
      if(bar)bar.setAttribute('content', ({light:'#f3f5f2',dark:'#141e1b',midnight:'#101623',oled:'#000000',sepia:'#f3ead7'})[resolved]);
    }
    apply();
    media?.addEventListener?.('change',apply);
    return () => media?.removeEventListener?.('change',apply);
  }, [themeMode]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === 'app_theme_mode' || event.key === null) {
        try { setThemeMode(workspaceTheme(appStorage.getItem('app_theme_mode'))); } catch {}
      }
    };
    window.addEventListener('storage',sync);
    return () => window.removeEventListener('storage',sync);
  }, []);

  // A first load of an empty signed-in vault must not populate it with UI
  // defaults before the user chooses whether to restore or copy old records.
  // Keep the existing guest and populated-account persistence unchanged.
  const initiallyEmptyAccount=useRef(vault().canTransfer?.()??false);
  const unpersistedDefaults=useRef(new Map<string,string>());
  function persistWorkspaceValue(key:string,value:string){
    if(initiallyEmptyAccount.current&&appStorage.getItem(key)===null){
      if(!unpersistedDefaults.current.has(key)){unpersistedDefaults.current.set(key,value);return;}
      if(unpersistedDefaults.current.get(key)===value)return;
    }
    appStorage.setItem(key,value);
  }
  // Persist items
  useEffect(() => {
    persistWorkspaceValue('app_chat_sessions', JSON.stringify(chatSessions));
    if(vault().mode()==='guest')appStorage.setItem('app_chat_messages', JSON.stringify(messages));
  }, [chatSessions, messages]);

  useEffect(() => {
    persistWorkspaceValue('app_active_session_id', activeSessionId);
  }, [activeSessionId]);

  useEffect(() => {
    persistWorkspaceValue('app_roadmap_phases', JSON.stringify(roadmapPhases));
  }, [roadmapPhases]);

  useEffect(() => {
    persistWorkspaceValue('app_tasks', JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    persistWorkspaceValue('app_notes', JSON.stringify(notes));
  }, [notes]);

  // Automatically sync chat conversations to Notebooks / Notes (ھەر قېتىم پاراڭلاشقان پاراڭلارنى يېڭى خاتىرىلەرگە ئاپتوماتىك ساقلاش)
  useEffect(() => {
    if (!chatSessions || chatSessions.length === 0) return;

    // Find sessions that have at least 1 user message
    const sessionsWithChat = chatSessions.filter(
      (s) => !s.notesSyncDisabled && s.messages && s.messages.some((m) => m.role === 'user')
    );

    if (sessionsWithChat.length === 0) return;

    setNotes((prevNotes) => {
      let changed = false;
      const updatedNotes = [...prevNotes];

      for (const session of sessionsWithChat) {
        const noteId = `nb-chat-${session.id}`;
        const existingIdx = updatedNotes.findIndex((n) => n.id === noteId);

        // Format conversation transcript clearly
        const dialogueLines = session.messages
          .filter((m) => m.content && m.content.trim().length > 0)
          .map((m) => {
            const roleBadge = m.role === 'user' ? '👤 سىز' : '🤖 Gemini AI';
            const timeStr = m.timestamp ? ` (${m.timestamp})` : '';
            return `${roleBadge}${timeStr}:\n${m.content}`;
          })
          .join('\n\n---\n\n');

        const sessionTitle = session.title?.trim() || (lang === 'ug' ? 'سۆھبەت خاتىرىسى' : 'Chat Notes');
        const formattedContent = `# 💬 ${sessionTitle}\n\n${dialogueLines}`;

        if (existingIdx >= 0) {
          const current = updatedNotes[existingIdx];
          if(current.isChatSync===false)continue; // Manual edits detach this note from the transcript.
          if (current.content !== formattedContent || current.title !== sessionTitle) {
            updatedNotes[existingIdx] = {
              ...current,
              title: sessionTitle,
              content: formattedContent,
              updatedAt: session.updatedAt || new Date().toISOString(),
              isChatSync: true,
              chatSessionId: session.id,
              tags: ['سۆھبەت', 'Gemini'],
            };
            changed = true;
          }
        } else {
          // Prepend at the top of notes so it immediately appears in Notebooks
          updatedNotes.unshift({
            id: noteId,
            title: sessionTitle,
            content: formattedContent,
            tags: ['سۆھبەت', 'Gemini'],
            updatedAt: session.updatedAt || new Date().toISOString(),
            isChatSync: true,
            chatSessionId: session.id,
          });
          changed = true;
        }
      }

      return changed ? updatedNotes : prevNotes;
    });
  }, [chatSessions, lang]);

  useEffect(() => {
    persistWorkspaceValue('app_calendar_events', JSON.stringify(events));
  }, [events]);

  useEffect(() => {
    persistWorkspaceValue('app_knowledge_docs', JSON.stringify(docs));
  }, [docs]);

  useEffect(() => {
    persistWorkspaceValue('app_project_blueprints', JSON.stringify(blueprints));
  }, [blueprints]);

  useEffect(() => {
    persistWorkspaceValue('app_habits', JSON.stringify(habits));
  }, [habits]);

  useEffect(() => {
    persistWorkspaceValue('app_transactions', JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    persistWorkspaceValue('app_budget_goals', JSON.stringify(budgetGoals));
  }, [budgetGoals]);

  useEffect(() => {
    persistWorkspaceValue('app_flashcard_decks', JSON.stringify(flashcardDecks));
  }, [flashcardDecks]);

  useEffect(() => {
    persistWorkspaceValue('app_mind_maps', JSON.stringify(mindMaps));
  }, [mindMaps]);

  useEffect(() => {
    persistWorkspaceValue('app_prompt_templates', JSON.stringify(promptTemplates));
  }, [promptTemplates]);

  useEffect(() => {
    persistWorkspaceValue('app_standup_history', JSON.stringify(standupHistory));
  }, [standupHistory]);

  useEffect(() => {
    persistWorkspaceValue('app_voice_memos', JSON.stringify(voiceMemos));
  }, [voiceMemos]);

  useEffect(() => {
    persistWorkspaceValue('app_okr_goals', JSON.stringify(okrGoals));
  }, [okrGoals]);

  useEffect(() => {
    persistWorkspaceValue('app_web_articles', JSON.stringify(webArticles));
  }, [webArticles]);

  useEffect(() => {
    persistWorkspaceValue('app_morning_briefing', JSON.stringify(morningBriefing));
  }, [morningBriefing]);

  // AI Chat Handlers & Session Management
  const handleCreateNewSession = () => {
    const newSession: ChatSession = {
      id: `session-${Date.now()}`,
      title:
        lang === 'ug'
          ? 'يېڭى سۆھبەت'
          : lang === 'tr'
          ? 'Yeni Sohbet'
          : lang === 'ar'
          ? 'محادثة جديدة'
          : 'New Chat',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
      personaId: 'universal',
    };
    setChatSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
  };

  const handleSelectSession = (sessionId: string) => {
    setActiveSessionId(sessionId);
  };

  const handleDeleteSession = (sessionId: string) => {
    setChatSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== sessionId);
      if (filtered.length === 0) {
        const fresh: ChatSession = {
          id: `session-${Date.now()}`,
          title: lang === 'ug' ? 'يېڭى سۆھبەت' : 'New Chat',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          messages: [],
          personaId: 'universal',
        };
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (activeSessionId === sessionId) {
        setActiveSessionId(filtered[0].id);
      }
      return filtered;
    });
  };

  const handleRenameSession = (sessionId: string, newTitle: string) => {
    if (!newTitle.trim()) return;
    setChatSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, title: newTitle.trim() } : s))
    );
  };

  const handleTogglePinSession = (sessionId: string) => {
    setChatSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, pinned: !s.pinned } : s))
    );
  };

  const handleClearAllSessions = () => {
    const fresh: ChatSession = {
      id: `session-${Date.now()}`,
      title: lang === 'ug' ? 'يېڭى سۆھبەت' : 'New Chat',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
      personaId: 'universal',
    };
    setChatSessions([fresh]);
    setActiveSessionId(fresh.id);
  };

  const handleSendMessage = async (
    text: string,
    personaId: string = 'universal',
    attachments?: ChatAttachment[],
    modelId?: string
  ) => {
    if(chatInFlight.current)return undefined;
    chatInFlight.current=true;
    const chosenModel = modelId || selectedGeminiModel;
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      attachments: attachments && attachments.length > 0 ? attachments : undefined,
    };

    // Calculate updated messages for active session and auto-generate title if default
    let updatedSessionMessages: ChatMessage[] = [];
    setChatSessions((prev) =>
      prev.map((s) => {
        if (s.id !== activeSessionId) return s;
        const isGenericTitle =
          s.title === 'يېڭى سۆھبەت' ||
          s.title === 'دەسلەپكى سۆھبەت' ||
          s.title === 'Yeni Sohbet' ||
          s.title === 'محادثة جديدة' ||
          s.title === 'New Chat' ||
          s.title === 'سۆھبەت';
        const newTitle = isGenericTitle
          ? text.trim().slice(0, 36) || s.title
          : s.title;

        updatedSessionMessages = [...s.messages, userMsg];
        return {
          ...s,
          title: newTitle,
          updatedAt: new Date().toISOString(),
          messages: updatedSessionMessages,
          personaId: personaId || s.personaId,
        };
      })
    );

    setIsLoadingChat(true);

    let failureText = chatFailureText(lang);
    try {
      const historyContext = (updatedSessionMessages.length > 0
        ? updatedSessionMessages
        : [...messages, userMsg]
      ).filter(message => !message.id.startsWith('msg-err-')).slice(-8);

      const body = chatRequestBody(historyContext,personaId,chosenModel);
      if(!body){failureText=chatFailureText(lang,'CHAT_INPUT_INVALID');throw Error('Chat request too large');}
      const result=await requestChatReply(body,lang);
      if(result.ok===false){failureText=result.message;throw Error('Chat response unavailable');}
      const replyContent=result.reply;
      const modelUsed=result.modelUsed;

      const aiMsg: ChatMessage = {
        id: `msg-ai-${Date.now()}`,
        role: 'model',
        content: replyContent,
        modelUsed,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setChatSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                updatedAt: new Date().toISOString(),
                messages: [...s.messages, aiMsg],
              }
            : s
        )
      );

      return replyContent;
    } catch {
      const errorMsg: ChatMessage = {
        id: `msg-err-${Date.now()}`,
        role: 'model',
        content: failureText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setChatSessions((prev) =>
        prev.map((s) =>
          s.id === activeSessionId
            ? {
                ...s,
                updatedAt: new Date().toISOString(),
                messages: [...s.messages, errorMsg],
              }
            : s
        )
      );

      return undefined;
    } finally {
      chatInFlight.current=false;
      setIsLoadingChat(false);
    }
  };

  const handleQuickAsk = (prompt: string, persona?: string) => {
    setActiveTab('assistant');
    handleSendMessage(prompt, persona || 'universal');
  };

  // Calendar Handlers
  const handleAddCalendarEvent = (event: Omit<CalendarEvent, 'id'>) => {
    const newEvent: CalendarEvent = {
      ...event,
      id: workspaceItemId('evt'),
    };
    setEvents((prev) => [newEvent, ...prev]);
  };

  const handleToggleCalendarEvent = (id: string) => {
    setEvents((prev) =>
      prev.map((e) => (e.id === id ? { ...e, completed: !e.completed } : e))
    );
  };

  const handleDeleteCalendarEvent = (id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  };

  // Knowledge Docs Handlers
  const handleAddKnowledgeDoc = (doc: KnowledgeDoc) => {
    setDocs((prev) => [doc, ...prev]);
  };

  const handleUpdateKnowledgeDoc = (id: string, update: (doc: KnowledgeDoc) => KnowledgeDoc) => {
    setDocs(prev=>prev.map(doc=>doc.id===id?update(doc):doc));
  };

  const handleTogglePinDoc = (id: string) => {
    setDocs((prev) =>
      prev.map((d) => (d.id === id ? { ...d, pinned: !d.pinned } : d))
    );
  };

  const handleDeleteKnowledgeDoc = (id: string) => {
    setDocs((prev) => prev.filter((d) => d.id !== id));
  };

  // Habits Handlers
  const handleToggleHabitToday = (id: string) => {
    const todayStr = localDay();
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== id) return h;
        const alreadyDone = h.completedDates.includes(todayStr);
        const newCompletedDates = alreadyDone
          ? h.completedDates.filter((d) => d !== todayStr)
          : [...h.completedDates, todayStr];
        const {streak:newStreak,bestStreak:newBestStreak}=recordedHabitStreak(newCompletedDates,todayStr,h.frequency);
        return {
          ...h,
          completedDates: newCompletedDates,
          streak: newStreak,
          bestStreak: newBestStreak,
        };
      })
    );
  };

  const handleAddHabit = (
    habit: Omit<HabitItem, 'id' | 'streak' | 'bestStreak' | 'completedDates'>
  ) => {
    const newH: HabitItem = {
      ...habit,
      id: workspaceItemId('habit'),
      streak: 0,
      bestStreak: 0,
      completedDates: [],
    };
    setHabits((prev) => [newH, ...prev]);
  };

  const handleDeleteHabit = (id: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== id));
  };

  // Finance Transactions Handlers
  const handleAddTransaction = (tx: Omit<FinanceTransaction, 'id'>) => {
    const newTx: FinanceTransaction = {
      ...tx,
      id: workspaceItemId('tx'),
    };
    setTransactions((prev) => [newTx, ...prev]);
  };

  const handleDeleteTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  const handleSaveBudgetGoal = (goal: BudgetGoal) => {
    setBudgetGoals(prev => prev.some(g=>g.id===goal.id) ? prev.map(g=>g.id===goal.id?goal:g) : [...prev,goal]);
  };
  const handleDeleteBudgetGoal = (id:string) => {
    setBudgetGoals(prev=>prev.filter(g=>g.id!==id));
  };

  // Task Handlers
  const handleAddTask = (newTask: Omit<TaskItem, 'id' | 'createdAt'>) => {
    const task: TaskItem = {
      ...newTask,
      id: workspaceItemId('task'),
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => task.okrMilestoneSource && prev.some(t=>t.okrMilestoneSource===task.okrMilestoneSource) ? prev : [task, ...prev]);
  };

  const handleEditTask = (id:string, edits:TaskEdit) => {
    setTasks(prev=>prev.map(task=>task.id===id?{...task,...edits,
      repeatAnchorDay: task.dueDate!==edits.dueDate ? (validTaskDate(edits.dueDate)?Number(edits.dueDate!.slice(-2)):undefined) : task.repeatAnchorDay}:task));
  };

  const handleToggleTask = (id:string) => {
    const now=new Date();
    setTasks(prev=>toggleTaskWithRepeat(prev,id,now));
  };

  const handleRemoveSubtask=(taskId:string,subtaskId:string)=>{
    setTasks(prev=>prev.map(t=>t.id===taskId?{...t,subtasks:(t.subtasks||[]).filter(s=>s.id!==subtaskId)}:t));
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleAddSubtasks = (
    taskId: string,
    subtasks: { id: string; title: string; done: boolean }[]
  ) => {
    setTasks((prev) =>
      prev.map(t=>{
        if(t.id!==taskId)return t;
        const seen=new Set((t.subtasks||[]).map(st=>st.title.trim().toLowerCase()));
        const additions=subtasks.filter(st=>{const key=st.title.trim().toLowerCase();if(!key||seen.has(key))return false;seen.add(key);return true;});
        return {...t,subtasks:[...(t.subtasks||[]),...additions]};
      })
    );
  };

  const handleToggleSubtask = (taskId: string, subtaskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== taskId) return t;
        return {
          ...t,
          subtasks: (t.subtasks || []).map((st) =>
            st.id === subtaskId ? { ...st, done: !st.done } : st
          ),
        };
      })
    );
  };

  // Note Handlers
  const handleSaveNote = (note: NoteItem) => {
    setNotes((prev) => {
      const idx = prev.findIndex((n) => n.id === note.id);
      if (idx >= 0) {
        const copy = [...prev];
        const current=prev[idx];
        const manual=current.isChatSync===true && (note.title!==current.title || note.content!==current.content || JSON.stringify(note.tags)!==JSON.stringify(current.tags));
        copy[idx] = manual || current.isChatSync===false ? {...note,isChatSync:false} : note;
        return copy;
      }
      return [note, ...prev];
    });
  };

  const handleDeleteNote = (id: string) => {
    const note=notes.find(n=>n.id===id);
    const sessionId=note?.chatSessionId || (id.startsWith('nb-chat-')?id.slice('nb-chat-'.length):undefined);
    if(sessionId)setChatSessions(prev=>prev.map(s=>s.id===sessionId?{...s,notesSyncDisabled:true}:s));
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  // Roadmap task toggler
  const handleToggleRoadmapTask = (phaseId: string, taskId: string) => {
    setRoadmapPhases((prev) =>
      prev.map((phase) => {
        if (phase.id !== phaseId) return phase;
        return {
          ...phase,
          tasks: phase.tasks.map((task) =>
            task.id === taskId ? { ...task, done: !task.done } : task
          ),
        };
      })
    );
  };

  // Flashcards CRUD
  const handleAddDeck = (deck: FlashcardDeck) => {
    setFlashcardDecks((prev) => [deck, ...prev]);
  };

  const handleUpdateDeck = (deck: FlashcardDeck) => {
    setFlashcardDecks((prev) => prev.map((d) => (d.id === deck.id ? deck : d)));
  };

  const handleDeleteDeck = (deckId: string) => {
    setFlashcardDecks((prev) => prev.filter((d) => d.id !== deckId));
  };

  // Mind Maps CRUD
  const handleAddMindMap = (map: MindMapItem) => {
    setMindMaps((prev) => [map, ...prev]);
  };

  const handleUpdateMindMap = (id: string, update: (latest: MindMapItem) => MindMapItem) => {
    setMindMaps((prev) => prev.map((m) => (m.id === id ? update(m) : m)));
  };

  const handleDeleteMindMap = (mapId: string) => {
    setMindMaps((prev) => prev.filter((m) => m.id !== mapId));
  };

  // Prompt Lab CRUD
  const handleAddPromptTemplate = (tpl: PromptTemplate) => {
    setPromptTemplates((prev) => [tpl, ...prev]);
  };

  const handleDeletePromptTemplate = (id: string) => {
    setPromptTemplates((prev) => prev.filter((t) => t?.id !== id));
  };

  // Daily Standup CRUD
  const handleSaveStandupRecord = (rec: DailyStandupRecord) => {
    setStandupHistory((prev) => [rec, ...prev.filter((r) => r.id !== rec.id)]);
  };

  // Voice Memos CRUD
  const handleAddVoiceMemo = (memo: VoiceMemo) => {
    setVoiceMemos((prev) => [memo, ...prev]);
  };

  const handleDeleteVoiceMemo = (id: string) => {
    setVoiceMemos((prev) => prev.filter((m) => m?.id !== id));
  };

  // OKR Goals CRUD
  const handleAddOkrGoal = (goal: OKRGoal) => {
    setOkrGoals((prev) => [goal, ...prev]);
  };

  const handleUpdateOkrGoal = (goalId: string, update: (latest: OKRGoal) => OKRGoal) => {
    setOkrGoals((prev) => prev.map((g) => (g.id === goalId ? update(g) : g)));
  };

  const handleDeleteOkrGoal = (id: string) => {
    setOkrGoals((prev) => prev.filter((g) => g.id !== id));
  };

  // Web Articles CRUD
  const handleAddWebArticle = (article: WebArticleSummary) => {
    setWebArticles((prev) => [article, ...prev]);
  };

  const handleDeleteWebArticle = (id: string) => {
    setWebArticles((prev) => prev.filter((a) => a.id !== id));
  };

  // Only invoked from the explicit confirmation in the private backup tool. Leave account, course progress,
  // image gallery, remote configuration, language/theme and existing backup snapshots alone.
  const handleResetDefaults = async (): Promise<BackupRestoreOutcome> => {
    const data = {
      app_tasks:[],app_notes:[],app_calendar_events:[],app_knowledge_docs:[],app_habits:[],app_transactions:[],
      app_budget_goals:[],app_mind_maps:[],app_standup_history:[],app_voice_memos:[],app_okr_goals:[],app_web_articles:[],
      app_mindfulness_journal:[],app_chat_sessions:[{id:'session-main',title:lang==='ug'?'سۆھبەت':'New Chat',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),messages:[],personaId:'universal'}],app_active_session_id:'session-main',app_morning_briefing:emptyBriefing(),
      app_project_blueprints:INITIAL_PROJECT_BLUEPRINTS,app_prompt_templates:INITIAL_PROMPT_TEMPLATES,
      app_flashcard_decks:INITIAL_FLASHCARD_DECKS,app_roadmap_phases:ROADMAP_PHASES,
    };
    try {return await restoreWorkspaceBackup(parseLocalBackup(JSON.stringify({appId:'smart-assistant-build',version:'3.1',data})));}
    catch {return 'rejected';}
  };

  const workspaceNavigation = <ThreePageNavigation lang={lang} active={activeTab} navigate={setActiveTab} account={<VisitorAccountControl lang={lang} />} />;

  return (
    <div ref={chatShellRef} data-chat-page={activeTab === 'assistant'} className="workspace-shell min-h-screen flex flex-col bg-slate-100/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200 font-sans">
      <button type="button" className="studio-skip-link" onClick={() => document.getElementById('workspace-main')?.focus()}>
        {{ ug: 'ئاساسىي مەزمۇنغا ئۆتۈش', en: 'Skip to main content', tr: 'Ana içeriğe geç', ar: 'انتقل إلى المحتوى الرئيسي' }[lang]}
      </button>
      <Navbar
        setActiveTab={setActiveTab}
        lang={lang}
        setLang={setLang}
        themeMode={themeMode}
        setThemeMode={setThemeMode}
        onOpenVoiceModal={() => (setVoiceOpened(true),setIsVoiceModalOpen(true))}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        inlineNavigation={inlineChatNav ? workspaceNavigation : undefined}
      />

      {!inlineChatNav && workspaceNavigation}
      {activeTab!=='assistant'&&<OfflineNotice lang={lang}/>}
      <div className="studio-route-body flex flex-1">
        <main id="workspace-main" tabIndex={-1} className="studio-app-main min-w-0 flex-1 px-4 sm:px-6 lg:px-8 pt-6">
          {activeTab !== 'assistant' && siteConfig?.announcement && <p className="mb-4 whitespace-pre-wrap [overflow-wrap:anywhere] rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm dark:border-indigo-900 dark:bg-indigo-950/50" dir="auto">
            {siteConfig.announcement.split(/(https:\/\/minngyardamqim-apps\.vercel\.app\/)/g).map((part, index) => index % 2 === 1
              ? <a key={index} href={part} className="underline"><bdi dir="ltr">{part}</bdi></a>
              : part)}
          </p>}
          {(moduleUnavailable || requestedTab !== activeTab) && <p className="mb-3" role="status">{
            ({
              ug: 'بۇ بۆلەك ھازىرچە تاقاق.',
              en: 'This module is temporarily unavailable.',
              tr: 'Bu bölüm geçici olarak kapalı.',
              ar: 'هذه الوحدة غير متاحة مؤقتًا.',
            })[lang]
          }</p>}
          <ModuleErrorBoundary key={activeTab} uyghur={lang === 'ug'}>
          <Suspense fallback={<p role="status" className="py-6 text-center">{lang === 'ug' ? 'يۈكلىنىۋاتىدۇ…' : 'Loading…'}</p>}>
        {activeTab !== 'dashboard' && activeTab !== 'assistant' && activeTab !== 'tools' && activeTab !== 'resourceArchive' && (
          <div className="split-tool-back"><button type="button" className="studio-text-button" onClick={() => setActiveTab('tools')}>{splitCopy[lang].back}</button></div>
        )}
        {activeTab === 'tools' && <ToolDirectory lang={lang} navigate={setActiveTab} modules={siteConfig?.modules} />}
        {activeTab === 'dashboard' && (
          <OverviewDashboard
            lang={lang}
            setActiveTab={setActiveTab}
            modules={siteConfig?.modules}
            onQuickAsk={handleQuickAsk}
          />
        )}

        {activeTab === 'resourceArchive' && <AiResources lang={lang} archive />}

        {activeTab === 'voicememos' && (
          <VoiceMemosView
            voiceMemos={voiceMemos}
            onAddVoiceMemo={handleAddVoiceMemo}
            onDeleteVoiceMemo={handleDeleteVoiceMemo}
            onAddTask={handleAddTask}
            onAddNote={handleSaveNote}
            language={lang}
            isRTL={lang === 'ug' || lang === 'ar'}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            tasks={tasks}
            events={events}
            habits={habits}
            transactions={transactions}
            standupRecords={standupHistory}
            language={lang}
            isRTL={lang === 'ug' || lang === 'ar'}
          />
        )}

        {activeTab === 'docExporter' && (
          <DocExporterView
            tasks={tasks}
            events={events}
            knowledgeDocs={docs}
            blueprints={blueprints}
            standupRecords={standupHistory}
            voiceMemos={voiceMemos}
            okrGoals={okrGoals}
            flashcardDecks={flashcardDecks}
            habits={habits}
            language={lang}
            isRTL={lang === 'ug' || lang === 'ar'}
          />
        )}

        {activeTab === 'webReader' && (
          <WebReaderView
            articles={webArticles}
            onAddArticle={handleAddWebArticle}
            onDeleteArticle={handleDeleteWebArticle}
            onAddKnowledgeDoc={handleAddKnowledgeDoc}
            onAddTask={handleAddTask}
            language={lang}
            isRTL={lang === 'ug' || lang === 'ar'}
          />
        )}

        {activeTab === 'okrGoals' && (
          <OKRGoalsView
            okrGoals={okrGoals}
            tasks={tasks}
            onAddGoal={handleAddOkrGoal}
            onUpdateGoal={handleUpdateOkrGoal}
            onDeleteGoal={handleDeleteOkrGoal}
            onAddTask={handleAddTask}
            language={lang}
            isRTL={lang === 'ug' || lang === 'ar'}
          />
        )}

        {activeTab === 'blueprint' && (
          <BlueprintView
            lang={lang}
            roadmap={roadmapPhases}
            onToggleRoadmapTask={handleToggleRoadmapTask}
          />
        )}

        {activeTab === 'assistant' && (
          <AssistantChatView
            lang={lang}
            messages={messages}
            chatSessions={chatSessions}
            activeSessionId={activeSessionId}
            selectedModelId={selectedGeminiModel}
            notes={notes}
            onSaveNote={handleSaveNote}
            onDeleteNote={handleDeleteNote}
            onSelectModel={handleSelectGeminiModel}
            onSendMessage={handleSendMessage}
            onCreateNewSession={handleCreateNewSession}
            onSelectSession={handleSelectSession}
            onDeleteSession={handleDeleteSession}
            onRenameSession={handleRenameSession}
            onTogglePinSession={handleTogglePinSession}
            onClearAllSessions={handleClearAllSessions}
            isLoading={isLoadingChat}
            onOpenVoiceModal={() => (setVoiceOpened(true),setIsVoiceModalOpen(true))}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            lang={lang}
            events={events}
            tasks={tasks}
            onAddEvent={handleAddCalendarEvent}
            onToggleEvent={handleToggleCalendarEvent}
            onDeleteEvent={handleDeleteCalendarEvent}
            onBulkSetEvents={(newEvents) => setEvents(newEvents)}
          />
        )}

        {activeTab === 'knowledge' && (
          <KnowledgeBaseView
            lang={lang}
            docs={docs}
            onAddDoc={handleAddKnowledgeDoc}
            onUpdateDoc={handleUpdateKnowledgeDoc}
            onTogglePinDoc={handleTogglePinDoc}
            onDeleteDoc={handleDeleteKnowledgeDoc}
          />
        )}

        {activeTab === 'projects' && (
          <ProjectsHubView
            lang={lang}
            blueprints={blueprints}
          />
        )}

        {(activeTab === 'codingStudio' || activeTab === 'codeStudio') && (
          <CodingStudioView
            lang={lang}
            onSaveToNotes={(title, content) => {
              handleSaveNote({
                id: workspaceItemId('note'),
                title,
                content,
                tags: ['Coding', 'Snippets'],
                updatedAt: new Date().toISOString(),
              });
            }}
          />
        )}

        {activeTab === 'imageStudio' && (
          <ImageStudioView
            lang={lang}
            onSaveToNotes={(title, content) => {
              handleSaveNote({
                id: workspaceItemId('note'),
                title,
                content,
                tags: ['AI-Image', 'Design'],
                updatedAt: new Date().toISOString(),
              });
            }}
          />
        )}

        {activeTab === 'languageTutor' && (
          <LanguageTutorView lang={lang} />
        )}

        {activeTab === 'contractBuilder' && (
          <ContractBuilderView lang={lang} />
        )}

        {activeTab === 'mindfulness' && (
          <MindfulnessView lang={lang} />
        )}

        {activeTab === 'cloudSync' && (
          <CloudSyncView
            lang={lang}
            onOpenGoogleDriveModal={() => (setDriveOpened(true),setIsGoogleDriveModalOpen(true))}
            onResetDefaults={handleResetDefaults}
          />
        )}

        {activeTab === 'flashcards' && (
          <FlashcardsView
            lang={lang}
            decks={flashcardDecks}
            onAddDeck={handleAddDeck}
            onUpdateDeck={handleUpdateDeck}
            onDeleteDeck={handleDeleteDeck}
          />
        )}

        {activeTab === 'mindmap' && (
          <MindMapView
            lang={lang}
            mindMaps={mindMaps}
            onAddMindMap={handleAddMindMap}
            onUpdateMindMap={handleUpdateMindMap}
            onDeleteMindMap={handleDeleteMindMap}
          />
        )}

        {activeTab === 'standup' && (
          <DailyStandupView
            lang={lang}
            tasks={tasks}
            events={events}
            habits={habits}
            standupHistory={standupHistory}
            onSaveStandup={handleSaveStandupRecord}
            onOpenMorningBriefing={()=>(setBriefingOpened(true),setIsMorningBriefingOpen(true))}
          />
        )}

        {activeTab === 'promptlab' && (
          <PromptLabView
            lang={lang}
            templates={promptTemplates}
            onAddTemplate={handleAddPromptTemplate}
            onDeleteTemplate={handleDeletePromptTemplate}
            onSaveResultAsNote={(title, content) => {
              handleSaveNote({
                id: `note-${Date.now()}`,
                title,
                content,
                tags: ['PromptLab', 'AI'],
                updatedAt: 'ھازىرلا',
              });
              setActiveTab('productivity');
            }}
          />
        )}

        {activeTab === 'financeAndHabits' && (
          <HabitsAndFinanceView
            lang={lang}
            habits={habits}
            transactions={transactions}
            budgetGoals={budgetGoals}
            onToggleHabitToday={handleToggleHabitToday}
            onAddHabit={handleAddHabit}
            onDeleteHabit={handleDeleteHabit}
            onAddTransaction={handleAddTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onSaveBudgetGoal={handleSaveBudgetGoal}
            onDeleteBudgetGoal={handleDeleteBudgetGoal}
          />
        )}

        {activeTab === 'productivity' && (
          <ProductivityView
            lang={lang}
            tasks={tasks}
            notes={notes}
            onAddTask={handleAddTask}
            onEditTask={handleEditTask}
            onRemoveSubtask={handleRemoveSubtask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onAddSubtasks={handleAddSubtasks}
            onToggleSubtask={handleToggleSubtask}
            onSaveNote={handleSaveNote}
            onDeleteNote={handleDeleteNote}
          />
        )}

        {activeTab === 'focus' && (
          <FocusToolsView
            lang={lang}
            onSaveToNotes={(newNote) => {
              handleSaveNote(newNote);
              setActiveTab('productivity');
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsSyncView
            lang={lang}
            onSelectLang={setLang}
            themeMode={themeMode}
            onSelectTheme={setThemeMode}
          />
        )}
        </Suspense>
        </ModuleErrorBoundary>
        </main>
      </div>

      {/* Global Command Palette & Quick Search Modal */}
      {isCommandPaletteOpen && <ModuleErrorBoundary uyghur={lang==='ug'}><Suspense fallback={<div className="discovery-backdrop" onClick={()=>setIsCommandPaletteOpen(false)}><div className="discovery-dialog" role="status"><p className="discovery-status">{lang==='ug'?'يۈكلىنىۋاتىدۇ…':'Loading…'}</p></div></div>}>
      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        lang={lang}
        setLang={setLang}
        themeMode={themeMode}
        setThemeMode={setThemeMode}
        activeTab={activeTab}
        modules={siteConfig?.modules}
        setActiveTab={setActiveTab}
        onOpenVoiceModal={() => (setVoiceOpened(true),setIsVoiceModalOpen(true))}
        tasks={tasks}
        notes={notes}
        events={events}
        docs={docs}
        blueprints={blueprints}
      />
      </Suspense></ModuleErrorBoundary>}

      {/* Realtime Voice Assistant Modal */}
      {voiceOpened && <ModuleErrorBoundary uyghur={lang==='ug'}><Suspense fallback={isVoiceModalOpen?<ModalLoading lang={lang} onClose={()=>setIsVoiceModalOpen(false)}/>:null}>
      <VoiceAssistantModal
        lang={lang}
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        onSendMessage={async (text) => {
          return await handleSendMessage(text, 'universal');
        }}
      />
      </Suspense></ModuleErrorBoundary>}

      {/* Daily Morning Briefing Modal */}
      {briefingOpened && <ModuleErrorBoundary uyghur={lang==='ug'}><Suspense fallback={isMorningBriefingOpen?<ModalLoading lang={lang} onClose={()=>setIsMorningBriefingOpen(false)}/>:null}>
      <MorningBriefingModal
        isOpen={isMorningBriefingOpen}
        onClose={() => setIsMorningBriefingOpen(false)}
        briefing={morningBriefing}
        onUpdateBriefing={setMorningBriefing}
        tasks={tasks}
        events={events}
        habits={habits}
        transactions={transactions}
        onStartFocus={() => setActiveTab('focus')}
        onAddTask={handleAddTask}
        language={lang}
        isRTL={lang === 'ug' || lang === 'ar'}
      />
      </Suspense></ModuleErrorBoundary>}

      {/* Google Drive Integration Modal */}
      {driveOpened && <ModuleErrorBoundary uyghur={lang==='ug'}><Suspense fallback={isGoogleDriveModalOpen?<ModalLoading lang={lang} onClose={()=>setIsGoogleDriveModalOpen(false)}/>:null}>
      <GoogleDriveModal
        isOpen={isGoogleDriveModalOpen}
        onClose={() => setIsGoogleDriveModalOpen(false)}
        onAttachDriveFile={(attachment) => {
          setIsGoogleDriveModalOpen(false);
          setActiveTab('assistant');
        }}
        lang={lang}
      />
      </Suspense></ModuleErrorBoundary>}

      {/* Footer */}
      {activeTab !== 'assistant' && <Footer
        tab={activeTab}
        lang={lang}
      />}
    </div>
  );
}
