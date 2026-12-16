import type { NavTab } from './types';

/** The public workspace intentionally exposes only these four supporting destinations. */
export const toolPages = ['productivity', 'projects', 'calendar', 'settings'] as const satisfies readonly NavTab[];

export function isCoreWorkspaceTab(tab: NavTab) {
  return tab === 'dashboard' || tab === 'assistant' || tab === 'tools' || toolPages.some(item => item === tab);
}

export function workspaceHash(tab: NavTab) {
  if (tab === 'dashboard') return '#/home';
  if (tab === 'assistant') return '#/workspace';
  if (toolPages.some(item => item === tab)) return '#/tools/' + tab;
  return '#/tools';
}

export function tabFromHash(hash: string): NavTab | null {
  if (hash === '' || hash === '#/' || hash === '#/home') return 'dashboard';
  if (hash === '#/workspace') return 'assistant';
  if (hash === '#/tools') return 'tools';
  if (hash.startsWith('#/tools/')) return toolPages.find(tab => hash === workspaceHash(tab)) ?? 'tools';
  return null;
}

export function taskTitleFromReply(reply: string) {
  const line = reply.split(/\r?\n/).map(value => value.trim())
    .find(value => value && !value.startsWith('```')) ?? '';
  return Array.from(line.replace(/^(?:[#>*-]+|\d+[.)])\s*/u, '').replace(/[*_`]/gu, '').trim()).slice(0, 120).join('');
}
