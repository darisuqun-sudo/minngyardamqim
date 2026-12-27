export const KEY='intil-prompt-course-v1';
export const MAX_DRAFT=3000;
export const blank=()=>({version:1,resume:1,lessons:{}});
export const entry=()=>({draft:'',checks:[false,false],best:null,latest:null,complete:false});
const validScore=n=>n===null||[0,50,100].includes(n);
export const eligible=e=>!!e&&e.best===100&&e.draft.trim().length>0&&e.checks.every(Boolean);
export function decode(raw){
 if(raw===null)return blank();
 const s=JSON.parse(raw);
 if(!s||s.version!==1||!Number.isInteger(s.resume)||s.resume<1||s.resume>24||!s.lessons||Array.isArray(s.lessons)||typeof s.lessons!=='object')throw Error('invalid state');
 const out=blank();out.resume=s.resume;
 for(const [k,v] of Object.entries(s.lessons)){
  if(!/^(?:[1-9]|1[0-9]|2[0-4])$/.test(k)||!v||typeof v.draft!=='string'||v.draft.length>MAX_DRAFT||!Array.isArray(v.checks)||v.checks.length!==2||v.checks.some(x=>typeof x!=='boolean')||!validScore(v.best)||!validScore(v.latest)||(v.latest!==null&&(v.best===null||v.latest>v.best))||typeof v.complete!=='boolean'||(v.complete&&!eligible(v)))throw Error('invalid lesson state');
  out.lessons[k]={draft:v.draft,checks:[...v.checks],best:v.best,latest:v.latest,complete:v.complete};
 }
 return out;
}
export function score(lesson,answers){
 if(answers.length!==lesson.quiz.length||answers.some((a,i)=>!Number.isInteger(a)||a<0||a>=lesson.quiz[i].choices.length))return null;
 return 100*answers.filter((a,i)=>a===lesson.quiz[i].answer).length/lesson.quiz.length;
}
export function update(s,id,patch){
 if(!Number.isInteger(id)||id<1||id>24)throw Error('invalid id');
 const old=s.lessons[id]||entry(), next={...old,...patch};
 if(!eligible(next))next.complete=false;
 return decode(JSON.stringify({...s,lessons:{...s.lessons,[id]:next}}));
}
// Only known credential shapes; this cannot recognize every secret or private subject.
export const looksSecret=t=>/(?:AIza[\w-]{35}|sk-(?:proj-)?[\w-]{20,}|gh[pousr]_[\w]{20,}|github_pat_[\w_]{20,}|AKIA[A-Z0-9]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:api[_-]?key|password|token|secret)\s*[:=]\s*[^\s"'']{8,})/i.test(t);
export function exportEvidence(state,lessons,ids,includeScores=false){
 const records=lessons.filter(l=>ids.includes(l.id)&&state.lessons[l.id]?.draft.trim()).map(l=>{
  const e=state.lessons[l.id];
  if(looksSecret(e.draft))throw Error('potential credential');
  return {lesson:l.id,title:l.title,practice:e.draft,selfChecks:e.checks,...(includeScores?{bestQuiz:e.best,completed:e.complete}:{})};
 });
 return JSON.stringify({format:'intil-prompt-evidence',version:1,note:'Self-assessed practice; not a professional certification.',records},null,2);
}
