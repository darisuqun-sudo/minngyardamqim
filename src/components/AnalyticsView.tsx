import React, { useLayoutEffect, useRef, useState } from 'react';
import { summarizeAnalyticsRecords } from '../utils/analyticsRecords';
import {
  TrendingUp,
  Award,
  Sparkles,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Zap,
  Target,
  ArrowUpRight,
  RefreshCw,
  PieChart as PieIcon,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  AreaChart,
  Area,
  CartesianGrid,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import {
  TaskItem,
  CalendarEvent,
  HabitItem,
  FinanceTransaction,
  DailyStandupRecord,
  AnalyticsReport,
  AppLanguage,
} from '../types';

interface AnalyticsViewProps {
  tasks: TaskItem[];
  events: CalendarEvent[];
  habits: HabitItem[];
  transactions: FinanceTransaction[];
  standupRecords: DailyStandupRecord[];
  language: AppLanguage;
  isRTL: boolean;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  tasks,
  events,
  habits,
  transactions,
  standupRecords,
  language,
  isRTL,
}) => {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [aiReport, setAiReport] = useState<AnalyticsReport | null>(null);

  const [auditError, setAuditError] = useState(false);
  const [includeFinance, setIncludeFinance] = useState(false);
  const activeAudit = useRef<AbortController | null>(null);
  const { startDate, endDate, totalTasks, completedTasks, taskCompletionRate, totalHabits, avgHabitStreak,
    recordedHabitDays, expectedHabitDays, habitConsistency, estimatedTaskMinutes, categoryCounts, velocityData,
    totalIncome, totalExpense, standupCount, productivityScore } =
      summarizeAnalyticsRecords(tasks, habits, transactions, standupRecords, period);

  const pieColors = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4'];
  const categoryData = Object.entries(categoryCounts).map(([cat, count], idx) => ({
    name: cat,
    value: count,
    color: pieColors[idx % pieColors.length],
  }));

  const metrics = {
    totalTasks, completedTasks, taskCompletionRate, estimatedTaskMinutes,
    recordedHabitDays, expectedHabitDays, focusTimeMeasured: false,
    totalHabits, avgHabitStreak, habitConsistency, standupCount,
    ...(includeFinance ? { totalIncome, totalExpense } : {}),
  };
  const snapshotKey = JSON.stringify({ period, language, startDate, endDate, metrics, categoryCounts, includeFinance });
  useLayoutEffect(() => {
    activeAudit.current?.abort();
    activeAudit.current = null;
    setIsLoadingAi(false);
    setAuditError(false);
    setAiReport(null);
    return () => { activeAudit.current?.abort(); activeAudit.current = null; };
  }, [snapshotKey]);

  const handleGenerateAiAudit = async () => {
    if (activeAudit.current) return;
    const controller = new AbortController();
    activeAudit.current = controller;
    const isCurrent = () => activeAudit.current === controller && !controller.signal.aborted;
    setIsLoadingAi(true);
    setAuditError(false);
    try {
      const res = await fetch('/api/generate-analytics-insights', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period,
          language,
          includeFinance,
          metrics,
        }),
      });

      if (!res.ok) throw new Error('Failed to generate insights');
      const data = await res.json();
      if (!isCurrent()) return;
      if (!data || 'error' in data || typeof data.productivityScore !== 'number' || !Number.isFinite(data.productivityScore) || data.productivityScore < 0 || data.productivityScore > 100
        || typeof data.insightsMarkdown !== 'string' || !data.insightsMarkdown.trim()
        || ![data.strengths, data.opportunities, data.recommendations].every(list => Array.isArray(list) && list.every((item: unknown) => typeof item === 'string'))) {
        throw new Error('Invalid AI report');
      }

      const newReport: AnalyticsReport = {
        id: `report-${Date.now()}`,
        period,
        startDate,
        endDate,
        productivityScore: data.productivityScore,
        tasksCompleted: completedTasks,
        tasksCompletionRate: taskCompletionRate,
        focusMinutesTotal: 0, // Actual focus time is not recorded by this view.
        habitConsistencyScore: habitConsistency,
        topCategory: Object.keys(categoryCounts).sort((a, b) => categoryCounts[b] - categoryCounts[a])[0] || '',
        insightsMarkdown: data.insightsMarkdown || '',
        strengths: data.strengths || [],
        opportunities: data.opportunities || [],
        recommendations: data.recommendations || [],
        generatedAt: new Date().toISOString(),
      };

      setAiReport(newReport);
    } catch {
      if (isCurrent()) setAuditError(true);
    } finally {
      if (isCurrent()) { activeAudit.current = null; setIsLoadingAi(false); }
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-600/15 via-indigo-600/10 to-purple-600/15 border border-indigo-500/25 rounded-2xl p-6 relative overflow-hidden backdrop-blur-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-2 border border-indigo-500/20">
              <BarChart3 className="w-3.5 h-3.5" />
              {language === 'ug' ? 'ئۈنۈم تەھلىلى ۋە ئىستاتىستىكا' : 'Productivity Telemetry'}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-neutral-100">
              {language === 'ug'
                ? '📊 ھەپتىلىك ۋە ئايلىق ئەقلىي ئۈنۈم ئانالىزى'
                : language === 'tr'
                ? '📊 Haftalık ve Aylık Performans Analitiği'
                : language === 'ar'
                ? '📊 تحليلات الأداء والإنتاجية الشاملة'
                : '📊 Weekly & Monthly Performance Analytics'}
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-300 mt-1 max-w-2xl">
              {language === 'ug'
                ? 'ۋەزىپە پۈتتۈرۈش نىسبىتى، مۆلچەرلەنگەن ۋەزىپە ۋاقتى، ئادەت ئىنتىزامى ۋە سۈنئىي ئىدراك ئىستراتېگىيىلىك مەسلىھەتلىرى بىر جايدا.'
                : 'Track task completion, estimated task time, recorded habit streaks, and generate AI strategic audits.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Period Selector */}
            <div className="flex items-center p-1 bg-white/80 dark:bg-neutral-800/80 border border-neutral-200 dark:border-neutral-700 rounded-xl">
              <button
                id="analytics-period-week-btn"
                onClick={() => setPeriod('week')}
                aria-pressed={period === 'week'}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  period === 'week'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900'
                }`}
              >
                {language === 'ug' ? 'ئۆتكەن 7 كۈن' : 'Last 7 days'}
              </button>
              <button
                id="analytics-period-month-btn"
                onClick={() => setPeriod('month')}
                aria-pressed={period === 'month'}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  period === 'month'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900'
                }`}
              >
                {language === 'ug' ? 'ئۆتكەن 30 كۈن' : 'Last 30 days'}
              </button>
            </div>

            {/* AI Audit Button */}
            <button
              id="generate-ai-audit-btn"
              onClick={handleGenerateAiAudit}
              disabled={isLoadingAi}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-semibold rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              <Sparkles className={`w-4 h-4 ${isLoadingAi ? 'animate-spin' : ''}`} />
              <span>{isLoadingAi ? (language === 'ug' ? 'تەھلىل قىلىنىۋاتىدۇ...' : 'Analyzing...') : (language === 'ug' ? 'AI بىلەن باھالاش' : 'AI Strategic Audit')}</span>
            </button>
          </div>
        </div>
        <div className="mt-4 text-xs text-neutral-700 dark:text-neutral-200 space-y-2">
          <p>{language === 'ug' ? 'AI تەھلىلى ئۈچۈن پەقەت جەمئىي سانلىق كۆرسەتكۈچلەر Google Gemini غا يوللىنىدۇ؛ ۋەزىپە ياكى خاتىرىلەرنىڭ تېكىستى يوللانمايدۇ. مالىيە سانلىرى سۈكۈتتىكى ھالەتتە يوللانمايدۇ.' : 'The AI audit sends summary counts to Google Gemini, not task titles or notes. Financial totals are excluded by default.'}{' '}
            <a href="/privacy.html" target="_blank" rel="noopener noreferrer" className="underline">{language === 'ug' ? 'مەخپىيەتلىك' : 'Privacy'}</a>
          </p>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={includeFinance} onChange={e => setIncludeFinance(e.target.checked)} className="accent-indigo-600" />
            {language === 'ug' ? 'جەمئىي كىرىم ۋە چىقىم سوممىسىنىمۇ AI تەھلىلىگە قوشۇش' : 'Include total income and expense in the AI audit'}
          </label>
        </div>
      </div>

      {auditError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{language === 'ug' ? 'AI دوكلاتى ئېلىنمىدى. تۆۋەندىكى سانلار پەقەت ساقلانغان ئەمەلىي خاتىرىلەردىن ھېسابلاندى.' : 'AI report unavailable. The metrics below are calculated from saved records only.'}</p>}
      {/* Top 4 KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Productivity Score */}
        <div className="bg-white dark:bg-neutral-800/90 border border-neutral-200/80 dark:border-neutral-700/80 rounded-2xl p-5 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              {language === 'ug' ? 'پائالىيەت كۆرسەتكۈچى (مۆلچەر)' : 'Activity indicator (estimate)'}
            </span>
            <span className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Zap className="w-5 h-5" />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-neutral-900 dark:text-neutral-100 font-mono">
              {totalTasks || expectedHabitDays ? productivityScore : '—'}
            </span>

          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2">{language === 'ug'
            ? 'ۋەزىپە ۋە ئادەت نىسبىتىنىڭ ئوتتۇرىچە كۆرسەتكۈچى؛ ئەمەلىي ئۈنۈم ئۆلچىمى ئەمەس.'
            : 'Average of available task and habit completion rates; not a measured productivity score.'}</p>
          <div className="w-full bg-neutral-100 dark:bg-neutral-700 rounded-full h-1.5 mt-3 overflow-hidden">
            <div
              className="bg-gradient-to-r from-indigo-500 to-purple-500 h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${productivityScore}%` }}
            ></div>
          </div>
        </div>

        {/* Metric 2: Tasks Completed */}
        <div className="bg-white dark:bg-neutral-800/90 border border-neutral-200/80 dark:border-neutral-700/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              {language === 'ug' ? 'تاماملانغان ۋەزىپە' : 'Tasks Completed'}
            </span>
            <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-neutral-900 dark:text-neutral-100 font-mono">
              {completedTasks}
            </span>
            <span className="text-xs text-neutral-500 font-mono">/ {totalTasks} ({taskCompletionRate}%)</span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2">
            {language === 'ug' ? 'تاللانغان مەزگىلدە قۇرۇلغان ۋەزىپىلەرنىڭ ھازىرقى ھالىتى' : 'Current status of tasks created in this period'}
          </p>
        </div>

        {/* Metric 3: Focus Minutes */}
        <div className="bg-white dark:bg-neutral-800/90 border border-neutral-200/80 dark:border-neutral-700/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              {language === 'ug' ? 'مۆلچەرلەنگەن ۋەزىپە ۋاقتى' : 'Estimated task time'}
            </span>
            <span className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Clock className="w-5 h-5" />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-neutral-900 dark:text-neutral-100 font-mono">
              {Math.floor(estimatedTaskMinutes / 60)}h {estimatedTaskMinutes % 60}m
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2">
            {language === 'ug' ? 'تاماملانغان ۋەزىپىلەرنىڭ مۆلچەرى؛ ئەمەلىي ۋاقىت ئەمەس' : 'Completed-task estimates, not measured time'}
          </p>
        </div>

        {/* Metric 4: Habit Consistency */}
        <div className="bg-white dark:bg-neutral-800/90 border border-neutral-200/80 dark:border-neutral-700/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              {language === 'ug' ? 'خاتىرىلەنگەن ئادەت كۈنلىرى' : 'Recorded habit-days'}
            </span>
            <span className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
              <Target className="w-5 h-5" />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-neutral-900 dark:text-neutral-100 font-mono">
              {habitConsistency}%
            </span>
            <span className="text-xs text-purple-600 dark:text-purple-400 font-semibold">
              {avgHabitStreak} {language === 'ug' ? 'كۈنلۈك رېكورت' : 'avg streak'}
            </span>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2">
            {language === 'ug' ? 'بەلگىلەنگەن ئادەت كۈنلىرى ئىچىدىكى خاتىرىلەنگەن نىسبەت (خىزمەت كۈنلۈك ئادەتتە ھەپتە ئاخىرى ھېسابلانمايدۇ)' : 'Share of expected habit-days completed (weekday habits exclude weekends)'}
          </p>
        </div>
      </div>

      {/* Visual Analytics Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Chart: Task & Focus Velocity (8 cols) */}
        <div className="lg:col-span-8 bg-white dark:bg-neutral-800/90 border border-neutral-200/80 dark:border-neutral-700/80 rounded-2xl p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between mb-6 gap-2">
            <div>
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                {language === 'ug' ? '📈 قۇرۇلغان ۋەزىپىلەر' : 'Tasks by creation date'}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                {language === 'ug' ? 'قۇرۇلغان كۈن ۋە ھازىرقى تاماملىنىش ھالىتى' : 'Creation date and current completion status'}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                <span className="w-2.5 h-2.5 rounded-sm bg-indigo-600"></span>
                {language === 'ug' ? 'تاماملانغان' : 'Completed'}
              </span>
              <span className="flex items-center gap-1 text-purple-500">
                <span className="w-2.5 h-2.5 rounded-sm bg-purple-500"></span>
                {language === 'ug' ? 'قۇرۇلغان' : 'Created'}
              </span>
            </div>
          </div>

          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={velocityData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="#888888" />
                <YAxis tick={{ fontSize: 12 }} stroke="#888888" allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(23, 23, 23, 0.95)',
                    borderColor: '#404040',
                    borderRadius: '12px',
                    color: '#ffffff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="completed" fill="#6366f1" radius={[6, 6, 0, 0]} name={language === 'ug' ? 'تاماملانغان' : 'Completed'} />
                <Bar dataKey="planned" fill="#c084fc" radius={[6, 6, 0, 0]} name={language === 'ug' ? 'قۇرۇلغان' : 'Created'} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Chart: Category Distribution (4 cols) */}
        <div className="lg:col-span-4 bg-white dark:bg-neutral-800/90 border border-neutral-200/80 dark:border-neutral-700/80 rounded-2xl p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100 mb-1">
              {language === 'ug' ? '🎯 تۈر بۆلۈنۈشى (Distribution)' : 'Category Allocation'}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">
              {language === 'ug' ? 'ۋەزىپىلەرنىڭ كاتېگورىيە بويىچە نىسبىتى' : 'Task distribution across project domains'}
            </p>

            <div className="h-[200px] w-full">
              {categoryData.length === 0 ? <p className="text-sm text-neutral-500">{language === 'ug' ? 'بۇ مەزگىلدە ۋەزىپە يوق.' : 'No tasks in this period.'}</p> : <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgba(23, 23, 23, 0.95)',
                      borderColor: '#404040',
                      borderRadius: '12px',
                      color: '#ffffff',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-700/60">
            {categoryData.map((item, idx) => (
              <div key={idx} className="flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }}></span>
                <span className="capitalize">{item.name}:</span>
                <span className="font-mono font-semibold">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* AI Strategic SWOT & Recommendations Report */}
      {aiReport && (
        <div className="bg-white dark:bg-neutral-800/90 border border-indigo-500/30 dark:border-indigo-500/40 rounded-2xl p-6 shadow-md space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-neutral-200 dark:border-neutral-700">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <Sparkles className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
                  {language === 'ug' ? '🧠 سۈنئىي ئىدراك ئىستراتېگىيىلىك ئۈنۈم دوكلاتى' : 'AI Executive Productivity Audit'}
                </h3>
                <span className="text-xs text-neutral-400">
                  {language === 'ug' ? 'دەۋر:' : 'Period:'} {aiReport.startDate} ~ {aiReport.endDate}
                </span>
              </div>
            </div>

            <div className="px-3.5 py-1.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-bold font-mono">
              {language === 'ug' ? 'AI مۆلچەرى' : 'AI estimate'}: {aiReport.productivityScore}/100
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Strengths */}
            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-500/20 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                {language === 'ug' ? 'كۈچلۈك تەرەپلەر ۋە مۇۋەپپەقىيەتلەر' : 'Demonstrated Strengths'}
              </h4>
              <ul className="space-y-1.5 text-xs text-neutral-700 dark:text-neutral-300">
                {aiReport.strengths.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-emerald-500 font-bold">•</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Opportunities */}
            <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-500/20 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                <Target className="w-4 h-4" />
                {language === 'ug' ? 'تەرەققىيات پۇرسەتلىرى ۋە يۈكسىلىش' : 'Growth Opportunities'}
              </h4>
              <ul className="space-y-1.5 text-xs text-neutral-700 dark:text-neutral-300">
                {aiReport.opportunities.map((o, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-amber-500 font-bold">•</span>
                    <span>{o}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Strategic Recommendations */}
          {aiReport.recommendations.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                <Zap className="w-4 h-4" />
                {language === 'ug' ? '3 چوڭ ئەڭ يۇقىرى قىممەت يارىتىش تەۋسىيەسى' : '3 High-Leverage Strategic Directives'}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {aiReport.recommendations.map((rec, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-neutral-700/80 rounded-xl text-xs text-neutral-800 dark:text-neutral-200 flex flex-col justify-between"
                  >
                    <div className="flex items-center gap-2 mb-2 font-bold text-indigo-600 dark:text-indigo-400">
                      <span className="w-5 h-5 rounded-full bg-indigo-500/20 flex items-center justify-center text-[11px]">
                        {idx + 1}
                      </span>
                      <span>{language === 'ug' ? `تەۋسىيە #${idx + 1}` : `Directive #${idx + 1}`}</span>
                    </div>
                    <p className="leading-relaxed">{rec}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Markdown In-depth analysis */}
          {aiReport.insightsMarkdown && (
            <div className="p-4 bg-neutral-50 dark:bg-neutral-900/40 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs leading-relaxed text-neutral-700 dark:text-neutral-300 font-sans whitespace-pre-wrap [overflow-wrap:anywhere]">
              {aiReport.insightsMarkdown}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
