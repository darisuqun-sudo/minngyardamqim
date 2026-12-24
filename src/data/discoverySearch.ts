import { toolPages } from '../workspaceRoutes';
import { toolDescriptions, normalizeToolSearch } from './toolDirectoryCopy';

export type ToolId = typeof toolPages[number];
export const toolOrdinal = (id: ToolId) => toolPages.indexOf(id) + 1;
export const toolAliases: Record<ToolId, string> = {
 productivity:'tasks notes productivity to-do',projects:'projects templates',calendar:'calendar time blocking schedule',knowledge:'knowledge base knowledge vault documents RAG',
 codingStudio:'coding studio developer programming code Python JavaScript',imageStudio:'image studio image generation FLUX logo',
 languageTutor:'language tutor grammar language learning',contractBuilder:'contract builder contracts formal documents',
 promptlab:'prompt lab prompt engineering',voicememos:'voice memo voice notes transcription',webReader:'web reader article reader',
 blueprint:'blueprint project planner roadmap',analytics:'analytics insights',okrGoals:'OKR objectives key results',
 standup:'daily standup daily report',mindmap:'mind map brainstorming',flashcards:'flashcards study cards',financeAndHabits:'habits finance budget',
 focus:'focus timer pomodoro',mindfulness:'mindfulness breathing journal',docExporter:'document export print PDF',
 cloudSync:'personal backup restore cloud backup',settings:'settings preferences',
};
export const normalizeSearch = (value:string) => normalizeToolSearch(value)
 .replace(/[\u064B-\u065F\u0670]/g,'').replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)-(d.charCodeAt(0)<=0x669?0x660:0x6f0)))
 .replace(/\s+/g,' ').trim();
export function numberedQuery(value:string): {kind:'tool'|'lesson'|'both';number:number}|null {
 const text=normalizeSearch(value);
 const match=/^(?:(tool|lesson|قورال|دەرس|araç|ders|أداة|الدرس|درس)[\s#-]*)?#?(\d{1,3})(?:[\s-]*(قورال|دەرس|tool|lesson|araç|ders|أداة|درس))?$/i.exec(text);
 if(!match || (match[1]&&match[3]))return null;
 const label=match[1]||match[3];
 return {number:Number(match[2]),kind:!label?'both':/^(lesson|دەرس|ders|الدرس|درس)$/i.test(label)?'lesson':'tool'};
}
export function matchesDiscovery(query:string,fields:(string|number|undefined)[]) {
 const haystack=normalizeSearch(fields.filter(x=>x!==undefined).join(' '));
 return normalizeSearch(query).split(' ').filter(Boolean).every(term=>haystack.includes(term));
}
export function toolMatches(id:ToolId, query:string, ...fields:string[]) {
 const n=numberedQuery(query);
 if(n)return n.kind!=='lesson'&&n.number===toolOrdinal(id);
 return matchesDiscovery(query,[id,"#"+toolOrdinal(id),toolAliases[id],...Object.values(toolDescriptions[id]),...fields]);
}
