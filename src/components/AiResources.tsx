import { useEffect, useState } from 'react';
import { Archive, BookOpen, ExternalLink, LibraryBig, Newspaper, PlayCircle, Search, X } from 'lucide-react';
import type { AppLanguage } from '../types';
import { resourceArchiveCategory, resourceArchiveHash, type ResourceCategory } from '../workspaceRoutes';
import { EDITORIAL_RESOURCE_MANIFEST, EMPTY_EDITORIAL_RESOURCES, readPublishedResources } from '../aiResourcesEditorial';
import { NewsStory, newsSourceName } from './NewsStory';
import { AI_NEWS_MANIFEST, readPublishedNews, type Article } from '../aiNews';

const copy = {
 ug: {
   lessonLink: 'مۇناسىۋەتلىك {n}-دەرسنى ئېچىش',
   editorialError: 'قوشۇمچە دەرس يېتەكچىلىرى ۋە تەرجىمىلەر ھازىر يۈكلەنمىدى. ئاساسىي تىزىملىكتىكى مەنبەلەرنى ئاچالايسىز.',
   archive: "تەستىقلانغان خەۋەرلەر", empty: "تەستىقلانغان خەۋەر تېخى يوق.", loadError: "خەۋەر تىزىملىكىنى ھازىر يۈكلىيەلمىدۇق. ئەسلى مەنبەلەرنى ئاچالايسىز.", loading: "يۈكلىنىۋاتىدۇ…", why: "نېمىشقا مۇھىم؟", sourceDate: "ئەسلى ئېلان ۋاقتى", publishedDate: "بۇ تور بەتتە ئېلان قىلىنغان ۋاقىت", bookNotice: "كىتابلارنىڭ ئۆزى ئەسلى تىلىدا؛ تۆۋەندىكىسى ئۇيغۇرچە ئوقۇش پىلانى، تولۇق تەرجىمە ئەمەس.",
   title: 'AI ئۆگىنىش مەنبەلىرى', intro: 'دەرسلىكنىڭ سىرتىدىكى تاللانغان مەنبەلەر. خالىغان بۆلەكنى ئايرىم ئىشلىتەلەيسىز.',
   news: 'كۈندىلىك AI خەۋەرلىرى', newsStatus: 'ئەسلى مەنبەلەر', note: 'خەۋەر لايىھەسى تەستىقلانغاندىن كېيىنلا بۇ يەردە ئېلان قىلىنىدۇ.',
   videos: 'AI سىن دەرسلىرى', books: 'AI كىتابخانىسى', source: 'ئەسلى مەنبە', play: 'قويغۇچنى ئېچىش', close: 'قويغۇچنى تاقاش',
   translated: 'ئۇيغۇرچە تەرجىمە بۆلەكلىرى', originalBooks: 'ئەسلى كىتابلار', translation: 'تەرجىمىنى ئوقۇش',
   guidance: 'ئۇيغۇرچە ئۆگىنىش يېتەكچىسى', reading: 'ئۇيغۇرچە ئوقۇش يېتەكچىسى',
   thirdParty: 'YouTube قويغۇچىنى ئاچسىڭىز ئۇنىڭ تور بېكىتىگە ئۇلىنىدۇ. باشقا سىنلارنىڭ ئەسلى مەنبەسى ئايرىم ئېچىلىدۇ. يېتەكچى ئۇيغۇرچە.'
 },
 en: {
   lessonLink: 'Open related lesson {n}',
   editorialError: 'Additional guides and translations could not load. The original sources below are still available.',
   archive: "Approved stories", empty: "No approved stories yet.", loadError: "The news archive could not load. The original sources are still available.", loading: "Loading…", why: "Why it matters", sourceDate: "Source date", publishedDate: "Published here", bookNotice: "The books are in their original languages. The Uyghur notes are reading guides, not full translations.",
   title: 'AI learning resources', intro: 'Curated resources outside the course, available independently.',
   news: 'Daily AI news', newsStatus: 'Original news sources', note: 'Uyghur stories appear here only after editorial approval.',
   videos: 'AI video lessons', books: 'AI library', source: 'Original source', play: 'Open player', close: 'Close player',
   translated: 'Uyghur translations', originalBooks: 'Original books', translation: 'Read translation',
   guidance: 'Study guide in Uyghur', reading: 'Reading guide in Uyghur',
   thirdParty: 'The player connects to YouTube only when opened. Other videos link to their original source. Guides are in Uyghur.'
 },
 tr: {
   lessonLink: 'İlgili {n}. dersi aç',
   editorialError: 'Ek rehberler ve çeviriler yüklenemedi. Aşağıdaki özgün kaynaklara erişebilirsiniz.',
   archive: "Onaylanan haberler", empty: "Henüz onaylanan haber yok.", loadError: "Haber arşivi yüklenemedi. Asıl kaynakları açabilirsiniz.", loading: "Yükleniyor…", why: "Neden önemli?", sourceDate: "Kaynak tarihi", publishedDate: "Burada yayımlandı", bookNotice: "Kitaplar özgün dilindedir. Uygurca notlar okuma rehberidir, tam çeviri değildir.",
   title: 'Yapay zekâ öğrenme kaynakları', intro: 'Ders programından bağımsız, seçilmiş kaynaklar.',
   news: 'Günlük yapay zekâ haberleri', newsStatus: 'Özgün haber kaynakları', note: 'Uygurca haberler burada yalnızca editör onayından sonra yayımlanır.',
   videos: 'Yapay zekâ video dersleri', books: 'Yapay zekâ kütüphanesi', source: 'Asıl kaynak', play: 'Oynatıcıyı aç', close: 'Oynatıcıyı kapat',
   translated: 'Uygurca çeviriler', originalBooks: 'Özgün kitaplar', translation: 'Çeviriyi oku',
   guidance: 'Uygurca ders rehberi', reading: 'Uygurca okuma rehberi',
   thirdParty: 'Oynatıcı yalnızca açıldığında YouTube’a bağlanır. Diğer videolar özgün kaynağa yönlendirir. Rehberler Uygurcadır.'
 },
 ar: {
   lessonLink: 'افتح الدرس المرتبط رقم {n}',
   editorialError: 'تعذّر تحميل الأدلة والترجمات الإضافية. لا تزال المصادر الأصلية أدناه متاحة.',
   archive: "الأخبار المعتمدة", empty: "لا توجد أخبار معتمدة بعد.", loadError: "تعذّر تحميل الأرشيف. يمكنك فتح المصادر الأصلية.", loading: "جارٍ التحميل…", why: "لماذا يهمّ؟", sourceDate: "تاريخ المصدر", publishedDate: "تاريخ النشر هنا", bookNotice: "الكتب بلغتها الأصلية. الملاحظات الأويغورية دليل قراءة وليست ترجمة كاملة.",
   title: 'مصادر تعلّم الذكاء الاصطناعي', intro: 'مصادر مختارة يمكنك استخدامها بصورة مستقلة عن الدروس.',
   news: 'أخبار الذكاء الاصطناعي اليومية', newsStatus: 'مصادر الأخبار الأصلية', note: 'لا تُنشر الأخبار بالأويغورية إلا بعد موافقة التحرير.',
   videos: 'دروس فيديو الذكاء الاصطناعي', books: 'مكتبة الذكاء الاصطناعي', source: 'المصدر الأصلي', play: 'افتح المشغّل', close: 'أغلق المشغّل',
   translated: 'ترجمات أويغورية', originalBooks: 'الكتب الأصلية', translation: 'اقرأ الترجمة',
   guidance: 'دليل التعلّم بالأويغورية', reading: 'دليل القراءة بالأويغورية',
   thirdParty: 'يتصل المشغّل بيوتيوب عند فتحه فقط. أما الفيديوهات الأخرى فتفتح المصدر الأصلي. الأدلة بالأويغورية.'
 },
} satisfies Record<AppLanguage, Record<string, string>>;

