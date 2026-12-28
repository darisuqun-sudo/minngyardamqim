import {useEffect,useRef,useState} from 'react';
import type {AppLanguage} from '../types';
import {MAX_SOURCE_CHARS, safeSourceUrl, allowedRights, readyProvenance, parseTranslationSource, validTranslationOutput, reviewedTranslation, exportTranslation, type Provenance, type TranslationKind, type TranslationUnit, type Rights} from '../utils/translationStudio';
import {readToolResult} from '../utils/toolResults';
import {Languages} from 'lucide-react';

const copy={
 ug:{
 title:'ئۇيغۇرچە تەرجىمە ۋە ئۆگىنىش مەركىزى',pilot:'سىناق نەشرى · شەخسىي مەشىق',intro:'رۇخسەتلىك كىتاب تېكىستى (TXT) ياكى سىننىڭ SRT خېتىنى بۆلەك بويىچە تەرجىمە قىلىڭ. تور بېكەت سىن ياكى كىتابنى ئۆزلۈكىدىن چۈشۈرمەيدۇ؛ PDF/EPUB دىن رۇخسەتلىك تېكىستنى كۆچۈرۈپ كىرگۈزۈڭ.',
 open:'تەرجىمە مەركىزىنى ئېچىش',close:'يېپىش',book:'كىتاب تېكىستى',srt:'سىن خەتلىك تەرجىمىسى (SRT)',kind:'مەزمۇن تۈرى',titleLabel:'ئەسەر ماۋزۇسى',author:'ئاپتور / ئىجادكار',url:'ئەسلى مەنبە (HTTPS)',rights:'تەرجىمە رۇخسىتى',choose:'رۇخسەتنى تاللاڭ',owned:'ئۆز ئەسىرىم ياكى بۇ يەردىكى مەشىق مىسالى',permission:'ئىجادكارنىڭ ئېنىق رۇخسىتى بار',publicDomain:'ئاممىۋى مۈلۈك (Public domain)',restricted:'نامەلۇم، ھەقلىق ياكى تەرجىمە رۇخسىتى چەكلىك',evidence:'ئىجازەتنامە ئۇلانمىسى ياكى رۇخسەت دەلىلى',confirm:'مەن مەنبە ۋە رۇخسەتنى تەكشۈردۈم؛ بۇ مەزمۇننى تەرجىمە قىلىش ھوقۇقۇم بار.',blocked:'رۇخسەت نامەلۇم ياكى چەكلىك بولسا تەرجىمە باشلانمايدۇ. ئەسلى مەنبە ۋە ئۆگىنىش يېتەكچىسىدىن پايدىلىنىڭ.',privacy:'پەقەت «AI تەرجىمە» نى باسقاندا تاللانغان بۆلەك Gemini غا يوللىنىدۇ. مەخپىي ئۇچۇر ياكى ئاچقۇچ كىرگۈزمەڭ. لايىھە بۇ بەتتە ۋاقىتلىق تۇرىدۇ؛ يوللاش ياكى ساقلاش ئاپتوماتىك ئەمەس.',source:'ئەسلى تېكىست',file:'UTF-8 TXT / SRT ھۆججەت تاللاش',example:'ساختا مەشىق مىسالى',prepare:'بۆلەكلەرنى تەييارلاش',bad:'تېكىست/ھۆججەت فورماتى ياكى چوڭلۇقى ماس كەلمىدى. 120 مىڭ ھەرپ، ھەر بۆلەك 2400 ھەرپكىچە؛ SRT نومۇرى ۋە ۋاقتى توغرا بولسۇن.',reset:'لايىھەنى تازىلاپ يېڭى مەزمۇن باشلاش',resetAsk:'بۇ ۋاقىتلىق لايىھە تازىلىنىدۇ. داۋاملاشتۇرامسىز؟',progress:'تەكشۈرۈلگەن بۆلەك',prev:'ئالدىنقى',next:'كېيىنكى',pick:'بۆلەكنى تاللاش',replace:'بۇ بۆلەكتىكى تەرجىمە يېڭىسىغا ئالماشتۇرۇلىدۇ. داۋاملاشتۇرامسىز؟',translate:'AI تەرجىمە (1 تەلەپ)',busy:'تەرجىمە قىلىنىۋاتىدۇ…',cancel:'توختىتىش',failure:'AI تەرجىمە مۇۋەپپەقىيەتلىك بولمىدى. قايتا سىناڭ ياكى قولدا تەرجىمە كىرگۈزۈڭ.',quota:'AI ئىشلىتىش چېكىگە يەتتى. كېيىن سىناڭ ياكى قولدا تەرجىمە قىلىڭ.',draft:'ئۇيغۇرچە تەرجىمە لايىھىسى (تۈزىتىشكە بولىدۇ)',review:'ئەسلى بىلەن سېلىشتۇرۇپ تەكشۈردۈم',check:'AI تەرجىمىسىنى مەنىسى، ئاتالغۇ ۋە خەت خاتالىقى بويىچە تەكشۈرۈڭ. ھەممە بۆلەك تەكشۈرۈلمىگۈچە چىقىرىلمايدۇ.',export:'تەرجىمىنى چۈشۈرۈش',credits:'مەنبە ۋە رۇخسەت ھۆججىتىنى چۈشۈرۈش',attribution:'SRT بىلەن بىللە مەنبە ۋە رۇخسەت ھۆججىتىنى ساقلاڭ. تارقىتىشقا ئايرىم رۇخسەت كېرەك.',manual:'ھەر بۆلەكنى قولدا تەرجىمە قىلىشقىمۇ بولىدۇ. ھەر قېتىم بىر AI تەلەپ؛ ھەقسىز چېككە باغلىق.',license:'ئىجازەتنامە چۈشەندۈرۈشى',noExport:'بارلىق بۆلەكلەرنى تەكشۈرۈپ چىقىڭ.'},
 en:{
 title:'Uyghur translation and study center',pilot:'Pilot · private practice',intro:'Translate permitted book text (TXT) or plain SRT subtitles one section at a time. No remote downloads; paste permitted text extracted from PDF/EPUB.',open:'Open translation center',close:'Close',book:'Book text',srt:'Video subtitles (SRT)',kind:'Content type',titleLabel:'Work title',author:'Author / creator',url:'Original source (HTTPS)',rights:'Translation rights',choose:'Choose rights',owned:'My own work or the built-in exercise',permission:'Explicit permission from rights holder',publicDomain:'Public domain',restricted:'Unknown, paid or restricted translation rights',evidence:'License URL or permission evidence',confirm:'I checked the source and rights and am permitted to translate this content.',blocked:'Unknown or restricted rights cannot start translation. Use the original source and study guide instead.',privacy:'Only pressing AI translate sends the selected section to Gemini. Do not enter private information or keys. Drafts stay temporarily on this page; no automatic upload or save.',source:'Original text',file:'Select UTF-8 TXT / SRT file',example:'Synthetic practice example',prepare:'Prepare sections',bad:'Invalid format or size: up to 120,000 characters, 2,400 per section; SRT numbering and times must be valid.',reset:'Clear draft and start new content',resetAsk:'This temporary draft will be cleared. Continue?',progress:'Reviewed sections',prev:'Previous',next:'Next',pick:'Select section',replace:'Replace this section’s translation with a new draft?',translate:'AI translate (1 request)',busy:'Translating…',cancel:'Cancel',failure:'Translation failed. Retry or enter your own translation.',quota:'AI usage limit reached. Try later or translate manually.',draft:'Editable Uyghur translation draft',review:'I compared and reviewed the original and translation',check:'Check meaning, terms and spelling. Export is enabled only after all sections are reviewed.',export:'Download translation',credits:'Download source and rights credits',attribution:'Keep source/rights credits with the SRT. Redistribution requires appropriate rights.',manual:'You can translate manually. Each AI action is one request, subject to free quota.',license:'License guidance',noExport:'Review all sections first.'},
 tr:{
 title:'Uygurca çeviri ve öğrenme merkezi',pilot:'Deneme · özel çalışma',intro:'İzinli kitap metnini (TXT) veya sade SRT altyazılarını bölüm bölüm çevirin. Uzaktan indirme yok; PDF/EPUB içindeki izinli metni yapıştırın.',open:'Çeviri merkezini aç',close:'Kapat',book:'Kitap metni',srt:'Video altyazısı (SRT)',kind:'İçerik türü',titleLabel:'Eser adı',author:'Yazar / üretici',url:'Asıl kaynak (HTTPS)',rights:'Çeviri hakları',choose:'Hakları seçin',owned:'Kendi eserim veya yerleşik örnek',permission:'Hak sahibinin açık izni var',publicDomain:'Kamu malı',restricted:'Bilinmeyen, ücretli veya kısıtlı hak',evidence:'Lisans bağlantısı veya izin kanıtı',confirm:'Kaynağı ve hakları kontrol ettim, bu içeriği çevirmeye yetkim var.',blocked:'Haklar belirsiz veya sınırlıysa çeviri başlamaz. Asıl kaynağı ve çalışma rehberini kullanın.',privacy:'Yalnız AI çevir düğmesi seçili bölümü Gemini’ye gönderir. Özel bilgi veya anahtar girmeyin. Taslak geçici, otomatik yükleme veya kayıt yok.',source:'Asıl metin',file:'UTF-8 TXT / SRT dosyası seçin',example:'Sentetik örnek',prepare:'Bölümleri hazırla',bad:'Geçersiz biçim veya boyut: en çok 120.000 karakter, bölüm başına 2.400; SRT numara ve zamanları geçerli olmalı.',reset:'Taslağı temizle ve yeniden başla',resetAsk:'Geçici taslak silinecek. Devam edilsin mi?',progress:'İncelenen bölüm',prev:'Önceki',next:'Sonraki',pick:'Bölüm seç',replace:'Bu bölümün çevirisi yeni taslakla değişsin mi?',translate:'AI çevir (1 istek)',busy:'Çevriliyor…',cancel:'İptal',failure:'Çeviri başarısız. Yeniden deneyin veya elle çevirin.',quota:'AI kullanım sınırı. Daha sonra deneyin veya elle çevirin.',draft:'Düzenlenebilir Uygurca taslak',review:'Asıl metinle karşılaştırıp inceledim',check:'Anlamı, terimleri ve yazımı kontrol edin. Tüm bölümler incelendikten sonra dışa aktarın.',export:'Çeviriyi indir',credits:'Kaynak ve hak belgesini indir',attribution:'SRT ile kaynak ve hak belgesini saklayın. Dağıtım için uygun hak gerekir.',manual:'Elle de çevirebilirsiniz. Her AI işlemi bir istek, ücretsiz kotaya bağlıdır.',license:'Lisans rehberi',noExport:'Önce tüm bölümleri inceleyin.'},
 ar:{
 title:'مركز الترجمة والتعلّم بالأويغورية',pilot:'تجربة · تدريب خاص',intro:'ترجم نص الكتاب المصرح به (TXT) أو ترجمات الفيديو SRT البسيطة قسماً قسماً. لا تنزيل عن بعد؛ الصق النص المصرح به من PDF/EPUB.',open:'افتح مركز الترجمة',close:'أغلق',book:'نص كتاب',srt:'ترجمة فيديو (SRT)',kind:'نوع المحتوى',titleLabel:'عنوان العمل',author:'المؤلف / المبدع',url:'المصدر الأصلي (HTTPS)',rights:'حقوق الترجمة',choose:'اختر الحقوق',owned:'عملي الأصلي أو المثال المدمج',permission:'إذن صريح من صاحب الحق',publicDomain:'ملكية عامة',restricted:'حقوق مجهولة أو مدفوعة أو مقيدة',evidence:'رابط الترخيص أو دليل الإذن',confirm:'تحققت من المصدر والحقوق ولدي إذن بترجمة المحتوى.',blocked:'لا تبدأ الترجمة عند جهالة الحقوق أو تقييدها. استخدم المصدر الأصلي ودليل الدراسة.',privacy:'عند النقر على ترجمة AI فقط يرسل القسم المحدد إلى Gemini. لا تدخل معلومات خاصة أو مفاتيح. المسودة مؤقتة ولا رفع أو حفظ تلقائي.',source:'النص الأصلي',file:'اختر ملف TXT / SRT بترميز UTF-8',example:'مثال اصطناعي',prepare:'جهز الأقسام',bad:'صيغة أو حجم غير صالح: 120,000 حرف كحد أقصى و2,400 لكل قسم؛ يجب صحة أرقام وأوقات SRT.',reset:'امسح المسودة وابدأ من جديد',resetAsk:'ستمسح المسودة المؤقتة. هل تريد المتابعة؟',progress:'الأقسام المراجعة',prev:'السابق',next:'التالي',pick:'اختر القسم',replace:'هل تريد استبدال ترجمة هذا القسم بمسودة جديدة؟',translate:'ترجمة AI (طلب واحد)',busy:'جارٍ الترجمة…',cancel:'إلغاء',failure:'فشلت الترجمة. أعد المحاولة أو أدخل ترجمتك.',quota:'بلغت حد استخدام AI. حاول لاحقاً أو ترجم يدوياً.',draft:'مسودة ترجمة أويغورية قابلة للتعديل',review:'قارنت الترجمة بالأصل وراجعتها',check:'راجع المعنى والمصطلحات والإملاء. التصدير بعد مراجعة جميع الأقسام فقط.',export:'نزّل الترجمة',credits:'نزّل بيانات المصدر والحقوق',attribution:'احتفظ ببيانات الحقوق مع SRT. التوزيع يتطلب الحقوق المناسبة.',manual:'يمكن الترجمة يدوياً. كل إجراء AI طلب واحد خاضع للحصة المجانية.',license:'دليل التراخيص',noExport:'راجع جميع الأقسام أولاً.'}
} satisfies Record<AppLanguage,Record<string,string>>;
const blank:Provenance={title:'',author:'',url:'',rights:'',evidence:'',confirmed:false};
function download(name:string,content:string){
 const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function TranslationStudio({lang}:{lang:AppLanguage}){
 const c=copy[lang];const [open,setOpen]=useState(false),[kind,setKind]=useState<TranslationKind>('book');
 const [provenance,setProvenance]=useState<Provenance>(blank),[raw,setRaw]=useState(''),[units,setUnits]=useState<TranslationUnit[]>([]);
 const [texts,setTexts]=useState<string[]>([]),[reviews,setReviews]=useState<boolean[]>([]),[index,setIndex]=useState(0);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[reading,setReading]=useState(false);
 const req=useRef<AbortController|null>(null),readVersion=useRef(0);
 useEffect(()=>()=>{req.current?.abort();req.current=null;readVersion.current++;},[]);
 const update=(f:Partial<Provenance>)=>setProvenance(p=>({...p,...f,confirmed:false}));
 const clear=()=>{req.current?.abort();req.current=null;readVersion.current++;setReading(false);setBusy(false);setError('');setUnits([]);setTexts([]);setReviews([]);setIndex(0);setRaw('');setProvenance(blank);};
 const example=()=>{readVersion.current++;setReading(false);setError('');setProvenance({...blank,title:'Synthetic study example',author:'INTIL practice sample (synthetic)',rights:'owned'});setRaw(kind==='book'?'A model learns patterns from examples.\n\nCheck a result against evidence.':'1\n00:00:01,000 --> 00:00:03,000\nCheck the original source.\n\n2\n00:00:04,000 --> 00:00:06,000\nCheck the publication date.');};
 const load=async(file:File|undefined)=>{
  if(!file)return;const v=++readVersion.current;setError('');setReading(true);
  try{if(file.size>480000||!file.name.toLowerCase().endsWith(kind==='srt'?'.srt':'.txt'))throw Error();
   const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
   if(v!==readVersion.current)return;
   parseTranslationSource(kind,value);setRaw(value);
  }catch{if(v===readVersion.current){setRaw('');setError(c.bad);}}finally{if(v===readVersion.current)setReading(false);}
 };
 const prepare=()=>{
  if(!readyProvenance(provenance)||reading)return;
  try{const parsed=parseTranslationSource(kind,raw);setUnits(parsed);setTexts(parsed.map(()=>''));setReviews(parsed.map(()=>false));setIndex(0);setError('');}
  catch{setError(c.bad);}
 };
 const setDraft=(i:number,t:string)=>{setTexts(old=>old.map((v,j)=>j===i?t:v));setReviews(old=>old.map((v,j)=>j===i?false:v));};
 const translate=async()=>{
  if(!units[index]||req.current||!readyProvenance(provenance))return;
  if(texts[index].trim()&&!window.confirm(c.replace))return;
  const controller=new AbortController();req.current=controller;const at=index;setBusy(true);setError('');
  const timer=setTimeout(()=>controller.abort(),35000);
  try{const response=await fetch('/api/ai-tool',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({toolType:'translate',targetLang:'Uyghur (ئۇيغۇرچە)',input:units[at].source})});
   if(response.status===429){if(req.current===controller)setError(c.quota);return;}
   const result=await readToolResult(response,'ai-tool');
   if(!validTranslationOutput(kind,result.result))throw Error();
   if(req.current===controller&&!controller.signal.aborted)setDraft(at,result.result.trim());
  }catch{if(req.current===controller)setError(c.failure);}
  finally{clearTimeout(timer);if(req.current===controller){req.current=null;setBusy(false);}}
 };
 const cancel=()=>{req.current?.abort();req.current=null;setBusy(false);setError('');};
 const completed=reviewedTranslation(kind,units,texts,reviews);
 const output=(credits:boolean)=>{
  if(!completed||!readyProvenance(provenance))return;
  const out=exportTranslation(kind,units,texts,reviews,provenance);
  if(credits&&out.credits)download('translation-source-rights.txt',out.credits);else if(!credits)download(out.name,out.content);
 };
 return <section className="studio-panel translation-studio" aria-labelledby="translation-title">
   <header className="translation-heading"><Languages size={24} aria-hidden="true"/><div><span className="translation-badge">{c.pilot}</span><h2 id="translation-title">{c.title}</h2></div><button type="button" className="translation-btn" aria-expanded={open} aria-controls="translation-body" onClick={()=>setOpen(!open)}>{open?c.close:c.open}</button></header>
   <p>{c.intro}</p>
   <div id="translation-body" hidden={!open}>
    <p className="translation-note">{c.privacy}</p>
    {!units.length?<div className="translation-form">
     <label>{c.kind}<select id="translation-kind" value={kind} onChange={e=>{readVersion.current++;setReading(false);setKind(e.target.value as TranslationKind);setRaw('');setError('');setProvenance(p=>({...p,confirmed:false}));}}><option value="book">{c.book}</option><option value="srt">{c.srt}</option></select></label>
     <label>{c.titleLabel}<input id="translation-work-title" maxLength={200} value={provenance.title} onChange={e=>update({title:e.target.value})}/></label>
     <label>{c.author}<input id="translation-author" maxLength={200} value={provenance.author} onChange={e=>update({author:e.target.value})}/></label>
     <label>{c.url}<input type="url" dir="ltr" maxLength={1000} value={provenance.url} onChange={e=>update({url:e.target.value})}/>{safeSourceUrl(provenance.url)&&<a href={provenance.url} target="_blank" rel="noopener noreferrer">{c.url}</a>}</label>
     <label>{c.rights}<select id="translation-rights" value={provenance.rights} onChange={e=>update({rights:e.target.value as Rights})}><option value="">{c.choose}</option><option value="owned">{c.owned}</option><option value="permission">{c.permission}</option><option value="public-domain">{c.publicDomain}</option>{allowedRights.filter(r=>r.startsWith('CC ')).map(r=><option key={r} value={r}>{r}</option>)}<option value="restricted">{c.restricted}</option></select></label>
     <label>{c.evidence}<input maxLength={500} value={provenance.evidence} onChange={e=>update({evidence:e.target.value})}/></label>
     <p className="translation-note translation-wide">{c.blocked} <a href="https://creativecommons.org/faq/" target="_blank" rel="noopener noreferrer">{c.license}</a></p>
     <label className="translation-wide translation-check"><input type="checkbox" id="translation-consent" checked={provenance.confirmed} onChange={e=>setProvenance(p=>({...p,confirmed:e.target.checked}))}/>{c.confirm}</label>
     <div className="translation-wide translation-row"><button type="button" className="translation-btn" onClick={example}>{c.example}</button><label>{c.file}<input aria-label={c.file} type="file" accept={kind==='srt'?'.srt':'.txt,text/plain'} disabled={reading} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';void load(f);}}/></label></div>
     <label className="translation-wide">{c.source}<textarea id="translation-source" dir="auto" rows={7} maxLength={MAX_SOURCE_CHARS} disabled={reading} value={raw} onChange={e=>{setRaw(e.target.value);setError('');}}/></label>
     <div className="translation-wide translation-row"><button type="button" id="translation-prepare" className="translation-btn primary" disabled={!readyProvenance(provenance)||!raw.trim()||reading} onClick={prepare}>{c.prepare}</button></div>
    </div>:<div className="translation-editor">
     <div className="translation-row"><strong dir="auto">{provenance.title}</strong><span>{c.progress}: <bdi>{reviews.filter(Boolean).length}/{units.length}</bdi></span><button className="translation-btn" type="button" onClick={()=>{if(window.confirm(c.resetAsk))clear();}}>{c.reset}</button></div>
     <p className="translation-note">{c.manual}</p>
     <div className="translation-row"><button className="translation-btn" type="button" disabled={index===0||busy} onClick={()=>{setIndex(index-1);setError('');}}>{c.prev}</button><label>{c.pick} <select id="translation-unit" value={index} disabled={busy} onChange={e=>{setIndex(Number(e.target.value));setError('');}}>{units.map((_,i)=><option key={i} value={i}>{i+1}{reviews[i]?' ✓':''}</option>)}</select></label><button className="translation-btn" disabled={index===units.length-1||busy} type="button" onClick={()=>{setIndex(index+1);setError('');}}>{c.next}</button></div>
     {units[index].timing&&<p dir="ltr" className="translation-timing">{units[index].timing}</p>}
     <div className="translation-columns"><label>{c.source}<textarea dir="auto" rows={8} readOnly value={units[index].source}/></label><label>{c.draft}<textarea id="translation-draft" dir="rtl" lang="ug" rows={8} maxLength={12000} value={texts[index]} disabled={busy} onChange={e=>setDraft(index,e.target.value)}/></label></div>
     <div className="translation-row"><button id="translation-ai" type="button" disabled={busy} className="translation-btn primary" onClick={translate}>{busy?c.busy:c.translate}</button>{busy&&<button type="button" className="translation-btn" onClick={cancel}>{c.cancel}</button>}</div>
     <p className="translation-note">{c.check}</p>
     <label className="translation-check"><input id="translation-review" type="checkbox" disabled={busy||!validTranslationOutput(kind,texts[index])} checked={reviews[index]} onChange={e=>setReviews(old=>old.map((v,i)=>i===index?e.target.checked:v))}/>{c.review}</label>
     <div className="translation-row"><button type="button" id="translation-export" disabled={!completed||busy} className="translation-btn primary" onClick={()=>output(false)}>{c.export}</button>
     {kind==='srt'&&<button type="button" className="translation-btn" disabled={!completed||busy} onClick={()=>output(true)}>{c.credits}</button>}</div>
     {!completed&&<p className="translation-note">{c.noExport}</p>}{kind==='srt'&&<p className="translation-note">{c.attribution}</p>}
    </div>}
    {error&&<p role="alert" className="translation-error">{error}</p>}
   </div>
 </section>;
}
