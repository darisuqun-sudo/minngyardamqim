import type { TaskItem, HabitItem, FinanceTransaction, DailyStandupRecord } from '../types';

import { localDay as localDate, storedLocalDay, recordedHabitStreak } from './workspaceDates';

/** Counts current records by creation date, not completion timestamps (older records may lack those). */
export function summarizeAnalyticsRecords(
  tasks: TaskItem[], habits: HabitItem[], transactions: FinanceTransaction[], standups: DailyStandupRecord[],
  period: 'week' | 'month', now = new Date(),
) {
  const days = period === 'week' ? 7 : 30;
  const dates = Array.from({ length: days }, (_, index) => {
    const date = new Date(now);
    date.setDate(date.getDate() - (days - 1 - index));
    return localDate(date);
  });
  const included = new Set(dates);
  const taskDate = (task: TaskItem) => {
    return storedLocalDay(task.createdAt);
  };
  const periodTasks = tasks.filter(task => included.has(taskDate(task)));
  const totalTasks = periodTasks.length;
  const completedTasks = periodTasks.filter(task => task.completed).length;
  const taskCompletionRate = totalTasks ? Math.round(100 * completedTasks / totalTasks) : 0;
  const totalHabits = habits.length;
  const expectedHabitDaysFor = (habit: HabitItem) => dates.filter(date =>
    habit.frequency !== 'weekdays' || ![0, 6].includes(new Date(date + 'T00:00:00Z').getUTCDay()));
  const expectedHabitDays = habits.reduce((count, habit) => count + expectedHabitDaysFor(habit).length, 0);
  const recordedHabitDays = habits.reduce((count, habit) => {
    const expected = new Set(expectedHabitDaysFor(habit));
    return count + new Set(habit.completedDates.filter(date => expected.has(date))).size;
  }, 0);
  const habitConsistency = expectedHabitDays ? Math.round(100 * recordedHabitDays / expectedHabitDays) : 0;
  const avgHabitStreak = totalHabits ? Math.round(habits.reduce((count, habit) => count + recordedHabitStreak(habit.completedDates, dates[dates.length - 1], habit.frequency).streak, 0) / totalHabits) : 0;
  const categoryCounts: Record<string, number> = Object.create(null);
  for (const task of periodTasks) categoryCounts[task.category] = (categoryCounts[task.category] || 0) + 1;
  const estimatedTaskMinutes = periodTasks.filter(task => task.completed && typeof task.estimatedMinutes === 'number' && Number.isFinite(task.estimatedMinutes) && task.estimatedMinutes > 0)
    .reduce((total, task) => total + task.estimatedMinutes!, 0);
  const velocityData = dates.map(date => ({
    day: date.slice(5),
    planned: periodTasks.filter(task => taskDate(task) === date).length,
    completed: periodTasks.filter(task => taskDate(task) === date && task.completed).length,
  }));
  const periodTransactions = transactions.filter(transaction => included.has(transaction.date)
    && transaction.amount > 0 && Number.isSafeInteger(Math.round(transaction.amount * 100)));
  const totalIncome = periodTransactions.filter(transaction => transaction.type === 'income').reduce((total, transaction) => total + Math.round(transaction.amount * 100), 0) / 100;
  const totalExpense = periodTransactions.filter(transaction => transaction.type === 'expense').reduce((total, transaction) => total + Math.round(transaction.amount * 100), 0) / 100;
  // A new version of a same-day standup is not a new day of participation.
  const standupCount = new Set(standups.filter(standup => included.has(standup.date)).map(standup => standup.date)).size;
  // A simple explicit activity indicator, not a validated measure of productivity.
  // Do not penalize someone who does not use one of the two tools.
  const scoreInputs = [...(totalTasks ? [taskCompletionRate] : []), ...(expectedHabitDays ? [habitConsistency] : [])];
  const productivityScore = scoreInputs.length ? Math.round(scoreInputs.reduce((sum, value) => sum + value, 0) / scoreInputs.length) : 0;
  return { startDate: dates[0], endDate: dates[dates.length - 1], totalTasks, completedTasks, taskCompletionRate, totalHabits, avgHabitStreak,
    recordedHabitDays, expectedHabitDays, habitConsistency, estimatedTaskMinutes, categoryCounts, velocityData, totalIncome, totalExpense, standupCount, productivityScore };
}
