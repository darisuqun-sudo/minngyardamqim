import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import type { NewsDraft } from '../aiNews';

export const newsSourceName = { google:'Google AI', openai:'OpenAI News', huggingface:'Hugging Face Blog' } as const;
export type StoryLabels = { why: string; sourceDate: string; publishedDate: string; source: string; unpublished?: string };

export function NewsStory({ article, labels, open, publishedAt, children,onDisclosure }: {
  article: NewsDraft; labels: StoryLabels; open?: boolean; publishedAt?: string; children?: ReactNode; onDisclosure?: (open:boolean)=>void;
}) {
  return <details open={open} onToggle={event=>onDisclosure?.(event.currentTarget.open)}>
    <summary lang="ug" dir="rtl">{article.title}</summary>
    <p lang="ug" dir="rtl">{article.summary}</p>
    <p><strong>{labels.why}</strong> <bdi lang="ug" dir="rtl">{article.why}</bdi></p>
    <div className="ai-news-dates ai-resource-note">
      <span>{labels.sourceDate}: <time dateTime={article.sourceDate} dir="ltr">{article.sourceDate}</time></span>
      {publishedAt ? <span>{labels.publishedDate}: <time dateTime={publishedAt} dir="ltr">{publishedAt.slice(0,10)}</time></span> : labels.unpublished ? <span>{labels.unpublished}</span> : null}
    </div>
    <div className="ai-resource-actions">
      <a className="ai-source-link" href={article.href} target="_blank" rel="noopener noreferrer" aria-label={labels.source+': '+newsSourceName[article.source]}>
        <ExternalLink size={14} aria-hidden="true"/>{labels.source}
      </a>
      {children}
    </div>
  </details>;
}