const collectionCopy = {
 ug: { jump:'مەنبە بۆلەكلىرى', latest:'ئەڭ يېڭى', lesson:'{n}-دەرس', newsCount:'خەۋەر', videoCount:'سىن', bookCount:'كىتاب ۋە تەرجىمە' },
 en: { jump:'Resource sections', latest:'Latest', lesson:'Lesson {n}', newsCount:'stories', videoCount:'videos', bookCount:'books and excerpts' },
 tr: { jump:'Kaynak bölümleri', latest:'En yeni', lesson:'Ders {n}', newsCount:'haber', videoCount:'video', bookCount:'kitap ve çeviri' },
 ar: { jump:'أقسام المصادر', latest:'الأحدث', lesson:'الدرس {n}', newsCount:'أخبار', videoCount:'فيديو', bookCount:'كتب ومقتطفات' },
} satisfies Record<AppLanguage, Record<string,string>>;
const categoryLabels = {
 ug: {news:'خەۋەرلەر',videos:'سىن دەرسلىرى',books:'كىتابخانا'},
 en: {news:'News',videos:'Video lessons',books:'Library'},
 tr: {news:'Haberler',videos:'Video dersleri',books:'Kütüphane'},
 ar: {news:'الأخبار',videos:'دروس الفيديو',books:'المكتبة'},
} satisfies Record<AppLanguage, Record<'news'|'videos'|'books',string>>;
const archiveCopy = {
 ug: { title:'AI مەنبە ئارخىپى', intro:'تەستىقلانغان خەۋەر، سىن دەرسى، كىتاب ۋە تەرجىمىلەرنى بىر يەردىن ئىزدەڭ.', homeIntro:'ھەر بۆلەكتىكى يېڭى ۋە مۇھىم ئالتە مەنبە. قالغان مەزمۇنلار ئارخىپتا.', open:'تولۇق ئارخىپنى ئېچىش', back:'باش بەتكە قايتىش', search:'بارلىق مەنبەلەرنى ئىزدەش', placeholder:'ماۋزۇ، ئاپتور، دەرس ياكى تېما…', clear:'ئىزدەشنى تازىلاش', count:'{n} / {total} مەزمۇن كۆرسىتىلدى', none:'بۇ بۆلەكتە ماس مەزمۇن تېپىلمىدى.', more:'يەنە كۆرسىتىش', access:'ئىشلىتىش ۋە نەشر ھوقۇقى', date:'مەنبە ۋاقتى' },
 en: { title:'AI resource archive', intro:'Search approved news, video lessons, books and excerpts in one place.', homeIntro:'Up to six recent or important resources per category. Explore the archive for more.', open:'Open full archive', back:'Back to home', search:'Search all resources', placeholder:'Title, author, lesson or topic…', clear:'Clear search', count:'Showing {n} of {total}', none:'No matching resources in this category.', more:'Show more', access:'Access and rights', date:'Source date' },
 tr: { title:'Yapay zekâ kaynak arşivi', intro:'Onaylanan haberleri, video derslerini, kitapları ve çevirileri tek yerde arayın.', homeIntro:'Her kategoride en yeni veya önemli altıya kadar kaynak. Diğerleri arşivde.', open:'Tüm arşivi aç', back:'Ana sayfaya dön', search:'Tüm kaynaklarda ara', placeholder:'Başlık, yazar, ders veya konu…', clear:'Aramayı temizle', count:'{n} / {total} içerik gösteriliyor', none:'Bu kategoride eşleşen kaynak yok.', more:'Daha fazla göster', access:'Erişim ve haklar', date:'Kaynak tarihi' },
 ar: { title:'أرشيف مصادر الذكاء الاصطناعي', intro:'ابحث عن الأخبار المعتمدة ودروس الفيديو والكتب والمقتطفات في مكان واحد.', homeIntro:'ستة مصادر حديثة أو مهمة كحد أقصى في كل فئة؛ تصفّح الأرشيف للمزيد.', open:'افتح الأرشيف الكامل', back:'العودة إلى الرئيسية', search:'ابحث في جميع المصادر', placeholder:'العنوان أو المؤلف أو الدرس أو الموضوع…', clear:'امسح البحث', count:'عرض {n} من {total}', none:'لا توجد مصادر مطابقة في هذه الفئة.', more:'عرض المزيد', access:'الوصول والحقوق', date:'تاريخ المصدر' },
} satisfies Record<AppLanguage, Record<string,string>>;

