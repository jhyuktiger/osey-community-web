'use client';

import { Suspense, useSyncExternalStore, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { bitcoinTopicBasicHref, bitcoinTopicBasicReturn } from '@/i18n/bitcoin-topic-basic-origin';
import type { SiteLocale } from '@/i18n/locales';
import { rememberBitcoinTopicBasicHistoryTarget } from '@/lib/bitcoin-topic-basic-history';
import { IntentLink } from './intent-link';

type PrerequisiteProps = { locale: SiteLocale; lessonSlug: string; topicSlug: string; children: ReactNode };
type ReturnProps = { locale: SiteLocale; lessonSlug: string; position: 'summary' | 'end' };

const browserHref = () => window.location.pathname + window.location.search + window.location.hash;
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

function useCurrentLocation() {
  const pathname = usePathname();
  const search = useSearchParams();
  const raw = useSyncExternalStore(subscribeToLocation, locationSnapshot, serverLocationSnapshot);
  const location = raw === null ? null : new URL(raw);
  return location && pathname === location.pathname && search.toString() === location.searchParams.toString() ? location : null;
}

/** Prerender the basic summary link and add the validated return after hydration. */
export function BitcoinTopicBasicLink(props: PrerequisiteProps) {
  const fallback = <PrerequisiteAnchor lessonSlug={props.lessonSlug} href={bitcoinTopicBasicHref(props.locale, props.topicSlug, props.lessonSlug)}>
    {props.children}
  </PrerequisiteAnchor>;
  return <Suspense fallback={fallback}><PrerequisiteLink {...props} /></Suspense>;
}

function PrerequisiteAnchor({ lessonSlug, children, href, onNavigate }: Pick<PrerequisiteProps, 'lessonSlug' | 'children'> & {
  href: string;
  onNavigate?: (event: { preventDefault: () => void }) => void;
}) {
  return <IntentLink href={href} id={`topic-basic-${lessonSlug}`} data-bitcoin-basic-link={`btc-${lessonSlug}`} onNavigate={onNavigate}>
    {children}
  </IntentLink>;
}

function PrerequisiteLink({ locale, lessonSlug, topicSlug, children }: PrerequisiteProps) {
  const location = useCurrentLocation();
  const current = location && location.pathname + location.search + location.hash;
  const href = bitcoinTopicBasicHref(locale, topicSlug, lessonSlug, current);
  return <PrerequisiteAnchor href={href} lessonSlug={lessonSlug} onNavigate={event => {
    if (bitcoinTopicBasicHref(locale, topicSlug, lessonSlug, browserHref()) !== href) {
      event.preventDefault();
      return;
    }
    rememberBitcoinTopicBasicHistoryTarget(href);
  }}>{children}</PrerequisiteAnchor>;
}

export function BitcoinTopicBasicReturnLink(props: ReturnProps) {
  return <Suspense fallback={null}><PrerequisiteReturn {...props} /></Suspense>;
}

function PrerequisiteReturn({ locale, lessonSlug, position }: ReturnProps) {
  const location = useCurrentLocation();
  const target = location && bitcoinTopicBasicReturn(location.pathname, location.search, location.hash, locale, lessonSlug);
  if (!target) return null;
  return <IntentLink href={target.target} className="text-link" data-bitcoin-prerequisite-return={position} onNavigate={event => {
    const { pathname, search, hash } = window.location;
    const current = bitcoinTopicBasicReturn(pathname, search, hash, locale, lessonSlug);
    if (!current || current.href !== target.href || current.target !== target.target) event.preventDefault();
  }}><ArrowLeft size={17} aria-hidden="true" />읽던 심화 글로 돌아가기</IntentLink>;
}
