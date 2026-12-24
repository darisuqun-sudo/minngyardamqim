import { validLanguageLesson, validGrammarResult } from './languageTutor';
const record = (x: unknown): x is Record<string, any> => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (x: unknown): x is string => typeof x === 'string' && !!x.trim();
const strings = (x: unknown) => Array.isArray(x) && x.every(text);
const rows = (x: unknown, fields: string[], min=0) => Array.isArray(x) && x.length >= min && x.every(row => record(row)&&fields.every(f=>text(row[f])));
const number = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
const boundedText = (x:unknown,max:number): x is string => text(x) && x.length<=max;
const realDate = (x:unknown):x is string => {
  if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;
  const date=new Date(x+'T00:00:00Z');
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===x;
};
export function validStandupRequest(input:unknown):boolean {
  if(!record(input))return false;
  const lists=['completedTasks','pendingTasks','habitsDone','eventsDone'].map(k=>input[k]);
  if(!lists.every(list=>Array.isArray(list)&&list.length<=250&&list.every(x=>boundedText(x,2000))))return false;
  const total=lists.reduce((n,list)=>n+list.reduce((len:number,x:string)=>len+x.length,0),0);
  return total<=32000 && ['great','good','neutral','tired','stressed'].includes(input.mood) &&
    Number.isInteger(input.energyLevel) && input.energyLevel>=1 && input.energyLevel<=5 &&
    typeof input.userNotes==='string' && input.userNotes.length<=4000;
}
export function validMindNode(x: unknown, depth=0): boolean {
  let total = 0;
  const visit=(node:unknown,level:number):boolean=>{
    if(++total>200 || level>=12 || !record(node) || !boundedText(node.id,200) || !boundedText(node.label,250))return false;
    return node.children===undefined || (Array.isArray(node.children) && node.children.length<=100 && node.children.every(c=>visit(c,level+1)));
  };
  return visit(x,depth);
}
export const validTime = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export function validToolResult(name: string, value: unknown): boolean {
  if(!record(value)|| 'error' in value) return false;
  const v = value;
  switch(name) {
    case 'generate-okr-breakdown':
      return boundedText(v.title,250)&&boundedText(v.objective,2000)&&realDate(v.dueDate)&&Array.isArray(v.keyResults)&&v.keyResults.length>0&&v.keyResults.length<=12&&v.keyResults.every(k=>record(k)&&boundedText(k.title,250)&&number(k.targetValue)&&k.targetValue>0&&boundedText(k.unit,60)&&Array.isArray(k.milestones)&&k.milestones.length>=1&&k.milestones.length<=24&&k.milestones.every(m=>record(m)&&boundedText(m.title,250)))&&(typeof v.aiStrategicAdvice!=='string'||v.aiStrategicAdvice.length<=6000);
    case 'generate-flashcards':
      return boundedText(v.deckTitle,250)&&rows(v.cards,['front','back'],1)&&v.cards.length<=12&&v.cards.every(c=>boundedText(c.front,1500)&&boundedText(c.back,3000)&& (c.hint===undefined || typeof c.hint==='string'&&c.hint.length<=500))&&Array.isArray(v.quizzes)&&v.quizzes.length<=12&&v.quizzes.every(q=>record(q)&&boundedText(q.question,1500)&&strings(q.options)&&q.options.length>=2&&q.options.length<=6&&q.options.every(o=>boundedText(o,1000))&&new Set(q.options.map(o=>o.normalize('NFKC').trim().toLocaleLowerCase())).size===q.options.length&&Number.isInteger(q.correctIndex)&&q.correctIndex>=0&&q.correctIndex<q.options.length&&boundedText(q.explanation,3000));
    case 'process-voice-memo':
      return text(v.title)&&text(v.transcript)&&text(v.summary)&&strings(v.actionItems)&&strings(v.tags)&&['idea','meeting','task','learning','personal'].includes(v.category);
    case 'generate-mindmap': return validMindNode(v.root);
    case 'generate-standup': return boundedText(v.reportMarkdown,32000)&&typeof v.motivationalQuote==='string'&&v.motivationalQuote.length<=1000;
    case 'code/generate': return text(v.code)&&text(v.title)&&text(v.explanation)&&text(v.timeComplexity)&&text(v.spaceComplexity)&&strings(v.bestPractices);
    case 'code/debug': return text(v.fixedCode)&&text(v.rootCause)&&strings(v.changesSummary)&&strings(v.preventionTips);
    case 'code/explain': return text(v.summary)&&rows(v.lineByLine,['section','explanation'])&&strings(v.dataStructuresAndPatterns)&&strings(v.suggestedImprovements)&&text(v.timeAndSpaceComplexity);
    case 'code/convert': return text(v.convertedCode)&&text(v.explanation)&&strings(v.caveatsAndDifferences);
    case 'code/sql-builder': return text(v.schemaSql)&&text(v.erdSummary)&&rows(v.sampleQueries,['queryTitle','sql'])&&strings(v.performanceTips);
    case 'code/regex': return text(v.pattern)&&typeof v.flags==='string'&&text(v.explanation)&&rows(v.tokenBreakdown,['token','meaning'])&&strings(v.sampleMatches)&&strings(v.sampleNonMatches);
    case 'language-tutor/generate-lesson': return validLanguageLesson(v);
    case 'language-tutor/check-grammar': return validGrammarResult(v);
    case 'contract/generate': return text(v.title)&&text(v.documentMarkdown)&&text(v.summary)&&strings(v.legalTips);
    case 'run-prompt-template': case 'ai-tool': return text(v.result);
    case 'generate-plan': return text(v.planMarkdown)||text(v.plan);
    case 'finance-advisor': return text(v.advice);
    case 'generate-morning-briefing': return text(v.greeting)&&typeof v.weatherOrVibe==='string'&&typeof v.dailyWisdomQuote==='string'&&typeof v.calendarSummary==='string'&&typeof v.aiEnergyRecommendation==='string'&&rows(v.top3Priorities,['id','title','whyImportant'])&&v.top3Priorities.length<=3;
    case 'optimize-schedule': return Array.isArray(v.schedule)&&v.schedule.length>0&&v.schedule.length<=40&&v.schedule.every(e=>record(e)&&text(e.title)&&validTime(e.startTime)&&validTime(e.endTime)&&e.startTime<e.endTime&&typeof e.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&['work','meeting','study','personal','health','code'].includes(e.category)&&typeof e.color==='string');
    case 'mindfulness/reflect-mood': return text(v.empathyMessage)&&text(v.mindfulQuote)&&text(v.actionableAdvice);
    case 'image/enhance-prompt': return text(v.enhancedPromptEn)&&text(v.enhancedPromptUg)&&strings(v.suggestedTags);
    default: return false;
  }
}
export function requireToolResult(name: string, data: unknown): any {
  if (!validToolResult(name,data)) throw new Error('Invalid or incomplete AI result');
  return data;
}
export async function readToolResult(response: Response, name: string): Promise<any> {
  if (!response.ok) throw new Error('AI request failed');
  return requireToolResult(name,await response.json());
}
export const toolFailure = { ug:'AI نەتىجىسى ئېلىنمىدى. قايتا سىناڭ.',en:'AI result unavailable. Please try again.',tr:'Yapay zekâ sonucu alınamadı. Tekrar deneyin.',ar:'تعذّر الحصول على نتيجة الذكاء الاصطناعي. حاول مجدداً.' };
