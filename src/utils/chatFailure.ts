import type { AppLanguage } from '../types';

const messages = {
  CHAT_INPUT_INVALID: {
    ug: 'ئۇچۇر ياكى قوشۇمچە ھۆججەت بەك چوڭ ياكى فورماتى ماس كەلمەيدۇ. قىسمەن بۆلۈپ قايتا سىناڭ.',
    en: 'The message or attachments exceed the supported limits or formats. Split them into smaller requests.',
    tr: 'Mesaj veya ekler desteklenen sınırı ya da biçimi aşıyor. Daha küçük isteklere bölün.',
    ar: 'تتجاوز الرسالة أو المرفقات الحجم أو التنسيق المدعوم. قسّمها إلى طلبات أصغر.',
  },
  CHAT_MODEL_DISABLED: {
    ug: 'تاللىغان مودېل ھەقسىز تېكىستلىك سۆھبەتكە ئېچىلمىغان. باشقا مودېلنى ئۆزىڭىز تاللاڭ.',
    en: 'The selected model is not enabled for free text chat. Choose another model manually.',
    tr: 'Seçilen model ücretsiz metin sohbeti için etkin değil. Başka bir modeli kendiniz seçin.',
    ar: 'النموذج المحدد غير مفعّل للمحادثة النصية المجانية. اختر نموذجًا آخر بنفسك.',
  },
  CHAT_MODEL_QUOTA: {
    ug: 'Gemini تاللىغان مودېلنىڭ ئىشلىتىش چېكىگە يەتكەنلىكىنى بىلدۈردى. باشقا مودېل ئاپتوماتىك سىنالمىدى.',
    en: 'Gemini reported a quota or rate limit for the selected model. No other model was tried.',
    tr: 'Gemini, seçilen model için kota veya hız sınırı bildirdi. Başka bir model denenmedi.',
    ar: 'أبلغ Gemini عن بلوغ حصة أو حد استخدام النموذج المحدد. لم تتم تجربة نموذج آخر.',
  },
  CHAT_MODEL_UNAVAILABLE: {
    ug: 'Gemini دىن تاللىغان مودېلنىڭ جاۋابى كەلمىدى. باشقا مودېل ئاپتوماتىك سىنالمىدى.',
    en: 'The selected Gemini model did not return an answer. No other model was tried.',
    tr: 'Seçilen Gemini modeli yanıt vermedi. Başka bir model denenmedi.',
    ar: 'لم يُرجع نموذج Gemini المحدد جوابًا. لم تتم تجربة نموذج آخر.',
  },
  CHAT_NOT_CONFIGURED: {
    ug: 'بۇ تور بېكەتنىڭ سۆھبەت AI مۇلازىمىتى تېخى تەڭشەلمىگەن.',
    en: 'This website’s chat AI service is not configured.',
    tr: 'Bu sitenin sohbet yapay zekâ hizmeti yapılandırılmamış.',
    ar: 'خدمة المحادثة بالذكاء الاصطناعي لهذا الموقع غير مهيأة.',
  },
  SITE_AI_MINUTE_LIMIT: {
    ug: 'تور بېكەتنىڭ بىر مىنۇتلۇق AI ئىشلىتىش چېكىگە يەتتىڭىز. Gemini غا تەلەپ يوللانمىدى.',
    en: 'The website’s per-minute AI request limit was reached. No request was sent to Gemini.',
    tr: 'Sitenin dakikalık yapay zekâ istek sınırına ulaşıldı. Gemini’ye istek gönderilmedi.',
    ar: 'بلغ الموقع حد طلبات الذكاء الاصطناعي في الدقيقة. لم يُرسل طلب إلى Gemini.',
  },
  SITE_AI_DAILY_LIMIT: {
    ug: 'تور بېكەتنىڭ ئورتاق كۈندىلىك AI ئىشلىتىش چېكى توشتى. Gemini غا تەلەپ يوللانمىدى.',
    en: 'The website’s shared daily AI request limit was reached. No request was sent to Gemini.',
    tr: 'Sitenin ortak günlük yapay zekâ istek sınırına ulaşıldı. Gemini’ye istek gönderilmedi.',
    ar: 'بلغ الموقع الحد اليومي المشترك لطلبات الذكاء الاصطناعي. لم يُرسل طلب إلى Gemini.',
  },
  SITE_AI_LIMIT_UNAVAILABLE: {
    ug: 'تور بېكەتنىڭ AI ئىشلىتىش چېكىنى تەكشۈرۈش مۇلازىمىتى ۋاقىتلىق ئىشلىمەيۋاتىدۇ. Gemini غا تەلەپ يوللانمىدى.',
    en: 'The website’s AI quota check is temporarily unavailable. No request was sent to Gemini.',
    tr: 'Sitenin yapay zekâ kota kontrolü geçici olarak kullanılamıyor. Gemini’ye istek gönderilmedi.',
    ar: 'خدمة التحقق من حصة الذكاء الاصطناعي بالموقع غير متاحة مؤقتًا. لم يُرسل طلب إلى Gemini.',
  },
  SITE_RATE_LIMIT: {
    ug: 'تور بېكەتكە قىسقا ۋاقىتتا بەك كۆپ تەلەپ يوللاندى.',
    en: 'The website received too many requests in a short time.',
    tr: 'Site kısa sürede çok fazla istek aldı.',
    ar: 'تلقى الموقع طلبات كثيرة في وقت قصير.',
  },
  CHAT_OFFLINE: {
    ug:'ئىنتېرنېت ئۇلىنىشى يوق. ئۇچۇرىڭىز سۆھبەتتە قالدى؛ Gemini غا يوللانمىدى. تورغا ئۇلانغاندىن كېيىن قولدا قايتا سىناڭ.',
    en:'You are offline. The message remains in your chat; no request was sent to Gemini. Reconnect and retry manually.',
    tr:'Çevrimdışısınız. Mesaj sohbetinizde kaldı; Gemini’ye gönderilmedi. Bağlanıp elle tekrar deneyin.',
    ar:'أنت غير متصل. بقيت الرسالة في المحادثة ولم تُرسل إلى Gemini. أعد الاتصال وحاول يدويًا.',
  },
  CHAT_TIMEOUT:{
    ug:'AI جاۋابىنى كۈتۈش ۋاقتى توشتى. جاۋاب دەلىللەنمىدى؛ ئاپتوماتىك قايتا يوللانمايدۇ.',
    en:'The AI request timed out. No answer was confirmed; the request will not automatically retry.',
    tr:'Yapay zekâ isteği zaman aşımına uğradı. Yanıt doğrulanmadı; otomatik tekrar denenmeyecek.',
    ar:'انتهت مهلة الطلب. لم يُؤكَّد جواب، ولن يُعاد الطلب تلقائيًا.',
  },
  CHAT_NETWORK_ERROR:{
    ug:'تور بېكىتىگە ئۇلىنىش ئۈزۈلدى. جاۋاب دەلىللەنمىدى؛ ئۇلىنىشنى تەكشۈرۈپ قايتا سىناڭ.',
    en:'The connection to the website failed. No answer was confirmed. Check your connection and retry manually.',
    tr:'Site bağlantısı başarısız. Yanıt doğrulanmadı. Bağlantıyı kontrol edip elle tekrar deneyin.',
    ar:'تعذّر الاتصال بالموقع. لم يُؤكَّد جواب. تحقّق من الاتصال وحاول يدويًا.',
  },
  CHAT_SITE_UNAVAILABLE:{
    ug:'تور بېكىتىنىڭ AI مۇلازىمىتى ۋاقىتلىق ئىشلىمەيۋاتىدۇ. كېيىن قايتا سىناڭ.',
    en:'The website’s AI service is temporarily unavailable. Retry manually later.',
    tr:'Sitenin yapay zekâ hizmeti geçici olarak kullanılamıyor. Daha sonra elle tekrar deneyin.',
    ar:'خدمة الذكاء الاصطناعي بالموقع غير متاحة مؤقتًا. حاول يدويًا لاحقًا.',
  },
  CHAT_RESPONSE_INVALID:{
    ug:'AI مۇلازىمىتى ئىشلەتكىلى بولىدىغان جاۋاب قايتۇرمىدى. قايتا سىناڭ.',
    en:'The AI service did not return a usable answer. Retry manually.',
    tr:'Yapay zekâ hizmeti kullanılabilir bir yanıt vermedi. Elle tekrar deneyin.',
    ar:'لم تُرجع خدمة الذكاء الاصطناعي جوابًا صالحًا للاستخدام. حاول يدويًا.',
  },
  UNKNOWN: {
    ug: 'AI جاۋابىنى ئېلىش مۇمكىن بولمىدى. قولدا قايتا سىناپ بېقىڭ.',
    en: 'An AI answer could not be retrieved. Please retry manually.',
    tr: 'Yapay zekâ yanıtı alınamadı. Lütfen elle tekrar deneyin.',
    ar: 'تعذر الحصول على جواب الذكاء الاصطناعي. يرجى إعادة المحاولة يدويًا.',
  },
} as const;