const jumpSections = [
  { id:'ai-news', heading:'news', Icon:Newspaper },
  { id:'ai-videos', heading:'videos', Icon:PlayCircle },
  { id:'ai-library', heading:'books', Icon:LibraryBig },
] as const;

const sources = [
 { name:'Google AI', href:'https://blog.google/innovation-and-ai/' },
 { name:'OpenAI News', href:'https://openai.com/news/' },
 { name:'Hugging Face Blog', href:'https://huggingface.co/blog' },
 { name:'Google Research', href:'https://research.google/blog/' },
 { name:'Anthropic', href:'https://www.anthropic.com/news' },
 { name:'Microsoft Research', href:'https://www.microsoft.com/en-us/research/blog/' },
 { name:'Meta AI', href:'https://ai.meta.com/blog/' },
 { name:'NVIDIA Developer', href:'https://developer.nvidia.com/blog/' },
 { name:'Stanford Report', href:'https://news.stanford.edu/' },
 { name:'MIT News', href:'https://news.mit.edu/' },
];

const videos = [
 { id:'LPZh9BOjkQs', title:'Large Language Models explained briefly', author:'3Blue1Brown', guide:["كۆرگەندە بىر جۈملىنىڭ كېيىنكى پارچىسىنى پەرەز قىلىدىغان مىسالغا دىققەت قىلىڭ.", "«ئەتە سائەت سەككىزدە» دېگەن يېرىم جۈملە ئۈچۈن ئىككى داۋام يېزىڭ. «دەرس» دېگەن مەزمۇننى قوشۇپ قايتا بېقىڭ.", "جاۋاب: قۇرۇلغان جۈملە راۋان بولسىمۇ، ھەقىقىي دەرس ۋاقتىنى ئىسپاتلىمايدۇ. مەنبەنى ئايرىم تەكشۈرۈڭ."], lesson:2 },
 { id:'JP7ITIXGpHk', title:'CS50P: Functions and Variables', author:'Harvard CS50', guide:["ئالدى بىلەن ئۆزگەرگۈچى، print ۋە فۇنكسىيەنىڭ رولىنى ئايرىڭ.", "Python دا title ناملىق ئۆزگەرگۈچى قۇرۇپ، ئۇنىڭغا خەۋەر ماۋزۇسىنى قويۇڭ. ماۋزۇنى چىقىرىپ، ئاندىن ئۆزگەرتىپ قايتا ئىجرا قىلىڭ.", "جاۋاب: title = \"AI خەۋىرى\" دىن كېيىن print(title) يېڭى قىممەتنى كۆرسىتىدۇ. print نەتىجىنى كۆرسىتىدۇ، ئۆزگەرگۈچى قىممەتنى ساقلايدۇ."], lesson:9 },
 { id:'aircAruvnKk', title:'But what is a neural network?', author:'3Blue1Brown', guide:["رىقەم تونۇش مىسالىدىكى كىرىش، يوشۇرۇن ۋە چىقىش قەۋىتىنى كۆزىتىڭ.", "رەسىم بىر قەۋەتتىن يەنە بىرىگە ئۆتكەندە نېمە كىرىدۇ، نېمە چىقىدۇ؟ ئۈچ قەۋەت سىزىپ بەلگە قويۇڭ.", "سىناق: مودېلغا مەشىقتە كۆرمىگەن رەسىمنى بېرىش نېمىشقا مۇھىم؟ ئەندىزىنى يېڭى مىسالدا ئىشلىتەلىگەنلىكىنى شۇنداق بىلىمىز."], lesson:6 },
];

