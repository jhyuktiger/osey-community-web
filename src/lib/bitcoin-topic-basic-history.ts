import { bitcoinTopicBasicHref, bitcoinTopicBasicReturn, bitcoinTopicBasicTargetId } from '../i18n/bitcoin-topic-basic-origin.ts';
import { exactSearchURL } from '../i18n/search-origin.ts';

const markerKey = 'oseyBitcoinTopicBasicV1';
type Marker = { href: string; id: string };

const currentHref = () => window.location.pathname + window.location.search + window.location.hash;

/** Associate a same-tab prerequisite click with its exact outgoing topic history entry. */
export function rememberBitcoinTopicBasicHistoryTarget(href: string) {
  const destination = exactSearchURL(href);
  const detour = destination && bitcoinTopicBasicReturn(destination.pathname, destination.search, destination.hash);
  const source = currentHref();
  if (!detour || bitcoinTopicBasicHref(detour.locale, detour.topicSlug, detour.lessonSlug, source) !== href) return;
  try { window.history.replaceState({ ...window.history.state, [markerKey]: { href: source, id: detour.targetId } }, ''); }
  catch { /* The explicit return remains available if the browser blocks history writes. */ }
}

export function getBitcoinTopicBasicHistoryTarget(pathname: string, search: string, hash: string): string | null {
  const href = pathname + search + hash;
  if (currentHref() !== href) return null;
  // The reading page and its links can load from different optimized chunks.
  // The active history entry is shared across those chunks and survives Back.
  const marker = window.history.state?.[markerKey] as Partial<Marker> | undefined;
  if (marker?.href !== href || typeof marker.id !== 'string') return null;
  return bitcoinTopicBasicTargetId(pathname, '#' + marker.id);
}

export function clearBitcoinTopicBasicHistoryTarget(pathname: string, search: string, hash: string) {
  if (!getBitcoinTopicBasicHistoryTarget(pathname, search, hash)) return;
  const next = { ...window.history.state };
  delete next[markerKey];
  try { window.history.replaceState(next, ''); }
  catch { /* Restoring focus does not depend on this cleanup. */ }
}
