import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkNewsArchive, previewNewsDraft } from './news-preview.ts';
import { readPublishedResources } from '../src/aiResourcesEditorial.ts';

const now = new Date();
const manifest = async (directory, topic) => JSON.parse(await readFile(directory + '/assets/' + topic + '/published.json', 'utf8'));
const news = await manifest('public', 'ai-news');
const resources = await manifest('public', 'ai-resources');
assert.deepEqual(checkNewsArchive(await manifest('dist', 'ai-news'), now), checkNewsArchive(news, now));
assert.deepEqual(readPublishedResources(await manifest('dist', 'ai-resources')), readPublishedResources(resources));
const stamp = now.toISOString().slice(0,10);
const candidate = {
  id: 'news-fixture-only', source: 'openai', href: 'https://openai.com/index/editorial-fixture-only/',
  title: 'مەنبە سىنىقى', summary: 'بۇ پەقەت سىناق قىلىشقا ئىشلىتىلىدىغان خەۋەر تېكىستى.', why: 'قەدەم بىلەن تەكشۈرۈش.', sourceDate: stamp,
};
const original = JSON.stringify(news);
const first = previewNewsDraft(candidate, news, now);
assert.equal(first.publication, false);
assert.equal(Object.hasOwn(first.draft, 'publishedAt'), false);
assert.equal(JSON.stringify(news), original);
assert.equal(first.reviewHash, previewNewsDraft(candidate, news, now).reviewHash);
assert.notEqual(first.reviewHash, previewNewsDraft({ ...candidate, summary: candidate.summary + ' يېڭىلاندى.' }, news, now).reviewHash);
assert.throws(() => previewNewsDraft({ ...candidate, id: news.articles[0].id }, news, now), /already published/);
assert.throws(() => previewNewsDraft({ ...candidate, source: news.articles[0].source, href: news.articles[0].href.replace(/\/?$/, '/') }, news, now), /already published/);
assert.throws(() => previewNewsDraft({ ...candidate, href: 'https://example.org/not-approved' }, news, now), /Invalid source/);
assert.throws(() => previewNewsDraft({ ...candidate, sourceDate: '2099-01-01' }, news, now), /Invalid article/);
assert.throws(() => previewNewsDraft({ ...candidate, publishedAt: now.toISOString() }, news, now), /fields must be exact/);
assert.throws(() => checkNewsArchive({version:1,articles:[{...candidate,publishedAt:'2099-01-01T00:00:00Z'}]},now), /future publication/);
console.log('PASS public news and resource manifests, fresh/duplicate/source checks, immutable draft review digest, and no-publication preview');
