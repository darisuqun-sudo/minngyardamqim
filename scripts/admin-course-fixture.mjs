import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { adminCourseCatalog, adminCourseLevels, courseDraftText } from '../src/adminCourseCatalog.ts';
import { AdminCourseWorkspace } from '../src/components/AdminCourseWorkspace.tsx';

assert.deepEqual(adminCourseCatalog.map(({ lesson }) => lesson), Array.from({ length: 32 }, (_, index) => index + 1));
assert.ok(adminCourseCatalog.every(({ title, goal, example }) => title && goal && example));
assert.deepEqual(adminCourseLevels.map(({ id }) => adminCourseCatalog.filter(({ level }) => level === id).length), [16, 8, 8]);
assert.ok(Object.isFrozen(adminCourseCatalog) && adminCourseCatalog.every(Object.isFrozen));
assert.deepEqual(courseDraftText('  ماۋزۇ  ', '  مىسال '), { title: 'ماۋزۇ', example: 'مىسال' });
assert.equal(courseDraftText('', 'مىسال'), null);
assert.equal(courseDraftText('ماۋزۇ', 'x'.repeat(4001)), null);
let saves = 0;
const html = renderToStaticMarkup(createElement(AdminCourseWorkspace, {
  drafts: [{ lesson: 1, title: '<private-draft>', example: 'شەخسىي مىسال' }],
  onSave: () => { saves++; },
}));
assert.equal(saves, 0, 'mounting or previewing must not save data');
assert.equal([...html.matchAll(/<option /g)].length, 32);
assert.match(html, /<optgroup label="باشلانغۇچ"/);
assert.doesNotMatch(html, /98 نومۇرلۇق شەرت/);
assert.match(html, /شەخسىي مىسال/);
assert.match(html, /&lt;private-draft&gt;/);
assert.match(html, /href="\/ustaz\/learn#lesson-1"/);
assert.doesNotMatch(html, /<private-draft>/);
console.log('PASS: 32 published lesson summaries and 3 levels; private draft preview boundary and text limits');
