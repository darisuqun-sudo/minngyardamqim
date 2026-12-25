import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const config=JSON.parse(await fs.readFile(new URL('../vercel.json',import.meta.url),'utf8'));
const all=config.headers.find(h=>h.source==='/(.*)');
const admin=config.headers.find(h=>h.source==='/yusuf');
const values=rule=>Object.fromEntries(rule.headers.map(h=>[h.key.toLowerCase(),h.value]));
const a=values(all), owner=values(admin);
assert.equal(a['x-content-type-options'],'nosniff'); assert.equal(a['x-frame-options'],'DENY'); assert.equal(a['referrer-policy'],'strict-origin-when-cross-origin');
assert.equal(a['permissions-policy'],'geolocation=(), payment=(), usb=()');assert.doesNotMatch(a['permissions-policy'],/microphone|camera/);
for(const directive of ["base-uri 'self'","object-src 'none'","frame-ancestors 'none'","form-action 'self'","connect-src 'self' https://api.github.com","frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com blob:","worker-src 'self' blob:","manifest-src 'self'"])assert.ok(a['content-security-policy'].split('; ').includes(directive));
const policy=a['content-security-policy'].split('; ');
const scripts=policy.find(x=>x.startsWith('script-src '));
const inlineHash=async file=>{const html=await fs.readFile(file,'utf8');const match=html.match(/<script>([\s\S]*?)<\/script>/);assert.ok(match,file);return "'sha256-"+createHash('sha256').update(match[1]).digest('base64')+"'"};
const courseHashes=await Promise.all(['public/assets/ustaz/index.html','public/assets/ustaz/projects.html'].map(inlineHash));
assert.equal(scripts,"script-src 'self' "+courseHashes.join(' '));
assert.ok(policy.includes("default-src 'self'")&&policy.includes("script-src-attr 'none'"));
assert.doesNotMatch(a['content-security-policy'],/script-src[^;]*(unsafe-eval|unsafe-inline|data:|https:|blob:)/);
const runner=config.headers.find(r=>r.source==='/assets/isolated-runner-v1.html');
const isolated=values(runner), isolatedPolicy=isolated['content-security-policy'].split('; ');
const runnerHash=await inlineHash('public/assets/isolated-runner-v1.html');
assert.equal(isolatedPolicy.find(x=>x.startsWith('script-src ')),"script-src "+runnerHash+" 'unsafe-eval'");
for(const d of ["default-src 'none'","connect-src 'none'","worker-src blob:","object-src 'none'","form-action 'none'","frame-ancestors 'self'","sandbox allow-scripts","script-src-attr 'none'"])assert.ok(isolatedPolicy.includes(d),d);
assert.equal(isolated['x-frame-options'],'SAMEORIGIN');
const worker=await fs.readFile('public/sw.js','utf8');
assert.ok(worker.includes('const RUNNER_POLICY = '+JSON.stringify(isolated['content-security-policy'])), 'cached runner must validate exact scoped header');assert.equal(isolated['x-robots-tag'],'noindex, nofollow');
assert.doesNotMatch(isolated['content-security-policy'],/allow-same-origin|unsafe-inline/);
assert.ok(config.headers.indexOf(all)<config.headers.indexOf(runner));
const clientRunner=await fs.readFile('src/utils/isolatedRunner.ts','utf8');
assert.match(clientRunner,/iframe\.src='\/assets\/isolated-runner-v1\.html'/);
assert.match(clientRunner,/setAttribute\('sandbox','allow-scripts'\)/);
assert.ok(clientRunner.indexOf("event.origin!=='null'")<clientRunner.indexOf("postMessage({kind:'minng-runner-start',code}"));
assert.doesNotMatch(clientRunner,/new Function|srcdoc|allow-same-origin/);


assert.equal(a['content-security-policy-report-only'],a['content-security-policy']);assert.doesNotMatch(a['content-security-policy-report-only'],/report-uri|report-to|unsafe-eval/);
assert.equal(owner['cache-control'],'no-store');assert.equal(owner['x-robots-tag'],'noindex, nofollow');
for(const s of ["default-src 'self'","script-src 'self'","connect-src 'self'","object-src 'none'","base-uri 'self'","form-action 'self'","frame-ancestors 'none'","frame-src 'none'"])assert.ok(owner['content-security-policy'].split('; ').includes(s));
assert.doesNotMatch(owner['content-security-policy'],/script-src[^;]*(unsafe-inline|unsafe-eval)/);
assert.ok(config.headers.indexOf(all)<config.headers.indexOf(admin));
assert.ok(config.headers.some(h=>h.source==='/ustaz/sw.js'&&values(h)['cache-control']==='no-cache'));
assert.ok(config.rewrites.some(h=>h.source==='/ustaz/learn'));assert.ok(config.rewrites.some(h=>h.source==='/api/(.*)'));
console.log('PASS static security headers: nosniff, clickjacking prevention, referrer controls, minimal feature permissions, stricter private-admin CSP, course and API routing preserved');
for(const file of await fs.readdir(new URL('../src/components/',import.meta.url))){
 if(!file.endsWith('.tsx'))continue;
 const source=await fs.readFile(new URL('../src/components/'+file,import.meta.url),'utf8');
 assert.doesNotMatch(source,/[\u0600-\u06ff] +& +[\u0600-\u06ff]/,file);
}
