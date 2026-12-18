import { useEffect, useId, useState, type FormEvent } from 'react';
import { BookOpen, ExternalLink, FileVideo2, LockKeyhole, Plus } from 'lucide-react';
import {
  resourceDraftLimits, safeResourceDraftSource, validateAdminResourceDraft,
  type AdminResourceDraft, type AdminResourceKind,
} from '../adminResourceDraft';
import './admin-resource-workspace.css';

export type { AdminResourceDraft } from '../adminResourceDraft';

interface AdminResourceWorkspaceProps {
  drafts?: readonly AdminResourceDraft[];
  kind: AdminResourceKind;
  onSave: (draft: AdminResourceDraft) => void | Promise<void>;
  busy?: boolean;
}

const noDrafts: readonly AdminResourceDraft[] = [];
const copy = {
  video: { title: 'سىن دەرسى لايىھەلىرى', add: 'يېڭى سىن لايىھىسى', source: 'ئەسلى سىننىڭ ئۇلانمىسى', icon: FileVideo2 },
  book: { title: 'كىتاب لايىھەلىرى', add: 'يېڭى كىتاب لايىھىسى', source: 'ئەسلى كىتابنىڭ ئۇلانمىسى', icon: BookOpen },
} as const;

type FormDraft = Omit<AdminResourceDraft, 'lesson'> & { lesson: string };
const empty = (kind: AdminResourceKind): FormDraft => ({ id: '', kind, title: '', source: '', summary: '', lesson: '', license: '' });
const formFrom = (draft: AdminResourceDraft): FormDraft => ({ ...draft, lesson: String(draft.lesson) });

export function AdminResourceWorkspace({ drafts = noDrafts, kind, onSave, busy = false }: AdminResourceWorkspaceProps) {
  return <ResourceEditor key={kind} drafts={drafts} kind={kind} onSave={onSave} busy={busy} />;
}

