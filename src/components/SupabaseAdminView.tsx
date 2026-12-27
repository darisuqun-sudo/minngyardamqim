import {AdminFeedbackInbox} from './AdminFeedbackInbox';
import { useEffect, useState, type FormEvent } from 'react';
import { Database, ArrowUpLeft, BookOpen, CircleGauge, History, LogOut, Newspaper, Settings2, ShieldCheck } from 'lucide-react';
import { managedModules, type SiteConfig, type AdminOverview } from '../siteConfig';
import { AI_NEWS_MANIFEST, newsSourceNames, readNewsDraft, readPublishedNews, type Article, type NewsDraft } from '../aiNews';
import { EDITORIAL_RESOURCE_MANIFEST, readPublishedResources } from '../aiResourcesEditorial';
import { AdminNewsChanges, AdminNewsReaderPreview } from './AdminNewsReaderPreview';
import { AdminContentChecklist } from './AdminContentChecklist';
import { AdminEditorialBatches,type BatchAction } from './AdminEditorialBatches';
import {readSavedBatches,type BatchState} from '../adminEditorialBatch';
import { AdminBotEvidence,type BotEvidenceState } from './AdminBotEvidence';
import {readBotEvidence,type BotEvidence} from '../adminBotEvidence';
import { reviewRows, type SourceReachability } from '../adminContentReview';
import { AdminBackupPanel } from './AdminBackupPanel';
import type { AdminBackup, AdminBackupPreview } from '../adminBackup';
import { AdminSettingsHistory } from './AdminSettingsHistory';
import { AdminCourseWorkspace } from './AdminCourseWorkspace';
import { AdminResourceWorkspace } from './AdminResourceWorkspace';
import type { AdminCourseDraft } from '../adminCourseCatalog';
import type { AdminResourceDraft } from '../adminResourceDraft';
import type { DurableAiReadiness } from '../../server/durableAiRate';
import './admin-center.css';

const moduleLabels = {
  codingStudio: 'كود يېزىش قورالى',
  imageStudio: 'رەسىم ياساش قورالى',
  languageTutor: 'تىل ئۆگىنىش',
  contractBuilder: 'توختام ۋە ھۆججەت',
};

const panels = [
  { id: 'overview', title: 'بۈگۈنكى ئىشلار', Icon: CircleGauge },
  { id: 'settings', title: 'تور بېكەت تەڭشىكى', Icon: Settings2 },
  { id: 'backup', title: 'باشقۇرۇش زاپاسلاش', Icon: Database },
  { id: 'news', title: 'خەۋەر لايىھىسى', Icon: Newspaper },
  { id: 'batches', title: 'مەزمۇن توپلىمى', Icon: BookOpen },
  { id: 'history', title: 'ئېلان تارىخى', Icon: History },
  { id: 'video', title: 'سىن لايىھىسى', Icon: BookOpen },
  { id: 'book', title: 'كىتاب لايىھىسى', Icon: BookOpen },
  { id: 'health', title: 'تەكشۈرۈش', Icon: ShieldCheck },
  { id: 'feedback', title: 'پىكىر-تەكلىپ', Icon: BookOpen },
  { id: 'catalog', title: 'دەرس ۋە مەنبەلەر', Icon: BookOpen },
] as const;
type Panel = typeof panels[number]['id'];
type QueuedDraft = { draft: NewsDraft; revision: number; approved: boolean };
type Editorial = { revision: number; enabled: boolean; approved: boolean; draft: NewsDraft | null;
  lastPublished: string | null; queue?: QueuedDraft[]; queueLimit?: number };
type AdminWorkspace = { courses: AdminCourseDraft[]; resources: AdminResourceDraft[] };
type SettingsAuditState = { revision: number; entries: import('../../server/settingsHistory').SettingsHistoryEntry[] };
type Publication = { article: Article; status: 'published' | 'withdrawn'; withdrawnAt?: string };
type Library = ReturnType<typeof readPublishedResources>;
const emptyDraft: NewsDraft = { id: '', title: '', summary: '', why: '', source: 'openai', href: '', sourceDate: '' };
const emptyNotice = { error: false, text: '' };
const maxFields = { id: 70, title: 170, href: 600, summary: 1100, why: 550 };