const books = [
 { title:'An Introduction to Statistical Learning', author:'James, Witten, Hastie, Tibshirani & Taylor (Python edition)', href:'https://www.statlearning.com/', lesson:17, guide:["Python نى سەل بىلىدىغان، مودېل سىنىقىنى باشلايدىغان ئۆگەنگۈچىگە ماس.", "2-بابتىن باشلاڭ: Statistical Learning. كېيىن Resampling Methods قا ئۆتۈڭ.", "ئوخشاش سانلىق مەلۇماتنى ئۆگىتىش ۋە سىناققا ئىشلەتسەك، نەتىجە نېمىشقا ئىشەنچسىز؟ ئايرىم سىناق توپى بار ۋە يوق ئىككى جەرياننى سىزىڭ."] },
 { title:'Dive into Deep Learning', author:'Aston Zhang et al.', href:'https://d2l.ai/', lesson:18, guide:["Python، تىزىملىك ۋە فۇنكسىيەگە راھەت بولغاندا باشلاڭ.", "Preliminaries، ئاندىن Linear Neural Networks for Regression نى ئوقۇڭ.", "بىر مەشىقتە ئۆگىنىش سۈرئىتىنىلا ئۆزگەرتىڭ. باشقا تەڭشەكلەرنى ئوخشاش قويۇپ، ھەر ئىككى نەتىجىنى خاتىرىلەڭ."] },
 { title:'Deep Learning', author:'Ian Goodfellow, Yoshua Bengio & Aaron Courville', href:'https://www.deeplearningbook.org/', lesson:18, guide:["نېرۋا تورى ۋە مودېل ئۆلچەش ئاساسى بار ئوقۇرمەنگە ماس.", "Machine Learning Basics نى ئوقۇپ، ئاندىن Regularization for Deep Learning نى كۆرۈڭ.", "ئۆگىتىشتىكى خاتالىق تۆۋەنلەپ، سىناقتىكى خاتالىق ئۆرلىسە نېمە كېلىپ چىقىشى مۇمكىن؟ پەرەز، دەلىل ۋە قايتا سىناقنى ئايرىم يېزىڭ."] },
];

