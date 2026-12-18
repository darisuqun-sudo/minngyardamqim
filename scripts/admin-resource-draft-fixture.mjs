import assert from 'node:assert/strict';
import { safeResourceDraftSource, validateAdminResourceDraft } from '../src/adminResourceDraft.ts';

const draft = {
  id: 'resource-book-fixture',
  kind: 'book',
  title: '  مودېلنى ئۆلچەش ',
  source: 'https://d2l.ai/chapter_multilayer-perceptrons/underfit-overfit.html#validation-sets',
  summary: ' ئۇيغۇرچە ئوقۇش يېتەكچىسى\nئىككىنچى قۇر ',
  lesson: 17,
  license: ' CC BY-SA 4.0 ',
};
const result = validateAdminResourceDraft(draft);
assert.equal(result.title, 'مودېلنى ئۆلچەش');
assert.equal(result.summary, 'ئۇيغۇرچە ئوقۇش يېتەكچىسى\nئىككىنچى قۇر');
assert.equal(result.source, draft.source);
assert.equal(result.license, 'CC BY-SA 4.0');
assert.equal(Object.hasOwn(result, 'updatedAt'), false);

const video = {
  ...draft, id: 'resource-video-fixture', kind: 'video',
  source: 'https://www.youtube.com/watch?v=aircAruvnKk',
  license: 'تېخى تەكشۈرۈلمىدى', updatedAt: '2026-12-19T00:00:00.000Z',
};
assert.equal(validateAdminResourceDraft(video).source, video.source);
for (const item of [null, [], 'bad', { ...draft, license: '   ' }, { ...draft, lesson: 33 }, { ...draft, lesson: 0 },
  { ...draft, lesson: '17' }, { ...draft, summary: 'x'.repeat(2001) }, { ...draft, id: 'resource-video-wrongkind' },
  { ...draft, updatedAt: 'not-a-date' }]) {
  assert.equal(validateAdminResourceDraft(item), undefined);
}
for (const url of [
  'http://d2l.ai/path', 'https://localhost/', 'https://127.0.0.1/',
  'https://foo.local/', 'https://d2l.ai:1234/', 'https://member@d2l.ai/path',
  'https://d2l.ai/space here', 'mailto:user@example.com',
]) assert.equal(safeResourceDraftSource(url), undefined, url);

console.log('PASS: typed private resource drafts, lesson bounds, rights note, localized text, and safe source links');