class AdminError extends Error {
  constructor(public status: number) { super('Admin request failed'); }
}
async function adminRequest<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const response = await fetch('/api/admin/' + path, {
    method, cache: 'no-store', credentials: 'same-origin',
    ...(data === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
  if (!response.ok) throw new AdminError(response.status);
  return response.status === 204 ? undefined as T : response.json();
}
async function fetchManifest(path: string, signal: AbortSignal) {
  const response = await fetch(path, { cache: 'no-store', credentials: 'omit', signal });
  if (!response.ok || !response.headers.get('content-type')?.includes('json')) throw Error('Archive unavailable');
  return response.json();
}

export function SupabaseAdminView() {
  const [password, setPassword] = useState('');
  const [overview, setOverview] = useState<AdminOverview>();
  const [settings, setSettings] = useState<SiteConfig>();
  const [draft, setDraft] = useState<NewsDraft>({ ...emptyDraft });
  const [panel, setPanel] = useState<Panel>('overview');
  const [notice, setNotice] = useState(emptyNotice);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(true);
  const [archive, setArchive] = useState<Article[]>();
  const [catalog, setCatalog] = useState<Library>();
  const [catalogError, setCatalogError] = useState(false);
  const [newsError, setNewsError] = useState(false);
  const [preview, setPreview] = useState<NewsDraft>();
  const [editorial, setEditorial] = useState<Editorial>();
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [history, setHistory] = useState<Publication[]>();
  const [confirmWithdrawal, setConfirmWithdrawal] = useState<Article>();
  const [historyLoading, setHistoryLoading] = useState(false);
  const [privateWorkspace, setPrivateWorkspace] = useState<AdminWorkspace>();
  const [settingsAudit, setSettingsAudit] = useState<SettingsAuditState>();
  const [workspaceError, setWorkspaceError] = useState(false);
  const [botEvidence,setBotEvidence]=useState<BotEvidenceState>();
  const [botEvidenceError,setBotEvidenceError]=useState(false);
  const [aiGuard,setAiGuard]=useState<DurableAiReadiness>();
  const [aiGuardBusy,setAiGuardBusy]=useState(false);
  async function checkAiGuard(){
    setAiGuard(undefined);setAiGuardBusy(true);
    try{setAiGuard(await adminRequest<DurableAiReadiness>('ai-guard-readiness','POST',{}));}
    catch(error){fail(error,'other');}finally{setAiGuardBusy(false);}
  }
  const [batches,setBatches]=useState<BatchState>();
  const [batchesError,setBatchesError]=useState(false);
  async function loadBatches(){try{const value=await adminRequest<BatchState>('batches');setBatches({...value,batches:readSavedBatches(value.batches)});setBatchesError(false);}catch(error){setBatchesError(true);fail(error,'other');}}
  async function batchAction(action:BatchAction,revision:number):Promise<BatchState>{setBusy(true);try{const value=await adminRequest<BatchState>('batches','POST',{...action,revision,confirm:true});const checked={...value,batches:readSavedBatches(value.batches)};setBatches(checked);setBatchesError(false);return checked;}catch(error){fail(error,'other');throw error;}finally{setBusy(false);}}
  const [compared, setCompared] = useState<{ id: string; draft: NewsDraft }>();
  const awaiting = editorial ? Number(Boolean(editorial.draft) && !editorial.approved) + (editorial.queue ?? []).filter(item=>!item.approved).length : undefined;
  const recent = archive?.[0];
  const signedIn = Boolean(overview);
  const storedDraft = overview?.config.editorialDraft;
  const draftChanged = JSON.stringify(draft) !== JSON.stringify(storedDraft ?? emptyDraft);
  const checklistRows=reviewRows([...(storedDraft?[storedDraft]:[]),...(editorial?.queue??[]).map(item=>item.draft)],
    privateWorkspace?.resources??[],archive,catalog?[...catalog.videos.map(v=>v.id),'LPZh9BOjkQs','JP7ITIXGpHk','aircAruvnKk']:undefined);
  async function loadBotEvidence(){
    try{const state=await adminRequest<BotEvidenceState>('bot-evidence');setBotEvidence({...state,report:readBotEvidence(state.report)});setBotEvidenceError(false);}
    catch{setBotEvidenceError(true);}
  }
  async function saveBotEvidence(report:BotEvidence,revision:number){
    const state=await adminRequest<BotEvidenceState>('bot-evidence','POST',{report,revision,confirm:true});
    setBotEvidence({...state,report:readBotEvidence(state.report)});
  }
  async function checkSource(source:string):Promise<SourceReachability>{
    const response=await adminRequest<{status:SourceReachability}>('source-check','POST',{source});
    return ['reachable','missing','unknown','manual'].includes(response.status)?response.status:'unknown';
  }
  const settingsChanged = JSON.stringify(settings) !== JSON.stringify(overview?.config);

  function hydrate(data: AdminOverview) {
    setOverview(data); setSettings(data.config); setDraft(data.config.editorialDraft ?? { ...emptyDraft });
  }
  function forgetSession() {
    setOverview(undefined); setSettings(undefined); setDraft({ ...emptyDraft }); setPrivateWorkspace(undefined);setBotEvidence(undefined);setBotEvidenceError(false);setAiGuard(undefined); setBatches(undefined);setBatchesError(false); setCompared(undefined); setSettingsAudit(undefined);
    setEditorial(undefined); setConfirmPublish(false); setHistory(undefined); setConfirmWithdrawal(undefined); setPreview(undefined); setPassword(''); setPanel('overview');
  }
  function fail(error: unknown, action: 'login' | 'other') {
    const code = error instanceof AdminError ? error.status : 0;
    if (code === 401 && action !== 'login') forgetSession();
    setNotice({ error: true, text:
      code === 429 ? 'كىرىش سىنىقى بەك كۆپ بولدى. بىر ئازدىن كېيىن قايتا سىناڭ.'
      : code === 401 ? (action === 'login' ? 'پارول ماس كەلمىدى.' : 'كىرىش ۋاقتى توشتى. قايتا كىرىڭ.')
      : code === 409 ? 'لايىھە ئۆزگەردى ياكى ئارخىپتا تەكرار بار. بەتنى يېڭىلاپ قايتا تەكشۈرۈڭ.'
      : code === 400 ? 'مەزمۇننى تەكشۈرۈڭ: كەم ياكى تەكرار مەلۇمات بار.'
      : 'مەشغۇلات تاماملانمىدى. مۇلازىمەتنى تەكشۈرۈپ قايتا سىناڭ.' });
  }
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const session = await adminRequest<{ configured: boolean; authenticated: boolean }>('session');
        if (!active) return;
        setReady(session.configured);
        if (session.authenticated) {
          const data = await adminRequest<AdminOverview>('overview');
          if (active) hydrate(data);
        }
      } catch (error) { if (active) fail(error, 'other'); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!signedIn) return;
    const req = new AbortController();
    const timer = window.setTimeout(() => req.abort(), 10000);
    let active = true;
    void Promise.allSettled([
      adminRequest<BatchState>('batches').then(value=>{if(active){setBatches({...value,batches:readSavedBatches(value.batches)});setBatchesError(false);}}).catch(()=>{if(active)setBatchesError(true);}),
      adminRequest<Editorial>('editorial').then(value => { if (active) setEditorial(value); }),
      adminRequest<AdminWorkspace>('workspace').then(value => { if (active) setPrivateWorkspace(value); })
        .catch(() => { if(active)setWorkspaceError(true); }),
      adminRequest<SettingsAuditState>('settings/history').then(value => { if (active) setSettingsAudit(value); }),
      adminRequest<BotEvidenceState>('bot-evidence').then(value=>{if(active){setBotEvidence({...value,report:readBotEvidence(value.report)});setBotEvidenceError(false);}})
        .catch(()=>{if(active)setBotEvidenceError(true);}),

      fetchManifest(AI_NEWS_MANIFEST, req.signal).then(readPublishedNews)
        .then(value => { if (active) setArchive(value); }).catch(() => { if (active) setNewsError(true); }),
      fetchManifest(EDITORIAL_RESOURCE_MANIFEST, req.signal).then(readPublishedResources)
        .then(value => { if (active) setCatalog(value); }).catch(() => { if (active) setCatalogError(true); }),
    ]).finally(() => window.clearTimeout(timer));
    return () => { active = false; req.abort(); window.clearTimeout(timer); };
  }, [signedIn]);

  async function run(fn: () => Promise<void>, action: 'login' | 'other' = 'other') {
    setBusy(true); setNotice(emptyNotice);
    try { await fn(); } catch (error) { fail(error, action); } finally { setBusy(false); }
  }
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run(async () => {
      await adminRequest('login', 'POST', { password });
      setPassword('');
      hydrate(await adminRequest<AdminOverview>('overview'));
    }, 'login');
  }
  async function persist(patch: Partial<SiteConfig>, message: string) {
    await run(async () => {
      // Read current saved fields before merging so the other panel's settings are not overwritten.
      const current = await adminRequest<AdminOverview>('overview');
      const { editorialDraft: _draft, ...common } = current.config;
      const editorialExpectedRevision = 'editorialDraft' in patch ? editorial?.revision : undefined;
      const config = await adminRequest<SiteConfig>('config', 'PUT', { ...common, ...patch, editorialExpectedRevision, settingsExpectedRevision:'announcement' in patch ? settingsAudit?.revision : undefined });
      if ('announcement' in patch) setSettingsAudit(await adminRequest<SettingsAuditState>('settings/history'));

      setOverview({ ...current, config });
      setSettings(previous => previous ? { ...previous, editorialDraft: config.editorialDraft, ...('announcement' in patch ? { announcement: config.announcement, modules: config.modules } : {}) } : config);
      if ('editorialDraft' in patch) {
        setDraft(config.editorialDraft ?? { ...emptyDraft });
        setEditorial(await adminRequest<Editorial>('editorial'));
        setConfirmPublish(false);
      }
      setNotice({ error: false, text: message });
    });
  }
  async function manageQueue(action: 'new'|'select', id?: string) {
    if (!editorial?.enabled || draftChanged) return;
    await run(async () => {
      const result = await adminRequest<Editorial>('editorial/queue', 'POST', {action,id,revision:editorial.revision});
      setEditorial(result); setDraft(result.draft ?? {...emptyDraft}); setPreview(undefined); setCompared(undefined); setConfirmPublish(false);
      setOverview(previous=>previous ? {...previous,config:{...previous.config,editorialDraft:result.draft??undefined}} : previous);
      setSettings(previous=>previous ? {...previous,editorialDraft:result.draft??undefined} : previous);
    });
  }
  async function savePrivate(kind: 'course'|'resource', draft: AdminCourseDraft|AdminResourceDraft) {
    let success = false;
    await run(async () => {
      const result = await adminRequest<AdminWorkspace>('workspace','PUT',{kind,draft});
      setPrivateWorkspace(result); success = true;
      setNotice({error:false,text:'شەخسىي لايىھە ساقلاندى. ئاممىۋى مەزمۇن ئۆزگەرمىدى.'});
    });
    if (!success) throw Error('Private draft not saved');
  }
  async function loadSettingsHistory() {
    try { setSettingsAudit(await adminRequest<SettingsAuditState>('settings/history')); }
    catch(error) { fail(error,'other'); }
  }
  async function restoreSettings(id: string) {
    if (!settingsAudit || !editorial?.enabled || settingsChanged) return;
    await run(async () => {
      const result = await adminRequest<SettingsAuditState & {config:SiteConfig}>('settings/restore','POST',{id,revision:settingsAudit.revision});
      setSettingsAudit(result);
      setOverview(previous=>previous?{...previous,config:result.config}:previous);
      setSettings(result.config);
      setNotice({error:false,text:'بۇرۇنقى باش بەت ۋە قورال تەڭشىكى ئەسلىگە كەلتۈرۈلدى.'});
    });

  }
  async function loadHistory() {
    setHistoryLoading(true);
    try {
      const result = await adminRequest<{ entries: Publication[] }>('editorial/history');
      setHistory(result.entries);
    } catch(error) { fail(error, 'other'); }
    finally { setHistoryLoading(false); }
  }
  async function withdrawArticle(article: Article) {
    if (!editorial?.enabled || confirmWithdrawal !== article) return;
    await run(async () => {
      await adminRequest<Publication>('editorial/withdraw', 'POST', { destination: 'website', article });
      setConfirmWithdrawal(undefined);
      await loadHistory();
      try {
        const response = await fetch(AI_NEWS_MANIFEST, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(10000) });
        if (!response.ok) throw Error('Archive unavailable');
        const current = readPublishedNews(await response.json());
        if (current.some(item => item.id === article.id || item.href.replace(/\/+$/, '') === article.href.replace(/\/+$/, ''))) {
          throw Error('Article is still visible');
        }
        setArchive(current);
        setNotice({ error: false, text: 'خەۋەر تور بېكەتتىن قايتۇرۇۋېلىندى؛ تارىختا ساقلىنىدۇ.' });
      } catch {
        setNotice({ error: true, text: 'قايتۇرۇۋېلىش قوبۇل قىلىندى، ئەمما ئاممىۋى تىزىملىك تېخى دەلىللەنمىدى. بەتنى يېڭىلاپ تەكشۈرۈڭ.' });
      }
    });
  }
  async function editorialAction(action: 'approve' | 'publish') {
    if (!editorial?.enabled || !storedDraft || draftChanged || JSON.stringify(editorial.draft) !== JSON.stringify(storedDraft)) return;
    if (action === 'publish' && (!editorial.approved || !confirmPublish)) return;
    await run(async () => {
      setConfirmPublish(false);
      const result = await adminRequest<Editorial>('editorial/' + action, 'POST',
        { revision: editorial.revision, ...(action === 'publish' ? { destination: 'website' } : {}) });
      setEditorial(result);
      if (action === 'publish') {
        setDraft({ ...emptyDraft }); setPreview(undefined);
        setOverview(previous => previous ? { ...previous, config: { ...previous.config, editorialDraft: undefined } } : previous);
        setSettings(previous => previous ? { ...previous, editorialDraft: undefined } : previous);
        const response = await fetch(AI_NEWS_MANIFEST, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(10000) });
        const fresh = response.ok ? readPublishedNews(await response.json()) : [];
        if (!fresh.some(item => item.id === result.lastPublished && item.href.replace(/\/+$/, '') === storedDraft.href.replace(/\/+$/, ''))) {
          setNotice({ error: true, text: 'ئېلان قىلىش قوبۇل قىلىندى، ئەمما تور ئارخىپىدا تېخى دەلىللەنمىدى. بەتنى يېڭىلاپ تەكشۈرۈڭ.' });
          return;
        }
        setArchive(fresh);
      }
      setNotice({ error: false, text: action === 'approve'
        ? 'مۇشۇ نۇسخا تەستىقلاندى. تېخى ئېلان قىلىنمىدى.'
        : 'خەۋەر تور بېكەتكە ئېلان قىلىندى.' });
    });
  }
  function checkDraft(): NewsDraft | undefined {
    if (!archive) {
      setNotice({ error: true, text: 'ئېلان قىلىنغان خەۋەرلەرنى ئوقۇغىلى بولمىدى. تەكرار خەۋەرنى تەكشۈرۈش ئۈچۈن بەتنى يېڭىلاڭ.' });
      return;
    }
    try {
      const clean = Object.fromEntries(Object.entries(draft).filter(([,value])=>value!==undefined).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]));
      return readNewsDraft(clean, { version: 1, articles: archive });
    } catch {
      setNotice({ error: true, text: 'مەزمۇن، چېسلا ۋە مەنبە ئۇلانمىسىنى تەكشۈرۈڭ. بۇ نومۇر ياكى ئۇلانما بۇرۇن ئېلان قىلىنغان بولۇشىمۇ مۇمكىن.' });
    }
  }
  function formatDraft() {
    const valid = checkDraft();
    if (!valid) return;
    setNotice(emptyNotice); setPreview(valid);
  }
  function downloadDraft() {
    if (!preview) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(preview, null, 2) + '\n'], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url; link.download = preview.id + '.json'; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function updateDraft<K extends keyof NewsDraft>(key: K, value: NewsDraft[K]) {
    setDraft(previous => ({ ...previous, [key]: value })); setPreview(undefined); setConfirmPublish(false);
  }
  const note = notice.text && <p className={'admin-notice' + (notice.error ? ' admin-error' : '')} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>;

  return <main className="admin-center" dir="rtl" lang="ug">
    <header className="admin-top">
      <div>
        <a className="admin-home" href="/">«مىنىڭ ياردەمچىم» <ArrowUpLeft size={16} aria-hidden="true" /></a>
        <h1>تور بېكەت باشقۇرۇش مەركىزى</h1>
      </div>
      {signedIn && <button className="admin-secondary" disabled={busy} onClick={() => void run(async () => {
        await adminRequest('logout', 'POST'); forgetSession();
      })}><LogOut size={17} aria-hidden="true" /> چىقىش</button>}
    </header>
    {loading ? <p role="status">يۈكلىنىۋاتىدۇ…</p> : !overview ? <section className="admin-card admin-login">
      <ShieldCheck size={32} aria-hidden="true" /><h2>باشقۇرغۇچى بولۇپ كىرىڭ</h2>
      <p>بۇ كىرىش پەقەت باشقۇرغۇچى ئۈچۈن. زىيارەتچى ھېسابى بىلەن بۇ يەرگە كىرگىلى بولمايدۇ.</p>
      {note}
      {!ready && <p role="alert">باشقۇرۇش مۇلازىمىتى تېخى تەڭشەلمىگەن.</p>}
      <form onSubmit={login}>
        <label>باشقۇرۇش پارولى<input type="password" autoComplete="current-password" required maxLength={256}
          disabled={busy || !ready} value={password} onChange={event => setPassword(event.target.value)} /></label>
        <button className="admin-primary" disabled={busy || !ready}>كىرىش</button>
      </form>
    </section> : <>
      <div className={'admin-shell'+(panel==='overview'?' admin-shell-today':'')}><nav className="admin-nav" aria-label="باشقۇرۇش بۆلەكلىرى">{panels.map(({ id, title, Icon }) =>
        <button key={id} type="button" aria-current={panel === id ? 'page' : undefined}
          disabled={busy || historyLoading}
          onClick={() => { setPanel(id); setNotice(emptyNotice); setConfirmWithdrawal(undefined); if (id === 'history') void loadHistory(); if(id==='settings')void loadSettingsHistory(); if(id==='batches')void loadBatches(); }}><Icon size={18} aria-hidden="true" />{title}</button>
      )}</nav>
      <div className="admin-work">
      {note}
      {panel === 'overview' && <section className="admin-card admin-today">
        <h2>بۈگۈنكى ئىشلار</h2>
        <div className="admin-metrics">
          <button type="button" onClick={()=>{setPanel('news');setNotice(emptyNotice);}}>
            <strong>{awaiting ?? '—'}</strong><span>تەستىق كۈتۈۋاتىدۇ</span>
          </button>
          <button type="button" onClick={()=>{setPanel('history');setNotice(emptyNotice);void loadHistory();}}>
            <strong>{recent ? 'خەۋەر ئارخىپى' : '—'}</strong><span>يېقىندا ئېلان قىلىندى</span>
          </button>
          <button type="button" onClick={()=>{setPanel('health');setNotice(emptyNotice);}}>
            <strong>{newsError||catalogError||workspaceError ? 'ئاگاھلاندۇرۇش بار' : checklistRows.length || 'بوت تەكشۈرۈلمىدى'}</strong><span>تەكشۈرۈش كېرەك</span>
          </button>
        </div>
        {recent && <p>ئەڭ يېڭى تور خەۋىرى: <strong>{recent.title}</strong></p>}
        <button type="button" className="admin-secondary" onClick={()=>{setPanel('batches');void loadBatches();}}>مەزمۇن توپلىمى ({batches?.batches.reduce((n,x)=>n+x.approvedIds.length,0)??'—'} تەستىقلانغان)</button>
        <p>ئېلان قىلىش ھەر دائىم تەستىقتىن كېيىن ئايرىم جەزملەشنى تەلەپ قىلىدۇ.</p>
      </section>}
      {panel === 'backup' && <AdminBackupPanel busy={busy} enabled={editorial?.enabled!==false}
        onExport={async()=>{try{return await adminRequest<AdminBackup>('backup');}catch(error){fail(error,'other');throw error;}}}
        onPreview={async(backup,restoreSettings)=>{try{return await adminRequest<AdminBackupPreview>('backup/preview','POST',{backup,restoreSettings});}catch(error){if(error instanceof AdminError&&error.status===401)fail(error,'other');throw error;}}}
        onRestore={async(backup,restoreSettings,revision,proof)=>{
          setBusy(true);
          try{
            const result=await adminRequest<{saved:boolean;changed:boolean;publication:false}>('backup/restore','POST',{backup,restoreSettings,revision,proof,confirm:true});
            if(result.saved&&result.changed){
              // Refresh all saved admin state before permitting another edit.
              try{
                const [data,news,workspace,batchState,settingsState]=await Promise.all([
                  adminRequest<AdminOverview>('overview'),adminRequest<Editorial>('editorial'),adminRequest<AdminWorkspace>('workspace'),
                  adminRequest<BatchState>('batches'),adminRequest<SettingsAuditState>('settings/history')]);
                hydrate(data);setEditorial(news);setPrivateWorkspace(workspace);setBatches({...batchState,batches:readSavedBatches(batchState.batches)});setSettingsAudit(settingsState);
              }catch{window.location.reload();}
            }
            return result;
          }catch(error){if(error instanceof AdminError&&error.status===401)fail(error,'other');throw error;}
          finally{setBusy(false);}
        }}/>}
      {panel === 'feedback' && <AdminFeedbackInbox onExpired={()=>fail(new AdminError(401),'other')}/>}
      {panel === 'batches' && <AdminEditorialBatches state={batches} loadError={batchesError} busy={busy} onRefresh={()=>void loadBatches()} onAction={batchAction}/>}
      {panel === 'health' && <section className="admin-card"><h2>تەكشۈرۈش كېرەك</h2>
        <p>زىيارەتچىلەرنىڭ شەخسىي خاتىرىلىرى باشقۇرۇش زاپاسىدىن ئايرىم؛ AI مۇلازىمېتىر ئارقىلىق ئىشلىتىلىدۇ. ئاچقۇچ قىممىتى كۆرسىتىلمەيدۇ.</p>
        <AdminBotEvidence saved={botEvidenceError?undefined:botEvidence} loadError={botEvidenceError} canSave={Boolean(editorial?.enabled)} onSave={saveBotEvidence} onRefresh={()=>void loadBotEvidence()}/>
        <p>تور خەۋەر ئارخىپى: <strong>{newsError?'يۈكلەش مەغلۇپ بولدى': archive?'ئوقۇلدى':'يۈكلىنىۋاتىدۇ…'}</strong></p>
        <p>دەرس مەنبەلىرى: <strong>{catalogError?'يۈكلەش مەغلۇپ بولدى': catalog?'ئوقۇلدى':'يۈكلىنىۋاتىدۇ…'}</strong></p>
        <p>Gemini ئاچقۇچى: <strong>{overview.hasGeminiKey?'تەڭشەلگەن':'تەڭشەلمىگەن'}</strong>. بۇ مودېل سىنىقى ئەمەس.</p>
        <h3>AI ئىشلىتىش چەكلىمىسى</h3>
        <button type="button" className="admin-secondary" disabled={aiGuardBusy} onClick={()=>void checkAiGuard()}>دوكلاتنى تەكشۈرۈش</button>
        <p>بۇ تەكشۈرۈش AI مودېلىنى قوزغاتمايدۇ ۋە ئىشلىتىش سانىنى ئاشۇرمايدۇ.</p>
        {aiGuardBusy ? <p role="status">تەكشۈرۈۋاتىدۇ…</p> : aiGuard && <div className="admin-preview" role="status">
          <p><strong>{aiGuard.mode==='durable-enforced'?'ئورتاق چەكلىمە قوزغىتىلغان، سىناقتىن ئۆتتى':aiGuard.mode==='durable-unavailable'?'ئورتاق چەكلىمە قوزغىتىلغان، مۇلازىمەت تەييار ئەمەس':aiGuard.mode==='no-provider'?'AI مۇلازىمىتى تەڭشەلمىگەن':'ۋاقىتلىق چەكلىمە ئىشلەۋاتىدۇ؛ ئورتاق چەكلىمە تېخى قوزغىتىلمىغان'}</strong></p>
          <p>ئورتاق ساناش مۇلازىمىتى: {aiGuard.ready?'تەييار':'تەييار ئەمەس'}</p>
          <p>قوزغىتىلغاندىكى چەك: بىر مىنۇتتا تېكىست {aiGuard.limits.text}، رەسىم {aiGuard.limits.image}، ئاۋاز {aiGuard.limits.audio}؛ پۈتۈن تور بېكەتتە كۈنىگە {aiGuard.limits.daily} تەلەپ (UTC).</p>
        </div>}
        <AdminContentChecklist rows={checklistRows} newsLoaded={Boolean(archive&&editorial)} resourcesLoaded={Boolean(privateWorkspace&&catalog)}
          onOpen={row=>{setPanel(row.kind);setNotice(emptyNotice);}} onCheck={checkSource}/>
      </section>}
      {panel === 'settings' && settings && <form className="admin-card" onSubmit={event => {
        event.preventDefault();
        void persist({ announcement: settings.announcement, modules: settings.modules }, 'تور بېكەت تەڭشىكى ساقلاندى.');
      }}>
        <h2>تور بېكەت تەڭشىكى</h2>
        <label>باش بەت ئېلانى<textarea rows={4} maxLength={500} value={settings.announcement}
          onChange={event => setSettings({ ...settings, announcement: event.target.value })} /></label>
        <p>ساقلىغاندىن كېيىن باش بەتتە كۆرۈنىدۇ. ئېلاننى ئۆچۈرۈش ئۈچۈن خانىنى بوش قالدۇرۇڭ.</p>
        <fieldset><legend>قوزغىتىلىدىغان قوراللار</legend><div className="admin-switches">
          {managedModules.map(key => <label key={key}><input type="checkbox" checked={settings.modules[key]}
            onChange={event => setSettings({ ...settings, modules: { ...settings.modules, [key]: event.target.checked } })} />{moduleLabels[key]}</label>)}
        </div></fieldset>
        <button className="admin-primary" disabled={busy || !settingsChanged || editorial?.enabled===false}>تەڭشەكنى ساقلاش</button>
      </form>}
      {panel === 'settings' && settingsAudit && <div className="admin-card">
        <AdminSettingsHistory entries={settingsAudit.entries} busy={busy||settingsChanged||!editorial?.enabled} onRestore={restoreSettings}/>
      </div>}
      {panel === 'news' && <section className="admin-card">
        <h2>شەخسىي خەۋەر لايىھىسى</h2>
        <p>لايىھىلەرنى ئايرىم ساقلاپ، سېلىشتۇرۇپ تەكشۈرۈڭ. ساقلاش، تەستىقلاش ۋە ئېلان قىلىش ئايرىم.</p>
        {editorial && <div className="admin-queue">
          <h3>خەۋەر لايىھە تىزىملىكى ({(editorial.queue?.length ?? 0) + Number(Boolean(storedDraft))} / {editorial.queueLimit ?? 8})</h3>
          {storedDraft && <p>ھازىر ئوچۇق: <strong>{storedDraft.title}</strong> · {editorial.approved?'تەستىقلانغان':'تەستىق كۈتۈۋاتىدۇ'}</p>}
          <button type="button" className="admin-secondary" disabled={busy||draftChanged||!storedDraft||!editorial.enabled}
            onClick={()=>void manageQueue('new')}>ساقلانغاننى تىزىملىككە قويۇپ يېڭى لايىھە باشلاش</button>
          <ul className="admin-history">{(editorial.queue??[]).map(item=><li key={item.draft.id} className="admin-preview">
            <strong>{item.draft.title}</strong>
            <span>{item.approved?'تەستىقلانغان':'تەستىق كۈتۈۋاتىدۇ'}</span>
            <div className="admin-actions">
              <button type="button" className="admin-secondary" onClick={()=>setCompared({id:item.draft.id,draft:item.draft})}>سېلىشتۇرۇش</button>
              <button type="button" className="admin-secondary" disabled={busy||draftChanged||!editorial.enabled} onClick={()=>void manageQueue('select',item.draft.id)}>تەھرىرلەشكە ئېچىش</button>
            </div>
          </li>)}</ul>
          {compared && <div className="admin-compare">
            <article className="admin-preview"><h4>ھازىرقى لايىھە</h4><p>{draft.title||'لايىھە تېخى يوق'}</p><p>{draft.summary}</p></article>
            <article className="admin-preview"><h4>تىزىملىكتىكى لايىھە</h4><p>{compared.draft.title}</p><p>{compared.draft.summary}</p>
              <a href={compared.draft.href} target="_blank" rel="noopener noreferrer">ئەسلى مەنبە</a></article>
          </div>}
        </div>}
        {newsError && <p role="alert">ئېلان قىلىنغان خەۋەرلەرنى ئوقۇغىلى بولمىدى.</p>}
        <form onSubmit={event => {
          event.preventDefault();
          const valid = checkDraft();
          if (valid) { setPreview(valid); void persist({ editorialDraft: valid }, 'شەخسىي لايىھە ساقلاندى. ئېلان قىلىنمىدى.'); }
        }}>
          <div className="admin-fields">
            <label>خەۋەر نومۇرى<input dir="ltr" required placeholder="news-..." maxLength={maxFields.id} value={draft.id} onChange={e => updateDraft('id', e.target.value)} /></label>
            <label>مەنبە<select value={draft.source} onChange={e => updateDraft('source', e.target.value as NewsDraft['source'])}>
              {Object.entries(newsSourceNames).map(([key,label])=><option key={key} value={key}>{label}</option>)}
            </select></label>
            <label>مەنبە ئۇلانمىسى<input dir="ltr" type="url" required maxLength={maxFields.href} value={draft.href} onChange={e => updateDraft('href', e.target.value)} /></label>
            <label>ئەسلى ئېلان چېسلاسى<input dir="ltr" type="date" required value={draft.sourceDate} onChange={e => updateDraft('sourceDate', e.target.value)} /></label>
            <label>مۇناسىۋەتلىك دەرس<select value={draft.lesson??''} onChange={e=>updateDraft('lesson', e.target.value ? Number(e.target.value) : undefined)}><option value="">تاللانمىدى</option>{Array.from({length:32},(_,i)=><option key={i+1} value={i+1}>{i+1}-دەرس</option>)}</select></label>
          </div>
          <label>ماۋزۇ<input required maxLength={maxFields.title} value={draft.title} onChange={e => updateDraft('title', e.target.value)} /></label>
          <label>قىسقىچە مەزمۇن<textarea required rows={4} maxLength={maxFields.summary} value={draft.summary} onChange={e => updateDraft('summary', e.target.value)} /></label>
          <label>نېمىشقا مۇھىم؟<textarea required rows={3} maxLength={maxFields.why} value={draft.why} onChange={e => updateDraft('why', e.target.value)} /></label>
          <div className="admin-actions">
            <button type="submit" className="admin-primary" disabled={busy || !archive || !draftChanged || editorial?.enabled === false}>لايىھىنى ساقلاش</button>
            <button type="button" className="admin-secondary" disabled={busy || !archive} onClick={formatDraft}>ئالدىن كۆرۈش</button>
          </div>
        </form>
        {preview && <div className="admin-compare admin-reader-compare">
          <article className="admin-preview">
            <h3>ئەسلى مەنبە</h3><p><a href={preview.href} target="_blank" rel="noopener noreferrer">ئەسلى ماقالىنى ئېچىش</a></p>
            <p><bdi>{preview.sourceDate}</bdi></p><p>تەرجىمىنى ئەسلى تېكىست بىلەن ئۆزىڭىز سېلىشتۇرۇڭ.</p>
          </article>
          <AdminNewsReaderPreview draft={preview} onDownload={downloadDraft}/>
        </div>}
        <AdminNewsChanges before={storedDraft} after={draft}/>
        {storedDraft && editorial?.enabled && JSON.stringify(editorial.draft) === JSON.stringify(storedDraft) && <section className="admin-preview">
          <h3>تورغا چىقىرىش تەستىقى</h3>
          <p><strong>{storedDraft.title}</strong> · {editorial.approved ? 'تەستىقلانغان' : 'تەستىق كۈتۈۋاتىدۇ'}</p>
          <p>{draftChanged ? 'ئالدى بىلەن ئۆزگەرتىشلەرنى ساقلاڭ؛ ئۆزگەرتىلگەن لايىھە قايتا تەستىقلىنىشى كېرەك.' : 'بۇ تەستىق پەقەت ساقلانغان نۇسخىغا ماس كېلىدۇ. تېلېگرامغا يوللانمايدۇ.'}</p>
          <div className="admin-actions">
            {!editorial.approved && <button type="button" className="admin-secondary" disabled={busy || draftChanged || !preview}
              onClick={() => void editorialAction('approve')}>ساقلانغان نۇسخىنى تەستىقلاش</button>}
            {editorial.approved && !confirmPublish && <button type="button" className="admin-primary" disabled={busy || draftChanged || !preview}
              onClick={() => setConfirmPublish(true)}>تورغا ئېلان قىلىش</button>}
          </div>
          {confirmPublish && <div role="group" aria-label="ئېلان قىلىشنى جەزملەش">
            <p>«{storedDraft.title}» خەۋىرى پەقەت بۇ تور بېكەتنىڭ ئاممىۋى ئارخىپىغا قوشۇلىدۇ. جەزملەمسىز؟</p>
            <div className="admin-actions">
              <button type="button" className="admin-primary" disabled={busy || draftChanged} onClick={() => void editorialAction('publish')}>جەزملەش ۋە ئېلان قىلىش</button>
              <button type="button" className="admin-secondary" disabled={busy} onClick={() => setConfirmPublish(false)}>ۋاز كېچىش</button>
            </div>
          </div>}
        </section>}
        {editorial?.enabled === false && <p role="status">سىناق تور بېتىدە تەستىقلاش ۋە ئېلان قىلىش توختىتىلغان.</p>}
        <details><summary>ئېلان قىلىنغان خەۋەرلەر ({archive?.length ?? '—'})</summary>
          <ul>{archive?.map(item => <li key={item.id}><a href={item.href} target="_blank" rel="noopener noreferrer">{item.title}</a></li>)}</ul>
        </details>
      </section>}
      {panel === 'history' && <section className="admin-card">
        <h2>خەۋەر ئېلان تارىخى</h2>
        <p>تورغا چىققان ۋە قايتۇرۇۋېلىنغان خەۋەرلەر. لايىھەلەر بۇ تىزىملىككە قوشۇلمايدۇ.</p>
        <button type="button" className="admin-secondary" disabled={busy || historyLoading}
          onClick={() => { setNotice(emptyNotice); setConfirmWithdrawal(undefined); void loadHistory(); }}>تارىخنى يېڭىلاش</button>
        {historyLoading ? <p role="status">ئېلان تارىخى يۈكلىنىۋاتىدۇ…</p> :
          history?.length ? <ul className="admin-history">{history.map(({ article, status, withdrawnAt }) => <li key={article.id} className="admin-preview">
            <h3>{article.title}</h3>
            <p>ئېلان قىلىنغان ۋاقىت: <time dateTime={article.publishedAt} dir="ltr">{article.publishedAt}</time></p>
            {withdrawnAt ? <p>قايتۇرۇۋېلىنغان ۋاقىت: <time dateTime={withdrawnAt} dir="ltr">{withdrawnAt}</time></p> : <p>توردا كۆرۈنىدۇ</p>}
            {status === 'published' && editorial?.enabled && confirmWithdrawal !== article &&
              <button type="button" className="admin-secondary" disabled={busy || !!confirmWithdrawal}
                onClick={() => setConfirmWithdrawal(article)}>ئېلاننى قايتۇرۇۋېلىش</button>}
            {confirmWithdrawal === article && <div role="group" aria-label="قايتۇرۇۋېلىشنى جەزملەش">
              <p>«{article.title}» پەقەت بۇ تور بېكەتنىڭ ئاممىۋى تىزىملىكىدىن ئېلىنىدۇ. تارىختا قالىدۇ؛ باشقا سۇپىلارغا تەسىر قىلمايدۇ.</p>
              <div className="admin-actions">
                <button type="button" className="admin-primary" disabled={busy} onClick={() => void withdrawArticle(article)}>جەزملەش ۋە قايتۇرۇۋېلىش</button>
                <button type="button" className="admin-secondary" disabled={busy} onClick={() => setConfirmWithdrawal(undefined)}>ۋاز كېچىش</button>
              </div>
            </div>}
          </li>)}</ul> : history ? <p>ئېلان تارىخى تېخى يوق.</p> : null}
      </section>}
      {(panel === 'video'||panel === 'book') && <section className="admin-card">{privateWorkspace ?
        <AdminResourceWorkspace kind={panel} drafts={privateWorkspace.resources} onSave={draft=>savePrivate('resource',draft)} busy={busy||!editorial?.enabled}/>
        : <p role={workspaceError?'alert':'status'}>{workspaceError?'شەخسىي لايىھىلەر يۈكلەنمىدى.':'يۈكلىنىۋاتىدۇ…'}</p>}</section>}
      {panel === 'catalog' && <section className="admin-card">
        <h2>دەرس ۋە مەنبەلەر</h2>
        <p>ئاممىۋى دەرس بىلەن شەخسىي تەھرىر لايىھىسى ئايرىم. ئۆگەنگۈچىلەرنىڭ نەتىجىسى ئۆزگەرمەيدۇ.</p>
        {privateWorkspace ? <AdminCourseWorkspace drafts={privateWorkspace.courses} onSave={draft=>savePrivate('course',draft)} busy={busy||!editorial?.enabled}/>
         : <p role={workspaceError?'alert':'status'}>{workspaceError?'شەخسىي لايىھىلەر يۈكلەنمىدى.':'يۈكلىنىۋاتىدۇ…'}</p>}
        <a className="admin-secondary" href="/ustaz/learn" target="_blank" rel="noopener noreferrer">AI ئۇستازنىڭ دەرسلىرىنى ئېچىش</a>
        {catalogError ? <p role="alert">مەنبەلەر تىزىملىكىنى ئوقۇغىلى بولمىدى.</p> : !catalog ? <p role="status">مەنبەلەر يۈكلىنىۋاتىدۇ…</p> : <>
          <h3>قوشۇمچە سىن دەرسلىرى</h3><ul>{catalog.videos.map(item => <li key={item.id}><bdi>{item.title}</bdi> · {item.lesson}-دەرس</li>)}</ul>
          <h3>كىتاب تەرجىمە پارچىلىرى</h3><ul>{catalog.translations.map(item => <li key={item.id}><a href={item.source} target="_blank" rel="noopener noreferrer">{item.title}</a> · {item.lesson}-دەرس · <bdi>{item.license}</bdi></li>)}</ul>
        </>}
      </section>}
      </div></div>
    </>}
  </main>;
}
