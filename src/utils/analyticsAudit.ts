/** Only aggregate numeric fields may leave this workspace for an analytics audit.
 * No arbitrary notes, task names, transaction metadata, or private identifiers.
 * Financial totals require the explicit, current-request opt-in.
 */
export function analyticsAuditMetrics(metrics: unknown, includeFinance: unknown): Record<string, number | boolean> {
  const result: Record<string, number | boolean> = { focusTimeMeasured: false };
  if (!metrics || typeof metrics !== 'object' || Array.isArray(metrics)) return result;
  const fields = [
    'totalTasks', 'completedTasks', 'taskCompletionRate', 'estimatedTaskMinutes',
    'recordedHabitDays', 'expectedHabitDays', 'totalHabits', 'avgHabitStreak',
    'habitConsistency', 'standupCount',
    ...(includeFinance === true ? ['totalIncome', 'totalExpense'] : []),
  ];
  const input = metrics as Record<string, unknown>;
  for (const field of fields) {
    const value = Object.hasOwn(input, field) ? input[field] : undefined;
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER) {
      if ((field === 'taskCompletionRate' || field === 'habitConsistency') && value > 100) continue;
      result[field] = value;
    }
  }
  return result;
}
