import { AppLanguage } from '../types';

let currentAudio: HTMLAudioElement | null = null;
let currentAudioUrl: string | null = null;
let currentAbortController: AbortController | null = null;

/**
 * Clean markdown symbols, emojis, and code formatting to ensure clean speech reading
 */
export function cleanTextForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, '') // remove code blocks
    .replace(/`([^`]+)`/g, '$1') // remove backticks
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // link labels
    .replace(/[*#_~>•]/g, ' ') // markdown symbols
    .replace(/https?:\/\/\S+/g, '') // URLs
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Stop any ongoing audio playback and speech synthesis
 */
export function stopSpeakingAi(): void {
  if (currentAbortController) {
    currentAbortController.abort();
    currentAbortController = null;
  }
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
      currentAudio.src = '';
    } catch {}
    currentAudio = null;
  }
  if (currentAudioUrl) { URL.revokeObjectURL(currentAudioUrl); currentAudioUrl = null; }
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

/**
 * Speaks text using high-fidelity Gemini AI TTS (with natural Uyghur, Turkish, Arabic, and English pronunciation)
 * and falls back to Web Speech API when appropriate.
 */
export async function speakTextAi(
  text: string,
  lang: AppLanguage,
  options?: {
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (err: any) => void;
    /** Retain downloaded audio if mobile autoplay requires an explicit tap. */
    onPlaybackRequired?: (play: () => void) => void;
    voice?: 'Algieba' | 'Iapetus' | 'Kore';
  }
): Promise<() => void> {
  // Stop existing playback
  stopSpeakingAi();

  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) {
    options?.onEnd?.();
    return () => {};
  }

  const abortController = new AbortController();
  currentAbortController = abortController;
  let done=false, fallbackStarted=false;
  let timeout:number|undefined;
  const clear=()=>window.clearTimeout(timeout);
  const finish=()=>{ if(done||abortController.signal.aborted)return;done=true;clear();options?.onEnd?.(); };
  const fail=(error:unknown)=>{ if(done||abortController.signal.aborted)return;done=true;clear();options?.onError?.(error); };
  abortController.signal.addEventListener('abort',clear,{once:true});
  const fallback=(error:unknown)=>{
    if(done||fallbackStarted||abortController.signal.aborted)return;
    fallbackStarted=true;clear();
    // Never silently read Uyghur using an unrelated language voice.
    if(!('speechSynthesis' in window)){fail(error);return;}
    try{
      const synth=window.speechSynthesis;
      const voices=typeof synth.getVoices==='function'?synth.getVoices():[];
      const matching=voices.find(v=>v.lang.toLowerCase().split(/[-_]/)[0]===lang);
      if(lang==='ug'&&!matching){fail(error);return;}
      const utterance=new SpeechSynthesisUtterance(text);
      utterance.text=cleaned;
      utterance.lang=lang==='tr'?'tr-TR':lang==='ar'?'ar-SA':lang==='en'?'en-US':'ug';
      if(matching)utterance.voice=matching;
      utterance.onstart=()=>{if(!abortController.signal.aborted)options?.onStart?.();};
      utterance.onend=finish;
      utterance.onerror=(e)=>fail(e);
      timeout=window.setTimeout(()=>{try{synth.cancel();}catch{}fail(new Error('Browser playback timed out'));},Math.min(120000,Math.max(15000,cleaned.length*170)));
      synth.speak(utterance);
    }catch(e){fail(e);}
  };
  try {
    options?.onStart?.();
    timeout=window.setTimeout(()=>{fail(new SpeechPlaybackError('timeout'));abortController.abort();},35000);
    const response = await fetch('/api/text-to-speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({text:cleaned, language:lang, voice:options?.voice || 'Kore'}),
      signal: abortController.signal,
    });
    if (abortController.signal.aborted) return () => {};
    if (!response.ok) throw new SpeechPlaybackError(response.status===429?'quota':response.status===504?'timeout':'provider');
    const data = await response.json();
    if (!data.audioBase64 || data.mimeType!=='audio/wav') throw new Error('Invalid audio in TTS response');
    if (abortController.signal.aborted) return () => {};
    clear();
    // Blob-backed WAV avoids long data URLs and can be reused after a blocked autoplay.
    const bytes=Uint8Array.from(atob(data.audioBase64), c=>c.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
    const audio = new Audio(url);
    currentAudioUrl=url;currentAudio=audio;
    const release=()=>{
      audio.onended=null;audio.onerror=null;
      try{audio.pause();audio.src='';}catch{}
      if(currentAudio===audio)currentAudio=null;
      if(currentAudioUrl===url){URL.revokeObjectURL(url);currentAudioUrl=null;}
    };
    audio.onended = () => { release();finish(); };
    audio.onerror = e => {
      if(abortController.signal.aborted||currentAudio!==audio)return;
      release();fallback(e);
    };
    const play=async()=>{
      if(done||abortController.signal.aborted||currentAudio!==audio)return;
      clear();
      timeout=window.setTimeout(()=>{
        if(currentAudio!==audio||done||abortController.signal.aborted)return;
        release();fail(new SpeechPlaybackError('timeout'));
      },Math.min(120000,Math.max(20000,cleaned.length*180)));
      try{
        // Called synchronously within the new tap when recovering from blocked autoplay.
        await audio.play();
        if(!done&&!abortController.signal.aborted&&currentAudio===audio)options?.onStart?.();
      }catch(error){
        if(done||abortController.signal.aborted||currentAudio!==audio)return;
        clear();
        if((error as {name?:string})?.name==='NotAllowedError'&&options?.onPlaybackRequired){
          timeout=window.setTimeout(()=>{release();fail(new SpeechPlaybackError('gesture'));},120000);
          options.onPlaybackRequired(()=>{void play();});
        }else{release();fallback(error);}
      }
    };
    await play();
  } catch (err) {
    if (!abortController.signal.aborted) { if(currentAudio){currentAudio.onended=null;currentAudio.onerror=null;currentAudio.pause();currentAudio=null;} if(currentAudioUrl){URL.revokeObjectURL(currentAudioUrl);currentAudioUrl=null;} fallback(err); }
  }
  return () => {
    if(currentAbortController===abortController){done=true;clear();stopSpeakingAi();}
  };
}

export class SpeechPlaybackError extends Error {
  constructor(readonly code: 'quota'|'timeout'|'provider'|'gesture') { super(code);this.name='SpeechPlaybackError'; }
}
export function speechPlaybackMessage(error:unknown,lang:AppLanguage,fallback:string):string {
  if(!(error instanceof SpeechPlaybackError))return fallback;
  const messages={
    quota:{ug:'ئاۋاز مۇلازىمىتىنىڭ چېكىگە يەتتى. كېيىن قايتا سىناڭ.',en:'Voice service limit reached. Try again later.',tr:'Ses hizmeti sınırına ulaşıldı. Daha sonra deneyin.',ar:'تم بلوغ حد خدمة الصوت. حاول لاحقًا.'},
    timeout:{ug:'ئاۋاز مۇلازىمىتى ۋاقتىدا جاۋاب بەرمىدى. قايتا سىناڭ.',en:'Voice service timed out. Try again.',tr:'Ses hizmeti zaman aşımına uğradı. Tekrar deneyin.',ar:'انتهت مهلة خدمة الصوت. حاول مجددًا.'},
    provider:{ug:'ئاۋاز مۇلازىمىتى ھازىر ئىشلىمىدى. تېكىستلىك جاۋاب ساقلىنىدۇ.',en:'Voice service unavailable. The written answer is unchanged.',tr:'Ses hizmeti kullanılamıyor. Yazılı yanıt değişmedi.',ar:'خدمة الصوت غير متاحة. الرد المكتوب محفوظ.'},
    gesture:{ug:'ئاۋازنى قويۇش ئۈچۈن قايتا ئاۋاز كۇنۇپكىسىنى بېسىڭ.',en:'Tap the audio button to try again.',tr:'Tekrar ses düğmesine dokunun.',ar:'اضغط زر الصوت للمحاولة مجددًا.'},
  };
  return messages[error.code][lang];
}
export const playReadyLabel=(lang:AppLanguage)=>({ug:'ئاۋاز تەييار، بېسىپ ئاڭلاڭ',en:'Audio ready — tap to play',tr:'Ses hazır, dinlemek için dokunun',ar:'الصوت جاهز، اضغط للتشغيل'}[lang]);
export type VoiceError = 'permission' | 'microphone' | 'recording' | 'empty' | 'too-long' | 'transcription' | 'unconfigured' | 'quota';
export class VoiceInputError extends Error {
  constructor(readonly code: VoiceError) { super(code); this.name = 'VoiceInputError'; }
}
export const MAX_VOICE_SECONDS = 90;
const MAX_AUDIO_BYTES = 2_800_000; // Stay beneath the hosting request limit after base64 encoding.
const messages: Record<VoiceError, Record<AppLanguage, string>> = {
  permission: { ug: 'مىكروفون ھوقۇقى رەت قىلىندى. تور كۆرگۈچ تەڭشىكىدىن رۇخسەت بېرىڭ.', en: 'Microphone permission denied. Allow microphone access in your browser settings.', tr: 'Mikrofon izni reddedildi. Tarayıcı ayarlarından izin verin.', ar: 'تم رفض إذن الميكروفون. اسمح بالوصول إليه في إعدادات المتصفح.' },
  microphone: { ug: 'مىكروفون تېپىلمىدى ياكى ئىشلەتكىلى بولمىدى. ئۈسكۈنىنى تەكشۈرۈڭ.', en: 'Microphone unavailable. Check that a microphone is connected and not in use.', tr: 'Mikrofon kullanılamıyor. Aygıtı kontrol edin.', ar: 'الميكروفون غير متاح. تحقق من الجهاز.' },
  recording: { ug: 'ئاۋاز خاتىرىلەش مەغلۇپ بولدى. قايتا سىناڭ ياكى تېكىست كىرگۈزۈڭ.', en: 'Voice recording failed. Try again or type your message.', tr: 'Ses kaydı başarısız. Tekrar deneyin veya mesajınızı yazın.', ar: 'فشل تسجيل الصوت. أعد المحاولة أو اكتب رسالتك.' },
  empty: { ug: 'سۆزلەش ئاۋازى قوبۇل قىلىنمىدى. قايتا سىناڭ ياكى تېكىست كىرگۈزۈڭ.', en: 'No speech was captured. Try again or type your message.', tr: 'Konuşma algılanmadı. Tekrar deneyin veya mesajınızı yazın.', ar: 'لم يتم التقاط كلام. أعد المحاولة أو اكتب رسالتك.' },
  'too-long': { ug: 'ئاۋاز بەك ئۇزۇن. قىسقىراق سۆزلەپ قايتا سىناڭ.', en: 'Recording is too long. Please try a shorter recording.', tr: 'Kayıt çok uzun. Daha kısa bir kayıt deneyin.', ar: 'التسجيل طويل جدًا. جرّب تسجيلًا أقصر.' },
  transcription: { ug: 'ئاۋازنى تېكىستكە ئايلاندۇرۇش مەغلۇپ بولدى. قايتا سىناڭ ياكى تېكىست كىرگۈزۈڭ.', en: 'AI transcription failed. Try again or type your message.', tr: 'Sesin yazıya dönüştürülmesi başarısız. Tekrar deneyin veya yazın.', ar: 'تعذر تحويل الصوت إلى نص. أعد المحاولة أو اكتب رسالتك.' },
  unconfigured: { ug: 'ئاۋازنى تېكىستكە ئايلاندۇرۇش مۇلازىمىتى ھازىر تەييار ئەمەس.', en: 'Speech transcription service is not configured.', tr: 'Ses dönüştürme hizmeti yapılandırılmamış.', ar: 'خدمة نسخ الصوت غير مهيأة.' },
  quota: { ug: 'ئاۋاز مۇلازىمىتىنىڭ چېكىگە يەتتى. كېيىن قايتا سىناڭ.', en: 'Voice service limit reached. Try again later.', tr: 'Ses hizmeti sınırına ulaşıldı. Daha sonra deneyin.', ar: 'تم بلوغ حد خدمة الصوت. أعد المحاولة لاحقًا.' },
};
export function voiceInputErrorMessage(error: unknown, lang: AppLanguage, fallback: VoiceError = 'recording'): string {
  const name = (error as {name?: unknown} | null)?.name;
  const code = error instanceof VoiceInputError ? error.code :
    ['NotAllowedError','PermissionDeniedError','SecurityError'].includes(String(name)) ? 'permission' :
    ['NotFoundError','DevicesNotFoundError','NotReadableError','TrackStartError','OverconstrainedError'].includes(String(name)) ? 'microphone' : fallback;
  return messages[code][lang] || messages[code].en;
}
export interface VoiceRecorder {
  stream: MediaStream;
  stop: () => Promise<{ blob: Blob; base64: string; mimeType: string }>;
  cancel: () => void;
}

/** Give provider the real audio container, never a codec-bearing data URL. */
function normalizedAudioMime(value: string): string {
  const type = value.toLowerCase().split(';')[0];
  return type === 'audio/mp4' ? 'audio/m4a' : type;
}
export async function startVoiceRecorder(options?: { signal?: AbortSignal; onError?: (error: unknown) => void }): Promise<VoiceRecorder> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new VoiceInputError('microphone');
  const {signal, onError} = options || {};
  if(signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  });
  let released=false;
  const release = () => { if(!released){ released=true; stream.getTracks().forEach(track=>track.stop()); } };
  if(signal?.aborted) { release(); throw new DOMException('Cancelled','AbortError'); }
  let recorder: MediaRecorder;
  try {
    const mime = ['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus','audio/ogg','audio/mp4'].find(type=>MediaRecorder.isTypeSupported?.(type));
    recorder = new MediaRecorder(stream, {...(mime ? {mimeType:mime} : {}), audioBitsPerSecond:64_000});
  } catch(error){ release(); throw error; }
  const chunks: Blob[]=[];
  let size=0, settled=false, cancelled=false, stopping=false, timer:number|undefined;
  let resolveResult!: (result: {blob:Blob;base64:string;mimeType:string})=>void;
  let rejectResult!: (error:unknown)=>void;
  const completion=new Promise<{blob:Blob;base64:string;mimeType:string}>((resolve,reject)=>{resolveResult=resolve;rejectResult=reject;});
  // Attach immediately so a browser error before the user presses stop doesn't reject unhandled.
  void completion.catch(()=>{});
  const cleanup=()=>{window.clearTimeout(timer); signal?.removeEventListener('abort',cancel); release();};
  const fail=(error:unknown, notify=false)=>{
    if(settled)return;settled=true;cleanup();rejectResult(error);if(notify&&!cancelled)onError?.(error);
  };
  const cancel=()=>{cancelled=true; fail(new DOMException('Cancelled','AbortError')); try{if(recorder.state!=='inactive')recorder.stop();}catch{}};
  signal?.addEventListener('abort',cancel,{once:true});
  recorder.ondataavailable=event=>{
    if(settled||!event.data?.size)return;
    size+=event.data.size;
    if(size>MAX_AUDIO_BYTES){fail(new VoiceInputError('too-long'),true);try{if(recorder.state!=='inactive')recorder.stop();}catch{};return;}
    chunks.push(event.data);
  };
  recorder.onerror=()=>fail(new VoiceInputError('recording'),true);
  recorder.onstop=async()=>{
    if(settled)return;
    cleanup();
    try{
      const mimeType=normalizedAudioMime(recorder.mimeType || chunks[0]?.type || '');
      if(!mimeType.startsWith('audio/'))throw new VoiceInputError('recording');
      const blob=new Blob(chunks,{type:mimeType});
      if(!blob.size)throw new VoiceInputError('empty');
      const bytes=new Uint8Array(await blob.arrayBuffer()); let binary='';
      for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
      if(!settled){settled=true;resolveResult({blob,base64:btoa(binary),mimeType});}
    }catch(error){fail(error);}
  };
  try{recorder.start(250);}catch(error){fail(error);throw error;}
  return {stream, cancel, stop:()=>{
    if(!settled&&!stopping){
      stopping=true;
      // Per MediaRecorder spec final dataavailable is delivered before stop.
      timer=window.setTimeout(()=>fail(new VoiceInputError('recording')),4000);
      try{if(recorder.state!=='inactive')recorder.stop();}
      catch(error){fail(error);}
    }
    return completion;
  }};
}

/** Empty/failed transcription is never treated as an accepted voice message. */
export async function transcribeVoiceAudio(audioBase64: string, mimeType: string, language: AppLanguage, signal?: AbortSignal): Promise<string> {
  if(!audioBase64)throw new VoiceInputError('empty');
  const response = await fetch('/api/transcribe-voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, mimeType: normalizedAudioMime(mimeType), language }),
    signal,
  });
  if (!response.ok) {
    const data=await response.json().catch(()=>null);
    throw new VoiceInputError(data?.code==='NO_SPEECH'?'empty':data?.code==='VOICE_NOT_CONFIGURED'?'unconfigured':response.status===429?'quota':response.status===413?'too-long':'transcription');
  }
  const data = await response.json();
  if(typeof data?.transcript!=='string')throw new VoiceInputError('transcription');
  const rawTranscript=data.transcript.trim();
  if(!rawTranscript)throw new VoiceInputError('empty');
  return rawTranscript;
}
