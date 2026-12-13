const CACHE_NAME = 'minngyardamqim-shell-v2';
const LEGACY_CACHE_NAME = 'minngyardamqim-v1';
const SHELL = '/';
const STATIC_PATHS = ['/manifest.json', '/icon.svg'];
const STATIC_TYPES = new Set(['script', 'style', 'image', 'font']);

function readShellAssets(html) {
  return [...new Set([...html.matchAll(/(?:href|src)="(\/assets\/[^"?#]+\.(?:js|css))"/g)]
    .map((match) => match[1]))];
}

async function cacheShell(cache, response) {
  if (!response.ok || response.redirected || !response.headers.get('content-type')?.includes('text/html')
    || /\b(?:private|no-store)\b/i.test(response.headers.get('cache-control') ?? '')) {
    return false;
  }

  const assets = readShellAssets(await response.clone().text());
  if (!assets.length) return false;
  const missing = (await Promise.all(assets.map(async (path) => await cache.match(path) ? null : path))).filter(Boolean);
  await cache.addAll(missing);
  await cache.put(SHELL, response.clone());
  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const response = await fetch(SHELL, { cache: 'reload' });
    if (!await cacheShell(cache, response)) throw new Error('The app shell was unavailable');
    await cache.addAll(STATIC_PATHS);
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
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request, { cache: 'no-cache' });
    try {
      await cacheShell(cache, response);
    } catch {
      // Keep serving the online response if the browser cannot cache it.
    }
    return response;
  } catch {
    return (await cache.match(SHELL)) ?? Response.error();
  }
}

async function publicAsset(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic' && !response.redirected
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
    if (url.pathname === SHELL || url.pathname === '/index.html') {
      event.respondWith(publicNavigation(request));
    }
    return;
  }
  if (STATIC_PATHS.includes(url.pathname)
    || (url.pathname.startsWith('/assets/') && STATIC_TYPES.has(request.destination))) {
    event.respondWith(publicAsset(request));
  }
});
