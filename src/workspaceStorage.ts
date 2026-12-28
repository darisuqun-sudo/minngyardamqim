import type { AppLanguage, ChatMessage, ChatSession, ThemeMode } from './types';

export function workspaceLanguage(value: unknown): AppLanguage {
  switch (value) {
    case 'ug': case 'en': case 'tr': case 'ar': return value;
    default: return 'ug';
  }
}

export function workspaceTheme(value: unknown): ThemeMode {
  switch (value) {
    case 'system': case 'light': case 'dark': case 'midnight': case 'oled': case 'sepia': return value;
    case null: case undefined: return 'system';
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

// These checks apply to explicit backup import/export only, not to legacy
// startup recovery: malformed backups must never replace working records.
// Preserve optional/legacy fields where consumers can safely fall back.
const string = (v:unknown):v is string=>typeof v==='string';
const bool = (v:unknown):v is boolean=>typeof v==='boolean';
const finite = (v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const hasStrings = (item:Record<string,unknown>,keys:string[])=>keys.every(k=>string(item[k]));
const optionalStrings = (item:Record<string,unknown>,keys:string[])=>keys.every(k=>optional(item[k],string));
const optionalBooleans = (item:Record<string,unknown>,keys:string[])=>keys.every(k=>optional(item[k],bool));
const optionalNumbers = (item:Record<string,unknown>,keys:string[])=>keys.every(k=>optional(item[k],finite));
const idRows = (v:unknown,test:(row:Record<string,unknown>)=>boolean) => Array.isArray(v) && v.every(row=>hasId(row)&&test(row)) && new Set(v.map(row=>row.id)).size===v.length;
function safeMindMap(root:unknown) {
  const seen = new Set<string>();
  const pending:Array<{node:unknown;depth:number}>=[{node:root,depth:0}];
  // Iterative validation avoids overflowing a deep untrusted JSON tree
  // before the recursive view can render it.
  while(pending.length){
    const {node,depth}=pending.pop()!;
    if(depth>128||!hasId(node)||!string(node.label)||seen.has(node.id as string)
      ||!optionalStrings(node,['description','color','icon'])||!optionalBooleans(node,['expanded'])
      ||!optional(node.children,Array.isArray))return false;
    seen.add(node.id as string);
    if(Array.isArray(node.children))for(const child of node.children)pending.push({node:child,depth:depth+1});
  }
  return true;
}
function isHttpLink(value:unknown){
  if(!string(value))return false;
  try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password;}catch{return false;}
}
function mediaDataUrl(value:unknown,media:string){
  return string(value)&&new RegExp('^data:'+media+'/[a-z0-9.+-]+(?:;[a-z0-9=._+-]+)*;base64,','i').test(value);
}
function backupChatSession(item:Record<string,unknown>){
  if(!isChatSession(item))return false;
  return optionalStrings(item,['personaId'])&&optionalBooleans(item,['pinned','notesSyncDisabled'])
    && item.messages.every(message=> {
      const m=message as unknown as Record<string,unknown>;
      return optionalStrings(m,['persona','modelUsed'])&&optionalBooleans(m,['audioGenerated'])
        && (!message.attachments || message.attachments.every(a=>{
          const attachment=a as unknown as Record<string,unknown>;
          if(!['image','video','audio','file','archive'].includes(a.type)||!optionalNumbers(attachment,['size'])
            ||!optionalStrings(attachment,['dataUrl','base64Data','textContent'])||!optional(a.driveUrl,isHttpLink))return false;
          // Media displayed immediately after a restore must never request
          // attacker-controlled network URLs. Files from FileReader use data:.
          return !a.dataUrl || !['image','video','audio'].includes(a.type) || mediaDataUrl(a.dataUrl,a.type);
        }));
    });
}
const backupFields: Record<string, (item: Record<string, unknown>) => boolean> = {
  // The oldest task exports omitted category, priority and timestamps.
  tasks: item => string(item.title) && bool(item.completed) &&
    optionalStrings(item,['category','priority','createdAt','completedAt','dueDate','recurring','repeatSeriesId','repeatFromTaskId']) &&
    optionalBooleans(item,['repeatEnabled']) && optionalNumbers(item,['repeatAnchorDay','estimatedMinutes']) &&
    optional(item.subtasks,list=>idRows(list,row=>string(row.title)&&bool(row.done))),
  notes: item => hasStrings(item,['title','content']) && strings(item.tags) && optionalStrings(item,['updatedAt','chatSessionId']) && optionalBooleans(item,['pinned','isChatSync']),
  events: item => hasStrings(item,['title','date','startTime','endTime','category','color']) && optionalStrings(item,['description','sourceTaskId']) && optionalBooleans(item,['completed']),
  docs: item => hasStrings(item,['title','content','fileType']) && strings(item.tags) &&
    optionalStrings(item,['summary','uploadedAt','originalFileName']) && optional(item.keyInsights,strings) &&
    optionalNumbers(item,['sizeKb','analyzedChars']) && optionalBooleans(item,['pinned']),
  blueprints: item => hasStrings(item,['title','description','category','status']) && strings(item.techStack) &&
    optionalStrings(item,['architectureDiagram']) && Array.isArray(item.files) && item.files.every(file=>record(file)&&hasStrings(file,['path','language','content'])),
  habits: item => hasStrings(item,['title','frequency','category']) && strings(item.completedDates) &&
    optionalStrings(item,['icon','color']) && optionalNumbers(item,['streak','bestStreak']),
  transactions: item => finite(item.amount) && hasStrings(item,['title','type','category','date']) && optionalStrings(item,['note']),
  budgetGoals: item => finite(item.monthlyLimit) && optionalStrings(item,['category','title']) && optionalNumbers(item,['spent']),
  roadmapPhases: item => optionalNumbers(item,['phaseNumber']) && optionalStrings(item,['titleUg','titleEn','durationUg','durationEn','badgeUg','badgeEn','descriptionUg','descriptionEn']) &&
    idRows(item.tasks,row=>hasStrings(row,['titleUg','titleEn'])&&bool(row.done)),
  flashcardDecks: item => hasStrings(item,['title','description','category']) && optionalStrings(item,['createdAt']) &&
    idRows(item.cards,row=>hasStrings(row,['front','back'])&&optionalStrings(row,['deckId','hint','difficulty','lastReviewed'])&&optionalNumbers(row,['repetitionCount'])) &&
    optional(item.quizzes,list=>idRows(list,row=>hasStrings(row,['question','explanation'])&&Array.isArray(row.options)&&strings(row.options)&&row.options.length>=2&&Number.isInteger(row.correctIndex)&&Number(row.correctIndex)>=0&&Number(row.correctIndex)<row.options.length&&optional(row.userSelectedIndex,finite))),
  mindMaps: item => hasStrings(item,['title','topic']) && optionalStrings(item,['createdAt']) && safeMindMap(item.root),
  promptTemplates: item => hasStrings(item,['title','description','category','icon','userPromptTemplate']) &&
    optionalStrings(item,['systemPrompt']) && optionalBooleans(item,['isCustom']) &&
    Array.isArray(item.variables) && item.variables.every(v=>record(v)&&hasStrings(v,['name','label','placeholder'])&&optionalStrings(v,['type','defaultValue'])),
  standupHistory: item => hasStrings(item,['date','mood','reportMarkdown']) && finite(item.energyLevel) &&
    strings(item.accomplished) && strings(item.tomorrowGoals) && optional(item.blockers,strings) &&
    optionalStrings(item,['motivationalQuote','userNotes','createdAt']),
  voiceMemos: item => hasStrings(item,['title','transcript','summary','category','createdAt']) && finite(item.durationSec) &&
    strings(item.actionItems) && strings(item.tags) && optional(item.audioDataUrl,v=>v===''||mediaDataUrl(v,'audio')),
  okrGoals: item => hasStrings(item,['title','objective','quarter','status','category']) && optionalStrings(item,['aiStrategicAdvice','createdAt','dueDate']) &&
    idRows(item.keyResults,row=>hasStrings(row,['title','unit'])&&finite(row.currentValue)&&finite(row.targetValue)&&finite(row.progressPercentage)&&optionalBooleans(row,['measurementRecorded'])&&idRows(row.milestones,milestone=>hasStrings(milestone,['title'])&&bool(milestone.completed)&&optionalStrings(milestone,['dueDate']))),
  webArticles: item => hasStrings(item,['originalTitle','tldr','inDepthSummary']) && finite(item.readingTimeMin) &&
    record(item.translations) && Object.values(item.translations).every(string) && strings(item.keyTakeaways) &&
    strings(item.actionItems) && strings(item.tags) && optionalStrings(item,['authors','analyzedAt']) && optional(item.url,v=>v===''||isHttpLink(v)),
  chatSessions: backupChatSession,
};

// Validate before making any state changes; a bad section cannot overwrite a good one.
export function isWorkspaceBackup(value: unknown): value is Record<string, unknown> {
  if (!record(value)) return false;
  const keys = Object.keys(value);
  return keys.length > 0 && keys.every(key =>
    Object.prototype.hasOwnProperty.call(backupFields,key) && idRows(value[key],backupFields[key]));
}
