'use client';

import { Suspense, useSyncExternalStore, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { IntentLink } from './intent-link';
import { bitcoinTopicHref } from '@/i18n/bitcoin-topic-origin';
import type { SiteLocale } from '@/i18n/locales';

type Props = { locale: SiteLocale; lessonSlug: string; topicSlug: string; children: ReactNode; className?: string };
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

function BitcoinTopicTarget({ locale, lessonSlug, topicSlug, children, className }: Props) {
  const pathname = usePathname();
  const search = useSearchParams();
  const rawLocation = useSyncExternalStore(subscribeToLocation, locationSnapshot, serverLocationSnapshot);
  const location = rawLocation === null ? null : new URL(rawLocation);
  const current = location && pathname === location.pathname && search.toString() === location.searchParams.toString()
    ? location.pathname + location.search + location.hash : null;
  return <IntentLink href={bitcoinTopicHref(locale, lessonSlug, topicSlug, current)} className={className} data-bitcoin-topic-origin="">{children}</IntentLink>;
}
