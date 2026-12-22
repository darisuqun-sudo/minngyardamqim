const record = (x: unknown): x is Record<string, any> => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (x: unknown): x is string => typeof x === 'string' && !!x.trim();
const strings = (x: unknown) => Array.isArray(x) && x.every(text);
const rows = (x: unknown, fields: string[], min=0) => Array.isArray(x) && x.length >= min && x.every(row => record(row)&&fields.every(f=>text(row[f])));
const number = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
export function validMindNode(x: unknown, depth=0): boolean {
  return depth<12 && record(x) && text(x.id)&&text(x.label) && (x.children === undefined || (Array.isArray(x.children)&&x.children.length<=100&&x.children.every(c=>validMindNode(c,depth+1))));
}
export const validTime = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export function validToolResult(name: string, value: unknown): boolean {
  if(!record(value)|| 'error' in value) return false;
  const v = value;
  switch(name) {
    case 'generate-okr-breakdown':
      return text(v.title)&&text(v.objective)&&typeof v.dueDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.dueDate)&&Array.isArray(v.keyResults)&&v.keyResults.length>0&&v.keyResults.every(k=>record(k)&&text(k.title)&&number(k.targetValue)&&k.targetValue>0&&text(k.unit)&&rows(k.milestones,['title'],1));
    case 'generate-flashcards':
      return text(v.deckTitle)&&rows(v.cards,['front','back'],1)&&Array.isArray(v.quizzes)&&v.quizzes.every(q=>record(q)&&text(q.question)&&strings(q.options)&&q.options.length>=2&&Number.isInteger(q.correctIndex)&&q.correctIndex>=0&&q.correctIndex<q.options.length&&text(q.explanation));
    case 'process-voice-memo':
      return text(v.title)&&text(v.transcript)&&text(v.summary)&&strings(v.actionItems)&&strings(v.tags)&&['idea','meeting','task','learning','personal'].includes(v.category);
    case 'generate-mindmap': return validMindNode(v.root);
    case 'code/generate': return text(v.code)&&text(v.title)&&text(v.explanation)&&text(v.timeComplexity)&&text(v.spaceComplexity)&&strings(v.bestPractices);
    case 'code/debug': return text(v.fixedCode)&&text(v.rootCause)&&strings(v.changesSummary)&&strings(v.preventionTips);
    case 'code/explain': return text(v.summary)&&rows(v.lineByLine,['section','explanation'])&&strings(v.dataStructuresAndPatterns)&&strings(v.suggestedImprovements)&&text(v.timeAndSpaceComplexity);
    case 'code/convert': return text(v.convertedCode)&&text(v.explanation)&&strings(v.caveatsAndDifferences);
    case 'code/sql-builder': return text(v.schemaSql)&&text(v.erdSummary)&&rows(v.sampleQueries,['queryTitle','sql'])&&strings(v.performanceTips);
    case 'code/regex': return text(v.pattern)&&typeof v.flags==='string'&&text(v.explanation)&&rows(v.tokenBreakdown,['token','meaning'])&&strings(v.sampleMatches)&&strings(v.sampleNonMatches);
    case 'language-tutor/generate-lesson': return text(v.topicTitle)&&rows(v.dailyWords,['id','word','phonetic','translation','partOfSpeech','exampleSentence','exampleTranslation'],1)&&record(v.dialogue)&&text(v.dialogue.title)&&text(v.dialogue.scenario)&&rows(v.dialogue.turns,['role','speakerName','text','translation'],1)&&record(v.grammarTip)&&['title','rule','goodExample','badExample','explanation'].every(k=>text(v.grammarTip[k]));
    case 'language-tutor/check-grammar': return text(v.correctedText)&&typeof v.hasErrors==='boolean'&&number(v.score)&&v.score>=0&&v.score<=100&&rows(v.explanations,['errorSnippet','correction','reason','category'])&&strings(v.tips);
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
