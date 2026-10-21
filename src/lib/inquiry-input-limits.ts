export type InquiryInputField = 'subject' | 'body' | 'situation';

// Match native HTML maxlength, which counts UTF16 code units.
export const INQUIRY_INPUT_LIMITS: Record<InquiryInputField, number> = {
  subject: 120,
  body: 4000,
  situation: 2000,
};

/** Size the full native paste; callers reject overflow instead of slicing text. */
export function inquiryPasteExceedsLimit(value: string, insertion: string, selectionStart: number | null, selectionEnd: number | null, field: InquiryInputField): boolean {
  const start = Math.max(0, Math.min(value.length, selectionStart ?? value.length));
  const end = Math.max(start, Math.min(value.length, selectionEnd ?? start));
  // Single-line editors may replace linebreaks with spaces or remove them.
  // Reserve one unit per normalized break before leaving native editing intact.
  const normalized = insertion.replace(/\r\n?/g, '\n');
  return value.length - (end - start) + normalized.length > INQUIRY_INPUT_LIMITS[field];
}
