import { useState } from 'react';
import type { NewsDraft } from '../aiNews';
import { compareDraftText } from '../newsDraftDiff';
import { NewsStory } from './NewsStory';

const labels = { why:'نېمىشقا مۇھىم؟', sourceDate:'ئەسلى ئېلان ۋاقتى', publishedDate:'بۇ تور بەتتە ئېلان قىلىنغان ۋاقىت',
  source:'ئەسلى مەنبە', unpublished:'تېخى ئېلان قىلىنمىدى' };
const fieldLabels = { title:'ماۋزۇ', summary:'قىسقىچە مەزمۇن', why:'نېمىشقا مۇھىم؟' };
const metadataLabels = { id:'خەۋەر نومۇرى', source:'مەنبە', href:'مەنبە ئۇلانمىسى', sourceDate:'ئەسلى ئېلان چېسلاسى',lesson:'مۇناسىۋەتلىك دەرس' };

export function AdminNewsChanges({ before, after }: { before?: NewsDraft; after: NewsDraft }) {
  if (!before) return null;
  const fields = compareDraftText(before, after);
  const metadata = (Object.keys(metadataLabels) as Array<keyof typeof metadataLabels>).filter(key => before[key] !== after[key]);
  return <section className="admin-preview admin-news-diff" aria-labelledby="admin-news-diff-title">
    <h3 id="admin-news-diff-title">ئۆزگەرگەن جۈملىلەر</h3>
    <p>ئېكراندىكى لايىھە ساقلانغان نۇسخا بىلەن سېلىشتۇرۇلىدۇ.</p>
    {fields.length === 0 && metadata.length === 0 && <p>ئۆزگىرىش يوق.</p>}
    {fields.map(group => <div key={group.field}>
      <h4>{fieldLabels[group.field]}</h4>
      <ul>{group.changes.map(({kind, text}, i) => <li key={i}>
        {kind === 'removed' ? <><span>ئېلىۋېتىلدى: </span><del>{text}</del></> : <><span>قوشۇلدى: </span><ins>{text}</ins></>}
      </li>)}</ul>
    </div>)}
    {metadata.length > 0 && <div><h4>مەنبە ۋە باشقا ئۆزگىرىشلەر</h4><ul>
      {metadata.map(key => <li key={key}><strong>{metadataLabels[key]}: </strong>
        <del><bdi>{before[key]}</bdi></del>{' '}<ins><bdi>{after[key]}</bdi></ins>
      </li>)}
    </ul></div>}
  </section>;
}

export function AdminNewsReaderPreview({ draft, onDownload }: {draft: NewsDraft; onDownload: () => void}) {
  const [layout, setLayout] = useState<'phone' | 'desktop'>('phone');
  return <section className="admin-preview admin-reader-preview" aria-labelledby="admin-reader-title">
    <h3 id="admin-reader-title">ئېلان قىلىشتىن بۇرۇن ئوقۇرمەن كۆرۈنۈشى</h3>
    <p>بۇ پەقەت شەخسىي كۆرۈنۈش. ئېلان قىلىنمىدى.</p>
    <div role="group" aria-label="ئېكران كەڭلىكى" className="admin-actions">
      <button type="button" className="admin-secondary" aria-pressed={layout === 'phone'} onClick={() => setLayout('phone')}>تېلېفون</button>
      <button type="button" className="admin-secondary" aria-pressed={layout === 'desktop'} onClick={() => setLayout('desktop')}>كومپيۇتېر</button>
    </div>
    {layout === 'desktop' && <p className="admin-reader-hint">تار ئېكراندا كومپيۇتېر كۆرۈنۈشىنى ئوڭ-سولغا سۈرۈپ كۆرەلەيسىز.</p>}
    <div className="admin-reader-scroll" role="region" aria-label="ئوقۇرمەن كۆرۈنۈشى">
      <div data-reader-layout={layout} className="admin-story-frame studio-panel ai-resource-panel" lang="ug" dir="rtl">
        <NewsStory article={draft} labels={labels} open />
      </div>
    </div>
    <button type="button" className="admin-secondary" onClick={onDownload}>لايىھىنى JSON قىلىپ چۈشۈرۈش</button>
  </section>;
}
