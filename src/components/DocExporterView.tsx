import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { localDay } from '../utils/workspaceDates';
import {
  FileDown,
  Printer,
  Copy,
  Check,
  FileText,
  Layers,
  Sparkles,
  Download,
  Share2,
  Eye,
  CheckSquare,
  BookOpen,
  Target,
  Mic,
  Calendar,
  Code
} from 'lucide-react';
import {
  TaskItem,
  CalendarEvent,
  KnowledgeDoc,
  ProjectBlueprint,
  HabitItem,
  DailyStandupRecord,
  VoiceMemo,
  OKRGoal,
  FlashcardDeck,
  AppLanguage,
} from '../types';

interface DocExporterViewProps {
  tasks: TaskItem[];
  events: CalendarEvent[];
  knowledgeDocs: KnowledgeDoc[];
  blueprints: ProjectBlueprint[];
  standupRecords: DailyStandupRecord[];
  voiceMemos: VoiceMemo[];
  okrGoals: OKRGoal[];
  flashcardDecks: FlashcardDeck[];
  habits?: HabitItem[];
  language: AppLanguage;
  isRTL: boolean;
}

type ExportTemplateType =
  | 'standup'
  | 'blueprint'
  | 'knowledge'
  | 'okr'
  | 'flashcards'
  | 'voicememos'
  | 'full-summary';

