import { accountStorage, vault } from '../accountVault';
import { commitImageGallery } from '../utils/imageGalleryCommit';
import { workspaceItemId } from '../utils/taskManagement';
import { cropRaster, safeRasterDataUrl } from '../utils/imageCrop';
import { readToolResult, toolFailure } from '../utils/toolResults';
import React, { useState, useEffect, useRef } from 'react';
import {
  Palette,
  Sparkles,
  Download,
  Copy,
  Check,
  RefreshCw,
  Image as ImageIcon,
  Sliders,
  Layers,
  Code2,
  Share2,
  Trash2,
  Maximize2,
  X,
  Compass,
  Zap,
  BookmarkPlus,
  Monitor,
  Smartphone,
  Square,
  RectangleHorizontal,
  RectangleVertical,
} from 'lucide-react';
import { AppLanguage } from '../types';
import { TRANSLATIONS } from '../data/translations';

interface ImageStudioViewProps {
  lang: AppLanguage;
  onSaveToNotes?: (title: string, content: string) => void;
}

interface GeneratedImageItem {
  id: string;
  prompt: string;
  revisedPrompt?: string;
  provider?: string;
  style: string;
  aspectRatio: string;
  imageUrl: string;
  createdAt: string;
}

const STYLE_OPTIONS = [
  { id: 'digital-art', labelUg: 'رەقەملىك سەنئەت', labelEn: 'Digital Art', icon: '🎨', desc: 'Vibrant concept art with dynamic composition' },
  { id: 'photorealistic', labelUg: 'ھەقىقىي سۈرەت', labelEn: 'Photorealistic', icon: '📸', desc: '35mm raw photograph, ultra high-detail lighting' },
  { id: 'logo', labelUg: 'لوگو لايىھىسى (PNG/JPG)', labelEn: 'Logo design (PNG/JPG)', icon: '💎', desc: 'Clean geometric brand identity rendered as a raster image' },
  { id: 'ui-design', labelUg: 'ئەپ ۋە تور لايىھىسى', labelEn: 'UI/UX Mockup', icon: '📱', desc: 'Figma-style modern dashboard or mobile interface' },
  { id: 'anime', labelUg: 'ئانىمې ۋە كارتون', labelEn: 'Anime / Manga', icon: '✨', desc: 'Makoto Shinkai style, vivid cinematic colors' },
  { id: 'watercolor', labelUg: 'سۇ بوياق سەنئىتى', labelEn: 'Watercolor', icon: '🖌️', desc: 'Soft washes, paper texture, delicate gradients' },
  { id: 'cyberpunk', labelUg: 'كەلگۈسى نېئون', labelEn: 'Cyberpunk', icon: '🌆', desc: 'Futuristic dark sci-fi with volumetric glow' },
  { id: 'sketch', labelUg: 'قەلەم سىزمىسى', labelEn: 'Pencil Sketch', icon: '✏️', desc: 'Textured graphite hatching, artistic drawing' },
];

const ASPECT_RATIOS = [
  { id: '1:1', label: '1:1', descUg: 'تۆت تەرەپلىك', descEn: 'Square (Social)', icon: Square },
  { id: '16:9', label: '16:9', descUg: 'توغرىسىغا كەڭ', descEn: 'Landscape (Desktop)', icon: RectangleHorizontal },
  { id: '9:16', label: '9:16', descUg: 'بويىغا ئېگىز', descEn: 'Portrait (Stories/Phone)', icon: RectangleVertical },
  { id: '4:3', label: '4:3', descUg: 'ئۆلچەملىك رەسىم', descEn: 'Standard', icon: Monitor },
];

const INSPIRATION_PROMPTS = [
  {
    titleUg: 'قۇياش پاتقاندىكى تەڭرىتاغ ئورمىنى',
    titleEn: 'Sunset Alpine Forest',
    promptEn: 'Pine forest among tall snowy mountains, golden sunset light, digital art landscape',
    promptUg: 'ئېگىز قارلىق تاغلار ئارىسىدىكى قارىغاي ئورمىنى، قىپقىزىل قۇياش ئالتۇن نۇر چېچىۋاتقان رەقەملىك سەنئەت مەنزىرىسى',
    style: 'digital-art',
    ratio: '16:9',
  },
  {
    titleUg: 'ئەقلىي سۈنئىي ئىدراك لوگوسى',
    titleEn: 'Modern AI Tech Logo',
    promptEn: 'Minimal blue and purple AI brain and network dots, clean tech logo concept on a simple background',
    promptUg: 'زىننەتسىز ئەڭ ئاددىي كۆك ۋە بىنەپشە نۇر چاقناپ تۇرغان مېڭە ۋە كۋانت چېكىتلىرى بىرلەشتۈرۈلگەن يۇقىرى تېخنىكىلىق لوگو لايىھىسى',
    style: 'logo',
    ratio: '1:1',
  },
  {
    titleUg: 'شەخسىي ئىقتىساد ئەپ كۆرۈنمە يۈزى',
    titleEn: 'FinTech Mobile Dashboard UI',
    promptEn: 'Modern mobile finance dashboard concept, refined dark cards, income and expense charts',
    promptUg: 'زامانىۋى يانفون پۇل-مۇئامىلە ئەپ كۆرۈنمە يۈزى (FinTech Mobile App UI)، قاراڭغۇ نەپىس كارتىلار، كىرىم ۋە چىقىم گىرافىكى',
    style: 'ui-design',
    ratio: '9:16',
  },
  {
    titleUg: 'كەلگۈسى ئەقلىي ياردەمچى روبوت',
    titleEn: 'Futuristic Cyber Assistant',
    promptEn: 'Friendly white and chrome cyberpunk assistant robot with expressive glowing eyes and neon lights',
    promptUg: 'مېھىرلىك كۆزلىرى چاقناپ تۇرغان، نېئون نۇرلار بىلەن بېزەلگەن ئاق ۋە خروم مېتاللىق سايپەربانك ياردەمچى روبوت',
    style: 'cyberpunk',
    ratio: '1:1',
  },
];

