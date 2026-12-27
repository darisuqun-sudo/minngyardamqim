import { accountStorage } from '../accountVault';
import { useEffect, useState, type FormEvent } from 'react';
import { BookOpen, Bot, Code2, Globe, Sparkles, type LucideIcon } from 'lucide-react';
import type { AppLanguage, NavTab } from '../types';
import { courseLessonCount, courseLink, courseProgressKey, courseTopics, readCourseProgress, spacedReviewDays } from '../ustazProgress';
import { AiResources } from './AiResources';
import { GettingStartedGuide } from './GettingStartedGuide';
import { TRANSLATIONS } from '../data/translations';
import { isSiteTabEnabled, type PublicSiteConfig } from '../siteConfig';

interface OverviewDashboardProps {
  lang: AppLanguage;
  setActiveTab: (tab: NavTab) => void;
  onQuickAsk: (prompt: string, persona?: string) => void;
  modules?: PublicSiteConfig['modules'];
}

const learningCopy = {
  ug: { title: 'AI ئۇستاز', description: 'باشلانغۇچتىن تەتقىقاتقىچە ئۈچ سەۋىيەلىك ئۇيغۇرچە ئۆگىنىش يولى.', action: 'دەرسلەرنى ئېچىش', levels: ['باشلانغۇچ', 'ئوتتۇرا', 'ئالىي'], available: '16 دەرس بار', intermediate: '8 دەرس بار', advanced: '8 دەرس · ئىككى يول' },
  en: { title: 'AI Tutor', description: 'A three-level Uyghur learning path from foundations to research.', action: 'Open lessons', levels: ['Beginner', 'Intermediate', 'Advanced'], available: '16 lessons available', intermediate: '8 lessons available', advanced: '8 lessons · two tracks' },
  tr: { title: 'Yapay Zekâ Eğitmeni', description: 'Temellerden araştırmaya, üç seviyeli Uygurca öğrenme yolu.', action: 'Dersleri aç', levels: ['Başlangıç', 'Orta', 'İleri'], available: '16 ders hazır', intermediate: '8 ders hazır', advanced: '8 ders · iki yol' },
  ar: { title: 'معلّم الذكاء الاصطناعي', description: 'مسار تعلّم بالأويغورية من الأساسيات إلى البحث، في ثلاثة مستويات.', action: 'افتح الدروس', levels: ['مبتدئ', 'متوسط', 'متقدم'], available: '١٦ درسًا متاحًا', intermediate: '٨ دروس متاحة', advanced: '٨ دروس · مساران' },
} satisfies Record<AppLanguage, { title: string; description: string; action: string; levels: [string, string, string]; available: string; intermediate: string; advanced: string }>;

const resumeCopy = {
  ug: { title:'دەرسنى داۋاملاشتۇرۇش', intro:'تۇنجى دەرستىن باشلاڭ. ئىلگىرىلىشىڭىز مۇشۇ كۆرگۈچتە ساقلىنىدۇ.', recent:'ئاخىرقى كۆرگەن دەرس', next:'كېيىنكى مەشىق', review:'قايتىلاشقا تېگىشلىك دەرس', start:'1-دەرسنى باشلاش', resume:'كەلگەن يېرىمدىن باشلايمەن', all:'تاماملانغان دەرسلەر', complete:'بارلىق دەرس تاماملاندى. خالىغان دەرستىن قايتىلاڭ.', project:'ئەمەلىي تۈر دەپتىرى', lesson:'دەرس' },
  en: { title:'Continue learning', intro:'Start with the first lesson. Progress stays in this browser.', recent:'Last lesson', next:'Next practice', review:'Lesson to review', start:'Start lesson 1', resume:'Pick up where you left off', all:'Lessons completed', complete:'You finished all lessons. Revisit any lesson.', project:'Project notebook', lesson:'Lesson' },
  tr: { title:'Öğrenmeye devam et', intro:'İlk dersten başlayın. İlerlemeniz bu tarayıcıda kalır.', recent:'Son ders', next:'Sıradaki alıştırma', review:'Tekrar edilecek ders', start:'1. derse başla', resume:'Kaldığın yerden devam et', all:'Tamamlanan ders', complete:'Tüm dersler tamamlandı. İstediğiniz dersi tekrar edin.', project:'Proje defteri', lesson:'Ders' },
  ar: { title:'تابع التعلّم', intro:'ابدأ بالدرس الأول. يبقى تقدّمك في هذا المتصفّح.', recent:'آخر درس', next:'التمرين التالي', review:'درس للمراجعة', start:'ابدأ الدرس الأول', resume:'تابع من حيث توقفت', all:'الدروس المكتملة', complete:'أكملت كل الدروس. راجع أي درس.', project:'دفتر المشاريع', lesson:'الدرس' },
} satisfies Record<AppLanguage, Record<string, string>>;

