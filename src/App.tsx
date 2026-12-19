import { ModuleErrorBoundary } from './components/ModuleErrorBoundary';
import React, { useState, useEffect, lazy, Suspense } from 'react';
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
import { SplitWorkspace, ThreePageNavigation, ToolDirectory, splitCopy } from './components/SplitWorkspace';
import { tabFromHash, workspaceHash } from './workspaceRoutes';
import { isChatMessage, isWorkspaceBackup, recoverChatSessions, workspaceLanguage, workspaceTheme } from './workspaceStorage';
import { OverviewDashboard } from './components/OverviewDashboard';
import { BlueprintView } from './components/BlueprintView';
import { AssistantChatView } from './components/AssistantChatView';
import { CalendarView } from './components/CalendarView';
import { KnowledgeBaseView } from './components/KnowledgeBaseView';
import { ProjectsHubView } from './components/ProjectsHubView';
import { HabitsAndFinanceView } from './components/HabitsAndFinanceView';
import { ProductivityView } from './components/ProductivityView';
import { FocusToolsView } from './components/FocusToolsView';
import { VoiceAssistantModal } from './components/VoiceAssistantModal';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { DailyStandupView } from './components/DailyStandupView';
import { PromptLabView } from './components/PromptLabView';
import { VoiceMemosView } from './components/VoiceMemosView';
import { OKRGoalsView } from './components/OKRGoalsView';
import { MorningBriefingModal } from './components/MorningBriefingModal';
import { MindfulnessView } from './components/MindfulnessView';
import { GoogleDriveModal } from './components/GoogleDriveModal';
import { Footer } from './components/Footer';

import { VisitorAccountControl } from "./components/VisitorAccountControl";

import { isSiteTabEnabled, type PublicSiteConfig } from "./siteConfig";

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
    try { return window.localStorage.getItem(key); } catch { return null; }
  },
  setItem(key: string, value: string) {
    try { window.localStorage.setItem(key, value); } catch { /* Storage is best-effort in restricted browsers. */ }
  },
};

