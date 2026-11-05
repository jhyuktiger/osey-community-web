import { inquiryContextFromSearch } from '../lib/inquiry-context.ts';
import { LOCALES } from './locales.ts';

export type InquiryDraft = { topic: string; subject: string; body: string; situation: string };

// This module is shared by generated locale bundles. Only browser calls may
// retain drafts; a new document/tab starts with an empty map. Never serialize it.
const drafts = new Map<string, InquiryDraft>();
const excludedReferences = new Set<string>();

export function inquiryDraftMemoryKey(locale: string, search: string): string | null {
  if (!LOCALES.some(value => value === locale)) return null;
  const context = inquiryContextFromSearch(search);
  // An invalid/ambiguous handoff must not recover an unrelated general draft.
  const params = new URLSearchParams(search);
  if ((params.has('inquiry') || params.has('inquiry_q')) && !context) return null;
  return `${locale}:${context?.searchQuery ? `search:${encodeURIComponent(context.searchQuery)}` : context?.id ?? 'general'}`;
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

/** New search/guide entry links can explicitly reactivate a removed reference. */
export function excludeInquiryReference(key: string | null): void {
  if (typeof window !== 'undefined' && key) {
    drafts.delete(key);
    // Existing FAQ, video and selection entries retain their current removal
    // behavior until their explicit entry actions support reactivation as well.
    if (/^[^:]+:(?:search:|guide-)/.test(key)) excludedReferences.add(key);
  }
}

export function inquiryReferenceExcluded(key: string | null): boolean {
  return typeof window !== 'undefined' && Boolean(key && excludedReferences.has(key));
}

/** A fresh, explicit inquiry link is allowed to include a previously removed reference. */
export function activateInquiryReference(locale: string, search: string): void {
  if (typeof window === 'undefined') return;
  const key = inquiryDraftMemoryKey(locale, search);
  if (key) excludedReferences.delete(key);
}