// Link reviewed articles to course concepts, without changing the public archive.
const newsLessons = new Map<string, number>([
  ['news-20261218-huggingface', 26],
  ['news-20261217-google', 23],
]);
function LessonLink({ lesson, lang }: { lesson: number; lang: AppLanguage }) {
 return <a className="ai-source-link ai-lesson-link" href={'/ustaz/learn#lesson-'+lesson} lang={lang} dir={lang==='ar'||lang==='ug'?'rtl':'ltr'}
   aria-label={copy[lang].lessonLink.replace('{n}',String(lesson))}>
   <BookOpen size={14} aria-hidden="true"/>{collectionCopy[lang].lesson.replace('{n}',String(lesson))}
 </a>;
}
function SourceLink({ href, label, name }: {href:string;label:string;name:string}) {
 return <a className="ai-source-link" href={href} target="_blank" rel="noopener noreferrer" aria-label={label+': '+name}>
   <ExternalLink size={14} aria-hidden="true"/>{label}
 </a>;
}

export const homeLimit = 6;
export const archivePageSize = 6;
const sectionId = {news:'ai-news', videos:'ai-videos', books:'ai-library'} as const;
type Section = (typeof jumpSections)[number]['id'];
const sectionCategory: Record<Section, ResourceCategory> = {'ai-news':'news','ai-videos':'videos','ai-library':'books'};
// Optional edition data is backward-compatible with existing v1 manifests.
type EditorialBook = { id:string; title:string; author:string; source:string; guide:string[]; lesson:number; sourceDate:string; access:string };
type DisplayVideo = (typeof videos)[number] & {source?:string; sourceDate?:string};
type DisplayBook =
  | { kind:'translation'; key:string; record:(typeof EMPTY_EDITORIAL_RESOURCES.translations)[number] }
  | { kind:'editorial'; key:string; record:EditorialBook }
  | { kind:'original'; key:string; record:(typeof books)[number] };

const searchText = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[\u0640\u064B-\u065F\u0670]/g, '');
export function matchesResourceQuery(query: string, fields: (string | number | undefined)[]) {
 const terms=searchText(query).trim().split(/\s+/).filter(Boolean);
 const haystack=searchText(fields.filter(x=>x!==undefined).join(' '));
 return terms.every(term=>haystack.includes(term));
}
const lessonFields=(lesson?:number)=>(lesson===undefined?[]:[lesson,'lesson '+lesson,'درس '+lesson,lesson+'-دەرس','ders '+lesson]);
const bookMatches=(item:DisplayBook,query:string)=>{
 const b=item.record;
 const common=[b.title,b.author,...lessonFields(b.lesson)];
 if(item.kind==='translation')return matchesResourceQuery(query,[...common,item.record.work,item.record.source,item.record.scope,item.record.license,...item.record.paragraphs]);
 if(item.kind==='editorial')return matchesResourceQuery(query,[...common,item.record.source,item.record.sourceDate,item.record.access,...item.record.guide]);
 return matchesResourceQuery(query,[...common,item.record.href,...item.record.guide]);
};
function isEmbeddableVideo(v:DisplayVideo) {
 if(!/^[A-Za-z0-9_-]{11}$/.test(v.id)) return false;
 if(!v.source) return true; // legacy validated YouTube ID
 try { const uri=new URL(v.source);return uri.protocol==='https:' &&
  ((uri.hostname==='www.youtube.com'||uri.hostname==='youtube.com')&&uri.pathname==='/watch'&&uri.searchParams.get('v')===v.id ||
   uri.hostname==='youtu.be'&&uri.pathname==='/'+v.id); } catch { return false; }
}

