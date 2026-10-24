/** Only a new same-origin page benefits from speculative route loading. */
export function allowsIntentPrefetch(href: string, currentHref: string, prevented: boolean): boolean {
  if (prevented) return false;
  try {
    const target = new URL(href);
    const current = new URL(currentHref);
    return (target.protocol === 'http:' || target.protocol === 'https:') && target.origin === current.origin
      && (target.pathname !== current.pathname || target.search !== current.search);
  } catch { return false; }
}
