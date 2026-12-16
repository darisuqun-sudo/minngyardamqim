import { useState, type FormEvent } from 'react';
import { Download, FolderKanban, Plus } from 'lucide-react';
import type { AppLanguage, ProjectBlueprint } from '../types';

const copy={
 ug:{title:'تۈرلەر',desc:'تۈر قۇرۇڭ ۋە ئىلگىرىلىشىنى بەلگىلەڭ.',create:'يېڭى تۈر',name:'تۈر نامى',about:'قىسقىچە چۈشەندۈرۈش',save:'ساقلاش',cancel:'بىكار قىلىش',none:'تېخى تۈر يوق.',status:'ھالەت',stages:['پىلاندا','ئىشلىنىۋاتىدۇ','تاماملاندى'],files:'ساقلانغان ھۆججەتلەر',download:'JSON چۈشۈرۈش'},
 en:{title:'Projects',desc:'Create projects and track their progress.',create:'New project',name:'Project name',about:'Short description',save:'Save',cancel:'Cancel',none:'No projects yet.',status:'Status',stages:['Planned','In progress','Completed'],files:'Saved project files',download:'Download JSON'},
 tr:{title:'Projeler',desc:'Projeler oluşturun ve ilerlemeyi takip edin.',create:'Yeni proje',name:'Proje adı',about:'Kısa açıklama',save:'Kaydet',cancel:'İptal',none:'Henüz proje yok.',status:'Durum',stages:['Planlandı','Devam ediyor','Tamamlandı'],files:'Kayıtlı proje dosyaları',download:'JSON indir'},
 ar:{title:'المشاريع',desc:'أنشئ مشاريع وتابع تقدّمها.',create:'مشروع جديد',name:'اسم المشروع',about:'وصف قصير',save:'حفظ',cancel:'إلغاء',none:'لا توجد مشاريع بعد.',status:'الحالة',stages:['مخطط','قيد التنفيذ','مكتمل'],files:'ملفات المشروع المحفوظة',download:'تنزيل JSON'},
} as const;
const stages=['planned','in-progress','completed'] as const;
export function ProjectsHubView({lang,blueprints,onAddBlueprint,onUpdateProject}:{
  lang:AppLanguage;blueprints:ProjectBlueprint[];onAddBlueprint:(p:ProjectBlueprint)=>void;onUpdateProject:(p:ProjectBlueprint)=>void;
}) {
  const t=copy[lang], [adding,setAdding]=useState(false), [name,setName]=useState(''), [about,setAbout]=useState('');
  const [selected,select]=useState(''), [fileIndex,setFileIndex]=useState(0);
  const active=blueprints.find(project=>project.id===selected)??blueprints[0], file=active?.files[fileIndex]??active?.files[0];
  function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();const title=name.trim();if(!title)return;
    const project:ProjectBlueprint={id:crypto.randomUUID(),title,description:about.trim(),category:'web',status:'planned',techStack:[],files:[]};
    onAddBlueprint(project);select(project.id);setFileIndex(0);setName('');setAbout('');setAdding(false);
  }
  function download(){
    if(!active)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(active,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='workspace-project.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <div id="projects-hub-container" className="split-page">
    <header className="split-page-heading"><div><h1>{t.title}</h1><p>{t.desc}</p></div>
      <button className="core-save" type="button" onClick={()=>setAdding(!adding)} aria-expanded={adding}><Plus size={17} aria-hidden="true"/>{t.create}</button></header>
    {adding&&<form className="split-card core-capture core-project-form" onSubmit={save}>
      <label htmlFor="core-project-name">{t.name}</label><input id="core-project-name" dir="auto" required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/>
      <label htmlFor="core-project-description">{t.about}</label><textarea id="core-project-description" dir="auto" rows={3} value={about} onChange={e=>setAbout(e.target.value)}/>
      <div><button className="core-save" type="submit" disabled={!name.trim()}>{t.save}</button><button className="studio-text-button" type="button" onClick={()=>setAdding(false)}>{t.cancel}</button></div>
    </form>}
    {!active&&<p className="split-empty">{t.none}</p>}
    {active&&<div className="core-project-grid">
      <section className="split-card"><h2>{t.title}</h2>
        <ul className="split-list">{blueprints.map(p=><li key={p.id}><button type="button" aria-pressed={p.id===active.id} onClick={()=>{select(p.id);setFileIndex(0);}}><FolderKanban size={17} aria-hidden="true"/><span dir="auto">{p.title}</span></button></li>)}</ul>
      </section>
      <section className="split-card core-project-detail">
        <div className="split-card-heading"><h2 dir="auto">{active.title}</h2><button className="studio-text-button" type="button" onClick={download}><Download size={15} aria-hidden="true"/>{t.download}</button></div>
        {active.description&&<p dir="auto">{active.description}</p>}
        <label className="core-project-status">{t.status}<select value={active.status} onChange={e=>{const value=stages.find(s=>s===e.target.value);if(value)onUpdateProject({...active,status:value});}}>
          {stages.map((s,i)=><option value={s} key={s}>{t.stages[i]}</option>)}
        </select></label>
        {file&&<details className="core-personas"><summary>{t.files}</summary>
          <div className="core-project-files">{active.files.map((f,i)=><button type="button" key={f.path} aria-pressed={i===fileIndex} onClick={()=>setFileIndex(i)}>{f.path}</button>)}</div><pre dir="ltr">{file.content}</pre>
        </details>}
      </section>
    </div>}
  </div>;
}
