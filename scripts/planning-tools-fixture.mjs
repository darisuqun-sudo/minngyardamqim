import assert from 'node:assert/strict';
import { requireArticleResult } from '../src/utils/webReaderResults.ts';
import { goalStatus, keyResultProgress, setMeasuredValue, toggleMilestone, withKeyResults } from '../src/utils/okrProgress.ts';
import { summarizeAnalyticsRecords } from '../src/utils/analyticsRecords.ts';
const valid={originalTitle:'Source test',authors:'',readingTimeMin:0.5,tldr:'Accurate summary.',keyTakeaways:['One'],inDepthSummary:'Only pasted excerpt.',actionItems:['Review'],translations:{en:'Summary'},tags:['Study']};
assert.equal(requireArticleResult(valid).authors,undefined);
assert.deepEqual(requireArticleResult(valid).translations,{en:'Summary'});
for(const bad of [
 {...valid,tldr:' '},{...valid,inDepthSummary:''},{...valid,tags:[42]},{...valid,keyTakeaways:[{}]},{...valid,actionItems:['']},{...valid,translations:{en:1}},{...valid,readingTimeMin:0},{...valid,originalTitle:3},{...valid,error:'Unusable'}
])assert.throws(()=>requireArticleResult(bad));
const kr={id:'kr',title:'Study',currentValue:0,targetValue:20,unit:'pages',progressPercentage:0,milestones:[{id:'m',title:'First step',completed:false}]};
const goal={id:'g',title:'Learn',status:'on-track',keyResults:[kr]};
const checked=toggleMilestone(kr,'m');
assert.equal(keyResultProgress(checked),100);
assert.equal(goalStatus(withKeyResults(goal,[checked])),'completed');
assert.equal(goalStatus(withKeyResults({...goal,status:'completed'},[toggleMilestone(checked,'m')])),'on-track');
const measured=setMeasuredValue(checked,7);
assert.equal(measured.currentValue,7);assert.equal(keyResultProgress(measured),35);
assert.equal(keyResultProgress(toggleMilestone(measured,'m')),35);
assert.equal(keyResultProgress(setMeasuredValue(measured,19.99)),99);
assert.equal(goalStatus(withKeyResults(goal,[setMeasuredValue(measured,20)])),'completed');
assert.equal(keyResultProgress(setMeasuredValue(checked,0)),0);
assert.equal(setMeasuredValue(measured,-1),measured);
const habits=[{frequency:'daily',streak:99,completedDates:['2026-12-20']},{frequency:'weekdays',streak:100,completedDates:['2026-12-21','2026-12-22']}];
const records=summarizeAnalyticsRecords([],habits,[],[],'week',new Date(2026,11,22,12));
assert.equal(records.avgHabitStreak,1); // stale stored values 99/100 must not inflate display.
assert.equal(records.recordedHabitDays,3);
console.log('PASS Web Reader result schema and honest optional metadata; OKR measured values, milestone fallback, reopen/completion; analytics current streak from recorded dates.');
