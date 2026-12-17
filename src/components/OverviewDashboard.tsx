import { useState, type FormEvent } from 'react';
import {
  BookOpen, Bot, CalendarDays, Check, ChevronDown, ClipboardList, Cloud, Code2, Compass,
  FileDown, FolderKanban, Globe, HeartPulse, Languages, Mic, NotebookPen, Palette,
  ScrollText, Sparkles, SunMedium, Target, Timer, TrendingUp, type LucideIcon,
} from 'lucide-react';
import type { AppLanguage, NavTab, RoadmapPhase, TaskItem, NoteItem } from '../types';
import { LOCALIZED_PILLARS } from '../data/localizedData';
import { TRANSLATIONS } from '../data/translations';
import { isSiteTabEnabled, type PublicSiteConfig } from '../siteConfig';

interface OverviewDashboardProps {
  lang: AppLanguage;
  setActiveTab: (tab: NavTab) => void;
  roadmapPhases: RoadmapPhase[];
  tasks: TaskItem[];
  notes: NoteItem[];
  onQuickAsk: (prompt: string, persona?: string) => void;
  onSelectPillar: (pillarId: string) => void;
  onOpenMorningBriefing?: () => void;
  modules?: PublicSiteConfig['modules'];
}

const learningCopy = {
  ug: { title: 'AI ئۇستاز', description: 'باشلانغۇچتىن تەتقىقاتقىچە ئۈچ سەۋىيەلىك ئۇيغۇرچە ئۆگىنىش يولى.', action: 'دەرسلەرنى ئېچىش', levels: ['باشلانغۇچ', 'ئوتتۇرا', 'ئالىي'], available: '16 دەرس بار', planned: 'پىلاندا' },
  en: { title: 'AI Tutor', description: 'A three-level Uyghur learning path from foundations to research.', action: 'Open lessons', levels: ['Beginner', 'Intermediate', 'Advanced'], available: '16 lessons available', planned: 'Planned' },
  tr: { title: 'Yapay Zekâ Eğitmeni', description: 'Temellerden araştırmaya, üç seviyeli Uygurca öğrenme yolu.', action: 'Dersleri aç', levels: ['Başlangıç', 'Orta', 'İleri'], available: '16 ders hazır', planned: 'Planlanıyor' },
  ar: { title: 'معلّم الذكاء الاصطناعي', description: 'مسار تعلّم بالأويغورية من الأساسيات إلى البحث، في ثلاثة مستويات.', action: 'افتح الدروس', levels: ['مبتدئ', 'متوسط', 'متقدم'], available: '١٦ درسًا متاحًا', planned: 'قيد التخطيط' },
} satisfies Record<AppLanguage, { title: string; description: string; action: string; levels: [string, string, string]; available: string; planned: string }>;

const learningAnchors = ['beginner','intermediate','advanced'] as const;

