import assert from 'node:assert/strict';
import {
  SETTINGS_HISTORY_LIMIT, findRestoreSnapshot, readSettingsHistory, recordSettingsChange, settingsSnapshot,
} from '../server/settingsHistory.ts';
import { defaultSiteConfig } from '../src/siteConfig.ts';

const at = '2026-12-18T05:00:00.000Z';
const old = { ...defaultSiteConfig, announcement: 'Old', chatInstruction: 'owner-secret-test',
  modules: { ...defaultSiteConfig.modules, notAModule: true }, editorialDraft: { title:'private-sample-title' } };
const next = { ...old, announcement: ' New ', modules: { ...old.modules, imageStudio:false } };
const snap = settingsSnapshot(old);
assert.deepEqual(Object.keys(snap), ['announcement','modules']);
assert.deepEqual(Object.keys(snap.modules), ['codingStudio','imageStudio','languageTutor','contractBuilder']);
assert.equal(settingsSnapshot(next).announcement, 'New');
assert.deepEqual(readSettingsHistory(undefined), []);
assert.deepEqual(recordSettingsChange([], old, old, { id:'noop',at,kind:'save' }), []);
const first = recordSettingsChange([], old, next, { id:'first',at,kind:'save',secret:'owner-secret-test' });
assert.equal(first[0].before.announcement, 'Old');
assert.equal(first[0].after.modules.imageStudio, false);
assert.deepEqual(findRestoreSnapshot(first,'first'), snap);
assert.equal(findRestoreSnapshot(first,'unknown'), undefined);
assert.equal(findRestoreSnapshot(first, '<id>'), undefined);
assert.equal(JSON.stringify(first).includes('owner-secret-test'),false);
assert.equal(JSON.stringify(first).includes('private-sample-title'),false);
assert.throws(() => recordSettingsChange(first,next,old,{id:'repeat',at,kind:'restore',restoredFrom:'missing'}),/restore target/);
assert.throws(() => recordSettingsChange(first,next,{...old,announcement:'Tampered'},{id:'wrong',at,kind:'restore',restoredFrom:'first'}),/restore target/);
const restored = recordSettingsChange(first,next,snap,{id:'restore',at,kind:'restore',restoredFrom:'first'});
assert.equal(restored[0].kind,'restore');
assert.equal(restored[0].restoredFrom,'first');
assert.deepEqual(restored[0].after,snap);
assert.throws(() => readSettingsHistory([first[0],first[0]]),/Duplicate/);
assert.throws(() => readSettingsHistory([{...first[0],at:'2026-02-30T00:00:00.000Z'}]),/Invalid/);
assert.throws(() => readSettingsHistory([{...first[0],before:{...first[0].before,modules:{}}}]),/Invalid/);
assert.throws(() => readSettingsHistory([{...first[0],kind:'restore',restoredFrom:'first'}]),/Invalid/);
let bounded=[];
for(let i=0;i<SETTINGS_HISTORY_LIMIT+5;i++){
  bounded=recordSettingsChange(bounded,old,next,{id:'event-'+i,at,kind:'save'});
}
assert.equal(bounded.length,SETTINGS_HISTORY_LIMIT);
assert.equal(bounded[0].id,'event-24');
assert.equal(findRestoreSnapshot(bounded,'event-0'),undefined);
console.log('PASS settings history whitelist, clone, bounded retention, untrusted storage, validated historical restore and no-op detection');
