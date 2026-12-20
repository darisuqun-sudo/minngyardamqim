import type { AppLanguage, ChatMessage, ChatSession, ThemeMode } from './types';

export function workspaceLanguage(value: unknown): AppLanguage {
  switch (value) {
    case 'ug': case 'en': case 'tr': case 'ar': return value;
    default: return 'ug';
  }
}

export function workspaceTheme(value: unknown): ThemeMode {
  switch (value) {
    case 'light': case 'dark': case 'midnight': case 'oled': case 'sepia': return value;
    default: return 'light';
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

const hasId = (value: unknown): value is Record<string, unknown> => record(value) && typeof value.id === 'string' && !!value.id.trim();
const strings = (value: unknown): boolean => Array.isArray(value) && value.every(item => typeof item === 'string');
const objects = (value: unknown): boolean => Array.isArray(value) && value.every(record);
const optional = (value: unknown, test: (value: unknown) => boolean): boolean => value === undefined || test(value);

export function isChatMessage(value: unknown): value is ChatMessage {
  return hasId(value) && (value.role === 'user' || value.role === 'model')
    && typeof value.content === 'string' && typeof value.timestamp === 'string'
    && optional(value.attachments, list => Array.isArray(list) && list.every(a => hasId(a)
      && typeof a.name === 'string' && typeof a.mimeType === 'string' && typeof a.type === 'string'));
}

export function isChatSession(value: unknown): value is ChatSession {
  return hasId(value) && typeof value.title === 'string' && typeof value.createdAt === 'string'
    && typeof value.updatedAt === 'string' && Array.isArray(value.messages) && value.messages.every(isChatMessage);
}

export function recoverChatSessions(value: unknown): ChatSession[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap(session => {
    if (!record(session) || !Array.isArray(session.messages)) return [];
    const recovered = { ...session, messages: session.messages.filter(isChatMessage) };
    return isChatSession(recovered) ? [recovered] : [];
  });
}

const backupFields: Record<string, (item: Record<string, unknown>) => boolean> = {
  tasks: item => typeof item.title === 'string' && typeof item.completed === 'boolean' && optional(item.subtasks, objects),
  notes: item => typeof item.title === 'string' && typeof item.content === 'string' && strings(item.tags),
  events: item => typeof item.title === 'string' && typeof item.date === 'string',
  docs: item => typeof item.title === 'string' && typeof item.content === 'string' && strings(item.tags),
  blueprints: item => strings(item.techStack) && objects(item.files),
  habits: item => strings(item.completedDates),
  transactions: item => typeof item.amount === 'number' && Number.isFinite(item.amount) && typeof item.date === 'string',
  budgetGoals: item => typeof item.monthlyLimit === 'number' && Number.isFinite(item.monthlyLimit),
  roadmapPhases: item => objects(item.tasks),
  flashcardDecks: item => objects(item.cards) && optional(item.quizzes, objects),
  mindMaps: item => record(item.root),
  promptTemplates: item => objects(item.variables),
  standupHistory: item => strings(item.accomplished) && strings(item.tomorrowGoals),
  voiceMemos: item => strings(item.actionItems) && strings(item.tags),
  okrGoals: item => Array.isArray(item.keyResults) && item.keyResults.every(result => record(result) && objects(result.milestones)),
  webArticles: item => record(item.translations) && strings(item.keyTakeaways) && strings(item.actionItems) && strings(item.tags),
  chatSessions: isChatSession,
};

// Validate before making any state changes; a bad section cannot overwrite a good one.
export function isWorkspaceBackup(value: unknown): value is Record<string, unknown> {
  if (!record(value)) return false;
  const keys = Object.keys(backupFields).filter(key => Object.prototype.hasOwnProperty.call(value, key));
  return keys.length > 0 && keys.every(key => {
    const items = value[key];
    return Array.isArray(items) && items.every(item => hasId(item) && backupFields[key](item));
  });
}
