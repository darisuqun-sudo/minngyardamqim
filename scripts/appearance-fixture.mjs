import assert from 'node:assert/strict';
import fs from 'node:fs';
const css=fs.readFileSync('public/assets/appearance-v1.css','utf8');
const main=fs.readFileSync('src/workspace.css','utf8');
const paletteNames=['light','dark','midnight','oled','sepia'];
function vars(s){return Object.fromEntries([...s.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/g)].map(([,k,v])=>[k,v]))}
function lum(hex){return [0.2126,0.7152,0.0722].reduce((sum,w,i)=>{const v=parseInt(hex.slice(1+i*2,3+i*2),16)/255;return sum+w*(v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4)},0)}
function ratio(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)}
let count=0;
for(const name of paletteNames){
 const selector=name==='light'?':root':':root[data-theme='+name+']';
 const body=css.slice(css.indexOf(selector+'{')+selector.length+1).split('}')[0];
 const p=vars(body);
 function check(a,b,min){assert.ok(p[a]&&p[b],name+': '+a+'/'+b);assert.ok(ratio(p[a],p[b])>=min,name+': '+a+'/'+b+' '+ratio(p[a],p[b]));count++}
 for(const text of ['ink','muted','accent','good','warn'])for(const surface of ['page','surface','soft'])check(text,surface,4.5)
 check('on','accent',4.5);check('heroink','hero',4.5);check('heromuted','hero',4.5);
 for(const c of ['focus','control'])for(const surface of ['page','surface','soft'])check(c,surface,3);
 const mainSelector=name==='light'?'.workspace-shell':name==='dark'?'.dark .workspace-shell':'.theme-'+name+' .workspace-shell';
 const m=vars(main.slice(main.indexOf(mainSelector+' {')+mainSelector.length+2).split('}')[0]);
 for(const [mainKey,courseKey] of Object.entries({canvas:'page',surface:'surface',soft:'soft',ink:'ink',muted:'muted',border:'line',accent:'accent',tint:'soft'}))assert.equal(m['workspace-'+mainKey],p[courseKey],name+': '+mainKey);
}
assert.match(css,/@media\(prefers-color-scheme:dark\)/);
for(const route of ['public/assets/ustaz/index.html','public/assets/ustaz/projects.html','public/assets/prompt/index.html']){
 const s=fs.readFileSync(route,'utf8');assert.match(s,/data-appearance-select/);assert.match(s,/\/assets\/appearance-v1\.css/);assert.match(s,/\/assets\/appearance-v1\.js/);
}
for(const route of ['public/assets/prompt/sw.js','public/assets/ustaz/sw.js']){
 const s=fs.readFileSync(route,'utf8');assert.match(s,/\/assets\/appearance-v1\.css/);assert.match(s,/\/assets\/appearance-v1\.js/);
}
for(const route of ['ustaz-android/build-apk.sh','ustaz-android/MainActivity.java']){
 const s=fs.readFileSync(route,'utf8');assert.match(s,/appearance-v1\.css/);assert.match(s,/appearance-v1\.js/);
}
console.log('PASS '+count+' palette contrast pair checks (WCAG AA text and essential control colors), aligned public workspace tokens, system media and scoped learning cache assets');
