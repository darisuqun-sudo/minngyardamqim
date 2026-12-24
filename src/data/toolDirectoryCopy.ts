import type { AppLanguage } from '../types';
import type { toolPages } from '../workspaceRoutes';

type Tool = (typeof toolPages)[number];
// Short descriptions describe existing capabilities, not new provider guarantees.
export const toolDescriptions: Record<Tool, Record<AppLanguage, string>> = {
  productivity: {ug:'ۋەزىپە، نىشان ۋە شەخسىي خاتىرىلىرىڭىزنى تەشكىللەڭ.', en:'Organize tasks, goals and personal notes.', tr:'Görevleri, hedefleri ve kişisel notları düzenleyin.', ar:'نظّم المهام والأهداف والملاحظات الشخصية.'},
  projects: {ug:'تۈر قېلىپلىرىنى كۆرۈڭ ۋە كودىنى چۈشۈرۈڭ.', en:'Explore project templates and download their code.', tr:'Proje şablonlarını inceleyin ve kodlarını indirin.', ar:'استعرض قوالب المشاريع ونزّل أكوادها.'},
  calendar: {ug:'ۋاقتىڭىزنى پىلانلاپ، ئىشلارنى كالېندارغا ئورۇنلاشتۇرۇڭ.', en:'Plan your time and schedule events on a calendar.', tr:'Zamanınızı planlayın ve takvime etkinlik ekleyin.', ar:'خطط لوقتك وجدول الأنشطة في التقويم.'},
  knowledge: {ug:'ھۆججەت ساقلاڭ، مەنبە ئىزدەڭ ۋە بىلىم توپلاڭ.', en:'Save documents, search sources and build your knowledge base.', tr:'Belgeleri kaydedin, kaynak arayın ve bilgi biriktirin.', ar:'احفظ المستندات وابحث في المصادر وابنِ قاعدة معرفية.'},
  codingStudio: {ug:'كود يېزىڭ، تەھلىل قىلىڭ ۋە قوللايدىغان كودلارنى سىناڭ.', en:'Write, analyze and test supported code.', tr:'Kod yazın, analiz edin ve desteklenen kodları test edin.', ar:'اكتب الأكواد وحلّلها واختبر الأكواد المدعومة.'},
  imageStudio: {ug:'تېكىست ئارقىلىق رەسىم ئىجاد قىلىڭ ۋە تەھرىرلەڭ.', en:'Generate images from text and edit them.', tr:'Metinden görsel oluşturun ve düzenleyin.', ar:'أنشئ الصور من النص وعدّلها.'},
  languageTutor: {ug:'تىل ئۆگىنىڭ، گرامماتىكا ۋە مەشىقلەرنى سىناڭ.', en:'Learn languages with grammar and practice exercises.', tr:'Dil öğrenin, dilbilgisi ve alıştırmalarla pratik yapın.', ar:'تعلّم اللغات وتدرّب على القواعد والتمارين.'},
  contractBuilder: {ug:'رەسمىي ھۆججەت ۋە توختام لايىھىسى تەييارلاڭ.', en:'Draft formal documents and contracts.', tr:'Resmî belge ve sözleşme taslakları hazırlayın.', ar:'أعد مسودات المستندات الرسمية والعقود.'},
  promptlab: {ug:'AI بۇيرۇقلىرىنى يېزىڭ، سىناڭ ۋە ساقلاڭ.', en:'Write, test and save AI prompts.', tr:'Yapay zekâ komutları yazın, test edin ve kaydedin.', ar:'اكتب تعليمات الذكاء الاصطناعي واختبرها واحفظها.'},
  voicememos: {ug:'ئاۋازلىق خاتىرە ئېلىڭ ۋە تېكىستكە ئايلاندۇرۇڭ.', en:'Record voice notes and transcribe them.', tr:'Sesli not kaydedin ve metne dönüştürün.', ar:'سجّل الملاحظات الصوتية وحوّلها إلى نص.'},
  webReader: {ug:'ماقالە مەزمۇنىنى ئوقۇپ، خۇلاسىلەڭ.', en:'Read and summarize article text.', tr:'Makale metinlerini okuyun ve özetleyin.', ar:'اقرأ نصوص المقالات ولخّصها.'},
  blueprint: {ug:'تۈر قۇرۇلمىسى ۋە يول خەرىتىسىنى پىلانلاڭ.', en:'Plan a project architecture and roadmap.', tr:'Proje mimarisi ve yol haritası planlayın.', ar:'خطط لبنية المشروع وخارطة طريقه.'},
  analytics: {ug:'ئىش ئۈنۈمىڭىز ۋە ئىلگىرىلەش ئەھۋالىڭىزنى كۆرۈڭ.', en:'Review your productivity and progress.', tr:'Verimliliğinizi ve ilerlemenizi inceleyin.', ar:'راجع إنتاجيتك وتقدّمك.'},
  okrGoals: {ug:'نىشان ۋە مۇھىم نەتىجىلەرنىڭ ئىلگىرىلىشىنى ئىز قوغلاڭ.', en:'Track objectives and key results.', tr:'Hedefleri ve anahtar sonuçları takip edin.', ar:'تابع الأهداف والنتائج الرئيسية.'},
  standup: {ug:'كۈندىلىك ئىشلىرىڭىزنىڭ خۇلاسىسىنى خاتىرىلەڭ.', en:'Record a daily summary of your work.', tr:'Günlük iş özetinizi kaydedin.', ar:'سجّل ملخصًا يوميًا لأعمالك.'},
  mindmap: {ug:'پىكىرلىرىڭىزنى شاخچە خەرىتىگە ئورۇنلاشتۇرۇڭ.', en:'Organize ideas into a branching mind map.', tr:'Fikirlerinizi dallanan zihin haritasında düzenleyin.', ar:'نظّم أفكارك في خريطة ذهنية متفرعة.'},
  flashcards: {ug:'ئۆگىنىش كارتىلىرىنى تەييارلاپ، بىلىمىڭىزنى سىناڭ.', en:'Create study cards and test your knowledge.', tr:'Öğrenme kartları oluşturun ve bilginizi test edin.', ar:'أنشئ بطاقات مراجعة واختبر معرفتك.'},
  financeAndHabits: {ug:'ئادەت، كىرىم، چىقىم ۋە خامچوتنى خاتىرىلەڭ.', en:'Track habits, income, expenses and budgets.', tr:'Alışkanlıkları, gelirleri, giderleri ve bütçeleri takip edin.', ar:'تابع العادات والدخل والمصروفات والميزانيات.'},
  focus: {ug:'ۋاقىتنى بۆلۈپ، دىققىتىڭىزنى يىغىڭ.', en:'Use a timer and focus on your work.', tr:'Zamanlayıcı kullanın ve işinize odaklanın.', ar:'استخدم مؤقتًا وركّز على عملك.'},
  mindfulness: {ug:'نەپەس مەشىقى قىلىڭ ۋە كۈندىلىك ھېسسىياتىڭىزنى خاتىرىلەڭ.', en:'Practice breathing and journal your mood.', tr:'Nefes egzersizi yapın ve ruh hâlinizi kaydedin.', ar:'مارس تمارين التنفس ودوّن مشاعرك.'},
  docExporter: {ug:'تاللانغان ھۆججەتلەرنى چۈشۈرۈڭ ياكى بېسىپ چىقىرىڭ.', en:'Export or print selected documents.', tr:'Seçili belgeleri dışa aktarın veya yazdırın.', ar:'صدّر المستندات المختارة أو اطبعها.'},
  cloudSync: {ug:'شەخسىي زاپاس نۇسخا تەييارلاڭ ياكى ئەسلىگە كەلتۈرۈڭ.', en:'Create or restore a personal backup.', tr:'Kişisel yedek oluşturun veya geri yükleyin.', ar:'أنشئ نسخة احتياطية شخصية أو استعدها.'},
  settings: {ug:'تەڭشەكلەرنى ۋە شەخسىي سانلىق مەلۇماتلىرىڭىزنى باشقۇرۇڭ.', en:'Manage preferences and personal data.', tr:'Tercihlerinizi ve kişisel verilerinizi yönetin.', ar:'أدر التفضيلات والبيانات الشخصية.'},
};

export const directoryCopy = {
  ug:{all:'ھەممىسى', browse:'قورال تۈرلىرى', open:'باشلاش', count:'قورال', clear:'ئىزدەشنى تازىلاش', reset:'ھەممىنى كۆرسىتىش'},
  en:{all:'All tools', browse:'Categories', open:'Open tool', count:'tools', clear:'Clear search', reset:'Show all tools'},
  tr:{all:'Tümü', browse:'Kategoriler', open:'Aracı aç', count:'araç', clear:'Aramayı temizle', reset:'Tüm araçları göster'},
  ar:{all:'جميع الأدوات', browse:'الفئات', open:'افتح الأداة', count:'أداة', clear:'مسح البحث', reset:'عرض جميع الأدوات'},
} as const;

export const normalizeToolSearch = (value: string) => value.normalize('NFKC').replace(/\u0640/g,'').trim().toLocaleLowerCase();
