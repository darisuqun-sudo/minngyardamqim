import type { GeminiModelInfo } from '../types';

// API model IDs and standard text input/output Free Tier checked against Google's
// https://aistudio.google.com/docs/models and /docs/pricing on 2026-12-23.
// A Free Tier is not an assurance about a particular Google project's billing or quota.
type Category = GeminiModelInfo['category'];
type Availability = GeminiModelInfo['chatAvailability'];
type Labels = [string, string, string, string];
function entry(id: string, name: string, category: Category, chatAvailability: Availability, copy: Labels, iconName = 'Sparkles'): GeminiModelInfo {
  const [badgeUg, badgeEn, badgeTr, badgeAr] = copy;
  return {
    id, name, category, chatAvailability, badgeUg, badgeEn, badgeTr, badgeAr,
    descriptionUg: badgeUg, descriptionEn: badgeEn, descriptionTr: badgeTr, descriptionAr: badgeAr,
    iconName, color: 'indigo', speedLevel: 0, intelligenceLevel: 0, contextWindow: '',
    isFreeTier: chatAvailability === 'free',
  };
}
const chat: Labels = ['كۈندىلىك سۆھبەت ۋە كود', 'Everyday chat and code', 'Günlük sohbet ve kod', 'محادثة يومية وبرمجة'];
const fast: Labels = ['تېز سۆھبەت، تەرجىمە', 'Quick chat and translation', 'Hızlı sohbet ve çeviri', 'محادثة سريعة وترجمة'];
const research: Labels = ['مۇرەككەپ كود ۋە تەتقىقات', 'Complex code and research', 'Karmaşık kod ve araştırma', 'برمجة معقدة وبحث'];
const images: Labels = ['رەسىم ئىجادىيىتى', 'Image generation and editing', 'Görsel üretimi ve düzenleme', 'توليد الصور وتحريرها'];
const transcribe: Labels = ['ئاۋازنى تېكىستكە ئايلاندۇرۇش', 'Speech to text', 'Sesten metne', 'تحويل الصوت إلى نص'];
const tts: Labels = ['تېكىستنى ئاۋازغا ئايلاندۇرۇش', 'Text to speech', 'Metinden sese', 'تحويل النص إلى صوت'];
const live: Labels = ['جانلىق ئاۋازلىق سۆھبەت', 'Real-time audio chat', 'Canlı sesli sohbet', 'محادثة صوتية مباشرة'];
const translate: Labels = ['جانلىق ئاۋازلىق تەرجىمە', 'Live speech translation', 'Canlı sesli çeviri', 'ترجمة صوتية مباشرة'];
const video: Labels = ['سىن ھاسىللاش', 'Video generation', 'Video üretimi', 'توليد الفيديو'];

export const DEFAULT_GEMINI_MODEL_ID = 'gemini-3.1-flash-lite';
export const GEMINI_MODELS: GeminiModelInfo[] = [
  entry('gemini-helium', 'Gemini Helium', 'reasoning', 'free', chat, 'Brain'),
  entry('gemini-4-hydrogen', 'Gemini Hydrogen', 'fast', 'free', fast, 'Zap'),
  entry('gemini-3.8-flash', 'Gemini 3.8 Flash', 'default', 'free', chat),
  entry('gemini-3.6-flash', 'Gemini 3.6 Flash', 'fast', 'free', chat),
  entry('gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite', 'lite', 'free', fast, 'Zap'),
  entry('gemini-3.1-flash-lite', 'Gemini 3.1 Flash-Lite', 'lite', 'free', fast, 'Zap'),
  entry('gemini-3-flash-preview', 'Gemini 3 Flash Preview', 'fast', 'free', chat),
  entry('gemini-4-carbon', 'Gemini Carbon', 'pro', 'paid', research, 'Brain'),
  entry('gemini-4-neon', 'Gemini Neon', 'pro', 'paid', research, 'Brain'),
  entry('gemini-3.1-pro-preview', 'Gemini 3.1 Pro Preview', 'pro', 'paid', research, 'Flame'),
  entry('gemini-nano-banana-3', 'Nano Banana 3', 'vision', 'specialized', images, 'Image'),
  entry('gemini-nano-banana-2.1', 'Nano Banana 2.1', 'vision', 'specialized', images, 'Image'),
  entry('gemini-3.1-flash-image', 'Nano Banana 2', 'vision', 'specialized', images, 'Image'),
  entry('gemini-3.1-flash-lite-image', 'Nano Banana 2 Lite', 'vision', 'specialized', images, 'Image'),
  entry('gemini-3-pro-image', 'Nano Banana Pro', 'vision', 'specialized', images, 'Image'),
  entry('gemini-transcribe-1', 'Gemini Transcribe 1', 'audio', 'specialized', transcribe, 'Mic'),
  entry('gemini-transcribe-live-1', 'Gemini Transcribe Live 1', 'live', 'specialized', transcribe, 'Mic'),
  entry('gemini-3.5-transcribe', 'Gemini 3.5 Transcribe', 'audio', 'specialized', transcribe, 'Mic'),
  entry('gemini-3.8-flash-tts', 'Gemini 3.8 Flash TTS', 'audio', 'specialized', tts, 'Mic'),
  entry('gemini-3.8-flash-lite-tts', 'Gemini 3.8 Flash-Lite TTS', 'audio', 'specialized', tts, 'Mic'),
  entry('gemini-live-1', 'Gemini Live 1', 'live', 'specialized', live, 'Mic'),
  entry('gemini-live-duplex-1', 'Gemini Live Duplex 1', 'live', 'specialized', live, 'Mic'),
  entry('gemini-4-live', 'Gemini 4 Live', 'live', 'specialized', live, 'Mic'),
  entry('gemini-4-live-translate', 'Gemini 4 Live Translate', 'live', 'specialized', translate, 'Mic'),
  entry('gemini-3.8-live', 'Gemini 3.8 Live', 'live', 'specialized', live, 'Mic'),
  entry('gemini-3.8-live-extended-thinking', 'Gemini 3.8 Live Extended Thinking', 'live', 'specialized', live, 'Mic'),
  entry('gemini-omni-1.2-flash', 'Gemini Omni Flash', 'video', 'specialized', video, 'Image'),
];

export const selectableChatModels = GEMINI_MODELS.filter(model => model.chatAvailability === 'free');
const chatIds = new Set(selectableChatModels.map(model => model.id));
export function isSelectableChatModel(model: unknown): model is string {
  return typeof model === 'string' && chatIds.has(model);
}

// Only saved preferences are normalized; explicit server requests must be rejected if invalid.
export function normalizeSavedChatModel(model: unknown): string {
  return isSelectableChatModel(model) ? model : DEFAULT_GEMINI_MODEL_ID;
}

export function getGeminiModelById(modelId?: string): GeminiModelInfo {
  return GEMINI_MODELS.find(model => model.id === normalizeSavedChatModel(modelId))!;
}
