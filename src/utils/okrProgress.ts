import type { OKRGoal, OKRKeyResult } from '../types';
import { validTaskDate } from './taskManagement';
import { localDay } from './workspaceDates';

/** Earlier records tracked only milestone completion. Preserve their progress until an actual value is recorded. */
export function hasMeasurement(kr: OKRKeyResult): boolean {
  return kr.measurementRecorded === true || (Number.isFinite(kr.currentValue) && kr.currentValue > 0);
}
export function measuredProgress(currentValue: number, targetValue: number): number {
  if (!Number.isFinite(currentValue) || !Number.isFinite(targetValue) || currentValue < 0 || targetValue <= 0) return 0;
  if (currentValue >= targetValue) return 100;
  const ratio = currentValue / targetValue * 100;
  return Math.min(99, Math.floor(ratio + Number.EPSILON * Math.max(1, ratio) * 4));
}
export function keyResultProgress(kr: OKRKeyResult): number {
  return hasMeasurement(kr) ? measuredProgress(kr.currentValue, kr.targetValue) : Math.max(0, Math.min(100, Number.isFinite(kr.progressPercentage) ? kr.progressPercentage : 0));
}
export function goalStatus(goal: OKRGoal, today=localDay()): OKRGoal['status'] {
  if (goal.keyResults.length && goal.keyResults.every(kr => keyResultProgress(kr) >= 100)) return 'completed';
  if (validTaskDate(goal.dueDate) && goal.dueDate < today) return 'behind';
  return goal.status === 'completed' ? 'on-track' : goal.status;
}
export function withKeyResults(goal: OKRGoal, keyResults: OKRKeyResult[]): OKRGoal {
  const updated = {...goal, keyResults};
  return {...updated,status:goalStatus(updated)};
}
export function setMeasuredValue(kr: OKRKeyResult, currentValue: number): OKRKeyResult {
  if (!Number.isFinite(currentValue) || currentValue < 0) return kr;
  return {...kr, currentValue, measurementRecorded:true, progressPercentage:measuredProgress(currentValue,kr.targetValue)};
}
export function toggleMilestone(kr: OKRKeyResult, milestoneId: string): OKRKeyResult {
  const milestones = kr.milestones.map(m=>m.id===milestoneId?{...m,completed:!m.completed}:m);
  return {...kr,milestones,progressPercentage:hasMeasurement(kr) ? measuredProgress(kr.currentValue,kr.targetValue) :
    milestones.length ? Math.floor(milestones.filter(m=>m.completed).length/milestones.length*100) : keyResultProgress(kr)};
}
