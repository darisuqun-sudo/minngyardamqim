import { useState } from 'react';
import type { SettingsHistoryEntry } from '../../server/settingsHistory';
import { managedModules, type ManagedModule } from '../siteConfig';

const moduleLabels: Record<ManagedModule, string> = {
  codingStudio: 'كود يېزىش قورالى',
  imageStudio: 'رەسىم ياساش قورالى',
  languageTutor: 'تىل ئۆگىنىش',
  contractBuilder: 'توختام ۋە ھۆججەت',
};
const state = (enabled: boolean) => enabled ? 'ئوچۇق' : 'تاقاق';

export function AdminSettingsHistory({ entries, busy, onRestore }: {
  entries: readonly SettingsHistoryEntry[];
  busy: boolean;
  onRestore: (id: string) => void | Promise<void>;
}) {
  const [requested, setRequested] = useState<string>();
  const requestedEntry = entries.find(entry => entry.id === requested);
  return <section className="admin-card" aria-labelledby="admin-settings-history-heading">
    <h2 id="admin-settings-history-heading">تەڭشەك ئۆزگىرىش تارىخى</h2>
    <p>پەقەت باش بەت ئېلانى ۋە تۆت قورالنىڭ ئېچىش-تاقاش ھالىتىنى قايتۇرغىلى بولىدۇ.</p>
    {entries.length === 0 ? <p>ھازىرچە خاتىرە يوق.</p> : <ol>
      {entries.map(entry => <li key={entry.id} className="admin-preview">
        <details>
          <summary>
            {entry.kind === 'restore' ? 'بۇرۇنقى تەڭشەك قايتۇرۇلدى' : 'تەڭشەك ساقلاندى'} ·{' '}
            <time dateTime={entry.at} dir="ltr">{entry.at.slice(0, 10)} {entry.at.slice(11, 19)} UTC</time>
          </summary>
          {entry.before.announcement !== entry.after.announcement && <dl>
            <dt>بۇرۇنقى ئېلان</dt><dd style={{ overflowWrap: 'anywhere' }}>{entry.before.announcement || 'بوش'}</dd>
            <dt>يېڭى ئېلان</dt><dd style={{ overflowWrap: 'anywhere' }}>{entry.after.announcement || 'بوش'}</dd>
          </dl>}
          <ul>{managedModules.filter(key => entry.before.modules[key] !== entry.after.modules[key]).map(key => <li key={key}>
            {moduleLabels[key]}: {state(entry.before.modules[key])} → {state(entry.after.modules[key])}
          </li>)}</ul>
          <button type="button" className="admin-secondary" disabled={busy} onClick={() => setRequested(entry.id)}>
            بۇ ئۆزگەرتىشتىن بۇرۇنقى تەڭشەكنى قايتۇرۇش
          </button>
        </details>
      </li>)}
    </ol>}
    {requestedEntry && <section className="admin-preview" aria-label="تەڭشەكنى قايتۇرۇشنى جەزملەش">
      <p role="status">بۇ چېسلادىكى ئۆزگەرتىشتىن بۇرۇنقى تەڭشەك قايتۇرۇلىدۇ: <time dateTime={requestedEntry.at} dir="ltr">{requestedEntry.at.slice(0, 10)} {requestedEntry.at.slice(11, 19)} UTC</time>.</p>
      <p>ھازىرقى ئېلان ۋە تۆت قورالنىڭ ھالىتى ئالماشتۇرۇلىدۇ. خەۋەر ۋە دەرس مەزمۇنىغا تەگمەيدۇ.</p>
      <div className="admin-actions">
        <button type="button" className="admin-primary" disabled={busy} onClick={() => {
          const id = requestedEntry.id; setRequested(undefined); void onRestore(id);
        }}>جەزملەش ۋە قايتۇرۇش</button>
        <button type="button" className="admin-secondary" onClick={() => setRequested(undefined)}>ۋاز كېچىش</button>
      </div>
    </section>}
  </section>;
}
