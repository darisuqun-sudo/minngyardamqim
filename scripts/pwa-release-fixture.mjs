import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import vm from 'node:vm';

const origin = 'https://fixture.invalid';
const manifest = JSON.parse(await readFile('dist/manifest.json', 'utf8'));
assert.equal(manifest.lang, 'ug');
assert.equal(manifest.short_name, 'مىنىڭ ياردەمچىم');
assert.ok(manifest.name.startsWith(manifest.short_name));
assert.equal(manifest.dir, 'rtl');
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.start_url, '/');
assert.ok(manifest.icons.some(({ purpose }) => purpose === 'maskable'));
for (const icon of manifest.icons) await access('dist' + icon.src);
const html = await readFile('dist/index.html', 'utf8');
assert.match(html, /<html lang="ug" dir="rtl">/);
assert.doesNotMatch(html, /user-scalable=no/);
assert.doesNotMatch(html, /id="startup-fallback"/);

const handlers = new Map();
const deleted = [];
const records = new Map();
const runnerPath='/assets/isolated-runner-v1.html';
const runnerHtml=await readFile('dist'+runnerPath,'utf8');
const runnerCsp=JSON.parse(await readFile('vercel.json','utf8')).headers.find(r=>r.source===runnerPath).headers.find(h=>h.key==='Content-Security-Policy').value;
const shellKey = 'minngyardamqim-shell-v11';
let offline = false;
let version = 'first';
let missingAsset = false;
let misroutedAsset = false;
let gatewayFailure=false;
let hang=false;
let cacheControl = 'public, max-age=0';
let networkCalls = 0;

function urlFor(request) {
  return new URL(typeof request === 'string' ? request : request.url, origin);
}
const basename = (request) => urlFor(request).pathname;
function mockFetch(request,options={}) {
  networkCalls++;
  if (offline || (missingAsset && basename(request) === '/assets/new.css')) {
    throw new Error('Network unavailable');
  }
  const path = basename(request);
  if(hang&&path==='/'&&options.signal)return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(Error('timeout')),{once:true}));
  const isShell = path === '/' || path === '/index.html';
  const body = isShell
    ? (version === 'built' ? html : '<script src="/assets/' + version + '.js"></script><link href="/assets/' + version + '.css">')
    : path===runnerPath?runnerHtml:path;
  const response = new Response(body, {
    status:isShell&&gatewayFailure?503:200,
    headers: { 'content-security-policy':path===runnerPath?runnerCsp:'', 'content-type': isShell || path===runnerPath || (misroutedAsset && path === '/assets/new.js') ? 'text/html; charset=utf-8' : path.endsWith('.js') ? 'text/javascript' : path.endsWith('.css') ? 'text/css' : 'application/octet-stream', 'cache-control': cacheControl },
  });
  Object.defineProperty(response, 'type', { value: 'basic' });
  return Promise.resolve(response);
}
const cache = {
  async match(req) { return records.get(basename(req))?.clone(); },
  async put(req, res) { records.set(basename(req), res.clone()); },
  async addAll(paths) {
    const responses = await Promise.all(paths.map(async (path) => [path, await mockFetch(path)]));
    for (const [path, response] of responses) await this.put(path, response);
  },
};

let activated = false;
let claimed = false;
vm.runInNewContext(await readFile('dist/sw.js', 'utf8'), {
  fetch: mockFetch, URL, Response, AbortController, setTimeout:(fn)=>setTimeout(fn,20),clearTimeout,
  self: {
    location: { origin },
    addEventListener(name, listener) { handlers.set(name, listener); },
    async skipWaiting() { activated = true; },
    clients: { async claim() { claimed = true; } },
  },
  caches: {
    async open(key) { assert.equal(key, shellKey); return cache; },
    async keys() { return ['minngyardamqim-v1', shellKey, 'minngyardamqim-shell-obsolete', 'another-app']; },
    async delete(key) { deleted.push(key); },
  },
});
function event(name, request) {
  let result;
  handlers.get(name)({ request, waitUntil(promise) { result = promise; }, respondWith(promise) { result = promise; } });
  return result;
}
function request(path, options = {}) {
  return { url: new URL(path, origin).href, method: 'GET', mode: 'navigate', destination: 'document', headers: new Headers(), ...options };
}