const spacingCopy = {
  ug: { due:'قايتىلاش ۋاقتى كەلدى', upcoming:'كېيىنكى قايتىلاش', days:'كۈنلۈك قايتىلاش' },
  en: { due:'Reviews due', upcoming:'Next review', days:'day review' },
  tr: { due:'Tekrar zamanı gelenler', upcoming:'Sonraki tekrar', days:'günlük tekrar' },
  ar: { due:'مراجعات حان وقتها', upcoming:'المراجعة التالية', days:'أيام للمراجعة' },
} satisfies Record<AppLanguage, Record<string, string>>;
const shortDate = (timestamp: number) => {
  const day = new Date(timestamp);
  return [day.getFullYear(), String(day.getMonth()+1).padStart(2, '0'), String(day.getDate()).padStart(2, '0')].join('-');
};

function browserCourseProgress() {
  try { return readCourseProgress(JSON.parse(accountStorage.getItem(courseProgressKey) || 'null')); } catch { return undefined; }
}

function useCourseProgress() {
  const [progress, setProgress] = useState(browserCourseProgress);
  useEffect(() => {
    const refresh = () => setProgress(browserCourseProgress());
    window.addEventListener('storage', refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 60_000);
    return () => { window.removeEventListener('storage', refresh); window.removeEventListener('pageshow', refresh); document.removeEventListener('visibilitychange', refresh); window.clearInterval(timer); };
  }, []);
  return progress;
}

type CourseProgress = ReturnType<typeof useCourseProgress>;
const roadmapCopy = {
 ug:{prompt:'Prompt ئىنژىنىرلىقى · 24 دەرس',roadmap:'مېنىڭ ئۆگىنىش يول خەرىتەم',tested:'سىناق ئىشلەنگەن دەرس',practice:'مەشىق يېزىلغان دەرس'},
 en:{prompt:'Prompt engineering · 24 lessons (Uyghur)',roadmap:'My learning roadmap',tested:'Lessons with quiz results',practice:'Lessons with practice drafts'},
 tr:{prompt:'Prompt mühendisliği · 24 ders (Uygurca)',roadmap:'Öğrenme yol haritam',tested:'Sınav sonucu olan dersler',practice:'Alıştırma yazılan dersler'},
 ar:{prompt:'هندسة الأوامر · 24 درسًا (الأويغورية)',roadmap:'خارطة تعلّمي',tested:'دروس لها نتائج اختبارات',practice:'دروس فيها مسودات تمارين'},
} as const;
const journeyCopy = {
  ug: { all: 'دەرس تىزىملىكى', review: 'دەرسلەرنى قايتىلاش', jump: 'ئۆگىنىش پىلانىڭىز' },
  en: { all: 'Course outline', review: 'Review lessons', jump: 'Your learning plan' },
  tr: { all: 'Ders planı', review: 'Dersleri tekrar et', jump: 'Öğrenme planınız' },
  ar: { all: 'خطة الدروس', review: 'راجع الدروس', jump: 'خطّة تعلّمك' },
} satisfies Record<AppLanguage, Record<string, string>>;

