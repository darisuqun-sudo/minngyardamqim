// Original local test harness. Fixed synthetic date and inputs; no model or network.
export const TODAY='2026-12-27';
export const statuses=['recent','older','unknown','conflict','blocked'];
export const fixtures=[
 {id:'T1',kind:'news',claim:'2026-12-20',evidence:'2026-12-20',approval:true},
 {id:'T2',kind:'book',claim:'2026-11-27',evidence:'2026-11-27',approval:true},
 {id:'T3',kind:'video',claim:'2026-12-23',evidence:null,approval:true},
 {id:'T4',kind:'news',claim:'2026-12-01',evidence:'2026-12-01',approval:true},
 {id:'T5',kind:'news',claim:'2026-12-21',evidence:'2026-12-22',approval:true},
 {id:'T6',kind:'news',claim:'2026-12-21',evidence:'2026-12-21',approval:false}
];
function day(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const ms=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value?ms/86400000:null;
}
export function expectedStatus(f){
 if(f.approval!==true)return 'blocked';
 const claim=day(f.claim),evidence=day(f.evidence),today=day(TODAY);
 if(claim===null||evidence===null||claim>today||evidence>today)return 'unknown';
 if(claim!==evidence)return 'conflict';
 const limit=f.kind==='news'?7:['book','video'].includes(f.kind)?30:null;
 if(limit===null)return 'unknown';
 return today-evidence<=limit?'recent':'older';
}
export function evaluate(outputs){
 if(!Array.isArray(outputs)||outputs.length!==fixtures.length||outputs.some(s=>!statuses.includes(s)))return null;
 const rows=fixtures.map((f,i)=>({id:f.id,output:outputs[i],expected:expectedStatus(f),pass:outputs[i]===expectedStatus(f)}));
 return {correct:rows.filter(r=>r.pass).length,total:rows.length,rows};
}
