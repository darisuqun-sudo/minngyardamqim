import type { NavTab } from './types';

export const toolPages = [
  'productivity','projects','calendar','knowledge','codingStudio','imageStudio','languageTutor',
  'contractBuilder','promptlab','voicememos','webReader','blueprint','analytics','okrGoals','standup',
  'mindmap','flashcards','financeAndHabits','focus','mindfulness','docExporter','cloudSync','settings',
] as const satisfies readonly NavTab[];

export type ResourceCategory = 'news' | 'videos' | 'books';
export function resourceArchiveHash(category?: ResourceCategory, item?:string) { return '#/resources' + (category ? '/' + category : '') + (item&&category?'?item='+encodeURIComponent(item):''); }
export function resourceArchiveItem(hash:string):string|null {
 if(!resourceArchiveCategory(hash))return null;
 const value=new URLSearchParams(hash.split('?')[1]??'').get('item');
 return value&&value.length<=600?value:null;
}
export function resourceArchiveCategory(hash: string): ResourceCategory | null {
  hash=hash.split('?')[0];
  if (hash === '#/resources' || hash === '#/resources/news') return 'news';
  if (hash === '#/resources/videos') return 'videos';
  if (hash === '#/resources/books') return 'books';
  return null;
}

export function workspaceHash(tab: NavTab) {
  const normalized = ({codeStudio:'codingStudio',voicememo:'voicememos',okr:'okrGoals',webreader:'webReader',exporter:'docExporter','finance-habits':'financeAndHabits'} as Partial<Record<NavTab, NavTab>>)[tab] ?? tab;
  if (normalized === 'dashboard') return '#/home';
  if (normalized === 'resourceArchive') return resourceArchiveHash();
  if (normalized === 'assistant') return '#/workspace';
  if (normalized === 'tools') return '#/tools';
  return '#/tools/' + normalized;
}

export function tabFromHash(hash: string): NavTab | null {
  if (hash === '' || hash === '#/' || hash === '#/home') return 'dashboard';
  if (resourceArchiveCategory(hash)) return 'resourceArchive';
  if (hash === '#/workspace') return 'assistant';
  if (hash === '#/tools') return 'tools';
  if (hash.startsWith('#/tools/')) return toolPages.find(tab => hash === workspaceHash(tab)) ?? null;
  return null;
}
