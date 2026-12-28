export type AppLanguage = 'ug' | 'en' | 'tr' | 'ar';

export type NavTab =
  | 'dashboard'
  | 'resourceArchive'
  | 'tools'
  | 'codingStudio'
  | 'codeStudio'
  | 'imageStudio'
  | 'languageTutor'
  | 'contractBuilder'
  | 'mindfulness'
  | 'cloudSync'
  | 'blueprint'
  | 'assistant'
  | 'calendar'
  | 'knowledge'
  | 'projects'
  | 'flashcards'
  | 'mindmap'
  | 'standup'
  | 'promptlab'
  | 'voicememo'
  | 'voicememos'
  | 'analytics'
  | 'okr'
  | 'okrGoals'
  | 'webreader'
  | 'webReader'
  | 'exporter'
  | 'docExporter'
  | 'finance-habits'
  | 'financeAndHabits'
  | 'productivity'
  | 'focus'
  | 'settings';

export type ThemeMode = 'system' | 'light' | 'dark' | 'midnight' | 'oled' | 'sepia';

export interface ChatAttachment {
  id: string;
  name: string;
  type: 'image' | 'file' | 'video' | 'audio' | 'archive';
  mimeType: string;
  size: number;
  dataUrl?: string;
  base64Data?: string;
  textContent?: string;
  driveUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
  persona?: string;
  modelUsed?: string;
  audioGenerated?: boolean;
  attachments?: ChatAttachment[];
}

export interface GeminiModelInfo {
  id: string;
  name: string;
  badgeUg: string;
  badgeEn: string;
  badgeTr?: string;
  badgeAr?: string;
  descriptionUg: string;
  descriptionEn: string;
  descriptionTr?: string;
  descriptionAr?: string;
  category: 'default' | 'fast' | 'reasoning' | 'pro' | 'lite' | 'vision' | 'audio' | 'live' | 'video';
  chatAvailability: 'free' | 'paid' | 'specialized';
  speedLevel: number; // 1 to 5
  intelligenceLevel: number; // 1 to 5
  contextWindow: string;
  iconName: string;
  color: string;
  isRecommended?: boolean;
  isFreeTier?: boolean;
  freeTierLimitsUg?: string;
  freeTierLimitsEn?: string;
  freeTierRate?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  personaId?: string;
  pinned?: boolean;
  notesSyncDisabled?: boolean; // A deleted conversation notebook must not reappear.
}

export interface AssistantPersona {
  id: string;
  nameUg: string;
  nameEn: string;
  taglineUg: string;
  taglineEn: string;
  icon: string;
  descriptionUg: string;
  descriptionEn: string;
  color: string;
  bgLight: string;
  promptSuggestionsUg: string[];
  promptSuggestionsEn: string[];
}

export interface BlueprintPillar {
  id: string;
  num: string;
  titleUg: string;
  titleEn: string;
  icon: string;
  badgeUg: string;
  badgeEn: string;
  summaryUg: string;
  summaryEn: string;
  coreFeaturesUg: string[];
  coreFeaturesEn: string[];
  techChoices: {
    category: string;
    tech: string;
    purposeUg: string;
    purposeEn: string;
  }[];
  architecturePointsUg: string[];
  architecturePointsEn: string[];
}

export interface RoadmapTask {
  id: string;
  titleUg: string;
  titleEn: string;
  done: boolean;
}

export interface RoadmapPhase {
  id: string;
  phaseNumber: number;
  titleUg: string;
  titleEn: string;
  durationUg: string;
  durationEn: string;
  badgeUg: string;
  badgeEn: string;
  descriptionUg: string;
  descriptionEn: string;
  tasks: RoadmapTask[];
}

