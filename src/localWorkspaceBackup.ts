import { isWorkspaceBackup } from './workspaceStorage';
import { GEMINI_MODELS, normalizeSavedChatModel } from './data/geminiModels';

const fields = {
  app_tasks:'tasks', app_notes:'notes', app_chat_sessions:'chatSessions', app_calendar_events:'events',
  app_knowledge_docs:'docs', app_project_blueprints:'blueprints', app_habits:'habits', app_transactions:'transactions',
  app_budget_goals:'budgetGoals', app_flashcard_decks:'flashcardDecks', app_mind_maps:'mindMaps',
  app_prompt_templates:'promptTemplates', app_standup_history:'standupHistory', app_voice_memos:'voiceMemos',
  app_okr_goals:'okrGoals', app_web_articles:'webArticles', app_roadmap_phases:'roadmapPhases',
} as const;
const preferences = ['app_lang','app_theme_mode','gemini_selected_model','app_active_session_id'] as const;
export const localBackupKeys = [...Object.keys(fields), 'app_mindfulness_journal', 'app_morning_briefing', ...preferences];
const allowed = new Set(localBackupKeys);
const legacy = new Map([['app_blueprints','app_project_blueprints'],['app_standup_records','app_standup_history']]);
const modelIds = new Set([...GEMINI_MODELS.map(m => m.id), 'gemini-flash-latest']);
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === 'string';
const strings = (v: unknown) => Array.isArray(v) && v.every(str);
const goodJournal = (v: unknown) => Array.isArray(v) && v.every(x => obj(x) && str(x.id) && str(x.timestamp) && str(x.dateStr) && [1,2,3,4,5].includes(x.moodLevel as number) && ['calm','energized','tired','stressed','focused','grateful'].includes(x.moodTag as string) && strings(x.gratitudeNotes) && str(x.reflectionText) && (x.aiEmpathyMessage === undefined || str(x.aiEmpathyMessage))) && new Set(v.map(x=>x.id)).size===v.length;
const goodBriefing = (v: unknown) => obj(v) && ['date','greeting','weatherOrVibe','dailyWisdomQuote','calendarSummary','aiEnergyRecommendation','generatedAt'].every(k=>str(v[k])) && Array.isArray(v.top3Priorities) && v.top3Priorities.every(x=>obj(x)&&str(x.id)&&str(x.title)&&typeof x.done==='boolean');
const valid = (key: string, v: unknown) => {
  if (Object.prototype.hasOwnProperty.call(fields,key)) return isWorkspaceBackup({[fields[key as keyof typeof fields]]:v});
  switch(key) {
    case 'app_lang': return ['ug','en','tr','ar'].includes(v as string);
    case 'app_theme_mode': return ['system','light','dark','midnight','oled','sepia'].includes(v as string);
    case 'gemini_selected_model': return str(v) && modelIds.has(v);
    case 'app_active_session_id': return str(v) && v.length <= 200;
    case 'app_mindfulness_journal': return goodJournal(v);
    case 'app_morning_briefing': return goodBriefing(v);
    default: return false;
  }
};

export type BackupEntries = ReadonlyArray<readonly [string, string]>;
export const maxLocalBackupBytes = 16 * 1024 * 1024;
// Match account-vault-v5.js per-record limit, before offering confirmation.
const maxRecordBytes = 8 * 1024 * 1024;
export function parseLocalBackup(raw: string): BackupEntries {
  if (new TextEncoder().encode(raw).byteLength > maxLocalBackupBytes) throw new Error('Backup too large');
  const parsed: unknown = JSON.parse(raw);
  if (!obj(parsed)) throw new Error('Invalid backup format');
  let data: Record<string,unknown>;
  if (parsed.version === '3.5.0') {
    // Previous Settings export format. Only explicitly mapped sections are accepted.
    const map = new Map(Object.entries(fields).map(([k,v])=>[v as string,k]));
    data=Object.create(null);
    for (const [k,v] of Object.entries(parsed)) {
      if (k === 'version'||k === 'exportedAt') continue;
      const key=map.get(k);
      if(!key) throw new Error('Invalid legacy backup section');
      data[key]=v;
    }
  } else {
    if(parsed.appId !== 'smart-assistant-build'||!['3.0','3.1'].includes(parsed.version as string)||!obj(parsed.data)) throw new Error('Invalid backup format');
    data=parsed.data;
  }
  const entries: Array<readonly [string,string]> = [];
  const seen = new Set<string>();
  for (const [original,v] of Object.entries(data)) {
    const key = parsed.version === '3.0' ? legacy.get(original) ?? original : original;
    if(!allowed.has(key)||seen.has(key)||!valid(key,v)) throw new Error('Invalid backup section');
    seen.add(key);
    const value = key === 'gemini_selected_model' ? normalizeSavedChatModel(v) : (preferences as readonly string[]).includes(key) ? v as string : JSON.stringify(v);
    if (new TextEncoder().encode(value).byteLength > maxRecordBytes) throw new Error('Backup section too large');
    entries.push([key,value]);
  }
  if(!entries.length) throw new Error('Empty backup');
  return entries;
}

export function collectLocalBackup(storage: Pick<Storage,'getItem'>) {
  const data: Record<string,unknown> = Object.create(null);
  for (const key of localBackupKeys) {
    const raw = storage.getItem(key);
    if (raw === null) continue;
    data[key] = key === 'gemini_selected_model' ? normalizeSavedChatModel(raw) : (preferences as readonly string[]).includes(key) ? raw : JSON.parse(raw);
  }
  const payload = {appId:'smart-assistant-build',exportedAt:new Date().toISOString(),version:'3.1',data};
  parseLocalBackup(JSON.stringify(payload)); // Refuse a backup that cannot be safely re-imported.
  return payload;
}

export function applyLocalBackup(storage: Pick<Storage,'getItem'|'setItem'|'removeItem'>, entries: BackupEntries) {
  // Do not write any key outside the validated allowlist, including credentials and session tokens.
  const previous = entries.map(([key]) => [key,storage.getItem(key)] as const);
  const written: string[] = [];
  try {
    for (const [key,value] of entries) {
      if (!allowed.has(key)) throw new Error('Invalid backup section');
      storage.setItem(key,value);
      written.push(key);
    }
  } catch (error) {
    for (const [key,value] of previous.slice(0,written.length).reverse()) {
      if (value === null) storage.removeItem(key); else storage.setItem(key,value);
    }
    throw error;
  }
}
