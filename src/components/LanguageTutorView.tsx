import { readToolResult, toolFailure } from '../utils/toolResults';
import { LANGUAGE_TUTOR_TOPIC_MAX, LANGUAGE_TUTOR_TEXT_MAX, languageQuizOptions } from '../utils/languageTutor';
import React, { useState, useEffect, useRef } from 'react';
import {
  Globe,
  BookOpen,
  Volume2,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Send,
  MessageSquare,
  Check,
  Award,
  HelpCircle,
  Play,
  Languages,
  PenTool,
  BookmarkCheck,
  ChevronRight,
  AlertCircle,
  VolumeX,
} from 'lucide-react';
import { AppLanguage, LanguageLesson, GrammarCheckResult } from '../types';
import { speakTextAi, stopSpeakingAi } from '../utils/aiVoiceService';

interface LanguageTutorViewProps {
  lang: AppLanguage;
}

export const LanguageTutorView: React.FC<LanguageTutorViewProps> = ({ lang }) => {
  const isRTL = lang === 'ug' || lang === 'ar';
  const t = (ug: string, en: string, tr: string, ar: string) => ({ug,en,tr,ar}[lang]);

  const [lessonError, setLessonError] = useState(false);
  const [grammarError, setGrammarError] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const lessonRequest = useRef<AbortController | null>(null);
  const grammarRequest = useRef<AbortController | null>(null);
  const speechRun = useRef(0);
  useEffect(() => () => {
    lessonRequest.current?.abort();
    grammarRequest.current?.abort();
    ++speechRun.current;
    stopSpeakingAi();
  }, []);
  const [targetLang, setTargetLang] = useState<'en' | 'tr' | 'ar'>('en');
  const [level, setLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('intermediate');
  const [topic, setTopic] = useState<string>('Software Engineering & IT Vocabulary');
  const [activeSubTab, setActiveSubTab] = useState<'vocabulary' | 'dialogue' | 'grammarChecker' | 'quiz'>('vocabulary');

  const [lesson, setLesson] = useState<LanguageLesson | null>(null);
  const [isLoadingLesson, setIsLoadingLesson] = useState<boolean>(false);
  const [playingWordId, setPlayingWordId] = useState<string | null>(null);

  // Grammar Checker State
  const [userGrammarInput, setUserGrammarInput] = useState<string>('');
  const [grammarResult, setGrammarResult] = useState<GrammarCheckResult | null>(null);
  const [isCheckingGrammar, setIsCheckingGrammar] = useState<boolean>(false);

  // Quiz State
  const [quizScore, setQuizScore] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);

  const predefinedTopics = [
    { id: 'tech', labelUg: '💻 كود ۋە پەن-تېخنىكا', labelEn: 'Tech & IT', prompt: 'Software Engineering & IT Vocabulary' },
    { id: 'daily', labelUg: '☕ كۈندىلىك تۇرمۇش', labelEn: 'Daily Life', prompt: 'Daily Habits & Casual Conversations' },
    { id: 'business', labelUg: '💼 سودا ۋە خىزمەت', labelEn: 'Business', prompt: 'Business Meetings & Professional Negotiation' },
    { id: 'travel', labelUg: '✈️ ساياھەت ۋە ئايرودروم', labelEn: 'Travel', prompt: 'Travel, Airports, Hotel & Dining' },
    { id: 'academic', labelUg: '🎓 ئۇنىۋېرسىتېت ۋە ئىمتىھان', labelEn: 'Academic', prompt: 'University Studies & Academic Research' },
  ];

  const resetLesson = () => {
    lessonRequest.current?.abort();
    lessonRequest.current = null;
    setIsLoadingLesson(false);
    setLessonError(false);
    setLesson(null);
    setSelectedAnswers({});
    setQuizSubmitted(false);
    setQuizScore(0);
    ++speechRun.current;
    stopSpeakingAi();
    setPlayingWordId(null);
    setAudioError(false);
  };
  const resetGrammar = () => {
    grammarRequest.current?.abort();
    grammarRequest.current = null;
    setGrammarResult(null);
    setIsCheckingGrammar(false);
    setGrammarError(false);
    ++speechRun.current;
    stopSpeakingAi();
    setPlayingWordId(null);
    setAudioError(false);
  };
  const previousLocale = useRef(lang);
  useEffect(() => {
    if (previousLocale.current !== lang) {
      previousLocale.current = lang;
      resetLesson(); resetGrammar();
    }
  }, [lang]);

  // AI work starts only after a deliberate generate click, not on navigation or
  // changing the chosen topic/language/level. Never show a stale response.
  const fetchLesson = async () => {
    if (lessonRequest.current || !topic.trim() || topic.length > LANGUAGE_TUTOR_TOPIC_MAX) return;
    setLessonError(false);
    if (activeSubTab === 'grammarChecker') setActiveSubTab('vocabulary');
    const request = new AbortController();
    lessonRequest.current = request;
    setIsLoadingLesson(true);
    try {
      const res = await fetch('/api/language-tutor/generate-lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLanguage: targetLang, level, topic, userLang: lang }),
        signal: request.signal,
      });
      const data = await readToolResult(res, 'language-tutor/generate-lesson');
      if (lessonRequest.current === request) {
        ++speechRun.current; stopSpeakingAi(); setPlayingWordId(null); setAudioError(false);
        setLesson(data); setSelectedAnswers({}); setQuizSubmitted(false); setQuizScore(0);
      }
    } catch {
      if (lessonRequest.current === request && !request.signal.aborted) setLessonError(true);
    } finally {
      if (lessonRequest.current === request) {
        lessonRequest.current = null;
        setIsLoadingLesson(false);
      }
    }
  };

  const handleSpeak = async (text: string, id: string) => {
    const run = ++speechRun.current;
    stopSpeakingAi();
    setAudioError(false);
    if (id === playingWordId) { setPlayingWordId(null); return; }
    setPlayingWordId(id);
    const finish = () => { if (run === speechRun.current) setPlayingWordId(null); };
    const fail = () => { if (run === speechRun.current) { setAudioError(true); finish(); } };
    try { await speakTextAi(text, targetLang, { onEnd: finish, onError: fail }); }
    catch { fail(); }
  };

  const handleCheckGrammar = async () => {
    if (!userGrammarInput.trim() || userGrammarInput.length > LANGUAGE_TUTOR_TEXT_MAX || grammarRequest.current) return;
    resetGrammar();
    const request = new AbortController();
    grammarRequest.current = request;
    setIsCheckingGrammar(true);
    try {
      const res = await fetch('/api/language-tutor/check-grammar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: userGrammarInput, targetLanguage: targetLang, userLang: lang }),
        signal: request.signal,
      });
      const data = await readToolResult(res, 'language-tutor/check-grammar');
      if (grammarRequest.current === request) setGrammarResult(data);
    } catch {
      if (grammarRequest.current === request && !request.signal.aborted) setGrammarError(true);
    } finally {
      if (grammarRequest.current === request) {
        grammarRequest.current = null;
        setIsCheckingGrammar(false);
      }
    }
  };
  const quizOptions = (translation: string) => languageQuizOptions(lesson?.dailyWords || [], translation);

  const targetLangLabels = {
    en: { name: 'English', native: 'English', flag: '🇬🇧', defaultPlaceholder: 'Write a sentence in English to check grammar (e.g., I has finished my work yesterday)...' },
    tr: { name: 'Türkçe', native: 'Türkçe', flag: '🇹🇷', defaultPlaceholder: 'Türkçe bir cümle yazın (örn: Ben dün okula gidiyorum)...' },
    ar: { name: 'العربية', native: 'العربية', flag: '🇸🇦', defaultPlaceholder: 'اكتب جملة باللغة العربية للتحقق من القواعد...' },
  };

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="space-y-6 animate-in fade-in-50 duration-200 min-w-0">
      {(activeSubTab === 'grammarChecker' ? grammarError : lessonError) && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 text-red-800 p-3 text-sm">{toolFailure[lang]}</p>}
      {audioError && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 text-amber-900 p-3 text-sm">{t('ئاۋازنى قويغىلى بولمىدى. قايتا سىناڭ.','Audio playback unavailable. Try again.','Ses oynatılamadı. Tekrar deneyin.','تعذّر تشغيل الصوت. حاول مجدداً.')}</p>}
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-teal-600 via-emerald-600 to-indigo-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-teal-500/10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold mb-3">
              <Globe className="w-3.5 h-3.5" />
              <span>{t('كۆپ تىل ئۆگىنىش مەركىزى','AI Polyglot Language Studio','AI Dil Öğrenme Merkezi','مركز تعلم اللغات')}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {t('تىل ئۆگىنىش ۋە گرامماتىكا مەشقاۋۇلى','AI Language Learning & Grammar Tutor','Dil Öğrenme ve Dilbilgisi','تعلم اللغات والقواعد')}
            </h2>
            <p className="mt-2 text-sm text-teal-100 max-w-2xl leading-relaxed">
              {lang === 'ug'
                ? 'ئىنگلىزچە، تۈركچە ۋە ئەرەبچە تىللىرىنى كۈندىلىك سۆزلۈك، سىنارىيەلىك سۆزلىشىش، تەلەپپۇز ئاڭلاش ۋە گرامماتىكا تۈزىتىش ئارقىلىق سىستېمىلىق ئۆگىنىڭ.'
                : 'Master English, Turkish, and Arabic with tailored daily vocabulary, real-life dialogue simulations, AI pronunciation examples, and AI grammar audits.'}
            </p>
          </div>

          {/* Quick Language Selector */}
          <div className="flex flex-wrap items-center gap-2 bg-white/10 backdrop-blur-md p-1.5 rounded-2xl border border-white/20">
            {(['en', 'tr', 'ar'] as const).map((lKey) => {
              const info = targetLangLabels[lKey];
              const isSelected = targetLang === lKey;
              return (
                <button
                  key={lKey}
                  aria-pressed={isSelected}
                  onClick={() => { if (targetLang !== lKey) { resetLesson(); resetGrammar(); setTargetLang(lKey); } }}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-md scale-105'
                      : 'text-white/90 hover:bg-white/20'
                  }`}
                >
                  <span className="text-base">{info.flag}</span>
                  <span>{info.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Level and Topic Controls Bar */}
        <div className="mt-6 pt-5 border-t border-white/15 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-teal-100">{t('دەرىجە:','Level:','Seviye:','المستوى:')}</span>
            {(['beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                aria-pressed={level === lvl}
                onClick={() => { if (level !== lvl) { resetLesson(); setLevel(lvl); } }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                  level === lvl ? 'bg-white text-teal-800 font-bold shadow-xs' : 'bg-black/20 text-white/80 hover:bg-black/30'
                }`}
              >
                {lang === 'ug'
                  ? lvl === 'beginner'
                    ? 'باشلانغۇچ'
                    : lvl === 'intermediate'
                    ? 'ئوتتۇرا'
                    : 'يۇقىرى'
                  : lang === 'tr' ? ({beginner:'Başlangıç',intermediate:'Orta',advanced:'İleri'}[lvl]) : lang === 'ar' ? ({beginner:'مبتدئ',intermediate:'متوسط',advanced:'متقدم'}[lvl]) : lvl}
              </button>
            ))}
          </div>

          {/* Predefined Topic Chips */}
          <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto py-1">
            {predefinedTopics.map((pt) => (
              <button
                key={pt.id}
                aria-pressed={topic === pt.prompt}
                onClick={() => {
                  if (topic !== pt.prompt) { resetLesson(); setTopic(pt.prompt); }
                }}
                className={`px-2.5 py-1 rounded-lg text-xs transition-all cursor-pointer ${
                  topic === pt.prompt ? 'bg-amber-400 text-slate-900 font-bold' : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                {lang === 'ug' ? pt.labelUg : lang === 'tr' ? ({tech:'Teknoloji',daily:'Günlük yaşam',business:'İş',travel:'Seyahat',academic:'Akademik'}[pt.id]) : lang === 'ar' ? ({tech:'التقنية',daily:'الحياة اليومية',business:'الأعمال',travel:'السفر',academic:'الدراسة'}[pt.id]) : pt.labelEn}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 grid gap-2">
          <label htmlFor="language-tutor-topic" className="text-xs font-semibold">{t('ئۆزىڭىز خالىغان تېما','Custom lesson topic','Özel ders konusu','موضوع الدرس الخاص')}</label>
          <input id="language-tutor-topic" dir="auto" value={topic} maxLength={LANGUAGE_TUTOR_TOPIC_MAX}
            onChange={e => { if (topic !== e.target.value) { resetLesson(); setTopic(e.target.value); } }}
            className="w-full rounded-xl bg-white text-slate-900 px-3 py-2 text-sm"
            placeholder={t('مەسىلەن: ئايرودروم','e.g. Airport','Örn. Havalimanı','مثال: المطار')} />
        </div>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400 rounded-xl border border-slate-200 p-3">
        {t('AI دىن دەرس، تەلەپپۇز ياكى گرامماتىكا سورىغاندا تېكىست Google Gemini غا يوللىنىدۇ. شەخسىي ئۇچۇر كىرگۈزمەڭ. بۇ مەشقلەر بۇ بەتنى تاقىغاندا ساقلانمايدۇ.',
          'Lesson, pronunciation and grammar requests send text to Google Gemini. Do not include private information. These exercises are not saved after leaving this view.',
          'Ders, telaffuz ve dilbilgisi istekleri metni Google Gemini’ye gönderir. Özel bilgi girmeyin. Bu alıştırmalar görünümden ayrılınca saklanmaz.',
          'ترسل طلبات الدرس والنطق والقواعد النص إلى Google Gemini. لا تُدخل معلومات خاصة. لا تُحفظ هذه التمارين عند مغادرة الصفحة.')}
      </p>
      {lesson && <div dir="auto" className="rounded-xl border border-slate-200 p-3 font-semibold">{lesson.topicTitle}</div>}

      {/* Main Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
        <button
          aria-pressed={activeSubTab === 'vocabulary'}
          onClick={() => { if(activeSubTab !== 'vocabulary') { ++speechRun.current; stopSpeakingAi(); setPlayingWordId(null); setAudioError(false); setActiveSubTab('vocabulary'); } }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === 'vocabulary'
              ? 'bg-teal-600 text-white shadow-md shadow-teal-500/20'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>{t('كۈندىلىك سۆزلۈك ۋە ئاۋاز','Vocabulary & Audio','Kelime ve Ses','المفردات والصوت')}</span>
          {lesson?.dailyWords?.length ? (
            <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-white/20 text-white">{lesson.dailyWords.length}</span>
          ) : null}
        </button>

        <button
          aria-pressed={activeSubTab === 'dialogue'}
          onClick={() => { if(activeSubTab !== 'dialogue') { ++speechRun.current; stopSpeakingAi(); setPlayingWordId(null); setAudioError(false); setActiveSubTab('dialogue'); } }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === 'dialogue'
              ? 'bg-teal-600 text-white shadow-md shadow-teal-500/20'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>{t('سۆزلىشىش مەشىقى','Dialogue Practice','Diyalog Alıştırması','تدريب الحوار')}</span>
        </button>

        <button
          aria-pressed={activeSubTab === 'grammarChecker'}
          onClick={() => { if(activeSubTab !== 'grammarChecker') { ++speechRun.current; stopSpeakingAi(); setPlayingWordId(null); setAudioError(false); setActiveSubTab('grammarChecker'); } }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === 'grammarChecker'
              ? 'bg-teal-600 text-white shadow-md shadow-teal-500/20'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <PenTool className="w-4 h-4" />
          <span>{t('جۈملە ۋە گرامماتىكا تەكشۈرۈش','Grammar Audit & Explainer','Dilbilgisi Denetimi','تدقيق القواعد')}</span>
        </button>

        <button
          aria-pressed={activeSubTab === 'quiz'}
          onClick={() => { if(activeSubTab !== 'quiz') { ++speechRun.current; stopSpeakingAi(); setPlayingWordId(null); setAudioError(false); setActiveSubTab('quiz'); } }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === 'quiz'
              ? 'bg-teal-600 text-white shadow-md shadow-teal-500/20'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>{t('كۈندىلىك سىناق','Daily Quiz','Günlük Test','اختبار يومي')}</span>
        </button>

        <button
          onClick={() => fetchLesson()}
          disabled={isLoadingLesson || !topic.trim()}
          className="mr-auto px-3 py-2 text-xs font-bold text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
          title={t('دەرس تەييارلاش','Generate Lesson','Ders oluştur','إنشاء درس')}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLesson ? 'animate-spin' : ''}`} />
          <span>{isLoadingLesson ? (t('تەييارلىنىۋاتىدۇ...','Generating...','Oluşturuluyor...','جارٍ الإنشاء...')) : (t('دەرس تەييارلاش','Generate Lesson','Ders oluştur','إنشاء درس'))}</span>
        </button>
      </div>

      {activeSubTab !== 'grammarChecker' && !lesson && <p role="status" className="rounded-xl bg-slate-50 dark:bg-slate-800 p-4 text-sm">
        {isLoadingLesson ? (lang === 'ug' ? 'دەرس تەييارلىنىۋاتىدۇ...' : 'Generating your lesson...') : (lang === 'ug' ? 'تىل، دەرىجە ۋە تېمىنى تاللاپ، دەرس تەييارلاش كۇنۇپكىسىنى بېسىڭ.' : 'Choose a language, level and topic, then select Generate Lesson.')}
      </p>}
      {/* 1. Vocabulary Sub-Tab */}
      {activeSubTab === 'vocabulary' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {lesson?.dailyWords?.map((item) => (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs hover:border-teal-400 dark:hover:border-teal-500 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 uppercase">
                      {item.partOfSpeech || 'word'}
                    </span>
                    <button
                      onClick={() => handleSpeak(item.word, item.id)}
                      className={`p-2 rounded-xl transition-colors cursor-pointer ${
                        playingWordId === item.id
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-teal-100 dark:hover:bg-teal-900/60'
                      }`}
                      aria-pressed={playingWordId === item.id}
                      aria-label={t('تەلەپپۇزنى ئاڭلاش','Listen pronunciation','Telaffuzu dinle','استمع للنطق') + ': ' + item.word}
                      title={t('تەلەپپۇزنى ئاڭلاش','Listen pronunciation','Telaffuzu dinle','استمع للنطق')}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-3">
                    <h3 lang={targetLang} dir="auto" className="text-xl font-bold text-slate-900 dark:text-white tracking-wide break-words">
                      {item.word}
                    </h3>
                    <p dir="auto" className="text-xs text-slate-400 font-mono mt-0.5 break-words">{item.phonetic}</p>
                    <p className="text-sm font-semibold text-teal-600 dark:text-teal-400 mt-2">
                      {item.translation}
                    </p>
                  </div>

                  {item.exampleSentence && (
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                      <p lang={targetLang} dir="auto" className="text-xs text-slate-700 dark:text-slate-300 italic break-words">
                        "{item.exampleSentence}"
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {item.exampleTranslation}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 flex items-center justify-between">
                  <button
                    onClick={() => handleSpeak(item.exampleSentence || item.word, `${item.id}-sentence`)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-teal-600 flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>{t('جۈملىنى ئاڭلاش','Listen sentence','Cümleyi dinle','استمع للجملة')}</span>
                  </button>
                  <span className="text-[10px] text-slate-500 font-medium">{t('AI ئاۋازى','AI audio','AI sesi','صوت AI')}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Grammar Quick Card */}
          {lesson?.grammarTip && (
            <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 border border-amber-200 dark:border-amber-800/60 rounded-3xl p-6">
              <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-300 font-bold text-sm mb-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>{lesson.grammarTip.title || (lang === 'ug' ? 'مۇھىم گرامماتىكا نۇقتىسى' : 'Grammar Focus')}</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
                {lesson.grammarTip.rule}
              </p>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                  <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 mb-1">
                    <Check className="w-3.5 h-3.5" />
                    <span>{lang === 'ug' ? 'توغرا ئىپادىلەش' : 'Correct'}</span>
                  </span>
                  <p className="text-slate-800 dark:text-slate-200">{lesson.grammarTip.goodExample}</p>
                </div>

                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800">
                  <span className="font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1 mb-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>{lang === 'ug' ? 'كۆپ كۆرۈلىدىغان خاتالىق' : 'Common Mistake'}</span>
                  </span>
                  <p className="text-slate-800 dark:text-slate-200">{lesson.grammarTip.badExample}</p>
                </div>
              </div>

              {lesson.grammarTip.explanation && (
                <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                  💡 {lesson.grammarTip.explanation}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. Dialogue Sub-Tab */}
      {activeSubTab === 'dialogue' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-6">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-teal-600" />
              <span>{lesson?.dialogue?.title || 'Dialogue Session'}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">{lesson?.dialogue?.scenario}</p>
          </div>

          <div className="space-y-4 max-w-3xl mx-auto">
            {lesson?.dialogue?.turns?.map((turn, idx) => {
              const isSpeakerA = turn.role === 'speakerA';
              return (
                <div
                  key={idx}
                  className={`flex flex-col ${isSpeakerA ? 'items-start' : 'items-end'}`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                      {turn.speakerName}
                    </span>
                    <button
                      onClick={() => handleSpeak(turn.text, `dialogue-${idx}`)}
                      className="p-1 rounded-md text-slate-400 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      aria-pressed={playingWordId === `dialogue-${idx}`}
                      title={t('جۈملىنى ئاڭلاش','Speak line','Cümleyi dinle','استمع للجملة')}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div
                    className={`max-w-lg p-4 rounded-2xl text-xs sm:text-sm font-medium ${
                      isSpeakerA
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white rounded-tl-sm'
                        : 'bg-teal-600 text-white rounded-tr-sm'
                    }`}
                  >
                    <p lang={targetLang} dir="auto" className="leading-relaxed font-sans break-words">{turn.text}</p>
                    <p
                      className={`text-xs mt-2 pt-2 border-t font-normal ${
                        isSpeakerA
                          ? 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          : 'border-teal-500/60 text-teal-100'
                      }`}
                    >
                      {turn.translation}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Grammar Checker Sub-Tab */}
      {activeSubTab === 'grammarChecker' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <PenTool className="w-4 h-4 text-teal-600" />
                <span>{t('جۈملىنى يېزىڭ ياكى چاپلاڭ','Input Text to Audit','Metni yazın veya yapıştırın','أدخل النص للتدقيق')}</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {lang === 'ug'
                  ? `${targetLangLabels[targetLang].name} تىلىدىكى جۈملە ياكى ماقالىڭىزنى كىرگۈزۈڭ، سۈنئىي ئىدراك گرامماتىكا ۋە سۆز ئىشلىتىلىشىنى تەھلىل قىلىدۇ.`
                  : `Type sentences in ${targetLangLabels[targetLang].name}. AI will inspect tense, prepositions, spelling, and tone.`}
              </p>
            </div>

            <textarea
              rows={6}
              dir="auto"
              lang={targetLang}
              aria-label={t('گرامماتىكا تەكشۈرۈش تېكىستى','Text for grammar check','Dilbilgisi metni','نص لتدقيق القواعد')}
              maxLength={LANGUAGE_TUTOR_TEXT_MAX}
              value={userGrammarInput}
              onChange={(e) => { resetGrammar(); setUserGrammarInput(e.target.value); }}
              placeholder={targetLangLabels[targetLang].defaultPlaceholder}
              className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
            />

            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">
                {userGrammarInput.length} / {LANGUAGE_TUTOR_TEXT_MAX}
              </span>
              <button
                onClick={handleCheckGrammar}
                disabled={isCheckingGrammar || !userGrammarInput.trim() || userGrammarInput.length > LANGUAGE_TUTOR_TEXT_MAX}
                className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-all shadow-md shadow-teal-500/20 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isCheckingGrammar ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{t('تەكشۈرۈۋاتىدۇ...','Auditing...','Denetleniyor...','جارٍ التدقيق...')}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('گرامماتىكىنى تەكشۈرۈش','Check Grammar','Dilbilgisini denetle','دقق القواعد')}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Grammar Result Column */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{t('تەھلىل نەتىجىسى ۋە تۈزىتىلگەن نۇسخا','Audit Result & Polish','Denetim Sonucu','نتيجة التدقيق')}</span>
            </h3>

            {grammarResult ? (
              <div className="space-y-4">
                {/* Score Banner */}
                <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div>
                    <p className="text-xs font-semibold text-slate-500">{t('AI مۆلچەر نومۇرى','AI estimated score','AI tahmini puan','تقييم AI تقديري')}</p>
                    <p className="text-2xl font-black text-teal-600 dark:text-teal-400">{grammarResult.score} / 100</p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      grammarResult.hasErrors
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    }`}
                  >
                    {grammarResult.hasErrors
                      ? (lang === 'ug' ? 'تۈزىتىشكە تېگىشلىك ئورۇنلار بار' : 'Corrections Suggested')
                      : t('AI كۆرۈنەرلىك خاتالىق بايقىمىدى','AI found no obvious errors','AI belirgin hata bulmadı','لم يرصد AI أخطاء واضحة')}
                  </span>
                </div>

                {/* Corrected Text Box */}
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                      {lang === 'ug' ? 'تۈزىتىلگەن نۇسخىسى:' : 'Corrected Version:'}
                    </span>
                    <button
                      aria-pressed={playingWordId === 'corrected-text'}
                      onClick={() => handleSpeak(grammarResult.correctedText, 'corrected-text')}
                      className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1 font-semibold hover:underline"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{lang === 'ug' ? 'ئاڭلاش' : 'Listen'}</span>
                    </button>
                  </div>
                  <p lang={targetLang} dir="auto" className="text-xs sm:text-sm text-slate-900 dark:text-white font-medium leading-relaxed font-sans break-words">
                    {grammarResult.correctedText}
                  </p>
                </div>

                {grammarResult.tips?.length > 0 && <div className="rounded-xl border border-slate-200 p-3 text-sm">
                  <h4 className="font-semibold">{t('مەشىق تەكلىپى','Practice tips','Alıştırma önerileri','نصائح للتدريب')}</h4>
                  <ul className="list-disc ps-5 mt-2">{grammarResult.tips.map((tip, index) => <li key={index} dir="auto">{tip}</li>)}</ul>
                </div>}
                {/* Explanations List */}
                {grammarResult.explanations?.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {lang === 'ug' ? 'تەپسىلىي خاتالىق ئانالىزى:' : 'Detailed Breakdown:'}
                    </h4>
                    {grammarResult.explanations.map((exp, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs space-y-1"
                      >
                        <div className="flex items-center gap-2">
                          <span className="line-through text-rose-500 font-medium">{exp.errorSnippet}</span>
                          <ChevronRight className="w-3 h-3 text-slate-400" />
                          <span className="text-emerald-600 font-bold">{exp.correction}</span>
                          {exp.category && (
                            <span className="mr-auto px-1.5 py-0.5 rounded text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                              {exp.category}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-600 dark:text-slate-400">{exp.reason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-center text-slate-400">
                <PenTool className="w-8 h-8 stroke-1 mb-2 text-slate-300 dark:text-slate-600" />
                <p className="text-xs">
                  {lang === 'ug'
                    ? 'جۈملىنى يېزىپ «تەكشۈرۈش» كۇنۇپكىسىنى باسسىڭىز، گرامماتىكا تەھلىلى بۇ يەردە كۆرۈنىدۇ.'
                    : 'Input your sentence and hit audit to see comprehensive explanations.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Quiz Sub-Tab */}
      {activeSubTab === 'quiz' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-6 max-w-3xl mx-auto">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-4 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                <span>{t('بۈگۈنكى سۆزلۈك سىنىقى','Daily Vocabulary Quiz','Günlük Kelime Testi','اختبار المفردات اليومي')}</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {lang === 'ug' ? 'يۇقىرىدا ئۆگەنگەن سۆزلەر بويىچە بىلىمىڭىزنى مۇستەھكەملەڭ.' : 'Reinforce the words you just learned.'}
              </p>
            </div>
            {quizSubmitted && (
              <div className="text-right">
                <p className="text-xs text-slate-500">{t('نەتىجىڭىز','Score','Puan','النتيجة')}</p>
                <p className="text-xl font-bold text-teal-600">{quizScore} / {lesson?.dailyWords?.length || 0}</p>
              </div>
            )}
          </div>

          <div className="space-y-6">
            {lesson?.dailyWords?.map((wordItem, qIdx) => {
              const correctOption = wordItem.translation;
              const options = quizOptions(correctOption);

              const userPick = selectedAnswers[qIdx];
              return (
                <div key={wordItem.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <p className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                    {qIdx + 1}. "{wordItem.word}" {t('سۆزىنىڭ ئۇيغۇرچە مەنىسى نېمە؟','means:','ne anlama gelir?','تعني:')}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {options.map((opt, optIdx) => {
                      const isChosen = userPick === optIdx;
                      const isCorrect = opt === correctOption;
                      let btnStyle = 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';

                      if (quizSubmitted) {
                        if (isCorrect) {
                          btnStyle = 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-400 font-bold';
                        } else if (isChosen && !isCorrect) {
                          btnStyle = 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-400';
                        }
                      } else if (isChosen) {
                        btnStyle = 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-500 font-bold';
                      }

                      return (
                        <button
                          key={optIdx}
                          disabled={quizSubmitted}
                          aria-pressed={isChosen}
                          onClick={() => setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                          className={`p-3 rounded-xl border text-xs text-start transition-all cursor-pointer ${btnStyle}`}
                        >
                          {opt}{quizSubmitted && isCorrect && <span aria-label={t('توغرا','Correct','Doğru','صحيح')}> ✓</span>}{quizSubmitted && isChosen && !isCorrect && <span aria-label={t('خاتا','Incorrect','Yanlış','خطأ')}> ✗</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {!quizSubmitted ? (
              <button
                onClick={() => {
                  let score = 0;
                  lesson?.dailyWords?.forEach((w, idx) => {
                    const options = quizOptions(w.translation);
                    if (options[selectedAnswers[idx]] === w.translation) {
                      score++;
                    }
                  });
                  setQuizScore(score);
                  setQuizSubmitted(true);
                }}
                disabled={!lesson || Object.keys(selectedAnswers).length < lesson.dailyWords.length || new Set(lesson.dailyWords.map(w => w.translation)).size < 2}
                className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-all shadow-md shadow-teal-500/20 disabled:opacity-50 cursor-pointer"
              >
                {t('نەتىجىنى تاپشۇرۇش','Submit Quiz','Testi gönder','إرسال الاختبار')}
              </button>
            ) : (
              <button
                onClick={() => {
                  setSelectedAnswers({});
                  setQuizSubmitted(false);
                  setQuizScore(0);
                }}
                className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition-all cursor-pointer"
              >
                {t('قايتا سىناش','Retake Quiz','Yeniden dene','إعادة الاختبار')}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
