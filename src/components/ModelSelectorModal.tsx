import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle, Brain, Check, CheckCircle2, Cpu, Eye, Feather, Flame, Image as ImageIcon,
  Key, Lock, ChevronDown, Mic, Search, Sparkles, X, Zap,
} from 'lucide-react';
import { GEMINI_MODELS, isSelectableChatModel } from '../data/geminiModels';
import type { AppLanguage, GeminiModelInfo } from '../types';

interface ModelSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  lang: AppLanguage;
}

type Filter = 'all' | 'free' | 'text' | 'multimodal';
type KeyStatus = 'checking' | 'configured' | 'unconfigured' | 'unknown';

const copy = {
  ug: {
    title: 'Gemini مودېلىنى تاللاش', close: 'تاقاش', search: 'مودېل ئىزدەش', clear: 'ئىزدەشنى تازىلاش',
    api: 'Gemini API', checking: 'تەكشۈرۈلۈۋاتىدۇ', configured: 'مۇلازىمېتىر ئاچقۇچى تەڭشەلگەن',
    unconfigured: 'مۇلازىمېتىر ئاچقۇچى تەڭشەلمىگەن', unknown: 'ھالەت نامەلۇم',
    serverKey: 'شەخسىي ئاچقۇچ كىرگۈزۈش ھاجەتسىز.', all: 'ھەممىسى', free: 'ھەقسىز كوتالىق',
    text: 'تېكىست ۋە كود', multimodal: 'رەسىم، ئاۋاز، سىن', empty: 'ماس كېلىدىغان مودېل يوق',
    pricing: 'ھەقسىز كوتا ۋە باھا Google ھېساباتىغا باغلىق.', filters: 'مودېل سۈزگۈچى', models: 'مودېللار', other: 'باشقا مودېللار', paid: 'ھەقلىق API لازىم', specialized: 'بۇ سۆھبەتتە قوزغىتىلمىغان',
  },
  en: {
    title: 'Choose a Gemini model', close: 'Close', search: 'Search models', clear: 'Clear search',
    api: 'Gemini API', checking: 'Checking', configured: 'Server key configured',
    unconfigured: 'Server key not configured', unknown: 'Status unavailable',
    serverKey: 'No personal key needed.', all: 'All', free: 'Free tier',
    text: 'Text & code', multimodal: 'Media & live', empty: 'No matching models',
    pricing: 'Free quota and pricing depend on the Google account.', filters: 'Filter models', models: 'Models', other: 'Other models', paid: 'Paid API required', specialized: 'Not enabled in chat',
  },
  tr: {
    title: 'Gemini modeli seç', close: 'Kapat', search: 'Model ara', clear: 'Aramayı temizle',
    api: 'Gemini API', checking: 'Kontrol ediliyor', configured: 'Sunucu anahtarı yapılandırıldı',
    unconfigured: 'Sunucu anahtarı yapılandırılmadı', unknown: 'Durum bilinmiyor',
    serverKey: 'Kişisel anahtar gerekmez.', all: 'Tümü', free: 'Ücretsiz kota',
    text: 'Metin ve kod', multimodal: 'Görsel, ses, video', empty: 'Eşleşen model yok',
    pricing: 'Ücretsiz kota ve fiyat Google hesabına bağlıdır.', filters: 'Modelleri filtrele', models: 'Modeller', other: 'Diğer modeller', paid: 'Ücretli API gerekir', specialized: 'Sohbette etkin değil',
  },
  ar: {
    title: 'اختر نموذج Gemini', close: 'إغلاق', search: 'ابحث عن نموذج', clear: 'مسح البحث',
    api: 'Gemini API', checking: 'جارٍ التحقق', configured: 'مفتاح الخادم مُعد',
    unconfigured: 'مفتاح الخادم غير مُعد', unknown: 'الحالة غير معروفة',
    serverKey: 'لا حاجة لإدخال مفتاح شخصي.', all: 'الكل', free: 'حصة مجانية',
    text: 'نص وبرمجة', multimodal: 'وسائط وبث مباشر', empty: 'لا توجد نماذج مطابقة',
    pricing: 'تعتمد الحصة المجانية والأسعار على حساب Google.', filters: 'تصفية النماذج', models: 'النماذج', other: 'نماذج أخرى', paid: 'يتطلب API مدفوعة', specialized: 'غير مفعّل في المحادثة',
  },
};

