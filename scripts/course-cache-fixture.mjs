import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const course = 'https://fixture.invalid/ustaz/learn';
const notebook = 'https://fixture.invalid/ustaz/projects';
const notebookHtml = '<meta name="ustaz-app" content="projects"><h1>Notebook</h1>';
const valid = '<meta name="ustaz-app" content="course"><h1>Course</h1>';
const wrong = '<h1>Wrong assistant shell</h1>';
const response = (text, cache = 'public') => new Response(text, { headers: { 'content-type': 'text/html', 'cache-control': cache } });
const worker = await readFile('dist/assets/ustaz/sw.js', 'utf8');
const config = JSON.parse(await readFile('vercel.json', 'utf8'));
assert.equal(config.trailingSlash, false);
assert.ok(config.rewrites.some(x => x.source === '/ustaz/projects' && x.destination === '/assets/ustaz/projects.html'));
assert.match(await readFile('dist/assets/ustaz/projects.html','utf8'), /content="projects"/);
assert.ok(config.rewrites.some(x => x.source === '/ustaz/learn' && x.destination === '/assets/ustaz/index.html'));
const html = await readFile('dist/assets/ustaz/index.html','utf8');
assert.ok(html.includes('<meta name="ustaz-app" content="course">'));

function fixture(path = '/ustaz/') {
  const events = new Map();
  const stored = new Map();
  const deletes = [];
  let mode = 'course', unregistered = false;
  const registration = {
    scope: 'https://fixture.invalid' + path,
    async unregister() { unregistered = true; },
  };
  vm.runInNewContext(worker, {
    URL, Response, AbortController,setTimeout:(fn)=>setTimeout(fn,20),clearTimeout,
    self: { registration, skipWaiting: async () => {}, clients: { claim: async () => {} }, addEventListener: (event, cb) => events.set(event, cb) },
    caches: {
      keys: async () => ['ustaz-learning-v11', 'ustaz-learning-v12', 'ustaz-learning-v13','other'],
      delete: async key => { deletes.push(key); },
      open: async () => ({
        match: async req => stored.get(typeof req === 'string' ? req : req.url)?.clone(),
        put: async (url, data) => { stored.set(url, data.clone()); },
        addAll: async urls => urls.forEach(url => stored.set(url, new Response('asset'))),
      }),
    },
    fetch: async (request,options={}) => {
      if(mode==='slow'&&options.signal)return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(Error('timeout')),{once:true}));
      if (mode === 'offline') throw new Error('offline');
      if (mode === 'private') return response(valid + 'Private', 'no-store');
      if (mode === 'wrong') return response(wrong);
      return response((typeof request==='string'?request:request.url)===notebook?notebookHtml:valid);
    },
  });
  function dispatch(name, pathname = '/ustaz/learn', options = {}) {
    let answer;
    events.get(name)({
      request: { url: new URL(pathname, course).href, method: 'GET', mode: 'navigate', headers: new Headers(), ...options },
      respondWith(p) { answer = p; },
      waitUntil(p) { answer = p; },
    });
    return answer;
  }
  return { dispatch, stored, deletes, setMode: value => { mode = value; }, unregistered: () => unregistered };
}

const f = fixture();
await f.dispatch('install');
await f.dispatch('activate');
assert.deepEqual(f.deletes, ['ustaz-learning-v11','ustaz-learning-v12','ustaz-learning-v13']);
assert.ok(f.stored.has(course));
assert.ok(f.stored.has(notebook));
assert.ok(f.stored.has('https://fixture.invalid/ustaz/progress-transfer.js'));
assert.ok(f.stored.has('https://fixture.invalid/assets/account-vault-v5.js'));
assert.ok(f.stored.has('https://fixture.invalid/assets/appearance-v1.css'));
assert.ok(f.stored.has('https://fixture.invalid/assets/appearance-v1.js'));
assert.ok(f.stored.has('https://fixture.invalid/assets/fonts/ukij-ekran-20110217.ttf'));
for (const name of ['01_clean','02_evidence','03_approval','04_local_web','05_evaluate']){
  const path='/assets/ustaz/starter/'+name+'.py.txt';
  assert.ok(f.stored.has('https://fixture.invalid'+path));
  assert.equal(await (await f.dispatch('fetch',path,{mode:'cors'})).text(),'asset');
  assert.ok((await readFile('dist'+path,'utf8')).includes('unittest'));
}
assert.equal(f.dispatch('fetch', '/ustaz/learn/'), undefined);
assert.equal(f.dispatch('fetch', '/ustaz/unknown'), undefined);
assert.equal(f.dispatch('fetch', '/ustaz/learn?test=1'), undefined);
assert.equal(f.dispatch('fetch', '/ustaz/learn', { headers: new Headers({ authorization: 'test-only' }) }), undefined);
f.setMode('wrong');
assert.equal(await (await f.dispatch('fetch')).text(), valid);
f.setMode('private');
assert.equal(await (await f.dispatch('fetch')).text(), valid);
f.setMode('slow');
assert.equal(await (await f.dispatch('fetch')).text(),valid);
f.setMode('offline');
assert.equal(await (await f.dispatch('fetch')).text(), valid);
assert.equal(await (await f.dispatch('fetch', '/ustaz/projects')).text(), notebookHtml);
assert.equal(await (await f.dispatch('fetch', '/ustaz/learn#lesson-2')).text(), valid);
const bad = fixture();
bad.setMode('wrong');
await assert.rejects(bad.dispatch('install'));
assert.equal(bad.stored.size, 0);
const legacy = fixture('/assets/ustaz/');
await legacy.dispatch('install');
await legacy.dispatch('activate');
assert.ok(legacy.unregistered());
assert.deepEqual(legacy.deletes, []);
console.log('PASS canonical course route, offline-course recovery, wrong-shell rejection, and legacy worker cleanup');
