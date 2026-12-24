import { localDay, recordedHabitStreak } from '../utils/workspaceDates';
import { readToolResult, toolFailure } from '../utils/toolResults';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { summarizeFinance, usdFromCents, parseUsdAmount, financeCategories } from '../utils/financeSummary';
import confetti from 'canvas-confetti';
import {
  Flame,
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Sparkles,
  CheckCircle2,
  Trash2,
  PieChart,
  Calendar,
  Zap,
  Target,
  ArrowUpRight,
  ArrowDownLeft,
} from 'lucide-react';
import { AppLanguage, HabitItem, FinanceTransaction, BudgetGoal } from '../types';
import { TRANSLATIONS } from '../data/translations';

interface HabitsAndFinanceViewProps {
  lang: AppLanguage;
  habits: HabitItem[];
  transactions: FinanceTransaction[];
  budgetGoals: BudgetGoal[];
  onToggleHabitToday: (id: string) => void;
  onAddHabit: (habit: Omit<HabitItem, 'id' | 'streak' | 'bestStreak' | 'completedDates'>) => void;
  onDeleteHabit: (id: string) => void;
  onAddTransaction: (tx: Omit<FinanceTransaction, 'id'>) => void;
  onDeleteTransaction: (id: string) => void;
  onSaveBudgetGoal: (goal: BudgetGoal) => void;
  onDeleteBudgetGoal: (id:string) => void;
}