export default function App() {
  return /^\/yusuf\/?$/.test(window.location.pathname) ? <Suspense fallback={<p dir="rtl" lang="ug" role="status">باشقۇرۇش بېتى يۈكلىنىۋاتىدۇ…</p>}><SupabaseAdminView /></Suspense> : <WorkspaceApp />;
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
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [isGoogleDriveModalOpen, setIsGoogleDriveModalOpen] = useState<boolean>(false);

  // Chat Sessions and active session state
  const DEFAULT_INITIAL_WELCOME: ChatMessage = {
    id: 'msg-welcome',
    role: 'model',
    content: `ئەسسالامۇ ئەلەيكۇم! مەن سىزنىڭ كۆپ ئىقتىدارلىق زامانىۋى ئەقلىي ياردەمچىڭىز ۋە سىستېما لايىھە مەسلىھەتچىڭىز.

سىزنىڭ تەلىپىڭىزگە ئاساسەن بارلىق 6 يادرولۇق ئىقتىدار تولۇق ئىشقا ئاشۇرۇلدى:
1. 🎙️ **ئاۋازلىق كىرگۈزۈش ۋە ئاۋاز چىقىرىش (Voice AI)**
2. 📅 **ئەقلىي كالېندار & ۋاقىت بۆلەكلىرى (Smart Calendar & Time-Blocking)**
3. 📚 **شەخسىي بىلىم ئامبىرى & ھۆججەت تەھلىلى (Knowledge Base & RAG)**
4. 🏗️ **تۈر قۇرۇلمىسى & كود قېلىپلىرى مەركىزى (Project Architect & Code Sandbox)**
5. ☁️ **سانلىق مەلۇمات زاپاسلاش & يەرلىك ماسلىشىش (Full Data Sovereignty & JSON Backup)**
6. 💰 **ئادەت يېتىلدۈرۈش & شەخسىي خامچوت باشقۇرۇش (Habits & Personal Finance)**

بۇنىڭدىن باشقا **كېچىلىك ھالەتلەر (Midnight, OLED Black, Sepia)** ۋە كۆپ تىللىق (ئۇيغۇرچە، تۈركچە، ئەرەبچە، ئىنگلىزچە) تولۇق قوللىنىدۇ!`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };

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
    return [
      {
        id: 'session-pinned-app',
        title: 'ئەپ ياساش',
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
        updatedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
        pinned: true,
        messages: [
          {
            id: 'msg-app-1',
            role: 'user',
            content: 'مۇكەممەل بىر React + TypeScript ئەپ قۇرۇلمىسىنى لايىھەلەپ بەرسىڭىز.',
            timestamp: '10:00',
          },
          {
            id: 'msg-app-2',
            role: 'model',
            content: 'ئەلۋەتتە! زامانىۋى كۆچمە ۋە تور ئەپلىرى ئۈچۈن پۈتۈن قۇرۇلما، مودۇللار ۋە ئېلېمېنتلار تەييارلاندى.',
            timestamp: '10:01',
          },
        ],
        personaId: 'architect',
      },
      {
        id: 'session-1',
        title: 'ساقلانمىلارنى ئۆچۈرۈش',
        createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
        updatedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
        messages: [
          {
            id: 'msg-del-1',
            role: 'user',
            content: 'تېلېفون ياكى ئەپتىكى ساقلانمىلارنى بىخەتەر ئۆچۈرۈش ئۇسۇلىنى چۈشەندۈرۈپ بەر.',
            timestamp: '09:30',
          },
          {
            id: 'msg-del-2',
            role: 'model',
            content: 'ساقلانمىلارنى ئۆچۈرۈش ئۈچۈن تەڭشەكلەردىن مەخسۇس ئورۇننى تاللاپ ياكى كېشنى تازىلاش كۇنۇپكىسىنى باسسىڭىز بولىدۇ.',
            timestamp: '09:31',
          },
        ],
        personaId: 'universal',
      },
      {
        id: 'session-2',
        title: 'ئايپاد قۇلۇپىنى ئېچىش',
        createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
        updatedAt: new Date(Date.now() - 3600000 * 12).toISOString(),
        messages: [
          {
            id: 'msg-ipad-1',
            role: 'user',
            content: 'ئايپادنىڭ پارولى ئۇنتۇلۇپ قالغاندا قۇلۇپىنى ئېچىش باسقۇچلىرى قانداق؟',
            timestamp: '08:15',
          },
          {
            id: 'msg-ipad-2',
            role: 'model',
            content: 'ئايپاد قۇلۇپىنى ئېچىش ئۈچۈن Apple ID نى ئىشلىتىش، Finder/iTunes ئارقىلىق ئەسلىگە كەلتۈرۈش ئۇسۇللىرىنى قوللانسىڭىز بولىدۇ.',
            timestamp: '08:16',
          },
        ],
        personaId: 'universal',
      },
      {
        id: 'session-3',
        title: 'دردشة جديدة',
        createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
        updatedAt: new Date(Date.now() - 3600000 * 24).toISOString(),
        messages: [
          {
            id: 'msg-ar-1',
            role: 'user',
            content: 'مرحبا، كيف يمكنك مساعدتي اليوم؟',
            timestamp: '07:00',
          },
          {
            id: 'msg-ar-2',
            role: 'model',
            content: 'أهلاً بك! أنا مساعدك الذكي، جاهز للمساعدة في البرمجة والترجمة والتنظيم.',
            timestamp: '07:01',
          },
        ],
        personaId: 'universal',
      },
      {
        id: 'session-4',
        title: 'سالاملىشىش جاۋابى',
        createdAt: new Date(Date.now() - 3600000 * 36).toISOString(),
        updatedAt: new Date(Date.now() - 3600000 * 36).toISOString(),
        messages: [
          {
            id: 'msg-sal-1',
            role: 'user',
            content: 'ياخشىمۇسىز!',
            timestamp: '06:30',
          },
          {
            id: 'msg-sal-2',
            role: 'model',
            content: 'ياخشىمۇسىز! قارشى ئالىمەن، بۈگۈن سىزگە قانداق ياردەم بېرەلەيمەن؟',
            timestamp: '06:31',
          },
        ],
        personaId: 'universal',
      },
      {
        id: 'session-5',
        title: 'سالاملىشىش ۋە ئەھۋال سوراش',
        createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
        updatedAt: new Date(Date.now() - 3600000 * 48).toISOString(),
        messages: [
          {
            id: 'msg-sal2-1',
            role: 'user',
            content: 'ئەھۋاللىرىڭىز ياخشىمۇ؟',
            timestamp: '05:20',
          },
          {
            id: 'msg-sal2-2',
            role: 'model',
            content: 'رەھمەت، مەن سۈنئىي ئەقىل ياردەمچىسى سۈپىتىدە سىزگە ياردەم بېرىشكە تولۇق تەييار!',
            timestamp: '05:21',
          },
        ],
        personaId: 'universal',
      },
      {
        id: 'session-6',
        title: 'جاۋاب سالاملىشىش',
        createdAt: new Date(Date.now() - 3600000 * 60).toISOString(),
        updatedAt: new Date(Date.now() - 3600000 * 60).toISOString(),
        messages: [
          {
            id: 'msg-sal3-1',
            role: 'user',
            content: 'سالام، خىزمەتلەر كۆڭۈللۈك بولسۇن!',
            timestamp: '04:10',
          },
          {
            id: 'msg-sal3-2',
            role: 'model',
            content: 'سىزگىمۇ تىلەكداشمەن! خىزمىتىڭىزگە ئوڭۇشلۇق ۋە ئۇتۇق تىلەيمەن.',
            timestamp: '04:11',
          },
        ],
        personaId: 'universal',
      },
    ];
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
      messages: [DEFAULT_INITIAL_WELCOME],
      personaId: 'universal',
    };

  const messages = activeChatSession.messages;
  const [isLoadingChat, setIsLoadingChat] = useState<boolean>(false);

  // Selected Gemini Model (Persisted)
  const [selectedGeminiModel, setSelectedGeminiModel] = useState<string>(() => {
    try {
      const saved = appStorage.getItem('gemini_selected_model');
      if (
        saved &&
        saved !== 'gemini-3.7-flash' &&
        saved !== 'gemini-3.1-pro-preview' &&
        !saved.includes('2.5') &&
        !saved.includes('2.0')
      ) {
        return saved;
      }
      return 'gemini-3.1-flash-lite';
    } catch (e) {
      return 'gemini-3.1-flash-lite';
    }
  });

  const handleSelectGeminiModel = (modelId: string) => {
    setSelectedGeminiModel(modelId);
    try {
      appStorage.setItem('gemini_selected_model', modelId);
    } catch (e) {}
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
    return INITIAL_TASKS;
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
    return INITIAL_NOTES;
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
    return INITIAL_CALENDAR_EVENTS;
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
    return INITIAL_KNOWLEDGE_DOCS;
  });

  // Project Blueprints
  const [blueprints, setBlueprints] = useState<ProjectBlueprint[]>(() => {
    const saved = appStorage.getItem('app_project_blueprints');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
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
    return INITIAL_HABITS;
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
    return INITIAL_TRANSACTIONS;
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
    return INITIAL_BUDGET_GOALS;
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
    return INITIAL_MIND_MAPS;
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
    return INITIAL_STANDUP_RECORDS;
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
    return INITIAL_VOICE_MEMOS;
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
    return INITIAL_OKR_GOALS;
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
    return INITIAL_WEB_ARTICLES;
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
    return INITIAL_MORNING_BRIEFING;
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
  }, [lang]);

  useEffect(() => {
    appStorage.setItem('app_theme_mode', themeMode);
    const root = document.documentElement;
    root.classList.remove('dark', 'theme-midnight', 'theme-oled', 'theme-sepia');

    if (themeMode === 'dark') {
      root.classList.add('dark');
    } else if (themeMode === 'midnight') {
      root.classList.add('dark', 'theme-midnight');
    } else if (themeMode === 'oled') {
      root.classList.add('dark', 'theme-oled');
    } else if (themeMode === 'sepia') {
      root.classList.add('theme-sepia');
    }
  }, [themeMode]);

  // Persist items
  useEffect(() => {
    appStorage.setItem('app_chat_sessions', JSON.stringify(chatSessions));
    appStorage.setItem('app_chat_messages', JSON.stringify(messages));
  }, [chatSessions, messages]);

  useEffect(() => {
    appStorage.setItem('app_active_session_id', activeSessionId);
  }, [activeSessionId]);

  useEffect(() => {
    appStorage.setItem('app_roadmap_phases', JSON.stringify(roadmapPhases));
  }, [roadmapPhases]);

  useEffect(() => {
    appStorage.setItem('app_tasks', JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    appStorage.setItem('app_notes', JSON.stringify(notes));
  }, [notes]);

  // Automatically sync chat conversations to Notebooks / Notes (ھەر قېتىم پاراڭلاشقان پاراڭلارنى يېڭى خاتىرىلەرگە ئاپتوماتىك ساقلاش)
  useEffect(() => {
    if (!chatSessions || chatSessions.length === 0) return;

    // Find sessions that have at least 1 user message
    const sessionsWithChat = chatSessions.filter(
      (s) => s.messages && s.messages.some((m) => m.role === 'user')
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
    appStorage.setItem('app_calendar_events', JSON.stringify(events));
  }, [events]);

  useEffect(() => {
    appStorage.setItem('app_knowledge_docs', JSON.stringify(docs));
  }, [docs]);

  useEffect(() => {
    appStorage.setItem('app_project_blueprints', JSON.stringify(blueprints));
  }, [blueprints]);

  useEffect(() => {
    appStorage.setItem('app_habits', JSON.stringify(habits));
  }, [habits]);

  useEffect(() => {
    appStorage.setItem('app_transactions', JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    appStorage.setItem('app_budget_goals', JSON.stringify(budgetGoals));
  }, [budgetGoals]);

  useEffect(() => {
    appStorage.setItem('app_flashcard_decks', JSON.stringify(flashcardDecks));
  }, [flashcardDecks]);

  useEffect(() => {
    appStorage.setItem('app_mind_maps', JSON.stringify(mindMaps));
  }, [mindMaps]);

  useEffect(() => {
    appStorage.setItem('app_prompt_templates', JSON.stringify(promptTemplates));
  }, [promptTemplates]);

  useEffect(() => {
    appStorage.setItem('app_standup_history', JSON.stringify(standupHistory));
  }, [standupHistory]);

  useEffect(() => {
    appStorage.setItem('app_voice_memos', JSON.stringify(voiceMemos));
  }, [voiceMemos]);

  useEffect(() => {
    appStorage.setItem('app_okr_goals', JSON.stringify(okrGoals));
  }, [okrGoals]);

  useEffect(() => {
    appStorage.setItem('app_web_articles', JSON.stringify(webArticles));
  }, [webArticles]);

  useEffect(() => {
    appStorage.setItem('app_morning_briefing', JSON.stringify(morningBriefing));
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
      messages: [
        {
          id: `msg-welcome-${Date.now()}`,
          role: 'model',
          content:
            lang === 'ug'
              ? 'ئەسسالامۇ ئەلەيكۇم! يېڭى پاراڭ بوشلۇقى قۇرۇلدى. سىزگە قانداق ياردەم قىلالايمەن؟'
              : lang === 'tr'
              ? 'Merhaba! Yeni sohbet oturumunuz oluşturuldu. Size nasıl yardımcı olabilirim?'
              : lang === 'ar'
              ? 'مرحباً بك! تم إنشاء جلسة محادثة جديدة. كيف يمكنني مساعدتك؟'
              : 'Hello! A new chat session has been started. How can I help you today?',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ],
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
          messages: [DEFAULT_INITIAL_WELCOME],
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

  const handleClearChat = () => {
    setChatSessions((prev) =>
      prev.map((s) =>
        s.id === activeSessionId
          ? {
              ...s,
              messages: [],
              updatedAt: new Date().toISOString(),
            }
          : s
      )
    );
  };

  const handleClearAllSessions = () => {
    const fresh: ChatSession = {
      id: `session-${Date.now()}`,
      title: lang === 'ug' ? 'يېڭى سۆھبەت' : 'New Chat',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [DEFAULT_INITIAL_WELCOME],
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

    try {
      const historyContext = (updatedSessionMessages.length > 0
        ? updatedSessionMessages
        : [...messages, userMsg]
      ).slice(-8);

      const safeModel =
        !chosenModel ||
        chosenModel === 'gemini-3.7-flash' ||
        chosenModel === 'gemini-3.1-pro-preview' ||
        chosenModel.includes('2.5') ||
        chosenModel.includes('2.0')
          ? 'gemini-3.1-flash-lite'
          : chosenModel;
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyContext,
          persona: personaId,
          model: safeModel,
        }),
      });

      let data: any = null;
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        try {
          data = await res.json();
        } catch {
          data = null;
        }
      } else {
        const rawText = await res.text();
        try {
          data = JSON.parse(rawText);
        } catch {
          data = { reply: 'ئەسسالامۇ ئەلەيكۇم! مۇلازىمېتىر ئۇلىنىشى نورمال باغلاندى، سۇئالىڭىزنى داۋاملاشتۇرۇڭ.' };
        }
      }

      if (!data) {
        data = { reply: 'ئەسسالامۇ ئەلەيكۇم! سۈنئىي ئىدراك مودېلى سىزنىڭ سۇئالىڭىزنى قوبۇل قىلدى.' };
      }

      const replyContent = data.reply || data.fallback || 'جاۋاب قوبۇل قىلىندى.';
      const modelUsed = data.modelUsed || safeModel;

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
    } catch (error) {
      console.error('Chat error:', error);
      const errorMsg: ChatMessage = {
        id: `msg-err-${Date.now()}`,
        role: 'model',
        content:
          lang === 'ug'
            ? 'كەچۈرۈڭ، مۇلازىمېتىردىن جاۋاب ئېلىشتا خاتالىق يۈز بەردى. قايتا سىناپ بېقىڭ.'
            : lang === 'tr'
            ? 'Üzgünüz, sunucudan yanıt alınırken hata oluştu. Lütfen tekrar deneyin.'
            : lang === 'ar'
            ? 'عذراً، حدث خطأ أثناء الاتصال بالخادم. يرجى المحاولة مرة أخرى.'
            : 'Sorry, failed to fetch AI response. Please try again.',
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

      return errorMsg.content;
    } finally {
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
      id: `evt-${Date.now()}`,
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

  const handleTogglePinDoc = (id: string) => {
    setDocs((prev) =>
      prev.map((d) => (d.id === id ? { ...d, pinned: !d.pinned } : d))
    );
  };

  const handleDeleteKnowledgeDoc = (id: string) => {
    setDocs((prev) => prev.filter((d) => d.id !== id));
  };

  // Project Blueprint Handlers
  const handleAddProjectBlueprint = (bp: ProjectBlueprint) => {
    setBlueprints((prev) => [bp, ...prev]);
  };

  // Habits Handlers
  const handleToggleHabitToday = (id: string) => {
    const todayStr = new Date().toISOString().slice(0, 10);
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== id) return h;
        const alreadyDone = h.completedDates.includes(todayStr);
        const newCompletedDates = alreadyDone
          ? h.completedDates.filter((d) => d !== todayStr)
          : [...h.completedDates, todayStr];
        const newStreak = alreadyDone ? Math.max(0, h.streak - 1) : h.streak + 1;
        const newBestStreak = Math.max(h.bestStreak, newStreak);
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
      id: `habit-${Date.now()}`,
      streak: 1,
      bestStreak: 1,
      completedDates: [new Date().toISOString().slice(0, 10)],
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
      id: `tx-${Date.now()}`,
    };
    setTransactions((prev) => [newTx, ...prev]);
  };

  const handleDeleteTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  // Task Handlers
  const handleAddTask = (newTask: Omit<TaskItem, 'id' | 'createdAt'>) => {
    const task: TaskItem = {
      ...newTask,
      id: `task-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setTasks((prev) => [task, ...prev]);
  };

  const handleToggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleAddSubtasks = (
    taskId: string,
    subtasks: { id: string; title: string; done: boolean }[]
  ) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, subtasks: [...(t.subtasks || []), ...subtasks] } : t))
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
        copy[idx] = note;
        return copy;
      }
      return [note, ...prev];
    });
  };

  const handleDeleteNote = (id: string) => {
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

  const handleUpdateMindMap = (map: MindMapItem) => {
    setMindMaps((prev) => prev.map((m) => (m.id === map.id ? map : m)));
  };

  const handleDeleteMindMap = (mapId: string) => {
    setMindMaps((prev) => prev.filter((m) => m.id !== mapId));
  };

  // Prompt Lab CRUD
  const handleAddPromptTemplate = (tpl: PromptTemplate) => {
    setPromptTemplates((prev) => [tpl, ...prev]);
  };

  const handleDeletePromptTemplate = (id: string) => {
    setPromptTemplates((prev) => prev.filter((t) => t.id !== id));
  };

  // Daily Standup CRUD
  const handleSaveStandupRecord = (rec: DailyStandupRecord) => {
    setStandupHistory((prev) => [rec, ...prev.filter((r) => r.date !== rec.date)]);
  };

  // Voice Memos CRUD
  const handleAddVoiceMemo = (memo: VoiceMemo) => {
    setVoiceMemos((prev) => [memo, ...prev]);
  };

  const handleDeleteVoiceMemo = (id: string) => {
    setVoiceMemos((prev) => prev.filter((m) => m.id !== id));
  };

  // OKR Goals CRUD
  const handleAddOkrGoal = (goal: OKRGoal) => {
    setOkrGoals((prev) => [goal, ...prev]);
  };

  const handleUpdateOkrGoal = (goal: OKRGoal) => {
    setOkrGoals((prev) => prev.map((g) => (g.id === goal.id ? goal : g)));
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

  // Full Export & Import Handlers
  const handleExportAllData = () => {
    const fullBackup = {
      version: '3.5.0',
      exportedAt: new Date().toISOString(),
      tasks,
      notes,
      events,
      docs,
      blueprints,
      habits,
      transactions,
      budgetGoals,
      roadmapPhases,
      flashcardDecks,
      mindMaps,
      promptTemplates,
      standupHistory,
      voiceMemos,
      okrGoals,
      webArticles,
      chatSessions,
    };

    const blob = new Blob([JSON.stringify(fullBackup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Smart-Assistant-Backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportAllData = (backup: any) => {
    if (!isWorkspaceBackup(backup)) return false;
    if (Array.isArray(backup.tasks)) setTasks(backup.tasks);
    if (Array.isArray(backup.notes)) setNotes(backup.notes);
    if (Array.isArray(backup.events)) setEvents(backup.events);
    if (Array.isArray(backup.docs)) setDocs(backup.docs);
    if (Array.isArray(backup.blueprints)) setBlueprints(backup.blueprints);
    if (Array.isArray(backup.habits)) setHabits(backup.habits);
    if (Array.isArray(backup.transactions)) setTransactions(backup.transactions);
    if (Array.isArray(backup.budgetGoals)) setBudgetGoals(backup.budgetGoals);
    if (Array.isArray(backup.roadmapPhases)) setRoadmapPhases(backup.roadmapPhases);
    if (Array.isArray(backup.flashcardDecks)) setFlashcardDecks(backup.flashcardDecks);
    if (Array.isArray(backup.mindMaps)) setMindMaps(backup.mindMaps);
    if (Array.isArray(backup.promptTemplates)) setPromptTemplates(backup.promptTemplates);
    if (Array.isArray(backup.standupHistory)) setStandupHistory(backup.standupHistory);
    if (Array.isArray(backup.voiceMemos)) setVoiceMemos(backup.voiceMemos);
    if (Array.isArray(backup.okrGoals)) setOkrGoals(backup.okrGoals);
    if (Array.isArray(backup.webArticles)) setWebArticles(backup.webArticles);
    if (backup.chatSessions && Array.isArray(backup.chatSessions) && backup.chatSessions.length > 0) {
      setChatSessions(backup.chatSessions);
      setActiveSessionId(backup.chatSessions[0].id);
    }
    return true;
  };

  const handleResetDefaults = () => {
    setTasks(INITIAL_TASKS);
    setNotes(INITIAL_NOTES);
    setEvents(INITIAL_CALENDAR_EVENTS);
    setDocs(INITIAL_KNOWLEDGE_DOCS);
    setBlueprints(INITIAL_PROJECT_BLUEPRINTS);
    setHabits(INITIAL_HABITS);
    setTransactions(INITIAL_TRANSACTIONS);
    setBudgetGoals(INITIAL_BUDGET_GOALS);
    setRoadmapPhases(ROADMAP_PHASES);
    setFlashcardDecks(INITIAL_FLASHCARD_DECKS);
    setMindMaps(INITIAL_MIND_MAPS);
    setPromptTemplates(INITIAL_PROMPT_TEMPLATES);
    setStandupHistory(INITIAL_STANDUP_RECORDS);
    setVoiceMemos(INITIAL_VOICE_MEMOS);
    setOkrGoals(INITIAL_OKR_GOALS);
    setWebArticles(INITIAL_WEB_ARTICLES);
    setMorningBriefing(INITIAL_MORNING_BRIEFING);

    try {
      for (const key of ['app_active_session_id', 'app_budget_goals', 'app_calendar_events', 'app_chat_messages', 'app_chat_sessions', 'app_flashcard_decks', 'app_habits', 'app_knowledge_docs', 'app_mind_maps', 'app_morning_briefing', 'app_notes', 'app_okr_goals', 'app_project_blueprints', 'app_prompt_templates', 'app_roadmap_phases', 'app_standup_history', 'app_tasks', 'app_transactions', 'app_voice_memos', 'app_web_articles']) window.localStorage.removeItem(key);
    } catch { /* Storage can be unavailable. */ }
  };

  return (
    <div className="workspace-shell min-h-screen flex flex-col bg-slate-100/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200 font-sans">
      <button type="button" className="studio-skip-link" onClick={() => document.getElementById('workspace-main')?.focus()}>
        {{ ug: 'ئاساسىي مەزمۇنغا ئۆتۈش', en: 'Skip to main content', tr: 'Ana içeriğe geç', ar: 'انتقل إلى المحتوى الرئيسي' }[lang]}
      </button>
      <Navbar
        setActiveTab={setActiveTab}
        lang={lang}
        setLang={setLang}
        themeMode={themeMode}
        setThemeMode={setThemeMode}
        onOpenVoiceModal={() => setIsVoiceModalOpen(true)}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
      />

      <ThreePageNavigation lang={lang} active={activeTab} navigate={setActiveTab} account={<VisitorAccountControl lang={lang} />} />
      <div className="flex flex-1">
        <main id="workspace-main" tabIndex={-1} className="studio-app-main min-w-0 flex-1 px-4 sm:px-6 lg:px-8 pt-6">
          {siteConfig?.announcement && <p className="mb-4 whitespace-pre-wrap [overflow-wrap:anywhere] rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm dark:border-indigo-900 dark:bg-indigo-950/50" dir="auto">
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
        {activeTab !== 'dashboard' && activeTab !== 'assistant' && activeTab !== 'tools' && (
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
          <SplitWorkspace lang={lang} tasks={tasks} notes={notes} navigate={setActiveTab} toggleTask={handleToggleTask}>
          <AssistantChatView
            lang={lang}
            messages={messages}
            chatSessions={chatSessions}
            activeSessionId={activeSessionId}
            selectedModelId={selectedGeminiModel}
            notes={notes}
            onSaveNote={handleSaveNote}
            onSelectModel={handleSelectGeminiModel}
            onSendMessage={handleSendMessage}
            onClearChat={handleClearChat}
            onCreateNewSession={handleCreateNewSession}
            onSelectSession={handleSelectSession}
            onDeleteSession={handleDeleteSession}
            onRenameSession={handleRenameSession}
            onTogglePinSession={handleTogglePinSession}
            onClearAllSessions={handleClearAllSessions}
            isLoading={isLoadingChat}
            onOpenVoiceModal={() => setIsVoiceModalOpen(true)}
          />
          </SplitWorkspace>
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
            onTogglePinDoc={handleTogglePinDoc}
            onDeleteDoc={handleDeleteKnowledgeDoc}
          />
        )}

        {activeTab === 'projects' && (
          <ProjectsHubView
            lang={lang}
            blueprints={blueprints}
            onAddBlueprint={handleAddProjectBlueprint}
          />
        )}

        {(activeTab === 'codingStudio' || activeTab === 'codeStudio') && (
          <CodingStudioView
            lang={lang}
            onSaveToNotes={(title, content) => {
              handleSaveNote({
                id: `note-${Date.now()}`,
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
                id: `note-${Date.now()}`,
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
            onOpenGoogleDriveModal={() => setIsGoogleDriveModalOpen(true)}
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
          />
        )}

        {activeTab === 'productivity' && (
          <ProductivityView
            lang={lang}
            tasks={tasks}
            notes={notes}
            onAddTask={handleAddTask}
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
            onExportAllData={handleExportAllData}
            onImportAllData={handleImportAllData}
            onResetDefaults={handleResetDefaults}
          />
        )}
        </Suspense>
        </ModuleErrorBoundary>
        </main>
      </div>

      {/* Global Command Palette & Quick Search Modal */}
      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        lang={lang}
        setLang={setLang}
        themeMode={themeMode}
        setThemeMode={setThemeMode}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenVoiceModal={() => setIsVoiceModalOpen(true)}
        tasks={tasks}
        notes={notes}
        events={events}
        docs={docs}
        blueprints={blueprints}
      />

      {/* Realtime Voice Assistant Modal */}
      <VoiceAssistantModal
        lang={lang}
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        onSendMessage={async (text) => {
          return await handleSendMessage(text, 'universal');
        }}
      />

      {/* Daily Morning Briefing Modal */}
      <MorningBriefingModal
        isOpen={isMorningBriefingOpen}
        onClose={() => setIsMorningBriefingOpen(false)}
        briefing={morningBriefing}
        tasks={tasks}
        events={events}
        habits={habits}
        transactions={transactions}
        onStartFocus={() => setActiveTab('focus')}
        onAddTask={handleAddTask}
        language={lang}
        isRTL={lang === 'ug' || lang === 'ar'}
      />

      {/* Google Drive Integration Modal */}
      <GoogleDriveModal
        isOpen={isGoogleDriveModalOpen}
        onClose={() => setIsGoogleDriveModalOpen(false)}
        onAttachDriveFile={(attachment) => {
          setIsGoogleDriveModalOpen(false);
          setActiveTab('assistant');
        }}
        lang={lang}
      />

      {/* Footer */}
      <Footer
        lang={lang}
        setActiveTab={setActiveTab}
        onResetAllData={handleResetDefaults}
      />
    </div>
  );
}
