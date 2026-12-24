import type { AppLanguage, LanguageLesson } from '../types';

export const LANGUAGE_TUTOR_TOPIC_MAX = 120;
export const LANGUAGE_TUTOR_TEXT_MAX = 4000;
export const languageTargetNames = { en: 'English', tr: 'Turkish', ar: 'Arabic' } as const;
export const explanationLanguageNames: Record<AppLanguage, string> = {
  ug: 'Uyghur (ئۇيغۇر تىلى)', en: 'English', tr: 'Turkish', ar: 'Arabic',
};
export const lessonLevels = ['beginner', 'intermediate', 'advanced'] as const;
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const boundedText = (x: unknown, max: number): x is string =>
  typeof x === 'string' && x.trim().length > 0 && x.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(x);
const normalized = (s: string) => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
export function validLanguageLesson(value: unknown): boolean {
  if (!obj(value) || !boundedText(value.topicTitle, 240) || !Array.isArray(value.dailyWords) || value.dailyWords.length < 2 || value.dailyWords.length > 10) return false;
  const words = value.dailyWords;
  if (!words.every(w => obj(w) && boundedText(w.id, 100) && boundedText(w.word, 200) && boundedText(w.phonetic, 300) &&
    boundedText(w.translation, 300) && boundedText(w.partOfSpeech, 120) && boundedText(w.exampleSentence, 700) && boundedText(w.exampleTranslation, 700))) return false;
  if (new Set(words.map(w => normalized(w.id))).size !== words.length ||
      new Set(words.map(w => normalized(w.word))).size !== words.length ||
      new Set(words.map(w => normalized(w.translation))).size < 2) return false;
  const d = value.dialogue;
  if (!obj(d) || !boundedText(d.title, 240) || !boundedText(d.scenario, 600) || !Array.isArray(d.turns) || d.turns.length < 2 || d.turns.length > 12 ||
      !d.turns.every(t => obj(t) && (t.role === 'speakerA' || t.role === 'speakerB') && boundedText(t.speakerName, 100) && boundedText(t.text, 700) && boundedText(t.translation, 700)) ||
      new Set(d.turns.map(t => t.role)).size !== 2) return false;
  const g = value.grammarTip;
  return obj(g) && ['title', 'rule', 'goodExample', 'badExample', 'explanation'].every(k => boundedText(g[k], 1000));
}
export function validGrammarResult(value: unknown): boolean {
  if (!obj(value) || !boundedText(value.correctedText, 8000) || typeof value.hasErrors !== 'boolean' || typeof value.score !== 'number' ||
      !Number.isFinite(value.score) || value.score < 0 || value.score > 100 ||
      !Array.isArray(value.explanations) || value.explanations.length > 40 ||
      value.hasErrors !== (value.explanations.length > 0) ||
      !value.explanations.every(e => obj(e) && ['errorSnippet','correction','reason','category'].every(k => boundedText(e[k], 1000))) ||
      !Array.isArray(value.tips) || value.tips.length > 10 || !value.tips.every(t => boundedText(t, 1000))) return false;
  return true;
}
export function languageTutorInput(value: unknown, grammar: boolean) {
  if (!obj(value)) return null;
  const targetLanguage = value.targetLanguage === undefined ? 'en' : value.targetLanguage;
  const userLang = value.userLang === undefined ? 'ug' : value.userLang;
  if (typeof targetLanguage !== 'string' || !Object.hasOwn(languageTargetNames, targetLanguage) ||
      typeof userLang !== 'string' || !Object.hasOwn(explanationLanguageNames, userLang)) return null;
  const targetName = languageTargetNames[targetLanguage as keyof typeof languageTargetNames];
  const explanationName = explanationLanguageNames[userLang as AppLanguage];
  if (grammar) return boundedText(value.text, LANGUAGE_TUTOR_TEXT_MAX) ? { targetLanguage, userLang, targetName, explanationName, text: value.text.trim() } : null;
  const level = value.level === undefined ? 'beginner' : value.level;
  const topic = value.topic === undefined ? 'Daily Conversation' : value.topic;
  if (!lessonLevels.includes(level as typeof lessonLevels[number]) || !boundedText(topic, LANGUAGE_TUTOR_TOPIC_MAX)) return null;
  return { targetLanguage, userLang, targetName, explanationName, level, topic: topic.trim() };
}
// Stable answer positions for a lesson; canonical duplicates are never offered twice.
export function languageQuizOptions(words: LanguageLesson['dailyWords'], correct: string): string[] {
  const options = [correct];
  const seen = new Set([normalized(correct)]);
  for (const w of words) {
    const key = normalized(w.translation);
    if (!seen.has(key)) {
      options.push(w.translation);
      seen.add(key);
      if (options.length === 4) break;
    }
  }
  return options.sort((a,b) => a.localeCompare(b));
}