const icons = { Zap, Brain, Flame, Feather, Image: ImageIcon, Eye, Mic, Sparkles };
function modelPurpose(model: GeminiModelInfo, lang: AppLanguage) {
  return lang === 'ug' ? model.badgeUg : lang === 'tr' ? model.badgeTr || model.badgeEn
    : lang === 'ar' ? model.badgeAr || model.badgeEn : model.badgeEn;
}

const filters: Filter[] = ['all', 'free', 'text', 'multimodal'];

export const ModelSelectorModal: React.FC<ModelSelectorModalProps> = ({
  isOpen, onClose, selectedModelId, onSelectModel, lang,
}) => {
  const t = copy[lang] || copy.en;
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<Filter>('all');
  const [showOthers, setShowOthers] = useState(false);
  const [keyStatus, setKeyStatus] = useState<KeyStatus>('checking');
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    setKeyStatus('checking');
    setSearchQuery('');
    setActiveTab('all');
    setShowOthers(false);
    fetch('/api/health', { signal: controller.signal, cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Health unavailable');
        const data = await res.json();
        if (typeof data.hasApiKey !== 'boolean') throw new Error('Key status unavailable');
        if (!controller.signal.aborted) setKeyStatus(data.hasApiKey ? 'configured' : 'unconfigured');
      })
      .catch(() => { if (!controller.signal.aborted) setKeyStatus('unknown'); });

    // Reach the close control via keyboard and keep Tab in the modal.
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
      } else if (event.key === 'Tab') {
        const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), a[href]',
        ) || []);
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (!first || !last) return;
        if (event.shiftKey && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !dialogRef.current?.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      controller.abort();
      document.removeEventListener('keydown', handleKey);
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const q = searchQuery.trim().toLocaleLowerCase();
  const filteredModels = GEMINI_MODELS.filter((model) => {
    const media = model.chatAvailability === 'specialized';
    if (activeTab === 'free' && !isSelectableChatModel(model.id)) return false;
    if (activeTab === 'text' && media) return false;
    if (activeTab === 'multimodal' && !media) return false;
    if (!q) return true;
    const searchFields = [
      model.name, model.id, model.badgeUg, model.badgeEn, model.badgeTr, model.badgeAr,
      model.descriptionUg, model.descriptionEn, model.descriptionTr, model.descriptionAr,
    ];
    return searchFields.some((value) => value?.toLocaleLowerCase().includes(q));
  });

  const collapsibleOthers = activeTab === 'all' && !q;
  const shownModels = collapsibleOthers && !showOthers ? filteredModels.filter(model => isSelectableChatModel(model.id)) : filteredModels;
  const hiddenCount = filteredModels.filter(model => !isSelectableChatModel(model.id)).length;
  const otherToggle = (
    <button id="gemini-other-models" type="button" aria-expanded={showOthers} onClick={() => setShowOthers(value => !value)}
      className="flex items-center justify-between w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
      <span>{t.other} ({hiddenCount})</span><ChevronDown className={`w-4 h-4 ${showOthers ? 'rotate-180' : ''}`} aria-hidden="true"/>
    </button>
  );
  const StatusIcon = keyStatus === 'configured' ? CheckCircle2 : keyStatus === 'checking' ? Key : AlertCircle;

  return (
    <div
      id="gemini-model-selector-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      dir={lang === 'ug' || lang === 'ar' ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gemini-model-selector-title"
        className="flex flex-col w-full min-w-0 max-w-xl max-h-[92vh] max-h-[calc(100dvh-1rem)] overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className="shrink-0 p-2 rounded-xl text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60"><Cpu className="w-5 h-5" /></span>
            <h2 id="gemini-model-selector-title" className="text-base sm:text-lg font-bold break-words">{t.title}</h2>
          </div>
          <button id="close-model-selector-btn" ref={closeRef} type="button" title={t.close} aria-label={t.close} onClick={onClose}
            className="shrink-0 p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-indigo-500">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* Server-side key status only: no personal key input or secret handling. */}
        <div className="shrink-0 px-3 sm:px-4 py-2 bg-slate-50 dark:bg-slate-900/80 border-b border-slate-100 dark:border-slate-800">
          <div id="gemini-key-status" role="status" data-status={keyStatus} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200"><Key className="w-3.5 h-3.5" aria-hidden="true"/><bdi dir="ltr">{t.api}</bdi></span>
            <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium ${keyStatus === 'configured' ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' : keyStatus === 'unconfigured' ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
              <StatusIcon className="w-3.5 h-3.5" aria-hidden="true"/>{t[keyStatus]}
            </span>
            <span className="text-slate-500 dark:text-slate-400 text-[11px]">{t.serverKey}</span>
          </div>
        </div>

        <div className="shrink-0 px-3 sm:px-4 py-2.5 space-y-2 border-b border-slate-100 dark:border-slate-800">
          <div className="relative flex items-center">
            <Search className="absolute start-3 w-4 h-4 text-slate-400 pointer-events-none" aria-hidden="true"/>
            <input id="gemini-model-search" type="text" aria-label={t.search} value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t.search}
              className="w-full min-w-0 ps-9 pe-9 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500"/>
            {searchQuery && <button type="button" onClick={() => setSearchQuery('')} aria-label={t.clear}
              className="absolute end-1 p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"><X className="w-4 h-4" aria-hidden="true"/></button>}
          </div>
          <div role="group" aria-label={t.filters} className="flex flex-wrap gap-1.5 text-xs">
            {filters.map((filter) => (
              <button key={filter} id={`model-filter-${filter}`} type="button" aria-pressed={filter === activeTab} onClick={() => setActiveTab(filter)}
                className={`px-2.5 py-1.5 rounded-lg font-medium focus-visible:ring-2 focus-visible:ring-indigo-500 transition-colors ${activeTab === filter ? 'text-white bg-indigo-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'}`}>
                {t[filter]}{filter === 'all' ? ` (${GEMINI_MODELS.length})` : ''}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2.5 sm:p-3 space-y-1.5" aria-label={t.models}>
          {filteredModels.length === 0 ? (
            <p role="status" className="text-sm text-center text-slate-500 py-8">{t.empty}</p>
          ) : shownModels.map((model, index) => {
            const enabled = isSelectableChatModel(model.id);
            const selected = enabled && model.id === selectedModelId;
            const Icon = icons[model.iconName as keyof typeof icons] || Sparkles;
            return (
              <React.Fragment key={model.id}>
                {collapsibleOthers && showOthers && !enabled && (index === 0 || isSelectableChatModel(shownModels[index - 1].id)) && otherToggle}
              <button
                key={model.id} id={`model-card-${model.id}`} type="button" aria-pressed={selected} disabled={!enabled} data-access={model.chatAvailability}
                onClick={() => { if (enabled) { onSelectModel(model.id); onClose(); } }}
                className={`w-full min-w-0 flex items-center text-start gap-2.5 rounded-xl border px-2.5 sm:px-3 py-2 transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-70 disabled:cursor-not-allowed ${selected ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'}`}
              >
                <span className="shrink-0 p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400"><Icon className="w-4 h-4" aria-hidden="true"/></span>
                <span className="flex-1 min-w-0">
                  <bdi dir="ltr" className={`block break-words text-sm sm:text-[15px] font-semibold leading-tight ${lang === 'ug' || lang === 'ar' ? 'text-right' : 'text-left'}`}>{model.name}</bdi>
                  <span className="block text-xs text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">{enabled ? modelPurpose(model, lang) : model.chatAvailability === 'paid' ? t.paid : t.specialized}</span>
                </span>
                <span aria-hidden="true" className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center ${selected ? 'bg-indigo-600 text-white' : 'border border-slate-300 dark:border-slate-600'}`}>
                  {!enabled ? <Lock className="w-3 h-3 text-slate-500" /> : selected && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                </span>
              </button>
              </React.Fragment>
            );
          })}
          {collapsibleOthers && !showOthers && hiddenCount > 0 && otherToggle}
        </div>
        <footer className="shrink-0 border-t border-slate-100 dark:border-slate-800 px-3 sm:px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400">
          {t.pricing} <a href="https://aistudio.google.com/" target="_blank" rel="noopener noreferrer" className="text-indigo-600 dark:text-indigo-400 underline">Google AI Studio</a>
        </footer>
      </div>
    </div>
  );
};
