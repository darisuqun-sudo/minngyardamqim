import { useEffect,useState } from 'react';
import { batchKinds,batchDifficulties,BATCH_BYTES,BATCH_LIMIT,BATCH_STORE_BYTES,batchStorageBytes,readEditorialBatch,readBatchItem,type BatchState,type BatchItem,type EditorialBatch } from '../adminEditorialBatch';
const labels={news:'خەۋەر',book:'كىتاب',video:'سىن'} as const;
const levels={beginner:'باشلانغۇچ',intermediate:'ئوتتۇرا',advanced:'يۇقىرى',general:'ئومۇمىي'} as const;
export type BatchAction = {action:'import';batch:EditorialBatch}|{action:'approve';batchId:string;ids:string[]}|{action:'edit';batchId:string;item:BatchItem};
export function AdminEditorialBatches({state,loadError,busy,onRefresh,onAction}:{state?:BatchState;loadError:boolean;busy:boolean;onRefresh:()=>void;onAction:(action:BatchAction,revision:number)=>Promise<BatchState>}) {
  const [pending,setPending]=useState<EditorialBatch>();
  const [active,setActive]=useState('');
  const [selected,setSelected]=useState<string[]>([]);
  const [archive,setArchive]=useState(false);
  const [filter,setFilter]=useState<'all'|BatchItem['kind']>('all');
  const [confirmation,setConfirmation]=useState<{batchId:string;ids:string[];revision:number}>();
  const [editing,setEditing]=useState<BatchItem>();
  const [notice,setNotice]=useState<{error:boolean;text:string}>();
  const [fileBusy,setFileBusy]=useState(false);
  const current=state?.batches.find(x=>x.batch.batchId===active)??state?.batches[0];
  const currentId=current?.batch.batchId??'';
  const visible=current?.batch.items.filter(i=>(archive?!current.approvedIds.includes(i.id):current.approvedIds.includes(i.id))&&(filter==='all'||i.kind===filter))??[];
  const unapproved=current?.batch.items.filter(i=>!current.approvedIds.includes(i.id))??[];
  const capacity=state?batchStorageBytes(state.batches):0;
  const atCapacity=Boolean(state&&(state.batches.length>=BATCH_LIMIT||capacity>=BATCH_STORE_BYTES));
  const pendingFits=Boolean(state&&pending&&state.batches.length<BATCH_LIMIT&&batchStorageBytes([{batch:pending,approvedIds:[]},...state.batches])<=BATCH_STORE_BYTES);
  const disabled=busy||fileBusy||!state?.enabled||loadError;
  useEffect(()=>{setSelected([]);setConfirmation(undefined);setEditing(undefined);},[currentId,state?.revision]);
  async function choose(file?:File){
    setPending(undefined);setNotice(undefined);if(!file)return;
    setFileBusy(true);try{if(file.size>BATCH_BYTES)throw Error('file size');setPending(readEditorialBatch(JSON.parse(await file.text())));}
    catch{setNotice({error:true,text:'ھۆججەت شەكلى ياكى مەزمۇنى ماس كەلمىدى. بىر تۈردە 10 دىن ئېشىپ كەتمەسلىكى كېرەك.'});}finally{setFileBusy(false);}
  }
  async function run(action:BatchAction,revision:number,successText:string){
    setNotice(undefined);try{const result=await onAction(action,revision);setNotice({error:false,text:successText});return result;}
    catch{setNotice({error:true,text:'مەشغۇلات قوبۇل قىلىنمىدى. تەكرار مەزمۇن ياكى ئۆزگەرگەن نۇسخىنى تەكشۈرۈپ، يېڭىلاڭ.'});}
  }
  function preview(item:BatchItem){return <div className="admin-batch-details">
    <p><strong>{item.title}</strong></p><p dir="auto"><bdi>{item.originalTitle} · {item.author}</bdi></p>
    <p><bdi>{item.sourceDate}</bdi> · {levels[item.difficulty]}{item.lesson!==null&&<> · <a href={'/ustaz/learn#lesson-'+item.lesson} target="_blank" rel="noopener noreferrer">{item.lesson}-دەرس</a></>}</p>
    <p>{item.summary}</p><p><strong>نېمىشقا مۇھىم؟ </strong>{item.why}</p>
    {item.exercise&&<p><strong>مەشىق ۋە ئوقۇش تەۋسىيەسى: </strong>{item.exercise}</p>}
    <p><strong>ئىجازەت ۋە زىيارەت: </strong>{item.access}</p>
    {item.edition&&<p>نەشرى: <bdi>{item.edition}</bdi></p>}{item.isbn&&<p>ISBN: <bdi>{item.isbn}</bdi></p>}
    <a href={item.href} target="_blank" rel="noopener noreferrer">ئەسلى مەنبەنى ئېچىش</a><small dir="ltr">{item.id}</small>
  </div>}
  function download(){if(!current)return;const approved=current.batch.items.filter(i=>current.approvedIds.includes(i.id));if(!approved.length)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify({...current.batch,items:approved},null,2)+'\n'],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download=currentId+'-approved.json';link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const editText=(field: keyof Pick<BatchItem,'title'|'originalTitle'|'author'|'sourceDate'|'href'|'summary'|'why'|'access'|'exercise'|'edition'|'isbn'>,heading:string,long=false)=>editing&&<label>{heading}{long?<textarea rows={3} value={editing[field]} onChange={e=>setEditing({...editing,[field]:e.target.value})}/>:<input dir={['href','sourceDate','isbn'].includes(field)?'ltr':'auto'} value={editing[field]} onChange={e=>setEditing({...editing,[field]:e.target.value})}/>}</label>;
  return <section className="admin-card admin-batches" aria-labelledby="batch-heading"><h2 id="batch-heading">مەزمۇن توپلىمىنى تەكشۈرۈش</h2>
    <p>تېلېگراممىدا تەستىقلانغان مەزمۇنلار بۇ يەردە كۆرۈنىدۇ. بۇرۇنقى تەستىقلانمىغانلىرى ئايرىم ئارخىپتا ساقلىنىدۇ. ئاممىۋى ئېلان يەنىلا ئايرىم تەستىق تەلەپ قىلىدۇ.</p>
    <div className="admin-actions"><button type="button" className="admin-secondary" disabled={busy||fileBusy} onClick={()=>{setPending(undefined);setConfirmation(undefined);setEditing(undefined);onRefresh();}}>توپلامنى يېڭىلاش</button></div>
    {loadError?<p role="alert">شەخسىي توپلامنى ئوقۇغىلى بولمىدى. يېڭىلاپ قايتا سىناڭ.</p>:!state?<p role="status">يۈكلىنىۋاتىدۇ…</p>:null}
    {state&&<p>شەخسىي توپلام سىغىمى: <bdi>{state.batches.length} / {BATCH_LIMIT}</bdi> · <bdi>{Math.ceil(capacity/1024)} / {BATCH_STORE_BYTES/1024} KiB</bdi>. بۇرۇنقى توپلاملار ئۆزلۈكىدىن ئۆچۈرۈلمەيدۇ.</p>}
    {atCapacity&&<p role="alert">توپلام سىغىمى توشتى. ھازىر يېڭى توپلام ساقلىغىلى بولمايدۇ؛ بۇرۇنقى تەستىقلانغان مەزمۇننى JSON چىقىرىۋالالايسىز.</p>}
    {state?.enabled===false&&<p role="status">سىناق تور بېتىدە ساقلاش ۋە تەستىقلاش توختىتىلغان.</p>}
    {notice&&<p className={'admin-notice'+(notice.error?' admin-error':'')} role={notice.error?'alert':'status'}>{notice.text}</p>}
    <label>توپلام JSON ھۆججىتىنى تاللاش<input type="file" accept="application/json,.json" disabled={busy||fileBusy||loadError||atCapacity} onChange={e=>{void choose(e.target.files?.[0]);e.target.value='';}}/></label>
    {pending&&<section className="admin-preview"><h3>ئىمپورتتىن بۇرۇن كۆرۈش · <bdi>{pending.batchId}</bdi></h3><p>{batchKinds.map(k=>`${labels[k]}: ${pending.items.filter(i=>i.kind===k).length}`).join(' · ')}</p>
      <ul className="admin-history">{pending.items.map(item=><li key={item.id}><details><summary>{labels[item.kind]} · {item.title}</summary>{preview(item)}</details></li>)}</ul>
      {!pendingFits&&<p role="alert">بۇ توپلامنى ساقلاشقا يېتەرلىك بوش سىغىم يوق ياكى ساقلانغان توپلاملار تېخى يۈكلەنمىدى.</p>}
      <p>ساقلىغاندا يېڭى، تېخى تەستىقلانمىغان شەخسىي لايىھە قۇرۇلىدۇ. بۇرۇنقى توپلاملار ئۆزگەرمەيدۇ.</p>
      <div className="admin-actions"><button className="admin-primary" type="button" disabled={disabled||!pendingFits} onClick={()=>{if(!state)return;void run({action:'import',batch:pending},state.revision,'توپلام شەخسىي لايىھە سۈپىتىدە ساقلاندى.').then(result=>{if(result){setActive(pending.batchId);setArchive(true);setPending(undefined);}});}}>توپلامنى لايىھە قىلىپ ساقلاش</button>
      <button className="admin-secondary" type="button" disabled={busy} onClick={()=>setPending(undefined)}>ۋاز كېچىش</button></div></section>}
    {!!state?.batches.length&&<>
      <label>ساقلانغان توپلاملار<select dir="ltr" value={currentId} disabled={busy||!!editing} onChange={e=>{setActive(e.target.value);setFilter('all');setArchive(false);}}>{state.batches.map(x=><option key={x.batch.batchId} value={x.batch.batchId}>{x.batch.batchId} ({x.approvedIds.length}/{x.batch.items.length})</option>)}</select></label>
      {current&&<>
        <p>{current.approvedIds.length} تەستىقلانغان · {unapproved.length} تەستىق كۈتۈۋاتىدۇ</p>
        <div className="admin-actions"><button type="button" className="admin-secondary" aria-pressed={!archive} onClick={()=>{setArchive(false);setSelected([]);setConfirmation(undefined);setEditing(undefined);}}>تەستىقلانغان مەزمۇنلار</button><button type="button" className="admin-secondary" aria-pressed={archive} onClick={()=>{setArchive(true);setSelected([]);setConfirmation(undefined);setEditing(undefined);}}>كونا تەستىقلانمىغان ئارخىپ ({unapproved.length})</button></div>
        {!visible.length&&<p>{archive?'بۇ ئارخىپتا مەزمۇن يوق.':'ھازىر بۇ توپلامدا تەستىقلانغان مەزمۇن يوق.'}</p>}
        <label>مەزمۇن تۈرى<select value={filter} disabled={busy||!!editing} onChange={e=>setFilter(e.target.value as typeof filter)}><option value="all">ھەممىسى</option>{batchKinds.map(k=><option value={k} key={k}>{labels[k]}</option>)}</select></label>
        <div className="admin-actions"><button type="button" className="admin-secondary" disabled={disabled||!!editing||!archive||!unapproved.length} onClick={()=>setSelected([...new Set([...selected,...visible.filter(i=>!current.approvedIds.includes(i.id)).map(i=>i.id)])])}>كۆرۈنگەنلىرىنى تاللاش</button>
          <button type="button" className="admin-secondary" disabled={disabled||!!editing||!archive||!selected.length} onClick={()=>{setSelected([]);setConfirmation(undefined);}}>تاللاشنى بىكار قىلىش</button>
          <button type="button" className="admin-primary" disabled={disabled||!!editing||!archive||!selected.length} onClick={()=>setConfirmation({batchId:currentId,ids:selected,revision:state.revision})}>تاللانغان {selected.length} تۈرنى تەستىقلاش</button>
          <button type="button" className="admin-secondary" disabled={disabled||!!editing||!archive||!unapproved.length} onClick={()=>setConfirmation({batchId:currentId,ids:unapproved.map(i=>i.id),revision:state.revision})}>پۈتۈن توپلامنى تەستىقلاش</button>
          <button type="button" className="admin-secondary" disabled={!current.approvedIds.length} onClick={download}>تەستىقلانغانلىرىنى JSON چىقىرىش</button></div>
        {confirmation&&<section aria-label="توپلام تەستىقىنى جەزملەش" className="admin-preview"><p>تۆۋەندىكى {confirmation.ids.length} ساقلانغان تۈرنى تەستىقلامسىز؟ بۇ ئېلان قىلىش ئەمەس.</p>
          <ul>{current.batch.items.filter(i=>confirmation.ids.includes(i.id)).map(i=><li key={i.id}>{i.title}</li>)}</ul>
          <div className="admin-actions"><button className="admin-primary" type="button" disabled={disabled||confirmation.revision!==state.revision} onClick={()=>void run({action:'approve',batchId:confirmation.batchId,ids:confirmation.ids},confirmation.revision,'تاللانغان ساقلانغان نۇسخىلار تەستىقلاندى؛ ئېلان قىلىنمىدى.').then(result=>{if(result){setConfirmation(undefined);setSelected([]);}})}>جەزملەش ۋە تەستىقلاش</button><button type="button" className="admin-secondary" onClick={()=>setConfirmation(undefined)} disabled={busy}>ۋاز كېچىش</button></div></section>}
        <ul className="admin-history">{visible.map(item=><li key={item.id} className="admin-preview"><div className="admin-batch-row"><label><input type="checkbox" aria-label={item.title} disabled={disabled||!!editing||current.approvedIds.includes(item.id)} checked={selected.includes(item.id)} onChange={e=>{setConfirmation(undefined);setSelected(e.target.checked?[...selected,item.id]:selected.filter(id=>id!==item.id));}}/>{labels[item.kind]} · {item.title}</label><span>{current.approvedIds.includes(item.id)?'تەستىقلانغان':'تەستىق كۈتۈۋاتىدۇ'}</span></div>
          <details><summary>تولۇق مەزمۇننى كۆرۈش</summary>{preview(item)}</details>
          {editing?.id!==item.id&&<button className="admin-secondary" type="button" disabled={disabled||!!editing} onClick={()=>{setConfirmation(undefined);setEditing({...item});}}>تەھرىرلەش</button>}
          {editing?.id===item.id&&<form onSubmit={e=>{e.preventDefault();try{const clean=readBatchItem(editing);void run({action:'edit',batchId:currentId,item:clean},state.revision,'ئۆزگەرتىلگەن لايىھە ساقلاندى؛ بۇرۇنقى تەستىق كۈچتىن قالىدۇ.').then(result=>{if(result)setEditing(undefined);});}catch{setNotice({error:true,text:'تەھرىرلەش مەزمۇنى ماس كەلمىدى.'});}}}>
            {editText('title','ئۇيغۇرچە ماۋزۇ')}{editText('originalTitle','ئەسلى ماۋزۇ')}{editText('author','ئاپتور ياكى مەنبە')}{editText('sourceDate','ئەسلى چېسلا')}{editText('href','ئەسلى ئۇلانما')}{editText('summary','قىسقىچە مەزمۇن',true)}{editText('why','نېمىشقا مۇھىم؟',true)}{editText('exercise','مەشىق',true)}{editText('access','ئىجازەت ۋە زىيارەت',true)}
            <label>دەرس نومۇرى<input type="number" min="1" max="32" value={editing.lesson??''} onChange={e=>setEditing({...editing,lesson:e.target.value?Number(e.target.value):null})}/></label>
            <label>سەۋىيە<select value={editing.difficulty} onChange={e=>setEditing({...editing,difficulty:e.target.value as BatchItem['difficulty']})}>{batchDifficulties.map(d=><option key={d} value={d}>{levels[d]}</option>)}</select></label>
            {item.kind==='book'&&<>{editText('edition','نەشرى')}{editText('isbn','ISBN')}</>}
            <p>ئۆزگەرتىلگەن نۇسخا قايتا تەستىقلىنىشى كېرەك.</p><div className="admin-actions"><button type="submit" className="admin-primary" disabled={disabled}>ئۆزگەرتىشنى ساقلاش</button><button type="button" className="admin-secondary" disabled={busy} onClick={()=>setEditing(undefined)}>ۋاز كېچىش</button></div>
          </form>}
        </li>)}</ul>
      </>}
    </>}
    {state&&!state.batches.length&&<p>تېخى ساقلانغان توپلام يوق.</p>}
  </section>;
}
