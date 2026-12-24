import { readToolResult, toolFailure } from '../utils/toolResults';
import { goalStatus, hasMeasurement, keyResultProgress, setMeasuredValue, toggleMilestone, withKeyResults } from '../utils/okrProgress';
import { localDay } from '../utils/workspaceDates';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { validTaskDate, workspaceItemId } from '../utils/taskManagement';
import {
  Target,
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
  TrendingUp,
  Award,
  ChevronRight,
  Filter,
  Check,
  Zap,
  Calendar,
  Layers,
  ArrowRight
} from 'lucide-react';
import { OKRGoal, OKRKeyResult, OKRMilestone, AppLanguage, TaskItem } from '../types';

interface OKRGoalsViewProps {
  okrGoals: OKRGoal[];
  tasks: TaskItem[];
  onAddGoal: (goal: OKRGoal) => void;
  onUpdateGoal: (goalId: string, update: (latest: OKRGoal) => OKRGoal) => void;
  onDeleteGoal: (id: string) => void;
  onAddTask: (task: TaskItem) => void;
  language: AppLanguage;
  isRTL: boolean;
}

export const OKRGoalsView: React.FC<OKRGoalsViewProps> = ({
  okrGoals,
  tasks,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onAddTask,
  language,
  isRTL,
}) => {
  const [toolError, setToolError] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [showAiModal, setShowAiModal] = useState(false);
  const [objectiveInput, setObjectiveInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<OKRGoal['category']>('project');
  const [quarterInput, setQuarterInput] = useState(() => { const now = new Date(); return `${now.getFullYear()} Q${Math.floor(now.getMonth() / 3) + 1}`; });
  const [isGenerating, setIsGenerating] = useState(false);
  const [deleteGoalId, setDeleteGoalId] = useState<string | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualTarget, setManualTarget] = useState('');
  const [manualUnit, setManualUnit] = useState('');
  const [manualMilestone, setManualMilestone] = useState('');
  const [manualDate, setManualDate] = useState(() => localDay());
  const [manualError, setManualError] = useState(false);
  const requestRef = useRef<AbortController | null>(null);

  const cancelGeneration = () => {
    const active = requestRef.current;
    requestRef.current = null;
    active?.abort();
    setIsGenerating(false);
    setToolError(false);
  };
  useLayoutEffect(() => {
    setIsGenerating(false);
    setToolError(false);
    return () => {
      const active = requestRef.current;
      requestRef.current = null;
      active?.abort();
    };
  }, [language]);
  const closeModal = () => {
    cancelGeneration();
    setShowAiModal(false);
    setManualError(false);
  };
  const openModal = (manual: boolean) => {
    cancelGeneration();
    setManualMode(manual);
    setManualError(false);
    setShowAiModal(true);
  };

  const saveManualGoal = () => {
    const target = Number(manualTarget);
    if (!objectiveInput.trim() || !manualTitle.trim() || !manualUnit.trim() ||
        !quarterInput.trim() || !manualTarget.trim() || !Number.isFinite(target) || target <= 0 ||
        !validTaskDate(manualDate)) {
      setManualError(true);
      return;
    }
    const id = workspaceItemId('okr');
    onAddGoal({
      id, title: objectiveInput.trim(), objective: objectiveInput.trim(), quarter: quarterInput.trim(),
      category: categoryInput, status: 'on-track', dueDate: manualDate, createdAt: localDay(),
      keyResults: [{
        id: id + '-kr-0', title: manualTitle.trim(), currentValue: 0, targetValue: target,
        unit: manualUnit.trim(), progressPercentage: 0, measurementRecorded: true,
        milestones: manualMilestone.trim() ? [{id:id+'-m-0-0',title:manualMilestone.trim(),completed:false}] : [],
      }],
    });
    closeModal();
    setObjectiveInput('');
    setManualTitle('');
    setManualTarget('');
    setManualUnit('');
    setManualMilestone('');
  };

  const handleGenerateOkr = async () => {
    if (!objectiveInput.trim() || !quarterInput.trim() || requestRef.current) return;
    const controller = new AbortController();
    requestRef.current = controller;
    setToolError(false);
    setIsGenerating(true);
    const objective = objectiveInput.trim();
    const category = categoryInput;
    const quarter = quarterInput.trim();

    try {
      const res = await fetch('/api/generate-okr-breakdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ objective, category, quarter, language }),
      });

      const data = await readToolResult(res, 'generate-okr-breakdown');
      if (requestRef.current !== controller || controller.signal.aborted) return;

      const id = workspaceItemId('okr');
      const newGoal: OKRGoal = {
        id, title: data.title, objective, quarter,
        category, status: 'on-track', dueDate: data.dueDate,
        aiStrategicAdvice: typeof data.aiStrategicAdvice === 'string' ? data.aiStrategicAdvice : '',
        createdAt: localDay(),
        keyResults: data.keyResults.map((kr: any, i: number) => ({
          id: id + '-kr-' + i, title: kr.title, currentValue: 0, targetValue: kr.targetValue,
          unit: kr.unit, progressPercentage: 0,
          milestones: kr.milestones.map((m: any,j: number)=>({id: id+'-m-'+i+'-'+j,title:m.title,completed:false}))
        })),
      };

      onAddGoal(newGoal);
      setShowAiModal(false);
      setObjectiveInput('');
    } catch {
      if (requestRef.current === controller && !controller.signal.aborted) setToolError(true);
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setIsGenerating(false);
      }
    }
  };

  const handleToggleMilestone = (goal: OKRGoal, krId: string, milestoneId: string) => {
    onUpdateGoal(goal.id, latest => withKeyResults(latest, latest.keyResults.map(kr => kr.id === krId ? toggleMilestone(kr, milestoneId) : kr)));
  };

  const handleMeasuredValue = (goal: OKRGoal, krId: string, currentValue: number) => {
    onUpdateGoal(goal.id, latest => withKeyResults(latest, latest.keyResults.map(kr => kr.id === krId ? setMeasuredValue(kr, currentValue) : kr)));
  };

  const handlePushMilestoneToTasks = (goal: OKRGoal, milestone: OKRMilestone) => {
    const source = goal.id + ':' + milestone.id;
    if (tasks.some(t => t.okrMilestoneSource === source)) return;
    onAddTask({
      id: workspaceItemId('task-okr'),
      title: '🎯 [OKR] ' + milestone.title,
      completed: false,
      priority: 'high',
      category: 'planning',
      createdAt: new Date().toISOString(),
      dueDate: milestone.dueDate || (validTaskDate(goal.dueDate) ? goal.dueDate : localDay()),
      okrMilestoneSource: source,
    });
  };

  const filteredGoals = okrGoals.filter((g) => {
    const matchCat = selectedCategory === 'all' || g.category === selectedCategory;
    const matchStatus = selectedStatus === 'all' || goalStatus(g) === selectedStatus;
    return matchCat && matchStatus;
  });

  const getStatusBadge = (status: OKRGoal['status']) => {
    switch (status) {
      case 'completed':
        return (
          <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {language === 'ug' ? 'تاماملاندى' : 'Completed'}
          </span>
        );
      case 'at-risk':
        return (
          <span className="px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 text-xs font-bold flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" />
            {language === 'ug' ? 'خەتەر بار' : 'At Risk'}
          </span>
        );
      case 'behind':
        return (
          <span className="px-2.5 py-0.5 rounded-md bg-red-500/15 text-red-600 dark:text-red-400 text-xs font-bold flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" />
            {language === 'ug' ? 'كەينىدە قالدى' : 'Behind'}
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-400 text-xs font-bold flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            {language === 'ug' ? 'تەرتىپلىك ئالغا بېسىلماقتا' : 'On Track'}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto min-w-0" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-600/15 via-orange-600/10 to-indigo-600/15 border border-amber-500/25 rounded-2xl p-6 relative overflow-hidden backdrop-blur-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 text-xs font-semibold uppercase tracking-wider mb-2 border border-amber-500/20">
              <Target className="w-3.5 h-3.5" />
              {language === 'ug' ? 'ئەقلىي نىشان باشقۇرۇش' : 'Strategic Goal Management'}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-neutral-100">
              {language === 'ug'
                ? '🎯 ئەقلىي نىشان ۋە قەدەم باسقۇچلار (Smart OKRs)'
                : language === 'tr'
                ? '🎯 Akıllı Hedefler & Yol Haritası (OKRs)'
                : language === 'ar'
                ? '🎯 الأهداف والنتائج الرئيسية الذكية (OKRs)'
                : '🎯 Smart OKRs & Goal Tracker'}
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-300 mt-1 max-w-2xl">
              {language === 'ug'
                ? 'چوڭ ئارزۇلىرىڭىزنى سۈنئىي ئىدراك ئارقىلىق ئۆلچەملىك Key Results (KRs) ۋە كۈندىلىك باسقۇچلارغا پارچىلاڭ، ئىلگىرىلەشنى دەل ۋاقتىدا باھالىڭ.'
                : 'Turn ambitious objectives into quantifiable key results and track quarterly milestone progress.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => openModal(true)} className="px-4 py-3 rounded-xl border border-amber-500 text-amber-700 dark:text-amber-300 text-xs font-semibold">{language === 'ug' ? 'قولدا نىشان قوشۇش' : 'Create goal manually'}</button>
          <button
            id="open-ai-okr-modal-btn"
            onClick={() => openModal(false)}
            className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-semibold text-xs rounded-xl shadow-md cursor-pointer transition-all transform hover:scale-[1.02] shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>{language === 'ug' ? 'AI بىلەن يېڭى OKR تۈزۈش' : 'Craft OKR with AI'}</span>
          </button></div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-neutral-800/80 border border-neutral-200/80 dark:border-neutral-700/80 rounded-xl p-3 shadow-xs">
        {/* Category Filters */}
        <div className="flex flex-wrap items-center gap-1.5 pb-1 text-xs max-w-full">
          {[
            { id: 'all', labelUg: 'ھەممىسى', labelEn: 'All' },
            { id: 'project', labelUg: '🚀 تۈر', labelEn: '🚀 Project' },
            { id: 'career', labelUg: '💼 كەسىپ', labelEn: '💼 Career' },
            { id: 'learning', labelUg: '📚 ئۆگىنىش', labelEn: '📚 Learning' },
            { id: 'health', labelUg: '💪 سالامەتلىك', labelEn: '💪 Health' },
            { id: 'finance', labelUg: '💰 مالىيە', labelEn: '💰 Finance' },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => { setSelectedCategory(cat.id); setDeleteGoalId(null); }}
              aria-pressed={selectedCategory === cat.id}
              className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-neutral-100 dark:bg-neutral-700/50 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200'
              }`}
            >
              {language === 'ug' ? cat.labelUg : cat.labelEn}
            </button>
          ))}
        </div>

        {/* Status Filters */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-neutral-400 text-[11px]">{language === 'ug' ? 'ھالىتى:' : 'Status:'}</span>
          {(['all', 'on-track', 'at-risk', 'behind', 'completed'] as const).map((st) => (
            <button
              key={st}
              onClick={() => { setSelectedStatus(st); setDeleteGoalId(null); }}
              aria-pressed={selectedStatus === st}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                selectedStatus === st
                  ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold'
                  : 'text-neutral-500 hover:text-neutral-800'
              }`}
            >
              {language === 'ug' ? ({all:'ھەممىسى','on-track':'تەرتىپلىك','at-risk':'خەتەر بار',behind:'كەينىدە قالدى',completed:'تاماملاندى'}[st]) : st.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Goals Cards List */}
      <div className="space-y-6">
        {filteredGoals.length === 0 ? (
          <div className="p-12 text-center bg-white dark:bg-neutral-800/50 border border-dashed border-neutral-300 dark:border-neutral-700 rounded-2xl">
            <Target className="w-12 h-12 mx-auto text-amber-500/40 mb-3" />
            <h3 className="text-base font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
              {language === 'ug' ? 'بۇ سەھىپىدە نىشان يوق' : 'No Goals in this Category'}
            </h3>
            <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
              {language === 'ug'
                ? 'يۇقىرىدىكى AI كۇنۇپكىسىنى چېكىپ يېڭى نىشان ۋە باسقۇچلارنى تۈزۈڭ.'
                : 'Click above to formulate a new OKR with AI guidance.'}
            </p>
          </div>
        ) : (
          filteredGoals.map((goal) => {
            // Overall goal progress
            const avgProgress =
              goal.keyResults.length > 0
                ? Math.round(
                    goal.keyResults.reduce((acc, kr) => acc + keyResultProgress(kr), 0) /
                      goal.keyResults.length
                  )
                : 0;

            return (
              <div
                key={goal.id}
                id={`okr-card-${goal.id}`}
                className="bg-white dark:bg-neutral-800/90 border border-neutral-200/80 dark:border-neutral-700/80 rounded-2xl p-4 sm:p-6 shadow-sm space-y-6 min-w-0 break-words"
              >
                {/* Top Goal Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-100 dark:border-neutral-700/60">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      {getStatusBadge(goalStatus(goal))}
                      <span className="px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-700/60 text-neutral-600 dark:text-neutral-300 text-xs font-mono">
                        {goal.quarter}
                      </span>
                      <span className="text-xs text-neutral-400 font-mono flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {goal.dueDate}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">
                      {goal.title}
                    </h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-1 leading-relaxed">
                      <strong>{language === 'ug' ? 'نىشان:' : 'Objective:'}</strong> {goal.objective}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono">
                        {avgProgress}%
                      </div>
                      <div className="text-[10px] text-neutral-400 uppercase tracking-wider font-semibold">
                        {language === 'ug' ? 'ئومۇمىي نەتىجە' : 'Overall'}
                      </div>
                    </div>
                    <button
                      onClick={() => setDeleteGoalId(goal.id)}
                      className="p-2 text-neutral-400 hover:text-red-500 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg cursor-pointer transition-colors"
                      title={language === 'ug' ? 'نىشاننى ئۆچۈرۈش' : 'Delete Goal'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {deleteGoalId === goal.id && <div className="flex flex-wrap gap-2 items-center" role="group" aria-label={language === 'ug' ? 'نىشاننى ئۆچۈرۈش' : 'Delete goal confirmation'}>
                  <p className="text-xs text-red-700 dark:text-red-300">{language === 'ug' ? 'نىشان ۋە بارلىق باسقۇچلار ئۆچۈرۈلىدۇ.' : 'This goal and its milestones will be deleted.'}</p>
                  <button onClick={() => {onDeleteGoal(goal.id);setDeleteGoalId(null);}} className="rounded-lg bg-red-700 text-white px-3 py-2 text-xs">{language === 'ug' ? 'ئۆچۈرۈشنى جەزملەشتۈرۈش' : 'Confirm delete goal'}</button>
                  <button onClick={() => setDeleteGoalId(null)} className="rounded-lg border px-3 py-2 text-xs">{language === 'ug' ? 'بىكار قىلىش' : 'Cancel'}</button>
                </div>}
                {/* Key Results Grid */}
                <div className="space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-amber-500" />
                    {language === 'ug' ? 'ئۆلچەملىك يادرولۇق نەتىجىلەر (Key Results)' : 'Key Results (KRs)'}
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {goal.keyResults.map((kr) => (
                      <div
                        key={kr.id}
                        className="p-3 sm:p-4 bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-neutral-700/80 rounded-xl space-y-3 min-w-0 break-words"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h5 className="text-xs font-bold text-neutral-800 dark:text-neutral-200 leading-snug">
                            {kr.title}
                          </h5>
                          <span className="text-xs font-bold text-amber-600 dark:text-amber-400 font-mono shrink-0">
                            {keyResultProgress(kr)}%
                          </span>
                        </div>

                        <label className="block space-y-1 text-xs text-neutral-600 dark:text-neutral-300">
                          <span>{language === 'ug' ? 'ئۆلچەنگەن ئەمەلىي قىممەت' : 'Measured current value'} ({kr.unit})</span>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              aria-label={`${language === 'ug' ? 'ئۆلچەنگەن ئەمەلىي قىممەت' : 'Measured current value'}: ${kr.title}`}
                              key={`${kr.id}-${kr.currentValue}-${hasMeasurement(kr)}`}
                              defaultValue={hasMeasurement(kr) ? kr.currentValue : ''}
                              onBlur={e => {
                                const raw = e.currentTarget.value;
                                const value = e.currentTarget.valueAsNumber;
                                if (raw.trim() && Number.isFinite(value) && value >= 0) handleMeasuredValue(goal, kr.id, value);
                                else e.currentTarget.value = hasMeasurement(kr) ? String(kr.currentValue) : '';
                              }}
                              onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                              placeholder={language === 'ug' ? 'قىممەتنى كىرگۈزۈڭ' : 'Enter value'}
                              className="min-w-0 w-28 px-2 py-1 rounded border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800"
                            />
                            <span>/ {kr.targetValue} {kr.unit}</span>
                          </div>
                        </label>
                        {!hasMeasurement(kr) && <p className="text-[11px] text-neutral-500">{language === 'ug' ? 'ھازىر باسقۇچلارنىڭ ئىلگىرىلىشىنى كۆرسىتىدۇ؛ ئەمەلىي قىممەتنى ئۆزىڭىز كىرگۈزۈڭ.' : 'Progress currently follows milestones until you enter a measured value.'}</p>}

                        {/* Progress Bar */}
                        <div className="w-full bg-neutral-200 dark:bg-neutral-700 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-amber-500 to-orange-500 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${keyResultProgress(kr)}%` }}
                          ></div>
                        </div>

                        {/* Milestones Checkboxes */}
                        {kr.milestones.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                              {language === 'ug' ? 'باسقۇچلۇق نىشانلار:' : 'Milestones:'}
                            </span>
                            {kr.milestones.map((m) => (
                              <div
                                key={m.id}
                                className="flex items-center justify-between p-1.5 bg-white dark:bg-neutral-800 rounded-lg text-xs border border-neutral-200/60 dark:border-neutral-700/60"
                              >
                                <label className="flex items-center gap-2 cursor-pointer select-none flex-1">
                                  <input
                                    type="checkbox"
                                    checked={m.completed}
                                    onChange={() => handleToggleMilestone(goal, kr.id, m.id)}
                                    className="w-3.5 h-3.5 rounded text-amber-600 focus:ring-amber-500"
                                  />
                                  <span
                                    className={`${
                                      m.completed
                                        ? 'line-through text-neutral-400 dark:text-neutral-500'
                                        : 'text-neutral-800 dark:text-neutral-200'
                                    }`}
                                  >
                                    {m.title}
                                  </span>
                                </label>

                                <button
                                  onClick={() => handlePushMilestoneToTasks(goal,m)}
                                  disabled={tasks.some(t => t.okrMilestoneSource === goal.id+':'+m.id)}
                                  className="px-2 py-0.5 bg-amber-500/10 hover:bg-amber-500 text-amber-600 hover:text-white dark:text-amber-400 dark:hover:text-white rounded text-[10px] font-medium transition-colors cursor-pointer shrink-0 flex items-center gap-1"
                                  title={language === 'ug' ? 'ۋەزىپىلەر تىزىملىكىگە قوشۇش' : 'Add to Tasks list'}
                                >
                                  {tasks.some(t => t.okrMilestoneSource === goal.id+':'+m.id) ? (
                                    <>
                                      <Check className="w-3 h-3" />
                                      <span>{language === 'ug' ? 'قوشۇلدى!' : 'Added!'}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="w-3 h-3" />
                                      <span>{language === 'ug' ? 'ۋەزىپىگە' : 'Task'}</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* AI Strategic Advice */}
                {goal.aiStrategicAdvice && (
                  <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-500/25 text-xs text-neutral-700 dark:text-neutral-300 flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-amber-800 dark:text-amber-300 block mb-0.5">
                        {language === 'ug' ? '💡 سۈنئىي ئىدراك ئىستراتېگىيىلىك مەسلىھىتى:' : '💡 AI Strategic Coaching:'}
                      </span>
                      <p className="leading-relaxed">{goal.aiStrategicAdvice}</p>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* AI OKR Formulation Modal */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div role="dialog" aria-modal="true" aria-labelledby="okr-modal-heading" onKeyDown={e=>{if(e.key==='Escape')closeModal();}} className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-2xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-700">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <h3 id="okr-modal-heading" className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                  {manualMode ? (language === 'ug' ? 'قولدا نىشان قوشۇش' : 'Create goal manually') : (language === 'ug' ? 'سۈنئىي ئىدراك بىلەن OKR تۈزۈش' : 'Craft OKR with AI Strategist')}
                </h3>
              </div>
              <button
                onClick={closeModal}
                aria-label={language === 'ug' ? 'تاقاش' : 'Close'} className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="okr-objective-input" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  {language === 'ug' ? 'ئاساسىي ئارزۇ ياكى نىشانىڭىز (Objective):' : 'Your Big Dream or Objective:'}
                </label>
                <textarea
                  id="okr-objective-input"
                  value={objectiveInput}
                  onChange={(e) => {cancelGeneration(); setObjectiveInput(e.target.value);}}
                  maxLength={2000}
                  autoFocus
                  rows={3}
                  placeholder={
                    language === 'ug'
                      ? 'مەسىلەن: "3 ئاي ئىچىدە كۆپ ئىقتىدارلىق ئەپنى پۈتتۈرۈپ 1,000 كىشىگە يەتكۈزۈش ۋە تۇنجى كىرىم يارىتىش"'
                      : 'e.g., Launch multi-tool app and acquire first 1,000 active users...'
                  }
                  className="w-full text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl p-3 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {language === 'ug' ? 'سەھىپە:' : 'Category:'}
                  </label>
                  <select
                    value={categoryInput}
                    onChange={(e) => {cancelGeneration();setCategoryInput(e.target.value as OKRGoal['category']);}}
                    aria-label={language === 'ug' ? 'سەھىپە' : 'Category'}
                    className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl p-2.5 text-neutral-900 dark:text-neutral-100"
                  >
                    <option value="project">{language === 'ug' ? '🚀 تۈر (Project)' : 'Project'}</option>
                    <option value="career">{language === 'ug' ? '💼 كەسىپ (Career)' : 'Career'}</option>
                    <option value="learning">{language === 'ug' ? '📚 ئۆگىنىش (Learning)' : 'Learning'}</option>
                    <option value="health">{language === 'ug' ? '💪 سالامەتلىك (Health)' : 'Health'}</option>
                    <option value="finance">{language === 'ug' ? '💰 مالىيە (Finance)' : 'Finance'}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    {language === 'ug' ? 'دەۋرىيلىك:' : 'Timeframe:'}
                  </label>
                  <input
                    type="text"
                    value={quarterInput}
                    onChange={(e) => {cancelGeneration();setQuarterInput(e.target.value);}}
                    maxLength={80}
                    aria-label={language === 'ug' ? 'دەۋر' : 'Timeframe'}
                    placeholder="2026 Q3-Q4"
                    className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl p-2.5 text-neutral-900 dark:text-neutral-100"
                  />
                </div>
              </div>
            </div>

            {manualMode ? <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="block sm:col-span-2">{language === 'ug' ? 'ئۆلچەملىك نەتىجە' : 'Key result'}<input value={manualTitle} onChange={e=>setManualTitle(e.target.value)} maxLength={200} className="mt-1 w-full rounded-lg border p-2 bg-transparent" /></label>
              <label>{language === 'ug' ? 'نىشان قىممىتى' : 'Target value'}<input type="number" min="0" step="any" value={manualTarget} onChange={e=>setManualTarget(e.target.value)} className="mt-1 w-full rounded-lg border p-2 bg-transparent" /></label>
              <label>{language === 'ug' ? 'ئۆلچەم بىرلىكى' : 'Unit'}<input value={manualUnit} onChange={e=>setManualUnit(e.target.value)} maxLength={40} className="mt-1 w-full rounded-lg border p-2 bg-transparent" /></label>
              <label>{language === 'ug' ? 'تاماملاش كۈنى' : 'Due date'}<input type="date" value={manualDate} onChange={e=>setManualDate(e.target.value)} className="mt-1 w-full rounded-lg border p-2 bg-transparent" /></label>
              <label>{language === 'ug' ? 'باسقۇچ (ئىختىيارىي)' : 'Milestone (optional)'}<input value={manualMilestone} onChange={e=>setManualMilestone(e.target.value)} maxLength={200} className="mt-1 w-full rounded-lg border p-2 bg-transparent" /></label>
              {manualError && <p role="alert" className="text-red-700 sm:col-span-2">{language === 'ug' ? 'نىشان، نەتىجە، مۇسبەت قىممەت، بىرلىك ۋە توغرا كۈننى كىرگۈزۈڭ.' : 'Enter an objective, result, positive target, unit and valid date.'}</p>}
            </div> : <p className="text-xs text-neutral-500">{language === 'ug' ? 'AI غا نىشان، سەھىپە ۋە ۋاقىت ئەۋەتىلىدۇ؛ مەخپىي ئۇچۇر كىرگۈزمەڭ.' : 'AI receives the objective, category and timeframe. Avoid confidential information.'}</p>}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-neutral-200 dark:border-neutral-700">
              <button
                onClick={closeModal}
                className="px-4 py-2 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl cursor-pointer"
              >
                {language === 'ug' ? 'بىكار قىلىش' : 'Cancel'}
              </button>
              {toolError && <p role="alert" className="text-red-700 text-xs">{toolFailure[language]}</p>}
              {manualMode ? <button type="button" onClick={saveManualGoal} className="rounded-xl bg-amber-700 text-white px-5 py-2 text-xs font-semibold">{language === 'ug' ? 'نىشاننى ساقلاش' : 'Save goal'}</button> :
              <button
                id="submit-generate-okr-btn"
                onClick={handleGenerateOkr}
                disabled={isGenerating || !objectiveInput.trim() || !quarterInput.trim()}
                className="px-5 py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-semibold text-xs rounded-xl shadow-md cursor-pointer transition-all disabled:opacity-50 flex items-center gap-2"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
                <span>{isGenerating ? (language === 'ug' ? 'تۈزۈلۈۋاتىدۇ...' : 'Generating...') : (language === 'ug' ? 'OKR نى گېنېراتسىيە قىلىش' : 'Generate OKR')}</span>
              </button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
