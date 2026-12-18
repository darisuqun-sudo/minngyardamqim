import { useState, type FormEvent } from 'react';
import {
  adminCourseCatalog, adminCourseLevels, ADMIN_COURSE_DRAFT_LIMITS, courseDraftText,
  type AdminCourseDraft, type PublishedAdminCourse,
} from '../adminCourseCatalog';

export type { AdminCourseDraft } from '../adminCourseCatalog';

interface Props {
  drafts: readonly AdminCourseDraft[];
  onSave: (draft: AdminCourseDraft) => void | Promise<void>;
  busy?: boolean;
}

function CourseEditor({ published, draft, busy, onSave }: {
  published: PublishedAdminCourse;
  draft?: AdminCourseDraft;
  busy: boolean;
  onSave: Props['onSave'];
}) {
  const [title, setTitle] = useState(draft?.title ?? published.title);
  const [example, setExample] = useState(draft?.example ?? published.example);
  const [preview, setPreview] = useState<Pick<AdminCourseDraft, 'title' | 'example'>>();
  const [localBusy, setLocalBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const disabled = busy || localBusy;
  const clean = courseDraftText(title, example);
  const changed = !!clean && (clean.title !== (draft?.title ?? published.title)
    || clean.example !== (draft?.example ?? published.example));
  const differsFromPublished = !!clean && (clean.title !== published.title || clean.example !== published.example);
  const canSave = changed && (differsFromPublished || !!draft);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (disabled || !canSave || !clean) return;
    setSaveError(false);
    setLocalBusy(true);
    try {
      await onSave({ lesson: published.lesson, ...clean });
    } catch {
      setSaveError(true);
    } finally {
      setLocalBusy(false);
    }
  }

  return <>
    <details className="admin-preview">
      <summary>{published.lesson}-دەرس · توردا ئېلان قىلىنغان نۇسخا</summary>
      <h3>{published.title}</h3>
      <p><strong>نىشان:</strong> {published.goal}</p>
      <p style={{ whiteSpace: 'pre-wrap' }}><strong>مىسال:</strong> {published.example}</p>
      <p><a href={`/ustaz/learn#lesson-${published.lesson}`} target="_blank" rel="noopener noreferrer">ئاممىۋى دەرس بېتىنى ئېچىش</a></p>
    </details>
    <form onSubmit={submit}>
      <h3>شەخسىي دەرس لايىھىسى</h3>
      {draft?.updatedAt && <p>ئاخىرقى ساقلاش: <time dateTime={draft.updatedAt} dir="ltr">{draft.updatedAt}</time></p>}
      <label>لايىھە ماۋزۇسى
        <input required maxLength={ADMIN_COURSE_DRAFT_LIMITS.title} value={title} disabled={disabled}
          onChange={event => { setTitle(event.target.value); setPreview(undefined); }} />
      </label>
      <label>لايىھە مىسالى
        <textarea required rows={6} maxLength={ADMIN_COURSE_DRAFT_LIMITS.example} value={example} disabled={disabled}
          onChange={event => { setExample(event.target.value); setPreview(undefined); }} />
      </label>
      <div className="admin-actions">
        <button type="button" className="admin-secondary" disabled={!clean || disabled}
          onClick={() => clean && setPreview(clean)}>لايىھىنى ئالدىن كۆرۈش</button>
        <button type="submit" className="admin-primary" disabled={!canSave || disabled}>شەخسىي لايىھىنى ساقلاش</button>
      </div>
      {saveError && <p role="alert">شەخسىي لايىھە ساقلانمىدى. قايتا سىناڭ.</p>}
    </form>
    {preview && <article className="admin-preview">
      <p role="status">شەخسىي ئالدىن كۆرۈش · ئېلان قىلىنمىغان</p>
      <h3>{preview.title}</h3>
      <p style={{ whiteSpace: 'pre-wrap' }}>{preview.example}</p>
    </article>}
  </>;
}

export function AdminCourseWorkspace({ drafts, onSave, busy = false }: Props) {
  const [lesson, setLesson] = useState(1);
  const [pendingLesson, setPendingLesson] = useState(1);
  const published = adminCourseCatalog[lesson - 1]!;
  const draft = drafts.find(item => item.lesson === lesson);
  return <section className="admin-card" aria-labelledby="admin-course-title">
    <h2 id="admin-course-title">AI ئۇستاز دەرسلىرىنى باشقۇرۇش</h2>
    <p>32 دەرس · 3 سەۋىيە. لايىھە ساقلاش ئاممىۋى دەرس، 98 نومۇرلۇق شەرت ياكى ئۆگەنگۈچىنىڭ ئىلگىرىلىشىنى ئۆزگەرتمەيدۇ.</p>
    <label>دەرسنى تاللاش
      <select value={pendingLesson} disabled={busy} onChange={event => setPendingLesson(Number(event.target.value))}>
        {adminCourseLevels.map(level => <optgroup key={level.id} label={level.label}>
          {adminCourseCatalog.filter(item => item.level === level.id).map(item =>
            <option key={item.lesson} value={item.lesson}>{item.lesson}. {item.title}{drafts.some(d => d.lesson === item.lesson) ? ' · لايىھە بار' : ''}</option>)}
        </optgroup>)}
      </select>
    </label>
    <div className="admin-actions">
      <button className="admin-secondary" type="button" disabled={busy || pendingLesson === lesson}
        onClick={() => {
          if (pendingLesson >= 1 && pendingLesson <= adminCourseCatalog.length) setLesson(pendingLesson);
        }}>تاللانغان دەرسنى ئېچىش</button>
    </div>
    <p>باشقا دەرسنى ئاچسىڭىز، ساقلانمىغان ئۆزگەرتىش قالمايدۇ.</p>
    <CourseEditor key={lesson} published={published} draft={draft} busy={busy} onSave={onSave} />
  </section>;
}
