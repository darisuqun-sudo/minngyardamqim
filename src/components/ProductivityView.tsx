import { readToolResult, toolFailure } from '../utils/toolResults';
import React, { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  Plus,
  Trash2,
  Sparkles,
  CheckCircle2,
  Circle,
  Tag,
  Pin,
  Search,
  BookOpen,
  Download,
  ListTodo,
  FileEdit,
  ArrowRight,
  ArrowLeft,
  Clock,
  Repeat,
  Flame,
  Filter,
} from 'lucide-react';
import { AppLanguage, TaskItem, NoteItem } from '../types';
import { TRANSLATIONS } from '../data/translations';
import { workspaceItemId, validTaskDate, type TaskEdit } from '../utils/taskManagement';
import { localDay } from '../utils/workspaceDates';

interface ProductivityViewProps {
  lang: AppLanguage;
  tasks: TaskItem[];
  notes: NoteItem[];
  onAddTask: (task: Omit<TaskItem, 'id' | 'createdAt'>) => void;
  onEditTask: (id:string,edits:TaskEdit)=>void;
  onRemoveSubtask: (taskId:string,subtaskId:string)=>void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onAddSubtasks: (taskId: string, subtasks: { id: string; title: string; done: boolean }[]) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onSaveNote: (note: NoteItem) => void;
  onDeleteNote: (id: string) => void;
}

