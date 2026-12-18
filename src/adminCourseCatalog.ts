import { ustazLessons } from '../server/ustazLessons';

export type AdminCourseDraft = {
  lesson: number;
  title: string;
  example: string;
  updatedAt?: string;
};

export const ADMIN_COURSE_DRAFT_LIMITS = Object.freeze({ title: 180, example: 4000 });
export const adminCourseLevels = [
  { id: 'beginner', label: 'باشلانغۇچ', first: 1, last: 16 },
  { id: 'intermediate', label: 'ئوتتۇرا', first: 17, last: 24 },
  { id: 'advanced', label: 'ئالىي', first: 25, last: 32 },
] as const;

export type AdminCourseLevel = typeof adminCourseLevels[number]['id'];
export type PublishedAdminCourse = Readonly<{
  lesson: number;
  level: AdminCourseLevel;
  title: string;
  goal: string;
  example: string;
}>;

// Source is the release-checked projection of the published course, not learner storage.
export const adminCourseCatalog: readonly PublishedAdminCourse[] = Object.freeze(
  ustazLessons.map(({ title, goal, example }, index) => Object.freeze({
    lesson: index + 1,
    level: index < 16 ? 'beginner' : index < 24 ? 'intermediate' : 'advanced',
    title,
    goal,
    example,
  })),
);

export function courseDraftText(title: string, example: string) {
  const value = { title: title.trim(), example: example.trim() };
  return value.title.length > 0 && value.title.length <= ADMIN_COURSE_DRAFT_LIMITS.title
    && value.example.length > 0 && value.example.length <= ADMIN_COURSE_DRAFT_LIMITS.example
    ? value : null;
}
