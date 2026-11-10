'use client';

import { Suspense, useSyncExternalStore, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { IntentLink } from './intent-link';
import { bitcoinTopicReturn } from '@/i18n/bitcoin-topic-origin';
import type { SiteLocale } from '@/i18n/locales';

type Props = { locale: SiteLocale; topicSlug: string; fallback?: ReactNode; className?: string; showReturn?: boolean };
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

/** Direct and search topic visits keep the page's original navigation. */
export function BitcoinTopicReturnLink({ fallback = null, ...props }: Props) {
  return <Suspense fallback={fallback}><BitcoinTopicReturnTarget {...props} fallback={fallback} /></Suspense>;
}

function BitcoinTopicReturnTarget({ locale, topicSlug, fallback, className = 'text-link', showReturn = true }: Props) {
  const pathname = usePathname();
  const search = useSearchParams();
  const rawLocation = useSyncExternalStore(subscribeToLocation, locationSnapshot, serverLocationSnapshot);
  const location = rawLocation === null ? null : new URL(rawLocation);
  const target = location && pathname === location.pathname && search.toString() === location.searchParams.toString()
    ? bitcoinTopicReturn(location.pathname, location.search, location.hash, locale, topicSlug) : null;
  if (!target) return fallback;
  if (!showReturn) return null;

  return <IntentLink href={target.target} className={className} data-bitcoin-topic-return="" onNavigate={event => {
    const current = bitcoinTopicReturn(window.location.pathname, window.location.search, window.location.hash, locale, topicSlug);
    if (!current || current.href !== target.href || current.target !== target.target) event.preventDefault();
  }}><ArrowLeft size={17} aria-hidden="true" />기초 학습으로 돌아가기</IntentLink>;
}