export const ProductivityView: React.FC<ProductivityViewProps> = ({
  lang,
  tasks,
  notes,
  onAddTask,
  onEditTask,
  onRemoveSubtask,
  onToggleTask,
  onDeleteTask,
  onAddSubtasks,
  onToggleSubtask,
  onSaveNote,
  onDeleteNote,
}) => {
  const isRTL = lang === 'ug' || lang === 'ar';
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const c={
    ug:{edit:'تەھرىرلەش',cancel:'بىكار قىلىش',save:'ساقلاش',editTask:'ۋەزىپىنى تەھرىرلەش',due:'مۇددەت',overdue:'مۇددىتى ئۆتتى',searchTask:'ۋەزىپە ئىزدەش',all:'ھەممىسى',pending:'تېخى تاماملانمىغان',done:'تاماملانغان',minutes:'مۆلچەر مىنۇت',repeat:'تەكرارلاش',repeatHelp:'تاماملىغاندا كېيىنكى ۋەزىپە قۇرۇلسۇن. كونا تەكرارلاش بەلگىسى ئۆزلىكىدىن قوزغالمايدۇ.',labelOnly:'پەقەت بەلگە',none:'تەكرارلانمايدۇ',daily:'ھەر كۈنى',weekdays:'خىزمەت كۈنلىرى',weekly:'ھەر ھەپتە',monthly:'ھەر ئاي',subtask:'قوشۇمچە قەدەم',add:'قوشۇش',remove:'ئۆچۈرۈش',confirm:'ئۆچۈرۈشنى جەزملەشتۈرۈش',invalid:'ۋەزىپە نامى ۋە مىنۇتنى توغرا كىرگۈزۈڭ (5–480).',noMatch:'ماس كېلىدىغان خاتىرە يوق.',autosave:'خاتىرە ئاپتوماتىك ساقلىنىدۇ',pin:'مۇقىملاشتۇرۇش',unpin:'مۇقىملىقتىن چىقىرىش',aiPrivacy:'AI كۇنۇپكىلىرى تاللانغان مەزمۇننى Gemini غا يوللايدۇ؛ مەخپىي ئۇچۇر يوللىماڭ.',detached:'سۆھبەت خاتىرىسىنى تەھرىرلىگەندە مۇستەقىل خاتىرىگە ئايلىنىدۇ.',complete:'تاماملاش',reopen:'قايتا ئېچىش'},
    en:{edit:'Edit',cancel:'Cancel',save:'Save changes',editTask:'Edit task',due:'Due date',overdue:'Overdue',searchTask:'Search tasks',all:'All',pending:'Pending',done:'Completed',minutes:'Estimated minutes',repeat:'Repeat',repeatHelp:'Create the next task when completed. Existing repeat labels stay inactive unless enabled.',labelOnly:'Label only',none:'None',daily:'Daily',weekdays:'Weekdays',weekly:'Weekly',monthly:'Monthly',subtask:'Manual step',add:'Add',remove:'Remove',confirm:'Confirm delete',invalid:'Enter a task title and 5–480 whole minutes.',noMatch:'No matching notes.',autosave:'Notes save automatically',pin:'Pin note',unpin:'Unpin note',aiPrivacy:'AI actions send selected content to Gemini. Avoid confidential information.',detached:'Editing a synced conversation makes it an independent note.',complete:'Complete',reopen:'Reopen'},
    tr:{edit:'Düzenle',cancel:'İptal',save:'Değişiklikleri kaydet',editTask:'Görevi düzenle',due:'Son tarih',overdue:'Gecikmiş',searchTask:'Görev ara',all:'Tümü',pending:'Bekleyen',done:'Tamamlanan',minutes:'Tahmini dakika',repeat:'Tekrar',repeatHelp:'Tamamlandığında sonraki görevi oluştur. Eski tekrar etiketleri kendiliğinden etkinleşmez.',labelOnly:'Yalnızca etiket',none:'Yok',daily:'Günlük',weekdays:'Hafta içi',weekly:'Haftalık',monthly:'Aylık',subtask:'Elle adım ekle',add:'Ekle',remove:'Sil',confirm:'Silmeyi onayla',invalid:'Görev adı ve 5–480 tam dakika girin.',noMatch:'Eşleşen not yok.',autosave:'Notlar otomatik kaydedilir',pin:'Sabitle',unpin:'Sabitlemeyi kaldır',aiPrivacy:'AI işlemleri seçilen içeriği Gemini’ye gönderir; gizli bilgi göndermeyin.',detached:'Senkronize sohbeti düzenlemek bağımsız not oluşturur.',complete:'Tamamla',reopen:'Yeniden aç'},
    ar:{edit:'تعديل',cancel:'إلغاء',save:'حفظ التغييرات',editTask:'تعديل المهمة',due:'تاريخ الاستحقاق',overdue:'متأخرة',searchTask:'بحث المهام',all:'الكل',pending:'قيد التنفيذ',done:'مكتملة',minutes:'الدقائق المقدرة',repeat:'التكرار',repeatHelp:'إنشاء المهمة التالية بعد الإكمال. لا تُفعّل الوسوم السابقة تلقائياً.',labelOnly:'وسم فقط',none:'لا شيء',daily:'يومي',weekdays:'أيام العمل',weekly:'أسبوعي',monthly:'شهري',subtask:'خطوة يدوية',add:'إضافة',remove:'حذف',confirm:'تأكيد الحذف',invalid:'أدخل اسم المهمة وعدداً صحيحاً من الدقائق بين 5 و480.',noMatch:'لا توجد ملاحظات مطابقة.',autosave:'تُحفظ الملاحظات تلقائياً',pin:'تثبيت',unpin:'إلغاء التثبيت',aiPrivacy:'ترسل إجراءات الذكاء الاصطناعي المحتوى المحدد إلى Gemini؛ تجنب المعلومات السرية.',detached:'تحرير سجل المحادثة يجعله ملاحظة مستقلة.',complete:'إكمال',reopen:'إعادة فتح'}
  }[lang];
  const compact = {
    ug:{categories:{planning:'پىلانلاش',dev:'تەرەققىيات',design:'لايىھە',personal:'شەخسىي'},priorities:{high:'جىددىي',medium:'ئوتتۇرا',low:'تۆۋەن'},priority:'مۇھىملىقى',status:'ھالىتى',progress:'تاماملانغانلىقى',remaining:'قالغان مۆلچەر ۋاقىت',min:'مىنۇت',hour:'سائەت'},
    en:{categories:{planning:'Planning',dev:'Development',design:'Design',personal:'Personal'},priorities:{high:'High',medium:'Medium',low:'Low'},priority:'Priority',status:'Status',progress:'Completed',remaining:'Estimated time remaining',min:'min',hour:'h'},
    tr:{categories:{planning:'Planlama',dev:'Geliştirme',design:'Tasarım',personal:'Kişisel'},priorities:{high:'Yüksek',medium:'Orta',low:'Düşük'},priority:'Öncelik',status:'Durum',progress:'Tamamlanan',remaining:'Tahmini kalan süre',min:'dk',hour:'sa'},
    ar:{categories:{planning:'تخطيط',dev:'تطوير',design:'تصميم',personal:'شخصي'},priorities:{high:'عالية',medium:'متوسطة',low:'منخفضة'},priority:'الأولوية',status:'الحالة',progress:'مكتملة',remaining:'الوقت التقديري المتبقي',min:'دقيقة',hour:'ساعة'}
  }[lang];
  const categoryLabel=(key:string)=>key==='all'?c.all:compact.categories[key as keyof typeof compact.categories]||key;
  const priorityLabel=(key:string)=>key==='all'?c.all:compact.priorities[key as keyof typeof compact.priorities]||key;
  const repeatLabel=(key:string)=>({none:c.none,daily:c.daily,weekdays:c.weekdays,weekly:c.weekly,monthly:c.monthly}[key]||key);

  const [toolError, setToolError] = useState(false);
  const [activeTab, setActiveTab] = useState<'tasks' | 'notes'>('tasks');

  // Task form state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState<'planning' | 'dev' | 'design' | 'personal'>('planning');
  const [newTaskPriority, setNewTaskPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [newTaskRecurring, setNewTaskRecurring] = useState<TaskItem['recurring']>('none');
  const [newTaskMinutes, setNewTaskMinutes] = useState('30');
  const [newTaskDue,setNewTaskDue]=useState('');
  const [repeatEnabled,setRepeatEnabled]=useState(false);
  const [editingTaskId,setEditingTaskId]=useState<string|null>(null);
  const [taskInputError,setTaskInputError]=useState(false);
  const [taskSearch,setTaskSearch]=useState('');
  const [taskStatus,setTaskStatus]=useState('all');
  const [subtaskTaskId,setSubtaskTaskId]=useState<string|null>(null);
  const [subtaskTitle,setSubtaskTitle]=useState('');
  const [deleteTaskId,setDeleteTaskId]=useState<string|null>(null);
  const [deleteNoteId,setDeleteNoteId]=useState<string|null>(null);
  const taskFormRef=useRef<HTMLFormElement>(null);
  const taskRequest=useRef(false);
  const [taskFilterCategory, setTaskFilterCategory] = useState<string>('all');
  const [taskFilterPriority, setTaskFilterPriority] = useState<string>('all');
  const [breakingDownTaskId, setBreakingDownTaskId] = useState<string | null>(null);

  // Note form state
  const [selectedNote, setSelectedNote] = useState<NoteItem | null>(notes[0] || null);
  const [noteTitle, setNoteTitle] = useState(notes[0]?.title || '');
  const [noteContent, setNoteContent] = useState(notes[0]?.content || '');
  const [noteTags, setNoteTags] = useState(notes[0]?.tags?.join(', ') || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAiProcessingNote, setIsAiProcessingNote] = useState(false);
  const noteRequestVersion = useRef(0);
  const noteAbort=useRef<AbortController|null>(null);
  const taskAbort=useRef<AbortController|null>(null);
  useEffect(()=>()=>{noteAbort.current?.abort();taskAbort.current?.abort();},[]);

  const selectNote = (note: NoteItem | null) => {
    noteRequestVersion.current += 1;
    noteAbort.current?.abort();noteAbort.current=null;
    setDeleteNoteId(null);
    setIsAiProcessingNote(false);
    setToolError(false);
    setSelectedNote(note);
    setNoteTitle(note?.title || '');
    setNoteContent(note?.content || '');
    setNoteTags(note?.tags?.join(', ') || '');
  };

  const deleteCurrentNote = () => {
    if (!selectedNote) return;
    onDeleteNote(selectedNote.id);
    selectNote(notes.find(note => note.id !== selectedNote.id) || null);
  };

  const resetTaskForm=()=>{
    setEditingTaskId(null);setNewTaskTitle('');setNewTaskDue('');setNewTaskMinutes('30');
    setNewTaskRecurring('none');setRepeatEnabled(false);setTaskInputError(false);
  };
  const editTask=(task:TaskItem)=>{
    setEditingTaskId(task.id);setNewTaskTitle(task.title);setNewTaskCategory(task.category);
    setNewTaskPriority(task.priority);setNewTaskRecurring(task.recurring||'none');setRepeatEnabled(task.repeatEnabled===true);
    setNewTaskMinutes(String(task.estimatedMinutes||30));setNewTaskDue(validTaskDate(task.dueDate)?task.dueDate!:'');
    setTaskInputError(false);taskFormRef.current?.scrollIntoView({block:'nearest'});taskFormRef.current?.querySelector('input')?.focus();
  };
  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    const minutes=Number(newTaskMinutes);
    if (!newTaskTitle.trim() || !Number.isInteger(minutes) || minutes<5 || minutes>480 || (newTaskDue&&!validTaskDate(newTaskDue))) {
      setTaskInputError(true);return;
    }
    const changes:TaskEdit={title:newTaskTitle.trim(),category:newTaskCategory,priority:newTaskPriority,
      dueDate:newTaskDue||undefined,recurring:newTaskRecurring,estimatedMinutes:minutes,
      repeatEnabled:repeatEnabled&&newTaskRecurring!=='none'};
    if(editingTaskId)onEditTask(editingTaskId,changes);
    else onAddTask({...changes,completed:false,subtasks:[]});
    resetTaskForm();
  };

  const completedTasksCount = tasks.filter((t) => t.completed).length;
  const pendingTasks = tasks.filter((t) => !t.completed);
  const totalPendingMinutes = pendingTasks.reduce((acc, t) => acc + (Number.isFinite(t.estimatedMinutes)&&t.estimatedMinutes!>0?t.estimatedMinutes!:25), 0);

  const searchKey=(value:string)=>value.normalize?.('NFKC').replace(/ـ/g,'').trim().toLowerCase()||value.trim().toLowerCase();
  const filteredTasks = tasks.filter((t) => {
    const matchCat = taskFilterCategory === 'all' || t.category === taskFilterCategory;
    const matchPri = taskFilterPriority === 'all' || t.priority === taskFilterPriority;
    const matchStatus=taskStatus==='all'||(taskStatus==='done'?t.completed:!t.completed);
    const q=searchKey(taskSearch);
    return matchCat && matchPri && matchStatus && (!q||searchKey(t.title).includes(q)||(t.subtasks||[]).some(st=>searchKey(st.title).includes(q)));
  });

  const handleAiBreakdownTask = async (task: TaskItem) => {
    if(taskRequest.current)return;taskRequest.current=true;
    const controller=new AbortController();taskAbort.current=controller;
    setToolError(false);
    setBreakingDownTaskId(task.id);
    try {
      const res = await fetch('/api/ai-tool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toolType: 'breakdown-task',
          input: task.title,
        }),
        signal:controller.signal,
      });
      const data = await readToolResult(res, 'ai-tool');
      if (data.result && !controller.signal.aborted) {
        // Parse lines
        const lines = data.result
          .split('\n')
          .filter((l: string) => l.trim().length > 0 && /^[0-9\-\*\•]/.test(l.trim()))
          .slice(0, 5)
          .map((l: string, idx: number) => ({
            id: workspaceItemId('st'),
            title: l.replace(/^[0-9\.\-\*\•\s]+/, '').trim(),
            done: false,
          })).filter(step=>step.title);

        const unique=lines.filter((step,i)=>lines.findIndex(other=>searchKey(other.title)===searchKey(step.title))===i);
        if (unique.length > 0) {
          onAddSubtasks(task.id, unique);
        } else {
          setToolError(true); // no actionable numbered steps; do not fabricate a checklist.
        }
      }
    } catch (err) {
      if(!controller.signal.aborted)setToolError(true);
    } finally {
      taskRequest.current=false;taskAbort.current=null;setBreakingDownTaskId(null);
    }
  };

  const handleCreateNewNote = () => {
    const defaultTitle={ug:'يېڭى خاتىرە',en:'Untitled Note',tr:'Yeni Not',ar:'ملاحظة جديدة'}[lang];
    const newNote: NoteItem={id:workspaceItemId('note'),title:defaultTitle,content:'',tags:[],updatedAt:new Date().toISOString(),pinned:false};
    onSaveNote(newNote);selectNote(newNote);
  };

  const saveNoteDraft=(title=noteTitle,content=noteContent,tags=noteTags,pinned=selectedNote?.pinned,manual=true)=>{
    if(!selectedNote)return;
    if(manual){noteRequestVersion.current++;noteAbort.current?.abort();noteAbort.current=null;setIsAiProcessingNote(false);}
    const updated:NoteItem={...selectedNote,
      title:title.trim()||({ug:'نامسىز خاتىرە',en:'Untitled Note',tr:'İsimsiz Not',ar:'ملاحظة بدون عنوان'}[lang]),
      content,tags:[...new Set(tags.split(',').map(t=>t.trim()).filter(Boolean))],pinned,
      updatedAt:new Date().toISOString(),
      ...(selectedNote.isChatSync===true&&(title.trim()!==selectedNote.title||content!==selectedNote.content||tags!==selectedNote.tags.join(', '))?{isChatSync:false}:{}),
    };
    onSaveNote(updated);setSelectedNote(updated);
  };
  const handleSaveCurrentNote=()=>saveNoteDraft();

  const handleAiPolishNote = async (action: 'summarize' | 'expand') => {
    if (!selectedNote || !noteContent.trim() || isAiProcessingNote) return;
    const requestVersion = ++noteRequestVersion.current;
    const controller=new AbortController();noteAbort.current=controller;
    setToolError(false);
    setIsAiProcessingNote(true);
    try {
      const toolType = 'summarize';
      const promptLang =
        lang === 'ug' ? 'Uyghur' : lang === 'tr' ? 'Turkish' : lang === 'ar' ? 'Arabic' : 'English';
      const prompt =
        action === 'summarize'
          ? `Summarize this text in 3 crisp bullet points in ${promptLang}:\n\n${noteContent}`
          : `Expand this note with key actionable strategies and structured markdown in ${promptLang}:\n\n${noteContent}`;

      const res = await fetch('/api/ai-tool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toolType,
          input: prompt,
        }),
        signal:controller.signal,
      });
      const data = await readToolResult(res, 'ai-tool');
      if (data.result && requestVersion === noteRequestVersion.current) {
        const headerLabel =
          action === 'summarize' ? t.aiSummarizeNote : t.aiExpandNote;
        const updated=noteContent + `\n\n---\n### 🤖 AI ${headerLabel}:\n`+data.result;
        setNoteContent(updated);saveNoteDraft(noteTitle,updated,noteTags,selectedNote.pinned,false);
      }
    } catch (e) {
      if (requestVersion === noteRequestVersion.current&&!controller.signal.aborted) setToolError(true);
    } finally {
      if (requestVersion === noteRequestVersion.current) {setIsAiProcessingNote(false);noteAbort.current=null;}
    }
  };

  const q=searchKey(searchQuery);
  const filteredNotes=notes.filter(n=>!q||searchKey(n.title).includes(q)||searchKey(n.content).includes(q)||n.tags.some(t=>searchKey(t).includes(q)))
    .slice().sort((a,b)=>Number(Boolean(b.pinned))-Number(Boolean(a.pinned)));


  return (
    <div id="productivity-workspace-container" className="space-y-6 pb-16">
      <p className="text-xs text-slate-600 dark:text-slate-300">{c.aiPrivacy} <a href="/privacy.html" target="_blank" rel="noopener noreferrer" className="underline">{lang==='ug'?'تەپسىلات':'Privacy'}</a></p>
      {toolError && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 text-red-800 p-3 text-sm">{toolFailure[lang]}</p>}
      {/* Top Header & Tab Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <span>{t.productivityHubTitle}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {t.productivityHubDesc}
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700">
          <button
            data-productivity-tab="tasks" onClick={() => setActiveTab('tasks')} aria-pressed={activeTab==='tasks'}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'tasks'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ListTodo className="w-4 h-4" />
            <span>{t.tasksLabel} ({tasks.length})</span>
          </button>

          <button
            data-productivity-tab="notes" onClick={() => setActiveTab('notes')} aria-pressed={activeTab==='notes'}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'notes'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>{t.notesLabel} ({notes.length})</span>
          </button>
        </div>
      </div>

      {/* View 1: Tasks Management */}
      {activeTab === 'tasks' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Task Input Form */}
          <div className="lg:col-span-4 space-y-4">
            <form
              ref={taskFormRef} onSubmit={handleCreateTask} noValidate
              className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>{editingTaskId?c.editTask:t.createNewTask}</span>
              </h3>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {t.taskTitleLabel}
                </label>
                <input
                  id="task-title" type="text" aria-label={t.taskTitleLabel} required dir="auto"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder={t.taskTitlePlaceholder}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {t.categoryLabel}
                  </label>
                  <select
                    id="task-category" aria-label={t.categoryLabel} value={newTaskCategory}
                    onChange={(e: any) => setNewTaskCategory(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="planning">{categoryLabel('planning')}</option>
                    <option value="dev">{categoryLabel('dev')}</option>
                    <option value="design">{categoryLabel('design')}</option>
                    <option value="personal">{categoryLabel('personal')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {t.priorityLabel}
                  </label>
                  <select
                    id="task-priority" aria-label={t.priorityLabel} value={newTaskPriority}
                    onChange={(e: any) => setNewTaskPriority(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="high">{priorityLabel('high')}</option>
                    <option value="medium">{priorityLabel('medium')}</option>
                    <option value="low">{priorityLabel('low')}</option>
                  </select>
                </div>
              </div>

              {/* Recurring & Estimated Minutes */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                    <Repeat className="w-3 h-3 text-indigo-500" />
                    <span>{c.repeat}</span>
                  </label>
                  <select
                    id="task-repeat" aria-label={c.repeat} value={newTaskRecurring}
                    onChange={(e) => {const v=e.target.value as TaskItem['recurring'];setNewTaskRecurring(v);setRepeatEnabled(v!=='none');}}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="none">{c.none}</option>
                    <option value="daily">{c.daily}</option>
                    <option value="weekdays">{c.weekdays}</option>
                    <option value="weekly">{c.weekly}</option>
                    <option value="monthly">{c.monthly}</option>
                  </select>
                  {newTaskRecurring&&newTaskRecurring!=='none'&&<label className="mt-2 flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                    <input id="task-repeat-enabled" type="checkbox" checked={repeatEnabled} onChange={e=>setRepeatEnabled(e.target.checked)} className="mt-1 shrink-0"/>
                    <span>{c.repeatHelp}</span>
                  </label>}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-amber-500" />
                    <span>{c.minutes}</span>
                  </label>
                  <input
                    id="task-minutes" aria-label={c.minutes} type="number"
                    min={5} max={480} step={1}
                    value={newTaskMinutes}
                    onChange={e=>setNewTaskMinutes(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">{c.due}
                <input id="task-due-date" aria-label={c.due} dir="ltr" type="date" value={newTaskDue} onChange={e=>setNewTaskDue(e.target.value)} className="mt-1 block max-w-full w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
              </label>
              {taskInputError&&<p role="alert" className="text-xs text-red-700">{c.invalid}</p>}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-colors shadow-sm cursor-pointer"
              >
                {editingTaskId?c.save:t.addTaskBtn}
              </button>
              {editingTaskId&&<button type="button" onClick={resetTaskForm} className="w-full min-h-10 rounded-xl border border-slate-200 dark:border-slate-700">{c.cancel}</button>}
            </form>

            {/* Task Stats Overview */}
            <div className="p-5 rounded-3xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-400">{compact.progress}</span>
                <span dir="ltr" data-task-progress className="font-bold text-indigo-600 dark:text-indigo-400 font-mono">
                  {completedTasksCount} / {tasks.length} ({tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-indigo-600 h-full transition-all duration-300 rounded-full"
                  style={{
                    width: `${tasks.length > 0 ? (completedTasksCount / tasks.length) * 100 : 0}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                <span>{compact.remaining}</span>
                <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                  <bdi>{totalPendingMinutes}</bdi> {compact.min} (<bdi>{Math.round(totalPendingMinutes / 60 * 10) / 10}</bdi> {compact.hour})
                </span>
              </div>
            </div>
          </div>

          {/* Right: Tasks List with Subtasks & AI Decomposition */}
          <div className="lg:col-span-8 min-w-0 space-y-3">
            <div className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex flex-wrap gap-2">
              <input id="task-search" aria-label={c.searchTask} value={taskSearch} onChange={e=>setTaskSearch(e.target.value)} placeholder={c.searchTask} type="search" dir="auto" className="min-w-0 flex-1 min-h-11 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
              <select id="task-status-filter" aria-label={compact.status} value={taskStatus} onChange={e=>setTaskStatus(e.target.value)} className="min-h-11 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                <option value="all">{c.all}</option><option value="pending">{c.pending}</option><option value="done">{c.done}</option>
              </select>
            </div>
            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5 py-0.5">
                <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                {['all', 'planning', 'dev', 'design', 'personal'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setTaskFilterCategory(cat)} aria-pressed={taskFilterCategory===cat}
                    className={`px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                      taskFilterCategory === cat
                        ? 'bg-indigo-600 text-white font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {categoryLabel(cat)}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 text-[11px]">
                <span className="text-slate-400">{compact.priority}</span>
                <select
                  aria-label={compact.priority} value={taskFilterPriority}
                  onChange={(e) => setTaskFilterPriority(e.target.value)}
                  className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs"
                >
                  <option value="all">{c.all}</option><option value="high">{priorityLabel('high')}</option>
                  <option value="medium">{priorityLabel('medium')}</option><option value="low">{priorityLabel('low')}</option>
                </select>
              </div>
            </div>

            </div>
            {filteredTasks.length === 0 ? (
              <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 text-sm">
                {t.noTasksYet}
              </div>
            ) : (
              filteredTasks.map((task) => (
                <div
                  key={task.id} data-task-id={task.id}
                  className={`p-3 sm:p-4 rounded-2xl border transition-all space-y-2 ${
                    task.completed
                      ? 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-75'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-xs'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-1.5 flex-1 min-w-0">
                      <button
                        onClick={() => onToggleTask(task.id)} aria-pressed={task.completed} aria-label={(task.completed?c.reopen:c.complete)+': '+task.title}
                        className="min-w-10 min-h-10 grid place-items-center text-slate-400 hover:text-indigo-600 transition-colors shrink-0 cursor-pointer"
                      >
                        {task.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>

                      <div className="space-y-1 min-w-0">
                        <p dir="auto"
                          className={`text-sm font-semibold leading-relaxed break-words [overflow-wrap:anywhere] ${
                            task.completed
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {task.title}
                        </p>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-medium">
                            {categoryLabel(task.category)}
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${
                              task.priority === 'high'
                                ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                : task.priority === 'medium'
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {priorityLabel(task.priority)}
                          </span>
                          {task.recurring && task.recurring !== 'none' && (
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-semibold flex items-center gap-1">
                              <Repeat className="w-2.5 h-2.5" />
                              <span>{repeatLabel(task.recurring)}{!task.repeatEnabled?" · "+c.labelOnly:""}</span>
                            </span>
                          )}
                          {validTaskDate(task.dueDate)&&<span className={`text-[11px] rounded px-1.5 py-0.5 ${!task.completed&&task.dueDate!<localDay()?'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-200':'bg-slate-100 dark:bg-slate-800'}`}>{c.due} <bdi>{task.dueDate}</bdi>{!task.completed&&task.dueDate!<localDay()?' · '+c.overdue:''}</span>}
                          {task.estimatedMinutes && (
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 font-mono flex items-center gap-0.5">
                              <Clock className="w-2.5 h-2.5" />
                              <span>{task.estimatedMinutes}m</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {/* AI Breakdown Button */}
                      <button
                        onClick={() => handleAiBreakdownTask(task)}
                        disabled={breakingDownTaskId !== null}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                        title="Breakdown with AI"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {breakingDownTaskId === task.id ? t.breakingDown : t.aiBreakdown}
                        </span>
                      </button>

                      <button type="button" title={c.edit} aria-label={c.edit+': '+task.title} onClick={()=>editTask(task)} className="min-w-10 min-h-10 grid place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"><FileEdit size={16}/></button>
                      <button
                        onClick={() => setDeleteTaskId(task.id)}
                        className="min-w-10 min-h-10 grid place-items-center text-slate-400 hover:text-red-500 rounded-lg transition-colors cursor-pointer"
                        title={lang==='ug'?'ۋەزىپىنى ئۆچۈرۈش':'Delete Task'} aria-label={c.remove+': '+task.title}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {deleteTaskId===task.id&&<div role="alert" className="flex flex-wrap items-center gap-2 p-2 rounded-xl bg-red-50 dark:bg-red-950/40">
                    <button type="button" data-confirm-task-delete onClick={()=>{onDeleteTask(task.id);setDeleteTaskId(null);if(editingTaskId===task.id)resetTaskForm();}} className="min-h-10 px-3 rounded-lg bg-red-700 text-white">{c.confirm}</button>
                    <button type="button" onClick={()=>setDeleteTaskId(null)} className="min-h-10 px-3">{c.cancel}</button>
                  </div>}
                  {/* Subtasks checklist */}
                  {task.subtasks && task.subtasks.length > 0 && (
                    <div className="pt-2 ps-3 sm:ps-10 border-t border-slate-100 dark:border-slate-800/80 space-y-0.5">
                      <p className="text-[11px] font-bold text-slate-400">
                        {t.actionableSteps}
                      </p>
                      {task.subtasks.map((st) => (
                        <div key={st.id} className="flex items-center gap-2 min-w-0">
                          <button type="button" aria-pressed={st.done} onClick={()=>onToggleSubtask(task.id,st.id)} className="flex flex-1 min-w-0 items-center gap-2 text-start min-h-10 text-xs">
                            {st.done?<CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500"/>:<Circle className="w-4 h-4 shrink-0 text-slate-400"/>}
                            <span dir="auto" className={`break-words [overflow-wrap:anywhere] ${st.done?'line-through text-slate-400':''}`}>{st.title}</span>
                          </button>
                          <button type="button" aria-label={c.remove+': '+st.title} onClick={()=>onRemoveSubtask(task.id,st.id)} className="min-h-10 min-w-10 flex items-center justify-center text-slate-400"><Trash2 size={14}/></button>
                        </div>
                      ))}
                    </div>
                  )}
                  {/* Manual steps work without any AI provider. */}
                  {subtaskTaskId===task.id?<form className="flex gap-2 min-w-0" onSubmit={e=>{e.preventDefault();if(!subtaskTitle.trim())return;onAddSubtasks(task.id,[{id:workspaceItemId('st'),title:subtaskTitle.trim(),done:false}]);setSubtaskTitle('');}}>
                    <input aria-label={c.subtask} placeholder={c.subtask} value={subtaskTitle} onChange={e=>setSubtaskTitle(e.target.value)} dir="auto" className="min-w-0 flex-1 rounded-lg border p-2 bg-transparent"/>
                    <button type="submit" className="min-h-10 px-3 bg-indigo-600 text-white rounded-lg">{c.add}</button>
                  </form>:<button type="button" onClick={()=>{setSubtaskTaskId(task.id);setSubtaskTitle('');}} className="text-xs min-h-9 flex items-center gap-1 text-indigo-600 dark:text-indigo-300"><Plus size={15}/>{c.subtask}</button>}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* View 2: Smart Notes & Knowledge Base */}
      {activeTab === 'notes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Notes Sidebar */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute start-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchNotesPlaceholder}
                  className="w-full ps-9 pe-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <button
                data-new-note onClick={handleCreateNewNote}
                className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs cursor-pointer"
                title={t.newNoteBtn}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {!filteredNotes.length&&<p className="text-xs text-slate-500 p-3">{c.noMatch}</p>}
              {filteredNotes.map((note) => {
                const isSelected = selectedNote?.id === note.id;
                return (
                  <button type="button" aria-pressed={isSelected}
                    key={note.id}
                    onClick={() => selectNote(note)}
                    className={`w-full text-start p-4 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500 shadow-xs'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                        {note.title}
                      </h4>
                      {note.pinned && <Pin className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      {note.content}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      {note.tags.map((tagItem) => (
                        <span
                          key={tagItem}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-medium [overflow-wrap:anywhere] max-w-full"
                        >
                          #{tagItem}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notes Editor & AI Actions */}
          <div className="lg:col-span-8">
            {selectedNote ? (
              <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                {/* Editor Header & AI Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <input
                    type="text"
                    value={noteTitle}
                    onChange={e=>{setNoteTitle(e.target.value);saveNoteDraft(e.target.value,noteContent,noteTags);}} dir="auto" aria-label={t.noteTitlePlaceholder}
                    placeholder={t.noteTitlePlaceholder}
                    className="text-base font-bold bg-transparent text-slate-900 dark:text-white focus:outline-none flex-1 min-w-0 w-full sm:w-auto"
                  />

                  <p role="status" className="w-full text-xs text-emerald-700 dark:text-emerald-300">{c.autosave}</p>
                  {selectedNote.isChatSync&&<p className="w-full text-xs text-slate-500">{c.detached}</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleAiPolishNote('summarize')}
                      disabled={isAiProcessingNote||!noteContent.trim()}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t.aiSummarizeNote}</span>
                    </button>

                    <button
                      onClick={() => handleAiPolishNote('expand')}
                      disabled={isAiProcessingNote||!noteContent.trim()}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t.aiExpandNote}</span>
                    </button>

                    <button
                      onClick={handleSaveCurrentNote}
                      className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs cursor-pointer"
                    >
                      {t.saveNote}
                    </button>

                    <button type="button" onClick={()=>saveNoteDraft(noteTitle,noteContent,noteTags,!selectedNote.pinned,false)} title={selectedNote.pinned?c.unpin:c.pin} aria-label={selectedNote.pinned?c.unpin:c.pin} aria-pressed={!!selectedNote.pinned} className="min-h-10 min-w-10 grid place-items-center rounded-lg text-amber-600"><Pin size={16}/></button>
                    <button
                      onClick={()=>setDeleteNoteId(selectedNote.id)}
                      className="p-1.5 text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                      title="Delete Note"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {deleteNoteId===selectedNote.id&&<div role="alert" className="flex flex-wrap gap-2 text-xs p-2 rounded-lg bg-red-50 dark:bg-red-950/40">
                  <button type="button" data-confirm-note-delete onClick={deleteCurrentNote} className="min-h-10 px-3 rounded-lg bg-red-700 text-white">{c.confirm}</button>
                  <button type="button" onClick={()=>setDeleteNoteId(null)} className="min-h-10 px-3">{c.cancel}</button>
                </div>}
                {/* Tags input */}
                <div className="flex items-center gap-2">
                  <Tag className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={noteTags}
                    onChange={e=>{setNoteTags(e.target.value);saveNoteDraft(noteTitle,noteContent,e.target.value);}} dir="auto" aria-label={t.tagsPlaceholder}
                    placeholder={t.tagsPlaceholder}
                    className="w-full text-xs text-slate-600 dark:text-slate-300 bg-transparent focus:outline-none"
                  />
                </div>

                {/* Content text area */}
                <textarea
                  rows={14}
                  value={noteContent}
                  onChange={e=>{setNoteContent(e.target.value);saveNoteDraft(noteTitle,e.target.value,noteTags);}} dir="auto" aria-label={t.noteContentPlaceholder}
                  placeholder={t.noteContentPlaceholder}
                  className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs sm:text-sm font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            ) : (
              <div className="h-full flex items-center justify-center p-12 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 text-sm">
                {t.noNoteSelected}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
