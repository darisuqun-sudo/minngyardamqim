import {useState} from 'react';
import {sourceCheckTarget,type ReviewRow,type ReviewStatus,type SourceReachability} from '../adminContentReview';
import {safeResourceDraftSource} from '../adminResourceDraft';

const kindLabel={news:'خەۋەر',book:'كىتاب',video:'سىن'};
const reviewLabels:Record<ReviewStatus,string>={pass:'ماس كەلدى',issue:'تەكشۈرۈش كېرەك',unknown:'دەلىللەنمىدى'};
const sourceLabels:Record<SourceReachability|'unchecked'|'checking',string>={
  reachable:'مەنبە HTTP جاۋاب قايتۇردى؛ مەزمۇننى ئۆزىڭىز ئوقۇڭ',
  missing:'ئۇلانما تېپىلمىدى (404/410)',
  unknown:'مەنبەنىڭ ئېچىلىشى دەلىللەنمىدى',
  manual:'مەنبەنى قولدا ئېچىپ تەكشۈرۈڭ',
  unchecked:'ئېچىلىشى تېخى تەكشۈرۈلمىدى',
  checking:'تەكشۈرۈلۈۋاتىدۇ…',
};
type State=Record<string,SourceReachability|'checking'>;
export function AdminContentChecklist({rows,newsLoaded,resourcesLoaded,onOpen,onCheck}:{
  rows:readonly ReviewRow[];newsLoaded:boolean;resourcesLoaded:boolean;
  onOpen:(row:ReviewRow)=>void;onCheck:(source:string)=>Promise<SourceReachability>;
}){
  const [checks,setChecks]=useState<State>({});
  const inFlight=Object.values(checks).includes('checking');
  const statusKey=(row:ReviewRow)=>row.key+'|'+row.source;
  async function check(row:ReviewRow){
    const key=statusKey(row);
    setChecks(before=>({...before,[key]:'checking'}));
    let result:SourceReachability;
    try{result=await onCheck(row.source);}catch{result='unknown';}
    setChecks(before=>({...before,[key]:result}));
  }
  return <section className="admin-preview admin-content-check" aria-labelledby="admin-content-check-title">
    <h3 id="admin-content-check-title">مەزمۇن تەكشۈرۈش تىزىملىكى</h3>
    <p>ساقلانغان شەخسىي لايىھىلەرنى تەكشۈرىمىز. بۇ تىزىملىك تەستىق ياكى ئېلان ئەمەس.</p>
    {(!newsLoaded||!resourcesLoaded)&&<p role="status">بەزى لايىھە ياكى ئارخىپلار يۈكلەنمىدى؛ ھەممىسى تەكشۈرۈلگەن دەپ قارىماڭ.</p>}
    {rows.length===0&&newsLoaded&&resourcesLoaded&&<p>ساقلانغان لايىھە يوق.</p>}
    <ul className="admin-history">
      {rows.map(row=>{
        const automatic=Boolean(sourceCheckTarget(row.source));
        const result=checks[statusKey(row)]??(automatic?'unchecked':'manual');
        const href=safeResourceDraftSource(row.source);
        const sourceState=!row.sourceValid||result==='missing'?'issue':result==='reachable'?'pass':'unknown';
        return <li key={row.key} className="admin-content-row">
          <header><small>{kindLabel[row.kind]}</small><strong>{row.title}</strong></header>
          <dl>
            <div><dt>مەنبە ئۇلانمىسى</dt><dd data-state={sourceState}>{row.sourceValid?sourceLabels[result]:'HTTPS ئۇلانمىسىنى تۈزىتىڭ'}</dd></div>
            {row.duplicate!==undefined&&<div><dt>تەكرار مەزمۇن</dt><dd data-state={row.duplicate}>{row.duplicate==='pass'?'ئوخشاش ئۇلانما ياكى نومۇر تېپىلمىدى':row.duplicate==='issue'?'ئوخشاش مەزمۇن تېپىلدى':reviewLabels.unknown}</dd></div>}
            {row.rights&&<div><dt>تەرجىمە رۇخسىتى</dt><dd data-state={row.rights==='missing'?'issue':'unknown'}>{row.rights==='missing'?'رۇخسەت ئەسكەرتىشى يوق':row.rights==='unverified'?'رۇخسەت تېخى دەلىللەنمىدى':'ئەسكەرتىش بار؛ ئەسلى ئىجازەتنامىنى قولدا تەكشۈرۈڭ'}</dd></div>}
            {row.lesson&&<div><dt>مۇناسىۋەتلىك دەرس</dt><dd data-state={row.lesson}>{row.lesson==='pass'?<a href={'/ustaz/learn#lesson-'+row.lessonNumber} target="_blank" rel="noopener noreferrer">{row.lessonNumber}-دەرس</a>:'1–32 ئارىسىدىن دەرس تاللاڭ'}</dd></div>}
          </dl>
          <div className="admin-actions">
            {automatic&&<button type="button" className="admin-secondary" disabled={inFlight} onClick={()=>void check(row)}>ئۇلانمىنى تەكشۈرۈش</button>}
            {href&&<a className="admin-secondary" href={href} target="_blank" rel="noopener noreferrer">ئەسلى مەنبەنى ئېچىش</a>}
            <button type="button" className="admin-secondary" onClick={()=>onOpen(row)}>لايىھە بۆلىكىنى ئېچىش</button>
          </div>
        </li>;
      })}
    </ul>
  </section>;
}