export function AiResources({lang,archive=false}: {lang:AppLanguage;archive?:boolean}) {
 const c=copy[lang], collection=collectionCopy[lang], a=archiveCopy[lang];
 const [editorial,setEditorial]=useState(EMPTY_EDITORIAL_RESOURCES);
 const [editorialError,setEditorialError]=useState(false);
 useEffect(()=>{
   const req=new AbortController();
   const timer=window.setTimeout(()=>req.abort(),8000);
   let active=true;
   fetch(EDITORIAL_RESOURCE_MANIFEST,{cache:'no-store',credentials:'omit',signal:req.signal})
     .then(r=>{if(!r.ok||!(r.headers.get('content-type')||'').includes('json'))throw Error('Resources unavailable');return r.json()})
     .then(value=>{const approved=readPublishedResources(value);if(active&&!req.signal.aborted)setEditorial(approved)})
     .catch(()=>{if(active)setEditorialError(true)})
     .finally(()=>window.clearTimeout(timer));
   return()=>{active=false;window.clearTimeout(timer);req.abort()};
 },[]);
 const catalog: DisplayVideo[]=[...editorial.videos.filter(v=>!videos.some(base=>base.id===v.id)),...videos];
 const editorialBooks=(editorial as typeof editorial & {books?: EditorialBook[]}).books??[];
 const library:DisplayBook[]=[
   ...editorialBooks.map(record=>({kind:'editorial' as const,key:record.id,record})),
   ...editorial.translations.map(record=>({kind:'translation' as const,key:record.id,record})),
   ...books.map(record=>({kind:'original' as const,key:record.href,record})),
 ];
 const [player,setPlayer]=useState<string|null>(null);
 const [activeSection,setActiveSection]=useState<Section>(()=>archive&&typeof window!=='undefined'?sectionId[resourceArchiveCategory(window.location.hash)??'news']:'ai-news');
 const [opened,setOpened]=useState<Record<string,boolean>>({});
 const [query,setQuery]=useState('');
 const [limit,setLimit]=useState(archive?archivePageSize:homeLimit);
 const setDisclosure=(key:string,open:boolean)=>setOpened(previous=>previous[key]===open?previous:{...previous,[key]:open});
 const anyOpen=(keys:string[])=>keys.some(key=>opened[key]);
 const resetDetails=()=>{setPlayer(null);setOpened({});};
 const changeQuery=(next:string)=>{setQuery(next);setLimit(archivePageSize);resetDetails();};
 const selectSection=(id:Section)=>{
   if(id===activeSection)return;
   setActiveSection(id);setLimit(archive?archivePageSize:homeLimit);resetDetails();
   if(archive)window.history.replaceState(null,'',resourceArchiveHash(sectionCategory[id]));
 };
 useEffect(()=>{
   if(!archive)return;
   window.scrollTo({top:0,behavior:'instant'});
   const onRoute=()=>{
     const category=resourceArchiveCategory(window.location.hash);
     if(category){setActiveSection(sectionId[category]);setLimit(archivePageSize);setPlayer(null);setOpened({});}
   };
   window.addEventListener('hashchange',onRoute);window.addEventListener('popstate',onRoute);
   return()=>{window.removeEventListener('hashchange',onRoute);window.removeEventListener('popstate',onRoute)};
 },[archive]);

 const [news,setNews]=useState<{ state:'loading'|'ready'|'error'; articles:Article[] }>({state:'loading',articles:[]});
 useEffect(()=>{
   const req=new AbortController();
   const timer=window.setTimeout(()=>req.abort(),8000);
   let active=true;
   fetch(AI_NEWS_MANIFEST,{cache:'no-store',credentials:'omit',signal:req.signal})
     .then(response=>{if(!response.ok||!(response.headers.get('content-type')||'').includes('json'))throw Error('News unavailable');return response.json()})
     .then(value=>{const articles=readPublishedNews(value);if(active)setNews({state:'ready',articles})})
     .catch(()=>{if(active)setNews({state:'error',articles:[]})})
     .finally(()=>window.clearTimeout(timer));
   return()=>{active=false;window.clearTimeout(timer);req.abort()};
 },[]);
 const articleLesson=(article:Article)=>(article as Article & {lesson?:number}).lesson??newsLessons.get(article.id);
 const filteredNews=news.articles.filter(article=>matchesResourceQuery(query,[article.title,article.summary,article.why,newsSourceName[article.source],article.sourceDate,article.publishedAt,article.href,...lessonFields(articleLesson(article))]));
 const filteredVideos=catalog.filter(v=>matchesResourceQuery(query,[v.title,v.author,v.source,v.sourceDate,...v.guide,...lessonFields(v.lesson)]));
 const filteredBooks=library.filter(item=>bookMatches(item,query));
 const shownNews=filteredNews.slice(0,limit),shownVideos=filteredVideos.slice(0,limit),shownBooks=filteredBooks.slice(0,limit);
 const latestNewsId=news.articles[0]?.id;
 const countText=(n:number,total:number)=>a.count.replace('{n}',String(n)).replace('{total}',String(total));
 const archiveFooter=(n:number,total:number,category:ResourceCategory)=><div className="ai-resource-footer">
   <span role="status">{countText(n,total)}</span>
   {archive ? n<total&&<button className="ai-archive-action" type="button" onClick={()=>setLimit(x=>x+archivePageSize)}>{a.more}</button>
      :<a className="ai-archive-action" href={resourceArchiveHash(category)}><Archive size={16} aria-hidden="true"/>{a.open}</a>}
 </div>;
 const Heading=archive?'h1':'h2';
 return <section className="ai-resource-hub" data-resource-mode={archive?'archive':'home'} aria-labelledby="ai-resource-title">
   {archive&&<a className="studio-text-button ai-archive-back" href="#/home">{a.back}</a>}
   <div className="studio-section-head ai-resource-heading">
     <span className="ai-resource-lead-icon"><LibraryBig size={26} aria-hidden="true"/></span>
     <div><Heading id="ai-resource-title">{archive?a.title:c.title}</Heading><p>{archive?a.intro:a.homeIntro}</p></div>
   </div>
   {archive?<div className="ai-archive-search">
      <label className="split-search"><Search size={19} aria-hidden="true"/><input type="search" placeholder={a.placeholder} aria-label={a.search} value={query}
        onChange={e=>changeQuery(e.target.value)}/></label>
      {query&&<button type="button" className="ai-archive-action" onClick={()=>changeQuery('')} aria-label={a.clear}><X size={16} aria-hidden="true"/>{a.clear}</button>}
    </div>:<a className="ai-archive-action ai-archive-entry" href={resourceArchiveHash()}><Archive size={16} aria-hidden="true"/>{a.open}</a>}
   <nav className="ai-resource-jump ai-resource-categories" aria-label={collection.jump}>
     {jumpSections.map(({id,heading,Icon})=>{
       const count=id==='ai-news'?(news.state==='ready'?filteredNews.length:'…'):id==='ai-videos'?filteredVideos.length:filteredBooks.length;
       return <button key={id} type="button" aria-controls={id} aria-pressed={activeSection===id} onClick={()=>selectSection(id)}>
         <span className="ai-category-icon"><Icon size={19} aria-hidden="true"/></span>
         <span className="ai-category-label">{categoryLabels[lang][heading]}</span>
         <bdi className="ai-category-count">{count}</bdi>
       </button>;
     })}
   </nav>
   {editorialError&&<p className="ai-resource-note" role="status">{c.editorialError}</p>}
   <div className="ai-resource-grid">
     <section id="ai-news" className="studio-panel ai-resource-panel" aria-labelledby="ai-news-title" hidden={activeSection!=='ai-news'}>
       <header><span className="studio-icon"><Newspaper size={20} aria-hidden="true"/></span><h3 id="ai-news-title" tabIndex={-1}>{c.news}</h3>
         {news.state==='ready'&&<span className="ai-resource-count"><bdi>{filteredNews.length}</bdi> {collection.newsCount}</span>}
       </header>
       <p className="ai-resource-note">{c.note}</p>
       <h4 className="ai-resource-subhead">{c.archive}</h4>
       {shownNews.length>0?<ul data-expanded={anyOpen(shownNews.map(article=>'news:'+article.id))}>{shownNews.map(article=>{const lesson=articleLesson(article);const isLatest=article.id===latestNewsId;return <li key={article.id} className={isLatest?'ai-news-item ai-news-latest':'ai-news-item'}>
         <div className="ai-news-meta">
           {isLatest&&<span className="ai-resource-tag">{collection.latest}</span>}
           <bdi lang="en">{newsSourceName[article.source]}</bdi>
           <time dateTime={article.publishedAt} dir="ltr">{article.publishedAt.slice(0,10)}</time>
         </div>
         <NewsStory article={article} labels={c} publishedAt={article.publishedAt} open={Boolean(opened['news:'+article.id])} onDisclosure={open=>setDisclosure('news:'+article.id,open)}>
           {lesson!==undefined&&<LessonLink lesson={lesson} lang={lang}/>}
         </NewsStory>
       </li>})}</ul>:<p className="ai-resource-note" role="status">{news.state==='loading'?c.loading:news.state==='error'?c.loadError:query.trim()?a.none:c.empty}</p>}
       {news.state==='ready'&&archiveFooter(shownNews.length,filteredNews.length,'news')}
       <details className="ai-resource-feeds">
         <summary>{c.newsStatus}</summary>
         <ul>{sources.map(s=><li key={s.href}><a className="ai-feed-link" href={s.href} target="_blank" rel="noopener noreferrer"><span dir="ltr" lang="en">{s.name}</span><ExternalLink size={14} aria-hidden="true"/></a></li>)}</ul>
       </details>
     </section>
     <section id="ai-videos" className="studio-panel ai-resource-panel" aria-labelledby="ai-videos-title" hidden={activeSection!=='ai-videos'}>
       <header><span className="studio-icon"><PlayCircle size={20} aria-hidden="true"/></span><h3 id="ai-videos-title" tabIndex={-1}>{c.videos}</h3>
         <span className="ai-resource-count"><bdi>{filteredVideos.length}</bdi> {collection.videoCount}</span>
       </header>
       <p className="ai-resource-note">{c.thirdParty}</p>
       {shownVideos.length>0?<ul data-expanded={anyOpen(shownVideos.map(v=>'video:'+v.id))||player!==null}>{shownVideos.map(v=><li key={v.id}>
         <div className="ai-resource-name" lang="en" dir="auto"><strong>{v.title}</strong><span>{v.author}</span>
           {v.sourceDate&&<time className="ai-resource-note" dateTime={v.sourceDate} dir="ltr">{v.sourceDate}</time>}</div>
         <details open={Boolean(opened['video:'+v.id])} onToggle={event=>setDisclosure('video:'+v.id,event.currentTarget.open)}><summary>{c.guidance}</summary><ol className="ai-study-steps" lang="ug" dir="rtl">{v.guide.map((step,i)=><li key={i}>{step}</li>)}</ol></details>
         <div className="ai-resource-actions">
           {isEmbeddableVideo(v)&&<button type="button" aria-expanded={player===v.id} aria-controls={'ai-player-'+v.id} onClick={()=>setPlayer(player===v.id?null:v.id)}><PlayCircle size={16} aria-hidden="true"/>{player===v.id?c.close:c.play}</button>}
           <SourceLink href={v.source??'https://www.youtube.com/watch?v='+v.id} label={c.source} name={v.title}/>
           <LessonLink lesson={v.lesson} lang={lang}/>
         </div>
         {isEmbeddableVideo(v)&&<div id={'ai-player-'+v.id} hidden={player!==v.id}>
           {player===v.id&&<iframe title={v.title} loading="lazy" src={'https://www.youtube-nocookie.com/embed/'+v.id}
             referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>}
         </div>}
       </li>)}</ul>:<p className="ai-resource-note" role="status">{a.none}</p>}
       {archiveFooter(shownVideos.length,filteredVideos.length,'videos')}
     </section>
     <section id="ai-library" className="studio-panel ai-resource-panel" aria-labelledby="ai-library-title" hidden={activeSection!=='ai-library'}>
       <header><span className="studio-icon"><BookOpen size={20} aria-hidden="true"/></span><h3 id="ai-library-title" tabIndex={-1}>{c.books}</h3>
         <span className="ai-resource-count"><bdi>{filteredBooks.length}</bdi> {collection.bookCount}</span>
       </header>
       <p className="ai-resource-note">{c.bookNotice}</p>
       {shownBooks.length>0?<ul data-expanded={anyOpen(shownBooks.map(item=>'book:'+item.key))}>
       {shownBooks.map(item=>{
         if(item.kind==='translation'){const tr=item.record;return <li key={item.key} lang="ug" dir="rtl">
           <span className="ai-book-kind" lang={lang} dir={lang==='ug'||lang==='ar'?'rtl':'ltr'}>{c.translated}</span>
           <div className="ai-resource-name"><strong>{tr.title}</strong><span lang="en" dir="ltr">{tr.work} · {tr.author}</span></div>
           <details open={Boolean(opened['book:'+item.key])} onToggle={event=>setDisclosure('book:'+item.key,event.currentTarget.open)}><summary>{c.translation}</summary><p className="ai-resource-note">{tr.scope}</p>{tr.paragraphs.map((paragraph,i)=><p key={i}>{paragraph}</p>)}</details>
           <div className="ai-resource-actions"><SourceLink href={tr.source} label={c.source} name={tr.work}/>
             <LessonLink lesson={tr.lesson} lang={lang}/>
             <a className="ai-source-link" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" dir="ltr">{tr.license}</a></div>
         </li>}
         const book=item.record;return <li key={item.key}>
           <span className="ai-book-kind">{c.originalBooks}</span>
           <div className="ai-resource-name" dir="auto"><strong>{book.title}</strong><span>{book.author}</span>{item.kind==='editorial'&&<time className="ai-resource-note" dateTime={item.record.sourceDate} dir="ltr">{item.record.sourceDate}</time>}</div>
           <details open={Boolean(opened['book:'+item.key])} onToggle={event=>setDisclosure('book:'+item.key,event.currentTarget.open)}><summary>{c.reading}</summary>
             {item.kind==='editorial'&&<p className="ai-resource-note">{a.access}: <bdi dir="auto">{item.record.access}</bdi></p>}
             <ol className="ai-study-steps" lang="ug" dir="rtl">{book.guide.map((step,i)=><li key={i}>{step}</li>)}</ol></details>
           <div className="ai-resource-actions"><SourceLink href={item.kind==='editorial'?item.record.source:item.record.href} label={c.source} name={book.title}/>
             <LessonLink lesson={book.lesson} lang={lang}/>
           </div>
         </li>
       })}</ul>:<p className="ai-resource-note" role="status">{a.none}</p>}
       {archiveFooter(shownBooks.length,filteredBooks.length,'books')}
     </section>
   </div>
 </section>;
}
