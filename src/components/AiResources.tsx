import { useState } from 'react';
import { BookOpen, ExternalLink, Newspaper, PlayCircle } from 'lucide-react';
import type { AppLanguage } from '../types';

const copy = {
 ug: {
   title: 'AI ئۆگىنىش مەنبەلىرى', intro: 'دەرسلىكنىڭ سىرتىدىكى تاللانغان مەنبەلەر. خالىغان بۆلەكنى ئايرىم ئىشلىتەلەيسىز.',
   news: 'كۈندىلىك AI خەۋەرلىرى', newsStatus: 'ھازىر: ئەسلى مەنبەلەر', note: 'ئۇيغۇرچە خەۋەر تەستىقلانغاندىن كېيىنلا بۇ يەردە چىقىدۇ. ئاپتوماتىك ئېلان قوزغىتىلمىدى.',
   videos: 'YouTube سىن دەرسلىرى', books: 'AI كىتابخانىسى', source: 'ئەسلى مەنبە', play: 'قويغۇچنى ئېچىش', close: 'قويغۇچنى تاقاش',
   guidance: 'ئۇيغۇرچە ئۆگىنىش يېتەكچىسى', reading: 'ئۇيغۇرچە ئوقۇش يېتەكچىسى',
   thirdParty: 'قويغۇچنى ئاچسىڭىز YouTube غا ئۇلىنىدۇ. سىنلار ئەسلى تىلىدا؛ يېتەكچى ئۇيغۇرچە.'
 },
 en: {
   title: 'AI learning resources', intro: 'Curated resources outside the course, available independently.',
   news: 'Daily AI news', newsStatus: 'Available now: original sources', note: 'Uyghur stories appear here only after approval. Automatic publication is off.',
   videos: 'YouTube lessons', books: 'AI library', source: 'Original source', play: 'Open player', close: 'Close player',
   guidance: 'Study guide in Uyghur', reading: 'Reading guide in Uyghur',
   thirdParty: 'The player connects to YouTube when opened. Videos use their original language; notes are in Uyghur.'
 },
 tr: {
   title: 'Yapay zekâ öğrenme kaynakları', intro: 'Ders programından bağımsız, seçilmiş kaynaklar.',
   news: 'Günlük yapay zekâ haberleri', newsStatus: 'Şu anda: özgün kaynaklar', note: 'Uygurca haberler yalnızca onaydan sonra burada yayımlanır. Otomatik yayın kapalı.',
   videos: 'YouTube dersleri', books: 'Yapay zekâ kütüphanesi', source: 'Asıl kaynak', play: 'Oynatıcıyı aç', close: 'Oynatıcıyı kapat',
   guidance: 'Uygurca ders rehberi', reading: 'Uygurca okuma rehberi',
   thirdParty: 'Oynatıcı açıldığında YouTube’a bağlanır. Videolar özgün dilindedir; notlar Uygurcadır.'
 },
 ar: {
   title: 'مصادر تعلّم الذكاء الاصطناعي', intro: 'مصادر مختارة يمكنك استخدامها بصورة مستقلة عن الدروس.',
   news: 'أخبار الذكاء الاصطناعي اليومية', newsStatus: 'المتاح الآن: المصادر الأصلية', note: 'لا تُنشر الأخبار بالأويغورية إلا بعد الموافقة. النشر التلقائي متوقف.',
   videos: 'دروس يوتيوب', books: 'مكتبة الذكاء الاصطناعي', source: 'المصدر الأصلي', play: 'افتح المشغّل', close: 'أغلق المشغّل',
   guidance: 'دليل التعلّم بالأويغورية', reading: 'دليل القراءة بالأويغورية',
   thirdParty: 'يتصل المشغّل بيوتيوب عند فتحه. الفيديوهات بلغتها الأصلية، والملاحظات بالأويغورية.'
 },
} satisfies Record<AppLanguage, Record<string, string>>;

const sources = [
 { name:'Google AI', href:'https://blog.google/innovation-and-ai/' },
 { name:'OpenAI News', href:'https://openai.com/news/' },
 { name:'Hugging Face Blog', href:'https://huggingface.co/blog' },
];

const videos = [
 { id:'LPZh9BOjkQs', title:'Large Language Models explained briefly', author:'3Blue1Brown', note:'مودېلنىڭ جاۋابنى پارچە-پارچە قانداق قۇرىدىغانلىقىغا دىققەت قىلىڭ. مەشىق: بىر جۈملە يېزىپ، ئۇنىڭ ئىككى خىل داۋامىنى پەرەز قىلىڭ؛ قايسى ئۇچۇر پەرەزىڭىزنى ئۆزگەرتىدۇ؟', lesson:2 },
 { id:'JP7ITIXGpHk', title:'CS50P: Functions and Variables', author:'Harvard CS50', note:'ئاۋۋال ئۆزگەرگۈچى، print ۋە فۇنكسىيەنىڭ رولىنى ئايرىڭ. مەشىق: Python دا خەۋەر ماۋزۇسىنى ساقلاڭ؛ ماۋزۇنى ئۆزگەرتىپ نەتىجىنى قايتا كۆرۈڭ.', lesson:9 },
 { id:'aircAruvnKk', title:'But what is a neural network?', author:'3Blue1Brown', note:'رەسىمدىكى ئۇچۇرنىڭ كىرىش قەۋىتىدىن چىقىش قەۋىتىگىچە قانداق ئۆتىدىغانلىقىغا قاراڭ. مەشىق: كىرىش، يوشۇرۇن ۋە چىقىش قەۋىتىنى قەغەزگە سىزىپ، ھەر بىرىنىڭ رولىنى بىر جۈملە بىلەن يېزىڭ.', lesson:6 },
];

