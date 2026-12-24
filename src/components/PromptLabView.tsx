import { readToolResult, toolFailure } from '../utils/toolResults';
import React, { useState, useRef, useEffect } from 'react';
import {
  Terminal,
  Sparkles,
  Play,
  Copy,
  Check,
  Plus,
  Trash2,
  Code,
  Mail,
  BookOpen,
  Globe,
  FileText,
  RotateCw,
  Sliders,
  BookmarkPlus,
} from 'lucide-react';
import { AppLanguage, PromptTemplate, PromptVariable } from '../types';
import { fillPrompt, promptPlaceholderNames, PROMPT_SYSTEM_LIMIT, PROMPT_TEXT_LIMIT, validPromptInput, readablePromptTemplate } from '../utils/creationToolInputs';
import { workspaceItemId } from '../utils/taskManagement';

interface PromptLabViewProps {
  lang: AppLanguage;
  templates: PromptTemplate[];
  onAddTemplate: (tpl: PromptTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onSaveResultAsNote: (title: string, content: string) => void;
}

export const PromptLabView: React.FC<PromptLabViewProps> = ({
  lang,
  templates,
  onAddTemplate,
  onDeleteTemplate,
  onSaveResultAsNote,
}) => {
  const c = {
    ug:{run:'ئىجرا قىلىش (Run)',running:'ئىجرا قىلىنىۋاتىدۇ...',copy:'كۆچۈرۈش',copied:'كۆچۈرۈلدى',save:'خاتىرىگە ساقلاش',saved:'خاتىرىلەندى',privacy:'سىستېما بۇيرۇقى ۋە تولدۇرۇلغان تەلەپ Gemini غا يوللىنىدۇ. مەخپىي ئۇچۇر كىرگۈزمەڭ.',preview:'AI غا يوللىنىدىغان تېكىست',missing:'تولدۇرۇلمىغان ئۆزگەرگۈچى',tooLong:'تەلەپ بەك ئۇزۇن.',empty:'بۇ تۈردە قېلىپ يوق.',variable:'ئۆزگەرگۈچى',label:'بەلگە',add:'قوشۇش',remove:'ئۆچۈرۈش',cancel:'بىكار قىلىش',saveTemplate:'ساقلاش',title:'ئەندىزە ئىسمى',description:'چۈشەندۈرۈش',system:'سىستېما بۇيرۇقى',prompt:'بۇيرۇق تېكىستى ({{var}})',invalidVar:'ئۆزگەرگۈچى نامىنى تەكرارلىماڭ؛ نام ۋە بەلگە كىرگۈزۈڭ.',undeclared:'قېلىپتىكى بارلىق ئۆزگەرگۈچىلەرگە ئېنىقلىما بېرىڭ.',cancelWait:'كۈتۈشنى توختىتىش'},
    en:{run:'Run',running:'Running…',copy:'Copy',copied:'Copied',save:'Save to Notes',saved:'Saved',privacy:'The system instruction and filled prompt are sent to Gemini. Avoid confidential information.',preview:'Text to send to AI',missing:'Missing variables',tooLong:'The prompt is empty or too long.',empty:'No templates in this category.',variable:'Variable',label:'Label',add:'Add',remove:'Remove',cancel:'Cancel',saveTemplate:'Save',title:'Template title',description:'Description',system:'System instruction',prompt:'Prompt text ({{var}})',invalidVar:'Use a unique variable name and label.',undeclared:'Declare every variable used in the template.',cancelWait:'Cancel waiting'},
    tr:{run:'Çalıştır',running:'Çalıştırılıyor…',copy:'Kopyala',copied:'Kopyalandı',save:'Notlara kaydet',saved:'Kaydedildi',privacy:'Sistem talimatı ve doldurulmuş istem Gemini’ye gönderilir. Gizli bilgi eklemeyin.',preview:'AI’ye gönderilecek metin',missing:'Eksik değişkenler',tooLong:'İstem boş veya çok uzun.',empty:'Bu kategoride şablon yok.',variable:'Değişken',label:'Etiket',add:'Ekle',remove:'Kaldır',cancel:'İptal',saveTemplate:'Kaydet',title:'Şablon başlığı',description:'Açıklama',system:'Sistem talimatı',prompt:'İstem metni ({{var}})',invalidVar:'Benzersiz değişken adı ve etiket kullanın.',undeclared:'Şablondaki her değişkeni tanımlayın.',cancelWait:'Beklemeyi iptal et'},
    ar:{run:'تشغيل',running:'جار التشغيل…',copy:'نسخ',copied:'تم النسخ',save:'حفظ في الملاحظات',saved:'تم الحفظ',privacy:'يرسل أمر النظام والنص المكتمل إلى Gemini. تجنب المعلومات السرية.',preview:'النص الذي سيرسل إلى AI',missing:'متغيرات ناقصة',tooLong:'النص فارغ أو طويل جداً.',empty:'لا توجد قوالب في هذه الفئة.',variable:'متغير',label:'تسمية',add:'إضافة',remove:'إزالة',cancel:'إلغاء',saveTemplate:'حفظ',title:'عنوان القالب',description:'الوصف',system:'أمر النظام',prompt:'نص الأمر ({{var}})',invalidVar:'استخدم اسم متغير فريداً وتسمية.',undeclared:'عرّف كل متغير مستخدم في القالب.',cancelWait:'إلغاء الانتظار'},
  }[lang];
  const activeRun = useRef<AbortController | null>(null);
  useEffect(() => () => activeRun.current?.abort(), []);
  const [toolError, setToolError] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(templates[0]?.id || '');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [variableValues, setVariableValues] = useState<Record<string, string>>({});
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [outputResult, setOutputResult] = useState<string>('');
  const [copyFailed, setCopyFailed] = useState(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [savedNote, setSavedNote] = useState<boolean>(false);
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);

  // New template form state
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<PromptTemplate['category']>('custom');
  const [newDesc, setNewDesc] = useState('');
  const [newSystemPrompt, setNewSystemPrompt] = useState('');
  const [newUserPrompt, setNewUserPrompt] = useState('');
  const [newVarName, setNewVarName] = useState('');
  const [newVarLabel, setNewVarLabel] = useState('');
  const [newVarList, setNewVarList] = useState<PromptVariable[]>([]);
  const [templateError, setTemplateError] = useState(false);

  const readableTemplates = templates.filter(readablePromptTemplate);
  const getFilteredTemplates = (category: string) =>
    category === 'all' ? readableTemplates : readableTemplates.filter(t => category === 'custom' ? (t.isCustom || t.category === 'custom') : t.category === category);
  const filteredTemplates = getFilteredTemplates(categoryFilter);
  const selectedTemplate = filteredTemplates.find(t => t.id === selectedTemplateId) || filteredTemplates[0];
  const invalidateRun = () => {
    activeRun.current?.abort();
    activeRun.current = null;
    setIsRunning(false);
    setOutputResult('');
    setToolError(false);
    setSavedNote(false);
    setCopied(false);
    setCopyFailed(false);
  };
  const resetRun = () => { invalidateRun(); setVariableValues({}); };
  // Also guard against externally replaced/deleted templates and changed UI language.
  const templateFingerprint = selectedTemplate ? JSON.stringify(selectedTemplate) : '';
  useEffect(() => { resetRun(); }, [templateFingerprint]);
  useEffect(() => { invalidateRun(); }, [lang]);

  const getVariableValue = (varName: string, defaultValue = '') => {
    return Object.hasOwn(variableValues, varName) ? variableValues[varName] : defaultValue;
  };
  const handleVariableChange = (varName: string, val: string) => {
    invalidateRun();
    setVariableValues(prev => ({ ...prev, [varName]: val }));
  };
  const resolved = selectedTemplate
    ? fillPrompt(selectedTemplate.userPromptTemplate, selectedTemplate.variables, variableValues)
    : {filled:'', missing:[]};
  const promptInput = {systemPrompt:selectedTemplate?.systemPrompt || '', filledPrompt:resolved.filled, language:lang};
  const canRun = !!selectedTemplate && resolved.missing.length === 0 && validPromptInput(promptInput);

  const handleRunPrompt = async () => {
    if (!canRun || activeRun.current) return;
    invalidateRun();
    const request = new AbortController();
    activeRun.current = request;
    setIsRunning(true);
    try {
      const res = await fetch('/api/run-prompt-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(promptInput),
        signal: request.signal,
      });
      const data = await readToolResult(res, 'run-prompt-template');
      if (activeRun.current === request) setOutputResult(data.result);
    } catch {
      if (activeRun.current === request && !request.signal.aborted) setToolError(true);
    } finally {
      if (activeRun.current === request) {
        activeRun.current = null;
        setIsRunning(false);
      }
    }
  };

