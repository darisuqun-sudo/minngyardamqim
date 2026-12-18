import { managedModules, type SiteConfig } from '../src/siteConfig';

export const SETTINGS_HISTORY_LIMIT = 20;
export type SettingsSnapshot = Pick<SiteConfig, 'announcement' | 'modules'>;
export type SettingsHistoryEntry = {
  id: string;
  at: string;
  kind: 'save' | 'restore';
  before: SettingsSnapshot;
  after: SettingsSnapshot;
  restoredFrom?: string;
};

const isObj = (x: unknown): x is Record<string, unknown> => Boolean(x && typeof x === 'object' && !Array.isArray(x));
const idValid = (x: unknown): x is string => typeof x === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(x);
const nowIso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
function dateValid(x: unknown): x is string {
  return typeof x === 'string' && nowIso.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString() === x;
}

// Deliberate allowlist, not a copy of the whole SiteConfig.
export function settingsSnapshot(config: SettingsSnapshot): SettingsSnapshot {
  if (!isObj(config) || typeof config.announcement !== 'string' || config.announcement.length > 500
    || !isObj(config.modules) || !managedModules.every(key => typeof config.modules[key] === 'boolean')) {
    throw new Error('Invalid site settings snapshot');
  }
  return {
    announcement: config.announcement.trim(),
    modules: Object.fromEntries(managedModules.map(key => [key, config.modules[key]])) as SettingsSnapshot['modules'],
  };
}

function historyEntry(value: unknown): SettingsHistoryEntry {
  if (!isObj(value) || !idValid(value.id) || !dateValid(value.at)
    || (value.kind !== 'save' && value.kind !== 'restore')
    || (value.kind === 'restore' ? !idValid(value.restoredFrom) || value.restoredFrom === value.id : value.restoredFrom !== undefined)) {
    throw Error('Invalid settings history entry');
  }
  return {
    id: value.id,
    at: value.at,
    kind: value.kind,
    before: settingsSnapshot(value.before as SettingsSnapshot),
    after: settingsSnapshot(value.after as SettingsSnapshot),
    ...(value.kind === 'restore' ? { restoredFrom: value.restoredFrom as string } : {}),
  };
}

export function readSettingsHistory(value: unknown): SettingsHistoryEntry[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > SETTINGS_HISTORY_LIMIT) throw new Error('Invalid settings history');
  const history = value.map(historyEntry);
  if (new Set(history.map(x => x.id)).size !== history.length) throw new Error('Duplicate settings history entry');
  return history;
}

/** Call before CAS, and commit history alongside the state in the same write. */
export function recordSettingsChange(
  history: SettingsHistoryEntry[],
  before: SettingsSnapshot,
  after: SettingsSnapshot,
  details: Pick<SettingsHistoryEntry, 'id' | 'at' | 'kind' | 'restoredFrom'>,
): SettingsHistoryEntry[] {
  const entries = readSettingsHistory(history);
  const entry = historyEntry({ ...details, before, after });
  if (entry.kind === 'restore') {
    const origin = findRestoreSnapshot(entries, entry.restoredFrom);
    if (!origin || JSON.stringify(origin) !== JSON.stringify(entry.after)) throw new Error('Invalid settings restore target');
  }
  if (JSON.stringify(entry.before) === JSON.stringify(entry.after)) return entries;
  if (entries.some(x => x.id === entry.id)) throw new Error('Duplicate settings history entry');
  return [entry, ...entries].slice(0, SETTINGS_HISTORY_LIMIT);
}

/** Roll back to the selected event's BEFORE snapshot, never to client-supplied settings. */
export function findRestoreSnapshot(history: SettingsHistoryEntry[], id: unknown): SettingsSnapshot | undefined {
  if (!idValid(id)) return undefined;
  const event = readSettingsHistory(history).find(entry => entry.id === id);
  return event?.before;
}