export const DocExporterView: React.FC<DocExporterViewProps> = ({
  tasks,
  events,
  knowledgeDocs,
  blueprints,
  standupRecords,
  voiceMemos,
  okrGoals,
  flashcardDecks,
  habits = [],
  language,
  isRTL,
}) => {
  const [selectedTemplate, setSelectedTemplate] = useState<ExportTemplateType>('full-summary');
  const [format, setFormat] = useState<'markdown' | 'text' | 'json' | 'pdf'>('markdown');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const copySequence = useRef(0);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const invalidateCopy = () => {
    ++copySequence.current; if(copyTimer.current) clearTimeout(copyTimer.current);
    setCopied(false); setCopyError(false); setDownloadError(false);
  };
  useEffect(()=>()=>{++copySequence.current;if(copyTimer.current)clearTimeout(copyTimer.current);},[]);
  const emptyText = language === 'ug' ? 'تېخى ساقلانغان خاتىرە يوق.' : 'No saved records yet.';
  const noValue = language === 'ug' ? 'يېزىلمىغان' : 'Not recorded';

  // Generate document text based on selected template
  const generateDocContent = (): string => {
    const todayStr = localDay();

    switch (selectedTemplate) {
      case 'standup': {
        const latestStandup = standupRecords[0];
        if (!latestStandup) return `# كۈندىلىك خىزمەت دوكلاتى (Daily Standup Report)\n\n${emptyText}`;
        return `# 📋 كۈندىلىك خىزمەت نەتىجە دوكلاتى (Daily Standup Report)
**تارقىتىلغان ۋاقىت (Date):** ${latestStandup?.date || todayStr}  
**كەيپىيات ۋە زېھىن (Mood/Energy):** ${latestStandup.mood || noValue} (ئېنېرگىيە: ${latestStandup.energyLevel ?? noValue}/5)

---

## 🎯 تاماملىغان ئاساسلىق ئىشلار (Accomplished)
${latestStandup.accomplished.map((item) => `- [x] ${item}`).join('\n') || noValue}

## 🚧 كېيىنكى نىشان ۋە پىلانلار (Next Goals)
${latestStandup.tomorrowGoals.map((item) => `- [ ] ${item}`).join('\n') || noValue}

## 💡 خۇلاسە ۋە تەپەككۇر (Reflection)
${latestStandup.reportMarkdown || noValue}

> **كۈندىلىك ھېكمەت:** "${latestStandup.motivationalQuote || noValue}"
`;
      }

      case 'blueprint': {
        return `# 🏛️ سىستېما لايىھە قۇرۇلما پىلانى (System Architecture Blueprint)

${blueprints.map(b => `## ${b.title}
**Status:** ${b.status}
**Tech stack:** ${b.techStack.join(', ') || noValue}

${b.description || noValue}

${b.architectureDiagram || ''}

### Files
${b.files.map(f => `- ${f.path} (${f.language})`).join('\n') || noValue}`).join('\n---\n') || emptyText}`;
      }

      case 'okr': {
        return `# 🎯 ئىستراتېگىيىلىك OKR نىشان ۋە قەدەم باسقۇچلار (Strategic OKRs)
**تەييارلانغان ۋاقىت:** ${todayStr}

${okrGoals
  .map(
    (g, idx) => `## ${idx + 1}. ${g.title}
**Objective (ئوبيېكتىپ نىشان):** ${g.objective}  
**ۋاقىت دائىرىسى:** ${g.quarter} | **ھالىتى:** ${String(g.status ?? noValue).toUpperCase()}

### 📊 Key Results (ئۆلچەملىك نەتىجىلەر):
${g.keyResults
  .map(
    (kr) => `- **${kr.title}**: ${kr.currentValue}/${kr.targetValue} ${kr.unit} (${kr.progressPercentage}%)
  ${kr.milestones.map((m) => `  * [${m.completed ? 'x' : ' '}] ${m.title}`).join('\n')}`
  )
  .join('\n\n')}

> **AI ئىستراتېگىيىلىك يېتەكچىلىكى:** ${g.aiStrategicAdvice || noValue}
`
  )
  .join('\n---\n\n')}
`;
      }

      case 'flashcards': {
        return `# 🗂️ بىلىم كارتىلىرى ۋە تەتقىقات كۆرسەتمىسى (Flashcard Study Guide)
**تۈر سانى:** ${flashcardDecks.length} قاپ | **سېلىنغان كۈن:** ${todayStr}

${flashcardDecks
  .map(
    (deck) => `## 📚 ${deck.title} (${deck.category})
${deck.description}

### سوئال ۋە جاۋابلار (Cards):
${deck.cards
  .map(
    (c, i) => `#### Q${i + 1}: ${c.front}
- **جاۋاب (Answer):** ${c.back}
- **ئەسكەرتىش (Hint):** ${c.hint || 'يوق'} (قىيىنلىقى: ${c.difficulty})`
  )
  .join('\n\n')}
`
  )
  .join('\n---\n\n')}
`;
      }

      case 'voicememos': {
        return `# 🎙️ ئاۋازلىق خاتىرىلەر ۋە يىغىن خۇلاسىسى (Voice Memos Dossier)
**خاتىرە سانى:** ${voiceMemos.length} دانە | **كۈن:** ${todayStr}

${voiceMemos
  .map(
    (m, i) => `## ${i + 1}. 🎙️ ${m.title}
- **سۆزلەنگەن ۋاقىت:** ${new Date(m.createdAt).toLocaleDateString()} (${m.durationSec}s)
- **كاتېگورىيە:** ${String(m.category ?? noValue).toUpperCase()} | **خەتكۈشلەر:** ${m.tags.join(', ')}

### 🌟 خۇلاسە (Summary):
${m.summary}

### ✍️ تولۇق يازما (Transcript):
${m.transcript}

### ✅ ھەرىكەت تەۋسىيەلىرى (Action Items):
${m.actionItems.map((item) => `- [ ] ${item}`).join('\n')}
`
  )
  .join('\n---\n\n')}
`;
      }

      case 'knowledge': {
        return `# 🧠 بىلىم ئامبىرى ماقالىلەر جەۋھىرى (Knowledge Base Master Dossier)
**ساقلانغان ھۆججەتلەر:** ${knowledgeDocs.length} پارچە

${knowledgeDocs
  .map(
    (doc, i) => `## ${i + 1}. 📄 ${doc.title}
- **تىپى:** ${String(doc.fileType ?? noValue).toUpperCase()} | **تەۋەلىكى:** ${doc.tags.join(', ')}

### مەزمۇن يادروسى (Summary):
${doc.summary || noValue}

### ئەسلى مەزمۇن (Original content):
${doc.content || noValue}

### مۇھىم نۇقتىلار (Key Insights):
${(doc.keyInsights || []).map((k) => `- 💡 ${k}`).join('\n') || noValue}

---
`
  )
  .join('\n')}
`;
      }

      default: {
        // Full System Master Executive Dossier
        return `# 🌐 پۈتۈن سىستېما خىزمەت ۋە لايىھە دوكلاتى (Executive Workspace Dossier)
**تارقىتىلغان ۋاقىت:** ${todayStr}  
**سۇپا:** ئەقلىي ياردەمچى & لايىھە مەركىزى (Smart Assistant & Blueprint Hub)

---

## 1. 📊 خىزمەت ئۈنۈمى ۋە ۋەزىپە ئەھۋالى
- **جەمئىي پىلانلانغان ۋەزىپە:** ${tasks.length} دانە
- **تاماملانغان نىسبىتى:** ${tasks.length > 0 ? Math.round((tasks.filter((t) => t.completed).length / tasks.length) * 100) : 0}%
- **ئاكتىپ ئادەت تۈرلىرى:** ${habits.length} دانە
- **خاتىرىلەنگەن يىغىن/ئاۋاز:** ${voiceMemos.length} دانە

## 2. 🎯 ئاساسلىق نىشانلار (Top OKRs)
${okrGoals.slice(0, 2).map((g) => `- **${g.title}**: ${g.objective} (${g.status})`).join('\n')}

## 3. 🧠 بىلىم ئامبىرى ۋە لايىھە كۆرسەتكۈچى
- **بىلىم ھۆججەتلىرى:** ${knowledgeDocs.length} دانە
- **ئۆگىنىش قاپلىرى:** ${flashcardDecks.length} قاپ
- **تۈر لايىھەلىرى (Project blueprints):** ${blueprints.length}
- **كالېندار خاتىرىلىرى (Calendar entries):** ${events.length}

> **ئەسكەرتىش:** بۇ ھۆججەت ساقلانغان خىزمەت خاتىرىلىرىدىن ئاپتوماتىك تەييارلاندى. / Generated from saved workspace records.
`;
      }
    }
  };

  // Export only the sections represented by the selected document. JSON must not
  // silently include unrelated private tasks, notes or voice transcripts.
  function selectedData() {
    switch (selectedTemplate) {
      case 'standup': return { standupRecords: standupRecords.slice(0, 1).map(({id,date,mood,energyLevel,accomplished,tomorrowGoals,reportMarkdown,motivationalQuote})=>({id,date,mood,energyLevel,accomplished,tomorrowGoals,reportMarkdown,motivationalQuote})) };
      case 'blueprint': return { blueprints: blueprints.map(({id,title,category,description,techStack,architectureDiagram,status,files})=>({id,title,category,description,techStack,architectureDiagram,status,files:files.map(({path,language})=>({path,language}))})) };
      case 'knowledge': return { knowledgeDocs: knowledgeDocs.map(({id,title,fileType,content,summary,keyInsights,tags,uploadedAt,sizeKb})=>({id,title,fileType,content,summary,keyInsights,tags,uploadedAt,sizeKb})) };
      case 'okr': return { okrGoals: okrGoals.map(({id,title,objective,quarter,status,keyResults,aiStrategicAdvice})=>({id,title,objective,quarter,status,aiStrategicAdvice,keyResults:keyResults.map(({id,title,currentValue,targetValue,unit,progressPercentage,milestones})=>({id,title,currentValue,targetValue,unit,progressPercentage,milestones:milestones.map(({id,title,completed})=>({id,title,completed}))}))})) };
      case 'flashcards': return { flashcardDecks: flashcardDecks.map(({id,title,category,description,cards})=>({id,title,category,description,cards:cards.map(({id,front,back,hint,difficulty})=>({id,front,back,hint,difficulty}))})) };
      case 'voicememos': return { voiceMemos: voiceMemos.map(({id,title,transcript,durationSec,createdAt,summary,actionItems,tags,category})=>({id,title,transcript,durationSec,createdAt,summary,actionItems,tags,category})) };
      default: return { totals: { tasks: tasks.length, completedTasks: tasks.filter(t => t.completed).length, events: events.length, habits: habits.length, knowledgeDocs: knowledgeDocs.length, blueprints: blueprints.length, flashcardDecks: flashcardDecks.length, voiceMemos: voiceMemos.length }, topGoals: okrGoals.slice(0,2).map(({title,objective,status}) => ({title,objective,status})) };
    }
  }
  const docContent = generateDocContent();
  const jsonContent = JSON.stringify({ template: selectedTemplate, exportDate: localDay(), ...selectedData() }, null, 2);
  const visibleContent = format === 'json' ? jsonContent : docContent;

  const handleCopy = async () => {
    invalidateCopy();
    const seq = copySequence.current;
    try {
      await navigator.clipboard.writeText(visibleContent);
      // Copy may complete after changing template or format. Never claim
      // the newly visible document was copied by an older request.
      if (seq!==copySequence.current) return;
      setCopied(true);
      copyTimer.current=setTimeout(() => {if(seq===copySequence.current)setCopied(false);},2000);
    } catch { if(seq===copySequence.current)setCopyError(true); }
  };

  const handleDownload = () => {
    setDownloadError(false);
    if (format === 'pdf') { handlePrintPDF(); return; }
    let url:string|null=null;
    try {
      const ext = format === 'json' ? 'json' : format === 'text' ? 'txt' : 'md';
      const mime = format === 'json' ? 'application/json' : format === 'text' ? 'text/plain;charset=utf-8' : 'text/markdown;charset=utf-8';
      const blob = new Blob([visibleContent], { type: mime });
      url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `export-${selectedTemplate}-${Date.now()}.${ext}`;
      document.body.append(link);
      try { link.click(); } finally { link.remove(); }
    } catch { setDownloadError(true); }
    finally { if(url){const release=url;setTimeout(()=>URL.revokeObjectURL(release),1000);} }
  };

  const handlePrintPDF = () => {
    setDownloadError(false);
    try { window.print(); } catch { setDownloadError(true); }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-purple-600/15 via-indigo-600/10 to-pink-600/15 border border-purple-500/25 rounded-2xl p-6 relative overflow-hidden backdrop-blur-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400 text-xs font-semibold uppercase tracking-wider mb-2 border border-purple-500/20">
              <FileDown className="w-3.5 h-3.5" />
              {language === 'ug' ? 'ھۆججەت ستۇدىيىسى & ئېكسپورت' : 'Document Studio'}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-neutral-100">
              {language === 'ug'
                ? '📑 ئەقلىي ھۆججەت چىقىرىش & مەتبەئە مەركىزى'
                : language === 'tr'
                ? '📑 Akıllı Belge ve PDF Dışa Aktarma Merkezi'
                : language === 'ar'
                ? '📑 استوديو المستندات وتصدير PDF المتقدم'
                : '📑 Smart Doc Studio & Multi-Format Exporter'}
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-300 mt-1 max-w-2xl">
              {language === 'ug'
                ? 'تاللانغان پىلان، دوكلات ياكى خاتىرىلەرنى PDF، Markdown، تېكىست ياكى JSON ھالىتىدە چىقىرىڭ ۋە باسمىغا بېرىڭ.'
                : 'Export selected workspace records as PDF (print), Markdown, plain text, or JSON.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              id="print-pdf-doc-btn"
              onClick={handlePrintPDF}
              className="flex items-center gap-2 px-4 py-2.5 bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-semibold text-xs rounded-xl shadow cursor-pointer hover:bg-neutral-800 transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>{language === 'ug' ? 'PDF قىلىپ بېسىش (Print)' : 'Print / Save as PDF'}</span>
            </button>
            <button
              id="download-doc-btn"
              onClick={handleDownload}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold text-xs rounded-xl shadow-md cursor-pointer transition-all"
            >
              <Download className="w-4 h-4" />
              <span>{format === 'pdf' ? (language === 'ug' ? 'PDF قىلىپ بېسىش' : 'Print / Save as PDF') : (language === 'ug' ? 'ھۆججەت چۈشۈرۈش' : 'Download File')}</span>
            </button>
          </div>
        </div>
      </div>

      <p className="text-xs text-neutral-600 dark:text-neutral-300">{language==='ug'?'ئېكسپورت ھۆججىتىدە تاللانغان شەخسىي خاتىرىلەر بولۇشى مۇمكىن. ھەمبەھىرلەشتىن بۇرۇن كۆرۈنۈشنى تەكشۈرۈڭ.':'The exported document may contain selected private records. Review the preview before sharing it.'}</p>
      {downloadError && <p role="alert" className="p-3 text-red-700">{language==='ug'?'چۈشۈرۈش ياكى بېسىش مەغلۇپ بولدى؛ باشقا فورماتنى سىناڭ.':'Could not start download or printing; try another format.'}</p>}
      {/* Control Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Config Panel (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Template Selection */}
          <div className="bg-white dark:bg-neutral-800/90 border border-neutral-200/80 dark:border-neutral-700/80 rounded-2xl p-5 shadow-xs space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              {language === 'ug' ? '1. ھۆججەت قېلىپىنى تاللاڭ' : '1. Select Document Template'}
            </h3>

            <div className="space-y-1.5">
              {[
                { id: 'full-summary', icon: Layers, labelUg: '🌐 ئومۇمىي سىستېما دوكلاتى', labelEn: '🌐 Master System Dossier' },
                { id: 'standup', icon: CheckSquare, labelUg: '📋 كۈندىلىك Standup خۇلاسىسى', labelEn: '📋 Daily Standup Summary' },
                { id: 'blueprint', icon: FileText, labelUg: '🏛️ سىستېما لايىھە قۇرۇلمىسى', labelEn: '🏛️ Architecture Blueprint' },
                { id: 'okr', icon: Target, labelUg: '🎯 OKR نىشان ۋە قەدەم باسقۇچلار', labelEn: '🎯 Strategic OKRs' },
                { id: 'voicememos', icon: Mic, labelUg: '🎙️ ئاۋازلىق خاتىرىلەر & يىغىن', labelEn: '🎙️ Voice Memos Dossier' },
                { id: 'flashcards', icon: BookOpen, labelUg: '🗂️ بىلىم كارتىلىرى & تەتقىقات', labelEn: '🗂️ Flashcards Study Guide' },
                { id: 'knowledge', icon: Sparkles, labelUg: '🧠 بىلىم ئامبىرى ئارخىپى', labelEn: '🧠 Knowledge Vault Archive' },
              ].map((tpl) => {
                const IconComponent = tpl.icon;
                const isSelected = selectedTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    aria-pressed={isSelected}
                    onClick={() => { invalidateCopy(); setSelectedTemplate(tpl.id as ExportTemplateType); }}
                    className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-xs font-medium transition-all text-start cursor-pointer ${
                      isSelected
                        ? 'bg-purple-50 dark:bg-purple-950/40 border border-purple-500/50 text-purple-700 dark:text-purple-300 font-bold'
                        : 'bg-neutral-50 dark:bg-neutral-900/40 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-transparent'
                    }`}
                  >
                    <IconComponent className="w-4 h-4 text-purple-500 shrink-0" />
                    <span>{language === 'ug' ? tpl.labelUg : tpl.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Format Selection */}
          <div className="bg-white dark:bg-neutral-800/90 border border-neutral-200/80 dark:border-neutral-700/80 rounded-2xl p-5 shadow-xs space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              {language === 'ug' ? '2. ھۆججەت فورماتى' : '2. Output Format'}
            </h3>

            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { id: 'markdown', label: 'Markdown (.md)' },
                { id: 'text', label: 'Plain Text (.txt)' },
                { id: 'json', label: 'Raw JSON (.json)' },
                { id: 'pdf', label: 'Printable PDF' },
              ].map((fmt) => (
                <button
                  key={fmt.id}
                  aria-pressed={format===fmt.id}
                  onClick={() => { invalidateCopy(); setFormat(fmt.id as typeof format); }}
                  className={`p-2.5 rounded-xl text-center font-medium transition-colors cursor-pointer border ${
                    format === fmt.id
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-neutral-50 dark:bg-neutral-900/50 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-neutral-300'
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Live Document Preview (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white dark:bg-neutral-800/90 border border-neutral-200/80 dark:border-neutral-700/80 rounded-2xl shadow-sm overflow-hidden flex flex-col">
            {/* Action Bar */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-700 bg-neutral-50/50 dark:bg-neutral-900/40">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-500" />
                <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                  {language === 'ug' ? 'ھۆججەت كۆرۈنۈشى (Live Preview)' : 'Live Document Preview'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  id="copy-doc-content-btn"
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 text-neutral-700 dark:text-neutral-300 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>{language === 'ug' ? 'نۇسخىلاندى!' : 'Copied!'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>{language === 'ug' ? 'نۇسخىلاش' : 'Copy'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {copyError && <p role="alert" className="p-3 text-red-700">{language === 'ug' ? 'نۇسخىلىغىلى بولمىدى؛ ھۆججەتنى چۈشۈرۈڭ.' : 'Copy failed; download the file instead.'}</p>}
            {/* Print only a body-level portal, rather than relying on :has() (unsupported in older WebViews).
                Direct-child hiding removes the workspace and unrelated private records from the printed layout. */}
            <style>{`
              #intil-print-root { display: none; }
              @media print {
                html, body { margin: 0 !important; padding: 0 !important; height: auto !important; overflow: visible !important; background: white !important; color: black !important; }
                body > :not(#intil-print-root) { display: none !important; }
                #intil-print-root { display: block !important; position: static !important; width: auto !important; height: auto !important; max-height: none !important; overflow: visible !important; color: black !important; background: white !important; padding: 0 !important; margin: 0 !important; white-space: pre-wrap !important; word-wrap: break-word; overflow-wrap: anywhere; }
              }
            `}</style>
            {createPortal(<div id="intil-print-root" lang={language} dir={isRTL ? 'rtl' : 'ltr'}>{visibleContent}</div>, document.body)}
            {/* Document Content View */}
            <div id="intil-doc-print" className="p-8 max-h-[620px] overflow-y-auto font-sans leading-relaxed text-sm bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap break-words [overflow-wrap:anywhere] selection:bg-purple-500/20">
              {visibleContent}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