export interface TaskItem {
  id: string;
  title: string;
  category: 'dev' | 'design' | 'planning' | 'personal';
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
  completedAt?: string; // Actual completion timestamp; absent for legacy records.
  createdAt: string;
  dueDate?: string;
  recurring?: 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';
  repeatEnabled?: boolean; // Legacy repeat labels are not activated silently.
  repeatSeriesId?: string;
  repeatFromTaskId?: string;
  okrMilestoneSource?: string; // Prevent duplicate tasks transferred from a given OKR milestone.
  repeatAnchorDay?: number;
  estimatedMinutes?: number;
  subtasks?: { id: string; title: string; done: boolean }[];
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  tags: string[];
  updatedAt: string;
  pinned?: boolean;
  isChatSync?: boolean;
  chatSessionId?: string;
}

export interface QuickTool {
  id: string;
  nameUg: string;
  nameEn: string;
  icon: string;
  descUg: string;
  descEn: string;
  actionType: 'translate' | 'breakdown-task' | 'summarize' | 'code-helper';
  placeholderUg: string;
  placeholderEn: string;
}

// 1. Smart Calendar & Time-Blocking
export interface CalendarEvent {
  id: string;
  title: string;
  startTime: string; // e.g. "09:00"
  endTime: string;   // e.g. "10:30"
  date: string;      // "YYYY-MM-DD"
  category: 'work' | 'meeting' | 'study' | 'personal' | 'health' | 'code';
  color: string;
  description?: string;
  sourceTaskId?: string; // Local quick-schedule link; existing events remain unchanged.
  completed?: boolean;
}

// 2. Personal Knowledge Base & Document Intelligence
export interface KnowledgeDoc {
  id: string;
  title: string;
  fileType: 'text' | 'markdown' | 'pdf' | 'code' | 'json';
  content: string;
  summary?: string;
  keyInsights?: string[];
  tags: string[];
  uploadedAt: string;
  sizeKb: number;
  originalFileName?: string;
  analyzedChars?: number; // Scope of explicit AI analysis, when known.
  pinned?: boolean;
}

// 3. Project Architect & Code Boilerplate Hub
export interface ProjectBlueprint {
  id: string;
  title: string;
  category: 'web' | 'mobile' | 'ai-agent' | 'fullstack';
  description: string;
  techStack: string[];
  architectureDiagram?: string;
  status: 'planned' | 'in-progress' | 'completed';
  files: { path: string; content: string; language: string }[];
}

// 4. Habit Tracking with Streaks
export interface HabitItem {
  id: string;
  title: string;
  frequency: 'daily' | 'weekdays' | 'custom';
  streak: number;
  bestStreak: number;
  completedDates: string[]; // ['2026-08-26', ...]
  category: 'health' | 'learning' | 'coding' | 'mindset' | 'focus';
  icon: string;
  color: string;
}

// 5. Personal Finance & Budgeting
export interface FinanceTransaction {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  category: 'salary' | 'freelance' | 'software' | 'living' | 'food' | 'learning' | 'other';
  date: string; // 'YYYY-MM-DD'
  title: string;
  note?: string;
}

export interface BudgetGoal {
  id: string;
  category: string;
  monthlyLimit: number;
  spent: number;
}

// 6. AI Flashcards & Quiz Engine
export interface Flashcard {
  id: string;
  deckId: string;
  front: string;
  back: string;
  hint?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  lastReviewed?: string;
  repetitionCount: number;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  userSelectedIndex?: number;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  description: string;
  category: string;
  cards: Flashcard[];
  quizzes?: QuizQuestion[];
  createdAt: string;
}

// 7. AI Interactive Mind Map & Concept Tree
export interface MindMapNode {
  id: string;
  label: string;
  description?: string;
  color?: string;
  icon?: string;
  children?: MindMapNode[];
  expanded?: boolean;
}

export interface MindMapItem {
  id: string;
  title: string;
  topic: string;
  root: MindMapNode;
  createdAt: string;
}

