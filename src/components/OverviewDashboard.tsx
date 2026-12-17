import { useState, type FormEvent } from 'react';
import { BookOpen, Bot, Code2, Globe, Sparkles, type LucideIcon } from 'lucide-react';
import type { AppLanguage, NavTab } from '../types';
import { AiResources } from './AiResources';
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

const learningAnchors = ['beginner','intermediate','advanced'] as const;

const copy = {
  ug:{brand:'مىنىڭ ياردەمچىم',hero:'سۈنئىي ئەقىلنى ئۇيغۇرچە ئۆگىنىڭ',desc:'قەدەممۇ قەدەم دەرس، ئەمەلىي كود مەشىقى ۋە ئىشەنچلىك ئۆگىنىش مەنبەلىرى.',prompt:'سۈنئىي ئەقىل ھەققىدە نېمە بىلگۈڭىز بار؟',ask:'سوراش',tools:'ئۆگىنىشكە ياردەمچى قوراللار',assistant:'AI ياردەمچىسى'},
  en:{brand:'My Assistant',hero:'Learn AI in Uyghur',desc:'Step-by-step lessons, practical coding exercises, and reliable study resources.',prompt:'What would you like to know about AI?',ask:'Ask AI',tools:'Study tools',assistant:'AI assistant'},
  tr:{brand:'Asistanım',hero:'Yapay zekâyı Uygurca öğrenin',desc:'Adım adım dersler, uygulamalı kod alıştırmaları ve güvenilir kaynaklar.',prompt:'Yapay zekâ hakkında ne öğrenmek istersiniz?',ask:'Sor',tools:'Öğrenme araçları',assistant:'Yapay zekâ asistanı'},
  ar:{brand:'مساعدي',hero:'تعلّم الذكاء الاصطناعي بالأويغورية',desc:'دروس تدريجية وتمارين برمجة عملية ومصادر تعلّم موثوقة.',prompt:'ماذا تريد أن تعرف عن الذكاء الاصطناعي؟',ask:'اسأل',tools:'أدوات التعلّم',assistant:'مساعد الذكاء الاصطناعي'},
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
                <span>{i===0 ? learning.available : i===1 ? learning.intermediate : learning.advanced}</span>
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
