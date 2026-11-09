let requested: string | null = null;

/** Keep a new explicit entry distinct from Back to that entry's later edits. */
export function requestFaqBrowseAll(href: string) {
  if (!/^(?:\/(?:en|zh-CN|ja|es|id|vi))?\/support\?faq_view=all#faq$/.test(href)) return;
  requested = href;
  window.dispatchEvent(new Event('odyssey:browse-all-faq'));
}

/** A retained page can receive the event before the destination URL commits. */
export function takeFaqBrowseAll(href: string): boolean {
  if (requested !== href) return false;
  requested = null;
  return true;
}