version = 'built';
await event('install');
const builtAssets = [...html.matchAll(/(?:href|src)="(\/assets\/[^"?#]+\.(?:js|css))"/g)].map((match) => match[1]);
assert.ok(builtAssets.length >= 2);
const offlineAssets = [...html.matchAll(/<meta name="offline-shell-asset" content="(\/assets\/[a-zA-Z0-9_.-]+\.(?:js|css))">/g)].map(match => match[1]);
assert.equal(offlineAssets.length, [...html.matchAll(/<meta name="offline-shell-asset"/g)].length);
for (const name of ['BlueprintView', 'AssistantChatView', 'CalendarView', 'KnowledgeBaseView',
  'ProjectsHubView', 'HabitsAndFinanceView', 'ProductivityView', 'FocusToolsView',
  'DailyStandupView', 'PromptLabView', 'VoiceMemosView', 'OKRGoalsView', 'MindfulnessView',
  'AnalyticsView','CodingStudioView','ImageStudioView','LanguageTutorView','ContractBuilderView','WebReaderView','DocExporterView','FlashcardsView','MindMapView','CloudSyncView','SettingsSyncView','CommandPaletteModal','VoiceAssistantModal','MorningBriefingModal','GoogleDriveModal']) {
  assert.ok(offlineAssets.some(asset => asset.startsWith('/assets/' + name + '-')), name);
}
builtAssets.push(...offlineAssets);
assert.ok(!offlineAssets.some(asset=>asset.includes('SupabaseAdminView')));

for (const asset of builtAssets) {
  await access('dist' + asset);
  assert.ok(records.has(asset));
}
assert.ok(records.has(runnerPath));
assert.equal(activated, true);
await event('activate');
assert.deepEqual(deleted.sort(), ['minngyardamqim-shell-obsolete', 'minngyardamqim-v1']);
assert.equal(claimed, true);

offline = true;
assert.equal(await (await event('fetch', request('/'))).text(), html);
assert.equal(await (await event('fetch', request(runnerPath))).text(),runnerHtml);
let calls = networkCalls;
assert.equal(await (await event('fetch', request(builtAssets[0], { mode: 'same-origin', destination: 'script' }))).text(), builtAssets[0]);
assert.equal(networkCalls, calls);
for (const path of ['/api', '/api/account/session', '/api/admin/overview', '/API/health', '/admin', '/admin/', '/yusuf', '/assets/ai-news/published.json', '/assets/ai-resources/published.json', '/?private=do-not-cache', 'https://other.invalid/']) {
  assert.equal(event('fetch', request(path)), undefined, path);
}
assert.equal(event('fetch', request('/', { method: 'POST' })), undefined);
assert.equal(event('fetch', request('/', { headers: new Headers({ authorization: 'fixture-only' }) })), undefined);
assert.equal(event('fetch', request('/assets/file.js', { mode: 'same-origin', destination: 'script', headers: new Headers({ range: 'bytes=0-10' }) })), undefined);
assert.equal(networkCalls, calls);

offline = false;
gatewayFailure=true;
assert.equal(await (await event('fetch', request('/'))).text(),html);
gatewayFailure=false;
hang=true;
assert.equal(await (await event('fetch',request('/'))).text(),html);
hang=false;
version = 'new';
missingAsset = true;
assert.equal(await (await event('fetch', request('/'))).text(), html);
assert.equal(await (await cache.match('/')).text(), html);
missingAsset = false;
misroutedAsset = true;
assert.equal(await (await event('fetch', request('/'))).text(), html);
assert.equal(await cache.match('/assets/new.js'), undefined);
misroutedAsset = false;
assert.match(await (await event('fetch', request('/'))).text(), /new\.js/);
assert.match(await (await cache.match('/')).text(), /new\.js/);

version = 'private';
cacheControl = 'private, no-store';
assert.match(await (await event('fetch', request('/'))).text(), /private\.js/);
assert.match(await (await cache.match('/')).text(), /new\.js/);
cacheControl = 'public';
offline = true;
assert.match(await (await event('fetch', request('/'))).text(), /new\.js/);
console.log('PASS PWA manifest and built assets, warmed offline shell, safe update fallback, private-route exclusion, and own-cache cleanup');

