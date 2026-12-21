import type { NewsDraft } from './aiNews';

export const newsTextFields = ['title', 'summary', 'why'] as const;
export type NewsTextField = typeof newsTextFields[number];
export type TextChange = { kind: 'added' | 'removed'; text: string };
type FieldChange = { field: NewsTextField; changes: TextChange[] };

function sentences(value: string) {
  return value.trim().split(/(?<=[.!?؟。！…])\s+|\r?\n+/u).map(s => s.trim()).filter(Boolean);
}

/** Bounded by the existing editorial field limits. LCS keeps repeated sentences and ordering meaningful. */
export function compareDraftText(before: NewsDraft, after: NewsDraft): FieldChange[] {
  return newsTextFields.flatMap(field => {
    const split = field === 'title' ? (s: string) => s.trim() ? [s.trim()] : [] : sentences;
    const old = split(before[field]), next = split(after[field]);
    const width = next.length + 1, keep = new Uint16Array((old.length + 1) * width);
    for (let i = old.length - 1; i >= 0; i--) for (let j = next.length - 1; j >= 0; j--) {
      keep[i * width + j] = old[i] === next[j] ? 1 + keep[(i + 1) * width + j + 1]
        : Math.max(keep[(i + 1) * width + j], keep[i * width + j + 1]);
    }
    const changes: TextChange[] = [];
    for (let i = 0, j = 0; i < old.length || j < next.length;) {
      if (i < old.length && j < next.length && old[i] === next[j]) { i++; j++; }
      else if (i < old.length && (j === next.length || keep[(i + 1) * width + j] >= keep[i * width + j + 1])) {
        changes.push({ kind: 'removed', text: old[i++] });
      } else changes.push({ kind: 'added', text: next[j++] });
    }
    return changes.length ? [{ field, changes }] : [];
  });
}
