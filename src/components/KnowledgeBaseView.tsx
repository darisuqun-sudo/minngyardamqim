import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, UploadCloud, Search, Pin, Copy, Download, Trash2, FileEdit, Sparkles } from 'lucide-react';
import type { AppLanguage, KnowledgeDoc } from '../types';
import { TRANSLATIONS } from '../data/translations';
import { workspaceItemId } from '../utils/taskManagement';
import { localDay } from '../utils/workspaceDates';
import { ANALYSIS_CHARS, MAX_KNOWLEDGE_BYTES, MAX_KNOWLEDGE_COLLECTION_BYTES, knowledgeBytes, knowledgeKey, knowledgeFileType, validKnowledgeContent, knowledgeFilename, retrieveKnowledgeEvidence, validateKnowledgeAnswer, validateKnowledgeAnalysis, type KnowledgeEvidence, type KnowledgeAnswer } from '../utils/knowledgeWorkflow';

interface KnowledgeBaseViewProps{
  lang:AppLanguage;docs:KnowledgeDoc[];
  onAddDoc:(doc:KnowledgeDoc)=>void;
  onUpdateDoc:(id:string,update:(doc:KnowledgeDoc)=>KnowledgeDoc)=>void;
  onTogglePinDoc?:(id:string)=>void;onDeleteDoc:(id:string)=>void;
}
const ui={
 ug:{title:'شەخسىي بىلىم ئامبىرى',desc:'ھۆججەت ساقلاش، ئىزدەش ۋە مەنبە قۇرلىرىدىن سوئالغا مۇناسىۋەتلىك ئۇچۇر تېپىش.',add:'ھۆججەت قوشۇش',edit:'تەھرىرلەش',save:'ساقلاش',cancel:'بىكار قىلىش',all:'ھەممىسى',pin:'مۇقىملاش',unpin:'مۇقىملىقنى بىكار قىلىش',copy:'كۆچۈرۈش',copied:'كۆچۈرۈلدى',download:'ھۆججەت چۈشۈرۈش',remove:'ئۆچۈرۈش',confirm:'ئۆچۈرۈشنى جەزملەشتۈرۈش',document:'ھۆججەت نامى',type:'ھۆججەت تۈرى',content:'مەزمۇن',tags:'بەلگىلەر (پەش بىلەن ئايرىڭ)',file:'تېكىست ھۆججەت تاللاش',fileHelp:'TXT، MD، JSON ۋە كود؛ 256 KiB غىچە. PDF نىڭ تېكىستىنى كۆچۈرۈپ چاپلاڭ.',invalid:'ھۆججەت نامى، مەزمۇنى ۋە فورماتىنى تەكشۈرۈڭ. 256 KiB غىچە.',capacity:'ساقلاش چېكىگە يەتتى؛ ھۆججەت چۈشۈرۈپ زاپاسلاڭ.',fileError:'بۇ ھۆججەت UTF-8 تېكىست ئەمەس، قوللىمايدۇ ياكى بەك چوڭ.',json:'JSON نىڭ گرامماتىكىسى توغرا ئەمەس.',local:'AI غا يوللانماي ساقلىنىدۇ.',analysis:'AI تەھلىل قىلىش',summary:'AI خۇلاسىسى (تەكشۈرۈلمىگەن)',scope:'ئانالىز قىلىنغان تېكىست دائىرىسى:',legacy:'كونا خۇلاسە؛ تەھلىل دائىرىسى نامەلۇم.',insights:'مۇھىم نۇقتىلار',noAnalysis:'تېخى AI تەھلىلى يوق.',privacy:'پەقەت AI كۇنۇپكىسىنى باسقاندا كۆرسىتىلگەن تېكىست Gemini غا يوللىنىدۇ. مەخپىي ئۇچۇر يوللىماڭ.',excerpt:'تەھلىلگە بىرىنچى 8,000 ھەرپكىچە يوللىنىدۇ.',search:'مەنبە ئىزدەش',line:'قۇر',partial:'ئۈزۈندە',noEvidence:'ئاچقۇچلۇق سۆزگە ماس مەنبە تېپىلمىدى. باشقا سۆز سىناڭ.',evidence:'ھۆججەتتىن تېپىلغان ئېنىق قۇرلار',aiAnswer:'ئۈزۈندە بويىچە AI جاۋابى',answer:'AI تەكلىپ جاۋابى؛ مەنبە بىلەن سېلىشتۇرۇڭ.',insufficient:'بۇ ئۈزۈندىلەر جاۋابقا يېتەرلىك ئەمەس.',failed:'AI نەتىجىسى ئېلىنمىدى ياكى مەنبە قۇرلىرى خاتا. ھۆججەت ساقلانغان.',actionError:'ئەمەل تاماملانمىدى. قايتا سىناڭ.',empty:'ھۆججەت يوق.',noMatch:'ماس ھۆججەت تېپىلمىدى.',template:'قېلىپ',study:'ئۆگىنىش خاتىرىسى',project:'تۈر پىلانى'},
 en:{title:'Personal Knowledge Vault',desc:'Save and search documents, retrieve matching source lines and optionally ask AI.',add:'Add Document or Text',edit:'Edit',save:'Save document',cancel:'Cancel',all:'All',pin:'Pin document',unpin:'Unpin document',copy:'Copy Content',copied:'Copied',download:'Download document',remove:'Delete Document',confirm:'Confirm delete',document:'Document Title',type:'File Type',content:'Content',tags:'Tags (comma-separated)',file:'Select text file',fileHelp:'TXT, MD, JSON and code; up to 256 KiB. Paste extracted PDF text.',invalid:'Check document title, content and format (up to 256 KiB).',capacity:'Collection storage limit reached. Export documents to back them up.',fileError:'Unsupported, oversized or non-UTF-8 text file.',json:'Invalid JSON syntax.',local:'Saved without sending to AI.',analysis:'Analyze with AI',summary:'AI summary (unverified)',scope:'Analyzed text scope:',legacy:'Previously saved summary; analysis scope unknown.',insights:'Key insights',noAnalysis:'No AI analysis yet.',privacy:'Only explicit AI actions send the indicated text to Gemini. Avoid confidential information.',excerpt:'Analysis sends at most the first 8,000 text characters.',search:'Search sources',line:'Line',partial:'excerpt',noEvidence:'No keyword-matching source lines. Try a different search term.',evidence:'Matching source lines from the document',aiAnswer:'AI answer from excerpts',answer:'AI draft answer; compare against the sources.',insufficient:'The excerpts do not support an answer.',failed:'AI result unavailable or invalid source references. Document remains saved.',actionError:'Action failed. Try again.',empty:'No documents.',noMatch:'No matching documents.',template:'Template',study:'Study notes',project:'Project plan'},
 tr:{title:'Kişisel Bilgi Kasası',desc:'Belgeleri saklayın, arayın, kaynak satırlarını bulun ve isteğe bağlı AI sorusu sorun.',add:'Belge veya metin ekle',edit:'Düzenle',save:'Belgeyi kaydet',cancel:'İptal',all:'Tümü',pin:'Belgeyi sabitle',unpin:'Sabitlemeyi kaldır',copy:'İçeriği kopyala',copied:'Kopyalandı',download:'Belgeyi indir',remove:'Belgeyi sil',confirm:'Silmeyi onayla',document:'Belge başlığı',type:'Dosya türü',content:'İçerik',tags:'Etiketler (virgülle ayırın)',file:'Metin dosyası seç',fileHelp:'TXT, MD, JSON ve kod; en fazla 256 KiB. PDF metnini yapıştırın.',invalid:'Başlık, içerik ve biçimi kontrol edin (en fazla 256 KiB).',capacity:'Koleksiyon sınırına ulaşıldı. Belgeleri dışa aktarın.',fileError:'Desteklenmeyen, çok büyük veya UTF-8 olmayan dosya.',json:'Geçersiz JSON sözdizimi.',local:'AI’ye gönderilmeden kaydedilir.',analysis:'AI ile analiz et',summary:'AI özeti (doğrulanmadı)',scope:'Analiz edilen metin:',legacy:'Önceki özetin kapsamı bilinmiyor.',insights:'Önemli noktalar',noAnalysis:'Henüz AI analizi yok.',privacy:'Yalnızca açık AI işlemleri belirtilen metni Gemini’ye gönderir. Gizli bilgi göndermeyin.',excerpt:'Analiz ilk 8.000 karakteri gönderir.',search:'Kaynakları ara',line:'Satır',partial:'alıntı',noEvidence:'Eşleşen kaynak satırı yok. Başka bir terim deneyin.',evidence:'Belgedeki eşleşen satırlar',aiAnswer:'Alıntılardan AI yanıtı',answer:'AI taslak yanıtı; kaynaklarla karşılaştırın.',insufficient:'Alıntılar yanıt için yeterli değil.',failed:'AI sonucu yok veya kaynaklar geçersiz. Belge kayıtlı.',actionError:'İşlem başarısız. Tekrar deneyin.',empty:'Belge yok.',noMatch:'Eşleşen belge yok.',template:'Şablon',study:'Öğrenme notları',project:'Proje planı'},
 ar:{title:'قاعدة المعرفة الشخصية',desc:'احفظ المستندات وابحث فيها واعثر على أسطر المصادر، واسأل الذكاء الاصطناعي اختيارياً.',add:'إضافة مستند أو نص',edit:'تعديل',save:'حفظ المستند',cancel:'إلغاء',all:'الكل',pin:'تثبيت المستند',unpin:'إلغاء التثبيت',copy:'نسخ المحتوى',copied:'تم النسخ',download:'تنزيل المستند',remove:'حذف المستند',confirm:'تأكيد الحذف',document:'عنوان المستند',type:'نوع الملف',content:'المحتوى',tags:'الوسوم (افصلها بفاصلة)',file:'اختر ملفاً نصياً',fileHelp:'TXT وMD وJSON والكود؛ حتى 256 KiB. الصق نص PDF المستخرج.',invalid:'تحقق من العنوان والمحتوى والصيغة (حتى 256 KiB).',capacity:'بلغت المجموعة الحد. صدّر المستندات للنسخ الاحتياطي.',fileError:'ملف غير مدعوم أو كبير أو غير UTF-8.',json:'صيغة JSON غير صالحة.',local:'يحفظ دون الإرسال إلى AI.',analysis:'تحليل باستخدام AI',summary:'ملخص AI (غير متحقق منه)',scope:'نطاق النص المحلل:',legacy:'ملخص سابق؛ النطاق غير معروف.',insights:'أهم النقاط',noAnalysis:'لا يوجد تحليل AI بعد.',privacy:'ترسل إجراءات AI الصريحة النص المحدد فقط إلى Gemini. تجنب المعلومات السرية.',excerpt:'يرسل التحليل أول 8000 حرف كحد أقصى.',search:'بحث المصادر',line:'السطر',partial:'مقتطف',noEvidence:'لا توجد أسطر مصادر مطابقة للكلمات. جرب مصطلحاً آخر.',evidence:'أسطر مطابقة من المستند',aiAnswer:'إجابة AI من المقتطفات',answer:'مسودة إجابة AI؛ قارنها بالمصادر.',insufficient:'المقتطفات لا تدعم إجابة.',failed:'تعذر الحصول على نتيجة AI أو مراجع صحيحة. المستند محفوظ.',actionError:'فشل الإجراء. حاول مجدداً.',empty:'لا توجد مستندات.',noMatch:'لا توجد مستندات مطابقة.',template:'قالب',study:'ملاحظات الدراسة',project:'خطة المشروع'}
};
const panel='rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 min-w-0';
const btn='min-h-10 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm disabled:opacity-50';
const primary='min-h-10 px-3 py-2 rounded-xl bg-violet-600 text-white text-sm disabled:opacity-50';
const field='w-full min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-sm';
type Draft={title:string;content:string;fileType:KnowledgeDoc['fileType'];tags:string;originalFileName?:string};
const blank=():Draft=>({title:'',content:'',fileType:'markdown',tags:''});
const templates={
 ug:['# ئۆگىنىش خاتىرىسى\n\n## تېما\n\n## مۇھىم نۇقتىلار\n\n## سوئال ۋە مەنبە\n','# تۈر پىلانى\n\n## نىشان\n\n## ۋەزىپىلەر\n\n## سىناق ۋە نەتىجە\n'],
 en:['# Study notes\n\n## Topic\n\n## Key points\n\n## Questions and sources\n','# Project plan\n\n## Goal\n\n## Tasks\n\n## Tests and results\n'],
 tr:['# Öğrenme notları\n\n## Konu\n\n## Önemli noktalar\n\n## Sorular ve kaynaklar\n','# Proje planı\n\n## Hedef\n\n## Görevler\n\n## Test ve sonuçlar\n'],
 ar:['# ملاحظات الدراسة\n\n## الموضوع\n\n## النقاط المهمة\n\n## الأسئلة والمصادر\n','# خطة المشروع\n\n## الهدف\n\n## المهام\n\n## الاختبارات والنتائج\n']
};
export const KnowledgeBaseView:React.FC<KnowledgeBaseViewProps>=({lang,docs,onAddDoc,onUpdateDoc,onTogglePinDoc,onDeleteDoc})=>{
  const c=ui[lang]||ui.en,t=TRANSLATIONS[lang]||TRANSLATIONS.en;
  const [selectedId,setSelectedId]=useState(docs[0]?.id||'');
  const selected=docs.find(d=>d.id===selectedId)||docs[0];
  const [query,setQuery]=useState(''),[tag,setTag]=useState<string|null>(null);
  const [draft,setDraft]=useState<Draft|null>(null),[editId,setEditId]=useState<string|null>(null);
  const [formError,setFormError]=useState(''),[notice,setNotice]=useState(''),[copyOk,setCopyOk]=useState(false);
  const [deleteId,setDeleteId]=useState<string|null>(null);
  const [question,setQuestion]=useState(''),[searched,setSearched]=useState(false);
  const [evidence,setEvidence]=useState<KnowledgeEvidence[]>([]),[answer,setAnswer]=useState<KnowledgeAnswer|null>(null);
  const [busy,setBusy]=useState<'analysis'|'answer'|null>(null);
  const request=useRef<AbortController|null>(null),fileVersion=useRef(0),copyVersion=useRef(0);
  const session=JSON.stringify([selected?.id,selected?.title,selected?.content,lang]);
  const prevSession=useRef(session);
  const stop=()=>{request.current?.abort();request.current=null;setBusy(null);};
  const resetQuestion=()=>{stop();setQuestion('');setSearched(false);setEvidence([]);setAnswer(null);setNotice('');setCopyOk(false);copyVersion.current++;};
  useEffect(()=>()=>{request.current?.abort();fileVersion.current++;copyVersion.current++;},[]);
  useEffect(()=>{if(prevSession.current!==session){prevSession.current=session;resetQuestion();setDeleteId(null);}},[session]);
  const select=(id:string)=>{resetQuestion();setSelectedId(id);setDeleteId(null);};
  const open=(doc?:KnowledgeDoc)=>{
    fileVersion.current++;setFormError('');setEditId(doc?.id||null);
    setDraft(doc?{title:doc.title,content:doc.content,fileType:doc.fileType,tags:(doc.tags||[]).join(', '),originalFileName:doc.originalFileName}:blank());
  };
  const close=()=>{fileVersion.current++;setDraft(null);setFormError('');};
  const updateDraft=(patch:Partial<Draft>)=>{fileVersion.current++;setFormError('');setDraft(previous=>previous?{...previous,...patch}:previous);};
  const readFile=async(e:React.ChangeEvent<HTMLInputElement>)=>{
    const file=e.target.files?.[0];e.target.value='';if(!file)return;
    const version=++fileVersion.current;setFormError('');
    const type=knowledgeFileType(file.name);
    if(!type||file.size>MAX_KNOWLEDGE_BYTES){setFormError(c.fileError);return;}
    try{
      const content=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(version!==fileVersion.current)return;
      if(!validKnowledgeContent(content,type)){setFormError(type==='json'?c.json:c.fileError);return;}
      setDraft(previous=>previous?{...previous,title:file.name.replace(/\.[^.]+$/,''),content,fileType:type,originalFileName:file.name}:previous);
    }catch{if(version===fileVersion.current)setFormError(c.fileError);}
  };
  const save=(e:React.FormEvent)=>{
    e.preventDefault();if(!draft)return;
    const old=docs.find(d=>d.id===editId);
    // Legacy PDF text can be kept or edited as plain text; no PDF-binary claim.
    const type=draft.fileType==='pdf'?'text':draft.fileType;
    if(!draft.title.trim()||draft.title.length>250||(!validKnowledgeContent(draft.content,type)&&!(draft.content===old?.content&&(type===old.fileType||old.fileType==='pdf'&&type==='text')))){setFormError(type==='json'?c.json:c.invalid);return;}
    const tags=[...new Set(draft.tags.split(/[,،]/).map(x=>x.trim()).filter(Boolean))].slice(0,12).map(x=>x.slice(0,80));
    const info={title:draft.title.trim(),content:draft.content,fileType:type,tags,sizeKb:Number((knowledgeBytes(draft.content)/1024).toFixed(1)),originalFileName:draft.originalFileName};
    const next:KnowledgeDoc=old?{...old,...info}: {id:workspaceItemId('doc'),...info,uploadedAt:localDay(),pinned:false};
    if(old&&(old.title!==next.title||old.content!==next.content)){delete next.summary;delete next.keyInsights;delete next.analyzedChars;}
    const nextDocs=old?docs.map(row=>row.id===old.id?next:row):[next,...docs];
    if(knowledgeBytes(JSON.stringify(nextDocs))>MAX_KNOWLEDGE_COLLECTION_BYTES&&knowledgeBytes(JSON.stringify(nextDocs))>knowledgeBytes(JSON.stringify(docs))){setFormError(c.capacity);return;}
    if(editId){if(!old)return;onUpdateDoc(editId,()=>next);}else onAddDoc(next);
    close();select(next.id);setNotice(c.local);
  };
  const findSources=(e:React.FormEvent)=>{e.preventDefault();stop();setAnswer(null);setNotice('');setSearched(true);setEvidence(selected?retrieveKnowledgeEvidence(selected.content,question):[]);};
  const analyze=async()=>{
    if(!selected||busy)return;
    const doc=selected,excerpt=doc.content.slice(0,ANALYSIS_CHARS);if(!excerpt.trim())return;
    const controller=new AbortController();request.current=controller;setBusy('analysis');setNotice('');
    try{
      const res=await fetch('/api/analyze-doc',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({title:doc.title,content:excerpt,language:lang})});
      if(!res.ok)throw Error('analysis failed');
      const result=validateKnowledgeAnalysis(await res.json(),excerpt.length);if(!result)throw Error('invalid analysis');
      if(controller.signal.aborted||request.current!==controller)return;
      onUpdateDoc(doc.id,old=>old.content!==doc.content||old.title!==doc.title?old:{...old,summary:result.summary,keyInsights:result.insights,tags:[...new Set([...(old.tags||[]),...result.suggestedTags])].slice(0,12),analyzedChars:result.analyzedChars});
    }catch{if(!controller.signal.aborted&&request.current===controller)setNotice(c.failed);}
    finally{if(request.current===controller){request.current=null;setBusy(null);}}
  };
  const ask=async()=>{
    if(!selected||busy||!evidence.length||!question.trim())return;
    const controller=new AbortController();request.current=controller;setBusy('answer');setAnswer(null);setNotice('');
    try{
      const res=await fetch('/api/analyze-doc',{method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({mode:'question',question:question.trim(),evidence,language:lang})});
      if(!res.ok)throw Error('answer failed');const result=validateKnowledgeAnswer(await res.json(),evidence);
      if(!result)throw Error('invalid sources');if(!controller.signal.aborted&&request.current===controller)setAnswer(result);
    }catch{if(!controller.signal.aborted&&request.current===controller)setNotice(c.failed);}
    finally{if(request.current===controller){request.current=null;setBusy(null);}}
  };
  const copyContent=async()=>{
    if(!selected)return;const id=++copyVersion.current;setCopyOk(false);setNotice('');
    try{await navigator.clipboard.writeText(selected.content);if(id===copyVersion.current)setCopyOk(true);}
    catch{if(id===copyVersion.current)setNotice(c.actionError);}
  };
  const download=()=>{
    if(!selected)return;try{
      const url=URL.createObjectURL(new Blob([selected.content],{type:'text/plain;charset=utf-8'}));
      const a=document.createElement('a');a.href=url;a.download=knowledgeFilename(selected);document.body.appendChild(a);
      try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    }catch{setNotice(c.actionError);}
  };
  const tags=[...new Set(docs.flatMap(d=>d.tags||[]))];
  const matching=docs.filter(d=>(!tag||(d.tags||[]).includes(tag))&&knowledgeKey([d.title,d.content,...(d.tags||[])].join(' ')).includes(knowledgeKey(query)))
    .sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned));
  return <div id="knowledge-base-container" className="space-y-4 min-w-0 pb-12">
    <header className={panel+' flex flex-wrap items-center justify-between gap-3'}><div className="min-w-0"><h1 className="font-bold text-xl flex gap-2 items-center"><BookOpen className="shrink-0 text-violet-600"/>{c.title}</h1><p className="text-sm text-slate-500">{c.desc}</p></div><button id="upload-doc-modal-btn" className={primary+' flex gap-2 items-center'} onClick={()=>open()}><UploadCloud size={16}/>{c.add}</button></header>
    <p className="text-xs text-slate-500">{c.privacy}</p>
    {notice&&<p role="status" className="p-3 rounded-xl border border-slate-200 bg-slate-50 dark:bg-slate-800 text-sm">{notice}</p>}
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-w-0">
      <section className={panel+' space-y-3'}>
        <input type="search" aria-label={t.searchKnowledge} placeholder={t.searchKnowledge} value={query} onChange={e=>setQuery(e.target.value)} className={field}/>
        {tags.length>0&&<div className="flex flex-wrap gap-1"><button aria-pressed={tag===null} className={btn+' text-xs'} onClick={()=>setTag(null)}>{c.all}</button>{tags.map(value=><button key={value} aria-pressed={tag===value} className={btn+' text-xs break-all'} onClick={()=>setTag(value)}>#{value}</button>)}</div>}
        <div className="space-y-2 max-h-[580px] overflow-y-auto">
          {matching.map(doc=><button key={doc.id} data-knowledge-doc={doc.id} aria-pressed={selected?.id===doc.id} onClick={()=>select(doc.id)} className={'block text-start w-full p-3 rounded-xl border '+(selected?.id===doc.id?'border-violet-400 bg-violet-50 dark:bg-violet-950/40':'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800')}><p className="font-semibold text-sm break-words" dir="auto">{doc.title} {doc.pinned&&<Pin className="inline w-3 h-3 text-amber-500"/>}</p><p className="text-xs text-slate-500 line-clamp-2" dir="auto">{doc.summary||doc.content}</p><p className="text-xs text-slate-500"><bdi>{doc.fileType} · {doc.sizeKb} KB · {doc.uploadedAt}</bdi></p></button>)}
          {!matching.length&&<p className="text-sm text-slate-500">{docs.length?c.noMatch:c.empty}</p>}
        </div>
      </section>
      <section className={panel+' lg:col-span-2 space-y-4'}>
        {selected?<><div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><h2 dir="auto" className="text-lg font-bold break-words">{selected.title}</h2><bdi className="text-xs text-slate-500">{selected.fileType} · {selected.sizeKb} KB · {selected.uploadedAt}</bdi></div>
          <div className="flex flex-wrap gap-1.5">
            {onTogglePinDoc&&<button title={selected.pinned?c.unpin:c.pin} aria-label={selected.pinned?c.unpin:c.pin} aria-pressed={!!selected.pinned} className={btn+' px-2'} onClick={()=>onTogglePinDoc(selected.id)}><Pin size={16}/></button>}
            <button title={c.edit} aria-label={c.edit} className={btn+' px-2'} onClick={()=>open(selected)}><FileEdit size={16}/></button>
            <button title={c.copy} aria-label={c.copy} className={btn+' px-2'} onClick={copyContent}>{copyOk?<span>{c.copied}</span>:<Copy size={16}/>}</button>
            <button title={c.download} aria-label={c.download} className={btn+' px-2'} onClick={download}><Download size={16}/></button>
            <button title={c.remove} aria-label={c.remove} className={btn+' px-2 text-red-600'} onClick={()=>setDeleteId(selected.id)}><Trash2 size={16}/></button>
          </div></div>
          {deleteId===selected.id&&<div className="flex gap-2 flex-wrap"><button data-confirm-knowledge-delete className="px-3 py-2 rounded-xl text-white bg-red-700" onClick={()=>{const id=selected.id;onDeleteDoc(id);select(docs.find(row=>row.id!==id)?.id||'');}}>{c.confirm}</button><button className={btn} onClick={()=>setDeleteId(null)}>{c.cancel}</button></div>}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3 space-y-2"><h3 className="font-semibold text-sm">{c.content}</h3><pre dir={selected.fileType==='code'||selected.fileType==='json'?'ltr':'auto'} style={{fontFamily:selected.fileType==='code'||selected.fileType==='json'?undefined:'inherit'}} className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-h-72 overflow-auto text-sm">{selected.content}</pre></div>
          <section className="space-y-2 border-t border-slate-100 dark:border-slate-700 pt-3">
            <button data-analyze-knowledge className={btn+' flex gap-2 items-center'} disabled={busy!==null} onClick={analyze}><Sparkles size={16}/>{busy==='analysis'?t.analyzingDocument:c.analysis}</button>
            <p className="text-xs text-slate-500">{c.excerpt}</p>
            {selected.summary?<div className="rounded-xl bg-violet-50 dark:bg-violet-950/30 p-3 space-y-2"><h3 className="font-semibold text-sm">{c.summary}</h3><p className="text-xs text-slate-500">{typeof selected.analyzedChars==='number'?c.scope+' '+selected.analyzedChars+' / '+selected.content.length:c.legacy}</p><p dir="auto" className="text-sm whitespace-pre-wrap break-words">{selected.summary}</p>{!!selected.keyInsights?.length&&<ul className="list-disc ps-5 text-sm">{selected.keyInsights.map((point,i)=><li key={i}>{point}</li>)}</ul>}</div>:<p className="text-sm text-slate-500">{c.noAnalysis}</p>}
          </section>
          <section className="space-y-3 border-t border-slate-100 dark:border-slate-700 pt-3">
            <h3 className="font-semibold">{c.search}</h3>
            <form onSubmit={findSources} className="flex flex-wrap gap-2"><input aria-label={t.askDocQuestion} placeholder={t.askDocQuestion} dir="auto" value={question} maxLength={1000} onChange={e=>{stop();setQuestion(e.target.value);setSearched(false);setEvidence([]);setAnswer(null);setNotice('');}} className={field+' flex-1 min-w-[120px]'}/><button type="submit" className={primary+' flex items-center gap-2'} disabled={!question.trim()}><Search size={16}/>{c.search}</button></form>
            {searched&&!evidence.length&&<p role="status" className="text-sm text-slate-500">{c.noEvidence}</p>}
            {!!evidence.length&&<div data-knowledge-evidence className="space-y-2"><h4 className="font-semibold text-sm">{c.evidence}</h4>{evidence.map(hit=><div key={hit.line} data-source-line={hit.line} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700"><p className="text-xs text-violet-600 dark:text-violet-300">{c.line} <bdi>{hit.line}</bdi> {hit.partial?'('+c.partial+')':''}</p><p dir="auto" className="text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">{hit.text}</p></div>)}<button data-knowledge-ask className={btn+' flex items-center gap-2'} disabled={busy!==null} onClick={ask}><Sparkles size={16}/>{busy==='answer'?'…':c.aiAnswer}</button></div>}
            {answer&&<div data-knowledge-answer className="rounded-xl bg-violet-50 dark:bg-violet-950/30 p-3 space-y-2"><h4 className="font-semibold text-sm">{c.answer}</h4><p dir="auto" className="text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">{answer.insufficient?c.insufficient:answer.answer}</p>{answer.lines.length>0&&<p className="text-xs text-violet-600">{c.line} <bdi>{answer.lines.join(', ')}</bdi></p>}</div>}
          </section>
        </>:<p className="text-sm text-slate-500 py-10 text-center">{c.empty}</p>}
      </section>
    </div>
    {draft&&<div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60"><div role="dialog" aria-modal="true" aria-label={editId?c.edit:c.add} className={panel+' w-full max-w-lg max-h-[90dvh] overflow-y-auto space-y-3'}><h2 className="font-bold">{editId?c.edit:c.add}</h2>
      <p className="text-xs text-slate-500">{c.local}</p>
      {!editId&&<><div className="flex flex-wrap gap-2"><span className="text-xs self-center">{c.template}</span>{[c.study,c.project].map((title,i)=><button key={title} className={btn} onClick={()=>updateDraft({title,content:templates[lang][i],fileType:'markdown',originalFileName:undefined})}>{title}</button>)}</div>
      <label className="block border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-3 cursor-pointer text-sm">{c.file}<p className="text-xs text-slate-500">{c.fileHelp}</p><input data-knowledge-file type="file" accept=".txt,.md,.json,.ts,.tsx,.js,.jsx,.py,.html,.css" onChange={readFile} className="block w-full text-xs mt-2"/></label></>}
      <form className="space-y-3" onSubmit={save}>
        <label className="block text-sm">{c.document}<input aria-label={c.document} required maxLength={250} dir="auto" value={draft.title} onChange={e=>updateDraft({title:e.target.value})} placeholder={lang==='en'?'e.g. Architecture Principles & DB Schema':c.document} className={field}/></label>
        <label className="block text-sm">{c.type}<select aria-label={c.type} value={draft.fileType==='pdf'?'text':draft.fileType} onChange={e=>updateDraft({fileType:e.target.value as KnowledgeDoc['fileType'],originalFileName:undefined})} className={field}><option value="markdown">Markdown (.md)</option><option value="text">TXT</option><option value="code">Code (.ts/.js/.py)</option><option value="json">JSON</option></select></label>
        <label className="block text-sm">{c.content}<textarea aria-label={c.content} rows={6} required dir={draft.fileType==='code'||draft.fileType==='json'?'ltr':'auto'} value={draft.content} onChange={e=>updateDraft({content:e.target.value})} placeholder={lang==='en'?'Paste or write your document content here...':c.content} className={field}/></label>
        <label className="block text-sm">{c.tags}<input aria-label={c.tags} value={draft.tags} onChange={e=>updateDraft({tags:e.target.value})} className={field}/></label>
        {formError&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{formError}</p>}
        <div className="flex gap-2 justify-end"><button type="button" className={btn} onClick={close}>{c.cancel}</button><button type="submit" className={primary}>{c.save}</button></div>
      </form></div></div>}
  </div>;
};