function ResourceEditor({ drafts = noDrafts, kind, onSave, busy }: AdminResourceWorkspaceProps) {
  const titleId = useId();
  const formTitleId = useId();
  const [chosen, setChosen] = useState('');
  const [draft, setDraft] = useState<FormDraft>(() => empty(kind));
  const [baseline, setBaseline] = useState<FormDraft>(() => empty(kind));
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{error: boolean; text: string}>();
  const [pending, setPending] = useState<{ id: string; draft: FormDraft }>();
  const locked = Boolean(busy || loading);
  const unsaved = JSON.stringify(draft) !== JSON.stringify(baseline);
  const source = safeResourceDraftSource(draft.source.trim());
  const category = copy[kind];
  const Icon = category.icon;
  const list = drafts.filter(item => item.kind === kind);

  useEffect(() => {
    if (!chosen || unsaved || locked) return;
    const latest = drafts.find(item => item.id === chosen && item.kind === kind);
    if (!latest) return;
    const value = formFrom(latest);
    if (JSON.stringify(value) !== JSON.stringify(draft)) {
      setDraft(value); setBaseline(value);
    }
  }, [chosen, draft, drafts, kind, locked, unsaved]);

  function resetTo(id: string, form: FormDraft) {
    setChosen(id); setDraft(form); setBaseline(form); setNotice(undefined); setPending(undefined);
  }
  function changeSelection(id: string, form: FormDraft) {
    if (id === chosen && id) return;
    if (unsaved) { setPending({ id, draft: form }); return; }
    resetTo(id, form);
  }
  function update<K extends keyof FormDraft>(key: K, value: FormDraft[K]) {
    setDraft(previous => ({ ...previous, [key]: value }));
    setNotice(undefined);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (locked || !unsaved) return;
    const { updatedAt: _previousUpdate, ...values } = draft;
    const next = validateAdminResourceDraft({
      ...values,
      id: chosen || 'resource-'+kind+'-'+crypto.randomUUID(),
      lesson: Number(draft.lesson),
    });
    if (!next) {
      setNotice({ error: true, text: 'مەزمۇن، HTTPS مەنبە ئۇلانمىسى، ئىجازەتنامە ۋە 1–32 ئارىسىدىكى دەرس نومۇرىنى تەكشۈرۈڭ.' });
      return;
    }
    setLoading(true);
    try {
      await onSave(next);
      const saved = formFrom(next);
      setChosen(next.id); setDraft(saved); setBaseline(saved);
      setNotice({ error: false, text: 'شەخسىي لايىھە ساقلاندى. ئاممىغا ئېلان قىلىنمىدى.' });
    } catch {
      setNotice({ error: true, text: 'لايىھە ساقلاندى دەپ جەزملەشتۈرگىلى بولمىدى. تېكىستىڭىز بۇ يەردە قالدى.' });
    } finally { setLoading(false); }
  }

  return <section className="admin-card resource-drafts" aria-labelledby={titleId}>
    <header className="resource-drafts-heading">
      <div><h2 id={titleId}><Icon aria-hidden="true" size={22}/>{category.title}</h2>
        <p><LockKeyhole aria-hidden="true" size={15}/> پەقەت باشقۇرغۇچىغا كۆرۈنىدۇ. ھوقۇق ۋە تەستىق دەلىللەنمىگۈچە ئېلان قىلىنمايدۇ.</p></div>
      <button type="button" className="admin-secondary" disabled={locked} onClick={() => changeSelection('', empty(kind))}><Plus aria-hidden="true" size={15}/>{category.add}</button>
    </header>
    <div className="resource-drafts-list" aria-label={category.title}>
      {list.length ? list.map(item => <button type="button" key={item.id} className="admin-secondary"
        aria-pressed={item.id === chosen} disabled={locked} onClick={() => changeSelection(item.id, formFrom(item))}>
        <bdi>{item.title}</bdi><span> · {item.lesson}-دەرس</span>
      </button>) : <p>ساقلانغان لايىھە تېخى يوق.</p>}
    </div>
    {pending && <div className="admin-notice" role="status">
      <p>ساقلانمىغان ئۆزگەرتىشلەر بار. ئۇلارنى تاشلاپ باشقا لايىھىنى ئاچامسىز؟</p>
      <div className="admin-actions">
        <button type="button" className="admin-secondary" onClick={() => resetTo(pending.id, pending.draft)}>ئۆزگەرتىشنى تاشلاش</button>
        <button type="button" className="admin-secondary" onClick={() => setPending(undefined)}>بۇ لايىھىدە قېلىش</button>
      </div>
    </div>}
    <div className="resource-drafts-grid">
      <form aria-labelledby={formTitleId} onSubmit={event => void save(event)}>
        <h3 id={formTitleId}>ئۇيغۇرچە لايىھە</h3>
        <fieldset disabled={locked} className="resource-drafts-fields">
          <label>ماۋزۇ<input dir="auto" required maxLength={resourceDraftLimits.title} value={draft.title}
            onChange={event => update('title', event.target.value)}/></label>
          <label>قىسقىچە مەزمۇن ياكى ئۆگىنىش يېتەكچىسى<textarea dir="auto" required rows={5}
            maxLength={resourceDraftLimits.summary} value={draft.summary} onChange={event => update('summary', event.target.value)}/></label>
          <label>مۇناسىۋەتلىك دەرس
            <select required value={draft.lesson} onChange={event => update('lesson', event.target.value)}>
              <option value="">دەرسنى تاللاڭ</option>
              {Array.from({ length: 32 }, (_, i) => <option key={i} value={i + 1}>{i + 1}-دەرس</option>)}
            </select>
          </label>
          <label>{category.source}<input type="url" dir="ltr" required maxLength={resourceDraftLimits.source}
            placeholder="https://" value={draft.source} onChange={event => update('source', event.target.value)}/></label>
          <label>ئىجازەتنامە ياكى رۇخسەت ئەسكەرتىشى<input dir="auto" required maxLength={resourceDraftLimits.license}
            placeholder="مەسىلەن: CC BY-SA 4.0 ياكى تېخى تەكشۈرۈلمىدى" value={draft.license}
            onChange={event => update('license', event.target.value)}/></label>
          <button type="submit" className="admin-primary" disabled={locked || !unsaved || Boolean(pending)}>شەخسىي لايىھىنى ساقلاش</button>
        </fieldset>
      </form>
      <aside className="resource-drafts-source">
        <h3>ئەسلى مەنبە بىلەن سېلىشتۇرۇش</h3>
        <p>بۇ بەت مەنبەنى ئۆزلۈكىدىن يۈكلىمەيدۇ. ئۇلانمىنى ئايرىم ئېچىپ، لايىھە ۋە نەشر رۇخسىتىنى سېلىشتۇرۇڭ.</p>
        {source ? <><p className="resource-drafts-url"><bdi>{source}</bdi></p>
          <a className="admin-secondary" href={source} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" size={15}/> ئەسلى مەنبەنى ئېچىش</a></>
          : <p>توغرا HTTPS مەنبە ئۇلانمىسى كىرگۈزۈلگەندە بۇ يەردە كۆرۈنىدۇ.</p>}
        <div className="resource-drafts-preview"><h3>لايىھىنىڭ ئالدىن كۆرۈنۈشى</h3>
          {draft.title.trim() && <strong dir="auto">{draft.title}</strong>}
          {draft.summary.trim() ? <p dir="auto">{draft.summary}</p> : <p>قىسقىچە مەزمۇن كىرگۈزۈلمىدى.</p>}
          {draft.license.trim() && <p>ئىجازەت ئەسكەرتىشى: <bdi>{draft.license}</bdi></p>}
        </div>
      </aside>
    </div>
    {notice && <p role={notice.error ? 'alert' : 'status'} className={'admin-notice'+(notice.error?' admin-error':'')}>{notice.text}</p>}
  </section>;
}