export const ImageStudioView: React.FC<ImageStudioViewProps> = ({ lang, onSaveToNotes }) => {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const isRTL = lang === 'ug' || lang === 'ar';

  const [enhanceError, setEnhanceError] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('digital-art');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [providerDiagnostic,setProviderDiagnostic]=useState('');
  const [historyError,setHistoryError]=useState(false);
  const [copyError,setCopyError]=useState(false);
  const [storageReady,setStorageReady]=useState(false);
  const storedHistory=useRef<string|null>(null);
  const storageReadable=useRef(false);
  const busy=useRef(false);
  const activeRequest=useRef<AbortController | null>(null);
  const scope=useRef('');
  const currentScope=()=>JSON.stringify([vault().mode(),vault().account()?.username||'']);
  useEffect(()=>()=>activeRequest.current?.abort(),[]);

  const [isEnhancing, setIsEnhancing] = useState(false);
  const [currentImage, setCurrentImage] = useState<GeneratedImageItem | null>(null);
  const [history, setHistory] = useState<GeneratedImageItem[]>([]);
  const [copied, setCopied] = useState<string|null>(null);
  const [suggestion,setSuggestion]=useState<{en:string;ug:string}|null>(null);
  const [originalPrompt,setOriginalPrompt]=useState<string|null>(null);
  const [unsaved,setUnsaved]=useState<GeneratedImageItem[]>([]);
  const [saving,setSaving]=useState(false);
  const [galleryQuery,setGalleryQuery]=useState('');
  const [galleryStyle,setGalleryStyle]=useState('all');
  const [size,setSize]=useState<{id:string;width:number;height:number}|null>(null);
  const [notice,setNotice]=useState('');
  const [fallbackImage,setFallbackImage]=useState<GeneratedImageItem|null>(null);
  const [locked,setLocked]=useState(false);
  const savingRef=useRef(false), mounted=useRef(true), copiedVersion=useRef(0);
  const copyTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const previewRef=useRef<HTMLDivElement|null>(null);
  const c={
    ug:{privacy:'رەسىم تەلىپى Cloudflare غا، تەسۋىرنى ياخشىلاش تەلىپى Gemini غا يوللىنىدۇ. مەخپىي ئۇچۇر يوللىماڭ.',suggestion:'AI تەسۋىر تەكلىپى (تېخى قوللىنىلمىدى)',apply:'ئىنگلىزچە تەكلىپنى ئىشلىتىش',undo:'ئەسلى تەسۋىرگە قايتىش',discard:'بىكار قىلىش',cancel:'توختىتىش',cancelled:'تەييارلاشنى كۈتۈش توختىتىلدى؛ مۇلازىمېتىردىكى ئىجرا باشلانغان بولۇشى مۇمكىن.',notSaved:'تېخى ساقلانمىدى',retry:'قايتا ساقلاش',saving:'ساقلىنىۋاتىدۇ…',saved:'ساقلاندى',uncertain:'ساقلاش ھالىتىنى جەزملەشتۈرگىلى بولمىدى. يېڭى رەسىملەرنى چۈشۈرۈۋېلىپ ئاندىن بەتنى يېڭىلاڭ.',search:'رەسىم تەسۋىرىنى ئىزدەش',all:'بارلىق ئۇسلۇبلار',noMatch:'ماس رەسىم تېپىلمىدى.',reuse:'تەسۋىرنى قايتا ئىشلىتىش',raw:'ئەسلى رەسىم كەلدى، نىسبەتنى كېسىش مەغلۇپ بولدى. ئەسلى رەسىمنى چۈشۈرۈڭ.',note:'تەلەپنى خاتىرىگە قوشتى.',error:'چۈشۈرۈش مەغلۇپ بولدى.'},
    en:{privacy:'Generation sends the prompt to Cloudflare; enhancement sends it to Gemini. Avoid private information.',suggestion:'AI prompt suggestion (not applied)',apply:'Use English suggestion',undo:'Restore original prompt',discard:'Dismiss',cancel:'Cancel waiting',cancelled:'Stopped waiting. The provider may already have processed the request.',notSaved:'Not saved',retry:'Retry save',saving:'Saving…',saved:'Saved',uncertain:'Gallery save status is uncertain. Download new images before refreshing.',search:'Search image prompts',all:'All styles',noMatch:'No matching images.',reuse:'Reuse prompt',raw:'The source image arrived, but cropping failed. Download the original.',note:'Prompt added to Notes.',error:'Download failed.'},
    tr:{privacy:'Üretim istemi Cloudflare’a, geliştirme Gemini’ye gider. Gizli bilgi göndermeyin.',suggestion:'AI istem önerisi (uygulanmadı)',apply:'İngilizce öneriyi kullan',undo:'İlk istemi geri yükle',discard:'Kapat',cancel:'Beklemeyi iptal et',cancelled:'Bekleme durduruldu; sağlayıcı işlemiş olabilir.',notSaved:'Kaydedilmedi',retry:'Tekrar kaydet',saving:'Kaydediliyor…',saved:'Kaydedildi',uncertain:'Kayıt durumu belirsiz. Yenilemeden önce yeni görselleri indirin.',search:'Görsel istemlerini ara',all:'Tüm stiller',noMatch:'Eşleşen görsel yok.',reuse:'İstemi yeniden kullan',raw:'Kaynak görsel geldi fakat kırpma başarısız. Orijinali indirin.',note:'İstem Notlar’a eklendi.',error:'İndirme başarısız.'},
    ar:{privacy:'يرسل التوليد الوصف إلى Cloudflare، والتحسين إلى Gemini. تجنب المعلومات السرية.',suggestion:'اقتراح وصف AI (لم يطبق)',apply:'استخدام الاقتراح الإنجليزي',undo:'استعادة الوصف الأصلي',discard:'إغلاق',cancel:'إلغاء الانتظار',cancelled:'توقف الانتظار؛ قد يكون المزود عالج الطلب.',notSaved:'غير محفوظ',retry:'إعادة الحفظ',saving:'جارٍ الحفظ…',saved:'محفوظ',uncertain:'حالة الحفظ غير مؤكدة. نزّل الصور الجديدة قبل التحديث.',search:'بحث أوصاف الصور',all:'كل الأنماط',noMatch:'لا توجد صور مطابقة.',reuse:'إعادة استخدام الوصف',raw:'وصلت الصورة الأصلية لكن القص فشل. نزّل الأصل.',note:'أضيف الوصف إلى الملاحظات.',error:'تعذر التنزيل.'}
  }[lang];
  const changePrompt=(value:string)=>{setPrompt(value);setSuggestion(null);setOriginalPrompt(null);setEnhanceError(false);};
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;copiedVersion.current++;clearTimeout(copyTimer.current);};},[]);

  const [zoomImage, setZoomImage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'generate' | 'gallery'>('generate');
  const working=isGenerating||isEnhancing||saving;
  useEffect(()=>{setCopied(null);copiedVersion.current++;},[currentImage?.id]);
  useEffect(()=>{setSuggestion(null);},[selectedStyle,lang]);
  useEffect(()=>{if(!unsaved.length&&!fallbackImage)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[unsaved.length,fallbackImage]);

  // Keep the existing gallery key for compatibility. Never evict old images
  // silently and never overwrite a corrupt or independently modified gallery.
  useEffect(() => {
    try {
      scope.current=currentScope();
      const saved = accountStorage.getItem('ai_smart_image_history');
      storedHistory.current=saved;
      const parsed=saved===null?[]:JSON.parse(saved);
      if(!Array.isArray(parsed)||new Set(parsed.map(item=>item?.id)).size!==parsed.length||!parsed.every(item=>item&&typeof item.id==='string'&&typeof item.prompt==='string'&&typeof item.style==='string'&&typeof item.aspectRatio==='string'&&typeof item.createdAt==='string'&&typeof item.imageUrl==='string'))throw Error('Invalid gallery');
      setHistory(parsed);
      setCurrentImage(parsed[0]||null);
      storageReadable.current=true;
    } catch {
      setHistoryError(true);
    } finally {
      setStorageReady(true);
    }
  }, []);

  const saveHistory=async(items:GeneratedImageItem[]):Promise<boolean>=>{
    if(savingRef.current||locked)return false;
    if(!storageReadable.current){setHistoryError(true);return false;}
    savingRef.current=true;setSaving(true);
    const serialized=JSON.stringify(items);
    try{
      const result=await commitImageGallery({getItem:key=>accountStorage.getItem(key),setItem:(key,value)=>accountStorage.setItem(key,value),removeItem:key=>accountStorage.removeItem(key),flush:()=>vault().flush(),scope:currentScope},scope.current,storedHistory.current,serialized);
      if(!mounted.current||currentScope()!==scope.current)return false;
      if(result==='saved'){storedHistory.current=serialized;setHistory(items);setHistoryError(false);setNotice(c.saved);return true;}
      if(result==='uncertain'||result==='conflict'){setLocked(true);setNotice(result==='uncertain'?c.uncertain:'');}
      setHistoryError(true);return false;
    }catch{if(mounted.current){setHistoryError(true);setLocked(true);setNotice(c.uncertain);}return false;}
    finally{savingRef.current=false;if(mounted.current)setSaving(false);}
  };
  const retrySave=async(item:GeneratedImageItem)=>{
    if(busy.current||savingRef.current||locked)return;
    if(await saveHistory([item,...history.filter(old=>old.id!==item.id)]))setUnsaved(previous=>previous.filter(old=>old.id!==item.id));
  };
  const cancelRequest=()=>{if(savingRef.current)return;activeRequest.current?.abort();setNotice(c.cancelled);};
  const reuse=(item:GeneratedImageItem)=>{
    if(working)return;
    changePrompt(item.prompt);if(STYLE_OPTIONS.some(style=>style.id===item.style))setSelectedStyle(item.style);
    if(ASPECT_RATIOS.some(ratio=>ratio.id===item.aspectRatio))setAspectRatio(item.aspectRatio);
    setCurrentImage(item);setActiveTab('generate');
  };
  const allImages=[...unsaved.filter(item=>!history.some(saved=>saved.id===item.id)),...history];
  const visibleImages=allImages.filter(item=>(galleryStyle==='all'||item.style===galleryStyle)&&[item.prompt,item.revisedPrompt||'',item.style,item.aspectRatio].join(' ').normalize('NFKC').replace(/\u0640/g,'').toLowerCase().includes(galleryQuery.normalize('NFKC').replace(/\u0640/g,'').toLowerCase().trim()));

  const handleEnhancePrompt = async () => {
    if (!prompt.trim() || busy.current || savingRef.current || !storageReady) return;
    busy.current=true;
    const request=new AbortController(); activeRequest.current=request;
    setEnhanceError(false);setSuggestion(null);setNotice(''); setIsEnhancing(true);
    try {
      const res = await fetch('/api/image/enhance-prompt', {
        signal: request.signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          style: selectedStyle,
          language: lang,
        }),
      });
      const data = await readToolResult(res, 'image/enhance-prompt');
      if (request.signal.aborted || currentScope()!==scope.current) return;
      if(typeof data.enhancedPromptEn==='string'&&typeof data.enhancedPromptUg==='string'&&data.enhancedPromptEn.length<=1800&&data.enhancedPromptUg.length<=1800)setSuggestion({en:data.enhancedPromptEn,ug:data.enhancedPromptUg});
      else throw Error('Invalid prompt suggestion');
    } catch (e) {
      if (!request.signal.aborted) setEnhanceError(true);
    } finally {
      if(activeRequest.current===request) { activeRequest.current=null; busy.current=false; setIsEnhancing(false); }
    }
  };

  const handleGenerate = async (customPrompt?: string, customStyle?: string, customRatio?: string) => {
    const textToGen = (customPrompt || prompt).trim();
    if (!textToGen || busy.current || savingRef.current || !storageReady) return;

    const styleToUse = customStyle || selectedStyle;
    const ratioToUse = customRatio || aspectRatio;

    setGenerationError(null);setProviderDiagnostic('');setNotice('');setFallbackImage(null);
    if(textToGen.length>1800){setGenerationError("image_invalid_request");return;}
    busy.current=true;
    const request=new AbortController(); activeRequest.current=request;
    setIsGenerating(true);
    try {
      const res = await fetch('/api/image/generate', {
        signal: request.signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: textToGen,
          style: styleToUse,
          aspectRatio: ratioToUse,
          language: lang,
        }),
      });

      const data = await res.json();
      if (request.signal.aborted || currentScope()!==scope.current) return;
      if (res.ok && data.success === true && data.provider === "cloudflare-flux" && data.prompt===textToGen && data.style===styleToUse && data.requestedAspectRatio===ratioToUse && safeRasterDataUrl(data.imageUrl)) {
        let framedImage: string;
        try {framedImage=await cropRaster(data.imageUrl,ratioToUse);} catch {if(!request.signal.aborted&&currentScope()===scope.current){setFallbackImage({id:workspaceItemId('img'),prompt:textToGen,style:styleToUse,aspectRatio:'original',imageUrl:data.imageUrl,createdAt:new Date().toISOString()});setGenerationError("image_invalid_response");}return;}
        if (request.signal.aborted || currentScope()!==scope.current) return;
        const newItem: GeneratedImageItem = {
          id:workspaceItemId('img'),
          prompt:textToGen,
          revisedPrompt: typeof data.revisedPrompt==='string'&&data.revisedPrompt.length<=1800 ? data.revisedPrompt : undefined,
          style:styleToUse,
          aspectRatio: ratioToUse,
          imageUrl: framedImage,
          provider: "cloudflare-flux",
          createdAt:new Date().toISOString(),
        };

        setCurrentImage(newItem);
        const updated = [newItem, ...history.filter((h) => h.id !== newItem.id)];
        if(!await saveHistory(updated)&&mounted.current&&currentScope()===scope.current)setUnsaved(previous=>[newItem,...previous]);
      } else {
        setGenerationError(res.status===429?"image_quota":typeof data.code==="string"?data.code:"image_provider_error");
        if(Number.isInteger(data.providerStatus)&&data.providerStatus>=400&&data.providerStatus<=599)setProviderDiagnostic("Cloudflare HTTP "+data.providerStatus+(Number.isInteger(data.providerCode)&&data.providerCode>=100&&data.providerCode<=999999?" · "+data.providerCode:""));
      }
    } catch (e) {
      if(!request.signal.aborted) setGenerationError("image_provider_error");
    } finally {
      if(activeRequest.current===request) { activeRequest.current=null; busy.current=false; setIsGenerating(false); }
    }
  };

  const handleDownload=(item:GeneratedImageItem)=>{
    if(!safeRasterDataUrl(item.imageUrl)){setNotice(c.error);return;}
    try{const a=document.createElement('a');a.href=item.imageUrl;
      const ext=item.imageUrl.match(/^data:image\/(png|jpeg|webp);base64,/i)?.[1]||'png';
      a.download='smart-ai-'+item.style.replace(/[^a-z0-9_-]/gi,'-')+'-'+Date.now()+'.'+(ext==='jpeg'?'jpg':ext);
      document.body.appendChild(a);try{a.click();}finally{a.remove();}
    }catch{setNotice(c.error);}
  };
  const handleCopyPrompt=async(text:string,id:string)=>{
    const version=++copiedVersion.current;clearTimeout(copyTimer.current);setCopyError(false);setCopied(null);
    try{await navigator.clipboard.writeText(text);if(version!==copiedVersion.current)return;setCopied(id);copyTimer.current=setTimeout(()=>{if(version===copiedVersion.current)setCopied(null);},2000);}
    catch{if(version===copiedVersion.current)setCopyError(true);}
  };
  const handleDeleteItem=async(id:string,e:React.MouseEvent)=>{
    e.stopPropagation();
    if(busy.current||savingRef.current||!window.confirm(lang==='ug'?'بۇ رەسىمنى ئامباردىن ئۆچۈرەمسىز؟':'Delete this image from the gallery?'))return;
    if(unsaved.some(item=>item.id===id)){setUnsaved(previous=>previous.filter(item=>item.id!==id));if(currentImage?.id===id)setCurrentImage(history[0]||unsaved.find(item=>item.id!==id)||null);return;}
    const updated=history.filter(item=>item.id!==id);
    if(!await saveHistory(updated))return;
    if(currentImage?.id===id)setCurrentImage(updated[0]||unsaved[0]||null);
  };
  return (
    <div id="image-studio-container" className={`p-1 sm:p-3 lg:p-4 max-w-7xl mx-auto space-y-4 min-w-0 ${isRTL ? 'rtl' : 'ltr'}`}>
      {historyError && <p role="alert" className="text-sm text-amber-700 bg-amber-50 p-3 rounded-lg">{lang==='ug'?'ئامبارنى ئوقۇش ياكى ساقلاش مۇمكىن بولمىدى. يېڭى رەسىملەرنى چۈشۈرۈۋېلىڭ؛ ساقلىنىش ھالىتىنى تەكشۈرۈڭ.':'Gallery could not be read or saved. Download any new images before leaving; check the storage status.'}</p>}
      {copyError && <p role="alert" className="text-sm text-red-700 bg-red-50 p-3 rounded-lg">{lang==='ug'?'كۆچۈرۈش مۇمكىن بولمىدى. خەتنى قولدا تاللاپ كۆچۈرۈڭ.':'Could not copy. Select and copy the text manually.'}</p>}
      {enhanceError && <p role="alert" className="text-red-700 bg-red-50 rounded-lg p-3">{toolFailure[lang]}</p>}
      {notice&&<p role="status" className="text-sm text-slate-600 dark:text-slate-300">{notice}</p>}
      <p className="text-xs text-slate-500">{c.privacy}</p>
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-900 via-purple-900 to-slate-950 p-6 md:p-8 text-white shadow-2xl border border-indigo-700/30">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-medium text-indigo-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>{lang === 'ug' ? 'كۆپ ۋاسىتىلىك كۆرۈنمە يۈز ۋە رەسىم سېخى' : 'Multimodal AI Vision & Image Studio'}</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              {lang === 'ug' ? '🎨 سۈنئىي ئىدراك رەسىم ۋە لوگو ستۇدىيىسى' : '🎨 AI Image, Logo & UI Design Studio'}
            </h1>
            <p className="text-sm text-indigo-200/90 max-w-2xl">
              {lang === 'ug'
                ? 'ئۇيغۇرچە ۋە باشقا تىللاردىكى تەسۋىرلەرنى نەپىس رەسىم، لوگو رەسىمى (PNG/JPG) ۋە ئەپ/تور كۆرۈنمە يۈزىنىڭ لايىھە تەسۋىرىنى ھاسىل قىلىڭ.'
                : 'Turn your text prompts into artistic images, raster logos (PNG/JPG), and UI design concept images.'}
            </p>
          </div>

          {/* Quick Stats / History Switcher */}
          <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md p-1.5 rounded-2xl border border-white/10">
            <button
              aria-pressed={activeTab==='generate'} onClick={() => setActiveTab('generate')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'generate'
                  ? 'bg-white text-indigo-950 shadow-md'
                  : 'text-indigo-100 hover:bg-white/10'
              }`}
            >
              <Palette className="w-4 h-4" />
              <span>{lang === 'ug' ? 'ئىجاد قىلىش' : 'Create'}</span>
            </button>
            <button
              aria-pressed={activeTab==='gallery'} onClick={() => setActiveTab('gallery')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'gallery'
                  ? 'bg-white text-indigo-950 shadow-md'
                  : 'text-indigo-100 hover:bg-white/10'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>
                {lang === 'ug' ? 'ئامبار' : 'Gallery'} ({history.length}) {unsaved.length>0&&<span className="text-amber-300">+{unsaved.length} {c.notSaved}</span>}
              </span>
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'generate' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Prompt Studio Controls (5 cols) */}
          <div className="contents lg:block min-w-0 lg:col-span-5 lg:space-y-4">
            <div className="order-1 lg:order-none p-4 md:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              {/* Prompt Input */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                    <Palette className="w-4 h-4 text-indigo-500" />
                    <span>{lang === 'ug' ? 'رەسىم ياكى لوگو تەسۋىرى' : 'Prompt Description'}</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleEnhancePrompt}
                    disabled={!prompt.trim() || working || !storageReady}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 transition-colors disabled:opacity-40"
                    title={lang === 'ug' ? 'تەسۋىرنى پەننىي ۋە كىنوچىلىق دەرىجىسىدە كېڭەيتىش' : 'Enrich prompt with cinematic lighting & tags'}
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${isEnhancing ? 'animate-spin' : ''}`} />
                    <span>{isEnhancing ? (lang === 'ug' ? 'ئەلالاشتۇرۇۋاتىدۇ...' : 'Enhancing...') : (lang === 'ug' ? '✨ سۈپىتىنى ئاشۇرۇش' : '✨ Enhance')}</span>
                  </button>
                </div>

                <div className="relative">
                  <textarea
                    value={prompt}
                    disabled={working}
                    dir="auto"
                    onChange={(e) => changePrompt(e.target.value)}
                    rows={4}
                    maxLength={1800}
                    placeholder={
                      lang === 'ug'
                        ? 'مەسىلەن: تەڭرىتاغ چوققىسى، ئالتۇن كۈز، قۇياش نۇرىدا جۇلالانغان كۆل ۋە يېشىل قارىغاي دەرەخلىرى...'
                        : 'Describe the scene, logo, or UI mockup in vivid detail...'
                    }
                    className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 resize-none"
                  />
                  {prompt && (
                    <button
                      type="button"
                      disabled={working}
                      aria-label={lang==='ug'?'تەلەپنى تازىلاش':'Clear prompt'}
                      onClick={() => changePrompt('')}
                      className="absolute top-2.5 right-2.5 p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {suggestion&&<section data-image-suggestion className="rounded-xl border border-indigo-200 p-3 space-y-2">
              <p className="text-xs font-semibold">{c.suggestion}</p>{lang==='ug'&&<p dir="rtl" className="text-sm break-words">{suggestion.ug}</p>}<p dir="ltr" className="text-sm break-words">{suggestion.en}</p>
              <div className="flex flex-wrap gap-2"><button data-image-suggestion-apply className="px-3 py-2 rounded-xl bg-indigo-600 text-white" onClick={()=>{setOriginalPrompt(prompt);setPrompt(suggestion.en);setSuggestion(null);}}>{c.apply}</button><button className="px-3 py-2 rounded-xl border" onClick={()=>setSuggestion(null)}>{c.discard}</button></div>
            </section>}
            {originalPrompt!==null&&<button data-image-prompt-undo className="text-xs underline" onClick={()=>changePrompt(originalPrompt)} disabled={working}>{c.undo}</button>}
              {/* Style Grid */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-purple-500" />
                  <span>{lang === 'ug' ? 'سەنئەت ۋە تېخنىكا ئۇسلۇبى' : 'Artistic & Technical Style'}</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {STYLE_OPTIONS.map((style) => (
                    <button
                      key={style.id}
                      type="button"
                      disabled={working}
                      title={style.labelEn} aria-pressed={selectedStyle===style.id}
                      onClick={() => {setSelectedStyle(style.id);setSuggestion(null);}}
                      className={`p-2.5 rounded-2xl text-start transition-all border flex items-center gap-2.5 ${
                        selectedStyle === style.id
                          ? 'bg-indigo-50/80 dark:bg-indigo-950/60 border-indigo-500 dark:border-indigo-500 shadow-sm'
                          : 'bg-slate-50/50 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span className="text-lg">{style.icon}</span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 break-words">
                          {lang === 'ug' ? style.labelUg : style.labelEn}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Aspect Ratio Selector */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-500" />
                  <span>{lang === 'ug' ? 'رەسىم نىسبىتى' : 'Aspect Ratio'}</span>
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {ASPECT_RATIOS.map((ratio) => {
                    const IconComp = ratio.icon;
                    return (
                      <button
                        key={ratio.id}
                        type="button"
                        disabled={working}
                        aria-pressed={aspectRatio===ratio.id}
                        onClick={() => setAspectRatio(ratio.id)}
                        className={`p-2 rounded-2xl flex flex-col items-center justify-center gap-1 border transition-all ${
                          aspectRatio === ratio.id
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                            : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        <IconComp className="w-4 h-4" />
                        <span className="text-xs font-mono font-bold">{ratio.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Generate Button */}
              <button
                type="button"
                onClick={() => handleGenerate()}
                disabled={!prompt.trim() || working || !storageReady}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white font-bold text-sm shadow-xl shadow-indigo-600/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{lang === 'ug' ? 'تەلەپ تەييارلىنىۋاتىدۇ ۋە رەسىم سىزىلىۋاتىدۇ...' : 'Preparing prompt and rendering...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>{lang === 'ug' ? 'رەسىمنى سىزىش' : '🎨 Render Artwork Now'}</span>
                  </>
                )}
              </button>
              {(isGenerating||isEnhancing)&&!saving&&<button data-image-cancel className="px-3 py-2 rounded-xl border" onClick={cancelRequest}>{c.cancel}</button>}
              <p className="text-xs text-slate-500 dark:text-slate-400">{lang==='ug'?'FLUX · Cloudflare ھەقسىز پىلانى. ئۇيغۇرچە تەلەپ Cloudflare دا ئىنگلىزچىغا تەرجىمە قىلىنىپ رەسىم سىزىلىدۇ؛ نىسبەت تور كۆرگۈچتە كېسىپ تەڭشىلىدۇ.':'FLUX · Cloudflare Free plan. Arabic-script prompts are translated to English by Cloudflare before generation; the chosen ratio is applied by browser cropping.'}</p>
              {generationError && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
                {generationError==='image_not_configured' ? (lang==='ug'?'ھەقسىز رەسىم مۇلازىمىتى تېخى ئۇلانمىدى.':'Free image service has not been configured yet.')
                  : generationError==='image_quota' ? (lang==='ug'?'ھەقسىز چەككە يەتتى ياكى مۇلازىمەت ئالدىراش. كېيىن قايتا سىناڭ.':'Free quota reached or provider busy. Try again later.')
                  : generationError==='image_provider_access' ? (lang==='ug'?'Cloudflare رۇخسىتىنى تەكشۈرۈش كېرەك.':'Cloudflare access needs checking.')
                  : generationError==='image_translation_failed' ? (lang==='ug'?'تەلەپنى ئىنگلىزچىغا تەرجىمە قىلىش مۇۋەپپەقىيەتلىك بولمىدى. رەسىم سىزىلمىدى. قايتا سىناڭ ياكى ئىنگلىزچە تەلەپ كىرگۈزۈڭ.':'Could not translate the prompt. No image was generated. Try again or enter an English description.')
                  : generationError==='image_invalid_request' ? (lang==='ug'?'تەلەپنى 1800 ھەرپ ئىچىدە قايتا يېزىڭ.':'Enter a prompt of at most 1800 characters.')
                  : generationError==='image_timeout' ? (lang==='ug'?'رەسىم تەييارلاش ۋاقتى ئېشىپ كەتتى.':'Image request timed out.')
                  : generationError==='image_invalid_response'&&fallbackImage?c.raw : lang==='ug'?'رەسىم ھاسىل بولمىدى. سەل تۇرۇپ قايتا سىناڭ.':'No image was generated. Try again shortly.'}
              </p>}

              {providerDiagnostic&&<p className="text-xs text-slate-500" dir="ltr">{providerDiagnostic}</p>}
              {currentImage&&<button className="lg:hidden px-3 py-2 rounded-xl border text-xs" onClick={()=>previewRef.current?.scrollIntoView({block:'start',behavior:'smooth'})}>{lang==='ug'?'رەسىمنى كۆرۈش':'View result'}</button>}
              {fallbackImage&&<button className="px-3 py-2 rounded-xl border" onClick={()=>handleDownload(fallbackImage)}>{lang==='ug'?'ئەسلى رەسىمنى چۈشۈرۈش':'Download original'}</button>}
            </div>

            {/* Inspiration presets */}
            <div className="order-3 lg:order-none p-4 rounded-3xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                <Compass className="w-4 h-4 text-amber-500" />
                <span>{lang === 'ug' ? '💡 تەييار تۈر ئۈلگىلىرى ۋە ئىلھاملار' : '💡 Inspiration & Quick Prompts'}</span>
              </div>
              <div className="space-y-2">
                {INSPIRATION_PROMPTS.map((item, idx) => (
                  <button
                    key={idx}
                    disabled={working}
                    type="button"
                    onClick={() => {
                      changePrompt(lang==='ug'?item.promptUg:item.promptEn);
                      setSelectedStyle(item.style);
                      setAspectRatio(item.ratio);
                    }}
                    className="w-full p-2.5 rounded-2xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800/80 hover:border-indigo-500 text-start transition-all flex items-center justify-between group"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600">
                        {lang === 'ug' ? item.titleUg : item.titleEn}
                      </p>
                      <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{lang==='ug'?item.promptUg:item.promptEn}</p>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                      {item.style}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Display Canvas & Vector Studio (7 cols) */}
          <div ref={previewRef} className="order-2 lg:order-none min-w-0 lg:col-span-7 space-y-4 scroll-mt-20">
            <div className="p-5 md:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 min-h-[580px] flex flex-col">
              {currentImage ? (
                <>
                  {/* Canvas Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/50">
                        {STYLE_OPTIONS.find((s) => s.id === currentImage.style)?.[lang==='ug'?'labelUg':'labelEn'] || currentImage.style}
                      </span>
                      <span className="text-xs font-mono text-slate-400">{currentImage.aspectRatio}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleCopyPrompt(currentImage.prompt,'original')}
                        className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title={lang === 'ug' ? 'تەسۋىرنى كۆچۈرۈۋېلىش' : 'Copy prompt'}
                      >
                        {copied==='original' ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                      </button>

                      {onSaveToNotes && (
                        <button
                          onClick={() => {
                            onSaveToNotes(
                              `AI Image: ${currentImage.prompt.slice(0, 30)}`,
                              `Prompt: ${currentImage.prompt}\nStyle: ${currentImage.style}\nRatio: ${currentImage.aspectRatio}${currentImage.revisedPrompt?'\nEnglish prompt: '+currentImage.revisedPrompt:''}`
                            );setNotice(c.note);
                          }}
                          className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title={lang === 'ug' ? 'تەلەپنى خاتىرىگە ساقلاش' : 'Save prompt to Notes'}
                        >
                          <BookmarkPlus className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        disabled={!safeRasterDataUrl(currentImage.imageUrl)}
                        onClick={() => setZoomImage(currentImage.imageUrl)}
                        className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title={lang === 'ug' ? 'چوڭايتىپ كۆرۈش' : 'Zoom image'}
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>

                      <button
                        disabled={!safeRasterDataUrl(currentImage.imageUrl)}
                        onClick={() => handleDownload(currentImage)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{lang === 'ug' ? 'چۈشۈرۈۋېلىش' : 'Download'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Artwork Preview Area */}
                  <div className="flex-1 flex flex-col items-center justify-center bg-slate-950 rounded-2xl p-4 overflow-hidden relative group min-h-[360px]">
                    {safeRasterDataUrl(currentImage.imageUrl) ? <img
                      key={currentImage.id} src={currentImage.imageUrl}
                      alt={currentImage.prompt}
                      className="max-h-[460px] w-auto max-w-full rounded-xl object-contain shadow-2xl transition-transform duration-300 group-hover:scale-[1.01]"
                      onLoad={e=>setSize({id:currentImage.id,width:e.currentTarget.naturalWidth,height:e.currentTarget.naturalHeight})}
                    /> : <p className="text-sm text-white">{lang==='ug'?'بۇرۇنقى رەسىم مەنبەسىنى بىخەتەر كۆرسەتكىلى بولمايدۇ؛ خاتىرە ساقلانغان.':'Legacy image source cannot be displayed safely; its gallery record is preserved.'}</p>}


                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {size?.id===currentImage.id&&<bdi data-image-dimensions>{size.width} × {size.height} px</bdi>}
                    {unsaved.some(item=>item.id===currentImage.id)&&<span className="text-amber-700">{c.notSaved}</span>}
                    {unsaved.some(item=>item.id===currentImage.id)&&<button className="px-3 py-2 rounded-xl border" disabled={working||locked} onClick={()=>retrySave(currentImage)}>{c.retry}</button>}
                    <button className="px-3 py-2 rounded-xl border" disabled={working} onClick={()=>reuse(currentImage)}>{c.reuse}</button>
                  </div>
                  <p dir="auto" className="text-xs text-slate-600 dark:text-slate-400 break-words whitespace-pre-wrap">{currentImage.prompt}</p>
                  {currentImage.revisedPrompt && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{lang==='ug'?'FLUX قا يوللانغان ئىنگلىزچە تەلەپ':'English prompt sent to FLUX'}</span>
                        <button type="button" onClick={()=>handleCopyPrompt(currentImage.revisedPrompt!,'english')} title={lang==='ug'?'ئىنگلىزچە تەلەپنى كۆچۈرۈش':'Copy English prompt'} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">{copied==='english'?<Check className="w-4 h-4 text-emerald-500"/>:<Copy className="w-4 h-4"/>}</button>
                      </div>
                      <p dir="ltr" className="text-left text-xs text-slate-600 dark:text-slate-400 break-words whitespace-pre-wrap">{currentImage.revisedPrompt}</p>
                    </div>
                  )}

                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-4 text-slate-400">
                  <div className="w-20 h-20 rounded-3xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500 flex items-center justify-center">
                    <Palette className="w-10 h-10" />
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
                      {lang === 'ug' ? 'سەنئەت ئىجادىيىتىنى باشلاڭ' : 'Ready to Create Artworks'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {lang === 'ug'
                        ? 'سول تەرەپكە تەسۋىرنى يېزىپ «رەسىمنى سىزىش» نى بېسىڭ ياكى تەييار ئۈلگىلەردىن بىرنى تاللاڭ.'
                        : 'Type your prompt on the left and click "Render Artwork Now" to generate high-resolution visuals.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Gallery View Tab */}
      {activeTab === 'gallery' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-indigo-500" />
              <span>{lang === 'ug' ? 'ھاسىللانغان رەسىم ۋە لوگولار ئامبىرى' : 'Rendered Artworks Gallery'}</span>
            </h2>
            {history.length > 0 && (
              <button
                disabled={working||locked}
                onClick={async() => {
                  if(busy.current||savingRef.current||!window.confirm(lang==='ug'?'ئامباردىكى بارلىق ساقلانغان رەسىملەرنى ئۆچۈرەمسىز؟':'Delete all saved images from the gallery? Unsaved previews will remain.'))return;
                  if(await saveHistory([]))setCurrentImage(unsaved[0]||null);
                }}
                className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1 font-bold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{lang === 'ug' ? 'ئامبارنى تازىلاش' : 'Clear Gallery'}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <input type="search" value={galleryQuery} onChange={e=>setGalleryQuery(e.target.value)} placeholder={c.search} aria-label={c.search} className="min-w-0 flex-1 rounded-xl border p-2 bg-transparent"/>
            <select aria-label={c.all} value={galleryStyle} onChange={e=>setGalleryStyle(e.target.value)} className="max-w-full rounded-xl border p-2 bg-transparent"><option value="all">{c.all}</option>{STYLE_OPTIONS.map(style=><option key={style.id} value={style.id}>{lang==='ug'?style.labelUg:style.labelEn}</option>)}</select>
          </div>
          {saving&&<p role="status">{c.saving}</p>}
          {allImages.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
              <p className="text-sm text-slate-500">{lang === 'ug' ? 'تېخى ھېچقانداق رەسىم ھاسىللانمىدى.' : 'No images generated yet.'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {visibleImages.map((item) => (
                <div
                  key={item.id} data-gallery-item={item.id}
                  onClick={() => {
                    setCurrentImage(item);
                    setActiveTab('generate');
                  }}
                  className="group relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 hover:border-indigo-500 cursor-pointer shadow-md transition-all flex flex-col"
                >
                  <button type="button" aria-label={item.prompt} onClick={()=>{setCurrentImage(item);setActiveTab('generate');}} className="aspect-square w-full overflow-hidden bg-black flex items-center justify-center">
                    {safeRasterDataUrl(item.imageUrl) ? <img
                      src={item.imageUrl}
                      alt={item.prompt}
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                    /> : <span className="text-xs text-white">{lang==='ug'?'بۇرۇنقى رەسىم خاتىرىسى':'Legacy image record'}</span>}
                  </button>
                  <div className="p-3 bg-white dark:bg-slate-900 flex-1 flex flex-col justify-between space-y-2">
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200 line-clamp-2">
                      {item.prompt}
                    </p>
                    {unsaved.some(row=>row.id===item.id)&&<p className="text-xs text-amber-700">{c.notSaved} <button disabled={working||locked} onClick={e=>{e.stopPropagation();retrySave(item);}}>{c.retry}</button></p>}
                    <button disabled={working} onClick={e=>{e.stopPropagation();reuse(item);}} className="text-xs text-indigo-600 text-start">{c.reuse}</button>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] text-indigo-500 font-bold">{STYLE_OPTIONS.find(style=>style.id===item.style)?.[lang==='ug'?'labelUg':'labelEn']||item.style} <bdi>{item.aspectRatio}</bdi></span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownload(item);
                          }}
                          className="p-1 text-slate-400 hover:text-indigo-600"
                          disabled={!safeRasterDataUrl(item.imageUrl)}
                          title={lang==='ug'?'چۈشۈرۈۋېلىش':'Download'}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => handleDeleteItem(item.id, e)}
                          className="p-1 text-slate-400 hover:text-red-500"
                          disabled={working||(locked&&!unsaved.some(row=>row.id===item.id))}
                          title={lang==='ug'?'ئۆچۈرۈش':'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {!visibleImages.length&&<p className="text-sm text-slate-500">{c.noMatch}</p>}
            </div>
          )}
        </div>
      )}

      {/* Lightbox / Zoom Modal */}
      {zoomImage && (
        <div
          onClick={() => setZoomImage(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in"
        >
          <div className="relative max-w-5xl max-h-[90vh]">
            <button
              onClick={() => setZoomImage(null)}
              aria-label={lang==='ug'?'تاقاش':'Close zoom'}
              className="absolute top-2 right-2 z-10 p-2 rounded-full bg-white/20 hover:bg-white/40 text-white transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
            <img src={zoomImage} alt="Zoom" className="max-h-[85vh] max-w-full rounded-2xl shadow-2xl object-contain" />
          </div>
        </div>
      )}
    </div>
  );
};