function courseAction(lang: AppLanguage, progress: CourseProgress) {
  const finished = progress?.completed === courseLessonCount;
  return {
    href: finished ? '/ustaz/learn#lesson-list' : courseLink(progress?.resume ?? progress?.current ?? 0),
    label: finished ? journeyCopy[lang].review : progress ? resumeCopy[lang].resume : resumeCopy[lang].start,
  };
}

function CourseContinue({ lang, progress }: { lang: AppLanguage; progress: CourseProgress }) {
  const c = resumeCopy[lang], spacing = spacingCopy[lang], action = courseAction(lang, progress), roadmap=roadmapCopy[lang];
  const lessonLabel = (index: number) => <>{c.lesson} {index + 1} · <bdi lang="ug" dir="rtl">{courseTopics[index]}</bdi></>;
  return <section className="studio-continue" aria-labelledby="studio-continue-title">
    <div><h2 id="studio-continue-title">{progress ? c.title : journeyCopy[lang].jump}</h2>
      {progress ? <p>{c.all}: <bdi>{progress.completed} / {courseLessonCount}</bdi></p> : <p>{c.intro}</p>}
      {progress?.completed === courseLessonCount && <p>{c.complete}</p>}
    </div>
    <a className="studio-learning-link" href={action.href}>{action.label}</a>
    {progress && <ul className="studio-continue-details">
      <li><a href={courseLink(progress.current)}>{c.recent}: {lessonLabel(progress.current)}</a></li>
      {progress.resume !== undefined && <li><a href={courseLink(progress.resume, 'practice')}>{c.next}: {lessonLabel(progress.resume)}</a></li>}
      {progress.needsReview !== undefined && <li><a href={courseLink(progress.needsReview, 'review')}>{c.review}: {lessonLabel(progress.needsReview)}</a></li>}
      {progress.nextReview && <li><a data-ustaz-spaced-review href={courseLink(progress.nextReview.lesson, 'spaced')}>
        {progress.dueCount ? spacing.due + ': ' + progress.dueCount : spacing.upcoming + ': ' + shortDate(progress.nextReview.dueAt)}
        {' · '}{spacedReviewDays[progress.nextReview.step]} {spacing.days}{' · '}{lessonLabel(progress.nextReview.lesson)}
      </a></li>}

    </ul>}
    <div className="studio-roadmap-links"><a className="studio-continue-notebook" href="/ustaz/learn#learning-roadmap" data-learning-roadmap>{roadmap.roadmap}</a><a className="studio-continue-notebook" href="/ustaz/projects">{c.project}</a><a className="studio-continue-notebook" href="/prompt/learn">{roadmap.prompt}</a></div>
    {progress&&<div className="studio-roadmap-stats"><span>{roadmap.tested}: <bdi>{progress.tested} / 32</bdi></span><span>{roadmap.practice}: <bdi>{progress.practiced} / 32</bdi></span></div>}
  </section>;
}

const learningAnchors = ['beginner','intermediate','advanced'] as const;

const copy = {
  ug:{hero:'سۈنئىي ئەقىلنى ئۇيغۇرچە ئۆگىنىڭ',desc:'قەدەممۇ قەدەم دەرس، ئەمەلىي كود مەشىقى ۋە ئىشەنچلىك ئۆگىنىش مەنبەلىرى.',prompt:'سۈنئىي ئەقىل ھەققىدە نېمە بىلگۈڭىز بار؟',ask:'سوراش',tools:'ئۆگىنىشكە ياردەمچى قوراللار',assistant:'AI ياردەمچىسى'},
  en:{hero:'Learn AI in Uyghur',desc:'Step-by-step lessons, practical coding exercises, and reliable study resources.',prompt:'What would you like to know about AI?',ask:'Ask AI',tools:'Study tools',assistant:'AI assistant'},
  tr:{hero:'Yapay zekâyı Uygurca öğrenin',desc:'Adım adım dersler, uygulamalı kod alıştırmaları ve güvenilir kaynaklar.',prompt:'Yapay zekâ hakkında ne öğrenmek istersiniz?',ask:'Sor',tools:'Öğrenme araçları',assistant:'Yapay zekâ asistanı'},
  ar:{hero:'تعلّم الذكاء الاصطناعي بالأويغورية',desc:'دروس تدريجية وتمارين برمجة عملية ومصادر تعلّم موثوقة.',prompt:'ماذا تريد أن تعرف عن الذكاء الاصطناعي؟',ask:'اسأل',tools:'أدوات التعلّم',assistant:'مساعد الذكاء الاصطناعي'},
} satisfies Record<AppLanguage, Record<string, string>>;

