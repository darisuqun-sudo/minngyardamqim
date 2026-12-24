/** Shared, bounded input contracts for tools which send text to an AI provider. */
import type { ContractType, PromptVariable, PromptTemplate, VoiceMemo } from '../types';

export const CONTRACT_TITLE_LIMIT = 200;
export const CONTRACT_PARTY_LIMIT = 300;
export const CONTRACT_TERMS_LIMIT = 12000;
export const PROMPT_SYSTEM_LIMIT = 12000;
export const PROMPT_TEXT_LIMIT = 32000;
export const MEMO_TEXT_LIMIT = 16000;
export const CONTRACT_TYPES: ContractType[] = ['job', 'nda', 'petition', 'offer', 'cv', 'lease'];

export function validCreationLanguage(value: unknown): boolean {
  return typeof value === 'string' && ['ug', 'en', 'tr', 'ar'].includes(value);
}
export function boundedCreationText(value: unknown, limit: number, required = true): value is string {
  return typeof value === 'string' && value.length <= limit && (!required || !!value.trim());
}
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function validContractInput(data: unknown): boolean {
  if (!object(data) || !object(data.parties)) return false;
  return CONTRACT_TYPES.includes(data.type as ContractType) && validCreationLanguage(data.language) &&
    boundedCreationText(data.title, CONTRACT_TITLE_LIMIT) &&
    boundedCreationText(data.parties.partyA, CONTRACT_PARTY_LIMIT, false) &&
    boundedCreationText(data.parties.partyB, CONTRACT_PARTY_LIMIT, false) &&
    boundedCreationText(data.keyTerms, CONTRACT_TERMS_LIMIT);
}

export function validPromptInput(data: unknown): boolean {
  return object(data) && validCreationLanguage(data.language) &&
    boundedCreationText(data.systemPrompt, PROMPT_SYSTEM_LIMIT, false) &&
    boundedCreationText(data.filledPrompt, PROMPT_TEXT_LIMIT);
}

/** Resolve original placeholders exactly once, never interpolating content injected by a user. */
export function fillPrompt(template: string, variables: PromptVariable[], values: Record<string, string>) {
  const originals = new Map(variables.map(v => [v.name, Object.hasOwn(values, v.name) ? values[v.name] : v.defaultValue || '']));
  const missing = new Set<string>();
  const filled = template.replace(/\{\{([^{}]+)\}\}/g, (match, name: string) => {
    const value = originals.get(name.trim());
    if (typeof value !== 'string' || !value.trim()) { missing.add(name.trim()); return match; }
    return value;
  });
  return { filled, missing: [...missing] };
}

export function promptPlaceholderNames(template: string): string[] {
  return [...new Set(Array.from(template.matchAll(/\{\{([^{}]+)\}\}/g), match => match[1].trim()))];
}

/** Allow malformed legacy entries to remain stored without crashing a view. */
export function readablePromptTemplate(value: unknown): value is PromptTemplate {
  return object(value) && boundedCreationText(value.id, 1000) && typeof value.title === 'string' &&
    typeof value.userPromptTemplate === 'string' && (value.systemPrompt === undefined || typeof value.systemPrompt === 'string') &&
    Array.isArray(value.variables) && value.variables.every(v => object(v) &&
      typeof v.name === 'string' && typeof v.label === 'string' &&
      (v.defaultValue === undefined || typeof v.defaultValue === 'string') &&
      (v.placeholder === undefined || typeof v.placeholder === 'string')) &&
    new Set(value.variables.map(v => v.name)).size === value.variables.length;
}
export function readableVoiceMemo(value: unknown): value is VoiceMemo {
  return object(value) && boundedCreationText(value.id, 1000) &&
    ['title','transcript','summary','createdAt'].every(key => typeof value[key] === 'string') &&
    typeof value.durationSec === 'number' && Number.isFinite(value.durationSec) && value.durationSec >= 0 &&
    typeof value.category === 'string' &&
    Array.isArray(value.actionItems) && value.actionItems.every(item => typeof item === 'string') &&
    Array.isArray(value.tags) && value.tags.every(tag => typeof tag === 'string');
}
