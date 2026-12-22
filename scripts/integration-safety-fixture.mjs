import assert from 'node:assert/strict';
import { safeTextModel, providerErrorDetails } from '../server/providerSafety.ts';
import { summarizeAnalyticsRecords } from '../src/utils/analyticsRecords.ts';
import { chatModels, defaultChatModel } from '../src/siteConfig.ts';

for (const model of chatModels) assert.equal(safeTextModel(model.id), model.id);
assert.equal(safeTextModel('gemini-flash-latest'), 'gemini-flash-latest');
for (const value of ['unapproved-model', 'gemini-3.1-flash-image', null, undefined, 1, ['a'], { model:'x' }]) {
  assert.equal(safeTextModel(value), defaultChatModel);
}
assert.deepEqual(providerErrorDetails({status:429, message:'private fixture', headers:{secret:'private'}}), {status:429});
assert.deepEqual(providerErrorDetails({status:'private'}), {});
assert.deepEqual(providerErrorDetails({get status(){throw Error('private');}}), {});
assert.deepEqual(providerErrorDetails(new Error('private prompt')), {});

const today = new Date(2026, 11, 22, 12);
const empty = summarizeAnalyticsRecords([], [], [], [], 'week', today);
assert.equal(empty.totalTasks, 0);
assert.equal(empty.taskCompletionRate, 0);
assert.equal(empty.habitConsistency, 0);
assert.equal(empty.estimatedTaskMinutes, 0);
assert.equal(empty.productivityScore, 0);
assert.deepEqual(Object.keys(empty.categoryCounts), []);
assert.ok(empty.velocityData.every(day => day.planned === 0 && day.completed === 0));
const task = (day, completed, estimatedMinutes) => ({createdAt: new Date(2026,11,day,12).toISOString(), category:'dev',completed,estimatedMinutes});
const tasks = [task(22,true,30),task(21,false,55),task(12,true,60),task(22,true,undefined)];
const habits = [{streak:2,completedDates:['2026-12-21','2026-12-21','2026-12-22','2026-12-12']}];
const transactions = [{date:'2026-12-22',type:'income',amount:10},{date:'2026-12-12',type:'expense',amount:4}];
const weekly = summarizeAnalyticsRecords(tasks,habits,transactions,[{date:'2026-12-22'}],'week',today);
assert.equal(weekly.startDate,'2026-12-16');
assert.equal(weekly.taskCompletionRate,67);
assert.equal(weekly.estimatedTaskMinutes,30);
assert.equal(weekly.recordedHabitDays,2);
assert.equal(weekly.totalExpense,0);
assert.equal(weekly.standupCount,1);
assert.equal(weekly.categoryCounts.dev,3);
assert.deepEqual(weekly.velocityData.at(-1),{day:'12-22',planned:2,completed:2});
const monthly = summarizeAnalyticsRecords(tasks,habits,transactions,[],'month',today);
assert.equal(monthly.totalTasks,4);
assert.equal(monthly.estimatedTaskMinutes,90);
assert.equal(monthly.totalExpense,4);
assert.equal(monthly.velocityData.length,30);
console.log('PASS honest empty/date-window analytics, model allowlist, and provider-error metadata redaction.');