  const handleCopy = async () => {
    if (!outputResult) return;
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(outputResult);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { setCopied(false); setCopyFailed(true); }
  };

  const handleSaveNote = () => {
    if (!outputResult || !selectedTemplate) return;
    onSaveResultAsNote(
      `${selectedTemplate.title} - ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      outputResult
    );
    setSavedNote(true);
    setTimeout(() => setSavedNote(false), 2500);
  };

  const handleAddVarToNew = () => {
    if (!newVarName.trim() || !newVarLabel.trim() || /[{}]/.test(newVarName) || newVarList.some(v => v.name === newVarName.trim())) { setTemplateError(true); return; }
    if (newVarList.length >= 30) { setTemplateError(true); return; }
    setTemplateError(false);
    setNewVarList((prev) => [
      ...prev,
      {
        name: newVarName.trim(),
        label: newVarLabel.trim(),
        placeholder: `${newVarLabel}...`,
        type: 'textarea',
      },
    ]);
    setNewVarName('');
    setNewVarLabel('');
  };

  const undefinedVariables = promptPlaceholderNames(newUserPrompt).filter(name => !newVarList.some(v => v.name === name));
  const handleCreateTemplate = () => {
    if (!newTitle.trim() || !newUserPrompt.trim() || undefinedVariables.length > 0) return;

    const newTpl: PromptTemplate = {
      id: workspaceItemId('pt'),
      title: newTitle.trim(),
      category: newCategory,
      description: newDesc.trim() || 'ئىختىيارى لايىھەلەنگەن بۇيرۇق ئەندىزىسى',
      icon: 'Terminal',
      systemPrompt: newSystemPrompt.trim(),
      userPromptTemplate: newUserPrompt.trim(),
      variables: newVarList,
      isCustom: true,
    };

    resetRun();
    onAddTemplate(newTpl);
    setSelectedTemplateId(newTpl.id);
    setCategoryFilter('all');
    setShowCreateModal(false);
    setNewTitle('');
    setNewDesc('');
    setNewSystemPrompt('');
    setNewUserPrompt('');
    setNewVarList([]);
    setNewVarName(''); setNewVarLabel(''); setTemplateError(false);
  };

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'coding':
        return Code;
      case 'writing':
        return Mail;
      case 'learning':
        return BookOpen;
      case 'translation':
        return Globe;
      default:
        return Terminal;
    }
  };

  return (
    <div id="prompt-lab-container" className="space-y-6 pb-16">
      {readableTemplates.length !== templates.length && <p data-stored-prompt-warning className="rounded-xl p-3 text-xs text-amber-700 border border-amber-300">{lang === 'ug' ? 'بەزى ساقلانغان قېلىپلارنى كۆرسەتكىلى بولمىدى؛ ئۇلار ئۆچۈرۈلمىدى.' : 'Some saved templates could not be displayed; they have not been deleted.'}</p>}
      {copyFailed && <p role="alert" className="text-sm text-red-700">{lang === 'ug' ? 'كۆچۈرۈش مەغلۇپ بولدى.' : 'Copy failed.'}</p>}
      {toolError && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 text-red-800 p-3 text-sm">{toolFailure[lang]}</p>}
      {/* Top Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-lg space-y-3 border border-indigo-900/50">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 backdrop-blur-md flex items-center justify-center border border-indigo-500/30">
              <Terminal className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold">
                {lang === 'ug'
                  ? '⚡ ئەقلىي بۇيرۇق سېخى ۋە قېلىپلار (Prompt Lab)'
                  : lang === 'tr'
                  ? '⚡ AI İstem Atölyesi & Özel Şablonlar'
                  : lang === 'ar'
                  ? '⚡ مختبر الأوامر وقوالب الذكاء الاصطناعي'
                  : '⚡ AI Prompt Lab & Custom Templates'}
              </h2>
              <p className="text-xs text-indigo-200/80">
                {lang === 'ug'
                  ? 'يۇقىرى ئۈنۈملۈك قايتا ئىشلىتىلىدىغان سىستېما بۇيرۇقلىرى ۋە تەييار ئەندىزىلەر'
                  : 'High-precision generative prompt templates with variable injection'}
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ug' ? 'يېڭى قېلىپ قۇرۇش' : 'Create Template'}</span>
          </button>
        </div>
      </div>

      {/* Category Pills Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { key: 'all', labelUg: 'ھەممىسى', labelEn: 'All' },
          { key: 'coding', labelUg: '💻 كود ۋە تېخنىكا', labelEn: 'Coding' },
          { key: 'writing', labelUg: '✍️ يېزىقچىلىق ۋە ئېلخەت', labelEn: 'Writing' },
          { key: 'learning', labelUg: '📚 بىلىم ۋە ئۆگىنىش', labelEn: 'Learning' },
          { key: 'translation', labelUg: '🌐 كۆپ تىللىق تەرجىمە', labelEn: 'Translation' },
          { key: 'custom', labelUg: '⭐ ئۆزۈمنىڭ قېلىپلىرى', labelEn: 'My Custom' },
        ].map((cat) => (
          <button
            key={cat.key}
            aria-pressed={categoryFilter === cat.key}
            onClick={() => {
              if (categoryFilter === cat.key) return;
              const next = getFilteredTemplates(cat.key);
              if (!next.some(t => t.id === selectedTemplate?.id)) { resetRun(); setSelectedTemplateId(next[0]?.id || ''); }
              setCategoryFilter(cat.key);
            }}
            className={`px-3.5 py-1.5 rounded-2xl text-xs font-bold whitespace-nowrap transition-all ${
              categoryFilter === cat.key
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-slate-300'
            }`}
          >
            {lang === 'ug' ? cat.labelUg : cat.labelEn}
          </button>
        ))}
      </div>

      {/* 2-Column Interface: Left Templates List, Right Prompt Runner & Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List of Templates (4 cols) */}
        <div className="lg:col-span-4 min-w-0 space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
          {!filteredTemplates.length && <p className="text-sm text-slate-500 p-4">{c.empty}</p>}
          {filteredTemplates.map((tpl) => {
            const Icon = getCategoryIcon(tpl.category);
            const isSelected = tpl.id === selectedTemplate?.id;
            return (
              <div key={tpl.id} className="relative group">
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  if (!isSelected) { resetRun(); setSelectedTemplateId(tpl.id); }
                }}
                className={`w-full p-4 rounded-3xl text-start border transition-all relative group ${
                  isSelected
                    ? 'bg-indigo-50 dark:bg-indigo-950/70 border-indigo-500 shadow-xs text-indigo-950 dark:text-indigo-100 ring-1 ring-indigo-500/50'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-indigo-300'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-bold leading-tight [overflow-wrap:anywhere]">{tpl.title}</h4>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      {tpl.description}
                    </p>
                  </div>
                </div>

              </button>
                {tpl.isCustom && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isSelected) { resetRun(); setSelectedTemplateId(''); }
                      onDeleteTemplate(tpl.id);
                    }}
                    className="absolute top-3 end-3 p-1 rounded-lg text-slate-400 hover:text-red-500 opacity-100 transition-opacity"
                    title={lang === 'ug' ? 'قېلىپنى ئۆچۈرۈش' : 'Delete template'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Right Execution & Variables Area (8 cols) */}
        <div className="lg:col-span-8 min-w-0 space-y-4">
          {selectedTemplate ? (
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
              <div className="flex flex-wrap gap-2 items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white [overflow-wrap:anywhere]">
                    {selectedTemplate.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {selectedTemplate.description}
                  </p>
                </div>

                <button
                  onClick={handleRunPrompt}
                  disabled={isRunning || !canRun}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md disabled:opacity-50 transition-all cursor-pointer"
                >
                  {isRunning ? (
                    <RotateCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4 fill-white" />
                  )}
                  <span>{isRunning ? c.running : c.run}</span>
                </button>
              </div>

              {/* Dynamic Variable Inputs */}
              {selectedTemplate.variables.length > 0 && (
                <div className="space-y-3 bg-slate-50 dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800/80">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                    <Sliders className="w-3.5 h-3.5 text-indigo-500" />
                    <span>{lang === 'ug' ? 'ئۆزگەرگۈچى پارامېتىرلار:' : 'Template Variables:'}</span>
                  </div>

                  <div className="space-y-3">
                    {selectedTemplate.variables.map((v) => (
                      <div key={v.name} className="space-y-1">
                        <label htmlFor={`prompt-var-${v.name}`} className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                          {v.label} <code className="text-indigo-500 text-[10px]">({`{{${v.name}}}`})</code>
                        </label>
                        {v.type === 'textarea' ? (
                          <textarea
                            rows={3}
                            id={`prompt-var-${v.name}`}
                            maxLength={PROMPT_TEXT_LIMIT}
                            value={getVariableValue(v.name, v.defaultValue)}
                            onChange={(e) => handleVariableChange(v.name, e.target.value)}
                            placeholder={v.placeholder}
                            className="w-full p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                          />
                        ) : (
                          <input
                            type="text"
                            id={`prompt-var-${v.name}`}
                            maxLength={PROMPT_TEXT_LIMIT}
                            value={getVariableValue(v.name, v.defaultValue)}
                            onChange={(e) => handleVariableChange(v.name, e.target.value)}
                            placeholder={v.placeholder}
                            className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs text-slate-500">{c.privacy} <a href="/privacy.html" target="_blank" rel="noopener noreferrer" className="underline">Privacy</a></p>
                {resolved.missing.length > 0 ? <p data-prompt-missing className="text-xs text-amber-700">{c.missing}: {resolved.missing.join(', ')}</p> : !canRun && <p className="text-xs text-amber-700">{c.tooLong}</p>}
                <details className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-xs">
                  <summary className="cursor-pointer font-semibold">{c.preview}</summary>
                  <p className="font-bold pt-2">{c.system}</p>
                  <pre className="whitespace-pre-wrap [overflow-wrap:anywhere]" dir="auto">{promptInput.systemPrompt}</pre>
                  <p className="font-bold pt-2">{c.prompt}</p>
                  <pre className="whitespace-pre-wrap [overflow-wrap:anywhere]" dir="auto">{promptInput.filledPrompt}</pre>
                </details>
                {isRunning && <button type="button" className="text-xs underline" onClick={invalidateRun}>{c.cancelWait}</button>}
              </div>
              {/* Output Result Console */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {lang === 'ug' ? '⚡ AI چىقىرىش نەتىجىسى (Output):' : 'AI Output Console:'}
                  </span>

                  {outputResult && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleCopy}
                        className="flex items-center gap-1 px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs hover:bg-slate-200 transition-colors"
                      >
                        {copied ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copied ? c.copied : c.copy}</span>
                      </button>

                      <button
                        onClick={handleSaveNote}
                        className="flex items-center gap-1 px-3 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 text-xs hover:bg-indigo-100 transition-colors"
                      >
                        {savedNote ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <BookmarkPlus className="w-3 h-3" />
                        )}
                        <span>{savedNote ? c.saved : c.save}</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="min-h-[160px] p-4 rounded-2xl bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere] border border-slate-800">
                  {outputResult || (
                    <span className="text-slate-500 italic">
                      {lang === 'ug'
                        ? 'نەتىجە تېخى يوق. «ئىجرا قىلىش» نى بېسىڭ...'
                        : 'No output generated yet. Click "Run" to test this prompt template.'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-slate-400">
              {lang === 'ug' ? 'قېلىپ تاللاڭ' : 'Select a template'}
            </div>
          )}
        </div>
      </div>

      {/* Create Custom Template Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in-50">
          <div role="dialog" aria-modal="true" aria-label={c.title} className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
                <Plus className="w-4 h-4 text-indigo-600" />
                {lang === 'ug' ? 'يېڭى خاس ئەندىزە قۇرۇش' : 'Create Custom Prompt Template'}
              </h3>
              <button aria-label={c.cancel} onClick={() => setShowCreateModal(false)} className="text-slate-400">✕</button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="newTitle" className="text-xs font-bold text-slate-700 dark:text-slate-300">{c.title}</label>
                <input
                  type="text"
                  id="newTitle" maxLength={200} value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Code Refactor Guru..."
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>

              <div>
                <label htmlFor="newDesc" className="text-xs font-bold text-slate-700 dark:text-slate-300">{c.description}</label>
                <input
                  type="text"
                  id="newDesc" maxLength={1000} value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Short description..."
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>

              <div>
                <label htmlFor="newSystemPrompt" className="text-xs font-bold text-slate-700 dark:text-slate-300">{c.system}</label>
                <input
                  type="text"
                  id="newSystemPrompt" maxLength={PROMPT_SYSTEM_LIMIT} value={newSystemPrompt}
                  onChange={(e) => setNewSystemPrompt(e.target.value)}
                  placeholder="You are an expert software engineer..."
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>

              <div>
                <label htmlFor="newUserPrompt" className="text-xs font-bold text-slate-700 dark:text-slate-300">{c.prompt}</label>
                <textarea
                  rows={4}
                  id="newUserPrompt" maxLength={PROMPT_TEXT_LIMIT} value={newUserPrompt}
                  onChange={(e) => setNewUserPrompt(e.target.value)}
                  placeholder="Please review {{code}} for bugs..."
                  className="w-full mt-1 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono"
                />
              </div>

              {/* Add Variable Section */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                <span className="text-xs font-bold block text-slate-700 dark:text-slate-300">{c.variable}:</span>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
                  <input
                    type="text"
                    value={newVarName}
                    onChange={(e) => setNewVarName(e.target.value)}
                    placeholder={c.variable+" (code)"} aria-label={c.variable} maxLength={80}
                    className="min-w-0 w-full p-2 rounded-xl bg-white dark:bg-slate-900 border text-xs"
                  />
                  <input
                    type="text"
                    value={newVarLabel}
                    onChange={(e) => setNewVarLabel(e.target.value)}
                    placeholder={c.label} aria-label={c.label} maxLength={200}
                    className="min-w-0 w-full p-2 rounded-xl bg-white dark:bg-slate-900 border text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddVarToNew}
                    className="px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                  >
                    {c.add}
                  </button>
                </div>

                {templateError && <p role="alert" className="text-xs text-amber-700">{c.invalidVar}</p>}
                {newVarList.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {newVarList.map((v, i) => (
                      <span key={i} className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                        {`{{${v.name}}}`}: {v.label}
                        <button type="button" aria-label={`${c.remove}: ${v.name}`} className="ms-1 underline" onClick={() => setNewVarList(prev => prev.filter(x => x.name !== v.name))}>×</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {undefinedVariables.length > 0 && <p data-template-missing className="text-xs text-amber-700">{c.undeclared} {undefinedVariables.join(', ')}</p>}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500"
              >
                {c.cancel}
              </button>
              <button
                onClick={handleCreateTemplate}
                disabled={!newTitle.trim() || !newUserPrompt.trim() || undefinedVariables.length > 0}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold disabled:opacity-50 shadow-md"
              >
                {c.saveTemplate}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