const copy = {
  ug: {
    brand: 'مىڭ ياردەمچىم', hero: 'خىزمىتىڭىزنى بىر يەردىن باشقۇرۇڭ',
    desc: 'سۈنئىي ئەقىلدىن سوراڭ، تۈرلىرىڭىزنى پىلانلاڭ، ۋەزىپە ۋە خاتىرىلىرىڭىزنى بىر يەردە تەرتىپلەڭ.',
    prompt: 'بۈگۈن نېمىگە ياردەم كېرەك؟', ask: 'سوراش',
    shortcuts: 'تېز كىرىش', today: 'خىزمەت ئەھۋالى', tools: 'باشقا قوراللار', plans: 'قۇرۇلما پىلانى',
    pending: 'تاماملانمىغان ۋەزىپە', notes: 'ساقلانغان خاتىرە', roadmap: 'پىلان ئىلگىرىلىشى',
    emptyTasks: 'ھازىرچە ۋەزىپە يوق.', emptyNotes: 'ھازىرچە خاتىرە يوق.',
    assistant: 'سۈنئىي ئەقىل ياردەمچىسى', assistantDesc: 'سوئال سوراڭ، پىكىر ئالماشتۇرۇڭ.', work: 'ۋەزىپە ۋە خاتىرە',
    workDesc: 'خىزمەتلىرىڭىزنى تەرتىپلەڭ.', projects: 'تۈرلەر', projectsDesc: 'تۈرلىرىڭىزنى پىلانلاڭ.', image: 'رەسىم ستۇدىيىسى',
    imageDesc: 'تەسۋىردىن رەسىم ھاسىل قىلىڭ.', noItems: 'ھازىرچە قورال يوق.',
    planInput: 'كۆپ ئىقتىدارلىق ياردەمچى ئەپنىڭ قۇرۇلما پىلانىنى تۈزۈپ بېرىڭ.',
  },
  en: {
    brand: 'My Assistant', hero: 'A workspace for the work that matters.',
    desc: 'Ask your AI assistant, plan projects, and keep tasks and notes together.',
    prompt: 'What can I help you with today?', ask: 'Ask AI',
    shortcuts: 'Quick access', today: 'Your work at a glance', tools: 'More tools', plans: 'Architecture blueprint',
    pending: 'Open tasks', notes: 'Saved notes', roadmap: 'Roadmap progress',
    emptyTasks: 'No tasks yet.', emptyNotes: 'No notes yet.',
    assistant: 'AI assistant', assistantDesc: 'Ask questions and explore ideas.', work: 'Tasks and notes',
    workDesc: 'Organize your day.', projects: 'Projects', projectsDesc: 'Plan and track your work.', image: 'Image studio',
    imageDesc: 'Create an image from a description.', noItems: 'No tools available.',
    planInput: 'Draft a practical architecture plan for a multifunctional assistant app.',
  },
  tr: {
    brand: 'Asistanım', hero: 'İşlerinizi tek yerden yönetin.',
    desc: 'Yapay zekâya sorun, projeleri planlayın, görevlerinizi ve notlarınızı düzenleyin.',
    prompt: 'Bugün size nasıl yardımcı olabilirim?', ask: 'Sor',
    shortcuts: 'Hızlı erişim', today: 'İşlerinize genel bakış', tools: 'Diğer araçlar', plans: 'Mimari plan',
    pending: 'Açık görev', notes: 'Kayıtlı not', roadmap: 'Plan ilerlemesi',
    emptyTasks: 'Henüz görev yok.', emptyNotes: 'Henüz not yok.',
    assistant: 'Yapay zekâ asistanı', assistantDesc: 'Sorular sorun, fikirler geliştirin.', work: 'Görevler ve notlar',
    workDesc: 'Gününüzü düzenleyin.', projects: 'Projeler', projectsDesc: 'İşlerinizi planlayın ve izleyin.', image: 'Görsel stüdyosu',
    imageDesc: 'Bir açıklamadan görsel üretin.', noItems: 'Kullanılabilir araç yok.',
    planInput: 'Çok işlevli bir asistan uygulaması için uygulanabilir bir mimari plan hazırla.',
  },
  ar: {
    brand: 'مساعدي', hero: 'أدر عملك من مكان واحد.',
    desc: 'اسأل مساعدك الذكي، وخطّط لمشاريعك، ونظّم مهامك وملاحظاتك.',
    prompt: 'كيف يمكنني مساعدتك اليوم؟', ask: 'اسأل المساعد',
    shortcuts: 'وصول سريع', today: 'عملك في لمحة', tools: 'أدوات أخرى', plans: 'المخطط المعماري',
    pending: 'مهام مفتوحة', notes: 'ملاحظات محفوظة', roadmap: 'تقدّم الخطة',
    emptyTasks: 'لا توجد مهام بعد.', emptyNotes: 'لا توجد ملاحظات بعد.',
    assistant: 'المساعد الذكي', assistantDesc: 'اطرح أسئلة واستكشف أفكارًا.', work: 'المهام والملاحظات',
    workDesc: 'نظّم يومك.', projects: 'المشاريع', projectsDesc: 'خطّط لأعمالك وتابعها.', image: 'استوديو الصور',
    imageDesc: 'أنشئ صورة من وصف.', noItems: 'لا توجد أدوات متاحة.',
    planInput: 'أعدّ خطة معمارية عملية لتطبيق مساعد متعدد الوظائف.',
  },
} satisfies Record<AppLanguage, Record<string, string>>;

