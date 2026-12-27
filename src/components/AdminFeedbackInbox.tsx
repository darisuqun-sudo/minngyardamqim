import {useCallback,useEffect,useRef,useState} from 'react';
import {validFeedbackRow,type FeedbackRow} from '../feedback';
const categories:Record<string,string>={instructions:'چۈشەندۈرۈش ئېنىق ئەمەس',bug:'خاتالىق',accessibility:'ئىشلىتىش قولايلىقى',suggestion:'تەكلىپ',other:'باشقا'};
export function AdminFeedbackInbox({onExpired}:{onExpired:()=>void}){
 const [records,setRecords]=useState<FeedbackRow[]>([]);
 const [page,setPage]=useState(1);
 const [more,setMore]=useState(false);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const active=useRef<AbortController|null>(null);
 const expired=useRef(onExpired);expired.current=onExpired;
 const load=useCallback(async(n:number)=>{
   active.current?.abort();const controller=new AbortController();active.current=controller;
   setBusy(true);setRecords([]);setMore(false);setNotice('');
   try{
    const response=await fetch('/api/admin/feedback?page='+n,{cache:'no-store',credentials:'same-origin',signal:controller.signal});
    if(response.status===401){expired.current();return;}
    if(!response.ok)throw Error();
    const result=await response.json();
    if(!Array.isArray(result.records)||result.records.length>50||!result.records.every(validFeedbackRow)||typeof result.more!=='boolean')throw Error();
    if(!controller.signal.aborted){setRecords(result.records);setMore(result.more);setPage(n);setNotice(result.records.length?'':'بۇ بەتتە پىكىر يوق.');}
   }catch{if(!controller.signal.aborted)setNotice('پىكىر ئامبىرىنى ئاچقىلى بولمىدى. قايتا سىناڭ.');}
   finally{if(!controller.signal.aborted)setBusy(false);}
 },[]);
 useEffect(()=>{void load(1);return()=>active.current?.abort();},[load]);
 async function review(receipt:string){
   const controller=new AbortController();active.current?.abort();active.current=controller;
   setBusy(true);setNotice('');
   try{
     const response=await fetch('/api/admin/feedback/review',{method:'POST',cache:'no-store',credentials:'same-origin',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({receipt,confirm:true})});
     if(response.status===401){expired.current();return;}
     if(!response.ok)throw Error();
     const result=await response.json();
     if(result.receipt!==receipt||result.reviewed!==true)throw Error();
     if(!controller.signal.aborted){setRecords(old=>old.map(row=>row.receipt===receipt?{...row,reviewed:true}:row));setNotice('كۆرۈپ چىقىلدى دەپ بەلگە قويۇلدى.');}
   }catch{if(!controller.signal.aborted){setRecords([]);setNotice('بەلگە قويۇلغانلىقى دەلىللەنمىدى. قايتا يېڭىلاڭ.');}}
   finally{if(!controller.signal.aborted)setBusy(false);}
 }
 return <section className="admin-card" aria-labelledby="feedback-inbox-title">
  <h2 id="feedback-inbox-title">شەخسىي پىكىر-تەكلىپلەر</h2>
  <p>پىكىرلەر ئاممىغا ئېلان قىلىنمايدۇ. ھېسابات ئىسمى ياكى ئېلخەت قوشۇلمايدۇ. كۆرۈپ چىقىلدى دەپ بەلگە قويۇش مەزمۇننى ئۆچۈرمەيدۇ.</p>
  <div className="admin-feedback-toolbar">
   <button type="button" disabled={busy} onClick={()=>void load(page)}>يېڭىلاش</button>
   <button type="button" disabled={busy||page===1} onClick={()=>void load(page-1)}>ئالدىنقى بەت</button>
   <bdi dir="ltr">{page}</bdi>
   <button type="button" disabled={busy||!more||page>=40} onClick={()=>void load(page+1)}>كېيىنكى بەت</button>
  </div>
  <p role="status">{busy?'يۈكلىنىۋاتىدۇ…':notice}</p>
  {records.map(record=><article className="admin-feedback-record" key={record.receipt}>
    <h3>{categories[record.category]} · <bdi dir="ltr">{record.location}</bdi></h3>
    <small><bdi dir="ltr">{record.created_at}</bdi> · <bdi dir="ltr">{record.receipt}</bdi></small>
    <p className="admin-feedback-message" dir="auto">{record.message}</p>
    {record.reviewed?<p role="status">كۆرۈپ چىقىلدى</p>:<button disabled={busy} type="button" onClick={()=>void review(record.receipt)}>كۆرۈپ چىقىلدى دەپ بەلگە قويۇش</button>}
  </article>)}
 </section>;
}
