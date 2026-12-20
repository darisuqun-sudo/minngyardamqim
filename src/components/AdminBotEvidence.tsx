import {useState} from 'react';
import {istanbulDay,readBotEvidence,mergeBotEvidence,type BotEvidence,type BotRun} from '../adminBotEvidence';

export type BotEvidenceState={revision:number;report:BotEvidence};
const triggerLabels={scheduled:'پىلانلىق ئاپتوماتىك',manual:'قولدا قوزغىتىلغان',unknown:'دەلىللەنمىدى'};
const outcomeLabels={draft_created:'لايىھە تەييارلاندى',no_qualifying_story:'ماس خەۋەر تېپىلمىدى',partial:'تولۇق تاماملانمىدى',failed:'مەغلۇپ بولدى',unknown:'دەلىللەنمىدى'};
const deliveryLabels={yes:'تېلېگرام قوبۇل قىلدى',no:'يەتكۈزۈلمىدى',unknown:'دەلىللەنمىدى'};
const sourceLabels={legacy_sqlite_log:'بۇرۇنقى بوت خاتىرىسىدىن كىرگۈزۈلگەن',worker_execution_log:'ئىجرا خاتىرىسىدىن كىرگۈزۈلگەن'};
function time(value:string|null){if(!value)return 'دەلىللەنمىدى';return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(value));}
function Run({row}: {row:BotRun}){
  return <li className="admin-content-row">
    <header><strong><bdi>{row.run_date}</bdi></strong><small>{sourceLabels[row.source]}</small></header>
    <dl>
      <div><dt>قوزغىتىش شەكلى</dt><dd data-state={row.trigger==='unknown'?'unknown':'pass'}>{triggerLabels[row.trigger]}</dd></div>
      <div><dt>باشلانغان ۋاقىت</dt><dd><bdi>{time(row.started_at)}</bdi></dd></div>
      <div><dt>تاماملانغان ۋاقىت</dt><dd><bdi>{time(row.finished_at)}</bdi></dd></div>
      <div><dt>ئىجرا نەتىجىسى</dt><dd data-state={row.outcome==='failed'?'issue':row.outcome==='draft_created'||row.outcome==='no_qualifying_story'?'pass':'unknown'}>{outcomeLabels[row.outcome]}</dd></div>
      <div><dt>شەخسىي تېلېگرام</dt><dd data-state={row.private_delivery==='yes'||row.outcome==='no_qualifying_story'?'pass':row.private_delivery==='no'?'issue':'unknown'}>{row.outcome==='no_qualifying_story'?'ماس خەۋەر يوق؛ يوللاش ھاجەتسىز':deliveryLabels[row.private_delivery]}</dd></div>
      <div><dt>خاتىرە تەكشۈرۈلگەن ۋاقىت</dt><dd><bdi>{time(row.observed_at)}</bdi></dd></div>
    </dl>
  </li>;
}
export function AdminBotEvidence({saved,loadError,canSave,onSave,onRefresh}:{
  saved?:BotEvidenceState;loadError:boolean;canSave:boolean;
  onSave:(report:BotEvidence,revision:number)=>Promise<void>;onRefresh:()=>void;
}){
  const [pending,setPending]=useState<BotEvidence>();const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);
  const today=istanbulDay(),row=saved?.report.records.find(x=>x.run_date===today);
  async function preview(file:File|undefined){
    setNotice('');setPending(undefined);if(!file)return;
    try{
      if(file.size>14000)throw Error('file too large');
      const report=readBotEvidence(JSON.parse(await file.text()));if(!report.records.length)throw Error('empty');
      if(saved)mergeBotEvidence(saved.report,report);
      setPending(report);
    }catch{setNotice('ھۆججەت قۇرۇلمىسى خاتا، بەك چوڭ ياكى بۇرۇنقى خاتىرىدىن كونا. ھېچنېمە ساقلانمىدى.');}
  }
  async function save(){
    if(!pending||!saved||!canSave||busy)return;
    setBusy(true);setNotice('');
    try{await onSave(pending,saved.revision);setPending(undefined);setNotice('خاتىرە شەخسىي باشقۇرۇش بېتىگە ساقلاندى.');}
    catch{setNotice('ساقلاش جەزملەشمىدى. خاتىرىنى يېڭىلاپ قايتا سىناڭ.');}
    finally{setBusy(false);}
  }
  return <section className="admin-preview admin-bot-evidence" aria-labelledby="admin-bot-evidence-title">
    <h3 id="admin-bot-evidence-title">تېلېگرام بوتىنىڭ ئىجرا خاتىرىسى</h3>
    <div className="admin-content-row"><p>پىلانلىق ۋاقىت: <strong><bdi>08:00</bdi> (ئىستانبۇل ۋاقتى)</strong></p>
      <p>بۈگۈنكى ئىجرا: <strong>{row?outcomeLabels[row.outcome]:'دەلىللەنمىدى'}</strong> · <bdi>{today}</bdi></p>
      <p>بۇ بەت تېخى Windows بوتىغا بىۋاسىتە ئۇلانمىغان؛ كىرگۈزۈلگەن خاتىرىنىلا كۆرسىتىدۇ. ۋاقىتنىڭ ماس كېلىشى ئاپتوماتىك قوزغالغانلىقىنى ئىسپاتلىمايدۇ.</p>
    </div>
    {loadError?<p role="alert">خاتىرىنى ئوقۇغىلى بولمىدى؛ ھالەت دەلىللەنمىدى.</p>:!saved?<p role="status">خاتىرە يۈكلىنىۋاتىدۇ…</p>:
      saved.report.records.length===0?<p>تېخى بوت خاتىرىسى كىرگۈزۈلمىگەن.</p>:<ul className="admin-history">{saved.report.records.map(item=><Run key={item.run_date} row={item}/>)}</ul>}
    <button type="button" className="admin-secondary" disabled={busy} onClick={onRefresh}>خاتىرىنى يېڭىلاش</button>
    <label>مەخپىي ئۇچۇرسىز JSON خاتىرە تاللاش<input type="file" accept=".json,application/json" disabled={busy}
      onChange={event=>{void preview(event.currentTarget.files?.[0]);event.currentTarget.value='';}}/></label>
    {pending&&<div className="admin-content-row">
      <h4>كىرگۈزۈشتىن بۇرۇن كۆرۈش · ساقلانمىدى</h4>
      <ul className="admin-history">{pending.records.map(item=><Run key={item.run_date} row={item}/>)}</ul>
      <p>ئوخشاش كۈننىڭ كونا خاتىرىسى يېڭى تەكشۈرۈش بىلەن ئالماشتۇرۇلىدۇ. ئەڭ يېقىن 31 كۈن ساقلىنىدۇ.</p>
      {!canSave&&<p>سىناق نەشرىدە خاتىرىنى ساقلىغىلى بولمايدۇ.</p>}
      <div className="admin-actions"><button type="button" className="admin-primary" disabled={!saved||!canSave||busy} onClick={()=>void save()}>جەزملەش ۋە شەخسىي خاتىرىنى ساقلاش</button>
        <button type="button" className="admin-secondary" disabled={busy} onClick={()=>setPending(undefined)}>ۋاز كېچىش</button></div>
    </div>}
    {notice&&<p role="status">{notice}</p>}
  </section>;
}
