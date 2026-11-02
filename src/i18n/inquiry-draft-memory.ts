import { inquiryContextFromSearch } from '../lib/inquiry-context.ts';
import { LOCALES } from './locales.ts';

export type InquiryDraft = { topic: string; subject: string; body: string; situation: string };

// This module is shared by generated locale bundles. Only browser calls may
// retain drafts; a new document/tab starts with an empty map. Never serialize it.
const drafts = new Map<string, InquiryDraft>();

export function inquiryDraftMemoryKey(locale: string, search: string): string | null {
  if (!LOCALES.some(value => value === locale)) return null;
  const context = inquiryContextFromSearch(search);
  // An invalid/ambiguous handoff must not recover an unrelated general draft.
  if (new URLSearchParams(search).has('inquiry') && !context) return null;
  return `${locale}:${context?.id ?? 'general'}`;
}

export function recallInquiryDraft(key: string | null): InquiryDraft | null {
  const draft = typeof window !== 'undefined' && key ? drafts.get(key) : null;
  return draft ? { ...draft } : null;
}

export function rememberInquiryDraft(key: string | null, draft: InquiryDraft): void {
  if (typeof window !== 'undefined' && key) drafts.set(key, { ...draft });
}

export function forgetInquiryDraft(key: string | null): void {
  if (typeof window !== 'undefined' && key) drafts.delete(key);
}
