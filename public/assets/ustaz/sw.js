'use strict';
const CACHE = 'ustaz-learning-v12';
const scope = new URL(self.registration.scope);
const isCourseScope = scope.pathname === '/ustaz/';
const course = new URL('learn', scope).href;
const assets = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png'].map(file => new URL(file, scope).href);

async function isCourseResponse(response) {
  if (!response.ok || response.redirected
    || !response.headers.get('content-type')?.includes('text/html')
    || /\b(?:private|no-store)\b/i.test(response.headers.get('cache-control') ?? '')) return false;
  return (await response.clone().text()).includes('<meta name="ustaz-app" content="course">');
}

self.addEventListener('install', event => event.waitUntil((async () => {
  if (isCourseScope) {
    const response = await fetch(course, { cache: 'reload' });
    if (!await isCourseResponse(response)) throw new Error('The course was unavailable');
    const cache = await caches.open(CACHE);
    await cache.addAll(assets);
    await cache.put(course, response);
  }
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  // Retire the legacy worker accidentally registered under /assets/ustaz/.
  if (!isCourseScope) {
    await self.registration.unregister();
    return;
  }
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
  if (request.mode === 'navigate' && url.href === course) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      let response;
      try {
        response = await fetch(request, { cache: 'no-cache' });
        if (await isCourseResponse(response)) {
          try { await cache.put(course, response.clone()); } catch { /* Online response is still usable. */ }
          return response;
        }
      } catch { /* Use the last known good course when offline. */ }
      return (await cache.match(course)) ?? response ?? Response.error();
    })());
  } else if (request.mode !== 'navigate' && assets.includes(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(request)) ?? fetch(request);
    })());
  }
});
