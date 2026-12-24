export const courseProgressKey = 'ai-ustaz-pilot-v1';
export const courseLessonCount = 32;
export const spacedReviewDays = [1, 3, 7] as const;
const dayMs = 86400000;
type ScheduledReview = { lesson: number, dueAt: number, step: number };
const index = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < courseLessonCount;

export function readCourseProgress(raw: unknown, now = Date.now()) {
  if (!raw || typeof raw !== 'object') return undefined;
  const { active, done, best, review, spacing, drafts } = raw as {
    active?: unknown, done?: unknown, best?: Record<number, unknown>, review?: unknown, spacing?: unknown, drafts?: unknown,
  };
  const passed = new Set<number>(Array.isArray(done) ? done.filter(index) : []);
  const frontier = [...Array(courseLessonCount).keys()].find(i => !passed.has(i));
  const current = index(active) ? active : (frontier ?? 0);
  const end = current < 24 ? 24 : current < 28 ? 28 : 32;
  const resume = !passed.has(current) ? current
    : [...Array(end - current - 1).keys()].map(i => current + 1 + i).find(i => !passed.has(i)) ?? frontier;
  const needsReview = Array.isArray(review) ? review.find(index) : undefined;
  const scheduledReviews: ScheduledReview[] = [];
  if (spacing && typeof spacing === 'object' && !Array.isArray(spacing)) {
    for (let lesson = 0; lesson < courseLessonCount; lesson++) {
      const record = (spacing as Record<number, { startedAt?: number, dueAt?: number, step?: number } | null>)[lesson];
      if (!record) continue;
      const { startedAt, dueAt, step } = record;
      if (typeof startedAt !== 'number' || !Number.isSafeInteger(startedAt) || startedAt < 1 ||
          typeof dueAt !== 'number' || !Number.isSafeInteger(dueAt) || dueAt < startedAt + dayMs || dueAt > 4102444800000 ||
          typeof step !== 'number' || !Number.isInteger(step) || step < 0 || step >= spacedReviewDays.length) continue;
      scheduledReviews.push({ lesson, dueAt, step });
    }
  }
  scheduledReviews.sort((left,right) => left.dueAt-right.dueAt || left.lesson-right.lesson);
  const dueCount = scheduledReviews.filter(item => item.dueAt <= now).length;
  const nextReview = scheduledReviews[0];
  const score = best && typeof best === 'object' ? best[current] : undefined;
  const levels = [[0,16],[16,24],[24,32]].map(([start,end])=>({done:[...passed].filter(i=>i>=start&&i<end).length,total:end-start}));
  const tested = Array.from({length:courseLessonCount},(_,i)=>best&&typeof best==='object'?best[i]:undefined).filter(n=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=100).length;
  const practiced = Array.from({length:courseLessonCount},(_,i)=>drafts&&typeof drafts==='object'?(drafts as Record<number,unknown>)[i]:undefined).filter(n=>typeof n==='string'&&Boolean(n.trim())).length;
  return { current, resume, needsReview, completed: passed.size, dueCount, nextReview, levels, tested, practiced,
    score: typeof score === 'number' && Number.isInteger(score) && score >= 0 && score <= 100 ? score : undefined };
}

export function courseLink(lessonIndex?: number, panel = 'lesson') {
  return '/ustaz/learn' + (index(lessonIndex) ? '#' + panel + '-' + (lessonIndex + 1) : '');
}

export const courseTopics = [
  'سۈنئىي ئەقىلنىڭ ئاساسى','تىل مودېلى ۋە كۆرسەتمە','جاۋابنى دەلىللەش','Python دا خەۋەر تاللاش',
  'JSON ۋە API','مودېل نەتىجىسىنى ئۆلچەش','مەنبەلىك جاۋاب (RAG)','تەستىقلىق خەۋەر Agent',
  'تۇنجى Python پروگراممىسى','ئۇيغۇرچە JSON','فۇنكسىيە بىلەن تاللاش','تەكرار خەۋەرنى ئايرىش',
  'Git تارىخى','API جاۋابىنى تەكشۈرۈش','خاتا كىرگۈزۈشنى سىناش','خەۋەر لايىھىسى تۈرى',
  'سانلىق مەلۇماتنى تەييارلاش','سېلىشتۇرما ۋە خاتالىق','ھۆججەتنى پارچىلاش','ئىزدەش ۋە دەلىل',
  'مەنبە ۋە زىددىيەت','Agent نىڭ ھالىتى ۋە چېكى','ياردەمچىنى سىناش','ھۆججەت ياردەمچىسى تۈرى',
  'مۇلازىمەت كېلىشىمى','سۈرئەت، خاتالىق ۋە چىقىم','چەكلىك ئېلان ۋە قايتۇرۇش','نەشر قارارى',
  'تەتقىقات سوئالى','سۆز ماسلىقى ۋە ۋېكتور','مۇستەقىل سىناق','ئۇيغۇرچە ئىزدەش تەجرىبىسى',
] as const;
