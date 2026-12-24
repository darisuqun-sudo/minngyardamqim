const CACHE_NAME = 'minngyardamqim-shell-v11';
const LEGACY_CACHE_NAME = 'minngyardamqim-v1';
const SHELL = '/';
const RUNNER = '/assets/isolated-runner-v1.html';
const RUNNER_POLICY = "default-src 'none'; script-src 'sha256-Jh8ppWhRvkMFBe5a/05WiapEcl9ntiRupVVkoOusiEY=' 'unsafe-eval'; worker-src blob:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; script-src-attr 'none'; frame-ancestors 'self'; sandbox allow-scripts";
const STATIC_PATHS = ['/manifest.json', '/icon.svg', '/assets/fonts/ukij-ekran-20110217.ttf', '/assets/assistant-brand-book-03.webp'];
const STATIC_TYPES = new Set(['script', 'style', 'image', 'font']);

function readShellAssets(html) {
  const linked = [...html.matchAll(/(?:href|src)="(\/assets\/[^"?#]+\.(?:js|css))"/g)];
  const offline = [...html.matchAll(/<meta name="offline-shell-asset" content="(\/assets\/[a-zA-Z0-9_.-]+\.(?:js|css))">/g)];
  return [...new Set([...linked, ...offline].map((match) => match[1]))];
}

function isUsableBundle(path, response) {
  const type = response.headers.get('content-type') ?? '';
  if (path.endsWith('.js')) return /(?:java|ecma)script/i.test(type);
  if (path.endsWith('.css')) return /^text\/css(?:;|$)/i.test(type);
  return true;
}

async function cacheShell(cache, response, signal) {
  if (!response.ok || response.redirected || !response.headers.get('content-type')?.includes('text/html')
    || /\b(?:private|no-store)\b/i.test(response.headers.get('cache-control') ?? '')) {
    return false;
  }

  const assets = readShellAssets(await response.clone().text());
  if (!assets.length) return false;
  const missing = (await Promise.all(assets.map(async (path) => await cache.match(path) ? null : path))).filter(Boolean);
  const files = await Promise.all(missing.map(async (path) => {
    const file = await fetch(path, { cache: 'reload', signal });
    if (!file.ok || file.redirected || !isUsableBundle(path, file)
      || /\b(?:private|no-store)\b/i.test(file.headers.get('cache-control') ?? '')) {
      throw new Error('The app shell bundle was unavailable');
    }
    return [path, file];
  }));
  await Promise.all(files.map(([path, file]) => cache.put(path, file)));
  if(signal?.aborted)throw Error('Shell update timed out');
  await cache.put(SHELL, response.clone());
  return true;
}

async function isRunnerResponse(response) {
  if(!response?.ok||response.redirected||!response.headers.get('content-type')?.includes('text/html')||
     /\b(?:private|no-store)\b/i.test(response.headers.get('cache-control')??''))return false;
  const csp=response.headers.get('content-security-policy')??'';
  return csp===RUNNER_POLICY&&
    (await response.clone().text()).includes('<meta name="intil-isolated-runner" content="v1">');
}
async function runnerNavigation(request) {
  try {
    const cache=await caches.open(CACHE_NAME);
    const cached=await cache.match(RUNNER);
    if(await isRunnerResponse(cached))return cached;
    const response=await fetch(request,{cache:'reload'});
    if(!await isRunnerResponse(response))return Response.error();
    await cache.put(RUNNER,response.clone());
    return response;
  } catch{return Response.error();}
}
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const response = await fetch(SHELL, { cache: 'reload' });
    if (!await cacheShell(cache, response)) throw new Error('The app shell was unavailable');
    await cache.addAll(STATIC_PATHS);
    const runner=await fetch(RUNNER,{cache:'reload'});
    if(!await isRunnerResponse(runner))throw Error('Isolated runner was unavailable');
    await cache.put(RUNNER,runner);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key === LEGACY_CACHE_NAME
      || (key.startsWith('minngyardamqim-shell-') && key !== CACHE_NAME)).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function publicNavigation(request) {
  let cache;
  try { cache = await caches.open(CACHE_NAME); } catch { return fetch(request, { cache: 'no-cache' }); }
  const fallback=await cache.match(SHELL).catch(()=>undefined);
  // Only a previously complete shell may be used for a slow update. Never
  // abort a first visit that has no cached fallback, and never cache private responses.
  const controller=typeof AbortController==='function'?new AbortController():undefined;
  const timeout=fallback&&controller?setTimeout(()=>controller.abort(),6000):undefined;
  try {
    const response = await fetch(request, { cache: 'no-cache', signal:controller?.signal });
    if (fallback && (response.status===429||response.status>=500)) return fallback;
    try {
      await cacheShell(cache, response, controller?.signal);
    } catch {
      return fallback ?? response;
    }
    return response;
  } catch {
    return fallback ?? Response.error();
  } finally { if(timeout!==undefined)clearTimeout(timeout); }
}

async function publicAsset(request) {
  let cache;
  try {
    cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
  } catch {
    return fetch(request);
  }
  const response = await fetch(request);
  if (response.ok && response.type === 'basic' && !response.redirected
    && isUsableBundle(new URL(request.url).pathname, response)
    && !/\b(?:private|no-store)\b/i.test(response.headers.get('cache-control') ?? '')) {
    try {
      await cache.put(request, response.clone());
    } catch {
      // Static assets can still be served while storage is unavailable.
    }
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.search
    || request.headers.has('authorization') || request.headers.has('range')) return;

  if (request.mode === 'navigate') {
    if (url.pathname === RUNNER) {
      event.respondWith(runnerNavigation(request));
    } else if (url.pathname === SHELL || url.pathname === '/index.html') {
      event.respondWith(publicNavigation(request));
    }
    return;
  }
  if (STATIC_PATHS.includes(url.pathname)
    || (url.pathname.startsWith('/assets/') && STATIC_TYPES.has(request.destination))) {
    event.respondWith(publicAsset(request));
  }
});