// 8. AI Daily Standup & Evening Reflection
export interface DailyStandupRecord {
  id: string;
  date: string;
  mood: 'great' | 'good' | 'neutral' | 'tired' | 'stressed';
  energyLevel: number; // 1-5
  accomplished: string[];
  blockers?: string[];
  tomorrowGoals: string[];
  reportMarkdown: string;
  motivationalQuote?: string;
  userNotes?: string;
  createdAt: string;
}

// 9. AI Prompt Lab & Custom Templates
export interface PromptVariable {
  name: string;
  label: string;
  placeholder: string;
  defaultValue?: string;
  type?: 'text' | 'textarea';
}

export interface PromptTemplate {
  id: string;
  title: string;
  category: 'coding' | 'writing' | 'learning' | 'business' | 'translation' | 'custom';
  description: string;
  icon: string;
  systemPrompt?: string;
  userPromptTemplate: string;
  variables: PromptVariable[];
  isCustom?: boolean;
}

// 10. Global Command Palette Item
export interface CommandPaletteAction {
  id: string;
  title: string;
  category: 'navigation' | 'action' | 'search' | 'theme' | 'ai';
  icon: string;
  shortcut?: string;
  action: () => void;
  keywords?: string[];
}

// 11. AI Voice Memos & Audio Transcriptions
export interface VoiceMemo {
  id: string;
  title: string;
  transcript: string;
  audioDataUrl?: string;
  analysisStatus?: 'ai' | 'local' | 'failed';
  durationSec: number;
  createdAt: string;
  summary: string;
  actionItems: string[];
  tags: string[];
  category: 'idea' | 'meeting' | 'task' | 'learning' | 'personal';
}

// 12. Smart OKRs & Goal Tracker
export interface OKRMilestone {
  id: string;
  title: string;
  completed: boolean;
  dueDate?: string;
}

export interface OKRKeyResult {
  id: string;
  title: string;
  currentValue: number;
  /** Distinguishes explicit measurement from legacy milestone-only tracking. */
  measurementRecorded?: boolean;
  targetValue: number;
  unit: string;
  progressPercentage: number;
  milestones: OKRMilestone[];
}

export interface OKRGoal {
  id: string;
  title: string;
  objective: string;
  quarter: string;
  category: 'career' | 'health' | 'finance' | 'learning' | 'project';
  keyResults: OKRKeyResult[];
  status: 'on-track' | 'at-risk' | 'completed' | 'behind';
  dueDate: string;
  aiStrategicAdvice?: string;
  createdAt: string;
}

// 13. Web Article & URL Reader Mode
export interface WebArticleSummary {
  id: string;
  url?: string;
  originalTitle: string;
  authors?: string;
  readingTimeMin: number;
  tldr: string;
  keyTakeaways: string[];
  inDepthSummary: string;
  actionItems: string[];
  translations: {
    ug?: string;
    tr?: string;
    en?: string;
    ar?: string;
  };
  tags: string[];
  analyzedAt: string;
}

// 14. Morning Briefing & Daily Focus Launchpad
export interface MorningPriorityItem {
  id: string;
  title: string;
  urgency: 'high' | 'medium' | 'low';
  whyImportant: string;
  done: boolean;
}

export interface MorningBriefing {
  date: string;
  greeting: string;
  weatherOrVibe: string;
  dailyWisdomQuote: string;
  quoteAuthor?: string;
  top3Priorities: MorningPriorityItem[];
  calendarSummary: string;
  aiEnergyRecommendation: string;
  generatedAt: string;
}

// 15. Weekly & Monthly Productivity Analytics
export interface AnalyticsReport {
  id: string;
  period: 'week' | 'month';
  startDate: string;
  endDate: string;
  productivityScore: number; // 0-100
  tasksCompleted: number;
  tasksCompletionRate: number; // percentage
  focusMinutesTotal: number;
  habitConsistencyScore: number; // percentage
  topCategory: string;
  insightsMarkdown: string;
  strengths: string[];
  opportunities: string[];
  recommendations: string[];
  generatedAt: string;
}