type Shortcut = { id: NavTab; title: string; desc?: string; icon: LucideIcon };

function WorkspaceIllustration() {
  return (
    <svg aria-hidden="true" className="studio-illustration" viewBox="0 0 420 320" fill="none">
      <defs>
        <pattern id="workspace-diagram-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 H 0 V 20" stroke="#caefdb" strokeOpacity=".11" />
        </pattern>
        <linearGradient id="workspace-diagram-face" x1="100" y1="95" x2="310" y2="276" gradientUnits="userSpaceOnUse">
          <stop stopColor="#28614f" /><stop offset="1" stopColor="#123b34" />
        </linearGradient>
      </defs>
      <rect x="22" y="20" width="376" height="280" fill="url(#workspace-diagram-grid)" />
      <path d="M42 160H378M210 35V285" stroke="#92d5b7" strokeOpacity=".27" strokeDasharray="3 7"/>
      <ellipse cx="210" cy="160" rx="158" ry="110" stroke="#82c3aa" strokeOpacity=".26" />
      <ellipse cx="210" cy="160" rx="114" ry="76" stroke="#a4e5c6" strokeOpacity=".32" strokeDasharray="4 7" />
      <path d="m90 198 120 57 120-57v19l-120 58-120-58v-19Z" stroke="#6ba995" strokeOpacity=".65" fill="#112e2a"/>
      <path d="m90 198 120-57 120 57-120 57-120-57Z" fill="#153e36" stroke="#649886"/>
      <path d="m81 160 129 61 129-61v13l-129 62-129-62v-13Z" fill="#19493e" stroke="#7abc9f"/>
      <path d="m81 160 129-61 129 61-129 61-129-61Z" fill="url(#workspace-diagram-face)" stroke="#7abc9f"/>
      <path d="m111 160 99-47 99 47-99 47-99-47Z" stroke="#8fd1b0" strokeOpacity=".55" />
      <path d="m160 160 50-24 50 24-50 24-50-24Z" fill="#9be9bf" fillOpacity=".18" stroke="#c3f7d7" />
      <circle cx="210" cy="160" r="9" fill="#cdf6d9" /><circle cx="210" cy="160" r="17" stroke="#bdeed0" strokeOpacity=".55"/>
      <path d="M256 119l34-39h54M135 177l-27 50H63" stroke="#8dccaf" strokeOpacity=".78"/>
      <circle cx="344" cy="80" r="4" fill="#c1f6d4"/><circle cx="63" cy="227" r="4" fill="#c1f6d4"/>
      <rect x="308" y="55" width="51" height="10" rx="5" fill="#b7efd0" fillOpacity=".14"/>
      <rect x="45" y="246" width="34" height="10" rx="5" fill="#b7efd0" fillOpacity=".14"/>
      <path d="M22 40V20h20m336 0h20v20m0 240v20h-20m-336 0H22v-20" stroke="#aae2c2" strokeOpacity=".53"/>
    </svg>
  );
}

