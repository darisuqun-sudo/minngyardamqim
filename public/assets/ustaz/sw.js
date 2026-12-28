'use strict';
const CACHE = 'ustaz-learning-v38';
const scope = new URL(self.registration.scope);
const isCourseScope = scope.pathname === '/ustaz/';
const pages = new Map([['learn','course'],['projects','projects']].map(([path, marker]) => [new URL(path, scope).href, marker]));
const assets = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'progress-transfer.js'].map(file => new URL(file, scope).href).concat(new URL('/assets/appearance-v1.css',scope).href,new URL('/assets/appearance-v1.js',scope).href,new URL('/assets/account-vault-v5.js', scope).href,new URL('/assets/fonts/ukij-ekran-20110217.ttf',scope).href, ...['01_clean','02_evidence','03_approval','04_local_web','05_evaluate'].map(name=>new URL('/assets/ustaz/starter/'+name+'.py.txt',scope).href));

async function isPageResponse(response, marker) {
  if (!response.ok || response.redirected
    || !response.headers.get('content-type')?.includes('text/html')
    || /\b(?:private|no-store)\b/i.test(response.headers.get('cache-control') ?? '')) return false;
  return (await response.clone().text()).includes('<meta name="ustaz-app" content="'+marker+'">');
}

self.addEventListener('install', event => event.waitUntil((async () => {
  if (isCourseScope) {
    const responses = await Promise.all([...pages].map(async ([url, marker]) => {
      const response = await fetch(url, { cache: 'reload' });
      if (!await isPageResponse(response, marker)) throw new Error('The learning page was unavailable');
      return [url, response];
    }));
    const cache = await caches.open(CACHE);
    await cache.addAll(assets);
    await Promise.all(responses.map(([url, response]) => cache.put(url, response)));
  }
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  if (!isCourseScope) { await self.registration.unregister(); return; }
  for (const key of await caches.keys()) {
    if (key.startsWith('ustaz-learning-') && key !== CACHE) await caches.delete(key);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const { request } = event;
  if (!isCourseScope || request.method !== 'GET' || request.headers.has('authorization')
    || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin || url.search) return;
  url.hash = ''; // Lesson links change location, not the cached document.
  const marker = pages.get(url.href);
  if (request.mode === 'navigate' && marker) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      let response;
      const fallback=await cache.match(url.href);
      const controller=typeof AbortController==='function'?new AbortController():undefined;
      const timeout=fallback&&controller?setTimeout(()=>controller.abort(),6000):undefined;
      try {
        response = await fetch(request, { cache: 'no-cache', signal:controller?.signal });
        if (await isPageResponse(response, marker)) {
          try { await cache.put(url.href, response.clone()); } catch {}
          return response;
        }
      } catch {} finally {if(timeout!==undefined)clearTimeout(timeout)}
      return fallback ?? response ?? Response.error();
    })());
  } else if (request.mode !== 'navigate' && assets.includes(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(request)) ?? fetch(request);
    })());
  }
});