export function retryAfterSeconds(value: string | null, now = Date.now()): number | undefined {
  if (!value) return;
  const seconds = /^\d{1,5}$/.test(value.trim())
    ? Number(value) : /^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(value.trim())
      ? Math.ceil((Date.parse(value) - now) / 1000) : NaN;
  return Number.isSafeInteger(seconds) && seconds > 0 && seconds <= 86400 ? seconds : undefined;
}

/** Only fixed, localized messages; never show or log server-controlled raw error strings. */
export function chatFailureText(lang: AppLanguage, code?: unknown, retryAfter?: string | null, providerStatus?: unknown): string {
  const key = typeof code === 'string' && Object.prototype.hasOwnProperty.call(messages, code)
    ? code as keyof typeof messages : 'UNKNOWN';
  let text: string = messages[key][lang];
  if ((key === 'CHAT_MODEL_QUOTA' || key === 'CHAT_MODEL_UNAVAILABLE' || key === 'CHAT_TIMEOUT') &&
      typeof providerStatus === 'number' && Number.isInteger(providerStatus) && providerStatus >= 400 && providerStatus <= 599) {
    text += ` (HTTP ${providerStatus})`;
  }
  const seconds = retryAfterSeconds(retryAfter ?? null);
  if (seconds !== undefined) {
    text += ' ' + ({
      ug: `${seconds} سېكۇنت ساقلاپ، قولدا قايتا سىناڭ.`,
      en: `Wait at least ${seconds} seconds before trying again manually.`,
      tr: `Elle tekrar denemeden önce en az ${seconds} saniye bekleyin.`,
      ar: `انتظر ${seconds} ثانية على الأقل قبل إعادة المحاولة يدويًا.`,
    }[lang]);
  } else if (key === 'CHAT_MODEL_QUOTA' || key === 'CHAT_MODEL_UNAVAILABLE') {
    text += ' ' + ({
      ug: 'كېيىن قولدا قايتا سىناڭ ياكى باشقا مودېل تاللاڭ.',
      en: 'Retry manually later or choose another model.',
      tr: 'Daha sonra elle tekrar deneyin veya başka bir model seçin.',
      ar: 'أعد المحاولة يدويًا لاحقًا أو اختر نموذجًا آخر.',
    }[lang]);
  }
  return text;
}

/** Distinguish the website gateway from a verified provider error. Never expose raw response bodies. */
export function chatHttpFailureText(lang:AppLanguage,status:number,code:unknown,retryAfter?:string|null,providerStatus?:unknown):string {
 if(typeof code==='string'&&Object.prototype.hasOwnProperty.call(messages,code))return chatFailureText(lang,code,retryAfter,providerStatus);
 const fallback=status===429?'SITE_RATE_LIMIT':status===504?'CHAT_TIMEOUT':status>=500?'CHAT_SITE_UNAVAILABLE':'UNKNOWN';
 return chatFailureText(lang,fallback,retryAfter);
}
