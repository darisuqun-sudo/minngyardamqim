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
    <svg aria-hidden="true" className="studio-illustration" viewBox="0 0 380 360" fill="none">
      <defs>
        <radialGradient id="studio-art-glow">
          <stop stopColor="#2b8bfa" stopOpacity=".55" />
          <stop offset="1" stopColor="#2b8bfa" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="studio-art-glass" x1="94" y1="58" x2="292" y2="306" gradientUnits="userSpaceOnUse">
          <stop stopColor="#203b77" /><stop offset="1" stopColor="#0f2552" />
        </linearGradient>
        <linearGradient id="studio-art-orbit" x1="18" y1="290" x2="352" y2="76" gradientUnits="userSpaceOnUse">
          <stop stopColor="#79cbff" stopOpacity=".16" /><stop offset=".6" stopColor="#7abbff" /><stop offset="1" stopColor="#a18eff" stopOpacity=".25" />
        </linearGradient>
      </defs>
      <ellipse cx="190" cy="178" rx="186" ry="158" fill="url(#studio-art-glow)" />
      <g stroke="url(#studio-art-orbit)">
        <ellipse cx="190" cy="184" rx="171" ry="72" transform="rotate(-32 190 184)" />
        <ellipse cx="190" cy="184" rx="160" ry="63" transform="rotate(28 190 184)" strokeDasharray="3 7" opacity=".7" />
      </g>
      <g transform="rotate(-9 188 177)">
        <rect x="107" y="61" width="160" height="234" rx="27" fill="#101c44" stroke="#6a86bc" />
        <rect x="115" y="62" width="151" height="225" rx="24" fill="url(#studio-art-glass)" stroke="#9bc9ff" />
        <path d="M172 76h33" stroke="#91aed6" strokeWidth="3" strokeLinecap="round"/>
        <rect x="132" y="100" width="117" height="80" rx="14" fill="#153460" stroke="#5997ec" />
        <path d="M190 115c2 13 8 18 18 22-10 3-16 9-18 23-2-14-8-20-18-23 10-4 16-9 18-22Z" fill="#c5eaff" />
        <path d="M216 111v14m-7-7h14m-55 30v10m-5-5h10" stroke="#8dbcff" strokeWidth="2" strokeLinecap="round" />
        <rect x="132" y="193" width="117" height="32" rx="8" fill="#253e73"/>
        <rect x="132" y="234" width="117" height="32" rx="8" fill="#263a6a"/>
        <path d="m143 208 4 4 8-9m-12 46 4 4 8-9" stroke="#8fe8dc" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M163 209h66m-66 41h45" stroke="#a7c2ec" strokeOpacity=".58" strokeWidth="4" strokeLinecap="round" />
      </g>
      <g transform="rotate(9 298 127)">
        <rect x="255" y="99" width="84" height="56" rx="13" fill="#243570" stroke="#9d9cff" />
        <path d="M276 118h42v16h-15l-9 7v-7h-18Z" stroke="#d1dbff" strokeWidth="2" strokeLinejoin="round"/>
        <path d="M284 126h24" stroke="#acb6fb" strokeWidth="2" strokeDasharray="2 4" strokeLinecap="round" />
      </g>
      <g transform="rotate(-9 80 217)">
        <rect x="45" y="191" width="70" height="52" rx="13" fill="#193d68" stroke="#73cef1" />
        <path d="M68 223v-16h22v16zM68 212h22m-16-9v7m10-7v7" stroke="#b0edff" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      </g>
      <circle cx="324" cy="177" r="4" fill="#a7e6ff"/><circle cx="73" cy="111" r="3" fill="#a8a8fa"/>
      <path d="M281 244v17m-8-8h16M57 154v10m-5-5h10" stroke="#c1daff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function OverviewDashboard({
  lang, setActiveTab, roadmapPhases, tasks, notes, onQuickAsk, onSelectPillar, onOpenMorningBriefing, modules,
}: OverviewDashboardProps) {
  const t = TRANSLATIONS[lang];
  const c = copy[lang];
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
      <div className="studio-lead">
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
        <section className="studio-brief-panel" aria-labelledby="studio-today">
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
      </div>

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
