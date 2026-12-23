import { useRef, useState, useEffect } from 'react';
import { ADMIN_BACKUP_BYTES, readAdminBackup, type AdminBackup, type AdminBackupPreview } from '../adminBackup';
import { managedModules } from '../siteConfig';

type Props={
  busy:boolean; enabled:boolean;
  onExport:()=>Promise<AdminBackup>;
  onPreview:(backup:AdminBackup,restoreSettings:boolean)=>Promise<AdminBackupPreview>;
  onRestore:(backup:AdminBackup,restoreSettings:boolean,revision:number,proof:string)=>Promise<{saved:boolean;changed:boolean;publication:false}>;
};
const labels={codingStudio:'كود يېزىش',imageStudio:'رەسىم ياساش',languageTutor:'تىل ئۆگىنىش',contractBuilder:'توختام ۋە ھۆججەت'};
export function AdminBackupPanel({busy,enabled,onExport,onPreview,onRestore}:Props){
  const [backup,setBackup]=useState<AdminBackup>();
  const [restoreSettings,setRestoreSettings]=useState(false);
  const [preview,setPreview]=useState<AdminBackupPreview>();
  const [message,setMessage]=useState('');
  const [loading,setLoading]=useState(false);
  const sequence=useRef(0);
  const active=useRef(true);
  useEffect(()=>{active.current=true;return()=>{active.current=false;++sequence.current;};},[]);
  const disabled=busy||loading;
  async function download(){
    setLoading(true);setMessage('');
    try{
      const checked=readAdminBackup(await onExport());
      if(!active.current)return;
      const url=URL.createObjectURL(new Blob([JSON.stringify(checked)],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download='Intil_Admin_Backup_'+checked.exportedAt.slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      setMessage('باشقۇرۇش زاپاس ھۆججىتى تەييارلاندى. ئۇنى بىخەتەر ساقلاڭ.');
    }catch{if(active.current)setMessage('زاپاس ھۆججەت تەييارلانمىدى. قايتا سىناڭ.');}
    finally{if(active.current)setLoading(false);}
  }
  async function upload(file:File|undefined){
    const seq=++sequence.current;setBackup(undefined);setPreview(undefined);setRestoreSettings(false);setMessage('');
    if(!file)return;
    setLoading(true);
    try{
      if(file.size>ADMIN_BACKUP_BYTES)throw Error('Too large');
      const checked=readAdminBackup(JSON.parse(await file.text()));
      if(active.current&&seq===sequence.current){setBackup(checked);setMessage('ھۆججەت تەكشۈرۈلدى؛ تېخى ھېچقانداق مەلۇمات ئۆزگەرمىدى.');}
    }catch{if(active.current&&seq===sequence.current)setMessage('ھۆججەت ماس كەلمىدى. ھېچقانداق مەلۇمات ئۆزگەرمىدى.');}
    finally{if(active.current&&seq===sequence.current)setLoading(false);}
  }
  async function review(){
    if(!backup||disabled)return;setLoading(true);setMessage('');setPreview(undefined);
    try{const result=await onPreview(backup,restoreSettings);if(active.current)setPreview(result);}
    catch{if(active.current)setMessage('زاپاس ھۆججەت مەۋجۇت لايىھىلەر بىلەن توقۇنۇشتى، سىغىم يېتىشمىدى ياكى مۇلازىمەت تەييار ئەمەس. ھېچقانداق ئۆزگەرتىش ئالمىدى.');}
    finally{if(active.current)setLoading(false);}
  }
  async function restore(){
    if(!backup||!preview||disabled||!enabled||!preview.enabled)return;
    setLoading(true);setMessage('');
    try{const result=await onRestore(backup,restoreSettings,preview.revision,preview.proof);
      if(!result.saved||result.publication!==false)throw Error('Not confirmed');
      if(active.current){setBackup(undefined);setPreview(undefined);setMessage(result.changed?'مەزمۇن ساقلانغانلىقى جەزملەشتى. ھېچقانداق لايىھە ئېلان قىلىنمىدى.':'مەزمۇن ئوخشاش ئىكەن، ئۆزگەرتىش كىرگۈزۈلمىدى.');}}
    catch{if(active.current){setPreview(undefined);setMessage('ساقلاش جەزملەشمىدى؛ بەتنى يېڭىلاپ قايتا تەكشۈرۈڭ.');}}
    finally{if(active.current)setLoading(false);}
  }
  return <section id="admin-backup-panel" className="admin-card">
    <h2>باشقۇرۇش زاپاسلاش ۋە ئەسلىگە كەلتۈرۈش</h2>
    <p>باش بەت ئېلانى، قورال تەڭشىكى، دەرس، كىتاب، سىن ۋە خەۋەر لايىھىلىرىنى ئايرىم JSON ھۆججىتىگە ساقلاڭ. بۇ سانداننىڭ تولۇق زاپىسى ئەمەس.</p>
    <p>ئىشلەتكۈچىنىڭ شەخسىي خاتىرىلىرى، پارول، API ئاچقۇچى، ئېلان قىلىنغان مەزمۇن ۋە بۇرۇنقى تەستىق ھالىتى بۇ زاپاسقا كىرگۈزۈلمەيدۇ.</p>
    <button id="admin-backup-export" className="admin-primary" disabled={disabled} onClick={()=>void download()}>باشقۇرۇش زاپاس ھۆججىتىنى چۈشۈرۈش</button>
    <label>باشقۇرۇش زاپاس ھۆججىتىنى تاللاڭ<input id="admin-backup-file" type="file" accept=".json,application/json" disabled={disabled} onChange={event=>{const f=event.target.files?.[0];event.target.value='';void upload(f);}}/></label>
    {backup&&<div className="admin-card">
      <p>زاپاس ۋاقتى: <bdi>{backup.exportedAt}</bdi></p>
      <p>دەرس: {backup.courses.length} · كىتاب/سىن: {backup.resources.length} · خەۋەر: {backup.news.length} · مەزمۇن توپلىمى: {backup.batches.length}</p>
      <label><input type="checkbox" checked={restoreSettings} disabled={disabled} onChange={e=>{setRestoreSettings(e.target.checked);setPreview(undefined);}}/> باش بەت ئېلانى ۋە قورال تەڭشىكىنىمۇ ئەسلىگە كەلتۈرۈش</label>
      <p>يېڭى لايىھە قوشۇلىدۇ، بار لايىھە ئۆچۈرۈلمەيدۇ ياكى ئۈستىگە يېزىلمايدۇ. توقۇنۇش بولسا پۈتۈن مەشغۇلات توختىتىلىدۇ.</p>
      <button className="admin-secondary" disabled={disabled} onClick={()=>void review()}>ئالدىن تەكشۈرۈش</button>
      <button className="admin-secondary" disabled={disabled} onClick={()=>{++sequence.current;setBackup(undefined);setPreview(undefined);setMessage('بىكار قىلىندى.');}}>بىكار قىلىش</button>
    </div>}
    {preview&&<div id="admin-backup-preview" className="admin-card" role="status">
      <h3>ئەسلىگە كەلتۈرۈشتە قوشۇلىدىغان لايىھىلەر</h3>
      <p>دەرس: {preview.added.courses} · كىتاب/سىن: {preview.added.resources} · خەۋەر: {preview.added.news} · توپلام: {preview.added.batches}</p>
      {preview.settingsChanged&&<div><p>دىققەت: بۇ تەڭشەكلەر ئاممىۋى باش بەتنى ئۆزگەرتىدۇ.</p><p>باش بەت ئېلانى: {preview.settings.announcement||'بوش'}</p>
        <ul>{managedModules.map(k=><li key={k}>{labels[k]}: {preview.settings.modules[k]?'ئوچۇق':'تاقاق'}</li>)}</ul></div>}
      <p>يېڭى لايىھىلەر قايتا تەستىقلاشقا موھتاج. ئاپتوماتىك ئېلان قىلىنمايدۇ.</p>
      <button id="admin-backup-confirm" className="admin-primary" disabled={disabled||!enabled||!preview.enabled} onClick={()=>void restore()}>ئەسلىگە كەلتۈرۈشنى تەستىقلاش</button>
    </div>}
    {!enabled&&<p>سىناق نۇسخىسى: ئەسلىگە كەلتۈرۈش توختىتىلغان.</p>}
    {message&&<p role="status">{message}</p>}
  </section>;
}
