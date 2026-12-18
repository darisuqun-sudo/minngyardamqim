export const courseProgressKey = 'ai-ustaz-pilot-v1';
export const courseLessonCount = 32;
export const coursePassingScore = 98;
const index = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < courseLessonCount;

export function canOpenCourseLesson(lesson: number, done: Set<number>): boolean {
  if (!index(lesson)) return false;
  const start = lesson < 24 ? 0 : lesson < 28 ? 24 : 28;
  for (let i = 0; start > 0 && i < 24; i++) if (!done.has(i)) return false;
  for (let i = start; i < lesson; i++) if (!done.has(i)) return false;
  return true;
}

export function readCourseProgress(raw: unknown) {
  if (!raw || typeof raw !== 'object') return undefined;
  const { active, done, best, review } = raw as {
    active?: unknown, done?: unknown, best?: Record<number, unknown>, review?: unknown,
  };
  const candidates = new Set(Array.isArray(done) ? done.filter(index) : []);
  const passed = new Set<number>();
  for (let i = 0; i < courseLessonCount; i++) {
    if (candidates.has(i) && canOpenCourseLesson(i, passed)) passed.add(i);
  }
  const frontier = [...Array(courseLessonCount).keys()].find(i => !passed.has(i) && canOpenCourseLesson(i, passed));
  const current = index(active) && canOpenCourseLesson(active, passed) ? active : (frontier ?? 0);
  const end = current < 24 ? 24 : current < 28 ? 28 : 32;
  const start = current < 24 ? 0 : current < 28 ? 24 : 28;
  const resume = [...Array(courseLessonCount).keys()].find(i => i >= start && i < end && !passed.has(i) && canOpenCourseLesson(i, passed)) ?? frontier;
  const needsReview = Array.isArray(review)
    ? review.find(i => index(i) && canOpenCourseLesson(i, passed))
    : undefined;
  const score = best && typeof best === 'object' ? best[current] : undefined;
  return { current, resume, needsReview, completed: passed.size,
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