// 16. Rich Multi-Format Exporter Config
export interface ExportDocConfig {
  title: string;
  format: 'pdf' | 'markdown' | 'text' | 'json' | 'html';
  sections: string[];
  theme: 'clean' | 'modern' | 'minimal';
}

// 17. AI Language Tutor & Learning Center
export interface LanguageWordItem {
  id: string;
  word: string;
  phonetic: string;
  translation: string;
  partOfSpeech: string;
  exampleSentence: string;
  exampleTranslation: string;
  mastered?: boolean;
}

export interface LanguageDialogueTurn {
  role: 'speakerA' | 'speakerB';
  speakerName: string;
  text: string;
  translation: string;
}

export interface LanguageLesson {
  id: string;
  topicTitle: string;
  targetLanguage: 'en' | 'tr' | 'ar';
  level: 'beginner' | 'intermediate' | 'advanced';
  dailyWords: LanguageWordItem[];
  dialogue: {
    title: string;
    scenario: string;
    turns: LanguageDialogueTurn[];
  };
  grammarTip: {
    title: string;
    rule: string;
    goodExample: string;
    badExample: string;
    explanation: string;
  };
  createdAt: string;
}

export interface GrammarCorrectionItem {
  errorSnippet: string;
  correction: string;
  reason: string;
  category: string;
}

export interface GrammarCheckResult {
  originalText: string;
  correctedText: string;
  hasErrors: boolean;
  score: number;
  explanations: GrammarCorrectionItem[];
  tips: string[];
}

// 18. Smart Contract & Official Document Builder
export type ContractType = 'petition' | 'job' | 'nda' | 'offer' | 'cv' | 'lease' | 'general';

export interface ContractDocument {
  id: string;
  type: ContractType;
  title: string;
  targetLanguage: 'ug' | 'tr' | 'en' | 'ar';
  documentMarkdown: string;
  summary: string;
  parties: {
    partyA: string;
    partyB: string;
  };
  effectiveDate?: string;
  legalTips: string[];
  createdAt: string;
  updatedAt: string;
}

// 19. Mindfulness & Stress Relief
export interface MoodJournalEntry {
  id: string;
  timestamp: string;
  dateStr: string;
  moodLevel: 1 | 2 | 3 | 4 | 5; // 1: severe stress, 5: peaceful/great
  moodTag: 'calm' | 'energized' | 'tired' | 'stressed' | 'focused' | 'grateful';
  gratitudeNotes: string[];
  reflectionText: string;
  aiEmpathyMessage?: string;
}

export interface BreathingPreset {
  id: string;
  name: string;
  desc: string;
  inhaleSec: number;
  holdSec: number;
  exhaleSec: number;
  holdPostSec?: number;
}

// 20. Cloud Sync & Snapshot
export interface CloudSyncSnapshot {
  id: string;
  timestamp: string;
  deviceLabel: string;
  version: string;
  dataSizeKb: number;
  itemCounts: {
    tasks: number;
    sessions: number;
    events: number;
    notes: number;
    docs: number;
    habits: number;
  };
  rawJsonString: string;
}

// 21. GitHub Integration Types
export interface GitHubUser {
  login: string;
  id: number;
  avatar_url: string;
  name?: string;
  html_url: string;
  public_repos: number;
  bio?: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  description?: string;
  default_branch: string;
  updated_at?: string;
}

export interface GitHubPushPayload {
  owner: string;
  repo: string;
  path: string;
  content: string;
  message: string;
  branch?: string;
  token?: string;
  sha?: string;
}

// 22. AI Image Generation & Studio Types
export interface GeneratedImageItem {
  id: string;
  prompt: string;
  revisedPrompt?: string;
  style: 'photorealistic' | 'digital-art' | 'anime' | 'logo' | 'ui-design' | 'watercolor' | 'cyberpunk' | 'sketch';
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3' | '3:2';
  dataUrl: string; // base64 or URL
  createdAt: string;
  favorite?: boolean;
}


