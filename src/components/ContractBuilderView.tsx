import { readToolResult, toolFailure } from '../utils/toolResults';
import React, { useEffect, useRef, useState } from 'react';
import { CONTRACT_TITLE_LIMIT, CONTRACT_PARTY_LIMIT, CONTRACT_TERMS_LIMIT, validContractInput } from '../utils/creationToolInputs';
import {
  FileText,
  Briefcase,
  Shield,
  FileCheck,
  Send,
  Download,
  Copy,
  Printer,
  Sparkles,
  RefreshCw,
  Check,
  Building,
  User,
  Scale,
  Calendar,
  Layers,
  ChevronRight,
  Eye,
  Edit3,
} from 'lucide-react';
import { AppLanguage, ContractType, ContractDocument } from '../types';

interface ContractBuilderViewProps {
  lang: AppLanguage;
}

export const ContractBuilderView: React.FC<ContractBuilderViewProps> = ({ lang }) => {
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(() => () => { activeRequest.current?.abort(); activeRequest.current = null; }, []);
  const c = {
    ug: {privacy:'AI تەلىپىدىكى ماۋزۇ، تەرەپلەر ۋە شەرتلەر Gemini غا يوللىنىدۇ. ھەقىقىي ئىسىم ياكى مەخپىي ئۇچۇر يوللىماڭ.',warning:'بۇ پەقەت AI تەييارلىغان لايىھە؛ ئىمزا قويۇشتىن بۇرۇن يەرلىك قانۇن ۋە مۇتەخەسسىس بىلەن تەكشۈرۈڭ. ئاپتوماتىك ساقلانمايدۇ، لازىم بولسا چۈشۈرۈۋېلىڭ.',old:'بۇ ئالدىنقى تەلەپنىڭ لايىھىسى؛ ھازىرقى پارامېتىرلار تېخى ئىجرا قىلىنمىدى.',invalid:'ماۋزۇ ۋە شەرتلەرنى كىرگۈزۈڭ.',cancel:'كۈتۈشنى توختىتىش',edited:'تەھرىرلەنگەن لايىھە؛ AI خۇلاسىسى ئەسلى نەتىجىگە تەۋە.'},
    en: {privacy:'AI generation sends the title, parties and terms to Gemini. Use placeholders instead of real names or confidential information.',warning:'AI draft only. Verify applicable law with a qualified professional before signing. Drafts are not automatically saved; download a copy to keep.',old:'This draft is from the previous request; the current parameters have not been generated.',invalid:'Enter a document title and terms.',cancel:'Cancel waiting',edited:'Edited draft; the AI summary refers to the original response.'},
    tr: {privacy:'AI üretimi başlığı, tarafları ve koşulları Gemini’ye gönderir. Gerçek isim veya gizli bilgi yerine yer tutucu kullanın.',warning:'Yalnızca AI taslağıdır. İmzadan önce yerel hukuku bir uzmanla doğrulayın. Otomatik kaydedilmez; saklamak için indirin.',old:'Bu önceki isteğin taslağıdır; güncel parametreler henüz işlenmedi.',invalid:'Belge başlığı ve koşulları girin.',cancel:'Beklemeyi iptal et',edited:'Düzenlenen taslak; AI özeti ilk yanıta aittir.'},
    ar: {privacy:'يرسل التوليد العنوان والأطراف والشروط إلى Gemini. استخدم أسماء بديلة ولا ترسل معلومات سرية.',warning:'مسودة AI فقط. راجع القانون المحلي مع مختص قبل التوقيع. لا تحفظ المسودة آلياً؛ نزّل نسخة للاحتفاظ بها.',old:'هذه مسودة الطلب السابق؛ لم تعالج المعطيات الحالية بعد.',invalid:'أدخل عنوان المستند وشروطه.',cancel:'إلغاء الانتظار',edited:'مسودة معدلة؛ يشير ملخص AI إلى الرد الأصلي.'},
  }[lang];

  const [toolError, setToolError] = useState(false);
  const [selectedType, setSelectedType] = useState<ContractType>('job');
  const [docTitle, setDocTitle] = useState<string>('يۇمشاق دېتال ئېچىش خىزمەت توختىمى');
  const [partyA, setPartyA] = useState<string>('تېخنىكا شىركىتى (تەكلىپ قىلغۇچى)');
  const [partyB, setPartyB] = useState<string>('ئالىي ئىنژېنېر (ئىجرا قىلغۇچى)');
  const [keyTerms, setKeyTerms] = useState<string>('مۇددىتى: 1 يىل. ئايلىق مائاش: رىقابەت كۈچىگە ئىگە. مەخپىيەتلىك ۋە ئەقلىي مۈلۈك كاپالىتى تولۇق بەلگىلەنسۇن.');
  const [targetDocLang, setTargetDocLang] = useState<'ug' | 'tr' | 'en' | 'ar'>('ug');

  const [generatedDoc, setGeneratedDoc] = useState<ContractDocument | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generatedLanguage, setGeneratedLanguage] = useState<'ug' | 'tr' | 'en' | 'ar'>('ug');
  const [copyFailed, setCopyFailed] = useState(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editableMarkdown, setEditableMarkdown] = useState<string>('');
  const [generatedInput, setGeneratedInput] = useState('');
  const categoryTerms = useRef<Partial<Record<ContractType, {title: string; terms: string}>>>({});
  const input = {type: selectedType, title: docTitle, parties: {partyA, partyB}, keyTerms, language: targetDocLang};
  const inputFingerprint = JSON.stringify(input);
  const cancelGeneration = () => {
    activeRequest.current?.abort();
    activeRequest.current = null;
    setIsGenerating(false);
    setToolError(false);
  };
  const updateInput = (update: () => void) => { cancelGeneration(); update(); };
  const draftIsEdited = !!generatedDoc && generatedDoc.documentMarkdown !== editableMarkdown;

  const contractCategories: {
    type: ContractType;
    labelUg: string;
    labelEn: string;
    icon: any;
    defaultTitleUg: string;
    defaultTermsUg: string;
  }[] = [
    {
      type: 'job',
      labelUg: '💼 خىزمەت توختىمى',
      labelEn: 'Employment Agreement',
      icon: Briefcase,
      defaultTitleUg: 'رەسمىي خىزمەت ۋە ھەمكارلىق توختىمى',
      defaultTermsUg: 'لاۋازىم: ئالىي پىروگراممېر. خىزمەت شەكلى: يىراقتىن ياكى ئىشخانىدا. ھوقۇق-مەجبۇرىيەتلەر، دەم ئېلىش ۋە بىخەتەرلىك شەرتلىرى ئېنىق بەلگىلەنسۇن.',
    },
    {
      type: 'nda',
      labelUg: '🔒 مەخپىيەتلىك كېلىشىمى (NDA)',
      labelEn: 'Non-Disclosure Agreement',
      icon: Shield,
      defaultTitleUg: 'سودا ۋە تېخنىكىلىق ئۇچۇر مەخپىيەتلىك كېلىشىمى',
      defaultTermsUg: 'بارلىق كود، سودا سىرلىرى ۋە ئىشلەتكۈچى سانلىق مەلۇماتلىرى 3 يىلغىچە قەتئىي مەخپىي تۇتۇلىدۇ. خىلاپلىق قىلغۇچى جاۋابكارلىققا تارتىلىدۇ.',
    },
    {
      type: 'petition',
      labelUg: '📄 رەسمىي ئىلتىماس / چۈشەندۈرۈش',
      labelEn: 'Formal Petition / Cover Letter',
      icon: FileText,
      defaultTitleUg: 'تۈر تەستىقلاش ۋە بايلىق ئىلتىماسى',
      defaultTermsUg: 'سەۋەبى: سۈنئىي ئىدراك ئۇل ئەسلىھەسى بەرپا قىلىش. تەلەپ: مۇلازىمېتىر ۋە كېرەكلىك بايلىقلار تەستىقلانسۇن. رەسمىي تىل بىلەن يېزىلسۇن.',
    },
    {
      type: 'offer',
      labelUg: '🤝 سودا تەكلىپنامىسى / كېلىشىم',
      labelEn: 'Business Proposal / Offer Letter',
      icon: FileCheck,
      defaultTitleUg: 'تېخنىكىلىق ھەل قىلىش چارىسى ۋە سودا تەكلىپنامىسى',
      defaultTermsUg: 'تۈر مۆلچەر ۋاقتى: 3 ئاي. باسقۇچلۇق پۇل تۆلەش تەرتىپى. مۇلازىمەت دائىرىسى ۋە سۈپەت كاپالىتى كىرگۈزۈلسۇن.',
    },
    {
      type: 'cv',
      labelUg: '🎓 تەرجىمىھال ۋە باياننامە (CV)',
      labelEn: 'Professional CV / Bio',
      icon: User,
      defaultTitleUg: 'ئالىي يۇمشاق دېتال قۇرۇلمىچىسى تەرجىمىھالى',
      defaultTermsUg: 'ماھارەتلەر: React, TypeScript, Python, AI Engineering, Cloud Architecture. تەجرىبە: 5+ يىللىق ئىشلەپچىقىرىش تۈرلىرى.',
    },
    {
      type: 'lease',
      labelUg: '🏠 ئىجارە ۋە كېلىشىمنامە',
      labelEn: 'Lease & Commercial Contract',
      icon: Building,
      defaultTitleUg: 'ئىشخانا / ئۆي-مۈلۈك ئىجارە كېلىشىمى',
      defaultTermsUg: 'ئىجارە ۋاقتى: 12 ئاي. كاپالەت پۇلى: 2 ئايلىق. سۇ، توك، ئالاقە ۋە رېمونت مەسئۇلىيىتى ئايدىڭلاشتۇرۇلسۇن.',
    },
  ];

  const handleSelectCategory = (cat: typeof contractCategories[0]) => {
    if (cat.type === selectedType) return;
    cancelGeneration();
    categoryTerms.current[selectedType] = {title: docTitle, terms: keyTerms};
    const previous = categoryTerms.current[cat.type];
    setSelectedType(cat.type);
    setDocTitle(previous?.title ?? cat.defaultTitleUg);
    setKeyTerms(previous?.terms ?? cat.defaultTermsUg);
  };

  const handleGenerateContract = async () => {
    if (activeRequest.current || !validContractInput(input)) return;
    const request = new AbortController();
    activeRequest.current = request;
    setToolError(false);
    setIsGenerating(true);
    try {
      const res = await fetch('/api/contract/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: inputFingerprint,
        signal: request.signal,
      });
      const data = await readToolResult(res, 'contract/generate');
      if (activeRequest.current !== request) return;
      setGeneratedDoc(data);
      setGeneratedLanguage(targetDocLang);
      setGeneratedInput(inputFingerprint);
      setEditableMarkdown(data.documentMarkdown);
      setIsEditing(false);
      setCopied(false);
      setCopyFailed(false);
    } catch {
      if (activeRequest.current === request && !request.signal.aborted) setToolError(true);
    } finally {
      if (activeRequest.current === request) {
        activeRequest.current = null;
        setIsGenerating(false);
      }
    }
  };

  const handleCopy = async () => {
    if (!generatedDoc || !editableMarkdown) return;
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(editableMarkdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { setCopied(false); setCopyFailed(true); }
  };

  const handlePrint = () => {
    const content = editableMarkdown;
    if (!content) return;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      // Treat generated and hand-edited document text as text, never iframe HTML.
      doc.title = generatedDoc?.title || 'Document';
      doc.documentElement.dir = generatedLanguage === 'ug' || generatedLanguage === 'ar' ? 'rtl' : 'ltr';
      doc.body.style.cssText = 'font-family: Microsoft Uighur, Segoe UI, Arial, sans-serif; padding: 40px; line-height: 1.8;';
      const pre = doc.createElement('pre');
      pre.style.cssText = 'white-space: pre-wrap; overflow-wrap: anywhere; font-family: inherit;';
      pre.textContent = content;
      doc.body.replaceChildren(pre);
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }
    setTimeout(() => {
      try {
        document.body.removeChild(iframe);
      } catch (e) {}
    }, 2000);
  };

  const handleDownload = () => {
    const content = editableMarkdown;
    if (!content) return;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(generatedDoc?.title || 'document').replace(/[\s<>:"/\\|?*]+/g, '_').slice(0, 100)}.md`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {copyFailed && <p role="alert" className="text-sm text-red-700">{lang === 'ug' ? 'كۆچۈرۈش مەغلۇپ بولدى؛ تېكىستنى قولدا كۆچۈرۈڭ.' : 'Copy failed. Select and copy the document manually.'}</p>}
      {toolError && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 text-red-800 p-3 text-sm">{toolFailure[lang]}</p>}
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-violet-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-indigo-500/10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold mb-3">
              <Scale className="w-3.5 h-3.5" />
              <span>{lang === 'ug' ? 'قانۇنىي ۋە رەسمىي پۈتۈك مەركىزى' : 'Official Legal & Contract Studio'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {lang === 'ug' ? '📝 رەسمىي پۈتۈك ۋە ھۆججەت تەييارلاش مەركىزى' : 'Smart Contract & Document Builder'}
            </h2>
            <p className="mt-2 text-sm text-blue-100 max-w-2xl leading-relaxed">
              {lang === 'ug'
                ? 'خىزمەت توختىمى، مەخپىيەتلىك كېلىشىمى (NDA)، رەسمىي ئىلتىماس، سودا تەكلىپنامىسى ۋە كەسپىي تەرجىمىھاللارنى بىر نەچچە سېكۇنتتا قېلىپلاشقان كەسپىي تىل بىلەن ھازىرلاڭ.'
                : 'Prepare reviewable drafts of common contracts, formal petitions, proposals and CVs.'}
            </p>
          </div>

          {/* Target Language Toggle for Document */}
          <div className="flex flex-wrap items-center gap-1.5 bg-white/10 backdrop-blur-md p-1.5 rounded-2xl border border-white/20 self-start md:self-auto">
            {(['ug', 'tr', 'en', 'ar'] as const).map((lKey) => (
              <button
                key={lKey}
                aria-pressed={targetDocLang === lKey}
                onClick={() => { if (lKey !== targetDocLang) updateInput(() => setTargetDocLang(lKey)); }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  targetDocLang === lKey ? 'bg-white text-slate-900 shadow-md font-bold' : 'text-white/80 hover:bg-white/20'
                }`}
              >
                {lKey === 'ug' ? 'ئۇيغۇرچە' : lKey === 'tr' ? 'Türkçe' : lKey === 'en' ? 'English' : 'العربية'}
              </button>
            ))}
          </div>
        </div>

        {/* Categories Bar */}
        <div className="mt-6 pt-5 border-t border-white/15 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {contractCategories.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedType === cat.type;
            return (
              <button
                key={cat.type}
                aria-pressed={isSelected}
                onClick={() => handleSelectCategory(cat)}
                className={`p-3 rounded-2xl text-xs font-bold transition-all flex flex-col items-center gap-2 cursor-pointer ${
                  isSelected
                    ? 'bg-white text-indigo-900 shadow-md scale-105'
                    : 'bg-white/10 text-white/90 hover:bg-white/20 border border-white/10'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-center">{lang === 'ug' ? cat.labelUg : cat.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs space-y-1 [overflow-wrap:anywhere]">
        <p>{c.warning}</p><p>{c.privacy} <a href="/privacy.html" className="underline" target="_blank" rel="noopener noreferrer">{lang === 'ug' ? 'مەخپىيەتلىك' : 'Privacy'}</a></p>
      </div>
      {/* Main Drafting Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Form Controls */}
        <div className="lg:col-span-5 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Edit3 className="w-4 h-4 text-indigo-600" />
              <span>{lang === 'ug' ? 'ھۆججەت كىرگۈزۈش پارامېتىرلىرى' : 'Document Parameters'}</span>
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 uppercase">
              {selectedType}
            </span>
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <label htmlFor="contract-title" className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {lang === 'ug' ? 'ھۆججەت ماۋزۇسى:' : 'Document Title:'}
            </label>
            <input
              type="text"
              id="contract-title"
              maxLength={CONTRACT_TITLE_LIMIT}
              value={docTitle}
              onChange={(e) => updateInput(() => setDocTitle(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Parties */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="contract-party-a" className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                <Building className="w-3.5 h-3.5 text-indigo-500" />
                <span>{lang === 'ug' ? '1-تەرەپ (تەكلىپچى):' : 'Party A (Issuer):'}</span>
              </label>
              <input
                type="text"
                id="contract-party-a"
              maxLength={CONTRACT_PARTY_LIMIT}
              value={partyA}
                onChange={(e) => updateInput(() => setPartyA(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contract-party-b" className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-violet-500" />
                <span>{lang === 'ug' ? '2-تەرەپ (قوبۇللىغۇچى):' : 'Party B (Recipient):'}</span>
              </label>
              <input
                type="text"
                id="contract-party-b"
              maxLength={CONTRACT_PARTY_LIMIT}
              value={partyB}
                onChange={(e) => updateInput(() => setPartyB(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Terms & Details */}
          <div className="space-y-1.5">
            <label htmlFor="contract-terms" className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {lang === 'ug' ? 'يادرولۇق شەرتلەر ۋە ئالاھىدە مەزمۇنلار:' : 'Core Clauses & Special Terms:'}
            </label>
            <textarea
              rows={5}
              id="contract-terms"
              maxLength={CONTRACT_TERMS_LIMIT}
              value={keyTerms}
              onChange={(e) => updateInput(() => setKeyTerms(e.target.value))}
              placeholder={lang === 'ug' ? 'مائاش، مۇددەت، تۆلەم، قوشۇمچە تەلەپلەرنى يېزىڭ...' : 'Specify compensation, duration, obligations...'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>

          {/* Generate Button */}
          <button
            onClick={handleGenerateContract}
            disabled={isGenerating || !validContractInput(input)}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-md shadow-indigo-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>{lang === 'ug' ? 'سۈنئىي ئىدراك پۈتۈكنى يېزىۋاتىدۇ...' : 'Drafting Legal Contract...'}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{lang === 'ug' ? 'پۈتۈكنى تۈزۈش (AI Contract Builder)' : 'Generate Official Document'}</span>
              </>
            )}
          </button>
          {!validContractInput(input) && <p className="text-xs text-amber-700">{c.invalid}</p>}
          {isGenerating && <button type="button" onClick={cancelGeneration} className="w-full text-xs underline">{c.cancel}</button>}
        </div>

        {/* Right Column: Live Document Preview */}
        <div className="lg:col-span-7 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs flex flex-col justify-between space-y-4 min-h-[500px]">
          <div>
            {/* Action Bar */}
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white [overflow-wrap:anywhere]">
                  {generatedDoc?.title || (lang === 'ug' ? 'ھۆججەت كۆرۈنۈشى' : 'Document Preview')}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  disabled={!generatedDoc}
                  onClick={() => setIsEditing(!isEditing)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                    isEditing ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                  title="Toggle Markdown Editing"
                >
                  {isEditing ? <Eye className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                  <span>{isEditing ? (lang === 'ug' ? 'كۆرۈش' : 'Preview') : (lang === 'ug' ? 'تەھرىرلەش' : 'Edit')}</span>
                </button>

                <button
                  disabled={!generatedDoc || !editableMarkdown}
                  onClick={handleCopy}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                  title="Copy Document"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? (lang === 'ug' ? 'كۆچۈرۈلدى' : 'Copied') : (lang === 'ug' ? 'كۆچۈرۈش' : 'Copy')}</span>
                </button>

                <button
                  disabled={!generatedDoc || !editableMarkdown}
                  onClick={handlePrint}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                  title="Print Document"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{lang === 'ug' ? 'بېسىش' : 'Print'}</span>
                </button>

                <button
                  disabled={!generatedDoc || !editableMarkdown}
                  onClick={handleDownload}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 flex items-center gap-1 transition-colors cursor-pointer"
                  title="Download .md"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>MD</span>
                </button>
              </div>
            </div>

            {/* Document Body */}
            {generatedDoc ? (
              <div className="mt-4 space-y-4 min-w-0 [overflow-wrap:anywhere]">
                {generatedInput !== inputFingerprint && <p role="status" className="text-xs text-amber-700" data-contract-previous>{c.old}</p>}
                {draftIsEdited && <p className="text-xs text-slate-500">{c.edited}</p>}
                {generatedDoc.summary && (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
                    <span className="font-bold text-indigo-600 dark:text-indigo-400">💡 {lang === 'ug' ? 'خۇلاسە:' : 'Summary:'} </span>
                    {generatedDoc.summary}
                  </div>
                )}

                {isEditing ? (
                  <textarea
                    rows={18}
                    value={editableMarkdown}
                    onChange={(e) => { cancelGeneration(); setEditableMarkdown(e.target.value); setCopied(false); }}
                    dir={generatedLanguage === 'ug' || generatedLanguage === 'ar' ? 'rtl' : 'ltr'}
                    className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                ) : (
                  <div
                    className="p-6 rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 max-h-[500px] overflow-y-auto space-y-3 text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-sans shadow-inner whitespace-pre-wrap select-text"
                    dir={generatedLanguage === 'ug' || generatedLanguage === 'ar' ? 'rtl' : 'ltr'}
                  >
                    {editableMarkdown}
                  </div>
                )}

                {/* Legal Tips */}
                {generatedDoc.legalTips?.length > 0 && (
                  <div className="mt-4 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
                    <h4 className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5 mb-2">
                      <Scale className="w-3.5 h-3.5" />
                      <span>{lang === 'ug' ? 'قانۇنىي مەسلىھەت ۋە ئىمزا ئەسكەرتمىسى:' : 'Legal Tips & Caveats:'}</span>
                    </h4>
                    <ul className="list-disc list-inside space-y-1 text-xs text-slate-700 dark:text-slate-300">
                      {generatedDoc.legalTips.map((tip, idx) => (
                        <li key={idx}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="h-80 flex flex-col items-center justify-center text-center text-slate-400">
                <FileText className="w-12 h-12 stroke-1 mb-3 text-slate-300 dark:text-slate-600" />
                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">
                  {lang === 'ug' ? 'پۈتۈك تاختىسى بوش' : 'No Document Generated Yet'}
                </h4>
                <p className="text-xs max-w-sm mt-1">
                  {lang === 'ug'
                    ? 'سول تەرەپتىكى پارامېتىرلارنى تاللاپ «پۈتۈكنى تۈزۈش» نى بېسىڭ. كەسپىي پۈتۈك نەتىجىسى بۇ يەردە كۆرۈنىدۇ.'
                    : 'Select category and terms on the left, then click generate to review complete document.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