const books = [
 { title:'An Introduction to Statistical Learning', author:'James, Witten, Hastie, Tibshirani & Taylor (Python edition)', href:'https://www.statlearning.com/', note:'ئاۋۋال «Statistical Learning» بابىدىكى مۆلچەر ۋە ئۆلچەش پەرقىنى ئوقۇڭ. مەشىق: ئۆگىتىش سانلىق مەلۇماتىدا توغرا چىققان مودېلنى نېمىشقا ئايرىم سانلىق مەلۇماتتا سىناش كېرەكلىكىنى يېزىڭ.' },
 { title:'Dive into Deep Learning', author:'Aston Zhang et al.', href:'https://d2l.ai/', note:'Python ئاساسىڭىز بولسا «Preliminaries» بىلەن باشلاڭ، ئاندىن «Linear Neural Networks for Regression» بابىنى كۆرۈڭ. مەشىق: بىر مىسالنىڭ ئۆگىنىش سۈرئىتىنى ئۆزگەرتىپ، ئۆلچەم قانداق ئۆزگەرگەنلىكىنى خاتىرىلەڭ.' },
 { title:'Deep Learning', author:'Ian Goodfellow, Yoshua Bengio & Aaron Courville', href:'https://www.deeplearningbook.org/', note:'ئالىي سەۋىيەگە تەييارلىق ئۈچۈن «Machine Learning Basics» بابىنى ئوقۇڭ. مەشىق: ئۆگىتىشكە ھەددىدىن زىيادە ماسلاشقان مودېلنىڭ يېڭى مىسالدا نېمىشقا ناچارلىشىدىغانلىقىنى بىر كىچىك تەجرىبە بىلەن چۈشەندۈرۈڭ.' },
];

function SourceLink({ href, label, name }: {href:string;label:string;name:string}) {
 return <a className="ai-source-link" href={href} target="_blank" rel="noopener noreferrer" aria-label={label+': '+name}>
   <ExternalLink size={14} aria-hidden="true"/>{label}
 </a>;
}

export function AiResources({lang}: {lang:AppLanguage}) {
 const c=copy[lang];
 const [player,setPlayer]=useState<string|null>(null);
 return <section className="ai-resource-hub" aria-labelledby="ai-resource-title">
   <div className="studio-section-head ai-resource-heading"><div><h2 id="ai-resource-title">{c.title}</h2><p>{c.intro}</p></div></div>
   <div className="ai-resource-grid">
     <section id="ai-news" className="studio-panel ai-resource-panel" aria-labelledby="ai-news-title">
       <header><span className="studio-icon"><Newspaper size={20} aria-hidden="true"/></span><h3 id="ai-news-title">{c.news}</h3></header>
       <p className="ai-resource-tag">{c.newsStatus}</p><p className="ai-resource-note">{c.note}</p>
       <ul>{sources.map(s=><li key={s.href}><a className="ai-feed-link" href={s.href} target="_blank" rel="noopener noreferrer"><span dir="ltr" lang="en">{s.name}</span><ExternalLink size={14} aria-hidden="true"/></a></li>)}</ul>
     </section>
     <section id="ai-videos" className="studio-panel ai-resource-panel" aria-labelledby="ai-videos-title">
       <header><span className="studio-icon"><PlayCircle size={20} aria-hidden="true"/></span><h3 id="ai-videos-title">{c.videos}</h3></header>
       <p className="ai-resource-note">{c.thirdParty}</p>
       <ul>{videos.map(v=><li key={v.id}>
         <div className="ai-resource-name" lang="en" dir="ltr"><strong>{v.title}</strong><span>{v.author}</span></div>
         <details><summary>{c.guidance}</summary><p lang="ug" dir="rtl">{v.note} <strong>{v.lesson}-دەرسكە ماس.</strong></p></details>
         <div className="ai-resource-actions">
           <button type="button" aria-expanded={player===v.id} aria-controls={'ai-player-'+v.id} onClick={()=>setPlayer(player===v.id?null:v.id)}>{player===v.id?c.close:c.play}</button>
           <SourceLink href={'https://www.youtube.com/watch?v='+v.id} label={c.source} name={v.title}/>
         </div>
         <div id={'ai-player-'+v.id} hidden={player!==v.id}>
           {player===v.id&&<iframe title={v.title} loading="lazy" src={'https://www.youtube-nocookie.com/embed/'+v.id}
             referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>}
         </div>
       </li>)}</ul>
     </section>
     <section id="ai-library" className="studio-panel ai-resource-panel" aria-labelledby="ai-library-title">
       <header><span className="studio-icon"><BookOpen size={20} aria-hidden="true"/></span><h3 id="ai-library-title">{c.books}</h3></header>
       <ul>{books.map(book=><li key={book.href}>
         <div className="ai-resource-name" lang="en" dir="ltr"><strong>{book.title}</strong><span>{book.author}</span></div>
         <details><summary>{c.reading}</summary><p lang="ug" dir="rtl">{book.note}</p></details>
         <SourceLink href={book.href} label={c.source} name={book.title}/>
       </li>)}</ul>
     </section>
   </div>
 </section>;
}