export const HabitsAndFinanceView: React.FC<HabitsAndFinanceViewProps> = ({
  lang,
  habits,
  transactions,
  budgetGoals,
  onToggleHabitToday,
  onAddHabit,
  onDeleteHabit,
  onAddTransaction,
  onDeleteTransaction,
  onSaveBudgetGoal,
  onDeleteBudgetGoal,
}) => {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const isRTL = lang === 'ug' || lang === 'ar';

  const [toolError, setToolError] = useState(false);
  const [activeTab, setActiveTab] = useState<'habits' | 'finance'>('habits');
  const [showAddHabitModal, setShowAddHabitModal] = useState(false);
  const [showAddTxModal, setShowAddTxModal] = useState(false);

  // New Habit Form
  const [habitTitle, setHabitTitle] = useState('');
  const [habitCategory, setHabitCategory] = useState<HabitItem['category']>('coding');
  const [habitColor, setHabitColor] = useState('#6366f1');

  // New Transaction Form
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txError, setTxError] = useState<'title' | 'amount' | null>(null);
  const txMessages = {
    ug: { title: 'سودا خاتىرىسىنىڭ نامىنى كىرگۈزۈڭ.', amount: 'كەم دېگەندە 0.01 دوللار، ئەڭ كۆپ بولغاندا ئىككى ئونلۇق خانىلىق توغرا سومما كىرگۈزۈڭ.' },
    en: { title: 'Enter a transaction title.', amount: 'Enter a valid amount of at least $0.01 with no more than two decimal places.' },
    tr: { title: 'İşlem için bir başlık girin.', amount: 'En az 0,01 dolar ve en fazla iki ondalık basamak içeren geçerli bir tutar girin.' },
    ar: { title: 'أدخل عنوان المعاملة.', amount: 'أدخل مبلغًا صالحًا لا يقل عن 0.01 دولار وبحد أقصى منزلتين عشريتين.' },
  }[lang];
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txCategory, setTxCategory] = useState<FinanceTransaction['category']>('software');
  const [txNote, setTxNote] = useState('');
  const [pendingDelete, setPendingDelete] = useState<{kind:'habit'|'transaction'|'budget';id:string}|null>(null);
  const [budgetDraft,setBudgetDraft]=useState<{id:string|null;category:string;amount:string}|null>(null);
  const [budgetError,setBudgetError]=useState<'amount'|'duplicate'|null>(null);

  // AI Financial Advisor State
  const [isAdvising, setIsAdvising] = useState(false);
  const [adviceResult, setAdviceResult] = useState<{ advice: string; tips: string[] } | null>(null);

  const [todayStr,setTodayStr] = useState(localDay);
  useEffect(() => {
    const refresh = () => setTodayStr(localDay());
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',refresh);
    return () => {clearInterval(interval);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};
  },[]);
  const summary = useMemo(() => summarizeFinance(transactions,budgetGoals,todayStr),[transactions,budgetGoals,todayStr]);
  const adviceRef = useRef<AbortController|null>(null);
  const cancelAdvice = () => {
    adviceRef.current?.abort();adviceRef.current=null;
    setIsAdvising(false);setAdviceResult(null);setToolError(false);
  };
  useEffect(() => {
    cancelAdvice();
    return () => {adviceRef.current?.abort();adviceRef.current=null;};
  },[transactions,budgetGoals,lang,activeTab,summary.month]);
  const labels = lang==='ug' ? {
    active:'كۈندىلىك ئادەتلەر', days:'كۈن', done:'بۈگۈن تاماملاندى', mark:'تاماملاندى دەپ بەلگىلەش', category:'تۈرى', color:'رەڭ', cancel:'بىكار قىلىش', delete:'ئۆچۈرۈش', confirm:'ئۆچۈرۈشنى تەستىقلاش', ledger:'كىرىم-چىقىم خاتىرىلىرى', all:'بارلىق خاتىرىلەرنىڭ جەمئىي سوممىسى (USD)', title:'خاتىرە نامى', type:'تۈرى', amount:'سومما ($)', save:'خاتىرىنى ساقلاش', note:'ئىزاھات (ئىختىيارىي)', advice:'AI خامچوت تەكلىپى', privacy:'AI تەھلىلى ئۈچۈن پەقەت تۈر بويىچە جەمئىي سومما ۋە خامچوت مىقدارى Gemini غا يوللىنىدۇ؛ شەخسىي نام، ئىزاھات، چېسلا ۋە ID يوللانمايدۇ. بۇ كەسپىي مالىيە مەسلىھەتى ئەمەس.', emptyHabit:'تېخى ئادەت قوشۇلمىدى.', emptyLedger:'تېخى كىرىم-چىقىم خاتىرىسى يوق.', invalid:'ئىناۋەتسىز كونا سوممىلار جەمئىي ھېساباتقا قوشۇلمىدى.', confirmText:'بۇ خاتىرىنى مەڭگۈ ئۆچۈرەمسىز؟',budgetTitle:'ئايلىق خامچوت',saveBudget:'خامچوتنى ساقلاش',addBudget:'خامچوت قوشۇش',editBudget:'خامچوتنى تەھرىرلەش',limit:'ئايلىق چېكى ($)',spent:'مۇشۇ ئايدىكى چىقىم',left:'قالدۇق',over:'ئېشىپ كەتتى',noGoals:'تېخى ئايلىق خامچوت قوشۇلمىدى.',duplicate:'بۇ تۈردە خامچوت بار.',invalidGoal:'كونا ئىناۋەتسىز خامچوت؛ تەھرىرلەڭ.',budgetInfo:'چىقىم ھەر ئايدا ئۆز خاتىرىلىرىڭىزدىن قايتا ھېسابلىنىدۇ. كىرىم ۋە بۇرۇنقى ئاي چىقىمى ھېسابلانمايدۇ.'
  } : {
    active:'Active Streak Habits',days:'days',done:'Done Today',mark:'Mark Done',category:'Category',color:'Color Accent',cancel:'Cancel',delete:'Delete',confirm:'Confirm delete',ledger:'Recent Transactions',all:'Totals for all recorded transactions (USD)',title:'Description / Title',type:'Type',amount:'Amount ($)',save:'Save Transaction',note:'Note (optional)',advice:'AI Budget Advice:',privacy:'Only category totals and budget amounts are sent to Google Gemini. Individual titles, notes, dates and IDs are not sent. These are general budgeting tips, not professional financial advice.',emptyHabit:'No habits added yet.',emptyLedger:'No transactions recorded yet.',invalid:'Invalid older amounts were excluded from totals.',confirmText:'Permanently delete this record?',budgetTitle:'Monthly budgets',saveBudget:'Save budget',addBudget:'Add budget',editBudget:'Edit budget',limit:'Monthly limit ($)',spent:'Spent this month',left:'Remaining',over:'Over budget',noGoals:'No monthly budgets yet.',duplicate:'A budget already exists for this category.',invalidGoal:'Invalid older budget. Edit its amount.',budgetInfo:'Spending is recalculated from this month’s expense records. Income and previous months are excluded.'
  };
  const categoryLabels: Record<string,string> = lang==='ug'?{coding:'كود ۋە تېخنىكا',learning:'ئۆگىنىش',focus:'زېھنىنى مەركەزلەشتۈرۈش',health:'ساغلاملىق',mindset:'پىكىر ۋە خاتىرە',software:'يۇمشاق دېتال',freelance:'ئەركىن كەسپ',salary:'مائاش',living:'تۇرمۇش خىراجىتى',food:'يېمەكلىك',other:'باشقا'}:{};
  const categoryLabel = (category:string) => categoryLabels[category] || category;
  const confirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.kind==='habit') onDeleteHabit(pendingDelete.id);
    else if(pendingDelete.kind==='transaction') onDeleteTransaction(pendingDelete.id);
    else onDeleteBudgetGoal(pendingDelete.id);
    setPendingDelete(null);
  };

  const handleHabitToggle = (id: string) => {
    onToggleHabitToday(id);
    if (habits.find(h=>h.id===id)?.completedDates.includes(localDay()) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    confetti({
      particleCount: 40,
      spread: 60,
      origin: { y: 0.8 },
      colors: ['#6366f1', '#10b981', '#f59e0b', '#ec4899'],
    });
  };

  const handleCreateHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitTitle.trim()) return;

    onAddHabit({
      title: habitTitle.trim(),
      frequency: 'daily',
      category: habitCategory,
      icon: 'sparkles',
      color: habitColor,
    });

    setHabitTitle('');
    setShowAddHabitModal(false);
  };

  const handleCreateTx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!txTitle.trim()) {
      setTxError('title');
      return;
    }
    // Shared exact decimal parser for transactions and budget limits.
    const amount=parseUsdAmount(txAmount);
    if(amount===null){setTxError('amount');return;}

    onAddTransaction({
      title: txTitle.trim(),
      amount,
      type: txType,
      category: txCategory,
      date: localDay(),
      note: txNote,
    });

    setTxTitle('');
    setTxAmount('');
    setTxError(null);
    setTxNote('');
    setShowAddTxModal(false);
  };

  const openBudget=(goal?:BudgetGoal)=>{
    setBudgetError(null);
    setBudgetDraft(goal?{id:goal.id,category:goal.category,amount:String(goal.monthlyLimit)}:{id:null,category:financeCategories.find(c=>!budgetGoals.some(g=>g.category===c))||'other',amount:''});
  };
  const saveBudget=(e:React.FormEvent)=>{
    e.preventDefault();if(!budgetDraft)return;
    const amount=parseUsdAmount(budgetDraft.amount);
    if(amount===null){setBudgetError('amount');return;}
    const old=budgetGoals.find(g=>g.id===budgetDraft.id);
    if(budgetGoals.some(g=>g.id!==budgetDraft.id&&g.category===budgetDraft.category)&&old?.category!==budgetDraft.category){setBudgetError('duplicate');return;}
    onSaveBudgetGoal(old?{...old,category:budgetDraft.category,monthlyLimit:amount}:{id:`budget-${crypto.randomUUID()}`,category:budgetDraft.category,monthlyLimit:amount,spent:0});
    setBudgetDraft(null);setBudgetError(null);
  };

  const handleGetAiAdvice = async () => {
    if (adviceRef.current || summary.invalid || summary.request.transactions.length===0) return;
    const controller = new AbortController();
    adviceRef.current = controller;
    setToolError(false);
    setAdviceResult(null);
    setIsAdvising(true);
    try {
      const res = await fetch('/api/finance-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({...summary.request,language:lang}),
      });
      const data = await readToolResult(res, 'finance-advisor');
      if (!controller.signal.aborted && adviceRef.current===controller) setAdviceResult({ advice: data.advice, tips: Array.isArray(data.actionableTips) ? data.actionableTips.filter((x:unknown)=>typeof x==='string') : [] });
    } catch {
      if (!controller.signal.aborted && adviceRef.current===controller) setToolError(true);
    } finally {
      if(adviceRef.current===controller){ adviceRef.current=null;setIsAdvising(false); }
    }
  };

  return (
    <div id="habits-finance-container" className="space-y-6 pb-12">
      {toolError && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 text-red-800 p-3 text-sm">{toolFailure[lang]}</p>}
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Flame className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {t.habitsAndFinanceTitle}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {t.habitsAndFinanceDesc}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <button
            onClick={() => setActiveTab('habits')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'habits'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Flame className="w-4 h-4 text-amber-500" />
            <span>{t.dailyHabitsTab}</span>
          </button>
          <button
            onClick={() => setActiveTab('finance')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'finance'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Wallet className="w-4 h-4 text-emerald-500" />
            <span>{t.financeBudgetTab}</span>
          </button>
        </div>
      </div>

      {/* Tab 1: Daily Habits Tracker */}
      {activeTab === 'habits' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="w-5 h-5 text-amber-500" />
              <span>{labels.active}</span>
            </h2>

            <button
              onClick={() => setShowAddHabitModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addHabit}</span>
            </button>
          </div>

          {habits.length===0 && <p className="text-sm text-slate-500">{labels.emptyHabit}</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {habits.map((habit) => {
              const isCompletedToday = habit.completedDates.includes(todayStr);
              const {streak,bestStreak} = recordedHabitStreak(habit.completedDates,todayStr,habit.frequency);
              return (
                <div
                  key={habit.id}
                  style={{ borderInlineStartColor: habit.color }}
                  className={`p-5 rounded-3xl bg-white dark:bg-slate-900 border-y border-e border-slate-200 dark:border-slate-800 border-s-4 shadow-sm space-y-4 transition-all ${
                    isCompletedToday ? 'bg-amber-50/20' : ''
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="space-y-1 min-w-0 break-words">
                      <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                        {categoryLabel(habit.category)}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white pt-1">
                        {habit.title}
                      </h3>
                    </div>

                    <button
                      onClick={() => setPendingDelete({kind:'habit',id:habit.id})}
                      aria-label={`${labels.delete}: ${habit.title}`}
                      className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Streak Metrics */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                        <Flame className="w-5 h-5 fill-amber-500" />
                        <span className="text-lg font-extrabold font-mono">{streak}</span>
                        <span className="text-[10px] uppercase text-slate-400">{labels.days}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono">
                        ({t.bestStreak}: {bestStreak} {labels.days})
                      </span>
                    </div>

                    <button
                      onClick={() => handleHabitToggle(habit.id)}
                      aria-pressed={isCompletedToday}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                        isCompletedToday
                          ? 'bg-emerald-500 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-600'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isCompletedToday ? labels.done : labels.mark}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Finance & Cash Flow */}
      {activeTab === 'finance' && (
        <div className="space-y-6">
          <p className="text-xs text-slate-500">{labels.all}</p>
          {summary.invalid>0 && <p role="alert" className="text-xs text-red-700">{labels.invalid}</p>}
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
                <span>{t.income}</span>
                <ArrowUpRight className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                ${usdFromCents(summary.income,true)}
              </p>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
                <span>{t.expense}</span>
                <ArrowDownLeft className="w-4 h-4 text-red-500" />
              </div>
              <p className="text-2xl font-extrabold font-mono text-red-600 dark:text-red-400">
                ${usdFromCents(summary.expense,true)}
              </p>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400 font-semibold">
                <span>{t.netSavings}</span>
                <TrendingUp className="w-4 h-4 text-indigo-500" />
              </div>
              <p className="text-2xl font-extrabold font-mono text-indigo-600 dark:text-indigo-400">
                ${usdFromCents(summary.net,true)}
              </p>
            </div>
          </div>

          {/* Existing budget record schema stays unchanged. Actual spending is
              calculated from dated transactions, not the cached legacy spent field. */}
          <section className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-sm">{labels.budgetTitle} <span dir="ltr">{summary.month}</span></h3>
              <button onClick={()=>openBudget()} disabled={financeCategories.every(c=>budgetGoals.some(g=>g.category===c))} className="px-3 py-2 rounded-lg border text-xs font-semibold disabled:opacity-50">{labels.addBudget}</button>
            </div>
            <p className="text-xs text-slate-500">{labels.budgetInfo}</p>
            {summary.goals.length===0&&<p className="text-xs text-slate-500">{labels.noGoals}</p>}
            {summary.goals.map(({goal,limit,spent})=>{
              const valid=limit!==null&&limit>0n;
              const remaining=valid?limit-spent:0n;
              const pct=valid?Number(spent>=limit?100n:spent*100n/limit):0;
              return <article key={goal.id} data-budget-goal={goal.id} className="rounded-xl border p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-xs break-words">{categoryLabel(goal.category)}</strong>
                  <div className="flex gap-2"><button aria-label={`${labels.editBudget}: ${categoryLabel(goal.category)}`} onClick={()=>openBudget(goal)} className="border rounded-lg p-2 text-xs">{labels.editBudget}</button><button aria-label={`${labels.delete}: ${labels.budgetTitle} ${categoryLabel(goal.category)}`} onClick={()=>setPendingDelete({kind:'budget',id:goal.id})} className="border rounded-lg p-2 text-xs text-red-700">{labels.delete}</button></div>
                </div>
                {valid?<><p className="text-xs" dir="ltr">{'$'+usdFromCents(spent,true)+' / $'+usdFromCents(limit,true)}</p>
                <progress className="w-full h-2" max={100} value={pct} aria-label={labels.spent}/>
                <p className={remaining<0n?'text-xs text-red-700':'text-xs text-slate-600'}>{remaining<0n?labels.over:labels.left}: <span dir="ltr">{'$'+usdFromCents(remaining<0n?-remaining:remaining,true)}</span></p></>:<p role="alert" className="text-xs text-red-700">{labels.invalidGoal}</p>}
              </article>
            })}
          </section>
          {/* Action Bar & AI Coach */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={handleGetAiAdvice}
              disabled={isAdvising || !!summary.invalid || summary.request.transactions.length===0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-50"
            >
              <Sparkles className={`w-4 h-4 ${isAdvising ? 'animate-spin' : 'text-amber-300'}`} />
              <span>{isAdvising ? t.analyzingFinances : t.aiFinanceAdvisor}</span>
            </button>

            <button
              onClick={() => { setTxError(null); setShowAddTxModal(true); }}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-sm transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addTransaction}</span>
            </button>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300">{labels.privacy}</p>
          {/* AI Advisor Result */}
          {adviceResult && (
            <div className="p-5 rounded-3xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>{labels.advice}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {adviceResult.advice}
              </p>
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 pt-1">
                {adviceResult.tips.map((tip, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Transaction Ledger Table */}
          <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {labels.ledger}
            </h3>

            {transactions.length===0 && <p className="text-sm text-slate-500">{labels.emptyLedger}</p>}
            <div className="space-y-2">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between group"
                >
                  <div className="space-y-0.5 min-w-0 break-words">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {tx.title}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 text-slate-400 font-mono">
                        {categoryLabel(tx.category)}
                      </span>
                    </div>
                    <time className="text-[11px] text-slate-500" dateTime={tx.date}>{tx.date}</time>
                    {tx.note && (
                      <p className="text-[11px] text-slate-400">{tx.note}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-sm font-bold font-mono ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-500 dark:text-red-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}${tx.amount}
                    </span>

                    <button
                      onClick={() => setPendingDelete({kind:'transaction',id:tx.id})}
                      aria-label={`${labels.delete}: ${tx.title}`}
                      className="p-1 text-slate-400 hover:text-red-500 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {pendingDelete && <div role="dialog" aria-modal="true" aria-label={labels.confirm} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
        <section className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-5 space-y-4">
          <p>{labels.confirmText}</p>
          <p className="break-words font-semibold">{pendingDelete.kind==='habit'?habits.find(h=>h.id===pendingDelete.id)?.title:pendingDelete.kind==='transaction'?transactions.find(tx=>tx.id===pendingDelete.id)?.title:categoryLabel(budgetGoals.find(g=>g.id===pendingDelete.id)?.category||'')}</p>
          <div className="flex flex-wrap gap-2"><button onClick={confirmDelete} className="p-2 rounded-lg bg-red-700 text-white">{labels.confirm}</button><button onClick={()=>setPendingDelete(null)} className="p-2 rounded-lg border">{labels.cancel}</button></div>
        </section>
      </div>}
      {budgetDraft && <div role="dialog" aria-modal="true" aria-label={budgetDraft.id?labels.editBudget:labels.addBudget} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
        <form onSubmit={saveBudget} noValidate className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="font-bold">{budgetDraft.id?labels.editBudget:labels.addBudget}</h3>
          <label htmlFor="budget-category" className="text-xs font-semibold">{labels.category}</label>
          <select id="budget-category" value={budgetDraft.category} onChange={e=>{setBudgetDraft({...budgetDraft,category:e.target.value});setBudgetError(null);}} className="w-full p-2 rounded-lg border">
            {!financeCategories.some(c=>c===budgetDraft.category)&&<option value={budgetDraft.category}>{budgetDraft.category}</option>}
            {financeCategories.map(c=><option key={c} value={c}>{categoryLabel(c)}</option>)}
          </select>
          <label htmlFor="budget-limit" className="text-xs font-semibold">{labels.limit}</label>
          <input id="budget-limit" inputMode="decimal" maxLength={32} aria-invalid={budgetError==='amount'} aria-describedby={budgetError?'budget-error':undefined} value={budgetDraft.amount} onChange={e=>{setBudgetDraft({...budgetDraft,amount:e.target.value});setBudgetError(null);}} className="w-full rounded-lg border p-2"/>
          {budgetError&&<p id="budget-error" role="alert" className="text-xs text-red-700">{budgetError==='amount'?txMessages.amount:labels.duplicate}</p>}
          <div className="flex flex-wrap gap-2"><button type="submit" className="rounded-lg bg-indigo-700 text-white p-2 text-sm">{labels.saveBudget}</button><button type="button" onClick={()=>setBudgetDraft(null)} className="rounded-lg border p-2 text-sm">{labels.cancel}</button></div>
        </form>
      </div>}
      {/* Add Habit Modal */}
      {showAddHabitModal && (
        <div role="dialog" aria-modal="true" aria-label={t.addHabit} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {t.addHabit}
            </h3>

            <form onSubmit={handleCreateHabit} className="space-y-3">
              <div>
                <label htmlFor="habit-title" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t.habitTitle}
                </label>
                <input
                  id="habit-title" type="text" maxLength={160}
                  required
                  value={habitTitle}
                  onChange={(e) => setHabitTitle(e.target.value)}
                  placeholder={lang==='ug'?'مەسىلەن: كۈندە 20 بەت كىتاب ئوقۇش...':'e.g. Read 20 pages of architecture docs...'}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {labels.category}
                </label>
                <select
                  value={habitCategory}
                  onChange={(e) => setHabitCategory(e.target.value as any)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                >
                  <option value="coding">{lang==='ug'?categoryLabel('coding'):'Coding & Tech'}</option>
                  <option value="learning">{lang==='ug'?categoryLabel('learning'):'Learning & Books'}</option>
                  <option value="focus">{lang==='ug'?categoryLabel('focus'):'Deep Focus'}</option>
                  <option value="health">{lang==='ug'?categoryLabel('health'):'Health & Fitness'}</option>
                  <option value="mindset">{lang==='ug'?categoryLabel('mindset'):'Mindset & Journal'}</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {labels.color}
                </label>
                <div className="flex items-center gap-2 mt-2">
                  {['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#3b82f6'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`${labels.color}: ${c}`} aria-pressed={habitColor===c}
                      onClick={() => setHabitColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-6 h-6 rounded-full transition-transform ${
                        habitColor === c ? 'scale-125 ring-2 ring-slate-900 dark:ring-white' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddHabitModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {labels.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition-all"
                >
                  {t.addHabit}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Transaction Modal */}
      {showAddTxModal && (
        <div role="dialog" aria-modal="true" aria-label={t.addTransaction} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {t.addTransaction}
            </h3>

            <form onSubmit={handleCreateTx} noValidate className="space-y-3">
              <div>
                <label htmlFor="transaction-title" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {labels.title}
                </label>
                <input
                  id="transaction-title" maxLength={160}
                  type="text"
                  required
                  value={txTitle}
                  aria-invalid={txError === 'title'}
                  aria-describedby={txError === 'title' ? 'transaction-validation-error' : undefined}
                  onChange={(e) => { setTxTitle(e.target.value); if (txError === 'title') setTxError(null); }}
                  placeholder={lang==='ug'?'مەسىلەن: ئايلىق مائاش':'e.g. Freelance project milestone 1'}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {labels.type}
                  </label>
                  <select
                    value={txType}
                    onChange={(e) => setTxType(e.target.value as any)}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="expense">{t.expense}</option>
                    <option value="income">{t.income}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="transaction-amount" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {labels.amount}
                  </label>
                  <input
                    id="transaction-amount" maxLength={32}
                    type="text"
                    inputMode="decimal"
                    required
                    value={txAmount}
                    aria-invalid={txError === 'amount'}
                    aria-describedby={txError === 'amount' ? 'transaction-validation-error' : undefined}
                    onChange={(e) => { setTxAmount(e.target.value); if (txError === 'amount') setTxError(null); }}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {labels.category}
                </label>
                <select
                  value={txCategory}
                  onChange={(e) => setTxCategory(e.target.value as FinanceTransaction['category'])}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                >
                  <option value="software">{lang==='ug'?categoryLabel('software'):'Software / Tech'}</option>
                  <option value="freelance">{lang==='ug'?categoryLabel('freelance'):'Freelance'}</option>
                  <option value="salary">{lang==='ug'?categoryLabel('salary'):'Salary'}</option>
                  <option value="learning">{lang==='ug'?categoryLabel('learning'):'Learning / Education'}</option>
                  <option value="living">{lang==='ug'?categoryLabel('living'):'Living / Rent'}</option>
                  <option value="food">{lang==='ug'?categoryLabel('food'):'Food & Dining'}</option>
                  <option value="other">{lang==='ug'?categoryLabel('other'):'Other'}</option>
                </select>
              </div>

              <div>
                <label htmlFor="transaction-note" className="text-xs font-semibold">{labels.note}</label>
                <textarea id="transaction-note" maxLength={500} rows={2} value={txNote} onChange={e=>setTxNote(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"/>
              </div>
              {txError && <p id="transaction-validation-error" role="alert" className="text-sm text-red-700 dark:text-red-400">{txMessages[txError]}</p>}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setTxError(null); setShowAddTxModal(false); }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {labels.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition-all"
                >
                  {labels.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
