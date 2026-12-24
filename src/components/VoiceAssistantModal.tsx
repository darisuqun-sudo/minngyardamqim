import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sparkles,
  X,
  Send,
  Loader2,
  Radio,
  Check,
  RotateCcw,
  Phone,
  PhoneOff,
  PhoneCall,
  Headphones,
  AlertCircle,
} from 'lucide-react';
import { AppLanguage } from '../types';
import { TRANSLATIONS } from '../data/translations';
import {
  speakTextAi,
  speechPlaybackMessage,
  playReadyLabel,
  stopSpeakingAi,
  startVoiceRecorder,
  transcribeVoiceAudio,
  voiceInputErrorMessage,
  MAX_VOICE_SECONDS,
  type VoiceRecorder,
} from '../utils/aiVoiceService';

interface VoiceAssistantModalProps {
  lang: AppLanguage;
  isOpen: boolean;
  onClose: () => void;
  onSendMessage: (text: string) => Promise<string | void>;
}

type CallMode = 'liveCall' | 'pushToTalk';
type LiveCallStatus = 'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking' | 'muted';

export const VoiceAssistantModal: React.FC<VoiceAssistantModalProps> = ({
  lang,
  isOpen,
  onClose,
  onSendMessage,
}) => {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const isRTL = lang === 'ug' || lang === 'ar';

  // Mode: Hands-free Live Call vs Manual Push-to-Talk
  const [callMode, setCallMode] = useState<CallMode>('liveCall');
  const [liveStatus, setLiveStatus] = useState<LiveCallStatus>('idle');
  const [callDurationSeconds, setCallDurationSeconds] = useState(0);

  // States
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [conversationHistory, setConversationHistory] = useState<Array<{ role: 'user' | 'ai'; text: string }>>([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [readyPlayback,setReadyPlayback]=useState<(()=>void)|null>(null);
  const [audioLevel, setAudioLevel] = useState<number>(0);

  // One microphone capture and one in-flight turn per voice modal.
  const recorderRef=useRef<VoiceRecorder|null>(null);
  const operationRef=useRef<AbortController|null>(null);
  const stageRef=useRef<'idle'|'starting'|'recording'|'transcribing'|'thinking'|'speaking'>('idle');
  const modeRef=useRef<CallMode>('liveCall');
  const mutedRef=useRef(false);
  const isCallActiveRef=useRef(false);
  const timerRef=useRef<number|undefined>(undefined);
  const callDurationTimerRef=useRef<number|undefined>(undefined);
  const audioContextRef=useRef<AudioContext|null>(null);
  const vadAnimationRef=useRef<number|null>(null);
  const stopSpeakFnRef=useRef<(()=>void)|null>(null);
  const [isStarting,setIsStarting]=useState(false);
  const historyRef=useRef<HTMLDivElement>(null);
  const speechDetectedRef=useRef(false);
  const vadAvailableRef=useRef(false);
  useEffect(()=>{ if(historyRef.current) historyRef.current.scrollTop=historyRef.current.scrollHeight; },[conversationHistory]);
  const playError={ug:'ئاۋازلىق جاۋابنى قويغىلى بولمىدى. تېكىستلىك جاۋاب تۆۋەندە بار؛ سۆزلىشىشنى داۋاملاشتۇرالايسىز.',en:'Audio playback unavailable. The written answer is shown; you can keep talking.',tr:'Ses çalınamadı. Yazılı yanıt gösteriliyor; konuşmaya devam edebilirsiniz.',ar:'تعذر تشغيل الصوت. الرد المكتوب ظاهر ويمكنك متابعة الحديث.'}[lang];

  const stopVad=()=>{
    if(vadAnimationRef.current!==null)cancelAnimationFrame(vadAnimationRef.current);
    vadAnimationRef.current=null;
    const ctx=audioContextRef.current;audioContextRef.current=null;
    if(ctx)void ctx.close().catch(()=>{});
    setAudioLevel(0);
  };
  const cancelTurn=(updateUi=true)=>{
    const operation=operationRef.current;operationRef.current=null;
    operation?.abort();recorderRef.current?.cancel();recorderRef.current=null;
    stageRef.current='idle';
    window.clearInterval(timerRef.current);timerRef.current=undefined;
    stopVad();
    // Invalidate operation before stopping TTS, whose callback may resume recording.
    const stop=stopSpeakFnRef.current;stopSpeakFnRef.current=null;
    stop?.();stopSpeakingAi();
    if(updateUi){setReadyPlayback(null);setIsStarting(false);setIsListening(false);setIsTranscribing(false);setIsProcessing(false);setIsSpeaking(false);setRecordingSeconds(0);setLiveStatus(mutedRef.current?'muted':'idle');}
  };
  const endEntireCall=()=>{
    isCallActiveRef.current=false;
    cancelTurn();
    window.clearInterval(callDurationTimerRef.current);callDurationTimerRef.current=undefined;
    setCallDurationSeconds(0);setLiveStatus('idle');
  };
  const active=(controller:AbortController)=>operationRef.current===controller&&!controller.signal.aborted&&isCallActiveRef.current;
  const fail=(controller:AbortController,error:unknown,fallback:'recording'|'transcription'='recording')=>{
    if(!active(controller))return;
    cancelTurn();setErrorMessage(voiceInputErrorMessage(error,lang,fallback));
  };

  const startVad=(stream:MediaStream,controller:AbortController)=>{
    try{
      const AudioCtx=window.AudioContext||(window as any).webkitAudioContext;
      if(!AudioCtx)return; // Manual finish remains available.
      const ctx:AudioContext=new AudioCtx();audioContextRef.current=ctx;
      void ctx.resume().catch(()=>{});
      const analyser=ctx.createAnalyser();analyser.fftSize=1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const samples=new Float32Array(analyser.fftSize);
      if(typeof analyser.getFloatTimeDomainData!=='function') return;
      vadAvailableRef.current=true;
      let speechStart=0,silenceStart=0,noiseFloor=.004;
      const check=()=>{
        if(!active(controller)||stageRef.current!=='recording')return;
        analyser.getFloatTimeDomainData(samples);
        let sum=0;
        for(const sample of samples)sum+=sample*sample;
        const rms=Math.sqrt(sum/samples.length), now=performance.now();
        setAudioLevel(Math.min(100,Math.round(rms*850)));
        const threshold=Math.max(.008,Math.min(.04,noiseFloor*2.4+.003));
        if(rms>threshold){
          if(!speechStart)speechStart=now;
          if(now-speechStart>=140)speechDetectedRef.current=true;
          silenceStart=0;
        }else{
          speechStart=0;
          if(!speechDetectedRef.current)noiseFloor=noiseFloor*.97+rms*.03;
          else {
            if(!silenceStart)silenceStart=now;
            if(modeRef.current==='liveCall'&&now-silenceStart>=1400){void finishRecording();return;}
          }
        }
        vadAnimationRef.current=requestAnimationFrame(check);
      };
      vadAnimationRef.current=requestAnimationFrame(check);
    }catch{/* Manual finish remains available when AudioContext VAD cannot start. */}
  };

  const startListeningContinuous=async(preserveError=false)=>{
    if(!isCallActiveRef.current||mutedRef.current||stageRef.current!=='idle')return;
    const controller=new AbortController();
    operationRef.current=controller;stageRef.current='starting';
    if(!preserveError)setErrorMessage('');setIsStarting(true);setRecordingSeconds(0);speechDetectedRef.current=false;vadAvailableRef.current=false;
    try{
      const recorder=await startVoiceRecorder({signal:controller.signal,onError:error=>fail(controller,error)});
      if(!active(controller)){recorder.cancel();return;}
      recorderRef.current=recorder;stageRef.current='recording';
      setIsStarting(false);setIsListening(true);setLiveStatus('listening');
      startVad(recorder.stream,controller);
      let seconds=0;
      timerRef.current=window.setInterval(()=>{
        seconds++;setRecordingSeconds(seconds);
        if(modeRef.current==='liveCall'&&seconds>=25&&vadAvailableRef.current&&!speechDetectedRef.current){
          cancelTurn();setErrorMessage(voiceInputErrorMessage({name:'NoSpeech'},lang,'empty'));
        }else if(seconds>=MAX_VOICE_SECONDS)void finishRecording();
      },1000);
    }catch(error){fail(controller,error);}
  };
  const resumeAfterSpeaking=(controller:AbortController,preserveError=false)=>{
    if(!active(controller)||stageRef.current!=='speaking')return;
    operationRef.current=null;stageRef.current='idle';setReadyPlayback(null);setIsSpeaking(false);setLiveStatus(mutedRef.current?'muted':'idle');
    stopSpeakFnRef.current=null;
    if(modeRef.current==='liveCall'&&!mutedRef.current)void startListeningContinuous(preserveError);
  };
  const sendText=async(text:string,controller:AbortController)=>{
    const cleaned=text.trim();
    if(!cleaned||!active(controller))return;
    stageRef.current='thinking';setIsProcessing(true);setLiveStatus('thinking');
    setConversationHistory(prev=>[...prev,{role:'user',text:cleaned}]);
    try{
      const answer=await onSendMessage(cleaned);
      if(!active(controller))return;
      setIsProcessing(false);
      if(typeof answer!=='string'||!answer.trim()){
        operationRef.current=null;stageRef.current='idle';setLiveStatus('idle');
        setErrorMessage(lang==='ug'?'AI جاۋابى ئېلىنمىدى. قايتا سىناڭ.':'AI response unavailable. Try again.');
        return;
      }
      setTranscript('');setResponse(answer);
      setConversationHistory(prev=>[...prev,{role:'ai',text:answer}]);
      stageRef.current='speaking';setIsSpeaking(true);setLiveStatus('speaking');
      const stop=await speakTextAi(answer,lang,{
        voice:'Algieba',
        onStart:()=>{if(active(controller))setReadyPlayback(null);},
        onPlaybackRequired:play=>{if(active(controller))setReadyPlayback(()=>play);},
        onEnd:()=>resumeAfterSpeaking(controller),
        onError:error=>{if(active(controller)){setErrorMessage(speechPlaybackMessage(error,lang,playError));resumeAfterSpeaking(controller,true);}},
      });
      if(active(controller)&&stageRef.current==='speaking')stopSpeakFnRef.current=stop;
      // Playback may have completed already; don't stop a restarted turn.
    }catch(error){fail(controller,error,'transcription');}
  };
  const finishRecording=async()=>{
    const recorder=recorderRef.current, controller=operationRef.current;
    if(!recorder||!controller||stageRef.current!=='recording'||!active(controller))return;
    stageRef.current='transcribing';setIsListening(false);setIsTranscribing(true);setLiveStatus('transcribing');
    stopVad();window.clearInterval(timerRef.current);timerRef.current=undefined;
    try{
      const {base64,mimeType}=await recorder.stop();
      if(!active(controller))return;
      recorderRef.current=null;
      const text=await transcribeVoiceAudio(base64,mimeType,lang,controller.signal);
      if(!active(controller))return;
      setIsTranscribing(false);setRecordingSeconds(0);
      if(modeRef.current==='pushToTalk'){
        setTranscript(text); // a fresh take replaces the previous unsent recording
        operationRef.current=null;stageRef.current='idle';setLiveStatus('idle');
      }else{
        setTranscript(text);await sendText(text,controller);
      }
    }catch(error){fail(controller,error,'transcription');}
  };
  const sendDraft=()=>{
    if(stageRef.current!=='idle'||!transcript.trim()||!isCallActiveRef.current||mutedRef.current)return;
    setErrorMessage('');
    const controller=new AbortController();operationRef.current=controller;
    void sendText(transcript,controller);
  };
  const startLiveCall=()=>{
    endEntireCall();modeRef.current='liveCall';setCallMode('liveCall');
    mutedRef.current=false;setIsMuted(false);isCallActiveRef.current=true;
    callDurationTimerRef.current=window.setInterval(()=>setCallDurationSeconds(prev=>prev+1),1000);
    void startListeningContinuous();
  };
  const startPushToTalk=()=>{
    endEntireCall();modeRef.current='pushToTalk';setCallMode('pushToTalk');
    mutedRef.current=false;setIsMuted(false);isCallActiveRef.current=true;setErrorMessage('');
  };
  const toggleMute=()=>{
    const next=!mutedRef.current;mutedRef.current=next;setIsMuted(next);
    if(next){
      if(['starting','recording','transcribing'].includes(stageRef.current))cancelTurn();
      if(stageRef.current==='idle')setLiveStatus('muted');
    }else if(stageRef.current==='idle'){
      setLiveStatus('idle');if(modeRef.current==='liveCall')void startListeningContinuous();
    }
  };
  useEffect(()=>{
    if(!isOpen){endEntireCall();return;}
    setTranscript('');setResponse('');setConversationHistory([]);
    if(modeRef.current==='liveCall')startLiveCall();else startPushToTalk();
    return ()=>endEntireCall();
  },[isOpen,lang]);

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (!isOpen) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label={lang==='ug'?'ئاۋازلىق پاراڭ':'Voice conversation'} className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in">
      <div
        className="w-full max-w-lg p-3 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-2 sm:space-y-3 text-center relative overflow-y-auto overflow-x-hidden flex flex-col max-h-[90vh]"
        style={{ direction: isRTL ? 'rtl' : 'ltr' }}
      >
        {/* Glow ambient background */}
        <div
          className={`absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full blur-3xl pointer-events-none transition-all duration-700 ${
            liveStatus === 'speaking'
              ? 'bg-purple-500/30'
              : liveStatus === 'thinking'
              ? 'bg-amber-500/20'
              : isListening
              ? 'bg-emerald-500/25'
              : 'bg-indigo-500/20'
          }`}
        />

        {/* Mode Switcher Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2 pt-1">
          <div className="flex min-w-0 flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
            <button type="button" data-voice-mode="live" aria-pressed={callMode==='liveCall'}
              onClick={() => { if(callMode!=='liveCall')startLiveCall(); }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                callMode === 'liveCall'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>{lang === 'ug' ? 'داۋاملىق سۆزلىشىش' : 'Live Voice Call'}</span>
            </button>
            <button type="button" data-voice-mode="manual" aria-pressed={callMode==='pushToTalk'}
              onClick={() => { if(callMode!=='pushToTalk')startPushToTalk(); }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                callMode === 'pushToTalk'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>{lang === 'ug' ? 'قولدا بېسىپ سۆزلەش' : 'Push-to-Talk'}</span>
            </button>
          </div>

          {callMode === 'liveCall' && (
            <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping inline-block mr-1" />
              {formatSeconds(callDurationSeconds)}
            </span>
          )}
          <button type="button" data-voice-close aria-label={lang==='ug'?'تاقاش':'Close voice dialog'} title={lang==='ug'?'تاقاش':'Close voice dialog'}
            onClick={()=>{endEntireCall();onClose();}} className="shrink-0 min-w-11 min-h-11 grid place-items-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl">
            <X size={20} aria-hidden="true"/>
          </button>
        </div>

        {/* Status Call Header */}
        <div className="space-y-1">
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {callMode === 'liveCall'
              ? lang === 'ug'
                ? 'داۋاملىق ئاۋازلىق پاراڭ'
                : 'Hands-free voice conversation'
              : t.voiceInputTitle}
          </h2>
          <p role="status" aria-live="polite" className="text-xs text-slate-500 dark:text-slate-400">
            {isMuted && !isSpeaking && !isProcessing ? (lang==='ug'?'مىكروفون تاقالدى. قايتا ئېچىش ئۈچۈن مىكروفوننى بېسىڭ.':'Microphone muted. Press the microphone to resume.') : isStarting ? (lang==='ug'?'مىكروفون تەييارلىنىۋاتىدۇ…':'Opening microphone…') : liveStatus === 'speaking'
              ? lang === 'ug'
                ? 'سۈنئىي ئىدراك جاۋابنى ئوقۇپ بېرىۋاتىدۇ...'
                : 'AI is speaking the response...'
              : liveStatus === 'thinking'
              ? lang === 'ug'
                ? 'سۈنئىي ئىدراك ئويلاۋاتىدۇ ۋە جاۋاب تەييارلاۋاتىدۇ...'
                : 'AI is thinking and reasoning...'
              : liveStatus === 'transcribing'
              ? lang === 'ug'
                ? 'ئاۋازىڭىز چۈشىنىشلىك قىلىپ تېكىستكە ئايلىنىۋاتىدۇ...'
                : 'Transcribing speech with Gemini...'
              : isListening && callMode==='pushToTalk'
              ? (lang==='ug'?'سۆزلەپ بولغاندىن كېيىن مىكروفوننى قايتا بېسىڭ.':'Press the microphone again to finish recording.')
              : isListening
              ? lang === 'ug'
                ? 'ئەركىن سۆزلەڭ، توختىغىنىڭىزدا ئاۋاز ئاپتوماتىك قوبۇل قىلىنىدۇ.'
                : 'Speak naturally. A pause automatically submits your turn.'
              : lang === 'ug'
              ? 'سۆزلىشىشنى باشلاش ئۈچۈن مىكروفوننى بېسىڭ'
              : 'Press mic to talk'}
          </p>
        </div>

        {readyPlayback && <button type="button" onClick={readyPlayback} className="min-h-11 rounded-xl border border-current px-4 py-2 text-sm font-semibold">{playReadyLabel(lang)}</button>}
        {errorMessage && (
          <p role="alert" className="text-xs text-red-500 font-medium text-center bg-red-50 dark:bg-red-950/40 p-2 rounded-xl">
            {errorMessage}
          </p>
        )}

        <p className="text-xs text-slate-500 dark:text-slate-400">{lang==='ug'?'ئاۋاز Google Gemini غا يوللىنىدۇ؛ مەخپىي ئۇچۇر سۆزلىمەڭ.':'Audio is sent to Google Gemini; avoid private or sensitive information.'} <a href="/privacy.html" target="_blank" rel="noopener noreferrer" className="underline">{lang==='ug'?'تەپسىلات':'Details'}</a></p>
        {/* Pulsating Voice Visualizer & Avatar Circle */}
        <div className="py-2 flex flex-col items-center justify-center gap-2">
          <div className="relative flex items-center justify-center">
            {/* Animated Pulses */}
            {isListening && (
              <>
                <span
                  className="absolute rounded-full bg-emerald-500/20 transition-all duration-150 animate-ping"
                  style={{ width: `${100 + audioLevel * 0.8}px`, height: `${100 + audioLevel * 0.8}px` }}
                />
                <span
                  className="absolute rounded-full bg-emerald-500/30 transition-all duration-150"
                  style={{ width: `${90 + audioLevel * 0.5}px`, height: `${90 + audioLevel * 0.5}px` }}
                />
              </>
            )}

            {isSpeaking && (
              <>
                <span className="absolute w-36 h-36 rounded-full bg-purple-500/25 animate-ping" />
                <span className="absolute w-32 h-32 rounded-full bg-purple-500/35 animate-pulse" />
              </>
            )}

            {liveStatus === 'thinking' && (
              <span className="absolute w-32 h-32 rounded-full bg-amber-500/25 animate-spin" />
            )}

            {/* Central Master Circle Button */}
            <button
              aria-label={isMuted?({ug:'مىكروفوننى ئېچىش',en:'Unmute microphone',tr:'Mikrofonu aç',ar:'إلغاء كتم الميكروفون'}[lang]):isListening?(lang==='ug'?'ئاۋازنى تاماملاش':'Finish recording'):(lang==='ug'?'ئاۋاز خاتىرىلەش':'Start recording')}
              data-voice-modal-mic
              disabled={isTranscribing||isProcessing||isStarting}
              onClick={()=>{
                if(mutedRef.current){toggleMute();return;}
                if(stageRef.current==='recording')void finishRecording();
                else if(stageRef.current==='speaking'){cancelTurn();void startListeningContinuous();}
                else if(stageRef.current==='idle')void startListeningContinuous();
              }}
              className={`w-20 h-20 rounded-full flex items-center justify-center transition-all duration-300 relative z-10 shadow-2xl cursor-pointer ${
                liveStatus === 'speaking'
                  ? 'bg-purple-600 text-white shadow-purple-600/40 ring-4 ring-purple-400/30'
                  : liveStatus === 'thinking' || liveStatus === 'transcribing'
                  ? 'bg-amber-600 text-white shadow-amber-600/40 animate-pulse'
                  : isListening
                  ? 'bg-emerald-600 text-white shadow-emerald-600/40 scale-105 ring-8 ring-emerald-500/20'
                  : 'bg-indigo-600 text-white hover:scale-105'
              }`}
            >
              {liveStatus === 'transcribing' || liveStatus === 'thinking' ? (
                <Loader2 className="w-10 h-10 animate-spin" />
              ) : liveStatus === 'speaking' ? (
                <Volume2 className="w-10 h-10 animate-bounce" />
              ) : isListening ? (
                <Mic className="w-10 h-10" />
              ) : isMuted ? (
                <MicOff className="w-10 h-10" />
              ) : (
                <Mic className="w-10 h-10" />
              )}
            </button>
          </div>

          {/* Sound Wave Frequency Bars */}
          <div className="flex items-center gap-1.5 h-7">
            {[20, 50, 80, 45, 95, 60, 85, 40, 75, 30].map((h, i) => {
              const activeHeight = isListening
                ? Math.min(100, Math.max(15, (h * audioLevel) / 40))
                : isSpeaking
                ? h
                : 10;
              return (
                <span
                  key={i}
                  className={`w-1.5 rounded-full transition-all duration-100 ${
                    liveStatus === 'speaking'
                      ? 'bg-purple-500'
                      : isListening
                      ? 'bg-emerald-500'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  style={{
                    height: `${activeHeight}%`,
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Live Conversation Transcript Box */}
        <div ref={historyRef} aria-label={lang==='ug'?'سۆھبەت تېكىستى':'Conversation transcript'} className="space-y-2 text-start flex-1 min-h-24 overflow-y-auto max-h-56 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
          {conversationHistory.length > 0 ? (
            conversationHistory.slice(-4).map((msg, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-2xl text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 ms-6'
                    : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 me-6 border border-slate-200 dark:border-slate-800 shadow-sm'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold mb-1 opacity-70">
                  {msg.role === 'user' ? (
                    <span>{({ug:"سىز",en:"You",tr:"Siz",ar:"أنت"}[lang])}:</span>
                  ) : (
                    <span>{({ug:"ئەقلىي ياردەمچى",en:"Assistant",tr:"Asistan",ar:"المساعد"}[lang])}:</span>
                  )}
                </div>
                <p className="whitespace-pre-wrap">{msg.text}</p>
              </div>
            ))
          ) : (
            <div className="h-16 flex flex-col items-center justify-center text-center text-slate-400 space-y-1">
              <Headphones className="w-8 h-8 opacity-40 stroke-[1.5]" />
              <p className="text-xs">
                {lang === 'ug'
                  ? 'سۆزلەشنى باشلاڭ، ئىككى تەرەپلىك پاراڭ مۇشۇ يەردە كۆرۈنىدۇ.'
                  : 'Start speaking, continuous conversation will appear here.'}
              </p>
            </div>
          )}
        </div>

        {callMode==='pushToTalk' && (
          <div className="flex flex-col gap-2 text-start">
            <label htmlFor="voice-modal-transcript" className="text-xs font-semibold">{lang==='ug'?'ئاۋاز تېكىستى':'Voice transcript'}</label>
            <p className="text-xs text-slate-500">{lang==='ug'?'يېڭى خاتىرىلەش ئالدىنقى تېكىستنىڭ ئورنىنى ئالىدۇ. يوللاشتىن بۇرۇن تەكشۈرۈڭ.':'A new recording replaces the draft. Review before sending.'}</p>
            <textarea id="voice-modal-transcript" dir="auto" rows={2} value={transcript} onChange={e=>setTranscript(e.target.value)} className="rounded-xl border p-2 text-sm dark:bg-slate-950" />
            <button type="button" disabled={!transcript.trim()||isMuted||isStarting||isListening||isTranscribing||isProcessing||isSpeaking} onClick={sendDraft} className="bg-indigo-600 disabled:opacity-40 rounded-xl text-white p-2 text-xs font-bold">{lang==='ug'?'يوللاش':'Send transcript'}</button>
          </div>
        )}
        {/* Controls Footer */}
        <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
          {/* Mute button */}
          <button
            onClick={toggleMute}
            className={`p-3 rounded-2xl transition-all flex items-center gap-2 text-xs font-bold ${
              isMuted
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
            title={isMuted?'Unmute mic':'Mute mic'} aria-pressed={isMuted} aria-label={isMuted?({ug:'مىكروفوننى ئېچىش',en:'Unmute mic',tr:'Mikrofonu aç',ar:'إلغاء الكتم'}[lang]):({ug:'مىكروفوننى تاقاش',en:'Mute mic',tr:'Mikrofonu sustur',ar:'كتم الميكروفون'}[lang])}
          >
            {isMuted ? <MicOff className="w-4 h-4 text-amber-600" /> : <Mic className="w-4 h-4" />}
            <span>{isMuted ? ({ug:'مىكروفوننى ئېچىش',en:'Unmute',tr:'Sesi aç',ar:'إلغاء الكتم'}[lang]) : ({ug:'مىكروفوننى تاقاش',en:'Mute',tr:'Sustur',ar:'كتم'}[lang])}</span>
          </button>

          {/* End Call / Complete button */}
          <button
            onClick={() => {
              endEntireCall();
              onClose();
            }}
            className="px-3 py-3 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs shadow-lg shadow-red-600/30 flex items-center gap-2 cursor-pointer transition-all active:scale-95"
          >
            <PhoneOff className="w-4 h-4" />
            <span>{lang === 'ug' ? 'سۆزلىشىشنى ئاخىرلاشتۇرۇش' : 'End Call'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
