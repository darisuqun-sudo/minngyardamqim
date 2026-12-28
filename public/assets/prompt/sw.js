const CACHE='intil-prompt-course-v4',PAGE='/prompt/learn';
const POLICY="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self'; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; script-src-attr 'none'";
const ASSETS=['/assets/appearance-v1.css','/assets/appearance-v1.js','/assets/prompt/app.js','/assets/prompt/capstone.js','/assets/prompt/state.js','/assets/prompt/lessons.js','/assets/prompt/style.css','/assets/account-vault-v5.js?prompt=v1','/assets/fonts/ukij-ekran-20110217.ttf','/assets/assistant-brand-book-03.webp'];
async function validPage(r){return r.ok&&!r.redirected&&r.headers.get('content-security-policy')===POLICY&&(r.headers.get('content-type')||'').includes('text/html')&&!/no-store|private/i.test(r.headers.get('cache-control')||'')&&(await r.clone().text()).includes('<meta name="intil-prompt-app" content="course">')}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const c=await caches.open(CACHE),response=await fetch(PAGE,{cache:'reload',credentials:'omit'});
 if(!await validPage(response))throw Error('invalid course shell');
 const files=await Promise.all(ASSETS.map(async url=>{const file=await fetch(url,{cache:'reload',credentials:'omit'});const type=file.headers.get('content-type')||'';if(!file.ok||file.redirected||/no-store|private/i.test(file.headers.get('cache-control')||'')||(url.includes('.js')&&!/(java|ecma)script/i.test(type))||(url.endsWith('.css')&&!type.startsWith('text/css')))throw Error('invalid asset');return [url,file]}));await Promise.all(files.map(([u,r])=>c.put(u,r)));await c.put(PAGE,response);await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('intil-prompt-course-')&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin)return;
 if(r.mode==='navigate'&&u.pathname===PAGE){
  event.respondWith((async()=>{const c=await caches.open(CACHE);const cached=await c.match(PAGE);if(cached&&await validPage(cached))return cached;try{const o=await fetch(r,{cache:'reload',credentials:'omit',signal:AbortSignal.timeout(6000)});if(await validPage(o))return o}catch{}return Response.error()})());return;
 }
 const key=u.pathname+u.search;if(ASSETS.includes(key))event.respondWith((async()=>await (await caches.open(CACHE)).match(key)||fetch(r))());
});
