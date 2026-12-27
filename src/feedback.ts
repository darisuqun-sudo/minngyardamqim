/** Feedback is a separate, minimal private record, never an account/vault export. */
import {toolPages} from './workspaceRoutes';
import {containsLikelyCredential} from './utils/attachmentPolicy';

export const feedbackCategories = ['instructions','bug','accessibility','suggestion','other'] as const;
export const feedbackLocations = [
  'general','home','chat','tools','resources','course','projects',
  ...Array.from({length:32},(_,i)=>'lesson-'+(i+1)),
  ...toolPages.map(tool=>'tool-'+tool),
];
export type FeedbackPayload = {category: typeof feedbackCategories[number]; location:string; message:string};
export type FeedbackReceipt = {kind:'accepted';receipt:string};
export const feedbackReceiptPattern=/^[a-f0-9]{32}$/;
export function validFeedback(input:unknown):input is FeedbackPayload {
  if (!input || typeof input!=='object' || Array.isArray(input)) return false;
  const data=input as Record<string,unknown>;
  return Object.keys(data).length===3
    && feedbackCategories.includes(data.category as FeedbackPayload['category'])
    && typeof data.location==='string' && feedbackLocations.includes(data.location)
    && typeof data.message==='string' && data.message.length>=10 && data.message.length<=1000
    && data.message.trim()===data.message
    && !/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(data.message)
    && !containsLikelyCredential(data.message)
    && !/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i.test(data.message)
    && !/\b(?:Bearer\s+\S+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/i.test(data.message)
    && !/(?:\b(?:password|passwd|passphrase|api[_ -]?key|access[_ -]?token|refresh[_ -]?token|secret|authorization|token)\b|پارول|مەخپىي ئاچقۇچ)\s*['"]?\s*[:=]\s*\S+/i.test(data.message)
    && !/(?:https?|postgres(?:ql)?|mysql):\/\/[^\s/]+:[^\s/]+@|[?&](?:key|token|password|secret|api[_-]?key|signature|access_token|code)=\S/i.test(data.message);
}
export function feedbackEnabled() {
  // Even an inherited production secret must never make a hosted preview a
  // live feedback writer or reader. Fixture uses isolated mock storage only.
  return process.env.VERCEL_ENV!=='preview' &&
    (!(process.env.VERCEL==='1'||process.env.VERCEL==='true') ||
      ['production','fixture'].includes(process.env.VERCEL_ENV??''));
}
export type FeedbackRow = FeedbackPayload & {receipt:string;created_at:string;reviewed:boolean};
export function validFeedbackRow(input:unknown):input is FeedbackRow{
  if(!input || typeof input!=='object')return false;
  const row=input as FeedbackRow;
  return validFeedback({category:row.category,location:row.location,message:row.message}) &&
    typeof row.receipt==='string' && feedbackReceiptPattern.test(row.receipt) &&
    typeof row.created_at==='string' && Number.isFinite(Date.parse(row.created_at)) && typeof row.reviewed==='boolean';
}
