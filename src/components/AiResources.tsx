import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, LibraryBig, Newspaper, PlayCircle } from 'lucide-react';
import type { AppLanguage } from '../types';
import { EDITORIAL_RESOURCE_MANIFEST, EMPTY_EDITORIAL_RESOURCES, readPublishedResources } from '../aiResourcesEditorial';
import { AI_NEWS_MANIFEST, readPublishedNews, type Article, type NewsSource } from '../aiNews';

const copy = {
 ug: {
   lessonLink: 'مۇناسىۋەتلىك {n}-دەرسنى ئېچىش',
   editorialError: 'قوشۇمچە دەرس يېتەكچىلىرى ۋە تەرجىمىلەر ھازىر يۈكلەنمىدى. ئاساسىي تىزىملىكتىكى مەنبەلەرنى ئاچالايسىز.',
   archive: "تەستىقلانغان خەۋەرلەر", empty: "تەستىقلانغان خەۋەر تېخى يوق.", loadError: "خەۋەر تىزىملىكىنى ھازىر يۈكلىيەلمىدۇق. ئەسلى مەنبەلەرنى ئاچالايسىز.", loading: "يۈكلىنىۋاتىدۇ…", why: "نېمىشقا مۇھىم؟", sourceDate: "ئەسلى ئېلان ۋاقتى", publishedDate: "بۇ تور بەتتە ئېلان قىلىنغان ۋاقىت", bookNotice: "كىتابلارنىڭ ئۆزى ئەسلى تىلىدا؛ تۆۋەندىكىسى ئۇيغۇرچە ئوقۇش پىلانى، تولۇق تەرجىمە ئەمەس.",
   title: 'AI ئۆگىنىش مەنبەلىرى', intro: 'دەرسلىكنىڭ سىرتىدىكى تاللانغان مەنبەلەر. خالىغان بۆلەكنى ئايرىم ئىشلىتەلەيسىز.',
   news: 'كۈندىلىك AI خەۋەرلىرى', newsStatus: 'ئەسلى مەنبەلەر', note: 'خەۋەر لايىھەسى تەستىقلانغاندىن كېيىنلا بۇ يەردە ئېلان قىلىنىدۇ.',
   videos: 'YouTube سىن دەرسلىرى', books: 'AI كىتابخانىسى', source: 'ئەسلى مەنبە', play: 'قويغۇچنى ئېچىش', close: 'قويغۇچنى تاقاش',
   translated: 'ئۇيغۇرچە تەرجىمە بۆلەكلىرى', originalBooks: 'ئەسلى كىتابلار', translation: 'تەرجىمىنى ئوقۇش',
   guidance: 'ئۇيغۇرچە ئۆگىنىش يېتەكچىسى', reading: 'ئۇيغۇرچە ئوقۇش يېتەكچىسى',
   thirdParty: 'قويغۇچنى ئاچسىڭىز YouTube غا ئۇلىنىدۇ. سىنلار ئەسلى تىلىدا؛ يېتەكچى ئۇيغۇرچە.'
 },
 en: {
   lessonLink: 'Open related lesson {n}',
   editorialError: 'Additional guides and translations could not load. The original sources below are still available.',
   archive: "Approved stories", empty: "No approved stories yet.", loadError: "The news archive could not load. The original sources are still available.", loading: "Loading…", why: "Why it matters", sourceDate: "Source date", publishedDate: "Published here", bookNotice: "The books are in their original languages. The Uyghur notes are reading guides, not full translations.",
   title: 'AI learning resources', intro: 'Curated resources outside the course, available independently.',
   news: 'Daily AI news', newsStatus: 'Original news sources', note: 'Uyghur stories appear here only after editorial approval.',
   videos: 'YouTube lessons', books: 'AI library', source: 'Original source', play: 'Open player', close: 'Close player',
   translated: 'Uyghur translations', originalBooks: 'Original books', translation: 'Read translation',
   guidance: 'Study guide in Uyghur', reading: 'Reading guide in Uyghur',
   thirdParty: 'The player connects to YouTube when opened. Videos use their original language; notes are in Uyghur.'
 },
 tr: {
   lessonLink: 'İlgili {n}. dersi aç',
   editorialError: 'Ek rehberler ve çeviriler yüklenemedi. Aşağıdaki özgün kaynaklara erişebilirsiniz.',
   archive: "Onaylanan haberler", empty: "Henüz onaylanan haber yok.", loadError: "Haber arşivi yüklenemedi. Asıl kaynakları açabilirsiniz.", loading: "Yükleniyor…", why: "Neden önemli?", sourceDate: "Kaynak tarihi", publishedDate: "Burada yayımlandı", bookNotice: "Kitaplar özgün dilindedir. Uygurca notlar okuma rehberidir, tam çeviri değildir.",
   title: 'Yapay zekâ öğrenme kaynakları', intro: 'Ders programından bağımsız, seçilmiş kaynaklar.',
   news: 'Günlük yapay zekâ haberleri', newsStatus: 'Özgün haber kaynakları', note: 'Uygurca haberler burada yalnızca editör onayından sonra yayımlanır.',
   videos: 'YouTube dersleri', books: 'Yapay zekâ kütüphanesi', source: 'Asıl kaynak', play: 'Oynatıcıyı aç', close: 'Oynatıcıyı kapat',
   translated: 'Uygurca çeviriler', originalBooks: 'Özgün kitaplar', translation: 'Çeviriyi oku',
   guidance: 'Uygurca ders rehberi', reading: 'Uygurca okuma rehberi',
   thirdParty: 'Oynatıcı açıldığında YouTube’a bağlanır. Videolar özgün dilindedir; notlar Uygurcadır.'
 },
 ar: {
   lessonLink: 'افتح الدرس المرتبط رقم {n}',
   editorialError: 'تعذّر تحميل الأدلة والترجمات الإضافية. لا تزال المصادر الأصلية أدناه متاحة.',
   archive: "الأخبار المعتمدة", empty: "لا توجد أخبار معتمدة بعد.", loadError: "تعذّر تحميل الأرشيف. يمكنك فتح المصادر الأصلية.", loading: "جارٍ التحميل…", why: "لماذا يهمّ؟", sourceDate: "تاريخ المصدر", publishedDate: "تاريخ النشر هنا", bookNotice: "الكتب بلغتها الأصلية. الملاحظات الأويغورية دليل قراءة وليست ترجمة كاملة.",
   title: 'مصادر تعلّم الذكاء الاصطناعي', intro: 'مصادر مختارة يمكنك استخدامها بصورة مستقلة عن الدروس.',
   news: 'أخبار الذكاء الاصطناعي اليومية', newsStatus: 'مصادر الأخبار الأصلية', note: 'لا تُنشر الأخبار بالأويغورية إلا بعد موافقة التحرير.',
   videos: 'دروس يوتيوب', books: 'مكتبة الذكاء الاصطناعي', source: 'المصدر الأصلي', play: 'افتح المشغّل', close: 'أغلق المشغّل',
   translated: 'ترجمات أويغورية', originalBooks: 'الكتب الأصلية', translation: 'اقرأ الترجمة',
   guidance: 'دليل التعلّم بالأويغورية', reading: 'دليل القراءة بالأويغورية',
   thirdParty: 'يتصل المشغّل بيوتيوب عند فتحه. الفيديوهات بلغتها الأصلية، والملاحظات بالأويغورية.'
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
const jumpSections = [
  { id:'ai-news', heading:'news', Icon:Newspaper },
  { id:'ai-videos', heading:'videos', Icon:PlayCircle },
  { id:'ai-library', heading:'books', Icon:LibraryBig },
] as const;

const sources = [
 { name:'Google AI', href:'https://blog.google/innovation-and-ai/' },
 { name:'OpenAI News', href:'https://openai.com/news/' },
 { name:'Hugging Face Blog', href:'https://huggingface.co/blog' },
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

export function AiResources({lang}: {lang:AppLanguage}) {
 const c=copy[lang], collection=collectionCopy[lang];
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
 const catalog=[...editorial.videos.filter(v=>!videos.some(base=>base.id===v.id)),...videos];
 const [player,setPlayer]=useState<string|null>(null);
 const [activeSection,setActiveSection]=useState<(typeof jumpSections)[number]['id']>('ai-news');
 const [opened,setOpened]=useState<Record<string,boolean>>({});
 const setDisclosure=(key:string,open:boolean)=>setOpened(previous=>previous[key]===open?previous:{...previous,[key]:open});
 const anyOpen=(prefix:string)=>Object.keys(opened).some(key=>key.startsWith(prefix)&&opened[key]);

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
 const sourceName:Record<NewsSource,string>={google:'Google AI',openai:'OpenAI News',huggingface:'Hugging Face Blog'};
 return <section className="ai-resource-hub" aria-labelledby="ai-resource-title">
   <div className="studio-section-head ai-resource-heading">
     <span className="ai-resource-lead-icon"><LibraryBig size={26} aria-hidden="true"/></span>
     <div><h2 id="ai-resource-title">{c.title}</h2><p>{c.intro}</p></div>
   </div>
   <nav className="ai-resource-jump ai-resource-categories" aria-label={collection.jump}>
     {jumpSections.map(({id,heading,Icon})=>{
       const count=id==='ai-news'?(news.state==='ready'?news.articles.length:'…'):id==='ai-videos'?catalog.length:books.length+editorial.translations.length;
       return <button key={id} type="button" aria-controls={id} aria-pressed={activeSection===id} onClick={()=>{
         setActiveSection(id);if(id!=='ai-videos')setPlayer(null);
       }}>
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
         {news.state==='ready'&&<span className="ai-resource-count"><bdi>{news.articles.length}</bdi> {collection.newsCount}</span>}
       </header>
       <p className="ai-resource-note">{c.note}</p>
       <h4 className="ai-resource-subhead">{c.archive}</h4>
       {news.articles.length>0?<ul data-expanded={anyOpen('news:')}>{news.articles.map((article,i)=>{const lesson=newsLessons.get(article.id);return <li key={article.id} className={i===0?'ai-news-item ai-news-latest':'ai-news-item'}>
         <div className="ai-news-meta">
           {i===0&&<span className="ai-resource-tag">{collection.latest}</span>}
           <bdi lang="en">{sourceName[article.source]}</bdi>
           <time dateTime={article.publishedAt} dir="ltr">{article.publishedAt.slice(0,10)}</time>
         </div>
         <details onToggle={event=>setDisclosure('news:'+article.id,event.currentTarget.open)}>
           <summary lang="ug" dir="rtl">{article.title}</summary>
           <p lang="ug" dir="rtl">{article.summary}</p>
           <p><strong>{c.why}</strong> <bdi lang="ug" dir="rtl">{article.why}</bdi></p>
           <div className="ai-news-dates ai-resource-note">
             <span>{c.sourceDate}: <time dateTime={article.sourceDate} dir="ltr">{article.sourceDate}</time></span>
             <span>{c.publishedDate}: <time dateTime={article.publishedAt} dir="ltr">{article.publishedAt.slice(0,10)}</time></span>
           </div>
           <div className="ai-resource-actions"><SourceLink href={article.href} label={c.source} name={sourceName[article.source]}/>
             {lesson!==undefined&&<LessonLink lesson={lesson} lang={lang}/>}
           </div>
         </details>
       </li>})}</ul>:<p className="ai-resource-note" role="status">{news.state==='loading'?c.loading:news.state==='error'?c.loadError:c.empty}</p>}
       <details className="ai-resource-feeds">
         <summary>{c.newsStatus}</summary>
         <ul>{sources.map(s=><li key={s.href}><a className="ai-feed-link" href={s.href} target="_blank" rel="noopener noreferrer"><span dir="ltr" lang="en">{s.name}</span><ExternalLink size={14} aria-hidden="true"/></a></li>)}</ul>
       </details>
     </section>
     <section id="ai-videos" className="studio-panel ai-resource-panel" aria-labelledby="ai-videos-title" hidden={activeSection!=='ai-videos'}>
       <header><span className="studio-icon"><PlayCircle size={20} aria-hidden="true"/></span><h3 id="ai-videos-title" tabIndex={-1}>{c.videos}</h3>
         <span className="ai-resource-count"><bdi>{catalog.length}</bdi> {collection.videoCount}</span>
       </header>
       <p className="ai-resource-note">{c.thirdParty}</p>
       <ul data-expanded={anyOpen('video:')||player!==null}>{catalog.map(v=><li key={v.id}>
         <div className="ai-resource-name" lang="en" dir="ltr"><strong>{v.title}</strong><span>{v.author}</span></div>
         <details onToggle={event=>setDisclosure('video:'+v.id,event.currentTarget.open)}><summary>{c.guidance}</summary><ol className="ai-study-steps" lang="ug" dir="rtl">{v.guide.map(step=><li key={step}>{step}</li>)}</ol></details>
         <div className="ai-resource-actions">
           <button type="button" aria-expanded={player===v.id} aria-controls={'ai-player-'+v.id} onClick={()=>setPlayer(player===v.id?null:v.id)}><PlayCircle size={16} aria-hidden="true"/>{player===v.id?c.close:c.play}</button>
           <SourceLink href={'https://www.youtube.com/watch?v='+v.id} label={c.source} name={v.title}/>
           <LessonLink lesson={v.lesson} lang={lang}/>
         </div>
         <div id={'ai-player-'+v.id} hidden={player!==v.id}>
           {player===v.id&&<iframe title={v.title} loading="lazy" src={'https://www.youtube-nocookie.com/embed/'+v.id}
             referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>}
         </div>
       </li>)}</ul>
     </section>
     <section id="ai-library" className="studio-panel ai-resource-panel" aria-labelledby="ai-library-title" hidden={activeSection!=='ai-library'}>
       <header><span className="studio-icon"><BookOpen size={20} aria-hidden="true"/></span><h3 id="ai-library-title" tabIndex={-1}>{c.books}</h3>
         <span className="ai-resource-count"><bdi>{books.length+editorial.translations.length}</bdi> {collection.bookCount}</span>
       </header>
       <p className="ai-resource-note">{c.bookNotice}</p>
       <ul data-expanded={anyOpen('book:')}>
       {editorial.translations.map(tr=><li key={tr.id} lang="ug" dir="rtl">
         <span className="ai-book-kind" lang={lang} dir={lang==='ug'||lang==='ar'?'rtl':'ltr'}>{c.translated}</span>
         <div className="ai-resource-name"><strong>{tr.title}</strong><span lang="en" dir="ltr">{tr.work} · {tr.author}</span></div>
         <details onToggle={event=>setDisclosure('book:'+tr.id,event.currentTarget.open)}><summary>{c.translation}</summary><p className="ai-resource-note">{tr.scope}</p>{tr.paragraphs.map((paragraph,i)=><p key={i}>{paragraph}</p>)}</details>
         <div className="ai-resource-actions"><SourceLink href={tr.source} label={c.source} name={tr.work}/>
           <LessonLink lesson={tr.lesson} lang={lang}/>
           <a className="ai-source-link" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" dir="ltr">{tr.license}</a></div>
       </li>)}
       {books.map(book=><li key={book.href}>
         <span className="ai-book-kind">{c.originalBooks}</span>
         <div className="ai-resource-name" lang="en" dir="ltr"><strong>{book.title}</strong><span>{book.author}</span></div>
         <details onToggle={event=>setDisclosure('book:'+book.href,event.currentTarget.open)}><summary>{c.reading}</summary><ol className="ai-study-steps" lang="ug" dir="rtl">{book.guide.map(step=><li key={step}>{step}</li>)}</ol></details>
         <div className="ai-resource-actions"><SourceLink href={book.href} label={c.source} name={book.title}/>
           <LessonLink lesson={book.lesson} lang={lang}/>
         </div>
       </li>)}</ul>
     </section>
   </div>
 </section>;
}
