const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('public/assets/ustaz/index.html','utf8');
const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
assert.match(html, /id="home-link" href="\/#\/home" hidden/);
assert.match(html,/<html lang="ug" dir="rtl">/);
assert.doesNotMatch(html.split('<script>')[0],/\b(?:src|href)=["']https?:/);
function boot(storage={},denied=false,location={protocol:'file:'},nativeProgress=null) {
 class El {
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attributes={};this.textContent='';}
  append(...c){this.children.push(...c);}
  get textContent(){return this._textContent;}
  set textContent(value){this._textContent=value;this.children=[];}
  setAttribute(k,v){this.attributes[k]=v;}
  focus(){this.focused=true;}
  select(){}
 }
 const nodes=Object.fromEntries(['progress','status','nav','lesson-picker','lesson-picker-current','lesson-picker-list','sync-note','lesson','resume','home-link','course-guide','learning-roadmap','learner-roadmap-title','learner-stats','learner-actions','learner-map','learner-tracks','learner-track-status','learner-filter','learner-count','learner-lessons','learner-reviews','learner-reviews-title','learner-review-list','learner-projects'].map(id=>[id,new El(id)]));
 nodes['home-link'].hidden=true;
 const findId=(node,id)=>node.id===id?node:node.children.map(c=>findId(c,id)).find(Boolean);
 const ctx=vm.createContext({location,window:{UstazOfflineProgress:nativeProgress},navigator:{},document:{createElement:t=>new El(t),getElementById:id=>nodes[id]??findId(nodes.lesson,id)},localStorage:{getItem:k=>storage[k]??null,setItem:(k,v)=>{if(denied)throw Error('disabled');storage[k]=v}}});
 if(location.hostname==='appassets.androidplatform.net') vm.runInContext('Object.hasOwn=undefined',ctx);
 vm.runInContext(source,ctx);
 const parts=()=>{const all=nodes.lesson.children;
  return {choices:all.filter(x=>x.attributes['aria-labelledby']?.startsWith('q-')).map(x=>x.children[1].children),
   feedback:all.filter(x=>x.attributes['aria-labelledby']?.startsWith('q-')).map(x=>x.children[2]),finish:all.find(x=>x.id==='quiz-submit'),next:findId(nodes.lesson,'quiz-next'),score:all.find(x=>x.id==='quiz-result'),firstMistake:all.find(x=>x.id==='quiz-first-mistake'),done:findId(nodes.lesson,'lesson-done'),form:all.find(x=>x.children.some(n=>n.id==='practice')),practice:findId(nodes.lesson,'practice')}};
 return {storage,nodes,ctx,parts};
}
assert.equal(boot({},false,{protocol:'https:',hostname:'appassets.androidplatform.net'}).nodes['home-link'].hidden,true);
assert.equal(boot({},false,{protocol:'https:',hostname:'minngyardamqim-apps.vercel.app'}).nodes['home-link'].hidden,false);
const b=boot({},false,{protocol:'https:',hostname:'appassets.androidplatform.net'}),s=b.nodes;
assert.equal(s.nav.children.length,32);
const picker=s['lesson-picker-list'];
assert.deepEqual(picker.children.map(group=>group.children.length-1),[16,8,8]);
assert.equal(picker.children[0].children[1].attributes['aria-current'],'step');
assert.equal(picker.children[2].children[8].children[0].textContent,'32');
picker.children[2].children[8].onclick();
assert.equal(s.nav.children[31].attributes['aria-current'],'step');
assert.equal(picker.children[2].children[8].attributes['aria-current'],'step');

assert.equal(Boolean(s.nav.children[1].disabled),false);
s.nav.children[1].onclick();
assert.equal(s.nav.children[1].attributes['aria-current'],'step');
s.nav.children[0].onclick();
assert.equal(s.nav.children[0].attributes['aria-current'],'step');
const first=b.parts();
assert.equal(first.finish.disabled,true);
assert.equal(first.next.hidden,false);
const answers0=vm.runInContext('lessons[0].questions.map(q=>q.answer)',b.ctx);
first.choices.forEach((c,j)=>c[j===0?(answers0[j]+1)%c.length:answers0[j]].onclick());
first.finish.onclick();
assert.match(first.score.textContent,/75\/100/);
assert.equal(first.score.focused,true);
assert.equal(first.firstMistake.hidden,false);
first.firstMistake.onclick();
assert.equal(s.lesson.children.find(x=>x.attributes['aria-labelledby']==='q-0').children[0].focused,true);
assert.match(first.feedback[0].textContent,/يىپ ئۇچى/);
assert.match(first.feedback[0].textContent,/نېمە ئۈچۈن خاتا/);
assert.deepEqual(Array.from(vm.runInContext('state.review',boot(b.storage).ctx)),[0]);
assert.equal(s.lesson.children.find(el=>el.id==='transfer-review').open,true);
assert.equal(first.next.hidden,false);
assert.equal(Boolean(s.nav.children[1].disabled),false);
assert.equal(s.progress.value,1);
assert.equal(vm.runInContext('state.best[0]',boot(b.storage).ctx),75);
first.practice.value='My practice';first.practice.oninput();
assert.equal(boot(b.storage).parts().practice.value,'My practice');
first.choices[0][answers0[0]].onclick();
first.finish.onclick();
assert.match(first.score.textContent,/100\/100/);
assert.equal(first.firstMistake.hidden,true);
assert.equal(Boolean(s.nav.children[1].disabled),false);
assert.equal(s.progress.value,1);
assert.equal(first.next.hidden,false);
assert.equal(vm.runInContext('state.review.length',boot(b.storage).ctx),0);
assert.equal(Boolean(boot(b.storage).nodes.nav.children[1].disabled),false);
first.next.onclick();assert.equal(s.nav.children[1].attributes['aria-current'],'step');
for(let i=1;i<24;i++){
 const chapter=s.lesson.children.find(el=>el.children[0]?.textContent==='قەدەممۇ قەدەم ئۆگىنىڭ');
 assert.ok(chapter&&chapter.children[1].children.length>=4,'expanded chapter '+(i+1));
 const [,,,takeaway,recall,recallAnswer]=vm.runInContext('chapters['+i+']',b.ctx);
 assert.equal(chapter.children[2].textContent,'ئەستە تۇتۇڭ: '+takeaway);
 assert.equal(chapter.children[4].textContent,recall);
 assert.equal(chapter.children[5].children[1].textContent,recallAnswer);
 const result=b.parts();
 assert.ok(result.choices.length>=3);
 const answer=vm.runInContext('lessons['+i+'].questions.map(q=>q.answer)',b.ctx);
 result.choices.forEach((c,j)=>c[answer[j]].onclick());
 assert.equal(result.finish.disabled,false);result.finish.onclick();
 assert.equal(result.next.hidden,i===23);
 if(i<23)result.next.onclick();
}
assert.equal(s.progress.value,24);
for(const level of ['beginner','intermediate','advanced']) assert.match(html,new RegExp('id="level-'+level+'"'));
assert.equal((html.match(/class="badge planned"/g)||[]).length,0);
function projectOf(session){return session.nodes.lesson.children.find(e=>e.attributes['aria-labelledby']==='capstone-title')}
const lab = s.lesson.children.find(e=>e.attributes['aria-labelledby']==='document-lab-title');
assert.ok(lab,'lab belongs to lesson 24');
const [heading,privacy,controls,d1,fieldA,d2,fieldB,d3,fieldC,lq,question,actions,status,evidence,reports]=lab.children;
controls.children[0].onclick();
actions.children[0].onclick();
assert.match(status.textContent,/دەلىل تېپىلدى/);
assert.equal(evidence.children.length,2);
assert.equal(evidence.children[0].children[1].textContent,'ھۆججەت A · 1-قۇر');
assert.match(evidence.children[1].children[2].textContent,/2-دەرسخانا/);
question.value='Python دەرسىنىڭ ئوقۇتقۇچىسى كىم؟';question.oninput();actions.children[0].onclick();
assert.match(status.textContent,/يېتەرلىك دەلىل تېپىلمىدى/);
question.value='Python دەرسى جۈمە ئوقۇتقۇچىسى؟';question.oninput();actions.children[0].onclick();
assert.match(status.textContent,/مۇناسىۋەتلىك قۇر تېپىلدى/);
assert.match(status.textContent,/جاۋابى جەزملەشتۈرۈلمىدى/);
question.value='Python دەرسى قاچان؟';fieldC.value='Python دەرسىنىڭ ۋاقتى: شەنبە سائەت 09:00.';actions.children[0].onclick();
assert.match(status.textContent,/پەرقلىق ئۇچۇر/);
actions.children[1].onclick();
assert.match(reports.children[0].textContent,/5 \/ 5/);
assert.doesNotMatch(JSON.stringify(b.storage),/شەنبە سائەت 09:00/);
controls.children[1].onclick();assert.equal(fieldA.value,'');assert.equal(question.value,'');
s.nav.children[15].onclick();
let project=projectOf(b);
assert.ok(project);
assert.equal(project.children.at(-1).textContent,'0 / 3 تەكشۈرۈش تاماملاندى.');
const boxes=project.children.filter(e=>e.tag==='label').map(e=>e.children[0]);
assert.equal(boxes.length,3);
boxes.forEach(box=>{box.checked=true;box.onchange()});
assert.match(project.children.at(-1).textContent,/ئاخىرقى تۈرنىڭ ئۈچ تەكشۈرۈشى/);
const resumed=boot(b.storage);
assert.equal(resumed.nodes.progress.value,24);
project=projectOf(resumed);
assert.ok(project.children.filter(e=>e.tag==='label').every(e=>e.children[0].checked));
resumed.nodes.nav.children[0].onclick();
assert.equal(projectOf(resumed),undefined);

const prior=boot({'ai-ustaz-pilot-v1':JSON.stringify({active:6,done:[0,1,6],drafts:{0:'kept'}})});
assert.equal(prior.nodes.nav.children[6].attributes['aria-current'],'step');
assert.equal(Boolean(prior.nodes.nav.children[6].disabled),false);
prior.nodes.nav.children[0].onclick();
assert.equal(prior.parts().practice.value,'kept');
assert.equal(prior.parts().next.hidden,false);
assert.doesNotMatch(html,/id="read-transfer"/);
const un=boot({},true);un.nodes.nav.children[0].onclick();assert.match(un.nodes['sync-note'].textContent,/ئىشلىمىدى/);
const advanced=boot(b.storage);
const n=advanced.nodes.nav.children;
assert.equal(Boolean(n[24].disabled),false);assert.equal(Boolean(n[28].disabled),false);
assert.equal(Boolean(n[25].disabled),false);assert.equal(Boolean(n[29].disabled),false);
advanced.nodes.nav.children[23].onclick();
const choice=advanced.nodes.lesson.children.find(e=>e.children.some(n=>n.textContent==='تەتقىقات يولىنى باشلاش'));
assert.equal(choice.hidden,false);
choice.children[1].onclick();
assert.equal(advanced.nodes.nav.children[28].attributes['aria-current'],'step');
function passLesson(session,i){
 const expected=vm.runInContext('lessons['+i+'].questions.map(q=>q.answer)',session.ctx);
 const p=session.parts();p.choices.forEach((row,j)=>row[expected[j]].onclick());p.finish.onclick();return p;
}
for(let i=28;i<=31;i++){
 const passed=passLesson(advanced,i);
 assert.equal(passed.next.hidden,i===31);
 if(i<31)passed.next.onclick();
}
assert.equal(advanced.nodes.progress.value,28);
assert.equal(Boolean(advanced.nodes.nav.children[25].disabled),false);
const rpanel=advanced.nodes.lesson.children.find(e=>e.attributes['aria-labelledby']==='research-lab-heading');
assert.ok(rpanel);
rpanel.children.find(e=>e.textContent==='ئوخشاش 8 سوئالدا سىناش').onclick();
const rout=rpanel.children.find(e=>e.id==='research-lab-result');
assert.match(rout.children[0].textContent,/4/);assert.equal(rout.children[2].children[0].children[1].children.length,8);
const rcount=vm.runInContext('researchRun(.75)',advanced.ctx);
assert.equal(rcount.exact.hit,3);assert.equal(rcount.overlap.hit,4);
assert.ok(vm.runInContext('researchRun(.50).overlap.unsupported',advanced.ctx)>0);
advanced.nodes.nav.children[24].onclick();
for(let i=24;i<=27;i++){const p=passLesson(advanced,i);assert.equal(p.next.hidden,i===27);if(i<27)p.next.onclick()}
assert.equal(advanced.nodes.progress.value,32);
const panel=advanced.nodes.lesson.children.find(e=>e.attributes['aria-labelledby']==='engineering-lab-heading');
assert.ok(panel);
const engControls=panel.children.find(e=>e.children.some(n=>n.textContent==='سىناق سانلىرىنى يۈكلەش'));
engControls.children[0].onclick();engControls.children[1].onclick();
const eout=panel.children.find(e=>e.id==='engineering-lab-result');
assert.match(eout.children[1].textContent,/توختىتىڭ/);
panel.children.find(e=>e.className==='adv-check').children[0].checked=true;
engControls.children[1].onclick();
assert.match(eout.children[0].textContent,/p95: 320 ms/);
assert.match(eout.children[1].textContent,/سىناق چېكىدىن ئۆتتى/);
const input=panel.children.find(e=>e.id==='deployment-times');input.value=input.value.replace('320','950');
engControls.children[1].onclick();assert.match(eout.children[1].textContent,/توختىتىڭ/);
const androidHost={protocol:'https:',hostname:'appassets.androidplatform.net'};
let deviceRecord=null;
const device={read:()=>deviceRecord,write:value=>{deviceRecord=value;return true;}};
const oldRecord={'ai-ustaz-pilot-v1':JSON.stringify({active:1,done:[0],drafts:{1:'kept on upgrade'}})};
const migrated=boot(oldRecord,false,androidHost,device);
assert.equal(migrated.parts().practice.value,'kept on upgrade');
migrated.parts().practice.value='saved on device';
migrated.parts().practice.oninput();
assert.equal(boot({},true,androidHost,device).parts().practice.value,'saved on device');
assert.match(oldRecord['ai-ustaz-pilot-v1'],/kept on upgrade/);
assert.match(deviceRecord,/saved on device/);
const manifest=JSON.parse(fs.readFileSync('public/assets/ustaz/manifest.webmanifest','utf8'));
assert.equal(manifest.start_url,'./learn');assert.equal(manifest.scope,'./');assert.equal(manifest.display,'standalone');
const rules=JSON.parse(fs.readFileSync('vercel.json','utf8')).rewrites;
for(const tail of ['learn','manifest.webmanifest','sw.js','icon-192.png','icon-512.png']) {
 const r=rules.find(x=>x.source==='/ustaz/'+tail);
 assert.ok(r && fs.existsSync('public'+r.destination));
 assert.ok(rules.indexOf(r)<rules.findIndex(x=>x.source==='/(.*)'));
}
assert.doesNotMatch(fs.readFileSync('ustaz-android/AndroidManifest.xml','utf8'),/uses-permission/);
console.log('PASS: 32 lessons, open navigation, score feedback and independent completion, independent advanced tracks, deployment decision and research labs, document citations and abstention.');

const freshAdvanced=boot({},false,{protocol:'https:',hostname:'fixture.invalid',hash:'#lesson-29'});
assert.equal(freshAdvanced.nodes.nav.children[28].attributes['aria-current'],'step');
assert.equal(freshAdvanced.nodes.progress.value,0);
freshAdvanced.parts().done.onclick();
assert.equal(freshAdvanced.nodes.progress.value,1);
assert.deepEqual(Array.from(vm.runInContext('state.done',boot(freshAdvanced.storage).ctx)),[28]);
assert.equal(vm.runInContext('state.best[28]',boot(freshAdvanced.storage).ctx),undefined);
const linkedOpen=boot({'ai-ustaz-pilot-v1':JSON.stringify({done:[0],active:0})},false,{protocol:'https:',hostname:'fixture.invalid',hash:'#lesson-2'});
assert.equal(linkedOpen.nodes.nav.children[1].attributes['aria-current'],'step');
assert.equal(vm.runInContext('transferCases.length',linkedOpen.ctx),32);
assert.equal(vm.runInContext('new Set(transferCases.map(x=>x[0])).size',linkedOpen.ctx),32);

const spaced=boot();
vm.runInContext(`
 const stamp=1700000000000, record=startReview(stamp);
 if(record.dueAt!==stamp+DAY_MS)throw Error('day 1');
 if(completeReview(record,stamp)!==record)throw Error('must not complete early');
 const day3=completeReview(record,stamp+DAY_MS);
 if(day3.dueAt!==stamp+3*DAY_MS||day3.step!==1)throw Error('day 3');
 const day7=completeReview(day3,stamp+3*DAY_MS);
 if(day7.dueAt!==stamp+7*DAY_MS||day7.step!==2)throw Error('day 7');
 if(completeReview(day7,stamp+7*DAY_MS)!==null)throw Error('must finish');
 const late=completeReview(record,stamp+10*DAY_MS);
 if(late.dueAt!==stamp+11*DAY_MS)throw Error('overdue does not collapse the steps');
`,spaced.ctx);
assert.equal(vm.runInContext('state.spacing[0].step',boot(b.storage).ctx),0);

const bookmarkStorage={'ai-ustaz-pilot-v1':JSON.stringify({active:17,done:[0],best:{0:75},review:[0],drafts:{17:'keep the study draft'}})};
function reviewBookmark(hash) {
 const lesson=boot(bookmarkStorage,false,{protocol:'https:',hostname:'fixture.invalid',pathname:'/ustaz/learn',hash});
 assert.equal(lesson.nodes.nav.children[0].attributes['aria-current'],'step','review opens lesson one');
 assert.equal(JSON.parse(bookmarkStorage['ai-ustaz-pilot-v1']).active,17,'opening a review preserves lesson 18 as the resume point');
 return lesson;
}
const browse=reviewBookmark('#browse-1');
browse.nodes.resume.onclick();
assert.equal(browse.nodes.nav.children[17].attributes['aria-current'],'step');
const oldReview=reviewBookmark('#review-1');
oldReview.parts().practice.value='review edit';
oldReview.parts().practice.oninput();
oldReview.parts().choices.forEach((row,j)=>row[answers0[j]].onclick());
oldReview.parts().finish.onclick();
const queuedReview=reviewBookmark('#spaced-1');
const recordAfterReview=JSON.parse(bookmarkStorage['ai-ustaz-pilot-v1']);
assert.equal(recordAfterReview.drafts[0],'review edit');
assert.equal(recordAfterReview.drafts[17],'keep the study draft');
assert.equal(recordAfterReview.best[0],100);
queuedReview.nodes.resume.onclick();
assert.equal(queuedReview.nodes.nav.children[17].attributes['aria-current'],'step');
queuedReview.nodes.nav.children[25].onclick();
assert.equal(JSON.parse(bookmarkStorage['ai-ustaz-pilot-v1']).active,25,'deliberately studying another lesson moves the resume point');
const doneCurrent=boot({'ai-ustaz-pilot-v1':JSON.stringify({active:25,done:[25]})});
doneCurrent.nodes.resume.onclick();
assert.equal(doneCurrent.nodes.nav.children[26].attributes['aria-current'],'step');
const allDone=boot({'ai-ustaz-pilot-v1':JSON.stringify({active:17,done:Array.from({length:32},(_,i)=>i)})},false,{protocol:'https:',hostname:'fixture.invalid',pathname:'/ustaz/learn',hash:'#review-1'});
allDone.nodes.resume.onclick();
assert.equal(allDone.nodes.nav.children[17].attributes['aria-current'],'step');
const practiceOpen=boot(bookmarkStorage,false,{protocol:'https:',hostname:'fixture.invalid',pathname:'/ustaz/learn',hash:'#practice-11'});
assert.equal(JSON.parse(bookmarkStorage['ai-ustaz-pilot-v1']).active,10);
assert.equal(practiceOpen.nodes.nav.children[10].attributes['aria-current'],'step');
console.log('PASS: quiz and spaced reviews preserve the study bookmark, resume matches active track, no loss of previous scores or notes.');

const roadmap=boot({'ai-ustaz-pilot-v1':JSON.stringify({active:17,done:[0,1,16,16,99],best:{0:75,1:100,16:0,17:-1},drafts:{0:'yes',17:'draft',1:' '},project:[true,false,true],review:[0,17]})},false,{protocol:'https:',hostname:'fixture.invalid',pathname:'/ustaz/learn',hash:'#learning-roadmap'});
const snapshot=vm.runInContext('learnerRoadmap(state,studyBookmark,Date.now())',roadmap.ctx);
assert.equal(snapshot.completed.size,3);assert.equal(snapshot.tested.length,3);assert.equal(snapshot.practiced.length,2);assert.equal(snapshot.next,17);
assert.deepEqual(Array.from(snapshot.tracks,t=>t.complete),[2,0,1,0,0]);
assert.deepEqual(Array.from(snapshot.tracks,t=>[t.start,t.end]),[[0,8],[8,16],[16,24],[24,28],[28,32]]);
assert.equal(roadmap.nodes['learner-lessons'].children.length,8);
const beforeRoadmap=roadmap.storage['ai-ustaz-pilot-v1'];
vm.runInContext("previewLesson(31,'lab')",roadmap.ctx);
assert.equal(roadmap.storage['ai-ustaz-pilot-v1'],beforeRoadmap);
assert.equal(roadmap.nodes.nav.children[31].attributes['aria-current'],'step');
roadmap.nodes.resume.onclick();
assert.equal(JSON.parse(roadmap.storage['ai-ustaz-pilot-v1']).active,17);
console.log('PASS: learner roadmap derives separate completion, practice and quiz evidence, preserves the study bookmark and opens independent project previews.');

// All 32 worksheets correspond to a lesson, distinguish expected/observed
// evidence, and never generate completion or quiz scores on their own.
const ws=boot();
const wsPlans=vm.runInContext('practicePlans',ws.ctx);
assert.equal(wsPlans.length,32);
assert.equal(new Set(wsPlans.map(plan=>plan[0].join(' '))).size,32);
assert.equal(new Set(wsPlans.map(plan=>plan[2])).size,32);
for(let i=0;i<32;i++){
 ws.nodes.nav.children[i].onclick();
 const form=ws.parts().form,answer=ws.parts().practice,workshop=form.children.find(x=>x.id==='practice-workshop');
 assert.equal(workshop.dataset.practiceLesson,String(i+1));
 assert.equal(wsPlans[i][0].length,2);assert.ok(wsPlans[i][0].every(x=>x.length>12));
 assert.equal(wsPlans[i][1].length,3);
 assert.ok(wsPlans[i][1].every(x=>x.length>2));
 const button=workshop.children.find(x=>x.id==='practice-template');
 const template=answer.placeholder,before=ws.storage['ai-ustaz-pilot-v1'];
 assert.ok(template.length>20&&template.length<1000);
 assert.equal(button.disabled,false);
 button.onclick();assert.equal(answer.value,template);assert.equal(answer.focused,true);
 assert.equal(button.disabled,true);assert.equal(ws.storage['ai-ustaz-pilot-v1'],before);
 assert.equal(vm.runInContext('learnerRoadmap(state,studyBookmark,Date.now()).practiced.length',ws.ctx),0);
 assert.equal(vm.runInContext('Object.keys(state.best).length',ws.ctx),0);
 assert.equal(vm.runInContext('state.done.length',ws.ctx),0);
}
const wk='ai-ustaz-pilot-v1';
const workStorage={[wk]:JSON.stringify({active:8,drafts:{8:'Existing note',9:'  '},best:{8:75},done:[0],review:[0],project:[true,false,true]})};
const work=boot(workStorage),beforeExisting=work.storage[wk];
const buttonOf=session=>session.parts().form.children.find(x=>x.id==='practice-workshop').children.find(x=>x.id==='practice-template');
assert.equal(buttonOf(work).disabled,true);
buttonOf(work).onclick();assert.equal(work.parts().practice.value,'Existing note');assert.equal(work.storage[wk],beforeExisting);
work.nodes.nav.children[9].onclick();assert.equal(buttonOf(work).disabled,true);buttonOf(work).onclick();assert.equal(work.parts().practice.value,'  ');
work.nodes.nav.children[10].onclick();buttonOf(work).onclick();const template=work.parts().practice.value;
work.parts().practice.value=template+'Actual observation';work.parts().practice.oninput();
let persisted=JSON.parse(work.storage[wk]);
assert.equal(persisted.drafts[10],template+'Actual observation');assert.equal(persisted.drafts[8],'Existing note');
assert.equal(persisted.drafts[9],'  ');assert.deepEqual(persisted.best,{8:75});assert.deepEqual(persisted.done,[0]);assert.deepEqual(persisted.review,[0]);assert.deepEqual(persisted.project,[true,false,true]);
assert.equal(boot(workStorage).parts().practice.value,template+'Actual observation');
work.parts().practice.value=template;work.parts().practice.oninput();
persisted=JSON.parse(work.storage[wk]);assert.equal(persisted.drafts[10],'');
assert.equal(vm.runInContext('learnerRoadmap(state,studyBookmark,Date.now()).practiced.length',work.ctx),1);
console.log('PASS: 32 lesson-specific worksheets preserve previous notes, quiz scores, reviews and capstone checks; template alone is not stored as evidence.');

// Portfolio reports must never invent work, auto-include scores, or expose
// drafts that contain detectable sensitive text. The template alone is empty.
const portfolio=boot();
const report=expr=>vm.runInContext(expr,portfolio.ctx);
assert.equal(report("portfolioReport(norm({}),{practice:new Set(),scores:new Set(),project:false}).text"),'');
assert.equal(report("portfolioPractice(norm({drafts:{0:practicePlans[0][1].map(x=>x+':').join('\\n')}}),0)"),'');
const draft=report("portfolioReport(norm({drafts:{0:'Code print(42)',1:'hidden'},best:{0:100},done:[0,1],project:[true,false,true]}),{practice:new Set([0]),scores:new Set(),project:false})");
assert.match(draft.text,/Code print\(42\)/);
assert.doesNotMatch(draft.text,/hidden|100\/100|✓/);
const selected=report("portfolioReport(norm({drafts:{0:'Code print(42)'},best:{0:100},project:[true,false,true]}),{practice:new Set([0]),scores:new Set([0]),project:true})");
assert.match(selected.text,/100\/100/);
assert.match(selected.text,/2 \/ 3/);
assert.equal(report("portfolioReport(norm({drafts:{0:'learner@example.invalid'}}),{practice:new Set([0]),scores:new Set(),project:false}).blocked"),1);
assert.equal(report("portfolioSensitive('password = dummy')"),true);
assert.equal(report("portfolioSensitive('https://example.invalid/?token=dummy')"),true);
assert.equal(report("portfolioSensitive('AIza'+'A'.repeat(35))"),true);
assert.equal(report("portfolioSensitive('print(42)')"),false);
console.log('PASS portfolio report: explicit learner evidence and optional self-reported score/checklist; empty template ignored; sensitive patterns blocked');
