const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('public/assets/ustaz/index.html','utf8');
const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
assert.match(html, /id="home-link" href="\/#\/home" hidden/);
assert.match(html,/<html lang="ug" dir="rtl">/);
assert.doesNotMatch(html,/\b(?:src|href)=["']https?:/);
function boot(storage={},denied=false,location={protocol:'file:'}) {
 class El {
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attributes={};this.textContent='';}
  append(...c){this.children.push(...c);}
  replaceChildren(){this.children=[];}
  setAttribute(k,v){this.attributes[k]=v;}
  focus(){this.focused=true;}
  select(){}
 }
 const nodes=Object.fromEntries(['progress','status','nav','sync-note','lesson','resume','transfer','make-transfer','read-transfer','transfer-note','home-link'].map(id=>[id,new El(id)]));
 nodes['home-link'].hidden=true;
 const ctx=vm.createContext({location,navigator:{},document:{createElement:t=>new El(t),getElementById:id=>nodes[id]},localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>{if(denied)throw Error('disabled');storage[k]=v}}});
 vm.runInContext(source,ctx);
 const parts=()=>{const all=nodes.lesson.children;
  return {choices:all.filter(x=>x.attributes['aria-labelledby']?.startsWith('q-')).map(x=>x.children[1].children),
   feedback:all.filter(x=>x.attributes['aria-labelledby']?.startsWith('q-')).map(x=>x.children[2]),finish:all.at(-2),form:all.find(x=>x.children.some(n=>n.id==='practice'))}};
 return {storage,nodes,ctx,parts};
}
assert.equal(boot({},false,{protocol:'https:',hostname:'appassets.androidplatform.net'}).nodes['home-link'].hidden,true);
assert.equal(boot({},false,{protocol:'https:',hostname:'minngyardamqim-apps.vercel.app'}).nodes['home-link'].hidden,false);
const b=boot(),s=b.nodes;
assert.equal(s.nav.children.length,8);
for(let i=0;i<8;i++){
 s.nav.children[i].onclick();
 const chapter=s.lesson.children.find(el=>el.children[0]?.textContent==='قەدەممۇ قەدەم ئۆگىنىڭ');
 assert.ok(chapter, 'expanded chapter '+(i+1));
 assert.ok(chapter.children[1].children.length>=4);
 assert.equal(chapter.children.at(-1).tag,'details');
 assert.notEqual(chapter.children.at(-1).open,true);
 const [,,,takeaway,recall,recallAnswer]=vm.runInContext('chapters['+i+']',b.ctx);
 assert.equal(chapter.children[2].textContent,'ئەستە تۇتۇڭ: '+takeaway);
 assert.equal(chapter.children[4].textContent,recall);
 assert.equal(chapter.children[5].children[1].textContent,recallAnswer);
 const help=b.parts().form.children.filter(el=>el.tag==='details');
 assert.equal(help.length,3);
 assert.equal(help.at(-1).children[1].tag,[3,4].includes(i)?'pre':'p');
}
s.nav.children[0].onclick();

let {choices,finish,feedback,form}=b.parts();
assert.equal(finish.disabled,true);
choices[0][0].onclick();
assert.match(feedback[0].textContent,/سىناپ/);
choices[0][1].onclick(); choices[1][0].onclick();
assert.equal(finish.disabled,false);
form.children[1].value='My practice'; form.children[1].oninput();
finish.onclick();
assert.equal(s.progress.value,1);
assert.equal(boot(b.storage).parts().form.children[1].value,'My practice');
finish.onclick();assert.equal(s.nav.children[1].attributes['aria-current'],'step');
for(let i=1;i<8;i++){
 const result=b.parts();
 result.choices.forEach((c,j)=>c[vm.runInContext('lessons['+i+'].questions['+j+'].answer',b.ctx)].onclick());
 assert.equal(result.finish.disabled,false);result.finish.onclick();
 if(i<7)result.finish.onclick();
}
assert.equal(s.progress.value,8);
s['make-transfer'].onclick();assert.equal(s.transfer.value,'USTAZ1:0,1,2,3,4,5,6,7');
const t=boot();t.nodes.transfer.value='USTAZ1:0,3,6';t.nodes['read-transfer'].onclick();
assert.equal(t.nodes.progress.value,3);t.nodes.resume.onclick();assert.equal(t.nodes.nav.children[1].attributes['aria-current'],'step');
t.nodes.transfer.value='USTAZ1:9,8';t.nodes['read-transfer'].onclick();assert.equal(t.nodes.progress.value,3);
const un=boot({},true);un.nodes.nav.children[1].onclick();assert.match(un.nodes['sync-note'].textContent,/ئىشلىمىدى/);
const manifest=JSON.parse(fs.readFileSync('public/assets/ustaz/manifest.webmanifest','utf8'));
assert.equal(manifest.start_url,'./learn');assert.equal(manifest.scope,'./');assert.equal(manifest.display,'standalone');
const rules=JSON.parse(fs.readFileSync('vercel.json','utf8')).rewrites;
for(const tail of ['learn','manifest.webmanifest','sw.js','icon-192.png','icon-512.png']) {
 const r=rules.find(x=>x.source==='/ustaz/'+tail);
 assert.ok(r && fs.existsSync('public'+r.destination));
 assert.ok(rules.indexOf(r)<rules.findIndex(x=>x.source==='/(.*)'));
}
assert.doesNotMatch(fs.readFileSync('ustaz-android/AndroidManifest.xml','utf8'),/uses-permission/);
console.log('PASS: eight lessons, retries, draft save/reload, transfer merge, resume, Android permissions and PWA route assets.');
