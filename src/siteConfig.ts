import type { NewsDraft } from './aiNews';
import { GEMINI_MODELS } from './data/geminiModels';

export const githubExportEnabled = false;

export const managedModules = ['codingStudio', 'imageStudio', 'languageTutor', 'contractBuilder'] as const;
export type ManagedModule = typeof managedModules[number];

export function isSiteTabEnabled(tab: string, modules?: SiteConfig['modules']): boolean {
  const module = managedModules.find((entry) => entry === tab || (entry === 'codingStudio' && tab === 'codeStudio'));
  return module === undefined || modules?.[module] !== false;
}
export const chatModels = GEMINI_MODELS.filter(({ category }) => category !== 'vision' && category !== 'audio');
export const defaultChatModel = chatModels[0].id;

export interface SiteConfig {
  announcement: string;
  modules: Record<ManagedModule, boolean>;
  defaultModel: string;
  chatInstruction: string;
  editorialDraft?: NewsDraft;
}

export type PublicSiteConfig = Omit<SiteConfig, 'chatInstruction' | 'editorialDraft'>;

export const defaultSiteConfig: SiteConfig = {
  announcement: '',
  modules: { codingStudio: true, imageStudio: true, languageTutor: true, contractBuilder: true },
  defaultModel: defaultChatModel,
  chatInstruction: '',
};

export interface RequestEvent {
  time: string;
  route: string;
  status: number;
  durationMs: number;
}

export interface AdminOverview {
  config: SiteConfig;
  hasGeminiKey: boolean;
  uptimeSeconds: number;
  requests: number;
  serverErrors: number;
  fallbackReplies: number;
  activity: RequestEvent[];
}
