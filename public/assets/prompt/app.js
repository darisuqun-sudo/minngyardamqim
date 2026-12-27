import {levels,lessons} from './lessons.js';
import {fixtures,statuses,evaluate} from './capstone.js';
import {KEY,blank,entry,decode,eligible,score,update,exportEvidence} from './state.js';
const $=id=>document.getElementById(id), node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
let state=blank(),active=0,enabled=false,dirty=false,busy=false,preview=null,identity=null,capstoneResult=null;
const vault=window.IntilAccountVault;
function notice(text){$('notice').textContent=text}
function current(){return state.lessons[active]||entry()}
function usable(){return enabled&&vault.mode()===identity.mode&&vault.account()?.username===identity.id}
async function commit(next){
 if(!usable()||busy)return false;
 busy=true;
 try{vault.storage.setItem(KEY,JSON.stringify(next));if(!await vault.flush())throw Error('save');state=next;notice('خاتىرە ساقلاندى.');return true}
 catch{notice('خاتىرە ساقلانمىدى. مەزمۇننى كۆچۈرۈپ، قايتا سىناڭ.');return false}
 finally{busy=false}
}
function totals(){
 const records=Object.values(state.lessons),done=records.filter(e=>e.complete).length;
 $('done').textContent=done+'/24';$('tested').textContent=records.filter(e=>e.best!==null).length+'/24';$('drafts').textContent=records.filter(e=>e.draft.trim()).length+'/24';$('progress').value=done;
 $('resume').textContent='كەلگەن يېرىمدىن باشلايمەن · '+state.resume+'-دەرس';
}
function roadmap(){
 const grid=$('levels');grid.replaceChildren();
 for(const [i,level] of levels.entries()){
  const card=node('article');card.className='level-card';
  const ls=lessons.slice(level.start-1,level.end);
  card.append(node('span',(i+1)+'-باسقۇچ · '+ls.filter(l=>state.lessons[l.id]?.complete).length+'/6'),node('h3',level.title),node('p',level.subtitle));
  const list=node('ol');list.start=level.start;
  for(const lesson of ls){
   const li=node('li'),link=node('a',lesson.title+(state.lessons[lesson.id]?.complete?' ✓':''));link.href='#lesson-'+lesson.id;
   if(active===lesson.id)link.setAttribute('aria-current','location');
   li.append(link);list.append(li);
  } card.append(list);grid.append(card);
 }
}
function resetPreview(){$('export-preview').hidden=true;$('export-consent').checked=false;$('download').disabled=true;$('preview-text').value='';preview=null}
function exportList(){
 const selected=new Set([...$('export-list').querySelectorAll('input:checked')].map(x=>Number(x.value)));
 $('export-list').replaceChildren();resetPreview();
 for(const l of lessons.filter(l=>state.lessons[l.id]?.draft.trim())){
  const label=node('label'),input=node('input');input.type='checkbox';input.value=l.id;input.checked=selected.has(l.id);input.disabled=!usable();
  label.append(input,node('span',l.id+'-دەرس: '+l.title));$('export-list').append(label);
 }
 if(!$('export-list').children.length)$('export-list').append(node('p','ساقلانغان مەشىق يوق.'));
 $('preview').disabled=!usable();
}
function gates(){
 const e=current();
 $('quiz-status').textContent=e.best===null?'تېخى سىناق ئىشلەنمىدى.':'ئەڭ ياخشى: '+e.best+' / 100 · ئاخىرقى: '+e.latest+' / 100';
 $('complete').disabled=!usable()||dirty||!eligible(e)||e.complete;
 $('complete-status').textContent=e.complete?'دەرس تاماملاندى.':dirty?'ئاۋۋال مەشىقىڭىزنى ساقلاڭ.':eligible(e)?'تاماملاشقا تەييار.':'مەشىق، ئىككى بەلگە ۋە ئىككى توغرا جاۋابنى تەكشۈرۈڭ.';
}
function refresh(){totals();roadmap();exportList();if(active)gates()}
function renderCapstone(){
 $('capstone').hidden=active!==24;capstoneResult=null;$('capstone-score').textContent='';$('capstone-results').replaceChildren();$('append-evidence').disabled=true;
 if(active!==24)return;
 $('fixtures').replaceChildren();
 for(const f of fixtures){
  const row=node('fieldset'),legend=node('legend',f.id+' · '+f.kind);row.append(legend);
  const details=node('p');details.dir='ltr';details.textContent='Claim: '+f.claim+' | Evidence: '+(f.evidence??'missing')+' | Approval: '+f.approval;row.append(details);
  const choices=node('div');choices.className='fixture-choices';
  for(const version of ['V1','V2']){
   const label=node('label',version+' · '+f.id),select=node('select');select.dataset.version=version;select.setAttribute('aria-label',version+' '+f.id);select.append(node('option','تاللاڭ'));
   select.firstChild.value='';for(const status of statuses){const option=node('option',status);option.value=status;select.append(option)}
   label.append(select);choices.append(label);
  }
  row.append(choices);$('fixtures').append(row);
 }
}
$('fixtures').addEventListener('change',()=>{capstoneResult=null;$('capstone-results').replaceChildren();$('capstone-score').textContent='';$('append-evidence').disabled=true});
$('evaluate').addEventListener('click',()=>{
 const outputs=version=>[...$('fixtures').querySelectorAll('select[data-version="'+version+'"]')].map(s=>s.value);
 const first=evaluate(outputs('V1')),second=evaluate(outputs('V2'));
 if(!first||!second){$('capstone-score').textContent='V1 ۋە V2 ئۈچۈن 6 نەتىجىنىڭ ھەممىسىنى تاللاڭ.';return}
 $('capstone-score').textContent='V1: '+first.correct+'/6 · V2: '+second.correct+'/6';
 $('capstone-results').replaceChildren();
 for(const [name,result] of [['V1',first],['V2',second]]){
  const failed=result.rows.filter(r=>!r.pass).map(r=>r.id);
  $('capstone-results').append(node('p',name+' · '+(failed.length?'خاتا: '+failed.join(', '):'6 سىناق ئۆتتى.')));
  for(const r of result.rows){const p=node('p',name+' '+r.id+': '+r.output+' → '+r.expected+' ('+(r.pass?'PASS':'FAIL')+')');p.dir='ltr';$('capstone-results').append(p)}
 }
 capstoneResult={V1:first,V2:second};$('append-evidence').disabled=!usable();
});
$('append-evidence').addEventListener('click',()=>{
 if(!capstoneResult||!usable()||active!==24)return;
 const lines=['Local synthetic evaluation · '+new Date().toISOString().slice(0,10)];
 for(const [name,result] of Object.entries(capstoneResult)){
  lines.push(name+': '+result.correct+'/'+result.total);
  for(const r of result.rows)lines.push(r.id+': '+r.output+' / expected '+r.expected+' / '+(r.pass?'PASS':'FAIL'));
 }
 const previous=$('draft').value,next=(previous?previous+'\n\n':'')+lines.join('\n');
 if(next.length>3000){notice('مەشىق خاتىرىسىنىڭ 3000 ھەرپ چېكىدىن ئاشتى. ئەسلى مەزمۇن ئۆزگەرمىدى.');return}
 $('draft').value=next;dirty=true;gates();$('append-evidence').disabled=true;notice('يەرلىك سىناق نەتىجىسى مەشىققە قوشۇلدى. ساقلاشنى بېسىڭ.');
});
function renderLesson(id){
 active=id;dirty=false;const l=lessons[id-1],e=current();
 $('lesson').hidden=false;$('lesson-select').value=id;$('lesson-label').textContent=id+' / 24 · '+levels[Math.floor((id-1)/6)].title;
 for(const key of ['goal','teach','before','after','result','task','hint','answer'])$(key).textContent=l[key];
 $('lesson-title').textContent=l.title;$('prerequisite').href='/ustaz/learn#lesson-'+l.prerequisite;$('prerequisite').textContent='قوشۇمچە ئاساسىي ئۆگىنىش: '+l.prerequisite+'-دەرس';
 $('draft').value=e.draft;$('checks').replaceChildren();
 l.checks.forEach((t,i)=>{const label=node('label'),c=node('input');c.type='checkbox';c.checked=e.checks[i];c.disabled=!usable();label.append(c,node('span',t));$('checks').append(label)});
 $('quiz').replaceChildren();l.quiz.forEach((q,i)=>{const f=node('fieldset'),legend=node('legend',(i+1)+'. '+q.question);f.append(legend);q.choices.forEach((t,j)=>{const label=node('label'),r=node('input');r.type='radio';r.name='q'+i;r.value=j;r.disabled=!usable();label.append(r,node('span',t));f.append(label)});$('quiz').append(f)});
 $('feedback').replaceChildren();$('draft').disabled=$('save').disabled=$('grade').disabled=$('retry').disabled=!usable();
 $('prev').disabled=id===1;$('next').disabled=id===24;
 gates();roadmap();renderCapstone();$('lesson').focus();$('lesson').scrollIntoView({block:'start'});
}
async function saveDraft(){
 if(!dirty)return true;
 const draft=$('draft').value,checks=[...$('checks').querySelectorAll('input')].map(x=>x.checked),old=current();
 const next=update(state,active,{draft,checks,complete:old.complete&&draft===old.draft&&checks.every(Boolean)});
 if(!await commit(next))return false;
 dirty=$('draft').value!==draft||[...$('checks').querySelectorAll('input')].some((box,i)=>box.checked!==checks[i]);refresh();return !dirty;
}
let navChain=Promise.resolve();
function navigate(){
 const hash=location.hash, match=/^#lesson-([1-9]|1[0-9]|2[0-4])$/.exec(hash);
 navChain=navChain.then(async()=>{
  if(active&&dirty&&!await saveDraft()){history.replaceState(null,'','#lesson-'+active);return}
  if(match){const id=Number(match[1]);if(usable()&&state.resume!==id)await commit({...state,resume:id});renderLesson(id);totals()}
  else{active=0;$('lesson').hidden=true;roadmap();if(hash==='#roadmap')$('roadmap').focus()}
 });
}
for(const l of lessons){const opt=node('option',l.id+'. '+l.title);opt.value=l.id;$('lesson-select').append(opt)}
$('lesson-select').addEventListener('change',()=>location.hash='lesson-'+$('lesson-select').value);
$('resume').addEventListener('click',()=>{const h='#lesson-'+state.resume;if(location.hash===h)navigate();else location.hash=h});
$('prev').addEventListener('click',()=>location.hash='lesson-'+(active-1));$('next').addEventListener('click',()=>location.hash='lesson-'+(active+1));
$('draft').addEventListener('input',()=>{dirty=true;gates()});$('checks').addEventListener('change',()=>{dirty=true;gates()});
$('save').addEventListener('click',async()=>{if(await saveDraft())notice('مەشىق ساقلاندى.')});
$('quiz').addEventListener('submit',e=>e.preventDefault());
$('grade').addEventListener('click',async()=>{
 const l=lessons[active-1],answers=l.quiz.map((_,i)=>{const r=$('quiz').querySelector('input[name=q'+i+']:checked');return r?Number(r.value):-1});
 const result=score(l,answers);if(result===null){notice('ئىككى سوئالنىڭ ھەممىسىگە جاۋاب بېرىڭ.');return}
 if(!await saveDraft())return;
 if(await commit(update(state,active,{latest:result,best:Math.max(current().best??0,result)}))){
  $('feedback').replaceChildren(...l.quiz.map((q,i)=>node('p',(i+1)+'. '+(answers[i]===q.answer?'توغرا: ':'خاتا: ')+q.reason)));
  refresh();
 }
});
$('retry').addEventListener('click',()=>{$('quiz').reset();$('feedback').replaceChildren();notice('قايتا سىناشقا تەييار؛ ئەڭ ياخشى نومۇر ساقلىنىدۇ.')});
$('complete').addEventListener('click',async()=>{if(!dirty&&eligible(current())&&await commit(update(state,active,{complete:true})))refresh()});
$('export-list').addEventListener('change',resetPreview);$('export-scores').addEventListener('change',resetPreview);
$('preview').addEventListener('click',()=>{
 resetPreview();$('export-status').textContent='';
 if(!usable())return;
 try{const ids=[...$('export-list').querySelectorAll('input:checked')].map(e=>Number(e.value));const data=exportEvidence(state,lessons,ids,$('export-scores').checked);
 if(!JSON.parse(data).records.length){$('export-status').textContent='ئاز دېگەندە بىر مەشىق تاللاڭ.';return}
 preview=data;$('preview-text').value=data;$('export-preview').hidden=false}
 catch{$('export-status').textContent='مەخپىي ئاچقۇچقا ئوخشايدىغان مەزمۇن بايقالدى. مەشىقنى تۈزىتىپ قايتا ئالدىن كۆرۈڭ.'}
});
$('export-consent').addEventListener('change',()=>{$('download').disabled=!preview||!$('export-consent').checked||!usable()});
$('download').addEventListener('click',()=>{
 if(!preview||!$('export-consent').checked||!usable())return;
 const url=URL.createObjectURL(new Blob([preview],{type:'application/json'})),a=node('a');a.href=url;a.download='intil-prompt-evidence.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);resetPreview();$('export-status').textContent='چۈشۈرۈش تەلەپ قىلىندى.';
});
const themes=['system','light','dark','midnight','oled','sepia'];
function theme(value){const t=themes.includes(value)?value:'system';document.documentElement.dataset.theme=t;$('theme').value=t}
theme('system');$('theme').addEventListener('change',()=>theme($('theme').value));
window.addEventListener('hashchange',navigate);window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
async function boot(){
 try{
  await vault.ready;
  const mode=vault.mode();
  if(mode==='guest'||mode==='account'){
   identity={mode,id:vault.account()?.username};state=decode(vault.storage.getItem(KEY));enabled=true;
   let themeValue=vault.storage.getItem('app_theme_mode');try{themeValue=JSON.parse(themeValue)}catch{}theme(themeValue);
   $('storage-note').textContent=mode==='account'?'ھېسابات خاتىرىسى بۇ ئۈسكۈنىدە شىفىرلىنىدۇ؛ تور ئارقىلىق سالاھىيەت تەكشۈرۈلىدۇ.':'مېھمان خاتىرىسى بۇ توركۆرگۈچتە شىفىرلانماي ساقلىنىدۇ.';
  }else $('storage-note').textContent='ھېسابات دەلىللەنمىدى؛ دەرسلەرنى ئوقۇيالايسىز، خاتىرىلەر قۇلۇپلانغان.';
 }catch{$('storage-note').textContent='خاتىرە ئېچىلمىدى. ئەسلى سانلىق مەلۇماتقا تېگىلمىدى؛ ئوقۇشقىلا بولىدۇ.'}
 $('resume').disabled=false;refresh();navigate();
 if('serviceWorker'in navigator)navigator.serviceWorker.register('/prompt/sw.js',{scope:'/prompt/'}).catch(()=>{});
}
void boot();