export function OverviewDashboard({
  lang, setActiveTab, roadmapPhases, tasks, notes, onQuickAsk, onSelectPillar, onOpenMorningBriefing, modules,
}: OverviewDashboardProps) {
  const t = TRANSLATIONS[lang];
  const c = copy[lang];
  const learning = learningCopy[lang];
  const [quickInput, setQuickInput] = useState('');
  const enabled = (id: NavTab) => isSiteTabEnabled(id, modules);
  const roadmapTasks = roadmapPhases.flatMap(phase => phase.tasks);
  const percent = roadmapTasks.length ? Math.round(100 * roadmapTasks.filter(task => task.done).length / roadmapTasks.length) : 0;
  const recentNotes = [...notes].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 2);
  const recentTasks = [...tasks].sort((a, b) => Number(!!a.completed) - Number(!!b.completed)).slice(0, 3);
  const featured: Shortcut[] = [
    { id: 'assistant', title: c.assistant, desc: c.assistantDesc, icon: Bot },
    { id: 'productivity', title: c.work, desc: c.workDesc, icon: ClipboardList },
    { id: 'projects', title: c.projects, desc: c.projectsDesc, icon: FolderKanban },
    { id: 'imageStudio', title: c.image, desc: c.imageDesc, icon: Palette },
  ];
  const extra: Shortcut[] = [
    { id: 'codingStudio', title: t.codingStudio || t.codeGuruCardTitle, icon: Code2 },
    { id: 'calendar', title: t.calendar, icon: CalendarDays },
    { id: 'languageTutor', title: t.languageTutor, icon: Languages },
    { id: 'voicememos', title: lang === 'ug' ? 'ئاۋاز خاتىرىسى' : t.voicememo, icon: Mic },
    { id: 'webReader', title: lang === 'ug' ? 'ماقالە ئوقۇغۇچ' : t.webreader, icon: Globe },
    { id: 'analytics', title: t.analytics, icon: TrendingUp },
    { id: 'docExporter', title: lang === 'ug' ? 'ھۆججەت چىقىرىش' : t.exporter, icon: FileDown },
    { id: 'contractBuilder', title: t.contractBuilder, icon: ScrollText },
    { id: 'okrGoals', title: lang === 'ug' ? 'نىشان ۋە نەتىجە' : t.okr, icon: Target },
    { id: 'focus', title: t.focusAndTools, icon: Timer },
    { id: 'mindfulness', title: t.mindfulness, icon: HeartPulse },
    { id: 'cloudSync', title: t.cloudSync, icon: Cloud },
    { id: 'knowledge', title: t.knowledge, icon: BookOpen },
  ];
  function handleQuickSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = quickInput.trim();
    if (!prompt || !enabled('assistant')) return;
    onQuickAsk(prompt);
    setQuickInput('');
  }

  return (
    <div id="overview-dashboard-container" className="studio-dashboard">
      <section id="dashboard-hero-banner" className="studio-hero" aria-labelledby="studio-hero-title">
        <div className="studio-hero-copy">
          <p className="studio-eyebrow"><Sparkles size={16} aria-hidden="true" />{c.brand}</p>
          <h1 id="studio-hero-title">{c.hero}</h1>
          <p className="studio-hero-description">{c.desc}</p>
          {enabled('assistant') && (
            <form className="studio-prompt" onSubmit={handleQuickSubmit}>
              <Sparkles size={19} className="studio-prompt-icon" aria-hidden="true" />
              <input type="text" id="hero-quick-ai-input" aria-label={c.prompt} placeholder={c.prompt}
                value={quickInput} onChange={e => setQuickInput(e.target.value)} />
              <button type="submit" id="hero-quick-ai-submit-btn" disabled={!quickInput.trim()}>{c.ask}</button>
            </form>
          )}
          {onOpenMorningBriefing && (
            <button type="button" className="studio-briefing" onClick={onOpenMorningBriefing}>
              <SunMedium size={17} aria-hidden="true" />{t.morningBriefing}
            </button>
          )}
        </div>
        <WorkspaceIllustration />
      </section>

      <section className="studio-shortcut studio-learning" aria-labelledby="studio-learning-title">
        <span className="studio-icon"><BookOpen size={22} aria-hidden="true" /></span>
        <div className="studio-shortcut-copy">
          <h2 id="studio-learning-title">{learning.title}</h2>
          <p>{learning.description}</p>
        </div>
        <a className="studio-learning-link" href="/ustaz/learn">{learning.action}</a>
        <ul className="studio-learning-levels">
          {learningAnchors.map((key,i) => (
            <li key={key}>
              <a href={'/ustaz/learn#level-'+key}>
                <strong>{learning.levels[i]}</strong>
                <span>{i===0 ? learning.available : learning.planned}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="studio-shortcuts">
        <div className="studio-section-head"><h2 id="studio-shortcuts">{c.shortcuts}</h2></div>
        <div className="studio-shortcuts">
          {featured.filter(item => enabled(item.id)).map(({ id, title, desc, icon: Icon }) => (
            <button type="button" key={id} className="studio-shortcut" onClick={() => setActiveTab(id)}>
              <span className="studio-icon"><Icon size={20} aria-hidden="true" /></span>
              <span className="studio-shortcut-copy"><strong>{title}</strong><span>{desc}</span></span>
            </button>
          ))}
        </div>
        {!featured.some(item => enabled(item.id)) && <p className="studio-empty">{c.noItems}</p>}
      </section>

      <section aria-labelledby="studio-today">
        <div className="studio-section-head"><h2 id="studio-today">{c.today}</h2></div>
        <div className="studio-overview-grid">
          <div id="metrics-overview-grid" className="studio-panel studio-stats">
            <div className="studio-stat"><span>{c.pending}</span><strong>{tasks.filter(task => !task.completed).length}</strong></div>
            <div className="studio-stat"><span>{c.notes}</span><strong>{notes.length}</strong></div>
            <div className="studio-stat"><span>{c.roadmap}</span><strong dir="ltr">{percent}%</strong>
              <progress value={percent} max={100} aria-label={c.roadmap} /></div>
          </div>
          <section className="studio-panel studio-list-panel" aria-labelledby="studio-tasks">
            <header><h3 id="studio-tasks">{t.todayTasksTitle}</h3>
              {enabled('productivity') && <button type="button" onClick={() => setActiveTab('productivity')}>{t.manageAll}</button>}</header>
            {recentTasks.length ? (
              <ul>{recentTasks.map(task => <li key={task.id} className={task.completed ? 'studio-task-done' : ''}>
                <span className="studio-task-mark">{task.completed && <Check size={12} aria-hidden="true" />}</span>
                <span dir="auto">{task.title}</span>
              </li>)}</ul>
            ) : <p className="studio-empty">{c.emptyTasks}</p>}
          </section>
          <section className="studio-panel studio-list-panel" aria-labelledby="studio-notes">
            <header><h3 id="studio-notes">{t.smartNotesTitle}</h3>
              {enabled('productivity') && <button type="button" onClick={() => setActiveTab('productivity')}>{t.openNotepad}</button>}</header>
            {recentNotes.length ? <ul>{recentNotes.map(note => <li key={note.id}>
              <NotebookPen size={17} className="studio-note-icon" aria-hidden="true" />
              <span dir="auto">{note.title}</span>
            </li>)}</ul> : <p className="studio-empty">{c.emptyNotes}</p>}
          </section>
        </div>
      </section>

      <section aria-labelledby="studio-tools">
        <div className="studio-section-head"><h2 id="studio-tools">{c.tools}</h2></div>
        <div className="studio-tools-list">
          {extra.filter(({ id }) => enabled(id)).map(({ id, title, icon: Icon }) => (
            <button type="button" key={id} onClick={() => setActiveTab(id)}>
              <Icon size={18} aria-hidden="true" /><span>{title}</span>
            </button>
          ))}
          {enabled('assistant') && <button type="button" onClick={() => onQuickAsk(c.planInput, 'planner')}>
            <Compass size={18} aria-hidden="true" /><span>{t.customPlanCardTitle}</span>
          </button>}
        </div>
      </section>

      {enabled('blueprint') && (
        <section id="blueprint-pillars-preview-section">
          <details className="studio-blueprint">
            <summary><span>{c.plans}</span><ChevronDown size={19} aria-hidden="true" /></summary>
            <div className="studio-blueprint-body">
              <button className="studio-text-button" id="view-all-blueprint-btn" type="button" onClick={() => setActiveTab('blueprint')}>{t.exploreFullBlueprint}</button>
              <div className="studio-blueprint-grid">
                {LOCALIZED_PILLARS.map(pillar => (
                  <button type="button" className="studio-shortcut" key={pillar.id} id={`dashboard-pillar-card-${pillar.id}`}
                    onClick={() => { onSelectPillar(pillar.id); setActiveTab('blueprint'); }}>
                    <span className="studio-shortcut-copy"><strong>{pillar.title[lang]}</strong><span>{pillar.summary[lang]}</span></span>
                  </button>
                ))}
              </div>
            </div>
          </details>
        </section>
      )}
    </div>
  );
}