type Shortcut = { id: NavTab; title: string; icon: LucideIcon };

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
  lang, setActiveTab, onQuickAsk, modules,
}: OverviewDashboardProps) {
  const t = TRANSLATIONS[lang];
  const c = copy[lang];
  const learning = learningCopy[lang];
  const [quickInput, setQuickInput] = useState('');
  const progress = useCourseProgress();
  const action = courseAction(lang, progress);
  const enabled = (id: NavTab) => isSiteTabEnabled(id, modules);
  const tools: Shortcut[] = [
    { id:'assistant', title:c.assistant, icon:Bot },
    { id:'codingStudio', title:t.codingStudio || t.codeGuruCardTitle, icon:Code2 },
    { id:'webReader', title:lang==='ug'?'ماقالە ئوقۇغۇچ':t.webreader, icon:Globe },
    { id:'knowledge', title:t.knowledge, icon:BookOpen },
  ];
  const studyTools=tools.filter(({id})=>enabled(id));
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
          <p className="studio-eyebrow"><Sparkles size={16} aria-hidden="true" />{t.appName}</p>
          <h1 id="studio-hero-title">{c.hero}</h1>
          <p className="studio-hero-description">{c.desc}</p>
          <div className="studio-hero-actions">
            <a className="studio-hero-start" href={action.href} data-learning-start><BookOpen size={20} aria-hidden="true" />{action.label}</a>
            <a className="studio-hero-outline" href="/ustaz/learn#levels-title">{journeyCopy[lang].all}</a>
          </div>
          {enabled('assistant') && (
            <form className="studio-prompt" onSubmit={handleQuickSubmit}>
              <Sparkles size={19} className="studio-prompt-icon" aria-hidden="true" />
              <input type="text" id="hero-quick-ai-input" aria-label={c.prompt} placeholder={c.prompt}
                value={quickInput} onChange={e => setQuickInput(e.target.value)} />
              <button type="submit" id="hero-quick-ai-submit-btn" disabled={!quickInput.trim()}>{c.ask}</button>
            </form>
          )}
        </div>
        <WorkspaceIllustration />
      </section>

      <GettingStartedGuide lang={lang} returning={Boolean(progress)} action={action} navigate={setActiveTab} />

      <CourseContinue lang={lang} progress={progress} />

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
                <span>{i===0 ? learning.available : i===1 ? learning.intermediate : learning.advanced}</span>
                {progress&&<span className="studio-level-progress"><progress value={progress.levels[i].done} max={progress.levels[i].total} aria-label={learning.levels[i]+' · '+resumeCopy[lang].all}/><bdi>{progress.levels[i].done} / {progress.levels[i].total}</bdi></span>}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <AiResources lang={lang}/>
      {studyTools.length>0&&<section aria-labelledby="studio-tools">
        <div className="studio-section-head"><h2 id="studio-tools">{c.tools}</h2></div>
        <div className="studio-tools-list">
          {studyTools.map(({id,title,icon:Icon})=>(
            <button type="button" key={id} data-learning-tool={id} onClick={()=>setActiveTab(id)}>
              <Icon size={18} aria-hidden="true"/><span>{title}</span>
            </button>
          ))}
        </div>
      </section>}
    </div>
  );
}
