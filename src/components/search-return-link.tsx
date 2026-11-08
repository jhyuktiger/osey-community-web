'use client';

import { Suspense, useSyncExternalStore, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { IntentLink } from './intent-link';
import { SearchReturnLabel } from '@/i18n/search-return-label';
import type { SiteLocale } from '@/i18n/locales';
import { getSearchDetailReturn, requestSearchDetailRestore } from '@/lib/search-return';

type Props = {
  locale: SiteLocale;
  className?: string;
  fallback?: ReactNode;
  expectedPathname?: string;
  expectedHash?: string;
};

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

/** A detail keeps its normal navigation until its literal search origin is validated. */
export function SearchReturnLink({ fallback = null, ...props }: Props) {
  return <Suspense fallback={fallback}><SearchReturnTarget {...props} fallback={fallback} /></Suspense>;
}

function SearchReturnTarget({ locale, className, fallback, expectedPathname, expectedHash }: Props) {
  const pathname = usePathname();
  const search = useSearchParams();
  // Router hooks invalidate SPA query changes; the browser snapshot preserves
  // literal spellings and native fragments that parsed router params normalize.
  const rawLocation = useSyncExternalStore(subscribeToLocation, locationSnapshot, serverLocationSnapshot);
  const location = rawLocation === null ? null : new URL(rawLocation);
  const target = location && pathname === location.pathname && search.toString() === location.searchParams.toString()
    ? getSearchDetailReturn(location.pathname, location.search, location.hash) : null;
  if (!target || (expectedPathname && location?.pathname !== expectedPathname) || (expectedHash && location?.hash !== expectedHash)) return fallback;

  return <IntentLink href={target.target} className={className} data-search-return="" onNavigate={event => {
    const current = getSearchDetailReturn(window.location.pathname, window.location.search, window.location.hash);
    if (!current || current.href !== target.href || current.target !== target.target) {
      event.preventDefault();
      return;
    }
    requestSearchDetailRestore(window.location.pathname, window.location.search, window.location.hash);
  }}><ArrowLeft size={17} aria-hidden="true" /><SearchReturnLabel locale={locale} /></IntentLink>;
}
