import type { TaskItem, HabitItem, FinanceTransaction, DailyStandupRecord } from '../types';

function localDate(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

/** Counts current records by creation date, not historical completion timestamps (which are not stored). */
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
    const date = new Date(task.createdAt);
    return Number.isFinite(date.getTime()) ? localDate(date) : '';
  };
  const periodTasks = tasks.filter(task => included.has(taskDate(task)));
  const totalTasks = periodTasks.length;
  const completedTasks = periodTasks.filter(task => task.completed).length;
  const taskCompletionRate = totalTasks ? Math.round(100 * completedTasks / totalTasks) : 0;
  const totalHabits = habits.length;
  const recordedHabitDays = habits.reduce((count, habit) =>
    count + new Set(habit.completedDates.filter(date => included.has(date))).size, 0);
  const habitConsistency = totalHabits ? Math.round(100 * recordedHabitDays / (totalHabits * days)) : 0;
  const avgHabitStreak = totalHabits ? Math.round(habits.reduce((count, habit) => count + habit.streak, 0) / totalHabits) : 0;
  const categoryCounts: Record<string, number> = Object.create(null);
  for (const task of periodTasks) categoryCounts[task.category] = (categoryCounts[task.category] || 0) + 1;
  const estimatedTaskMinutes = periodTasks.filter(task => task.completed && typeof task.estimatedMinutes === 'number' && Number.isFinite(task.estimatedMinutes) && task.estimatedMinutes > 0)
    .reduce((total, task) => total + task.estimatedMinutes!, 0);
  const velocityData = dates.map(date => ({
    day: date.slice(5),
    planned: periodTasks.filter(task => taskDate(task) === date).length,
    completed: periodTasks.filter(task => taskDate(task) === date && task.completed).length,
  }));
  const periodTransactions = transactions.filter(transaction => included.has(transaction.date) && Number.isFinite(transaction.amount));
  const totalIncome = periodTransactions.filter(transaction => transaction.type === 'income').reduce((total, transaction) => total + transaction.amount, 0);
  const totalExpense = periodTransactions.filter(transaction => transaction.type === 'expense').reduce((total, transaction) => total + transaction.amount, 0);
  const standupCount = standups.filter(standup => included.has(standup.date)).length;
  // A simple explicit activity indicator, not a validated measure of productivity.
  const productivityScore = Math.round((taskCompletionRate + habitConsistency) / 2);
  return { startDate: dates[0], endDate: dates[dates.length - 1], totalTasks, completedTasks, taskCompletionRate, totalHabits, avgHabitStreak,
    recordedHabitDays, habitConsistency, estimatedTaskMinutes, categoryCounts, velocityData, totalIncome, totalExpense, standupCount, productivityScore };
}
