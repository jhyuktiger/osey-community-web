'use client';

import { Suspense, useSyncExternalStore, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { IntentLink } from './intent-link';
import { bitcoinRelatedTopicHref, bitcoinTopicHref } from '@/i18n/bitcoin-topic-origin';
import type { SiteLocale } from '@/i18n/locales';

type Props = { locale: SiteLocale; lessonSlug: string; topicSlug: string; children: ReactNode; className?: string };
type RelatedProps = Omit<Props, 'lessonSlug'> & { currentTopicSlug: string };
const locationSnapshot = () => window.location.href;
const serverLocationSnapshot = () => null;
function subscribeToLocation(notify: () => void) {
  window.addEventListener('popstate', notify);
  window.addEventListener('hashchange', notify);
  window.addEventListener('pageshow', notify);
  return () => {
    window.removeEventListener('popstate', notify);
    window.removeEventListener('hashchange', notify);
    window.removeEventListener('pageshow', notify);
  };
}

/** Related reading carries its concrete basic return even before hydration. */
export function BitcoinTopicLink(props: Props) {
  const fallback = <IntentLink href={bitcoinTopicHref(props.locale, props.lessonSlug, props.topicSlug)} className={props.className}>{props.children}</IntentLink>;
  return <Suspense fallback={fallback}><BitcoinTopicTarget {...props} /></Suspense>;
}

function useCurrentHref() {
  const pathname = usePathname();
  const search = useSearchParams();
  const rawLocation = useSyncExternalStore(subscribeToLocation, locationSnapshot, serverLocationSnapshot);
  const location = rawLocation === null ? null : new URL(rawLocation);
  return location && pathname === location.pathname && search.toString() === location.searchParams.toString()
    ? location.pathname + location.search + location.hash : null;
}

function BitcoinTopicTarget({ locale, lessonSlug, topicSlug, children, className }: Props) {
  const current = useCurrentHref();
  return <IntentLink href={bitcoinTopicHref(locale, lessonSlug, topicSlug, current)} className={className} data-bitcoin-topic-origin="">{children}</IntentLink>;
}

/** Direct entries retain plain topic links; validated basic visits carry their original return. */
export function BitcoinRelatedTopicLink(props: RelatedProps) {
  const fallback = <IntentLink href={bitcoinRelatedTopicHref(props.locale, props.currentTopicSlug, props.topicSlug)} className={props.className}>{props.children}</IntentLink>;
  return <Suspense fallback={fallback}><BitcoinRelatedTopicTarget {...props} /></Suspense>;
}

function BitcoinRelatedTopicTarget({ locale, currentTopicSlug, topicSlug, children, className }: RelatedProps) {
  const current = useCurrentHref();
  const href = bitcoinRelatedTopicHref(locale, currentTopicSlug, topicSlug, current);
  return <IntentLink href={href} className={className} data-bitcoin-related-topic-origin="" onNavigate={event => {
    const location = window.location;
    if (bitcoinRelatedTopicHref(locale, currentTopicSlug, topicSlug, location.pathname + location.search + location.hash) !== href) event.preventDefault();
  }}>{children}</IntentLink>;
}
